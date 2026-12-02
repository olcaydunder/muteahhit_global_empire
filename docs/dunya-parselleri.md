# Dünya parselleri: haritanın her yerinde, gerçek sınırlara uyumlu arsa

*Kaynak: `packages/domain/src/land.ts` (generateCellParcels), `apps/api/src/worldgeo.ts`, `apps/api/src/worldland.ts`, `infra/data/build-world-geo.py`.*

## Ne yapar
- Haritada (yakınlaştırıp) dokunulan her kara noktası için o bölgenin parselleri açılır. Deniz, göl ve Antarktika kapalıdır.
- Dünya 0,005° (yaklaşık 550 m) hücrelere bölünür. Bir hücre ilk açıldığında parselleri bir kez üretilir ve kalıcıdır; aynı hücre herkese aynı parselleri gösterir.
- Üretilen parseller olağan parsellerdir: satın alma, pazarlık, imar başvurusu, tarım, kiralama, mezat ve arsa pazarı kuralları aynen geçerlidir.
- 238 ülke ve bölge tanımlıdır (30 çekirdek ülke + dünya verisinden türetilen 208). Bir ülkede arsa almak için o ülkede şube gerekir (mevcut kural).

## Sınırlara uyum
- Her parselin **bütün köşeleri** ve merkezinin 250 m çevresindeki dört güvenlik noktası aynı ülkenin karasında olmalıdır; değilse parsel üretilmez. Böylece parsel denize, göle ya da komşu ülkeye taşmaz ve kıyı/sınır şeridi boş kalır.
- Parseller hücrenin dışına taşmaz; komşu hücrelerin parselleriyle çakışmaz.
- **Türkiye:** ülke sınırı yerine gerçek ilçe sınırları (OpenStreetMap tabanlı geoBoundaries) esas alınır; kıyıda daha hassastır. Parsel bulunduğu ilçeye bağlanır ve ilçenin fiyat/imar değerlerini kullanır. Mahalle ve köy parsel kümelerinin kapladığı alana dünya parseli konmaz; oraya dokunulursa o mahalle açılır.
- **Diğer ülkeler:** Natural Earth 1:10m kara ve ülke sınırları, göller ve 7.342 yerleşim (kamu malı). Koordinatlar 0,001° (yaklaşık 110 m) hassasiyetle saklanır.

## Bilinen sınır
Türkiye dışında kıyı çizgisi Natural Earth'ün çözünürlüğüyle sınırlıdır: girintili kıyılarda birkaç yüz metre sapabilir. Bu yüzden 250 m güvenlik şeridi bırakılır; yine de ayrıntılı altlık haritada kıyıya çok yakın bazı parseller suya yakın görünebilir ya da kıyıdaki bazı yerlerde parsel açılmayabilir. Daha hassas kıyı verisi (OpenStreetMap kara çokgenleri) sonraki adımdır.

## Parsel türü ve fiyat
Kentleşme düzeyi (0–4), yakındaki yerleşimlerin nüfusuna ve uzaklığına göre hesaplanır:

| Düzey | Anlamı | Parseller |
|---|---|---|
| 0 | kırsal alan | tarla, bahçe, mera, hazine tarlası; seyrek köy evi arsası |
| 1 | kasaba ve köyler | köy evi arsaları ve tarlalar |
| 2 | şehir çeperi | imarlı konut arsaları, imarsız tarlalar, park |
| 3 | şehir içi | imarlı konut arsaları |
| 4 | metropol merkezi | karma imarlı, yüksek katlı arsalar |

- Fiyat = İstanbul tabanı × ülke fiyat endeksi × düzey. Türetilen ülkelerin endeksi kişi başı gelirden hesaplanır (oyun dengesi değeridir, gerçek piyasa fiyatı değildir).
- Tarım değerleri enleme göre iklim kuşağı benzerinden gelir.
- Her parselin ulaşım notunda en yakın yerleşim yazar ("Lyon merkezine 12 km").

## Uçlar
- `GET /api/land/world?lat=&lon=`: hücreyi (gerekirse üreterek) döndürür. Yeni bölge açma hesap başına dakikada 40 ile sınırlıdır.
- `GET /api/land/world/cells?ids=`: açılmış hücrelerin güncel parselleri (en çok 9, yalnız okuma).

## Veriyi yeniden üretmek
`python3 -I infra/data/build-world-geo.py <Natural Earth geojson klasörü>` → `apps/api/data/world-geo.json` ve `packages/domain/src/worldcountries.ts`.
