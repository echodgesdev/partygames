import { test, eq } from '../harness.js';
import { allChecked, checkedFrom, progressText, toggleChecked } from '../../js/games/check-logic.js';
import huntGame from '../../js/games/hunt.js';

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

test('hunt: progress is 0 with no state, partial mid-game, 1 exactly when done', () => {
  const def = { i: ['a', 'b', 'c', 'd'] };
  eq(huntGame.progress(def, null), 0);
  eq([huntGame.progress(def, { c: [0, 1] }), huntGame.done(def, { c: [0, 1] })], [0.5, false]);
  eq([huntGame.progress(def, { c: [0, 1, 2, 3] }), huntGame.done(def, { c: [0, 1, 2, 3] })], [1, true]);
  eq(huntGame.progress({ i: [] }, { c: [0] }), 0);
});
