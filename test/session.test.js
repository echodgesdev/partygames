import { test, eq } from './harness.js';
import { encodeParty, newPartyId } from '../js/data/codec.js';
import { getGuestKey, getHostPin, getLastPartyId, setLastPartyId, getPlayerName, getProgress, getStamps, isPlusOne, putParty, setProgress, setStamps } from '../js/data/party-store.js';
import { boothGame, plusOnePlays } from '../js/games/index.js';
import {
  BOOTH_ID,
  dropSession,
  enterAsGuest,
  enterAsHost,
  enterAsPlusOne,
  enterOpen,
  findGame,
  isOpenKey,
  gameCtx,
  gameState,
  isPlayable,
  leave,
  loadSession,
  readSession,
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

test('session: an open party guest gets a per-phone key, no secrets, and is restored', async () => {
  const p = { ...party(), open: true, guests: [], games: party().games.filter((g) => g.type !== 'agent') };
  putParty(p.id, await encodeParty(p, PIN), p.name);
  const s = await loadSession(p.id);
  eq(s.role, null);
  eq(await enterOpen(s, ' Monica '), true);
  eq(s.role, role.guest);
  eq(s.guest.name, 'Monica');
  eq(s.guest.secrets, {});
  eq(isOpenKey(s.guest.key), true, `open key ${s.guest.key}`);
  eq(getGuestKey(p.id), s.guest.key);
  eq(getPlayerName(p.id), 'Monica');
  eq(await unlock(s, 'b', 'qz1'), true, 'open guests unlock locked games');
  const key = s.guest.key;

  dropSession(p.id);
  const again = await loadSession(p.id);
  eq([again.role, again.guest.key, again.guest.name], [role.guest, key, 'Monica']);
  eq(await enterOpen(again, ''), true);
  eq([again.guest.key, again.guest.name], [key, 'Guest'], 'same key on this phone; no name falls back');
});

test('session: enterOpen refuses a guest-list party; an open key is dropped when the party gets a guest list', async () => {
  const p = await stored();
  const s = await loadSession(p.id);
  eq(await enterOpen(s, 'Ann'), false);
  eq(s.role, null);
  eq(isOpenKey('AAA'), false);
  eq(isOpenKey('2ABC'), true);

  const open = { ...party(), id: newPartyId(), open: true, guests: [] };
  putParty(open.id, await encodeParty(open, PIN), open.name);
  await enterOpen(await loadSession(open.id));
  putParty(open.id, await encodeParty({ ...open, open: false, guests: party().guests }, PIN), open.name);
  const next = await loadSession(open.id);
  eq(next.role, null);
  eq(getGuestKey(open.id), null);
});

test('session: the built-in Photo Booth keeps photos when the caption changes', async () => {
  const p = { ...party(), caption: 'Hi' };
  putParty(p.id, await encodeParty(p, PIN), p.name);
  const s = await loadSession(p.id);
  await enterAsGuest(s, 'AAA');
  const booth = boothGame(s.party);
  eq(booth.def, { c: 'Hi' });
  gameCtx(s, booth).save({ p: [], r: 1 });
  putParty(p.id, await encodeParty({ ...p, caption: 'Hello' }, PIN), p.name);
  const next = await loadSession(p.id);
  const again = boothGame(next.party);
  eq([again.def, gameState(next, again)], [{ c: 'Hello' }, { p: [], r: 1 }]);
});

test('session: an old photobooth game hands its photos and seen stamp to the built-in booth', async () => {
  const old = { id: 'pb', type: 'photobooth', name: 'Photo Booth', lock: null, def: { c: 'Merry Christmas!' } };
  const p = { ...party(), games: [...party().games, old] };
  putParty(p.id, await encodeParty(p, PIN), p.name);
  const saved = { p: ['data:image/jpeg;base64,AAAA'], d: 1 };
  setProgress(p.id, 'pb', old.def, saved);
  setStamps(p.id, ['pb']);
  const s = await loadSession(p.id);
  await enterAsGuest(s, 'BBB');
  const booth = boothGame(s.party);
  eq(booth.def, { c: 'Merry Christmas!' }, 'the old caption');
  eq(gameState(s, booth), saved, 'the photos moved');
  eq(getStamps(p.id), ['pb', BOOTH_ID], 'the stamp is not shown again');
  gameCtx(s, booth).save({ p: [] });
  dropSession(p.id);
  await loadSession(p.id);
  eq(gameState(s, booth), { p: [] }, 'copied once: later booth saves are not overwritten');
  eq(getProgress(p.id, 'pb', old.def), saved, 'the old record stays');
});

test('session: readSession gives the same session without changing the last party', async () => {
  const p = await stored();
  setLastPartyId('abcdef');
  const read = await readSession(p.id);
  eq(read.party.name, 'Test Party');
  eq(read.role, null);
  eq(getLastPartyId(), 'abcdef', 'reading is not visiting');
  const loaded = await loadSession(p.id);
  eq(loaded === read, true, 'one cached session');
  eq(getLastPartyId(), p.id, 'loadSession still sets the last party, even from the cache');
  setLastPartyId('abcdef');
  await loadSession(p.id);
  eq(getLastPartyId(), 'abcdef', 'only on the first load, as before');
  eq(await readSession('ffffff'), null);
});

test('session: a full phone calls onFull once and save still says false', async () => {
  const p = await stored();
  const s = await loadSession(p.id);
  await enterAsGuest(s, 'AAA');
  let calls = 0;
  const ctx = gameCtx(s, findGame(s, 'a'), { onFull: () => calls++ });
  eq(ctx.save({ c: [0] }), true, 'saves while there is room');
  const target = Object.hasOwn(localStorage, 'setItem') ? localStorage : Object.getPrototypeOf(localStorage);
  const setItem = target.setItem;
  target.setItem = () => {
    throw new Error('QuotaExceededError');
  };
  let results;
  try {
    results = [ctx.save({ c: [0, 1] }), ctx.save({ c: [0, 1, 2] })];
  } finally {
    target.setItem = setItem;
  }
  eq(results, [false, false]);
  eq(calls, 1, 'one warning per screen');
  eq(gameCtx(s, findGame(s, 'a')).save({ c: [1] }), true, 'onFull is optional');
});
