/**
 * Türkiye'nin 81 ili (İstanbul ayrıca tanımlı). Yüzölçümüne göre semt (ve parsel) sayısı, il fiyat endeksine göre fiyatlar.
 * Konumlar il merkezinin yaklaşık koordinatıdır; semt adları oyun için türetilmiştir.
 */
// [plaka, il, enlem, boylam, yüzölçümü km², konut fiyat endeksi (İstanbul = 1), kıyı mı]
export const PROVINCE_ROWS: [number, string, number, number, number, number, boolean][] = [
  [1, 'Adana', 37.0, 35.32, 13844, 0.42, false], [2, 'Adıyaman', 37.76, 38.28, 7337, 0.28, false], [3, 'Afyonkarahisar', 38.76, 30.54, 14016, 0.33, false],
  [4, 'Ağrı', 39.72, 43.05, 11099, 0.24, false], [5, 'Amasya', 40.65, 35.83, 5628, 0.3, false], [6, 'Ankara', 39.93, 32.86, 25632, 0.62, false],
  [7, 'Antalya', 36.89, 30.71, 20177, 0.82, true], [8, 'Artvin', 41.18, 41.82, 7393, 0.3, true], [9, 'Aydın', 37.85, 27.85, 8116, 0.5, true],
  [10, 'Balıkesir', 39.65, 27.88, 14583, 0.45, true], [11, 'Bilecik', 40.14, 29.98, 4179, 0.3, false], [12, 'Bingöl', 38.88, 40.5, 8125, 0.24, false],
  [13, 'Bitlis', 38.4, 42.11, 8294, 0.24, false], [14, 'Bolu', 40.73, 31.61, 7410, 0.38, false], [15, 'Burdur', 37.72, 30.29, 7238, 0.3, false],
  [16, 'Bursa', 40.19, 29.06, 10813, 0.58, true], [17, 'Çanakkale', 40.15, 26.41, 9817, 0.5, true], [18, 'Çankırı', 40.6, 33.62, 7542, 0.26, false],
  [19, 'Çorum', 40.55, 34.95, 12428, 0.29, false], [20, 'Denizli', 37.78, 29.09, 12134, 0.4, false], [21, 'Diyarbakır', 37.91, 40.24, 15168, 0.32, false],
  [22, 'Edirne', 41.68, 26.56, 6145, 0.38, false], [23, 'Elazığ', 38.68, 39.22, 9383, 0.3, false], [24, 'Erzincan', 39.75, 39.49, 11815, 0.27, false],
  [25, 'Erzurum', 39.9, 41.27, 25006, 0.3, false], [26, 'Eskişehir', 39.78, 30.52, 13960, 0.45, false], [27, 'Gaziantep', 37.07, 37.38, 6803, 0.38, false],
  [28, 'Giresun', 40.91, 38.39, 6934, 0.32, true], [29, 'Gümüşhane', 40.46, 39.48, 6668, 0.24, false], [30, 'Hakkari', 37.57, 43.74, 7095, 0.22, false],
  [31, 'Hatay', 36.2, 36.16, 5524, 0.36, true], [32, 'Isparta', 37.76, 30.55, 8946, 0.33, false], [33, 'Mersin', 36.8, 34.64, 16010, 0.48, true],
  [35, 'İzmir', 38.42, 27.14, 11891, 0.82, true], [36, 'Kars', 40.6, 43.1, 10193, 0.24, false], [37, 'Kastamonu', 41.38, 33.78, 13064, 0.28, true],
  [38, 'Kayseri', 38.72, 35.49, 16970, 0.4, false], [39, 'Kırklareli', 41.73, 27.22, 6459, 0.38, true], [40, 'Kırşehir', 39.15, 34.16, 6584, 0.26, false],
  [41, 'Kocaeli', 40.77, 29.94, 3397, 0.6, true], [42, 'Konya', 37.87, 32.48, 38873, 0.4, false], [43, 'Kütahya', 39.42, 29.98, 11634, 0.3, false],
  [44, 'Malatya', 38.35, 38.31, 12259, 0.3, false], [45, 'Manisa', 38.61, 27.43, 13339, 0.4, false], [46, 'Kahramanmaraş', 37.58, 36.94, 14520, 0.3, false],
  [47, 'Mardin', 37.31, 40.74, 8780, 0.28, false], [48, 'Muğla', 37.22, 28.36, 12654, 1.05, true], [49, 'Muş', 38.74, 41.49, 8196, 0.22, false],
  [50, 'Nevşehir', 38.62, 34.72, 5467, 0.34, false], [51, 'Niğde', 37.97, 34.68, 7234, 0.26, false], [52, 'Ordu', 40.98, 37.88, 5861, 0.35, true],
  [53, 'Rize', 41.02, 40.52, 3835, 0.36, true], [54, 'Sakarya', 40.69, 30.44, 4824, 0.46, true], [55, 'Samsun', 41.29, 36.33, 9579, 0.4, true],
  [56, 'Siirt', 37.93, 41.94, 5717, 0.24, false], [57, 'Sinop', 42.03, 35.15, 5717, 0.36, true], [58, 'Sivas', 39.75, 37.02, 28164, 0.28, false],
  [59, 'Tekirdağ', 40.98, 27.51, 6190, 0.48, true], [60, 'Tokat', 40.31, 36.55, 10042, 0.27, false], [61, 'Trabzon', 41.0, 39.72, 4628, 0.45, true],
  [62, 'Tunceli', 39.11, 39.55, 7774, 0.24, false], [63, 'Şanlıurfa', 37.16, 38.79, 19242, 0.28, false], [64, 'Uşak', 38.68, 29.41, 5555, 0.3, false],
  [65, 'Van', 38.49, 43.38, 20921, 0.27, false], [66, 'Yozgat', 39.82, 34.81, 13690, 0.25, false], [67, 'Zonguldak', 41.45, 31.79, 3342, 0.32, true],
  [68, 'Aksaray', 38.37, 34.03, 7659, 0.28, false], [69, 'Bayburt', 40.26, 40.23, 3746, 0.22, false], [70, 'Karaman', 37.18, 33.22, 8678, 0.27, false],
  [71, 'Kırıkkale', 39.85, 33.51, 4791, 0.28, false], [72, 'Batman', 37.88, 41.13, 4477, 0.27, false], [73, 'Şırnak', 37.52, 42.46, 7078, 0.22, false],
  [74, 'Bartın', 41.63, 32.34, 2330, 0.32, true], [75, 'Ardahan', 41.11, 42.7, 4934, 0.22, false], [76, 'Iğdır', 39.92, 44.04, 3664, 0.23, false],
  [77, 'Yalova', 40.65, 29.27, 798, 0.55, true], [78, 'Karabük', 41.2, 32.62, 4142, 0.3, false], [79, 'Kilis', 36.72, 37.12, 1412, 0.24, false],
  [80, 'Osmaniye', 37.07, 36.25, 3320, 0.28, false], [81, 'Düzce', 40.84, 31.16, 2492, 0.38, false],
];

export interface Province { plate: number; name: string; lat: number; lon: number; areaKm2: number; priceIndex: number; coastal: boolean; cityId: string; districtCount: number }

/** Yüzölçümüne göre semt sayısı: küçük il 2, en büyük il (Konya) 6 semt (her semtte 12 parsel). */
export const districtCountForArea = (km2: number) => Math.max(2, Math.min(6, Math.round(1.4 + km2 / 7800)));

export const PROVINCES: Province[] = PROVINCE_ROWS.map(([plate, name, lat, lon, areaKm2, priceIndex, coastal]) => ({
  plate, name, lat, lon, areaKm2, priceIndex, coastal, cityId: `tr${String(plate).padStart(2, '0')}`, districtCount: districtCountForArea(areaKm2),
}));
