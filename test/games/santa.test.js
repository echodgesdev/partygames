import { test, eq } from '../harness.js';
import { drawNames, checkAssignment, validateGuests } from '../../js/games/santa-logic.js';
import santa from '../../js/games/santa.js';

const NAMES = ['A', 'B', 'C', 'D', 'E', 'F'];

test('santa: draw is a permutation with no self, many times', () => {
  for (let i = 0; i < 200; i++) {
    const map = drawNames(NAMES, []);
    eq(Object.keys(map).sort(), NAMES);
    eq(Object.values(map).sort(), NAMES);
    for (const n of NAMES) eq(map[n] !== n, true);
    eq(checkAssignment(NAMES, [], map), []);
  }
});

test('santa: exclusions are respected both ways', () => {
  const x = [['A', 'B'], ['C', 'D']];
  for (let i = 0; i < 200; i++) {
    const map = drawNames(NAMES, x);
    eq(checkAssignment(NAMES, x, map), []);
    eq(map.A !== 'B' && map.B !== 'A' && map.C !== 'D' && map.D !== 'C', true);
  }
});

test('santa: three people have a valid draw', () => {
  const map = drawNames(['A', 'B', 'C'], []);
  eq(checkAssignment(['A', 'B', 'C'], [], map), []);
});

test('santa: impossible cases give null', () => {
  eq(drawNames(['A'], []), null);
  eq(drawNames([], []), null);
  eq(drawNames(['A', 'B', 'C'], [['A', 'B'], ['A', 'C']]), null);
  eq(drawNames(['A', 'B', 'C'], [['A', 'B'], ['B', 'C'], ['A', 'C']]), null);
  eq(drawNames(['A', 'A', 'B'], []), null);
});

test('santa: custom rng works', () => {
  const map = drawNames(NAMES, [], () => 0);
  eq(checkAssignment(NAMES, [], map), []);
});

test('santa: checkAssignment finds problems', () => {
  eq(checkAssignment(NAMES, [], { A: 'A' }).length > 0, true);
  const bad = { A: 'B', B: 'B', C: 'D', D: 'Z', E: 'F' };
  const problems = checkAssignment(NAMES, [], bad);
  eq(problems.some((t) => t.includes('themselves')), true);
  eq(problems.some((t) => t.includes('drawn 2 times')), true);
  eq(problems.some((t) => t.includes('no longer a guest')), true);
  eq(problems.some((t) => t.includes('F has no one')), true);
  eq(checkAssignment(['A', 'B', 'C'], [['A', 'B']], { A: 'B', B: 'C', C: 'A' }).length, 1);
});

test('santa: validateGuests', () => {
  const g = (name, secret) => ({ name, key: name, secret });
  eq(validateGuests({}, [g('A', 'B'), g('B', 'A')]).length, 1);
  eq(validateGuests({}, [g('A', 'B'), g('B', 'C'), g('C', 'A')]), []);
  eq(validateGuests({}, [g('A', 'B'), g('B', 'C'), g('C', '')]).length > 0, true);
  eq(validateGuests({ x: [['A', 'B']] }, [g('A', 'B'), g('B', 'C'), g('C', 'A')]).length, 1);
});

test('santa: module contract', () => {
  eq(santa.type, 'santa');
  eq(santa.personal, true);
  eq(santa.blank(), {});
  eq(santa.validate({ b: '$20' }), []);
  eq(santa.summary({}, { s: 1 }), 'Seen');
  eq(santa.summary({}, null), '');
  eq(typeof santa.validateGuests, 'function');
});

import { done as santaDone } from '../../js/games/santa.js';

test('santa: done once the name was revealed', () => {
  eq(santaDone({}, null), false);
  eq(santaDone({}, {}), false);
  eq(santaDone({}, { s: 1 }), true);
  eq(santa.done({}, { s: 1 }), true);
});
