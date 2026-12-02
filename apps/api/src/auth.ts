import { argon2id, argon2Verify } from 'hash-wasm';
import { createHash, randomBytes } from 'node:crypto';
import { DomainError } from '@mge/domain';
import type { Db } from './db';

const SESSION_DAYS = 30;
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export async function hashPassword(pw: string) {
  return argon2id({ password: pw, salt: randomBytes(16), parallelism: 1, iterations: 3, memorySize: 19456, hashLength: 32, outputType: 'encoded' });
}

export function validateRegistration(b: any) {
  const fe: Record<string, string> = {};
  const email = String(b?.email ?? '').trim().toLowerCase();
  const username = String(b?.username ?? '').trim();
  const password = String(b?.password ?? '');
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email)) fe.email = 'Geçerli bir e-posta yaz';
  if (!/^[\p{L}0-9_.-]{3,24}$/u.test(username)) fe.username = 'Kullanıcı adı 3–24 karakter; harf, rakam, _ . -';
  if (password.length < 8 || password.length > 200) fe.password = 'Parola en az 8 karakter olmalı';
  if (Object.keys(fe).length) throw new DomainError('VALIDATION', 'Bilgileri kontrol et', 400, fe);
  return { email, username, password };
}

export async function register(db: Db, b: any, ua?: string) {
  const v = validateRegistration(b);
  if (/^npc[_-]/i.test(v.username) || /@npc\.invalid$/i.test(v.email)) throw new DomainError('VALIDATION', 'Bu kullanıcı adı yapay şirketlere ayrılmıştır', 400, { username: 'Ayrılmış ad' });
  const hash = await hashPassword(v.password);
  try {
    const r = await db.query('INSERT INTO accounts(email,username,password_hash,kvkk_accepted_at) VALUES ($1,$2,$3,$4) RETURNING id,username', [v.email, v.username, hash, b?.kvkk === true ? new Date() : null]);
    return createSession(db, r.rows[0].id, ua);
  } catch (e: any) {
    if (e?.code === '23505') throw new DomainError('ACCOUNT_EXISTS', 'Bu e-posta veya kullanıcı adı kullanımda', 409);
    throw e;
  }
}

export async function login(db: Db, b: any, ua?: string) {
  const id = String(b?.login ?? b?.email ?? '').trim().toLowerCase();
  const pw = String(b?.password ?? '');
  const r = await db.query('SELECT id,password_hash,banned_at,ban_reason FROM accounts WHERE deleted_at IS NULL AND (lower(email)=$1 OR lower(username)=$1)', [id]);
  const h = r.rowCount ? String(r.rows[0].password_hash) : '';
  // Sosyal girişle açılmış (parolasız) hesapta parola girişi yoktur; zamanlama yine eşitlenir.
  const ok = h.startsWith('$argon2') ? await argon2Verify({ password: pw, hash: h }) : (await hashPassword('zamanlama-esitleme'), false);
  if (!ok) throw new DomainError('INVALID_CREDENTIALS', 'E-posta/kullanıcı adı veya parola hatalı', 401);
  if (r.rows[0].banned_at) throw new DomainError('BANNED', `Bu hesap yönetim tarafından engellendi${r.rows[0].ban_reason ? `: ${r.rows[0].ban_reason}` : ''}`, 403);
  return createSession(db, r.rows[0].id, ua);
}

export async function createSession(db: Db, accountId: string, ua?: string) {
  const token = randomBytes(32).toString('base64url');
  await db.query(`INSERT INTO sessions(token_hash,account_id,expires_at,user_agent) VALUES ($1,$2,now()+interval '${SESSION_DAYS} days',$3)`, [sha(token), accountId, (ua ?? '').slice(0, 200)]);
  return { token, accountId, maxAgeSec: SESSION_DAYS * 86400 };
}

export async function accountFromToken(db: Db, token?: string) {
  if (!token) return null;
  const r = await db.query('SELECT a.id,a.username,a.email FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.token_hash=$1 AND s.expires_at>now() AND a.deleted_at IS NULL AND a.banned_at IS NULL', [sha(token)]);
  return r.rows[0] ?? null;
}

export async function logout(db: Db, token?: string) {
  if (token) await db.query('DELETE FROM sessions WHERE token_hash=$1', [sha(token)]);
}

export async function logoutAll(db: Db, accountId: string) {
  await db.query('DELETE FROM sessions WHERE account_id=$1', [accountId]);
}

/**
 * Paylaşımlı hız sınırı (PostgreSQL): çok süreçte ve yeniden başlatmadan sonra da geçerli.
 * Anahtar örn. `login:<ip>`; IP, yalnız yerel vekil (Caddy) güvenilir sayılarak alınır (app.ts trustProxy: 'loopback').
 */
export async function rateLimit(db: { query: Db['query'] }, key: string, max: number, windowMs: number, now = Date.now()) {
  const r = await db.query(
    `INSERT INTO rate_limits(key, n, reset_at) VALUES ($1, 1, $2)
     ON CONFLICT (key) DO UPDATE SET n = CASE WHEN rate_limits.reset_at <= $3 THEN 1 ELSE rate_limits.n + 1 END,
                                     reset_at = CASE WHEN rate_limits.reset_at <= $3 THEN $2 ELSE rate_limits.reset_at END
     RETURNING n`, [key.slice(0, 200), new Date(now + windowMs), new Date(now)]);
  if (Math.random() < 0.01) await db.query('DELETE FROM rate_limits WHERE reset_at < $1', [new Date(now - 86_400_000)]);
  if (Number(r.rows[0].n) > max) throw new DomainError('RATE_LIMITED', 'Çok fazla deneme; biraz bekle', 429);
}
