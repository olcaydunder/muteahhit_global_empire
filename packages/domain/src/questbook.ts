/**
 * Görev defteri: oyunu baştan sona öğreten eğitim zinciri + her sektör, ülke, semt ve hedef için kariyer görevleri.
 * Her görev bir "ders" içerir (ne öğretir, nasıl yapılır). İlerleme sunucuda sayılır (istemci beyan etmez).
 */
import { COUNTRIES, DISTRICTS, CITIES, LAYOUTS, FINISHES, CONTRACTORS, CONCRETE } from './catalog';
import { SECTORS, SECTOR_CATEGORIES, SITE_NAMES, SKU, cycleSeconds } from './sectors';
import { STAFF_ROLES } from './staff';
import { FIELD_CROPS, ORCHARDS, LAND } from './land';
import { PROVINCES } from './provinces';
import { EXAMS } from './professions';

const TL = (v: number) => Math.round(v * 100);
const fmt = (minor: number) => `${Math.round(minor / 100).toLocaleString('tr-TR')} ₺`;

export interface QuestDef {
  id: string; chapter: string; order: number; title: string; lesson: string;
  metric: string; target: number; reward: number; after?: string; go?: string;
}

// ---------------- 1. Eğitim zinciri (sırayla açılır) ----------------
type T = [string, string, string, string, number, number, string?];
// [id, başlık, ders, ölçüt, hedef, ödül TL, ekran]
const TUTORIAL: T[] = [
  ['t-giris', 'Hoş geldin, müteahhit', 'Bu oyunda bir inşaat şirketi yönetiyorsun. Amaç: arsa alıp imara uygun bina yapmak, daireleri kârla satmak, sonra sanayiye, kamu ihalelerine ve 30 ülkeye büyümek. Üst çubukta Nakit (kasadaki para), Borç (kredi + ödenmemiş hakediş) ve Net varlık (sahip olduğun her şey eksi borçların) görünür. İlk günlük ödülünü Görevler ekranından al.', 'loginDays', 1, 50_000, 'gorev'],
  ['t-harita', 'Haritayı tanı', 'Harita ekranı gerçek şehir haritasıdır; Türkiye’de 81 ilin hepsinde arsa alabilirsin. Yeşil kutular satılık parsellerdir, turuncu çerçeve semtleri gösterir. Bir semt adına dokununca harita oraya uçar. Parsele dokununca sağda alanı, KAKS/TAKS, en fazla kat ve fiyat görünür. Ucuz ve düz arsalar ilk proje için idealdir; Yenivadi yeni başlayanlara uygundur.', 'parcelsBought', 1, 150_000, 'harita'],
  ['t-proje', 'İlk projeni oluştur', 'Satın aldığın parsele dokun ve "Bu arsada proje başlat" de. Proje taslak olarak açılır. Sanayi parsellerine konut yapılamaz; onlar fabrika içindir.', 'projects', 1, 100_000, 'harita'],
  ['t-imar', 'İmar kurallarını öğren', 'Tasarım sekmesinde KAKS (emsal) toplam inşaat alanını, TAKS taban oturumunu sınırlar. Emsal = arsa alanı × KAKS; taban = arsa alanı × TAKS. Çekme mesafeleri (ön 5 m, arka ve yanlar 3 m) bina izini daraltır. Kat sınırını aşan, emsali taşan veya C20 beton seçilen tasarım ruhsat alamaz. Göstergeler yeşilse tasarım uygundur.', 'src:permit', 1, 150_000, 'projeler'],
  ['t-ruhsat', 'Ruhsatı bekle', 'Ruhsat başvurusu proje ve etüt bedelini kasadan alır ve 15 saniye sürer. Mimar çalıştırırsan süre ve bedel düşer. Ruhsat çıkınca Şantiye sekmesinden inşaatı başlatırsın.', 'src:land-to-wip', 1, 150_000, 'projeler'],
  ['t-hakedis', 'Hakedişi anla', 'İnşaat iş kalemlerine (WBS) bölünür: kurulum, hafriyat, temel, katlar, çatı, duvar, tesisat, cephe, ince işler, peyzaj, kontrol. Her kalem bitince taşerona hakediş kasadan ödenir. Nakit yetmezse hakediş borca yazılır ve şantiye durur; Finans ekranından borcu ödeyince devam eder. 5 iş kalemini tamamla.', 'src:hakedis', 5, 200_000, 'projeler'],
  ['t-teslim', 'Binayı bitir', 'Tüm kalemler bitince bina kalite kontrolünden geçer. Kalite; taşeron, beton sınıfı, bitiş kalitesi ve şantiye şefine bağlıdır ve daire fiyatını %75–132 arası etkiler. Bina bitince maliyet net m²’ye göre dairelere dağıtılır.', 'delivered', 1, 500_000, 'projeler'],
  ['t-fiyat', 'Daireleri fiyatla', 'Satış sekmesinde her dairenin piyasa değeri ve maliyeti yazar. "Piyasa", "+%5", "−%5" düğmeleriyle ilan fiyatlarını ayarla. Pahalı fiyat daha çok kâr ama daha zor satış demektir.', 'src:sale', 1, 300_000, 'projeler'],
  ['t-musteri', 'Müşteriyle pazarlık', 'Satışa açınca her 10 saniyede bir müşteri gelir, en çok 5 kişi bekler, her biri 10 dakika durur. "Görüş" deyip pazarlığa girersin (aynı anda en çok 3). Müşterinin bütçe aralığı görünür ama gerçek bütçesi gizlidir; çok yüksek karşı teklif görüşmeyi bitirebilir. Aynı fiyatı tekrar söylemek sonucu değiştirmez. 3 daire sat.', 'src:sale', 3, 400_000, 'projeler'],
  ['t-finans', 'Finansı oku', 'Finans ekranında bilanço (aktif = pasif + özkaynak) ve gelir tablosu vardır. Kredi gelir değildir, anapara ödemesi gider değildir; faiz ise her oyun günü (gerçek 1 saat) gider yazılır. Ofis gideri de günlük kesilir. Bir kez kredi kullan.', 'src:loan-draw', 1, 150_000, 'finans'],
  ['t-borc', 'Borcunu kapat', 'Krediyi erken öde: faiz biter, net varlığın korunur. Önce birikmiş faiz, sonra anapara kapanır.', 'src:loan-repay', 1, 150_000, 'finans'],
  ['t-ekip', 'İlk elemanını al', 'Ekip ekranında satış danışmanı, mimar ve şantiye şefi adayları her oyun günü yenilenir. Beceri yüksekse maaş da yüksektir. Danışman pazarlığı kolaylaştırır, mimar ruhsatı hızlandırır, şantiye şefi inşaatı hızlandırır ve kaliteyi yükseltir.', 'employees', 1, 200_000, 'ekip'],
  ['t-ekip3', 'Üç rolü doldur', 'Her rolden en az bir kişi çalıştır. Rol başına en fazla 3 kişi olur; ikinci ve üçüncü kişi azalan katkıyla ekler. Maaşlar her gün ödenir, çıkarırken 3 günlük tazminat verilir.', 'employees', 3, 400_000, 'ekip'],
  ['t-yetki', 'Satışı danışmana devret', 'Satış sekmesindeki "Satış yetkisi" ile danışman bekleyen müşterilerle senin yerine görüşür. İlan fiyatından başlar, belirlediğin alt sınırın altına inmez. Sen yokken de satış devam eder.', 'autoSold', 1, 300_000, 'projeler'],
  ['t-kira', 'Kira geliri kur', 'Satılmamış daireyi "Kirala" ile kiraya ver; her oyun günü kira geliri gelir. Kiradaki daire satılamaz; "Boşalt" deyince yeniden satılabilir.', 'rented', 1, 200_000, 'projeler'],
  ['t-ikinci', 'İkinci projeye başla', 'Merkez ülkende aynı anda 3 proje yürütebilirsin; her teslim sınırı artırır. Farklı semtler farklı fiyat ve imar sunar.', 'projects', 2, 300_000, 'harita'],
  ['t-tasarim2', 'Tasarımla oyna', 'Daha fazla kat ve daire, daha çok satış alanı demek ama maliyet ve süre de artar. Lüks bitiş daha pahalı satar; ekonomik taşeron ucuzdur ama yavaştır ve kalitesi düşüktür. İkinci bir binayı teslim et.', 'delivered', 2, 600_000, 'projeler'],
  ['t-pazar', 'Arsa pazarını keşfet', 'Pazar ekranında oyuncular boş arsalarını birbirine satar. Para ve tapu aynı anda el değiştirir, satıcıdan %2 komisyon kesilir. Bir arsanı pazara koy veya başkasınınkini al.', 'marketActions', 1, 200_000, 'pazar'],
  ['t-sanayi', 'Sanayiye adım at', 'Sanayi ekranında 188 sektör var. Her tesis bir ürün veya hizmet üretir. Hammadde tesisleri (tarla, maden, orman) girdi istemez; işleyen tesisler girdi tüketir. Kurulum 30 saniye sürer. İlk tesisini kur.', 'facilities', 1, 300_000, 'sanayi'],
  ['t-girdi', 'Girdi al', 'Girdisi olan bir tesis için Dünya pazarı sekmesinden ithal girdi al (taban fiyatın %120’si). Girdi biterse üretim durur ve uyarı gelir.', 'src:goods-buy', 1, 150_000, 'sanayi'],
  ['t-uret', 'Üretimi izle', 'Tesis kartında sonraki partiye kalan süre görünür. Ürünler Depo sekmesine girer; hizmetler (otel, rent a car, kafe…) üretildiği anda satılır.', 'producedTotal', 1, 150_000, 'sanayi'],
  ['t-sat', 'Dünya pazarına sat', 'Depo’dan ürün sat. Fiyat tüm oyuncuların o gün sattığı miktara göre düşer (en fazla %50’ye); ertesi oyun günü talep yenilenir. Çok satacaksan zamana yay.', 'src:goods-sale', 3, 250_000, 'sanayi'],
  ['t-zincir', 'Üretim zinciri kur', 'Kendi girdini üretirsen kâr artar: örneğin buğday çiftliği + un fabrikası. Aynı kategoride iki farklı tesis işlet.', 'facilities', 2, 400_000, 'sanayi'],
  ['t-otomasyon', 'Otomasyonu aç', 'Tesis kartındaki "Eksik girdiyi otomatik al" ve "Üretileni otomatik sat" seçenekleri tesisi kendi kendine çalıştırır. Nakit yettiği kadar alır, ürettiğini anında satar.', 'src:goods-autobuy', 1, 250_000, 'sanayi'],
  ['t-seviye', 'Tesisi yükselt', 'Seviye 1’den 5’e kadar her yükseltme kapasiteyi %60 artırır, gideri %35 artırır. Kârlı tesisi yükseltmek genelde yeni tesis kurmaktan verimlidir.', 'src:facility-upgrade', 1, 400_000, 'sanayi'],
  ['t-arge', 'Ar-Ge yap', 'Ar-Ge kategori bazındadır: her seviye o kategorideki tüm tesislerde üretimi %8 artırır, girdi kullanımını %3 azaltır.', 'researchTotal', 1, 500_000, 'sanayi'],
  ['t-sanayiparsel', 'Kendi sanayi parselin', 'Demirhavza gibi sanayi semtinden parsel alıp fabrikayı oraya kurarsan kira olmadığı için gider %30 düşer. Parsel başına bir tesis kurulur.', 'ownParcelFacility', 1, 400_000, 'harita'],
  ['t-ihale', 'Kamu ihalesine gir', 'İhale ekranında Türkiye’de 81 ile dağılmış 40, diğer ülkelerde 6 açık ihale vardır. Kapalı zarfla teklif verirsin; teklifin %3’ü geçici teminat olarak bağlanır. Yaklaşık maliyetin %75’inin altı aşırı düşüktür, %110’unun üstü geçersizdir.', 'src:bond', 1, 200_000, 'ihale'],
  ['t-ihale-kazan', 'İhale kazan', 'En düşük geçerli teklif kazanır. Gerçek maliyet bilinmez (yaklaşık maliyetin %84–100’ü); çok düşük teklif zarar ettirebilir. Kazanınca iş zamanla ilerler, idare ilerleme kadar hakediş öder.', 'tendersWon', 1, 800_000, 'ihale'],
  ['t-ihale-bitir', 'Taahhüdü teslim et', 'İş bitince teminat iade edilir, itibar +4 ve iş deneyimi kazanırsın. İş deneyimi yeni ülkelerde şube açmanın şartıdır.', 'tendersDone', 1, 800_000, 'ihale'],
  ['t-itibar', 'İtibar kazan', 'Kaliteli bina teslimi ve ihale bitirmek itibarı artırır; kötü kalite düşürür. İtibar pazarlığı kolaylaştırır, kredi limitini ve bazı sektörlerin kilidini açar. 55 itibara ulaş.', 'reputation', 55, 600_000, 'genel'],
  ['t-ulke', 'Yurt dışına çık', 'Ülkeler ekranındaki dünya haritasından bir ülke seç. Yakın ülkeler için 1 teslim + 50 itibar + 5 Mn ₺ yeterlidir. Yeni ülkede başlangıç limitleri sıfırdan başlar: aynı anda 1 proje, 2 tesis, yerel itibar 50.', 'branches', 2, 1_500_000, 'ulkeler'],
  ['t-ulke-proje', 'Yeni ülkede ilk bina', 'Yeni ülkenin haritasında parsel al ve bina teslim et. O ülkedeki her teslim proje sınırını +1, tesis sınırını +2 artırır. Fiyatlar ve vergiler ülkeye göre değişir.', 'foreignDelivered', 1, 1_500_000, 'harita'],
  ['t-sosyal', 'Arkadaş edin', 'Mesaj ekranından kullanıcı adıyla arkadaş ekle. Arkadaşlarınla özel mesajlaşabilir, dünya sohbetinde herkesle konuşabilirsin. Kişisel bilgilerini paylaşma; uygunsuz mesajı şikâyet et.', 'friends', 1, 150_000, 'sosyal'],
  ['t-sohbet', 'Dünya sohbetine yaz', 'Dünya sohbetinde dakikada en çok 8 mesaj yazabilirsin. 3 farklı şikâyet alan mesaj otomatik gizlenir.', 'messagesSent', 1, 50_000, 'sosyal'],
  ['t-gorev', 'Günlük görev tamamla', 'Görevler ekranında her gün 12 yeni günlük görev çıkar. Haftalık, aylık ve sezonluk görevler de vardır; bir dönemin tüm görevlerini bitirince sandık açılır. Tamamlayınca ödülü al.', 'missionsClaimed', 1, 150_000, 'gorev'],
  ['t-lig', 'Lige katıl', 'Lig ekranında haftalık sezon sürer. Puan, sezon başından beri net varlığındaki artıştır. Bronz, Gümüş, Altın ve Elmas kademeleri vardır; ilk 3’e büyük ödül, büyüyen herkese katılım ödülü verilir.', 'leagueSeen', 1, 100_000, 'lig'],
  ['t-100mn', '100 milyonluk şirket', 'Net varlığını 100 Mn ₺’ye çıkar. Konut, sanayi ve ihaleyi birlikte yürütmek en hızlı büyüme yoludur.', 'netWorthMn', 100, 2_000_000, 'genel'],
  ['t-uzman', 'Eğitim tamam', 'Tebrikler! Oyunun tüm temel sistemlerini öğrendin. Artık kariyer görevleriyle her sektörde, her ülkede ve her semtte ustalaşabilirsin.', 'delivered', 3, 3_000_000, 'gorev'],
];

