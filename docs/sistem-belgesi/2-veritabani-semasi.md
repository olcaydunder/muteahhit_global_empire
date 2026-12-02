# MÜTEAHHİT: GLOBAL EMPIRE — Sistem belgesi, bölüm 2/5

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

