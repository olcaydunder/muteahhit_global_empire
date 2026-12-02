/**
 * KURGUSAL oyun dengesi verileri. Gerçek piyasa, mevzuat veya mühendislik verisi DEĞİLDİR.
 * Tüm para değerleri ilgili ülkenin para biriminde MINOR birimdedir (kuruş/cent).
 */
import { WORLD_COUNTRY_ROWS } from './worldcountries';
import type { MoneyMinor } from './money';

import { PROVINCES, type Province } from './provinces';

export const BALANCE_VERSION = '2026.12-a1';

/** 1 gerçek saat = 1 oyun günü. Dünya sürümüyle sabittir; oyuncu değiştiremez. */
export const TIME = {
  realMsPerGameDay: 3_600_000,
  worldEpochUtc: Date.UTC(2026, 11, 1, 0, 0, 0), // oyun takvimi 1 Ocak 2027'de başlar
  gameStartDate: Date.UTC(2027, 0, 1),
};

export const SALES = {
  arrivalMs: 10_000, // her 10 gerçek saniyede bir müşteri fırsatı (değiştirilemez kural)
  maxWaiting: 5, // proje başına bekleyen müşteri üst sınırı
  leadLifetimeMs: 10 * 60_000, // bekleyen müşteri ömrü
  negotiationTimeoutMs: 180_000,
  maxActivePerPlayer: 3,
  maxRounds: 3,
};

