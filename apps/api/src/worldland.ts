/**
 * Dünya parselleri: haritada dokunulan her kara noktası için 0,005° hücrenin parsellerini üretir (ilk açılışta, kalıcı).
 * Parseller gerçek kara/ülke sınırına ve göllere göre süzülür; Türkiye'de ilçeye bağlanır ve mahalle kümeleriyle çakışmaz.
 * Üretilen satırlar olağan `parcels` satırlarıdır: satın alma, imar, tarım, mezat gibi tüm mevcut kurallar aynen geçerlidir.
 */
import { COUNTRY, DomainError, STREET, WORLD_CELL, generateStreetParcels, cityOfCountry, climatePlate, generateCellParcels, worldCellFromId, worldCellOf, worldDistrictDef, worldDistrictId } from '@mge/domain';
import { WORLD_ID, withTx, type Tx } from './db';
import type { Ctx } from './game';
import { rateLimit } from './auth';
import { insertParcels, streetRegion } from './landcore';
import { ilceAt, ilceFinder, inTrBox, nearMahalle, nearestMahalle } from './trgeo';
import { countryAt, landTester, urbanityAt } from './worldgeo';
import { PARCEL_COLS, PARCEL_JOINS, decorate } from './land';
import { previewSvg } from './streets';

function locate(lat: number, lon: number) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 180) throw new DomainError('VALIDATION', 'Geçersiz konum');
  const cell = worldCellOf(lat, lon);
  const S = WORLD_CELL.size, latc = cell.lat0 + S / 2, lonc = cell.lon0 + S / 2;
  return { cell, latc, lonc };
}

