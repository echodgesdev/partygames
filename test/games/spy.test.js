import { test, eq } from '../harness.js';
import { BUILT_IN_PLACES, checkGuests, dealRounds, placesOf, spyNames, readState } from '../../js/games/spy-logic.js';

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const named = (flags) => flags.map((secret, i) => ({ name: 'G' + i, key: 'K' + i, secret }));

test('spy: deal gives one flag string per guest with the right spy count', () => {
  const { r, flags } = dealRounds(6, 30, 5, 2, seeded(1));
  eq(r.length, 5);
  eq(flags.length, 6);
  for (let i = 0; i < 5; i++) eq(flags.filter((f) => f[i] === '1').length, 2);
  eq(flags.every((f) => /^[01]{5}$/.test(f)), true);
});

test('spy: places differ between rounds when there are enough', () => {
  const { r } = dealRounds(4, 10, 10, 1, seeded(7));
  eq(new Set(r).size, 10);
  const few = dealRounds(4, 3, 7, 1, seeded(3)).r;
  eq(few.every((v, i) => i === 0 || v !== few[i - 1]), true);
  eq(few.every((v) => v >= 0 && v < 3), true);
});

test('spy: spies are spread fairly', () => {
  const { flags } = dealRounds(5, 30, 10, 1, seeded(11));
  eq(flags.map((f) => f.split('1').length - 1), [2, 2, 2, 2, 2]);
  const uneven = dealRounds(4, 30, 5, 1, seeded(5)).flags.map((f) => f.split('1').length - 1);
  eq(Math.max(...uneven) - Math.min(...uneven) <= 1, true);
});

test('spy: built-ins used when no places given', () => {
  eq(placesOf({ r: [] }), BUILT_IN_PLACES);
  eq(placesOf({ p: ['A', 'B'] }), ['A', 'B']);
  eq(BUILT_IN_PLACES.length >= 30, true);
});

test('spy: checkGuests accepts a good deal', () => {
  const { r, flags } = dealRounds(4, 30, 3, 1, seeded(2));
  eq(checkGuests({ r }, named(flags)), []);
});

test('spy: checkGuests flags problems', () => {
  eq(checkGuests({ r: [] }, named(['', '', ''])).length, 1);
  eq(checkGuests({ r: [0, 1] }, named(['10', '01'])).length >= 1, true);
  eq(checkGuests({ r: [0, 99] }, named(['10', '01', '00'])).length, 1);
  eq(checkGuests({ r: [0, 1] }, named(['10', '01', '0'])).length, 1);
  eq(checkGuests({ r: [0, 1] }, named(['10', '11', '00'])).length, 1);
  eq(checkGuests({ r: [0], s: 2 }, named(['1', '1', '0'])).length, 1);
});

test('spy: spyNames lists the spies of a round', () => {
  const guests = [{ name: 'A', secrets: { g1: '10' } }, { name: 'B', secrets: { g1: '01' } }, { name: 'C', secrets: { g1: '00' } }];
  eq(spyNames(guests, 'g1', 0), ['A']);
  eq(spyNames(guests, 'g1', 1), ['B']);
});

import { done as spyDone } from '../../js/games/spy.js';

test('spy: done once a secret was revealed', () => {
  eq(spyDone({}, null), false);
  eq(spyDone({}, { o: 1 }), false);
  eq(spyDone({}, { o: 0, s: 1 }), true);
});

test('spy: readState gives a valid state for any saved input and keeps good ones', () => {
  const bad = [null, undefined, {}, [], 'x', 7, NaN, true, { o: 'a', s: 'b', r: {}, e: 5, n: -1 }, { o: 99, s: -4, e: [null, 3, [9, 'x'], [0, [1, null]], [0, []]] }, { o: { a: [] }, e: { x: 1 } }];
  for (const input of bad) {
    const out = readState(input, 3);
    eq(Number.isInteger(out.o) && out.o >= 0 && out.o < 3, true, 'o in range');
    eq(out.s === undefined || out.s === 1, true, 's flag');
  }
  eq(readState({ o: 2, s: 1 }, 3), { o: 2, s: 1 });
  eq(readState({ o: 1 }, 3), { o: 1 });
  eq(readState({ o: 3 }, 3), { o: 0 });
  eq(readState({ o: 2, junk: 1 }, 3), { o: 2 });
});
