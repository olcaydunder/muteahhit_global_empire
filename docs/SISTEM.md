# MÜTEAHHİT: GLOBAL EMPIRE — Sistemin şu anki hali

*Güncelleme: 2 Aralık 2026 · Son sürüm: `488732c` (Faz 3)*

Yatay ekranda oynanan, çok oyunculu bir inşaat ve iş imparatorluğu oyunu. Kurallar sunucuda işler. Tarayıcıda, ana ekrana eklenen uygulama (PWA) olarak ve Android APK ile açılır.

| | |
|---|---|
| **Canlı adres** | https://muteahhit.201-18-215-185.sslip.io |
| **Sunucu** | Hostinger VPS "OYUN SUNUCULARI" (Ubuntu 24.04), servis `muteahhit`, port 8095, HTTPS (Caddy) |
| **Kod** | github.com/olcaydunder/muteahhit_global_empire (dal: `main`) |
| **İletişim** | pcvetpc@gmail.com |
| **Zaman** | 1 gerçek saat = 1 oyun günü · haftalık lig ve sıralama |
| **Testler** | 96 otomatik test gerçek PostgreSQL 16 üzerinde geçiyor |

> ⚠️ **VPS'in süresi 4 Aralık 2026'da doluyor.** Hostinger panelinden yenilenmezse oyun kapanır.

---

## 1. Hesap ve güvenlik
- Kayıt, giriş, çıkış ve tüm cihazlardan çıkış var.
- Parolalar argon2id ile, oturum belirteci sha256 ile saklanır. Çerez HttpOnly ve SameSite; her istekte CSRF başlığı zorunlu.
- Kayıt ve giriş denemeleri IP başına sınırlı.
- Google ve Facebook ile giriş hazır. Düğmeler, anahtarlar sunucudaki `/etc/muteahhit.env` dosyasına girilince görünür.
- KVKK: aydınlatma metni, kullanım koşulları, "verilerimi indir" ve "hesabımı sil" (anonimleştirme).
- İstemciden gelen para, kalite, rol ve zaman bilgisine güvenilmez; hepsini sunucu hesaplar.

## 2. Şirket ve başlangıç
3 başlangıç senaryosu var:

| Senaryo | Nakit | Not |
|---|---|---|
| Sıfırdan müteahhit | 12 Mn ₺ | Düşük gider, düşük kredi limiti |
| Aile şirketi | 30 Mn ₺ | Tecrübeli ekip, yüksek sabit gider |
| Yatırım destekli | 50 Mn ₺ | Büyük projeye erişim, yüksek beklenti |

Açılış ekranında yükselen şehir, vinç ve aşamalı yükleme çubuğu var.

## 3. Harita ve arazi
- **Harita:** OpenFreeMap vektör harita (MapLibre). Cihazda WebGL yoksa OpenStreetMap yedeğine geçer.
- **Türkiye:**
  - 81 il, 973 ilçe ve 50.405 mahalle/köy, il → ilçe → mahalle sırasıyla seçilir.
  - İlçe sınırları gerçek (geoBoundaries / OSM).
  - Göller parsel dışında kalır (Natural Earth).
- **Parseller:**
  - Mahalle başına 50–200 parsel, gerçekçi ve kare olmayan şekillerde. Türkiye genelinde yaklaşık 5,1 milyon olası parsel var.
  - Parseller, bir mahalle ilk açıldığında üretilir.
- **Arsa türleri:**
  - İmarlı arsa
  - İmarsız tarla
  - Bahçe (14 meyve ve bitki türü: elma, vişne, gül vb.)
  - Hazine arazisi (kiralanabilir)
  - Mera (kiralanamaz)
- **Toprak:** sınıfı, sulama ve korunan toprak kuralları var.
- **Tarım:**
  - Tarla: 12 tarla ürünü ekilir ve hasat edilir.
  - Bahçe: her sezon bir hasat (sezon 30 dk), ağaç yaşı verimi etkiler.
  - Hazine tarlası sezonluk kirayla kiralanır.
- **Başvuru sistemi (A'dan Z'ye):**
  - İmar başvurusu: 5 aşamalı, onaylanma ihtimali var.
  - Ağaç söküm izni.
  - Kiralama başvurusu.
  - Harç ve itiraz süreçleri.