export interface Country {
  code: string; name: string; flag: string; region: string; currency: string; fx: number; // fx: 1 yerel birim kaç TL (yalnız gösterim)
  lat: number; lon: number; priceIndex: number; buildIndex: number; taxRate: number; loanRateAnnual: number;
  tier: 0 | 1 | 2 | 3; openRequirement: { deliveredProjects: number; reputation: number; fee: MoneyMinor };
  city: string; districts: [string, string, string, string];
  /** true: elle dengelenmiş 30 çekirdek ülke (hazır semtler, tam ihale hacmi). false: dünya verisinden türetilen ülke/bölge. */
  core: boolean;
}
const REQ = {
  0: { deliveredProjects: 0, reputation: 0, fee: 0 },
  1: { deliveredProjects: 1, reputation: 50, fee: 5_000_000_00 },
  2: { deliveredProjects: 2, reputation: 60, fee: 25_000_000_00 },
  3: { deliveredProjects: 3, reputation: 70, fee: 60_000_000_00 },
} as const;
// [kod, ad, bayrak, bölge, para, kur(TL), enlem, boylam, fiyat endeksi, yapım endeksi, vergi, kredi faizi, kademe, şehir, 4 semt adı]
type CRow = [string, string, string, string, string, number, number, number, number, number, number, number, 0 | 1 | 2 | 3, string, [string, string, string, string]];
const COUNTRY_ROWS: CRow[] = [
  ['TR', 'Türkiye', '🇹🇷', 'Avrupa-Asya', 'TRY', 1, 41.0, 29.0, 1, 1, 0.2, 0.36, 0, 'İstanbul', ['', '', '', '']],
  ['AZ', 'Azerbaycan', '🇦🇿', 'Kafkasya', 'AZN', 20.6, 40.4, 49.9, 0.8, 0.85, 0.2, 0.18, 1, 'Bakü', ['Sahilboyu', 'Yeni Şehir', 'Eski Kale', 'Sanayi Ovası']],
  ['GE', 'Gürcistan', '🇬🇪', 'Kafkasya', 'GEL', 13, 41.7, 44.8, 0.75, 0.8, 0.15, 0.14, 1, 'Tiflis', ['Nehir Kıyısı', 'Yeni Vadi', 'Tarihi Çarşı', 'Lojistik Bölgesi']],
  ['BG', 'Bulgaristan', '🇧🇬', 'Avrupa', 'BGN', 19.4, 42.7, 23.3, 0.9, 0.95, 0.1, 0.07, 1, 'Sofya', ['Merkez Bulvar', 'Dağ Eteği', 'Yeşil Banliyö', 'Sanayi Zonu']],
  ['RO', 'Romanya', '🇷🇴', 'Avrupa', 'RON', 7.6, 44.4, 26.1, 1.1, 1.05, 0.16, 0.07, 1, 'Bükreş', ['Merkez Meydan', 'Göl Kenarı', 'Yeni Konut', 'Sanayi Parkı']],
  ['GR', 'Yunanistan', '🇬🇷', 'Avrupa', 'EUR', 38, 37.98, 23.7, 1.4, 1.2, 0.22, 0.05, 1, 'Atina', ['Tarihi Merkez', 'Kıyı Şeridi', 'Kuzey Banliyö', 'Liman Sanayi']],
  ['KZ', 'Kazakistan', '🇰🇿', 'Orta Asya', 'KZT', 0.07, 43.24, 76.9, 0.85, 0.85, 0.2, 0.16, 1, 'Almatı', ['Merkez', 'Dağ Yamacı', 'Yeni Mahalle', 'Sanayi Bölgesi']],
  ['UZ', 'Özbekistan', '🇺🇿', 'Orta Asya', 'UZS', 0.0028, 41.3, 69.24, 0.7, 0.75, 0.15, 0.2, 1, 'Taşkent', ['Merkez', 'Kanal Boyu', 'Yeni Şehir', 'Sanayi Bölgesi']],
  ['EG', 'Mısır', '🇪🇬', 'Afrika', 'EGP', 0.7, 30.04, 31.24, 0.65, 0.7, 0.22, 0.26, 1, 'Kahire', ['Nil Kıyısı', 'Yeni Başkent', 'Tarihi Kahire', 'Sanayi Şehri']],
  ['MA', 'Fas', '🇲🇦', 'Afrika', 'MAD', 3.5, 33.57, -7.59, 0.75, 0.75, 0.2, 0.06, 1, 'Kazablanka', ['Merkez', 'Okyanus Kıyısı', 'Yeni Konut', 'Liman Sanayi']],
  ['DE', 'Almanya', '🇩🇪', 'Avrupa', 'EUR', 38, 52.52, 13.4, 3.1, 2.6, 0.3, 0.055, 2, 'Berlin', ['Mittepark', 'Seeufer', 'Neuwald', 'Industriehof']],
  ['NL', 'Hollanda', '🇳🇱', 'Avrupa', 'EUR', 38, 52.37, 4.9, 3.6, 2.8, 0.25, 0.05, 2, 'Amsterdam', ['Kanallar', 'Liman Kıyısı', 'Yeni Polder', 'Lojistik Park']],
  ['AT', 'Avusturya', '🇦🇹', 'Avrupa', 'EUR', 38, 48.2, 16.37, 3.2, 2.7, 0.24, 0.05, 2, 'Viyana', ['İç Şehir', 'Tuna Kıyısı', 'Yeni Banliyö', 'Sanayi Bölgesi']],
  ['PL', 'Polonya', '🇵🇱', 'Avrupa', 'PLN', 9, 52.23, 21.0, 1.6, 1.5, 0.19, 0.08, 2, 'Varşova', ['Merkez', 'Vistül Kıyısı', 'Yeni Konut', 'Sanayi Bölgesi']],
  ['IT', 'İtalya', '🇮🇹', 'Avrupa', 'EUR', 38, 45.46, 9.19, 3.0, 2.5, 0.24, 0.05, 2, 'Milano', ['Duomo', 'Navigli', 'Yeni Porta', 'Sanayi Bölgesi']],
  ['ES', 'İspanya', '🇪🇸', 'Avrupa', 'EUR', 38, 40.42, -3.7, 2.6, 2.2, 0.25, 0.05, 2, 'Madrid', ['Merkez', 'Park Kıyısı', 'Yeni Kuzey', 'Sanayi Güney']],
  ['FR', 'Fransa', '🇫🇷', 'Avrupa', 'EUR', 38, 48.86, 2.35, 4.2, 3.0, 0.25, 0.05, 2, 'Paris', ['Merkez Bulvar', 'Nehir Kıyısı', 'Yeni Banliyö', 'Sanayi Bölgesi']],
  ['AE', 'Birleşik Arap Emirlikleri', '🇦🇪', 'Körfez', 'AED', 9.5, 25.2, 55.27, 3.4, 2.0, 0.09, 0.06, 2, 'Dubai', ['Marina', 'Kumsal Hattı', 'Çöl Vahası', 'Serbest Bölge']],
  ['SA', 'Suudi Arabistan', '🇸🇦', 'Körfez', 'SAR', 9.3, 24.71, 46.68, 2.2, 1.7, 0.2, 0.06, 2, 'Riyad', ['Merkez', 'Vadi', 'Yeni Kuzey', 'Sanayi Şehri']],
  ['QA', 'Katar', '🇶🇦', 'Körfez', 'QAR', 9.6, 25.29, 51.53, 2.8, 1.9, 0.1, 0.06, 2, 'Doha', ['Körfez Kıyısı', 'İnci Adası', 'Yeni Doha', 'Sanayi Bölgesi']],
  ['GB', 'Birleşik Krallık', '🇬🇧', 'Avrupa', 'GBP', 45, 51.5, -0.12, 5.6, 3.6, 0.25, 0.06, 3, 'Londra', ['City', 'Thames Kıyısı', 'Yeni Doğu', 'Sanayi Kıyısı']],
  ['CH', 'İsviçre', '🇨🇭', 'Avrupa', 'CHF', 40, 47.37, 8.54, 6.4, 4.2, 0.2, 0.03, 3, 'Zürih', ['Göl Kıyısı', 'Eski Şehir', 'Yamaç Konutları', 'Sanayi Vadisi']],
  ['US', 'ABD', '🇺🇸', 'Amerika', 'USD', 35, 40.71, -74.0, 6.0, 3.8, 0.21, 0.07, 3, 'New York', ['Midtown', 'Nehir Kıyısı', 'Yeni Banliyö', 'Sanayi Limanı']],
  ['CA', 'Kanada', '🇨🇦', 'Amerika', 'CAD', 25, 43.65, -79.38, 4.0, 3.0, 0.26, 0.06, 3, 'Toronto', ['Merkez', 'Göl Kıyısı', 'Yeni Kuzey', 'Sanayi Batı']],
  ['BR', 'Brezilya', '🇧🇷', 'Amerika', 'BRL', 6.2, -23.55, -46.63, 1.4, 1.3, 0.34, 0.12, 3, 'São Paulo', ['Paulista', 'Park Kıyısı', 'Yeni Güney', 'Sanayi ABC']],
  ['MX', 'Meksika', '🇲🇽', 'Amerika', 'MXN', 1.9, 19.43, -99.13, 1.3, 1.2, 0.3, 0.11, 3, 'Meksiko', ['Merkez', 'Park Çevresi', 'Yeni Güney', 'Sanayi Kuzey']],
  ['CN', 'Çin', '🇨🇳', 'Asya', 'CNY', 4.8, 31.23, 121.47, 3.2, 1.6, 0.25, 0.04, 3, 'Şanghay', ['Bund', 'Nehir Doğusu', 'Yeni Bölge', 'Serbest Ticaret Bölgesi']],
  ['JP', 'Japonya', '🇯🇵', 'Asya', 'JPY', 0.23, 35.68, 139.69, 3.8, 3.0, 0.3, 0.02, 3, 'Tokyo', ['Merkez', 'Körfez Kıyısı', 'Batı Banliyö', 'Sanayi Körfezi']],
  ['KR', 'Güney Kore', '🇰🇷', 'Asya', 'KRW', 0.025, 37.57, 126.98, 3.6, 2.6, 0.24, 0.05, 3, 'Seul', ['Gangnam', 'Nehir Kıyısı', 'Yeni Şehir', 'Sanayi Kompleksi']],
  ['AU', 'Avustralya', '🇦🇺', 'Okyanusya', 'AUD', 23, -33.87, 151.21, 4.4, 3.4, 0.3, 0.06, 3, 'Sidney', ['Liman', 'Plaj Hattı', 'Batı Banliyö', 'Sanayi Bölgesi']],
];
const CORE_COUNTRIES: Country[] = COUNTRY_ROWS.map(([code, name, flag, region, currency, fx, lat, lon, priceIndex, buildIndex, taxRate, loanRateAnnual, tier, city, districts]) => ({
  code, name, flag, region, currency, fx, lat, lon, priceIndex, buildIndex, taxRate, loanRateAnnual, tier, openRequirement: { ...REQ[tier] }, city, districts, core: true,
}));
const flagOf = (code: string) => String.fromCodePoint(...[...code].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
const r1 = (v: number, lo: number, hi: number) => Math.round(Math.min(hi, Math.max(lo, v)) * 10) / 10;
const coreCodes = new Set(CORE_COUNTRIES.map((c) => c.code));
/** Dünyanın geri kalanı: Natural Earth verisinden türetilir (fiyat ve yapım endeksi kişi başı gelire göre). Oyun dengesi değeridir, gerçek piyasa verisi değildir. */
const WORLD_COUNTRIES: Country[] = WORLD_COUNTRY_ROWS.filter((r) => !coreCodes.has(r[0])).map(([code, name, region, lat, lon, gdppc, , city]) => {
  const priceIndex = r1(0.4 + gdppc / 11500, 0.4, 6.5), buildIndex = r1(0.6 + gdppc / 20000, 0.6, 4.2);
  const tier = (priceIndex >= 2.5 ? 3 : 2) as 2 | 3;
  const h = code.charCodeAt(0) * 31 + code.charCodeAt(1);
  return {
    code, name, flag: flagOf(code), region, currency: 'USD', fx: 35, lat, lon, priceIndex, buildIndex,
    taxRate: 0.15 + (h % 4) * 0.05, loanRateAnnual: gdppc > 30000 ? 0.05 : gdppc > 10000 ? 0.08 : 0.12,
    tier, openRequirement: { ...REQ[tier] }, city, districts: ['Merkez', 'Kıyı', 'Yeni Bölge', 'Sanayi'], core: false,
  };
});
export const COUNTRIES: Country[] = [...CORE_COUNTRIES, ...WORLD_COUNTRIES];
export const COUNTRY = Object.fromEntries(COUNTRIES.map((c) => [c.code, c])) as Record<string, Country>;
/** Ülkeye göre şube sınırları ("başlangıç limitleri"): her yeni ülkede sıfırdan başlar, teslim edilen projeyle büyür. */
export function branchLimits(isHome: boolean, localDelivered: number) {
  return isHome
    ? { projects: 3 + localDelivered, facilities: 6 + 2 * localDelivered }
    : { projects: 1 + localDelivered, facilities: 2 + 2 * localDelivered };
}

export type DistrictType = 'merkez' | 'sahil' | 'yeni' | 'sanayi' | 'universite' | 'eski' | 'orman' | 'aks' | 'kirsal';
export interface DistrictDef {
  id: string; cityId: string; name: string; type: DistrictType;
  saleM2: MoneyMinor; landM2: MoneyMinor; buildM2: MoneyMinor; rentYield: number;
  kaks: number; taks: number; maxFloors: number; groundRisk: 1 | 2 | 3; demand: number;
  zoning: 'konut' | 'karma' | 'sanayi';
  blurb: string;
}
export interface CityDef { id: string; countryCode: string; name: string; currency: string; seed: string }

const slug = (v: string) => v.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[^a-z0-9]+/g, '').slice(0, 8);
export const CITIES: CityDef[] = COUNTRIES.map((k) => ({
  id: !k.core ? `wc-${k.code.toLowerCase()}` : k.code === 'TR' ? 'ist' : k.code === 'DE' ? 'ber' : slug(k.city) || k.code.toLowerCase(),
  countryCode: k.code, name: k.core ? k.city : `${k.name} (${k.city})`, currency: k.currency, seed: k.code === 'TR' ? 'istanbul-v1' : `${slug(k.city)}-v1`,
})).concat(PROVINCES.map((p) => ({ id: p.cityId, countryCode: 'TR', name: p.name, currency: 'TRY', seed: `il-${p.plate}-v1` })));
export const cityOfCountry = (code: string) => CITIES.find((c) => c.countryCode === code)!;

