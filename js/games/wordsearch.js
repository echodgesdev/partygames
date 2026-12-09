import { classes, cls, div, li, p, span, ul } from '../core/dom.js';
import { celebrate } from '../data/juice.js';
import { evt } from '../core/events.js';
import { listEditor } from '../components/list-editor.js';
import { choiceToggle, labeledField } from '../components/rows.js';
import {
  MAX_WORDS,
  SIZES,
  addFound,
  buildGrid,
  defFrom,
  foundFrom,
  gridSeed,
  isHard,
  lineCells,
  matchSelection,
  normWord,
  sizeOf,
  summaryText,
  validateDef,
  wordsOf,
} from './wordsearch-logic.js';

const COLORS = 5;
const NO_CELL = -1;

const STR = {
  placeholder: 'A word to hide',
  add: 'Add word',
  hint: 'Words are hidden in a letter grid. Easy hides them left to right and top to bottom. Hard also hides them diagonally and backwards. Letters A to Z only, 3 or more letters. Everyone sees the same grid. Guests drag across a word, or tap its first and last letter.',
  sizeLabel: 'Grid size',
  size: (n) => `${n}×${n}`,
  sizeTitle: (n) => `${n} by ${n} grid`,
  modeLabel: 'Difficulty',
  easy: 'Easy',
  easyTitle: 'Left to right and top to bottom',
  hard: 'Hard',
  hardTitle: 'Diagonals and backwards too',
  count: (n) => `${n} ${n === 1 ? 'word' : 'words'}`,
  found: (n, total) => `${n} of ${total} found`,
  cheer: 'You found every word! 🎉',
  empty: 'This word search has no words yet.',
  gridLabel: 'Word search grid',
  keyList: 'Words',
};

function blank() {
  return { w: [] };
}

function validate(def) {
  return validateDef(def);
}

function editor(def, onChange) {
  let words = wordsOf(def);
  let n = sizeOf(def);
  let hard = isHard(def);
  const box = div('stack tight');
  const status = div('status');
  const emit = () => onChange(defFrom(words, n, hard));

  function refresh() {
    status.textContent = STR.count(words.length);
  }

  const sizes = choiceToggle(
    SIZES.map((size) => ({ id: size, label: STR.size(size), title: STR.sizeTitle(size) })),
    n,
    (size) => {
      if (size === n) return;
      n = size;
      emit();
    },
  );
  const modes = choiceToggle(
    [
      { id: 0, label: STR.easy, title: STR.easyTitle },
      { id: 1, label: STR.hard, title: STR.hardTitle },
    ],
    hard ? 1 : 0,
    (mode) => {
      if ((mode === 1) === hard) return;
      hard = mode === 1;
      emit();
    },
  );

  box.append(
    labeledField(STR.sizeLabel, sizes),
    labeledField(STR.modeLabel, modes),
    status,
    listEditor({
      items: words,
      placeholder: STR.placeholder,
      addLabel: STR.add,
      maxLength: Math.max(...SIZES) + 3,
      maxItems: MAX_WORDS + 10,
      onChange: (items) => {
        words = items.map(normWord).filter(Boolean);
        refresh();
        emit();
      },
    }),
  );
  refresh();
  return box;
}

function colorOf(index) {
  return `wordsearch-c${index % COLORS}`;
}

function buildCells(grid, n) {
  const board = div({ class: 'wordsearch-grid', style: `--wordsearch-n: ${n}`, role: 'img', 'aria-label': STR.gridLabel });
  const cells = grid.cells.map((letter) => {
    const cell = span('wordsearch-cell', letter);
    board.append(cell);
    return cell;
  });
  return { board, cells };
}

function paintFound(cells, grid, found) {
  cells.forEach((cell) => {
    cell.className = 'wordsearch-cell';
  });
  for (const entry of grid.placed) {
    if (!found.includes(entry.index)) continue;
    for (const c of entry.cells) cells[c].className = classes('wordsearch-cell', 'wordsearch-hit', colorOf(entry.index));
  }
}

function wordList(grid, words) {
  const list = ul('wordsearch-words');
  const items = new Map();
  for (const entry of grid.placed) {
    const item = li(classes('wordsearch-word', colorOf(entry.index)), words[entry.index]);
    list.append(item);
    items.set(entry.index, item);
  }
  return { list, items };
}

