# V2 Faz 0 — Kanıtlı denetim matrisi

*Dal: `v2/faz-0-1` · temel: `main` @ `f1b85de` · tarih: 2 Aralık 2026*

**Durum kodları:**
- **D**: kodda doğrulandı.
- **K**: risk; kısmen doğrulandı.
- **SKIP**: zaten karşılanıyor (kanıtıyla).
- **VERIFY**: henüz doğrulanmadı, bug iddiası yok.
- **FIXED**: bu dalda düzeltildi ve testle kanıtlandı.

**Öncelik:** P0 para/veri/güvenlik · P1 çekirdek oynanış · P2 dünya ekonomisi · P3 genişleme.

**Otomatik sayımlar (bu dal):**
- 64 tablo (önceki 62 + `account_codes` + `rate_limits`; `schema_migrations` dahil)
- 14 migration
- 118 uç nokta (117 + `/api/health/jobs`)
- 102 test (79 API entegrasyon + 23 alan kuralı)

> Not: Önceki sohbet özetimde "124 uç nokta" yazmıştım; bu yanlıştı. Belgenin kendisi doğru sayıyı (117) veriyordu. Belge üreticisindeki asıl hata, birincil anahtar işaretinin alt dize eşleşmesiyle konmasıydı (`parcels.d` 🔑). Düzeltildi.

## A. Dış incelemenin maddeleri (A01–A25)

| ID | Durum | Ö | Kanıt (dosya:satır / komut) | Sonuç / yapılacak |
|---|---|---|---|---|
| A01 | D | P1 | `packages/domain/src/staff.ts:8` 3 rol; `game.ts::staffSkill` şirket düzeyi | Atama/yetki hiyerarşisi yok → Faz 3 (İK) |
| A02 | D | P1 | `design.ts` beton = maliyet/kalite çarpanı; WBS sabit bedel, malzeme sarfı yok | BOM + lot → Faz 2 |
| A03 | D | P1 | `Projects.tsx` `Choice` metin seçenekleri | Görsel malzeme kartları → Faz 2 |
| A04 | **FIXED** (sıra) / D (kapasite) | P1 | `a4.ts::autoSales` önce `LIMIT 100` sırasız, tek proje hatası tüm döngüyü kesiyordu | `auto_checked_at` ile en eski önce; proje başına hata yalıtımı; kısmi indeks (014). Danışman kapasitesi → Faz 3 |
| A05 | **FIXED** | P0 | `main.ts:31–34` tek try/catch | `jobs.ts`: iş başına yalıtım, süre/hata sayacı, atlanan tur sayacı, `/api/health/jobs` (hata metni dışarı verilmez). Test JOB-03 |
| A06 | K | P0 | `db.ts:9–12` bigint→number, güvenli aralık dışında **hata fırlatır** (sessiz yuvarlama yok); `ledger.ts::post` her tutarı `isSafeInteger` denetler | Tek tutar ve fiş güvenli; çarpım/toplama ara sonuçları için `MoneyMinor` geçişi → Faz 1b |
| A07 | D | P0 (perf) | `ledger.ts:31–40` her bakiye SUM | `account_balances` projeksiyonu + mutabakat → Faz 1b (performans; doğruluk riski değil) |
| A08 | **FIXED** | P0 | Uygulama dengesi vardı; değiştirilemezlik tetiği vardı (`001_init.sql:141–145`); DB dengesi ve şirket eşleşmesi yoktu | 014: ertelenmiş denge tetiği (COMMIT anında, ≥2 satır), bileşik FK `(entry_id, company_id)`, `account_codes` FK. Mevcut veride 0 ihlal (sorguyla doğrulandı). Test FIN-04 |
| A09 | **FIXED** | P0 | `auth.ts:69–73` bellek içi; ayrıca `app.ts:28` `trustProxy: true` → sahte X-Forwarded-For ile hız sınırı atlatılabiliyordu | PG `rate_limits` (paylaşımlı, yeniden başlatmaya dayanıklı); `trustProxy: 'loopback'`; hesap başına giriş sınırı. Test SEC-06 |
| A10 | **FIXED** | P0 | `db.ts` kilitsiz migration; üretimde varsayılan geliştirme DSN'i kullanılabilirdi | `pg_advisory_lock`; `schema_migrations.checksum` (değişirse uyarı); üretimde `DATABASE_URL` yoksa açılmaz |
| A11 | **FIXED — kritikti** | P0 | `apps/web/dist/assets/index-*.js` içinde 8 sınavın 278 sorusu **doğru cevap hep 2. sırada** (komut: `grep -l Parvoviridae dist/assets/*.js` → 1). Ayrıca müşteri gizli bütçesi `lead:<projeId>:<sıra>`, pazarlık zarı `offer:<leadId>…`, ihale gerçek maliyeti `tender:<ülke>:<sıra>`, imar/kaza/hasat şansı herkese açık kimliklerden hesaplanabiliyordu | Soru bankası sunucuya taşındı (`apps/api/src/examBanks.ts`), kararlı soru kimliği; `srng` = HMAC-SHA256(sunucu sırrı, tohum); derlemede sızıntı denetimi (`infra/check-bundle.mjs`, 273 metin). Testler SEC-02, SEC-04 |
| A12 | VERIFY | P0 | Belgede FK'siz görünen kolonlar | Yaşam döngüsü ve yetim satır sorgusu → Faz 1b. Önce yetim sayımı, sonra NOT VALID FK |
| A13 | K | P0 | Uygulama düzeyi engeller var: `mezat.ts:37,43,78`, `a4.ts:170`, `game.ts:325` | DB düzeyinde tek rezervasyon kaynağı yok → `asset_reservations` (Faz 4); MARKET-02 testi |
| A14 | D | P2 | `inventory(company, sku)` | Depo/lot/sevkiyat → Faz 4 |
| A15 | D | P1 | `market_listings.parcel_id` yalnız | Daire/bina ikincil pazarı → Faz 3–4 |
| A16 | D (belge hatası) | P2 | `tenders` şehir kolonu yok; adı yer metni içerir | Belge düzeltildi; konum/yeterlilik → Faz 5 |
| A17 | VERIFY | P0 | `game.ts::accrue` gün döngüsü; olaylar `srng(...:day)` gün bazlı | 72 saat offline eşdeğerlik testi (JOB-02) → Faz 1b |
| A18 | D | P1 | `App.tsx` 5 sn, ekranlar 2–10 sn polling | SSE + outbox → Faz 1b/2 |
| A19 | D | P1 | Türkiye gerçek il/ilçe/mahalle; diğer 29 ülke şablon semt (`DISTRICTS` 332) | UI'da "oyun parseli / üretilmiş bölge" etiketi → Faz 2 |
| A20 | D | P1 | Tevhit/ifraz yok | `parcel_lineage` + birleştir/böl → Faz 2 |
| A21 | **FIXED (belge)** | P0 | Benim belgem "gerçek kişisel veri yok" diyordu; e-posta/IP/oturum kişisel veridir | Belge metni düzeltildi. Hukuki uygunluk iddiası yok; veri sorumlusu bilgisi sende bekliyor |
| A22 | K | P0 | Örnek: `game.ts:449–450` `isFinite`/`isSafeInteger` var; tüm uçlar için şema doğrulama yok | Fastify JSON şeması tüm yazma uçlarına → Faz 1b; SEC-03 |
| A23 | VERIFY | P0 | Çok şirketli kilit id sırasıyla (`a4.ts:190`, mezat) | Zorlanmış eşzamanlılık testi → Faz 1b |
| A24 | K | P2 | Net varlık defter değerinden (`stats.ts:14–26`) → kendi liste fiyatını 100× yapmak sıralamayı **etkilemez** (SKIP for TOUR-02). Ama iki ilişkili hesap mezatta şişik fiyatla al-sat yaparsa alıcının varlığı şişik maliyetle yazılır | Wash-trade koruması + bağımsız emsal değerleme → Faz 5 |
| A25 | D | P1 | `Building` SVG bileşeni | Kat/cephe/malzeme ve evreler → Faz 2 |

