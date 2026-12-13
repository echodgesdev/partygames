import { test, eq } from './harness.js';
import { hashSeed, mulberry32, seededShuffle } from '../js/core/math.js';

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
