/**
 * A6: 30 ülke, şube açma (ülke bazlı itibar ve başlangıç limitleri) ve kamu ihaleleri.
 */
import { feed } from './worldfeed';
import {
  ACCOUNTS, COUNTRIES, COUNTRY, DomainError, TENDER, bidValidity, openTendersFor, bondOf, branchLimits, cityOfCountry, contractCostFactor, makeTender,
} from '@mge/domain';
import { WORLD_ID, withTx, type Tx } from './db';
import { cashOf, post } from './ledger';
import { branchUsage, companyOf, settleCompany, staffSkill, type Ctx } from './game';

// ---------------- ülkeler ve şubeler ----------------
export async function countriesOverview(ctx: Ctx, accountId: string) {
  const c = await ctx.db.connect();
  try {
    const co = await companyOf(c as any, accountId);
    const branches = new Map((await c.query('SELECT * FROM branches WHERE company_id=$1', [co.id])).rows.map((b) => [b.country_code, b]));
    const open = new Map((await c.query(`SELECT country_code, count(*)::int n FROM tenders WHERE status='open' GROUP BY 1`)).rows.map((r) => [r.country_code, r.n]));
    const rivals = new Map((await c.query(`SELECT country_code, count(*)::int n FROM branches GROUP BY 1`)).rows.map((r) => [r.country_code, r.n]));
    const out: any[] = [];
    for (const k of COUNTRIES) {
      const b = branches.get(k.code);
      const usage = b ? await branchUsage(c as any, co, k.code) : null;
      const req = k.openRequirement;
      out.push({
        code: k.code, name: k.name, flag: k.flag, core: k.core, region: k.region, currency: k.currency, fx: k.fx, lat: k.lat, lon: k.lon, city: k.city, cityId: cityOfCountry(k.code).id,
        priceIndex: k.priceIndex, buildIndex: k.buildIndex, taxRate: k.taxRate, loanRateAnnual: k.loanRateAnnual, tier: k.tier, requirement: req,
        branch: b ? { reputation: b.reputation, delivered: b.delivered, openedAt: b.opened_at, projects: usage!.projects, facilities: usage!.facilities, limits: usage!.limits } : null,
        eligible: !b && co.delivered_projects >= req.deliveredProjects && co.reputation >= req.reputation,
        openTenders: open.get(k.code) ?? 0, companies: rivals.get(k.code) ?? 0, isHome: k.code === co.home_country,
        startLimits: branchLimits(false, 0),
      });
    }
    return { countries: out, company: { reputation: co.reputation, delivered: co.delivered_projects } };
  } finally { c.release(); }
}

export async function openBranch(ctx: Ctx, accountId: string, code: unknown) {
  const k = COUNTRY[String(code)];
  if (!k) throw new DomainError('VALIDATION', 'Geçersiz ülke');
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const ex = await c.query('SELECT 1 FROM branches WHERE company_id=$1 AND country_code=$2', [co.id, k.code]);
    if (ex.rowCount) throw new DomainError('BRANCH_EXISTS', 'Bu ülkede zaten şuben var', 409);
    const r = k.openRequirement;
    if (co.delivered_projects < r.deliveredProjects || co.reputation < r.reputation)
      throw new DomainError('REQUIREMENTS', `${k.name} için ${r.deliveredProjects} teslim edilmiş proje ve ${r.reputation} itibar gerekir (sende ${co.delivered_projects} / ${co.reputation})`, 403);
    if ((await cashOf(c, co.id)) < r.fee) throw new DomainError('INSUFFICIENT_CASH', 'Şube açılış bedeli için nakit yetersiz', 409);
    if (r.fee > 0) await post(c, co.id, ctx.now(), { source: 'branch-open', sourceId: k.code, description: `${k.flag} ${k.name} şubesi açılışı (lisans, ofis, hukuk)`, lines: [{ acct: ACCOUNTS.BRANCH_FEE, debit: r.fee }, { acct: ACCOUNTS.CASH, credit: r.fee }] });
    await c.query('INSERT INTO branches(company_id,country_code,reputation,delivered) VALUES ($1,$2,50,0)', [co.id, k.code]);
    return { country: k.code, limits: branchLimits(false, 0) };
  });
}

