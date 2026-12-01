# İlerleme raporu — 1 Aralık 2026

## Tamamlanan (A0–A3 dikey dilim)
Arsa → tasarım → ruhsat → inşaat → tamamlanma → satış/pazarlık → kâr → sıralama döngüsü uçtan uca çalışıyor. Ayrıntı: README.md, requirements/traceability.csv.

## Gerçekten çalıştırılan testler
- `npm test`: 32 test geçti (16 alan kuralı + 16 gerçek PostgreSQL 16 entegrasyon testi), 5 ardışık çalıştırmada kararlı.
- Playwright (Chrome) ile tarayıcıda uçtan uca akış: kayıt → şirket → arsa alımı → tasarım → ruhsat → inşaat → satış → pazarlık → finans → sıralama. Masaüstü 1366×768, telefon yatay 844×390, telefon dikey 390×844 ekran görüntüsü alındı. Konsolda yalnızca beklenen 401 (giriş öncesi oturum kontrolü) görüldü.

## Bilinen sınırlar
- LEAD-06 (eşzamanlı 3 görüşme sınırı) uygulandı, otomatik testi henüz yok.
- Hız sınırı tek süreç belleğinde; çok sunuculu kurulumda Redis'e taşınmalı.
- Alan adı ve HTTPS yok: oyun şimdilik http://IP:8090 üzerinden açılır.

## Sonraki fazlar
A4 ekip/yetki devri ve oyuncular arası pazar · A5 fabrikalar ve 100+ sektör · A6 ülkeler/şube, kamu ihaleleri · A7 lig, turnuva, mesajlaşma/arkadaşlık · A8 Android APK, Google/Facebook girişi, reklam ve reklam kaldırma (ayrı izinle).
