/**
 * Sunucu otoriteli oyun servisleri. Her para hareketi defterden geçer; şirket satırı kilidi ile seri hale gelir.
 * Kilit sırası: şirket → satış kuyruğu → proje → parsel/daire/müşteri.
 */
import { ACCOUNTS, ASSET_ACCOUNTS, LIABILITY_ACCOUNTS, INCOME_ACCOUNTS, EXPENSE_ACCOUNTS, CITIES, COUNTRIES, COUNTRY, DISTRICTS, BANK, DomainError, branchLimits, PERMIT_MS, SALES, SCENARIOS, CONTRACTORS, checkDesign, decideOffer, defaultDesign, estimateCost, gameDay, generateUnits, generateWbs, makeLead, onSlotFreed, projectQuality, queueArrivals, unitMarketValue, effects, roleSkill, dailyRent, type DesignInput, type ParcelGeom, type StaffRole, srng, looksLikeNpcName } from '@mge/domain';
import { WORLD_ID, withTx, type Db, type Tx } from './db';
import { districtDef } from './trgeo';
import { settleLand } from './landcore';
import { adjustScore, bankDay, scoreDays } from './bankcore';
import { finishRepairs, garageDay } from './garagecore';
import { strayDay } from './straycore';
import { balance, balances, cashOf, post, statements } from './ledger';
import { perk } from './diploma';
import { feed } from './worldfeed';
import { accrueFacilitiesDay, settleProduction } from './production';
import { settleContracts } from './contracts';

export interface Ctx {
  db: Db; now: () => number; timeFactor: number; /** NPC şirket sayısı (0/boş = kapalı) */ npcCount?: number; /** haber üretimi açık mı */ newsOn?: boolean;
  /** gerçek sokak verisi sağlayıcısı: varsa parseller sokaklara oturtulur, yoksa eski üreteç kullanılır */ streets?: import('./streets').StreetProvider | null;
  /** yalnız önizleme ucu için sağlayıcı (üretim kapalıyken doğrulama) */ streetsPreview?: import('./streets').StreetProvider | null;
}

import { NO_FX } from '@mge/domain';
import { fxFor, newsPrice } from './newsfx';
const iso = (ms: number) => new Date(ms).toISOString();
const ms = (d: Date | string | null) => (d ? new Date(d).getTime() : null);
export const STEP = 100_000; // 1.000 ₺ fiyat adımı (minor)

// ---------- yardımcılar ----------
export async function companyOf(c: Tx, accountId: string, lock = false) {
  const r = await c.query(`SELECT * FROM companies WHERE world_id=$1 AND account_id=$2 ${lock ? 'FOR UPDATE' : ''}`, [WORLD_ID, accountId]);
  if (!r.rowCount) throw new DomainError('NO_COMPANY', 'Önce şirket kur', 404);
  return r.rows[0];
}
export async function notify(c: Tx, companyId: string, severity: 'bilgi' | 'firsat' | 'dikkat' | 'kritik', message: string, ref?: string, dedupe?: string) {
  await c.query('INSERT INTO notifications(company_id,severity,message,ref,dedupe_key) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (company_id,dedupe_key) DO NOTHING', [companyId, severity, message, ref ?? null, dedupe ?? null]);
}
function parcelGeom(p: any): ParcelGeom {
  return { areaM2: Number(p.area_m2), frontageM: Number(p.frontage_m), depthM: Number(p.depth_m), kaks: Number(p.kaks), taks: Number(p.taks), maxFloors: p.max_floors, zoning: p.zoning, groundRisk: p.ground_risk };
}
/** İlçe/semt tanımı, yürürlükteki haberlerin etkisiyle (daire değeri, arsa değeri, inşaat maliyeti, talep). */
export const districtOf = (id: string) => {
  const d = districtDef(id), fx = fxFor(id, d.cityId);
  return fx === NO_FX ? d : { ...d, saleM2: Math.round(d.saleM2 * fx.sale), landM2: Math.round(d.landM2 * fx.land), buildM2: Math.round(d.buildM2 * fx.build), demand: d.demand * fx.demand };
};
export const countryOfCity = (cityId: string) => COUNTRIES.find((k) => k.code === CITIES.find((c) => c.id === cityId)!.countryCode)!;

export async function idem<T>(c: Tx, companyId: string, kind: string, key: string | undefined, payload: unknown, fn: () => Promise<T>): Promise<T> {
  if (!key) return fn();
  if (key.length > 100) throw new DomainError('VALIDATION', 'Idempotency anahtarı çok uzun');
  const h = JSON.stringify(payload ?? null);
  const ex = await c.query('SELECT request_hash,response FROM idempotency_keys WHERE company_id=$1 AND kind=$2 AND key=$3', [companyId, kind, key]);
  if (ex.rowCount) {
    if (ex.rows[0].request_hash !== h) throw new DomainError('IDEMPOTENCY_MISMATCH', 'Aynı işlem anahtarı farklı içerikle kullanıldı', 409);
    return ex.rows[0].response as T;
  }
  const res = await fn();
  await c.query('INSERT INTO idempotency_keys(company_id,kind,key,request_hash,response) VALUES ($1,$2,$3,$4,$5)', [companyId, kind, key, h, JSON.stringify(res ?? null)]);
  return res;
}

/** Şube (ülke) kaydı; yoksa null. */
export async function branchOf(c: Tx | Db, companyId: string, countryCode: string) {
  return (await c.query('SELECT * FROM branches WHERE company_id=$1 AND country_code=$2', [companyId, countryCode])).rows[0] ?? null;
}
export async function requireBranch(c: Tx, co: any, countryCode: string) {
  const b = await branchOf(c, co.id, countryCode);
  if (!b) {
    const k = COUNTRY[countryCode];
    const r = k.openRequirement;
    throw new DomainError('BRANCH_REQUIRED', `${k.flag} ${k.name} için önce şube açmalısın (Ülkeler ekranı: ${r.deliveredProjects} teslim, ${r.reputation} itibar)`, 403);
  }
  return b;
}
/** Projenin bulunduğu ülkedeki şube itibarı (0..1). */
export async function projectReputation(c: Tx, companyId: string, projectId: string) {
  const r = await c.query(`SELECT b.reputation FROM projects p JOIN parcels pa ON pa.id=p.parcel_id JOIN cities ci ON ci.id=pa.city_id JOIN branches b ON b.company_id=p.company_id AND b.country_code=ci.country_code WHERE p.id=$1 AND p.company_id=$2`, [projectId, companyId]);
  return (r.rows[0]?.reputation ?? 50) / 100;
}
/** Ülkedeki aktif proje ve tesis sayısı, başlangıç limitleriyle. */
export async function branchUsage(c: Tx | Db, co: any, countryCode: string) {
  const b = await branchOf(c, co.id, countryCode);
  const projects = Number((await c.query(`SELECT count(*) FROM projects p JOIN parcels pa ON pa.id=p.parcel_id JOIN cities ci ON ci.id=pa.city_id WHERE p.company_id=$1 AND ci.country_code=$2 AND p.status NOT IN ('completed','cancelled')`, [co.id, countryCode])).rows[0].count);
  const facilities = Number((await c.query(`SELECT count(*) FROM facilities WHERE company_id=$1 AND country_code=$2 AND status<>'closed'`, [co.id, countryCode])).rows[0].count);
  const limits = branchLimits(countryCode === co.home_country, b?.delivered ?? 0);
  return { branch: b, projects, facilities, limits };
}

/** Şirketin roldeki etkin beceri puanı (0..100). */
export async function staffSkill(c: Tx | Db, companyId: string, role: StaffRole): Promise<number> {
  const r = await c.query('SELECT skill FROM employees WHERE company_id=$1 AND role=$2 AND fired_at IS NULL', [companyId, role]);
  return roleSkill(r.rows.map((x: any) => x.skill));
}

