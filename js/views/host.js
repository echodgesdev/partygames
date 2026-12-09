import { card, screenHeader } from '../components/parts.js';
import { confirmDialog } from '../components/modal.js';
import { classes, div } from '../core/dom.js';
import { getDraft, getHostPin, setDraft } from '../data/party-store.js';
import { routes } from '../routes.js';
import { mountHostScreen } from './host-common.js';

const STR = {
  edit: 'Edit party games',
  guests: 'Guest list',
  guestCount: (n) => (n === 1 ? '1 guest' : `${n} guests`),
  keys: 'Answer keys & access codes',
  keysSub: 'Codes to start locked games, and the answers',
  qr: 'Party QR code',
  qrSub: 'Show, print or share the door sign',
  play: 'Play / view the games',
  playSub: 'Go to the party lobby',
  replaceTitle: 'Replace unfinished draft?',
  replaceMessage: 'You have another party draft that is not finished. Starting this edit will discard it.',
  replaceConfirm: 'Replace draft',
};

const STEP_GAMES = 'games';

function isEditOf(draft, id) {
  return Boolean(draft?.editing && draft.party?.id === id);
}

async function startEdit(session) {
  const draft = getDraft();
  if (draft && !isEditOf(draft, session.id)) {
    const ok = await confirmDialog({
      title: STR.replaceTitle,
      message: STR.replaceMessage,
      confirmLabel: STR.replaceConfirm,
      danger: true,
    });
    if (!ok) return;
  }
  setDraft({
    party: structuredClone(session.party),
    pin: getHostPin(session.id) ?? '',
    editing: true,
    step: STEP_GAMES,
  });
  location.hash = routes.editParty;
}

export function mount(root, params) {
  const { id } = params;
  return mountHostScreen(root, id, (session) => {
    const menu = div(classes('stack', 'page'));
    menu.append(
      card({ glyph: '✏️', title: STR.edit, onClick: () => startEdit(session) }),
      card({ glyph: '🎟️', title: STR.guests, sub: STR.guestCount(session.party.guests.length), href: routes.hostGuests(id) }),
      card({ glyph: '🔑', title: STR.keys, sub: STR.keysSub, href: routes.hostKeys(id) }),
      card({ glyph: '📱', title: STR.qr, sub: STR.qrSub, href: routes.hostQr(id) }),
      card({ glyph: '🎮', title: STR.play, sub: STR.playSub, href: routes.party(id) }),
    );
    return [screenHeader(session.party.name, routes.party(id)), menu];
  });
}
