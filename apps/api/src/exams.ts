/**
 * Meslek sınavları ve sokak hayvanları.
 * Sınav: bankadan rastgele 30 soru, seçenek sırası karıştırılır ve doğru cevaplar YALNIZ sunucuda tutulur.
 * İstemci yalnızca seçtiği şık numaralarını gönderir; puanı sunucu hesaplar. 21/30 ile diploma verilir.
 */
import { randomUUID } from 'node:crypto';
import { ACCOUNTS, EXAM, EXAMS, EXAM_BY_ID, SECTOR, SKU, STRAY, STRAY_CASES, DomainError, between, gameDay, hashString, srng } from '@mge/domain';
import { WORLD_ID, withTx } from './db';
import { EXAM_BANKS, type QRow } from './examBanks';
import { cashOf, post } from './ledger';
import { companyOf, notify, settleCompany, type Ctx } from './game';
import { addGoodwill, payFood } from './straycore';
import { feed } from './worldfeed';

const iso = (d: any) => (d ? new Date(d).toISOString() : null);
async function coIdOf(ctx: Ctx, accountId: string) {
  const r = await ctx.db.query('SELECT id FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId]);
  if (!r.rowCount) throw new DomainError('NO_COMPANY', 'Önce şirket kur', 404);
  return r.rows[0].id as string;
}

/** Fisher–Yates, tohumlu. */
function shuffle<T>(r: () => number, a: T[]): T[] {
  const x = a.slice();
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
}
/** Kararlı soru kimliği: banka sırası değişse de eski denemeler doğru soruyu bulur. */
const qidOf = (row: QRow) => hashString(row[0]).toString(36);
function rowOf(profession: string, x: { q: number; id?: string }): QRow {
  const bank = EXAM_BANKS[profession];
  if (x.id) { const r = bank.find((row) => qidOf(row) === x.id); if (r) return r; }
  const r = bank[x.q];
  if (!r) throw new DomainError('EXAM_STALE', 'Sınav sorusu artık bankada yok; sınavı yeniden başlat', 409);
  return r;
}
const cooldownMs = (ctx: Ctx) => Math.max(1000, Math.round(EXAM.retryMin * 60_000 * ctx.timeFactor));
const durationMs = (ctx: Ctx) => Math.max(1000, Math.round(EXAM.minutes * 60_000 * ctx.timeFactor));

export async function examsOverview(ctx: Ctx, accountId: string) {
  const coId = await coIdOf(ctx, accountId);
  const now = ctx.now();
  const dips = new Map((await ctx.db.query('SELECT * FROM diplomas WHERE company_id=$1', [coId])).rows.map((d: any) => [d.profession, d]));
  const last = new Map((await ctx.db.query(`SELECT DISTINCT ON (profession) * FROM exam_attempts WHERE company_id=$1 ORDER BY profession, started_at DESC`, [coId])).rows.map((a: any) => [a.profession, a]));
  const tries = new Map((await ctx.db.query(`SELECT profession, count(*)::int n, max(score) best FROM exam_attempts WHERE company_id=$1 AND submitted_at IS NOT NULL GROUP BY 1`, [coId])).rows.map((a: any) => [a.profession, a]));
  const open = (await ctx.db.query(`SELECT id, profession, expires_at FROM exam_attempts WHERE company_id=$1 AND submitted_at IS NULL AND expires_at > $2`, [coId, new Date(now)])).rows[0];
  return {
    rules: { questions: EXAM.questions, pass: EXAM.pass, minutes: EXAM.minutes, retryMin: EXAM.retryMin },
    open: open ? { attemptId: open.id, profession: open.profession, expiresAt: iso(open.expires_at) } : null,
    exams: EXAMS.map((e) => {
      const d = dips.get(e.id), l = last.get(e.id), t = tries.get(e.id);
      const cd = l && l.submitted_at && !l.passed ? new Date(l.submitted_at).getTime() + cooldownMs(ctx) : 0;
      return {
        id: e.id, name: e.name, title: e.title, emoji: e.emoji, perk: e.perk, bankSize: EXAM_BANKS[e.id].length,
        unlocks: e.unlocks.map((s) => ({ id: s, name: SECTOR[s]?.facility ?? s })),
        diploma: d ? { score: d.score, passedAt: iso(d.passed_at) } : null,
        attempts: t?.n ?? 0, best: t?.best ?? null,
        last: l && l.submitted_at ? { score: l.score, passed: l.passed, at: iso(l.submitted_at) } : null,
        retryAt: cd > now ? new Date(cd).toISOString() : null,
      };
    }),
  };
}

export async function startExam(ctx: Ctx, accountId: string, profession: unknown) {
  const e = typeof profession === 'string' ? EXAM_BY_ID[profession] : undefined;
  if (!e) throw new DomainError('VALIDATION', 'Geçersiz meslek');
  const now = ctx.now();
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    if ((await c.query('SELECT 1 FROM diplomas WHERE company_id=$1 AND profession=$2', [co.id, e.id])).rowCount) throw new DomainError('ALREADY_GRADUATED', `Zaten ${e.title} diplomán var`, 409);
    // süresi dolmuş açık sınavlar 0 puanla kapanır
    await c.query(`UPDATE exam_attempts SET submitted_at=expires_at, score=0, passed=false WHERE company_id=$1 AND submitted_at IS NULL AND expires_at <= $2`, [co.id, new Date(now)]);
    const open = (await c.query('SELECT * FROM exam_attempts WHERE company_id=$1 AND submitted_at IS NULL', [co.id])).rows[0];
    if (open && open.profession !== e.id) throw new DomainError('EXAM_OPEN', `Önce süren ${EXAM_BY_ID[open.profession]?.name ?? ''} sınavını bitir`, 409);
    let a = open;
    if (!a) {
      const l = (await c.query(`SELECT * FROM exam_attempts WHERE company_id=$1 AND profession=$2 AND submitted_at IS NOT NULL ORDER BY submitted_at DESC LIMIT 1`, [co.id, e.id])).rows[0];
      if (l && !l.passed) {
        const at = new Date(l.submitted_at).getTime() + cooldownMs(ctx);
        if (at > now) throw new DomainError('EXAM_COOLDOWN', `Yeniden sınava ${Math.ceil((at - now) / 60_000)} dk sonra girebilirsin; bu sürede konuları tekrar et`, 409);
      }
      const id = randomUUID();
      const r = srng(`sinav:${id}`);
      const bank = EXAM_BANKS[e.id];
      const picks = shuffle(r, bank.map((_, i) => i)).slice(0, Math.min(EXAM.questions, bank.length));
      const questions = picks.map((q) => ({ q, id: qidOf(bank[q]), order: shuffle(r, [0, 1, 2, 3]) }));
      a = (await c.query('INSERT INTO exam_attempts(id,company_id,profession,questions,started_at,expires_at) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',
        [id, co.id, e.id, JSON.stringify(questions), new Date(now), new Date(now + durationMs(ctx))])).rows[0];
    }
    return {
      attemptId: a.id, profession: e.id, name: e.name, title: e.title, expiresAt: iso(a.expires_at), pass: EXAM.pass,
      questions: (a.questions as { q: number; id?: string; order: number[] }[]).map((x, i) => { const row = rowOf(e.id, x); return { i, text: row[0], options: x.order.map((o) => row[1 + o]) }; }),
    };
  });
}

