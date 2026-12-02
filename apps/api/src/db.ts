import { createHash } from 'node:crypto';
import pg from 'pg';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACCOUNT_NAMES, ASSET_ACCOUNTS, CITIES, COUNTRIES, BALANCE_VERSION, EXPENSE_ACCOUNTS, INCOME_ACCOUNTS, LIABILITY_ACCOUNTS, districtAnchor, generateParcels, legacyDistrictGeoms } from '@mge/domain';
import { allDistrictDefs } from './trgeo';

// BIGINT'i JS number olarak oku (değerler güvenli tam sayı aralığında tutulur ve doğrulanır)
pg.types.setTypeParser(20, (v) => {
  const n = Number(v);
  if (!Number.isSafeInteger(n)) throw new Error('BIGINT güvenli aralık dışında');
  return n;
});
pg.types.setTypeParser(1700, (v) => Number(v)); // numeric (alan, oran) — para değil

export type Db = pg.Pool;
export type Tx = pg.PoolClient;

/** Geliştirme varsayılanı yalnız üretim dışında; üretimde DATABASE_URL yoksa açılış durur. */
function devDsn() {
  if (process.env.NODE_ENV === 'production') throw new Error('DATABASE_URL tanımlı değil (üretimde varsayılan bağlantı kullanılmaz)');
  return 'postgresql://muteahhit:gelistirme@localhost:5432/muteahhit';
}
export function createPool(url = process.env.DATABASE_URL ?? devDsn()) {
  return new pg.Pool({ connectionString: url, max: 15 });
}

export async function withTx<T>(db: Db, fn: (c: Tx) => Promise<T>, retries = 3): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const c = await db.connect();
    try {
      await c.query('BEGIN');
      const r = await fn(c);
      await c.query('COMMIT');
      return r;
    } catch (e: any) {
      await c.query('ROLLBACK').catch(() => {});
      // deadlock / serialization: sınırlı ve deterministik tekrar
      if ((e?.code === '40P01' || e?.code === '40001') && attempt < retries) continue;
      throw e;
    } finally {
      c.release();
    }
  }
}

const here = dirname(fileURLToPath(import.meta.url));
/** Migration'lar tek kilit altında (çoklu açılışta yarış yok); uygulanan dosyanın sağlaması saklanır, değişirse uyarılır. */
const MIGRATION_LOCK = 72_6115_2026;
export async function migrate(db: Db) {
  const lock = await db.connect();
  try {
    await lock.query('SELECT pg_advisory_lock($1)', [MIGRATION_LOCK]);
    await lock.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    await lock.query('ALTER TABLE schema_migrations ADD COLUMN IF NOT EXISTS checksum text');
    const dir = join(here, '..', 'migrations');
    const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
    const done = new Map((await lock.query('SELECT name, checksum FROM schema_migrations')).rows.map((r) => [r.name, r.checksum as string | null]));
    for (const f of files) {
      const sql = readFileSync(join(dir, f), 'utf8');
      const sum = createHash('sha256').update(sql).digest('hex');
      if (done.has(f)) {
        const old = done.get(f);
        if (old == null) await lock.query('UPDATE schema_migrations SET checksum=$2 WHERE name=$1', [f, sum]);
        else if (old !== sum) console.warn(`UYARI: uygulanmış migration değişmiş: ${f} (uygulanmış dosyalar değiştirilmemeli; yeni numaralı dosya ekleyin)`);
        continue;
      }
      await withTx(db, async (c) => {
        await c.query(sql);
        await c.query('INSERT INTO schema_migrations(name, checksum) VALUES ($1,$2)', [f, sum]);
      });
    }
  } finally {
    await lock.query('SELECT pg_advisory_unlock($1)', [MIGRATION_LOCK]).catch(() => {});
    lock.release();
  }
}

export const WORLD_ID = 'ana-dunya';

