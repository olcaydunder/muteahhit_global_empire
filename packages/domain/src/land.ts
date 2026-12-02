/**
 * Arazi, tarım ve başvuru sistemi: il → ilçe → mahalle/köy parselleri, arazi niteliği (imarlı arsa, tarla,
 * bahçe, hazine arazisi, mera), dikili ağaçlar, ekim/hasat, hazine kiralama, ağaç sökümü ve imar planı değişikliği.
 * Tümü saf ve deterministiktir; parasal değerler TL minor (kuruş). Oyun dengesi içindir, gerçek mevzuat tavsiyesi değildir.
 */
import type { DistrictDef } from './catalog';
import { SKU } from './sectors';
import { between, clamp, rng } from './rng';
import { blockParcels, type BlockInfo, type BlockParcel, type StreetFeatures } from './blocks';

const TL = (v: number) => Math.round(v * 100);

/** Tarım temposu: bir sezon (bahçe hasadı aralığı) 30 dk, tarla ürünü 20 dk'da yetişir. */
export const LAND = {
  seasonMs: 30 * 60_000,
  growMs: 20 * 60_000,
  paybackSeasons: 40, // tarım arazisinin fiyatı ≈ 40 sezonluk net gelir
  dopMin: 0.25, dopMax: 0.45, // düzenleme ortaklık payı (imar uygulamasında kamuya terk)
  imarFee: TL(5_000), planFeePerM2: TL(12), planFeeMin: TL(30_000),
  sokumFee: TL(2_500), sokumPerTree: TL(150),
  kiraFee: TL(1_500),
  fidanLabor: TL(40), // fidan başına dikim işçiliği (fidan bedeli dünya pazarından)
  maxParcelsPerMahalle: 200,
  maxStateOps: 8, // tarım dışı devlet arazisi (mera, orman, park, kamu alanı) işletme kirası üst sınırı
  generatorVersion: 2,
} as const;

// ---------------- ürünler ----------------
export interface OrchardDef { id: string; sku: string; name: string; emoji: string; unit: string; perDa: number; kgPer: number; first: number; mature: number; carePer: number; protectedTree?: boolean }
// [id, ad, emoji, birim adı, dekar başına ağaç/ocak, olgun verim kg/ağaç, ilk verim sezonu, tam verim sezonu, sezonluk bakım TL/ağaç]
const ORCH: [string, string, string, string, number, number, number, number, number, boolean?][] = [
  ['elma', 'Elma bahçesi', '🍎', 'ağaç', 40, 40, 2, 4, 120],
  ['visne', 'Vişne bahçesi', '🍒', 'ağaç', 50, 22, 2, 3, 80],
  ['kiraz', 'Kiraz bahçesi', '🍒', 'ağaç', 30, 28, 3, 5, 110],
  ['kayisi', 'Kayısı bahçesi', '🍑', 'ağaç', 20, 50, 2, 4, 120],
  ['antep-fistigi', 'Antep fıstığı bahçesi', '🌰', 'ağaç', 15, 9, 4, 7, 150],
  ['gul-cicegi', 'Yağ gülü bahçesi', '🌹', 'ocak', 300, 1.4, 1, 2, 8],
  ['findik', 'Fındıklık', '🌰', 'ocak', 40, 3.5, 2, 4, 60],
  ['cay-yaprak', 'Çaylık', '🍃', 'ocak', 1000, 1.2, 2, 3, 4],
  ['zeytin', 'Zeytinlik', '🫒', 'ağaç', 25, 22, 3, 6, 70, true],
  ['uzum', 'Üzüm bağı', '🍇', 'omca', 250, 4, 2, 3, 12],
  ['incir', 'İncir bahçesi', '🟣', 'ağaç', 25, 30, 2, 4, 90],
  ['nar', 'Nar bahçesi', '🔴', 'ağaç', 50, 25, 2, 3, 70],
  ['ceviz', 'Ceviz bahçesi', '🌰', 'ağaç', 12, 25, 4, 7, 160],
  ['narenciye', 'Narenciye bahçesi', '🍊', 'ağaç', 40, 55, 2, 4, 110],
];
export const ORCHARDS: OrchardDef[] = ORCH.map(([id, name, emoji, unit, perDa, kgPer, first, mature, care, prot]) => ({
  id, sku: id, name, emoji, unit, perDa, kgPer, first, mature, carePer: TL(care), protectedTree: !!prot,
}));
export const ORCHARD = Object.fromEntries(ORCHARDS.map((o) => [o.id, o])) as Record<string, OrchardDef>;

export interface FieldCropDef { id: string; sku: string; name: string; emoji: string; tDry: number; tWet: number; costPerDa: number }
// [ürün/sku, ad, emoji, kuru verim t/da, sulu verim t/da, dekar başına girdi+işçilik TL]
const FIELD: [string, string, string, number, number, number][] = [
  ['bugday', 'Buğday', '🌾', 0.35, 0.6, 1600], ['arpa', 'Arpa', '🌾', 0.33, 0.55, 1400], ['misir', 'Mısır', '🌽', 0.5, 1.1, 3000],
  ['aycicegi', 'Ayçiçeği', '🌻', 0.2, 0.32, 1500], ['pamuk', 'Pamuk', '☁️', 0.22, 0.5, 4500], ['pancar', 'Şeker pancarı', '🟤', 2.5, 6.5, 4000],
  ['patates', 'Patates', '🥔', 2, 4, 6000], ['nohut', 'Nohut', '🫘', 0.12, 0.2, 1400], ['mercimek', 'Mercimek', '🫘', 0.1, 0.16, 1200],
  ['pirinc', 'Çeltik', '🍚', 0, 0.75, 5000], ['domates', 'Domates', '🍅', 0, 6, 45000], ['tutun', 'Tütün', '🍂', 0.1, 0.15, 6000],
];
export const FIELD_CROPS: FieldCropDef[] = FIELD.map(([id, name, emoji, tDry, tWet, cost]) => ({ id, sku: id, name, emoji, tDry, tWet, costPerDa: TL(cost) }));
export const FIELD_CROP = Object.fromEntries(FIELD_CROPS.map((f) => [f.id, f])) as Record<string, FieldCropDef>;

