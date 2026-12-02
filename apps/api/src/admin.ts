/**
 * Yönetici paneli. Güvenlik:
 *  - Yönetici, sunucuda tanımlı kullanıcı adlarıdır (ADMIN_USERS ortam değişkeni ya da aşağıdaki varsayılan liste). İstemci beyanına güvenilmez.
 *  - Değiştiren her işlem "yönetici kilidi" ister: hesabın parolası yeniden girilir, o oturum 30 dakika açılır.
 *  - Her işlem admin_actions tablosuna yazılır (veritabanı değiştirmeyi ve silmeyi engeller).
 *  - Para hareketleri deftere kayıt olarak işlenir (hediye: Nakit / Ödül geliri; kesinti: Gider / Nakit); bakiyeler elle değiştirilmez.
 */
import { argon2Verify } from 'hash-wasm';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { ACCOUNTS, ASSET_ACCOUNTS, DomainError, LIABILITY_ACCOUNTS, NEWS_DEF, NEWS_DEFS } from '@mge/domain';
import { WORLD_ID, withTx, type Tx } from './db';
import type { Ctx } from './game';
import { hashPassword, rateLimit } from './auth';
import { cashOf, post } from './ledger';
import { jobStats, tickStats } from './jobs';
import { createNews, newsStats } from './news';
import { refreshNews } from './newsfx';
import { streetStats } from './streets';

/** Varsayılan yönetici kullanıcı adları (küçük harf). ADMIN_USERS ortam değişkeni verilirse o geçerlidir. */
export const ADMIN_DEFAULT: string[] = [];
export const ADMIN = { unlockMin: 30, maxGift: 100_000_000_000_00, pageSize: 40 } as const; // tek işlemde en çok 100 milyar ₺
const admins = () => (process.env.ADMIN_USERS ? process.env.ADMIN_USERS.split(',') : ADMIN_DEFAULT).map((s) => s.trim().toLowerCase()).filter(Boolean);
/** Etkinleştirme kodunun SHA-256 özeti. Kodun kendisi depoda yoktur; yalnız oyunun sahibine verilmiştir ve bir kez kullanılır. */
const CLAIM_HASH = '0bc6c5c7f2f10c2f0cff302c32615d8ad6768b7dc4d809dfffe7bc5e401eed9c';
const claimHash = () => process.env.ADMIN_CLAIM_HASH ?? CLAIM_HASH;
const adminIds = new Set<string>();
/** Veritabanındaki yönetici hesaplarını belleğe alır (açılışta ve tanımlama sonrası). */
export async function loadAdmins(db: { query: Tx['query'] }) {
  const rows = (await db.query('SELECT account_id FROM admin_accounts')).rows;
  adminIds.clear(); for (const r of rows) adminIds.add(r.account_id);
}
export const isAdmin = (a: { id?: string | null; username?: string | null; account_id?: string | null } | null | undefined) =>
  !!a && ((!!a.username && admins().includes(String(a.username).toLowerCase())) || adminIds.has(String(a.id ?? a.account_id ?? '')));
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
/**
 * İlk yönetici tanımlama: giriş yapmış hesap, tek kullanımlık kodu girer. Bir yönetici tanımlandıktan sonra kod geçersizdir;
 * sonraki yöneticiler yalnız sunucu ayarıyla (ADMIN_USERS) eklenir.
 */
export async function claim(ctx: Ctx, a: Acc, code: unknown) {
  await rateLimit(ctx.db, `admin-claim:${a.id}`, 5, 3_600_000);
  await rateLimit(ctx.db, 'admin-claim:hepsi', 30, 3_600_000);
  const h = claimHash(), given = Buffer.from(sha(String(code ?? '').trim()), 'hex');
  if (!/^[0-9a-f]{64}$/.test(h)) throw new DomainError('FORBIDDEN', 'Yönetici tanımlama kapalı', 403);
  return withTx(ctx.db, async (c) => {
    await c.query(`SELECT pg_advisory_xact_lock(hashtext('admin-claim'))`);
    if ((await c.query('SELECT 1 FROM admin_accounts LIMIT 1')).rowCount) throw new DomainError('ALREADY_CLAIMED', 'Yönetici zaten tanımlı; bu kod artık geçersiz', 409);
    if (!timingSafeEqual(given, Buffer.from(h, 'hex'))) throw new DomainError('INVALID_CREDENTIALS', 'Etkinleştirme kodu hatalı', 401);
    await c.query('INSERT INTO admin_accounts(account_id, how) VALUES ($1, $2)', [a.id, 'etkinlestirme-kodu']);
    await c.query('INSERT INTO admin_actions(admin_account_id,action,target,detail) VALUES ($1,$2,$3,$4)', [a.id, 'yonetici-tanimlandi', a.id, JSON.stringify({ username: a.username })]);
    await loadAdmins(c);
    return { admin: true };
  });
}
type Acc = { id: string; username: string; email: string };

