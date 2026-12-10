// Try A Demo Party: open the built-in sample party as its guest, and the dock every demo screen shows at the bottom
// (an info tip with the trivia access code, a Guest View / Host View switch, Reset Demo and Start Your Own).
import { a, button, div, iconButton, setPressed } from '../core/dom.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { feel } from '../data/juice.js';
import { clearPartyProgress } from '../data/party-store.js';
import { enterAsGuest, enterAsHost, loadSession } from '../data/session.js';
import { routes } from '../routes.js';
import { segToggle } from '../ui/controls.js';
import { confirmDialog } from '../ui/modal.js';
import { infoTip } from '../ui/parts.js';
import { toast } from '../ui/toast.js';
import { DEMO_ID, DEMO_KEY, DEMO_LOCK, DEMO_PIN, storeDemo } from './demo-logic.js';

export { DEMO_ID };

const STR = {
  label: 'Demo Party',
  start: 'Start Your Own',
  guestView: 'Guest View',
  hostView: 'Host View',
  viewLabel: 'See the demo as',
  hint: (code) => `A sample party to try. Trivia's access code is ${code}. Host View shows what a host sees: answer keys, the guest list and TV Mode.`,
  hintLabel: 'About the demo',
  reset: 'Reset Demo',
  resetTitle: 'Reset The Demo?',
  resetMessage: 'Every game in the demo starts over.',
  resetGo: 'Reset',
  resetDone: 'Demo reset',
};

export function isDemo(session) {
  return session?.id === DEMO_ID;
}

// Puts the demo on this phone (out of every list) and enters it as its guest "You". Resolves the session, or null.
export async function openDemo() {
  await storeDemo();
  const session = await loadSession(DEMO_ID);
  if (!session) return null;
  return (await enterAsGuest(session, DEMO_KEY)) ? session : null;
}

// Redraw the current screen from the session (the router mounts the same route again).
function redraw() {
  window.dispatchEvent(new Event(evt.hashchange));
}

function viewToggle(session) {
  const guestBtn = button(STR.guestView);
  const hostBtn = button(STR.hostView);
  setPressed(guestBtn, !session.isHost);
  setPressed(hostBtn, session.isHost);
  const onView = async (host) => {
    if (host === session.isHost) return;
    feel('tap');
    const ok = host ? await enterAsHost(session, DEMO_PIN) : await enterAsGuest(session, DEMO_KEY);
    if (ok) redraw();
  };
  guestBtn.addEventListener(evt.click, () => onView(false));
  hostBtn.addEventListener(evt.click, () => onView(true));
  const toggle = segToggle(guestBtn, hostBtn);
  toggle.setAttribute('role', 'group');
  toggle.setAttribute('aria-label', STR.viewLabel);
  return toggle;
}

async function resetDemo() {
  const yes = await confirmDialog({ title: STR.resetTitle, message: STR.resetMessage, confirmLabel: STR.resetGo, danger: true });
  if (!yes) return;
  clearPartyProgress(DEMO_ID);
  toast(STR.resetDone);
  if (location.hash === routes.party(DEMO_ID)) redraw();
  else location.hash = routes.party(DEMO_ID);
}

// The one-row dock fixed to the bottom of every demo screen.
export function demoBanner(session) {
  const dock = div({ class: 'demo-dock', role: 'group', 'aria-label': STR.label });
  const resetBtn = iconButton(iconId.rotateLeft, STR.reset, 'demo-reset');
  resetBtn.addEventListener(evt.click, resetDemo);
  const start = a({ class: 'btn demo-start', href: routes.newParty });
  start.append(icon(iconId.wandMagicSparkles), STR.start);
  dock.append(infoTip(STR.hint(DEMO_LOCK), STR.hintLabel), viewToggle(session), resetBtn, start);
  return dock;
}