// ---------------- yöresel tarım (plaka → bahçe ürünleri, tarla ürünleri, toprak verimliliği 0–1) ----------------
type R = [string[], string[], number];
const D: R = [['elma', 'ceviz', 'visne', 'uzum'], ['bugday', 'arpa', 'nohut'], 0.5];
const REGION_ROWS: Record<number, R> = {
  1: [['narenciye', 'nar'], ['pamuk', 'misir', 'bugday', 'aycicegi'], 0.85], 2: [['antep-fistigi', 'uzum', 'nar'], ['bugday', 'arpa', 'tutun'], 0.5],
  3: [['visne', 'kiraz', 'elma'], ['bugday', 'arpa', 'patates', 'pancar'], 0.55], 4: [['elma', 'ceviz'], ['bugday', 'arpa'], 0.35],
  5: [['elma', 'kiraz'], ['bugday', 'nohut'], 0.6], 6: [['visne', 'elma'], ['bugday', 'arpa', 'nohut', 'aycicegi'], 0.5],
  7: [['narenciye', 'nar', 'zeytin'], ['domates', 'misir', 'pamuk'], 0.75], 8: [['cay-yaprak', 'findik'], ['misir'], 0.3],
  9: [['incir', 'zeytin'], ['pamuk', 'misir'], 0.8], 10: [['zeytin', 'kiraz'], ['bugday', 'aycicegi', 'misir'], 0.6],
  11: [['visne', 'elma'], ['bugday'], 0.45], 12: [['ceviz', 'elma'], ['bugday'], 0.3], 13: [['ceviz', 'elma'], ['bugday', 'tutun'], 0.3],
  14: [['elma', 'findik'], ['bugday', 'patates'], 0.45], 15: [['gul-cicegi', 'elma'], ['bugday', 'pancar'], 0.5],
  16: [['zeytin', 'kiraz', 'incir'], ['domates', 'misir', 'bugday'], 0.75], 17: [['zeytin', 'uzum'], ['domates', 'bugday', 'aycicegi'], 0.6],
  18: [['ceviz', 'elma'], ['bugday', 'arpa'], 0.35], 19: [['ceviz', 'elma'], ['bugday', 'nohut'], 0.5], 20: [['uzum', 'nar'], ['pamuk', 'bugday'], 0.6],
  21: [['uzum', 'antep-fistigi'], ['bugday', 'pamuk', 'mercimek'], 0.6], 22: [['elma'], ['aycicegi', 'bugday', 'pirinc'], 0.8],
  23: [['kayisi', 'uzum', 'ceviz'], ['bugday', 'arpa'], 0.5], 24: [['kayisi', 'elma'], ['bugday', 'patates'], 0.45], 25: [['elma'], ['bugday', 'arpa'], 0.3],
  26: [['visne', 'kiraz'], ['bugday', 'pancar', 'aycicegi'], 0.55], 27: [['antep-fistigi', 'zeytin', 'uzum'], ['bugday', 'mercimek'], 0.55],
  28: [['findik'], ['misir'], 0.35], 29: [['elma', 'ceviz'], ['patates'], 0.3], 30: [['ceviz'], ['bugday'], 0.2],
  31: [['zeytin', 'narenciye', 'nar'], ['pamuk', 'bugday', 'misir'], 0.8], 32: [['gul-cicegi', 'elma', 'kiraz'], ['bugday'], 0.5],
  33: [['narenciye', 'nar', 'zeytin'], ['domates', 'misir', 'pamuk'], 0.75], 34: [['elma', 'kiraz'], ['bugday', 'aycicegi'], 0.5],
  35: [['zeytin', 'incir', 'uzum', 'kiraz'], ['domates', 'pamuk', 'misir'], 0.8], 36: [['elma'], ['arpa', 'bugday'], 0.3],
  37: [['elma', 'ceviz'], ['bugday', 'pirinc'], 0.4], 38: [['elma', 'kayisi', 'ceviz'], ['bugday', 'pancar', 'patates'], 0.5],
  39: [['uzum', 'elma'], ['aycicegi', 'bugday'], 0.7], 40: [['elma'], ['bugday', 'arpa'], 0.45], 41: [['findik', 'kiraz'], ['misir', 'bugday'], 0.55],
  42: [['visne', 'kiraz', 'elma'], ['bugday', 'arpa', 'pancar', 'patates'], 0.7], 43: [['visne'], ['bugday', 'pancar'], 0.45],
  44: [['kayisi', 'kiraz', 'ceviz'], ['bugday'], 0.5], 45: [['uzum', 'zeytin', 'kiraz'], ['pamuk', 'misir', 'tutun'], 0.8],
  46: [['ceviz', 'antep-fistigi', 'uzum'], ['pamuk', 'bugday', 'misir'], 0.6], 47: [['antep-fistigi', 'uzum'], ['bugday', 'mercimek'], 0.6],
  48: [['zeytin', 'narenciye', 'nar'], ['domates', 'bugday'], 0.55], 49: [['ceviz', 'elma'], ['bugday', 'pancar'], 0.45],
  50: [['uzum', 'kayisi'], ['patates', 'bugday'], 0.5], 51: [['elma'], ['patates', 'bugday'], 0.55], 52: [['findik'], ['misir'], 0.35],
  53: [['cay-yaprak'], ['misir'], 0.25], 54: [['findik', 'ceviz'], ['misir', 'bugday'], 0.7], 55: [['findik'], ['bugday', 'misir', 'pirinc', 'tutun'], 0.75],
  56: [['antep-fistigi'], ['bugday'], 0.35], 57: [['ceviz', 'elma'], ['pirinc', 'bugday'], 0.45], 58: [['elma', 'ceviz'], ['bugday', 'arpa'], 0.4],
  59: [['uzum', 'zeytin'], ['aycicegi', 'bugday'], 0.8], 60: [['kiraz', 'elma', 'ceviz'], ['bugday', 'domates', 'pancar'], 0.6],
  61: [['findik', 'cay-yaprak'], ['misir'], 0.3], 62: [['ceviz'], ['bugday'], 0.25],
  63: [['antep-fistigi', 'uzum', 'nar'], ['pamuk', 'bugday', 'mercimek', 'misir'], 0.75], 64: [['visne', 'kiraz'], ['bugday', 'tutun'], 0.45],
  65: [['elma', 'ceviz'], ['bugday', 'arpa'], 0.35], 66: [['ceviz', 'elma'], ['bugday', 'nohut'], 0.45], 67: [['findik'], ['misir'], 0.3],
  68: [['elma', 'kayisi'], ['bugday', 'pancar', 'patates'], 0.6], 69: [['elma'], ['arpa', 'bugday', 'patates'], 0.3],
  70: [['elma', 'visne', 'kiraz'], ['bugday', 'pancar'], 0.6], 71: [['uzum'], ['bugday'], 0.45], 72: [['antep-fistigi', 'uzum'], ['pamuk', 'bugday'], 0.5],
  73: [['ceviz', 'antep-fistigi'], ['bugday'], 0.3], 74: [['findik'], ['misir'], 0.35], 75: [['elma'], ['arpa'], 0.25],
  76: [['kayisi'], ['bugday', 'pancar', 'pamuk'], 0.6], 77: [['kiraz', 'incir'], ['domates'], 0.55], 78: [['elma'], ['bugday'], 0.35],
  79: [['zeytin', 'uzum', 'antep-fistigi'], ['bugday', 'mercimek'], 0.55], 80: [['narenciye', 'antep-fistigi'], ['pamuk', 'misir', 'bugday'], 0.7],
  81: [['findik'], ['misir', 'bugday'], 0.55],
};
export function regionOf(plate: number) {
  const [orch, field, fert] = REGION_ROWS[plate] ?? D;
  return { orchards: orch, fields: field, fertility: fert };
}

// ---------------- toprak ----------------
export const SOIL = ['', 'I. sınıf (mutlak tarım arazisi)', 'II. sınıf (mutlak tarım arazisi)', 'III. sınıf (marjinal tarım)', 'IV. sınıf (sınırlı tarım)', 'V. sınıf (çayır-mera)', 'VI. sınıf (taşlık, eğimli)'];
export const soilFactor = (cls: number) => [1, 1.15, 1.08, 1, 0.9, 0.78, 0.65][clamp(Math.round(cls), 1, 6)];
/** I–II. sınıf: Toprak Koruma Kurulu tarım dışı kullanıma izin vermez (oyun kuralı). */
export const isProtectedSoil = (cls: number) => cls <= 2;

// ---------------- verim ve değer ----------------
const priceOf = (sku: string) => SKU[sku]?.basePrice ?? 0; // SKU fiyatı zaten minor / birim (ton)

/** Ağaç yaşına (sezon) göre verim çarpanı: ilk verimden olgunluğa doğrusal artış. */
export function treeAgeFactor(o: OrchardDef, ageSeasons: number) {
  if (ageSeasons < o.first) return 0;
  if (ageSeasons >= o.mature) return 1;
  return 0.3 + (0.7 * (ageSeasons - o.first)) / Math.max(1, o.mature - o.first);
}
export function orchardHarvest(o: OrchardDef, trees: number, ageSeasons: number, soil: number, luck = 1) {
  const qty = Math.round(((trees * o.kgPer * treeAgeFactor(o, ageSeasons) * soilFactor(soil) * luck) / 1000) * 1000) / 1000; // ton
  const cost = Math.round(trees * o.carePer);
  return { qty, cost, value: Math.round(qty * priceOf(o.sku)) };
}
export function fieldHarvest(f: FieldCropDef, areaM2: number, irrigated: boolean, soil: number, regional: boolean, luck = 1) {
  const da = areaM2 / 1000;
  const t = irrigated ? f.tWet : f.tDry;
  const qty = Math.round(da * t * soilFactor(soil) * (regional ? 1 : 0.75) * luck * 1000) / 1000;
  return { qty, cost: Math.round(da * f.costPerDa), value: Math.round(qty * priceOf(f.sku)) };
}
/** Ekilebilir mi: çeltik ve domates yalnız sulu arazide. */
export const cropNeedsWater = (f: FieldCropDef) => f.tDry === 0;

/** Arazinin m² başına tarımsal değeri (minor): en iyi yöresel ürünün sezonluk net geliri × geri dönüş sezonu. */
export function agriValuePerM2(plate: number, irrigated: boolean, soil: number) {
  const reg = regionOf(plate);
  let best = 0;
  for (const id of reg.fields) {
    const f = FIELD_CROP[id]; if (!f || (cropNeedsWater(f) && !irrigated)) continue;
    const h = fieldHarvest(f, 1000, irrigated, soil, true);
    best = Math.max(best, h.value - h.cost);
  }
  return Math.max(TL(15), Math.round((best / 1000) * LAND.paybackSeasons));
}
export function orchardValuePerM2(o: OrchardDef, soil: number) {
  const h = orchardHarvest(o, o.perDa, o.mature, soil);
  return Math.max(TL(25), Math.round(((h.value - h.cost) / 1000) * LAND.paybackSeasons * 0.8));
}
/** Hazine arazisi sezonluk kira bedeli (minor): tarımsal net gelirin %30'u. */
export function leaseRentPerSeason(plate: number, areaM2: number, irrigated: boolean, soil: number) {
  const perM2Season = agriValuePerM2(plate, irrigated, soil) / LAND.paybackSeasons;
  return Math.max(TL(500), Math.round((perM2Season * areaM2 * 0.3) / 100) * 100);
}

