/**
 * Görev defteri sunucusu: tüm ölçütler tek seferde, gruplanmış sorgularla hesaplanır.
 */
import { ACCOUNTS, ASSET_ACCOUNTS, LIABILITY_ACCOUNTS, DomainError, QUESTS, QUEST, SECTOR } from '@mge/domain';
import { WORLD_ID, withTx, type Db, type Tx } from './db';
import { post } from './ledger';
import { companyOf, settleCompany, type Ctx } from './game';

type Q = Db | Tx;
export async function questMetrics(c: Q, co: any, accountId: string): Promise<Record<string, number>> {
  const m: Record<string, number> = {};
  const rows = async (sql: string, p: unknown[] = [co.id]) => (await c.query(sql, p)).rows;
  const one = async (sql: string, p: unknown[] = [co.id]) => Number((await c.query(sql, p)).rows[0]?.n ?? 0);
  for (const r of await rows('SELECT source, count(*)::int n FROM journal_entries WHERE company_id=$1 GROUP BY source')) m[`src:${r.source}`] = r.n;
  m.parcelsBought = (m['src:parcel-buy'] ?? 0) + (m['src:market-buy'] ?? 0);
  m.projects = await one(`SELECT count(*) n FROM projects WHERE company_id=$1 AND status<>'cancelled'`);
  m.delivered = co.delivered_projects;
  m.reputation = co.reputation;
  m.unitsSold = await one(`SELECT count(*) n FROM units u JOIN projects p ON p.id=u.project_id WHERE p.company_id=$1 AND u.status='sold'`);
  m.rented = await one(`SELECT count(*) n FROM units u JOIN projects p ON p.id=u.project_id WHERE p.company_id=$1 AND u.status='rented'`);
  m.autoSold = await one(`SELECT count(*) n FROM leads l JOIN projects p ON p.id=l.project_id WHERE p.company_id=$1 AND l.handled_by='danisman' AND l.status='CONTRACTED'`);
  m.employees = await one(`SELECT count(*) n FROM employees WHERE company_id=$1 AND fired_at IS NULL`);
  m.facilities = await one(`SELECT count(*) n FROM facilities WHERE company_id=$1 AND status<>'closed'`);
  m.ownParcelFacility = await one(`SELECT count(*) n FROM facilities WHERE company_id=$1 AND parcel_id IS NOT NULL`);
  m.producedTotal = await one(`SELECT COALESCE(sum(produced),0) n FROM facilities WHERE company_id=$1`);
  m.marketActions = await one(`SELECT count(*) n FROM market_listings WHERE seller_company_id=$1 OR buyer_company_id=$1`);
  m.tendersWon = await one(`SELECT count(*) n FROM tenders WHERE winner_company_id=$1`);
  m.tendersDone = await one(`SELECT count(*) n FROM tenders WHERE winner_company_id=$1 AND status='completed'`);
  m.branches = await one(`SELECT count(*) n FROM branches WHERE company_id=$1`);
  m.foreignDelivered = await one(`SELECT COALESCE(sum(delivered),0) n FROM branches WHERE company_id=$1 AND country_code<>$2`, [co.id, co.home_country]);
  m.friends = await one(`SELECT count(*) n FROM friendships WHERE status='accepted' AND (requester_id=$1 OR addressee_id=$1)`, [accountId]);
  m.messagesSent = await one(`SELECT count(*) n FROM messages WHERE sender_id=$1`, [accountId]);
  m.loginDays = await one(`SELECT count(*) n FROM daily_logins WHERE company_id=$1`);
  m.missionsClaimed = await one(`SELECT count(*) n FROM mission_claims WHERE company_id=$1`);
  m.leagueSeen = await one(`SELECT count(*) n FROM season_entries WHERE company_id=$1`);
  m.researchTotal = await one(`SELECT COALESCE(sum(level),0) n FROM research WHERE company_id=$1`);
  // arazi ve tarım
  m.landAgri = await one(`SELECT count(*) n FROM parcels p WHERE p.zoning='tarim' AND (p.owner_company_id=$1 OR EXISTS (SELECT 1 FROM land_leases l WHERE l.parcel_id=p.id AND l.company_id=$1 AND l.status='active'))`);
  m.harvests = await one(`SELECT count(*) n FROM land_harvests WHERE company_id=$1`);
  m.harvestsBahce = await one(`SELECT count(*) n FROM land_harvests WHERE company_id=$1 AND kind='bahce'`);
  for (const r of await rows(`SELECT sku, sum(qty) n FROM land_harvests WHERE company_id=$1 GROUP BY sku`)) m[`harvest:${r.sku}`] = Number(r.n);
  for (const r of await rows(`SELECT kind, status, count(*)::int n FROM land_applications WHERE company_id=$1 AND status IN ('approved','rejected') GROUP BY 1,2`)) m[`app:${r.kind}-${r.status === 'approved' ? 'ok' : 'rej'}`] = r.n;
  for (const r of await rows(`SELECT p.city_id, count(*)::int n FROM parcels p WHERE p.mahalle_id IS NOT NULL AND (p.owner_company_id=$1 OR EXISTS (SELECT 1 FROM land_leases l WHERE l.parcel_id=p.id AND l.company_id=$1)) GROUP BY 1`)) { m[`landc:${r.city_id}`] = 1; m[`landn:${r.city_id}`] = r.n; }
  // meslekler ve sokak dostları
  for (const r of await rows('SELECT profession FROM diplomas WHERE company_id=$1')) m[`diploma:${r.profession}`] = 1;
  m.diplomas = await one('SELECT count(*) n FROM diplomas WHERE company_id=$1');
  m.examTries = await one('SELECT count(*) n FROM exam_attempts WHERE company_id=$1 AND submitted_at IS NOT NULL');
  {
    const r = (await rows(`SELECT COALESCE(sum(animals),0)::int a, count(*) FILTER (WHERE kind='feed')::int f, count(*) FILTER (WHERE kind='treat')::int t FROM stray_care WHERE company_id=$1`))[0];
    m.strayAnimals = r.a; m.strayFeeds = r.f; m.strayTreats = r.t;
  }
  m.strayStations = await one('SELECT count(*) n FROM stray_stations WHERE company_id=$1 AND active');
  m.goodwill = co.goodwill ?? 0;
  const nw = (await c.query(`SELECT COALESCE(SUM(CASE WHEN account_code = ANY($2) THEN debit-credit ELSE 0 END),0) - COALESCE(SUM(CASE WHEN account_code = ANY($3) THEN credit-debit ELSE 0 END),0) AS n FROM journal_lines WHERE company_id=$1`, [co.id, ASSET_ACCOUNTS, LIABILITY_ACCOUNTS])).rows[0].n;
  m.netWorthMn = Math.floor(Number(nw) / 100 / 1_000_000);
  // sektör, kategori, ülke, semt ölçütleri
  for (const r of await rows(`SELECT sector_id, country_code, parcel_id, level, produced FROM facilities WHERE company_id=$1`)) {
    const s = SECTOR[r.sector_id];
    m[`fac:${r.sector_id}`] = (m[`fac:${r.sector_id}`] ?? 0) + 1;
    m[`prod:${r.sector_id}`] = (m[`prod:${r.sector_id}`] ?? 0) + Number(r.produced);
    m[`lvl:${r.sector_id}`] = Math.max(m[`lvl:${r.sector_id}`] ?? 0, r.level);
    if (s) m[`faccat:${s.category}`] = (m[`faccat:${s.category}`] ?? 0) + 1;
    m[`facc:${r.country_code}`] = (m[`facc:${r.country_code}`] ?? 0) + 1;
  }
  for (const r of await rows(`SELECT f.parcel_id, p.district_id FROM facilities f JOIN parcels p ON p.id=f.parcel_id WHERE f.company_id=$1`)) m[`facd:${r.district_id}`] = (m[`facd:${r.district_id}`] ?? 0) + 1;
  for (const r of await rows('SELECT category, level FROM research WHERE company_id=$1')) m[`research:${r.category}`] = r.level;
  for (const r of await rows('SELECT country_code, reputation FROM branches WHERE company_id=$1')) { m[`branch:${r.country_code}`] = 1; m[`rep:${r.country_code}`] = r.reputation; }
  for (const r of await rows(`SELECT country_code, count(*)::int n FROM tenders WHERE winner_company_id=$1 GROUP BY 1`)) m[`tender:${r.country_code}`] = r.n;
  for (const r of await rows(`SELECT ci.country_code, pa.district_id, p.design FROM projects p JOIN parcels pa ON pa.id=p.parcel_id JOIN cities ci ON ci.id=pa.city_id WHERE p.company_id=$1 AND p.status IN ('ready','completed')`)) {
    m[`projc:${r.country_code}`] = (m[`projc:${r.country_code}`] ?? 0) + 1;
    m[`proj:${r.district_id}`] = (m[`proj:${r.district_id}`] ?? 0) + 1;
    for (const f of ['layout', 'finish', 'contractor', 'concrete']) { const k = `design:${f}:${r.design?.[f]}`; m[k] = (m[k] ?? 0) + 1; }
  }
  return m;
}

