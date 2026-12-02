/**
 * Arazi çekirdeği: mahalle/köy parsellerinin tembel üretimi ve zamanla ilerleyen süreçler
 * (başvuru aşamaları, hazine kira tahsilatı, yetişen ürünler). game.ts'i içe aktarmaz (döngü yok).
 */
import { ACCOUNTS, APPLICATIONS, IMAR_ITIRAZ, LAND, ORCHARD, ZEYTIN_SOKUM_CHANCE, between, fromLatLon, generateMahalleParcels, generateStreetParcels, stateUseTerms, mahalleVf, STREET, type StreetFeatures, type StreetInput, imarChance, type LandParcel, imarRights, isProtectedSoil, scaleArea, toLatLon, type ApplicationKind, srng } from '@mge/domain';
import { WORLD_ID, withTx, type Db, type Tx } from './db';
import { cashOf, post } from './ledger';
import { addInventory } from './production';
import { districtDef, ilceOf, mahalleOf, mahalleRadius, nearestMahalle } from './trgeo';
import type { StreetProvider } from './streets';

const SQL_NOTIFY = 'INSERT INTO notifications(company_id,severity,message,ref,dedupe_key) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (company_id,dedupe_key) DO NOTHING';
const notify = (c: Tx, coId: string, sev: string, msg: string, ref: string | null, key: string) => c.query(SQL_NOTIFY, [coId, sev, msg, ref, key]);

/** Parsel "dokunulmuş" mu: sahibi, projesi ya da üzerinde herhangi bir işlem/kayıt var mı. Dokunulmuş parsel silinmez. */
export const TOUCHED_SQL = `(p.owner_company_id IS NOT NULL OR p.project_id IS NOT NULL
  OR EXISTS (SELECT 1 FROM parcel_offers o WHERE o.parcel_id=p.id) OR EXISTS (SELECT 1 FROM land_applications a WHERE a.parcel_id=p.id)
  OR EXISTS (SELECT 1 FROM land_leases l WHERE l.parcel_id=p.id) OR EXISTS (SELECT 1 FROM plantings x WHERE x.parcel_id=p.id)
  OR EXISTS (SELECT 1 FROM land_harvests h WHERE h.parcel_id=p.id) OR EXISTS (SELECT 1 FROM market_listings ml WHERE ml.parcel_id=p.id)
  OR EXISTS (SELECT 1 FROM facilities f WHERE f.parcel_id=p.id) OR EXISTS (SELECT 1 FROM projects pr WHERE pr.parcel_id=p.id)
  OR EXISTS (SELECT 1 FROM auctions au WHERE au.item_type='parcel' AND au.item_ref=p.id))`;

const centerOf = (geom: any, fb: [number, number]): [number, number] => {
  if (!Array.isArray(geom) || geom.length < 3) return fb;
  let la = 0, lo = 0;
  for (const g of geom) { la += Number(g[0]); lo += Number(g[1]); }
  return [la / geom.length, lo / geom.length];
};

/**
 * Bir bölgeyi (mahalle kümesi ya da dünya hücresi) gerçek sokak verisiyle üretir ya da yeniden üretir.
 * Dokunulmamış eski parseller silinir; dokunulmuş olanlar (sahipli, projeli, işlem görmüş) korunur ve en yakın uygun adaya oturtulur
 * (alanı, fiyatı, sahibi, cephe/derinliği değişmez; yalnız haritadaki şekli sokaklara uyar). Yarış güvenlidir.
 */
