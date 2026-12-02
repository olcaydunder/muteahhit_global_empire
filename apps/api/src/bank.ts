/**
 * Bankalar ve yatırım: kredi puanı ekranı, banka teklifleri, vadeli kredi kullandırımı, krediye özel erken ödeme, altın alım-satımı.
 * Tutar, faiz, vade ve fiyatlar sunucuda hesaplanır; istemci yalnız niyet gönderir.
 */
import { fxCountry } from './newsfx';
import {
  ACCOUNTS, BANK, BANKS, CREDIT, DomainError, GOLD, SCORE_RULES, SCORE_TEXT, TIME, bankQuote, gameDay, goldBuy, goldMid, goldSell, loanPlan, scoreBand,
} from '@mge/domain';
import { WORLD_ID, withTx, type Tx } from './db';
import { balances, cashOf, post, statements } from './ledger';
import { adjustScore } from './bankcore';
import { companyOf, idem, settleCompany, type Ctx } from './game';

async function profile(c: Tx | any, co: any) {
  const st = statements(await balances(c, co.id));
  const q = async (sql: string) => Number((await c.query(sql, [co.id])).rows[0].n);
  const hasAgri = (await q(`SELECT count(*)::int n FROM parcels WHERE owner_company_id=$1 AND zoning='tarim'`)) > 0;
  const hasFacility = (await q(`SELECT count(*)::int n FROM facilities WHERE company_id=$1 AND status<>'closed'`)) > 0;
  const tendersWon = await q(`SELECT count(*)::int n FROM tenders WHERE winner_company_id=$1`);
  const byBank = new Map<string, number>((await c.query(`SELECT bank_id, COALESCE(SUM(outstanding),0)::bigint v FROM loans WHERE company_id=$1 AND status<>'closed' GROUP BY 1`, [co.id])).rows.map((r: any) => [r.bank_id, Number(r.v)]));
  return { st, hasAgri, hasFacility, tendersWon, byBank };
}
const quoteFor = (b: (typeof BANKS)[number], co: any, pf: Awaited<ReturnType<typeof profile>>) => {
  const q = bankQuote(b, { score: co.credit_score, netWorth: pf.st.netWorth, creditMult: Number(co.credit_mult), hasAgri: pf.hasAgri, hasFacility: pf.hasFacility, tendersWon: pf.tendersWon, delivered: co.delivered_projects, outstandingThisBank: pf.byBank.get(b.id) ?? 0 });
  const dr = fxCountry('TR').rate / 100; // haber etkisi: merkez bankası kararları yeni kredilerin faizini değiştirir
  return dr ? { ...q, rate: Math.max(0.01, Math.round((q.rate + dr) * 10000) / 10000), newsRate: dr } : q;
};

