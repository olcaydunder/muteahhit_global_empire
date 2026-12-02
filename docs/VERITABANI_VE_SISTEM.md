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

## 4. Veritabanı şeması (tablo tablo)

Toplam **66 tablo**, 16 migration (001_init.sql … 016_sokaga_uyumlu_parsel.sql). Şema PostgreSQL 16; `gen_random_uuid()` kullanılır.

| tablo | oluşturan migration | amaç |
|---|---|---|
| `account_codes` | 014_defter_butunlugu.sql | Hesap planı: defter satırları yalnız bu kodlara yazılabilir (domain hesap planıyla açılışta eşitlenir). |
| `accounts` | 001_init.sql | Oyuncu hesabı: e-posta, kullanıcı adı, argon2id parola özeti, son görülme (sen yokken özeti için). |
| `achievements` | 006_sosyal.sql | Kazanılan başarımlar. |
| `auction_bids` | 012_mezat_garaj.sql | Mezat teklifleri (emanete alınan tutar). |
| `auctions` | 012_mezat_garaj.sql | Mezat ilanları: tür (mal/arsa/proje/araç), başlangıç, hemen al, bitiş, en yüksek teklif, durum. |
| `blocks` | 006_sosyal.sql | Engellenen oyuncular. |
| `branches` | 005_ulkeler_ihaleler.sql | Ülke şubeleri. |
| `cities` | 001_init.sql | Şehirler: 30 ülkenin semt haritalı şehirleri ve Türkiye illeri (domain CITIES: 110). |
| `companies` | 001_init.sql | Oyuncunun şirketi: ad, kısa ad, renk, itibar, senaryo, ana ülke, kredi puanı (0–1900), iyilik puanı. |
| `company_snapshots` | 011_finans.sql | Şirketin periyodik anlık görüntüsü (grafikler: net varlık, nakit, kâr). |
| `countries` | 001_init.sql | 30 ülke (domain COUNTRIES ile eşlenir): para birimi, vergi, faiz, açılma şartı. |
| `credit_events` | 011_finans.sql | Kredi puanı hareketleri (sebep, değişim, sonrası). |
| `daily_logins` | 006_sosyal.sql | Günlük giriş ödülü kayıtları. |
| `damaged_sold` | 012_mezat_garaj.sql | Hasarlı araç pazarındaki teklif yuvalarının satıldı kaydı. |
| `diplomas` | 013_meslekler.sql | Meslek diplomaları (şirket + meslek tekil, puan). |
| `districts` | 001_init.sql | Semtler / ilçeler: m² satış-arsa-inşaat değerleri, KAKS/TAKS, kat sınırı, zemin riski, talep. |
| `employees` | 002_ekip_pazar_kira.sql | Ekip: satış danışmanı, mimar, şantiye şefi (beceri, maaş). |
| `exam_attempts` | 013_meslekler.sql | Sınav denemeleri: seçilen sorular ve karıştırılmış şık sırası (yalnız sunucuda), süre, puan. |
| `facilities` | 003_tesisler.sql | Sanayi/hizmet tesisleri: sektör, seviye, durum, döngü, otomasyon ayarları. |
| `friendships` | 006_sosyal.sql | Arkadaşlık istekleri ve bağları. |
| `generated_mahalle` | 009_arazi.sql | Türkiye mahalle/köylerinin parsel üretim kaydı (tembel üretim, generator sürümü). |
| `gold_holdings` | 011_finans.sql | Şirket başına gram altın ve ortalama maliyet. |
| `gold_trades` | 011_finans.sql | Altın alım-satım işlemleri. |
| `idempotency_keys` | 001_init.sql | Aynı isteğin iki kez işlenmesini engelleyen anahtarlar. |
| `inventory` | 003_tesisler.sql | Şirket deposu: ürün (SKU) miktarı ve ortalama maliyet. |
| `journal_entries` | 001_init.sql | Muhasebe fişi başlığı. (company, source, source_id) tekil → aynı olay iki kez yazılamaz. occurred_at = oyun zamanı. |
| `journal_lines` | 001_init.sql | Fiş satırları (hesap kodu, borç, alacak). Yalnız ekleme; silme/değiştirme yok. Her fişte borç = alacak. |
| `land_applications` | 009_arazi.sql | İmar / ağaç söküm / kiralama başvuruları ve aşamaları. |
| `land_harvests` | 009_arazi.sql | Tarla ve bahçe hasat kayıtları. |
| `land_leases` | 009_arazi.sql | Hazine arazisi kiralamaları (sezonluk kira). |
| `lead_offers` | 001_init.sql | Müşteriyle pazarlık turları. |
| `leads` | 001_init.sql | Müşteriler (alıcı profili, bütçe, sabır). |
| `loans` | 001_init.sql | Krediler: banka, tutar, faiz, vade, günlük anapara, gecikme, temerrüt, durum. |
| `market_listings` | 002_ekip_pazar_kira.sql | Oyuncular arası arsa pazarı ilanları (yalnız parcel_id; daire/bina ilanı yoktur). |
| `message_reports` | 006_sosyal.sql | Mesaj şikâyetleri. |
| `messages` | 006_sosyal.sql | Özel mesajlar ve dünya sohbeti. |
| `mission_claims` | 006_sosyal.sql | Günlük görev ödülü alımları. |
| `notifications` | 001_init.sql | Bildirimler (önem, mesaj, ilgili ekran, tekrar önleme anahtarı). |
| `npc_state` | 015_canli_dunya.sql | NPC şirketlerin durumu: profil, sıradaki hamle zamanı, hamle sayısı, son hamle, sistemden aldığı/verdiği toplam nakit. |
| `oauth_identities` | 007_hesap_kvkk.sql | Google/Facebook hesap bağları (sağlayıcı + dış kimlik → hesap). |
| `parcel_offers` | 001_init.sql | Arsa pazarlık teklifleri (oyuncu teklifi, satıcı karşı teklifi). |
| `parcels` | 001_init.sql | Parseller: sahip, alan, geometri, imar durumu, toprak sınıfı, sulama, bahçe/ağaç, hazine/mera durumu, fiyat. |
| `payables` | 001_init.sql | Ödenmemiş borçlar (nakit yetmeyen hakediş vb.). |
| `plantings` | 009_arazi.sql | Tarla ekimleri (ürün, beklenen miktar, hasat zamanı). |
| `privacy_requests` | 007_hesap_kvkk.sql | KVKK veri dökümü ve hesap silme talepleri kaydı. |
| `projects` | 001_init.sql | İnşaat projeleri: tasarım (JSON), durum (tasarım/ruhsat/inşaat/tamam), ilerleme, kalite, engel sebebi. |
| `quest_claims` | 008_gorev_defteri.sql | Görev defteri ödül alımları. |
| `ranking_awards` | 011_finans.sql | Haftalık sıralama ödülleri. |
| `ranking_weeks_closed` | 011_finans.sql | Ödülü dağıtılmış sıralama haftaları. |
| `rate_limits` | 014_defter_butunlugu.sql | Paylaşımlı hız sınırı sayaçları (anahtar, sayı, sıfırlanma zamanı). |
| `research` | 003_tesisler.sql | Ar-Ge seviyeleri (sektör başına). |
| `sales_queues` | 001_init.sql | Proje başına müşteri kuyruğu durumu (10 sn’de bir müşteri). |
| `schema_migrations` | — | Uygulanmış migration dosyaları. |
| `season_entries` | 006_sosyal.sql | Haftalık lig girişleri / sonuçları. |
| `seasons_closed` | 006_sosyal.sql | Kapatılmış lig haftaları. |
| `sessions` | 001_init.sql | Oturumlar. Belirteç yalnız sha256 özetiyle saklanır; çerez HttpOnly. |
| `stray_care` | 013_meslekler.sql | Sokak hayvanı iyilikleri: besleme, tedavi, istasyon kurulumu, günlük istasyon dolumu. |
| `stray_stations` | 013_meslekler.sql | Sokak hayvanı mama ve su istasyonları. |
| `tender_bids` | 005_ulkeler_ihaleler.sql | İhale teklifleri (kapalı zarf, teminat). |
| `tenders` | 005_ulkeler_ihaleler.sql | Kamu ihaleleri: ülke, yer adı (metin), tür, kategori, yaklaşık maliyet, gizli gerçek maliyet, süre, durum, kazanan. Ayrı şehir kolonu yoktur. |
| `units` | 001_init.sql | Daireler: tip, net m², piyasa değeri, maliyet payı, liste fiyatı, durum (stok/satıldı/kirada). |
| `vehicles` | 012_mezat_garaj.sql | Garajdaki araçlar: model, kondisyon, hasar, kirada mı, kasko, onarımda mı. |
| `wbs_tasks` | 001_init.sql | Projenin iş kalemleri (hafriyat, kaba, cephe, tesisat, ince, ortak alan): süre, bedel, ilerleme, hakediş. |
| `world_events` | 015_canli_dunya.sql | Dünya haber akışı: şirketlerin herkese açık hareketleri (7 gün saklanır). |
| `world_sales` | 003_tesisler.sql | Dünya pazarındaki satış/alış hacmi (arz-talep fiyatı için). |
| `worlds` | 001_init.sql | Oyun dünyası (şu an tek dünya, WORLD_ID). Oyun zamanı başlangıcı. |

### `account_codes`

Hesap planı: defter satırları yalnız bu kodlara yazılabilir (domain hesap planıyla açılışta eşitlenir).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `code` 🔑 | text | evet |  |
| `name` | text | evet |  |
| `grp` | text | evet |  |

Kısıtlar:

- kontrol: `CHECK ((code ~ '^[0-9]{3}$'::text))`
- kontrol: `CHECK ((grp = ANY (ARRAY['varlik'::text, 'borc'::text, 'ozkaynak'::text, 'gelir'::text, 'gider'::text])))`
- birincil anahtar: `PRIMARY KEY (code)`

### `accounts`

Oyuncu hesabı: e-posta, kullanıcı adı, argon2id parola özeti, son görülme (sen yokken özeti için).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `email` | text | evet |  |
| `username` | text | evet |  |
| `password_hash` | text | evet |  |
| `created_at` | timestamp with time zone | evet | now() |
| `deleted_at` | timestamp with time zone |  |  |
| `kvkk_accepted_at` | timestamp with time zone |  |  |
| `last_seen_at` | timestamp with time zone |  |  |
| `is_npc` | boolean | evet | false |

Kısıtlar:

- birincil anahtar: `PRIMARY KEY (id)`

Ek indeksler:

- `CREATE UNIQUE INDEX accounts_email_uq ON accounts USING btree (lower(email)) WHERE (deleted_at IS NULL)`
- `CREATE UNIQUE INDEX accounts_username_uq ON accounts USING btree (lower(username)) WHERE (deleted_at IS NULL)`

### `achievements`

Kazanılan başarımlar.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `company_id` 🔑 | uuid | evet |  |
| `achievement_id` 🔑 | text | evet |  |
| `reward` | bigint | evet |  |
| `created_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (company_id, achievement_id)`

### `auction_bids`

Mezat teklifleri (emanete alınan tutar).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `auction_id` | uuid | evet |  |
| `company_id` | uuid | evet |  |
| `amount` | bigint | evet |  |
| `status` | text | evet | 'leading'::text |
| `at` | timestamp with time zone | evet |  |

Kısıtlar:

- kontrol: `CHECK ((amount > 0))`
- kontrol: `CHECK ((status = ANY (ARRAY['leading'::text, 'outbid'::text, 'won'::text, 'refunded'::text])))`
- yabancı anahtar: `FOREIGN KEY (auction_id) REFERENCES auctions(id)`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (id)`

Ek indeksler:

- `CREATE INDEX auction_bids_auction ON auction_bids USING btree (auction_id, amount DESC)`

### `auctions`

Mezat ilanları: tür (mal/arsa/proje/araç), başlangıç, hemen al, bitiş, en yüksek teklif, durum.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `seller_company_id` | uuid | evet |  |
| `item_type` | text | evet |  |
| `item_ref` | text | evet |  |
| `qty` | numeric |  |  |
| `title` | text | evet |  |
| `detail` | text |  |  |
| `book_value` | bigint | evet | 0 |
| `market_price` | bigint | evet | 0 |
| `start_price` | bigint | evet |  |
| `buy_now` | bigint |  |  |
| `status` | text | evet | 'active'::text |
| `ends_at` | timestamp with time zone | evet |  |
| `highest_bid` | bigint |  |  |
| `highest_bidder` | uuid |  |  |
| `bid_count` | integer | evet | 0 |
| `final_price` | bigint |  |  |
| `buyer_company_id` | uuid |  |  |
| `fail_reason` | text |  |  |
| `created_at` | timestamp with time zone | evet | now() |
| `closed_at` | timestamp with time zone |  |  |

Kısıtlar:

- kontrol: `CHECK (((buy_now IS NULL) OR (buy_now > 0)))`
- kontrol: `CHECK ((item_type = ANY (ARRAY['goods'::text, 'parcel'::text, 'project'::text, 'vehicle'::text])))`
- kontrol: `CHECK ((start_price > 0))`
- kontrol: `CHECK ((status = ANY (ARRAY['active'::text, 'sold'::text, 'expired'::text, 'cancelled'::text, 'failed'::text])))`
- yabancı anahtar: `FOREIGN KEY (buyer_company_id) REFERENCES companies(id)`
- yabancı anahtar: `FOREIGN KEY (highest_bidder) REFERENCES companies(id)`
- yabancı anahtar: `FOREIGN KEY (seller_company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (id)`

Ek indeksler:

- `CREATE INDEX auctions_active ON auctions USING btree (ends_at) WHERE (status = 'active'::text)`
- `CREATE UNIQUE INDEX auctions_one_item ON auctions USING btree (item_type, item_ref) WHERE ((status = 'active'::text) AND (item_type <> 'goods'::text))`

### `blocks`

Engellenen oyuncular.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `blocker_id` 🔑 | uuid | evet |  |
| `blocked_id` 🔑 | uuid | evet |  |
| `created_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (blocked_id) REFERENCES accounts(id) ON DELETE CASCADE`
- yabancı anahtar: `FOREIGN KEY (blocker_id) REFERENCES accounts(id) ON DELETE CASCADE`
- birincil anahtar: `PRIMARY KEY (blocker_id, blocked_id)`

### `branches`

Ülke şubeleri.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `company_id` 🔑 | uuid | evet |  |
| `country_code` 🔑 | text | evet |  |
| `reputation` | integer | evet | 50 |
| `delivered` | integer | evet | 0 |
| `opened_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- kontrol: `CHECK (((reputation >= 0) AND (reputation <= 100)))`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- yabancı anahtar: `FOREIGN KEY (country_code) REFERENCES countries(code)`
- birincil anahtar: `PRIMARY KEY (company_id, country_code)`

### `cities`

Şehirler: 30 ülkenin semt haritalı şehirleri ve Türkiye illeri (domain CITIES: 110).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | text | evet |  |
| `country_code` | text | evet |  |
| `name` | text | evet |  |
| `currency` | text | evet |  |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (country_code) REFERENCES countries(code)`
- birincil anahtar: `PRIMARY KEY (id)`

### `companies`

Oyuncunun şirketi: ad, kısa ad, renk, itibar, senaryo, ana ülke, kredi puanı (0–1900), iyilik puanı.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `world_id` | text | evet |  |
| `account_id` | uuid | evet |  |
| `name` | text | evet |  |
| `short_name` | text | evet |  |
| `color` | text | evet |  |
| `scenario` | text | evet |  |
| `home_country` | text | evet |  |
| `overhead_day_minor` | bigint | evet |  |
| `credit_mult` | numeric | evet |  |
| `last_accrual_day` | integer | evet |  |
| `reputation` | integer | evet | 50 |
| `delivered_projects` | integer | evet | 0 |
| `created_at` | timestamp with time zone | evet | now() |
| `version` | integer | evet | 1 |
| `credit_score` | integer | evet | 1350 |
| `goodwill` | integer | evet | 0 |
| `is_npc` | boolean | evet | false |

Kısıtlar:

- kontrol: `CHECK (((credit_score >= 0) AND (credit_score <= 1900)))`
- kontrol: `CHECK (((reputation >= 0) AND (reputation <= 100)))`
- yabancı anahtar: `FOREIGN KEY (account_id) REFERENCES accounts(id)`
- yabancı anahtar: `FOREIGN KEY (home_country) REFERENCES countries(code)`
- yabancı anahtar: `FOREIGN KEY (world_id) REFERENCES worlds(id)`
- birincil anahtar: `PRIMARY KEY (id)`
- tekil: `UNIQUE (world_id, account_id)`

Ek indeksler:

- `CREATE UNIQUE INDEX companies_name_uq ON companies USING btree (world_id, lower(name))`

### `company_snapshots`

Şirketin periyodik anlık görüntüsü (grafikler: net varlık, nakit, kâr).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `company_id` 🔑 | uuid | evet |  |
| `game_day` 🔑 | integer | evet |  |
| `at` | timestamp with time zone | evet |  |
| `cash` | bigint | evet |  |
| `net_worth` | bigint | evet |  |
| `revenue` | bigint | evet |  |
| `expense` | bigint | evet |  |
| `rank` | integer |  |  |
| `credit_score` | integer |  |  |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (company_id, game_day)`

### `countries`

30 ülke (domain COUNTRIES ile eşlenir): para birimi, vergi, faiz, açılma şartı.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `code` 🔑 | text | evet |  |
| `name` | text | evet |  |
| `currency` | text | evet |  |
| `tax_rate` | numeric | evet |  |
| `loan_rate_annual` | numeric | evet |  |

Kısıtlar:

- birincil anahtar: `PRIMARY KEY (code)`

### `credit_events`

Kredi puanı hareketleri (sebep, değişim, sonrası).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | bigint | evet | nextval('credit_events_id_seq'::regclass) |
| `company_id` | uuid | evet |  |
| `at` | timestamp with time zone | evet |  |
| `delta` | integer | evet |  |
| `reason` | text | evet |  |
| `count` | integer | evet | 1 |
| `score_after` | integer | evet |  |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (id)`

Ek indeksler:

- `CREATE INDEX credit_events_company ON credit_events USING btree (company_id, at DESC)`

### `daily_logins`

Günlük giriş ödülü kayıtları.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `company_id` 🔑 | uuid | evet |  |
| `day` 🔑 | text | evet |  |
| `streak` | integer | evet |  |
| `reward` | bigint | evet |  |
| `created_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (company_id, day)`

### `damaged_sold`

Hasarlı araç pazarındaki teklif yuvalarının satıldı kaydı.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `day` 🔑 | integer | evet |  |
| `slot` 🔑 | integer | evet |  |
| `company_id` | uuid | evet |  |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (day, slot)`

### `diplomas`

Meslek diplomaları (şirket + meslek tekil, puan).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `company_id` 🔑 | uuid | evet |  |
| `profession` 🔑 | text | evet |  |
| `score` | integer | evet |  |
| `passed_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (company_id, profession)`

### `districts`

Semtler / ilçeler: m² satış-arsa-inşaat değerleri, KAKS/TAKS, kat sınırı, zemin riski, talep.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | text | evet |  |
| `city_id` | text | evet |  |
| `name` | text | evet |  |
| `type` | text | evet |  |
| `sale_m2` | bigint | evet |  |
| `land_m2` | bigint | evet |  |
| `build_m2` | bigint | evet |  |
| `kaks` | numeric | evet |  |
| `taks` | numeric | evet |  |
| `max_floors` | integer | evet |  |
| `ground_risk` | integer | evet |  |
| `demand` | numeric | evet |  |
| `zoning` | text | evet |  |
| `blurb` | text | evet |  |
| `street_version` | integer | evet | 0 |
| `street_tried_at` | timestamp with time zone |  |  |

Kısıtlar:

- kontrol: `CHECK ((build_m2 > 0))`
- kontrol: `CHECK ((land_m2 > 0))`
- kontrol: `CHECK ((sale_m2 > 0))`
- yabancı anahtar: `FOREIGN KEY (city_id) REFERENCES cities(id)`
- birincil anahtar: `PRIMARY KEY (id)`

### `employees`

Ekip: satış danışmanı, mimar, şantiye şefi (beceri, maaş).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `company_id` | uuid | evet |  |
| `role` | text | evet |  |
| `candidate_key` | text | evet |  |
| `name` | text | evet |  |
| `skill` | integer | evet |  |
| `trait` | text | evet |  |
| `salary_day` | bigint | evet |  |
| `hired_day` | integer | evet |  |
| `paid_through_day` | integer | evet |  |
| `fired_at` | timestamp with time zone |  |  |
| `fired_day` | integer |  |  |
| `created_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- kontrol: `CHECK ((role = ANY (ARRAY['satis'::text, 'mimar'::text, 'santiye'::text])))`
- kontrol: `CHECK ((salary_day > 0))`
- kontrol: `CHECK (((skill >= 1) AND (skill <= 100)))`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (id)`
- tekil: `UNIQUE (company_id, candidate_key)`

Ek indeksler:

- `CREATE INDEX employees_active ON employees USING btree (company_id) WHERE (fired_at IS NULL)`

### `exam_attempts`

Sınav denemeleri: seçilen sorular ve karıştırılmış şık sırası (yalnız sunucuda), süre, puan.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `company_id` | uuid | evet |  |
| `profession` | text | evet |  |
| `questions` | jsonb | evet |  |
| `started_at` | timestamp with time zone | evet | now() |
| `expires_at` | timestamp with time zone | evet |  |
| `submitted_at` | timestamp with time zone |  |  |
| `score` | integer |  |  |
| `passed` | boolean |  |  |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (id)`

Ek indeksler:

- `CREATE INDEX exam_attempts_co ON exam_attempts USING btree (company_id, profession, started_at DESC)`
- `CREATE UNIQUE INDEX exam_attempts_open ON exam_attempts USING btree (company_id) WHERE (submitted_at IS NULL)`

### `facilities`

Sanayi/hizmet tesisleri: sektör, seviye, durum, döngü, otomasyon ayarları.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `company_id` | uuid | evet |  |
| `sector_id` | text | evet |  |
| `name` | text | evet |  |
| `site` | text | evet |  |
| `parcel_id` | text |  |  |
| `level` | integer | evet | 1 |
| `status` | text | evet | 'building'::text |
| `book_value` | bigint | evet |  |
| `ready_at` | timestamp with time zone | evet |  |
| `last_cycle_at` | timestamp with time zone | evet |  |
| `opened_day` | integer | evet |  |
| `produced` | numeric | evet | 0 |
| `starved` | boolean | evet | false |
| `created_at` | timestamp with time zone | evet | now() |
| `closed_at` | timestamp with time zone |  |  |
| `version` | integer | evet | 0 |
| `auto_buy` | boolean | evet | false |
| `auto_sell` | boolean | evet | false |
| `country_code` | text | evet | 'TR'::text |

Kısıtlar:

- kontrol: `CHECK ((book_value >= 0))`
- kontrol: `CHECK (((level >= 1) AND (level <= 5)))`
- kontrol: `CHECK ((site = ANY (ARRAY['osb'::text, 'kirsal'::text, 'ticari'::text])))`
- kontrol: `CHECK ((status = ANY (ARRAY['building'::text, 'active'::text, 'paused'::text, 'closed'::text])))`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- yabancı anahtar: `FOREIGN KEY (parcel_id) REFERENCES parcels(id)`
- birincil anahtar: `PRIMARY KEY (id)`

Ek indeksler:

- `CREATE INDEX facilities_company ON facilities USING btree (company_id) WHERE (status <> 'closed'::text)`
- `CREATE UNIQUE INDEX facilities_parcel_uq ON facilities USING btree (parcel_id) WHERE ((status <> 'closed'::text) AND (parcel_id IS NOT NULL))`

### `friendships`

Arkadaşlık istekleri ve bağları.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `requester_id` 🔑 | uuid | evet |  |
| `addressee_id` 🔑 | uuid | evet |  |
| `status` | text | evet | 'pending'::text |
| `created_at` | timestamp with time zone | evet | now() |
| `accepted_at` | timestamp with time zone |  |  |

Kısıtlar:

- kontrol: `CHECK ((requester_id <> addressee_id))`
- kontrol: `CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text])))`
- yabancı anahtar: `FOREIGN KEY (addressee_id) REFERENCES accounts(id) ON DELETE CASCADE`
- yabancı anahtar: `FOREIGN KEY (requester_id) REFERENCES accounts(id) ON DELETE CASCADE`
- birincil anahtar: `PRIMARY KEY (requester_id, addressee_id)`

Ek indeksler:

- `CREATE UNIQUE INDEX friendships_pair ON friendships USING btree (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id))`

### `generated_mahalle`

Türkiye mahalle/köylerinin parsel üretim kaydı (tembel üretim, generator sürümü).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | text | evet |  |
| `district_id` | text | evet |  |
| `parcel_count` | integer | evet |  |
| `generated_at` | timestamp with time zone | evet | now() |
| `version` | integer | evet | 1 |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (district_id) REFERENCES districts(id)`
- birincil anahtar: `PRIMARY KEY (id)`

### `gold_holdings`

Şirket başına gram altın ve ortalama maliyet.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `company_id` 🔑 | uuid | evet |  |
| `grams` | numeric | evet | 0 |
| `cost` | bigint | evet | 0 |

Kısıtlar:

- kontrol: `CHECK ((cost >= 0))`
- kontrol: `CHECK ((grams >= (0)::numeric))`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (company_id)`

### `gold_trades`

Altın alım-satım işlemleri.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `company_id` | uuid | evet |  |
| `side` | text | evet |  |
| `grams` | numeric | evet |  |
| `price` | bigint | evet |  |
| `total` | bigint | evet |  |
| `at` | timestamp with time zone | evet |  |

Kısıtlar:

- kontrol: `CHECK ((grams > (0)::numeric))`
- kontrol: `CHECK ((side = ANY (ARRAY['buy'::text, 'sell'::text])))`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (id)`

Ek indeksler:

- `CREATE INDEX gold_trades_company ON gold_trades USING btree (company_id, at DESC)`

### `idempotency_keys`

Aynı isteğin iki kez işlenmesini engelleyen anahtarlar.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `company_id` 🔑 | uuid | evet |  |
| `kind` 🔑 | text | evet |  |
| `key` 🔑 | text | evet |  |
| `request_hash` | text | evet |  |
| `response` | jsonb | evet |  |
| `created_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (company_id, kind, key)`

### `inventory`

Şirket deposu: ürün (SKU) miktarı ve ortalama maliyet.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `company_id` 🔑 | uuid | evet |  |
| `sku` 🔑 | text | evet |  |
| `qty` | numeric | evet | 0 |
| `value` | bigint | evet | 0 |

Kısıtlar:

- kontrol: `CHECK ((qty >= (0)::numeric))`
- kontrol: `CHECK ((value >= 0))`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (company_id, sku)`

### `journal_entries`

Muhasebe fişi başlığı. (company, source, source_id) tekil → aynı olay iki kez yazılamaz. occurred_at = oyun zamanı.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `company_id` | uuid | evet |  |
| `game_day` | integer | evet |  |
| `source` | text | evet |  |
| `source_id` | text | evet |  |
| `project_id` | uuid |  |  |
| `description` | text | evet |  |
| `created_at` | timestamp with time zone | evet | now() |
| `occurred_at` | timestamp with time zone |  |  |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (id)`
- t: `TRIGGER DEFERRABLE INITIALLY DEFERRED`
- tekil: `UNIQUE (company_id, source, source_id)`
- tekil: `UNIQUE (id, company_id)`

Ek indeksler:

- `CREATE INDEX journal_entries_company_idx ON journal_entries USING btree (company_id, created_at DESC)`
- `CREATE INDEX journal_entries_source_time ON journal_entries USING btree (company_id, source, occurred_at)`

### `journal_lines`

Fiş satırları (hesap kodu, borç, alacak). Yalnız ekleme; silme/değiştirme yok. Her fişte borç = alacak.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | bigint | evet | nextval('journal_lines_id_seq'::regclass) |
| `entry_id` | uuid | evet |  |
| `company_id` | uuid | evet |  |
| `account_code` | text | evet |  |
| `debit` | bigint | evet | 0 |
| `credit` | bigint | evet | 0 |

Kısıtlar:

- kontrol: `CHECK (((debit = 0) OR (credit = 0)))`
- kontrol: `CHECK (((debit > 0) OR (credit > 0)))`
- kontrol: `CHECK ((credit >= 0))`
- kontrol: `CHECK ((debit >= 0))`
- yabancı anahtar: `FOREIGN KEY (account_code) REFERENCES account_codes(code)`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- yabancı anahtar: `FOREIGN KEY (entry_id, company_id) REFERENCES journal_entries(id, company_id)`
- yabancı anahtar: `FOREIGN KEY (entry_id) REFERENCES journal_entries(id)`
- birincil anahtar: `PRIMARY KEY (id)`
- t: `TRIGGER DEFERRABLE INITIALLY DEFERRED`

Ek indeksler:

- `CREATE INDEX journal_lines_company_acct ON journal_lines USING btree (company_id, account_code)`
- `CREATE INDEX journal_lines_entry_idx ON journal_lines USING btree (entry_id)`

### `land_applications`

İmar / ağaç söküm / kiralama başvuruları ve aşamaları.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `company_id` | uuid | evet |  |
| `parcel_id` | text | evet |  |
| `kind` | text | evet |  |
| `status` | text | evet | 'pending'::text |
| `stage` | integer | evet | 0 |
| `next_at` | timestamp with time zone | evet |  |
| `params` | jsonb | evet | '{}'::jsonb |
| `fee` | bigint | evet | 0 |
| `history` | jsonb | evet | '[]'::jsonb |
| `reason` | text |  |  |
| `created_at` | timestamp with time zone | evet | now() |
| `decided_at` | timestamp with time zone |  |  |

Kısıtlar:

- kontrol: `CHECK ((fee >= 0))`
- kontrol: `CHECK ((kind = ANY (ARRAY['imar'::text, 'soku'::text, 'kiralama'::text])))`
- kontrol: `CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'cancelled'::text])))`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- yabancı anahtar: `FOREIGN KEY (parcel_id) REFERENCES parcels(id)`
- birincil anahtar: `PRIMARY KEY (id)`

Ek indeksler:

- `CREATE INDEX land_applications_company ON land_applications USING btree (company_id, created_at DESC)`
- `CREATE INDEX land_applications_due ON land_applications USING btree (next_at) WHERE (status = 'pending'::text)`
- `CREATE UNIQUE INDEX land_applications_one_pending ON land_applications USING btree (parcel_id, kind, company_id) WHERE (status = 'pending'::text)`

### `land_harvests`

Tarla ve bahçe hasat kayıtları.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | bigint | evet | nextval('land_harvests_id_seq'::regclass) |
| `company_id` | uuid | evet |  |
| `parcel_id` | text | evet |  |
| `sku` | text | evet |  |
| `qty` | numeric | evet |  |
| `kind` | text | evet |  |
| `at` | timestamp with time zone | evet |  |

Kısıtlar:

- kontrol: `CHECK ((kind = ANY (ARRAY['tarla'::text, 'bahce'::text])))`
- kontrol: `CHECK ((qty >= (0)::numeric))`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- yabancı anahtar: `FOREIGN KEY (parcel_id) REFERENCES parcels(id)`
- birincil anahtar: `PRIMARY KEY (id)`

Ek indeksler:

- `CREATE INDEX land_harvests_company ON land_harvests USING btree (company_id, sku)`

### `land_leases`

Hazine arazisi kiralamaları (sezonluk kira).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `company_id` | uuid | evet |  |
| `parcel_id` | text | evet |  |
| `rent_per_season` | bigint | evet |  |
| `started_at` | timestamp with time zone | evet |  |
| `next_rent_at` | timestamp with time zone | evet |  |
| `seasons_paid` | integer | evet | 1 |
| `status` | text | evet | 'active'::text |
| `end_reason` | text |  |  |
| `ended_at` | timestamp with time zone |  |  |

Kısıtlar:

- kontrol: `CHECK ((rent_per_season > 0))`
- kontrol: `CHECK ((status = ANY (ARRAY['active'::text, 'ended'::text])))`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- yabancı anahtar: `FOREIGN KEY (parcel_id) REFERENCES parcels(id)`
- birincil anahtar: `PRIMARY KEY (id)`

Ek indeksler:

- `CREATE INDEX land_leases_due ON land_leases USING btree (next_rent_at) WHERE (status = 'active'::text)`
- `CREATE UNIQUE INDEX land_leases_one_active ON land_leases USING btree (parcel_id) WHERE (status = 'active'::text)`

### `lead_offers`

Müşteriyle pazarlık turları.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `lead_id` 🔑 | uuid | evet |  |
| `round` 🔑 | integer | evet |  |
| `price` | bigint | evet |  |
| `unit_id` | uuid | evet |  |
| `outcome` | text | evet |  |
| `counter` | bigint |  |  |
| `probability` | numeric | evet |  |
| `reason` | text | evet |  |
| `created_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (lead_id) REFERENCES leads(id)`
- birincil anahtar: `PRIMARY KEY (lead_id, round)`

### `leads`

Müşteriler (alıcı profili, bütçe, sabır).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `project_id` | uuid | evet |  |
| `seq` | integer | evet |  |
| `scheduled_at` | timestamp with time zone | evet |  |
| `profile_id` | text | evet |  |
| `profile_name` | text | evet |  |
| `name` | text | evet |  |
| `pref_layout` | text | evet |  |
| `unit_id` | uuid |  |  |
| `hidden_budget` | bigint | evet |  |
| `visible_low` | bigint | evet |  |
| `visible_high` | bigint | evet |  |
| `initial_offer` | bigint | evet |  |
| `customer_offer` | bigint | evet |  |
| `patience` | integer | evet |  |
| `urgency` | numeric | evet |  |
| `fit` | numeric | evet |  |
| `down_pct` | integer | evet |  |
| `credit` | boolean | evet |  |
| `status` | text | evet |  |
| `expires_at` | timestamp with time zone | evet |  |
| `claimed_by` | uuid |  |  |
| `opened_at` | timestamp with time zone |  |  |
| `rounds` | integer | evet | 0 |
| `closed_at` | timestamp with time zone |  |  |
| `close_reason` | text |  |  |
| `version` | integer | evet | 1 |
| `handled_by` | text | evet | 'oyuncu'::text |

Kısıtlar:

- kontrol: `CHECK ((handled_by = ANY (ARRAY['oyuncu'::text, 'danisman'::text])))`
- kontrol: `CHECK ((status = ANY (ARRAY['WAITING'::text, 'IN_NEGOTIATION'::text, 'CONTRACTED'::text, 'REJECTED'::text, 'EXPIRED'::text, 'LOST'::text])))`
- yabancı anahtar: `FOREIGN KEY (claimed_by) REFERENCES accounts(id)`
- yabancı anahtar: `FOREIGN KEY (project_id) REFERENCES projects(id)`
- birincil anahtar: `PRIMARY KEY (id)`
- tekil: `UNIQUE (project_id, seq)`

Ek indeksler:

- `CREATE INDEX leads_project_status ON leads USING btree (project_id, status)`
- `CREATE INDEX leads_waiting_exp ON leads USING btree (expires_at) WHERE (status = 'WAITING'::text)`

### `loans`

Krediler: banka, tutar, faiz, vade, günlük anapara, gecikme, temerrüt, durum.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `company_id` | uuid | evet |  |
| `principal` | bigint | evet |  |
| `outstanding` | bigint | evet |  |
| `annual_rate` | numeric | evet |  |
| `drawn_at` | timestamp with time zone | evet | now() |
| `last_accrued_day` | integer | evet |  |
| `bank_id` | text |  |  |
| `term_days` | integer |  |  |
| `start_day` | integer |  |  |
| `due_day` | integer |  |  |
| `daily_principal` | bigint |  |  |
| `fee` | bigint | evet | 0 |
| `missed` | integer | evet | 0 |
| `overdue` | bigint | evet | 0 |
| `status` | text | evet | 'active'::text |
| `paid_through_day` | integer |  |  |

Kısıtlar:

- kontrol: `CHECK ((outstanding >= 0))`
- kontrol: `CHECK ((overdue >= 0))`
- kontrol: `CHECK ((principal > 0))`
- kontrol: `CHECK ((status = ANY (ARRAY['active'::text, 'closed'::text, 'default'::text])))`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (id)`

### `market_listings`

Oyuncular arası arsa pazarı ilanları (yalnız parcel_id; daire/bina ilanı yoktur).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `parcel_id` | text | evet |  |
| `seller_company_id` | uuid | evet |  |
| `price` | bigint | evet |  |
| `status` | text | evet | 'active'::text |
| `buyer_company_id` | uuid |  |  |
| `created_at` | timestamp with time zone | evet | now() |
| `closed_at` | timestamp with time zone |  |  |

Kısıtlar:

- kontrol: `CHECK ((price > 0))`
- kontrol: `CHECK ((status = ANY (ARRAY['active'::text, 'sold'::text, 'cancelled'::text])))`
- yabancı anahtar: `FOREIGN KEY (buyer_company_id) REFERENCES companies(id)`
- yabancı anahtar: `FOREIGN KEY (parcel_id) REFERENCES parcels(id)`
- yabancı anahtar: `FOREIGN KEY (seller_company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (id)`

Ek indeksler:

- `CREATE UNIQUE INDEX market_listings_active_parcel ON market_listings USING btree (parcel_id) WHERE (status = 'active'::text)`

### `message_reports`

Mesaj şikâyetleri.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `message_id` 🔑 | bigint | evet |  |
| `reporter_id` 🔑 | uuid | evet |  |
| `reason` | text |  |  |
| `created_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE`
- yabancı anahtar: `FOREIGN KEY (reporter_id) REFERENCES accounts(id) ON DELETE CASCADE`
- birincil anahtar: `PRIMARY KEY (message_id, reporter_id)`

### `messages`

Özel mesajlar ve dünya sohbeti.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | bigint | evet | nextval('messages_id_seq'::regclass) |
| `channel` | text | evet |  |
| `sender_id` | uuid | evet |  |
| `recipient_id` | uuid |  |  |
| `body` | text | evet |  |
| `created_at` | timestamp with time zone | evet | now() |
| `read_at` | timestamp with time zone |  |  |
| `hidden` | boolean | evet | false |

Kısıtlar:

- kontrol: `CHECK (((char_length(body) >= 1) AND (char_length(body) <= 500)))`
- yabancı anahtar: `FOREIGN KEY (recipient_id) REFERENCES accounts(id) ON DELETE CASCADE`
- yabancı anahtar: `FOREIGN KEY (sender_id) REFERENCES accounts(id) ON DELETE CASCADE`
- birincil anahtar: `PRIMARY KEY (id)`

Ek indeksler:

- `CREATE INDEX messages_channel ON messages USING btree (channel, id DESC)`
- `CREATE INDEX messages_unread ON messages USING btree (recipient_id) WHERE (read_at IS NULL)`

### `mission_claims`

Günlük görev ödülü alımları.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `company_id` 🔑 | uuid | evet |  |
| `day` 🔑 | text | evet |  |
| `mission_id` 🔑 | text | evet |  |
| `reward` | bigint | evet |  |
| `created_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (company_id, day, mission_id)`

### `notifications`

Bildirimler (önem, mesaj, ilgili ekran, tekrar önleme anahtarı).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | bigint | evet | nextval('notifications_id_seq'::regclass) |
| `company_id` | uuid | evet |  |
| `severity` | text | evet |  |
| `message` | text | evet |  |
| `ref` | text |  |  |
| `dedupe_key` | text |  |  |
| `created_at` | timestamp with time zone | evet | now() |
| `read_at` | timestamp with time zone |  |  |

Kısıtlar:

- kontrol: `CHECK ((severity = ANY (ARRAY['bilgi'::text, 'firsat'::text, 'dikkat'::text, 'kritik'::text])))`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (id)`
- tekil: `UNIQUE (company_id, dedupe_key)`

Ek indeksler:

- `CREATE INDEX notifications_company_idx ON notifications USING btree (company_id, created_at DESC)`

### `npc_state`

NPC şirketlerin durumu: profil, sıradaki hamle zamanı, hamle sayısı, son hamle, sistemden aldığı/verdiği toplam nakit.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `company_id` 🔑 | uuid | evet |  |
| `profile` | text | evet |  |
| `next_act_at` | timestamp with time zone | evet |  |
| `actions` | integer | evet | 0 |
| `last_action` | text |  |  |
| `last_fund_day` | integer | evet | '-1'::integer |
| `injected` | bigint | evet | 0 |
| `swept` | bigint | evet | 0 |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (company_id)`

Ek indeksler:

- `CREATE INDEX npc_state_due ON npc_state USING btree (next_act_at)`

### `oauth_identities`

Google/Facebook hesap bağları (sağlayıcı + dış kimlik → hesap).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `provider` 🔑 | text | evet |  |
| `subject` 🔑 | text | evet |  |
| `account_id` | uuid | evet |  |
| `email` | text |  |  |
| `created_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- kontrol: `CHECK ((provider = ANY (ARRAY['google'::text, 'facebook'::text])))`
- yabancı anahtar: `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- birincil anahtar: `PRIMARY KEY (provider, subject)`

### `parcel_offers`

Arsa pazarlık teklifleri (oyuncu teklifi, satıcı karşı teklifi).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `parcel_id` | text | evet |  |
| `company_id` | uuid | evet |  |
| `amount` | bigint | evet |  |
| `outcome` | text | evet |  |
| `counter_amount` | bigint |  |  |
| `created_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- kontrol: `CHECK ((amount > 0))`
- kontrol: `CHECK ((outcome = ANY (ARRAY['accepted'::text, 'countered'::text, 'rejected'::text])))`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- yabancı anahtar: `FOREIGN KEY (parcel_id) REFERENCES parcels(id)`
- birincil anahtar: `PRIMARY KEY (id)`
- tekil: `UNIQUE (parcel_id, company_id, amount)`

### `parcels`

Parseller: sahip, alan, geometri, imar durumu, toprak sınıfı, sulama, bahçe/ağaç, hazine/mera durumu, fiyat.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | text | evet |  |
| `world_id` | text | evet |  |
| `city_id` | text | evet |  |
| `district_id` | text | evet |  |
| `no` | text | evet |  |
| `x` | integer | evet |  |
| `y` | integer | evet |  |
| `w` | integer | evet |  |
| `d` | integer | evet |  |
| `area_m2` | numeric | evet |  |
| `frontage_m` | numeric | evet |  |
| `depth_m` | numeric | evet |  |
| `corner` | boolean | evet |  |
| `slope` | integer | evet |  |
| `view_factor` | numeric | evet |  |
| `zoning` | text | evet |  |
| `kaks` | numeric | evet |  |
| `taks` | numeric | evet |  |
| `max_floors` | integer | evet |  |
| `ground_risk` | integer | evet |  |
| `asking_price` | bigint | evet |  |
| `reserve_price` | bigint | evet |  |
| `transit` | text | evet |  |
| `owner_company_id` | uuid |  |  |
| `status` | text | evet | 'listed'::text |
| `project_id` | uuid |  |  |
| `acquired_price` | bigint |  |  |
| `version` | integer | evet | 1 |
| `mahalle_id` | text |  |  |
| `geom` | jsonb |  |  |
| `owner_type` | text | evet | 'ozel'::text |
| `orchard` | text |  |  |
| `tree_count` | integer | evet | 0 |
| `trees_planted_at` | timestamp with time zone |  |  |
| `last_harvest_at` | timestamp with time zone |  |  |
| `soil_class` | integer | evet | 3 |
| `irrigated` | boolean | evet | false |
| `value_factor` | numeric | evet | 1 |
| `dop_pct` | numeric |  |  |
| `built_pct` | numeric | evet | 0 |

Kısıtlar:

- kontrol: `CHECK ((area_m2 > (0)::numeric))`
- kontrol: `CHECK ((asking_price > 0))`
- kontrol: `CHECK ((owner_type = ANY (ARRAY['ozel'::text, 'hazine'::text])))`
- kontrol: `CHECK ((reserve_price > 0))`
- kontrol: `CHECK (((soil_class >= 1) AND (soil_class <= 6)))`
- kontrol: `CHECK ((status = ANY (ARRAY['listed'::text, 'owned'::text, 'in_project'::text, 'restricted'::text, 'state'::text])))`
- kontrol: `CHECK ((tree_count >= 0))`
- yabancı anahtar: `FOREIGN KEY (city_id) REFERENCES cities(id)`
- yabancı anahtar: `FOREIGN KEY (district_id) REFERENCES districts(id)`
- yabancı anahtar: `FOREIGN KEY (owner_company_id) REFERENCES companies(id)`
- yabancı anahtar: `FOREIGN KEY (world_id) REFERENCES worlds(id)`
- birincil anahtar: `PRIMARY KEY (id)`

Ek indeksler:

- `CREATE INDEX parcels_city_idx ON parcels USING btree (world_id, city_id)`
- `CREATE INDEX parcels_district_idx ON parcels USING btree (district_id)`
- `CREATE INDEX parcels_mahalle_idx ON parcels USING btree (mahalle_id) WHERE (mahalle_id IS NOT NULL)`
- `CREATE INDEX parcels_owner_idx ON parcels USING btree (owner_company_id)`

### `payables`

Ödenmemiş borçlar (nakit yetmeyen hakediş vb.).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `company_id` | uuid | evet |  |
| `project_id` | uuid |  |  |
| `task_id` | uuid |  |  |
| `amount` | bigint | evet |  |
| `description` | text | evet |  |
| `created_at` | timestamp with time zone | evet | now() |
| `paid_at` | timestamp with time zone |  |  |

Kısıtlar:

- kontrol: `CHECK ((amount > 0))`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- yabancı anahtar: `FOREIGN KEY (project_id) REFERENCES projects(id)`
- birincil anahtar: `PRIMARY KEY (id)`

### `plantings`

Tarla ekimleri (ürün, beklenen miktar, hasat zamanı).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `company_id` | uuid | evet |  |
| `parcel_id` | text | evet |  |
| `crop` | text | evet |  |
| `planted_at` | timestamp with time zone | evet |  |
| `ready_at` | timestamp with time zone | evet |  |
| `cost` | bigint | evet |  |
| `expected_qty` | numeric | evet |  |
| `status` | text | evet | 'growing'::text |
| `harvested_at` | timestamp with time zone |  |  |
| `qty` | numeric |  |  |

Kısıtlar:

- kontrol: `CHECK ((cost >= 0))`
- kontrol: `CHECK ((expected_qty >= (0)::numeric))`
- kontrol: `CHECK ((status = ANY (ARRAY['growing'::text, 'ready'::text, 'harvested'::text, 'abandoned'::text])))`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- yabancı anahtar: `FOREIGN KEY (parcel_id) REFERENCES parcels(id)`
- birincil anahtar: `PRIMARY KEY (id)`

Ek indeksler:

- `CREATE INDEX plantings_due ON plantings USING btree (ready_at) WHERE (status = 'growing'::text)`
- `CREATE UNIQUE INDEX plantings_one_active ON plantings USING btree (parcel_id) WHERE (status = ANY (ARRAY['growing'::text, 'ready'::text]))`

### `privacy_requests`

KVKK veri dökümü ve hesap silme talepleri kaydı.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | bigint | evet | nextval('privacy_requests_id_seq'::regclass) |
| `account_id` | uuid | evet |  |
| `kind` | text | evet |  |
| `created_at` | timestamp with time zone | evet | now() |
| `completed_at` | timestamp with time zone |  |  |

Kısıtlar:

- kontrol: `CHECK ((kind = ANY (ARRAY['export'::text, 'delete'::text])))`
- yabancı anahtar: `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- birincil anahtar: `PRIMARY KEY (id)`

### `projects`

İnşaat projeleri: tasarım (JSON), durum (tasarım/ruhsat/inşaat/tamam), ilerleme, kalite, engel sebebi.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `company_id` | uuid | evet |  |
| `parcel_id` | text | evet |  |
| `name` | text | evet |  |
| `status` | text | evet |  |
| `design` | jsonb | evet |  |
| `design_valid` | boolean | evet | false |
| `design_version` | integer | evet | 1 |
| `permit_fee` | bigint |  |  |
| `permit_submitted_at` | timestamp with time zone |  |  |
| `permit_ready_at` | timestamp with time zone |  |  |
| `started_at` | timestamp with time zone |  |  |
| `settled_at` | timestamp with time zone |  |  |
| `completed_at` | timestamp with time zone |  |  |
| `quality` | integer |  |  |
| `budget` | bigint |  |  |
| `blocked_reason` | text |  |  |
| `sales_enabled` | boolean | evet | false |
| `created_at` | timestamp with time zone | evet | now() |
| `version` | integer | evet | 1 |
| `site_skill` | integer | evet | 0 |
| `auto_sales` | boolean | evet | false |
| `auto_min_pct` | numeric | evet | 0.95 |
| `auto_checked_at` | timestamp with time zone |  |  |

Kısıtlar:

- kontrol: `CHECK (((auto_min_pct >= 0.5) AND (auto_min_pct <= 1.5)))`
- kontrol: `CHECK ((status = ANY (ARRAY['draft'::text, 'permit_pending'::text, 'permitted'::text, 'construction'::text, 'ready'::text, 'completed'::text, 'cancelled'::text])))`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- yabancı anahtar: `FOREIGN KEY (parcel_id) REFERENCES parcels(id)`
- birincil anahtar: `PRIMARY KEY (id)`

Ek indeksler:

- `CREATE UNIQUE INDEX projects_active_parcel_uq ON projects USING btree (parcel_id) WHERE (status <> 'cancelled'::text)`
- `CREATE INDEX projects_auto_sales_idx ON projects USING btree (auto_checked_at NULLS FIRST, id) WHERE (auto_sales AND (status = ANY (ARRAY['ready'::text, 'completed'::text])))`
- `CREATE INDEX projects_company_idx ON projects USING btree (company_id)`

### `quest_claims`

Görev defteri ödül alımları.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `company_id` 🔑 | uuid | evet |  |
| `quest_id` 🔑 | text | evet |  |
| `reward` | bigint | evet |  |
| `created_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (company_id, quest_id)`

### `ranking_awards`

Haftalık sıralama ödülleri.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `season` 🔑 | integer | evet |  |
| `category` 🔑 | text | evet |  |
| `rank` 🔑 | integer | evet |  |
| `company_id` | uuid | evet |  |
| `value` | bigint | evet |  |
| `prize` | bigint | evet |  |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (season, category, rank)`

### `ranking_weeks_closed`

Ödülü dağıtılmış sıralama haftaları.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `season` 🔑 | integer | evet |  |
| `closed_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- birincil anahtar: `PRIMARY KEY (season)`

### `rate_limits`

Paylaşımlı hız sınırı sayaçları (anahtar, sayı, sıfırlanma zamanı).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `key` 🔑 | text | evet |  |
| `n` | integer | evet |  |
| `reset_at` | timestamp with time zone | evet |  |

Kısıtlar:

- birincil anahtar: `PRIMARY KEY (key)`

Ek indeksler:

- `CREATE INDEX rate_limits_reset ON rate_limits USING btree (reset_at)`

### `research`

Ar-Ge seviyeleri (sektör başına).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `company_id` 🔑 | uuid | evet |  |
| `category` 🔑 | text | evet |  |
| `level` | integer | evet |  |

Kısıtlar:

- kontrol: `CHECK (((level >= 0) AND (level <= 5)))`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (company_id, category)`

### `sales_queues`

Proje başına müşteri kuyruğu durumu (10 sn’de bir müşteri).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `project_id` 🔑 | uuid | evet |  |
| `enabled` | boolean | evet | false |
| `next_arrival_at` | timestamp with time zone |  |  |
| `pending_count` | integer | evet | 0 |
| `seq` | integer | evet | 0 |
| `version` | integer | evet | 1 |

Kısıtlar:

- kontrol: `CHECK (((pending_count >= 0) AND (pending_count <= 5)))`
- yabancı anahtar: `FOREIGN KEY (project_id) REFERENCES projects(id)`
- birincil anahtar: `PRIMARY KEY (project_id)`

Ek indeksler:

- `CREATE INDEX sales_queues_due ON sales_queues USING btree (next_arrival_at) WHERE enabled`

### `schema_migrations`

Uygulanmış migration dosyaları.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `name` 🔑 | text | evet |  |
| `applied_at` | timestamp with time zone | evet | now() |
| `checksum` | text |  |  |

Kısıtlar:

- birincil anahtar: `PRIMARY KEY (name)`

### `season_entries`

Haftalık lig girişleri / sonuçları.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `season` 🔑 | integer | evet |  |
| `company_id` 🔑 | uuid | evet |  |
| `division` | text | evet |  |
| `start_net_worth` | bigint | evet |  |
| `end_net_worth` | bigint |  |  |
| `rank` | integer |  |  |
| `prize` | bigint |  |  |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (season, company_id)`

### `seasons_closed`

Kapatılmış lig haftaları.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `season` 🔑 | integer | evet |  |
| `closed_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- birincil anahtar: `PRIMARY KEY (season)`

### `sessions`

Oturumlar. Belirteç yalnız sha256 özetiyle saklanır; çerez HttpOnly.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `token_hash` 🔑 | text | evet |  |
| `account_id` | uuid | evet |  |
| `created_at` | timestamp with time zone | evet | now() |
| `expires_at` | timestamp with time zone | evet |  |
| `user_agent` | text |  |  |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- birincil anahtar: `PRIMARY KEY (token_hash)`

Ek indeksler:

- `CREATE INDEX sessions_account_idx ON sessions USING btree (account_id)`

### `stray_care`

Sokak hayvanı iyilikleri: besleme, tedavi, istasyon kurulumu, günlük istasyon dolumu.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `company_id` | uuid | evet |  |
| `kind` | text | evet |  |
| `city_id` | text |  |  |
| `animals` | integer | evet | 0 |
| `kg` | integer | evet | 0 |
| `cost` | bigint | evet | 0 |
| `points` | integer | evet | 0 |
| `created_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- kontrol: `CHECK ((kind = ANY (ARRAY['feed'::text, 'treat'::text, 'station'::text, 'station-day'::text])))`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (id)`

Ek indeksler:

- `CREATE INDEX stray_care_co ON stray_care USING btree (company_id, created_at DESC)`

### `stray_stations`

Sokak hayvanı mama ve su istasyonları.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `company_id` | uuid | evet |  |
| `city_id` | text | evet |  |
| `name` | text | evet |  |
| `built_day` | integer | evet |  |
| `last_day` | integer | evet |  |
| `active` | boolean | evet | true |
| `created_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (id)`

Ek indeksler:

- `CREATE INDEX stray_stations_co ON stray_stations USING btree (company_id) WHERE active`

### `tender_bids`

İhale teklifleri (kapalı zarf, teminat).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `tender_id` 🔑 | text | evet |  |
| `company_id` 🔑 | uuid | evet |  |
| `amount` | bigint | evet |  |
| `bond` | bigint | evet |  |
| `status` | text | evet | 'pending'::text |
| `created_at` | timestamp with time zone | evet | now() |
| `updated_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- kontrol: `CHECK ((amount > 0))`
- kontrol: `CHECK ((bond >= 0))`
- kontrol: `CHECK ((status = ANY (ARRAY['pending'::text, 'won'::text, 'lost'::text, 'invalid'::text, 'withdrawn'::text])))`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- yabancı anahtar: `FOREIGN KEY (tender_id) REFERENCES tenders(id)`
- birincil anahtar: `PRIMARY KEY (tender_id, company_id)`

### `tenders`

Kamu ihaleleri: ülke, yer adı (metin), tür, kategori, yaklaşık maliyet, gizli gerçek maliyet, süre, durum, kazanan. Ayrı şehir kolonu yoktur.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | text | evet |  |
| `world_id` | text | evet |  |
| `country_code` | text | evet |  |
| `seq` | integer | evet |  |
| `type_id` | text | evet |  |
| `name` | text | evet |  |
| `category` | text | evet |  |
| `estimate` | bigint | evet |  |
| `real_cost` | bigint | evet |  |
| `duration_ms` | bigint | evet |  |
| `min_reputation` | integer | evet |  |
| `min_delivered` | integer | evet |  |
| `opens_at` | timestamp with time zone | evet |  |
| `closes_at` | timestamp with time zone | evet |  |
| `status` | text | evet | 'open'::text |
| `winner_company_id` | uuid |  |  |
| `winning_bid` | bigint |  |  |
| `contract_cost` | bigint |  |  |
| `started_at` | timestamp with time zone |  |  |
| `progress` | numeric | evet | 0 |
| `revenue_paid` | bigint | evet | 0 |
| `cost_paid` | bigint | evet | 0 |
| `bid_count` | integer | evet | 0 |
| `completed_at` | timestamp with time zone |  |  |

Kısıtlar:

- kontrol: `CHECK ((duration_ms > 0))`
- kontrol: `CHECK ((estimate > 0))`
- kontrol: `CHECK (((progress >= (0)::numeric) AND (progress <= (1)::numeric)))`
- kontrol: `CHECK ((real_cost > 0))`
- kontrol: `CHECK ((status = ANY (ARRAY['open'::text, 'awarded'::text, 'cancelled'::text, 'completed'::text])))`
- yabancı anahtar: `FOREIGN KEY (winner_company_id) REFERENCES companies(id)`
- yabancı anahtar: `FOREIGN KEY (world_id) REFERENCES worlds(id)`
- birincil anahtar: `PRIMARY KEY (id)`
- tekil: `UNIQUE (world_id, country_code, seq)`

Ek indeksler:

- `CREATE INDEX tenders_awarded ON tenders USING btree (winner_company_id) WHERE (status = 'awarded'::text)`
- `CREATE INDEX tenders_open ON tenders USING btree (country_code) WHERE (status = 'open'::text)`

### `units`

Daireler: tip, net m², piyasa değeri, maliyet payı, liste fiyatı, durum (stok/satıldı/kirada).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `project_id` | uuid | evet |  |
| `code` | text | evet |  |
| `floor` | integer | evet |  |
| `door` | integer | evet |  |
| `layout` | text | evet |  |
| `net_m2` | numeric | evet |  |
| `orientation` | text | evet |  |
| `status` | text | evet |  |
| `market_value` | bigint |  |  |
| `list_price` | bigint |  |  |
| `cost_basis` | bigint |  |  |
| `sold_price` | bigint |  |  |
| `sold_at` | timestamp with time zone |  |  |
| `buyer_name` | text |  |  |
| `buyer_lead_id` | uuid |  |  |
| `version` | integer | evet | 1 |
| `rent_day` | bigint |  |  |
| `rented_at` | timestamp with time zone |  |  |
| `tenant_name` | text |  |  |

Kısıtlar:

- kontrol: `CHECK (((list_price IS NULL) OR (list_price > 0)))`
- kontrol: `CHECK ((net_m2 > (0)::numeric))`
- kontrol: `CHECK (((rent_day IS NULL) OR (rent_day > 0)))`
- kontrol: `CHECK ((status = ANY (ARRAY['unlisted'::text, 'listed'::text, 'reserved'::text, 'sold'::text, 'rented'::text])))`
- yabancı anahtar: `FOREIGN KEY (project_id) REFERENCES projects(id)`
- birincil anahtar: `PRIMARY KEY (id)`
- tekil: `UNIQUE (project_id, code)`

### `vehicles`

Garajdaki araçlar: model, kondisyon, hasar, kirada mı, kasko, onarımda mı.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `company_id` | uuid | evet |  |
| `model_id` | text | evet |  |
| `plate` | text | evet |  |
| `bought_day` | integer | evet |  |
| `age_days_at_buy` | integer | evet | 0 |
| `km` | integer | evet | 0 |
| `condition` | numeric | evet | 1 |
| `damage` | numeric | evet | 0 |
| `damage_kind` | text |  |  |
| `book_value` | bigint | evet |  |
| `status` | text | evet | 'idle'::text |
| `kasko` | boolean | evet | false |
| `rent_from_day` | integer |  |  |
| `last_rent_day` | integer |  |  |
| `repair_until` | timestamp with time zone |  |  |
| `rent_income` | bigint | evet | 0 |
| `sold_at` | timestamp with time zone |  |  |
| `created_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- kontrol: `CHECK ((book_value >= 0))`
- kontrol: `CHECK (((condition >= (0)::numeric) AND (condition <= (1)::numeric)))`
- kontrol: `CHECK (((damage >= (0)::numeric) AND (damage <= (1)::numeric)))`
- kontrol: `CHECK ((status = ANY (ARRAY['idle'::text, 'rented'::text, 'repair'::text, 'auction'::text, 'sold'::text])))`
- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- birincil anahtar: `PRIMARY KEY (id)`

Ek indeksler:

- `CREATE INDEX vehicles_company ON vehicles USING btree (company_id) WHERE (status <> 'sold'::text)`

### `wbs_tasks`

Projenin iş kalemleri (hafriyat, kaba, cephe, tesisat, ince, ortak alan): süre, bedel, ilerleme, hakediş.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | uuid | evet | gen_random_uuid() |
| `project_id` | uuid | evet |  |
| `code` | text | evet |  |
| `name` | text | evet |  |
| `seq` | integer | evet |  |
| `stage` | text | evet |  |
| `floor` | integer |  |  |
| `predecessors` | text[] | evet |  |
| `total_work` | numeric | evet |  |
| `done_work` | numeric | evet | 0 |
| `rate` | numeric | evet |  |
| `cost` | bigint | evet |  |
| `status` | text | evet |  |
| `started_at` | timestamp with time zone |  |  |
| `finished_at` | timestamp with time zone |  |  |

Kısıtlar:

- kontrol: `CHECK ((done_work <= (total_work + 0.0001)))`
- kontrol: `CHECK ((cost >= 0))`
- kontrol: `CHECK ((done_work >= (0)::numeric))`
- kontrol: `CHECK ((rate > (0)::numeric))`
- kontrol: `CHECK ((status = ANY (ARRAY['blocked'::text, 'active'::text, 'done'::text])))`
- kontrol: `CHECK ((total_work > (0)::numeric))`
- yabancı anahtar: `FOREIGN KEY (project_id) REFERENCES projects(id)`
- birincil anahtar: `PRIMARY KEY (id)`
- tekil: `UNIQUE (project_id, code)`

### `world_events`

Dünya haber akışı: şirketlerin herkese açık hareketleri (7 gün saklanır).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | bigint | evet | nextval('world_events_id_seq'::regclass) |
| `world_id` | text | evet |  |
| `company_id` | uuid | evet |  |
| `kind` | text | evet |  |
| `text` | text | evet |  |
| `at` | timestamp with time zone | evet |  |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (company_id) REFERENCES companies(id)`
- yabancı anahtar: `FOREIGN KEY (world_id) REFERENCES worlds(id)`
- birincil anahtar: `PRIMARY KEY (id)`

Ek indeksler:

- `CREATE INDEX world_events_at ON world_events USING btree (world_id, id DESC)`

### `world_sales`

Dünya pazarındaki satış/alış hacmi (arz-talep fiyatı için).

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `world_id` 🔑 | text | evet |  |
| `sku` 🔑 | text | evet |  |
| `game_day` 🔑 | integer | evet |  |
| `qty` | numeric | evet | 0 |

Kısıtlar:

- yabancı anahtar: `FOREIGN KEY (world_id) REFERENCES worlds(id)`
- birincil anahtar: `PRIMARY KEY (world_id, sku, game_day)`

### `worlds`

Oyun dünyası (şu an tek dünya, WORLD_ID). Oyun zamanı başlangıcı.

| kolon | tür | boş olamaz | varsayılan |
|---|---|---|---|
| `id` 🔑 | text | evet |  |
| `name` | text | evet |  |
| `kind` | text | evet | 'kalici'::text |
| `balance_version` | text | evet |  |
| `created_at` | timestamp with time zone | evet | now() |

Kısıtlar:

- birincil anahtar: `PRIMARY KEY (id)`

## 5. İlişki özeti (yabancı anahtarlar)

```
achievements.company_id → companies.id
auction_bids.auction_id → auctions.id
auction_bids.company_id → companies.id
auctions.buyer_company_id → companies.id
auctions.highest_bidder → companies.id
auctions.seller_company_id → companies.id
blocks.blocked_id → accounts.id  ON DELETE CASCADE
blocks.blocker_id → accounts.id  ON DELETE CASCADE
branches.company_id → companies.id
branches.country_code → countries.code
cities.country_code → countries.code
companies.account_id → accounts.id
companies.home_country → countries.code
companies.world_id → worlds.id
company_snapshots.company_id → companies.id
credit_events.company_id → companies.id
daily_logins.company_id → companies.id
damaged_sold.company_id → companies.id
diplomas.company_id → companies.id
districts.city_id → cities.id
employees.company_id → companies.id
exam_attempts.company_id → companies.id
facilities.company_id → companies.id
facilities.parcel_id → parcels.id
friendships.addressee_id → accounts.id  ON DELETE CASCADE
friendships.requester_id → accounts.id  ON DELETE CASCADE
generated_mahalle.district_id → districts.id
gold_holdings.company_id → companies.id
gold_trades.company_id → companies.id
idempotency_keys.company_id → companies.id
inventory.company_id → companies.id
journal_entries.company_id → companies.id
journal_lines.account_code → account_codes.code
journal_lines.company_id → companies.id
journal_lines.entry_id, company_id → journal_entries.id, company_id
journal_lines.entry_id → journal_entries.id
land_applications.company_id → companies.id
land_applications.parcel_id → parcels.id
land_harvests.company_id → companies.id
land_harvests.parcel_id → parcels.id
land_leases.company_id → companies.id
land_leases.parcel_id → parcels.id
lead_offers.lead_id → leads.id
leads.claimed_by → accounts.id
leads.project_id → projects.id
loans.company_id → companies.id
market_listings.buyer_company_id → companies.id
market_listings.parcel_id → parcels.id
market_listings.seller_company_id → companies.id
message_reports.message_id → messages.id  ON DELETE CASCADE
message_reports.reporter_id → accounts.id  ON DELETE CASCADE
messages.recipient_id → accounts.id  ON DELETE CASCADE
messages.sender_id → accounts.id  ON DELETE CASCADE
mission_claims.company_id → companies.id
notifications.company_id → companies.id
npc_state.company_id → companies.id
oauth_identities.account_id → accounts.id  ON DELETE CASCADE
parcel_offers.company_id → companies.id
parcel_offers.parcel_id → parcels.id
parcels.city_id → cities.id
parcels.district_id → districts.id
parcels.owner_company_id → companies.id
parcels.world_id → worlds.id
payables.company_id → companies.id
payables.project_id → projects.id
plantings.company_id → companies.id
plantings.parcel_id → parcels.id
privacy_requests.account_id → accounts.id  ON DELETE CASCADE
projects.company_id → companies.id
projects.parcel_id → parcels.id
quest_claims.company_id → companies.id
ranking_awards.company_id → companies.id
research.company_id → companies.id
sales_queues.project_id → projects.id
season_entries.company_id → companies.id
sessions.account_id → accounts.id  ON DELETE CASCADE
stray_care.company_id → companies.id
stray_stations.company_id → companies.id
tender_bids.company_id → companies.id
tender_bids.tender_id → tenders.id
tenders.winner_company_id → companies.id
tenders.world_id → worlds.id
units.project_id → projects.id
vehicles.company_id → companies.id
wbs_tasks.project_id → projects.id
world_events.company_id → companies.id
world_events.world_id → worlds.id
world_sales.world_id → worlds.id
```

## 6. Hesap planı (muhasebe)

Tek Düzen Hesap Planı’na benzer kodlar. Varlık hesapları borç bakiyeli, kaynak/gelir hesapları alacak bakiyelidir.

| kod | sabit adı | hesap adı | grup |
|---|---|---|---|
| 100 | CASH | Nakit ve banka | Varlık |
| 126 | BOND | Verilen teminatlar | Varlık |
| 127 | ESCROW | Mezat teklif emaneti | Varlık |
| 150 | LAND | Arsa varlıkları | Varlık |
| 151 | WIP | Devam eden proje maliyeti | Varlık |
| 152 | STOCK | Tamamlanmış gayrimenkul stoku | Varlık |
| 153 | GOODS | Hammadde ve mamul stoku | Varlık |
| 154 | CROP_WIP | Ekili ürün (yetişen tarımsal üretim) | Varlık |
| 155 | GOLD | Altın (yatırım) | Varlık |
| 254 | PLANT | Tesis ve makineler | Varlık |
| 256 | VEHICLES | Taşıtlar | Varlık |
| 300 | LOAN | Banka kredisi | Borç |
| 320 | PAYABLE | Ticari borç (hakediş) | Borç |
| 360 | TAX_PAYABLE | Ödenecek oyun vergisi | Borç |
| 381 | INTEREST_PAYABLE | Faiz borcu | Borç |
| 500 | EQUITY | Özkaynak (sermaye) | Özkaynak |
| 600 | REVENUE | Satış geliri | Gelir |
| 601 | RENT_REVENUE | Kira geliri | Gelir |
| 602 | ASSET_GAIN | Varlık satış kârı/zararı | Gelir |
| 603 | GOODS_REVENUE | Ürün ve hizmet satış geliri | Gelir |
| 604 | CONTRACT_REVENUE | Taahhüt (ihale) geliri | Gelir |
| 605 | REWARD | Ödül ve görev gelirleri | Gelir |
| 620 | COGS | Satılan gayrimenkul maliyeti | Gider |
| 621 | GOODS_COGS | Satılan ürün maliyeti | Gider |
| 622 | CONTRACT_COST | Taahhüt maliyeti | Gider |
| 632 | OVERHEAD | Genel yönetim gideri | Gider |
| 633 | SALARY | Personel maaşları | Gider |
| 634 | COMMISSION | Pazar komisyonu | Gider |
| 635 | OPEX | İşletme giderleri | Gider |
| 636 | DEPRECIATION | Amortisman | Gider |
| 637 | BRANCH_FEE | Şube açılış gideri | Gider |
| 638 | LAND_RENT | Hazine arazisi kira gideri | Gider |
| 639 | PERMIT_FEES | İmar, izin ve başvuru harçları | Gider |
| 660 | FINANCE | Finansman gideri | Gider |
| 689 | DONATION | Bağış ve sosyal sorumluluk giderleri | Gider |
| 691 | TAX | Oyun içi vergi gideri | Gider |
| 750 | RND | Ar-Ge gideri | Gider |

## 7. Defter kayıt kaynakları (hangi olay hangi hesaba)

Kaynak koddan otomatik çıkarıldı: her `source` değeri, yazıldığı dosya ve aynı kayıtta geçen borç (B) / alacak (A) hesapları. Değişken hesaplar “(değişken)” olarak görünür. Boş ya da tek taraflı görünen satırlar, fiş satırlarını değişkenle ya da döngüyle kuran kayıtlardır; bu kayıtlar da dengelidir (testlerde her fişin borç = alacak olduğu denetlenir).

| source | dosya | hesaplar |
|---|---|---|
| `bond` | a6.ts:170 | B 126 Verilen teminatlar · A 100 Nakit ve banka |
| `bond-adjust` | a6.ts:171 | B 100 Nakit ve banka · A 126 Verilen teminatlar |
| `bond-refund` | a6.ts:101, a6.ts:188, contracts.ts:35 | B 100 Nakit ve banka · A 126 Verilen teminatlar |
| `branch-open` | a6.ts:49 | B 637 Şube açılış gideri · A 100 Nakit ve banka |
| `cogs` | game.ts:606 | B 620 Satılan gayrimenkul maliyeti · A 152 Tamamlanmış gayrimenkul stoku |
| `complete` | game.ts:258 | B 152 Tamamlanmış gayrimenkul stoku · A 151 Devam eden proje maliyeti |
| `contract-cost` | contracts.ts:29 | B 622 Taahhüt maliyeti |
| `contract-revenue` | contracts.ts:26 | B 100 Nakit ve banka · A 604 Taahhüt (ihale) geliri |
| `depreciation` | production.ts:128 | B 636 Amortisman · A 254 Tesis ve makineler |
| `facility-build` | a5.ts:142 | B 254 Tesis ve makineler · A 100 Nakit ve banka |
| `facility-close` | a5.ts:189 |  |
| `facility-opex` | production.ts:123 | B 635 İşletme giderleri |
| `facility-upgrade` | a5.ts:162 | B 254 Tesis ve makineler · A 100 Nakit ve banka |
| `gold-buy` | bank.ts:129 | B 155 Altın (yatırım) · A 100 Nakit ve banka |
| `gold-sell` | bank.ts:141 |  |
| `goods-autobuy` | production.ts:82 | B 153 Hammadde ve mamul stoku · A 100 Nakit ve banka |
| `goods-buy` | a5.ts:239 | B 153 Hammadde ve mamul stoku · A 100 Nakit ve banka |
| `goods-cogs` | production.ts:46 | B 621 Satılan ürün maliyeti · A 153 Hammadde ve mamul stoku |
| `goods-sale` | production.ts:45 | B 100 Nakit ve banka · A 603 Ürün ve hizmet satış geliri |
| `hakedis` | game.ts:221, game.ts:223 | B 151 Devam eden proje maliyeti · A 100 Nakit ve banka · A 320 Ticari borç (hakediş) |
| `interest` | game.ts:162 | B 660 Finansman gideri |
| `interest-pay` | game.ts:665 | B 381 Faiz borcu · A 100 Nakit ve banka |
| `kasko` | garagecore.ts:22 | B 635 İşletme giderleri · A 100 Nakit ve banka |
| `kasko-muafiyet` | garagecore.ts:36 | B 635 İşletme giderleri · A 100 Nakit ve banka |
| `land-crop-loss` | landcore.ts:189 | B 635 İşletme giderleri · A 154 Ekili ürün (yetişen tarımsal üretim) |
| `land-fee` | land.ts:183 | B 639 İmar, izin ve başvuru harçları · A 100 Nakit ve banka |
| `land-fidan` | land.ts:248 | B 150 Arsa varlıkları · A 100 Nakit ve banka |
| `land-harvest` | land.ts:268, land.ts:281 | B 153 Hammadde ve mamul stoku · A 154 Ekili ürün (yetişen tarımsal üretim) · A 100 Nakit ve banka |
| `land-plant` | land.ts:228 | B 154 Ekili ürün (yetişen tarımsal üretim) · A 100 Nakit ve banka |
| `land-rent` | landcore.ts:171, landcore.ts:221 | B 638 Hazine arazisi kira gideri · A 100 Nakit ve banka |
| `land-to-wip` | game.ts:411 | B 151 Devam eden proje maliyeti · A 150 Arsa varlıkları |
| `loan-draw` | bank.ts:78, game.ts:647 | B 100 Nakit ve banka · A 300 Banka kredisi |
| `loan-early-fee` | bank.ts:105, game.ts:673 | B 660 Finansman gideri · A 100 Nakit ve banka |
| `loan-fee` | bank.ts:79 | B 660 Finansman gideri · A 100 Nakit ve banka |
| `loan-installment` | bankcore.ts:30, bankcore.ts:59 | B 300 Banka kredisi · A 100 Nakit ve banka |
| `loan-repay` | bank.ts:104, game.ts:671 | B 300 Banka kredisi · A 100 Nakit ve banka |
| `market-buy` | a4.ts:210 | B 150 Arsa varlıkları · A 100 Nakit ve banka |
| `market-sell` | a4.ts:214 |  |
| `mezat-alis` | mezat.ts:188 | A 127 Mezat teklif emaneti |
| `mezat-iade` | mezat.ts:111 | B 100 Nakit ve banka · A 127 Mezat teklif emaneti |
| `mezat-satis` | mezat.ts:200 |  |
| `mezat-teklif` | mezat.ts:136 | B 127 Mezat teklif emaneti · A 100 Nakit ve banka |
| `npc-cekis` | npc.ts:83 | B 500 Özkaynak (sermaye) · A 100 Nakit ve banka |
| `npc-sermaye` | npc.ts:79 | B 100 Nakit ve banka · A 500 Özkaynak (sermaye) |
| `opening` | game.ts:116 | B 100 Nakit ve banka · A 500 Özkaynak (sermaye) |
| `overhead` | game.ts:150, game.ts:152 | B 632 Genel yönetim gideri · A 100 Nakit ve banka · A 320 Ticari borç (hakediş) |
| `parcel-buy` | game.ts:279 | B 150 Arsa varlıkları · A 100 Nakit ve banka |
| `payable-pay` | game.ts:693 | B 320 Ticari borç (hakediş) · A 100 Nakit ve banka |
| `permit` | game.ts:392 | B 151 Devam eden proje maliyeti · A 100 Nakit ve banka |
| `quest` | quests.ts:107 | B 100 Nakit ve banka · A 605 Ödül ve görev gelirleri |
| `ranking-prize` | stats.ts:122 | B 100 Nakit ve banka · A 605 Ödül ve görev gelirleri |
| `rent` | game.ts:135 | B 100 Nakit ve banka · A 601 Kira geliri |
| `research` | a5.ts:204 | B 750 Ar-Ge gideri · A 100 Nakit ve banka |
| `salary` | a4.ts:53, game.ts:142 | B 633 Personel maaşları · A 100 Nakit ve banka |
| `sale` | game.ts:605 | B 100 Nakit ve banka · A 600 Satış geliri |
| `severance` | a4.ts:67 | B 633 Personel maaşları |
| `stray-food` | straycore.ts:14, straycore.ts:19 | B 689 Bağış ve sosyal sorumluluk giderleri · A 153 Hammadde ve mamul stoku · A 100 Nakit ve banka |
| `stray-station` | exams.ts:225 | B 689 Bağış ve sosyal sorumluluk giderleri · A 100 Nakit ve banka |
| `stray-treat` | exams.ts:206 | B 689 Bağış ve sosyal sorumluluk giderleri · A 100 Nakit ve banka |
| `tax` | game.ts:607 | B 691 Oyun içi vergi gideri · A 100 Nakit ve banka |
| `vehicle-buy` | garage.ts:58, garage.ts:76 | B 256 Taşıtlar · A 100 Nakit ve banka |
| `vehicle-rent` | garagecore.ts:27 | B 100 Nakit ve banka · B 635 İşletme giderleri · A 601 Kira geliri |
| `vehicle-repair` | garage.ts:91 | B 256 Taşıtlar · A 100 Nakit ve banka |
| `vehicle-sale` | garage.ts:134 |  |

## 8. API uç noktaları

Tüm yanıtlar JSON. Hata biçimi: `{ code, message }` ve uygun HTTP durumu (400 doğrulama, 401 giriş yok, 403 yetki/lisans/itibar, 404 bulunamadı, 409 iş kuralı, 429 hız sınırı). Yazma isteklerinde `x-requested-with: mge` başlığı zorunlu.

| yöntem | yol | giriş | çağrılan fonksiyon |
|---|---|---|---|
| GET | `/api/health` | açık |  |
| GET | `/api/health/jobs` | açık | `npcStats` |
| POST | `/api/auth/register` | açık | `rateLimit` |
| POST | `/api/auth/login` | açık | `rateLimit` |
| POST | `/api/auth/logout` | açık | `logout` |
| POST | `/api/auth/logout-all` | gerekli | `logoutAll` |
| GET | `/api/auth/me` | gerekli | `G.summary` |
| GET | `/api/world` | açık | `G.worldInfo` |
| GET | `/api/app-info` | açık |  |
| GET | `/indir/Muteahhit.apk` | açık |  |
| GET | `/api/map/:cityId` | gerekli | `G.mapData` |
| GET | `/api/geo/il/:cityId` | gerekli | `L.ilList` |
| GET | `/api/geo/ilce/:id` | gerekli | `L.ilceDetail` |
| GET | `/api/map/mahalle/:id` | gerekli | `L.mahalleParcels` |
| GET | `/api/parcels/:id` | gerekli | `L.parcelDetail` |
| POST | `/api/parcels/:id/apply` | gerekli | `L.apply` |
| POST | `/api/parcels/:id/plant` | gerekli | `L.plant` |
| POST | `/api/parcels/:id/orchard` | gerekli | `L.plantOrchard` |
| POST | `/api/parcels/:id/harvest` | gerekli | `L.harvest` |
| POST | `/api/parcels/:id/end-lease` | gerekli | `L.endLease` |
| POST | `/api/land/applications/:id/cancel` | gerekli | `L.cancelApplication` |
| GET | `/api/land` | gerekli | `L.landOverview` |
| GET | `/api/bank` | gerekli | `BK.financeOverview` |
| POST | `/api/bank/loan` | gerekli | `BK.drawBankLoan` |
| POST | `/api/bank/loan/:id/prepay` | gerekli | `BK.prepayLoan` |
| POST | `/api/gold/trade` | gerekli | `BK.goldTrade` |
| GET | `/api/dashboard` | gerekli | `ST.dashboard` |
| GET | `/api/rankings` | gerekli | `ST.rankings` |
| GET | `/api/land/world` | gerekli | `WL.worldAt` |
| GET | `/api/land/streets/preview` | açık | `rateLimit` |
| GET | `/api/land/world/cells` | gerekli | `WL.worldCells` |
| GET | `/api/world/feed` | gerekli | `worldFeed` |
| GET | `/api/exams` | gerekli | `EX.examsOverview` |
| POST | `/api/exams/start` | gerekli | `EX.startExam` |
| POST | `/api/exams/:id/submit` | gerekli | `EX.submitExam` |
| GET | `/api/strays` | gerekli | `EX.strayOverview` |
| POST | `/api/strays/feed` | gerekli | `EX.feedStrays` |
| POST | `/api/strays/treat` | gerekli | `EX.treatStray` |
| POST | `/api/strays/stations` | gerekli | `EX.buildStation` |
| POST | `/api/strays/stations/:id/close` | gerekli | `EX.closeStation` |
| GET | `/api/garage` | gerekli | `GR.garageOverview` |
| POST | `/api/garage/buy` | gerekli | `GR.buyNew` |
| POST | `/api/garage/buy-damaged` | gerekli | `GR.buyDamaged` |
| POST | `/api/garage/:id/repair` | gerekli | `GR.repair` |
| POST | `/api/garage/:id/rent` | gerekli | `GR.setRent` |
| POST | `/api/garage/:id/kasko` | gerekli | `GR.setKasko` |
| POST | `/api/garage/:id/sell` | gerekli | `GR.sellToDealer` |
| GET | `/api/mezat` | gerekli | `MZ.mezatOverview` |
| GET | `/api/mezat/sellable` | gerekli | `MZ.sellable` |
| POST | `/api/mezat` | gerekli | `MZ.createAuction` |
| POST | `/api/mezat/:id/bid` | gerekli | `MZ.placeBid` |
| POST | `/api/mezat/:id/buy-now` | gerekli | `MZ.placeBid` |
| POST | `/api/mezat/:id/cancel` | gerekli | `MZ.cancelAuction` |
| GET | `/api/leaderboard` | gerekli | `G.leaderboard` |
| POST | `/api/companies` | gerekli | `G.createCompany` |
| GET | `/api/company` | gerekli | `G.summary` |
| POST | `/api/notifications/read` | gerekli | `G.markNotificationsRead` |
| POST | `/api/parcels/:id/buy` | gerekli | `G.buyParcel` |
| POST | `/api/parcels/:id/offer` | gerekli | `G.offerParcel` |
| POST | `/api/parcels/:id/accept-counter` | gerekli | `G.acceptParcelCounter` |
| POST | `/api/projects` | gerekli | `G.createProject` |
| GET | `/api/projects/:id` | gerekli | `G.projectDetail` |
| PUT | `/api/projects/:id/design` | gerekli | `G.updateDesign` |
| POST | `/api/projects/:id/permit` | gerekli | `G.submitPermit` |
| POST | `/api/projects/:id/start` | gerekli | `G.startConstruction` |
| POST | `/api/projects/:id/cancel` | gerekli | `G.cancelDraft` |
| POST | `/api/projects/:id/prices` | gerekli | `G.setPrices` |
| POST | `/api/projects/:id/listing` | gerekli | `G.setListing` |
| POST | `/api/leads/:id/claim` | gerekli | `G.claimLead` |
| POST | `/api/leads/:id/respond` | gerekli | `G.respondLead` |
| POST | `/api/finance/loan/draw` | gerekli | `G.drawLoan` |
| POST | `/api/finance/loan/repay` | gerekli | `G.repayLoan` |
| POST | `/api/finance/pay-payables` | gerekli | `G.payPayables` |
| GET | `/api/finance/ledger` | gerekli | `G.ledgerEntries` |
| GET | `/api/staff` | gerekli |  |
| POST | `/api/staff/hire` | gerekli |  |
| POST | `/api/staff/:id/fire` | gerekli |  |
| POST | `/api/projects/:id/auto-sales` | gerekli |  |
| GET | `/api/market` | gerekli |  |
| POST | `/api/market/list` | gerekli |  |
| POST | `/api/market/:id/cancel` | gerekli |  |
| POST | `/api/market/:id/buy` | gerekli |  |
| POST | `/api/units/:id/rent` | gerekli |  |
| POST | `/api/units/:id/unrent` | gerekli |  |
| GET | `/api/sectors` | açık |  |
| GET | `/api/industry` | gerekli |  |
| GET | `/api/world-market` | gerekli |  |
| POST | `/api/facilities` | gerekli |  |
| POST | `/api/facilities/:id/upgrade` | gerekli |  |
| POST | `/api/facilities/:id/pause` | gerekli |  |
| POST | `/api/facilities/:id/resume` | gerekli |  |
| POST | `/api/facilities/:id/close` | gerekli |  |
| POST | `/api/facilities/:id/automation` | gerekli |  |
| POST | `/api/research` | gerekli |  |
| POST | `/api/goods/sell` | gerekli |  |
| POST | `/api/goods/buy` | gerekli |  |
| GET | `/api/countries` | gerekli |  |
| POST | `/api/branches` | gerekli |  |
| GET | `/api/tenders` | gerekli |  |
| POST | `/api/tenders/:id/bid` | gerekli |  |
| POST | `/api/tenders/:id/withdraw` | gerekli |  |
| GET | `/api/friends` | gerekli |  |
| POST | `/api/friends` | gerekli |  |
| POST | `/api/friends/:id/accept` | gerekli |  |
| POST | `/api/friends/:id/decline` | gerekli |  |
| POST | `/api/friends/:id/remove` | gerekli |  |
| POST | `/api/blocks/:id` | gerekli |  |
| GET | `/api/messages` | gerekli |  |
| POST | `/api/messages` | gerekli |  |
| POST | `/api/messages/:id/report` | gerekli |  |
| GET | `/api/rewards` | gerekli |  |
| POST | `/api/rewards/login` | gerekli |  |
| POST | `/api/rewards/missions/:id` | gerekli |  |
| GET | `/api/league` | gerekli |  |
| GET | `/api/quests` | gerekli | `QB.questBook` |
| POST | `/api/quests/claim-all` | gerekli | `QB.claimAllQuests` |
| POST | `/api/quests/:id/claim` | gerekli | `QB.claimQuest` |
| GET | `/api/auth/providers` | açık |  |
| GET | `/api/auth/oauth/:provider` | açık | `rateLimit` |
| GET | `/api/auth/oauth/:provider/callback` | açık |  |
| GET | `/api/account/export` | gerekli |  |
| POST | `/api/account/delete` | gerekli |  |

Toplam 122 uç nokta. Kısaltmalar: G=game.ts, A4..A8=a4..a8.ts, L=land.ts, BK=bank.ts, ST=stats.ts, GR=garage.ts, MZ=mezat.ts, EX=exams.ts (app.ts içindeki içe aktarma adlarıdır).

## 9. Oyun kuralı sabitleri

### Tekil sabitler

| anahtar | değer |
|---|---|
| MONEY_LIMIT | 9000000000000000 |
| BALANCE_VERSION | 2026.12-a1 |
| CIRCULATION_RATIO | 0.227 |
| FACILITY_BUILD_MS | 30000 |
| PERMIT_MS | 15000 |
| OFFICE_FEE_PERMIT_BASE | 60000000 |
| CANDIDATES_PER_ROLE | 4 |
| MARKET_FEE | 0.02 |
| MAX_STAFF_PER_ROLE | 3 |
| SEVERANCE_DAYS | 3 |
| CYCLE_SEC_PER_MIN | 6 |
| FACILITY_DEPRECIATION_DAY | 0.0008 |
| FACILITY_SALVAGE | 0.6 |
| IMPORT_MARKUP | 1.2 |
| MAX_FACILITY_LEVEL | 5 |
| MAX_RESEARCH_LEVEL | 5 |
| OWN_PARCEL_OPEX | 0.7 |
| PARTICIPATION_PRIZE | 25000000 |
| SEASON_EPOCH | 1796072400000 |
| SEASON_MS | 604800000 |
| IMAR_ITIRAZ | 0.1 |
| ZEYTIN_SOKUM_CHANCE | 0.12 |
| STAFF_ROLE_COUNT | 3 |

### TIME — Zaman

| anahtar | değer |
|---|---|
| realMsPerGameDay | 3600000 |
| worldEpochUtc | 1796083200000 |
| gameStartDate | 1798761600000 |

### SALES — Satış kuyruğu ve pazarlık

| anahtar | değer |
|---|---|
| arrivalMs | 10000 |
| maxWaiting | 5 |
| leadLifetimeMs | 600000 |
| negotiationTimeoutMs | 180000 |
| maxActivePerPlayer | 3 |
| maxRounds | 3 |

### SETBACK — Çekme mesafeleri (m)

| anahtar | değer |
|---|---|
| front | 5 |
| back | 3 |
| side | 3 |

### BLOCK — Harita blok yerleşimi

| anahtar | değer |
|---|---|
| w | 260 |
| h | 200 |
| gap | 40 |
| cols | 4 |

### COST_SHARES — İnşaat maliyet payları

| anahtar | değer |
|---|---|
| hafriyat | 0.115 |
| kaba | 0.295 |
| cephe | 0.172 |
| mep | 0.131 |
| ince | 0.189 |
| ortak | 0.098 |

### FIXTURE_PARCEL — Örnek parsel

| anahtar | değer |
|---|---|
| areaM2 | 600 |
| frontageM | 24 |
| depthM | 25 |
| kaks | 1.5 |
| taks | 0.4 |
| maxFloors | 4 |
| zoning | konut |
| groundRisk | 1 |

### effects — Ekip becerisinin etkileri (fonksiyonlar)

`salesSkill()`, `permitTime()`, `permitFee()`, `buildSpeed()`, `quality()`

### TENDER — Kamu ihaleleri

| anahtar | değer |
|---|---|
| openPerCountry | 60 |
| openTurkey | 400 |
| openWorld | 4 |
| biddingMin | 5 |
| lowLimit | 0.75 |
| highLimit | 1.1 |
| bondPct | 0.03 |
| reputationGain | 4 |

### SOCIAL — Sosyal sınırlar

| anahtar | değer |
|---|---|
| maxMessage | 500 |
| chatPerMinute | 8 |
| dmPerMinute | 20 |
| maxFriends | 200 |

### LAND — Arazi ve tarım

| anahtar | değer |
|---|---|
| seasonMs | 1800000 |
| growMs | 1200000 |
| paybackSeasons | 40 |
| dopMin | 0.25 |
| dopMax | 0.45 |
| imarFee | 500000 |
| planFeePerM2 | 1200 |
| planFeeMin | 3000000 |
| sokumFee | 250000 |
| sokumPerTree | 15000 |
| kiraFee | 150000 |
| fidanLabor | 4000 |
| maxParcelsPerMahalle | 200 |
| generatorVersion | 2 |

### APPLICATIONS — Arazi başvuruları (imar / söküm / kiralama)

| id | name | emoji | info | stages |
|---|---|---|---|---|
| imar | İmar planı değişikliği | 📐 | Tarım arazisini konut veya sanayi alanına çevirir. Onaylanırsa arazinin bir kısmı (DOP) yol, park ve okul için kamuya terk edilir; kalan parselde bina yapılabilir ve değeri katlanır. Reddedilirse ödenen harç ve plan bedeli geri alınmaz. | `[{"name":"Başvuru ve evrak kontrolü","sec":15,"info":"Tapu, aplikasyon krokisi ve şehir plancısının hazırladığı plan teklifi belediyeye verilir."},{"name":"Kurum görüşleri","sec":45,"check":"soil","info":"Tarım İl Müdürlüğü (Toprak Koruma Kurulu), DSİ, Karayolları ve elektrik dağıtım şirketi görüş verir. I–II. sınıf mutlak tarım arazisi tarım dışına çıkarılamaz."},{"name":"Belediye meclisi kararı","sec":45,"check":"meclis","info":"İmar komisyonu raporu meclisin oyuna sunulur. Şehre yakın mahallelerde onay şansı yüksek, uzak köylerde düşüktür; şirket itibarı şansı artırır."},{"name":"Askı ilanı (30 gün itiraz)","sec":45,"check":"itiraz","info":"Plan belediye ilan panosunda askıya çıkar; komşular ve meslek odaları itiraz edebilir. İtiraz kabul edilirse plan iptal olur."},{"name":"Kesinleşme ve imar uygulaması","sec":15,"check":"finish","info":"Plan kesinleşir, 18. madde uygulamasıyla düzenleme ortaklık payı (DOP) düşülür ve yeni parsel tapuya tescil edilir."}]` |
| soku | Ağaç sökümü izni | 🪓 | Dikili ağaç ve ocakları söker; arazi boş tarlaya döner (ekim, fidan veya imar başvurusu için). Zeytinlikler kanunla korunur ve izin çok nadir çıkar. Sökümden çıkan odun stoğuna eklenir. | `[{"name":"Başvuru (tapu ve ağaç sayımı)","sec":15,"info":"Ağaç türü, sayısı ve yaşı tutanağa geçer."},{"name":"Tarım ve Orman İl Müdürlüğü yerinde inceleme","sec":30,"check":"zeytin","info":"Teknik ekip araziyi yerinde inceler. Zeytinlik sökümü yalnız istisnai durumda onaylanır."},{"name":"Söküm ve arazi temizliği","sec":15,"check":"finish","info":"İş makinesi ağaçları söker, kökleri temizler, odun ayrılır."}]` |
| kiralama | Hazine arazisi kiralama | 📜 | Hazine (devlet) tarlasını tarım için kiralarsın; her sezon kira ödenir, ekim ve hasat senindir. Kiralık arazide kalıcı ağaç dikilemez, imar başvurusu yapılamaz. Mera kiralanamaz. | `[{"name":"Başvuru (Milli Emlak Müdürlüğü)","sec":15,"info":"Kiralama talebi ve faaliyet planı (hangi ürün ekilecek) verilir."},{"name":"Kıymet takdiri ve değerlendirme","sec":30,"check":"free","info":"Komisyon arazinin kira bedelini belirler; aynı araziye önce başvuran kazanır."},{"name":"Sözleşme ve ilk sezon kirası","sec":5,"check":"finish","info":"Sözleşme imzalanır, ilk sezonun kirası peşin tahsil edilir."}]` |

### CREDIT — Kredi puanı sınırları

| anahtar | değer |
|---|---|
| min | 0 |
| max | 1900 |
| floor | 1150 |
| start | 1350 |
| inquiry | -5 |
| dailyPenaltyFloor | 900 |

### SCORE_RULES — Kredi puanı olay etkileri

| anahtar | değer |
|---|---|
| installmentOk | 1 |
| installmentMissed | -25 |
| loanClosed | 30 |
| defaulted | -150 |
| inquiry | -5 |
| payableDay | -3 |
| highDebtDay | -2 |
| lowDebtDay | 1 |
| delivered | 10 |
| tenderDone | 15 |

### SCORE_TEXT — Kredi puanı olay metinleri

| anahtar | değer |
|---|---|
| installmentOk | Taksit zamanında ödendi |
| installmentMissed | Taksit ödenemedi (gecikme) |
| loanClosed | Kredi tamamen kapandı |
| defaulted | Vade sonunda borç kapanmadı (temerrüt) |
| inquiry | Yeni kredi başvurusu (sorgu) |
| payableDay | Ödenmemiş hakediş/maaş/ofis borcu |
| highDebtDay | Borç/varlık oranı yüksek (%70+) |
| lowDebtDay | Borç/varlık oranı düşük (%30 altı) |
| delivered | Bina teslimi |
| tenderDone | Kamu ihalesi tamamlandı |
| start | Başlangıç puanı |

### GOLD — Altın

| anahtar | değer |
|---|---|
| baseGram | 600000 (6.000 ₺) |
| spread | 0.012 |
| trendPerDay | 0.00045 |

### GARAGE — Garaj

| anahtar | değer |
|---|---|
| rentPerDay | 0.0055 |
| maintShare | 0.15 |
| wearPerRentDay | 0.003 |
| accidentPerDay | 0.012 |
| kaskoPerDay | 0.00006849315068493152 |
| kaskoDeductible | 0.1 |
| repairCostFactor | 0.55 |
| repairMinutes | 10 |
| dealerBuyback | 0.85 |
| damagedPerDay | 16 |

### MEZAT — Mezat

| anahtar | değer |
|---|---|
| durationsMin | `[10,30,60,180,720]` |
| minIncrementPct | 0.02 |
| feePct | 0.03 |
| snipeExtendSec | 60 |
| maxActivePerCompany | 20 |

### MEZAT_TYPES — Mezat türleri

| id | name | emoji | info |
|---|---|---|---|
| goods | Mal / ürün | 📦 | Deponundaki ürünler (hasat, fabrika ürünleri). Ürün mezat süresince emanette tutulur. |
| parcel | Arsa / arazi | 🗺 | Boş arsa ve arazilerin. Alıcının o ülkede şubesi olmalı. |
| project | Yarım kalmış inşaat | 🏗 | İnşaatı süren projen; alan kişi kaldığı yerden devam eder. Ödenmemiş hakedişi olan proje satılamaz. |
| vehicle | Araç | 🚗 | Garajındaki araçlar (kirada olmayan). |

### NPC — NPC şirket sınırları

| anahtar | değer |
|---|---|
| defaultCount | 40 |
| actEveryMin | `[5,14]` |
| batch | 2 |
| cashFloor | 1000000000 |
| topUpTo | 3000000000 |
| cashCeiling | 15000000000 |
| sweepTo | 10000000000 |
| maxPendingBids | 2 |
| maxActiveContracts | 2 |
| maxActiveAuctions | 3 |
| lotBudgetPct | `[0.01,0.04]` |
| goodsStart | `[1.1,1.13]` |
| goodsBuyNow | `[1.14,1.18]` |
| goodsCap | `[0.8,0.96]` |
| vehicleCap | `[0.8,0.9]` |
| parcelCap | `[0.68,0.82]` |
| parcelAuctionMaxPrice | 800000000 |
| maxOwnedParcels | 3 |
| landBudgetPct | 0.2 |
| landMarkup | `[1.04,1.18]` |
| noBidLastSec | 90 |

### NPC_WEIGHTS — NPC profil ağırlıkları

| id | tender | goods | bid | land | bidRange |
|---|---|---|---|---|---|
| temkinli | 3 | 2 | 2 | 1 | `[0.98,1.08]` |
| agresif | 3 | 2 | 4 | 2 | `[0.86,0.98]` |
| ihaleci | 7 | 1 | 1 | 0 | `[0.9,1.02]` |
| tuccar | 1 | 5 | 4 | 0 | `[0.95,1.06]` |
| arsaci | 1 | 1 | 2 | 5 | `[0.96,1.07]` |

### EXAM — Meslek sınavı

| anahtar | değer |
|---|---|
| questions | 30 |
| pass | 21 |
| minutes | 30 |
| retryMin | 5 |

### PERKS — Diploma avantajları (çarpan)

| id | profession | mult |
|---|---|---|
| permitFee | mimar | 0.85 |
| buildSpeed | insaat-muh | 1.05 |
| saleTax | mali-musavir | 0.9 |
| harvest | ziraat | 1.1 |

### LICENSE_FOR_SECTOR — İşletme → gereken diploma

| anahtar | değer |
|---|---|
| veteriner-klinigi | veteriner |
| eczane | eczaci |
| poliklinik | hekim |
| ozel-hastane | hekim |
| dis-klinigi | dis-hekimi |
| mali-musavirlik | mali-musavir |
| mimarlik-ofisi | mimar |

### STRAY — Sokak dostları

| anahtar | değer |
|---|---|
| feedKg | 25 |
| feedPerHour | 4 |
| stationCost | 3000000 (30.000 ₺) |
| stationKgPerDay | 5 |
| maxStations | 30 |
| treatCost | 250000 (2.500 ₺) |
| treatPerHour | 6 |
| retailMarkup | 1.1 |
| pointsPerRep | 25 |
| feedPoints | 1 |
| stationDayPoints | 1 |
| treatPoints | 3 |
| animalsPerFeed | 12 |
| animalsPerTreat | 1 |

### SITE_NAMES — Tesis yer türleri

| anahtar | değer |
|---|---|
| osb | Organize sanayi |
| kirsal | Kırsal arazi |
| ticari | Ticari dükkân |

### CURRENCY — Para birimleri

| id | symbol | digits | locale |
|---|---|---|---|
| TRY | ₺ | 2 | tr-TR |
| EUR | € | 2 | tr-TR |

### SOIL — toprak sınıfları

, I. sınıf (mutlak tarım arazisi), II. sınıf (mutlak tarım arazisi), III. sınıf (marjinal tarım), IV. sınıf (sınırlı tarım), V. sınıf (çayır-mera), VI. sınıf (taşlık, eğimli)

### LOGIN_REWARDS — 7 günlük giriş ödülü (kuruş)

50.000 ₺ · 75.000 ₺ · 100.000 ₺ · 150.000 ₺ · 200.000 ₺ · 300.000 ₺ · 500.000 ₺

## 10. Katalog verileri

### SCENARIOS — Başlangıç senaryoları

| id | name | cash | note | overheadDay | creditMult |
|---|---|---|---|---|---|
| sifir | Sıfırdan müteahhit | 1200000000 (12.000.000 ₺) | Düşük genel gider, küçük proje. Kredi limiti düşük. | 1200000 (12.000 ₺) | 0.8 |
| aile | Aile şirketi | 3000000000 (30.000.000 ₺) | Yerel bağlantılar, tecrübeli ekip. Yüksek sabit gider. | 2800000 (28.000 ₺) | 1 |
| yatirim | Yatırım destekli | 5000000000 (50.000.000 ₺) | Büyük projeye erişim. Yüksek gider ve yatırımcı beklentisi. | 4500000 (45.000 ₺) | 1.2 |

### CONTRACTORS — Taşeronlar

| id | name | costMult | speed | quality | note |
|---|---|---|---|---|---|
| ekonomik | Ekonomik taşeron | 0.9 | 0.85 | 55 | Ucuz; daha yavaş ve kalite riski yüksek. |
| dengeli | Dengeli taşeron | 1 | 1 | 68 | Orta fiyat, öngörülebilir süre. |
| guvenilir | Güvenilir taşeron | 1.15 | 1.1 | 80 | Pahalı; hızlı ve yüksek kalite. |

### CONCRETE — Beton sınıfları

| id | label | costMult | quality | structural | note |
|---|---|---|---|---|---|
| CON-C20 | C20/25 | 0.92 | -8 | false | Bu oyunda konut taşıyıcı sistemi için onaylı değil. |
| CON-C25 | C25/30 | 1 | 0 | true | Standart onaylı sınıf. |
| CON-C30 | C30/37 | 1.06 | 4 | true | Dengeli taşıyıcı sistem potansiyeli. |
| CON-C35 | C35/45 | 1.12 | 6 | true | Daha yüksek performans hedefi; fiyat etkisi sınırlı. |

### FINISHES — Bitiş kaliteleri

| id | name | costMult | quality |
|---|---|---|---|
| ekonomik | Ekonomik | 0.8 | -6 |
| standart | Standart | 1 | 0 |
| premium | Premium | 1.35 | 8 |
| luks | Lüks | 1.8 | 12 |

### LAYOUTS — Daire tipleri

| id | netM2 | rooms | demandBias |
|---|---|---|---|
| 1+1 | 55 | 2 | `{"universite":1.25,"aks":1.1}` |
| 2+1 | 85 | 3 | `{}` |
| 3+1 | 120 | 4 | `{"yeni":1.1,"orman":1.1,"sahil":1.05}` |
| 4+1 | 165 | 5 | `{"merkez":1.1,"orman":1.15}` |

### CUSTOMER_PROFILES — Müşteri profilleri

| id | name | budgetMult | patience | urgency | layouts |
|---|---|---|---|---|---|
| ilk-ev | İlk evini alan çift | 0.92 | 3 | 0.6 | `["1+1","2+1"]` |
| aile | Çocuklu aile | 1.02 | 3 | 0.5 | `["2+1","3+1","4+1"]` |
| profesyonel | Tek yaşayan profesyonel | 1 | 2 | 0.55 | `["1+1","2+1"]` |
| emekli | Emekli | 0.95 | 3 | 0.35 | `["2+1","3+1"]` |
| yatirimci | Yatırımcı | 0.9 | 2 | 0.45 | `["1+1","2+1","3+1"]` |
| luks | Yüksek gelirli aile | 1.18 | 2 | 0.4 | `["3+1","4+1"]` |

### STAFF_ROLES — Ekip rolleri

| id | name | effect | baseSalaryDay |
|---|---|---|---|
| satis | Satış danışmanı | Pazarlıkta kabul olasılığını artırır; satış yetkisi verilirse müşterilerle kendisi görüşür. | 250000 (2.500 ₺) |
| mimar | Mimar | Ruhsat süresini ve proje bedelini düşürür. | 320000 (3.200 ₺) |
| santiye | Şantiye şefi | İnşaatı hızlandırır ve kaliteyi yükseltir. | 300000 (3.000 ₺) |

### NPC_COMPANIES — NPC şirketler (40)

| n | name | shortName | username | email | profile | color | reputation | delivered |
|---|---|---|---|---|---|---|---|---|
| 1 | [NPC] Karatepe Yapı | KARA | npc_01 | npc-01@npc.invalid | temkinli | #5b8def | 50 | 0 |
| 2 | [NPC] Bozkır İnşaat | BOZK | npc_02 | npc-02@npc.invalid | agresif | #3ccf8e | 55 | 1 |
| 3 | [NPC] Yedigöl Taahhüt | YEDI | npc_03 | npc-03@npc.invalid | ihaleci | #e7a84a | 60 | 2 |
| 4 | [NPC] Çınaraltı Yapı | ÇINA | npc_04 | npc-04@npc.invalid | temkinli | #f16b70 | 65 | 3 |
| 5 | [NPC] Demirkapı İnşaat | DEMI | npc_05 | npc-05@npc.invalid | ihaleci | #a78bfa | 70 | 4 |
| 6 | [NPC] Akçaağaç Gayrimenkul | AKÇA | npc_06 | npc-06@npc.invalid | arsaci | #2dd4bf | 50 | 0 |
| 7 | [NPC] Gökova Yapı | GÖKO | npc_07 | npc-07@npc.invalid | agresif | #f472b6 | 55 | 1 |
| 8 | [NPC] Sarıkaya Taahhüt | SARI | npc_08 | npc-08@npc.invalid | ihaleci | #94a3b8 | 60 | 2 |
| 9 | [NPC] Ilgaz İnşaat | ILGA | npc_09 | npc-09@npc.invalid | temkinli | #5b8def | 65 | 3 |
| 10 | [NPC] Zeytinli Yapı | ZEYT | npc_10 | npc-10@npc.invalid | arsaci | #3ccf8e | 70 | 4 |
| 11 | [NPC] Kumluca Ticaret | KUML | npc_11 | npc-11@npc.invalid | tuccar | #e7a84a | 50 | 0 |
| 12 | [NPC] Aladağ Yapı | ALAD | npc_12 | npc-12@npc.invalid | agresif | #f16b70 | 55 | 1 |
| 13 | [NPC] Taşköprü İnşaat | TAŞK | npc_13 | npc-13@npc.invalid | ihaleci | #a78bfa | 60 | 2 |
| 14 | [NPC] Yeşilırmak Taahhüt | YEŞI | npc_14 | npc-14@npc.invalid | ihaleci | #2dd4bf | 65 | 3 |
| 15 | [NPC] Kızılkaya Yapı | KIZI | npc_15 | npc-15@npc.invalid | temkinli | #f472b6 | 70 | 4 |
| 16 | [NPC] Dereboyu İnşaat | DERE | npc_16 | npc-16@npc.invalid | agresif | #94a3b8 | 50 | 0 |
| 17 | [NPC] Poyraz Ticaret | POYR | npc_17 | npc-17@npc.invalid | tuccar | #5b8def | 55 | 1 |
| 18 | [NPC] Lodos Yapı | LODO | npc_18 | npc-18@npc.invalid | temkinli | #3ccf8e | 60 | 2 |
| 19 | [NPC] Karayel İnşaat | KARA | npc_19 | npc-19@npc.invalid | ihaleci | #e7a84a | 65 | 3 |
| 20 | [NPC] Meltem Gayrimenkul | MELT | npc_20 | npc-20@npc.invalid | arsaci | #f16b70 | 70 | 4 |
| 21 | [NPC] Bereket Tarım Ticaret | BERE | npc_21 | npc-21@npc.invalid | tuccar | #a78bfa | 50 | 0 |
| 22 | [NPC] Harman Yapı | HARM | npc_22 | npc-22@npc.invalid | temkinli | #2dd4bf | 55 | 1 |
| 23 | [NPC] Çamlıbel İnşaat | ÇAML | npc_23 | npc-23@npc.invalid | agresif | #f472b6 | 60 | 2 |
| 24 | [NPC] Sütlüce Ticaret | SÜTL | npc_24 | npc-24@npc.invalid | tuccar | #94a3b8 | 65 | 3 |
| 25 | [NPC] Uzunyol Ticaret | UZUN | npc_25 | npc-25@npc.invalid | tuccar | #5b8def | 70 | 4 |
| 26 | [NPC] Ağaçlı Yapı | AĞAÇ | npc_26 | npc-26@npc.invalid | arsaci | #3ccf8e | 50 | 0 |
| 27 | [NPC] Tuna Taahhüt | TUNA | npc_27 | npc-27@npc.invalid | ihaleci | #e7a84a | 55 | 1 |
| 28 | [NPC] Kıyıköy İnşaat | KIYI | npc_28 | npc-28@npc.invalid | temkinli | #f16b70 | 60 | 2 |
| 29 | [NPC] Yaylacık Yapı | YAYL | npc_29 | npc-29@npc.invalid | arsaci | #a78bfa | 65 | 3 |
| 30 | [NPC] Gediz Yapı | GEDI | npc_30 | npc-30@npc.invalid | agresif | #2dd4bf | 70 | 4 |
| 31 | [NPC] Menderes İnşaat | MEND | npc_31 | npc-31@npc.invalid | ihaleci | #f472b6 | 50 | 0 |
| 32 | [NPC] Fırtına Taahhüt | FIRT | npc_32 | npc-32@npc.invalid | agresif | #94a3b8 | 55 | 1 |
| 33 | [NPC] Derebağ Ticaret | DERE | npc_33 | npc-33@npc.invalid | tuccar | #5b8def | 60 | 2 |
| 34 | [NPC] Kuzeyyıldızı Yapı | KUZE | npc_34 | npc-34@npc.invalid | temkinli | #3ccf8e | 65 | 3 |
| 35 | [NPC] Altınova Gayrimenkul | ALTI | npc_35 | npc-35@npc.invalid | arsaci | #e7a84a | 70 | 4 |
| 36 | [NPC] Sarmaşık Yapı | SARM | npc_36 | npc-36@npc.invalid | temkinli | #f16b70 | 50 | 0 |
| 37 | [NPC] Kervan Ticaret | KERV | npc_37 | npc-37@npc.invalid | tuccar | #a78bfa | 55 | 1 |
| 38 | [NPC] Dorukkent İnşaat | DORU | npc_38 | npc-38@npc.invalid | ihaleci | #2dd4bf | 60 | 2 |
| 39 | [NPC] Ovacık Tarım Ticaret | OVAC | npc_39 | npc-39@npc.invalid | tuccar | #f472b6 | 65 | 3 |
| 40 | [NPC] Yakamoz Yapı | YAKA | npc_40 | npc-40@npc.invalid | agresif | #94a3b8 | 70 | 4 |

### BANKS — 10 kurgusal banka

| id | name | short | color | motto | kind | minScore | baseRate | spread | maxAmount | terms | feePct | earlyPct | note | specialty |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| anadolu-yildizi | Anadolu Yıldızı Bankası | AYB | #e0a526 | Her şirkete bir yıldız | Mevduat bankası | 1150 | 0.42 | 0.18 | 2500000000 (25.000.000 ₺) | `[30,90,180]` | 0.01 | 0.015 | Kredi puanı düşük şirketlere de kapısı açık; faizi yüksek. |  |
| karadeniz-esnaf | Karadeniz Esnaf Bankası | KEB | #1f7a8c | Esnafın hızlı eli | Esnaf bankası | 1150 | 0.48 | 0.2 | 800000000 (8.000.000 ₺) | `[15,30,60]` | 0.005 | 0 | Kısa vadeli küçük nakit kredisi; erken kapamada ceza yok. |  |
| toros-tarim | Toros Tarım Kredi Bankası | TTK | #4f9d3a | Toprağa güç, üreticiye güven | Tarım bankası | 1200 | 0.26 | 0.12 | 4000000000 (40.000.000 ₺) | `[90,180,365]` | 0.008 | 0.01 | Tarım arazisi olan şirkete düşük faiz; yoksa +6 puan. | tarim |
| ege-mavi | Ege Mavi Katılım Bankası | EMK | #2f80ed | Ortaklıkla büyüyen kazanç | Katılım bankası (kâr payı) | 1250 | 0.38 | 0.12 | 6000000000 (60.000.000 ₺) | `[60,120,240]` | 0.005 | 0 | Faiz yerine kâr payı; erken ödemede ceza yok. |  |
| mezopotamya-ticaret | Mezopotamya Ticaret Bankası | MTB | #b5562a | Üretenin bankası | Ticari banka | 1250 | 0.33 | 0.14 | 8000000000 (80.000.000 ₺) | `[90,180,365]` | 0.012 | 0.015 | Tesisi olan sanayiciye uygun; tesisi yoksa +5 puan. | sanayi |
| bogazici-kalkinma | Boğaziçi Kalkınma Bankası | BKB | #7b4fd6 | Şehirleri birlikte inşa ediyoruz | Kalkınma bankası | 1300 | 0.34 | 0.14 | 15000000000 (150.000.000 ₺) | `[90,180,365]` | 0.015 | 0.02 | Proje kredisi: en az bir teslim gerekir. | insaat |
| marmara-dijital | Marmara Dijital Bank | MDB | #00a3a3 | Şube yok, kuyruk yok | Dijital banka | 1350 | 0.36 | 0.15 | 3000000000 (30.000.000 ₺) | `[30,60,90]` | 0 | 0 | Dosya masrafı ve erken kapama cezası yok. |  |
| lale-ihracat | Lale Kalkınma ve İhracat Bankası | LKİ | #d6336c | Türk müteahhidinin dünyadaki gücü | Eximbank tipi | 1400 | 0.29 | 0.1 | 20000000000 (200.000.000 ₺) | `[120,240,365]` | 0.01 | 0.01 | Kamu ihalesi kazanmış şirketlere özel. | ihale |
| kapadokya-yatirim | Kapadokya Yatırım Bankası | KYB | #c0392b | Büyük işlerin finansörü | Yatırım bankası | 1500 | 0.3 | 0.1 | 40000000000 (400.000.000 ₺) | `[180,365,720]` | 0.02 | 0.02 | Büyük tutar, uzun vade; puanı iyi şirketlere. |  |
| hisar-ozel | Hisar Özel Bankacılık | HÖB | #222f3e | Seçkinler için | Özel bankacılık | 1700 | 0.24 | 0.06 | 100000000000 (1.000.000.000 ₺) | `[365,720]` | 0.025 | 0.01 | En düşük faiz ve en yüksek limit; yalnız 1700+ puana. |  |

### VEHICLES — 20 kurgusal araç

| id | brand | name | cat | emoji | price | depDay | note |
|---|---|---|---|---|---|---|---|
| anka-sehir | Anka | Şehir 1.2 | Binek | 🚗 | 115000000 (1.150.000 ₺) | 0.0009 | Ekonomik şehir aracı; düşük kira, çok talep. |
| toros-hb | Toros | Hatchback 1.4 | Binek | 🚗 | 135000000 (1.350.000 ₺) | 0.0009 | Kiralık araç firmalarının gözdesi. |
| anka-sedan | Anka | Sedan 1.6 | Binek | 🚙 | 165000000 (1.650.000 ₺) | 0.0008 | Geniş bagajlı aile sedanı. |
| efe-minivan | Efe | Minivan 7+1 | Aile | 🚐 | 230000000 (2.300.000 ₺) | 0.0008 | Kalabalık aileler ve turlar için. |
| goktürk-ev | Göktürk | Elektrikli E5 | Elektrikli | 🔋 | 260000000 (2.600.000 ₺) | 0.0011 | Bakımı ucuz; değer kaybı hızlı. |
| kartal-suv | Kartal | SUV 4x4 | SUV | 🚙 | 290000000 (2.900.000 ₺) | 0.0007 | Arazi ve kış koşulları için. |
| kartal-hibrit | Kartal | SUV Hibrit | SUV | 🚙 | 340000000 (3.400.000 ₺) | 0.0007 | Az yakan premium SUV. |
| toros-panelvan | Toros | Panelvan | Ticari | 🚐 | 190000000 (1.900.000 ₺) | 0.0008 | Kargo ve esnaf için. |
| toros-pikap | Toros | Pikap 4x4 | Ticari | 🛻 | 240000000 (2.400.000 ₺) | 0.0007 | Şantiye ve tarlada iş görür. |
| kartal-kamyonet | Kartal | Kamyonet 3,5 t | Ticari | 🚚 | 280000000 (2.800.000 ₺) | 0.0008 | Nakliye işleri için. |
| anka-minibus | Anka | Minibüs 16+1 | Servis | 🚌 | 360000000 (3.600.000 ₺) | 0.0008 | Personel ve okul servisi. |
| bogazici-limuzin | Boğaziçi Motor | Limuzin | Lüks | 🚘 | 620000000 (6.200.000 ₺) | 0.0006 | VIP transfer ve düğün araçları. |
| yildirim-spor | Yıldırım | GT Spor | Lüks | 🏎 | 750000000 (7.500.000 ₺) | 0.0006 | Yüksek kira, yüksek kaza riski. |
| lale-klasik | Lale | Klasik 1973 | Klasik | 🚗 | 180000000 (1.800.000 ₺) | -0.0002 | Koleksiyonluk; zamanla değer kazanır. |
| efe-motor | Efe | Motosiklet 250 | Motosiklet | 🏍 | 28000000 (280.000 ₺) | 0.001 | Kurye işleri için ucuz başlangıç. |
| yildirim-motor | Yıldırım | Süper Motor 1000 | Motosiklet | 🏍 | 95000000 (950.000 ₺) | 0.0009 | Tutkunlarına kiralanır. |
| demirkol-ekskavator | Demirkol | Ekskavatör 22 t | İş makinesi | 🚜 | 900000000 (9.000.000 ₺) | 0.0005 | Hafriyat işlerine kiralanır. |
| demirkol-mikser | Demirkol | Beton mikseri | İş makinesi | 🚛 | 650000000 (6.500.000 ₺) | 0.0005 | Hazır beton taşımacılığı. |
| demirkol-vinc | Demirkol | Mobil vinç 50 t | İş makinesi | 🏗 | 1400000000 (14.000.000 ₺) | 0.0004 | Yüksek kira; pahalı bakım. |
| toros-traktor | Toros | Traktör 110 hp | Tarım | 🚜 | 210000000 (2.100.000 ₺) | 0.0005 | Çiftçilere sezonluk kiralanır. |

### ORCHARDS — Bahçe türleri (14)

| id | sku | name | emoji | unit | perDa | kgPer | first | mature | carePer | protectedTree |
|---|---|---|---|---|---|---|---|---|---|---|
| elma | elma | Elma bahçesi | 🍎 | ağaç | 40 | 40 | 2 | 4 | 12000 | false |
| visne | visne | Vişne bahçesi | 🍒 | ağaç | 50 | 22 | 2 | 3 | 8000 | false |
| kiraz | kiraz | Kiraz bahçesi | 🍒 | ağaç | 30 | 28 | 3 | 5 | 11000 | false |
| kayisi | kayisi | Kayısı bahçesi | 🍑 | ağaç | 20 | 50 | 2 | 4 | 12000 | false |
| antep-fistigi | antep-fistigi | Antep fıstığı bahçesi | 🌰 | ağaç | 15 | 9 | 4 | 7 | 15000 | false |
| gul-cicegi | gul-cicegi | Yağ gülü bahçesi | 🌹 | ocak | 300 | 1.4 | 1 | 2 | 800 | false |
| findik | findik | Fındıklık | 🌰 | ocak | 40 | 3.5 | 2 | 4 | 6000 | false |
| cay-yaprak | cay-yaprak | Çaylık | 🍃 | ocak | 1000 | 1.2 | 2 | 3 | 400 | false |
| zeytin | zeytin | Zeytinlik | 🫒 | ağaç | 25 | 22 | 3 | 6 | 7000 | true |
| uzum | uzum | Üzüm bağı | 🍇 | omca | 250 | 4 | 2 | 3 | 1200 | false |
| incir | incir | İncir bahçesi | 🟣 | ağaç | 25 | 30 | 2 | 4 | 9000 | false |
| nar | nar | Nar bahçesi | 🔴 | ağaç | 50 | 25 | 2 | 3 | 7000 | false |
| ceviz | ceviz | Ceviz bahçesi | 🌰 | ağaç | 12 | 25 | 4 | 7 | 16000 | false |
| narenciye | narenciye | Narenciye bahçesi | 🍊 | ağaç | 40 | 55 | 2 | 4 | 11000 | false |

### FIELD_CROPS — Tarla ürünleri (12)

| id | sku | name | emoji | tDry | tWet | costPerDa |
|---|---|---|---|---|---|---|
| bugday | bugday | Buğday | 🌾 | 0.35 | 0.6 | 160000 |
| arpa | arpa | Arpa | 🌾 | 0.33 | 0.55 | 140000 |
| misir | misir | Mısır | 🌽 | 0.5 | 1.1 | 300000 |
| aycicegi | aycicegi | Ayçiçeği | 🌻 | 0.2 | 0.32 | 150000 |
| pamuk | pamuk | Pamuk | ☁️ | 0.22 | 0.5 | 450000 |
| pancar | pancar | Şeker pancarı | 🟤 | 2.5 | 6.5 | 400000 |
| patates | patates | Patates | 🥔 | 2 | 4 | 600000 |
| nohut | nohut | Nohut | 🫘 | 0.12 | 0.2 | 140000 |
| mercimek | mercimek | Mercimek | 🫘 | 0.1 | 0.16 | 120000 |
| pirinc | pirinc | Çeltik | 🍚 | 0 | 0.75 | 500000 |
| domates | domates | Domates | 🍅 | 0 | 6 | 4500000 |
| tutun | tutun | Tütün | 🍂 | 0.1 | 0.15 | 600000 |

### DIVISIONS — Lig kümeleri

| id | name | minNetWorth | prizes |
|---|---|---|---|
| bronz | Bronz Lig | 0 | `[300000000,200000000,100000000]` |
| gumus | Gümüş Lig | 6000000000 | `[800000000,500000000,300000000]` |
| altin | Altın Lig | 25000000000 | `[2500000000,1500000000,800000000]` |
| elmas | Elmas Lig | 100000000000 | `[8000000000,5000000000,2500000000]` |

### MISSION_POOL — Günlük görev havuzu

| id | title | sources | target | reward |
|---|---|---|---|---|
| sat-daire | Daire sat | `["sale"]` | 2 | 25000000 (250.000 ₺) |
| sat-daire-5 | Günde 5 daire sat | `["sale"]` | 5 | 70000000 (700.000 ₺) |
| arsa-al | Arsa satın al | `["parcel-buy","market-buy"]` | 1 | 20000000 (200.000 ₺) |
| ruhsat | Ruhsat başvurusu yap | `["permit"]` | 1 | 15000000 (150.000 ₺) |
| hakedis | 5 iş kalemi tamamla (hakediş öde) | `["hakedis"]` | 5 | 20000000 (200.000 ₺) |
| urun-sat | Dünya pazarında ürün sat | `["goods-sale"]` | 3 | 20000000 (200.000 ₺) |
| girdi-al | Pazardan girdi al | `["goods-buy","goods-autobuy"]` | 2 | 10000000 (100.000 ₺) |
| tesis-kur | Yeni tesis kur | `["facility-build"]` | 1 | 30000000 (300.000 ₺) |
| tesis-yukselt | Bir tesisi yükselt | `["facility-upgrade"]` | 1 | 25000000 (250.000 ₺) |
| arge | Ar-Ge yap | `["research"]` | 1 | 30000000 (300.000 ₺) |
| ihale-teklif | Bir kamu ihalesine teklif ver | `["bond"]` | 1 | 20000000 (200.000 ₺) |
| kira | Kira geliri tahsil et | `["rent"]` | 3 | 15000000 (150.000 ₺) |
| eleman | Ekibine eleman al | `["salary"]` | 3 | 10000000 (100.000 ₺) |

### ACHIEVEMENTS — Başarımlar (20)

| id | title | desc | metric | target | reward | icon |
|---|---|---|---|---|---|---|
| ilk-arsa | İlk tapu | İlk arsanı satın al | parcels | 1 | 10000000 (100.000 ₺) | 📜 |
| ilk-satis | İlk anahtar teslimi | İlk daireni sat | unitsSold | 1 | 20000000 (200.000 ₺) | 🔑 |
| satis-25 | Satış ustası | 25 daire sat | unitsSold | 25 | 150000000 (1.500.000 ₺) | 🏅 |
| satis-100 | Konut kralı | 100 daire sat | unitsSold | 100 | 600000000 (6.000.000 ₺) | 👑 |
| teslim-1 | İlk bina | Bir projeyi tamamla | delivered | 1 | 30000000 (300.000 ₺) | 🏢 |
| teslim-10 | Şehir kurucusu | 10 iş teslim et | delivered | 10 | 400000000 (4.000.000 ₺) | 🏙 |
| tesis-1 | Sanayici | İlk tesisini kur | facilities | 1 | 20000000 (200.000 ₺) | 🏭 |
| tesis-10 | Holding | 10 tesis işlet | facilities | 10 | 300000000 (3.000.000 ₺) | ⚙ |
| sektor-5 | Çok sektörlü | 5 farklı sektörde tesis | sectors | 5 | 150000000 (1.500.000 ₺) | 🧩 |
| ulke-2 | Sınır ötesi | İkinci ülkede şube aç | branches | 2 | 100000000 (1.000.000 ₺) | ✈ |
| ulke-5 | Bölgesel güç | 5 ülkede şube | branches | 5 | 500000000 (5.000.000 ₺) | 🌍 |
| ulke-15 | Küresel imparatorluk | 15 ülkede şube | branches | 15 | 2000000000 (20.000.000 ₺) | 🌐 |
| ihale-1 | Devletle iş | İlk ihaleni kazan | tendersWon | 1 | 50000000 (500.000 ₺) | ⚖ |
| ihale-10 | Müteahhit-i azam | 10 ihale kazan | tendersWon | 10 | 500000000 (5.000.000 ₺) | 🏛 |
| ekip-5 | Takım lideri | 5 çalışana ulaş | employees | 5 | 50000000 (500.000 ₺) | 👥 |
| arge-5 | Yenilikçi | 5 Ar-Ge seviyesi topla | research | 5 | 150000000 (1.500.000 ₺) | 🔬 |
| servet-100 | Yüz milyonluk | Net varlık 100 Mn ₺ | netWorthMn | 100 | 200000000 (2.000.000 ₺) | 💰 |
| servet-1000 | Milyarder | Net varlık 1 Mr ₺ | netWorthMn | 1000 | 1000000000 (10.000.000 ₺) | 💎 |
| itibar-80 | Güvenilir marka | İtibar 80 | reputation | 80 | 200000000 (2.000.000 ₺) | ⭐ |
| arkadas-3 | Sosyal | 3 arkadaş edin | friends | 3 | 15000000 (150.000 ₺) | 🤝 |

### COUNTRIES — Ülkeler (30)

| code | name | flag | region | currency | fx | priceIndex | buildIndex | taxRate | loanRateAnnual | tier | openRequirement | city |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TR | Türkiye | 🇹🇷 | Avrupa-Asya | TRY | 1 | 1 | 1 | 0.2 | 0.36 | 0 | `{"deliveredProjects":0,"reputation":0,"fee":0}` | İstanbul |
| AZ | Azerbaycan | 🇦🇿 | Kafkasya | AZN | 20.6 | 0.8 | 0.85 | 0.2 | 0.18 | 1 | `{"deliveredProjects":1,"reputation":50,"fee":500000000}` | Bakü |
| GE | Gürcistan | 🇬🇪 | Kafkasya | GEL | 13 | 0.75 | 0.8 | 0.15 | 0.14 | 1 | `{"deliveredProjects":1,"reputation":50,"fee":500000000}` | Tiflis |
| BG | Bulgaristan | 🇧🇬 | Avrupa | BGN | 19.4 | 0.9 | 0.95 | 0.1 | 0.07 | 1 | `{"deliveredProjects":1,"reputation":50,"fee":500000000}` | Sofya |
| RO | Romanya | 🇷🇴 | Avrupa | RON | 7.6 | 1.1 | 1.05 | 0.16 | 0.07 | 1 | `{"deliveredProjects":1,"reputation":50,"fee":500000000}` | Bükreş |
| GR | Yunanistan | 🇬🇷 | Avrupa | EUR | 38 | 1.4 | 1.2 | 0.22 | 0.05 | 1 | `{"deliveredProjects":1,"reputation":50,"fee":500000000}` | Atina |
| KZ | Kazakistan | 🇰🇿 | Orta Asya | KZT | 0.07 | 0.85 | 0.85 | 0.2 | 0.16 | 1 | `{"deliveredProjects":1,"reputation":50,"fee":500000000}` | Almatı |
| UZ | Özbekistan | 🇺🇿 | Orta Asya | UZS | 0.0028 | 0.7 | 0.75 | 0.15 | 0.2 | 1 | `{"deliveredProjects":1,"reputation":50,"fee":500000000}` | Taşkent |
| EG | Mısır | 🇪🇬 | Afrika | EGP | 0.7 | 0.65 | 0.7 | 0.22 | 0.26 | 1 | `{"deliveredProjects":1,"reputation":50,"fee":500000000}` | Kahire |
| MA | Fas | 🇲🇦 | Afrika | MAD | 3.5 | 0.75 | 0.75 | 0.2 | 0.06 | 1 | `{"deliveredProjects":1,"reputation":50,"fee":500000000}` | Kazablanka |
| DE | Almanya | 🇩🇪 | Avrupa | EUR | 38 | 3.1 | 2.6 | 0.3 | 0.055 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Berlin |
| NL | Hollanda | 🇳🇱 | Avrupa | EUR | 38 | 3.6 | 2.8 | 0.25 | 0.05 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Amsterdam |
| AT | Avusturya | 🇦🇹 | Avrupa | EUR | 38 | 3.2 | 2.7 | 0.24 | 0.05 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Viyana |
| PL | Polonya | 🇵🇱 | Avrupa | PLN | 9 | 1.6 | 1.5 | 0.19 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Varşova |
| IT | İtalya | 🇮🇹 | Avrupa | EUR | 38 | 3 | 2.5 | 0.24 | 0.05 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Milano |
| ES | İspanya | 🇪🇸 | Avrupa | EUR | 38 | 2.6 | 2.2 | 0.25 | 0.05 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Madrid |
| FR | Fransa | 🇫🇷 | Avrupa | EUR | 38 | 4.2 | 3 | 0.25 | 0.05 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Paris |
| AE | Birleşik Arap Emirlikleri | 🇦🇪 | Körfez | AED | 9.5 | 3.4 | 2 | 0.09 | 0.06 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Dubai |
| SA | Suudi Arabistan | 🇸🇦 | Körfez | SAR | 9.3 | 2.2 | 1.7 | 0.2 | 0.06 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Riyad |
| QA | Katar | 🇶🇦 | Körfez | QAR | 9.6 | 2.8 | 1.9 | 0.1 | 0.06 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Doha |
| GB | Birleşik Krallık | 🇬🇧 | Avrupa | GBP | 45 | 5.6 | 3.6 | 0.25 | 0.06 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Londra |
| CH | İsviçre | 🇨🇭 | Avrupa | CHF | 40 | 6.4 | 4.2 | 0.2 | 0.03 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Zürih |
| US | ABD | 🇺🇸 | Amerika | USD | 35 | 6 | 3.8 | 0.21 | 0.07 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | New York |
| CA | Kanada | 🇨🇦 | Amerika | CAD | 25 | 4 | 3 | 0.26 | 0.06 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Toronto |
| BR | Brezilya | 🇧🇷 | Amerika | BRL | 6.2 | 1.4 | 1.3 | 0.34 | 0.12 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | São Paulo |
| MX | Meksika | 🇲🇽 | Amerika | MXN | 1.9 | 1.3 | 1.2 | 0.3 | 0.11 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Meksiko |
| CN | Çin | 🇨🇳 | Asya | CNY | 4.8 | 3.2 | 1.6 | 0.25 | 0.04 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Şanghay |
| JP | Japonya | 🇯🇵 | Asya | JPY | 0.23 | 3.8 | 3 | 0.3 | 0.02 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Tokyo |
| KR | Güney Kore | 🇰🇷 | Asya | KRW | 0.025 | 3.6 | 2.6 | 0.24 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Seul |
| AU | Avustralya | 🇦🇺 | Okyanusya | AUD | 23 | 4.4 | 3.4 | 0.3 | 0.06 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Sidney |
| VI | ABD Virjin Adaları | 🇻🇮 | Amerika | USD | 35 | 3.5 | 2.4 | 0.30000000000000004 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Christiansted |
| AF | Afganistan | 🇦🇫 | Asya | USD | 35 | 0.4 | 0.6 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Kâbil |
| AS | Amerikan Samoası | 🇦🇸 | Okyanusya | USD | 35 | 1.4 | 1.2 | 0.25 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Pago Pago |
| AD | Andorra | 🇦🇩 | Avrupa | USD | 35 | 4 | 2.6 | 0.30000000000000004 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Andorra la Vella |
| AO | Angola | 🇦🇴 | Afrika | USD | 35 | 0.6 | 0.7 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Luanda |
| AI | Anguilla | 🇦🇮 | Amerika | USD | 35 | 1.4 | 1.2 | 0.15 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Anguilla |
| AG | Antigua ve Barbuda | 🇦🇬 | Amerika | USD | 35 | 1.9 | 1.5 | 0.25 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | St. John's |
| AR | Arjantin | 🇦🇷 | Amerika | USD | 35 | 1.3 | 1.1 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Buenos Aires |
| AL | Arnavutluk | 🇦🇱 | Avrupa | USD | 35 | 0.9 | 0.9 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Tiran |
| AW | Aruba | 🇦🇼 | Amerika | USD | 35 | 2.9 | 2 | 0.25 | 0.08 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Oranjestad |
| BS | Bahamalar | 🇧🇸 | Amerika | USD | 35 | 3.4 | 2.3 | 0.2 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Nassau |
| BH | Bahreyn | 🇧🇭 | Asya | USD | 35 | 2.4 | 1.8 | 0.25 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Manama |
| BD | Bangladeş | 🇧🇩 | Asya | USD | 35 | 0.6 | 0.7 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Dakka |
| BB | Barbados | 🇧🇧 | Amerika | USD | 35 | 2 | 1.5 | 0.15 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Bridgetown |
| EH | Batı Sahra | 🇪🇭 | Afrika | USD | 35 | 0.5 | 0.7 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Bir Lehlu |
| BZ | Belize | 🇧🇿 | Amerika | USD | 35 | 0.8 | 0.8 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Belmopán |
| BE | Belçika | 🇧🇪 | Avrupa | USD | 35 | 4.4 | 2.9 | 0.30000000000000004 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Brüksel |
| BJ | Benin | 🇧🇯 | Afrika | USD | 35 | 0.5 | 0.7 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Porto-Novo |
| BM | Bermuda | 🇧🇲 | Amerika | USD | 35 | 6.5 | 4.2 | 0.30000000000000004 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Hamilton |
| BY | Beyaz Rusya | 🇧🇾 | Avrupa | USD | 35 | 1 | 0.9 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Minsk |
| BT | Bhutan | 🇧🇹 | Asya | USD | 35 | 0.7 | 0.8 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Thimphu |
| BO | Bolivya | 🇧🇴 | Amerika | USD | 35 | 0.7 | 0.8 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Sucre |
| BA | Bosna-Hersek | 🇧🇦 | Avrupa | USD | 35 | 0.9 | 0.9 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Saraybosna |
| BW | Botsvana | 🇧🇼 | Afrika | USD | 35 | 1.1 | 1 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Gaborone |
| IO | Britanya Hint Okyanusu Toprakları | 🇮🇴 | Okyanusya | USD | 35 | 3.9 | 2.6 | 0.25 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Britanya Hint Okyanusu Toprakları |
| VG | Britanya Virjin Adaları | 🇻🇬 | Amerika | USD | 35 | 1.8 | 1.4 | 0.2 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Britanya Virjin Adaları |
| BN | Brunei | 🇧🇳 | Asya | USD | 35 | 3.1 | 2.2 | 0.15 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Bandar Seri Begavan |
| BF | Burkina Faso | 🇧🇫 | Afrika | USD | 35 | 0.5 | 0.6 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Ouagadougou |
| BI | Burundi | 🇧🇮 | Afrika | USD | 35 | 0.4 | 0.6 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Bujumbura |
| KY | Cayman Adaları | 🇰🇾 | Amerika | USD | 35 | 6.5 | 4.2 | 0.25 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | George Town |
| GI | Cebelitarık | 🇬🇮 | Avrupa | USD | 35 | 5.7 | 3.6 | 0.25 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Cebelitarık |
| DZ | Cezayir | 🇩🇿 | Afrika | USD | 35 | 0.7 | 0.8 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Cezayir |
| DJ | Cibuti | 🇩🇯 | Afrika | USD | 35 | 0.7 | 0.8 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Cibuti |
| CK | Cook Adaları | 🇨🇰 | Okyanusya | USD | 35 | 1.6 | 1.3 | 0.15 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Avarua |
| CW | Curaçao | 🇨🇼 | Amerika | USD | 35 | 2.1 | 1.6 | 0.15 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Willemstad |
| DK | Danimarka | 🇩🇰 | Avrupa | USD | 35 | 5.6 | 3.6 | 0.30000000000000004 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Kopenhag |
| CD | Demokratik Kongo Cumhuriyeti | 🇨🇩 | Afrika | USD | 35 | 0.5 | 0.6 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Kinşasa |
| DO | Dominik Cumhuriyeti | 🇩🇴 | Amerika | USD | 35 | 1.1 | 1 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Santo Domingo |
| DM | Dominika | 🇩🇲 | Amerika | USD | 35 | 1.1 | 1 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Roseau |
| TL | Doğu Timor | 🇹🇱 | Asya | USD | 35 | 0.5 | 0.7 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Dili |
| EC | Ekvador | 🇪🇨 | Amerika | USD | 35 | 0.9 | 0.9 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Quito |
| GQ | Ekvator Ginesi | 🇬🇶 | Afrika | USD | 35 | 1.1 | 1 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Malabo |
| SV | El Salvador | 🇸🇻 | Amerika | USD | 35 | 0.8 | 0.8 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | San Salvador |
| ID | Endonezya | 🇮🇩 | Asya | USD | 35 | 0.8 | 0.8 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Cakarta |
| ER | Eritre | 🇪🇷 | Afrika | USD | 35 | 0.4 | 0.6 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Asmara |
| AM | Ermenistan | 🇦🇲 | Asya | USD | 35 | 0.8 | 0.8 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Erivan |
| EE | Estonya | 🇪🇪 | Avrupa | USD | 35 | 2.5 | 1.8 | 0.15 | 0.08 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Tallinn |
| SZ | Esvatini | 🇸🇿 | Afrika | USD | 35 | 0.7 | 0.8 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Lobamba |
| ET | Etiyopya | 🇪🇹 | Afrika | USD | 35 | 0.5 | 0.6 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Addis Ababa |
| FK | Falkland Adaları | 🇫🇰 | Amerika | USD | 35 | 6.5 | 4.2 | 0.2 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Stanley |
| FO | Faroe Adaları | 🇫🇴 | Avrupa | USD | 35 | 6 | 3.8 | 0.2 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Tórshavn |
| FJ | Fiji | 🇫🇯 | Okyanusya | USD | 35 | 0.9 | 0.9 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Suva |
| CI | Fildişi Sahili | 🇨🇮 | Afrika | USD | 35 | 0.6 | 0.7 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Yamoussoukro |
| PH | Filipinler | 🇵🇭 | Asya | USD | 35 | 0.7 | 0.8 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Baguio |
| PS | Filistin | 🇵🇸 | Asya | USD | 35 | 0.7 | 0.8 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Gazze |
| FI | Finlandiya | 🇫🇮 | Avrupa | USD | 35 | 4.6 | 3 | 0.30000000000000004 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Helsinki |
| TF | Fransız Güney ve Antarktika Toprakları | 🇹🇫 | Okyanusya | USD | 35 | 6.5 | 4.2 | 0.25 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Fransız Güney ve Antarktika Toprakları |
| PF | Fransız Polinezyası | 🇵🇫 | Okyanusya | USD | 35 | 2.1 | 1.6 | 0.25 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Papeete |
| GA | Gabon | 🇬🇦 | Afrika | USD | 35 | 1.1 | 1 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Libreville |
| GM | Gambiya | 🇬🇲 | Afrika | USD | 35 | 0.5 | 0.6 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Banjul |
| GH | Gana | 🇬🇭 | Afrika | USD | 35 | 0.6 | 0.7 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Akra |
| GN | Gine | 🇬🇳 | Afrika | USD | 35 | 0.5 | 0.6 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Konakri |
| GW | Gine-Bissau | 🇬🇼 | Afrika | USD | 35 | 0.5 | 0.6 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Bissau |
| GD | Grenada | 🇬🇩 | Amerika | USD | 35 | 1.3 | 1.1 | 0.2 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Saint George's |
| GL | Grönland | 🇬🇱 | Amerika | USD | 35 | 5.1 | 3.3 | 0.2 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Nuuk |
| GU | Guam | 🇬🇺 | Okyanusya | USD | 35 | 3.5 | 2.4 | 0.25 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Hagåtña |
| GT | Guatemala | 🇬🇹 | Amerika | USD | 35 | 0.8 | 0.8 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Guatemala |
| GG | Guernsey | 🇬🇬 | Avrupa | USD | 35 | 5.2 | 3.4 | 0.15 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Guernsey |
| GY | Guyana | 🇬🇾 | Amerika | USD | 35 | 1 | 0.9 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Georgetown |
| ZA | Güney Afrika Cumhuriyeti | 🇿🇦 | Afrika | USD | 35 | 0.9 | 0.9 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Bloemfontein |
| GS | Güney Georgia ve Güney Sandwich Adaları | 🇬🇸 | Okyanusya | USD | 35 | 0.4 | 0.6 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Grytviken |
| SS | Güney Sudan | 🇸🇸 | Afrika | USD | 35 | 0.5 | 0.7 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Cuba |
| HT | Haiti | 🇭🇹 | Amerika | USD | 35 | 0.5 | 0.7 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Port-au-Prince |
| HM | Heard Adası ve McDonald Adaları | 🇭🇲 | Okyanusya | USD | 35 | 0.4 | 0.6 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Heard Adası ve McDonald Adaları |
| IN | Hindistan | 🇮🇳 | Asya | USD | 35 | 0.6 | 0.7 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Yeni Delhi |
| HN | Honduras | 🇭🇳 | Amerika | USD | 35 | 0.6 | 0.7 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Tegucigalpa |
| HK | Hong Kong | 🇭🇰 | Asya | USD | 35 | 4.6 | 3 | 0.30000000000000004 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Hong Kong |
| HR | Hırvatistan | 🇭🇷 | Avrupa | USD | 35 | 1.7 | 1.3 | 0.25 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Zagreb |
| IQ | Irak | 🇮🇶 | Asya | USD | 35 | 0.9 | 0.9 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Bağdat |
| JM | Jamaika | 🇯🇲 | Amerika | USD | 35 | 0.9 | 0.9 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Kingston |
| JE | Jersey | 🇯🇪 | Avrupa | USD | 35 | 4.5 | 3 | 0.30000000000000004 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Jersey |
| KH | Kamboçya | 🇰🇭 | Asya | USD | 35 | 0.5 | 0.7 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Phnom Penh |
| CM | Kamerun | 🇨🇲 | Afrika | USD | 35 | 0.5 | 0.7 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Yaoundé |
| ME | Karadağ | 🇲🇪 | Avrupa | USD | 35 | 1.2 | 1 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Podgorica |
| KE | Kenya | 🇰🇪 | Afrika | USD | 35 | 0.6 | 0.7 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Nairobi |
| KI | Kiribati | 🇰🇮 | Okyanusya | USD | 35 | 0.5 | 0.7 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Güney Tarava |
| CO | Kolombiya | 🇨🇴 | Amerika | USD | 35 | 1 | 0.9 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Bogotá |
| KM | Komorlar | 🇰🇲 | Afrika | USD | 35 | 0.5 | 0.7 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Moroni |
| CG | Kongo Cumhuriyeti | 🇨🇬 | Afrika | USD | 35 | 0.6 | 0.7 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Brazzaville |
| XK | Kosova | 🇽🇰 | Avrupa | USD | 35 | 0.8 | 0.8 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Kosova |
| CR | Kosta Rika | 🇨🇷 | Amerika | USD | 35 | 1.5 | 1.2 | 0.30000000000000004 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | San José |
| KW | Kuveyt | 🇰🇼 | Asya | USD | 35 | 3.2 | 2.2 | 0.15 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Kuveyt |
| KP | Kuzey Kore | 🇰🇵 | Asya | USD | 35 | 0.5 | 0.7 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Pyongyang |
| MK | Kuzey Makedonya | 🇲🇰 | Avrupa | USD | 35 | 0.9 | 0.9 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Üsküp |
| MP | Kuzey Mariana Adaları | 🇲🇵 | Okyanusya | USD | 35 | 2.4 | 1.8 | 0.30000000000000004 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Capitol Hill |
| CU | Küba | 🇨🇺 | Amerika | USD | 35 | 1.2 | 1 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Havana |
| CY | Kıbrıs Cumhuriyeti | 🇨🇾 | Asya | USD | 35 | 2.2 | 1.6 | 0.25 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Lefkoşa |
| KG | Kırgızistan | 🇰🇬 | Asya | USD | 35 | 0.5 | 0.7 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Bişkek |
| LA | Laos | 🇱🇦 | Asya | USD | 35 | 0.6 | 0.7 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Vientiane |
| LS | Lesotho | 🇱🇸 | Afrika | USD | 35 | 0.5 | 0.7 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Maseru |
| LV | Letonya | 🇱🇻 | Avrupa | USD | 35 | 2 | 1.5 | 0.25 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Riga |
| LR | Liberya | 🇱🇷 | Afrika | USD | 35 | 0.5 | 0.6 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Monrovia |
| LY | Libya | 🇱🇾 | Afrika | USD | 35 | 1.1 | 1 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Trablus |
| LI | Lihtenştayn | 🇱🇮 | Avrupa | USD | 35 | 6.5 | 4.2 | 0.2 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Vaduz |
| LT | Litvanya | 🇱🇹 | Avrupa | USD | 35 | 2.1 | 1.6 | 0.15 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Vilnius |
| LB | Lübnan | 🇱🇧 | Asya | USD | 35 | 1.1 | 1 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Beyrut |
| LU | Lüksemburg | 🇱🇺 | Avrupa | USD | 35 | 6.5 | 4.2 | 0.2 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Lüksemburg |
| HU | Macaristan | 🇭🇺 | Avrupa | USD | 35 | 1.9 | 1.4 | 0.2 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Budapeşte |
| MG | Madagaskar | 🇲🇬 | Afrika | USD | 35 | 0.4 | 0.6 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Antananarivo |
| MO | Makao | 🇲🇴 | Asya | USD | 35 | 6.5 | 4.2 | 0.25 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Makao |
| MW | Malavi | 🇲🇼 | Afrika | USD | 35 | 0.4 | 0.6 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Lilongwe |
| MV | Maldivler | 🇲🇻 | Okyanusya | USD | 35 | 1.3 | 1.1 | 0.2 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Malé |
| MY | Malezya | 🇲🇾 | Asya | USD | 35 | 1.4 | 1.2 | 0.15 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Putrajaya |
| ML | Mali | 🇲🇱 | Afrika | USD | 35 | 0.5 | 0.6 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Bamako |
| MT | Malta | 🇲🇹 | Avrupa | USD | 35 | 3 | 2.1 | 0.30000000000000004 | 0.08 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Valletta |
| IM | Man Adası | 🇮🇲 | Avrupa | USD | 35 | 6.5 | 4.2 | 0.15 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Douglas |
| MH | Marshall Adaları | 🇲🇭 | Okyanusya | USD | 35 | 0.7 | 0.8 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Majuro |
| MU | Mauritius | 🇲🇺 | Okyanusya | USD | 35 | 1.4 | 1.2 | 0.15 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Port Louis |
| FM | Mikronezya | 🇫🇲 | Okyanusya | USD | 35 | 0.7 | 0.8 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Palikir |
| MD | Moldova | 🇲🇩 | Avrupa | USD | 35 | 0.8 | 0.8 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Kişinev |
| MC | Monako | 🇲🇨 | Avrupa | USD | 35 | 6.5 | 4.2 | 0.25 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Monako |
| MS | Montserrat | 🇲🇸 | Amerika | USD | 35 | 1.2 | 1.1 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Montserrat |
| MR | Moritanya | 🇲🇷 | Afrika | USD | 35 | 0.5 | 0.7 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Nuakşot |
| MZ | Mozambik | 🇲🇿 | Afrika | USD | 35 | 0.4 | 0.6 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Maputo |
| MN | Moğolistan | 🇲🇳 | Asya | USD | 35 | 0.8 | 0.8 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Ulan Batur |
| MM | Myanmar | 🇲🇲 | Asya | USD | 35 | 0.5 | 0.7 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Naypyidaw |
| NA | Namibya | 🇳🇦 | Afrika | USD | 35 | 0.8 | 0.8 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Windhoek |
| NR | Nauru | 🇳🇷 | Okyanusya | USD | 35 | 1.2 | 1.1 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Nauru |
| NP | Nepal | 🇳🇵 | Asya | USD | 35 | 0.5 | 0.7 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Katmandu |
| NE | Nijer | 🇳🇪 | Afrika | USD | 35 | 0.4 | 0.6 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Niamey |
| NG | Nijerya | 🇳🇬 | Afrika | USD | 35 | 0.6 | 0.7 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Abuja |
| NI | Nikaragua | 🇳🇮 | Amerika | USD | 35 | 0.6 | 0.7 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Managua |
| NU | Niue | 🇳🇺 | Okyanusya | USD | 35 | 0.9 | 0.9 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Niue |
| NF | Norfolk Adası | 🇳🇫 | Okyanusya | USD | 35 | 1.7 | 1.3 | 0.15 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Norfolk Adası |
| NO | Norveç | 🇳🇴 | Avrupa | USD | 35 | 6.5 | 4.2 | 0.2 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Oslo |
| CF | Orta Afrika Cumhuriyeti | 🇨🇫 | Afrika | USD | 35 | 0.4 | 0.6 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Bangui |
| PK | Pakistan | 🇵🇰 | Asya | USD | 35 | 0.5 | 0.7 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | İslamabad |
| PW | Palau | 🇵🇼 | Okyanusya | USD | 35 | 1.7 | 1.3 | 0.30000000000000004 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Melekeok |
| PA | Panama | 🇵🇦 | Amerika | USD | 35 | 1.8 | 1.4 | 0.2 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Panama |
| PG | Papua Yeni Gine | 🇵🇬 | Okyanusya | USD | 35 | 0.6 | 0.7 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Port Moresby |
| PY | Paraguay | 🇵🇾 | Amerika | USD | 35 | 0.9 | 0.9 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Asunción |
| PE | Peru | 🇵🇪 | Amerika | USD | 35 | 1 | 0.9 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Lima |
| PN | Pitcairn Adaları | 🇵🇳 | Okyanusya | USD | 35 | 0.4 | 0.6 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Pitcairn Adaları |
| PT | Portekiz | 🇵🇹 | Avrupa | USD | 35 | 2.4 | 1.8 | 0.15 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Lizbon |
| PR | Porto Riko | 🇵🇷 | Amerika | USD | 35 | 3.3 | 2.2 | 0.25 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | San Juan |
| RW | Ruanda | 🇷🇼 | Afrika | USD | 35 | 0.5 | 0.6 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Kigali |
| RU | Rusya | 🇷🇺 | Avrupa | USD | 35 | 1.4 | 1.2 | 0.30000000000000004 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Moskova |
| BL | Saint Barthélemy | 🇧🇱 | Amerika | USD | 35 | 2.6 | 1.9 | 0.25 | 0.08 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Saint Barthélemy |
| SH | Saint Helena | 🇸🇭 | Okyanusya | USD | 35 | 1 | 0.9 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Saint Helena |
| KN | Saint Kitts ve Nevis | 🇰🇳 | Amerika | USD | 35 | 2.1 | 1.6 | 0.30000000000000004 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Basseterre |
| LC | Saint Lucia | 🇱🇨 | Amerika | USD | 35 | 1.4 | 1.2 | 0.30000000000000004 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Castries |
| MF | Saint Martin | 🇲🇫 | Amerika | USD | 35 | 1.7 | 1.3 | 0.2 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Saint Martin |
| PM | Saint Pierre ve Miquelon | 🇵🇲 | Amerika | USD | 35 | 3.5 | 2.4 | 0.2 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Saint Pierre ve Miquelon |
| VC | Saint Vincent ve Grenadinler | 🇻🇨 | Amerika | USD | 35 | 1 | 1 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Kingstown |
| WS | Samoa | 🇼🇸 | Okyanusya | USD | 35 | 0.8 | 0.8 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Apia |
| SM | San Marino | 🇸🇲 | Avrupa | USD | 35 | 4.7 | 3 | 0.25 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | San Marino |
| SN | Senegal | 🇸🇳 | Afrika | USD | 35 | 0.5 | 0.7 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Dakar |
| SC | Seyşeller | 🇸🇨 | Okyanusya | USD | 35 | 1.9 | 1.5 | 0.15 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Victoria |
| SL | Sierra Leone | 🇸🇱 | Afrika | USD | 35 | 0.4 | 0.6 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Freetown |
| SG | Singapur | 🇸🇬 | Asya | USD | 35 | 6.1 | 3.9 | 0.15 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Singapur |
| SX | Sint Maarten | 🇸🇽 | Amerika | USD | 35 | 2.9 | 2.1 | 0.2 | 0.08 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Sint Maarten |
| SK | Slovakya | 🇸🇰 | Avrupa | USD | 35 | 2.1 | 1.6 | 0.15 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Bratislava |
| SI | Slovenya | 🇸🇮 | Avrupa | USD | 35 | 2.7 | 1.9 | 0.25 | 0.08 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Ljubljana |
| SB | Solomon Adaları | 🇸🇧 | Okyanusya | USD | 35 | 0.6 | 0.7 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Honiara |
| SO | Somali | 🇸🇴 | Afrika | USD | 35 | 0.4 | 0.6 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Mogadişu |
| LK | Sri Lanka | 🇱🇰 | Asya | USD | 35 | 0.7 | 0.8 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Sri Jayawardenapura-Kotte |
| SD | Sudan | 🇸🇩 | Afrika | USD | 35 | 0.5 | 0.6 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Hartum |
| SR | Surinam | 🇸🇷 | Amerika | USD | 35 | 1 | 0.9 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Paramaribo |
| SY | Suriye | 🇸🇾 | Asya | USD | 35 | 0.9 | 0.9 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Şam |
| ST | São Tomé ve Príncipe | 🇸🇹 | Afrika | USD | 35 | 0.6 | 0.7 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | São Tomé |
| RS | Sırbistan | 🇷🇸 | Avrupa | USD | 35 | 1 | 1 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Belgrad |
| TJ | Tacikistan | 🇹🇯 | Asya | USD | 35 | 0.5 | 0.6 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Duşanbe |
| TZ | Tanzanya | 🇹🇿 | Afrika | USD | 35 | 0.5 | 0.7 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Dodoma |
| TH | Tayland | 🇹🇭 | Asya | USD | 35 | 1.1 | 1 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Bangkok |
| TG | Togo | 🇹🇬 | Afrika | USD | 35 | 0.5 | 0.6 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Lomé |
| TO | Tonga | 🇹🇴 | Okyanusya | USD | 35 | 0.8 | 0.8 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Nuku'alofa |
| TT | Trinidad ve Tobago | 🇹🇹 | Amerika | USD | 35 | 1.9 | 1.5 | 0.15 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Port of Spain |
| TN | Tunus | 🇹🇳 | Afrika | USD | 35 | 0.7 | 0.8 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Tunus |
| TC | Turks ve Caicos Adaları | 🇹🇨 | Amerika | USD | 35 | 3.1 | 2.2 | 0.30000000000000004 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Cockburn Town |
| TV | Tuvalu | 🇹🇻 | Okyanusya | USD | 35 | 0.8 | 0.8 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Funafuti |
| TM | Türkmenistan | 🇹🇲 | Asya | USD | 35 | 1 | 0.9 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Aşkabat |
| UG | Uganda | 🇺🇬 | Afrika | USD | 35 | 0.5 | 0.6 | 0.25 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Kampala |
| UA | Ukrayna | 🇺🇦 | Avrupa | USD | 35 | 0.7 | 0.8 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Kiev |
| OM | Umman | 🇴🇲 | Asya | USD | 35 | 1.7 | 1.4 | 0.25 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Maskat |
| UM | United States Minor Outlying Islands | 🇺🇲 | Amerika | USD | 35 | 0.4 | 0.6 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | United States Minor Outlying Islands |
| UY | Uruguay | 🇺🇾 | Amerika | USD | 35 | 1.8 | 1.4 | 0.15 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Montevideo |
| VU | Vanuatu | 🇻🇺 | Okyanusya | USD | 35 | 0.7 | 0.8 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Port Vila |
| VA | Vatikan | 🇻🇦 | Avrupa | USD | 35 | 0.4 | 0.6 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Vatikan |
| VE | Venezuela | 🇻🇪 | Amerika | USD | 35 | 1.9 | 1.4 | 0.30000000000000004 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Caracas |
| VN | Vietnam | 🇻🇳 | Asya | USD | 35 | 0.6 | 0.7 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Hanoi |
| WF | Wallis ve Futuna Adaları | 🇼🇫 | Okyanusya | USD | 35 | 0.9 | 0.9 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Wallis ve Futuna Adaları |
| YE | Yemen | 🇾🇪 | Asya | USD | 35 | 0.5 | 0.6 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | San'a |
| NC | Yeni Kaledonya | 🇳🇨 | Okyanusya | USD | 35 | 3.7 | 2.5 | 0.2 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Nouméa |
| NZ | Yeni Zelanda | 🇳🇿 | Okyanusya | USD | 35 | 4.1 | 2.7 | 0.15 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Wellington |
| CV | Yeşil Burun Adaları | 🇨🇻 | Afrika | USD | 35 | 0.7 | 0.8 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Praia |
| ZM | Zambiya | 🇿🇲 | Afrika | USD | 35 | 0.5 | 0.7 | 0.30000000000000004 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Lusaka |
| ZW | Zimbabve | 🇿🇼 | Afrika | USD | 35 | 0.5 | 0.7 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Harare |
| AX | Åland | 🇦🇽 | Avrupa | USD | 35 | 4.9 | 3.2 | 0.30000000000000004 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Mariehamn |
| TD | Çad | 🇹🇩 | Afrika | USD | 35 | 0.5 | 0.6 | 0.15 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | N'Djamena |
| CZ | Çek Cumhuriyeti | 🇨🇿 | Avrupa | USD | 35 | 2.4 | 1.8 | 0.30000000000000004 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Prag |
| TW | Çin Cumhuriyeti | 🇹🇼 | Asya | USD | 35 | 4.6 | 3 | 0.30000000000000004 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Taipei |
| JO | Ürdün | 🇯🇴 | Asya | USD | 35 | 0.8 | 0.8 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Amman |
| IR | İran | 🇮🇷 | Asya | USD | 35 | 0.9 | 0.9 | 0.2 | 0.12 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Tahran |
| IE | İrlanda | 🇮🇪 | Avrupa | USD | 35 | 6.5 | 4.2 | 0.15 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Dublin |
| IL | İsrail | 🇮🇱 | Asya | USD | 35 | 4.2 | 2.8 | 0.30000000000000004 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Kudüs |
| SE | İsveç | 🇸🇪 | Avrupa | USD | 35 | 4.9 | 3.2 | 0.25 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Stockholm |
| IS | İzlanda | 🇮🇸 | Avrupa | USD | 35 | 6.2 | 3.9 | 0.25 | 0.05 | 3 | `{"deliveredProjects":3,"reputation":70,"fee":6000000000}` | Reykjavík |
| CL | Şili | 🇨🇱 | Amerika | USD | 35 | 1.7 | 1.3 | 0.2 | 0.08 | 2 | `{"deliveredProjects":2,"reputation":60,"fee":2500000000}` | Valparaíso |

### CITIES — Şehirler (110)

| id | countryCode | name | currency | seed |
|---|---|---|---|---|
| ist | TR | İstanbul | TRY | istanbul-v1 |
| baku | AZ | Bakü | AZN | baku-v1 |
| tiflis | GE | Tiflis | GEL | tiflis-v1 |
| sofya | BG | Sofya | BGN | sofya-v1 |
| bukres | RO | Bükreş | RON | bukres-v1 |
| atina | GR | Atina | EUR | atina-v1 |
| almati | KZ | Almatı | KZT | almati-v1 |
| taskent | UZ | Taşkent | UZS | taskent-v1 |
| kahire | EG | Kahire | EGP | kahire-v1 |
| kazablan | MA | Kazablanka | MAD | kazablan-v1 |
| ber | DE | Berlin | EUR | berlin-v1 |
| amsterda | NL | Amsterdam | EUR | amsterda-v1 |
| viyana | AT | Viyana | EUR | viyana-v1 |
| varsova | PL | Varşova | PLN | varsova-v1 |
| milano | IT | Milano | EUR | milano-v1 |
| madrid | ES | Madrid | EUR | madrid-v1 |
| paris | FR | Paris | EUR | paris-v1 |
| dubai | AE | Dubai | AED | dubai-v1 |
| riyad | SA | Riyad | SAR | riyad-v1 |
| doha | QA | Doha | QAR | doha-v1 |
| londra | GB | Londra | GBP | londra-v1 |
| zurih | CH | Zürih | CHF | zurih-v1 |
| newyork | US | New York | USD | newyork-v1 |
| toronto | CA | Toronto | CAD | toronto-v1 |
| saopaulo | BR | São Paulo | BRL | saopaulo-v1 |
| meksiko | MX | Meksiko | MXN | meksiko-v1 |
| sanghay | CN | Şanghay | CNY | sanghay-v1 |
| tokyo | JP | Tokyo | JPY | tokyo-v1 |
| seul | KR | Seul | KRW | seul-v1 |
| sidney | AU | Sidney | AUD | sidney-v1 |
| wc-vi | VI | ABD Virjin Adaları (Christiansted) | USD | christia-v1 |
| wc-af | AF | Afganistan (Kâbil) | USD | kabil-v1 |
| wc-as | AS | Amerikan Samoası (Pago Pago) | USD | pagopago-v1 |
| wc-ad | AD | Andorra (Andorra la Vella) | USD | andorral-v1 |
| wc-ao | AO | Angola (Luanda) | USD | luanda-v1 |
| wc-ai | AI | Anguilla (Anguilla) | USD | anguilla-v1 |
| wc-ag | AG | Antigua ve Barbuda (St. John's) | USD | stjohns-v1 |
| wc-ar | AR | Arjantin (Buenos Aires) | USD | buenosai-v1 |
| wc-al | AL | Arnavutluk (Tiran) | USD | tiran-v1 |
| wc-aw | AW | Aruba (Oranjestad) | USD | oranjest-v1 |
| wc-bs | BS | Bahamalar (Nassau) | USD | nassau-v1 |
| wc-bh | BH | Bahreyn (Manama) | USD | manama-v1 |
| wc-bd | BD | Bangladeş (Dakka) | USD | dakka-v1 |
| wc-bb | BB | Barbados (Bridgetown) | USD | bridgeto-v1 |
| wc-eh | EH | Batı Sahra (Bir Lehlu) | USD | birlehlu-v1 |
| wc-bz | BZ | Belize (Belmopán) | USD | belmopan-v1 |
| wc-be | BE | Belçika (Brüksel) | USD | bruksel-v1 |
| wc-bj | BJ | Benin (Porto-Novo) | USD | portonov-v1 |
| wc-bm | BM | Bermuda (Hamilton) | USD | hamilton-v1 |
| wc-by | BY | Beyaz Rusya (Minsk) | USD | minsk-v1 |
| wc-bt | BT | Bhutan (Thimphu) | USD | thimphu-v1 |
| wc-bo | BO | Bolivya (Sucre) | USD | sucre-v1 |
| wc-ba | BA | Bosna-Hersek (Saraybosna) | USD | saraybos-v1 |
| wc-bw | BW | Botsvana (Gaborone) | USD | gaborone-v1 |
| wc-io | IO | Britanya Hint Okyanusu Toprakları (Britanya Hint Okyanusu Toprakları) | USD | britanya-v1 |
| wc-vg | VG | Britanya Virjin Adaları (Britanya Virjin Adaları) | USD | britanya-v1 |
| wc-bn | BN | Brunei (Bandar Seri Begavan) | USD | bandarse-v1 |
| wc-bf | BF | Burkina Faso (Ouagadougou) | USD | ouagadou-v1 |
| wc-bi | BI | Burundi (Bujumbura) | USD | bujumbur-v1 |
| wc-ky | KY | Cayman Adaları (George Town) | USD | georgeto-v1 |
| wc-gi | GI | Cebelitarık (Cebelitarık) | USD | cebelita-v1 |
| wc-dz | DZ | Cezayir (Cezayir) | USD | cezayir-v1 |
| wc-dj | DJ | Cibuti (Cibuti) | USD | cibuti-v1 |
| wc-ck | CK | Cook Adaları (Avarua) | USD | avarua-v1 |
| wc-cw | CW | Curaçao (Willemstad) | USD | willemst-v1 |
| wc-dk | DK | Danimarka (Kopenhag) | USD | kopenhag-v1 |
| wc-cd | CD | Demokratik Kongo Cumhuriyeti (Kinşasa) | USD | kinsasa-v1 |
| wc-do | DO | Dominik Cumhuriyeti (Santo Domingo) | USD | santodom-v1 |
| wc-dm | DM | Dominika (Roseau) | USD | roseau-v1 |
| wc-tl | TL | Doğu Timor (Dili) | USD | dili-v1 |
| wc-ec | EC | Ekvador (Quito) | USD | quito-v1 |
| wc-gq | GQ | Ekvator Ginesi (Malabo) | USD | malabo-v1 |
| wc-sv | SV | El Salvador (San Salvador) | USD | sansalva-v1 |
| wc-id | ID | Endonezya (Cakarta) | USD | cakarta-v1 |
| wc-er | ER | Eritre (Asmara) | USD | asmara-v1 |
| wc-am | AM | Ermenistan (Erivan) | USD | erivan-v1 |
| wc-ee | EE | Estonya (Tallinn) | USD | tallinn-v1 |
| wc-sz | SZ | Esvatini (Lobamba) | USD | lobamba-v1 |
| wc-et | ET | Etiyopya (Addis Ababa) | USD | addisaba-v1 |
| wc-fk | FK | Falkland Adaları (Stanley) | USD | stanley-v1 |
| wc-fo | FO | Faroe Adaları (Tórshavn) | USD | torshavn-v1 |
| wc-fj | FJ | Fiji (Suva) | USD | suva-v1 |
| wc-ci | CI | Fildişi Sahili (Yamoussoukro) | USD | yamousso-v1 |
| wc-ph | PH | Filipinler (Baguio) | USD | baguio-v1 |
| wc-ps | PS | Filistin (Gazze) | USD | gazze-v1 |
| wc-fi | FI | Finlandiya (Helsinki) | USD | helsinki-v1 |
| wc-tf | TF | Fransız Güney ve Antarktika Toprakları (Fransız Güney ve Antarktika Toprakları) | USD | fransizg-v1 |
| wc-pf | PF | Fransız Polinezyası (Papeete) | USD | papeete-v1 |
| wc-ga | GA | Gabon (Libreville) | USD | librevil-v1 |
| wc-gm | GM | Gambiya (Banjul) | USD | banjul-v1 |
| wc-gh | GH | Gana (Akra) | USD | akra-v1 |
| wc-gn | GN | Gine (Konakri) | USD | konakri-v1 |
| wc-gw | GW | Gine-Bissau (Bissau) | USD | bissau-v1 |
| wc-gd | GD | Grenada (Saint George's) | USD | saintgeo-v1 |
| wc-gl | GL | Grönland (Nuuk) | USD | nuuk-v1 |
| wc-gu | GU | Guam (Hagåtña) | USD | hagatna-v1 |
| wc-gt | GT | Guatemala (Guatemala) | USD | guatemal-v1 |
| wc-gg | GG | Guernsey (Guernsey) | USD | guernsey-v1 |
| wc-gy | GY | Guyana (Georgetown) | USD | georgeto-v1 |
| wc-za | ZA | Güney Afrika Cumhuriyeti (Bloemfontein) | USD | bloemfon-v1 |
| wc-gs | GS | Güney Georgia ve Güney Sandwich Adaları (Grytviken) | USD | grytvike-v1 |
| wc-ss | SS | Güney Sudan (Cuba) | USD | cuba-v1 |
| wc-ht | HT | Haiti (Port-au-Prince) | USD | portaupr-v1 |
| wc-hm | HM | Heard Adası ve McDonald Adaları (Heard Adası ve McDonald Adaları) | USD | heardada-v1 |
| wc-in | IN | Hindistan (Yeni Delhi) | USD | yenidelh-v1 |
| wc-hn | HN | Honduras (Tegucigalpa) | USD | teguciga-v1 |
| wc-hk | HK | Hong Kong (Hong Kong) | USD | hongkong-v1 |
| wc-hr | HR | Hırvatistan (Zagreb) | USD | zagreb-v1 |
| wc-iq | IQ | Irak (Bağdat) | USD | bagdat-v1 |
| wc-jm | JM | Jamaika (Kingston) | USD | kingston-v1 |
| wc-je | JE | Jersey (Jersey) | USD | jersey-v1 |
| wc-kh | KH | Kamboçya (Phnom Penh) | USD | phnompen-v1 |
| wc-cm | CM | Kamerun (Yaoundé) | USD | yaounde-v1 |
| wc-me | ME | Karadağ (Podgorica) | USD | podgoric-v1 |
| wc-ke | KE | Kenya (Nairobi) | USD | nairobi-v1 |
| wc-ki | KI | Kiribati (Güney Tarava) | USD | guneytar-v1 |
| wc-co | CO | Kolombiya (Bogotá) | USD | bogota-v1 |
| wc-km | KM | Komorlar (Moroni) | USD | moroni-v1 |
| wc-cg | CG | Kongo Cumhuriyeti (Brazzaville) | USD | brazzavi-v1 |
| wc-xk | XK | Kosova (Kosova) | USD | kosova-v1 |
| wc-cr | CR | Kosta Rika (San José) | USD | sanjose-v1 |
| wc-kw | KW | Kuveyt (Kuveyt) | USD | kuveyt-v1 |
| wc-kp | KP | Kuzey Kore (Pyongyang) | USD | pyongyan-v1 |
| wc-mk | MK | Kuzey Makedonya (Üsküp) | USD | uskup-v1 |
| wc-mp | MP | Kuzey Mariana Adaları (Capitol Hill) | USD | capitolh-v1 |
| wc-cu | CU | Küba (Havana) | USD | havana-v1 |
| wc-cy | CY | Kıbrıs Cumhuriyeti (Lefkoşa) | USD | lefkosa-v1 |
| wc-kg | KG | Kırgızistan (Bişkek) | USD | biskek-v1 |
| wc-la | LA | Laos (Vientiane) | USD | vientian-v1 |
| wc-ls | LS | Lesotho (Maseru) | USD | maseru-v1 |
| wc-lv | LV | Letonya (Riga) | USD | riga-v1 |
| wc-lr | LR | Liberya (Monrovia) | USD | monrovia-v1 |
| wc-ly | LY | Libya (Trablus) | USD | trablus-v1 |
| wc-li | LI | Lihtenştayn (Vaduz) | USD | vaduz-v1 |
| wc-lt | LT | Litvanya (Vilnius) | USD | vilnius-v1 |
| wc-lb | LB | Lübnan (Beyrut) | USD | beyrut-v1 |
| wc-lu | LU | Lüksemburg (Lüksemburg) | USD | luksembu-v1 |
| wc-hu | HU | Macaristan (Budapeşte) | USD | budapest-v1 |
| wc-mg | MG | Madagaskar (Antananarivo) | USD | antanana-v1 |
| wc-mo | MO | Makao (Makao) | USD | makao-v1 |
| wc-mw | MW | Malavi (Lilongwe) | USD | lilongwe-v1 |
| wc-mv | MV | Maldivler (Malé) | USD | male-v1 |
| wc-my | MY | Malezya (Putrajaya) | USD | putrajay-v1 |
| wc-ml | ML | Mali (Bamako) | USD | bamako-v1 |
| wc-mt | MT | Malta (Valletta) | USD | valletta-v1 |
| wc-im | IM | Man Adası (Douglas) | USD | douglas-v1 |
| wc-mh | MH | Marshall Adaları (Majuro) | USD | majuro-v1 |
| wc-mu | MU | Mauritius (Port Louis) | USD | portloui-v1 |
| wc-fm | FM | Mikronezya (Palikir) | USD | palikir-v1 |
| wc-md | MD | Moldova (Kişinev) | USD | kisinev-v1 |
| wc-mc | MC | Monako (Monako) | USD | monako-v1 |
| wc-ms | MS | Montserrat (Montserrat) | USD | montserr-v1 |
| wc-mr | MR | Moritanya (Nuakşot) | USD | nuaksot-v1 |
| wc-mz | MZ | Mozambik (Maputo) | USD | maputo-v1 |
| wc-mn | MN | Moğolistan (Ulan Batur) | USD | ulanbatu-v1 |
| wc-mm | MM | Myanmar (Naypyidaw) | USD | naypyida-v1 |
| wc-na | NA | Namibya (Windhoek) | USD | windhoek-v1 |
| wc-nr | NR | Nauru (Nauru) | USD | nauru-v1 |
| wc-np | NP | Nepal (Katmandu) | USD | katmandu-v1 |
| wc-ne | NE | Nijer (Niamey) | USD | niamey-v1 |
| wc-ng | NG | Nijerya (Abuja) | USD | abuja-v1 |
| wc-ni | NI | Nikaragua (Managua) | USD | managua-v1 |
| wc-nu | NU | Niue (Niue) | USD | niue-v1 |
| wc-nf | NF | Norfolk Adası (Norfolk Adası) | USD | norfolka-v1 |
| wc-no | NO | Norveç (Oslo) | USD | oslo-v1 |
| wc-cf | CF | Orta Afrika Cumhuriyeti (Bangui) | USD | bangui-v1 |
| wc-pk | PK | Pakistan (İslamabad) | USD | islamaba-v1 |
| wc-pw | PW | Palau (Melekeok) | USD | melekeok-v1 |
| wc-pa | PA | Panama (Panama) | USD | panama-v1 |
| wc-pg | PG | Papua Yeni Gine (Port Moresby) | USD | portmore-v1 |
| wc-py | PY | Paraguay (Asunción) | USD | asuncion-v1 |
| wc-pe | PE | Peru (Lima) | USD | lima-v1 |
| wc-pn | PN | Pitcairn Adaları (Pitcairn Adaları) | USD | pitcairn-v1 |
| wc-pt | PT | Portekiz (Lizbon) | USD | lizbon-v1 |
| wc-pr | PR | Porto Riko (San Juan) | USD | sanjuan-v1 |
| wc-rw | RW | Ruanda (Kigali) | USD | kigali-v1 |
| wc-ru | RU | Rusya (Moskova) | USD | moskova-v1 |
| wc-bl | BL | Saint Barthélemy (Saint Barthélemy) | USD | saintbar-v1 |
| wc-sh | SH | Saint Helena (Saint Helena) | USD | sainthel-v1 |
| wc-kn | KN | Saint Kitts ve Nevis (Basseterre) | USD | basseter-v1 |
| wc-lc | LC | Saint Lucia (Castries) | USD | castries-v1 |
| wc-mf | MF | Saint Martin (Saint Martin) | USD | saintmar-v1 |
| wc-pm | PM | Saint Pierre ve Miquelon (Saint Pierre ve Miquelon) | USD | saintpie-v1 |
| wc-vc | VC | Saint Vincent ve Grenadinler (Kingstown) | USD | kingstow-v1 |
| wc-ws | WS | Samoa (Apia) | USD | apia-v1 |
| wc-sm | SM | San Marino (San Marino) | USD | sanmarin-v1 |
| wc-sn | SN | Senegal (Dakar) | USD | dakar-v1 |
| wc-sc | SC | Seyşeller (Victoria) | USD | victoria-v1 |
| wc-sl | SL | Sierra Leone (Freetown) | USD | freetown-v1 |
| wc-sg | SG | Singapur (Singapur) | USD | singapur-v1 |
| wc-sx | SX | Sint Maarten (Sint Maarten) | USD | sintmaar-v1 |
| wc-sk | SK | Slovakya (Bratislava) | USD | bratisla-v1 |
| wc-si | SI | Slovenya (Ljubljana) | USD | ljubljan-v1 |
| wc-sb | SB | Solomon Adaları (Honiara) | USD | honiara-v1 |
| wc-so | SO | Somali (Mogadişu) | USD | mogadisu-v1 |
| wc-lk | LK | Sri Lanka (Sri Jayawardenapura-Kotte) | USD | srijayaw-v1 |
| wc-sd | SD | Sudan (Hartum) | USD | hartum-v1 |
| wc-sr | SR | Surinam (Paramaribo) | USD | paramari-v1 |
| wc-sy | SY | Suriye (Şam) | USD | sam-v1 |
| wc-st | ST | São Tomé ve Príncipe (São Tomé) | USD | saotome-v1 |
| wc-rs | RS | Sırbistan (Belgrad) | USD | belgrad-v1 |
| wc-tj | TJ | Tacikistan (Duşanbe) | USD | dusanbe-v1 |
| wc-tz | TZ | Tanzanya (Dodoma) | USD | dodoma-v1 |
| wc-th | TH | Tayland (Bangkok) | USD | bangkok-v1 |
| wc-tg | TG | Togo (Lomé) | USD | lome-v1 |
| wc-to | TO | Tonga (Nuku'alofa) | USD | nukualof-v1 |
| wc-tt | TT | Trinidad ve Tobago (Port of Spain) | USD | portofsp-v1 |
| wc-tn | TN | Tunus (Tunus) | USD | tunus-v1 |
| wc-tc | TC | Turks ve Caicos Adaları (Cockburn Town) | USD | cockburn-v1 |
| wc-tv | TV | Tuvalu (Funafuti) | USD | funafuti-v1 |
| wc-tm | TM | Türkmenistan (Aşkabat) | USD | askabat-v1 |
| wc-ug | UG | Uganda (Kampala) | USD | kampala-v1 |
| wc-ua | UA | Ukrayna (Kiev) | USD | kiev-v1 |
| wc-om | OM | Umman (Maskat) | USD | maskat-v1 |
| wc-um | UM | United States Minor Outlying Islands (United States Minor Outlying Islands) | USD | unitedst-v1 |
| wc-uy | UY | Uruguay (Montevideo) | USD | montevid-v1 |
| wc-vu | VU | Vanuatu (Port Vila) | USD | portvila-v1 |
| wc-va | VA | Vatikan (Vatikan) | USD | vatikan-v1 |
| wc-ve | VE | Venezuela (Caracas) | USD | caracas-v1 |
| wc-vn | VN | Vietnam (Hanoi) | USD | hanoi-v1 |
| wc-wf | WF | Wallis ve Futuna Adaları (Wallis ve Futuna Adaları) | USD | wallisve-v1 |
| wc-ye | YE | Yemen (San'a) | USD | sana-v1 |
| wc-nc | NC | Yeni Kaledonya (Nouméa) | USD | noumea-v1 |
| wc-nz | NZ | Yeni Zelanda (Wellington) | USD | wellingt-v1 |
| wc-cv | CV | Yeşil Burun Adaları (Praia) | USD | praia-v1 |
| wc-zm | ZM | Zambiya (Lusaka) | USD | lusaka-v1 |
| wc-zw | ZW | Zimbabve (Harare) | USD | harare-v1 |
| wc-ax | AX | Åland (Mariehamn) | USD | marieham-v1 |
| wc-td | TD | Çad (N'Djamena) | USD | ndjamena-v1 |
| wc-cz | CZ | Çek Cumhuriyeti (Prag) | USD | prag-v1 |
| wc-tw | TW | Çin Cumhuriyeti (Taipei) | USD | taipei-v1 |
| wc-jo | JO | Ürdün (Amman) | USD | amman-v1 |
| wc-ir | IR | İran (Tahran) | USD | tahran-v1 |
| wc-ie | IE | İrlanda (Dublin) | USD | dublin-v1 |
| wc-il | IL | İsrail (Kudüs) | USD | kudus-v1 |
| wc-se | SE | İsveç (Stockholm) | USD | stockhol-v1 |
| wc-is | IS | İzlanda (Reykjavík) | USD | reykjavi-v1 |
| wc-cl | CL | Şili (Valparaíso) | USD | valparai-v1 |
| tr01 | TR | Adana | TRY | il-1-v1 |
| tr02 | TR | Adıyaman | TRY | il-2-v1 |
| tr03 | TR | Afyonkarahisar | TRY | il-3-v1 |
| tr04 | TR | Ağrı | TRY | il-4-v1 |
| tr05 | TR | Amasya | TRY | il-5-v1 |
| tr06 | TR | Ankara | TRY | il-6-v1 |
| tr07 | TR | Antalya | TRY | il-7-v1 |
| tr08 | TR | Artvin | TRY | il-8-v1 |
| tr09 | TR | Aydın | TRY | il-9-v1 |
| tr10 | TR | Balıkesir | TRY | il-10-v1 |
| tr11 | TR | Bilecik | TRY | il-11-v1 |
| tr12 | TR | Bingöl | TRY | il-12-v1 |
| tr13 | TR | Bitlis | TRY | il-13-v1 |
| tr14 | TR | Bolu | TRY | il-14-v1 |
| tr15 | TR | Burdur | TRY | il-15-v1 |
| tr16 | TR | Bursa | TRY | il-16-v1 |
| tr17 | TR | Çanakkale | TRY | il-17-v1 |
| tr18 | TR | Çankırı | TRY | il-18-v1 |
| tr19 | TR | Çorum | TRY | il-19-v1 |
| tr20 | TR | Denizli | TRY | il-20-v1 |
| tr21 | TR | Diyarbakır | TRY | il-21-v1 |
| tr22 | TR | Edirne | TRY | il-22-v1 |
| tr23 | TR | Elazığ | TRY | il-23-v1 |
| tr24 | TR | Erzincan | TRY | il-24-v1 |
| tr25 | TR | Erzurum | TRY | il-25-v1 |
| tr26 | TR | Eskişehir | TRY | il-26-v1 |
| tr27 | TR | Gaziantep | TRY | il-27-v1 |
| tr28 | TR | Giresun | TRY | il-28-v1 |
| tr29 | TR | Gümüşhane | TRY | il-29-v1 |
| tr30 | TR | Hakkari | TRY | il-30-v1 |
| tr31 | TR | Hatay | TRY | il-31-v1 |
| tr32 | TR | Isparta | TRY | il-32-v1 |
| tr33 | TR | Mersin | TRY | il-33-v1 |
| tr35 | TR | İzmir | TRY | il-35-v1 |
| tr36 | TR | Kars | TRY | il-36-v1 |
| tr37 | TR | Kastamonu | TRY | il-37-v1 |
| tr38 | TR | Kayseri | TRY | il-38-v1 |
| tr39 | TR | Kırklareli | TRY | il-39-v1 |
| tr40 | TR | Kırşehir | TRY | il-40-v1 |
| tr41 | TR | Kocaeli | TRY | il-41-v1 |
| tr42 | TR | Konya | TRY | il-42-v1 |
| tr43 | TR | Kütahya | TRY | il-43-v1 |
| tr44 | TR | Malatya | TRY | il-44-v1 |
| tr45 | TR | Manisa | TRY | il-45-v1 |
| tr46 | TR | Kahramanmaraş | TRY | il-46-v1 |
| tr47 | TR | Mardin | TRY | il-47-v1 |
| tr48 | TR | Muğla | TRY | il-48-v1 |
| tr49 | TR | Muş | TRY | il-49-v1 |
| tr50 | TR | Nevşehir | TRY | il-50-v1 |
| tr51 | TR | Niğde | TRY | il-51-v1 |
| tr52 | TR | Ordu | TRY | il-52-v1 |
| tr53 | TR | Rize | TRY | il-53-v1 |
| tr54 | TR | Sakarya | TRY | il-54-v1 |
| tr55 | TR | Samsun | TRY | il-55-v1 |
| tr56 | TR | Siirt | TRY | il-56-v1 |
| tr57 | TR | Sinop | TRY | il-57-v1 |
| tr58 | TR | Sivas | TRY | il-58-v1 |
| tr59 | TR | Tekirdağ | TRY | il-59-v1 |
| tr60 | TR | Tokat | TRY | il-60-v1 |
| tr61 | TR | Trabzon | TRY | il-61-v1 |
| tr62 | TR | Tunceli | TRY | il-62-v1 |
| tr63 | TR | Şanlıurfa | TRY | il-63-v1 |
| tr64 | TR | Uşak | TRY | il-64-v1 |
| tr65 | TR | Van | TRY | il-65-v1 |
| tr66 | TR | Yozgat | TRY | il-66-v1 |
| tr67 | TR | Zonguldak | TRY | il-67-v1 |
| tr68 | TR | Aksaray | TRY | il-68-v1 |
| tr69 | TR | Bayburt | TRY | il-69-v1 |
| tr70 | TR | Karaman | TRY | il-70-v1 |
| tr71 | TR | Kırıkkale | TRY | il-71-v1 |
| tr72 | TR | Batman | TRY | il-72-v1 |
| tr73 | TR | Şırnak | TRY | il-73-v1 |
| tr74 | TR | Bartın | TRY | il-74-v1 |
| tr75 | TR | Ardahan | TRY | il-75-v1 |
| tr76 | TR | Iğdır | TRY | il-76-v1 |
| tr77 | TR | Yalova | TRY | il-77-v1 |
| tr78 | TR | Karabük | TRY | il-78-v1 |
| tr79 | TR | Kilis | TRY | il-79-v1 |
| tr80 | TR | Osmaniye | TRY | il-80-v1 |
| tr81 | TR | Düzce | TRY | il-81-v1 |

### PROVINCES — Türkiye illeri (domain PROVINCES)

| plate | name | lat | lon | areaKm2 | priceIndex | coastal | cityId | districtCount |
|---|---|---|---|---|---|---|---|---|
| 1 | Adana | 37 | 35.32 | 13844 | 0.42 | false | tr01 | 3 |
| 2 | Adıyaman | 37.76 | 38.28 | 7337 | 0.28 | false | tr02 | 2 |
| 3 | Afyonkarahisar | 38.76 | 30.54 | 14016 | 0.33 | false | tr03 | 3 |
| 4 | Ağrı | 39.72 | 43.05 | 11099 | 0.24 | false | tr04 | 3 |
| 5 | Amasya | 40.65 | 35.83 | 5628 | 0.3 | false | tr05 | 2 |
| 6 | Ankara | 39.93 | 32.86 | 25632 | 0.62 | false | tr06 | 5 |
| 7 | Antalya | 36.89 | 30.71 | 20177 | 0.82 | true | tr07 | 4 |
| 8 | Artvin | 41.18 | 41.82 | 7393 | 0.3 | true | tr08 | 2 |
| 9 | Aydın | 37.85 | 27.85 | 8116 | 0.5 | true | tr09 | 2 |
| 10 | Balıkesir | 39.65 | 27.88 | 14583 | 0.45 | true | tr10 | 3 |
| 11 | Bilecik | 40.14 | 29.98 | 4179 | 0.3 | false | tr11 | 2 |
| 12 | Bingöl | 38.88 | 40.5 | 8125 | 0.24 | false | tr12 | 2 |
| 13 | Bitlis | 38.4 | 42.11 | 8294 | 0.24 | false | tr13 | 2 |
| 14 | Bolu | 40.73 | 31.61 | 7410 | 0.38 | false | tr14 | 2 |
| 15 | Burdur | 37.72 | 30.29 | 7238 | 0.3 | false | tr15 | 2 |
| 16 | Bursa | 40.19 | 29.06 | 10813 | 0.58 | true | tr16 | 3 |
| 17 | Çanakkale | 40.15 | 26.41 | 9817 | 0.5 | true | tr17 | 3 |
| 18 | Çankırı | 40.6 | 33.62 | 7542 | 0.26 | false | tr18 | 2 |
| 19 | Çorum | 40.55 | 34.95 | 12428 | 0.29 | false | tr19 | 3 |
| 20 | Denizli | 37.78 | 29.09 | 12134 | 0.4 | false | tr20 | 3 |
| 21 | Diyarbakır | 37.91 | 40.24 | 15168 | 0.32 | false | tr21 | 3 |
| 22 | Edirne | 41.68 | 26.56 | 6145 | 0.38 | false | tr22 | 2 |
| 23 | Elazığ | 38.68 | 39.22 | 9383 | 0.3 | false | tr23 | 3 |
| 24 | Erzincan | 39.75 | 39.49 | 11815 | 0.27 | false | tr24 | 3 |
| 25 | Erzurum | 39.9 | 41.27 | 25006 | 0.3 | false | tr25 | 5 |
| 26 | Eskişehir | 39.78 | 30.52 | 13960 | 0.45 | false | tr26 | 3 |
| 27 | Gaziantep | 37.07 | 37.38 | 6803 | 0.38 | false | tr27 | 2 |
| 28 | Giresun | 40.91 | 38.39 | 6934 | 0.32 | true | tr28 | 2 |
| 29 | Gümüşhane | 40.46 | 39.48 | 6668 | 0.24 | false | tr29 | 2 |
| 30 | Hakkari | 37.57 | 43.74 | 7095 | 0.22 | false | tr30 | 2 |
| 31 | Hatay | 36.2 | 36.16 | 5524 | 0.36 | true | tr31 | 2 |
| 32 | Isparta | 37.76 | 30.55 | 8946 | 0.33 | false | tr32 | 3 |
| 33 | Mersin | 36.8 | 34.64 | 16010 | 0.48 | true | tr33 | 3 |
| 35 | İzmir | 38.42 | 27.14 | 11891 | 0.82 | true | tr35 | 3 |
| 36 | Kars | 40.6 | 43.1 | 10193 | 0.24 | false | tr36 | 3 |
| 37 | Kastamonu | 41.38 | 33.78 | 13064 | 0.28 | true | tr37 | 3 |
| 38 | Kayseri | 38.72 | 35.49 | 16970 | 0.4 | false | tr38 | 4 |
| 39 | Kırklareli | 41.73 | 27.22 | 6459 | 0.38 | true | tr39 | 2 |
| 40 | Kırşehir | 39.15 | 34.16 | 6584 | 0.26 | false | tr40 | 2 |
| 41 | Kocaeli | 40.77 | 29.94 | 3397 | 0.6 | true | tr41 | 2 |
| 42 | Konya | 37.87 | 32.48 | 38873 | 0.4 | false | tr42 | 6 |
| 43 | Kütahya | 39.42 | 29.98 | 11634 | 0.3 | false | tr43 | 3 |
| 44 | Malatya | 38.35 | 38.31 | 12259 | 0.3 | false | tr44 | 3 |
| 45 | Manisa | 38.61 | 27.43 | 13339 | 0.4 | false | tr45 | 3 |
| 46 | Kahramanmaraş | 37.58 | 36.94 | 14520 | 0.3 | false | tr46 | 3 |
| 47 | Mardin | 37.31 | 40.74 | 8780 | 0.28 | false | tr47 | 3 |
| 48 | Muğla | 37.22 | 28.36 | 12654 | 1.05 | true | tr48 | 3 |
| 49 | Muş | 38.74 | 41.49 | 8196 | 0.22 | false | tr49 | 2 |
| 50 | Nevşehir | 38.62 | 34.72 | 5467 | 0.34 | false | tr50 | 2 |
| 51 | Niğde | 37.97 | 34.68 | 7234 | 0.26 | false | tr51 | 2 |
| 52 | Ordu | 40.98 | 37.88 | 5861 | 0.35 | true | tr52 | 2 |
| 53 | Rize | 41.02 | 40.52 | 3835 | 0.36 | true | tr53 | 2 |
| 54 | Sakarya | 40.69 | 30.44 | 4824 | 0.46 | true | tr54 | 2 |
| 55 | Samsun | 41.29 | 36.33 | 9579 | 0.4 | true | tr55 | 3 |
| 56 | Siirt | 37.93 | 41.94 | 5717 | 0.24 | false | tr56 | 2 |
| 57 | Sinop | 42.03 | 35.15 | 5717 | 0.36 | true | tr57 | 2 |
| 58 | Sivas | 39.75 | 37.02 | 28164 | 0.28 | false | tr58 | 5 |
| 59 | Tekirdağ | 40.98 | 27.51 | 6190 | 0.48 | true | tr59 | 2 |
| 60 | Tokat | 40.31 | 36.55 | 10042 | 0.27 | false | tr60 | 3 |
| 61 | Trabzon | 41 | 39.72 | 4628 | 0.45 | true | tr61 | 2 |
| 62 | Tunceli | 39.11 | 39.55 | 7774 | 0.24 | false | tr62 | 2 |
| 63 | Şanlıurfa | 37.16 | 38.79 | 19242 | 0.28 | false | tr63 | 4 |
| 64 | Uşak | 38.68 | 29.41 | 5555 | 0.3 | false | tr64 | 2 |
| 65 | Van | 38.49 | 43.38 | 20921 | 0.27 | false | tr65 | 4 |
| 66 | Yozgat | 39.82 | 34.81 | 13690 | 0.25 | false | tr66 | 3 |
| 67 | Zonguldak | 41.45 | 31.79 | 3342 | 0.32 | true | tr67 | 2 |
| 68 | Aksaray | 38.37 | 34.03 | 7659 | 0.28 | false | tr68 | 2 |
| 69 | Bayburt | 40.26 | 40.23 | 3746 | 0.22 | false | tr69 | 2 |
| 70 | Karaman | 37.18 | 33.22 | 8678 | 0.27 | false | tr70 | 3 |
| 71 | Kırıkkale | 39.85 | 33.51 | 4791 | 0.28 | false | tr71 | 2 |
| 72 | Batman | 37.88 | 41.13 | 4477 | 0.27 | false | tr72 | 2 |
| 73 | Şırnak | 37.52 | 42.46 | 7078 | 0.22 | false | tr73 | 2 |
| 74 | Bartın | 41.63 | 32.34 | 2330 | 0.32 | true | tr74 | 2 |
| 75 | Ardahan | 41.11 | 42.7 | 4934 | 0.22 | false | tr75 | 2 |
| 76 | Iğdır | 39.92 | 44.04 | 3664 | 0.23 | false | tr76 | 2 |
| 77 | Yalova | 40.65 | 29.27 | 798 | 0.55 | true | tr77 | 2 |
| 78 | Karabük | 41.2 | 32.62 | 4142 | 0.3 | false | tr78 | 2 |
| 79 | Kilis | 36.72 | 37.12 | 1412 | 0.24 | false | tr79 | 2 |
| 80 | Osmaniye | 37.07 | 36.25 | 3320 | 0.28 | false | tr80 | 2 |
| 81 | Düzce | 40.84 | 31.16 | 2492 | 0.38 | false | tr81 | 2 |

### SECTORS — Sektörler (192)

Lisans gereken sektörler: veteriner-klinigi → veteriner, eczane → eczaci, poliklinik → hekim, ozel-hastane → hekim, dis-klinigi → dis-hekimi, mali-musavirlik → mali-musavir, mimarlik-ofisi → mimar.

| id | name | category | facility | site | output | batch | cycleMin | inputs | setupCost | opexDay | minReputation |
|---|---|---|---|---|---|---|---|---|---|---|---|
| bugday-ciftligi | Buğday tarımı | Tarım | Hububat çiftliği | kirsal | bugday | 0.98 | 30 | `[{"sku":"gubre","qty":0.03}]` | 400000000 (4.000.000 ₺) | 1800000 (18.000 ₺) | 0 |
| misir-ciftligi | Mısır tarımı | Tarım | Mısır tarlası | kirsal | misir | 1.1 | 30 | `[{"sku":"gubre","qty":0.03}]` | 400000000 (4.000.000 ₺) | 1800000 (18.000 ₺) | 0 |
| arpa-ciftligi | Arpa tarımı | Tarım | Arpa tarlası | kirsal | arpa | 1.1 | 30 | `[{"sku":"gubre","qty":0.025}]` | 350000000 (3.500.000 ₺) | 1500000 (15.000 ₺) | 0 |
| aycicegi-ciftligi | Ayçiçeği tarımı | Tarım | Ayçiçeği tarlası | kirsal | aycicegi | 0.52 | 30 | `[{"sku":"gubre","qty":0.03}]` | 450000000 (4.500.000 ₺) | 2000000 (20.000 ₺) | 0 |
| pamuk-ciftligi | Pamuk tarımı | Tarım | Pamuk tarlası | kirsal | pamuk | 0.4 | 30 | `[{"sku":"gubre","qty":0.05}]` | 600000000 (6.000.000 ₺) | 2800000 (28.000 ₺) | 0 |
| pancar-ciftligi | Şeker pancarı tarımı | Tarım | Pancar tarlası | kirsal | pancar | 3.6 | 30 | `[{"sku":"gubre","qty":0.008}]` | 400000000 (4.000.000 ₺) | 2000000 (20.000 ₺) | 0 |
| domates-ciftligi | Domates tarımı | Tarım | Domates bahçesi | kirsal | domates | 0.64 | 30 | `[{"sku":"gubre","qty":0.02}]` | 350000000 (3.500.000 ₺) | 2000000 (20.000 ₺) | 0 |
| patates-ciftligi | Patates tarımı | Tarım | Patates tarlası | kirsal | patates | 0.98 | 30 | `[{"sku":"gubre","qty":0.02}]` | 350000000 (3.500.000 ₺) | 1800000 (18.000 ₺) | 0 |
| findik-bahcesi | Fındık bahçesi | Tarım | Fındık bahçesi | kirsal | findik | 0.13 | 30 | `[]` | 900000000 (9.000.000 ₺) | 2500000 (25.000 ₺) | 0 |
| zeytinlik | Zeytincilik | Tarım | Zeytinlik | kirsal | zeytin | 0.35 | 30 | `[]` | 700000000 (7.000.000 ₺) | 2000000 (20.000 ₺) | 0 |
| cay-bahcesi | Çay tarımı | Tarım | Çay bahçesi | kirsal | cay-yaprak | 0.65 | 30 | `[{"sku":"gubre","qty":0.02}]` | 500000000 (5.000.000 ₺) | 2000000 (20.000 ₺) | 0 |
| bag | Bağcılık | Tarım | Üzüm bağı | kirsal | uzum | 0.46 | 30 | `[]` | 500000000 (5.000.000 ₺) | 1800000 (18.000 ₺) | 0 |
| elma-bahcesi | Elma bahçesi | Tarım | Meyve bahçesi | kirsal | elma | 0.68 | 30 | `[{"sku":"gubre","qty":0.01}]` | 500000000 (5.000.000 ₺) | 1800000 (18.000 ₺) | 0 |
| narenciye-bahcesi | Narenciye bahçesi | Tarım | Narenciye bahçesi | kirsal | narenciye | 0.79 | 30 | `[{"sku":"gubre","qty":0.01}]` | 500000000 (5.000.000 ₺) | 1800000 (18.000 ₺) | 0 |
| sera | Seracılık | Tarım | Modern sera | kirsal | sebze | 0.61 | 20 | `[{"sku":"gubre","qty":0.02},{"sku":"elektrik","qty":0.3}]` | 800000000 (8.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| mantar-uretim | Mantar üretimi | Tarım | Mantar tesisi | kirsal | mantar | 0.11 | 20 | `[{"sku":"elektrik","qty":0.5}]` | 500000000 (5.000.000 ₺) | 2200000 (22.000 ₺) | 0 |
| cilek-serasi | Çilek üretimi | Tarım | Çilek serası | kirsal | cilek | 0.15 | 20 | `[{"sku":"gubre","qty":0.02}]` | 450000000 (4.500.000 ₺) | 1800000 (18.000 ₺) | 0 |
| bakliyat-ciftligi | Mercimek tarımı | Tarım | Bakliyat tarlası | kirsal | mercimek | 0.23 | 30 | `[]` | 350000000 (3.500.000 ₺) | 1400000 (14.000 ₺) | 0 |
| nohut-ciftligi | Nohut tarımı | Tarım | Bakliyat tarlası | kirsal | nohut | 0.22 | 30 | `[]` | 350000000 (3.500.000 ₺) | 1400000 (14.000 ₺) | 0 |
| celtik | Çeltik tarımı | Tarım | Çeltik tarlası | kirsal | pirinc | 0.35 | 30 | `[{"sku":"gubre","qty":0.03}]` | 500000000 (5.000.000 ₺) | 2200000 (22.000 ₺) | 0 |
| lavanta-bahcesi | Lavanta tarımı | Tarım | Lavanta bahçesi | kirsal | lavanta | 0.085 | 30 | `[]` | 300000000 (3.000.000 ₺) | 1200000 (12.000 ₺) | 0 |
| fidanlik | Fidancılık | Tarım | Fidanlık | kirsal | fidan | 88 | 30 | `[{"sku":"gubre","qty":0.00002}]` | 250000000 (2.500.000 ₺) | 1200000 (12.000 ₺) | 0 |
| cicekcilik | Kesme çiçek | Tarım | Çiçek serası | kirsal | cicek | 360 | 20 | `[{"sku":"elektrik","qty":0.0001}]` | 400000000 (4.000.000 ₺) | 1800000 (18.000 ₺) | 0 |
| yem-fabrikasi | Yem üretimi | Hayvancılık | Yem fabrikası | osb | yem | 1.9 | 15 | `[{"sku":"misir","qty":0.6},{"sku":"arpa","qty":0.4}]` | 900000000 (9.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| sut-ciftligi | Süt sığırcılığı | Hayvancılık | Süt çiftliği | kirsal | sut | 1.7 | 20 | `[{"sku":"yem","qty":0.6}]` | 1200000000 (12.000.000 ₺) | 4000000 (40.000 ₺) | 0 |
| tavuk-ciftligi | Yumurta tavukçuluğu | Hayvancılık | Kümes | kirsal | yumurta | 8.6 | 20 | `[{"sku":"yem","qty":0.02}]` | 600000000 (6.000.000 ₺) | 2200000 (22.000 ₺) | 0 |
| broiler | Etlik piliç | Hayvancılık | Broiler kümesi | kirsal | tavuk | 0.21 | 20 | `[{"sku":"yem","qty":1.6}]` | 900000000 (9.000.000 ₺) | 3500000 (35.000 ₺) | 0 |
| besi-ciftligi | Büyükbaş besi | Hayvancılık | Besi çiftliği | kirsal | kirmizi-et | 0.097 | 30 | `[{"sku":"yem","qty":12}]` | 1500000000 (15.000.000 ₺) | 4000000 (40.000 ₺) | 0 |
| koyunculuk | Koyunculuk | Hayvancılık | Ağıl | kirsal | yun | 0.43 | 30 | `[{"sku":"yem","qty":4}]` | 500000000 (5.000.000 ₺) | 1800000 (18.000 ₺) | 0 |
| aricilik | Arıcılık | Hayvancılık | Arılık | kirsal | bal | 0.017 | 30 | `[]` | 250000000 (2.500.000 ₺) | 800000 (8.000 ₺) | 0 |
| balik-ciftligi | Balık çiftliği | Hayvancılık | Ağ kafes tesisi | kirsal | balik | 0.17 | 30 | `[{"sku":"yem","qty":1.3}]` | 1400000000 (14.000.000 ₺) | 4500000 (45.000 ₺) | 0 |
| deri-isleme | Deri işleme | Hayvancılık | Tabakhane | osb | deri | 0.17 | 20 | `[{"sku":"kimyasal","qty":0.15}]` | 600000000 (6.000.000 ₺) | 2500000 (25.000 ₺) | 0 |
| orman-isletmesi | Orman işletmesi | Ormancılık | Orman işletmesi | kirsal | tomruk | 1.9 | 20 | `[]` | 600000000 (6.000.000 ₺) | 2500000 (25.000 ₺) | 0 |
| odun-isletmesi | Yakacak odun | Ormancılık | Odun deposu | kirsal | odun | 1.4 | 20 | `[]` | 250000000 (2.500.000 ₺) | 1000000 (10.000 ₺) | 0 |
| recine-toplama | Reçine üretimi | Ormancılık | Reçine işletmesi | kirsal | recine | 0.17 | 30 | `[]` | 250000000 (2.500.000 ₺) | 1000000 (10.000 ₺) | 0 |
| kereste-fabrikasi | Kereste | Ormancılık | Kereste fabrikası | osb | kereste | 2.5 | 15 | `[{"sku":"tomruk","qty":1.6}]` | 800000000 (8.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| mdf-fabrikasi | MDF levha | Ormancılık | MDF fabrikası | osb | mdf | 1.7 | 15 | `[{"sku":"tomruk","qty":1.2},{"sku":"kimyasal","qty":0.05}]` | 1600000000 (16.000.000 ₺) | 4500000 (45.000 ₺) | 0 |
| kontrplak-fabrikasi | Kontrplak | Ormancılık | Kontrplak fabrikası | osb | kontrplak | 0.83 | 15 | `[{"sku":"tomruk","qty":1.5}]` | 1200000000 (12.000.000 ₺) | 3500000 (35.000 ₺) | 0 |
| palet-atolyesi | Palet üretimi | Ormancılık | Palet atölyesi | osb | palet | 24 | 15 | `[{"sku":"kereste","qty":0.03}]` | 300000000 (3.000.000 ₺) | 1200000 (12.000 ₺) | 0 |
| kagit-fabrikasi | Kâğıt | Ormancılık | Kâğıt fabrikası | osb | kagit | 1.2 | 15 | `[{"sku":"tomruk","qty":3},{"sku":"kimyasal","qty":0.1}]` | 2200000000 (22.000.000 ₺) | 6000000 (60.000 ₺) | 0 |
| karton-fabrikasi | Karton ambalaj | Ormancılık | Ambalaj fabrikası | osb | karton | 0.64 | 15 | `[{"sku":"kagit","qty":0.9}]` | 900000000 (9.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| pelet-fabrikasi | Pelet yakıt | Ormancılık | Pelet tesisi | osb | pelet | 2.1 | 15 | `[{"sku":"odun","qty":1.5}]` | 500000000 (5.000.000 ₺) | 1800000 (18.000 ₺) | 0 |
| kalker-ocagi | Kalker ocağı | Madencilik | Taş ocağı | kirsal | kalker | 30 | 20 | `[{"sku":"akaryakit","qty":0.0004}]` | 700000000 (7.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| kil-ocagi | Kil ocağı | Madencilik | Kil ocağı | kirsal | kil | 27 | 20 | `[{"sku":"akaryakit","qty":0.0004}]` | 500000000 (5.000.000 ₺) | 2200000 (22.000 ₺) | 0 |
| kum-ocagi | Kum-çakıl ocağı | Madencilik | Kum ocağı | kirsal | kum | 19 | 20 | `[{"sku":"akaryakit","qty":0.0003}]` | 600000000 (6.000.000 ₺) | 2500000 (25.000 ₺) | 0 |
| silis-ocagi | Silis kumu ocağı | Madencilik | Silis ocağı | kirsal | silis | 13 | 20 | `[{"sku":"akaryakit","qty":0.0004}]` | 500000000 (5.000.000 ₺) | 2000000 (20.000 ₺) | 0 |
| alcitasi-ocagi | Alçıtaşı ocağı | Madencilik | Alçıtaşı ocağı | kirsal | alcitasi | 16 | 20 | `[{"sku":"akaryakit","qty":0.0004}]` | 500000000 (5.000.000 ₺) | 2000000 (20.000 ₺) | 0 |
| mermer-ocagi | Mermer ocağı | Madencilik | Mermer ocağı | kirsal | mermer | 0.69 | 20 | `[{"sku":"akaryakit","qty":0.01}]` | 1500000000 (15.000.000 ₺) | 5000000 (50.000 ₺) | 55 |
| granit-ocagi | Granit ocağı | Madencilik | Granit ocağı | kirsal | granit | 0.57 | 20 | `[{"sku":"akaryakit","qty":0.01}]` | 1500000000 (15.000.000 ₺) | 5000000 (50.000 ₺) | 55 |
| demir-madeni | Demir madeni | Madencilik | Demir madeni | kirsal | demir-cevheri | 11 | 20 | `[{"sku":"akaryakit","qty":0.002},{"sku":"elektrik","qty":0.01}]` | 3000000000 (30.000.000 ₺) | 9000000 (90.000 ₺) | 60 |
| bakir-madeni | Bakır madeni | Madencilik | Bakır madeni | kirsal | bakir-cevheri | 8.2 | 20 | `[{"sku":"akaryakit","qty":0.002},{"sku":"elektrik","qty":0.015}]` | 3500000000 (35.000.000 ₺) | 10000000 (100.000 ₺) | 60 |
| komur-madeni | Kömür madeni | Madencilik | Kömür ocağı | kirsal | komur | 5.4 | 20 | `[{"sku":"akaryakit","qty":0.002}]` | 2500000000 (25.000.000 ₺) | 8000000 (80.000 ₺) | 55 |
| bor-tesisi | Bor madeni | Madencilik | Bor tesisi | kirsal | bor | 2.1 | 20 | `[{"sku":"elektrik","qty":0.05}]` | 3000000000 (30.000.000 ₺) | 9000000 (90.000 ₺) | 65 |
| agrega-tesisi | Agrega kırma-eleme | Madencilik | Kırma-eleme tesisi | kirsal | agrega | 53 | 20 | `[{"sku":"kalker","qty":1},{"sku":"elektrik","qty":0.002}]` | 600000000 (6.000.000 ₺) | 2200000 (22.000 ₺) | 0 |
| cimento-fabrikasi | Çimento | Yapı malzemeleri | Çimento fabrikası | osb | cimento | 18 | 15 | `[{"sku":"kalker","qty":1.3},{"sku":"kil","qty":0.3},{"sku":"komur","qty":0.12}]` | 6000000000 (60.000.000 ₺) | 16000000 (160.000 ₺) | 60 |
| beton-santrali | Hazır beton | Yapı malzemeleri | Beton santrali | osb | hazir-beton | 6.7 | 15 | `[{"sku":"cimento","qty":0.35},{"sku":"kum","qty":1.9}]` | 1200000000 (12.000.000 ₺) | 4500000 (45.000 ₺) | 0 |
| tugla-fabrikasi | Tuğla | Yapı malzemeleri | Tuğla fabrikası | osb | tugla | 2.7 | 15 | `[{"sku":"kil","qty":2.5},{"sku":"komur","qty":0.15}]` | 1500000000 (15.000.000 ₺) | 4500000 (45.000 ₺) | 0 |
| celikhane | İnşaat demiri | Yapı malzemeleri | Haddehane | osb | insaat-demiri | 3.2 | 15 | `[{"sku":"hurda","qty":1.15},{"sku":"elektrik","qty":0.6}]` | 5000000000 (50.000.000 ₺) | 14000000 (140.000 ₺) | 60 |
| seramik-fabrikasi | Seramik karo | Yapı malzemeleri | Seramik fabrikası | osb | seramik | 59 | 15 | `[{"sku":"kil","qty":0.02},{"sku":"elektrik","qty":0.004}]` | 2000000000 (20.000.000 ₺) | 6000000 (60.000 ₺) | 0 |
| cam-fabrikasi | Düz cam | Yapı malzemeleri | Cam fabrikası | osb | cam | 41 | 15 | `[{"sku":"silis","qty":0.015},{"sku":"elektrik","qty":0.006}]` | 3000000000 (30.000.000 ₺) | 9000000 (90.000 ₺) | 55 |
| alci-fabrikasi | Alçı | Yapı malzemeleri | Alçı fabrikası | osb | alci | 1.3 | 15 | `[{"sku":"alcitasi","qty":1.1},{"sku":"elektrik","qty":0.05}]` | 800000000 (8.000.000 ₺) | 2500000 (25.000 ₺) | 0 |
| boya-fabrikasi | Boya | Yapı malzemeleri | Boya fabrikası | osb | boya | 0.16 | 15 | `[{"sku":"kimyasal","qty":0.5}]` | 1200000000 (12.000.000 ₺) | 4000000 (40.000 ₺) | 0 |
| yalitim-fabrikasi | Yalıtım levhası | Yapı malzemeleri | Yalıtım fabrikası | osb | yalitim | 68 | 15 | `[{"sku":"kimyasal","qty":0.004}]` | 1000000000 (10.000.000 ₺) | 3500000 (35.000 ₺) | 0 |
| pvc-atolyesi | PVC pencere | Yapı malzemeleri | Doğrama atölyesi | osb | pvc-pencere | 0.82 | 15 | `[{"sku":"pvc","qty":0.02},{"sku":"cam","qty":2}]` | 600000000 (6.000.000 ₺) | 2200000 (22.000 ₺) | 0 |
| prefabrik-fabrikasi | Prefabrik ev | Yapı malzemeleri | Prefabrik fabrikası | osb | prefabrik | 0.091 | 30 | `[{"sku":"celik-profil","qty":3},{"sku":"yalitim","qty":100},{"sku":"cam","qty":15}]` | 2500000000 (25.000.000 ₺) | 7000000 (70.000 ₺) | 55 |
| parke-fabrikasi | Laminat parke | Yapı malzemeleri | Parke fabrikası | osb | parke | 30 | 15 | `[{"sku":"mdf","qty":0.008}]` | 1200000000 (12.000.000 ₺) | 4000000 (40.000 ₺) | 0 |
| mermer-isleme | Mermer plaka | Yapı malzemeleri | Mermer işleme | osb | mermer-plaka | 15 | 15 | `[{"sku":"mermer","qty":0.035},{"sku":"elektrik","qty":0.01}]` | 1000000000 (10.000.000 ₺) | 3500000 (35.000 ₺) | 0 |
| asfalt-plenti | Asfalt | Yapı malzemeleri | Asfalt plenti | osb | asfalt | 3.4 | 15 | `[{"sku":"agrega","qty":0.95},{"sku":"akaryakit","qty":0.012}]` | 1400000000 (14.000.000 ₺) | 5000000 (50.000 ₺) | 0 |
| kablo-fabrikasi | Elektrik kablosu | Yapı malzemeleri | Kablo fabrikası | osb | kablo | 0.097 | 15 | `[{"sku":"bakir","qty":1.05}]` | 1800000000 (18.000.000 ₺) | 5000000 (50.000 ₺) | 55 |
| celik-fabrikasi | Çelik | Metal | Entegre çelik tesisi | osb | celik | 2.7 | 15 | `[{"sku":"demir-cevheri","qty":1.6},{"sku":"komur","qty":0.8}]` | 8000000000 (80.000.000 ₺) | 22000000 (220.000 ₺) | 70 |
| profil-fabrikasi | Çelik profil | Metal | Profil fabrikası | osb | celik-profil | 1.1 | 15 | `[{"sku":"celik","qty":1.05}]` | 2000000000 (20.000.000 ₺) | 6000000 (60.000 ₺) | 0 |
| bakir-izabe | Bakır izabe | Metal | İzabe tesisi | osb | bakir | 0.31 | 15 | `[{"sku":"bakir-cevheri","qty":45},{"sku":"elektrik","qty":3}]` | 4000000000 (40.000.000 ₺) | 12000000 (120.000 ₺) | 65 |
| aluminyum-ekstruzyon | Alüminyum profil | Metal | Ekstrüzyon tesisi | osb | aluminyum-profil | 0.23 | 15 | `[{"sku":"aluminyum","qty":1.04},{"sku":"elektrik","qty":1}]` | 1800000000 (18.000.000 ₺) | 5500000 (55.000 ₺) | 0 |
| civata-fabrikasi | Bağlantı elemanı | Metal | Cıvata fabrikası | osb | civata | 0.42 | 15 | `[{"sku":"celik","qty":1.1}]` | 800000000 (8.000.000 ₺) | 2500000 (25.000 ₺) | 0 |
| petrokimya | Temel kimya | Kimya | Kimya tesisi | osb | kimyasal | 3.2 | 15 | `[{"sku":"nafta","qty":0.7}]` | 4000000000 (40.000.000 ₺) | 12000000 (120.000 ₺) | 60 |
| pvc-fabrikasi | PVC hammadde | Kimya | PVC tesisi | osb | pvc | 1.2 | 15 | `[{"sku":"kimyasal","qty":1.2}]` | 2500000000 (25.000.000 ₺) | 7000000 (70.000 ₺) | 0 |
| plastik-fabrikasi | Plastik ambalaj | Kimya | Plastik fabrikası | osb | plastik-ambalaj | 0.38 | 15 | `[{"sku":"pvc","qty":1.1}]` | 1200000000 (12.000.000 ₺) | 3500000 (35.000 ₺) | 0 |
| gubre-fabrikasi | Gübre | Kimya | Gübre fabrikası | osb | gubre | 1.5 | 15 | `[{"sku":"kimyasal","qty":0.8}]` | 2000000000 (20.000.000 ₺) | 5500000 (55.000 ₺) | 0 |
| deterjan-fabrikasi | Deterjan | Kimya | Deterjan fabrikası | osb | deterjan | 0.81 | 15 | `[{"sku":"kimyasal","qty":0.9}]` | 1200000000 (12.000.000 ₺) | 3500000 (35.000 ₺) | 0 |
| vet-ilac-fabrikasi | Veteriner ilacı | Kimya | Veteriner ilaç fabrikası | osb | vet-ilac | 0.52 | 20 | `[{"sku":"kimyasal","qty":0.06}]` | 3000000000 (30.000.000 ₺) | 8000000 (80.000 ₺) | 60 |
| kozmetik-fabrikasi | Kozmetik | Kimya | Kozmetik fabrikası | osb | kozmetik | 0.36 | 20 | `[{"sku":"kimyasal","qty":0.08},{"sku":"lavanta","qty":0.02}]` | 1500000000 (15.000.000 ₺) | 4500000 (45.000 ₺) | 0 |
| lastik-fabrikasi | Araç lastiği | Kimya | Lastik fabrikası | osb | lastik | 8.6 | 15 | `[{"sku":"kimyasal","qty":0.008},{"sku":"celik","qty":0.002}]` | 3000000000 (30.000.000 ₺) | 9000000 (90.000 ₺) | 60 |
| iplik-fabrikasi | İplik | Tekstil | İplik fabrikası | osb | iplik | 0.26 | 15 | `[{"sku":"pamuk","qty":1.15}]` | 1800000000 (18.000.000 ₺) | 5500000 (55.000 ₺) | 0 |
| dokuma-fabrikasi | Kumaş dokuma | Tekstil | Dokuma fabrikası | osb | kumas | 0.31 | 15 | `[{"sku":"iplik","qty":1.05}]` | 2200000000 (22.000.000 ₺) | 6500000 (65.000 ₺) | 0 |
| denim-fabrikasi | Denim | Tekstil | Denim fabrikası | osb | denim | 0.28 | 15 | `[{"sku":"iplik","qty":1.1},{"sku":"kimyasal","qty":0.05}]` | 2500000000 (25.000.000 ₺) | 7000000 (70.000 ₺) | 0 |
| tisort-atolyesi | Tişört konfeksiyon | Tekstil | Konfeksiyon atölyesi | osb | tisort | 26 | 15 | `[{"sku":"kumas","qty":0.0002}]` | 600000000 (6.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| gomlek-atolyesi | Gömlek konfeksiyon | Tekstil | Gömlek atölyesi | osb | gomlek | 10 | 15 | `[{"sku":"kumas","qty":0.00025}]` | 600000000 (6.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| kot-atolyesi | Kot pantolon | Tekstil | Kot atölyesi | osb | kot | 8.1 | 15 | `[{"sku":"denim","qty":0.0006}]` | 700000000 (7.000.000 ₺) | 3200000 (32.000 ₺) | 0 |
| havlu-fabrikasi | Havlu | Tekstil | Havlu fabrikası | osb | havlu | 44 | 15 | `[{"sku":"iplik","qty":0.0004}]` | 800000000 (8.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| hali-fabrikasi | Halı | Tekstil | Halı fabrikası | osb | hali | 13 | 15 | `[{"sku":"yun","qty":0.002},{"sku":"iplik","qty":0.001}]` | 1500000000 (15.000.000 ₺) | 4500000 (45.000 ₺) | 0 |
| triko-atolyesi | Triko | Tekstil | Triko atölyesi | osb | triko | 8.5 | 15 | `[{"sku":"yun","qty":0.0005}]` | 600000000 (6.000.000 ₺) | 2500000 (25.000 ₺) | 0 |
| ev-tekstili-fabrikasi | Ev tekstili | Tekstil | Ev tekstili fabrikası | osb | ev-tekstili | 3 | 15 | `[{"sku":"kumas","qty":0.004}]` | 800000000 (8.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| is-elbisesi-atolyesi | İş elbisesi | Tekstil | İş elbisesi atölyesi | osb | is-elbisesi | 4.2 | 15 | `[{"sku":"kumas","qty":0.0006}]` | 500000000 (5.000.000 ₺) | 2200000 (22.000 ₺) | 0 |
| ayakkabi-fabrikasi | Ayakkabı | Tekstil | Ayakkabı fabrikası | osb | ayakkabi | 6 | 15 | `[{"sku":"deri","qty":0.0007},{"sku":"kimyasal","qty":0.0002}]` | 1000000000 (10.000.000 ₺) | 3800000 (38.000 ₺) | 0 |
| canta-atolyesi | Deri çanta | Tekstil | Saraciye atölyesi | osb | canta | 1.9 | 15 | `[{"sku":"deri","qty":0.0012}]` | 500000000 (5.000.000 ₺) | 2200000 (22.000 ₺) | 0 |
| masa-atolyesi | Masa | Mobilya | Masa atölyesi | osb | masa | 1.3 | 15 | `[{"sku":"kereste","qty":0.1},{"sku":"mdf","qty":0.05}]` | 600000000 (6.000.000 ₺) | 2500000 (25.000 ₺) | 0 |
| sandalye-atolyesi | Sandalye | Mobilya | Sandalye atölyesi | osb | sandalye | 2.2 | 15 | `[{"sku":"kereste","qty":0.04}]` | 500000000 (5.000.000 ₺) | 2200000 (22.000 ₺) | 0 |
| dolap-fabrikasi | Gardırop | Mobilya | Dolap fabrikası | osb | dolap | 0.73 | 15 | `[{"sku":"mdf","qty":0.3}]` | 900000000 (9.000.000 ₺) | 3200000 (32.000 ₺) | 0 |
| kanepe-fabrikasi | Kanepe | Mobilya | Döşemeli mobilya fabrikası | osb | kanepe | 0.35 | 15 | `[{"sku":"kereste","qty":0.2},{"sku":"kumas","qty":0.02}]` | 1000000000 (10.000.000 ₺) | 3500000 (35.000 ₺) | 0 |
| yatak-fabrikasi | Yatak | Mobilya | Yatak fabrikası | osb | yatak | 0.79 | 15 | `[{"sku":"kumas","qty":0.012},{"sku":"celik","qty":0.01}]` | 900000000 (9.000.000 ₺) | 3200000 (32.000 ₺) | 0 |
| mutfak-atolyesi | Mutfak dolabı | Mobilya | Mutfak atölyesi | osb | mutfak-dolabi | 0.11 | 15 | `[{"sku":"mdf","qty":1.2},{"sku":"boya","qty":0.01}]` | 900000000 (9.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| ofis-mobilya-fabrikasi | Ofis mobilyası | Mobilya | Ofis mobilyası fabrikası | osb | ofis-mobilyasi | 0.33 | 15 | `[{"sku":"mdf","qty":0.6},{"sku":"celik-profil","qty":0.02}]` | 1200000000 (12.000.000 ₺) | 3800000 (38.000 ₺) | 0 |
| bahce-mobilya-atolyesi | Bahçe mobilyası | Mobilya | Bahçe mobilyası atölyesi | osb | bahce-mobilyasi | 0.71 | 15 | `[{"sku":"kereste","qty":0.15}]` | 500000000 (5.000.000 ₺) | 2000000 (20.000 ₺) | 0 |
| kapi-fabrikasi | İç kapı | Mobilya | Kapı fabrikası | osb | kapi | 1.3 | 15 | `[{"sku":"mdf","qty":0.08},{"sku":"kereste","qty":0.03}]` | 800000000 (8.000.000 ₺) | 2800000 (28.000 ₺) | 0 |
| un-fabrikasi | Un | Gıda | Un fabrikası | osb | un | 1.9 | 15 | `[{"sku":"bugday","qty":1.3}]` | 1200000000 (12.000.000 ₺) | 4000000 (40.000 ₺) | 0 |
| firin | Ekmek | Gıda | Endüstriyel fırın | ticari | ekmek | 0.26 | 10 | `[{"sku":"un","qty":0.25}]` | 300000000 (3.000.000 ₺) | 1500000 (15.000 ₺) | 0 |
| makarna-fabrikasi | Makarna | Gıda | Makarna fabrikası | osb | makarna | 0.83 | 15 | `[{"sku":"un","qty":1.05}]` | 1200000000 (12.000.000 ₺) | 4000000 (40.000 ₺) | 0 |
| biskuvi-fabrikasi | Bisküvi | Gıda | Bisküvi fabrikası | osb | biskuvi | 0.29 | 15 | `[{"sku":"un","qty":0.6},{"sku":"seker","qty":0.3}]` | 1400000000 (14.000.000 ₺) | 4500000 (45.000 ₺) | 0 |
| seker-fabrikasi | Şeker | Gıda | Şeker fabrikası | osb | seker | 3 | 15 | `[{"sku":"pancar","qty":8}]` | 3500000000 (35.000.000 ₺) | 10000000 (100.000 ₺) | 55 |
| yag-fabrikasi | Ayçiçek yağı | Gıda | Yağ fabrikası | osb | aycicek-yagi | 0.58 | 15 | `[{"sku":"aycicegi","qty":2.5}]` | 1400000000 (14.000.000 ₺) | 4500000 (45.000 ₺) | 0 |
| zeytinyagi-fabrikasi | Zeytinyağı | Gıda | Zeytinyağı fabrikası | osb | zeytinyagi | 0.099 | 15 | `[{"sku":"zeytin","qty":5}]` | 900000000 (9.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| mandira | Peynir | Gıda | Mandıra | osb | peynir | 0.11 | 15 | `[{"sku":"sut","qty":9}]` | 800000000 (8.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| yogurt-tesisi | Yoğurt | Gıda | Süt ürünleri tesisi | osb | yogurt | 0.31 | 15 | `[{"sku":"sut","qty":1.1}]` | 800000000 (8.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| salca-fabrikasi | Salça | Gıda | Salça fabrikası | osb | salca | 0.24 | 15 | `[{"sku":"domates","qty":6}]` | 900000000 (9.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| cips-fabrikasi | Cips | Gıda | Cips fabrikası | osb | cips | 0.1 | 15 | `[{"sku":"patates","qty":4},{"sku":"aycicek-yagi","qty":0.2}]` | 900000000 (9.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| meyve-suyu-fabrikasi | Meyve suyu | Gıda | Meyve suyu fabrikası | osb | meyve-suyu | 0.97 | 15 | `[{"sku":"elma","qty":0.8},{"sku":"narenciye","qty":0.7}]` | 1200000000 (12.000.000 ₺) | 4000000 (40.000 ₺) | 0 |
| cay-fabrikasi | Paket çay | Gıda | Çay fabrikası | osb | cay | 0.12 | 15 | `[{"sku":"cay-yaprak","qty":4.5}]` | 1200000000 (12.000.000 ₺) | 3800000 (38.000 ₺) | 0 |
| findik-ezmesi-fabrikasi | Fındık ezmesi | Gıda | Kakaolu krema tesisi | osb | findik-ezmesi | 0.066 | 15 | `[{"sku":"findik","qty":0.4},{"sku":"seker","qty":0.35},{"sku":"kakao","qty":0.08}]` | 1400000000 (14.000.000 ₺) | 4500000 (45.000 ₺) | 0 |
| konserve-fabrikasi | Konserve | Gıda | Konserve fabrikası | osb | konserve | 0.27 | 15 | `[{"sku":"sebze","qty":1.2}]` | 900000000 (9.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| pekmezhane | Pekmez | Gıda | Pekmezhane | osb | pekmez | 0.14 | 15 | `[{"sku":"uzum","qty":3}]` | 400000000 (4.000.000 ₺) | 1500000 (15.000 ₺) | 0 |
| dondurma-fabrikasi | Dondurma | Gıda | Dondurma fabrikası | osb | dondurma | 0.12 | 15 | `[{"sku":"sut","qty":0.8},{"sku":"seker","qty":0.2}]` | 1000000000 (10.000.000 ₺) | 3500000 (35.000 ₺) | 0 |
| et-kombinasi | Et ürünleri | Gıda | Et kombinası | osb | sucuk | 0.068 | 15 | `[{"sku":"kirmizi-et","qty":1.2}]` | 1800000000 (18.000.000 ₺) | 5500000 (55.000 ₺) | 0 |
| tavuk-isleme | Tavuk işleme | Gıda | Tavuk işleme tesisi | osb | islenmis-tavuk | 0.25 | 15 | `[{"sku":"tavuk","qty":1.3}]` | 1200000000 (12.000.000 ₺) | 4000000 (40.000 ₺) | 0 |
| mama-fabrikasi | Evcil hayvan maması | Gıda | Mama fabrikası | osb | mama | 0.3 | 15 | `[{"sku":"tavuk","qty":0.3},{"sku":"misir","qty":0.5},{"sku":"pirinc","qty":0.2}]` | 1400000000 (14.000.000 ₺) | 4500000 (45.000 ₺) | 0 |
| bulgur-fabrikasi | Bulgur | Gıda | Bulgur fabrikası | osb | bulgur | 0.52 | 15 | `[{"sku":"bugday","qty":1.25}]` | 600000000 (6.000.000 ₺) | 2200000 (22.000 ₺) | 0 |
| pirinc-paketleme | Paket pirinç | Gıda | Pirinç işleme tesisi | osb | pirinc-paket | 0.34 | 15 | `[{"sku":"pirinc","qty":1.3}]` | 600000000 (6.000.000 ₺) | 2200000 (22.000 ₺) | 0 |
| lokumcu | Lokum | Gıda | Lokum imalathanesi | ticari | lokum | 0.03 | 15 | `[{"sku":"seker","qty":0.7}]` | 300000000 (3.000.000 ₺) | 1200000 (12.000 ₺) | 0 |
| cikolata-fabrikasi | Çikolata | Gıda | Çikolata fabrikası | osb | cikolata | 0.13 | 15 | `[{"sku":"kakao","qty":0.5},{"sku":"seker","qty":0.4},{"sku":"sut","qty":0.2}]` | 1500000000 (15.000.000 ₺) | 4500000 (45.000 ₺) | 0 |
| kahve-kavurma | Kahve kavurma | Gıda | Kahve kavurma tesisi | osb | kavrulmus-kahve | 0.054 | 15 | `[{"sku":"kahve-cekirdegi","qty":1.2}]` | 700000000 (7.000.000 ₺) | 2500000 (25.000 ₺) | 0 |
| su-tesisi | Şişe su | Gıda | Su dolum tesisi | kirsal | su | 4.1 | 15 | `[{"sku":"plastik-ambalaj","qty":0.025}]` | 900000000 (9.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| ges | Güneş enerjisi | Enerji | Güneş santrali (GES) | kirsal | elektrik | 4.5 | 15 | `[]` | 3000000000 (30.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| res | Rüzgâr enerjisi | Enerji | Rüzgâr santrali (RES) | kirsal | elektrik | 5.9 | 15 | `[]` | 4000000000 (40.000.000 ₺) | 4500000 (45.000 ₺) | 55 |
| hes | Hidroelektrik | Enerji | Hidroelektrik santrali (HES) | kirsal | elektrik | 9.8 | 15 | `[]` | 7000000000 (70.000.000 ₺) | 8000000 (80.000 ₺) | 65 |
| termik | Termik santral | Enerji | Kömür santrali | osb | elektrik | 17 | 15 | `[{"sku":"komur","qty":0.45}]` | 6000000000 (60.000.000 ₺) | 10000000 (100.000 ₺) | 60 |
| biyokutle | Biyokütle enerjisi | Enerji | Biyokütle santrali | kirsal | elektrik | 11 | 15 | `[{"sku":"pelet","qty":0.55}]` | 2000000000 (20.000.000 ₺) | 4000000 (40.000 ₺) | 0 |
| rafineri | Rafineri | Enerji | Küçük rafineri | osb | akaryakit | 3.5 | 15 | `[{"sku":"nafta","qty":0.9}]` | 9000000000 (90.000.000 ₺) | 25000000 (250.000 ₺) | 75 |
| rent-a-car | Rent a car | Otomotiv | Araç kiralama ofisi | ticari | h-arac-kiralama | 4.4 | 10 | `[{"sku":"akaryakit","qty":0.0002}]` | 1200000000 (12.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| galeri | Oto galeri | Otomotiv | İkinci el galeri | ticari | h-galeri | 0.018 | 30 | `[{"sku":"ikinci-el-arac","qty":1}]` | 300000000 (3.000.000 ₺) | 1200000 (12.000 ₺) | 0 |
| bayi | Yetkili bayi | Otomotiv | Sıfır araç bayisi | ticari | h-bayi | 0.038 | 30 | `[{"sku":"sifir-arac","qty":1}]` | 1500000000 (15.000.000 ₺) | 4000000 (40.000 ₺) | 55 |
| oto-servis | Oto servis | Otomotiv | Oto servis | ticari | h-oto-servis | 1.1 | 10 | `[{"sku":"yedek-parca","qty":0.5}]` | 400000000 (4.000.000 ₺) | 1500000 (15.000 ₺) | 0 |
| oto-yikama | Oto yıkama | Otomotiv | Oto yıkama | ticari | h-oto-yikama | 3.7 | 10 | `[{"sku":"deterjan","qty":0.0001}]` | 150000000 (1.500.000 ₺) | 600000 (6.000 ₺) | 0 |
| otopark | Otopark | Otomotiv | Katlı otopark | ticari | h-otopark | 23 | 10 | `[]` | 800000000 (8.000.000 ₺) | 1200000 (12.000 ₺) | 0 |
| akaryakit-istasyonu | Akaryakıt istasyonu | Otomotiv | Akaryakıt istasyonu | ticari | h-akaryakit | 0.28 | 10 | `[{"sku":"akaryakit","qty":1}]` | 1000000000 (10.000.000 ₺) | 2500000 (25.000 ₺) | 0 |
| lastikci | Lastik satış | Otomotiv | Lastikçi | ticari | h-magaza | 1.9 | 10 | `[{"sku":"lastik","qty":0.4}]` | 250000000 (2.500.000 ₺) | 800000 (8.000 ₺) | 0 |
| yedek-parca-toptan | Yedek parça toptan | Otomotiv | Yedek parça deposu | ticari | h-magaza | 3.9 | 10 | `[{"sku":"yedek-parca","qty":0.6}]` | 400000000 (4.000.000 ₺) | 1200000 (12.000 ₺) | 0 |
| hurdaci | Hurda toplama | Otomotiv | Hurdalık | kirsal | hurda | 0.28 | 20 | `[]` | 250000000 (2.500.000 ₺) | 1000000 (10.000 ₺) | 0 |
| nakliye | Nakliye | Lojistik | Nakliye filosu | ticari | h-nakliye | 1.9 | 15 | `[{"sku":"akaryakit","qty":0.12}]` | 1500000000 (15.000.000 ₺) | 3500000 (35.000 ₺) | 0 |
| depoculuk | Depoculuk | Lojistik | Lojistik deposu | osb | h-depo | 390 | 15 | `[{"sku":"elektrik","qty":0.001}]` | 1200000000 (12.000.000 ₺) | 2500000 (25.000 ₺) | 0 |
| kurye | Kurye | Lojistik | Kurye şirketi | ticari | h-kurye | 25 | 10 | `[{"sku":"akaryakit","qty":0.0002}]` | 300000000 (3.000.000 ₺) | 1500000 (15.000 ₺) | 0 |
| hafriyat | Hafriyat | Lojistik | Hafriyat filosu | ticari | h-hafriyat | 5.6 | 15 | `[{"sku":"akaryakit","qty":0.05}]` | 1200000000 (12.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| vinc-kiralama | Vinç kiralama | Lojistik | Vinç parkı | ticari | h-vinc | 1.1 | 15 | `[{"sku":"akaryakit","qty":0.1}]` | 2000000000 (20.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| iskele-kiralama | İskele kiralama | İnşaat hizmetleri | İskele deposu | ticari | h-iskele | 350 | 15 | `[]` | 600000000 (6.000.000 ₺) | 1000000 (10.000 ₺) | 0 |
| mimarlik-ofisi | Mimarlık ofisi | İnşaat hizmetleri | Mimarlık ofisi | ticari | h-mimarlik | 0.042 | 30 | `[]` | 300000000 (3.000.000 ₺) | 1800000 (18.000 ₺) | 0 |
| emlak-ofisi | Emlak ofisi | İnşaat hizmetleri | Emlak ofisi | ticari | h-emlak | 0.085 | 30 | `[]` | 150000000 (1.500.000 ₺) | 800000 (8.000 ₺) | 0 |
| otel | Otel | Turizm | Şehir oteli | ticari | h-otel | 12 | 15 | `[{"sku":"elektrik","qty":0.02},{"sku":"toptan-gida","qty":0.3}]` | 5000000000 (50.000.000 ₺) | 8000000 (80.000 ₺) | 55 |
| butik-otel | Butik otel | Turizm | Butik otel | ticari | h-otel | 4.2 | 15 | `[{"sku":"elektrik","qty":0.02},{"sku":"toptan-gida","qty":0.3}]` | 1500000000 (15.000.000 ₺) | 2500000 (25.000 ₺) | 0 |
| pansiyon | Pansiyon | Turizm | Pansiyon | ticari | h-pansiyon | 3.9 | 15 | `[{"sku":"toptan-gida","qty":0.2}]` | 500000000 (5.000.000 ₺) | 1000000 (10.000 ₺) | 0 |
| restoran | Restoran | Turizm | Restoran | ticari | h-restoran | 9.3 | 10 | `[{"sku":"toptan-gida","qty":0.15}]` | 500000000 (5.000.000 ₺) | 1800000 (18.000 ₺) | 0 |
| kafe | Kafe | Turizm | Kafe | ticari | h-kafe | 12 | 10 | `[{"sku":"kavrulmus-kahve","qty":0.00002},{"sku":"sut","qty":0.0001}]` | 250000000 (2.500.000 ₺) | 900000 (9.000 ₺) | 0 |
| catering | Catering | Turizm | Catering mutfağı | ticari | h-catering | 43 | 10 | `[{"sku":"toptan-gida","qty":0.06}]` | 500000000 (5.000.000 ₺) | 2000000 (20.000 ₺) | 0 |
| tur-sirketi | Tur şirketi | Turizm | Seyahat acentesi | ticari | h-tur | 0.54 | 15 | `[{"sku":"akaryakit","qty":0.01}]` | 300000000 (3.000.000 ₺) | 1200000 (12.000 ₺) | 0 |
| sinema | Sinema | Turizm | Sinema salonu | ticari | h-sinema | 20 | 10 | `[{"sku":"elektrik","qty":0.001}]` | 900000000 (9.000.000 ₺) | 2000000 (20.000 ₺) | 0 |
| dugun-salonu | Düğün salonu | Turizm | Düğün salonu | ticari | h-dugun | 0.13 | 30 | `[{"sku":"toptan-gida","qty":20}]` | 900000000 (9.000.000 ₺) | 1500000 (15.000 ₺) | 0 |
| market | Market | Perakende | Süpermarket | ticari | h-market | 24 | 10 | `[{"sku":"toptan-gida","qty":0.25}]` | 800000000 (8.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| giyim-magazasi | Giyim mağazası | Perakende | Giyim mağazası | ticari | h-magaza | 1.8 | 10 | `[{"sku":"tisort","qty":1},{"sku":"kot","qty":0.5}]` | 400000000 (4.000.000 ₺) | 1500000 (15.000 ₺) | 0 |
| mobilya-magazasi | Mobilya mağazası | Perakende | Mobilya mağazası | ticari | h-mobilya-magaza | 0.63 | 15 | `[{"sku":"kanepe","qty":0.3},{"sku":"masa","qty":0.6},{"sku":"sandalye","qty":1.5}]` | 600000000 (6.000.000 ₺) | 1800000 (18.000 ₺) | 0 |
| petshop | Pet shop | Perakende | Pet shop | ticari | h-petshop | 5 | 10 | `[{"sku":"mama","qty":0.008}]` | 250000000 (2.500.000 ₺) | 900000 (9.000 ₺) | 0 |
| kitabevi | Kitabevi | Perakende | Kitabevi | ticari | h-kitabevi | 22 | 10 | `[{"sku":"kitap","qty":1.1}]` | 250000000 (2.500.000 ₺) | 800000 (8.000 ₺) | 0 |
| kuyumcu | Kuyumcu | Perakende | Kuyumcu | ticari | h-kuyumcu | 0.46 | 15 | `[{"sku":"altin","qty":9}]` | 800000000 (8.000.000 ₺) | 1000000 (10.000 ₺) | 0 |
| beyaz-esya-bayii | Beyaz eşya bayii | Perakende | Beyaz eşya mağazası | ticari | h-beyaz-esya-bayi | 0.42 | 15 | `[{"sku":"beyaz-esya","qty":1}]` | 500000000 (5.000.000 ₺) | 1500000 (15.000 ₺) | 0 |
| elektronik-magazasi | Elektronik mağazası | Perakende | Elektronik mağazası | ticari | h-elektronik-magaza | 1.1 | 15 | `[{"sku":"elektronik","qty":1}]` | 500000000 (5.000.000 ₺) | 1500000 (15.000 ₺) | 0 |
| oyuncakci | Oyuncakçı | Perakende | Oyuncak mağazası | ticari | h-magaza | 1.2 | 10 | `[{"sku":"oyuncak","qty":1.8}]` | 250000000 (2.500.000 ₺) | 800000 (8.000 ₺) | 0 |
| yazilim-sirketi | Yazılım şirketi | Teknoloji | Yazılım ofisi | ticari | h-yazilim | 2.9 | 15 | `[{"sku":"elektrik","qty":0.002}]` | 600000000 (6.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| oyun-studyosu | Oyun stüdyosu | Teknoloji | Oyun stüdyosu | ticari | h-oyun | 24 | 15 | `[{"sku":"elektrik","qty":0.0005}]` | 800000000 (8.000.000 ₺) | 3000000 (30.000 ₺) | 0 |
| veri-merkezi | Veri merkezi | Teknoloji | Veri merkezi | osb | h-veri | 44 | 15 | `[{"sku":"elektrik","qty":0.3}]` | 4000000000 (40.000.000 ₺) | 6000000 (60.000 ₺) | 60 |
| e-ticaret | E-ticaret sitesi | Teknoloji | E-ticaret deposu | ticari | h-eticaret | 29 | 10 | `[{"sku":"karton","qty":0.0003}]` | 500000000 (5.000.000 ₺) | 2000000 (20.000 ₺) | 0 |
| reklam-ajansi | Reklam ajansı | Teknoloji | Reklam ajansı | ticari | h-reklam | 0.24 | 30 | `[]` | 300000000 (3.000.000 ₺) | 1500000 (15.000 ₺) | 0 |
| veteriner-klinigi | Veteriner kliniği | Sağlık | Veteriner kliniği | ticari | h-vet | 3.7 | 10 | `[{"sku":"vet-ilac","qty":0.002}]` | 400000000 (4.000.000 ₺) | 1500000 (15.000 ₺) | 0 |
| eczane | Eczane | Sağlık | Eczane | ticari | h-eczane | 28 | 10 | `[{"sku":"ilac","qty":1}]` | 350000000 (3.500.000 ₺) | 1000000 (10.000 ₺) | 0 |
| poliklinik | Poliklinik | Sağlık | Poliklinik | ticari | h-klinik | 5.9 | 10 | `[{"sku":"ilac","qty":0.3}]` | 1200000000 (12.000.000 ₺) | 4000000 (40.000 ₺) | 55 |
| ozel-hastane | Özel hastane | Sağlık | Özel hastane | ticari | h-hastane | 3.4 | 10 | `[{"sku":"ilac","qty":2}]` | 6000000000 (60.000.000 ₺) | 18000000 (180.000 ₺) | 60 |
| dis-klinigi | Diş kliniği | Sağlık | Ağız ve diş sağlığı polikliniği | ticari | h-dis | 1.2 | 10 | `[{"sku":"ilac","qty":0.2}]` | 600000000 (6.000.000 ₺) | 2200000 (22.000 ₺) | 0 |
| pastane | Pastane | Gıda | Pastane | ticari | h-pastane | 5 | 10 | `[{"sku":"un","qty":0.0002},{"sku":"seker","qty":0.0001},{"sku":"sut","qty":0.0002},{"sku":"yumurta","qty":0.002}]` | 250000000 (2.500.000 ₺) | 900000 (9.000 ₺) | 0 |
| mali-musavirlik | Mali müşavirlik | Hizmet | Mali müşavirlik bürosu | ticari | h-musavirlik | 0.14 | 10 | `[]` | 150000000 (1.500.000 ₺) | 800000 (8.000 ₺) | 0 |
| kurs-merkezi | Kurs merkezi | Eğitim | Kurs merkezi | ticari | h-kurs | 7.6 | 15 | `[]` | 300000000 (3.000.000 ₺) | 1500000 (15.000 ₺) | 0 |
| kres | Kreş | Eğitim | Kreş | ticari | h-kres | 12 | 15 | `[{"sku":"toptan-gida","qty":0.1}]` | 400000000 (4.000.000 ₺) | 1200000 (12.000 ₺) | 0 |
| spor-salonu | Spor salonu | Hizmet | Spor salonu | ticari | h-spor | 21 | 10 | `[{"sku":"elektrik","qty":0.0005}]` | 500000000 (5.000.000 ₺) | 1500000 (15.000 ₺) | 0 |
| kuafor | Kuaför | Hizmet | Kuaför salonu | ticari | h-kuafor | 2.9 | 10 | `[{"sku":"kozmetik","qty":0.0003}]` | 150000000 (1.500.000 ₺) | 600000 (6.000 ₺) | 0 |
| temizlik-sirketi | Temizlik şirketi | Hizmet | Temizlik şirketi | ticari | h-temizlik | 1.8 | 15 | `[{"sku":"deterjan","qty":0.002}]` | 250000000 (2.500.000 ₺) | 1200000 (12.000 ₺) | 0 |
| guvenlik-sirketi | Güvenlik şirketi | Hizmet | Özel güvenlik şirketi | ticari | h-guvenlik | 1.6 | 15 | `[]` | 400000000 (4.000.000 ₺) | 2000000 (20.000 ₺) | 0 |
| kitap-yayinevi | Yayınevi | Hizmet | Yayınevi ve matbaa | osb | kitap | 40 | 15 | `[{"sku":"kagit","qty":0.0004}]` | 600000000 (6.000.000 ₺) | 2000000 (20.000 ₺) | 0 |
| oyuncak-fabrikasi | Oyuncak | Hizmet | Oyuncak fabrikası | osb | oyuncak | 19 | 15 | `[{"sku":"plastik-ambalaj","qty":0.0008}]` | 700000000 (7.000.000 ₺) | 2500000 (25.000 ₺) | 0 |

### SKUS — Ürünler / hizmetler (206)

| id | name | unit | basePrice | dailyDemand | importable | service |
|---|---|---|---|---|---|---|
| bugday | Buğday | ton | 900000 (9.000 ₺) | 900 | true | false |
| misir | Mısır | ton | 800000 (8.000 ₺) | 800 | true | false |
| arpa | Arpa | ton | 750000 (7.500 ₺) | 700 | true | false |
| aycicegi | Ayçiçeği | ton | 1800000 (18.000 ₺) | 400 | true | false |
| pamuk | Pamuk | ton | 3000000 (30.000 ₺) | 400 | true | false |
| pancar | Şeker pancarı | ton | 250000 (2.500 ₺) | 2000 | true | false |
| domates | Domates | ton | 1200000 (12.000 ₺) | 600 | true | false |
| patates | Patates | ton | 800000 (8.000 ₺) | 600 | true | false |
| findik | Fındık | ton | 12000000 (120.000 ₺) | 120 | true | false |
| zeytin | Zeytin | ton | 3500000 (35.000 ₺) | 250 | true | false |
| cay-yaprak | Yaş çay yaprağı | ton | 1500000 (15.000 ₺) | 300 | true | false |
| uzum | Üzüm | ton | 2000000 (20.000 ₺) | 300 | true | false |
| elma | Elma | ton | 1400000 (14.000 ₺) | 400 | true | false |
| narenciye | Narenciye | ton | 1200000 (12.000 ₺) | 400 | true | false |
| sebze | Sera sebzesi | ton | 1800000 (18.000 ₺) | 500 | true | false |
| mantar | Kültür mantarı | ton | 6000000 (60.000 ₺) | 80 | true | false |
| cilek | Çilek | ton | 4000000 (40.000 ₺) | 120 | true | false |
| mercimek | Mercimek | ton | 3000000 (30.000 ₺) | 200 | true | false |
| nohut | Nohut | ton | 3200000 (32.000 ₺) | 200 | true | false |
| pirinc | Çeltik/pirinç | ton | 2800000 (28.000 ₺) | 300 | true | false |
| tutun | Tütün yaprağı | ton | 9000000 (90.000 ₺) | 60 | true | false |
| lavanta | Lavanta | ton | 7000000 (70.000 ₺) | 40 | true | false |
| fidan | Fidan | adet | 6000 (60 ₺) | 50000 | true | false |
| cicek | Kesme çiçek | adet | 1500 (15 ₺) | 200000 | true | false |
| visne | Vişne | ton | 3000000 (30.000 ₺) | 150 | true | false |
| kiraz | Kiraz | ton | 6000000 (60.000 ₺) | 120 | true | false |
| kayisi | Kayısı | ton | 4000000 (40.000 ₺) | 150 | true | false |
| antep-fistigi | Antep fıstığı | ton | 50000000 (500.000 ₺) | 30 | true | false |
| gul-cicegi | Yağ gülü çiçeği | ton | 8000000 (80.000 ₺) | 40 | true | false |
| ceviz | Ceviz | ton | 15000000 (150.000 ₺) | 60 | true | false |
| incir | İncir | ton | 5000000 (50.000 ₺) | 100 | true | false |
| nar | Nar | ton | 2000000 (20.000 ₺) | 200 | true | false |
| yem | Hayvan yemi | ton | 1200000 (12.000 ₺) | 1200 | true | false |
| sut | Çiğ süt | ton | 1500000 (15.000 ₺) | 900 | true | false |
| yumurta | Yumurta (koli 360) | koli | 110000 (1.100 ₺) | 8000 | true | false |
| tavuk | Tavuk eti | ton | 7000000 (70.000 ₺) | 300 | true | false |
| kirmizi-et | Kırmızı et | ton | 40000000 (400.000 ₺) | 120 | true | false |
| yun | Yün | ton | 6960000 (69.600 ₺) | 120 | true | false |
| bal | Bal | ton | 30000000 (300.000 ₺) | 40 | true | false |
| balik | Balık | ton | 15000000 (150.000 ₺) | 150 | true | false |
| deri | Ham deri | ton | 5000000 (50.000 ₺) | 120 | true | false |
| tomruk | Tomruk | m³ | 400000 (4.000 ₺) | 3000 | true | false |
| odun | Yakacak odun | ton | 250000 (2.500 ₺) | 1500 | true | false |
| recine | Reçine | ton | 3000000 (30.000 ₺) | 80 | true | false |
| kereste | Kereste | m³ | 928000 (9.280 ₺) | 1500 | true | false |
| mdf | MDF levha | m³ | 1400000 (14.000 ₺) | 1000 | true | false |
| kontrplak | Kontrplak | m³ | 1800000 (18.000 ₺) | 500 | true | false |
| palet | Ahşap palet | adet | 40400 (404 ₺) | 20000 | false | false |
| kagit | Kâğıt | ton | 3000000 (30.000 ₺) | 576 | true | false |
| karton | Karton ambalaj | ton | 3915000 (39.150 ₺) | 500 | false | false |
| pelet | Odun peleti | ton | 600000 (6.000 ₺) | 1008 | true | false |
| kalker | Kalker | ton | 30000 (300 ₺) | 20000 | true | false |
| kil | Kil | ton | 25000 (250 ₺) | 15000 | true | false |
| kum | Kum-çakıl | ton | 40000 (400 ₺) | 40000 | true | false |
| silis | Silis kumu | ton | 50000 (500 ₺) | 5000 | true | false |
| alcitasi | Alçıtaşı | ton | 40000 (400 ₺) | 6000 | true | false |
| mermer | Mermer blok | m³ | 2500000 (25.000 ₺) | 300 | true | false |
| granit | Granit blok | m³ | 3000000 (30.000 ₺) | 205 | true | false |
| demir-cevheri | Demir cevheri | ton | 300000 (3.000 ₺) | 5000 | true | false |
| bakir-cevheri | Bakır cevheri | ton | 450000 (4.500 ₺) | 2952 | true | false |
| komur | Kömür | ton | 500000 (5.000 ₺) | 4000 | true | false |
| bor | Bor | ton | 1500000 (15.000 ₺) | 756 | true | false |
| hurda | Hurda metal | ton | 1200000 (12.000 ₺) | 3000 | true | false |
| aluminyum | Alüminyum külçe | ton | 11000000 (110.000 ₺) | 300 | true | false |
| nafta | Nafta (petrokimya) | ton | 2500000 (25.000 ₺) | 2000 | true | false |
| cimento | Çimento | ton | 350000 (3.500 ₺) | 8640 | true | false |
| hazir-beton | Hazır beton | m³ | 350000 (3.500 ₺) | 10000 | false | false |
| tugla | Tuğla (1000 adet) | paket | 600000 (6.000 ₺) | 2000 | true | false |
| insaat-demiri | İnşaat demiri | ton | 2800000 (28.000 ₺) | 2500 | true | false |
| seramik | Seramik karo | m² | 30000 (300 ₺) | 60000 | true | false |
| cam | Düz cam | m² | 60000 (600 ₺) | 30000 | true | false |
| alci | Alçı | ton | 600000 (6.000 ₺) | 1500 | true | false |
| boya | Boya | ton | 8000000 (80.000 ₺) | 300 | true | false |
| yalitim | Isı yalıtım levhası | m² | 25000 (250 ₺) | 50000 | true | false |
| pvc-pencere | PVC pencere | adet | 900000 (9.000 ₺) | 3000 | false | false |
| prefabrik | Prefabrik ev | adet | 60000000 (600.000 ₺) | 22 | false | false |
| parke | Laminat parke | m² | 45000 (450 ₺) | 30000 | true | false |
| mermer-plaka | Mermer plaka | m² | 150000 (1.500 ₺) | 8000 | true | false |
| agrega | Kırma taş agrega | ton | 45000 (450 ₺) | 30000 | true | false |
| asfalt | Asfalt | ton | 450000 (4.500 ₺) | 3000 | false | false |
| celik | Çelik | ton | 3000000 (30.000 ₺) | 2000 | true | false |
| celik-profil | Çelik profil | ton | 4567500 (45.675 ₺) | 1000 | true | false |
| bakir | Bakır | ton | 31444000 (314.440 ₺) | 149 | true | false |
| kablo | Elektrik kablosu | ton | 47873500 (478.735 ₺) | 80 | true | false |
| aluminyum-profil | Alüminyum profil | ton | 20599500 (205.995 ₺) | 200 | true | false |
| civata | Cıvata-somun | ton | 5000000 (50.000 ₺) | 202 | true | false |
| kimyasal | Temel kimyasal | ton | 3045000 (30.450 ₺) | 1536 | true | false |
| pvc | PVC hammadde | ton | 5298300 (52.983 ₺) | 800 | true | false |
| plastik-ambalaj | Plastik ambalaj | ton | 8450800 (84.508 ₺) | 500 | true | false |
| gubre | Gübre | ton | 3532200 (35.322 ₺) | 1500 | true | false |
| deterjan | Deterjan | ton | 3973800 (39.738 ₺) | 600 | true | false |
| vet-ilac | Veteriner ilacı (1000 kutu) | paket | 6000000 (60.000 ₺) | 187 | true | false |
| kozmetik | Kozmetik (1000 adet) | paket | 5000000 (50.000 ₺) | 150 | true | false |
| lastik | Araç lastiği | adet | 300000 (3.000 ₺) | 6000 | true | false |
| iplik | İplik | ton | 9000000 (90.000 ₺) | 400 | true | false |
| kumas | Kumaş | ton | 15000000 (150.000 ₺) | 300 | true | false |
| denim | Denim kumaş | ton | 17000000 (170.000 ₺) | 150 | true | false |
| tisort | Tişört | adet | 25000 (250 ₺) | 200000 | true | false |
| gomlek | Gömlek | adet | 60000 (600 ₺) | 80000 | true | false |
| kot | Kot pantolon | adet | 90000 (900 ₺) | 80000 | true | false |
| havlu | Havlu | adet | 20000 (200 ₺) | 100000 | true | false |
| hali | Halı | m² | 120000 (1.200 ₺) | 20000 | true | false |
| triko | Triko | adet | 70000 (700 ₺) | 50000 | true | false |
| ev-tekstili | Ev tekstili seti | adet | 300000 (3.000 ₺) | 10000 | true | false |
| is-elbisesi | İş elbisesi | adet | 120000 (1.200 ₺) | 20000 | true | false |
| ayakkabi | Ayakkabı | adet | 150000 (1.500 ₺) | 40000 | true | false |
| canta | Deri çanta | adet | 250000 (2.500 ₺) | 15000 | true | false |
| masa | Masa | adet | 600000 (6.000 ₺) | 5000 | true | false |
| sandalye | Sandalye | adet | 250000 (2.500 ₺) | 15000 | true | false |
| dolap | Gardırop | adet | 1500000 (15.000 ₺) | 3000 | true | false |
| kanepe | Kanepe | adet | 3000000 (30.000 ₺) | 2000 | true | false |
| yatak | Yatak | adet | 1200000 (12.000 ₺) | 4000 | true | false |
| mutfak-dolabi | Mutfak dolabı takımı | adet | 9000000 (90.000 ₺) | 600 | false | false |
| ofis-mobilyasi | Ofis mobilyası seti | adet | 4000000 (40.000 ₺) | 800 | true | false |
| bahce-mobilyasi | Bahçe mobilyası | adet | 800000 (8.000 ₺) | 3000 | true | false |
| kapi | İç kapı | adet | 700000 (7.000 ₺) | 6000 | true | false |
| un | Un | ton | 1696500 (16.965 ₺) | 912 | true | false |
| ekmek | Ekmek (1000 adet) | paket | 1200000 (12.000 ₺) | 600 | false | false |
| makarna | Makarna | ton | 3000000 (30.000 ₺) | 398 | true | false |
| biskuvi | Bisküvi | ton | 6000000 (60.000 ₺) | 200 | true | false |
| seker | Şeker | ton | 2900000 (29.000 ₺) | 1440 | true | false |
| aycicek-yagi | Ayçiçek yağı | ton | 6525000 (65.250 ₺) | 300 | true | false |
| zeytinyagi | Zeytinyağı | ton | 25375000 (253.750 ₺) | 80 | true | false |
| peynir | Peynir | ton | 20000000 (200.000 ₺) | 120 | true | false |
| yogurt | Yoğurt | ton | 4000000 (40.000 ₺) | 400 | false | false |
| salca | Salça | ton | 10440000 (104.400 ₺) | 200 | true | false |
| cips | Cips | ton | 12000000 (120.000 ₺) | 80 | true | false |
| meyve-suyu | Meyve suyu (1000 lt) | paket | 3000000 (30.000 ₺) | 466 | true | false |
| cay | Paket çay | ton | 15000000 (150.000 ₺) | 80 | true | false |
| findik-ezmesi | Fındık ezmesi | ton | 25000000 (250.000 ₺) | 40 | true | false |
| konserve | Konserve | ton | 5000000 (50.000 ₺) | 200 | true | false |
| pekmez | Üzüm pekmezi | ton | 8700000 (87.000 ₺) | 67 | true | false |
| dondurma | Dondurma | ton | 9000000 (90.000 ₺) | 100 | false | false |
| sucuk | Sucuk | ton | 69600000 (696.000 ₺) | 40 | true | false |
| islenmis-tavuk | İşlenmiş tavuk | ton | 13195000 (131.950 ₺) | 120 | true | false |
| mama | Evcil hayvan maması | ton | 7000000 (70.000 ₺) | 150 | true | false |
| bulgur | Bulgur | ton | 2200000 (22.000 ₺) | 300 | true | false |
| pirinc-paket | Paket pirinç | ton | 5278000 (52.780 ₺) | 200 | true | false |
| lokum | Lokum | ton | 12000000 (120.000 ₺) | 40 | true | false |
| cikolata | Çikolata | ton | 20000000 (200.000 ₺) | 62 | true | false |
| kakao | Kakao çekirdeği | ton | 15000000 (150.000 ₺) | 100 | true | false |
| kahve-cekirdegi | Kahve çekirdeği | ton | 18000000 (180.000 ₺) | 100 | true | false |
| kavrulmus-kahve | Kavrulmuş kahve | ton | 37584000 (375.840 ₺) | 40 | true | false |
| su | Şişe su (1000 lt) | paket | 400000 (4.000 ₺) | 3000 | false | false |
| elektrik | Elektrik | MWh | 478500 (4.785 ₺) | 50000 | false | false |
| akaryakit | Akaryakıt (1000 lt) | paket | 4500000 (45.000 ₺) | 2000 | true | false |
| ikinci-el-arac | İkinci el araç | adet | 60000000 (600.000 ₺) | 400 | true | false |
| sifir-arac | Sıfır araç | adet | 120000000 (1.200.000 ₺) | 200 | true | false |
| yedek-parca | Yedek parça seti | adet | 200000 (2.000 ₺) | 20000 | true | false |
| elektronik | Elektronik ürün | adet | 800000 (8.000 ₺) | 20000 | true | false |
| beyaz-esya | Beyaz eşya | adet | 2000000 (20.000 ₺) | 6000 | true | false |
| toptan-gida | Toptan gıda kolisi | koli | 150000 (1.500 ₺) | 40000 | true | false |
| kitap | Kitap | adet | 15000 (150 ₺) | 60000 | true | false |
| oyuncak | Oyuncak | adet | 40000 (400 ₺) | 40000 | true | false |
| ilac | Beşeri ilaç (kutu) | adet | 15000 (150 ₺) | 100000 | true | false |
| mucevher | Mücevher | adet | 2500000 (25.000 ₺) | 800 | true | false |
| altin | Altın (gram) | adet | 300000 (3.000 ₺) | 20000 | true | false |
| h-arac-kiralama | Araç kiralama günü | hizmet | 150000 (1.500 ₺) | 6000 | false | true |
| h-oto-servis | Oto servis işi | hizmet | 350000 (3.500 ₺) | 3000 | false | true |
| h-oto-yikama | Oto yıkama | hizmet | 30000 (300 ₺) | 20000 | false | true |
| h-otopark | Otopark günü | hizmet | 20000 (200 ₺) | 30000 | false | true |
| h-nakliye | Nakliye seferi | hizmet | 1200000 (12.000 ₺) | 2000 | false | true |
| h-depo | Depo kira (palet/gün) | hizmet | 3000 (30 ₺) | 200000 | false | true |
| h-kurye | Kurye teslimatı | hizmet | 9000 (90 ₺) | 100000 | false | true |
| h-otel | Otel oda-gece | hizmet | 350000 (3.500 ₺) | 8000 | false | true |
| h-pansiyon | Pansiyon oda-gece | hizmet | 150000 (1.500 ₺) | 6000 | false | true |
| h-restoran | Restoran menüsü | hizmet | 60000 (600 ₺) | 40000 | false | true |
| h-kafe | Kafe siparişi | hizmet | 15000 (150 ₺) | 100000 | false | true |
| h-catering | Catering tabldot | hizmet | 18000 (180 ₺) | 60000 | false | true |
| h-yazilim | Yazılım projesi saati | hizmet | 200000 (2.000 ₺) | 8000 | false | true |
| h-oyun | Oyun satışı | hizmet | 30000 (300 ₺) | 40000 | false | true |
| h-veri | Veri merkezi sunucu-günü | hizmet | 208200 (2.082 ₺) | 21120 | false | true |
| h-eticaret | E-ticaret siparişi | hizmet | 12000 (120 ₺) | 100000 | false | true |
| h-reklam | Reklam kampanyası | hizmet | 2500000 (25.000 ₺) | 400 | false | true |
| h-vet | Veteriner muayenesi | hizmet | 80000 (800 ₺) | 6000 | false | true |
| h-eczane | Eczane reçetesi | hizmet | 26100 (261 ₺) | 40000 | false | true |
| h-klinik | Poliklinik muayenesi | hizmet | 120000 (1.200 ₺) | 8000 | false | true |
| h-kurs | Kurs öğrenci-günü | hizmet | 40000 (400 ₺) | 10000 | false | true |
| h-kres | Kreş çocuk-günü | hizmet | 50000 (500 ₺) | 8000 | false | true |
| h-spor | Spor salonu girişi | hizmet | 15000 (150 ₺) | 30000 | false | true |
| h-kuafor | Kuaför hizmeti | hizmet | 40000 (400 ₺) | 30000 | false | true |
| h-temizlik | Temizlik hizmeti | hizmet | 150000 (1.500 ₺) | 8000 | false | true |
| h-guvenlik | Güvenlik vardiyası | hizmet | 250000 (2.500 ₺) | 4000 | false | true |
| h-emlak | Emlak komisyonu | hizmet | 4000000 (40.000 ₺) | 200 | false | true |
| h-mimarlik | Mimari proje | hizmet | 15000000 (150.000 ₺) | 40 | false | true |
| h-hafriyat | Hafriyat kamyon-seferi | hizmet | 400000 (4.000 ₺) | 6000 | false | true |
| h-vinc | Vinç kiralama günü | hizmet | 1800000 (18.000 ₺) | 800 | false | true |
| h-iskele | İskele kiralama m²-gün | hizmet | 1500 (15 ₺) | 200000 | false | true |
| h-tur | Tur paketi | hizmet | 600000 (6.000 ₺) | 3000 | false | true |
| h-sinema | Sinema bileti | hizmet | 25000 (250 ₺) | 40000 | false | true |
| h-dugun | Düğün salonu organizasyonu | hizmet | 15000000 (150.000 ₺) | 60 | false | true |
| h-akaryakit | Akaryakıt satışı (1000 lt) | hizmet | 6525000 (65.250 ₺) | 1500 | false | true |
| h-market | Market sepeti | hizmet | 65300 (653 ₺) | 200000 | false | true |
| h-magaza | Mağaza satışı | hizmet | 208800 (2.088 ₺) | 60000 | false | true |
| h-galeri | Galeriden araç satışı | hizmet | 104400000 (1.044.000 ₺) | 300 | false | true |
| h-bayi | Bayiden sıfır araç | hizmet | 208800000 (2.088.000 ₺) | 150 | false | true |
| h-mobilya-magaza | Mobilya mağazası satışı | hizmet | 2500000 (25.000 ₺) | 3000 | false | true |
| h-petshop | Pet shop satışı | hizmet | 90000 (900 ₺) | 15000 | false | true |
| h-kitabevi | Kitabevi satışı | hizmet | 24000 (240 ₺) | 40000 | false | true |
| h-kuyumcu | Kuyumcu satışı | hizmet | 4698000 (46.980 ₺) | 900 | false | true |
| h-hastane | Özel hastane hasta-günü | hizmet | 900000 (9.000 ₺) | 3000 | false | true |
| h-pastane | Pastane satışı | hizmet | 35000 (350 ₺) | 60000 | false | true |
| h-dis | Diş tedavisi | hizmet | 300000 (3.000 ₺) | 6000 | false | true |
| h-musavirlik | Mali müşavirlik (aylık defter) | hizmet | 800000 (8.000 ₺) | 2500 | false | true |
| h-beyaz-esya-bayi | Beyaz eşya bayi satışı | hizmet | 3480000 (34.800 ₺) | 4000 | false | true |
| h-elektronik-magaza | Elektronik mağazası satışı | hizmet | 1392000 (13.920 ₺) | 16000 | false | true |

### DISTRICTS — Semtler / ilçe şablonları (332)

| id | cityId | name | type | saleM2 | landM2 | buildM2 | rentYield | kaks | taks | maxFloors | groundRisk | demand | zoning | blurb |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ist-merkez | ist | Merkeztepe | merkez | 9200000 | 3800000 | 1550000 | 0.045 | 2.4 | 0.45 | 8 | 2 | 0.9 | karma | Prestijli merkez, yüksek bütçeli alıcılar, pahalı arsa. |
| ist-sahil | ist | Sahilkent | sahil | 6800000 | 2400000 | 1480000 | 0.05 | 1.6 | 0.35 | 6 | 3 | 1 | konut | Deniz manzarası, zemin riski yüksek, güçlü talep. |
| ist-yeni | ist | Yenivadi | yeni | 3530000 | 670000 | 1390000 | 0.058 | 1.5 | 0.4 | 4 | 1 | 1.1 | konut | Yeni gelişen konut bölgesi; ilk proje için uygun. |
| ist-sanayi | ist | Demirhavza | sanayi | 2100000 | 420000 | 1100000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik; konut yapılamaz (fabrikalar A5 fazında). |
| ist-uni | ist | Kampüsyolu | universite | 3100000 | 720000 | 1360000 | 0.072 | 1.8 | 0.4 | 5 | 1 | 1.05 | konut | Öğrenci ve genç çalışan; 1+1 talebi güçlü, kira getirisi yüksek. |
| ist-eski | ist | Çarşıiçi | eski | 3000000 | 900000 | 1420000 | 0.06 | 2 | 0.5 | 5 | 2 | 0.95 | karma | Eski yoğun yapılaşma; dönüşüm potansiyeli (kentsel dönüşüm A6). |
| ist-orman | ist | Ormanyaka | orman | 4500000 | 1050000 | 1450000 | 0.04 | 0.8 | 0.3 | 3 | 1 | 0.85 | konut | Yeşil alan kenarı; düşük yoğunluk, villa ve sıra ev. |
| ist-aks | ist | Metro Aksı | aks | 4100000 | 980000 | 1400000 | 0.055 | 2 | 0.4 | 6 | 2 | 1 | konut | Ulaşım aksı; çalışanlar için erişim avantajı. |
| baku-merkez | baku | Sahilboyu | merkez | 5600000 | 2080000 | 1275000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| baku-sahil | baku | Yeni Şehir | sahil | 4160000 | 1280000 | 1232500 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| baku-yeni | baku | Eski Kale | yeni | 2880000 | 576000 | 1173000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| baku-sanayi | baku | Sanayi Ovası | sanayi | 1680000 | 336000 | 935000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| tiflis-merkez | tiflis | Nehir Kıyısı | merkez | 5250000 | 1950000 | 1200000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| tiflis-sahil | tiflis | Yeni Vadi | sahil | 3900000 | 1200000 | 1160000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| tiflis-yeni | tiflis | Tarihi Çarşı | yeni | 2700000 | 540000 | 1104000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| tiflis-sanayi | tiflis | Lojistik Bölgesi | sanayi | 1575000 | 315000 | 880000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| sofya-merkez | sofya | Merkez Bulvar | merkez | 6300000 | 2340000 | 1425000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| sofya-sahil | sofya | Dağ Eteği | sahil | 4680000 | 1440000 | 1377500 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| sofya-yeni | sofya | Yeşil Banliyö | yeni | 3240000 | 648000 | 1311000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| sofya-sanayi | sofya | Sanayi Zonu | sanayi | 1890000 | 378000 | 1045000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| bukres-merkez | bukres | Merkez Meydan | merkez | 7700000 | 2860000 | 1575000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| bukres-sahil | bukres | Göl Kenarı | sahil | 5720000 | 1760000 | 1522500 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| bukres-yeni | bukres | Yeni Konut | yeni | 3960000 | 792000 | 1449000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| bukres-sanayi | bukres | Sanayi Parkı | sanayi | 2310000 | 462000 | 1155000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| atina-merkez | atina | Tarihi Merkez | merkez | 9800000 | 3640000 | 1800000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| atina-sahil | atina | Kıyı Şeridi | sahil | 7280000 | 2240000 | 1740000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| atina-yeni | atina | Kuzey Banliyö | yeni | 5040000 | 1008000 | 1656000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| atina-sanayi | atina | Liman Sanayi | sanayi | 2940000 | 588000 | 1320000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| almati-merkez | almati | Merkez | merkez | 5950000 | 2210000 | 1275000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| almati-sahil | almati | Dağ Yamacı | sahil | 4420000 | 1360000 | 1232500 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| almati-yeni | almati | Yeni Mahalle | yeni | 3060000 | 612000 | 1173000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| almati-sanayi | almati | Sanayi Bölgesi | sanayi | 1785000 | 357000 | 935000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| taskent-merkez | taskent | Merkez | merkez | 4900000 | 1820000 | 1125000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| taskent-sahil | taskent | Kanal Boyu | sahil | 3640000 | 1120000 | 1087500 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| taskent-yeni | taskent | Yeni Şehir | yeni | 2520000 | 504000 | 1035000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| taskent-sanayi | taskent | Sanayi Bölgesi | sanayi | 1470000 | 294000 | 825000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| kahire-merkez | kahire | Nil Kıyısı | merkez | 4550000 | 1690000 | 1050000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| kahire-sahil | kahire | Yeni Başkent | sahil | 3380000 | 1040000 | 1015000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| kahire-yeni | kahire | Tarihi Kahire | yeni | 2340000 | 468000 | 966000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| kahire-sanayi | kahire | Sanayi Şehri | sanayi | 1365000 | 273000 | 770000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| kazablan-merkez | kazablan | Merkez | merkez | 5250000 | 1950000 | 1125000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| kazablan-sahil | kazablan | Okyanus Kıyısı | sahil | 3900000 | 1200000 | 1087500 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| kazablan-yeni | kazablan | Yeni Konut | yeni | 2700000 | 540000 | 1035000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| kazablan-sanayi | kazablan | Liman Sanayi | sanayi | 1575000 | 315000 | 825000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| ber-merkez | ber | Mittepark | merkez | 21700000 | 8060000 | 3900000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| ber-sahil | ber | Seeufer | sahil | 16120000 | 4960000 | 3770000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| ber-yeni | ber | Neuwald | yeni | 11160000 | 2232000 | 3588000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| ber-sanayi | ber | Industriehof | sanayi | 6510000 | 1302000 | 2860000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| amsterda-merkez | amsterda | Kanallar | merkez | 25200000 | 9360000 | 4200000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| amsterda-sahil | amsterda | Liman Kıyısı | sahil | 18720000 | 5760000 | 4060000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| amsterda-yeni | amsterda | Yeni Polder | yeni | 12960000 | 2592000 | 3864000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| amsterda-sanayi | amsterda | Lojistik Park | sanayi | 7560000 | 1512000 | 3080000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| viyana-merkez | viyana | İç Şehir | merkez | 22400000 | 8320000 | 4050000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| viyana-sahil | viyana | Tuna Kıyısı | sahil | 16640000 | 5120000 | 3915000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| viyana-yeni | viyana | Yeni Banliyö | yeni | 11520000 | 2304000 | 3726000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| viyana-sanayi | viyana | Sanayi Bölgesi | sanayi | 6720000 | 1344000 | 2970000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| varsova-merkez | varsova | Merkez | merkez | 11200000 | 4160000 | 2250000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| varsova-sahil | varsova | Vistül Kıyısı | sahil | 8320000 | 2560000 | 2175000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| varsova-yeni | varsova | Yeni Konut | yeni | 5760000 | 1152000 | 2070000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| varsova-sanayi | varsova | Sanayi Bölgesi | sanayi | 3360000 | 672000 | 1650000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| milano-merkez | milano | Duomo | merkez | 21000000 | 7800000 | 3750000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| milano-sahil | milano | Navigli | sahil | 15600000 | 4800000 | 3625000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| milano-yeni | milano | Yeni Porta | yeni | 10800000 | 2160000 | 3450000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| milano-sanayi | milano | Sanayi Bölgesi | sanayi | 6300000 | 1260000 | 2750000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| madrid-merkez | madrid | Merkez | merkez | 18200000 | 6760000 | 3300000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| madrid-sahil | madrid | Park Kıyısı | sahil | 13520000 | 4160000 | 3190000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| madrid-yeni | madrid | Yeni Kuzey | yeni | 9360000 | 1872000 | 3036000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| madrid-sanayi | madrid | Sanayi Güney | sanayi | 5460000 | 1092000 | 2420000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| paris-merkez | paris | Merkez Bulvar | merkez | 29400000 | 10920000 | 4500000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| paris-sahil | paris | Nehir Kıyısı | sahil | 21840000 | 6720000 | 4350000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| paris-yeni | paris | Yeni Banliyö | yeni | 15120000 | 3024000 | 4140000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| paris-sanayi | paris | Sanayi Bölgesi | sanayi | 8820000 | 1764000 | 3300000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| dubai-merkez | dubai | Marina | merkez | 23800000 | 8840000 | 3000000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| dubai-sahil | dubai | Kumsal Hattı | sahil | 17680000 | 5440000 | 2900000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| dubai-yeni | dubai | Çöl Vahası | yeni | 12240000 | 2448000 | 2760000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| dubai-sanayi | dubai | Serbest Bölge | sanayi | 7140000 | 1428000 | 2200000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| riyad-merkez | riyad | Merkez | merkez | 15400000 | 5720000 | 2550000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| riyad-sahil | riyad | Vadi | sahil | 11440000 | 3520000 | 2465000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| riyad-yeni | riyad | Yeni Kuzey | yeni | 7920000 | 1584000 | 2346000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| riyad-sanayi | riyad | Sanayi Şehri | sanayi | 4620000 | 924000 | 1870000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| doha-merkez | doha | Körfez Kıyısı | merkez | 19600000 | 7280000 | 2850000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| doha-sahil | doha | İnci Adası | sahil | 14560000 | 4480000 | 2755000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| doha-yeni | doha | Yeni Doha | yeni | 10080000 | 2016000 | 2622000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| doha-sanayi | doha | Sanayi Bölgesi | sanayi | 5880000 | 1176000 | 2090000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| londra-merkez | londra | City | merkez | 39200000 | 14560000 | 5400000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| londra-sahil | londra | Thames Kıyısı | sahil | 29120000 | 8960000 | 5220000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| londra-yeni | londra | Yeni Doğu | yeni | 20160000 | 4032000 | 4968000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| londra-sanayi | londra | Sanayi Kıyısı | sanayi | 11760000 | 2352000 | 3960000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| zurih-merkez | zurih | Göl Kıyısı | merkez | 44800000 | 16640000 | 6300000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| zurih-sahil | zurih | Eski Şehir | sahil | 33280000 | 10240000 | 6090000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| zurih-yeni | zurih | Yamaç Konutları | yeni | 23040000 | 4608000 | 5796000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| zurih-sanayi | zurih | Sanayi Vadisi | sanayi | 13440000 | 2688000 | 4620000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| newyork-merkez | newyork | Midtown | merkez | 42000000 | 15600000 | 5700000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| newyork-sahil | newyork | Nehir Kıyısı | sahil | 31200000 | 9600000 | 5510000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| newyork-yeni | newyork | Yeni Banliyö | yeni | 21600000 | 4320000 | 5244000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| newyork-sanayi | newyork | Sanayi Limanı | sanayi | 12600000 | 2520000 | 4180000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| toronto-merkez | toronto | Merkez | merkez | 28000000 | 10400000 | 4500000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| toronto-sahil | toronto | Göl Kıyısı | sahil | 20800000 | 6400000 | 4350000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| toronto-yeni | toronto | Yeni Kuzey | yeni | 14400000 | 2880000 | 4140000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| toronto-sanayi | toronto | Sanayi Batı | sanayi | 8400000 | 1680000 | 3300000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| saopaulo-merkez | saopaulo | Paulista | merkez | 9800000 | 3640000 | 1950000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| saopaulo-sahil | saopaulo | Park Kıyısı | sahil | 7280000 | 2240000 | 1885000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| saopaulo-yeni | saopaulo | Yeni Güney | yeni | 5040000 | 1008000 | 1794000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| saopaulo-sanayi | saopaulo | Sanayi ABC | sanayi | 2940000 | 588000 | 1430000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| meksiko-merkez | meksiko | Merkez | merkez | 9100000 | 3380000 | 1800000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| meksiko-sahil | meksiko | Park Çevresi | sahil | 6760000 | 2080000 | 1740000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| meksiko-yeni | meksiko | Yeni Güney | yeni | 4680000 | 936000 | 1656000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| meksiko-sanayi | meksiko | Sanayi Kuzey | sanayi | 2730000 | 546000 | 1320000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| sanghay-merkez | sanghay | Bund | merkez | 22400000 | 8320000 | 2400000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| sanghay-sahil | sanghay | Nehir Doğusu | sahil | 16640000 | 5120000 | 2320000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| sanghay-yeni | sanghay | Yeni Bölge | yeni | 11520000 | 2304000 | 2208000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| sanghay-sanayi | sanghay | Serbest Ticaret Bölgesi | sanayi | 6720000 | 1344000 | 1760000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| tokyo-merkez | tokyo | Merkez | merkez | 26600000 | 9880000 | 4500000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| tokyo-sahil | tokyo | Körfez Kıyısı | sahil | 19760000 | 6080000 | 4350000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| tokyo-yeni | tokyo | Batı Banliyö | yeni | 13680000 | 2736000 | 4140000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| tokyo-sanayi | tokyo | Sanayi Körfezi | sanayi | 7980000 | 1596000 | 3300000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| seul-merkez | seul | Gangnam | merkez | 25200000 | 9360000 | 3900000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| seul-sahil | seul | Nehir Kıyısı | sahil | 18720000 | 5760000 | 3770000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| seul-yeni | seul | Yeni Şehir | yeni | 12960000 | 2592000 | 3588000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| seul-sanayi | seul | Sanayi Kompleksi | sanayi | 7560000 | 1512000 | 2860000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| sidney-merkez | sidney | Liman | merkez | 30800000 | 11440000 | 5100000 | 0.045 | 2.2 | 0.45 | 7 | 2 | 0.95 | karma | Şehir merkezi; prestijli ve pahalı. |
| sidney-sahil | sidney | Plaj Hattı | sahil | 22880000 | 7040000 | 4930000 | 0.05 | 1.6 | 0.38 | 6 | 2 | 1 | konut | Su kıyısı konut bölgesi. |
| sidney-yeni | sidney | Batı Banliyö | yeni | 15840000 | 3168000 | 4692000 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; yeni şube için en uygun başlangıç. |
| sidney-sanayi | sidney | Sanayi Bölgesi | sanayi | 9240000 | 1848000 | 3740000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Sanayi ve lojistik bölgesi; fabrikalar için. |
| tr01-merkez | tr01 | Adana Merkez | merkez | 4222200 | 811259 | 1298620 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr01-yeni | tr01 | Adana Yenişehir | yeni | 2451600 | 258128 | 1235928 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr01-sanayi | tr01 | Adana Organize Sanayi | sanayi | 1430100 | 147502 | 985160 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr02-merkez | tr02 | Adıyaman Merkez | merkez | 3744800 | 508926 | 1262080 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr02-yeni | tr02 | Adıyaman Yenişehir | yeni | 2174400 | 161931 | 1201152 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr03-merkez | tr03 | Afyonkarahisar Merkez | merkez | 3915300 | 614771 | 1275130 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr03-yeni | tr03 | Afyonkarahisar Yenişehir | yeni | 2273400 | 195609 | 1213572 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr03-sanayi | tr03 | Afyonkarahisar Organize Sanayi | sanayi | 1326150 | 111777 | 967340 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr04-merkez | tr04 | Ağrı Merkez | merkez | 3608400 | 426251 | 1251640 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr04-yeni | tr04 | Ağrı Yenişehir | yeni | 2095200 | 135625 | 1191216 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr04-sanayi | tr04 | Ağrı Organize Sanayi | sanayi | 1222200 | 77500 | 949520 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr05-merkez | tr05 | Amasya Merkez | merkez | 3813000 | 550950 | 1267300 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr05-yeni | tr05 | Amasya Yenişehir | yeni | 2214000 | 175302 | 1206120 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr06-merkez | tr06 | Ankara Merkez | merkez | 4904200 | 1269618 | 1350820 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr06-yeni | tr06 | Ankara Yenişehir | yeni | 2847600 | 403969 | 1285608 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr06-sanayi | tr06 | Ankara Organize Sanayi | sanayi | 1661100 | 230840 | 1024760 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr06-universite | tr06 | Ankara Kampüs | universite | 3322200 | 519389 | 1304240 | 0.065 | 1.4 | 0.38 | 5 | 2 | 1 | konut | Üniversite çevresi; küçük dairelere talep yüksek. |
| tr06-eski | tr06 | Ankara Tarihi Çarşı | eski | 3164000 | 692519 | 1397400 | 0.06 | 1.2 | 0.5 | 4 | 2 | 0.95 | karma | Eski şehir dokusu; kat sınırı düşük. |
| tr07-merkez | tr07 | Antalya Merkez | merkez | 5586200 | 1751091 | 1403020 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr07-yeni | tr07 | Antalya Yenişehir | yeni | 3243600 | 557165 | 1335288 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr07-sanayi | tr07 | Antalya Organize Sanayi | sanayi | 1892100 | 318380 | 1064360 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr07-sahil | tr07 | Antalya Sahil | sahil | 4865400 | 1193925 | 1354640 | 0.052 | 1.4 | 0.38 | 5 | 2 | 1 | konut | Deniz kenarı; manzaralı daireler. |
| tr08-merkez | tr08 | Artvin Merkez | merkez | 3813000 | 550950 | 1267300 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr08-yeni | tr08 | Artvin Yenişehir | yeni | 2214000 | 175302 | 1206120 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr09-merkez | tr09 | Aydın Merkez | merkez | 4495000 | 991376 | 1319500 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr09-yeni | tr09 | Aydın Yenişehir | yeni | 2610000 | 315438 | 1255800 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr10-merkez | tr10 | Balıkesir Merkez | merkez | 4324500 | 878248 | 1306450 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr10-yeni | tr10 | Balıkesir Yenişehir | yeni | 2511000 | 279442 | 1243380 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr10-sanayi | tr10 | Balıkesir Organize Sanayi | sanayi | 1464750 | 159681 | 991100 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr11-merkez | tr11 | Bilecik Merkez | merkez | 3813000 | 550950 | 1267300 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr11-yeni | tr11 | Bilecik Yenişehir | yeni | 2214000 | 175302 | 1206120 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr12-merkez | tr12 | Bingöl Merkez | merkez | 3608400 | 426251 | 1251640 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr12-yeni | tr12 | Bingöl Yenişehir | yeni | 2095200 | 135625 | 1191216 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr13-merkez | tr13 | Bitlis Merkez | merkez | 3608400 | 426251 | 1251640 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr13-yeni | tr13 | Bitlis Yenişehir | yeni | 2095200 | 135625 | 1191216 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr14-merkez | tr14 | Bolu Merkez | merkez | 4085800 | 723059 | 1288180 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr14-yeni | tr14 | Bolu Yenişehir | yeni | 2372400 | 230064 | 1225992 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr15-merkez | tr15 | Burdur Merkez | merkez | 3813000 | 550950 | 1267300 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr15-yeni | tr15 | Burdur Yenişehir | yeni | 2214000 | 175302 | 1206120 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr16-merkez | tr16 | Bursa Merkez | merkez | 4767800 | 1175885 | 1340380 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr16-yeni | tr16 | Bursa Yenişehir | yeni | 2768400 | 374145 | 1275672 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr16-sanayi | tr16 | Bursa Organize Sanayi | sanayi | 1614900 | 213797 | 1016840 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr17-merkez | tr17 | Çanakkale Merkez | merkez | 4495000 | 991376 | 1319500 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr17-yeni | tr17 | Çanakkale Yenişehir | yeni | 2610000 | 315438 | 1255800 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr17-sanayi | tr17 | Çanakkale Organize Sanayi | sanayi | 1522500 | 180250 | 1001000 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr18-merkez | tr18 | Çankırı Merkez | merkez | 3676600 | 467350 | 1256860 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr18-yeni | tr18 | Çankırı Yenişehir | yeni | 2134800 | 148702 | 1196184 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr19-merkez | tr19 | Çorum Merkez | merkez | 3778900 | 529883 | 1264690 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr19-yeni | tr19 | Çorum Yenişehir | yeni | 2194200 | 168599 | 1203636 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr19-sanayi | tr19 | Çorum Organize Sanayi | sanayi | 1279950 | 96342 | 959420 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr20-merkez | tr20 | Denizli Merkez | merkez | 4154000 | 766993 | 1293400 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr20-yeni | tr20 | Denizli Yenişehir | yeni | 2412000 | 244043 | 1230960 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr20-sanayi | tr20 | Denizli Organize Sanayi | sanayi | 1407000 | 139453 | 981200 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr21-merkez | tr21 | Diyarbakır Merkez | merkez | 3881200 | 593397 | 1272520 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr21-yeni | tr21 | Diyarbakır Yenişehir | yeni | 2253600 | 188808 | 1211088 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr21-sanayi | tr21 | Diyarbakır Organize Sanayi | sanayi | 1314600 | 107890 | 965360 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr22-merkez | tr22 | Edirne Merkez | merkez | 4085800 | 723059 | 1288180 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr22-yeni | tr22 | Edirne Yenişehir | yeni | 2372400 | 230064 | 1225992 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr23-merkez | tr23 | Elazığ Merkez | merkez | 3813000 | 550950 | 1267300 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr23-yeni | tr23 | Elazığ Yenişehir | yeni | 2214000 | 175302 | 1206120 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr23-sanayi | tr23 | Elazığ Organize Sanayi | sanayi | 1291500 | 100173 | 961400 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr24-merkez | tr24 | Erzincan Merkez | merkez | 3710700 | 488080 | 1259470 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr24-yeni | tr24 | Erzincan Yenişehir | yeni | 2154600 | 155298 | 1198668 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr24-sanayi | tr24 | Erzincan Organize Sanayi | sanayi | 1256850 | 88742 | 955460 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr25-merkez | tr25 | Erzurum Merkez | merkez | 3813000 | 550950 | 1267300 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr25-yeni | tr25 | Erzurum Yenişehir | yeni | 2214000 | 175302 | 1206120 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr25-sanayi | tr25 | Erzurum Organize Sanayi | sanayi | 1291500 | 100173 | 961400 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr25-universite | tr25 | Erzurum Kampüs | universite | 2583000 | 225389 | 1223600 | 0.065 | 1.4 | 0.38 | 5 | 2 | 1 | konut | Üniversite çevresi; küçük dairelere talep yüksek. |
| tr25-eski | tr25 | Erzurum Tarihi Çarşı | eski | 2460000 | 300518 | 1311000 | 0.06 | 1.2 | 0.5 | 4 | 2 | 0.95 | karma | Eski şehir dokusu; kat sınırı düşük. |
| tr26-merkez | tr26 | Eskişehir Merkez | merkez | 4324500 | 878248 | 1306450 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr26-yeni | tr26 | Eskişehir Yenişehir | yeni | 2511000 | 279442 | 1243380 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr26-sanayi | tr26 | Eskişehir Organize Sanayi | sanayi | 1464750 | 159681 | 991100 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr27-merkez | tr27 | Gaziantep Merkez | merkez | 4085800 | 723059 | 1288180 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr27-yeni | tr27 | Gaziantep Yenişehir | yeni | 2372400 | 230064 | 1225992 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr28-merkez | tr28 | Giresun Merkez | merkez | 3881200 | 593397 | 1272520 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr28-yeni | tr28 | Giresun Yenişehir | yeni | 2253600 | 188808 | 1211088 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr29-merkez | tr29 | Gümüşhane Merkez | merkez | 3608400 | 426251 | 1251640 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr29-yeni | tr29 | Gümüşhane Yenişehir | yeni | 2095200 | 135625 | 1191216 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr30-merkez | tr30 | Hakkari Merkez | merkez | 3540200 | 385664 | 1246420 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr30-yeni | tr30 | Hakkari Yenişehir | yeni | 2055600 | 122711 | 1186248 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr31-merkez | tr31 | Hatay Merkez | merkez | 4017600 | 679470 | 1282960 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr31-yeni | tr31 | Hatay Yenişehir | yeni | 2332800 | 216195 | 1221024 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr32-merkez | tr32 | Isparta Merkez | merkez | 3915300 | 614771 | 1275130 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr32-yeni | tr32 | Isparta Yenişehir | yeni | 2273400 | 195609 | 1213572 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr32-sanayi | tr32 | Isparta Organize Sanayi | sanayi | 1326150 | 111777 | 967340 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr33-merkez | tr33 | Mersin Merkez | merkez | 4426800 | 945911 | 1314280 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr33-yeni | tr33 | Mersin Yenişehir | yeni | 2570400 | 300972 | 1250832 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr33-sanayi | tr33 | Mersin Organize Sanayi | sanayi | 1499400 | 171984 | 997040 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr35-merkez | tr35 | İzmir Merkez | merkez | 5586200 | 1751091 | 1403020 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr35-yeni | tr35 | İzmir Yenişehir | yeni | 3243600 | 557165 | 1335288 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr35-sanayi | tr35 | İzmir Organize Sanayi | sanayi | 1892100 | 318380 | 1064360 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr36-merkez | tr36 | Kars Merkez | merkez | 3608400 | 426251 | 1251640 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr36-yeni | tr36 | Kars Yenişehir | yeni | 2095200 | 135625 | 1191216 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr36-sanayi | tr36 | Kars Organize Sanayi | sanayi | 1222200 | 77500 | 949520 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr37-merkez | tr37 | Kastamonu Merkez | merkez | 3744800 | 508926 | 1262080 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr37-yeni | tr37 | Kastamonu Yenişehir | yeni | 2174400 | 161931 | 1201152 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr37-sanayi | tr37 | Kastamonu Organize Sanayi | sanayi | 1268400 | 92532 | 957440 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr38-merkez | tr38 | Kayseri Merkez | merkez | 4154000 | 766993 | 1293400 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr38-yeni | tr38 | Kayseri Yenişehir | yeni | 2412000 | 244043 | 1230960 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr38-sanayi | tr38 | Kayseri Organize Sanayi | sanayi | 1407000 | 139453 | 981200 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr38-universite | tr38 | Kayseri Kampüs | universite | 2814000 | 313770 | 1248800 | 0.065 | 1.4 | 0.38 | 5 | 2 | 1 | konut | Üniversite çevresi; küçük dairelere talep yüksek. |
| tr39-merkez | tr39 | Kırklareli Merkez | merkez | 4085800 | 723059 | 1288180 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr39-yeni | tr39 | Kırklareli Yenişehir | yeni | 2372400 | 230064 | 1225992 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr40-merkez | tr40 | Kırşehir Merkez | merkez | 3676600 | 467350 | 1256860 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr40-yeni | tr40 | Kırşehir Yenişehir | yeni | 2134800 | 148702 | 1196184 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr41-merkez | tr41 | Kocaeli Merkez | merkez | 4836000 | 1222634 | 1345600 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr41-yeni | tr41 | Kocaeli Yenişehir | yeni | 2808000 | 389020 | 1280640 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr42-merkez | tr42 | Konya Merkez | merkez | 4154000 | 766993 | 1293400 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr42-yeni | tr42 | Konya Yenişehir | yeni | 2412000 | 244043 | 1230960 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr42-sanayi | tr42 | Konya Organize Sanayi | sanayi | 1407000 | 139453 | 981200 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr42-universite | tr42 | Konya Kampüs | universite | 2814000 | 313770 | 1248800 | 0.065 | 1.4 | 0.38 | 5 | 2 | 1 | konut | Üniversite çevresi; küçük dairelere talep yüksek. |
| tr42-eski | tr42 | Konya Tarihi Çarşı | eski | 2680000 | 418360 | 1338000 | 0.06 | 1.2 | 0.5 | 4 | 2 | 0.95 | karma | Eski şehir dokusu; kat sınırı düşük. |
| tr42-orman | tr42 | Konya Bağevleri | orman | 3082000 | 278907 | 1382600 | 0.045 | 0.6 | 0.25 | 3 | 1 | 0.85 | konut | Yeşil, sakin villa bölgesi. |
| tr43-merkez | tr43 | Kütahya Merkez | merkez | 3813000 | 550950 | 1267300 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr43-yeni | tr43 | Kütahya Yenişehir | yeni | 2214000 | 175302 | 1206120 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr43-sanayi | tr43 | Kütahya Organize Sanayi | sanayi | 1291500 | 100173 | 961400 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr44-merkez | tr44 | Malatya Merkez | merkez | 3813000 | 550950 | 1267300 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr44-yeni | tr44 | Malatya Yenişehir | yeni | 2214000 | 175302 | 1206120 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr44-sanayi | tr44 | Malatya Organize Sanayi | sanayi | 1291500 | 100173 | 961400 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr45-merkez | tr45 | Manisa Merkez | merkez | 4154000 | 766993 | 1293400 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr45-yeni | tr45 | Manisa Yenişehir | yeni | 2412000 | 244043 | 1230960 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr45-sanayi | tr45 | Manisa Organize Sanayi | sanayi | 1407000 | 139453 | 981200 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr46-merkez | tr46 | Kahramanmaraş Merkez | merkez | 3813000 | 550950 | 1267300 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr46-yeni | tr46 | Kahramanmaraş Yenişehir | yeni | 2214000 | 175302 | 1206120 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr46-sanayi | tr46 | Kahramanmaraş Organize Sanayi | sanayi | 1291500 | 100173 | 961400 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr47-merkez | tr47 | Mardin Merkez | merkez | 3744800 | 508926 | 1262080 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr47-yeni | tr47 | Mardin Yenişehir | yeni | 2174400 | 161931 | 1201152 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr47-sanayi | tr47 | Mardin Organize Sanayi | sanayi | 1268400 | 92532 | 957440 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr48-merkez | tr48 | Muğla Merkez | merkez | 6370500 | 2326968 | 1463050 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr48-yeni | tr48 | Muğla Yenişehir | yeni | 3699000 | 740399 | 1392420 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr48-sanayi | tr48 | Muğla Organize Sanayi | sanayi | 2157750 | 423085 | 1109900 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr49-merkez | tr49 | Muş Merkez | merkez | 3540200 | 385664 | 1246420 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr49-yeni | tr49 | Muş Yenişehir | yeni | 2055600 | 122711 | 1186248 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr50-merkez | tr50 | Nevşehir Merkez | merkez | 3949400 | 636244 | 1277740 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr50-yeni | tr50 | Nevşehir Yenişehir | yeni | 2293200 | 202441 | 1216056 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr51-merkez | tr51 | Niğde Merkez | merkez | 3676600 | 467350 | 1256860 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr51-yeni | tr51 | Niğde Yenişehir | yeni | 2134800 | 148702 | 1196184 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr52-merkez | tr52 | Ordu Merkez | merkez | 3983500 | 657811 | 1280350 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr52-yeni | tr52 | Ordu Yenişehir | yeni | 2313000 | 209303 | 1218540 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr53-merkez | tr53 | Rize Merkez | merkez | 4017600 | 679470 | 1282960 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr53-yeni | tr53 | Rize Yenişehir | yeni | 2332800 | 216195 | 1221024 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr54-merkez | tr54 | Sakarya Merkez | merkez | 4358600 | 900729 | 1309060 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr54-yeni | tr54 | Sakarya Yenişehir | yeni | 2530800 | 286596 | 1245864 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr55-merkez | tr55 | Samsun Merkez | merkez | 4154000 | 766993 | 1293400 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr55-yeni | tr55 | Samsun Yenişehir | yeni | 2412000 | 244043 | 1230960 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr55-sanayi | tr55 | Samsun Organize Sanayi | sanayi | 1407000 | 139453 | 981200 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr56-merkez | tr56 | Siirt Merkez | merkez | 3608400 | 426251 | 1251640 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr56-yeni | tr56 | Siirt Yenişehir | yeni | 2095200 | 135625 | 1191216 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr57-merkez | tr57 | Sinop Merkez | merkez | 4017600 | 679470 | 1282960 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr57-yeni | tr57 | Sinop Yenişehir | yeni | 2332800 | 216195 | 1221024 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr58-merkez | tr58 | Sivas Merkez | merkez | 3744800 | 508926 | 1262080 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr58-yeni | tr58 | Sivas Yenişehir | yeni | 2174400 | 161931 | 1201152 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr58-sanayi | tr58 | Sivas Organize Sanayi | sanayi | 1268400 | 92532 | 957440 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr58-universite | tr58 | Sivas Kampüs | universite | 2536800 | 208197 | 1218560 | 0.065 | 1.4 | 0.38 | 5 | 2 | 1 | konut | Üniversite çevresi; küçük dairelere talep yüksek. |
| tr58-eski | tr58 | Sivas Tarihi Çarşı | eski | 2416000 | 277596 | 1305600 | 0.06 | 1.2 | 0.5 | 4 | 2 | 0.95 | karma | Eski şehir dokusu; kat sınırı düşük. |
| tr59-merkez | tr59 | Tekirdağ Merkez | merkez | 4426800 | 945911 | 1314280 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr59-yeni | tr59 | Tekirdağ Yenişehir | yeni | 2570400 | 300972 | 1250832 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr60-merkez | tr60 | Tokat Merkez | merkez | 3710700 | 488080 | 1259470 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr60-yeni | tr60 | Tokat Yenişehir | yeni | 2154600 | 155298 | 1198668 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr60-sanayi | tr60 | Tokat Organize Sanayi | sanayi | 1256850 | 88742 | 955460 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr61-merkez | tr61 | Trabzon Merkez | merkez | 4324500 | 878248 | 1306450 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr61-yeni | tr61 | Trabzon Yenişehir | yeni | 2511000 | 279442 | 1243380 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr62-merkez | tr62 | Tunceli Merkez | merkez | 3608400 | 426251 | 1251640 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr62-yeni | tr62 | Tunceli Yenişehir | yeni | 2095200 | 135625 | 1191216 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr63-merkez | tr63 | Şanlıurfa Merkez | merkez | 3744800 | 508926 | 1262080 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr63-yeni | tr63 | Şanlıurfa Yenişehir | yeni | 2174400 | 161931 | 1201152 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr63-sanayi | tr63 | Şanlıurfa Organize Sanayi | sanayi | 1268400 | 92532 | 957440 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr63-universite | tr63 | Şanlıurfa Kampüs | universite | 2536800 | 208197 | 1218560 | 0.065 | 1.4 | 0.38 | 5 | 2 | 1 | konut | Üniversite çevresi; küçük dairelere talep yüksek. |
| tr64-merkez | tr64 | Uşak Merkez | merkez | 3813000 | 550950 | 1267300 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr64-yeni | tr64 | Uşak Yenişehir | yeni | 2214000 | 175302 | 1206120 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr65-merkez | tr65 | Van Merkez | merkez | 3710700 | 488080 | 1259470 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr65-yeni | tr65 | Van Yenişehir | yeni | 2154600 | 155298 | 1198668 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr65-sanayi | tr65 | Van Organize Sanayi | sanayi | 1256850 | 88742 | 955460 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr65-universite | tr65 | Van Kampüs | universite | 2513700 | 199669 | 1216040 | 0.065 | 1.4 | 0.38 | 5 | 2 | 1 | konut | Üniversite çevresi; küçük dairelere talep yüksek. |
| tr66-merkez | tr66 | Yozgat Merkez | merkez | 3642500 | 446739 | 1254250 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr66-yeni | tr66 | Yozgat Yenişehir | yeni | 2115000 | 142144 | 1193700 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr66-sanayi | tr66 | Yozgat Organize Sanayi | sanayi | 1233750 | 81225 | 951500 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr67-merkez | tr67 | Zonguldak Merkez | merkez | 3881200 | 593397 | 1272520 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr67-yeni | tr67 | Zonguldak Yenişehir | yeni | 2253600 | 188808 | 1211088 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr68-merkez | tr68 | Aksaray Merkez | merkez | 3744800 | 508926 | 1262080 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr68-yeni | tr68 | Aksaray Yenişehir | yeni | 2174400 | 161931 | 1201152 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr69-merkez | tr69 | Bayburt Merkez | merkez | 3540200 | 385664 | 1246420 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr69-yeni | tr69 | Bayburt Yenişehir | yeni | 2055600 | 122711 | 1186248 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr70-merkez | tr70 | Karaman Merkez | merkez | 3710700 | 488080 | 1259470 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr70-yeni | tr70 | Karaman Yenişehir | yeni | 2154600 | 155298 | 1198668 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr70-sanayi | tr70 | Karaman Organize Sanayi | sanayi | 1256850 | 88742 | 955460 | 0.07 | 1 | 0.5 | 3 | 1 | 0.5 | sanayi | Organize sanayi bölgesi; fabrikalar için. |
| tr71-merkez | tr71 | Kırıkkale Merkez | merkez | 3744800 | 508926 | 1262080 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr71-yeni | tr71 | Kırıkkale Yenişehir | yeni | 2174400 | 161931 | 1201152 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr72-merkez | tr72 | Batman Merkez | merkez | 3710700 | 488080 | 1259470 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr72-yeni | tr72 | Batman Yenişehir | yeni | 2154600 | 155298 | 1198668 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr73-merkez | tr73 | Şırnak Merkez | merkez | 3540200 | 385664 | 1246420 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr73-yeni | tr73 | Şırnak Yenişehir | yeni | 2055600 | 122711 | 1186248 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr74-merkez | tr74 | Bartın Merkez | merkez | 3881200 | 593397 | 1272520 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr74-yeni | tr74 | Bartın Yenişehir | yeni | 2253600 | 188808 | 1211088 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr75-merkez | tr75 | Ardahan Merkez | merkez | 3540200 | 385664 | 1246420 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr75-yeni | tr75 | Ardahan Yenişehir | yeni | 2055600 | 122711 | 1186248 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr76-merkez | tr76 | Iğdır Merkez | merkez | 3574300 | 405891 | 1249030 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr76-yeni | tr76 | Iğdır Yenişehir | yeni | 2075400 | 129147 | 1188732 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr77-merkez | tr77 | Yalova Merkez | merkez | 4665500 | 1106216 | 1332550 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr77-yeni | tr77 | Yalova Yenişehir | yeni | 2709000 | 351978 | 1268220 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr78-merkez | tr78 | Karabük Merkez | merkez | 3813000 | 550950 | 1267300 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr78-yeni | tr78 | Karabük Yenişehir | yeni | 2214000 | 175302 | 1206120 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr79-merkez | tr79 | Kilis Merkez | merkez | 3608400 | 426251 | 1251640 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr79-yeni | tr79 | Kilis Yenişehir | yeni | 2095200 | 135625 | 1191216 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr80-merkez | tr80 | Osmaniye Merkez | merkez | 3744800 | 508926 | 1262080 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr80-yeni | tr80 | Osmaniye Yenişehir | yeni | 2174400 | 161931 | 1201152 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |
| tr81-merkez | tr81 | Düzce Merkez | merkez | 4085800 | 723059 | 1288180 | 0.05 | 2 | 0.45 | 7 | 2 | 1 | karma | İl merkezi; çarşıya ve kamu binalarına yakın. |
| tr81-yeni | tr81 | Düzce Yenişehir | yeni | 2372400 | 230064 | 1225992 | 0.058 | 1.5 | 0.4 | 5 | 1 | 1.1 | konut | Yeni gelişen konut alanı; ilk proje için uygun. |

### STRAY_CASES — sokak tedavi vakaları

- Patisi yaralı köpek
- Gözü iltihaplı yavru kedi
- Kene yüklü köpek
- Bitkin ve susuz kedi
- Kulak akarı olan kedi
- Trafik kazası geçirmiş, topallayan köpek
- Uyuz şüpheli köpek
- Ağzında yara olan kedi
- Pire yüklü yavru köpek
- Kuyruğu yaralı kedi
- Kısırlaştırma için yakalanan sokak kedisi
- Aşı takvimi başlatılan köpek
- Mikroçip takılan barınak köpeği
- İshal olmuş yavru kedi
- Tırnağı batmış köpek

## 11. Görev defteri özeti

Toplam **1836 görev**, 192 bölüm. Toplam ödül 3.948.816.000 ₺. Bir görev `after` ile önceki göreve bağlıysa sırayla açılır. İlerleme sunucuda `metric` değerinden hesaplanır (apps/api/src/quests.ts).

| bölüm | görev | toplam ödül |
|---|---|---|
| Eğitim | 39 | 18.150.000 ₺ |
| Sektör: Tarım | 69 | 3.450.000 ₺ |
| Sektör: Hayvancılık | 27 | 1.350.000 ₺ |
| Sektör: Ormancılık | 30 | 1.500.000 ₺ |
| Sektör: Madencilik | 36 | 1.800.000 ₺ |
| Sektör: Yapı malzemeleri | 45 | 2.250.000 ₺ |
| Sektör: Metal | 15 | 764.000 ₺ |
| Sektör: Kimya | 24 | 1.200.000 ₺ |
| Sektör: Tekstil | 39 | 1.950.000 ₺ |
| Sektör: Mobilya | 27 | 1.350.000 ₺ |
| Sektör: Gıda | 81 | 4.050.000 ₺ |
| Sektör: Enerji | 18 | 932.000 ₺ |
| Sektör: Otomotiv | 30 | 1.500.000 ₺ |
| Sektör: Lojistik | 15 | 750.000 ₺ |
| Sektör: İnşaat hizmetleri | 9 | 450.000 ₺ |
| Sektör: Turizm | 27 | 1.350.000 ₺ |
| Sektör: Perakende | 27 | 1.350.000 ₺ |
| Sektör: Teknoloji | 15 | 750.000 ₺ |
| Sektör: Sağlık | 15 | 750.000 ₺ |
| Sektör: Hizmet | 21 | 1.050.000 ₺ |
| Sektör: Eğitim | 6 | 300.000 ₺ |
| Ar-Ge | 120 | 67.800.000 ₺ |
| Ülke: 🇹🇷 Türkiye | 6 | 4.500.000 ₺ |
| Ülke: 🇦🇿 Azerbaycan | 7 | 6.000.000 ₺ |
| Ülke: 🇬🇪 Gürcistan | 7 | 6.000.000 ₺ |
| Ülke: 🇧🇬 Bulgaristan | 7 | 6.000.000 ₺ |
| Ülke: 🇷🇴 Romanya | 7 | 6.270.000 ₺ |
| Ülke: 🇬🇷 Yunanistan | 7 | 7.080.000 ₺ |
| Ülke: 🇰🇿 Kazakistan | 7 | 6.000.000 ₺ |
| Ülke: 🇺🇿 Özbekistan | 7 | 6.000.000 ₺ |
| Ülke: 🇪🇬 Mısır | 7 | 6.000.000 ₺ |
| Ülke: 🇲🇦 Fas | 7 | 6.000.000 ₺ |
| Ülke: 🇩🇪 Almanya | 7 | 18.770.000 ₺ |
| Ülke: 🇳🇱 Hollanda | 7 | 20.020.000 ₺ |
| Ülke: 🇦🇹 Avusturya | 7 | 19.140.000 ₺ |
| Ülke: 🇵🇱 Polonya | 7 | 14.020.000 ₺ |
| Ülke: 🇮🇹 İtalya | 7 | 18.400.000 ₺ |
| Ülke: 🇪🇸 İspanya | 7 | 17.120.000 ₺ |
| Ülke: 🇫🇷 Fransa | 7 | 21.440.000 ₺ |
| Ülke: 🇦🇪 Birleşik Arap Emirlikleri | 7 | 18.080.000 ₺ |
| Ülke: 🇸🇦 Suudi Arabistan | 7 | 15.440.000 ₺ |
| Ülke: 🇶🇦 Katar | 7 | 16.860.000 ₺ |
| Ülke: 🇬🇧 Birleşik Krallık | 7 | 35.520.000 ₺ |
| Ülke: 🇨🇭 İsviçre | 7 | 38.080.000 ₺ |
| Ülke: 🇺🇸 ABD | 7 | 36.600.000 ₺ |
| Ülke: 🇨🇦 Kanada | 7 | 31.600.000 ₺ |
| Ülke: 🇧🇷 Brezilya | 7 | 23.780.000 ₺ |
| Ülke: 🇲🇽 Meksika | 7 | 23.410.000 ₺ |
| Ülke: 🇨🇳 Çin | 7 | 27.440.000 ₺ |
| Ülke: 🇯🇵 Japonya | 7 | 31.260.000 ₺ |
| Ülke: 🇰🇷 Güney Kore | 7 | 30.120.000 ₺ |
| Ülke: 🇦🇺 Avustralya | 7 | 33.080.000 ₺ |
| Dünya şubeleri | 208 | 2.032.500.000 ₺ |
| Arazi ve tarım | 15 | 11.750.000 ₺ |
| Meslekler ve sokak dostları | 24 | 50.800.000 ₺ |
| Hasat ustalığı | 52 | 32.200.000 ₺ |
| Türkiye’nin 81 ilinde toprak | 81 | 9.720.000 ₺ |
| Semtler: İstanbul | 8 | 2.050.000 ₺ |
| Semtler: Bakü | 4 | 1.050.000 ₺ |
| Semtler: Tiflis | 4 | 1.050.000 ₺ |
| Semtler: Sofya | 4 | 1.050.000 ₺ |
| Semtler: Bükreş | 4 | 1.050.000 ₺ |
| Semtler: Atina | 4 | 1.050.000 ₺ |
| Semtler: Almatı | 4 | 1.050.000 ₺ |
| Semtler: Taşkent | 4 | 1.050.000 ₺ |
| Semtler: Kahire | 4 | 1.050.000 ₺ |
| Semtler: Kazablanka | 4 | 1.050.000 ₺ |
| Semtler: Berlin | 4 | 1.050.000 ₺ |
| Semtler: Amsterdam | 4 | 1.050.000 ₺ |
| Semtler: Viyana | 4 | 1.050.000 ₺ |
| Semtler: Varşova | 4 | 1.050.000 ₺ |
| Semtler: Milano | 4 | 1.050.000 ₺ |
| Semtler: Madrid | 4 | 1.050.000 ₺ |
| Semtler: Paris | 4 | 1.050.000 ₺ |
| Semtler: Dubai | 4 | 1.050.000 ₺ |
| Semtler: Riyad | 4 | 1.050.000 ₺ |
| Semtler: Doha | 4 | 1.050.000 ₺ |
| Semtler: Londra | 4 | 1.050.000 ₺ |
| Semtler: Zürih | 4 | 1.050.000 ₺ |
| Semtler: New York | 4 | 1.050.000 ₺ |
| Semtler: Toronto | 4 | 1.050.000 ₺ |
| Semtler: São Paulo | 4 | 1.050.000 ₺ |
| Semtler: Meksiko | 4 | 1.050.000 ₺ |
| Semtler: Şanghay | 4 | 1.050.000 ₺ |
| Semtler: Tokyo | 4 | 1.050.000 ₺ |
| Semtler: Seul | 4 | 1.050.000 ₺ |
| Semtler: Sidney | 4 | 1.050.000 ₺ |
| Semtler: Adana | 3 | 800.000 ₺ |
| Semtler: Adıyaman | 2 | 500.000 ₺ |
| Semtler: Afyonkarahisar | 3 | 800.000 ₺ |
| Semtler: Ağrı | 3 | 800.000 ₺ |
| Semtler: Amasya | 2 | 500.000 ₺ |
| Semtler: Ankara | 5 | 1.300.000 ₺ |
| Semtler: Antalya | 4 | 1.050.000 ₺ |
| Semtler: Artvin | 2 | 500.000 ₺ |
| Semtler: Aydın | 2 | 500.000 ₺ |
| Semtler: Balıkesir | 3 | 800.000 ₺ |
| Semtler: Bilecik | 2 | 500.000 ₺ |
| Semtler: Bingöl | 2 | 500.000 ₺ |
| Semtler: Bitlis | 2 | 500.000 ₺ |
| Semtler: Bolu | 2 | 500.000 ₺ |
| Semtler: Burdur | 2 | 500.000 ₺ |
| Semtler: Bursa | 3 | 800.000 ₺ |
| Semtler: Çanakkale | 3 | 800.000 ₺ |
| Semtler: Çankırı | 2 | 500.000 ₺ |
| Semtler: Çorum | 3 | 800.000 ₺ |
| Semtler: Denizli | 3 | 800.000 ₺ |
| Semtler: Diyarbakır | 3 | 800.000 ₺ |
| Semtler: Edirne | 2 | 500.000 ₺ |
| Semtler: Elazığ | 3 | 800.000 ₺ |
| Semtler: Erzincan | 3 | 800.000 ₺ |
| Semtler: Erzurum | 5 | 1.300.000 ₺ |
| Semtler: Eskişehir | 3 | 800.000 ₺ |
| Semtler: Gaziantep | 2 | 500.000 ₺ |
| Semtler: Giresun | 2 | 500.000 ₺ |
| Semtler: Gümüşhane | 2 | 500.000 ₺ |
| Semtler: Hakkari | 2 | 500.000 ₺ |
| Semtler: Hatay | 2 | 500.000 ₺ |
| Semtler: Isparta | 3 | 800.000 ₺ |
| Semtler: Mersin | 3 | 800.000 ₺ |
| Semtler: İzmir | 3 | 800.000 ₺ |
| Semtler: Kars | 3 | 800.000 ₺ |
| Semtler: Kastamonu | 3 | 800.000 ₺ |
| Semtler: Kayseri | 4 | 1.050.000 ₺ |
| Semtler: Kırklareli | 2 | 500.000 ₺ |
| Semtler: Kırşehir | 2 | 500.000 ₺ |
| Semtler: Kocaeli | 2 | 500.000 ₺ |
| Semtler: Konya | 6 | 1.550.000 ₺ |
| Semtler: Kütahya | 3 | 800.000 ₺ |
| Semtler: Malatya | 3 | 800.000 ₺ |
| Semtler: Manisa | 3 | 800.000 ₺ |
| Semtler: Kahramanmaraş | 3 | 800.000 ₺ |
| Semtler: Mardin | 3 | 800.000 ₺ |
| Semtler: Muğla | 3 | 800.000 ₺ |
| Semtler: Muş | 2 | 500.000 ₺ |
| Semtler: Nevşehir | 2 | 500.000 ₺ |
| Semtler: Niğde | 2 | 500.000 ₺ |
| Semtler: Ordu | 2 | 500.000 ₺ |
| Semtler: Rize | 2 | 500.000 ₺ |
| Semtler: Sakarya | 2 | 500.000 ₺ |
| Semtler: Samsun | 3 | 800.000 ₺ |
| Semtler: Siirt | 2 | 500.000 ₺ |
| Semtler: Sinop | 2 | 500.000 ₺ |
| Semtler: Sivas | 5 | 1.300.000 ₺ |
| Semtler: Tekirdağ | 2 | 500.000 ₺ |
| Semtler: Tokat | 3 | 800.000 ₺ |
| Semtler: Trabzon | 2 | 500.000 ₺ |
| Semtler: Tunceli | 2 | 500.000 ₺ |
| Semtler: Şanlıurfa | 4 | 1.050.000 ₺ |
| Semtler: Uşak | 2 | 500.000 ₺ |
| Semtler: Van | 4 | 1.050.000 ₺ |
| Semtler: Yozgat | 3 | 800.000 ₺ |
| Semtler: Zonguldak | 2 | 500.000 ₺ |
| Semtler: Aksaray | 2 | 500.000 ₺ |
| Semtler: Bayburt | 2 | 500.000 ₺ |
| Semtler: Karaman | 3 | 800.000 ₺ |
| Semtler: Kırıkkale | 2 | 500.000 ₺ |
| Semtler: Batman | 2 | 500.000 ₺ |
| Semtler: Şırnak | 2 | 500.000 ₺ |
| Semtler: Bartın | 2 | 500.000 ₺ |
| Semtler: Ardahan | 2 | 500.000 ₺ |
| Semtler: Iğdır | 2 | 500.000 ₺ |
| Semtler: Yalova | 2 | 500.000 ₺ |
| Semtler: Karabük | 2 | 500.000 ₺ |
| Semtler: Kilis | 2 | 500.000 ₺ |
| Semtler: Osmaniye | 2 | 500.000 ₺ |
| Semtler: Düzce | 2 | 500.000 ₺ |
| Tasarım ustalığı | 14 | 3.200.000 ₺ |
| Kariyer: Daire sat | 15 | 191.940.000 ₺ |
| Kariyer: İş teslim et | 11 | 122.400.000 ₺ |
| Kariyer: Net varlık (Mn ₺) | 12 | 432.500.000 ₺ |
| Kariyer: İtibar | 10 | 13.750.000 ₺ |
| Kariyer: Aynı anda tesis | 9 | 26.200.000 ₺ |
| Kariyer: Çalışan | 5 | 3.000.000 ₺ |
| Kariyer: İhale kazan | 8 | 48.400.000 ₺ |
| Kariyer: Ülkede şube | 9 | 84.700.000 ₺ |
| Kariyer: Arkadaş | 5 | 1.560.000 ₺ |
| Kariyer: Kiradaki daire | 5 | 3.520.000 ₺ |
| Kariyer: Arsa al | 6 | 7.520.000 ₺ |
| Kariyer: İş kalemi tamamla | 6 | 15.280.000 ₺ |
| Kariyer: Ürün satışı | 6 | 9.966.000 ₺ |
| Kariyer: Girdi alımı | 5 | 2.644.000 ₺ |
| Kariyer: Ruhsat al | 6 | 9.550.000 ₺ |
| Kariyer: Giriş günü | 7 | 8.600.000 ₺ |
| Kariyer: Günlük görev | 6 | 9.550.000 ₺ |
| Kariyer: Toplam Ar-Ge seviyesi | 6 | 28.650.000 ₺ |
| Kariyer: Mesaj | 5 | 3.305.000 ₺ |
| Kariyer: Tesis yükseltme | 6 | 15.280.000 ₺ |
| Kariyer: Kira tahsilatı | 5 | 3.305.000 ₺ |
| Kariyer: Kredi kullan | 3 | 700.000 ₺ |
| Kariyer: Danışman satışı | 6 | 9.550.000 ₺ |
| Kariyer: Lig ödülü | 4 | 5.700.000 ₺ |

Kullanılan ölçütler (metric, iki noktadan önceki kök → görev sayısı): `proj` 267, `branch` 237, `fac` 192, `prod` 192, `lvl` 192, `landc` 81, `facd` 65, `research` 60, `faccat` 60, `projc` 60, `tender` 60, `src` 57, `harvest` 52, `facc` 30, `rep` 30, `delivered` 15, `unitsSold` 15, `design` 14, `netWorthMn` 13, `facilities` 11, `reputation` 11, `branches` 10, `tendersWon` 9, `loginDays` 8, `diploma` 8, `parcelsBought` 7, `employees` 7, `autoSold` 7, `researchTotal` 7, `missionsClaimed` 7, `rented` 6, `friends` 6, `messagesSent` 6, `app` 4, `strayStations` 4, `strayAnimals` 4, `landAgri` 3, `diplomas` 3, `strayTreats` 3, `projects` 2, `harvests` 2, `marketActions` 1, `producedTotal` 1, `ownParcelFacility` 1, `tendersDone` 1, `foreignDelivered` 1, `leagueSeen` 1, `harvestsBahce` 1, `examTries` 1, `strayFeeds` 1

### Bölüm: Eğitim (tam liste)

| id | başlık | ölçüt | hedef | ödül | önce | ekran | ders |
|---|---|---|---|---|---|---|---|
| t-giris | Hoş geldin, müteahhit | loginDays | 1 | 50.000 ₺ |  | gorev | Bu oyunda bir inşaat şirketi yönetiyorsun. Amaç: arsa alıp imara uygun bina yapmak, daireleri kârla satmak, sonra sanayiye, kamu ihalelerine ve 30 ülkeye büyümek. Üst çubukta Nakit (kasadaki para), Borç (kredi + ödenmemiş hakediş) ve Net varlık (sahip olduğun her şey eksi borçların) görünür. İlk günlük ödülünü Görevler ekranından al. |
| t-harita | Haritayı tanı | parcelsBought | 1 | 150.000 ₺ | t-giris | harita | Harita ekranı gerçek şehir haritasıdır; Türkiye’de 81 ilin hepsinde arsa alabilirsin. Yeşil kutular satılık parsellerdir, turuncu çerçeve semtleri gösterir. Bir semt adına dokununca harita oraya uçar. Parsele dokununca sağda alanı, KAKS/TAKS, en fazla kat ve fiyat görünür. Ucuz ve düz arsalar ilk proje için idealdir; Yenivadi yeni başlayanlara uygundur. |
| t-proje | İlk projeni oluştur | projects | 1 | 100.000 ₺ | t-harita | harita | Satın aldığın parsele dokun ve "Bu arsada proje başlat" de. Proje taslak olarak açılır. Sanayi parsellerine konut yapılamaz; onlar fabrika içindir. |
| t-imar | İmar kurallarını öğren | src:permit | 1 | 150.000 ₺ | t-proje | projeler | Tasarım sekmesinde KAKS (emsal) toplam inşaat alanını, TAKS taban oturumunu sınırlar. Emsal = arsa alanı × KAKS; taban = arsa alanı × TAKS. Çekme mesafeleri (ön 5 m, arka ve yanlar 3 m) bina izini daraltır. Kat sınırını aşan, emsali taşan veya C20 beton seçilen tasarım ruhsat alamaz. Göstergeler yeşilse tasarım uygundur. |
| t-ruhsat | Ruhsatı bekle | src:land-to-wip | 1 | 150.000 ₺ | t-imar | projeler | Ruhsat başvurusu proje ve etüt bedelini kasadan alır ve 15 saniye sürer. Mimar çalıştırırsan süre ve bedel düşer. Ruhsat çıkınca Şantiye sekmesinden inşaatı başlatırsın. |
| t-hakedis | Hakedişi anla | src:hakedis | 5 | 200.000 ₺ | t-ruhsat | projeler | İnşaat iş kalemlerine (WBS) bölünür: kurulum, hafriyat, temel, katlar, çatı, duvar, tesisat, cephe, ince işler, peyzaj, kontrol. Her kalem bitince taşerona hakediş kasadan ödenir. Nakit yetmezse hakediş borca yazılır ve şantiye durur; Finans ekranından borcu ödeyince devam eder. 5 iş kalemini tamamla. |
| t-teslim | Binayı bitir | delivered | 1 | 500.000 ₺ | t-hakedis | projeler | Tüm kalemler bitince bina kalite kontrolünden geçer. Kalite; taşeron, beton sınıfı, bitiş kalitesi ve şantiye şefine bağlıdır ve daire fiyatını %75–132 arası etkiler. Bina bitince maliyet net m²’ye göre dairelere dağıtılır. |
| t-fiyat | Daireleri fiyatla | src:sale | 1 | 300.000 ₺ | t-teslim | projeler | Satış sekmesinde her dairenin piyasa değeri ve maliyeti yazar. "Piyasa", "+%5", "−%5" düğmeleriyle ilan fiyatlarını ayarla. Pahalı fiyat daha çok kâr ama daha zor satış demektir. |
| t-musteri | Müşteriyle pazarlık | src:sale | 3 | 400.000 ₺ | t-fiyat | projeler | Satışa açınca her 10 saniyede bir müşteri gelir, en çok 5 kişi bekler, her biri 10 dakika durur. "Görüş" deyip pazarlığa girersin (aynı anda en çok 3). Müşterinin bütçe aralığı görünür ama gerçek bütçesi gizlidir; çok yüksek karşı teklif görüşmeyi bitirebilir. Aynı fiyatı tekrar söylemek sonucu değiştirmez. 3 daire sat. |
| t-finans | Finansı oku | src:loan-draw | 1 | 150.000 ₺ | t-musteri | finans | Finans ekranında bilanço (aktif = pasif + özkaynak) ve gelir tablosu vardır. Kredi gelir değildir, anapara ödemesi gider değildir; faiz ise her oyun günü (gerçek 1 saat) gider yazılır. Ofis gideri de günlük kesilir. Bir kez kredi kullan. |
| t-borc | Borcunu kapat | src:loan-repay | 1 | 150.000 ₺ | t-finans | finans | Krediyi erken öde: faiz biter, net varlığın korunur. Önce birikmiş faiz, sonra anapara kapanır. |
| t-ekip | İlk elemanını al | employees | 1 | 200.000 ₺ | t-borc | ekip | Ekip ekranında satış danışmanı, mimar ve şantiye şefi adayları her oyun günü yenilenir. Beceri yüksekse maaş da yüksektir. Danışman pazarlığı kolaylaştırır, mimar ruhsatı hızlandırır, şantiye şefi inşaatı hızlandırır ve kaliteyi yükseltir. |
| t-ekip3 | Üç rolü doldur | employees | 3 | 400.000 ₺ | t-ekip | ekip | Her rolden en az bir kişi çalıştır. Rol başına en fazla 3 kişi olur; ikinci ve üçüncü kişi azalan katkıyla ekler. Maaşlar her gün ödenir, çıkarırken 3 günlük tazminat verilir. |
| t-yetki | Satışı danışmana devret | autoSold | 1 | 300.000 ₺ | t-ekip3 | projeler | Satış sekmesindeki "Satış yetkisi" ile danışman bekleyen müşterilerle senin yerine görüşür. İlan fiyatından başlar, belirlediğin alt sınırın altına inmez. Sen yokken de satış devam eder. |
| t-kira | Kira geliri kur | rented | 1 | 200.000 ₺ | t-yetki | projeler | Satılmamış daireyi "Kirala" ile kiraya ver; her oyun günü kira geliri gelir. Kiradaki daire satılamaz; "Boşalt" deyince yeniden satılabilir. |
| t-ikinci | İkinci projeye başla | projects | 2 | 300.000 ₺ | t-kira | harita | Merkez ülkende aynı anda 3 proje yürütebilirsin; her teslim sınırı artırır. Farklı semtler farklı fiyat ve imar sunar. |
| t-tasarim2 | Tasarımla oyna | delivered | 2 | 600.000 ₺ | t-ikinci | projeler | Daha fazla kat ve daire, daha çok satış alanı demek ama maliyet ve süre de artar. Lüks bitiş daha pahalı satar; ekonomik taşeron ucuzdur ama yavaştır ve kalitesi düşüktür. İkinci bir binayı teslim et. |
| t-pazar | Arsa pazarını keşfet | marketActions | 1 | 200.000 ₺ | t-tasarim2 | pazar | Pazar ekranında oyuncular boş arsalarını birbirine satar. Para ve tapu aynı anda el değiştirir, satıcıdan %2 komisyon kesilir. Bir arsanı pazara koy veya başkasınınkini al. |
| t-sanayi | Sanayiye adım at | facilities | 1 | 300.000 ₺ | t-pazar | sanayi | Sanayi ekranında 188 sektör var. Her tesis bir ürün veya hizmet üretir. Hammadde tesisleri (tarla, maden, orman) girdi istemez; işleyen tesisler girdi tüketir. Kurulum 30 saniye sürer. İlk tesisini kur. |
| t-girdi | Girdi al | src:goods-buy | 1 | 150.000 ₺ | t-sanayi | sanayi | Girdisi olan bir tesis için Dünya pazarı sekmesinden ithal girdi al (taban fiyatın %120’si). Girdi biterse üretim durur ve uyarı gelir. |
| t-uret | Üretimi izle | producedTotal | 1 | 150.000 ₺ | t-girdi | sanayi | Tesis kartında sonraki partiye kalan süre görünür. Ürünler Depo sekmesine girer; hizmetler (otel, rent a car, kafe…) üretildiği anda satılır. |
| t-sat | Dünya pazarına sat | src:goods-sale | 3 | 250.000 ₺ | t-uret | sanayi | Depo’dan ürün sat. Fiyat tüm oyuncuların o gün sattığı miktara göre düşer (en fazla %50’ye); ertesi oyun günü talep yenilenir. Çok satacaksan zamana yay. |
| t-zincir | Üretim zinciri kur | facilities | 2 | 400.000 ₺ | t-sat | sanayi | Kendi girdini üretirsen kâr artar: örneğin buğday çiftliği + un fabrikası. Aynı kategoride iki farklı tesis işlet. |
| t-otomasyon | Otomasyonu aç | src:goods-autobuy | 1 | 250.000 ₺ | t-zincir | sanayi | Tesis kartındaki "Eksik girdiyi otomatik al" ve "Üretileni otomatik sat" seçenekleri tesisi kendi kendine çalıştırır. Nakit yettiği kadar alır, ürettiğini anında satar. |
| t-seviye | Tesisi yükselt | src:facility-upgrade | 1 | 400.000 ₺ | t-otomasyon | sanayi | Seviye 1’den 5’e kadar her yükseltme kapasiteyi %60 artırır, gideri %35 artırır. Kârlı tesisi yükseltmek genelde yeni tesis kurmaktan verimlidir. |
| t-arge | Ar-Ge yap | researchTotal | 1 | 500.000 ₺ | t-seviye | sanayi | Ar-Ge kategori bazındadır: her seviye o kategorideki tüm tesislerde üretimi %8 artırır, girdi kullanımını %3 azaltır. |
| t-sanayiparsel | Kendi sanayi parselin | ownParcelFacility | 1 | 400.000 ₺ | t-arge | harita | Demirhavza gibi sanayi semtinden parsel alıp fabrikayı oraya kurarsan kira olmadığı için gider %30 düşer. Parsel başına bir tesis kurulur. |
| t-ihale | Kamu ihalesine gir | src:bond | 1 | 200.000 ₺ | t-sanayiparsel | ihale | İhale ekranında Türkiye’de 81 ile dağılmış 40, diğer ülkelerde 6 açık ihale vardır. Kapalı zarfla teklif verirsin; teklifin %3’ü geçici teminat olarak bağlanır. Yaklaşık maliyetin %75’inin altı aşırı düşüktür, %110’unun üstü geçersizdir. |
| t-ihale-kazan | İhale kazan | tendersWon | 1 | 800.000 ₺ | t-ihale | ihale | En düşük geçerli teklif kazanır. Gerçek maliyet bilinmez (yaklaşık maliyetin %84–100’ü); çok düşük teklif zarar ettirebilir. Kazanınca iş zamanla ilerler, idare ilerleme kadar hakediş öder. |
| t-ihale-bitir | Taahhüdü teslim et | tendersDone | 1 | 800.000 ₺ | t-ihale-kazan | ihale | İş bitince teminat iade edilir, itibar +4 ve iş deneyimi kazanırsın. İş deneyimi yeni ülkelerde şube açmanın şartıdır. |
| t-itibar | İtibar kazan | reputation | 55 | 600.000 ₺ | t-ihale-bitir | genel | Kaliteli bina teslimi ve ihale bitirmek itibarı artırır; kötü kalite düşürür. İtibar pazarlığı kolaylaştırır, kredi limitini ve bazı sektörlerin kilidini açar. 55 itibara ulaş. |
| t-ulke | Yurt dışına çık | branches | 2 | 1.500.000 ₺ | t-itibar | ulkeler | Ülkeler ekranındaki dünya haritasından bir ülke seç. Yakın ülkeler için 1 teslim + 50 itibar + 5 Mn ₺ yeterlidir. Yeni ülkede başlangıç limitleri sıfırdan başlar: aynı anda 1 proje, 2 tesis, yerel itibar 50. |
| t-ulke-proje | Yeni ülkede ilk bina | foreignDelivered | 1 | 1.500.000 ₺ | t-ulke | harita | Yeni ülkenin haritasında parsel al ve bina teslim et. O ülkedeki her teslim proje sınırını +1, tesis sınırını +2 artırır. Fiyatlar ve vergiler ülkeye göre değişir. |
| t-sosyal | Arkadaş edin | friends | 1 | 150.000 ₺ | t-ulke-proje | sosyal | Mesaj ekranından kullanıcı adıyla arkadaş ekle. Arkadaşlarınla özel mesajlaşabilir, dünya sohbetinde herkesle konuşabilirsin. Kişisel bilgilerini paylaşma; uygunsuz mesajı şikâyet et. |
| t-sohbet | Dünya sohbetine yaz | messagesSent | 1 | 50.000 ₺ | t-sosyal | sosyal | Dünya sohbetinde dakikada en çok 8 mesaj yazabilirsin. 3 farklı şikâyet alan mesaj otomatik gizlenir. |
| t-gorev | Günlük görev tamamla | missionsClaimed | 1 | 150.000 ₺ | t-sohbet | gorev | Görevler ekranında her gün 3 yeni günlük görev çıkar. Tamamlayınca ödülü al. |
| t-lig | Lige katıl | leagueSeen | 1 | 100.000 ₺ | t-gorev | lig | Lig ekranında haftalık sezon sürer. Puan, sezon başından beri net varlığındaki artıştır. Bronz, Gümüş, Altın ve Elmas kademeleri vardır; ilk 3’e büyük ödül, büyüyen herkese katılım ödülü verilir. |
| t-100mn | 100 milyonluk şirket | netWorthMn | 100 | 2.000.000 ₺ | t-lig | genel | Net varlığını 100 Mn ₺’ye çıkar. Konut, sanayi ve ihaleyi birlikte yürütmek en hızlı büyüme yoludur. |
| t-uzman | Eğitim tamam | delivered | 3 | 3.000.000 ₺ | t-100mn | gorev | Tebrikler! Oyunun tüm temel sistemlerini öğrendin. Artık kariyer görevleriyle her sektörde, her ülkede ve her semtte ustalaşabilirsin. |

### Bölüm: Arazi ve tarım (tam liste)

| id | başlık | ölçüt | hedef | ödül | önce | ekran | ders |
|---|---|---|---|---|---|---|---|
| a-ilce | İl, ilçe, mahalle | landAgri | 1 | 200.000 ₺ |  | harita | Harita ekranında il seçtikten sonra ilçe listesinden gerçek bir ilçe seç: ilçe sınırı ve tüm mahalle/köyler açılır. Mavi noktalar şehir mahallesi, yeşiller kırsal mahalle, sarılar köydür. Bir noktaya dokununca o mahallenin parselleri gerçekçi (düzensiz) şekilleriyle çizilir. Bir tarım arazisi satın al. |
| a-nitelik | Arazinin niteliğini oku | landAgri | 2 | 250.000 ₺ | a-ilce | harita | Parsel panelinin Bilgi sekmesi niteliği gösterir: 🏠 imarlı arsa (bina yapılır), 🌾 tarla (imarsız), 🍎🍒🌹 bahçe (dikili ağaçlı), 🏛 hazine tarlası (devletin, kiralanır), 🐑 mera (kiralanamaz). Toprak sınıfı I–II "mutlak tarım arazisi"dir: verimi yüksektir ama imar çıkmaz. Sulu arazide verim neredeyse iki katıdır. İkinci tarım arazini al. |
| a-ekim | İlk ekim | src:land-plant | 1 | 200.000 ₺ | a-nitelik | arazi | Boş tarlanda İşlemler → Tarla ekimi listesinden ürün seç. ⭐ işaretli ürünler o yörenin ürünüdür (Konya’da buğday, Çukurova’da pamuk, Rize’de çay…) ve tam verim verir; başka yöre ürünü %25 az verir. Çeltik ve domates yalnız sulu arazide yetişir. Tohum, gübre ve işçilik peşin ödenir. |
| a-hasat | İlk hasat | harvests | 1 | 250.000 ₺ | a-ekim | arazi | Tarla ürünü 20 dakikada yetişir; hava koşulları verimi %18 düşürüp %15 artırabilir. Arazi ekranında "Hasat" de: ürün stoğa girer. Sanayi → Dünya pazarı’ndan satabilir ya da kendi fabrikanda (un, yem, şeker…) işleyebilirsin. |
| a-sat | Ürününü sat | src:goods-sale | 1 | 150.000 ₺ | a-hasat | sanayi | Hasat edilen ürünü Sanayi → Depo’dan Dünya pazarına sat. Aynı gün çok satış fiyatı düşürür; zamana yay. |
| a-bahce | Bahçe hasadı | harvestsBahce | 1 | 300.000 ₺ | a-sat | harita | Dikili ağaçlı bir bahçe (elma, vişne, kiraz, kayısı, fındık, gül, zeytin, Antep fıstığı…) al ve hasat et. Bahçe her sezon (30 dk) bir kez hasat edilir; bakım ve işçilik hasatta ödenir. Genç ağaçlar az verir, birkaç sezonda tam verime ulaşır. |
| a-kira | Hazine arazisi kirala | app:kiralama-ok | 1 | 300.000 ₺ | a-bahce | harita | Mor renkli hazine tarlasına dokun, İşlemler → Kiralama başvurusu yap. Milli Emlak değerlendirir (önce başvuran kazanır), onaylanırsa her sezon kira tahsil edilir. Kiralık arazide ekim yapabilirsin ama kalıcı ağaç dikemez, imar alamazsın. Nakit yetmezse sözleşme feshedilir. |
| a-fidan | Bahçe kur | src:land-fidan | 1 | 300.000 ₺ | a-kira | arazi | Kendi boş tarlana İşlemler → Fidan dik ile kalıcı bahçe kur. Fidan ve dikim bedeli arazinin değerine eklenir (arazi yatırımı). Ceviz ve Antep fıstığı geç ama değerli ürün verir; gül ve vişne hızlı başlar. |
| a-soku | Ağaç sökümü izni | app:soku-ok | 1 | 300.000 ₺ | a-fidan | arazi | Bahçeli araziye bina yapmak veya imar almak için önce ağaçları söktürmelisin. İşlemler → Söküm başvurusu: Tarım ve Orman İl Müdürlüğü yerinde inceler. Zeytinlikler kanunla korunur, izin çok nadir çıkar. Sökümden çıkan odun stoğa girer. |
| a-imar-basvur | İmar başvurusu yap | src:land-fee | 1 | 200.000 ₺ | a-soku | harita | Kendi boş tarlan için İşlemler → İmar planı değişikliği. Aşamalar: evrak kontrolü → kurum görüşleri (Toprak Koruma Kurulu, DSİ, Karayolları) → belediye meclisi → 30 günlük askı ve itiraz → kesinleşme. Harç ve şehir plancısı bedeli peşin, ret olursa geri alınmaz. Şehre yakın mahallede ve itibarın yüksekse onay şansı artar. |
| a-imar | İmar çıkar | app:imar-ok | 1 | 1.000.000 ₺ | a-imar-basvur | arazi | Bir imar başvurunu onaylat. Kesinleşmede düzenleme ortaklık payı (DOP, %25–45) yol, park ve okul için düşülür; kalan alan imarlı arsa olur ve değeri tarla değerinin katlarına çıkar. Tarladan arsa üretmek oyunun en kârlı ama en riskli işidir. |
| a-imar-bina | Tarladan binaya | delivered | 1 | 800.000 ₺ | a-imar | projeler | İmarı çıkan parselde proje başlat ve binayı teslim et. Ucuz tarla + imar + bina, hazır arsadan çok daha kârlı olabilir. |
| a-ciftci | Çiftlik sahibi | landAgri | 10 | 1.500.000 ₺ | a-imar-bina | arazi | 10 tarım arazisine sahip ol veya kirala. Farklı ürünler ve yöreler riski dağıtır. |
| a-hasat50 | 50 hasat | harvests | 50 | 2.000.000 ₺ | a-ciftci | arazi | Toplam 50 hasat yap (tarla + bahçe). Hazır olanların hepsini Arazi ekranından tek tuşla hasat edebilirsin. |
| a-imar5 | İmar ustası | app:imar-ok | 5 | 4.000.000 ₺ | a-hasat50 | arazi | 5 imar planı değişikliğini onaylat. |

### Bölüm: Meslekler ve sokak dostları (tam liste)

| id | başlık | ölçüt | hedef | ödül | önce | ekran | ders |
|---|---|---|---|---|---|---|---|
| m-ilk-sinav | İlk sınavın | examTries | 1 | 150.000 ₺ |  | meslek | Meslekler ekranından herhangi bir diploma sınavına gir. 30 soru gelir; şıklar karışıktır. Süre 30 dk. Geçemesen de cevap anahtarından öğrenirsin. |
| m-diploma | İlk diploman | diplomas | 1 | 500.000 ₺ | m-ilk-sinav | meslek | Bir sınavı 30’da en az 21 doğru ile geç. Diploma meslek işletmesi açtırır ve kalıcı avantaj verir (mimar: ruhsat bedeli −%15, mali müşavir: satış vergisi −%10, inşaat mühendisi: şantiye +%5 hız, ziraat mühendisi: hasat +%10). |
| m-besle | Sokak dostlarını besle | strayFeeds | 1 | 100.000 ₺ | m-diploma | sokak | Sokak dostları ekranında bir şehir seç ve mama ver. Stokunda evcil hayvan maması varsa o kullanılır; yoksa perakende alınır. Her besleme iyilik puanı verir; 25 puan +1 itibar demektir. |
| m-istasyon | Mama ve su istasyonu | strayStations | 1 | 250.000 ₺ | m-besle | sokak | Bir mama istasyonu kur: sen oyunda yokken de her oyun günü 5 kg mama ile kendiliğinden dolar ve iyilik puanı kazandırır. |
| m-uc-diploma | Çok yönlü patron | diplomas | 3 | 1.500.000 ₺ | m-istasyon | meslek | 3 farklı mesleğin diplomasını al; her diploma ayrı işletme ve avantaj açar. |
| m-yuz-dost | 100 can doyurdun | strayAnimals | 100 | 600.000 ₺ | m-uc-diploma | sokak | Toplam 100 sokak hayvanını doyur. |
| m-hepsi | Profesör | diplomas | 8 | 8.000.000 ₺ | m-yuz-dost | meslek | Tüm meslek diplomalarını al: veteriner, eczacı, hekim, diş hekimi, mali müşavir, mimar, inşaat ve ziraat mühendisi. |
| dip-veteriner | 🐾 Veteriner Hekim ol | diploma:veteriner | 1 | 750.000 ₺ |  | meslek | Veteriner hekimlik sınavını geç (30 soruda 21 doğru). Veteriner kliniği açabilirsin; sokak hayvanlarını tedavi edebilirsin. |
| dip-eczaci | 💊 Eczacı ol | diploma:eczaci | 1 | 750.000 ₺ |  | meslek | Eczacılık sınavını geç (30 soruda 21 doğru). Eczane açabilirsin. |
| dip-hekim | 🩺 Hekim ol | diploma:hekim | 1 | 750.000 ₺ |  | meslek | Tıp (hekimlik) sınavını geç (30 soruda 21 doğru). Poliklinik ve özel hastane açabilirsin (mesul müdür sen olursun). |
| dip-dis-hekimi | 🦷 Diş Hekimi ol | diploma:dis-hekimi | 1 | 750.000 ₺ |  | meslek | Diş hekimliği sınavını geç (30 soruda 21 doğru). Diş kliniği açabilirsin. |
| dip-mali-musavir | 🧾 Serbest Muhasebeci Mali Müşavir ol | diploma:mali-musavir | 1 | 750.000 ₺ |  | meslek | Mali müşavirlik sınavını geç (30 soruda 21 doğru). Mali müşavirlik bürosu açabilirsin; daire satışlarındaki oyun vergin %10 azalır. |
| dip-mimar | 📐 Mimar ol | diploma:mimar | 1 | 750.000 ₺ |  | meslek | Mimarlık sınavını geç (30 soruda 21 doğru). Mimarlık ofisi açabilirsin; proje ve ruhsat bedelin %15 azalır. |
| dip-insaat-muh | 🏗 İnşaat Mühendisi ol | diploma:insaat-muh | 1 | 750.000 ₺ |  | meslek | İnşaat mühendisliği sınavını geç (30 soruda 21 doğru). Şantiyelerin %5 daha hızlı ilerler. |
| dip-ziraat | 🌾 Ziraat Mühendisi ol | diploma:ziraat | 1 | 750.000 ₺ |  | meslek | Ziraat mühendisliği sınavını geç (30 soruda 21 doğru). Tarla ve bahçe hasadın %10 artar. |
| stray-500 | 🐾 500 sokak dostu | strayAnimals | 500 | 1.500.000 ₺ |  | sokak | Toplam 500 sokak hayvanını doyur. İstasyonlar her gün kendiliğinden besler. |
| stray-2000 | 🐾 2.000 sokak dostu | strayAnimals | 2000 | 4.000.000 ₺ |  | sokak | Toplam 2.000 sokak hayvanını doyur. İstasyonlar her gün kendiliğinden besler. |
| stray-10000 | 🐾 10.000 sokak dostu | strayAnimals | 10000 | 12.000.000 ₺ |  | sokak | Toplam 10.000 sokak hayvanını doyur. İstasyonlar her gün kendiliğinden besler. |
| treat-10 | 🩺 10 tedavi | strayTreats | 10 | 400.000 ₺ |  | sokak | Veteriner hekim olarak toplam 10 sokak hayvanını tedavi et. Kendi veteriner kliniğin varsa tedavi yarı fiyatınadır. |
| treat-50 | 🩺 50 tedavi | strayTreats | 50 | 1.500.000 ₺ |  | sokak | Veteriner hekim olarak toplam 50 sokak hayvanını tedavi et. Kendi veteriner kliniğin varsa tedavi yarı fiyatınadır. |
| treat-200 | 🩺 200 tedavi | strayTreats | 200 | 5.000.000 ₺ |  | sokak | Veteriner hekim olarak toplam 200 sokak hayvanını tedavi et. Kendi veteriner kliniğin varsa tedavi yarı fiyatınadır. |
| station-5 | 🏠 5 mama istasyonu | strayStations | 5 | 800.000 ₺ |  | sokak | Aynı anda 5 mama ve su istasyonu işlet. |
| station-15 | 🏠 15 mama istasyonu | strayStations | 15 | 2.500.000 ₺ |  | sokak | Aynı anda 15 mama ve su istasyonu işlet. |
| station-30 | 🏠 30 mama istasyonu | strayStations | 30 | 6.000.000 ₺ |  | sokak | Aynı anda 30 mama ve su istasyonu işlet. |

## 12. Meslek sınavı soru bankaları

Soru bankaları yalnız sunucudadır (`apps/api/src/examBanks.ts`); istemci paketine girmediği derlemede denetlenir (`infra/check-bundle.mjs`). Kural: bankadan rastgele 30 soru, şık sırası karışık, geçme 21/30, süre 30 dk, kalınca 5 dk bekleme. Aşağıda **doğru cevap ✅ ile** gösterildi (oyunda istemciye gönderilmez).

### 🐾 Veteriner hekimlik → Veteriner Hekim (42 soru)

Açtığı işletmeler: veteriner-klinigi · Avantaj: Veteriner kliniği açabilirsin; sokak hayvanlarını tedavi edebilirsin.

1. Köpeklerde parvoviral enteritin etkeni hangi virüs ailesindendir?  
   ✅ Parvoviridae · ✗ Paramyxoviridae · ✗ Coronaviridae · ✗ Herpesviridae
2. Kuduz virüsü hangi aileye aittir?  
   ✅ Rhabdoviridae · ✗ Picornaviridae · ✗ Flaviviridae · ✗ Retroviridae
3. Kedilerde FIV (kedi immün yetmezlik virüsü) hangi gruptadır?  
   ✅ Retroviridae (Lentivirus) · ✗ Parvoviridae · ✗ Caliciviridae · ✗ Poxviridae
4. Sığırlarda şap hastalığının etkeni hangi ailededir?  
   ✅ Picornaviridae · ✗ Rhabdoviridae · ✗ Orthomyxoviridae · ✗ Reoviridae
5. Köpeklerde distemper (gençlik hastalığı) etkeni hangi cinstendir?  
   ✅ Morbillivirus · ✗ Parvovirus · ✗ Lyssavirus · ✗ Alphaherpesvirus
6. Kedi panlökopenisinin etkeni nedir?  
   ✅ Feline parvovirus · ✗ Feline calicivirus · ✗ Feline herpesvirus-1 · ✗ Feline coronavirus
7. Kedilerde üst solunum yolu enfeksiyonunun en sık iki viral etkeni hangileridir?  
   ✅ FHV-1 ve FCV · ✗ FIV ve FeLV · ✗ FPV ve FIP · ✗ Kuduz ve FIV
8. Erişkin bir köpekte normal rektal vücut sıcaklığı yaklaşık kaçtır?  
   ✅ 38,0–39,2 °C · ✗ 36,0–37,0 °C · ✗ 40,0–41,0 °C · ✗ 35,5–36,5 °C
9. Kedi ve köpeklerde gebelik süresi yaklaşık ne kadardır?  
   ✅ 63 gün · ✗ 42 gün · ✗ 90 gün · ✗ 114 gün
10. İneklerde gebelik süresi yaklaşık ne kadardır?  
   ✅ 280–283 gün · ✗ 150 gün · ✗ 340 gün · ✗ 114 gün
11. Kısraklarda gebelik süresi yaklaşık ne kadardır?  
   ✅ 340 gün · ✗ 280 gün · ✗ 150 gün · ✗ 63 gün
12. Koyunlarda gebelik süresi yaklaşık ne kadardır?  
   ✅ 150 gün · ✗ 114 gün · ✗ 280 gün · ✗ 210 gün
13. Domuzlarda gebelik süresi yaklaşık ne kadardır?  
   ✅ 114 gün · ✗ 150 gün · ✗ 63 gün · ✗ 280 gün
14. Kedilerde eksikliği dilate kardiyomiyopati ve retina dejenerasyonuna yol açan zorunlu amino asit hangisidir?  
   ✅ Taurin · ✗ Lizin · ✗ Glisin · ✗ Alanin
15. Köpeklerde çikolata zehirlenmesine yol açan madde hangisidir?  
   ✅ Teobromin · ✗ Ksilitol · ✗ Permetrin · ✗ Etilen glikol
16. Köpeklerde ksilitol zehirlenmesinin tipik erken bulgusu nedir?  
   ✅ Hipoglisemi · ✗ Hiperkalsemi · ✗ Hipertermi · ✗ Hiperglisemi
17. Kedilerin parasetamole (asetaminofen) çok duyarlı olmasının temel nedeni nedir?  
   ✅ Glukuronidasyon kapasitesinin düşük olması · ✗ Böbreklerinin küçük olması · ✗ Mide asidinin fazla olması · ✗ Karaciğerlerinin büyük olması
18. Köpek pire/kene ilaçlarında bulunan ve kedilerde ağır zehirlenme yapan madde hangisidir?  
   ✅ Permetrin · ✗ Fipronil · ✗ Selamektin · ✗ Lufenuron
19. Süt ineklerinde doğum sonrası görülen "süt humması"nın temel nedeni nedir?  
   ✅ Hipokalsemi · ✗ Hipoglisemi · ✗ Hiperkalemi · ✗ Hipomagnezemi
20. Ruminantlarda akut rumen asidozunun en sık nedeni nedir?  
   ✅ Fazla miktarda kolay fermente olan tahıl tüketimi · ✗ Fazla kuru ot tüketimi · ✗ Az su içme · ✗ Tuz eksikliği
21. Süt ineğinde sol tarafta perküsyonla "ping" sesi tipik olarak hangisini düşündürür?  
   ✅ Sola abomasum deplasmanı · ✗ Retiküloperitonitis · ✗ Mastitis · ✗ Rumen atonisi
22. Anatomik nedenlerle normalde kusamayan tür hangisidir?  
   ✅ At · ✗ Köpek · ✗ Kedi · ✗ Domuz
23. Brusellozun (Brucella abortus) sığırlarda en tipik bulgusu nedir?  
   ✅ Gebeliğin son üçte birinde yavru atma · ✗ Topallık · ✗ Kanlı ishal · ✗ Öksürük
24. Echinococcus granulosus’un kesin konakçısı hangisidir?  
   ✅ Köpek · ✗ Koyun · ✗ İnsan · ✗ Sığır
25. Toxoplasma gondii’nin kesin konakçısı hangisidir?  
   ✅ Kedigiller · ✗ Köpek · ✗ Kanatlılar · ✗ Kemirgenler
26. Köpeklerde kalp kurdu hastalığının etkeni nedir?  
   ✅ Dirofilaria immitis · ✗ Toxocara canis · ✗ Dipylidium caninum · ✗ Giardia duodenalis
27. Köpeklerde leishmaniosisi bulaştıran vektör hangisidir?  
   ✅ Tatarcık (Phlebotomus) · ✗ Sivrisinek (Aedes) · ✗ Pire · ✗ Kene (Ixodes)
28. Köpeklerde babesiosisin etkeni hangi gruptadır?  
   ✅ Protozoon (Babesia) · ✗ Bakteri · ✗ Virüs · ✗ Mantar
29. Mastitisin sahada hızlı tanısı için sütte kullanılan test hangisidir?  
   ✅ California Mastitis Test (CMT) · ✗ Coombs testi · ✗ ELISA kuduz testi · ✗ Schirmer testi
30. Ketamin hangi ilaç grubundadır?  
   ✅ Disosiyatif anestezik · ✗ Opioid · ✗ Benzodiazepin · ✗ Alfa-2 agonist
31. Ksilazin hangi ilaç grubundadır?  
   ✅ Alfa-2 adrenerjik agonist · ✗ Opioid antagonisti · ✗ Disosiyatif anestezik · ✗ Beta bloker
32. Alfa-2 agonistlerin (ör. medetomidin) etkisini geri çeviren ilaç hangisidir?  
   ✅ Atipamezol · ✗ Nalokson · ✗ Flumazenil · ✗ Atropin
33. Opioidlerin etkisini geri çeviren ilaç hangisidir?  
   ✅ Nalokson · ✗ Atipamezol · ✗ Flumazenil · ✗ Yohimbin
34. Köpeklerde Cushing sendromunun tıbbi adı nedir?  
   ✅ Hiperadrenokortisizm · ✗ Hipoadrenokortisizm · ✗ Hipotiroidizm · ✗ Hiperparatiroidizm
35. Addison hastalığı neyin eksikliğidir?  
   ✅ Adrenal korteks hormonları (hipoadrenokortisizm) · ✗ Tiroid hormonu · ✗ İnsülin · ✗ Büyüme hormonu
36. Kedilerde hipertiroidizm en sık hangi yaş grubunda görülür?  
   ✅ Yaşlı kedilerde (genellikle 8 yaş üstü) · ✗ Yavru kedilerde · ✗ Sadece gebe kedilerde · ✗ Yaş fark etmez, en çok 1 yaş altı
37. Kanatlılarda Newcastle hastalığının etkeni hangi gruptadır?  
   ✅ Paramyxovirus · ✗ Herpesvirus · ✗ Bakteri (Salmonella) · ✗ Protozoon (Eimeria)
38. Hayvansal gıdalarda ilaç kalıntısını önlemek için uyulması gereken süre nedir?  
   ✅ İlaç arınma (bekleme) süresi · ✗ Karantina süresi · ✗ Gebelik süresi · ✗ Kuluçka süresi
39. Türkiye’de sahipli kedi ve köpeklerin kimliklendirilmesi nasıl yapılır?  
   ✅ Mikroçip ile · ✗ Kulak küpesi ile · ✗ Dövme ile · ✗ Boyun tasması etiketiyle
40. Zoonoz nedir?  
   ✅ Hayvanlardan insanlara bulaşabilen hastalık · ✗ Sadece hayvanlar arasında bulaşan hastalık · ✗ Kalıtsal hastalık · ✗ Bulaşıcı olmayan hastalık
41. Köpek ve kedilerde kuduz aşısı en erken hangi yaştan itibaren yapılır (genel uygulama)?  
   ✅ 3 aylık (12 hafta) · ✗ 1 haftalık · ✗ 1 yaşından sonra · ✗ Sadece erişkinlerde 5 yaşından sonra
42. Kedilerde FIP (enfeksiyöz peritonit) hangi virüsün mutasyonuyla ilişkilidir?  
   ✅ Feline coronavirus · ✗ Feline parvovirus · ✗ Feline herpesvirus · ✗ FeLV

### 💊 Eczacılık → Eczacı (40 soru)

Açtığı işletmeler: eczane · Avantaj: Eczane açabilirsin.

1. Parasetamol zehirlenmesinin antidotu hangisidir?  
   ✅ N-asetilsistein · ✗ Nalokson · ✗ Flumazenil · ✗ Atropin
2. Opioid zehirlenmesinde kullanılan antidot hangisidir?  
   ✅ Nalokson · ✗ N-asetilsistein · ✗ Protamin · ✗ Deferoksamin
3. Benzodiazepin antagonisti hangisidir?  
   ✅ Flumazenil · ✗ Nalokson · ✗ Fizostigmin · ✗ Glukagon
4. Varfarin etkisini geri çevirmede kullanılan vitamin hangisidir?  
   ✅ K vitamini · ✗ C vitamini · ✗ B12 vitamini · ✗ D vitamini
5. Heparinin antidotu hangisidir?  
   ✅ Protamin sülfat · ✗ K vitamini · ✗ Nalokson · ✗ Kalsiyum glukonat
6. Organofosfat zehirlenmesinde kullanılan antimuskarinik ilaç hangisidir?  
   ✅ Atropin · ✗ Adrenalin · ✗ Propranolol · ✗ Neostigmin
7. Metformin hangi ilaç grubundadır?  
   ✅ Biguanid · ✗ Sülfonilüre · ✗ İnsülin analoğu · ✗ Statin
8. ACE inhibitörlerinin en bilinen yan etkilerinden biri hangisidir?  
   ✅ Kuru öksürük · ✗ Saç dökülmesi · ✗ Dişlerde renk değişikliği · ✗ Hipoglisemi
9. Statinlerin etki mekanizması nedir?  
   ✅ HMG-KoA redüktaz inhibisyonu · ✗ Beta reseptör blokajı · ✗ Proton pompası inhibisyonu · ✗ COX inhibisyonu
10. Omeprazol hangi gruptandır?  
   ✅ Proton pompası inhibitörü · ✗ H1 antihistaminik · ✗ Antasit · ✗ Kalsiyum kanal blokeri
11. Aspirin hangi enzimi geri dönüşümsüz inhibe eder?  
   ✅ Siklooksijenaz (COX) · ✗ Lipoksijenaz · ✗ Monoamin oksidaz · ✗ Asetilkolinesteraz
12. Penisilinlerin etki mekanizması nedir?  
   ✅ Bakteri hücre duvarı sentezini inhibe eder · ✗ Protein sentezini (30S) inhibe eder · ✗ DNA giraz inhibisyonu · ✗ Folat sentezini inhibe eder
13. Tetrasiklinlerin küçük çocuklarda yaptığı tipik yan etki nedir?  
   ✅ Dişlerde kalıcı renk değişikliği · ✗ İşitme kaybı · ✗ Kırmızı adam sendromu · ✗ Hipertansiyon
14. Florokinolonların emilimini azaltan ve birlikte alınmaması gereken ürünler hangileridir?  
   ✅ Kalsiyum, magnezyum, alüminyum içeren antasitler · ✗ Su · ✗ C vitamini tableti · ✗ Yeşil çay
15. Greyfurt suyu hangi enzimi inhibe ederek bazı ilaçların kan düzeyini artırır?  
   ✅ CYP3A4 · ✗ CYP2D6 · ✗ MAO-B · ✗ Alkol dehidrogenaz
16. Digoksin toksisitesini kolaylaştıran elektrolit bozukluğu hangisidir?  
   ✅ Hipokalemi · ✗ Hiperkalemi · ✗ Hiponatremi · ✗ Hipokalsemi
17. Lityum tedavisinde dar terapötik aralık nedeniyle ne yapılmalıdır?  
   ✅ Serum lityum düzeyi izlenmeli · ✗ İlaç sadece aç karna alınmalı · ✗ Doz her gün iki katına çıkarılmalı · ✗ Hiçbir takip gerekmez
18. Açılmamış insülin kalemleri nasıl saklanır?  
   ✅ Buzdolabında 2–8 °C’de · ✗ Dondurucuda · ✗ Güneş alan pencere önünde · ✗ 40 °C’de
19. Aşıların soğuk zincirde saklanma sıcaklık aralığı genellikle nedir?  
   ✅ 2–8 °C · ✗ −20 °C · ✗ 15–25 °C · ✗ 30–35 °C
20. Türkiye’de kırmızı reçeteye tabi ilaç grubu hangisidir?  
   ✅ Uyuşturucu (narkotik) ilaçlar · ✗ Antibiyotikler · ✗ Vitaminler · ✗ Antihistaminikler
21. Türkiye’de yeşil reçete hangi ilaçlar için kullanılır?  
   ✅ Psikotrop ilaçlar · ✗ Antibiyotikler · ✗ Bitkisel ürünler · ✗ Aşılar
22. Gebelikte kesinlikle kontrendike, teratojen bir akne ilacı hangisidir?  
   ✅ İzotretinoin · ✗ Benzoil peroksit (topikal) · ✗ Azelaik asit · ✗ Eritromisin (topikal)
23. Levotiroksin genellikle nasıl alınmalıdır?  
   ✅ Sabah aç karnına · ✗ Yemekle birlikte gece · ✗ Süt ile · ✗ Kalsiyum ile birlikte
24. Alendronat (bisfosfonat) nasıl alınmalıdır?  
   ✅ Sabah aç karnına, bol suyla, 30 dk dik durarak · ✗ Yatarken sütle · ✗ Yemekten hemen sonra · ✗ Antasitle birlikte
25. Salbutamol hangi gruptandır?  
   ✅ Kısa etkili beta-2 agonist · ✗ İnhaler kortikosteroid · ✗ Lökotrien antagonisti · ✗ Antikolinerjik
26. Montelukast hangi gruptandır?  
   ✅ Lökotrien reseptör antagonisti · ✗ Beta-2 agonist · ✗ Antihistaminik H2 · ✗ Mast hücre stabilizatörü
27. Furosemid hangi diüretik grubundadır?  
   ✅ Kıvrım (loop) diüretiği · ✗ Tiyazid · ✗ Potasyum tutucu · ✗ Ozmotik
28. Spironolakton hangi diüretik grubundadır?  
   ✅ Potasyum tutucu (aldosteron antagonisti) · ✗ Kıvrım diüretiği · ✗ Tiyazid · ✗ Karbonik anhidraz inhibitörü
29. Sildenafil nitratlarla birlikte kullanılırsa ne olur?  
   ✅ Ciddi hipotansiyon · ✗ Hipertansif kriz · ✗ Hipoglisemi · ✗ Etkisi kaybolur, sorun olmaz
30. Metronidazol kullanırken alkol alınırsa ne görülebilir?  
   ✅ Disülfiram benzeri reaksiyon · ✗ Serotonin sendromu · ✗ Hipertansif kriz · ✗ Etkileşim yoktur
31. MAO inhibitörü kullanan hastada tiramin açısından zengin gıdalar neye yol açabilir?  
   ✅ Hipertansif kriz · ✗ Hipotansiyon · ✗ Hipoglisemi · ✗ Hiperkalemi
32. Biyoyararlanım ne demektir?  
   ✅ Sistemik dolaşıma değişmeden ulaşan ilaç oranı · ✗ İlacın raf ömrü · ✗ İlacın fiyatı · ✗ İlacın tadı
33. Yarılanma ömrü (t½) neyi ifade eder?  
   ✅ Plazma konsantrasyonunun yarıya inmesi için geçen süre · ✗ İlacın yarısının mide de kalması · ✗ Tabletin yarısını içmek · ✗ İlacın son kullanma tarihinin yarısı
34. Ağızdan alınan ilaçlarda ilk geçiş (ön sistemik) metabolizması başlıca nerede olur?  
   ✅ Karaciğerde (ve bağırsak duvarında) · ✗ Böbrekte · ✗ Akciğerde · ✗ Deride
35. Jenerik ilaç nedir?  
   ✅ Orijinal ilaçla aynı etken maddeyi içeren biyoeşdeğer ilaç · ✗ Reçetesiz bitkisel ürün · ✗ Sadece hastanede kullanılan ilaç · ✗ Etkisi kanıtlanmamış ilaç
36. Türkiye’de ilaçların üretimden hastaya kadar karekodla izlendiği sistem hangisidir?  
   ✅ İTS (İlaç Takip Sistemi) · ✗ MERNİS · ✗ UYAP · ✗ e-Nabız Takas
37. Türkiye’de eczane açabilmenin temel şartı nedir?  
   ✅ Eczacı diplomasına sahip olmak ve ruhsat almak · ✗ Ticaret odasına kayıt yeterlidir · ✗ Sadece sermaye yeterlidir · ✗ Hekim olmak
38. Klopidogrel hangi gruptandır?  
   ✅ Antiagregan (P2Y12 inhibitörü) · ✗ Antikoagülan (K vitamini antagonisti) · ✗ Trombolitik · ✗ Statin
39. Amoksisilin + klavulanik asit kombinasyonunda klavulanik asidin görevi nedir?  
   ✅ Beta-laktamaz inhibitörü · ✗ Mide koruyucu · ✗ Ağrı kesici · ✗ Antihistaminik
40. Antibiyotik direncini azaltmak için hastaya verilecek doğru öneri hangisidir?  
   ✅ Tedavi süresini doktorun önerdiği kadar tamamlamak · ✗ İyileşince hemen bırakmak · ✗ Kalan ilacı başkasına vermek · ✗ Her soğuk algınlığında antibiyotik kullanmak

### 🩺 Tıp (hekimlik) → Hekim (32 soru)

Açtığı işletmeler: poliklinik, ozel-hastane · Avantaj: Poliklinik ve özel hastane açabilirsin (mesul müdür sen olursun).

1. Erişkinde normal istirahat kalp hızı aralığı nedir?  
   ✅ 60–100/dk · ✗ 30–50/dk · ✗ 120–160/dk · ✗ 180–220/dk
2. Kalbin doğal uyarı merkezi (pacemaker) hangisidir?  
   ✅ Sinoatriyal (SA) düğüm · ✗ Atriyoventriküler düğüm · ✗ His demeti · ✗ Purkinje lifleri
3. İnsülin pankreasta hangi hücrelerden salgılanır?  
   ✅ Beta hücreleri · ✗ Alfa hücreleri · ✗ Delta hücreleri · ✗ Asiner hücreler
4. HbA1c neyi gösterir?  
   ✅ Son 2–3 aydaki ortalama kan şekerini · ✗ Anlık kan şekerini · ✗ Kolesterol düzeyini · ✗ Böbrek fonksiyonunu
5. Anafilakside ilk basamak ilaç nedir?  
   ✅ Adrenalin (kas içi) · ✗ Parasetamol · ✗ Antibiyotik · ✗ Diüretik
6. Erişkin kalp masajında (KPR) bası hızı dakikada kaç olmalıdır?  
   ✅ 100–120 · ✗ 40–60 · ✗ 60–80 · ✗ 150–180
7. Erişkin KPR’de göğüs bası derinliği ne olmalıdır?  
   ✅ 5–6 cm · ✗ 1–2 cm · ✗ 8–10 cm · ✗ 12 cm
8. Miyokard hasarında yüksek özgüllüğü olan kan belirteci hangisidir?  
   ✅ Troponin · ✗ Amilaz · ✗ Bilirubin · ✗ Kreatinin
9. Tüberkülozun etkeni nedir?  
   ✅ Mycobacterium tuberculosis · ✗ Streptococcus pneumoniae · ✗ Plasmodium vivax · ✗ Candida albicans
10. Sıtmanın etkeni hangisidir?  
   ✅ Plasmodium türleri · ✗ Trypanosoma · ✗ Leishmania · ✗ Giardia
11. Hepatit B’nin başlıca bulaşma yolu nedir?  
   ✅ Kan ve vücut sıvıları · ✗ Solunum yolu (öksürük) · ✗ Sivrisinek · ✗ Dokunma ile cilt
12. Apandisitte ağrı tipik olarak nerede yerleşir?  
   ✅ Sağ alt kadranda · ✗ Sol üst kadranda · ✗ Boyunda · ✗ Sol omuzda
13. Demir eksikliği anemisinde ortalama eritrosit hacmi (MCV) genellikle nasıldır?  
   ✅ Düşük (mikrositer) · ✗ Yüksek (makrositer) · ✗ Normal ve değişmez · ✗ Ölçülemez
14. B12 vitamini eksikliği anemisi tipik olarak nasıldır?  
   ✅ Makrositer (megaloblastik) · ✗ Mikrositer · ✗ Hemolitik · ✗ Aplastik
15. Böbreğin işlevsel birimi nedir?  
   ✅ Nefron · ✗ Alveol · ✗ Nöron · ✗ Hepatosit
16. Glasgow Koma Skalası’nın en düşük puanı kaçtır?  
   ✅ 3 · ✗ 0 · ✗ 1 · ✗ 5
17. Glasgow Koma Skalası’nın en yüksek puanı kaçtır?  
   ✅ 15 · ✗ 10 · ✗ 20 · ✗ 12
18. İskemik inmede trombolitik tedavi için genel zaman penceresi nedir?  
   ✅ Belirtilerden sonraki ilk 4,5 saat · ✗ İlk 3 gün · ✗ İlk 1 hafta · ✗ Zaman sınırı yoktur
19. Antibiyotikler hangi enfeksiyonlarda etkisizdir?  
   ✅ Viral enfeksiyonlarda · ✗ Bakteriyel pnömonide · ✗ İdrar yolu enfeksiyonunda · ✗ Bakteriyel menenjitte
20. Hafif-orta dehidratasyonda ilk tedavi seçeneği nedir?  
   ✅ Ağızdan sıvı-elektrolit (ORS) · ✗ Hemen ameliyat · ✗ Antibiyotik · ✗ Aç bırakma
21. Erişkinde normal solunum sayısı dakikada kaçtır?  
   ✅ 12–20 · ✗ 4–6 · ✗ 30–40 · ✗ 50–60
22. Sağlıklı erişkinde oksijen satürasyonu normalde kaçtır?  
   ✅ %95 ve üzeri · ✗ %70 · ✗ %50 · ✗ %80
23. Akut koroner sendrom şüphesinde (kontrendikasyon yoksa) hemen çiğnetilen ilaç hangisidir?  
   ✅ Aspirin · ✗ Parasetamol · ✗ İbuprofen · ✗ Antihistaminik
24. Bilinci açık hipoglisemik hastaya ilk yapılacak nedir?  
   ✅ Ağızdan hızlı emilen şeker vermek · ✗ İnsülin yapmak · ✗ Uyumasını beklemek · ✗ Su içirip beklemek
25. Kızamık aşısı hangi kombine aşının içinde yer alır?  
   ✅ KKK (kızamık-kızamıkçık-kabakulak) · ✗ DaBT · ✗ BCG · ✗ OPA
26. Türkiye’de acil sağlık hizmetleri numarası hangisidir?  
   ✅ 112 · ✗ 155 · ✗ 110 · ✗ 182
27. Osteoporozu değerlendirmede kullanılan temel test nedir?  
   ✅ Kemik mineral yoğunluğu ölçümü (DEXA) · ✗ EKG · ✗ Spirometri · ✗ EEG
28. Tip 1 diyabetin temel nedeni nedir?  
   ✅ Pankreas beta hücrelerinin otoimmün yıkımı · ✗ Aşırı tuz tüketimi · ✗ Yüksek tansiyon · ✗ Vitamin C eksikliği
29. Kan basıncında ofis ölçümüne göre hipertansiyon eşiği genellikle nedir?  
   ✅ 140/90 mmHg ve üzeri · ✗ 100/60 mmHg · ✗ 120/70 mmHg · ✗ 90/50 mmHg
30. Erişkinde normal vücut sıcaklığı yaklaşık ne aralıktadır?  
   ✅ 36,5–37,5 °C · ✗ 34–35 °C · ✗ 38,5–39,5 °C · ✗ 40–41 °C
31. Kemik iliğinde üretilen ve oksijen taşıyan hücre hangisidir?  
   ✅ Eritrosit · ✗ Lökosit · ✗ Trombosit · ✗ Lenfosit
32. Penisilin alerjisinin en ağır reaksiyonu hangisidir?  
   ✅ Anafilaksi · ✗ Hafif kaşıntı · ✗ Baş ağrısı · ✗ Uykusuzluk

### 🦷 Diş hekimliği → Diş Hekimi (30 soru)

Açtığı işletmeler: dis-klinigi · Avantaj: Diş kliniği açabilirsin.

1. Yetişkinde yirmi yaş dişleri dahil kalıcı diş sayısı kaçtır?  
   ✅ 32 · ✗ 28 · ✗ 20 · ✗ 36
2. Süt dişi sayısı kaçtır?  
   ✅ 20 · ✗ 24 · ✗ 28 · ✗ 32
3. Diş çürüğünde başlıca rol oynayan bakteri hangisidir?  
   ✅ Streptococcus mutans · ✗ Escherichia coli · ✗ Staphylococcus aureus · ✗ Helicobacter pylori
4. Diş minesinin ana minerali nedir?  
   ✅ Hidroksiapatit · ✗ Kalsit · ✗ Kuvars · ✗ Demir oksit
5. İnsan vücudunun en sert dokusu hangisidir?  
   ✅ Diş minesi · ✗ Kemik · ✗ Dentin · ✗ Kıkırdak
6. Florür çürüğü nasıl önler?  
   ✅ Mineyi asitlere karşı dirençli hale getirir · ✗ Bakterileri tamamen öldürür · ✗ Diş eti büyütür · ✗ Tükürüğü azaltır
7. Kanal tedavisi hangi dokuyu tedavi eder?  
   ✅ Pulpa (diş özü) · ✗ Mine · ✗ Diş eti · ✗ Çene kemiği
8. Diş eti iltihabının tıbbi adı nedir?  
   ✅ Gingivitis · ✗ Periodontitis · ✗ Stomatit · ✗ Tonsillit
9. Diş destek dokularında iltihap ve kemik kaybı ile seyreden hastalık hangisidir?  
   ✅ Periodontitis · ✗ Gingivitis · ✗ Pulpitis · ✗ Glossitis
10. İlk kalıcı büyük azı dişi genellikle kaç yaşında sürer?  
   ✅ Yaklaşık 6 yaş · ✗ Yaklaşık 2 yaş · ✗ Yaklaşık 12 yaş · ✗ Yaklaşık 18 yaş
11. Dişler arası temizlik için önerilen araç hangisidir?  
   ✅ Diş ipi veya arayüz fırçası · ✗ Kürdan ile kazıma · ✗ Sadece gargara · ✗ Tel fırça
12. Diş taşı (tartar) nedir?  
   ✅ Mineralleşmiş bakteri plağı · ✗ Dolgu artığı · ✗ Diş minesi kırığı · ✗ Yiyecek boyası
13. Diş hekimliğinde sık kullanılan amid grubu lokal anestezik hangisidir?  
   ✅ Lidokain (veya artikain) · ✗ Morfin · ✗ Diazepam · ✗ Propofol
14. Lokal anesteziklere etki süresini uzatmak için eklenen vazokonstriktör hangisidir?  
   ✅ Adrenalin (epinefrin) · ✗ Atropin · ✗ Heparin · ✗ İnsülin
15. Diş röntgeninde çürük genellikle nasıl görünür?  
   ✅ Radyolusent (koyu) alan · ✗ Parlak beyaz kitle · ✗ Hiç görünmez · ✗ Metal gibi opak
16. Ortodonti hangi konuyla ilgilenir?  
   ✅ Diş ve çene düzensizlikleri · ✗ Diş çekimi · ✗ Diş eti hastalıkları · ✗ Ağız kanserleri
17. Kayıp dişin yerine çene kemiğine yerleştirilen titanyum vidaya ne denir?  
   ✅ İmplant · ✗ Köprü · ✗ Kuron · ✗ Fissür örtücü
18. Işıkla sertleşen beyaz dolgu malzemesi hangisidir?  
   ✅ Kompozit rezin · ✗ Amalgam · ✗ Altın inley · ✗ Geçici dolgu (çinko oksit öjenol)
19. Bruksizm nedir?  
   ✅ Diş gıcırdatma/sıkma · ✗ Diş eti çekilmesi · ✗ Ağız kokusu · ✗ Diş eksikliği
20. Ağız kuruluğunun tıbbi adı nedir?  
   ✅ Kserostomi · ✗ Halitozis · ✗ Sialore · ✗ Disfaji
21. Tükürüğün çürükten koruyucu özelliği nedir?  
   ✅ Asitleri tamponlar ve remineralizasyona yardım eder · ✗ Bakteri üretir · ✗ Mineyi eritir · ✗ Şeker üretir
22. Fissür örtücü (sealant) ne amaçla uygulanır?  
   ✅ Azı dişlerinin çukurlarını çürüğe karşı korumak · ✗ Diş beyazlatmak · ✗ Diş eti tedavisi · ✗ Kanal tedavisi
23. Diş çekimi sonrası pıhtının kaybıyla oluşan ağrılı duruma ne denir?  
   ✅ Kuru soket (alveolit) · ✗ Pulpitis · ✗ Gingivitis · ✗ Sinüzit
24. Süt dişinde kron pulpasının çıkarılması işlemine ne denir?  
   ✅ Pulpotomi · ✗ Apikoektomi · ✗ Gingivektomi · ✗ Kürtaj
25. Yirmi yaş dişi hangi diş sınıfındadır?  
   ✅ Üçüncü büyük azı (molar) · ✗ Kesici · ✗ Köpek dişi · ✗ Küçük azı
26. Ağız kanseri için önemli risk faktörleri hangileridir?  
   ✅ Tütün ve alkol kullanımı · ✗ Diş ipi kullanmak · ✗ Su içmek · ✗ Florürlü macun
27. Dişlerin günde en az kaç kez fırçalanması önerilir?  
   ✅ 2 kez · ✗ Haftada 1 kez · ✗ Ayda 1 kez · ✗ Hiç gerekmez
28. Erişkin florürlü diş macunlarında yaklaşık florür içeriği nedir?  
   ✅ 1000–1500 ppm · ✗ 10 ppm · ✗ 20.000 ppm · ✗ 0 ppm
29. Çocuklarda biberon çürüğü riskini artıran alışkanlık hangisidir?  
   ✅ Şekerli içecekle uykuya dalma · ✗ Su içme · ✗ Diş fırçalama · ✗ Diş hekimine gitme
30. Diş eti çekilmesinin sık nedenlerinden biri hangisidir?  
   ✅ Sert ve hatalı fırçalama, periodontal hastalık · ✗ Fazla su içmek · ✗ Florürlü macun · ✗ Sakız çiğnemek

### 🧾 Mali müşavirlik → Serbest Muhasebeci Mali Müşavir (32 soru)

Açtığı işletmeler: mali-musavirlik · Avantaj: Mali müşavirlik bürosu açabilirsin; daire satışlarındaki oyun vergin %10 azalır.

1. Türkiye’de genel KDV oranı (2023’ten itibaren) kaçtır?  
   ✅ %20 · ✗ %18 · ✗ %8 · ✗ %1
2. Türkiye’de kurumlar vergisi genel oranı (2023 itibarıyla) kaçtır?  
   ✅ %25 · ✗ %10 · ✗ %50 · ✗ %5
3. Bilançonun temel eşitliği hangisidir?  
   ✅ Aktif = Borçlar + Özkaynak · ✗ Gelir = Gider · ✗ Kasa = Banka · ✗ Satış = Maliyet
4. Tek Düzen Hesap Planı’nda 100 numaralı hesap hangisidir?  
   ✅ Kasa · ✗ Bankalar · ✗ Alıcılar · ✗ Sermaye
5. Tek Düzen Hesap Planı’nda 102 numaralı hesap hangisidir?  
   ✅ Bankalar · ✗ Kasa · ✗ Satıcılar · ✗ Yurt içi satışlar
6. Tek Düzen Hesap Planı’nda 120 numaralı hesap hangisidir?  
   ✅ Alıcılar · ✗ Satıcılar · ✗ Kasa · ✗ Hesaplanan KDV
7. Tek Düzen Hesap Planı’nda 320 numaralı hesap hangisidir?  
   ✅ Satıcılar · ✗ Alıcılar · ✗ Bankalar · ✗ Sermaye
8. Tek Düzen Hesap Planı’nda 600 numaralı hesap hangisidir?  
   ✅ Yurt içi satışlar · ✗ Yurt dışı satışlar · ✗ Satışların maliyeti · ✗ Kasa
9. 391 numaralı hesap hangisidir?  
   ✅ Hesaplanan KDV · ✗ İndirilecek KDV · ✗ Sermaye · ✗ Bankalar
10. 191 numaralı hesap hangisidir?  
   ✅ İndirilecek KDV · ✗ Hesaplanan KDV · ✗ Alıcılar · ✗ Kasa
11. 500 numaralı hesap hangisidir?  
   ✅ Sermaye · ✗ Kasa · ✗ Satıcılar · ✗ Yurt içi satışlar
12. Amortisman nedir?  
   ✅ Duran varlık maliyetinin faydalı ömrüne dağıtılması · ✗ Kasadaki para sayımı · ✗ Satış iskontosu · ✗ Vergi cezası
13. Çift taraflı kayıt ilkesi neyi ifade eder?  
   ✅ Her işlem en az bir hesaba borç, bir hesaba alacak yazılır ve toplamlar eşittir · ✗ Her işlem iki kez kaydedilir · ✗ Sadece nakit işlemler kaydedilir · ✗ Borç ve alacak hiç eşit olmaz
14. Yevmiye defteri nedir?  
   ✅ İşlemlerin tarih sırasıyla kaydedildiği defter · ✗ Hesapların özetlendiği tablo · ✗ Personel listesi · ✗ Stok sayım listesi
15. Büyük defter (defter-i kebir) neyi gösterir?  
   ✅ Kayıtların hesap bazında toplandığı defteri · ✗ Sadece kasa hareketlerini · ✗ Sadece vergileri · ✗ Sadece satışları
16. Dönem kâr veya zararı hangi tabloda görülür?  
   ✅ Gelir tablosu · ✗ Mizan · ✗ Envanter defteri · ✗ Kasa defteri
17. Dönemsellik kavramı neyi ifade eder?  
   ✅ Gelir ve giderlerin ait oldukları döneme kaydedilmesini · ✗ İşletmenin süresiz olduğunu · ✗ Paranın değerinin sabit olduğunu · ✗ Tüm işlemlerin yıl sonunda kaydedilmesini
18. İhtiyatlılık kavramı neyi ifade eder?  
   ✅ Olası gider ve zararların dikkate alınmasını, gelirin kesinleşmeden kaydedilmemesini · ✗ Tüm gelirlerin önceden kaydedilmesini · ✗ Hiç gider yazılmamasını · ✗ Sadece nakit esası
19. FIFO stok değerleme yöntemi nedir?  
   ✅ İlk giren ilk çıkar · ✗ Son giren ilk çıkar · ✗ Ağırlıklı ortalama · ✗ Rastgele seçim
20. Türkiye’de serbest muhasebeci mali müşavirlik mesleğini düzenleyen kanun hangisidir?  
   ✅ 3568 sayılı Kanun · ✗ 4708 sayılı Kanun · ✗ 3194 sayılı Kanun · ✗ 2863 sayılı Kanun
21. Vergi Usul Kanunu’na göre defter ve belgelerin saklama süresi kaç yıldır?  
   ✅ 5 yıl · ✗ 1 yıl · ✗ 2 yıl · ✗ 20 yıl
22. e-Fatura uygulamasını yöneten kurum hangisidir?  
   ✅ Gelir İdaresi Başkanlığı · ✗ SGK · ✗ TÜİK · ✗ BDDK
23. Brüt satış kârı nasıl hesaplanır?  
   ✅ Net satışlar − satışların maliyeti · ✗ Sermaye − borçlar · ✗ Kasa + banka · ✗ Gelir vergisi − KDV
24. Cari oran nasıl hesaplanır?  
   ✅ Dönen varlıklar / kısa vadeli yabancı kaynaklar · ✗ Net kâr / satışlar · ✗ Özkaynak / aktif · ✗ Stok / satış
25. Özkaynak kârlılığı (ROE) nasıl hesaplanır?  
   ✅ Net kâr / özkaynak · ✗ Satış / stok · ✗ Borç / özkaynak · ✗ Kasa / banka
26. Stopaj nedir?  
   ✅ Ödeme sırasında kaynakta yapılan vergi kesintisi · ✗ Satış iskontosu · ✗ Banka faizi · ✗ Gümrük vergisi
27. Türkiye’de gelir vergisi tarifesi nasıl bir yapıdadır?  
   ✅ Artan oranlı (dilimli) · ✗ Herkese sabit oran · ✗ Sadece şirketlere uygulanır · ✗ Azalan oranlı
28. Normal mükellefte KDV beyanı hangi dönemle verilir?  
   ✅ Aylık · ✗ On yıllık · ✗ Günlük · ✗ Beş yıllık
29. Muhtasar beyanname neyle ilgilidir?  
   ✅ Kaynakta kesilen vergilerin (stopaj) beyanı · ✗ Gümrük işlemleri · ✗ Tapu harcı · ✗ Emlak vergisi
30. Kasa hesabı alacak bakiyesi verirse bu neyi gösterir?  
   ✅ Kayıt hatası (kasa eksi bakiye veremez) · ✗ Normal bir durum · ✗ Yüksek kâr · ✗ Vergi indirimi
31. Mizan nedir?  
   ✅ Hesapların borç-alacak toplam ve bakiyelerini gösteren kontrol tablosu · ✗ Personel bordrosu · ✗ Satış faturası · ✗ Banka dekontu
32. Dönem sonunda hazırlanan iki temel mali tablo hangileridir?  
   ✅ Bilanço ve gelir tablosu · ✗ Fatura ve irsaliye · ✗ Çek ve senet · ✗ Bordro ve puantaj

### 📐 Mimarlık → Mimar (32 soru)

Açtığı işletmeler: mimarlik-ofisi · Avantaj: Mimarlık ofisi açabilirsin; proje ve ruhsat bedelin %15 azalır.

1. KAKS (emsal) neyi ifade eder?  
   ✅ Toplam inşaat alanının parsel alanına oranı · ✗ Bina taban alanının parsel alanına oranı · ✗ Bina yüksekliği · ✗ Kat sayısı
2. TAKS neyi ifade eder?  
   ✅ Bina taban alanının parsel alanına oranı · ✗ Toplam inşaat alanının parsel alanına oranı · ✗ Yeşil alan oranı · ✗ Yol genişliği
3. 1.000 m² parselde KAKS 1,50 ise toplam emsal alanı kaçtır?  
   ✅ 1.500 m² · ✗ 150 m² · ✗ 1.000 m² · ✗ 2.500 m²
4. 1.000 m² parselde TAKS 0,40 ise en fazla taban alanı kaçtır?  
   ✅ 400 m² · ✗ 40 m² · ✗ 1.400 m² · ✗ 600 m²
5. Uygulama imar planlarının ölçeği genellikle nedir?  
   ✅ 1/1000 · ✗ 1/100.000 · ✗ 1/50 · ✗ 1/25.000
6. Nazım imar planlarında yaygın kullanılan ölçek hangisidir?  
   ✅ 1/5000 · ✗ 1/50 · ✗ 1/200 · ✗ 1/20
7. Planlı Alanlar İmar Yönetmeliği’ne göre ön bahçe mesafesi (aksi belirtilmedikçe) en az kaç metredir?  
   ✅ 5 m · ✗ 1 m · ✗ 15 m · ✗ 0 m
8. Planlı Alanlar İmar Yönetmeliği’ne göre yan bahçe mesafesi (aksi belirtilmedikçe) en az kaç metredir?  
   ✅ 3 m · ✗ 0,5 m · ✗ 10 m · ✗ 8 m
9. Türkiye Bina Deprem Yönetmeliği (TBDY) hangi yıl yayımlanmıştır?  
   ✅ 2018 · ✗ 1975 · ✗ 1998 · ✗ 2023
10. Binalarda ısı yalıtımı kuralları hangi standarda dayanır?  
   ✅ TS 825 · ✗ TS 500 · ✗ ISO 9001 · ✗ TS EN 206
11. Binaların Yangından Korunması Yönetmeliği’ne göre "yüksek bina" hangisidir?  
   ✅ Bina yüksekliği 21,50 m’den fazla olan · ✗ 6,50 m’den yüksek olan · ✗ Her apartman · ✗ Sadece gökdelenler (200 m üstü)
12. Planlı Alanlar İmar Yönetmeliği’ne göre asansör hangi binalarda zorunludur?  
   ✅ Bodrum dahil 4 ve daha fazla katlı binalarda · ✗ Sadece 20 katın üstünde · ✗ Hiçbir binada zorunlu değildir · ✗ Tek katlı evlerde
13. Otopark Yönetmeliği neyi düzenler?  
   ✅ Yapılarda gerekli park yeri ihtiyacını · ✗ Asansör bakımını · ✗ Yangın tüplerini · ✗ Cephe renklerini
14. Merdiven basamak boyutlandırmasında kullanılan Blondel bağıntısı hangisidir?  
   ✅ 2h + b ≈ 60–64 cm · ✗ h + b = 100 cm · ✗ h = b · ✗ 3h − b = 10 cm
15. Çekme mesafesi nedir?  
   ✅ Binanın parsel sınırlarından bırakılması gereken uzaklık · ✗ Asansör hızı · ✗ Kat yüksekliği · ✗ Çatı eğimi
16. Yapı ruhsatını kim verir?  
   ✅ Belediye (veya il özel idaresi) · ✗ Tapu müdürlüğü · ✗ Muhtarlık · ✗ Noter
17. Halk arasında "iskân" olarak bilinen belge hangisidir?  
   ✅ Yapı kullanma izin belgesi · ✗ Yapı ruhsatı · ✗ Tapu senedi · ✗ Zemin etüdü
18. Kuzey yarımkürede en çok güneş alan cephe hangisidir?  
   ✅ Güney · ✗ Kuzey · ✗ Doğu · ✗ Batı
19. Betonarme çerçeve taşıyıcı sistemin temel elemanları hangileridir?  
   ✅ Kolon, kiriş, döşeme · ✗ Kapı, pencere, çatı · ✗ Tuğla, sıva, boya · ✗ Parke, fayans, alçı
20. Betonarme perde duvarların başlıca görevi nedir?  
   ✅ Deprem ve rüzgâr gibi yatay yüklere karşı rijitlik sağlamak · ✗ Isı yalıtımı · ✗ Dekorasyon · ✗ Su yalıtımı
21. Engelli rampalarında önerilen en fazla eğim genellikle ne kadardır (TS 9111)?  
   ✅ %8 · ✗ %30 · ✗ %50 · ✗ %1
22. 1/100 ölçekli çizimde 1 cm gerçekte kaç metredir?  
   ✅ 1 m · ✗ 10 m · ✗ 0,1 m · ✗ 100 m
23. Hangisi emsal dışı tutulabilen alanlara örnektir?  
   ✅ Merdiven evi ve asansör boşluğu · ✗ Salon · ✗ Yatak odası · ✗ Mutfak
24. Planlı Alanlar İmar Yönetmeliği’nde konutlar için kat yüksekliği (döşeme üstünden döşeme üstüne) olarak kabul edilen değer nedir?  
   ✅ 3,00 m · ✗ 1,50 m · ✗ 6,00 m · ✗ 2,00 m
25. "Islak hacim" hangi mekânları kapsar?  
   ✅ Banyo, WC, mutfak gibi suyla temas eden mekânları · ✗ Salonları · ✗ Balkonları · ✗ Çatı katlarını
26. Türkiye’de mimarların bağlı olduğu meslek örgütü hangisidir?  
   ✅ Mimarlar Odası (TMMOB) · ✗ Barolar Birliği · ✗ Tabipler Birliği · ✗ Ticaret Odası
27. Yağmur suyu hasadının amacı nedir?  
   ✅ Yağmur suyunu toplayıp yeniden kullanmak · ✗ Binayı ısıtmak · ✗ Zemini kurutmak · ✗ Elektrik üretmek
28. Akustik konforda ses düzeyi hangi birimle ölçülür?  
   ✅ Desibel (dB) · ✗ Lümen · ✗ Pascal · ✗ Kelvin
29. Saçak nedir?  
   ✅ Çatının dış duvardan taşan kısmı · ✗ Bodrum kat · ✗ Asansör kuyusu · ✗ Temel
30. Mimari projede "vaziyet planı" neyi gösterir?  
   ✅ Binanın parsel içindeki yerleşimini · ✗ Elektrik tesisatını · ✗ Mobilya yerleşimini · ✗ Statik hesapları
31. Pasif ev tasarımında temel hedef nedir?  
   ✅ Çok düşük enerji ihtiyacı ile konfor · ✗ En yüksek bina olmak · ✗ Penceresiz tasarım · ✗ Sadece süsleme
32. Kentsel dönüşümü düzenleyen temel kanun hangisidir?  
   ✅ 6306 sayılı Afet Riski Altındaki Alanların Dönüştürülmesi Hakkında Kanun · ✗ 5510 sayılı Kanun · ✗ 213 sayılı VUK · ✗ 6102 sayılı TTK

### 🏗 İnşaat mühendisliği → İnşaat Mühendisi (30 soru)

Açtığı işletmeler: — · Avantaj: Şantiyelerin %5 daha hızlı ilerler.

1. C25/30 beton sınıfında "25" neyi ifade eder?  
   ✅ Silindir numune karakteristik basınç dayanımı 25 MPa · ✗ Çimento miktarı 25 kg · ✗ Su miktarı 25 litre · ✗ Kür süresi 25 gün
2. Betonun basınç dayanımı standart olarak kaç günlük numunede değerlendirilir?  
   ✅ 28 gün · ✗ 1 gün · ✗ 7 yıl · ✗ 365 gün
3. B420C inşaat demirinde 420 neyi ifade eder?  
   ✅ Akma dayanımı 420 MPa · ✗ Çapı 420 mm · ✗ Boyu 420 cm · ✗ Ağırlığı 420 kg
4. Beton hangi kuvvete karşı dayanıklı, hangisine karşı zayıftır?  
   ✅ Basınca dayanıklı, çekmeye zayıf · ✗ Çekmeye dayanıklı, basınca zayıf · ✗ İkisine de zayıf · ✗ İkisine de eşit dayanıklı
5. Betona fazla su katılması ne sonuç verir?  
   ✅ Dayanımı düşürür · ✗ Dayanımı artırır · ✗ Etkisi yoktur · ✗ Betonu yalıtır
6. Beton kürü nedir?  
   ✅ Prizden sonra betonun nemli tutularak bakımı · ✗ Betonu boyamak · ✗ Betonu kırmak · ✗ Betona demir eklemek
7. Zemin etüdünün temel amacı nedir?  
   ✅ Zeminin taşıma gücü ve özelliklerini belirlemek · ✗ Binanın rengini seçmek · ✗ Satış fiyatını belirlemek · ✗ Mobilya seçmek
8. Sıvılaşma riski en çok hangi zeminde görülür?  
   ✅ Suya doygun gevşek kum · ✗ Sağlam kaya · ✗ Kuru sert kil · ✗ Granit
9. "Güçlü kolon – zayıf kiriş" ilkesinin amacı nedir?  
   ✅ Depremde hasarın kirişlerde oluşup kolon göçmesinin önlenmesi · ✗ Daha az beton kullanmak · ✗ Daha ince kolon yapmak · ✗ Estetik görünüm
10. Etriyeler kolon ve kirişte nerede sıklaştırılır?  
   ✅ Uç (sarılma) bölgelerinde · ✗ Sadece ortada · ✗ Hiçbir yerde · ✗ Sadece temelde
11. Deprem yükleri yapıya ağırlıklı olarak hangi yönde etki eder?  
   ✅ Yatay · ✗ Sadece düşey · ✗ Sadece çapraz yukarı · ✗ Etki etmez
12. Türkiye Deprem Tehlike Haritası’nı yayımlayan kurum hangisidir?  
   ✅ AFAD · ✗ TÜİK · ✗ SGK · ✗ TCMB
13. Pas payı (beton örtüsü) ne işe yarar?  
   ✅ Donatıyı korozyon ve yangına karşı korur, aderansı sağlar · ✗ Betonu süsler · ✗ Su tüketimini artırır · ✗ Kalıbı korur
14. Hazır betonun şantiyede işlenebilirliğini kontrol etmek için yapılan test hangisidir?  
   ✅ Çökme (slump) testi · ✗ Çekme testi · ✗ Yorulma testi · ✗ Sertlik (Brinell) testi
15. Gerilme birimi olarak hangisi kullanılır?  
   ✅ MPa (N/mm²) · ✗ kg/m³ · ✗ kWh · ✗ dB
16. Moment birimi hangisidir?  
   ✅ kN·m · ✗ kN/m² · ✗ m/s · ✗ kg
17. Radye temel nedir?  
   ✅ Yapının tüm alanını taşıyan tek plak temel · ✗ Tek kolon altındaki küçük temel · ✗ Kazık başlığı · ✗ Çatı elemanı
18. Kazıklı temel ne zaman tercih edilir?  
   ✅ Yüzeydeki zemin zayıfsa yükü derindeki sağlam tabakaya iletmek için · ✗ Zemin çok sağlamsa · ✗ Bina tek katlıysa her zaman · ✗ Bina ahşapsa
19. İksa nedir?  
   ✅ Kazı çevresini destekleyen yapı sistemi · ✗ Çatı kaplaması · ✗ Asansör türü · ✗ Boya tekniği
20. Ölü yük neyi ifade eder?  
   ✅ Yapının kendi ağırlığını · ✗ İnsan ve eşya yükünü · ✗ Rüzgâr yükünü · ✗ Kar yükünü
21. Hareketli yüke örnek hangisidir?  
   ✅ İnsanlar ve eşyalar · ✗ Kolonun ağırlığı · ✗ Döşemenin ağırlığı · ✗ Duvar ağırlığı
22. Sehim nedir?  
   ✅ Eleman eğilmesi sonucu oluşan düşey yer değiştirme · ✗ Betonun rengi · ✗ Demir çapı · ✗ Kalıp süresi
23. Su/çimento oranı düşürülürse ne olur?  
   ✅ Dayanım ve dayanıklılık artar · ✗ Dayanım düşer · ✗ Beton hiç donmaz · ✗ Değişiklik olmaz
24. Agrega nedir?  
   ✅ Kum, çakıl, kırmataş gibi beton dolgu malzemesi · ✗ Katkı kimyasalı · ✗ Kalıp yağı · ✗ Boya
25. Soğuk havada beton dökümünde ne yapılmalıdır?  
   ✅ Antifriz katkı, ısıtma ve koruma önlemleri alınmalı · ✗ Fazla su eklenmeli · ✗ Kür yapılmamalı · ✗ Kalıp hemen alınmalı
26. Yüksekte çalışmada en temel güvenlik önlemi nedir?  
   ✅ Düşmeye karşı korkuluk ve emniyet kemeri · ✗ Hızlı çalışmak · ✗ Kask takmamak · ✗ Gece çalışmak
27. Türkiye’de yapı denetimini düzenleyen kanun hangisidir?  
   ✅ 4708 sayılı Yapı Denetimi Hakkında Kanun · ✗ 3568 sayılı Kanun · ✗ 6502 sayılı Kanun · ✗ 1136 sayılı Kanun
28. Hafriyat ne demektir?  
   ✅ Kazı işi · ✗ Boya işi · ✗ Elektrik tesisatı · ✗ Mobilya montajı
29. Çelikte korozyon nedir?  
   ✅ Paslanma · ✗ Sertleşme · ✗ Erime · ✗ Genleşme
30. Kalıp alma süresi temelde neye bağlıdır?  
   ✅ Betonun yeterli dayanıma ulaşmasına · ✗ Haftanın gününe · ✗ Binanın rengine · ✗ İşçi sayısına

### 🌾 Ziraat mühendisliği → Ziraat Mühendisi (30 soru)

Açtığı işletmeler: — · Avantaj: Tarla ve bahçe hasadın %10 artar.

1. Buğday hangi bitki familyasındandır?  
   ✅ Buğdaygiller (Poaceae) · ✗ Baklagiller · ✗ Gülgiller · ✗ Turpgiller
2. Baklagiller köklerindeki bakterilerle toprağa hangi elementi kazandırır?  
   ✅ Azot · ✗ Demir · ✗ Kükürt · ✗ Kurşun
3. Toprak pH’ı 7 ise toprak nasıldır?  
   ✅ Nötr · ✗ Çok asidik · ✗ Çok bazik · ✗ Tuzlu
4. Asidik toprakların ıslahında ne uygulanır?  
   ✅ Kireçleme · ✗ Tuzlama · ✗ Kükürt ekleme · ✗ Asit ekleme
5. NPK gübresinde K neyi ifade eder?  
   ✅ Potasyum · ✗ Kalsiyum · ✗ Karbon · ✗ Kobalt
6. Fotosentezde bitkiler havadan hangi gazı alır?  
   ✅ Karbondioksit · ✗ Oksijen · ✗ Azot · ✗ Helyum
7. Damla sulamanın en önemli avantajı nedir?  
   ✅ Su tasarrufu ve suyun doğrudan kök bölgesine verilmesi · ✗ Daha çok su harcaması · ✗ Toprağı tuzlandırması · ✗ Yabancı otları artırması
8. Ekim nöbetinin (münavebe) amacı nedir?  
   ✅ Toprak verimini korumak, hastalık-zararlı döngüsünü kırmak · ✗ Hep aynı ürünü ekmek · ✗ Gübreyi artırmak · ✗ Sulamayı kesmek
9. Dünyada fındık üretiminde lider ülke hangisidir?  
   ✅ Türkiye · ✗ Brezilya · ✗ Kanada · ✗ Mısır
10. Türkiye’de çay tarımının en yoğun yapıldığı il hangisidir?  
   ✅ Rize · ✗ Konya · ✗ Antalya · ✗ Edirne
11. Kayısı üretimiyle ünlü il hangisidir?  
   ✅ Malatya · ✗ Rize · ✗ Kars · ✗ Sinop
12. Yağ gülü (Rosa damascena) ile ünlü il hangisidir?  
   ✅ Isparta · ✗ Ordu · ✗ Hakkari · ✗ Bartın
13. Antep fıstığı Türkiye’de en çok hangi bölgede yetiştirilir?  
   ✅ Güneydoğu Anadolu · ✗ Doğu Karadeniz · ✗ Trakya · ✗ İç Anadolu kuzeyi
14. Zeytin hangi iklimin tipik bitkisidir?  
   ✅ Akdeniz iklimi · ✗ Kutup iklimi · ✗ Tundra · ✗ Karasal step (çok soğuk)
15. Meyvecilikte aşılama ne için yapılır?  
   ✅ İstenen çeşidi anaç üzerinde çoğaltmak için · ✗ Ağacı kurutmak için · ✗ Kökü kesmek için · ✗ Toprağı sürmek için
16. Meyve ağaçlarında budamanın amacı nedir?  
   ✅ Ağacı şekillendirmek, verim ve kaliteyi artırmak · ✗ Ağacı öldürmek · ✗ Meyveyi azaltmak · ✗ Kökü büyütmek
17. Eğimli arazide erozyonu azaltan uygulama hangisidir?  
   ✅ Teraslama ve eğime dik sürüm · ✗ Eğim yönünde sürüm · ✗ Bitki örtüsünü kaldırmak · ✗ Anız yakmak
18. Sera tarımının avantajı nedir?  
   ✅ Mevsim dışı üretim yapılabilmesi · ✗ Hiç su gerektirmemesi · ✗ Işık gerektirmemesi · ✗ Sadece kışın ürün vermesi
19. Pamuk başlıca hangi amaçla yetiştirilir?  
   ✅ Lif (ve tohumundan yağ) · ✗ Meyve · ✗ Odun · ✗ Çiçek
20. Şeker pancarının hangi kısmından şeker elde edilir?  
   ✅ Kök · ✗ Yaprak · ✗ Çiçek · ✗ Tohum
21. Organik tarımda yasak olan uygulama hangisidir?  
   ✅ Sentetik kimyasal gübre ve pestisit kullanımı · ✗ Kompost kullanımı · ✗ Ekim nöbeti · ✗ Biyolojik mücadele
22. Tohumun çimlenmesi için gerekli üç temel koşul nedir?  
   ✅ Su, uygun sıcaklık, oksijen · ✗ Işık, rüzgâr, kum · ✗ Tuz, asit, gölge · ✗ Sadece güneş
23. Biyolojik mücadele nedir?  
   ✅ Zararlılara karşı doğal düşmanların kullanılması · ✗ Sadece ilaçlama · ✗ Ürünü yakmak · ✗ Tarlayı su basmak
24. Hasat sonrası ürün kaybını azaltmak için en önemli önlem hangisidir?  
   ✅ Uygun sıcaklık ve nemde depolama · ✗ Ürünü güneşte bekletmek · ✗ Islak depolama · ✗ Üst üste yığmak
25. Çeltik (pirinç) yetiştiriciliği ne gerektirir?  
   ✅ Bol su (göllendirme) · ✗ Hiç su · ✗ Kumul arazi · ✗ Kar örtüsü
26. Toprak analizinin amacı nedir?  
   ✅ Besin ve pH durumuna göre doğru gübreleme planı yapmak · ✗ Toprağı satmak · ✗ Rengini belirlemek · ✗ Sulamayı bırakmak
27. Tuzlu toprakların ıslahında temel yöntem hangisidir?  
   ✅ Yıkama ve drenaj · ✗ Daha çok tuz eklemek · ✗ Sulamayı kesmek · ✗ Asfaltlamak
28. Arıcılığın bitkisel üretime en büyük katkısı nedir?  
   ✅ Tozlaşma (polinasyon) · ✗ Toprak sürme · ✗ Gübreleme · ✗ Yabancı ot temizleme
29. Mısırın başlıca kullanım alanlarından biri hangisidir?  
   ✅ Hayvan yemi ve gıda · ✗ Lif üretimi · ✗ Kereste · ✗ Kumaş boyası
30. Meyve ağaçlarındaki "soğuklama ihtiyacı" nedir?  
   ✅ Kış dinlenmesini tamamlamak için belirli süre düşük sıcaklık gereksinimi · ✗ Meyvenin buzdolabında saklanması · ✗ Ağacın donması · ✗ Sulama suyunun soğuk olması

## 13. Testler

vitest + gerçek PostgreSQL 16 (`muteahhit_test` veritabanı), sahte saat. Entegrasyon testleri (94):

- AUTH-01 kayıt, tekrar kayıt, hatalı giriş, oturum
- CSRF başlığı olmadan durum değiştiren istek reddedilir
- şirket kurulur, açılış kaydı defteri dengeler; aynı ad ikinci kez alınamaz
- LAND-01 iki oyuncu aynı parseli aynı anda alır: yalnız biri kazanır, para bir kez düşer
- Almanya şubesiz kilitli; pazarlık aynı teklife aynı sonucu verir
- imar dışı tasarım reddedilir; geçerli tasarımla ruhsat alınır
- inşaat sunucu saatiyle ilerler, hakedişler deftere düşer, bitince stoka geçer
- LEAD-01/02 satış açılınca 10 sn’de bir müşteri, en çok 5 bekleyen
- LEAD-03 bir müşteri alınınca slot açılır ve 10 sn sonra yenisi gelir
- LEAD-07 aynı karşı teklif aynı sonucu verir; başka oyuncu görüşmeye erişemez
- SALE-01 kabul edilen satış: gelir, maliyet, vergi deftere doğru düşer; daire tekrar satılamaz
- LEAD-05 bekleyen müşteri ömrü dolunca kaybolur, görüşme zaman aşımına uğrar
- hakediş ödenemezse borca yazılır, şantiye durur, borç ödenince devam eder
- FIN-01 kredi gelir değildir; faiz ve genel gider günde bir kez tahakkuk eder
- defter kayıtları değiştirilemez ve silinemez
- tüm şirketlerde aktif = pasif + özkaynak; sıralama net varlığa göre
- STAFF-01 aday havuzu deterministik; işe alım ilk gün maaşını öder; aynı aday iki kez alınamaz; rol sınırı 3
- STAFF-02 maaş her gün bir kez tahakkuk eder; işten çıkarmada tazminat ödenir
- AUTO-01 satış yetkisi: danışmansız açılamaz; açılınca bekleyen müşterilerle kendisi görüşür
- RENT-01 kiraya verilen daire satılamaz, her gün kira geliri yazılır
- MKT-01 oyuncular arası arsa satışı: iki şirket defteri dengede, komisyon kesilir, eşzamanlı alımda tek kazanan
- LEAD-08 uzun kesintiden sonra geçmişe dönük ölü müşteri üretilmez
- tüm defter hâlâ dengede
- IND-01 katalogda 100+ sektör; itibar şartı uygulanır
- IND-02 tarla kurulur, kurulum bitene kadar üretmez, sonra her döngüde stok artar
- IND-03 un fabrikası buğdayı tüketir, değer zincir boyunca taşınır, hammadde bitince durur
- MKT-02 dünya pazarı: satış fiyatı satılan miktarla düşer; maliyet stoktan çıkar; ithal olmayan alınamaz
- IND-04 hizmet sektörü (rent a car) üretimini anında satar; günlük gider ve amortisman günde bir kez
- IND-05 Ar-Ge çıktıyı artırır; yükseltme kapasiteyi artırır; durdurulan tesis üretmez; kapatınca hurda değeri alınır
- IND-06 kendi sanayi parselinde fabrika: aynı parsele ikinci tesis ve pazar ilanı engellenir
- tüm defter dengede (A5 sonrası)
- AUTO-02 otomatik girdi alımı ve otomatik satış: depo birikmez, defter dengede
- CTRY-01 30 ülke, her birinde şehir ve parseller; Türkiye ana şube
- CTRY-02 şube açma şartları; yeni ülkede başlangıç limitleri sıfırdan
- TND-01 dünya her ülkede açık ihale tutar; gerçek maliyet istemciye gitmez
- TND-02 kapalı zarf: en düşük geçerli teklif kazanır; aşırı düşük elenir; teminatlar doğru
- TND-03 taahhüt süreyle ilerler; idare teklif kadar öder; bitince teminat iadesi ve itibar
- TND-04 teklif geri çekilince teminat iade edilir; şubesiz ülkenin ihalesine teklif verilemez
- tüm defter dengede (A6 sonrası)
- SOC-01 arkadaşlık isteği, kabul; arkadaş olmayana özel mesaj gitmez
- SOC-02 özel mesaj, okunmamış sayısı, dünya sohbeti, uzunluk ve hız sınırı, engelleme
- RWD-01 günlük giriş ödülü günde bir kez; seri ertesi gün artar
- RWD-02 görevler sunucu kayıtlarından sayılır; tamamlanmadan alınamaz; bir kez alınır
- RWD-03 başarımlar koşul sağlanınca bir kez otomatik verilir
- LGE-01 lig: sezon kaydı, büyümeye göre sıralama, sezon sonunda ödül bir kez
- OAUTH-01 kapalı sağlayıcı reddedilir; anahtarlar yoksa düğme gösterilmez
- OAUTH-02 Google ile ilk giriş hesap açar; ikinci giriş aynı hesaba girer; durum (state) eşleşmezse reddedilir
- OAUTH-03 doğrulanmış e-posta mevcut hesaba bağlanır
- KVKK-01 veri dökümü kişinin kendi verisini içerir
- KVKK-02 hesap silme: onay ister; kişisel veri anonimleşir; oturum ve giriş kapanır; defter dengede kalır
- QB-01 1.200+ görev; eğitim sırayla açılır; tamamlanmamış alınamaz; hepsini al bir kez öder
- ARZ-01 81 ilin ilçeleri ve mahalleleri gerçek veriden gelir; parseller düzensiz, deterministik ve tembel üretilir
- ARZ-07 yoğun parselleme: mahalle başına 50+ parsel; eski sürüm üretilen mahalle dokunulmamışsa yenilenir, dokunulmuşsa korunur
- ARZ-02 imarsız tarlaya bina yapılamaz; imar başvurusu aşama aşama ilerler, sonuç kurala uyar, DOP düşer, sonra proje açılır
- ARZ-03 mutlak tarım arazisi (I–II. sınıf) kurum görüşünde reddedilir
- ARZ-04 tarla ekimi: maliyet ekili ürüne yazılır, erken hasat olmaz, hasat stoka girer ve satılır
- ARZ-05 bahçe: sezonda bir hasat; söküm izni ağaçları kaldırır, odun stoka girer
- ARZ-06 hazine tarlası satılmaz, kiralanır; kira her sezon tahsil edilir; mera kiralanamaz; kiralıkta fidan dikilemez
- BNK-01 10 banka; puan 1150 altında hiçbir banka kredi vermez; uzmanlık şartları
- BNK-02 vadeli kredi: dosya masrafı, günlük taksit, gecikme puanı düşürür, kapanış puanı artırır
- BNK-03 vade sonunda kapanmayan kredi temerrüde düşer (-150, faiz %50 artar)
- GLD-01 altın fiyatı zamana göre değişir; alış-satış makası; fazla satılamaz; kâr/zarar deftere
- DSH-01 panel: günlük görüntüler, sıra; sıralama kategorileri şirket ve kurucu adıyla; haftalık ödül bir kez
- AWY-01 1 dakikadan uzun yokluktan sonra "sen yokken" özeti gelir
- TND-05 ihale sayısı 10 kat: süzgeçler ve özet sayılar
- GRJ-01 sıfır araç al, kirala: her oyun günü kira (bakım düşülür), yıpranma; kasko primi; galeriye satış kâr/zarar
- GRJ-02 hasarlı araç pazarı: aynı ilan iki kez satılmaz; onarım 10 dk; onarılan değeri artar
- MZT-01 mal mezatı: emanet, geçilen teklif iadesi, son dakikada süre uzar, devirde komisyon ve stok aktarımı
- MZT-02 araç "hemen al"; teklifsiz ilan geri çekilir, teklifli çekilemez; süresi dolan teklifsiz ilan sahibine döner
- MZT-03 yarım kalmış inşaat mezatta satılır; alan kaldığı yerden devam eder; maliyet (WIP) doğru aktarılır
- MSL-01 diploma yoksa eczane/veteriner kliniği açılmaz; sınav 30 soru, cevap anahtarı istemciye gitmez; kalınca bekleme; 21+ doğru ile diploma
- MSL-02 diploma avantajları: mimar ruhsat bedeli −%15
- MSL-03 sokak hayvanları: saatte 4 besleme, iyilik puanı → itibar, veteriner tedavisi, istasyon her gün mama alır; defter dengeli
- SEC-02 istemcinin alabileceği ortak paket (domain) sınav cevaplarını içermez; sunucu bankası tam
- SEC-04 gizli sonuçlar herkese açık karma ile hesaplanamaz (müşteri bütçesi, pazarlık zarı, ihale maliyeti)
- SEC-05 altın fiyatı sabitlenme anından sonra herkese açık formülle tahmin edilemez, öncesi değişmez
- FIN-04 veritabanı dengesiz fişi, başka şirketin fişine satırı ve tanımsız hesabı reddeder; defter değiştirilemez
- SEC-06 hız sınırı paylaşımlı (veritabanı) ve sahte X-Forwarded-For başlığıyla atlatılamaz
- JOB-03 bir arka plan işi hata verse de diğer işler aynı turda çalışır; durum ucu hata metni sızdırmaz
- NPC-01 NPC şirketler etiketli kurulur, tekrar kurulmaz, giriş yapamaz; oyuncu NPC adı/kullanıcı adı alamaz
- NPC-02 NPC hamleleri gerçek kurallarla işler: ihale teklifi geçerli aralıkta, mal alıp mezata koyar, defter dengeli
- NPC-03 NPC, oyuncu ilanına yalnız piyasa değerinin altındaki tavanına kadar teklif verir; pahalı ilana vermez
- NPC-04 npcTick sırası gelen NPC\
- NPC-05 sıralama, ödül, lig ve dünya sırası yalnız gerçek oyuncular arasında; dünya akışı NPC\
- DNY-01 238 ülke/bölge tanımlı; 30 çekirdek ülke değişmedi; türetilen ülkede şube ve şehir var
- DNY-02 deniz ve göl reddedilir; karada hücre açılır; hiçbir parsel ülke sınırı, kıyı ya da hücre dışına taşmaz; tekrar açış aynı sonucu verir
- DNY-03 Türkiye: ilçe sınırı esas alınır (kıyıda hassas), ilçeye bağlanır, mahalle kümeleriyle çakışmaz
- DNY-04 dünya parseli olağan parseldir: şubesiz alınamaz, Türkiye\
- SOK-01 ada üreteci: parseller yol ve suyun üstüne binmez, binalı parsel işaretlenir, sonuç deterministiktir
- SOK-02 karo çözümü: OpenMapTiles şemasındaki yol/bina/su/arazi kullanımı doğru koordinata ve sınıfa çevrilir; hata olursa null ve kısa dinlenme
- SOK-03 dünya hücresi sokaklara oturur: parsel yolu kesmez, binalı parsel satılmaz, boş arsa alınır; eski hücre yenilenirken sahipli parsel korunur
- SOK-04 mahalle kümesi sokaklara oturur: yarıçap içinde kalır, komşu mahalleye taşmaz, ikinci açış aynıdır; veri yoksa eski üreteç
- SOK-05 hazır gelişim bölgesi parselleri sokaklara taşınır: alan, fiyat ve sahiplik değişmez; iş bir kez yapılır
- SOK-06 önizleme ucu SVG döner; sağlayıcı yoksa ya da veri alınamazsa 503; durum ucunda sokak verisi sayaçları var

Alan kuralı test dosyaları: domain.test.ts

Son çalıştırma: 117/117 test geçti (vitest, gerçek PostgreSQL 16) — 2026-12-02. Her senaryodan sonra tüm fişlerin borç = alacak olduğu denetlenir.

## Ek A. Migration SQL dosyaları (tam metin)

### 001_init.sql

```sql
-- MÜTEAHHİT: GLOBAL EMPIRE — ilk şema (A0/A1/A2-A3 dikey dilim)
-- Para alanları BIGINT minor birim (kuruş/cent). Kayan nokta para yok.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  username text NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE UNIQUE INDEX accounts_email_uq ON accounts (lower(email)) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX accounts_username_uq ON accounts (lower(username)) WHERE deleted_at IS NULL;

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  user_agent text
);
CREATE INDEX sessions_account_idx ON sessions(account_id);

CREATE TABLE worlds (
  id text PRIMARY KEY,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'kalici',
  balance_version text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE countries (
  code text PRIMARY KEY,
  name text NOT NULL,
  currency text NOT NULL,
  tax_rate numeric NOT NULL,
  loan_rate_annual numeric NOT NULL
);

CREATE TABLE cities (
  id text PRIMARY KEY,
  country_code text NOT NULL REFERENCES countries(code),
  name text NOT NULL,
  currency text NOT NULL
);

CREATE TABLE districts (
  id text PRIMARY KEY,
  city_id text NOT NULL REFERENCES cities(id),
  name text NOT NULL,
  type text NOT NULL,
  sale_m2 bigint NOT NULL CHECK (sale_m2 > 0),
  land_m2 bigint NOT NULL CHECK (land_m2 > 0),
  build_m2 bigint NOT NULL CHECK (build_m2 > 0),
  kaks numeric NOT NULL, taks numeric NOT NULL, max_floors int NOT NULL,
  ground_risk int NOT NULL, demand numeric NOT NULL, zoning text NOT NULL,
  blurb text NOT NULL
);

CREATE TABLE companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  world_id text NOT NULL REFERENCES worlds(id),
  account_id uuid NOT NULL REFERENCES accounts(id),
  name text NOT NULL,
  short_name text NOT NULL,
  color text NOT NULL,
  scenario text NOT NULL,
  home_country text NOT NULL REFERENCES countries(code),
  overhead_day_minor bigint NOT NULL,
  credit_mult numeric NOT NULL,
  last_accrual_day int NOT NULL,
  reputation int NOT NULL DEFAULT 50 CHECK (reputation BETWEEN 0 AND 100),
  delivered_projects int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  version int NOT NULL DEFAULT 1,
  UNIQUE (world_id, account_id)
);
CREATE UNIQUE INDEX companies_name_uq ON companies (world_id, lower(name));

CREATE TABLE parcels (
  id text PRIMARY KEY,
  world_id text NOT NULL REFERENCES worlds(id),
  city_id text NOT NULL REFERENCES cities(id),
  district_id text NOT NULL REFERENCES districts(id),
  no text NOT NULL,
  x int NOT NULL, y int NOT NULL, w int NOT NULL, d int NOT NULL,
  area_m2 numeric NOT NULL CHECK (area_m2 > 0),
  frontage_m numeric NOT NULL, depth_m numeric NOT NULL,
  corner boolean NOT NULL, slope int NOT NULL, view_factor numeric NOT NULL,
  zoning text NOT NULL, kaks numeric NOT NULL, taks numeric NOT NULL, max_floors int NOT NULL, ground_risk int NOT NULL,
  asking_price bigint NOT NULL CHECK (asking_price > 0),
  reserve_price bigint NOT NULL CHECK (reserve_price > 0),
  transit text NOT NULL,
  owner_company_id uuid REFERENCES companies(id),
  status text NOT NULL DEFAULT 'listed' CHECK (status IN ('listed','owned','in_project','restricted')),
  project_id uuid,
  acquired_price bigint,
  version int NOT NULL DEFAULT 1
);
CREATE INDEX parcels_city_idx ON parcels(world_id, city_id);
CREATE INDEX parcels_owner_idx ON parcels(owner_company_id);

CREATE TABLE parcel_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parcel_id text NOT NULL REFERENCES parcels(id),
  company_id uuid NOT NULL REFERENCES companies(id),
  amount bigint NOT NULL CHECK (amount > 0),
  outcome text NOT NULL CHECK (outcome IN ('accepted','countered','rejected')),
  counter_amount bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (parcel_id, company_id, amount)
);

-- Çift taraflı defter (append-only)
CREATE TABLE journal_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  game_day int NOT NULL,
  source text NOT NULL,
  source_id text NOT NULL,
  project_id uuid,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, source, source_id)
);
CREATE TABLE journal_lines (
  id bigserial PRIMARY KEY,
  entry_id uuid NOT NULL REFERENCES journal_entries(id),
  company_id uuid NOT NULL REFERENCES companies(id),
  account_code text NOT NULL,
  debit bigint NOT NULL DEFAULT 0 CHECK (debit >= 0),
  credit bigint NOT NULL DEFAULT 0 CHECK (credit >= 0),
  CHECK (debit = 0 OR credit = 0),
  CHECK (debit > 0 OR credit > 0)
);
CREATE INDEX journal_lines_company_acct ON journal_lines(company_id, account_code);
CREATE INDEX journal_entries_company_idx ON journal_entries(company_id, created_at DESC);

-- Defter kayıtları silinemez/değiştirilemez; düzeltme ters kayıtla yapılır
CREATE FUNCTION journal_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Defter kayıtları değiştirilemez (ters kayıt kullanın)'; END $$;
CREATE TRIGGER journal_lines_no_update BEFORE UPDATE OR DELETE ON journal_lines FOR EACH ROW EXECUTE FUNCTION journal_immutable();
CREATE TRIGGER journal_entries_no_update BEFORE UPDATE OR DELETE ON journal_entries FOR EACH ROW EXECUTE FUNCTION journal_immutable();

CREATE TABLE idempotency_keys (
  company_id uuid NOT NULL REFERENCES companies(id),
  kind text NOT NULL,
  key text NOT NULL,
  request_hash text NOT NULL,
  response jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, kind, key)
);

CREATE TABLE projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  parcel_id text NOT NULL REFERENCES parcels(id),
  name text NOT NULL,
  status text NOT NULL CHECK (status IN ('draft','permit_pending','permitted','construction','ready','completed','cancelled')),
  design jsonb NOT NULL,
  design_valid boolean NOT NULL DEFAULT false,
  design_version int NOT NULL DEFAULT 1,
  permit_fee bigint,
  permit_submitted_at timestamptz,
  permit_ready_at timestamptz,
  started_at timestamptz,
  settled_at timestamptz,
  completed_at timestamptz,
  quality int,
  budget bigint,
  blocked_reason text,
  sales_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  version int NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX projects_active_parcel_uq ON projects(parcel_id) WHERE status <> 'cancelled';
CREATE INDEX projects_company_idx ON projects(company_id);

CREATE TABLE wbs_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id),
  code text NOT NULL,
  name text NOT NULL,
  seq int NOT NULL,
  stage text NOT NULL,
  floor int,
  predecessors text[] NOT NULL,
  total_work numeric NOT NULL CHECK (total_work > 0),
  done_work numeric NOT NULL DEFAULT 0 CHECK (done_work >= 0),
  rate numeric NOT NULL CHECK (rate > 0),
  cost bigint NOT NULL CHECK (cost >= 0),
  status text NOT NULL CHECK (status IN ('blocked','active','done')),
  started_at timestamptz,
  finished_at timestamptz,
  CHECK (done_work <= total_work + 0.0001),
  UNIQUE (project_id, code)
);

CREATE TABLE units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id),
  code text NOT NULL,
  floor int NOT NULL, door int NOT NULL,
  layout text NOT NULL,
  net_m2 numeric NOT NULL CHECK (net_m2 > 0),
  orientation text NOT NULL,
  status text NOT NULL CHECK (status IN ('unlisted','listed','reserved','sold','rented')),
  market_value bigint,
  list_price bigint CHECK (list_price IS NULL OR list_price > 0),
  cost_basis bigint,
  sold_price bigint,
  sold_at timestamptz,
  buyer_name text,
  buyer_lead_id uuid,
  version int NOT NULL DEFAULT 1,
  UNIQUE (project_id, code)
);

CREATE TABLE sales_queues (
  project_id uuid PRIMARY KEY REFERENCES projects(id),
  enabled boolean NOT NULL DEFAULT false,
  next_arrival_at timestamptz,
  pending_count int NOT NULL DEFAULT 0 CHECK (pending_count BETWEEN 0 AND 5),
  seq int NOT NULL DEFAULT 0,
  version int NOT NULL DEFAULT 1
);
CREATE INDEX sales_queues_due ON sales_queues(next_arrival_at) WHERE enabled;

CREATE TABLE leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id),
  seq int NOT NULL,
  scheduled_at timestamptz NOT NULL,
  profile_id text NOT NULL, profile_name text NOT NULL, name text NOT NULL,
  pref_layout text NOT NULL, unit_id uuid,
  hidden_budget bigint NOT NULL, visible_low bigint NOT NULL, visible_high bigint NOT NULL,
  initial_offer bigint NOT NULL, customer_offer bigint NOT NULL,
  patience int NOT NULL, urgency numeric NOT NULL, fit numeric NOT NULL, down_pct int NOT NULL, credit boolean NOT NULL,
  status text NOT NULL CHECK (status IN ('WAITING','IN_NEGOTIATION','CONTRACTED','REJECTED','EXPIRED','LOST')),
  expires_at timestamptz NOT NULL,
  claimed_by uuid REFERENCES accounts(id),
  opened_at timestamptz,
  rounds int NOT NULL DEFAULT 0,
  closed_at timestamptz,
  close_reason text,
  version int NOT NULL DEFAULT 1,
  UNIQUE (project_id, seq)
);
CREATE INDEX leads_project_status ON leads(project_id, status);
CREATE INDEX leads_waiting_exp ON leads(expires_at) WHERE status = 'WAITING';

CREATE TABLE lead_offers (
  lead_id uuid NOT NULL REFERENCES leads(id),
  round int NOT NULL,
  price bigint NOT NULL,
  unit_id uuid NOT NULL,
  outcome text NOT NULL,
  counter bigint,
  probability numeric NOT NULL,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (lead_id, round)
);

CREATE TABLE loans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  principal bigint NOT NULL CHECK (principal > 0),
  outstanding bigint NOT NULL CHECK (outstanding >= 0),
  annual_rate numeric NOT NULL,
  drawn_at timestamptz NOT NULL DEFAULT now(),
  last_accrued_day int NOT NULL
);

CREATE TABLE payables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  project_id uuid REFERENCES projects(id),
  task_id uuid,
  amount bigint NOT NULL CHECK (amount > 0),
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);

CREATE TABLE notifications (
  id bigserial PRIMARY KEY,
  company_id uuid NOT NULL REFERENCES companies(id),
  severity text NOT NULL CHECK (severity IN ('bilgi','firsat','dikkat','kritik')),
  message text NOT NULL,
  ref text,
  dedupe_key text,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  UNIQUE (company_id, dedupe_key)
);
CREATE INDEX notifications_company_idx ON notifications(company_id, created_at DESC);
```

### 002_ekip_pazar_kira.sql

```sql
-- A4: ekip, satış yetkisi, oyuncular arası arsa pazarı, kiralama
CREATE TABLE employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  role text NOT NULL CHECK (role IN ('satis','mimar','santiye')),
  candidate_key text NOT NULL,
  name text NOT NULL,
  skill int NOT NULL CHECK (skill BETWEEN 1 AND 100),
  trait text NOT NULL,
  salary_day bigint NOT NULL CHECK (salary_day > 0),
  hired_day int NOT NULL,
  paid_through_day int NOT NULL,
  fired_at timestamptz,
  fired_day int,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, candidate_key)
);
CREATE INDEX employees_active ON employees(company_id) WHERE fired_at IS NULL;

ALTER TABLE projects ADD COLUMN site_skill int NOT NULL DEFAULT 0;
ALTER TABLE projects ADD COLUMN auto_sales boolean NOT NULL DEFAULT false;
ALTER TABLE projects ADD COLUMN auto_min_pct numeric NOT NULL DEFAULT 0.95 CHECK (auto_min_pct BETWEEN 0.5 AND 1.5);
ALTER TABLE leads ADD COLUMN handled_by text NOT NULL DEFAULT 'oyuncu' CHECK (handled_by IN ('oyuncu','danisman'));

ALTER TABLE units ADD COLUMN rent_day bigint CHECK (rent_day IS NULL OR rent_day > 0);
ALTER TABLE units ADD COLUMN rented_at timestamptz;
ALTER TABLE units ADD COLUMN tenant_name text;

CREATE TABLE market_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parcel_id text NOT NULL REFERENCES parcels(id),
  seller_company_id uuid NOT NULL REFERENCES companies(id),
  price bigint NOT NULL CHECK (price > 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','sold','cancelled')),
  buyer_company_id uuid REFERENCES companies(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz
);
CREATE UNIQUE INDEX market_listings_active_parcel ON market_listings(parcel_id) WHERE status = 'active';
```

### 003_tesisler.sql

```sql
-- A5: tesisler, envanter, dünya pazarı satış hacmi, Ar-Ge
CREATE TABLE facilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  sector_id text NOT NULL,
  name text NOT NULL,
  site text NOT NULL CHECK (site IN ('osb','kirsal','ticari')),
  parcel_id text REFERENCES parcels(id),
  level int NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 5),
  status text NOT NULL DEFAULT 'building' CHECK (status IN ('building','active','paused','closed')),
  book_value bigint NOT NULL CHECK (book_value >= 0),
  ready_at timestamptz NOT NULL,
  last_cycle_at timestamptz NOT NULL,
  opened_day int NOT NULL,
  produced numeric NOT NULL DEFAULT 0,
  starved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  version int NOT NULL DEFAULT 0
);
CREATE INDEX facilities_company ON facilities(company_id) WHERE status <> 'closed';
CREATE UNIQUE INDEX facilities_parcel_uq ON facilities(parcel_id) WHERE status <> 'closed' AND parcel_id IS NOT NULL;

CREATE TABLE inventory (
  company_id uuid NOT NULL REFERENCES companies(id),
  sku text NOT NULL,
  qty numeric NOT NULL DEFAULT 0 CHECK (qty >= 0),
  value bigint NOT NULL DEFAULT 0 CHECK (value >= 0),
  PRIMARY KEY (company_id, sku)
);

CREATE TABLE world_sales (
  world_id text NOT NULL REFERENCES worlds(id),
  sku text NOT NULL,
  game_day int NOT NULL,
  qty numeric NOT NULL DEFAULT 0,
  PRIMARY KEY (world_id, sku, game_day)
);

CREATE TABLE research (
  company_id uuid NOT NULL REFERENCES companies(id),
  category text NOT NULL,
  level int NOT NULL CHECK (level BETWEEN 0 AND 5),
  PRIMARY KEY (company_id, category)
);
```

### 004_tesis_otomasyon.sql

```sql
-- A5: tesis otomasyonu — eksik girdiyi pazardan otomatik al, ürünü otomatik sat
ALTER TABLE facilities ADD COLUMN auto_buy boolean NOT NULL DEFAULT false;
ALTER TABLE facilities ADD COLUMN auto_sell boolean NOT NULL DEFAULT false;
```

### 005_ulkeler_ihaleler.sql

```sql
-- A6: şubeler (ülke bazlı itibar ve başlangıç limitleri), tesis ülkesi, kamu ihaleleri
CREATE TABLE branches (
  company_id uuid NOT NULL REFERENCES companies(id),
  country_code text NOT NULL REFERENCES countries(code),
  reputation int NOT NULL DEFAULT 50 CHECK (reputation BETWEEN 0 AND 100),
  delivered int NOT NULL DEFAULT 0,
  opened_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, country_code)
);
INSERT INTO branches(company_id, country_code, reputation, delivered)
  SELECT id, home_country, reputation, delivered_projects FROM companies ON CONFLICT DO NOTHING;

ALTER TABLE facilities ADD COLUMN country_code text NOT NULL DEFAULT 'TR';

CREATE TABLE tenders (
  id text PRIMARY KEY,
  world_id text NOT NULL REFERENCES worlds(id),
  country_code text NOT NULL,
  seq int NOT NULL,
  type_id text NOT NULL,
  name text NOT NULL,
  category text NOT NULL,
  estimate bigint NOT NULL CHECK (estimate > 0),
  real_cost bigint NOT NULL CHECK (real_cost > 0),
  duration_ms bigint NOT NULL CHECK (duration_ms > 0),
  min_reputation int NOT NULL,
  min_delivered int NOT NULL,
  opens_at timestamptz NOT NULL,
  closes_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','awarded','cancelled','completed')),
  winner_company_id uuid REFERENCES companies(id),
  winning_bid bigint,
  contract_cost bigint,
  started_at timestamptz,
  progress numeric NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 1),
  revenue_paid bigint NOT NULL DEFAULT 0,
  cost_paid bigint NOT NULL DEFAULT 0,
  bid_count int NOT NULL DEFAULT 0,
  completed_at timestamptz,
  UNIQUE (world_id, country_code, seq)
);
CREATE INDEX tenders_open ON tenders(country_code) WHERE status = 'open';
CREATE INDEX tenders_awarded ON tenders(winner_company_id) WHERE status = 'awarded';

CREATE TABLE tender_bids (
  tender_id text NOT NULL REFERENCES tenders(id),
  company_id uuid NOT NULL REFERENCES companies(id),
  amount bigint NOT NULL CHECK (amount > 0),
  bond bigint NOT NULL CHECK (bond >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','won','lost','invalid','withdrawn')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tender_id, company_id)
);
```

### 006_sosyal.sql

```sql
-- A7: arkadaşlık, mesajlaşma, dünya sohbeti, engelleme, görevler, günlük ödül, başarımlar, lig sezonları
CREATE TABLE friendships (
  requester_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted')),
  created_at timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz,
  PRIMARY KEY (requester_id, addressee_id),
  CHECK (requester_id <> addressee_id)
);
CREATE UNIQUE INDEX friendships_pair ON friendships (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));

CREATE TABLE blocks (
  blocker_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id)
);

CREATE TABLE messages (
  id bigserial PRIMARY KEY,
  channel text NOT NULL, -- 'dunya' veya 'dm:<küçük id>:<büyük id>'
  sender_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  recipient_id uuid REFERENCES accounts(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  hidden boolean NOT NULL DEFAULT false
);
CREATE INDEX messages_channel ON messages(channel, id DESC);
CREATE INDEX messages_unread ON messages(recipient_id) WHERE read_at IS NULL;

CREATE TABLE message_reports (
  message_id bigint NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, reporter_id)
);

CREATE TABLE daily_logins (
  company_id uuid NOT NULL REFERENCES companies(id),
  day text NOT NULL,
  streak int NOT NULL,
  reward bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, day)
);

CREATE TABLE mission_claims (
  company_id uuid NOT NULL REFERENCES companies(id),
  day text NOT NULL,
  mission_id text NOT NULL,
  reward bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, day, mission_id)
);

CREATE TABLE achievements (
  company_id uuid NOT NULL REFERENCES companies(id),
  achievement_id text NOT NULL,
  reward bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, achievement_id)
);

CREATE TABLE season_entries (
  season int NOT NULL,
  company_id uuid NOT NULL REFERENCES companies(id),
  division text NOT NULL,
  start_net_worth bigint NOT NULL,
  end_net_worth bigint,
  rank int,
  prize bigint,
  PRIMARY KEY (season, company_id)
);
CREATE TABLE seasons_closed (season int PRIMARY KEY, closed_at timestamptz NOT NULL DEFAULT now());

-- Görev sayımı için olayın sunucu (oyun) zamanı
ALTER TABLE journal_entries ADD COLUMN occurred_at timestamptz;
CREATE INDEX journal_entries_source_time ON journal_entries(company_id, source, occurred_at);
```

### 007_hesap_kvkk.sql

```sql
-- A8: sosyal giriş kimlikleri ve KVKK talepleri
CREATE TABLE oauth_identities (
  provider text NOT NULL CHECK (provider IN ('google','facebook')),
  subject text NOT NULL,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, subject)
);
CREATE TABLE privacy_requests (
  id bigserial PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('export','delete')),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
ALTER TABLE accounts ADD COLUMN kvkk_accepted_at timestamptz;
```

### 008_gorev_defteri.sql

```sql
-- Görev defteri: eğitim zinciri + kariyer görevleri (1.200+)
CREATE TABLE quest_claims (
  company_id uuid NOT NULL REFERENCES companies(id),
  quest_id text NOT NULL,
  reward bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, quest_id)
);
```

### 009_arazi.sql

```sql
-- Arazi sistemi: il → ilçe → mahalle/köy parselleri, gerçekçi parsel şekli, arazi niteliği, tarım, başvurular, hazine kiralama.
-- Mevcut parseller ve sahiplikler korunur; yalnız sütun eklenir.
ALTER TABLE parcels
  ADD COLUMN mahalle_id text,
  ADD COLUMN geom jsonb,
  ADD COLUMN owner_type text NOT NULL DEFAULT 'ozel' CHECK (owner_type IN ('ozel','hazine')),
  ADD COLUMN orchard text,
  ADD COLUMN tree_count int NOT NULL DEFAULT 0 CHECK (tree_count >= 0),
  ADD COLUMN trees_planted_at timestamptz,
  ADD COLUMN last_harvest_at timestamptz,
  ADD COLUMN soil_class int NOT NULL DEFAULT 3 CHECK (soil_class BETWEEN 1 AND 6),
  ADD COLUMN irrigated boolean NOT NULL DEFAULT false,
  ADD COLUMN value_factor numeric NOT NULL DEFAULT 1,
  ADD COLUMN dop_pct numeric;
ALTER TABLE parcels DROP CONSTRAINT IF EXISTS parcels_status_check;
ALTER TABLE parcels ADD CONSTRAINT parcels_status_check CHECK (status IN ('listed','owned','in_project','restricted','state'));
CREATE INDEX parcels_mahalle_idx ON parcels(mahalle_id) WHERE mahalle_id IS NOT NULL;
CREATE INDEX parcels_district_idx ON parcels(district_id);

-- Bir mahalle/köyün parselleri ilk açılışta (tembel) üretilir; bu tablo üretildiğini işaretler.
CREATE TABLE generated_mahalle (
  id text PRIMARY KEY,
  district_id text NOT NULL REFERENCES districts(id),
  parcel_count int NOT NULL,
  generated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE land_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  parcel_id text NOT NULL REFERENCES parcels(id),
  kind text NOT NULL CHECK (kind IN ('imar','soku','kiralama')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','cancelled')),
  stage int NOT NULL DEFAULT 0,
  next_at timestamptz NOT NULL,
  params jsonb NOT NULL DEFAULT '{}'::jsonb,
  fee bigint NOT NULL DEFAULT 0 CHECK (fee >= 0),
  history jsonb NOT NULL DEFAULT '[]'::jsonb,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz
);
CREATE INDEX land_applications_company ON land_applications(company_id, created_at DESC);
CREATE INDEX land_applications_due ON land_applications(next_at) WHERE status = 'pending';
CREATE UNIQUE INDEX land_applications_one_pending ON land_applications(parcel_id, kind, company_id) WHERE status = 'pending';

CREATE TABLE land_leases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  parcel_id text NOT NULL REFERENCES parcels(id),
  rent_per_season bigint NOT NULL CHECK (rent_per_season > 0),
  started_at timestamptz NOT NULL,
  next_rent_at timestamptz NOT NULL,
  seasons_paid int NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','ended')),
  end_reason text,
  ended_at timestamptz
);
CREATE UNIQUE INDEX land_leases_one_active ON land_leases(parcel_id) WHERE status = 'active';
CREATE INDEX land_leases_due ON land_leases(next_rent_at) WHERE status = 'active';

CREATE TABLE plantings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  parcel_id text NOT NULL REFERENCES parcels(id),
  crop text NOT NULL,
  planted_at timestamptz NOT NULL,
  ready_at timestamptz NOT NULL,
  cost bigint NOT NULL CHECK (cost >= 0),
  expected_qty numeric NOT NULL CHECK (expected_qty >= 0),
  status text NOT NULL DEFAULT 'growing' CHECK (status IN ('growing','ready','harvested','abandoned')),
  harvested_at timestamptz,
  qty numeric
);
CREATE UNIQUE INDEX plantings_one_active ON plantings(parcel_id) WHERE status IN ('growing','ready');
CREATE INDEX plantings_due ON plantings(ready_at) WHERE status = 'growing';

-- Hasat kayıtları (görev defteri ve istatistik için; para hareketi defterde)
CREATE TABLE land_harvests (
  id bigserial PRIMARY KEY,
  company_id uuid NOT NULL REFERENCES companies(id),
  parcel_id text NOT NULL REFERENCES parcels(id),
  sku text NOT NULL,
  qty numeric NOT NULL CHECK (qty >= 0),
  kind text NOT NULL CHECK (kind IN ('tarla','bahce')),
  at timestamptz NOT NULL
);
CREATE INDEX land_harvests_company ON land_harvests(company_id, sku);
```

### 010_parsel_yogunlugu.sql

```sql
-- Parsel üretici sürümü: v2 mahalle başına 80–200 parsel üretir. Eski (v1) üretilmiş ve hiç dokunulmamış mahalleler yeniden üretilir.
ALTER TABLE generated_mahalle ADD COLUMN version int NOT NULL DEFAULT 1;
```

### 011_finans.sql

```sql
-- Faz 1 finans: kredi puanı, bankalar ve vadeli taksitli krediler, altın, şirket anlık görüntüleri (grafik), haftalık sıralama ödülleri, "sen yokken" özeti
ALTER TABLE companies ADD COLUMN credit_score int NOT NULL DEFAULT 1350 CHECK (credit_score BETWEEN 0 AND 1900);
ALTER TABLE accounts ADD COLUMN last_seen_at timestamptz;

ALTER TABLE loans
  ADD COLUMN bank_id text,
  ADD COLUMN term_days int,
  ADD COLUMN start_day int,
  ADD COLUMN due_day int,
  ADD COLUMN daily_principal bigint,
  ADD COLUMN fee bigint NOT NULL DEFAULT 0,
  ADD COLUMN missed int NOT NULL DEFAULT 0,
  ADD COLUMN overdue bigint NOT NULL DEFAULT 0 CHECK (overdue >= 0),
  ADD COLUMN status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed','default')),
  ADD COLUMN paid_through_day int;
UPDATE loans SET bank_id = 'anadolu-yildizi' WHERE bank_id IS NULL;

CREATE TABLE credit_events (
  id bigserial PRIMARY KEY,
  company_id uuid NOT NULL REFERENCES companies(id),
  at timestamptz NOT NULL,
  delta int NOT NULL,
  reason text NOT NULL,
  count int NOT NULL DEFAULT 1,
  score_after int NOT NULL
);
CREATE INDEX credit_events_company ON credit_events(company_id, at DESC);

CREATE TABLE gold_holdings (
  company_id uuid PRIMARY KEY REFERENCES companies(id),
  grams numeric NOT NULL DEFAULT 0 CHECK (grams >= 0),
  cost bigint NOT NULL DEFAULT 0 CHECK (cost >= 0)
);
CREATE TABLE gold_trades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  side text NOT NULL CHECK (side IN ('buy','sell')),
  grams numeric NOT NULL CHECK (grams > 0),
  price bigint NOT NULL,
  total bigint NOT NULL,
  at timestamptz NOT NULL
);
CREATE INDEX gold_trades_company ON gold_trades(company_id, at DESC);

-- Oyun günü başına (gerçek saat) şirket görüntüsü: panel grafikleri ve sıralama geçmişi
CREATE TABLE company_snapshots (
  company_id uuid NOT NULL REFERENCES companies(id),
  game_day int NOT NULL,
  at timestamptz NOT NULL,
  cash bigint NOT NULL,
  net_worth bigint NOT NULL,
  revenue bigint NOT NULL,
  expense bigint NOT NULL,
  rank int,
  credit_score int,
  PRIMARY KEY (company_id, game_day)
);

CREATE TABLE ranking_awards (
  season int NOT NULL,
  category text NOT NULL,
  rank int NOT NULL,
  company_id uuid NOT NULL REFERENCES companies(id),
  value bigint NOT NULL,
  prize bigint NOT NULL,
  PRIMARY KEY (season, category, rank)
);
CREATE TABLE ranking_weeks_closed (season int PRIMARY KEY, closed_at timestamptz NOT NULL DEFAULT now());
```

### 012_mezat_garaj.sql

```sql
-- Faz 2: araçlar (garaj, kiralama, hasarlı araç pazarı) ve mezat (açık artırma)
CREATE TABLE vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  model_id text NOT NULL,
  plate text NOT NULL,
  bought_day int NOT NULL,
  age_days_at_buy int NOT NULL DEFAULT 0,
  km int NOT NULL DEFAULT 0,
  condition numeric NOT NULL DEFAULT 1 CHECK (condition BETWEEN 0 AND 1),
  damage numeric NOT NULL DEFAULT 0 CHECK (damage BETWEEN 0 AND 1),
  damage_kind text,
  book_value bigint NOT NULL CHECK (book_value >= 0),
  status text NOT NULL DEFAULT 'idle' CHECK (status IN ('idle','rented','repair','auction','sold')),
  kasko boolean NOT NULL DEFAULT false,
  rent_from_day int,
  last_rent_day int,
  repair_until timestamptz,
  rent_income bigint NOT NULL DEFAULT 0,
  sold_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX vehicles_company ON vehicles(company_id) WHERE status <> 'sold';
CREATE TABLE damaged_sold (day int NOT NULL, slot int NOT NULL, company_id uuid NOT NULL REFERENCES companies(id), PRIMARY KEY (day, slot));

CREATE TABLE auctions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_company_id uuid NOT NULL REFERENCES companies(id),
  item_type text NOT NULL CHECK (item_type IN ('goods','parcel','project','vehicle')),
  item_ref text NOT NULL,
  qty numeric,
  title text NOT NULL,
  detail text,
  book_value bigint NOT NULL DEFAULT 0,
  market_price bigint NOT NULL DEFAULT 0,
  start_price bigint NOT NULL CHECK (start_price > 0),
  buy_now bigint CHECK (buy_now IS NULL OR buy_now > 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','sold','expired','cancelled','failed')),
  ends_at timestamptz NOT NULL,
  highest_bid bigint,
  highest_bidder uuid REFERENCES companies(id),
  bid_count int NOT NULL DEFAULT 0,
  final_price bigint,
  buyer_company_id uuid REFERENCES companies(id),
  fail_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz
);
CREATE INDEX auctions_active ON auctions(ends_at) WHERE status = 'active';
CREATE UNIQUE INDEX auctions_one_item ON auctions(item_type, item_ref) WHERE status = 'active' AND item_type <> 'goods';
CREATE TABLE auction_bids (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auction_id uuid NOT NULL REFERENCES auctions(id),
  company_id uuid NOT NULL REFERENCES companies(id),
  amount bigint NOT NULL CHECK (amount > 0),
  status text NOT NULL DEFAULT 'leading' CHECK (status IN ('leading','outbid','won','refunded')),
  at timestamptz NOT NULL
);
CREATE INDEX auction_bids_auction ON auction_bids(auction_id, amount DESC);
```

### 013_meslekler.sql

```sql
-- Faz 3: meslek diplomaları, sınav denemeleri, sokak hayvanları
CREATE TABLE diplomas (
  company_id uuid NOT NULL REFERENCES companies(id),
  profession text NOT NULL,
  score int NOT NULL,
  passed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, profession)
);
CREATE TABLE exam_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  profession text NOT NULL,
  questions jsonb NOT NULL, -- [{q: bank index, order: [option index…], answer: doğru seçeneğin yeni sırası}]
  started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  submitted_at timestamptz,
  score int,
  passed boolean
);
CREATE INDEX exam_attempts_co ON exam_attempts(company_id, profession, started_at DESC);
CREATE UNIQUE INDEX exam_attempts_open ON exam_attempts(company_id) WHERE submitted_at IS NULL;

CREATE TABLE stray_stations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  city_id text NOT NULL,
  name text NOT NULL,
  built_day int NOT NULL,
  last_day int NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX stray_stations_co ON stray_stations(company_id) WHERE active;
CREATE TABLE stray_care (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  kind text NOT NULL CHECK (kind IN ('feed','treat','station','station-day')),
  city_id text,
  animals int NOT NULL DEFAULT 0,
  kg int NOT NULL DEFAULT 0,
  cost bigint NOT NULL DEFAULT 0,
  points int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX stray_care_co ON stray_care(company_id, created_at DESC);
ALTER TABLE companies ADD COLUMN goodwill int NOT NULL DEFAULT 0;
```

### 014_defter_butunlugu.sql

```sql
-- V2 Faz 1 (P0): defter bütünlüğü veritabanı düzeyinde, paylaşımlı hız sınırı, adil otomatik satış sırası.
-- Yalnız ekleme: mevcut veri silinmez/değiştirilmez. Kısıtlar önce NOT VALID eklenir, sonra doğrulanır.

-- 1) Hesap planı tablosu: yalnız tanımlı hesap kodlarına satır yazılabilir (sunucu açılışta domain hesap planıyla eşitler)
CREATE TABLE account_codes (
  code text PRIMARY KEY CHECK (code ~ '^[0-9]{3}$'),
  name text NOT NULL,
  grp text NOT NULL CHECK (grp IN ('varlik','borc','ozkaynak','gelir','gider'))
);
INSERT INTO account_codes(code, name, grp)
SELECT DISTINCT account_code, 'eski kayıt', CASE WHEN account_code < '300' THEN 'varlik' WHEN account_code < '500' THEN 'borc' WHEN account_code < '600' THEN 'ozkaynak' WHEN account_code < '620' THEN 'gelir' ELSE 'gider' END
FROM journal_lines ON CONFLICT DO NOTHING;
ALTER TABLE journal_lines ADD CONSTRAINT journal_lines_account_fk FOREIGN KEY (account_code) REFERENCES account_codes(code) NOT VALID;
ALTER TABLE journal_lines VALIDATE CONSTRAINT journal_lines_account_fk;

-- 2) Fiş satırının şirketi fişin şirketiyle aynı olmalı (bileşik yabancı anahtar)
CREATE INDEX journal_lines_entry_idx ON journal_lines(entry_id);
ALTER TABLE journal_entries ADD CONSTRAINT journal_entries_id_company_uq UNIQUE (id, company_id);
ALTER TABLE journal_lines ADD CONSTRAINT journal_lines_entry_company_fk FOREIGN KEY (entry_id, company_id) REFERENCES journal_entries(id, company_id) NOT VALID;
ALTER TABLE journal_lines VALIDATE CONSTRAINT journal_lines_entry_company_fk;

-- 3) Her fiş işlem sonunda (COMMIT anında) dengeli ve en az iki satırlı olmalı. Uygulama da denetler; bu ikinci savunma hattıdır.
CREATE FUNCTION journal_entry_balanced() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE eid uuid; d bigint; c bigint; n int;
BEGIN
  IF TG_TABLE_NAME = 'journal_entries' THEN eid := NEW.id; ELSE eid := NEW.entry_id; END IF;
  SELECT COALESCE(SUM(debit),0), COALESCE(SUM(credit),0), count(*) INTO d, c, n FROM journal_lines WHERE entry_id = eid;
  IF n < 2 THEN RAISE EXCEPTION 'Defter fişi % en az iki satır içermeli (% satır)', eid, n USING ERRCODE = '23514'; END IF;
  IF d <> c THEN RAISE EXCEPTION 'Defter fişi % dengesiz: borç % ≠ alacak %', eid, d, c USING ERRCODE = '23514'; END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER journal_lines_balanced AFTER INSERT ON journal_lines DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION journal_entry_balanced();
CREATE CONSTRAINT TRIGGER journal_entries_balanced AFTER INSERT ON journal_entries DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION journal_entry_balanced();

-- 4) Paylaşımlı hız sınırı (çok süreç / yeniden başlatma sonrası da geçerli)
CREATE TABLE rate_limits (
  key text PRIMARY KEY,
  n int NOT NULL,
  reset_at timestamptz NOT NULL
);
CREATE INDEX rate_limits_reset ON rate_limits(reset_at);

-- 5) Otomatik satışta adil sıra: en uzun süredir işlenmeyen proje önce
ALTER TABLE projects ADD COLUMN auto_checked_at timestamptz;
CREATE INDEX projects_auto_sales_idx ON projects(auto_checked_at NULLS FIRST, id) WHERE auto_sales AND status IN ('ready','completed');
```

### 015_canli_dunya.sql

```sql
-- Canlı dünya: etiketli NPC şirketler ve dünya haber akışı. Yalnız ekleme.
ALTER TABLE accounts ADD COLUMN is_npc boolean NOT NULL DEFAULT false;
ALTER TABLE companies ADD COLUMN is_npc boolean NOT NULL DEFAULT false;

CREATE TABLE npc_state (
  company_id uuid PRIMARY KEY REFERENCES companies(id),
  profile text NOT NULL,
  next_act_at timestamptz NOT NULL,
  actions int NOT NULL DEFAULT 0,
  last_action text,
  last_fund_day int NOT NULL DEFAULT -1,
  injected bigint NOT NULL DEFAULT 0, -- sistemin verdiği toplam sermaye desteği (kuruş)
  swept bigint NOT NULL DEFAULT 0     -- tavan aşımı nedeniyle sistemden çekilen toplam (kuruş)
);
CREATE INDEX npc_state_due ON npc_state(next_act_at);

CREATE TABLE world_events (
  id bigserial PRIMARY KEY,
  world_id text NOT NULL REFERENCES worlds(id),
  company_id uuid NOT NULL REFERENCES companies(id),
  kind text NOT NULL,
  text text NOT NULL,
  at timestamptz NOT NULL
);
CREATE INDEX world_events_at ON world_events(world_id, id DESC);
```

### 016_sokaga_uyumlu_parsel.sql

```sql
-- Sokağa uyumlu parseller: gerçek harita verisine (yol, su, bina) göre üretim. Yalnız ekleme.
ALTER TABLE parcels ADD COLUMN built_pct numeric NOT NULL DEFAULT 0;       -- parselin bina kaplı oranı (0–1), harita verisinden
ALTER TABLE districts ADD COLUMN street_version int NOT NULL DEFAULT 0;    -- hazır bölge parselleri hangi sürümle sokağa oturtuldu
ALTER TABLE districts ADD COLUMN street_tried_at timestamptz;              -- son deneme (harita verisi alınamadıysa sırayı sona atar)
```