export async function streetRegion(db: Db, id: string, districtId: string, center: [number, number], f: StreetFeatures, input: Omit<StreetInput, 'keep' | 'onlyKeep'>, before?: (c: Tx) => Promise<void>) {
  return withTx(db, async (c) => {
    const g = (await c.query('SELECT version FROM generated_mahalle WHERE id=$1 FOR UPDATE', [id])).rows[0];
    if (g && g.version >= STREET.version) return null;
    if (before) await before(c);
    if (!g) {
      const ins = await c.query('INSERT INTO generated_mahalle(id,district_id,parcel_count,version) VALUES ($1,$2,0,$3) ON CONFLICT (id) DO NOTHING RETURNING id', [id, districtId, STREET.version]);
      if (!ins.rowCount) return null; // başka istek üretti
    }
    const old = g ? (await c.query(`SELECT p.id, p.area_m2, p.geom, p.zoning, ${TOUCHED_SQL} AS touched FROM parcels p WHERE p.mahalle_id=$1`, [id])).rows : [];
    const keep = old.filter((p) => p.touched).map((p) => { const [lat, lon] = centerOf(p.geom, center); return { id: p.id as string, area: Number(p.area_m2), lat, lon, park: p.zoning === 'park' }; });
    const res = generateStreetParcels({ ...input, keep }, f);
    const gone = old.filter((p) => !p.touched).map((p) => p.id);
    if (gone.length) await c.query(`DELETE FROM parcels p WHERE p.id = ANY($1) AND p.owner_company_id IS NULL AND p.project_id IS NULL`, [gone]);
    const ids = Object.keys(res.refit);
    if (ids.length) await c.query(`UPDATE parcels p SET geom = v.g::jsonb, built_pct = v.b::numeric FROM unnest($1::text[], $2::text[], $3::text[]) AS v(id, g, b) WHERE p.id = v.id`,
      [ids, ids.map((k) => JSON.stringify(res.refit[k].geom)), ids.map((k) => String(res.refit[k].built))]);
    await insertParcels(c, res.parcels);
    await c.query('UPDATE generated_mahalle SET version=$2, parcel_count=$3, generated_at=now() WHERE id=$1', [id, STREET.version, res.parcels.length + keep.length]);
    return res;
  });
}

type LandCtx = { db: Db; streets?: StreetProvider | null };
/** Mahalle/köy parsellerini ilk açılışta üretir (yarış güvenli, deterministik). Sokak verisi varsa parseller gerçek sokaklara oturur. */
export async function ensureMahalle(ctx: LandCtx, mahalleId: string, now: number) {
  const db = ctx.db;
  const m = mahalleOf(mahalleId);
  if (!m) return null;
  const done = (await db.query('SELECT version FROM generated_mahalle WHERE id=$1', [mahalleId])).rows[0];
  if (done && (done.version >= STREET.version || (!ctx.streets && done.version >= LAND.generatorVersion))) return m;
  const il = ilceOf(m.ilceId)!;
  const kind = m.rural ? 'k' : 'm';
  if (ctx.streets) {
    const R = mahalleRadius(m);
    const f = await ctx.streets({ lat: m.lat, lon: m.lon, halfW: R, halfH: R });
    if (f) {
      const u = kind === 'k' ? (m.pop >= 400 ? 1 : 0) : il.urban >= 0.75 ? 3 : il.urban >= 0.55 ? 2 : 1;
      await streetRegion(db, m.id, il.id, [m.lat, m.lon], f, {
        id: m.id, lat: m.lat, lon: m.lon, W: 2 * R, H: 2 * R, radius: R, u, village: kind === 'k', villageK: 0.22, vf: mahalleVf(m.pop, il.urban), agriSpec: kind === 'm' ? 0.2 : 0.035,
        dist: il.def, cityId: il.cityId, districtId: il.id, plate: il.plate, priceK: 1, placeNote: '', now, max: STREET.mahalleMax,
        ok: (la, lo) => { const n = nearestMahalle(la, lo); return !n || n.id === m.id; }, // komşu mahallenin alanına taşma
      });
      return m;
    }
    if (done && done.version >= LAND.generatorVersion) return m; // harita verisi şu an yok: eldeki kalsın, sonra yeniden denenir
  }
  await withTx(db, async (c) => {
    const parcels = generateMahalleParcels({ id: m.id, kind, pop: m.pop, lat: m.lat, lon: m.lon, plate: il.plate, cityId: il.cityId, districtId: il.id, dist: il.def, urban: il.urban, now, nn: m.nn });
    if (done) {
      // eski sürüm: hiç dokunulmamışsa yeniden üret; dokunulmuşsa (alım, kira, başvuru, ekim, teklif) olduğu gibi bırak
      const g = (await c.query('SELECT version FROM generated_mahalle WHERE id=$1 FOR UPDATE', [m.id])).rows[0];
      if (!g || g.version >= LAND.generatorVersion) return;
      const touched = await c.query(`SELECT 1 FROM parcels p WHERE p.mahalle_id=$1 AND ${TOUCHED_SQL} LIMIT 1`, [m.id]);
      if (touched.rowCount) { await c.query('UPDATE generated_mahalle SET version=$2 WHERE id=$1', [m.id, LAND.generatorVersion]); return; }
      await c.query('DELETE FROM parcels WHERE mahalle_id=$1', [m.id]);
      await c.query('UPDATE generated_mahalle SET version=$2, parcel_count=$3, generated_at=now() WHERE id=$1', [m.id, LAND.generatorVersion, parcels.length]);
    } else {
      const ins = await c.query('INSERT INTO generated_mahalle(id,district_id,parcel_count,version) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO NOTHING RETURNING id', [m.id, il.id, parcels.length, LAND.generatorVersion]);
      if (!ins.rowCount) return; // başka istek üretti
    }
    await insertParcels(c, parcels);
  });
  return m;
}

