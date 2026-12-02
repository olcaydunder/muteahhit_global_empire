/**
 * NPC şirketlerin kurulması ve hamleleri. NPC'ler oyuncularla AYNI işlevleri çağırır (submitBid, createAuction, placeBid, buyParcel…):
 * ayrı bir kural yolu yoktur, yalnız karar veren kod farklıdır. Kararlar oyuncunun gizli bilgisine (teklif tutarı, bütçe) bakmaz.
 * Hamle sıklığı, bütçe ve tavanlar packages/domain/src/npc.ts içindedir. NPC sayısı ctx.npcCount ile verilir (0 = kapalı).
 */
import { ACCOUNTS, DomainError, MEZAT, NPC, NPC_COMPANIES, NPC_WEIGHTS, SKU, SKUS, TENDER, between, gameDay, importPrice, pick, srng, type NpcDef, type NpcProfile } from '@mge/domain';
import { WORLD_ID, withTx } from './db';
import { cashOf, post } from './ledger';
import { buyParcel, createCompany, payPayables, settleCompany, type Ctx } from './game';
import { listParcel } from './a4';
import { buyGoods } from './a5';
import { submitBid } from './a6';
import { createAuction, placeBid } from './mezat';
import { vehicleView } from './garage';
import { cleanupFeed } from './worldfeed';

const round100 = (v: number) => Math.round(v / 100) * 100;
let ensuredFor = -1;

/** Eksik NPC şirketleri kurar (idempotent). Parola özeti '!' olduğundan bu hesaplarla giriş yapılamaz. */
export async function ensureNpcs(ctx: Ctx, count: number) {
  const want = NPC_COMPANIES.slice(0, Math.max(0, Math.min(count, NPC_COMPANIES.length)));
  const have = new Set((await ctx.db.query('SELECT lower(username) u FROM accounts WHERE is_npc')).rows.map((r: any) => r.u));
  let made = 0;
  for (const d of want) {
    if (have.has(d.username)) continue;
    await createNpc(ctx, d);
    made++;
  }
  return made;
}

async function createNpc(ctx: Ctx, d: NpcDef) {
  const now = ctx.now();
  const acc = (await ctx.db.query(`INSERT INTO accounts(email,username,password_hash,is_npc) VALUES ($1,$2,'!',true) RETURNING id`, [d.email, d.username])).rows[0].id as string;
  const co = await createCompany(ctx, acc, { name: d.name, shortName: d.shortName, color: d.color, scenario: 'yatirim' }, { npc: true });
  await withTx(ctx.db, async (c) => {
    await c.query('UPDATE companies SET is_npc=true, reputation=$2, delivered_projects=$3 WHERE id=$1', [co.id, d.reputation, d.delivered]);
    await c.query('UPDATE branches SET reputation=$2, delivered=$3 WHERE company_id=$1', [co.id, d.reputation, d.delivered]);
    await c.query('DELETE FROM notifications WHERE company_id=$1', [co.id]);
    // ilk hamleler zamana yayılsın
    const first = now + Math.round(between(srng(`npc-ilk:${d.username}`), 0.2, NPC.actEveryMin[1]) * 60_000 * ctx.timeFactor);
    await c.query('INSERT INTO npc_state(company_id,profile,next_act_at) VALUES ($1,$2,$3)', [co.id, d.profile, new Date(first)]);
  });
}

/** Worker işi: sırası gelen NPC'lere birer hamle yaptırır. */
export async function npcTick(ctx: Ctx) {
  const now = ctx.now();
  if (Math.floor(now / 1000) % 600 === 0) await cleanupFeed(ctx.db, now);
  const count = ctx.npcCount ?? 0;
  if (count <= 0) return;
  if (ensuredFor !== count) { await ensureNpcs(ctx, count); ensuredFor = count; }
  const due = (await ctx.db.query(
    `SELECT s.company_id, s.profile, s.actions, c.account_id FROM npc_state s JOIN companies c ON c.id=s.company_id
     WHERE s.next_act_at <= $1 ORDER BY s.next_act_at LIMIT $2`, [new Date(now), NPC.batch])).rows;
  for (const n of due) {
    const r = srng(`npc:${n.company_id}:${n.actions}`);
    const wait = Math.round(between(r, NPC.actEveryMin[0], NPC.actEveryMin[1]) * 60_000 * ctx.timeFactor);
    // önce sıradaki zamanı yaz: hamle hata verse de aynı NPC döngüye girmez
    await ctx.db.query('UPDATE npc_state SET next_act_at=$2, actions=actions+1 WHERE company_id=$1', [n.company_id, new Date(now + wait)]);
    let result: string;
    try { result = await act(ctx, n.company_id, n.account_id, n.profile as NpcProfile, r); }
    catch (e: any) { result = e instanceof DomainError ? `olmadı: ${e.code}` : `hata: ${String(e?.message ?? e).slice(0, 80)}`; if (!(e instanceof DomainError)) console.error('npc hamle hatası', n.company_id, e); }
    await ctx.db.query('UPDATE npc_state SET last_action=$2 WHERE company_id=$1', [n.company_id, result.slice(0, 160)]);
  }
}

