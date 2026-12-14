import { test, eq } from '../harness.js';
import {
  ROLES, autoWolves, checkDeal, checkWin, cleanExtras, dealProblem, dealRoles, gameRoles, isNight, narratorSteps, roleCounts, wolvesFor, readGuestState, readHostState,
} from '../../js/games/werewolf-logic.js';
import werewolf from '../../js/games/werewolf.js';
import { SAMPLES, SECRETS, GUESTS } from '../../dev/samples.js';

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const named = (secrets) => secrets.map((secret, i) => ({ name: 'G' + i, key: 'K' + i, secret }));

test('werewolf: auto werewolves is about 1 per 4-5 players, at least 1', () => {
  eq([3, 4, 5, 6, 7, 9, 12, 14, 18].map(autoWolves), [1, 1, 1, 1, 2, 2, 3, 3, 4]);
  eq(wolvesFor({ k: 1 }, 9), 2);
  eq(wolvesFor({ k: 1, n: 1 }, 9), 1);
});

test('werewolf: every role has a name, emoji, team and power', () => {
  for (const [c, r] of Object.entries(ROLES)) {
    eq(typeof r.name === 'string' && typeof r.emoji === 'string' && typeof r.power === 'string' && typeof r.night === 'string', true, c);
    eq(['W', 'V'].includes(r.team), true, c);
  }
  eq(ROLES.W.team, 'W');
  eq(ROLES.S.team, 'V');
});

test('werewolf: extras are cleaned and ordered', () => {
  eq(cleanExtras('DSX'), 'SD');
  eq(cleanExtras('MHDS'), 'SDHM');
  eq(cleanExtras(undefined), '');
});

test('werewolf: deal problems', () => {
  eq(dealProblem(3, 1, ''), 'few');
  eq(dealProblem(4, 2, ''), 'wolves');
  eq(dealProblem(5, 2, 'SDHM'), 'roles');
  eq(dealProblem(6, 2, 'SDHM'), null);
  eq(dealProblem(8, 2, 'SD'), null);
  eq(roleCounts(9, 2, 'SD'), { W: 2, S: 1, D: 1, V: 5 });
});

test('werewolf: deal gives one string per player with exact counts per game', () => {
  for (let seed = 1; seed < 40; seed++) {
    const roles = dealRoles(9, 4, 2, 'SDH', seeded(seed));
    eq(roles.length, 9);
    eq(roles.every((r) => /^[WVSDH]{4}$/.test(r)), true);
    eq(checkDeal(4, 2, 'SDH', roles), { bad: [], games: [] });
  }
  const crypto = dealRoles(5, 3, 1, 'SD');
  eq(checkDeal(3, 1, 'SD', crypto), { bad: [], games: [] });
});

test('werewolf: werewolf turns are spread fairly', () => {
  const roles = dealRoles(6, 6, 1, 'SD', seeded(5));
  eq(roles.map((r) => [...r].filter((c) => c === 'W').length), [1, 1, 1, 1, 1, 1]);
  const specials = roles.map((r) => [...r].filter((c) => c === 'S' || c === 'D').length);
  eq(specials.every((n) => n === 2), true);
});

test('werewolf: checkDeal finds missing guests and wrong counts', () => {
  eq(checkDeal(3, 1, 'SD', ['WVD', 'SWV', 'DSW', 'VDS']), { bad: [], games: [] });
  eq(checkDeal(3, 1, 'SD', ['WVD', 'SWV', 'DSW', 'VDS', '']).bad, [4]);
  eq(checkDeal(3, 1, 'SD', ['WVD', 'SW', 'DSW', 'VDX']).bad, [1, 3]);
  eq(checkDeal(3, 1, 'SD', ['WVD', 'SWV', 'DSW', 'WDS']).games, [0]);
  eq(checkDeal(3, 1, '', ['WVD', 'SWV', 'DSW', 'VDS']).games, [0, 1, 2]);
});

test('werewolf: win check', () => {
  const roles = gameRoles(['WV', 'VW', 'SV', 'DV', 'VV'], 0);
  eq(roles, ['W', 'V', 'S', 'D', 'V']);
  eq(checkWin(roles, []), '');
  eq(checkWin(roles, [0]), 'V');
  eq(checkWin(roles, [1, 2]), '');
  eq(checkWin(roles, [1, 2, 3]), 'W');
  eq(checkWin(['W', 'W', 'V', 'V', 'V', 'S'], [2, 3]), 'W');
  eq(checkWin(['W', 'W', 'V', 'V', 'V', 'S'], [0, 2]), '');
  eq(checkWin(['W', '', 'V', 'V'], [2]), 'W');
  eq(checkWin(['V', 'V', 'V'], []), '');
});

