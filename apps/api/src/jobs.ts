/**
 * Arka plan işleri. Her iş kendi hata yalıtımıyla çalışır: biri hata verirse diğerleri o turda yine çalışır.
 * İş başına son çalışma süresi, hata sayısı ve son hata tutulur (/api/health/jobs). Aynı anda tek tur çalışır.
 */
import { processSales, settleAll, type Ctx } from './game';
import { autoSales } from './a4';
import { closeTenders, ensureTenders } from './a6';
import { closeSeasons } from './a7';
import { closeRankingWeeks, takeSnapshots } from './stats';
import { closeAuctions } from './mezat';
import { installSecretRng } from './secret';
import { npcTick } from './npc';
import { refitLegacyTick } from './streetjobs';
import { newsTick } from './news';

/** Sıra önemlidir: satış kuyruğu en düşük gecikmeyle önce çalışır. */
export const JOBS: [string, (ctx: Ctx) => Promise<unknown>][] = [
  ['processSales', processSales],
  ['autoSales', autoSales],
  ['closeTenders', closeTenders],
  ['ensureTenders', ensureTenders],
  ['closeSeasons', closeSeasons],
  ['settleAll', settleAll],
  ['takeSnapshots', takeSnapshots],
  ['closeRankingWeeks', closeRankingWeeks],
  ['closeAuctions', closeAuctions],
  ['npcTick', npcTick],
  ['refitLegacy', refitLegacyTick],
  ['newsTick', newsTick],
];

export interface JobStat { runs: number; errors: number; lastMs: number; maxMs: number; lastOkAt: string | null; lastError: string | null; lastErrorAt: string | null }
export const jobStats: Record<string, JobStat> = Object.fromEntries(JOBS.map(([n]) => [n, { runs: 0, errors: 0, lastMs: 0, maxMs: 0, lastOkAt: null, lastError: null, lastErrorAt: null }]));
export const tickStats = { ticks: 0, skipped: 0, lastTickMs: 0, lastTickAt: null as string | null };

export async function runTick(ctx: Ctx) {
  const t0 = Date.now();
  for (const [name, fn] of JOBS) {
    const s = jobStats[name], a = Date.now();
    try {
      await fn(ctx);
      s.lastOkAt = new Date().toISOString();
    } catch (e: any) {
      s.errors++;
      s.lastError = String(e?.message ?? e).slice(0, 300);
      s.lastErrorAt = new Date().toISOString();
      console.error(`iş hatası [${name}]`, e);
    } finally {
      s.runs++;
      s.lastMs = Date.now() - a;
      s.maxMs = Math.max(s.maxMs, s.lastMs);
    }
  }
  tickStats.ticks++;
  tickStats.lastTickMs = Date.now() - t0;
  tickStats.lastTickAt = new Date().toISOString();
}

/** 1 sn aralıklı döngü; önceki tur bitmeden yenisi başlamaz (atlanan turlar sayılır). */
export function startWorker(ctx: Ctx, intervalMs = 1000) {
  installSecretRng();
  let busy = false;
  return setInterval(async () => {
    if (busy) { tickStats.skipped++; return; }
    busy = true;
    try { await runTick(ctx); } finally { busy = false; }
  }, intervalMs);
}