// ---------- şirket ----------
export async function createCompany(ctx: Ctx, accountId: string, b: any, opts: { npc?: boolean } = {}) {
  const name = String(b?.name ?? '').trim();
  const short = String(b?.shortName ?? name.slice(0, 4)).trim().toUpperCase().slice(0, 5);
  const color = /^#[0-9a-fA-F]{6}$/.test(b?.color) ? b.color : '#e8762b';
  const sc = SCENARIOS.find((s) => s.id === b?.scenario) ?? SCENARIOS[0];
  if (name.length < 3 || name.length > 40) throw new DomainError('VALIDATION', 'Şirket adı 3–40 karakter olmalı', 400, { name: '3–40 karakter' });
  if (!opts.npc && looksLikeNpcName(name)) throw new DomainError('VALIDATION', 'Şirket adında "NPC" kullanılamaz (bu etiket yapay şirketlere ayrılmıştır)', 400, { name: 'NPC etiketi kullanılamaz' });
  if (/zootopia|disney/i.test(name)) throw new DomainError('VALIDATION', 'Bu ad tescilli bir markayı çağrıştırıyor; başka bir ad seç', 400, { name: 'Tescilli marka adı kullanılamaz' });
  const now = ctx.now();
  return withTx(ctx.db, async (c) => {
    const ex = await c.query('SELECT 1 FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId]);
    if (ex.rowCount) throw new DomainError('COMPANY_EXISTS', 'Bu dünyada zaten bir şirketin var', 409);
    let r;
    try {
      r = await c.query(
        `INSERT INTO companies(world_id,account_id,name,short_name,color,scenario,home_country,overhead_day_minor,credit_mult,last_accrual_day)
         VALUES ($1,$2,$3,$4,$5,$6,'TR',$7,$8,$9) RETURNING *`,
        [WORLD_ID, accountId, name, short || 'FRM', color, sc.id, sc.overheadDay, sc.creditMult, gameDay(now)],
      );
    } catch (e: any) {
      if (e?.code === '23505') throw new DomainError('NAME_TAKEN', 'Bu şirket adı alınmış', 409, { name: 'Alınmış' });
      throw e;
    }
    const co = r.rows[0];
    await c.query('INSERT INTO branches(company_id,country_code,reputation,delivered) VALUES ($1,$2,$3,0)', [co.id, co.home_country, co.reputation]);
    await post(c, co.id, now, { source: 'opening', sourceId: co.id, description: `Başlangıç sermayesi (${sc.name})`, lines: [{ acct: ACCOUNTS.CASH, debit: sc.cash }, { acct: ACCOUNTS.EQUITY, credit: sc.cash }] });
    await notify(c, co.id, 'bilgi', 'Şirketin kuruldu. Haritadan bir arsa seçerek ilk projeni başlat.', 'map', 'welcome');
    if (!opts.npc) await feed(c, co.id, 'kurulus', 'kuruldu ve piyasaya girdi', now);
    return co;
  });
}

/** Gün sınırı tahakkukları: genel gider ve kredi faizi. Her gün yalnızca bir kez (defter benzersizliği). */
async function accrue(c: Tx, co: any, now: number) {
  const today = gameDay(now);
  const from = co.last_accrual_day + 1;
  if (from > today) return;
  const to = Math.min(today, from + 24 * 30); // en fazla 30 gerçek günlük toplu catch-up
  const agg: Record<string, number> = {};
  const staff = (await c.query('SELECT * FROM employees WHERE company_id=$1 AND (fired_day IS NULL OR fired_day > $2)', [co.id, from])).rows;
  const rented = (await c.query(`SELECT u.id, u.code, u.rent_day, u.rented_at, p.name FROM units u JOIN projects p ON p.id=u.project_id WHERE p.company_id=$1 AND u.status='rented'`, [co.id])).rows;
  for (let day = from; day <= to; day++) {
    for (const u of rented) {
      if (gameDay(ms(u.rented_at)!) >= day) continue; // kira, kiralamadan sonraki ilk gün başlar
      await post(c, co.id, now, { source: 'rent', sourceId: `${u.id}:${day}`, description: `${u.name} ${u.code} kira geliri (gün ${day})`, lines: [{ acct: ACCOUNTS.CASH, debit: Number(u.rent_day) }, { acct: ACCOUNTS.RENT_REVENUE, credit: Number(u.rent_day) }] });
    }
    await accrueFacilitiesDay(c, co.id, day, now);
    for (const e of staff) {
      if (e.hired_day >= day || (e.fired_day != null && e.fired_day <= day) || e.paid_through_day >= day) continue;
      const sal = Number(e.salary_day);
      const ok = (await cashOf(c, co.id)) >= sal;
      const fresh = await post(c, co.id, now, { source: 'salary', sourceId: `${e.id}:${day}`, description: `${e.name} maaşı (gün ${day})${ok ? '' : ' — ödenemedi, borca yazıldı'}`, lines: [{ acct: ACCOUNTS.SALARY, debit: sal }, { acct: ok ? ACCOUNTS.CASH : ACCOUNTS.PAYABLE, credit: sal }] });
      if (fresh && !ok) {
        await c.query('INSERT INTO payables(company_id,amount,description) VALUES ($1,$2,$3)', [co.id, sal, `${e.name} maaşı (gün ${day})`]);
        await notify(c, co.id, 'kritik', 'Nakit yetersiz: personel maaşı borca yazıldı.', 'finance', `sal-unpaid-${day}`);
      }
    }
    let cash = await cashOf(c, co.id);
    const oh = Number(co.overhead_day_minor);
    if (cash >= oh) await post(c, co.id, now, { source: 'overhead', sourceId: String(day), description: `Ofis ve genel gider (gün ${day})`, lines: [{ acct: ACCOUNTS.OVERHEAD, debit: oh }, { acct: ACCOUNTS.CASH, credit: oh }] });
    else {
      await post(c, co.id, now, { source: 'overhead', sourceId: String(day), description: `Ofis gideri ödenemedi, borca yazıldı (gün ${day})`, lines: [{ acct: ACCOUNTS.OVERHEAD, debit: oh }, { acct: ACCOUNTS.PAYABLE, credit: oh }] });
      await c.query('INSERT INTO payables(company_id,amount,description) VALUES ($1,$2,$3)', [co.id, oh, `Ofis gideri (gün ${day})`]);
      await notify(c, co.id, 'kritik', 'Nakit yetersiz: ofis gideri borca yazıldı. Finans ekranından öde veya kredi kullan.', 'finance', `oh-unpaid-${day}`);
    }
    const loans = (await c.query(`SELECT * FROM loans WHERE company_id=$1 AND outstanding>0 AND status<>'closed'`, [co.id])).rows;
    for (const l of loans) {
      const interest = Math.round((Number(l.outstanding) * Number(l.annual_rate)) / 365);
      if (interest <= 0) continue;
      cash = await cashOf(c, co.id);
      const toCash = cash >= interest;
      await post(c, co.id, now, { source: 'interest', sourceId: `${l.id}:${day}`, description: `Kredi faizi (gün ${day})`, lines: [{ acct: ACCOUNTS.FINANCE, debit: interest }, { acct: toCash ? ACCOUNTS.CASH : ACCOUNTS.INTEREST_PAYABLE, credit: interest }] });
    }
    await bankDay(c, co, day, now, agg);
    await garageDay(c, co, day, now);
    await strayDay(c, co, day, now);
  }
  {
    const st = statements(await balances(c, co.id));
    const liab = Math.max(0, st.liabilities ?? 0), assets = Math.max(1, st.assets ?? 1);
    const hasPay = Number((await c.query('SELECT count(*)::int n FROM payables WHERE company_id=$1 AND paid_at IS NULL', [co.id])).rows[0].n) > 0;
    await scoreDays(c, co, to - from + 1, now, agg, liab / assets, hasPay);
  }
  await c.query('UPDATE companies SET last_accrual_day=$2 WHERE id=$1', [co.id, to]);
  co.last_accrual_day = to;
}

/** Şirketin tüm zamana bağlı süreçlerini sunucu saatine göre yerleştirir. */
export async function settleCompany(ctx: Ctx, companyId: string) {
  const now = ctx.now();
  await withTx(ctx.db, async (c) => {
    const co = (await c.query('SELECT * FROM companies WHERE id=$1 FOR UPDATE', [companyId])).rows[0];
    if (!co) return;
    await settleProduction(c, co.id, now, ctx.timeFactor);
    await settleContracts(c, co, now);
    await settleLand(c, co, now, ctx.timeFactor);
    await finishRepairs(c, co.id, now);
    await accrue(c, co, now);
    const ps = (await c.query(`SELECT * FROM projects WHERE company_id=$1 AND status IN ('permit_pending','construction') ORDER BY created_at FOR UPDATE`, [companyId])).rows;
    for (const p of ps) {
      if (p.status === 'permit_pending' && ms(p.permit_ready_at)! <= now) {
        await c.query(`UPDATE projects SET status='permitted', version=version+1 WHERE id=$1`, [p.id]);
        await notify(c, companyId, 'firsat', `${p.name}: ruhsat onaylandı. İnşaatı başlatabilirsin.`, `project:${p.id}`, `permit-${p.id}`);
      } else if (p.status === 'construction' && !p.blocked_reason) await settleConstruction(c, co, p, now);
    }
  });
}

async function settleConstruction(c: Tx, co: any, p: any, now: number) {
  const tasks = (await c.query('SELECT * FROM wbs_tasks WHERE project_id=$1 ORDER BY seq FOR UPDATE', [p.id])).rows;
  let t = ms(p.settled_at)!;
  const done = new Set(tasks.filter((x) => x.status === 'done').map((x) => x.code));
  const dirty = new Set<any>();
  let blocked: string | null = null;
  for (let guard = 0; guard < 200; guard++) {
    for (const x of tasks) if (x.status === 'blocked' && x.predecessors.every((pr: string) => done.has(pr))) { x.status = 'active'; x.started_at = new Date(t); dirty.add(x); }
    const active = tasks.filter((x) => x.status === 'active');
    if (!active.length || t >= now) break;
    const toNext = Math.min(...active.map((x) => (Number(x.total_work) - Number(x.done_work)) / Number(x.rate)));
    const avail = (now - t) / 1000;
    const step = Math.min(toNext, avail);
    for (const x of active) { x.done_work = Math.min(Number(x.total_work), Number(x.done_work) + step * Number(x.rate)); dirty.add(x); }
    t += step * 1000;
    if (step < toNext) { t = now; break; }
    for (const x of active) {
      if (Number(x.total_work) - Number(x.done_work) > 1e-6) continue;
      x.done_work = Number(x.total_work); x.status = 'done'; x.finished_at = new Date(t); done.add(x.code);
      const cost = Number(x.cost);
      if (cost > 0) {
        const cash = await cashOf(c, co.id);
        if (cash >= cost) await post(c, co.id, t, { source: 'hakedis', sourceId: x.id, projectId: p.id, description: `${p.name}: ${x.name} hakedişi`, lines: [{ acct: ACCOUNTS.WIP, debit: cost }, { acct: ACCOUNTS.CASH, credit: cost }] });
        else {
          const fresh = await post(c, co.id, t, { source: 'hakedis', sourceId: x.id, projectId: p.id, description: `${p.name}: ${x.name} hakedişi (ödenmedi, borç)`, lines: [{ acct: ACCOUNTS.WIP, debit: cost }, { acct: ACCOUNTS.PAYABLE, credit: cost }] });
          if (fresh) await c.query('INSERT INTO payables(company_id,project_id,task_id,amount,description) VALUES ($1,$2,$3,$4,$5)', [co.id, p.id, x.id, cost, `${p.name}: ${x.name} hakedişi`]);
          blocked = 'HAKEDIS_ODENMEDI';
          await notify(c, co.id, 'kritik', `${p.name}: hakediş ödenemedi, taşeron işi durdurdu. Finans ekranından öde.`, 'finance', `blocked-${x.id}`);
        }
      }
    }
    if (blocked) break;
  }
  for (const x of dirty)
    await c.query('UPDATE wbs_tasks SET status=$2, done_work=$3, started_at=$4, finished_at=$5 WHERE id=$1', [x.id, x.status, x.done_work, x.started_at, x.finished_at]);
  const allDone = tasks.every((x) => x.status === 'done');
  await c.query('UPDATE projects SET settled_at=$2, blocked_reason=$3, version=version+1 WHERE id=$1', [p.id, new Date(Math.min(t, now)), blocked]);
  if (allDone && !blocked) await completeProject(c, co, p, Math.max(...tasks.map((x) => ms(x.finished_at)!)));
}

async function completeProject(c: Tx, co: any, p: any, at: number) {
  const design: DesignInput = p.design;
  const parcel = (await c.query('SELECT * FROM parcels WHERE id=$1', [p.parcel_id])).rows[0];
  const dist = districtOf(parcel.district_id);
  const noise = (srng(`quality:${p.id}`)() - 0.5) * 8;
  const q = Math.min(100, Math.round(projectQuality(design, noise) + effects.quality(Number(p.site_skill ?? 0))));
  const wip = Number((await c.query(
    `SELECT COALESCE(SUM(l.debit-l.credit),0)::bigint AS v FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id WHERE e.company_id=$1 AND e.project_id=$2 AND l.account_code=$3`,
    [co.id, p.id, ACCOUNTS.WIP])).rows[0].v);
  const units = (await c.query('SELECT * FROM units WHERE project_id=$1 ORDER BY floor,door FOR UPDATE', [p.id])).rows;
  const totalNet = units.reduce((a, u) => a + Number(u.net_m2), 0);
  let allocated = 0;
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    const basis = i === units.length - 1 ? wip - allocated : Math.round((wip * Number(u.net_m2)) / totalNet);
    allocated += basis;
    const mv = unitMarketValue({ floor: u.floor, netM2: Number(u.net_m2), layout: u.layout, orientation: u.orientation }, design.floors, dist, q);
    await c.query(`UPDATE units SET market_value=$2, list_price=$3, cost_basis=$4, status='unlisted' WHERE id=$1`, [u.id, mv, Math.round(mv / STEP) * STEP, basis]);
  }
  await post(c, co.id, at, { source: 'complete', sourceId: p.id, projectId: p.id, description: `${p.name}: tamamlandı, stoka aktarıldı`, lines: [{ acct: ACCOUNTS.STOCK, debit: wip }, { acct: ACCOUNTS.WIP, credit: wip }] });
  await c.query(`UPDATE projects SET status='ready', completed_at=$2, quality=$3 WHERE id=$1`, [p.id, new Date(at), q]);
  await c.query('INSERT INTO sales_queues(project_id) VALUES ($1) ON CONFLICT DO NOTHING', [p.id]);
  const repDelta = q >= 70 ? 3 : q >= 55 ? 1 : -2;
  await c.query('UPDATE companies SET delivered_projects=delivered_projects+1, reputation=LEAST(100, GREATEST(0, reputation + $2)) WHERE id=$1', [co.id, repDelta]);
  await adjustScore(c, co.id, 'delivered', at);
  await feed(c, co.id, 'teslim', `${dist.name}'de ${design.floors} katlı "${p.name}" projesini teslim etti (kalite ${q})`, at);
  await c.query(`UPDATE branches b SET delivered=delivered+1, reputation=LEAST(100, GREATEST(0, b.reputation + $3)) FROM cities ci WHERE ci.id=$2 AND b.company_id=$1 AND b.country_code=ci.country_code`, [co.id, parcel.city_id, repDelta]);
  await notify(c, co.id, 'firsat', `${p.name} tamamlandı (kalite ${q}). Daireleri fiyatla ve satışa aç.`, `project:${p.id}`, `done-${p.id}`);
}