const quests: QuestDef[] = [];
let order = 0;
let prev: string | undefined;
for (const [id, title, lesson, metric, target, reward, go] of TUTORIAL) {
  quests.push({ id, chapter: 'Eğitim', order: order++, title, lesson, metric, target, reward: TL(reward), after: prev, go });
  prev = id;
}

// ---------------- 2. Sektör ustalığı (her sektör için 3 görev) ----------------
for (const s of SECTORS) {
  const out = SKU[s.output];
  const inputs = s.inputs.length ? s.inputs.map((i) => `${SKU[i.sku].name} (${i.qty.toLocaleString('tr-TR', { maximumFractionDigits: 3 })} ${SKU[i.sku].unit}/birim)`).join(', ') : 'girdi gerekmez';
  const how = `${s.facility}, ${SITE_NAMES[s.site].toLowerCase()} sahasında kurulur; kurulum ${fmt(s.setupCost)}, günlük gider ${fmt(s.opexDay)}. ${out.service ? 'Ürettiği hizmet anında satılır' : `${out.name} üretir ve depoya koyar`}; girdiler: ${inputs}. Bir döngü ${Math.round(cycleSeconds(s.cycleMin))} saniyedir.${s.minReputation ? ` En az ${s.minReputation} itibar gerekir.` : ''}`;
  const reward = (pct: number) => Math.max(TL(50_000), Math.round((s.setupCost * pct) / 10000) * 100);
  quests.push({ id: `s-${s.id}-kur`, chapter: `Sektör: ${s.category}`, order: order++, title: `${s.name}: ilk tesis`, lesson: `${how} Sanayi → Yeni tesis kur ekranında "${s.name}" ara.`, metric: `fac:${s.id}`, target: 1, reward: reward(0.04), go: 'sanayi' });
  const goal = Math.max(1, Math.round(s.batch * 20 * 100) / 100);
  quests.push({ id: `s-${s.id}-uret`, chapter: `Sektör: ${s.category}`, order: order++, title: `${s.name}: ${goal.toLocaleString('tr-TR')} ${out.unit === 'hizmet' ? 'iş' : out.unit} üret`, lesson: `${s.name} tesislerinde toplam ${goal.toLocaleString('tr-TR')} birim üret. Üretimin sürmesi için girdileri stokta tut veya "otomatik girdi al" seçeneğini aç. Ar-Ge (${s.category}) üretimi hızlandırır.`, metric: `prod:${s.id}`, target: goal, reward: reward(0.06), go: 'sanayi' });
  quests.push({ id: `s-${s.id}-seviye`, chapter: `Sektör: ${s.category}`, order: order++, title: `${s.name}: seviye 3`, lesson: `Bir ${s.facility} tesisini seviye 3’e yükselt. Her seviye kapasiteyi %60 artırır; kârlı tesisi büyütmek iyi bir yatırımdır.`, metric: `lvl:${s.id}`, target: 3, reward: reward(0.08), go: 'sanayi' });
  // ek kademeler: tesis sayısı, üretim hacmi ve seviye basamakları
  const ch = `Sektör: ${s.category}`, unit = out.unit === 'hizmet' ? 'iş' : out.unit;
  for (const n of [2, 3, 5, 8, 10]) quests.push({ id: `s-${s.id}-fac${n}`, chapter: ch, order: order++, title: `${s.name}: ${n} tesis`, lesson: `${s.name} sektöründe toplam ${n} tesis kur (kapatılanlar da sayılır). Aynı sektörde çok tesis, Ar-Ge ve otomasyonla birlikte en iyi kârı verir.`, metric: `fac:${s.id}`, target: n, reward: reward(6 * n), go: 'sanayi' });
  for (const k of [5, 25, 100, 500, 2000]) { const g = Math.max(1, Math.round(goal * k)); quests.push({ id: `s-${s.id}-uret${k}`, chapter: ch, order: order++, title: `${s.name}: ${g.toLocaleString('tr-TR')} ${unit} üret`, lesson: `${s.name} tesislerinde toplam ${g.toLocaleString('tr-TR')} ${unit} üret. Seviye yükseltmek ve Ar-Ge üretimi hızlandırır; girdiyi otomatik almak üretimin durmasını önler.`, metric: `prod:${s.id}`, target: g, reward: reward(10 + 6 * Math.log10(k) * 5), go: 'sanayi' }); }
  for (const lv of [2, 4, 5]) quests.push({ id: `s-${s.id}-seviye${lv}`, chapter: ch, order: order++, title: `${s.name}: seviye ${lv}`, lesson: `Bir ${s.facility} tesisini seviye ${lv} düzeyine yükselt. Her seviye kapasiteyi %60, gideri %35 artırır.`, metric: `lvl:${s.id}`, target: lv, reward: reward(12 * lv), go: 'sanayi' });
}