const TL = (v: number) => Math.round(v * 100);
export const DISTRICTS: DistrictDef[] = [
  { id: 'ist-merkez', cityId: 'ist', name: 'Merkeztepe', type: 'merkez', saleM2: TL(92000), landM2: TL(38000), buildM2: TL(15500), rentYield: 0.045, kaks: 2.4, taks: 0.45, maxFloors: 8, groundRisk: 2, demand: 0.9, zoning: 'karma', blurb: 'Prestijli merkez, yüksek bütçeli alıcılar, pahalı arsa.' },
  { id: 'ist-sahil', cityId: 'ist', name: 'Sahilkent', type: 'sahil', saleM2: TL(68000), landM2: TL(24000), buildM2: TL(14800), rentYield: 0.05, kaks: 1.6, taks: 0.35, maxFloors: 6, groundRisk: 3, demand: 1.0, zoning: 'konut', blurb: 'Deniz manzarası, zemin riski yüksek, güçlü talep.' },
  { id: 'ist-yeni', cityId: 'ist', name: 'Yenivadi', type: 'yeni', saleM2: TL(35300), landM2: TL(6700), buildM2: TL(13900), rentYield: 0.058, kaks: 1.5, taks: 0.4, maxFloors: 4, groundRisk: 1, demand: 1.1, zoning: 'konut', blurb: 'Yeni gelişen konut bölgesi; ilk proje için uygun.' },
  { id: 'ist-sanayi', cityId: 'ist', name: 'Demirhavza', type: 'sanayi', saleM2: TL(21000), landM2: TL(4200), buildM2: TL(11000), rentYield: 0.07, kaks: 1.0, taks: 0.5, maxFloors: 3, groundRisk: 1, demand: 0.5, zoning: 'sanayi', blurb: 'Sanayi ve lojistik; konut yapılamaz (fabrikalar A5 fazında).' },
  { id: 'ist-uni', cityId: 'ist', name: 'Kampüsyolu', type: 'universite', saleM2: TL(31000), landM2: TL(7200), buildM2: TL(13600), rentYield: 0.072, kaks: 1.8, taks: 0.4, maxFloors: 5, groundRisk: 1, demand: 1.05, zoning: 'konut', blurb: 'Öğrenci ve genç çalışan; 1+1 talebi güçlü, kira getirisi yüksek.' },
  { id: 'ist-eski', cityId: 'ist', name: 'Çarşıiçi', type: 'eski', saleM2: TL(30000), landM2: TL(9000), buildM2: TL(14200), rentYield: 0.06, kaks: 2.0, taks: 0.5, maxFloors: 5, groundRisk: 2, demand: 0.95, zoning: 'karma', blurb: 'Eski yoğun yapılaşma; dönüşüm potansiyeli (kentsel dönüşüm A6).' },
  { id: 'ist-orman', cityId: 'ist', name: 'Ormanyaka', type: 'orman', saleM2: TL(45000), landM2: TL(10500), buildM2: TL(14500), rentYield: 0.04, kaks: 0.8, taks: 0.3, maxFloors: 3, groundRisk: 1, demand: 0.85, zoning: 'konut', blurb: 'Yeşil alan kenarı; düşük yoğunluk, villa ve sıra ev.' },
  { id: 'ist-aks', cityId: 'ist', name: 'Metro Aksı', type: 'aks', saleM2: TL(41000), landM2: TL(9800), buildM2: TL(14000), rentYield: 0.055, kaks: 2.0, taks: 0.4, maxFloors: 6, groundRisk: 2, demand: 1.0, zoning: 'konut', blurb: 'Ulaşım aksı; çalışanlar için erişim avantajı.' },
  ...COUNTRIES.filter((k) => k.core && k.code !== 'TR').flatMap((k) => foreignDistricts(k)),
  ...PROVINCES.flatMap((p) => provinceDistricts(p)),
];