/** Hücreyi (gerekirse üreterek) hazırlar. Deniz, göl ya da kapsam dışı noktada NO_LAND hatası verir. */
export async function ensureCell(ctx: Ctx, lat: number, lon: number, accountId?: string) {
  const { cell, latc, lonc } = locate(lat, lon);
  const S = WORLD_CELL.size;
  // Türkiye'de ilçe sınırları (OSM tabanlı) esas alınır: kıyıda Natural Earth'ten daha hassastır
  const trFind = inTrBox(latc, lonc) ? ilceFinder(cell.lat0, cell.lat0 + S, cell.lon0, cell.lon0 + S) : null;
  const trIl = trFind ? trFind(lat, lon) ?? trFind(latc, lonc) : null;
  let code = trIl ? 'TR' : countryAt(lat, lon) ?? countryAt(latc, lonc);
  if (code === 'TR' && !trIl) code = null; // Natural Earth kara diyor ama ilçe sınırı dışında: kıyı şeridi
  if (code === 'TR' && landTester('TR', cell.lat0, cell.lat0 + S, cell.lon0, cell.lon0 + S).inLake(lat, lon)) code = null; // ilçe sınırı gölleri de kapsar
  const k = code ? COUNTRY[code] : null;
  if (!code || !k) throw new DomainError('NO_LAND', 'Burası deniz, göl ya da oyuna kapalı bir bölge; karada bir noktaya dokun', 404);
  const urb = urbanityAt(latc, lonc);
  const info = { id: cell.id, bounds: [[cell.lat0, cell.lon0], [cell.lat0 + S, cell.lon0 + S]] as [[number, number], [number, number]], country: code, note: urb.note, u: urb.u };
  const done = (await ctx.db.query('SELECT parcel_count, version FROM generated_mahalle WHERE id=$1', [cell.id])).rows[0];
  if (done && (done.version >= STREET.version || !ctx.streets)) return { ...info, parcelCount: done.parcel_count as number, fresh: false };
  if (!done && accountId) await rateLimit(ctx.db, `hucre:${accountId}`, 40, 60_000, ctx.now()); // yeni bölge açma hızı (veritabanı şişmesin)

  const tr = code === 'TR';
  const il = tr ? trIl : null;
  const districtId = il ? il.id : worldDistrictId(code, urb.u);
  const dist = il ? il.def : worldDistrictDef(districtId)!;
  const cityId = il ? il.cityId : cityOfCountry(code).id;
  const land = landTester(code, cell.lat0, cell.lat0 + S, cell.lon0, cell.lon0 + S);
  const ok = tr ? (la: number, lo: number) => !!trFind!(la, lo) && !land.inLake(la, lo) && !nearMahalle(la, lo) : land;
  const plate = il ? il.plate : climatePlate(latc), priceK = tr ? 1 : Math.max(0.35, k.priceIndex);
  const district = async (c: Tx) => {
    if (!il) await c.query(
      `INSERT INTO districts(id,city_id,name,type,sale_m2,land_m2,build_m2,kaks,taks,max_floors,ground_risk,demand,zoning,blurb) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) ON CONFLICT (id) DO NOTHING`,
      [dist.id, dist.cityId, dist.name, dist.type, dist.saleM2, dist.landM2, dist.buildM2, dist.kaks, dist.taks, dist.maxFloors, dist.groundRisk, dist.demand, dist.zoning, dist.blurb]);
  };
  // gerçek sokak verisi varsa parseller sokaklara, kıyıya ve binalara göre oturur (hücre daha önce eski üreteçle açıldıysa yenilenir)
  if (ctx.streets) {
    const mLon = 111_320 * Math.cos((latc * Math.PI) / 180), W = S * mLon, H = S * 111_320;
    const f = await ctx.streets({ lat: latc, lon: lonc, halfW: W / 2, halfH: H / 2 });
    if (f) {
      const res = await streetRegion(ctx.db, cell.id, districtId, [latc, lonc], f, {
        id: cell.id, lat: latc, lon: lonc, W, H, u: urb.u, village: urb.u <= 1, villageK: 1, vf: 1, agriSpec: 0.03, dist, cityId, districtId, plate, priceK, placeNote: urb.note, now: ctx.now(), max: STREET.cellMax, ok,
      }, district);
      if (res) return { ...info, parcelCount: res.parcels.length + res.stats.refit, fresh: !done };
      const again = (await ctx.db.query('SELECT parcel_count FROM generated_mahalle WHERE id=$1', [cell.id])).rows[0];
      return { ...info, parcelCount: (again?.parcel_count ?? 0) as number, fresh: false };
    }
    if (done) return { ...info, parcelCount: done.parcel_count as number, fresh: false }; // harita verisi şu an yok: eldeki kalsın
  }
  const parcels = generateCellParcels({ id: cell.id, lat0: cell.lat0, lon0: cell.lon0, u: urb.u, dist, cityId, districtId, plate, priceK, placeNote: urb.note, now: ctx.now(), ok });
  await withTx(ctx.db, async (c) => {
    await district(c);
    const ins = await c.query('INSERT INTO generated_mahalle(id,district_id,parcel_count,version) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO NOTHING RETURNING id', [cell.id, districtId, parcels.length, WORLD_CELL.version]);
    if (!ins.rowCount) return; // başka istek üretti
    await insertParcels(c, parcels);
  });
  return { ...info, parcelCount: parcels.length, fresh: true };
}

