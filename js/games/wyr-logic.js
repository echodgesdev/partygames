import { hashSeed, mulberry32, seededShuffle } from './bingo-logic.js';

export const MAX_SIDE = 70;
export const MAX_QUESTIONS = 60;
export const MIN_QUESTIONS = 3;
const HOST_KEY = 'HOST';

export function wyrSeed(gameId, guest) {
  return `${gameId}:${guest?.key ? String(guest.key).toUpperCase() : HOST_KEY}`;
}

function side(text) {
  return String(text ?? '').trim();
}

function pairOf(entry) {
  return Array.isArray(entry) ? [side(entry[0]), side(entry[1])] : ['', ''];
}

// Only pairs with both sides filled; play, state indexes and validation all use this list.
export function cleanPairs(def) {
  return (Array.isArray(def?.q) ? def.q : []).map(pairOf).filter(([a, b]) => a && b);
}

export function validateDef(def) {
  const all = (Array.isArray(def?.q) ? def.q : []).map(pairOf);
  const half = all.filter(([a, b]) => Boolean(a) !== Boolean(b)).length;
  const full = all.length - half - all.filter(([a, b]) => !a && !b).length;
  const problems = [];
  if (half) problems.push(`${half} ${half === 1 ? 'question has' : 'questions have'} only one side filled in.`);
  if (full < MIN_QUESTIONS) {
    const more = MIN_QUESTIONS - full;
    problems.push(`Add ${more} more complete ${more === 1 ? 'question' : 'questions'} (at least ${MIN_QUESTIONS}, with both sides).`);
  }
  return problems;
}

function key([a, b]) {
  return `${a.toLowerCase()}|${b.toLowerCase()}`;
}

export function mergeStarters(current, starters) {
  const have = new Set(current.flatMap(([a, b]) => [key([a, b]), key([b, a])]));
  const added = [];
  for (const pair of starters) {
    if (have.has(key(pair))) continue;
    have.add(key(pair));
    have.add(key([pair[1], pair[0]]));
    added.push([...pair]);
  }
  return { items: [...current, ...added], added: added.length };
}

// Question indexes in this guest's own order.
export function orderFor(count, seed) {
  return seededShuffle([...Array(count).keys()], mulberry32(hashSeed(seed)));
}

export function picksFrom(state, count) {
  const out = [];
  const seen = new Set();
  for (const entry of Array.isArray(state?.c) ? state.c : []) {
    if (!Array.isArray(entry)) continue;
    const [q, s] = entry;
    if (!Number.isInteger(q) || q < 0 || q >= count || seen.has(q) || (s !== 0 && s !== 1)) continue;
    seen.add(q);
    out.push([q, s]);
  }
  return out;
}

export function pickOf(picks, q) {
  const found = picks.find(([i]) => i === q);
  return found ? found[1] : null;
}

// Tapping the side you already picked takes the pick back.
export function togglePick(picks, q, s) {
  const rest = picks.filter(([i]) => i !== q);
  return pickOf(picks, q) === s ? rest : [...rest, [q, s]];
}

// Position in the guest's order; `count` means finished.
export function positionFrom(state, count) {
  const i = state?.i;
  return Number.isInteger(i) ? Math.min(Math.max(i, 0), count) : 0;
}

export function nextPosition(pos, count) {
  return Math.min(pos + 1, count);
}

export function prevPosition(pos) {
  return Math.max(pos - 1, 0);
}

export function stateFor(picks, pos) {
  return pos > 0 ? { c: picks, i: pos } : { c: picks };
}

export function summaryText(def, state) {
  const count = cleanPairs(def).length;
  if (!count) return '';
  if (positionFrom(state, count) >= count) return 'Done';
  const done = picksFrom(state, count).length;
  return done ? `${done}/${count}` : '';
}

export function isDone(def, state) {
  const count = cleanPairs(def).length;
  return count > 0 && positionFrom(state, count) >= count;
}

// Count of picks per side: [A, B].
export function sideCounts(picks) {
  return [picks.filter(([, s]) => s === 0).length, picks.filter(([, s]) => s === 1).length];
}

// 'a', 'b' or '' (no picks, or a tie).
export function leaning(picks) {
  const [a, b] = sideCounts(picks);
  if (a === b) return '';
  return a > b ? 'a' : 'b';
}

export function shareText(partyName, answered) {
  const where = String(partyName ?? '').trim();
  return `I answered ${answered} Would You Rather ${answered === 1 ? 'question' : 'questions'}${where ? ` at ${where}` : ''} 🤷`;
}

// Position in the guest's order out of all questions; 1 exactly when done.
export function progress(def, state) {
  const count = cleanPairs(def).length;
  return count > 0 ? positionFrom(state, count) / count : 0;
}