/** Parselin bağlı olduğu mahalle türü (şehir mahallesi / köy); hazır semt parsellerinde null. */
export const mahalleKind = (p: { mahalle_id: string | null }) => (p.mahalle_id ? (mahalleOf(p.mahalle_id)?.rural ? 'k' : 'm') : null) as 'm' | 'k' | null;
export const urbanOf = (p: { district_id: string }) => ilceOf(p.district_id)?.urban ?? 0.8;

/** İmar sonrası tahmini arsa değeri (minor). */
export function zonedValue(p: any, area: number, target: 'konut' | 'sanayi') {
  const d = districtDef(p.district_id);
  const village = mahalleKind(p) === 'k';
  return Math.round(area * d.landM2 * Number(p.value_factor ?? 1) * (target === 'sanayi' ? 0.55 : 1) * (village ? 0.3 : 1));
}

// ---------------- zamanla ilerleyen süreçler ----------------
export async function settleLand(c: Tx, co: any, now: number, tf: number) {
  const ms = (sec: number) => Math.max(1000, Math.round(sec * 1000 * tf));
  const season = Math.max(1000, Math.round(LAND.seasonMs * tf));

  // 1) başvurular
  const apps = (await c.query(`SELECT * FROM land_applications WHERE company_id=$1 AND status='pending' AND next_at <= $2 ORDER BY next_at FOR UPDATE`, [co.id, new Date(now)])).rows;
  for (const a of apps) {
    const def = APPLICATIONS[a.kind as ApplicationKind];
    let stage = a.stage as number;
    let at = new Date(a.next_at).getTime();
    const history: any[] = Array.isArray(a.history) ? a.history : [];
    let status: 'pending' | 'approved' | 'rejected' = 'pending';
    let reason: string | null = null;
    for (let guard = 0; guard < 10 && status === 'pending' && at <= now; guard++) {
      const st = def.stages[stage];
      const p = (await c.query('SELECT * FROM parcels WHERE id=$1 FOR UPDATE', [a.parcel_id])).rows[0];
      const mineOrState = a.kind === 'kiralama' ? p.owner_type === 'hazine' : p.owner_company_id === co.id && p.status === 'owned';
      if (!mineOrState) { status = 'rejected'; reason = 'Parsel artık bu başvuruya uygun değil (el değiştirdi veya kullanımda)'; break; }
      let ok = true;
      if (st.check === 'soil' && isProtectedSoil(p.soil_class)) { ok = false; reason = `Toprak Koruma Kurulu olumsuz görüş verdi: ${p.soil_class}. sınıf mutlak tarım arazisi tarım dışı kullanılamaz.`; }
      if (st.check === 'meclis') {
        const chance = imarChance({ mahalleKind: mahalleKind(p), urban: urbanOf(p), reputation: co.reputation, orchard: !!p.orchard });
        if (srng(`imar:${a.id}`)() >= chance) { ok = false; reason = `Belediye meclisi plan değişikliğini reddetti (onay şansı %${Math.round(chance * 100)} idi). Kamu yararı ve altyapı yetersiz bulundu.`; }
      }
      if (st.check === 'itiraz' && srng(`itiraz:${a.id}`)() < IMAR_ITIRAZ) { ok = false; reason = 'Askı süresinde yapılan itiraz kabul edildi; plan değişikliği iptal oldu.'; }
      if (st.check === 'zeytin' && p.orchard === 'zeytin' && srng(`zeytin:${a.id}`)() >= ZEYTIN_SOKUM_CHANCE) { ok = false; reason = 'Zeytinlikler kanunla korunur; il müdürlüğü söküm izni vermedi.'; }
      if (st.check === 'free') {
        const busy = await c.query(`SELECT 1 FROM land_leases WHERE parcel_id=$1 AND status='active'`, [p.id]);
        if (busy.rowCount) { ok = false; reason = 'Arazi başka bir şirkete kiralandı (önce başvuran kazandı).'; }
      }
      if (ok && st.check === 'finish') {
        const res = await finish(c, co, a, p, at, season);
        if (res) { ok = false; reason = res; }
      }
      history.push({ stage, name: st.name, at: new Date(at).toISOString(), ok, note: ok ? 'tamamlandı' : reason });
      if (!ok) { status = 'rejected'; break; }
      if (stage >= def.stages.length - 1) { status = 'approved'; break; }
      stage++;
      at += ms(def.stages[stage].sec);
    }
    await c.query(`UPDATE land_applications SET stage=$2, next_at=$3, history=$4, status=$5, reason=$6, decided_at=CASE WHEN $5<>'pending' THEN $7::timestamptz ELSE NULL END WHERE id=$1`,
      [a.id, stage, new Date(at), JSON.stringify(history), status, reason, new Date(Math.min(at, now))]);
    if (status !== 'pending') {
      const par = (await c.query('SELECT no FROM parcels WHERE id=$1', [a.parcel_id])).rows[0];
      await notify(c, co.id, status === 'approved' ? 'firsat' : 'dikkat', status === 'approved' ? `${def.emoji} ${def.name} onaylandı: ${par.no}` : `${def.emoji} ${def.name} reddedildi: ${reason}`, `parcel:${a.parcel_id}`, `app-${a.id}`);
    }
  }

  // 2) hazine kiraları (her sezon peşin)
  const leases = (await c.query(`SELECT * FROM land_leases WHERE company_id=$1 AND status='active' AND next_rent_at <= $2 FOR UPDATE`, [co.id, new Date(now)])).rows;
  for (const l of leases) {
    let next = new Date(l.next_rent_at).getTime();
    let paid = l.seasons_paid as number;
    let ended = false, gained = 0, wood = 0;
    const lp = (await c.query('SELECT no, zoning, area_m2, district_id FROM parcels WHERE id=$1', [l.parcel_id])).rows[0];
    const u0 = lp.zoning === 'tarim' ? null : stateUseTerms(lp.zoning, Number(lp.area_m2), 0, 1);
    const use = u0 ? { ...u0, income: Math.round(Number(l.rent_per_season) * u0.margin) } : null; // gelir, sözleşmedeki kiraya göre
    const yielded = new Set<number>();
    for (let guard = 0; guard < 48 && next <= now; guard++) {
      const rent = Number(l.rent_per_season);
      // tarım dışı işletme kirası: biten sezonun getirisi (kira ödenemese de hak edilmiştir)
      if (use && !yielded.has(paid)) {
        yielded.add(paid);
        if (use.odun > 0) await addInventory(c, co.id, 'odun', use.odun, 0);
        else await post(c, co.id, next, { source: 'land-use', sourceId: `${l.id}:${paid}`, description: `${use.name} geliri (${paid}. sezon): ${lp.no}`, lines: [{ acct: ACCOUNTS.CASH, debit: use.income }, { acct: ACCOUNTS.RENT_REVENUE, credit: use.income }] });
        gained += use.odun > 0 ? 0 : use.income; wood += use.odun;
      }
      if ((await cashOf(c, co.id)) < rent) { ended = true; break; }
      paid++;
      await post(c, co.id, next, { source: 'land-rent', sourceId: `${l.id}:${paid}`, description: `Hazine arazisi kirası (${paid}. sezon)`, lines: [{ acct: ACCOUNTS.LAND_RENT, debit: rent }, { acct: ACCOUNTS.CASH, credit: rent }] });
      next += season;
    }
    if (ended) {
      await c.query(`UPDATE land_leases SET status='ended', end_reason='Kira ödenmedi; sözleşme feshedildi', ended_at=$2, seasons_paid=$3 WHERE id=$1`, [l.id, new Date(now), paid]);
      await abandonPlanting(c, co.id, l.parcel_id, now, 'kira ödenmediği için');
      await notify(c, co.id, 'kritik', 'Hazine kirası ödenemedi: kira sözleşmen feshedildi, arazideki ürün kaybedildi.', `parcel:${l.parcel_id}`, `lease-end-${l.id}`);
    } else await c.query('UPDATE land_leases SET next_rent_at=$2, seasons_paid=$3 WHERE id=$1', [l.id, new Date(next), paid]);
    if (use && (gained > 0 || wood > 0)) await notify(c, co.id, 'firsat', `${use.emoji} ${use.name}: ${wood > 0 ? `${wood.toLocaleString('tr-TR')} ton odun depona girdi` : `${(gained / 100).toLocaleString('tr-TR')} ₺ gelir kasaya girdi`} (${lp.no})`, `parcel:${l.parcel_id}`, `use-${l.id}-${paid}`);
  }

  // 3) yetişen ürünler
  const ready = (await c.query(`UPDATE plantings SET status='ready' WHERE company_id=$1 AND status='growing' AND ready_at <= $2 RETURNING id, parcel_id, crop`, [co.id, new Date(now)])).rows;
  for (const g of ready) await notify(c, co.id, 'firsat', `🌾 Hasat zamanı: ekili ürün yetişti. Arazi ekranından hasat et.`, `parcel:${g.parcel_id}`, `ready-${g.id}`);
}

