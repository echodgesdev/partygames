import { test, eq } from './harness.js';
import { daysToGo, greeting, isStamped, newStamps, passport, passportCount, passportLabel, passportParties, percent, STARTED, stampProgress } from '../js/components/passport-logic.js';

const TODAY = '2026-12-09';

test('passport: daysToGo counts calendar days', () => {
  eq(daysToGo('2026-12-09', TODAY), 0);
  eq(daysToGo('2026-12-10', TODAY), 1);
  eq(daysToGo('2027-01-01', TODAY), 23);
  eq(daysToGo('2026-12-01', TODAY), -8);
  eq(daysToGo('2026-03-29', '2026-03-28'), 1, 'across a clock change');
  eq(daysToGo('', TODAY), null);
  eq(daysToGo('soon', TODAY), null);
});

test('passport: guest greeting by party date', () => {
  const hi = (date, extra = {}) => greeting({ who: 'guest', name: 'Monica', date, today: TODAY, ...extra });
  eq(hi('2026-12-09'), "It's party day, Monica!");
  eq(hi('2026-12-10'), "Party's tomorrow, Monica!");
  eq(hi('2026-12-12'), '3 days to go, Monica!');
  eq(hi('2026-11-30'), 'Thanks for coming, Monica!');
  eq(hi(''), 'Welcome back, Monica!');
  eq(hi('', { firstVisit: true }), 'Welcome, Monica!');
  eq(greeting({ who: 'guest', name: '  ', date: '', today: TODAY }), 'Welcome back, friend!');
});

test('passport: host and plus-one greetings', () => {
  eq(greeting({ who: 'host', name: 'ignored', date: TODAY, today: TODAY }), "It's party day, host!");
  eq(greeting({ who: 'host', date: '2026-12-19', today: TODAY }), '10 days to go, host!');
  eq(greeting({ who: 'host', date: '2026-01-01', today: TODAY }), 'Thanks for hosting!');
  eq(greeting({ who: 'host', date: '', today: TODAY }), 'Welcome back, host!');
  eq(greeting({ who: 'plus', name: 'Plus-one', date: '', today: TODAY, firstVisit: true }), 'Welcome, plus-one!');
  eq(greeting({ who: 'plus', date: TODAY, today: TODAY }), "It's party day, plus-one!");
});

test('passport: isStamped uses done(), else any saved state', () => {
  const plain = {};
  const withDone = { done: (def, state) => Boolean(state?.f) };
  const broken = { done: () => { throw new Error('boom'); } };
  eq(isStamped(plain, { w: [] }, null), false);
  eq(isStamped(plain, { w: [] }, { c: [] }), true);
  eq(isStamped(withDone, { w: [] }, { c: [] }), false);
  eq(isStamped(withDone, { w: [] }, { f: 1 }), true);
  eq(isStamped(withDone, null, { f: 1 }), false, 'locked games never stamp');
  eq(isStamped(plain, null, { c: [] }), false);
  eq(isStamped(broken, {}, {}), false);
  eq(isStamped(null, {}, {}), true);
});

test('passport: counts and new stamps', () => {
  const book = passport([{ id: 'a', stamped: true }, { id: 'b', stamped: false }, { id: 'c', stamped: true }]);
  eq(book, { total: 3, count: 2, complete: false, ids: ['a', 'c'] });
  eq(passport([{ id: 'a', stamped: true }]).complete, true);
  eq(passport([]), { total: 0, count: 0, complete: false, ids: [] });
  eq(newStamps(['a', 'c'], ['c', 'x']), ['a']);
  eq(newStamps(['a', 'c'], []), ['a', 'c']);
  eq(passportCount(4, 10), '4 of 10');
  eq(passportLabel(3, 10), 'Party passport, 3 of 10 stamped');
});

test('passport: percent', () => {
  eq(percent(0, 10), 0);
  eq(percent(3, 10), 30);
  eq(percent(1, 3), 33);
  eq(percent(2, 3), 67);
  eq(percent(10, 10), 100);
  eq(percent(5, 0), 0);
  eq(percent(12, 10), 100);
});

test('passport: stampProgress uses the module, clamps, and never throws', () => {
  const def = { w: ['A'] };
  const half = { progress: () => 0.5 };
  eq(stampProgress(half, def, { x: 1 }, false), 0.5);
  eq(stampProgress(half, def, { x: 1 }, true), 1, 'stamped is always full');
  eq(stampProgress({ progress: () => 3 }, def, null, false), 1, 'clamped high');
  eq(stampProgress({ progress: () => -2 }, def, null, false), 0, 'clamped low');
  eq(stampProgress({ progress: () => { throw new Error('x'); } }, def, { x: 1 }, false), STARTED, 'a throw falls back');
  eq(stampProgress({ progress: () => 'lots' }, def, null, false), 0, 'no number falls back');
  eq(stampProgress({ progress: () => NaN }, def, { x: 1 }, false), STARTED);
  eq(stampProgress({}, def, { x: 1 }, false), STARTED, 'saved state without progress: a sliver');
  eq(stampProgress({}, def, null, false), 0);
  eq(stampProgress(null, def, null, true), 1);
  eq(stampProgress(half, null, { x: 1 }, false), 0, 'locked: empty');
  let seen = 'unset';
  stampProgress({ progress: (_, state) => { seen = state; return 0; } }, def, undefined, false);
  eq(seen, null, 'progress gets null for no state');
});

test('passport: passportParties keeps joined parties, newest date first, undated last', () => {
  const list = [
    { id: 'a', date: '2026-01-05', savedAt: 5 },
    { id: 'b', date: '', savedAt: 9 },
    { id: 'c', date: '2026-12-24', savedAt: 1 },
    { id: 'd', date: '2026-06-01', savedAt: 3 },
    { id: 'e', date: '', savedAt: 2 },
    { id: 'f', date: '2026-06-01', savedAt: 7 },
  ];
  const joined = (id) => id !== 'd';
  eq(passportParties(list, joined).map((p) => p.id), ['c', 'f', 'a', 'b', 'e']);
  eq(passportParties(list, () => false), []);
  eq(passportParties([], () => true), []);
});
