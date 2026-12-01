/**
 * KURGUSAL oyun dengesi verileri. Gerçek piyasa, mevzuat veya mühendislik verisi DEĞİLDİR.
 * Tüm para değerleri ilgili ülkenin para biriminde MINOR birimdedir (kuruş/cent).
 */
import type { MoneyMinor } from './money';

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

export interface Country { code: string; name: string; currency: string; costIndex: number; taxRate: number; loanRateAnnual: number; openRequirement?: { deliveredProjects: number; reputation: number } }
export const COUNTRIES: Country[] = [
  { code: 'TR', name: 'Türkiye', currency: 'TRY', costIndex: 1, taxRate: 0.2, loanRateAnnual: 0.36 },
  { code: 'DE', name: 'Almanya', currency: 'EUR', costIndex: 1, taxRate: 0.3, loanRateAnnual: 0.055, openRequirement: { deliveredProjects: 2, reputation: 60 } },
];

export type DistrictType = 'merkez' | 'sahil' | 'yeni' | 'sanayi' | 'universite' | 'eski' | 'orman' | 'aks';
export interface DistrictDef {
  id: string; cityId: string; name: string; type: DistrictType;
  saleM2: MoneyMinor; landM2: MoneyMinor; buildM2: MoneyMinor; rentYield: number;
  kaks: number; taks: number; maxFloors: number; groundRisk: 1 | 2 | 3; demand: number;
  zoning: 'konut' | 'karma' | 'sanayi';
  blurb: string;
}
export interface CityDef { id: string; countryCode: string; name: string; currency: string; seed: string }

export const CITIES: CityDef[] = [
  { id: 'ist', countryCode: 'TR', name: 'İstanbul', currency: 'TRY', seed: 'istanbul-v1' },
  { id: 'ber', countryCode: 'DE', name: 'Berlin', currency: 'EUR', seed: 'berlin-v1' },
];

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
  { id: 'ber-mitte', cityId: 'ber', name: 'Mittepark', type: 'merkez', saleM2: 820000, landM2: 260000, buildM2: 310000, rentYield: 0.035, kaks: 2.5, taks: 0.5, maxFloors: 7, groundRisk: 1, demand: 0.95, zoning: 'karma', blurb: 'Kurgusal merkez semt; şube açınca erişilir.' },
  { id: 'ber-see', cityId: 'ber', name: 'Seeufer', type: 'sahil', saleM2: 640000, landM2: 170000, buildM2: 300000, rentYield: 0.038, kaks: 1.4, taks: 0.35, maxFloors: 5, groundRisk: 1, demand: 1.0, zoning: 'konut', blurb: 'Göl kıyısı konut bölgesi.' },
  { id: 'ber-neu', cityId: 'ber', name: 'Neuwald', type: 'yeni', saleM2: 520000, landM2: 110000, buildM2: 290000, rentYield: 0.042, kaks: 1.5, taks: 0.4, maxFloors: 5, groundRisk: 1, demand: 1.05, zoning: 'konut', blurb: 'Yeni konut alanı.' },
];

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
export const PERMIT_MS = 15 * 60_000;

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
  CASH: '100', LAND: '150', WIP: '151', STOCK: '152', GOODS: '153', PLANT: '254',
  LOAN: '300', PAYABLE: '320', TAX_PAYABLE: '360', INTEREST_PAYABLE: '381',
  EQUITY: '500',
  REVENUE: '600', RENT_REVENUE: '601', ASSET_GAIN: '602', GOODS_REVENUE: '603', COGS: '620', GOODS_COGS: '621', OPEX: '635', DEPRECIATION: '636', RND: '750', OVERHEAD: '632', SALARY: '633', COMMISSION: '634', FINANCE: '660', TAX: '691',
} as const;
export const ACCOUNT_NAMES: Record<string, string> = {
  '100': 'Nakit ve banka', '150': 'Arsa varlıkları', '151': 'Devam eden proje maliyeti', '152': 'Tamamlanmış gayrimenkul stoku', '153': 'Hammadde ve mamul stoku', '254': 'Tesis ve makineler',
  '300': 'Banka kredisi', '320': 'Ticari borç (hakediş)', '360': 'Ödenecek oyun vergisi', '381': 'Faiz borcu', '500': 'Özkaynak (sermaye)',
  '600': 'Satış geliri', '601': 'Kira geliri', '602': 'Varlık satış kârı/zararı', '603': 'Ürün ve hizmet satış geliri', '621': 'Satılan ürün maliyeti', '635': 'İşletme giderleri', '636': 'Amortisman', '750': 'Ar-Ge gideri', '620': 'Satılan gayrimenkul maliyeti', '632': 'Genel yönetim gideri', '633': 'Personel maaşları', '634': 'Pazar komisyonu', '660': 'Finansman gideri', '691': 'Oyun içi vergi gideri',
};
export const ASSET_ACCOUNTS = ['100', '150', '151', '152', '153', '254'];
export const LIABILITY_ACCOUNTS = ['300', '320', '360', '381'];
export const INCOME_ACCOUNTS = ['600', '601', '602', '603'];
export const EXPENSE_ACCOUNTS = ['620', '621', '632', '633', '634', '635', '636', '660', '691', '750'];
