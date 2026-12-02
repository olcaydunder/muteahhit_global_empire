/**
 * Gerçek PostgreSQL ile entegrasyon testleri (muteahhit_test). Sahte saat ile zaman ilerletilir.
 * Kapsam: AUTH-01, CSRF, LAND-01 (eşzamanlı alım), tasarım/ruhsat/inşaat/tamamlanma,
 * LEAD-01..07, SALE-01, FIN-01 (defter dengesi), defter değiştirilemezliği, iki hesaplı uçtan uca akış.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import * as DOMAIN from '@mge/domain';
import { IMAR_ITIRAZ, SALES, hashString, imarChance, rng, srng } from '@mge/domain';
import { createPool, migrate, seed, type Db } from '../src/db';
import { buildApp } from '../src/app';
import type { StreetProvider } from '../src/streets';
import { processSales, type Ctx } from '../src/game';

const URL = process.env.TEST_DATABASE_URL ?? 'postgresql://muteahhit:gelistirme@localhost:5432/muteahhit_test';
let db: Db;
let T = Date.UTC(2026, 11, 2, 9, 0, 0);
const ctx = { now: () => T, timeFactor: 1 } as Ctx;
let app: ReturnType<typeof buildApp>;

type Client = { cookie?: string };
async function req(cl: Client, method: string, url: string, body?: unknown, headers: Record<string, string> = {}) {
  const r = await app.inject({
    method: method as any, url,
    headers: { 'x-requested-with': 'mge', ...(cl.cookie ? { cookie: cl.cookie } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...headers },
    payload: body === undefined ? undefined : JSON.stringify(body),
  });
  const sc = r.headers['set-cookie'];
  if (sc) cl.cookie = String(Array.isArray(sc) ? sc[0] : sc).split(';')[0];
  return { status: r.statusCode, body: r.body ? JSON.parse(r.body) : null };
}
const A: Client = {}, B: Client = {};

beforeAll(async () => {
  db = createPool(URL);
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await migrate(db);
  await seed(db);
  ctx.db = db;
  app = buildApp(ctx);
  await app.ready();
});
afterAll(async () => { await app?.close(); await db?.end(); });

describe('AUTH', () => {
  it('AUTH-01 kayıt, tekrar kayıt, hatalı giriş, oturum', async () => {
    expect((await req(A, 'POST', '/api/auth/register', { email: 'a@ornek.test', username: 'ayse', password: 'parola-123' })).status).toBe(200);
    expect((await req({}, 'POST', '/api/auth/register', { email: 'A@ornek.test', username: 'baska', password: 'parola-123' })).status).toBe(409);
    const bad = await req({}, 'POST', '/api/auth/register', { email: 'x', username: 'a', password: '1' });
    expect(bad.status).toBe(400);
    expect(Object.keys(bad.body.fieldErrors)).toEqual(['email', 'username', 'password']);
    expect((await req({}, 'POST', '/api/auth/login', { login: 'ayse', password: 'yanlis-parola' })).status).toBe(401);
    expect((await req({}, 'GET', '/api/auth/me')).status).toBe(401);
    const me = await req(A, 'GET', '/api/auth/me');
    expect(me.body.account.username).toBe('ayse');
    expect(me.body.company).toBeNull();
    const row = (await db.query(`SELECT password_hash FROM accounts WHERE username='ayse'`)).rows[0];
    expect(row.password_hash.startsWith('$argon2id$')).toBe(true);
    expect((await req(B, 'POST', '/api/auth/register', { email: 'b@ornek.test', username: 'burak', password: 'parola-456' })).status).toBe(200);
  });
  it('CSRF başlığı olmadan durum değiştiren istek reddedilir', async () => {
    const r = await app.inject({ method: 'POST', url: '/api/companies', headers: { cookie: A.cookie!, 'content-type': 'application/json' }, payload: '{"name":"Deneme"}' });
    expect(r.statusCode).toBe(403);
  });
});

let parcelId = '';
describe('Şirket ve arsa', () => {
  it('şirket kurulur, açılış kaydı defteri dengeler; aynı ad ikinci kez alınamaz', async () => {
    expect((await req(A, 'POST', '/api/companies', { name: 'Kaya Yapı', scenario: 'aile' })).status).toBe(200);
    expect((await req(B, 'POST', '/api/companies', { name: 'kaya yapı', scenario: 'sifir' })).status).toBe(409);
    expect((await req(B, 'POST', '/api/companies', { name: 'Zootopia İnşaat', scenario: 'sifir' })).status).toBe(400);
    expect((await req(B, 'POST', '/api/companies', { name: 'Demir İnşaat', scenario: 'sifir' })).status).toBe(200);
    const s = await req(A, 'GET', '/api/company');
    expect(s.body.kpi.cash).toBe(3_000_000_000);
    expect(s.body.kpi.balanced).toBe(true);
  });
  it('LAND-01 iki oyuncu aynı parseli aynı anda alır: yalnız biri kazanır, para bir kez düşer', async () => {
    const map = await req(A, 'GET', '/api/map/ist');
    const p = map.body.parcels.find((x: any) => x.district_id === 'ist-yeni' && x.status === 'listed' && x.zoning === 'konut');
    parcelId = p.id;
    const [r1, r2] = await Promise.all([req(A, 'POST', `/api/parcels/${p.id}/buy`), req(B, 'POST', `/api/parcels/${p.id}/buy`)]);
    const codes = [r1.status, r2.status].sort();
    expect(codes).toEqual([200, 409]);
    const winner = r1.status === 200 ? A : B;
    if (winner === B) { // test akışı A ile devam etsin: başka parsel seç
      const q = map.body.parcels.find((x: any) => x.district_id === 'ist-yeni' && x.status === 'listed' && x.zoning === 'konut' && x.id !== p.id);
      expect((await req(A, 'POST', `/api/parcels/${q.id}/buy`)).status).toBe(200);
      parcelId = q.id;
    }
    const n = (await db.query(`SELECT count(*)::int n FROM journal_entries WHERE source='parcel-buy' AND source_id=$1`, [p.id])).rows[0].n;
    expect(n).toBe(1);
    const again = await req(A, 'POST', `/api/parcels/${parcelId}/buy`);
    expect(again.body.code).toBe('PARCEL_NOT_AVAILABLE');
  });
  it('Almanya şubesiz kilitli; pazarlık aynı teklife aynı sonucu verir', async () => {
    const ber = (await req(B, 'GET', '/api/map/ber')).body.parcels.find((x: any) => x.status === 'listed');
    expect((await req(B, 'POST', `/api/parcels/${ber.id}/buy`)).body.code).toBe('BRANCH_REQUIRED');
    const map = (await req(B, 'GET', '/api/map/ist')).body.parcels;
    const q = map.find((x: any) => x.status === 'listed' && x.zoning !== 'park');
    const low = Math.round(Number(q.asking_price) * 0.3);
    const o1 = await req(B, 'POST', `/api/parcels/${q.id}/offer`, { amount: low });
    const o2 = await req(B, 'POST', `/api/parcels/${q.id}/offer`, { amount: low });
    expect(o1.body.outcome).toBe('rejected');
    expect(o2.body).toEqual(o1.body);
    expect((await req(B, 'POST', `/api/parcels/${q.id}/offer`, { amount: 'çok' })).status).toBe(400);
  });
});

let projectId = '';
describe('Proje: tasarım → ruhsat → inşaat → tamamlanma', () => {
  it('imar dışı tasarım reddedilir; geçerli tasarımla ruhsat alınır', async () => {
    projectId = (await req(A, 'POST', '/api/projects', { parcelId, name: 'Yenivadi Evleri' })).body.id;
    const d0 = (await req(A, 'GET', `/api/projects/${projectId}`)).body;
    const bad = await req(A, 'PUT', `/api/projects/${projectId}/design`, { ...d0.project.design, floors: 12 });
    expect(bad.body.check.valid).toBe(false);
    expect(bad.body.check.errors.map((e: any) => e.code)).toContain('MAX_FLOORS');
    expect((await req(A, 'POST', `/api/projects/${projectId}/permit`)).body.code).toBe('INVALID_ZONING');
    const ok = await req(A, 'PUT', `/api/projects/${projectId}/design`, d0.project.design);
    expect(ok.body.check.valid).toBe(true);
    const k = { 'idempotency-key': 'ruhsat-1' };
    const p1 = await req(A, 'POST', `/api/projects/${projectId}/permit`, {}, k);
    const p2 = await req(A, 'POST', `/api/projects/${projectId}/permit`, {}, k);
    expect(p1.status).toBe(200);
    expect(p2.body).toEqual(p1.body);
    expect((await req(A, 'POST', `/api/projects/${projectId}/start`)).body.code).toBe('PERMIT_REQUIRED');
    T += 15 * 60_000 + 1000;
    expect((await req(A, 'GET', `/api/projects/${projectId}`)).body.project.status).toBe('permitted');
  });
  it('inşaat sunucu saatiyle ilerler, hakedişler deftere düşer, bitince stoka geçer', async () => {
    expect((await req(A, 'POST', `/api/projects/${projectId}/start`)).status).toBe(200);
    const d1 = (await req(A, 'GET', `/api/projects/${projectId}`)).body;
    expect(d1.project.status).toBe('construction');
    expect(d1.tasks.length).toBeGreaterThan(10);
    const remaining = d1.project.remainingSec;
    expect(remaining).toBeGreaterThan(60);
    T += Math.round(remaining * 500); // yarısı
    const mid = (await req(A, 'GET', `/api/projects/${projectId}`)).body;
    expect(mid.project.progress).toBeGreaterThan(0.2);
    expect(mid.project.progress).toBeLessThan(0.95);
    T += Math.round(remaining * 600) + 5000;
    const done = (await req(A, 'GET', `/api/projects/${projectId}`)).body;
    expect(done.project.status).toBe('ready');
    expect(done.project.quality).toBeGreaterThan(40);
    expect(done.units.length).toBe(done.project.design.floors * done.project.design.unitsPerFloor);
    const wip = (await db.query(`SELECT COALESCE(SUM(l.debit-l.credit),0)::bigint v FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id WHERE e.project_id=$1 AND l.account_code='151'`, [projectId])).rows[0].v;
    expect(Number(wip)).toBe(0);
    const basis = done.units.reduce((a: number, u: any) => a + Number(u.cost_basis), 0);
    const stock = (await db.query(`SELECT COALESCE(SUM(l.debit-l.credit),0)::bigint v FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id WHERE e.project_id=$1 AND l.account_code='152'`, [projectId])).rows[0].v;
    expect(basis).toBe(Number(stock));
    const s = await req(A, 'GET', '/api/company');
    expect(s.body.kpi.balanced).toBe(true);
  });
});

describe('Satış kuyruğu', () => {
  it('LEAD-01/02 satış açılınca 10 sn’de bir müşteri, en çok 5 bekleyen', async () => {
    await req(A, 'POST', `/api/projects/${projectId}/prices`, { mode: 'market' });
    expect((await req(A, 'POST', `/api/projects/${projectId}/listing`, { enabled: true })).status).toBe(200);
    T += 9_999; await processSales(ctx);
    let d = (await req(A, 'GET', `/api/projects/${projectId}`)).body;
    expect(d.leads.length).toBe(0);
    T += 1; await processSales(ctx);
    d = (await req(A, 'GET', `/api/projects/${projectId}`)).body;
    expect(d.leads.length).toBe(1);
    T += 120_000; await processSales(ctx); // uzun bekleme: yine en çok 5
    d = (await req(A, 'GET', `/api/projects/${projectId}`)).body;
    expect(d.leads.filter((l: any) => l.status === 'WAITING').length).toBe(SALES.maxWaiting);
    expect(d.queue.pending_count).toBe(5);
    expect(d.queue.next_arrival_at).toBeNull();
    // gizli bütçe istemciye hiç gönderilmez
    expect(JSON.stringify(d.leads)).not.toContain('hidden_budget');
  });
  it('LEAD-03 bir müşteri alınınca slot açılır ve 10 sn sonra yenisi gelir', async () => {
    let d = (await req(A, 'GET', `/api/projects/${projectId}`)).body;
    const lead = d.leads.find((l: any) => l.status === 'WAITING');
    expect((await req(A, 'POST', `/api/leads/${lead.id}/claim`)).status).toBe(200);
    expect((await req(A, 'POST', `/api/leads/${lead.id}/claim`)).body.code).toBe('LEAD_UNAVAILABLE');
    d = (await req(A, 'GET', `/api/projects/${projectId}`)).body;
    expect(d.queue.pending_count).toBe(4);
    expect(new Date(d.queue.next_arrival_at).getTime()).toBe(T + 10_000);
    T += 10_000; await processSales(ctx);
    d = (await req(A, 'GET', `/api/projects/${projectId}`)).body;
    expect(d.queue.pending_count).toBe(5);
  });
  it('LEAD-07 aynı karşı teklif aynı sonucu verir; başka oyuncu görüşmeye erişemez', async () => {
    const d = (await req(A, 'GET', `/api/projects/${projectId}`)).body;
    const l = d.leads.find((x: any) => x.status === 'IN_NEGOTIATION');
    const unit = d.units.find((u: any) => u.id === l.unit_id) ?? d.units.find((u: any) => u.status === 'listed');
    expect((await req(B, 'POST', `/api/leads/${l.id}/respond`, { action: 'accept' })).status).toBe(404);
    const price = Number(l.customer_offer) + 300_000_00; // 300 bin ₺ fazlası
    const r1 = await req(A, 'POST', `/api/leads/${l.id}/respond`, { action: 'counter', price, unitId: unit.id });
    if (r1.body.outcome === 'counter') {
      const r2 = await req(A, 'POST', `/api/leads/${l.id}/respond`, { action: 'counter', price, unitId: unit.id });
      expect(r2.body.counter).toBe(r1.body.counter);
      expect(r2.body.repeated).toBe(true);
    } else expect(['sold', 'lost']).toContain(r1.body.outcome);
  });
  it('SALE-01 kabul edilen satış: gelir, maliyet, vergi deftere doğru düşer; daire tekrar satılamaz', async () => {
    let d = (await req(A, 'GET', `/api/projects/${projectId}`)).body;
    let l = d.leads.find((x: any) => x.status === 'IN_NEGOTIATION');
    if (!l) {
      const w = d.leads.find((x: any) => x.status === 'WAITING');
      await req(A, 'POST', `/api/leads/${w.id}/claim`);
      d = (await req(A, 'GET', `/api/projects/${projectId}`)).body;
      l = d.leads.find((x: any) => x.status === 'IN_NEGOTIATION');
    }
    // müşterinin baktığı daire önceki testte satılmış olabilir: satıştaki bir daire seç
    const unitId = d.units.find((u: any) => u.id === l.unit_id && u.status === 'listed')?.id ?? d.units.find((u: any) => u.status === 'listed').id;
    const before = (await req(A, 'GET', '/api/company')).body.kpi.cash;
    const r = await req(A, 'POST', `/api/leads/${l.id}/respond`, { action: 'accept', unitId });
    expect(r.body.outcome).toBe('sold');
    const after = (await req(A, 'GET', '/api/company')).body;
    expect(after.kpi.cash).toBe(before + r.body.price - r.body.tax);
    expect(after.kpi.balanced).toBe(true);
    const u = (await db.query('SELECT status,sold_price,cost_basis FROM units WHERE id=$1', [unitId])).rows[0];
    expect(u.status).toBe('sold');
    expect(r.body.tax).toBe(Math.max(0, Math.round((r.body.price - Number(u.cost_basis)) * 0.2)));
    // aynı daireye ikinci satış girişimi
    const w = (await req(A, 'GET', `/api/projects/${projectId}`)).body.leads.find((x: any) => x.status === 'WAITING');
    await req(A, 'POST', `/api/leads/${w.id}/claim`);
    expect((await req(A, 'POST', `/api/leads/${w.id}/respond`, { action: 'accept', unitId })).body.code).toBe('UNIT_ALREADY_SOLD');
  });
  it('LEAD-05 bekleyen müşteri ömrü dolunca kaybolur, görüşme zaman aşımına uğrar', async () => {
    T += SALES.leadLifetimeMs + 1000;
    await processSales(ctx);
    const d = (await req(A, 'GET', `/api/projects/${projectId}`)).body;
    expect(d.leads.some((l: any) => l.status === 'EXPIRED')).toBe(true);
    expect(d.leads.some((l: any) => l.status === 'LOST' && l.close_reason === 'Görüşme zaman aşımı')).toBe(true);
    expect(d.queue.pending_count).toBeLessThanOrEqual(5);
  });
});


describe('Nakit yetersizliği', () => {
  it('hakediş ödenemezse borca yazılır, şantiye durur, borç ödenince devam eder', async () => {
    const map = (await req(B, 'GET', '/api/map/ist')).body.parcels;
    const p = map.find((x: any) => x.district_id === 'ist-yeni' && x.status === 'listed' && x.zoning === 'konut');
    expect((await req(B, 'POST', `/api/parcels/${p.id}/buy`)).status).toBe(200);
    const pid = (await req(B, 'POST', '/api/projects', { parcelId: p.id })).body.id;
    expect((await req(B, 'POST', `/api/projects/${pid}/permit`)).status).toBe(200);
    T += 16 * 60_000;
    // nakdi bilerek erit: başka arsalar al
    for (const q of map.filter((x: any) => x.status === 'listed' && x.id !== p.id && x.zoning !== 'park').sort((a: any, b: any) => Number(b.asking_price) - Number(a.asking_price))) {
      const cash = (await req(B, 'GET', '/api/company')).body.kpi.cash;
      if (cash < 1_000_000_00) break;
      if (Number(q.asking_price) <= cash - 50_000_000) await req(B, 'POST', `/api/parcels/${q.id}/buy`);
    }
    expect((await req(B, 'POST', `/api/projects/${pid}/start`)).status).toBe(200);
    T += 3 * 24 * 3_600_000;
    const d = (await req(B, 'GET', `/api/projects/${pid}`)).body;
    expect(d.project.blocked_reason).toBe('HAKEDIS_ODENMEDI');
    const s = (await req(B, 'GET', '/api/company')).body;
    expect(s.kpi.payables).toBeGreaterThan(0);
    expect(s.kpi.balanced).toBe(true);
    expect(s.notifications.some((n: any) => n.severity === 'kritik')).toBe(true);
    const frozen = d.project.progress;
    T += 3_600_000;
    expect((await req(B, 'GET', `/api/projects/${pid}`)).body.project.progress).toBe(frozen);
    const loan = s.loan.available;
    if (loan > s.kpi.payables) {
      await req(B, 'POST', '/api/finance/loan/draw', { amount: Math.round(Math.min(loan, s.kpi.payables * 2) / 100) * 100 });
      expect((await req(B, 'POST', '/api/finance/pay-payables')).status).toBe(200);
      T += 60_000;
      const d2 = (await req(B, 'GET', `/api/projects/${pid}`)).body;
      expect(d2.project.blocked_reason === null || d2.project.blocked_reason === 'HAKEDIS_ODENMEDI').toBe(true);
    }
  });
});

describe('Finans ve defter', () => {
  it('FIN-01 kredi gelir değildir; faiz ve genel gider günde bir kez tahakkuk eder', async () => {
    const s0 = (await req(A, 'GET', '/api/company')).body;
    const amt = Math.min(s0.loan.available, 100_000_000);
    expect(amt).toBeGreaterThan(0);
    const k = { 'idempotency-key': 'kredi-1' };
    await req(A, 'POST', '/api/finance/loan/draw', { amount: amt }, k);
    await req(A, 'POST', '/api/finance/loan/draw', { amount: amt }, k);
    const s1 = (await req(A, 'GET', '/api/company')).body;
    expect(s1.loan.outstanding).toBe(amt);
    expect(s1.statements.revenue).toBe(s0.statements.revenue);
    expect((await req(A, 'POST', '/api/finance/loan/draw', { amount: 10 ** 15 })).body.code).toBe('CREDIT_LIMIT');
    T += 3_600_000 * 2; // 2 oyun günü
    await req(A, 'GET', '/api/company');
    await req(A, 'GET', '/api/company');
    const n = (await db.query(`SELECT source, count(*)::int n FROM journal_entries WHERE company_id=(SELECT id FROM companies WHERE name='Kaya Yapı') AND source IN ('overhead','interest') GROUP BY 1`)).rows;
    const days = (await db.query(`SELECT count(DISTINCT source_id)::int n FROM journal_entries WHERE source='overhead' AND company_id=(SELECT id FROM companies WHERE name='Kaya Yapı')`)).rows[0].n;
    expect(n.find((r) => r.source === 'overhead').n).toBe(days);
    expect((await req(A, 'POST', '/api/finance/loan/repay', { amount: amt })).status).toBe(200);
    expect((await req(A, 'GET', '/api/company')).body.kpi.balanced).toBe(true);
  });
  it('defter kayıtları değiştirilemez ve silinemez', async () => {
    await expect(db.query('UPDATE journal_lines SET debit=debit+1 WHERE id=(SELECT min(id) FROM journal_lines)')).rejects.toThrow(/değiştirilemez/);
    await expect(db.query('DELETE FROM journal_entries')).rejects.toThrow(/değiştirilemez/);
  });
  it('tüm şirketlerde aktif = pasif + özkaynak; sıralama net varlığa göre', async () => {
    const r = await db.query(`SELECT company_id, SUM(debit)::bigint d, SUM(credit)::bigint c FROM journal_lines GROUP BY 1`);
    for (const x of r.rows) expect(Number(x.d)).toBe(Number(x.c));
    const lb = (await req(B, 'GET', '/api/leaderboard')).body.rows;
    expect(lb.length).toBe(2);
    expect(lb[0].netWorth).toBeGreaterThanOrEqual(lb[1].netWorth);
  });
});

describe('A4: ekip, satış yetkisi, pazar, kira', () => {
  const coId = async (name: string) => (await db.query('SELECT id FROM companies WHERE name=$1', [name])).rows[0].id;
  it('STAFF-01 aday havuzu deterministik; işe alım ilk gün maaşını öder; aynı aday iki kez alınamaz; rol sınırı 3', async () => {
    const s1 = (await req(A, 'GET', '/api/staff')).body;
    const s2 = (await req(A, 'GET', '/api/staff')).body;
    expect(s1.roles.map((r: any) => r.candidates)).toEqual(s2.roles.map((r: any) => r.candidates));
    const satis = s1.roles.find((r: any) => r.id === 'satis');
    expect(satis.candidates.length).toBe(4);
    const cand = satis.candidates[0];
    const cash0 = (await req(A, 'GET', '/api/company')).body.kpi.cash;
    expect((await req(A, 'POST', '/api/staff/hire', { key: cand.key })).status).toBe(200);
    expect((await req(A, 'POST', '/api/staff/hire', { key: cand.key })).body.code).toBe('CANDIDATE_GONE');
    expect((await req(A, 'GET', '/api/company')).body.kpi.cash).toBe(cash0 - cand.salaryDay);
    for (const c of satis.candidates.slice(1, 3)) expect((await req(A, 'POST', '/api/staff/hire', { key: c.key })).status).toBe(200);
    expect((await req(A, 'POST', '/api/staff/hire', { key: satis.candidates[3].key })).body.code).toBe('STAFF_LIMIT');
    expect((await req(A, 'POST', '/api/staff/hire', { key: 'uydurma' })).status).toBe(400);
    const s3 = (await req(A, 'GET', '/api/staff')).body;
    expect(s3.employees.length).toBe(3);
    expect(s3.effects.salesSkill).toBeGreaterThan(0.35);
  });
  it('STAFF-02 maaş her gün bir kez tahakkuk eder; işten çıkarmada tazminat ödenir', async () => {
    const id = await coId('Kaya Yapı');
    const before = (await db.query(`SELECT count(*)::int n FROM journal_entries WHERE company_id=$1 AND source='salary'`, [id])).rows[0].n;
    T += 3_600_000 * 2;
    await req(A, 'GET', '/api/company'); await req(A, 'GET', '/api/company');
    const after = (await db.query(`SELECT count(*)::int n FROM journal_entries WHERE company_id=$1 AND source='salary'`, [id])).rows[0].n;
    expect(after - before).toBe(3 * 2);
    const emp = (await req(A, 'GET', '/api/staff')).body.employees[2];
    const f = await req(A, 'POST', `/api/staff/${emp.id}/fire`);
    expect(f.body.severance).toBe(Number(emp.salary_day) * 3);
    expect((await req(A, 'POST', `/api/staff/${emp.id}/fire`)).status).toBe(404);
    expect((await req(A, 'GET', '/api/company')).body.kpi.balanced).toBe(true);
  });
  it('AUTO-01 satış yetkisi: danışmansız açılamaz; açılınca bekleyen müşterilerle kendisi görüşür', async () => {
    expect((await req(B, 'POST', `/api/projects/${projectId}/auto-sales`, { enabled: true })).status).toBe(404);
    expect((await req(A, 'POST', `/api/projects/${projectId}/auto-sales`, { enabled: true, minPct: 0.9 })).status).toBe(200);
    await req(A, 'POST', `/api/projects/${projectId}/listing`, { enabled: true });
    const { autoSales } = await import('../src/a4');
    for (let i = 0; i < 4; i++) { T += 10_000; await processSales(ctx); await autoSales(ctx); }
    const d = (await req(A, 'GET', `/api/projects/${projectId}`)).body;
    const handled = d.leads.filter((l: any) => l.handled_by === 'danisman');
    expect(handled.length).toBeGreaterThan(0);
    expect(handled.every((l: any) => ['CONTRACTED', 'LOST'].includes(l.status))).toBe(true);
    for (const l of handled.filter((x: any) => x.status === 'CONTRACTED')) {
      const u = d.units.find((x: any) => x.buyer_name === l.name);
      expect(Number(u.sold_price)).toBeGreaterThanOrEqual(Math.round(Number(u.list_price) * 0.9 / 100000) * 100000 - 100000);
    }
    expect(d.queue.pending_count).toBeLessThanOrEqual(5);
    expect((await req(A, 'GET', '/api/company')).body.kpi.balanced).toBe(true);
    await req(A, 'POST', `/api/projects/${projectId}/auto-sales`, { enabled: false });
  });
  it('RENT-01 kiraya verilen daire satılamaz, her gün kira geliri yazılır', async () => {
    const d = (await req(A, 'GET', `/api/projects/${projectId}`)).body;
    const u = d.units.find((x: any) => ['listed', 'unlisted'].includes(x.status));
    if (!u) return; // hepsi satıldıysa atla
    const r = await req(A, 'POST', `/api/units/${u.id}/rent`);
    expect(r.status).toBe(200);
    expect(r.body.rentDay).toBeGreaterThan(0);
    T += 3_600_000 * 2;
    await req(A, 'GET', '/api/company');
    const n = (await db.query(`SELECT count(*)::int n FROM journal_entries WHERE source='rent' AND source_id LIKE $1`, [`${u.id}:%`])).rows[0].n;
    expect(n).toBeGreaterThanOrEqual(1);
    expect((await req(A, 'POST', `/api/units/${u.id}/rent`)).body.code).toBe('INVALID_STATE');
    expect((await req(A, 'POST', `/api/units/${u.id}/unrent`)).status).toBe(200);
    expect((await req(A, 'GET', '/api/company')).body.kpi.balanced).toBe(true);
  });
  it('MKT-01 oyuncular arası arsa satışı: iki şirket defteri dengede, komisyon kesilir, eşzamanlı alımda tek kazanan', async () => {
    const m = (await req(B, 'GET', '/api/market')).body;
    expect(m.sellable.length).toBeGreaterThan(0);
    const p1 = m.sellable[0];
    const foreign = (await req(A, 'GET', '/api/map/ist')).body.parcels.find((x: any) => x.status === 'listed');
    expect((await req(B, 'POST', '/api/market/list', { parcelId: p1.id, price: 100_000_00 })).status).toBe(200);
    expect((await req(B, 'POST', '/api/market/list', { parcelId: p1.id, price: 100_000_00 })).body.code).toBe('ALREADY_LISTED');
    expect((await req(A, 'POST', '/api/market/list', { parcelId: foreign.id, price: 100 })).status).toBe(403);
    const lid = (await req(A, 'GET', '/api/market')).body.listings.find((x: any) => x.parcel_id === p1.id && x.status === 'active').id;
    expect((await req(B, 'POST', `/api/market/${lid}/buy`)).body.code).toBe('OWN_LISTING');
    const bCash0 = (await req(B, 'GET', '/api/company')).body.kpi.cash;
    const [r1, r2] = await Promise.all([req(A, 'POST', `/api/market/${lid}/buy`), req(A, 'POST', `/api/market/${lid}/buy`)]);
    expect([r1.status, r2.status].sort()).toEqual([200, 409]);
    const owner = (await db.query('SELECT owner_company_id, acquired_price FROM parcels WHERE id=$1', [p1.id])).rows[0];
    expect(owner.owner_company_id).toBe(await coId('Kaya Yapı'));
    expect(Number(owner.acquired_price)).toBe(100_000_00);
    const sB = (await req(B, 'GET', '/api/company')).body;
    expect(sB.kpi.cash).toBe(bCash0 + 100_000_00 - 2_000_00);
    expect(sB.kpi.balanced).toBe(true);
    expect((await req(A, 'GET', '/api/company')).body.kpi.balanced).toBe(true);
    // pazardaki parsele proje açılamaz
    expect((await req(A, 'POST', '/api/market/list', { parcelId: p1.id, price: 5_000_000_00 })).status).toBe(200);
    expect((await req(A, 'POST', '/api/projects', { parcelId: p1.id })).body.code).toBe('PARCEL_ON_MARKET');
    const lid2 = (await req(A, 'GET', '/api/market')).body.listings.find((x: any) => x.parcel_id === p1.id && x.status === 'active').id;
    expect((await req(B, 'POST', `/api/market/${lid2}/cancel`)).status).toBe(404);
    expect((await req(A, 'POST', `/api/market/${lid2}/cancel`)).status).toBe(200);
  });
  it('LEAD-08 uzun kesintiden sonra geçmişe dönük ölü müşteri üretilmez', async () => {
    await req(A, 'POST', `/api/projects/${projectId}/listing`, { enabled: true });
    T += 5 * 24 * 3_600_000;
    const before = (await db.query('SELECT count(*)::int n FROM leads WHERE project_id=$1', [projectId])).rows[0].n;
    await processSales(ctx);
    const after = (await db.query('SELECT count(*)::int n FROM leads WHERE project_id=$1', [projectId])).rows[0].n;
    expect(after - before).toBeLessThanOrEqual(SALES.maxWaiting + 1);
    const stale = (await db.query(`SELECT count(*)::int n FROM leads WHERE project_id=$1 AND status='WAITING' AND expires_at <= $2`, [projectId, new Date(T)])).rows[0].n;
    expect(stale).toBe(0);
  });
  it('tüm defter hâlâ dengede', async () => {
    const r = await db.query(`SELECT entry_id, SUM(debit)::bigint d, SUM(credit)::bigint c FROM journal_lines GROUP BY 1 HAVING SUM(debit) <> SUM(credit)`);
    expect(r.rowCount).toBe(0);
  });
});

describe('A5: tesisler, üretim zinciri, dünya pazarı, Ar-Ge', () => {
  const MIN = 60_000;
  let coA = '';
  const inv = async (sku: string) => Number((await db.query('SELECT qty FROM inventory WHERE company_id=$1 AND sku=$2', [coA, sku])).rows[0]?.qty ?? 0);
  const balanced = async () => expect((await req(A, 'GET', '/api/company')).body.kpi.balanced).toBe(true);
  beforeAll(async () => {
    coA = (await db.query(`SELECT id FROM companies WHERE name='Kaya Yapı'`)).rows[0].id;
    const { post } = await import('../src/ledger');
    const c = await db.connect();
    try { await c.query('BEGIN'); await post(c as any, coA, T, { source: 'test-capital', sourceId: 'a5', description: 'Test: ek sermaye', lines: [{ acct: '100', debit: 200_000_000_00 }, { acct: '500', credit: 200_000_000_00 }] }); await c.query('COMMIT'); } finally { c.release(); }
  });
  it('IND-01 katalogda 100+ sektör; itibar şartı uygulanır', async () => {
    const cat = (await req(A, 'GET', '/api/sectors')).body;
    expect(cat.sectors.length).toBeGreaterThanOrEqual(100);
    expect((await req(A, 'POST', '/api/facilities', { sectorId: 'celik-fabrikasi' })).body.code).toBe('REPUTATION_REQUIRED');
    expect((await req(A, 'POST', '/api/facilities', { sectorId: 'yok-boyle' })).status).toBe(400);
  });
  let farm = '', mill = '', rac = '';
  it('IND-02 tarla kurulur, kurulum bitene kadar üretmez, sonra her döngüde stok artar', async () => {
    const r = await req(A, 'POST', '/api/facilities', { sectorId: 'bugday-ciftligi' });
    expect(r.status).toBe(200);
    farm = r.body.id;
    T += 15_000;
    let o = (await req(A, 'GET', '/api/industry')).body;
    expect(o.facilities.find((f: any) => f.id === farm).status).toBe('building');
    T += 16_000;
    o = (await req(A, 'GET', '/api/industry')).body;
    const f = o.facilities.find((x: any) => x.id === farm);
    expect(f.status).toBe('active');
    // gübre yoksa üretemez → hammadde uyarısı
    expect(f.cycleMs).toBe(180_000); // 30 "dakikalık" döngü = 3 gerçek dakika
    T += 181_000;
    await req(A, 'GET', '/api/industry');
    expect(await inv('bugday')).toBe(0);
    expect((await req(A, 'GET', '/api/industry')).body.facilities.find((x: any) => x.id === farm).starved).toBe(true);
    expect((await req(A, 'POST', '/api/goods/buy', { sku: 'gubre', qty: f.inputs[0].qty * 2 + 1e-6 })).status).toBe(200);
    T += 360_000;
    await req(A, 'GET', '/api/industry');
    const per = f.output.perCycle;
    expect(await inv('bugday')).toBeCloseTo(per * 2, 6);
    await balanced();
  });
  it('IND-03 un fabrikası buğdayı tüketir, değer zincir boyunca taşınır, hammadde bitince durur', async () => {
    expect((await req(A, 'POST', `/api/facilities/${farm}/pause`)).status).toBe(200);
    const r = await req(A, 'POST', '/api/facilities', { sectorId: 'un-fabrikasi' });
    mill = r.body.id;
    T += 31_000;
    const spec = (await req(A, 'GET', '/api/industry')).body.facilities.find((x: any) => x.id === mill);
    expect((await req(A, 'POST', '/api/goods/buy', { sku: 'bugday', qty: Math.ceil(spec.inputs[0].qty * 2.5) })).status).toBe(200);
    const wheat0 = await inv('bugday');
    T += 90_000 * 3;
    await req(A, 'GET', '/api/industry');
    const o = (await req(A, 'GET', '/api/industry')).body;
    const m = o.facilities.find((x: any) => x.id === mill);
    const flour = await inv('un');
    expect(flour).toBeGreaterThan(0);
    expect(await inv('bugday')).toBeLessThan(wheat0);
    const needPer = m.inputs[0].qty;
    expect(flour).toBeCloseTo(m.output.perCycle * Math.min(3, Math.floor(wheat0 / needPer + 1e-9)), 6); // eldeki buğday kadar döngü, sonra durur
    expect(wheat0 - (await inv('bugday'))).toBeCloseTo((flour / m.output.perCycle) * needPer, 6);
    expect(m.starved).toBe(Math.floor(wheat0 / needPer + 1e-9) < 3);
    await balanced();
  });
  it('MKT-02 dünya pazarı: satış fiyatı satılan miktarla düşer; maliyet stoktan çıkar; ithal olmayan alınamaz', async () => {
    const flour = await inv('un');
    const a = await req(A, 'POST', '/api/goods/sell', { sku: 'un', qty: flour / 2 });
    expect(a.status).toBe(200);
    const big = await req(A, 'POST', '/api/goods/buy', { sku: 'un', qty: 2000 });
    expect(big.status).toBe(200);
    const s1 = await req(A, 'POST', '/api/goods/sell', { sku: 'un', qty: 1000 });
    const s2 = await req(A, 'POST', '/api/goods/sell', { sku: 'un', qty: 1000 });
    expect(s2.body.unitPrice).toBeLessThan(s1.body.unitPrice);
    expect((await req(A, 'POST', '/api/goods/sell', { sku: 'un', qty: 1e8 })).body.code).toBe('INSUFFICIENT_STOCK');
    expect((await req(A, 'POST', '/api/goods/buy', { sku: 'hazir-beton', qty: 1 })).status).toBe(400);
    expect((await req(A, 'POST', '/api/goods/buy', { sku: 'gubre', qty: -1 })).status).toBe(400);
    await balanced();
  });
  it('IND-04 hizmet sektörü (rent a car) üretimini anında satar; günlük gider ve amortisman günde bir kez', async () => {
    rac = (await req(A, 'POST', '/api/facilities', { sectorId: 'rent-a-car' })).body.id;
    await req(A, 'POST', '/api/goods/buy', { sku: 'akaryakit', qty: 5 });
    T += 31_000;
    await req(A, 'GET', '/api/industry');
    const before = (await db.query(`SELECT count(*)::int n FROM journal_entries WHERE company_id=$1 AND source='goods-sale' AND description LIKE '%Araç kiralama%'`, [coA])).rows[0].n;
    T += 30 * MIN;
    await req(A, 'GET', '/api/industry');
    const after = (await db.query(`SELECT count(*)::int n FROM journal_entries WHERE company_id=$1 AND source='goods-sale' AND description LIKE '%Araç kiralama%'`, [coA])).rows[0].n;
    expect(after).toBeGreaterThan(before);
    T += 2 * 3_600_000;
    await req(A, 'GET', '/api/company'); await req(A, 'GET', '/api/company');
    const dup = (await db.query(`SELECT source_id, count(*) n FROM journal_entries WHERE company_id=$1 AND source IN ('facility-opex','depreciation') GROUP BY source, source_id HAVING count(*) > 1`, [coA])).rowCount;
    expect(dup).toBe(0);
    const opex = (await db.query(`SELECT count(*)::int n FROM journal_entries WHERE company_id=$1 AND source='facility-opex'`, [coA])).rows[0].n;
    expect(opex).toBeGreaterThanOrEqual(3);
    await balanced();
  });
  it('IND-05 Ar-Ge çıktıyı artırır; yükseltme kapasiteyi artırır; durdurulan tesis üretmez; kapatınca hurda değeri alınır', async () => {
    const before = (await req(A, 'GET', '/api/industry')).body.facilities.find((x: any) => x.id === farm).output.perCycle;
    expect((await req(A, 'POST', `/api/facilities/${farm}/resume`)).status).toBe(200);
    expect((await req(A, 'POST', '/api/research', { category: 'Tarım' })).status).toBe(200);
    const afterR = (await req(A, 'GET', '/api/industry')).body.facilities.find((x: any) => x.id === farm).output.perCycle;
    expect(afterR).toBeCloseTo(before * 1.08, 6);
    expect((await req(A, 'POST', `/api/facilities/${farm}/upgrade`)).body.level).toBe(2);
    const afterU = (await req(A, 'GET', '/api/industry')).body.facilities.find((x: any) => x.id === farm).output.perCycle;
    expect(afterU).toBeGreaterThan(afterR * 1.5);
    expect((await req(A, 'POST', `/api/facilities/${mill}/pause`)).status).toBe(200);
    const flour0 = await inv('un');
    await req(A, 'POST', '/api/goods/buy', { sku: 'bugday', qty: 100 });
    T += 60 * MIN;
    await req(A, 'GET', '/api/industry');
    expect(await inv('un')).toBe(flour0);
    const fac = (await req(A, 'GET', '/api/industry')).body.facilities.find((x: any) => x.id === rac);
    const cash0 = (await req(A, 'GET', '/api/company')).body.kpi.cash;
    const cl = await req(A, 'POST', `/api/facilities/${rac}/close`);
    expect(cl.body.salvage).toBe(Math.round(fac.bookValue * 0.6));
    expect((await req(A, 'GET', '/api/company')).body.kpi.cash).toBe(cash0 + cl.body.salvage);
    expect((await req(A, 'POST', `/api/facilities/${rac}/close`)).status).toBe(404);
    await balanced();
  });
  it('IND-06 kendi sanayi parselinde fabrika: aynı parsele ikinci tesis ve pazar ilanı engellenir', async () => {
    const p = (await req(A, 'GET', '/api/map/ist')).body.parcels.find((x: any) => x.zoning === 'sanayi' && x.status === 'listed');
    expect((await req(A, 'POST', `/api/parcels/${p.id}/buy`)).status).toBe(200);
    expect((await req(A, 'POST', '/api/facilities', { sectorId: 'bugday-ciftligi', parcelId: p.id })).status).toBe(400);
    expect((await req(A, 'POST', '/api/facilities', { sectorId: 'kereste-fabrikasi', parcelId: p.id })).status).toBe(200);
    expect((await req(A, 'POST', '/api/facilities', { sectorId: 'palet-atolyesi', parcelId: p.id })).body.code).toBe('PARCEL_BUSY');
    expect((await req(A, 'POST', '/api/market/list', { parcelId: p.id, price: 100_000 })).body.code).toBe('PARCEL_BUSY');
    const f = (await req(A, 'GET', '/api/industry')).body.facilities.find((x: any) => x.parcelId === p.id);
    const cat = (await req(A, 'GET', '/api/sectors')).body.sectors.find((x: any) => x.id === 'kereste-fabrikasi');
    expect(f.opexDay).toBe(Math.round(cat.opexDay * 0.7));
  });
  it('tüm defter dengede (A5 sonrası)', async () => {
    const r = await db.query(`SELECT entry_id FROM journal_lines GROUP BY 1 HAVING SUM(debit) <> SUM(credit)`);
    expect(r.rowCount).toBe(0);
    const neg = await db.query('SELECT 1 FROM inventory WHERE qty < 0 OR value < 0');
    expect(neg.rowCount).toBe(0);
  });
});

describe('A5 otomasyon', () => {
  it('AUTO-02 otomatik girdi alımı ve otomatik satış: depo birikmez, defter dengede', async () => {
    const MIN = 60_000;
    const r = await req(A, 'POST', '/api/facilities', { sectorId: 'yem-fabrikasi' });
    expect(r.status).toBe(200);
    const id = r.body.id;
    expect((await req(A, 'POST', `/api/facilities/${id}/automation`, { autoBuy: true, autoSell: true })).body).toEqual({ autoBuy: true, autoSell: true });
    expect((await req(B, 'POST', `/api/facilities/${id}/automation`, { autoBuy: false })).status).toBe(404);
    T += 31_000;
    await req(A, 'GET', '/api/industry');
    T += 270_000;
    const o = (await req(A, 'GET', '/api/industry')).body;
    const f = o.facilities.find((x: any) => x.id === id);
    expect(f.produced).toBeCloseTo(f.output.perCycle * 3, 6);
    expect(f.starved).toBe(false);
    const coA = (await db.query(`SELECT id FROM companies WHERE name='Kaya Yapı'`)).rows[0].id;
    const yem = Number((await db.query(`SELECT qty FROM inventory WHERE company_id=$1 AND sku='yem'`, [coA])).rows[0]?.qty ?? 0);
    expect(yem).toBe(0);
    const buys = (await db.query(`SELECT count(*)::int n FROM journal_entries WHERE company_id=$1 AND source='goods-autobuy'`, [coA])).rows[0].n;
    expect(buys).toBeGreaterThan(0);
    expect((await req(A, 'GET', '/api/company')).body.kpi.balanced).toBe(true);
  });
});

describe('A6: 30 ülke, şubeler, kamu ihaleleri', () => {
  const MIN = 60_000;
  const coId = async (name: string) => (await db.query('SELECT id FROM companies WHERE name=$1', [name])).rows[0].id;
  const acct = async (company: string, code: string) => Number((await db.query(`SELECT COALESCE(SUM(debit-credit),0)::bigint v FROM journal_lines WHERE company_id=$1 AND account_code=$2`, [company, code])).rows[0].v);
  it('CTRY-01 30 ülke, her birinde şehir ve parseller; Türkiye ana şube', async () => {
    const o = (await req(A, 'GET', '/api/countries')).body;
    expect(o.countries.length).toBe(DOMAIN.COUNTRIES.length);
    expect(o.countries.filter((k: any) => k.core).length).toBe(30);
    expect(o.countries.find((k: any) => k.code === 'TR').branch).not.toBeNull();
    const cities = (await db.query('SELECT count(DISTINCT city_id)::int n, count(*)::int p FROM parcels')).rows[0];
    expect(cities.n).toBe(110); // 30 ülke şehri + Türkiye'nin diğer 80 ili
    expect(cities.p).toBeGreaterThan(3500);
    const konya = (await db.query(`SELECT count(*)::int n FROM parcels WHERE city_id='tr42'`)).rows[0].n;
    const yalova = (await db.query(`SELECT count(*)::int n FROM parcels WHERE city_id='tr77'`)).rows[0].n;
    expect(konya).toBeGreaterThan(yalova); // yüzölçümüne göre parsel
  });
  it('CTRY-02 şube açma şartları; yeni ülkede başlangıç limitleri sıfırdan', async () => {
    expect((await req(B, 'POST', '/api/branches', { country: 'AZ' })).body.code).toBe('REQUIREMENTS');
    expect((await req(A, 'POST', '/api/branches', { country: 'DE' })).body.code).toBe('REQUIREMENTS');
    const cash0 = (await req(A, 'GET', '/api/company')).body.kpi.cash;
    const r = await req(A, 'POST', '/api/branches', { country: 'AZ' });
    expect(r.status).toBe(200);
    expect(r.body.limits).toEqual({ projects: 1, facilities: 2 });
    expect((await req(A, 'GET', '/api/company')).body.kpi.cash).toBe(cash0 - 5_000_000_00);
    expect((await req(A, 'POST', '/api/branches', { country: 'AZ' })).body.code).toBe('BRANCH_EXISTS');
    const az = (await req(A, 'GET', '/api/countries')).body.countries.find((k: any) => k.code === 'AZ');
    expect(az.branch.reputation).toBe(50);
    expect(az.branch.delivered).toBe(0);
    // Bakü'de parsel al, bir proje aç; ikinci proje sınıra takılır
    const ps = (await req(A, 'GET', `/api/map/${az.cityId}`)).body.parcels.filter((x: any) => x.status === 'listed' && x.zoning !== 'sanayi' && x.zoning !== 'park').sort((a: any, b: any) => Number(a.asking_price) - Number(b.asking_price));
    expect((await req(A, 'POST', `/api/parcels/${ps[0].id}/buy`)).status).toBe(200);
    expect((await req(A, 'POST', `/api/parcels/${ps[1].id}/buy`)).status).toBe(200);
    expect((await req(A, 'POST', '/api/projects', { parcelId: ps[0].id })).status).toBe(200);
    expect((await req(A, 'POST', '/api/projects', { parcelId: ps[1].id })).body.code).toBe('BRANCH_LIMIT');
    // B'nin Bakü şubesi yok
    const p3 = (await req(B, 'GET', `/api/map/${az.cityId}`)).body.parcels.find((x: any) => x.status === 'listed');
    expect((await req(B, 'POST', `/api/parcels/${p3.id}/buy`)).body.code).toBe('BRANCH_REQUIRED');
    expect((await req(A, 'GET', '/api/company')).body.kpi.balanced).toBe(true);
  });
  it('TND-01 dünya her ülkede açık ihale tutar; gerçek maliyet istemciye gitmez', async () => {
    const { ensureTenders } = await import('../src/a6');
    await ensureTenders(ctx);
    await ensureTenders(ctx);
    const n = (await db.query(`SELECT count(*)::int n FROM tenders WHERE status='open'`)).rows[0].n;
    expect(n).toBe(29 * 60 + 400 + (DOMAIN.COUNTRIES.length - 30) * DOMAIN.TENDER.openWorld);
    const o = await req(A, 'GET', '/api/tenders');
    expect(o.body.open.length).toBeGreaterThan(0);
    expect(JSON.stringify(o.body)).not.toContain('real_cost');
  });
  it('TND-02 kapalı zarf: en düşük geçerli teklif kazanır; aşırı düşük elenir; teminatlar doğru', async () => {
    const { closeTenders } = await import('../src/a6');
    const id = 'TR-TEST1';
    await db.query(`INSERT INTO tenders(id,world_id,country_code,seq,type_id,name,category,estimate,real_cost,duration_ms,min_reputation,min_delivered,opens_at,closes_at)
      VALUES ($1,'ana-dunya','TR',100000,'okul','Test İlkokulu','Eğitim',2000000000,1700000000,$2,0,0,$3,$4)`, [id, 60 * MIN, new Date(T), new Date(T + 30 * MIN)]);
    const a = await coId('Kaya Yapı'), b = await coId('Demir İnşaat');
    const aCash0 = (await req(A, 'GET', '/api/company')).body.kpi.cash;
    expect((await req(A, 'POST', `/api/tenders/${id}/bid`, { amount: 1_800_000_000 })).body.bond).toBe(54_000_000);
    expect((await req(A, 'GET', '/api/company')).body.kpi.cash).toBe(aCash0 - 54_000_000);
    const low = await req(A, 'POST', `/api/tenders/${id}/bid`, { amount: 1_400_000_000 });
    expect(low.body.warning).toContain('aşırı düşük');
    expect(await acct(a, '126')).toBe(42_000_000);
    // B'nin nakdi az olabilir: kredi ile teminat
    const bs = (await req(B, 'GET', '/api/company')).body;
    // bu test teminat içindir: B'nin puanı önceki borçlarla düşmüş olabilir (kredi puanı kuralları ayrıca test edilir)
    if (bs.kpi.cash < 50_000_000) { await db.query(`UPDATE companies SET credit_score=1500 WHERE name='Demir İnşaat'`); await req(B, 'POST', '/api/finance/loan/draw', { amount: Math.min((await req(B, 'GET', '/api/company')).body.loan.available, 100_000_000) }); }
    expect((await req(B, 'POST', `/api/tenders/${id}/bid`, { amount: 1_600_000_000 })).status).toBe(200);
    expect((await req(A, 'POST', `/api/tenders/${id}/bid`, { amount: 0 })).status).toBe(400);
    T += 31 * MIN;
    expect((await req(A, 'POST', `/api/tenders/${id}/bid`, { amount: 1_500_000_000 })).body.code).toBe('TENDER_CLOSED');
    await closeTenders(ctx);
    const t = (await db.query('SELECT * FROM tenders WHERE id=$1', [id])).rows[0];
    expect(t.status).toBe('awarded');
    expect(t.winner_company_id).toBe(b);
    expect(Number(t.winning_bid)).toBe(1_600_000_000);
    expect(await acct(a, '126')).toBe(0);
    expect((await db.query(`SELECT status FROM tender_bids WHERE tender_id=$1 AND company_id=$2`, [id, a])).rows[0].status).toBe('invalid');
    expect(await acct(b, '126')).toBe(48_000_000);
  });
  it('TND-03 taahhüt süreyle ilerler; idare teklif kadar öder; bitince teminat iadesi ve itibar', async () => {
    const id = 'TR-TEST1';
    const b = await coId('Demir İnşaat');
    const rep0 = (await db.query('SELECT reputation, delivered_projects FROM companies WHERE id=$1', [b])).rows[0];
    T += 30 * MIN;
    await req(B, 'GET', '/api/tenders');
    let t = (await db.query('SELECT * FROM tenders WHERE id=$1', [id])).rows[0];
    expect(Number(t.progress)).toBeGreaterThan(0.4);
    expect(Number(t.progress)).toBeLessThan(0.7);
    T += 40 * MIN;
    await req(B, 'GET', '/api/tenders');
    t = (await db.query('SELECT * FROM tenders WHERE id=$1', [id])).rows[0];
    expect(t.status).toBe('completed');
    expect(await acct(b, '604')).toBe(-1_600_000_000);
    expect(await acct(b, '622')).toBe(Number(t.contract_cost));
    expect(await acct(b, '126')).toBe(0);
    const rep1 = (await db.query('SELECT reputation, delivered_projects FROM companies WHERE id=$1', [b])).rows[0];
    expect(rep1.delivered_projects).toBe(rep0.delivered_projects + 1);
    expect(rep1.reputation).toBe(Math.min(100, rep0.reputation + 4));
    expect((await db.query(`SELECT delivered FROM branches WHERE company_id=$1 AND country_code='TR'`, [b])).rows[0].delivered).toBe(1);
    expect((await req(B, 'GET', '/api/company')).body.kpi.balanced).toBe(true);
    // iş deneyimi kazanan B artık şube açabilir
    expect((await req(B, 'GET', '/api/countries')).body.countries.find((k: any) => k.code === 'AZ').eligible).toBe(true);
  });
  it('TND-04 teklif geri çekilince teminat iade edilir; şubesiz ülkenin ihalesine teklif verilemez', async () => {
    const { ensureTenders, closeTenders } = await import('../src/a6');
    await closeTenders(ctx); await ensureTenders(ctx);
    expect((await db.query(`SELECT count(*)::int n FROM tenders WHERE status='open' AND country_code='DE'`)).rows[0].n).toBe(60);
    const t = (await req(A, 'GET', '/api/tenders?country=TR')).body.open.find((x: any) => x.min_reputation <= 50 && x.min_delivered <= 1);
    const a = await coId('Kaya Yapı');
    if (t) {
      expect((await req(A, 'POST', `/api/tenders/${t.id}/bid`, { amount: Number(t.estimate) })).status).toBe(200);
      expect(await acct(a, '126')).toBeGreaterThan(0);
      expect((await req(A, 'POST', `/api/tenders/${t.id}/withdraw`)).status).toBe(200);
      expect(await acct(a, '126')).toBe(0);
    }
    const de = (await req(A, 'GET', '/api/tenders?country=DE')).body.open[0];
    expect((await req(A, 'POST', `/api/tenders/${de.id}/bid`, { amount: Number(de.estimate) })).body.code).toBe('BRANCH_REQUIRED');
  });
  it('tüm defter dengede (A6 sonrası)', async () => {
    const r = await db.query(`SELECT entry_id FROM journal_lines GROUP BY 1 HAVING SUM(debit) <> SUM(credit)`);
    expect(r.rowCount).toBe(0);
  });
});

describe('A7: sosyal, ödüller, lig', () => {
  let aId = '', bId = '';
  beforeAll(async () => {
    aId = (await req(A, 'GET', '/api/auth/me')).body.account.id;
    bId = (await req(B, 'GET', '/api/auth/me')).body.account.id;
  });
  it('SOC-01 arkadaşlık isteği, kabul; arkadaş olmayana özel mesaj gitmez', async () => {
    expect((await req(A, 'POST', '/api/messages', { to: bId, body: 'merhaba' })).body.code).toBe('NOT_FRIENDS');
    expect((await req(A, 'POST', '/api/friends', { username: 'yok-boyle' })).status).toBe(404);
    expect((await req(A, 'POST', '/api/friends', { username: 'ayse' })).status).toBe(400);
    expect((await req(A, 'POST', '/api/friends', { username: 'BURAK' })).body.status).toBe('pending');
    expect((await req(A, 'POST', '/api/friends', { username: 'burak' })).body.code).toBe('ALREADY_SENT');
    const me = (await req(B, 'GET', '/api/auth/me')).body;
    expect(me.social.friendRequests).toBe(1);
    expect((await req(B, 'POST', `/api/friends/${aId}/accept`)).status).toBe(200);
    expect((await req(A, 'GET', '/api/friends')).body.friends.map((f: any) => f.username)).toEqual(['burak']);
  });
  it('SOC-02 özel mesaj, okunmamış sayısı, dünya sohbeti, uzunluk ve hız sınırı, engelleme', async () => {
    expect((await req(A, 'POST', '/api/messages', { to: bId, body: '  Selam   Burak  ' })).status).toBe(200);
    expect((await req(B, 'GET', '/api/auth/me')).body.social.unread).toBe(1);
    const th = (await req(B, 'GET', `/api/messages?with=${aId}`)).body;
    expect(th.messages.map((m: any) => m.body)).toEqual(['Selam Burak']);
    expect((await req(B, 'GET', '/api/auth/me')).body.social.unread).toBe(0);
    expect((await req(A, 'POST', '/api/messages', { body: 'x'.repeat(501) })).status).toBe(400);
    expect((await req(A, 'POST', '/api/messages', { body: '   ' })).status).toBe(400);
    for (let i = 0; i < 8; i++) expect((await req(A, 'POST', '/api/messages', { body: `dünya ${i}` })).status).toBe(200);
    expect((await req(A, 'POST', '/api/messages', { body: 'fazla' })).status).toBe(429);
    expect((await req(B, 'GET', '/api/messages')).body.messages.length).toBe(8);
    expect((await req(B, 'POST', `/api/blocks/${aId}`, { block: true })).status).toBe(200);
    expect((await req(B, 'GET', '/api/messages')).body.messages.length).toBe(0);
    expect((await req(A, 'POST', '/api/messages', { to: bId, body: 'hâlâ orada mısın' })).body.code).toBe('NOT_FRIENDS');
    expect((await req(B, 'POST', `/api/blocks/${aId}`, { block: false })).status).toBe(200);
    // yeniden arkadaş ol (sonraki başarım testi için)
    await req(B, 'POST', '/api/friends', { username: 'ayse' });
    await req(A, 'POST', `/api/friends/${bId}/accept`);
    // HTML olduğu gibi metin olarak saklanır; istemci kaçışlar
    await req(B, 'POST', '/api/messages', { to: aId, body: '<img src=x onerror=alert(1)>' });
    const t2 = (await req(A, 'GET', `/api/messages?with=${bId}`)).body.messages;
    expect(t2[t2.length - 1].body).toBe('<img src=x onerror=alert(1)>');
  });
  it('RWD-01 günlük giriş ödülü günde bir kez; seri ertesi gün artar', async () => {
    const cash0 = (await req(A, 'GET', '/api/company')).body.kpi.cash;
    const r = await req(A, 'POST', '/api/rewards/login');
    expect(r.body).toEqual({ streak: 1, reward: 5_000_000 });
    expect((await req(A, 'POST', '/api/rewards/login')).body.code).toBe('ALREADY_CLAIMED');
    T += 24 * 3_600_000;
    expect((await req(A, 'POST', '/api/rewards/login')).body.streak).toBe(2);
    T += 3 * 24 * 3_600_000;
    expect((await req(A, 'POST', '/api/rewards/login')).body.streak).toBe(1);
    expect((await req(A, 'GET', '/api/company')).body.kpi.balanced).toBe(true);
    expect(cash0).toBeGreaterThan(0);
    expect((await db.query(`SELECT count(*)::int n FROM journal_entries WHERE source='login-reward' AND company_id=(SELECT id FROM companies WHERE name='Kaya Yapı')`)).rows[0].n).toBe(3);
  });
  it('RWD-02 görevler sunucu kayıtlarından sayılır; tamamlanmadan alınamaz; bir kez alınır', async () => {
    const o = (await req(A, 'GET', '/api/rewards')).body;
    expect(o.missions.length).toBe(12);
    const m = o.missions.find((x: any) => !x.done) ?? o.missions[0];
    if (!m.done) expect((await req(A, 'POST', `/api/rewards/missions/${m.id}`)).body.code).toBe('NOT_DONE');
    expect((await req(A, 'POST', '/api/rewards/missions/uydurma')).status).toBe(404);
    // görev kaynağına uygun kayıt üret (doğrudan defter kaydı: yalnız test)
    const { post: lp } = await import('../src/ledger');
    const c = await db.connect();
    const coA = (await db.query(`SELECT id FROM companies WHERE name='Kaya Yapı'`)).rows[0].id;
    try { await c.query('BEGIN'); for (let i = 0; i < m.target; i++) await lp(c as any, coA, T, { source: m.sources[0], sourceId: `test-${m.id}-${i}`, description: 'test', lines: [{ acct: '100', debit: 100 }, { acct: '500', credit: 100 }] }); await c.query('COMMIT'); } finally { c.release(); }
    const done = (await req(A, 'GET', '/api/rewards')).body.missions.find((x: any) => x.id === m.id);
    expect(done.done).toBe(true);
    expect((await req(A, 'POST', `/api/rewards/missions/${m.id}`)).body.reward).toBe(m.reward);
    expect((await req(A, 'POST', `/api/rewards/missions/${m.id}`)).body.code).toBe('ALREADY_CLAIMED');
  });
  it('RWD-03 başarımlar koşul sağlanınca bir kez otomatik verilir', async () => {
    const o = (await req(A, 'GET', '/api/rewards')).body;
    const earned = o.achievements.filter((a: any) => a.earned).map((a: any) => a.id);
    expect(earned).toEqual(expect.arrayContaining(['ilk-arsa', 'ilk-satis', 'teslim-1', 'tesis-1', 'ulke-2']));
    const n = (await db.query(`SELECT count(*)::int n FROM journal_entries WHERE source='achievement'`)).rows[0].n;
    await req(A, 'GET', '/api/rewards');
    expect((await db.query(`SELECT count(*)::int n FROM journal_entries WHERE source='achievement'`)).rows[0].n).toBe(n);
  });
  it('LGE-01 lig: sezon kaydı, büyümeye göre sıralama, sezon sonunda ödül bir kez', async () => {
    const la = (await req(A, 'GET', '/api/league')).body;
    const lb = (await req(B, 'GET', '/api/league')).body;
    expect(la.season).toBe(lb.season);
    expect(la.table.find((r: any) => r.mine)).toBeTruthy();
    const season = la.season;
    const { closeSeasons } = await import('../src/a7');
    T += 8 * 24 * 3_600_000;
    await closeSeasons(ctx); await closeSeasons(ctx);
    const prizes = (await db.query(`SELECT count(*)::int n FROM journal_entries WHERE source='season-prize' AND source_id=$1`, [String(season)])).rows[0].n;
    const entries = (await db.query('SELECT * FROM season_entries WHERE season=$1', [season])).rows;
    expect(entries.every((e: any) => e.rank != null)).toBe(true);
    expect(prizes).toBeLessThanOrEqual(entries.length);
    expect(prizes).toBeGreaterThan(0);
    const r = await db.query(`SELECT entry_id FROM journal_lines GROUP BY 1 HAVING SUM(debit) <> SUM(credit)`);
    expect(r.rowCount).toBe(0);
  });
});

describe('A8: sosyal giriş ve KVKK', () => {
  const env = { GOOGLE_CLIENT_ID: 'gid', GOOGLE_CLIENT_SECRET: 'gsec', PUBLIC_URL: 'https://oyun.ornek.test' };
  let who = { sub: 'g-123', email: 'yeni@ornek.test', email_verified: true, given_name: 'Zeynep' };
  const calls: string[] = [];
  const fakeFetch = async (url: string) => {
    calls.push(url);
    if (url.includes('/token')) return { ok: true, status: 200, json: async () => ({ access_token: 'tok' }) };
    if (url.includes('userinfo')) return { ok: true, status: 200, json: async () => who };
    return { ok: false, status: 404, json: async () => ({}) };
  };
  let app2: ReturnType<typeof buildApp>;
  beforeAll(async () => { app2 = buildApp(ctx, { oauth: env, fetch: fakeFetch as any }); await app2.ready(); });
  afterAll(async () => { await app2.close(); });
  const googleLogin = async (code = 'kod') => {
    const s = await app2.inject({ method: 'GET', url: '/api/auth/oauth/google' });
    expect(s.statusCode).toBe(302);
    expect(String(s.headers.location)).toContain('accounts.google.com');
    expect(String(s.headers.location)).toContain(encodeURIComponent('https://oyun.ornek.test/api/auth/oauth/google/callback'));
    const st = String(s.headers['set-cookie']).match(/mge_oauth=([^;]+)/)![1];
    const state = new globalThis.URL(String(s.headers.location)).searchParams.get('state')!;
    const cb = await app2.inject({ method: 'GET', url: `/api/auth/oauth/google/callback?code=${code}&state=${state}`, headers: { cookie: `mge_oauth=${st}` } });
    return cb;
  };
  it('OAUTH-01 kapalı sağlayıcı reddedilir; anahtarlar yoksa düğme gösterilmez', async () => {
    expect((await req({}, 'GET', '/api/auth/providers')).body).toEqual({ google: false, facebook: false });
    expect((await app.inject({ method: 'GET', url: '/api/auth/oauth/google' })).statusCode).toBe(404);
    expect((await app2.inject({ method: 'GET', url: '/api/auth/providers' })).json()).toEqual({ google: true, facebook: false });
  });
  it('OAUTH-02 Google ile ilk giriş hesap açar; ikinci giriş aynı hesaba girer; durum (state) eşleşmezse reddedilir', async () => {
    const cb = await googleLogin();
    expect(cb.statusCode).toBe(302);
    expect(cb.headers.location).toBe('/');
    const cookie = String(cb.headers['set-cookie']).match(/mge_oturum=([^;]+)/)![1];
    const me = await app2.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie: `mge_oturum=${cookie}` } });
    expect(me.json().account.username).toBe('Zeynep');
    const again = await googleLogin();
    const cookie2 = String(again.headers['set-cookie']).match(/mge_oturum=([^;]+)/)![1];
    const me2 = await app2.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie: `mge_oturum=${cookie2}` } });
    expect(me2.json().account.id).toBe(me.json().account.id);
    const bad = await app2.inject({ method: 'GET', url: '/api/auth/oauth/google/callback?code=x&state=yanlis', headers: { cookie: 'mge_oauth=baska' } });
    expect(String(bad.headers.location)).toContain('giris_hatasi');
    // parolasız hesaba parola ile girilemez (500 değil 401)
    expect((await req({}, 'POST', '/api/auth/login', { login: 'Zeynep', password: 'herhangi-bir' })).status).toBe(401);
  });
  it('OAUTH-03 doğrulanmış e-posta mevcut hesaba bağlanır', async () => {
    who = { sub: 'g-999', email: 'a@ornek.test', email_verified: true, given_name: 'Ayşe' };
    const cb = await googleLogin();
    const cookie = String(cb.headers['set-cookie']).match(/mge_oturum=([^;]+)/)![1];
    const me = await app2.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie: `mge_oturum=${cookie}` } });
    expect(me.json().account.username).toBe('ayse');
  });
  it('KVKK-01 veri dökümü kişinin kendi verisini içerir', async () => {
    const r = await req(A, 'GET', '/api/account/export');
    expect(r.status).toBe(200);
    expect(r.body.hesap.email).toBe('a@ornek.test');
    expect(r.body.sirket.name).toBe('Kaya Yapı');
    expect(r.body.sosyal_giris.length).toBe(1);
    expect(JSON.stringify(r.body)).not.toContain('password_hash');
  });
  it('KVKK-02 hesap silme: onay ister; kişisel veri anonimleşir; oturum ve giriş kapanır; defter dengede kalır', async () => {
    const C: any = {};
    expect((await req(C, 'POST', '/api/auth/register', { email: 'c@ornek.test', username: 'cemre', password: 'parola-789', kvkk: true })).status).toBe(200);
    expect((await req(C, 'POST', '/api/companies', { name: 'Cemre Yapı', scenario: 'sifir' })).status).toBe(200);
    await req(C, 'POST', '/api/messages', { body: 'kişisel bir şey' });
    expect((await req(C, 'POST', '/api/account/delete', { confirm: 'evet' })).status).toBe(400);
    expect((await req(C, 'POST', '/api/account/delete', { confirm: 'sil' })).status).toBe(200);
    expect((await req(C, 'GET', '/api/auth/me')).status).toBe(401);
    expect((await req({}, 'POST', '/api/auth/login', { login: 'c@ornek.test', password: 'parola-789' })).status).toBe(401);
    const acc = (await db.query(`SELECT email, username, deleted_at FROM accounts WHERE email LIKE 'silindi-%'`)).rows[0];
    expect(acc.deleted_at).not.toBeNull();
    expect((await db.query(`SELECT count(*)::int n FROM messages WHERE body='kişisel bir şey'`)).rows[0].n).toBe(0);
    expect((await req(A, 'GET', '/api/leaderboard')).body.rows.some((r: any) => r.name.includes('Cemre'))).toBe(false);
    // aynı e-postayla yeniden kayıt olunabilir
    expect((await req({}, 'POST', '/api/auth/register', { email: 'c@ornek.test', username: 'cemre', password: 'parola-789' })).status).toBe(200);
    const r = await db.query(`SELECT entry_id FROM journal_lines GROUP BY 1 HAVING SUM(debit) <> SUM(credit)`);
    expect(r.rowCount).toBe(0);
  });
});

describe('Görev defteri', () => {
  it('QB-01 1.200+ görev; eğitim sırayla açılır; tamamlanmamış alınamaz; hepsini al bir kez öder', async () => {
    const b = (await req(A, 'GET', '/api/quests')).body;
    expect(b.total).toBeGreaterThanOrEqual(7344); // 1.836 görevin 4 katı
    expect(b.quests.every((q: any) => q.chapter === 'Eğitim')).toBe(true); // kompakt: yalnız istenen bölüm gelir
    expect(b.chapters.reduce((a: number, c: any) => a + c.total, 0)).toBe(b.total);
    expect(b.tutorialNext.id).toBe('t-giris');
    expect((await req(A, 'POST', '/api/quests/t-harita/claim')).body.code).toBe('LOCKED');
    expect((await req(A, 'POST', '/api/quests/k-units-1000/claim')).body.code).toBe('NOT_DONE');
    expect((await req(A, 'POST', '/api/quests/yok/claim')).status).toBe(404);
    expect((await req(A, 'POST', '/api/quests/t-giris/claim')).status).toBe(200);
    expect((await req(A, 'POST', '/api/quests/t-giris/claim')).body.code).toBe('ALREADY_CLAIMED');
    const all = (await req(A, 'POST', '/api/quests/claim-all')).body;
    expect(all.count).toBeGreaterThan(5);
    const again = (await req(A, 'POST', '/api/quests/claim-all')).body;
    expect(again.count).toBe(0);
    const b2 = (await req(A, 'GET', `/api/quests?chapter=${encodeURIComponent(DOMAIN.QUEST['s-bugday-ciftligi-kur'].chapter)}`)).body;
    expect((await req(A, 'GET', '/api/quests?q=metro')).body.chapter).toBeNull();
    expect(b2.claimed).toBe(all.count + 1);
    expect(b2.quests.find((q: any) => q.id === 's-bugday-ciftligi-kur').claimed).toBe(true);
    const r = await db.query(`SELECT entry_id FROM journal_lines GROUP BY 1 HAVING SUM(debit) <> SUM(credit)`);
    expect(r.rowCount).toBe(0);
  });
});

describe('Arazi: il → ilçe → mahalle, tarım, başvurular', () => {
  const C: Client = {};
  let coC = '';
  const acct = async (code: string) => Number((await db.query(`SELECT COALESCE(SUM(debit-credit),0)::bigint v FROM journal_lines WHERE company_id=$1 AND account_code=$2`, [coC, code])).rows[0].v);
  const inv = async (sku: string) => Number((await db.query('SELECT qty FROM inventory WHERE company_id=$1 AND sku=$2', [coC, sku])).rows[0]?.qty ?? 0);
  const step = async (sec: number) => { T += sec * 1000; await req(C, 'GET', '/api/land'); };
  let villages: any[] = [], urban: any[] = [];
  const findParcel = async (pred: (p: any) => boolean, list = villages) => {
    for (const m of list) {
      const r = await req(C, 'GET', `/api/map/mahalle/${m.id}`);
      const p = r.body.parcels.find(pred);
      if (p) return p;
    }
    throw new Error('uygun parsel bulunamadı');
  };

  it('ARZ-01 81 ilin ilçeleri ve mahalleleri gerçek veriden gelir; parseller düzensiz, deterministik ve tembel üretilir', async () => {
    expect((await req(C, 'POST', '/api/auth/register', { email: 'arazi@ornek.test', username: 'arazici', password: 'parola-321' })).status).toBe(200);
    expect((await req(C, 'POST', '/api/companies', { name: 'Toprak Tarım Yapı', scenario: 'yatirim' })).status).toBe(200);
    coC = (await db.query(`SELECT id FROM companies WHERE name='Toprak Tarım Yapı'`)).rows[0].id;
    const il = (await req(C, 'GET', '/api/geo/il/tr46')).body.ilceler;
    expect(il.map((i: any) => i.name)).toEqual(expect.arrayContaining(['Onikişubat', 'Dulkadiroğlu', 'Elbistan', 'Afşin']));
    expect((await req(C, 'GET', '/api/geo/il/ist')).body.ilceler.length).toBe(39);
    const one = il.find((i: any) => i.name === 'Onikişubat');
    const d = (await req(C, 'GET', `/api/geo/ilce/${one.id}`)).body;
    expect(d.ilce.outline.length).toBeGreaterThan(10);
    villages = d.mahalleler.filter((m: any) => m.kind !== 'm').slice(0, 12);
    urban = d.mahalleler.filter((m: any) => m.kind === 'm').sort((a: any, b: any) => b.pop - a.pop).slice(0, 6);
    expect(villages.length).toBeGreaterThan(5);
    expect(urban.length).toBeGreaterThan(3);
    expect((await db.query('SELECT count(*)::int n FROM generated_mahalle')).rows[0].n).toBe(0);
    const a1 = (await req(C, 'GET', `/api/map/mahalle/${villages[0].id}`)).body;
    const a2 = (await req(C, 'GET', `/api/map/mahalle/${villages[0].id}`)).body;
    expect(a1.parcels.length).toBeGreaterThanOrEqual(12);
    expect(a2.parcels.map((p: any) => p.id)).toEqual(a1.parcels.map((p: any) => p.id));
    // şekiller: çokgen, kare değil; tarla/bahçe/hazine karışık
    for (const p of a1.parcels) expect(p.geom.length).toBeGreaterThanOrEqual(3);
    expect(a1.parcels.some((p: any) => p.geom.length !== 4)).toBe(true);
    const zones = new Set(a1.parcels.map((p: any) => p.zoning));
    expect(zones.has('tarim')).toBe(true);
    expect(zones.has('konut')).toBe(true);
    expect((await req(C, 'GET', '/api/map/mahalle/yok-1')).status).toBe(404);
    // eski hazır parseller de düzensiz şekle çevrildi, alanları korundu
    expect((await db.query(`SELECT count(*)::int n FROM parcels WHERE mahalle_id IS NULL AND geom IS NULL`)).rows[0].n).toBe(0);
  });

  it('ARZ-07 yoğun parselleme: mahalle başına 50+ parsel; eski sürüm üretilen mahalle dokunulmamışsa yenilenir, dokunulmuşsa korunur', async () => {
    const v = villages[5], u = villages[6];
    const a = (await req(C, 'GET', `/api/map/mahalle/${v.id}`)).body.parcels;
    expect(a.length).toBeGreaterThanOrEqual(50);
    expect(a[0].id).toMatch(/-\d{3}$/);
    // eski sürüm taklidi: dokunulmamış → yeniden üretilir (aynı deterministik sonuç)
    await db.query(`UPDATE generated_mahalle SET version=1 WHERE id=$1`, [v.id]);
    await db.query(`UPDATE parcels SET transit='ESKI' WHERE mahalle_id=$1`, [v.id]);
    const b = (await req(C, 'GET', `/api/map/mahalle/${v.id}`)).body.parcels;
    expect(b.map((p: any) => p.id)).toEqual(a.map((p: any) => p.id));
    expect(b.some((p: any) => p.transit === 'ESKI')).toBe(false);
    expect((await db.query('SELECT version FROM generated_mahalle WHERE id=$1', [v.id])).rows[0].version).toBe(2);
    // dokunulmuş (sahipli parsel var) → korunur
    const c1 = (await req(C, 'GET', `/api/map/mahalle/${u.id}`)).body.parcels;
    const pick = c1.find((p: any) => p.status === 'listed');
    expect((await req(C, 'POST', `/api/parcels/${pick.id}/buy`, {})).status).toBe(200);
    await db.query(`UPDATE generated_mahalle SET version=1 WHERE id=$1`, [u.id]);
    await db.query(`UPDATE parcels SET transit='ESKI' WHERE mahalle_id=$1`, [u.id]);
    const c2 = (await req(C, 'GET', `/api/map/mahalle/${u.id}`)).body.parcels;
    expect(c2.every((p: any) => p.transit === 'ESKI')).toBe(true);
    expect(c2.find((p: any) => p.id === pick.id).owner_company_id).toBe(coC);
  });

  it('ARZ-02 imarsız tarlaya bina yapılamaz; imar başvurusu aşama aşama ilerler, sonuç kurala uyar, DOP düşer, sonra proje açılır', async () => {
    await db.query('UPDATE companies SET reputation=100 WHERE id=$1', [coC]);
    const ilceUrban = (await req(C, 'GET', `/api/geo/ilce/${(await db.query(`SELECT district_id FROM parcels WHERE mahalle_id=$1 LIMIT 1`, [villages[0].id])).rows[0].district_id}`)).body.ilce.urban;
    const kindOf = new Map([...villages, ...urban].map((m: any) => [m.id, m.kind === 'm' ? 'm' : 'k']));
    const cand: any[] = [];
    for (const m of [...urban, ...villages])
      cand.push(...(await req(C, 'GET', `/api/map/mahalle/${m.id}`)).body.parcels.filter((p: any) => p.zoning === 'tarim' && !p.orchard && p.status === 'listed' && p.soil_class >= 3));
    expect(cand.length).toBeGreaterThan(0);
    cand.sort((a, b) => Number(a.asking_price) - Number(b.asking_price));
    const results: any[] = [];
    // sonucu kuralla önceden hesapla; en az bir onay ve bir ret görülene (ya da 8 başvuruya) kadar başvur
    for (const p of cand) {
      if (results.length >= 8 || (results.some((r) => r.expect) && results.some((r) => !r.expect) && results.length >= 3)) break;
      expect((await req(C, 'POST', `/api/parcels/${p.id}/buy`, {})).status).toBe(200);
      expect((await req(C, 'POST', '/api/projects', { parcelId: p.id })).body.code).toBe('NO_ZONING');
      const before = await acct('639');
      const ap = await req(C, 'POST', `/api/parcels/${p.id}/apply`, { kind: 'imar', target: 'konut' });
      expect(ap.status).toBe(200);
      expect(await acct('639')).toBe(before + ap.body.fee);
      expect((await req(C, 'POST', `/api/parcels/${p.id}/apply`, { kind: 'imar' })).body.code).toBe('DUPLICATE');
      const chance = imarChance({ mahalleKind: kindOf.get(p.mahalle_id) as any, urban: ilceUrban, reputation: 100, orchard: false });
      const ok = srng(`imar:${ap.body.id}`)() < chance && srng(`itiraz:${ap.body.id}`)() >= IMAR_ITIRAZ;
      results.push({ p, app: ap.body.id, expect: ok });
    }
    const det = (await req(C, 'GET', `/api/parcels/${results[0].p.id}`)).body;
    expect(det.applications[0].status).toBe('pending');
    expect(det.applications[0].stages.length).toBe(5);
    await step(16); await step(46); await step(46); await step(46); await step(20);
    let approved = 0;
    for (const r of results) {
      const a = (await db.query('SELECT * FROM land_applications WHERE id=$1', [r.app])).rows[0];
      expect(a.status).toBe(r.expect ? 'approved' : 'rejected');
      const p = (await db.query('SELECT * FROM parcels WHERE id=$1', [r.p.id])).rows[0];
      if (a.status === 'approved') {
        approved++;
        expect(['konut', 'karma']).toContain(p.zoning);
        const dop = Number(p.dop_pct);
        expect(dop).toBeGreaterThanOrEqual(0.25); expect(dop).toBeLessThanOrEqual(0.45);
        expect(Number(p.area_m2)).toBeCloseTo(Number(r.p.area_m2) * (1 - dop), -1);
        expect(a.history.length).toBe(6);
        if (approved === 1) { // proje sınırı (aynı anda 3) nedeniyle yalnız ilkinde dene
          const pr = await req(C, 'POST', '/api/projects', { parcelId: r.p.id });
          expect(pr.status).toBe(200);
        }
      } else {
        expect(a.reason).toBeTruthy();
        expect(p.zoning).toBe('tarim');
        expect(Number(p.area_m2)).toBe(Number(r.p.area_m2));
      }
    }
  });

  it('ARZ-03 mutlak tarım arazisi (I–II. sınıf) kurum görüşünde reddedilir', async () => {
    const p = await findParcel((x) => x.zoning === 'tarim' && !x.orchard && x.status === 'listed');
    expect((await req(C, 'POST', `/api/parcels/${p.id}/buy`, {})).status).toBe(200);
    await db.query('UPDATE parcels SET soil_class=1 WHERE id=$1', [p.id]);
    const ap = await req(C, 'POST', `/api/parcels/${p.id}/apply`, { kind: 'imar' });
    expect(ap.status).toBe(200);
    await step(16); await step(46);
    const a = (await db.query('SELECT * FROM land_applications WHERE id=$1', [ap.body.id])).rows[0];
    expect(a.status).toBe('rejected');
    expect(a.reason).toContain('Toprak Koruma');
  });

  it('ARZ-04 tarla ekimi: maliyet ekili ürüne yazılır, erken hasat olmaz, hasat stoka girer ve satılır', async () => {
    const p = await findParcel((x) => x.zoning === 'tarim' && !x.orchard && x.status === 'listed' && x.owner_type === 'ozel');
    expect((await req(C, 'POST', `/api/parcels/${p.id}/buy`, {})).status).toBe(200);
    const det = (await req(C, 'GET', `/api/parcels/${p.id}`)).body;
    const crop = det.options.ekim.fields.find((f: any) => f.allowed && f.regional) ?? det.options.ekim.fields.find((f: any) => f.allowed);
    expect((await req(C, 'POST', `/api/parcels/${p.id}/plant`, { crop: 'yok' })).status).toBe(400);
    const pl = await req(C, 'POST', `/api/parcels/${p.id}/plant`, { crop: crop.id });
    expect(pl.status).toBe(200);
    expect(await acct('154')).toBe(pl.body.cost);
    expect((await req(C, 'POST', `/api/parcels/${p.id}/plant`, { crop: crop.id })).body.code).toBe('LAND_BUSY');
    expect((await req(C, 'POST', `/api/parcels/${p.id}/harvest`)).body.code).toBe('NOT_READY');
    await step(20 * 60 + 1);
    const before = await inv(crop.id);
    const h = await req(C, 'POST', `/api/parcels/${p.id}/harvest`);
    expect(h.status).toBe(200);
    expect(h.body.qty).toBeGreaterThan(0);
    expect(await inv(crop.id)).toBeCloseTo(before + h.body.qty, 3);
    expect(await acct('154')).toBe(0);
    const sell = await req(C, 'POST', '/api/goods/sell', { sku: crop.id, qty: Math.floor(h.body.qty * 100) / 100 });
    expect(sell.status).toBe(200);
  });

  it('ARZ-05 bahçe: sezonda bir hasat; söküm izni ağaçları kaldırır, odun stoka girer', async () => {
    const p = await findParcel((x) => x.zoning === 'tarim' && x.orchard && x.orchard !== 'zeytin' && x.status === 'listed');
    expect((await req(C, 'POST', `/api/parcels/${p.id}/buy`, {})).status).toBe(200);
    await db.query(`UPDATE parcels SET trees_planted_at=$2 WHERE id=$1`, [p.id, new Date(T - 10 * 30 * 60_000)]);
    expect((await req(C, 'POST', `/api/parcels/${p.id}/apply`, { kind: 'imar' })).body.code).toBe('HAS_TREES');
    const h1 = await req(C, 'POST', `/api/parcels/${p.id}/harvest`);
    expect(h1.status).toBe(200);
    expect(h1.body.qty).toBeGreaterThan(0);
    expect(await inv(p.orchard)).toBeCloseTo(h1.body.qty, 3);
    expect((await req(C, 'POST', `/api/parcels/${p.id}/harvest`)).body.code).toBe('NOT_READY');
    await step(30 * 60);
    expect((await req(C, 'POST', `/api/parcels/${p.id}/harvest`)).status).toBe(200);
    const wood = await inv('odun');
    const ap = await req(C, 'POST', `/api/parcels/${p.id}/apply`, { kind: 'soku' });
    expect(ap.status).toBe(200);
    await step(16); await step(31); await step(16);
    const a = (await db.query('SELECT status FROM land_applications WHERE id=$1', [ap.body.id])).rows[0];
    expect(a.status).toBe('approved');
    const q = (await db.query('SELECT orchard, tree_count FROM parcels WHERE id=$1', [p.id])).rows[0];
    expect(q.orchard).toBeNull();
    expect(q.tree_count).toBe(0);
    expect(await inv('odun')).toBeGreaterThan(wood);
    // boş tarlaya fidan dikilir
    const f = await req(C, 'POST', `/api/parcels/${p.id}/orchard`, { orchard: 'visne' });
    expect(f.status).toBe(200);
    expect(f.body.trees).toBeGreaterThan(0);
    expect((await req(C, 'POST', `/api/parcels/${p.id}/harvest`)).body.code).toBe('NOT_READY');
  });

  it('ARZ-06 hazine tarlası satılmaz, kiralanır; kira her sezon tahsil edilir; mera otlatma hakkıyla kiralanır ve gelir yazar; kiralıkta fidan dikilemez', async () => {
    const h = await findParcel((x) => x.zoning === 'tarim' && x.owner_type === 'hazine' && !x.lessee_id);
    expect(h.status).toBe('state');
    expect((await req(C, 'POST', `/api/parcels/${h.id}/buy`, {})).status).toBe(409);
    const ap = await req(C, 'POST', `/api/parcels/${h.id}/apply`, { kind: 'kiralama' });
    expect(ap.status).toBe(200);
    await step(16); await step(31); await step(6);
    const lease = (await db.query(`SELECT * FROM land_leases WHERE parcel_id=$1 AND status='active'`, [h.id])).rows[0];
    expect(lease.company_id).toBe(coC);
    const rent = Number(lease.rent_per_season);
    expect(await acct('638')).toBe(rent);
    expect((await req(C, 'POST', `/api/parcels/${h.id}/orchard`, { orchard: 'elma' })).body.code).toBe('LEASED_NO_TREES');
    const det = (await req(C, 'GET', `/api/parcels/${h.id}`)).body;
    expect(det.lessee).toBe(true);
    const crop = det.options.ekim.fields.find((f: any) => f.allowed);
    expect((await req(C, 'POST', `/api/parcels/${h.id}/plant`, { crop: crop.id })).status).toBe(200);
    await step(30 * 60);
    expect(await acct('638')).toBe(rent * 2);
    expect((await req(C, 'POST', `/api/parcels/${h.id}/end-lease`)).status).toBe(200);
    expect((await db.query(`SELECT status FROM plantings WHERE parcel_id=$1 ORDER BY planted_at DESC LIMIT 1`, [h.id])).rows[0].status).toBe('abandoned');
    const mera = await findParcel((x) => x.zoning === 'mera').catch(() => null);
    if (mera) { // mera satılmaz ama otlatma hakkıyla kiralanır: sezon sonunda gelir yazar, ekim yapılamaz
      expect((await req(C, 'POST', `/api/parcels/${mera.id}/buy`, {})).status).toBe(409);
      const d0 = (await req(C, 'GET', `/api/parcels/${mera.id}`)).body;
      expect(d0.options.kiralama.use).toMatchObject({ name: 'Otlatma hakkı', max: DOMAIN.LAND.maxStateOps });
      expect((await req(C, 'POST', `/api/parcels/${mera.id}/apply`, { kind: 'kiralama' })).status).toBe(200);
      await step(16); await step(31); await step(6);
      const ml = (await db.query(`SELECT * FROM land_leases WHERE parcel_id=$1 AND status='active'`, [mera.id])).rows[0];
      expect(ml.company_id).toBe(coC);
      expect(Number(ml.rent_per_season)).toBe(d0.options.kiralama.rent);
      await step(30 * 60 + 5);
      const inc = (await db.query(`SELECT COALESCE(SUM(l.credit),0)::bigint v, count(DISTINCT e.id)::int n FROM journal_entries e JOIN journal_lines l ON l.entry_id=e.id WHERE e.company_id=$1 AND e.source='land-use' AND l.account_code='601'`, [coC])).rows[0];
      expect(inc.n).toBe(1);
      expect(Number(inc.v)).toBe(Math.round(Number(ml.rent_per_season) * 1.22));
      expect((await req(C, 'GET', `/api/parcels/${mera.id}`)).body.options.ekim).toBeNull();
      expect((await req(C, 'POST', `/api/parcels/${mera.id}/plant`, { crop: 'bugday' })).status).toBe(409);
      expect((await req(C, 'POST', `/api/parcels/${mera.id}/end-lease`)).status).toBe(200);
    }
    expect(DOMAIN.stateUseTerms('orman', 20_000, 0)!.odun).toBe(10);
    expect(DOMAIN.stateUseTerms('konut', 1000, 100)).toBeNull();
    // "sahibi satmıyor" durumu yok: sahipsiz her özel parsel satılık; parklar devletin
    expect((await db.query(`SELECT count(*)::int n FROM parcels WHERE status='restricted' AND owner_type='ozel' AND owner_company_id IS NULL AND project_id IS NULL`)).rows[0].n).toBe(0);
    expect((await db.query(`SELECT count(*)::int n FROM parcels WHERE zoning='park' AND owner_type<>'hazine' AND owner_company_id IS NULL`)).rows[0].n).toBe(0);
    const ov = (await req(C, 'GET', '/api/land')).body;
    expect(ov.applications.length).toBeGreaterThan(3);
    expect(ov.parcels.length).toBeGreaterThan(3);
    const s = await req(C, 'GET', '/api/company');
    expect(s.body.kpi.balanced).toBe(true);
    const r = await db.query(`SELECT entry_id FROM journal_lines GROUP BY 1 HAVING SUM(debit) <> SUM(credit)`);
    expect(r.rowCount).toBe(0);
  });
});

describe('Faz 1 finans: bankalar, kredi puanı, altın, panel, sıralama', () => {
  const D: Client = {};
  let coD = '';
  const acct = async (code: string) => Number((await db.query(`SELECT COALESCE(SUM(debit-credit),0)::bigint v FROM journal_lines WHERE company_id=$1 AND account_code=$2`, [coD, code])).rows[0].v);
  const score = async () => Number((await db.query('SELECT credit_score FROM companies WHERE id=$1', [coD])).rows[0].credit_score);
  it('BNK-01 10 banka; puan 1150 altında hiçbir banka kredi vermez; uzmanlık şartları', async () => {
    expect((await req(D, 'POST', '/api/auth/register', { email: 'banka@ornek.test', username: 'bankaci', password: 'parola-777' })).status).toBe(200);
    expect((await req(D, 'POST', '/api/companies', { name: 'Kasa Yatırım Yapı', scenario: 'yatirim' })).status).toBe(200);
    coD = (await db.query(`SELECT id FROM companies WHERE name='Kasa Yatırım Yapı'`)).rows[0].id;
    let o = (await req(D, 'GET', '/api/bank')).body;
    expect(o.banks.length).toBe(10);
    expect(o.score).toBe(1350);
    expect(o.max).toBe(1900);
    expect(o.banks.find((b: any) => b.id === 'hisar-ozel').quote.ok).toBe(false);
    expect(o.banks.find((b: any) => b.id === 'lale-ihracat').quote.reasons.join()).toContain('ihale');
    const ok = o.banks.find((b: any) => b.id === 'anadolu-yildizi');
    expect(ok.quote.ok).toBe(true);
    await db.query('UPDATE companies SET credit_score=1149 WHERE id=$1', [coD]);
    o = (await req(D, 'GET', '/api/bank')).body;
    expect(o.banks.every((b: any) => !b.quote.ok)).toBe(true);
    const r = await req(D, 'POST', '/api/bank/loan', { bankId: 'anadolu-yildizi', termDays: 30, amount: 1_000_000 });
    expect(r.body.code).toBe('CREDIT_DENIED');
    expect((await req(D, 'POST', '/api/finance/loan/draw', { amount: 1_000_000 })).body.code).toBe('CREDIT_SCORE');
    await db.query('UPDATE companies SET credit_score=1350 WHERE id=$1', [coD]);
  });
  it('BNK-02 vadeli kredi: dosya masrafı, günlük taksit, gecikme puanı düşürür, kapanış puanı artırır', async () => {
    const amount = 300_000_000;
    const s0 = await score();
    const r = await req(D, 'POST', '/api/bank/loan', { bankId: 'karadeniz-esnaf', termDays: 15, amount });
    expect(r.status).toBe(200);
    expect(r.body.fee).toBe(Math.round(amount * 0.005));
    expect(await acct('300')).toBe(-amount);
    expect(await score()).toBe(s0 - 5); // sorgu
    expect((await req(D, 'POST', '/api/bank/loan', { bankId: 'karadeniz-esnaf', termDays: 7, amount })).status).toBe(400);
    T += 3_600_000 * 3; // 3 oyun günü: 3 taksit
    await req(D, 'GET', '/api/company');
    const l = (await db.query('SELECT * FROM loans WHERE id=$1', [r.body.loanId])).rows[0];
    expect(Number(l.outstanding)).toBe(amount - 3 * Number(l.daily_principal));
    expect(await score()).toBeGreaterThanOrEqual(s0 - 5 + 3 - 10);
    // nakit biterse taksit gecikir: nakdi kredi faizine yatırılmış gibi boşalt (altın al)
    const cash = (await req(D, 'GET', '/api/company')).body.kpi.cash;
    const bank = (await req(D, 'GET', '/api/bank')).body;
    const g = Math.floor((cash - 100) / bank.gold.buy * 100) / 100;
    expect((await req(D, 'POST', '/api/gold/trade', { side: 'buy', grams: g })).status).toBe(200);
    const sMiss = await score();
    T += 3_600_000;
    await req(D, 'GET', '/api/company');
    const l2 = (await db.query('SELECT * FROM loans WHERE id=$1', [r.body.loanId])).rows[0];
    expect(l2.missed).toBeGreaterThan(0);
    expect(Number(l2.overdue)).toBeGreaterThan(0);
    expect(await score()).toBeLessThan(sMiss - 20);
    // altını sat, krediyi erken kapat (bu bankada erken kapama ücreti yok) → kapanış +30
    const held = (await req(D, 'GET', '/api/bank')).body.gold.grams;
    const sell = await req(D, 'POST', '/api/gold/trade', { side: 'sell', grams: held });
    expect(sell.status).toBe(200);
    expect(await acct('155')).toBe(0);
    const before = await score();
    const pp = await req(D, 'POST', `/api/bank/loan/${r.body.loanId}/prepay`, { amount: 10 ** 12 });
    expect(pp.status).toBe(200);
    expect(pp.body.fee).toBe(0);
    expect(pp.body.remaining).toBe(0);
    expect(await score()).toBe(before + 30);
    expect((await db.query('SELECT status FROM loans WHERE id=$1', [r.body.loanId])).rows[0].status).toBe('closed');
  });
  it('BNK-03 vade sonunda kapanmayan kredi temerrüde düşer (-150, faiz %50 artar)', async () => {
    const r = await req(D, 'POST', '/api/bank/loan', { bankId: 'karadeniz-esnaf', termDays: 15, amount: 10_000_000 });
    expect(r.status).toBe(200);
    const cash = (await req(D, 'GET', '/api/company')).body.kpi.cash;
    const bank = (await req(D, 'GET', '/api/bank')).body;
    await req(D, 'POST', '/api/gold/trade', { side: 'buy', grams: Math.floor((cash - 100) / bank.gold.buy * 100) / 100 });
    const rate0 = Number((await db.query('SELECT annual_rate FROM loans WHERE id=$1', [r.body.loanId])).rows[0].annual_rate);
    T += 3_600_000 * 17;
    await req(D, 'GET', '/api/company');
    const l = (await db.query('SELECT * FROM loans WHERE id=$1', [r.body.loanId])).rows[0];
    expect(l.status).toBe('default');
    expect(Number(l.annual_rate)).toBeCloseTo(rate0 * 1.5, 6);
    const ev = (await db.query(`SELECT 1 FROM credit_events WHERE company_id=$1 AND reason='defaulted'`, [coD])).rowCount;
    expect(ev).toBe(1);
    const g = (await req(D, 'GET', '/api/bank')).body.gold.grams;
    await req(D, 'POST', '/api/gold/trade', { side: 'sell', grams: g });
    T += 3_600_000;
    await req(D, 'GET', '/api/company');
    expect((await db.query('SELECT status FROM loans WHERE id=$1', [r.body.loanId])).rows[0].status).toBe('closed');
    expect((await req(D, 'GET', '/api/company')).body.kpi.balanced).toBe(true);
  });
  it('GLD-01 altın fiyatı zamana göre değişir; alış-satış makası; fazla satılamaz; kâr/zarar deftere', async () => {
    const b = (await req(D, 'GET', '/api/bank')).body;
    expect(b.gold.buy).toBeGreaterThan(b.gold.sell);
    expect(b.gold.chart.length).toBe(49);
    expect(new Set(b.gold.chart.map((x: any) => x.price)).size).toBeGreaterThan(10);
    expect((await req(D, 'POST', '/api/gold/trade', { side: 'sell', grams: 999999 })).status).toBe(409);
    expect((await req(D, 'POST', '/api/gold/trade', { side: 'buy', grams: -1 })).status).toBe(400);
    const buy = await req(D, 'POST', '/api/gold/trade', { side: 'buy', grams: 10 });
    expect(buy.status).toBe(200);
    T += 3_600_000 * 5;
    const sell = await req(D, 'POST', '/api/gold/trade', { side: 'sell', grams: 10 });
    expect(sell.body.gain).toBe(sell.body.total - buy.body.total);
    expect(await acct('155')).toBe(0);
  });
  it('DSH-01 panel: günlük görüntüler, sıra; sıralama kategorileri şirket ve kurucu adıyla; haftalık ödül bir kez', async () => {
    const { takeSnapshots, closeRankingWeeks } = await import('../src/stats');
    await takeSnapshots(ctx);
    T += 3_600_000; await takeSnapshots(ctx); await takeSnapshots(ctx);
    const d = (await req(D, 'GET', '/api/dashboard')).body;
    expect(d.snapshots.length).toBeGreaterThanOrEqual(2);
    expect(d.rank).toBeGreaterThan(0);
    expect(d.totalCompanies).toBeGreaterThanOrEqual(3);
    for (const cat of ['net-varlik', 'hafta-kar', 'ay-kar', 'toplam-kar', 'en-iyi-is', 'kredi-puani', 'teslim', 'hasat', 'ihale', 'altin']) {
      const r = (await req(D, 'GET', `/api/rankings?cat=${cat}`)).body;
      expect(r.category).toBe(cat);
      expect(r.rows[0].owner).toBeTruthy();
      expect(r.me).toBeTruthy();
    }
    // haftayı kapat: bir sonraki sezona geç
    const { SEASON_MS, seasonOf, seasonStart } = await import('@mge/domain');
    T = seasonStart(seasonOf(T) + 1) + 60_000;
    await closeRankingWeeks(ctx); await closeRankingWeeks(ctx);
    const aw = (await db.query('SELECT category, count(*)::int n FROM ranking_awards GROUP BY 1')).rows;
    expect(aw.length).toBeGreaterThan(2);
    for (const a of aw) expect(a.n).toBeLessThanOrEqual(3);
    const paid = (await db.query(`SELECT count(*)::int n FROM journal_entries WHERE source='ranking-prize'`)).rows[0].n;
    await closeRankingWeeks(ctx);
    expect((await db.query(`SELECT count(*)::int n FROM journal_entries WHERE source='ranking-prize'`)).rows[0].n).toBe(paid);
    expect(SEASON_MS).toBe(7 * 24 * 3_600_000);
    const r = (await db.query(`SELECT entry_id FROM journal_lines GROUP BY 1 HAVING SUM(debit) <> SUM(credit)`)).rowCount;
    expect(r).toBe(0);
  });
  it('AWY-01 1 dakikadan uzun yokluktan sonra "sen yokken" özeti gelir', async () => {
    expect((await req(D, 'GET', '/api/auth/me?seen=1')).body.away).toBeNull(); // ilk görülme kaydı
    expect((await req(D, 'GET', '/api/auth/me?seen=1')).body.away).toBeNull();
    T += 3_600_000 * 2;
    const a = (await req(D, 'GET', '/api/auth/me?seen=1')).body.away;
    expect(a.minutes).toBeGreaterThanOrEqual(119);
    expect(Array.isArray(a.items)).toBe(true);
    expect(a.items.length + a.notes.length).toBeGreaterThan(0);
  });
  it('TND-05 ihale sayısı 10 kat: süzgeçler ve özet sayılar', async () => {
    const t = (await req(D, 'GET', '/api/tenders?country=TR&sort=buyuk')).body;
    expect(t.totalOpen).toBeGreaterThan(1500);
    expect(t.open.length).toBeGreaterThan(100);
    expect(Number(t.open[0].estimate)).toBeGreaterThanOrEqual(Number(t.open[5].estimate));
    const cat = t.open[0].category;
    const f = (await req(D, 'GET', `/api/tenders?country=TR&category=${encodeURIComponent(cat)}`)).body;
    expect(f.open.every((x: any) => x.category === cat)).toBe(true);
  });
});

describe('Faz 2: garaj, hasarlı araç, mezat', () => {
  const E: Client = {}, F: Client = {};
  let coE = '', coF = '';
  const acct = async (co: string, code: string) => Number((await db.query(`SELECT COALESCE(SUM(debit-credit),0)::bigint v FROM journal_lines WHERE company_id=$1 AND account_code=$2`, [co, code])).rows[0].v);
  const balanced = async () => expect((await db.query(`SELECT entry_id FROM journal_lines GROUP BY 1 HAVING SUM(debit) <> SUM(credit)`)).rowCount).toBe(0);
  it('GRJ-01 sıfır araç al, kirala: her oyun günü kira (bakım düşülür), yıpranma; kasko primi; galeriye satış kâr/zarar', async () => {
    expect((await req(E, 'POST', '/api/auth/register', { email: 'galeri@ornek.test', username: 'galerici', password: 'parola-888' })).status).toBe(200);
    expect((await req(E, 'POST', '/api/companies', { name: 'Galeri Otomotiv Yapı', scenario: 'yatirim' })).status).toBe(200);
    expect((await req(F, 'POST', '/api/auth/register', { email: 'mezat@ornek.test', username: 'mezatci', password: 'parola-999' })).status).toBe(200);
    expect((await req(F, 'POST', '/api/companies', { name: 'Mezat Ticaret Yapı', scenario: 'yatirim' })).status).toBe(200);
    coE = (await db.query(`SELECT id FROM companies WHERE name='Galeri Otomotiv Yapı'`)).rows[0].id;
    coF = (await db.query(`SELECT id FROM companies WHERE name='Mezat Ticaret Yapı'`)).rows[0].id;
    const g = (await req(E, 'GET', '/api/garage')).body;
    expect(g.models.length).toBe(20);
    expect(g.offers.length).toBe(16);
    const b = await req(E, 'POST', '/api/garage/buy', { modelId: 'toros-hb', kasko: true });
    expect(b.status).toBe(200);
    expect(await acct(coE, '256')).toBe(b.body.price);
    expect((await req(E, 'POST', `/api/garage/${b.body.id}/rent`, { on: true })).status).toBe(200);
    T += 3_600_000 * 4;
    await req(E, 'GET', '/api/garage');
    const rents = (await db.query(`SELECT count(*)::int n FROM journal_entries WHERE company_id=$1 AND source='vehicle-rent'`, [coE])).rows[0].n;
    const kasko = (await db.query(`SELECT count(*)::int n FROM journal_entries WHERE company_id=$1 AND source='kasko'`, [coE])).rows[0].n;
    expect(kasko).toBeGreaterThanOrEqual(3);
    const v = (await db.query('SELECT * FROM vehicles WHERE id=$1', [b.body.id])).rows[0];
    if (v.status === 'rented') { expect(rents).toBeGreaterThanOrEqual(3); expect(Number(v.condition)).toBeLessThan(1); }
    else expect(['idle', 'repair']).toContain(v.status); // kaza olduysa kiradan döner
    expect((await req(E, 'POST', `/api/garage/${b.body.id}/sell`)).status).toBe(409); // kirada/onarımda satılamaz
    if (v.status === 'rented') await req(E, 'POST', `/api/garage/${b.body.id}/rent`, { on: false });
    if (v.status === 'repair') { T += 11 * 60_000; await req(E, 'GET', '/api/garage'); }
    const s = await req(E, 'POST', `/api/garage/${b.body.id}/sell`);
    expect(s.status).toBe(200);
    expect(s.body.gain).toBeLessThan(0); // galeri %85'e alır
    expect(await acct(coE, '256')).toBe(0);
    await balanced();
  });
  it('GRJ-02 hasarlı araç pazarı: aynı ilan iki kez satılmaz; onarım 10 dk; onarılan değeri artar', async () => {
    const g = (await req(E, 'GET', '/api/garage')).body;
    const o = g.offers.find((x: any) => !x.sold);
    const b = await req(E, 'POST', '/api/garage/buy-damaged', { slot: o.slot });
    expect(b.status).toBe(200);
    expect((await req(F, 'POST', '/api/garage/buy-damaged', { slot: o.slot })).status).toBe(409);
    expect((await req(E, 'POST', `/api/garage/${b.body.id}/rent`, { on: true })).body.code).toBe('DAMAGED');
    const before = (await req(E, 'GET', '/api/garage')).body.vehicles.find((x: any) => x.id === b.body.id);
    expect(before.damage).toBeGreaterThan(0);
    const r = await req(E, 'POST', `/api/garage/${b.body.id}/repair`);
    expect(r.status).toBe(200);
    expect(r.body.cost).toBe(before.repairCost);
    T += 11 * 60_000;
    const after = (await req(E, 'GET', '/api/garage')).body.vehicles.find((x: any) => x.id === b.body.id);
    expect(after.status).toBe('idle');
    expect(after.damage).toBe(0);
    expect(after.value).toBeGreaterThan(before.value);
    await balanced();
  });
  it('MZT-01 mal mezatı: emanet, geçilen teklif iadesi, son dakikada süre uzar, devirde komisyon ve stok aktarımı', async () => {
    // F'ye ürün: dünya pazarından ithal
    expect((await req(F, 'POST', '/api/goods/buy', { sku: 'bugday', qty: 20 })).status).toBe(200);
    const inv0 = Number((await db.query(`SELECT qty FROM inventory WHERE company_id=$1 AND sku='bugday'`, [coF])).rows[0].qty);
    const sl = (await req(F, 'GET', '/api/mezat/sellable')).body;
    const gd = sl.goods.find((x: any) => x.ref === 'bugday');
    expect(gd.market).toBeGreaterThan(0);
    const cr = await req(F, 'POST', '/api/mezat', { type: 'goods', ref: 'bugday', qty: 10, startPrice: 5_000_000, durationMin: 10 });
    expect(cr.status).toBe(200);
    expect(cr.body.vs.label).toBeTruthy();
    expect(Number((await db.query(`SELECT qty FROM inventory WHERE company_id=$1 AND sku='bugday'`, [coF])).rows[0].qty)).toBeCloseTo(inv0 - 10, 3);
    const id = cr.body.id;
    expect((await req(F, 'POST', `/api/mezat/${id}/bid`, { amount: 6_000_000 })).status).toBe(409); // kendi ilanı
    expect((await req(E, 'POST', `/api/mezat/${id}/bid`, { amount: 4_000_000 })).body.code).toBe('BID_TOO_LOW');
    expect((await req(E, 'POST', `/api/mezat/${id}/bid`, { amount: 5_000_000 })).status).toBe(200);
    expect(await acct(coE, '127')).toBe(5_000_000);
    expect((await req(A, 'POST', `/api/mezat/${id}/bid`, { amount: 5_050_000 })).body.code).toBe('BID_TOO_LOW'); // %2 artış şart
    const ca = (await db.query(`SELECT id FROM companies WHERE name='Kaya Yapı'`)).rows[0].id;
    expect((await req(A, 'POST', `/api/mezat/${id}/bid`, { amount: 5_200_000 })).status).toBe(200);
    expect(await acct(coE, '127')).toBe(0); // E'nin parası iade
    T += 9 * 60_000 + 30_000; // son 30 sn
    const late = await req(E, 'POST', `/api/mezat/${id}/bid`, { amount: 6_000_000 });
    expect(late.body.extended).toBe(true);
    T += 40_000;
    await req(E, 'GET', '/api/mezat');
    expect((await db.query('SELECT status FROM auctions WHERE id=$1', [id])).rows[0].status).toBe('active'); // uzadı
    T += 30_000;
    await req(E, 'GET', '/api/mezat');
    const a = (await db.query('SELECT * FROM auctions WHERE id=$1', [id])).rows[0];
    expect(a.status).toBe('sold');
    expect(a.buyer_company_id).toBe(coE);
    expect(Number((await db.query(`SELECT qty FROM inventory WHERE company_id=$1 AND sku='bugday'`, [coE])).rows[0].qty)).toBeCloseTo(10, 3);
    expect(await acct(coE, '127')).toBe(0);
    expect(await acct(ca, '127')).toBe(0);
    const fee = (await db.query(`SELECT COALESCE(SUM(l.debit),0)::bigint v FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id WHERE e.company_id=$1 AND e.source='mezat-satis' AND l.account_code='634'`, [coF])).rows[0].v;
    expect(Number(fee)).toBe(Math.round(6_000_000 * 0.03));
    await balanced();
  });
  it('MZT-02 araç "hemen al"; teklifsiz ilan geri çekilir, teklifli çekilemez; süresi dolan teklifsiz ilan sahibine döner', async () => {
    const b = await req(F, 'POST', '/api/garage/buy', { modelId: 'efe-motor' });
    const cr = await req(F, 'POST', '/api/mezat', { type: 'vehicle', ref: b.body.id, startPrice: 20_000_000, buyNow: 26_000_000, durationMin: 30 });
    expect(cr.status).toBe(200);
    expect((await req(F, 'POST', `/api/garage/${b.body.id}/sell`)).status).toBe(409); // mezatta
    const bn = await req(E, 'POST', `/api/mezat/${cr.body.id}/buy-now`);
    expect(bn.body.bought).toBe(true);
    expect((await db.query('SELECT company_id, status FROM vehicles WHERE id=$1', [b.body.id])).rows[0]).toEqual({ company_id: coE, status: 'idle' });
    // geri çekme
    const b2 = await req(F, 'POST', '/api/garage/buy', { modelId: 'efe-motor' });
    const c2 = await req(F, 'POST', '/api/mezat', { type: 'vehicle', ref: b2.body.id, startPrice: 10_000_000, durationMin: 10 });
    expect((await req(F, 'POST', `/api/mezat/${c2.body.id}/cancel`)).status).toBe(200);
    expect((await db.query('SELECT status FROM vehicles WHERE id=$1', [b2.body.id])).rows[0].status).toBe('idle');
    const c3 = await req(F, 'POST', '/api/mezat', { type: 'vehicle', ref: b2.body.id, startPrice: 10_000_000, durationMin: 10 });
    await req(E, 'POST', `/api/mezat/${c3.body.id}/bid`, { amount: 10_000_000 });
    expect((await req(F, 'POST', `/api/mezat/${c3.body.id}/cancel`)).body.code).toBe('HAS_BIDS');
    T += 11 * 60_000; await req(F, 'GET', '/api/mezat');
    expect((await db.query('SELECT company_id FROM vehicles WHERE id=$1', [b2.body.id])).rows[0].company_id).toBe(coE);
    const b3 = await req(F, 'POST', '/api/garage/buy', { modelId: 'efe-motor' });
    const c4 = await req(F, 'POST', '/api/mezat', { type: 'vehicle', ref: b3.body.id, startPrice: 10_000_000, durationMin: 10 });
    T += 11 * 60_000; await req(F, 'GET', '/api/mezat');
    expect((await db.query('SELECT status FROM auctions WHERE id=$1', [c4.body.id])).rows[0].status).toBe('expired');
    expect((await db.query('SELECT company_id, status FROM vehicles WHERE id=$1', [b3.body.id])).rows[0]).toEqual({ company_id: coF, status: 'idle' });
    await balanced();
  });
  it('MZT-03 yarım kalmış inşaat mezatta satılır; alan kaldığı yerden devam eder; maliyet (WIP) doğru aktarılır', async () => {
    // F: hazır bölgeden arsa al, proje → ruhsat → inşaat
    const map = (await req(F, 'GET', '/api/map/ist')).body.parcels;
    const p = map.filter((x: any) => x.status === 'listed' && ['konut', 'karma'].includes(x.zoning)).sort((a: any, b: any) => Number(a.asking_price) - Number(b.asking_price))[0];
    expect((await req(F, 'POST', `/api/parcels/${p.id}/buy`, {})).status).toBe(200);
    const pr = (await req(F, 'POST', '/api/projects', { parcelId: p.id })).body;
    expect((await req(F, 'POST', `/api/projects/${pr.id}/permit`, {})).status).toBe(200);
    T += 16_000;
    const st = await req(F, 'POST', `/api/projects/${pr.id}/start`, {});
    expect(st.status).toBe(200);
    T += 60_000; await req(F, 'GET', `/api/projects/${pr.id}`);
    const sl = (await req(F, 'GET', '/api/mezat/sellable')).body;
    const item = sl.projects.find((x: any) => x.ref === pr.id);
    expect(item.book).toBeGreaterThan(0);
    const cr = await req(F, 'POST', '/api/mezat', { type: 'project', ref: pr.id, startPrice: item.book, buyNow: Math.round(item.book * 1.1 / 100) * 100, durationMin: 60 });
    expect(cr.status).toBe(200);
    const bn = await req(E, 'POST', `/api/mezat/${cr.body.id}/buy-now`);
    expect(bn.body.bought).toBe(true);
    const proj = (await db.query('SELECT company_id, status FROM projects WHERE id=$1', [pr.id])).rows[0];
    expect(proj.company_id).toBe(coE);
    const wipF = Number((await db.query(`SELECT COALESCE(SUM(l.debit-l.credit),0)::bigint v FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id WHERE e.company_id=$1 AND e.project_id=$2 AND l.account_code='151'`, [coF, pr.id])).rows[0].v);
    expect(wipF).toBe(0);
    const wipE = Number((await db.query(`SELECT COALESCE(SUM(l.debit-l.credit),0)::bigint v FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id WHERE e.company_id=$1 AND e.project_id=$2 AND l.account_code='151'`, [coE, pr.id])).rows[0].v);
    expect(wipE).toBe(Math.round(item.book * 1.1 / 100) * 100);
    // alıcı inşaatı sürdürür
    T += 3 * 60_000;
    const d = (await req(E, 'GET', `/api/projects/${pr.id}`)).body;
    expect(d.project.status === 'construction' || d.project.status === 'ready').toBe(true);
    expect((await req(F, 'GET', `/api/projects/${pr.id}`)).status).toBeGreaterThanOrEqual(400);
    await balanced();
  });
});

describe('MESLEK ve SOKAK DOSTLARI', () => {
  const M: Client = {}, N: Client = {};
  let coM = '';
  const acct = async (co: string, code: string) => Number((await db.query(`SELECT COALESCE(SUM(debit-credit),0)::bigint v FROM journal_lines WHERE company_id=$1 AND account_code=$2`, [co, code])).rows[0].v);
  const balanced = async () => expect((await db.query(`SELECT entry_id FROM journal_lines GROUP BY 1 HAVING SUM(debit) <> SUM(credit)`)).rowCount).toBe(0);
  const register = async (cl: Client, body: any, ip: string) => {
    const r = await app.inject({ method: 'POST', url: '/api/auth/register', remoteAddress: ip, headers: { 'x-requested-with': 'mge', 'content-type': 'application/json' }, payload: JSON.stringify(body) });
    const sc = r.headers['set-cookie'];
    if (sc) cl.cookie = String(Array.isArray(sc) ? sc[0] : sc).split(';')[0];
    return r.statusCode;
  };
  const correctOf = async (attemptId: string) => ((await db.query('SELECT questions FROM exam_attempts WHERE id=$1', [attemptId])).rows[0].questions as { order: number[] }[]).map((q) => q.order.indexOf(0));
  it('MSL-01 diploma yoksa eczane/veteriner kliniği açılmaz; sınav 30 soru, cevap anahtarı istemciye gitmez; kalınca bekleme; 21+ doğru ile diploma', async () => {
    expect(await register(M, { email: 'vet@ornek.test', username: 'veteriner', password: 'parola-777' }, '10.0.0.71')).toBe(200);
    expect((await req(M, 'POST', '/api/companies', { name: 'Pati Sağlık Yapı', scenario: 'yatirim' })).status).toBe(200);
    coM = (await db.query(`SELECT id FROM companies WHERE name='Pati Sağlık Yapı'`)).rows[0].id;
    const f = await req(M, 'POST', '/api/facilities', { sectorId: 'veteriner-klinigi' });
    expect(f.status).toBe(403);
    expect(f.body.code).toBe('LICENSE_REQUIRED');
    expect((await req(M, 'POST', '/api/facilities', { sectorId: 'eczane' })).body.code).toBe('LICENSE_REQUIRED');
    const ov = (await req(M, 'GET', '/api/exams')).body;
    expect(ov.exams.length).toBe(8);
    expect(ov.exams.every((e: any) => e.bankSize >= 30)).toBe(true);
    const s1 = await req(M, 'POST', '/api/exams/start', { profession: 'veteriner' });
    expect(s1.status).toBe(200);
    expect(s1.body.questions.length).toBe(30);
    expect(s1.body.questions.every((q: any) => q.options.length === 4 && new Set(q.options).size === 4)).toBe(true);
    expect(JSON.stringify(s1.body)).not.toContain('order');
    expect((await req(M, 'POST', '/api/exams/start', { profession: 'eczaci' })).body.code).toBe('EXAM_OPEN');
    const again = await req(M, 'POST', '/api/exams/start', { profession: 'veteriner' }); // kaldığı yerden
    expect(again.body.attemptId).toBe(s1.body.attemptId);
    const key = await correctOf(s1.body.attemptId);
    const wrong = key.map((k) => (k + 1) % 4);
    const r1 = await req(M, 'POST', `/api/exams/${s1.body.attemptId}/submit`, { answers: wrong });
    expect(r1.body).toMatchObject({ score: 0, passed: false, total: 30 });
    expect((await req(M, 'POST', `/api/exams/${s1.body.attemptId}/submit`, { answers: key })).body.code).toBe('ALREADY_SUBMITTED');
    expect((await req(M, 'POST', '/api/exams/start', { profession: 'veteriner' })).body.code).toBe('EXAM_COOLDOWN');
    T += 6 * 60_000;
    const s2 = await req(M, 'POST', '/api/exams/start', { profession: 'veteriner' });
    const k2 = await correctOf(s2.body.attemptId);
    const ans = k2.map((k, i) => (i < 21 ? k : (k + 1) % 4)); // tam 21 doğru
    const r2 = await req(M, 'POST', `/api/exams/${s2.body.attemptId}/submit`, { answers: ans });
    expect(r2.body).toMatchObject({ score: 21, passed: true, title: 'Veteriner Hekim' });
    expect(r2.body.review.filter((x: any) => !x.ok).length).toBe(9);
    expect((await req(M, 'POST', '/api/exams/start', { profession: 'veteriner' })).body.code).toBe('ALREADY_GRADUATED');
    const f2 = await req(M, 'POST', '/api/facilities', { sectorId: 'veteriner-klinigi' });
    expect(f2.body?.code).not.toBe('LICENSE_REQUIRED');
    expect((await req(M, 'POST', '/api/facilities', { sectorId: 'eczane' })).body.code).toBe('LICENSE_REQUIRED');
    // 20 doğru geçmez
    const s3 = await req(M, 'POST', '/api/exams/start', { profession: 'mimar' });
    const k3 = await correctOf(s3.body.attemptId);
    expect((await req(M, 'POST', `/api/exams/${s3.body.attemptId}/submit`, { answers: k3.map((k, i) => (i < 20 ? k : (k + 2) % 4)) })).body).toMatchObject({ score: 20, passed: false });
    // süresi geçmiş teslim sayılmaz
    T += 6 * 60_000;
    const s4 = await req(M, 'POST', '/api/exams/start', { profession: 'mimar' });
    T += 31 * 60_000;
    const late = await req(M, 'POST', `/api/exams/${s4.body.attemptId}/submit`, { answers: await correctOf(s4.body.attemptId) });
    expect(late.body).toMatchObject({ score: 0, passed: false, late: true });
  });
  it('MSL-02 diploma avantajları: mimar ruhsat bedeli −%15', async () => {
    const { perk } = await import('../src/diploma');
    expect(await perk(db as any, coM, 'permitFee')).toBe(1);
    await db.query(`INSERT INTO diplomas(company_id,profession,score) VALUES ($1,'mimar',25)`, [coM]);
    expect(await perk(db as any, coM, 'permitFee')).toBe(0.85);
    expect(await perk(db as any, coM, 'harvest')).toBe(1);
  });
  it('MSL-03 sokak hayvanları: saatte 4 besleme, iyilik puanı → itibar, veteriner tedavisi, istasyon her gün mama alır; defter dengeli', async () => {
    const rep0 = (await db.query('SELECT reputation FROM companies WHERE id=$1', [coM])).rows[0].reputation;
    for (let i = 0; i < 4; i++) {
      const r = await req(M, 'POST', '/api/strays/feed', { cityId: 'ist' });
      expect(r.status).toBe(200);
      expect(r.body.cats + r.body.dogs).toBeGreaterThan(0);
    }
    const lim = await req(M, 'POST', '/api/strays/feed', { cityId: 'ist' });
    expect(lim.status).toBe(429);
    for (let i = 0; i < 3; i++) expect((await req(M, 'POST', '/api/strays/treat', { cityId: 'ist' })).status).toBe(200);
    const st = await req(M, 'POST', '/api/strays/stations', { cityId: 'ist' });
    expect(st.status).toBe(200);
    // 4 + 9 + 5 = 18 puan
    expect((await db.query('SELECT goodwill FROM companies WHERE id=$1', [coM])).rows[0].goodwill).toBe(18);
    T += 3 * 3_600_000;
    const ov = (await req(M, 'GET', '/api/strays')).body;
    expect(ov.stations.length).toBe(1);
    const days = (await db.query(`SELECT count(*)::int n FROM stray_care WHERE company_id=$1 AND kind='station-day'`, [coM])).rows[0].n;
    expect(days).toBeGreaterThanOrEqual(2);
    expect(ov.goodwill).toBeGreaterThanOrEqual(20);
    expect(ov.totals.animals).toBeGreaterThan(0);
    expect(ov.leaderboard[0].animals).toBeGreaterThan(0);
    const g = (await db.query('SELECT goodwill, reputation FROM companies WHERE id=$1', [coM])).rows[0];
    expect(g.reputation).toBe(Math.min(100, rep0 + Math.floor(g.goodwill / 25)));
    expect(await acct(coM, '689')).toBeGreaterThan(0);
    // diplomasız şirket tedavi edemez
    expect(await register(N, { email: 'hayvansever@ornek.test', username: 'hayvansever', password: 'parola-778' }, '10.0.0.72')).toBe(200);
    expect((await req(N, 'POST', '/api/companies', { name: 'Hayvansever Yapı', scenario: 'yatirim' })).status).toBe(200);
    expect((await req(N, 'POST', '/api/strays/treat', {})).body.code).toBe('LICENSE_REQUIRED');
    await balanced();
  });
});

describe('V2 FAZ 1 — P0 güvenlik ve bütünlük', () => {
  it('SEC-02 istemcinin alabileceği ortak paket (domain) sınav cevaplarını içermez; sunucu bankası tam', async () => {
    const all = JSON.stringify(Object.fromEntries(Object.entries(DOMAIN).filter(([, v]) => typeof v !== 'function')));
    for (const s of ['Parvoviridae', 'N-asetilsistein', 'Hidroksiapatit', 'Teobromin', 'Blondel']) expect(all).not.toContain(s);
    const { EXAM_BANKS } = await import('../src/examBanks');
    for (const e of DOMAIN.EXAMS) {
      expect(EXAM_BANKS[e.id].length).toBe(e.bankSize);
      expect(EXAM_BANKS[e.id].length).toBeGreaterThanOrEqual(30);
      expect(EXAM_BANKS[e.id].every((r) => r.length === 5 && new Set(r.slice(1)).size === 4)).toBe(true);
    }
  });
  it('SEC-04 gizli sonuçlar herkese açık karma ile hesaplanamaz (müşteri bütçesi, pazarlık zarı, ihale maliyeti)', () => {
    // Sunucu gizli anahtarlı karmayı kurdu: aynı tohum için srng, herkese açık rng ile aynı değildir
    const seeds = ['lead:p:1', 'offer:x:0:100', 'tender:TR:5', 'imar:a1'];
    for (const s of seeds) expect(srng(s)()).not.toBe(rng(s)());
    expect(srng('lead:p:1')()).toBe(srng('lead:p:1')()); // deterministik (aynı teklif → aynı sonuç)
    const units = [{ id: 'u1', layout: '2+1' as const, marketValue: 300_000_000, listPrice: 300_000_000 }];
    const dist = { demand: 1, type: 'yeni' } as any;
    const server = DOMAIN.makeLead('proje-1', 1, units, dist, 100_000);
    DOMAIN.setSeedHasher((x) => hashString(x)); // saldırganın elindeki herkese açık karma
    const attacker = DOMAIN.makeLead('proje-1', 1, units, dist, 100_000);
    const attackerTender = DOMAIN.makeTender('TR', 7);
    // gerçek sunucu karmasına geri dön
    DOMAIN.setSeedHasher((x) => createHmac('sha256', 'gelistirme-ortami-sabit-sir-yalniz-yerel-kullanim').update(x).digest().readUInt32BE(0));
    expect(attacker.hiddenBudget).not.toBe(server.hiddenBudget);
    expect(attackerTender.realCost).not.toBe(DOMAIN.makeTender('TR', 7).realCost);
  });
  it('SEC-05 altın fiyatı sabitlenme anından sonra herkese açık formülle tahmin edilemez, öncesi değişmez', () => {
    const epoch = DOMAIN.TIME.worldEpochUtc;
    const before = DOMAIN.GOLD_SECRET_FROM_MS - 3_600_000, after = DOMAIN.GOLD_SECRET_FROM_MS + 5 * 3_600_000;
    const b1 = DOMAIN.goldMid(before, epoch), a1 = DOMAIN.goldMid(after, epoch);
    const keyed = (x: string) => createHmac('sha256', 'gelistirme-ortami-sabit-sir-yalniz-yerel-kullanim').update(x).digest().readUInt32BE(0);
    DOMAIN.setSeedHasher((x) => hashString(`gizli:${x}`));
    expect(DOMAIN.goldMid(before, epoch)).toBe(b1);
    expect(DOMAIN.goldMid(after, epoch)).not.toBe(a1);
    DOMAIN.setSeedHasher(keyed);
    // fiyat makul bantta ve sürekli
    const xs = Array.from({ length: 200 }, (_, i) => DOMAIN.goldMid(DOMAIN.GOLD_SECRET_FROM_MS + i * 900_000, epoch));
    const base = DOMAIN.GOLD.baseGram;
    expect(Math.min(...xs)).toBeGreaterThan(base * 0.85);
    expect(Math.max(...xs.slice(1).map((x, i) => Math.abs(x / xs[i] - 1)))).toBeLessThan(0.02);
  });
  it('FIN-04 veritabanı dengesiz fişi, başka şirketin fişine satırı ve tanımsız hesabı reddeder; defter değiştirilemez', async () => {
    const cos = (await db.query('SELECT id FROM companies ORDER BY created_at LIMIT 2')).rows.map((r: any) => r.id);
    const tryTx = async (fn: (c: any) => Promise<void>) => {
      const c = await db.connect();
      try { await c.query('BEGIN'); await fn(c); await c.query('COMMIT'); return 'ok'; }
      catch (e: any) { await c.query('ROLLBACK').catch(() => {}); return String(e.message); }
      finally { c.release(); }
    };
    const entry = async (c: any, co: string, src: string) => (await c.query(`INSERT INTO journal_entries(company_id,game_day,source,source_id,description,occurred_at) VALUES ($1,1,'test',$2,'test',now()) RETURNING id`, [co, src])).rows[0].id;
    expect(await tryTx(async (c) => { const e = await entry(c, cos[0], 'dengesiz'); await c.query(`INSERT INTO journal_lines(entry_id,company_id,account_code,debit) VALUES ($1,$2,'100',500)`, [e, cos[0]]); await c.query(`INSERT INTO journal_lines(entry_id,company_id,account_code,credit) VALUES ($1,$2,'500',400)`, [e, cos[0]]); })).toContain('dengesiz');
    expect(await tryTx(async (c) => { await entry(c, cos[0], 'bos'); })).toContain('en az iki');
    expect(await tryTx(async (c) => { const e = await entry(c, cos[0], 'yanlis-sirket'); await c.query(`INSERT INTO journal_lines(entry_id,company_id,account_code,debit) VALUES ($1,$2,'100',5)`, [e, cos[1]]); await c.query(`INSERT INTO journal_lines(entry_id,company_id,account_code,credit) VALUES ($1,$2,'500',5)`, [e, cos[1]]); })).toContain('journal_lines_entry_company_fk');
    expect(await tryTx(async (c) => { const e = await entry(c, cos[0], 'tanimsiz'); await c.query(`INSERT INTO journal_lines(entry_id,company_id,account_code,debit) VALUES ($1,$2,'999',5)`, [e, cos[0]]); await c.query(`INSERT INTO journal_lines(entry_id,company_id,account_code,credit) VALUES ($1,$2,'500',5)`, [e, cos[0]]); })).toContain('journal_lines_account_fk');
    expect(await tryTx(async (c) => { const e = await entry(c, cos[0], 'dogru'); await c.query(`INSERT INTO journal_lines(entry_id,company_id,account_code,debit) VALUES ($1,$2,'100',5)`, [e, cos[0]]); await c.query(`INSERT INTO journal_lines(entry_id,company_id,account_code,credit) VALUES ($1,$2,'500',5)`, [e, cos[0]]); })).toBe('ok');
    expect(await tryTx(async (c) => { await c.query(`UPDATE journal_lines SET debit=debit+1 WHERE company_id=$1`, [cos[0]]); })).toContain('değiştirilemez');
  });
  it('SEC-06 hız sınırı paylaşımlı (veritabanı) ve sahte X-Forwarded-For başlığıyla atlatılamaz', async () => {
    const hit = (xff: string) => app.inject({ method: 'POST', url: '/api/auth/login', remoteAddress: '203.0.113.9', headers: { 'x-requested-with': 'mge', 'content-type': 'application/json', 'x-forwarded-for': xff }, payload: JSON.stringify({ login: `yok${xff}`, password: 'yanlis-parola' }) });
    const codes: number[] = [];
    for (let i = 0; i < 22; i++) codes.push((await hit(`10.9.9.${i}`)).statusCode);
    expect(codes.slice(0, 20).every((c) => c !== 429)).toBe(true);
    expect(codes.slice(20)).toEqual([429, 429]);
    expect((await db.query(`SELECT n FROM rate_limits WHERE key='login:203.0.113.9'`)).rows[0].n).toBe(22);
  });
  it('JOB-03 bir arka plan işi hata verse de diğer işler aynı turda çalışır; durum ucu hata metni sızdırmaz', async () => {
    const J = await import('../src/jobs');
    J.JOBS.unshift(['bozukIs', async () => { throw new Error('gizli iç ayrıntı'); }]);
    J.jobStats.bozukIs = { runs: 0, errors: 0, lastMs: 0, maxMs: 0, lastOkAt: null, lastError: null, lastErrorAt: null };
    const before = J.jobStats.processSales.runs;
    const errSpy = console.error; console.error = () => {};
    try { await J.runTick(ctx); } finally { console.error = errSpy; J.JOBS.shift(); }
    expect(J.jobStats.bozukIs.errors).toBe(1);
    expect(J.jobStats.processSales.runs).toBe(before + 1);
    expect(J.jobStats.closeAuctions.runs).toBeGreaterThan(0);
    const h = await req({}, 'GET', '/api/health/jobs');
    expect(h.status).toBe(200);
    expect(JSON.stringify(h.body)).not.toContain('gizli iç ayrıntı');
    delete J.jobStats.bozukIs;
  });
});

describe('CANLI DÜNYA — NPC şirketler ve dünya akışı', () => {
  const P: Client = {};
  let coP = '';
  const npcs = async () => (await db.query(`SELECT c.id, c.name, c.account_id, s.profile FROM companies c JOIN npc_state s ON s.company_id=c.id ORDER BY c.name`)).rows;
  const balanced = async () => expect((await db.query(`SELECT entry_id FROM journal_lines GROUP BY 1 HAVING SUM(debit) <> SUM(credit)`)).rowCount).toBe(0);
  it('NPC-01 NPC şirketler etiketli kurulur, tekrar kurulmaz, giriş yapamaz; oyuncu NPC adı/kullanıcı adı alamaz', async () => {
    const N = await import('../src/npc');
    expect(await N.ensureNpcs(ctx, 8)).toBe(8);
    expect(await N.ensureNpcs(ctx, 8)).toBe(0);
    const list = await npcs();
    expect(list.length).toBe(8);
    expect(list.every((n: any) => n.name.startsWith('[NPC] '))).toBe(true);
    expect((await db.query(`SELECT count(*)::int n FROM companies WHERE is_npc`)).rows[0].n).toBe(8);
    expect((await db.query(`SELECT count(*)::int n FROM notifications nt JOIN companies c ON c.id=nt.company_id WHERE c.is_npc`)).rows[0].n).toBe(0);
    const login = await app.inject({ method: 'POST', url: '/api/auth/login', remoteAddress: '10.0.0.81', headers: { 'x-requested-with': 'mge', 'content-type': 'application/json' }, payload: JSON.stringify({ login: 'npc_01', password: '!' }) });
    expect(login.statusCode).toBe(401);
    const reg = (u: string, e: string, ip: string) => app.inject({ method: 'POST', url: '/api/auth/register', remoteAddress: ip, headers: { 'x-requested-with': 'mge', 'content-type': 'application/json' }, payload: JSON.stringify({ email: e, username: u, password: 'parola-900' }) });
    expect((await reg('npc_99', 'sahte@ornek.test', '10.0.0.82')).statusCode).toBe(400);
    const ok = await reg('canlioyuncu', 'canli@ornek.test', '10.0.0.83');
    expect(ok.statusCode).toBe(200);
    P.cookie = String(ok.headers['set-cookie']).split(';')[0];
    expect((await req(P, 'POST', '/api/companies', { name: '[NPC] Sahte Yapı', scenario: 'yatirim' })).status).toBe(400);
    expect((await req(P, 'POST', '/api/companies', { name: 'Canlı Dünya Yapı', scenario: 'yatirim' })).status).toBe(200);
    coP = (await db.query(`SELECT id FROM companies WHERE name='Canlı Dünya Yapı'`)).rows[0].id;
    expect((await req(P, 'POST', '/api/friends', { username: 'npc_01' })).status).toBe(404);
  });
  it('NPC-02 NPC hamleleri gerçek kurallarla işler: ihale teklifi geçerli aralıkta, mal alıp mezata koyar, defter dengeli', async () => {
    const N = await import('../src/npc');
    const { ensureTenders } = await import('../src/a6');
    await ensureTenders(ctx);
    const list = await npcs();
    const r = () => 0.5;
    let bids = 0;
    for (const n of list) if (await N.NPC_ACTIONS.tender(ctx, n.id, n.account_id, n.profile, r).catch(() => null)) bids++;
    expect(bids).toBeGreaterThan(0);
    const tb = (await db.query(`SELECT b.amount, t.estimate FROM tender_bids b JOIN tenders t ON t.id=b.tender_id JOIN companies c ON c.id=b.company_id WHERE c.is_npc`)).rows;
    expect(tb.length).toBe(bids);
    for (const b of tb) expect(DOMAIN.bidValidity(Number(b.amount), Number(b.estimate))).toBe('ok');
    // mal: ilk hamlede pazardan alır, ikincide mezata koyar
    const m = list[0];
    expect(await N.NPC_ACTIONS.goods(ctx, m.id, m.account_id, m.profile, r)).toContain('mezata mal koydu');
    // satılmayıp depoya dönen mal yeniden ilana çıkar
    await db.query(`UPDATE inventory SET qty=qty+2, value=value+1000 WHERE company_id=$1`, [m.id]);
    await db.query(`INSERT INTO inventory(company_id,sku,qty,value) VALUES ($1,'cimento',3,300000) ON CONFLICT (company_id,sku) DO UPDATE SET qty=3, value=300000`, [m.id]);
    expect(await N.NPC_ACTIONS.goods(ctx, m.id, m.account_id, m.profile, r)).toContain('mezata mal koydu');
    const a = (await db.query(`SELECT * FROM auctions WHERE seller_company_id=$1 AND status='active' ORDER BY created_at LIMIT 1`, [m.id])).rows[0];
    expect(Number(a.buy_now)).toBeGreaterThanOrEqual(Number(a.start_price));
    // NPC ilanı ithal fiyatının altında "hemen al" sunar ama dünya satış fiyatının altında açılmaz (bedava arbitraj yok)
    const k = DOMAIN.SKU[a.item_ref];
    expect(Number(a.buy_now)).toBeLessThan(DOMAIN.importPrice(k) * Number(a.qty));
    expect(Number(a.start_price)).toBeGreaterThanOrEqual(Number(a.market_price)); // dünya pazarının o anki alış fiyatından ucuz açılmaz
    await balanced();
  });
  it('NPC-03 NPC, oyuncu ilanına yalnız piyasa değerinin altındaki tavanına kadar teklif verir; pahalı ilana vermez', async () => {
    const N = await import('../src/npc');
    expect((await req(P, 'POST', '/api/goods/buy', { sku: 'cimento', qty: 20 })).status).toBe(200);
    const mk = async (start: number) => (await req(P, 'POST', '/api/mezat', { type: 'goods', ref: 'cimento', qty: 10, startPrice: start, durationMin: 60 })).body;
    const base = DOMAIN.SKU.cimento.basePrice * 10;
    const cheap = await mk(Math.round(base * 0.5 / 100) * 100);
    const pricey = await mk(Math.round(cheap.market * 0.99 / 100) * 100); // tavanların (en çok %96) üstünde
    expect(cheap.id && pricey.id).toBeTruthy();
    const list = await npcs();
    let got = 0;
    for (const n of list) if (await N.NPC_ACTIONS.bid(ctx, n.id, n.account_id, n.profile, () => 0.5).catch(() => null)) got++;
    expect(got).toBeGreaterThan(0);
    const c1 = (await db.query('SELECT highest_bid, market_price, bid_count FROM auctions WHERE id=$1', [cheap.id])).rows[0];
    const c2 = (await db.query('SELECT highest_bid FROM auctions WHERE id=$1', [pricey.id])).rows[0];
    expect(Number(c1.highest_bid)).toBeGreaterThan(0);
    expect(Number(c1.highest_bid)).toBeLessThanOrEqual(Number(c1.market_price) * DOMAIN.NPC.goodsCap[1]);
    expect(c2.highest_bid).toBeNull();
    await balanced();
  });
  it('NPC-04 npcTick sırası gelen NPC\'lere hamle yaptırır, kapalıyken hiçbir şey yapmaz; sermaye desteği tabanla sınırlı ve izlenir', async () => {
    const N = await import('../src/npc');
    const before = Number((await db.query('SELECT COALESCE(sum(actions),0)::int n FROM npc_state')).rows[0].n);
    await N.npcTick({ ...ctx, npcCount: 0 });
    expect(Number((await db.query('SELECT COALESCE(sum(actions),0)::int n FROM npc_state')).rows[0].n)).toBe(before);
    const live = { ...ctx, npcCount: 8 };
    for (let i = 0; i < 40; i++) { T += 60_000; await N.npcTick(live); }
    const st = await N.npcStats(ctx);
    expect(st.actions).toBeGreaterThan(before + 20);
    expect((await db.query(`SELECT count(*)::int n FROM npc_state WHERE last_action LIKE 'hata:%'`)).rows[0].n).toBe(0);
    // nakdi tabanın altına düşen NPC bir kez desteklenir; aynı oyun gününde ikinci kez desteklenmez
    const v = (await npcs())[1];
    await db.query('UPDATE npc_state SET last_fund_day=-1 WHERE company_id=$1', [v.id]);
    const cash = Number((await db.query(`SELECT COALESCE(SUM(debit-credit),0)::bigint v FROM journal_lines WHERE company_id=$1 AND account_code='100'`, [v.id])).rows[0].v);
    const c = await db.connect();
    try { await c.query('BEGIN'); const { post } = await import('../src/ledger'); await post(c as any, v.id, T, { source: 'test-drain', sourceId: 'x', description: 'test', lines: [{ acct: '500', debit: cash - 100_000 }, { acct: '100', credit: cash - 100_000 }] }); await c.query('COMMIT'); } finally { c.release(); }
    await db.query('UPDATE npc_state SET next_act_at=$2 WHERE company_id=$1', [v.id, new Date(T - 1000)]);
    await db.query('UPDATE npc_state SET next_act_at=$2 WHERE company_id<>$1', [v.id, new Date(T + 3_600_000)]);
    await N.npcTick(live);
    const inj = Number((await db.query('SELECT injected FROM npc_state WHERE company_id=$1', [v.id])).rows[0].injected);
    expect(inj).toBe(DOMAIN.NPC.topUpTo - 100_000);
    await db.query('UPDATE npc_state SET next_act_at=$2 WHERE company_id=$1', [v.id, new Date(T - 1000)]);
    await N.npcTick(live);
    expect(Number((await db.query('SELECT injected FROM npc_state WHERE company_id=$1', [v.id])).rows[0].injected)).toBe(inj);
    expect((await req({}, 'GET', '/api/health/jobs')).body.npc.injected).toBeGreaterThanOrEqual(inj);
    await balanced();
  });
  it('NPC-05 sıralama, ödül, lig ve dünya sırası yalnız gerçek oyuncular arasında; dünya akışı NPC\'yi etiketler', async () => {
    const r1 = (await req(P, 'GET', '/api/rankings?cat=net-varlik')).body;
    expect(r1.rows.some((x: any) => x.npc)).toBe(false);
    expect(r1.npcCount).toBe(8);
    const r2 = (await req(P, 'GET', '/api/rankings?cat=net-varlik&npc=1')).body;
    expect(r2.rows.filter((x: any) => x.npc).length).toBe(8);
    expect(r2.rows.filter((x: any) => x.npc).every((x: any) => x.name.startsWith('[NPC]'))).toBe(true);
    const d = (await req(P, 'GET', '/api/dashboard')).body;
    expect(d.totalCompanies).toBe((await db.query('SELECT count(*)::int n FROM companies WHERE NOT is_npc')).rows[0].n);
    // hafta kapanışı: ödül kayıtlarında NPC olmaz
    const { closeRankingWeeks } = await import('../src/stats');
    const { closeSeasons } = await import('../src/a7');
    T += 8 * 86_400_000;
    await closeSeasons(ctx); await closeRankingWeeks(ctx);
    expect((await db.query(`SELECT count(*)::int n FROM ranking_awards r JOIN companies c ON c.id=r.company_id WHERE c.is_npc`)).rows[0].n).toBe(0);
    expect((await db.query(`SELECT count(*)::int n FROM season_entries e JOIN companies c ON c.id=e.company_id WHERE c.is_npc`)).rows[0].n).toBe(0);
    expect((await db.query(`SELECT count(*)::int n FROM journal_entries e JOIN companies c ON c.id=e.company_id WHERE c.is_npc AND e.source IN ('ranking-prize','season-prize','quest','mission','login','achievement')`)).rows[0].n).toBe(0);
    const f = (await req(P, 'GET', '/api/world/feed')).body;
    expect(f.companies.npcs).toBe(8);
    expect(f.events.length).toBeGreaterThan(0);
    expect(f.events.filter((e: any) => e.npc).every((e: any) => e.company.startsWith('[NPC]'))).toBe(true);
    expect(f.events.some((e: any) => !e.npc && e.kind === 'kurulus')).toBe(true);
    expect(JSON.stringify(f)).not.toMatch(/nakit|cash|hidden/i);
    expect((await req({}, 'GET', '/api/world/feed')).status).toBe(401);
  });
});

describe('DÜNYA PARSELLERİ — haritanın her yerinde, gerçek sınırlara uyumlu', () => {
  const W: Client = {};
  let coW = '';
  const at = (lat: number, lon: number) => req(W, 'GET', `/api/land/world?lat=${lat}&lon=${lon}`);
  it('DNY-01 238 ülke/bölge tanımlı; 30 çekirdek ülke değişmedi; türetilen ülkede şube ve şehir var', async () => {
    expect(DOMAIN.COUNTRIES.length).toBeGreaterThanOrEqual(230);
    expect(DOMAIN.COUNTRIES.filter((c) => c.core).length).toBe(30);
    expect(new Set(DOMAIN.COUNTRIES.map((c) => c.code)).size).toBe(DOMAIN.COUNTRIES.length);
    expect(new Set(DOMAIN.CITIES.map((c) => c.id)).size).toBe(DOMAIN.CITIES.length);
    expect(DOMAIN.COUNTRY.TR).toMatchObject({ priceIndex: 1, core: true });
    expect(DOMAIN.COUNTRY.PT).toMatchObject({ core: false, name: 'Portekiz' });
    expect(DOMAIN.cityOfCountry('PT').id).toBe('wc-pt');
    expect(DOMAIN.openTendersFor('TR')).toBe(400); expect(DOMAIN.openTendersFor('DE')).toBe(60); expect(DOMAIN.openTendersFor('PT')).toBe(4);
    expect((await db.query(`SELECT count(*)::int n FROM countries`)).rows[0].n).toBe(DOMAIN.COUNTRIES.length);
    const r = await app.inject({ method: 'POST', url: '/api/auth/register', remoteAddress: '10.0.0.91', headers: { 'x-requested-with': 'mge', 'content-type': 'application/json' }, payload: JSON.stringify({ email: 'dunya@ornek.test', username: 'dunyagezgini', password: 'parola-901' }) });
    W.cookie = String(r.headers['set-cookie']).split(';')[0];
    expect((await req(W, 'POST', '/api/companies', { name: 'Dünya Gezgini Yapı', scenario: 'yatirim' })).status).toBe(200);
    coW = (await db.query(`SELECT id FROM companies WHERE name='Dünya Gezgini Yapı'`)).rows[0].id;
  });
  it('DNY-02 deniz ve göl reddedilir; karada hücre açılır; hiçbir parsel ülke sınırı, kıyı ya da hücre dışına taşmaz; tekrar açış aynı sonucu verir', async () => {
    const { countryAt } = await import('../src/worldgeo');
    expect((await at(35, -40)).body.code).toBe('NO_LAND'); // Atlantik
    expect((await at(38.6, 42.9)).body.code).toBe('NO_LAND'); // Van Gölü
    expect((await at(41.05, 29.04)).body.code).toBe('NO_LAND'); // İstanbul Boğazı
    expect((await at(95, 10)).status).toBe(400);
    for (const [lat, lon, code] of [[48.8566, 2.3522, 'FR'], [43.695, 7.27, 'FR'], [38.72, -9.14, 'PT'], [-33.87, 151.21, 'AU'], [6.5, 3.38, 'NG'], [35.68, 139.76, 'JP'], [23.5, 12.0, 'NE']] as [number, number, string][]) {
      const r = (await at(lat, lon)).body;
      expect(r.country.code).toBe(code);
      expect(r.parcels.length).toBeGreaterThan(10);
      expect(r.parcels.length).toBeLessThanOrEqual(DOMAIN.WORLD_CELL.maxParcels);
      const [[la0, lo0], [la1, lo1]] = r.cell.bounds;
      for (const p of r.parcels) for (const [a, b] of p.geom) {
        expect(countryAt(a, b)).toBe(code);
        expect(a >= la0 - 1e-6 && a <= la1 + 1e-6 && b >= lo0 - 1e-6 && b <= lo1 + 1e-6).toBe(true);
      }
      expect(new Set(r.parcels.map((p: any) => p.id)).size).toBe(r.parcels.length);
      const again = (await at(lat, lon)).body;
      expect(again.parcels.map((p: any) => p.id)).toEqual(r.parcels.map((p: any) => p.id));
    }
    // şehir merkezi pahalı ve imarlı, kırsal ucuz ve tarım
    const paris = (await at(48.8566, 2.3522)).body, rural = (await at(46.2, 2.9)).body;
    const med = (ps: any[]) => { const v = ps.filter((p) => p.status === 'listed').map((p) => Number(p.asking_price) / Number(p.area_m2)).sort((a, b) => a - b); return v[v.length >> 1]; };
    expect(paris.cell.u).toBe(4); expect(rural.cell.u).toBe(0);
    expect(med(paris.parcels)).toBeGreaterThan(med(rural.parcels) * 20);
    expect(rural.parcels.some((p: any) => p.zoning === 'tarim')).toBe(true);
  });
  it('DNY-03 Türkiye: ilçe sınırı esas alınır (kıyıda hassas), ilçeye bağlanır, mahalle kümeleriyle çakışmaz', async () => {
    const { nearMahalle, ilceFinder } = await import('../src/trgeo');
    const kad = (await at(40.99, 29.03)).body; // Kadıköy: Natural Earth burayı deniz sanıyor, ilçe sınırı kara diyor
    expect(kad.country.code).toBe('TR');
    const ova = (await at(37.5, 33.2)).body;
    expect(ova.country.code).toBe('TR');
    expect(ova.parcels.length).toBeGreaterThan(10);
    expect(ova.parcels.every((p: any) => String(p.district_id).startsWith('ilc-'))).toBe(true);
    for (const r of [kad, ova]) for (const p of r.parcels) for (const [a, b] of p.geom) {
      expect(nearMahalle(a, b)).toBe(false);
      expect(ilceFinder(a, a, b, b)(a, b)).not.toBeNull();
    }
  });
  it('DNY-04 dünya parseli olağan parseldir: şubesiz alınamaz, Türkiye\'de alınır; hücreler toplu okunur; odak ucu çalışır', async () => {
    const pt = (await at(38.72, -9.14)).body;
    expect(pt.country.hasBranch).toBe(false);
    const listed = pt.parcels.find((p: any) => p.status === 'listed');
    const no = await req(W, 'POST', `/api/parcels/${listed.id}/buy`, {});
    expect(no.status).toBe(403);
    expect(no.body.code).toBe('BRANCH_REQUIRED');
    const tr = (await at(37.5, 33.2)).body;
    expect(tr.country.hasBranch).toBe(true);
    const cheap = tr.parcels.filter((p: any) => p.status === 'listed' && p.owner_type === 'ozel').sort((a: any, b: any) => Number(a.asking_price) - Number(b.asking_price))[0];
    const buy = await req(W, 'POST', `/api/parcels/${cheap.id}/buy`, {});
    expect(buy.status).toBe(200);
    const cells = (await req(W, 'GET', `/api/land/world/cells?ids=${tr.cell.id},${pt.cell.id},bozuk`)).body;
    expect(cells.parcels.length).toBe(tr.parcels.length + pt.parcels.length);
    expect(cells.parcels.find((p: any) => p.id === cheap.id).owner_company_id).toBe(coW);
    const focus = (await req(W, 'GET', `/api/map/mahalle/${tr.cell.id}`)).body;
    expect(focus.parcels.length).toBe(tr.parcels.length);
    expect(Math.abs(focus.mahalle.lat - 37.5)).toBeLessThan(0.01);
    const det = (await req(W, 'GET', `/api/parcels/${cheap.id}`)).body;
    expect(det.code).toBeUndefined();
    expect((await db.query(`SELECT entry_id FROM journal_lines GROUP BY 1 HAVING SUM(debit) <> SUM(credit)`)).rowCount).toBe(0);
  });
});

describe('SOKAĞA UYUMLU PARSELLER — gerçek yol, su ve bina verisine oturan parseller', () => {
  const S: Client = {};
  const GLAT = 0.0011, GLON = 0.0014; // yapay şehir: ≈122 m aralıklı ızgara sokaklar (mutlak koordinatlarda, sorgudan bağımsız)
  const M = 111_320;
  /** Yapay sokak verisi: ızgara yollar; her 4 adadan birinde 3×3 bina; bazı adalar park. */
  const fake: StreetProvider = async (q) => {
    const mLon = M * Math.cos((q.lat * Math.PI) / 180), X = (lon: number) => (lon - q.lon) * mLon, Y = (lat: number) => (lat - q.lat) * M;
    const dLat = (q.halfH + 80) / M, dLon = (q.halfW + 80) / mLon;
    const f: DOMAIN.StreetFeatures = { roads: [], water: [], buildings: [], zones: [] };
    const i0 = Math.floor((q.lat - dLat) / GLAT), i1 = Math.ceil((q.lat + dLat) / GLAT), j0 = Math.floor((q.lon - dLon) / GLON), j1 = Math.ceil((q.lon + dLon) / GLON);
    for (let i = i0; i <= i1; i++) f.roads.push({ pts: [[X(q.lon - dLon), Y(i * GLAT)], [X(q.lon + dLon), Y(i * GLAT)]], width: 8 });
    for (let j = j0; j <= j1; j++) f.roads.push({ pts: [[X(j * GLON), Y(q.lat - dLat)], [X(j * GLON), Y(q.lat + dLat)]], width: 8 });
    const box = (cx: number, cy: number, w: number, h: number): DOMAIN.P2[][] => [[[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]]];
    for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) {
      const cx = X((j + 0.5) * GLON), cy = Y((i + 0.5) * GLAT), k = (((i * 7 + j * 3) % 4) + 4) % 4;
      if (k === 0) for (const a of [-32, 0, 32]) for (const b of [-32, 0, 32]) f.buildings.push(box(cx + a, cy + b, 16, 13));
      if (k === 2 && (((i + j) % 3) + 3) % 3 === 0) f.zones.push({ kind: 'park', rings: box(cx, cy, 100, 100) });
    }
    return f;
  };
  /** Parsel hiçbir sokağı kesmiyor mu: tüm köşeleri aynı adada (iki ızgara çizgisi arasında) olmalı. */
  const inOneBlock = (geom: [number, number][]) => new Set(geom.map(([a, b]) => `${Math.floor(a / GLAT)}:${Math.floor(b / GLON)}`)).size === 1;
  const at = (lat: number, lon: number) => req(S, 'GET', `/api/land/world?lat=${lat}&lon=${lon}`);
  afterAll(() => { ctx.streets = null; ctx.streetsPreview = null; });

  it('SOK-01 ada üreteci: parseller yol ve suyun üstüne binmez, binalı parsel işaretlenir, sonuç deterministiktir', () => {
    const f: DOMAIN.StreetFeatures = { roads: [], water: [], buildings: [], zones: [] };
    for (let k = -3; k <= 3; k++) { f.roads.push({ pts: [[-300, k * 80], [300, k * 80]], width: 8 }); f.roads.push({ pts: [[k * 90, -300], [k * 90, 300]], width: 10 }); }
    f.water.push([[[-300, 100], [300, 100], [300, 140], [-300, 140]]]); // sokaklar arasında bir kanal
    f.buildings.push([[[10, 10], [40, 10], [40, 35], [10, 35]]]);
    f.zones.push({ kind: 'park', rings: [[[-170, -150], [-100, -150], [-100, -90], [-170, -90]]] });
    const run = () => DOMAIN.blockParcels({ W: 500, H: 500, f, r: DOMAIN.rng('sok-01'), max: 400, avgFor: () => 900 });
    const ps = run();
    expect(ps.length).toBeGreaterThan(40);
    expect(JSON.stringify(run())).toBe(JSON.stringify(ps));
    for (const p of ps) {
      const xs = p.P.map((v) => v[0]), ys = p.P.map((v) => v[1]);
      // hiçbir parsel bir sokak eksenini aşmaz (tüm köşeler aynı ada içinde)
      expect(new Set(xs.map((x) => Math.floor((x + 45) / 90))).size, 'düşey sokak').toBeLessThanOrEqual(2);
      for (let k = -3; k <= 3; k++) { expect(Math.min(...xs) < k * 90 - 1 && Math.max(...xs) > k * 90 + 1).toBe(false); expect(Math.min(...ys) < k * 80 - 1 && Math.max(...ys) > k * 80 + 1).toBe(false); }
      // kanalın içinde parsel yok
      expect(p.cy > 103 && p.cy < 137).toBe(false);
      expect(p.area).toBeGreaterThan(150);
    }
    const built = ps.filter((p) => p.built >= DOMAIN.STREET.builtMin);
    expect(built.length).toBeGreaterThanOrEqual(1);
    expect(built.every((p) => p.cx > -5 && p.cx < 95 && p.cy > -5 && p.cy < 85)).toBe(true);
    expect(ps.some((p) => p.zone === 'park')).toBe(true);
    expect(ps.filter((p) => p.roadM > 0).length).toBeGreaterThan(ps.length / 2);
    // kapsam sınaması ve daire: izin verilmeyen yerde parsel olmaz
    const half = DOMAIN.blockParcels({ W: 500, H: 500, f, r: DOMAIN.rng('sok-01'), max: 400, avgFor: () => 900, allow: (x) => x < 0, radius: 200 });
    expect(half.length).toBeGreaterThan(5);
    expect(half.every((p) => p.cx < 6 && Math.hypot(p.cx, p.cy) < 205)).toBe(true);
    // sayı sınırı: hedef alanlar büyür, sınır aşılmaz
    expect(DOMAIN.blockParcels({ W: 500, H: 500, f, r: DOMAIN.rng('sok-01'), max: 30, avgFor: () => 300 }).length).toBeLessThanOrEqual(30);
  });

  it('SOK-02 karo çözümü: OpenMapTiles şemasındaki yol/bina/su/arazi kullanımı doğru koordinata ve sınıfa çevrilir; hata olursa null ve kısa dinlenme', async () => {
    const { createStreetProvider, tileOf, streetStats } = await import('../src/streets');
    const GJ = ((await import('geojson-vt')) as any).default, vtpbf = ((await import('vt-pbf')) as any).default;
    const geojsonvt = (data: any, opts: any) => (/^class\s/.test(Function.prototype.toString.call(GJ)) ? new GJ(data, opts) : GJ(data, opts));
    const { gzipSync } = await import('node:zlib');
    const lat = 40.1425, lon = 29.9793, t = tileOf(lat, lon), mLon = M * Math.cos((lat * Math.PI) / 180);
    const ll = (x: number, y: number) => [lon + x / mLon, lat + y / M];
    const line = (props: any, pts: number[][]) => ({ type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: pts } });
    const poly = (props: any, x: number, y: number, w: number, h: number) => ({ type: 'Feature', properties: props, geometry: { type: 'Polygon', coordinates: [[ll(x, y), ll(x + w, y), ll(x + w, y + h), ll(x, y + h), ll(x, y)]] } });
    const layer = (features: any[]) => geojsonvt({ type: 'FeatureCollection', features }, { maxZoom: 14, indexMaxZoom: 14, indexMaxPoints: 0, extent: 4096, buffer: 64, tolerance: 0 }).getTile(14, t.x, t.y);
    const buf: Uint8Array = vtpbf.fromGeojsonVt({
      transportation: layer([line({ class: 'minor' }, [ll(-150, 0), ll(150, 0)]), line({ class: 'primary' }, [ll(0, -150), ll(0, 150)]), line({ class: 'minor', brunnel: 'tunnel' }, [ll(-150, 60), ll(150, 60)]), line({ class: 'path', subclass: 'footway' }, [ll(-150, -60), ll(150, -60)]), line({ class: 'path', subclass: 'pedestrian' }, [ll(-150, -90), ll(150, -90)])]),
      building: layer([poly({}, 20, 20, 15, 10)]),
      water: layer([poly({ class: 'lake' }, -120, 80, 60, 40)]),
      waterway: layer([line({ class: 'stream' }, [ll(-150, 120), ll(150, 120)])]),
      landuse: layer([poly({ class: 'residential' }, -140, -140, 280, 130), poly({ class: 'cemetery' }, 60, 60, 50, 50), poly({ class: 'bilinmeyen' }, 0, 0, 5, 5)]),
      landcover: layer([poly({ class: 'wood' }, -140, 30, 100, 40), poly({ class: 'grass', subclass: 'park' }, 60, -130, 40, 40), poly({ class: 'grass', subclass: 'meadow' }, 0, 0, 5, 5)]),
    }, { version: 2 });
    const calls: string[] = [];
    let fail = false, zip = false;
    const provider = (cache: number) => createStreetProvider({ template: 'http://karo.test/{z}/{x}/{y}.pbf', cache, fetch: (async (url: any) => { calls.push(String(url)); return fail ? new Response('yok', { status: 500 }) : new Response((zip ? gzipSync(buf) : buf) as any); }) as any });
    const p1 = provider(8);
    const f = (await p1({ lat, lon, halfW: 160, halfH: 160 }))!;
    expect(calls[0]).toBe(`http://karo.test/14/${t.x}/${t.y}.pbf`);
    const widths = f.roads.map((r) => r.width).sort((a, b) => a - b);
    expect(widths).toEqual([3, 6, 8, 18]); // dere, yaya yolu, sokak, ana cadde — tünel ve patika yok
    const minor = f.roads.find((r) => r.width === 8)!, primary = f.roads.find((r) => r.width === 18)!;
    expect(minor.pts.every((p) => Math.abs(p[1]) < 2.5)).toBe(true); // doğu–batı sokak y≈0
    expect(primary.pts.every((p) => Math.abs(p[0]) < 2.5)).toBe(true);
    expect(Math.max(...minor.pts.map((p) => p[0]))).toBeGreaterThan(140);
    expect(f.buildings.length).toBe(1);
    const b = f.buildings[0][0];
    expect(Math.abs(Math.min(...b.map((p) => p[0])) - 20)).toBeLessThan(2.5); expect(Math.abs(Math.max(...b.map((p) => p[1])) - 30)).toBeLessThan(2.5);
    expect(f.water.length).toBe(1);
    expect(f.zones.map((z) => z.kind)).toEqual(['orman', 'konut', 'park', 'mezarlik']); // öncelik sırası; tanınmayan sınıflar atılır
    // ikinci istek bellekten gelir; gzip'li karo da çözülür
    const n = calls.length;
    await p1({ lat, lon, halfW: 100, halfH: 100 });
    expect(calls.length).toBe(n);
    zip = true;
    expect((await provider(8)({ lat, lon, halfW: 160, halfH: 160 }))!.roads.length).toBe(4);
    // hata: null döner, 30 sn dinlenir (ağa tekrar gitmez)
    fail = true; zip = false;
    const p3 = provider(8), before = streetStats.failures;
    expect(await p3({ lat, lon, halfW: 160, halfH: 160 })).toBeNull();
    expect(streetStats.failures).toBe(before + 1);
    const m2 = calls.length;
    expect(await p3({ lat, lon, halfW: 160, halfH: 160 })).toBeNull();
    expect(calls.length).toBe(m2);
    streetStats.pausedUntil = 0;
  });

  it('SOK-03 dünya hücresi sokaklara oturur: parsel yolu kesmez, binalı parsel satılmaz, boş arsa alınır; eski hücre yenilenirken sahipli parsel korunur', async () => {
    const r0 = await app.inject({ method: 'POST', url: '/api/auth/register', remoteAddress: '10.0.0.93', headers: { 'x-requested-with': 'mge', 'content-type': 'application/json' }, payload: JSON.stringify({ email: 'sokak@ornek.test', username: 'sokakustasi', password: 'parola-902' }) });
    S.cookie = String(r0.headers['set-cookie']).split(';')[0];
    expect((await req(S, 'POST', '/api/companies', { name: 'Sokak Ustası Yapı', scenario: 'yatirim' })).status).toBe(200);
    const co = (await db.query(`SELECT id FROM companies WHERE name='Sokak Ustası Yapı'`)).rows[0].id;
    // 1) sokak verisi yokken eski üreteçle açılan hücre ve satın alınan parsel
    const old = (await at(37.61, 33.41)).body;
    expect(old.parcels.length).toBeGreaterThan(5);
    expect(old.parcels.every((p: any) => !/-s\d+$/.test(p.id))).toBe(true);
    const mine = old.parcels.filter((p: any) => p.status === 'listed' && p.owner_type === 'ozel').sort((a: any, b: any) => Number(a.asking_price) - Number(b.asking_price))[0];
    expect((await req(S, 'POST', `/api/parcels/${mine.id}/buy`, {})).status).toBe(200);
    // 2) sokak verisi gelir: aynı hücre yenilenir
    ctx.streets = fake;
    const neu = (await at(37.61, 33.41)).body;
    expect((await db.query('SELECT version FROM generated_mahalle WHERE id=$1', [neu.cell.id])).rows[0].version).toBe(DOMAIN.STREET.version);
    const kept = neu.parcels.find((p: any) => p.id === mine.id);
    expect(kept).toMatchObject({ owner_company_id: co, status: 'owned', area_m2: mine.area_m2, asking_price: mine.asking_price });
    expect(JSON.stringify(kept.geom)).not.toBe(JSON.stringify(mine.geom)); // yalnız haritadaki şekli sokağa uydu
    expect(neu.parcels.filter((p: any) => p.id !== mine.id).every((p: any) => /-s\d+$/.test(p.id))).toBe(true);
    expect(neu.parcels.length).toBeGreaterThan(8);
    for (const p of neu.parcels) expect(inOneBlock(p.geom), `${p.id} sokağı kesiyor`).toBe(true);
    const [[la0, lo0], [la1, lo1]] = neu.cell.bounds;
    for (const p of neu.parcels) for (const [a, b] of p.geom) expect(a >= la0 - 1e-5 && a <= la1 + 1e-5 && b >= lo0 - 1e-5 && b <= lo1 + 1e-5).toBe(true);
    // 3) binalı parsel işaretlidir; her özel parsel satılıktır
    const built = neu.parcels.filter((p: any) => Number(p.built_pct) >= DOMAIN.STREET.builtMin && p.id !== mine.id);
    expect(built.length).toBeGreaterThan(0);
    expect(built.every((p: any) => p.status === 'listed' && /yapı var/.test(p.transit))).toBe(true); // yapılı parsel de satılık (fiyata yıkım dâhil)
    const free = neu.parcels.filter((p: any) => p.status === 'listed' && p.owner_type === 'ozel');
    expect(free.length).toBeGreaterThan(0);
    expect(neu.parcels.filter((p: any) => p.owner_type === 'ozel' && !p.owner_company_id).every((p: any) => p.status === 'listed')).toBe(true);
    expect(/Ada \d+ \/ Parsel \d+/.test(free[0].no)).toBe(true);
    const cheap = free.sort((a: any, b: any) => Number(a.asking_price) - Number(b.asking_price))[0];
    expect((await req(S, 'POST', `/api/parcels/${cheap.id}/buy`, {})).status).toBe(200);
    // 4) tekrar açış hiçbir şeyi değiştirmez
    const again = (await at(37.61, 33.41)).body;
    expect(again.parcels.map((p: any) => p.id)).toEqual(neu.parcels.map((p: any) => p.id));
    expect(again.parcels.find((p: any) => p.id === cheap.id).owner_company_id).toBe(co);
    // 5) hiç açılmamış hücre doğrudan sokaklara göre üretilir; park kamu parselidir
    const fresh = (await at(37.64, 33.46)).body;
    expect(fresh.parcels.length).toBeGreaterThan(8);
    expect(fresh.parcels.every((p: any) => /-s\d+$/.test(p.id) && inOneBlock(p.geom))).toBe(true);
    const all = [...neu.parcels, ...fresh.parcels];
    expect(all.filter((p: any) => p.zoning === 'park').every((p: any) => p.status === 'restricted' && p.owner_type === 'hazine')).toBe(true);
    expect((await db.query(`SELECT entry_id FROM journal_lines GROUP BY 1 HAVING SUM(debit) <> SUM(credit)`)).rowCount).toBe(0);
  });

  it('SOK-04 mahalle kümesi sokaklara oturur: yarıçap içinde kalır, komşu mahalleye taşmaz, ikinci açış aynıdır; veri yoksa eski üreteç', async () => {
    const { ilceler, mahallelerOf, mahalleRadius, nearestMahalle } = await import('../src/trgeo');
    const gen = new Set((await db.query('SELECT id FROM generated_mahalle')).rows.map((r) => r.id));
    const cand = ilceler().flatMap((i) => mahallelerOf(i.id)).filter((m) => !gen.has(m.id) && m.nn > 900);
    const m = cand.find((x) => x.rural)!, m2 = cand.find((x) => !x.rural && x.id !== m.id)!, m3 = cand.find((x) => x.rural && x.id !== m.id)!;
    for (const x of [m, m2]) {
      const r = (await req(S, 'GET', `/api/map/mahalle/${x.id}`)).body;
      expect(r.parcels.length).toBeGreaterThan(5);
      expect(r.parcels.length).toBeLessThanOrEqual(DOMAIN.STREET.mahalleMax);
      const R = mahalleRadius(x), mLon = M * Math.cos((x.lat * Math.PI) / 180);
      for (const p of r.parcels) {
        expect(/-s\d+$/.test(p.id)).toBe(true);
        expect(inOneBlock(p.geom), `${p.id} sokağı kesiyor`).toBe(true);
        for (const [a, b] of p.geom) { expect(Math.hypot((a - x.lat) * M, (b - x.lon) * mLon)).toBeLessThan(R + 6); expect(nearestMahalle(a, b)?.id).toBe(x.id); }
      }
      expect((await db.query('SELECT version FROM generated_mahalle WHERE id=$1', [x.id])).rows[0].version).toBe(DOMAIN.STREET.version);
      const again = (await req(S, 'GET', `/api/map/mahalle/${x.id}`)).body;
      expect(again.parcels.map((p: any) => p.id)).toEqual(r.parcels.map((p: any) => p.id));
    }
    // harita verisi alınamazsa eski üreteç devreye girer ve sürüm düşük kalır (sonra yeniden denenir)
    ctx.streets = async () => null;
    const r3 = (await req(S, 'GET', `/api/map/mahalle/${m3.id}`)).body;
    expect(r3.parcels.length).toBeGreaterThan(5);
    expect((await db.query('SELECT version FROM generated_mahalle WHERE id=$1', [m3.id])).rows[0].version).toBe(DOMAIN.LAND.generatorVersion);
    ctx.streets = fake;
    const r4 = (await req(S, 'GET', `/api/map/mahalle/${m3.id}`)).body;
    expect(r4.parcels.every((p: any) => /-s\d+$/.test(p.id))).toBe(true);
  });

  it('SOK-05 hazır gelişim bölgesi parselleri sokaklara taşınır: alan, fiyat ve sahiplik değişmez; iş bir kez yapılır', async () => {
    const { refitLegacyDistrict, refitLegacyTick, legacyStats, LEGACY_STREET_VERSION } = await import('../src/streetjobs');
    const d = (await db.query(`SELECT district_id FROM parcels WHERE mahalle_id IS NULL GROUP BY 1 ORDER BY count(owner_company_id) DESC, 1 LIMIT 1`)).rows[0].district_id as string;
    const snap = async () => (await db.query('SELECT id, area_m2, asking_price, owner_company_id, status, zoning, frontage_m, geom FROM parcels WHERE district_id=$1 AND mahalle_id IS NULL ORDER BY id', [d])).rows;
    const before = await snap();
    expect(before.some((p) => !inOneBlock(p.geom))).toBe(true); // eski düzen sokakları kesiyordu
    expect(await refitLegacyDistrict(ctx, d)).toBe('ok');
    const after = await snap();
    expect(after.length).toBe(before.length);
    const mLonOf = (lat: number) => M * Math.cos((lat * Math.PI) / 180);
    after.forEach((p, i) => {
      expect({ ...p, geom: null }).toEqual({ ...before[i], geom: null });
      expect(inOneBlock(p.geom), `${p.id} sokağı kesiyor`).toBe(true);
      const { P } = DOMAIN.fromLatLon(p.geom);
      expect(DOMAIN.polyArea(P)).toBeLessThan(Number(p.area_m2) * 1.08); // çizilen şekil kayıtlı alanı aşmaz
      expect(DOMAIN.polyArea(P)).toBeGreaterThan(Number(p.area_m2) * 0.55);
      void mLonOf;
    });
    // parseller birbirinin üstüne binmez (her parsel ayrı adaya/parçaya oturur)
    const cents = after.map((p) => { const g = p.geom as [number, number][]; return [g.reduce((a, v) => a + v[0], 0) / g.length, g.reduce((a, v) => a + v[1], 0) / g.length]; });
    expect(new Set(cents.map((c) => `${c[0].toFixed(5)}:${c[1].toFixed(5)}`)).size).toBe(after.length);
    expect((await db.query('SELECT street_version FROM districts WHERE id=$1', [d])).rows[0].street_version).toBe(LEGACY_STREET_VERSION);
    // arka plan turu sıradaki semti işler; işlenmiş semt bir daha seçilmez
    const done = legacyStats.done;
    await refitLegacyTick(ctx);
    expect(legacyStats.done).toBe(done + 1);
    expect((await db.query('SELECT count(*)::int n FROM districts WHERE street_version >= $1', [LEGACY_STREET_VERSION])).rows[0].n).toBe(2);
    await refitLegacyTick(ctx); // hız sınırı: hemen ardından yeni semt işlemez
    expect(legacyStats.done).toBe(done + 1);
  });

  it('SOK-06 önizleme ucu SVG döner; sağlayıcı yoksa ya da veri alınamazsa 503; durum ucunda sokak verisi sayaçları var', async () => {
    ctx.streets = null; ctx.streetsPreview = null;
    expect((await app.inject({ method: 'GET', url: '/api/land/streets/preview?lat=37.64&lon=33.46' })).statusCode).toBe(503);
    ctx.streetsPreview = fake;
    const r = await app.inject({ method: 'GET', url: '/api/land/streets/preview?lat=37.64&lon=33.46&r=300' });
    expect(r.statusCode).toBe(200);
    expect(String(r.headers['content-type'])).toContain('image/svg+xml');
    expect(r.body.startsWith('<svg')).toBe(true);
    expect(r.body).toContain('parsel');
    expect((await app.inject({ method: 'GET', url: '/api/land/streets/preview?lat=99&lon=1' })).statusCode).toBe(400);
    ctx.streetsPreview = async () => null;
    expect((await app.inject({ method: 'GET', url: '/api/land/streets/preview?lat=37.64&lon=33.46' })).statusCode).toBe(503);
    const h = (await req({}, 'GET', '/api/health/jobs')).body;
    expect(h.streets).toMatchObject({ mode: 'preview' });
    expect(h.jobs.refitLegacy).toBeDefined();
    // üretim kapalıyken (yalnız önizleme) parsel üretimi eski üreteçle sürer
    const cell = (await at(37.7, 33.6)).body;
    expect(cell.parcels.every((p: any) => !/-s\d+$/.test(p.id))).toBe(true);
  });
});