/** Taban/tavan nakit desteği: oyun gününde en çok bir kez; defterde ayrı kaynakla izlenir. */
async function fund(ctx: Ctx, coId: string) {
  const now = ctx.now(), day = gameDay(now);
  await withTx(ctx.db, async (c) => {
    await c.query('SELECT id FROM companies WHERE id=$1 FOR UPDATE', [coId]);
    const s = (await c.query('SELECT last_fund_day FROM npc_state WHERE company_id=$1 FOR UPDATE', [coId])).rows[0];
    if (!s || s.last_fund_day >= day) return;
    const cash = await cashOf(c, coId);
    if (cash < NPC.cashFloor) {
      const add = NPC.topUpTo - cash;
      await post(c, coId, now, { source: 'npc-sermaye', sourceId: String(day), description: 'NPC sermaye desteği (sistem)', lines: [{ acct: ACCOUNTS.CASH, debit: add }, { acct: ACCOUNTS.EQUITY, credit: add }] });
      await c.query('UPDATE npc_state SET last_fund_day=$2, injected=injected+$3 WHERE company_id=$1', [coId, day, add]);
    } else if (cash > NPC.cashCeiling) {
      const cut = cash - NPC.sweepTo;
      await post(c, coId, now, { source: 'npc-cekis', sourceId: String(day), description: 'NPC nakit fazlası sistemden çekildi', lines: [{ acct: ACCOUNTS.EQUITY, debit: cut }, { acct: ACCOUNTS.CASH, credit: cut }] });
      await c.query('UPDATE npc_state SET last_fund_day=$2, swept=swept+$3 WHERE company_id=$1', [coId, day, cut]);
    }
  });
}

async function act(ctx: Ctx, coId: string, accountId: string, profile: NpcProfile, r: () => number): Promise<string> {
  await settleCompany(ctx, coId);
  await fund(ctx, coId);
  try { await payPayables(ctx, accountId); } catch { /* borcu yoksa ya da nakit yetmezse geç */ }
  const w = NPC_WEIGHTS[profile];
  const total = w.tender + w.goods + w.bid + w.land;
  let x = r() * total;
  const order: (keyof typeof ACTIONS)[] = [];
  for (const k of ['tender', 'goods', 'bid', 'land'] as const) { if (x < w[k] && !order.length) order.push(k); x -= w[k]; }
  // seçilen hamle yapılamazsa diğerlerini sırayla dene (boş geçmesin)
  for (const k of ['tender', 'goods', 'bid', 'land'] as const) if (!order.includes(k) && w[k] > 0) order.push(k);
  for (const k of order) {
    const res = await ACTIONS[k](ctx, coId, accountId, profile, r).catch((e) => { if (e instanceof DomainError) return null; throw e; });
    if (res) return res;
  }
  return 'bekledi';
}

type Action = (ctx: Ctx, coId: string, accountId: string, profile: NpcProfile, r: () => number) => Promise<string | null>;

