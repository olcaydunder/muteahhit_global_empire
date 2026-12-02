/**
 * Hazır gelişim bölgesi (eski, tohumlanmış) parsellerini gerçek sokaklara oturtan arka plan işi.
 * Her turda en çok bir semt işlenir. Parselin alanı, fiyatı, sahibi ve imar hakları değişmez; yalnız haritadaki yeri/şekli,
 * semt merkezine en yakın boş (binasız) yapı adalarına taşınır. Harita verisi alınamazsa semt sıranın sonuna atılır.
 */
import { DISTRICTS, STREET, districtAnchor, generateStreetParcels, type StreetResult } from '@mge/domain';
import type { Ctx } from './game';
import { withTx } from './db';

export const LEGACY_STREET_VERSION = 1;
export const legacyStats = { done: 0, failed: 0, lastAt: null as string | null };
let nextAt = 0;

export async function refitLegacyDistrict(ctx: Ctx, districtId: string): Promise<'ok' | 'no-data' | 'skip'> {
  const a = districtAnchor(districtId), dist = DISTRICTS.find((x) => x.id === districtId);
  if (!a || !dist || !ctx.streets) return 'skip';
  const rows = (await ctx.db.query('SELECT id, area_m2, zoning FROM parcels WHERE district_id=$1 AND mahalle_id IS NULL ORDER BY id', [districtId])).rows;
  if (!rows.length) return 'skip';
  const keep = rows.map((p) => ({ id: p.id as string, area: Number(p.area_m2), lat: a[0], lon: a[1], park: p.zoning === 'park' }));
  const run = async (half: number): Promise<StreetResult | null> => {
    const f = await ctx.streets!({ lat: a[0], lon: a[1], halfW: half, halfH: half });
    if (!f) return null;
    return generateStreetParcels({
      id: `hazir:${districtId}`, lat: a[0], lon: a[1], W: 2 * half, H: 2 * half, u: 3, village: false, villageK: 1, vf: 1, agriSpec: 0.03, dist, cityId: dist.cityId, districtId,
      plate: 34, priceK: 1, placeNote: '', now: ctx.now(), max: 100_000, keep, onlyKeep: true, avg: 1400,
    }, f);
  };
  const bad = (r: StreetResult) => keep.length - r.stats.refit + Object.values(r.refit).filter((x) => x.built >= STREET.builtMin).length;
  let res = await run(600);
  if (!res) return 'no-data';
  if (bad(res) > 0) { // merkez çok yoğun: daha geniş alanda boş ada ara
    const wide = await run(1250);
    if (wide && bad(wide) < bad(res)) res = wide;
  }
  const ids = Object.keys(res.refit);
  await withTx(ctx.db, async (c) => {
    if (ids.length) await c.query(`UPDATE parcels p SET geom = v.g::jsonb, built_pct = v.b::numeric FROM unnest($1::text[], $2::text[], $3::text[]) AS v(id, g, b) WHERE p.id = v.id AND p.mahalle_id IS NULL`,
      [ids, ids.map((k) => JSON.stringify(res!.refit[k].geom)), ids.map((k) => String(res!.refit[k].built))]);
    await c.query('UPDATE districts SET street_version=$2, street_tried_at=now() WHERE id=$1', [districtId, LEGACY_STREET_VERSION]);
  });
  return 'ok';
}

/** Arka plan turu: sıradaki bir semti işler (yaklaşık 3 sn'de bir). Hepsi bittiyse 10 dk'da bir bakar. */
export async function refitLegacyTick(ctx: Ctx) {
  if (!ctx.streets || Date.now() < nextAt) return;
  nextAt = Date.now() + 3000;
  const d = (await ctx.db.query(
    `SELECT d.id FROM districts d WHERE d.street_version < $1 AND EXISTS (SELECT 1 FROM parcels p WHERE p.district_id=d.id AND p.mahalle_id IS NULL)
     ORDER BY d.street_tried_at NULLS FIRST, d.id LIMIT 1`, [LEGACY_STREET_VERSION])).rows[0];
  if (!d) { nextAt = Date.now() + 600_000; return; }
  const r = await refitLegacyDistrict(ctx, d.id);
  legacyStats.lastAt = new Date().toISOString();
  if (r === 'ok') legacyStats.done++;
  else {
    legacyStats.failed++;
    // veri yok: sıranın sonuna; işlenemez (çapa yok): bir daha denenmesin
    if (r === 'skip') await ctx.db.query('UPDATE districts SET street_version=$2, street_tried_at=now() WHERE id=$1', [d.id, LEGACY_STREET_VERSION]);
    else await ctx.db.query('UPDATE districts SET street_tried_at=now() WHERE id=$1', [d.id]);
    if (r === 'no-data') nextAt = Date.now() + 30_000;
  }
}