/** Katalog verisini idempotent olarak yükler; mevcut sahiplik ve fiyat geçmişine dokunmaz. */
export async function seed(db: Db) {
  await withTx(db, async (c) => {
    await c.query(`INSERT INTO worlds(id,name,balance_version) VALUES ($1,'Ana Dünya',$2) ON CONFLICT (id) DO NOTHING`, [WORLD_ID, BALANCE_VERSION]);
    // Hesap planı: defter satırları yalnız bu kodlara yazılabilir (journal_lines_account_fk)
    for (const [code, name] of Object.entries(ACCOUNT_NAMES)) {
      const grp = ASSET_ACCOUNTS.includes(code) ? 'varlik' : LIABILITY_ACCOUNTS.includes(code) ? 'borc' : INCOME_ACCOUNTS.includes(code) ? 'gelir' : EXPENSE_ACCOUNTS.includes(code) ? 'gider' : 'ozkaynak';
      await c.query('INSERT INTO account_codes(code,name,grp) VALUES ($1,$2,$3) ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, grp=EXCLUDED.grp', [code, name, grp]);
    }
    for (const k of COUNTRIES)
      await c.query(`INSERT INTO countries(code,name,currency,tax_rate,loan_rate_annual) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name,tax_rate=EXCLUDED.tax_rate,loan_rate_annual=EXCLUDED.loan_rate_annual`, [k.code, k.name, k.currency, k.taxRate, k.loanRateAnnual]);
    for (const ci of CITIES)
      await c.query(`INSERT INTO cities(id,country_code,name,currency) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO NOTHING`, [ci.id, ci.countryCode, ci.name, ci.currency]);
    for (const d of allDistrictDefs())
      await c.query(
        `INSERT INTO districts(id,city_id,name,type,sale_m2,land_m2,build_m2,kaks,taks,max_floors,ground_risk,demand,zoning,blurb)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         ON CONFLICT (id) DO UPDATE SET sale_m2=EXCLUDED.sale_m2,land_m2=EXCLUDED.land_m2,build_m2=EXCLUDED.build_m2,demand=EXCLUDED.demand,blurb=EXCLUDED.blurb`,
        [d.id, d.cityId, d.name, d.type, d.saleM2, d.landM2, d.buildM2, d.kaks, d.taks, d.maxFloors, d.groundRisk, d.demand, d.zoning, d.blurb],
      );
    for (const ci of CITIES)
      for (const p of generateParcels(ci.id))
        await c.query(
          `INSERT INTO parcels(id,world_id,city_id,district_id,no,x,y,w,d,area_m2,frontage_m,depth_m,corner,slope,view_factor,zoning,kaks,taks,max_floors,ground_risk,asking_price,reserve_price,transit,status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
           ON CONFLICT (id) DO NOTHING`,
          [p.id, WORLD_ID, p.cityId, p.districtId, p.no, p.x, p.y, p.w, p.d, p.areaM2, p.frontageM, p.depthM, p.corner, p.slope, p.view, p.zoning, p.kaks, p.taks, p.maxFloors, p.groundRisk, p.askingPrice, p.reservePrice, p.transit, p.zoning === 'park' ? 'restricted' : 'listed'],
        );
    // Arazi kuralları: parklar devletindir (kiralanır); sahipsiz her özel parsel satılıktır ("sahibi satmıyor" durumu kaldırıldı)
    await c.query(`UPDATE parcels SET owner_type='hazine' WHERE zoning='park' AND owner_company_id IS NULL AND owner_type<>'hazine'`);
    await c.query(`UPDATE parcels SET status='listed' WHERE status='restricted' AND owner_type='ozel' AND owner_company_id IS NULL AND project_id IS NULL`);
    // Eski (hazır) semt parselleri: kare yerine gerçekçi düzensiz şekil (alan ve sahiplik korunur)
    const legacy = (await c.query(`SELECT id, district_id, area_m2 FROM parcels WHERE mahalle_id IS NULL AND geom IS NULL ORDER BY id`)).rows;
    const byD = new Map<string, { id: string; area: number }[]>();
    for (const r of legacy) byD.set(r.district_id, [...(byD.get(r.district_id) ?? []), { id: r.id, area: Number(r.area_m2) }]);
    const ids: string[] = [], geoms: string[] = [];
    for (const [did, list] of byD) {
      const a = districtAnchor(did);
      if (!a) continue;
      const g = legacyDistrictGeoms(a, did, list);
      for (const p of list) if (g[p.id]) { ids.push(p.id); geoms.push(JSON.stringify(g[p.id].geom)); }
    }
    if (ids.length) await c.query(`UPDATE parcels p SET geom = v.g::jsonb FROM unnest($1::text[], $2::text[]) AS v(id, g) WHERE p.id = v.id`, [ids, geoms]);
  });
}

if (process.argv[1] && /db\.ts$/.test(process.argv[1])) {
  const db = createPool();
  migrate(db).then(() => seed(db)).then(() => { console.log('Migrasyon ve katalog yüklemesi tamam'); return db.end(); });
}
