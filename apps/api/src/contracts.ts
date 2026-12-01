/**
 * A6: kazanılan kamu ihalelerinin (taahhüt) sunucu saatine göre ilerlemesi.
 * İlerleme süreyle doğrusal; idare her yerleştirmede ilerleme kadar hakediş öder, yüklenici gerçek maliyeti öder.
 * Bitince teminat iade edilir, şube teslim sayısı ve itibar artar. game.ts'i içe aktarmaz.
 */
import { ACCOUNTS, TENDER } from '@mge/domain';
import type { Tx } from './db';
import { cashOf, post } from './ledger';
import { adjustScore } from './bankcore';

export async function settleContracts(c: Tx, co: any, now: number) {
  const ts = (await c.query(`SELECT * FROM tenders WHERE winner_company_id=$1 AND status='awarded' ORDER BY started_at FOR UPDATE`, [co.id])).rows;
  for (const t of ts) {
    const start = new Date(t.started_at).getTime();
    const dur = Number(t.duration_ms);
    const progress = Math.min(1, Math.max(0, (now - start) / dur));
    if (progress <= Number(t.progress)) continue;
    const done = progress >= 1;
    const bid = Number(t.winning_bid), cost = Number(t.contract_cost);
    const revTarget = done ? bid : Math.floor(bid * progress);
    const costTarget = done ? cost : Math.floor(cost * progress);
    const rev = revTarget - Number(t.revenue_paid);
    const cst = costTarget - Number(t.cost_paid);
    const at = Math.min(now, start + dur);
    const key = `${t.id}:${Math.round(progress * 1e6)}`;
    if (rev > 0) await post(c, co.id, at, { source: 'contract-revenue', sourceId: key, description: `${t.name}: idare hakedişi (%${Math.round(progress * 100)})`, lines: [{ acct: ACCOUNTS.CASH, debit: rev }, { acct: ACCOUNTS.CONTRACT_REVENUE, credit: rev }] });
    if (cst > 0) {
      const ok = (await cashOf(c, co.id)) >= cst;
      const fresh = await post(c, co.id, at, { source: 'contract-cost', sourceId: key, description: `${t.name}: şantiye maliyeti${ok ? '' : ' (ödenemedi, borca yazıldı)'}`, lines: [{ acct: ACCOUNTS.CONTRACT_COST, debit: cst }, { acct: ok ? ACCOUNTS.CASH : ACCOUNTS.PAYABLE, credit: cst }] });
      if (fresh && !ok) await c.query('INSERT INTO payables(company_id,amount,description) VALUES ($1,$2,$3)', [co.id, cst, `${t.name} şantiye maliyeti`]);
    }
    await c.query('UPDATE tenders SET progress=$2, revenue_paid=$3, cost_paid=$4 WHERE id=$1', [t.id, progress, revTarget, costTarget]);
    if (done) {
      const bond = (await c.query(`SELECT bond FROM tender_bids WHERE tender_id=$1 AND company_id=$2`, [t.id, co.id])).rows[0];
      if (bond && Number(bond.bond) > 0) await post(c, co.id, at, { source: 'bond-refund', sourceId: t.id, description: `${t.name}: kesin teminat iadesi`, lines: [{ acct: ACCOUNTS.CASH, debit: Number(bond.bond) }, { acct: ACCOUNTS.BOND, credit: Number(bond.bond) }] });
      await c.query(`UPDATE tenders SET status='completed', completed_at=$2 WHERE id=$1`, [t.id, new Date(at)]);
      await c.query('UPDATE companies SET delivered_projects=delivered_projects+1, reputation=LEAST(100, reputation+$2) WHERE id=$1', [co.id, TENDER.reputationGain]);
      await c.query('UPDATE branches SET delivered=delivered+1, reputation=LEAST(100, reputation+$3) WHERE company_id=$1 AND country_code=$2', [co.id, t.country_code, TENDER.reputationGain]);
      await adjustScore(c, co.id, 'tenderDone', at);
      const profit = bid - cost;
      await c.query('INSERT INTO notifications(company_id,severity,message,ref,dedupe_key) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',
        [co.id, profit >= 0 ? 'firsat' : 'dikkat', `${t.name} teslim edildi. ${profit >= 0 ? 'Kâr' : 'Zarar'}: ${Math.round(Math.abs(profit) / 100).toLocaleString('tr-TR')} ₺. İtibar +${TENDER.reputationGain}.`, 'tenders', `tender-done-${t.id}`]);
    }
  }
}
