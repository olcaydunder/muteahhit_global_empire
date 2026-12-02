/**
 * Mezat (açık artırma): oyuncular mal, arsa, yarım kalmış inşaat ve araçlarını satar.
 * Teklif tutarı emanete (127) alınır; geçilen teklif anında iade edilir. Bitişte devir tek işlemde yapılır.
 * Satıcıdan %3 komisyon. Son 60 sn'de gelen teklif süreyi 60 sn uzatır.
 */
import { feed } from './worldfeed';
import {
  ACCOUNTS, COUNTRY, MEZAT, MEZAT_TYPES, SKU, DomainError, gameDay, priceVsMarket, saleQuote, type MezatItem,
} from '@mge/domain';
import { WORLD_ID, withTx, type Tx } from './db';
import { balance, cashOf, post } from './ledger';
import { addInventory, takeInventory } from './production';
import { branchOf, branchUsage, companyOf, countryOfCity, districtOf, settleCompany, type Ctx } from './game';
import { vehicleView } from './garage';

const notify = (c: Tx, coId: string, sev: string, msg: string, ref: string | null, key: string) =>
  c.query('INSERT INTO notifications(company_id,severity,message,ref,dedupe_key) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (company_id,dedupe_key) DO NOTHING', [coId, sev, msg, ref, key]);
const fmt = (m: number) => `${Math.round(m / 100).toLocaleString('tr-TR')} ₺`;

async function soldToday(c: Tx | any, day: number, sku: string) {
  return Number((await c.query('SELECT qty FROM world_sales WHERE world_id=$1 AND game_day=$2 AND sku=$3', [WORLD_ID, day, sku])).rows[0]?.qty ?? 0);
}
async function wipOf(c: Tx | any, coId: string, projectId: string) {
  return Number((await c.query(`SELECT COALESCE(SUM(l.debit-l.credit),0)::bigint v FROM journal_lines l JOIN journal_entries e ON e.id=l.entry_id WHERE e.company_id=$1 AND e.project_id=$2 AND l.account_code=$3`, [coId, projectId, ACCOUNTS.WIP])).rows[0].v);
}

