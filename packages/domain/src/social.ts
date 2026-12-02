/**
 * A7: Görevler, günlük giriş ödülü, başarımlar ve lig sezonları. Saf ve deterministik.
 * Ödüller oyun içi paradır; gerçek para veya çekilebilir değer değildir.
 */
import { pick, rng } from './rng';

const TL = (v: number) => Math.round(v * 100);
export const SOCIAL = { maxMessage: 500, chatPerMinute: 8, dmPerMinute: 20, maxFriends: 200 };

/** Gün anahtarı: Türkiye saatine (UTC+3) göre takvim günü. */
export const realDayKey = (ms: number) => new Date(ms + 3 * 3_600_000).toISOString().slice(0, 10);

/** Günlük giriş ödülü: 7 günlük döngü, seri bozulursa başa döner. */
export const LOGIN_REWARDS = [TL(50_000), TL(75_000), TL(100_000), TL(150_000), TL(200_000), TL(300_000), TL(500_000)];
export const loginReward = (streak: number) => LOGIN_REWARDS[(Math.max(1, streak) - 1) % LOGIN_REWARDS.length];

/** Görev: defterdeki kaynak (source) kaydı sayısıyla ölçülür; sunucu sayar, istemci beyan etmez. */
export interface MissionDef { id: string; title: string; sources: string[]; target: number; reward: number }
const POOL: MissionDef[] = [
  { id: 'sat-daire', title: 'Daire sat', sources: ['sale'], target: 2, reward: TL(250_000) },
  { id: 'sat-daire-5', title: 'Günde 5 daire sat', sources: ['sale'], target: 5, reward: TL(700_000) },
  { id: 'arsa-al', title: 'Arsa satın al', sources: ['parcel-buy', 'market-buy'], target: 1, reward: TL(200_000) },
  { id: 'ruhsat', title: 'Ruhsat başvurusu yap', sources: ['permit'], target: 1, reward: TL(150_000) },
  { id: 'hakedis', title: '5 iş kalemi tamamla (hakediş öde)', sources: ['hakedis'], target: 5, reward: TL(200_000) },
  { id: 'urun-sat', title: 'Dünya pazarında ürün sat', sources: ['goods-sale'], target: 3, reward: TL(200_000) },
  { id: 'girdi-al', title: 'Pazardan girdi al', sources: ['goods-buy', 'goods-autobuy'], target: 2, reward: TL(100_000) },
  { id: 'tesis-kur', title: 'Yeni tesis kur', sources: ['facility-build'], target: 1, reward: TL(300_000) },
  { id: 'tesis-yukselt', title: 'Bir tesisi yükselt', sources: ['facility-upgrade'], target: 1, reward: TL(250_000) },
  { id: 'arge', title: 'Ar-Ge yap', sources: ['research'], target: 1, reward: TL(300_000) },
  { id: 'ihale-teklif', title: 'Bir kamu ihalesine teklif ver', sources: ['bond'], target: 1, reward: TL(200_000) },
  { id: 'kira', title: 'Kira geliri tahsil et', sources: ['rent'], target: 3, reward: TL(150_000) },
  { id: 'eleman', title: 'Ekibine eleman al', sources: ['salary'], target: 3, reward: TL(100_000) },
];
export const MISSION_POOL = POOL;

