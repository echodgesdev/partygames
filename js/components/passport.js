// The party passport: a header button (a stamp icon in a progress ring) that opens the badge sheet, and the lobby's
// greeting line, which plays the new-stamp moment on that button.
import { a, cls, div, labeledButton, p, plainButton, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { reducedMotion } from '../core/feel.js';
import { svg } from '../core/svg.js';
import { celebrate, feel } from '../data/juice.js';
import { clearPartyProgress, getStamps, hasStamps, setStamps } from '../data/party-store.js';
import { BOOTH_ID, gameState, isPlayable, role } from '../data/session.js';
import { boothGame, gameType, isListed, plusOnePlays } from '../games/index.js';
import { routes } from '../routes.js';
import { confirmDialog, openModal } from '../ui/modal.js';
import { modalRow } from '../ui/rows.js';
import { toast } from '../ui/toast.js';
import { greeting, isStamped, newStamps, passport, passportLabel } from './passport-logic.js';
import { todayKey } from './parties-logic.js';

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
// A hand-drawn 24×24 rubber stamp: knob, neck, flared head and base.
const STAMP = 'M12 2.5a3.2 3.2 0 0 0-1.4 6.1V12H7a3 3 0 0 0-3 3v1.5h16V15a3 3 0 0 0-3-3h-3.6V8.6A3.2 3.2 0 0 0 12 2.5zM4 18.5h16v2.5H4z';

function gameHref(session, game) {
  if (!isPlayable(game)) return routes.party(session.id);
  return game.id === BOOTH_ID ? routes.photos(session.id) : routes.game(session.id, game.id);
}

// The passport's games in lobby order, then the built-in Photo Booth: [{ id, name, glyph, stamped, playable, href }]
// (a plus-one sees only the open ones).
export function passportGames(session) {
  const listed = session.party.games.filter(isListed);
  const games = [...(session.role === role.plus ? listed.filter(plusOnePlays) : listed), boothGame(session.party)];
  return games.map((game) => {
    const type = gameType(game.type);
    return {
      id: game.id,
      name: game.name,
      glyph: type.icon,
      stamped: isStamped(type, game.def, gameState(session, game)),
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
  const node = svg('svg', { class: 'passport-icon', viewBox: '0 0 24 24', 'aria-hidden': 'true' });
  node.append(svg('path', { d: STAMP }));
  return node;
}

function badge(game) {
  const label = `${game.name}, ${game.stamped ? STR.badgeStamped : STR.badgeOpen}`;
  const node = a({ class: 'passport-badge', href: game.href, 'aria-label': label });
  node.classList.toggle(cls.done, game.stamped);
  node.append(span({ class: 'passport-badge-glyph', 'aria-hidden': 'true' }, game.glyph));
  node.append(span({ class: 'passport-badge-name', 'aria-hidden': 'true' }, game.name));
  if (game.stamped) node.append(span({ class: 'passport-badge-mark', 'aria-hidden': 'true' }, '✓'));
  return node;
}

// The sheet: a big ring with 'stamped/total' inside and one badge per game (tap one to go to that game).
export function openPassport(session) {
  const games = passportGames(session);
  const book = passport(games);
  const big = div({ class: 'passport-big', role: 'img', 'aria-label': passportLabel(book.count, book.total) });
  big.append(ring(book.count / (book.total || 1)));
  big.append(span({ class: 'passport-pct', 'aria-hidden': 'true' }, `${book.count}/${book.total}`));
  const sum = div('passport-sum');
  sum.append(big);
  const grid = div('passport-grid');
  grid.append(...games.map(badge));
  const rows = [modalRow(null, sum), modalRow(null, grid)];
  if (book.complete) rows.push(modalRow(null, div({ class: 'passport-complete', role: 'status' }, STR.complete)));
  const resetBtn = labeledButton(null, STR.reset, 'danger passport-reset');
  rows.push(modalRow(null, resetBtn));
  const modal = openModal(STR.title, ...rows);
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

// who: 'host' | 'guest' | 'plus'. games: [{ id, stamped }] in lobby order (passportGames).
// Returns { el, play(btn), stop }: el is the greeting line. play(btn) animates the header's passport button for
// stamps this phone has not shown yet (the ring fills from the old value, the icon thuds, a "+N" floats up);
// stop clears pending timers. The stamps are saved as seen right away.
export function lobbyTop({ partyId, who, name, date, games }) {
  const firstVisit = !hasStamps(partyId);
  const book = passport(games);
  const fresh = newStamps(book.ids, getStamps(partyId));
  const timers = [];

  const box = div('passport-top');
  box.append(p('passport-hello', greeting({ who, name, date, today: todayKey(), firstVisit })));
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
    el: box,
    play,
    stop: () => timers.forEach(clearTimeout),
  };
}