// ---------- arsa ----------
async function buyParcelTx(c: Tx, co: any, parcelId: string, price: number | null, now: number) {
  const p = (await c.query('SELECT * FROM parcels WHERE id=$1 AND world_id=$2 FOR UPDATE', [parcelId, WORLD_ID])).rows[0];
  if (!p) throw new DomainError('NOT_FOUND', 'Parsel bulunamadı', 404);
  if (p.status !== 'listed') throw new DomainError('PARCEL_NOT_AVAILABLE', p.owner_company_id === co.id ? 'Bu parsel zaten senin' : 'Bu parsel satışta değil', 409);
  const country = countryOfCity(p.city_id);
  await requireBranch(c, co, country.code);
  const amount = price ?? newsPrice(p.asking_price, p.district_id, p.city_id);
  const cash = await cashOf(c, co.id);
  if (cash < amount) throw new DomainError('INSUFFICIENT_CASH', 'Nakit yetersiz', 409);
  await post(c, co.id, now, { source: 'parcel-buy', sourceId: p.id, description: `Arsa alımı: ${p.no}`, lines: [{ acct: ACCOUNTS.LAND, debit: amount }, { acct: ACCOUNTS.CASH, credit: amount }] });
  await c.query(`UPDATE parcels SET owner_company_id=$2, status='owned', acquired_price=$3, version=version+1 WHERE id=$1`, [p.id, co.id, amount]);
  await feed(c, co.id, 'arsa', `${districtOf(p.district_id).name}'de ${Math.round(Number(p.area_m2)).toLocaleString('tr-TR')} m² arsa aldı`, now);
  return { parcelId: p.id, price: amount };
}

export async function buyParcel(ctx: Ctx, accountId: string, parcelId: string, idemKey?: string) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    return idem(c, co.id, 'parcel-buy', idemKey, { parcelId }, () => buyParcelTx(c, co, parcelId, null, ctx.now()));
  });
}

/** Pazarlık: satıcının gizli taban fiyatına göre deterministik karar. Aynı teklif aynı sonucu verir. */
export async function offerParcel(ctx: Ctx, accountId: string, parcelId: string, amount: unknown) {
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount <= 0) throw new DomainError('INVALID_AMOUNT', 'Geçersiz teklif');
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const p = (await c.query('SELECT * FROM parcels WHERE id=$1 FOR UPDATE', [parcelId])).rows[0];
    if (!p || p.status !== 'listed') throw new DomainError('PARCEL_NOT_AVAILABLE', 'Bu parsel satışta değil', 409);
    const prev = (await c.query('SELECT * FROM parcel_offers WHERE parcel_id=$1 AND company_id=$2 AND amount=$3', [parcelId, co.id, amount])).rows[0];
    let outcome: string, counter: number | null = null;
    if (prev) { outcome = prev.outcome; counter = prev.counter_amount; }
    else {
      const ask = newsPrice(p.asking_price, p.district_id, p.city_id), reserve = newsPrice(p.reserve_price, p.district_id, p.city_id);
      if (amount >= reserve) outcome = 'accepted';
      else if (amount >= ask * 0.82) { outcome = 'countered'; counter = Math.max(reserve, Math.round((amount + ask) / 2 / 10000) * 10000); }
      else outcome = 'rejected';
      await c.query('INSERT INTO parcel_offers(parcel_id,company_id,amount,outcome,counter_amount) VALUES ($1,$2,$3,$4,$5)', [parcelId, co.id, amount, outcome, counter]);
    }
    if (outcome === 'accepted') { const r = await buyParcelTx(c, co, parcelId, amount, ctx.now()); return { outcome, ...r }; }
    return { outcome, counter, message: outcome === 'countered' ? 'Satıcı karşı teklif verdi' : 'Satıcı teklifi çok düşük buldu' };
  });
}

export async function acceptParcelCounter(ctx: Ctx, accountId: string, parcelId: string, counter: number) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const ok = await c.query(`SELECT 1 FROM parcel_offers WHERE parcel_id=$1 AND company_id=$2 AND outcome='countered' AND counter_amount=$3`, [parcelId, co.id, counter]);
    if (!ok.rowCount) throw new DomainError('NO_COUNTER', 'Geçerli bir karşı teklif yok', 409);
    return buyParcelTx(c, co, parcelId, counter, ctx.now());
  });
}

