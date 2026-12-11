import { test, eq } from '../harness.js';
import {
  scoreGuess, mergeKeys, isValidGuess, roundStatus, freshState, normalizeState, submitGuess, nextRound,
  currentStatus, summaryText, validateWords, cleanWord, solvedCount, isFinished, tileLabel, guessAnnouncement,
  done, guessesUsed, bestWord, shareText,
} from '../../js/games/wordle-logic.js';
import wordleGame from '../../js/games/wordle.js';

const str = (guess, answer) => scoreGuess(guess, answer).join('');
const DEF = { w: ['CRANE', 'CAKE'] };

test('wordle: all correct and all absent', () => {
  eq(str('CRANE', 'CRANE'), 'ccccc');
  eq(str('BUILD', 'CRANE'), 'aaaaa');
});

test('wordle: duplicate letters', () => {
  eq(str('ALLEY', 'LABEL'), 'pppca');
  eq(str('LLAMA', 'ALLOW'), 'pcpaa');
  eq(str('SPEED', 'ABIDE'), 'aapap');
  eq(str('EERIE', 'GREET'), 'pppaa');
  eq(str('AAAAB', 'ABBBB'), 'caaac');
  eq(str('AABB', 'ABAB'), 'cppc');
});

test('wordle: green takes priority over yellow', () => {
  eq(str('EXXXE', 'ABCDE'), 'aaaac');
  eq(str('AAXX', 'XAAY'), 'pcpa');
});

test('wordle: wrong length rejected', () => {
  eq(isValidGuess('CRAN', 'CRANE'), false);
  eq(isValidGuess('CRANES', 'CRANE'), false);
  eq(isValidGuess('CR4NE', 'CRANE'), false);
  eq(isValidGuess('CRANE', 'CRANE'), true);
});

test('wordle: keyboard best-state merge', () => {
  let k = mergeKeys({}, 'ALLEY', ['p', 'c', 'a', 'a', 'a']);
  eq(k, { A: 'p', L: 'c', E: 'a', Y: 'a' });
  k = mergeKeys(k, 'EAGLE', ['p', 'c', 'a', 'a', 'a']);
  eq(k.A, 'c');
  eq(k.E, 'p');
  k = mergeKeys(k, 'LLLLL', ['a', 'a', 'a', 'a', 'a']);
  eq(k.L, 'c');
});

test('wordle: progression through win, loss and finish', () => {
  let s = freshState(DEF);
  eq(currentStatus(DEF, s), 'playing');
  eq(submitGuess(DEF, s, 'CRAN'), null);
  s = submitGuess(DEF, s, 'CRANE');
  eq(currentStatus(DEF, s), 'won');
  eq(submitGuess(DEF, s, 'CRANE'), null);
  s = nextRound(DEF, s);
  eq(s.r, 1);
  for (let i = 0; i < 5; i++) s = submitGuess(DEF, s, 'BAKE');
  eq(currentStatus(DEF, s), 'playing');
  s = submitGuess(DEF, s, 'BAKE');
  eq(currentStatus(DEF, s), 'lost');
  s = nextRound(DEF, s);
  eq(isFinished(DEF, s), true);
  eq(currentStatus(DEF, s), 'finished');
  eq(nextRound(DEF, s), s);
  eq(solvedCount(DEF, s), 1);
  eq(roundStatus(['AAAAA'], 'CRANE'), 'playing');
});

test('wordle: nextRound does nothing mid-round', () => {
  const s = freshState(DEF);
  eq(nextRound(DEF, s), s);
});

test('wordle: state restore is defensive', () => {
  const fresh = freshState(DEF);
  eq(normalizeState(DEF, null), fresh);
  eq(normalizeState(DEF, { r: 0, g: [['CRANE']] }), fresh);
  eq(normalizeState(DEF, { r: 0, g: [['CRAN'], []] }), fresh);
  eq(normalizeState(DEF, { r: 1, g: [['BBBBB'], []] }), fresh);
  eq(normalizeState(DEF, { r: 0, g: [[], ['CAKE']] }), fresh);
  eq(normalizeState(DEF, { r: 9, g: [[], []] }), fresh);
  const ok = { r: 1, g: [['BBBBB', 'CRANE'], ['BAKE']] };
  eq(normalizeState(DEF, ok), ok);
});

