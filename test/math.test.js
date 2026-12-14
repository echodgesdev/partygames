import { test, eq } from './harness.js';
import { hashSeed, mulberry32, plural, randomCode, randomItem, seededShuffle } from '../js/core/math.js';

// These outputs are pinned on purpose. Bingo cards, mixer order and would-you-rather order all come from these
// functions; if a number here changes, every stored party re-deals.

test('hashSeed: pinned values', () => {
  eq(hashSeed(''), 2166136261);
  eq(hashSeed('abc'), 440920331);
  eq(hashSeed('q08536:YAY'), 2399705965);
});

test('mulberry32: pinned sequence for seed 12345', () => {
  const r = mulberry32(12345);
  eq([r(), r(), r(), r(), r()], [
    0.9797282677609473,
    0.3067522644996643,
    0.484205421525985,
    0.817934412509203,
    0.5094283693470061,
  ]);
});

test('mulberry32: pinned first values for hashSeed("DEMO")', () => {
  const r = mulberry32(hashSeed('DEMO'));
  eq([r(), r(), r()], [0.19249858800321817, 0.13417783472687006, 0.9290187479928136]);
});

test('seededShuffle: pinned order for seed 7', () => {
  eq(seededShuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], mulberry32(7)), [6, 5, 8, 1, 2, 3, 4, 7, 9, 0]);
});

test('seededShuffle: does not change its input', () => {
  const input = [1, 2, 3];
  seededShuffle(input, mulberry32(1));
  eq(input, [1, 2, 3]);
});

test('randomItem picks from a list or a string', () => {
  const list = ['a', 'b', 'c'];
  for (let i = 0; i < 50; i++) {
    eq(list.includes(randomItem(list)), true);
    eq('xyz'.includes(randomItem('xyz')), true);
  }
  eq(randomItem(['only']), 'only');
});

test('randomCode: length and alphabet', () => {
  for (let i = 0; i < 50; i++) eq(/^[AB]{5}$/.test(randomCode(5, 'AB')), true);
  eq(randomCode(0, 'AB'), '');
  eq(randomCode(3, 'Z'), 'ZZZ');
});

test('plural: one for exactly 1, else many', () => {
  eq(plural(1, 'game'), 'game');
  eq(plural(0, 'game'), 'games');
  eq(plural(2, 'game'), 'games');
  eq(plural(1, 'party', 'parties'), 'party');
  eq(plural(3, 'party', 'parties'), 'parties');
});