// ---------- proje / tasarım / ruhsat / inşaat ----------
export async function createProject(ctx: Ctx, accountId: string, parcelId: string, name?: string) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const p = (await c.query('SELECT * FROM parcels WHERE id=$1 FOR UPDATE', [parcelId])).rows[0];
    if (!p || p.owner_company_id !== co.id) throw new DomainError('NOT_OWNER', 'Bu parsel senin değil', 403);
    if (p.status !== 'owned') throw new DomainError('PARCEL_IN_PROJECT', 'Bu parselde aktif bir proje var', 409);
    const usage = await branchUsage(c, co, countryOfCity(p.city_id).code);
    if (usage.projects >= usage.limits.projects) throw new DomainError('BRANCH_LIMIT', `Bu ülkede aynı anda en çok ${usage.limits.projects} proje yürütebilirsin; teslim ettikçe sınır artar`, 409);
    const onMarket = await c.query(`SELECT 1 FROM market_listings WHERE parcel_id=$1 AND status='active'`, [p.id]);
    if (onMarket.rowCount) throw new DomainError('PARCEL_ON_MARKET', 'Parsel pazarda satışta; önce ilanı kaldır', 409);
    const onAuction = await c.query(`SELECT 1 FROM auctions WHERE item_type='parcel' AND item_ref=$1 AND status='active'`, [p.id]);
    if (onAuction.rowCount) throw new DomainError('PARCEL_ON_MARKET', 'Parsel mezatta; önce ilanı geri çek', 409);
    if (p.zoning === 'sanayi') throw new DomainError('INVALID_ZONING', 'Sanayi parselinde konut projesi yapılamaz (fabrikalar A5 fazında)', 409);
    if (p.zoning === 'tarim' || p.zoning === 'mera') throw new DomainError('NO_ZONING', 'İmarsız arazi: bina yapılamaz. Önce parsel panelinden imar planı değişikliği başvurusu yap.', 409);
    if (p.zoning === 'park' || p.owner_type === 'hazine') throw new DomainError('INVALID_ZONING', 'Bu alan kamuya ait; bina yapılamaz', 409);
    const busyLand = await c.query(`SELECT 1 FROM plantings WHERE parcel_id=$1 AND status IN ('growing','ready') UNION ALL SELECT 1 FROM land_applications WHERE parcel_id=$1 AND status='pending'`, [p.id]);
    if (busyLand.rowCount) throw new DomainError('LAND_BUSY', 'Parselde ekili ürün veya süren bir başvuru var', 409);
    const geom = parcelGeom(p);
    const design = defaultDesign(geom);
    const check = checkDesign(design, geom);
    const nm = String(name ?? '').trim().slice(0, 40) || `${districtOf(p.district_id).name} Konutları`;
    const r = await c.query(`INSERT INTO projects(company_id,parcel_id,name,status,design,design_valid) VALUES ($1,$2,$3,'draft',$4,$5) RETURNING *`, [co.id, p.id, nm, design, check.valid]);
    await c.query(`UPDATE parcels SET status='in_project', project_id=$2, version=version+1 WHERE id=$1`, [p.id, r.rows[0].id]);
    return r.rows[0];
  });
}

function sanitizeDesign(b: any): DesignInput {
  return {
    floors: Number(b?.floors), footprintM2: Number(b?.footprintM2), unitsPerFloor: Number(b?.unitsPerFloor),
    layout: b?.layout, finish: b?.finish, concrete: b?.concrete, contractor: b?.contractor,
    style: ['modern', 'klasik', 'minimal'].includes(b?.style) ? b.style : 'modern',
  };
}

export async function ownProject(c: Tx, accountId: string, projectId: string, lock = true) {
  const co = await companyOf(c, accountId, lock);
  const p = (await c.query(`SELECT * FROM projects WHERE id=$1 ${lock ? 'FOR UPDATE' : ''}`, [projectId])).rows[0];
  if (!p || p.company_id !== co.id) throw new DomainError('NOT_FOUND', 'Proje bulunamadı', 404);
  return { co, p };
}

export async function updateDesign(ctx: Ctx, accountId: string, projectId: string, body: any) {
  return withTx(ctx.db, async (c) => {
    const { p } = await ownProject(c, accountId, projectId);
    if (p.status !== 'draft') throw new DomainError('DESIGN_LOCKED', 'Ruhsat başvurusu yapılmış projede tasarım değiştirilemez', 409);
    const parcel = (await c.query('SELECT * FROM parcels WHERE id=$1', [p.parcel_id])).rows[0];
    const d = sanitizeDesign(body);
    const check = checkDesign(d, parcelGeom(parcel));
    await c.query('UPDATE projects SET design=$2, design_valid=$3, design_version=design_version+1, version=version+1 WHERE id=$1', [p.id, d, check.valid]);
    return { design: d, check };
  });
}

export async function submitPermit(ctx: Ctx, accountId: string, projectId: string, idemKey?: string) {
  return withTx(ctx.db, async (c) => {
    const { co, p } = await ownProject(c, accountId, projectId);
    return idem(c, co.id, 'permit', idemKey, { projectId }, async () => {
      if (p.status !== 'draft') throw new DomainError('INVALID_STATE', 'Başvuru zaten yapılmış', 409);
      const parcel = (await c.query('SELECT * FROM parcels WHERE id=$1', [p.parcel_id])).rows[0];
      const check = checkDesign(p.design, parcelGeom(parcel));
      if (!check.valid) throw new DomainError('INVALID_ZONING', 'Tasarım imar kurallarına uymuyor: ' + check.errors.map((e) => e.message).join('; '), 409);
      const dist = districtOf(parcel.district_id);
      const mimar = await staffSkill(c, co.id, 'mimar');
      const permitFee = Math.round((estimateCost(p.design, dist, parcelGeom(parcel)).permitFee * effects.permitFee(mimar) * (await perk(c, co.id, 'permitFee'))) / 100) * 100;
      const cash = await cashOf(c, co.id);
      if (cash < permitFee) throw new DomainError('INSUFFICIENT_CASH', 'Proje ve ruhsat bedeli için nakit yetersiz', 409);
      const now = ctx.now();
      await post(c, co.id, now, { source: 'permit', sourceId: p.id, projectId: p.id, description: `${p.name}: proje, etüt ve ruhsat bedeli`, lines: [{ acct: ACCOUNTS.WIP, debit: permitFee }, { acct: ACCOUNTS.CASH, credit: permitFee }] });
      const ready = now + Math.round(PERMIT_MS * ctx.timeFactor * effects.permitTime(mimar));
      await c.query(`UPDATE projects SET status='permit_pending', permit_fee=$2, permit_submitted_at=$3, permit_ready_at=$4, version=version+1 WHERE id=$1`, [p.id, permitFee, new Date(now), new Date(ready)]);
      return { permitReadyAt: iso(ready), fee: permitFee };
    });
  });
}

export async function startConstruction(ctx: Ctx, accountId: string, projectId: string, idemKey?: string) {
  await settleCompanyByAccount(ctx, accountId);
  return withTx(ctx.db, async (c) => {
    const { co, p } = await ownProject(c, accountId, projectId);
    return idem(c, co.id, 'start', idemKey, { projectId }, async () => {
      if (p.status !== 'permitted') throw new DomainError('PERMIT_REQUIRED', 'Ruhsat onaylanmadan inşaat başlatılamaz', 409);
      const parcel = (await c.query('SELECT * FROM parcels WHERE id=$1 FOR UPDATE', [p.parcel_id])).rows[0];
      const dist = districtOf(parcel.district_id);
      const geom = parcelGeom(parcel);
      const now = ctx.now();
      const land = Number(parcel.acquired_price);
      await post(c, co.id, now, { source: 'land-to-wip', sourceId: p.id, projectId: p.id, description: `${p.name}: arsa projeye tahsis edildi`, lines: [{ acct: ACCOUNTS.WIP, debit: land }, { acct: ACCOUNTS.LAND, credit: land }] });
      const ctr = CONTRACTORS.find((x) => x.id === p.design.contractor)!;
      const site = await staffSkill(c, co.id, 'santiye');
      const rate = ctr.speed * effects.buildSpeed(site) * (await perk(c, co.id, 'buildSpeed'));
      const tasks = generateWbs(p.design, dist, geom, ctx.timeFactor);
      for (const t of tasks)
        await c.query(`INSERT INTO wbs_tasks(project_id,code,name,seq,stage,floor,predecessors,total_work,rate,cost,status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'blocked')`,
          [p.id, t.code, t.name, t.seq, t.stage, t.floor ?? null, t.predecessors, t.baseSeconds, rate, t.cost]);
      for (const u of generateUnits(p.design))
        await c.query(`INSERT INTO units(project_id,code,floor,door,layout,net_m2,orientation,status) VALUES ($1,$2,$3,$4,$5,$6,$7,'unlisted')`, [p.id, u.code, u.floor, u.door, u.layout, u.netM2, u.orientation]);
      const budget = estimateCost(p.design, dist, geom).construction + Number(p.permit_fee) + land;
      await c.query(`UPDATE projects SET status='construction', started_at=$2, settled_at=$2, budget=$3, site_skill=$4, version=version+1 WHERE id=$1`, [p.id, new Date(now), budget, Math.round(site)]);
      return { started: true };
    });
  });
}

