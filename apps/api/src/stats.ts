/**
 * Şirket paneli ve sıralamalar: oyun günü başına anlık görüntü (grafikler), "sen yokken" özeti,
 * çok kategorili sıralama (şirket ve kurucu adıyla) ve haftalık kategori ödülleri.
 */
import { ACCOUNTS, ASSET_ACCOUNTS, EXPENSE_ACCOUNTS, INCOME_ACCOUNTS, LIABILITY_ACCOUNTS, DomainError, SEASON_MS, gameDay, seasonOf, seasonStart } from '@mge/domain';
import { WORLD_ID, withTx, type Db } from './db';
import { post } from './ledger';
import type { Ctx } from './game';

const TL = (v: number) => Math.round(v * 100);
const INCOME_SRC = ['sale', 'rent', 'goods-sale', 'goods-autosale', 'contract-progress', 'market-sale', 'land-harvest', 'gold-sell', 'season-prize', 'ranking-prize', 'quest', 'mission', 'login', 'achievement'];

/** Tüm şirketlerin net varlık, nakit ve gelir/gider toplamları (tek sorgu). */
async function totals(db: Db, since?: Date, until?: Date) {
  const where = since ? 'AND e.occurred_at >= $5 AND e.occurred_at < $6' : '';
  const params: unknown[] = [ASSET_ACCOUNTS, LIABILITY_ACCOUNTS, INCOME_ACCOUNTS, EXPENSE_ACCOUNTS];
  if (since) params.push(since, until ?? new Date('9999-01-01'));
  const rows = (await db.query(
    `SELECT l.company_id id,
       COALESCE(SUM(CASE WHEN l.account_code = ANY($1) THEN l.debit-l.credit ELSE 0 END),0)::bigint assets,
       COALESCE(SUM(CASE WHEN l.account_code = ANY($2) THEN l.credit-l.debit ELSE 0 END),0)::bigint liab,
       COALESCE(SUM(CASE WHEN l.account_code = ANY($3) THEN l.credit-l.debit ELSE 0 END),0)::bigint income,
       COALESCE(SUM(CASE WHEN l.account_code = ANY($4) THEN l.debit-l.credit ELSE 0 END),0)::bigint expense,
       COALESCE(SUM(CASE WHEN l.account_code = '100' THEN l.debit-l.credit ELSE 0 END),0)::bigint cash
     FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id WHERE true ${where} GROUP BY 1`, params)).rows;
  return new Map(rows.map((r: any) => [r.id, { netWorth: Number(r.assets) - Number(r.liab), income: Number(r.income), expense: Number(r.expense), cash: Number(r.cash) }]));
}

/** Worker: her oyun günü (gerçek saat) her şirket için bir görüntü. */
export async function takeSnapshots(ctx: Ctx) {
  const now = ctx.now();
  const day = gameDay(now);
  const missing = Number((await ctx.db.query(`SELECT count(*)::int n FROM companies c WHERE c.world_id=$1 AND NOT c.is_npc AND NOT EXISTS (SELECT 1 FROM company_snapshots s WHERE s.company_id=c.id AND s.game_day=$2)`, [WORLD_ID, day])).rows[0].n);
  if (!missing) return;
  const t = await totals(ctx.db);
  const cos = (await ctx.db.query('SELECT c.id, c.credit_score FROM companies c JOIN accounts a ON a.id=c.account_id AND a.deleted_at IS NULL WHERE c.world_id=$1 AND NOT c.is_npc', [WORLD_ID])).rows;
  const ranked = cos.map((c: any) => ({ ...c, nw: t.get(c.id)?.netWorth ?? 0 })).sort((a: any, b: any) => b.nw - a.nw);
  for (let i = 0; i < ranked.length; i++) {
    const c = ranked[i], x = t.get(c.id) ?? { netWorth: 0, income: 0, expense: 0, cash: 0 };
    await ctx.db.query(`INSERT INTO company_snapshots(company_id,game_day,at,cash,net_worth,revenue,expense,rank,credit_score) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING`,
      [c.id, day, new Date(now), x.cash, x.netWorth, x.income, x.expense, i + 1, c.credit_score]);
  }
}