/** Türkiye illeri: yüzölçümüne göre 2–6 semt; fiyatlar il endeksiyle (yapım maliyeti ülke genelinde benzer). */
function provinceDistricts(p: Province): DistrictDef[] {
  const T: [DistrictType, string, number, number, number, number, number, number, number, 1 | 2 | 3, number, 'konut' | 'karma' | 'sanayi', string][] = [
    ['merkez', 'Merkez', 62000, 22000, 14500, 0.05, 2.0, 0.45, 7, 2, 1.0, 'karma', 'İl merkezi; çarşıya ve kamu binalarına yakın.'],
    ['yeni', 'Yenişehir', 36000, 7000, 13800, 0.058, 1.5, 0.4, 5, 1, 1.1, 'konut', 'Yeni gelişen konut alanı; ilk proje için uygun.'],
    ['sanayi', 'Organize Sanayi', 21000, 4000, 11000, 0.07, 1.0, 0.5, 3, 1, 0.5, 'sanayi', 'Organize sanayi bölgesi; fabrikalar için.'],
    [p.coastal ? 'sahil' : 'universite', p.coastal ? 'Sahil' : 'Kampüs', p.coastal ? 54000 : 42000, p.coastal ? 15000 : 9000, 14000, p.coastal ? 0.052 : 0.065, 1.4, 0.38, 5, 2, 1.0, 'konut', p.coastal ? 'Deniz kenarı; manzaralı daireler.' : 'Üniversite çevresi; küçük dairelere talep yüksek.'],
    ['eski', 'Tarihi Çarşı', 40000, 12000, 15000, 0.06, 1.2, 0.5, 4, 2, 0.95, 'karma', 'Eski şehir dokusu; kat sınırı düşük.'],
    ['orman', 'Bağevleri', 46000, 8000, 15500, 0.045, 0.6, 0.25, 3, 1, 0.85, 'konut', 'Yeşil, sakin villa bölgesi.'],
  ];
  const k = p.priceIndex;
  return T.slice(0, p.districtCount).map(([type, suffix, sale, land, build, ry, kaks, taks, mf, gr, dem, zoning, blurb]) => ({
    id: `${p.cityId}-${type}`, cityId: p.cityId, name: `${p.name} ${suffix}`, type,
    saleM2: TL(sale * (0.45 + 0.55 * k)), landM2: TL(land * Math.pow(k, 1.15)), buildM2: TL(build * (0.82 + 0.18 * k)),
    rentYield: ry, kaks, taks, maxFloors: mf, groundRisk: gr, demand: dem, zoning, blurb,
  }));
}

