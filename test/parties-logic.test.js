import { test, eq } from './harness.js';
import { splitParties, waitingForDay } from '../js/components/parties-logic.js';

test('splitParties: upcoming soonest first then undated, past most recent first', () => {
  const list = [
    { id: 'a', date: '' },
    { id: 'b', date: '2026-12-20' },
    { id: 'c', date: '2026-12-01' },
    { id: 'd', date: '2026-12-09' },
    { id: 'e', date: 'junk' },
    { id: 'f', date: '2025-06-01' },
    { id: 'g', date: '2026-12-10' },
  ];
  const { upcoming, past } = splitParties(list, '2026-12-09');
  eq(upcoming.map((x) => x.id), ['d', 'g', 'b', 'a', 'e']);
  eq(past.map((x) => x.id), ['c', 'f']);
});

test('splitParties: an empty list', () => {
  eq(splitParties([], '2026-12-09'), { upcoming: [], past: [] });
});

test('waitingForDay: shut before the party day, open on it and after', () => {
  const party = { date: '2026-12-19', wait: true };
  eq(waitingForDay(party, '2026-12-18'), true, 'the day before');
  eq(waitingForDay(party, '2026-12-19'), false, 'on the day');
  eq(waitingForDay(party, '2027-01-02'), false, 'after');
  eq(waitingForDay({ date: '2026-12-19' }, '2026-12-01'), false, 'not set to wait');
  eq(waitingForDay({ date: '', wait: true }, '2026-12-01'), false, 'no date');
});