function setup(ctx) {
  const words = wordsOf(ctx.def);
  const n = sizeOf(ctx.def);
  const grid = buildGrid(words, n, isHard(ctx.def), gridSeed(ctx.gameId, words));
  return { words, n, grid };
}

function play(root, ctx) {
  const { words, n, grid } = setup(ctx);
  const box = div('wordsearch-box');
  if (!grid.placed.length) {
    box.append(p('muted', STR.empty));
    root.replaceChildren(box);
    return () => {};
  }

  const total = grid.placed.length;
  const placedIndexes = new Set(grid.placed.map((entry) => entry.index));
  let found = foundFrom(ctx.state, words.length).filter((i) => placedIndexes.has(i));
  let selection = [];
  let tapStart = NO_CELL;
  let down = NO_CELL;
  let moved = false;

  const status = div({ class: 'wordsearch-status', role: 'status' });
  const cheer = p('wordsearch-cheer', STR.cheer);
  const { board, cells } = buildCells(grid, n);
  const { list, items } = wordList(grid, words);

  function render() {
    paintFound(cells, grid, found);
    for (const c of selection) cells[c].classList.add('wordsearch-sel');
    for (const [index, item] of items) item.classList.toggle(cls.done, found.includes(index));
    status.textContent = STR.found(found.length, total);
    cheer.hidden = found.length < total;
  }

  function cellAt(e) {
    const rect = board.getBoundingClientRect();
    const col = Math.floor(((e.clientX - rect.left) / rect.width) * n);
    const row = Math.floor(((e.clientY - rect.top) / rect.height) * n);
    if (col < 0 || col >= n || row < 0 || row >= n) return NO_CELL;
    return row * n + col;
  }

  function show(a, b) {
    selection = a === NO_CELL ? [] : (lineCells(n, a, b) ?? [a]);
    render();
  }

  function attempt(a, b) {
    const index = matchSelection(grid.placed, a, b);
    if (index < 0 || found.includes(index)) return false;
    found = addFound(found, index);
    ctx.save({ f: found });
    if (found.length >= total) celebrate();
    return true;
  }

  const onDown = (e) => {
    down = cellAt(e);
    if (down === NO_CELL) return;
    moved = false;
    try { board.setPointerCapture(e.pointerId); } catch { /* best effort */ }
    show(tapStart === NO_CELL ? down : tapStart, down);
  };

  const onMove = (e) => {
    if (down === NO_CELL) return;
    const cur = cellAt(e);
    if (cur === NO_CELL) return;
    if (cur !== down) moved = true;
    if (moved) show(down, cur);
  };

  const onUp = (e) => {
    if (down === NO_CELL) return;
    const end = cellAt(e);
    const start = down;
    down = NO_CELL;
    if (moved) {
      tapStart = NO_CELL;
      if (end !== NO_CELL) attempt(start, end);
    } else if (tapStart === NO_CELL || tapStart === start) {
      tapStart = tapStart === start ? NO_CELL : start;
    } else {
      const ok = attempt(tapStart, start);
      tapStart = ok ? NO_CELL : start;
    }
    show(tapStart, tapStart);
  };

  const onCancel = () => {
    down = NO_CELL;
    tapStart = NO_CELL;
    show(NO_CELL, NO_CELL);
  };

  board.addEventListener(evt.pointerdown, onDown);
  board.addEventListener(evt.pointermove, onMove);
  board.addEventListener(evt.pointerup, onUp);
  board.addEventListener(evt.pointercancel, onCancel);

  box.append(status, board, cheer, list);
  root.replaceChildren(box);
  render();
  return () => {};
}

function answerKey(def, ctx) {
  const { words, n, grid } = setup({ def, gameId: ctx?.gameId ?? '' });
  if (!grid.placed.length) return null;
  const box = div('wordsearch-box wordsearch-key');
  const { board, cells } = buildCells(grid, n);
  paintFound(cells, grid, grid.placed.map((entry) => entry.index));
  box.append(board, wordList(grid, words).list);
  return box;
}

function summary(def, state) {
  return summaryText(def, state);
}

export default {
  type: 'wordsearch',
  label: 'Word Search',
  help: STR.hint,
  icon: '🔍',
  blank,
  validate,
  editor,
  play,
  answerKey,
  summary,
};
