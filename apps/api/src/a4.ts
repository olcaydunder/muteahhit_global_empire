/**
 * A4: ekip (işe alım/çıkarma, maaş), satış yetkisi (danışman müşteriyle kendisi görüşür),
 * oyuncular arası arsa pazarı (iki şirket tek işlemde, kilit sırası id'ye göre) ve kiralama.
 */
import { feed } from './worldfeed';
import { ACCOUNTS, CANDIDATES_PER_ROLE, DISTRICTS, DomainError, MARKET_FEE, MAX_STAFF_PER_ROLE, SALES, SEVERANCE_DAYS, STAFF_ROLES, candidatesFor, dailyRent, decideOffer, effects, gameDay, pick, FIRST_NAMES, LAST_NAMES, type StaffRole, srng } from '@mge/domain';
import { WORLD_ID, withTx, type Tx } from './db';
import { cashOf, post } from './ledger';
import { STEP, closeQueue, companyOf, districtOf, notify, ownProject, projectReputation, sellUnit, staffSkill, type Ctx } from './game';

// ---------------- ekip ----------------
export async function staffInfo(ctx: Ctx, accountId: string) {
  const c = await ctx.db.connect();
  try {
    const co = await companyOf(c as any, accountId);
    const day = gameDay(ctx.now());
    const emps = (await c.query('SELECT id,role,name,skill,trait,salary_day,hired_day,candidate_key FROM employees WHERE company_id=$1 AND fired_at IS NULL ORDER BY role, skill DESC', [co.id])).rows;
    const taken = new Set((await c.query('SELECT candidate_key FROM employees WHERE company_id=$1', [co.id])).rows.map((r) => r.candidate_key));
    const skills: Record<string, number> = {};
    for (const r of STAFF_ROLES) skills[r.id] = await staffSkill(c as any, co.id, r.id);
    return {
      day,
      roles: STAFF_ROLES.map((r) => ({ ...r, max: MAX_STAFF_PER_ROLE, skill: skills[r.id], candidates: candidatesFor(co.id, day, r.id).filter((x) => !taken.has(x.key)) })),
      employees: emps,
      payroll: emps.reduce((a, e) => a + Number(e.salary_day), 0),
      effects: {
        salesSkill: effects.salesSkill(skills.satis), permitTime: effects.permitTime(skills.mimar), permitFee: effects.permitFee(skills.mimar),
        buildSpeed: effects.buildSpeed(skills.santiye), quality: effects.quality(skills.santiye),
      },
      severanceDays: SEVERANCE_DAYS,
      candidatesPerRole: CANDIDATES_PER_ROLE,
    };
  } finally { c.release(); }
}

export async function hire(ctx: Ctx, accountId: string, key: unknown) {
  if (typeof key !== 'string' || !/^\d+:(satis|mimar|santiye):\d$/.test(key)) throw new DomainError('VALIDATION', 'Geçersiz aday');
  const [dayStr, role, idx] = key.split(':');
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const now = ctx.now();
    const day = gameDay(now);
    if (Number(dayStr) !== day) throw new DomainError('CANDIDATE_GONE', 'Bu aday artık müsait değil; liste yenilendi', 409);
    const cand = candidatesFor(co.id, day, role as StaffRole)[Number(idx)];
    if (!cand) throw new DomainError('CANDIDATE_GONE', 'Aday bulunamadı', 404);
    const n = Number((await c.query('SELECT count(*) FROM employees WHERE company_id=$1 AND role=$2 AND fired_at IS NULL', [co.id, role])).rows[0].count);
    if (n >= MAX_STAFF_PER_ROLE) throw new DomainError('STAFF_LIMIT', `Bu rolde en fazla ${MAX_STAFF_PER_ROLE} kişi çalışabilir`, 409);
    if ((await cashOf(c, co.id)) < cand.salaryDay) throw new DomainError('INSUFFICIENT_CASH', 'İlk gün maaşı için nakit yetersiz', 409);
    let r;
    try {
      r = await c.query('INSERT INTO employees(company_id,role,candidate_key,name,skill,trait,salary_day,hired_day,paid_through_day) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$8) RETURNING id', [co.id, role, key, cand.name, cand.skill, cand.trait, cand.salaryDay, day]);
    } catch (e: any) { if (e?.code === '23505') throw new DomainError('CANDIDATE_GONE', 'Bu aday zaten işe alındı', 409); throw e; }
    await post(c, co.id, now, { source: 'salary', sourceId: `${r.rows[0].id}:${day}`, description: `${cand.name} işe alındı: ilk gün maaşı`, lines: [{ acct: ACCOUNTS.SALARY, debit: cand.salaryDay }, { acct: ACCOUNTS.CASH, credit: cand.salaryDay }] });
    return { id: r.rows[0].id, name: cand.name };
  });
}

