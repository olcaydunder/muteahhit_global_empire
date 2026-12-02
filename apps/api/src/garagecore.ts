/** Araç çekirdeği: kiradaki araçların günlük kira/bakım/yıpranma/kaza hesabı, kasko, onarım bitişi. game.ts'i içe aktarmaz. */
import { ACCOUNTS, GARAGE, VEHICLE, accidentChance, between, repairCost, rentPerDay, srng } from '@mge/domain';
import type { Tx } from './db';
import { post } from './ledger';

const notify = (c: Tx, coId: string, sev: string, msg: string, ref: string | null, key: string) =>
  c.query('INSERT INTO notifications(company_id,severity,message,ref,dedupe_key) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (company_id,dedupe_key) DO NOTHING', [coId, sev, msg, ref, key]);

export async function finishRepairs(c: Tx, coId: string, now: number) {
  const done = (await c.query(`UPDATE vehicles SET status='idle', damage=0, damage_kind=NULL, repair_until=NULL WHERE company_id=$1 AND status='repair' AND repair_until <= $2 RETURNING id, model_id, plate`, [coId, new Date(now)])).rows;
  for (const v of done) await notify(c, coId, 'firsat', `🔧 ${VEHICLE[v.model_id]?.name ?? 'Araç'} (${v.plate}) onarımdan çıktı; hasarsız değeriyle satabilir veya kiraya verebilirsin.`, 'garage', `repair-${v.id}-${now}`);
}

/** Bir oyun günü: kira geliri (bakım düşülür), yıpranma, kaza olasılığı, kasko primi. */
export async function garageDay(c: Tx, co: any, day: number, now: number) {
  const vs = (await c.query(`SELECT * FROM vehicles WHERE company_id=$1 AND status <> 'sold' FOR UPDATE`, [co.id])).rows;
  for (const v of vs) {
    const m = VEHICLE[v.model_id];
    if (!m) continue;
    if (v.kasko) {
      const prem = Math.max(100, Math.round(m.price * GARAGE.kaskoPerDay));
      await post(c, co.id, now, { source: 'kasko', sourceId: `${v.id}:${day}`, description: `Kasko primi: ${m.brand} ${m.name} (${v.plate})`, lines: [{ acct: ACCOUNTS.OPEX, debit: prem }, { acct: ACCOUNTS.CASH, credit: prem }] });
    }
    if (v.status !== 'rented' || v.rent_from_day >= day || (v.last_rent_day ?? -1) >= day) continue;
    const cond = Number(v.condition);
    const rent = rentPerDay(m, cond), maint = Math.round(rent * GARAGE.maintShare);
    await post(c, co.id, now, { source: 'vehicle-rent', sourceId: `${v.id}:${day}`, description: `Araç kirası: ${m.brand} ${m.name} (${v.plate}) — bakım düşüldü`, lines: [{ acct: ACCOUNTS.CASH, debit: rent - maint }, { acct: ACCOUNTS.OPEX, debit: maint }, { acct: ACCOUNTS.RENT_REVENUE, credit: rent }] });
    const r = srng(`kaza:${v.id}:${day}`);
    const km = Math.round(between(r, 120, 420));
    let damage = Number(v.damage), status = 'rented', kind = v.damage_kind, until: Date | null = null;
    if (r() < accidentChance(m)) {
      const add = Math.round(between(r, 0.08, 0.38) * 100) / 100;
      kind = ['Ön darbe', 'Yan darbe', 'Arka darbe', 'Cam ve far', 'Şanzıman arızası'][Math.floor(r() * 5)];
      if (v.kasko) {
        const cost = Math.round(repairCost(m, add) * GARAGE.kaskoDeductible);
        await post(c, co.id, now, { source: 'kasko-muafiyet', sourceId: `${v.id}:${day}`, description: `Kaza: kasko onarımı (muafiyet payın): ${m.name} (${v.plate})`, lines: [{ acct: ACCOUNTS.OPEX, debit: cost }, { acct: ACCOUNTS.CASH, credit: cost }] });
        status = 'repair'; until = new Date(now + GARAGE.repairMinutes * 60_000);
        await notify(c, co.id, 'dikkat', `🚨 Kiradaki ${m.name} (${v.plate}) kaza yaptı (${kind}). Kasko onarıyor; muafiyet payın ${Math.round(cost / 100).toLocaleString('tr-TR')} ₺.`, 'garage', `kaza-${v.id}-${day}`);
      } else {
        damage = Math.min(0.9, damage + add); status = 'idle';
        await notify(c, co.id, 'kritik', `🚨 Kiradaki ${m.name} (${v.plate}) kaza yaptı (${kind}), %${Math.round(add * 100)} hasar! Kasko yoktu; garajda onarabilir ya da hasarlı satabilirsin.`, 'garage', `kaza-${v.id}-${day}`);
      }
    }
    await c.query(`UPDATE vehicles SET last_rent_day=$2, condition=GREATEST(0, condition-$3), km=km+$4, damage=$5, status=$6, damage_kind=$7, repair_until=$8, rent_income=rent_income+$9 WHERE id=$1`,
      [v.id, day, GARAGE.wearPerRentDay, km, damage, status, kind, until, rent - maint]);
  }
}