// ---------------- 3. Ar-Ge ve kategori üretimi ----------------
for (const cat of SECTOR_CATEGORIES) {
  for (const lv of [1, 3, 5]) quests.push({ id: `r-${cat}-${lv}`, chapter: 'Ar-Ge', order: order++, title: `${cat} Ar-Ge seviye ${lv}`, lesson: `Sanayi → Ar-Ge’de ${cat} araştırmasını ${lv}. seviyeye çıkar. Bu, ${cat.toLowerCase()} kategorisindeki tüm tesislerde üretimi %${lv * 8} artırır, girdiyi %${lv * 3} azaltır.`, metric: `research:${cat}`, target: lv, reward: TL(150_000 * lv), go: 'sanayi' });
  for (const n of [2, 5, 10]) quests.push({ id: `c-${cat}-${n}`, chapter: 'Ar-Ge', order: order++, title: `${cat}: ${n} tesis`, lesson: `${cat} kategorisinde toplam ${n} tesis kur (kapatılanlar da sayılır). Aynı kategoride çeşitlilik zincir kurmanı kolaylaştırır.`, metric: `faccat:${cat}`, target: n, reward: TL(120_000 * n), go: 'sanayi' });
}

for (const cat of SECTOR_CATEGORIES) {
  for (const lv of [2, 4]) quests.push({ id: `r-${cat}-${lv}`, chapter: 'Ar-Ge', order: order++, title: `${cat} Ar-Ge seviye ${lv}`, lesson: `Sanayi → Ar-Ge ekranında ${cat} araştırmasını ${lv}. seviyeye çıkar. Her seviye o kategorideki tüm tesislerde üretimi %8 artırır.`, metric: `research:${cat}`, target: lv, reward: TL(300_000 * lv), go: 'sanayi' });
  for (const n of [3, 15, 20, 30]) quests.push({ id: `c-${cat}-${n}`, chapter: 'Ar-Ge', order: order++, title: `${cat}: ${n} tesis`, lesson: `${cat} kategorisinde toplam ${n} tesis kur (kapatılanlar da sayılır). Kategori Ar-Ge'si hepsine birden yarar.`, metric: `faccat:${cat}`, target: n, reward: TL(250_000 * n), go: 'sanayi' });
}

