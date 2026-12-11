import { packTotal } from '../data/packs.js';

// Rules shared by the pass-the-phone word games (Charades, Headbands): the word pile, turn length, saved state and scores.
export const SECONDS = [30, 45, 60, 90, 120];
export const DEFAULT_SECONDS = 60;
export const MAX_WORD = 60;
export const MAX_WORDS = 200;
export const MIN_WORDS = 3;
export const KEEP_SCORES = 20;

export function wordsOf(def) {
  return Array.isArray(def?.w) ? def.w.map((w) => String(w ?? '').trim()) : [];
}

export function filledCount(def) {
  return wordsOf(def).filter(Boolean).length;
}

export function turnSeconds(def) {
  return SECONDS.includes(def?.t) ? def.t : DEFAULT_SECONDS;
}

// `type` (charades / headbands) counts the def's word-pack words too.
export function validateDef(def, type) {
  const total = filledCount(def) + (type ? packTotal(def, type) : 0);
  const problems = { words: total < MIN_WORDS, long: false, seconds: false };
  if (total > MAX_WORDS) problems.many = true;
  problems.long = wordsOf(def).some((w) => w.length > MAX_WORD);
  problems.seconds = def?.t !== undefined && !SECONDS.includes(def.t);
  return problems;
}

export function usedFrom(state, count) {
  const list = Array.isArray(state?.u) ? state.u : [];
  const valid = list.filter((n) => Number.isInteger(n) && n >= 0 && n < count);
  return [...new Set(valid)].sort((x, y) => x - y);
}

export function scoresFrom(state) {
  const list = Array.isArray(state?.s) ? state.s : [];
  return list.filter((n) => Number.isInteger(n) && n >= 0).slice(-KEEP_SCORES);
}

export function normaliseState(state, count) {
  return { u: usedFrom(state, count), s: scoresFrom(state) };
}

export function markUsed(used, index) {
  return used.includes(index) ? used : [...used, index].sort((x, y) => x - y);
}

export function addScore(scores, n) {
  return [...scores, n].slice(-KEEP_SCORES);
}

export function unusedIndices(words, used) {
  const gone = new Set(used);
  const out = [];
  words.forEach((w, i) => {
    if (w && !gone.has(i)) out.push(i);
  });
  return out;
}

// Skipped words stay unused, so they simply stay in the pile; the current one is avoided when others exist.
export function pickWord(unused, current, random) {
  const others = unused.filter((i) => i !== current);
  const pool = others.length ? others : unused;
  return pool.length ? pool[random(pool.length)] : -1;
}

export function mergeStarters(current, starters) {
  const have = new Set(current.map((t) => String(t).trim().toLowerCase()));
  const added = [];
  for (const t of starters) {
    const key = t.trim().toLowerCase();
    if (have.has(key)) continue;
    have.add(key);
    added.push(t);
  }
  return { items: [...current, ...added], added: added.length };
}

export function bestTurn(scores) {
  return scores.length ? Math.max(...scores) : 0;
}

export function done(state) {
  return scoresFrom(state).length > 0;
}

// 1 once a turn was played (done); before that, words already shown out of the pile.
export function progress(def, state) {
  if (done(state)) return 1;
  const words = wordsOf(def);
  const total = words.filter(Boolean).length;
  if (!total) return 0;
  const used = usedFrom(state, words.length).filter((i) => words[i]).length;
  return Math.min(used / total, 0.99);
}
