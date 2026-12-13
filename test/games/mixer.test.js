import './../harness.js';
import { test, eq } from '../harness.js';
import game from '../../js/games/mixer.js';
import {
  askedFrom,
  currentFrom,
  markAsked,
  mergeStarters,
  mixerSeed,
  nextQuestion,
  orderFor,
  stateFor,
  summaryText,
  unmarkAsked,
  validateDef,
} from '../../js/games/mixer-logic.js';

const DEF = { q: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] };

test('mixer: module identity', () => {
  eq([game.type, game.label, game.icon], ['mixer', 'Mixer Questions', '💬']);
  eq(game.blank(), { q: [] });
  eq(game.answerKey(DEF, {}), null);
});

test('mixer: seed and order', () => {
  eq(mixerSeed('g1', { key: 'abc' }), 'g1:ABC');
  eq(mixerSeed('g1', null), 'g1:HOST');
  eq(orderFor(8, 'g1:ABC'), orderFor(8, 'g1:ABC'));
  eq([...orderFor(8, 'g1:ABC')].sort(), [0, 1, 2, 3, 4, 5, 6, 7]);
  const a = JSON.stringify(orderFor(20, 'g1:ABC'));
  const b = JSON.stringify(orderFor(20, 'g1:XYZ'));
  eq(a === b, false);
});

test('mixer: mark and unmark', () => {
  let asked = markAsked([], 2, '  Sam ');
  asked = markAsked(asked, 5, '');
  eq(asked, [[2, 'Sam'], [5, '']]);
  eq(markAsked(asked, 2, 'Al'), [[5, ''], [2, 'Al']]);
  eq(unmarkAsked(asked, 2), [[5, '']]);
});

test('mixer: asked from state is cleaned', () => {
  eq(askedFrom({ a: [[1, 'x'], [1, 'y'], [99, ''], ['z'], [3]] }, 8), [[1, 'x'], [3, '']]);
  eq(askedFrom(null, 8), []);
});

test('mixer: skip moves on, wraps and skips asked', () => {
  const order = [3, 1, 2, 0];
  eq(nextQuestion(order, [], 3), 1);
  eq(nextQuestion(order, [[1, '']], 3), 2);
  eq(nextQuestion(order, [], 0), 3);
  eq(nextQuestion(order, [[3, ''], [1, ''], [2, '']], 0), 0);
  eq(nextQuestion(order, [[3, ''], [1, ''], [2, ''], [0, '']], 0), null);
  eq(nextQuestion([], [], -1), null);
});

test('mixer: current question', () => {
  const order = [3, 1, 2, 0];
  eq(currentFrom(null, order, []), 3);
  eq(currentFrom({ c: 2 }, order, []), 2);
  eq(currentFrom({ c: 2 }, order, [[2, '']]), 3);
  eq(currentFrom({ c: 9 }, order, []), 3);
  eq(currentFrom(null, order, [[3, ''], [1, ''], [2, ''], [0, '']]), null);
  eq(stateFor([[1, '']], null), { a: [[1, '']] });
  eq(stateFor([], 2), { a: [], c: 2 });
});

test('mixer: summary', () => {
  eq(summaryText(DEF, null), '');
  eq(summaryText(DEF, { a: [[0, ''], [1, 'x'], [2, '']] }), '3/8');
  eq(summaryText({ q: ['a', 'b'] }, { a: [[0, ''], [1, '']] }), 'Done');
  eq(game.summary(DEF, { a: [[0, '']] }), '1/8');
});

test('mixer: validate', () => {
  eq(validateDef({ q: [] }).length, 1);
  eq(validateDef({ q: ['  '] }).length, 1);
  eq(validateDef(DEF), []);
  eq(game.validate(DEF), []);
});

test('mixer: starters skip duplicates', () => {
  const r = mergeStarters(['Hello?'], ['hello?', 'New one']);
  eq(r, { items: ['Hello?', 'New one'], added: 1 });
});

import { isDone as mixerDone, peopleMet, shareText as mixerShare } from '../../js/games/mixer-logic.js';

test('mixer people met, done and share text', () => {
  eq(peopleMet([[0, 'Ann'], [1, 'ann '], [2, ''], [3, 'Bo']]), 2);
  const def = { q: ['a', 'b'] };
  eq(mixerDone(def, null), false);
  eq(mixerDone(def, { a: [[0, ''], [1, 'x']] }), true);
  eq(game.done(def, { a: [[0, '']] }), false);
  eq(game.done(def, { a: [[0, ''], [1, '']] }), true);
  eq(mixerShare('Do', 3, 2), 'I asked 3 mixer questions and met 2 people at Do 💬');
  eq(mixerShare('', 1, 0), 'I asked 1 mixer question 💬');
});

test('mixer: progress is 0 with no state, partial mid-game, 1 exactly when done', () => {
  const def = { q: ['a', 'b', 'c', 'd'] };
  eq(game.progress(def, null), 0);
  eq([game.progress(def, { a: [[0, ''], [1, 'Ann']] }), game.done(def, { a: [[0, ''], [1, 'Ann']] })], [0.5, false]);
  const all = { a: [[0, ''], [1, ''], [2, ''], [3, '']] };
  eq([game.progress(def, all), game.done(def, all)], [1, true]);
});

test('mixer: pinned order for one game id and guest', () => {
  eq(orderFor(12, 'g1:ABC'), [2, 4, 3, 11, 5, 8, 0, 7, 9, 1, 6, 10]);
});
