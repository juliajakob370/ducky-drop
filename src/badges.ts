import { CATEGORIES, duckId, variantSeries, type Category } from './ducks.ts';

export type Counts = Record<string, number>;

export interface Badge {
  id: string;
  name: string;
  description: string;
  emoji: string;
  earned: boolean;
  have: number;
  need: number;
}

export const MILESTONES: { count: number; name: string }[] = [
  { count: 10, name: 'Pocketful' },
  { count: 50, name: 'Pond Party' },
  { count: 100, name: 'Duck Avalanche' },
];

export function categoryTotal(counts: Counts, cat: Category): number {
  return cat.variants.reduce((sum, v) => sum + (counts[duckId(cat.id, v.id)] ?? 0), 0);
}

export function totalDucks(counts: Counts): number {
  return Object.values(counts).reduce((a, b) => a + b, 0);
}

export function categoryFound(counts: Counts, cat: Category): number {
  return cat.variants.filter((v) => (counts[duckId(cat.id, v.id)] ?? 0) > 0).length;
}

/** Everything is derived from counts, so a badge can never be taken away
 *  (counts only grow, and each completion badge is tied to the series that existed). */
export function computeBadges(counts: Counts): Badge[] {
  const badges: Badge[] = [];
  for (const cat of CATEGORIES) {
    const total = categoryTotal(counts, cat);
    for (const m of MILESTONES) {
      badges.push({
        id: `${cat.id}:x${m.count}`,
        name: `${cat.name}: ${m.name}`,
        description: `Collect ${m.count} ${cat.name} ducks (duplicates count).`,
        emoji: '🏅',
        earned: total >= m.count,
        have: Math.min(total, m.count),
        need: m.count,
      });
    }
    const seriesList = [...new Set(cat.variants.map(variantSeries))].sort((a, b) => a - b);
    for (const s of seriesList) {
      const required = cat.variants.filter((v) => variantSeries(v) <= s);
      const have = required.filter((v) => (counts[duckId(cat.id, v.id)] ?? 0) > 0).length;
      badges.push({
        id: `${cat.id}:complete:${s}`,
        name: s === 1 ? `${cat.name}: Complete Set` : `${cat.name}: Duck Wrangler${s > 2 ? ` ${s - 1}` : ''}`,
        description: s === 1
          ? `Find every ${cat.name} duck.`
          : `Caught the new ${cat.name} ducks too (update ${s}).`,
        emoji: s === 1 ? '🎖️' : '🤠',
        earned: have === required.length,
        have,
        need: required.length,
      });
    }
  }
  return badges;
}
