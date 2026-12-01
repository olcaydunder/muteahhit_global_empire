/**
 * A5: tesis kurma/yükseltme/durdurma/kapatma, Ar-Ge, dünya pazarında alım-satım.
 * Para hareketleri defterden; şirket satırı her işlemde önce kilitlenir.
 */
import {
  ACCOUNTS, FACILITY_BUILD_MS, FACILITY_SALVAGE, MAX_FACILITY_LEVEL, MAX_RESEARCH_LEVEL, SECTOR, SECTORS, SECTOR_CATEGORIES, SITE_NAMES, SKU, SKUS,
  DomainError, EXAM_BY_ID, LICENSE_FOR_SECTOR, cycleSpec, facilityOpex, gameDay, importPrice, priceFactor, researchCost, saleQuote, sectorEconomics, upgradeCost,
} from '@mge/domain';
import { WORLD_ID, withTx, type Tx } from './db';
import { cashOf, post } from './ledger';
import { hasDiploma } from './diploma';
import { branchUsage, companyOf, countryOfCity, requireBranch, settleCompany, type Ctx } from './game';
import { cycleMs, researchLevel, sellToWorld, takeInventory } from './production';



async function settleFor(ctx: Ctx, accountId: string) {
  const r = await ctx.db.query('SELECT id FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId]);
  if (r.rowCount) await settleCompany(ctx, r.rows[0].id);
  return r.rows[0]?.id as string | undefined;
}

async function soldToday(c: { query: Tx['query'] }, day: number) {
  const r = await c.query('SELECT sku, qty FROM world_sales WHERE world_id=$1 AND game_day=$2', [WORLD_ID, day]);
  return new Map<string, number>(r.rows.map((x: any) => [x.sku, Number(x.qty)]));
}

// ---------------- katalog ve genel görünüm ----------------
export async function industryOverview(ctx: Ctx, accountId: string) {
  const coId = await settleFor(ctx, accountId);
  if (!coId) throw new DomainError('NO_COMPANY', 'Önce şirket kur', 404);
  const now = ctx.now();
  const co = (await ctx.db.query('SELECT reputation FROM companies WHERE id=$1', [coId])).rows[0];
  const fac = (await ctx.db.query(`SELECT * FROM facilities WHERE company_id=$1 AND status <> 'closed' ORDER BY created_at`, [coId])).rows;
  const inv = (await ctx.db.query('SELECT sku, qty, value FROM inventory WHERE company_id=$1 AND qty > 0 ORDER BY sku', [coId])).rows;
  const res = new Map<string, number>((await ctx.db.query('SELECT category, level FROM research WHERE company_id=$1', [coId])).rows.map((r) => [r.category, r.level]));
  const sold = await soldToday(ctx.db as any, gameDay(now));
  const parcels = (await ctx.db.query(
    `SELECT p.id, p.no, p.district_id, p.city_id FROM parcels p WHERE p.owner_company_id=$1 AND p.status='owned' AND p.zoning='sanayi'
       AND NOT EXISTS (SELECT 1 FROM facilities f WHERE f.parcel_id=p.id AND f.status<>'closed')
       AND NOT EXISTS (SELECT 1 FROM market_listings m WHERE m.parcel_id=p.id AND m.status='active')`, [coId])).rows;
  return {
    reputation: co.reputation,
    timeFactor: ctx.timeFactor,
    facilities: fac.map((f) => {
      const s = SECTOR[f.sector_id];
      const r = res.get(s.category) ?? 0;
      const spec = cycleSpec(s, f.level, r);
      const period = cycleMs(s.cycleMin, ctx.timeFactor);
      return {
        id: f.id, name: f.name, countryCode: f.country_code, sectorId: s.id, sectorName: s.name, category: s.category, site: f.site, siteName: SITE_NAMES[f.site as keyof typeof SITE_NAMES],
        parcelId: f.parcel_id, level: f.level, status: f.status, starved: f.starved, bookValue: Number(f.book_value), produced: Number(f.produced),
        readyAt: f.ready_at, nextCycleAt: new Date(new Date(f.last_cycle_at).getTime() + period).toISOString(), cycleMs: period,
        output: { sku: s.output, name: SKU[s.output].name, unit: SKU[s.output].unit, perCycle: spec.out, service: SKU[s.output].service },
        inputs: spec.inputs.map((i) => ({ ...i, name: SKU[i.sku].name, unit: SKU[i.sku].unit })),
        opexDay: facilityOpex(s, f.level, !!f.parcel_id), upgradeCost: f.level < MAX_FACILITY_LEVEL ? upgradeCost(s, f.level + 1) : null,
        salvage: Math.round(Number(f.book_value) * FACILITY_SALVAGE), autoBuy: f.auto_buy, autoSell: f.auto_sell,
        canAutoBuy: s.inputs.some((i) => SKU[i.sku].importable), canAutoSell: !SKU[s.output].service,
      };
    }),
    inventory: inv.map((i) => {
      const k = SKU[i.sku];
      return { sku: i.sku, name: k?.name ?? i.sku, unit: k?.unit, qty: Number(i.qty), value: Number(i.value), price: k ? saleQuote(k, sold.get(k.id) ?? 0, 0).unit : 0 };
    }),
    research: SECTOR_CATEGORIES.map((cat) => {
      const level = res.get(cat) ?? 0;
      return { category: cat, level, nextCost: level < MAX_RESEARCH_LEVEL ? researchCost(level) : null, sectors: SECTORS.filter((s) => s.category === cat).length };
    }),
    industrialParcels: parcels,
    diplomas: (await ctx.db.query('SELECT profession FROM diplomas WHERE company_id=$1', [coId])).rows.map((r: any) => r.profession),
    serverTime: new Date(now).toISOString(),
  };
}

export function sectorCatalog() {
  return {
    categories: SECTOR_CATEGORIES,
    sectors: SECTORS.map((s) => {
      const e = sectorEconomics(s);
      return {
        id: s.id, name: s.name, category: s.category, facility: s.facility, site: s.site, siteName: SITE_NAMES[s.site],
        output: { sku: s.output, name: SKU[s.output].name, unit: SKU[s.output].unit, perCycle: s.batch, price: SKU[s.output].basePrice, service: SKU[s.output].service },
        inputs: s.inputs.map((i) => ({ sku: i.sku, name: SKU[i.sku].name, unit: SKU[i.sku].unit, qty: i.qty })),
        cycleMin: s.cycleMin, setupCost: s.setupCost, opexDay: s.opexDay, minReputation: s.minReputation,
        license: LICENSE_FOR_SECTOR[s.id] ? { id: LICENSE_FOR_SECTOR[s.id], title: EXAM_BY_ID[LICENSE_FOR_SECTOR[s.id]].title } : null,
        estDayNet: e.dayNet, paybackDays: e.paybackDays,
      };
    }),
  };
}

export async function worldMarket(ctx: Ctx) {
  const day = gameDay(ctx.now());
  const sold = await soldToday(ctx.db as any, day);
  return {
    day,
    skus: SKUS.map((k) => ({
      id: k.id, name: k.name, unit: k.unit, service: k.service, importable: k.importable, basePrice: k.basePrice, dailyDemand: k.dailyDemand,
      soldToday: sold.get(k.id) ?? 0, price: Math.round(k.basePrice * priceFactor(sold.get(k.id) ?? 0, k.dailyDemand)), importPrice: k.importable ? importPrice(k) : null,
      producers: SECTORS.filter((s) => s.output === k.id).map((s) => s.name),
    })),
  };
}

// ---------------- tesis işlemleri ----------------
export async function buildFacility(ctx: Ctx, accountId: string, b: any) {
  const s = SECTOR[String(b?.sectorId ?? '')];
  if (!s) throw new DomainError('VALIDATION', 'Geçersiz sektör');
  const parcelId = b?.parcelId ? String(b.parcelId) : null;
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const lic = LICENSE_FOR_SECTOR[s.id];
    if (lic && !(await hasDiploma(c, co.id, lic))) throw new DomainError('LICENSE_REQUIRED', `${s.facility} açmak için ${EXAM_BY_ID[lic].title} diploması gerekir. Meslekler ekranından ${EXAM_BY_ID[lic].name} sınavına gir (30 soru, 21 doğru ile geçersin).`, 403);
    if (co.reputation < s.minReputation) throw new DomainError('REPUTATION_REQUIRED', `Bu sektör için en az ${s.minReputation} itibar gerekir (şu an ${co.reputation})`, 403);
    let country = typeof b?.countryCode === 'string' ? b.countryCode : co.home_country;
    if (parcelId) {
      const pc = (await c.query('SELECT city_id FROM parcels WHERE id=$1', [parcelId])).rows[0];
      if (pc) country = countryOfCity(pc.city_id).code;
    }
    await requireBranch(c, co, country);
    const usage = await branchUsage(c, co, country);
    if (usage.facilities >= usage.limits.facilities) throw new DomainError('BRANCH_LIMIT', `Bu ülkede en çok ${usage.limits.facilities} tesis işletebilirsin; proje teslim ettikçe sınır artar`, 409);
    if (parcelId) {
      if (s.site !== 'osb') throw new DomainError('VALIDATION', 'Kendi sanayi parselin yalnız fabrika türü tesisler için kullanılır');
      const p = (await c.query('SELECT * FROM parcels WHERE id=$1 FOR UPDATE', [parcelId])).rows[0];
      if (!p || p.owner_company_id !== co.id) throw new DomainError('NOT_OWNER', 'Bu parsel senin değil', 403);
      if (p.zoning !== 'sanayi' || p.status !== 'owned') throw new DomainError('INVALID_ZONING', 'Fabrika yalnız boş sanayi parseline kurulur', 409);
      const busy = await c.query(`SELECT 1 FROM facilities WHERE parcel_id=$1 AND status<>'closed' UNION SELECT 1 FROM market_listings WHERE parcel_id=$1 AND status='active'`, [p.id]);
      if (busy.rowCount) throw new DomainError('PARCEL_BUSY', 'Bu parselde tesis var veya parsel pazarda', 409);
    }
    if ((await cashOf(c, co.id)) < s.setupCost) throw new DomainError('INSUFFICIENT_CASH', 'Kurulum için nakit yetersiz', 409);
    const now = ctx.now();
    const ready = now + Math.round(FACILITY_BUILD_MS * ctx.timeFactor);
    const n = Number((await c.query('SELECT count(*) FROM facilities WHERE company_id=$1 AND sector_id=$2', [co.id, s.id])).rows[0].count);
    const name = `${s.facility}${n ? ` ${n + 1}` : ''}`;
    let r;
    try {
      r = await c.query(
        `INSERT INTO facilities(company_id,sector_id,name,site,parcel_id,book_value,ready_at,last_cycle_at,opened_day,country_code) VALUES ($1,$2,$3,$4,$5,$6,$7,$7,$8,$9) RETURNING id`,
        [co.id, s.id, name, s.site, parcelId, s.setupCost, new Date(ready), gameDay(now), country]);
    } catch (e: any) { if (e?.code === '23505') throw new DomainError('PARCEL_BUSY', 'Bu parselde zaten tesis var', 409); throw e; }
    await post(c, co.id, now, { source: 'facility-build', sourceId: r.rows[0].id, description: `${name} kurulumu (${s.name})`, lines: [{ acct: ACCOUNTS.PLANT, debit: s.setupCost }, { acct: ACCOUNTS.CASH, credit: s.setupCost }] });
    return { id: r.rows[0].id, name, readyAt: new Date(ready).toISOString() };
  });
}

