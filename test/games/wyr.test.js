import './../harness.js';
import { test, eq } from '../harness.js';
import game from '../../js/games/wyr.js';
import {
  cleanPairs,
  mergeStarters,
  nextPosition,
  orderFor,
  pickOf,
  picksFrom,
  positionFrom,
  prevPosition,
  stateFor,
  summaryText,
  togglePick,
  validateDef,
  wyrSeed,
} from '../../js/games/wyr-logic.js';

const DEF = { q: [['a', 'b'], ['c', 'd'], ['e', 'f'], ['g', 'h']] };

test('wyr: module identity', () => {
  eq([game.type, game.label, game.icon], ['wyr', 'Would You Rather', '🤷']);
  eq(game.blank(), { q: [] });
  eq(game.answerKey(DEF, {}), null);
});

test('wyr: seeded order is stable per key and differs between keys', () => {
  eq(wyrSeed('g1', { key: 'abc' }), 'g1:ABC');
  eq(wyrSeed('g1', null), 'g1:HOST');
  eq(wyrSeed('g1', { key: '' }), 'g1:HOST');
  eq(orderFor(20, 'g1:ABC'), orderFor(20, 'g1:ABC'));
  eq([...orderFor(8, 'g1:ABC')].sort(), [0, 1, 2, 3, 4, 5, 6, 7]);
  eq(JSON.stringify(orderFor(20, 'g1:ABC')) === JSON.stringify(orderFor(20, 'g1:XYZ')), false);
});

test('wyr: pick and unpick', () => {
  let picks = togglePick([], 2, 0);
  picks = togglePick(picks, 5, 1);
  eq(picks, [[2, 0], [5, 1]]);
  eq(pickOf(picks, 5), 1);
  eq(pickOf(picks, 9), null);
  eq(togglePick(picks, 2, 1), [[5, 1], [2, 1]]);
  eq(togglePick(picks, 2, 0), [[5, 1]]);
});

test('wyr: picks from state are cleaned', () => {
  eq(picksFrom({ c: [[1, 0], [1, 1], [99, 0], [2, 5], 'x', [3, 1]] }, 4), [[1, 0], [3, 1]]);
  eq(picksFrom(null, 4), []);
});

test('wyr: next, back and saved position', () => {
  eq(nextPosition(0, 4), 1);
  eq(nextPosition(4, 4), 4);
  eq(prevPosition(0), 0);
  eq(prevPosition(3), 2);
  eq(positionFrom({ i: 2 }, 4), 2);
  eq(positionFrom({ i: 99 }, 4), 4);
  eq(positionFrom({ i: -3 }, 4), 0);
  eq(positionFrom(null, 4), 0);
  eq(stateFor([[1, 0]], 0), { c: [[1, 0]] });
  eq(stateFor([[1, 0]], 2), { c: [[1, 0]], i: 2 });
});

test('wyr: starters skip duplicates', () => {
  const r = mergeStarters([['Fly', 'Swim']], [['fly', 'swim'], ['SWIM', 'Fly'], ['New', 'Other'], ['New', 'Other']]);
  eq(r, { items: [['Fly', 'Swim'], ['New', 'Other']], added: 1 });
});

test('wyr: validate needs 3 complete pairs', () => {
  eq(validateDef({ q: [] }).length, 1);
  eq(validateDef({ q: [['a', 'b'], ['c', 'd']] }).length, 1);
  eq(validateDef({ q: [['a', 'b'], ['c', 'd'], ['e', '  ']] }).length, 2);
  eq(validateDef({ q: [['a', 'b'], ['c', 'd'], ['e', 'f'], ['', '']] }), []);
  eq(validateDef(DEF), []);
  eq(game.validate(DEF), []);
  eq(cleanPairs({ q: [[' a ', 'b'], ['c', ''], ['', '']] }), [['a', 'b']]);
});

test('wyr: summary', () => {
  eq(summaryText(DEF, null), '');
  eq(summaryText(DEF, { c: [[0, 1], [2, 0]], i: 2 }), '2/4');
  eq(summaryText(DEF, { c: [[0, 1]], i: 4 }), 'Done');
  eq(game.summary(DEF, { c: [[0, 1]] }), '1/4');
});

import { isDone as wyrDone, leaning, shareText as wyrShare, sideCounts } from '../../js/games/wyr-logic.js';

test('wyr leaning, counts, done and share text', () => {
  const picks = [[0, 0], [1, 0], [2, 1]];
  eq(sideCounts(picks), [2, 1]);
  eq(leaning(picks), 'a');
  eq(leaning([[0, 1]]), 'b');
  eq(leaning([]), '');
  eq(leaning([[0, 0], [1, 1]]), '');
  const def = { q: [['a', 'b'], ['c', 'd']] };
  eq(wyrDone(def, null), false);
  eq(wyrDone(def, { c: [], i: 2 }), true);
  eq(game.done(def, { c: [], i: 2 }), true);
  eq(game.done(def, null), false);
  eq(wyrShare('Do', 1), 'I answered 1 Would You Rather question at Do 🤷');
});

test('wyr: progress is 0 with no state, partial mid-game, 1 exactly when done', () => {
  const def = { q: [['a', 'b'], ['c', 'd']] };
  eq(game.progress(def, null), 0);
  eq([game.progress(def, { c: [[0, 1]], i: 1 }), game.done(def, { c: [[0, 1]], i: 1 })], [0.5, false]);
  eq([game.progress(def, { c: [[0, 1], [1, 0]], i: 2 }), game.done(def, { c: [[0, 1], [1, 0]], i: 2 })], [1, true]);
});
