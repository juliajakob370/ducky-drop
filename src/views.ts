import { CATEGORIES, duckId, findDuck } from './ducks.ts';
import { categoryFound, computeBadges, totalDucks, type Counts } from './badges.ts';
import type { PondLayout, Profile } from './backend.ts';
import { hashString } from './roll.ts';
import { oddsLabel } from './share.ts';

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

// --- catalogue -----------------------------------------------------------

export function renderCatalogue(counts: Counts, signedIn: boolean): string {
  const unlocked = CATEGORIES.filter((c) => categoryFound(counts, c) > 0).length;
  const intro = signedIn
    ? `<p class="lede">${unlocked} of ${CATEGORIES.length} categories discovered.</p>`
    : `<p class="lede">Sign in and your ducks will be catalogued here.</p>`;

  const cards = CATEGORIES.map((cat) => {
    const found = categoryFound(counts, cat);
    if (found === 0) {
      return `<section class="cat locked"><h3>????</h3><p class="muted">Undiscovered category</p></section>`;
    }
    const tiles = cat.variants.map((v) => {
      const n = counts[duckId(cat.id, v.id)] ?? 0;
      return n > 0
        ? `<div class="tile" style="--tint:${cat.tint}"><span class="emoji">${v.emoji}</span><span class="tname">${esc(v.name)}</span><span class="count">×${n}</span></div>`
        : `<div class="tile ghost"><span class="emoji">${v.emoji}</span><span class="tname">???</span></div>`;
    }).join('');
    return `<section class="cat" style="--tint:${cat.tint}">
      <h3>${esc(cat.name)} <span class="frac">${found}/${cat.variants.length}</span></h3>
      <p class="muted">${esc(cat.tagline)} · ${oddsLabel(cat.bp)} of pulls</p>
      <div class="tiles">${tiles}</div></section>`;
  }).join('');
  return `<h2>Catalogue</h2>${intro}<div class="cats">${cards}</div>`;
}

// --- badges ---------------------------------------------------------------

export function renderBadges(counts: Counts, signedIn: boolean): string {
  const badges = computeBadges(counts);
  const earned = badges.filter((b) => b.earned);
  const card = (b: (typeof badges)[number]) => `
    <article class="badge ${b.earned ? 'earned' : ''}">
      <span class="b-emoji">${b.earned ? b.emoji : '🔒'}</span>
      <div><h4>${esc(b.name)}</h4><p>${esc(b.description)}</p>
      ${b.earned ? '' : `<progress max="${b.need}" value="${b.have}"></progress><span class="muted">${b.have}/${b.need}</span>`}</div>
    </article>`;
  const intro = signedIn ? '' : `<p class="lede">Sign in to start earning badges.</p>`;
  return `<h2>Badges</h2>${intro}<p class="lede">${earned.length} of ${badges.length} earned</p>
    <div class="badges">${[...earned, ...badges.filter((b) => !b.earned)].map(card).join('')}</div>`;
}

// --- pond -----------------------------------------------------------------

function defaultPos(id: string) {
  const h = hashString(id);
  return { x: 4 + (h % 80), y: 6 + ((h >>> 8) % 70) };
}

export function renderPond(p: Profile, editable: boolean): string {
  const kinds = Object.keys(p.counts).filter((id) => p.counts[id] > 0 && findDuck(id));
  const ducks = kinds.map((id, i) => {
    const f = findDuck(id)!;
    const pos = p.pond[id] ?? defaultPos(id);
    const n = p.counts[id];
    return `<button class="pduck" type="button" data-id="${esc(id)}" ${editable ? '' : 'tabindex="-1"'}
      style="left:${pos.x}%;top:${pos.y}%;--delay:${(i % 7) * -0.6}s"
      aria-label="${esc(f.variant.name)}, ${n} collected">
      <span class="emoji">${f.variant.emoji}</span>${n > 1 ? `<span class="count">×${n}</span>` : ''}</button>`;
  }).join('');
  const empty = kinds.length === 0 ? `<p class="pond-empty">The pond is empty. Pull a duck!</p>` : '';
  return `<div class="pond" data-editable="${editable}">${ducks}${empty}</div>`;
}

export function pondSummary(p: Profile): string {
  const kinds = Object.keys(p.counts).filter((id) => p.counts[id] > 0).length;
  const n = totalDucks(p.counts);
  return `${n} duck${n === 1 ? '' : 's'} · ${kinds} kind${kinds === 1 ? '' : 's'}`;
}

/** Make pond ducks draggable. Positions are stored as percentages of the pond. */
export function attachPond(root: HTMLElement, layout: PondLayout, onSave: (l: PondLayout) => void) {
  const pond = root.querySelector<HTMLElement>('.pond');
  if (!pond || pond.dataset.editable !== 'true') return;
  const current: PondLayout = { ...layout };

  pond.querySelectorAll<HTMLElement>('.pduck').forEach((duck) => {
    let startX = 0, startY = 0, originX = 0, originY = 0, moved = false;
    duck.addEventListener('pointerdown', (e) => {
      const r = pond.getBoundingClientRect();
      const d = duck.getBoundingClientRect();
      startX = e.clientX; startY = e.clientY;
      originX = ((d.left - r.left) / r.width) * 100;
      originY = ((d.top - r.top) / r.height) * 100;
      moved = false;
      duck.setPointerCapture(e.pointerId);
      duck.classList.add('dragging');
    });
    duck.addEventListener('pointermove', (e) => {
      if (!duck.hasPointerCapture(e.pointerId)) return;
      const r = pond.getBoundingClientRect();
      const x = Math.max(0, Math.min(90, originX + ((e.clientX - startX) / r.width) * 100));
      const y = Math.max(0, Math.min(88, originY + ((e.clientY - startY) / r.height) * 100));
      if (Math.abs(e.clientX - startX) + Math.abs(e.clientY - startY) > 3) moved = true;
      duck.style.left = `${x}%`;
      duck.style.top = `${y}%`;
    });
    const end = () => {
      duck.classList.remove('dragging');
      if (!moved) return;
      current[duck.dataset.id!] = { x: parseFloat(duck.style.left), y: parseFloat(duck.style.top) };
      onSave(current);
    };
    duck.addEventListener('pointerup', end);
    duck.addEventListener('pointercancel', end);
  });
}