export async function abandonPlanting(c: Tx, coId: string, parcelId: string, now: number, why: string) {
  const g = (await c.query(`UPDATE plantings SET status='abandoned', harvested_at=$3 WHERE parcel_id=$1 AND company_id=$2 AND status IN ('growing','ready') RETURNING *`, [parcelId, coId, new Date(now)])).rows[0];
  if (g && Number(g.cost) > 0)
    await post(c, coId, now, { source: 'land-crop-loss', sourceId: g.id, description: `Ekili ürün zayi (${why})`, lines: [{ acct: ACCOUNTS.OPEX, debit: Number(g.cost) }, { acct: ACCOUNTS.CROP_WIP, credit: Number(g.cost) }] });
}

/** Son aşama: başvurunun sonucu araziye işlenir. Hata metni dönerse başvuru reddedilir. */
async function finish(c: Tx, co: any, a: any, p: any, at: number, season: number): Promise<string | null> {
  if (a.kind === 'imar') {
    const target = a.params?.target === 'sanayi' ? 'sanayi' : 'konut';
    const dop = Math.round(between(srng(`dop:${a.id}`), LAND.dopMin, LAND.dopMax) * 1000) / 1000;
    const area = Math.round(Number(p.area_m2) * (1 - dop));
    const rights = imarRights(target, districtDef(p.district_id), mahalleKind(p));
    let geom = p.geom;
    if (Array.isArray(geom) && geom.length >= 3) { const g = fromLatLon(geom); geom = toLatLon(scaleArea(g.P, 1 - dop), g.lat, g.lon); }
    const k = Math.sqrt(1 - dop);
    await c.query(
      `UPDATE parcels SET zoning=$2, kaks=$3, taks=$4, max_floors=$5, area_m2=$6, frontage_m=$7, depth_m=$8, geom=$9, dop_pct=$10, version=version+1 WHERE id=$1`,
      [p.id, rights.zoning, rights.kaks, rights.taks, rights.maxFloors, area, Math.round(Number(p.frontage_m) * k * 10) / 10, Math.round(Number(p.depth_m) * k * 10) / 10, JSON.stringify(geom), dop]);
    return null;
  }
  if (a.kind === 'soku') {
    const trees = Number(p.tree_count);
    const wood = Math.round(trees * 0.15 * 1000) / 1000;
    if (wood > 0) await addInventory(c, co.id, 'odun', wood, 0);
    await c.query(`UPDATE parcels SET orchard=NULL, tree_count=0, trees_planted_at=NULL, last_harvest_at=NULL, version=version+1 WHERE id=$1`, [p.id]);
    return null;
  }
  // kiralama
  const rent = Number(a.params?.rent ?? 0);
  if (rent <= 0) return 'Kira bedeli belirlenemedi';
  if ((await cashOf(c, co.id)) < rent) return 'İlk sezon kirası için nakit yetersiz; sözleşme imzalanamadı.';
  const busy = await c.query(`SELECT 1 FROM land_leases WHERE parcel_id=$1 AND status='active'`, [p.id]);
  if (busy.rowCount) return 'Arazi başka bir şirkete kiralandı.';
  const l = (await c.query(`INSERT INTO land_leases(company_id,parcel_id,rent_per_season,started_at,next_rent_at) VALUES ($1,$2,$3,$4,$5) RETURNING id`, [co.id, p.id, rent, new Date(at), new Date(at + season)])).rows[0];
  await post(c, co.id, at, { source: 'land-rent', sourceId: `${l.id}:1`, description: `Hazine arazisi kirası (1. sezon): ${p.no}`, lines: [{ acct: ACCOUNTS.LAND_RENT, debit: rent }, { acct: ACCOUNTS.CASH, credit: rent }] });
  return null;
}

