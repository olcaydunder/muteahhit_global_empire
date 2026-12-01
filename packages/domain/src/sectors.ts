/**
 * A5: Sektörler, ürünler (SKU), üretim zincirleri, pazar fiyatı ve Ar-Ge. Saf ve deterministik.
 * Fiyatlar oyun dengesi içindir (TL, 2027 oyun yılı); gerçek piyasa tavsiyesi değildir.
 */
import { clamp } from './rng';

export type SiteType = 'osb' | 'kirsal' | 'ticari';
export type Unit = 'ton' | 'm³' | 'adet' | 'm²' | 'MWh' | 'koli' | 'paket' | 'hizmet';

/** Tempo: üretim döngüsü, tablodaki 'dakika' başına 6 saniye (10 dk → 1 dk). Denge buna göre kalibre edilir. */
export const CYCLE_SEC_PER_MIN = 6;
export const cycleSeconds = (cycleMin: number) => cycleMin * CYCLE_SEC_PER_MIN;

export interface Sku { id: string; name: string; unit: Unit; basePrice: number; dailyDemand: number; importable: boolean; service: boolean }
export interface Sector {
  id: string; name: string; category: string; facility: string; site: SiteType;
  output: string; batch: number; cycleMin: number; inputs: { sku: string; qty: number }[];
  setupCost: number; opexDay: number; minReputation: number;
}

const TL = (v: number) => Math.round(v * 100);

// ---------- ürünler: [id, ad, birim, taban fiyat TL, dünya günlük talep, ithal edilebilir mi] ----------
const SKU_ROWS: [string, string, Unit, number, number, boolean?][] = [
  // tarım
  ['bugday', 'Buğday', 'ton', 9000, 900, true], ['misir', 'Mısır', 'ton', 8000, 800, true], ['arpa', 'Arpa', 'ton', 7500, 700, true],
  ['aycicegi', 'Ayçiçeği', 'ton', 18000, 400, true], ['pamuk', 'Pamuk', 'ton', 30000, 400, true], ['pancar', 'Şeker pancarı', 'ton', 2500, 2000, true],
  ['domates', 'Domates', 'ton', 12000, 600, true], ['patates', 'Patates', 'ton', 8000, 600, true], ['findik', 'Fındık', 'ton', 120000, 120, true],
  ['zeytin', 'Zeytin', 'ton', 35000, 250, true], ['cay-yaprak', 'Yaş çay yaprağı', 'ton', 15000, 300, true], ['uzum', 'Üzüm', 'ton', 20000, 300, true],
  ['elma', 'Elma', 'ton', 14000, 400, true], ['narenciye', 'Narenciye', 'ton', 12000, 400, true], ['sebze', 'Sera sebzesi', 'ton', 18000, 500, true],
  ['mantar', 'Kültür mantarı', 'ton', 60000, 80, true], ['cilek', 'Çilek', 'ton', 40000, 120, true], ['mercimek', 'Mercimek', 'ton', 30000, 200, true],
  ['nohut', 'Nohut', 'ton', 32000, 200, true], ['pirinc', 'Çeltik/pirinç', 'ton', 28000, 300, true], ['tutun', 'Tütün yaprağı', 'ton', 90000, 60, true],
  ['lavanta', 'Lavanta', 'ton', 70000, 40, true], ['fidan', 'Fidan', 'adet', 60, 50000, true], ['cicek', 'Kesme çiçek', 'adet', 15, 200000, true],
  ['visne', 'Vişne', 'ton', 30000, 150, true], ['kiraz', 'Kiraz', 'ton', 60000, 120, true], ['kayisi', 'Kayısı', 'ton', 40000, 150, true],
  ['antep-fistigi', 'Antep fıstığı', 'ton', 500000, 30, true], ['gul-cicegi', 'Yağ gülü çiçeği', 'ton', 80000, 40, true], ['ceviz', 'Ceviz', 'ton', 150000, 60, true],
  ['incir', 'İncir', 'ton', 50000, 100, true], ['nar', 'Nar', 'ton', 20000, 200, true],
  // hayvancılık ve su ürünleri
  ['yem', 'Hayvan yemi', 'ton', 12000, 1200, true], ['sut', 'Çiğ süt', 'ton', 15000, 900, true], ['yumurta', 'Yumurta (koli 360)', 'koli', 1100, 8000, true],
  ['tavuk', 'Tavuk eti', 'ton', 70000, 300, true], ['kirmizi-et', 'Kırmızı et', 'ton', 400000, 120, true], ['yun', 'Yün', 'ton', 40000, 120, true],
  ['bal', 'Bal', 'ton', 300000, 40, true], ['balik', 'Balık', 'ton', 150000, 150, true], ['deri', 'Ham deri', 'ton', 50000, 120, true],
  // orman
  ['tomruk', 'Tomruk', 'm³', 4000, 3000, true], ['odun', 'Yakacak odun', 'ton', 2500, 1500, true], ['recine', 'Reçine', 'ton', 30000, 80, true],
  ['kereste', 'Kereste', 'm³', 9000, 1500, true], ['mdf', 'MDF levha', 'm³', 14000, 1000, true], ['kontrplak', 'Kontrplak', 'm³', 18000, 500, true],
  ['palet', 'Ahşap palet', 'adet', 400, 20000, false], ['kagit', 'Kâğıt', 'ton', 30000, 400, true], ['karton', 'Karton ambalaj', 'ton', 28000, 500, false],
  ['pelet', 'Odun peleti', 'ton', 6000, 800, true],
  // maden
  ['kalker', 'Kalker', 'ton', 300, 20000, true], ['kil', 'Kil', 'ton', 250, 15000, true], ['kum', 'Kum-çakıl', 'ton', 400, 40000, true],
  ['silis', 'Silis kumu', 'ton', 500, 5000, true], ['alcitasi', 'Alçıtaşı', 'ton', 400, 6000, true], ['mermer', 'Mermer blok', 'm³', 25000, 300, true],
  ['granit', 'Granit blok', 'm³', 30000, 200, true], ['demir-cevheri', 'Demir cevheri', 'ton', 3000, 5000, true], ['bakir-cevheri', 'Bakır cevheri', 'ton', 4500, 2000, true],
  ['komur', 'Kömür', 'ton', 5000, 4000, true], ['bor', 'Bor', 'ton', 15000, 600, true], ['hurda', 'Hurda metal', 'ton', 12000, 3000, true],
  ['aluminyum', 'Alüminyum külçe', 'ton', 110000, 300, true], ['nafta', 'Nafta (petrokimya)', 'ton', 25000, 2000, true],
  // yapı malzemeleri
  ['cimento', 'Çimento', 'ton', 3500, 8000, true], ['hazir-beton', 'Hazır beton', 'm³', 3500, 10000, false], ['tugla', 'Tuğla (1000 adet)', 'paket', 6000, 2000, true],
  ['insaat-demiri', 'İnşaat demiri', 'ton', 28000, 2500, true], ['seramik', 'Seramik karo', 'm²', 300, 60000, true], ['cam', 'Düz cam', 'm²', 600, 30000, true],
  ['alci', 'Alçı', 'ton', 6000, 1500, true], ['boya', 'Boya', 'ton', 80000, 300, true], ['yalitim', 'Isı yalıtım levhası', 'm²', 250, 50000, true],
  ['pvc-pencere', 'PVC pencere', 'adet', 9000, 3000, false], ['prefabrik', 'Prefabrik ev', 'adet', 600000, 20, false], ['parke', 'Laminat parke', 'm²', 450, 30000, true],
  ['mermer-plaka', 'Mermer plaka', 'm²', 1500, 8000, true], ['agrega', 'Kırma taş agrega', 'ton', 450, 30000, true], ['asfalt', 'Asfalt', 'ton', 4500, 3000, false],
  // metal
  ['celik', 'Çelik', 'ton', 30000, 2000, true], ['celik-profil', 'Çelik profil', 'ton', 38000, 1000, true], ['bakir', 'Bakır', 'ton', 300000, 100, true],
  ['kablo', 'Elektrik kablosu', 'ton', 360000, 80, true], ['aluminyum-profil', 'Alüminyum profil', 'ton', 140000, 200, true], ['civata', 'Cıvata-somun', 'ton', 50000, 200, true],
  // kimya
  ['kimyasal', 'Temel kimyasal', 'ton', 20000, 1500, true], ['pvc', 'PVC hammadde', 'ton', 45000, 800, true], ['plastik-ambalaj', 'Plastik ambalaj', 'ton', 60000, 500, true],
  ['gubre', 'Gübre', 'ton', 18000, 1500, true], ['deterjan', 'Deterjan', 'ton', 35000, 600, true], ['vet-ilac', 'Veteriner ilacı (1000 kutu)', 'paket', 60000, 120, true],
  ['kozmetik', 'Kozmetik (1000 adet)', 'paket', 50000, 150, true], ['lastik', 'Araç lastiği', 'adet', 3000, 6000, true],
  // tekstil
  ['iplik', 'İplik', 'ton', 90000, 400, true], ['kumas', 'Kumaş', 'ton', 150000, 300, true], ['denim', 'Denim kumaş', 'ton', 170000, 150, true],
  ['tisort', 'Tişört', 'adet', 250, 200000, true], ['gomlek', 'Gömlek', 'adet', 600, 80000, true], ['kot', 'Kot pantolon', 'adet', 900, 80000, true],
  ['havlu', 'Havlu', 'adet', 200, 100000, true], ['hali', 'Halı', 'm²', 1200, 20000, true], ['triko', 'Triko', 'adet', 700, 50000, true],
  ['ev-tekstili', 'Ev tekstili seti', 'adet', 3000, 10000, true], ['is-elbisesi', 'İş elbisesi', 'adet', 1200, 20000, true], ['ayakkabi', 'Ayakkabı', 'adet', 1500, 40000, true],
  ['canta', 'Deri çanta', 'adet', 2500, 15000, true],
  // mobilya
  ['masa', 'Masa', 'adet', 6000, 5000, true], ['sandalye', 'Sandalye', 'adet', 2500, 15000, true], ['dolap', 'Gardırop', 'adet', 15000, 3000, true],
  ['kanepe', 'Kanepe', 'adet', 30000, 2000, true], ['yatak', 'Yatak', 'adet', 12000, 4000, true], ['mutfak-dolabi', 'Mutfak dolabı takımı', 'adet', 90000, 600, false],
  ['ofis-mobilyasi', 'Ofis mobilyası seti', 'adet', 40000, 800, true], ['bahce-mobilyasi', 'Bahçe mobilyası', 'adet', 8000, 3000, true], ['kapi', 'İç kapı', 'adet', 7000, 6000, true],
  // gıda
  ['un', 'Un', 'ton', 14000, 900, true], ['ekmek', 'Ekmek (1000 adet)', 'paket', 12000, 600, false], ['makarna', 'Makarna', 'ton', 30000, 300, true],
  ['biskuvi', 'Bisküvi', 'ton', 60000, 200, true], ['seker', 'Şeker', 'ton', 25000, 600, true], ['aycicek-yagi', 'Ayçiçek yağı', 'ton', 60000, 300, true],
  ['zeytinyagi', 'Zeytinyağı', 'ton', 250000, 80, true], ['peynir', 'Peynir', 'ton', 200000, 120, true], ['yogurt', 'Yoğurt', 'ton', 40000, 400, false],
  ['salca', 'Salça', 'ton', 45000, 200, true], ['cips', 'Cips', 'ton', 120000, 80, true], ['meyve-suyu', 'Meyve suyu (1000 lt)', 'paket', 30000, 300, true],
  ['cay', 'Paket çay', 'ton', 150000, 80, true], ['findik-ezmesi', 'Fındık ezmesi', 'ton', 250000, 40, true], ['konserve', 'Konserve', 'ton', 50000, 200, true],
  ['pekmez', 'Üzüm pekmezi', 'ton', 60000, 60, true], ['dondurma', 'Dondurma', 'ton', 90000, 100, false], ['sucuk', 'Sucuk', 'ton', 450000, 40, true],
  ['islenmis-tavuk', 'İşlenmiş tavuk', 'ton', 110000, 120, true], ['mama', 'Evcil hayvan maması', 'ton', 70000, 150, true], ['bulgur', 'Bulgur', 'ton', 22000, 300, true],
  ['pirinc-paket', 'Paket pirinç', 'ton', 40000, 200, true], ['lokum', 'Lokum', 'ton', 120000, 40, true], ['cikolata', 'Çikolata', 'ton', 200000, 60, true],
  ['kakao', 'Kakao çekirdeği', 'ton', 150000, 100, true], ['kahve-cekirdegi', 'Kahve çekirdeği', 'ton', 180000, 100, true], ['kavrulmus-kahve', 'Kavrulmuş kahve', 'ton', 300000, 40, true],
  ['su', 'Şişe su (1000 lt)', 'paket', 4000, 3000, false],
  // enerji
  ['elektrik', 'Elektrik', 'MWh', 2600, 50000, false], ['akaryakit', 'Akaryakıt (1000 lt)', 'paket', 45000, 2000, true],
  // ticaret malları
  ['ikinci-el-arac', 'İkinci el araç', 'adet', 600000, 400, true], ['sifir-arac', 'Sıfır araç', 'adet', 1200000, 200, true], ['yedek-parca', 'Yedek parça seti', 'adet', 2000, 20000, true],
  ['elektronik', 'Elektronik ürün', 'adet', 8000, 20000, true], ['beyaz-esya', 'Beyaz eşya', 'adet', 20000, 6000, true], ['toptan-gida', 'Toptan gıda kolisi', 'koli', 1500, 40000, true],
  ['kitap', 'Kitap', 'adet', 150, 60000, true], ['oyuncak', 'Oyuncak', 'adet', 400, 40000, true], ['ilac', 'Beşeri ilaç (kutu)', 'adet', 150, 100000, true],
  ['mucevher', 'Mücevher', 'adet', 25000, 800, true], ['altin', 'Altın (gram)', 'adet', 3000, 20000, true],
];

