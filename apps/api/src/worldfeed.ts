/**
 * Dünya haber akışı: şirketlerin herkese açık, kayda değer hareketleri (ihale kazanma, teslim, mezat, arsa, diploma).
 * Gerçek ve NPC şirket olayları birlikte ama etiketli gösterilir. Özel finans bilgisi (nakit, borç) yazılmaz.
 */
import { WORLD_ID, type Db, type Tx } from './db';

export type FeedKind = 'kurulus' | 'ihale' | 'teslim' | 'mezat' | 'arsa' | 'diploma' | 'pazar';
const ICON: Record<FeedKind, string> = { kurulus: '🏢', ihale: '📜', teslim: '🏗', mezat: '⚒', arsa: '🗺', diploma: '🎓', pazar: '🏷' };

/** İşlem içinde çağrılır; hata verirse asıl işlemi bozmasın diye SAVEPOINT kullanır. */
export async function feed(c: Tx, companyId: string, kind: FeedKind, text: string, now: number) {
  await c.query('SAVEPOINT wf');
  try {
    await c.query('INSERT INTO world_events(world_id,company_id,kind,text,at) VALUES ($1,$2,$3,$4,$5)', [WORLD_ID, companyId, kind, text.slice(0, 200), new Date(now)]);
    await c.query('RELEASE SAVEPOINT wf');
  } catch { await c.query('ROLLBACK TO SAVEPOINT wf'); }
}

export async function worldFeed(db: Db, limit = 40) {
  const ev = (await db.query(
    `SELECT e.id, e.kind, e.text, e.at, c.name, c.short_name, c.color, c.is_npc FROM world_events e JOIN companies c ON c.id=e.company_id
     WHERE e.world_id=$1 ORDER BY e.id DESC LIMIT $2`, [WORLD_ID, Math.min(100, Math.max(1, limit))])).rows;
  const n = (await db.query(`SELECT count(*) FILTER (WHERE NOT c.is_npc)::int players, count(*) FILTER (WHERE c.is_npc)::int npcs FROM companies c JOIN accounts a ON a.id=c.account_id AND a.deleted_at IS NULL WHERE c.world_id=$1`, [WORLD_ID])).rows[0];
  return {
    companies: { players: n.players, npcs: n.npcs },
    events: ev.map((e: any) => ({ id: Number(e.id), kind: e.kind, icon: ICON[e.kind as FeedKind] ?? '•', text: e.text, at: new Date(e.at).toISOString(), company: e.name, shortName: e.short_name, color: e.color, npc: e.is_npc })),
  };
}

export async function cleanupFeed(db: Db, now: number) {
  await db.query('DELETE FROM world_events WHERE at < $1', [new Date(now - 7 * 86_400_000)]);
}