// ---------------- 4. Ülkeler ----------------
for (const k of COUNTRIES) {
  const ch = k.core ? `Ülke: ${k.flag} ${k.name}` : 'Dünya şubeleri';
  if (k.tier > 0) quests.push({ id: `u-${k.code}-sube`, chapter: ch, order: order++, title: `${k.name} şubesi`, lesson: `${k.name} için ${k.openRequirement.deliveredProjects} teslim, ${k.openRequirement.reputation} itibar ve ${fmt(k.openRequirement.fee)} gerekir. Ülkeler ekranından şube aç. ${k.city}’de konut fiyatları İstanbul’un ${k.priceIndex.toFixed(1)} katı, yapım maliyeti ${k.buildIndex.toFixed(1)} katı; kâr vergisi %${Math.round(k.taxRate * 100)}.`, metric: `branch:${k.code}`, target: 1, reward: Math.round(k.openRequirement.fee * 0.3), go: 'ulkeler' });
  if (!k.core) continue; // türetilen ülkelerde yalnız şube görevi
  quests.push({ id: `u-${k.code}-bina`, chapter: ch, order: order++, title: `${k.city}’de bina teslim et`, lesson: `${k.city} haritasında arsa alıp bir binayı tamamla. Ülkedeki ilk teslim yerel itibarı ve limitleri artırır.`, metric: `projc:${k.code}`, target: 1, reward: TL(400_000 * Math.max(1, k.priceIndex)), go: 'harita' });
  quests.push({ id: `u-${k.code}-bina3`, chapter: ch, order: order++, title: `${k.city}’de 3 bina`, lesson: `${k.city}’de toplam 3 bina teslim et. Her teslim burada aynı anda yürütebileceğin proje sayısını artırır.`, metric: `projc:${k.code}`, target: 3, reward: TL(1_000_000 * Math.max(1, k.priceIndex)), go: 'harita' });
  quests.push({ id: `u-${k.code}-ihale`, chapter: ch, order: order++, title: `${k.name}’da ihale kazan`, lesson: `${k.name} kamu ihalelerinden birini kazan. İhaleye girmek için o ülkede şube gerekir; bazı ihaleler yerel itibar ve iş deneyimi ister.`, metric: `tender:${k.code}`, target: 1, reward: TL(500_000 * Math.max(1, k.buildIndex)), go: 'ihale' });
  quests.push({ id: `u-${k.code}-ihale3`, chapter: ch, order: order++, title: `${k.name}’da 3 ihale`, lesson: `${k.name}’da 3 ihale kazan. Teklifini yaklaşık maliyetin %85–95’i arasında tutmak hem kazandırır hem zarardan korur.`, metric: `tender:${k.code}`, target: 3, reward: TL(1_500_000 * Math.max(1, k.buildIndex)), go: 'ihale' });
  quests.push({ id: `u-${k.code}-tesis`, chapter: ch, order: order++, title: `${k.name}’da tesis işlet`, lesson: `${k.name} şubene bağlı bir tesis kur (Yeni tesis kur ekranında ülke, kendi sanayi parselinle belirlenir; parselsiz tesisler merkez ülkene kurulur). Kendi ${k.city} sanayi parselini alıp üzerine fabrika kur.`, metric: `facc:${k.code}`, target: 1, reward: TL(300_000 * Math.max(1, k.priceIndex)), go: 'harita' });
  quests.push({ id: `u-${k.code}-itibar`, chapter: ch, order: order++, title: `${k.name}’da itibar 70`, lesson: `${k.name} şubendeki yerel itibarı 70’e çıkar: kaliteli bina teslim et, ihaleleri zamanında bitir.`, metric: `rep:${k.code}`, target: 70, reward: TL(800_000), go: 'ulkeler' });
}

for (const k of COUNTRIES) {
  const ch = k.core ? `Ülke: ${k.flag} ${k.name}` : 'Dünya şubeleri';
  if (!k.core) {
    quests.push({ id: `u-${k.code}-ilkbina`, chapter: ch, order: order++, title: `${k.name}: ilk bina`, lesson: `${k.name} haritasında bir karaya dokunup parsel al ve bir bina teslim et. Önce o ülkede şube açman gerekir.`, metric: `projc:${k.code}`, target: 1, reward: TL(1_200_000), go: 'harita' });
    quests.push({ id: `u-${k.code}-ilkihale`, chapter: ch, order: order++, title: `${k.name}: ilk ihale`, lesson: `${k.name} kamu ihalelerinden birini kazan. İhaleye girmek için o ülkede şube gerekir.`, metric: `tender:${k.code}`, target: 1, reward: TL(1_000_000), go: 'ihale' });
    continue;
  }
  for (const n of [5, 10, 20]) quests.push({ id: `u-${k.code}-bina${n}`, chapter: ch, order: order++, title: `${k.city}’de ${n} bina`, lesson: `${k.city}’de toplam ${n} bina teslim et. Her teslim o ülkede aynı anda yürütebileceğin proje ve tesis sayısını artırır.`, metric: `projc:${k.code}`, target: n, reward: TL(900_000 * n), go: 'harita' });
  for (const n of [5, 10, 20]) quests.push({ id: `u-${k.code}-ihale${n}`, chapter: ch, order: order++, title: `${k.name}: ${n} ihale`, lesson: `${k.name} kamu ihalelerinden toplam ${n} tanesini kazan. Teklifini yaklaşık maliyetin %85–95’i arasında tutmak hem kazandırır hem kâr bırakır.`, metric: `tender:${k.code}`, target: n, reward: TL(800_000 * n), go: 'ihale' });
  for (const n of [3, 5, 10]) quests.push({ id: `u-${k.code}-tesis${n}`, chapter: ch, order: order++, title: `${k.name}: ${n} tesis`, lesson: `${k.name} şubene bağlı toplam ${n} tesis kur. Ülkedeki her bina teslimi tesis sınırını +2 artırır.`, metric: `facc:${k.code}`, target: n, reward: TL(500_000 * n), go: 'sanayi' });
  for (const n of [80, 90]) quests.push({ id: `u-${k.code}-itibar${n}`, chapter: ch, order: order++, title: `${k.name}: itibar ${n}`, lesson: `${k.name} şubendeki yerel itibarı ${n} düzeyine çıkar: kaliteli bina teslim et, ihaleleri zamanında bitir.`, metric: `rep:${k.code}`, target: n, reward: TL(150_000 * (n - 50)), go: 'ulkeler' });
}