export async function submitExam(ctx: Ctx, accountId: string, attemptId: string, answers: unknown) {
  if (!Array.isArray(answers)) throw new DomainError('VALIDATION', 'Cevaplar eksik');
  const now = ctx.now();
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const a = (await c.query('SELECT * FROM exam_attempts WHERE id=$1 AND company_id=$2 FOR UPDATE', [attemptId, co.id])).rows[0];
    if (!a) throw new DomainError('NOT_FOUND', 'Sınav bulunamadı', 404);
    if (a.submitted_at) throw new DomainError('ALREADY_SUBMITTED', 'Bu sınav zaten teslim edildi', 409);
    const e = EXAM_BY_ID[a.profession];
    const late = now > new Date(a.expires_at).getTime() + 30_000;
    const qs = a.questions as { q: number; id?: string; order: number[] }[];
    let score = 0;
    const review = qs.map((x, i) => {
      const ans = answers[i];
      const chosen = Number.isInteger(ans) && ans >= 0 && ans < 4 ? x.order[ans as number] : null; // orijinal seçenek indeksi
      const ok = !late && chosen === 0;
      if (ok) score++;
      const row = rowOf(e.id, x);
      return { text: row[0], chosen: chosen == null ? null : row[1 + chosen], correct: row[1], ok };
    });
    const passed = score >= EXAM.pass;
    await c.query('UPDATE exam_attempts SET submitted_at=$2, score=$3, passed=$4 WHERE id=$1', [a.id, new Date(now), score, passed]);
    let rep = 0;
    if (passed) {
      await c.query('INSERT INTO diplomas(company_id,profession,score,passed_at) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING', [co.id, e.id, score, new Date(now)]);
      rep = 2;
      await feed(c, co.id, 'diploma', `${e.title} diploması aldı (${score}/${qs.length})`, now);
      await c.query('UPDATE companies SET reputation=LEAST(100, reputation+$2) WHERE id=$1', [co.id, rep]);
      await notify(c, co.id, 'firsat', `🎓 Tebrikler! ${e.name} sınavını ${score}/${qs.length} ile geçtin: artık ${e.title} unvanın var. ${e.perk}`, 'meslek', `diploma-${e.id}`);
    }
    return { score, total: qs.length, pass: EXAM.pass, passed, late, title: e.title, perk: e.perk, reputation: rep, retryAt: passed ? null : new Date(now + cooldownMs(ctx)).toISOString(), review };
  });
}