// ---------- hizmetler: anında satılır, stok tutulmaz: [id, ad, birim fiyat TL, dünya günlük talep] ----------
const SERVICE_ROWS: [string, string, number, number][] = [
  ['h-arac-kiralama', 'Araç kiralama günü', 1500, 6000], ['h-oto-servis', 'Oto servis işi', 3500, 3000], ['h-oto-yikama', 'Oto yıkama', 300, 20000],
  ['h-otopark', 'Otopark günü', 200, 30000], ['h-nakliye', 'Nakliye seferi', 12000, 2000], ['h-depo', 'Depo kira (palet/gün)', 30, 200000],
  ['h-kurye', 'Kurye teslimatı', 90, 100000], ['h-otel', 'Otel oda-gece', 3500, 8000], ['h-pansiyon', 'Pansiyon oda-gece', 1500, 6000],
  ['h-restoran', 'Restoran menüsü', 600, 40000], ['h-kafe', 'Kafe siparişi', 150, 100000], ['h-catering', 'Catering tabldot', 180, 60000],
  ['h-yazilim', 'Yazılım projesi saati', 2000, 8000], ['h-oyun', 'Oyun satışı', 300, 40000], ['h-veri', 'Veri merkezi sunucu-günü', 900, 20000],
  ['h-eticaret', 'E-ticaret siparişi', 120, 100000], ['h-reklam', 'Reklam kampanyası', 25000, 400], ['h-vet', 'Veteriner muayenesi', 800, 6000],
  ['h-eczane', 'Eczane reçetesi', 250, 40000], ['h-klinik', 'Poliklinik muayenesi', 1200, 8000], ['h-kurs', 'Kurs öğrenci-günü', 400, 10000],
  ['h-kres', 'Kreş çocuk-günü', 500, 8000], ['h-spor', 'Spor salonu girişi', 150, 30000], ['h-kuafor', 'Kuaför hizmeti', 400, 30000],
  ['h-temizlik', 'Temizlik hizmeti', 1500, 8000], ['h-guvenlik', 'Güvenlik vardiyası', 2500, 4000], ['h-emlak', 'Emlak komisyonu', 40000, 200],
  ['h-mimarlik', 'Mimari proje', 150000, 40], ['h-hafriyat', 'Hafriyat kamyon-seferi', 4000, 6000], ['h-vinc', 'Vinç kiralama günü', 18000, 800],
  ['h-iskele', 'İskele kiralama m²-gün', 15, 200000], ['h-tur', 'Tur paketi', 6000, 3000], ['h-sinema', 'Sinema bileti', 250, 40000],
  ['h-dugun', 'Düğün salonu organizasyonu', 150000, 60], ['h-akaryakit', 'Akaryakıt satışı (1000 lt)', 52000, 1500], ['h-market', 'Market sepeti', 450, 200000],
  ['h-magaza', 'Mağaza satışı', 1200, 60000], ['h-galeri', 'Galeriden araç satışı', 680000, 300], ['h-bayi', 'Bayiden sıfır araç', 1320000, 150],
  ['h-mobilya-magaza', 'Mobilya mağazası satışı', 25000, 3000], ['h-petshop', 'Pet shop satışı', 900, 15000], ['h-kitabevi', 'Kitabevi satışı', 220, 40000],
  ['h-kuyumcu', 'Kuyumcu satışı', 30000, 900], ['h-hastane', 'Özel hastane hasta-günü', 9000, 3000], ['h-pastane', 'Pastane satışı', 350, 60000], ['h-dis', 'Diş tedavisi', 3000, 6000],
  ['h-musavirlik', 'Mali müşavirlik (aylık defter)', 8000, 2500], ['h-beyaz-esya-bayi', 'Beyaz eşya bayi satışı', 24000, 4000], ['h-elektronik-magaza', 'Elektronik mağazası satışı', 9500, 16000],
];

