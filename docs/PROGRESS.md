# İlerleme raporu — 1 Aralık 2026

## Tamamlanan (A0–A3 dikey dilim)
Arsa → tasarım → ruhsat → inşaat → tamamlanma → satış/pazarlık → kâr → sıralama döngüsü uçtan uca çalışıyor. Ayrıntı: README.md, requirements/traceability.csv.

## A4 eklendi (1 Aralık 2026, akşam)
- Ekip: her oyun günü yenilenen aday havuzu, işe alma/çıkarma, günlük maaş, tazminat. Danışman pazarlık becerisini, mimar ruhsat süresi ve bedelini, şantiye şefi inşaat hızı ve kaliteyi iyileştirir.
- Satış yetkisi: danışman bekleyen müşterilerle oyuncuyla aynı kurallarla kendisi görüşür, belirlenen alt sınırın altına inmez.
- Arsa pazarı: oyuncular boş arsalarını birbirine satar; para ve tapu tek işlemde el değiştirir, %2 komisyon.
- Kiralama: satılmamış daire kiraya verilir, her oyun günü kira geliri deftere yazılır.
- Düzeltme: uzun süre kimse girmediğinde satış kuyruğunun geçmişe dönük “ölü” müşteri üretmesi engellendi (LEAD-08).

## A5 eklendi
- 188 sektör, 194 ürün; tam üretim zincirleri (ör. tarla → un → makarna; orman → kereste → mobilya; pamuk → iplik → kumaş → giyim; kalker+kil → çimento → hazır beton).
- Dünya pazarı arz-talep fiyatı, ithal alım, depo, Ar-Ge, tesis seviyesi, durdur/başlat/kapat, otomatik alım-satım.
- Denge otomatik kalibre edilir: her sektör ithal girdiyle bile kârlı ve kurulumunu 25–72 oyun gününde çıkarır (test edildi).

## A6 eklendi
- 30 ülke ve dünya haritası; şube açma; ülke bazlı itibar ve başlangıç limitleri.
- Kamu ihaleleri: dünya genelinde sürekli 90 açık ihale, kapalı zarf, teminat, aşırı düşük teklif elemesi, süreyle ilerleyen taahhüt ve hakediş.

## A7 eklendi
- Arkadaşlık, özel mesaj, dünya sohbeti, engelleme ve şikâyet.
- Günlük giriş ödülü, günlük görevler, 20 başarım, haftalık lig ve ödülleri.

## A8 eklendi
- Ana ekrana eklenebilir uygulama (PWA): yatay, tam ekran, simgeler, servis çalışanı (oyun verisi önbelleğe alınmaz).
- Android APK: VPS kurulumunda `infra/build-apk.sh` otomatik çalışır, APK'yı sunucuda derler ve oyunda Hesap menüsünden indirilir (`/indir/Muteahhit.apk`). GitHub Actions iş akışı da hazır, ancak GitHub hesabındaki ödeme kilidi nedeniyle çalışmadı. Bu çalışma ortamından Android SDK indirilemediği için APK burada derlenip denenmedi.
- Google ve Facebook ile giriş: sunucu tarafı OAuth akışı, state doğrulaması. Anahtarlar `/etc/muteahhit.env` dosyasına girilince düğmeler görünür.
- KVKK: aydınlatma metni, kullanım koşulları, verilerimi indir, hesabımı sil (anonimleştirme).
- Bekleyen (sahibinin hesabı gerekir): Google/Facebook geliştirici anahtarları, AdMob reklamları, Google Play üzerinden ücretli reklam kaldırma, Play Store yayını (imza anahtarı). Gerçek ödeme, belgedeki kural gereği ayrı onay olmadan açılmaz.
- Hukuki not: Aydınlatma metnindeki veri sorumlusu bilgisi (ad/unvan, adres) yayından önce tamamlanmalıdır; bu metin hukuki danışmanlık değildir.

## Yayın (1 Aralık 2026)
- Hostinger VPS "OYUN SUNUCULARI" (Ubuntu 24.04) üzerine `infra/install.sh` ile kuruldu. Servis: `muteahhit` (port 8095), PostgreSQL 16 yerel, günlük yedek `/var/backups/muteahhit`.
- HTTPS adres: https://muteahhit.201-18-215-185.sslip.io (Caddy, ayrı dosya `/etc/caddy/muteahhit.caddy`; diğer servislere dokunulmadı, hepsi çalışır durumda doğrulandı).
- Android APK aynı sunucuda `infra/build-apk.sh` ile derleniyor; günlük `/var/log/muteahhit-apk.log`.

## Gerçekten çalıştırılan testler
- `npm test`: 72 test geçti (22 alan kuralı + 50 gerçek PostgreSQL 16 entegrasyon testi). Google girişi testte sağlayıcı taklit edilerek denendi; gerçek Google/Facebook ile denenmedi.
- Playwright ile iki ayrı hesapla arkadaşlık ve karşılıklı mesajlaşma, görevler ve lig ekranları denendi; konsolda hata yok.
- Playwright ile Ülkeler, şube açma, İhale ve Bakü haritası denendi; konsolda yalnız beklenen 403 (itibar şartı uyarısı) görüldü.
- Playwright ile Sanayi ekranı (katalog, kurulum, dünya pazarı, depo, Ar-Ge, telefon yatay) denendi; konsolda hata yok.
- Playwright ile Ekip, Satış yetkisi, Kiralama ve Pazar ekranları tarayıcıda denendi; konsolda hata yok.
- Playwright (Chrome) ile tarayıcıda uçtan uca akış: kayıt → şirket → arsa alımı → tasarım → ruhsat → inşaat → satış → pazarlık → finans → sıralama. Masaüstü 1366×768, telefon yatay 844×390, telefon dikey 390×844 ekran görüntüsü alındı. Konsolda yalnızca beklenen 401 (giriş öncesi oturum kontrolü) görüldü.

## Bilinen sınırlar
- LEAD-06 (eşzamanlı 3 görüşme sınırı) uygulandı, otomatik testi henüz yok.
- Hız sınırı tek süreç belleğinde; çok sunuculu kurulumda Redis'e taşınmalı.
- Alan adı ve HTTPS yok: oyun şimdilik http://IP:8090 üzerinden açılır.

## Sonraki fazlar
A4 ekip/yetki devri ve oyuncular arası pazar · A5 fabrikalar ve 100+ sektör · A6 ülkeler/şube, kamu ihaleleri · A7 lig, turnuva, mesajlaşma/arkadaşlık · A8 Android APK, Google/Facebook girişi, reklam ve reklam kaldırma (ayrı izinle).