export async function fire(ctx: Ctx, accountId: string, employeeId: string) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const e = (await c.query('SELECT * FROM employees WHERE id=$1 AND company_id=$2 FOR UPDATE', [employeeId, co.id])).rows[0];
    if (!e || e.fired_at) throw new DomainError('NOT_FOUND', 'Çalışan bulunamadı', 404);
    const now = ctx.now();
    const day = gameDay(now);
    const sev = Number(e.salary_day) * SEVERANCE_DAYS;
    const ok = (await cashOf(c, co.id)) >= sev;
    await post(c, co.id, now, { source: 'severance', sourceId: e.id, description: `${e.name} işten çıkarıldı: tazminat`, lines: [{ acct: ACCOUNTS.SALARY, debit: sev }, { acct: ok ? ACCOUNTS.CASH : ACCOUNTS.PAYABLE, credit: sev }] });
    if (!ok) await c.query('INSERT INTO payables(company_id,amount,description) VALUES ($1,$2,$3)', [co.id, sev, `${e.name} tazminatı`]);
    await c.query('UPDATE employees SET fired_at=$2, fired_day=$3 WHERE id=$1', [e.id, new Date(now), day]);
    // satış danışmanı kalmadıysa yetkiyi kapat
    if (e.role === 'satis') {
      const left = Number((await c.query(`SELECT count(*) FROM employees WHERE company_id=$1 AND role='satis' AND fired_at IS NULL`, [co.id])).rows[0].count);
      if (!left) await c.query('UPDATE projects SET auto_sales=false WHERE company_id=$1', [co.id]);
    }
    return { severance: sev };
  });
}

// ---------------- satış yetkisi ----------------
export async function setAutoSales(ctx: Ctx, accountId: string, projectId: string, b: any) {
  const enabled = !!b?.enabled;
  const minPct = Number(b?.minPct ?? 0.95);
  if (!Number.isFinite(minPct) || minPct < 0.5 || minPct > 1.5) throw new DomainError('VALIDATION', 'Alt sınır %50 ile %150 arasında olmalı');
  return withTx(ctx.db, async (c) => {
    const { co, p } = await ownProject(c, accountId, projectId);
    if (enabled && !(await staffSkill(c, co.id, 'satis'))) throw new DomainError('NO_SALES_AGENT', 'Önce Ekip ekranından bir satış danışmanı işe al', 409);
    await c.query('UPDATE projects SET auto_sales=$2, auto_min_pct=$3, version=version+1 WHERE id=$1', [p.id, enabled, minPct]);
    return { enabled, minPct };
  });
}

/**
 * Worker: yetki verilmiş projelerde danışman bekleyen müşterilerle kendisi görüşür.
 * Kurallar oyuncuyla aynıdır (decideOffer, gizli bütçe, tur sınırı); ilan fiyatından başlar, alt sınırın altına inmez.
 */
