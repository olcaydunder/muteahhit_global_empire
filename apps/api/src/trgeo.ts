/**
 * Türkiye il → ilçe → mahalle/köy verisi (apps/api/data/tr-geo.json; üretim betiği infra/data/build-tr-geo.py).
 * Kaynak: turkiye-api (MIT) adları ve nüfusları; ilçe sınırları © OpenStreetMap katkıcıları (ODbL, geoBoundaries).
 * Gerçek ilçeler oyunda "semt" (district) kaydı olarak tutulur: id = ilc-<id>. Mahalle id = mh-<id>, köy id = ky-<id>.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DISTRICTS, PROVINCES, type DistrictDef, worldDistrictDef } from '@mge/domain';

interface RawDistrict { id: number; plate: number; name: string; pop: number; km2: number; center: [number, number]; outline: [number, number][]; mh: [number, string, 'm' | 'k' | 'r', number, number, number, number?][] }
interface Raw { provinces: { plate: number; name: string; lat: number; lon: number; coastal: boolean; metro: boolean; pop: number }[]; districts: RawDistrict[] }

export interface Ilce { id: string; plate: number; cityId: string; name: string; pop: number; km2: number; center: [number, number]; outline: [number, number][]; urban: number; def: DistrictDef }
/** kind: m = şehir mahallesi, r = kırsal mahalle (büyükşehirde eski köy), k = köy. rural: köy düzeninde üretilir. */
export interface Mahalle { id: string; ilceId: string; name: string; kind: 'm' | 'k' | 'r'; rural: boolean; pop: number; lat: number; lon: number; nn: number }

let cache: { ilceler: Ilce[]; byId: Map<string, Ilce>; byCity: Map<string, Ilce[]>; mahalle: Map<string, Mahalle>; byIlce: Map<string, Mahalle[]> } | null = null;

const here = dirname(fileURLToPath(import.meta.url));
const TL = (v: number) => Math.round(v * 100);
export const cityIdOfPlate = (plate: number) => (plate === 34 ? 'ist' : `tr${String(plate).padStart(2, '0')}`);

function load() {
  if (cache) return cache;
  const raw: Raw = JSON.parse(readFileSync(join(here, '..', 'data', 'tr-geo.json'), 'utf8'));
  const ilceler: Ilce[] = [];
  const mahalle = new Map<string, Mahalle>();
  const byIlce = new Map<string, Mahalle[]>();
  const maxPop = new Map<number, number>();
  for (const d of raw.districts) maxPop.set(d.plate, Math.max(maxPop.get(d.plate) ?? 0, d.pop));
  for (const d of raw.districts) {
    const prov = raw.provinces.find((p) => p.plate === d.plate)!;
    const k = d.plate === 34 ? 1 : PROVINCES.find((p) => p.plate === d.plate)?.priceIndex ?? 0.3;
    // kentsellik: ilin en kalabalık ilçesine göre (0,35–1); büyükşehirlerde merkez ilçeler yüksek
    const f = Math.min(1, Math.max(0.35, 0.35 + 0.65 * Math.sqrt(d.pop / Math.max(1, maxPop.get(d.plate)!)) + (prov.metro && d.pop > 150_000 ? 0.15 : 0)));
    const type = f > 0.8 ? 'merkez' : f > 0.5 ? 'yeni' : 'kirsal';
    const id = `ilc-${d.id}`;
    const cityId = cityIdOfPlate(d.plate);
    const def: DistrictDef = {
      id, cityId, name: d.name, type,
      saleM2: TL(48000 * (0.45 + 0.55 * k) * (0.5 + 0.5 * f)),
      landM2: TL(13000 * Math.pow(k, 1.15) * Math.pow(f, 1.4)),
      buildM2: TL(14000 * (0.82 + 0.18 * k)),
      rentYield: 0.05 + (1 - f) * 0.015, kaks: Math.round((0.9 + 1.2 * f) * 10) / 10, taks: f > 0.6 ? 0.4 : 0.35, maxFloors: Math.round(2 + 6 * f),
      groundRisk: (d.id % 3 === 0 ? 2 : 1) as 1 | 2, demand: Math.round((0.75 + 0.35 * f) * 100) / 100, zoning: f > 0.75 ? 'karma' : 'konut',
      blurb: `${prov.name} iline bağlı ${d.name} ilçesi · nüfus ${d.pop.toLocaleString('tr-TR')} · ${d.km2.toLocaleString('tr-TR')} km²`,
    };
    const il: Ilce = { id, plate: d.plate, cityId, name: d.name, pop: d.pop, km2: d.km2, center: d.center, outline: d.outline, urban: f, def };
    ilceler.push(il);
    const list: Mahalle[] = d.mh.map(([mid, name, kind, pop, lat, lon, nn]) => ({ id: `${kind === 'k' ? 'ky' : 'mh'}-${mid}`, ilceId: id, name, kind, rural: kind !== 'm', pop, lat, lon, nn: nn ?? 5000 }));
    list.sort((a, b) => a.name.localeCompare(b.name, 'tr'));
    for (const m of list) mahalle.set(m.id, m);
    byIlce.set(id, list);
  }
  const byCity = new Map<string, Ilce[]>();
  for (const i of ilceler) byCity.set(i.cityId, [...(byCity.get(i.cityId) ?? []), i]);
  for (const v of byCity.values()) v.sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  cache = { ilceler, byId: new Map(ilceler.map((i) => [i.id, i])), byCity, mahalle, byIlce };
  return cache;
}

