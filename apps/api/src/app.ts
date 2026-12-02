import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import cookie from '@fastify/cookie';
import fstatic from '@fastify/static';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { DomainError, TIME, gameDay, gameDateLabel } from '@mge/domain';
import * as L from './land';
import * as BK from './bank';
import * as ST from './stats';
import { installSecretRng } from './secret';
import { worldFeed } from './worldfeed';
import * as WL from './worldland';
import { npcStats } from './npc';
import { streetStats } from './streets';
import * as NW from './news';
import * as AD from './admin';
import { touchNews } from './newsfx';
import { legacyStats } from './streetjobs';
import { jobStats, tickStats } from './jobs';
import * as EX from './exams';
import * as GR from './garage';
import * as MZ from './mezat';
import { accountFromToken, login, logout, logoutAll, rateLimit, register } from './auth';
import * as G from './game';
import * as A4 from './a4';
import * as A5 from './a5';
import * as A6 from './a6';
import * as A7 from './a7';
import * as A8 from './a8';
import * as QB from './quests';
import type { Ctx } from './game';

const COOKIE = 'mge_oturum';

export function buildApp(ctx: Ctx, opts: { webDir?: string; secureCookies?: boolean; logger?: boolean; oauth?: A8.OAuthEnv; fetch?: A8.FetchLike } = {}) {
  installSecretRng();
  const oauthEnv: A8.OAuthEnv = opts.oauth ?? process.env;
  const fetchImpl: A8.FetchLike = opts.fetch ?? ((u, i) => fetch(u, i) as any);
  const app = Fastify({ logger: opts.logger ?? false, bodyLimit: 64 * 1024, genReqId: () => randomUUID(), trustProxy: 'loopback' });
  app.register(cookie);
  void AD.loadAdmins(ctx.db).catch(() => undefined); // yönetici hesapları (tablo henüz yoksa ilk istekte yeniden denenir)
  // haber etkileri belleği: ayrı worker süreci kullanılsa da API süreci güncel kalsın
  app.addHook('onRequest', async () => { if (ctx.newsOn) touchNews(ctx.db, ctx.now()); });

  // Hata sözleşmesi: {code,message,fieldErrors,retryable,correlationId}
  app.setErrorHandler((err: any, req, reply) => {
    const id = req.id;
    if (err instanceof DomainError) return reply.status(err.status).send({ code: err.code, message: err.message, fieldErrors: err.fieldErrors ?? null, retryable: err.status === 429, correlationId: id });
    if (err?.validation || err?.statusCode === 400) return reply.status(400).send({ code: 'VALIDATION', message: 'Geçersiz istek', fieldErrors: null, retryable: false, correlationId: id });
    if (err?.statusCode === 413) return reply.status(413).send({ code: 'TOO_LARGE', message: 'İstek çok büyük', fieldErrors: null, retryable: false, correlationId: id });
    req.log.error(err);
    if (!opts.logger) console.error(`[${id}]`, err);
    return reply.status(500).send({ code: 'INTERNAL', message: 'Sunucu hatası; işlem kaydedilmedi. Tekrar dene.', fieldErrors: null, retryable: true, correlationId: id });
  });

  // CSRF: durum değiştiren isteklerde özel başlık zorunlu (çapraz site form gönderimi bu başlığı ekleyemez)
  app.addHook('onRequest', async (req) => {
    if (req.url.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers['x-requested-with'] !== 'mge')
      throw new DomainError('CSRF', 'Geçersiz istek kaynağı', 403);
  });
  app.addHook('onSend', async (_req, reply, payload) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('Referrer-Policy', 'strict-origin-when-cross-origin'); // harita sağlayıcıları Referer ister
    reply.header('X-Frame-Options', 'SAMEORIGIN');
    return payload;
  });

  const setSession = (reply: FastifyReply, s: { token: string; maxAgeSec: number }) =>
    reply.setCookie(COOKIE, s.token, { httpOnly: true, sameSite: 'lax', secure: !!opts.secureCookies, path: '/', maxAge: s.maxAgeSec });
  const auth = async (req: FastifyRequest) => {
    const a = await accountFromToken(ctx.db, req.cookies[COOKIE]);
    if (!a) throw new DomainError('UNAUTHENTICATED', 'Oturum yok veya süresi doldu', 401);
    return a as { id: string; username: string; email: string };
  };
  const idemKey = (req: FastifyRequest) => (req.headers['idempotency-key'] as string | undefined) || undefined;
  const P = (req: FastifyRequest) => req.params as Record<string, string>;
  const B = (req: FastifyRequest) => (req.body ?? {}) as any;

  app.get('/api/health', async () => {
    await ctx.db.query('SELECT 1');
    const now = ctx.now();
    return { ok: true, serverTime: new Date(now).toISOString(), gameDay: gameDay(now), gameDate: gameDateLabel(now), realMsPerGameDay: TIME.realMsPerGameDay };
  });
  // İş durumu: yalnız sayaç ve süreler (hata metni içeride loglanır, dışarı verilmez)
  app.get('/api/health/jobs', async () => ({
    tick: tickStats,
    npc: await npcStats(ctx),
    news: NW.newsStats,
    streets: { mode: ctx.streets ? 'on' : ctx.streetsPreview ? 'preview' : 'off', tilesFetched: streetStats.tilesFetched, cacheHits: streetStats.cacheHits, failures: streetStats.failures, lastMs: streetStats.lastMs, lastOkAt: streetStats.lastOkAt, lastFailAt: streetStats.lastFailAt, legacy: legacyStats },
    jobs: Object.fromEntries(Object.entries(jobStats).map(([k, v]) => [k, { runs: v.runs, errors: v.errors, lastMs: v.lastMs, maxMs: v.maxMs, lastOkAt: v.lastOkAt, lastErrorAt: v.lastErrorAt }])),
  }));

  // ---- kimlik ----
  app.post('/api/auth/register', async (req, reply) => {
    await rateLimit(ctx.db, `reg:${req.ip}`, 10, 3_600_000);
    const s = await register(ctx.db, B(req), req.headers['user-agent']);
    setSession(reply, s);
    return { ok: true };
  });
  app.post('/api/auth/login', async (req, reply) => {
    await rateLimit(ctx.db, `login:${req.ip}`, 20, 600_000);
    const who = String((B(req) as any)?.login ?? '').trim().toLowerCase();
    if (who) await rateLimit(ctx.db, `login-hesap:${who}`, 15, 600_000);
    const s = await login(ctx.db, B(req), req.headers['user-agent']);
    setSession(reply, s);
    return { ok: true };
  });
  app.post('/api/auth/logout', async (req, reply) => {
    await logout(ctx.db, req.cookies[COOKIE]);
    reply.clearCookie(COOKIE, { path: '/' });
    return { ok: true };
  });
  app.post('/api/auth/logout-all', async (req, reply) => {
    const a = await auth(req);
    await logoutAll(ctx.db, a.id);
    reply.clearCookie(COOKIE, { path: '/' });
    return { ok: true };
  });
  app.get('/api/auth/me', async (req) => {
    const a = await auth(req);
    const pending = Number((await ctx.db.query(`SELECT count(*) FROM friendships WHERE addressee_id=$1 AND status='pending'`, [a.id])).rows[0].count);
    const sum = await G.summary(ctx, a.id); // önce süreçler yerleşsin, sonra yokluk özeti
    const away = (req.query as any)?.seen === '1' ? await ST.awaySummary(ctx.db, a.id, ctx.now()) : null;
    return { account: { id: a.id, username: a.username, isAdmin: AD.isAdmin(a) }, social: { unread: await A7.unreadCount(ctx.db, a.id), friendRequests: pending }, away, ...sum };
  });

  // ---- dünya / harita ----
  app.get('/api/world', async () => G.worldInfo());
  // Android uygulaması (VPS'te infra/build-apk.sh ile derlenir)
  const apkPath = process.env.APK_PATH ?? '/opt/muteahhit-apk/Muteahhit.apk';
  const adminApkPath = process.env.ADMIN_APK_PATH ?? '/opt/muteahhit-apk/MuteahhitYonetim.apk';
  app.get('/api/app-info', async () => {
    const ok = existsSync(apkPath);
    const adminOk = existsSync(adminApkPath);
    // derleme günlüğünün son satırları (yalnız derleme çıktısı; sır içermez) — uygulama hazırlanırken durumu görmek için
    let build: string[] = [];
    try { const lg = process.env.APK_LOG ?? '/opt/muteahhit-apk/derleme.log'; if (existsSync(lg)) build = readFileSync(lg, 'utf8').split('\n').filter(Boolean).slice(-14).map((l) => l.slice(0, 220));
      const tg = '/opt/muteahhit-apk/tetik.log'; if (existsSync(tg)) build = [...readFileSync(tg, 'utf8').split('\n').filter(Boolean).slice(-4).map((l) => `[tetik] ${l.slice(0, 200)}`), ...build]; } catch { /* okunamazsa boş */ }
    return { apk: ok ? { url: '/indir/Muteahhit.apk', size: statSync(apkPath).size, builtAt: statSync(apkPath).mtime.toISOString() } : null,
      adminApk: adminOk ? { url: '/indir/MuteahhitYonetim.apk', size: statSync(adminApkPath).size, builtAt: statSync(adminApkPath).mtime.toISOString() } : null, build };
  });
  app.get('/indir/MuteahhitYonetim.apk', async (_req, reply) => {
    if (!existsSync(adminApkPath)) return reply.status(404).send({ code: 'NOT_FOUND', message: 'Yönetici uygulaması henüz hazırlanmadı' });
    reply.header('content-type', 'application/vnd.android.package-archive');
    reply.header('content-disposition', 'attachment; filename="MuteahhitYonetim.apk"');
    return reply.send(createReadStream(adminApkPath));
  });
  app.get('/indir/Muteahhit.apk', async (_req, reply) => {
    if (!existsSync(apkPath)) return reply.status(404).send({ code: 'NOT_FOUND', message: 'Android uygulaması henüz hazırlanmadı' });
    reply.header('content-type', 'application/vnd.android.package-archive');
    reply.header('content-disposition', 'attachment; filename="Muteahhit.apk"');
    return reply.send(createReadStream(apkPath));
  });
  app.get('/api/map/:cityId', async (req) => { await auth(req); return { parcels: await G.mapData(ctx, P(req).cityId), serverTime: new Date(ctx.now()).toISOString() }; });
  // ---- arazi: il → ilçe → mahalle, tarım, başvurular ----
  app.get('/api/geo/il/:cityId', async (req) => { await auth(req); return { ilceler: L.ilList(P(req).cityId) }; });
  app.get('/api/geo/ilce/:id', async (req) => { const a = await auth(req); return L.ilceDetail(ctx, a.id, P(req).id); });
  app.get('/api/map/mahalle/:id', async (req) => { await auth(req); return { ...(await L.mahalleParcels(ctx, P(req).id)), serverTime: new Date(ctx.now()).toISOString() }; });
  app.get('/api/parcels/:id', async (req) => { const a = await auth(req); return L.parcelDetail(ctx, a.id, P(req).id); });
  app.post('/api/parcels/:id/apply', async (req) => { const a = await auth(req); return L.apply(ctx, a.id, P(req).id, B(req).kind, B(req).target); });
  app.post('/api/parcels/:id/plant', async (req) => { const a = await auth(req); return L.plant(ctx, a.id, P(req).id, B(req).crop); });
  app.post('/api/parcels/:id/orchard', async (req) => { const a = await auth(req); return L.plantOrchard(ctx, a.id, P(req).id, B(req).orchard); });
  app.post('/api/parcels/:id/harvest', async (req) => { const a = await auth(req); return L.harvest(ctx, a.id, P(req).id); });
  app.post('/api/parcels/:id/end-lease', async (req) => { const a = await auth(req); return L.endLease(ctx, a.id, P(req).id); });
  app.post('/api/land/applications/:id/cancel', async (req) => { const a = await auth(req); return L.cancelApplication(ctx, a.id, P(req).id); });
  app.get('/api/land', async (req) => { const a = await auth(req); return L.landOverview(ctx, a.id); });
  // ---- bankalar, kredi puanı, altın, panel, sıralamalar ----
  app.get('/api/bank', async (req) => { const a = await auth(req); return BK.financeOverview(ctx, a.id); });
  app.post('/api/bank/loan', async (req) => { const a = await auth(req); return BK.drawBankLoan(ctx, a.id, B(req), idemKey(req)); });
  app.post('/api/bank/loan/:id/prepay', async (req) => { const a = await auth(req); return BK.prepayLoan(ctx, a.id, P(req).id, B(req).amount); });
  app.post('/api/gold/trade', async (req) => { const a = await auth(req); return BK.goldTrade(ctx, a.id, B(req).side, B(req).grams); });
  app.get('/api/dashboard', async (req) => { const a = await auth(req); return ST.dashboard(ctx, a.id); });
  app.get('/api/rankings', async (req) => { const a = await auth(req); return ST.rankings(ctx, a.id, (req.query as any)?.cat, (req.query as any)?.npc === '1'); });
  // ---- garaj ve mezat ----
  app.get('/api/land/world', async (req) => { const a = await auth(req); const q = req.query as any; return WL.worldAt(ctx, a.id, q?.lat, q?.lon); });
  // Sokak verisi önizlemesi (herkese açık, yalnız okuma): bir noktanın çevresinde üretilecek parselleri harita verisiyle birlikte çizer
  app.get('/api/land/streets/preview', async (req, reply) => {
    await rateLimit(ctx.db, `sokak:${req.ip}`, 20, 60_000);
    const q = req.query as any;
    const out = await WL.streetPreview(ctx, q?.lat, q?.lon, q?.r);
    return reply.header('content-type', 'image/svg+xml; charset=utf-8').header('cache-control', 'no-store').send(out);
  });
  app.get('/api/land/world/cells', async (req) => { await auth(req); return WL.worldCells(ctx, (req.query as any)?.ids); });
  // ---- yönetici paneli (yalnız sunucuda tanımlı yönetici; değiştiren işlemler parola kilidi ister ve kayda geçer) ----
  const tok = (req: FastifyRequest) => req.cookies[COOKIE];
  const adm = async (req: FastifyRequest) => { const a = await auth(req); await AD.requireUnlocked(ctx, a, tok(req)); return a; };
  app.get('/api/admin/status', async (req) => { const a = await auth(req); return AD.status(ctx, a, tok(req)); });
  app.post('/api/admin/claim', async (req) => { const a = await auth(req); return AD.claim(ctx, a, B(req).code); });
  app.post('/api/admin/unlock', async (req) => { const a = await auth(req); return AD.unlock(ctx, a, tok(req), B(req).password); });
  app.post('/api/admin/lock', async (req) => { const a = await auth(req); return AD.lock(ctx, a, tok(req)); });
  app.get('/api/admin/overview', async (req) => AD.overview(ctx, await auth(req)));
  app.get('/api/admin/users', async (req) => AD.users(ctx, await auth(req), req.query as any));
  app.get('/api/admin/users/:id', async (req) => AD.userDetail(ctx, await auth(req), P(req).id));
  app.get('/api/admin/audit', async (req) => AD.audit(ctx, await auth(req), (req.query as any)?.page));
  app.get('/api/admin/news', async (req) => AD.newsAdmin(ctx, await auth(req)));
  app.get('/api/admin/parcels/:id', async (req) => AD.parcelAdmin(ctx, await auth(req), P(req).id));
  app.post('/api/admin/gift', async (req) => AD.gift(ctx, await adm(req), B(req)));
  app.post('/api/admin/deduct', async (req) => AD.deduct(ctx, await adm(req), B(req)));
  app.post('/api/admin/announce', async (req) => AD.announce(ctx, await adm(req), B(req)));
  app.post('/api/admin/companies/:id', async (req) => AD.setCompany(ctx, await adm(req), P(req).id, B(req)));
  app.post('/api/admin/accounts/:id/ban', async (req) => AD.ban(ctx, await adm(req), P(req).id, B(req)));
  app.post('/api/admin/accounts/:id/reset-password', async (req) => AD.resetPassword(ctx, await adm(req), P(req).id));
  app.post('/api/admin/news', async (req) => AD.publishNews(ctx, await adm(req), B(req)));
  app.post('/api/admin/news/:id/end', async (req) => AD.endNews(ctx, await adm(req), P(req).id));
  app.post('/api/admin/parcels/:id', async (req) => AD.parcelUpdate(ctx, await adm(req), P(req).id, B(req)));
  app.get('/api/news', async (req) => { const a = await auth(req); touchNews(ctx.db, ctx.now()); return NW.newsOverview(ctx, a.id); });
  app.get('/api/world/feed', async (req) => { await auth(req); return worldFeed(ctx.db); });
  app.get('/api/exams', async (req) => { const a = await auth(req); return EX.examsOverview(ctx, a.id); });
  app.post('/api/exams/start', async (req) => { const a = await auth(req); return EX.startExam(ctx, a.id, B(req).profession); });
  app.post('/api/exams/:id/submit', async (req) => { const a = await auth(req); return EX.submitExam(ctx, a.id, P(req).id, B(req).answers); });
  app.get('/api/strays', async (req) => { const a = await auth(req); return EX.strayOverview(ctx, a.id); });
  app.post('/api/strays/feed', async (req) => { const a = await auth(req); return EX.feedStrays(ctx, a.id, B(req)); });
  app.post('/api/strays/treat', async (req) => { const a = await auth(req); return EX.treatStray(ctx, a.id, B(req)); });
  app.post('/api/strays/stations', async (req) => { const a = await auth(req); return EX.buildStation(ctx, a.id, B(req)); });
  app.post('/api/strays/stations/:id/close', async (req) => { const a = await auth(req); return EX.closeStation(ctx, a.id, P(req).id); });
  app.get('/api/garage', async (req) => { const a = await auth(req); return GR.garageOverview(ctx, a.id); });
  app.post('/api/garage/buy', async (req) => { const a = await auth(req); return GR.buyNew(ctx, a.id, B(req).modelId, B(req).kasko); });
  app.post('/api/garage/buy-damaged', async (req) => { const a = await auth(req); return GR.buyDamaged(ctx, a.id, B(req).slot); });
  app.post('/api/garage/:id/repair', async (req) => { const a = await auth(req); return GR.repair(ctx, a.id, P(req).id); });
  app.post('/api/garage/:id/rent', async (req) => { const a = await auth(req); return GR.setRent(ctx, a.id, P(req).id, B(req).on); });
  app.post('/api/garage/:id/kasko', async (req) => { const a = await auth(req); return GR.setKasko(ctx, a.id, P(req).id, B(req).on); });
  app.post('/api/garage/:id/sell', async (req) => { const a = await auth(req); return GR.sellToDealer(ctx, a.id, P(req).id); });
  app.get('/api/mezat', async (req) => { const a = await auth(req); const q = req.query as any; return MZ.mezatOverview(ctx, a.id, { type: q?.type, search: q?.q, sort: q?.sort }); });
  app.get('/api/mezat/sellable', async (req) => { const a = await auth(req); return MZ.sellable(ctx, a.id); });
  app.post('/api/mezat', async (req) => { const a = await auth(req); return MZ.createAuction(ctx, a.id, B(req)); });
  app.post('/api/mezat/:id/bid', async (req) => { const a = await auth(req); return MZ.placeBid(ctx, a.id, P(req).id, B(req).amount); });
  app.post('/api/mezat/:id/buy-now', async (req) => { const a = await auth(req); return MZ.placeBid(ctx, a.id, P(req).id, null, true); });
  app.post('/api/mezat/:id/cancel', async (req) => { const a = await auth(req); return MZ.cancelAuction(ctx, a.id, P(req).id); });
  app.get('/api/leaderboard', async (req) => { await auth(req); return { rows: await G.leaderboard(ctx) }; });

  // ---- şirket ----
  app.post('/api/companies', async (req) => { const a = await auth(req); const co = await G.createCompany(ctx, a.id, B(req)); return { id: co.id }; });
  app.get('/api/company', async (req) => { const a = await auth(req); return G.summary(ctx, a.id); });
  app.post('/api/notifications/read', async (req) => { const a = await auth(req); await G.markNotificationsRead(ctx, a.id); return { ok: true }; });

  // ---- arsa ----
  app.post('/api/parcels/:id/buy', async (req) => { const a = await auth(req); return G.buyParcel(ctx, a.id, P(req).id, idemKey(req)); });
  app.post('/api/parcels/:id/offer', async (req) => { const a = await auth(req); return G.offerParcel(ctx, a.id, P(req).id, B(req).amount); });
  app.post('/api/parcels/:id/accept-counter', async (req) => { const a = await auth(req); return G.acceptParcelCounter(ctx, a.id, P(req).id, Number(B(req).counter)); });

  // ---- proje ----
  app.post('/api/projects', async (req) => { const a = await auth(req); const p = await G.createProject(ctx, a.id, String(B(req).parcelId ?? ''), B(req).name); return { id: p.id }; });
  app.get('/api/projects/:id', async (req) => { const a = await auth(req); return G.projectDetail(ctx, a.id, P(req).id); });
  app.put('/api/projects/:id/design', async (req) => { const a = await auth(req); return G.updateDesign(ctx, a.id, P(req).id, B(req)); });
  app.post('/api/projects/:id/permit', async (req) => { const a = await auth(req); return G.submitPermit(ctx, a.id, P(req).id, idemKey(req)); });
  app.post('/api/projects/:id/start', async (req) => { const a = await auth(req); return G.startConstruction(ctx, a.id, P(req).id, idemKey(req)); });
  app.post('/api/projects/:id/cancel', async (req) => { const a = await auth(req); return G.cancelDraft(ctx, a.id, P(req).id); });
  app.post('/api/projects/:id/prices', async (req) => { const a = await auth(req); return G.setPrices(ctx, a.id, P(req).id, B(req)); });
  app.post('/api/projects/:id/listing', async (req) => { const a = await auth(req); return G.setListing(ctx, a.id, P(req).id, !!B(req).enabled); });

  // ---- satış ----
  app.post('/api/leads/:id/claim', async (req) => { const a = await auth(req); return G.claimLead(ctx, a.id, P(req).id); });
  app.post('/api/leads/:id/respond', async (req) => { const a = await auth(req); return G.respondLead(ctx, a.id, P(req).id, B(req)); });

  // ---- finans ----
  app.post('/api/finance/loan/draw', async (req) => { const a = await auth(req); return G.drawLoan(ctx, a.id, B(req).amount, idemKey(req)); });
  app.post('/api/finance/loan/repay', async (req) => { const a = await auth(req); return G.repayLoan(ctx, a.id, B(req).amount); });
  app.post('/api/finance/pay-payables', async (req) => { const a = await auth(req); return G.payPayables(ctx, a.id); });
  app.get('/api/finance/ledger', async (req) => { const a = await auth(req); return { entries: await G.ledgerEntries(ctx, a.id) }; });

  // ---- A4: ekip, satış yetkisi, pazar, kira ----
  app.get('/api/staff', async (req) => { const a = await auth(req); return A4.staffInfo(ctx, a.id); });
  app.post('/api/staff/hire', async (req) => { const a = await auth(req); return A4.hire(ctx, a.id, B(req).key); });
  app.post('/api/staff/:id/fire', async (req) => { const a = await auth(req); return A4.fire(ctx, a.id, P(req).id); });
  app.post('/api/projects/:id/auto-sales', async (req) => { const a = await auth(req); return A4.setAutoSales(ctx, a.id, P(req).id, B(req)); });
  app.get('/api/market', async (req) => { const a = await auth(req); return A4.marketListings(ctx, a.id); });
  app.post('/api/market/list', async (req) => { const a = await auth(req); return A4.listParcel(ctx, a.id, String(B(req).parcelId ?? ''), B(req).price); });
  app.post('/api/market/:id/cancel', async (req) => { const a = await auth(req); return A4.cancelListing(ctx, a.id, P(req).id); });
  app.post('/api/market/:id/buy', async (req) => { const a = await auth(req); return A4.buyListing(ctx, a.id, P(req).id); });
  app.post('/api/units/:id/rent', async (req) => { const a = await auth(req); return A4.rentUnit(ctx, a.id, P(req).id); });
  app.post('/api/units/:id/unrent', async (req) => { const a = await auth(req); return A4.unrentUnit(ctx, a.id, P(req).id); });

  // ---- A5: tesisler, sektörler, dünya pazarı, Ar-Ge ----
  app.get('/api/sectors', async () => A5.sectorCatalog());
  app.get('/api/industry', async (req) => { const a = await auth(req); return A5.industryOverview(ctx, a.id); });
  app.get('/api/world-market', async (req) => { await auth(req); return A5.worldMarket(ctx); });
  app.post('/api/facilities', async (req) => { const a = await auth(req); return A5.buildFacility(ctx, a.id, B(req)); });
  app.post('/api/facilities/:id/upgrade', async (req) => { const a = await auth(req); return A5.upgradeFacility(ctx, a.id, P(req).id); });
  app.post('/api/facilities/:id/pause', async (req) => { const a = await auth(req); return A5.setFacilityStatus(ctx, a.id, P(req).id, true); });
  app.post('/api/facilities/:id/resume', async (req) => { const a = await auth(req); return A5.setFacilityStatus(ctx, a.id, P(req).id, false); });
  app.post('/api/facilities/:id/close', async (req) => { const a = await auth(req); return A5.closeFacility(ctx, a.id, P(req).id); });
  app.post('/api/facilities/:id/automation', async (req) => { const a = await auth(req); return A5.setAutomation(ctx, a.id, P(req).id, B(req)); });
  app.post('/api/research', async (req) => { const a = await auth(req); return A5.doResearch(ctx, a.id, B(req).category); });
  app.post('/api/goods/sell', async (req) => { const a = await auth(req); return A5.sellGoods(ctx, a.id, B(req).sku, B(req).qty); });
  app.post('/api/goods/buy', async (req) => { const a = await auth(req); return A5.buyGoods(ctx, a.id, B(req).sku, B(req).qty); });

  // ---- A6: ülkeler, şubeler, kamu ihaleleri ----
  app.get('/api/countries', async (req) => { const a = await auth(req); return A6.countriesOverview(ctx, a.id); });
  app.post('/api/branches', async (req) => { const a = await auth(req); return A6.openBranch(ctx, a.id, B(req).country); });
  app.get('/api/tenders', async (req) => { const a = await auth(req); const qq = req.query as any; return A6.tendersOverview(ctx, a.id, qq?.country, { category: qq?.category, q: qq?.q, sort: qq?.sort }); });
  app.post('/api/tenders/:id/bid', async (req) => { const a = await auth(req); return A6.submitBid(ctx, a.id, P(req).id, B(req).amount); });
  app.post('/api/tenders/:id/withdraw', async (req) => { const a = await auth(req); return A6.withdrawBid(ctx, a.id, P(req).id); });

  // ---- A7: sosyal, ödüller, lig ----
  app.get('/api/friends', async (req) => { const a = await auth(req); return A7.friendsOverview(ctx, a.id); });
  app.post('/api/friends', async (req) => { const a = await auth(req); return A7.sendFriendRequest(ctx, a.id, B(req).username); });
  app.post('/api/friends/:id/accept', async (req) => { const a = await auth(req); return A7.respondFriend(ctx, a.id, P(req).id, true); });
  app.post('/api/friends/:id/decline', async (req) => { const a = await auth(req); return A7.respondFriend(ctx, a.id, P(req).id, false); });
  app.post('/api/friends/:id/remove', async (req) => { const a = await auth(req); return A7.removeFriend(ctx, a.id, P(req).id); });
  app.post('/api/blocks/:id', async (req) => { const a = await auth(req); return A7.setBlock(ctx, a.id, P(req).id, B(req).block !== false); });
  app.get('/api/messages', async (req) => { const a = await auth(req); return A7.listMessages(ctx, a.id, req.query); });
  app.post('/api/messages', async (req) => { const a = await auth(req); return A7.sendMessage(ctx, a.id, B(req)); });
  app.post('/api/messages/:id/report', async (req) => { const a = await auth(req); return A7.reportMessage(ctx, a.id, P(req).id, B(req).reason); });
  app.get('/api/rewards', async (req) => { const a = await auth(req); return A7.rewardsOverview(ctx, a.id); });
  app.post('/api/rewards/login', async (req) => { const a = await auth(req); return A7.claimLogin(ctx, a.id); });
  app.post('/api/rewards/missions/:id', async (req) => { const a = await auth(req); return A7.claimMission(ctx, a.id, P(req).id, B(req)?.period); });
  app.get('/api/league', async (req) => { const a = await auth(req); return A7.leagueOverview(ctx, a.id); });

  // ---- Görev defteri ----
  app.get('/api/quests', async (req) => { const a = await auth(req); return QB.questBook(ctx, a.id, req.query as any); });
  app.post('/api/quests/claim-all', async (req) => { const a = await auth(req); return QB.claimAllQuests(ctx, a.id); });
  app.post('/api/quests/:id/claim', async (req) => { const a = await auth(req); return QB.claimQuest(ctx, a.id, P(req).id); });

  // ---- A8: sosyal giriş, KVKK ----
  app.get('/api/auth/providers', async () => A8.providers(oauthEnv));
  app.get('/api/auth/oauth/:provider', async (req, reply) => {
    await rateLimit(ctx.db, `oauth:${req.ip}`, 30, 600_000);
    const { url, state } = A8.oauthStartUrl(oauthEnv, P(req).provider);
    reply.setCookie('mge_oauth', state, { httpOnly: true, sameSite: 'lax', secure: !!opts.secureCookies, path: '/api/auth/oauth', maxAge: 600 });
    return reply.redirect(url);
  });
  app.get('/api/auth/oauth/:provider/callback', async (req, reply) => {
    const q = req.query as Record<string, string>;
    try {
      const s = await A8.oauthCallback(ctx.db, oauthEnv, P(req).provider, q.code, q.state, req.cookies.mge_oauth, fetchImpl, req.headers['user-agent']);
      reply.clearCookie('mge_oauth', { path: '/api/auth/oauth' });
      setSession(reply, s);
      return reply.redirect('/');
    } catch (e) {
      const msg = e instanceof DomainError ? e.message : 'Giriş başarısız';
      return reply.redirect(`/?giris_hatasi=${encodeURIComponent(msg)}`);
    }
  });
  app.get('/api/account/export', async (req, reply) => {
    const a = await auth(req);
    reply.header('content-disposition', 'attachment; filename="muteahhit-verilerim.json"');
    return A8.exportData(ctx.db, a.id);
  });
  app.post('/api/account/delete', async (req, reply) => {
    const a = await auth(req);
    const r = await A8.deleteAccount(ctx.db, a.id, B(req).confirm);
    reply.clearCookie(COOKIE, { path: '/' });
    return r;
  });

  app.all('/api/*', async () => { throw new DomainError('NOT_FOUND', 'Uç nokta bulunamadı', 404); });

  if (opts.webDir && existsSync(opts.webDir)) {
    app.register(fstatic, { root: opts.webDir, prefix: '/' });
    app.setNotFoundHandler((req, reply) => (req.url.startsWith('/api/') ? reply.status(404).send({ code: 'NOT_FOUND' }) : reply.sendFile('index.html')));
  }
  return app;
}
