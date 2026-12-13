// Quick Play: open the built-in sample party as its guest, its share sheet (the seeded link, New Words, Make It Your
// Own) and the access-code tip beside the locked Trivia card.
import { div, labeledButton, p } from '../core/dom.js';
import { evt } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { newPartyId } from '../data/codec.js';
import { feel } from '../data/juice.js';
import { getDraft, setDraft } from '../data/party-store.js';
import { enterAsGuest, leave, loadSession } from '../data/session.js';
import { routes } from '../routes.js';
import { confirmDialog } from '../ui/modal.js';
import { infoTip } from '../ui/parts.js';
import { joinNames } from './wizard-logic.js';
import { DEMO_ID, DEMO_KEY, DEMO_LOCK, demoSeed, newDemoSeed, ownDraft, storeDemo } from './demo-logic.js';

export { DEMO_ID };

// Games that suggest the other guests' names (Who?), so made-up guests show in them.
const NAME_GAMES = ['bingo', 'mixer'];

const STR = {
  lockHint: (code) => `The access code is ${code}. At a real party, the host gives it out when it's time to play.`,
  lockHintLabel: 'Access code',
  shareTitle: 'Share Quick Play',
  shareNote: (seed) => `Code ${seed}. Anyone who opens this link gets this same party: the same games and the same words.`,
  shareMessage: (url) => `Play some party games with me: ${url}`,
  guestWarning: (names, count) => `${names} ${count > 1 ? 'use' : 'uses'} made-up guest names here. Make it your own and add your real guests before you share the link.`,
  guestWarningAll: 'The guests here are made up. Make it your own and add your real guests before you share the link.',
  fresh: 'New Words',
  own: 'Make It Your Own',
  replaceTitle: 'Replace Unfinished Draft?',
  replaceMessage: 'You have another party draft that is not finished. Making Quick Play your own will discard it.',
  replaceConfirm: 'Replace Draft',
};

export function isDemo(session) {
  return session?.id === DEMO_ID;
}

// Puts Quick Play for a seed on this phone (out of every list; a new seed when none is given) and enters it as its
// guest "You". Resolves the session, or null.
export async function openDemo(seed = newDemoSeed()) {
  await storeDemo(undefined, seed);
  const session = await loadSession(DEMO_ID);
  if (!session) return null;
  leave(session);
  return (await enterAsGuest(session, DEMO_KEY)) ? session : null;
}

// Starts a new party in the wizard from Quick Play's games, after asking before it replaces another unfinished draft.
async function makeOwn() {
  feel('tap');
  if (getDraft()) {
    const ok = await confirmDialog({ title: STR.replaceTitle, message: STR.replaceMessage, confirmLabel: STR.replaceConfirm, danger: true });
    if (!ok) return;
  }
  setDraft(ownDraft(newPartyId()));
  location.hash = routes.newParty;
}

// Quick Play's share sheet parts: its own seeded link (not the party code), New Words (a fresh seed), the made-up
// guests warning and Make It Your Own.
export function demoShare(session) {
  const seed = demoSeed() ?? newDemoSeed();
  const url = `${location.origin}${location.pathname}${routes.demoSeed(seed)}`;
  const fresh = labeledButton(iconId.shuffle, STR.fresh);
  fresh.addEventListener(evt.click, () => {
    feel('tap');
    location.assign(routes.demo);
  });
  const own = labeledButton(iconId.wandMagicSparkles, STR.own, 'primary demo-own');
  own.addEventListener(evt.click, makeOwn);
  const named = (session?.party.games ?? []).filter((g) => NAME_GAMES.includes(g.type)).map((g) => g.name);
  const warning = p('text-warn demo-warning', named.length ? STR.guestWarning(joinNames(named), named.length) : STR.guestWarningAll);
  return { url, title: STR.shareTitle, note: STR.shareNote(seed), message: STR.shareMessage(url), fresh, own, warning };
}

// A locked Quick Play game's card with an info tip beside its lock giving the access code (a tip cannot sit inside the card's button).
export function demoLockedCard(cardNode) {
  const wrap = div('demo-locked');
  wrap.append(cardNode, infoTip(STR.lockHint(DEMO_LOCK), STR.lockHintLabel));
  return wrap;
}
