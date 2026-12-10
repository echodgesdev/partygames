// Shared game parts: the screen-reader live region, the end-of-game card, and the turn clock's tension look and feel.
import { div } from '../core/dom.js';
import { tensionOf, tensionTick } from '../core/turn-timer.js';
import { celebrate, feel } from '../data/juice.js';
import { resultCard } from './result-card.js';

const SAY_DELAY_MS = 50; // clear, then speak after a beat, so the same text twice is announced twice
const TENSION = Object.freeze({ warn: 'warn', danger: 'danger', tense: 'tense' });

// A polite, visually hidden status region. Append `el` once to the game's root; `say(text)` announces text ('' clears).
export function liveRegion() {
  const el = div({ class: 'sr-only', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
  let timer = 0;
  function say(text) {
    clearTimeout(timer);
    el.textContent = '';
    if (!text) return;
    timer = setTimeout(() => {
      el.textContent = text;
    }, SAY_DELAY_MS);
  }
  return { el, say };
}

// The end-of-game card (same options as resultCard). win: true celebrates; pass it only at the moment the win happens, never on a re-render.
export function endGame({ win = false, ...card }) {
  const el = resultCard(card);
  if (win) celebrate();
  return el;
}

// Shows a turn clock's tension for `secs` left: .warn (last 10 s), .danger (last 3 s), .tense (either), and a warn/tick feel.
// Call it from turnTimer's onTick.
export function paintTension(node, secs) {
  const tension = tensionOf(secs);
  node.classList.toggle(TENSION.warn, tension === TENSION.warn);
  node.classList.toggle(TENSION.danger, tension === TENSION.danger);
  node.classList.toggle(TENSION.tense, tension !== '');
  const kind = tensionTick(secs);
  if (kind) feel(kind);
}