// ---------------- sıralama kategorileri ----------------
export const RANK_CATEGORIES = [
  { id: 'net-varlik', name: 'Net varlık', unit: 'tl', weekly: true, prizes: [TL(2_000_000), TL(1_000_000), TL(500_000)], note: 'Sahip olduğun her şey eksi borçların' },
  { id: 'hafta-kar', name: 'Haftanın kârı', unit: 'tl', weekly: true, prizes: [TL(3_000_000), TL(1_500_000), TL(750_000)], note: 'Bu hafta (Pazartesi 00:00’dan beri) gelir − gider' },
  { id: 'ay-kar', name: 'Son 30 gün kârı', unit: 'tl', weekly: false, prizes: [], note: 'Son 30 gerçek gün gelir − gider' },
  { id: 'toplam-kar', name: 'Toplam kâr', unit: 'tl', weekly: false, prizes: [], note: 'Kuruluştan bu yana gelir − gider' },
  { id: 'en-iyi-is', name: 'Haftanın en büyük işi', unit: 'tl', weekly: true, prizes: [TL(1_500_000), TL(750_000), TL(400_000)], note: 'Bu hafta tek seferde elde edilen en büyük gelir' },
  { id: 'kredi-puani', name: 'Kredi puanı', unit: 'puan', weekly: true, prizes: [TL(1_000_000), TL(500_000), TL(250_000)], note: '0–1900; düzenli ödeme yükseltir' },
  { id: 'teslim', name: 'Teslim edilen iş', unit: 'adet', weekly: false, prizes: [], note: 'Bina + kamu ihalesi teslimi' },
  { id: 'hasat', name: 'Haftanın hasadı', unit: 'ton', weekly: true, prizes: [TL(800_000), TL(400_000), TL(200_000)], note: 'Bu hafta hasat edilen toplam ürün' },
  { id: 'ihale', name: 'Haftanın ihaleleri', unit: 'adet', weekly: true, prizes: [TL(1_200_000), TL(600_000), TL(300_000)], note: 'Bu hafta kazanılan kamu ihalesi' },
  { id: 'altin', name: 'Altın kasası', unit: 'gram', weekly: false, prizes: [], note: 'Elde tutulan gram altın' },
] as const;
type Cat = (typeof RANK_CATEGORIES)[number]['id'];

async function categoryValues(db: Db, cat: Cat, from: number, to: number): Promise<Map<string, { value: number; detail?: string }>> {
  const m = new Map<string, { value: number; detail?: string }>();
  const set = (rows: any[], f = (r: any) => Number(r.v), d?: (r: any) => string) => { for (const r of rows) m.set(r.id, { value: f(r), detail: d?.(r) }); };
  const F = new Date(from), T = new Date(to);
  if (cat === 'net-varlik') { for (const [id, x] of await totals(db)) m.set(id, { value: x.netWorth }); }
  else if (cat === 'hafta-kar') { for (const [id, x] of await totals(db, F, T)) m.set(id, { value: x.income - x.expense }); }
  else if (cat === 'ay-kar') { for (const [id, x] of await totals(db, new Date(to - 30 * 86_400_000), T)) m.set(id, { value: x.income - x.expense }); }
  else if (cat === 'toplam-kar') { for (const [id, x] of await totals(db)) m.set(id, { value: x.income - x.expense }); }
  else if (cat === 'en-iyi-is') set((await db.query(
    `SELECT DISTINCT ON (e.company_id) e.company_id id, (l.credit-l.debit)::bigint v, e.description d FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id
     WHERE l.account_code = ANY($1) AND e.occurred_at >= $2 AND e.occurred_at < $3 AND l.credit > l.debit ORDER BY e.company_id, (l.credit-l.debit) DESC`, [['600', '601', '603', '604', '602'], F, T])).rows, undefined, (r) => r.d);
  else if (cat === 'kredi-puani') set((await db.query(`SELECT id, credit_score v FROM companies WHERE world_id=$1`, [WORLD_ID])).rows);
  else if (cat === 'teslim') set((await db.query(`SELECT id, delivered_projects v FROM companies WHERE world_id=$1`, [WORLD_ID])).rows);
  else if (cat === 'hasat') set((await db.query(`SELECT company_id id, sum(qty) v FROM land_harvests WHERE at >= $1 AND at < $2 GROUP BY 1`, [F, T])).rows, (r) => Math.round(Number(r.v) * 1000));
  else if (cat === 'ihale') set((await db.query(`SELECT winner_company_id id, count(*)::int v FROM tenders WHERE winner_company_id IS NOT NULL AND closes_at >= $1 AND closes_at < $2 GROUP BY 1`, [F, T])).rows);
  else if (cat === 'altin') set((await db.query(`SELECT company_id id, grams v FROM gold_holdings WHERE grams > 0`)).rows, (r) => Math.round(Number(r.v) * 100));
  return m;
}

