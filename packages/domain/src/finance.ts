/**
 * Finans: bankalar (kurgusal adlar), kredi puanı (0–1900, 1150 altına kredi yok), vadeli taksitli krediler ve altın.
 * Oyun dengesi içindir; gerçek banka, faiz veya yatırım tavsiyesi değildir. Tutarlar TL minor (kuruş).
 */
import { clamp, hashString, seedHash } from './rng';

const TL = (v: number) => Math.round(v * 100);

export const CREDIT = { min: 0, max: 1900, floor: 1150, start: 1350, inquiry: -5, dailyPenaltyFloor: 900 } as const;

export interface BankDef {
  id: string; name: string; short: string; color: string; motto: string; kind: string;
  minScore: number; baseRate: number; spread: number; maxAmount: number; terms: number[]; feePct: number; earlyPct: number;
  specialty?: 'tarim' | 'sanayi' | 'ihale' | 'insaat'; note: string;
}
// Adlar kurgusaldır; gerçek bankalarla ilgisi yoktur.
export const BANKS: BankDef[] = [
  { id: 'anadolu-yildizi', name: 'Anadolu Yıldızı Bankası', short: 'AYB', color: '#e0a526', motto: 'Her şirkete bir yıldız', kind: 'Mevduat bankası', minScore: 1150, baseRate: 0.42, spread: 0.18, maxAmount: TL(25_000_000), terms: [30, 90, 180], feePct: 0.01, earlyPct: 0.015, note: 'Kredi puanı düşük şirketlere de kapısı açık; faizi yüksek.' },
  { id: 'karadeniz-esnaf', name: 'Karadeniz Esnaf Bankası', short: 'KEB', color: '#1f7a8c', motto: 'Esnafın hızlı eli', kind: 'Esnaf bankası', minScore: 1150, baseRate: 0.48, spread: 0.2, maxAmount: TL(8_000_000), terms: [15, 30, 60], feePct: 0.005, earlyPct: 0, note: 'Kısa vadeli küçük nakit kredisi; erken kapamada ceza yok.' },
  { id: 'toros-tarim', name: 'Toros Tarım Kredi Bankası', short: 'TTK', color: '#4f9d3a', motto: 'Toprağa güç, üreticiye güven', kind: 'Tarım bankası', minScore: 1200, baseRate: 0.26, spread: 0.12, maxAmount: TL(40_000_000), terms: [90, 180, 365], feePct: 0.008, earlyPct: 0.01, specialty: 'tarim', note: 'Tarım arazisi olan şirkete düşük faiz; yoksa +6 puan.' },
  { id: 'ege-mavi', name: 'Ege Mavi Katılım Bankası', short: 'EMK', color: '#2f80ed', motto: 'Ortaklıkla büyüyen kazanç', kind: 'Katılım bankası (kâr payı)', minScore: 1250, baseRate: 0.38, spread: 0.12, maxAmount: TL(60_000_000), terms: [60, 120, 240], feePct: 0.005, earlyPct: 0, note: 'Faiz yerine kâr payı; erken ödemede ceza yok.' },
  { id: 'mezopotamya-ticaret', name: 'Mezopotamya Ticaret Bankası', short: 'MTB', color: '#b5562a', motto: 'Üretenin bankası', kind: 'Ticari banka', minScore: 1250, baseRate: 0.33, spread: 0.14, maxAmount: TL(80_000_000), terms: [90, 180, 365], feePct: 0.012, earlyPct: 0.015, specialty: 'sanayi', note: 'Tesisi olan sanayiciye uygun; tesisi yoksa +5 puan.' },
  { id: 'bogazici-kalkinma', name: 'Boğaziçi Kalkınma Bankası', short: 'BKB', color: '#7b4fd6', motto: 'Şehirleri birlikte inşa ediyoruz', kind: 'Kalkınma bankası', minScore: 1300, baseRate: 0.34, spread: 0.14, maxAmount: TL(150_000_000), terms: [90, 180, 365], feePct: 0.015, earlyPct: 0.02, specialty: 'insaat', note: 'Proje kredisi: en az bir teslim gerekir.' },
  { id: 'marmara-dijital', name: 'Marmara Dijital Bank', short: 'MDB', color: '#00a3a3', motto: 'Şube yok, kuyruk yok', kind: 'Dijital banka', minScore: 1350, baseRate: 0.36, spread: 0.15, maxAmount: TL(30_000_000), terms: [30, 60, 90], feePct: 0, earlyPct: 0, note: 'Dosya masrafı ve erken kapama cezası yok.' },
  { id: 'lale-ihracat', name: 'Lale Kalkınma ve İhracat Bankası', short: 'LKİ', color: '#d6336c', motto: 'Türk müteahhidinin dünyadaki gücü', kind: 'Eximbank tipi', minScore: 1400, baseRate: 0.29, spread: 0.1, maxAmount: TL(200_000_000), terms: [120, 240, 365], feePct: 0.01, earlyPct: 0.01, specialty: 'ihale', note: 'Kamu ihalesi kazanmış şirketlere özel.' },
  { id: 'kapadokya-yatirim', name: 'Kapadokya Yatırım Bankası', short: 'KYB', color: '#c0392b', motto: 'Büyük işlerin finansörü', kind: 'Yatırım bankası', minScore: 1500, baseRate: 0.3, spread: 0.1, maxAmount: TL(400_000_000), terms: [180, 365, 720], feePct: 0.02, earlyPct: 0.02, note: 'Büyük tutar, uzun vade; puanı iyi şirketlere.' },
  { id: 'hisar-ozel', name: 'Hisar Özel Bankacılık', short: 'HÖB', color: '#222f3e', motto: 'Seçkinler için', kind: 'Özel bankacılık', minScore: 1700, baseRate: 0.24, spread: 0.06, maxAmount: TL(1_000_000_000), terms: [365, 720], feePct: 0.025, earlyPct: 0.01, note: 'En düşük faiz ve en yüksek limit; yalnız 1700+ puana.' },
];
export const BANK = Object.fromEntries(BANKS.map((b) => [b.id, b])) as Record<string, BankDef>;