/** Haritada dokunulan noktanın hücresi: ülke, yer bilgisi ve parseller. */
export async function worldAt(ctx: Ctx, accountId: string, latIn: unknown, lonIn: unknown) {
  const lat = Number(latIn), lon = Number(lonIn);
  const cell = await ensureCell(ctx, lat, lon, accountId);
  const k = COUNTRY[cell.country];
  const rows = (await ctx.db.query(`SELECT ${PARCEL_COLS} ${PARCEL_JOINS} WHERE p.mahalle_id=$1 ORDER BY p.id`, [cell.id])).rows;
  const first = rows[0];
  const branch = (await ctx.db.query('SELECT 1 FROM branches b JOIN companies c ON c.id=b.company_id WHERE c.world_id=$1 AND c.account_id=$2 AND b.country_code=$3', [WORLD_ID, accountId, k.code])).rowCount;
  // Türkiye'de dokunulan yer bir mahalle/köy kümesindeyse (ya da hücre boşsa) o mahalle önerilir: istemci doğrudan onu açar
  const mh = k.code === 'TR' && (rows.length === 0 || nearMahalle(lat, lon)) ? nearestMahalle(lat, lon) : null;
  return {
    mahalle: mh ? { id: mh.id, ilceId: mh.ilceId, name: mh.name } : null,
    cell: { id: cell.id, bounds: cell.bounds, note: cell.note, u: cell.u, empty: rows.length === 0 },
    country: { code: k.code, name: k.name, flag: k.flag, core: k.core, hasBranch: !!branch, openRequirement: k.openRequirement },
    cityId: first?.city_id ?? (k.code === 'TR' ? ilceAt(lat, lon).cityId : cityOfCountry(k.code).id),
    parcels: rows.map(decorate),
  };
}

/** Daha önce açılmış hücrelerin güncel parselleri (yalnız okuma; yeni üretim yapmaz). */
export async function worldCells(ctx: Ctx, idsIn: unknown) {
  const ids = String(idsIn ?? '').split(',').map((s) => s.trim()).filter((s) => worldCellFromId(s)).slice(0, 9);
  if (!ids.length) return { parcels: [] };
  const rows = (await ctx.db.query(`SELECT ${PARCEL_COLS} ${PARCEL_JOINS} WHERE p.mahalle_id = ANY($1) ORDER BY p.id`, [ids])).rows;
  return { parcels: rows.map(decorate) };
}

/** Önizleme: verilen noktanın çevresinde, kaydetmeden, sokak verisiyle parsel üretir ve SVG çizer (doğrulama içindir). */
export async function streetPreview(ctx: Ctx, latIn: unknown, lonIn: unknown, rIn: unknown) {
  const lat = Number(latIn), lon = Number(lonIn), half = Math.min(700, Math.max(120, Number(rIn) || 280));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 180) throw new DomainError('VALIDATION', 'Geçersiz konum');
  const provider = ctx.streets ?? ctx.streetsPreview;
  if (!provider) throw new DomainError('UNAVAILABLE', 'Sokak verisi kapalı', 503);
  const q = { lat, lon, halfW: half, halfH: half };
  const f = await provider(q);
  if (!f) throw new DomainError('UNAVAILABLE', 'Harita verisi şu an alınamadı; biraz sonra tekrar dene', 503);
  const code = (inTrBox(lat, lon) && ilceFinder(lat - 0.01, lat + 0.01, lon - 0.01, lon + 0.01)(lat, lon) ? 'TR' : countryAt(lat, lon)) ?? 'TR';
  const urb = urbanityAt(lat, lon);
  const dist = worldDistrictDef(worldDistrictId(code, urb.u))!;
  const res = generateStreetParcels({ id: `onizleme:${lat.toFixed(4)}:${lon.toFixed(4)}`, lat, lon, W: 2 * half, H: 2 * half, u: urb.u, village: urb.u <= 1, villageK: 1, vf: 1, agriSpec: 0.03, dist, cityId: dist.cityId, districtId: dist.id, plate: climatePlate(lat), priceK: 1, placeNote: urb.note, now: ctx.now(), max: Math.round(STREET.cellMax * Math.max(1, (half / 280) ** 2)) }, f);
  const s = res.stats;
  return previewSvg(f, res.parcels, q, `${lat.toFixed(4)}, ${lon.toFixed(4)} · ${code} · yol ${f.roads.length} · bina ${f.buildings.length} · su ${f.water.length} · ada ${s.blocks} · parsel ${s.pieces} (satılık ${s.listed}, yapılı ${s.built}, kamu ${s.kamu})`);
}
