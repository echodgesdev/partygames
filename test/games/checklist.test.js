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