export async function cancelDraft(ctx: Ctx, accountId: string, projectId: string) {
  return withTx(ctx.db, async (c) => {
    const { p } = await ownProject(c, accountId, projectId);
    if (p.status !== 'draft') throw new DomainError('INVALID_STATE', 'Yalnızca taslak proje iptal edilebilir', 409);
    await c.query(`UPDATE projects SET status='cancelled' WHERE id=$1`, [p.id]);
    await c.query(`UPDATE parcels SET status='owned', project_id=NULL WHERE id=$1`, [p.parcel_id]);
    return { cancelled: true };
  });
}

async function settleCompanyByAccount(ctx: Ctx, accountId: string) {
  const r = await ctx.db.query('SELECT id FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId]);
  if (r.rowCount) await settleCompany(ctx, r.rows[0].id);
}

// ---------- satış ----------
export async function setPrices(ctx: Ctx, accountId: string, projectId: string, b: any) {
  return withTx(ctx.db, async (c) => {
    const { p } = await ownProject(c, accountId, projectId);
    if (!['ready', 'completed'].includes(p.status)) throw new DomainError('INVALID_STATE', 'Proje tamamlanmadan fiyat verilemez', 409);
    const units = (await c.query(`SELECT * FROM units WHERE project_id=$1 AND status IN ('unlisted','listed') FOR UPDATE`, [p.id])).rows;
    const ids: string[] | null = Array.isArray(b?.unitIds) ? b.unitIds : null;
    let n = 0;
    for (const u of units) {
      if (ids && !ids.includes(u.id)) continue;
      let price: number;
      if (b?.mode === 'pct') { const pct = Number(b.value); if (!Number.isFinite(pct) || pct < -50 || pct > 100) throw new DomainError('VALIDATION', 'Yüzde −50 ile +100 arasında olmalı'); price = Math.round((Number(u.market_value) * (1 + pct / 100)) / STEP) * STEP; }
      else if (b?.mode === 'fixed') { price = Number(b.value); if (!Number.isSafeInteger(price) || price <= 0) throw new DomainError('INVALID_AMOUNT', 'Geçersiz fiyat'); }
      else price = Math.round(Number(u.market_value) / STEP) * STEP;
      await c.query('UPDATE units SET list_price=$2, version=version+1 WHERE id=$1', [u.id, price]);
      n++;
    }
    return { updated: n };
  });
}

export async function setListing(ctx: Ctx, accountId: string, projectId: string, enabled: boolean) {
  return withTx(ctx.db, async (c) => {
    const { co, p } = await ownProject(c, accountId, projectId);
    if (!['ready', 'completed'].includes(p.status)) throw new DomainError('INVALID_STATE', 'Satış yalnız tamamlanmış ve kalite kontrolünden geçmiş projede açılır', 409);
    const q = (await c.query('SELECT * FROM sales_queues WHERE project_id=$1 FOR UPDATE', [p.id])).rows[0];
    const now = ctx.now();
    if (enabled) {
      await c.query(`UPDATE units SET status='listed' WHERE project_id=$1 AND status='unlisted' AND list_price IS NOT NULL`, [p.id]);
      const avail = Number((await c.query(`SELECT count(*) FROM units WHERE project_id=$1 AND status='listed'`, [p.id])).rows[0].count);
      if (!avail) throw new DomainError('NO_UNITS', 'Satılabilir daire yok', 409);
      const next = q.enabled && q.next_arrival_at ? q.next_arrival_at : q.pending_count < SALES.maxWaiting ? new Date(now + SALES.arrivalMs) : null;
      await c.query('UPDATE sales_queues SET enabled=true, next_arrival_at=$2, version=version+1 WHERE project_id=$1', [p.id, next]);
      await c.query('UPDATE projects SET sales_enabled=true WHERE id=$1', [p.id]);
    } else {
      await closeQueue(c, p.id, 'İlan kapatıldı', now);
      await c.query(`UPDATE units SET status='unlisted' WHERE project_id=$1 AND status='listed'`, [p.id]);
      await c.query('UPDATE projects SET sales_enabled=false WHERE id=$1', [p.id]);
    }
    return { enabled };
  });
}

export async function closeQueue(c: Tx, projectId: string, reason: string, now: number) {
  await c.query(`UPDATE leads SET status='LOST', closed_at=$2, close_reason=$3, version=version+1 WHERE project_id=$1 AND status='WAITING'`, [projectId, new Date(now), reason]);
  await c.query('UPDATE sales_queues SET enabled=false, next_arrival_at=NULL, pending_count=0, version=version+1 WHERE project_id=$1', [projectId]);
}

/** Worker: vadesi gelen kuyrukları işler ve süresi dolan müşterileri kapatır. Satır kilidi + SKIP LOCKED. */
export async function processSales(ctx: Ctx) {
  const now = ctx.now();
  const due = (await ctx.db.query(
    `SELECT DISTINCT project_id FROM (
       SELECT project_id FROM sales_queues WHERE enabled AND next_arrival_at <= $1
       UNION SELECT project_id FROM leads WHERE status='WAITING' AND expires_at <= $1
       UNION SELECT project_id FROM leads WHERE status='IN_NEGOTIATION' AND opened_at <= $2) x LIMIT 200`,
    [new Date(now), new Date(now - SALES.negotiationTimeoutMs)])).rows;
  for (const { project_id } of due) {
    await withTx(ctx.db, async (c) => {
      const q = (await c.query('SELECT * FROM sales_queues WHERE project_id=$1 FOR UPDATE SKIP LOCKED', [project_id])).rows[0];
      if (!q) return;
      await c.query(`UPDATE leads SET status='LOST', closed_at=$2, close_reason='Görüşme zaman aşımı', version=version+1 WHERE project_id=$1 AND status='IN_NEGOTIATION' AND opened_at <= $3`, [project_id, new Date(now), new Date(now - SALES.negotiationTimeoutMs)]);
      let state = { nextArrivalAt: ms(q.next_arrival_at), pending: q.pending_count };
      let seq = q.seq;
      const p = (await c.query('SELECT * FROM projects WHERE id=$1', [project_id])).rows[0];
      const parcel = (await c.query('SELECT district_id FROM parcels WHERE id=$1', [p.parcel_id])).rows[0];
      const dist = districtOf(parcel.district_id);
      for (let guard = 0; guard < 50; guard++) {
        // önce süresi dolanlar (slot açılır), sonra varışlar — zaman sırasıyla
        const exp = (await c.query(`SELECT id, expires_at FROM leads WHERE project_id=$1 AND status='WAITING' AND expires_at <= $2 ORDER BY expires_at LIMIT 1`, [project_id, new Date(now)])).rows[0];
        const expAt = exp ? ms(exp.expires_at)! : Infinity;
        // Uzun kesintiden sonra: ömrü zaten dolmuş olacak geçmiş varışlar üretilmez; takvim 10 sn adımıyla ileri kaydırılır.
        const horizon = now - SALES.leadLifetimeMs;
        if (state.nextArrivalAt !== null && state.nextArrivalAt <= horizon && expAt > state.nextArrivalAt) {
          const k = Math.floor((horizon - state.nextArrivalAt) / SALES.arrivalMs) + 1;
          state = { ...state, nextArrivalAt: state.nextArrivalAt + k * SALES.arrivalMs };
        }
        const arrAt = q.enabled && state.nextArrivalAt !== null && state.pending < SALES.maxWaiting ? state.nextArrivalAt : Infinity;
        if (expAt === Infinity && (arrAt === Infinity || arrAt > now)) break;
        if (expAt <= arrAt) {
          await c.query(`UPDATE leads SET status='EXPIRED', closed_at=$2, close_reason='Müşteri beklemekten vazgeçti', version=version+1 WHERE id=$1`, [exp.id, exp.expires_at]);
          state = q.enabled ? onSlotFreed(state, expAt) : { pending: Math.max(0, state.pending - 1), nextArrivalAt: null };
          continue;
        }
        const listed = (await c.query(`SELECT id, layout, market_value, list_price FROM units WHERE project_id=$1 AND status='listed'`, [project_id])).rows;
        if (!listed.length) { await closeQueue(c, project_id, 'Satılabilir daire kalmadı', now); return; }
        const r = queueArrivals(state, arrAt); // tek varış
        seq++;
        const L = makeLead(project_id, seq, listed.map((u) => ({ id: u.id, layout: u.layout, marketValue: Number(u.market_value), listPrice: Number(u.list_price) })), dist, STEP);
        await c.query(
          `INSERT INTO leads(project_id,seq,scheduled_at,profile_id,profile_name,name,pref_layout,unit_id,hidden_budget,visible_low,visible_high,initial_offer,customer_offer,patience,urgency,fit,down_pct,credit,status,expires_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$12,$13,$14,$15,$16,$17,'WAITING',$18) ON CONFLICT (project_id,seq) DO NOTHING`,
          [project_id, seq, new Date(arrAt), L.profileId, L.profileName, L.name, L.prefLayout, L.unitId, L.hiddenBudget, L.visibleLow, L.visibleHigh, L.initialOffer, L.patience, L.urgency, L.fit, L.downPct, L.credit, new Date(arrAt + SALES.leadLifetimeMs)]);
        state = { pending: r.pending, nextArrivalAt: r.nextArrivalAt };
      }
      await c.query('UPDATE sales_queues SET next_arrival_at=$2, pending_count=$3, seq=$4, version=version+1 WHERE project_id=$1', [project_id, state.nextArrivalAt === null ? null : new Date(state.nextArrivalAt), state.pending, seq]);
    });
  }
}

export async function claimLead(ctx: Ctx, accountId: string, leadId: string) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, false);
    const l0 = (await c.query('SELECT project_id FROM leads WHERE id=$1', [leadId])).rows[0];
    if (!l0) throw new DomainError('NOT_FOUND', 'Müşteri bulunamadı', 404);
    const q = (await c.query('SELECT * FROM sales_queues WHERE project_id=$1 FOR UPDATE', [l0.project_id])).rows[0];
    const p = (await c.query('SELECT company_id FROM projects WHERE id=$1', [l0.project_id])).rows[0];
    if (p.company_id !== co.id) throw new DomainError('NOT_OWNER', 'Bu proje senin değil', 403);
    const l = (await c.query('SELECT * FROM leads WHERE id=$1 FOR UPDATE', [leadId])).rows[0];
    const now = ctx.now();
    if (l.status !== 'WAITING' || ms(l.expires_at)! <= now) throw new DomainError('LEAD_UNAVAILABLE', 'Bu müşteri artık beklemiyor', 409);
    const active = Number((await c.query(`SELECT count(*) FROM leads WHERE claimed_by=$1 AND status='IN_NEGOTIATION'`, [accountId])).rows[0].count);
    if (active >= SALES.maxActivePerPlayer) throw new DomainError('ACTIVE_LEAD_CAP', `Aynı anda en fazla ${SALES.maxActivePerPlayer} görüşme yürütebilirsin`, 409);
    await c.query(`UPDATE leads SET status='IN_NEGOTIATION', claimed_by=$2, opened_at=$3, version=version+1 WHERE id=$1`, [l.id, accountId, new Date(now)]);
    const s = onSlotFreed({ nextArrivalAt: ms(q.next_arrival_at), pending: q.pending_count }, now);
    await c.query('UPDATE sales_queues SET pending_count=$2, next_arrival_at=$3, version=version+1 WHERE project_id=$1', [q.project_id, s.pending, q.enabled && s.nextArrivalAt !== null ? new Date(s.nextArrivalAt) : null]);
    return { claimed: true };
  });
}

