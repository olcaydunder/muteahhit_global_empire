/**
 * Gerçek sokak verisi: OpenFreeMap (OpenStreetMap tabanlı, ücretsiz, anahtarsız) vektör karolarından bir bölgenin
 * yollarını, sularını, binalarını ve arazi kullanımını çıkarır. İstemcideki harita da aynı karoları çizdiği için
 * üretilen parseller ekranda görünen sokaklara oturur. Karo alınamazsa null döner; çağıran eski üretece düşer ve sonra yeniden dener.
 * Veri © OpenStreetMap katkıcıları (ODbL); atıf harita üzerinde gösterilir.
 */
import { gunzipSync } from 'node:zlib';
import Pbf from 'pbf';
import { VectorTile } from '@mapbox/vector-tile';
import type { P2, StreetFeatures } from '@mge/domain';

export interface StreetQuery { lat: number; lon: number; /** yarı genişlik / yükseklik (m) */ halfW: number; halfH: number }
export type StreetProvider = (q: StreetQuery) => Promise<StreetFeatures | null>;

const Z = 14, M_LAT = 111_320;
type LL = [number, number]; // [lon, lat]
interface TileData { roads: { pts: LL[]; width: number }[]; water: LL[][][]; buildings: LL[][][]; zones: { kind: string; pri: number; rings: LL[][] }[] }

/** Yol sınıfına göre genişlik (m). 0 = parselleri bölmez (patika, tünel, vapur hattı). */
const ROAD_W: Record<string, number> = {
  motorway: 26, trunk: 22, primary: 18, secondary: 14, tertiary: 11, minor: 8, service: 5, track: 4, raceway: 10, busway: 7, bus_guideway: 7,
  rail: 7, transit: 7, motorway_construction: 26, trunk_construction: 22, primary_construction: 18, secondary_construction: 14, tertiary_construction: 11, minor_construction: 8, service_construction: 5,
};
const WATERWAY_W: Record<string, number> = { river: 10, canal: 7, stream: 3 };
/** Arazi kullanımı → oyun bölgesi ve öncelik (büyük olan üstte kalır). */
const LANDUSE: Record<string, [string, number]> = {
  residential: ['konut', 3], suburb: ['konut', 3], quarter: ['konut', 3], neighbourhood: ['konut', 3], garages: ['konut', 3],
  commercial: ['ticari', 4], retail: ['ticari', 4], industrial: ['sanayi', 4], quarry: ['sanayi', 4],
  cemetery: ['mezarlik', 7], military: ['askeri', 7], school: ['okul', 7], university: ['okul', 7], college: ['okul', 7], kindergarten: ['okul', 7], library: ['okul', 7],
  hospital: ['hastane', 7], stadium: ['spor', 7], pitch: ['spor', 7], playground: ['park', 6], track: ['spor', 7], theme_park: ['park', 6], zoo: ['park', 6],
  railway: ['demiryolu', 7], bus_station: ['demiryolu', 7], dam: ['sulak', 7],
};
const PARKLIKE = new Set(['park', 'garden', 'golf_course', 'village_green', 'recreation_ground']);

function tileToLL(z: number, tx: number, ty: number, extent: number, px: number, py: number): LL {
  const n = 2 ** z, x = (tx + px / extent) / n, y = (ty + py / extent) / n;
  return [x * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI];
}
export const tileOf = (lat: number, lon: number, z = Z) => {
  const n = 2 ** z, s = Math.sin((Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180);
  return { x: Math.min(n - 1, Math.max(0, Math.floor(((lon + 180) / 360) * n))), y: Math.min(n - 1, Math.max(0, Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n))) };
};

