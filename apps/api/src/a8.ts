/**
 * A8: Google / Facebook ile giriş (ortam değişkeniyle açılır), KVKK veri dökümü ve hesap silme.
 * Sağlayıcı anahtarları depoda tutulmaz: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, FACEBOOK_APP_ID, FACEBOOK_APP_SECRET, PUBLIC_URL.
 */
import { randomBytes } from 'node:crypto';
import { DomainError } from '@mge/domain';
import { WORLD_ID, withTx, type Db } from './db';
import { createSession } from './auth';

export type FetchLike = (url: string, init?: any) => Promise<{ ok: boolean; status: number; json: () => Promise<any> }>;
export interface OAuthEnv { GOOGLE_CLIENT_ID?: string; GOOGLE_CLIENT_SECRET?: string; FACEBOOK_APP_ID?: string; FACEBOOK_APP_SECRET?: string; PUBLIC_URL?: string }

export function providers(env: OAuthEnv) {
  return {
    google: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.PUBLIC_URL),
    facebook: !!(env.FACEBOOK_APP_ID && env.FACEBOOK_APP_SECRET && env.PUBLIC_URL),
  };
}
const redirectUri = (env: OAuthEnv, p: string) => `${env.PUBLIC_URL!.replace(/\/$/, '')}/api/auth/oauth/${p}/callback`;

export function oauthStartUrl(env: OAuthEnv, provider: string) {
  const en = providers(env);
  const state = randomBytes(18).toString('base64url');
  if (provider === 'google' && en.google) {
    const q = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID!, redirect_uri: redirectUri(env, 'google'), response_type: 'code', scope: 'openid email profile', state, prompt: 'select_account' });
    return { url: `https://accounts.google.com/o/oauth2/v2/auth?${q}`, state };
  }
  if (provider === 'facebook' && en.facebook) {
    const q = new URLSearchParams({ client_id: env.FACEBOOK_APP_ID!, redirect_uri: redirectUri(env, 'facebook'), response_type: 'code', scope: 'email,public_profile', state });
    return { url: `https://www.facebook.com/v19.0/dialog/oauth?${q}`, state };
  }
  throw new DomainError('PROVIDER_DISABLED', 'Bu giriş yöntemi henüz etkin değil', 404);
}

/** Sağlayıcıdan kimlik al (kod → erişim anahtarı → kullanıcı bilgisi). */
async function fetchIdentity(env: OAuthEnv, provider: string, code: string, f: FetchLike) {
  if (provider === 'google') {
    const tok = await f('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID!, client_secret: env.GOOGLE_CLIENT_SECRET!, redirect_uri: redirectUri(env, 'google'), grant_type: 'authorization_code' }).toString(),
    });
    if (!tok.ok) throw new DomainError('OAUTH_FAILED', 'Google girişi doğrulanamadı', 401);
    const t = await tok.json();
    const ui = await f('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: `Bearer ${t.access_token}` } });
    if (!ui.ok) throw new DomainError('OAUTH_FAILED', 'Google kullanıcı bilgisi alınamadı', 401);
    const u = await ui.json();
    return { subject: String(u.sub), email: u.email_verified ? String(u.email ?? '').toLowerCase() : null, name: String(u.given_name ?? u.name ?? 'oyuncu') };
  }
  const q = new URLSearchParams({ client_id: env.FACEBOOK_APP_ID!, client_secret: env.FACEBOOK_APP_SECRET!, redirect_uri: redirectUri(env, 'facebook'), code });
  const tok = await f(`https://graph.facebook.com/v19.0/oauth/access_token?${q}`);
  if (!tok.ok) throw new DomainError('OAUTH_FAILED', 'Facebook girişi doğrulanamadı', 401);
  const t = await tok.json();
  const ui = await f(`https://graph.facebook.com/me?fields=id,name,email&access_token=${encodeURIComponent(t.access_token)}`);
  if (!ui.ok) throw new DomainError('OAUTH_FAILED', 'Facebook kullanıcı bilgisi alınamadı', 401);
  const u = await ui.json();
  return { subject: String(u.id), email: u.email ? String(u.email).toLowerCase() : null, name: String(u.name ?? 'oyuncu').split(' ')[0] };
}

export async function oauthCallback(db: Db, env: OAuthEnv, provider: string, code: string, state: string, cookieState: string | undefined, f: FetchLike, ua?: string) {
  if (!providers(env)[provider as 'google' | 'facebook']) throw new DomainError('PROVIDER_DISABLED', 'Bu giriş yöntemi etkin değil', 404);
  if (!code || !state || !cookieState || state !== cookieState) throw new DomainError('OAUTH_STATE', 'Giriş isteği doğrulanamadı; tekrar dene', 400);
  const id = await fetchIdentity(env, provider, code, f);
  const accountId = await withTx(db, async (c) => {
    const ex = (await c.query('SELECT o.account_id FROM oauth_identities o JOIN accounts a ON a.id=o.account_id WHERE o.provider=$1 AND o.subject=$2 AND a.deleted_at IS NULL', [provider, id.subject])).rows[0];
    if (ex) return ex.account_id as string;
    let acc = id.email ? (await c.query('SELECT id FROM accounts WHERE lower(email)=$1 AND deleted_at IS NULL', [id.email])).rows[0] : null;
    if (!acc) {
      const base = (id.name.normalize('NFKC').replace(/[^\p{L}0-9_.-]/gu, '').slice(0, 14) || 'oyuncu');
      let username = base.length >= 3 ? base : `${base}oyuncu`;
      for (let i = 0; i < 20; i++) {
        const taken = (await c.query('SELECT 1 FROM accounts WHERE lower(username)=lower($1) AND deleted_at IS NULL', [username])).rowCount;
        if (!taken) break;
        username = `${base.slice(0, 14)}${Math.floor(1000 + Math.random() * 9000)}`;
      }
      const email = id.email ?? `${provider}-${id.subject}@giris.invalid`;
      // Parolasız hesap: parola ile giriş yapılamaz ('!' hiçbir argon2 özetiyle eşleşmez)
      acc = (await c.query(`INSERT INTO accounts(email,username,password_hash,kvkk_accepted_at) VALUES ($1,$2,'!',now()) RETURNING id`, [email, username])).rows[0];
    }
    await c.query('INSERT INTO oauth_identities(provider,subject,account_id,email) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING', [provider, id.subject, acc.id, id.email]);
    return acc.id as string;
  });
  return createSession(db, accountId, ua);
}

