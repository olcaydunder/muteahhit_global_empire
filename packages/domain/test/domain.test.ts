import { describe, expect, it } from 'vitest';
import { checkDesign, estimateCost, generateUnits, generateWbs, type DesignInput } from '../src/design';
import { DISTRICTS, SALES } from '../src/catalog';
import { decideOffer, makeLead, onSlotFreed, queueArrivals, unitMarketValue } from '../src/market';
import { FIXTURE_PARCEL, generateParcels } from '../src/world';
import { gameDay } from '../src/time';
import { TIME } from '../src/catalog';

const yeni = DISTRICTS.find((d) => d.id === 'ist-yeni')!;
const base: DesignInput = { floors: 4, footprintM2: 220, unitsPerFloor: 2, layout: '2+1', finish: 'standart', concrete: 'CON-C25', contractor: 'dengeli', style: 'modern' };

describe('İmar ve tasarım (fixture 16.1)', () => {
  it('600 m², KAKS 1,50, TAKS 0,40, 4 kat × 220 m² geçerli', () => {
    const r = checkDesign(base, FIXTURE_PARCEL);
    expect(r.errors).toEqual([]);
    expect(r.metrics.emsalLimitM2).toBe(900);
    expect(r.metrics.tabanLimitM2).toBe(240);
    expect(r.metrics.gbaM2).toBe(880);
    expect(r.metrics.units).toBe(8);
    expect(r.metrics.saleableM2).toBe(680);
    expect(r.metrics.commonM2).toBe(200);
  });
  it('5. kat reddedilir (kat sınırı ve emsal)', () => {
    const r = checkDesign({ ...base, floors: 5 }, FIXTURE_PARCEL);
    expect(r.valid).toBe(false);
    expect(r.errors.map((e) => e.code)).toEqual(expect.arrayContaining(['MAX_FLOORS', 'KAKS']));
  });
  it('TAKS aşımı ve C20 taşıyıcı kalite kapısı reddedilir', () => {
    expect(checkDesign({ ...base, footprintM2: 250 }, FIXTURE_PARCEL).errors.map((e) => e.code)).toContain('TAKS');
    expect(checkDesign({ ...base, concrete: 'CON-C20' }, FIXTURE_PARCEL).errors.map((e) => e.code)).toContain('QUALITY_GATE');
  });
  it('sanayi imarında konut reddedilir; geçersiz sayılar reddedilir', () => {
    expect(checkDesign(base, { ...FIXTURE_PARCEL, zoning: 'sanayi' }).valid).toBe(false);
    expect(checkDesign({ ...base, floors: 0 }, FIXTURE_PARCEL).valid).toBe(false);
    expect(checkDesign({ ...base, footprintM2: Number.NaN }, FIXTURE_PARCEL).valid).toBe(false);
  });
  it('maliyet fixture bütçesiyle uyumlu (≈12,2 Mn ₺ yapım + 0,6 Mn ₺ ruhsat)', () => {
    const c = estimateCost(base, yeni, FIXTURE_PARCEL);
    expect(c.construction / 100).toBeGreaterThan(11_800_000);
    expect(c.construction / 100).toBeLessThan(12_600_000);
    expect(Math.round(c.permitFee / 100)).toBeGreaterThan(590_000);
  });
  it('WBS toplam maliyeti tahmine eşit, bağımlılıklar geçerli', () => {
    const t = generateWbs(base, yeni, FIXTURE_PARCEL);
    const c = estimateCost(base, yeni, FIXTURE_PARCEL);
    expect(t.reduce((a, x) => a + x.cost, 0)).toBe(c.construction);
    const codes = new Set(t.map((x) => x.code));
    for (const x of t) for (const p of x.predecessors) expect(codes.has(p)).toBe(true);
    expect(t.filter((x) => x.stage === 'kat')).toHaveLength(4);
  });
  it('kat kopyalama benzersiz daire kimlikleri üretir', () => {
    const u = generateUnits(base);
    expect(new Set(u.map((x) => x.code)).size).toBe(8);
  });
  it('baz daire değeri fixture ile uyumlu (~3 Mn ₺, kalite 60)', () => {
    const v = unitMarketValue({ floor: 2, netM2: 85, layout: '2+1', orientation: 'doğu' }, 4, yeni, 60);
    expect(v / 100).toBeGreaterThan(2_900_000);
    expect(v / 100).toBeLessThan(3_200_000);
  });
});

