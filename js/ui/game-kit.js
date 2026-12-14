// Shared game parts: the screen-reader live region, the end-of-game card, the turn clock's tension look and feel,
// the wrong-answer shake and hold-to-reveal for secrets.
import { a, button, cls, div, plainButton, span, replayClass } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { TIMING, reducedMotion } from '../core/feel.js';
import { svg } from '../core/svg.js';
import { tensionOf, tensionTick, turnTimer } from '../core/turn-timer.js';
import { celebrate, feel } from '../data/juice.js';
import { confirmDialog } from './modal.js';
import { resultCard, updateResultCard } from './result-card.js';

export { tickingCountUp } from './result-card.js';

const STR = {
  more: 'More Games',
  again: 'Play Again',
};

const SAY_DELAY_MS = 50; // clear, then speak after a beat, so the same text twice is announced twice
const HOLD_FADE_MS = 220; // a hidden secret fades out this long before it leaves the page (matches the CSS transition)
const CHARGING = 'charging';
const RING_R = 18;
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

// Where a game's end card goes: next to `anchor` (place: 'after' | 'before' | 'append' | 'prepend').
// show({ ...resultCard options, win, again }) builds the card the first time and only updates its title, sub and stats after that.
// It celebrates the first time `win` is true for this slot, but never while the game is opening (a game that opens already
// finished shows its card quietly), and scrolls a card that appears during play into view.
// Buttons, in order: More Games (a primary link to ctx.lobbyHref, when set), the game's own `actions`, Play Again, then
// Share (a plain button once anything comes before it). again: { onAgain, confirm?, label? } adds Play Again (confirm =
// confirmDialog options, asked first); it clears the card first, so the next win celebrates again.
// clear() removes the card (the game is not finished any more). A game that rebuilds its screen keeps the slot's anchor
// (a `.result-slot` div, display: contents) across renders, or calls clear() when the card leaves the screen.
export function resultSlot(anchor, ctx = {}, { place = 'after' } = {}) {
  let card = null;
  let won = false;
  let opening = true;
  queueMicrotask(() => {
    opening = false;
  });

  function clear() {
    card?.remove();
    card = null;
  }

  function againButton({ onAgain, confirm = null, label = STR.again }) {
    const btn = button(label, label);
    btn.addEventListener(evt.click, async () => {
      if (confirm && !(await confirmDialog(confirm))) return;
      clear();
      won = false;
      onAgain();
    });
    return btn;
  }

  function show({ win = false, again = null, actions = [], ...options }) {
    if (card) {
      updateResultCard(card, options);
    } else {
      const links = [...actions];
      if (ctx.lobbyHref) links.unshift(a({ class: 'btn primary', href: ctx.lobbyHref }, STR.more));
      if (again) links.push(againButton(again));
      card = resultCard({ ...options, links });
      anchor[place](card);
      if (!opening) bringIntoView(card);
    }
    if (win && !won && !opening) celebrate();
    if (win) won = true;
    return card;
  }

  return { show, clear };
}

