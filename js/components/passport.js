// The party passport: the passport page (cover with the party logo, a progress bar, one donut stamp per game),
// shown live in the lobby's sheet and as a keepsake on My Passport; the header button (a stamp icon in a progress
// ring) that opens the sheet; the greeting line for the splash; and the lobby's new-stamp moment on that button.
import { a, classes, cls, div, h2, labeledButton, newId, p, plainButton, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { reducedMotion } from '../core/feel.js';
import { icon, iconId } from '../core/icons.js';
import { svg } from '../core/svg.js';
import { celebrate, feel } from '../data/juice.js';
import { clearPartyProgress, getStamps, hasStamps, setStamps } from '../data/party-store.js';
import { BOOTH_ID, gameState, isPlayable, playDefOf, role } from '../data/session.js';
import { boothCaption, boothGame, gameType, isListed, plusOnePlays } from '../games/index.js';
import { routes } from '../routes.js';
import { confirmDialog, openModal } from '../ui/modal.js';
import { modalRow } from '../ui/rows.js';
import { toast } from '../ui/toast.js';
import { partyLogo } from '../ui/party-logo.js';
import { greeting, isStamped, newStamps, passport, passportCount, passportLabel, percent, stampProgress } from './passport-logic.js';
import { formatPartyDate, todayKey } from '../core/time.js';

const STR = {
  title: 'Party Passport',
  complete: 'Passport complete!',
  badgeStamped: 'stamped',
  badgeOpen: 'not stamped yet',
  reset: 'Reset Passport',
  resetTitle: 'Reset Your Passport?',
  resetMessage: 'This clears every stamp and all your game progress for this party on this phone, Photo Booth photos included. It cannot be undone.',
  resetGo: 'Reset Everything',
  resetDone: 'Passport reset',
};
const START_MS = 350; // after the lobby cards have popped in
const RING_MS = 600;
const BUBBLE_MS = 1100;
const VIEW = 44;
const RADIUS = 19;
const STROKE = 4;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function gameHref(session, game) {
  if (!isPlayable(game)) return routes.party(session.id);
  return game.id === BOOTH_ID ? routes.photos(session.id) : routes.game(session.id, game.id);
}

// The passport's games in lobby order, then the built-in Photo Booth:
// [{ id, name, glyph, stamped, progress /* 0..1 */, playable, href }] (a plus-one sees only the open ones).
export function passportGames(session) {
  const listed = session.party.games.filter(isListed);
  const games = [...(session.role === role.plus ? listed.filter(plusOnePlays) : listed), boothGame(session.party)];
  return games.map((game) => {
    const type = gameType(game.type);
    const state = gameState(session, game);
    const def = playDefOf(game);
    const stamped = isStamped(type, def, state);
    return {
      id: game.id,
      name: game.name,
      glyph: type.icon,
      stamped,
      progress: stampProgress(type, def, state, stamped),
      playable: isPlayable(game),
      href: gameHref(session, game),
    };
  });
}

function setRing(box, fraction) {
  const bar = box.querySelector('.passport-ring-bar');
  bar.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - Math.min(Math.max(fraction, 0), 1)));
}

function ring(fraction) {
  const node = svg('svg', { class: 'passport-ring', viewBox: `0 0 ${VIEW} ${VIEW}`, 'aria-hidden': 'true' });
  const common = { cx: VIEW / 2, cy: VIEW / 2, r: RADIUS, fill: 'none', 'stroke-width': STROKE };
  node.append(svg('circle', { ...common, class: 'passport-ring-track' }));
  node.append(
    svg('circle', {
      ...common,
      class: 'passport-ring-bar',
      'stroke-linecap': 'round',
      'stroke-dasharray': CIRCUMFERENCE.toFixed(2),
    }),
  );
  setRing(node, fraction);
  return node;
}

function stampIcon() {
  const node = icon(iconId.stamp);
  node.classList.add('passport-icon');
  return node;
}

// One stamp: a donut gauge filled to the game's progress with its emoji inside and its name under it.
// live: a link to the game; else (keepsake) a plain picture with a label.
function stampNode(game, index, live) {
  const label = `${game.name}, ${game.stamped ? STR.badgeStamped : STR.badgeOpen}`;
  const node = live
    ? a({ class: 'passport-stamp', href: game.href, 'aria-label': label })
    : div({ class: 'passport-stamp', role: 'img', 'aria-label': label });
  node.classList.toggle(cls.done, game.stamped);
  node.style.setProperty('--i', String(index));
  node.style.setProperty('--pct', String(Math.round(game.progress * 100)));
  const donut = span({ class: 'passport-stamp-ring', 'aria-hidden': 'true' });
  donut.append(span('passport-stamp-glyph', game.glyph));
  if (game.stamped) donut.append(span('passport-stamp-mark', '✓'));
  node.append(donut, span({ class: 'passport-stamp-name', 'aria-hidden': 'true' }, game.name));
  return node;
}

