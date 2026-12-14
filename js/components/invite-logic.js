// DOM-free text for sharing a party: the party QR's "Copy link" message and a guest's personal invite.
import { formatPartyDay } from '../core/time.js';
import { hashSeed } from '../core/math.js';

const STR = {
  invited: (party, link) => `You're invited to ${party}! Tap to see the games: ${link}`,
  invitedKey: (party, link) => `You're invited to ${party}! Ask the host for your own guest key, then tap to join: ${link}`,
  personal: (name, party, link) => `Hi ${name}! Here are the games for ${party}. Tap to join: ${link}`,
};

// 'Christmas Party (Sat, Dec 19)', or just the name without a date.
export function partyLabel(party) {
  const day = formatPartyDay(party?.date ?? '');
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

// Party version mark: two easy-to-name emoji drawn from the party code, so a host can check that guests hold the same code.
// The list and its order are permanent (changing it would change every party's mark).
export const MARK_EMOJI = [
  ['🎄', 'Tree'], ['⭐', 'Star'], ['🍎', 'Apple'], ['🐶', 'Dog'], ['🐱', 'Cat'], ['🚗', 'Car'], ['🏠', 'House'], ['🌙', 'Moon'],
  ['☀️', 'Sun'], ['🌈', 'Rainbow'], ['🎈', 'Balloon'], ['🎁', 'Gift'], ['🔔', 'Bell'], ['🍕', 'Pizza'], ['🍌', 'Banana'], ['🐟', 'Fish'],
  ['🐸', 'Frog'], ['🦋', 'Butterfly'], ['🌻', 'Flower'], ['🍦', 'Ice Cream'], ['⚽', 'Ball'], ['🎸', 'Guitar'], ['🚲', 'Bike'], ['🔑', 'Key'],
  ['👑', 'Crown'], ['🎂', 'Cake'], ['🐘', 'Elephant'], ['🚀', 'Rocket'], ['🍓', 'Strawberry'], ['🎩', 'Hat'], ['⛄', 'Snowman'], ['🐢', 'Turtle'],
];

// { glyphs: '🎄⭐', names: 'Tree, Star' } for a party code. Always two different emoji; the same code always gives the same pair.
export function versionMark(code) {
  const h = hashSeed(String(code ?? ''));
  const first = h % MARK_EMOJI.length;
  const second = (first + 1 + (Math.floor(h / MARK_EMOJI.length) % (MARK_EMOJI.length - 1))) % MARK_EMOJI.length;
  const [a, b] = [MARK_EMOJI[first], MARK_EMOJI[second]];
  return { glyphs: a[0] + b[0], names: `${a[1]}, ${b[1]}` };
}