function bringIntoView(node) {
  globalThis.requestAnimationFrame?.(() => {
    if (node.isConnected) node.scrollIntoView?.({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
  });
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

// A turn clock on screen (gets the .turn-clock look from app.css): wraps turnTimer, writes format(secs) into `node`, paints the tension and, at the warn point,
// announces `warnText` through say(). onTick(secs, ms) runs after each repaint (extra labels, mid-turn calls). Returns the turnTimer.
export function turnClock({
  node, seconds, signal, say = null, warnText = null, format = String, pauseWhenHidden = false, onTick = null, onEnd,
}) {
  node.classList.add('turn-clock');
  return turnTimer({
    seconds,
    signal,
    pauseWhenHidden,
    onTick: (secs, ms) => {
      node.textContent = format(secs);
      paintTension(node, secs);
      onTick?.(secs, ms);
    },
    onWarn: () => {
      if (warnText && say) say(warnText);
    },
    onEnd,
  });
}


// Shakes node once (a wrong answer); pair it with feel('bad'). Restarts if it is already shaking.
const shakeTimers = new WeakMap();
export function shake(node) {
  replayClass(node, cls.shake);
  clearTimeout(shakeTimers.get(node));
  shakeTimers.set(node, setTimeout(() => node.classList.remove(cls.shake), TIMING.shake));
}

// Hold-to-reveal for a secret (a mission, a role, a name): a pad whose ring fills while held for TIMING.charge, then the
// secret shows in `output` (feel('reveal'), say(text)); letting go, scrolling, blurring or leaving the page hides it.
// The optional `peek` button (and a screen reader's click on the pad) shows it for TIMING.peek.
// fill() puts the secret into `output` and returns the text to announce; `inClass` fades it in. After the fade the
// output is emptied and clear() runs. keepPad: the pad stays .revealed until then (for a secret shown inside the pad).
// `cover`: an element (e.g. with an emoji) that receives the ring and label instead of the pad. `signal` ends it.
export function holdReveal({
  name, hold, holding = hold, label = hold, peek = '', cover = null,
  output, inClass, fill, clear = null, say = null, keepPad = false, signal,
}) {
  let shown = false;
  let chargeTimer = 0;
  let fadeTimer = 0;
  let peekTimer = 0;

  const ring = svg('svg', { viewBox: '0 0 44 44', class: `hold-ring ${name}-ring`, 'aria-hidden': 'true' });
  ring.append(svg('circle', { cx: 22, cy: 22, r: RING_R, class: 'hold-ring-bg' }), svg('circle', { cx: 22, cy: 22, r: RING_R, class: 'hold-ring-fg' }));
  ring.style.setProperty('--charge', `${reducedMotion() ? 0 : TIMING.charge}ms`);
  const padLabel = span(`hold-label ${name}-pad-label`, hold);
  const pad = plainButton(cover ?? ring, `hold-pad ${name}-pad game-focus`);
  if (cover) cover.append(ring, padLabel);
  else pad.append(padLabel);
  pad.setAttribute('aria-label', label);
  const peekBtn = peek ? button(peek, peek, `${name}-peek game-focus`) : null;

  function show() {
    if (shown) return;
    shown = true;
    clearTimeout(chargeTimer);
    chargeTimer = 0;
    clearTimeout(fadeTimer);
    pad.classList.remove(CHARGING);
    const text = fill();
    void output.offsetWidth;
    output.classList.add(inClass);
    pad.classList.add(cls.revealed);
    padLabel.textContent = holding;
    feel('reveal');
    if (text) say?.(text);
  }
  function charge() {
    if (shown || chargeTimer) return;
    pad.classList.add(CHARGING);
    chargeTimer = setTimeout(() => {
      chargeTimer = 0;
      show();
    }, reducedMotion() ? 0 : TIMING.charge);
  }
  function hide() {
    clearTimeout(peekTimer);
    clearTimeout(chargeTimer);
    peekTimer = 0;
    chargeTimer = 0;
    pad.classList.remove(CHARGING);
    if (!keepPad) pad.classList.remove(cls.revealed);
    padLabel.textContent = hold;
    if (peekBtn) peekBtn.disabled = false;
    if (!shown) return;
    shown = false;
    say?.('');
    output.classList.remove(inClass);
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => {
      output.replaceChildren();
      if (keepPad) pad.classList.remove(cls.revealed);
      clear?.();
    }, reducedMotion() ? 0 : HOLD_FADE_MS);
  }
  function peekFor() {
    show();
    peekTimer = setTimeout(hide, TIMING.peek);
  }

  pad.addEventListener(evt.pointerdown, (e) => {
    if (e.button) return;
    try {
      pad.setPointerCapture(e.pointerId);
    } catch {
      // capture is best effort
    }
    charge();
  });
  for (const type of [evt.pointerup, evt.pointercancel, evt.lostpointercapture, evt.pointerleave]) pad.addEventListener(type, hide);
  pad.addEventListener(evt.contextmenu, (e) => e.preventDefault());
  pad.addEventListener(evt.keydown, (e) => {
    if (e.key === keys.space || e.key === keys.enter) {
      e.preventDefault();
      if (!e.repeat) charge();
    }
  });
  pad.addEventListener(evt.keyup, (e) => {
    if (e.key === keys.space || e.key === keys.enter) e.preventDefault();
    hide();
  });
  pad.addEventListener(evt.click, (e) => {
    if (!e.detail) peekFor();
  });
  pad.addEventListener(evt.blur, hide);
  peekBtn?.addEventListener(evt.click, () => {
    peekFor();
    peekBtn.disabled = true;
  });

  window.addEventListener(evt.scroll, hide, { signal, capture: true, passive: true });
  document.addEventListener(evt.visibilitychange, () => {
    if (document.hidden) hide();
  }, { signal });
  window.addEventListener(evt.pagehide, hide, { signal });
  signal.addEventListener(evt.abort, () => {
    clearTimeout(peekTimer);
    clearTimeout(chargeTimer);
    clearTimeout(fadeTimer);
  }, { once: true });

  return { pad, peek: peekBtn, hide };
}
