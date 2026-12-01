/**
 * Araçlar (marka ve model adları kurgusaldır) ve mezat (açık artırma) kuralları. Tutarlar TL minor.
 * Oyun günü = gerçek saat. Değerler oyun dengesi içindir.
 */
import { between, clamp, rng } from './rng';

const TL = (v: number) => Math.round(v * 100);

export interface VehicleModel { id: string; brand: string; name: string; cat: string; emoji: string; price: number; depDay: number; seats?: number; note: string }
// [id, marka, model, kategori, emoji, sıfır fiyat TL, günlük değer kaybı (oran; eksi = değer kazanır), not]
const ROWS: [string, string, string, string, string, number, number, string][] = [
  ['anka-sehir', 'Anka', 'Şehir 1.2', 'Binek', '🚗', 1_150_000, 0.0009, 'Ekonomik şehir aracı; düşük kira, çok talep.'],
  ['toros-hb', 'Toros', 'Hatchback 1.4', 'Binek', '🚗', 1_350_000, 0.0009, 'Kiralık araç firmalarının gözdesi.'],
  ['anka-sedan', 'Anka', 'Sedan 1.6', 'Binek', '🚙', 1_650_000, 0.0008, 'Geniş bagajlı aile sedanı.'],
  ['efe-minivan', 'Efe', 'Minivan 7+1', 'Aile', '🚐', 2_300_000, 0.0008, 'Kalabalık aileler ve turlar için.'],
  ['goktürk-ev', 'Göktürk', 'Elektrikli E5', 'Elektrikli', '🔋', 2_600_000, 0.0011, 'Bakımı ucuz; değer kaybı hızlı.'],
  ['kartal-suv', 'Kartal', 'SUV 4x4', 'SUV', '🚙', 2_900_000, 0.0007, 'Arazi ve kış koşulları için.'],
  ['kartal-hibrit', 'Kartal', 'SUV Hibrit', 'SUV', '🚙', 3_400_000, 0.0007, 'Az yakan premium SUV.'],
  ['toros-panelvan', 'Toros', 'Panelvan', 'Ticari', '🚐', 1_900_000, 0.0008, 'Kargo ve esnaf için.'],
  ['toros-pikap', 'Toros', 'Pikap 4x4', 'Ticari', '🛻', 2_400_000, 0.0007, 'Şantiye ve tarlada iş görür.'],
  ['kartal-kamyonet', 'Kartal', 'Kamyonet 3,5 t', 'Ticari', '🚚', 2_800_000, 0.0008, 'Nakliye işleri için.'],
  ['anka-minibus', 'Anka', 'Minibüs 16+1', 'Servis', '🚌', 3_600_000, 0.0008, 'Personel ve okul servisi.'],
  ['bogazici-limuzin', 'Boğaziçi Motor', 'Limuzin', 'Lüks', '🚘', 6_200_000, 0.0006, 'VIP transfer ve düğün araçları.'],
  ['yildirim-spor', 'Yıldırım', 'GT Spor', 'Lüks', '🏎', 7_500_000, 0.0006, 'Yüksek kira, yüksek kaza riski.'],
  ['lale-klasik', 'Lale', 'Klasik 1973', 'Klasik', '🚗', 1_800_000, -0.0002, 'Koleksiyonluk; zamanla değer kazanır.'],
  ['efe-motor', 'Efe', 'Motosiklet 250', 'Motosiklet', '🏍', 280_000, 0.001, 'Kurye işleri için ucuz başlangıç.'],
  ['yildirim-motor', 'Yıldırım', 'Süper Motor 1000', 'Motosiklet', '🏍', 950_000, 0.0009, 'Tutkunlarına kiralanır.'],
  ['demirkol-ekskavator', 'Demirkol', 'Ekskavatör 22 t', 'İş makinesi', '🚜', 9_000_000, 0.0005, 'Hafriyat işlerine kiralanır.'],
  ['demirkol-mikser', 'Demirkol', 'Beton mikseri', 'İş makinesi', '🚛', 6_500_000, 0.0005, 'Hazır beton taşımacılığı.'],
  ['demirkol-vinc', 'Demirkol', 'Mobil vinç 50 t', 'İş makinesi', '🏗', 14_000_000, 0.0004, 'Yüksek kira; pahalı bakım.'],
  ['toros-traktor', 'Toros', 'Traktör 110 hp', 'Tarım', '🚜', 2_100_000, 0.0005, 'Çiftçilere sezonluk kiralanır.'],
];
export const VEHICLES: VehicleModel[] = ROWS.map(([id, brand, name, cat, emoji, price, depDay, note]) => ({ id, brand, name, cat, emoji, price: TL(price), depDay, note }));
export const VEHICLE = Object.fromEntries(VEHICLES.map((v) => [v.id, v])) as Record<string, VehicleModel>;