/** Bir karoyu çözer (OpenMapTiles şeması). Dışa açık: sınamalarda yapay karo ile doğrulanır. */
export function decodeTile(buf: Uint8Array, z: number, tx: number, ty: number): TileData {
  const out: TileData = { roads: [], water: [], buildings: [], zones: [] };
  if (!buf.length) return out;
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = gunzipSync(buf);
  const vt = new VectorTile(new Pbf(buf));
  const each = (layer: string, fn: (props: Record<string, any>, type: number, geom: LL[][]) => void) => {
    const l = vt.layers[layer];
    if (!l) return;
    for (let i = 0; i < l.length; i++) {
      const f = l.feature(i);
      const g = f.loadGeometry().map((ring) => ring.map((p) => tileToLL(z, tx, ty, l.extent, p.x, p.y)));
      fn(f.properties as Record<string, any>, f.type, g);
    }
  };
  each('transportation', (p, type, g) => {
    if (p.brunnel === 'tunnel') return;
    const cls = String(p.class ?? '');
    if (type === 3) { if (cls === 'path' || cls === 'pier') out.zones.push({ kind: 'meydan', pri: 8, rings: g }); return; }
    if (type !== 2) return;
    const w = cls === 'path' ? (p.subclass === 'pedestrian' ? 6 : 0) : ROAD_W[cls] ?? 0;
    if (w > 0) for (const pts of g) if (pts.length > 1) out.roads.push({ pts, width: w });
  });
  each('waterway', (p, type, g) => {
    if (type !== 2 || p.brunnel === 'tunnel') return;
    const w = WATERWAY_W[String(p.class ?? '')] ?? 0;
    if (w > 0) for (const pts of g) if (pts.length > 1) out.roads.push({ pts, width: w });
  });
  each('aeroway', (p, type, g) => {
    const cls = String(p.class ?? '');
    if (type === 2) { const w = cls === 'runway' ? 45 : cls === 'taxiway' ? 20 : 0; if (w) for (const pts of g) if (pts.length > 1) out.roads.push({ pts, width: w }); }
    else if (type === 3) out.zones.push({ kind: 'havalimani', pri: 9, rings: g });
  });
  each('water', (_p, type, g) => { if (type === 3) out.water.push(g); });
  each('building', (_p, type, g) => { if (type === 3) out.buildings.push(g); });
  each('landcover', (p, type, g) => {
    if (type !== 3) return;
    const cls = String(p.class ?? ''), sub = String(p.subclass ?? '');
    if (cls === 'wood') out.zones.push({ kind: 'orman', pri: 2, rings: g });
    else if (cls === 'wetland') out.zones.push({ kind: 'sulak', pri: 2, rings: g });
    else if (cls === 'farmland') out.zones.push({ kind: 'tarim', pri: 1, rings: g });
    else if (cls === 'grass' && PARKLIKE.has(sub)) out.zones.push({ kind: 'park', pri: 6, rings: g });
  });
  each('landuse', (p, type, g) => {
    if (type !== 3) return;
    const m = LANDUSE[String(p.class ?? '')];
    if (m) out.zones.push({ kind: m[0], pri: m[1], rings: g });
  });
  return out;
}

export const streetStats = { tilesFetched: 0, cacheHits: 0, failures: 0, lastMs: 0, lastOkAt: null as string | null, lastFailAt: null as string | null, lastError: null as string | null, pausedUntil: 0 };

