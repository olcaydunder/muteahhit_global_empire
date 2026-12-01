/**
 * Ekip (A4): rol, aday üretimi ve etkiler. Saf ve deterministik — aynı şirket + gün + rol aynı adayları verir.
 */
import { FIRST_NAMES, LAST_NAMES } from './catalog';
import { between, clamp, pick, rng } from './rng';

export type StaffRole = 'satis' | 'mimar' | 'santiye';
export const STAFF_ROLES: { id: StaffRole; name: string; effect: string; baseSalaryDay: number }[] = [
  { id: 'satis', name: 'Satış danışmanı', effect: 'Pazarlıkta kabul olasılığını artırır; satış yetkisi verilirse müşterilerle kendisi görüşür.', baseSalaryDay: 2_500_00 },
  { id: 'mimar', name: 'Mimar', effect: 'Ruhsat süresini ve proje bedelini düşürür.', baseSalaryDay: 3_200_00 },
  { id: 'santiye', name: 'Şantiye şefi', effect: 'İnşaatı hızlandırır ve kaliteyi yükseltir.', baseSalaryDay: 3_000_00 },
];
export const MAX_STAFF_PER_ROLE = 3;
export const CANDIDATES_PER_ROLE = 4;
export const SEVERANCE_DAYS = 3; // işten çıkarmada 3 günlük maaş tazminat

export interface Candidate { key: string; role: StaffRole; name: string; skill: number; salaryDay: number; trait: string }

const TRAITS: Record<StaffRole, string[]> = {
  satis: ['İkna gücü yüksek', 'Sabırlı', 'Yatırımcı ağı geniş', 'Aile müşterisinde iyi', 'Hızlı kapatır'],
  mimar: ['Belediye süreçlerini bilir', 'Detaycı', 'Yaratıcı cephe tasarımı', 'Maliyet bilinçli', 'Hızlı çizer'],
  santiye: ['İş güvenliğine titiz', 'Taşeron yönetiminde iyi', 'Zamanında teslim', 'Malzeme fireyi azaltır', 'Deneyimli'],
};

/** Gün bazlı aday havuzu: her oyun günü yenilenir. Maaş beceriyle artar. */
export function candidatesFor(companyId: string, day: number, role: StaffRole): Candidate[] {
  const base = STAFF_ROLES.find((r) => r.id === role)!.baseSalaryDay;
  return Array.from({ length: CANDIDATES_PER_ROLE }, (_, i) => {
    const r = rng(`cand:${companyId}:${day}:${role}:${i}`);
    const skill = Math.round(between(r, 30, 92));
    const salaryDay = Math.round((base * (0.55 + skill / 80) * between(r, 0.92, 1.08)) / 1000) * 1000;
    return { key: `${day}:${role}:${i}`, role, name: `${pick(r, FIRST_NAMES)} ${pick(r, LAST_NAMES)}`, skill, salaryDay, trait: pick(r, TRAITS[role]) };
  });
}

/** Bir roldeki en iyi çalışanın becerisi (0 = yok). Birden fazla çalışan azalan katkıyla ekler. */
export function roleSkill(skills: number[]): number {
  const s = [...skills].sort((a, b) => b - a);
  return clamp((s[0] ?? 0) + (s[1] ?? 0) * 0.25 + (s[2] ?? 0) * 0.1, 0, 100);
}

export const effects = {
  /** Pazarlık formülündeki satış becerisi (0..1). Ekipsiz 0,35. */
  salesSkill: (satis: number) => clamp(0.35 + satis * 0.006, 0, 0.95),
  /** Ruhsat süresi çarpanı: en iyi mimarla %40'a kadar kısalır. */
  permitTime: (mimar: number) => clamp(1 - mimar * 0.004, 0.6, 1),
  /** Proje/ruhsat bedeli çarpanı. */
  permitFee: (mimar: number) => clamp(1 - mimar * 0.0015, 0.85, 1),
  /** İnşaat hız çarpanı. */
  buildSpeed: (santiye: number) => 1 + santiye * 0.003,
  /** Kalite katkısı (puan). */
  quality: (santiye: number) => santiye / 20,
};

/** Kira: bölgenin brüt kira getirisi ile günlük kira (minor). */
export function dailyRent(marketValue: number, rentYield: number): number {
  return Math.max(1, Math.round((marketValue * rentYield) / 365));
}

/** Oyuncular arası pazar komisyonu (satıcıdan). */
export const MARKET_FEE = 0.02;