test('werewolf: narrator script only calls roles in play', () => {
  eq(narratorSteps(''), ['sleep', 'wolves', 'wolvesSleep', 'wake', 'news', 'talk', 'vote', 'reveal']);
  const all = narratorSteps('SDHM');
  eq(all.includes('seer') && all.includes('doctor') && all.includes('hunter') && all.includes('voteMayor'), true);
  eq(all.includes('vote'), false);
  eq(isNight('seer'), true);
  eq(isNight('talk'), false);
});

test('werewolf: module validate, validateGuests and summary', () => {
  eq(werewolf.validate(werewolf.blank()), []);
  eq(werewolf.validate(SAMPLES.werewolf), []);
  eq(werewolf.validate({ k: 11 }).length, 1);
  eq(werewolf.validate({ k: 2, n: 4 }).length, 1);
  eq(werewolf.validate({ k: 2, x: 'DS' }).length, 1);
  eq(werewolf.validateGuests(SAMPLES.werewolf, named(SECRETS.werewolf)), []);
  eq(SECRETS.werewolf.length, GUESTS.length);
  eq(werewolf.validateGuests({ k: 0 }, named(['', '', '', '', ''])).length, 1);
  eq(werewolf.validateGuests(SAMPLES.werewolf, named(['WVD', 'SWV', 'DSW'])).length >= 1, true);
  eq(werewolf.validateGuests(SAMPLES.werewolf, named([...SECRETS.werewolf, ''])).length, 1);
  eq(werewolf.validateGuests({ k: 3, x: 'S' }, named(SECRETS.werewolf)).length, 1);
  eq(werewolf.summary(SAMPLES.werewolf, null), '');
  eq(werewolf.summary(SAMPLES.werewolf, { o: 1 }), 'Game 2');
  eq(typeof werewolf.help, 'string');
  eq(werewolf.personal, true);
});

import { done as wolfDone } from '../../js/games/werewolf.js';

test('werewolf: done once a role was revealed', () => {
  eq(wolfDone({}, null), false);
  eq(wolfDone({}, { o: 1 }), false);
  eq(wolfDone({}, { o: 0, r: 1 }), true);
});

test('werewolf: readGuestState and readHostState tolerate any saved input and keep good ones', () => {
  const bad = [null, undefined, {}, [], 'x', 7, NaN, true, { o: 'a', s: 'b', r: {}, e: 5, n: -1 }, { o: 99, s: -4, e: [null, 3, [9, 'x'], [0, [1, null]], [0, []]] }, { o: { a: [] }, e: { x: 1 } }];
  for (const input of bad) {
    const g = readGuestState(input, 3);
    eq(g.o === undefined || (Number.isInteger(g.o) && g.o >= 0 && g.o < 3), true, 'guest o');
    eq(g.r === undefined || g.r === 1, true, 'guest r');
    const h = readHostState(input, 3, 10);
    eq(Number.isInteger(h.o) && h.o >= 0 && h.o < 3, true, 'host o');
    eq(Number.isInteger(h.s) && h.s >= 0 && h.s < 10, true, 'host s');
    eq(Array.isArray(h.e) && h.e.every(([g2, keys]) => Number.isInteger(g2) && g2 >= 0 && g2 < 3 && keys.length && keys.every((k) => typeof k === 'string')), true, 'host e');
    eq(h.n === undefined || (Number.isInteger(h.n) && h.n >= 0), true, 'host n');
  }
  eq(readGuestState({ o: 1, r: 1 }, 3), { o: 1, r: 1 });
  eq(readGuestState({ o: 2 }, 3), { o: 2 });
  eq(readGuestState({}, 3), {});
  eq(readHostState({ o: 2, e: [[0, ['AAA', 'BBB']], [2, ['CCC']]], s: 4, n: 3 }, 3, 10), { o: 2, e: [[0, ['AAA', 'BBB']], [2, ['CCC']]], s: 4, n: 3 });
  eq(readHostState(null, 0, 1), { o: 0, e: [], s: 0 });
});