/** Yabancı şehir semtleri: İstanbul şablonlarından ülke fiyat ve yapım endeksiyle türetilir. Tüm tutarlar TL (minor). */
function foreignDistricts(k: Country): DistrictDef[] {
  const city = CITIES.find((c) => c.countryCode === k.code)!;
  const T: [DistrictType, number, number, number, number, number, number, number, 1 | 2 | 3, number, 'konut' | 'karma' | 'sanayi', string][] = [
    // tip, satış, arsa, yapım (TL/m², İstanbul tabanı), kira, kaks, taks, kat, zemin, talep, imar, açıklama
    ['merkez', 70000, 26000, 15000, 0.045, 2.2, 0.45, 7, 2, 0.95, 'karma', 'Şehir merkezi; prestijli ve pahalı.'],
    ['sahil', 52000, 16000, 14500, 0.05, 1.6, 0.38, 6, 2, 1.0, 'konut', 'Su kıyısı konut bölgesi.'],
    ['yeni', 36000, 7200, 13800, 0.058, 1.5, 0.4, 5, 1, 1.1, 'konut', 'Yeni gelişen konut alanı; yeni şube için en uygun başlangıç.'],
    ['sanayi', 21000, 4200, 11000, 0.07, 1.0, 0.5, 3, 1, 0.5, 'sanayi', 'Sanayi ve lojistik bölgesi; fabrikalar için.'],
  ];
  return T.map(([type, sale, land, build, ry, kaks, taks, mf, gr, dem, zoning, blurb], i) => ({
    id: `${city.id}-${type}`, cityId: city.id, name: k.districts[i], type,
    saleM2: TL(sale * k.priceIndex), landM2: TL(land * k.priceIndex), buildM2: TL(build * k.buildIndex),
    rentYield: ry, kaks, taks, maxFloors: mf, groundRisk: gr, demand: dem, zoning, blurb,
  }));
}

