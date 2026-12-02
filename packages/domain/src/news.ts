/**
 * Ülke haberleri ve afetler: imar kararları, yatırımlar, afetler ve ekonomi haberleri bölgesel piyasayı etkiler.
 * Her haber belli bir süre yürürlükte kalır ve kapsadığı yerde arsa fiyatını, daire değerini, alıcı talebini,
 * inşaat maliyetini ve (ekonomi haberlerinde) kredi faizini çarpan olarak değiştirir. Afetler ayrıca bölgedeki tesis ve şantiyelere hasar verir.
 * Oyun dengesi içindir; gerçek olaylara ya da kişilere gönderme yapmaz.
 */
export type NewsScope = 'district' | 'city' | 'country';
export type NewsCat = 'imar' | 'yatirim' | 'afet' | 'ekonomi' | 'altyapi';
/** Yüzde aralığı: [en az, en çok] (ör. [8, 15] = %8–15 artış; negatif = düşüş). */
type Pct = [number, number];
export interface NewsDef {
  id: string; cat: NewsCat; icon: string; scope: NewsScope; weight: number; /** yürürlük süresi, dakika (1 saat = 1 oyun günü) */ minutes: [number, number];
  land?: Pct; sale?: Pct; demand?: Pct; build?: Pct; /** yıllık kredi faizine eklenen puan (ör. [2,4] = +2–4 puan) */ rate?: Pct;
  /** bölgedeki tesis ve şantiyelere hasar: defter değerinin yüzdesi */ damage?: Pct;
  title: string; body: string; /** oyuncuya öneri */ tip: string;
}
export const NEWS = { slotMs: 8 * 60_000, chance: 0.85, startCount: 5, maxActive: 14, playerCityShare: 0.6, clampLo: 0.55, clampHi: 1.7, keepDays: 7 } as const;
export const NEWS_CAT: Record<NewsCat, { name: string; color: string }> = {
  imar: { name: 'İmar ve planlama', color: '#c9a227' }, yatirim: { name: 'Yatırım', color: '#1f9d6b' }, afet: { name: 'Afet', color: '#d64545' },
  ekonomi: { name: 'Ekonomi ve finans', color: '#3b82c4' }, altyapi: { name: 'Altyapı', color: '#8f74d6' },
};
// {yer} = ilçe / şehir / ülke adı
export const NEWS_DEFS: NewsDef[] = [
  // ---- imar ve planlama ----
  { id: 'imar-plani', cat: 'imar', icon: '📐', scope: 'district', weight: 9, minutes: [120, 300], land: [14, 30], sale: [3, 8], demand: [3, 8], title: '{yer}: yeni imar planı onaylandı', body: 'Belediye meclisi yeni uygulama imar planını onayladı; yapılaşma hakları genişledi.', tip: 'Bölgede arsan varsa değeri arttı: satmak ya da proje başlatmak için iyi zaman. Almak isteyenler için fiyat yükseldi.' },
  { id: 'imar-iptali', cat: 'imar', icon: '⚖️', scope: 'district', weight: 4, minutes: [90, 240], land: [-18, -9], sale: [-4, -1], title: '{yer}: mahkeme imar planını iptal etti', body: 'İdare mahkemesi plan değişikliğini iptal etti; yeni ruhsatlar askıda.', tip: 'Arsa fiyatları geçici olarak düştü: uzun vadeli düşünenler için alım fırsatı.' },
  { id: 'kentsel-donusum', cat: 'imar', icon: '🏚', scope: 'district', weight: 6, minutes: [120, 300], land: [8, 16], demand: [5, 10], sale: [2, 6], title: '{yer}: kentsel dönüşüm alanı ilan edildi', body: 'Riskli yapıların yenilenmesi için dönüşüm alanı ilan edildi; yeni konuta talep arttı.', tip: 'Yapılı parselleri alıp yenilemek için uygun dönem.' },
  { id: 'emsal-artisi', cat: 'imar', icon: '🏙', scope: 'district', weight: 4, minutes: [90, 240], land: [10, 20], title: '{yer}: emsal artışı kararı', body: 'Plan notlarıyla kat yüksekliği ve emsal hakları artırıldı.', tip: 'İmarlı arsa sahipleri kazançlı; satış ya da proje için değerlendir.' },
  { id: 'sit-alani', cat: 'imar', icon: '🏺', scope: 'district', weight: 3, minutes: [120, 300], land: [-16, -8], build: [4, 9], title: '{yer}: kazıda tarihî kalıntı bulundu, sit kararı', body: 'Koruma kurulu bölgenin bir kısmını sit alanı ilan etti; inşaat izinleri zorlaştı.', tip: 'Bölgede yeni projeye girmeden önce bekle; maliyetler yükseldi.' },
  // ---- yatırım ----
  { id: 'metro', cat: 'yatirim', icon: '🚇', scope: 'district', weight: 6, minutes: [150, 360], land: [10, 18], sale: [6, 12], demand: [5, 10], title: '{yer}: metro hattı müjdesi', body: 'Yeni metro hattının güzergâhı açıklandı; istasyon çevresinde talep patladı.', tip: 'Bölgedeki daireler daha pahalıya satılır; satış fiyatlarını güncelle.' },
  { id: 'universite', cat: 'yatirim', icon: '🎓', scope: 'district', weight: 4, minutes: [150, 360], sale: [4, 8], demand: [6, 12], title: '{yer}: yeni üniversite kampüsü', body: 'Kampüs yatırımı onaylandı; öğrenci ve personel konutuna talep artıyor.', tip: 'Küçük daireler ve kiralık konut için fırsat.' },
  { id: 'hastane', cat: 'yatirim', icon: '🏥', scope: 'district', weight: 4, minutes: [150, 360], sale: [3, 7], demand: [4, 8], land: [4, 9], title: '{yer}: şehir hastanesi açılıyor', body: 'Bölgeye büyük sağlık yatırımı geliyor.', tip: 'Çevredeki arsa ve dairelerin değeri arttı.' },
  { id: 'fabrika', cat: 'yatirim', icon: '🏭', scope: 'city', weight: 5, minutes: [180, 420], demand: [5, 10], sale: [3, 6], land: [3, 7], title: '{yer}: büyük fabrika yatırımı', body: 'Binlerce kişiye iş sağlayacak üretim tesisi için temel atıldı.', tip: 'Şehirde konut talebi artıyor; projelerini hızlandır.' },
  { id: 'turizm', cat: 'yatirim', icon: '🏖', scope: 'city', weight: 4, minutes: [150, 360], sale: [4, 9], land: [5, 10], title: '{yer}: turizm teşvik bölgesi', body: 'Şehir turizm teşvik kapsamına alındı; yatırımcı ilgisi yükseldi.', tip: 'Arsa ve daire fiyatları yükseldi.' },
  { id: 'yabanci-yatirim', cat: 'yatirim', icon: '🌍', scope: 'city', weight: 4, minutes: [120, 300], sale: [4, 9], demand: [3, 7], title: '{yer}: yabancı yatırımcı ilgisi', body: 'Uluslararası fonlar şehirde toplu konut alımına başladı.', tip: 'Satılık dairelerin daha hızlı ve pahalıya gider.' },
  { id: 'goc', cat: 'yatirim', icon: '🧳', scope: 'city', weight: 4, minutes: [150, 360], demand: [6, 12], sale: [3, 7], title: '{yer}: nüfus hızla artıyor', body: 'Şehre göç hızlandı; konut arzı talebi karşılamıyor.', tip: 'Talep yüksek: fiyatları yukarı çekebilirsin.' },
  // ---- altyapı ----
  { id: 'otoyol', cat: 'altyapi', icon: '🛣', scope: 'city', weight: 4, minutes: [180, 420], land: [5, 10], sale: [2, 5], title: '{yer}: yeni otoyol bağlantısı', body: 'Otoyol ve bağlantı yolları ihalesi sonuçlandı.', tip: 'Şehir genelinde arsa değerleri yükseldi.' },
  { id: 'havalimani', cat: 'altyapi', icon: '✈️', scope: 'city', weight: 2, minutes: [180, 420], land: [6, 12], demand: [3, 7], title: '{yer}: havalimanı yatırımı', body: 'Yeni havalimanı projesi açıklandı.', tip: 'Arsa fiyatları ve talep yükseldi.' },
  { id: 'elektrik-kesintisi', cat: 'altyapi', icon: '🔌', scope: 'city', weight: 6, minutes: [30, 75], demand: [-6, -3], build: [3, 7], title: '{yer}: geniş çaplı elektrik kesintisi', body: 'Trafo arızası nedeniyle şehrin büyük bölümüne elektrik verilemiyor; şantiyeler jeneratörle çalışıyor.', tip: 'Kısa sürer: yeni işe başlamak için kesintinin bitmesini bekle.' },
  { id: 'su-kesintisi', cat: 'altyapi', icon: '🚱', scope: 'city', weight: 4, minutes: [30, 90], demand: [-5, -2], build: [2, 5], title: '{yer}: ana isale hattı patladı, su kesik', body: 'Onarım sürerken şantiyelere su tankerle taşınıyor.', tip: 'Kısa süreli; maliyetler geçici olarak arttı.' },
  { id: 'dogalgaz', cat: 'altyapi', icon: '🔥', scope: 'district', weight: 3, minutes: [150, 360], sale: [3, 6], demand: [3, 6], title: '{yer}: doğal gaz ve altyapı yenilendi', body: 'Bölgenin altyapısı baştan sona yenilendi.', tip: 'Daireler daha değerli.' },
  // ---- afetler ----
  { id: 'deprem', cat: 'afet', icon: '🌋', scope: 'city', weight: 3, minutes: [180, 420], sale: [-18, -8], land: [-14, -6], demand: [-20, -10], build: [4, 10], damage: [1, 4], title: '{yer}: şiddetli deprem', body: 'Deprem şehri sarstı; bazı binalar yıkıldı, pek çok yapıda hasar var. Yapı denetimleri sıkılaştırıldı.', tip: 'Tesis ve şantiyelerin hasar gördüyse onarım gideri yazıldı. Fiyatlar düştü: alım için fırsat, satış için kötü zaman.' },
  { id: 'artci', cat: 'afet', icon: '🫨', scope: 'city', weight: 3, minutes: [60, 150], sale: [-6, -3], demand: [-8, -4], title: '{yer}: orta şiddette deprem korkuttu', body: 'Can kaybı yok; vatandaşlar geceyi dışarıda geçirdi.', tip: 'Talep kısa süre düşük; panik satışı yapma.' },
  { id: 'sel', cat: 'afet', icon: '🌊', scope: 'district', weight: 6, minutes: [90, 240], sale: [-10, -5], land: [-10, -4], demand: [-8, -4], damage: [0.5, 2], title: '{yer}: sel ve su baskını', body: 'Aşırı yağış dereleri taşırdı; bodrum katlar ve şantiyeler su altında.', tip: 'Bölgedeki varlıkların hasar görmüş olabilir. Fiyatlar geçici olarak düştü.' },
  { id: 'orman-yangini', cat: 'afet', icon: '🔥', scope: 'district', weight: 5, minutes: [90, 240], land: [-12, -6], sale: [-5, -2], title: '{yer}: orman yangını', body: 'Yangın rüzgârın etkisiyle yerleşim alanlarına yaklaştı; ekipler müdahale ediyor.', tip: 'Arsa fiyatları düştü; yangın sönünce toparlanır.' },
  { id: 'sanayi-yangini', cat: 'afet', icon: '🧯', scope: 'district', weight: 4, minutes: [60, 180], demand: [-5, -2], damage: [0.5, 2.5], title: '{yer}: sanayi sitesinde büyük yangın', body: 'Yangın çevredeki iş yerlerine sıçradı.', tip: 'Bölgedeki tesislerin hasar gördüyse onarım gideri yazıldı.' },
  { id: 'heyelan', cat: 'afet', icon: '⛰', scope: 'district', weight: 3, minutes: [120, 300], land: [-15, -8], build: [3, 8], damage: [0.3, 1.5], title: '{yer}: heyelan', body: 'Yamaçta toprak kayması oldu; bazı yapılar tahliye edildi, zemin etütleri zorunlu tutuldu.', tip: 'Eğimli arsalarda maliyet arttı; arsa fiyatları düştü.' },
  { id: 'firtina', cat: 'afet', icon: '🌪', scope: 'city', weight: 4, minutes: [45, 120], build: [3, 7], damage: [0.2, 1], title: '{yer}: fırtına ve hortum', body: 'Çatılar uçtu, vinçler devrildi; şantiyelerde çalışma durdu.', tip: 'Kısa sürer; şantiyelerin küçük hasar almış olabilir.' },
  { id: 'kar', cat: 'afet', icon: '❄️', scope: 'city', weight: 4, minutes: [60, 180], build: [4, 9], demand: [-4, -2], title: '{yer}: yoğun kar ve don', body: 'Ulaşım aksadı; beton dökümü ve dış cephe işleri yavaşladı.', tip: 'İnşaat maliyeti geçici olarak arttı.' },
  { id: 'kuraklik', cat: 'afet', icon: '🏜', scope: 'city', weight: 3, minutes: [150, 360], land: [-6, -3], title: '{yer}: kuraklık alarmı', body: 'Barajlardaki su seviyesi kritik düzeye indi; tarımsal sulama kısıtlandı.', tip: 'Tarım arazisi fiyatları baskı altında.' },
  { id: 'salgin', cat: 'afet', icon: '🦠', scope: 'country', weight: 2, minutes: [180, 420], demand: [-12, -6], sale: [-5, -2], title: '{yer}: salgın önlemleri', body: 'Salgın nedeniyle kısıtlamalar getirildi; alıcılar kararlarını erteliyor.', tip: 'Satışlar yavaşlar; nakdini koru.' },
  { id: 'bina-cokmesi', cat: 'afet', icon: '🧱', scope: 'district', weight: 3, minutes: [90, 240], sale: [-7, -3], demand: [-6, -3], build: [3, 7], title: '{yer}: eski bina çöktü', body: 'Bakımsız bir bina çöktü; bölgedeki tüm şantiyelerde denetim başlatıldı.', tip: 'Kaliteli inşaat yapanlar öne çıkar; denetim maliyeti arttı.' },
  // ---- ekonomi ve finans ----
  { id: 'faiz-indirimi', cat: 'ekonomi', icon: '📉', scope: 'country', weight: 5, minutes: [180, 420], demand: [6, 12], sale: [3, 6], rate: [-4, -2], title: '{yer}: merkez bankası faiz indirdi', body: 'Politika faizi düştü; konut kredisi ucuzladı.', tip: 'Kredi çekmek için uygun dönem; talep de arttı.' },
  { id: 'faiz-artisi', cat: 'ekonomi', icon: '📈', scope: 'country', weight: 5, minutes: [180, 420], demand: [-12, -6], sale: [-5, -2], rate: [2, 5], title: '{yer}: merkez bankası faiz artırdı', body: 'Politika faizi yükseldi; krediler pahalandı, alıcılar bekliyor.', tip: 'Yeni kredi pahalı; satışlar yavaşlar.' },
  { id: 'konut-kampanyasi', cat: 'ekonomi', icon: '🏦', scope: 'country', weight: 4, minutes: [150, 360], demand: [8, 15], title: '{yer}: düşük faizli konut kredisi kampanyası', body: 'Kamu bankaları ilk evini alacaklara özel kampanya başlattı.', tip: 'Satılık dairen varsa tam zamanı.' },
  { id: 'malzeme-zammi', cat: 'ekonomi', icon: '🧱', scope: 'country', weight: 5, minutes: [150, 360], build: [5, 12], title: '{yer}: çimento ve demire zam', body: 'Üreticiler enerji maliyetlerini gerekçe göstererek fiyat artırdı.', tip: 'Yeni proje maliyetleri yükseldi; acele etmiyorsan bekle.' },
  { id: 'malzeme-indirimi', cat: 'ekonomi', icon: '🏗', scope: 'country', weight: 4, minutes: [150, 360], build: [-9, -4], title: '{yer}: inşaat malzemesinde ithalat kolaylığı', body: 'Gümrük vergileri düşürüldü; malzeme fiyatları geriledi.', tip: 'Proje başlatmak için ucuz dönem.' },
  { id: 'kur-soku', cat: 'ekonomi', icon: '💱', scope: 'country', weight: 4, minutes: [120, 300], build: [5, 10], sale: [2, 5], land: [2, 6], title: '{yer}: kurda sert hareket', body: 'Döviz kuru hızla yükseldi; ithal girdiler pahalandı, gayrimenkul güvenli liman görüldü.', tip: 'Maliyetler arttı ama taşınmaz değerleri de yükseliyor.' },
  { id: 'vergi-indirimi', cat: 'ekonomi', icon: '🧾', scope: 'country', weight: 4, minutes: [150, 360], demand: [5, 10], title: '{yer}: konutta KDV ve tapu harcı indirimi', body: 'Geçici vergi indirimi yürürlüğe girdi.', tip: 'Alıcılar harekete geçti; satış için iyi dönem.' },
  { id: 'durgunluk', cat: 'ekonomi', icon: '🥶', scope: 'country', weight: 3, minutes: [180, 420], demand: [-10, -5], sale: [-6, -3], land: [-6, -3], title: '{yer}: ekonomide durgunluk sinyali', body: 'Büyüme verileri beklentinin altında kaldı; piyasada temkinli hava var.', tip: 'Fiyatlar düşerken alım yapan, toparlanmada kazanır.' },
  { id: 'buyume', cat: 'ekonomi', icon: '🚀', scope: 'country', weight: 3, minutes: [180, 420], demand: [5, 10], sale: [3, 6], land: [3, 6], title: '{yer}: ekonomi beklentilerin üzerinde büyüdü', body: 'Güçlü büyüme verisi piyasaları hareketlendirdi.', tip: 'Talep ve fiyatlar yükseliyor.' },
];
export const NEWS_DEF = Object.fromEntries(NEWS_DEFS.map((d) => [d.id, d])) as Record<string, NewsDef>;

