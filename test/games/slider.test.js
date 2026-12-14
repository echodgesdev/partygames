import { test, eq } from '../harness.js';
import slider from '../../js/games/slider.js';
import { BUILT_INS, SIZES, isPicture, pictureUrl, canMove, isPermutation, isSolvable, isSolved, isValidBoard, move, tileBackground, shuffleBoard, solvedBoard, blankIndex, tileLabel, done, shareText, readState } from '../../js/games/slider-logic.js';

const RUNS = 200;

test('slider: shuffles are solvable, non-solved permutations for every size', () => {
  for (const size of SIZES) {
    for (let i = 0; i < RUNS; i++) {
      const board = shuffleBoard(size);
      eq(isPermutation(board, size), true, `permutation ${size}`);
      eq(isSolvable(board, size), true, `solvable ${size}`);
      eq(isSolved(board), false, `not solved ${size}`);
    }
  }
});

test('slider: solvability check rejects a swapped pair and handles even widths', () => {
  for (const size of SIZES) {
    const board = shuffleBoard(size);
    const bad = [...board];
    const [a, b] = bad.map((v, i) => [v, i]).filter(([v]) => v !== bad.length - 1).slice(0, 2).map(([, i]) => i);
    [bad[a], bad[b]] = [bad[b], bad[a]];
    eq(isSolvable(bad, size), false, `unsolvable ${size}`);
    eq(isValidBoard(bad, size), false);
  }
  eq(isSolvable(solvedBoard(4), 4), true);
  const four = solvedBoard(4);
  [four[14], four[15]] = [four[15], four[14]];
  eq(isSolvable(four, 4), true, 'one blank move on 4x4');
  [four[0], four[1]] = [four[1], four[0]];
  eq(isSolvable(four, 4), false);
});

test('slider: shuffles differ between runs', () => {
  const seen = new Set();
  for (let i = 0; i < 20; i++) seen.add(shuffleBoard(5).join());
  eq(seen.size > 1, true);
});

test('slider: single moves are legal only beside the blank line', () => {
  const board = solvedBoard(3);
  eq(canMove(board, 3, 8), false, 'blank itself');
  eq(canMove(board, 3, 7), true);
  eq(canMove(board, 3, 5), true);
  eq(canMove(board, 3, 4), false, 'diagonal');
  eq(canMove(board, 3, 0), false);
  eq(move(board, 3, 4), null);
  eq(move(board, 3, 7), [0, 1, 2, 3, 4, 5, 6, 8, 7]);
  eq(move(board, 3, 5), [0, 1, 2, 3, 4, 8, 6, 7, 5]);
  eq(board, solvedBoard(3), 'input not mutated');
});

test('slider: tapping further along the row or column slides several tiles', () => {
  const board = solvedBoard(3);
  eq(move(board, 3, 6), [0, 1, 2, 3, 4, 5, 8, 6, 7]);
  eq(move(board, 3, 2), [0, 1, 8, 3, 4, 2, 6, 7, 5], 'column');
  const after = move(board, 3, 2);
  eq(blankIndex(after), 2);
  eq(isValidBoard(after, 3), true);
  const row = move(solvedBoard(5), 5, 20);
  eq(row.slice(20), [24, 20, 21, 22, 23]);
  const col = move(solvedBoard(5), 5, 4);
  eq([col[4], col[9], col[14], col[19], col[24]], [24, 4, 9, 14, 19]);
});

test('slider: a move can be undone and stays solvable', () => {
  for (const size of SIZES) {
    let board = shuffleBoard(size);
    for (let i = 0; i < 50; i++) {
      const options = board.map((_, idx) => idx).filter((idx) => canMove(board, size, idx));
      const next = move(board, size, options[i % options.length]);
      eq(isValidBoard(next, size), true);
      board = next;
    }
  }
});

test('slider: solved detection', () => {
  eq(isSolved(solvedBoard(3)), true);
  eq(isSolved(move(solvedBoard(3), 3, 7)), false);
  eq(isSolved(move(move(solvedBoard(3), 3, 7), 3, 8)), true);
  eq(isPermutation([0, 0, 1, 2], 2), false);
  eq(isPermutation([0, 1, 2], 2), false);
  eq(isPermutation(null, 3), false);
});