// ---- dönemsel görevler: günlük, haftalık, aylık, sezonluk ----
export type MissionPeriod = 'gun' | 'hafta' | 'ay' | 'sezon';
export const MISSION_PERIODS: Record<MissionPeriod, { name: string; icon: string; count: number; /** hedef çarpanı */ scale: number; /** ödül çarpanı (birim başına) */ pay: number; /** hepsini bitirme sandığı */ bonus: number }> = {
  gun: { name: 'Günlük', icon: '☀️', count: 12, scale: 1, pay: 1, bonus: TL(750_000) },
  hafta: { name: 'Haftalık', icon: '📅', count: 8, scale: 6, pay: 0.8, bonus: TL(5_000_000) },
  ay: { name: 'Aylık', icon: '🗓', count: 8, scale: 22, pay: 0.7, bonus: TL(25_000_000) },
  sezon: { name: 'Sezonluk', icon: '🏆', count: 8, scale: 60, pay: 0.6, bonus: TL(100_000_000) },
};
/** [kimlik, başlık kalıbı ({n} = hedef), defter kaynakları, günlük taban hedef, birim ödül TL, yalnız uzun dönem mi] */
type Act = [string, string, string[], number, number, boolean?];
const ACTIONS: Act[] = [
  ['sat-daire', '{n} daire sat', ['sale'], 2, 125_000],
  ['arsa-al', '{n} arsa satın al', ['parcel-buy', 'market-buy', 'mezat-alis'], 1, 200_000],
  ['ruhsat', '{n} ruhsat başvurusu yap', ['permit'], 1, 150_000],
  ['hakedis', '{n} iş kalemi tamamla (hakediş öde)', ['hakedis'], 5, 40_000],
  ['teslim', '{n} bina teslim et', ['complete'], 1, 600_000],
  ['urun-sat', 'Dünya pazarında {n} satış yap', ['goods-sale'], 3, 70_000],
  ['girdi-al', 'Pazardan {n} kez girdi al', ['goods-buy', 'goods-autobuy'], 2, 50_000],
  ['tesis-kur', '{n} yeni tesis kur', ['facility-build'], 1, 300_000],
  ['tesis-yukselt', '{n} tesis yükseltmesi yap', ['facility-upgrade'], 1, 250_000],
  ['arge', '{n} Ar-Ge çalışması yap', ['research'], 1, 300_000],
  ['ihale-teklif', '{n} kamu ihalesine teklif ver', ['bond'], 1, 200_000],
  ['ihale-hakedis', 'İhale işlerinden {n} hakediş al', ['contract-revenue'], 2, 150_000],
  ['kira', '{n} kira tahsilatı yap', ['rent'], 3, 50_000],
  ['eleman', '{n} maaş günü öde (ekibini çalıştır)', ['salary'], 3, 35_000],
  ['ekim', '{n} tarla ek', ['land-plant'], 1, 150_000],
  ['hasat', '{n} hasat yap', ['land-harvest'], 1, 200_000],
  ['fidan', '{n} bahçe kur (fidan dik)', ['land-fidan'], 1, 200_000],
  ['basvuru', '{n} arazi başvurusu yap (imar, söküm, kiralama)', ['land-fee'], 1, 150_000],
  ['devlet-arazisi', 'Devlet arazisinden {n} sezon kira ya da gelir işle', ['land-rent', 'land-use'], 2, 100_000],
  ['mezat-teklif', 'Mezatta {n} teklif ver', ['mezat-teklif'], 2, 100_000],
  ['mezat-satis', 'Mezatta {n} satış yap', ['mezat-satis'], 1, 250_000],
  ['arac-al', '{n} araç satın al', ['vehicle-buy'], 1, 200_000],
  ['arac-onar', '{n} araç onar', ['vehicle-repair'], 1, 120_000],
  ['arac-kira', 'Araç kiralamadan {n} gelir al', ['vehicle-rent'], 2, 80_000],
  ['mama', 'Sokak hayvanlarını {n} kez besle', ['stray-food'], 2, 80_000],
  ['tedavi', '{n} sokak hayvanı tedavi et', ['stray-treat'], 1, 120_000],
  ['istasyon', '{n} mama istasyonu kur', ['stray-station'], 1, 200_000],
  ['altin', '{n} altın işlemi yap (al ya da sat)', ['gold-buy', 'gold-sell'], 1, 100_000],
  ['kredi', '{n} kredi taksidi ya da ödemesi yap', ['loan-repay', 'loan-installment'], 1, 100_000],
  ['pazar-sat', 'Arsa pazarında {n} satış yap', ['market-sell'], 1, 250_000],
  ['defter', 'Görev defterinden {n} ödül al', ['quest'], 3, 60_000],
  ['sube', '{n} yeni ülkede şube aç', ['branch-open'], 0.05, 20_000_000, true],
];
export const MISSION_ACTIONS = ACTIONS.map(([id, title, sources]) => ({ id, title, sources }));
const pad = (n: number) => String(n).padStart(2, '0');
const SEASON_NAMES = ['Kış', 'İlkbahar', 'Yaz', 'Sonbahar'];
/** Dönemin zaman penceresi (Türkiye saati, UTC+3). Hafta pazartesi başlar; sezonlar aralık–şubat, mart–mayıs, haziran–ağustos, eylül–kasım. */
export function missionWindow(period: MissionPeriod, nowMs: number): { key: string; start: number; end: number; label: string } {
  const H3 = 3 * 3_600_000, d = new Date(nowMs + H3), y = d.getUTCFullYear(), mo = d.getUTCMonth(), day = d.getUTCDate();
  const at = (yy: number, mm: number, dd: number) => Date.UTC(yy, mm, dd) - H3;
  if (period === 'gun') return { key: realDayKey(nowMs), start: at(y, mo, day), end: at(y, mo, day + 1), label: `${pad(day)}.${pad(mo + 1)}.${y}` };
  if (period === 'hafta') {
    const back = (d.getUTCDay() + 6) % 7, s = at(y, mo, day - back), sd = new Date(s + H3);
    return { key: `hafta:${sd.toISOString().slice(0, 10)}`, start: s, end: s + 7 * 86_400_000, label: `${pad(sd.getUTCDate())}.${pad(sd.getUTCMonth() + 1)} haftası` };
  }
  if (period === 'ay') return { key: `ay:${y}-${pad(mo + 1)}`, start: at(y, mo, 1), end: at(y, mo + 1, 1), label: `${['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'][mo]} ${y}` };
  const q = Math.floor(((mo + 1) % 12) / 3), sm = [11, 2, 5, 8][q], sy = q === 0 && mo < 11 ? y - 1 : y;
  return { key: `sezon:${sy}-${q + 1}`, start: at(sy, sm, 1), end: at(sy, sm + 3, 1), label: `${SEASON_NAMES[q]} sezonu ${q === 0 ? `${sy}–${sy + 1}` : sy}` };
}
/** Şirket + dönem için görev listesi (deterministik; her şirkete farklı karışım). */
export function missionsFor(companyId: string, period: MissionPeriod, key: string): MissionDef[] {
  const P = MISSION_PERIODS[period], r = rng(`missions:${companyId}:${period}:${key}`);
  const pool = ACTIONS.filter((a) => !a[5] || period === 'ay' || period === 'sezon');
  const out: MissionDef[] = [];
  while (out.length < P.count && pool.length) {
    const a = pick(r, pool); pool.splice(pool.indexOf(a), 1);
    const target = Math.max(1, Math.round(a[3] * P.scale * (0.8 + r() * 0.6)));
    out.push({ id: a[0], title: a[1].replace('{n}', target.toLocaleString('tr-TR')), sources: a[2], target, reward: Math.max(TL(50_000), Math.round((a[4] * target * P.pay) / 10_000) * TL(10_000)) });
  }
  return out;
}
/** Günlük görevler (geriye dönük ad): şirket + gün için 12 farklı görev. */
export function dailyMissions(companyId: string, day: string): MissionDef[] {
  return missionsFor(companyId, 'gun', day);
}

