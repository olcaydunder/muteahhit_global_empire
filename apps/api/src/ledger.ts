import { ACCOUNTS, ASSET_ACCOUNTS, DomainError, EXPENSE_ACCOUNTS, INCOME_ACCOUNTS, LIABILITY_ACCOUNTS, gameDay } from '@mge/domain';
import type { Tx } from './db';

export interface Line { acct: string; debit?: number; credit?: number }

/**
 * Tek doğruluk kaynağı: dengeli yevmiye kaydı yazar. Aynı (şirket, kaynak, kaynakId) ikinci kez yazılmaz.
 * @returns true yeni kayıt yazıldıysa, false daha önce yazılmışsa (idempotent)
 */
export async function post(c: Tx, companyId: string, now: number, e: { source: string; sourceId: string; projectId?: string | null; description: string; lines: Line[] }): Promise<boolean> {
  const lines = e.lines.filter((l) => (l.debit ?? 0) > 0 || (l.credit ?? 0) > 0);
  let d = 0, cr = 0;
  for (const l of lines) {
    for (const v of [l.debit ?? 0, l.credit ?? 0]) if (!Number.isSafeInteger(v) || v < 0) throw new DomainError('INVALID_AMOUNT', 'Geçersiz defter tutarı', 500);
    d += l.debit ?? 0; cr += l.credit ?? 0;
  }
  if (d !== cr) throw new DomainError('LEDGER_UNBALANCED', `Dengesiz kayıt (${d} ≠ ${cr})`, 500);
  if (d === 0) return false;
  const r = await c.query(
    `INSERT INTO journal_entries(company_id,game_day,source,source_id,project_id,description,occurred_at) VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT (company_id,source,source_id) DO NOTHING RETURNING id`,
    [companyId, gameDay(now), e.source, e.sourceId, e.projectId ?? null, e.description, new Date(now)],
  );
  if (!r.rowCount) return false;
  const id = r.rows[0].id;
  for (const l of lines)
    await c.query('INSERT INTO journal_lines(entry_id,company_id,account_code,debit,credit) VALUES ($1,$2,$3,$4,$5)', [id, companyId, l.acct, l.debit ?? 0, l.credit ?? 0]);
  return true;
}

export async function balance(c: Tx, companyId: string, acct: string): Promise<number> {
  const r = await c.query('SELECT COALESCE(SUM(debit-credit),0)::bigint AS b FROM journal_lines WHERE company_id=$1 AND account_code=$2', [companyId, acct]);
  return Number(r.rows[0].b);
}

export const cashOf = (c: Tx, companyId: string) => balance(c, companyId, ACCOUNTS.CASH);

export async function balances(c: Tx, companyId: string): Promise<Record<string, number>> {
  const r = await c.query('SELECT account_code, COALESCE(SUM(debit-credit),0)::bigint AS b FROM journal_lines WHERE company_id=$1 GROUP BY account_code', [companyId]);
  const out: Record<string, number> = {};
  for (const row of r.rows) out[row.account_code] = Number(row.b);
  return out;
}

/** Bilanço ve gelir tablosu; varlıklar = borçlar + özkaynak kontrolü. */
export function statements(b: Record<string, number>) {
  const get = (k: string) => b[k] ?? 0;
  const assets = ASSET_ACCOUNTS.reduce((a, k) => a + get(k), 0);
  const liabilities = LIABILITY_ACCOUNTS.reduce((a, k) => a - get(k), 0);
  const capital = -get(ACCOUNTS.EQUITY);
  const revenue = INCOME_ACCOUNTS.reduce((a, k) => a - get(k), 0);
  const expenses = EXPENSE_ACCOUNTS.reduce((a, k) => a + get(k), 0);
  const netIncome = revenue - expenses;
  const equity = capital + netIncome;
  return { assets, liabilities, capital, revenue, expenses, netIncome, equity, balanced: assets === liabilities + equity, netWorth: assets - liabilities };
}