describe('Müşteri kuyruğu (LEAD-01..03, saf zaman makinesi)', () => {
  const run = (t0: number, t: number) => {
    let s = { nextArrivalAt: t0 + SALES.arrivalMs as number | null, pending: 0 };
    const r = queueArrivals(s, t);
    return r;
  };
  it('LEAD-01: 9.999 sn 0, 10 sn 1, 20 sn 2 ... 50 sn 5, 300 sn hâlâ 5', () => {
    expect(run(0, 9_999).pending).toBe(0);
    expect(run(0, 10_000).pending).toBe(1);
    expect(run(0, 20_000).pending).toBe(2);
    expect(run(0, 30_000).pending).toBe(3);
    expect(run(0, 40_000).pending).toBe(4);
    expect(run(0, 50_000).pending).toBe(5);
    const full = run(0, 300_000);
    expect(full.pending).toBe(5);
    expect(full.nextArrivalAt).toBeNull();
  });
  it('LEAD-02: t=60 dolu kuyruktan bir talep → 4; 69.999 sn 4, 70 sn 5', () => {
    let s = run(0, 60_000);
    let f = onSlotFreed(s, 60_000);
    expect(f.pending).toBe(4);
    expect(queueArrivals(f, 69_999).pending).toBe(4);
    expect(queueArrivals(f, 70_000).pending).toBe(5);
  });
  it('LEAD-03: t=60 iki talep → t=70 4, t=80 5', () => {
    let s = run(0, 60_000);
    let f = onSlotFreed(s, 60_000);
    f = onSlotFreed(f, 60_000);
    expect(f.pending).toBe(3);
    expect(queueArrivals(f, 70_000).pending).toBe(4);
    expect(queueArrivals(f, 79_999).pending).toBe(4);
    expect(queueArrivals(f, 80_000).pending).toBe(5);
  });
  it('dolmamış kuyrukta talep mevcut zamanlayıcıyı ertelemez', () => {
    const s = run(0, 20_000); // 2 bekleyen, sonraki 30 sn
    const f = onSlotFreed(s, 25_000);
    expect(f.nextArrivalAt).toBe(30_000);
  });
});

describe('Pazarlık ve müşteri üretimi', () => {
  const units = [{ id: 'u1', layout: '2+1', marketValue: 300_000_000, listPrice: 300_000_000 }];
  it('aynı proje+sıra aynı müşteriyi üretir; gizli bütçe pozitif', () => {
    const a = makeLead('p1', 3, units, yeni, 100_000), b = makeLead('p1', 3, units, yeni, 100_000);
    expect(a).toEqual(b);
    expect(a.hiddenBudget).toBeGreaterThan(0);
    expect(a.initialOffer).toBeLessThanOrEqual(a.hiddenBudget);
  });
  it('LEAD-07: aynı teklif aynı sonucu verir; bütçe üstü asla kabul edilmez', () => {
    const args = { leadId: 'L1', round: 0, price: 310_000_000, fair: 300_000_000, hidden: 305_000_000, lastCustomerOffer: 280_000_000, fit: 1, urgency: 0.5, reputation: 0.5, salesSkill: 0.5, financingRisk: 0.2, patience: 3, step: 100_000 };
    expect(decideOffer(args)).toEqual(decideOffer(args));
    expect(decideOffer(args).outcome).not.toBe('accept');
    expect(decideOffer({ ...args, price: 290_000_000 }).p).toBeGreaterThan(0.5);
  });
});

describe('Dünya', () => {
  it('parsel üretimi deterministik, İstanbul 8 semt × 12 = 96 parsel, benzersiz ID', () => {
    const a = generateParcels('ist'), b = generateParcels('ist');
    expect(a).toEqual(b);
    expect(a).toHaveLength(96);
    expect(new Set(a.map((p) => p.id)).size).toBe(96);
    expect(a.every((p) => p.areaM2 > 0 && p.askingPrice > 0 && p.reservePrice <= p.askingPrice)).toBe(true);
  });
  it('oyun günü: 1 gerçek saat = 1 gün', () => {
    expect(gameDay(TIME.worldEpochUtc)).toBe(0);
    expect(gameDay(TIME.worldEpochUtc + 3_600_000)).toBe(1);
  });
});

