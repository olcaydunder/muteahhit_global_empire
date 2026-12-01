/** Garaj: sıfır araç (galeri), hasarlı araç pazarı, onarım, kiraya verme, kasko, galeriye satış. */
import { ACCOUNTS, TIME, GARAGE, VEHICLE, VEHICLES, DomainError, damagedOffers, gameDay, rentPerDay, repairCost, vehicleValue, rng } from '@mge/domain';
import { WORLD_ID, withTx, type Tx } from './db';
import { cashOf, post } from './ledger';
import { companyOf, settleCompany, type Ctx } from './game';

const LETTERS = 'ABCDEFGHJKLMNPRSTUVYZ';
function plateFor(seed: string) {
  const r = rng(`plaka:${seed}`);
  const il = String(1 + Math.floor(r() * 81)).padStart(2, '0');
  const l = Array.from({ length: 1 + Math.floor(r() * 3) }, () => LETTERS[Math.floor(r() * LETTERS.length)]).join('');
  return `${il} ${l} ${100 + Math.floor(r() * 9800)}`;
}
export function vehicleView(v: any, day: number) {
  const m = VEHICLE[v.model_id];
  const ageDays = v.age_days_at_buy + Math.max(0, day - v.bought_day);
  const cond = Number(v.condition), dmg = Number(v.damage);
  const value = vehicleValue(m, ageDays, cond, dmg);
  const repaired = vehicleValue(m, ageDays, cond, 0);
  return {
    id: v.id, modelId: m.id, brand: m.brand, name: m.name, cat: m.cat, emoji: m.emoji, plate: v.plate, status: v.status, kasko: v.kasko, ageDays, km: v.km,
    condition: cond, damage: dmg, damageKind: v.damage_kind, bookValue: Number(v.book_value), value, dealerPrice: Math.round(value * GARAGE.dealerBuyback),
    rentPerDay: rentPerDay(m, cond), repairCost: dmg > 0 ? repairCost(m, dmg) : 0, repairedValue: repaired, repairUntil: v.repair_until, rentIncome: Number(v.rent_income),
  };
}

export async function garageOverview(ctx: Ctx, accountId: string) {
  const co = (await ctx.db.query('SELECT id FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId])).rows[0];
  if (!co) throw new DomainError('NO_COMPANY', 'Önce şirket kur', 404);
  await settleCompany(ctx, co.id);
  const now = ctx.now(), day = gameDay(now);
  const mine = (await ctx.db.query(`SELECT * FROM vehicles WHERE company_id=$1 AND status<>'sold' ORDER BY created_at`, [co.id])).rows.map((v) => vehicleView(v, day));
  const sold = new Set((await ctx.db.query('SELECT slot FROM damaged_sold WHERE day=$1', [day])).rows.map((r) => r.slot));
  const offers = damagedOffers(day).map((o) => {
    const m = VEHICLE[o.modelId];
    const fixed = vehicleValue(m, o.ageDays, o.condition, 0), rc = repairCost(m, o.damage);
    return { ...o, brand: m.brand, name: m.name, cat: m.cat, emoji: m.emoji, repairCost: rc, repairedValue: fixed, potential: Math.round(fixed * GARAGE.dealerBuyback) - o.price - rc, sold: sold.has(o.slot) };
  });
  const models = VEHICLES.map((m) => ({ ...m, rentPerDay: rentPerDay(m, 1), paybackDays: Math.round(m.price / (rentPerDay(m, 1) * (1 - GARAGE.maintShare))) }));
  return { vehicles: mine, offers, models, rules: GARAGE, day, nextRefreshAt: new Date(TIME.worldEpochUtc + (day + 1) * TIME.realMsPerGameDay).toISOString(), serverTime: new Date(now).toISOString() };
}

async function ownVehicle(c: Tx, coId: string, id: string) {
  const v = (await c.query(`SELECT * FROM vehicles WHERE id=$1 AND company_id=$2 AND status<>'sold' FOR UPDATE`, [id, coId])).rows[0];
  if (!v) throw new DomainError('NOT_FOUND', 'Araç bulunamadı', 404);
  return v;
}

export async function buyNew(ctx: Ctx, accountId: string, modelId: unknown, kasko: unknown) {
  const m = VEHICLE[String(modelId)];
  if (!m) throw new DomainError('VALIDATION', 'Geçersiz model');
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    if ((await cashOf(c, co.id)) < m.price) throw new DomainError('INSUFFICIENT_CASH', 'Nakit yetersiz', 409);
    const now = ctx.now(), day = gameDay(now);
    const id = (await c.query('SELECT gen_random_uuid() id')).rows[0].id;
    await c.query(`INSERT INTO vehicles(id,company_id,model_id,plate,bought_day,book_value,kasko) VALUES ($1,$2,$3,$4,$5,$6,$7)`, [id, co.id, m.id, plateFor(id), day, m.price, !!kasko]);
    await post(c, co.id, now, { source: 'vehicle-buy', sourceId: id, description: `Sıfır araç: ${m.brand} ${m.name}`, lines: [{ acct: ACCOUNTS.VEHICLES, debit: m.price }, { acct: ACCOUNTS.CASH, credit: m.price }] });
    return { id, price: m.price };
  });
}

