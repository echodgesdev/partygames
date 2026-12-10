import { test, eq } from '../harness.js';
import { STARTERS, choiceLabel, correctCount, currentIndex, isCorrect, showsAnswers, isFinished, maxScore, mergeStarters, score, validAnswers } from '../../js/games/trivia-logic.js';
import trivia from '../../js/games/trivia.js';

const DEF = { q: [['A?', ['a', 'b', 'c'], 1, 10], ['B?', ['a', 'b'], 0, 20], ['C?', ['a', 'b', 'c', 'd'], 3, 5]] };

test('trivia score, max and progress', () => {
  eq(maxScore(DEF), 35);
  eq(score(DEF, null), 0);
  eq(currentIndex(DEF, null), 0);
  eq(score(DEF, { a: [1] }), 10);
  eq(currentIndex(DEF, { a: [1] }), 1);
  eq(score(DEF, { a: [1, 1] }), 10);
  eq(score(DEF, { a: [1, 0, 3] }), 35);
  eq(isFinished(DEF, { a: [1, 0] }), false);
  eq(isFinished(DEF, { a: [1, 0, 0] }), true);
});

test('trivia ignores a state that does not fit the def', () => {
  for (const bad of [{ a: [5] }, { a: [0, 0, 0, 0] }, { a: [-1] }, { a: 'x' }, { a: [1.5] }, { n: 1 }, 7, null]) {
    eq(validAnswers(DEF, bad), []);
    eq(currentIndex(DEF, bad), 0);
    eq(score(DEF, bad), 0);
  }
  eq(isFinished({ q: [] }, { a: [] }), false);
});

test('trivia summary', () => {
  eq(trivia.summary(DEF, null), '');
  eq(trivia.summary(DEF, { a: [1] }), '10 pts');
  eq(trivia.summary(DEF, { a: [1, 0, 3] }), '35/35 pts');
  eq(trivia.summary(DEF, { a: [9] }), '');
});

test('trivia validate', () => {
  eq(trivia.validate(DEF), []);
  eq(trivia.validate({ q: [] }).length, 1);
  eq(trivia.validate({ q: [[' ', ['a', 'b'], 0, 10]] }).length, 1);
  eq(trivia.validate({ q: [['Q', ['a', ' '], 0, 10]] }).length, 1);
  eq(trivia.validate({ q: [['Q', ['a', 'b'], 2, 10]] }).length, 1);
  eq(trivia.validate({ q: [['Q', ['a', 'b'], 0, 0]] }).length, 1);
  eq(trivia.validate({ q: [['Q', ['a', 'b'], 0, 2.5]] }).length, 1);
});

test('trivia: starter questions are valid and merge without duplicates', () => {
  eq(STARTERS.length >= 20, true);
  eq(trivia.validate({ q: STARTERS }), []);
  eq(new Set(STARTERS.map((q) => q[0].toLowerCase())).size, STARTERS.length);
  eq(STARTERS.every((q) => q[1].length === 4 && q[1][q[2]]), true);
  eq(new Set(STARTERS.map((q) => q[2])).size, 4);
  const mine = ['  what is the capital of france?', ['x', 'y'], 1, 5];
  const first = mergeStarters([mine], STARTERS);
  eq(first.items[0], mine);
  eq(first.added, STARTERS.length - 1);
  eq(mergeStarters(first.items, STARTERS).added, 0);
});

import { shareText as triviaShare } from '../../js/games/trivia-logic.js';

test('trivia share text and done contract', () => {
  eq(triviaShare('Christmas Party', 85, 100), 'I scored 85 out of 100 in trivia at Christmas Party 🎉');
  eq(triviaShare('', 5, 10), 'I scored 5 out of 10 in trivia 🎉');
  eq(trivia.done(DEF, null), false);
  eq(trivia.done(DEF, { a: [1, 0] }), false);
  eq(trivia.done(DEF, { a: [1, 0, 3] }), true);
});

test('trivia right-answer option: logic and def', () => {
  eq(showsAnswers(DEF), false);
  eq(showsAnswers({ ...DEF, r: 1 }), true);
  eq(isCorrect(DEF, 0, 1), true);
  eq(isCorrect(DEF, 0, 0), false);
  eq(isCorrect(DEF, 9, 0), false);
  eq(isCorrect(DEF, 0, null), false);
  eq(correctCount(DEF, null), 0);
  eq(correctCount(DEF, { a: [1, 1, 3] }), 2);
  eq(correctCount(DEF, { a: [9] }), 0);
  eq(choiceLabel('A', 'x', 'ok'), 'A: x, correct');
  eq(choiceLabel('B', 'y', 'reveal'), 'B: y, the right answer');
  eq(choiceLabel('C', 'z', ''), 'C: z');
  eq(trivia.validate({ ...DEF, r: 1 }), []);
  eq(trivia.blank(), { q: [] });
});

test('trivia: progress is 0 with no state, partial mid-game, 1 exactly when done', () => {
  eq(trivia.progress(DEF, null), 0);
  eq([trivia.progress(DEF, { a: [1] }), trivia.done(DEF, { a: [1] })], [1 / 3, false]);
  eq([trivia.progress(DEF, { a: [1, 0, 3] }), trivia.done(DEF, { a: [1, 0, 3] })], [1, true]);
});