/** Kamu ihalesine kapalı zarf teklif: yalnız yaklaşık maliyete bakar (oyuncuların tekliflerini görmez). */
const tender: Action = async (ctx, coId, accountId, profile, r) => {
  const now = ctx.now();
  const st = (await ctx.db.query(
    `SELECT (SELECT count(*)::int FROM tender_bids b JOIN tenders t ON t.id=b.tender_id AND t.status='open' WHERE b.company_id=$1 AND b.status='pending') pending,
            (SELECT count(*)::int FROM tenders WHERE winner_company_id=$1 AND status='awarded') active,
            c.delivered_projects del, (SELECT reputation FROM branches WHERE company_id=$1 AND country_code='TR') rep
     FROM companies c WHERE c.id=$1`, [coId])).rows[0];
  if (st.pending >= NPC.maxPendingBids || st.active >= NPC.maxActiveContracts) return null;
  const cash = await cashOf(ctx.db as any, coId);
  const preferContested = r() < 0.4;
  const t = (await ctx.db.query(
    `SELECT t.id, t.estimate, t.name FROM tenders t
     WHERE t.status='open' AND t.country_code='TR' AND t.closes_at > $2 AND t.min_reputation <= $3 AND t.min_delivered <= $4 AND t.estimate <= $5
       AND NOT EXISTS (SELECT 1 FROM tender_bids b WHERE b.tender_id=t.id AND b.company_id=$1)
     ORDER BY ($6::boolean AND EXISTS (SELECT 1 FROM tender_bids b WHERE b.tender_id=t.id)) DESC, random() LIMIT 1`,
    [coId, new Date(now + 20_000), st.rep ?? 0, st.del, Math.round(cash * 3), preferContested])).rows[0];
  if (!t) return null;
  const [lo, hi] = NPC_WEIGHTS[profile].bidRange;
  const amount = round100(Number(t.estimate) * Math.min(TENDER.highLimit - 0.005, Math.max(TENDER.lowLimit + 0.005, between(r, lo, hi))));
  await submitBid(ctx, accountId, t.id, amount);
  return `ihale teklifi: ${t.name}`;
};

/** Mal tüccarlığı: elindeki malı/aracı mezata koyar; yoksa dünya pazarından mal alır. */
const goods: Action = async (ctx, coId, accountId, _p, r) => {
  const now = ctx.now();
  const active = Number((await ctx.db.query(`SELECT count(*)::int n FROM auctions WHERE seller_company_id=$1 AND status='active'`, [coId])).rows[0].n);
  const dur = pick(r, [30, 60, 180].filter((d) => (MEZAT.durationsMin as readonly number[]).includes(d)));
  if (active < NPC.maxActiveAuctions) {
    const v = (await ctx.db.query(`SELECT * FROM vehicles WHERE company_id=$1 AND status='idle' ORDER BY random() LIMIT 1`, [coId])).rows[0];
    if (v) {
      const x = vehicleView(v, gameDay(now));
      await createAuction(ctx, accountId, { type: 'vehicle', ref: String(v.id), startPrice: round100(x.value * 0.92), buyNow: round100(x.value * 1.03), durationMin: dur });
      return `mezata araç koydu: ${x.name}`;
    }
    const inv = (await ctx.db.query(`SELECT sku, qty FROM inventory WHERE company_id=$1 AND qty > 0 ORDER BY random() LIMIT 5`, [coId])).rows.find((i: any) => SKU[i.sku] && !SKU[i.sku].service);
    if (inv) {
      const k = SKU[inv.sku], qty = Math.round(Number(inv.qty) * 1000) / 1000;
      const base = k.basePrice * qty;
      const start = Math.max(10_000, round100(base * between(r, NPC.goodsStart[0], NPC.goodsStart[1])));
      await createAuction(ctx, accountId, { type: 'goods', ref: k.id, qty, startPrice: start, buyNow: Math.max(start, round100(base * between(r, NPC.goodsBuyNow[0], NPC.goodsBuyNow[1]))), durationMin: dur });
      return `mezata mal koydu: ${k.name}`;
    }
  }
  const cash = await cashOf(ctx.db as any, coId);
  if (cash < NPC.cashFloor) return null;
  const k = pick(r, SKUS.filter((s) => s.importable && !s.service));
  const budget = cash * between(r, NPC.lotBudgetPct[0], NPC.lotBudgetPct[1]);
  const raw = budget / importPrice(k);
  const qty = raw >= 10 ? Math.floor(raw) : Math.floor(raw * 10) / 10;
  if (!(qty > 0)) return null;
  await buyGoods(ctx, accountId, k.id, qty);
  if (active < NPC.maxActiveAuctions) {
    // aldığı partiyi hemen mezata koyar (mezat boş kalmasın)
    const base = k.basePrice * qty;
    const start = Math.max(10_000, round100(base * between(r, NPC.goodsStart[0], NPC.goodsStart[1])));
    await createAuction(ctx, accountId, { type: 'goods', ref: k.id, qty, startPrice: start, buyNow: Math.max(start, round100(base * between(r, NPC.goodsBuyNow[0], NPC.goodsBuyNow[1]))), durationMin: dur });
    return `pazardan alıp mezata mal koydu: ${qty} ${k.unit} ${k.name}`;
  }
  return `pazardan mal aldı: ${qty} ${k.unit} ${k.name}`;
};