export async function rankings(ctx: Ctx, accountId: string, catIn: unknown, withNpc = false) {
  const cat = (RANK_CATEGORIES.find((c) => c.id === catIn)?.id ?? 'net-varlik') as Cat;
  const now = ctx.now();
  const season = seasonOf(now);
  const vals = await categoryValues(ctx.db, cat, seasonStart(season), now);
  const cos = (await ctx.db.query(`SELECT c.id, c.name, c.short_name, c.color, c.reputation, c.account_id, c.is_npc, a.username FROM companies c JOIN accounts a ON a.id=c.account_id AND a.deleted_at IS NULL WHERE c.world_id=$1`, [WORLD_ID])).rows;
  const me = cos.find((c: any) => c.account_id === accountId);
  const npcCount = cos.filter((c: any) => c.is_npc).length;
  const rows = cos.filter((c: any) => withNpc || !c.is_npc).map((c: any) => ({ id: c.id, name: c.name, shortName: c.short_name, color: c.color, owner: c.is_npc ? 'yapay şirket' : c.username, npc: c.is_npc, value: vals.get(c.id)?.value ?? 0, detail: vals.get(c.id)?.detail ?? null, mine: c.account_id === accountId }))
    .sort((a: any, b: any) => b.value - a.value).map((r: any, i: number) => ({ rank: i + 1, ...r }));
  const last = (await ctx.db.query(`SELECT r.category, r.rank, r.value, r.prize, c.name, c.color, a.username FROM ranking_awards r JOIN companies c ON c.id=r.company_id JOIN accounts a ON a.id=c.account_id WHERE r.season=$1 ORDER BY r.category, r.rank`, [season - 1])).rows;
  const myAwards = me ? (await ctx.db.query(`SELECT season, category, rank, prize FROM ranking_awards WHERE company_id=$1 ORDER BY season DESC, rank LIMIT 20`, [me.id])).rows : [];
  return {
    withNpc, npcCount,
    category: cat, categories: RANK_CATEGORIES, season, endsAt: new Date(seasonStart(season) + SEASON_MS).toISOString(),
    rows: rows.slice(0, 100), me: rows.find((r: any) => r.mine) ?? null, total: rows.length, lastWeek: last, myAwards, serverTime: new Date(now).toISOString(),
  };
}

