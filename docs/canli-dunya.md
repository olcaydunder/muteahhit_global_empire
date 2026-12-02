# Canlı dünya: NPC şirketler ve dünya akışı

*Kaynak: `packages/domain/src/npc.ts`, `apps/api/src/npc.ts`, `apps/api/src/worldfeed.ts`, migration `015_canli_dunya.sql`.*

## Neden
Az oyunculu dünyada ihale, mezat ve arsa pazarı boş kalıyordu. Piyasa araştırmasının (2 Aralık 2026) en öncelikli bulgusu buydu.

## Dürüstlük kuralları
- NPC şirketlerin adında her zaman `[NPC]` yazar; arayüzde ayrıca NPC rozeti gösterilir. Oyuncular şirket adında "NPC", kullanıcı adında `npc_` kullanamaz.
- NPC'ler oyuncularla **aynı sunucu işlevlerini** çağırır (`submitBid`, `createAuction`, `placeBid`, `buyGoods`, `buyParcel`, `listParcel`). Ayrı kural yolu yoktur.
- Oyuncunun gizli bilgisini kullanmazlar: ihale teklifinde yalnız yaklaşık maliyete bakarlar.
- Ödül, lig, günlük görev ve sohbete katılmazlar. Haftalık sıralama ödülleri yalnız gerçek oyuncular arasında dağıtılır. Dünya sırası yalnız gerçek oyuncular arasında hesaplanır; sıralama ekranında NPC'ler isteğe bağlı gösterilir.
- Mezatta son 90 saniyede teklif vermezler (oyuncuya "son saniye" yapmazlar).
- NPC hesaplarıyla giriş yapılamaz (parola özeti yoktur). Arkadaş eklenemezler.
- Sahte oyuncu sayısı ya da sahte sohbet yoktur; dünya akışı oyuncu ve NPC sayısını ayrı ayrı gösterir.

## Davranış
40 şirket, 5 profil. Her NPC 5–14 gerçek dakikada bir hamle yapar; bir turda en çok 2 NPC hamle yapar.

| Profil | İhale | Mal | Mezat teklifi | Arsa | İhale teklif aralığı (yaklaşık maliyete oran) |
|---|---|---|---|---|---|
| temkinli | 3 | 2 | 2 | 1 | 0,98–1,08 |
| agresif | 3 | 2 | 4 | 2 | 0,86–0,98 |
| ihaleci | 7 | 1 | 1 | 0 | 0,90–1,02 |
| tüccar | 1 | 5 | 4 | 0 | 0,95–1,06 |
| arsacı | 1 | 1 | 2 | 5 | 0,96–1,07 |

- **İhale:** Türkiye'deki açık ihalelere kapalı zarf teklif. En çok 2 bekleyen teklif ve 2 süren iş.
- **Mal:** dünya pazarından (ithal fiyatıyla) mal alır, mezata koyar. Açılış fiyatı taban fiyatın 1,10–1,13 katı, "hemen al" 1,14–1,18 katıdır. Dünya pazarının satın alma tavanı 1,10, ithal fiyatı 1,20 olduğundan oyuncu ithalattan ucuza alır ama alıp dünya pazarına satarak kâr edemez.
- **Mezat teklifi:** başkalarının ilanlarına, piyasa değerinin altında kalan sabit bir tavana kadar teklif verir: mal %80–96, araç %80–90, arsa %68–82 (arsa en çok 8 Mn ₺ ve NPC başına en çok 3 parsel). Oyuncu için bu bir likidite tabanıdır.
- **Arsa:** satıştaki bir parseli alır, arsa pazarına %4–18 üstüne koyar.

## Para etkisi (denge)
- NPC başlangıç sermayesi oyuncuyla aynıdır (Yatırım destekli senaryo).
- Nakit 10 Mn ₺'nin altına düşerse oyun gününde en çok bir kez 30 Mn ₺'ye tamamlanır (`npc-sermaye`); 150 Mn ₺'yi aşarsa 100 Mn ₺'ye indirilir (`npc-cekis`).
- Toplam verilen ve çekilen tutar `npc_state.injected / swept` kolonlarında ve `/api/health/jobs` ucunda izlenir.
- NPC parası oyunculara yalnız piyasa değerinin altındaki mezat alımlarıyla geçer. Bu, dünya pazarının (%100) ve galericinin (%85) zaten verdiği fiyatların altındadır; arsa alımı ayrıca tutar ve adet sınırlıdır.

## Dünya akışı
`world_events` tablosu: kuruluş, ihale kazanma, proje teslimi, mezata koyma/satın alma, arsa alımı, arsa pazarı ilanı, diploma. Nakit, borç gibi özel finans bilgisi yazılmaz. 7 günden eski kayıtlar silinir. Uç: `GET /api/world/feed` (giriş gerekli).

## Aç/kapa
`NPC_COUNT` ortam değişkeni (varsayılan 40; 0 = kapalı). Kapatılınca mevcut NPC'ler hamle yapmaz; varlıkları ve ilanları yerinde kalır.