export function requireAdmin(a: Acc) { if (!isAdmin(a)) throw new DomainError('FORBIDDEN', 'Bu bölüm yalnız yöneticiye açıktır', 403); }
/** Değiştiren işlemler için: oturumun yönetici kilidi açık olmalı. */
export async function requireUnlocked(ctx: Ctx, a: Acc, token?: string) {
  requireAdmin(a);
  const r = await ctx.db.query('SELECT 1 FROM sessions WHERE token_hash=$1 AND account_id=$2 AND admin_until > now()', [sha(token ?? ''), a.id]);
  if (!r.rowCount) throw new DomainError('ADMIN_LOCKED', 'Yönetici kilidi kapalı: parolanı yeniden gir', 423);
  await rateLimit(ctx.db, `admin:${a.id}`, 120, 60_000);
}
export async function unlock(ctx: Ctx, a: Acc, token: string | undefined, password: unknown) {
  requireAdmin(a);
  await rateLimit(ctx.db, `admin-unlock:${a.id}`, 8, 10 * 60_000);
  const h = String((await ctx.db.query('SELECT password_hash FROM accounts WHERE id=$1', [a.id])).rows[0]?.password_hash ?? '');
  if (!h.startsWith('$argon2')) throw new DomainError('NO_PASSWORD', 'Bu hesapta parola yok (sosyal giriş). Yönetici kilidi için hesaba parola tanımlanmalı.', 409);
  if (!(await argon2Verify({ password: String(password ?? ''), hash: h }))) { await log(ctx, a, 'kilit-hatali', a.username, {}); throw new DomainError('INVALID_CREDENTIALS', 'Parola hatalı', 401); }
  const r = await ctx.db.query(`UPDATE sessions SET admin_until = now() + interval '${ADMIN.unlockMin} minutes' WHERE token_hash=$1 AND account_id=$2 RETURNING admin_until`, [sha(token ?? ''), a.id]);
  if (!r.rowCount) throw new DomainError('UNAUTHENTICATED', 'Oturum bulunamadı', 401);
  await log(ctx, a, 'kilit-acildi', a.username, {});
  return { until: new Date(r.rows[0].admin_until).toISOString() };
}
export async function lock(ctx: Ctx, a: Acc, token?: string) {
  await ctx.db.query('UPDATE sessions SET admin_until = NULL WHERE token_hash=$1 AND account_id=$2', [sha(token ?? ''), a.id]);
  return { ok: true };
}
export async function status(ctx: Ctx, a: Acc, token?: string) {
  await loadAdmins(ctx.db);
  if (!isAdmin(a)) return { admin: false, unlocked: false, until: null, claimable: /^[0-9a-f]{64}$/.test(claimHash()) && !(await ctx.db.query('SELECT 1 FROM admin_accounts LIMIT 1')).rowCount };
  const r = await ctx.db.query('SELECT admin_until FROM sessions WHERE token_hash=$1 AND account_id=$2 AND admin_until > now()', [sha(token ?? ''), a.id]);
  return { admin: true, unlocked: !!r.rowCount, until: r.rowCount ? new Date(r.rows[0].admin_until).toISOString() : null };
}
async function log(ctx: Ctx | { db: Tx }, a: Acc, action: string, target: string | null, detail: Record<string, unknown>) {
  await (ctx.db as any).query('INSERT INTO admin_actions(admin_account_id,action,target,detail) VALUES ($1,$2,$3,$4)', [a.id, action, target, JSON.stringify(detail)]);
}
const money = (v: unknown, max: number = ADMIN.maxGift) => {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v <= 0 || v > max) throw new DomainError('INVALID_AMOUNT', 'Tutar geçersiz (kuruş cinsinden pozitif tam sayı olmalı)');
  return v;
};
const text = (v: unknown, max: number, need = false) => { const s = String(v ?? '').trim().slice(0, max); if (need && !s) throw new DomainError('VALIDATION', 'Metin boş olamaz'); return s; };
const NW = `COALESCE((SELECT SUM(CASE WHEN l.account_code = ANY($1) THEN l.debit-l.credit WHEN l.account_code = ANY($2) THEN -(l.credit-l.debit) ELSE 0 END) FROM journal_lines l WHERE l.company_id=c.id),0)::bigint`;
const CASH = `COALESCE((SELECT SUM(l.debit-l.credit) FROM journal_lines l WHERE l.company_id=c.id AND l.account_code='${ACCOUNTS.CASH}'),0)::bigint`;

