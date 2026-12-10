// Shared game parts: the screen-reader live region, the end-of-game card, the turn clock's tension look and feel,
// the wrong-answer shake and hold-to-reveal for secrets.
import { button, cls, div, plainButton, span } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { TIMING, reducedMotion } from '../core/feel.js';
import { svg } from '../core/svg.js';
import { tensionOf, tensionTick } from '../core/turn-timer.js';
import { celebrate, feel } from '../data/juice.js';
import { resultCard } from './result-card.js';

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

// Shakes node once (a wrong answer); pair it with feel('bad'). Restarts if it is already shaking.
const shakeTimers = new WeakMap();
export function shake(node) {
  node.classList.remove(cls.shake);
  void node.offsetWidth;
  node.classList.add(cls.shake);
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
