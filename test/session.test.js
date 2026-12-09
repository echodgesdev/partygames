import { test, eq } from './harness.js';
import { encodeParty, newPartyId } from '../js/data/codec.js';
import { getGuestKey, getHostPin, isPlusOne, putParty } from '../js/data/party-store.js';
import { plusOnePlays } from '../js/games/index.js';
import {
  dropSession,
  enterAsGuest,
  enterAsHost,
  enterAsPlusOne,
  findGame,
  gameCtx,
  isPlayable,
  leave,
  loadSession,
  role,
  unlock,
} from '../js/data/session.js';

const PIN = 'HOST1';

function party() {
  return {
    id: newPartyId(),
    name: 'Test Party',
    theme: 2,
    games: [
      { id: 'a', type: 'hunt', name: 'Hunt', lock: null, def: { i: ['Sock', 'Hat'] } },
      { id: 'b', type: 'trivia', name: 'Quiz', lock: 'QZ1', def: { q: [['Q?', ['A', 'B'], 1, 10]] } },
      { id: 'c', type: 'agent', name: 'Spy', lock: null, def: {} },
    ],
    guests: [
      { name: 'Ann', key: 'AAA', secrets: { c: 'Wink twice' } },
      { name: 'Bob', key: 'BBB', secrets: {} },
    ],
  };
}

async function stored() {
  const p = party();
  putParty(p.id, await encodeParty(p, PIN), p.name);
  return p;
}

test('session: unknown party is null', async () => {
  eq(await loadSession('ffffff'), null);
});

test('session: visitor sees public view', async () => {
  const p = await stored();
  const s = await loadSession(p.id);
  eq(s.role, null);
  eq(s.party.guests, []);
  eq(isPlayable(findGame(s, 'a')), true);
  eq(isPlayable(findGame(s, 'b')), false);
});

test('session: guest enters, unlocks, and is restored', async () => {
  const p = await stored();
  const s = await loadSession(p.id);
  eq(await enterAsGuest(s, 'zzz'), false);
  eq(await enterAsGuest(s, 'aaa'), true);
  eq(s.role, role.guest);
  eq(s.guest.name, 'Ann');
  eq(getGuestKey(p.id), 'AAA');
  eq(await unlock(s, 'b', 'nope'), false);
  eq(await unlock(s, 'b', 'qz1'), true);
  eq(findGame(s, 'b').def, p.games[1].def);

  dropSession(p.id);
  const again = await loadSession(p.id);
  eq(again.role, role.guest);
  eq(again.guest.secrets, { c: 'Wink twice' });
  eq(isPlayable(findGame(again, 'b')), true);
  eq(gameCtx(again, findGame(again, 'c')).guests, null);
});

test('session: host sees everything, progress round trips', async () => {
  const p = await stored();
  const s = await loadSession(p.id);
  eq(await enterAsHost(s, '0000'), false);
  eq(s.pin, null);
  eq(await enterAsHost(s, 'host1'), true);
  eq(s.isHost, true);
  eq(s.pin, 'HOST1');
  eq(s.party.guests.length, 2);
  eq(findGame(s, 'b').lock, 'QZ1');
  const ctx = gameCtx(s, findGame(s, 'a'));
  eq(ctx.state, null);
  ctx.save({ c: [1] });
  eq(gameCtx(s, findGame(s, 'a')).state, { c: [1] });

  leave(s);
  eq(s.role, null);
  eq(s.pin, null);
  eq(getHostPin(p.id), null);
  eq(s.party.guests, []);
});

test('session: a stale key is dropped after the party changes', async () => {
  const p = await stored();
  const s = await loadSession(p.id);
  await enterAsGuest(s, 'BBB');
  const edited = { ...p, guests: [p.guests[0]] };
  putParty(p.id, await encodeParty(edited, PIN), p.name);
  const next = await loadSession(p.id);
  eq(next.role, null);
  eq(getGuestKey(p.id), null);
});

test('session: a plus-one plays only open, non-personal games and survives a reload', async () => {
  const p = await stored();
  const s = await loadSession(p.id);
  enterAsPlusOne(s);
  eq(s.role, role.plus);
  eq(s.guest.key, '');
  eq(s.isHost, false);
  eq(isPlusOne(p.id), true);
  eq(s.party.games.filter(plusOnePlays).map((g) => g.id), ['a']);
  eq(gameCtx(s, findGame(s, 'a')).guest.name, 'Plus-one');
  dropSession(p.id);
  const again = await loadSession(p.id);
  eq(again.role, role.plus);
  eq(await enterAsGuest(again, 'AAA'), true);
  eq(isPlusOne(p.id), false);
  enterAsPlusOne(again);
  leave(again);
  eq(isPlusOne(p.id), false);
  eq(again.role, null);
});
