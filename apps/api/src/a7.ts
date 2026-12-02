/**
 * A7: arkadaşlık, mesajlaşma (özel + dünya sohbeti), engelleme ve şikâyet, günlük giriş ödülü,
 * günlük görevler, başarımlar ve haftalık lig sezonları.
 * Ödüller defterden "Ödül ve görev gelirleri" hesabına yazılır; ilerleme sunucuda sayılır.
 */
import {
  ACCOUNTS, ASSET_ACCOUNTS, LIABILITY_ACCOUNTS, ACHIEVEMENTS, DIVISIONS, DomainError, PARTICIPATION_PRIZE, SOCIAL, MISSION_PERIODS, missionWindow, missionsFor, type MissionPeriod, divisionFor, loginReward,
  realDayKey, seasonOf, seasonStart, SEASON_MS,
} from '@mge/domain';
import { WORLD_ID, withTx, type Db, type Tx } from './db';
import { post } from './ledger';
import { companyOf, leaderboard, notify, settleCompany, type Ctx } from './game';

// ---------------- yardımcılar ----------------
const rate = new Map<string, number[]>();
function rateLimit(key: string, max: number, windowMs: number, now: number) {
  const arr = (rate.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= max) throw new DomainError('RATE_LIMITED', 'Çok hızlı mesaj gönderiyorsun; biraz bekle', 429);
  arr.push(now);
  rate.set(key, arr);
}
const clean = (s: unknown) => String(s ?? '').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
const dmChannel = (a: string, b: string) => `dm:${[a, b].sort().join(':')}`;
async function blockedEither(c: Db | Tx, a: string, b: string) {
  return !!(await c.query('SELECT 1 FROM blocks WHERE (blocker_id=$1 AND blocked_id=$2) OR (blocker_id=$2 AND blocked_id=$1)', [a, b])).rowCount;
}
async function areFriends(c: Db | Tx, a: string, b: string) {
  return !!(await c.query(`SELECT 1 FROM friendships WHERE status='accepted' AND ((requester_id=$1 AND addressee_id=$2) OR (requester_id=$2 AND addressee_id=$1))`, [a, b])).rowCount;
}
/** Gün penceresi (TSİ takvim günü) — görev sayımı için. */
function dayWindow(now: number) {
  const key = realDayKey(now);
  const start = Date.parse(`${key}T00:00:00+03:00`);
  return { key, start, end: start + 24 * 3_600_000 };
}

// ---------------- arkadaşlık ----------------
export async function friendsOverview(ctx: Ctx, accountId: string) {
  const rows = (await ctx.db.query(
    `SELECT f.requester_id, f.addressee_id, f.status, f.created_at,
            a.id other_id, a.username, c.name company, c.color, c.short_name,
            (SELECT count(*)::int FROM messages m WHERE m.channel = 'dm:' || LEAST(f.requester_id::text, f.addressee_id::text) || ':' || GREATEST(f.requester_id::text, f.addressee_id::text) AND m.recipient_id=$1 AND m.read_at IS NULL) unread
     FROM friendships f
     JOIN accounts a ON a.id = CASE WHEN f.requester_id=$1 THEN f.addressee_id ELSE f.requester_id END
     LEFT JOIN companies c ON c.account_id=a.id AND c.world_id=$2
     WHERE f.requester_id=$1 OR f.addressee_id=$1 ORDER BY f.status, a.username`, [accountId, WORLD_ID])).rows;
  const blocked = (await ctx.db.query('SELECT a.id, a.username FROM blocks b JOIN accounts a ON a.id=b.blocked_id WHERE b.blocker_id=$1', [accountId])).rows;
  const nw = new Map((await leaderboard(ctx)).map((r) => [r.id, r]));
  const coIds = new Map((await ctx.db.query('SELECT id, account_id FROM companies WHERE world_id=$1', [WORLD_ID])).rows.map((r) => [r.account_id, r.id]));
  const map = (r: any) => ({ id: r.other_id, username: r.username, company: r.company, color: r.color, shortName: r.short_name, unread: r.unread, netWorth: nw.get(coIds.get(r.other_id))?.netWorth ?? null, rank: nw.get(coIds.get(r.other_id))?.rank ?? null });
  return {
    friends: rows.filter((r) => r.status === 'accepted').map(map),
    incoming: rows.filter((r) => r.status === 'pending' && r.addressee_id === accountId).map(map),
    outgoing: rows.filter((r) => r.status === 'pending' && r.requester_id === accountId).map(map),
    blocked,
  };
}

