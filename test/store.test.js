import { test, eq } from './harness.js';
import * as store from '../js/data/party-store.js';

function partyKeys(id) {
  const keys = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key.startsWith('party.') && (id === undefined || key.includes(id))) keys.push(key);
  }
  return keys;
}

function reset() {
  for (const key of partyKeys()) localStorage.removeItem(key);
}

const DEF = { w: ['crane'] };

test('store: party code, name and list', () => {
  reset();
  eq(store.getPartyCode('aaaaaa'), null);
  eq(store.listParties(), []);
  store.putParty('aaaaaa', 'abc-123', 'Birthday');
  eq(store.getPartyCode('aaaaaa'), 'ABC-123');
  const list = store.listParties();
  eq(list.length, 1);
  eq([list[0].id, list[0].name], ['aaaaaa', 'Birthday']);
  eq(typeof list[0].savedAt, 'number');
});

test('store: a party keeps its emoji; setPartyGlyph fills it in without moving it', () => {
  reset();
  store.putParty('aaaaaa', 'abc', 'Old');
  eq(store.listParties()[0].glyph, '', 'saved before glyphs were kept');
  const saved = store.listParties()[0].savedAt;
  store.setPartyGlyph('aaaaaa', '🦇');
  eq([store.listParties()[0].glyph, store.listParties()[0].savedAt], ['🦇', saved]);
  store.putParty('bbbbbb', 'def', 'New', '', '🌺');
  eq(store.listParties().find((p) => p.id === 'bbbbbb').glyph, '🌺');
  store.setPartyGlyph('cccccc', '🎈');
  eq(store.listParties().length, 2, 'no record made for an unknown party');
});

test('store: listParties is newest first', () => {
  reset();
  localStorage.setItem('party.p.old000', JSON.stringify({ code: 'X', name: 'Old', savedAt: 100 }));
  localStorage.setItem('party.p.new000', JSON.stringify({ code: 'X', name: 'New', savedAt: 300 }));
  localStorage.setItem('party.p.mid000', JSON.stringify({ code: 'X', name: 'Mid', savedAt: 200 }));
  eq(store.listParties().map((p) => p.id), ['new000', 'mid000', 'old000']);
});

test('store: last party id', () => {
  reset();
  eq(store.getLastPartyId(), null);
  store.setLastPartyId('aaaaaa');
  eq(store.getLastPartyId(), 'aaaaaa');
});

test('store: guest key and host pin are uppercase and clearable', () => {
  reset();
  store.setGuestKey('aaaaaa', ' k9x ');
  store.setHostPin('aaaaaa', '1234ab');
  eq(store.getGuestKey('aaaaaa'), 'K9X');
  eq(store.getHostPin('aaaaaa'), '1234AB');
  store.clearGuestKey('aaaaaa');
  eq(store.getGuestKey('aaaaaa'), null);
  eq(store.getHostPin('aaaaaa'), '1234AB');
  store.clearHostPin('aaaaaa');
  eq(store.getHostPin('aaaaaa'), null);
  eq(partyKeys(), []);
});

test('store: unlocked codes', () => {
  reset();
  eq(store.getUnlocked('aaaaaa'), {});
  store.setUnlocked('aaaaaa', 'g1', 'quiz');
  store.setUnlocked('aaaaaa', 'g2', 'abc');
  eq(store.getUnlocked('aaaaaa'), { g1: 'QUIZ', g2: 'ABC' });
});

test('store: progress is returned only for the same def', () => {
  reset();
  eq(store.getProgress('aaaaaa', 'g1', DEF), null);
  store.setProgress('aaaaaa', 'g1', DEF, { n: 3 });
  eq(store.getProgress('aaaaaa', 'g1', { w: ['crane'] }), { n: 3 });
  eq(store.getProgress('aaaaaa', 'g1', { w: ['crate'] }), null);
  eq(store.getProgress('aaaaaa', 'g2', DEF), null);
  store.clearProgress('aaaaaa', 'g1');
  eq(store.getProgress('aaaaaa', 'g1', DEF), null);
});

test('store: progress with a null def', () => {
  reset();
  store.setProgress('aaaaaa', 'g1', null, { done: true });
  eq(store.getProgress('aaaaaa', 'g1', null), { done: true });
  eq(store.getProgress('aaaaaa', 'g1', undefined), { done: true });
  eq(store.getProgress('aaaaaa', 'g1', DEF), null);
});

test('store: progress is stored apart from the party code', () => {
  reset();
  store.putParty('aaaaaa', 'C'.repeat(4000), 'Big');
  const before = localStorage.getItem('party.p.aaaaaa');
  store.setProgress('aaaaaa', 'g1', DEF, { n: 1 });
  eq(localStorage.getItem('party.p.aaaaaa'), before);
});

test('store: re-putParty keeps key, pin, unlocked and progress', () => {
  reset();
  store.putParty('aaaaaa', 'OLD', 'Party');
  store.setGuestKey('aaaaaa', 'abc');
  store.setHostPin('aaaaaa', '1234');
  store.setUnlocked('aaaaaa', 'g1', 'code');
  store.setProgress('aaaaaa', 'g1', DEF, { n: 2 });
  store.putParty('aaaaaa', 'NEW', 'Party 2');
  eq(store.getPartyCode('aaaaaa'), 'NEW');
  eq(store.listParties()[0].name, 'Party 2');
  eq(store.getGuestKey('aaaaaa'), 'ABC');
  eq(store.getHostPin('aaaaaa'), '1234');
  eq(store.getUnlocked('aaaaaa'), { g1: 'CODE' });
  eq(store.getProgress('aaaaaa', 'g1', DEF), { n: 2 });
});