export const SKUS: Sku[] = [
  ...SKU_ROWS.map(([id, name, unit, p, dem, imp]) => ({ id, name, unit, basePrice: TL(p), dailyDemand: dem, importable: imp !== false, service: false })),
  ...SERVICE_ROWS.map(([id, name, p, dem]) => ({ id, name, unit: 'hizmet' as Unit, basePrice: TL(p), dailyDemand: dem, importable: false, service: true })),
];
export const SKU = Object.fromEntries(SKUS.map((s) => [s.id, s])) as Record<string, Sku>;

// ---------- sektörler ----------
// [id, ad, kategori, tesis adı, saha, çıktı, parti miktarı, döngü dk, girdiler "sku:miktar,…" (1 birim çıktı için), kurulum bin TL, günlük gider bin TL, min itibar]
type Row = [string, string, string, string, SiteType, string, number, number, string, number, number, number?];
const SECTOR_ROWS: Row[] = [
  // Tarım (21)
  ['bugday-ciftligi', 'Buğday tarımı', 'Tarım', 'Hububat çiftliği', 'kirsal', 'bugday', 12, 30, 'gubre:0.03', 4000, 18],
  ['misir-ciftligi', 'Mısır tarımı', 'Tarım', 'Mısır tarlası', 'kirsal', 'misir', 14, 30, 'gubre:0.03', 4000, 18],
  ['arpa-ciftligi', 'Arpa tarımı', 'Tarım', 'Arpa tarlası', 'kirsal', 'arpa', 14, 30, 'gubre:0.025', 3500, 15],
  ['aycicegi-ciftligi', 'Ayçiçeği tarımı', 'Tarım', 'Ayçiçeği tarlası', 'kirsal', 'aycicegi', 6, 30, 'gubre:0.03', 4500, 20],
  ['pamuk-ciftligi', 'Pamuk tarımı', 'Tarım', 'Pamuk tarlası', 'kirsal', 'pamuk', 4, 30, 'gubre:0.05', 6000, 28],
  ['pancar-ciftligi', 'Şeker pancarı tarımı', 'Tarım', 'Pancar tarlası', 'kirsal', 'pancar', 40, 30, 'gubre:0.008', 4000, 20],
  ['domates-ciftligi', 'Domates tarımı', 'Tarım', 'Domates bahçesi', 'kirsal', 'domates', 8, 30, 'gubre:0.02', 3500, 20],
  ['patates-ciftligi', 'Patates tarımı', 'Tarım', 'Patates tarlası', 'kirsal', 'patates', 12, 30, 'gubre:0.02', 3500, 18],
  ['findik-bahcesi', 'Fındık bahçesi', 'Tarım', 'Fındık bahçesi', 'kirsal', 'findik', 0.8, 30, '', 9000, 25],
  ['zeytinlik', 'Zeytincilik', 'Tarım', 'Zeytinlik', 'kirsal', 'zeytin', 3, 30, '', 7000, 20],
  ['cay-bahcesi', 'Çay tarımı', 'Tarım', 'Çay bahçesi', 'kirsal', 'cay-yaprak', 6, 30, 'gubre:0.02', 5000, 20],
  ['bag', 'Bağcılık', 'Tarım', 'Üzüm bağı', 'kirsal', 'uzum', 5, 30, '', 5000, 18],
  ['elma-bahcesi', 'Elma bahçesi', 'Tarım', 'Meyve bahçesi', 'kirsal', 'elma', 7, 30, 'gubre:0.01', 5000, 18],
  ['narenciye-bahcesi', 'Narenciye bahçesi', 'Tarım', 'Narenciye bahçesi', 'kirsal', 'narenciye', 8, 30, 'gubre:0.01', 5000, 18],
  ['sera', 'Seracılık', 'Tarım', 'Modern sera', 'kirsal', 'sebze', 6, 20, 'gubre:0.02,elektrik:0.3', 8000, 30],
  ['mantar-uretim', 'Mantar üretimi', 'Tarım', 'Mantar tesisi', 'kirsal', 'mantar', 1.2, 20, 'elektrik:0.5', 5000, 22],
  ['cilek-serasi', 'Çilek üretimi', 'Tarım', 'Çilek serası', 'kirsal', 'cilek', 1.6, 20, 'gubre:0.02', 4500, 18],
  ['bakliyat-ciftligi', 'Mercimek tarımı', 'Tarım', 'Bakliyat tarlası', 'kirsal', 'mercimek', 3, 30, '', 3500, 14],
  ['nohut-ciftligi', 'Nohut tarımı', 'Tarım', 'Bakliyat tarlası', 'kirsal', 'nohut', 3, 30, '', 3500, 14],
  ['celtik', 'Çeltik tarımı', 'Tarım', 'Çeltik tarlası', 'kirsal', 'pirinc', 3.5, 30, 'gubre:0.03', 5000, 22],
  ['lavanta-bahcesi', 'Lavanta tarımı', 'Tarım', 'Lavanta bahçesi', 'kirsal', 'lavanta', 0.9, 30, '', 3000, 12],
  ['fidanlik', 'Fidancılık', 'Tarım', 'Fidanlık', 'kirsal', 'fidan', 1500, 30, 'gubre:0.00002', 2500, 12],
  ['cicekcilik', 'Kesme çiçek', 'Tarım', 'Çiçek serası', 'kirsal', 'cicek', 6000, 20, 'elektrik:0.0001', 4000, 18],
  // Hayvancılık ve su ürünleri (9)
  ['yem-fabrikasi', 'Yem üretimi', 'Hayvancılık', 'Yem fabrikası', 'osb', 'yem', 10, 15, 'misir:0.6,arpa:0.4', 9000, 30],
  ['sut-ciftligi', 'Süt sığırcılığı', 'Hayvancılık', 'Süt çiftliği', 'kirsal', 'sut', 6, 20, 'yem:0.6', 12000, 40],
  ['tavuk-ciftligi', 'Yumurta tavukçuluğu', 'Hayvancılık', 'Kümes', 'kirsal', 'yumurta', 120, 20, 'yem:0.02', 6000, 22],
  ['broiler', 'Etlik piliç', 'Hayvancılık', 'Broiler kümesi', 'kirsal', 'tavuk', 1.5, 20, 'yem:1.6', 9000, 35],
  ['besi-ciftligi', 'Büyükbaş besi', 'Hayvancılık', 'Besi çiftliği', 'kirsal', 'kirmizi-et', 0.25, 30, 'yem:12', 15000, 40],
  ['koyunculuk', 'Koyunculuk', 'Hayvancılık', 'Ağıl', 'kirsal', 'yun', 0.6, 30, 'yem:4', 5000, 18],
  ['aricilik', 'Arıcılık', 'Hayvancılık', 'Arılık', 'kirsal', 'bal', 0.12, 30, '', 2500, 8],
  ['balik-ciftligi', 'Balık çiftliği', 'Hayvancılık', 'Ağ kafes tesisi', 'kirsal', 'balik', 0.8, 30, 'yem:1.3', 14000, 45],
  ['deri-isleme', 'Deri işleme', 'Hayvancılık', 'Tabakhane', 'osb', 'deri', 1.5, 20, 'kimyasal:0.15', 6000, 25],
  // Ormancılık ve ağaç ürünleri (10)
  ['orman-isletmesi', 'Orman işletmesi', 'Ormancılık', 'Orman işletmesi', 'kirsal', 'tomruk', 30, 20, '', 6000, 25],
  ['odun-isletmesi', 'Yakacak odun', 'Ormancılık', 'Odun deposu', 'kirsal', 'odun', 25, 20, '', 2500, 10],
  ['recine-toplama', 'Reçine üretimi', 'Ormancılık', 'Reçine işletmesi', 'kirsal', 'recine', 1, 30, '', 2500, 10],
  ['kereste-fabrikasi', 'Kereste', 'Ormancılık', 'Kereste fabrikası', 'osb', 'kereste', 12, 15, 'tomruk:1.6', 8000, 30],
  ['mdf-fabrikasi', 'MDF levha', 'Ormancılık', 'MDF fabrikası', 'osb', 'mdf', 10, 15, 'tomruk:1.2,kimyasal:0.05', 16000, 45],
  ['kontrplak-fabrikasi', 'Kontrplak', 'Ormancılık', 'Kontrplak fabrikası', 'osb', 'kontrplak', 6, 15, 'tomruk:1.5', 12000, 35],
  ['palet-atolyesi', 'Palet üretimi', 'Ormancılık', 'Palet atölyesi', 'osb', 'palet', 300, 15, 'kereste:0.03', 3000, 12],
  ['kagit-fabrikasi', 'Kâğıt', 'Ormancılık', 'Kâğıt fabrikası', 'osb', 'kagit', 4, 15, 'tomruk:3,kimyasal:0.1', 22000, 60],
  ['karton-fabrikasi', 'Karton ambalaj', 'Ormancılık', 'Ambalaj fabrikası', 'osb', 'karton', 4, 15, 'kagit:0.9', 9000, 30],
  ['pelet-fabrikasi', 'Pelet yakıt', 'Ormancılık', 'Pelet tesisi', 'osb', 'pelet', 10, 15, 'odun:1.5', 5000, 18],
  // Madencilik (12)
  ['kalker-ocagi', 'Kalker ocağı', 'Madencilik', 'Taş ocağı', 'kirsal', 'kalker', 400, 20, 'akaryakit:0.0004', 7000, 30],
  ['kil-ocagi', 'Kil ocağı', 'Madencilik', 'Kil ocağı', 'kirsal', 'kil', 400, 20, 'akaryakit:0.0004', 5000, 22],
  ['kum-ocagi', 'Kum-çakıl ocağı', 'Madencilik', 'Kum ocağı', 'kirsal', 'kum', 600, 20, 'akaryakit:0.0003', 6000, 25],
  ['silis-ocagi', 'Silis kumu ocağı', 'Madencilik', 'Silis ocağı', 'kirsal', 'silis', 200, 20, 'akaryakit:0.0004', 5000, 20],
  ['alcitasi-ocagi', 'Alçıtaşı ocağı', 'Madencilik', 'Alçıtaşı ocağı', 'kirsal', 'alcitasi', 250, 20, 'akaryakit:0.0004', 5000, 20],
  ['mermer-ocagi', 'Mermer ocağı', 'Madencilik', 'Mermer ocağı', 'kirsal', 'mermer', 5, 20, 'akaryakit:0.01', 15000, 50, 55],
  ['granit-ocagi', 'Granit ocağı', 'Madencilik', 'Granit ocağı', 'kirsal', 'granit', 3.5, 20, 'akaryakit:0.01', 15000, 50, 55],
  ['demir-madeni', 'Demir madeni', 'Madencilik', 'Demir madeni', 'kirsal', 'demir-cevheri', 50, 20, 'akaryakit:0.002,elektrik:0.01', 30000, 90, 60],
  ['bakir-madeni', 'Bakır madeni', 'Madencilik', 'Bakır madeni', 'kirsal', 'bakir-cevheri', 40, 20, 'akaryakit:0.002,elektrik:0.015', 35000, 100, 60],
  ['komur-madeni', 'Kömür madeni', 'Madencilik', 'Kömür ocağı', 'kirsal', 'komur', 50, 20, 'akaryakit:0.002', 25000, 80, 55],
  ['bor-tesisi', 'Bor madeni', 'Madencilik', 'Bor tesisi', 'kirsal', 'bor', 10, 20, 'elektrik:0.05', 30000, 90, 65],
  ['agrega-tesisi', 'Agrega kırma-eleme', 'Madencilik', 'Kırma-eleme tesisi', 'kirsal', 'agrega', 500, 20, 'kalker:1,elektrik:0.002', 6000, 22],
  // Yapı malzemeleri (15)
  ['cimento-fabrikasi', 'Çimento', 'Yapı malzemeleri', 'Çimento fabrikası', 'osb', 'cimento', 120, 15, 'kalker:1.3,kil:0.3,komur:0.12', 60000, 160, 60],
  ['beton-santrali', 'Hazır beton', 'Yapı malzemeleri', 'Beton santrali', 'osb', 'hazir-beton', 80, 15, 'cimento:0.35,kum:1.9', 12000, 45],
  ['tugla-fabrikasi', 'Tuğla', 'Yapı malzemeleri', 'Tuğla fabrikası', 'osb', 'tugla', 25, 15, 'kil:2.5,komur:0.15', 15000, 45],
  ['celikhane', 'İnşaat demiri', 'Yapı malzemeleri', 'Haddehane', 'osb', 'insaat-demiri', 20, 15, 'hurda:1.15,elektrik:0.6', 50000, 140, 60],
  ['seramik-fabrikasi', 'Seramik karo', 'Yapı malzemeleri', 'Seramik fabrikası', 'osb', 'seramik', 1500, 15, 'kil:0.02,elektrik:0.004', 20000, 60],
  ['cam-fabrikasi', 'Düz cam', 'Yapı malzemeleri', 'Cam fabrikası', 'osb', 'cam', 800, 15, 'silis:0.015,elektrik:0.006', 30000, 90, 55],
  ['alci-fabrikasi', 'Alçı', 'Yapı malzemeleri', 'Alçı fabrikası', 'osb', 'alci', 20, 15, 'alcitasi:1.1,elektrik:0.05', 8000, 25],
  ['boya-fabrikasi', 'Boya', 'Yapı malzemeleri', 'Boya fabrikası', 'osb', 'boya', 1.5, 15, 'kimyasal:0.5', 12000, 40],
  ['yalitim-fabrikasi', 'Yalıtım levhası', 'Yapı malzemeleri', 'Yalıtım fabrikası', 'osb', 'yalitim', 2000, 15, 'kimyasal:0.004', 10000, 35],
  ['pvc-atolyesi', 'PVC pencere', 'Yapı malzemeleri', 'Doğrama atölyesi', 'osb', 'pvc-pencere', 15, 15, 'pvc:0.02,cam:2', 6000, 22],
  ['prefabrik-fabrikasi', 'Prefabrik ev', 'Yapı malzemeleri', 'Prefabrik fabrikası', 'osb', 'prefabrik', 0.25, 30, 'celik-profil:3,yalitim:100,cam:15', 25000, 70, 55],
  ['parke-fabrikasi', 'Laminat parke', 'Yapı malzemeleri', 'Parke fabrikası', 'osb', 'parke', 1200, 15, 'mdf:0.008', 12000, 40],
  ['mermer-isleme', 'Mermer plaka', 'Yapı malzemeleri', 'Mermer işleme', 'osb', 'mermer-plaka', 300, 15, 'mermer:0.035,elektrik:0.01', 10000, 35],
  ['asfalt-plenti', 'Asfalt', 'Yapı malzemeleri', 'Asfalt plenti', 'osb', 'asfalt', 60, 15, 'agrega:0.95,akaryakit:0.012', 14000, 50],
  ['kablo-fabrikasi', 'Elektrik kablosu', 'Yapı malzemeleri', 'Kablo fabrikası', 'osb', 'kablo', 0.6, 15, 'bakir:1.05', 18000, 50, 55],
  // Metal (5)
  ['celik-fabrikasi', 'Çelik', 'Metal', 'Entegre çelik tesisi', 'osb', 'celik', 25, 15, 'demir-cevheri:1.6,komur:0.8', 80000, 220, 70],
  ['profil-fabrikasi', 'Çelik profil', 'Metal', 'Profil fabrikası', 'osb', 'celik-profil', 15, 15, 'celik:1.05', 20000, 60],
  ['bakir-izabe', 'Bakır izabe', 'Metal', 'İzabe tesisi', 'osb', 'bakir', 1, 15, 'bakir-cevheri:45,elektrik:3', 40000, 120, 65],
  ['aluminyum-ekstruzyon', 'Alüminyum profil', 'Metal', 'Ekstrüzyon tesisi', 'osb', 'aluminyum-profil', 3, 15, 'aluminyum:1.04,elektrik:1', 18000, 55],
  ['civata-fabrikasi', 'Bağlantı elemanı', 'Metal', 'Cıvata fabrikası', 'osb', 'civata', 2, 15, 'celik:1.1', 8000, 25],
  // Kimya ve ilaç (8)
  ['petrokimya', 'Temel kimya', 'Kimya', 'Kimya tesisi', 'osb', 'kimyasal', 15, 15, 'nafta:0.7', 40000, 120, 60],
  ['pvc-fabrikasi', 'PVC hammadde', 'Kimya', 'PVC tesisi', 'osb', 'pvc', 8, 15, 'kimyasal:1.2', 25000, 70],
  ['plastik-fabrikasi', 'Plastik ambalaj', 'Kimya', 'Plastik fabrikası', 'osb', 'plastik-ambalaj', 5, 15, 'pvc:1.1', 12000, 35],
  ['gubre-fabrikasi', 'Gübre', 'Kimya', 'Gübre fabrikası', 'osb', 'gubre', 15, 15, 'kimyasal:0.8', 20000, 55],
  ['deterjan-fabrikasi', 'Deterjan', 'Kimya', 'Deterjan fabrikası', 'osb', 'deterjan', 6, 15, 'kimyasal:0.9', 12000, 35],
  ['vet-ilac-fabrikasi', 'Veteriner ilacı', 'Kimya', 'Veteriner ilaç fabrikası', 'osb', 'vet-ilac', 0.6, 20, 'kimyasal:0.06', 30000, 80, 60],
  ['kozmetik-fabrikasi', 'Kozmetik', 'Kimya', 'Kozmetik fabrikası', 'osb', 'kozmetik', 0.8, 20, 'kimyasal:0.08,lavanta:0.02', 15000, 45],
  ['lastik-fabrikasi', 'Araç lastiği', 'Kimya', 'Lastik fabrikası', 'osb', 'lastik', 400, 15, 'kimyasal:0.008,celik:0.002', 30000, 90, 60],
  // Tekstil ve deri (13)
  ['iplik-fabrikasi', 'İplik', 'Tekstil', 'İplik fabrikası', 'osb', 'iplik', 3, 15, 'pamuk:1.15', 18000, 55],
  ['dokuma-fabrikasi', 'Kumaş dokuma', 'Tekstil', 'Dokuma fabrikası', 'osb', 'kumas', 2, 15, 'iplik:1.05', 22000, 65],
  ['denim-fabrikasi', 'Denim', 'Tekstil', 'Denim fabrikası', 'osb', 'denim', 1.5, 15, 'iplik:1.1,kimyasal:0.05', 25000, 70],
  ['tisort-atolyesi', 'Tişört konfeksiyon', 'Tekstil', 'Konfeksiyon atölyesi', 'osb', 'tisort', 4000, 15, 'kumas:0.0002', 6000, 30],
  ['gomlek-atolyesi', 'Gömlek konfeksiyon', 'Tekstil', 'Gömlek atölyesi', 'osb', 'gomlek', 1800, 15, 'kumas:0.00025', 6000, 30],
  ['kot-atolyesi', 'Kot pantolon', 'Tekstil', 'Kot atölyesi', 'osb', 'kot', 1400, 15, 'denim:0.0006', 7000, 32],
  ['havlu-fabrikasi', 'Havlu', 'Tekstil', 'Havlu fabrikası', 'osb', 'havlu', 3500, 15, 'iplik:0.0004', 8000, 30],
  ['hali-fabrikasi', 'Halı', 'Tekstil', 'Halı fabrikası', 'osb', 'hali', 600, 15, 'yun:0.002,iplik:0.001', 15000, 45],
  ['triko-atolyesi', 'Triko', 'Tekstil', 'Triko atölyesi', 'osb', 'triko', 1200, 15, 'yun:0.0005', 6000, 25],
  ['ev-tekstili-fabrikasi', 'Ev tekstili', 'Tekstil', 'Ev tekstili fabrikası', 'osb', 'ev-tekstili', 250, 15, 'kumas:0.004', 8000, 30],
  ['is-elbisesi-atolyesi', 'İş elbisesi', 'Tekstil', 'İş elbisesi atölyesi', 'osb', 'is-elbisesi', 700, 15, 'kumas:0.0006', 5000, 22],
  ['ayakkabi-fabrikasi', 'Ayakkabı', 'Tekstil', 'Ayakkabı fabrikası', 'osb', 'ayakkabi', 500, 15, 'deri:0.0007,kimyasal:0.0002', 10000, 38],
  ['canta-atolyesi', 'Deri çanta', 'Tekstil', 'Saraciye atölyesi', 'osb', 'canta', 250, 15, 'deri:0.0012', 5000, 22],
  // Mobilya (9)
  ['masa-atolyesi', 'Masa', 'Mobilya', 'Masa atölyesi', 'osb', 'masa', 60, 15, 'kereste:0.1,mdf:0.05', 6000, 25],
  ['sandalye-atolyesi', 'Sandalye', 'Mobilya', 'Sandalye atölyesi', 'osb', 'sandalye', 150, 15, 'kereste:0.04', 5000, 22],
  ['dolap-fabrikasi', 'Gardırop', 'Mobilya', 'Dolap fabrikası', 'osb', 'dolap', 25, 15, 'mdf:0.3', 9000, 32],
  ['kanepe-fabrikasi', 'Kanepe', 'Mobilya', 'Döşemeli mobilya fabrikası', 'osb', 'kanepe', 12, 15, 'kereste:0.2,kumas:0.02', 10000, 35],
  ['yatak-fabrikasi', 'Yatak', 'Mobilya', 'Yatak fabrikası', 'osb', 'yatak', 30, 15, 'kumas:0.012,celik:0.01', 9000, 32],
  ['mutfak-atolyesi', 'Mutfak dolabı', 'Mobilya', 'Mutfak atölyesi', 'osb', 'mutfak-dolabi', 4, 15, 'mdf:1.2,boya:0.01', 9000, 30],
  ['ofis-mobilya-fabrikasi', 'Ofis mobilyası', 'Mobilya', 'Ofis mobilyası fabrikası', 'osb', 'ofis-mobilyasi', 8, 15, 'mdf:0.6,celik-profil:0.02', 12000, 38],
  ['bahce-mobilya-atolyesi', 'Bahçe mobilyası', 'Mobilya', 'Bahçe mobilyası atölyesi', 'osb', 'bahce-mobilyasi', 50, 15, 'kereste:0.15', 5000, 20],
  ['kapi-fabrikasi', 'İç kapı', 'Mobilya', 'Kapı fabrikası', 'osb', 'kapi', 60, 15, 'mdf:0.08,kereste:0.03', 8000, 28],
  // Gıda ve içecek (25)
  ['un-fabrikasi', 'Un', 'Gıda', 'Un fabrikası', 'osb', 'un', 20, 15, 'bugday:1.3', 12000, 40],
  ['firin', 'Ekmek', 'Gıda', 'Endüstriyel fırın', 'ticari', 'ekmek', 3, 10, 'un:0.25', 3000, 15],
  ['makarna-fabrikasi', 'Makarna', 'Gıda', 'Makarna fabrikası', 'osb', 'makarna', 8, 15, 'un:1.05', 12000, 40],
  ['biskuvi-fabrikasi', 'Bisküvi', 'Gıda', 'Bisküvi fabrikası', 'osb', 'biskuvi', 4, 15, 'un:0.6,seker:0.3', 14000, 45],
  ['seker-fabrikasi', 'Şeker', 'Gıda', 'Şeker fabrikası', 'osb', 'seker', 15, 15, 'pancar:8', 35000, 100, 55],
  ['yag-fabrikasi', 'Ayçiçek yağı', 'Gıda', 'Yağ fabrikası', 'osb', 'aycicek-yagi', 5, 15, 'aycicegi:2.5', 14000, 45],
  ['zeytinyagi-fabrikasi', 'Zeytinyağı', 'Gıda', 'Zeytinyağı fabrikası', 'osb', 'zeytinyagi', 1, 15, 'zeytin:5', 9000, 30],
  ['mandira', 'Peynir', 'Gıda', 'Mandıra', 'osb', 'peynir', 1, 15, 'sut:9', 8000, 30],
  ['yogurt-tesisi', 'Yoğurt', 'Gıda', 'Süt ürünleri tesisi', 'osb', 'yogurt', 6, 15, 'sut:1.1', 8000, 30],
  ['salca-fabrikasi', 'Salça', 'Gıda', 'Salça fabrikası', 'osb', 'salca', 2, 15, 'domates:6', 9000, 30],
  ['cips-fabrikasi', 'Cips', 'Gıda', 'Cips fabrikası', 'osb', 'cips', 1, 15, 'patates:4,aycicek-yagi:0.2', 9000, 30],
  ['meyve-suyu-fabrikasi', 'Meyve suyu', 'Gıda', 'Meyve suyu fabrikası', 'osb', 'meyve-suyu', 6, 15, 'elma:0.8,narenciye:0.7', 12000, 40],
  ['cay-fabrikasi', 'Paket çay', 'Gıda', 'Çay fabrikası', 'osb', 'cay', 1.2, 15, 'cay-yaprak:4.5', 12000, 38],
  ['findik-ezmesi-fabrikasi', 'Fındık ezmesi', 'Gıda', 'Kakaolu krema tesisi', 'osb', 'findik-ezmesi', 0.8, 15, 'findik:0.4,seker:0.35,kakao:0.08', 14000, 45],
  ['konserve-fabrikasi', 'Konserve', 'Gıda', 'Konserve fabrikası', 'osb', 'konserve', 3, 15, 'sebze:1.2', 9000, 30],
  ['pekmezhane', 'Pekmez', 'Gıda', 'Pekmezhane', 'osb', 'pekmez', 1, 15, 'uzum:3', 4000, 15],
  ['dondurma-fabrikasi', 'Dondurma', 'Gıda', 'Dondurma fabrikası', 'osb', 'dondurma', 2, 15, 'sut:0.8,seker:0.2', 10000, 35],
  ['et-kombinasi', 'Et ürünleri', 'Gıda', 'Et kombinası', 'osb', 'sucuk', 0.4, 15, 'kirmizi-et:1.2', 18000, 55],
  ['tavuk-isleme', 'Tavuk işleme', 'Gıda', 'Tavuk işleme tesisi', 'osb', 'islenmis-tavuk', 2, 15, 'tavuk:1.3', 12000, 40],
  ['mama-fabrikasi', 'Evcil hayvan maması', 'Gıda', 'Mama fabrikası', 'osb', 'mama', 2, 15, 'tavuk:0.3,misir:0.5,pirinc:0.2', 14000, 45],
  ['bulgur-fabrikasi', 'Bulgur', 'Gıda', 'Bulgur fabrikası', 'osb', 'bulgur', 6, 15, 'bugday:1.25', 6000, 22],
  ['pirinc-paketleme', 'Paket pirinç', 'Gıda', 'Pirinç işleme tesisi', 'osb', 'pirinc-paket', 4, 15, 'pirinc:1.3', 6000, 22],
  ['lokumcu', 'Lokum', 'Gıda', 'Lokum imalathanesi', 'ticari', 'lokum', 0.4, 15, 'seker:0.7', 3000, 12],
  ['cikolata-fabrikasi', 'Çikolata', 'Gıda', 'Çikolata fabrikası', 'osb', 'cikolata', 0.8, 15, 'kakao:0.5,seker:0.4,sut:0.2', 15000, 45],
  ['kahve-kavurma', 'Kahve kavurma', 'Gıda', 'Kahve kavurma tesisi', 'osb', 'kavrulmus-kahve', 0.5, 15, 'kahve-cekirdegi:1.2', 7000, 25],
  ['su-tesisi', 'Şişe su', 'Gıda', 'Su dolum tesisi', 'kirsal', 'su', 25, 15, 'plastik-ambalaj:0.025', 9000, 30],
  // Enerji (6)
  ['ges', 'Güneş enerjisi', 'Enerji', 'Güneş santrali (GES)', 'kirsal', 'elektrik', 40, 15, '', 30000, 30],
  ['res', 'Rüzgâr enerjisi', 'Enerji', 'Rüzgâr santrali (RES)', 'kirsal', 'elektrik', 50, 15, '', 40000, 45, 55],
  ['hes', 'Hidroelektrik', 'Enerji', 'Hidroelektrik santrali (HES)', 'kirsal', 'elektrik', 80, 15, '', 70000, 80, 65],
  ['termik', 'Termik santral', 'Enerji', 'Kömür santrali', 'osb', 'elektrik', 120, 15, 'komur:0.45', 60000, 100, 60],
  ['biyokutle', 'Biyokütle enerjisi', 'Enerji', 'Biyokütle santrali', 'kirsal', 'elektrik', 25, 15, 'pelet:0.55', 20000, 40],
  ['rafineri', 'Rafineri', 'Enerji', 'Küçük rafineri', 'osb', 'akaryakit', 4, 15, 'nafta:0.9', 90000, 250, 75],
  // Otomotiv ve ticaret (10)
  ['rent-a-car', 'Rent a car', 'Otomotiv', 'Araç kiralama ofisi', 'ticari', 'h-arac-kiralama', 20, 10, 'akaryakit:0.0002', 12000, 30],
  ['galeri', 'Oto galeri', 'Otomotiv', 'İkinci el galeri', 'ticari', 'h-galeri', 1, 30, 'ikinci-el-arac:1', 3000, 12],
  ['bayi', 'Yetkili bayi', 'Otomotiv', 'Sıfır araç bayisi', 'ticari', 'h-bayi', 1, 30, 'sifir-arac:1', 15000, 40, 55],
  ['oto-servis', 'Oto servis', 'Otomotiv', 'Oto servis', 'ticari', 'h-oto-servis', 8, 10, 'yedek-parca:0.5', 4000, 15],
  ['oto-yikama', 'Oto yıkama', 'Otomotiv', 'Oto yıkama', 'ticari', 'h-oto-yikama', 40, 10, 'deterjan:0.0001', 1500, 6],
  ['otopark', 'Otopark', 'Otomotiv', 'Katlı otopark', 'ticari', 'h-otopark', 80, 10, '', 8000, 12],
  ['akaryakit-istasyonu', 'Akaryakıt istasyonu', 'Otomotiv', 'Akaryakıt istasyonu', 'ticari', 'h-akaryakit', 2, 10, 'akaryakit:1', 10000, 25],
  ['lastikci', 'Lastik satış', 'Otomotiv', 'Lastikçi', 'ticari', 'h-magaza', 10, 10, 'lastik:0.4', 2500, 8],
  ['yedek-parca-toptan', 'Yedek parça toptan', 'Otomotiv', 'Yedek parça deposu', 'ticari', 'h-magaza', 25, 10, 'yedek-parca:0.6', 4000, 12],
  ['hurdaci', 'Hurda toplama', 'Otomotiv', 'Hurdalık', 'kirsal', 'hurda', 4, 20, '', 2500, 10],
  // Lojistik (5)
  ['nakliye', 'Nakliye', 'Lojistik', 'Nakliye filosu', 'ticari', 'h-nakliye', 3, 15, 'akaryakit:0.12', 15000, 35],
  ['depoculuk', 'Depoculuk', 'Lojistik', 'Lojistik deposu', 'osb', 'h-depo', 3000, 15, 'elektrik:0.001', 12000, 25],
  ['kurye', 'Kurye', 'Lojistik', 'Kurye şirketi', 'ticari', 'h-kurye', 300, 10, 'akaryakit:0.0002', 3000, 15],
  ['hafriyat', 'Hafriyat', 'Lojistik', 'Hafriyat filosu', 'ticari', 'h-hafriyat', 12, 15, 'akaryakit:0.05', 12000, 30],
  ['vinc-kiralama', 'Vinç kiralama', 'Lojistik', 'Vinç parkı', 'ticari', 'h-vinc', 2, 15, 'akaryakit:0.1', 20000, 30],
  // İnşaat hizmetleri (3)
  ['iskele-kiralama', 'İskele kiralama', 'İnşaat hizmetleri', 'İskele deposu', 'ticari', 'h-iskele', 3000, 15, '', 6000, 10],
  ['mimarlik-ofisi', 'Mimarlık ofisi', 'İnşaat hizmetleri', 'Mimarlık ofisi', 'ticari', 'h-mimarlik', 0.06, 30, '', 3000, 18],
  ['emlak-ofisi', 'Emlak ofisi', 'İnşaat hizmetleri', 'Emlak ofisi', 'ticari', 'h-emlak', 0.15, 30, '', 1500, 8],
  // Turizm ve yeme-içme (9)
  ['otel', 'Otel', 'Turizm', 'Şehir oteli', 'ticari', 'h-otel', 40, 15, 'elektrik:0.02,toptan-gida:0.3', 50000, 80, 55],
  ['butik-otel', 'Butik otel', 'Turizm', 'Butik otel', 'ticari', 'h-otel', 12, 15, 'elektrik:0.02,toptan-gida:0.3', 15000, 25],
  ['pansiyon', 'Pansiyon', 'Turizm', 'Pansiyon', 'ticari', 'h-pansiyon', 12, 15, 'toptan-gida:0.2', 5000, 10],
  ['restoran', 'Restoran', 'Turizm', 'Restoran', 'ticari', 'h-restoran', 60, 10, 'toptan-gida:0.15', 5000, 18],
  ['kafe', 'Kafe', 'Turizm', 'Kafe', 'ticari', 'h-kafe', 150, 10, 'kavrulmus-kahve:0.00002,sut:0.0001', 2500, 9],
  ['catering', 'Catering', 'Turizm', 'Catering mutfağı', 'ticari', 'h-catering', 300, 10, 'toptan-gida:0.06', 5000, 20],
  ['tur-sirketi', 'Tur şirketi', 'Turizm', 'Seyahat acentesi', 'ticari', 'h-tur', 6, 15, 'akaryakit:0.01', 3000, 12],
  ['sinema', 'Sinema', 'Turizm', 'Sinema salonu', 'ticari', 'h-sinema', 200, 10, 'elektrik:0.001', 9000, 20],
  ['dugun-salonu', 'Düğün salonu', 'Turizm', 'Düğün salonu', 'ticari', 'h-dugun', 0.1, 30, 'toptan-gida:20', 9000, 15],
  // Perakende (9)
  ['market', 'Market', 'Perakende', 'Süpermarket', 'ticari', 'h-market', 300, 10, 'toptan-gida:0.25', 8000, 30],
  ['giyim-magazasi', 'Giyim mağazası', 'Perakende', 'Giyim mağazası', 'ticari', 'h-magaza', 40, 10, 'tisort:1,kot:0.5', 4000, 15],
  ['mobilya-magazasi', 'Mobilya mağazası', 'Perakende', 'Mobilya mağazası', 'ticari', 'h-mobilya-magaza', 3, 15, 'kanepe:0.3,masa:0.6,sandalye:1.5', 6000, 18],
  ['petshop', 'Pet shop', 'Perakende', 'Pet shop', 'ticari', 'h-petshop', 30, 10, 'mama:0.008', 2500, 9],
  ['kitabevi', 'Kitabevi', 'Perakende', 'Kitabevi', 'ticari', 'h-kitabevi', 60, 10, 'kitap:1.1', 2500, 8],
  ['kuyumcu', 'Kuyumcu', 'Perakende', 'Kuyumcu', 'ticari', 'h-kuyumcu', 2, 15, 'altin:9', 8000, 10],
  ['beyaz-esya-bayii', 'Beyaz eşya bayii', 'Perakende', 'Beyaz eşya mağazası', 'ticari', 'h-beyaz-esya-bayi', 4, 15, 'beyaz-esya:1', 5000, 15],
  ['elektronik-magazasi', 'Elektronik mağazası', 'Perakende', 'Elektronik mağazası', 'ticari', 'h-elektronik-magaza', 10, 15, 'elektronik:1', 5000, 15],
  ['oyuncakci', 'Oyuncakçı', 'Perakende', 'Oyuncak mağazası', 'ticari', 'h-magaza', 20, 10, 'oyuncak:1.8', 2500, 8],
  // Teknoloji ve medya (5)
  ['yazilim-sirketi', 'Yazılım şirketi', 'Teknoloji', 'Yazılım ofisi', 'ticari', 'h-yazilim', 12, 15, 'elektrik:0.002', 6000, 30],
  ['oyun-studyosu', 'Oyun stüdyosu', 'Teknoloji', 'Oyun stüdyosu', 'ticari', 'h-oyun', 90, 15, 'elektrik:0.0005', 8000, 30],
  ['veri-merkezi', 'Veri merkezi', 'Teknoloji', 'Veri merkezi', 'osb', 'h-veri', 60, 15, 'elektrik:0.3', 40000, 60, 60],
  ['e-ticaret', 'E-ticaret sitesi', 'Teknoloji', 'E-ticaret deposu', 'ticari', 'h-eticaret', 300, 10, 'karton:0.0003', 5000, 20],
  ['reklam-ajansi', 'Reklam ajansı', 'Teknoloji', 'Reklam ajansı', 'ticari', 'h-reklam', 0.4, 30, '', 3000, 15],
  // Sağlık, eğitim ve hizmet (11)
  ['veteriner-klinigi', 'Veteriner kliniği', 'Sağlık', 'Veteriner kliniği', 'ticari', 'h-vet', 10, 10, 'vet-ilac:0.002', 4000, 15],
  ['eczane', 'Eczane', 'Sağlık', 'Eczane', 'ticari', 'h-eczane', 40, 10, 'ilac:1', 3500, 10],
  ['poliklinik', 'Poliklinik', 'Sağlık', 'Poliklinik', 'ticari', 'h-klinik', 20, 10, 'ilac:0.3', 12000, 40, 55],
  ['ozel-hastane', 'Özel hastane', 'Sağlık', 'Özel hastane', 'ticari', 'h-hastane', 6, 10, 'ilac:2', 60000, 180, 60],
  ['dis-klinigi', 'Diş kliniği', 'Sağlık', 'Ağız ve diş sağlığı polikliniği', 'ticari', 'h-dis', 8, 10, 'ilac:0.2', 6000, 22],
  ['pastane', 'Pastane', 'Gıda', 'Pastane', 'ticari', 'h-pastane', 120, 10, 'un:0.0002,seker:0.0001,sut:0.0002,yumurta:0.002', 2500, 9],
  ['mali-musavirlik', 'Mali müşavirlik', 'Hizmet', 'Mali müşavirlik bürosu', 'ticari', 'h-musavirlik', 4, 10, '', 1500, 8],
  ['kurs-merkezi', 'Kurs merkezi', 'Eğitim', 'Kurs merkezi', 'ticari', 'h-kurs', 60, 15, '', 3000, 15],
  ['kres', 'Kreş', 'Eğitim', 'Kreş', 'ticari', 'h-kres', 30, 15, 'toptan-gida:0.1', 4000, 12],
  ['spor-salonu', 'Spor salonu', 'Hizmet', 'Spor salonu', 'ticari', 'h-spor', 150, 10, 'elektrik:0.0005', 5000, 15],
  ['kuafor', 'Kuaför', 'Hizmet', 'Kuaför salonu', 'ticari', 'h-kuafor', 25, 10, 'kozmetik:0.0003', 1500, 6],
  ['temizlik-sirketi', 'Temizlik şirketi', 'Hizmet', 'Temizlik şirketi', 'ticari', 'h-temizlik', 12, 15, 'deterjan:0.002', 2500, 12],
  ['guvenlik-sirketi', 'Güvenlik şirketi', 'Hizmet', 'Özel güvenlik şirketi', 'ticari', 'h-guvenlik', 10, 15, '', 4000, 20],
  ['kitap-yayinevi', 'Yayınevi', 'Hizmet', 'Yayınevi ve matbaa', 'osb', 'kitap', 800, 15, 'kagit:0.0004', 6000, 20],
  ['oyuncak-fabrikasi', 'Oyuncak', 'Hizmet', 'Oyuncak fabrikası', 'osb', 'oyuncak', 500, 15, 'plastik-ambalaj:0.0008', 7000, 25],
];