// ---------------- başvurular ----------------
export type ApplicationKind = 'imar' | 'soku' | 'kiralama';
export interface Stage { name: string; sec: number; check?: 'soil' | 'meclis' | 'itiraz' | 'zeytin' | 'free' | 'finish'; info: string }
export const APPLICATIONS: Record<ApplicationKind, { name: string; emoji: string; stages: Stage[]; info: string }> = {
  imar: {
    name: 'İmar planı değişikliği', emoji: '📐',
    info: 'Tarım arazisini konut veya sanayi alanına çevirir. Onaylanırsa arazinin bir kısmı (DOP) yol, park ve okul için kamuya terk edilir; kalan parselde bina yapılabilir ve değeri katlanır. Reddedilirse ödenen harç ve plan bedeli geri alınmaz.',
    stages: [
      { name: 'Başvuru ve evrak kontrolü', sec: 15, info: 'Tapu, aplikasyon krokisi ve şehir plancısının hazırladığı plan teklifi belediyeye verilir.' },
      { name: 'Kurum görüşleri', sec: 45, check: 'soil', info: 'Tarım İl Müdürlüğü (Toprak Koruma Kurulu), DSİ, Karayolları ve elektrik dağıtım şirketi görüş verir. I–II. sınıf mutlak tarım arazisi tarım dışına çıkarılamaz.' },
      { name: 'Belediye meclisi kararı', sec: 45, check: 'meclis', info: 'İmar komisyonu raporu meclisin oyuna sunulur. Şehre yakın mahallelerde onay şansı yüksek, uzak köylerde düşüktür; şirket itibarı şansı artırır.' },
      { name: 'Askı ilanı (30 gün itiraz)', sec: 45, check: 'itiraz', info: 'Plan belediye ilan panosunda askıya çıkar; komşular ve meslek odaları itiraz edebilir. İtiraz kabul edilirse plan iptal olur.' },
      { name: 'Kesinleşme ve imar uygulaması', sec: 15, check: 'finish', info: 'Plan kesinleşir, 18. madde uygulamasıyla düzenleme ortaklık payı (DOP) düşülür ve yeni parsel tapuya tescil edilir.' },
    ],
  },
  soku: {
    name: 'Ağaç sökümü izni', emoji: '🪓',
    info: 'Dikili ağaç ve ocakları söker; arazi boş tarlaya döner (ekim, fidan veya imar başvurusu için). Zeytinlikler kanunla korunur ve izin çok nadir çıkar. Sökümden çıkan odun stoğuna eklenir.',
    stages: [
      { name: 'Başvuru (tapu ve ağaç sayımı)', sec: 15, info: 'Ağaç türü, sayısı ve yaşı tutanağa geçer.' },
      { name: 'Tarım ve Orman İl Müdürlüğü yerinde inceleme', sec: 30, check: 'zeytin', info: 'Teknik ekip araziyi yerinde inceler. Zeytinlik sökümü yalnız istisnai durumda onaylanır.' },
      { name: 'Söküm ve arazi temizliği', sec: 15, check: 'finish', info: 'İş makinesi ağaçları söker, kökleri temizler, odun ayrılır.' },
    ],
  },
  kiralama: {
    name: 'Hazine arazisi kiralama', emoji: '📜',
    info: 'Hazine (devlet) tarlasını tarım için kiralarsın; her sezon kira ödenir, ekim ve hasat senindir. Kiralık arazide kalıcı ağaç dikilemez, imar başvurusu yapılamaz. Mera, orman, park ve kamu alanları işletme hakkıyla kiralanır: her sezon gelir ya da ürün getirir.',
    stages: [
      { name: 'Başvuru (Milli Emlak Müdürlüğü)', sec: 15, info: 'Kiralama talebi ve faaliyet planı (hangi ürün ekilecek) verilir.' },
      { name: 'Kıymet takdiri ve değerlendirme', sec: 30, check: 'free', info: 'Komisyon arazinin kira bedelini belirler; aynı araziye önce başvuran kazanır.' },
      { name: 'Sözleşme ve ilk sezon kirası', sec: 5, check: 'finish', info: 'Sözleşme imzalanır, ilk sezonun kirası peşin tahsil edilir.' },
    ],
  },
};
/** İmar meclis onay olasılığı. */
export function imarChance(o: { mahalleKind: 'm' | 'k' | null; urban: number; reputation: number; orchard: boolean }) {
  let p = o.mahalleKind === 'k' ? 0.22 + 0.18 * o.urban : 0.55 + 0.25 * o.urban;
  p += clamp(o.reputation, 0, 100) / 500;
  if (o.orchard) p -= 0.25;
  return clamp(p, 0.05, 0.92);
}
export const IMAR_ITIRAZ = 0.1;
export const ZEYTIN_SOKUM_CHANCE = 0.12;
export function imarFees(areaM2: number) {
  return { harc: LAND.imarFee, plan: Math.max(LAND.planFeeMin, Math.round(areaM2 * LAND.planFeePerM2)) };
}
/** İmar sonrası yeni imar hakları (oyun kuralı): şehir mahallesinde ilçe imarı, köyde düşük yoğunluk. */
export function imarRights(target: 'konut' | 'sanayi', d: DistrictDef, mahalleKind: 'm' | 'k' | null) {
  if (target === 'sanayi') return { zoning: 'sanayi', kaks: 1.0, taks: 0.5, maxFloors: 3 };
  if (mahalleKind === 'k') return { zoning: 'konut', kaks: 0.6, taks: 0.35, maxFloors: 3 };
  return { zoning: d.zoning === 'sanayi' ? 'konut' : d.zoning, kaks: d.kaks, taks: d.taks, maxFloors: d.maxFloors };
}

// ---------------- devlet arazisi işletme kirası (tarım dışı) ----------------
/** Mera, orman, park ve kamu alanları satılmaz; devletten işletme hakkıyla kiralanır. Her sezon sonunda gelir (ya da orman için odun) getirir. */
export const STATE_USE: Record<string, { name: string; emoji: string; margin: number; info: string }> = {
  mera: { name: 'Otlatma hakkı', emoji: '🐑', margin: 1.22, info: 'Otlatma hakkını besici kooperatifine devredersin; her sezon sonunda otlatma geliri kasana girer.' },
  orman: { name: 'Odun üretim izni', emoji: '🪵', margin: 0, info: 'Orman işletmesinden seçme kesim izni alırsın; her sezon sonunda yakacak odun depona girer (pazarda satarsın ya da tesiste kullanırsın).' },
  park: { name: 'Büfe ve kafe işletmesi', emoji: '☕', margin: 1.18, info: 'Parktaki büfe ve kafe işletme hakkını alırsın; her sezon sonunda işletme geliri kasana girer.' },
  kamu: { name: 'Otopark ve tesis işletmesi', emoji: '🅿️', margin: 1.18, info: 'Alandaki otopark ve yardımcı tesislerin işletme hakkını alırsın; her sezon sonunda işletme geliri kasana girer.' },
};
/** Sezonluk kira ve getirisi. landM2: ilçe arsa m² fiyatı (kuruş); k: ülke fiyat katsayısı. */
export function stateUseTerms(zoning: string, areaM2: number, landM2: number, k = 1) {
  const u = STATE_USE[zoning];
  if (!u) return null;
  const rent = Math.max(TL(250), Math.round(zoning === 'mera' ? areaM2 * TL(1.2) * k : zoning === 'orman' ? areaM2 * TL(0.8) * k : areaM2 * landM2 * 0.0004));
  const odun = zoning === 'orman' ? Math.round((areaM2 / 1000) * 0.5 * 100) / 100 : 0; // ton / sezon
  return { ...u, zoning, rent, income: Math.round(rent * u.margin), odun };
}