export const SCENARIOS = [
  { id: 'sifir', name: 'Sıfırdan müteahhit', cash: TL(12_000_000), note: 'Düşük genel gider, küçük proje. Kredi limiti düşük.', overheadDay: TL(12_000), creditMult: 0.8 },
  { id: 'aile', name: 'Aile şirketi', cash: TL(30_000_000), note: 'Yerel bağlantılar, tecrübeli ekip. Yüksek sabit gider.', overheadDay: TL(28_000), creditMult: 1.0 },
  { id: 'yatirim', name: 'Yatırım destekli', cash: TL(50_000_000), note: 'Büyük projeye erişim. Yüksek gider ve yatırımcı beklentisi.', overheadDay: TL(45_000), creditMult: 1.2 },
] as const;

export const CONTRACTORS = [
  { id: 'ekonomik', name: 'Ekonomik taşeron', costMult: 0.9, speed: 0.85, quality: 55, note: 'Ucuz; daha yavaş ve kalite riski yüksek.' },
  { id: 'dengeli', name: 'Dengeli taşeron', costMult: 1.0, speed: 1.0, quality: 68, note: 'Orta fiyat, öngörülebilir süre.' },
  { id: 'guvenilir', name: 'Güvenilir taşeron', costMult: 1.15, speed: 1.1, quality: 80, note: 'Pahalı; hızlı ve yüksek kalite.' },
] as const;

/** Oyun içi beton sınıfları. Gerçek tasarım tavsiyesi değildir; uygunluk oyun kuralıdır. */
export const CONCRETE = [
  { id: 'CON-C20', label: 'C20/25', costMult: 0.92, quality: -8, structural: false, note: 'Bu oyunda konut taşıyıcı sistemi için onaylı değil.' },
  { id: 'CON-C25', label: 'C25/30', costMult: 1.0, quality: 0, structural: true, note: 'Standart onaylı sınıf.' },
  { id: 'CON-C30', label: 'C30/37', costMult: 1.06, quality: 4, structural: true, note: 'Dengeli taşıyıcı sistem potansiyeli.' },
  { id: 'CON-C35', label: 'C35/45', costMult: 1.12, quality: 6, structural: true, note: 'Daha yüksek performans hedefi; fiyat etkisi sınırlı.' },
] as const;

