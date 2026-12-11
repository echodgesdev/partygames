// Try A Demo Party: open the built-in sample party as its guest, the dock every demo screen shows at the bottom
// (a Guest View / Host View switch and Start Your Own) and the access-code tip beside the locked Trivia card.
import { a, button, div, labeledButton, setPressed } from '../core/dom.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { feel } from '../data/juice.js';
import { enterAsGuest, enterAsHost, loadSession } from '../data/session.js';
import { routes } from '../routes.js';
import { segToggle } from '../ui/controls.js';
import { infoTip } from '../ui/parts.js';
import { DEMO_ID, DEMO_KEY, DEMO_LOCK, DEMO_PIN, demoSeed, newDemoSeed, storeDemo } from './demo-logic.js';

export { DEMO_ID };

const STR = {
  label: 'Demo Party',
  start: 'Start Your Own',
  guestView: 'Guest View',
  hostView: 'Host View',
  viewLabel: 'See the demo as',
  lockHint: (code) => `The access code is ${code}. At a real party the host shares it when it's time to play.`,
  lockHintLabel: 'Access code',
  shareTitle: 'Share This Demo',
  shareNote: (seed) => `Demo code ${seed}. Anyone who opens this link plays the same demo, with the same words.`,
  shareMessage: (url) => `Try this party games demo: ${url}`,
  fresh: 'New Words',
};

export function isDemo(session) {
  return session?.id === DEMO_ID;
}

// Puts the demo for a seed on this phone (out of every list; a new seed when none is given) and enters it as its
// guest "You". Resolves the session, or null.
export async function openDemo(seed = newDemoSeed()) {
  await storeDemo(undefined, seed);
  const session = await loadSession(DEMO_ID);
  if (!session) return null;
  return (await enterAsGuest(session, DEMO_KEY)) ? session : null;
}

// The demo's share sheet parts: its own seeded link (not the party code), and New Words, which starts a fresh seed.
export function demoShare() {
  const seed = demoSeed() ?? newDemoSeed();
  const url = `${location.origin}${location.pathname}${routes.demoSeed(seed)}`;
  const fresh = labeledButton(iconId.shuffle, STR.fresh);
  fresh.addEventListener(evt.click, () => {
    feel('tap');
    location.assign(routes.demo);
  });
  return { url, title: STR.shareTitle, note: STR.shareNote(seed), message: STR.shareMessage(url), fresh };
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

// The one-row dock fixed to the bottom of every demo screen.
export function demoBanner(session) {
  const dock = div({ class: 'demo-dock', role: 'group', 'aria-label': STR.label });
  const start = a({ class: 'btn demo-start', href: routes.newParty });
  start.append(icon(iconId.wandMagicSparkles), STR.start);
  dock.append(viewToggle(session), start);
  return dock;
}

// A locked demo game's card with an info tip beside its lock giving the access code (a tip cannot sit inside the card's button).
export function demoLockedCard(cardNode) {
  const wrap = div('demo-locked');
  wrap.append(cardNode, infoTip(STR.lockHint(DEMO_LOCK), STR.lockHintLabel));
  return wrap;
}