export function scoreBand(score: number) {
  if (score < CREDIT.floor) return { id: 'red', name: 'Riskli', color: '#e5484d', note: '1150 altında hiçbir banka kredi vermez' };
  if (score < 1400) return { id: 'orta', name: 'Orta', color: '#f5a524', note: 'Yalnız bazı bankalar, yüksek faizle' };
  if (score < 1650) return { id: 'iyi', name: 'İyi', color: '#46a758', note: 'Çoğu banka çalışır' };
  if (score < 1850) return { id: 'cok-iyi', name: 'Çok iyi', color: '#30a46c', note: 'Düşük faiz, yüksek limit' };
  return { id: 'mukemmel', name: 'Mükemmel', color: '#3e63dd', note: 'Tüm bankalar, en iyi koşullar' };
}

/** Puan olayları (oyun kuralı): puan bu olaylarla artar/azalır. */
export const SCORE_RULES = {
  installmentOk: 1, installmentMissed: -25, loanClosed: 30, defaulted: -150, inquiry: -5,
  payableDay: -3, highDebtDay: -2, lowDebtDay: 1, delivered: 10, tenderDone: 15,
} as const;
export const SCORE_TEXT: Record<string, string> = {
  installmentOk: 'Taksit zamanında ödendi', installmentMissed: 'Taksit ödenemedi (gecikme)', loanClosed: 'Kredi tamamen kapandı', defaulted: 'Vade sonunda borç kapanmadı (temerrüt)',
  inquiry: 'Yeni kredi başvurusu (sorgu)', payableDay: 'Ödenmemiş hakediş/maaş/ofis borcu', highDebtDay: 'Borç/varlık oranı yüksek (%70+)', lowDebtDay: 'Borç/varlık oranı düşük (%30 altı)',
  delivered: 'Bina teslimi', tenderDone: 'Kamu ihalesi tamamlandı', start: 'Başlangıç puanı',
};
export const clampScore = (s: number) => clamp(Math.round(s), CREDIT.min, CREDIT.max);

