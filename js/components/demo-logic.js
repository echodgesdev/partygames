// DOM-free Quick Play data: a built-in sample party a visitor plays as a guest, and the wizard draft that makes it their own.
import { hashSeed, mulberry32, randomInt, seededShuffle } from '../core/math.js';
import { encodeParty, openParty } from '../data/codec.js';
import { PACKS, packCount } from '../data/packs.js';
import { DEMO_ID, getPartyCode, putParty } from '../data/party-store.js';
import { readPref, writePref } from '../data/prefs.js';
import { partyGlyph } from '../data/theme.js';
import { todayKey } from './parties-logic.js';
import { draftFromParty } from './wizard-logic.js';

export { DEMO_ID };

export const DEMO_KEY = 'YAY';
export const DEMO_PIN = '2468';
export const DEMO_LOCK = 'DEMO';
export const DEMO_THEME = 1; // Confetti

const STR = {
  name: 'Quick Play',
  caption: 'Game on!',
  you: 'You',
  guests: ['Maya', 'Leo', 'Priya'],
  wordle: (pack) => `${pack} Wordle`,
  crossword: (pack) => `${pack} Crossword`,
  wordsearch: (pack) => `${pack} Word Search`,
  charades: (pack) => `${pack} Charades`,
  trivia: 'Party Trivia',
  wyr: 'Would You Rather',
  bingo: 'People Bingo',
};

const GUEST_KEYS = ['M4Y', 'L3B', 'P7Q'];

// A demo seed: 4 characters with no look-alikes (no 0/O, 1/I/L), so it can be read out or typed.
export const SEED_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const SEED_LENGTH = 4;
const SEED_RE = /^[A-Z0-9]{1,8}$/;
const SEED_PREF = 'demoSeed';

// The word-pack games and how many words each draws from its pack.
const PACK_GAMES = [
  ['wordle', 'w', 3],
  ['crossword', 'x', 8],
  ['wordsearch', 's', 10],
  ['charades', 'c', 30],
];

export function newDemoSeed(pick = randomInt) {
  return Array.from({ length: SEED_LENGTH }, () => SEED_CHARS[pick(SEED_CHARS.length)]).join('');
}

// A seed from a link or the store, uppercased; null when it is not one.
export function cleanSeed(text) {
  const seed = String(text ?? '').trim().toUpperCase();
  return SEED_RE.test(seed) ? seed : null;
}

// The seed of the demo on this phone (null before the first demo).
export function demoSeed() {
  return cleanSeed(readPref(SEED_PREF, null));
}

// The pack games for a seed: each draws from a pack picked by the seed (different packs where there are enough), and
// its id carries the seed, so the words drawn (seeded by the game id) change with it.
export function demoPackGames(seed) {
  const rand = mulberry32(hashSeed(`demo:${seed}`));
  const order = seededShuffle(PACKS, rand);
  const used = new Set();
  return PACK_GAMES.map(([type, letter, count]) => {
    const fits = order.filter((pack) => packCount(pack.id, type) >= count);
    const pack = fits.find((p) => !used.has(p.id)) ?? fits[0];
    used.add(pack.id);
    return { id: `${letter}${seed.toLowerCase()}`, type, name: STR[type](pack.name), lock: null, def: { w: [], k: [pack.id, count, pack.size] } };
  });
}

const TRIVIA = {
  q: [
    ['How many candles go on the cake for a 10th birthday?', ['8', '10', '12', '100'], 1, 10],
    ['In musical chairs, what happens when the music stops?', ['Everyone sits down', 'Everyone sings', 'Everyone swaps shoes'], 0, 10],
    ['What does everyone shout at a surprise party?', ['Hello!', 'Surprise!', 'Goodbye!', 'Oops!'], 1, 10],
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

// The demo party (full host view). today: the local 'YYYY-MM-DD' it takes place on (so the greeting says it is party day);
// seed: picks the word packs and their words (the same seed gives the same demo on every phone).
export function demoParty(today = todayKey(), seed = 'DEMO') {
  const [wordle, crossword, wordsearch, charades] = demoPackGames(seed);
  return {
    id: DEMO_ID,
    name: STR.name,
    theme: DEMO_THEME,
    date: today,
    caption: STR.caption,
    games: [
      wordle,
      { id: 'g2', type: 'trivia', name: STR.trivia, lock: DEMO_LOCK, def: TRIVIA },
      crossword,
      wordsearch,
      charades,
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

// Puts the demo's code for a seed on this phone under DEMO_ID (encoding it again only when the stored one is missing,
// out of date, from another day or another seed), remembers the seed and resolves the code. Progress is kept by game id
// and def, so a new code keeps it; a new seed gives the pack games new ids, so they start fresh.
export async function storeDemo(today = todayKey(), seed = demoSeed() ?? newDemoSeed()) {
  writePref(SEED_PREF, seed);
  const wanted = demoParty(today, seed);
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

// The wizard draft for Make It Your Own: Quick Play's games, theme and tagline as a new party with its own id, no name,
// date or made-up guests yet, opened on the first step.
export function ownDraft(id, today = todayKey(), seed = demoSeed() ?? 'DEMO') {
  const draft = draftFromParty({ ...demoParty(today, seed), id, name: '', date: '', guests: [] }, '', 'name');
  return { ...draft, editing: false };
}
