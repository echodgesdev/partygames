import { randomInt } from '../core/math.js';

export const SIZES = [3, 4, 5];
export const DEFAULT_SIZE = 5;
export const MAX_PROMPT = 60;
export const MAX_PROMPTS = 60;
export const MAX_NAME = 30;
export const HOST_KEY = 'HOST';

export function sizeOf(def) {
  return SIZES.includes(def?.n) ? def.n : DEFAULT_SIZE;
}

export function defFrom(items, n) {
  return n === DEFAULT_SIZE ? { i: items } : { i: items, n };
}

export function cellCount(n) {
  return n * n;
}

export function hasFree(n) {
  return n % 2 === 1;
}

export function freeIndex(n) {
  return hasFree(n) ? (n * n - 1) / 2 : -1;
}

export function promptsNeeded(n) {
  return n * n - (hasFree(n) ? 1 : 0);
}

export function cleanPrompts(def) {
  return (Array.isArray(def?.i) ? def.i : []).map((t) => String(t ?? '').trim()).filter(Boolean);
}

export function validateDef(def) {
  const n = sizeOf(def);
  const have = cleanPrompts(def).length;
  const need = promptsNeeded(n);
  const problems = [];
  if (def?.n !== undefined && !SIZES.includes(def.n)) problems.push('Card size must be 3, 4 or 5.');
  if (have < need) {
    const more = need - have;
    problems.push(`Add ${more} more ${more === 1 ? 'prompt' : 'prompts'} for a ${n}×${n} card (${have} of ${need}).`);
  }
  return problems;
}

export function hashSeed(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A guest's card comes from their key; a plus-one (no key) from a random seed made on their phone and kept in the
// saved state (state.s), so plus-ones don't all share the host's card; the host's from HOST_KEY.
export function cardSeed(gameId, guest, phone = null) {
  if (guest?.key) return `${gameId}:${String(guest.key).toUpperCase()}`;
  return phone ? `${gameId}:~${phone}` : `${gameId}:${HOST_KEY}`;
}

const PHONE_SEED = /^[A-Z0-9]{6}$/;
const SEED_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// The plus-one seed saved in state, or null.
export function phoneSeed(state) {
  return typeof state?.s === 'string' && PHONE_SEED.test(state.s) ? state.s : null;
}

export function newPhoneSeed() {
  return Array.from({ length: 6 }, () => SEED_CHARS[randomInt(SEED_CHARS.length)]).join('');
}

export function seededShuffle(list, rand) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// One entry per cell: the prompt text, or null for the FREE square.
export function buildCard(prompts, n, seed) {
  const picked = seededShuffle(prompts, mulberry32(hashSeed(seed))).slice(0, promptsNeeded(n));
  const free = freeIndex(n);
  const card = [];
  let next = 0;
  for (let cell = 0; cell < cellCount(n); cell++) card.push(cell === free ? null : (picked[next++] ?? ''));
  return card;
}

export function linesFor(n) {
  const lines = [];
  const range = [...Array(n).keys()];
  for (const r of range) lines.push(range.map((c) => r * n + c));
  for (const c of range) lines.push(range.map((r) => r * n + c));
  lines.push(range.map((k) => k * n + k));
  lines.push(range.map((k) => k * n + (n - 1 - k)));
  return lines;
}

export function markedFrom(state, n) {
  const marks = [];
  const seen = new Set();
  const free = freeIndex(n);
  for (const entry of Array.isArray(state?.m) ? state.m : []) {
    const cell = Array.isArray(entry) ? entry[0] : entry;
    if (!Number.isInteger(cell) || cell < 0 || cell >= cellCount(n) || cell === free || seen.has(cell)) continue;
    seen.add(cell);
    const name = Array.isArray(entry) && typeof entry[1] === 'string' ? entry[1].trim().slice(0, MAX_NAME) : '';
    marks.push([cell, name]);
  }
  return marks.sort((x, y) => x[0] - y[0]);
}

export function markCell(marks, cell, name) {
  const entry = [cell, String(name ?? '').trim().slice(0, MAX_NAME)];
  return [...marks.filter(([c]) => c !== cell), entry].sort((x, y) => x[0] - y[0]);
}

export function unmarkCell(marks, cell) {
  return marks.filter(([c]) => c !== cell);
}

export function markedSet(marks, n) {
  const set = new Set(marks.map(([c]) => c));
  if (hasFree(n)) set.add(freeIndex(n));
  return set;
}

export function completedLines(n, marks) {
  const set = markedSet(marks, n);
  return linesFor(n).filter((line) => line.every((c) => set.has(c)));
}

export function summaryText(def, state) {
  const n = sizeOf(def);
  const marks = markedFrom(state, n);
  if (!marks.length) return '';
  if (completedLines(n, marks).length) return 'Bingo!';
  return `${markedSet(marks, n).size}/${cellCount(n)}`;
}

// Different people named on the marked squares (case-insensitive).
export function peopleMet(marks) {
  return new Set(marks.map(([, name]) => name.trim().toLowerCase()).filter(Boolean)).size;
}

export function done(def, state) {
  const n = sizeOf(def);
  return completedLines(n, markedFrom(state, n)).length > 0;
}

export function shareText(partyName, lines, squares, people) {
  const head = `${partyName ? `${partyName} ` : ''}People Bingo`;
  const parts = [`${lines} ${lines === 1 ? 'line' : 'lines'}`, `${squares} ${squares === 1 ? 'square' : 'squares'}`];
  if (people) parts.push(`${people} ${people === 1 ? 'person' : 'people'} met`);
  return `${head}: ${parts.join(', ')}`;
}

// Marked squares (FREE included) out of all squares; 1 once a line is complete (done).
export function progress(def, state) {
  const n = sizeOf(def);
  const marks = markedFrom(state, n);
  if (!marks.length) return 0;
  if (completedLines(n, marks).length) return 1;
  return Math.min(markedSet(marks, n).size / cellCount(n), 0.99);
}

// Guest names to suggest for "Who?": names with a word starting with what was typed first, then names containing it;
// with nothing typed, names not yet on the card first. At most max, no repeats.
export function matchNames(names, typed, used = [], max = 8) {
  const all = [...new Set((names ?? []).map((n) => String(n).trim()).filter(Boolean))];
  const want = String(typed ?? '').trim().toLowerCase();
  if (!want) {
    const taken = new Set(used.map((n) => String(n).toLowerCase()));
    return [...all.filter((n) => !taken.has(n.toLowerCase())), ...all.filter((n) => taken.has(n.toLowerCase()))].slice(0, max);
  }
  const starts = all.filter((n) => n.toLowerCase().split(/\s+/).some((w) => w.startsWith(want)));
  const contains = all.filter((n) => !starts.includes(n) && n.toLowerCase().includes(want));
  return [...starts, ...contains].slice(0, max);
}
