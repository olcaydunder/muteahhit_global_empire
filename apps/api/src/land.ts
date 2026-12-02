/**
 * Arazi ekranı ve işlemleri: il/ilçe/mahalle listeleri, mahalle parselleri, parsel ayrıntısı (nitelik, ağaçlar,
 * başvuru seçenekleri), başvuru açma, ekim, fidan dikimi, hasat, kira feshi ve "arazilerim" özeti.
 * Para hareketleri defterden; şirket satırı önce kilitlenir. İstemciden gelen tutar/süre/sonuç kabul edilmez.
 */
import { newsPrice } from './newsfx';
import { perk } from './diploma';
import { randomUUID } from 'node:crypto';
import { ACCOUNTS, APPLICATIONS, FIELD_CROP, FIELD_CROPS, LAND, ORCHARD, ORCHARDS, SKU, DomainError, agriValuePerM2, cropNeedsWater, fieldHarvest, imarChance, imarFees, isProtectedSoil, landLabel, leaseRentPerSeason, stateUseTerms, orchardHarvest, regionOf, between, treeAgeFactor, SOIL, type ApplicationKind, srng, climatePlate, COUNTRY, WORLD_CELL, worldCellFromId } from '@mge/domain';
import { WORLD_ID, withTx, type Tx } from './db';
import { cashOf, post } from './ledger';
import { addInventory } from './production';
import { companyOf, districtOf, settleCompany, type Ctx } from './game';
import { abandonPlanting, ensureMahalle, mahalleKind, orchardAge, urbanOf, zonedValue } from './landcore';
import { ilceOf, ilcelerOfCity, mahalleOf, mahallelerOf } from './trgeo';

export const PARCEL_COLS = `p.id,p.city_id,p.district_id,p.mahalle_id,p.no,p.area_m2,p.frontage_m,p.depth_m,p.corner,p.slope,p.view_factor,p.zoning,p.kaks,p.taks,p.max_floors,p.ground_risk,
  p.asking_price,p.transit,p.status,p.geom,p.owner_type,p.orchard,p.tree_count,p.trees_planted_at,p.last_harvest_at,p.soil_class,p.irrigated,p.value_factor,p.dop_pct,p.built_pct,
  p.owner_company_id, c.name AS owner_name, c.color AS owner_color, c.short_name AS owner_short,
  pr.id AS project_id, pr.status AS project_status, (pr.design->>'floors')::int AS floors, pr.name AS project_name,
  l.company_id AS lessee_id, lc.name AS lessee_name, lc.color AS lessee_color,
  g.crop AS planting_crop, g.status AS planting_status, g.ready_at AS planting_ready_at`;
export const PARCEL_JOINS = `FROM parcels p LEFT JOIN companies c ON c.id=p.owner_company_id LEFT JOIN projects pr ON pr.id=p.project_id
  LEFT JOIN land_leases l ON l.parcel_id=p.id AND l.status='active' LEFT JOIN companies lc ON lc.id=l.company_id
  LEFT JOIN plantings g ON g.parcel_id=p.id AND g.status IN ('growing','ready')`;