async function ownFacility(c: Tx, accountId: string, id: string) {
  const co = await companyOf(c, accountId, true);
  const f = (await c.query('SELECT * FROM facilities WHERE id=$1 FOR UPDATE', [id])).rows[0];
  if (!f || f.company_id !== co.id || f.status === 'closed') throw new DomainError('NOT_FOUND', 'Tesis bulunamadı', 404);
  return { co, f, s: SECTOR[f.sector_id] };
}

export async function upgradeFacility(ctx: Ctx, accountId: string, id: string) {
  await settleFor(ctx, accountId);
  return withTx(ctx.db, async (c) => {
    const { co, f, s } = await ownFacility(c, accountId, id);
    if (f.level >= MAX_FACILITY_LEVEL) throw new DomainError('MAX_LEVEL', 'Tesis en üst seviyede', 409);
    const cost = upgradeCost(s, f.level + 1);
    if ((await cashOf(c, co.id)) < cost) throw new DomainError('INSUFFICIENT_CASH', 'Yükseltme için nakit yetersiz', 409);
    const now = ctx.now();
    await post(c, co.id, now, { source: 'facility-upgrade', sourceId: `${f.id}:${f.level + 1}`, description: `${f.name} seviye ${f.level + 1}`, lines: [{ acct: ACCOUNTS.PLANT, debit: cost }, { acct: ACCOUNTS.CASH, credit: cost }] });
    await c.query('UPDATE facilities SET level=level+1, book_value=book_value+$2, version=version+1 WHERE id=$1', [f.id, cost]);
    return { level: f.level + 1, cost };
  });
}

