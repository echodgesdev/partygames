import { classes, cls, div, li, p, span, ul } from '../core/dom.js';
import { feel } from '../data/juice.js';
import { TIMING } from '../core/feel.js';
import { endGame, liveRegion, shake } from '../ui/game-kit.js';
import { clockTime } from '../core/time.js';
import { evt, keys } from '../core/events.js';
import { packPicker } from './pack-picker.js';
import { listEditor } from '../ui/list-editor.js';
import { choiceToggle, labeledField } from '../ui/rows.js';
import {
  MAX_WORDS,
  SIZES,
  addFound,
  buildGrid,
  cellName,
  defFrom,
  done as isDone,
  foundFrom,
  gridSeed,
  isHard,
  lineCells,
  matchSelection,
  normWord,
  shareText,
  sizeOf,
  summaryText,
  timeFrom,
  validateDef,
  wordsOf,
  progress,
} from './wordsearch-logic.js';

const COLORS = 5;
const NO_CELL = -1;
const DRAW_CLASS = 'wordsearch-draw';
const DRAW_GRACE_MS = 80;

const STR = {
  placeholder: 'A word to hide',
  add: 'Add Word',
  hint: 'Words are hidden in a letter grid. Easy hides them left to right and top to bottom. Hard also hides them diagonally and backwards. Letters A to Z only, 3 or more letters. Everyone sees the same grid. Guests drag across a word, or tap its first and last letter. With a keyboard, use the arrow keys and press Enter on the first and last letter.',
  sizeLabel: 'Grid Size',
  size: (n) => `${n}×${n}`,
  sizeTitle: (n) => `${n} by ${n} grid`,
  modeLabel: 'Difficulty',
  easy: 'Easy',
  easyTitle: 'Left to right and top to bottom',
  hard: 'Hard',
  hardTitle: 'Diagonals and backwards too',
  count: (n) => `${n} ${n === 1 ? 'word' : 'words'}`,
  found: (n, total) => `${n} of ${total} found`,
  cheer: 'You Found Every Word!',
  statWords: 'Words Found',
  statTime: 'Time',
  empty: 'This word search has no words yet.',
  gridLabel: 'Word search grid',
  keyList: 'Words',
  boardHelp: 'Word search grid. Use the arrow keys to move, Enter to mark the first and last letter of a word, Escape to clear.',
  wordFound: (word) => `Word found: ${word}`,
  startSet: (name) => `Start: ${name}`,
  noWord: 'No word there',
  foundSuffix: ', found',
  allFound: 'You found every word!',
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
  let k = Array.isArray(def?.k) ? def.k : null;
  const box = div('stack tight');
  const status = div('status');
  const emit = () => onChange(defFrom(words, n, hard, k));

  function refresh() {
    status.textContent = STR.count(words.length);
  }

  const picker = packPicker({
    type: 'wordsearch',
    value: k,
    max: MAX_WORDS - words.length,
    step: 1,
    start: 10,
    onChange: (next) => {
      k = next;
      emit();
    },
  });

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
    picker.el,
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
        picker.setMax(MAX_WORDS - words.length);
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
    const cell = span({ class: 'wordsearch-cell', 'aria-hidden': 'true' }, letter);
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
    item.append(span('sr-only'));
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
  let cursor = 0;
  let spent = timeFrom(ctx.state);
  let since = 0;
  let resultEl = null;
  let winning = false; // true only while the finding move draws the card, so a re-render never celebrates
  let drawIndex = -1;
  let drawUntil = 0;

  const status = div({ class: 'wordsearch-status', role: 'status' });
  const live = liveRegion();
  const { board, cells } = buildCells(grid, n);
  const { list, items } = wordList(grid, words);

  function render() {
    paintFound(cells, grid, found);
    draw();
    for (const c of selection) cells[c].classList.add('wordsearch-sel');
    cells[cursor].classList.add('wordsearch-cursor');
    for (const [index, item] of items) {
      item.classList.toggle(cls.done, found.includes(index));
      item.lastChild.textContent = found.includes(index) ? STR.foundSuffix : '';
    }
    const count = STR.found(found.length, total);
    if (status.textContent !== count) status.textContent = count;
    if (found.length >= total && !resultEl) {
      resultEl = resultsPanel(winning);
      board.after(resultEl);
    }
  }

  function elapsed() {
    return spent + (since ? Date.now() - since : 0);
  }

  function resultsPanel(win) {
    const stats = [{ label: STR.statWords, value: total }];
    if (spent > 0) stats.push({ label: STR.statTime, value: clockTime(spent) });
    return endGame({
      win,
      glyph: '🔍',
      title: STR.cheer,
      sub: ctx.partyName ?? '',
      stats,
      share: { title: `${ctx.partyName ? `${ctx.partyName} ` : ''}Word Search`, text: shareText(ctx.partyName ?? '', total, spent) },
    });
  }

  function draw() {
    if (Date.now() > drawUntil) return;
    const entry = grid.placed.find((x) => x.index === drawIndex);
    entry.cells.forEach((c, at) => {
      cells[c].style.setProperty('--draw-delay', `${at * TIMING.stagger}ms`);
      cells[c].classList.add(DRAW_CLASS);
    });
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

  function nameOf(cell) {
    return cellName(n, cell, grid.cells[cell]);
  }

  function attempt(a, b) {
    const index = matchSelection(grid.placed, a, b);
    if (index < 0) {
      if (a !== b) {
        feel('bad');
        shake(board);
        live.say(STR.noWord);
      }
      return false;
    }
    if (found.includes(index)) return false;
    found = addFound(found, index);
    if (found.length >= total) {
      spent = Math.round(elapsed());
      since = 0;
    }
    const ms = Math.round(elapsed());
    ctx.save(ms ? { f: found, t: ms } : { f: found });
    feel('good');
    live.say(found.length >= total ? `${STR.wordFound(words[index])}. ${STR.allFound}` : STR.wordFound(words[index]));
    selection = [];
    drawIndex = index;
    drawUntil = Date.now() + DRAW_GRACE_MS;
    winning = found.length >= total;
    render();
    winning = false;
    return true;
  }

  const onDown = (e) => {
    down = cellAt(e);
    if (down === NO_CELL) return;
    if (!since && found.length < total) since = Date.now();
    feel('tap');
    cursor = down;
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

  const onKey = (e) => {
    const move = { [keys.arrowLeft]: [0, -1], [keys.arrowRight]: [0, 1], [keys.arrowUp]: [-1, 0], [keys.arrowDown]: [1, 0] }[e.key];
    if (move) {
      e.preventDefault();
      const row = Math.floor(cursor / n) + move[0];
      const col = (cursor % n) + move[1];
      if (row < 0 || row >= n || col < 0 || col >= n) return;
      cursor = row * n + col;
      show(tapStart, tapStart === NO_CELL ? NO_CELL : cursor);
      live.say(nameOf(cursor));
    } else if (e.key === keys.enter || e.key === keys.space) {
      e.preventDefault();
      if (tapStart === NO_CELL || tapStart === cursor) {
        tapStart = tapStart === cursor ? NO_CELL : cursor;
        show(tapStart, tapStart);
        if (tapStart !== NO_CELL) live.say(STR.startSet(nameOf(cursor)));
      } else {
        const ok = attempt(tapStart, cursor);
        tapStart = ok ? NO_CELL : cursor;
        if (!ok) live.say(`${STR.noWord}. ${STR.startSet(nameOf(cursor))}`);
        show(tapStart, tapStart);
      }
    } else if (e.key === keys.escape && tapStart !== NO_CELL) {
      e.preventDefault();
      tapStart = NO_CELL;
      show(NO_CELL, NO_CELL);
    }
  };

  board.setAttribute('role', 'application');
  board.setAttribute('aria-label', STR.boardHelp);
  board.tabIndex = 0;
  board.addEventListener(evt.keydown, onKey);
  board.addEventListener(evt.pointerdown, onDown);
  board.addEventListener(evt.pointermove, onMove);
  board.addEventListener(evt.pointerup, onUp);
  board.addEventListener(evt.pointercancel, onCancel);

  box.append(status, live.el, board, list);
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
  done: isDone,
  progress,
};
