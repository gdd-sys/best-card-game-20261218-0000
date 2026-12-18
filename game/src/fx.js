// fx.js — feel: a drifting lantern river behind the table, floating combat
// numbers, bursts of sparks, screen shake, and a tiny WebAudio synth for card
// snaps, clashes and the victory chime. No audio or image files anywhere.

const reduced = typeof matchMedia !== 'undefined'
  && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function startRiver(canvas) {
  const ctx = canvas.getContext('2d');
  let w = 0; let h = 0; let raf = 0;
  const motes = Array.from({ length: 90 }, (_, i) => ({
    x: (i * 137.5) % 1280, y: (i * 89.3) % 720,
    r: 1 + (i % 4), speed: 0.12 + (i % 5) * 0.05, phase: i * 0.7,
    warm: i % 3 !== 0,
  }));
  const lanterns = Array.from({ length: 14 }, (_, i) => ({
    x: (i * 211 + 60) % 1280, y: 90 + (i * 53) % 540,
    r: 9 + (i % 4) * 4, speed: 0.16 + (i % 3) * 0.07, phase: i * 1.3,
  }));
  function resize() {
    w = canvas.width = canvas.clientWidth || 1280;
    h = canvas.height = canvas.clientHeight || 720;
  }
  resize();
  addEventListener('resize', resize);
  let t = 0;
  function frame() {
    t += 1;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0a1626'); g.addColorStop(0.55, '#0d2436'); g.addColorStop(1, '#081120');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // moonlit current bands
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = `rgba(63,182,217,${0.035 + i * 0.008})`;
      const y = ((t * (0.25 + i * 0.12) + i * 160) % (h + 160)) - 80;
      ctx.beginPath(); ctx.ellipse(w / 2, y, w * 0.75, 42 + i * 9, 0, 0, Math.PI * 2); ctx.fill();
    }
    for (const l of lanterns) {
      const x = (l.x + t * l.speed) % (w + 80) - 40;
      const y = l.y + Math.sin(t / 46 + l.phase) * 7;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, l.r * 4.2);
      glow.addColorStop(0, 'rgba(255,190,90,0.55)');
      glow.addColorStop(0.4, 'rgba(255,150,60,0.16)');
      glow.addColorStop(1, 'rgba(255,150,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, l.r * 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.ellipse(x, y, l.r * 0.62, l.r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a33b1e';
      ctx.fillRect(x - l.r * 0.5, y - l.r * 0.95, l.r, 3);
      ctx.fillRect(x - l.r * 0.5, y + l.r * 0.8, l.r, 3);
    }
    for (const m of motes) {
      const x = (m.x + t * m.speed) % w;
      const y = m.y + Math.sin(t / 60 + m.phase) * 10;
      ctx.fillStyle = m.warm ? 'rgba(255,205,120,0.75)' : 'rgba(150,220,255,0.6)';
      ctx.beginPath(); ctx.arc(x, y, m.r, 0, Math.PI * 2); ctx.fill();
    }
    if (!reduced) raf = requestAnimationFrame(frame);
  }
  frame();
  return () => cancelAnimationFrame(raf);
}

export function floatNumber(layer, x, y, text, cls = 'hurt') {
  const el = document.createElement('div');
  el.className = `floater ${cls}`;
  el.textContent = text;
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1250);
}

export function burst(layer, x, y, color = '#ffc46b', n = 16) {
  if (reduced) return;
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i');
    s.className = 'spark';
    const angle = (i / n) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 34 + Math.random() * 58;
    s.style.left = `${x}px`; s.style.top = `${y}px`;
    s.style.background = color;
    s.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    s.style.setProperty('--dy', `${Math.sin(angle) * dist - 22}px`);
    layer.appendChild(s);
    setTimeout(() => s.remove(), 780);
  }
}

export function shake(stage, strength = 1) {
  if (reduced) return;
  stage.animate([
    { transform: 'translate(0,0)' },
    { transform: `translate(${-5 * strength}px,${3 * strength}px)` },
    { transform: `translate(${5 * strength}px,${-3 * strength}px)` },
    { transform: 'translate(0,0)' },
  ], { duration: 260, easing: 'ease-out' });
}

// ---- synthesized sound ---------------------------------------------------

let audioCtx = null;
let muted = false;
let gestured = false;
addEventListener('pointerdown', () => { gestured = true; }, { once: true });
addEventListener('keydown', () => { gestured = true; }, { once: true });
export function setMuted(v) { muted = v; }
export function isMuted() { return muted; }

function tone(freq, dur = 0.14, type = 'sine', gain = 0.08, when = 0, slideTo = null) {
  if (muted || !gestured) return; // never create AudioContext before a gesture
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t0 = audioCtx.currentTime + when;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(audioCtx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  } catch { /* sound is decoration; never break the duel for it */ }
}

export const sfx = {
  draw: () => tone(620, 0.07, 'triangle', 0.035, 0, 880),
  play: () => { tone(330, 0.1, 'triangle', 0.07); tone(495, 0.12, 'sine', 0.06, 0.05); },
  chain: (n) => [523, 659, 784, 1047].slice(0, Math.min(4, n)).forEach((f, i) => tone(f, 0.16, 'sine', 0.07, i * 0.06)),
  clash: () => { tone(180, 0.16, 'square', 0.05, 0, 90); tone(920, 0.06, 'triangle', 0.04); },
  hurt: () => tone(140, 0.22, 'sawtooth', 0.055, 0, 80),
  heal: () => [392, 523, 659].forEach((f, i) => tone(f, 0.18, 'sine', 0.05, i * 0.07)),
  freeze: () => tone(1240, 0.24, 'sine', 0.05, 0, 620),
  turn: () => tone(440, 0.09, 'triangle', 0.04),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.34, 'sine', 0.08, i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.07, i * 0.17)),
};
