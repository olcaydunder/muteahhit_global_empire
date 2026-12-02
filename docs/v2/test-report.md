# V2 Faz 0–1 test raporu

*Dal: `v2/faz-0-1` · 2 Aralık 2026 · PostgreSQL 16 (yerel test veritabanı `muteahhit_test`), Node 22, vitest 2.1.9*

## Çalıştırılan komutlar ve gerçek çıktı

| Komut | Sonuç |
|---|---|
| `npx tsc -p packages/domain --noEmit` | hatasız |
| `npx tsc -p apps/api --noEmit` | hatasız |
| `npx tsc -p apps/web --noEmit` | hatasız |
| `npx vitest run` | **Tests 102 passed (102)** |
| `npm run build` (web + `infra/check-bundle.mjs`) | `İstemci paketi temiz (273 gizli metin denetlendi).` |
| `grep -l Parvoviridae apps/web/dist/assets/*.js` (önce) | 1 dosya: sızıntı vardı |
| aynı komut (sonra) | 0 dosya |
| Geliştirme veritabanında defter mutabakatı (014 öncesi) | şirket uyuşmazlığı 0, dengesiz fiş 0, boş fiş 0 |

## Yeni testler

| Test | Kanıtladığı |
|---|---|
| SEC-02 | Ortak paket (`@mge/domain`, istemciye giden tek kod) sınav metni içermez; sunucu bankası tam (her meslek ≥30 soru, 4 farklı şık) |
| SEC-04 | Herkese açık karma ile müşteri gizli bütçesi ve ihale gerçek maliyeti yeniden hesaplanamaz; sunucu sonucu deterministik kalır |
| SEC-05 | Altın fiyatı sabitlenme anından önce değişmez, sonrası herkese açık formülle tahmin edilemez; 15 dk adımda değişim <%2 ve fiyat makul bantta |
| FIN-04 | Veritabanı dengesiz fişi, satırsız fişi, başka şirketin fişine satırı, tanımsız hesabı reddeder; satırlar değiştirilemez |
| SEC-06 | Hız sınırı veritabanında paylaşımlı; sahte `X-Forwarded-For` ile 22 denemenin son 2'si yine 429 |
| JOB-03 | Bir iş hata verdiğinde diğer işler aynı turda çalışır; durum ucu hata metnini dışarı vermez |

Düzeltilen mevcut testler:
- A5 ve RWD-02 kurulumları defter kaydını işlem (BEGIN/COMMIT) dışında yazıyordu; yeni DB tetiği bunu yakaladı. Testler işlem içine alındı.
- ARZ-02 imar tahmini artık gizli anahtarlı `srng` kullanıyor.

## Çalıştırılmayan / henüz yazılmayan (dürüst durum)
- JOB-02 (72 saat çevrimdışı eşdeğerlik), A23 zorlanmış kilitlenme, A12 FK yetim sayımı: **not tested**.
- Canlı sunucuda deneme yapılmadı; bu dal henüz `main`e alınmadı.

## Sokağa uyumlu parseller (2026-12-02)
Tam koşu: **117/117 geçti** (`npx vitest run`, gerçek PostgreSQL 16). Yeni testler: SOK-01 … SOK-06.

Dürüst durum:
- Karo çözümü yapay (geojson-vt + vt-pbf ile üretilmiş) karoyla sınandı. Geliştirme ortamından OpenFreeMap'e erişim yok; **gerçek karolarla sınama canlı sunucudaki önizleme ucuyla yapılır** (`/api/land/streets/preview`).
- Giriş yapılmış canlı ekran denenmedi (canlıda sınama hesabı yok).

Canlı doğrulama (2026-12-02, önizleme kipi): gerçek OpenFreeMap karolarıyla önizleme ucu denendi — Bilecik merkez (40.1425, 29.9793), İstanbul Ortaköy kıyısı, Konya ovası, İzmir, Paris, New York. Hepsinde 200 döndü (0,3–1,4 sn); parseller sokak adalarına oturdu, denizde parsel oluşmadı, binalı parseller yapılı işaretlendi. Ardından üretim kipi `on` yapıldı.
