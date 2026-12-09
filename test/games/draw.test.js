import { test, eq } from '../harness.js';
import { cleanList, drawWinner, drawnText, eligible, problems, undoLast, winnersFrom } from '../../js/games/draw-logic.js';
import draw from '../../js/games/draw.js';

test('draw: eligible skips winners', () => {
  eq(eligible(4, [1, 3]), [0, 2]);
  eq(eligible(2, [0, 1]), []);
});

test('draw: drawWinner uses the injected random over eligible people', () => {
  eq(drawWinner(4, [1, 3], () => 0), 0);
  eq(drawWinner(4, [1, 3], (n) => n - 1), 2);
  eq(drawWinner(2, [0, 1], () => 0), -1);
});

test('draw: undoLast', () => {
  eq(undoLast([2, 0]), [2]);
  eq(undoLast([]), []);
});

test('draw: winnersFrom normalises against the def', () => {
  eq(winnersFrom({ w: [2, 2, 9, -1, 'x', 0, 1] }, 3, 2), [2, 0]);
  eq(winnersFrom(null, 3, 2), []);
  eq(winnersFrom({ w: 5 }, 3, 2), []);
});

test('draw: validate needs prizes, names and enough names', () => {
  eq(problems({ p: [], n: [] }), ['prizes', 'names']);
  eq(problems({ p: ['A', ' '], n: ['x'] }), []);
  eq(problems({ p: ['A', 'B'], n: ['x'] }), ['tooMany']);
  eq(cleanList([' a ', '', 'b']), ['a', 'b']);
  eq(draw.validate({ p: ['A'], n: ['x'] }), []);
  eq(draw.validate({ p: ['A', 'B'], n: ['x'] }).length, 1);
  eq(draw.blank(), { p: [], n: [] });
});

test('draw: summary', () => {
  eq(drawnText(1, 3), '1/3');
  eq(drawnText(0, 3), '');
  eq(draw.summary({ p: ['A', 'B'], n: ['x', 'y'] }, { w: [0] }), '1/2');
  eq(draw.summary({ p: ['A'], n: ['x'] }, null), '');
});