async function questBookFull(ctx: Ctx, accountId: string) {
  const co0 = (await ctx.db.query('SELECT id FROM companies WHERE world_id=$1 AND account_id=$2', [WORLD_ID, accountId])).rows[0];
  if (!co0) throw new DomainError('NO_COMPANY', 'Önce şirket kur', 404);
  await settleCompany(ctx, co0.id);
  const co = (await ctx.db.query('SELECT * FROM companies WHERE id=$1', [co0.id])).rows[0];
  const m = await questMetrics(ctx.db, co, accountId);
  const claimed = new Set((await ctx.db.query('SELECT quest_id FROM quest_claims WHERE company_id=$1', [co.id])).rows.map((r) => r.quest_id));
  const list = QUESTS.map((q) => {
    const value = m[q.metric] ?? 0;
    const unlocked = !q.after || claimed.has(q.after);
    return { id: q.id, chapter: q.chapter, title: q.title, lesson: q.lesson, target: q.target, reward: q.reward, go: q.go ?? null, value: Math.min(value, q.target), done: value >= q.target, claimed: claimed.has(q.id), unlocked };
  });
  const tutorialNext = list.find((q) => q.chapter === 'Eğitim' && !q.claimed) ?? null;
  return { total: list.length, claimed: claimed.size, ready: list.filter((q) => q.done && !q.claimed && q.unlocked).length, tutorialNext, quests: list };
}

