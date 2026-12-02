/**
 * Yürürlükteki haberlerin piyasa etkisi (bellekte). `refreshNews` düzenli çağrılır; `fxFor` eşzamanlı ve hızlıdır.
 * Başka modülleri içe aktarmaz (döngü olmasın): game.ts, land.ts ve bank.ts buradan okur.
 */
import { CITIES, NO_FX, combineFx, type NewsFx } from '@mge/domain';
import { WORLD_ID, type Db } from './db';

export interface ActiveNews { id: number; def_id: string; cat: string; scope: 'district' | 'city' | 'country'; scope_id: string; city_id: string | null; country_code: string; place: string; title: string; land: number; sale: number; demand: number; build: number; rate: number; damage: number; damaged_assets: number; damage_total: number; starts_at: string; ends_at: string }
let active: ActiveNews[] = [];
let loadedAt = 0;
const countryOf = new Map(CITIES.map((c) => [c.id, c.countryCode]));
const num = (r: any): ActiveNews => ({ ...r, id: Number(r.id), land: Number(r.land), sale: Number(r.sale), demand: Number(r.demand), build: Number(r.build), rate: Number(r.rate), damage: Number(r.damage), damage_total: Number(r.damage_total), starts_at: new Date(r.starts_at).toISOString(), ends_at: new Date(r.ends_at).toISOString() });

export async function refreshNews(db: Db, now: number) {
  active = (await db.query('SELECT * FROM news_events WHERE world_id=$1 AND starts_at <= $2 AND ends_at > $2 ORDER BY id DESC', [WORLD_ID, new Date(now)])).rows.map(num);
  loadedAt = Date.now();
  return active;
}
/** İstek sırasında bayatsa arka planda tazeler (ayrı worker süreci kullanılırsa API süreci de güncel kalsın). */
export function touchNews(db: Db, now: number) { if (Date.now() - loadedAt > 10_000) { loadedAt = Date.now(); void refreshNews(db, now).catch(() => undefined); } }
export const activeNews = () => active;
export const newsMatches = (e: ActiveNews, districtId: string | null, cityId: string | null, country: string | null) =>
  e.scope === 'district' ? e.scope_id === districtId : e.scope === 'city' ? e.scope_id === cityId : e.scope_id === country;
export function fxFor(districtId: string | null, cityId: string | null): NewsFx {
  if (!active.length) return NO_FX;
  const country = cityId ? countryOf.get(cityId) ?? null : null;
  const list = active.filter((e) => newsMatches(e, districtId, cityId, country));
  return list.length ? combineFx(list) : NO_FX;
}
export function fxCountry(code: string): NewsFx {
  const list = active.filter((e) => e.scope === 'country' && e.scope_id === code);
  return list.length ? combineFx(list) : NO_FX;
}
/** Parselin güncel istenen fiyatı: kayıtlı fiyat × yürürlükteki haber etkisi (100 ₺'ye yuvarlanır). */
export function newsPrice(base: number | string, districtId: string, cityId: string) {
  const k = fxFor(districtId, cityId).land;
  return k === 1 ? Number(base) : Math.max(10_000, Math.round((Number(base) * k) / 10_000) * 10_000);
}
