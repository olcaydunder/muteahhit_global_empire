/**
 * A5 üretim motoru: tesislerin sunucu saatine göre üretimi, günlük gider/amortisman ve dünya pazarına satış.
 * game.ts'ten çağrılır; game.ts'i içe aktarmaz (döngüsel bağımlılık yok).
 */
import {
  ACCOUNTS, cycleSeconds, FACILITY_DEPRECIATION_DAY, SECTOR, SKU, cycleSpec, facilityOpex, gameDay, importPrice, saleQuote, type Sku,
} from '@mge/domain';
import { WORLD_ID, type Tx } from './db';
import { cashOf, post } from './ledger';

export const cycleMs = (cycleMin: number, timeFactor: number) => Math.max(1000, Math.round(cycleSeconds(cycleMin) * 1000 * timeFactor));
const EPS = 1e-9;

export async function researchLevel(c: Tx, companyId: string, category: string): Promise<number> {
  const r = await c.query('SELECT level FROM research WHERE company_id=$1 AND category=$2', [companyId, category]);
  return r.rowCount ? r.rows[0].level : 0;
}

export async function addInventory(c: Tx, companyId: string, sku: string, qty: number, value: number) {
  await c.query(
    `INSERT INTO inventory(company_id,sku,qty,value) VALUES ($1,$2,$3,$4)
     ON CONFLICT (company_id,sku) DO UPDATE SET qty=inventory.qty+EXCLUDED.qty, value=inventory.value+EXCLUDED.value`,
    [companyId, sku, qty, Math.max(0, Math.round(value))]);
}

/** Stoktan çıkış: ortalama maliyetle; çıkan değeri döndürür. */
export async function takeInventory(c: Tx, companyId: string, sku: string, qty: number): Promise<number> {
  const r = (await c.query('SELECT qty, value FROM inventory WHERE company_id=$1 AND sku=$2 FOR UPDATE', [companyId, sku])).rows[0];
  const have = r ? Number(r.qty) : 0;
  if (have + EPS < qty) throw new Error(`stok yetersiz ${sku}`);
  const value = Number(r.value);
  const left = Math.max(0, have - qty);
  const outValue = left <= EPS ? value : Math.round((value * qty) / have);
  await c.query('UPDATE inventory SET qty=$3, value=$4 WHERE company_id=$1 AND sku=$2', [companyId, sku, left <= EPS ? 0 : left, value - outValue]);
  return outValue;
}

/** Dünya pazarına satış (fiyat bugünkü toplam satışa göre düşer). Satır kilidi fiyatı seri hale getirir. */
export async function sellToWorld(c: Tx, companyId: string, sku: Sku, qty: number, costValue: number, now: number, sourceId: string, description: string) {
  const day = gameDay(now);
  await c.query('INSERT INTO world_sales(world_id,sku,game_day,qty) VALUES ($1,$2,$3,0) ON CONFLICT DO NOTHING', [WORLD_ID, sku.id, day]);
  const sold = Number((await c.query('SELECT qty FROM world_sales WHERE world_id=$1 AND sku=$2 AND game_day=$3 FOR UPDATE', [WORLD_ID, sku.id, day])).rows[0].qty);
  const q = saleQuote(sku, sold, qty);
  await c.query('UPDATE world_sales SET qty=qty+$4 WHERE world_id=$1 AND sku=$2 AND game_day=$3', [WORLD_ID, sku.id, day, qty]);
  if (q.total > 0) await post(c, companyId, now, { source: 'goods-sale', sourceId, description, lines: [{ acct: ACCOUNTS.CASH, debit: q.total }, { acct: ACCOUNTS.GOODS_REVENUE, credit: q.total }] });
  if (costValue > 0) await post(c, companyId, now, { source: 'goods-cogs', sourceId, description: `${description} — maliyet`, lines: [{ acct: ACCOUNTS.GOODS_COGS, debit: costValue }, { acct: ACCOUNTS.GOODS, credit: costValue }] });
  return q;
}