export async function sendFriendRequest(ctx: Ctx, accountId: string, username: unknown) {
  const name = clean(username).toLowerCase();
  if (!name) throw new DomainError('VALIDATION', 'Kullanıcı adı gir');
  return withTx(ctx.db, async (c) => {
    const other = (await c.query('SELECT id, username FROM accounts WHERE lower(username)=$1 AND NOT is_npc', [name])).rows[0];
    if (!other) throw new DomainError('NOT_FOUND', 'Bu kullanıcı adıyla oyuncu bulunamadı', 404);
    if (other.id === accountId) throw new DomainError('VALIDATION', 'Kendini arkadaş ekleyemezsin');
    if (await blockedEither(c, accountId, other.id)) throw new DomainError('BLOCKED', 'Bu oyuncuyla etkileşim engellenmiş', 403);
    const n = Number((await c.query(`SELECT count(*) FROM friendships WHERE status='accepted' AND (requester_id=$1 OR addressee_id=$1)`, [accountId])).rows[0].count);
    if (n >= SOCIAL.maxFriends) throw new DomainError('LIMIT', `En çok ${SOCIAL.maxFriends} arkadaş`, 409);
    const ex = (await c.query('SELECT * FROM friendships WHERE (requester_id=$1 AND addressee_id=$2) OR (requester_id=$2 AND addressee_id=$1) FOR UPDATE', [accountId, other.id])).rows[0];
    if (ex?.status === 'accepted') throw new DomainError('ALREADY_FRIENDS', 'Zaten arkadaşsınız', 409);
    if (ex && ex.requester_id === accountId) throw new DomainError('ALREADY_SENT', 'İstek zaten gönderildi', 409);
    if (ex) { // karşı taraf zaten istemiş: kabul et
      await c.query(`UPDATE friendships SET status='accepted', accepted_at=now() WHERE requester_id=$1 AND addressee_id=$2`, [other.id, accountId]);
      return { status: 'accepted', username: other.username };
    }
    await c.query('INSERT INTO friendships(requester_id,addressee_id) VALUES ($1,$2)', [accountId, other.id]);
    const oc = (await c.query('SELECT id FROM companies WHERE account_id=$1 AND world_id=$2', [other.id, WORLD_ID])).rows[0];
    const me = (await c.query('SELECT username FROM accounts WHERE id=$1', [accountId])).rows[0];
    if (oc) await notify(c, oc.id, 'bilgi', `${me.username} seni arkadaş olarak eklemek istiyor.`, 'social', `fr-${accountId}`);
    return { status: 'pending', username: other.username };
  });
}

export async function respondFriend(ctx: Ctx, accountId: string, otherId: string, accept: boolean) {
  const r = accept
    ? await ctx.db.query(`UPDATE friendships SET status='accepted', accepted_at=now() WHERE requester_id=$1 AND addressee_id=$2 AND status='pending' RETURNING 1`, [otherId, accountId])
    : await ctx.db.query(`DELETE FROM friendships WHERE requester_id=$1 AND addressee_id=$2 AND status='pending' RETURNING 1`, [otherId, accountId]);
  if (!r.rowCount) throw new DomainError('NOT_FOUND', 'Bekleyen istek yok', 404);
  return { ok: true };
}