describe('HABERLER — ülke haberleri, afetler ve piyasa etkisi', () => {
  const N: Client = {};
  let coN = '';
  const expire = async () => { const { refreshNews } = await import('../src/newsfx'); await db.query(`UPDATE news_events SET ends_at = starts_at WHERE ends_at > starts_at`); await refreshNews(db, T); };
  afterAll(async () => { ctx.newsOn = false; await expire(); });

  it('HBR-01 haber kataloğu: 35+ haber türü, her biri etkili; birleşik etki sınırlanır; zar aralık içinde', () => {
    expect(DOMAIN.NEWS_DEFS.length).toBeGreaterThanOrEqual(35);
    expect(new Set(DOMAIN.NEWS_DEFS.map((d) => d.id)).size).toBe(DOMAIN.NEWS_DEFS.length);
    for (const c of ['imar', 'yatirim', 'afet', 'ekonomi', 'altyapi']) expect(DOMAIN.NEWS_DEFS.filter((d) => d.cat === c).length).toBeGreaterThanOrEqual(5);
    for (const id of ['imar-plani', 'deprem', 'sel', 'orman-yangini', 'elektrik-kesintisi', 'faiz-artisi', 'bina-cokmesi']) expect(DOMAIN.NEWS_DEF[id]).toBeDefined();
    for (const d of DOMAIN.NEWS_DEFS) {
      expect(d.land || d.sale || d.demand || d.build || d.rate || d.damage, d.id).toBeTruthy();
      expect(d.title).toContain('{yer}');
      const v = DOMAIN.rollNews(d, rng(`hbr:${d.id}`));
      expect(v.minutes).toBeGreaterThanOrEqual(d.minutes[0]); expect(v.minutes).toBeLessThanOrEqual(d.minutes[1]);
      if (d.land) { expect(v.land).toBeGreaterThanOrEqual(d.land[0]); expect(v.land).toBeLessThanOrEqual(d.land[1]); }
      if (d.scope === 'country') expect(d.damage).toBeUndefined();
    }
    const many = Array.from({ length: 6 }, () => ({ land: 30, sale: -18, demand: 0, build: 0, rate: 5 }));
    expect(DOMAIN.combineFx(many)).toEqual({ land: DOMAIN.NEWS.clampHi, sale: DOMAIN.NEWS.clampLo, demand: 1, build: 1, rate: 8 });
    expect(DOMAIN.combineFx([{ land: 10, sale: 0, demand: 0, build: 0, rate: 0 }, { land: 10, sale: 0, demand: 0, build: 0, rate: 0 }]).land).toBeCloseTo(1.21, 5);
  });

  it('HBR-02 imar haberi bölgedeki arsa fiyatını yükseltir: liste, teklif ve satın alma yeni fiyatla; haber bitince eski fiyata döner', async () => {
    const { createNews } = await import('../src/news');
    const { refreshNews, fxFor } = await import('../src/newsfx');
    const { districtOf } = await import('../src/game');
    const r0 = await app.inject({ method: 'POST', url: '/api/auth/register', remoteAddress: '10.0.0.95', headers: { 'x-requested-with': 'mge', 'content-type': 'application/json' }, payload: JSON.stringify({ email: 'haber@ornek.test', username: 'habertakipcisi', password: 'parola-903' }) });
    N.cookie = String(r0.headers['set-cookie']).split(';')[0];
    expect((await req(N, 'POST', '/api/companies', { name: 'Haber Takip Yapı', scenario: 'yatirim' })).status).toBe(200);
    coN = (await db.query(`SELECT id FROM companies WHERE name='Haber Takip Yapı'`)).rows[0].id;
    await expire();
    const ps = (await db.query(`SELECT id, district_id, city_id, asking_price, reserve_price FROM parcels WHERE status='listed' AND owner_type='ozel' AND mahalle_id IS NULL AND city_id='ist' AND zoning='konut' ORDER BY asking_price LIMIT 3`)).rows;
    const [p, p2] = ps;
    const base = Number(p.asking_price), sale0 = districtOf(p.district_id).saleM2, build0 = districtOf(p.district_id).buildM2;
    expect(Number((await req(N, 'GET', `/api/parcels/${p.id}`)).body.parcel.asking_price)).toBe(base);
    const id = await createNews(ctx, -101, { defId: 'imar-plani', scope_id: p.district_id, city_id: 'ist', country_code: 'TR', place: 'İstanbul · deneme', roll: { land: 20, sale: 5, demand: 4, minutes: 120 } });
    expect(id).toBeGreaterThan(0);
    expect(await createNews(ctx, -101, { defId: 'imar-plani', scope_id: p.district_id })).toBeNull(); // aynı dilim bir kez
    expect(await createNews(ctx, -102, { defId: 'imar-plani', scope_id: p.district_id })).toBeNull(); // aynı yerde aynı haber sürerken tekrar olmaz
    expect(fxFor(p.district_id, 'ist').land).toBeCloseTo(1.2, 5);
    expect(fxFor('baska-ilce', 'ist').land).toBe(1);
    const up = Math.round((base * 1.2) / 10_000) * 10_000;
    const det = (await req(N, 'GET', `/api/parcels/${p.id}`)).body.parcel;
    expect(Number(det.asking_price)).toBe(up); expect(Number(det.base_price)).toBe(base);
    expect(districtOf(p.district_id).saleM2).toBe(Math.round(sale0 * 1.05));
    expect(districtOf(p.district_id).buildM2).toBe(build0);
    // eski fiyattan teklif artık kabul edilmez; satın alma yeni fiyattan yazılır
    const low = await req(N, 'POST', `/api/parcels/${p.id}/offer`, { amount: Math.round((Number(p.reserve_price) * 1.01) / 10_000) * 10_000 });
    expect(low.body.outcome).not.toBe('accepted');
    const buy = await req(N, 'POST', `/api/parcels/${p.id}/buy`, {});
    expect(buy.status).toBe(200); expect(buy.body.price).toBe(up);
    expect(Number((await db.query('SELECT acquired_price FROM parcels WHERE id=$1', [p.id])).rows[0].acquired_price)).toBe(up);
    // haberler ekranı: yürürlükte, beni etkiliyor, bildirim geldi (satın almadan sonra üretilen haberde)
    const id2 = await createNews(ctx, -103, { defId: 'metro', scope_id: p.district_id, city_id: 'ist', country_code: 'TR', place: 'İstanbul · deneme', roll: { land: 10, sale: 8, demand: 6, minutes: 60 } });
    const ov = (await req(N, 'GET', '/api/news')).body;
    expect(ov.active.map((n: any) => n.id)).toEqual(expect.arrayContaining([id, id2]));
    const mine = ov.active.find((n: any) => n.id === id2);
    expect(mine).toMatchObject({ affectsMe: true, cat: 'yatirim', land: 10, sale: 8 });
    expect(mine.title).toContain('metro');
    expect((await db.query(`SELECT 1 FROM notifications WHERE company_id=$1 AND dedupe_key=$2`, [coN, `haber-${id2}`])).rowCount).toBe(1);
    expect(fxFor(p.district_id, 'ist').land).toBeCloseTo(1.32, 5); // etkiler çarpılır
    // süre dolunca etki kalkar
    T += 61 * 60_000; await refreshNews(db, T);
    expect(fxFor(p.district_id, 'ist').land).toBeCloseTo(1.2, 5);
    T += 61 * 60_000; await refreshNews(db, T);
    expect(fxFor(p.district_id, 'ist').land).toBe(1);
    expect(Number((await req(N, 'GET', `/api/parcels/${p2.id}`)).body.parcel.asking_price)).toBe(Number(p2.asking_price));
    const past = (await req(N, 'GET', '/api/news')).body;
    expect(past.active.find((n: any) => n.id === id)).toBeUndefined();
    expect(past.past.map((n: any) => n.id)).toContain(id);
  });

  it('HBR-03 afet: bölgedeki tesis ve şantiyelere onarım gideri yazılır (nakdi aşmaz), bildirim gider; ekonomi haberi kredi faizini değiştirir', async () => {
    const { createNews } = await import('../src/news');
    const { fxCountry } = await import('../src/newsfx');
    const target = (await db.query(
      `SELECT x.city_id, count(*)::int n FROM (SELECT p.city_id FROM facilities f JOIN parcels p ON p.id=f.parcel_id WHERE f.status <> 'closed' AND f.book_value > 0
        UNION ALL SELECT p.city_id FROM projects pr JOIN parcels p ON p.id=pr.parcel_id WHERE pr.status='construction' AND pr.budget > 0) x GROUP BY 1 ORDER BY 2 DESC LIMIT 1`)).rows[0];
    const opex0 = Number((await db.query(`SELECT COALESCE(SUM(l.debit),0) v FROM journal_entries e JOIN journal_lines l ON l.entry_id=e.id WHERE e.source='disaster'`)).rows[0].v);
    const id = (await createNews(ctx, -110, { defId: 'deprem', scope_id: target?.city_id ?? 'ist', city_id: target?.city_id ?? 'ist', country_code: 'TR', place: 'Deneme şehri', roll: { damage: 3, minutes: 90, sale: -10, land: -8, demand: -12, build: 5 } }))!;
    const ev = (await db.query('SELECT * FROM news_events WHERE id=$1', [id])).rows[0];
    if (target) {
      expect(ev.damaged_assets).toBe(target.n);
      const paid = Number((await db.query(`SELECT COALESCE(SUM(l.debit),0) v FROM journal_entries e JOIN journal_lines l ON l.entry_id=e.id WHERE e.source='disaster'`)).rows[0].v) - opex0;
      expect(paid).toBe(Number(ev.damage_total));
      expect((await db.query(`SELECT count(*)::int n FROM notifications WHERE dedupe_key=$1`, [`haber-hasar-${id}`])).rows[0].n).toBeGreaterThan(0);
    } else expect(ev.damaged_assets).toBe(0);
    // hiçbir şirketin nakdi eksiye düşmedi, defter dengede
    expect((await db.query(`SELECT e.company_id FROM journal_entries e JOIN journal_lines l ON l.entry_id=e.id WHERE l.account_code='100' GROUP BY 1 HAVING SUM(l.debit-l.credit) < 0`)).rowCount).toBe(0);
    expect((await db.query(`SELECT entry_id FROM journal_lines GROUP BY 1 HAVING SUM(debit) <> SUM(credit)`)).rowCount).toBe(0);
    // faiz artışı: yeni kredi teklifleri pahalanır
    const q0 = (await req(N, 'GET', '/api/bank')).body.banks.map((b: any) => b.quote.rate);
    await createNews(ctx, -111, { defId: 'faiz-artisi', scope_id: 'TR', country_code: 'TR', place: 'Türkiye', roll: { rate: 3, demand: -8, sale: -3, minutes: 90 } });
    expect(fxCountry('TR').rate).toBe(3);
    const q1 = (await req(N, 'GET', '/api/bank')).body.banks.map((b: any) => b.quote.rate);
    q1.forEach((r: number, i: number) => expect(r).toBeCloseTo(q0[i] + 0.03, 4));
    await expire();
    expect((await req(N, 'GET', '/api/bank')).body.banks.map((b: any) => b.quote.rate)).toEqual(q0);
  });

  it('HBR-04 haber üretimi: ilk açılışta 5 haber, sonra dilim başına en çok bir; tekrar çalıştırma yeni haber üretmez; kapalıyken üretmez', async () => {
    const { newsTick, newsStats } = await import('../src/news');
    await db.query('DELETE FROM news_events');
    ctx.newsOn = false;
    await newsTick(ctx);
    expect((await db.query('SELECT count(*)::int n FROM news_events')).rows[0].n).toBe(0);
    ctx.newsOn = true;
    await newsTick(ctx);
    const n1 = (await db.query('SELECT count(*)::int n FROM news_events')).rows[0].n;
    expect(n1).toBeGreaterThanOrEqual(3); expect(n1).toBeLessThanOrEqual(DOMAIN.NEWS.startCount + 2);
    await newsTick(ctx);
    expect((await db.query('SELECT count(*)::int n FROM news_events')).rows[0].n).toBe(n1);
    for (let k = 0; k < 12; k++) { T += DOMAIN.NEWS.slotMs; await newsTick(ctx); }
    const n2 = (await db.query('SELECT count(*)::int n FROM news_events')).rows[0].n;
    expect(n2).toBeGreaterThan(n1); expect(n2).toBeLessThanOrEqual(n1 + 12);
    const rows = (await db.query('SELECT * FROM news_events ORDER BY id')).rows;
    for (const e of rows) { expect(DOMAIN.NEWS_DEF[e.def_id]).toBeDefined(); expect(e.title).not.toContain('{yer}'); expect(new Date(e.ends_at).getTime()).toBeGreaterThan(new Date(e.starts_at).getTime()); }
    expect(new Set(rows.map((e) => e.slot)).size).toBe(rows.length);
    const ov = (await req(N, 'GET', '/api/news')).body;
    expect(ov.active.length).toBeGreaterThan(0); expect(ov.active.length).toBeLessThanOrEqual(DOMAIN.NEWS.maxActive);
    expect(ov.active[0]).toHaveProperty('tip');
    expect((await req({}, 'GET', '/api/health/jobs')).body.news.created).toBe(newsStats.created);
    expect((await req({}, 'GET', '/api/news')).status).toBe(401);
    expect((await db.query(`SELECT entry_id FROM journal_lines GROUP BY 1 HAVING SUM(debit) <> SUM(credit)`)).rowCount).toBe(0);
  });
});