## B. Bu denetimde bulunan ek açıklar

| ID | Durum | Ö | Bulgu | Çözüm |
|---|---|---|---|---|
| N01 | **FIXED** | P0 | Altın fiyatı: dalganın %8'i bilinen periyotlu sinüslerden, yalnız %0,7'si gürültüden geliyordu (`finance.ts::goldMid`). Gelecek fiyat neredeyse tam hesaplanabiliyordu; dip-tepe al-sat ile garanti kâr mümkündü | 3 Aralık 2026 00:00 UTC'den sonrası gizli anahtarlı, periyodik olmayan çok ölçekli gürültü. Geçmiş fiyatlar değişmez. Test SEC-05 |
| N02 | **FIXED** | P0 | `trustProxy: true` → istemci X-Forwarded-For'u IP olarak sayılıyordu | `'loopback'` (yalnız Caddy). Test SEC-06 |
| N03 | **FIXED** | P0 | Uygulanmış migration dosyası değişse fark edilmiyordu | Sağlama (checksum) kaydı ve uyarı |
| N04 | K | P1 | Bazı okuma uçları işlem dışı `post` çağırmaya açık değil; ama testler işlem dışı `post` çağırıyordu (DB tetiği bunu artık yakalıyor) | Testler düzeltildi; üretim kodunda işlem dışı `post` yok (`grep "post(ctx.db"` → 0) |
| N05 | VERIFY | P1 | `a7.ts` sohbet/DM hız sınırı hâlâ bellek içinde (hesap başına) | Faz 1b'de PG sınırına taşı |

## C. Sırrın işletimi
- Üretimde sır `/opt/muteahhit/apps/api/.game-secret` dosyasında tutulur (0600). İlk açılışta `GAME_SECRET` ortam değişkeninden ya da rastgele üretilir ve sonra hiç değişmez; `.gitignore`'dadır ve `git reset` ile silinmez.
- **Yedekleme notu:** bu dosya veritabanı yedeğinde yoktur. Kaybolursa yalnız gelecekteki gizli sonuçlar değişir; kayıtlı bütçe ve maliyetler etkilenmez. Altın fiyatı o anda sıçrar.
