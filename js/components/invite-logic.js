// DOM-free text for sharing a party: the party QR's "Copy link" message and a guest's personal invite.
import { formatPartyDate } from './parties-logic.js';

const STR = {
  invited: (party, link) => `You're invited to ${party}! Tap to see tonight's games: ${link}.`,
  askKey: 'Ask the host for your key.',
  personal: (name, party, key, link) => `Hi ${name}! Here are the games for ${party}. Your key is ${key} — enter it after you tap the link: ${link}`,
};

// 'Christmas Party (Sat 19 Dec)', or just the name without a date.
export function partyLabel(party) {
  const day = formatPartyDate(party?.date ?? '').replace(/ \d{4}$/, '');
  const name = String(party?.name ?? '').trim();
  return day ? `${name} (${day})` : name;
}

// The message "Copy link" copies for the party QR. Open parties have no keys, so no key sentence.
export function partyMessage(party, link) {
  const text = STR.invited(partyLabel(party), link);
  return party?.open ? text : `${text} ${STR.askKey}`;
}

// A guest's personal invite message. `link` is the generic party link (the key is typed after tapping it).
export function inviteMessage(party, guest, link) {
  const first = String(guest?.name ?? '').trim().split(/\s+/)[0] ?? '';
  return STR.personal(first, partyLabel(party), String(guest?.key ?? '').toUpperCase(), link);
}
