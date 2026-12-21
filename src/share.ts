import { CATEGORIES, categoryIndex, findDuck, type DuckId } from './ducks.ts';
import { dayNumber } from './dates.ts';

export const SITE_URL = 'https://juliajakob370.github.io/ducky-drop/';

/** One square per category: filled up to this duck's rank, rarer = more filled. */
export function rarityBar(id: DuckId): string {
  const found = findDuck(id);
  if (!found) return '';
  const rank = categoryIndex(found.category.id) + 1;
  return '🟨'.repeat(rank) + '⬜'.repeat(CATEGORIES.length - rank);
}

export function oddsLabel(bp: number): string {
  return `${bp / 100}%`;
}

export function shareText(id: DuckId, dateKey: string): string {
  const found = findDuck(id);
  if (!found) return '';
  const { category, variant } = found;
  return [
    `Ducky Drop 🦆 #${dayNumber(dateKey)}`,
    `${variant.emoji} ${variant.name} (${category.name}, ${oddsLabel(category.bp)})`,
    rarityBar(id),
    SITE_URL,
  ].join('\n');
}
