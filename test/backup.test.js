import { test, eq } from './harness.js';
import { backupText, looksLikeBackup, readBackup, restoreBackup } from '../js/data/backup.js';
import { encodeParty, partyUrl } from '../js/data/codec.js';
import { getHostPin, getPartyCode, removeParty } from '../js/data/party-store.js';

const BASE = 'https://example.test/app/';

function party(id, name) {
  return { id, name, theme: 2, games: [{ id: 'h1', type: 'hunt', name: 'Hunt', lock: null, def: { i: ['A spoon'] } }], guests: [{ name: 'Ann', key: 'A2B', secrets: {} }] };
}

test('backup: text lists each party with its PIN, and reads back', async () => {
  const a = await encodeParty(party('aaa111', 'First'), 'HOST1');
  const b = await encodeParty(party('bbb222', 'Second'), 'PIN9');
  const text = backupText([
    { name: 'First', url: partyUrl(a, BASE), pin: 'HOST1' },
    { name: 'Second', url: partyUrl(b, BASE), pin: '' },
  ], '9 Dec 2026');
  eq(text.includes('2 parties'), true);
  eq(readBackup(text), [{ code: a, pin: 'HOST1' }, { code: b, pin: '' }]);
  eq(looksLikeBackup(text), true);
});

test('backup: a single plain link is not a backup; junk finds nothing', async () => {
  const a = await encodeParty(party('aaa111', 'First'), 'HOST1');
  eq(looksLikeBackup(partyUrl(a, BASE)), false);
  eq(readBackup('hello\nthere'), []);
  eq(readBackup(`${partyUrl(a, BASE)}\n${partyUrl(a, BASE)}`).length, 1, 'duplicates dropped');
});

test('backup: restore saves every party and the PIN only where it opens host mode', async () => {
  const a = await encodeParty(party('aaa111', 'First'), 'HOST1');
  const b = await encodeParty(party('bbb222', 'Second'), 'PIN9');
  const text = `Host PIN: HOST1\n${partyUrl(a, BASE)}\n\nHost PIN: WRONG\n${partyUrl(b, BASE)}\n\n${BASE}#/p/BROKEN2`;
  try {
    eq(await restoreBackup(text), ['First', 'Second']);
    eq(getPartyCode('aaa111'), a);
    eq(getHostPin('aaa111'), 'HOST1');
    eq(getPartyCode('bbb222'), b);
    eq(getHostPin('bbb222'), null);
  } finally {
    removeParty('aaa111');
    removeParty('bbb222');
  }
});
