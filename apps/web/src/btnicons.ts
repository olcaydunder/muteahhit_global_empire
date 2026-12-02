/**
 * Her düğmede görsel: metni bir simgeyle başlamayan düğmelere, metnindeki anahtar sözcüğe göre simge eklenir (data-ico → CSS ::before).
 * React ağacına dokunmaz; yalnız öznitelik yazar. Metin değişirse simge de güncellenir.
 */
const RULES: [RegExp, string][] = [
  [/sandığı aç|ödül|hediye/i, '🎁'], [/satın al|satin al|\bal\b.*₺|hemen al/i, '🛒'], [/sat(ışa|ışı|)\b|pazara koy|ilan/i, '🏷'], [/teklif/i, '🤝'], [/kirala|kira/i, '📜'],
  [/başvur/i, '📝'], [/kredi|borç|öde/i, '🏦'], [/hasat/i, '🧺'], [/ek(im)?\b|dik|fidan/i, '🌱'], [/yükselt|seviye/i, '⬆️'], [/tesis kur|fabrika kur|kur\b/i, '🏗'],
  [/proje (başlat|oluştur)|inşaat|şantiye/i, '🏗'], [/ruhsat/i, '📐'], [/başlat|devam et|oyna/i, '▶️'], [/durdur|duraklat/i, '⏸'], [/iptal|vazgeç|geri çek|feshet|kapat|sil/i, '✖️'],
  [/kaydet|onayla|tamam|kabul/i, '✅'], [/reddet/i, '🚫'], [/haritada|haritaya|konuma/i, '🗺'], [/git|aç →|→/i, '➡️'], [/ara\b|bul\b|filtre/i, '🔎'], [/yenile|güncelle/i, '🔄'],
  [/işe al|eleman|ekip/i, '👷'], [/çıkar|kov/i, '🚪'], [/mesaj|gönder|yaz\b/i, '✉️'], [/arkadaş/i, '🤝'], [/şikâyet|engelle/i, '🚩'], [/araç|garaj/i, '🚗'], [/onar|tamir/i, '🔧'],
  [/besle|mama/i, '🐾'], [/tedavi/i, '🩺'], [/sınav/i, '🎓'], [/altın/i, '🪙'], [/ar-ge|araştır/i, '🔬'], [/şube|ülke/i, '🌍'], [/ihale/i, '⚖️'], [/mezat|açık artırma/i, '🔨'],
  [/hepsi|tümü/i, '📋'], [/nasıl yapılır|bilgi|ayrıntı|detay/i, 'ℹ️'], [/çıkış|oturumu kapat/i, '🚪'], [/giriş|kayıt/i, '🔑'], [/ayar/i, '⚙️'], [/tam ekran/i, '⛶'],
  [/tesis|fabrika/i, '🏭'], [/depo|stok/i, '📦'], [/dünya pazarı|pazar/i, '🛍'], [/tasarım/i, '📐'], [/satış|müşteri/i, '🏷'], [/finans|bilanço|gelir tablosu|nakit/i, '💰'], [/proje/i, '🏢'], [/arsa|parsel|arazi|tarla/i, '🗺'], [/bahçe|ağaç/i, '🌳'],
  [/görev|defter/i, '📚'], [/lig|sıralama|sezon/i, '🏆'], [/sohbet|dünya/i, '💬'], [/banka/i, '🏦'], [/panel|özet|genel/i, '📊'], [/geri|önceki/i, '⬅️'], [/sonraki|ileri/i, '➡️'], [/haftalık|aylık/i, '📅'], [/hesap|profil/i, '👤'],
  [/günlük/i, '☀️'], [/haber/i, '📰'], [/pazarlık|görüş/i, '💬'], [/fiyat|piyasa|%/i, '💹'], [/boşalt/i, '📦'], [/otomatik/i, '🤖'],
];
const STARTS_WITH_SYMBOL = /^\s*(\p{Extended_Pictographic}|[←-⇿⌀-⏿■-◿☀-➿⬀-⯿←→↑↓×✓✔＋+−–●◧⌖▥⚙⚖◍☺⇄⚒₺♛])/u;
function decorate(b: HTMLButtonElement) {
  const text = (b.textContent ?? '').trim();
  if (b.dataset.icoFor === text) return;
  b.dataset.icoFor = text;
  if (!text || text.length < 2 || STARTS_WITH_SYMBOL.test(text) || b.querySelector('img,svg') || b.closest('.leftnav,.leaflet-container,.noico') || b.classList.contains('icon') || b.classList.contains('link')) { delete b.dataset.ico; return; }
  const hit = RULES.find(([re]) => re.test(text));
  if (hit) b.dataset.ico = hit[1]; else delete b.dataset.ico;
}
export function installButtonIcons() {
  let queued = false;
  const run = () => { queued = false; document.querySelectorAll<HTMLButtonElement>('button').forEach(decorate); };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(run); } };
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, characterData: true });
  queue();
}