export async function autoSales(ctx: Ctx) {
  const rows = (await ctx.db.query(
    `SELECT p.id, p.company_id FROM projects p
     WHERE p.auto_sales AND p.status IN ('ready','completed') AND EXISTS (SELECT 1 FROM leads l WHERE l.project_id=p.id AND l.status='WAITING')
     ORDER BY p.auto_checked_at NULLS FIRST, p.id LIMIT $1`, [AUTO_SALES_BATCH])).rows;
  // Adil sıra: en uzun süredir bakılmayan proje önce; bir projedeki hata diğerlerini durdurmaz.
  for (const r of rows) {
    await ctx.db.query('UPDATE projects SET auto_checked_at=now() WHERE id=$1', [r.id]);
    try { await autoSalesProject(ctx, r); } catch (e) { console.error('autoSales proje hatası', r.id, e); }
  }
}
export const AUTO_SALES_BATCH = 100;
async function autoSalesProject(ctx: Ctx, r: { id: string; company_id: string }) {
  {
    await withTx(ctx.db, async (c) => {
      const co = (await c.query('SELECT * FROM companies WHERE id=$1 FOR UPDATE', [r.company_id])).rows[0];
      const q = (await c.query('SELECT * FROM sales_queues WHERE project_id=$1 FOR UPDATE', [r.id])).rows[0];
      const p = (await c.query('SELECT * FROM projects WHERE id=$1 FOR UPDATE', [r.id])).rows[0];
      if (!q || !p.auto_sales) return;
      const skill = await staffSkill(c, co.id, 'satis');
      if (!skill) return;
      const projRep = await projectReputation(c, co.id, p.id);
      const now = ctx.now();
      const leads = (await c.query(`SELECT * FROM leads WHERE project_id=$1 AND status='WAITING' AND expires_at > $2 ORDER BY seq FOR UPDATE`, [p.id, new Date(now)])).rows;
      let pending = q.pending_count;
      let next = q.next_arrival_at ? new Date(q.next_arrival_at).getTime() : null;
      for (const l of leads) {
        const units = (await c.query(`SELECT * FROM units WHERE project_id=$1 AND status='listed' FOR UPDATE`, [p.id])).rows;
        if (!units.length) break;
        const u = units.find((x) => x.id === l.unit_id) ?? units.find((x) => x.layout === l.pref_layout) ?? units[0];
        const list = Number(u.list_price);
        const floor = Math.round((list * Number(p.auto_min_pct)) / STEP) * STEP;
        await c.query(`UPDATE leads SET status='IN_NEGOTIATION', handled_by='danisman', opened_at=$2, unit_id=$3 WHERE id=$1`, [l.id, new Date(now), u.id]);
        // slot boşaldı: sıradaki müşteri 10 sn sonra
        if (pending >= SALES.maxWaiting && q.enabled) next = now + SALES.arrivalMs;
        pending = Math.max(0, pending - 1);
        let customer = Number(l.customer_offer);
        let result: 'sold' | 'lost' = 'lost';
        let reason = 'Anlaşma sağlanamadı';
        let price = list;
        for (let round = 0; round < SALES.maxRounds; round++) {
          if (customer >= floor && customer >= price - STEP) { price = customer; result = 'sold'; reason = 'Danışman müşteri teklifini kabul etti'; break; }
          const d = decideOffer({ leadId: l.id, round, price, fair: Number(u.market_value), hidden: Number(l.hidden_budget), lastCustomerOffer: customer, fit: u.layout === l.pref_layout ? Number(l.fit) : 0.5, urgency: Number(l.urgency), reputation: projRep, salesSkill: effects.salesSkill(skill), financingRisk: l.credit ? 0.3 : 0.1, patience: l.patience, step: STEP });
          await c.query('INSERT INTO lead_offers(lead_id,round,price,unit_id,outcome,counter,probability,reason) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING', [l.id, round, price, u.id, d.outcome, d.counter ?? null, d.p, d.reason]);
          if (d.outcome === 'accept') { result = 'sold'; reason = d.reason; break; }
          if (d.outcome === 'reject') { reason = d.reason; break; }
          customer = d.counter!;
          await c.query('UPDATE leads SET customer_offer=$2, rounds=rounds+1 WHERE id=$1', [l.id, customer]);
          // sonraki tur: aradaki farkın yarısı kadar in, alt sınırın altına inme
          price = Math.max(floor, Math.round(((price + customer) / 2) / STEP) * STEP);
          if (customer >= floor && round === SALES.maxRounds - 1) { price = customer; result = 'sold'; reason = 'Son turda müşteri teklifi kabul edildi'; }
        }
        if (result === 'sold') {
          const sale = await sellUnit(c, co, { ...l, customer_offer: price }, u, price, now);
          await notify(c, co.id, 'firsat', `Danışman ${u.code} dairesini ${Math.round(price / 100).toLocaleString('tr-TR')} ₺'ye sattı (kâr ${Math.round(sale.profit / 100).toLocaleString('tr-TR')} ₺).`, `project:${p.id}`, `auto-${l.id}`);
        } else {
          await c.query(`UPDATE leads SET status='LOST', closed_at=$2, close_reason=$3 WHERE id=$1`, [l.id, new Date(now), `Danışman: ${reason}`]);
        }
      }
      const still = (await c.query('SELECT enabled FROM sales_queues WHERE project_id=$1', [p.id])).rows[0];
      if (still?.enabled) await c.query('UPDATE sales_queues SET pending_count=$2, next_arrival_at=$3, version=version+1 WHERE project_id=$1', [p.id, pending, next === null ? null : new Date(next)]);
    });
  }
}

