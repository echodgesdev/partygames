import { test, eq } from './harness.js';
import { MARK_EMOJI, inviteMessage, partyLabel, partyMessage, versionMark } from '../js/components/invite-logic.js';

const LINK = 'https://me.github.io/party/#/p/ABC2';
const INVITE = `${LINK}/MN4`;
const PARTY = { name: 'Christmas Party', date: '2026-12-19' };

test('invite: party label adds a short date when there is one', () => {
  eq(partyLabel(PARTY), 'Christmas Party (Sat, Dec 19)');
  eq(partyLabel({ name: ' Picnic ', date: '' }), 'Picnic');
  eq(partyLabel({ name: 'Picnic', date: 'junk' }), 'Picnic');
});

test('invite: party message asks for a key unless the party is open', () => {
  eq(partyMessage(PARTY, LINK), `You're invited to Christmas Party (Sat, Dec 19)! Ask the host for your own guest key, then tap to join: ${LINK}`);
  eq(partyMessage({ ...PARTY, open: true }, LINK), `You're invited to Christmas Party (Sat, Dec 19)! Tap to see the games: ${LINK}`);
});

test('invite: personal message uses the first name and their own link, with no key to type', () => {
  eq(inviteMessage(PARTY, { name: 'Monica Geller', key: 'mn4' }, INVITE),
    `Hi Monica! Here are the games for Christmas Party (Sat, Dec 19). Tap to join: ${INVITE}`);
  eq(inviteMessage({ name: 'Picnic', date: '' }, { name: 'Ann', key: 'AAA' }, INVITE),
    `Hi Ann! Here are the games for Picnic. Tap to join: ${INVITE}`);
});

test('invite: version mark is two different emoji, pinned per code, same code same mark', () => {
  eq(versionMark('ABC2'), { glyphs: '🚀🌙', names: 'Rocket, Moon' });
  eq(versionMark('ABC3'), { glyphs: '☀️🔑', names: 'Sun, Key' });
  eq(versionMark('ABC2'), versionMark('ABC2'));
  eq(MARK_EMOJI.length, 32);
  for (const code of ['A', 'B', 'ABC2', '0123456789', '$$$', '']) {
    const [x, y] = versionMark(code).names.split(', ');
    eq(x === y, false, `two different emoji for "${code}"`);
  }
});