export async function respondLead(ctx: Ctx, accountId: string, leadId: string, b: any) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const l = (await c.query('SELECT * FROM leads WHERE id=$1 FOR UPDATE', [leadId])).rows[0];
    if (!l || l.claimed_by !== accountId) throw new DomainError('NOT_FOUND', 'Görüşme bulunamadı', 404);
    const now = ctx.now();
    if (l.status !== 'IN_NEGOTIATION') throw new DomainError('LEAD_CLOSED', 'Bu görüşme kapandı', 409);
    if (ms(l.opened_at)! + SALES.negotiationTimeoutMs <= now) throw new DomainError('LEAD_TIMEOUT', 'Görüşme zaman aşımına uğradı', 409);
    const action = b?.action;
    if (action === 'reject') {
      await c.query(`UPDATE leads SET status='REJECTED', closed_at=$2, close_reason='Oyuncu reddetti' WHERE id=$1`, [l.id, new Date(now)]);
      return { outcome: 'rejected' };
    }
    const unitId = String(b?.unitId ?? l.unit_id ?? '');
    const u = (await c.query('SELECT * FROM units WHERE id=$1 AND project_id=$2 FOR UPDATE', [unitId, l.project_id])).rows[0];
    if (!u) throw new DomainError('NOT_FOUND', 'Daire bulunamadı', 404);
    if (u.status !== 'listed') throw new DomainError('UNIT_ALREADY_SOLD', 'Bu daire artık satışta değil', 409);
    if (action === 'accept') {
      const r = await sellUnit(c, co, l, u, Number(l.customer_offer), now);
      return { outcome: 'sold', ...r };
    }
    if (action !== 'counter') throw new DomainError('VALIDATION', 'Geçersiz işlem');
    const price = Number(b?.price);
    if (!Number.isSafeInteger(price) || price <= 0) throw new DomainError('INVALID_AMOUNT', 'Geçersiz fiyat');
    const last = (await c.query('SELECT * FROM lead_offers WHERE lead_id=$1 ORDER BY round DESC LIMIT 1', [l.id])).rows[0];
    if (last && Number(last.price) === price && last.unit_id === u.id) return { outcome: last.outcome, counter: last.counter, p: Number(last.probability), reason: last.reason, repeated: true };
    const reputation = await projectReputation(c, co.id, l.project_id);
    const d = decideOffer({ leadId: l.id, round: l.rounds, price, fair: Number(u.market_value), hidden: Number(l.hidden_budget), lastCustomerOffer: Number(l.customer_offer), fit: u.layout === l.pref_layout ? Number(l.fit) : 0.5, urgency: Number(l.urgency), reputation, salesSkill: effects.salesSkill(await staffSkill(c, co.id, 'satis')), financingRisk: l.credit ? 0.3 : 0.1, patience: l.patience, step: STEP });
    await c.query('INSERT INTO lead_offers(lead_id,round,price,unit_id,outcome,counter,probability,reason) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [l.id, l.rounds, price, u.id, d.outcome, d.counter ?? null, d.p, d.reason]);
    if (d.outcome === 'accept') { const r = await sellUnit(c, co, l, u, price, now); return { outcome: 'sold', p: d.p, reason: d.reason, ...r }; }
    if (d.outcome === 'counter') { await c.query('UPDATE leads SET customer_offer=$2, rounds=rounds+1 WHERE id=$1', [l.id, d.counter]); return { outcome: 'counter', counter: d.counter, p: d.p, reason: d.reason }; }
    await c.query(`UPDATE leads SET status='LOST', closed_at=$2, close_reason=$3, rounds=rounds+1 WHERE id=$1`, [l.id, new Date(now), d.reason]);
    return { outcome: 'lost', p: d.p, reason: d.reason };
  });
}

export async function sellUnit(c: Tx, co: any, l: any, u: any, price: number, now: number) {
  const p = (await c.query('SELECT * FROM projects WHERE id=$1 FOR UPDATE', [l.project_id])).rows[0];
  const parcel = (await c.query('SELECT city_id FROM parcels WHERE id=$1', [p.parcel_id])).rows[0];
  const taxRate = countryOfCity(parcel.city_id).taxRate;
  const basis = Number(u.cost_basis);
  const tax = Math.max(0, Math.round((price - basis) * taxRate * (await perk(c, co.id, 'saleTax'))));
  await post(c, co.id, now, { source: 'sale', sourceId: u.id, projectId: p.id, description: `${p.name} ${u.code} (${u.layout}) satışı: ${l.name}`, lines: [{ acct: ACCOUNTS.CASH, debit: price }, { acct: ACCOUNTS.REVENUE, credit: price }] });
  await post(c, co.id, now, { source: 'cogs', sourceId: u.id, projectId: p.id, description: `${p.name} ${u.code} satış maliyeti`, lines: [{ acct: ACCOUNTS.COGS, debit: basis }, { acct: ACCOUNTS.STOCK, credit: basis }] });
  if (tax > 0) await post(c, co.id, now, { source: 'tax', sourceId: u.id, projectId: p.id, description: `${p.name} ${u.code} oyun içi vergi`, lines: [{ acct: ACCOUNTS.TAX, debit: tax }, { acct: ACCOUNTS.CASH, credit: tax }] });
  await c.query(`UPDATE units SET status='sold', sold_price=$2, sold_at=$3, buyer_name=$4, buyer_lead_id=$5, version=version+1 WHERE id=$1`, [u.id, price, new Date(now), l.name, l.id]);
  await c.query(`UPDATE leads SET status='CONTRACTED', closed_at=$2, close_reason='Satış sözleşmesi imzalandı', unit_id=$3, customer_offer=$4 WHERE id=$1`, [l.id, new Date(now), u.id, price]);
  const left = Number((await c.query(`SELECT count(*) FROM units WHERE project_id=$1 AND status IN ('listed','unlisted')`, [p.id])).rows[0].count);
  const listedLeft = Number((await c.query(`SELECT count(*) FROM units WHERE project_id=$1 AND status='listed'`, [p.id])).rows[0].count);
  if (!listedLeft) {
    await c.query('SELECT 1 FROM sales_queues WHERE project_id=$1 FOR UPDATE', [p.id]);
    await closeQueue(c, p.id, 'Satılabilir daire kalmadı', now);
  }
  if (!left) {
    await c.query(`UPDATE projects SET status='completed', sales_enabled=false WHERE id=$1`, [p.id]);
    await c.query(`UPDATE parcels SET status='restricted' WHERE id=$1 AND status='in_project'`, [p.parcel_id]);
    await notify(c, co.id, 'firsat', `${p.name}: tüm daireler satıldı. Kârı Finans ekranında incele.`, `project:${p.id}`, `soldout-${p.id}`);
  }
  return { unitId: u.id, price, tax, profit: price - basis - tax };
}

// ---------- finans ----------
export async function loanOffer(c: Tx, co: any) {
  const st = statements(await balances(c, co.id));
  const outstanding = Number((await c.query('SELECT COALESCE(SUM(outstanding),0)::bigint v FROM loans WHERE company_id=$1', [co.id])).rows[0].v);
  const limit = Math.max(0, Math.round((Math.max(0, st.netWorth) * 0.6 * Number(co.credit_mult) * (0.6 + co.reputation / 125)) / STEP) * STEP);
  const rate = COUNTRIES.find((k) => k.code === co.home_country)!.loanRateAnnual;
  const score = Number(co.credit_score ?? 1350);
  const blocked = score < 1150;
  return { limit, outstanding, available: blocked ? 0 : Math.max(0, limit - outstanding), annualRate: rate, creditScore: score, blocked };
}

