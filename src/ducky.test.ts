import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, TOTAL_BP, allDuckIds, findDuck, type DuckId } from './ducks.ts';
import { rollDuck, mulberry32 } from './roll.ts';
import { computeBadges } from './badges.ts';
import { createLocalBackend } from './localBackend.ts';
import { dayNumber, localDateKey, msUntilMidnight } from './dates.ts';
import { shareText, oddsLabel } from './share.ts';

function memStore() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

test('category odds sum to 100%', () => {
  assert.equal(CATEGORIES.reduce((s, c) => s + c.bp, 0), TOTAL_BP);
});

test('categories are ordered most to least common', () => {
  for (let i = 1; i < CATEGORIES.length; i++) assert.ok(CATEGORIES[i].bp < CATEGORIES[i - 1].bp);
});

test('every duck id resolves and ids are unique', () => {
  const ids = allDuckIds();
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.ok(findDuck(id), id);
});

test('roll hits the category boundaries exactly', () => {
  // rng()*10000 floors to the category's first slot; second rng picks the variant.
  assert.equal(rollDuck(seq([0, 0])), 'yellow:classic');
  assert.equal(rollDuck(seq([0.2919, 0])), 'yellow:classic');
  assert.equal(rollDuck(seq([0.292, 0])), 'solid:red');
  assert.equal(rollDuck(seq([0.9999, 0])), 'diamond:diamond');
  assert.equal(rollDuck(seq([0.9989, 0])), 'golden:golden');
  assert.equal(rollDuck(seq([0.995, 0])), 'golden:golden');
  assert.equal(rollDuck(seq([0.999, 0])), 'diamond:diamond');
});

function seq(values: number[]) {
  let i = 0;
  return () => values[i++ % values.length];
}

test('simulated rolls match the published odds', () => {
  const rng = mulberry32(42);
  const N = 200_000;
  const hits: Record<string, number> = {};
  for (let i = 0; i < N; i++) {
    const cat = rollDuck(rng).split(':')[0];
    hits[cat] = (hits[cat] ?? 0) + 1;
  }
  for (const c of CATEGORIES) {
    const expected = c.bp / TOTAL_BP;
    const actual = (hits[c.id] ?? 0) / N;
    assert.ok(Math.abs(actual - expected) < 0.006, `${c.id}: ${actual} vs ${expected}`);
  }
});

test('milestone and completion badges derive from counts', () => {
  const none = computeBadges({});
  assert.ok(none.every((b) => !b.earned));

  const yellow10 = computeBadges({ 'yellow:classic': 10 });
  assert.ok(yellow10.find((b) => b.id === 'yellow:x10')!.earned);
  assert.ok(!yellow10.find((b) => b.id === 'yellow:x50')!.earned);
  // Yellow has a single variant, so one duck completes the category.
  assert.ok(yellow10.find((b) => b.id === 'yellow:complete:1')!.earned);

  const partialSolid = computeBadges({ 'solid:red': 3 });
  const solid = partialSolid.find((b) => b.id === 'solid:complete:1')!;
  assert.equal(solid.earned, false);
  assert.equal(solid.have, 1);
  assert.equal(solid.need, 8);
});

test('local backend: one pull per local day, stable across calls', async () => {
  let day = new Date(2026, 11, 21, 9);
  const b = createLocalBackend(memStore(), { rng: mulberry32(1), now: () => day });
  assert.equal(await b.todaysPull(), null);
  const first = await b.pull();
  assert.equal(first.saved, false);
  assert.equal((await b.pull()).duck, first.duck);

  day = new Date(2026, 11, 22, 0, 1);
  assert.equal(await b.todaysPull(), null, 'new local day -> can pull again');
  const second = await b.pull();
  assert.equal(second.dateKey, '2026-12-22');
});

test('local backend: signing up keeps the logged-out duck, once', async () => {
  const store = memStore();
  const b = createLocalBackend(store, { rng: mulberry32(7), now: () => new Date(2026, 11, 21, 12) });
  const anon = await b.pull();
  const { claimed } = await b.signIn('Quackers');
  assert.equal(claimed?.duck, anon.duck);
  assert.equal((await b.profile())!.counts[anon.duck], 1);

  // Signing out and in again must not claim it twice.
  await b.signOut();
  const again = await b.signIn('Quackers');
  assert.equal(again.claimed, null);
  assert.equal((await b.profile())!.counts[anon.duck], 1);

  // Account already pulled today -> a pull returns the same saved duck.
  const p = await b.pull();
  assert.equal(p.duck, anon.duck);
  assert.equal(p.saved, true);
});

test('local backend: logged-in pulls accumulate and flag new kinds', async () => {
  let day = new Date(2026, 11, 21, 12);
  const b = createLocalBackend(memStore(), { rng: () => 0, now: () => day });
  await b.signIn('Pond Queen');
  const one = await b.pull();
  assert.equal(one.isNew, true);
  day = new Date(2026, 11, 22, 12);
  const two = await b.pull();
  assert.equal(two.isNew, false);
  assert.equal((await b.profile())!.counts['yellow:classic'], 2);
});

test('public profiles respect the visibility switch', async () => {
  const b = createLocalBackend(memStore(), { rng: mulberry32(3) });
  await b.signIn('Visible Vic');
  assert.ok(await b.publicProfile('visible vic'));
  await b.setPublic(false);
  assert.equal(await b.publicProfile('Visible Vic'), null);
});

test('dates and share text', () => {
  assert.equal(localDateKey(new Date(2026, 0, 5)), '2026-01-05');
  assert.equal(dayNumber('2026-12-21', '2026-12-21'), 1);
  assert.equal(dayNumber('2026-12-31', '2026-12-21'), 11);
  assert.equal(msUntilMidnight(new Date(2026, 11, 21, 23, 0, 0)), 3600_000);
  assert.equal(oddsLabel(10), '0.1%');
  const text = shareText('golden:golden' as DuckId, '2026-12-21');
  assert.match(text, /Ducky Drop 🦆 #1/);
  assert.match(text, /Golden Duck \(Golden, 0\.4%\)/);
  assert.equal(text.split('\n')[2], '🟨'.repeat(11) + '⬜');
});
