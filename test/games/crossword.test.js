import { test, eq } from '../harness.js';
import game from '../../js/games/crossword.js';
import {
  EMPTY,
  MAX_SIZE,
  cellLabel,
  done,
  entryCorrect,
  shareText,
  cleanAnswer,
  entriesAt,
  entryAt,
  filledCount,
  isSolved,
  layout,
  layoutFor,
  letterTotal,
  normalizeGuess,
  normalizeState,
  setLetter,
  summaryText,
  validateDef,
  wrongCells,
} from '../../js/games/crossword-logic.js';

const SAMPLE = [['CANDLE', 'It glows on a cake'], ['PARTY', 'A celebration'], ['BALLOON', 'Fill it with air'], ['DANCE', 'Move to the music'], ['GIFT', 'Wrapped surprise'], ['CAKE', 'Sweet treat with layers']];
const ANIMALS = ['ELEPHANT', 'GIRAFFE', 'ZEBRA', 'LION', 'TIGER', 'MONKEY', 'HIPPO', 'RHINO', 'CHEETAH', 'PENGUIN'].map((w) => [w, 'An animal']);
const STEP = { across: 1, down: null };

function read(lay, entry) {
  return entry.cells.map((i) => lay.cells[i]).join('');
}

// Every maximal run of 2+ letters in the grid, as text.
function runs(lay) {
  const out = [];
  const at = (r, c) => (r >= 0 && r < lay.rows && c >= 0 && c < lay.cols ? lay.cells[r * lay.cols + c] : null);
  for (let r = 0; r < lay.rows; r++) {
    for (let c = 0; c < lay.cols; c++) {
      if (!at(r, c)) continue;
      if (!at(r, c - 1) && at(r, c + 1)) {
        let s = '';
        for (let k = c; at(r, k); k++) s += at(r, k);
        out.push(s);
      }
      if (!at(r - 1, c) && at(r + 1, c)) {
        let s = '';
        for (let k = r; at(k, c); k++) s += at(k, c);
        out.push(s);
      }
    }
  }
  return out.sort();
}

function checkGrid(lay) {
  for (const e of lay.entries) {
    eq(read(lay, e), e.answer, `${e.answer} reads correctly`);
    const step = e.dir === 'across' ? STEP.across : lay.cols;
    e.cells.forEach((cell, k) => eq(cell, e.row * lay.cols + e.col + k * step, `${e.answer} cell ${k}`));
  }
  eq(runs(lay), lay.entries.map((e) => e.answer).sort(), 'no two words run together');
  eq(lay.rows <= MAX_SIZE && lay.cols <= MAX_SIZE, true, 'fits 15x15');
  for (let r = 0; r < lay.rows; r++) eq(lay.cells.slice(r * lay.cols, (r + 1) * lay.cols).some(Boolean), true, `row ${r} not empty`);
  for (let c = 0; c < lay.cols; c++) eq(lay.cells.some((x, i) => x && i % lay.cols === c), true, `col ${c} not empty`);
}

test('crossword: module identity', () => {
  eq([game.type, game.label, game.icon], ['crossword', 'Crossword', '✏️']);
  eq(game.blank(), { w: [] });
  eq(typeof game.help, 'string');
});

test('crossword: answers are cleaned', () => {
  eq(cleanAnswer('ice cream'), 'ICECREAM');
  eq(cleanAnswer("Rock 'n' Roll!"), 'ROCKNROLL');
  eq(cleanAnswer('Café'), 'CAFE');
  eq(cleanAnswer(null), '');
});

test('crossword: layout is deterministic', () => {
  eq(layout(SAMPLE), layout(SAMPLE.map((w) => [...w])));
  eq(layout(ANIMALS), layout(ANIMALS));
});

test('crossword: placed words read correctly and never touch side by side', () => {
  for (const words of [SAMPLE, ANIMALS]) {
    const lay = layout(words);
    eq(lay.unplaced, [], 'all placed');
    eq(lay.entries.length, words.length);
    checkGrid(lay);
  }
});

test('crossword: crossings share letters and every word crosses another', () => {
  const lay = layout(SAMPLE);
  for (const e of lay.entries) {
    const crossing = e.cells.filter((cell) => lay.entries.some((o) => o !== e && o.cells.includes(cell)));
    eq(crossing.length > 0, true, `${e.answer} crosses`);
    for (const cell of crossing) {
      const other = lay.entries.find((o) => o !== e && o.cells.includes(cell));
      eq(other.dir !== e.dir, true);
      eq(other.answer[other.cells.indexOf(cell)], e.answer[e.cells.indexOf(cell)]);
    }
  }
});

