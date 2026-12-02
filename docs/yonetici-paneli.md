# Yönetici paneli

Adres: `<sunucu>/yonetim` (oyunun içinde, yöneticiye görünen "Yönetim" menüsünden de açılır). Android: `/indir/MuteahhitYonetim.apk` (aynı sunucunun `/yonetim` adresini açan ayrı uygulama; dikey ve yatay çalışır).

## Güvenlik
- **Kim yönetici:** sunucuda tanımlı hesaplar. İlk yönetici, giriş yaptıktan sonra `/yonetim` ekranında **tek kullanımlık etkinleştirme kodunu** girerek tanımlanır. Kodun kendisi depoda yoktur (yalnız SHA-256 özeti vardır); bir yönetici tanımlandıktan sonra kod geçersizdir. Ek yönetici yalnız sunucu ayarıyla (`ADMIN_USERS`) eklenir.
- **Yönetici kilidi:** görüntüleme serbesttir; değiştiren her işlem için hesabın parolası yeniden girilir ve o oturum 30 dakika açılır.
- **İşlem kaydı:** her işlem `admin_actions` tablosuna yazılır; veritabanı bu kayıtların değiştirilmesini ve silinmesini engeller.
- **Para:** bakiyeler elle değiştirilmez. Hediye deftere "Nakit / Ödül geliri", kesinti "Gider / Nakit" kaydı olarak işlenir; defter her zaman dengededir.
- Parolalar hiçbir yerde gösterilmez. Parola sıfırlamada üretilen geçici parola yalnız o yanıtta görünür ve kayda yazılmaz.

## Neler yapılır
| Sekme | İçerik |
|---|---|
| Özet | Oyuncu sayısı, çevrim içi, toplam nakit ve net varlık, parsel/proje/tesis/ihale/haber sayıları, veritabanı boyutu, en değerli 10 şirket |
| Oyuncular | Arama ve sıralama; oyuncu ayrıntısı (şirket, nakit, borç, varlıklar, son 25 defter kaydı). İşlemler: hediye, kesinti, parsel hediye etme, itibar ve kredi puanı, bildirim, engelle / engeli kaldır, parola sıfırla |
| Hediye ve duyuru | Tüm gerçek oyunculara aynı tutarda hediye; herkese duyuru |
| Haberler | Elle haber yayınlama (tür, yer, etkiler, süre) ve yürürlükteki haberi bitirme |
| Parseller | Parsel bulma ve sahipsiz parselin fiyatını değiştirme |
| İşlem kaydı | Yapılan tüm yönetici işlemleri |
| Sunucu | Arka plan işleri, hata sayıları, süreler |

Sahipli ya da projeli parseller, defter kayıtları ve oyuncuların parolaları yönetimden değiştirilemez (veri bütünlüğü).
