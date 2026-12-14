// Tiny synthesised UI sounds (no audio files), in eight packs (voices). Call playSound(kind, pack) only after a
// user tap has happened. Every pack makes every kind.
const VOLUME = 0.18;
let ctx = null;

function audio() {
  if (ctx) return ctx;
  const Ctor = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor();
  return ctx;
}

// An amplitude envelope from start: a quick rise to gain, then an exponential fade over len seconds.
function envelope(ac, start, len, gain, attack = 0.01) {
  const amp = ac.createGain();
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(VOLUME * gain, start + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + len);
  return amp;
}

// One note: frequency glide from f0 to f1 over len seconds, starting at offset t. vibrato: [rate Hz, depth Hz].
function tone(ac, { f0, f1 = f0, len = 0.12, t = 0, type = 'sine', gain = 1, attack = 0.01, vibrato = null }) {
  const start = ac.currentTime + t;
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), start + len);
  if (vibrato) {
    const lfo = ac.createOscillator();
    const depth = ac.createGain();
    lfo.frequency.setValueAtTime(vibrato[0], start);
    depth.gain.setValueAtTime(vibrato[1], start);
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(start);
    lfo.stop(start + len + 0.02);
  }
  osc.connect(envelope(ac, start, len, gain, attack)).connect(ac.destination);
  osc.start(start);
  osc.stop(start + len + 0.02);
}

