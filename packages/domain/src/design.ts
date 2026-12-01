/**
 * Bina tasarımı, oyun içi imar doğrulaması, maliyet tahmini ve iş kırılımı (WBS).
 * Oyun içi soyutlamadır; gerçek ruhsat projesi veya mühendislik hesabı değildir.
 */
import { CIRCULATION_RATIO, CONCRETE, CONTRACTORS, FINISHES, LAYOUTS, type DistrictDef } from './catalog';
import type { MoneyMinor } from './money';

export interface ParcelGeom { areaM2: number; frontageM: number; depthM: number; kaks: number; taks: number; maxFloors: number; zoning: string; groundRisk: number }
export const SETBACK = { front: 5, back: 3, side: 3 };

export interface DesignInput {
  floors: number;
  footprintM2: number;
  unitsPerFloor: number;
  layout: (typeof LAYOUTS)[number]['id'];
  finish: (typeof FINISHES)[number]['id'];
  concrete: (typeof CONCRETE)[number]['id'];
  contractor: (typeof CONTRACTORS)[number]['id'];
  style: 'modern' | 'klasik' | 'minimal';
}

export interface DesignCheck {
  valid: boolean;
  errors: { code: string; message: string }[];
  metrics: {
    emsalLimitM2: number; tabanLimitM2: number; buildableRectM2: number; gbaM2: number;
    units: number; netPerUnitM2: number; saleableM2: number; commonM2: number; floorSaleableCapacityM2: number;
  };
}

export function defaultDesign(p: ParcelGeom): DesignInput {
  const taban = Math.min(p.areaM2 * p.taks, buildableRect(p));
  let floors = Math.max(1, Math.min(p.maxFloors, Math.floor((p.areaM2 * p.kaks) / Math.max(1, taban))));
  const footprint = Math.floor(Math.min(taban, (p.areaM2 * p.kaks) / floors));
  const layout = footprint * (1 - CIRCULATION_RATIO) >= 170 ? '2+1' : footprint * (1 - CIRCULATION_RATIO) >= 85 ? '2+1' : '1+1';
  const net = LAYOUTS.find((l) => l.id === layout)!.netM2;
  const upf = Math.max(1, Math.floor((footprint * (1 - CIRCULATION_RATIO)) / net));
  return { floors, footprintM2: footprint, unitsPerFloor: upf, layout, finish: 'standart', concrete: 'CON-C30', contractor: 'dengeli', style: 'modern' };
}

export function buildableRect(p: ParcelGeom): number {
  return Math.max(0, (p.frontageM - 2 * SETBACK.side) * (p.depthM - SETBACK.front - SETBACK.back));
}