export interface StreetOpts { fetch?: typeof fetch; /** {z}/{x}/{y} kalıbı; verilmezse TileJSON'dan öğrenilir */ template?: string; tileJson?: string; timeoutMs?: number; cache?: number }
/** Gerçek sağlayıcı: karoları getirir, bellekte tutar (LRU), hata olursa kısa süre dinlenir (devre kesici). */
export function createStreetProvider(o: StreetOpts = {}): StreetProvider {
  const f = o.fetch ?? fetch, max = o.cache ?? 48, timeout = o.timeoutMs ?? 6000;
  const headers = { 'user-agent': 'MuteahhitGlobalEmpire/1.0 (oyun sunucusu; pcvetpc@gmail.com)' };
  const cache = new Map<string, TileData>(), pending = new Map<string, Promise<TileData>>();
  let tpl = o.template ?? process.env.STREET_TILES ?? null, tplAt = 0;
  const template = async () => {
    if (tpl && (o.template || process.env.STREET_TILES || Date.now() - tplAt < 3 * 3_600_000)) return tpl;
    const r = await f(o.tileJson ?? 'https://tiles.openfreemap.org/planet', { headers, signal: AbortSignal.timeout(timeout) });
    if (!r.ok) throw new Error(`TileJSON ${r.status}`);
    const j: any = await r.json();
    if (!Array.isArray(j?.tiles) || typeof j.tiles[0] !== 'string') throw new Error('TileJSON biçimi beklenmedik');
    tpl = j.tiles[0]; tplAt = Date.now();
    return tpl!;
  };
  const tile = (x: number, y: number): Promise<TileData> => {
    const k = `${x}/${y}`, hit = cache.get(k);
    if (hit) { cache.delete(k); cache.set(k, hit); streetStats.cacheHits++; return Promise.resolve(hit); }
    let p = pending.get(k);
    if (!p) {
      p = (async () => {
        const url = (await template()).replace('{z}', String(Z)).replace('{x}', String(x)).replace('{y}', String(y));
        const r = await f(url, { headers, signal: AbortSignal.timeout(timeout) });
        if (r.status === 204) return decodeTile(new Uint8Array(0), Z, x, y);
        if (!r.ok) { if (r.status === 404) tplAt = 0; throw new Error(`karo ${r.status}`); }
        const d = decodeTile(new Uint8Array(await r.arrayBuffer()), Z, x, y);
        streetStats.tilesFetched++;
        cache.set(k, d);
        while (cache.size > max) cache.delete(cache.keys().next().value as string);
        return d;
      })().finally(() => pending.delete(k));
      pending.set(k, p);
    }
    return p;
  };
  return async (q) => {
    if (Date.now() < streetStats.pausedUntil) return null;
    const t0 = Date.now();
    try {
      const mLon = M_LAT * Math.cos((q.lat * Math.PI) / 180);
      const dLat = (q.halfH + 40) / M_LAT, dLon = (q.halfW + 40) / mLon;
      const a = tileOf(q.lat + dLat, q.lon - dLon), b = tileOf(q.lat - dLat, q.lon + dLon);
      if ((b.x - a.x + 1) * (b.y - a.y + 1) > 16) return null;
      const jobs: Promise<TileData>[] = [];
      for (let x = a.x; x <= b.x; x++) for (let y = a.y; y <= b.y; y++) jobs.push(tile(x, y));
      const tiles = await Promise.all(jobs);
      const out = project(tiles, q, mLon);
      streetStats.lastMs = Date.now() - t0; streetStats.lastOkAt = new Date().toISOString();
      return out;
    } catch (e: any) {
      streetStats.failures++; streetStats.lastFailAt = new Date().toISOString(); streetStats.lastError = String(e?.message ?? e).slice(0, 200);
      streetStats.pausedUntil = Date.now() + 30_000;
      return null;
    }
  };
}

/** Karo verisini bölge merkezli metre koordinatlarına taşır; bölge dışındaki nesneleri eler. */
export function project(tiles: TileData[], q: StreetQuery, mLon = M_LAT * Math.cos((q.lat * Math.PI) / 180)): StreetFeatures {
  const hw = q.halfW + 30, hh = q.halfH + 30;
  const to = (p: LL): P2 => [(p[0] - q.lon) * mLon, (p[1] - q.lat) * M_LAT];
  const near = (rings: P2[][]) => {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const g of rings) for (const p of g) { if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0]; if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1]; }
    return !(c < -hw || a > hw || d < -hh || b > hh);
  };
  const out: StreetFeatures = { roads: [], water: [], buildings: [], zones: [] };
  const zones: { kind: string; pri: number; rings: P2[][] }[] = [];
  for (const t of tiles) {
    for (const r of t.roads) { const pts = r.pts.map(to); if (near([pts])) out.roads.push({ pts, width: r.width }); }
    for (const w of t.water) { const g = w.map((ring) => ring.map(to)); if (near(g)) out.water.push(g); }
    for (const w of t.buildings) { const g = w.map((ring) => ring.map(to)); if (near(g)) out.buildings.push(g); }
    for (const z of t.zones) { const g = z.rings.map((ring) => ring.map(to)); if (near(g)) zones.push({ kind: z.kind, pri: z.pri, rings: g }); }
  }
  zones.sort((a, b) => a.pri - b.pri);
  out.zones = zones.map(({ kind, rings }) => ({ kind, rings }));
  return out;
}