// ---------------- 4b. Arazi ve tarım (kendi içinde sırayla açılır) ----------------
const ARAZI: T[] = [
  ['a-ilce', 'İl, ilçe, mahalle', 'Harita ekranında il seçtikten sonra ilçe listesinden gerçek bir ilçe seç: ilçe sınırı ve tüm mahalle/köyler açılır. Mavi noktalar şehir mahallesi, yeşiller kırsal mahalle, sarılar köydür. Bir noktaya dokununca o mahallenin parselleri gerçekçi (düzensiz) şekilleriyle çizilir. Bir tarım arazisi satın al.', 'landAgri', 1, 200_000, 'harita'],
  ['a-nitelik', 'Arazinin niteliğini oku', 'Parsel panelinin Bilgi sekmesi niteliği gösterir: 🏠 imarlı arsa (bina yapılır), 🌾 tarla (imarsız), 🍎🍒🌹 bahçe (dikili ağaçlı), 🏛 hazine tarlası (devletin, kiralanır), 🐑 mera (kiralanamaz). Toprak sınıfı I–II "mutlak tarım arazisi"dir: verimi yüksektir ama imar çıkmaz. Sulu arazide verim neredeyse iki katıdır. İkinci tarım arazini al.', 'landAgri', 2, 250_000, 'harita'],
  ['a-ekim', 'İlk ekim', 'Boş tarlanda İşlemler → Tarla ekimi listesinden ürün seç. ⭐ işaretli ürünler o yörenin ürünüdür (Konya’da buğday, Çukurova’da pamuk, Rize’de çay…) ve tam verim verir; başka yöre ürünü %25 az verir. Çeltik ve domates yalnız sulu arazide yetişir. Tohum, gübre ve işçilik peşin ödenir.', 'src:land-plant', 1, 200_000, 'arazi'],
  ['a-hasat', 'İlk hasat', 'Tarla ürünü 20 dakikada yetişir; hava koşulları verimi %18 düşürüp %15 artırabilir. Arazi ekranında "Hasat" de: ürün stoğa girer. Sanayi → Dünya pazarı’ndan satabilir ya da kendi fabrikanda (un, yem, şeker…) işleyebilirsin.', 'harvests', 1, 250_000, 'arazi'],
  ['a-sat', 'Ürününü sat', 'Hasat edilen ürünü Sanayi → Depo’dan Dünya pazarına sat. Aynı gün çok satış fiyatı düşürür; zamana yay.', 'src:goods-sale', 1, 150_000, 'sanayi'],
  ['a-bahce', 'Bahçe hasadı', 'Dikili ağaçlı bir bahçe (elma, vişne, kiraz, kayısı, fındık, gül, zeytin, Antep fıstığı…) al ve hasat et. Bahçe her sezon (30 dk) bir kez hasat edilir; bakım ve işçilik hasatta ödenir. Genç ağaçlar az verir, birkaç sezonda tam verime ulaşır.', 'harvestsBahce', 1, 300_000, 'harita'],
  ['a-kira', 'Hazine arazisi kirala', 'Mor renkli hazine tarlasına dokun, İşlemler → Kiralama başvurusu yap. Milli Emlak değerlendirir (önce başvuran kazanır), onaylanırsa her sezon kira tahsil edilir. Kiralık arazide ekim yapabilirsin ama kalıcı ağaç dikemez, imar alamazsın. Nakit yetmezse sözleşme feshedilir.', 'app:kiralama-ok', 1, 300_000, 'harita'],
  ['a-fidan', 'Bahçe kur', 'Kendi boş tarlana İşlemler → Fidan dik ile kalıcı bahçe kur. Fidan ve dikim bedeli arazinin değerine eklenir (arazi yatırımı). Ceviz ve Antep fıstığı geç ama değerli ürün verir; gül ve vişne hızlı başlar.', 'src:land-fidan', 1, 300_000, 'arazi'],
  ['a-soku', 'Ağaç sökümü izni', 'Bahçeli araziye bina yapmak veya imar almak için önce ağaçları söktürmelisin. İşlemler → Söküm başvurusu: Tarım ve Orman İl Müdürlüğü yerinde inceler. Zeytinlikler kanunla korunur, izin çok nadir çıkar. Sökümden çıkan odun stoğa girer.', 'app:soku-ok', 1, 300_000, 'arazi'],
  ['a-imar-basvur', 'İmar başvurusu yap', 'Kendi boş tarlan için İşlemler → İmar planı değişikliği. Aşamalar: evrak kontrolü → kurum görüşleri (Toprak Koruma Kurulu, DSİ, Karayolları) → belediye meclisi → 30 günlük askı ve itiraz → kesinleşme. Harç ve şehir plancısı bedeli peşin, ret olursa geri alınmaz. Şehre yakın mahallede ve itibarın yüksekse onay şansı artar.', 'src:land-fee', 1, 200_000, 'harita'],
  ['a-imar', 'İmar çıkar', 'Bir imar başvurunu onaylat. Kesinleşmede düzenleme ortaklık payı (DOP, %25–45) yol, park ve okul için düşülür; kalan alan imarlı arsa olur ve değeri tarla değerinin katlarına çıkar. Tarladan arsa üretmek oyunun en kârlı ama en riskli işidir.', 'app:imar-ok', 1, 1_000_000, 'arazi'],
  ['a-imar-bina', 'Tarladan binaya', 'İmarı çıkan parselde proje başlat ve binayı teslim et. Ucuz tarla + imar + bina, hazır arsadan çok daha kârlı olabilir.', 'delivered', 1, 800_000, 'projeler'],
  ['a-ciftci', 'Çiftlik sahibi', '10 tarım arazisine sahip ol veya kirala. Farklı ürünler ve yöreler riski dağıtır.', 'landAgri', 10, 1_500_000, 'arazi'],
  ['a-hasat50', '50 hasat', 'Toplam 50 hasat yap (tarla + bahçe). Hazır olanların hepsini Arazi ekranından tek tuşla hasat edebilirsin.', 'harvests', 50, 2_000_000, 'arazi'],
  ['a-imar5', 'İmar ustası', '5 imar planı değişikliğini onaylat.', 'app:imar-ok', 5, 4_000_000, 'arazi'],
];
let aprev: string | undefined;
for (const [id, title, lesson, metric, target, reward, go] of ARAZI) {
  quests.push({ id, chapter: 'Arazi ve tarım', order: order++, title, lesson, metric, target, reward: TL(reward), after: aprev, go });
  aprev = id;
}
// meslekler ve sokak dostları
const MESLEK: T[] = [
  ['m-ilk-sinav', 'İlk sınavın', 'Meslekler ekranından herhangi bir diploma sınavına gir. 30 soru gelir; şıklar karışıktır. Süre 30 dk. Geçemesen de cevap anahtarından öğrenirsin.', 'examTries', 1, 150_000, 'meslek'],
  ['m-diploma', 'İlk diploman', 'Bir sınavı 30’da en az 21 doğru ile geç. Diploma meslek işletmesi açtırır ve kalıcı avantaj verir (mimar: ruhsat bedeli −%15, mali müşavir: satış vergisi −%10, inşaat mühendisi: şantiye +%5 hız, ziraat mühendisi: hasat +%10).', 'diplomas', 1, 500_000, 'meslek'],
  ['m-besle', 'Sokak dostlarını besle', 'Sokak dostları ekranında bir şehir seç ve mama ver. Stokunda evcil hayvan maması varsa o kullanılır; yoksa perakende alınır. Her besleme iyilik puanı verir; 25 puan +1 itibar demektir.', 'strayFeeds', 1, 100_000, 'sokak'],
  ['m-istasyon', 'Mama ve su istasyonu', 'Bir mama istasyonu kur: sen oyunda yokken de her oyun günü 5 kg mama ile kendiliğinden dolar ve iyilik puanı kazandırır.', 'strayStations', 1, 250_000, 'sokak'],
  ['m-uc-diploma', 'Çok yönlü patron', '3 farklı mesleğin diplomasını al; her diploma ayrı işletme ve avantaj açar.', 'diplomas', 3, 1_500_000, 'meslek'],
  ['m-yuz-dost', '100 can doyurdun', 'Toplam 100 sokak hayvanını doyur.', 'strayAnimals', 100, 600_000, 'sokak'],
  ['m-hepsi', 'Profesör', 'Tüm meslek diplomalarını al: veteriner, eczacı, hekim, diş hekimi, mali müşavir, mimar, inşaat ve ziraat mühendisi.', 'diplomas', 8, 8_000_000, 'meslek'],
];
let mprev: string | undefined;
for (const [id, title, lesson, metric, target, reward, go] of MESLEK) {
  quests.push({ id, chapter: 'Meslekler ve sokak dostları', order: order++, title, lesson, metric, target, reward: TL(reward), after: mprev, go });
  mprev = id;
}
for (const e of EXAMS) quests.push({ id: `dip-${e.id}`, chapter: 'Meslekler ve sokak dostları', order: order++, title: `${e.emoji} ${e.title} ol`, lesson: `${e.name} sınavını geç (30 soruda 21 doğru). ${e.perk}`, metric: `diploma:${e.id}`, target: 1, reward: TL(750_000), go: 'meslek' });
for (const [t, r] of [[500, 1_500_000], [2_000, 4_000_000], [10_000, 12_000_000]] as const)
  quests.push({ id: `stray-${t}`, chapter: 'Meslekler ve sokak dostları', order: order++, title: `🐾 ${t.toLocaleString('tr-TR')} sokak dostu`, lesson: `Toplam ${t.toLocaleString('tr-TR')} sokak hayvanını doyur. İstasyonlar her gün kendiliğinden besler.`, metric: 'strayAnimals', target: t, reward: TL(r), go: 'sokak' });