// ---------------- oyuncular arası arsa pazarı ----------------
export async function listParcel(ctx: Ctx, accountId: string, parcelId: string, price: unknown) {
  if (typeof price !== 'number' || !Number.isSafeInteger(price) || price <= 0) throw new DomainError('INVALID_AMOUNT', 'Geçersiz fiyat');
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const p = (await c.query('SELECT * FROM parcels WHERE id=$1 FOR UPDATE', [parcelId])).rows[0];
    if (!p || p.owner_company_id !== co.id) throw new DomainError('NOT_OWNER', 'Bu parsel senin değil', 403);
    if (p.status !== 'owned') throw new DomainError('PARCEL_IN_PROJECT', 'Projesi olan parsel satılamaz', 409);
    const fac = await c.query(`SELECT 1 FROM facilities WHERE parcel_id=$1 AND status<>'closed'`, [p.id]);
    if (fac.rowCount) throw new DomainError('PARCEL_BUSY', 'Üzerinde tesis olan parsel satılamaz; önce tesisi kapat', 409);
    const auc = await c.query(`SELECT 1 FROM auctions WHERE item_type='parcel' AND item_ref=$1 AND status='active'`, [p.id]);
    if (auc.rowCount) throw new DomainError('PARCEL_BUSY', 'Parsel mezatta', 409);
    try {
      const r = await c.query('INSERT INTO market_listings(parcel_id,seller_company_id,price) VALUES ($1,$2,$3) RETURNING id', [p.id, co.id, price]);
      await feed(c, co.id, 'pazar', `arsa pazarına parsel koydu: ${p.no} (${Math.round(price / 100).toLocaleString('tr-TR')} ₺)`, ctx.now());
      return { listingId: r.rows[0].id };
    } catch (e: any) { if (e?.code === '23505') throw new DomainError('ALREADY_LISTED', 'Bu parsel zaten pazarda', 409); throw e; }
  });
}

export async function cancelListing(ctx: Ctx, accountId: string, listingId: string) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const r = await c.query(`UPDATE market_listings SET status='cancelled', closed_at=now() WHERE id=$1 AND seller_company_id=$2 AND status='active' RETURNING id`, [listingId, co.id]);
    if (!r.rowCount) throw new DomainError('NOT_FOUND', 'Aktif ilan bulunamadı', 404);
    return { cancelled: true };
  });
}