/** Başarımlar: tek seferlik rozet + ödül. Koşul sunucudaki sayımlarla değerlendirilir. */
export interface AchievementDef { id: string; title: string; desc: string; metric: string; target: number; reward: number; icon: string }
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'ilk-arsa', title: 'İlk tapu', desc: 'İlk arsanı satın al', metric: 'parcels', target: 1, reward: TL(100_000), icon: '📜' },
  { id: 'ilk-satis', title: 'İlk anahtar teslimi', desc: 'İlk daireni sat', metric: 'unitsSold', target: 1, reward: TL(200_000), icon: '🔑' },
  { id: 'satis-25', title: 'Satış ustası', desc: '25 daire sat', metric: 'unitsSold', target: 25, reward: TL(1_500_000), icon: '🏅' },
  { id: 'satis-100', title: 'Konut kralı', desc: '100 daire sat', metric: 'unitsSold', target: 100, reward: TL(6_000_000), icon: '👑' },
  { id: 'teslim-1', title: 'İlk bina', desc: 'Bir projeyi tamamla', metric: 'delivered', target: 1, reward: TL(300_000), icon: '🏢' },
  { id: 'teslim-10', title: 'Şehir kurucusu', desc: '10 iş teslim et', metric: 'delivered', target: 10, reward: TL(4_000_000), icon: '🏙' },
  { id: 'tesis-1', title: 'Sanayici', desc: 'İlk tesisini kur', metric: 'facilities', target: 1, reward: TL(200_000), icon: '🏭' },
  { id: 'tesis-10', title: 'Holding', desc: '10 tesis işlet', metric: 'facilities', target: 10, reward: TL(3_000_000), icon: '⚙' },
  { id: 'sektor-5', title: 'Çok sektörlü', desc: '5 farklı sektörde tesis', metric: 'sectors', target: 5, reward: TL(1_500_000), icon: '🧩' },
  { id: 'ulke-2', title: 'Sınır ötesi', desc: 'İkinci ülkede şube aç', metric: 'branches', target: 2, reward: TL(1_000_000), icon: '✈' },
  { id: 'ulke-5', title: 'Bölgesel güç', desc: '5 ülkede şube', metric: 'branches', target: 5, reward: TL(5_000_000), icon: '🌍' },
  { id: 'ulke-15', title: 'Küresel imparatorluk', desc: '15 ülkede şube', metric: 'branches', target: 15, reward: TL(20_000_000), icon: '🌐' },
  { id: 'ihale-1', title: 'Devletle iş', desc: 'İlk ihaleni kazan', metric: 'tendersWon', target: 1, reward: TL(500_000), icon: '⚖' },
  { id: 'ihale-10', title: 'Müteahhit-i azam', desc: '10 ihale kazan', metric: 'tendersWon', target: 10, reward: TL(5_000_000), icon: '🏛' },
  { id: 'ekip-5', title: 'Takım lideri', desc: '5 çalışana ulaş', metric: 'employees', target: 5, reward: TL(500_000), icon: '👥' },
  { id: 'arge-5', title: 'Yenilikçi', desc: '5 Ar-Ge seviyesi topla', metric: 'research', target: 5, reward: TL(1_500_000), icon: '🔬' },
  { id: 'servet-100', title: 'Yüz milyonluk', desc: 'Net varlık 100 Mn ₺', metric: 'netWorthMn', target: 100, reward: TL(2_000_000), icon: '💰' },
  { id: 'servet-1000', title: 'Milyarder', desc: 'Net varlık 1 Mr ₺', metric: 'netWorthMn', target: 1000, reward: TL(10_000_000), icon: '💎' },
  { id: 'itibar-80', title: 'Güvenilir marka', desc: 'İtibar 80', metric: 'reputation', target: 80, reward: TL(2_000_000), icon: '⭐' },
  { id: 'arkadas-3', title: 'Sosyal', desc: '3 arkadaş edin', metric: 'friends', target: 3, reward: TL(150_000), icon: '🤝' },
];