/** Worker: biten haftanın kategori ödülleri (her hafta bir kez). */
export async function closeRankingWeeks(ctx: Ctx) {
  const now = ctx.now();
  const prev = seasonOf(now) - 1;
  if (prev < 0) return;
  const done = await ctx.db.query('SELECT 1 FROM ranking_weeks_closed WHERE season=$1', [prev]);
  if (done.rowCount) return;
  const from = seasonStart(prev), to = from + SEASON_MS;
  const cats = RANK_CATEGORIES.filter((c) => c.weekly);
  // NPC şirketler ödül alamaz: sıralama ödülleri yalnız gerçek oyuncular arasında dağıtılır
  const npcIds = new Set((await ctx.db.query('SELECT id FROM companies WHERE is_npc')).rows.map((r: any) => r.id));
  const results: Record<string, [string, number][]> = {};
  for (const c of cats) results[c.id] = [...(await categoryValues(ctx.db, c.id as Cat, from, to))].map(([id, v]) => [id, v.value] as [string, number]).filter(([id, v]) => v > 0 && !npcIds.has(id)).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const valid = new Set((await ctx.db.query(`SELECT c.id FROM companies c JOIN accounts a ON a.id=c.account_id AND a.deleted_at IS NULL WHERE c.created_at < $1`, [new Date(to)])).rows.map((r: any) => r.id));
  await withTx(ctx.db, async (c) => {
    const ok = await c.query('INSERT INTO ranking_weeks_closed(season) VALUES ($1) ON CONFLICT DO NOTHING RETURNING 1', [prev]);
    if (!ok.rowCount) return;
    for (const cat of cats) {
      let rank = 0;
      for (const [coId, value] of results[cat.id]) {
        if (!valid.has(coId)) continue;
        const prize = cat.prizes[rank] ?? 0;
        rank++;
        await c.query('INSERT INTO ranking_awards(season,category,rank,company_id,value,prize) VALUES ($1,$2,$3,$4,$5,$6)', [prev, cat.id, rank, coId, value, prize]);
        if (prize > 0) await post(c, coId, now, { source: 'ranking-prize', sourceId: `${prev}:${cat.id}`, description: `${cat.name} haftalık sıralama ödülü (${rank}. sıra)`, lines: [{ acct: ACCOUNTS.CASH, debit: prize }, { acct: ACCOUNTS.REWARD, credit: prize }] });
        await c.query('INSERT INTO notifications(company_id,severity,message,ref,dedupe_key) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (company_id,dedupe_key) DO NOTHING',
          [coId, 'firsat', `🏆 ${cat.name} sıralamasında haftayı ${rank}. bitirdin! Ödül: ${Math.round(prize / 100).toLocaleString('tr-TR')} ₺`, 'ranking', `rank-${prev}-${cat.id}`]);
      }
    }
  });
}