export async function buyDamaged(ctx: Ctx, accountId: string, slot: unknown) {
  const now = ctx.now(), day = gameDay(now);
  const o = damagedOffers(day).find((x) => x.slot === Number(slot));
  if (!o) throw new DomainError('NOT_FOUND', 'İlan bulunamadı (pazar her oyun günü yenilenir)', 404);
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    if ((await cashOf(c, co.id)) < o.price) throw new DomainError('INSUFFICIENT_CASH', 'Nakit yetersiz', 409);
    const ins = await c.query('INSERT INTO damaged_sold(day,slot,company_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING 1', [day, o.slot, co.id]);
    if (!ins.rowCount) throw new DomainError('SOLD', 'Bu araç az önce satıldı', 409);
    const m = VEHICLE[o.modelId];
    const id = (await c.query('SELECT gen_random_uuid() id')).rows[0].id;
    await c.query(`INSERT INTO vehicles(id,company_id,model_id,plate,bought_day,age_days_at_buy,km,condition,damage,damage_kind,book_value) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [id, co.id, m.id, plateFor(id), day, o.ageDays, o.km, o.condition, o.damage, o.damageKind, o.price]);
    await post(c, co.id, now, { source: 'vehicle-buy', sourceId: id, description: `Hasarlı araç: ${m.brand} ${m.name} (%${Math.round(o.damage * 100)} hasar, ${o.damageKind})`, lines: [{ acct: ACCOUNTS.VEHICLES, debit: o.price }, { acct: ACCOUNTS.CASH, credit: o.price }] });
    return { id, price: o.price };
  });
}

export async function repair(ctx: Ctx, accountId: string, id: string) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const v = await ownVehicle(c, co.id, id);
    if (v.status !== 'idle') throw new DomainError('BUSY', 'Araç şu an kirada, onarımda veya mezatta', 409);
    if (Number(v.damage) <= 0) throw new DomainError('VALIDATION', 'Araçta hasar yok', 409);
    const m = VEHICLE[v.model_id];
    const cost = repairCost(m, Number(v.damage));
    if ((await cashOf(c, co.id)) < cost) throw new DomainError('INSUFFICIENT_CASH', 'Onarım için nakit yetersiz', 409);
    const now = ctx.now();
    await post(c, co.id, now, { source: 'vehicle-repair', sourceId: `${v.id}:${now}`, description: `Araç onarımı: ${m.name} (${v.plate})`, lines: [{ acct: ACCOUNTS.VEHICLES, debit: cost }, { acct: ACCOUNTS.CASH, credit: cost }] });
    const until = new Date(now + Math.max(1000, GARAGE.repairMinutes * 60_000 * ctx.timeFactor));
    await c.query(`UPDATE vehicles SET status='repair', repair_until=$2, book_value=book_value+$3 WHERE id=$1`, [v.id, until, cost]);
    return { cost, until: until.toISOString() };
  });
}

export async function setRent(ctx: Ctx, accountId: string, id: string, on: unknown) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const v = await ownVehicle(c, co.id, id);
    const day = gameDay(ctx.now());
    if (on) {
      if (v.status !== 'idle') throw new DomainError('BUSY', 'Araç müsait değil', 409);
      if (Number(v.damage) > 0.05) throw new DomainError('DAMAGED', 'Hasarlı araç kiraya verilemez; önce onar', 409);
      await c.query(`UPDATE vehicles SET status='rented', rent_from_day=$2, last_rent_day=$2 WHERE id=$1`, [v.id, day]);
    } else {
      if (v.status !== 'rented') throw new DomainError('VALIDATION', 'Araç kirada değil', 409);
      await c.query(`UPDATE vehicles SET status='idle' WHERE id=$1`, [v.id]);
    }
    return { ok: true };
  });
}

export async function setKasko(ctx: Ctx, accountId: string, id: string, on: unknown) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const v = await ownVehicle(c, co.id, id);
    await c.query('UPDATE vehicles SET kasko=$2 WHERE id=$1', [v.id, !!on]);
    return { ok: true };
  });
}

export async function sellToDealer(ctx: Ctx, accountId: string, id: string) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const v = await ownVehicle(c, co.id, id);
    if (v.status !== 'idle') throw new DomainError('BUSY', 'Önce kiradan/onarımdan/mezattan çıkar', 409);
    const now = ctx.now();
    const view = vehicleView(v, gameDay(now));
    const price = view.dealerPrice, book = Number(v.book_value), gain = price - book;
    const lines: any[] = [{ acct: ACCOUNTS.CASH, debit: price }, { acct: ACCOUNTS.VEHICLES, credit: book }];
    if (gain > 0) lines.push({ acct: ACCOUNTS.ASSET_GAIN, credit: gain }); else if (gain < 0) lines.push({ acct: ACCOUNTS.ASSET_GAIN, debit: -gain });
    await post(c, co.id, now, { source: 'vehicle-sale', sourceId: v.id, description: `Araç galeriye satıldı: ${view.brand} ${view.name} (${v.plate})`, lines });
    await c.query(`UPDATE vehicles SET status='sold', sold_at=$2 WHERE id=$1`, [v.id, new Date(now)]);
    return { price, gain };
  });
}
