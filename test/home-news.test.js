import { test, eq } from './harness.js';
import { NEWS, newsOf, partiesMark, passportsMark, printsMark, withBaseline } from '../js/components/home-news-logic.js';

test('home news: marks ignore order and change with content', () => {
  eq(partiesMark([{ id: 'a', savedAt: 1 }, { id: 'b', savedAt: 2 }]), partiesMark([{ id: 'b', savedAt: 2 }, { id: 'a', savedAt: 1 }]));
  eq(partiesMark([{ id: 'a', savedAt: 1 }]) === partiesMark([{ id: 'a', savedAt: 3 }]), false, 'a re-saved party');
  eq(passportsMark([{ id: 'a', stamped: ['g1', 'g2'] }]), passportsMark([{ id: 'a', stamped: ['g2', 'g1'] }]));
  eq(passportsMark([{ id: 'a', stamped: ['g1'] }]) === passportsMark([{ id: 'a', stamped: ['g1', 'g2'] }]), false, 'a new stamp');
  eq(printsMark([{ id: 'a', photos: [] }]), printsMark([]), 'no photos is no prints');
  eq(printsMark([{ id: 'a', photos: ['data:x1'] }]) === printsMark([{ id: 'a', photos: ['data:x2'] }]), false, 'a new photo');
  eq(partiesMark(null), partiesMark([]));
});

test('home news: nothing sparkles until a baseline exists', () => {
  const current = { [NEWS.prints]: '1', [NEWS.passports]: '2', [NEWS.parties]: '3' };
  eq(newsOf({}, current), { prints: false, passports: false, parties: false });
  eq(newsOf(null, current), { prints: false, passports: false, parties: false });
  eq(newsOf({ prints: '1', passports: '9', parties: '3' }, current), { prints: false, passports: true, parties: false });
  eq(withBaseline({ passports: '9' }, current), { passports: '9', prints: '1', parties: '3' });
  eq(withBaseline('junk', current), { prints: '1', passports: '2', parties: '3' });
});
