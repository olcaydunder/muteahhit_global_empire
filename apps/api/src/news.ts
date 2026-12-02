/**
 * Ülke haberleri: 8 dakikalık dilimlerde yeni haber üretir (gizli anahtarlı zar; önceden bilinemez), afetlerde bölgedeki
 * tesis ve şantiyelere onarım gideri yazar, etkilenen şirketlere bildirim gönderir. Etkiler newsfx.ts üzerinden fiyatlara yansır.
 */
import { ACCOUNTS, COUNTRIES, COUNTRY, NEWS, NEWS_CAT, NEWS_DEF, NEWS_DEFS, rollNews, srng, type NewsDef } from '@mge/domain';
import { WORLD_ID, withTx, type Tx } from './db';
import type { Ctx } from './game';
import { cashOf, post } from './ledger';
import { activeNews, fxFor, newsMatches, refreshNews, type ActiveNews } from './newsfx';

export const newsStats = { created: 0, lastSlot: 0, lastAt: null as string | null };
let lastChecked = 0, lastRefresh = 0;

async function place(c: Tx, d: NewsDef, r: () => number) {
  if (d.scope === 'country') {
    const core = COUNTRIES.filter((k) => k.core);
    const k = r() < 0.7 ? COUNTRY.TR : core[Math.floor(r() * core.length)];
    return { scope_id: k.code, city_id: null as string | null, country_code: k.code, place: k.name };
  }
  // oyuncuların varlığı olan şehirler öne alınır: haber çoğu zaman birilerini gerçekten etkilesin
  let cityId: string | null = null;
  if (r() < NEWS.playerCityShare) {
    const mine = (await c.query(`SELECT DISTINCT p.city_id FROM parcels p JOIN companies co ON co.id=p.owner_company_id WHERE co.world_id=$1 AND NOT co.is_npc ORDER BY 1 LIMIT 300`, [WORLD_ID])).rows;
    if (mine.length) cityId = mine[Math.floor(r() * mine.length)].city_id;
  }
  if (!cityId) {
    const all = (await c.query(`SELECT ci.id FROM cities ci JOIN countries k ON k.code=ci.country_code WHERE ci.id NOT LIKE 'wc-%' ORDER BY ci.id`)).rows;
    cityId = all[Math.floor(r() * all.length)].id;
  }
  const city = (await c.query('SELECT id, name, country_code FROM cities WHERE id=$1', [cityId])).rows[0];
  if (d.scope === 'city') return { scope_id: city.id, city_id: city.id, country_code: city.country_code, place: city.name };
  const ds = (await c.query(`SELECT id, name FROM districts WHERE city_id=$1 ORDER BY id`, [cityId])).rows;
  if (!ds.length) return { scope_id: city.id, city_id: city.id, country_code: city.country_code, place: city.name, scope: 'city' as const };
  const dist = ds[Math.floor(r() * ds.length)];
  return { scope_id: dist.id, city_id: city.id, country_code: city.country_code, place: `${city.name} · ${dist.name}` };
}

/** Afet hasarı: kapsamdaki tesis (defter değeri) ve şantiyelere (bütçenin yarısı) hasar yüzdesi kadar onarım gideri. Nakdi aşmaz. */
async function applyDamage(c: Tx, ev: { id: number; scope: string; scope_id: string; title: string; damage: number }, now: number) {
  const col = ev.scope === 'district' ? 'p.district_id' : 'p.city_id';
  const rows = (await c.query(
    `SELECT f.company_id, f.book_value::bigint AS base FROM facilities f JOIN parcels p ON p.id=f.parcel_id WHERE f.status <> 'closed' AND ${col}=$1
     UNION ALL SELECT pr.company_id, (COALESCE(pr.budget,0)/2)::bigint FROM projects pr JOIN parcels p ON p.id=pr.parcel_id WHERE pr.status='construction' AND ${col}=$1`, [ev.scope_id])).rows;
  const by = new Map<string, { n: number; cost: number }>();
  for (const r of rows) { const b = by.get(r.company_id) ?? { n: 0, cost: 0 }; b.n++; b.cost += Math.round((Number(r.base) * ev.damage) / 100); by.set(r.company_id, b); }
  let assets = 0, total = 0;
  for (const coId of [...by.keys()].sort()) {
    const b = by.get(coId)!;
    await c.query('SELECT id FROM companies WHERE id=$1 FOR UPDATE', [coId]);
    const pay = Math.min(b.cost, Math.max(0, await cashOf(c, coId)));
    if (pay > 0) await post(c, coId, now, { source: 'disaster', sourceId: String(ev.id), description: `Afet hasarı onarımı: ${ev.title}`, lines: [{ acct: ACCOUNTS.OPEX, debit: pay }, { acct: ACCOUNTS.CASH, credit: pay }] });
    await c.query('INSERT INTO notifications(company_id,severity,message,ref,dedupe_key) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (company_id,dedupe_key) DO NOTHING',
      [coId, 'kritik', `${ev.title}: ${b.n} varlığın hasar gördü${pay > 0 ? `; ${(pay / 100).toLocaleString('tr-TR')} ₺ onarım gideri yazıldı` : ''}.`, 'news', `haber-hasar-${ev.id}`]);
    assets += b.n; total += pay;
  }
  if (assets) await c.query('UPDATE news_events SET damaged_assets=$2, damage_total=$3 WHERE id=$1', [ev.id, assets, total]);
}