/**
 * Görev defteri (istemci için kompakt): bölüm özetleri + yalnız istenen bölümün ya da aramanın görevleri.
 * Defter binlerce görev içerdiği için tamamı her istekte gönderilmez.
 */
export async function questBook(ctx: Ctx, accountId: string, o: { chapter?: unknown; q?: unknown } = {}) {
  const b = await questBookFull(ctx, accountId);
  const chapters = new Map<string, { name: string; total: number; claimed: number; ready: number }>();
  for (const x of b.quests) {
    let c = chapters.get(x.chapter); if (!c) chapters.set(x.chapter, (c = { name: x.chapter, total: 0, claimed: 0, ready: 0 }));
    c.total++; if (x.claimed) c.claimed++; else if (x.done && x.unlocked) c.ready++;
  }
  const term = typeof o.q === 'string' ? o.q.trim().toLocaleLowerCase('tr').slice(0, 60) : '';
  const chapter = typeof o.chapter === 'string' && chapters.has(o.chapter) ? o.chapter : 'Eğitim';
  const hit = term ? b.quests.filter((x) => `${x.title} ${x.chapter} ${x.lesson}`.toLocaleLowerCase('tr').includes(term)) : b.quests.filter((x) => x.chapter === chapter);
  const tut = b.quests.filter((x) => x.chapter === 'Eğitim');
  return { total: b.total, claimed: b.claimed, ready: b.ready, tutorialNext: b.tutorialNext, tutorial: { step: tut.filter((x) => x.claimed).length + 1, total: tut.length },
    chapters: [...chapters.values()], chapter: term ? null : chapter, matches: hit.length, quests: hit.slice(0, 400) };
}

export async function claimQuest(ctx: Ctx, accountId: string, questId: string) {
  const q = QUEST[questId];
  if (!q) throw new DomainError('NOT_FOUND', 'Görev bulunamadı', 404);
  return withTx(ctx.db, async (c) => {
    const co = await companyOf(c, accountId, true);
    if (q.after) {
      const ok = await c.query('SELECT 1 FROM quest_claims WHERE company_id=$1 AND quest_id=$2', [co.id, q.after]);
      if (!ok.rowCount) throw new DomainError('LOCKED', 'Önce eğitimdeki önceki görevi tamamla', 409);
    }
    const m = await questMetrics(c, co, accountId);
    const v = m[q.metric] ?? 0;
    if (v < q.target) throw new DomainError('NOT_DONE', `Görev henüz tamamlanmadı (${Math.floor(v).toLocaleString('tr-TR')}/${q.target.toLocaleString('tr-TR')})`, 409);
    const r = await c.query('INSERT INTO quest_claims(company_id,quest_id,reward) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING 1', [co.id, q.id, q.reward]);
    if (!r.rowCount) throw new DomainError('ALREADY_CLAIMED', 'Bu görevin ödülünü aldın', 409);
    await post(c, co.id, ctx.now(), { source: 'quest', sourceId: q.id, description: `Görev: ${q.title}`, lines: [{ acct: ACCOUNTS.CASH, debit: q.reward }, { acct: ACCOUNTS.REWARD, credit: q.reward }] });
    return { reward: q.reward };
  });
}

/** Tamamlanan ve alınabilir tüm görevleri tek seferde al (eğitim zinciri sırasıyla). */
export async function claimAllQuests(ctx: Ctx, accountId: string) {
  const book = await questBookFull(ctx, accountId);
  let total = 0, count = 0;
  for (let pass = 0; pass < 50; pass++) {
    const b = pass === 0 ? book : await questBookFull(ctx, accountId);
    const ready = b.quests.filter((q) => q.done && !q.claimed && q.unlocked);
    if (!ready.length) break;
    for (const q of ready) {
      try { const r = await claimQuest(ctx, accountId, q.id); total += r.reward; count++; } catch { /* yarış durumunda atla */ }
    }
  }
  return { count, total };
}
