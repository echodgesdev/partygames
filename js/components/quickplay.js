// Quick Play: open the built-in sample party as its guest, its share sheet (the seeded link, New Words, Make It Your
// Own) and the access-code tip beside the locked Trivia card.
import { labeledButton, p, strong } from '../core/dom.js';
import { evt } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { newPartyId } from '../data/codec.js';
import { feel } from '../data/juice.js';
import { getDraft, setDraft } from '../data/party-store.js';
import { enterAsGuest, leave, loadSession } from '../data/session.js';
import { routes } from '../routes.js';
import { confirmReplaceDraft, joinNames } from './wizard-logic.js';
import { DEMO_ID, DEMO_KEY, DEMO_LOCK, quickPlaySeed, newQuickPlaySeed, ownDraft, storeQuickPlay } from './quickplay-logic.js';

export { DEMO_ID };

// Games that suggest the other guests' names (Who?), so made-up guests show in them.
const NAME_GAMES = ['bingo', 'mixer'];

const STR = {
  codeIs: 'The code is ',
  shareTitle: 'Share Quick Play',
  shareNote: (seed) => `Code ${seed}. Anyone who opens this link gets this same party: the same games and the same words.`,
  shareMessage: (url) => `Play some party games with me: ${url}`,
  guestWarning: (names, count) => `${names} ${count > 1 ? 'use' : 'uses'} made-up guest names here. Make it your own and add your real guests before you share the link.`,
  guestWarningAll: 'The guests here are made up. Make it your own and add your real guests before you share the link.',
  fresh: 'New Words',
  own: 'Make It Your Own',
  replaceMessage: 'You have another party draft that is not finished. Making Quick Play your own will discard it.',
};

export function isQuickPlay(session) {
  return session?.id === DEMO_ID;
}

// Puts Quick Play for a seed on this phone (out of every list; a new seed when none is given) and enters it as its
// guest "You". Resolves the session, or null.
export async function openQuickPlay(seed = newQuickPlaySeed()) {
  await storeQuickPlay(undefined, seed);
  const session = await loadSession(DEMO_ID);
  if (!session) return null;
  leave(session);
  return (await enterAsGuest(session, DEMO_KEY)) ? session : null;
}

// Starts a new party in the wizard from Quick Play's games, after asking before it replaces another unfinished draft.
async function makeOwn() {
  feel('tap');
  if (!(await confirmReplaceDraft(getDraft(), { message: STR.replaceMessage }))) return;
  setDraft(ownDraft(newPartyId()));
  location.hash = routes.newParty;
}

// Quick Play's share sheet parts: its own seeded link (not the party code), New Words (a fresh seed), the made-up
// guests warning and Make It Your Own.
export function quickPlayShare(session) {
  const seed = quickPlaySeed() ?? newQuickPlaySeed();
  const url = `${location.origin}${location.pathname}${routes.quickPlaySeed(seed)}`;
  const fresh = labeledButton(iconId.shuffle, STR.fresh);
  fresh.addEventListener(evt.click, () => {
    feel('tap');
    location.assign(routes.quickPlay);
  });
  const own = labeledButton(iconId.wandMagicSparkles, STR.own, 'primary quickplay-own');
  own.addEventListener(evt.click, makeOwn);
  const named = (session?.party.games ?? []).filter((g) => NAME_GAMES.includes(g.type)).map((g) => g.name);
  const warning = p('text-warn quickplay-warning', named.length ? STR.guestWarning(joinNames(named), named.length) : STR.guestWarningAll);
  return { url, title: STR.shareTitle, note: STR.shareNote(seed), message: STR.shareMessage(url), fresh, own, warning };
}

// The line in a locked Quick Play game's unlock pop-up that says the code out loud.
export function quickPlayCodeLine() {
  const line = p('quickplay-code', STR.codeIs);
  line.append(strong(null, DEMO_LOCK));
  return line;
}
