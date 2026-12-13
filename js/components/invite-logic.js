// DOM-free text for sharing a party: the party QR's "Copy link" message and a guest's personal invite.
import { formatPartyDate } from './parties-logic.js';

const STR = {
  invited: (party, link) => `You're invited to ${party}! Tap to see the games: ${link}`,
  invitedKey: (party, link) => `You're invited to ${party}! Ask the host for your own guest key, then tap to join: ${link}`,
  personal: (name, party, link) => `Hi ${name}! Here are the games for ${party}. Tap to join: ${link}`,
};

// 'Christmas Party (Sat 19 Dec)', or just the name without a date.
export function partyLabel(party) {
  const day = formatPartyDate(party?.date ?? '').replace(/ \d{4}$/, '');
  const name = String(party?.name ?? '').trim();
  return day ? `${name} (${day})` : name;
}

// The message "Copy link" copies for the party QR. Open parties have no keys, so no key sentence.
export function partyMessage(party, link) {
  return (party?.open ? STR.invited : STR.invitedKey)(partyLabel(party), link);
}

// A guest's personal invite message. `link` is their invite link (inviteUrl): it opens the party as them, so no key to type.
export function inviteMessage(party, guest, link) {
  const first = String(guest?.name ?? '').trim().split(/\s+/)[0] ?? '';
  return STR.personal(first, partyLabel(party), link);
}