/** Lig: haftalık sezon (gerçek 7 gün). Puan = sezon içindeki net varlık artışı. Lig, sezon başındaki net varlığa göre. */
export const SEASON_MS = 7 * 24 * 3_600_000;
export const SEASON_EPOCH = Date.UTC(2026, 10, 30, 21, 0, 0); // Pazartesi 00:00 TSİ
export const seasonOf = (ms: number) => Math.floor((ms - SEASON_EPOCH) / SEASON_MS);
export const seasonStart = (s: number) => SEASON_EPOCH + s * SEASON_MS;
export const DIVISIONS = [
  { id: 'bronz', name: 'Bronz Lig', minNetWorth: 0, prizes: [TL(3_000_000), TL(2_000_000), TL(1_000_000)] },
  { id: 'gumus', name: 'Gümüş Lig', minNetWorth: TL(60_000_000), prizes: [TL(8_000_000), TL(5_000_000), TL(3_000_000)] },
  { id: 'altin', name: 'Altın Lig', minNetWorth: TL(250_000_000), prizes: [TL(25_000_000), TL(15_000_000), TL(8_000_000)] },
  { id: 'elmas', name: 'Elmas Lig', minNetWorth: TL(1_000_000_000), prizes: [TL(80_000_000), TL(50_000_000), TL(25_000_000)] },
];
export const divisionFor = (netWorth: number) => [...DIVISIONS].reverse().find((d) => netWorth >= d.minNetWorth)!;
/** Katılım ödülü: sezonda büyüyen herkese. */
export const PARTICIPATION_PRIZE = TL(250_000);
