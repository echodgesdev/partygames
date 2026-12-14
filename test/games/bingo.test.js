import { test, eq } from '../harness.js';
import game from '../../js/games/bingo.js';
import {
  buildCard,
  cardSeed,
  newPhoneSeed,
  phoneSeed,
  completedLines,
  defFrom,
  done,
  peopleMet,
  shareText,
  matchNames,
  freeIndex,
  linesFor,
  markCell,
  markedFrom,
  promptsNeeded,
  sizeOf,
  summaryText,
  unmarkCell,
  validateDef,
} from '../../js/games/bingo-logic.js';

const PROMPTS = Array.from({ length: 40 }, (_, i) => `Prompt ${i}`);

test('bingo: module identity', () => {
  eq([game.type, game.label, game.icon], ['bingo', 'People Bingo', '🎯']);
  eq(game.blank(), { i: [], n: 4 });
});

test('bingo: sizes and prompts needed', () => {
  eq(sizeOf({}), 5);
  eq(sizeOf({ n: 4 }), 4);
  eq(sizeOf({ n: 7 }), 5);
  eq([3, 4, 5].map(promptsNeeded), [8, 16, 24]);
  eq([3, 4, 5].map(freeIndex), [4, -1, 12]);
  eq(defFrom(['a'], 5), { i: ['a'] });
  eq(defFrom(['a'], 3), { i: ['a'], n: 3 });
});

test('bingo: same seed gives the same card, other keys differ', () => {
  const a = buildCard(PROMPTS, 5, cardSeed('g1', { key: 'ABC' }));
  eq(buildCard(PROMPTS, 5, cardSeed('g1', { key: 'abc' })), a);
  eq(JSON.stringify(buildCard(PROMPTS, 5, cardSeed('g1', { key: 'XYZ' }))) === JSON.stringify(a), false);
  eq(cardSeed('g1', null), 'g1:HOST');
  eq(cardSeed('g1', { key: '' }), 'g1:HOST', 'a plus-one with no seed yet');
  eq(cardSeed('g1', { key: '' }, 'AB23CD'), 'g1:~AB23CD', 'a plus-one with their phone seed');
  eq(cardSeed('g1', { key: 'abc' }, 'AB23CD'), 'g1:ABC', 'a key wins over a seed');
  eq(new Set(a.filter(Boolean)).size, 24);
});

test('bingo: FREE sits in the centre of odd cards only', () => {
  const five = buildCard(PROMPTS, 5, 's');
  eq(five.length, 25);
  eq(five[12], null);
  eq(five.filter((c) => c === null).length, 1);
  const three = buildCard(PROMPTS, 3, 's');
  eq(three[4], null);
  eq(three.length, 9);
  const four = buildCard(PROMPTS, 4, 's');
  eq(four.length, 16);
  eq(four.includes(null), false);
});

test('bingo: line counts and detection', () => {
  eq([3, 4, 5].map((n) => linesFor(n).length), [8, 10, 12]);
  eq(completedLines(3, []).length, 0);
  eq(completedLines(3, [[3, ''], [5, '']]).length, 1);
  eq(completedLines(3, [[0, ''], [8, '']]).length, 1);
  eq(completedLines(4, [[0, ''], [1, ''], [2, ''], [3, '']]).length, 1);
  eq(completedLines(4, [[0, ''], [5, ''], [10, ''], [15, '']]).length, 1);
  eq(completedLines(4, [[3, ''], [6, ''], [9, ''], [12, '']]).length, 1);
  eq(completedLines(5, [[10, ''], [11, ''], [13, ''], [14, '']]).length, 1);
  eq(completedLines(5, [[2, ''], [7, ''], [17, ''], [22, '']]).length, 1);
  eq(completedLines(5, [[0, ''], [6, ''], [18, ''], [24, '']]).length, 1);
});

test('bingo: validation counts prompts', () => {
  eq(validateDef({ i: PROMPTS.slice(0, 8) }).length, 1);
  eq(validateDef({ i: PROMPTS.slice(0, 8) })[0].includes('16 more'), true);
  eq(validateDef({ i: PROMPTS.slice(0, 8), n: 3 }), []);
  eq(validateDef({ i: PROMPTS.slice(0, 16), n: 4 }), []);
  eq(validateDef({ i: [...PROMPTS.slice(0, 7), '  '], n: 3 }).length, 1);
  eq(game.validate({ i: PROMPTS.slice(0, 24) }), []);
  eq(game.validate({ i: PROMPTS, n: 9 }).length, 1);
});