// ---------------- geometri: gerçekçi (düzensiz) parselleme ----------------
export type V = [number, number]; // metre: x doğu, y kuzey
export function polyArea(P: V[]) {
  let a = 0;
  for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return Math.abs(a) / 2;
}
export function centroid(P: V[]): V {
  let x = 0, y = 0;
  for (const p of P) { x += p[0]; y += p[1]; }
  return [x / P.length, y / P.length];
}
function clipHalf(P: V[], n: V, c: number): V[] {
  const out: V[] = [];
  const d = (p: V) => n[0] * p[0] + n[1] * p[1] - c;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], da = d(a), db = d(b);
    if (da <= 0) out.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); }
  }
  return out;
}
function extent(P: V[], ang: number) {
  const n: V = [Math.cos(ang), Math.sin(ang)];
  let lo = Infinity, hi = -Infinity;
  for (const p of P) { const v = n[0] * p[0] + n[1] * p[1]; lo = Math.min(lo, v); hi = Math.max(hi, v); }
  return { lo, hi, n };
}
/** Dışbükey çokgeni, istenen alanlara göre özyinelemeli böler (kesim uzun eksene dik, hafif açılı). */
export function subdivide(P: V[], areas: number[], r: () => number): V[][] {
  if (areas.length <= 1) return [P];
  let best = 0, bestLen = -1;
  for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 12; const e = extent(P, a); if (e.hi - e.lo > bestLen) { bestLen = e.hi - e.lo; best = a; } }
  const ang = best + (r() - 0.5) * 0.35;
  const k = Math.max(1, Math.min(areas.length - 1, Math.round(areas.length / 2 + (r() - 0.5))));
  const total = areas.reduce((a, b) => a + b, 0);
  const want = (areas.slice(0, k).reduce((a, b) => a + b, 0) / total) * polyArea(P);
  const { lo, hi, n } = extent(P, ang);
  let a = lo, b = hi;
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (polyArea(clipHalf(P, n, m)) < want) a = m; else b = m; }
  const c = (a + b) / 2;
  const left = clipHalf(P, n, c), right = clipHalf(P, [-n[0], -n[1]], -c);
  return [...subdivide(left, areas.slice(0, k), r), ...subdivide(right, areas.slice(k), r)];
}
/** Düzensiz dışbükey blok: köşeleri oynatılmış, bazen bir köşesi kesik dikdörtgen. */
export function blockShape(w: number, h: number, r: () => number): V[] {
  const j = () => (r() - 0.5) * 0.12;
  const P: V[] = [[-w / 2 * (1 + j()), -h / 2 * (1 + j())], [w / 2 * (1 + j()), -h / 2 * (1 + j())], [w / 2 * (1 + j()), h / 2 * (1 + j())], [-w / 2 * (1 + j()), h / 2 * (1 + j())]];
  if (r() < 0.45) { // bir köşeyi pahla (beşgen)
    const i = Math.floor(r() * 4), a = P[i], b = P[(i + 1) % 4], z = P[(i + 3) % 4], t = between(r, 0.15, 0.3);
    const p1: V = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], p2: V = [a[0] + (z[0] - a[0]) * t, a[1] + (z[1] - a[1]) * t];
    P.splice(i, 1, p2, p1);
  }
  return P;
}
const rot = (p: V, a: number, o: V): V => [o[0] + p[0] * Math.cos(a) - p[1] * Math.sin(a), o[1] + p[0] * Math.sin(a) + p[1] * Math.cos(a)];
/** Parsel kenarını yol payı için içeri çeker (görsel). */
export function inset(P: V[], m: number): V[] {
  const c = centroid(P), s = Math.max(0.6, 1 - m / Math.sqrt(Math.max(1, polyArea(P))));
  return P.map((p) => [c[0] + (p[0] - c[0]) * s, c[1] + (p[1] - c[1]) * s] as V);
}
/** Ölçek: alanı f katına indirir (imar uygulamasında DOP kesintisi). */
export function scaleArea(P: V[], f: number): V[] {
  const c = centroid(P), s = Math.sqrt(f);
  return P.map((p) => [c[0] + (p[0] - c[0]) * s, c[1] + (p[1] - c[1]) * s] as V);
}
const M_LAT = 111_320;
export function toLatLon(P: V[], lat: number, lon: number): [number, number][] {
  const mLon = M_LAT * Math.cos((lat * Math.PI) / 180);
  return P.map(([x, y]) => [Math.round((lat + y / M_LAT) * 1e6) / 1e6, Math.round((lon + x / mLon) * 1e6) / 1e6]);
}
export function fromLatLon(G: [number, number][]): { P: V[]; lat: number; lon: number } {
  const lat = G.reduce((a, g) => a + g[0], 0) / G.length, lon = G.reduce((a, g) => a + g[1], 0) / G.length;
  const mLon = M_LAT * Math.cos((lat * Math.PI) / 180);
  return { P: G.map(([la, lo]) => [(lo - lon) * mLon, (la - lat) * M_LAT] as V), lat, lon };
}
/** Parselin cephe × derinlik eşdeğeri (blok eksenine göre; alanı korur). */
function frontDepth(P: V[], ang: number) {
  const a = extent(P, ang), b = extent(P, ang + Math.PI / 2);
  let w = a.hi - a.lo, d = b.hi - b.lo;
  const k = Math.sqrt(polyArea(P) / Math.max(1, w * d));
  w *= k; d *= k;
  return { frontage: Math.round(Math.min(w, d) * 10) / 10, depth: Math.round(Math.max(w, d) * 10) / 10 };
}

// ---------------- mahalle / köy parselleri ----------------
export interface MahalleInput {
  id: string; kind: 'm' | 'k'; pop: number; lat: number; lon: number; plate: number;
  cityId: string; districtId: string; dist: DistrictDef; urban: number; now: number;
}
export interface LandParcel {
  id: string; cityId: string; districtId: string; mahalleId: string; no: string;
  areaM2: number; frontageM: number; depthM: number; corner: boolean; slope: number; view: number;
  zoning: string; kaks: number; taks: number; maxFloors: number; groundRisk: number;
  askingPrice: number; reservePrice: number; transit: string; status: 'listed' | 'restricted' | 'state';
  ownerType: 'ozel' | 'hazine'; orchard: string | null; treeCount: number; treesPlantedAt: number | null;
  soilClass: number; irrigated: boolean; valueFactor: number; geom: [number, number][];
  /** gerçek harita verisine göre parselin bina kaplı oranı (0–1); sokağa uyumlu üretimde dolar */ builtPct?: number;
}
const URBAN_TRANSIT = ['Ana caddeye 120 m', 'Otobüs durağına 150 m', 'Okula 300 m', 'Çarşıya 450 m', 'Parka 200 m', 'Sağlık ocağına 400 m', 'Camiye 150 m', 'Pazar yerine 350 m'];
const RURAL_TRANSIT = ['Köy yoluna cepheli', 'Asfalt yola 150 m', 'Stabilize yola cepheli', 'Sulama kanalına 80 m', 'Köy merkezine 400 m', 'Dere kenarı', 'Tarla yoluna cepheli', 'Pınara 200 m'];
const round100 = (v: number) => Math.max(10000, Math.round(v / 10000) * 10000);

/** Mahalle değer katsayısı: nüfus ve ilçenin kentselliğine göre. */
export const mahalleVf = (pop: number, urban: number) => clamp(0.45 + 0.4 * urban + 0.3 * clamp(Math.log10(pop + 50) / 4.6, 0, 1), 0.5, 1.15);
/** Mahalle (şehir) veya köy için deterministik parsel üretimi (v2: yoğun; şehir mahallesi 4–16 ada, köyde ~20 ev arsası + 11 tarla/bahçe kümesi).
 *  Küme, en yakın komşu mahalleye taşmayacak şekilde (nn/2) ölçeklenir. */
