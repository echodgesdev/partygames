import { test, eq } from '../harness.js';
import {
  addScore,
  bestTurn,
  done,
  markUsed,
  mergeStarters,
  normaliseState,
  pickWord,
  turnSeconds,
  unusedIndices,
  validateDef,
  wordsOf,
} from '../../js/games/word-turns-logic.js';
import * as charades from '../../js/games/charades-logic.js';
import * as headbands from '../../js/games/headbands-logic.js';
import * as core from '../../js/core/turn-timer.js';

test('word turns: words, turn length and validation', () => {
  eq(wordsOf({ w: [' a ', null, 'b'] }), ['a', '', 'b']);
  eq([turnSeconds({}), turnSeconds({ t: 90 }), turnSeconds({ t: 7 })], [60, 90, 60]);
  eq(validateDef({ w: ['a', 'b'] }), { words: true, long: false, seconds: false });
  eq(validateDef({ w: ['a', 'b', 'c'], t: 7 }).seconds, true);
});

test('word turns: saved state, pile and scores', () => {
  eq(normaliseState({ u: [2, 2, 9, -1, 0], s: [3, -1, 'x', 4] }, 4), { u: [0, 2], s: [3, 4] });
  eq(markUsed([0, 3], 1), [0, 1, 3]);
  eq(unusedIndices(['a', '', 'c'], [0]), [2]);
  eq(pickWord([1, 2], 1, () => 0), 2);
  eq(pickWord([1], 1, () => 0), 1);
  eq(addScore(Array(20).fill(1), 5).length, 20);
  eq([bestTurn([]), bestTurn([2, 7, 3])], [0, 7]);
  eq([done(null), done({ s: [0] })], [false, true]);
  eq(mergeStarters(['Jaws '], ['jaws', 'Shrek']).items, ['Jaws ', 'Shrek']);
});

test('charades and headbands share one rule set and the core tension helpers', () => {
  eq(charades.SECONDS, headbands.SECONDS);
  eq(charades.tensionOf === core.tensionOf, true);
  eq(headbands.tensionTick === core.tensionTick, true);
  eq(charades.WARN_SECONDS, 10);
});