// ---------------- sokak hayvanları ----------------
const HOUR = 3_600_000;
export async function strayOverview(ctx: Ctx, accountId: string) {
  const coId = await coIdOf(ctx, accountId);
  await settleCompany(ctx, coId);
  const now = ctx.now();
  const q = (s: string, p: unknown[] = [coId]) => ctx.db.query(s, p);
  const co = (await q('SELECT goodwill, reputation FROM companies WHERE id=$1')).rows[0];
  const tot = (await q(`SELECT COALESCE(sum(animals),0)::int animals, COALESCE(sum(kg),0)::int kg, COALESCE(sum(cost),0)::bigint cost,
    count(*) FILTER (WHERE kind='feed')::int feeds, count(*) FILTER (WHERE kind='treat')::int treats FROM stray_care WHERE company_id=$1`)).rows[0];
  const hour = (await q(`SELECT count(*) FILTER (WHERE kind='feed')::int f, count(*) FILTER (WHERE kind='treat')::int t, min(created_at) FILTER (WHERE kind='feed') ff FROM stray_care WHERE company_id=$1 AND created_at > $2`, [coId, new Date(now - HOUR)])).rows[0];
  const stations = (await q(`SELECT id, city_id, name, built_day, last_day, created_at FROM stray_stations WHERE company_id=$1 AND active ORDER BY created_at`)).rows;
  const recent = (await q(`SELECT kind, city_id, animals, kg, cost, points, created_at FROM stray_care WHERE company_id=$1 ORDER BY created_at DESC LIMIT 20`)).rows;
  const vet = !!(await q(`SELECT 1 FROM diplomas WHERE company_id=$1 AND profession='veteriner'`)).rowCount;
  const clinic = !!(await q(`SELECT 1 FROM facilities WHERE company_id=$1 AND sector_id='veteriner-klinigi' AND status<>'closed'`)).rowCount;
  const top = (await ctx.db.query(`SELECT c.name, c.short_name, c.color, COALESCE(sum(s.animals),0)::int animals FROM stray_care s JOIN companies c ON c.id=s.company_id WHERE c.world_id=$1 GROUP BY c.id ORDER BY animals DESC LIMIT 10`, [WORLD_ID])).rows;
  const home = (await q('SELECT home_country FROM companies WHERE id=$1')).rows[0].home_country;
  const cities = (await ctx.db.query(`SELECT id, name, country_code FROM cities ORDER BY (country_code=$1) DESC, (id='ist') DESC, name`, [home])).rows;
  return {
    cities: cities.map((x: any) => ({ id: x.id, name: x.name, country: x.country_code })),
    rules: { ...STRAY, mamaPricePerKg: Math.round((SKU.mama.basePrice / 1000) * STRAY.retailMarkup) },
    goodwill: co.goodwill, reputation: co.reputation, nextRepIn: STRAY.pointsPerRep - (co.goodwill % STRAY.pointsPerRep),
    totals: { animals: tot.animals, kg: tot.kg, cost: Number(tot.cost), feeds: tot.feeds, treats: tot.treats },
    hour: { feeds: hour.f, treats: hour.t, feedLeft: Math.max(0, STRAY.feedPerHour - hour.f), treatLeft: Math.max(0, STRAY.treatPerHour - hour.t), nextFeedAt: hour.f >= STRAY.feedPerHour && hour.ff ? iso(new Date(hour.ff).getTime() + HOUR) : null },
    canTreat: vet, treatCost: clinic ? Math.round(STRAY.treatCost / 2) : STRAY.treatCost, hasClinic: clinic,
    stations: stations.map((s: any) => ({ id: s.id, cityId: s.city_id, name: s.name, builtDay: s.built_day, lastDay: s.last_day })),
    recent: recent.map((r: any) => ({ kind: r.kind, cityId: r.city_id, animals: r.animals, kg: r.kg, cost: Number(r.cost), points: r.points, at: iso(r.created_at) })),
    leaderboard: top.map((t: any) => ({ name: t.name, shortName: t.short_name, color: t.color, animals: t.animals })),
  };
}

