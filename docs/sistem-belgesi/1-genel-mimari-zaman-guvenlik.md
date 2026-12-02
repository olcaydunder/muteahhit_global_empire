# MÜTEAHHİT: GLOBAL EMPIRE — Sistem belgesi, bölüm 1/5

# MÜTEAHHİT: GLOBAL EMPIRE — Ayrıntılı sistem ve veritabanı belgesi

*Otomatik üretildi: 2026-12-02 · üretici: `infra/docs/gen-db-doc.ts` · denge sürümü: 2026.12-a1*

Bu belge canlı veritabanı şemasından, migration dosyalarından, oyun kuralı sabitlerinden ve sunucu kodundan otomatik çıkarılmıştır. Elle yazılan bölümler (amaç, akış, kurallar) kodla karşılaştırılarak yazıldı.

## İçindekiler
- 1. Genel bakış ve mimari
- 2. Zaman, para ve güvenlik ilkeleri
- 3. Arka plan işleri ve günlük hesap (accrue)
- 4. Veritabanı şeması (tablo tablo)
- 5. İlişki özeti (yabancı anahtarlar)
- 6. Hesap planı (muhasebe)
- 7. Defter kayıt kaynakları (hangi olay hangi hesaba)
- 8. API uç noktaları
- 9. Oyun kuralı sabitleri
- 10. Katalog verileri (bankalar, araçlar, sektörler, ürünler, ülkeler…)
- 11. Görev defteri özeti
- 12. Meslek sınavı soru bankaları
- 13. Testler
- Ek A. Migration SQL dosyaları (tam metin)

## 1. Genel bakış ve mimari

- **Tür:** kalıcı, çok oyunculu, sunucu otoriteli inşaat ve iş imparatorluğu oyunu (yatay ekran; web, PWA, Android APK).
- **Canlı:** https://muteahhit.201-18-215-185.sslip.io · Hostinger VPS (Ubuntu 24.04), systemd servisi `muteahhit`, port 8095, Caddy ile HTTPS.
- **Depo:** github.com/olcaydunder/muteahhit_global_empire, dal `main`. Sunucu 5 dakikada bir `main`i çekip derler ve yeniden başlatır (`infra/auto-update.sh`). Günlük veritabanı yedeği `/var/backups/muteahhit`.
- **Monorepo (npm workspaces):**
  - `packages/domain` — saf TypeScript oyun kuralları ve kataloglar (veritabanı bilmez; aynı kod sunucuda ve arayüzde).
  - `apps/api` — Fastify 5 + PostgreSQL 16 (`pg`), ESM, `tsx`. Tek süreçte HTTP + 1 sn’lik iş döngüsü (`main.ts`); ayrı `worker.ts` de çalıştırılabilir.
  - `apps/web` — React 18 + Vite 5; harita Leaflet 1.9 + MapLibre (OpenFreeMap vektör döşemeleri, WebGL yoksa OSM).
  - `mobile` — Capacitor Android kabuğu; APK sunucuda `infra/build-apk.sh` ile derlenir, `/indir/Muteahhit.apk`.
  - `infra` — kurulum (`install.sh`), otomatik güncelleme, APK derleme, Türkiye coğrafya verisi üretimi (`data/build-tr-geo.py`).
