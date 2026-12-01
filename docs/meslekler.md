# Meslekler, diploma sınavları ve sokak dostları (Faz 3)

## Sınavlar
- 8 meslek: veteriner hekimlik (42 soru), eczacılık (40), tıp (32), diş hekimliği (30), mali müşavirlik (32), mimarlık (32), inşaat mühendisliği (30), ziraat mühendisliği (30).
- Her sınavda bankadan rastgele 30 soru; şık sırası karışık. Seçim ve doğru cevap yalnız sunucuda (`exam_attempts.questions`).
- Geçme: 21/30 (%70). Süre 30 dk (+30 sn tolerans). Kalınca 5 dk sonra yeniden girilir. Açık sınav aynı anda bir tane.
- Mezuniyet: diploma + 2 itibar + bildirim. Cevap anahtarı sonuç ekranında gösterilir (öğretici).

## Lisanslı işletmeler
| İşletme | Gereken diploma |
|---|---|
| Veteriner kliniği | Veteriner Hekim |
| Eczane | Eczacı |
| Poliklinik, Özel hastane | Hekim |
| Diş kliniği | Diş Hekimi |
| Mali müşavirlik bürosu | Mali Müşavir |
| Mimarlık ofisi | Mimar |

## Diploma avantajları (sunucuda uygulanır)
- Mimar: proje ve ruhsat bedeli ×0,85
- İnşaat mühendisi: şantiye hızı ×1,05
- Mali müşavir: daire satışı oyun vergisi ×0,90
- Ziraat mühendisi: tarla ve bahçe hasadı ×1,10

## Sokak dostları
- Besleme: 25 kg mama, saatte en çok 4; stokta `mama` varsa stoktan, yoksa perakende (taban fiyat ×1,1). +1 iyilik puanı.
- Tedavi: yalnız veteriner hekim; 2.500 TL (aktif veteriner kliniği varsa yarı fiyat); saatte 6; +3 puan.
- Mama ve su istasyonu: 30.000 TL kurulum (+5 puan); her oyun günü 5 kg mama kendiliğinden; en çok 30; nakit yetmezse o gün dolmaz.
- 25 iyilik puanı = +1 itibar (en çok 100). Giderler 689 "Bağış ve sosyal sorumluluk giderleri" hesabına yazılır.