/** Satılabilir varlıklar ve her birinin piyasa ortalaması. */
export async function sellable(ctx: Ctx, accountId: string) {
  const co = (await ctx.db.query('SELECT id FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId])).rows[0];
  if (!co) throw new DomainError('NO_COMPANY', 'Önce şirket kur', 404);
  await settleCompany(ctx, co.id);
  const now = ctx.now(), day = gameDay(now);
  const inv = (await ctx.db.query(`SELECT sku, qty, value FROM inventory WHERE company_id=$1 AND qty > 0 ORDER BY sku`, [co.id])).rows;
  const goods: any[] = [];
  for (const r of inv) { const k = SKU[r.sku]; if (!k || k.service) continue; const q = saleQuote(k, await soldToday(ctx.db, day, k.id), 1); goods.push({ ref: k.id, title: k.name, unit: k.unit, qty: Number(r.qty), book: Number(r.value), market: q.unit }); }
  const parcels = (await ctx.db.query(
    `SELECT p.id, p.no, p.area_m2, p.zoning, p.asking_price, p.acquired_price, p.district_id, p.city_id FROM parcels p WHERE p.owner_company_id=$1 AND p.status='owned' AND p.owner_type='ozel'
       AND NOT EXISTS (SELECT 1 FROM market_listings m WHERE m.parcel_id=p.id AND m.status='active') AND NOT EXISTS (SELECT 1 FROM auctions a WHERE a.item_type='parcel' AND a.item_ref=p.id AND a.status='active')
       AND NOT EXISTS (SELECT 1 FROM facilities f WHERE f.parcel_id=p.id AND f.status<>'closed') AND NOT EXISTS (SELECT 1 FROM plantings g WHERE g.parcel_id=p.id AND g.status IN ('growing','ready'))
       AND NOT EXISTS (SELECT 1 FROM land_applications x WHERE x.parcel_id=p.id AND x.status='pending')`, [co.id])).rows
    .map((p) => ({ ref: p.id, title: `${districtOf(p.district_id).name} · ${p.no}`, detail: `${Math.round(Number(p.area_m2)).toLocaleString('tr-TR')} m² · ${p.zoning}`, book: Number(p.acquired_price ?? 0), market: Number(p.asking_price) }));
  const projects: any[] = [];
  for (const p of (await ctx.db.query(`SELECT pr.id, pr.name, pr.design, pa.district_id FROM projects pr JOIN parcels pa ON pa.id=pr.parcel_id WHERE pr.company_id=$1 AND pr.status='construction' AND pr.blocked_reason IS NULL
       AND NOT EXISTS (SELECT 1 FROM auctions a WHERE a.item_type='project' AND a.item_ref=pr.id::text AND a.status='active')`, [co.id])).rows) {
    const wip = await wipOf(ctx.db, co.id, p.id);
    const prog = (await ctx.db.query(`SELECT COALESCE(SUM(done_work),0) d, COALESCE(SUM(total_work),1) t FROM wbs_tasks WHERE project_id=$1`, [p.id])).rows[0];
    projects.push({ ref: p.id, title: p.name, detail: `${districtOf(p.district_id).name} · ${p.design?.floors} kat · %${Math.round((Number(prog.d) / Number(prog.t)) * 100)} tamam`, book: wip, market: Math.round(wip * 1.08) });
  }
  const vehicles = (await ctx.db.query(`SELECT * FROM vehicles WHERE company_id=$1 AND status='idle'`, [co.id])).rows.map((v) => { const x = vehicleView(v, day); return { ref: v.id, title: `${x.emoji} ${x.brand} ${x.name} (${x.plate})`, detail: `${x.ageDays} gün · %${Math.round(x.damage * 100)} hasar`, book: x.bookValue, market: x.value }; });
  return { goods, parcels, projects, vehicles, rules: MEZAT, types: MEZAT_TYPES };
}

export async function createAuction(ctx: Ctx, accountId: string, b: any) {
  const type = b?.type as MezatItem;
  if (!MEZAT_TYPES[type]) throw new DomainError('VALIDATION', 'Geçersiz ilan türü');
  const start = b?.startPrice, buyNow = b?.buyNow ?? null, dur = Number(b?.durationMin);
  if (typeof start !== 'number' || !Number.isSafeInteger(start) || start < 10_000) throw new DomainError('INVALID_AMOUNT', 'Başlangıç fiyatı en az 100 ₺');
  if (buyNow !== null && (typeof buyNow !== 'number' || !Number.isSafeInteger(buyNow) || buyNow < start)) throw new DomainError('INVALID_AMOUNT', '"Hemen al" fiyatı başlangıç fiyatından düşük olamaz');
  if (!(MEZAT.durationsMin as readonly number[]).includes(dur)) throw new DomainError('VALIDATION', 'Geçersiz süre');
  const ref = String(b?.ref ?? '');
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const active = Number((await c.query(`SELECT count(*)::int n FROM auctions WHERE seller_company_id=$1 AND status='active'`, [co.id])).rows[0].n);
    if (active >= MEZAT.maxActivePerCompany) throw new DomainError('LIMIT', `Aynı anda en çok ${MEZAT.maxActivePerCompany} ilan açabilirsin`, 409);
    const now = ctx.now(), day = gameDay(now);
    let title = '', detail = '', book = 0, market = 0, qty: number | null = null;
    if (type === 'goods') {
      const k = SKU[ref];
      qty = Math.round(Number(b?.qty) * 1000) / 1000;
      if (!k || k.service || !(qty > 0)) throw new DomainError('VALIDATION', 'Ürün veya miktar geçersiz');
      const have = Number((await c.query('SELECT qty FROM inventory WHERE company_id=$1 AND sku=$2 FOR UPDATE', [co.id, k.id])).rows[0]?.qty ?? 0);
      if (have + 1e-9 < qty) throw new DomainError('INSUFFICIENT_STOCK', 'Stok yetersiz', 409);
      book = await takeInventory(c, co.id, k.id, qty); // mezat süresince emanette
      market = Math.round(saleQuote(k, await soldToday(c, day, k.id), qty).total);
      title = `${qty.toLocaleString('tr-TR')} ${k.unit} ${k.name}`; detail = 'Depodan emanete alındı';
    } else if (type === 'parcel') {
      const p = (await c.query(`SELECT * FROM parcels WHERE id=$1 FOR UPDATE`, [ref])).rows[0];
      if (!p || p.owner_company_id !== co.id || p.status !== 'owned' || p.owner_type !== 'ozel') throw new DomainError('NOT_OWNER', 'Bu parseli satamazsın (boş ve senin olmalı)', 403);
      const busy = await c.query(`SELECT 1 FROM market_listings WHERE parcel_id=$1 AND status='active' UNION ALL SELECT 1 FROM facilities WHERE parcel_id=$1 AND status<>'closed' UNION ALL SELECT 1 FROM plantings WHERE parcel_id=$1 AND status IN ('growing','ready') UNION ALL SELECT 1 FROM land_applications WHERE parcel_id=$1 AND status='pending'`, [p.id]);
      if (busy.rowCount) throw new DomainError('BUSY', 'Parsel pazarda, tesiste, ekili veya başvuruda', 409);
      book = Number(p.acquired_price ?? 0); market = Number(p.asking_price);
      title = `${districtOf(p.district_id).name} · ${p.no}`; detail = `${Math.round(Number(p.area_m2)).toLocaleString('tr-TR')} m² · imar: ${p.zoning}`;
    } else if (type === 'project') {
      const p = (await c.query(`SELECT pr.*, pa.district_id FROM projects pr JOIN parcels pa ON pa.id=pr.parcel_id WHERE pr.id::text=$1 FOR UPDATE OF pr`, [ref])).rows[0];
      if (!p || p.company_id !== co.id) throw new DomainError('NOT_OWNER', 'Bu proje senin değil', 403);
      if (p.status !== 'construction') throw new DomainError('VALIDATION', 'Yalnız inşaatı süren (yarım kalmış) projeler mezata çıkar', 409);
      if (p.blocked_reason) throw new DomainError('VALIDATION', 'Ödenmemiş hakedişi olan proje satılamaz; önce borcu öde', 409);
      book = await wipOf(c, co.id, p.id); market = Math.round(book * 1.08);
      title = `🏗 ${p.name}`; detail = `${districtOf(p.district_id).name} · ${p.design?.floors} kat · yarım kalmış inşaat`;
    } else {
      const v = (await c.query(`SELECT * FROM vehicles WHERE id::text=$1 FOR UPDATE`, [ref])).rows[0];
      if (!v || v.company_id !== co.id || v.status !== 'idle') throw new DomainError('NOT_OWNER', 'Araç senin değil ya da müsait değil', 403);
      const x = vehicleView(v, day);
      book = x.bookValue; market = x.value;
      title = `${x.emoji} ${x.brand} ${x.name}`; detail = `${x.plate} · ${x.ageDays} gün · ${x.km.toLocaleString('tr-TR')} km · %${Math.round(x.damage * 100)} hasar`;
      await c.query(`UPDATE vehicles SET status='auction' WHERE id=$1`, [v.id]);
    }
    const r = await c.query(`INSERT INTO auctions(seller_company_id,item_type,item_ref,qty,title,detail,book_value,market_price,start_price,buy_now,ends_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
      [co.id, type, ref, qty, title, detail, book, market, start, buyNow, new Date(now + dur * 60_000 * ctx.timeFactor)]);
    await feed(c, co.id, 'mezat', `mezata koydu: ${title} (açılış ${fmt(start)})`, now);
    return { id: r.rows[0].id, market, vs: priceVsMarket(start, market) };
  });
}

/** Malı satıcıya geri verir (iptal / süre bitti / devir başarısız). */
async function returnItem(c: Tx, a: any) {
  if (a.item_type === 'goods') await addInventory(c, a.seller_company_id, a.item_ref, Number(a.qty), Number(a.book_value));
  if (a.item_type === 'vehicle') await c.query(`UPDATE vehicles SET status='idle' WHERE id::text=$1 AND status='auction'`, [a.item_ref]);
}
async function refundBid(c: Tx, a: any, coId: string, amount: number, now: number, why: string) {
  await post(c, coId, now, { source: 'mezat-iade', sourceId: `${a.id}:${coId}:${amount}:${now}`, description: `Mezat teklif iadesi (${why}): ${a.title}`, lines: [{ acct: ACCOUNTS.CASH, debit: amount }, { acct: ACCOUNTS.ESCROW, credit: amount }] });
}

export async function placeBid(ctx: Ctx, accountId: string, id: string, amount: unknown, buyNow = false) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const a = (await c.query(`SELECT * FROM auctions WHERE id::text=$1 FOR UPDATE`, [id])).rows[0];
    if (!a || a.status !== 'active') throw new DomainError('CLOSED', 'Mezat açık değil', 409);
    const now = ctx.now();
    if (new Date(a.ends_at).getTime() <= now) throw new DomainError('CLOSED', 'Mezat süresi doldu', 409);
    if (a.seller_company_id === co.id) throw new DomainError('VALIDATION', 'Kendi ilanına teklif veremezsin', 409);
    let amt = buyNow ? Number(a.buy_now) : (amount as number);
    if (buyNow && !a.buy_now) throw new DomainError('VALIDATION', 'Bu ilanda "hemen al" yok', 409);
    if (typeof amt !== 'number' || !Number.isSafeInteger(amt) || amt <= 0) throw new DomainError('INVALID_AMOUNT', 'Geçersiz teklif');
    const min = a.highest_bid ? Math.ceil(Number(a.highest_bid) * (1 + MEZAT.minIncrementPct) / 100) * 100 : Number(a.start_price);
    if (!buyNow && amt < min) throw new DomainError('BID_TOO_LOW', `En az ${fmt(min)} teklif vermelisin`, 409);
    if (a.buy_now && amt >= Number(a.buy_now)) { amt = Number(a.buy_now); buyNow = true; }
    const prevLeader = a.highest_bidder, prevAmt = Number(a.highest_bid ?? 0);
    const own = prevLeader === co.id ? prevAmt : 0; // kendi teklifini artırırken yalnız farkı bağla
    if ((await cashOf(c, co.id)) < amt - own) throw new DomainError('INSUFFICIENT_CASH', 'Teklif için nakit yetersiz (teklif tutarı emanete alınır)', 409);
    if (prevLeader && prevLeader !== co.id) {
      await refundBid(c, a, prevLeader, prevAmt, now, 'teklifin geçildi');
      await c.query(`UPDATE auction_bids SET status='outbid' WHERE auction_id=$1 AND company_id=$2 AND status='leading'`, [a.id, prevLeader]);
      await notify(c, prevLeader, 'dikkat', `⚒ Mezatta teklifin geçildi: ${a.title} — yeni teklif ${fmt(amt)}. Paran iade edildi.`, 'mezat', `outbid-${a.id}-${amt}`);
    }
    await post(c, co.id, now, { source: 'mezat-teklif', sourceId: `${a.id}:${amt}:${now}`, description: `Mezat teklifi (emanet): ${a.title}`, lines: [{ acct: ACCOUNTS.ESCROW, debit: amt - own }, { acct: ACCOUNTS.CASH, credit: amt - own }] });
    await c.query(`UPDATE auction_bids SET status='outbid' WHERE auction_id=$1 AND company_id=$2 AND status='leading'`, [a.id, co.id]);
    await c.query(`INSERT INTO auction_bids(auction_id,company_id,amount,at) VALUES ($1,$2,$3,$4)`, [a.id, co.id, amt, new Date(now)]);
    const left = new Date(a.ends_at).getTime() - now;
    const ends = left < MEZAT.snipeExtendSec * 1000 ? new Date(now + MEZAT.snipeExtendSec * 1000) : new Date(a.ends_at);
    await c.query(`UPDATE auctions SET highest_bid=$2, highest_bidder=$3, bid_count=bid_count+1, ends_at=$4 WHERE id=$1`, [a.id, amt, co.id, ends]);
    await notify(c, a.seller_company_id, 'firsat', `⚒ İlanına teklif geldi: ${a.title} — ${fmt(amt)}`, 'mezat', `bid-${a.id}-${amt}`);
    if (buyNow) {
      const fresh = (await c.query(`SELECT * FROM auctions WHERE id=$1`, [a.id])).rows[0];
      const res = await settle(c, ctx, fresh, now);
      return { ok: true, bought: res === null, reason: res, amount: amt };
    }
    return { ok: true, amount: amt, endsAt: ends.toISOString(), extended: ends.getTime() !== new Date(a.ends_at).getTime() };
  });
}

/** Devir: para emanetten satıcıya (komisyon düşülerek), varlık alıcıya. Hata metni dönerse devir yapılmaz, para iade edilir. */
async function settle(c: Tx, ctx: Ctx, a: any, now: number): Promise<string | null> {
  const buyer = a.highest_bidder, price = Number(a.highest_bid), seller = a.seller_company_id;
  const [first, second] = [buyer, seller].sort();
  await c.query('SELECT id FROM companies WHERE id=$1 FOR UPDATE', [first]);
  await c.query('SELECT id FROM companies WHERE id=$1 FOR UPDATE', [second]);
  const bco = (await c.query('SELECT * FROM companies WHERE id=$1', [buyer])).rows[0];
  let fail: string | null = null;
  let assetAcct: string = ACCOUNTS.GOODS, projectId: string | null = null;
  if (a.item_type === 'parcel' || a.item_type === 'project') {
    const pid = a.item_type === 'parcel' ? a.item_ref : (await c.query('SELECT parcel_id FROM projects WHERE id::text=$1', [a.item_ref])).rows[0]?.parcel_id;
    const p = (await c.query('SELECT * FROM parcels WHERE id=$1 FOR UPDATE', [pid])).rows[0];
    const country = countryOfCity(p.city_id).code;
    if (!(await branchOf(c, buyer, country))) fail = `Alıcının ${COUNTRY[country].name} şubesi yok`;
    if (!fail && a.item_type === 'project') {
      const u = await branchUsage(c, bco, country);
      if (u.projects >= u.limits.projects) fail = 'Alıcının proje sınırı dolu';
      const pr = (await c.query('SELECT * FROM projects WHERE id::text=$1 FOR UPDATE', [a.item_ref])).rows[0];
      if (!fail && (pr.status !== 'construction' || pr.blocked_reason)) fail = 'Proje artık devredilebilir durumda değil (tamamlandı veya hakediş borcu var)';
      projectId = pr.id;
    }
    assetAcct = a.item_type === 'parcel' ? ACCOUNTS.LAND : ACCOUNTS.WIP;
    if (!fail && a.item_type === 'parcel' && (p.owner_company_id !== seller || p.status !== 'owned')) fail = 'Parsel artık satıcıda değil';
  }
  if (a.item_type === 'vehicle') assetAcct = ACCOUNTS.VEHICLES;
  if (fail) {
    await refundBid(c, a, buyer, price, now, 'devir yapılamadı');
    await returnItem(c, a);
    await c.query(`UPDATE auctions SET status='failed', fail_reason=$2, closed_at=$3 WHERE id=$1`, [a.id, fail, new Date(now)]);
    await c.query(`UPDATE auction_bids SET status='refunded' WHERE auction_id=$1 AND status='leading'`, [a.id]);
    for (const x of [buyer, seller]) await notify(c, x, 'dikkat', `⚒ Mezat devri yapılamadı: ${a.title} — ${fail}. Para iade edildi.`, 'mezat', `fail-${a.id}`);
    return fail;
  }
  const fee = Math.round(price * MEZAT.feePct);
  const book = a.item_type === 'project' ? await wipOf(c, seller, projectId!) : Number(a.book_value);
  // alıcı: emanet → varlık
  await post(c, buyer, now, { source: 'mezat-alis', sourceId: a.id, projectId, description: `Mezattan alındı: ${a.title}`, lines: [{ acct: assetAcct as any, debit: price }, { acct: ACCOUNTS.ESCROW, credit: price }] });
  // satıcı: nakit + komisyon; varlık çıkışı; kâr/zarar
  const lines: any[] = [{ acct: ACCOUNTS.CASH, debit: price - fee }, { acct: ACCOUNTS.COMMISSION, debit: fee }];
  if (a.item_type === 'goods') lines.push({ acct: ACCOUNTS.GOODS_REVENUE, credit: price }, { acct: ACCOUNTS.GOODS_COGS, debit: book }, { acct: ACCOUNTS.GOODS, credit: book });
  else {
    lines.push({ acct: assetAcct, credit: book });
    const gain = price - book;
    if (gain > 0) lines.push({ acct: ACCOUNTS.ASSET_GAIN, credit: gain }); else if (gain < 0) lines.push({ acct: ACCOUNTS.ASSET_GAIN, debit: -gain });
  }
  if (a.item_type === 'goods') {
    // satıcı defterinde mal emanetteyken de GOODS hesabındaydı: çıkışı yukarıda yapıldı
  }
  await post(c, seller, now, { source: 'mezat-satis', sourceId: a.id, projectId, description: `Mezatta satıldı: ${a.title} (komisyon %${MEZAT.feePct * 100})`, lines });
  // varlık devri
  if (a.item_type === 'goods') await addInventory(c, buyer, a.item_ref, Number(a.qty), price);
  if (a.item_type === 'parcel') await c.query(`UPDATE parcels SET owner_company_id=$2, acquired_price=$3, version=version+1 WHERE id=$1`, [a.item_ref, buyer, price]);
  if (a.item_type === 'project') {
    await c.query(`UPDATE projects SET company_id=$2, version=version+1 WHERE id=$1`, [projectId, buyer]);
    await c.query(`UPDATE parcels SET owner_company_id=$2, acquired_price=$3, version=version+1 WHERE id=(SELECT parcel_id FROM projects WHERE id=$1)`, [projectId, buyer, price]);
  }
  if (a.item_type === 'vehicle') await c.query(`UPDATE vehicles SET company_id=$2, status='idle', book_value=$3, kasko=false WHERE id::text=$1`, [a.item_ref, buyer, price]);
  await c.query(`UPDATE auctions SET status='sold', final_price=$2, buyer_company_id=$3, closed_at=$4 WHERE id=$1`, [a.id, price, buyer, new Date(now)]);
  await c.query(`UPDATE auction_bids SET status='won' WHERE auction_id=$1 AND status='leading'`, [a.id]);
  await feed(c, buyer, 'mezat', `mezatta satın aldı: ${a.title} (${fmt(price)})`, now);
  await notify(c, buyer, 'firsat', `⚒ Mezatı kazandın: ${a.title} — ${fmt(price)}`, 'mezat', `won-${a.id}`);
  await notify(c, seller, 'firsat', `⚒ İlanın satıldı: ${a.title} — ${fmt(price)} (komisyon ${fmt(fee)})`, 'mezat', `sold-${a.id}`);
  return null;
}

export async function cancelAuction(ctx: Ctx, accountId: string, id: string) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const a = (await c.query(`SELECT * FROM auctions WHERE id::text=$1 AND seller_company_id=$2 FOR UPDATE`, [id, co.id])).rows[0];
    if (!a || a.status !== 'active') throw new DomainError('NOT_FOUND', 'Açık ilan bulunamadı', 404);
    if (a.bid_count > 0) throw new DomainError('HAS_BIDS', 'Teklif almış ilan geri çekilemez', 409);
    await returnItem(c, a);
    await c.query(`UPDATE auctions SET status='cancelled', closed_at=$2 WHERE id=$1`, [a.id, new Date(ctx.now())]);
    return { ok: true };
  });
}

/** Worker: süresi dolan mezatları kapatır. */
export async function closeAuctions(ctx: Ctx) {
  const now = ctx.now();
  const due = (await ctx.db.query(`SELECT id FROM auctions WHERE status='active' AND ends_at <= $1 ORDER BY ends_at LIMIT 500`, [new Date(now)])).rows;
  for (const { id } of due) {
    await withTx(ctx.db, async (c) => {
      const a = (await c.query(`SELECT * FROM auctions WHERE id=$1 FOR UPDATE`, [id])).rows[0];
      if (!a || a.status !== 'active' || new Date(a.ends_at).getTime() > now) return;
      if (a.highest_bidder) { await settle(c, ctx, a, now); return; }
      await returnItem(c, a);
      await c.query(`UPDATE auctions SET status='expired', closed_at=$2 WHERE id=$1`, [a.id, new Date(now)]);
      await notify(c, a.seller_company_id, 'bilgi', `⚒ Mezat teklifsiz bitti: ${a.title}. Varlık sana geri döndü.`, 'mezat', `exp-${a.id}`);
    });
  }
}

export async function mezatOverview(ctx: Ctx, accountId: string, q: { type?: string; search?: string; sort?: string }) {
  const co = (await ctx.db.query('SELECT id FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId])).rows[0];
  if (!co) throw new DomainError('NO_COMPANY', 'Önce şirket kur', 404);
  await closeAuctions(ctx);
  const params: unknown[] = [co.id];
  let where = `a.status='active'`;
  if (q.type && MEZAT_TYPES[q.type as MezatItem]) { params.push(q.type); where += ` AND a.item_type=$${params.length}`; }
  if (q.search) { params.push(`%${String(q.search).slice(0, 40).replace(/[%_]/g, '')}%`); where += ` AND a.title ILIKE $${params.length}`; }
  const order = q.sort === 'ucuz' ? 'COALESCE(a.highest_bid,a.start_price) ASC' : q.sort === 'pahali' ? 'COALESCE(a.highest_bid,a.start_price) DESC' : q.sort === 'firsat' ? '(COALESCE(a.highest_bid,a.start_price)::numeric / NULLIF(a.market_price,0)) ASC' : 'a.ends_at ASC';
  const rows = (await ctx.db.query(
    `SELECT a.*, s.name seller_name, s.color seller_color, hb.name leader_name, (a.seller_company_id=$1) mine, (a.highest_bidder=$1) leading,
            EXISTS (SELECT 1 FROM auction_bids b WHERE b.auction_id=a.id AND b.company_id=$1) bid_by_me
     FROM auctions a JOIN companies s ON s.id=a.seller_company_id LEFT JOIN companies hb ON hb.id=a.highest_bidder WHERE ${where} ORDER BY ${order} LIMIT 200`, params)).rows;
  const view = (a: any) => {
    const cur = Number(a.highest_bid ?? a.start_price);
    return { ...a, current: cur, minNext: a.highest_bid ? Math.ceil(Number(a.highest_bid) * (1 + MEZAT.minIncrementPct) / 100) * 100 : Number(a.start_price), vs: priceVsMarket(cur, Number(a.market_price)), typeName: MEZAT_TYPES[a.item_type as MezatItem].name, emoji: MEZAT_TYPES[a.item_type as MezatItem].emoji };
  };
  const mineAll = (await ctx.db.query(`SELECT a.*, hb.name leader_name, bb.name buyer_name FROM auctions a LEFT JOIN companies hb ON hb.id=a.highest_bidder LEFT JOIN companies bb ON bb.id=a.buyer_company_id WHERE a.seller_company_id=$1 ORDER BY a.created_at DESC LIMIT 40`, [co.id])).rows.map(view);
  const myBids = (await ctx.db.query(`SELECT DISTINCT ON (a.id) a.*, b.amount my_amount, b.status my_status FROM auction_bids b JOIN auctions a ON a.id=b.auction_id WHERE b.company_id=$1 ORDER BY a.id, b.amount DESC LIMIT 60`, [co.id])).rows.map(view);
  const history = (await ctx.db.query(`SELECT a.item_type, a.title, a.final_price, a.market_price, a.closed_at, s.name seller_name, b.name buyer_name FROM auctions a JOIN companies s ON s.id=a.seller_company_id LEFT JOIN companies b ON b.id=a.buyer_company_id WHERE a.status='sold' ORDER BY a.closed_at DESC LIMIT 40`)).rows
    .map((h: any) => ({ ...h, vs: priceVsMarket(Number(h.final_price), Number(h.market_price)) }));
  const avgByType = (await ctx.db.query(`SELECT item_type, count(*)::int n, avg(final_price::numeric / NULLIF(market_price,0)) r FROM auctions WHERE status='sold' AND market_price > 0 GROUP BY 1`)).rows;
  const escrow = await balance(ctx.db as any, co.id, ACCOUNTS.ESCROW);
  return { open: rows.map(view), mine: mineAll, myBids, history, avgByType, escrow, rules: MEZAT, types: MEZAT_TYPES, serverTime: new Date(ctx.now()).toISOString() };
}
