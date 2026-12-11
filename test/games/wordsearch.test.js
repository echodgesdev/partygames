import { test, eq } from '../harness.js';
import game from '../../js/games/wordsearch.js';
import {
  addFound,
  buildGrid,
  cellName,
  done,
  shareText,
  timeFrom,
  defFrom,
  foundFrom,
  gridSeed,
  lineCells,
  matchSelection,
  sizeOf,
  summaryText,
  validateDef,
} from '../../js/games/wordsearch-logic.js';

const WORDS = ['PARTY', 'CAKE', 'BALLOON', 'MUSIC', 'DANCE', 'GIFT', 'CANDLE', 'CONFETTI'];

test('wordsearch: module identity', () => {
  eq([game.type, game.label, game.icon], ['wordsearch', 'Word Search', '🔍']);
  eq(game.blank(), { w: [] });
});

test('wordsearch: size and def helpers store no defaults', () => {
  eq(sizeOf({}), 10);
  eq(sizeOf({ n: 12 }), 12);
  eq(sizeOf({ n: 9 }), 10);
  eq(defFrom(['A'], 10, false), { w: ['A'] });
  eq(defFrom(['A'], 8, true), { w: ['A'], n: 8, d: 1 });
});

test('wordsearch: same seed gives the same grid, other seeds differ', () => {
  const a = buildGrid(WORDS, 10, true, gridSeed('g1', WORDS));
  eq(buildGrid(WORDS, 10, true, gridSeed('g1', WORDS)), a);
  eq(JSON.stringify(buildGrid(WORDS, 10, true, gridSeed('g2', WORDS))) === JSON.stringify(a), false);
});

test('wordsearch: every placed word reads correctly along its cells', () => {
  for (const hard of [false, true]) {
    for (const n of [8, 10, 12, 15]) {
      const grid = buildGrid(WORDS, n, hard, `s${n}${hard}`);
      eq(grid.cells.length, n * n);
      eq(grid.placed.length + grid.unplaced.length, WORDS.length);
      eq(grid.cells.every((c) => /^[A-Z]$/.test(c)), true);
      for (const entry of grid.placed) {
        eq(entry.cells.map((c) => grid.cells[c]).join(''), entry.word);
        eq(entry.word, WORDS[entry.index]);
        eq(entry.start, entry.cells[0]);
      }
    }
  }
});

test('wordsearch: all words fit on a 10x10', () => {
  eq(buildGrid(WORDS, 10, false, 'x').unplaced, []);
  eq(buildGrid(WORDS, 10, true, 'x').unplaced, []);
});

test('wordsearch: easy mode only goes right or down', () => {
  const grid = buildGrid(WORDS, 10, false, 'easy');
  for (const entry of grid.placed) {
    eq(entry.dir[0] >= 0 && entry.dir[1] >= 0 && entry.dir[0] + entry.dir[1] === 1, true);
  }
});

test('wordsearch: hard mode uses more than right and down over several grids', () => {
  const dirs = new Set();
  for (let i = 0; i < 6; i++) for (const e of buildGrid(WORDS, 10, true, `h${i}`).placed) dirs.add(e.dir.join(','));
  eq(dirs.size > 2, true);
});

test('wordsearch: a word that cannot fit is reported', () => {
  eq(buildGrid(['AAAAAAAAAAAA'], 8, false, 'z').unplaced, ['AAAAAAAAAAAA']);
});

test('wordsearch: lineCells', () => {
  eq(lineCells(10, 0, 3), [0, 1, 2, 3]);
  eq(lineCells(10, 23, 3), [23, 13, 3]);
  eq(lineCells(10, 0, 22), [0, 11, 22]);
  eq(lineCells(10, 5, 5), [5]);
  eq(lineCells(10, 0, 21), null);
});

test('wordsearch: selection matches in both directions', () => {
  const grid = buildGrid(WORDS, 10, true, 'm');
  for (const entry of grid.placed) {
    const last = entry.cells[entry.cells.length - 1];
    eq(matchSelection(grid.placed, entry.cells[0], last), entry.index);
    eq(matchSelection(grid.placed, last, entry.cells[0]), entry.index);
  }
  eq(matchSelection(grid.placed, 0, 0), -1);
  eq(matchSelection(grid.placed, grid.placed[0].cells[0], grid.placed[0].cells[1]), -1);
});

