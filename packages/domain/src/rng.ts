/** Tohum tabanlı deterministik RNG. Simülasyon kararlarında Math.random kullanılmaz. */
export function hashString(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Tohum karma işlevi. Sunucu açılışta setSeedHasher ile gizli anahtarlı (HMAC) bir karma kurar; böylece
 * müşteri bütçesi, pazarlık zarı, ihale gerçek maliyeti, imar/kaza sonuçları gibi değerler kodu bilen biri
 * tarafından herkese açık kimliklerden önceden hesaplanamaz. İstemci bu işlevi kullanmaz.
 */
let seedHasher: (seed: string) => number = (s) => hashString(`gizli:${s}`);
export function setSeedHasher(fn: (seed: string) => number) { seedHasher = fn; }
export function seedHash(seed: string): number { return seedHasher(seed) >>> 0; }

/** Herkese açık deterministik RNG (harita/parsel üretimi gibi gizli olmayan şeyler). */
export function rng(seed: string): () => number { return mulberry(hashString(seed)); }
/** Gizli anahtarlı RNG: oyuncunun önceden bilmemesi gereken sonuçlar (bütçe, pazarlık, ihale maliyeti, imar, kaza, hasat şansı…). */
export function srng(seed: string): () => number { return mulberry(seedHash(seed)); }
function mulberry(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(r: () => number, arr: readonly T[]): T {
  return arr[Math.floor(r() * arr.length)];
}

export function between(r: () => number, lo: number, hi: number): number {
  return lo + (hi - lo) * r();
}

/** Yaklaşık normal dağılım (Box-Muller), sınırlandırılmış. */
export function normal(r: () => number, mean: number, sd: number, lo: number, hi: number): number {
  const u = Math.max(1e-9, r()), v = r();
  const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  return Math.min(hi, Math.max(lo, mean + z * sd));
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
