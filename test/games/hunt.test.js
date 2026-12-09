import { test, eq } from '../harness.js';
import { checkedFrom, progressText, toggleChecked } from '../../js/games/hunt-logic.js';

test('hunt: checkedFrom drops junk and duplicates', () => {
  eq(checkedFrom({ c: [3, 1, 1, 9, -1, 'x'] }, 5), [1, 3]);
  eq(checkedFrom(null, 5), []);
  eq(checkedFrom({ c: 'no' }, 5), []);
});

test('hunt: toggleChecked adds and removes in order', () => {
  eq(toggleChecked([0, 3], 1), [0, 1, 3]);
  eq(toggleChecked([0, 1, 3], 1), [0, 3]);
});

test('hunt: progressText is empty until something is ticked', () => {
  eq(progressText(null, 8), '');
  eq(progressText({ c: [] }, 8), '');
  eq(progressText({ c: [0, 2, 4] }, 8), '3/8');
});