test('bingo: state is normalised against the card', () => {
  eq(markedFrom({ m: [[3, ' Sam '], [3, 'dup'], [99, 'x'], [-1, ''], [4, ''], 'x', [7]] }, 3), [[3, 'Sam'], [7, '']]);
  eq(markedFrom(null, 5), []);
  eq(markCell([[2, 'a']], 0, 'b'), [[0, 'b'], [2, 'a']]);
  eq(markCell([[2, 'a']], 2, 'z'), [[2, 'z']]);
  eq(unmarkCell([[0, 'b'], [2, 'a']], 0), [[2, 'a']]);
});

test('bingo: summary', () => {
  const def = { i: PROMPTS, n: 3 };
  eq(summaryText(def, null), '');
  eq(summaryText(def, { m: [[0, '']] }), '2/9');
  eq(summaryText(def, { m: [[3, ''], [5, '']] }), 'Bingo!');
  eq(game.summary(def, { m: [[3, '']] }), '2/9');
  eq(game.answerKey(def, {}), null);
});

test('bingo: done, peopleMet, shareText', () => {
  const def = { n: 3, i: PROMPTS };
  eq(done(def, null), false);
  eq(done(def, { m: [[0, 'A'], [1, 'B']] }), false);
  eq(done(def, { m: [[0, 'A'], [1, 'B'], [2, 'C']] }), true);
  eq(peopleMet([[0, 'Ann'], [1, 'ann '], [2, ''], [3, 'Bo']]), 2);
  eq(shareText('Ann', 2, 11, 7), 'Ann People Bingo: 2 lines, 11 squares, 7 people met');
  eq(shareText('', 1, 1, 0), 'People Bingo: 1 line, 1 square');
});

test('bingo: progress is 0 with no state, partial mid-game, 1 exactly when done', () => {
  const def = { i: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], n: 3 };
  eq(game.progress(def, null), 0);
  const some = { m: [[0, ''], [5, '']] };
  eq([game.progress(def, some), game.done(def, some)], [3 / 9, false]);
  const line = { m: [[0, ''], [1, ''], [2, '']] };
  eq([game.progress(def, line), game.done(def, line)], [1, true]);
});

test('bingo: matchNames suggests guest names as you type', () => {
  const names = ['Ann Lee', 'Bob', 'Joanna', 'Dan', 'Bob'];
  eq(matchNames(names, ''), ['Ann Lee', 'Bob', 'Joanna', 'Dan'], 'all, no repeats');
  eq(matchNames(names, '', ['bob']), ['Ann Lee', 'Joanna', 'Dan', 'Bob'], 'names already on the card go last');
  eq(matchNames(names, 'an'), ['Ann Lee', 'Joanna', 'Dan'], 'a word starting with it first, then containing it');
  eq(matchNames(names, 'lee'), ['Ann Lee'], 'any word');
  eq(matchNames(names, 'zz'), []);
  eq(matchNames(null, 'a'), []);
  eq(matchNames(['A', 'B', 'C'], '', [], 2), ['A', 'B'], 'at most max');
});

test('bingo: plus-ones get their own card from a per-phone seed', () => {
  const seeds = new Set(Array.from({ length: 20 }, () => newPhoneSeed()));
  eq(seeds.size > 15, true, 'seeds differ');
  eq([...seeds].every((s) => phoneSeed({ s }) === s), true, 'every new seed is valid');
  eq([phoneSeed(null), phoneSeed({ m: [] }), phoneSeed({ s: 'bad' }), phoneSeed({ s: 42 })], [null, null, null, null]);
  const a = buildCard(PROMPTS, 5, cardSeed('g1', { key: '' }, 'AAAAAA'));
  const b = buildCard(PROMPTS, 5, cardSeed('g1', { key: '' }, 'BBBBBB'));
  eq(JSON.stringify(a) === JSON.stringify(b), false, 'two plus-ones, two cards');
  eq(buildCard(PROMPTS, 5, cardSeed('g1', { key: '' }, 'AAAAAA')), a, 'the same phone keeps its card');
});

test('bingo: pinned card for one prompt list, size and seed', () => {
  eq(buildCard(PROMPTS, 5, cardSeed('g1', { key: 'ABC' })), [
    'Prompt 26', 'Prompt 29', 'Prompt 38', 'Prompt 8', 'Prompt 1',
    'Prompt 9', 'Prompt 20', 'Prompt 19', 'Prompt 13', 'Prompt 37',
    'Prompt 39', 'Prompt 18', null, 'Prompt 32', 'Prompt 34',
    'Prompt 27', 'Prompt 17', 'Prompt 36', 'Prompt 25', 'Prompt 30',
    'Prompt 31', 'Prompt 16', 'Prompt 21', 'Prompt 5', 'Prompt 28',
  ]);
});
