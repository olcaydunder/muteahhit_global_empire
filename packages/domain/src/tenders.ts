/**
 * A6: Kamu ihaleleri (kurgusal). Kapalı zarf, en düşük geçerli teklif kazanır.
 * Aşırı düşük teklif sınırı: yaklaşık maliyetin %75'i; üst sınır: %110. Geçici teminat: teklifin %3'ü.
 * Gerçek maliyet yaklaşık maliyetten ±%8 sapar ve teklif verenlerce bilinmez.
 */
import { COUNTRY } from './catalog';
import { PROVINCES } from './provinces';
import { between, pick, rng, srng } from './rng';

export const TENDER = {
  openPerCountry: 60, // her ülkede aynı anda açık ihale sayısı (Türkiye: 81 ile dağılan 400 ihale) — toplam 2.140
  openTurkey: 400,
  openWorld: 4, // çekirdek 30 ülke dışındaki her ülke/bölgede açık ihale sayısı
  biddingMin: 5, // teklif süresi (gerçek dakika × zaman katsayısı)
  lowLimit: 0.75, // aşırı düşük sınırı
  highLimit: 1.1, // yaklaşık maliyet üst sınırı
  bondPct: 0.03, // geçici teminat
  reputationGain: 4,
};

// [kod, ad, tür, yaklaşık maliyet aralığı (milyon TL, TR endeksi), süre (gerçek dk), min itibar, min teslim]
const TYPES: [string, string, string, number, number, number, number, number][] = [
  ['okul', 'İlkokul binası', 'Eğitim', 18, 32, 90, 0, 0],
  ['lise', 'Lise ve spor salonu', 'Eğitim', 35, 60, 150, 50, 1],
  ['yurt', 'Öğrenci yurdu', 'Eğitim', 40, 75, 180, 55, 1],
  ['saglik-ocagi', 'Aile sağlığı merkezi', 'Sağlık', 10, 18, 60, 0, 0],
  ['hastane', 'Devlet hastanesi ek binası', 'Sağlık', 120, 220, 360, 65, 3],
  ['sosyal-konut', 'Sosyal konut (40 daire)', 'Konut', 60, 110, 240, 55, 1],
  ['dönüşüm', 'Kentsel dönüşüm blokları', 'Konut', 90, 160, 300, 60, 2],
  ['asfalt', 'Cadde asfaltlama', 'Altyapı', 8, 16, 45, 0, 0],
  ['kaldirim', 'Kaldırım ve peyzaj', 'Altyapı', 5, 10, 40, 0, 0],
  ['kopru', 'Dere köprüsü', 'Altyapı', 25, 50, 150, 55, 1],
  ['kavsak', 'Katlı kavşak', 'Altyapı', 80, 150, 300, 65, 2],
  ['su-deposu', 'İçme suyu deposu', 'Altyapı', 12, 24, 75, 50, 0],
  ['kanalizasyon', 'Kanalizasyon hattı', 'Altyapı', 20, 40, 120, 50, 1],
  ['park', 'Millet bahçesi', 'Kentsel', 10, 22, 75, 0, 0],
  ['kultur', 'Kültür merkezi', 'Kentsel', 45, 85, 210, 60, 2],
  ['stadyum', 'Stadyum yenileme', 'Kentsel', 150, 300, 420, 70, 4],
  ['hizmet-binasi', 'Belediye hizmet binası', 'Kamu', 25, 45, 120, 50, 1],
  ['karakol', 'Kamu güvenlik binası', 'Kamu', 15, 28, 90, 50, 0],
];

export interface TenderDef {
  id: string; countryCode: string; seq: number; typeId: string; name: string; category: string;
  estimate: number; realCost: number; durationMin: number; minReputation: number; minDelivered: number;
}

/** Ülke + sıra numarasından deterministik ihale. Tutarlar TL (minor). */
export function makeTender(countryCode: string, seq: number): TenderDef {
  const k = COUNTRY[countryCode];
  const r = srng(`tender:${countryCode}:${seq}`);
  const t = pick(r, TYPES);
  const [typeId, name, category, lo, hi, dur, minRep, minDel] = t;
  // Türkiye'de ihaleler 81 ile dağılır; il büyüklüğü ve fiyat düzeyi tutarı etkiler
  const prov = countryCode === 'TR' ? pick(r, [...PROVINCES, ...PROVINCES.filter((p) => p.areaKm2 > 12000), { name: 'İstanbul', priceIndex: 1 } as any, { name: 'İstanbul', priceIndex: 1 } as any]) : null;
  const place = prov ? prov.name : k.city;
  const idx = prov ? 0.82 + 0.18 * prov.priceIndex : k.buildIndex;
  const estimate = Math.round((between(r, lo, hi) * 1_000_000 * 100 * idx) / 100_000) * 100_000;
  const realCost = Math.round((estimate * between(r, 0.84, 1.0)) / 100) * 100;
  // Tempo: iş süresi tablodaki değerin altıda biri (en az 5 dk)
  return { id: `${countryCode}-${seq}`, countryCode, seq, typeId, name: `${place} ${name}`, category, estimate, realCost, durationMin: Math.max(5, Math.round(dur / 6)), minReputation: minRep, minDelivered: minDel };
}

export function bidValidity(amount: number, estimate: number): 'ok' | 'low' | 'high' {
  if (amount < estimate * TENDER.lowLimit) return 'low';
  if (amount > estimate * TENDER.highLimit) return 'high';
  return 'ok';
}
export const bondOf = (amount: number) => Math.round((amount * TENDER.bondPct) / 100) * 100;
/** Şantiye şefi gerçek maliyeti düşürür (en çok %10). */
export const contractCostFactor = (siteSkill: number) => Math.max(0.9, 1 - siteSkill * 0.001);

export const openTendersFor = (countryCode: string) => (countryCode === 'TR' ? TENDER.openTurkey : COUNTRY[countryCode]?.core ? TENDER.openPerCountry : TENDER.openWorld);