export async function drawLoan(ctx: Ctx, accountId: string, amount: unknown, idemKey?: string) {
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount <= 0) throw new DomainError('INVALID_AMOUNT', 'Geçersiz tutar');
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    return idem(c, co.id, 'loan-draw', idemKey, { amount }, async () => {
      const o = await loanOffer(c, co);
      if (o.blocked) throw new DomainError('CREDIT_SCORE', `Kredi puanın ${o.creditScore}: 1150 altına hiçbir banka kredi vermez`, 409);
      if (amount > o.available) throw new DomainError('CREDIT_LIMIT', 'Kredi limiti yetersiz', 409);
      const now = ctx.now();
      // rotatif (kredili hesap): Anadolu Yıldızı Bankası, vadesiz; yalnız faiz işler
      const r = await c.query(`INSERT INTO loans(company_id,principal,outstanding,annual_rate,last_accrued_day,bank_id) VALUES ($1,$2,$2,$3,$4,'anadolu-yildizi') RETURNING id`, [co.id, amount, o.annualRate, gameDay(now)]);
      await adjustScore(c, co.id, 'inquiry', now);
      await post(c, co.id, now, { source: 'loan-draw', sourceId: r.rows[0].id, description: 'Kredi kullandırımı (gelir değildir)', lines: [{ acct: ACCOUNTS.CASH, debit: amount }, { acct: ACCOUNTS.LOAN, credit: amount }] });
      return { loanId: r.rows[0].id, amount };
    });
  });
}

export async function repayLoan(ctx: Ctx, accountId: string, amount: unknown) {
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount <= 0) throw new DomainError('INVALID_AMOUNT', 'Geçersiz tutar');
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const cash = await cashOf(c, co.id);
    let left = Math.min(amount, cash);
    if (left <= 0) throw new DomainError('INSUFFICIENT_CASH', 'Nakit yetersiz', 409);
    const loans = (await c.query(`SELECT * FROM loans WHERE company_id=$1 AND outstanding>0 ORDER BY (term_days IS NOT NULL), drawn_at FOR UPDATE`, [co.id])).rows;
    const now = ctx.now();
    let paid = 0;
    // faiz borcu önce
    const ip = -(await balance(c, co.id, ACCOUNTS.INTEREST_PAYABLE));
    if (ip > 0 && left > 0) { const x = Math.min(ip, left); await post(c, co.id, now, { source: 'interest-pay', sourceId: `${now}`, description: 'Birikmiş faiz ödemesi', lines: [{ acct: ACCOUNTS.INTEREST_PAYABLE, debit: x }, { acct: ACCOUNTS.CASH, credit: x }] }); left -= x; paid += x; }
    for (const l of loans) {
      if (left <= 0) break;
      const pen = l.term_days ? (BANK[l.bank_id]?.earlyPct ?? 0) : 0;
      const x = Math.min(Number(l.outstanding), Math.floor(left / (1 + pen)));
      if (x <= 0) break;
      await post(c, co.id, now, { source: 'loan-repay', sourceId: `${l.id}:${now}`, description: 'Kredi anapara ödemesi (gider değildir)', lines: [{ acct: ACCOUNTS.LOAN, debit: x }, { acct: ACCOUNTS.CASH, credit: x }] });
      const fee = Math.round(x * pen);
      if (fee > 0) await post(c, co.id, now, { source: 'loan-early-fee', sourceId: `${l.id}:${now}`, description: `${BANK[l.bank_id]?.name}: erken ödeme ücreti`, lines: [{ acct: ACCOUNTS.FINANCE, debit: fee }, { acct: ACCOUNTS.CASH, credit: fee }] });
      const rest = Number(l.outstanding) - x;
      await c.query(`UPDATE loans SET outstanding=$2::bigint, overdue=LEAST(overdue,$2::bigint), status=CASE WHEN $2::bigint=0 THEN 'closed' ELSE status END WHERE id=$1`, [l.id, rest]);
      if (rest === 0 && l.term_days) await adjustScore(c, co.id, 'loanClosed', now);
      left -= x + fee; paid += x;
    }
    if (!paid) throw new DomainError('NO_DEBT', 'Ödenecek kredi yok', 409);
    return { paid };
  });
}

export async function payPayables(ctx: Ctx, accountId: string) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const rows = (await c.query('SELECT * FROM payables WHERE company_id=$1 AND paid_at IS NULL ORDER BY created_at FOR UPDATE', [co.id])).rows;
    const now = ctx.now();
    let paid = 0, count = 0;
    for (const r of rows) {
      const cash = await cashOf(c, co.id);
      if (cash < Number(r.amount)) break;
      await post(c, co.id, now, { source: 'payable-pay', sourceId: r.id, projectId: r.project_id, description: `Borç ödemesi: ${r.description}`, lines: [{ acct: ACCOUNTS.PAYABLE, debit: Number(r.amount) }, { acct: ACCOUNTS.CASH, credit: Number(r.amount) }] });
      await c.query('UPDATE payables SET paid_at=$2 WHERE id=$1', [r.id, new Date(now)]);
      paid += Number(r.amount); count++;
    }
    // ödenmemiş hakedişi kalmayan projeleri yeniden başlat (durduğu süre telafi edilmez)
    const blocked = (await c.query(`SELECT id FROM projects WHERE company_id=$1 AND blocked_reason='HAKEDIS_ODENMEDI' FOR UPDATE`, [co.id])).rows;
    for (const p of blocked) {
      const open = Number((await c.query('SELECT count(*) FROM payables WHERE project_id=$1 AND paid_at IS NULL', [p.id])).rows[0].count);
      if (!open) await c.query('UPDATE projects SET blocked_reason=NULL, settled_at=$2 WHERE id=$1', [p.id, new Date(now)]);
    }
    if (!count && rows.length) throw new DomainError('INSUFFICIENT_CASH', 'Borçları ödemek için nakit yetersiz', 409);
    return { paid, count, remaining: rows.length - count };
  });
}