export const SECTORS: Sector[] = SECTOR_ROWS.map(([id, name, category, facility, site, output, batch, cycleMin, inp, setup, opex, rep]) => ({
  id, name, category, facility, site, output, batch, cycleMin,
  inputs: inp ? inp.split(',').map((x) => { const [sku, q] = x.split(':'); return { sku, qty: Number(q) }; }) : [],
  setupCost: TL(setup * 1000), opexDay: TL(opex * 1000), minReputation: rep ?? 0,
}));
export const SECTOR = Object.fromEntries(SECTORS.map((s) => [s.id, s])) as Record<string, Sector>;

/**
 * Denge kalibrasyonu (modül yüklenirken bir kez, deterministik):
 * 1) Her ürünün fiyatı, onu üreten en pahalı tarifin girdi maliyetinin en az 1,45 katı olur (katma değer kuralı).
 *    Oyunda üreticisi olmayan girdiler ithal fiyatla (×1,2), diğerleri taban fiyatla hesaplanır.
 * 2) Parti miktarı, birinci seviye tesis kurulumunu hedef sürede (büyük tesislerde daha uzun) amorti edecek şekilde ayarlanır.
 * 3) Dünya günlük talebi, en az 12 birinci seviye tesisin günlük üretimini karşılayacak kadar olur.
 */
