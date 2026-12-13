import { clockTime } from '../core/time.js';
import { hashSeed, mulberry32 } from '../core/math.js';
import { packTotal } from '../data/packs.js';

export const SIZES = [8, 10, 12, 15];
export const DEFAULT_SIZE = 10;
export const MIN_WORDS = 3;
export const MIN_LETTERS = 3;
export const MAX_WORDS = 30;

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const WORD_RE = /^[A-Z]+$/;
const EASY_DIRS = [[0, 1], [1, 0]];
const HARD_DIRS = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];
const ATTEMPTS = 60;
const FILL_ATTEMPTS = 12;

// Kept so existing importers of the seed helpers still work.
export { hashSeed, mulberry32 };

export function sizeOf(def) {
  return SIZES.includes(def?.n) ? def.n : DEFAULT_SIZE;
}

export function isHard(def) {
  return def?.d === 1;
}

export function defFrom(words, n, hard, k) {
  const def = { w: words };
  if (n !== DEFAULT_SIZE) def.n = n;
  if (hard) def.d = 1;
  if (k) def.k = k;
  return def;
}

export function normWord(text) {
  return String(text ?? '').toUpperCase().replace(/\s+/g, '');
}

export function wordsOf(def) {
  return (Array.isArray(def?.w) ? def.w : []).map(normWord).filter(Boolean);
}

export function gridSeed(gameId, words) {
  return `${gameId}:${words.join(',')}`;
}

// Cells on the straight line from a to b (inclusive), or null when they are not in line.
export function lineCells(n, a, b) {
  const dr = Math.floor(b / n) - Math.floor(a / n);
  const dc = (b % n) - (a % n);
  if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  const sr = Math.sign(dr);
  const sc = Math.sign(dc);
  const r0 = Math.floor(a / n);
  const c0 = a % n;
  const out = [];
  for (let k = 0; k <= steps; k++) out.push((r0 + sr * k) * n + c0 + sc * k);
  return out;
}

function shuffled(list, rand) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// The original rule (first random legal spot); kept as the fallback for parties validated with it.
function placeFirstFit(words, n, dirs, rand) {
  const cells = new Array(n * n).fill('');
  const placed = [];
  const unplaced = [];
  const order = words.map((word, index) => ({ word, index })).sort((x, y) => y.word.length - x.word.length || x.index - y.index);
  for (const { word, index } of order) {
    const options = [];
    for (const dir of dirs) {
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const er = r + dir[0] * (word.length - 1);
          const ec = c + dir[1] * (word.length - 1);
          if (er < 0 || er >= n || ec < 0 || ec >= n) continue;
          options.push([r, c, dir]);
        }
      }
    }
    let done = false;
    for (const [r, c, dir] of shuffled(options, rand)) {
      const path = [...word].map((_, k) => (r + dir[0] * k) * n + c + dir[1] * k);
      if (!path.every((cell, k) => cells[cell] === '' || cells[cell] === word[k])) continue;
      path.forEach((cell, k) => { cells[cell] = word[k]; });
      placed.push({ word, index, start: path[0], dir: [...dir], cells: path });
      done = true;
      break;
    }
    if (!done) unplaced.push(word);
  }
  placed.sort((x, y) => x.index - y.index);
  return { cells, placed, unplaced };
}

// Direction and its reverse share an axis: 0 horizontal, 1 vertical, 2 and 3 the diagonals.
function axisOf(dir) {
  if (dir[0] === 0) return 0;
  if (dir[1] === 0) return 1;
  return dir[0] === dir[1] ? 2 : 3;
}

// Words cross only on different axes; among legal spots the least-used axis with the fewest side-by-side
// same-axis neighbors wins (score = axisUse*3 + sideBySide*2), so grids mix directions and never stack words.
function placeAll(words, n, dirs, rand) {
  const cells = new Array(n * n).fill('');
  const owners = Array.from({ length: n * n }, () => []);
  const use = [0, 0, 0, 0];
  const placed = [];
  const unplaced = [];
  const order = words.map((word, index) => ({ word, index })).sort((x, y) => y.word.length - x.word.length || x.index - y.index);
  for (const { word, index } of order) {
    const options = [];
    for (const dir of dirs) {
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const er = r + dir[0] * (word.length - 1);
          const ec = c + dir[1] * (word.length - 1);
          if (er < 0 || er >= n || ec < 0 || ec >= n) continue;
          options.push([r, c, dir]);
        }
      }
    }
    let best = null;
    let bestScore = Infinity;
    for (const [r, c, dir] of shuffled(options, rand)) {
      const axis = axisOf(dir);
      const path = [...word].map((_, k) => (r + dir[0] * k) * n + c + dir[1] * k);
      if (!path.every((cell, k) => cells[cell] === '' || cells[cell] === word[k])) continue;
      if (path.some((cell) => owners[cell].includes(axis))) continue;
      let side = 0;
      for (const cell of path) {
        const row = Math.floor(cell / n);
        const col = cell % n;
        for (const [nr, nc] of [[row - 1, col], [row + 1, col], [row, col - 1], [row, col + 1]]) {
          if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
          const next = nr * n + nc;
          if (!path.includes(next) && owners[next].includes(axis)) side++;
        }
      }
      const score = use[axis] * 3 + side * 2;
      if (score < bestScore) {
        bestScore = score;
        best = { path, dir, axis };
        if (score === 0) break;
      }
    }
    if (!best) {
      unplaced.push(word);
      continue;
    }
    best.path.forEach((cell, k) => {
      cells[cell] = word[k];
      owners[cell].push(best.axis);
    });
    use[best.axis]++;
    placed.push({ word, index, start: best.path[0], dir: [...best.dir], cells: best.path });
  }
  placed.sort((x, y) => x.index - y.index);
  return { cells, placed, unplaced };
}