// ---------- okuma ----------
export async function summary(ctx: Ctx, accountId: string) {
  const r = await ctx.db.query('SELECT id FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId]);
  if (!r.rowCount) return { company: null };
  await settleCompany(ctx, r.rows[0].id);
  const c = await ctx.db.connect();
  try {
    const co = (await c.query('SELECT * FROM companies WHERE id=$1', [r.rows[0].id])).rows[0];
    const b = await balances(c as any, co.id);
    const st = statements(b);
    const loan = await loanOffer(c as any, co);
    const payables = Number((await c.query('SELECT COALESCE(SUM(amount),0)::bigint v FROM payables WHERE company_id=$1 AND paid_at IS NULL', [co.id])).rows[0].v);
    const notes = (await c.query('SELECT id,severity,message,ref,created_at,read_at FROM notifications WHERE company_id=$1 ORDER BY created_at DESC LIMIT 30', [co.id])).rows;
    const projects = (await c.query('SELECT id,name,status FROM projects WHERE company_id=$1 AND status<>$2', [co.id, 'cancelled'])).rows;
    return {
      company: { id: co.id, name: co.name, shortName: co.short_name, color: co.color, scenario: co.scenario, reputation: co.reputation, deliveredProjects: co.delivered_projects, homeCountry: co.home_country },
      branches: (await c.query('SELECT country_code, reputation, delivered FROM branches WHERE company_id=$1 ORDER BY opened_at', [co.id])).rows,
      kpi: { cash: b[ACCOUNTS.CASH] ?? 0, debt: loan.outstanding + payables + Math.max(0, -(b[ACCOUNTS.INTEREST_PAYABLE] ?? 0)), netWorth: st.netWorth, payables, activeProjects: projects.filter((p) => p.status !== 'completed').length, balanced: st.balanced },
      loan, statements: { ...st, balances: b }, notifications: notes, projects,
    };
  } finally { c.release(); }
}

export async function projectDetail(ctx: Ctx, accountId: string, projectId: string) {
  const co0 = await ctx.db.query('SELECT id FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId]);
  if (!co0.rowCount) throw new DomainError('NO_COMPANY', 'Önce şirket kur', 404);
  await settleCompany(ctx, co0.rows[0].id);
  const p = (await ctx.db.query('SELECT * FROM projects WHERE id=$1 AND company_id=$2', [projectId, co0.rows[0].id])).rows[0];
  if (!p) throw new DomainError('NOT_FOUND', 'Proje bulunamadı', 404);
  const parcel = (await ctx.db.query('SELECT * FROM parcels WHERE id=$1', [p.parcel_id])).rows[0];
  const dist = districtOf(parcel.district_id);
  const geom = parcelGeom(parcel);
  const check = checkDesign(p.design, geom);
  const cost = estimateCost(p.design, dist, geom);
  const tasks = (await ctx.db.query('SELECT id,code,name,seq,stage,floor,predecessors,total_work,done_work,rate,cost,status,started_at,finished_at FROM wbs_tasks WHERE project_id=$1 ORDER BY seq', [p.id])).rows;
  const units = (await ctx.db.query('SELECT id,code,floor,door,layout,net_m2,orientation,status,market_value,list_price,cost_basis,sold_price,sold_at,buyer_name,rent_day,rented_at,tenant_name FROM units WHERE project_id=$1 ORDER BY floor,door', [p.id])).rows;
  const queue = (await ctx.db.query('SELECT enabled,next_arrival_at,pending_count FROM sales_queues WHERE project_id=$1', [p.id])).rows[0] ?? null;
  const leads = (await ctx.db.query(
    `SELECT id,seq,handled_by,scheduled_at,profile_name,name,pref_layout,unit_id,visible_low,visible_high,initial_offer,customer_offer,patience,down_pct,credit,status,expires_at,claimed_by,opened_at,rounds,closed_at,close_reason
     FROM leads WHERE project_id=$1 AND (status IN ('WAITING','IN_NEGOTIATION') OR closed_at > $2) ORDER BY seq DESC LIMIT 40`, [p.id, new Date(ctx.now() - 30 * 60_000)])).rows;
  const offers = leads.length ? (await ctx.db.query('SELECT lead_id,round,price,outcome,counter,probability,reason FROM lead_offers WHERE lead_id = ANY($1) ORDER BY round', [leads.map((l) => l.id)])).rows : [];
  const ledger = (await ctx.db.query(`SELECT e.source, COALESCE(SUM(l.debit),0)::bigint d FROM journal_entries e JOIN journal_lines l ON l.entry_id=e.id WHERE e.project_id=$1 AND l.account_code=$2 GROUP BY e.source`, [p.id, ACCOUNTS.WIP])).rows;
  const spent = ledger.reduce((a, r) => a + Number(r.d), 0);
  const totalWork = tasks.reduce((a, t) => a + Number(t.total_work) * (Number(t.cost) || 1), 0);
  const doneWork = tasks.reduce((a, t) => a + Number(t.done_work) * (Number(t.cost) || 1), 0);
  const remaining = criticalRemaining(tasks);
  return {
    project: { ...p, permit_ready_at: p.permit_ready_at, progress: totalWork ? doneWork / totalWork : 0, remainingSec: remaining, spent },
    parcel: { ...parcel, reserve_price: undefined }, district: dist, check, cost, tasks, units, queue,
    leads: leads.map((l) => ({ ...l, offers: offers.filter((o) => o.lead_id === l.id) })),
    serverTime: iso(ctx.now()),
  };
}

/** Kritik yol üzerinden kalan süre (sn), aynı ağırlıklı çizelge kuralıyla. */
function criticalRemaining(tasks: any[]): number {
  if (!tasks.length) return 0;
  const fin = new Map<string, number>();
  const byCode = new Map(tasks.map((t) => [t.code, t]));
  const f = (code: string): number => {
    if (fin.has(code)) return fin.get(code)!;
    const t = byCode.get(code)!;
    const start = Math.max(0, ...t.predecessors.map(f));
    const v = start + (Number(t.total_work) - Number(t.done_work)) / Number(t.rate);
    fin.set(code, v);
    return v;
  };
  return Math.max(...tasks.map((t) => f(t.code)));
}

export async function mapData(ctx: Ctx, cityId: string) {
  const parcels = (await ctx.db.query(
    `SELECT p.id,p.district_id,p.no,p.x,p.y,p.w,p.d,p.area_m2,p.frontage_m,p.depth_m,p.corner,p.slope,p.view_factor,p.zoning,p.kaks,p.taks,p.max_floors,p.ground_risk,p.asking_price,p.transit,p.status,p.geom,p.mahalle_id,p.owner_type,p.orchard,p.tree_count,p.soil_class,p.irrigated,p.built_pct,
            p.owner_company_id, c.name AS owner_name, c.color AS owner_color, c.short_name AS owner_short,
            pr.id AS project_id, pr.status AS project_status, (pr.design->>'floors')::int AS floors, pr.name AS project_name
     FROM parcels p LEFT JOIN companies c ON c.id=p.owner_company_id LEFT JOIN projects pr ON pr.id=p.project_id
     WHERE p.world_id=$1 AND p.city_id=$2 AND p.mahalle_id IS NULL ORDER BY p.id`, [WORLD_ID, cityId])).rows;
  // inşaat ilerlemesi (harita binası gerçek iş kalemlerine göre çizilir)
  const prog = (await ctx.db.query(`SELECT t.project_id, SUM(CASE WHEN t.stage='kat' AND t.status='done' THEN 1 ELSE 0 END)::int floors_done, bool_and(t.status='done') all_done FROM wbs_tasks t JOIN projects pr ON pr.id=t.project_id JOIN parcels p ON p.id=pr.parcel_id WHERE p.city_id=$1 GROUP BY t.project_id`, [cityId])).rows;
  const pm = new Map(prog.map((r) => [r.project_id, r]));
  return parcels.map((p) => ({ ...p, asking_price: String(newsPrice(p.asking_price, p.district_id, cityId)), base_price: p.asking_price, floors_done: pm.get(p.project_id)?.floors_done ?? 0 }));
}

export async function leaderboard(ctx: Ctx) {
  const rows = (await ctx.db.query(
    `SELECT c.id, c.name, c.short_name, c.color, c.reputation, c.delivered_projects,
            COALESCE(SUM(CASE WHEN l.account_code = ANY($2) THEN l.debit-l.credit ELSE 0 END),0)::bigint AS assets,
            COALESCE(SUM(CASE WHEN l.account_code = ANY($3) THEN l.credit-l.debit ELSE 0 END),0)::bigint AS liabilities,
            COALESCE(SUM(CASE WHEN l.account_code = ANY($4) THEN l.credit-l.debit ELSE 0 END),0)::bigint AS profit
     FROM companies c JOIN accounts acc ON acc.id=c.account_id AND acc.deleted_at IS NULL
     LEFT JOIN journal_lines l ON l.company_id=c.id WHERE c.world_id=$1 AND NOT c.is_npc GROUP BY c.id`,
    [WORLD_ID, ASSET_ACCOUNTS, LIABILITY_ACCOUNTS, [...INCOME_ACCOUNTS, ...EXPENSE_ACCOUNTS]])).rows;
  return rows
    .map((r) => ({ id: r.id, name: r.name, shortName: r.short_name, color: r.color, reputation: r.reputation, delivered: r.delivered_projects, netWorth: Number(r.assets) - Number(r.liabilities), realizedProfit: Number(r.profit) }))
    .sort((a, b) => b.netWorth - a.netWorth)
    .slice(0, 100)
    .map((r, i) => ({ rank: i + 1, ...r }));
}

export async function ledgerEntries(ctx: Ctx, accountId: string, limit = 60) {
  const co = (await ctx.db.query('SELECT id FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId])).rows[0];
  if (!co) throw new DomainError('NO_COMPANY', 'Önce şirket kur', 404);
  const es = (await ctx.db.query('SELECT id,game_day,source,description,created_at,project_id FROM journal_entries WHERE company_id=$1 ORDER BY created_at DESC, id LIMIT $2', [co.id, Math.min(200, limit)])).rows;
  const ls = es.length ? (await ctx.db.query('SELECT entry_id,account_code,debit,credit FROM journal_lines WHERE entry_id = ANY($1) ORDER BY id', [es.map((e) => e.id)])).rows : [];
  return es.map((e) => ({ ...e, lines: ls.filter((l) => l.entry_id === e.id) }));
}

export async function markNotificationsRead(ctx: Ctx, accountId: string) {
  await ctx.db.query('UPDATE notifications SET read_at=now() WHERE read_at IS NULL AND company_id=(SELECT id FROM companies WHERE world_id=$1 AND account_id=$2)', [WORLD_ID, accountId]);
}

export async function worldInfo() {
  return { countries: COUNTRIES, cities: CITIES, districts: DISTRICTS, scenarios: SCENARIOS };
}

/** Worker: zaman bağlı süreçleri tüm şirketler için yerleştirir. */
export async function settleAll(ctx: Ctx) {
  const now = ctx.now();
  const ids = (await ctx.db.query(
    `SELECT DISTINCT c.id FROM companies c LEFT JOIN projects p ON p.company_id=c.id AND p.status IN ('permit_pending','construction')
     WHERE p.id IS NOT NULL OR c.last_accrual_day < $1
        OR EXISTS (SELECT 1 FROM tenders t WHERE t.winner_company_id=c.id AND t.status='awarded')
        OR EXISTS (SELECT 1 FROM facilities f WHERE f.company_id=c.id AND ((f.status='building' AND f.ready_at <= $2) OR (f.status='active' AND f.last_cycle_at <= $3)))
        OR EXISTS (SELECT 1 FROM land_applications a WHERE a.company_id=c.id AND a.status='pending' AND a.next_at <= $2)
        OR EXISTS (SELECT 1 FROM land_leases l WHERE l.company_id=c.id AND l.status='active' AND l.next_rent_at <= $2)
        OR EXISTS (SELECT 1 FROM plantings g WHERE g.company_id=c.id AND g.status='growing' AND g.ready_at <= $2)
        OR EXISTS (SELECT 1 FROM vehicles v WHERE v.company_id=c.id AND v.status='repair' AND v.repair_until <= $2)`,
    [gameDay(now), new Date(now), new Date(now - Math.round(10 * 60_000 * ctx.timeFactor))])).rows;
  for (const r of ids) await settleCompany(ctx, r.id);
}
