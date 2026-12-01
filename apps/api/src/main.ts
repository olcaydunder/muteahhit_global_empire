import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPool, migrate, seed } from './db';
import { buildApp } from './app';
import { processSales, settleAll, type Ctx } from './game';
import { autoSales } from './a4';
import { closeTenders, ensureTenders } from './a6';
import { closeSeasons } from './a7';
import { closeRankingWeeks, takeSnapshots } from './stats';
import { closeAuctions } from './mezat';

const here = dirname(fileURLToPath(import.meta.url));
const prod = process.env.NODE_ENV === 'production';
const db = createPool();
// TIME_FACTOR <1 yalnız geliştirme/test içindir; üretimde 1 olmalı.
const timeFactor = Number(process.env.TIME_FACTOR ?? 1);
if (prod && timeFactor !== 1) throw new Error('Üretimde TIME_FACTOR 1 olmalı');
const ctx: Ctx = { db, now: () => Date.now(), timeFactor };

await migrate(db);
await seed(db);

const app = buildApp(ctx, { webDir: process.env.WEB_DIR ?? join(here, '..', '..', 'web', 'dist'), secureCookies: process.env.SECURE_COOKIES ? process.env.SECURE_COOKIES === '1' : prod, logger: prod });
const port = Number(process.env.PORT ?? 8080);
await app.listen({ port, host: process.env.HOST ?? '0.0.0.0' });
console.log(`Müteahhit API: http://localhost:${port}`);

// Gömülü worker (ayrı süreç için: npm run worker). Tek tick aynı anda bir kez çalışır.
if (process.env.EMBEDDED_WORKER !== '0') {
  let busy = false;
  setInterval(async () => {
    if (busy) return;
    busy = true;
    try { await processSales(ctx); await autoSales(ctx); await closeTenders(ctx); await ensureTenders(ctx); await closeSeasons(ctx); await settleAll(ctx); await takeSnapshots(ctx); await closeRankingWeeks(ctx); await closeAuctions(ctx); } catch (e) { console.error('worker', e); } finally { busy = false; }
  }, 1000);
}

const stop = async () => { await app.close(); await db.end(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
