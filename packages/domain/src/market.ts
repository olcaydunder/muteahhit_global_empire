/** Daire piyasa değeri, müşteri üretimi ve pazarlık kararları. Kurgusal oyun modeli. */
import { CUSTOMER_PROFILES, FIRST_NAMES, LAST_NAMES, LAYOUTS, SALES, type DistrictDef } from './catalog';
import type { MoneyMinor } from './money';
import { between, clamp, normal, pick, rng, srng } from './rng';

export const qualityFactor = (q: number) => clamp(1 + (q - 60) * 0.008, 0.75, 1.32);

export function unitMarketValue(u: { floor: number; netM2: number; layout: string; orientation: string }, floors: number, dist: Pick<DistrictDef, 'saleM2' | 'type'>, quality: number): MoneyMinor {
  let floorF = u.floor === 1 ? 0.96 : 1 + Math.min(0.1, (u.floor - 1) * 0.015);
  if (u.floor === floors && floors > 1) floorF += 0.03;
  const orient = u.orientation === 'güney' ? 1.03 : u.orientation === 'kuzey' ? 0.96 : 1;
  const view = dist.type === 'sahil' && u.floor >= 3 ? 1.05 : 1;
  const lay = LAYOUTS.find((l) => l.id === u.layout);
  const bias = lay?.demandBias[dist.type] ?? 1;
  const layoutF = 1 + (bias - 1) * 0.5;
  return Math.round(u.netM2 * dist.saleM2 * floorF * orient * view * layoutF * qualityFactor(quality));
}

/** Listeleme önerisi aralığı */
export function suggestedPrice(mv: MoneyMinor) { return { low: Math.round(mv * 0.95), mid: mv, high: Math.round(mv * 1.08) }; }

export interface LeadSeed {
  profileId: string; profileName: string; name: string; prefLayout: string; unitId: string | null;
  hiddenBudget: MoneyMinor; visibleLow: MoneyMinor; visibleHigh: MoneyMinor; initialOffer: MoneyMinor;
  patience: number; urgency: number; fit: number; downPct: number; credit: boolean;
}

interface ListedUnit { id: string; layout: string; marketValue: MoneyMinor; listPrice: MoneyMinor }

const roundTo = (v: number, step: number) => Math.max(step, Math.round(v / step) * step);

/** Projeye gelen bir müşteriyi tohumdan deterministik üretir. */
export function makeLead(projectId: string, seq: number, units: ListedUnit[], dist: Pick<DistrictDef, 'demand' | 'type'>, step: MoneyMinor): LeadSeed {
  const r = srng(`lead:${projectId}:${seq}`);
  const avail = new Set(units.map((u) => u.layout));
  const candidates = CUSTOMER_PROFILES.filter((p) => p.layouts.some((l) => avail.has(l)));
  const prof = pick(r, candidates.length ? candidates : CUSTOMER_PROFILES);
  const okLayouts = prof.layouts.filter((l) => avail.has(l));
  const prefLayout = okLayouts.length ? pick(r, okLayouts) : pick(r, prof.layouts);
  const pool = units.filter((u) => u.layout === prefLayout);
  const target = (pool.length ? pool : units).slice().sort((a, b) => a.listPrice - b.listPrice)[Math.floor(r() * Math.max(1, (pool.length ? pool : units).length))] ?? null;
  const fair = target ? target.marketValue : 0;
  const fit = pool.length ? 1 : 0.55;
  const hidden = Math.round(fair * prof.budgetMult * normal(r, 1, 0.12, 0.72, 1.32) * clamp(dist.demand, 0.85, 1.12));
  const barg = r() < 0.04 ? between(r, 1.03, 1.12) : between(r, 0.82, 1.03);
  const pressure = clamp(dist.demand, 0.9, 1.08);
  const initial = roundTo(Math.min(hidden, fair * barg * (fit === 1 ? 1 : 0.94) * pressure), step);
  const vLow = roundTo(hidden * between(r, 0.8, 0.9), step);
  const vHigh = Math.max(vLow, roundTo(hidden * between(r, 0.98, 1.06), step));
  return {
    profileId: prof.id, profileName: prof.name, name: `${pick(r, FIRST_NAMES)} ${pick(r, LAST_NAMES)}`, prefLayout,
    unitId: target?.id ?? null, hiddenBudget: hidden, visibleLow: vLow, visibleHigh: vHigh, initialOffer: Math.min(initial, hidden),
    patience: prof.patience, urgency: prof.urgency, fit, downPct: Math.round(between(r, 20, 100)), credit: r() < 0.45,
  };
}

