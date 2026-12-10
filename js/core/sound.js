// Tiny synthesised UI sounds (no audio files). Call playSound(kind) only after a user tap has happened.
const VOLUME = 0.18;
let ctx = null;

function audio() {
  if (ctx) return ctx;
  const Ctor = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor();
  return ctx;
}

// One note: frequency glide from f0 to f1 over len seconds, starting at offset t.
function tone(ac, { f0, f1 = f0, len = 0.12, t = 0, type = 'sine', gain = 1 }) {
  const start = ac.currentTime + t;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), start + len);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(VOLUME * gain, start + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + len);
  osc.connect(amp).connect(ac.destination);
  osc.start(start);
  osc.stop(start + len + 0.02);
}

function noise(ac, { len = 0.25, from = 400, to = 2400, gain = 0.6 }) {
  const frames = Math.floor(ac.sampleRate * len);
  const buffer = ac.createBuffer(1, frames, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(from, ac.currentTime);
  filter.frequency.exponentialRampToValueAtTime(to, ac.currentTime + len);
  const amp = ac.createGain();
  amp.gain.setValueAtTime(VOLUME * gain, ac.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + len);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start();
}

const SOUNDS = {
  tap: (ac) => tone(ac, { f0: 900, f1: 700, len: 0.04, type: 'triangle', gain: 0.5 }),
  tick: (ac) => tone(ac, { f0: 1500, len: 0.025, type: 'square', gain: 0.18 }),
  good: (ac) => {
    tone(ac, { f0: 660, len: 0.12, type: 'triangle' });
    tone(ac, { f0: 990, len: 0.18, t: 0.09, type: 'triangle' });
  },
  bad: (ac) => tone(ac, { f0: 220, f1: 150, len: 0.22, type: 'sawtooth', gain: 0.35 }),
  win: (ac) => [523, 659, 784, 1047].forEach((f0, i) => tone(ac, { f0, len: 0.22, t: i * 0.09, type: 'triangle' })),
  warn: (ac) => tone(ac, { f0: 520, len: 0.08, type: 'square', gain: 0.25 }),
  stamp: (ac) => {
    tone(ac, { f0: 140, f1: 60, len: 0.18, type: 'sine', gain: 1.2 });
    noise(ac, { len: 0.08, from: 300, to: 200, gain: 0.5 });
  },
  reveal: (ac) => noise(ac, { len: 0.35, from: 300, to: 3000, gain: 0.5 }),
};

export const SOUND_KINDS = Object.freeze(Object.keys(SOUNDS));

export function playSound(kind) {
  try {
    if (globalThis.navigator?.userActivation?.hasBeenActive === false) return;
    const ac = audio();
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume();
    (SOUNDS[kind] ?? SOUNDS.tap)(ac);
  } catch {
    // Sound is best effort.
  }
}
