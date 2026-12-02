# MÜTEAHHİT: GLOBAL EMPIRE — Sistem belgesi, bölüm 4/5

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

