/**
 * Sunucu sırrı ve gizli anahtarlı rastgelelik.
 * Oyun sonuçları (müşteri bütçesi, pazarlık zarı, ihale gerçek maliyeti, imar/kaza/hasat sonuçları, altın fiyatı gürültüsü)
 * herkese açık kimliklerden türetiliyordu; kodu bilen biri bunları önceden hesaplayabilirdi. Artık her tohum HMAC-SHA256(sır, tohum) ile karılır.
 *
 * Sır kaynağı (üretim): kalıcı dosya (.game-secret, 0600); yoksa GAME_SECRET ya da rastgele değerle bir kez oluşturulur. Geliştirme/testte sabit değer.
 * Sır loglanmaz, istemciye gönderilmez.
 */
import { createHmac, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setSeedHasher } from '@mge/domain';

let installed = false;
function loadSecret(): string {
  const env = process.env.GAME_SECRET?.trim();
  if (env && env.length < 32) throw new Error('GAME_SECRET en az 32 karakter olmalı');
  if (process.env.NODE_ENV !== 'production') return env || 'gelistirme-ortami-sabit-sir-yalniz-yerel-kullanim';
  // Üretimde sır bir kez sabitlenir ve dosyada kalır: sonradan ortam değişkeni eklense de sır değişmez (altın fiyatı vb. sıçramaz).
  const file = process.env.GAME_SECRET_FILE ?? join(process.cwd(), '.game-secret');
  if (existsSync(file)) {
    const s = readFileSync(file, 'utf8').trim();
    if (s.length >= 32) return s;
  }
  const s = env || randomBytes(48).toString('base64url');
  writeFileSync(file, s + '\n', { mode: 0o600 });
  console.log('Sunucu sırrı sabitlendi');
  return s;
}

/** Gizli anahtarlı tohum karmasını kurar (idempotent). */
export function installSecretRng() {
  if (installed) return;
  const key = loadSecret();
  setSeedHasher((seed) => createHmac('sha256', key).update(seed).digest().readUInt32BE(0));
  installed = true;
}