for (const [t, r] of [[10, 400_000], [50, 1_500_000], [200, 5_000_000]] as const)
  quests.push({ id: `treat-${t}`, chapter: 'Meslekler ve sokak dostları', order: order++, title: `🩺 ${t} tedavi`, lesson: `Veteriner hekim olarak toplam ${t} sokak hayvanını tedavi et. Kendi veteriner kliniğin varsa tedavi yarı fiyatınadır.`, metric: 'strayTreats', target: t, reward: TL(r), go: 'sokak' });
for (const [t, r] of [[5, 800_000], [15, 2_500_000], [30, 6_000_000]] as const)
  quests.push({ id: `station-${t}`, chapter: 'Meslekler ve sokak dostları', order: order++, title: `🏠 ${t} mama istasyonu`, lesson: `Aynı anda ${t} mama ve su istasyonu işlet.`, metric: 'strayStations', target: t, reward: TL(r), go: 'sokak' });
for (const f of FIELD_CROPS) for (const [t, r] of [[5, 150_000], [50, 900_000]] as const)
  quests.push({ id: `h-${f.id}-${t}`, chapter: 'Hasat ustalığı', order: order++, title: `${f.emoji} ${f.name}: ${t} ton hasat`, lesson: `Tarlada ${f.name.toLowerCase()} ekip toplam ${t} ton hasat et. Dekar başına kuru tarlada ~${f.tDry} t, sulu tarlada ~${f.tWet} t verir; dekar başına gider ${fmt(f.costPerDa)}.${f.tDry === 0 ? ' Yalnız sulu arazide yetişir.' : ''} Yöresinde ekersen tam verim alırsın.`, metric: `harvest:${f.id}`, target: t, reward: TL(r), go: 'arazi' });
for (const o of ORCHARDS) for (const [t, r] of [[2, 200_000], [20, 1_200_000]] as const)
  quests.push({ id: `h-${o.id}-${t}`, chapter: 'Hasat ustalığı', order: order++, title: `${o.emoji} ${o.name}: ${t} ton`, lesson: `${o.name} hasadından toplam ${t} ton ürün al. Dekara ${o.perDa} ${o.unit}; olgun ${o.unit} başına ${o.kgPer} kg verir, ilk ürün ${o.first}. sezonda, tam verim ${o.mature}. sezonda. Her sezon (${Math.round(LAND.seasonMs / 60000)} dk) bir hasat.${o.protectedTree ? ' Zeytinlik kanunla korunur; sökülmesi çok zordur.' : ''}`, metric: `harvest:${o.sku}`, target: t, reward: TL(r), go: 'arazi' });
for (const p of [...PROVINCES.map((x) => ({ id: x.cityId, name: x.name })), { id: 'ist', name: 'İstanbul' }].sort((a, b) => a.name.localeCompare(b.name, 'tr')))
  quests.push({ id: `il-${p.id}`, chapter: 'Türkiye’nin 81 ilinde toprak', order: order++, title: `${p.name}’de arazi`, lesson: `${p.name} ilinde herhangi bir ilçe ve mahalleden/köyden arazi satın al veya hazine tarlası kirala. İlçe sınırları ve mahalle/köy adları gerçektir; yöresel ürünleri (⭐) ekmek tam verim sağlar.`, metric: `landc:${p.id}`, target: 1, reward: TL(120_000), go: 'harita' });

// ---------------- 5. Semtler ----------------
for (const d of DISTRICTS) {
  const city = CITIES.find((c) => c.id === d.cityId)!;
  if (d.zoning === 'sanayi') {
    quests.push({ id: `d-${d.id}`, chapter: `Semtler: ${city.name}`, order: order++, title: `${d.name}: fabrika kur`, lesson: `${city.name} ${d.name} sanayi semtinden parsel alıp üzerine fabrika kur. Kendi parselindeki tesisin gideri %30 düşüktür. ${d.blurb}`, metric: `facd:${d.id}`, target: 1, reward: TL(300_000), go: 'harita' });
  } else {
    quests.push({ id: `d-${d.id}`, chapter: `Semtler: ${city.name}`, order: order++, title: `${d.name}: bina teslim et`, lesson: `${city.name} ${d.name} semtinde bir bina teslim et. Satış ${fmt(d.saleM2)}/m², arsa ${fmt(d.landM2)}/m², yapım ${fmt(d.buildM2)}/m²; KAKS ${d.kaks}, TAKS ${d.taks}, en çok ${d.maxFloors} kat. ${d.blurb}`, metric: `proj:${d.id}`, target: 1, reward: TL(250_000), go: 'harita' });
  }
}

