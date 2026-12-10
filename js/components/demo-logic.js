// DOM-free Try A Demo Party data: a built-in sample party a visitor can play as a guest (or peek at as the host).
import { encodeParty, openParty } from '../data/codec.js';
import { DEMO_ID, getPartyCode, putParty } from '../data/party-store.js';
import { partyGlyph } from '../data/theme.js';
import { todayKey } from './parties-logic.js';

export { DEMO_ID };

export const DEMO_KEY = 'YAY';
export const DEMO_PIN = '2468';
export const DEMO_LOCK = 'DEMO';
export const DEMO_THEME = 1; // Confetti

const STR = {
  name: 'Demo Party',
  caption: 'Having a blast at the demo!',
  you: 'You',
  guests: ['Maya', 'Leo', 'Priya'],
  wordle: 'Word Of The Day',
  trivia: 'Party Trivia',
  wyr: 'Would You Rather',
  bingo: 'People Bingo',
};

const GUEST_KEYS = ['M4Y', 'L3B', 'P7Q'];

const WORDLE = { w: ['PARTY'] };

const TRIVIA = {
  q: [
    ['How many candles are on a cake for a 10th birthday?', ['8', '10', '12', '100'], 1, 10],
    ['Which of these is a popular party game?', ['Musical Chairs', 'Musical Tables', 'Musical Doors'], 0, 10],
    ['What do you shout when a surprise party guest walks in?', ['Hello!', 'Surprise!', 'Goodbye!', 'Oops!'], 1, 10],
  ],
  r: 1,
};

const WYR = {
  q: [
    ['Have a pizza party', 'Have a taco party'],
    ['Dance all night', 'Sing karaoke all night'],
    ['Throw a beach party', 'Throw a pajama party'],
    ['Win every board game', 'Win every video game'],
  ],
};

const BINGO = {
  i: [
    'Has a pet',
    'Can whistle a tune',
    'Was born in summer',
    'Has been on a plane this year',
    'Loves spicy food',
    'Plays an instrument',
    'Has a birthday this month',
    'Can do a cartwheel',
    'Has met someone famous',
  ],
  n: 3,
};

// The demo party (full host view). today: the local 'YYYY-MM-DD' it takes place on (so the greeting says it is party day).
export function demoParty(today = todayKey()) {
  return {
    id: DEMO_ID,
    name: STR.name,
    theme: DEMO_THEME,
    date: today,
    caption: STR.caption,
    games: [
      { id: 'g1', type: 'wordle', name: STR.wordle, lock: null, def: WORDLE },
      { id: 'g2', type: 'trivia', name: STR.trivia, lock: DEMO_LOCK, def: TRIVIA },
      { id: 'g3', type: 'wyr', name: STR.wyr, lock: null, def: WYR },
      { id: 'g4', type: 'bingo', name: STR.bingo, lock: null, def: BINGO },
    ].map((game) => ({ ...game, def: structuredClone(game.def) })),
    guests: [
      { name: STR.you, key: DEMO_KEY, secrets: {} },
      ...STR.guests.map((name, i) => ({ name, key: GUEST_KEYS[i], secrets: {} })),
    ],
  };
}

function shape(party) {
  return JSON.stringify({
    name: party?.name ?? '',
    theme: party?.theme ?? null,
    date: party?.date ?? '',
    caption: party?.caption ?? '',
    games: (party?.games ?? []).map((game) => [game.id, game.type, game.name, game.lock ?? null, game.def ?? null]),
    guests: (party?.guests ?? []).map((guest) => [guest.name, guest.key]),
  });
}

// True when a stored demo (its host view) still matches the built-in one, so it need not be encoded again.
export function sameDemo(stored, wanted) {
  return shape(stored) === shape(wanted);
}

// Puts the demo's code on this phone under DEMO_ID (encoding it again only when the stored one is missing, out of date
// or from another day) and resolves the code. Progress is kept by game id and def, so a new code keeps it.
export async function storeDemo(today = todayKey()) {
  const wanted = demoParty(today);
  const stored = getPartyCode(DEMO_ID);
  if (stored) {
    try {
      const host = await (await openParty(stored)).asHost(DEMO_PIN);
      if (host && sameDemo(host, wanted)) return stored;
    } catch {
      // a damaged code is replaced below
    }
  }
  const code = await encodeParty(wanted, DEMO_PIN);
  putParty(DEMO_ID, code, wanted.name, wanted.date, partyGlyph(wanted));
  return getPartyCode(DEMO_ID);
}
