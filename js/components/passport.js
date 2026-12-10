// The top of the lobby: a personal greeting and the party passport (a row of stamp slots, one per game).
import { cls, div, p, span } from '../core/dom.js';
import { reducedMotion } from '../core/feel.js';
import { celebrate, feel } from '../data/juice.js';
import { getStamps, hasStamps, setStamps } from '../data/party-store.js';
import { greeting, newStamps, passport, passportLabel, passportTitle } from './passport-logic.js';
import { todayKey } from './parties-logic.js';

const STR = {
  complete: 'Passport complete!',
};
const START_MS = 350; // after the lobby cards have popped in
const STAGGER_MS = 150;

// who: 'host' | 'guest' | 'plus'. games: [{ id, glyph, name, stamped }] in lobby order.
// Plays the stamp animation for stamps this phone has not shown yet and remembers them.
// Returns { el, stop } (stop clears pending timers).
export function lobbyTop({ partyId, who, name, date, games }) {
  const firstVisit = !hasStamps(partyId);
  const seen = getStamps(partyId);
  const book = passport(games);
  const fresh = newStamps(book.ids, seen);
  const stamped = new Set(book.ids);
  const timers = [];

  const box = div('passport-top');
  box.append(p('passport-hello', greeting({ who, name, date, today: todayKey(), firstVisit })));
  if (book.total) {
    const strip = div({ class: 'passport', role: 'group', 'aria-label': passportLabel(book.count, book.total) });
    strip.append(div({ class: 'passport-title', 'aria-hidden': 'true' }, passportTitle(book.count, book.total)));
    const slots = div({ class: 'passport-slots', 'aria-hidden': 'true' });
    const fresher = new Map(fresh.map((id, i) => [id, i]));
    for (const game of games) {
      const slot = span({ class: 'passport-slot', title: game.name }, game.glyph);
      slot.classList.toggle(cls.done, stamped.has(game.id));
      const order = fresher.get(game.id);
      if (order !== undefined && !reducedMotion()) {
        slot.classList.add(cls.entering);
        slot.style.setProperty('--stamp-delay', `${START_MS + order * STAGGER_MS}ms`);
        timers.push(setTimeout(() => feel('stamp'), START_MS + order * STAGGER_MS));
      }
      slots.append(slot);
    }
    strip.append(slots);
    if (book.complete) strip.append(div({ class: 'passport-complete', role: 'status' }, STR.complete));
    box.append(strip);
    if (book.complete && fresh.length) timers.push(setTimeout(celebrate, START_MS + fresh.length * STAGGER_MS + 200));
  }
  if (fresh.length && reducedMotion()) timers.push(setTimeout(() => feel('stamp'), START_MS));
  setStamps(partyId, book.ids);

  return {
    el: box,
    stop: () => timers.forEach(clearTimeout),
  };
}