export const FINISHES = [
  { id: 'ekonomik', name: 'Ekonomik', costMult: 0.8, quality: -6 },
  { id: 'standart', name: 'Standart', costMult: 1.0, quality: 0 },
  { id: 'premium', name: 'Premium', costMult: 1.35, quality: 8 },
  { id: 'luks', name: 'Lüks', costMult: 1.8, quality: 12 },
] as const;

export const LAYOUTS = [
  { id: '1+1', netM2: 55, rooms: 2, demandBias: { universite: 1.25, aks: 1.1 } as Record<string, number> },
  { id: '2+1', netM2: 85, rooms: 3, demandBias: {} as Record<string, number> },
  { id: '3+1', netM2: 120, rooms: 4, demandBias: { yeni: 1.1, orman: 1.1, sahil: 1.05 } as Record<string, number> },
  { id: '4+1', netM2: 165, rooms: 5, demandBias: { merkez: 1.1, orman: 1.15 } as Record<string, number> },
] as const;

export const CIRCULATION_RATIO = 0.227; // ortak alan/sirkülasyon payı (fixture: 880 GBA → 680 satılabilir)

export const OFFICE_FEE_PERMIT_BASE = TL(600_000); // 880 m² fixture referansı
/** Oyun temposu (sıkmayacak şekilde): ruhsat 15 sn, tesis kurulumu 30 sn. */
export const PERMIT_MS = 15_000;
export const FACILITY_BUILD_MS = 30_000;

export const CUSTOMER_PROFILES = [
  { id: 'ilk-ev', name: 'İlk evini alan çift', budgetMult: 0.92, patience: 3, urgency: 0.6, layouts: ['1+1', '2+1'] },
  { id: 'aile', name: 'Çocuklu aile', budgetMult: 1.02, patience: 3, urgency: 0.5, layouts: ['2+1', '3+1', '4+1'] },
  { id: 'profesyonel', name: 'Tek yaşayan profesyonel', budgetMult: 1.0, patience: 2, urgency: 0.55, layouts: ['1+1', '2+1'] },
  { id: 'emekli', name: 'Emekli', budgetMult: 0.95, patience: 3, urgency: 0.35, layouts: ['2+1', '3+1'] },
  { id: 'yatirimci', name: 'Yatırımcı', budgetMult: 0.9, patience: 2, urgency: 0.45, layouts: ['1+1', '2+1', '3+1'] },
  { id: 'luks', name: 'Yüksek gelirli aile', budgetMult: 1.18, patience: 2, urgency: 0.4, layouts: ['3+1', '4+1'] },
] as const;

export const FIRST_NAMES = ['Ayşe', 'Mehmet', 'Elif', 'Can', 'Zeynep', 'Burak', 'Selin', 'Emre', 'Deniz', 'Kerem', 'Ece', 'Murat', 'Derya', 'Onur', 'Gizem', 'Tolga', 'Merve', 'Serkan', 'Nazlı', 'Volkan'];
export const LAST_NAMES = ['Kaya', 'Demir', 'Şahin', 'Yıldız', 'Arslan', 'Çelik', 'Aydın', 'Koç', 'Öztürk', 'Kılıç', 'Aksoy', 'Erdem', 'Polat', 'Ateş', 'Uçar'];

