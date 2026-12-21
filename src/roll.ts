import { CATEGORIES, TOTAL_BP, duckId, type DuckId } from './ducks.ts';

export type Rng = () => number;

/** Cryptographically strong [0, 1). The real roll must run server-side; this is the local stand-in. */
export const secureRandom: Rng = () => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] / 2 ** 32;
};

/** Pick a category by its odds, then a variant in it with equal chance. */
export function rollDuck(rng: Rng = secureRandom): DuckId {
  let r = Math.floor(rng() * TOTAL_BP);
  for (const cat of CATEGORIES) {
    if (r < cat.bp) {
      const variant = cat.variants[Math.floor(rng() * cat.variants.length)];
      return duckId(cat.id, variant.id);
    }
    r -= cat.bp;
  }
  throw new Error('Category odds do not sum to 10000');
}

/** Small deterministic RNG for tests and stable pond positions. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