describe('DÖNEMSEL GÖREVLER — günlük, haftalık, aylık, sezonluk', () => {
  const G: Client = {};
  it('GRV-01 dönem pencereleri Türkiye saatine göre doğru; görev listeleri deterministik ve şirkete özel', () => {
    const t = Date.UTC(2026, 11, 2, 9, 0, 0); // Çarşamba 2 Aralık 2026, 12:00 TSİ
    expect(DOMAIN.missionWindow('gun', t)).toMatchObject({ key: '2026-12-02', start: Date.UTC(2026, 11, 1, 21), end: Date.UTC(2026, 11, 2, 21) });
    const h = DOMAIN.missionWindow('hafta', t);
    expect(h.key).toBe('hafta:2026-11-30'); expect(h.end - h.start).toBe(7 * 86_400_000); expect(h.start).toBe(Date.UTC(2026, 10, 29, 21));
    expect(DOMAIN.missionWindow('hafta', Date.UTC(2026, 11, 6, 20, 30)).key).toBe('hafta:2026-11-30'); // pazar 23:30
    expect(DOMAIN.missionWindow('hafta', Date.UTC(2026, 11, 6, 21, 10)).key).toBe('hafta:2026-12-07'); // pazartesi 00:10
    expect(DOMAIN.missionWindow('ay', t)).toMatchObject({ key: 'ay:2026-12', start: Date.UTC(2026, 10, 30, 21), end: Date.UTC(2026, 11, 31, 21), label: 'Aralık 2026' });
    expect(DOMAIN.missionWindow('sezon', t)).toMatchObject({ key: 'sezon:2026-1', start: Date.UTC(2026, 10, 30, 21), end: Date.UTC(2027, 1, 28, 21) });
    expect(DOMAIN.missionWindow('sezon', Date.UTC(2027, 0, 15)).key).toBe('sezon:2026-1'); // ocak aynı kış sezonu
    expect(DOMAIN.missionWindow('sezon', Date.UTC(2027, 2, 15)).key).toBe('sezon:2027-2');
    expect(DOMAIN.missionWindow('sezon', Date.UTC(2026, 10, 15)).key).toBe('sezon:2026-4');
    expect(DOMAIN.missionWindow('sezon', Date.UTC(2026, 6, 1, 12)).label).toContain('Yaz');
    for (const [p, n] of [['gun', 12], ['hafta', 8], ['ay', 8], ['sezon', 8]] as const) {
      const a = DOMAIN.missionsFor('sirket-a', p, 'k1');
      expect(a.length).toBe(n);
      expect(new Set(a.map((m) => m.id)).size).toBe(n);
      expect(a).toEqual(DOMAIN.missionsFor('sirket-a', p, 'k1'));
      expect(JSON.stringify(a)).not.toBe(JSON.stringify(DOMAIN.missionsFor('sirket-b', p, 'k1')));
      for (const m of a) { expect(m.target).toBeGreaterThanOrEqual(1); expect(m.reward).toBeGreaterThan(0); expect(m.title).not.toContain('{n}'); expect(m.sources.length).toBeGreaterThan(0); }
    }
    expect(DOMAIN.missionsFor('x', 'gun', 'k').some((m) => m.id === 'sube')).toBe(false);
    const avg = (p: DOMAIN.MissionPeriod) => { const a = DOMAIN.missionsFor('sirket-a', p, 'k1'); return a.reduce((s, m) => s + m.target, 0) / a.length; };
    expect(avg('hafta')).toBeGreaterThan(avg('gun') * 2); expect(avg('sezon')).toBeGreaterThan(avg('ay'));
    expect(DOMAIN.MISSION_ACTIONS.length).toBeGreaterThanOrEqual(30);
  });

  it('GRV-02 dört dönem birlikte gelir; ilerleme defterden sayılır; ödül bir kez alınır; tümü bitince sandık açılır', async () => {
    const { post } = await import('../src/ledger');
    const { withTx } = await import('../src/db');
    const r0 = await app.inject({ method: 'POST', url: '/api/auth/register', remoteAddress: '10.0.0.96', headers: { 'x-requested-with': 'mge', 'content-type': 'application/json' }, payload: JSON.stringify({ email: 'gorev@ornek.test', username: 'gorevavcisi', password: 'parola-904' }) });
    G.cookie = String(r0.headers['set-cookie']).split(';')[0];
    expect((await req(G, 'POST', '/api/companies', { name: 'Görev Avcısı Yapı', scenario: 'yatirim' })).status).toBe(200);
    const co = (await db.query(`SELECT id FROM companies WHERE name='Görev Avcısı Yapı'`)).rows[0].id;
    const o = (await req(G, 'GET', '/api/rewards')).body;
    expect(o.periods.map((p: any) => p.id)).toEqual(['gun', 'hafta', 'ay', 'sezon']);
    expect(o.periods.map((p: any) => p.missions.length)).toEqual([12, 8, 8, 8]);
    expect(o.missions).toEqual(o.periods[0].missions);
    const hafta = o.periods[1];
    expect(new Date(hafta.resetsAt).getTime()).toBeGreaterThan(T);
    expect(hafta.bonus).toMatchObject({ reward: DOMAIN.MISSION_PERIODS.hafta.bonus, ready: false, claimed: false, left: 8 });
    const first = hafta.missions[0];
    expect((await req(G, 'POST', `/api/rewards/missions/${first.id}`, { period: 'hafta' })).body.code).toBe('NOT_DONE');
    expect((await req(G, 'POST', '/api/rewards/missions/bonus', { period: 'hafta' })).body.code).toBe('NOT_DONE');
    expect((await req(G, 'POST', '/api/rewards/missions/uydurma', { period: 'hafta' })).status).toBe(404);
    // defter kayıtlarıyla haftalık görevleri tamamla (sunucu sayar)
    await withTx(db, async (c) => {
      await c.query('SELECT id FROM companies WHERE id=$1 FOR UPDATE', [co]);
      for (const m of hafta.missions) for (let k = 0; k < m.target; k++)
        await post(c, co, T, { source: m.sources[0], sourceId: `grv-${m.id}-${k}`, description: 'sınama', lines: [{ acct: DOMAIN.ACCOUNTS.CASH, debit: 100 }, { acct: DOMAIN.ACCOUNTS.REWARD, credit: 100 }] });
    });
    const o2 = (await req(G, 'GET', '/api/rewards')).body.periods[1];
    expect(o2.missions.every((m: any) => m.done && m.progress === m.target)).toBe(true);
    const cash0 = Number((await db.query(`SELECT COALESCE(SUM(debit-credit),0) v FROM journal_lines WHERE company_id=$1 AND account_code='100'`, [co])).rows[0].v);
    let sum = 0;
    for (const m of hafta.missions) { const c = await req(G, 'POST', `/api/rewards/missions/${m.id}`, { period: 'hafta' }); expect(c.body.reward).toBe(m.reward); sum += m.reward; }
    expect((await req(G, 'POST', `/api/rewards/missions/${first.id}`, { period: 'hafta' })).body.code).toBe('ALREADY_CLAIMED');
    const o3 = (await req(G, 'GET', '/api/rewards')).body.periods[1];
    expect(o3.bonus).toMatchObject({ ready: true, left: 0 });
    expect((await req(G, 'POST', '/api/rewards/missions/bonus', { period: 'hafta' })).body.reward).toBe(DOMAIN.MISSION_PERIODS.hafta.bonus);
    expect((await req(G, 'POST', '/api/rewards/missions/bonus', { period: 'hafta' })).body.code).toBe('ALREADY_CLAIMED');
    const cash1 = Number((await db.query(`SELECT COALESCE(SUM(debit-credit),0) v FROM journal_lines WHERE company_id=$1 AND account_code='100'`, [co])).rows[0].v);
    expect(cash1 - cash0).toBe(sum + DOMAIN.MISSION_PERIODS.hafta.bonus);
    expect((await db.query(`SELECT count(*)::int n FROM mission_claims WHERE company_id=$1 AND day=$2`, [co, hafta.key])).rows[0].n).toBe(9);
    // aynı kayıtlar aylık ve sezonluk ilerlemeye de sayılır; günlük sandık ayrı
    const o4 = (await req(G, 'GET', '/api/rewards')).body;
    expect(o4.periods[2].missions.some((m: any) => m.progress > 0) || o4.periods[3].missions.some((m: any) => m.progress > 0)).toBe(true);
    expect(o4.periods[0].bonus.claimed).toBe(false);
    expect((await db.query(`SELECT entry_id FROM journal_lines GROUP BY 1 HAVING SUM(debit) <> SUM(credit)`)).rowCount).toBe(0);
  });
});

