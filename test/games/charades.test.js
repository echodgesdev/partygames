import { test, eq } from '../harness.js';
import game from '../../js/games/charades.js';
import {
  STARTERS,
  addScore,
  markUsed,
  mergeStarters,
  MAX_WORD,
  normaliseState,
  pickWord,
  summaryText,
  turnSeconds,
  unusedIndices,
  validateDef,
} from '../../js/games/charades-logic.js';

test('charades: module contract basics', () => {
  eq(game.type, 'charades');
  eq(game.blank(), { w: [] });
});

test('charades: validate needs 3 words and a legal time', () => {
  eq(game.validate({ w: ['a', 'b'] }).length > 0, true);
  eq(game.validate({ w: ['a', 'b', ' '] }).length > 0, true);
  eq(game.validate({ w: ['a', 'b', 'c'] }), []);
  eq(game.validate({ w: ['a', 'b', 'c'], t: 45 }), []);
  eq(game.validate({ w: ['a', 'b', 'c'], t: 50 }).length > 0, true);
  eq(game.validate({ w: ['a', 'b', 'c'.repeat(61)] }).length > 0, true);
  eq(validateDef({ w: ['a', 'b', 'c'] }), { words: false, long: false, seconds: false });
});

test('charades: turnSeconds defaults to 60', () => {
  eq(turnSeconds({ w: [] }), 60);
  eq(turnSeconds({ w: [], t: 90 }), 90);
  eq(turnSeconds({ w: [], t: 7 }), 60);
});

test('charades: normaliseState drops junk and keeps last 20 scores', () => {
  eq(normaliseState({ u: [4, 1, 1, 9, -1, 'x'], s: [1, -2, 'a', 3] }, 5), { u: [1, 4], s: [1, 3] });
  eq(normaliseState(null, 5), { u: [], s: [] });
  const many = Array.from({ length: 30 }, (_, i) => i);
  eq(normaliseState({ s: many }, 0).s, many.slice(10));
  eq(addScore(many.slice(10), 99).length, 20);
});

test('charades: markUsed and unusedIndices', () => {
  eq(markUsed([0, 3], 1), [0, 1, 3]);
  eq(markUsed([0, 3], 3), [0, 3]);
  eq(unusedIndices(['a', 'b', '', 'd'], [0]), [1, 3]);
});

test('charades: pickWord uses the injected random and avoids the current word', () => {
  eq(pickWord([2, 5, 7], -1, () => 1), 5);
  eq(pickWord([2, 5, 7], 5, (n) => n - 1), 7);
  eq(pickWord([2, 5, 7], 2, () => 0), 5);
  eq(pickWord([4], 4, () => 0), 4);
  eq(pickWord([], -1, () => 0), -1);
});

test('charades: summaryText', () => {
  eq(summaryText({ w: ['a', 'b', 'c'] }, null), '');
  eq(summaryText({ w: ['a', 'b', 'c'] }, { u: [0, 2] }), '2/3');
});

test('charades: starter words merge without duplicates', () => {
  eq(STARTERS.length >= 40, true);
  eq(new Set(STARTERS.map((w) => w.toLowerCase())).size, STARTERS.length);
  eq(STARTERS.every((w) => w.length <= MAX_WORD), true);
  const first = mergeStarters(['titanic', 'My own'], STARTERS);
  eq(first.items.slice(0, 2), ['titanic', 'My own']);
  eq(first.added, STARTERS.length - 1);
  eq(mergeStarters(first.items, STARTERS).added, 0);
  eq(mergeStarters([], ['A', 'a']).items, ['A']);
});

import { bestTurn, done as turnsDone, shareText as charadesShare, tensionOf, tensionTick } from '../../js/games/charades-logic.js';

test('charades timer tension and sounds', () => {
  eq([60, 11, 10, 4, 3, 1, 0].map(tensionOf), ['', '', 'warn', 'warn', 'danger', 'danger', 'danger']);
  eq([30, 11, 10, 9, 4, 3, 2, 1, 0].map(tensionTick), [null, null, 'warn', 'tick', 'tick', 'warn', 'tick', 'tick', null]);
});

test('charades best turn, done and share text', () => {
  eq(bestTurn([]), 0);
  eq(bestTurn([2, 7, 4]), 7);
  eq(turnsDone(null), false);
  eq(turnsDone({ s: [] }), false);
  eq(turnsDone({ s: [0] }), true);
  eq(game.done({ w: ['a', 'b', 'c'] }, null), false);
  eq(game.done({ w: ['a', 'b', 'c'] }, { s: [3] }), true);
  eq(charadesShare('Quiz Night', 6), 'My best turn in Charades was 6 at Quiz Night 🎭');
});

test('charades: progress is 0 with no state, partial mid-game, 1 exactly when done', () => {
  const def = { w: ['a', 'b', 'c', 'd'] };
  eq(game.progress(def, null), 0);
  eq([game.progress(def, { u: [0, 1], s: [] }), game.done(def, { u: [0, 1], s: [] })], [0.5, false]);
  eq([game.progress(def, { u: [0, 1], s: [3] }), game.done(def, { u: [0, 1], s: [3] })], [1, true]);
});