export async function buyListing(ctx: Ctx, accountId: string, listingId: string) {
  return withTx(ctx.db, async (c) => {
    const buyer0 = await companyOf(c, accountId, false);
    const l0 = (await c.query('SELECT seller_company_id FROM market_listings WHERE id=$1', [listingId])).rows[0];
    if (!l0) throw new DomainError('NOT_FOUND', 'İlan bulunamadı', 404);
    if (l0.seller_company_id === buyer0.id) throw new DomainError('OWN_LISTING', 'Kendi ilanını satın alamazsın', 409);
    // iki şirket kilidi her zaman aynı sırada (kilitlenme önlenir)
    const ids = [buyer0.id, l0.seller_company_id].sort();
    const locked = (await c.query('SELECT * FROM companies WHERE id = ANY($1) ORDER BY id FOR UPDATE', [ids])).rows;
    const buyer = locked.find((x) => x.id === buyer0.id)!, seller = locked.find((x) => x.id === l0.seller_company_id)!;
    const l = (await c.query('SELECT * FROM market_listings WHERE id=$1 FOR UPDATE', [listingId])).rows[0];
    if (l.status !== 'active') throw new DomainError('LISTING_CLOSED', 'Bu ilan artık geçerli değil', 409);
    const p = (await c.query('SELECT * FROM parcels WHERE id=$1 FOR UPDATE', [l.parcel_id])).rows[0];
    if (p.owner_company_id !== seller.id || p.status !== 'owned') throw new DomainError('LISTING_CLOSED', 'Parsel artık satılamaz', 409);
    const price = Number(l.price);
    if ((await cashOf(c, buyer.id)) < price) throw new DomainError('INSUFFICIENT_CASH', 'Nakit yetersiz', 409);
    const now = ctx.now();
    const book = Number(p.acquired_price);
    const fee = Math.round(price * MARKET_FEE);
    const gain = price - book;
    await post(c, buyer.id, now, { source: 'market-buy', sourceId: l.id, description: `Pazardan arsa alımı: ${p.no} (${seller.name})`, lines: [{ acct: ACCOUNTS.LAND, debit: price }, { acct: ACCOUNTS.CASH, credit: price }] });
    const lines: { acct: string; debit?: number; credit?: number }[] = [{ acct: ACCOUNTS.CASH, debit: price - fee }, { acct: ACCOUNTS.COMMISSION, debit: fee }, { acct: ACCOUNTS.LAND, credit: book }];
    if (gain > 0) lines.push({ acct: ACCOUNTS.ASSET_GAIN, credit: gain });
    if (gain < 0) lines.push({ acct: ACCOUNTS.ASSET_GAIN, debit: -gain });
    await post(c, seller.id, now, { source: 'market-sell', sourceId: l.id, description: `Pazarda arsa satışı: ${p.no} (${buyer.name})`, lines });
    await c.query('UPDATE parcels SET owner_company_id=$2, acquired_price=$3, version=version+1 WHERE id=$1', [p.id, buyer.id, price]);
    await c.query(`UPDATE market_listings SET status='sold', buyer_company_id=$2, closed_at=$3 WHERE id=$1`, [l.id, buyer.id, new Date(now)]);
    await notify(c, seller.id, 'firsat', `${buyer.name}, pazardaki ${p.no} parselini ${Math.round(price / 100).toLocaleString('tr-TR')} ₺'ye satın aldı.`, 'market', `msold-${l.id}`);
    return { parcelId: p.id, price };
  });
}

