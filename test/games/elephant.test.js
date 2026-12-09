import { test, eq } from '../harness.js';
import { isValidOrder, nextUp, orderFrom, toggleGone } from '../../js/games/elephant-logic.js';
import elephant from '../../js/games/elephant.js';

test('elephant: isValidOrder', () => {
  eq(isValidOrder([2, 0, 1], 3), true);
  eq(isValidOrder([0, 0, 1], 3), false);
  eq(isValidOrder([0, 1], 3), false);
  eq(isValidOrder([0, 1, 3], 3), false);
  eq(isValidOrder(null, 3), false);
});

test('elephant: orderFrom keeps a valid saved order, reshuffles otherwise', () => {
  eq(orderFrom({ o: [2, 0, 1], d: [2, 2, 9] }, 3), { o: [2, 0, 1], d: [2] });
  const fresh = orderFrom({ o: [0, 1], d: [0] }, 3);
  eq([...fresh.o].sort(), [0, 1, 2]);
  eq(fresh.d, []);
});

test('elephant: toggleGone and nextUp', () => {
  eq(toggleGone([1], 0), [1, 0]);
  eq(toggleGone([1, 0], 1), [0]);
  eq(nextUp([3, 0, 2], [3]), 0);
  eq(nextUp([1, 0], [0, 1]), -1);
});

test('elephant: validate needs two names', () => {
  eq(elephant.validate({ p: ['A'] }).length, 1);
  eq(elephant.validate({ p: ['A', 'B'] }), []);
});
