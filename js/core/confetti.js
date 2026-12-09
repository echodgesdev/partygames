import { div, span } from './dom.js';
import { randomInt } from './math.js';

const PIECES = 42;
const COLOURS = 4; // .confetti-0 .. .confetti-3 in app.css
const LIFETIME_MS = 2600;

// A short burst of falling confetti over the whole screen. Skipped when the user asked for reduced motion.
export function confetti() {
  try {
    if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  } catch {
    return;
  }
  const layer = div({ class: 'confetti', 'aria-hidden': 'true' });
  for (let i = 0; i < PIECES; i++) {
    const piece = span(`confetti-piece confetti-${i % COLOURS}${randomInt(3) === 0 ? ' round' : ''}`);
    piece.style.left = `${randomInt(100)}%`;
    piece.style.setProperty('--drift', `${randomInt(160) - 80}px`);
    piece.style.setProperty('--spin', `${randomInt(720) - 360}deg`);
    piece.style.animationDelay = `${randomInt(350)}ms`;
    piece.style.animationDuration = `${1600 + randomInt(900)}ms`;
    layer.append(piece);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), LIFETIME_MS + 400);
}
