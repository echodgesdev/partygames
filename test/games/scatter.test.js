import { test, eq } from '../harness.js';
import game from '../../js/games/scatter.js';
import {
  LETTERS,
  cleanCategories,
  defaultCounts,
  isGoodScore,
  normaliseState,
  parseLetter,
  pickLetter,
  problems,
  roundTime,
  scoreOf,
  serialiseState,
  startsWithLetter,
  totalScore,
} from '../../js/games/scatter-logic.js';

const CATS = ['Animal', 'Food', 'City'];

test('scatter: module identity and blank def', () => {
  eq(game.type, 'scatter');
  eq(game.label, 'Letter Categories');
  eq(game.blank(), { c: [] });
});

test('scatter: validate counts, length and time', () => {
  eq(game.validate({ c: CATS }), []);
  eq(game.validate({ c: CATS, t: 60 }), []);
  eq(game.validate({ c: ['a', 'b'] }).length, 1);
  eq(game.validate({ c: Array.from({ length: 21 }, (_, i) => `c${i}`) }).length, 1);
  eq(game.validate({ c: ['a', 'b', 'x'.repeat(61)] }).length, 1);
  eq(game.validate({ c: CATS, t: 45 }).length, 1);
  eq(problems({ c: ['a', ' ', 'b'] }), ['count']);
});

test('scatter: round time defaults to 120', () => {
  eq(roundTime({ c: CATS }), 120);
  eq(roundTime({ c: CATS, t: 90 }), 90);
  eq(roundTime({ c: CATS, t: 7 }), 120);
  eq(cleanCategories({ c: [' a ', '', 'b'] }), ['a', 'b']);
});

test('scatter: letters have no hard letters and parse cleanly', () => {
  eq(/[QUVXYZ]/.test(LETTERS), false);
  eq(parseLetter('k'), 'K');
  eq(parseLetter('7'), '');
  eq(parseLetter(''), '');
});

test('scatter: pickLetter avoids used letters until all are used', () => {
  eq(pickLetter([...LETTERS].slice(1), () => 0), 'A');
  eq(pickLetter(['A', 'B'], () => 0), 'C');
  eq(pickLetter([...LETTERS], (n) => n - 1), LETTERS[LETTERS.length - 1]);
  for (let i = 0; i < 50; i++) eq(LETTERS.includes(pickLetter([], (n) => i % n)), true);
});

test('scatter: startsWithLetter ignores case, articles and blanks', () => {
  eq(startsWithLetter('Banana', 'b'), true);
  eq(startsWithLetter('  the Bear', 'B'), true);
  eq(startsWithLetter('An apple', 'A'), true);
  eq(startsWithLetter('a dog', 'D'), true);
  eq(startsWithLetter('Cat', 'B'), false);
  eq(startsWithLetter('   ', 'B'), false);
  eq(startsWithLetter('Anchor', 'A'), true);
});

test('scatter: scoring and good-score threshold', () => {
  const counts = defaultCounts(['Bat', '', 'cow'], 'B');
  eq(counts, [true, false, false]);
  eq(scoreOf(counts), 1);
  eq(totalScore([['A', 3], ['B', 2]]), 5);
  eq(isGoodScore(2, 4), true);
  eq(isGoodScore(1, 4), false);
  eq(isGoodScore(0, 0), false);
});

test('scatter: normaliseState repairs saved state against the def', () => {
  eq(normaliseState(null, { c: CATS }), { r: [], a: null });
  const state = { r: [['A', 2], ['b', 1], ['C', 9], 'x', ['D', 3]], a: ['E', ['egg']] };
  eq(normaliseState(state, { c: CATS }), { r: [['A', 2], ['D', 3]], a: ['E', ['egg', '', '']] });
  eq(normaliseState({ r: [], a: ['EE', []] }, { c: CATS }).a, null);
  eq(serialiseState([['A', 1]], null), { r: [['A', 1]] });
  eq(serialiseState([], ['A', ['x']]), { r: [], a: ['A', ['x']] });
});

test('scatter: summary shows points once a round is saved', () => {
  const def = { c: CATS };
  eq(game.summary(def, null), '');
  eq(game.summary(def, { r: [] }), '');
  eq(game.summary(def, { r: [['A', 2], ['B', 4]] }), '2 pts');
  eq(game.summary(def, { r: [['A', 2], ['B', 1]] }), '3 pts');
  eq(game.answerKey(def, {}), null);
});

import { bestRound, done as roundsDone, shareText as scatterShare } from '../../js/games/scatter-logic.js';

test('scatter best round, done and share text', () => {
  const def = { c: ['A', 'B', 'C'] };
  eq(bestRound([]), 0);
  eq(bestRound([['A', 1], ['B', 3], ['C', 2]]), 3);
  eq(roundsDone(def, null), false);
  eq(roundsDone(def, { r: [['A', 2]] }), true);
  eq(game.done(def, { r: [['A', 2]] }), true);
  eq(game.done(def, null), false);
  eq(scatterShare('Pub', 1, 5), 'I scored 5 over 1 round of Letter Categories at Pub 🗂️');
});

test('scatter: progress is 0 with no state, partial mid-game, 1 exactly when done', () => {
  const def = { c: ['Animal', 'Food'] };
  eq(game.progress(def, null), 0);
  const mid = { a: ['A', ['ant', '']] };
  eq([game.progress(def, mid), game.done(def, mid)], [0.5, false]);
  const played = { r: [['A', 1]] };
  eq([game.progress(def, played), game.done(def, played)], [1, true]);
});