export const PAYBACK_TARGET_DAYS = (setup: number) => Math.round(24 + 8 * Math.log10(Math.max(1, setup / TL(1_000_000))));
(function calibrate() {
  const produced = new Set(SECTORS.map((x) => x.output));
  const eff = (id: string) => (produced.has(id) ? SKU[id].basePrice : Math.round(SKU[id].basePrice * 1.2));
  for (let pass = 0; pass < 12; pass++) {
    let changed = false;
    for (const x of SECTORS) {
      if (!x.inputs.length) continue;
      const cost = x.inputs.reduce((a, i) => a + i.qty * eff(i.sku), 0);
      const min = Math.ceil((cost * 1.45) / 100) * 100;
      if (SKU[x.output].basePrice < min) { SKU[x.output].basePrice = min; changed = true; }
    }
    if (!changed) break;
  }
  for (const x of SECTORS) {
    const unitMargin = SKU[x.output].basePrice - x.inputs.reduce((a, i) => a + i.qty * eff(i.sku), 0);
    const cpd = 3600 / cycleSeconds(x.cycleMin);
    const needDay = x.setupCost / PAYBACK_TARGET_DAYS(x.setupCost) + x.opexDay;
    const raw = needDay / (unitMargin * cpd);
    const mag = Math.pow(10, Math.floor(Math.log10(raw)) - 1);
    x.batch = Math.max(mag, Math.round(raw / mag) * mag);
    x.batch = Number(x.batch.toPrecision(3));
  }
  for (const k of SKUS) {
    const maxDay = Math.max(0, ...SECTORS.filter((x) => x.output === k.id).map((x) => x.batch * (3600 / cycleSeconds(x.cycleMin))));
    k.dailyDemand = Math.max(k.dailyDemand, Math.round(maxDay * 12));
  }
})();
export const SECTOR_CATEGORIES = [...new Set(SECTORS.map((s) => s.category))];

