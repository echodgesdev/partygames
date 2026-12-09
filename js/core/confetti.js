import { div, span } from './dom.js';
import { randomInt } from './math.js';

const COLOURS = 4; // .juice-c0 .. .juice-c3 in app.css
const MOTIONS = ['fall', 'sway', 'rise', 'burst', 'pop', 'cannon'];

function between([low, high]) {
  return low + randomInt(high - low + 1);
}

// A short full-screen celebration. Skipped when the user asked for reduced motion.
// options: {
//   motion: 'fall' (drop from the top) | 'sway' (drift down, swaying) | 'rise' (float up from the bottom)
//         | 'burst' (fly out from the middle) | 'pop' (hop up from the bottom, pixel steps) | 'cannon' (shoot from both bottom corners),
//   glyphs: [text or null], one picked per piece; null draws a coloured paper shape. Default: shapes only.
//   count, size: [min, max] px, duration: [min, max] ms,
//   look: '' | 'tint' (glyphs coloured from the theme) | 'snow' (glyphs in the text colour) | 'bubble' (hollow rings),
// }
export function confetti(options = {}) {
  try {
    if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  } catch {
    return;
  }
  const motion = MOTIONS.includes(options.motion) ? options.motion : 'fall';
  const glyphs = options.glyphs?.length ? options.glyphs : [null];
  const count = options.count ?? 42;
  const size = options.size ?? [9, 14];
  const duration = options.duration ?? [1600, 2500];
  const look = options.look ?? '';
  const layer = div({ class: `confetti juice-${motion}`, 'aria-hidden': 'true' });
  let longest = 0;
  for (let i = 0; i < count; i++) {
    const glyph = glyphs[randomInt(glyphs.length)];
    const shape = glyph === null || glyph === undefined;
    const piece = span(`confetti-piece juice-c${i % COLOURS}${shape ? (randomInt(3) === 0 ? ' round' : '') : ' glyph'}${look ? ` juice-${look}` : ''}`);
    if (!shape) piece.textContent = glyph;
    const ms = between(duration);
    const delay = randomInt(motion === 'cannon' ? 500 : 350);
    longest = Math.max(longest, ms + delay);
    const side = motion === 'cannon' ? (i % 2 ? 1 : -1) : 0;
    piece.style.left = motion === 'cannon' ? (side < 0 ? '0%' : '100%') : motion === 'burst' || motion === 'pop' ? `${40 + randomInt(21)}%` : `${randomInt(100)}%`;
    piece.style.setProperty('--size', `${between(size)}px`);
    piece.style.setProperty('--drift', `${randomInt(160) - 80}px`);
    piece.style.setProperty('--spin', `${randomInt(720) - 360}deg`);
    piece.style.setProperty('--dx', motion === 'cannon' ? `${-side * (80 + randomInt(220))}px` : `${randomInt(360) - 180}px`);
    piece.style.setProperty('--dy', `${randomInt(360) - 180}px`);
    piece.style.setProperty('--hop', `${45 + randomInt(35)}vh`);
    piece.style.animationDelay = `${delay}ms`;
    piece.style.animationDuration = `${ms}ms`;
    layer.append(piece);
  }
  document.querySelectorAll('.confetti').forEach((old) => old.remove());
  document.body.append(layer);
  setTimeout(() => layer.remove(), longest + 300);
}