// Filtered white noise (shakers, snares, whooshes); the filter frequency glides from `from` to `to`.
function noise(ac, { len = 0.25, from = 400, to = from, gain = 0.6, t = 0, filter = 'bandpass' }) {
  const start = ac.currentTime + t;
  const frames = Math.max(1, Math.floor(ac.sampleRate * len));
  const buffer = ac.createBuffer(1, frames, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const shape = ac.createBiquadFilter();
  shape.type = filter;
  shape.frequency.setValueAtTime(from, start);
  shape.frequency.exponentialRampToValueAtTime(to, start + len);
  const amp = ac.createGain();
  amp.gain.setValueAtTime(VOLUME * gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + len);
  src.connect(shape).connect(amp).connect(ac.destination);
  src.start(start);
}

// A bell: a sine with two inharmonic partials that die away faster than the fundamental.
function bell(ac, { f, len = 0.4, t = 0, gain = 0.6 }) {
  tone(ac, { f0: f, len, t, gain, attack: 0.004 });
  tone(ac, { f0: f * 2.76, len: len * 0.5, t, gain: gain * 0.35, attack: 0.004 });
  tone(ac, { f0: f * 5.4, len: len * 0.25, t, gain: gain * 0.15, attack: 0.004 });
}

// A wooden mallet: a short sine with a brief bright overtone.
function pluck(ac, { f, len = 0.2, t = 0, gain = 0.7 }) {
  tone(ac, { f0: f, len, t, gain, attack: 0.003 });
  tone(ac, { f0: f * 4, len: len * 0.2, t, gain: gain * 0.3, attack: 0.002 });
}

// A bubble: a short sine that bends upward.
function bloop(ac, { f, len = 0.09, t = 0, gain = 0.6 }) {
  tone(ac, { f0: f, f1: f * 1.8, len, t, gain, attack: 0.005 });
}

// A horn: a sawtooth through a low-pass filter that opens on the attack, then settles.
function brass(ac, { f, len = 0.2, t = 0, gain = 0.5 }) {
  const start = ac.currentTime + t;
  const osc = ac.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(f, start);
  const shape = ac.createBiquadFilter();
  shape.type = 'lowpass';
  shape.frequency.setValueAtTime(f * 1.5, start);
  shape.frequency.exponentialRampToValueAtTime(f * 6, start + 0.05);
  shape.frequency.exponentialRampToValueAtTime(f * 3, start + len);
  osc.connect(shape).connect(envelope(ac, start, len, gain, 0.03)).connect(ac.destination);
  osc.start(start);
  osc.stop(start + len + 0.02);
}

// A sleigh-bell shake: a burst of high noise with a tiny bell in it.
function jingle(ac, { t = 0, gain = 0.5, len = 0.12 }) {
  noise(ac, { len, from: 6000, t, gain, filter: 'highpass' });
  bell(ac, { f: 2637, len: len * 1.5, t, gain: gain * 0.3 });
}

function thud(ac, gain = 1.2) {
  tone(ac, { f0: 140, f1: 60, len: 0.18, gain });
}

const PACKS = {
  classic: {
    tap: (ac) => tone(ac, { f0: 900, f1: 700, len: 0.04, type: 'triangle', gain: 0.5 }),
    tick: (ac) => tone(ac, { f0: 1500, len: 0.025, type: 'square', gain: 0.18 }),
    good: (ac) => {
      tone(ac, { f0: 660, len: 0.12, type: 'triangle' });
      tone(ac, { f0: 990, len: 0.18, t: 0.09, type: 'triangle' });
    },
    bad: (ac) => tone(ac, { f0: 220, f1: 150, len: 0.22, type: 'sawtooth', gain: 0.35 }),
    win: (ac) => [523, 659, 784, 1047].forEach((f0, i) => tone(ac, { f0, len: 0.22, t: i * 0.09, type: 'triangle' })),
    complete: (ac) => [[659, 0, 0.1], [784, 0.1, 0.1], [659, 0.2, 0.1], [988, 0.3, 0.15], [1319, 0.45, 0.35]].forEach(([f0, t, len]) => tone(ac, { f0, len, t, type: 'triangle' })),
    warn: (ac) => tone(ac, { f0: 520, len: 0.08, type: 'square', gain: 0.25 }),
    stamp: (ac) => {
      thud(ac);
      noise(ac, { len: 0.08, from: 300, to: 200, gain: 0.5 });
    },
    reveal: (ac) => noise(ac, { len: 0.35, from: 300, to: 3000, gain: 0.5 }),
  },
  sparkle: {
    tap: (ac) => bell(ac, { f: 1760, len: 0.12, gain: 0.3 }),
    tick: (ac) => bell(ac, { f: 2637, len: 0.05, gain: 0.12 }),
    good: (ac) => {
      bell(ac, { f: 1319, len: 0.3 });
      bell(ac, { f: 1760, len: 0.4, t: 0.08 });
    },
    bad: (ac) => tone(ac, { f0: 330, f1: 294, len: 0.3, gain: 0.45 }),
    win: (ac) => [1047, 1319, 1568, 2093, 2637].forEach((f, i) => bell(ac, { f, len: 0.6, t: i * 0.07, gain: 0.45 })),
    complete: (ac) => [[1568, 0, 0.3], [1319, 0.1, 0.3], [1760, 0.2, 0.35], [2093, 0.32, 0.4], [2637, 0.46, 0.55]].forEach(([f, t, len]) => bell(ac, { f, len, t, gain: 0.4 })),
    warn: (ac) => bell(ac, { f: 880, len: 0.18, gain: 0.4 }),
    stamp: (ac) => {
      thud(ac, 1);
      bell(ac, { f: 1319, len: 0.3, t: 0.05, gain: 0.3 });
    },
    reveal: (ac) => {
      noise(ac, { len: 0.4, from: 3000, to: 8000, gain: 0.15, filter: 'highpass' });
      [2093, 2349, 2637, 3136].forEach((f, i) => bell(ac, { f, len: 0.35, t: 0.05 + i * 0.05, gain: 0.25 }));
    },
  },
  retro: {
    tap: (ac) => tone(ac, { f0: 1200, len: 0.03, type: 'square', gain: 0.22 }),
    tick: (ac) => tone(ac, { f0: 2000, len: 0.02, type: 'square', gain: 0.12 }),
    good: (ac) => {
      tone(ac, { f0: 988, len: 0.06, type: 'square', gain: 0.3 });
      tone(ac, { f0: 1319, len: 0.1, t: 0.06, type: 'square', gain: 0.3 });
    },
    bad: (ac) => tone(ac, { f0: 300, f1: 100, len: 0.25, type: 'square', gain: 0.28 }),
    win: (ac) => [523, 659, 784, 1047, 784, 1047].forEach((f0, i) => tone(ac, { f0, len: 0.07, t: i * 0.06, type: 'square', gain: 0.3 })),
    complete: (ac) => [[784, 0, 0.07], [988, 0.07, 0.07], [1175, 0.14, 0.07], [988, 0.21, 0.07], [1568, 0.3, 0.3]].forEach(([f0, t, len]) => tone(ac, { f0, len, t, type: 'square', gain: 0.3 })),
    warn: (ac) => [0, 0.08].forEach((t) => tone(ac, { f0: 440, len: 0.05, t, type: 'square', gain: 0.22 })),
    stamp: (ac) => {
      tone(ac, { f0: 120, f1: 60, len: 0.12, type: 'square', gain: 0.45 });
      noise(ac, { len: 0.05, from: 800, gain: 0.4 });
    },
    reveal: (ac) => tone(ac, { f0: 200, f1: 1600, len: 0.3, type: 'square', gain: 0.22 }),
  },
  marimba: {
    tap: (ac) => pluck(ac, { f: 784, len: 0.12, gain: 0.4 }),
    tick: (ac) => pluck(ac, { f: 1568, len: 0.05, gain: 0.15 }),
    good: (ac) => {
      pluck(ac, { f: 659 });
      pluck(ac, { f: 988, t: 0.08 });
    },
    bad: (ac) => {
      pluck(ac, { f: 196, len: 0.3 });
      pluck(ac, { f: 185, len: 0.35, t: 0.12 });
    },
    win: (ac) => [523, 659, 784, 1047, 1319].forEach((f, i) => pluck(ac, { f, len: 0.3, t: i * 0.08 })),
    complete: (ac) => [[784, 0, 0.2], [659, 0.1, 0.2], [880, 0.2, 0.2], [1047, 0.32, 0.25], [1568, 0.46, 0.45]].forEach(([f, t, len]) => pluck(ac, { f, len, t })),
    warn: (ac) => [0, 0.1].forEach((t) => pluck(ac, { f: 587, len: 0.12, t, gain: 0.5 })),
    stamp: (ac) => {
      tone(ac, { f0: 110, f1: 55, len: 0.2, gain: 1.1 });
      pluck(ac, { f: 220, gain: 0.5 });
    },
    reveal: (ac) => [392, 440, 523, 587, 659, 784].forEach((f, i) => pluck(ac, { f, len: 0.15, t: i * 0.035, gain: 0.35 })),
  },
  spooky: {
    tap: (ac) => tone(ac, { f0: 500, f1: 420, len: 0.05, type: 'triangle', gain: 0.4 }),
    tick: (ac) => tone(ac, { f0: 1100, len: 0.03, gain: 0.15 }),
    good: (ac) => tone(ac, { f0: 440, f1: 523, len: 0.3, gain: 0.6, vibrato: [7, 10] }),
    bad: (ac) => tone(ac, { f0: 180, f1: 110, len: 0.4, type: 'sawtooth', gain: 0.28, vibrato: [5, 8] }),
    win: (ac) => [440, 523, 659, 880].forEach((f0, i) => tone(ac, { f0, len: 0.4, t: i * 0.12, type: 'triangle', gain: 0.6, vibrato: [6, 12] })),
    complete: (ac) => [[392, 0, 0.25], [466, 0.14, 0.25], [587, 0.28, 0.25], [784, 0.42, 0.45]].forEach(([f0, t, len]) => tone(ac, { f0, len, t, type: 'triangle', gain: 0.6, vibrato: [6, 10] })),
    warn: (ac) => tone(ac, { f0: 300, len: 0.15, type: 'square', gain: 0.18, vibrato: [9, 15] }),
    stamp: (ac) => {
      tone(ac, { f0: 90, f1: 40, len: 0.3, gain: 1.2 });
      noise(ac, { len: 0.1, from: 300, gain: 0.4, filter: 'lowpass' });
    },
    reveal: (ac) => {
      tone(ac, { f0: 200, f1: 800, len: 0.5, gain: 0.5, vibrato: [6, 20] });
      noise(ac, { len: 0.5, from: 200, to: 800, gain: 0.3 });
    },
  },
  jingle: {
    tap: (ac) => jingle(ac, { len: 0.05, gain: 0.3 }),
    tick: (ac) => noise(ac, { len: 0.02, from: 8000, gain: 0.2, filter: 'highpass' }),
    good: (ac) => {
      bell(ac, { f: 1568, len: 0.3 });
      bell(ac, { f: 2093, len: 0.4, t: 0.08 });
      jingle(ac, { t: 0.04, gain: 0.3 });
    },
    bad: (ac) => tone(ac, { f0: 392, f1: 349, len: 0.3, gain: 0.4 }),
    win: (ac) => {
      [0, 0.12, 0.24].forEach((t) => jingle(ac, { t, gain: 0.45 }));
      [784, 988, 1175, 1568].forEach((f, i) => bell(ac, { f, len: 0.5, t: i * 0.1, gain: 0.45 }));
    },
    complete: (ac) => {
      [0, 0.1, 0.2, 0.3].forEach((t) => jingle(ac, { t, gain: 0.35 }));
      [[1319, 0.1], [1568, 0.2], [1319, 0.3], [2093, 0.42]].forEach(([f, t]) => bell(ac, { f, len: 0.4, t, gain: 0.45 }));
    },
    warn: (ac) => bell(ac, { f: 1175, len: 0.18, gain: 0.35 }),
    stamp: (ac) => {
      thud(ac, 1);
      jingle(ac, { t: 0.03, gain: 0.4 });
    },
    reveal: (ac) => {
      [0, 0.06, 0.12, 0.18, 0.24].forEach((t) => noise(ac, { len: 0.05, from: 6000, t, gain: 0.3, filter: 'highpass' }));
      bell(ac, { f: 2093, len: 0.4, t: 0.3, gain: 0.4 });
    },
  },
  bubbly: {
    tap: (ac) => bloop(ac, { f: 600, gain: 0.45 }),
    tick: (ac) => bloop(ac, { f: 1200, len: 0.03, gain: 0.15 }),
    good: (ac) => {
      bloop(ac, { f: 500 });
      bloop(ac, { f: 800, t: 0.08 });
    },
    bad: (ac) => tone(ac, { f0: 400, f1: 150, len: 0.3, gain: 0.5 }),
    win: (ac) => [400, 500, 630, 800, 1000, 1260].forEach((f, i) => bloop(ac, { f, t: i * 0.06, gain: 0.5 })),
    complete: (ac) => [[500, 0], [700, 0.08], [600, 0.16], [900, 0.26], [1200, 0.4]].forEach(([f, t]) => bloop(ac, { f, t, len: 0.12, gain: 0.5 })),
    warn: (ac) => [0, 0.1].forEach((t) => bloop(ac, { f: 700, t, gain: 0.45 })),
    stamp: (ac) => {
      tone(ac, { f0: 160, f1: 60, len: 0.2, gain: 1.1 });
      bloop(ac, { f: 300, t: 0.02, gain: 0.5 });
    },
    reveal: (ac) => [300, 420, 360, 520, 460, 640, 580, 760].forEach((f, i) => bloop(ac, { f, t: i * 0.04, gain: 0.3 })),
  },
  fanfare: {
    tap: (ac) => brass(ac, { f: 392, len: 0.06, gain: 0.3 }),
    tick: (ac) => noise(ac, { len: 0.02, from: 3000, gain: 0.25 }),
    good: (ac) => {
      brass(ac, { f: 523, len: 0.1 });
      brass(ac, { f: 784, len: 0.2, t: 0.1 });
    },
    bad: (ac) => {
      brass(ac, { f: 233, len: 0.18, gain: 0.45 });
      brass(ac, { f: 220, len: 0.32, t: 0.15, gain: 0.45 });
    },
    win: (ac) => {
      [392, 523, 659].forEach((f, i) => brass(ac, { f, len: 0.1, t: i * 0.12 }));
      [784, 523, 659].forEach((f) => brass(ac, { f, len: 0.45, t: 0.36, gain: 0.35 }));
    },
    complete: (ac) => {
      [[523, 0, 0.1], [523, 0.12, 0.1], [659, 0.24, 0.1]].forEach(([f, t, len]) => brass(ac, { f, len, t }));
      [[784, 0.38, 0.12], [1047, 0.5, 0.4]].forEach(([f, t, len]) => brass(ac, { f, len, t, gain: 0.55 }));
    },
    warn: (ac) => [0, 0.12].forEach((t) => brass(ac, { f: 466, len: 0.1, t, gain: 0.35 })),
    stamp: (ac) => {
      tone(ac, { f0: 120, f1: 55, len: 0.2, gain: 1.1 });
      noise(ac, { len: 0.1, from: 1500, gain: 0.45 });
    },
    reveal: (ac) => {
      for (let i = 0; i < 8; i++) noise(ac, { len: 0.03, from: 2000, t: i * 0.04, gain: 0.3 });
      brass(ac, { f: 784, len: 0.3, t: 0.35 });
    },
  },
};

// Pack ids. Never reorder, only append: a Custom party stores an index into this list.
export const SOUND_PACKS = Object.freeze(['classic', 'sparkle', 'retro', 'marimba', 'spooky', 'jingle', 'bubbly', 'fanfare']);
export const SOUND_KINDS = Object.freeze(Object.keys(PACKS.classic));

// The recipe for one sound, or null (tests check every pack makes every kind).
export function soundRecipe(pack, kind) {
  return PACKS[pack]?.[kind] ?? null;
}

export function playSound(kind, pack = 'classic') {
  try {
    if (globalThis.navigator?.userActivation?.hasBeenActive === false) return;
    const ac = audio();
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume();
    const sounds = PACKS[pack] ?? PACKS.classic;
    (sounds[kind] ?? sounds.tap)(ac);
  } catch {
    // Sound is best effort.
  }
}