// ---------------- panel ----------------
export async function dashboard(ctx: Ctx, accountId: string) {
  const co = (await ctx.db.query('SELECT * FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId])).rows[0];
  if (!co) throw new DomainError('NO_COMPANY', 'Önce şirket kur', 404);
  const now = ctx.now();
  const snaps = (await ctx.db.query('SELECT game_day, at, cash, net_worth, revenue, expense, rank, credit_score FROM company_snapshots WHERE company_id=$1 ORDER BY game_day DESC LIMIT 96', [co.id])).rows.reverse()
    .map((s: any) => ({ day: s.game_day, at: s.at, cash: Number(s.cash), netWorth: Number(s.net_worth), revenue: Number(s.revenue), expense: Number(s.expense), rank: s.rank, score: s.credit_score }));
  const t = await totals(ctx.db);
  // Dünya sırası yalnız gerçek oyuncular arasında hesaplanır (NPC şirketler sıralamayı doldurmasın)
  const npcSet = new Set((await ctx.db.query('SELECT id FROM companies WHERE is_npc')).rows.map((r: any) => r.id));
  const all = [...t.entries()].filter(([id]) => !npcSet.has(id)).sort((a, b) => b[1].netWorth - a[1].netWorth);
  const rank = all.findIndex(([id]) => id === co.id) + 1;
  const week = seasonStart(seasonOf(now));
  const bySource = (await ctx.db.query(
    `SELECT e.source, COALESCE(SUM(CASE WHEN l.account_code = ANY($2) THEN l.credit-l.debit ELSE 0 END),0)::bigint inc, COALESCE(SUM(CASE WHEN l.account_code = ANY($3) THEN l.debit-l.credit ELSE 0 END),0)::bigint exp
     FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id WHERE e.company_id=$1 AND e.occurred_at >= $4 GROUP BY 1`, [co.id, INCOME_ACCOUNTS, EXPENSE_ACCOUNTS, new Date(week)])).rows
    .map((r: any) => ({ source: r.source, income: Number(r.inc), expense: Number(r.exp) })).filter((r: any) => r.income || r.expense);
  const q = async (sql: string) => Number((await ctx.db.query(sql, [co.id])).rows[0].n);
  const counts = {
    parcels: await q(`SELECT count(*)::int n FROM parcels WHERE owner_company_id=$1`),
    agri: await q(`SELECT count(*)::int n FROM parcels WHERE owner_company_id=$1 AND zoning='tarim'`),
    projects: await q(`SELECT count(*)::int n FROM projects WHERE company_id=$1 AND status NOT IN ('cancelled','completed')`),
    unitsForSale: await q(`SELECT count(*)::int n FROM units u JOIN projects p ON p.id=u.project_id WHERE p.company_id=$1 AND u.status='listed'`),
    rented: await q(`SELECT count(*)::int n FROM units u JOIN projects p ON p.id=u.project_id WHERE p.company_id=$1 AND u.status='rented'`),
    facilities: await q(`SELECT count(*)::int n FROM facilities WHERE company_id=$1 AND status<>'closed'`),
    tendersActive: await q(`SELECT count(*)::int n FROM tenders WHERE winner_company_id=$1 AND status='awarded'`),
    employees: await q(`SELECT count(*)::int n FROM employees WHERE company_id=$1 AND fired_at IS NULL`),
    loans: await q(`SELECT count(*)::int n FROM loans WHERE company_id=$1 AND status<>'closed' AND outstanding>0`),
    applications: await q(`SELECT count(*)::int n FROM land_applications WHERE company_id=$1 AND status='pending'`),
  };
  const me = t.get(co.id) ?? { netWorth: 0, income: 0, expense: 0, cash: 0 };
  const ahead = rank > 1 ? all[rank - 2] : null;
  return {
    company: { id: co.id, name: co.name, color: co.color, reputation: co.reputation, delivered: co.delivered_projects, creditScore: co.credit_score, createdAt: co.created_at },
    rank, totalCompanies: all.length, gapToNext: ahead ? ahead[1].netWorth - me.netWorth : 0,
    totals: me, snapshots: snaps, weekBySource: bySource, counts, serverTime: new Date(now).toISOString(),
  };
}

// ---------------- sen yokken ----------------
const SRC_TR: Record<string, string> = {
  sale: '🏠 Daire satışı', rent: '🔑 Kira geliri', 'goods-sale': '🏭 Ürün satışı', 'goods-autosale': '🏭 Otomatik ürün satışı', 'contract-progress': '⚖ İhale hakedişi',
  'market-sale': '⇄ Pazar satışı', 'land-harvest': '🌾 Hasat', interest: '💸 Kredi faizi', salary: '👷 Maaşlar', overhead: '🏢 Ofis gideri', 'loan-installment': '🏦 Kredi taksiti',
  'land-rent': '📜 Hazine kirası', hakedis: '🏗 Şantiye hakedişi', 'facility-opex': '⚙ Tesis giderleri', 'season-prize': '🏆 Lig ödülü', 'ranking-prize': '🏆 Sıralama ödülü',
  'goods-buy': '📦 Hammadde alımı', 'goods-autobuy': '📦 Otomatik girdi alımı', 'vehicle-buy': '🚗 Araç alımı', 'vehicle-rent': '🔑 Araç kirası', 'vehicle-sale': '🚗 Araç satışı', 'vehicle-repair': '🔧 Araç onarımı',
  kasko: '🛡 Kasko primi', 'kasko-muafiyet': '🚨 Kaza masrafı', 'mezat-teklif': '⚒ Mezat teklifi (emanet)', 'mezat-iade': '⚒ Mezat iadesi', 'mezat-satis': '⚒ Mezat satışı', 'mezat-alis': '⚒ Mezattan alım',
  'gold-buy': '🥇 Altın alımı', 'gold-sell': '🥇 Altın satışı', 'loan-draw': '🏦 Kredi kullanımı', 'loan-repay': '🏦 Kredi ödemesi', 'loan-fee': '🏦 Dosya masrafı', 'loan-early-fee': '🏦 Erken ödeme ücreti',
  'interest-pay': '💸 Faiz ödemesi', 'parcel-buy': '🗺 Arsa alımı', 'market-buy': '⇄ Pazardan alım', 'land-fee': '📐 İmar/izin harçları', 'land-plant': '🌱 Ekim', 'land-fidan': '🌳 Fidan dikimi',
  'payable-pay': '🧾 Borç ödemesi', permit: '📐 Ruhsat bedeli', 'facility-build': '⚙ Tesis kurulumu', 'facility-upgrade': '⚙ Tesis yükseltme', research: '🔬 Ar-Ge', bond: '⚖ İhale teminatı', 'bond-refund': '⚖ Teminat iadesi',
  'contract-cost': '⚖ İhale maliyeti', 'branch-open': '🌍 Şube açılışı', severance: '👷 Tazminat', 'land-crop-loss': '🥀 Ürün kaybı',
  'stray-food': '🐾 Sokak hayvanlarına mama', 'stray-treat': '🩺 Sokak hayvanı tedavisi', 'stray-station': '🏠 Mama istasyonu',
};
export async function awaySummary(db: Db, accountId: string, now: number) {
  const a = (await db.query('SELECT last_seen_at FROM accounts WHERE id=$1', [accountId])).rows[0];
  await db.query('UPDATE accounts SET last_seen_at=$2 WHERE id=$1', [accountId, new Date(now)]);
  if (!a?.last_seen_at) return null;
  const since = new Date(a.last_seen_at).getTime();
  if (now - since < 60_000) return null;
  const co = (await db.query('SELECT id FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId])).rows[0];
  if (!co) return null;
  const rows = (await db.query(
    `SELECT e.source, count(DISTINCT e.id)::int n, COALESCE(SUM(CASE WHEN l.account_code='100' THEN l.debit-l.credit ELSE 0 END),0)::bigint cash
     FROM journal_entries e JOIN journal_lines l ON l.entry_id=e.id WHERE e.company_id=$1 AND e.occurred_at > $2 GROUP BY 1 ORDER BY 3 DESC`, [co.id, new Date(since)])).rows;
  const notes = (await db.query(`SELECT severity, message, ref FROM notifications WHERE company_id=$1 AND created_at > $2 ORDER BY created_at DESC LIMIT 12`, [co.id, new Date(since)])).rows;
  const items = rows.filter((r: any) => Number(r.cash) !== 0).map((r: any) => ({ source: r.source, label: SRC_TR[r.source] ?? '📄 Diğer işlemler', count: r.n, cash: Number(r.cash) }));
  const cashDelta = items.reduce((s: number, i: any) => s + i.cash, 0);
  if (!items.length && !notes.length) return { since: new Date(since).toISOString(), minutes: Math.round((now - since) / 60000), items: [], notes: [], cashDelta: 0, quiet: true };
  return { since: new Date(since).toISOString(), minutes: Math.round((now - since) / 60000), items, notes, cashDelta, quiet: false };
}
export { INCOME_SRC };