export async function setFacilityStatus(ctx: Ctx, accountId: string, id: string, paused: boolean) {
  await settleFor(ctx, accountId);
  return withTx(ctx.db, async (c) => {
    const { f } = await ownFacility(c, accountId, id);
    if (f.status === 'building') throw new DomainError('INVALID_STATE', 'Kurulum sürüyor', 409);
    if (paused && f.status === 'active') await c.query(`UPDATE facilities SET status='paused' WHERE id=$1`, [f.id]);
    if (!paused && f.status === 'paused') await c.query(`UPDATE facilities SET status='active', last_cycle_at=$2, starved=false WHERE id=$1`, [f.id, new Date(ctx.now())]);
    return { status: paused ? 'paused' : 'active' };
  });
}

export async function closeFacility(ctx: Ctx, accountId: string, id: string) {
  await settleFor(ctx, accountId);
  return withTx(ctx.db, async (c) => {
    const { co, f } = await ownFacility(c, accountId, id);
    const book = Number(f.book_value);
    const salvage = Math.round(book * FACILITY_SALVAGE);
    const lines: { acct: string; debit?: number; credit?: number }[] = [];
    if (salvage > 0) lines.push({ acct: ACCOUNTS.CASH, debit: salvage });
    if (book - salvage > 0) lines.push({ acct: ACCOUNTS.ASSET_GAIN, debit: book - salvage });
    if (book > 0) lines.push({ acct: ACCOUNTS.PLANT, credit: book });
    if (lines.length) await post(c, co.id, ctx.now(), { source: 'facility-close', sourceId: f.id, description: `${f.name} kapatıldı, ekipman satıldı`, lines });
    await c.query(`UPDATE facilities SET status='closed', closed_at=$2, book_value=0 WHERE id=$1`, [f.id, new Date(ctx.now())]);
    return { salvage };
  });
}