export const orchardAge = (p: any, now: number, tf = 1) => (p.trees_planted_at ? Math.max(0, Math.floor((now - new Date(p.trees_planted_at).getTime()) / Math.max(1000, LAND.seasonMs * tf))) : 0);
export const ORCHARD_DEF = ORCHARD;

/** Üretilmiş parselleri toplu ekler (mahalle ve dünya hücresi ortak). */
export async function insertParcels(c: Tx, parcels: LandParcel[]) {
  if (!parcels.length) return;
  const rows = parcels.map((p) => ({
    id: p.id, world_id: WORLD_ID, city_id: p.cityId, district_id: p.districtId, mahalle_id: p.mahalleId, no: p.no, area_m2: p.areaM2, frontage_m: p.frontageM, depth_m: p.depthM,
    corner: p.corner, slope: p.slope, view_factor: p.view, zoning: p.zoning, kaks: p.kaks, taks: p.taks, max_floors: p.maxFloors, ground_risk: p.groundRisk,
    asking_price: p.askingPrice, reserve_price: p.reservePrice, transit: p.transit, status: p.status, owner_type: p.ownerType, orchard: p.orchard, tree_count: p.treeCount,
    trees_planted_at: p.treesPlantedAt ? new Date(p.treesPlantedAt).toISOString() : null, soil_class: p.soilClass, irrigated: p.irrigated, value_factor: p.valueFactor, geom: p.geom, built_pct: p.builtPct ?? 0,
  }));
  await c.query(
    `INSERT INTO parcels(id,world_id,city_id,district_id,mahalle_id,no,x,y,w,d,area_m2,frontage_m,depth_m,corner,slope,view_factor,zoning,kaks,taks,max_floors,ground_risk,
                         asking_price,reserve_price,transit,status,owner_type,orchard,tree_count,trees_planted_at,soil_class,irrigated,value_factor,geom,built_pct)
     SELECT id,world_id,city_id,district_id,mahalle_id,no,0,0,0,0,area_m2,frontage_m,depth_m,corner,slope,view_factor,zoning,kaks,taks,max_floors,ground_risk,
            asking_price,reserve_price,transit,status,owner_type,orchard,tree_count,trees_planted_at,soil_class,irrigated,value_factor,geom,built_pct
     FROM jsonb_to_recordset($1::jsonb) AS x(id text, world_id text, city_id text, district_id text, mahalle_id text, no text, area_m2 numeric, frontage_m numeric, depth_m numeric,
          corner boolean, slope int, view_factor numeric, zoning text, kaks numeric, taks numeric, max_floors int, ground_risk int, asking_price bigint, reserve_price bigint, transit text,
          status text, owner_type text, orchard text, tree_count int, trees_planted_at timestamptz, soil_class int, irrigated boolean, value_factor numeric, geom jsonb, built_pct numeric)
     ON CONFLICT (id) DO NOTHING`, [JSON.stringify(rows)]);
}