/** Bir haberi (dilime bağlı, yarış güvenli) üretir. `forced` verilirse o tanım ve yer kullanılır (sınama ve başlangıç). */
export async function createNews(ctx: Ctx, slot: number, forced?: { defId: string; scope_id?: string; city_id?: string | null; country_code?: string; place?: string; roll?: Partial<ReturnType<typeof rollNews>> }) {
  const now = ctx.now();
  const r = srng(`haber:${slot}`);
  const created = await withTx(ctx.db, async (c) => {
    if ((await c.query('SELECT 1 FROM news_events WHERE world_id=$1 AND slot=$2', [WORLD_ID, slot])).rowCount) return null;
    let d: NewsDef;
    if (forced) d = NEWS_DEF[forced.defId];
    else {
      const total = NEWS_DEFS.reduce((a, x) => a + x.weight, 0);
      let t = r() * total; d = NEWS_DEFS[0];
      for (const x of NEWS_DEFS) { t -= x.weight; if (t <= 0) { d = x; break; } }
    }
    const pl = forced?.scope_id ? { scope_id: forced.scope_id, city_id: forced.city_id ?? null, country_code: forced.country_code ?? 'TR', place: forced.place ?? forced.scope_id } : await place(c, d, r);
    const scope = (pl as any).scope ?? d.scope;
    if ((await c.query('SELECT 1 FROM news_events WHERE world_id=$1 AND def_id=$2 AND scope_id=$3 AND ends_at > $4', [WORLD_ID, d.id, pl.scope_id, new Date(now)])).rowCount) return null; // aynı yerde aynı haber sürüyor
    const v = { ...rollNews(d, r), ...(forced?.roll ?? {}) };
    const title = d.title.replace('{yer}', pl.place);
    const ins = await c.query(
      `INSERT INTO news_events(world_id,slot,def_id,cat,scope,scope_id,city_id,country_code,place,title,land,sale,demand,build,rate,damage,starts_at,ends_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) ON CONFLICT (world_id, slot) DO NOTHING RETURNING id`,
      [WORLD_ID, slot, d.id, d.cat, scope, pl.scope_id, pl.city_id, pl.country_code, pl.place, title, v.land, v.sale, v.demand, v.build, v.rate, v.damage, new Date(now), new Date(now + v.minutes * 60_000 * ctx.timeFactor)]);
    if (!ins.rowCount) return null;
    const id = Number(ins.rows[0].id);
    if (v.damage > 0 && scope !== 'country') await applyDamage(c, { id, scope, scope_id: pl.scope_id, title, damage: v.damage }, now);
    // bölgede arsası, tesisi ya da şantiyesi olan şirketlere bildirim (ülke çapındaki haberler Haberler ekranında ve panelde görünür)
    if (scope !== 'country') {
      const col = scope === 'district' ? 'p.district_id' : 'p.city_id';
      await c.query(
        `INSERT INTO notifications(company_id,severity,message,ref,dedupe_key)
         SELECT DISTINCT p.owner_company_id, $2, $3, 'news', $4 FROM parcels p WHERE ${col}=$1 AND p.owner_company_id IS NOT NULL
         ON CONFLICT (company_id,dedupe_key) DO NOTHING`, [pl.scope_id, d.cat === 'afet' ? 'dikkat' : 'firsat', `📰 ${title} — bölgede varlığın var. ${d.tip}`, `haber-${id}`]);
    }
    return id;
  });
  if (created) { newsStats.created++; newsStats.lastAt = new Date().toISOString(); await refreshNews(ctx.db, now); }
  return created;
}