/** Banka teklifi: puana göre faiz ve limit. ctx: şirketin uzmanlık durumları. */
export function bankQuote(b: BankDef, o: { score: number; netWorth: number; creditMult: number; hasAgri: boolean; hasFacility: boolean; tendersWon: number; delivered: number; outstandingThisBank: number }) {
  const reasons: string[] = [];
  if (o.score < CREDIT.floor) reasons.push(`Kredi puanı ${o.score}: 1150 altına hiçbir banka kredi vermez`);
  else if (o.score < b.minScore) reasons.push(`Bu banka en az ${b.minScore} puan istiyor`);
  if (b.specialty === 'ihale' && o.tendersWon < 1) reasons.push('En az bir kamu ihalesi kazanmış olmalısın');
  if (b.specialty === 'insaat' && o.delivered < 1) reasons.push('En az bir bina teslim etmiş olmalısın');
  let rate = b.baseRate + b.spread * clamp((CREDIT.max - o.score) / 750, 0, 1);
  if (b.specialty === 'tarim' && !o.hasAgri) rate += 0.06;
  if (b.specialty === 'sanayi' && !o.hasFacility) rate += 0.05;
  const sf = clamp((o.score - CREDIT.floor) / 750, 0, 1);
  const byWorth = Math.max(0, o.netWorth) * 0.7 * o.creditMult * (0.35 + 0.9 * sf);
  const limit = Math.max(0, Math.floor(Math.min(b.maxAmount, byWorth) / 100_000) * 100_000);
  const available = Math.max(0, limit - o.outstandingThisBank);
  return { ok: reasons.length === 0 && available > 0, reasons: available <= 0 && !reasons.length ? ['Bu bankadaki limitin dolu'] : reasons, rate: Math.round(rate * 10000) / 10000, limit, available };
}
/** Eşit anaparalı taksit planı: her oyun günü anapara/vade + kalan anaparaya faiz. */
export function loanPlan(amount: number, rate: number, termDays: number, feePct: number) {
  const fee = Math.round(amount * feePct);
  let out = amount, interest = 0;
  const daily = amount / termDays;
  for (let d = 0; d < termDays; d++) { interest += (out * rate) / 365; out -= daily; }
  return { fee, dailyPrincipal: Math.ceil(amount / termDays), totalInterest: Math.round(interest), totalCost: Math.round(interest) + fee, firstDay: Math.ceil(amount / termDays) + Math.round((amount * rate) / 365) };
}

// ---------------- altın ----------------
export const GOLD = { baseGram: TL(6_000), spread: 0.012, trendPerDay: 0.00045 } as const;
const legacyNoise = (k: number) => (hashString(`altin:${k}`) / 4294967296) * 2 - 1;
/**
 * Gizli anahtarlı, periyodik olmayan değer gürültüsü (ölçek saat cinsinden). Geleceği yalnız sunucu sırrını bilen hesaplayabilir;
 * geçmiş fiyatları izlemek gelecek hakkında trend dışında bilgi vermez.
 */
function valueNoise(tag: string, hours: number, scaleH: number) {
  const u = hours / scaleH, i = Math.floor(u), f = u - i, s = f * f * (3 - 2 * f);
  const n = (j: number) => (seedHash(`altin:${tag}:${j}`) / 4294967296) * 2 - 1;
  return n(i) * (1 - s) + n(i + 1) * s;
}
/** Bu andan önceki fiyatlar eski formülle kalır (geçmiş değişmez); sonrası gizli anahtarlı gürültüyle üretilir. */
export const GOLD_SECRET_FROM_MS = Date.UTC(2026, 11, 3, 0, 0);
/** Gram altın orta fiyatı (minor): zamanın deterministik fonksiyonu (oyun günü = gerçek saat). */
export function goldMid(ms: number, epoch: number) {
  const d = (ms - epoch) / 3_600_000;
  let wave: number;
  if (ms < GOLD_SECRET_FROM_MS) {
    const k = Math.floor(d * 4), f = d * 4 - k; // 15 dakikalık kovalar, aralarında yumuşak geçiş
    const n = legacyNoise(k) * (1 - f) + legacyNoise(k + 1) * f;
    wave = 0.045 * Math.sin((2 * Math.PI * d) / 23.3) + 0.025 * Math.sin((2 * Math.PI * d) / 7.1 + 1) + 0.012 * Math.sin((2 * Math.PI * d) / 1.9 + 2) + 0.007 * n;
  } else {
    wave = 0.045 * valueNoise('gun', d, 24) + 0.025 * valueNoise('ogle', d, 6) + 0.012 * valueNoise('saat', d, 1.5) + 0.005 * valueNoise('ceyrek', d, 0.25);
  }
  return Math.round(GOLD.baseGram * (1 + GOLD.trendPerDay * d) * (1 + wave));
}
export const goldBuy = (mid: number) => Math.round(mid * (1 + GOLD.spread / 2));
export const goldSell = (mid: number) => Math.round(mid * (1 - GOLD.spread / 2));
