import { createPool } from './db';
import { processSales, settleAll, type Ctx } from './game';
import { autoSales } from './a4';
import { closeTenders, ensureTenders } from './a6';
import { closeSeasons } from './a7';
import { closeRankingWeeks, takeSnapshots } from './stats';
import { closeAuctions } from './mezat';

// Ayrı worker süreci. Birden fazla kopya güvenle çalışır (FOR UPDATE SKIP LOCKED + idempotent defter).
const ctx: Ctx = { db: createPool(), now: () => Date.now(), timeFactor: Number(process.env.TIME_FACTOR ?? 1) };
let busy = false;
setInterval(async () => {
  if (busy) return;
  busy = true;
  try { await processSales(ctx); await autoSales(ctx); await closeTenders(ctx); await ensureTenders(ctx); await closeSeasons(ctx); await settleAll(ctx); await takeSnapshots(ctx); await closeRankingWeeks(ctx); await closeAuctions(ctx); } catch (e) { console.error('worker', e); } finally { busy = false; }
}, 1000);
console.log('Müteahhit worker çalışıyor');