export const SITE_NAMES: Record<SiteType, string> = { osb: 'Organize sanayi', kirsal: 'Kırsal arazi', ticari: 'Ticari dükkân' };
export const MAX_FACILITY_LEVEL = 5;
export const MAX_RESEARCH_LEVEL = 5;
export const IMPORT_MARKUP = 1.2; // ithalat/toptan alış: taban fiyatın %120'si
export const OWN_PARCEL_OPEX = 0.7; // kendi sanayi parselinde kira yok: gider %30 düşük
export const FACILITY_DEPRECIATION_DAY = 0.0008; // günlük amortisman oranı
export const FACILITY_SALVAGE = 0.6; // tesis kapatılınca defter değerinin %60'ı geri alınır

/** Seviye: kapasite çarpanı; yükseltme maliyeti. */
export const levelCapacity = (level: number) => 1 + (level - 1) * 0.6;
export const upgradeCost = (s: Sector, toLevel: number) => Math.round((s.setupCost * 0.55 * (toLevel - 1)) / 100) * 100;
/** Ar-Ge: kategori bazında; her seviye +%8 çıktı ve −%3 girdi. */
export const researchCost = (level: number) => TL(1_500_000) * (level + 1) * (level + 1);
export const researchOutput = (level: number) => 1 + 0.08 * level;
export const researchInput = (level: number) => clamp(1 - 0.03 * level, 0.8, 1);

