import { randomInt } from '../core/math.js';

export const SIZES = Object.freeze([3, 5, 7]);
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
    const next = options[randomInt(options.length)];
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