// ---------------- ihaleler: dünya süreçleri (worker) ----------------
/** Her ülkede açık ihale sayısını hedefte tutar. Sıra numarası deterministik ihale üretir. */
export async function ensureTenders(ctx: Ctx) {
  const now = ctx.now();
  const counts = new Map((await ctx.db.query(`SELECT country_code, count(*)::int n FROM tenders WHERE status='open' GROUP BY 1`)).rows.map((r) => [r.country_code, r.n]));
  for (const k of COUNTRIES) {
    const need = openTendersFor(k.code) - (counts.get(k.code) ?? 0);
    if (need <= 0) continue;
    await withTx(ctx.db, async (c) => {
      const max = Number((await c.query('SELECT COALESCE(max(seq),0) m FROM tenders WHERE world_id=$1 AND country_code=$2', [WORLD_ID, k.code])).rows[0].m);
      for (let i = 1; i <= need; i++) {
        const t = makeTender(k.code, max + i);
        // ilk dolumda kapanış saatleri kademeli olsun ki ihaleler aynı anda bitmesin
        const close = now + Math.round(TENDER.biddingMin * 60_000 * ctx.timeFactor * (max === 0 ? i / need : 1));
        await c.query(
          `INSERT INTO tenders(id,world_id,country_code,seq,type_id,name,category,estimate,real_cost,duration_ms,min_reputation,min_delivered,opens_at,closes_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) ON CONFLICT DO NOTHING`,
          [t.id, WORLD_ID, k.code, t.seq, t.typeId, t.name, t.category, t.estimate, t.realCost, Math.round(t.durationMin * 60_000 * ctx.timeFactor), t.minReputation, t.minDelivered, new Date(now), new Date(close)]);
      }
    });
  }
}

/** Süresi dolan ihaleleri sonuçlandırır: en düşük geçerli teklif kazanır; kaybedenlerin teminatı iade edilir. */
export async function closeTenders(ctx: Ctx) {
  const now = ctx.now();
  // teklifsiz iptal olan eski ihaleleri temizle (2.000+ açık ihale tablo şişirmesin)
  if (Math.floor(now / 60_000) % 10 === 0) await ctx.db.query(`DELETE FROM tenders t WHERE t.status='cancelled' AND t.closes_at < $1 AND NOT EXISTS (SELECT 1 FROM tender_bids b WHERE b.tender_id=t.id)`, [new Date(now - 6 * 3_600_000)]);
  const due = (await ctx.db.query(`SELECT id FROM tenders WHERE status='open' AND closes_at <= $1 ORDER BY closes_at LIMIT 3000`, [new Date(now)])).rows;
  for (const { id } of due) {
    await withTx(ctx.db, async (c) => {
      // Kilit sırası diğer işlemlerle aynı: önce teklif veren şirketler (id sırasıyla), sonra ihale.
      const pre = (await c.query(`SELECT company_id FROM tender_bids WHERE tender_id=$1`, [id])).rows;
      const ids = [...new Set(pre.map((b) => b.company_id as string))].sort();
      if (ids.length) await c.query('SELECT id FROM companies WHERE id = ANY($1) ORDER BY id FOR UPDATE', [ids]);
      const t = (await c.query(`SELECT * FROM tenders WHERE id=$1 AND status='open' FOR UPDATE SKIP LOCKED`, [id])).rows[0];
      if (!t) return;
      const bids = (await c.query(`SELECT * FROM tender_bids WHERE tender_id=$1 AND status='pending' ORDER BY amount, updated_at, company_id`, [t.id])).rows;
      const valid = bids.filter((b) => bidValidity(Number(b.amount), Number(t.estimate)) === 'ok');
      const winner = valid[0];
      const at = new Date(t.closes_at).getTime();
      for (const b of bids) {
        const won = winner && b.company_id === winner.company_id;
        const status = won ? 'won' : valid.includes(b) ? 'lost' : 'invalid';
        await c.query('UPDATE tender_bids SET status=$3 WHERE tender_id=$1 AND company_id=$2', [t.id, b.company_id, status]);
        if (!won && Number(b.bond) > 0)
          await post(c, b.company_id, at, { source: 'bond-refund', sourceId: t.id, description: `${t.name}: geçici teminat iadesi`, lines: [{ acct: ACCOUNTS.CASH, debit: Number(b.bond) }, { acct: ACCOUNTS.BOND, credit: Number(b.bond) }] });
        const msg = won ? `${t.name} ihalesini kazandın! Teklifin: ${Math.round(Number(b.amount) / 100).toLocaleString('tr-TR')} ₺. İş başladı.`
          : status === 'invalid' ? `${t.name}: teklifin ${Number(b.amount) < Number(t.estimate) * TENDER.lowLimit ? 'aşırı düşük' : 'yaklaşık maliyetin üstünde'} bulunarak elendi.`
          : `${t.name} ihalesini kaybettin. Kazanan teklif: ${Math.round(Number(winner.amount) / 100).toLocaleString('tr-TR')} ₺.`;
        await c.query('INSERT INTO notifications(company_id,severity,message,ref,dedupe_key) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING', [b.company_id, won ? 'firsat' : 'bilgi', msg, 'tenders', `tender-${t.id}`]);
      }
      if (!winner) {
        await c.query(`UPDATE tenders SET status='cancelled', bid_count=$2 WHERE id=$1`, [t.id, bids.length]);
        return;
      }
      const site = await staffSkill(c, winner.company_id, 'santiye');
      const contractCost = Math.round(Number(t.real_cost) * contractCostFactor(site));
      await c.query(`UPDATE tenders SET status='awarded', winner_company_id=$2, winning_bid=$3, contract_cost=$4, started_at=$5, bid_count=$6 WHERE id=$1`,
        [t.id, winner.company_id, winner.amount, contractCost, new Date(at), bids.length]);
      await feed(c, winner.company_id, 'ihale', `"${t.name}" ihalesini ${bids.length} teklif arasından kazandı (${Math.round(Number(winner.amount) / 100).toLocaleString('tr-TR')} ₺)`, at);
    });
  }
}

