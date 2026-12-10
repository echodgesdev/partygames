import { test, eq } from '../harness.js';
import { allChecked, checkedFrom, progressText, toggleChecked } from '../../js/games/hunt-logic.js';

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

test('hunt: allChecked and the done rule', async () => {
  eq(allChecked(null, 3), false);
  eq(allChecked({ c: [0, 1] }, 3), false);
  eq(allChecked({ c: [2, 0, 1] }, 3), true);
  eq(allChecked({ c: [] }, 0), false);
  const hunt = (await import('../../js/games/hunt.js')).default;
  eq(hunt.done({ i: ['a', 'b'] }, { c: [0, 1] }), true);
  eq(hunt.done({ i: ['a', 'b'] }, null), false);
  const list = (await import('../../js/games/checklist.js')).default;
  eq(list.done({ i: [['', 'a']] }, { c: [0] }), true);
  eq(list.done(null, null), false);
});
