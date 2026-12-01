/**
 * Türkiye il → ilçe → mahalle/köy verisi (apps/api/data/tr-geo.json; üretim betiği infra/data/build-tr-geo.py).
 * Kaynak: turkiye-api (MIT) adları ve nüfusları; ilçe sınırları © OpenStreetMap katkıcıları (ODbL, geoBoundaries).
 * Gerçek ilçeler oyunda "semt" (district) kaydı olarak tutulur: id = ilc-<id>. Mahalle id = mh-<id>, köy id = ky-<id>.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DISTRICTS, PROVINCES, type DistrictDef } from '@mge/domain';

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
  const d = all.get(id);
  if (!d) throw new Error(`semt yok: ${id}`);
  return d;
}
export const allDistrictDefs = () => [...DISTRICTS, ...ilceler().map((i) => i.def)];
