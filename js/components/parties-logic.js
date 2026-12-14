// DOM-free rules for the parties lists: upcoming/past split and the wait-for-the-day rule.
import { isPartyDate } from '../data/codec.js';

// upcoming: dated today or later, soonest first, then undated (input order kept).
// past: dated before today, most recent first.
export function splitParties(list, today) {
  const dated = list.filter((party) => isPartyDate(party.date));
  const undated = list.filter((party) => !isPartyDate(party.date));
  const coming = dated.filter((party) => party.date >= today).sort((x, y) => x.date.localeCompare(y.date));
  const past = dated.filter((party) => party.date < today).sort((x, y) => y.date.localeCompare(x.date));
  return { upcoming: [...coming, ...undated], past };
}

// A party set to wait for its day keeps its games shut for guests until then (the host always plays).
export function waitingForDay(party, today) {
  return Boolean(party?.wait && isPartyDate(party.date) && isPartyDate(today) && today < party.date);
}