async function validCity(c: any, cityId: unknown) {
  if (typeof cityId !== 'string') return 'ist';
  const r = await c.query('SELECT id FROM cities WHERE id=$1', [cityId]);
  if (!r.rowCount) throw new DomainError('VALIDATION', 'Geçersiz şehir');
  return cityId;
}

export async function feedStrays(ctx: Ctx, accountId: string, b: any) {
  const now = ctx.now();
  const coId = await coIdOf(ctx, accountId);
  await settleCompany(ctx, coId);
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const city = await validCity(c, b?.cityId);
    const n = Number((await c.query(`SELECT count(*)::int n FROM stray_care WHERE company_id=$1 AND kind='feed' AND created_at > $2`, [co.id, new Date(now - HOUR)])).rows[0].n);
    if (n >= STRAY.feedPerHour) throw new DomainError('RATE_LIMIT', `Bir saatte en çok ${STRAY.feedPerHour} kez besleme yapabilirsin; hayvanlar karnını doyurdu, biraz sonra yine gel`, 429);
    const id = randomUUID();
    const paid = await payFood(c, co.id, STRAY.feedKg, now, id, 'Sokak hayvanlarını besledin');
    if (!paid) throw new DomainError('INSUFFICIENT_CASH', 'Mama almak için nakit yetersiz', 409);
    const r = srng(`besle:${id}`);
    const cats = Math.round(between(r, 4, 9)), dogs = Math.round(between(r, 2, 6));
    await c.query(`INSERT INTO stray_care(id,company_id,kind,city_id,animals,kg,cost,points,created_at) VALUES ($1,$2,'feed',$3,$4,$5,$6,$7,$8)`, [id, co.id, city, cats + dogs, STRAY.feedKg, paid.cost, STRAY.feedPoints, new Date(now)]);
    const rep = await addGoodwill(c, co.id, STRAY.feedPoints);
    return { cats, dogs, kg: STRAY.feedKg, cost: paid.cost, fromStock: paid.fromStock, points: STRAY.feedPoints, reputation: rep, left: STRAY.feedPerHour - n - 1 };
  });
}

