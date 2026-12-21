/** YYYY-MM-DD in the player's own timezone: the day rolls over at their local midnight. */
export function localDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Placeholder: set to the real launch day. Day #1 is the launch date. */
export const LAUNCH_DATE = '2026-12-21';

function utcDay(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function dayNumber(dateKey: string, launch = LAUNCH_DATE): number {
  return Math.max(1, Math.round((utcDay(dateKey) - utcDay(launch)) / 86400000) + 1);
}

/** Milliseconds until the player's next local midnight. */
export function msUntilMidnight(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}