export async function removeFriend(ctx: Ctx, accountId: string, otherId: string) {
  await ctx.db.query('DELETE FROM friendships WHERE (requester_id=$1 AND addressee_id=$2) OR (requester_id=$2 AND addressee_id=$1)', [accountId, otherId]);
  return { ok: true };
}

export async function setBlock(ctx: Ctx, accountId: string, otherId: string, block: boolean) {
  if (otherId === accountId) throw new DomainError('VALIDATION', 'Kendini engelleyemezsin');
  if (block) {
    await ctx.db.query('INSERT INTO blocks(blocker_id,blocked_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [accountId, otherId]);
    await removeFriend(ctx, accountId, otherId);
  } else await ctx.db.query('DELETE FROM blocks WHERE blocker_id=$1 AND blocked_id=$2', [accountId, otherId]);
  return { blocked: block };
}

// ---------------- mesajlar ----------------
export async function sendMessage(ctx: Ctx, accountId: string, b: any) {
  const body = clean(b?.body);
  if (!body) throw new DomainError('VALIDATION', 'Boş mesaj gönderilemez');
  if (body.length > SOCIAL.maxMessage) throw new DomainError('VALIDATION', `Mesaj en çok ${SOCIAL.maxMessage} karakter olabilir`);
  const now = ctx.now();
  if (b?.to) {
    const to = String(b.to);
    rateLimit(`dm:${accountId}`, SOCIAL.dmPerMinute, 60_000, now);
    if (!(await areFriends(ctx.db, accountId, to))) throw new DomainError('NOT_FRIENDS', 'Yalnız arkadaşlarına özel mesaj gönderebilirsin', 403);
    if (await blockedEither(ctx.db, accountId, to)) throw new DomainError('BLOCKED', 'Bu oyuncuyla etkileşim engellenmiş', 403);
    const r = await ctx.db.query('INSERT INTO messages(channel,sender_id,recipient_id,body,created_at) VALUES ($1,$2,$3,$4,$5) RETURNING id', [dmChannel(accountId, to), accountId, to, body, new Date(now)]);
    return { id: Number(r.rows[0].id) };
  }
  rateLimit(`chat:${accountId}`, SOCIAL.chatPerMinute, 60_000, now);
  const r = await ctx.db.query(`INSERT INTO messages(channel,sender_id,body,created_at) VALUES ('dunya',$1,$2,$3) RETURNING id`, [accountId, body, new Date(now)]);
  return { id: Number(r.rows[0].id) };
}

export async function listMessages(ctx: Ctx, accountId: string, q: any) {
  const withId = q?.with ? String(q.with) : null;
  const after = Number(q?.after ?? 0) || 0;
  let channel = 'dunya';
  if (withId) {
    if (!(await areFriends(ctx.db, accountId, withId))) throw new DomainError('NOT_FRIENDS', 'Bu oyuncuyla arkadaş değilsin', 403);
    channel = dmChannel(accountId, withId);
    await ctx.db.query('UPDATE messages SET read_at=now() WHERE channel=$1 AND recipient_id=$2 AND read_at IS NULL', [channel, accountId]);
  }
  const rows = (await ctx.db.query(
    `SELECT m.id, m.sender_id, m.body, m.created_at, a.username, c.name company, c.color
     FROM messages m JOIN accounts a ON a.id=m.sender_id LEFT JOIN companies c ON c.account_id=a.id AND c.world_id=$4
     WHERE m.channel=$1 AND m.id > $2 AND NOT m.hidden
       AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.blocker_id=$3 AND b.blocked_id=m.sender_id)
     ORDER BY m.id DESC LIMIT 60`, [channel, after, accountId, WORLD_ID])).rows.reverse();
  return { channel, messages: rows.map((r) => ({ ...r, id: Number(r.id), mine: r.sender_id === accountId })) };
}

export async function reportMessage(ctx: Ctx, accountId: string, id: unknown, reason: unknown) {
  const mid = Number(id);
  if (!Number.isSafeInteger(mid)) throw new DomainError('VALIDATION', 'Geçersiz mesaj');
  await ctx.db.query('INSERT INTO message_reports(message_id,reporter_id,reason) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [mid, accountId, clean(reason).slice(0, 200) || null]);
  // 3 farklı şikâyet alan dünya sohbeti mesajı otomatik gizlenir (moderasyon kuyruğu)
  await ctx.db.query(`UPDATE messages SET hidden=true WHERE id=$1 AND channel='dunya' AND (SELECT count(*) FROM message_reports WHERE message_id=$1) >= 3`, [mid]);
  return { ok: true };
}

export async function unreadCount(db: Db, accountId: string) {
  return Number((await db.query('SELECT count(*) FROM messages WHERE recipient_id=$1 AND read_at IS NULL', [accountId])).rows[0].count);
}

// ---------------- ödüller: günlük giriş, görevler, başarımlar ----------------
async function award(c: Tx, companyId: string, now: number, source: string, sourceId: string, amount: number, description: string) {
  return post(c, companyId, now, { source, sourceId, description, lines: [{ acct: ACCOUNTS.CASH, debit: amount }, { acct: ACCOUNTS.REWARD, credit: amount }] });
}

async function metrics(c: Db | Tx, co: any, accountId: string) {
  const q = async (sql: string, p: unknown[] = [co.id]) => Number((await c.query(sql, p)).rows[0].n);
  const lb = await leaderboardFor(c, co.id);
  return {
    parcels: await q(`SELECT count(*) n FROM journal_entries WHERE company_id=$1 AND source IN ('parcel-buy','market-buy')`),
    unitsSold: await q(`SELECT count(*) n FROM units u JOIN projects p ON p.id=u.project_id WHERE p.company_id=$1 AND u.status='sold'`),
    delivered: co.delivered_projects,
    facilities: await q(`SELECT count(*) n FROM facilities WHERE company_id=$1 AND status<>'closed'`),
    sectors: await q(`SELECT count(DISTINCT sector_id) n FROM facilities WHERE company_id=$1 AND status<>'closed'`),
    branches: await q(`SELECT count(*) n FROM branches WHERE company_id=$1`),
    tendersWon: await q(`SELECT count(*) n FROM tenders WHERE winner_company_id=$1`),
    employees: await q(`SELECT count(*) n FROM employees WHERE company_id=$1 AND fired_at IS NULL`),
    research: await q(`SELECT COALESCE(sum(level),0) n FROM research WHERE company_id=$1`),
    netWorthMn: Math.floor(lb / 100 / 1_000_000),
    reputation: co.reputation,
    friends: await q(`SELECT count(*) n FROM friendships WHERE status='accepted' AND (requester_id=$1 OR addressee_id=$1)`, [accountId]),
  } as Record<string, number>;
}
async function leaderboardFor(c: Db | Tx, companyId: string) {
  const r = await c.query(
    `SELECT COALESCE(SUM(CASE WHEN account_code = ANY($2) THEN debit-credit ELSE 0 END),0)
          - COALESCE(SUM(CASE WHEN account_code = ANY($3) THEN credit-debit ELSE 0 END),0) AS nw
     FROM journal_lines WHERE company_id=$1`, [companyId, ASSET_ACCOUNTS, LIABILITY_ACCOUNTS]);
  return Number(r.rows[0].nw);
}

export async function rewardsOverview(ctx: Ctx, accountId: string) {
  const co0 = (await ctx.db.query('SELECT id FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId])).rows[0];
  if (!co0) throw new DomainError('NO_COMPANY', 'Önce şirket kur', 404);
  await settleCompany(ctx, co0.id);
  const now = ctx.now();
  const w = dayWindow(now);
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    // başarımlar: koşulu sağlananlar otomatik verilir
    const m = await metrics(c, co, accountId);
    const have = new Set((await c.query('SELECT achievement_id FROM achievements WHERE company_id=$1', [co.id])).rows.map((r) => r.achievement_id));
    const fresh: string[] = [];
    for (const a of ACHIEVEMENTS) {
      if (have.has(a.id) || (m[a.metric] ?? 0) < a.target) continue;
      await c.query('INSERT INTO achievements(company_id,achievement_id,reward) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [co.id, a.id, a.reward]);
      await award(c, co.id, now, 'achievement', a.id, a.reward, `Başarım: ${a.title}`);
      await notify(c, co.id, 'firsat', `${a.icon} Başarım kazandın: ${a.title}! Ödül ${Math.round(a.reward / 100).toLocaleString('tr-TR')} ₺`, 'rewards', `ach-${a.id}`);
      have.add(a.id); fresh.push(a.id);
    }
    const periods: Awaited<ReturnType<typeof missionState>>[] = [];
    for (const period of Object.keys(MISSION_PERIODS) as MissionPeriod[]) periods.push(await missionState(c, co.id, period, now));
    const mlist = periods[0].missions;
    const login = (await c.query('SELECT * FROM daily_logins WHERE company_id=$1 ORDER BY day DESC LIMIT 1', [co.id])).rows[0];
    const yesterday = realDayKey(now - 24 * 3_600_000);
    const nextStreak = login?.day === w.key ? login.streak : login?.day === yesterday ? login.streak + 1 : 1;
    return {
      day: w.key, resetsAt: new Date(w.end).toISOString(),
      login: { claimedToday: login?.day === w.key, streak: login?.day === w.key || login?.day === yesterday ? login.streak : 0, nextStreak, nextReward: loginReward(nextStreak), cycle: [1, 2, 3, 4, 5, 6, 7].map(loginReward) },
      missions: mlist, periods,
      achievements: ACHIEVEMENTS.map((a) => ({ ...a, value: m[a.metric] ?? 0, earned: have.has(a.id) })),
      newlyEarned: fresh,
    };
  });
}

export async function claimLogin(ctx: Ctx, accountId: string) {
  const now = ctx.now();
  const key = realDayKey(now), yesterday = realDayKey(now - 24 * 3_600_000);
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const last = (await c.query('SELECT * FROM daily_logins WHERE company_id=$1 ORDER BY day DESC LIMIT 1', [co.id])).rows[0];
    if (last?.day === key) throw new DomainError('ALREADY_CLAIMED', 'Bugünkü ödülü zaten aldın', 409);
    const streak = last?.day === yesterday ? last.streak + 1 : 1;
    const reward = loginReward(streak);
    await c.query('INSERT INTO daily_logins(company_id,day,streak,reward) VALUES ($1,$2,$3,$4)', [co.id, key, streak, reward]);
    await award(c, co.id, now, 'login-reward', key, reward, `Günlük giriş ödülü (${streak}. gün)`);
    return { streak, reward };
  });
}

/** Bir dönemin görevleri ve ilerlemesi: defterdeki kaynak kayıtları pencere içinde sayılır (sunucu sayar). */
async function missionState(c: Tx, coId: string, period: MissionPeriod, now: number) {
  const P = MISSION_PERIODS[period], w = missionWindow(period, now);
  const counts = new Map<string, number>((await c.query('SELECT source, count(*)::int n FROM journal_entries WHERE company_id=$1 AND occurred_at >= $2 AND occurred_at < $3 GROUP BY 1', [coId, new Date(w.start), new Date(w.end)])).rows.map((r) => [r.source as string, r.n as number]));
  const claimed = new Set((await c.query('SELECT mission_id FROM mission_claims WHERE company_id=$1 AND day=$2', [coId, w.key])).rows.map((r) => r.mission_id as string));
  const missions = missionsFor(coId, period, w.key).map((ms) => {
    const progress = ms.sources.reduce((a, s) => a + (counts.get(s) ?? 0), 0);
    return { ...ms, progress: Math.min(progress, ms.target), done: progress >= ms.target, claimed: claimed.has(ms.id) };
  });
  const all = missions.every((m) => m.claimed);
  return { id: period, name: P.name, icon: P.icon, key: w.key, label: w.label, resetsAt: new Date(w.end).toISOString(), missions, bonus: { reward: P.bonus, ready: all && !claimed.has('bonus'), claimed: claimed.has('bonus'), left: missions.filter((m) => !m.claimed).length } };
}

export async function claimMission(ctx: Ctx, accountId: string, missionId: unknown, periodIn?: unknown) {
  const now = ctx.now();
  const period = (typeof periodIn === 'string' && periodIn in MISSION_PERIODS ? periodIn : 'gun') as MissionPeriod;
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    const st = await missionState(c, co.id, period, now);
    const name = MISSION_PERIODS[period].name.toLocaleLowerCase('tr');
    if (missionId === 'bonus') { // dönemin tüm görevleri alındıysa sandık
      if (st.bonus.claimed) throw new DomainError('ALREADY_CLAIMED', 'Bu sandığı aldın', 409);
      if (!st.bonus.ready) throw new DomainError('NOT_DONE', `Önce ${name} görevlerin tümünün ödülünü al (${st.bonus.left} görev kaldı)`, 409);
      const r = await c.query('INSERT INTO mission_claims(company_id,day,mission_id,reward) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING 1', [co.id, st.key, 'bonus', st.bonus.reward]);
      if (!r.rowCount) throw new DomainError('ALREADY_CLAIMED', 'Bu sandığı aldın', 409);
      await award(c, co.id, now, 'mission', `${st.key}:bonus`, st.bonus.reward, `${MISSION_PERIODS[period].name} görev sandığı`);
      return { reward: st.bonus.reward };
    }
    const ms = st.missions.find((x) => x.id === missionId);
    if (!ms) throw new DomainError('NOT_FOUND', 'Bu dönemde böyle bir görevin yok', 404);
    if (!ms.done) throw new DomainError('NOT_DONE', `Görev henüz tamamlanmadı (${ms.progress}/${ms.target})`, 409);
    const r = await c.query('INSERT INTO mission_claims(company_id,day,mission_id,reward) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING 1', [co.id, st.key, ms.id, ms.reward]);
    if (!r.rowCount) throw new DomainError('ALREADY_CLAIMED', 'Bu görevin ödülünü aldın', 409);
    await award(c, co.id, now, 'mission', `${st.key}:${ms.id}`, ms.reward, `Görev: ${ms.title}`);
    return { reward: ms.reward };
  });
}

