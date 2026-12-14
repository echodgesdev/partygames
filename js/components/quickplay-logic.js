// DOM-free Quick Play: a seed picks one of the RECIPES (quickplay-recipes.js) and builds a party from it (theme, tagline,
// games and their words), the same on every phone; a visitor plays it as a guest. Also the wizard draft that makes it theirs.
import { hashSeed, mulberry32, randomInt, seededShuffle } from '../core/math.js';
import { encodeParty, openParty } from '../data/codec.js';
import { PACKS, packCount } from '../data/packs.js';
import { DEMO_ID, getPartyCode, putParty } from '../data/party-store.js';
import { readPref, writePref } from '../data/prefs.js';
import { CUSTOM_THEME, THEMES, partyGlyph } from '../data/theme.js';
import { todayKey } from '../core/time.js';
import { RECIPES } from './quickplay-recipes.js';
import { draftFromParty } from './wizard-logic.js';
import { clone } from '../core/clone.js';

export { DEMO_ID, RECIPES };

export const DEMO_KEY = 'YAY';
export const DEMO_PIN = '2468';
export const DEMO_LOCK = 'DEMO';

const STR = {
  you: 'You',
  guests: ['Maya', 'Leo', 'Priya'],
};

const GUEST_KEYS = ['M4Y', 'L3B', 'P7Q'];
const POINTS = 10;
const SEARCH_GRID = 10; // word search's default grid size
// Most words a Quick Play word search gets per grid size (more and the words crowd into one direction).
const SEARCH_WORDS = { 8: 6, 10: 8, 12: 10, 15: 12 };
// A seasonal recipe in its months is this many times as likely as an everyday one for a new seed (never out of season).
const SEASON_WEIGHT = 4;

// A seed: 4 characters with no look-alikes (no 0/O, 1/I/L), so it can be read out or typed.
export const SEED_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const SEED_LENGTH = 4;
const SEED_RE = /^[A-Z0-9]{1,8}$/;
const SEED_PREF = 'demoSeed';

const ANY_THEMES = THEMES.map((t, i) => i).filter((i) => i !== CUSTOM_THEME);

// Pool items -> the def for a game type.
const FROM_POOL = {
  trivia: (items) => ({ q: items.map(([text, choices, correct]) => [text, [...choices], correct, POINTS]), r: 1 }),
  wyr: (items) => ({ q: items.map((pair) => [...pair]) }),
  bingo: (items) => ({ i: [...items] }),
  mixer: (items) => ({ q: [...items] }),
  scatter: (items) => ({ c: [...items] }),
  hunt: (items) => ({ i: [...items] }),
  wheel: (items) => ({ o: [...items] }),
  checklist: (items) => ({ i: items.map((line) => [...line]) }),
  crossword: (items) => ({ w: items.map(([answer, clue]) => [answer, clue]) }),
  wordle: (items) => ({ w: [...items] }),
  wordsearch: (items) => ({ w: [...items] }),
  charades: (items) => ({ w: [...items] }),
  headbands: (items) => ({ w: [...items] }),
};

function randFor(seed, what) {
  return mulberry32(hashSeed(`quick:${seed}:${what}`));
}

function pickFrom(list, rand) {
  return list[Math.floor(rand() * list.length)];
}

function rawSeed(pick) {
  return Array.from({ length: SEED_LENGTH }, () => SEED_CHARS[pick(SEED_CHARS.length)]).join('');
}

// The recipe a seed builds.
export function recipeFor(seed) {
  return pickFrom(RECIPES, randFor(seed, 'recipe'));
}

// How likely a new seed keeps this recipe in a month (1-12): SEASON_WEIGHT in season, 0 out of it, 1 for everyday ones.
function weightIn(recipe, month) {
  if (!recipe.months) return 1;
  return recipe.months.includes(month) ? SEASON_WEIGHT : 0;
}

// A fresh seed; today's month favors seasonal recipes (a shared seed still builds the same party any day).
export function newQuickPlaySeed(pick = randomInt, today = todayKey()) {
  const month = Number(String(today).slice(5, 7));
  for (let tries = 0; tries < 60; tries++) {
    const seed = rawSeed(pick);
    if (pick(SEASON_WEIGHT) < weightIn(recipeFor(seed), month)) return seed;
  }
  // Rarely reached; still never out of season.
  for (let tries = 0; tries < 1000; tries++) {
    const seed = rawSeed(pick);
    if (weightIn(recipeFor(seed), month) > 0) return seed;
  }
  return rawSeed(pick);
}

// A seed from a link or the store, uppercased; null when it is not one.
export function cleanSeed(text) {
  const seed = String(text ?? '').trim().toUpperCase();
  return SEED_RE.test(seed) ? seed : null;
}