// ---------------- görüntüleme ----------------
export async function overview(ctx: Ctx, a: Acc) {
  requireAdmin(a);
  const q = async (sql: string, p: unknown[] = []) => (await ctx.db.query(sql, p)).rows[0];
  const acc = await q(`SELECT count(*) FILTER (WHERE NOT is_npc AND deleted_at IS NULL)::int players, count(*) FILTER (WHERE is_npc)::int npcs, count(*) FILTER (WHERE banned_at IS NOT NULL)::int banned,
      count(*) FILTER (WHERE NOT is_npc AND last_seen_at > now() - interval '15 minutes')::int online, count(*) FILTER (WHERE NOT is_npc AND last_seen_at > now() - interval '24 hours')::int active_day,
      count(*) FILTER (WHERE NOT is_npc AND created_at > now() - interval '24 hours')::int new_day FROM accounts`);
  const eco = await q(`SELECT count(*)::int companies, COALESCE(SUM(${CASH}),0)::bigint cash, COALESCE(SUM(${NW}),0)::bigint net_worth FROM companies c WHERE c.world_id=$3 AND NOT c.is_npc`, [ASSET_ACCOUNTS, LIABILITY_ACCOUNTS, WORLD_ID]);
  const land = await q(`SELECT count(*)::int total, count(*) FILTER (WHERE owner_company_id IS NOT NULL)::int owned, count(*) FILTER (WHERE status='listed')::int listed FROM parcels`);
  const proj = await q(`SELECT count(*)::int total, count(*) FILTER (WHERE status='construction')::int building, count(*) FILTER (WHERE status IN ('ready','completed'))::int done FROM projects`);
  const misc = await q(`SELECT (SELECT count(*) FROM facilities WHERE status<>'closed')::int facilities, (SELECT count(*) FROM tenders WHERE status='open')::int tenders, (SELECT count(*) FROM news_events WHERE ends_at > now())::int news,
      (SELECT count(*) FROM generated_mahalle)::int regions, pg_database_size(current_database())::bigint db_bytes, (SELECT count(*) FROM journal_entries)::bigint entries`);
  const gifts = await q(`SELECT COALESCE(SUM(l.debit),0)::bigint total, count(DISTINCT e.id)::int n FROM journal_entries e JOIN journal_lines l ON l.entry_id=e.id WHERE e.source='admin-gift' AND l.account_code='${ACCOUNTS.CASH}'`);
  const top = (await ctx.db.query(`SELECT c.id, c.name, c.color, ac.username, ${CASH} cash, ${NW} net_worth FROM companies c JOIN accounts ac ON ac.id=c.account_id WHERE c.world_id=$3 AND NOT c.is_npc ORDER BY net_worth DESC LIMIT 10`, [ASSET_ACCOUNTS, LIABILITY_ACCOUNTS, WORLD_ID])).rows;
  return {
    serverTime: new Date(ctx.now()).toISOString(), accounts: acc, economy: { ...eco, cash: Number(eco.cash), net_worth: Number(eco.net_worth) }, land, projects: proj,
    misc: { ...misc, db_bytes: Number(misc.db_bytes), entries: Number(misc.entries) }, gifts: { total: Number(gifts.total), count: gifts.n },
    top: top.map((r) => ({ ...r, cash: Number(r.cash), net_worth: Number(r.net_worth) })),
    server: { tick: tickStats, jobs: Object.fromEntries(Object.entries(jobStats).map(([k, v]) => [k, { runs: v.runs, errors: v.errors, lastMs: v.lastMs, maxMs: v.maxMs, lastError: v.lastError, lastErrorAt: v.lastErrorAt }])), news: newsStats, streets: { tilesFetched: streetStats.tilesFetched, failures: streetStats.failures, lastError: streetStats.lastError } },
    admins: [...admins(), ...(await ctx.db.query('SELECT ac.username FROM admin_accounts x JOIN accounts ac ON ac.id=x.account_id')).rows.map((r) => String(r.username).toLowerCase())],
  };
}
export async function users(ctx: Ctx, a: Acc, o: { q?: unknown; page?: unknown; npc?: unknown; sort?: unknown }) {
  requireAdmin(a);
  const term = `%${text(o.q, 60).toLowerCase()}%`, page = Math.max(0, Math.floor(Number(o.page) || 0)), npc = o.npc === '1' || o.npc === true;
  const sort = o.sort === 'yeni' ? 'ac.created_at DESC' : o.sort === 'son' ? 'ac.last_seen_at DESC NULLS LAST' : o.sort === 'nakit' ? 'cash DESC' : 'net_worth DESC';
  const rows = (await ctx.db.query(
    `SELECT ac.id account_id, ac.username, ac.email, ac.created_at, ac.last_seen_at, ac.banned_at, ac.ban_reason, ac.is_npc, c.id company_id, c.name, c.color, c.reputation, c.credit_score, c.delivered_projects,
            CASE WHEN c.id IS NULL THEN 0 ELSE ${CASH} END cash, CASE WHEN c.id IS NULL THEN 0 ELSE ${NW} END net_worth
     FROM accounts ac LEFT JOIN companies c ON c.account_id=ac.id AND c.world_id=$3
     WHERE ac.deleted_at IS NULL AND ac.is_npc = $4 AND (lower(ac.username) LIKE $5 OR lower(ac.email) LIKE $5 OR lower(COALESCE(c.name,'')) LIKE $5)
     ORDER BY ${sort}, ac.created_at LIMIT ${ADMIN.pageSize + 1} OFFSET ${page * ADMIN.pageSize}`, [ASSET_ACCOUNTS, LIABILITY_ACCOUNTS, WORLD_ID, npc, term])).rows;
  return { page, more: rows.length > ADMIN.pageSize, users: rows.slice(0, ADMIN.pageSize).map((r) => ({ ...r, cash: Number(r.cash), net_worth: Number(r.net_worth), admin: isAdmin(r) })) };
}
export async function userDetail(ctx: Ctx, a: Acc, accountId: string) {
  requireAdmin(a);
  const ac = (await ctx.db.query('SELECT id, username, email, created_at, last_seen_at, banned_at, ban_reason, is_npc, kvkk_accepted_at, (password_hash IS NOT NULL) has_password FROM accounts WHERE id=$1 AND deleted_at IS NULL', [accountId])).rows[0];
  if (!ac) throw new DomainError('NOT_FOUND', 'Hesap bulunamadı', 404);
  const c = (await ctx.db.query(`SELECT c.*, ${CASH} cash, ${NW} net_worth FROM companies c WHERE c.account_id=$3 AND c.world_id=$4`, [ASSET_ACCOUNTS, LIABILITY_ACCOUNTS, accountId, WORLD_ID])).rows[0] ?? null;
  if (!c) return { account: { ...ac, admin: isAdmin(ac) }, company: null };
  const n = (await ctx.db.query(
    `SELECT (SELECT count(*) FROM parcels WHERE owner_company_id=$1)::int parcels, (SELECT count(*) FROM projects WHERE company_id=$1)::int projects, (SELECT count(*) FROM facilities WHERE company_id=$1 AND status<>'closed')::int facilities,
            (SELECT count(*) FROM loans WHERE company_id=$1 AND status='active')::int loans, (SELECT COALESCE(SUM(outstanding),0) FROM loans WHERE company_id=$1 AND status='active')::bigint debt,
            (SELECT count(*) FROM branches WHERE company_id=$1)::int branches, (SELECT count(*) FROM diplomas WHERE company_id=$1)::int diplomas, (SELECT count(*) FROM sessions WHERE account_id=$2 AND expires_at > now())::int sessions`, [c.id, accountId])).rows[0];
  const journal = (await ctx.db.query(`SELECT e.source, e.description, e.occurred_at, (SELECT COALESCE(SUM(l.debit-l.credit),0) FROM journal_lines l WHERE l.entry_id=e.id AND l.account_code='${ACCOUNTS.CASH}')::bigint cash FROM journal_entries e WHERE e.company_id=$1 ORDER BY e.occurred_at DESC, e.id DESC LIMIT 25`, [c.id])).rows;
  const hist = (await ctx.db.query(`SELECT x.action, x.detail, x.at, ad.username admin FROM admin_actions x JOIN accounts ad ON ad.id=x.admin_account_id WHERE x.target IN ($1,$2) ORDER BY x.id DESC LIMIT 20`, [accountId, c.id])).rows;
  return {
    account: { ...ac, admin: isAdmin(ac) },
    company: { id: c.id, name: c.name, color: c.color, scenario: c.scenario, home: c.home_country, reputation: c.reputation, creditScore: c.credit_score, delivered: c.delivered_projects, goodwill: c.goodwill, createdAt: c.created_at, cash: Number(c.cash), netWorth: Number(c.net_worth) },
    counts: { ...n, debt: Number(n.debt) }, journal: journal.map((j) => ({ ...j, cash: Number(j.cash) })), history: hist,
  };
}
export async function audit(ctx: Ctx, a: Acc, page: unknown) {
  requireAdmin(a);
  const p = Math.max(0, Math.floor(Number(page) || 0));
  const rows = (await ctx.db.query(`SELECT x.id, x.action, x.target, x.detail, x.at, ad.username admin FROM admin_actions x JOIN accounts ad ON ad.id=x.admin_account_id ORDER BY x.id DESC LIMIT 61 OFFSET ${p * 60}`)).rows;
  return { page: p, more: rows.length > 60, actions: rows.slice(0, 60) };
}