export async function financeOverview(ctx: Ctx, accountId: string) {
  const co0 = (await ctx.db.query('SELECT id FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId])).rows[0];
  if (!co0) throw new DomainError('NO_COMPANY', 'Önce şirket kur', 404);
  await settleCompany(ctx, co0.id);
  const now = ctx.now();
  const co = (await ctx.db.query('SELECT * FROM companies WHERE id=$1', [co0.id])).rows[0];
  const pf = await profile(ctx.db, co);
  const today = gameDay(now);
  const loans = (await ctx.db.query(`SELECT * FROM loans WHERE company_id=$1 ORDER BY (status='active') DESC, drawn_at DESC LIMIT 40`, [co.id])).rows.map((l: any) => {
    const b = BANK[l.bank_id];
    return {
      id: l.id, bankId: l.bank_id, bank: b?.name ?? 'Banka', color: b?.color, principal: Number(l.principal), outstanding: Number(l.outstanding), overdue: Number(l.overdue), missed: l.missed,
      rate: Number(l.annual_rate), termDays: l.term_days, dueDay: l.due_day, daysLeft: l.due_day ? Math.max(0, l.due_day - today) : null, status: l.status, revolving: !l.term_days,
      nextInstallment: l.term_days && l.status === 'active' ? Math.min(Number(l.daily_principal), Number(l.outstanding)) + Math.round((Number(l.outstanding) * Number(l.annual_rate)) / 365) : null,
      earlyPct: l.term_days ? b?.earlyPct ?? 0 : 0, drawnAt: l.drawn_at,
    };
  });
  const events = (await ctx.db.query('SELECT at, delta, reason, count, score_after FROM credit_events WHERE company_id=$1 ORDER BY at DESC, id DESC LIMIT 40', [co.id])).rows.map((e: any) => ({ ...e, text: SCORE_TEXT[e.reason] ?? e.reason }));
  const hist = (await ctx.db.query(`SELECT date_trunc('hour', at) h, (array_agg(score_after ORDER BY id DESC))[1] s FROM credit_events WHERE company_id=$1 GROUP BY 1 ORDER BY 1 DESC LIMIT 72`, [co.id])).rows.reverse().map((r: any) => ({ at: r.h, score: r.s }));
  const g = (await ctx.db.query('SELECT grams, cost FROM gold_holdings WHERE company_id=$1', [co.id])).rows[0];
  const mid = goldMid(now, TIME.worldEpochUtc);
  const chart = Array.from({ length: 49 }, (_, i) => { const t = now - (48 - i) * 3_600_000; return { at: new Date(t).toISOString(), price: goldMid(t, TIME.worldEpochUtc) }; });
  const grams = g ? Number(g.grams) : 0, cost = g ? Number(g.cost) : 0;
  const trades = (await ctx.db.query('SELECT side, grams, price, total, at FROM gold_trades WHERE company_id=$1 ORDER BY at DESC LIMIT 12', [co.id])).rows;
  return {
    score: co.credit_score, band: scoreBand(co.credit_score), floor: CREDIT.floor, max: CREDIT.max, rules: SCORE_RULES, ruleText: SCORE_TEXT,
    events, history: hist, netWorth: pf.st.netWorth, cash: await cashOf(ctx.db as any, co.id),
    banks: BANKS.map((b) => ({ ...b, quote: quoteFor(b, co, pf), outstanding: pf.byBank.get(b.id) ?? 0 })),
    loans, gold: { mid, buy: goldBuy(mid), sell: goldSell(mid), spread: GOLD.spread, grams, cost, value: Math.round(grams * goldSell(mid)), chart, trades },
    serverTime: new Date(now).toISOString(),
  };
}

export async function drawBankLoan(ctx: Ctx, accountId: string, b: any, idemKey?: string) {
  const bank = BANK[String(b?.bankId)];
  if (!bank) throw new DomainError('VALIDATION', 'Banka seçilmedi');
  const term = Number(b?.termDays);
  if (!bank.terms.includes(term)) throw new DomainError('VALIDATION', 'Bu bankada böyle bir vade yok');
  const amount = b?.amount;
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 100_000) throw new DomainError('INVALID_AMOUNT', 'En az 1.000 ₺ kredi çekilebilir');
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    return idem(c, co.id, 'bank-loan', idemKey, { bankId: bank.id, term, amount }, async () => {
      const q = quoteFor(bank, co, await profile(c, co));
      if (q.reasons.length && !(q.reasons.length === 1 && q.reasons[0].includes('limit'))) throw new DomainError('CREDIT_DENIED', q.reasons.join(' · '), 409);
      if (amount > q.available) throw new DomainError('CREDIT_LIMIT', `Bu bankadaki kullanılabilir limitin ${Math.round(q.available / 100).toLocaleString('tr-TR')} ₺`, 409);
      const now = ctx.now();
      const day = gameDay(now);
      const plan = loanPlan(amount, q.rate, term, bank.feePct);
      const r = await c.query(
        `INSERT INTO loans(company_id,principal,outstanding,annual_rate,last_accrued_day,bank_id,term_days,start_day,due_day,daily_principal,fee,paid_through_day)
         VALUES ($1,$2,$2,$3,$4,$5,$6,$4,$7,$8,$9,$4) RETURNING id`, [co.id, amount, q.rate, day, bank.id, term, day + term, plan.dailyPrincipal, plan.fee]);
      const id = r.rows[0].id;
      await post(c, co.id, now, { source: 'loan-draw', sourceId: id, description: `${bank.name}: ${term} günlük kredi (gelir değildir)`, lines: [{ acct: ACCOUNTS.CASH, debit: amount }, { acct: ACCOUNTS.LOAN, credit: amount }] });
      if (plan.fee > 0) await post(c, co.id, now, { source: 'loan-fee', sourceId: id, description: `${bank.name}: dosya masrafı`, lines: [{ acct: ACCOUNTS.FINANCE, debit: plan.fee }, { acct: ACCOUNTS.CASH, credit: plan.fee }] });
      await adjustScore(c, co.id, 'inquiry', now);
      return { loanId: id, amount, rate: q.rate, termDays: term, fee: plan.fee, dailyPrincipal: plan.dailyPrincipal, totalInterest: plan.totalInterest };
    });
  });
}

