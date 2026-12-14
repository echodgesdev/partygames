// The party toolbar for every party screen: the passport and Photo Booth buttons, the party QR for everyone; for the host
// a labelled bar at the bottom (Guest List, TV Mode, Host Tools), or just ⋯ at the top on game screens.
import { a, cls, div, iconButton, iconLink, labeledButton, p, span } from '../core/dom.js';
import { icon, iconId } from '../core/icons.js';
import { evt } from '../core/events.js';
import { partyUrl } from '../data/codec.js';
import { getDraft, getHostPin, setDraft } from '../data/party-store.js';
import { gameState, leave } from '../data/session.js';
import { boothGame } from '../games/index.js';
import { photosOf, reelDone, reelFull } from '../games/photobooth-logic.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';
import { quickPlayShare, isQuickPlay } from './quickplay.js';
import { confirmReplaceDraft } from './wizard-logic.js';
import { partyMessage, versionMark } from './invite-logic.js';
import { todayKey } from '../core/time.js';
import { confirmDialog, openModal } from '../ui/modal.js';
import { card, headerBar } from '../ui/parts.js';
import { partyLogo } from '../ui/party-logo.js';
import { passportButton, passportGames } from './passport.js';
import { passport } from './passport-logic.js';
import { openPrintDialog } from './print-pack.js';
import { qrShare } from '../ui/qr.js';
import { soundButton } from '../ui/sound-button.js';
import { modalRow } from '../ui/rows.js';
import { clone } from '../core/clone.js';
import { plural } from '../core/math.js';

const STR = {
  qr: 'Show party QR code',
  booth: 'Photo Booth',
  guests: 'Guest List',
  hostOnly: 'Host only',
  menu: 'Host Tools',
  shareTitle: 'Share This Party',
  shareNote: 'Let someone at the party scan this, or send them the link. They need their own key from the host, or they can join as a plus-one.',
  shareNoteOpen: 'Let someone at the party scan this, or send them the link. Anyone with the link can play.',
  shareSend: 'Share Link',
  inviteCopied: 'Invite copied',
  edit: 'Edit Party',
  editTodayMessage: 'Guests already here must scan the new code.',
  editTodayConfirm: 'Edit Anyway',
  editSub: 'Add, change or remove games',
  guestCount: (n) => `${n} ${plural(n, 'guest')}`,
  openParty: 'Open party: no keys',
  keys: 'Answer Keys & Access Codes',
  keysSub: 'Codes to start locked games, and the answers',
  qrPage: 'QR Code & Print',
  qrSub: 'Show, print or share the QR poster',
  tv: 'TV Mode',
  tvSub: 'Show the QR and games on a big screen',
  print: 'Print Host Pack',
  printSub: 'QR poster, guest keys, guest list, answer keys',
  play: 'Play / View The Games',
  playSub: 'Go to the party lobby',
  leave: 'Leave Host Mode',
  leaveSub: 'You need the host PIN to come back',
  leaveTitle: 'Leave Host Mode?',
  leaveMessage: 'You will need the host PIN to come back.',
  leaveConfirm: 'Leave',
  replaceMessage: 'You have another party draft that is not finished. Starting this edit will discard it.',
};

const STEP_GAMES = 'games';
const GLINTS = 2;
const QR_GLINTS = 4;

// A dialog opened from a screen closes when the screen changes (back button, a link inside it).
function closeOnNavigate(modal) {
  const watch = new AbortController();
  window.addEventListener(evt.hashchange, () => modal.close(), { signal: watch.signal });
  modal.addEventListener(evt.close, () => watch.abort());
  return modal;
}

// The party QR and link, with "Copy link" copying a friendly invite message.
export function openPartyShare(session) {
  const demo = isQuickPlay(session) ? quickPlayShare(session) : null;
  const url = demo?.url ?? partyUrl(session.code);
  const message = demo?.message ?? partyMessage(session.party, url);
  const { box: qr, actions } = qrShare({
    url,
    message,
    title: session.party.name,
    boxClass: demo ? 'guest-share-qr quickplay-qr' : 'guest-share-qr',
    shareLabel: STR.shareSend,
    copyLabel: strings.copyLink,
    copied: STR.inviteCopied,
  });
  if (demo) actions.append(demo.fresh);
  const note = demo?.note ?? (session.party.open ? STR.shareNoteOpen : STR.shareNote);
  const rows = [modalRow(null, qr), modalRow(null, p('muted guest-share-note', note))];
  // Quick Play: the made-up guests warning sits right above the link buttons, and Make It Your Own comes last.
  if (demo) rows.push(modalRow(null, demo.warning));
  rows.push(modalRow(null, actions));
  if (demo) rows.push(modalRow(null, demo.own));
  return closeOnNavigate(openModal(demo?.title ?? STR.shareTitle, ...rows));
}

