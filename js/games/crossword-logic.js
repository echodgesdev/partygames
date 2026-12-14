import { clockTime } from '../core/time.js';
import { packTotal } from '../data/packs.js';
import { plural } from '../core/math.js';

export const MIN_LEN = 2;
export const MAX_LEN = 15;
export const MAX_CLUE = 80;
export const MIN_WORDS = 3;
export const MAX_WORDS = 30;
export const MAX_SIZE = 15;
export const DIRS = Object.freeze(['across', 'down']);
export const EMPTY = ' ';

const STEP = Object.freeze({ across: [0, 1], down: [1, 0] });

export function cleanAnswer(text) {
  return String(text ?? '').normalize('NFD').toUpperCase().replace(/[^A-Z]/g, '');
}

export function cleanClue(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim();
}

export function wordsOf(def) {
  return (Array.isArray(def?.w) ? def.w : [])
    .filter(Array.isArray)
    .map(([answer, clue]) => [cleanAnswer(answer), cleanClue(clue)]);
}

function goodLength(answer) {
  return answer.length >= MIN_LEN && answer.length <= MAX_LEN;
}

function key(r, c) {
  return `${r},${c}`;
}

const BUDGET = 300000;
const FIRST_TRIES = 4;
const MODES = ['tight', 'long'];

// One greedy build. Mode 'long' places the longest word that fits next; 'tight' the word with the fewest spots.
function attempt(words, mode) {
  const grid = new Map();
  const placed = [];
  const box = { r0: 0, r1: 0, c0: 0, c1: 0 };
  let checks = 0;

  function occupied(r, c) {
    return grid.has(key(r, c));
  }

  function place(word, spot) {
    const { row, col, dir } = spot;
    const [dr, dc] = STEP[dir];
    for (let k = 0; k < word.answer.length; k++) {
      const at = key(row + k * dr, col + k * dc);
      const cell = grid.get(at) ?? { letter: word.answer[k], across: false, down: false };
      cell[dir] = true;
      grid.set(at, cell);
    }
    if (!placed.length) Object.assign(box, { r0: row, c0: col, r1: row, c1: col });
    box.r0 = Math.min(box.r0, row);
    box.c0 = Math.min(box.c0, col);
    box.r1 = Math.max(box.r1, row + (word.answer.length - 1) * dr);
    box.c1 = Math.max(box.c1, col + (word.answer.length - 1) * dc);
    placed.push({ ...word, row, col, dir });
  }

  // Number of crossings for a legal spot, or -1.
  function crossings(answer, row, col, dir) {
    checks++;
    const [dr, dc] = STEP[dir];
    const len = answer.length;
    if (occupied(row - dr, col - dc) || occupied(row + len * dr, col + len * dc)) return -1;
    let crossed = 0;
    for (let k = 0; k < len; k++) {
      const r = row + k * dr;
      const c = col + k * dc;
      const cell = grid.get(key(r, c));
      if (cell) {
        if (cell.letter !== answer[k] || cell[dir]) return -1;
        crossed++;
      } else if (occupied(r + dc, c + dr) || occupied(r - dc, c - dr)) {
        return -1;
      }
    }
    return crossed;
  }

  function spotsFor(answer) {
    let best = null;
    let count = 0;
    for (const [at, cell] of grid) {
      const [r, c] = at.split(',').map(Number);
      for (const dir of DIRS) {
        if (cell[dir]) continue;
        const [dr, dc] = STEP[dir];
        for (let k = 0; k < answer.length; k++) {
          if (answer[k] !== cell.letter) continue;
          const row = r - k * dr;
          const col = c - k * dc;
          const crossed = crossings(answer, row, col, dir);
          if (crossed < 1) continue;
          const h = Math.max(box.r1, row + (answer.length - 1) * dr) - Math.min(box.r0, row) + 1;
          const w = Math.max(box.c1, col + (answer.length - 1) * dc) - Math.min(box.c0, col) + 1;
          if (h > MAX_SIZE || w > MAX_SIZE) continue;
          count++;
          const spot = { row, col, dir, crossed, area: h * w, skew: Math.abs(h - w) };
          if (!best || betterSpot(spot, best)) best = spot;
        }
      }
    }
    return { best, count };
  }

  const queue = [...words];
  if (queue.length) place(queue.shift(), { row: 0, col: 0, dir: 'across' });
  while (queue.length) {
    let pick = -1;
    let pickSpots = null;
    for (let i = 0; i < queue.length; i++) {
      const spots = spotsFor(queue[i].answer);
      if (!spots.best) continue;
      if (mode === 'long') {
        pick = i;
        pickSpots = spots;
        break;
      }
      if (!pickSpots || spots.count < pickSpots.count) {
        pick = i;
        pickSpots = spots;
      }
    }
    if (pick < 0) break;
    place(queue[pick], pickSpots.best);
    queue.splice(pick, 1);
  }
  const h = placed.length ? box.r1 - box.r0 + 1 : 0;
  const w = placed.length ? box.c1 - box.c0 + 1 : 0;
  return { grid, placed, box, checks, area: h * w, skew: Math.abs(h - w) };
}

