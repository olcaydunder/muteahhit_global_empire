/**
 * Banka çekirdeği: kredi puanı hareketleri ve günlük taksit tahsilatı. game.ts'i içe aktarmaz (döngü yok).
 */
import { ACCOUNTS, BANK, CREDIT, SCORE_RULES, SCORE_TEXT, clampScore } from '@mge/domain';
import type { Tx } from './db';
import { cashOf, post } from './ledger';

const notify = (c: Tx, coId: string, sev: string, msg: string, ref: string | null, key: string) =>
  c.query('INSERT INTO notifications(company_id,severity,message,ref,dedupe_key) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (company_id,dedupe_key) DO NOTHING', [coId, sev, msg, ref, key]);

/** Kredi puanını değiştirir ve olay kaydı yazar (0–1900 arasında). */
export async function adjustScore(c: Tx, coId: string, reason: keyof typeof SCORE_RULES | string, now: number, count = 1, deltaOverride?: number) {
  const unit = deltaOverride ?? (SCORE_RULES as any)[reason] ?? 0;
  const delta = unit * count;
  if (!delta) return 0;
  const r = (await c.query('UPDATE companies SET credit_score = GREATEST(0, LEAST(1900, credit_score + $2)) WHERE id=$1 RETURNING credit_score', [coId, delta])).rows[0];
  await c.query('INSERT INTO credit_events(company_id,at,delta,reason,count,score_after) VALUES ($1,$2,$3,$4,$5,$6)', [coId, new Date(now), delta, reason, count, r.credit_score]);
  return delta;
}
export const scoreReasonText = (r: string) => SCORE_TEXT[r] ?? r;
export { clampScore };

/** Bir oyun günü için vadeli kredi taksitleri: önce gecikmiş taksit, sonra günün taksiti; vade sonunda temerrüt. */
export async function bankDay(c: Tx, co: any, day: number, now: number, agg: Record<string, number>) {
  const loans = (await c.query(`SELECT * FROM loans WHERE company_id=$1 AND status='active' AND term_days IS NOT NULL AND outstanding > 0 AND COALESCE(paid_through_day, start_day) < $2 FOR UPDATE`, [co.id, day])).rows;
  for (const l of loans) {
    const bank = BANK[l.bank_id];
    let outstanding = Number(l.outstanding), overdue = Number(l.overdue), missed = l.missed;
    const pay = async (x: number, what: string) => {
      await post(c, co.id, now, { source: 'loan-installment', sourceId: `${l.id}:${day}:${what}`, description: `${bank?.name ?? 'Banka'} kredi taksiti (gün ${day}${what === 'gecikme' ? ', gecikmiş' : ''})`, lines: [{ acct: ACCOUNTS.LOAN, debit: x }, { acct: ACCOUNTS.CASH, credit: x }] });
      outstanding -= x;
    };
    if (overdue > 0) {
      const x = Math.min(overdue, outstanding, await cashOf(c, co.id));
      if (x > 0) { await pay(x, 'gecikme'); overdue -= x; }
    }
    if (day <= l.due_day && outstanding > 0) {
      const inst = Math.min(Number(l.daily_principal), outstanding - overdue);
      if (inst > 0) {
        if ((await cashOf(c, co.id)) >= inst) { await pay(inst, 'taksit'); agg.installmentOk = (agg.installmentOk ?? 0) + 1; }
        else { overdue += inst; missed++; agg.installmentMissed = (agg.installmentMissed ?? 0) + 1; await notify(c, co.id, 'kritik', `${bank?.name}: taksit ödenemedi, gecikmeye düştü. Kredi puanın düşüyor.`, 'finance', `miss-${l.id}-${day}`); }
      }
    }
    let status = 'active';
    if (outstanding <= 0) { status = 'closed'; agg.loanClosed = (agg.loanClosed ?? 0) + 1; await notify(c, co.id, 'firsat', `${bank?.name}: kredi tamamen kapandı. Kredi puanın yükseldi.`, 'finance', `closed-${l.id}`); }
    else if (day > l.due_day) {
      status = 'default';
      agg.defaulted = (agg.defaulted ?? 0) + 1;
      await c.query('UPDATE loans SET annual_rate = annual_rate * 1.5 WHERE id=$1', [l.id]);
      await notify(c, co.id, 'kritik', `${bank?.name}: vade doldu, borç kapanmadı. Temerrüde düştün; faiz %50 arttı, kredi puanın sert düştü.`, 'finance', `default-${l.id}`);
    }
    await c.query('UPDATE loans SET outstanding=$2, overdue=$3, missed=$4, status=$5, paid_through_day=$6 WHERE id=$1', [l.id, Math.max(0, outstanding), Math.max(0, overdue), missed, status, day]);
  }
  // temerrüdeki krediler: nakit oldukça otomatik tahsil
  const defs = (await c.query(`SELECT * FROM loans WHERE company_id=$1 AND status='default' AND outstanding > 0 FOR UPDATE`, [co.id])).rows;
  for (const l of defs) {
    const x = Math.min(Number(l.outstanding), await cashOf(c, co.id));
    if (x <= 0) continue;
    await post(c, co.id, now, { source: 'loan-installment', sourceId: `${l.id}:${day}:icra`, description: `${BANK[l.bank_id]?.name ?? 'Banka'}: temerrüt tahsilatı`, lines: [{ acct: ACCOUNTS.LOAN, debit: x }, { acct: ACCOUNTS.CASH, credit: x }] });
    const left = Number(l.outstanding) - x;
    await c.query(`UPDATE loans SET outstanding=$2::bigint, overdue=LEAST(overdue,$2::bigint), status=CASE WHEN $2::bigint=0 THEN 'closed' ELSE status END WHERE id=$1`, [l.id, left]);
  }
}

/** Günlük puan etkileri (gün sayısı kadar): ödenmemiş borç ve borç/varlık oranı. */
export async function scoreDays(c: Tx, co: any, days: number, now: number, agg: Record<string, number>, debtRatio: number, hasPayables: boolean) {
  if (days <= 0) return;
  if (hasPayables) agg.payableDay = (agg.payableDay ?? 0) + days;
  if (debtRatio >= 0.7) agg.highDebtDay = (agg.highDebtDay ?? 0) + days;
  else if (debtRatio < 0.3) agg.lowDebtDay = (agg.lowDebtDay ?? 0) + days;
  for (const [k, n] of Object.entries(agg)) {
    if (!n) continue;
    if (k === 'payableDay' || k === 'highDebtDay') {
      // günlük borç cezaları puanı tek başına 900 altına indiremez (temerrüt ve gecikme indirebilir)
      const cur = Number((await c.query('SELECT credit_score FROM companies WHERE id=$1', [co.id])).rows[0].credit_score);
      const unit = (SCORE_RULES as any)[k] as number;
      const room = Math.max(0, cur - CREDIT.dailyPenaltyFloor);
      const cnt = Math.min(n, Math.floor(room / Math.abs(unit)));
      if (cnt > 0) await adjustScore(c, co.id, k, now, cnt);
      continue;
    }
    await adjustScore(c, co.id, k, now, n);
  }
}