// ---------------- 6. Tasarım ustalığı ----------------
for (const l of LAYOUTS) quests.push({ id: `tas-l-${l.id}`, chapter: 'Tasarım ustalığı', order: order++, title: `${l.id} daireli bina`, lesson: `Daire tipi ${l.id} (${l.netM2} m² net) seçilmiş bir bina teslim et. Semtlerin daire tipi talebi farklıdır: merkezde küçük, ormanda büyük daireler daha iyi satar.`, metric: `design:layout:${l.id}`, target: 1, reward: TL(250_000) });
for (const f of FINISHES) quests.push({ id: `tas-f-${f.id}`, chapter: 'Tasarım ustalığı', order: order++, title: `${f.name} bitişli bina`, lesson: `${f.name} bitiş kalitesiyle bir bina teslim et. Bitiş maliyeti ×${f.costMult} çarpar, kaliteyi ${f.quality >= 0 ? '+' : ''}${f.quality} puan değiştirir.`, metric: `design:finish:${f.id}`, target: 1, reward: TL(250_000) });
for (const c of CONTRACTORS) quests.push({ id: `tas-c-${c.id}`, chapter: 'Tasarım ustalığı', order: order++, title: `${c.name} ile çalış`, lesson: `${c.name} ile bir bina teslim et: maliyet ×${c.costMult}, hız ×${c.speed}, kalite ${c.quality}.`, metric: `design:contractor:${c.id}`, target: 1, reward: TL(200_000) });
for (const c of CONCRETE.filter((x) => x.structural)) quests.push({ id: `tas-b-${c.id}`, chapter: 'Tasarım ustalığı', order: order++, title: `${c.label} betonla bina`, lesson: `${c.label} beton sınıfıyla bir bina teslim et. Yüksek sınıf daha pahalıdır ama kaliteyi artırır.`, metric: `design:concrete:${c.id}`, target: 1, reward: TL(200_000) });

// ---------------- 6b. Ek kademeler: hasat, iller, semtler, tasarım ----------------
for (const f of FIELD_CROPS) for (const [t, r] of [[200, 3_000_000], [1_000, 10_000_000], [5_000, 30_000_000], [20_000, 80_000_000]] as const)
  quests.push({ id: `h-${f.id}-${t}`, chapter: 'Hasat ustalığı', order: order++, title: `${f.emoji} ${f.name}: ${t.toLocaleString('tr-TR')} ton hasat`, lesson: `Tarlalarında toplam ${t.toLocaleString('tr-TR')} ton ${f.name.toLowerCase()} hasat et. Sulu tarla ve iyi toprak sınıfı verimi artırır; ziraat mühendisi diploması hasadı %10 yükseltir.`, metric: `harvest:${f.id}`, target: t, reward: TL(r), go: 'arazi' });
for (const o of ORCHARDS) for (const [t, r] of [[100, 4_000_000], [500, 14_000_000], [2_000, 40_000_000], [10_000, 120_000_000]] as const)
  quests.push({ id: `h-${o.id}-${t}`, chapter: 'Hasat ustalığı', order: order++, title: `${o.emoji} ${o.name}: ${t.toLocaleString('tr-TR')} ton`, lesson: `${o.name} bahçelerinden toplam ${t.toLocaleString('tr-TR')} ton ürün al. Ağaçlar olgunlaştıkça verim artar; bahçe sayını çoğalt.`, metric: `harvest:${o.sku}`, target: t, reward: TL(r), go: 'arazi' });
for (const p of [...PROVINCES.map((x) => ({ id: x.cityId, name: x.name })), { id: 'ist', name: 'İstanbul' }].sort((a, b) => a.name.localeCompare(b.name, 'tr')))
  for (const [n, r] of [[3, 600_000], [10, 2_500_000], [25, 8_000_000]] as const)
    quests.push({ id: `il-${p.id}-${n}`, chapter: 'Türkiye’nin 81 ilinde toprak', order: order++, title: `${p.name}’de ${n} parsel`, lesson: `${p.name} ilinde mahalle, köy ya da haritaya dokunarak açılan bölgelerden toplam ${n} parsele sahip ol (kiraladıkların da sayılır).`, metric: `landn:${p.id}`, target: n, reward: TL(r), go: 'harita' });
for (const d of DISTRICTS) {
  const city = CITIES.find((c) => c.id === d.cityId)!;
  for (const n of [3, 5, 10, 20, 30]) {
    if (d.zoning === 'sanayi') quests.push({ id: `d-${d.id}-${n}`, chapter: `Semtler: ${city.name}`, order: order++, title: `${d.name}: ${n} fabrika`, lesson: `${city.name} ${d.name} sanayi semtinde kendi parsellerine toplam ${n} fabrika kur. Kendi parselinde kira olmadığı için gider %30 düşer.`, metric: `facd:${d.id}`, target: n, reward: TL(450_000 * n), go: 'harita' });
    else quests.push({ id: `d-${d.id}-${n}`, chapter: `Semtler: ${city.name}`, order: order++, title: `${d.name}: ${n} bina`, lesson: `${city.name} ${d.name} semtinde toplam ${n} bina teslim et. Semtin haberlerini izle: imar ve yatırım haberleri fiyatı yükseltir.`, metric: `proj:${d.id}`, target: n, reward: TL(700_000 * n), go: 'harita' });
  }
}
for (const n of [3, 10, 25]) {
  for (const l of LAYOUTS) quests.push({ id: `tas-l-${l.id}-${n}`, chapter: 'Tasarım ustalığı', order: order++, title: `${l.id} daireli ${n} bina`, lesson: `Daire tipi ${l.id} seçilmiş toplam ${n} bina teslim et. Aynı tipte ustalaşmak maliyet ve satış fiyatını daha iyi tahmin etmeni sağlar.`, metric: `design:layout:${l.id}`, target: n, reward: TL(500_000 * n), go: 'projeler' });
  for (const f of FINISHES) quests.push({ id: `tas-f-${f.id}-${n}`, chapter: 'Tasarım ustalığı', order: order++, title: `${f.name} bitişli ${n} bina`, lesson: `${f.name} bitiş kalitesiyle toplam ${n} bina teslim et.`.padEnd(40, ' '), metric: `design:finish:${f.id}`, target: n, reward: TL(500_000 * n), go: 'projeler' });
  for (const c of CONTRACTORS) quests.push({ id: `tas-c-${c.id}-${n}`, chapter: 'Tasarım ustalığı', order: order++, title: `${c.name} ile ${n} bina`, lesson: `${c.name} ile toplam ${n} bina teslim et. Taşeron seçimi maliyeti, süreyi ve kaliteyi belirler.`, metric: `design:contractor:${c.id}`, target: n, reward: TL(500_000 * n), go: 'projeler' });
  for (const c of CONCRETE.filter((x) => x.structural)) quests.push({ id: `tas-b-${c.id}-${n}`, chapter: 'Tasarım ustalığı', order: order++, title: `${c.label} betonla ${n} bina`, lesson: `${c.label} beton sınıfıyla toplam ${n} bina teslim et. Yüksek beton sınıfı kaliteyi ve deprem dayanımını artırır.`, metric: `design:concrete:${c.id}`, target: n, reward: TL(500_000 * n), go: 'projeler' });
}