test('wordsearch: found state is cleaned', () => {
  eq(foundFrom({ f: [2, 2, 9, -1, 0, 'x'] }, 3), [0, 2]);
  eq(foundFrom(null, 3), []);
  eq(addFound([0, 2], 1), [0, 1, 2]);
  eq(addFound([0], 0), [0]);
});

test('wordsearch: validate', () => {
  eq(validateDef({ w: WORDS }), []);
  eq(validateDef({ w: ['CAT', 'DOG'] }).length, 1);
  eq(validateDef({ w: ['CAT', 'DOG', 'AB'] }).length, 1);
  eq(validateDef({ w: ['CAT', 'DOG', 'ELEPHANTS'], n: 8 }).length, 1);
  eq(validateDef({ w: ['CAT', 'DOG', 'C4T'] }).length, 1);
  eq(validateDef({ w: ['CAT', 'DOG', 'cat'] }).length, 1);
  eq(validateDef({ w: ['ICE CREAM', 'DOG', 'CAT'] }), []);
  eq(validateDef({ w: ['CAT', 'DOG', 'EEL'], n: 9 }).length, 1);
  const crowded = Array.from({ length: 10 }, (_, i) => String.fromCharCode(65 + i).repeat(8));
  eq(validateDef({ w: crowded, n: 8 }).some((m) => m.includes('do not fit')), true);
});

test('wordsearch: validate counts pack words', () => {
  eq(validateDef({ w: [], k: [1, 10, 500] }), []);
  eq(validateDef({ w: [] }).length, 1);
  eq(validateDef({ w: ['CAT'], k: [1, 2, 500] }), []);
  eq(validateDef({ w: ['CAT'], k: [1, 1, 500] }).length, 1);
  eq(validateDef({ w: WORDS.concat(['TREE', 'FROG', 'LION']), k: [1, 25, 500] }).some((m) => m.includes('at most')), true);
  eq(validateDef({ w: ['CAT', 'D0G'], k: [1, 10, 500] }).length, 1);
  eq(validateDef({ w: ['ELEPHANTS'], n: 8, k: [1, 10, 500] }).length, 1);
  eq(defFrom(['A'], 10, false, [1, 10, 500]), { w: ['A'], k: [1, 10, 500] });
  eq('k' in defFrom(['A'], 10, false, null), false);
});

test('wordsearch: summary', () => {
  const def = { w: WORDS };
  eq(summaryText(def, null), '');
  eq(summaryText(def, { f: [0, 1, 2] }), '3/8');
  eq(summaryText(def, { f: [0, 1, 2, 3, 4, 5, 6, 7] }), 'Done');
});

test('wordsearch: cell names are 1-based row and column', () => {
  eq(cellName(10, 0, 'A'), 'Row 1, column 1, A');
  eq(cellName(10, 23, 'K'), 'Row 3, column 4, K');
});

test('wordsearch: done, timeFrom, shareText', () => {
  const def = { w: ['CAT', 'DOG', 'BIRD'] };
  eq(done(def, null), false);
  eq(done(def, { f: [0, 1] }), false);
  eq(done(def, { f: [0, 1, 2] }), true);
  eq(done({ w: [] }, { f: [] }), false);
  eq([timeFrom(null), timeFrom({ t: 4200.6 }), timeFrom({ t: -1 })], [0, 4201, 0]);
  eq(shareText('Ann', 8, 192000), 'Ann Word Search: found 8 words in 3:12');
  eq(shareText('', 1, 0), 'Word Search: found 1 word');
});

test('wordsearch: progress is 0 with no state, partial mid-game, 1 exactly when done', () => {
  const def = { w: ['CAT', 'DOG', 'BIRD', 'FISH'] };
  eq(game.progress(def, null), 0);
  eq([game.progress(def, { f: [0, 1] }), game.done(def, { f: [0, 1] })], [0.5, false]);
  eq([game.progress(def, { f: [0, 1, 2, 3] }), game.done(def, { f: [0, 1, 2, 3] })], [1, true]);
});
