/** Şehir → semt → parsel üretimi (tohumdan deterministik). Parseller gerçek tapu kaydı değildir. */
import { CITIES, DISTRICTS, type DistrictDef } from './catalog';
import type { MoneyMinor } from './money';
import { between, rng } from './rng';

export interface ParcelGen {
  id: string; cityId: string; districtId: string; no: string;
  x: number; y: number; w: number; d: number; areaM2: number; frontageM: number; depthM: number;
  corner: boolean; slope: number; view: number; zoning: string; kaks: number; taks: number; maxFloors: number; groundRisk: number;
  askingPrice: MoneyMinor; reservePrice: MoneyMinor; transit: string;
}

export const BLOCK = { w: 260, h: 200, gap: 40, cols: 4 };
const TRANSIT = ['Metroya 350 m', 'Otobüs durağına 150 m', 'Sahile 900 m', 'Okula 400 m', 'Parka 200 m', 'Ana caddeye 120 m', 'Hastaneye 700 m', 'Çarşıya 500 m'];

export function districtsOf(cityId: string) { return DISTRICTS.filter((d) => d.cityId === cityId); }

export function districtBlock(d: DistrictDef) {
  const list = districtsOf(d.cityId);
  const i = list.findIndex((x) => x.id === d.id);
  const col = i % BLOCK.cols, row = Math.floor(i / BLOCK.cols);
  return { x: BLOCK.gap + col * (BLOCK.w + BLOCK.gap), y: BLOCK.gap + row * (BLOCK.h + BLOCK.gap), w: BLOCK.w, h: BLOCK.h };
}

export function cityBounds(cityId: string) {
  const n = districtsOf(cityId).length;
  const cols = Math.min(BLOCK.cols, n), rows = Math.ceil(n / BLOCK.cols);
  return { w: BLOCK.gap + cols * (BLOCK.w + BLOCK.gap), h: BLOCK.gap + rows * (BLOCK.h + BLOCK.gap) };
}

/** Her semtte 3 sıra × 4 sütun parsel; sıralar arası iç sokak. */
export function generateParcels(cityId: string): ParcelGen[] {
  const city = CITIES.find((c) => c.id === cityId)!;
  const out: ParcelGen[] = [];
  for (const d of districtsOf(cityId)) {
    const b = districtBlock(d);
    const r = rng(`${city.seed}:${d.id}`);
    const rows = 3, cols = 4, street = 10;
    const cellW = (b.w - 10) / cols, cellH = (b.h - (rows - 1) * street - 10) / rows;
    let n = 0;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        n++;
        const w = Math.round(cellW * between(r, 0.72, 0.96));
        const dep = Math.round(cellH * between(r, 0.7, 0.95));
        const x = Math.round(b.x + 5 + col * cellW + (cellW - w) / 2);
        const y = Math.round(b.y + 5 + row * (cellH + street) + (cellH - dep) / 2);
        const villa = d.type === 'orman';
        const scale = villa ? 1.15 : 1;
        const frontage = Math.round(w * 0.55 * scale * 10) / 10;
        const depth = Math.round(dep * 0.7 * scale * 10) / 10;
        const area = Math.round(frontage * depth);
        const corner = col === 0 || col === cols - 1;
        const slope = Math.round(between(r, 0, d.type === 'orman' ? 14 : 6));
        const view = d.type === 'sahil' ? between(r, 1.02, 1.1) : between(r, 0.98, 1.03);
        let zoning: string = d.zoning;
        if (n === 6 && d.type !== 'sanayi') zoning = 'park';
        const shape = Math.min(1, frontage / depth) * 0.06 + 0.97;
        const ask = Math.round((area * d.landM2 * shape * (corner ? 1.06 : 1) * view * between(r, 0.92, 1.1) * (slope > 10 ? 0.93 : 1)) / 10000) * 10000;
        out.push({
          id: `${d.id}-${String(n).padStart(2, '0')}`, cityId, districtId: d.id, no: `Ada ${100 + Math.floor(r() * 800)} / Parsel ${1 + Math.floor(r() * 40)}`,
          x, y, w, d: dep, areaM2: area, frontageM: frontage, depthM: depth, corner, slope, view: Math.round(view * 100) / 100,
          zoning, kaks: d.kaks, taks: d.taks, maxFloors: d.maxFloors, groundRisk: d.groundRisk,
          askingPrice: ask, reservePrice: Math.round(ask * between(r, 0.9, 0.97) / 10000) * 10000, transit: TRANSIT[Math.floor(r() * TRANSIT.length)],
        });
      }
    }
  }
  return out;
}

/** Oyun testi fixture'ı: 600 m², KAKS 1,50, TAKS 0,40, 4 kat. */
export const FIXTURE_PARCEL = { areaM2: 600, frontageM: 24, depthM: 25, kaks: 1.5, taks: 0.4, maxFloors: 4, zoning: 'konut', groundRisk: 1 };