/** Bir şirketin tüm tesislerinin üretimini sunucu saatine kadar yerleştirir. Şirket satırı kilitli olmalıdır. */
export async function settleProduction(c: Tx, companyId: string, now: number, timeFactor: number) {
  const fs = (await c.query(`SELECT * FROM facilities WHERE company_id=$1 AND status IN ('building','active') ORDER BY created_at FOR UPDATE`, [companyId])).rows;
  for (const f of fs) {
    const s = SECTOR[f.sector_id];
    if (!s) continue;
    if (f.status === 'building') {
      if (new Date(f.ready_at).getTime() > now) continue;
      f.status = 'active';
      await c.query(`UPDATE facilities SET status='active' WHERE id=$1`, [f.id]);
      await c.query('INSERT INTO notifications(company_id,severity,message,ref,dedupe_key) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING', [companyId, 'firsat', `${f.name} açıldı ve üretime başladı.`, 'facilities', `fac-open-${f.id}`]);
    }
    const period = cycleMs(s.cycleMin, timeFactor);
    const last = new Date(f.last_cycle_at).getTime();
    const cycles = Math.floor((now - last) / period);
    if (cycles <= 0) continue;
    const research = await researchLevel(c, companyId, s.category);
    const spec = cycleSpec(s, f.level, research);
    let n = cycles;
    if (f.auto_buy) {
      // Eksik girdiyi ithal fiyatla al: nakit yettiği kadar, en fazla bu yerleştirmedeki döngü ihtiyacı kadar.
      for (const i of spec.inputs) {
        const k = SKU[i.sku];
        if (!k.importable) continue;
        const have = Number((await c.query('SELECT qty FROM inventory WHERE company_id=$1 AND sku=$2', [companyId, i.sku])).rows[0]?.qty ?? 0);
        let need = i.qty * cycles - have;
        if (need <= EPS) continue;
        const unit = importPrice(k);
        const cash = await cashOf(c, companyId);
        need = Math.min(need, Math.floor((cash / unit) / i.qty) * i.qty);
        const total = Math.round(unit * need);
        if (need <= EPS || total <= 0) continue;
        await post(c, companyId, now, { source: 'goods-autobuy', sourceId: `${f.id}:${i.sku}:${last}`, description: `${f.name}: otomatik girdi alımı ${need.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} ${k.unit} ${k.name}`, lines: [{ acct: ACCOUNTS.GOODS, debit: total }, { acct: ACCOUNTS.CASH, credit: total }] });
        await addInventory(c, companyId, i.sku, need, total);
      }
    }
    for (const i of spec.inputs) {
      const have = Number((await c.query('SELECT qty FROM inventory WHERE company_id=$1 AND sku=$2', [companyId, i.sku])).rows[0]?.qty ?? 0);
      n = Math.min(n, Math.floor(have / i.qty + EPS));
    }
    n = Math.max(0, n);
    let inputValue = 0;
    if (n > 0) {
      for (const i of spec.inputs) inputValue += await takeInventory(c, companyId, i.sku, i.qty * n);
      const out = spec.out * n;
      const sku = SKU[s.output];
      const at = last + n * period;
      if (sku.service) {
        await sellToWorld(c, companyId, sku, out, inputValue, at, `${f.id}:${Math.round(last / period) + n}`, `${f.name}: ${sku.name} (${n} döngü)`);
      } else if (f.auto_sell) {
        await sellToWorld(c, companyId, sku, out, inputValue, at, `${f.id}:${Math.round(last / period) + n}`, `${f.name}: otomatik satış ${out.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} ${sku.unit} ${sku.name}`);
      } else {
        await addInventory(c, companyId, sku.id, out, inputValue);
      }
      await c.query('UPDATE facilities SET produced=produced+$2 WHERE id=$1', [f.id, out]);
    }
    const starved = n < cycles;
    await c.query('UPDATE facilities SET last_cycle_at=$2, starved=$3, version=version+1 WHERE id=$1', [f.id, new Date(last + cycles * period), starved]);
    if (starved && !f.starved)
      await c.query('INSERT INTO notifications(company_id,severity,message,ref,dedupe_key) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',
        [companyId, 'dikkat', `${f.name}: hammadde bitti, üretim durdu. Pazar ekranından girdi al.`, 'facilities', `fac-starved-${f.id}-${gameDay(now)}`]);
  }
}

/** Günlük tesis giderleri ve amortisman (game.ts accrue döngüsünden her gün için çağrılır). */
export async function accrueFacilitiesDay(c: Tx, companyId: string, day: number, now: number) {
  const fs = (await c.query(`SELECT * FROM facilities WHERE company_id=$1 AND status IN ('building','active','paused') AND opened_day < $2 FOR UPDATE`, [companyId, day])).rows;
  for (const f of fs) {
    const s = SECTOR[f.sector_id];
    if (!s) continue;
    const opex = Math.round(facilityOpex(s, f.level, !!f.parcel_id) * (f.status === 'paused' ? 0.3 : 1));
    if (opex > 0) {
      const ok = (await cashOf(c, companyId)) >= opex;
      const fresh = await post(c, companyId, now, { source: 'facility-opex', sourceId: `${f.id}:${day}`, description: `${f.name} işletme gideri (gün ${day})${ok ? '' : ' — ödenemedi'}`, lines: [{ acct: ACCOUNTS.OPEX, debit: opex }, { acct: ok ? ACCOUNTS.CASH : ACCOUNTS.PAYABLE, credit: opex }] });
      if (fresh && !ok) await c.query('INSERT INTO payables(company_id,amount,description) VALUES ($1,$2,$3)', [companyId, opex, `${f.name} işletme gideri (gün ${day})`]);
    }
    const dep = Math.min(Number(f.book_value), Math.round(Number(f.book_value) * FACILITY_DEPRECIATION_DAY));
    if (dep > 0) {
      const fresh = await post(c, companyId, now, { source: 'depreciation', sourceId: `${f.id}:${day}`, description: `${f.name} amortismanı (gün ${day})`, lines: [{ acct: ACCOUNTS.DEPRECIATION, debit: dep }, { acct: ACCOUNTS.PLANT, credit: dep }] });
      if (fresh) await c.query('UPDATE facilities SET book_value=book_value-$2 WHERE id=$1', [f.id, dep]);
    }
  }
}
