import { NPC } from '@mge/domain';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPool, migrate, seed } from './db';
import { buildApp } from './app';
import type { Ctx } from './game';
import { startWorker } from './jobs';
import { createStreetProvider } from './streets';

const here = dirname(fileURLToPath(import.meta.url));
const prod = process.env.NODE_ENV === 'production';
const db = createPool();
// TIME_FACTOR <1 yalnız geliştirme/test içindir; üretimde 1 olmalı.
const timeFactor = Number(process.env.TIME_FACTOR ?? 1);
if (prod && timeFactor !== 1) throw new Error('Üretimde TIME_FACTOR 1 olmalı');
const ctx: Ctx = { db, now: () => Date.now(), timeFactor, npcCount: Number(process.env.NPC_COUNT ?? NPC.defaultCount), newsOn: process.env.NEWS !== 'off' };

// Gerçek sokak verisi (OpenFreeMap). STREETS=off: kapalı · preview: yalnız önizleme ucu · on: parsel üretimi sokaklara oturur
const streetMode = process.env.STREETS ?? 'on';
if (streetMode !== 'off') { ctx.streetsPreview = createStreetProvider(); if (streetMode === 'on') ctx.streets = ctx.streetsPreview; }

await migrate(db);
await seed(db);

const app = buildApp(ctx, { webDir: process.env.WEB_DIR ?? join(here, '..', '..', 'web', 'dist'), secureCookies: process.env.SECURE_COOKIES ? process.env.SECURE_COOKIES === '1' : prod, logger: prod });
const port = Number(process.env.PORT ?? 8080);
await app.listen({ port, host: process.env.HOST ?? '0.0.0.0' });
console.log(`Müteahhit API: http://localhost:${port}`);

// Gömülü worker (ayrı süreç için: npm run worker). Tek tick aynı anda bir kez çalışır.
if (process.env.EMBEDDED_WORKER !== '0') {
  startWorker(ctx);
}

const stop = async () => { await app.close(); await db.end(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