export function checkDesign(d: DesignInput, p: ParcelGeom): DesignCheck {
  const errors: DesignCheck['errors'] = [];
  const lay = LAYOUTS.find((l) => l.id === d.layout);
  const con = CONCRETE.find((c) => c.id === d.concrete);
  const fin = FINISHES.find((f) => f.id === d.finish);
  const ctr = CONTRACTORS.find((c) => c.id === d.contractor);
  const emsal = p.areaM2 * p.kaks;
  const taban = p.areaM2 * p.taks;
  const rect = buildableRect(p);
  const ints = (v: number) => Number.isInteger(v) && v > 0;
  if (!lay || !con || !fin || !ctr) errors.push({ code: 'INVALID_OPTION', message: 'Geçersiz tasarım seçeneği' });
  if (!ints(d.floors)) errors.push({ code: 'INVALID_FLOORS', message: 'Kat sayısı pozitif tam sayı olmalı' });
  if (!(d.footprintM2 > 0) || !Number.isFinite(d.footprintM2)) errors.push({ code: 'INVALID_FOOTPRINT', message: 'Taban alanı pozitif olmalı' });
  if (!ints(d.unitsPerFloor)) errors.push({ code: 'INVALID_UNITS', message: 'Kat başına daire pozitif tam sayı olmalı' });
  if (p.zoning === 'sanayi') errors.push({ code: 'INVALID_ZONING', message: 'Bu parselin imarı sanayi; konut yapılamaz' });
  if (p.zoning === 'park') errors.push({ code: 'INVALID_ZONING', message: 'Yeşil alan; yapılaşma izni yok' });
  if (d.floors > p.maxFloors) errors.push({ code: 'MAX_FLOORS', message: `Bu parselde en fazla ${p.maxFloors} kat yapılabilir` });
  if (d.footprintM2 > taban + 1e-9) errors.push({ code: 'TAKS', message: `Taban oturumu ${fmt(d.footprintM2)} m², sınır ${fmt(taban)} m² (TAKS ${p.taks})` });
  if (d.footprintM2 > rect + 1e-9) errors.push({ code: 'SETBACK', message: `Çekme mesafeleri içinde en fazla ${fmt(rect)} m² oturum mümkün` });
  const gba = d.floors * d.footprintM2;
  if (gba > emsal + 1e-9) errors.push({ code: 'KAKS', message: `Emsale dahil alan ${fmt(gba)} m², sınır ${fmt(emsal)} m² (KAKS ${p.kaks})` });
  if (con && !con.structural) errors.push({ code: 'QUALITY_GATE', message: `${con.label} bu oyunda taşıyıcı sistem için onaylı değil` });
  const capacity = d.footprintM2 * (1 - CIRCULATION_RATIO);
  const net = lay?.netM2 ?? 0;
  if (lay && d.unitsPerFloor * net > capacity + 0.5) errors.push({ code: 'UNIT_FIT', message: `Kat başına ${d.unitsPerFloor} × ${net} m² sığmıyor; satılabilir kat kapasitesi ${fmt(capacity)} m²` });
  if (d.floors > 4 && d.unitsPerFloor >= 1 && d.floors * d.unitsPerFloor > 0 && d.footprintM2 < 120) errors.push({ code: 'CORE', message: '4 katın üzerinde asansör/merdiven çekirdeği için taban en az 120 m² olmalı' });
  const units = d.floors * d.unitsPerFloor;
  const saleable = units * net;
  return {
    valid: errors.length === 0,
    errors,
    metrics: { emsalLimitM2: emsal, tabanLimitM2: taban, buildableRectM2: rect, gbaM2: gba, units, netPerUnitM2: net, saleableM2: saleable, commonM2: Math.max(0, gba - saleable), floorSaleableCapacityM2: capacity },
  };
}

const fmt = (v: number) => v.toLocaleString('tr-TR', { maximumFractionDigits: 1 });

/** Maliyet bileşenlerinin bölge inşaat m² maliyetindeki payları (fixture ile uyumlu). */
export const COST_SHARES = { hafriyat: 0.115, kaba: 0.295, cephe: 0.172, mep: 0.131, ince: 0.189, ortak: 0.098 } as const;

export interface CostBreakdown { [k: string]: MoneyMinor }
export function estimateCost(d: DesignInput, dist: Pick<DistrictDef, 'buildM2'>, p: ParcelGeom): { lines: CostBreakdown; permitFee: MoneyMinor; construction: MoneyMinor } {
  const gba = d.floors * d.footprintM2;
  const ctr = CONTRACTORS.find((c) => c.id === d.contractor)!;
  const con = CONCRETE.find((c) => c.id === d.concrete)!;
  const fin = FINISHES.find((f) => f.id === d.finish)!;
  const ground = p.groundRisk === 3 ? 1.35 : p.groundRisk === 2 ? 1.15 : 1;
  const b = dist.buildM2 * gba * ctr.costMult;
  const lines: CostBreakdown = {
    hafriyat: Math.round(b * COST_SHARES.hafriyat * ground * (0.7 + 0.3 * con.costMult)),
    kaba: Math.round(b * COST_SHARES.kaba * con.costMult),
    cephe: Math.round(b * COST_SHARES.cephe * (0.75 + 0.25 * fin.costMult)),
    mep: Math.round(b * COST_SHARES.mep),
    ince: Math.round(b * COST_SHARES.ince * fin.costMult),
    ortak: Math.round(b * COST_SHARES.ortak),
  };
  const construction = Object.values(lines).reduce((a, v) => a + v, 0);
  const permitFee = Math.round(0.049 * dist.buildM2 * gba);
  return { lines, permitFee, construction };
}

export interface WbsTaskDef { code: string; name: string; seq: number; predecessors: string[]; baseSeconds: number; cost: MoneyMinor; stage: string; floor?: number }

