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
/** Şirket + gün için 3 farklı görev. */
export function dailyMissions(companyId: string, day: string): MissionDef[] {
  const r = rng(`missions:${companyId}:${day}`);
  const out: MissionDef[] = [];
  const pool = [...POOL];
  while (out.length < 3 && pool.length) { const m = pick(r, pool); out.push(m); pool.splice(pool.indexOf(m), 1); }
  return out;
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
