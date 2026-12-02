/**
 * Dünya coğrafyası: gerçek kara/ülke sınırları, göller ve yerleşimler (Natural Earth 1:10m, kamu malı).
 * Parsel üretiminde "bu nokta hangi ülkenin karasında?" sorusunu yanıtlar. Veri: apps/api/data/world-geo.json
 * (infra/data/build-world-geo.py üretir; koordinatlar 0,001° hassasiyetle fark kodlamalı tam sayı).
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Urbanity } from '@mge/domain';

const here = dirname(fileURLToPath(import.meta.url));
type BBox = [number, number, number, number]; // minLon, minLat, maxLon, maxLat
interface Poly { b: BBox; rings: Float64Array[] } // halka: [lon0, lat0, lon1, lat1, …] derece; ilki dış sınır, diğerleri delik
interface Place { name: string; lat: number; lon: number; pop: number; iso: string; cap: boolean }
let cache: { countries: { code: string; b: BBox; polys: Poly[] }[]; lakes: Poly[]; places: Map<string, Place[]> } | null = null;

function load() {
  if (cache) return cache;
  const raw = JSON.parse(readFileSync(join(here, '..', 'data', 'world-geo.json'), 'utf8'));
  const q = raw.q as number;
  const dec = (r: number[]) => {
    const out = new Float64Array(r.length);
    let x = 0, y = 0;
    for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; out[i] = x / q; out[i + 1] = y / q; }
    return out;
  };
  const poly = (p: any): Poly => ({ b: p.b, rings: p.r.map(dec) });
  const countries = raw.countries.map((c: any) => {
    const polys: Poly[] = c.p.map(poly);
    const b: BBox = [Math.min(...polys.map((p) => p.b[0])), Math.min(...polys.map((p) => p.b[1])), Math.max(...polys.map((p) => p.b[2])), Math.max(...polys.map((p) => p.b[3]))];
    return { code: c.c as string, b, polys };
  });
  const places = new Map<string, Place[]>();
  for (const [name, lat, lon, pop, iso, cap] of raw.places as [string, number, number, number, string, number][]) {
    const k = `${Math.floor(lat)}:${Math.floor(lon)}`;
    if (!places.has(k)) places.set(k, []);
    places.get(k)!.push({ name, lat, lon, pop, iso, cap: !!cap });
  }
  cache = { countries, lakes: raw.lakes.map(poly), places };
  return cache;
}

const inBox = (b: BBox, lon: number, lat: number, pad = 0) => lon >= b[0] - pad && lon <= b[2] + pad && lat >= b[1] - pad && lat <= b[3] + pad;
function pipRing(r: Float64Array, lon: number, lat: number) {
  let inside = false;
  for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) {
    const yi = r[i + 1], yj = r[j + 1];
    if ((yi > lat) !== (yj > lat) && lon < ((r[j] - r[i]) * (lat - yi)) / (yj - yi) + r[i]) inside = !inside;
  }
  return inside;
}
const inPoly = (p: Poly, lon: number, lat: number) => inBox(p.b, lon, lat) && pipRing(p.rings[0], lon, lat) && !p.rings.slice(1).some((h) => pipRing(h, lon, lat));

/** Noktanın bulunduğu ülke/bölge kodu; deniz, göl ya da kapsam dışıysa null. */
export function countryAt(lat: number, lon: number): string | null {
  const g = load();
  for (const c of g.countries) {
    if (!inBox(c.b, lon, lat)) continue;
    for (const p of c.polys) if (inPoly(p, lon, lat)) return g.lakes.some((l) => inPoly(l, lon, lat)) ? null : c.code;
  }
  return null;
}

/**
 * Bir hücre için hızlı sınayıcı: yalnız hücrenin enlem bandından geçen kenarlar alınır, böylece yüz binlerce köşeli
 * ülke sınırında bile her sınama birkaç kenara bakar. Dönen işlev: nokta bu ülkenin karasında ve göl dışında mı?
 */