export function generateMahalleParcels(m: MahalleInput & { nn?: number }): LandParcel[] {
  const r = rng(`mahalle:${m.id}:v2`);
  const reg = regionOf(m.plate);
  const theta = between(r, -0.6, 0.6);
  const popF = clamp(Math.log10(m.pop + 50) / 4.6, 0, 1);
  const vf = mahalleVf(m.pop, m.urban);
  const soilRoll = () => clamp(Math.round(4.3 - 2.4 * reg.fertility + (r() - 0.5) * 2.6), 1, 6);
  type Piece = { P: V[]; ang: number; t: 'home' | 'village' | 'agri' | 'hazine' | 'park'; corner?: boolean };
  const pieces: Piece[] = [];
  const at = (cx: number, cy: number, ang: number, w: number, h: number) => blockShape(w, h, r).map((p) => rot(p, ang, rot([cx, cy], theta, [0, 0])));
  const split = (B: V[], k: number, lo = 0.6, hi = 1.5) => subdivide(B, Array.from({ length: k }, () => between(r, lo, hi)), r);

  if (m.kind === 'm') {
    const outskirts = m.urban < 0.55 || m.pop < 2500;
    const n = clamp(Math.round(4 + popF * 12), 4, 16);
    const cols = Math.ceil(Math.sqrt(n * 1.3)), rows = Math.ceil(n / cols);
    const W = between(r, 70, 95), H = between(r, 50, 70), road = 12;
    let parkDone = r() > 0.7;
    let bi = 0;
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      if (bi++ >= n) break;
      const cx = (col - (cols - 1) / 2) * (W + road), cy = (row - (rows - 1) / 2) * (H + road);
      const edge = row === 0 || col === 0 || row === rows - 1 || col === cols - 1;
      const B = at(cx, cy, theta, W, H);
      if (outskirts && edge && r() < 0.45) { split(B, 2 + Math.floor(r() * 3)).forEach((P) => pieces.push({ P, ang: theta, t: 'agri' })); continue; }
      const avg = 480 * (1.3 - 0.45 * m.urban);
      const parts = split(B, clamp(Math.round(polyArea(B) / avg), 5, 14));
      parts.forEach((P, i) => {
        if (!parkDone && i === 0) { parkDone = true; pieces.push({ P, ang: theta, t: 'park' }); return; }
        pieces.push({ P, ang: theta, t: 'home', corner: i === 0 || i === parts.length - 1 });
      });
    }
  } else {
    // köy / kırsal mahalle: 2×2 köy evi adası, iç çemberde 4, dış çemberde 7 tarla-bahçe kümesi
    for (const [cx, cy] of [[-31, -26], [31, -26], [-31, 26], [31, 26]] as V[]) {
      const B = at(cx, cy, theta, between(r, 50, 58), between(r, 40, 46));
      split(B, 4 + Math.floor(r() * 3), 0.7, 1.4).forEach((P, i) => pieces.push({ P, ang: theta, t: 'village', corner: i === 0 }));
    }
    const ring = (count: number, dist: number, off: number, hazineAt: number) => {
      for (let b = 0; b < count; b++) {
        const w = between(r, 130, 210), h = between(r, 110, 170);
        const a = off + (b * 2 * Math.PI) / count + between(r, -0.15, 0.15);
        const ang = theta + between(r, -0.5, 0.5);
        const B = blockShape(w, h, r).map((p) => rot(p, ang, [Math.cos(a) * dist, Math.sin(a) * dist]));
        split(B, 4 + Math.floor(r() * 6), 0.5, 1.7).forEach((P, i) => pieces.push({ P, ang, t: b === hazineAt && i === 0 ? 'hazine' : 'agri' }));
      }
    };
    ring(4, 205, Math.PI / 4, 1);
    ring(7, 465, 0, 4);
  }
  // komşu mahalleye taşmasın: en yakın komşunun yarı mesafesine sığdır
  let ext = 1;
  for (const q of pieces) for (const p of q.P) ext = Math.max(ext, Math.hypot(p[0], p[1]));
  const lim = Math.max(120, ((m.nn ?? 5000) / 2) * 0.94);
  if (ext > lim) { const f = lim / ext; for (const q of pieces) q.P = q.P.map((p) => [p[0] * f, p[1] * f] as V); }

  const out: LandParcel[] = [];
  let n = 0;
  const add = (Pm: V[], ang: number, o: Omit<LandParcel, 'id' | 'cityId' | 'districtId' | 'mahalleId' | 'no' | 'areaM2' | 'frontageM' | 'depthM' | 'geom' | 'corner' | 'view' | 'reservePrice'> & { corner?: boolean }) => {
    n++;
    const area = Math.round(polyArea(Pm));
    const fd = frontDepth(Pm, ang);
    out.push({
      ...o, id: `${m.id}-${String(n).padStart(3, '0')}`, cityId: m.cityId, districtId: m.districtId, mahalleId: m.id,
      no: `Ada ${100 + Math.floor(r() * 900)} / Parsel ${1 + Math.floor(r() * 60)}`, areaM2: area, frontageM: fd.frontage, depthM: fd.depth,
      corner: !!o.corner, view: Math.round(between(r, 0.97, 1.05) * 100) / 100, reservePrice: round100(o.askingPrice * between(r, 0.88, 0.96)),
      geom: toLatLon(inset(Pm, area > 4000 ? 2.5 : 1.4), m.lat, m.lon),
    });
  };
  const d = m.dist;
  for (const q of pieces) {
    if (out.length >= LAND.maxParcelsPerMahalle) break;
    const area = polyArea(q.P);
    if (q.t === 'park') { add(q.P, q.ang, { zoning: 'park', kaks: 0, taks: 0, maxFloors: 0, groundRisk: 1, askingPrice: round100(area * d.landM2), transit: 'Mahalle parkı', status: 'restricted', ownerType: 'hazine', orchard: null, treeCount: 0, treesPlantedAt: null, soilClass: 3, irrigated: false, valueFactor: vf, slope: 0 }); continue; }
    if (q.t === 'home' || q.t === 'village') {
      const village = q.t === 'village';
      const slope = Math.round(between(r, 0, village ? 10 : 6));
      const z = d.zoning === 'sanayi' ? 'konut' : d.zoning;
      const price = area * d.landM2 * (village ? 0.22 : 1) * vf * (q.corner ? 1.06 : 1) * between(r, 0.9, 1.1) * (slope > 10 ? 0.93 : 1);
      add(q.P, q.ang, {
        zoning: village ? 'konut' : z, kaks: village ? 0.4 : d.kaks, taks: village ? 0.25 : d.taks, maxFloors: village ? 2 : d.maxFloors, groundRisk: d.groundRisk,
        askingPrice: round100(price), transit: (village ? RURAL_TRANSIT : URBAN_TRANSIT)[Math.floor(r() * 8)], status: (r(), 'listed'), ownerType: 'ozel',
        orchard: null, treeCount: 0, treesPlantedAt: null, soilClass: 3, irrigated: false, valueFactor: vf, slope, corner: q.corner,
      });
      continue;
    }
    // tarım: mera / hazine tarlası / bahçe / tarla
    const roll = q.t === 'hazine' ? 0.1 : r();
    const irrigated = r() < 0.38;
    const soil = soilRoll();
    const slope = Math.round(between(r, 0, 14));
    if (roll < 0.07) {
      add(q.P, q.ang, { zoning: 'mera', kaks: 0, taks: 0, maxFloors: 0, groundRisk: 1, askingPrice: round100(area * TL(20)), transit: 'Köy merasına bitişik', status: 'state', ownerType: 'hazine', orchard: null, treeCount: 0, treesPlantedAt: null, soilClass: Math.max(soil, 5), irrigated: false, valueFactor: 0, slope });
    } else if (roll < 0.25) {
      add(q.P, q.ang, { zoning: 'tarim', kaks: 0, taks: 0, maxFloors: 0, groundRisk: 1, askingPrice: round100(area * agriValuePerM2(m.plate, irrigated, soil)), transit: RURAL_TRANSIT[Math.floor(r() * RURAL_TRANSIT.length)], status: 'state', ownerType: 'hazine', orchard: null, treeCount: 0, treesPlantedAt: null, soilClass: soil, irrigated, valueFactor: vf, slope });
    } else {
      const bahce = roll < 0.52 && reg.orchards.length > 0;
      const o = bahce ? ORCHARD[reg.orchards[Math.floor(r() * reg.orchards.length)]] : null;
      const spec = d.landM2 * (m.kind === 'm' ? 0.2 : 0.035) * vf;
      const perM2 = o ? orchardValuePerM2(o, soil) + agriValuePerM2(m.plate, irrigated, soil) : Math.max(agriValuePerM2(m.plate, irrigated, soil), spec);
      const ageSeasons = o ? Math.floor(between(r, 1, 22)) : 0;
      add(q.P, q.ang, {
        zoning: 'tarim', kaks: 0, taks: 0, maxFloors: 0, groundRisk: 1, askingPrice: round100(area * perM2 * between(r, 0.9, 1.12)),
        transit: RURAL_TRANSIT[Math.floor(r() * RURAL_TRANSIT.length)], status: (r(), 'listed'), ownerType: 'ozel',
        orchard: o?.id ?? null, treeCount: o ? Math.max(1, Math.round((o.perDa * area) / 1000 * between(r, 0.8, 1.05))) : 0,
        treesPlantedAt: o ? m.now - ageSeasons * LAND.seasonMs : null, soilClass: soil, irrigated, valueFactor: vf, slope,
      });
    }
  }
  return out;
}