test('crossword: the longest word goes in first and numbering is in reading order', () => {
  const lay = layout([['CAT', 'c'], ['TACOS', 't'], ['SOCK', 's']]);
  eq(lay.entries.map((e) => e.answer).includes('TACOS'), true);
  const starts = [...new Set(lay.entries.map((e) => e.cells[0]))].sort((a, b) => a - b);
  for (const e of lay.entries) eq(e.number, starts.indexOf(e.cells[0]) + 1);
  eq(lay.entries.map((e) => e.dir), [...lay.entries.filter((e) => e.dir === 'across'), ...lay.entries.filter((e) => e.dir === 'down')].map((e) => e.dir));
});

test('crossword: words that cannot cross are reported unplaced', () => {
  const lay = layout([['APPLE', 'a'], ['PEAR', 'p'], ['XYZ', 'x'], ['Q', 'too short']]);
  eq(lay.unplaced.map((w) => w.answer), ['XYZ', 'Q']);
  eq(lay.unplaced.map((w) => w.index), [2, 3]);
  checkGrid(lay);
  eq(layout([]), { rows: 0, cols: 0, cells: [], entries: [], unplaced: [] });
});

test('crossword: entries at a cell', () => {
  const lay = layout(SAMPLE);
  const across = lay.entries.findIndex((e) => e.dir === 'across');
  const e = lay.entries[across];
  eq(entriesAt(lay, e.cells[0]).across, across);
  eq(entryAt(lay, e.cells[0], 'across'), across);
  const crossing = lay.entries.find((o) => o.dir === 'down' && o.cells.some((c) => e.cells.includes(c)));
  const cell = crossing.cells.find((c) => e.cells.includes(c));
  eq(entryAt(lay, cell, 'down'), lay.entries.indexOf(crossing));
});

test('crossword: guesses, checking and solving', () => {
  const lay = layout(SAMPLE);
  const total = letterTotal(lay);
  let g = normalizeGuess(lay, null);
  eq(g.length, lay.cells.length);
  eq(filledCount(lay, g), 0);
  const first = lay.cells.findIndex(Boolean);
  g = setLetter(g, first, 'q');
  eq(g[first], 'Q');
  eq(filledCount(lay, g), 1);
  eq(wrongCells(lay, g), lay.cells[first] === 'Q' ? [] : [first]);
  const answer = lay.cells.map((x) => x ?? EMPTY).join('');
  eq(isSolved(lay, g), false);
  eq(isSolved(lay, answer), true);
  eq(filledCount(lay, answer), total);
  eq(normalizeGuess(lay, answer.toLowerCase()), answer);
  eq(normalizeState(lay, { g: answer }).done, true);
  eq(normalizeGuess(lay, 'x'.repeat(lay.cells.length)).split('').filter((c) => c === 'X').length, total);
});

test('crossword: summary', () => {
  const def = { w: SAMPLE };
  const lay = layout(SAMPLE);
  eq(summaryText(def, null), '');
  eq(summaryText(def, { g: '' }), '');
  const first = lay.cells.findIndex(Boolean);
  eq(summaryText(def, { g: setLetter(normalizeGuess(lay, ''), first, 'A') }), `1/${letterTotal(lay)}`);
  eq(summaryText(def, { g: '', d: 1 }), 'Done');
  eq(game.summary(def, { g: lay.cells.map((x) => x ?? ' ').join('') }), 'Done');
});

test('crossword: validate', () => {
  eq(validateDef({ w: SAMPLE }), []);
  eq(game.validate({ w: [] }), ['Add at least 3 words (0 so far).']);
  eq(validateDef({ w: [['CAT', 'c'], ['TOP', 't']] }), ['Add at least 3 words (2 so far).']);
  eq(validateDef({ w: [['CAT', 'c'], ['TOP', 't'], ['PAT', '']] }), ['Add a clue for PAT.']);
  eq(validateDef({ w: [['CAT', 'c'], ['TOP', 't'], ['', 'clue only']] }), ['Word 3 needs an answer.']);
  eq(validateDef({ w: [['CAT', 'c'], ['TOP', 't'], ['A', 'a']] }), ['A must be 2 to 15 letters.']);
  eq(validateDef({ w: [['CAT', 'c'], ['TOP', 't'], ['ABCDEFGHIJKLMNOP', 'long']] }), ['ABCDEFGHIJKLMNOP must be 2 to 15 letters.']);
  eq(validateDef({ w: [['CAT', 'c'], ['TOP', 't'], ['ZZZ', 'z']] }), ['ZZZ does not cross any other word. Use words that share letters.']);
  eq(validateDef({ w: [['CAT', 'c'], ['TOP', 't'], ['CAT', 'again']] }), ['CAT is in the list twice.']);
  eq(validateDef({ w: [['CAT', 'c'], ['TOP', 't'], ['PAT', 'x'.repeat(81)]] }), ['The clue for PAT is too long (max 80).']);
  eq(validateDef({ w: [['ice cream', 'Cold treat'], ['CONE', 'Holds it'], ['MINT', 'A flavour']] }), []);
});