test('store: removeParty clears one party only', () => {
  reset();
  for (const id of ['aaaaaa', 'bbbbbb']) {
    store.putParty(id, 'CODE', id);
    store.setGuestKey(id, 'abc');
    store.setHostPin(id, '1234');
    store.setUnlocked(id, 'g1', 'x');
    store.setProgress(id, 'g1', DEF, { n: 1 });
    store.setProgress(id, 'g2', DEF, { n: 2 });
    store.setStamps(id, ['g1']);
  }
  store.setLastPartyId('aaaaaa');
  store.setDraft({ name: 'Draft' });
  store.removeParty('aaaaaa');
  eq(partyKeys('aaaaaa'), []);
  eq(store.getLastPartyId(), null);
  eq(store.getPartyCode('bbbbbb'), 'CODE');
  eq(store.getGuestKey('bbbbbb'), 'ABC');
  eq(store.getProgress('bbbbbb', 'g2', DEF), { n: 2 });
  eq(store.getStamps('bbbbbb'), ['g1']);
  eq(store.getDraft(), { name: 'Draft' });
  store.setLastPartyId('bbbbbb');
  store.removeParty('aaaaaa');
  eq(store.getLastPartyId(), 'bbbbbb');
});

test('store: passport stamps per party', () => {
  reset();
  eq(store.getStamps('aaaaaa'), []);
  eq(store.hasStamps('aaaaaa'), false);
  store.setStamps('aaaaaa', []);
  eq(store.hasStamps('aaaaaa'), true);
  store.setStamps('aaaaaa', ['g1', 'g2', 'g1', '', 3]);
  eq(store.getStamps('aaaaaa'), ['g1', 'g2']);
  eq(store.getStamps('bbbbbb'), []);
  localStorage.setItem('party.s.bbbbbb', '{"x":1}');
  eq(store.getStamps('bbbbbb'), []);
  eq(store.hasStamps('bbbbbb'), false);
});

test('store: clearPartyProgress resets play for one party only', () => {
  reset();
  store.setGuestKey('aaaaaa', 'k3y');
  store.setUnlocked('aaaaaa', 'g1', 'OPEN');
  store.setProgress('aaaaaa', 'g1', DEF, { n: 1 });
  store.setProgress('aaaaaa', '@booth', DEF, { p: ['x'], r: 1 });
  store.setStamps('aaaaaa', ['g1']);
  store.setProgress('bbbbbb', 'g1', DEF, { n: 2 });
  store.setStamps('bbbbbb', ['g1']);
  store.clearPartyProgress('aaaaaa');
  eq(store.getProgress('aaaaaa', 'g1', DEF), null);
  eq(store.getProgress('aaaaaa', '@booth', DEF), null);
  eq(store.hasStamps('aaaaaa'), false);
  eq(store.getGuestKey('aaaaaa'), 'K3Y');
  eq(store.getUnlocked('aaaaaa'), { g1: 'OPEN' });
  eq(store.getProgress('bbbbbb', 'g1', DEF), { n: 2 });
  eq(store.getStamps('bbbbbb'), ['g1']);
});

test('store: draft set, get, clear', () => {
  reset();
  eq(store.getDraft(), null);
  store.setDraft({ name: 'Mine', games: [1] });
  eq(store.getDraft(), { name: 'Mine', games: [1] });
  store.clearDraft();
  eq(store.getDraft(), null);
});

test('store: corrupt or wrong-shaped values do not throw', () => {
  reset();
  for (const name of ['p.aaaaaa', 'a.aaaaaa', 'g.aaaaaa.g1', 'last', 'draft']) {
    localStorage.setItem('party.' + name, '{not json');
  }
  eq(store.getPartyCode('aaaaaa'), null);
  eq(store.listParties(), []);
  eq(store.getLastPartyId(), null);
  eq(store.getGuestKey('aaaaaa'), null);
  eq(store.getHostPin('aaaaaa'), null);
  eq(store.getUnlocked('aaaaaa'), {});
  eq(store.getProgress('aaaaaa', 'g1', DEF), null);
  eq(store.getDraft(), null);
  localStorage.setItem('party.a.aaaaaa', '"text"');
  localStorage.setItem('party.draft', '[1]');
  localStorage.setItem('party.p.bbbbbb', '42');
  eq(store.getUnlocked('aaaaaa'), {});
  eq(store.getDraft(), null);
  eq(store.listParties(), []);
  store.setGuestKey('aaaaaa', 'abc');
  eq(store.getGuestKey('aaaaaa'), 'ABC');
  store.removeParty('aaaaaa');
});

test('store: missing storage does not throw', () => {
  const saved = globalThis.localStorage;
  Object.defineProperty(globalThis, 'localStorage', { value: undefined, configurable: true, writable: true });
  try {
    store.putParty('aaaaaa', 'C', 'N');
    store.setProgress('aaaaaa', 'g1', DEF, {});
    store.setDraft({});
    eq(store.getPartyCode('aaaaaa'), null);
    eq(store.listParties(), []);
    eq(store.getUnlocked('aaaaaa'), {});
    store.removeParty('aaaaaa');
  } finally {
    globalThis.localStorage = saved;
  }
});