/** Önizleme çizimi (SVG): harita verisi ve üretilen parseller. Doğrulama içindir; oyun durumunu değiştirmez. */
export function previewSvg(f: StreetFeatures, parcels: { geom: [number, number][]; status: string; zoning: string; builtPct?: number }[], q: StreetQuery, title: string) {
  const mLon = M_LAT * Math.cos((q.lat * Math.PI) / 180), W = q.halfW * 2, H = q.halfH * 2, S = 900 / Math.max(W, H);
  const X = (x: number) => ((x + q.halfW) * S).toFixed(1), Y = (y: number) => ((q.halfH - y) * S).toFixed(1);
  const path = (rings: P2[][]) => rings.map((g) => 'M' + g.map((p) => `${X(p[0])},${Y(p[1])}`).join('L') + 'Z').join('');
  const ZC: Record<string, string> = { konut: '#efe6d8', ticari: '#f1dede', sanayi: '#e2dfe8', tarim: '#eef0d2', orman: '#cfe3c4', park: '#c8e6b8', sulak: '#d3e6e4' };
  const s: string[] = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${(W * S).toFixed(0)} ${(H * S).toFixed(0)}" width="${(W * S).toFixed(0)}" height="${(H * S).toFixed(0)}" font-family="sans-serif">`, `<rect width="100%" height="100%" fill="#f6f3ec"/>`];
  for (const z of f.zones) s.push(`<path d="${path(z.rings)}" fill="${ZC[z.kind] ?? '#e9e4f0'}" fill-rule="evenodd"/>`);
  for (const w of f.water) s.push(`<path d="${path(w)}" fill="#9cc7ea" fill-rule="evenodd"/>`);
  for (const r of f.roads) s.push(`<polyline points="${r.pts.map((p) => `${X(p[0])},${Y(p[1])}`).join(' ')}" fill="none" stroke="#ffffff" stroke-width="${(r.width * S).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`);
  for (const b of f.buildings) s.push(`<path d="${path(b)}" fill="#b9b2a6" fill-rule="evenodd"/>`);
  for (const p of parcels) {
    const g = p.geom.map(([la, lo]) => [(lo - q.lon) * mLon, (la - q.lat) * M_LAT] as P2);
    const kamu = p.zoning === 'park' || p.zoning === 'orman' || p.zoning === 'kamu';
    const built = (p.builtPct ?? 0) >= 0.08;
    const fill = kamu ? 'rgba(46,139,74,.18)' : built ? 'none' : p.status === 'listed' ? (p.zoning === 'tarim' ? 'rgba(216,176,72,.55)' : 'rgba(31,157,107,.55)') : p.status === 'state' ? 'rgba(143,116,214,.45)' : 'rgba(120,130,140,.3)';
    s.push(`<path d="${path([g])}" fill="${fill}" stroke="${built ? '#8a8f98' : '#0e151d'}" stroke-width="${built ? 0.6 : 1}"/>`);
  }
  s.push(`<rect x="6" y="6" width="${Math.min(880, 10 + title.length * 7)}" height="22" fill="rgba(255,255,255,.85)"/><text x="12" y="22" font-size="13">${title.replace(/[<&>]/g, '')}</text></svg>`);
  return s.join('');
}
