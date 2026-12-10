import { test, eq } from './harness.js';
import { inviteMessage, partyLabel, partyMessage } from '../js/components/invite-logic.js';

const LINK = 'https://me.github.io/party/#/p/ABC2';
const INVITE = `${LINK}/MN4`;
const PARTY = { name: 'Christmas Party', date: '2026-12-19' };

test('invite: party label adds a short date when there is one', () => {
  eq(partyLabel(PARTY), 'Christmas Party (Sat 19 Dec)');
  eq(partyLabel({ name: ' Picnic ', date: '' }), 'Picnic');
  eq(partyLabel({ name: 'Picnic', date: 'junk' }), 'Picnic');
});

test('invite: party message asks for a key unless the party is open', () => {
  eq(partyMessage(PARTY, LINK), `You're invited to Christmas Party (Sat 19 Dec)! Tap to see tonight's games: ${LINK}. You need your own guest key to join: get it from the host.`);
  eq(partyMessage({ ...PARTY, open: true }, LINK), `You're invited to Christmas Party (Sat 19 Dec)! Tap to see tonight's games: ${LINK}.`);
});

test('invite: personal message uses the first name and their own link, with no key to type', () => {
  eq(inviteMessage(PARTY, { name: 'Monica Geller', key: 'mn4' }, INVITE),
    `Hi Monica! Here are the games for Christmas Party (Sat 19 Dec). Tap to join: ${INVITE}`);
  eq(inviteMessage({ name: 'Picnic', date: '' }, { name: 'Ann', key: 'AAA' }, INVITE),
    `Hi Ann! Here are the games for Picnic. Tap to join: ${INVITE}`);
});
