# Ülke haberleri ve afetler

Yaklaşık 8 dakikada bir yeni haber gelir (gizli anahtarlı zar; önceden bilinemez). Her haber bir ilçe/semt, şehir ya da ülkeyi kapsar ve 0,5–7 saat (yaklaşık 1–7 oyun günü) yürürlükte kalır.

## Etkiler
Haber yürürlükteyken kapsadığı yerde şu çarpanlar değişir (üst üste binen haberler çarpılır; toplam etki 0,55–1,70 arasında sınırlanır):

| Etki | Neyi değiştirir |
|---|---|
| Arsa | Parsel fiyatı (liste, teklif, satın alma), devlet arazisi kirası |
| Daire | Daire değeri ve alıcı bütçeleri |
| Talep | Alıcı sayısı ve pazarlık gücü |
| İnşaat maliyeti | Yeni proje maliyeti ve ruhsat harcı |
| Kredi faizi | Yeni kredi tekliflerinin yıllık faizi (puan olarak) |
| Hasar | Afetlerde bölgedeki tesisler (defter değeri) ve şantiyeler (bütçenin yarısı) için onarım gideri; nakdi aşmaz |

Parselin kayıtlı fiyatı değişmez; haber bitince fiyat kendiliğinden eski düzeyine döner.

## Haber türleri (38)
- **İmar ve planlama:** yeni imar planı, imar iptali, kentsel dönüşüm alanı, emsal artışı, sit kararı
- **Yatırım:** metro, üniversite, hastane, fabrika, turizm teşviki, yabancı yatırımcı, nüfus artışı
- **Altyapı:** otoyol, havalimanı, elektrik kesintisi, su kesintisi, altyapı yenileme
- **Afet:** deprem, orta şiddette deprem, sel, orman yangını, sanayi yangını, heyelan, fırtına, kar ve don, kuraklık, salgın, bina çökmesi
- **Ekonomi ve finans:** faiz indirimi/artışı, konut kredisi kampanyası, malzeme zammı/indirimi, kur şoku, vergi indirimi, durgunluk, büyüme

Haberlerin %60'ı oyuncuların arsası olan şehirlerde çıkar. Bölgede arsası olan şirketlere bildirim gider; Haberler ekranında "Seni etkiliyor" rozeti görünür. Genel ekranda son üç haber şerit olarak durur.

## Teknik
`packages/domain/src/news.ts` (katalog), `apps/api/src/news.ts` (üretim, hasar, ekran), `apps/api/src/newsfx.ts` (etki belleği), göç 017 (`news_events`). Uç: `GET /api/news`. `NEWS=off` ortam değişkeni üretimi kapatır.

## Henüz yok
Afet sigortası, binaların yıkılıp yeniden yapılması ve elektrik kesintisinde fabrika üretiminin durması sonraki pakettedir.
