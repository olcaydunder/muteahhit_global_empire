# Müteahhit: Global Empire

Kalıcı, çok oyunculu, sunucu otoriteli inşaat ve iş imparatorluğu oyunu. Tarayıcıda **yatay** ekranda oynanır; Android sürümü sonraki fazdadır.

İletişim: pcvetpc@gmail.com

## Bu sürümde (A0–A3 dikey dilim) çalışanlar
- Hesap: kayıt, giriş, çıkış, tüm cihazlardan çıkış. Parolalar argon2id ile, oturum belirteci sha256 ile saklanır. Çerez HttpOnly + SameSite; CSRF başlığı zorunlu.
- Şirket kurma: 3 başlangıç senaryosu, açılış muhasebe kaydı.
- Harita: İstanbul (8 semt, 96 parsel) ve kilitli Berlin; kaydır/yakınlaştır, parsel bilgisi, anında alım, pazarlık (karşı teklif).
- Tasarım: kat, taban, daire tipi, bitiş, beton, taşeron, üslup. KAKS/TAKS/çekme/kat sınırı/kalite kapısı sunucuda denetlenir.
- Ruhsat (15 dk), inşaat: sunucu saatine göre ilerleyen iş programı (WBS). Her kalem bitince hakediş ödenir; nakit yetmezse borca yazılır ve şantiye durur.
- Tamamlanma: kalite puanı, daire piyasa değeri, maliyetin net m²’ye dağıtımı, stoka aktarım.
- Satış: tam 10 sn’de bir müşteri, en çok 5 bekleyen; görüşme (en çok 3 eşzamanlı), karşı teklif, kabul/red. Aynı teklif her zaman aynı sonucu verir.
- Finans: çift taraflı defter (değiştirilemez), bilanço, gelir tablosu, kredi kullan/öde, günlük faiz ve genel gider, borç ödeme.
- Sıralama: net varlığa göre.
- Ekip (A4): satış danışmanı, mimar, şantiye şefi; maaş ve tazminat; satış yetkisini danışmana devretme.
- Arsa pazarı (A4): oyuncular arası arsa alım-satımı, %2 komisyon.
- Kiralama (A4): satılmamış daireden günlük kira geliri.
- Sanayi (A5): 188 sektör, üretim zinciri, dünya pazarı, depo, Ar-Ge, otomatik alım-satım.
- Ülkeler ve ihaleler (A6): 30 ülke, şube, ülke bazlı limitler, kamu ihaleleri.
- Sosyal (A7): arkadaşlar, mesajlaşma, dünya sohbeti, günlük ödül, görevler, başarımlar, haftalık lig.
- Uygulama ve hesap (A8): ana ekrana eklenebilir uygulama, Android APK otomatik derleme, Google/Facebook girişi (anahtarla), KVKK veri dökümü ve hesap silme.

## Android APK
Sunucu kurulumunda `infra/build-apk.sh` APK'yı VPS üzerinde derler; oyunda Hesap menüsünden **Android uygulamasını indir** ile alınır. Alternatif: GitHub Actions iş akışı (`.github/workflows/android-apk.yml`).

## Çalıştırma (geliştirme)
```
npm install
npm run db:migrate        # DATABASE_URL ortam değişkenine göre
npm run dev:api           # :8080
npm run dev:web           # :5173 (API'ye vekil)
npm test                  # alan + gerçek PostgreSQL entegrasyon testleri
```

## Sunucuya kurulum
`infra/install.sh` — Ubuntu/Debian VPS'te root olarak çalıştırılır. PostgreSQL ve Node 22 kurar, gizli parolayı `/etc/muteahhit.env` içinde üretir, systemd servisi açar, her güncellemede ve her gün yedek alır (son 14 gün). Tekrar çalıştırmak günceller; veriyi silmez. Varsayılan adres `http://SUNUCU_IP:8090`.

## Klasörler
- `packages/domain` — saf oyun kuralları (imar, maliyet, WBS, müşteri, pazarlık formülü, deterministik RNG)
- `apps/api` — Fastify + PostgreSQL; tüm para/zaman/kalite kararları burada
- `apps/web` — React istemci (yatay oyun ekranı)
- `docs/` — kurallar, denge, ilerleme raporu; `requirements/traceability.csv`
