import { randomItem, plural } from '../core/math.js';
import { clockTime } from '../core/time.js';

export const SIZES = Object.freeze([3, 4, 5, 6, 7]);
const SHUFFLE_FACTOR = 8;

export function solvedBoard(size) {
  return Array.from({ length: size * size }, (_, i) => i);
}

export function isSolved(board) {
  return board.every((v, i) => v === i);
}

export function blankIndex(board) {
  return board.indexOf(board.length - 1);
}

function neighbours(index, size) {
  const row = Math.floor(index / size);
  const col = index % size;
  const out = [];
  if (row > 0) out.push(index - size);
  if (row < size - 1) out.push(index + size);
  if (col > 0) out.push(index - 1);
  if (col < size - 1) out.push(index + 1);
  return out;
}

function swap(board, a, b) {
  [board[a], board[b]] = [board[b], board[a]];
}

export function shuffleBoard(size) {
  const board = solvedBoard(size);
  let blank = board.length - 1;
  let previous = -1;
  const total = size * size * SHUFFLE_FACTOR;
  for (let step = 0; step < total || isSolved(board); step++) {
    const options = neighbours(blank, size).filter((i) => i !== previous);
    const next = randomItem(options);
    swap(board, blank, next);
    previous = blank;
    blank = next;
  }
  return board;
}

export function canMove(board, size, index) {
  const blank = blankIndex(board);
  if (index === blank || index < 0 || index >= board.length) return false;
  return Math.floor(index / size) === Math.floor(blank / size) || index % size === blank % size;
}

// Slides every tile between the tapped one and the blank towards the blank. Returns a new board, or null.
export function move(board, size, index) {
  if (!canMove(board, size, index)) return null;
  const out = [...board];
  let blank = blankIndex(out);
  const step = Math.floor(index / size) === Math.floor(blank / size) ? Math.sign(index - blank) : Math.sign(index - blank) * size;
  while (blank !== index) {
    swap(out, blank, blank + step);
    blank += step;
  }
  return out;
}

export function isPermutation(board, size) {
  if (!Array.isArray(board) || board.length !== size * size) return false;
  const seen = new Set(board);
  return seen.size === board.length && board.every((v) => Number.isInteger(v) && v >= 0 && v < board.length);
}

export function isSolvable(board, size) {
  const tiles = board.filter((v) => v !== board.length - 1);
  let inversions = 0;
  for (let i = 0; i < tiles.length; i++) {
    for (let j = i + 1; j < tiles.length; j++) if (tiles[i] > tiles[j]) inversions++;
  }
  if (size % 2 === 1) return inversions % 2 === 0;
  const rowFromBottom = size - Math.floor(blankIndex(board) / size);
  return (inversions + rowFromBottom) % 2 === 1;
}

export function isValidBoard(board, size) {
  return isPermutation(board, size) && isSolvable(board, size);
}

// Where tile (col, row) sits inside a picture of w x h that is centre-cropped to a square, as percentages for
// CSS background-size / background-position on a tile-sized box.
export function tileBackground(size, w, h, col, row) {
  const side = Math.min(w, h);
  const wTiles = (size * w) / side;
  const hTiles = (size * h) / side;
  const place = (index, tiles) => ((index + (tiles - size) / 2) / (tiles - 1)) * 100;
  return { width: wTiles * 100, height: hTiles * 100, x: place(col, wTiles), y: place(row, hTiles) };
}

// Public-domain artworks (CC0, Art Institute of Chicago; credits in README.md), stored as img/puzzles/<name>.jpg.
export const BUILT_INS = Object.freeze([
  { name: 'fireworks', label: 'Fireworks', w: 843, h: 1235 },
  { name: 'picnic', label: 'Picnic', w: 843, h: 565 },
  { name: 'wave', label: 'Great Wave', w: 843, h: 578 },
  { name: 'lilies', label: 'Water Lilies', w: 843, h: 750 },
  { name: 'bedroom', label: 'Bedroom', w: 843, h: 660 },
  { name: 'snow', label: 'Snow', w: 843, h: 545 },
]);
const BUILT_IN_PREFIX = '@';
const HTTP_URL = /^https?:\/\/\S+$/i;

export function builtIn(picture) {
  if (typeof picture !== 'string' || !picture.startsWith(BUILT_IN_PREFIX)) return null;
  return BUILT_INS.find((b) => b.name === picture.slice(1)) ?? null;
}

export function isPicture(picture) {
  return typeof picture === 'string' && (Boolean(builtIn(picture)) || HTTP_URL.test(picture.trim()));
}

export function pictureUrl(picture) {
  const found = builtIn(picture);
  return found ? new URL(`../../img/puzzles/${found.name}.jpg`, import.meta.url).href : picture;
}

export function builtInRef(name) {
  return BUILT_IN_PREFIX + name;
}

export function tileLabel(board, size, value) {
  const index = board.indexOf(value);
  const place = `row ${Math.floor(index / size) + 1}, column ${(index % size) + 1}`;
  return `Tile ${value + 1}, ${place}${canMove(board, size, index) ? ', can move' : ''}`;
}

const DONE_AT = 3;

export function done(def, state) {
  const count = def?.p?.length ?? 0;
  if (!count || !Array.isArray(state?.s) || state.s.length !== count) return false;
  return state.s.every((e) => Array.isArray(e) && e[DONE_AT] === 1);
}

export function shareText(partyName, puzzles, moves, ms) {
  const head = `${partyName ? `${partyName} ` : ''}Puzzle Slider`;
  const what = puzzles === 1 ? 'solved' : `${puzzles} puzzles solved`;
  return `${head}: ${what} in ${moves} ${plural(moves, 'move')}, ${clockTime(ms)}`;
}

// Puzzles solved out of all puzzles; 1 exactly when done.
export function progress(def, state) {
  const count = Array.isArray(def?.p) ? def.p.length : 0;
  if (!count || !Array.isArray(state?.s) || state.s.length !== count) return 0;
  return state.s.filter((e) => Array.isArray(e) && e[DONE_AT] === 1).length / count;
}

export const NO_VIEW = -1;

function emptyEntry() {
  return { tiles: null, moves: 0, ms: 0, done: false, bm: 0, bt: 0 };
}

function count(n) {
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

// Reads saved play state for the puzzle rows [[picture, size], ...] into { open, numbers, entries }.
// Any input is safe: anything that does not fit the rows gives a fresh model.
export function readState(saved, rows) {
  const fresh = () => ({ open: NO_VIEW, numbers: false, entries: rows.map(emptyEntry) });
  if (!saved || typeof saved !== 'object' || !Array.isArray(saved.s) || saved.s.length !== rows.length) return fresh();
  const entries = [];
  for (let i = 0; i < rows.length; i++) {
    const [tiles, moves, ms, done, bm, bt] = Array.isArray(saved.s[i]) ? saved.s[i] : [];
    const numbers = [moves, ms, bm, bt].map(count);
    if (numbers.includes(null)) return fresh();
    if (tiles !== 0 && !isValidBoard(tiles, rows[i]?.[1])) return fresh();
    const entry = { tiles: tiles || null, moves: numbers[0], ms: numbers[1], done: done === 1, bm: numbers[2], bt: numbers[3] };
    if (entry.tiles && isSolved(entry.tiles) && !entry.done) return fresh();
    entries.push(entry);
  }
  const open = Number.isInteger(saved.o) && saved.o >= 0 && saved.o < rows.length ? saved.o : NO_VIEW;
  return { open, numbers: saved.n === 1, entries };
}