function occurrences(cells, n, word) {
  const seen = new Set();
  for (const dir of HARD_DIRS) {
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const er = r + dir[0] * (word.length - 1);
        const ec = c + dir[1] * (word.length - 1);
        if (er < 0 || er >= n || ec < 0 || ec >= n) continue;
        const path = [...word].map((_, k) => (r + dir[0] * k) * n + c + dir[1] * k);
        if (path.every((cell, k) => cells[cell] === word[k])) seen.add([...path].sort((x, y) => x - y).join(','));
      }
    }
  }
  return seen.size;
}

function fillBlanks(base, n, words, rand) {
  let cells = base;
  for (let attempt = 0; attempt < FILL_ATTEMPTS; attempt++) {
    cells = base.map((ch) => ch || ALPHABET[Math.floor(rand() * 26)]);
    if (words.every((word) => occurrences(cells, n, word) <= 1)) return cells;
  }
  return cells;
}

export function buildGrid(words, size, hard, seed) {
  const n = SIZES.includes(size) ? size : DEFAULT_SIZE;
  const list = words.map(normWord).filter(Boolean);
  const rand = mulberry32(hashSeed(String(seed ?? '')));
  const dirs = hard ? HARD_DIRS : EASY_DIRS;
  let best = null;
  // The new rule first; if it still leaves words out, the old rule gets its turn and the better result wins.
  for (const place of [placeAll, placeFirstFit]) {
    if (best && !best.unplaced.length) break;
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const result = place(list, n, dirs, rand);
      if (!best || result.unplaced.length < best.unplaced.length) best = result;
      if (!result.unplaced.length) break;
    }
  }
  const cells = fillBlanks(best.cells, n, best.placed.map((entry) => entry.word), rand);
  return { cells, placed: best.placed, unplaced: best.unplaced };
}

// The placed word whose two ends are these cells (either direction), or -1.
export function matchSelection(placed, startCell, endCell) {
  const hit = placed.find((entry) => {
    const last = entry.cells[entry.cells.length - 1];
    return (entry.cells[0] === startCell && last === endCell) || (entry.cells[0] === endCell && last === startCell);
  });
  return hit ? hit.index : -1;
}

export function foundFrom(state, count) {
  const list = Array.isArray(state?.f) ? state.f : [];
  return [...new Set(list.filter((i) => Number.isInteger(i) && i >= 0 && i < count))].sort((x, y) => x - y);
}

export function addFound(found, index) {
  return found.includes(index) ? found : [...found, index].sort((x, y) => x - y);
}

export function validateDef(def) {
  const n = sizeOf(def);
  const raw = Array.isArray(def?.w) ? def.w : [];
  const words = raw.map(normWord).filter(Boolean);
  const total = words.length + packTotal(def, 'wordsearch');
  const problems = [];
  if (def?.n !== undefined && !SIZES.includes(def.n)) problems.push('Grid size must be 8, 10, 12 or 15.');
  if (total < MIN_WORDS) problems.push(`Add at least ${MIN_WORDS} words.`);
  if (total > MAX_WORDS) problems.push(`Use at most ${MAX_WORDS} words.`);
  const bad = words.filter((w) => !WORD_RE.test(w));
  if (bad.length) problems.push(`Letters A to Z only: ${bad.join(', ')}.`);
  const range = words.filter((w) => WORD_RE.test(w) && (w.length < MIN_LETTERS || w.length > n));
  if (range.length) problems.push(`Words need ${MIN_LETTERS} to ${n} letters: ${range.join(', ')}.`);
  const dupes = words.filter((w, i) => words.indexOf(w) !== i);
  if (dupes.length) problems.push(`Duplicate words: ${[...new Set(dupes)].join(', ')}.`);
  if (!bad.length && !range.length && !dupes.length && words.length > 0 && total >= MIN_WORDS && total <= MAX_WORDS) {
    const { unplaced } = buildGrid(words, n, isHard(def), gridSeed('', words));
    if (unplaced.length) problems.push(`These words do not fit: ${unplaced.join(', ')}. Use a bigger grid or fewer words.`);
  }
  return problems;
}

export function summaryText(def, state) {
  const total = wordsOf(def).length;
  const found = foundFrom(state, total).length;
  if (!found) return '';
  return found >= total ? 'Done' : `${found}/${total}`;
}

export function timeFrom(state) {
  const t = state?.t;
  return Number.isFinite(t) && t > 0 ? Math.round(t) : 0;
}

export function done(def, state) {
  if (!state) return false;
  const total = wordsOf(def).length;
  return total > 0 && foundFrom(state, total).length >= total;
}

export function shareText(partyName, count, ms) {
  const head = `${partyName ? `${partyName} ` : ''}Word Search`;
  return `${head}: found ${count} ${count === 1 ? 'word' : 'words'}${ms > 0 ? ` in ${clockTime(ms)}` : ''}`;
}

export function cellName(n, cell, letter) {
  return `Row ${Math.floor(cell / n) + 1}, column ${(cell % n) + 1}, ${letter}`;
}

// Words found out of all words; 1 exactly when done.
export function progress(def, state) {
  const total = wordsOf(def).length;
  return total > 0 ? Math.min(foundFrom(state, total).length, total) / total : 0;
}