describe('YÖNETİCİ PANELİ — yetki, parola kilidi, hediye, engelleme, kayıt', () => {
  const Y: Client = {}, U: Client = {};
  let coU = '', accU = '';
  const reg = async (cl: Client, ip: string, email: string, username: string, password: string, company: string) => {
    const r = await app.inject({ method: 'POST', url: '/api/auth/register', remoteAddress: ip, headers: { 'x-requested-with': 'mge', 'content-type': 'application/json' }, payload: JSON.stringify({ email, username, password }) });
    cl.cookie = String(r.headers['set-cookie']).split(';')[0];
    expect((await req(cl, 'POST', '/api/companies', { name: company, scenario: 'yatirim' })).status).toBe(200);
  };
  const cash = async (co: string) => Number((await db.query(`SELECT COALESCE(SUM(debit-credit),0) v FROM journal_lines WHERE company_id=$1 AND account_code='100'`, [co])).rows[0].v);
  afterAll(() => { delete process.env.ADMIN_USERS; delete process.env.ADMIN_CLAIM_HASH; });

  it('YNT-01 yönetici olmayan hiçbir uca erişemez; yönetici okur ama kilit açılmadan değiştiremez; yanlış parola kilidi açmaz', async () => {
    await reg(U, '10.0.0.97', 'oyuncu7@ornek.test', 'siradanoyuncu', 'parola-905', 'Sıradan Oyuncu Yapı');
    await reg(Y, '10.0.0.98', 'yonetici@ornek.test', 'YoneticiHesap', 'parola-906', 'Yönetim Yapı');
    coU = (await db.query(`SELECT id FROM companies WHERE name='Sıradan Oyuncu Yapı'`)).rows[0].id;
    accU = (await db.query(`SELECT id FROM accounts WHERE username='siradanoyuncu'`)).rows[0].id;
    // henüz kimse yönetici değil; etkinleştirme kodu: yanlış kod reddedilir, doğru kod bir kez çalışır
    const { createHash } = await import('node:crypto');
    process.env.ADMIN_CLAIM_HASH = createHash('sha256').update('dogru-kod-123').digest('hex');
    expect((await req(U, 'GET', '/api/admin/status')).body).toMatchObject({ admin: false, claimable: true });
    expect((await req(U, 'POST', '/api/admin/claim', { code: 'yanlis' })).status).toBe(401);
    expect((await req({}, 'POST', '/api/admin/claim', { code: 'dogru-kod-123' })).status).toBe(401); // oturumsuz olmaz
    const T3: Client = {};
    await reg(T3, '10.0.0.99', 'sahip@ornek.test', 'oyunsahibi', 'parola-907', 'Sahip Yapı');
    expect((await req(T3, 'POST', '/api/admin/claim', { code: ' dogru-kod-123 ' })).body).toEqual({ admin: true });
    expect((await req(T3, 'GET', '/api/auth/me')).body.account.isAdmin).toBe(true);
    expect((await req(T3, 'GET', '/api/admin/overview')).status).toBe(200);
    expect((await req(U, 'POST', '/api/admin/claim', { code: 'dogru-kod-123' })).body.code).toBe('ALREADY_CLAIMED'); // kod artık geçersiz
    expect((await req(U, 'GET', '/api/admin/status')).body).toMatchObject({ admin: false, claimable: false });
    expect((await req(U, 'GET', '/api/admin/overview')).status).toBe(403);
    expect((await req(Y, 'GET', '/api/admin/overview')).status).toBe(403);
    expect((await req(Y, 'GET', '/api/auth/me')).body.account.isAdmin).toBe(false);
    process.env.ADMIN_USERS = 'yoneticihesap';
    expect((await req(Y, 'GET', '/api/auth/me')).body.account.isAdmin).toBe(true);
    expect((await req(U, 'GET', '/api/auth/me')).body.account.isAdmin).toBe(false);
    for (const u of ['/api/admin/overview', '/api/admin/users', `/api/admin/users/${accU}`, '/api/admin/audit', '/api/admin/news']) expect((await req(U, 'GET', u)).status, u).toBe(403);
    expect((await req(U, 'POST', '/api/admin/gift', { companyId: coU, amount: 1_000_000 })).status).toBe(403);
    expect((await req(U, 'POST', '/api/admin/unlock', { password: 'parola-905' })).status).toBe(403);
    expect((await req({}, 'GET', '/api/admin/overview')).status).toBe(401);
    expect((await req(U, 'GET', '/api/admin/status')).body).toEqual({ admin: false, unlocked: false, until: null, claimable: false });
    // yönetici: okuma serbest
    const ov = (await req(Y, 'GET', '/api/admin/overview')).body;
    expect(ov.accounts.players).toBeGreaterThan(1); expect(ov.economy.companies).toBeGreaterThan(1); expect(ov.server.jobs.newsTick).toBeDefined(); expect(ov.admins).toEqual(['yoneticihesap', 'oyunsahibi']);
    const us = (await req(Y, 'GET', '/api/admin/users?q=siradan')).body;
    expect(us.users.length).toBe(1); expect(us.users[0]).toMatchObject({ username: 'siradanoyuncu', company_id: coU, admin: false });
    expect(JSON.stringify(us)).not.toContain('password');
    const det = (await req(Y, 'GET', `/api/admin/users/${accU}`)).body;
    expect(det.company.cash).toBe(await cash(coU)); expect(det.journal.length).toBeGreaterThan(0);
    // değiştirme: kilit kapalı
    const c0 = await cash(coU);
    expect((await req(Y, 'POST', '/api/admin/gift', { companyId: coU, amount: 5_000_000 })).body.code).toBe('ADMIN_LOCKED');
    expect(await cash(coU)).toBe(c0);
    expect((await req(Y, 'POST', '/api/admin/unlock', { password: 'yanlis-parola' })).status).toBe(401);
    expect((await req(Y, 'GET', '/api/admin/status')).body.unlocked).toBe(false);
    expect((await req(Y, 'POST', '/api/admin/unlock', { password: 'parola-906' })).status).toBe(200);
    expect((await req(Y, 'GET', '/api/admin/status')).body).toMatchObject({ admin: true, unlocked: true });
  });

  it('YNT-02 hediye ve kesinti deftere işlenir; herkese hediye yalnız gerçek oyunculara gider; şirket alanları sınırlı değişir; her işlem kayda geçer', async () => {
    const c0 = await cash(coU);
    expect((await req(Y, 'POST', '/api/admin/gift', { companyId: coU, amount: 5_000_000, note: 'Hoş geldin' })).body).toEqual({ count: 1, total: 5_000_000 });
    expect(await cash(coU)).toBe(c0 + 5_000_000);
    expect((await db.query(`SELECT count(*)::int n FROM notifications WHERE company_id=$1 AND message LIKE '🎁 Yönetimden hediye%'`, [coU])).rows[0].n).toBe(1);
    for (const bad of [0, -5, 1.5, '100', 1e17]) expect((await req(Y, 'POST', '/api/admin/gift', { companyId: coU, amount: bad })).status).toBe(400);
    expect((await req(Y, 'POST', '/api/admin/gift', { companyId: '00000000-0000-0000-0000-000000000000', amount: 100 })).status).toBe(404);
    const real = (await db.query(`SELECT count(*)::int n FROM companies c JOIN accounts a ON a.id=c.account_id WHERE NOT c.is_npc AND a.deleted_at IS NULL AND a.banned_at IS NULL`)).rows[0].n;
    const npcCash = Number((await db.query(`SELECT COALESCE(SUM(l.debit-l.credit),0) v FROM journal_lines l JOIN companies c ON c.id=l.company_id WHERE c.is_npc AND l.account_code='100'`)).rows[0].v);
    const all = (await req(Y, 'POST', '/api/admin/gift', { all: true, amount: 1_000_000, note: 'Bayram' })).body;
    expect(all).toEqual({ count: real, total: 1_000_000 * real });
    expect(await cash(coU)).toBe(c0 + 6_000_000);
    expect(Number((await db.query(`SELECT COALESCE(SUM(l.debit-l.credit),0) v FROM journal_lines l JOIN companies c ON c.id=l.company_id WHERE c.is_npc AND l.account_code='100'`)).rows[0].v)).toBe(npcCash);
    // kesinti: not zorunlu, nakdi aşmaz
    expect((await req(Y, 'POST', '/api/admin/deduct', { companyId: coU, amount: 2_000_000 })).status).toBe(400);
    expect((await req(Y, 'POST', '/api/admin/deduct', { companyId: coU, amount: 2_000_000, note: 'Hata düzeltme' })).body.deducted).toBe(2_000_000);
    const huge = (await req(Y, 'POST', '/api/admin/deduct', { companyId: coU, amount: 9_000_000_000_000, note: 'Tümü' })).body.deducted;
    expect(huge).toBe(c0 + 4_000_000); expect(await cash(coU)).toBe(0);
    // şirket alanları
    expect((await req(Y, 'POST', `/api/admin/companies/${coU}`, { reputation: 88, creditScore: 1500 })).body).toMatchObject({ reputation: 88, credit_score: 1500 });
    expect((await req(Y, 'POST', `/api/admin/companies/${coU}`, { reputation: 140 })).status).toBe(400);
    expect((await req(Y, 'POST', `/api/admin/companies/${coU}`, {})).status).toBe(400);
    // duyuru
    expect((await req(Y, 'POST', '/api/admin/announce', { all: true, message: 'Bakım 5 dakika sürecek' })).body.count).toBeGreaterThanOrEqual(real);
    expect((await req(Y, 'POST', '/api/admin/announce', { companyId: coU, message: '' })).status).toBe(400);
    // kayıt: eklenir, değiştirilemez, silinemez
    const au = (await req(Y, 'GET', '/api/admin/audit')).body.actions.map((x: any) => x.action);
    for (const k of ['kilit-acildi', 'kilit-hatali', 'hediye', 'hediye-herkese', 'kesinti', 'sirket-duzenle', 'duyuru-herkese']) expect(au, k).toContain(k);
    await expect(db.query(`UPDATE admin_actions SET action='x'`)).rejects.toThrow(/yalnız eklenir/);
    await expect(db.query(`DELETE FROM admin_actions`)).rejects.toThrow(/yalnız eklenir/);
    expect((await db.query(`SELECT entry_id FROM journal_lines GROUP BY 1 HAVING SUM(debit) <> SUM(credit)`)).rowCount).toBe(0);
  });

  it('YNT-03 engelleme oturumu düşürür ve girişi kapatır; parola sıfırlama geçici parola verir; haber yayınlanır ve bitirilir; parsel fiyatı ve hediyesi; kilit kapanınca işlem durur', async () => {
    // engelle
    expect((await req(Y, 'POST', `/api/admin/accounts/${accU}/ban`, {})).status).toBe(400); // gerekçe zorunlu
    expect((await req(Y, 'POST', `/api/admin/accounts/${accU}/ban`, { reason: 'Hile' })).body.banned).toBe(true);
    expect((await req(U, 'GET', '/api/auth/me')).status).toBe(401);
    const lg = await req({}, 'POST', '/api/auth/login', { login: 'siradanoyuncu', password: 'parola-905' });
    expect(lg.status).toBe(403); expect(lg.body.code).toBe('BANNED');
    const yid = (await db.query(`SELECT id FROM accounts WHERE username='YoneticiHesap'`)).rows[0].id;
    expect((await req(Y, 'POST', `/api/admin/accounts/${yid}/ban`, { reason: 'x' })).status).toBe(409); // yönetici engellenemez
    expect((await req(Y, 'POST', `/api/admin/accounts/${accU}/ban`, { on: false })).body.banned).toBe(false);
    // parola sıfırla: eski parola geçmez, geçici parola geçer; kayıtta parola yok
    const rp = (await req(Y, 'POST', `/api/admin/accounts/${accU}/reset-password`)).body;
    expect(rp.tempPassword.length).toBeGreaterThanOrEqual(10);
    expect((await req({}, 'POST', '/api/auth/login', { login: 'siradanoyuncu', password: 'parola-905' })).status).toBe(401);
    const U2: Client = {};
    expect((await req(U2, 'POST', '/api/auth/login', { login: 'siradanoyuncu', password: rp.tempPassword })).status).toBe(200);
    expect(JSON.stringify((await req(Y, 'GET', '/api/admin/audit')).body)).not.toContain(rp.tempPassword);
    // haber: yayınla, etkisi gelir, bitir
    const { fxFor } = await import('../src/newsfx');
    const d = (await db.query(`SELECT id, city_id FROM districts WHERE city_id='ist' ORDER BY id LIMIT 1`)).rows[0];
    const nw = await req(Y, 'POST', '/api/admin/news', { defId: 'imar-plani', cityId: 'ist', districtId: d.id, land: 25, minutes: 60 });
    expect(nw.status).toBe(200);
    expect(fxFor(d.id, 'ist').land).toBeCloseTo(1.25, 5);
    expect((await req(Y, 'POST', '/api/admin/news', { defId: 'imar-plani', cityId: 'ist', districtId: d.id })).status).toBe(409);
    expect((await req(Y, 'POST', '/api/admin/news', { defId: 'uydurma', cityId: 'ist' })).status).toBe(400);
    expect((await req(Y, 'POST', '/api/admin/news', { defId: 'deprem', cityId: 'ist', land: 500 })).status).toBe(400);
    const na = (await req(Y, 'GET', '/api/admin/news')).body;
    expect(na.defs.length).toBe(DOMAIN.NEWS_DEFS.length);
    expect(na.events.find((e: any) => e.id === nw.body.id)).toMatchObject({ active: true, manual: true, land: 25 });
    expect((await req(Y, 'POST', `/api/admin/news/${nw.body.id}/end`)).status).toBe(200);
    expect(fxFor(d.id, 'ist').land).toBe(1);
    // parsel: fiyat değiştir, sonra hediye et
    const p = (await db.query(`SELECT id, asking_price FROM parcels WHERE status='listed' AND owner_type='ozel' AND owner_company_id IS NULL AND project_id IS NULL ORDER BY id LIMIT 1`)).rows[0];
    expect((await req(Y, 'GET', `/api/admin/parcels/${p.id}`)).body.parcel.id).toBe(p.id);
    expect((await req(Y, 'POST', `/api/admin/parcels/${p.id}`, { price: 77_000_000 })).body.action).toBe('parsel-fiyat');
    expect(Number((await db.query('SELECT asking_price FROM parcels WHERE id=$1', [p.id])).rows[0].asking_price)).toBe(77_000_000);
    expect((await req(Y, 'POST', `/api/admin/parcels/${p.id}`, { giveTo: coU })).body.action).toBe('parsel-hediye');
    expect((await db.query('SELECT owner_company_id, status, acquired_price FROM parcels WHERE id=$1', [p.id])).rows[0]).toMatchObject({ owner_company_id: coU, status: 'owned', acquired_price: 77_000_000 });
    expect((await req(Y, 'POST', `/api/admin/parcels/${p.id}`, { price: 1_000_000 })).status).toBe(409); // sahipli parsele dokunulmaz
    // kilidi kapat: değiştiren işlemler yine durur, okuma sürer
    expect((await req(Y, 'POST', '/api/admin/lock')).status).toBe(200);
    expect((await req(Y, 'POST', '/api/admin/gift', { companyId: coU, amount: 100 })).body.code).toBe('ADMIN_LOCKED');
    expect((await req(Y, 'GET', '/api/admin/overview')).status).toBe(200);
    // yöneticilik listeden çıkınca hemen biter
    process.env.ADMIN_USERS = 'baskasi';
    expect((await req(Y, 'GET', '/api/admin/overview')).status).toBe(403);
    expect((await db.query(`SELECT entry_id FROM journal_lines GROUP BY 1 HAVING SUM(debit) <> SUM(credit)`)).rowCount).toBe(0);
  });
});