export async function doResearch(ctx: Ctx, accountId: string, category: unknown) {
  if (typeof category !== 'string' || !SECTOR_CATEGORIES.includes(category)) throw new DomainError('VALIDATION', 'Geçersiz araştırma alanı');
  await settleFor(ctx, accountId);
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const level = await researchLevel(c, co.id, category);
    if (level >= MAX_RESEARCH_LEVEL) throw new DomainError('MAX_LEVEL', 'Bu alanda araştırma tamamlandı', 409);
    const cost = researchCost(level);
    if ((await cashOf(c, co.id)) < cost) throw new DomainError('INSUFFICIENT_CASH', 'Ar-Ge için nakit yetersiz', 409);
    await post(c, co.id, ctx.now(), { source: 'research', sourceId: `${category}:${level + 1}`, description: `Ar-Ge: ${category} seviye ${level + 1}`, lines: [{ acct: ACCOUNTS.RND, debit: cost }, { acct: ACCOUNTS.CASH, credit: cost }] });
    await c.query('INSERT INTO research(company_id,category,level) VALUES ($1,$2,1) ON CONFLICT (company_id,category) DO UPDATE SET level=research.level+1', [co.id, category]);
    return { category, level: level + 1, cost };
  });
}

// ---------------- dünya pazarında alım-satım ----------------
const qtyOk = (q: unknown): q is number => typeof q === 'number' && Number.isFinite(q) && q > 0 && q <= 1e9;