test('wordle: summary', () => {
  eq(summaryText(DEF, null), '');
  eq(summaryText(DEF, freshState(DEF)), '');
  eq(summaryText(DEF, { r: 0, g: [['CRANE'], []] }), '1/2');
  eq(summaryText(DEF, { r: 0, g: [['BBBBB'], []] }), '0/2');
});

test('wordle: word cleaning and validation', () => {
  eq(cleanWord('cr-an3e '), 'CRANE');
  eq(validateWords([]), ['Add at least one word']);
  eq(validateWords(['CRANE', 'PARTY']), []);
  eq(validateWords(['CAT']).length, 1);
  eq(validateWords(['ABCDEFGH']).length, 1);
  eq(validateWords(['CR4NE']).length, 1);
});

test('wordle: validate with word packs', () => {
  eq(wordleGame.validate({ w: [], k: [1, 5, 500] }), []);
  eq(wordleGame.validate({ w: [] }), ['Add at least one word']);
  eq(wordleGame.validate({ w: ['CRANE'], k: [1, 5, 500] }), []);
  eq(wordleGame.validate({ w: ['CAT'], k: [1, 5, 500] }).length, 1);
  eq(wordleGame.validate({ w: ['CRANE', 'PARTY'] }), []);
});

test('wordle: tile and guess labels', () => {
  eq(tileLabel(2, 3, 'A', 'c'), 'Row 2, letter 3, A, correct spot');
  eq(tileLabel(1, 1, 'B', 'p'), 'Row 1, letter 1, B, present');
  eq(tileLabel(1, 2, 'C', 'a'), 'Row 1, letter 2, C, not in word');
  eq(tileLabel(3, 1, 'D', null), 'Row 3, letter 1, D');
  eq(tileLabel(3, 1, '', null), 'Row 3, letter 1, empty');
  eq(guessAnnouncement(1, 'AB', ['c', 'a']), 'Guess 1: A correct spot, B not in word');
});

test('wordle: done, guessesUsed, bestWord', () => {
  const def = { w: ['CRANE', 'CAKE'] };
  eq(done(def, null), false);
  eq(done({ w: [] }, null), false);
  const s = { r: 2, g: [['BUILD', 'CRANE'], ['CAKE']] };
  eq(done(def, s), true);
  eq(done(def, { r: 1, g: [['CRANE'], []] }), false);
  eq(guessesUsed(def, s), 3);
  eq(bestWord(def, s), { word: 'CAKE', guesses: 1 });
  eq(bestWord(def, { r: 2, g: [['BUILD', 'BUILD', 'BUILD', 'BUILD', 'BUILD', 'BUILD'], ['CAKE']] }).word, 'CAKE');
});

test('wordle: shareText emoji grid', () => {
  const def = { w: ['CRANE', 'CAKE'] };
  const s = { r: 2, g: [['BUILD', 'CRANE'], ['CAKE']] };
  eq(shareText(def, s, 'Ann'), 'Ann Wordle 2/2\n\n⬛⬛⬛⬛⬛\n🟩🟩🟩🟩🟩\n\n🟩🟩🟩🟩');
  eq(shareText(def, s).split('\n')[0], 'Wordle 2/2');
});

test('wordle: progress is 0 with no state, partial mid-game, 1 exactly when done', () => {
  const def = { w: ['APPLE', 'PLUMB'] };
  eq(wordleGame.progress(def, null), 0);
  eq(wordleGame.progress(def, { r: 0, g: [[], []] }), 0);
  const half = { r: 1, g: [['APPLE'], []] };
  eq([wordleGame.progress(def, half), wordleGame.done(def, half)], [0.5, false]);
  const all = { r: 2, g: [['APPLE'], ['PLUMB']] };
  eq([wordleGame.progress(def, all), wordleGame.done(def, all)], [1, true]);
  eq(wordleGame.progress(null, all), 0);
});
