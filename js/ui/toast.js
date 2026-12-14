import { div, plainButton, span } from '../core/dom.js';
import { evt } from '../core/events.js';

const SHOW_MS = 4000;
const ANNOUNCE_MS = 100; // screen readers skip a live region that arrives already filled, so the spoken copy lands a moment later
let current = null;

// action: { label, run } adds a button. ms: how long it stays (longer for a message the guest must act on).
export function toast(text, action, { ms = SHOW_MS } = {}) {
  current?.();
  const node = div({ class: 'toast', role: 'status', 'aria-live': 'polite' });
  const spoken = span('sr-only');
  node.append(span({ 'aria-hidden': 'true' }, text), spoken);
  const timer = setTimeout(dismiss, ms);
  const announce = setTimeout(() => {
    spoken.textContent = text;
  }, ANNOUNCE_MS);

  function dismiss() {
    clearTimeout(timer);
    clearTimeout(announce);
    node.remove();
    if (current === dismiss) current = null;
  }

  if (action) {
    const b = plainButton(action.label, 'toast-action');
    b.addEventListener(evt.click, () => {
      dismiss();
      action.run();
    });
    node.append(b);
  }

  // An open modal dialog hides and silences the rest of the page, so the toast goes inside the top one.
  const dialogs = document.querySelectorAll('dialog[open]');
  (dialogs[dialogs.length - 1] ?? document.body).append(node);
  current = dismiss;
  return dismiss;
}