export function landTester(code: string, latMin: number, latMax: number, lonMin: number, lonMax: number) {
  const g = load();
  const pad = 0.01;
  const band = (r: Float64Array) => {
    const e: number[] = [];
    for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) {
      const yi = r[i + 1], yj = r[j + 1];
      if (Math.max(yi, yj) < latMin - pad || Math.min(yi, yj) > latMax + pad) continue;
      e.push(r[i], yi, r[j], yj);
    }
    return e;
  };
  const cross = (e: number[], lon: number, lat: number) => {
    let inside = false;
    for (let i = 0; i < e.length; i += 4) {
      const yi = e[i + 1], yj = e[i + 3];
      if ((yi > lat) !== (yj > lat) && lon < ((e[i + 2] - e[i]) * (lat - yi)) / (yj - yi) + e[i]) inside = !inside;
    }
    return inside;
  };
  const hit = (b: BBox) => !(b[2] < lonMin - pad || b[0] > lonMax + pad || b[3] < latMin - pad || b[1] > latMax + pad);
  const c = g.countries.find((x) => x.code === code);
  const land = (c?.polys ?? []).filter((p) => hit(p.b)).map((p) => p.rings.map(band));
  const lakes = g.lakes.filter((p) => hit(p.b)).map((p) => p.rings.map(band));
  const within = (set: number[][][], lon: number, lat: number) => set.some((rings) => cross(rings[0], lon, lat) && !rings.slice(1).some((h) => cross(h, lon, lat)));
  const inLake = (lat: number, lon: number) => within(lakes, lon, lat);
  const onLand = (lat: number, lon: number) => lat >= latMin - pad && lat <= latMax + pad && within(land, lon, lat) && !inLake(lat, lon);
  return Object.assign(onLand, { inLake });
}

const kmBetween = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const dy = (lat2 - lat1) * 110.54, dx = (lon2 - lon1) * 111.32 * Math.cos(((lat1 + lat2) / 2) * Math.PI / 180);
  return Math.hypot(dx, dy);
};
/** Kentleşme düzeyi (0–4) ve en ilgili yerleşim: nüfusa göre etki yarıçapı içinde merkeze yakınlık. */
export function urbanityAt(lat: number, lon: number): { u: Urbanity; place: { name: string; km: number; pop: number } | null; note: string } {
  const g = load();
  const span = Math.abs(lat) > 60 ? 3 : Math.abs(lat) > 40 ? 2 : 1;
  let u: Urbanity = 0, best: { name: string; km: number; pop: number; t: number } | null = null;
  for (let a = -1; a <= 1; a++) for (let b = -span; b <= span; b++) {
    for (const p of g.places.get(`${Math.floor(lat) + a}:${Math.floor(lon) + b}`) ?? []) {
      const km = kmBetween(lat, lon, p.lat, p.lon);
      if (km > 160) continue;
      const radius = 1.2 * Math.pow(Math.max(500, p.pop) / 1000, 0.4);
      const t = km / radius;
      const lvl: Urbanity = t < 0.12 ? (p.pop >= 300_000 ? 4 : 3) : t < 0.35 ? (p.pop >= 50_000 ? 3 : 2) : t < 0.7 ? 2 : t < 1.2 ? 1 : 0;
      if (lvl > u || !best || (lvl === u && t < best.t)) { if (lvl >= u) { u = lvl; best = { name: p.name, km, pop: p.pop, t }; } }
    }
  }
  const note = !best ? 'Yerleşimlerden uzak' : best.km < 1 ? `${best.name} merkezinde` : `${best.name} merkezine ${best.km < 10 ? best.km.toFixed(1).replace('.', ',') : Math.round(best.km)} km`;
  return { u, place: best ? { name: best.name, km: Math.round(best.km * 10) / 10, pop: best.pop } : null, note };
}
export const worldGeoStats = () => { const g = load(); return { countries: g.countries.length, lakes: g.lakes.length, places: [...g.places.values()].reduce((a, v) => a + v.length, 0) }; };
