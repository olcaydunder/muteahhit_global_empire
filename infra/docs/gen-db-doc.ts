/**
 * Ayrıntılı sistem ve veritabanı belgesi üretir: docs/VERITABANI_VE_SISTEM.md
 * Kaynaklar: canlı şema (information_schema / pg_catalog), migration dosyaları, alan (domain) sabitleri, app.ts rotaları, defter kayıtları.
 * Çalıştırma: DATABASE_URL=... npx tsx infra/docs/gen-db-doc.ts
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
import * as D from '../../packages/domain/src/index';
import { EXAM_BANKS } from '../../apps/api/src/examBanks';

const ROOT = join(import.meta.dirname, '..', '..');
const A: any = D;
const out: string[] = [];
const w = (s = '') => out.push(s);
const esc = (v: unknown) => String(v ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const fmtTL = (minor: number) => `${(minor / 100).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} ₺`;
const MONEY_KEYS = new Set(['cash', 'overheadDay', 'baseSalaryDay', 'basePrice', 'setupCost', 'opexDay', 'maxAmount', 'price', 'reward', 'stationCost', 'treatCost', 'baseGram']);
const cell = (k: string, v: unknown) => {
  if (v == null) return '';
  if (typeof v === 'number' && MONEY_KEYS.has(k)) return `${v} (${fmtTL(v)})`;
  if (typeof v === 'object') return '`' + esc(JSON.stringify(v)) + '`';
  return esc(v);
};
function table(rows: any[], keys?: string[]) {
  if (!rows.length) { w('_(boş)_'); return; }
  const ks = keys ?? [...new Set(rows.flatMap((r) => Object.keys(r)))];
  w('| ' + ks.join(' | ') + ' |');
  w('|' + ks.map(() => '---').join('|') + '|');
  for (const r of rows) w('| ' + ks.map((k) => cell(k, r[k])).join(' | ') + ' |');
  w();
}
function kv(obj: Record<string, unknown>) {
  w('| anahtar | değer |'); w('|---|---|');
  for (const [k, v] of Object.entries(obj)) w(`| ${k} | ${cell(k, v)} |`);
  w();
}

// ------------------------------------------------------------------ tablo açıklamaları
const TABLE_DOC: Record<string, string> = {
  worlds: 'Oyun dünyası (şu an tek dünya, WORLD_ID). Oyun zamanı başlangıcı.',
  accounts: 'Oyuncu hesabı: e-posta, kullanıcı adı, argon2id parola özeti, son görülme (sen yokken özeti için).',
  sessions: 'Oturumlar. Belirteç yalnız sha256 özetiyle saklanır; çerez HttpOnly.',
  oauth_identities: 'Google/Facebook hesap bağları (sağlayıcı + dış kimlik → hesap).',
  privacy_requests: 'KVKK veri dökümü ve hesap silme talepleri kaydı.',
  idempotency_keys: 'Aynı isteğin iki kez işlenmesini engelleyen anahtarlar.',
  companies: 'Oyuncunun şirketi: ad, kısa ad, renk, itibar, senaryo, ana ülke, kredi puanı (0–1900), iyilik puanı.',
  countries: '30 ülke (domain COUNTRIES ile eşlenir): para birimi, vergi, faiz, açılma şartı.',
  cities: 'Şehirler: 30 ülkenin semt haritalı şehirleri ve Türkiye illeri (domain CITIES: 110).',
  districts: 'Semtler / ilçeler: m² satış-arsa-inşaat değerleri, KAKS/TAKS, kat sınırı, zemin riski, talep.',
  generated_mahalle: 'Türkiye mahalle/köylerinin parsel üretim kaydı (tembel üretim, generator sürümü).',
  parcels: 'Parseller: sahip, alan, geometri, imar durumu, toprak sınıfı, sulama, bahçe/ağaç, hazine/mera durumu, fiyat.',
  parcel_offers: 'Arsa pazarlık teklifleri (oyuncu teklifi, satıcı karşı teklifi).',
  land_applications: 'İmar / ağaç söküm / kiralama başvuruları ve aşamaları.',
  land_leases: 'Hazine arazisi kiralamaları (sezonluk kira).',
  plantings: 'Tarla ekimleri (ürün, beklenen miktar, hasat zamanı).',
  land_harvests: 'Tarla ve bahçe hasat kayıtları.',
  projects: 'İnşaat projeleri: tasarım (JSON), durum (tasarım/ruhsat/inşaat/tamam), ilerleme, kalite, engel sebebi.',
  wbs_tasks: 'Projenin iş kalemleri (hafriyat, kaba, cephe, tesisat, ince, ortak alan): süre, bedel, ilerleme, hakediş.',
  units: 'Daireler: tip, net m², piyasa değeri, maliyet payı, liste fiyatı, durum (stok/satıldı/kirada).',
  sales_queues: 'Proje başına müşteri kuyruğu durumu (10 sn’de bir müşteri).',
  leads: 'Müşteriler (alıcı profili, bütçe, sabır).',
  lead_offers: 'Müşteriyle pazarlık turları.',
  employees: 'Ekip: satış danışmanı, mimar, şantiye şefi (beceri, maaş).',
  market_listings: 'Oyuncular arası arsa pazarı ilanları (yalnız parcel_id; daire/bina ilanı yoktur).',
  payables: 'Ödenmemiş borçlar (nakit yetmeyen hakediş vb.).',
  loans: 'Krediler: banka, tutar, faiz, vade, günlük anapara, gecikme, temerrüt, durum.',
  credit_events: 'Kredi puanı hareketleri (sebep, değişim, sonrası).',
  gold_holdings: 'Şirket başına gram altın ve ortalama maliyet.',
  gold_trades: 'Altın alım-satım işlemleri.',
  journal_entries: 'Muhasebe fişi başlığı. (company, source, source_id) tekil → aynı olay iki kez yazılamaz. occurred_at = oyun zamanı.',
  journal_lines: 'Fiş satırları (hesap kodu, borç, alacak). Yalnız ekleme; silme/değiştirme yok. Her fişte borç = alacak.',
  facilities: 'Sanayi/hizmet tesisleri: sektör, seviye, durum, döngü, otomasyon ayarları.',
  inventory: 'Şirket deposu: ürün (SKU) miktarı ve ortalama maliyet.',
  research: 'Ar-Ge seviyeleri (sektör başına).',
  world_sales: 'Dünya pazarındaki satış/alış hacmi (arz-talep fiyatı için).',
  branches: 'Ülke şubeleri.',
  tenders: 'Kamu ihaleleri: ülke, yer adı (metin), tür, kategori, yaklaşık maliyet, gizli gerçek maliyet, süre, durum, kazanan. Ayrı şehir kolonu yoktur.',
  tender_bids: 'İhale teklifleri (kapalı zarf, teminat).',
  friendships: 'Arkadaşlık istekleri ve bağları.',
  blocks: 'Engellenen oyuncular.',
  messages: 'Özel mesajlar ve dünya sohbeti.',
  message_reports: 'Mesaj şikâyetleri.',
  daily_logins: 'Günlük giriş ödülü kayıtları.',
  mission_claims: 'Günlük görev ödülü alımları.',
  achievements: 'Kazanılan başarımlar.',
  quest_claims: 'Görev defteri ödül alımları.',
  season_entries: 'Haftalık lig girişleri / sonuçları.',
  seasons_closed: 'Kapatılmış lig haftaları.',
  company_snapshots: 'Şirketin periyodik anlık görüntüsü (grafikler: net varlık, nakit, kâr).',
  ranking_awards: 'Haftalık sıralama ödülleri.',
  ranking_weeks_closed: 'Ödülü dağıtılmış sıralama haftaları.',
  notifications: 'Bildirimler (önem, mesaj, ilgili ekran, tekrar önleme anahtarı).',
  vehicles: 'Garajdaki araçlar: model, kondisyon, hasar, kirada mı, kasko, onarımda mı.',
  damaged_sold: 'Hasarlı araç pazarındaki teklif yuvalarının satıldı kaydı.',
  auctions: 'Mezat ilanları: tür (mal/arsa/proje/araç), başlangıç, hemen al, bitiş, en yüksek teklif, durum.',
  auction_bids: 'Mezat teklifleri (emanete alınan tutar).',
  diplomas: 'Meslek diplomaları (şirket + meslek tekil, puan).',
  exam_attempts: 'Sınav denemeleri: seçilen sorular ve karıştırılmış şık sırası (yalnız sunucuda), süre, puan.',
  stray_stations: 'Sokak hayvanı mama ve su istasyonları.',
  stray_care: 'Sokak hayvanı iyilikleri: besleme, tedavi, istasyon kurulumu, günlük istasyon dolumu.',
  schema_migrations: 'Uygulanmış migration dosyaları.',
  account_codes: 'Hesap planı: defter satırları yalnız bu kodlara yazılabilir (domain hesap planıyla açılışta eşitlenir).',
  rate_limits: 'Paylaşımlı hız sınırı sayaçları (anahtar, sayı, sıfırlanma zamanı).',
  npc_state: 'NPC şirketlerin durumu: profil, sıradaki hamle zamanı, hamle sayısı, son hamle, sistemden aldığı/verdiği toplam nakit.',
  world_events: 'Dünya haber akışı: şirketlerin herkese açık hareketleri (7 gün saklanır).',
};

async function main() {
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const q = async (s: string, p: unknown[] = []) => (await db.query(s, p)).rows;

  const migFiles = readdirSync(join(ROOT, 'apps/api/migrations')).filter((f) => f.endsWith('.sql')).sort();
  const tableToMig = new Map<string, string>();
  for (const f of migFiles) {
    const sql = readFileSync(join(ROOT, 'apps/api/migrations', f), 'utf8');
    for (const m of sql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?(\w+)/gi)) if (!tableToMig.has(m[1])) tableToMig.set(m[1], f);
  }
  const sha = readFileSync(join(ROOT, '.git/HEAD'), 'utf8').trim();

  w('# MÜTEAHHİT: GLOBAL EMPIRE — Ayrıntılı sistem ve veritabanı belgesi');
  w();
  w(`*Otomatik üretildi: ${new Date().toISOString().slice(0, 10)} · üretici: \`infra/docs/gen-db-doc.ts\` · denge sürümü: ${A.BALANCE_VERSION}*`);
  w();
  w('Bu belge canlı veritabanı şemasından, migration dosyalarından, oyun kuralı sabitlerinden ve sunucu kodundan otomatik çıkarılmıştır. Elle yazılan bölümler (amaç, akış, kurallar) kodla karşılaştırılarak yazıldı.');
  w();
  w('## İçindekiler');
  ['1. Genel bakış ve mimari', '2. Zaman, para ve güvenlik ilkeleri', '3. Arka plan işleri ve günlük hesap (accrue)', '4. Veritabanı şeması (tablo tablo)', '5. İlişki özeti (yabancı anahtarlar)', '6. Hesap planı (muhasebe)', '7. Defter kayıt kaynakları (hangi olay hangi hesaba)', '8. API uç noktaları', '9. Oyun kuralı sabitleri', '10. Katalog verileri (bankalar, araçlar, sektörler, ürünler, ülkeler…)', '11. Görev defteri özeti', '12. Meslek sınavı soru bankaları', '13. Testler', 'Ek A. Migration SQL dosyaları (tam metin)'].forEach((s) => w(`- ${s}`));
  w();

  // ------------------------------------------------------------------ 1
  w('## 1. Genel bakış ve mimari');
  w();
  w('- **Tür:** kalıcı, çok oyunculu, sunucu otoriteli inşaat ve iş imparatorluğu oyunu (yatay ekran; web, PWA, Android APK).');
  w('- **Canlı:** https://muteahhit.201-18-215-185.sslip.io · Hostinger VPS (Ubuntu 24.04), systemd servisi `muteahhit`, port 8095, Caddy ile HTTPS.');
  w('- **Depo:** github.com/olcaydunder/muteahhit_global_empire, dal `main`. Sunucu 5 dakikada bir `main`i çekip derler ve yeniden başlatır (`infra/auto-update.sh`). Günlük veritabanı yedeği `/var/backups/muteahhit`.');
  w('- **Monorepo (npm workspaces):**');
  w('  - `packages/domain` — saf TypeScript oyun kuralları ve kataloglar (veritabanı bilmez; aynı kod sunucuda ve arayüzde).');
  w('  - `apps/api` — Fastify 5 + PostgreSQL 16 (`pg`), ESM, `tsx`. Tek süreçte HTTP + 1 sn’lik iş döngüsü (`main.ts`); ayrı `worker.ts` de çalıştırılabilir.');
  w('  - `apps/web` — React 18 + Vite 5; harita Leaflet 1.9 + MapLibre (OpenFreeMap vektör döşemeleri, WebGL yoksa OSM).');
  w('  - `mobile` — Capacitor Android kabuğu; APK sunucuda `infra/build-apk.sh` ile derlenir, `/indir/Muteahhit.apk`.');
  w('  - `infra` — kurulum (`install.sh`), otomatik güncelleme, APK derleme, Türkiye coğrafya verisi üretimi (`data/build-tr-geo.py`).');
  w('- **Coğrafya verisi:** `apps/api/data/tr-geo.json` (~3,7 MB): 81 il, 973 ilçe (`ilc-<id>`), 50.405 mahalle/köy (`mh-`/`ky-`). Kaynaklar: turkiye-api (MIT; ad, nüfus), geoBoundaries TUR ADM1/ADM2 (OSM, ODbL; sınırlar), Natural Earth (göller).');
  w('- **Kaynak dosyalar (sunucu):**');
  for (const f of readdirSync(join(ROOT, 'apps/api/src')).sort()) {
    const src = readFileSync(join(ROOT, 'apps/api/src', f), 'utf8');
    const first = src.match(/\/\*\*([\s\S]*?)\*\//)?.[1].replace(/\s*\*\s?/g, ' ').trim().slice(0, 220) ?? '';
    w(`  - \`apps/api/src/${f}\` (${src.split('\n').length} satır)${first ? ' — ' + first : ''}`);
  }
  w('- **Kaynak dosyalar (kurallar):**');
  for (const f of readdirSync(join(ROOT, 'packages/domain/src')).sort()) {
    const src = readFileSync(join(ROOT, 'packages/domain/src', f), 'utf8');
    w(`  - \`packages/domain/src/${f}\` (${src.split('\n').length} satır)`);
  }
  w();

  // ------------------------------------------------------------------ 2
  w('## 2. Zaman, para ve güvenlik ilkeleri');
  w();
  w(`- **Oyun zamanı:** 1 gerçek saat = 1 oyun günü (\`TIME.realMsPerGameDay\` = ${A.TIME.realMsPerGameDay} ms). Dünya başlangıcı: ${A.TIME.worldEpochUtc}, oyun takvimi ${A.TIME.gameStartDate} tarihinden başlar. Sunucu saati tek doğrudur; istemci zamanı kabul edilmez.`);
  w('- **Para:** her tutar **kuruş (minor) cinsinden tam sayı** (`bigint`). 1 ₺ = 100. Belgedeki tablolarda para alanlarının yanına ₺ karşılığı yazıldı. Ülke para birimleri `COUNTRIES.fx` ile çevrilir; defter TRY tutar.');
  w(`- **Üst sınır:** MONEY_LIMIT = ${A.MONEY_LIMIT} kuruş.`);
  w('- **Çift taraflı defter:** her para hareketi `post()` ile fiş olarak yazılır. Denge üç katmanda korunur: (1) `post()` borç = alacak ve güvenli tam sayı denetler; (2) veritabanında COMMIT anında çalışan ertelenmiş tetik (`journal_entry_balanced`) dengesiz ya da iki satırdan az fişi reddeder; (3) bileşik yabancı anahtar satırın şirketini fişin şirketine bağlar, `account_codes` tanımsız hesabı reddeder. `(company_id, source, source_id)` tekil olduğu için aynı olay ikinci kez yazılamaz (idempotent). Fiş ve satırlar tetikle değiştirilemez/silinemez; düzeltme ters kayıtla yapılır.');
  w('- **Kilit sırası:** işlemlerde önce şirket satırı `FOR UPDATE` kilitlenir; iki şirket varsa id sırasıyla kilitlenir (kilitlenme/deadlock önlemi). Arka plan işleri `FOR UPDATE SKIP LOCKED` kullanır; birden çok worker güvenle çalışır.');
  w('- **Güvenmeme ilkesi:** istemciden gelen para, fiyat, kalite, rol, süre, puan kabul edilmez; hepsi sunucuda hesaplanır. Sınav cevap anahtarı istemciye gönderilmez.');
  w('- **Hesap güvenliği:** argon2id parola; oturum belirteci sha256 özetiyle; çerez HttpOnly + SameSite; her yazma isteğinde `x-requested-with: mge` başlığı (CSRF). Hız sınırı veritabanında paylaşımlı (`rate_limits`): kayıt IP başına saatte 10, giriş IP başına 10 dakikada 20 ve hesap başına 15, OAuth 10 dakikada 30. IP yalnız yerel vekilden (Caddy) gelen başlığa güvenilerek alınır (`trustProxy: loopback`).');
  w('- **Gizlilik:** oyun gerçek kimlik, adres, telefon veya ödeme bilgisi istemez; ancak e-posta, kullanıcı adı, oturum ve IP kayıtları kişisel veridir ve işlenir. KVKK veri dökümü ve anonimleştirerek hesap silme vardır (hukuki uygunluk ayrıca değerlendirilmelidir). Gerçek ödeme ve banka bağlantısı yok; bankalar ve araç markaları kurgusal.');
  w('- **Rastgelelik:** `rng(tohum)` herkese açık deterministik (FNV + mulberry32; harita/parsel üretimi). Gizli sonuçlar (müşteri bütçesi, pazarlık zarı, ihale gerçek maliyeti, imar/söküm/kaza/hasat şansı, altın fiyatı gürültüsü) `srng(tohum)` ile üretilir: tohum sunucu sırrıyla HMAC-SHA256 karılır (`apps/api/src/secret.ts`). Aynı olay yine aynı sonucu verir ama kodu bilen oyuncu sonucu önceden hesaplayamaz.');
  w();

  // ------------------------------------------------------------------ 3
  w('## 3. Arka plan işleri ve günlük hesap (accrue)');
  w();
  w('Her 1 saniyede bir şu sırayla çalışır (`apps/api/src/jobs.ts`; `main.ts` gömülü, `worker.ts` ayrı süreç). Her iş kendi hata yalıtımıyla çalışır; biri hata verse de diğerleri o turda çalışır. Süre ve hata sayaçları `/api/health/jobs` ucundadır (hata metni dışarı verilmez):');
  w();
  ['`processSales` — satış kuyruklarına müşteri üretir, süresi dolan görüşmeleri kapatır.', '`autoSales` — satış yetkisi verilen danışmanların müşterilerle görüşmesi.', '`closeTenders` — süresi biten ihaleleri açar, kazananı belirler, teminatları iade eder.', '`ensureTenders` — her ülkede açık ihale sayısını hedefe tamamlar (Türkiye 400, diğer ülkeler 60 → toplam 2.140).', '`closeSeasons` — haftalık lig kapanışı ve ödüller.', '`settleAll` — bütün şirketlerin bekleyen zaman işlerini kapatır (aşağıdaki accrue).', '`takeSnapshots` — grafikler için şirket anlık görüntüsü.', '`closeRankingWeeks` — 10 kategorili haftalık sıralama ödülleri.', '`closeAuctions` — süresi biten mezatları sonuçlandırır (emanet → satıcı, komisyon).'].forEach((s) => w(`1. ${s}`));
  w();
  w('**settleCompany / accrue** (şirket bazında, geçen her oyun günü için sırayla):');
  w();
  ['İnşaat iş kalemlerinin ilerlemesi; biten kalemin hakedişi (nakit yoksa borç ve şantiye durması); biten projenin tamamlanması (kalite, daire değeri, maliyet dağıtımı, kredi puanı +10).', 'Tesis döngüleri: girdi tüketimi, üretim, otomatik alım/satım, tesis gideri ve amortisman.', 'Günlük genel gider ve maaşlar; kira gelirleri.', 'Eski tip döner kredi faizi.', '`bankDay`: banka kredisi taksitleri (anapara + faiz), gecikme ve temerrüt (faiz ×1,5), temerrütteki krediden zorla tahsil, kredi puanı olayları.', '`garageDay`: araç kira geliri, %15 bakım gideri, yıpranma, kaza olasılığı (kaskoda %10 muafiyet ve onarım), kasko primi.', '`strayDay`: sokak hayvanı istasyonlarına günlük 5 kg mama (stoktan ya da perakende), iyilik puanı.', '`scoreDays` (döngü sonrası): ödenmemiş borç ve borç oranına göre günlük kredi puanı etkisi (bu cezalar puanı 900’ün altına indiremez).', 'Arazi: tarla/bahçe hasat zamanları, başvuru aşamaları, hazine kirası (`settleLand`).'].forEach((s) => w(`- ${s}`));
  w();

  // ------------------------------------------------------------------ 4
  w('## 4. Veritabanı şeması (tablo tablo)');
  w();
  const tables = (await q(`SELECT c.relname t, c.reltuples::bigint est FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' ORDER BY 1`)).map((r) => r.t as string);
  w(`Toplam **${tables.length} tablo**, ${migFiles.length} migration (${migFiles[0]} … ${migFiles[migFiles.length - 1]}). Şema PostgreSQL 16; \`gen_random_uuid()\` kullanılır.`);
  w();
  w('| tablo | oluşturan migration | amaç |'); w('|---|---|---|');
  for (const t of tables) w(`| \`${t}\` | ${tableToMig.get(t) ?? '—'} | ${esc(TABLE_DOC[t] ?? '')} |`);
  w();
  const fks: any[] = [];
  for (const t of tables) {
    const cols = await q(`SELECT a.attname col, format_type(a.atttypid, a.atttypmod) typ, a.attnotnull nn, pg_get_expr(d.adbin, d.adrelid) def
      FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
      WHERE a.attrelid=$1::regclass AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum`, [t]);
    const cons = await q(`SELECT conname, contype, pg_get_constraintdef(oid) def FROM pg_constraint WHERE conrelid=$1::regclass ORDER BY contype, conname`, [t]);
    const idx = await q(`SELECT indexname, indexdef FROM pg_indexes WHERE schemaname='public' AND tablename=$1 ORDER BY indexname`, [t]);
    const pkCols = new Set(((cons.find((c) => c.contype === 'p')?.def ?? '').match(/\(([^)]*)\)/)?.[1] ?? '').split(',').map((x: string) => x.trim()).filter(Boolean));
    w(`### \`${t}\``);
    w();
    if (TABLE_DOC[t]) w(`${TABLE_DOC[t]}`), w();
    w('| kolon | tür | boş olamaz | varsayılan |'); w('|---|---|---|---|');
    for (const c of cols) w(`| \`${c.col}\`${pkCols.has(c.col) ? ' 🔑' : ''} | ${c.typ} | ${c.nn ? 'evet' : ''} | ${esc(c.def ?? '')} |`);
    w();
    const other = cons.filter((c) => c.contype !== 'n');
    if (other.length) {
      w('Kısıtlar:'); w();
      for (const c of other) {
        const kind = ({ p: 'birincil anahtar', f: 'yabancı anahtar', u: 'tekil', c: 'kontrol', x: 'dışlama' } as any)[c.contype] ?? c.contype;
        w(`- ${kind}: \`${esc(c.def)}\``);
        if (c.contype === 'f') fks.push({ t, def: c.def });
      }
      w();
    }
    const extra = idx.filter((i) => !cons.some((c) => c.conname === i.indexname));
    if (extra.length) { w('Ek indeksler:'); w(); for (const i of extra) w(`- \`${esc(i.indexdef.replace(/ ON public\./, ' ON '))}\``); w(); }
  }

  // ------------------------------------------------------------------ 5
  w('## 5. İlişki özeti (yabancı anahtarlar)');
  w();
  w('```');
  for (const f of fks) {
    const m = f.def.match(/FOREIGN KEY \(([^)]+)\) REFERENCES (\w+)\(([^)]+)\)(.*)/);
    if (m) w(`${f.t}.${m[1]} → ${m[2]}.${m[3]}${m[4] ? '  ' + m[4].trim() : ''}`);
  }
  w('```');
  w();

  // ------------------------------------------------------------------ 6
  w('## 6. Hesap planı (muhasebe)');
  w();
  w('Tek Düzen Hesap Planı’na benzer kodlar. Varlık hesapları borç bakiyeli, kaynak/gelir hesapları alacak bakiyelidir.');
  w();
  const groupOf = (code: string) => A.ASSET_ACCOUNTS.includes(code) ? 'Varlık' : A.LIABILITY_ACCOUNTS.includes(code) ? 'Borç' : A.INCOME_ACCOUNTS.includes(code) ? 'Gelir' : A.EXPENSE_ACCOUNTS.includes(code) ? 'Gider' : code.startsWith('5') ? 'Özkaynak' : '';
  w('| kod | sabit adı | hesap adı | grup |'); w('|---|---|---|---|');
  const keyOf = Object.fromEntries(Object.entries(A.ACCOUNTS).map(([k, v]) => [v as string, k]));
  for (const [code, name] of Object.entries(A.ACCOUNT_NAMES).sort()) w(`| ${code} | ${keyOf[code] ?? ''} | ${esc(name)} | ${groupOf(code)} |`);
  w();

  // ------------------------------------------------------------------ 7
  w('## 7. Defter kayıt kaynakları (hangi olay hangi hesaba)');
  w();
  w('Kaynak koddan otomatik çıkarıldı: her `source` değeri, yazıldığı dosya ve aynı kayıtta geçen borç (B) / alacak (A) hesapları. Değişken hesaplar “(değişken)” olarak görünür. Boş ya da tek taraflı görünen satırlar, fiş satırlarını değişkenle ya da döngüyle kuran kayıtlardır; bu kayıtlar da dengelidir (testlerde her fişin borç = alacak olduğu denetlenir).');
  w();
  w('| source | dosya | hesaplar |'); w('|---|---|---|');
  const srcRows = new Map<string, { files: Set<string>; accts: Set<string> }>();
  for (const dir of ['apps/api/src']) for (const f of readdirSync(join(ROOT, dir)).filter((x) => x.endsWith('.ts'))) {
    const src = readFileSync(join(ROOT, dir, f), 'utf8');
    for (const m of src.matchAll(/source:\s*['`]([\w-]+)['`]/g)) {
      const seg = src.slice(m.index!, m.index! + 700);
      const end = seg.search(/\}\s*\]\s*\}\s*\)/);
      const body = end > 0 ? seg.slice(0, end + 5) : seg.slice(0, 400);
      const r = srcRows.get(m[1]) ?? { files: new Set(), accts: new Set() };
      r.files.add(`${f}:${src.slice(0, m.index).split('\n').length}`);
      for (const a of body.matchAll(/acct:\s*(ACCOUNTS\.(\w+)|[\w.[\]]+)\s*,\s*(debit|credit)/g)) {
        const code = a[2] ? A.ACCOUNTS[a[2]] : null;
        r.accts.add(`${a[3] === 'debit' ? 'B' : 'A'} ${code ? `${code} ${A.ACCOUNT_NAMES[code]}` : `(değişken: ${a[1]})`}`);
      }
      srcRows.set(m[1], r);
    }
  }
  for (const [s, r] of [...srcRows].sort()) w(`| \`${s}\` | ${[...r.files].join(', ')} | ${esc([...r.accts].join(' · '))} |`);
  w();

  // ------------------------------------------------------------------ 8
  w('## 8. API uç noktaları');
  w();
  w('Tüm yanıtlar JSON. Hata biçimi: `{ code, message }` ve uygun HTTP durumu (400 doğrulama, 401 giriş yok, 403 yetki/lisans/itibar, 404 bulunamadı, 409 iş kuralı, 429 hız sınırı). Yazma isteklerinde `x-requested-with: mge` başlığı zorunlu.');
  w();
  w('| yöntem | yol | giriş | çağrılan fonksiyon |'); w('|---|---|---|---|');
  const appSrc = readFileSync(join(ROOT, 'apps/api/src/app.ts'), 'utf8');
  const routeRe = /app\.(get|post|put|delete)\('([^']+)'/g;
  const pos: { m: string; p: string; i: number }[] = [];
  for (const m of appSrc.matchAll(routeRe)) pos.push({ m: m[1].toUpperCase(), p: m[2], i: m.index! });
  pos.forEach((r, k) => {
    const body = appSrc.slice(r.i, pos[k + 1]?.i ?? appSrc.length);
    const fn = body.match(/(?:await|return)\s+([A-Z]{1,3}\.\w+|\w+)\(ctx/)?.[1] ?? body.match(/([A-Z]{1,3}\.\w+)\(/)?.[1] ?? '';
    w(`| ${r.m} | \`${r.p}\` | ${/auth\(req\)/.test(body) ? 'gerekli' : 'açık'} | ${fn ? '`' + fn + '`' : ''} |`);
  });
  w();
  w(`Toplam ${pos.length} uç nokta. Kısaltmalar: G=game.ts, A4..A8=a4..a8.ts, L=land.ts, BK=bank.ts, ST=stats.ts, GR=garage.ts, MZ=mezat.ts, EX=exams.ts (app.ts içindeki içe aktarma adlarıdır).`);
  w();

  // ------------------------------------------------------------------ 9
  w('## 9. Oyun kuralı sabitleri');
  w();
  const consts: [string, string][] = [
    ['TIME', 'Zaman'], ['SALES', 'Satış kuyruğu ve pazarlık'], ['SETBACK', 'Çekme mesafeleri (m)'], ['BLOCK', 'Harita blok yerleşimi'], ['COST_SHARES', 'İnşaat maliyet payları'], ['FIXTURE_PARCEL', 'Örnek parsel'],
    ['effects', 'Ekip becerisinin etkileri (fonksiyonlar)'], ['TENDER', 'Kamu ihaleleri'], ['SOCIAL', 'Sosyal sınırlar'], ['LAND', 'Arazi ve tarım'], ['APPLICATIONS', 'Arazi başvuruları (imar / söküm / kiralama)'],
    ['CREDIT', 'Kredi puanı sınırları'], ['SCORE_RULES', 'Kredi puanı olay etkileri'], ['SCORE_TEXT', 'Kredi puanı olay metinleri'], ['GOLD', 'Altın'], ['GARAGE', 'Garaj'], ['MEZAT', 'Mezat'], ['MEZAT_TYPES', 'Mezat türleri'],
    ['NPC', 'NPC şirket sınırları'], ['NPC_WEIGHTS', 'NPC profil ağırlıkları'], ['EXAM', 'Meslek sınavı'], ['PERKS', 'Diploma avantajları (çarpan)'], ['LICENSE_FOR_SECTOR', 'İşletme → gereken diploma'], ['STRAY', 'Sokak dostları'], ['SITE_NAMES', 'Tesis yer türleri'], ['CURRENCY', 'Para birimleri'],
  ];
  const scalars: Record<string, unknown> = {};
  for (const k of ['MONEY_LIMIT', 'BALANCE_VERSION', 'CIRCULATION_RATIO', 'FACILITY_BUILD_MS', 'PERMIT_MS', 'OFFICE_FEE_PERMIT_BASE', 'CANDIDATES_PER_ROLE', 'MARKET_FEE', 'MAX_STAFF_PER_ROLE', 'SEVERANCE_DAYS', 'CYCLE_SEC_PER_MIN', 'FACILITY_DEPRECIATION_DAY', 'FACILITY_SALVAGE', 'IMPORT_MARKUP', 'MAX_FACILITY_LEVEL', 'MAX_RESEARCH_LEVEL', 'OWN_PARCEL_OPEX', 'PARTICIPATION_PRIZE', 'SEASON_EPOCH', 'SEASON_MS', 'IMAR_ITIRAZ', 'ZEYTIN_SOKUM_CHANCE', 'STAFF_ROLE_COUNT']) scalars[k] = A[k];
  w('### Tekil sabitler'); w(); kv(scalars);
  for (const [k, title] of consts) {
    const v = A[k];
    if (v == null) continue;
    w(`### ${k} — ${title}`); w();
    if (Object.values(v).every((x) => typeof x === 'function')) { w(Object.keys(v).map((x) => `\`${x}()\``).join(', ')); w(); continue; }
    if (Object.values(v).every((x) => x && typeof x === 'object' && !Array.isArray(x))) table(Object.entries(v).map(([id, o]: any) => ({ id, ...o })));
    else kv(Object.fromEntries(Object.entries(v).map(([a, b]) => [a, typeof b === 'function' ? '(fonksiyon)' : b])));
  }
  w('### SOIL — toprak sınıfları'); w(); w(A.SOIL.join(', ')); w();
  w('### LOGIN_REWARDS — 7 günlük giriş ödülü (kuruş)'); w(); w(A.LOGIN_REWARDS.map((x: number) => fmtTL(x)).join(' · ')); w();

  // ------------------------------------------------------------------ 10
  w('## 10. Katalog verileri');
  w();
  const cats: [string, string, string[]?][] = [
    ['SCENARIOS', 'Başlangıç senaryoları'], ['CONTRACTORS', 'Taşeronlar'], ['CONCRETE', 'Beton sınıfları'], ['FINISHES', 'Bitiş kaliteleri'], ['LAYOUTS', 'Daire tipleri'], ['CUSTOMER_PROFILES', 'Müşteri profilleri'],
    ['STAFF_ROLES', 'Ekip rolleri'], ['NPC_COMPANIES', 'NPC şirketler (40)'], ['BANKS', '10 kurgusal banka'], ['VEHICLES', '20 kurgusal araç'], ['ORCHARDS', 'Bahçe türleri (14)'], ['FIELD_CROPS', 'Tarla ürünleri (12)'], ['DIVISIONS', 'Lig kümeleri'],
    ['MISSION_POOL', 'Günlük görev havuzu'], ['ACHIEVEMENTS', 'Başarımlar (20)'], ['COUNTRIES', 'Ülkeler (30)', ['code', 'name', 'flag', 'region', 'currency', 'fx', 'priceIndex', 'buildIndex', 'taxRate', 'loanRateAnnual', 'tier', 'openRequirement', 'city']],
    ['CITIES', 'Şehirler (110)'], ['PROVINCES', 'Türkiye illeri (domain PROVINCES)'], ['SECTORS', 'Sektörler (192)'], ['SKUS', 'Ürünler / hizmetler (206)'], ['DISTRICTS', 'Semtler / ilçe şablonları (332)'],
  ];
  for (const [k, title, keys] of cats) {
    const v = A[k];
    if (!v) continue;
    w(`### ${k} — ${title}`); w();
    if (k === 'SECTORS') w(`Lisans gereken sektörler: ${Object.entries(A.LICENSE_FOR_SECTOR).map(([s, e]) => `${s} → ${e}`).join(', ')}.`), w();
    table(v.map((r: any) => (typeof r === 'object' ? r : { değer: r })), keys);
  }
  w('### STRAY_CASES — sokak tedavi vakaları'); w(); w(A.STRAY_CASES.map((s: string) => `- ${s}`).join('\n')); w();

  // ------------------------------------------------------------------ 11
  w('## 11. Görev defteri özeti');
  w();
  const Q: any[] = A.QUESTS;
  w(`Toplam **${Q.length} görev**, ${A.QUEST_CHAPTERS.length} bölüm. Toplam ödül ${fmtTL(Q.reduce((s, x) => s + x.reward, 0))}. Bir görev \`after\` ile önceki göreve bağlıysa sırayla açılır. İlerleme sunucuda \`metric\` değerinden hesaplanır (apps/api/src/quests.ts).`);
  w();
  const byCh = new Map<string, any[]>();
  for (const x of Q) byCh.set(x.chapter, [...(byCh.get(x.chapter) ?? []), x]);
  w('| bölüm | görev | toplam ödül |'); w('|---|---|---|');
  for (const [ch, xs] of byCh) w(`| ${esc(ch)} | ${xs.length} | ${fmtTL(xs.reduce((s, x) => s + x.reward, 0))} |`);
  w();
  const metrics = new Map<string, number>();
  for (const x of Q) { const m = x.metric.split(':')[0]; metrics.set(m, (metrics.get(m) ?? 0) + 1); }
  w('Kullanılan ölçütler (metric, iki noktadan önceki kök → görev sayısı): ' + [...metrics].sort((a, b) => b[1] - a[1]).map(([m, n]) => `\`${m}\` ${n}`).join(', '));
  w();
  for (const ch of ['Eğitim', 'Arazi ve tarım', 'Meslekler ve sokak dostları']) {
    w(`### Bölüm: ${ch} (tam liste)`); w();
    table((byCh.get(ch) ?? []).map((x) => ({ id: x.id, başlık: x.title, ölçüt: x.metric, hedef: x.target, ödül: fmtTL(x.reward), önce: x.after ?? '', ekran: x.go ?? '', ders: x.lesson })));
  }

  // ------------------------------------------------------------------ 12
  w('## 12. Meslek sınavı soru bankaları');
  w();
  w(`Soru bankaları yalnız sunucudadır (\`apps/api/src/examBanks.ts\`); istemci paketine girmediği derlemede denetlenir (\`infra/check-bundle.mjs\`). Kural: bankadan rastgele ${A.EXAM.questions} soru, şık sırası karışık, geçme ${A.EXAM.pass}/${A.EXAM.questions}, süre ${A.EXAM.minutes} dk, kalınca ${A.EXAM.retryMin} dk bekleme. Aşağıda **doğru cevap ✅ ile** gösterildi (oyunda istemciye gönderilmez).`);
  w();
  for (const e of A.EXAMS) {
    const bank = EXAM_BANKS[e.id];
    w(`### ${e.emoji} ${e.name} → ${e.title} (${bank.length} soru)`); w();
    w(`Açtığı işletmeler: ${e.unlocks.join(', ') || '—'} · Avantaj: ${e.perk}`); w();
    bank.forEach((r: string[], i: number) => w(`${i + 1}. ${r[0]}  \n   ✅ ${r[1]} · ✗ ${r[2]} · ✗ ${r[3]} · ✗ ${r[4]}`));
    w();
  }

  // ------------------------------------------------------------------ 13
  w('## 13. Testler');
  w();
  const tsrc = readFileSync(join(ROOT, 'apps/api/test/api.test.ts'), 'utf8');
  const tests = [...tsrc.matchAll(/\bit\('([^']+)'/g)].map((m) => m[1]);
  const dtests = readdirSync(join(ROOT, 'packages/domain')).includes('test') ? readdirSync(join(ROOT, 'packages/domain/test')) : [];
  w(`vitest + gerçek PostgreSQL 16 (\`muteahhit_test\` veritabanı), sahte saat. Entegrasyon testleri (${tests.length}):`);
  w();
  for (const t of tests) w(`- ${esc(t)}`);
  if (dtests.length) w(), w(`Alan kuralı test dosyaları: ${dtests.join(', ')}`);
  w();
  w(`Son çalıştırma: ${process.env.TEST_SUMMARY ?? '(bilgi verilmedi)'}. Her senaryodan sonra tüm fişlerin borç = alacak olduğu denetlenir.`);
  w();

  // ------------------------------------------------------------------ Ek A
  w('## Ek A. Migration SQL dosyaları (tam metin)');
  w();
  for (const f of migFiles) { w(`### ${f}`); w(); w('```sql'); w(readFileSync(join(ROOT, 'apps/api/migrations', f), 'utf8').trimEnd()); w('```'); w(); }

  await db.end();
  mkdirSync(join(ROOT, 'docs/sistem-belgesi'), { recursive: true });
  const file = join(ROOT, 'docs/VERITABANI_VE_SISTEM.md');
  const text = out.join('\n') + '\n';
  writeFileSync(file, text);
  // Büyük belgeyi yapay zekâ araçlarına yüklemek için bölümlere de ayır (bazı araçlar uzun dosyayı keser)
  const parts = text.split(/\n(?=## (?:\d+\.|Ek A\.))/);
  const names = ['1-genel-mimari-zaman-guvenlik', '2-veritabani-semasi', '3-muhasebe-api-kurallar', '4-kataloglar', '5-gorevler-sinavlar-testler-sql'];
  const partOf = (p: string, i: number) => i === 0 || /^## (1|2|3)\./.test(p) ? 0 : /^## (4|5)\./.test(p) ? 1 : /^## (6|7|8|9)\./.test(p) ? 2 : /^## 10\./.test(p) ? 3 : 4;
  const groups: string[][] = names.map(() => []);
  parts.forEach((p, i) => groups[partOf(p, i)].push(p));
  groups.forEach((g, i) => writeFileSync(join(ROOT, `docs/sistem-belgesi/${names[i]}.md`), `# MÜTEAHHİT: GLOBAL EMPIRE — Sistem belgesi, bölüm ${i + 1}/${names.length}\n\n` + g.join('\n') + '\n'));
  console.log(file, out.join('\n').length, 'karakter', sha);
}
main().catch((e) => { console.error(e); process.exit(1); });
