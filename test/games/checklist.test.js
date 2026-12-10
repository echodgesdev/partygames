import { test, eq } from '../harness.js';
import checklist from '../../js/games/checklist.js';

test('checklist: validate', () => {
  eq(checklist.validate({ i: [] }).length, 1);
  eq(checklist.validate({ i: [['7:00', ''], ['', 'Dinner']] }).length, 1);
  eq(checklist.validate({ i: [['7:00', 'Guests'], ['', 'Dinner']] }), []);
});

test('checklist: summary', () => {
  const def = { i: [['', 'a'], ['', 'b']] };
  eq(checklist.summary(def, null), '');
  eq(checklist.summary(def, { c: [1] }), '1/2');
});

test('checklist: progress is 0 with no state, partial mid-game, 1 exactly when done', () => {
  const def = { i: [['', 'a'], ['', 'b']] };
  eq(checklist.progress(def, null), 0);
  eq([checklist.progress(def, { c: [1] }), checklist.done(def, { c: [1] })], [0.5, false]);
  eq([checklist.progress(def, { c: [0, 1] }), checklist.done(def, { c: [0, 1] })], [1, true]);
});