export async function marketListings(ctx: Ctx, accountId: string) {
  const co = (await ctx.db.query('SELECT id FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId])).rows[0];
  const rows = (await ctx.db.query(
    `SELECT m.id, m.price, m.status, m.created_at, m.closed_at, m.seller_company_id, c.name seller_name, c.color seller_color,
            p.id parcel_id, p.no, p.district_id, p.city_id, p.area_m2, p.kaks, p.taks, p.max_floors, p.zoning, p.asking_price, b.name buyer_name
     FROM market_listings m JOIN companies c ON c.id=m.seller_company_id JOIN parcels p ON p.id=m.parcel_id LEFT JOIN companies b ON b.id=m.buyer_company_id
     WHERE m.status='active' OR m.closed_at > now() - interval '2 days' ORDER BY m.status='active' DESC, m.created_at DESC LIMIT 100`)).rows;
  const own = co ? (await ctx.db.query(`SELECT p.id, p.no, p.district_id, p.area_m2, p.acquired_price, p.asking_price FROM parcels p WHERE p.owner_company_id=$1 AND p.status='owned' AND NOT EXISTS (SELECT 1 FROM market_listings m WHERE m.parcel_id=p.id AND m.status='active')`, [co.id])).rows : [];
  return {
    listings: rows.map((r) => ({ ...r, district: districtOf(r.district_id).name, mine: r.seller_company_id === co?.id })),
    sellable: own.map((r) => ({ ...r, district: districtOf(r.district_id).name })),
    feePct: MARKET_FEE,
  };
}

// ---------------- kiralama ----------------
export async function rentUnit(ctx: Ctx, accountId: string, unitId: string) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const u = (await c.query('SELECT u.*, p.company_id, p.parcel_id, p.status pstatus FROM units u JOIN projects p ON p.id=u.project_id WHERE u.id=$1 FOR UPDATE OF u', [unitId])).rows[0];
    if (!u || u.company_id !== co.id) throw new DomainError('NOT_FOUND', 'Daire bulunamadı', 404);
    if (!['unlisted', 'listed'].includes(u.status) || !['ready', 'completed'].includes(u.pstatus)) throw new DomainError('INVALID_STATE', 'Yalnız tamamlanmış ve satılmamış daire kiraya verilir', 409);
    const parcel = (await c.query('SELECT district_id FROM parcels WHERE id=$1', [u.parcel_id])).rows[0];
    const rent = dailyRent(Number(u.market_value), districtOf(parcel.district_id).rentYield);
    const r = srng(`tenant:${u.id}:${gameDay(ctx.now())}`);
    const tenant = `${pick(r, FIRST_NAMES)} ${pick(r, LAST_NAMES)}`;
    await c.query(`UPDATE units SET status='rented', rent_day=$2, rented_at=$3, tenant_name=$4, version=version+1 WHERE id=$1`, [u.id, rent, new Date(ctx.now()), tenant]);
    const listedLeft = Number((await c.query(`SELECT count(*) FROM units WHERE project_id=$1 AND status='listed'`, [u.project_id])).rows[0].count);
    if (!listedLeft) { await c.query('SELECT 1 FROM sales_queues WHERE project_id=$1 FOR UPDATE', [u.project_id]); await closeQueue(c, u.project_id, 'Satılabilir daire kalmadı', ctx.now()); }
    return { rentDay: rent, tenant };
  });
}

export async function unrentUnit(ctx: Ctx, accountId: string, unitId: string) {
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const u = (await c.query('SELECT u.*, p.company_id FROM units u JOIN projects p ON p.id=u.project_id WHERE u.id=$1 FOR UPDATE OF u', [unitId])).rows[0];
    if (!u || u.company_id !== co.id || u.status !== 'rented') throw new DomainError('NOT_FOUND', 'Kiradaki daire bulunamadı', 404);
    await c.query(`UPDATE units SET status='unlisted', rent_day=NULL, rented_at=NULL, tenant_name=NULL, version=version+1 WHERE id=$1`, [u.id]);
    await c.query(`UPDATE projects SET status='ready' WHERE id=$1 AND status='completed'`, [u.project_id]);
    return { ok: true };
  });
}
