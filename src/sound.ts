// Tiny WebAudio sounds. Everything is a no-op when muted or unsupported.

let ctx: AudioContext | null = null;
let muted = false;
try { muted = localStorage.getItem('dd.muted') === '1'; } catch { /* storage blocked */ }

export const isMuted = () => muted;
export function setMuted(m: boolean) {
  muted = m;
  try { localStorage.setItem('dd.muted', m ? '1' : '0'); } catch { /* storage blocked */ }
}

function audio(): AudioContext | null {
  if (muted) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, gain: number) {
  const c = audio();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t0 = c.currentTime + start;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

/** Ratchet tick while cranking. */
export const click = () => tone(1400 + Math.random() * 200, 0, 0.04, 'square', 0.04);
/** Ball dropping into the tray. */
export function thunk() { tone(160, 0, 0.18, 'sine', 0.25); tone(110, 0.08, 0.2, 'sine', 0.2); }
/** Pop open: a rising arpeggio, longer and brighter the rarer the duck (tier 0..11). */
export function pop(tier: number) {
  tone(520, 0, 0.12, 'triangle', 0.15);
  const notes = Math.min(3 + Math.floor(tier / 2), 9);
  const scale = [523, 659, 784, 1047, 1319, 1568, 2093, 2637, 3136];
  for (let i = 0; i < notes; i++) tone(scale[i], 0.12 + i * 0.07, 0.25, 'triangle', 0.12);
}