/** Belirli krediyi erken öde: gecikmiş taksit önce kapanır; vadeli kredide bankanın erken ödeme ücreti alınır. */
export async function prepayLoan(ctx: Ctx, accountId: string, loanId: string, amount: unknown) {
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount <= 0) throw new DomainError('INVALID_AMOUNT', 'Geçersiz tutar');
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const l = (await c.query(`SELECT * FROM loans WHERE id=$1 AND company_id=$2 AND outstanding>0 FOR UPDATE`, [loanId, co.id])).rows[0];
    if (!l) throw new DomainError('NOT_FOUND', 'Açık kredi bulunamadı', 404);
    const now = ctx.now();
    const bank = BANK[l.bank_id];
    const overdue = Number(l.overdue);
    const pen = l.term_days && l.status === 'active' ? bank?.earlyPct ?? 0 : 0;
    const cash = await cashOf(c, co.id);
    let want = Math.min(amount, Number(l.outstanding));
    // ücret yalnız vadesi gelmemiş (erken) kısma
    const feeOf = (x: number) => Math.round(Math.max(0, x - overdue) * pen);
    while (want > 0 && want + feeOf(want) > cash) want = Math.floor(want * 0.98) - 1;
    if (want <= 0) throw new DomainError('INSUFFICIENT_CASH', 'Nakit yetersiz', 409);
    const fee = feeOf(want);
    await post(c, co.id, now, { source: 'loan-repay', sourceId: `${l.id}:${now}`, description: `${bank?.name ?? 'Banka'}: kredi anapara ödemesi (gider değildir)`, lines: [{ acct: ACCOUNTS.LOAN, debit: want }, { acct: ACCOUNTS.CASH, credit: want }] });
    if (fee > 0) await post(c, co.id, now, { source: 'loan-early-fee', sourceId: `${l.id}:${now}`, description: `${bank?.name}: erken ödeme ücreti`, lines: [{ acct: ACCOUNTS.FINANCE, debit: fee }, { acct: ACCOUNTS.CASH, credit: fee }] });
    const rest = Number(l.outstanding) - want;
    await c.query(`UPDATE loans SET outstanding=$2::bigint, overdue=GREATEST(0, overdue-$3::bigint), status=CASE WHEN $2::bigint=0 THEN 'closed' ELSE status END WHERE id=$1`, [l.id, rest, want]);
    if (rest === 0 && l.term_days) await adjustScore(c, co.id, 'loanClosed', now);
    return { paid: want, fee, remaining: rest };
  });
}

// ---------------- altın ----------------
export async function goldTrade(ctx: Ctx, accountId: string, side: unknown, gramsIn: unknown) {
  const grams = Math.round(Number(gramsIn) * 100) / 100;
  if (side !== 'buy' && side !== 'sell') throw new DomainError('VALIDATION', 'Geçersiz işlem');
  if (!Number.isFinite(grams) || grams <= 0 || grams > 1_000_000) throw new DomainError('VALIDATION', 'Geçersiz gram');
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const now = ctx.now();
    const mid = goldMid(now, TIME.worldEpochUtc);
    await c.query('INSERT INTO gold_holdings(company_id) VALUES ($1) ON CONFLICT DO NOTHING', [co.id]);
    const h = (await c.query('SELECT * FROM gold_holdings WHERE company_id=$1 FOR UPDATE', [co.id])).rows[0];
    const held = Number(h.grams), cost = Number(h.cost);
    const id = (await c.query(`SELECT gen_random_uuid() id`)).rows[0].id;
    if (side === 'buy') {
      const price = goldBuy(mid), total = Math.round(grams * price);
      if ((await cashOf(c, co.id)) < total) throw new DomainError('INSUFFICIENT_CASH', 'Nakit yetersiz', 409);
      await post(c, co.id, now, { source: 'gold-buy', sourceId: id, description: `${grams.toLocaleString('tr-TR')} gr altın alındı`, lines: [{ acct: ACCOUNTS.GOLD, debit: total }, { acct: ACCOUNTS.CASH, credit: total }] });
      await c.query('UPDATE gold_holdings SET grams=$2, cost=$3 WHERE company_id=$1', [co.id, held + grams, cost + total]);
      await c.query('INSERT INTO gold_trades(id,company_id,side,grams,price,total,at) VALUES ($1,$2,$3,$4,$5,$6,$7)', [id, co.id, side, grams, price, total, new Date(now)]);
      return { side, grams, price, total };
    }
    if (grams > held + 1e-9) throw new DomainError('VALIDATION', `Elinde ${held.toLocaleString('tr-TR')} gr altın var`, 409);
    const price = goldSell(mid), total = Math.round(grams * price);
    const all = Math.abs(grams - held) < 1e-9;
    const costOut = all ? cost : Math.round((cost * grams) / held);
    const gain = total - costOut;
    const lines: any[] = [{ acct: ACCOUNTS.CASH, debit: total }, { acct: ACCOUNTS.GOLD, credit: costOut }];
    if (gain > 0) lines.push({ acct: ACCOUNTS.ASSET_GAIN, credit: gain }); else if (gain < 0) lines.push({ acct: ACCOUNTS.ASSET_GAIN, debit: -gain } as any);
    await post(c, co.id, now, { source: 'gold-sell', sourceId: id, description: `${grams.toLocaleString('tr-TR')} gr altın satıldı (${gain >= 0 ? 'kâr' : 'zarar'} ${Math.round(Math.abs(gain) / 100).toLocaleString('tr-TR')} ₺)`, lines: lines as any });
    await c.query('UPDATE gold_holdings SET grams=$2, cost=$3 WHERE company_id=$1', [co.id, all ? 0 : held - grams, cost - costOut]);
    await c.query('INSERT INTO gold_trades(id,company_id,side,grams,price,total,at) VALUES ($1,$2,$3,$4,$5,$6,$7)', [id, co.id, side, grams, price, total, new Date(now)]);
    return { side, grams, price, total, gain };
  });
}
