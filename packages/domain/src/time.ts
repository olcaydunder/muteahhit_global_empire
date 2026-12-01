import { TIME } from './catalog';

/** Sunucu UTC zamanından oyun günü. 1 gerçek saat = 1 oyun günü. */
export function gameDay(nowMs: number): number {
  return Math.floor((nowMs - TIME.worldEpochUtc) / TIME.realMsPerGameDay);
}

export function gameDate(nowMs: number): Date {
  return new Date(TIME.gameStartDate + gameDay(nowMs) * 86_400_000);
}

export function gameDateLabel(nowMs: number): string {
  const d = gameDate(nowMs);
  return d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
}

export function formatDuration(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  if (h) return `${h} sa ${m} dk`;
  if (m) return `${m} dk ${String(sec).padStart(2, '0')} sn`;
  return `${sec} sn`;
}
