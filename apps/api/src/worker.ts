import { NPC } from '@mge/domain';
import { createPool } from './db';
import type { Ctx } from './game';
import { startWorker } from './jobs';
import { createStreetProvider } from './streets';

// Ayrı worker süreci. Birden fazla kopya güvenle çalışır (FOR UPDATE SKIP LOCKED + idempotent defter).
const ctx: Ctx = { db: createPool(), now: () => Date.now(), timeFactor: Number(process.env.TIME_FACTOR ?? 1), npcCount: Number(process.env.NPC_COUNT ?? NPC.defaultCount), newsOn: process.env.NEWS !== 'off' };
if ((process.env.STREETS ?? 'on') === 'on') ctx.streets = createStreetProvider(); // hazır bölge parsellerini sokaklara oturtan iş için
startWorker(ctx);
console.log('Müteahhit worker çalışıyor');