- **Dünya parselleri:** haritada dünyanın her yerinde karaya dokununca o bölgenin parselleri açılır; parseller gerçek kara ve ülke sınırlarına uyar (denize, göle, komşu ülkeye taşmaz). 238 ülke ve bölge var; 30 çekirdek ülkenin hazır semtleri de duruyor. Ayrıntı: `docs/dunya-parselleri.md`.
- **Yönetici paneli:** `/yonetim` adresi ve ayrı Android uygulaması. Oyuncuları görme, hediye (tek kişiye ya da herkese), kesinti, engelleme, parola sıfırlama, duyuru, elle haber yayınlama, parsel fiyatı ve parsel hediyesi, sunucu durumu. Değiştiren işlemler parola kilidi ister ve değiştirilemez kayda geçer. Ayrıntı: `docs/yonetici-paneli.md`.
- **Grafik (3B tema):** tüm ekranlarda kabartmalı, ışık-gölgeli düğmeler ve paneller; sol menüde renkli 3B simge karoları; her düğmede metnine göre simge; Genel ekranda şirketin gerçek sayılarına göre çizilen hareketli **3B şirket şehri** (binalar, şantiyeler ve vinçler, bacası tüten tesisler, tarlalar, boş arsalar; gece-gündüz). Tamamı SVG ve CSS'tir, hazır görsel ya da başka oyunun çizimi kullanılmaz.
- **Görevler:** görev defteri 7.418 göreve çıktı (önceki 1.836'nın 4 katı): her sektör, ülke, il, semt, ürün ve tasarım için ek kademeler. Dönemsel görevler: günlük 12, haftalık 8, aylık 8, sezonluk 8 görev; her dönemin tüm görevleri bitince sandık açılır (750 bin, 5 Mn, 25 Mn, 100 Mn ₺). İlerleme defter kayıtlarından sunucuda sayılır.
- **Ülke haberleri ve afetler:** yaklaşık 8 dakikada bir imar kararı, yatırım, afet (deprem, sel, yangın, elektrik kesintisi…) ya da ekonomi haberi çıkar; bulunduğu yerde arsa ve daire fiyatını, talebi, inşaat maliyetini ve kredi faizini değiştirir. Afetler bölgedeki tesis ve şantiyelere hasar verir. Ayrıntı: `docs/haberler.md`.
- **Arazi kuralları:** sahipsiz her özel parsel satılıktır (yapılı olanlar dâhil). Mera, orman, park ve kamu alanları satılmaz; devletten işletme hakkıyla kiralanır ve her sezon gelir ya da odun getirir (en çok 8 işletme kirası).
- **Sokağa uyumlu parseller:** parseller gerçek sokaklara, kıyıya ve binalara göre üretilir; yolun ya da suyun üstüne parsel gelmez. Üzerinde bina olan parsel "yapılı" görünür ve satılmaz; park, orman, okul gibi alanlar kamu parselidir. Hazır gelişim bölgeleri ve daha önce açılmış bölgeler de buna göre yenilenir (sahipli parsel korunur). Ayrıntı: `docs/sokaga-uyumlu-parseller.md`.
- **Arsa pazarı:** oyuncular boş arsalarını birbirine satar (%2 komisyon). Doğrudan alım ve pazarlık (karşı teklif) yapılabilir.

## 4. İnşaat
- **Tasarım:** kat sayısı, taban alanı, daire tipi, bitiş kalitesi, beton sınıfı, taşeron (ekonomik, dengeli, güvenilir) ve üslup seçilir.
  - KAKS, TAKS, çekme mesafesi, kat sınırı ve kalite kapısı sunucuda denetlenir.
- **Ruhsat** yaklaşık 15 sn, **bina** yaklaşık 6 dk sürer.
- **İş programı:** iş kalemleri sırayla ilerler ve her kalem bitince hakediş ödenir. Nakit yetmezse borca yazılır ve şantiye durur.
- **Tamamlanma:** kalite puanı ve daire piyasa değeri hesaplanır, daireler stoka geçer.
- **Satış:**
  - 10 sn'de bir müşteri gelir.
  - Pazarlık yapılır: karşı teklif, kabul ya da red.
  - Satış danışmanına yetki verilirse müşterilerle kendisi görüşür.
- **Kiralama:** satılmamış daireler kiraya verilir, her gün kira geliri gelir.
- **Ekip:**
  - Satış danışmanı: pazarlıkta yardım eder ve satış yetkisi alabilir.
  - Mimar: ruhsat süresini ve bedelini düşürür.
  - Şantiye şefi: inşaatı hızlandırır, kaliteyi yükseltir.
  - Adaylar her oyun günü yenilenir. Maaş ve tazminat var.

## 5. Sanayi ve ticaret
- **192 sektör** 20 kategoride: tarım, hayvancılık, ormancılık, madencilik, yapı malzemeleri, metal, kimya, tekstil, mobilya, gıda, enerji, otomotiv, lojistik, inşaat hizmetleri, turizm, perakende, teknoloji, sağlık, hizmet, eğitim.
- **206 ürün** ve tam üretim zincirleri (ör. buğday → un → makarna, pamuk → iplik → kumaş → giyim, kalker + kil → çimento → hazır beton).
- **Dünya pazarı:** fiyat arz ve talebe göre oluşur. İthal alım ve depo var.
- **Tesis yönetimi:** Ar-Ge, tesis seviyesi, durdur, başlat, kapat, otomatik alım ve satım.
- **Süreler:** tesis kurulumu yaklaşık 30 sn, üretim döngüsü 1–3 dk.

## 6. Ülkeler ve kamu ihaleleri
- 30 ülkede şube açılır. Her ülkenin kendi itibarı ve başlangıç limitleri var.
- **2.140 açık ihale:** Türkiye'de 400 (81 ile dağılı), diğer her ülkede 60.
- İhale kuralları: kapalı zarf, teminat, aşırı düşük teklif elemesi, süreyle ilerleyen taahhüt ve hakediş.
- İhale ekranında kategori, arama ve sıralama filtreleri var.

## 7. Finans (Faz 1)
- **Muhasebe:** çift taraflı defter, kayıtlar değiştirilemez (yalnız ekleme). Bilanço, gelir tablosu ve hesap dökümü var.
- **10 kurgusal banka**, her birinin faizi, vadesi ve limiti farklı:

| Banka | Tür | En düşük puan | Vadeler (gün) |
|---|---|---|---|
| Anadolu Yıldızı Bankası | Mevduat | 1150 | 30 / 90 / 180 |
| Karadeniz Esnaf Bankası | Esnaf (erken kapama cezasız) | 1150 | 15 / 30 / 60 |
| Toros Tarım Kredi Bankası | Tarım (arazisi olana ucuz) | 1200 | 90 / 180 / 365 |
| Ege Mavi Katılım Bankası | Katılım (kâr payı) | 1250 | 60 / 120 / 240 |
| Mezopotamya Ticaret Bankası | Ticari (sanayiciye uygun) | 1250 | 90 / 180 / 365 |
| Boğaziçi Kalkınma Bankası | Kalkınma (proje kredisi) | 1300 | 90 / 180 / 365 |
| Marmara Dijital Bank | Dijital (masrafsız) | 1350 | 30 / 60 / 90 |
| Lale Kalkınma ve İhracat Bankası | Eximbank tipi (ihale kazanana) | 1400 | 120 / 240 / 365 |
| Kapadokya Yatırım Bankası | Yatırım | 1500 | 180 / 365 / 720 |
| Hisar Özel Bankacılık | Özel bankacılık | 1700 | 365 / 720 |

- **Kredi puanı 0–1900:** başlangıç 1350. **1150'nin altına hiçbir banka kredi vermez.**
  - Puanı yükseltenler: düzenli taksit, kapanan kredi, teslim edilen iş, tamamlanan ihale.
  - Puanı düşürenler: geciken taksit, temerrüt, ödenmemiş borç, yüksek borç oranı, kredi sorgusu.
- **Krediler** vadeli ve günlük taksitli. Dosya masrafı ve erken kapama ücreti var. Ödenmezse önce gecikme, sonra temerrüt olur (faiz ×1,5).
- **Altın:** gram altın alınıp satılır. Fiyat gün içinde 15 dakikalık aralıklarla değişir; alış ve satış arasında fark var.
- **Sen yokken özeti:** oyuncu 1 dakikadan uzun süre dışarıdaysa döndüğünde neler olduğu listelenir.
- **Şirket paneli:**
  - Oyundaki sıran
  - Net varlık ve nakit grafiği
  - Günlük kâr
  - Haftalık gelir ve gider dağılımı
  - Varlık sayıları
- **10 kategorili sıralama:** net varlık, haftanın kârı, son 30 gün kârı, toplam kâr, haftanın en büyük işi, kredi puanı, teslim edilen iş, haftanın hasadı, haftanın ihaleleri, altın kasası.
  - Haftalık kategorilerde ilk 3'e para ödülü verilir.
  - Her satırda şirket adı da görünür.
- **Animasyonlar:** sayılar sayarak artar, grafikler çizilerek gelir, kartlar kayarak ve büyüyerek açılır. Telefonda "hareketi azalt" ayarı açıksa animasyonlar kapanır.

## 8. Mezat ve garaj (Faz 2)
- **Mezat (lot sistemi):** mal, arsa, yarım kalmış inşaat ve araç açık artırmaya çıkarılır.
  - Süre seçenekleri: 10 dk, 30 dk, 1 sa, 3 sa, 12 sa.
  - En az %2 artırım. "Hemen al" fiyatı konabilir.
  - Teklif emanete alınır; geçilen teklif sahibine para iade edilir.
  - Son 60 saniyede teklif gelirse süre 60 sn uzar.
  - Satıcı %3 komisyon öder. Bir şirket aynı anda en çok 20 ilan açabilir.
  - Her ilanın altında piyasa ortalaması ve fiyatın ortalamanın üstünde mi altında mı olduğu yazar.
- **Garaj:** 20 kurgusal model var (şehir arabası, SUV, elektrikli, panelvan, kamyonet, minibüs, limuzin, spor, klasik, motosiklet, ekskavatör, beton mikseri, mobil vinç, traktör…).
  - Araç kiraya verilir; kiranın %15'i bakım gideri olur.
  - Araç yıpranır ve kaza riski taşır.
  - Kasko yaptırılabilir; kazada onarımın %10'u sahibine kalır.
  - Hasarlı araç pazarından ucuz araç alınıp onarılır ve satılır.
  - Bayiye satış, piyasa değerinin %85'i ile olur.

## 9. Meslekler ve sokak dostları (Faz 3)
- **8 meslek sınavı:** veteriner hekimlik (42 soru), eczacılık (40), tıp (32), diş hekimliği (30), mali müşavirlik (32), mimarlık (32), inşaat mühendisliği (30), ziraat mühendisliği (30).
  - Her sınavda rastgele 30 soru gelir ve şıkların sırası karışır.
  - **21 doğru ile mezun olunur.** Süre 30 dk; kalan 5 dk sonra yeniden girebilir.
  - Doğru cevaplar yalnız sunucuda tutulur. Sınav bitince cevap anahtarı gösterilir.
- **Diploma gereken işletmeler:**

| İşletme | Gereken diploma |
|---|---|
| Eczane | Eczacı |
| Veteriner kliniği | Veteriner Hekim |
| Poliklinik, özel hastane | Hekim |
| Diş kliniği | Diş Hekimi |
| Mali müşavirlik bürosu | Mali Müşavir |
| Mimarlık ofisi | Mimar |

- **Diploma avantajları:**
  - Mimar: ruhsat bedeli %15 azalır.
  - İnşaat mühendisi: şantiye %5 hızlanır.
  - Mali müşavir: daire satış vergisi %10 azalır.
  - Ziraat mühendisi: hasat %10 artar.
- **Yeni işletmeler:** pastane, özel hastane, diş kliniği.
- **Sokak dostları:**
  - Mama verme: saatte en çok 4 kez, her seferinde 25 kg. Depoda mama varsa önce o kullanılır.
  - Tedavi: yalnız veteriner hekim yapabilir. 2.500 ₺, kendi veteriner kliniği varsa yarı fiyat.
  - Mama ve su istasyonu: kurulumu 30.000 ₺, her oyun günü 5 kg mama kendiliğinden konur, en çok 30 istasyon.
  - Her 25 iyilik puanı şirkete +1 itibar kazandırır. En çok hayvan doyuranların sıralaması da var.

## 9b. Canlı dünya (NPC şirketler ve dünya akışı)
- **40 yapay (NPC) şirket:** adlarında her zaman `[NPC]` yazar. Oyuncularla aynı kurallarla ihaleye teklif verir, dünya pazarından mal alıp mezata koyar, oyuncu ilanlarına piyasa değerinin altında teklif verir, arsa alıp arsa pazarına koyar.
- NPC'ler ödül, lig ve sohbete katılmaz; oyuncunun teklifini göremez; mezatta son 90 saniyede teklif vermez.
- **Dünya akışı:** Genel ekranında ihale kazananlar, teslim edilen projeler, mezat ve arsa hareketleri canlı listelenir; oyuncu ve NPC sayısı ayrı gösterilir.
- Dünya sırası ve ödüller yalnız gerçek oyuncular arasında hesaplanır.
- Ayrıntı: `docs/canli-dunya.md`.

## 10. Sosyal ve bağlılık
- Arkadaşlık, özel mesaj, dünya sohbeti, engelleme ve şikâyet.
- Günlük giriş ödülü, günlük görevler, 20 başarım, haftalık lig ve ödülleri.
- **1.628 görev:** eğitim zinciri; sektör, ülke, il ve semt görevleri; arazi ve hasat görevleri; meslek ve sokak dostları görevleri; kariyer basamakları.
- Bildirimler tıklanınca ilgili ekrana gider.

## 11. Ekranlar
Genel (şirket paneli) · Harita · Arazilerim · Projeler · Sanayi · İhale · Ülkeler · Ekip · Pazar · Finans · Mezat · Garaj · Meslekler · Sokak dostları · Görevler · Sosyal · Sıralama · Hesap

Tüm telefonlarda çalışır; iPhone çentiği için güvenli alan ve küçük ekran düzeni var.

## 12. Teknik altyapı
- **Kod yapısı:** tek depoda üç parça:
  - `packages/domain`: oyun kuralları
  - `apps/api`: sunucu (Fastify 5 + PostgreSQL 16)
  - `apps/web`: arayüz (React 18 + Vite)
  - Ayrıca `mobile` (Capacitor, Android) ve `infra` (kurulum ve güncelleme betikleri)
- **Para** kuruş cinsinden tam sayı olarak tutulur.
- **Veritabanı:** 13 migration (001 başlangıç … 013 meslekler).
- **Otomatik güncelleme:** sunucu GitHub'daki `main` dalını 5 dakikada bir kontrol eder, varsa yeni sürümü derleyip yeniden başlatır.
- **Yedek:** her gün `/var/backups/muteahhit` klasörüne.
- **Android APK:** sunucuda derlenir; oyunda Hesap menüsünden indirilir (`/indir/Muteahhit.apk`).
- **Kişisel veri:** oyun gerçek kimlik, adres veya ödeme bilgisi istemez; e-posta, kullanıcı adı, oturum ve IP kayıtları kişisel veridir ve KVKK kapsamında işlenir.
- **Telifli içerik yok:** banka ve araç markaları kurgusal. Haritada açık veri kullanılır (OpenFreeMap, OSM, geoBoundaries, Natural Earth); kaynakları belirtilir.

## 13. Kalan işler
**Faz 4 (sıradaki)**
- Zabıta şantiyeyi mühürleyebilecek; polis, belediye başkanı ve vergi müfettişi olayları olacak; düşük ihtimalli ek masraflar çıkacak.
- Mali müşavir, muhasebeci, avukat ve satışçı işe alınabilecek; bu olaylara karşı koruma sağlayacaklar.
- Satın alınan arsada gömü çıkabilecek. Devlet yarısına el koyacak; oyuncu o yarıyı değerinden geri alabilecek ya da müzeye bırakabilecek.

**Faz 5**
- Tüm sektörler için 3 boyutlu görünen görseller.
- Her sayfada daha çok hareket.
- Oyuna bağlayacak 100'den fazla sistem ve 1000'den fazla seçenek.

**Senin tarafında bekleyenler**
- VPS yenileme (4 Aralık'a kadar).
- Google/Facebook geliştirici anahtarları.
- AdMob reklamları ve Google Play'den ücretli reklam kaldırma (ayrı onayın gerekir).
- Play Store imza anahtarı.
- KVKK aydınlatma metnine veri sorumlusu bilgisi (ad/unvan, adres).
- Gerçek ödeme yok; sen ayrıca onaylamadan açılmayacak.

**Bilinen sınırlar**
- Hız sınırı tek sunucu belleğinde tutuluyor; birden çok sunucuya geçilirse Redis'e taşınmalı.
- Canlı oyunda giriş yapıp ekranları denemedim (izinsiz hesap açmadım). Ekranları kendi test sunucumda telefon boyutunda kontrol ettim.