function isEditOf(draft, id) {
  return Boolean(draft?.editing && draft.party?.id === id);
}

// The party's version mark as glyphs that screen readers read as their names (see versionMark).
export function versionGlyphs(code) {
  const { glyphs, names } = versionMark(code);
  return span({ role: 'img', 'aria-label': names }, glyphs);
}

// Opens the wizard on this party (host only), after asking before it replaces another unfinished draft.
export async function startEdit(session) {
  const draft = getDraft();
  if (!(await confirmReplaceDraft(isEditOf(draft, session.id) ? null : draft, { message: STR.replaceMessage }))) return;
  // Once the party day has come, guests may already hold the old code: warn once before the edit starts.
  const date = session.party.date;
  if (date && date <= todayKey() && !(await confirmDialog({ title: STR.edit, message: STR.editTodayMessage, confirmLabel: STR.editTodayConfirm }))) return;
  setDraft({
    party: clone(session.party),
    pin: getHostPin(session.id) ?? '',
    editing: true,
    step: STEP_GAMES,
  });
  location.hash = routes.editParty;
}

async function leaveHost(session, onLeft) {
  const ok = await confirmDialog({ title: STR.leaveTitle, message: STR.leaveMessage, confirmLabel: STR.leaveConfirm });
  if (!ok) return;
  leave(session);
  if (onLeft) onLeft();
  else location.hash = routes.party(session.id);
}

// Every host tool as card options ({ glyph, title, sub, href | onClick }): the Host tools screen and the ⋯ menu.
// Quick Play cannot be edited or left (Make It Your Own copies it into a new party instead).
export function hostToolList(session, { onLeft } = {}) {
  const { id, party } = session;
  const demo = isQuickPlay(session);
  return [
    demo ? null : { glyph: '✏️', title: STR.edit, sub: STR.editSub, onClick: () => startEdit(session) },
    { glyph: '🎟️', title: STR.guests, sub: party.open ? STR.openParty : STR.guestCount(party.guests.length), href: routes.hostGuests(id) },
    { glyph: '🔑', title: STR.keys, sub: STR.keysSub, href: routes.hostKeys(id) },
    { glyph: '📱', title: STR.qrPage, sub: STR.qrSub, href: routes.hostQr(id) },
    { glyph: '📺', title: STR.tv, sub: STR.tvSub, href: routes.tv(id) },
    { glyph: '🖨️', title: STR.print, sub: STR.printSub, onClick: () => openPrintDialog(session) },
    { glyph: '🎮', title: STR.play, sub: STR.playSub, href: routes.party(id) },
    demo ? null : { glyph: '🚪', title: STR.leave, sub: STR.leaveSub, onClick: () => leaveHost(session, onLeft) },
  ].filter(Boolean);
}

export function openHostMenu(session, options = {}) {
  const list = div('stack tight host-menu');
  const modal = openModal(STR.menu, list);
  modal.classList.add('host-menu-modal');
  for (const tool of hostToolList(session, options)) {
    const node = card({
      ...tool,
      onClick: () => {
        modal.close();
        tool.onClick?.();
      },
    });
    list.append(node);
  }
  return closeOnNavigate(modal);
}

function addGlints(btn, count = GLINTS) {
  btn.classList.add(cls.sparkle);
  for (let i = 0; i < count; i++) btn.append(span({ class: 'hdr-glint', 'aria-hidden': 'true' }, '✦'));
}

// The built-in Photo Booth: a camera that sparkles until this phone has filled the whole reel once, and a film strip
// while a finished strip is waiting in the booth.
function boothButton(session, sparkle, full) {
  const btn = iconLink(full ? iconId.film : iconId.camera, STR.booth, routes.photos(session.id), 'hdr-booth');
  if (sparkle) addGlints(btn);
  return btn;
}

