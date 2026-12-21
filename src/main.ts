import './style.css';
import { createLocalBackend } from './localBackend.ts';
import type { Backend, Profile, Pull } from './backend.ts';
import { categoryIndex, findDuck } from './ducks.ts';
import { msUntilMidnight } from './dates.ts';
import { createMachine } from './machine.ts';
import { isMuted, pop, setMuted } from './sound.ts';
import { oddsLabel, rarityBar, shareText } from './share.ts';
import { shareImage } from './shareImage.ts';
import { attachPond, esc, pondSummary, renderBadges, renderCatalogue, renderPond } from './views.ts';

// Swap for a Supabase adapter once the project exists; the UI only talks to `Backend`.
const backend: Backend = createLocalBackend(localStorage);

const app = document.getElementById('app')!;
app.innerHTML = `
  <header class="top">
    <a class="logo" href="#/">🦆 Ducky Drop</a>
    <nav class="tabs" aria-label="Sections"></nav>
    <div class="actions">
      <button id="mute" class="icon" type="button" aria-label="Mute sounds"></button>
      <button id="account" class="pill" type="button"></button>
    </div>
  </header>
  <main id="view" tabindex="-1"></main>
  <dialog id="signin"><form method="dialog" class="signin-form">
    <h2>Sign in</h2>
    <p class="muted">Pick a display name for your collection. (Test mode: accounts live in this browser only. Real sign-in comes next.)</p>
    <label>Display name <input id="name" maxlength="20" autocomplete="off" required /></label>
    <p id="name-err" class="err" role="alert"></p>
    <div class="row"><button value="cancel" class="pill ghost" formnovalidate>Cancel</button><button id="go" value="ok" class="pill">Sign in</button></div>
  </form></dialog>
  <div id="toast" class="toast" role="status" aria-live="polite"></div>
  <div id="reveal-root"></div>
`;

const view = document.getElementById('view')!;
const tabsEl = app.querySelector<HTMLElement>('.tabs')!;
const muteBtn = document.getElementById('mute') as HTMLButtonElement;
const accountBtn = document.getElementById('account') as HTMLButtonElement;
const dialog = document.getElementById('signin') as HTMLDialogElement;
const toastEl = document.getElementById('toast')!;
const revealRoot = document.getElementById('reveal-root')!;
let countdownTimer = 0;

const ROUTES = [
  { path: '', label: 'Machine' }, { path: 'pond', label: 'Pond' },
  { path: 'catalogue', label: 'Catalogue' }, { path: 'badges', label: 'Badges' },
];

function toast(msg: string) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  window.setTimeout(() => toastEl.classList.remove('show'), 3200);
}

function paintChrome(route: string) {
  tabsEl.innerHTML = ROUTES.map((r) =>
    `<a href="#/${r.path}" ${r.path === route ? 'aria-current="page"' : ''}>${r.label}</a>`).join('');
  muteBtn.textContent = isMuted() ? '🔇' : '🔊';
  const s = backend.session();
  accountBtn.textContent = s ? `${s.displayName} · Sign out` : 'Sign in';
}

// --- routing ---------------------------------------------------------------

async function render() {
  window.clearInterval(countdownTimer);
  const hash = location.hash.replace(/^#\/?/, '');
  const [first, ...rest] = hash.split('/');
  paintChrome(ROUTES.some((r) => r.path === first) ? first : first === 'u' ? '' : '');

  if (first === 'u') return renderPublic(decodeURIComponent(rest.join('/')));
  const profile = await backend.profile();
  const counts = profile?.counts ?? {};
  if (first === 'pond') return renderOwnPond(profile);
  if (first === 'catalogue') { view.innerHTML = renderCatalogue(counts, !!profile); return; }
  if (first === 'badges') { view.innerHTML = renderBadges(counts, !!profile); return; }
  return renderMachine();
}

async function renderMachine() {
  const machine = createMachine({
    dispense: () => backend.pull(),
    open: (pull) => showReveal(pull),
  });
  view.innerHTML = `<h1 class="sr-only">Today's duck</h1><div id="machine-slot"></div><p id="countdown" class="muted center"></p>`;
  view.querySelector('#machine-slot')!.appendChild(machine.el);
  const today = await backend.todaysPull();
  if (today) {
    machine.setDone(today);
    const cd = view.querySelector<HTMLElement>('#countdown')!;
    const tick = () => {
      const ms = msUntilMidnight(new Date());
      const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
      cd.textContent = `Next duck in ${h}h ${m}m`;
    };
    tick();
    countdownTimer = window.setInterval(tick, 30000);
  }
  if (!backend.session()) {
    const note = document.createElement('p');
    note.className = 'muted center';
    note.innerHTML = `Not signed in: you can pull and share, but nothing is saved. <a href="#" id="signin-link">Sign in</a> to keep your ducks.`;
    view.appendChild(note);
    note.querySelector('#signin-link')!.addEventListener('click', (e) => { e.preventDefault(); openSignIn(); });
  }
}

function pondControls(p: Profile) {
  return `<div class="pond-bar">
    <span>${esc(pondSummary(p))}</span>
    <label class="check"><input type="checkbox" id="public" ${p.isPublic ? 'checked' : ''}/> Public page</label>
    <button class="pill small" id="copy-link" type="button" ${p.isPublic ? '' : 'disabled'}>Copy link</button></div>
    <p class="muted">Drag your ducks around. Your layout is saved.</p>`;
}

function renderOwnPond(profile: Profile | null) {
  if (!profile) {
    view.innerHTML = `<h2>Your pond</h2><p class="lede">Sign in to collect ducks and build your pond.</p><p class="center"><button class="pill" id="pond-signin">Sign in</button></p>`;
    view.querySelector('#pond-signin')!.addEventListener('click', openSignIn);
    return;
  }
  view.innerHTML = `<h2>${esc(profile.displayName)}'s pond</h2>${pondControls(profile)}${renderPond(profile, true)}`;
  attachPond(view, profile.pond, (layout) => void backend.savePond(layout));
  const pub = view.querySelector<HTMLInputElement>('#public')!;
  const copy = view.querySelector<HTMLButtonElement>('#copy-link')!;
  pub.addEventListener('change', async () => { await backend.setPublic(pub.checked); copy.disabled = !pub.checked; });
  copy.addEventListener('click', async () => {
    const link = `${location.origin}${location.pathname}#/u/${encodeURIComponent(profile.displayName)}`;
    try { await navigator.clipboard.writeText(link); toast('Link copied'); } catch { toast(link); }
  });
}

async function renderPublic(name: string) {
  const p = await backend.publicProfile(name);
  if (!p) {
    view.innerHTML = `<h2>No pond here</h2><p class="lede">That collection is private or doesn't exist${backend.mode === 'local' ? ' (test mode only knows accounts made in this browser)' : ''}.</p>`;
    return;
  }
  view.innerHTML = `<h2>${esc(p.displayName)}'s pond</h2><p class="lede">${esc(pondSummary(p))}</p>${renderPond(p, false)}`;
}

// --- reveal ----------------------------------------------------------------

function confetti(host: HTMLElement, tier: number) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const n = 10 + tier * 9;
  const colours = ['#ffd23f', '#ff8fab', '#8ecae6', '#95d5b2', '#cdb4db', '#fff'];
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i');
    s.className = 'conf';
    s.style.setProperty('--x', `${(Math.random() - 0.5) * 120}vw`);
    s.style.setProperty('--y', `${-30 - Math.random() * 60}vh`);
    s.style.setProperty('--r', `${Math.random() * 720 - 360}deg`);
    s.style.background = colours[i % colours.length];
    s.style.animationDelay = `${Math.random() * 0.25}s`;
    host.appendChild(s);
  }
}

