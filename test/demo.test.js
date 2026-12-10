import { test, eq } from './harness.js';
import { DEMO_ID, DEMO_KEY, DEMO_LOCK, DEMO_PIN, demoParty, sameDemo, storeDemo } from '../js/components/demo-logic.js';
import { todayKey } from '../js/components/parties-logic.js';
import { openParty } from '../js/data/codec.js';
import { getGuestKey, getHostPin, getLastPartyId, getPartyCode, listParties, putParty, removeParty, setLastPartyId, setProgress, getProgress } from '../js/data/party-store.js';
import { dropSession, enterAsGuest, enterAsHost, loadSession, role } from '../js/data/session.js';
import { gameType } from '../js/games/index.js';
import wordle from '../js/games/wordle.js';
import trivia from '../js/games/trivia.js';
import wyr from '../js/games/wyr.js';
import bingo from '../js/games/bingo.js';

const MODULES = { wordle, trivia, wyr, bingo };

function clean() {
  removeParty(DEMO_ID);
  dropSession(DEMO_ID);
}

test('demo: id, theme, date and guests', () => {
  const party = demoParty('2026-12-10');
  eq(/^[0-9a-f]{6}$/.test(DEMO_ID), true, 'a valid party id');
  eq(party.id, DEMO_ID);
  eq(party.name, 'Demo Party');
  eq(party.date, '2026-12-10');
  eq(demoParty().date, todayKey(), 'today by default');
  eq(party.caption.length <= 40, true, 'caption fits the keepsake');
  eq(party.guests.length, 4);
  eq(party.guests[0].name, 'You');
  eq(party.guests[0].key, DEMO_KEY);
  eq(new Set(party.guests.map((g) => g.key)).size, 4, 'unique keys');
  eq(party.guests.every((g) => /^[A-Z0-9]{3}$/.test(g.key)), true, '3-character keys');
  eq(/^[A-Z0-9]{4,6}$/.test(DEMO_PIN), true, '4-6 character PIN');
});

test('demo: every game validates against its module', () => {
  const party = demoParty();
  eq(party.games.map((g) => g.type), ['wordle', 'trivia', 'wyr', 'bingo']);
  eq(new Set(party.games.map((g) => g.id)).size, party.games.length, 'unique game ids');
  for (const game of party.games) {
    eq(/^[a-z0-9]+$/.test(game.id), true, `${game.id} is a valid game id`);
    eq(MODULES[game.type].validate(game.def), [], `${game.type} is valid`);
    eq(gameType(game.type).type, game.type, `${game.type} is registered`);
    if (MODULES[game.type].requiresLock) eq(game.lock, DEMO_LOCK, `${game.type} is locked`);
    else eq(game.lock, null, `${game.type} is open`);
  }
  const byType = Object.fromEntries(party.games.map((g) => [g.type, g.def]));
  eq(byType.wordle.w.length, 1);
  eq(byType.trivia.q.length, 3);
  eq(byType.wyr.q.length, 4);
  eq([byType.bingo.n, byType.bingo.i.length], [3, 9]);
});

test('demo: encodes and opens with the codec', async () => {
  clean();
  const code = await storeDemo('2026-12-10');
  eq(getPartyCode(DEMO_ID), code);
  const opened = await openParty(code);
  eq(opened.party.id, DEMO_ID);
  eq(opened.party.name, 'Demo Party');
  eq(opened.party.date, '2026-12-10');
  eq(opened.party.theme, demoParty().theme);
  const quiz = opened.party.games.find((g) => g.type === 'trivia');
  eq([quiz.lock, quiz.def], [true, null], 'trivia is locked for guests');
  eq((await opened.asGuest(DEMO_KEY.toLowerCase()))?.name, 'You');
  eq(await opened.asGuest('ZZZ'), null);
  eq(await opened.unlockGame(quiz.id, 'demo'), demoParty().games[1].def);
  const host = await opened.asHost(DEMO_PIN);
  eq(sameDemo(host, demoParty('2026-12-10')), true, 'the host view round-trips');
  eq(sameDemo(host, demoParty('2026-12-11')), false, 'another day differs');
  clean();
});

test('demo: stored again only when it changes, progress kept', async () => {
  clean();
  const first = await storeDemo('2026-12-10');
  eq(await storeDemo('2026-12-10'), first, 'same day: same code');
  const def = demoParty().games[0].def;
  setProgress(DEMO_ID, 'g1', def, { r: 0, g: [['CRANE']] });
  const next = await storeDemo('2026-12-11');
  eq(next === first, false, 'a new day: a new code');
  eq((await openParty(next)).party.date, '2026-12-11');
  eq(getProgress(DEMO_ID, 'g1', def), { r: 0, g: [['CRANE']] }, 'progress survives');
  putParty(DEMO_ID, 'NOT-A-CODE', 'Demo Party');
  eq((await openParty(await storeDemo('2026-12-11'))).party.id, DEMO_ID, 'a damaged code is replaced');
  clean();
});

test('demo: guest key and PIN switch roles cleanly', async () => {
  clean();
  await storeDemo();
  const session = await loadSession(DEMO_ID);
  eq(session.role, null);
  eq(await enterAsGuest(session, DEMO_KEY), true);
  eq([session.role, session.guest.name, getGuestKey(DEMO_ID), getHostPin(DEMO_ID)], [role.guest, 'You', DEMO_KEY, null]);
  eq(await enterAsHost(session, DEMO_PIN), true);
  eq([session.role, session.isHost, getGuestKey(DEMO_ID), getHostPin(DEMO_ID)], [role.host, true, null, DEMO_PIN]);
  eq(session.party.guests.length, 4, 'the host sees the guest list');
  eq(session.party.games[1].lock, DEMO_LOCK, 'and the access code');
  eq(await enterAsGuest(session, DEMO_KEY), true);
  eq([session.role, session.isHost, getHostPin(DEMO_ID)], [role.guest, false, null]);
  dropSession(DEMO_ID);
  eq((await loadSession(DEMO_ID)).role, role.guest, 'a reload restores the guest');
  clean();
});

test('demo: leaves no trace in lists or the last party', async () => {
  clean();
  putParty('abc123', 'CODE', 'Real Party');
  setLastPartyId('abc123');
  await storeDemo();
  eq(listParties().map((p) => p.id), ['abc123'], 'not listed');
  await loadSession(DEMO_ID);
  eq(getLastPartyId(), 'abc123', 'opening the demo keeps the last party');
  setLastPartyId(DEMO_ID);
  eq(getLastPartyId(), 'abc123');
  removeParty('abc123');
  clean();
});