// ---------------- ihaleler: oyuncu işlemleri ----------------
export async function tendersOverview(ctx: Ctx, accountId: string, country?: string, opts: { category?: string; q?: string; sort?: string } = {}) {
  const r = await ctx.db.query('SELECT id FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId]);
  if (!r.rowCount) throw new DomainError('NO_COMPANY', 'Önce şirket kur', 404);
  const coId = r.rows[0].id;
  await settleCompany(ctx, coId);
  const now = ctx.now();
  const params: unknown[] = [coId];
  let where = country && COUNTRY[country] ? (params.push(country), `AND t.country_code=$${params.length}`) : '';
  if (opts.category) { params.push(String(opts.category).slice(0, 60)); where += ` AND t.category=$${params.length}`; }
  if (opts.q) { params.push(`%${String(opts.q).slice(0, 40).replace(/[%_]/g, '')}%`); where += ` AND t.name ILIKE $${params.length}`; }
  const order = opts.sort === 'buyuk' ? 't.estimate DESC' : opts.sort === 'kucuk' ? 't.estimate ASC' : 't.closes_at';
  const open = (await ctx.db.query(
    `SELECT t.id,t.country_code,t.name,t.category,t.estimate,t.duration_ms,t.min_reputation,t.min_delivered,t.opens_at,t.closes_at,
            (SELECT count(*)::int FROM tender_bids b WHERE b.tender_id=t.id AND b.status='pending') bids,
            mb.amount my_bid, mb.bond my_bond
     FROM tenders t LEFT JOIN tender_bids mb ON mb.tender_id=t.id AND mb.company_id=$1 AND mb.status='pending'
     WHERE t.status='open' ${where} ORDER BY ${order} LIMIT 300`, params)).rows;
  const facets = (await ctx.db.query(`SELECT country_code, category, count(*)::int n FROM tenders WHERE status='open' GROUP BY 1,2`)).rows;
  const mine = (await ctx.db.query(
    `SELECT id,country_code,name,category,winning_bid,contract_cost,started_at,duration_ms,progress,revenue_paid,cost_paid,status,completed_at
     FROM tenders WHERE winner_company_id=$1 ORDER BY started_at DESC LIMIT 50`, [coId])).rows;
  const results = (await ctx.db.query(
    `SELECT t.id,t.country_code,t.name,t.estimate,t.winning_bid,t.bid_count,t.status,t.closes_at,c.name winner_name,
            (SELECT status FROM tender_bids b WHERE b.tender_id=t.id AND b.company_id=$1) my_status,
            (SELECT amount FROM tender_bids b WHERE b.tender_id=t.id AND b.company_id=$1) my_amount
     FROM tenders t LEFT JOIN companies c ON c.id=t.winner_company_id
     WHERE t.status IN ('awarded','completed','cancelled') ORDER BY t.closes_at DESC LIMIT 30`, [coId])).rows;
  const branches = (await ctx.db.query('SELECT country_code FROM branches WHERE company_id=$1', [coId])).rows.map((b) => b.country_code);
  // Gerçek maliyet gizlidir: istemciye hiçbir zaman gönderilmez; kazanana sözleşme maliyeti ancak iş başladıktan sonra gösterilir.
  return { open, mine: mine.map((m) => ({ ...m, contract_cost: m.contract_cost })), results, branches, rules: TENDER, facets, totalOpen: facets.reduce((a: number, f: any) => a + f.n, 0), serverTime: new Date(now).toISOString() };
}

export async function submitBid(ctx: Ctx, accountId: string, tenderId: string, amount: unknown) {
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount <= 0) throw new DomainError('INVALID_AMOUNT', 'Geçersiz teklif');
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const t = (await c.query('SELECT * FROM tenders WHERE id=$1 FOR UPDATE', [tenderId])).rows[0];
    if (!t) throw new DomainError('NOT_FOUND', 'İhale bulunamadı', 404);
    const now = ctx.now();
    if (t.status !== 'open' || new Date(t.closes_at).getTime() <= now) throw new DomainError('TENDER_CLOSED', 'Teklif süresi doldu', 409);
    const br = (await c.query('SELECT * FROM branches WHERE company_id=$1 AND country_code=$2', [co.id, t.country_code])).rows[0];
    if (!br) throw new DomainError('BRANCH_REQUIRED', `${COUNTRY[t.country_code].name} ihalelerine girmek için o ülkede şuben olmalı`, 403);
    if (br.reputation < t.min_reputation) throw new DomainError('REQUIREMENTS', `Bu ihale için ülkede en az ${t.min_reputation} itibar gerekir (sende ${br.reputation})`, 403);
    if (co.delivered_projects < t.min_delivered) throw new DomainError('REQUIREMENTS', `Bu ihale için en az ${t.min_delivered} iş deneyimi (teslim) gerekir`, 403);
    const bond = bondOf(amount);
    const prev = (await c.query(`SELECT * FROM tender_bids WHERE tender_id=$1 AND company_id=$2 FOR UPDATE`, [t.id, co.id])).rows[0];
    const prevBond = prev && prev.status === 'pending' ? Number(prev.bond) : 0;
    const diff = bond - prevBond;
    if (diff > 0 && (await cashOf(c, co.id)) < diff) throw new DomainError('INSUFFICIENT_CASH', 'Geçici teminat için nakit yetersiz', 409);
    if (diff > 0) await post(c, co.id, now, { source: 'bond', sourceId: `${t.id}:${now}`, description: `${t.name}: geçici teminat (%${TENDER.bondPct * 100})`, lines: [{ acct: ACCOUNTS.BOND, debit: diff }, { acct: ACCOUNTS.CASH, credit: diff }] });
    if (diff < 0) await post(c, co.id, now, { source: 'bond-adjust', sourceId: `${t.id}:${now}`, description: `${t.name}: teminat farkı iadesi`, lines: [{ acct: ACCOUNTS.CASH, debit: -diff }, { acct: ACCOUNTS.BOND, credit: -diff }] });
    await c.query(
      `INSERT INTO tender_bids(tender_id,company_id,amount,bond,status) VALUES ($1,$2,$3,$4,'pending')
       ON CONFLICT (tender_id,company_id) DO UPDATE SET amount=EXCLUDED.amount, bond=EXCLUDED.bond, status='pending', updated_at=now()`,
      [t.id, co.id, amount, bond]);
    const v = bidValidity(amount, Number(t.estimate));
    return { amount, bond, warning: v === 'low' ? 'Teklifin aşırı düşük sınırın altında; açılışta elenir.' : v === 'high' ? 'Teklifin yaklaşık maliyetin %110’unu aşıyor; açılışta elenir.' : null };
  });
}