test('slider: tile backgrounds centre-crop non-square pictures', () => {
  const sq = tileBackground(3, 100, 100, 1, 2);
  eq([sq.width, sq.height, sq.x, sq.y], [300, 300, 50, 100]);
  const wide = tileBackground(5, 200, 100, 0, 0);
  eq([wide.width, wide.height], [1000, 500]);
  eq(Math.round(wide.x * 100) / 100, 27.78, 'first column starts after the cropped margin');
  eq(Math.round(tileBackground(5, 200, 100, 4, 0).x * 100) / 100, 72.22);
  const tall = tileBackground(3, 100, 300, 0, 0);
  eq([tall.width, tall.height, tall.x], [300, 900, 0]);
});

test('slider: built-in names resolve to the picture files and links pass through', () => {
  eq(BUILT_INS.map((b) => b.name), ['fireworks', 'picnic', 'wave', 'lilies', 'bedroom', 'snow']);
  for (const { name, label } of BUILT_INS) {
    eq(pictureUrl(`@${name}`).endsWith(`img/puzzles/${name}.jpg`), true, name);
    eq(typeof label === 'string' && label.length > 0, true);
  }
  eq(pictureUrl('https://example.com/a.png'), 'https://example.com/a.png');
  eq(pictureUrl('@nope'), '@nope');
});

test('slider: validate accepts built-ins and links, rejects unknown @names', () => {
  const ok = (p) => slider.validate({ p: [[p, 3]] });
  eq(ok('@wave'), []);
  eq(ok('https://example.com/a.png'), []);
  eq(ok('@nope').length, 1);
  eq(ok('@').length, 1);
  eq(ok('cake').length, 1);
  eq(isPicture('@lilies'), true);
  eq(isPicture('@Lilies'), false);
  eq(slider.validate({ p: [['@wave', 4]] }), []);
  eq(slider.validate({ p: [['@wave', 6]] }), []);
  eq(slider.validate({ p: [['@wave', 8]] }).length, 1);
});

test('slider: tile labels give place and whether it can move', () => {
  const board = [0, 1, 2, 3, 4, 5, 6, 8, 7];
  eq(tileLabel(board, 3, 7), 'Tile 8, row 3, column 3, can move');
  eq(tileLabel(board, 3, 0), 'Tile 1, row 1, column 1');
});

test('slider: done and shareText', () => {
  const def = { p: [['@wave', 3], ['@snow', 3]] };
  const row = (d) => [0, 5, 1000, d, 5, 1000];
  eq(done(def, null), false);
  eq(done(def, { s: [row(1), row(0)] }), false);
  eq(done(def, { s: [row(1), row(1)] }), true);
  eq(done(def, { s: [row(1)] }), false);
  eq(done({ p: [] }, { s: [] }), false);
  eq(shareText('Ann', 1, 24, 83000), 'Ann Puzzle Slider: solved in 24 moves, 1:23');
  eq(shareText('', 3, 1, 5000), 'Puzzle Slider: 3 puzzles solved in 1 move, 0:05');
});

test('slider: progress is 0 with no state, partial mid-game, 1 exactly when done', () => {
  const def = { p: [['@picnic', 3], ['@wave', 3]] };
  const open = [0, 0, 0, 0, 0, 0];
  const solved = [0, 0, 0, 1, 0, 0];
  eq(slider.progress(def, null), 0);
  eq([slider.progress(def, { s: [solved, open] }), slider.done(def, { s: [solved, open] })], [0.5, false]);
  eq([slider.progress(def, { s: [solved, solved] }), slider.done(def, { s: [solved, solved] })], [1, true]);
});

test('slider: readState gives a fresh model for any bad saved input and keeps good ones', () => {
  const rows = [['@a', 3], ['@b', 4]];
  const fresh = readState(null, rows);
  eq(fresh.open, -1);
  eq(fresh.entries.length, 2);
  const bad = [undefined, {}, [], 'x', 7, NaN, true, { s: 5 }, { s: 'ab' }, { s: [1, 2] }, { s: [5, 'x'] }, { s: [[0, 'a', 1, 0, 0, 0], [0, 0, 0, 0, 0, 0]] },
    { s: [[[9, 9], 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]], o: 'z' }, { s: [{}, null], o: { a: 1 } }, { s: [[0, -1, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]] }];
  for (const input of bad) eq(readState(input, rows), fresh, JSON.stringify(input));
  const good = { o: 1, n: 1, s: [[0, 5, 1200, 1, 5, 1200], [shuffleBoard(4), 3, 800, 0, 0, 0]] };
  const model = readState(good, rows);
  eq(model.open, 1);
  eq(model.numbers, true);
  eq(model.entries[0], { tiles: null, moves: 5, ms: 1200, done: true, bm: 5, bt: 1200 });
  eq(model.entries[1].tiles, good.s[1][0]);
  eq(readState({ ...good, o: 9 }, rows).open, -1);
});
