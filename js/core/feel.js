// Small game-feel helpers: haptic patterns, score count-ups and pauses. App-agnostic; no storage.
import { input, label } from './dom.js';

// Vibration patterns (ms on, off, on...). Android only; iPhones get a light tick via the iOS switch trick for tap-like kinds.
// Shared timings (ms) so every game moves at the same pace (docs/game-feel.md). CSS keeps its own matching values.
export const TIMING = Object.freeze({
  flash: 450, // a right/wrong colour flash
  shake: 400, // a wrong-answer shake (.shake in app.css)
  beat: 600, // the pause before a reveal or a score lands
  count: 600, // a score counting up
  stagger: 60, // between items that drop in one after another
  slide: 220, // a card or panel moving
  charge: 350, // hold this long to reveal a secret
  peek: 5000, // a revealed secret stays this long, then hides
});

export const HAPTICS = Object.freeze({
  tap: [8],
  tick: [5],
  good: [14, 50, 14],
  bad: [40, 40, 40],
  win: [18, 40, 28, 40, 60],
  complete: [20, 40, 20, 40, 40],
  warn: [24],
  stamp: [30],
  reveal: [10, 30, 20],
});
const IOS_TICK = new Set(['tap', 'tick', 'good', 'stamp', 'reveal', 'warn']);

let iosSwitch = null;

// iOS 18+ Safari gives a haptic tick when a switch checkbox is toggled through its label (only inside a user tap).
function iosTick() {
  const doc = globalThis.document;
  if (!doc?.body) return;
  if (!iosSwitch) {
    const box = input({ type: 'checkbox', switch: '', tabindex: '-1', 'aria-hidden': 'true' });
    iosSwitch = label({ class: 'feel-ios-switch', 'aria-hidden': 'true' });
    iosSwitch.append(box);
    doc.body.append(iosSwitch);
  }
  iosSwitch.click();
}

export function haptic(kind = 'tap') {
  try {
    const nav = globalThis.navigator;
    if (nav?.userActivation?.hasBeenActive === false) return; // browsers refuse (and log) before the first tap
    if (nav?.vibrate) nav.vibrate(HAPTICS[kind] ?? HAPTICS.tap);
    else if (IOS_TICK.has(kind) && nav?.userActivation?.isActive) iosTick();
  } catch {
    // Haptics are best effort.
  }
}

export function reducedMotion() {
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function wait(ms, signal) {
  return new Promise((resolve) => {
    const id = setTimeout(resolve, reducedMotion() ? Math.min(ms, 150) : ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(id);
      resolve();
    }, { once: true });
  });
}

const easeOut = (t) => 1 - (1 - t) ** 3;

// Rolls el's text from `from` to `to`. onStep(value) runs each time the shown number changes (for ticks).
// Returns a promise that resolves when done; reduced motion jumps straight to the end.
export function countUp(el, to, { from = 0, ms = 900, format = String, onStep = null, signal = null } = {}) {
  return new Promise((resolve) => {
    const show = (n) => {
      el.textContent = format(n);
    };
    if (reducedMotion() || from === to || !globalThis.requestAnimationFrame) {
      show(to);
      resolve();
      return;
    }
    const start = performance.now();
    let shown = from;
    show(from);
    const frame = (now) => {
      if (signal?.aborted) return resolve();
      const t = Math.min(1, (now - start) / ms);
      const value = Math.round(from + (to - from) * easeOut(t));
      if (value !== shown) {
        shown = value;
        show(value);
        onStep?.(value);
      }
      if (t < 1) requestAnimationFrame(frame);
      else resolve();
    };
    requestAnimationFrame(frame);
  });
}