export async function withdrawBid(ctx: Ctx, accountId: string, tenderId: string) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const t = (await c.query('SELECT * FROM tenders WHERE id=$1 FOR UPDATE', [tenderId])).rows[0];
    if (!t || t.status !== 'open' || new Date(t.closes_at).getTime() <= ctx.now()) throw new DomainError('TENDER_CLOSED', 'Teklif süresi doldu', 409);
    const b = (await c.query(`SELECT * FROM tender_bids WHERE tender_id=$1 AND company_id=$2 AND status='pending' FOR UPDATE`, [t.id, co.id])).rows[0];
    if (!b) throw new DomainError('NOT_FOUND', 'Teklifin yok', 404);
    if (Number(b.bond) > 0) await post(c, co.id, ctx.now(), { source: 'bond-refund', sourceId: `${t.id}:w:${ctx.now()}`, description: `${t.name}: teklif geri çekildi, teminat iadesi`, lines: [{ acct: ACCOUNTS.CASH, debit: Number(b.bond) }, { acct: ACCOUNTS.BOND, credit: Number(b.bond) }] });
    await c.query(`UPDATE tender_bids SET status='withdrawn', bond=0, updated_at=now() WHERE tender_id=$1 AND company_id=$2`, [t.id, co.id]);
    return { withdrawn: true };
  });
}

export type { Tx };