- **Coğrafya verisi:** `apps/api/data/tr-geo.json` (~3,7 MB): 81 il, 973 ilçe (`ilc-<id>`), 50.405 mahalle/köy (`mh-`/`ky-`). Kaynaklar: turkiye-api (MIT; ad, nüfus), geoBoundaries TUR ADM1/ADM2 (OSM, ODbL; sınırlar), Natural Earth (göller).
- **Kaynak dosyalar (sunucu):**
  - `apps/api/src/a4.ts` (265 satır) — A4: ekip (işe alım/çıkarma, maaş), satış yetkisi (danışman müşteriyle kendisi görüşür), oyuncular arası arsa pazarı (iki şirket tek işlemde, kilit sırası id'ye göre) ve kiralama.
  - `apps/api/src/a5.ts` (255 satır) — A5: tesis kurma/yükseltme/durdurma/kapatma, Ar-Ge, dünya pazarında alım-satım. Para hareketleri defterden; şirket satırı her işlemde önce kilitlenir.
  - `apps/api/src/a6.ts` (195 satır) — A6: 30 ülke, şube açma (ülke bazlı itibar ve başlangıç limitleri) ve kamu ihaleleri.
  - `apps/api/src/a7.ts` (321 satır) — A7: arkadaşlık, mesajlaşma (özel + dünya sohbeti), engelleme ve şikâyet, günlük giriş ödülü, günlük görevler, başarımlar ve haftalık lig sezonları. Ödüller defterden "Ödül ve görev gelirleri" hesabına yazılır; ilerleme s
  - `apps/api/src/a8.ts` (126 satır) — A8: Google / Facebook ile giriş (ortam değişkeniyle açılır), KVKK veri dökümü ve hesap silme. Sağlayıcı anahtarları depoda tutulmaz: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, FACEBOOK_APP_ID, FACEBOOK_APP_SECRET, PUBLIC_UR
  - `apps/api/src/app.ts` (311 satır)
  - `apps/api/src/auth.ts` (82 satır) — Paylaşımlı hız sınırı (PostgreSQL): çok süreçte ve yeniden başlatmadan sonra da geçerli. Anahtar örn. `login:<ip>`; IP, yalnız yerel vekil (Caddy) güvenilir sayılarak alınır (app.ts trustProxy: 'loopback').
  - `apps/api/src/bank.ts` (147 satır) — Bankalar ve yatırım: kredi puanı ekranı, banka teklifleri, vadeli kredi kullandırımı, krediye özel erken ödeme, altın alım-satımı. Tutar, faiz, vade ve fiyatlar sunucuda hesaplanır; istemci yalnız niyet gönderir.
  - `apps/api/src/bankcore.ts` (85 satır) — Banka çekirdeği: kredi puanı hareketleri ve günlük taksit tahsilatı. game.ts'i içe aktarmaz (döngü yok).
  - `apps/api/src/contracts.ts` (46 satır) — A6: kazanılan kamu ihalelerinin (taahhüt) sunucu saatine göre ilerlemesi. İlerleme süreyle doğrusal; idare her yerleştirmede ilerleme kadar hakediş öder, yüklenici gerçek maliyeti öder. Bitince teminat iade edilir, şube 
  - `apps/api/src/db.ts` (129 satır) — Geliştirme varsayılanı yalnız üretim dışında; üretimde DATABASE_URL yoksa açılış durur.
  - `apps/api/src/diploma.ts` (16 satır) — Diploma sorgusu (döngüsel içe aktarmayı önlemek için ayrı küçük modül).
  - `apps/api/src/examBanks.ts` (302 satır) — Meslek sınavı soru bankaları — YALNIZ SUNUCU. İstemci paketine (web/APK) girmemeli; packages/domain bu dosyayı içe aktarmaz. Biçim: [soru, doğru, yanlış1, yanlış2, yanlış3]. Sorular genel bilgi ölçer; mesleki tavsiye değ
  - `apps/api/src/exams.ts` (241 satır) — Meslek sınavları ve sokak hayvanları. Sınav: bankadan rastgele 30 soru, seçenek sırası karıştırılır ve doğru cevaplar YALNIZ sunucuda tutulur. İstemci yalnızca seçtiği şık numaralarını gönderir; puanı sunucu hesaplar. 21
  - `apps/api/src/game.ts` (838 satır) — Sunucu otoriteli oyun servisleri. Her para hareketi defterden geçer; şirket satırı kilidi ile seri hale gelir. Kilit sırası: şirket → satış kuyruğu → proje → parsel/daire/müşteri.
  - `apps/api/src/garage.ts` (139 satır) — Garaj: sıfır araç (galeri), hasarlı araç pazarı, onarım, kiraya verme, kasko, galeriye satış.
  - `apps/api/src/garagecore.ts` (48 satır) — Araç çekirdeği: kiradaki araçların günlük kira/bakım/yıpranma/kaza hesabı, kasko, onarım bitişi. game.ts'i içe aktarmaz.
  - `apps/api/src/jobs.ts` (67 satır) — Arka plan işleri. Her iş kendi hata yalıtımıyla çalışır: biri hata verirse diğerleri o turda yine çalışır. İş başına son çalışma süresi, hata sayısı ve son hata tutulur (/api/health/jobs). Aynı anda tek tur çalışır.
  - `apps/api/src/land.ts` (323 satır) — Arazi ekranı ve işlemleri: il/ilçe/mahalle listeleri, mahalle parselleri, parsel ayrıntısı (nitelik, ağaçlar, başvuru seçenekleri), başvuru açma, ekim, fidan dikimi, hasat, kira feshi ve "arazilerim" özeti. Para hareketl
  - `apps/api/src/landcore.ts` (247 satır) — Arazi çekirdeği: mahalle/köy parsellerinin tembel üretimi ve zamanla ilerleyen süreçler (başvuru aşamaları, hazine kira tahsilatı, yetişen ürünler). game.ts'i içe aktarmaz (döngü yok).
  - `apps/api/src/ledger.ts` (57 satır) — Tek doğruluk kaynağı: dengeli yevmiye kaydı yazar. Aynı (şirket, kaynak, kaynakId) ikinci kez yazılmaz. @returns true yeni kayıt yazıldıysa, false daha önce yazılmışsa (idempotent)
  - `apps/api/src/main.ts` (38 satır)
  - `apps/api/src/mezat.ts` (270 satır) — Mezat (açık artırma): oyuncular mal, arsa, yarım kalmış inşaat ve araçlarını satar. Teklif tutarı emanete (127) alınır; geçilen teklif anında iade edilir. Bitişte devir tek işlemde yapılır. Satıcıdan %3 komisyon. Son 60 
  - `apps/api/src/npc.ts` (226 satır) — NPC şirketlerin kurulması ve hamleleri. NPC'ler oyuncularla AYNI işlevleri çağırır (submitBid, createAuction, placeBid, buyParcel…): ayrı bir kural yolu yoktur, yalnız karar veren kod farklıdır. Kararlar oyuncunun gizli 
  - `apps/api/src/production.ts` (133 satır) — A5 üretim motoru: tesislerin sunucu saatine göre üretimi, günlük gider/amortisman ve dünya pazarına satış. game.ts'ten çağrılır; game.ts'i içe aktarmaz (döngüsel bağımlılık yok).
  - `apps/api/src/quests.ts` (126 satır) — Görev defteri sunucusu: tüm ölçütler tek seferde, gruplanmış sorgularla hesaplanır.
  - `apps/api/src/secret.ts` (38 satır) — Sunucu sırrı ve gizli anahtarlı rastgelelik. Oyun sonuçları (müşteri bütçesi, pazarlık zarı, ihale gerçek maliyeti, imar/kaza/hasat sonuçları, altın fiyatı gürültüsü) herkese açık kimliklerden türetiliyordu; kodu bilen b
  - `apps/api/src/stats.ts` (200 satır) — Şirket paneli ve sıralamalar: oyun günü başına anlık görüntü (grafikler), "sen yokken" özeti, çok kategorili sıralama (şirket ve kurucu adıyla) ve haftalık kategori ödülleri.
  - `apps/api/src/straycore.ts` (51 satır) — Sokak hayvanı istasyonlarının günlük maması (accrue içinden çağrılır) ve iyilik puanı → itibar.
  - `apps/api/src/streetjobs.ts` (63 satır) — Hazır gelişim bölgesi (eski, tohumlanmış) parsellerini gerçek sokaklara oturtan arka plan işi. Her turda en çok bir semt işlenir. Parselin alanı, fiyatı, sahibi ve imar hakları değişmez; yalnız haritadaki yeri/şekli, sem
  - `apps/api/src/streets.ts` (198 satır) — Gerçek sokak verisi: OpenFreeMap (OpenStreetMap tabanlı, ücretsiz, anahtarsız) vektör karolarından bir bölgenin yollarını, sularını, binalarını ve arazi kullanımını çıkarır. İstemcideki harita da aynı karoları çizdiği iç
  - `apps/api/src/trgeo.ts` (151 satır) — Türkiye il → ilçe → mahalle/köy verisi (apps/api/data/tr-geo.json; üretim betiği infra/data/build-tr-geo.py). Kaynak: turkiye-api (MIT) adları ve nüfusları; ilçe sınırları © OpenStreetMap katkıcıları (ODbL, geoBoundaries
  - `apps/api/src/worker.ts` (10 satır)
  - `apps/api/src/worldfeed.ts` (33 satır) — Dünya haber akışı: şirketlerin herkese açık, kayda değer hareketleri (ihale kazanma, teslim, mezat, arsa, diploma). Gerçek ve NPC şirket olayları birlikte ama etiketli gösterilir. Özel finans bilgisi (nakit, borç) yazılm
  - `apps/api/src/worldgeo.ts` (121 satır) — Dünya coğrafyası: gerçek kara/ülke sınırları, göller ve yerleşimler (Natural Earth 1:10m, kamu malı). Parsel üretiminde "bu nokta hangi ülkenin karasında?" sorusunu yanıtlar. Veri: apps/api/data/world-geo.json (infra/dat
  - `apps/api/src/worldland.ts` (121 satır) — Dünya parselleri: haritada dokunulan her kara noktası için 0,005° hücrenin parsellerini üretir (ilk açılışta, kalıcı). Parseller gerçek kara/ülke sınırına ve göllere göre süzülür; Türkiye'de ilçeye bağlanır ve mahalle kü
- **Kaynak dosyalar (kurallar):**
  - `packages/domain/src/blocks.ts` (219 satır)
  - `packages/domain/src/catalog.ts` (262 satır)
  - `packages/domain/src/design.ts` (165 satır)
  - `packages/domain/src/finance.ts` (105 satır)
  - `packages/domain/src/garage.ts` (96 satır)
  - `packages/domain/src/geo.ts` (102 satır)
  - `packages/domain/src/index.ts` (21 satır)
  - `packages/domain/src/land.ts` (729 satır)
  - `packages/domain/src/market.ts` (100 satır)
  - `packages/domain/src/money.ts` (47 satır)
  - `packages/domain/src/npc.ts` (56 satır)
  - `packages/domain/src/professions.ts` (54 satır)
  - `packages/domain/src/provinces.ts` (44 satır)
  - `packages/domain/src/questbook.ts` (208 satır)
  - `packages/domain/src/rng.ts` (50 satır)
  - `packages/domain/src/sectors.ts` (429 satır)
  - `packages/domain/src/social.ts` (83 satır)
  - `packages/domain/src/staff.ts` (62 satır)
  - `packages/domain/src/tenders.ts` (74 satır)
  - `packages/domain/src/time.ts` (24 satır)
  - `packages/domain/src/world.ts` (74 satır)
  - `packages/domain/src/worldcountries.ts` (244 satır)

## 2. Zaman, para ve güvenlik ilkeleri

- **Oyun zamanı:** 1 gerçek saat = 1 oyun günü (`TIME.realMsPerGameDay` = 3600000 ms). Dünya başlangıcı: 1796083200000, oyun takvimi 1798761600000 tarihinden başlar. Sunucu saati tek doğrudur; istemci zamanı kabul edilmez.
- **Para:** her tutar **kuruş (minor) cinsinden tam sayı** (`bigint`). 1 ₺ = 100. Belgedeki tablolarda para alanlarının yanına ₺ karşılığı yazıldı. Ülke para birimleri `COUNTRIES.fx` ile çevrilir; defter TRY tutar.
- **Üst sınır:** MONEY_LIMIT = 9000000000000000 kuruş.
- **Çift taraflı defter:** her para hareketi `post()` ile fiş olarak yazılır. Denge üç katmanda korunur: (1) `post()` borç = alacak ve güvenli tam sayı denetler; (2) veritabanında COMMIT anında çalışan ertelenmiş tetik (`journal_entry_balanced`) dengesiz ya da iki satırdan az fişi reddeder; (3) bileşik yabancı anahtar satırın şirketini fişin şirketine bağlar, `account_codes` tanımsız hesabı reddeder. `(company_id, source, source_id)` tekil olduğu için aynı olay ikinci kez yazılamaz (idempotent). Fiş ve satırlar tetikle değiştirilemez/silinemez; düzeltme ters kayıtla yapılır.
- **Kilit sırası:** işlemlerde önce şirket satırı `FOR UPDATE` kilitlenir; iki şirket varsa id sırasıyla kilitlenir (kilitlenme/deadlock önlemi). Arka plan işleri `FOR UPDATE SKIP LOCKED` kullanır; birden çok worker güvenle çalışır.
- **Güvenmeme ilkesi:** istemciden gelen para, fiyat, kalite, rol, süre, puan kabul edilmez; hepsi sunucuda hesaplanır. Sınav cevap anahtarı istemciye gönderilmez.
- **Hesap güvenliği:** argon2id parola; oturum belirteci sha256 özetiyle; çerez HttpOnly + SameSite; her yazma isteğinde `x-requested-with: mge` başlığı (CSRF). Hız sınırı veritabanında paylaşımlı (`rate_limits`): kayıt IP başına saatte 10, giriş IP başına 10 dakikada 20 ve hesap başına 15, OAuth 10 dakikada 30. IP yalnız yerel vekilden (Caddy) gelen başlığa güvenilerek alınır (`trustProxy: loopback`).
- **Gizlilik:** oyun gerçek kimlik, adres, telefon veya ödeme bilgisi istemez; ancak e-posta, kullanıcı adı, oturum ve IP kayıtları kişisel veridir ve işlenir. KVKK veri dökümü ve anonimleştirerek hesap silme vardır (hukuki uygunluk ayrıca değerlendirilmelidir). Gerçek ödeme ve banka bağlantısı yok; bankalar ve araç markaları kurgusal.
- **Rastgelelik:** `rng(tohum)` herkese açık deterministik (FNV + mulberry32; harita/parsel üretimi). Gizli sonuçlar (müşteri bütçesi, pazarlık zarı, ihale gerçek maliyeti, imar/söküm/kaza/hasat şansı, altın fiyatı gürültüsü) `srng(tohum)` ile üretilir: tohum sunucu sırrıyla HMAC-SHA256 karılır (`apps/api/src/secret.ts`). Aynı olay yine aynı sonucu verir ama kodu bilen oyuncu sonucu önceden hesaplayamaz.

## 3. Arka plan işleri ve günlük hesap (accrue)

Her 1 saniyede bir şu sırayla çalışır (`apps/api/src/jobs.ts`; `main.ts` gömülü, `worker.ts` ayrı süreç). Her iş kendi hata yalıtımıyla çalışır; biri hata verse de diğerleri o turda çalışır. Süre ve hata sayaçları `/api/health/jobs` ucundadır (hata metni dışarı verilmez):

1. `processSales` — satış kuyruklarına müşteri üretir, süresi dolan görüşmeleri kapatır.
1. `autoSales` — satış yetkisi verilen danışmanların müşterilerle görüşmesi.
1. `closeTenders` — süresi biten ihaleleri açar, kazananı belirler, teminatları iade eder.
1. `ensureTenders` — her ülkede açık ihale sayısını hedefe tamamlar (Türkiye 400, diğer ülkeler 60 → toplam 2.140).
1. `closeSeasons` — haftalık lig kapanışı ve ödüller.
1. `settleAll` — bütün şirketlerin bekleyen zaman işlerini kapatır (aşağıdaki accrue).
1. `takeSnapshots` — grafikler için şirket anlık görüntüsü.
1. `closeRankingWeeks` — 10 kategorili haftalık sıralama ödülleri.
1. `closeAuctions` — süresi biten mezatları sonuçlandırır (emanet → satıcı, komisyon).

**settleCompany / accrue** (şirket bazında, geçen her oyun günü için sırayla):

- İnşaat iş kalemlerinin ilerlemesi; biten kalemin hakedişi (nakit yoksa borç ve şantiye durması); biten projenin tamamlanması (kalite, daire değeri, maliyet dağıtımı, kredi puanı +10).
- Tesis döngüleri: girdi tüketimi, üretim, otomatik alım/satım, tesis gideri ve amortisman.
- Günlük genel gider ve maaşlar; kira gelirleri.
- Eski tip döner kredi faizi.
- `bankDay`: banka kredisi taksitleri (anapara + faiz), gecikme ve temerrüt (faiz ×1,5), temerrütteki krediden zorla tahsil, kredi puanı olayları.
- `garageDay`: araç kira geliri, %15 bakım gideri, yıpranma, kaza olasılığı (kaskoda %10 muafiyet ve onarım), kasko primi.
- `strayDay`: sokak hayvanı istasyonlarına günlük 5 kg mama (stoktan ya da perakende), iyilik puanı.
- `scoreDays` (döngü sonrası): ödenmemiş borç ve borç oranına göre günlük kredi puanı etkisi (bu cezalar puanı 900’ün altına indiremez).
- Arazi: tarla/bahçe hasat zamanları, başvuru aşamaları, hazine kirası (`settleLand`).

