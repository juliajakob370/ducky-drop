// The duck catalogue. Categories are ordered most common -> rarest.
// `bp` is the chance of the category in basis points (10000 = 100%).
// Variants inside a category are equally likely. Emoji are placeholders until photos exist.

export type CategoryId =
  | 'yellow' | 'solid' | 'cool' | 'employed' | 'translucent' | 'glow'
  | 'glitter' | 'shiny' | 'notduck' | 'bedazzled' | 'golden' | 'diamond';

export interface Variant {
  id: string;
  name: string;
  emoji: string;
  /** Which catalogue update added it. Defaults to 1. Drives "Duck Wrangler" badges. */
  series?: number;
}

export interface Category {
  id: CategoryId;
  name: string;
  bp: number;
  tagline: string;
  tint: string;
  variants: Variant[];
}

export type DuckId = `${CategoryId}:${string}`;

export const CATEGORIES: Category[] = [
  { id: 'yellow', name: 'Classic Yellow', bp: 2920, tagline: 'The original. Never goes out of style.', tint: '#ffe36e',
    variants: [{ id: 'classic', name: 'Classic Yellow Duck', emoji: '🐤' }] },
  { id: 'solid', name: 'Solid Colour', bp: 2200, tagline: 'Same duck, different paint job.', tint: '#9ad0ff',
    variants: [
      { id: 'red', name: 'Red Duck', emoji: '🟥' }, { id: 'orange', name: 'Orange Duck', emoji: '🟧' },
      { id: 'green', name: 'Green Duck', emoji: '🟩' }, { id: 'blue', name: 'Blue Duck', emoji: '🟦' },
      { id: 'purple', name: 'Purple Duck', emoji: '🟪' }, { id: 'brown', name: 'Brown Duck', emoji: '🟫' },
      { id: 'black', name: 'Black Duck', emoji: '⬛' }, { id: 'white', name: 'White Duck', emoji: '⬜' },
    ] },
  { id: 'cool', name: 'Cool Ducks', bp: 1500, tagline: 'Ducks with swag.', tint: '#ffb3d1',
    variants: [
      { id: 'sunglasses', name: 'Sunglasses Duck', emoji: '😎' }, { id: 'bow', name: 'Bow Duck', emoji: '🎀' },
      { id: 'tophat', name: 'Top Hat Duck', emoji: '🎩' }, { id: 'party', name: 'Party Hat Duck', emoji: '🥳' },
      { id: 'cowboy', name: 'Cowboy Duck', emoji: '🤠' },
    ] },
  { id: 'employed', name: 'Employed Ducks', bp: 1100, tagline: 'Ducks with jobs.', tint: '#b7e4c7',
    variants: [
      { id: 'captain', name: 'Captain Duck', emoji: '⚓' }, { id: 'police', name: 'Police Officer Duck', emoji: '👮' },
      { id: 'barista', name: 'Barista Duck', emoji: '☕' }, { id: 'lifeguard', name: 'Lifeguard Duck', emoji: '🛟' },
      { id: 'surfer', name: 'Surfer Duck', emoji: '🏄' }, { id: 'pirate', name: 'Pirate Duck', emoji: '🏴‍☠️' },
    ] },
  { id: 'translucent', name: 'Translucent Ducks', bp: 800, tagline: 'See-through and smug about it.', tint: '#c9f1f5',
    variants: [
      { id: 'ice', name: 'Ice Duck', emoji: '🧊' }, { id: 'jelly', name: 'Jelly Duck', emoji: '🍬' },
      { id: 'lime', name: 'Lime Glass Duck', emoji: '🥝' },
    ] },
  { id: 'glow', name: 'Glow in the Dark', bp: 550, tagline: 'Best viewed with the lights off.', tint: '#d4ff8a',
    variants: [{ id: 'green', name: 'Glow Green Duck', emoji: '🟢' }, { id: 'blue', name: 'Glow Blue Duck', emoji: '🔵' }] },
  { id: 'glitter', name: 'Glitter Ducks', bp: 400, tagline: 'It gets everywhere.', tint: '#f6c6ff',
    variants: [
      { id: 'pink', name: 'Pink Glitter Duck', emoji: '💖' }, { id: 'silver', name: 'Silver Glitter Duck', emoji: '🪩' },
      { id: 'rainbow', name: 'Rainbow Glitter Duck', emoji: '🌈' },
    ] },
  { id: 'shiny', name: 'Shiny Ducks', bp: 250, tagline: 'Polished to a mirror finish.', tint: '#dfe6ee',
    variants: [{ id: 'chrome', name: 'Chrome Duck', emoji: '🪞' }, { id: 'pearl', name: 'Pearl Duck', emoji: '🦪' }] },
  { id: 'notduck', name: 'Ducks?', bp: 150, tagline: 'Not actually ducks. Same tiny vibe.', tint: '#ffcfa8',
    variants: [
      { id: 'flamingo', name: 'Flamingo', emoji: '🦩' }, { id: 'turtle', name: 'Turtle', emoji: '🐢' },
      { id: 'turkey', name: 'Turkey', emoji: '🦃' }, { id: 'goose', name: 'Goose', emoji: '🪿' },
      { id: 'swan', name: 'Swan', emoji: '🦢' },
    ] },
  { id: 'bedazzled', name: 'Bedazzled', bp: 80, tagline: 'Somebody got out the craft glue.', tint: '#ffd6f6',
    variants: [{ id: 'bedazzled', name: 'Bedazzled Duck', emoji: '✨' }] },
  { id: 'golden', name: 'Golden', bp: 40, tagline: 'Top Duck.', tint: '#ffd24a',
    variants: [{ id: 'golden', name: 'Golden Duck', emoji: '🏆' }] },
  { id: 'diamond', name: 'Diamond', bp: 10, tagline: 'You will tell people about this.', tint: '#bff4ff',
    variants: [{ id: 'diamond', name: 'Diamond Duck', emoji: '💎' }] },
];

export const TOTAL_BP = 10000;

export function duckId(category: CategoryId, variant: string): DuckId {
  return `${category}:${variant}`;
}

export function categoryIndex(id: CategoryId): number {
  return CATEGORIES.findIndex((c) => c.id === id);
}

export function findDuck(id: string): { category: Category; variant: Variant } | undefined {
  const [cat, ...rest] = id.split(':');
  const category = CATEGORIES.find((c) => c.id === cat);
  const variant = category?.variants.find((v) => v.id === rest.join(':'));
  return category && variant ? { category, variant } : undefined;
}

export function allDuckIds(): DuckId[] {
  return CATEGORIES.flatMap((c) => c.variants.map((v) => duckId(c.id, v.id)));
}

export function variantSeries(v: Variant): number {
  return v.series ?? 1;
}