function showReveal(pull: Pull) {
  const f = findDuck(pull.duck);
  if (!f) return;
  const tier = categoryIndex(f.category.id);
  const rare = tier >= 8;
  const text = shareText(pull.duck, pull.dateKey);
  revealRoot.innerHTML = `
    <div class="reveal-back" role="dialog" aria-modal="true" aria-label="Today's duck">
      <div class="reveal ${rare ? 'rare' : ''}" style="--tint:${f.category.tint}">
        <div class="confetti"></div>
        <div class="reveal-duck"><span class="emoji">${f.variant.emoji}</span></div>
        ${pull.isNew ? '<span class="new">NEW!</span>' : ''}
        <h2>${esc(f.variant.name)}</h2>
        <p class="muted">${esc(f.category.name)} · ${oddsLabel(f.category.bp)} of pulls</p>
        <p class="bar" aria-hidden="true">${rarityBar(pull.duck)}</p>
        <p class="save">${pull.saved ? 'Saved to your collection 🪺' : 'Not saved yet. <a href="#" id="save-signin">Sign in to keep this duck</a>'}</p>
        <div class="row">
          <button class="pill" id="copy">Copy result</button>
          <button class="pill" id="img">Save image</button>
          <button class="pill ghost" id="close">Close</button>
        </div>
      </div>
    </div>`;
  const back = revealRoot.querySelector<HTMLElement>('.reveal-back')!;
  confetti(revealRoot.querySelector('.confetti')!, tier);
  pop(tier);
  const close = () => { revealRoot.innerHTML = ''; document.removeEventListener('keydown', onKey); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  revealRoot.querySelector('#close')!.addEventListener('click', close);
  back.addEventListener('click', (e) => { if (e.target === back) close(); });
  revealRoot.querySelector<HTMLButtonElement>('#close')!.focus();
  revealRoot.querySelector('#copy')!.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text); toast('Copied. Paste it anywhere!'); } catch { toast('Could not copy'); }
  });
  revealRoot.querySelector('#img')!.addEventListener('click', async () => {
    const blob = await shareImage(pull.duck, pull.dateKey);
    if (!blob) return toast('Could not make the image');
    const file = new File([blob], 'ducky-drop.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], text }); return; } catch { /* cancelled: fall through to download */ }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'ducky-drop.png'; a.click();
    URL.revokeObjectURL(a.href);
  });
  revealRoot.querySelector('#save-signin')?.addEventListener('click', (e) => { e.preventDefault(); close(); openSignIn(); });
}

// --- sign in ---------------------------------------------------------------

function openSignIn() {
  (document.getElementById('name-err') as HTMLElement).textContent = '';
  dialog.showModal();
  (document.getElementById('name') as HTMLInputElement).focus();
}

dialog.addEventListener('close', async () => {
  if (dialog.returnValue !== 'ok') return;
  const input = document.getElementById('name') as HTMLInputElement;
  const name = input.value.trim();
  if (!/^[\w][\w \-]{1,19}$/.test(name)) {
    (document.getElementById('name-err') as HTMLElement).textContent = 'Use 2–20 letters, numbers, spaces, _ or -.';
    dialog.showModal();
    return;
  }
  const { claimed } = await backend.signIn(name);
  toast(claimed ? 'Signed in. Today\'s duck is in your collection!' : `Welcome, ${name}!`);
  await render();
});

accountBtn.addEventListener('click', async () => {
  if (backend.session()) { await backend.signOut(); toast('Signed out'); await render(); }
  else openSignIn();
});
muteBtn.addEventListener('click', () => { setMuted(!isMuted()); paintChrome(location.hash.replace(/^#\/?/, '').split('/')[0]); });
window.addEventListener('hashchange', () => void render());
void render();