function betterSpot(a, b) {
  if (a.crossed !== b.crossed) return a.crossed > b.crossed;
  if (a.area !== b.area) return a.area < b.area;
  return a.skew < b.skew;
}

function betterBuild(a, b) {
  if (a.placed.length !== b.placed.length) return a.placed.length > b.placed.length;
  if (a.area !== b.area) return a.area < b.area;
  return a.skew < b.skew;
}

// Deterministic: same words in the same order always give the same grid (no randomness, no clock).
export function layout(words) {
  const list = (Array.isArray(words) ? words : []).map((w, index) => ({
    index,
    answer: cleanAnswer(w?.[0]),
    clue: cleanClue(w?.[1]).slice(0, MAX_CLUE),
  }));
  const sorted = list.filter((w) => goodLength(w.answer)).sort((x, y) => y.answer.length - x.answer.length || x.index - y.index);
  let best = null;
  let spent = 0;
  for (let first = 0; first < Math.max(1, Math.min(FIRST_TRIES, sorted.length)); first++) {
    const order = [sorted[first], ...sorted.filter((_, i) => i !== first)].filter(Boolean);
    for (const mode of MODES) {
      if (best && spent > BUDGET) break;
      const build = attempt(order, mode);
      spent += build.checks;
      if (!best || betterBuild(build, best)) best = build;
    }
    if (best.placed.length === sorted.length && spent > BUDGET) break;
  }
  const { grid, placed, box } = best;

  const rows = placed.length ? box.r1 - box.r0 + 1 : 0;
  const cols = placed.length ? box.c1 - box.c0 + 1 : 0;
  const cells = Array(rows * cols).fill(null);
  for (const [at, cell] of grid) {
    const [r, c] = at.split(',').map(Number);
    cells[(r - box.r0) * cols + (c - box.c0)] = cell.letter;
  }
  const entryList = placed.map((w) => {
    const row = w.row - box.r0;
    const col = w.col - box.c0;
    const [dr, dc] = STEP[w.dir];
    const at = [...w.answer].map((_, k) => (row + k * dr) * cols + col + k * dc);
    return { number: 0, dir: w.dir, row, col, answer: w.answer, clue: w.clue, index: w.index, cells: at };
  });
  const starts = new Map();
  for (const w of entryList) starts.set(w.cells[0], [...(starts.get(w.cells[0]) ?? []), w]);
  let number = 0;
  for (const cell of [...starts.keys()].sort((x, y) => x - y)) {
    number++;
    for (const w of starts.get(cell)) w.number = number;
  }
  const entries = DIRS.flatMap((dir) => entryList.filter((w) => w.dir === dir).sort((x, y) => x.number - y.number));
  const placedIndex = new Set(placed.map((w) => w.index));
  const unplaced = list.filter((w) => !placedIndex.has(w.index));
  return { rows, cols, cells, entries, unplaced };
}

let memo = { text: null, value: null };

export function layoutFor(def) {
  const words = Array.isArray(def?.w) ? def.w : [];
  const text = JSON.stringify(words);
  if (memo.text !== text) memo = { text, value: layout(words) };
  return memo.value;
}

// Indexes into lay.entries of the across and down entries through a cell (-1 when none).
export function entriesAt(lay, cell) {
  const out = { across: -1, down: -1 };
  lay.entries.forEach((e, i) => {
    if (e.cells.includes(cell)) out[e.dir] = i;
  });
  return out;
}

export function entryAt(lay, cell, dir) {
  const at = entriesAt(lay, cell);
  if (at[dir] >= 0) return at[dir];
  return at[dir === 'across' ? 'down' : 'across'];
}

export function letterTotal(lay) {
  return lay.cells.filter(Boolean).length;
}

