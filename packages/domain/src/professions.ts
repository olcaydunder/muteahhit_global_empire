/**
 * Meslekler, diploma sınavları ve sokak hayvanları. Her sınavda bankadan rastgele 30 soru sorulur; 21 doğru (%70) ile mezun olunur.
 * Sorular genel mesleki bilgiyi ölçer; tıbbi/mesleki tavsiye değildir. Diploma bazı işletmeleri açar ve küçük avantajlar verir.
 */
const TL = (v: number) => Math.round(v * 100);

/** Soru bankaları istemci paketine girmesin diye yalnız sunucuda tutulur (apps/api/src/examBanks.ts). */
export interface ExamDef { id: string; name: string; title: string; emoji: string; unlocks: string[]; perk: string; bankSize: number }
export const EXAM = { questions: 30, pass: 21, minutes: 30, retryMin: 5 } as const;

export const EXAMS: ExamDef[] = [
  { id: 'veteriner', name: 'Veteriner hekimlik', title: 'Veteriner Hekim', emoji: '🐾', unlocks: ['veteriner-klinigi'], perk: 'Veteriner kliniği açabilirsin; sokak hayvanlarını tedavi edebilirsin.', bankSize: 42 },
  { id: 'eczaci', name: 'Eczacılık', title: 'Eczacı', emoji: '💊', unlocks: ['eczane'], perk: 'Eczane açabilirsin.', bankSize: 40 },
  { id: 'hekim', name: 'Tıp (hekimlik)', title: 'Hekim', emoji: '🩺', unlocks: ['poliklinik', 'ozel-hastane'], perk: 'Poliklinik ve özel hastane açabilirsin (mesul müdür sen olursun).', bankSize: 32 },
  { id: 'dis-hekimi', name: 'Diş hekimliği', title: 'Diş Hekimi', emoji: '🦷', unlocks: ['dis-klinigi'], perk: 'Diş kliniği açabilirsin.', bankSize: 30 },
  { id: 'mali-musavir', name: 'Mali müşavirlik', title: 'Serbest Muhasebeci Mali Müşavir', emoji: '🧾', unlocks: ['mali-musavirlik'], perk: 'Mali müşavirlik bürosu açabilirsin; daire satışlarındaki oyun vergin %10 azalır.', bankSize: 32 },
  { id: 'mimar', name: 'Mimarlık', title: 'Mimar', emoji: '📐', unlocks: ['mimarlik-ofisi'], perk: 'Mimarlık ofisi açabilirsin; proje ve ruhsat bedelin %15 azalır.', bankSize: 32 },
  { id: 'insaat-muh', name: 'İnşaat mühendisliği', title: 'İnşaat Mühendisi', emoji: '🏗', unlocks: [], perk: 'Şantiyelerin %5 daha hızlı ilerler.', bankSize: 30 },
  { id: 'ziraat', name: 'Ziraat mühendisliği', title: 'Ziraat Mühendisi', emoji: '🌾', unlocks: [], perk: 'Tarla ve bahçe hasadın %10 artar.', bankSize: 30 },
];
export const EXAM_BY_ID = Object.fromEntries(EXAMS.map((e) => [e.id, e])) as Record<string, ExamDef>;
/** Sektör → gereken diploma. */
export const LICENSE_FOR_SECTOR: Record<string, string> = Object.fromEntries(EXAMS.flatMap((e) => e.unlocks.map((s) => [s, e.id])));

// ---------------- sokak hayvanları ----------------
export const STRAY = {
  feedKg: 25, // bir besleme 25 kg mama
  feedPerHour: 4, // gerçek saatte en çok 4 besleme
  stationCost: TL(30_000), // mama ve su istasyonu kurulumu
  stationKgPerDay: 5, // istasyon başına oyun günü başına mama
  maxStations: 30,
  treatCost: TL(2_500), // tedavi ilacı ve malzeme (yalnız veteriner hekim); kendi veteriner kliniğin varsa yarı fiyat
  treatPerHour: 6,
  retailMarkup: 1.1, // stokta mama yoksa perakende alınır
  pointsPerRep: 25, // 25 iyilik puanı = +1 itibar
  feedPoints: 1, stationDayPoints: 1, treatPoints: 3,
  animalsPerFeed: 12, animalsPerTreat: 1,
} as const;

/** Diploma avantajları: çarpanlar sunucuda uygulanır. */
export const PERKS = {
  permitFee: { profession: 'mimar', mult: 0.85 },
  buildSpeed: { profession: 'insaat-muh', mult: 1.05 },
  saleTax: { profession: 'mali-musavir', mult: 0.9 },
  harvest: { profession: 'ziraat', mult: 1.1 },
} as const;

/** Sokakta karşılaşılabilecek tedavi vakaları (oyun içi anlatım; tıbbi tavsiye değildir). */
export const STRAY_CASES = [
  'Patisi yaralı köpek', 'Gözü iltihaplı yavru kedi', 'Kene yüklü köpek', 'Bitkin ve susuz kedi', 'Kulak akarı olan kedi',
  'Trafik kazası geçirmiş, topallayan köpek', 'Uyuz şüpheli köpek', 'Ağzında yara olan kedi', 'Pire yüklü yavru köpek', 'Kuyruğu yaralı kedi',
  'Kısırlaştırma için yakalanan sokak kedisi', 'Aşı takvimi başlatılan köpek', 'Mikroçip takılan barınak köpeği', 'İshal olmuş yavru kedi', 'Tırnağı batmış köpek',
] as const;