/** Tasarımdan iş kırılımı üretir. Süreler dengeli taşeron için temel saniyedir; hız taşeron katsayısıyla bölünür. */
export function generateWbs(d: DesignInput, dist: Pick<DistrictDef, 'buildM2'>, p: ParcelGeom, timeFactor = 1): WbsTaskDef[] {
  const { lines } = estimateCost(d, dist, p);
  const gba = d.floors * d.footprintM2;
  const scale = Math.pow(Math.max(gba, 60) / 880, 0.55);
  const floorScale = Math.pow(Math.max(d.footprintM2, 40) / 220, 0.6);
  // Tempo: kalem süresi tablodaki 'dakika' değeri kadar saniye (4 katlı bina ≈ 6 dakikada biter)
  const m = (min: number) => Math.max(5, Math.round(min * scale * timeFactor));
  const tasks: WbsTaskDef[] = [];
  let seq = 0;
  const add = (code: string, name: string, preds: string[], baseSeconds: number, cost: number, stage: string, floor?: number) =>
    tasks.push({ code, name, seq: seq++, predecessors: preds, baseSeconds, cost: Math.round(cost), stage, floor });
  add('A', 'Şantiye kurulumu ve çevre güvenliği', [], m(10), lines.hafriyat * 0.1, 'kurulum');
  add('C', 'Hafriyat ve zemin hazırlığı', ['A'], m(25), lines.hafriyat * 0.35, 'hafriyat');
  add('D', 'Temel ve bodrum kaba yapısı', ['C'], m(40), lines.hafriyat * 0.55, 'temel');
  let prev = 'D';
  for (let f = 1; f <= d.floors; f++) {
    const code = 'E' + f;
    add(code, `${f}. kat taşıyıcı sistem`, [prev], Math.max(5, Math.round(25 * floorScale * timeFactor)), lines.kaba / d.floors, 'kat', f);
    prev = code;
  }
  add('G', 'Çatı ve üst kabuk', [prev], m(20), lines.cephe * 0.15, 'cati');
  add('F', 'Duvar ve bölmeler', ['G'], m(40), lines.cephe * 0.35, 'duvar');
  add('H', 'Mekanik ve elektrik kaba tesisat', ['F'], m(40), lines.mep, 'tesisat');
  add('J', 'Cephe, pencere ve dış kapılar', ['F'], m(35), lines.cephe * 0.5, 'cephe');
  add('I', 'Sıva, şap ve yalıtım', ['H'], m(25), lines.ince * 0.3, 'siva');
  add('K', 'İç bitişler, mutfak ve banyo', ['I', 'J'], m(40), lines.ince * 0.7, 'bitis');
  add('L', 'Asansör ve ortak alanlar', ['K'], m(15), lines.ortak * 0.5, 'ortak');
  add('M', 'Altyapı, otopark ve peyzaj', ['J'], m(15), lines.ortak * 0.5, 'peyzaj');
  add('N', 'Kalite kontrol ve eksik listesi', ['L', 'M'], m(10), 0, 'kontrol');
  // yuvarlama artığını son maliyetli kaleme ekle ki toplam = estimateCost
  const total = Object.values(lines).reduce((a, v) => a + v, 0);
  const sum = tasks.reduce((a, t) => a + t.cost, 0);
  tasks.find((t) => t.code === 'M')!.cost += total - sum;
  return tasks;
}

export function contractorOf(d: DesignInput) { return CONTRACTORS.find((c) => c.id === d.contractor)!; }

/** Proje kalite puanı (0–100). Deterministik sapma tohumdan gelir. */
export function projectQuality(d: DesignInput, noise: number): number {
  const ctr = CONTRACTORS.find((c) => c.id === d.contractor)!;
  const con = CONCRETE.find((c) => c.id === d.concrete)!;
  const fin = FINISHES.find((f) => f.id === d.finish)!;
  return Math.max(0, Math.min(100, Math.round(ctr.quality + con.quality + fin.quality + noise)));
}

export interface UnitDef { code: string; floor: number; door: number; layout: string; netM2: number; orientation: 'güney' | 'kuzey' | 'doğu' | 'batı' }
export function generateUnits(d: DesignInput): UnitDef[] {
  const lay = LAYOUTS.find((l) => l.id === d.layout)!;
  const out: UnitDef[] = [];
  const ors: UnitDef['orientation'][] = ['güney', 'kuzey', 'doğu', 'batı'];
  let door = 1;
  for (let f = 1; f <= d.floors; f++)
    for (let u = 0; u < d.unitsPerFloor; u++) out.push({ code: `${f}-${door}`, floor: f, door: door++, layout: lay.id, netM2: lay.netM2, orientation: ors[u % ors.length] });
  return out;
}