/** Arka plan turu: yeni dilim geldiyse haber üretir; etki belleğini 10 sn'de bir tazeler. */
export async function newsTick(ctx: Ctx) {
  if (!ctx.newsOn) return;
  const now = ctx.now(), cur = Math.floor(now / NEWS.slotMs);
  if (Date.now() - lastRefresh > 10_000) { lastRefresh = Date.now(); await refreshNews(ctx.db, now); }
  if (cur <= lastChecked) return;
  if (!lastChecked) {
    const n = Number((await ctx.db.query('SELECT count(*) FROM news_events WHERE world_id=$1', [WORLD_ID])).rows[0].count);
    if (!n) for (let k = 1; k <= NEWS.startCount; k++) await createNews(ctx, -k); // ilk açılış: ekran boş kalmasın
    await ctx.db.query('DELETE FROM news_events WHERE ends_at < $1', [new Date(now - NEWS.keepDays * 86_400_000)]);
  }
  for (let s = Math.max(lastChecked + 1, cur - 1); s <= cur; s++) {
    if (srng(`haber-var:${s}`)() < NEWS.chance && activeNews().length < NEWS.maxActive) await createNews(ctx, s);
  }
  lastChecked = cur; newsStats.lastSlot = cur;
}

const view = (e: ActiveNews | any, mine?: Set<string>, myCities?: Set<string>, myCountries?: Set<string>) => {
  const d = NEWS_DEF[e.def_id];
  return {
    id: Number(e.id), defId: e.def_id, cat: e.cat, catName: NEWS_CAT[e.cat as keyof typeof NEWS_CAT]?.name ?? e.cat, color: NEWS_CAT[e.cat as keyof typeof NEWS_CAT]?.color ?? '#888', icon: d?.icon ?? '📰',
    scope: e.scope, scopeId: e.scope_id, cityId: e.city_id, country: e.country_code, place: e.place, title: e.title, body: d?.body ?? '', tip: d?.tip ?? '',
    land: Number(e.land), sale: Number(e.sale), demand: Number(e.demand), build: Number(e.build), rate: Number(e.rate), damage: Number(e.damage), damagedAssets: Number(e.damaged_assets),
    startsAt: new Date(e.starts_at).toISOString(), endsAt: new Date(e.ends_at).toISOString(),
    affectsMe: mine ? (e.scope === 'district' ? mine.has(e.scope_id) : e.scope === 'city' ? !!myCities?.has(e.scope_id) : !!myCountries?.has(e.scope_id)) : false,
  };
};

/** Haberler ekranı: yürürlükteki ve yakın geçmişteki haberler; oyuncunun varlığı olan yerler işaretlenir. */
export async function newsOverview(ctx: Ctx, accountId: string) {
  const now = ctx.now();
  const co = (await ctx.db.query('SELECT id FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId])).rows[0];
  const own = co ? (await ctx.db.query('SELECT DISTINCT district_id, city_id FROM parcels WHERE owner_company_id=$1', [co.id])).rows : [];
  const br = co ? (await ctx.db.query('SELECT country_code FROM branches WHERE company_id=$1', [co.id])).rows.map((x) => x.country_code as string) : [];
  const mine = new Set(own.map((x) => x.district_id as string)), myCities = new Set(own.map((x) => x.city_id as string)), myCountries = new Set(['TR', ...br]);
  const act = await refreshNews(ctx.db, now);
  const past = (await ctx.db.query('SELECT * FROM news_events WHERE world_id=$1 AND ends_at <= $2 ORDER BY ends_at DESC LIMIT 30', [WORLD_ID, new Date(now)])).rows;
  // oyuncunun bulunduğu yerlerdeki birleşik etki (özet kartı)
  const places = own.slice(0, 40).map((x) => ({ districtId: x.district_id as string, cityId: x.city_id as string, fx: fxFor(x.district_id, x.city_id) })).filter((x) => x.fx.land !== 1 || x.fx.sale !== 1 || x.fx.demand !== 1 || x.fx.build !== 1);
  return { serverTime: new Date(now).toISOString(), active: act.map((e) => view(e, mine, myCities, myCountries)), past: past.map((e) => view(e)), myPlaces: places, cats: NEWS_CAT, slotMinutes: NEWS.slotMs / 60_000 };
}
export { newsMatches };