/** Eski (hazır) semt parsellerini kare yerine gerçekçi şekle çevirir: alanları korunur. */
export function legacyDistrictGeoms(anchor: [number, number], seed: string, parcels: { id: string; area: number }[]) {
  const r = rng(`legacy:${seed}`);
  const theta = between(r, -0.5, 0.5);
  const half = Math.ceil(parcels.length / 2);
  const groups = [parcels.slice(0, half), parcels.slice(half)].filter((g) => g.length);
  const out: Record<string, { geom: [number, number][]; frontage: number; depth: number }> = {};
  let x0 = 0;
  const widths = groups.map((g) => Math.sqrt(g.reduce((a, p) => a + p.area, 0) * 1.6));
  const totalW = widths.reduce((a, b) => a + b, 0) + 16 * (groups.length - 1);
  groups.forEach((g, gi) => {
    const total = g.reduce((a, p) => a + p.area, 0);
    const w = widths[gi], h = total / w;
    const cx = -totalW / 2 + x0 + w / 2; x0 += w + 16;
    let B = blockShape(w, h, r);
    B = scaleArea(B, total / polyArea(B)).map((p) => rot(p, theta, rot([cx, 0], theta, [0, 0])));
    const parts = subdivide(B, g.map((p) => p.area), r);
    parts.forEach((P, i) => {
      const fd = frontDepth(P, theta);
      out[g[i].id] = { geom: toLatLon(inset(P, 1.6), anchor[0], anchor[1]), frontage: fd.frontage, depth: fd.depth };
    });
  });
  return out;
}

/** İstemci için arazi niteliği etiketi. */
export function landLabel(p: { zoning: string; orchard: string | null; owner_type?: string; ownerType?: string; tree_count?: number }) {
  const hazine = (p.owner_type ?? p.ownerType) === 'hazine';
  if (p.zoning === 'mera') return '🐑 Mera (hazine)';
  if (p.zoning === 'park') return '🌳 Park (kamu)';
  if (p.zoning === 'orman') return '🌲 Orman (devlet ormanı)';
  if (p.zoning === 'kamu') return '🏛 Kamu alanı';
  if (p.zoning === 'tarim') {
    if (p.orchard) return `${ORCHARD[p.orchard]?.emoji ?? '🌳'} ${ORCHARD[p.orchard]?.name ?? 'Bahçe'}`;
    return hazine ? '🏛 Hazine tarlası' : '🌾 Tarla (imarsız)';
  }
  if (p.zoning === 'sanayi') return '🏭 Sanayi imarlı';
  if (p.zoning === 'karma') return '🏙 Karma imarlı arsa';
  return '🏠 Konut imarlı arsa';
}

// ---------------- dünya ızgarası: haritanın her yerinde parsel ----------------
/**
 * Dünya 0,005° (≈550 m) hücrelere bölünür. Bir hücre ilk açıldığında parselleri deterministik üretilir.
 * Her parselin TÜM köşeleri ve çevresindeki güvenlik noktaları `ok(lat, lon)` sınamasından geçmelidir:
 * sunucu bu sınamayı gerçek kara/ülke sınırı ve göl verisiyle yapar. Böylece parsel denize, göle ya da komşu ülkeye taşmaz.
 */
export const WORLD_CELL = { size: 0.005, version: 1, maxParcels: 150, bufferM: 250 } as const;
export function worldCellOf(lat: number, lon: number) {
  const S = WORLD_CELL.size;
  const i = Math.floor((lat + 90) / S + 1e-9), j = Math.floor((((lon + 180) % 360) + 360) % 360 / S + 1e-9);
  return { id: `wg-${i}-${j}`, i, j, lat0: Math.round((i * S - 90) * 1e6) / 1e6, lon0: Math.round((j * S - 180) * 1e6) / 1e6 };
}
export function worldCellFromId(id: string) {
  const m = /^wg-(\d{1,5})-(\d{1,5})$/.exec(id);
  if (!m) return null;
  const S = WORLD_CELL.size, i = Number(m[1]), j = Number(m[2]);
  if (i >= 180 / S || j >= 360 / S) return null;
  return { id, i, j, lat0: Math.round((i * S - 90) * 1e6) / 1e6, lon0: Math.round((j * S - 180) * 1e6) / 1e6 };
}
/** Türkiye dışı için iklim kuşağına göre tarım benzeri (bölge verimi ve ürün listesi için Türkiye'deki eş bölgenin plakası). */
export function climatePlate(lat: number) {
  const a = Math.abs(lat);
  return a < 23 ? 1 : a < 35 ? 7 : a < 42 ? 35 : a < 50 ? 16 : a < 58 ? 14 : 25;
}
export interface CellInput {
  id: string; lat0: number; lon0: number; u: 0 | 1 | 2 | 3 | 4; dist: DistrictDef; cityId: string; districtId: string;
  plate: number; /** tarım değerlerini ülke fiyat düzeyine taşır (Türkiye = 1) */ priceK: number; placeNote: string; now: number;
  ok: (lat: number, lon: number) => boolean;
}
export function generateCellParcels(m: CellInput): LandParcel[] {
  const S = WORLD_CELL.size, latc = m.lat0 + S / 2, lonc = m.lon0 + S / 2;
  const mLon = M_LAT * Math.cos((latc * Math.PI) / 180);
  const W = S * mLon, H = S * M_LAT;
  const r = rng(`hucre:${m.id}:v${WORLD_CELL.version}`);
  const reg = regionOf(m.plate);
  const theta = between(r, -0.22, 0.22);
  const fit = 0.9 / (Math.abs(Math.cos(theta)) + Math.abs(Math.sin(theta))); // döndürülmüş ve kenarları oynatılmış ızgara hücreden taşmasın
  const urban = m.u >= 2;
  const n = urban ? 4 : 3, road = urban ? 14 : m.u === 1 ? 9 : 6;
  const bw = (W * fit) / n - road, bh = (H * fit) / n - road;
  if (bw < 18 || bh < 18) return [];
  const d = m.dist;
  const soilRoll = () => clamp(Math.round(4.3 - 2.4 * reg.fertility + (r() - 0.5) * 2.6), 1, 6);
  const split = (B: V[], k: number) => subdivide(B, Array.from({ length: k }, () => between(r, 0.6, 1.5)), r);
  const buf = WORLD_CELL.bufferM;
  const out: LandParcel[] = [];
  let seq = 0;
  type Base = Pick<LandParcel, 'zoning' | 'kaks' | 'taks' | 'maxFloors' | 'groundRisk' | 'askingPrice' | 'transit' | 'status' | 'ownerType' | 'orchard' | 'treeCount' | 'treesPlantedAt' | 'soilClass' | 'irrigated' | 'slope'> & { corner?: boolean };
  const add = (P: V[], o: Base) => {
    seq++;
    if (out.length >= WORLD_CELL.maxParcels) return;
    const area = Math.round(polyArea(P));
    if (area < 120) return;
    const geom = toLatLon(inset(P, area > 4000 ? 2.5 : 1.4), latc, lonc);
    const c = centroid(P);
    // sınır sınaması: köşeler + merkez çevresinde güvenlik noktaları (kıyı ve sınır şeridine parsel konmaz)
    const probes: [number, number][] = [...geom, ...toLatLon([[c[0] + buf, c[1]], [c[0] - buf, c[1]], [c[0], c[1] + buf], [c[0], c[1] - buf]], latc, lonc)];
    if (!probes.every(([la, lo]) => m.ok(la, lo))) return;
    const fd = frontDepth(P, theta);
    out.push({
      ...o, id: `${m.id}-${String(seq).padStart(3, '0')}`, cityId: m.cityId, districtId: m.districtId, mahalleId: m.id,
      no: `Ada ${100 + Math.floor(r() * 900)} / Parsel ${1 + Math.floor(r() * 60)}`, areaM2: area, frontageM: fd.frontage, depthM: fd.depth,
      corner: !!o.corner, view: Math.round(between(r, 0.97, 1.05) * 100) / 100, reservePrice: round100(o.askingPrice * between(r, 0.88, 0.96)), valueFactor: 1, geom,
    });
  };
  const agri = (P: V[]) => {
    const area = polyArea(P), roll = r(), irrigated = r() < 0.38, soil = soilRoll(), slope = Math.round(between(r, 0, 14));
    const base = agriValuePerM2(m.plate, irrigated, soil) * m.priceK;
    const tr = `${m.placeNote} · ${RURAL_TRANSIT[Math.floor(r() * RURAL_TRANSIT.length)]}`;
    const none = { kaks: 0, taks: 0, maxFloors: 0, groundRisk: 1, orchard: null, treeCount: 0, treesPlantedAt: null, soilClass: soil, irrigated, slope };
    if (roll < 0.06) return add(P, { ...none, zoning: 'mera', askingPrice: round100(area * TL(20) * m.priceK), transit: 'Köy merasına bitişik', status: 'state', ownerType: 'hazine', irrigated: false });
    if (roll < 0.2) return add(P, { ...none, zoning: 'tarim', askingPrice: round100(area * base), transit: tr, status: 'state', ownerType: 'hazine' });
    const o = roll < 0.45 && reg.orchards.length > 0 ? ORCHARD[reg.orchards[Math.floor(r() * reg.orchards.length)]] : null;
    const perM2 = o ? orchardValuePerM2(o, soil) * m.priceK + base : Math.max(base, d.landM2 * 0.03);
    const age = o ? Math.floor(between(r, 1, 22)) : 0;
    add(P, {
      ...none, zoning: 'tarim', askingPrice: round100(area * perM2 * between(r, 0.9, 1.12)), transit: tr, status: (r(), 'listed'), ownerType: 'ozel',
      orchard: o?.id ?? null, treeCount: o ? Math.max(1, Math.round((o.perDa * area) / 1000 * between(r, 0.8, 1.05))) : 0, treesPlantedAt: o ? m.now - age * LAND.seasonMs : null,
    });
  };
  const home = (P: V[], village: boolean, corner: boolean) => {
    const area = polyArea(P), slope = Math.round(between(r, 0, village ? 10 : 6));
    const price = area * d.landM2 * (corner ? 1.06 : 1) * between(r, 0.88, 1.15);
    add(P, {
      zoning: village ? 'konut' : d.zoning, kaks: village ? Math.min(0.5, d.kaks) : d.kaks, taks: village ? 0.25 : d.taks, maxFloors: village ? 2 : d.maxFloors, groundRisk: d.groundRisk,
      askingPrice: round100(price), transit: `${m.placeNote} · ${(village ? RURAL_TRANSIT : URBAN_TRANSIT)[Math.floor(r() * 8)]}`, status: (r(), 'listed'), ownerType: 'ozel',
      orchard: null, treeCount: 0, treesPlantedAt: null, soilClass: 3, irrigated: false, slope, corner,
    });
  };
  let park = !urban || r() > 0.75;
  for (let iy = 0; iy < n; iy++) for (let ix = 0; ix < n; ix++) {
    const cx = (ix - (n - 1) / 2) * (bw + road), cy = (iy - (n - 1) / 2) * (bh + road);
    const B = blockShape(bw, bh, r).map((p) => rot(p, theta, rot([cx, cy], theta, [0, 0])));
    const area = polyArea(B), roll = r();
    if (!urban) {
      if (m.u === 1 && roll < 0.35) { const parts = split(B, clamp(Math.round(area / 2600), 4, 10)); parts.forEach((P, i) => (r() < 0.75 ? home(P, true, i === 0) : agri(P))); continue; }
      if (m.u === 0 && roll < 0.05) { const parts = split(B, 4); parts.forEach((P, i) => (i < 2 ? home(P, true, false) : agri(P))); continue; }
      split(B, 3 + Math.floor(r() * 4)).forEach(agri);
      continue;
    }
    const emptyShare = m.u === 2 ? 0.2 : m.u === 3 ? 0.05 : 0;
    if (roll < emptyShare) { split(B, 2 + Math.floor(r() * 3)).forEach(agri); continue; }
    const avg = m.u === 4 ? 1500 : m.u === 3 ? 1150 : 1000;
    const parts = split(B, clamp(Math.round(area / avg), 4, 10));
    parts.forEach((P, i) => {
      if (!park && i === 0) {
        park = true;
        return add(P, { zoning: 'park', kaks: 0, taks: 0, maxFloors: 0, groundRisk: 1, askingPrice: round100(polyArea(P) * d.landM2), transit: 'Mahalle parkı', status: 'restricted', ownerType: 'hazine', orchard: null, treeCount: 0, treesPlantedAt: null, soilClass: 3, irrigated: false, slope: 0 });
      }
      home(P, false, i === 0 || i === parts.length - 1);
    });
  }
  return out;
}

