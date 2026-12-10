import { test, eq } from './harness.js';
import { inviteMessage, partyLabel, partyMessage } from '../js/components/invite-logic.js';

const LINK = 'https://me.github.io/party/#/p/ABC2';
const PARTY = { name: 'Christmas Party', date: '2026-12-19' };

test('invite: party label adds a short date when there is one', () => {
  eq(partyLabel(PARTY), 'Christmas Party (Sat 19 Dec)');
  eq(partyLabel({ name: ' Picnic ', date: '' }), 'Picnic');
  eq(partyLabel({ name: 'Picnic', date: 'junk' }), 'Picnic');
});

test('invite: party message asks for a key unless the party is open', () => {
  eq(partyMessage(PARTY, LINK), `You're invited to Christmas Party (Sat 19 Dec)! Tap to see tonight's games: ${LINK}. Ask the host for your key.`);
  eq(partyMessage({ ...PARTY, open: true }, LINK), `You're invited to Christmas Party (Sat 19 Dec)! Tap to see tonight's games: ${LINK}.`);
});

test('invite: personal message uses the first name and the key', () => {
  eq(inviteMessage(PARTY, { name: 'Monica Geller', key: 'mn4' }, LINK),
    `Hi Monica! Here are the games for Christmas Party (Sat 19 Dec). Your key is MN4 — enter it after you tap the link: ${LINK}`);
  eq(inviteMessage({ name: 'Picnic', date: '' }, { name: 'Ann', key: 'AAA' }, LINK),
    `Hi Ann! Here are the games for Picnic. Your key is AAA — enter it after you tap the link: ${LINK}`);
});