// The lobby sheet's title row: "Party Passport", a slim progress bar and '3/10'. A keepsake has none, so it fits one screen.
function passportHead(book) {
  const head = div('passport-head');
  head.append(h2({ class: 'passport-title', id: newId('passport') }, STR.title));
  const bar = div({
    class: 'passport-bar',
    role: 'progressbar',
    'aria-label': passportLabel(book.count, book.total),
    'aria-valuemin': 0,
    'aria-valuemax': book.total,
    'aria-valuenow': book.count,
    'aria-valuetext': passportCount(book.count, book.total),
  });
  const fill = span('passport-bar-fill');
  fill.style.width = `${percent(book.count, book.total)}%`;
  bar.append(fill);
  head.append(bar, span({ class: 'passport-count', 'aria-hidden': 'true' }, `${book.count}/${book.total}`));
  return head;
}

// The cover: the party logo, its tagline (the booth caption) and date, as on the Photo Booth keepsake card.
function passportCover(party) {
  const cover = div('passport-cover');
  cover.append(partyLogo(party, { size: 'md' }));
  const caption = boothCaption(party);
  if (caption) cover.append(p('passport-tagline', caption));
  const when = formatPartyDate(party.date);
  if (when) cover.append(p('passport-date', when));
  return cover;
}

// The passport page for a session. live (the lobby sheet): a title row with the progress bar, and each stamp links to
// its game. Not live (a keepsake on My Passport): no title row, nothing is a link or focusable.
export function passportPage(session, { live = false } = {}) {
  const games = passportGames(session);
  const book = passport(games);
  const page = div(classes('passport-page', live ? 'live' : 'keepsake'));
  page.classList.toggle(cls.done, book.complete);
  const stamps = div('passport-stamps');
  stamps.append(...games.map((game, i) => stampNode(game, i, live)));
  if (live) page.append(passportHead(book));
  page.append(passportCover(session.party), stamps);
  if (book.complete) {
    const done = div('passport-complete', STR.complete);
    if (live) done.setAttribute('role', 'status');
    page.append(done);
  }
  return page;
}

// The lobby sheet: the live passport page (its title row sits in the sheet's header) and Reset Passport.
export function openPassport(session) {
  const page = passportPage(session, { live: true });
  const head = page.querySelector('.passport-head');
  const resetBtn = labeledButton(null, STR.reset, 'danger passport-reset');
  const modal = openModal(null, modalRow(null, page), modalRow(null, resetBtn));
  modal.querySelector('.modal-head').prepend(head);
  modal.setAttribute('aria-labelledby', head.querySelector('.passport-title').id);
  resetBtn.addEventListener(evt.click, async () => {
    modal.close();
    const yes = await confirmDialog({ title: STR.resetTitle, message: STR.resetMessage, confirmLabel: STR.resetGo, danger: true });
    if (!yes) return;
    clearPartyProgress(session.id);
    toast(STR.resetDone);
    window.dispatchEvent(new Event(evt.hashchange)); // redraw this screen from the cleared state
  });
  modal.classList.add('passport-modal');
  const watch = new AbortController();
  window.addEventListener(evt.hashchange, () => modal.close(), { signal: watch.signal });
  modal.addEventListener(evt.close, () => watch.abort());
  return modal;
}

// The header button, or null when the party has no games for this phone. Always drawn from the current state.
export function passportButton(session) {
  const book = passport(passportGames(session));
  if (!book.total) return null;
  const btn = plainButton('', 'btn icon passport-btn');
  btn.setAttribute('aria-label', passportLabel(book.count, book.total));
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.append(ring(book.count / book.total), stampIcon());
  btn.addEventListener(evt.click, () => openPassport(session));
  return btn;
}

// The splash line for someone who just got into the party (call before the lobby shows: a first visit says "Welcome").
export function enterLine(session) {
  return greeting({
    who: session.role,
    name: session.guest?.name ?? '',
    date: session.party.date,
    today: todayKey(),
    firstVisit: !hasStamps(session.id),
  });
}

// games: [{ id, stamped }] in lobby order (passportGames). Returns { play(btn), stop }: play(btn) animates the header's
// passport button for stamps this phone has not shown yet (the ring fills from the old value, the icon thuds, a "+N"
// floats up); stop clears pending timers. The stamps are saved as seen right away.
export function lobbyTop({ partyId, games }) {
  const book = passport(games);
  const fresh = newStamps(book.ids, getStamps(partyId));
  const timers = [];
  setStamps(partyId, book.ids);

  function play(btn) {
    if (!fresh.length) return;
    let pause = START_MS;
    if (btn && !reducedMotion()) {
      setRing(btn, (book.count - fresh.length) / book.total);
      timers.push(
        setTimeout(() => {
          btn.classList.add(cls.entering);
          setRing(btn, book.count / book.total);
          btn.append(span({ class: 'passport-bubble', 'aria-hidden': 'true' }, `+${fresh.length}`));
          feel('stamp');
        }, START_MS),
      );
      timers.push(setTimeout(() => btn.classList.remove(cls.entering), START_MS + RING_MS + 100));
      timers.push(setTimeout(() => btn.querySelector('.passport-bubble')?.remove(), START_MS + BUBBLE_MS));
      pause = START_MS + RING_MS;
    } else timers.push(setTimeout(() => feel('stamp'), START_MS));
    if (book.complete) timers.push(setTimeout(celebrate, pause + 100));
  }

  return {
    play,
    stop: () => timers.forEach(clearTimeout),
  };
}