// ---------------- lig ----------------
export async function leagueOverview(ctx: Ctx, accountId: string) {
  const now = ctx.now();
  const season = seasonOf(now);
  const co = (await ctx.db.query('SELECT id FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId])).rows[0];
  if (!co) throw new DomainError('NO_COMPANY', 'Önce şirket kur', 404);
  const lb = await leaderboard(ctx);
  const me = lb.find((r) => r.id === co.id);
  const myNw = me?.netWorth ?? (await leaderboardFor(ctx.db, co.id));
  await ctx.db.query('INSERT INTO season_entries(season,company_id,division,start_net_worth) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING', [season, co.id, divisionFor(myNw).id, myNw]);
  const mine = (await ctx.db.query('SELECT * FROM season_entries WHERE season=$1 AND company_id=$2', [season, co.id])).rows[0];
  const nw = new Map(lb.map((r) => [r.id, r]));
  const entries = (await ctx.db.query('SELECT e.*, c.name, c.color, c.short_name FROM season_entries e JOIN companies c ON c.id=e.company_id WHERE e.season=$1 AND e.division=$2', [season, mine.division])).rows;
  const table = entries
    .map((e) => { const cur = nw.get(e.company_id)?.netWorth ?? Number(e.start_net_worth); return { id: e.company_id, name: e.name, color: e.color, shortName: e.short_name, start: Number(e.start_net_worth), current: cur, growth: cur - Number(e.start_net_worth), mine: e.company_id === co.id }; })
    .sort((a, b) => b.growth - a.growth)
    .map((r, i) => ({ rank: i + 1, ...r }));
  const past = (await ctx.db.query('SELECT season, division, rank, prize, start_net_worth, end_net_worth FROM season_entries WHERE company_id=$1 AND season < $2 ORDER BY season DESC LIMIT 10', [co.id, season])).rows;
  const div = DIVISIONS.find((d) => d.id === mine.division)!;
  return { season, startsAt: new Date(seasonStart(season)).toISOString(), endsAt: new Date(seasonStart(season) + SEASON_MS).toISOString(), division: div, divisions: DIVISIONS, table, past, participationPrize: PARTICIPATION_PRIZE };
}

/** Worker: biten sezonları kapatır, lig ödüllerini dağıtır (her sezon bir kez). */
export async function closeSeasons(ctx: Ctx) {
  const now = ctx.now();
  const cur = seasonOf(now);
  // Bu sezona henüz kaydı olmayan şirketleri lige yaz (sezon başı net varlığıyla)
  const missing = Number((await ctx.db.query('SELECT count(*) FROM companies c WHERE c.world_id=$1 AND NOT c.is_npc AND NOT EXISTS (SELECT 1 FROM season_entries e WHERE e.season=$2 AND e.company_id=c.id)', [WORLD_ID, cur])).rows[0].count);
  let lbCache: Awaited<ReturnType<typeof leaderboard>> | null = null;
  if (missing > 0) {
    lbCache = await leaderboard(ctx);
    const all = (await ctx.db.query('SELECT id FROM companies WHERE world_id=$1 AND NOT is_npc', [WORLD_ID])).rows;
    const nwm = new Map(lbCache.map((r) => [r.id, r.netWorth]));
    for (const c of all) {
      const v = nwm.get(c.id) ?? (await leaderboardFor(ctx.db, c.id));
      await ctx.db.query('INSERT INTO season_entries(season,company_id,division,start_net_worth) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING', [cur, c.id, divisionFor(v).id, v]);
    }
  }
  const open = (await ctx.db.query('SELECT DISTINCT season FROM season_entries WHERE season < $1 AND season NOT IN (SELECT season FROM seasons_closed)', [cur])).rows;
  if (!open.length) return;
  const nw = new Map((lbCache ?? (await leaderboard(ctx))).map((r) => [r.id, r.netWorth]));
  for (const { season } of open) {
    await withTx(ctx.db, async (c) => {
      const ok = await c.query('INSERT INTO seasons_closed(season) VALUES ($1) ON CONFLICT DO NOTHING RETURNING 1', [season]);
      if (!ok.rowCount) return;
      const entries = (await c.query('SELECT * FROM season_entries WHERE season=$1', [season])).rows;
      for (const d of DIVISIONS) {
        const rows = entries.filter((e) => e.division === d.id)
          .map((e) => ({ ...e, end: nw.get(e.company_id) ?? Number(e.start_net_worth) }))
          .map((e) => ({ ...e, growth: e.end - Number(e.start_net_worth) }))
          .sort((a, b) => b.growth - a.growth);
        for (let i = 0; i < rows.length; i++) {
          const e = rows[i];
          const prize = (i < 3 ? d.prizes[i] : 0) + (e.growth > 0 ? PARTICIPATION_PRIZE : 0);
          await c.query('UPDATE season_entries SET end_net_worth=$3, rank=$4, prize=$5 WHERE season=$1 AND company_id=$2', [season, e.company_id, e.end, i + 1, prize]);
          if (prize > 0) {
            await award(c, e.company_id, now, 'season-prize', String(season), prize, `${d.name} sezon ${season} ödülü (${i + 1}. sıra)`);
            await notify(c, e.company_id, i < 3 ? 'firsat' : 'bilgi', `${d.name} sezonu bitti: ${i + 1}. oldun. Ödül ${Math.round(prize / 100).toLocaleString('tr-TR')} ₺.`, 'league', `season-${season}`);
          }
        }
      }
    });
  }
}