export const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

/** Oyuncunun teklif ettiği fiyata müşterinin kararı. Aynı (lead, tur, fiyat) her zaman aynı sonucu verir. */
export function decideOffer(args: { leadId: string; round: number; price: MoneyMinor; fair: MoneyMinor; hidden: MoneyMinor; lastCustomerOffer: MoneyMinor; fit: number; urgency: number; reputation: number; salesSkill: number; financingRisk: number; patience: number; step: MoneyMinor }):
  { outcome: 'accept' | 'counter' | 'reject'; p: number; counter?: MoneyMinor; reason: string } {
  const { leadId, round, price, fair, hidden } = args;
  const over = Math.max(0, price / Math.max(1, fair) - 1);
  const logit = 1.2 + 2.0 * args.fit + 1.1 * args.urgency + 0.7 * args.reputation + 0.6 * args.salesSkill - 7.0 * over - 2.0 * args.financingRisk - 0.35 * round;
  let p = clamp(sigmoid(logit), 0.03, 0.97);
  if (price > hidden) p = 0;
  const roll = srng(`offer:${leadId}:${round}:${price}`)();
  if (roll < p) return { outcome: 'accept', p, reason: price <= fair ? 'Fiyat ve daire tercihlerle uyumlu' : 'Fiyat yüksek ama müşteri istekli' };
  const roundsLeft = round + 1 < Math.min(SALES.maxRounds, args.patience + 1);
  if (roundsLeft) {
    const target = Math.min(hidden, Math.max(args.lastCustomerOffer, (args.lastCustomerOffer + Math.min(price, hidden)) / 2));
    const counter = Math.max(args.lastCustomerOffer, Math.floor(target / args.step) * args.step);
    return { outcome: 'counter', p, counter, reason: price > hidden ? 'Bütçesinin üstünde; karşı teklif verdi' : 'Pazarlık etmek istiyor' };
  }
  return { outcome: 'reject', p, reason: price > hidden ? 'Fiyat bütçesini aşıyor; vazgeçti' : 'Sabrı tükendi' };
}

/**
 * Satış kuyruğu zaman makinesi (saf fonksiyon). Sunucu worker'ı bunu satır kilidiyle çalıştırır.
 * now >= nextArrivalAt iken ve bekleyen < 5 ise 10 sn aralıklı varışları üretir (geriye dönük en fazla boş slot kadar).
 */
export function queueArrivals(state: { nextArrivalAt: number | null; pending: number }, now: number): { arrivals: number[]; nextArrivalAt: number | null; pending: number } {
  const arrivals: number[] = [];
  let next = state.nextArrivalAt;
  let pending = state.pending;
  while (next !== null && next <= now && pending < SALES.maxWaiting) {
    arrivals.push(next);
    pending++;
    next = pending >= SALES.maxWaiting ? null : next + SALES.arrivalMs;
  }
  return { arrivals, nextArrivalAt: next, pending };
}

/** Bekleyen bir müşteri kuyruktan çıktığında (görüşme, süre dolması) zamanlayıcı kuralı. */
export function onSlotFreed(state: { nextArrivalAt: number | null; pending: number }, at: number) {
  const pending = Math.max(0, state.pending - 1);
  const nextArrivalAt = state.nextArrivalAt === null ? at + SALES.arrivalMs : state.nextArrivalAt;
  return { pending, nextArrivalAt };
}