function toolButtons(session, { compact, booth, onLeft }) {
  const qr = iconButton(iconId.qrcode, STR.qr, 'hdr-qr');
  qr.addEventListener(evt.click, () => openPartyShare(session));
  // Every party screen with a role gets the passport and camera (the booth screen leaves out its own camera).
  const inParty = Boolean(session.role);
  // One thing sparkles at a time: in Quick Play the QR (its share sheet has Make It Your Own); otherwise the camera
  // until the reel was filled once, then the passport until it is complete.
  const demo = isQuickPlay(session);
  if (demo) addGlints(qr, QR_GLINTS);
  const boothState = gameState(session, boothGame(session.party));
  const boothSparkles = !demo && !reelDone(boothState);
  const stamps = inParty ? passportButton(session) : null;
  if (stamps && !demo && !boothSparkles && !passport(passportGames(session)).complete) addGlints(stamps);
  // The lobby and host screens have the speaker right after the QR code (game screens put it at the far end instead).
  const shared = [stamps, inParty && !booth ? boothButton(session, boothSparkles, reelFull(photosOf(boothState))) : null, qr, inParty && !compact ? soundButton() : null].filter(Boolean);
  if (!session.isHost) return { shared, host: [] };
  // Game screens keep only ⋯ in a small colourful pill at the top, so the bottom of a game (keyboards, boards) stays clear.
  // Everywhere else the host actions are the labelled bottom bar (hostDock).
  if (!compact) return { shared, host: [] };
  const more = iconButton(iconId.wrench, STR.menu);
  more.setAttribute('aria-haspopup', 'dialog');
  more.addEventListener(evt.click, () => openHostMenu(session, { onLeft }));
  return { shared, host: [more] };
}

// The host's bar at the bottom of the lobby and host screens: Guest List (guest-list parties), TV Mode and Host Tools, labelled.
function hostDock(session, onLeft) {
  const dock = div({ class: 'host-dock', role: 'group', 'aria-label': STR.hostOnly });
  const item = (node, glyph, label) => {
    node.append(icon(glyph), span('host-dock-label', label));
    return node;
  };
  if (!session.party.open) {
    const guests = item(a({ class: 'btn host-dock-btn', href: routes.hostGuests(session.id) }), iconId.users, STR.guests);
    if ((globalThis.location?.hash ?? '') === routes.hostGuests(session.id)) guests.setAttribute('aria-current', 'page');
    dock.append(guests);
  }
  dock.append(item(a({ class: 'btn host-dock-btn', href: routes.tv(session.id) }), iconId.tv, STR.tv));
  const more = item(labeledButton(null, '', 'host-dock-btn'), iconId.wrench, STR.menu);
  more.setAttribute('aria-haspopup', 'dialog');
  more.addEventListener(evt.click, () => openHostMenu(session, { onLeft }));
  dock.append(more);
  return dock;
}

function partyBar(session, { title, back, actions, end, lobby, compact, shared, tools }) {
  if (compact) return headerBar({ title, back, actions, shared, tools, end, compact });
  if (lobby) {
    return headerBar({ title: session.party.name, heading: partyLogo(session.party, { size: 'md', animate: true }), back, actions, shared, tools, end });
  }
  return headerBar({ title, logo: partyLogo(session.party, { size: 'sm' }), back, actions, shared, tools, end });
}

// The header for a party screen. lobby: the party logo is the title. compact: one row (game screens, QR only).
// booth: the Photo Booth screen itself (no camera button). end: buttons after the party tools (sound toggle). onLeft: called after "Leave host mode" instead of going to the lobby (the lobby itself re-renders).
// The header also carries the host's bar fixed to the bottom of the screen (.bottom-docks; not on game screens).
export function partyHeader(session, { title, back = null, actions = [], end = [], lobby = false, compact = false, booth = false, onLeft = null }) {
  const { shared, host } = toolButtons(session, { compact, booth, onLeft });
  const wrap = partyBar(session, { title, back, actions, end, lobby, compact, shared, tools: host });
  if (session.isHost && !compact) {
    const stack = div('bottom-docks');
    stack.append(hostDock(session, onLeft));
    wrap.append(stack);
  }
  return wrap;
}
