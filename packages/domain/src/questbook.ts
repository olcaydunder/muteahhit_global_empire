/**
 * Görev defteri: oyunu baştan sona öğreten eğitim zinciri + her sektör, ülke, semt ve hedef için kariyer görevleri.
 * Her görev bir "ders" içerir (ne öğretir, nasıl yapılır). İlerleme sunucuda sayılır (istemci beyan etmez).
 */
import { COUNTRIES, DISTRICTS, CITIES, LAYOUTS, FINISHES, CONTRACTORS, CONCRETE } from './catalog';
import { SECTORS, SECTOR_CATEGORIES, SITE_NAMES, SKU, cycleSeconds } from './sectors';
import { STAFF_ROLES } from './staff';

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
  ['t-gorev', 'Günlük görev tamamla', 'Görevler ekranında her gün 3 yeni günlük görev çıkar. Tamamlayınca ödülü al.', 'missionsClaimed', 1, 150_000, 'gorev'],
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
}

// ---------------- 3. Ar-Ge ve kategori üretimi ----------------
for (const cat of SECTOR_CATEGORIES) {
  for (const lv of [1, 3, 5]) quests.push({ id: `r-${cat}-${lv}`, chapter: 'Ar-Ge', order: order++, title: `${cat} Ar-Ge seviye ${lv}`, lesson: `Sanayi → Ar-Ge’de ${cat} araştırmasını ${lv}. seviyeye çıkar. Bu, ${cat.toLowerCase()} kategorisindeki tüm tesislerde üretimi %${lv * 8} artırır, girdiyi %${lv * 3} azaltır.`, metric: `research:${cat}`, target: lv, reward: TL(150_000 * lv), go: 'sanayi' });
  for (const n of [2, 5, 10]) quests.push({ id: `c-${cat}-${n}`, chapter: 'Ar-Ge', order: order++, title: `${cat}: ${n} tesis`, lesson: `${cat} kategorisinde toplam ${n} tesis kur (kapatılanlar da sayılır). Aynı kategoride çeşitlilik zincir kurmanı kolaylaştırır.`, metric: `faccat:${cat}`, target: n, reward: TL(120_000 * n), go: 'sanayi' });
}

// ---------------- 4. Ülkeler ----------------
for (const k of COUNTRIES) {
  const ch = `Ülke: ${k.flag} ${k.name}`;
  if (k.tier > 0) quests.push({ id: `u-${k.code}-sube`, chapter: ch, order: order++, title: `${k.name} şubesi`, lesson: `${k.name} için ${k.openRequirement.deliveredProjects} teslim, ${k.openRequirement.reputation} itibar ve ${fmt(k.openRequirement.fee)} gerekir. Ülkeler ekranından şube aç. ${k.city}’de konut fiyatları İstanbul’un ${k.priceIndex.toFixed(1)} katı, yapım maliyeti ${k.buildIndex.toFixed(1)} katı; kâr vergisi %${Math.round(k.taxRate * 100)}.`, metric: `branch:${k.code}`, target: 1, reward: Math.round(k.openRequirement.fee * 0.3), go: 'ulkeler' });
  quests.push({ id: `u-${k.code}-bina`, chapter: ch, order: order++, title: `${k.city}’de bina teslim et`, lesson: `${k.city} haritasında arsa alıp bir binayı tamamla. Ülkedeki ilk teslim yerel itibarı ve limitleri artırır.`, metric: `projc:${k.code}`, target: 1, reward: TL(400_000 * Math.max(1, k.priceIndex)), go: 'harita' });
  quests.push({ id: `u-${k.code}-bina3`, chapter: ch, order: order++, title: `${k.city}’de 3 bina`, lesson: `${k.city}’de toplam 3 bina teslim et. Her teslim burada aynı anda yürütebileceğin proje sayısını artırır.`, metric: `projc:${k.code}`, target: 3, reward: TL(1_000_000 * Math.max(1, k.priceIndex)), go: 'harita' });
  quests.push({ id: `u-${k.code}-ihale`, chapter: ch, order: order++, title: `${k.name}’da ihale kazan`, lesson: `${k.name} kamu ihalelerinden birini kazan. İhaleye girmek için o ülkede şube gerekir; bazı ihaleler yerel itibar ve iş deneyimi ister.`, metric: `tender:${k.code}`, target: 1, reward: TL(500_000 * Math.max(1, k.buildIndex)), go: 'ihale' });
  quests.push({ id: `u-${k.code}-ihale3`, chapter: ch, order: order++, title: `${k.name}’da 3 ihale`, lesson: `${k.name}’da 3 ihale kazan. Teklifini yaklaşık maliyetin %85–95’i arasında tutmak hem kazandırır hem zarardan korur.`, metric: `tender:${k.code}`, target: 3, reward: TL(1_500_000 * Math.max(1, k.buildIndex)), go: 'ihale' });
  quests.push({ id: `u-${k.code}-tesis`, chapter: ch, order: order++, title: `${k.name}’da tesis işlet`, lesson: `${k.name} şubene bağlı bir tesis kur (Yeni tesis kur ekranında ülke, kendi sanayi parselinle belirlenir; parselsiz tesisler merkez ülkene kurulur). Kendi ${k.city} sanayi parselini alıp üzerine fabrika kur.`, metric: `facc:${k.code}`, target: 1, reward: TL(300_000 * Math.max(1, k.priceIndex)), go: 'harita' });
  quests.push({ id: `u-${k.code}-itibar`, chapter: ch, order: order++, title: `${k.name}’da itibar 70`, lesson: `${k.name} şubendeki yerel itibarı 70’e çıkar: kaliteli bina teslim et, ihaleleri zamanında bitir.`, metric: `rep:${k.code}`, target: 70, reward: TL(800_000), go: 'ulkeler' });
}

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
  ['mission', 'Günlük görev', 'missionsClaimed', [1, 5, 10, 25, 50, 100], (n) => 50_000 * n, 'Ödülü alınan günlük görev sayısı. Her gün 3 yeni görev çıkar.', 'gorev'],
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

export const QUESTS: QuestDef[] = quests;
export const QUEST = Object.fromEntries(QUESTS.map((q) => [q.id, q])) as Record<string, QuestDef>;
export const QUEST_CHAPTERS = [...new Set(QUESTS.map((q) => q.chapter))];
export const STAFF_ROLE_COUNT = STAFF_ROLES.length;
