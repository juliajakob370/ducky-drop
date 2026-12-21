import type { Pull } from './backend.ts';
import { click, thunk } from './sound.ts';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const BALL_COLOURS = ['#ff8fab', '#ffd166', '#8ecae6', '#95d5b2', '#cdb4db', '#ffafcc', '#f4a261'];

export interface MachineHandlers {
  /** Called once when the crank completes a full turn. Resolves with the day's pull. */
  dispense(): Promise<Pull>;
  /** Called when the player taps the ball to open it. */
  open(pull: Pull): void;
}

export interface Machine {
  el: HTMLElement;
  /** Show the machine in its "already pulled today" state. */
  setDone(pull: Pull): void;
}

function globeBalls(): string {
  // Fixed layout so the globe doesn't reshuffle on every render.
  const spots: [number, number][] = [
    [112, 95], [150, 80], [188, 95], [90, 128], [128, 120], [170, 122], [208, 130],
    [105, 160], [142, 156], [182, 160], [122, 190], [162, 190], [145, 120], [100, 110],
  ];
  return spots
    .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="17" fill="${BALL_COLOURS[i % BALL_COLOURS.length]}" stroke="#2b3a67" stroke-width="2.5"/>
      <path d="M${x - 9} ${y - 6} q5 -8 13 -6" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>`)
    .join('');
}

export function createMachine(h: MachineHandlers): Machine {
  const el = document.createElement('div');
  el.className = 'machine';
  el.innerHTML = `
    <svg viewBox="0 0 300 480" class="machine-svg" role="img" aria-label="A bubble-gum style duck dispenser">
      <defs>
        <radialGradient id="glass" cx="35%" cy="30%" r="80%">
          <stop offset="0" stop-color="#ffffff" stop-opacity=".95"/>
          <stop offset="1" stop-color="#bfe6ff" stop-opacity=".75"/>
        </radialGradient>
      </defs>
      <ellipse cx="150" cy="462" rx="110" ry="10" fill="#2b3a67" opacity=".15"/>
      <rect x="95" y="400" width="110" height="46" rx="12" fill="#c8362f" stroke="#2b3a67" stroke-width="4"/>
      <circle cx="150" cy="128" r="106" fill="url(#glass)" stroke="#2b3a67" stroke-width="5"/>
      ${globeBalls()}
      <path d="M70 90 q10 -40 55 -55" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity=".8"/>
      <rect x="86" y="222" width="128" height="22" rx="8" fill="#ffd23f" stroke="#2b3a67" stroke-width="4"/>
      <path d="M72 244 h156 l14 150 h-184 z" fill="#e0443e" stroke="#2b3a67" stroke-width="5" stroke-linejoin="round"/>
      <text x="150" y="268" text-anchor="middle" font-size="19" font-weight="800" fill="#fff6dc" font-family="inherit">DUCKY DROP</text>
      <text x="150" y="285" text-anchor="middle" font-size="11" font-weight="700" fill="#ffd23f" font-family="inherit">1 DUCK · EVERY DAY</text>
      <circle class="crank-hub" cx="150" cy="335" r="34" fill="#fff6dc" stroke="#2b3a67" stroke-width="4"/>
      <g class="crank-arm">
        <rect x="143" y="307" width="14" height="28" rx="7" fill="#ffd23f" stroke="#2b3a67" stroke-width="3.5"/>
        <circle cx="150" cy="309" r="10" fill="#ffd23f" stroke="#2b3a67" stroke-width="3.5"/>
        <circle cx="150" cy="335" r="9" fill="#2b3a67"/>
      </g>
      <rect x="116" y="362" width="68" height="40" rx="10" fill="#7a1f1c" stroke="#2b3a67" stroke-width="4"/>
      <rect x="124" y="368" width="52" height="28" rx="6" fill="#3d0f0d"/>
    </svg>
    <button class="crank-btn" type="button" aria-label="Turn the crank to get today's duck">
      <span class="crank-btn-label">Turn the crank</span>
    </button>
    <button class="ball" type="button" hidden aria-label="Tap to open today's capsule"></button>
    <p class="machine-hint" aria-live="polite"></p>
  `;

  const svg = el.querySelector<SVGSVGElement>('.machine-svg')!;
  const hub = el.querySelector<SVGCircleElement>('.crank-hub')!;
  const arm = el.querySelector<SVGGElement>('.crank-arm')!;
  const btn = el.querySelector<HTMLButtonElement>('.crank-btn')!;
  const ball = el.querySelector<HTMLButtonElement>('.ball')!;
  const hint = el.querySelector<HTMLElement>('.machine-hint')!;

  type State = 'ready' | 'dispensing' | 'ball' | 'done';
  let state: State = 'ready';
  let turned = 0; // degrees of forward crank travel
  let lastTick = 0;
  let pull: Pull | null = null;

  const setHint = (t: string) => (hint.textContent = t);
  const paintCrank = () => arm.setAttribute('transform', `rotate(${turned} 150 335)`);

  function showBall(p: Pull, drop: boolean) {
    pull = p;
    ball.hidden = false;
    ball.style.setProperty('--ball', BALL_COLOURS[(p.dateKey.charCodeAt(9) || 0) % BALL_COLOURS.length]);
    ball.classList.toggle('drop', drop && !reducedMotion());
    if (drop && !reducedMotion()) thunk();
  }

  async function dispense() {
    if (state !== 'ready') return;
    state = 'dispensing';
    btn.disabled = true;
    setHint('');
    try {
      const p = await h.dispense();
      state = 'ball';
      showBall(p, true);
      setHint('Tap the capsule to open it!');
    } catch {
      state = 'ready';
      turned = 0;
      paintCrank();
      btn.disabled = false;
      setHint("The machine jammed. Give it another turn.");
    }
  }

  /** Spin the crank by itself (button / keyboard route, and reduced motion). */
  function autoTurn() {
    if (state !== 'ready') return;
    if (reducedMotion()) { turned = 360; paintCrank(); void dispense(); return; }
    const start = performance.now();
    const from = turned;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 1000);
      turned = from + (360 - from) * k;
      if (turned - lastTick >= 30) { lastTick = turned; click(); }
      paintCrank();
      if (k < 1) requestAnimationFrame(step);
      else void dispense();
    };
    requestAnimationFrame(step);
  }

  // --- drag-to-turn -------------------------------------------------------
  let dragging = false;
  let lastAngle = 0;
  const angleAt = (e: PointerEvent) => {
    const r = hub.getBoundingClientRect();
    return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
  };

  hub.addEventListener('pointerdown', (e) => {
    if (state !== 'ready') return;
    dragging = true;
    lastAngle = angleAt(e);
    hub.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  hub.addEventListener('pointermove', (e) => {
    if (!dragging || state !== 'ready') return;
    const a = angleAt(e);
    let d = a - lastAngle;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    lastAngle = a;
    turned = Math.max(0, Math.min(360, turned + d));
    if (Math.abs(turned - lastTick) >= 30) { lastTick = turned; click(); }
    paintCrank();
    if (turned >= 360) { dragging = false; void dispense(); }
  });
  const endDrag = () => { dragging = false; };
  hub.addEventListener('pointerup', endDrag);
  hub.addEventListener('pointercancel', endDrag);
  svg.addEventListener('dragstart', (e) => e.preventDefault());

  btn.addEventListener('click', autoTurn);
  ball.addEventListener('click', () => { if (pull) h.open(pull); });

  setHint('Drag the crank round in a circle, or press the button.');
  return {
    el,
    setDone(p) {
      state = 'done';
      turned = 0;
      paintCrank();
      btn.disabled = true;
      btn.querySelector('.crank-btn-label')!.textContent = 'Come back tomorrow';
      showBall(p, false);
      setHint("Today's capsule is in the tray. Tap it to look again.");
    },
  };
}