// ---------------- sokağa uyumlu parseller: gerçek yol, su, bina ve arazi kullanımı verisinden ----------------
/**
 * Harita verisi (yollar, sular, binalar, arazi kullanımı) verildiğinde parseller gerçek yapı adalarına oturur:
 * hiçbir parsel yolun ya da suyun üstüne binmez. Üzerinde bina olan parseller "yapılı" işaretlenir ve satışa çıkmaz;
 * park, orman, okul, mezarlık gibi alanlar kamu parseli olur. Boş arsalar ve tarlalar satın alınabilir.
 * `version`, generated_mahalle.version alanına yazılır (eski üreteçlerin sürümlerinden büyük olmalıdır).
 */
export const STREET = { version: 10, builtMin: 0.08, settledBuilt: 0.03, cellMax: 180, mahalleMax: 260 } as const;
export const PUBLIC_ZONE: Record<string, { zoning: 'park' | 'orman' | 'kamu'; label: string; avg: number }> = {
  park: { zoning: 'park', label: 'Park / yeşil alan', avg: 15_000 },
  orman: { zoning: 'orman', label: 'Orman vasıflı alan (devlet ormanı)', avg: 40_000 },
  mezarlik: { zoning: 'kamu', label: 'Mezarlık', avg: 20_000 },
  askeri: { zoning: 'kamu', label: 'Askerî alan', avg: 40_000 },
  okul: { zoning: 'kamu', label: 'Okul / kampüs alanı', avg: 20_000 },
  hastane: { zoning: 'kamu', label: 'Hastane alanı', avg: 20_000 },
  spor: { zoning: 'kamu', label: 'Spor alanı', avg: 15_000 },
  demiryolu: { zoning: 'kamu', label: 'Demiryolu sahası', avg: 20_000 },
  havalimani: { zoning: 'kamu', label: 'Havalimanı sahası', avg: 60_000 },
  sulak: { zoning: 'kamu', label: 'Sulak alan (korunur)', avg: 40_000 },
  meydan: { zoning: 'kamu', label: 'Meydan / yaya alanı', avg: 10_000 },
};
const SETTLED_ZONE = new Set(['konut', 'ticari', 'sanayi']);
export interface StreetInput {
  id: string; /** bölge merkezi */ lat: number; lon: number; /** bölge boyutu (m) */ W: number; H: number; /** verilirse daire biçimli bölge */ radius?: number;
  u: 0 | 1 | 2 | 3 | 4; village: boolean; /** köy evi arsası fiyat katsayısı */ villageK: number; /** değer katsayısı (parsele de yazılır) */ vf: number;
  /** imarsız arazinin beklenti değeri: ilçe arsa m² fiyatının oranı */ agriSpec: number;
  dist: DistrictDef; cityId: string; districtId: string; plate: number; priceK: number; placeNote: string; now: number; max: number;
  ok?: (lat: number, lon: number) => boolean;
  /** yerinde kalması gereken (sahipli/işlem görmüş ya da hazır bölge) parseller: en yakın uygun adaya yeniden oturtulur */
  keep?: { id: string; area: number; lat: number; lon: number; park?: boolean }[];
  /** yalnız `keep` parsellerini oturt, yeni parsel üretme */ onlyKeep?: boolean; /** tüm adalar için sabit hedef alan */ avg?: number;
}
export interface StreetResult {
  parcels: LandParcel[];
  refit: Record<string, { geom: [number, number][]; frontage: number; depth: number; built: number }>;
  stats: { blocks: number; pieces: number; built: number; listed: number; kamu: number; refit: number };
}
/** En küçük alanlı sınır kutusuna göre cephe × derinlik (alanı korur). */
function boxFrontDepth(P: V[]) {
  let best = Infinity, w = 1, d = 1;
  for (let k = 0; k < 12; k++) { const a = extent(P, (k * Math.PI) / 24), b = extent(P, (k * Math.PI) / 24 + Math.PI / 2); const ww = a.hi - a.lo, dd = b.hi - b.lo; if (ww * dd < best) { best = ww * dd; w = ww; d = dd; } }
  const k = Math.sqrt(polyArea(P) / Math.max(1, w * d));
  return { frontage: Math.round(Math.min(w, d) * k * 10) / 10, depth: Math.round(Math.max(w, d) * k * 10) / 10 };
}
export function generateStreetParcels(m: StreetInput, f: StreetFeatures): StreetResult {
  const r = rng(`sokak:${m.id}:v${STREET.version}`);
  const mLon = M_LAT * Math.cos((m.lat * Math.PI) / 180);
  const reg = regionOf(m.plate), d = m.dist;
  const homeAvg = m.village || m.u <= 1 ? 850 : m.u === 2 ? 650 : m.u === 3 ? 750 : 900;
  const agriAvg = m.u >= 3 ? 3000 : m.u === 2 ? 4500 : m.u === 1 ? 8000 : 15_000;
  const settled = (b: BlockInfo) => (b.zone != null && SETTLED_ZONE.has(b.zone)) || b.built >= STREET.settledBuilt;
  const pieces = blockParcels({
    W: m.W, H: m.H, f, r, max: m.max, radius: m.radius,
    allow: m.ok ? (x, y) => m.ok!(m.lat + y / M_LAT, m.lon + x / mLon) : undefined,
    avgFor: (b) => m.avg ?? (b.zone && PUBLIC_ZONE[b.zone] ? PUBLIC_ZONE[b.zone].avg : settled(b) ? (b.zone === 'sanayi' ? 3500 : homeAvg) : agriAvg),
  });
  const stats = { blocks: new Set(pieces.map((q) => q.block.i)).size, pieces: pieces.length, built: 0, listed: 0, kamu: 0, refit: 0 };

  // 1) yerinde kalacak parseller: eski konumuna en yakın, alanı yeten, boş (binasız) adaya oturur
  const used = new Set<number>();
  const refit: StreetResult['refit'] = {};
  for (const k of [...(m.keep ?? [])].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const kx = (k.lon - m.lon) * mLon, ky = (k.lat - m.lat) * M_LAT;
    let best = -1, bc = Infinity;
    for (let pass = k.park ? -1 : 0; pass < 3 && best < 0; pass++) pieces.forEach((q, i) => {
      if (used.has(i)) return;
      const pub = q.zone != null && !!PUBLIC_ZONE[q.zone];
      if (pass === -1 ? q.zone !== 'park' : pub) return;
      if (pass === 0 && (q.built >= STREET.builtMin || q.area < k.area * 0.97)) return;
      if (pass === 1 && q.built >= STREET.builtMin) return;
      const c = Math.hypot(q.cx - kx, q.cy - ky) + 250 * Math.abs(Math.log(q.area / k.area)) + (pass === 2 ? q.built * 2000 : 0);
      if (c < bc) { bc = c; best = i; }
    });
    if (best < 0) continue;
    used.add(best);
    const q = pieces[best];
    let P = q.P as V[];
    const pa = polyArea(P);
    if (pa > k.area * 1.03) P = scaleArea(P, k.area / pa);
    const fd = boxFrontDepth(P);
    refit[k.id] = { geom: toLatLon(inset(P, 1.2), m.lat, m.lon), frontage: fd.frontage, depth: fd.depth, built: Math.round(q.built * 100) / 100 };
    stats.refit++;
  }
  if (m.onlyKeep) return { parcels: [], refit, stats };

  // 2) kalan adalar: yeni parseller
  const out: LandParcel[] = [];
  const adaBase = 100 + Math.floor(r() * 600), perBlock = new Map<number, number>();
  const note = (t: string) => (m.placeNote ? `${m.placeNote} · ${t}` : t);
  const soilRoll = () => clamp(Math.round(4.3 - 2.4 * reg.fertility + (r() - 0.5) * 2.6), 1, 6);
  type Base = Pick<LandParcel, 'zoning' | 'kaks' | 'taks' | 'maxFloors' | 'groundRisk' | 'askingPrice' | 'transit' | 'status' | 'ownerType' | 'orchard' | 'treeCount' | 'treesPlantedAt' | 'soilClass' | 'irrigated' | 'slope'> & { corner?: boolean; valueFactor?: number };
  let seq = 0;
  const add = (q: BlockParcel, o: Base) => {
    seq++;
    const P = q.P as V[], area = Math.round(q.area), fd = boxFrontDepth(P);
    const pn = (perBlock.get(q.block.i) ?? 0) + 1; perBlock.set(q.block.i, pn);
    out.push({
      ...o, id: `${m.id}-s${String(seq).padStart(3, '0')}`, cityId: m.cityId, districtId: m.districtId, mahalleId: m.id,
      no: `Ada ${adaBase + q.block.i} / Parsel ${pn}`, areaM2: area, frontageM: fd.frontage, depthM: fd.depth, corner: !!o.corner,
      view: Math.round(between(r, 0.97, 1.05) * 100) / 100, reservePrice: round100(o.askingPrice * between(r, 0.88, 0.96)), valueFactor: o.valueFactor ?? m.vf,
      geom: toLatLon(inset(P, area > 4000 ? 2 : 1.1), m.lat, m.lon), builtPct: Math.round(q.built * 100) / 100,
    });
    if (o.status === 'listed') stats.listed++;
  };
  pieces.forEach((q, i) => {
    if (used.has(i)) return;
    const area = q.area, road = q.roadM > 0;
    const front = road ? `Yola cephe ≈ ${Math.min(q.roadM, 400)} m` : 'Yola cephesi yok (iç parsel)';
    const pub = q.zone ? PUBLIC_ZONE[q.zone] : null;
    if (pub) {
      stats.kamu++;
      return add(q, { zoning: pub.zoning, kaks: 0, taks: 0, maxFloors: 0, groundRisk: 1, askingPrice: round100(area * (pub.zoning === 'orman' ? TL(15) * m.priceK : d.landM2 * 0.5)), transit: pub.label, status: 'restricted', ownerType: 'hazine', orchard: null, treeCount: 0, treesPlantedAt: null, soilClass: 3, irrigated: false, slope: 0, valueFactor: 0 });
    }
    const built = q.built >= STREET.builtMin;
    if (built || settled(q.block) || (q.zone != null && SETTLED_ZONE.has(q.zone))) {
      const zk = q.zone && SETTLED_ZONE.has(q.zone) ? q.zone : q.block.zone;
      const zoning = zk === 'sanayi' ? 'sanayi' : zk === 'ticari' ? 'karma' : m.village ? 'konut' : d.zoning === 'sanayi' ? 'konut' : d.zoning;
      const slope = Math.round(between(r, 0, m.village ? 10 : 6));
      const price = area * d.landM2 * (m.village ? m.villageK : 1) * m.vf * (q.corner ? 1.06 : 1) * (road ? 1 : 0.88) * between(r, 0.9, 1.12)
        * (zoning === 'sanayi' ? 0.55 : zoning === 'karma' && d.zoning !== 'karma' ? 1.1 : 1) * (built ? 1 + q.built : 1);
      r(); // eski "satılık mı" zarı: rastgele akış aynı kalsın
      if (built) stats.built++;
      return add(q, {
        zoning, kaks: m.village && zoning === 'konut' ? Math.min(0.5, d.kaks) : d.kaks, taks: m.village && zoning === 'konut' ? 0.25 : d.taks, maxFloors: m.village && zoning === 'konut' ? 2 : d.maxFloors, groundRisk: d.groundRisk,
        askingPrice: round100(price), transit: note(built ? `Üzerinde eski yapı var (%${Math.round(q.built * 100)} yapılı); fiyata tahliye ve yıkım dâhil · ${front}` : front), status: 'listed', ownerType: 'ozel',
        orchard: null, treeCount: 0, treesPlantedAt: null, soilClass: 3, irrigated: false, slope, corner: q.corner,
      });
    }
    // imarsız arazi: mera / hazine tarlası / bahçe / tarla
    const roll = r(), irrigated = r() < 0.38, soil = soilRoll(), slope = Math.round(between(r, 0, 14));
    const base = agriValuePerM2(m.plate, irrigated, soil) * m.priceK;
    const none = { kaks: 0, taks: 0, maxFloors: 0, groundRisk: 1, orchard: null, treeCount: 0, treesPlantedAt: null, soilClass: soil, irrigated, slope };
    if (roll < 0.06) return add(q, { ...none, zoning: 'mera', askingPrice: round100(area * TL(20) * m.priceK), transit: note('Mera'), status: 'state', ownerType: 'hazine', irrigated: false, soilClass: Math.max(soil, 5), valueFactor: 0 });
    if (roll < 0.2) return add(q, { ...none, zoning: 'tarim', askingPrice: round100(area * base), transit: note(front), status: 'state', ownerType: 'hazine' });
    const o = roll < 0.45 && reg.orchards.length > 0 ? ORCHARD[reg.orchards[Math.floor(r() * reg.orchards.length)]] : null;
    const perM2 = o ? orchardValuePerM2(o, soil) * m.priceK + base : Math.max(base, d.landM2 * m.agriSpec * m.vf);
    const age = o ? Math.floor(between(r, 1, 22)) : 0;
    add(q, {
      ...none, zoning: 'tarim', askingPrice: round100(area * perM2 * between(r, 0.9, 1.12)), transit: note(front), status: (r(), 'listed'), ownerType: 'ozel',
      orchard: o?.id ?? null, treeCount: o ? Math.max(1, Math.round((o.perDa * area) / 1000 * between(r, 0.8, 1.05))) : 0, treesPlantedAt: o ? m.now - age * LAND.seasonMs : null,
    });
  });
  return { parcels: out, refit, stats };
}
