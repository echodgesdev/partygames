import { hashSeed, mulberry32, seededShuffle } from '../core/math.js';
import { PACKS } from './packs/index.js';

// Built-in word packs: words that ship with the app, so a game's QR code holds only
// [pack id, how many, pack size] instead of the words. Sources: dev/packs/*.csv (see dev/packs.mjs).
// A pack only ever grows: never delete, reorder or swap words, or phones would draw different lists.

// Which games a word suits: one letter per game type, in an entry's games string.
export const PACK_GAMES = Object.freeze({ charades: 'c', headbands: 'h', wordle: 'w', wordsearch: 's', crossword: 'x' });
const GAME_RULES = {
  c: (word) => word.length <= MAX_PHRASE,
  h: (word) => word.length <= MAX_PHRASE,
  w: (word) => /^[A-Za-z]{4,7}$/.test(word),
  s: (word) => /^[A-Za-z]{3,12}$/.test(word),
  x: (word, clue) => /^[A-Za-z]{2,15}$/.test(word) && clue.length > 0 && clue.length <= MAX_CLUE && !clue.toUpperCase().includes(word.toUpperCase()),
};
export const MAX_PHRASE = 60;
export const MAX_CLUE = 80;

export { PACKS };

export function packInfo(id) {
  return PACKS.find((p) => p.id === id) ?? null;
}

// How many words of a pack suit a game type (for the editor's "how many" cap).
export function packCount(id, type) {
  return packInfo(id)?.counts[PACK_GAMES[type]] ?? 0;
}

const loaded = new Map();
// -> Promise<pack | null>; pack = { id, cats: [name], words: [[word, cat index, games, clue?]] }.
export function loadPack(id) {
  const info = packInfo(id);
  if (!info) return Promise.resolve(null);
  if (!loaded.has(id)) {
    loaded.set(id, import(`./packs/${info.slug}.js`).then((m) => m.default, () => {
      loaded.delete(id);
      return null;
    }));
  }
  return loaded.get(id);
}

// Problems with one entry (the dev script and tests use it); [] means OK.
export function entryProblems([word, cat, games, clue = '']) {
  const out = [];
  if (typeof word !== 'string' || !word.trim() || word !== word.trim()) out.push('the word is empty or has spaces around it');
  if (!Number.isInteger(cat) || cat < 0) out.push('no category');
  if (typeof games !== 'string' || !games) out.push('suits no game');
  for (const letter of games ?? '') {
    const rule = GAME_RULES[letter];
    if (!rule) out.push(`unknown game letter "${letter}"`);
    else if (!rule(word, clue)) out.push(`does not suit game "${letter}"`);
  }
  if (clue && clue.length > MAX_CLUE) out.push(`clue over ${MAX_CLUE} characters`);
  return out;
}

// The pack's words that suit a game type, from its first `size` entries (the size when the party was made,
// so words added later never change an old party): [{ word, clue, cat }].
export function packWords(pack, type, size = pack?.words.length ?? 0) {
  const letter = PACK_GAMES[type];
  if (!pack || !letter) return [];
  return pack.words.slice(0, size)
    .filter(([, , games]) => games.includes(letter))
    .map(([word, cat, , clue = '']) => ({ word, clue, cat: pack.cats[cat] ?? '' }));
}

// The same `count` words on every phone: a shuffle seeded from `seed` (e.g. the game id). `fits` narrows
// further at play time (a word search grid size).
export function drawPack(pack, type, { count, size, seed, fits = () => true }) {
  const pool = packWords(pack, type, size).filter((entry) => fits(entry.word));
  const rand = mulberry32(hashSeed(`pack:${pack?.id}:${seed}`));
  return seededShuffle(pool, rand).slice(0, Math.max(0, count));
}

// A game def's pack choice: def.k = [pack id, how many, pack size when chosen] -> { id, count, size } or null.
export function packRef(def) {
  const k = def?.k;
  if (!Array.isArray(k)) return null;
  const [id, count, size] = k;
  const info = packInfo(id);
  if (!info || !Number.isInteger(count) || count < 1 || !Number.isInteger(size) || size < 1) return null;
  return { id, count, size: Math.min(size, info.size) };
}

// How many pack words a def adds for a game (from the index, no loading): for editors and validate().
export function packTotal(def, type) {
  const ref = packRef(def);
  return ref ? Math.min(ref.count, packCount(ref.id, type)) : 0;
}

// Sync access once loadPack (or preloadPacks) has finished.
const ready = new Map();
export function cachedPack(id) {
  return ready.get(id) ?? null;
}

// Loads every pack the games use, so playDef can stay synchronous. Session loading awaits it.
export async function preloadPacks(games) {
  const ids = new Set((games ?? []).map((g) => packRef(g.def)?.id).filter(Boolean));
  await Promise.all([...ids].map(async (id) => {
    const pack = await loadPack(id);
    if (pack) ready.set(id, pack);
  }));
}

const upper = (word) => word.toUpperCase();
// Per pack game: how drawn entries join the def's own list.
const MERGE = {
  charades: { key: (w) => String(w).trim().toUpperCase(), make: (e) => e.word },
  headbands: { key: (w) => String(w).trim().toUpperCase(), make: (e) => e.word },
  wordle: { key: (w) => String(w).toUpperCase(), make: (e) => upper(e.word) },
  wordsearch: { key: (w) => String(w).toUpperCase(), make: (e) => upper(e.word), fits: (def) => (w) => w.length <= (def.n || DEFAULT_GRID) },
  crossword: { key: (w) => String(Array.isArray(w) ? w[0] : w).toUpperCase(), make: (e) => [upper(e.word), e.clue] },
};
const DEFAULT_GRID = 10;

// The def a game plays with: its own words first, then the pack's drawn words (skipping repeats).
// The stored def is unchanged (progress, editing and the QR use it). Without a loaded pack: the def as is.
export function playDef(type, def, gameId) {
  const ref = packRef(def);
  const merge = MERGE[type];
  const pack = ref && merge ? cachedPack(ref.id) : null;
  if (!pack) return def;
  const own = Array.isArray(def.w) ? def.w : [];
  const seen = new Set(own.map(merge.key));
  const drawn = drawPack(pack, type, { count: ref.count + own.length, size: ref.size, seed: gameId, fits: merge.fits?.(def) })
    .map(merge.make)
    .filter((w) => !seen.has(merge.key(w)))
    .slice(0, ref.count);
  return { ...def, w: [...own, ...drawn] };
}