export function normalizeGuess(lay, guess) {
  const text = typeof guess === 'string' ? guess.toUpperCase() : '';
  return lay.cells.map((letter, i) => (letter && /[A-Z]/.test(text[i] ?? '') ? text[i] : EMPTY)).join('');
}

export function setLetter(guess, cell, letter) {
  const ch = letter ? String(letter).toUpperCase()[0] : EMPTY;
  return guess.slice(0, cell) + ch + guess.slice(cell + 1);
}

export function filledCount(lay, guess) {
  return lay.cells.filter((letter, i) => letter && guess[i] && guess[i] !== EMPTY).length;
}

export function wrongCells(lay, guess) {
  const out = [];
  lay.cells.forEach((letter, i) => {
    if (letter && guess[i] && guess[i] !== EMPTY && guess[i] !== letter) out.push(i);
  });
  return out;
}

export function isSolved(lay, guess) {
  return lay.cells.length > 0 && lay.cells.every((letter, i) => !letter || guess[i] === letter);
}

export function entryFilled(entry, guess) {
  return entry.cells.every((i) => guess[i] && guess[i] !== EMPTY);
}

export function entryCorrect(lay, entry, guess) {
  return entry.cells.every((i) => guess[i] === lay.cells[i]);
}

const count = (n) => (Number.isFinite(n) && n > 0 ? Math.round(n) : 0);

export function normalizeState(lay, state) {
  const g = normalizeGuess(lay, state?.g);
  return { g, done: state?.d === 1 || isSolved(lay, g), t: count(state?.t), k: count(state?.k) };
}

export function done(def, state) {
  if (!state) return false;
  const lay = layoutFor(def);
  return lay.entries.length > 0 && normalizeState(lay, state).done;
}

export function shareText(partyName, ms, checks) {
  const parts = [`${partyName ? `${partyName} ` : ''}Crossword solved`];
  if (ms > 0) parts.push(`in ${clockTime(ms)}`);
  return `${parts.join(' ')}${checks ? ` (${checks} ${plural(checks, 'check')})` : ''}`;
}

export function summaryText(def, state) {
  if (!state) return '';
  const lay = layoutFor(def);
  const { g, done } = normalizeState(lay, state);
  if (done) return 'Done';
  const filled = filledCount(lay, g);
  return filled ? `${filled}/${letterTotal(lay)}` : '';
}

export function validateDef(def) {
  const words = wordsOf(def).filter(([answer, clue]) => answer || clue);
  const problems = [];
  const fromPack = packTotal(def, 'crossword');
  const total = words.length + fromPack;
  if (total < MIN_WORDS) problems.push(`Add at least ${MIN_WORDS} words (${total} so far).`);
  if (total > MAX_WORDS) problems.push(`Use at most ${MAX_WORDS} words.`);
  const seen = new Set();
  let shapeOk = true;
  words.forEach(([answer, clue], i) => {
    if (!answer) {
      problems.push(`Word ${i + 1} needs an answer.`);
      shapeOk = false;
      return;
    }
    if (!goodLength(answer)) {
      problems.push(`${answer} must be ${MIN_LEN} to ${MAX_LEN} letters.`);
      shapeOk = false;
    }
    if (!clue) problems.push(`Add a clue for ${answer}.`);
    else if (clue.length > MAX_CLUE) problems.push(`The clue for ${answer} is too long (max ${MAX_CLUE}).`);
    if (seen.has(answer)) problems.push(`${answer} is in the list twice.`);
    seen.add(answer);
  });
  if (shapeOk && !fromPack && words.length >= MIN_WORDS) {
    for (const w of layout(words).unplaced) problems.push(`${w.answer} does not cross any other word. Use words that share letters.`);
  }
  return problems;
}

export function cellLabel(lay, cell, dir, letter) {
  const entry = lay.entries[entryAt(lay, cell, dir)];
  const state = letter ? letter : 'empty';
  if (!entry) return `Square, ${state}`;
  return `${entry.number} ${entry.dir}, letter ${entry.cells.indexOf(cell) + 1}, ${state}`;
}

// Filled cells out of all letter cells; 1 exactly when done, never 1 while a letter is wrong.
export function progress(def, state) {
  if (!state) return 0;
  const lay = layoutFor(def);
  const total = letterTotal(lay);
  if (!total || !lay.entries.length) return 0;
  const { g, done } = normalizeState(lay, state);
  if (done) return 1;
  return Math.min(filledCount(lay, g) / total, 0.99);
}
