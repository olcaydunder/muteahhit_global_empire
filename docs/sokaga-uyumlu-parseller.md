# Sokağa uyumlu parseller

Haritadaki parseller artık gerçek sokaklara, kıyıya ve binalara göre üretilir. Hiçbir parsel bir yolun ya da suyun üstüne binmez.

## Nasıl çalışır
1. **Veri:** Sunucu, oyuncunun ekranındaki haritayı çizen aynı kaynaktan (OpenFreeMap vektör karoları, z14; OpenStreetMap verisi) bölgenin yollarını, sularını, binalarını ve arazi kullanımını alır (`apps/api/src/streets.ts`). Ücretsizdir, anahtar gerekmez. Karolar bellekte tutulur (48 karo).
2. **Ada çıkarma:** Bölge 2,5 m ızgaraya çizilir. Yollar sınıfına göre genişlikle (otoyol 26 m … sokak 8 m, servis yolu 5 m), dereler ve sular dolu işaretlenir. Kalan boş alanın her bağlantılı parçası bir **yapı adasıdır** (`packages/domain/src/blocks.ts`).
3. **Parselleme:** Ada, uzun eksenine dik kesilerek hedef alana iner (şehirde 650–900 m², köyde 850 m², tarlada 3.000–15.000 m², sanayide 3.500 m²). Her parçanın sınırı çıkarılır ve düzleştirilir.
4. **Sınıflandırma** (`generateStreetParcels`):
   - Üzerinde bina olan parsel (%8 ve üzeri yapılı): **yapılı parsel**; sahibi satmıyor, haritada yalnız ince gri çerçeveyle görünür.
   - Park, orman, mezarlık, okul, hastane, spor alanı, demiryolu, havalimanı, sulak alan, meydan: **kamu parseli** (satılmaz).
   - Yerleşim adasındaki boş parça: **imarlı boş arsa** (konut / karma / sanayi), %80'i satılık.
   - Yerleşim dışı: tarla, bahçe, hazine tarlası, mera (eski kurallarla).
   - Ada ve parsel numarası gerçek adaya göre verilir; yola cephe uzunluğu ve köşe/çift cephe gerçek veriden hesaplanır. Yola cephesi olmayan iç parsel %12 ucuzdur.

## Üç parsel türü de kapsanır
| Tür | Davranış |
|---|---|
| Dünya hücresi (haritaya dokununca) | İlk açılışta sokaklara göre üretilir. Eski üreteçle açılmış hücre, bir sonraki açılışta yenilenir. |
| Türkiye mahalle/köy kümesi | Mahalle merkezinin çevresindeki dairede sokaklara göre üretilir; komşu mahallenin alanına taşmaz. |
| Hazır gelişim bölgeleri (332 semt, 3.984 parsel) | Arka plan işi (`refitLegacy`) her semti 3 sn'de bir işler: parseller semt merkezine en yakın boş (binasız) adalara taşınır. |

**Sahipli ya da işlem görmüş parsel asla silinmez.** Yenileme sırasında yalnız haritadaki yeri/şekli en yakın uygun adaya oturtulur; alanı, fiyatı, sahibi, projesi, imar hakları aynı kalır.

## Hata durumunda
Karo alınamazsa (ağ hatası, zaman aşımı 6 sn) sağlayıcı 30 sn dinlenir ve eski üreteç kullanılır; bölge düşük sürümle kaydedilir ve sonraki açılışta yeniden denenir. Oyun hiçbir durumda bu yüzden durmaz.

## Çalışma kipi
`STREETS` ortam değişkeni: `off` (kapalı), `preview` (yalnız önizleme ucu), `on` (üretim sokaklara oturur).

## Doğrulama uçları (herkese açık, yalnız okuma)
- `GET /api/land/streets/preview?lat=..&lon=..&r=280` — noktanın çevresi için harita verisi + üretilecek parseller, SVG çizim. Kaydetmez. IP başına dakikada 20.
- `GET /api/health/jobs` → `streets`: kip, getirilen karo sayısı, hata sayısı, hazır bölge işinin ilerlemesi.

## Sürümler
`generated_mahalle.version`: 1 = eski dünya hücresi, 2 = eski mahalle üreteci, **10 = sokağa uyumlu**. `districts.street_version`: hazır bölge parselleri oturtuldu mu. `parcels.built_pct`: bina kaplı oran.

## Bilinen sınırlar
- Veri OpenStreetMap kadar doğrudur: binaları haritaya işlenmemiş bölgelerde yapılı parsel boş görünebilir.
- Hücre kenarında parseller sokakta değil, hücre çizgisinde biter (parsel yine yolu kesmez).
- Çok yoğun şehir merkezlerinde hazır bölge parselleri için yeterli boş ada bulunamazsa arama 1,25 km'ye genişler; yine yoksa en az yapılı ada kullanılır.

Veri © OpenStreetMap katkıcıları (ODbL); atıf harita üzerinde gösterilir.