export const ACCOUNTS = {
  CASH: '100', BOND: '126', ESCROW: '127', VEHICLES: '256', LAND: '150', WIP: '151', STOCK: '152', GOODS: '153', CROP_WIP: '154', GOLD: '155', PLANT: '254',
  LOAN: '300', PAYABLE: '320', TAX_PAYABLE: '360', INTEREST_PAYABLE: '381',
  EQUITY: '500',
  REVENUE: '600', RENT_REVENUE: '601', ASSET_GAIN: '602', GOODS_REVENUE: '603', CONTRACT_REVENUE: '604', REWARD: '605', COGS: '620', GOODS_COGS: '621', CONTRACT_COST: '622', BRANCH_FEE: '637', OPEX: '635', DEPRECIATION: '636', RND: '750', OVERHEAD: '632', SALARY: '633', COMMISSION: '634', FINANCE: '660', TAX: '691', LAND_RENT: '638', PERMIT_FEES: '639', DONATION: '689',
} as const;
export const ACCOUNT_NAMES: Record<string, string> = {
  '100': 'Nakit ve banka', '126': 'Verilen teminatlar', '150': 'Arsa varlıkları', '151': 'Devam eden proje maliyeti', '152': 'Tamamlanmış gayrimenkul stoku', '153': 'Hammadde ve mamul stoku', '154': 'Ekili ürün (yetişen tarımsal üretim)', '155': 'Altın (yatırım)', '127': 'Mezat teklif emaneti', '256': 'Taşıtlar', '638': 'Hazine arazisi kira gideri', '639': 'İmar, izin ve başvuru harçları', '689': 'Bağış ve sosyal sorumluluk giderleri', '254': 'Tesis ve makineler',
  '300': 'Banka kredisi', '320': 'Ticari borç (hakediş)', '360': 'Ödenecek oyun vergisi', '381': 'Faiz borcu', '500': 'Özkaynak (sermaye)',
  '600': 'Satış geliri', '601': 'Kira geliri', '602': 'Varlık satış kârı/zararı', '603': 'Ürün ve hizmet satış geliri', '604': 'Taahhüt (ihale) geliri', '605': 'Ödül ve görev gelirleri', '622': 'Taahhüt maliyeti', '637': 'Şube açılış gideri', '621': 'Satılan ürün maliyeti', '635': 'İşletme giderleri', '636': 'Amortisman', '750': 'Ar-Ge gideri', '620': 'Satılan gayrimenkul maliyeti', '632': 'Genel yönetim gideri', '633': 'Personel maaşları', '634': 'Pazar komisyonu', '660': 'Finansman gideri', '691': 'Oyun içi vergi gideri',
};
export const ASSET_ACCOUNTS = ['100', '126', '127', '150', '151', '152', '153', '154', '155', '254', '256'];
export const LIABILITY_ACCOUNTS = ['300', '320', '360', '381'];
export const INCOME_ACCOUNTS = ['600', '601', '602', '603', '604', '605'];
export const EXPENSE_ACCOUNTS = ['620', '621', '622', '632', '633', '634', '635', '636', '637', '638', '639', '660', '689', '691', '750'];

// ---------------- dünya parselleri: ülke + kentleşme düzeyine göre türetilen bölge tanımı ----------------
/** 0 kırsal · 1 kasaba/köy · 2 şehir çeperi · 3 şehir içi · 4 metropol merkezi */
export type Urbanity = 0 | 1 | 2 | 3 | 4;
export const URBANITY: { label: string; type: DistrictType; sale: number; land: number; kaks: number; taks: number; floors: number; demand: number; zoning: 'konut' | 'karma' }[] = [
  { label: 'kırsal alan', type: 'orman', sale: 14000, land: 350, kaks: 0.4, taks: 0.25, floors: 2, demand: 0.45, zoning: 'konut' },
  { label: 'kasaba ve köyler', type: 'yeni', sale: 20000, land: 1600, kaks: 0.8, taks: 0.3, floors: 3, demand: 0.65, zoning: 'konut' },
  { label: 'şehir çeperi', type: 'yeni', sale: 30000, land: 5200, kaks: 1.3, taks: 0.4, floors: 4, demand: 0.95, zoning: 'konut' },
  { label: 'şehir içi', type: 'aks', sale: 44000, land: 12000, kaks: 1.8, taks: 0.4, floors: 6, demand: 1.0, zoning: 'konut' },
  { label: 'metropol merkezi', type: 'merkez', sale: 70000, land: 26000, kaks: 2.4, taks: 0.45, floors: 9, demand: 0.95, zoning: 'karma' },
];
export const worldDistrictId = (code: string, u: Urbanity) => `wd-${code.toLowerCase()}-${u}`;
/** `wd-<ülke>-<düzey>` kimliğinden bölge tanımı (tanınmayan kimlikte null). Fiyatlar İstanbul tabanı × ülke endeksi. */
export function worldDistrictDef(id: string): DistrictDef | null {
  const m = /^wd-([a-z]{2})-([0-4])$/.exec(id);
  if (!m) return null;
  const k = COUNTRY[m[1].toUpperCase()];
  if (!k) return null;
  const u = URBANITY[Number(m[2])];
  return {
    id, cityId: cityOfCountry(k.code).id, name: `${k.name} · ${u.label}`, type: u.type,
    saleM2: TL(u.sale * k.priceIndex), landM2: TL(u.land * k.priceIndex), buildM2: TL(13800 * k.buildIndex), rentYield: 0.05,
    kaks: u.kaks, taks: u.taks, maxFloors: u.floors, groundRisk: 1, demand: u.demand, zoning: u.zoning,
    blurb: `${k.flag} ${k.name}: ${u.label}. Parseller gerçek kara ve ülke sınırlarına göre üretilir; fiyatlar oyun dengesidir.`,
  } as DistrictDef;
}
