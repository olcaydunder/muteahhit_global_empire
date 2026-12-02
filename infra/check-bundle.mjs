// Derlenmiş istemci paketinde (web/APK) gizli sunucu verisi var mı? Varsa derleme başarısız olur (SEC-02).
// Denetlenen: sınav soru bankası metinleri ve gizli alan adları.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'apps/web/dist/assets');
const banks = readFileSync(join(root, 'apps/api/src/examBanks.ts'), 'utf8');
const sentinels = [...banks.matchAll(/^\s*\['([^']{12,})'/gm)].map((m) => m[1].slice(0, 40));
sentinels.push('hiddenBudget', 'hidden_budget', 'realCost', 'real_cost', 'GAME_SECRET', '.game-secret');
let leaks = 0;
for (const f of readdirSync(dist).filter((x) => x.endsWith('.js'))) {
  const js = readFileSync(join(dist, f), 'utf8');
  for (const s of sentinels) if (js.includes(s)) { console.error(`SIZINTI: ${f} içinde "${s}"`); leaks++; }
}
if (leaks) { console.error(`İstemci paketinde ${leaks} gizli veri bulundu; derleme durduruldu.`); process.exit(1); }
console.log(`İstemci paketi temiz (${sentinels.length} gizli metin denetlendi).`);
