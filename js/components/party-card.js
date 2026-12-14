import { card } from '../ui/parts.js';
import { formatPartyDate } from '../core/time.js';
import { routes } from '../routes.js';

const DEFAULT_GLYPH = '🎉'; // until a party saved before glyphs were kept is filled in

// The card for one saved party in a list (Home's Coming Up, My Parties): its emoji, name and date.
export function partyCard(party, noDateText) {
  return card({
    glyph: party.glyph || DEFAULT_GLYPH,
    title: party.name || party.id,
    sub: formatPartyDate(party.date) || noDateText,
    href: routes.party(party.id),
  });
}