export const GARAGE = {
  rentPerDay: 0.0055, // sıfır fiyatın günlük %0,55'i kira (≈ 180 oyun gününde kendini öder)
  maintShare: 0.15, // kiranın %15'i bakım gideri
  wearPerRentDay: 0.003, // kiradayken her gün kondisyon −0,3 puan
  accidentPerDay: 0.012, // kirada her gün kaza olasılığı (spor araçta ×2)
  kaskoPerDay: 0.025 / 365, // yıllık sıfır fiyatın %2,5'i
  kaskoDeductible: 0.1, // kaskoda onarımın %10'u sende
  repairCostFactor: 0.55, // onarım bedeli = sıfır fiyat × hasar × 0,55
  repairMinutes: 10, // onarım süresi (gerçek dakika)
  dealerBuyback: 0.85, // galeri, piyasa değerinin %85'ine alır
  damagedPerDay: 16, // hasarlı araç pazarında her oyun günü yenilenen ilan sayısı
} as const;

/** Piyasa değeri: yaşa göre değer kaybı × kondisyon × hasar. */
export function vehicleValue(m: VehicleModel, ageDays: number, condition: number, damage: number) {
  const age = m.depDay >= 0 ? Math.pow(1 - m.depDay, Math.max(0, ageDays)) : 1 + Math.abs(m.depDay) * Math.max(0, ageDays);
  const v = m.price * Math.max(0.12, age) * (0.6 + 0.4 * clamp(condition, 0, 1)) * Math.max(0.1, 1 - damage * 1.2);
  return Math.round(v / 100) * 100;
}
export const repairCost = (m: VehicleModel, damage: number) => Math.round((m.price * damage * GARAGE.repairCostFactor) / 100) * 100;
export const rentPerDay = (m: VehicleModel, condition: number) => Math.round((m.price * GARAGE.rentPerDay * (0.7 + 0.3 * clamp(condition, 0, 1))) / 100) * 100;
export const accidentChance = (m: VehicleModel) => GARAGE.accidentPerDay * (m.cat === 'Lüks' && m.id.includes('spor') ? 2 : m.cat === 'Motosiklet' ? 1.6 : m.cat === 'İş makinesi' ? 0.6 : 1);

/** Hasarlı araç pazarı: oyun gününe göre deterministik ilanlar. */
export function damagedOffers(day: number) {
  const r = rng(`hasarli:${day}`);
  return Array.from({ length: GARAGE.damagedPerDay }, (_, i) => {
    const m = VEHICLES[Math.floor(r() * VEHICLES.length)];
    const ageDays = Math.floor(between(r, 40, 1600));
    const damage = Math.round(between(r, 0.12, 0.72) * 100) / 100;
    const condition = Math.round(between(r, 0.45, 0.9) * 100) / 100;
    const value = vehicleValue(m, ageDays, condition, damage);
    const price = Math.round((value * between(r, 0.82, 1.04)) / 10000) * 10000;
    const km = Math.round(ageDays * between(r, 35, 90) / 100) * 100;
    const kinds = ['Ön darbe', 'Yan darbe', 'Arka darbe', 'Sel hasarı', 'Dolu hasarı', 'Motor arızası', 'Şanzıman arızası', 'Takla', 'Yangın (kısmi)', 'Cam ve far'];
    return { slot: i, day, modelId: m.id, ageDays, damage, condition, price, value, km, damageKind: kinds[Math.floor(r() * kinds.length)] };
  });
}

// ---------------- mezat ----------------
export const MEZAT = {
  durationsMin: [10, 30, 60, 180, 720],
  minIncrementPct: 0.02,
  feePct: 0.03, // satıcıdan komisyon
  snipeExtendSec: 60, // son 60 sn'de teklif gelirse süre 60 sn uzar
  maxActivePerCompany: 20,
} as const;
export type MezatItem = 'goods' | 'parcel' | 'project' | 'vehicle';
export const MEZAT_TYPES: Record<MezatItem, { name: string; emoji: string; info: string }> = {
  goods: { name: 'Mal / ürün', emoji: '📦', info: 'Deponundaki ürünler (hasat, fabrika ürünleri). Ürün mezat süresince emanette tutulur.' },
  parcel: { name: 'Arsa / arazi', emoji: '🗺', info: 'Boş arsa ve arazilerin. Alıcının o ülkede şubesi olmalı.' },
  project: { name: 'Yarım kalmış inşaat', emoji: '🏗', info: 'İnşaatı süren projen; alan kişi kaldığı yerden devam eder. Ödenmemiş hakedişi olan proje satılamaz.' },
  vehicle: { name: 'Araç', emoji: '🚗', info: 'Garajındaki araçlar (kirada olmayan).' },
};
/** Fiyatın piyasa ortalamasına göre konumu. */
export function priceVsMarket(price: number, market: number) {
  if (!market) return { pct: 0, label: 'Piyasa verisi yok' };
  const pct = (price - market) / market;
  return { pct, label: Math.abs(pct) < 0.03 ? 'Piyasa fiyatında' : pct < 0 ? `Piyasanın %${Math.round(-pct * 100)} altında` : `Piyasanın %${Math.round(pct * 100)} üstünde` };
}