// ---------------- değiştiren işlemler (kilit açık olmalı; hepsi kayda geçer) ----------------
async function giftTx(c: Tx, a: Acc, companyId: string, amount: number, note: string, now: number, batch: string) {
  const co = (await c.query('SELECT id, name FROM companies WHERE id=$1 AND world_id=$2 FOR UPDATE', [companyId, WORLD_ID])).rows[0];
  if (!co) throw new DomainError('NOT_FOUND', 'Şirket bulunamadı', 404);
  await post(c, co.id, now, { source: 'admin-gift', sourceId: `${batch}:${co.id}`, description: `Yönetim hediyesi${note ? `: ${note}` : ''}`, lines: [{ acct: ACCOUNTS.CASH, debit: amount }, { acct: ACCOUNTS.REWARD, credit: amount }] });
  await c.query('INSERT INTO notifications(company_id,severity,message,ref,dedupe_key) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (company_id,dedupe_key) DO NOTHING',
    [co.id, 'firsat', `🎁 Yönetimden hediye: ${(amount / 100).toLocaleString('tr-TR')} ₺${note ? ` — ${note}` : ''}`, 'finance', `hediye-${batch}`]);
  return co;
}
/** Tek şirkete ya da tüm gerçek oyunculara nakit hediye (deftere ödül geliri olarak işlenir). */
export async function gift(ctx: Ctx, a: Acc, b: any) {
  const amount = money(b?.amount), note = text(b?.note, 120), batch = randomUUID(), now = ctx.now();
  if (b?.all === true) {
    const ids = (await ctx.db.query('SELECT c.id FROM companies c JOIN accounts ac ON ac.id=c.account_id WHERE c.world_id=$1 AND NOT c.is_npc AND ac.deleted_at IS NULL AND ac.banned_at IS NULL ORDER BY c.id', [WORLD_ID])).rows.map((r) => r.id as string);
    for (const id of ids) await withTx(ctx.db, (c) => giftTx(c, a, id, amount, note, now, batch));
    await log(ctx, a, 'hediye-herkese', null, { amount, note, companies: ids.length, total: amount * ids.length });
    return { count: ids.length, total: amount * ids.length };
  }
  const co = await withTx(ctx.db, (c) => giftTx(c, a, String(b?.companyId), amount, note, now, batch));
  await log(ctx, a, 'hediye', co.id, { amount, note, company: co.name });
  return { count: 1, total: amount };
}
/** Şirketten nakit kesinti (ceza/düzeltme): gider yazılır; kasadaki nakdi aşamaz. */
export async function deduct(ctx: Ctx, a: Acc, b: any) {
  const amount = money(b?.amount), note = text(b?.note, 120, true), now = ctx.now();
  const r = await withTx(ctx.db, async (c) => {
    const co = (await c.query('SELECT id, name FROM companies WHERE id=$1 AND world_id=$2 FOR UPDATE', [String(b?.companyId), WORLD_ID])).rows[0];
    if (!co) throw new DomainError('NOT_FOUND', 'Şirket bulunamadı', 404);
    const pay = Math.min(amount, Math.max(0, await cashOf(c, co.id)));
    if (pay <= 0) throw new DomainError('INSUFFICIENT_CASH', 'Şirketin kasasında nakit yok', 409);
    await post(c, co.id, now, { source: 'admin-adjust', sourceId: randomUUID(), description: `Yönetim kesintisi: ${note}`, lines: [{ acct: ACCOUNTS.OPEX, debit: pay }, { acct: ACCOUNTS.CASH, credit: pay }] });
    await c.query('INSERT INTO notifications(company_id,severity,message,ref,dedupe_key) VALUES ($1,$2,$3,$4,$5)', [co.id, 'dikkat', `Yönetim kesintisi: ${(pay / 100).toLocaleString('tr-TR')} ₺ — ${note}`, 'finance', `kesinti-${randomUUID()}`]);
    return { co, pay };
  });
  await log(ctx, a, 'kesinti', r.co.id, { amount: r.pay, asked: amount, note, company: r.co.name });
  return { deducted: r.pay };
}
export async function setCompany(ctx: Ctx, a: Acc, companyId: string, b: any) {
  const set: string[] = [], val: unknown[] = [companyId], ch: Record<string, unknown> = {};
  const int = (v: unknown, lo: number, hi: number) => { const n = Number(v); if (!Number.isInteger(n) || n < lo || n > hi) throw new DomainError('VALIDATION', `Değer ${lo}–${hi} arasında tam sayı olmalı`); return n; };
  if (b?.reputation !== undefined) { val.push(int(b.reputation, 0, 100)); set.push(`reputation=$${val.length}`); ch.reputation = b.reputation; }
  if (b?.creditScore !== undefined) { val.push(int(b.creditScore, 0, 1900)); set.push(`credit_score=$${val.length}`); ch.creditScore = b.creditScore; }
  if (b?.name !== undefined) { val.push(text(b.name, 40, true)); set.push(`name=$${val.length}`); ch.name = b.name; }
  if (!set.length) throw new DomainError('VALIDATION', 'Değişecek alan yok');
  const r = await ctx.db.query(`UPDATE companies SET ${set.join(', ')}, version=version+1 WHERE id=$1 AND world_id='${WORLD_ID}' RETURNING id, name, reputation, credit_score`, val);
  if (!r.rowCount) throw new DomainError('NOT_FOUND', 'Şirket bulunamadı', 404);
  await log(ctx, a, 'sirket-duzenle', companyId, ch);
  return r.rows[0];
}
export async function ban(ctx: Ctx, a: Acc, accountId: string, b: any) {
  const t = (await ctx.db.query('SELECT id, username, is_npc FROM accounts WHERE id=$1 AND deleted_at IS NULL', [accountId])).rows[0];
  if (!t) throw new DomainError('NOT_FOUND', 'Hesap bulunamadı', 404);
  if (t.id === a.id || isAdmin(t)) throw new DomainError('VALIDATION', 'Yönetici hesabı engellenemez', 409);
  const on = b?.on !== false, reason = text(b?.reason, 200, on);
  await ctx.db.query('UPDATE accounts SET banned_at=$2, ban_reason=$3 WHERE id=$1', [accountId, on ? new Date() : null, on ? reason : null]);
  if (on) await ctx.db.query('DELETE FROM sessions WHERE account_id=$1', [accountId]);
  await log(ctx, a, on ? 'engelle' : 'engel-kaldir', accountId, { username: t.username, reason });
  return { banned: on };
}
/** Geçici parola üretir (yalnız bu yanıtta görünür), tüm oturumları kapatır. Kayda parola yazılmaz. */
export async function resetPassword(ctx: Ctx, a: Acc, accountId: string) {
  const t = (await ctx.db.query('SELECT id, username, is_npc FROM accounts WHERE id=$1 AND deleted_at IS NULL', [accountId])).rows[0];
  if (!t || t.is_npc) throw new DomainError('NOT_FOUND', 'Hesap bulunamadı', 404);
  if (isAdmin(t) && t.id !== a.id) throw new DomainError('VALIDATION', 'Başka bir yöneticinin parolası sıfırlanamaz', 409);
  const temp = randomBytes(9).toString('base64url');
  await ctx.db.query('UPDATE accounts SET password_hash=$2 WHERE id=$1', [accountId, await hashPassword(temp)]);
  await ctx.db.query('DELETE FROM sessions WHERE account_id=$1 AND account_id <> $2', [accountId, a.id]);
  await log(ctx, a, 'parola-sifirla', accountId, { username: t.username });
  return { username: t.username, tempPassword: temp };
}
/** Bildirim: tek şirkete ya da tüm gerçek oyunculara (duyuru). */
export async function announce(ctx: Ctx, a: Acc, b: any) {
  const msg = text(b?.message, 300, true), key = `duyuru-${randomUUID()}`;
  const r = b?.all === true
    ? await ctx.db.query(`INSERT INTO notifications(company_id,severity,message,ref,dedupe_key) SELECT c.id, 'bilgi', $1, NULL, $2 FROM companies c WHERE c.world_id=$3 AND NOT c.is_npc`, [`📣 ${msg}`, key, WORLD_ID])
    : await ctx.db.query(`INSERT INTO notifications(company_id,severity,message,ref,dedupe_key) SELECT c.id, 'bilgi', $1, NULL, $2 FROM companies c WHERE c.id=$3`, [`📣 ${msg}`, key, String(b?.companyId)]);
  if (!r.rowCount) throw new DomainError('NOT_FOUND', 'Alıcı bulunamadı', 404);
  await log(ctx, a, b?.all === true ? 'duyuru-herkese' : 'bildirim', b?.all === true ? null : String(b?.companyId), { message: msg, count: r.rowCount });
  return { count: r.rowCount };
}
// ---- haberler ----
export async function newsAdmin(ctx: Ctx, a: Acc) {
  requireAdmin(a);
  const rows = (await ctx.db.query('SELECT * FROM news_events WHERE world_id=$1 ORDER BY (ends_at > now()) DESC, id DESC LIMIT 60', [WORLD_ID])).rows;
  const cities = (await ctx.db.query(`SELECT id, name, country_code FROM cities WHERE id NOT LIKE 'wc-%' ORDER BY name`)).rows;
  return { defs: NEWS_DEFS.map((d) => ({ id: d.id, cat: d.cat, icon: d.icon, scope: d.scope, title: d.title, land: d.land, sale: d.sale, demand: d.demand, build: d.build, rate: d.rate, damage: d.damage, minutes: d.minutes })), cities,
    events: rows.map((e) => ({ id: Number(e.id), defId: e.def_id, title: e.title, place: e.place, scope: e.scope, land: Number(e.land), sale: Number(e.sale), demand: Number(e.demand), build: Number(e.build), rate: Number(e.rate), damage: Number(e.damage), startsAt: e.starts_at, endsAt: e.ends_at, active: new Date(e.ends_at).getTime() > ctx.now(), manual: Number(e.slot) < -1000 })) };
}
/** Elle haber yayınla: tür ve yer seçilir; etkiler verilmezse türün aralığından zarla belirlenir. */
export async function publishNews(ctx: Ctx, a: Acc, b: any) {
  const d = NEWS_DEF[String(b?.defId)];
  if (!d) throw new DomainError('VALIDATION', 'Haber türü geçersiz');
  let scope_id: string, city_id: string | null = null, country = 'TR', place: string;
  if (d.scope === 'country') {
    const k = (await ctx.db.query('SELECT code, name FROM countries WHERE code=$1', [String(b?.country ?? 'TR').toUpperCase()])).rows[0];
    if (!k) throw new DomainError('VALIDATION', 'Ülke bulunamadı');
    scope_id = k.code; country = k.code; place = k.name;
  } else {
    const city = (await ctx.db.query('SELECT id, name, country_code FROM cities WHERE id=$1', [String(b?.cityId)])).rows[0];
    if (!city) throw new DomainError('VALIDATION', 'Şehir seç');
    city_id = city.id; country = city.country_code; scope_id = city.id; place = city.name;
    if (d.scope === 'district') {
      const dist = b?.districtId ? (await ctx.db.query('SELECT id, name FROM districts WHERE id=$1 AND city_id=$2', [String(b.districtId), city.id])).rows[0] : (await ctx.db.query('SELECT id, name FROM districts WHERE city_id=$1 ORDER BY random() LIMIT 1', [city.id])).rows[0];
      if (!dist) throw new DomainError('VALIDATION', 'Bu şehirde ilçe/semt bulunamadı');
      scope_id = dist.id; place = `${city.name} · ${dist.name}`;
    }
  }
  const roll: Record<string, number> = {};
  for (const k of ['land', 'sale', 'demand', 'build', 'rate', 'damage', 'minutes'] as const) {
    if (b?.[k] === undefined || b[k] === null || b[k] === '') continue;
    const n = Number(b[k]);
    const lim = k === 'minutes' ? [5, 1440] : k === 'damage' ? [0, 10] : k === 'rate' ? [-10, 10] : [-50, 60];
    if (!Number.isFinite(n) || n < lim[0] || n > lim[1]) throw new DomainError('VALIDATION', `${k} değeri ${lim[0]} ile ${lim[1]} arasında olmalı`);
    roll[k] = n;
  }
  const slot = -1_000_000 - Math.floor(Math.random() * 1_000_000_000);
  const id = await createNews(ctx, slot, { defId: d.id, scope_id, city_id, country_code: country, place, roll });
  if (!id) throw new DomainError('DUPLICATE', 'Aynı yerde aynı haber zaten yürürlükte', 409);
  await log(ctx, a, 'haber-yayinla', String(id), { defId: d.id, place, ...roll });
  return { id };
}
export async function endNews(ctx: Ctx, a: Acc, id: string) {
  const r = await ctx.db.query('UPDATE news_events SET ends_at = $2 WHERE id=$1 AND ends_at > $2 RETURNING title', [Number(id), new Date(ctx.now())]);
  if (!r.rowCount) throw new DomainError('NOT_FOUND', 'Yürürlükte böyle bir haber yok', 404);
  await refreshNews(ctx.db, ctx.now());
  await log(ctx, a, 'haber-bitir', String(id), { title: r.rows[0].title });
  return { ok: true };
}
// ---- parseller ----
export async function parcelAdmin(ctx: Ctx, a: Acc, parcelId: string) {
  requireAdmin(a);
  const p = (await ctx.db.query(`SELECT p.id, p.no, p.city_id, p.district_id, p.mahalle_id, p.area_m2, p.zoning, p.status, p.owner_type, p.asking_price, p.reserve_price, p.built_pct, p.owner_company_id, c.name owner_name FROM parcels p LEFT JOIN companies c ON c.id=p.owner_company_id WHERE p.id=$1`, [parcelId])).rows[0];
  if (!p) throw new DomainError('NOT_FOUND', 'Parsel bulunamadı', 404);
  return { parcel: p };
}
/** Sahipsiz bir parselin fiyatını değiştirir ya da parseli bir şirkete hediye eder (deftere arsa / ödül geliri olarak işlenir). */
export async function parcelUpdate(ctx: Ctx, a: Acc, parcelId: string, b: any) {
  const now = ctx.now();
  const out = await withTx(ctx.db, async (c) => {
    const co = b?.giveTo ? (await c.query('SELECT id, name FROM companies WHERE id=$1 AND world_id=$2 FOR UPDATE', [String(b.giveTo), WORLD_ID])).rows[0] : null;
    if (b?.giveTo && !co) throw new DomainError('NOT_FOUND', 'Şirket bulunamadı', 404);
    const p = (await c.query('SELECT * FROM parcels WHERE id=$1 FOR UPDATE', [parcelId])).rows[0];
    if (!p) throw new DomainError('NOT_FOUND', 'Parsel bulunamadı', 404);
    if (p.owner_company_id || p.project_id) throw new DomainError('VALIDATION', 'Sahipli ya da projeli parsel yönetimden değiştirilemez', 409);
    if (co) {
      if (p.owner_type !== 'ozel' || p.status !== 'listed') throw new DomainError('VALIDATION', 'Yalnız satılık özel parsel hediye edilebilir', 409);
      const value = Number(p.asking_price);
      await post(c, co.id, now, { source: 'admin-gift', sourceId: `parsel:${p.id}`, description: `Yönetim hediyesi (arsa): ${p.no}`, lines: [{ acct: ACCOUNTS.LAND, debit: value }, { acct: ACCOUNTS.REWARD, credit: value }] });
      await c.query(`UPDATE parcels SET owner_company_id=$2, status='owned', acquired_price=$3, version=version+1 WHERE id=$1`, [p.id, co.id, value]);
      await c.query('INSERT INTO notifications(company_id,severity,message,ref,dedupe_key) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (company_id,dedupe_key) DO NOTHING', [co.id, 'firsat', `🎁 Yönetimden hediye arsa: ${p.no} (${Math.round(Number(p.area_m2)).toLocaleString('tr-TR')} m²)`, `parcel:${p.id}`, `hediye-parsel-${p.id}`]);
      return { action: 'parsel-hediye', detail: { company: co.name, companyId: co.id, value } };
    }
    const price = money(b?.price, 10_000_000_000_00);
    await c.query('UPDATE parcels SET asking_price=$2, reserve_price=$3, version=version+1 WHERE id=$1', [p.id, price, Math.round(price * 0.92)]);
    return { action: 'parsel-fiyat', detail: { from: Number(p.asking_price), to: price } };
  });
  await log(ctx, a, out.action, parcelId, out.detail);
  return out;
}
