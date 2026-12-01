# Arazi sistemi: il → ilçe → mahalle/köy, tarım ve başvurular

## Veri ve lisanslar
- İl, ilçe, mahalle ve köy adları ile nüfuslar: [turkiye-api](https://github.com/ubeydeozdmr/turkiye-api) (MIT).
- İlçe sınırları: [geoBoundaries](https://www.geoboundaries.org) gbOpen TUR ADM1/ADM2, kaynak © OpenStreetMap katkıcıları (ODbL 1.0).
- Göl ve barajlar (parseller suya düşmesin): Natural Earth 10m lakes + lakes_europe (kamu malı).
- Harita: OpenFreeMap vektör harita (anahtarsız, ücretsiz, ticari kullanıma açık; © OpenMapTiles, © OpenStreetMap katkıcıları), MapLibre ile çizilir. WebGL yoksa OpenStreetMap görselleri.
- Üretim: `python3 infra/data/build-tr-geo.py <turkiye-api/datasets/2025> adm1.geojson adm2.geojson apps/api/data/tr-geo.json lakes.geojson lakes_eu.geojson`

Mahallelerin gerçek koordinatı kaynakta yok: şehir mahalleleri ilçe merkezi çevresinde, köyler ve kırsal mahalleler
(büyükşehirlerde 2014'ten beri mahalle sayılan eski köyler) ilçe sınırı içinde, göllerin dışında dağıtılır.
Parsel sınırları, fiyatlar ve tapu bilgileri oyun için üretilir; gerçek tapu kaydı değildir.

## Oyun kuralları (özet)
- 973 gerçek ilçe oyunda semt kaydıdır (`ilc-<id>`); 50.405 mahalle/köy (`mh-`, `ky-`) ilk açıldığında parsellenir: mahalle başına 50–200 (ort. ~100), toplam ~5,1 milyon parsel. Küme en yakın komşu mahalleye taşmayacak şekilde ölçeklenir; eski sürümde üretilmiş ve dokunulmamış mahalleler yeniden üretilir.
- Arazi nitelikleri: imarlı arsa, tarla (imarsız), bahçe (yöresel ağaçlarla), hazine tarlası (kiralanır), mera (kiralanamaz), park.
- Toprak sınıfı I–VI; I–II mutlak tarım arazisi: imar başvurusu kurum görüşünde reddedilir.
- Tarla ürünü 20 dk'da yetişir; bahçe her sezon (30 dk) bir kez hasat edilir. Ürünler stoğa girer, dünya pazarında satılır.
- Başvurular: imar planı değişikliği (5 aşama, DOP %25–45), ağaç sökümü (zeytinlik korunur), hazine kiralama (sezonluk kira).
- Muhasebe: ekim gideri 154 Ekili ürün → hasatta 153 Stok; fidan bedeli 150 Arazi; harçlar 639; hazine kirası 638.