/** Başkalarının mezat ilanlarına, piyasa değerinin altında kalan bir tavana kadar teklif verir (likidite tabanı). */
const bid: Action = async (ctx, coId, accountId, _p, r) => {
  const now = ctx.now();
  const cash = await cashOf(ctx.db as any, coId);
  const owned = Number((await ctx.db.query(`SELECT count(*)::int n FROM parcels WHERE owner_company_id=$1`, [coId])).rows[0].n);
  const list = (await ctx.db.query(
    `SELECT a.id, a.item_type, a.market_price, a.start_price, a.highest_bid, a.buy_now FROM auctions a JOIN companies s ON s.id=a.seller_company_id
     WHERE a.status='active' AND a.seller_company_id<>$1 AND a.highest_bidder IS DISTINCT FROM $1 AND a.ends_at > $2 AND a.item_type IN ('goods','vehicle','parcel') AND a.market_price > 0
     ORDER BY s.is_npc, random() LIMIT 8`, [coId, new Date(now + NPC.noBidLastSec * 1000 * ctx.timeFactor)])).rows;
  for (const a of list) {
    const market = Number(a.market_price);
    if (a.item_type === 'parcel' && (market > NPC.parcelAuctionMaxPrice || owned >= NPC.maxOwnedParcels)) continue;
    const range = a.item_type === 'goods' ? NPC.goodsCap : a.item_type === 'vehicle' ? NPC.vehicleCap : NPC.parcelCap;
    const cap = market * between(srng(`npc-tavan:${coId}:${a.id}`), range[0], range[1]); // bu ilan için bu NPC'nin değişmeyen tavanı
    const min = a.highest_bid ? Math.ceil(Number(a.highest_bid) * (1 + MEZAT.minIncrementPct) / 100) * 100 : Number(a.start_price);
    if (min > cap || min > cash * 0.25) continue;
    const amount = Math.min(Math.floor(cap / 100) * 100, round100(min * between(r, 1, 1.03)));
    await placeBid(ctx, accountId, a.id, Math.max(min, amount));
    return `mezatta teklif verdi (${a.item_type})`;
  }
  return null;
};

/** Arsa al, arsa pazarına koy. */
const land: Action = async (ctx, coId, accountId, _p, r) => {
  const unlisted = (await ctx.db.query(
    `SELECT p.id, p.asking_price FROM parcels p WHERE p.owner_company_id=$1 AND p.status='owned'
       AND NOT EXISTS (SELECT 1 FROM market_listings m WHERE m.parcel_id=p.id AND m.status='active')
       AND NOT EXISTS (SELECT 1 FROM auctions a WHERE a.item_type='parcel' AND a.item_ref=p.id AND a.status='active') LIMIT 1`, [coId])).rows[0];
  if (unlisted) {
    await listParcel(ctx, accountId, unlisted.id, round100(Number(unlisted.asking_price) * between(r, NPC.landMarkup[0], NPC.landMarkup[1])));
    return 'arsa pazarına parsel koydu';
  }
  const owned = Number((await ctx.db.query(`SELECT count(*)::int n FROM parcels WHERE owner_company_id=$1`, [coId])).rows[0].n);
  if (owned >= NPC.maxOwnedParcels) return null;
  const cash = await cashOf(ctx.db as any, coId);
  if (cash < NPC.cashFloor * 1.5) return null;
  const p = (await ctx.db.query(
    `SELECT p.id FROM parcels p JOIN cities ci ON ci.id=p.city_id AND ci.country_code='TR'
     WHERE p.world_id=$1 AND p.status='listed' AND p.owner_type='ozel' AND p.asking_price <= $2 ORDER BY random() LIMIT 1`, [WORLD_ID, Math.round(cash * NPC.landBudgetPct)])).rows[0];
  if (!p) return null;
  await buyParcel(ctx, accountId, p.id);
  return 'arsa aldı';
};

const ACTIONS = { tender, goods, bid, land };
/** Test ve yönetim için tek hamle. */
export const NPC_ACTIONS = ACTIONS;

/** Yönetim/izleme: NPC desteğinin ekonomiye etkisi (toplam verilen ve çekilen). */
export async function npcStats(ctx: Ctx) {
  const r = (await ctx.db.query('SELECT count(*)::int n, COALESCE(sum(injected),0)::bigint injected, COALESCE(sum(swept),0)::bigint swept, COALESCE(sum(actions),0)::bigint actions FROM npc_state')).rows[0];
  return { npcs: r.n, injected: Number(r.injected), swept: Number(r.swept), actions: Number(r.actions) };
}