// ---------------- 7. Kademeli kariyer hedefleri ----------------
type Tier = [string, string, string, number[], (n: number) => number, string, string?];
const TIERS: Tier[] = [
  ['units', 'Daire sat', 'unitsSold', [1, 3, 5, 10, 20, 35, 50, 75, 100, 150, 200, 300, 500, 750, 1000], (n) => 60_000 * n, 'Toplam satılan daire sayısı. Talebi yüksek semtte doğru daire tipiyle hızlı satış yapılır.', 'projeler'],
  ['deliv', 'İş teslim et', 'delivered', [1, 2, 3, 5, 8, 12, 20, 30, 50, 75, 100], (n) => 400_000 * n, 'Bina ve ihale teslimlerinin toplamı (iş deneyimi). Şube şartları buna bakar.', 'projeler'],
  ['nw', 'Net varlık (Mn ₺)', 'netWorthMn', [50, 75, 100, 150, 250, 400, 600, 1000, 1500, 2500, 5000, 10000], (n) => 20_000 * n, 'Net varlık = aktifler − borçlar. Lig kademeni de belirler.', 'finans'],
  ['rep', 'İtibar', 'reputation', [55, 60, 65, 70, 75, 80, 85, 90, 95, 100], (n) => 50_000 * (n - 50), 'İtibar pazarlık gücünü, kredi limitini ve sektör kilitlerini etkiler.', 'genel'],
  ['fac', 'Aynı anda tesis', 'facilities', [1, 2, 3, 5, 8, 12, 20, 30, 50], (n) => 200_000 * n, 'Aynı anda işlettiğin tesis sayısı. Ülke limitleri teslimlerle büyür.', 'sanayi'],
  ['emp', 'Çalışan', 'employees', [1, 3, 5, 7, 9], (n) => 120_000 * n, 'Ekibindeki çalışan sayısı (rol başına en çok 3).', 'ekip'],
  ['tender', 'İhale kazan', 'tendersWon', [1, 2, 3, 5, 10, 20, 30, 50], (n) => 400_000 * n, 'Kazandığın toplam kamu ihalesi. En düşük geçerli teklif kazanır.', 'ihale'],
  ['branch', 'Ülkede şube', 'branches', [2, 3, 5, 8, 12, 16, 20, 25, 30], (n) => 700_000 * n, 'Şube açtığın ülke sayısı (merkez dahil).', 'ulkeler'],
  ['friend', 'Arkadaş', 'friends', [1, 3, 5, 10, 20], (n) => 40_000 * n, 'Arkadaş listendeki oyuncu sayısı. Mesaj ekranından kullanıcı adıyla ekleyebilirsin.', 'sosyal'],
  ['rent', 'Kiradaki daire', 'rented', [1, 3, 5, 10, 25], (n) => 80_000 * n, 'Şu an kirada olan daire sayısı; düzenli günlük gelir sağlar.', 'projeler'],
  ['parcel', 'Arsa al', 'parcelsBought', [1, 3, 5, 10, 25, 50], (n) => 80_000 * n, 'Belediyeden veya pazardan aldığın toplam arsa.', 'harita'],
  ['hak', 'İş kalemi tamamla', 'src:hakedis', [10, 50, 100, 250, 500, 1000], (n) => 8_000 * n, 'Ödenen hakediş sayısı = tamamlanan iş kalemi.', 'projeler'],
  ['gsale', 'Ürün satışı', 'src:goods-sale', [1, 10, 50, 100, 500, 1000], (n) => 6_000 * n, 'Dünya pazarına yapılan satış (hizmet satışları dahil).', 'sanayi'],
  ['gbuy', 'Girdi alımı', 'src:goods-buy', [1, 10, 50, 100, 500], (n) => 4_000 * n, 'Pazardan elle yapılan girdi alımları. İthal girdi taban fiyatın %120’sidir.', 'sanayi'],
  ['permit', 'Ruhsat al', 'src:permit', [1, 5, 10, 25, 50, 100], (n) => 50_000 * n, 'Ruhsat başvurusu sayısı. Mimar çalıştırırsan ruhsat daha hızlı ve ucuz çıkar.', 'projeler'],
  ['login', 'Giriş günü', 'loginDays', [1, 3, 7, 14, 30, 60, 100], (n) => 40_000 * n, 'Günlük ödül aldığın gün sayısı. Seri bozulmazsa 7. gün en büyük ödül gelir.', 'gorev'],
  ['mission', 'Günlük görev', 'missionsClaimed', [1, 5, 10, 25, 50, 100], (n) => 50_000 * n, 'Ödülü alınan günlük görev sayısı. Her gün 12 günlük görev çıkar; haftalık, aylık ve sezonluk görevler de sayılır.', 'gorev'],
  ['research', 'Toplam Ar-Ge seviyesi', 'researchTotal', [1, 5, 10, 25, 50, 100], (n) => 150_000 * n, 'Tüm kategorilerdeki Ar-Ge seviyelerinin toplamı (en çok 100).', 'sanayi'],
  ['msg', 'Mesaj', 'messagesSent', [1, 10, 50, 100, 500], (n) => 5_000 * n, 'Gönderdiğin mesaj sayısı. Arkadaşlarınla iş birliği yap, dünya sohbetinde fırsatları konuş.', 'sosyal'],
  ['upg', 'Tesis yükseltme', 'src:facility-upgrade', [1, 5, 10, 25, 50, 100], (n) => 80_000 * n, 'Yaptığın toplam tesis yükseltmesi. Her seviye kapasiteyi %60 artırır.', 'sanayi'],
  ['rentinc', 'Kira tahsilatı', 'src:rent', [1, 10, 50, 100, 500], (n) => 5_000 * n, 'Tahsil edilen günlük kira sayısı. Kiradaki her daire her oyun günü gelir getirir.', 'projeler'],
  ['loan', 'Kredi kullan', 'src:loan-draw', [1, 3, 10], (n) => 50_000 * n, 'Kredi kullanım sayısı. Kredi akıllıca kullanılırsa büyümeyi hızlandırır; faizi unutma.', 'finans'],
  ['auto', 'Danışman satışı', 'autoSold', [1, 5, 10, 25, 50, 100], (n) => 50_000 * n, 'Satış danışmanının senin yerine yaptığı satışlar.', 'projeler'],
  ['prize', 'Lig ödülü', 'src:season-prize', [1, 3, 5, 10], (n) => 300_000 * n, 'Haftalık lig sezonlarından aldığın ödüller. İlk 3’e büyük ödül verilir.', 'lig'],
];
for (const [key, title, metric, steps, rew, lesson, go] of TIERS) {
  for (const n of steps) quests.push({ id: `k-${key}-${n}`, chapter: `Kariyer: ${title}`, order: order++, title: `${title}: ${n.toLocaleString('tr-TR')}`, lesson, metric, target: n, reward: TL(rew(n)), go });
}

// kariyer ek basamakları: ardışık hedeflerin ortası ve (sınırı olmayan ölçütlerde) en üst hedefin 2 ve 4 katı
const CAPPED = new Set(['rep', 'emp', 'research', 'branch', 'loan', 'friend']);
for (const [key, title, metric, steps, rew, lesson, go] of TIERS) {
  const extra = new Set<number>();
  for (let i = 0; i + 1 < steps.length; i++) { const mid = Math.round((steps[i] + steps[i + 1]) / 2); if (mid > steps[i] && mid < steps[i + 1]) extra.add(mid); }
  if (!CAPPED.has(key)) { extra.add(steps[steps.length - 1] * 2); extra.add(steps[steps.length - 1] * 4); }
  for (const n of [...extra].sort((a, b) => a - b)) quests.push({ id: `k-${key}-${n}`, chapter: `Kariyer: ${title}`, order: order++, title: `${title}: ${n.toLocaleString('tr-TR')}`, lesson, metric, target: n, reward: TL(rew(n)), go });
}

export const QUESTS: QuestDef[] = quests;
export const QUEST = Object.fromEntries(QUESTS.map((q) => [q.id, q])) as Record<string, QuestDef>;
export const QUEST_CHAPTERS = [...new Set(QUESTS.map((q) => q.chapter))];
export const STAFF_ROLE_COUNT = STAFF_ROLES.length;