// ---------------- KVKK ----------------
export async function exportData(db: Db, accountId: string) {
  await db.query(`INSERT INTO privacy_requests(account_id,kind,completed_at) VALUES ($1,'export',now())`, [accountId]);
  const q = async (sql: string, p: unknown[]) => (await db.query(sql, p)).rows;
  const account = (await q('SELECT id, email, username, created_at, kvkk_accepted_at FROM accounts WHERE id=$1', [accountId]))[0];
  const company = (await q('SELECT id, name, short_name, color, scenario, reputation, delivered_projects, created_at FROM companies WHERE account_id=$1 AND world_id=$2', [accountId, WORLD_ID]))[0] ?? null;
  const coId = company?.id ?? '00000000-0000-0000-0000-000000000000';
  return {
    olusturulma: new Date().toISOString(),
    aciklama: 'KVKK m.11 kapsamında hesabına ait kişisel veriler ve oyun kayıtların. Oyun karakterleri, müşteriler ve çalışanlar kurgusaldır.',
    hesap: account,
    sosyal_giris: await q('SELECT provider, email, created_at FROM oauth_identities WHERE account_id=$1', [accountId]),
    oturumlar: await q('SELECT created_at, expires_at, user_agent FROM sessions WHERE account_id=$1', [accountId]),
    sirket: company,
    subeler: await q('SELECT country_code, reputation, delivered, opened_at FROM branches WHERE company_id=$1', [coId]),
    projeler: await q('SELECT name, status, created_at, completed_at FROM projects WHERE company_id=$1', [coId]),
    tesisler: await q('SELECT name, sector_id, level, status, created_at FROM facilities WHERE company_id=$1', [coId]),
    arkadaslar: await q(`SELECT a.username, f.status, f.created_at FROM friendships f JOIN accounts a ON a.id = CASE WHEN f.requester_id=$1 THEN f.addressee_id ELSE f.requester_id END WHERE f.requester_id=$1 OR f.addressee_id=$1`, [accountId]),
    gonderilen_mesajlar: await q('SELECT channel, body, created_at FROM messages WHERE sender_id=$1 ORDER BY id', [accountId]),
    alinan_mesajlar: await q('SELECT m.body, m.created_at, a.username gonderen FROM messages m JOIN accounts a ON a.id=m.sender_id WHERE m.recipient_id=$1 ORDER BY m.id', [accountId]),
    defter_ozeti: await q('SELECT source, count(*)::int adet FROM journal_entries WHERE company_id=$1 GROUP BY source ORDER BY source', [coId]),
  };
}

/** Hesabı siler: kişisel veriler kalıcı olarak anonimleştirilir; oyun dünyasının muhasebe bütünlüğü için şirket defteri kişisel veri içermeden kalır. */
export async function deleteAccount(db: Db, accountId: string, confirm: unknown) {
  if (String(confirm ?? '').trim().toLocaleUpperCase('tr') !== 'SİL') throw new DomainError('VALIDATION', 'Onay için kutuya SİL yaz');
  await withTx(db, async (c) => {
    const short = accountId.slice(0, 8);
    await c.query(`INSERT INTO privacy_requests(account_id,kind,completed_at) VALUES ($1,'delete',now())`, [accountId]);
    await c.query(`UPDATE accounts SET email=$2, username=$3, password_hash='!', deleted_at=now() WHERE id=$1`, [accountId, `silindi-${accountId}@silindi.invalid`, `silinmis-${short}`]);
    await c.query('DELETE FROM sessions WHERE account_id=$1', [accountId]);
    await c.query('DELETE FROM oauth_identities WHERE account_id=$1', [accountId]);
    await c.query('DELETE FROM friendships WHERE requester_id=$1 OR addressee_id=$1', [accountId]);
    await c.query('DELETE FROM blocks WHERE blocker_id=$1 OR blocked_id=$1', [accountId]);
    await c.query(`UPDATE messages SET body='[silindi]', hidden=true WHERE sender_id=$1`, [accountId]);
    await c.query(`UPDATE companies SET name='Kapanmış şirket ' || substr(id::text,1,6), short_name='KPN' WHERE account_id=$1`, [accountId]);
    await c.query(`UPDATE market_listings SET status='cancelled', closed_at=now() WHERE status='active' AND seller_company_id IN (SELECT id FROM companies WHERE account_id=$1)`, [accountId]);
  });
  return { deleted: true };
}