export const ilceler = () => load().ilceler;
export const ilceOf = (id: string) => load().byId.get(id);
export const ilcelerOfCity = (cityId: string) => load().byCity.get(cityId) ?? [];
export const mahalleOf = (id: string) => load().mahalle.get(id);
export const mahallelerOf = (ilceId: string) => load().byIlce.get(ilceId) ?? [];

/** Tüm semtler: hazır (eski) semtler + 973 gerçek ilçe. */
let all: Map<string, DistrictDef> | null = null;
export function districtDef(id: string): DistrictDef {
  if (!all) all = new Map([...DISTRICTS.map((d) => [d.id, d] as const), ...ilceler().map((i) => [i.id, i.def] as const)]);
  const d = all.get(id) ?? worldDistrictDef(id); // wd-<ülke>-<düzey>: dünya ızgarası bölgeleri türetilir
  if (!d) throw new Error(`semt yok: ${id}`);
  return d;
}
export const allDistrictDefs = () => [...DISTRICTS, ...ilceler().map((i) => i.def)];

// ---------------- dünya ızgarası için Türkiye yardımcıları ----------------
function pip(outline: [number, number][], lat: number, lon: number) {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [yi, xi] = outline[i], [yj, xj] = outline[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/** Noktayı içeren ilçe (sınır içinde yoksa merkezi en yakın ilçe). */
export function ilceAt(lat: number, lon: number): Ilce {
  let near: Ilce | null = null, nd = Infinity;
  for (const i of ilceler()) {
    const d = (i.center[0] - lat) ** 2 + ((i.center[1] - lon) * Math.cos((lat * Math.PI) / 180)) ** 2;
    if (d < nd) { nd = d; near = i; }
    if (d < 4 && i.outline?.length > 2 && pip(i.outline, lat, lon)) return i;
  }
  return near!;
}
let mahGrid: Map<string, Mahalle[]> | null = null;
const GK = 0.05;
/** Nokta bir mahalle/köy parsel kümesinin içinde mi? (Dünya ızgarası bu alanlara parsel koymaz; çakışma olmasın.) */
/** Mahalle kümesinin yarıçapı (m): şehir mahallesi ≈350, köy ≈620; komşuya göre küçülür (nn/2). */
export const mahalleRadius = (m: { nn: number; rural: boolean }) => Math.min(Math.max(120, (m.nn / 2) * 0.94), m.rural ? 620 : 350);
export function nearMahalle(lat: number, lon: number): boolean {
  if (!mahGrid) {
    mahGrid = new Map();
    for (const i of ilceler()) for (const m of mahallelerOf(i.id)) {
      const k = `${Math.floor(m.lat / GK)}:${Math.floor(m.lon / GK)}`;
      if (!mahGrid.has(k)) mahGrid.set(k, []);
      mahGrid.get(k)!.push(m);
    }
  }
  const mLon = 111_320 * Math.cos((lat * Math.PI) / 180);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    for (const m of mahGrid.get(`${Math.floor(lat / GK) + a}:${Math.floor(lon / GK) + b}`) ?? []) {
      // mahalle kümesinin doğal yarıçapı: şehir mahallesi ≈350 m, köy ≈620 m; komşuya göre küçültülmüşse nn/2
      const R = mahalleRadius(m) + 40;
      if (Math.hypot((m.lat - lat) * 111_320, (m.lon - lon) * mLon) < R) return true;
    }
  }
  return false;
}

let ilBoxes: { il: Ilce; b: [number, number, number, number] }[] | null = null; // minLat, minLon, maxLat, maxLon
/** Bir bölge için ilçe bulucu: yalnız kutusu bölgeyle kesişen ilçelerin gerçek sınırına bakar (OSM tabanlı; kıyıda Natural Earth'ten hassas). */
export function ilceFinder(latMin: number, latMax: number, lonMin: number, lonMax: number) {
  if (!ilBoxes) ilBoxes = ilceler().filter((i) => i.outline?.length > 2).map((il) => {
    let a = 90, b = 180, c = -90, d = -180;
    for (const [la, lo] of il.outline) { a = Math.min(a, la); b = Math.min(b, lo); c = Math.max(c, la); d = Math.max(d, lo); }
    return { il, b: [a, b, c, d] as [number, number, number, number] };
  });
  const pad = 0.01;
  const cand = ilBoxes.filter(({ b }) => !(b[2] < latMin - pad || b[0] > latMax + pad || b[3] < lonMin - pad || b[1] > lonMax + pad));
  return (lat: number, lon: number): Ilce | null => cand.find(({ il }) => pip(il.outline, lat, lon))?.il ?? null;
}
export const TR_BOX = { latMin: 35.7, latMax: 42.2, lonMin: 25.5, lonMax: 44.9 };
export const inTrBox = (lat: number, lon: number) => lat >= TR_BOX.latMin && lat <= TR_BOX.latMax && lon >= TR_BOX.lonMin && lon <= TR_BOX.lonMax;

/** En yakın mahalle/köy (yaklaşık 2 km içinde); dünya dokunuşu mahalle kümesine denk gelirse o mahalle açılır. */
export function nearestMahalle(lat: number, lon: number): Mahalle | null {
  nearMahalle(lat, lon); // ızgarayı kur
  const mLon = 111_320 * Math.cos((lat * Math.PI) / 180);
  let best: Mahalle | null = null, bd = 2000;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    for (const m of mahGrid!.get(`${Math.floor(lat / GK) + a}:${Math.floor(lon / GK) + b}`) ?? []) {
      const d = Math.hypot((m.lat - lat) * 111_320, (m.lon - lon) * mLon);
      if (d < bd) { bd = d; best = m; }
    }
  }
  return best;
}