test('crossword: cell labels name the clue and position', () => {
  const lay = layout(SAMPLE);
  const e = lay.entries[0];
  const [first, second] = e.cells;
  eq(cellLabel(lay, first, e.dir, ''), `${e.number} ${e.dir}, letter 1, empty`);
  eq(cellLabel(lay, second, e.dir, 'A'), `${e.number} ${e.dir}, letter 2, A`);
});

test('crossword: done, entryCorrect, time and checks stay optional', () => {
  const def = { w: SAMPLE };
  const lay = layout(SAMPLE);
  const solved = lay.cells.map((c) => c || EMPTY).join('');
  eq(done(def, null), false);
  eq(done(def, { g: solved }), true);
  eq(done(def, { g: EMPTY.repeat(solved.length) }), false);
  eq(done({ w: [] }, { d: 1 }), false);
  const s = normalizeState(lay, { g: solved, t: 61000.4, k: 2 });
  eq([s.t, s.k], [61000, 2]);
  eq([normalizeState(lay, { g: solved }).t, normalizeState(lay, { g: solved, t: -5, k: 'x' }).k], [0, 0]);
  const first = lay.entries[0];
  eq(entryCorrect(lay, first, solved), true);
  eq(entryCorrect(lay, first, EMPTY.repeat(solved.length)), false);
});

test('crossword: shareText', () => {
  eq(shareText('Ann', 125000, 0), 'Ann Crossword solved in 2:05');
  eq(shareText('', 0, 1), 'Crossword solved (1 check)');
  eq(shareText('Ann', 61000, 3), 'Ann Crossword solved in 1:01 (3 checks)');
});

test('crossword: progress is 0 with no state, partial mid-game, 1 exactly when done', () => {
  const def = { w: SAMPLE };
  const lay = layoutFor(def);
  const first = lay.cells.findIndex(Boolean);
  const partial = { g: setLetter(normalizeGuess(lay, ''), first, 'A') };
  const answer = { g: lay.cells.map((x) => x ?? ' ').join('') };
  eq(game.progress(def, null), 0);
  eq([game.progress(def, partial), game.done(def, partial)], [1 / letterTotal(lay), false]);
  eq([game.progress(def, answer), game.done(def, answer)], [1, true]);
  const wrong = { g: lay.cells.map((x) => (x ? (x === 'A' ? 'B' : 'A') : ' ')).join('') };
  eq(game.progress(def, wrong) < 1, true);
});

test('crossword: validate counts pack words', () => {
  eq(game.validate({ w: [], k: [1, 12, 500] }), []);
  eq(game.validate({ w: [] }), ['Add at least 3 words (0 so far).']);
  eq(game.validate({ w: [['CAT', 'c']], k: [1, 2, 500] }), []);
  eq(game.validate({ w: [['CAT', 'c']], k: [1, 1, 500] }), ['Add at least 3 words (2 so far).']);
  eq(game.validate({ w: [], k: [1, 31, 500] }), ['Use at most 30 words.']);
  eq(game.validate({ w: [['CAT', 'c'], ['TOP', 't'], ['PAT', '']], k: [1, 12, 500] }), ['Add a clue for PAT.']);
  eq(game.validate({ w: [['CAT', 'c'], ['A', 'a']], k: [1, 12, 500] }), ['A must be 2 to 15 letters.']);
  eq(game.validate({ w: [['CAT', 'c'], ['TOP', 't'], ['ZZZ', 'z']], k: [1, 12, 500] }), []);
  eq(game.validate({ w: [['CAT', 'c'], ['TOP', 't'], ['ZZZ', 'z']] }).length, 1);
});