async function companyIdOf(ctx: Ctx, accountId: string) {
  const r = await ctx.db.query('SELECT id FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId]);
  return r.rows[0]?.id as string | undefined;
}

// ---------------- coğrafya ----------------
export function ilList(cityId: string) {
  return ilcelerOfCity(cityId).map((i) => ({ id: i.id, name: i.name, pop: i.pop, km2: i.km2, center: i.center, urban: Math.round(i.urban * 100) / 100, mahalleCount: mahallelerOf(i.id).length }));
}
export async function ilceDetail(ctx: Ctx, accountId: string, ilceId: string) {
  const il = ilceOf(ilceId);
  if (!il) throw new DomainError('NOT_FOUND', 'İlçe bulunamadı', 404);
  const coId = await companyIdOf(ctx, accountId);
  const mine = coId ? (await ctx.db.query(
    `SELECT p.mahalle_id, count(*)::int n FROM parcels p LEFT JOIN land_leases l ON l.parcel_id=p.id AND l.status='active'
     WHERE p.district_id=$1 AND p.mahalle_id IS NOT NULL AND (p.owner_company_id=$2 OR l.company_id=$2) GROUP BY 1`, [ilceId, coId])).rows : [];
  const gen = new Set((await ctx.db.query('SELECT id FROM generated_mahalle WHERE district_id=$1', [ilceId])).rows.map((r) => r.id));
  const mm = new Map(mine.map((r) => [r.mahalle_id, r.n]));
  return {
    ilce: { id: il.id, name: il.name, pop: il.pop, km2: il.km2, center: il.center, outline: il.outline, urban: il.urban, saleM2: il.def.saleM2, landM2: il.def.landM2, blurb: il.def.blurb, cityId: il.cityId },
    mahalleler: mahallelerOf(il.id).map((m) => ({ id: m.id, name: m.name, kind: m.kind, pop: m.pop, lat: m.lat, lon: m.lon, opened: gen.has(m.id), mine: mm.get(m.id) ?? 0 })),
  };
}
export async function mahalleParcels(ctx: Ctx, mahalleId: string) {
  if (mahalleId.startsWith('wg-')) { // dünya hücresi: "haritada göster" odağı için mahalle gibi sunulur
    const cell = worldCellFromId(mahalleId);
    if (!cell) throw new DomainError('NOT_FOUND', 'Bölge bulunamadı', 404);
    const rows = (await ctx.db.query(`SELECT ${PARCEL_COLS} ${PARCEL_JOINS} WHERE p.mahalle_id=$1 ORDER BY p.id`, [mahalleId])).rows;
    return { mahalle: { id: mahalleId, name: 'Dünya parselleri', kind: 'k', rural: true, lat: cell.lat0 + WORLD_CELL.size / 2, lon: cell.lon0 + WORLD_CELL.size / 2, ilce: null }, parcels: rows.map(decorate) };
  }
  const m = await ensureMahalle(ctx, mahalleId, ctx.now());
  if (!m) throw new DomainError('NOT_FOUND', 'Mahalle bulunamadı', 404);
  const rows = (await ctx.db.query(`SELECT ${PARCEL_COLS} ${PARCEL_JOINS} WHERE p.mahalle_id=$1 ORDER BY p.id`, [mahalleId])).rows;
  return { mahalle: { ...m, ilce: ilceOf(m.ilceId)?.name }, parcels: rows.map(decorate) };
}
/** Parselin tarım bölgesi: Türkiye'de ilçenin ili; dünyada enleme göre iklim kuşağı benzeri. */
export function plateOf(p: any): number {
  const il = ilceOf(p.district_id);
  if (il) return il.plate;
  const lat = Array.isArray(p.geom) && p.geom[0] ? Number(p.geom[0][0]) : null;
  return lat != null && String(p.district_id).startsWith('wd-') ? climatePlate(lat) : 34;
}
/** Tarım değerlerini ülke fiyat düzeyine taşır (Türkiye ve hazır bölgeler = 1). */
export function agriK(p: any): number {
  const m = /^wd-([a-z]{2})-/.exec(String(p.district_id));
  return m ? Math.max(0.35, COUNTRY[m[1].toUpperCase()]?.priceIndex ?? 1) : 1;
}
export function decorate(p: any) {
  const ask = p.asking_price != null && p.city_id ? newsPrice(p.asking_price, p.district_id, p.city_id) : p.asking_price;
  return { ...p, asking_price: ask != null ? String(ask) : ask, base_price: p.asking_price, label: landLabel(p), district_name: districtOf(p.district_id).name, mahalle_name: p.mahalle_id ? mahalleOf(p.mahalle_id)?.name ?? null : null, world: typeof p.mahalle_id === 'string' && p.mahalle_id.startsWith('wg-') };
}

// ---------------- parsel ayrıntısı ve seçenekler ----------------
export async function parcelDetail(ctx: Ctx, accountId: string, parcelId: string) {
  const coId = await companyIdOf(ctx, accountId);
  if (coId) await settleCompany(ctx, coId);
  const p = (await ctx.db.query(`SELECT ${PARCEL_COLS} ${PARCEL_JOINS} WHERE p.id=$1`, [parcelId])).rows[0];
  if (!p) throw new DomainError('NOT_FOUND', 'Parsel bulunamadı', 404);
  const co = coId ? (await ctx.db.query('SELECT * FROM companies WHERE id=$1', [coId])).rows[0] : null;
  const now = ctx.now();
  const tf = ctx.timeFactor;
  const il = ilceOf(p.district_id);
  const plate = plateOf(p);
  const aK = agriK(p);
  const reg = regionOf(plate);
  const area = Number(p.area_m2);
  const mine = !!co && p.owner_company_id === co.id;
  const lessee = !!co && p.lessee_id === co.id;
  const apps = co ? (await ctx.db.query('SELECT id,kind,status,stage,next_at,history,reason,fee,params,created_at,decided_at FROM land_applications WHERE parcel_id=$1 AND company_id=$2 ORDER BY created_at DESC LIMIT 10', [p.id, co.id])).rows : [];
  const pending = new Set(apps.filter((a) => a.status === 'pending').map((a) => a.kind));
  const planting = co ? (await ctx.db.query(`SELECT * FROM plantings WHERE parcel_id=$1 AND company_id=$2 AND status IN ('growing','ready')`, [p.id, co.id])).rows[0] ?? null : null;
  const lease = co ? (await ctx.db.query(`SELECT * FROM land_leases WHERE parcel_id=$1 AND company_id=$2 AND status='active'`, [p.id, co.id])).rows[0] ?? null : null;
  const kind = mahalleKind(p);
  const farmer = p.zoning === 'tarim' && ((mine && p.status === 'owned') || lessee);
  const o = p.orchard ? ORCHARD[p.orchard] : null;
  const age = orchardAge(p, now, tf);
  const season = LAND.seasonMs * tf;
  const nextHarvestAt = o ? Math.max(p.last_harvest_at ? new Date(p.last_harvest_at).getTime() + season : 0, p.trees_planted_at ? new Date(p.trees_planted_at).getTime() + o.first * season : 0) : null;
  const orchardInfo = o ? {
    id: o.id, name: o.name, emoji: o.emoji, unit: o.unit, trees: p.tree_count, ageSeasons: age, first: o.first, mature: o.mature, ageFactor: Math.round(treeAgeFactor(o, age) * 100) / 100,
    preview: orchardHarvest(o, p.tree_count, age, p.soil_class), nextHarvestAt: nextHarvestAt ? new Date(nextHarvestAt).toISOString() : null, protectedTree: !!o.protectedTree,
  } : null;
  const fields = FIELD_CROPS.map((f) => {
    const regional = reg.fields.includes(f.id);
    const h = fieldHarvest(f, area, !!p.irrigated, p.soil_class, regional);
    return { id: f.id, name: f.name, emoji: f.emoji, regional, needsWater: cropNeedsWater(f), allowed: !(cropNeedsWater(f) && !p.irrigated), cost: h.cost, qty: h.qty, value: h.value, price: SKU[f.sku]?.basePrice ?? 0 };
  });
  const fidanPrice = SKU.fidan?.basePrice ?? 6000;
  const orchards = ORCHARDS.map((x) => {
    const trees = Math.max(1, Math.round((x.perDa * area) / 1000));
    const mature = orchardHarvest(x, trees, x.mature, p.soil_class);
    return { id: x.id, name: x.name, emoji: x.emoji, unit: x.unit, regional: reg.orchards.includes(x.id), trees, cost: trees * (fidanPrice + LAND.fidanLabor), first: x.first, mature: x.mature, matureValue: mature.value - mature.cost };
  });
  const use = stateUseTerms(p.zoning, area, districtOf(p.district_id).landM2, aK);
  const stateOps = co && use ? await stateOpsOf(ctx.db, co.id) : 0;
  const fees = imarFees(area);
  const chance = imarChance({ mahalleKind: kind, urban: urbanOf(p), reputation: co?.reputation ?? 0, orchard: !!p.orchard });
  const options = {
    imar: mine && p.status === 'owned' && p.zoning === 'tarim' ? {
      can: !p.orchard && !planting && !pending.has('imar'), why: p.orchard ? 'Önce dikili ağaçlar için söküm izni almalısın (dikili tarım arazisi).' : planting ? 'Ekili ürün varken başvuru yapılamaz; önce hasat et.' : pending.has('imar') ? 'Süren bir imar başvurun var.' : null,
      fee: fees.harc + fees.plan, harc: fees.harc, plan: fees.plan, chance: isProtectedSoil(p.soil_class) ? 0 : Math.round(chance * (1 - 0.1) * 100) / 100, protectedSoil: isProtectedSoil(p.soil_class),
      dop: [LAND.dopMin, LAND.dopMax], valueKonut: zonedValue(p, area * (1 - (LAND.dopMin + LAND.dopMax) / 2), 'konut'), valueSanayi: zonedValue(p, area * (1 - (LAND.dopMin + LAND.dopMax) / 2), 'sanayi'),
      seconds: APPLICATIONS.imar.stages.reduce((a, s) => a + s.sec, 0) * tf,
    } : null,
    soku: mine && p.orchard ? { can: !pending.has('soku') && !planting, fee: LAND.sokumFee + p.tree_count * LAND.sokumPerTree, wood: Math.round(p.tree_count * 0.15 * 10) / 10, protectedTree: !!o?.protectedTree, seconds: APPLICATIONS.soku.stages.reduce((a, s) => a + s.sec, 0) * tf } : null,
    kiralama: p.owner_type === 'hazine' && !p.owner_company_id && (p.zoning === 'tarim' || use) && !p.lessee_id ? {
      can: !!co && !pending.has('kiralama') && (!use || stateOps < LAND.maxStateOps), why: use && stateOps >= LAND.maxStateOps ? `Aynı anda en çok ${LAND.maxStateOps} işletme kiran olabilir.` : null,
      fee: LAND.kiraFee, rent: use ? use.rent : Math.round(leaseRentPerSeason(plate, area, !!p.irrigated, p.soil_class) * aK), seconds: APPLICATIONS.kiralama.stages.reduce((a, s) => a + s.sec, 0) * tf,
      use: use ? { name: use.name, emoji: use.emoji, info: use.info, income: use.income, odun: use.odun, count: stateOps, max: LAND.maxStateOps } : null,
    } : null,
    ekim: farmer && !p.orchard && !planting && !pending.has('imar') ? { fields } : null,
    fidan: mine && p.status === 'owned' && p.zoning === 'tarim' && !p.orchard && !planting && !pending.size ? { orchards } : null,
  };
  return {
    parcel: decorate(p), mine, lessee, farmer, orchard: orchardInfo, region: reg, soilName: SOIL[p.soil_class], protectedSoil: isProtectedSoil(p.soil_class),
    agriValue: Math.round(area * agriValuePerM2(plate, !!p.irrigated, p.soil_class) * aK), zonedValueKonut: p.zoning === 'tarim' ? zonedValue(p, area * 0.65, 'konut') : null,
    planting: planting ? { ...planting, cropName: FIELD_CROP[planting.crop]?.name, emoji: FIELD_CROP[planting.crop]?.emoji, expected_qty: undefined, estimate: Number(planting.expected_qty) > 0 ? [Math.round(Number(planting.expected_qty) * 0.85 * 10) / 10, Math.round(Number(planting.expected_qty) * 1.1 * 10) / 10] : [0, 0] } : null,
    lease, leaseUse: lease && use ? { name: use.name, emoji: use.emoji, income: Math.round(Number(lease.rent_per_season) * use.margin), odun: use.odun } : null, applications: apps.map((a) => ({ ...a, name: APPLICATIONS[a.kind as ApplicationKind].name, emoji: APPLICATIONS[a.kind as ApplicationKind].emoji, stages: APPLICATIONS[a.kind as ApplicationKind].stages })),
    options, mahalle: p.mahalle_id ? mahalleOf(p.mahalle_id) : null, ilce: il ? { id: il.id, name: il.name } : null, serverTime: new Date(now).toISOString(),
  };
}

/** Şirketin tarım dışı devlet arazisi işletme kirası sayısı (süren başvurular dâhil). */
async function stateOpsOf(c: { query: Tx['query'] }, coId: string) {
  const r = await c.query(
    `SELECT (SELECT count(*) FROM land_leases l JOIN parcels p ON p.id=l.parcel_id WHERE l.company_id=$1 AND l.status='active' AND p.zoning <> 'tarim')
          + (SELECT count(*) FROM land_applications a JOIN parcels p ON p.id=a.parcel_id WHERE a.company_id=$1 AND a.status='pending' AND a.kind='kiralama' AND p.zoning <> 'tarim') AS n`, [coId]);
  return Number(r.rows[0].n);
}

// ---------------- başvuru ----------------
export async function apply(ctx: Ctx, accountId: string, parcelId: string, kind: unknown, target: unknown) {
  if (kind !== 'imar' && kind !== 'soku' && kind !== 'kiralama') throw new DomainError('VALIDATION', 'Geçersiz başvuru türü');
  const now = ctx.now();
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const p = (await c.query('SELECT * FROM parcels WHERE id=$1 FOR UPDATE', [parcelId])).rows[0];
    if (!p) throw new DomainError('NOT_FOUND', 'Parsel bulunamadı', 404);
    const area = Number(p.area_m2);
    const il = ilceOf(p.district_id);
    let fee = 0;
    const params: any = {};
    const busyPlant = (await c.query(`SELECT 1 FROM plantings WHERE parcel_id=$1 AND status IN ('growing','ready')`, [p.id])).rowCount;
    if (kind === 'imar') {
      if (p.owner_company_id !== co.id || p.status !== 'owned') throw new DomainError('NOT_OWNER', 'Yalnız sahibi olduğun boş araziye imar başvurusu yapılır', 403);
      if (p.zoning !== 'tarim') throw new DomainError('VALIDATION', 'Bu parsel zaten imarlı veya imar değişikliğine kapalı', 409);
      if (p.orchard) throw new DomainError('HAS_TREES', 'Dikili tarım arazisi: önce ağaç sökümü izni almalısın', 409);
      if (busyPlant) throw new DomainError('LAND_BUSY', 'Ekili ürün varken imar başvurusu yapılamaz; önce hasat et', 409);
      const t = target === 'sanayi' ? 'sanayi' : 'konut';
      params.target = t;
      const f = imarFees(area);
      fee = f.harc + f.plan;
    } else if (kind === 'soku') {
      if (p.owner_company_id !== co.id || p.status !== 'owned') throw new DomainError('NOT_OWNER', 'Bu parsel senin değil', 403);
      if (!p.orchard) throw new DomainError('VALIDATION', 'Parselde sökülecek ağaç yok', 409);
      if (busyPlant) throw new DomainError('LAND_BUSY', 'Parselde ekili ürün var', 409);
      fee = LAND.sokumFee + p.tree_count * LAND.sokumPerTree;
    } else {
      const use = stateUseTerms(p.zoning, area, districtOf(p.district_id).landM2, agriK(p));
      if (p.owner_type !== 'hazine' || p.owner_company_id || (p.zoning !== 'tarim' && !use)) throw new DomainError('VALIDATION', 'Yalnız devlet (hazine) arazileri kiralanabilir', 409);
      if (use && (await stateOpsOf(c, co.id)) >= LAND.maxStateOps) throw new DomainError('LIMIT', `Aynı anda en çok ${LAND.maxStateOps} işletme kiran olabilir (mera, orman, park, kamu alanı)`, 409);
      const busy = await c.query(`SELECT 1 FROM land_leases WHERE parcel_id=$1 AND status='active'`, [p.id]);
      if (busy.rowCount) throw new DomainError('LEASED', 'Bu arazi şu an kirada', 409);
      params.rent = use ? use.rent : Math.round(leaseRentPerSeason(plateOf(p), area, !!p.irrigated, p.soil_class) * agriK(p));
      if (use) params.use = use.zoning;
      fee = LAND.kiraFee;
    }
    const dup = await c.query(`SELECT 1 FROM land_applications WHERE parcel_id=$1 AND kind=$2 AND company_id=$3 AND status='pending'`, [p.id, kind, co.id]);
    if (dup.rowCount) throw new DomainError('DUPLICATE', 'Bu parsel için süren aynı başvurun var', 409);
    if ((await cashOf(c, co.id)) < fee) throw new DomainError('INSUFFICIENT_CASH', 'Başvuru harcı için nakit yetersiz', 409);
    const def = APPLICATIONS[kind];
    const id = randomUUID();
    const first = Math.max(1000, Math.round(def.stages[0].sec * 1000 * ctx.timeFactor));
    await c.query(`INSERT INTO land_applications(id,company_id,parcel_id,kind,next_at,params,fee,history) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [id, co.id, p.id, kind, new Date(now + first), params, fee, JSON.stringify([{ stage: -1, name: 'Başvuru yapıldı', at: new Date(now).toISOString(), ok: true, note: `${def.name} başvurusu alındı` }])]);
    if (fee > 0) await post(c, co.id, now, { source: 'land-fee', sourceId: id, description: `${def.name} harç ve bedelleri: ${p.no}`, lines: [{ acct: ACCOUNTS.PERMIT_FEES, debit: fee }, { acct: ACCOUNTS.CASH, credit: fee }] });
    return { id, kind, fee, stages: def.stages.length };
  });
}

export async function cancelApplication(ctx: Ctx, accountId: string, id: string) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const r = await c.query(`UPDATE land_applications SET status='cancelled', decided_at=$3, reason='Başvuru sahibi geri çekti' WHERE id=$1 AND company_id=$2 AND status='pending' RETURNING id`, [id, co.id, new Date(ctx.now())]);
    if (!r.rowCount) throw new DomainError('NOT_FOUND', 'Süren başvuru bulunamadı', 404);
    return { ok: true };
  });
}

// ---------------- tarım ----------------
async function farmable(c: Tx, co: any, parcelId: string) {
  const p = (await c.query('SELECT * FROM parcels WHERE id=$1 FOR UPDATE', [parcelId])).rows[0];
  if (!p) throw new DomainError('NOT_FOUND', 'Parsel bulunamadı', 404);
  const lease = (await c.query(`SELECT * FROM land_leases WHERE parcel_id=$1 AND status='active'`, [p.id])).rows[0];
  const own = p.owner_company_id === co.id && p.status === 'owned';
  const leased = lease?.company_id === co.id;
  if (!own && !leased) throw new DomainError('NOT_OWNER', 'Bu araziyi işleyemezsin: sahibi veya kiracısı değilsin', 403);
  if (p.zoning !== 'tarim') throw new DomainError('VALIDATION', 'Yalnız tarım arazisinde (tarla/bahçe) ekim yapılır', 409);
  return { p, own, leased };
}

export async function plant(ctx: Ctx, accountId: string, parcelId: string, crop: unknown) {
  const f = typeof crop === 'string' ? FIELD_CROP[crop] : undefined;
  if (!f) throw new DomainError('VALIDATION', 'Geçersiz ürün');
  const now = ctx.now();
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const { p } = await farmable(c, co, parcelId);
    if (p.orchard) throw new DomainError('HAS_TREES', 'Bahçede tarla ürünü ekilemez; önce ağaçları söktür', 409);
    if (cropNeedsWater(f) && !p.irrigated) throw new DomainError('NO_WATER', `${f.name} yalnız sulu arazide yetişir`, 409);
    const busy = await c.query(`SELECT 1 FROM plantings WHERE parcel_id=$1 AND status IN ('growing','ready') UNION ALL SELECT 1 FROM land_applications WHERE parcel_id=$1 AND kind='imar' AND status='pending'`, [p.id]);
    if (busy.rowCount) throw new DomainError('LAND_BUSY', 'Parselde ekili ürün veya süren imar başvurusu var', 409);
    const il = ilceOf(p.district_id);
    const regional = regionOf(plateOf(p)).fields.includes(f.id);
    const id = randomUUID();
    const luck = between(srng(`hava:${id}`), 0.82, 1.15);
    const h = fieldHarvest(f, Number(p.area_m2), !!p.irrigated, p.soil_class, regional, luck * (await perk(c, co.id, 'harvest')));
    if ((await cashOf(c, co.id)) < h.cost) throw new DomainError('INSUFFICIENT_CASH', 'Tohum, gübre ve işçilik için nakit yetersiz', 409);
    const ready = now + Math.max(1000, Math.round(LAND.growMs * ctx.timeFactor));
    await c.query('INSERT INTO plantings(id,company_id,parcel_id,crop,planted_at,ready_at,cost,expected_qty) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [id, co.id, p.id, f.id, new Date(now), new Date(ready), h.cost, h.qty]);
    if (h.cost > 0) await post(c, co.id, now, { source: 'land-plant', sourceId: id, description: `${f.name} ekimi: ${p.no}`, lines: [{ acct: ACCOUNTS.CROP_WIP, debit: h.cost }, { acct: ACCOUNTS.CASH, credit: h.cost }] });
    return { id, readyAt: new Date(ready).toISOString(), cost: h.cost };
  });
}

export async function plantOrchard(ctx: Ctx, accountId: string, parcelId: string, orchard: unknown) {
  const o = typeof orchard === 'string' ? ORCHARD[orchard] : undefined;
  if (!o) throw new DomainError('VALIDATION', 'Geçersiz fidan türü');
  const now = ctx.now();
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const { p, own } = await farmable(c, co, parcelId);
    if (!own) throw new DomainError('LEASED_NO_TREES', 'Kiralık hazine arazisine kalıcı ağaç dikilemez', 409);
    if (p.orchard) throw new DomainError('HAS_TREES', 'Parselde zaten bahçe var', 409);
    const busy = await c.query(`SELECT 1 FROM plantings WHERE parcel_id=$1 AND status IN ('growing','ready') UNION ALL SELECT 1 FROM land_applications WHERE parcel_id=$1 AND status='pending'`, [p.id]);
    if (busy.rowCount) throw new DomainError('LAND_BUSY', 'Parselde ekili ürün veya süren başvuru var', 409);
    const trees = Math.max(1, Math.round((o.perDa * Number(p.area_m2)) / 1000));
    const cost = trees * ((SKU.fidan?.basePrice ?? 6000) + LAND.fidanLabor);
    if ((await cashOf(c, co.id)) < cost) throw new DomainError('INSUFFICIENT_CASH', 'Fidan ve dikim için nakit yetersiz', 409);
    const sid = randomUUID();
    await post(c, co.id, now, { source: 'land-fidan', sourceId: sid, description: `${o.name} kuruldu (${trees} ${o.unit}): ${p.no}`, lines: [{ acct: ACCOUNTS.LAND, debit: cost }, { acct: ACCOUNTS.CASH, credit: cost }] });
    await c.query('UPDATE parcels SET orchard=$2, tree_count=$3, trees_planted_at=$4, last_harvest_at=NULL, version=version+1 WHERE id=$1', [p.id, o.id, trees, new Date(now)]);
    return { trees, cost, firstHarvestSeasons: o.first };
  });
}

export async function harvest(ctx: Ctx, accountId: string, parcelId: string) {
  const now = ctx.now();
  const coId = await companyIdOf(ctx, accountId);
  if (coId) await settleCompany(ctx, coId);
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const { p, own } = await farmable(c, co, parcelId);
    const g = (await c.query(`SELECT * FROM plantings WHERE parcel_id=$1 AND company_id=$2 AND status IN ('growing','ready') FOR UPDATE`, [p.id, co.id])).rows[0];
    if (g) {
      if (new Date(g.ready_at).getTime() > now) throw new DomainError('NOT_READY', 'Ürün henüz yetişmedi', 409);
      const f = FIELD_CROP[g.crop];
      const qty = Number(g.expected_qty);
      await c.query(`UPDATE plantings SET status='harvested', harvested_at=$2, qty=$3 WHERE id=$1`, [g.id, new Date(now), qty]);
      if (qty > 0) await addInventory(c, co.id, f.sku, qty, Number(g.cost));
      if (Number(g.cost) > 0) await post(c, co.id, now, { source: 'land-harvest', sourceId: g.id, description: `${f.name} hasadı: ${qty} ton`, lines: [{ acct: ACCOUNTS.GOODS, debit: Number(g.cost) }, { acct: ACCOUNTS.CROP_WIP, credit: Number(g.cost) }] });
      await c.query(`INSERT INTO land_harvests(company_id,parcel_id,sku,qty,kind,at) VALUES ($1,$2,$3,$4,'tarla',$5)`, [co.id, p.id, f.sku, qty, new Date(now)]);
      return { kind: 'tarla', crop: f.name, qty, sku: f.sku, value: Math.round(qty * (SKU[f.sku]?.basePrice ?? 0)) };
    }
    if (!p.orchard || !own) throw new DomainError('NOTHING', 'Hasat edilecek ürün yok', 409);
    const o = ORCHARD[p.orchard];
    const season = Math.max(1000, Math.round(LAND.seasonMs * ctx.timeFactor));
    const age = orchardAge(p, now, ctx.timeFactor);
    if (age < o.first) throw new DomainError('NOT_READY', `Ağaçlar henüz meyve vermiyor (${age}/${o.first}. sezon)`, 409);
    if (p.last_harvest_at && new Date(p.last_harvest_at).getTime() + season > now) throw new DomainError('NOT_READY', 'Bu sezonun hasadı yapıldı; sonraki sezonu bekle', 409);
    const seasonNo = Math.floor(now / season);
    const h = orchardHarvest(o, p.tree_count, age, p.soil_class, between(srng(`bahce:${p.id}:${seasonNo}`), 0.8, 1.15) * (await perk(c, co.id, 'harvest')));
    if ((await cashOf(c, co.id)) < h.cost) throw new DomainError('INSUFFICIENT_CASH', 'Bakım ve hasat işçiliği için nakit yetersiz', 409);
    const fresh = await post(c, co.id, now, { source: 'land-harvest', sourceId: `${p.id}:${seasonNo}`, description: `${o.name} hasadı: ${h.qty} ton (${p.tree_count} ${o.unit})`, lines: [{ acct: ACCOUNTS.GOODS, debit: h.cost }, { acct: ACCOUNTS.CASH, credit: h.cost }] });
    if (!fresh) throw new DomainError('NOT_READY', 'Bu sezonun hasadı yapıldı', 409);
    await addInventory(c, co.id, o.sku, h.qty, h.cost);
    await c.query('UPDATE parcels SET last_harvest_at=$2 WHERE id=$1', [p.id, new Date(now)]);
    await c.query(`INSERT INTO land_harvests(company_id,parcel_id,sku,qty,kind,at) VALUES ($1,$2,$3,$4,'bahce',$5)`, [co.id, p.id, o.sku, h.qty, new Date(now)]);
    return { kind: 'bahce', crop: o.name, qty: h.qty, sku: o.sku, value: h.value };
  });
}

export async function endLease(ctx: Ctx, accountId: string, parcelId: string) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const r = await c.query(`UPDATE land_leases SET status='ended', end_reason='Kiracı sözleşmeyi feshetti', ended_at=$3 WHERE parcel_id=$1 AND company_id=$2 AND status='active' RETURNING id`, [parcelId, co.id, new Date(ctx.now())]);
    if (!r.rowCount) throw new DomainError('NOT_FOUND', 'Aktif kira sözleşmen yok', 404);
    await abandonPlanting(c, co.id, parcelId, ctx.now(), 'kira feshedildiği için');
    return { ok: true };
  });
}

// ---------------- arazilerim ----------------
export async function landOverview(ctx: Ctx, accountId: string) {
  const coId = await companyIdOf(ctx, accountId);
  if (!coId) throw new DomainError('NO_COMPANY', 'Önce şirket kur', 404);
  await settleCompany(ctx, coId);
  const now = ctx.now();
  const parcels = (await ctx.db.query(`SELECT ${PARCEL_COLS} ${PARCEL_JOINS} WHERE p.owner_company_id=$1 OR l.company_id=$1 ORDER BY p.city_id, p.id`, [coId])).rows;
  const apps = (await ctx.db.query(`SELECT a.*, p.no, p.mahalle_id, p.district_id, p.city_id FROM land_applications a JOIN parcels p ON p.id=a.parcel_id WHERE a.company_id=$1 ORDER BY (a.status='pending') DESC, a.created_at DESC LIMIT 40`, [coId])).rows;
  const leases = (await ctx.db.query(`SELECT l.*, p.no, p.area_m2 FROM land_leases l JOIN parcels p ON p.id=l.parcel_id WHERE l.company_id=$1 ORDER BY l.status, l.started_at DESC LIMIT 30`, [coId])).rows;
  const plantings = (await ctx.db.query(`SELECT g.*, p.no FROM plantings g JOIN parcels p ON p.id=g.parcel_id WHERE g.company_id=$1 AND g.status IN ('growing','ready')`, [coId])).rows;
  const season = LAND.seasonMs * ctx.timeFactor;
  return {
    parcels: parcels.map((p) => {
      const o = p.orchard ? ORCHARD[p.orchard] : null;
      const age = orchardAge(p, now, ctx.timeFactor);
      const orchardReady = !!o && p.owner_company_id === coId && age >= o.first && (!p.last_harvest_at || new Date(p.last_harvest_at).getTime() + season <= now);
      return { ...decorate(p), leased: p.lessee_id === coId && p.owner_company_id !== coId, orchardReady, ageSeasons: age };
    }),
    applications: apps.map((a) => ({ ...a, name: APPLICATIONS[a.kind as ApplicationKind].name, emoji: APPLICATIONS[a.kind as ApplicationKind].emoji, stages: APPLICATIONS[a.kind as ApplicationKind].stages, mahalle_name: a.mahalle_id ? mahalleOf(a.mahalle_id)?.name : null, district_name: districtOf(a.district_id).name })),
    leases, plantings: plantings.map((g) => ({ ...g, cropName: FIELD_CROP[g.crop]?.name, emoji: FIELD_CROP[g.crop]?.emoji, expected_qty: undefined })),
    serverTime: new Date(now).toISOString(),
  };
}