export async function treatStray(ctx: Ctx, accountId: string, b: any) {
  const now = ctx.now();
  const coId = await coIdOf(ctx, accountId);
  await settleCompany(ctx, coId);
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    if (!(await c.query(`SELECT 1 FROM diplomas WHERE company_id=$1 AND profession='veteriner'`, [co.id])).rowCount)
      throw new DomainError('LICENSE_REQUIRED', 'Sokak hayvanlarını tedavi etmek için Veteriner Hekim diploması gerekir (Meslekler ekranı)', 403);
    const city = await validCity(c, b?.cityId);
    const n = Number((await c.query(`SELECT count(*)::int n FROM stray_care WHERE company_id=$1 AND kind='treat' AND created_at > $2`, [co.id, new Date(now - HOUR)])).rows[0].n);
    if (n >= STRAY.treatPerHour) throw new DomainError('RATE_LIMIT', `Bir saatte en çok ${STRAY.treatPerHour} tedavi yapabilirsin`, 429);
    const clinic = !!(await c.query(`SELECT 1 FROM facilities WHERE company_id=$1 AND sector_id='veteriner-klinigi' AND status='active'`, [co.id])).rowCount;
    const cost = clinic ? Math.round(STRAY.treatCost / 2) : STRAY.treatCost;
    if ((await cashOf(c, co.id)) < cost) throw new DomainError('INSUFFICIENT_CASH', 'Tedavi malzemesi için nakit yetersiz', 409);
    const id = randomUUID();
    const kase = STRAY_CASES[Math.floor(srng(`vaka:${id}`)() * STRAY_CASES.length)];
    await post(c, co.id, now, { source: 'stray-treat', sourceId: id, description: `Sokak hayvanı tedavisi: ${kase}`, lines: [{ acct: ACCOUNTS.DONATION, debit: cost }, { acct: ACCOUNTS.CASH, credit: cost }] });
    await c.query(`INSERT INTO stray_care(id,company_id,kind,city_id,animals,kg,cost,points,created_at) VALUES ($1,$2,'treat',$3,1,0,$4,$5,$6)`, [id, co.id, city, cost, STRAY.treatPoints, new Date(now)]);
    const rep = await addGoodwill(c, co.id, STRAY.treatPoints);
    return { case: kase, cost, clinic, points: STRAY.treatPoints, reputation: rep };
  });
}

export async function buildStation(ctx: Ctx, accountId: string, b: any) {
  const now = ctx.now();
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const city = await validCity(c, b?.cityId);
    const n = Number((await c.query('SELECT count(*)::int n FROM stray_stations WHERE company_id=$1 AND active', [co.id])).rows[0].n);
    if (n >= STRAY.maxStations) throw new DomainError('LIMIT', `En çok ${STRAY.maxStations} mama istasyonu kurabilirsin`, 409);
    if ((await cashOf(c, co.id)) < STRAY.stationCost) throw new DomainError('INSUFFICIENT_CASH', 'İstasyon kurulumu için nakit yetersiz', 409);
    const cityName = (await c.query('SELECT name FROM cities WHERE id=$1', [city])).rows[0]?.name ?? city;
    const id = randomUUID();
    const day = gameDay(now);
    const name = `${cityName} mama istasyonu ${n + 1}`;
    await post(c, co.id, now, { source: 'stray-station', sourceId: id, description: `${name} kuruldu (mama kabı, su ve barınak)`, lines: [{ acct: ACCOUNTS.DONATION, debit: STRAY.stationCost }, { acct: ACCOUNTS.CASH, credit: STRAY.stationCost }] });
    await c.query('INSERT INTO stray_stations(id,company_id,city_id,name,built_day,last_day) VALUES ($1,$2,$3,$4,$5,$5)', [id, co.id, city, name, day]);
    await c.query(`INSERT INTO stray_care(company_id,kind,city_id,animals,kg,cost,points,created_at) VALUES ($1,'station',$2,0,0,$3,5,$4)`, [co.id, city, STRAY.stationCost, new Date(now)]);
    const rep = await addGoodwill(c, co.id, 5);
    return { id, name, cost: STRAY.stationCost, perDayKg: STRAY.stationKgPerDay, reputation: rep };
  });
}

export async function closeStation(ctx: Ctx, accountId: string, id: string) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const r = await c.query('UPDATE stray_stations SET active=false WHERE id=$1 AND company_id=$2 AND active RETURNING id', [id, co.id]);
    if (!r.rowCount) throw new DomainError('NOT_FOUND', 'İstasyon bulunamadı', 404);
    return { closed: true };
  });
}
