# İlerleme raporu — 1 Aralık 2026

## Tamamlanan (A0–A3 dikey dilim)
Arsa → tasarım → ruhsat → inşaat → tamamlanma → satış/pazarlık → kâr → sıralama döngüsü uçtan uca çalışıyor. Ayrıntı: README.md, requirements/traceability.csv.

## A4 eklendi (1 Aralık 2026, akşam)
- Ekip: her oyun günü yenilenen aday havuzu, işe alma/çıkarma, günlük maaş, tazminat. Danışman pazarlık becerisini, mimar ruhsat süresi ve bedelini, şantiye şefi inşaat hızı ve kaliteyi iyileştirir.
- Satış yetkisi: danışman bekleyen müşterilerle oyuncuyla aynı kurallarla kendisi görüşür, belirlenen alt sınırın altına inmez.
- Arsa pazarı: oyuncular boş arsalarını birbirine satar; para ve tapu tek işlemde el değiştirir, %2 komisyon.
- Kiralama: satılmamış daire kiraya verilir, her oyun günü kira geliri deftere yazılır.
- Düzeltme: uzun süre kimse girmediğinde satış kuyruğunun geçmişe dönük “ölü” müşteri üretmesi engellendi (LEAD-08).

## Gerçekten çalıştırılan testler
- `npm test`: 41 test geçti (18 alan kuralı + 23 gerçek PostgreSQL 16 entegrasyon testi).
- Playwright ile Ekip, Satış yetkisi, Kiralama ve Pazar ekranları tarayıcıda denendi; konsolda hata yok.
- Playwright (Chrome) ile tarayıcıda uçtan uca akış: kayıt → şirket → arsa alımı → tasarım → ruhsat → inşaat → satış → pazarlık → finans → sıralama. Masaüstü 1366×768, telefon yatay 844×390, telefon dikey 390×844 ekran görüntüsü alındı. Konsolda yalnızca beklenen 401 (giriş öncesi oturum kontrolü) görüldü.

## Bilinen sınırlar
- LEAD-06 (eşzamanlı 3 görüşme sınırı) uygulandı, otomatik testi henüz yok.
- Hız sınırı tek süreç belleğinde; çok sunuculu kurulumda Redis'e taşınmalı.
- Alan adı ve HTTPS yok: oyun şimdilik http://IP:8090 üzerinden açılır.

## Sonraki fazlar
A4 ekip/yetki devri ve oyuncular arası pazar · A5 fabrikalar ve 100+ sektör · A6 ülkeler/şube, kamu ihaleleri · A7 lig, turnuva, mesajlaşma/arkadaşlık · A8 Android APK, Google/Facebook girişi, reklam ve reklam kaldırma (ayrı izinle).