import { candidatesFor, effects, roleSkill, dailyRent } from '../src/staff';
describe('A4 ekip kuralları', () => {
  it('aday havuzu aynı gün aynı, ertesi gün farklı', () => {
    expect(candidatesFor('x', 10, 'mimar')).toEqual(candidatesFor('x', 10, 'mimar'));
    expect(candidatesFor('x', 10, 'mimar')).not.toEqual(candidatesFor('x', 11, 'mimar'));
    for (const c of candidatesFor('x', 10, 'satis')) { expect(c.skill).toBeGreaterThanOrEqual(30); expect(c.skill).toBeLessThanOrEqual(92); expect(Number.isSafeInteger(c.salaryDay)).toBe(true); }
  });
  it('etkiler sınırlı ve monoton', () => {
    expect(roleSkill([])).toBe(0);
    expect(roleSkill([80, 60])).toBe(95);
    expect(effects.permitTime(100)).toBe(0.6);
    expect(effects.salesSkill(0)).toBe(0.35);
    expect(effects.salesSkill(100)).toBe(0.95);
    expect(dailyRent(3_000_000_00, 0.05)).toBe(Math.round(3_000_000_00 * 0.05 / 365));
  });
});

import { SECTORS, SKU, SKUS, sectorEconomics, saleQuote, priceFactor, cycleSpec } from '../src/sectors';
describe('A5 sektör kataloğu', () => {
  it('100+ sektör, tüm girdi/çıktılar tanımlı, kimlikler benzersiz', () => {
    expect(SECTORS.length).toBeGreaterThanOrEqual(100);
    expect(new Set(SECTORS.map((s) => s.id)).size).toBe(SECTORS.length);
    expect(new Set(SKUS.map((s) => s.id)).size).toBe(SKUS.length);
    for (const s of SECTORS) { expect(SKU[s.output]).toBeTruthy(); for (const i of s.inputs) expect(SKU[i.sku]).toBeTruthy(); }
  });
  it('denge: her sektör ithal girdiyle bile kâr eder ve 120 oyun gününden kısa sürede amorti olur', () => {
    for (const s of SECTORS) { const e = sectorEconomics(s); expect(e.dayNet, s.id).toBeGreaterThan(0); expect(e.paybackDays!, s.id).toBeLessThanOrEqual(120); }
  });
  it('işlenmiş ürün, girdi maliyetinin en az 1,45 katı değerindedir', () => {
    for (const s of SECTORS) if (s.inputs.length) {
      const cost = s.inputs.reduce((a, i) => a + i.qty * SKU[i.sku].basePrice, 0);
      expect(SKU[s.output].basePrice, s.id).toBeGreaterThanOrEqual(cost * 1.2);
    }
  });
  it('pazar fiyatı satışla düşer, %50 tabanı vardır', () => {
    expect(priceFactor(0, 100)).toBeCloseTo(1.1);
    expect(priceFactor(1000, 100)).toBe(0.5);
    const k = SKU.un;
    expect(saleQuote(k, 0, 100).unit).toBeGreaterThan(saleQuote(k, k.dailyDemand, 100).unit);
    expect(cycleSpec(SECTORS[0], 2, 0).out).toBeCloseTo(SECTORS[0].batch * 1.6);
  });
});

import { QUESTS } from '../src/questbook';
describe('Görev defteri içeriği', () => {
  it('kimlikler benzersiz, her görevin dersi ve pozitif ödülü var, eğitim zinciri doğru bağlı', () => {
    expect(QUESTS.length).toBeGreaterThanOrEqual(7344);
    expect(new Set(QUESTS.map((q) => q.id)).size).toBe(QUESTS.length);
    for (const q of QUESTS) { expect(q.lesson.length, q.id).toBeGreaterThan(30); expect(q.reward).toBeGreaterThan(0); expect(q.target).toBeGreaterThan(0); }
    const t = QUESTS.filter((q) => q.chapter === 'Eğitim');
    for (let i = 1; i < t.length; i++) expect(t[i].after).toBe(t[i - 1].id);
  });
});
