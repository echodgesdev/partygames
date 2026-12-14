import { test, eq } from './harness.js';
import { clockTime, dateStamp, formatPartyDate, formatPartyDay, todayKey } from '../js/core/time.js';

test('todayKey uses the local calendar day', () => {
  eq(todayKey(new Date(2026, 11, 9, 23, 59)), '2026-12-09');
  eq(todayKey(new Date(2026, 0, 1, 0, 0)), '2026-01-01');
  eq(todayKey(new Date(2027, 8, 30, 12)), '2027-09-30');
});

test('dateStamp pads month and day', () => {
  eq(dateStamp(new Date(2026, 2, 5)), '2026-03-05');
});

test('formatPartyDate', () => {
  eq(formatPartyDate('2026-12-19'), 'Sat, Dec 19, 2026');
  eq(formatPartyDate('2027-01-01'), 'Fri, Jan 1, 2027');
  eq(formatPartyDate(''), '');
  eq(formatPartyDay('2026-12-19'), 'Sat, Dec 19');
  eq(formatPartyDay('2026-02-30'), '');
  eq(formatPartyDate('2026-02-30'), '');
  eq(formatPartyDate('19/12/2026'), '');
  eq(formatPartyDay(null), '');
});

test('clockTime', () => {
  eq(clockTime(0), '0:00');
  eq(clockTime(-5), '0:00');
  eq(clockTime(65000), '1:05');
  eq(clockTime(3600000 + 61000), '1:01:01');
});
