/** Diploma sorgusu (döngüsel içe aktarmayı önlemek için ayrı küçük modül). */
import { PERKS } from '@mge/domain';
import type { Tx } from './db';

export async function hasDiploma(c: { query: Tx['query'] }, companyId: string, profession: string): Promise<boolean> {
  return !!(await c.query('SELECT 1 FROM diplomas WHERE company_id=$1 AND profession=$2', [companyId, profession])).rowCount;
}
export async function diplomasOf(c: { query: Tx['query'] }, companyId: string): Promise<Set<string>> {
  return new Set((await c.query('SELECT profession FROM diplomas WHERE company_id=$1', [companyId])).rows.map((r: any) => r.profession));
}
/** Diploma avantaj çarpanı (yoksa 1). */
export async function perk(c: { query: Tx['query'] }, companyId: string, k: keyof typeof PERKS): Promise<number> {
  const p = PERKS[k];
  return (await hasDiploma(c, companyId, p.profession)) ? p.mult : 1;
}
