# MÜTEAHHİT: GLOBAL EMPIRE — Sistem belgesi, bölüm 3/5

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