/** Döngü başına üretim ve girdi ihtiyacı. */
export function cycleSpec(s: Sector, level: number, research: number) {
  const out = s.batch * levelCapacity(level) * researchOutput(research);
  const inputs = s.inputs.map((i) => ({ sku: i.sku, qty: i.qty * out * researchInput(research) }));
  return { out, inputs };
}

/**
 * Dünya pazarı fiyatı: bugün satılan miktar, günlük talebe yaklaştıkça fiyat düşer (%110 → %50).
 * Satılan miktarın ortalama fiyatı, başlangıç ve bitiş fiyatının ortalamasıdır (kademeli düşüş).
 */
export function priceFactor(soldToday: number, dailyDemand: number) {
  return clamp(1.1 - 0.6 * (soldToday / Math.max(1e-9, dailyDemand)), 0.5, 1.1);
}
export function saleQuote(sku: Sku, soldToday: number, qty: number) {
  const f0 = priceFactor(soldToday, sku.dailyDemand), f1 = priceFactor(soldToday + qty, sku.dailyDemand);
  const unit = Math.round(sku.basePrice * (f0 + f1) / 2);
  return { unit, total: Math.round(unit * qty), factorNow: f0, factorAfter: f1 };
}
export const importPrice = (sku: Sku) => Math.round(sku.basePrice * IMPORT_MARKUP);

/** Kurulumdan sonra bir döngünün brüt katkısı (taban fiyatla) — arayüzde "tahmini kâr" için. */
export function sectorEconomics(s: Sector, level = 1, research = 0) {
  const { out, inputs } = cycleSpec(s, level, research);
  const revenue = out * SKU[s.output].basePrice;
  const inputCost = inputs.reduce((a, i) => a + i.qty * importPrice(SKU[i.sku]), 0);
  const cyclesPerDay = 3600 / cycleSeconds(s.cycleMin); // 1 oyun günü = 1 gerçek saat
  const dayGross = (revenue - inputCost) * cyclesPerDay;
  const opex = s.opexDay * (level === 1 ? 1 : 1 + (level - 1) * 0.35);
  return { outPerCycle: out, revenuePerCycle: Math.round(revenue), inputCostPerCycle: Math.round(inputCost), cyclesPerDay, dayNet: Math.round(dayGross - opex), paybackDays: dayGross - opex > 0 ? Math.round(s.setupCost / (dayGross - opex)) : null };
}
export const facilityOpex = (s: Sector, level: number, ownParcel: boolean) => Math.round(s.opexDay * (1 + (level - 1) * 0.35) * (ownParcel ? OWN_PARCEL_OPEX : 1));