// The seed of Quick Play on this phone (null before the first one).
export function quickPlaySeed() {
  return cleanSeed(readPref(SEED_PREF, null));
}

// The pack a '*' game draws from: picked by the seed among packs with enough words, a different one per game where it can.
function pickPack(spec, rand, used) {
  if (spec.pack !== '*') return PACKS.find((p) => p.slug === spec.pack) ?? null;
  const fits = seededShuffle(PACKS, rand).filter((pack) => packCount(pack.id, spec.type) >= (spec.count ?? 1));
  const pack = fits.find((p) => !used.has(p.id)) ?? fits[0] ?? null;
  if (pack) used.add(pack.id);
  return pack;
}

// A word search gets at most its grid size's word budget; other games keep the count.
function capCount(spec, variant, count) {
  if (spec.type !== 'wordsearch') return count;
  const n = { ...spec.def, ...variant }.n || SEARCH_GRID;
  return Math.min(count, SEARCH_WORDS[n] ?? SEARCH_WORDS[SEARCH_GRID]);
}

// The first `count` words that neither contain nor sit inside an earlier pick (a short word inside a long one reads as both).
function apart(words, count) {
  const squash = (word) => String(word).toUpperCase().replace(/\s+/g, '');
  const out = [];
  for (const word of words) {
    if (out.length >= count) break;
    const w = squash(word);
    if (out.some((o) => squash(o).includes(w) || w.includes(squash(o)))) continue;
    out.push(word);
  }
  return out;
}

// One game from a recipe slot: id = slot number + seed (so a new seed starts fresh and draws new words).
function buildGame(slot, index, seed, used) {
  const rand = randFor(seed, `game${index}`);
  const spec = slot.pick ? pickFrom(slot.pick, rand) : slot;
  let def;
  let name = spec.name;
  const variant = spec.vary ? pickFrom(spec.vary, rand) : {};
  if (spec.pack) {
    const pack = pickPack(spec, rand, used);
    const count = capCount(spec, variant, spec.count);
    def = { w: [], k: [pack.id, count, pack.size] };
    name = name.replace('{pack}', pack.name);
  } else if (spec.pool) {
    const count = capCount(spec, variant, Math.min(spec.count ?? spec.pool.length, spec.pool.length));
    const drawn = seededShuffle(spec.pool, rand);
    def = FROM_POOL[spec.type](spec.type === 'wordsearch' ? apart(drawn, count) : drawn.slice(0, count));
  } else {
    def = {};
  }
  return {
    id: `q${index}${seed.toLowerCase()}`,
    type: spec.type,
    name,
    lock: spec.type === 'trivia' ? DEMO_LOCK : null,
    def: clone({ ...def, ...(spec.def ?? {}), ...variant }),
  };
}

// Quick Play's party (full host view) for a seed: its recipe's name, a theme and tagline and one game per slot, all picked
// by the seed. today: the local 'YYYY-MM-DD' it takes place on (so the greeting says it is party day).
export function quickPlayParty(today = todayKey(), seed = 'DEMO') {
  const recipe = recipeFor(seed);
  const rand = randFor(seed, 'look');
  const themes = recipe.themes ? recipe.themes.map((id) => THEMES.findIndex((t) => t.id === id)).filter((i) => i >= 0) : ANY_THEMES;
  const used = new Set();
  return {
    id: DEMO_ID,
    name: recipe.name,
    theme: pickFrom(themes, rand),
    date: today,
    caption: pickFrom(recipe.captions, rand),
    games: recipe.games.map((slot, i) => buildGame(slot, i, seed, used)),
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
export function sameQuickPlay(stored, wanted) {
  return shape(stored) === shape(wanted);
}

// Puts the demo's code for a seed on this phone under DEMO_ID (encoding it again only when the stored one is missing,
// out of date, from another day or another seed), remembers the seed and resolves the code. Progress is kept by game id
// and def, so a new code keeps it; a new seed gives the pack games new ids, so they start fresh.
export async function storeQuickPlay(today = todayKey(), seed = quickPlaySeed() ?? newQuickPlaySeed()) {
  writePref(SEED_PREF, seed);
  const wanted = quickPlayParty(today, seed);
  const stored = getPartyCode(DEMO_ID);
  if (stored) {
    try {
      const host = await (await openParty(stored)).asHost(DEMO_PIN);
      if (host && sameQuickPlay(host, wanted)) return stored;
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
export function ownDraft(id, today = todayKey(), seed = quickPlaySeed() ?? 'DEMO') {
  const draft = draftFromParty({ ...quickPlayParty(today, seed), id, name: '', date: '', guests: [] }, '', 'name');
  return { ...draft, editing: false };
}
