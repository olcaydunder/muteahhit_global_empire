/** Sokak hayvanı istasyonlarının günlük maması (accrue içinden çağrılır) ve iyilik puanı → itibar. */
import { ACCOUNTS, SKU, STRAY } from '@mge/domain';
import type { Tx } from './db';
import { cashOf, post } from './ledger';
import { takeInventory } from './production';

const ton = (kg: number) => kg / 1000;

/** Mama gideri: stokta mama varsa stoktan, yoksa perakende nakitten. Ödenemezse null. */
export async function payFood(c: Tx, companyId: string, kg: number, now: number, sourceId: string, description: string): Promise<{ cost: number; fromStock: boolean } | null> {
  const inv = (await c.query(`SELECT qty FROM inventory WHERE company_id=$1 AND sku='mama'`, [companyId])).rows[0];
  if (inv && Number(inv.qty) + 1e-9 >= ton(kg)) {
    const value = await takeInventory(c, companyId, 'mama', ton(kg));
    await post(c, companyId, now, { source: 'stray-food', sourceId, description: `${description} (kendi stoğundan ${kg} kg mama)`, lines: [{ acct: ACCOUNTS.DONATION, debit: value }, { acct: ACCOUNTS.GOODS, credit: value }] });
    return { cost: value, fromStock: true };
  }
  const cost = Math.round(ton(kg) * SKU.mama.basePrice * STRAY.retailMarkup);
  if ((await cashOf(c, companyId)) < cost) return null;
  await post(c, companyId, now, { source: 'stray-food', sourceId, description: `${description} (${kg} kg mama satın alındı)`, lines: [{ acct: ACCOUNTS.DONATION, debit: cost }, { acct: ACCOUNTS.CASH, credit: cost }] });
  return { cost, fromStock: false };
}

/** İyilik puanı ekler; her STRAY.pointsPerRep puanda +1 itibar (en çok 100). */
export async function addGoodwill(c: Tx, companyId: string, pts: number): Promise<number> {
  if (pts <= 0) return 0;
  const r = (await c.query('UPDATE companies SET goodwill=goodwill+$2 WHERE id=$1 RETURNING goodwill', [companyId, pts])).rows[0];
  const after = Number(r.goodwill), before = after - pts;
  const rep = Math.floor(after / STRAY.pointsPerRep) - Math.floor(before / STRAY.pointsPerRep);
  if (rep > 0) await c.query('UPDATE companies SET reputation=LEAST(100, reputation+$2) WHERE id=$1', [companyId, rep]);
  return rep;
}

export async function strayDay(c: Tx, co: any, day: number, now: number) {
  const st = (await c.query('SELECT * FROM stray_stations WHERE company_id=$1 AND active AND last_day < $2 ORDER BY created_at', [co.id, day])).rows;
  if (!st.length) return;
  let fed = 0;
  for (const s of st) {
    const paid = await payFood(c, co.id, STRAY.stationKgPerDay, now, `${s.id}:${day}`, `${s.name} günlük mama ve su (gün ${day})`);
    await c.query('UPDATE stray_stations SET last_day=$2 WHERE id=$1', [s.id, day]);
    if (!paid) {
      await c.query(`INSERT INTO notifications(company_id,severity,message,ref,dedupe_key) VALUES ($1,'dikkat',$2,'sokak',$3) ON CONFLICT (company_id,dedupe_key) DO NOTHING`,
        [co.id, 'Nakit yetersiz: mama istasyonların bugün doldurulamadı. Sokak hayvanları seni bekliyor.', `stray-empty-${day}`]);
      continue;
    }
    fed++;
    await c.query(`INSERT INTO stray_care(company_id,kind,city_id,animals,kg,cost,points,created_at) VALUES ($1,'station-day',$2,$3,$4,$5,0,$6)`,
      [co.id, s.city_id, 6, STRAY.stationKgPerDay, paid.cost, new Date(now)]);
  }
  if (fed) await addGoodwill(c, co.id, STRAY.stationDayPoints);
}