export async function sellGoods(ctx: Ctx, accountId: string, sku: unknown, qty: unknown) {
  const k = SKU[String(sku)];
  if (!k || k.service) throw new DomainError('VALIDATION', 'Geçersiz ürün');
  if (!qtyOk(qty)) throw new DomainError('INVALID_AMOUNT', 'Geçersiz miktar');
  await settleFor(ctx, accountId);
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const have = Number((await c.query('SELECT qty FROM inventory WHERE company_id=$1 AND sku=$2 FOR UPDATE', [co.id, k.id])).rows[0]?.qty ?? 0);
    if (have + 1e-9 < qty) throw new DomainError('INSUFFICIENT_STOCK', 'Stok yetersiz', 409);
    const now = ctx.now();
    const cost = await takeInventory(c, co.id, k.id, qty);
    const q = await sellToWorld(c, co.id, k, qty, cost, now, `${k.id}:${now}:${Math.random().toString(36).slice(2, 8)}`, `Dünya pazarına satış: ${qty.toLocaleString('tr-TR')} ${k.unit} ${k.name}`);
    return { unitPrice: q.unit, total: q.total, cost, profit: q.total - cost };
  });
}

export async function buyGoods(ctx: Ctx, accountId: string, sku: unknown, qty: unknown) {
  const k = SKU[String(sku)];
  if (!k || !k.importable) throw new DomainError('VALIDATION', 'Bu ürün pazardan alınamaz');
  if (!qtyOk(qty)) throw new DomainError('INVALID_AMOUNT', 'Geçersiz miktar');
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const total = Math.round(importPrice(k) * qty);
    if (total <= 0) throw new DomainError('INVALID_AMOUNT', 'Geçersiz miktar');
    if ((await cashOf(c, co.id)) < total) throw new DomainError('INSUFFICIENT_CASH', 'Nakit yetersiz', 409);
    const now = ctx.now();
    await post(c, co.id, now, { source: 'goods-buy', sourceId: `${k.id}:${now}:${Math.random().toString(36).slice(2, 8)}`, description: `Pazardan alım: ${qty.toLocaleString('tr-TR')} ${k.unit} ${k.name}`, lines: [{ acct: ACCOUNTS.GOODS, debit: total }, { acct: ACCOUNTS.CASH, credit: total }] });
    await c.query(`INSERT INTO inventory(company_id,sku,qty,value) VALUES ($1,$2,$3,$4) ON CONFLICT (company_id,sku) DO UPDATE SET qty=inventory.qty+EXCLUDED.qty, value=inventory.value+EXCLUDED.value`, [co.id, k.id, qty, total]);
    return { total, unitPrice: importPrice(k) };
  });
}

export async function setAutomation(ctx: Ctx, accountId: string, id: string, b: any) {
  await settleFor(ctx, accountId);
  return withTx(ctx.db, async (c) => {
    const { f } = await ownFacility(c, accountId, id);
    const autoBuy = b?.autoBuy === undefined ? f.auto_buy : !!b.autoBuy;
    const autoSell = b?.autoSell === undefined ? f.auto_sell : !!b.autoSell;
    await c.query('UPDATE facilities SET auto_buy=$2, auto_sell=$3, version=version+1 WHERE id=$1', [f.id, autoBuy, autoSell]);
    return { autoBuy, autoSell };
  });
}