export interface NewsFx { land: number; sale: number; demand: number; build: number; rate: number }
export const NO_FX: NewsFx = { land: 1, sale: 1, demand: 1, build: 1, rate: 0 };
const pick = (p: Pct | undefined, r: () => number) => (p ? Math.round((p[0] + (p[1] - p[0]) * r()) * 10) / 10 : 0);
/** Bir haberin somut etkisini (yüzde olarak) ve süresini zarla belirler. */
export function rollNews(d: NewsDef, r: () => number) {
  return { minutes: Math.round(d.minutes[0] + (d.minutes[1] - d.minutes[0]) * r()), land: pick(d.land, r), sale: pick(d.sale, r), demand: pick(d.demand, r), build: pick(d.build, r), rate: pick(d.rate, r), damage: pick(d.damage, r) };
}
/** Üst üste binen haberlerin birleşik çarpanı (aşırı uçlar sınırlanır). */
export function combineFx(list: { land: number; sale: number; demand: number; build: number; rate: number }[]): NewsFx {
  const c = (v: number) => Math.min(NEWS.clampHi, Math.max(NEWS.clampLo, v));
  let land = 1, sale = 1, demand = 1, build = 1, rate = 0;
  for (const e of list) { land *= 1 + e.land / 100; sale *= 1 + e.sale / 100; demand *= 1 + e.demand / 100; build *= 1 + e.build / 100; rate += e.rate; }
  return { land: c(land), sale: c(sale), demand: c(demand), build: c(build), rate: Math.min(8, Math.max(-6, rate)) };
}
