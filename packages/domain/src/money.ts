/**
 * Para tam sayı "minor" birimde (kuruş / cent) tutulur. Kayan nokta para yoktur.
 * Number.MAX_SAFE_INTEGER kuruş ≈ 90 trilyon ₺; oyun sınırı bunun çok altında tutulur.
 */
export type MoneyMinor = number;

export const MONEY_LIMIT: MoneyMinor = 9_000_000_000_000_000; // 90 trilyon birim, güvenli aralık içinde

export function assertMoney(v: unknown, field = 'tutar'): MoneyMinor {
  if (typeof v !== 'number' || !Number.isFinite(v) || !Number.isInteger(v)) throw new DomainError('INVALID_AMOUNT', `${field} tam sayı olmalı`);
  if (Math.abs(v) > MONEY_LIMIT) throw new DomainError('INVALID_AMOUNT', `${field} izin verilen aralığın dışında`);
  return v;
}

/** Büyük birimden (₺) minor'a; yalnızca kullanıcı girişi ve katalog için. */
export function toMinor(major: number, digits = 2): MoneyMinor {
  if (!Number.isFinite(major)) throw new DomainError('INVALID_AMOUNT', 'Geçersiz tutar');
  return Math.round(major * 10 ** digits);
}

export function mulRound(a: MoneyMinor, factor: number): MoneyMinor {
  if (!Number.isFinite(factor)) throw new DomainError('INVALID_AMOUNT', 'Geçersiz çarpan');
  return Math.round(a * factor);
}

export const CURRENCY: Record<string, { symbol: string; digits: number; locale: string }> = {
  TRY: { symbol: '₺', digits: 2, locale: 'tr-TR' },
  EUR: { symbol: '€', digits: 2, locale: 'tr-TR' },
};

export function formatMoney(minor: MoneyMinor, currency = 'TRY', compact = false): string {
  const c = CURRENCY[currency] ?? CURRENCY.TRY;
  const major = minor / 10 ** c.digits;
  const abs = Math.abs(major);
  let s: string;
  if (compact && abs >= 1e9) s = (major / 1e9).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' Mr';
  else if (compact && abs >= 1e6) s = (major / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' Mn';
  else s = major.toLocaleString('tr-TR', { maximumFractionDigits: 0 });
  return `${s} ${c.symbol}`;
}

export class DomainError extends Error {
  constructor(public code: string, message: string, public status = 400, public fieldErrors?: Record<string, string>) {
    super(message);
  }
}
