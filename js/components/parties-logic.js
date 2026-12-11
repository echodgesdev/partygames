// DOM-free rules for the parties lists: today's date key, upcoming/past split and the date label.
import { isPartyDate } from '../data/codec.js';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function pad(n) {
  return String(n).padStart(2, '0');
}

// 'YYYY-MM-DD' for the local calendar day of `now` (not UTC).
export function todayKey(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// upcoming: dated today or later, soonest first, then undated (input order kept).
// past: dated before today, most recent first.
export function splitParties(list, today) {
  const dated = list.filter((party) => isPartyDate(party.date));
  const undated = list.filter((party) => !isPartyDate(party.date));
  const coming = dated.filter((party) => party.date >= today).sort((x, y) => x.date.localeCompare(y.date));
  const past = dated.filter((party) => party.date < today).sort((x, y) => y.date.localeCompare(x.date));
  return { upcoming: [...coming, ...undated], past };
}

// 'Sat 19 Dec 2026' for '2026-12-19'; '' for no date or a bad one.
export function formatPartyDate(date) {
  if (!isPartyDate(date)) return '';
  const [y, m, d] = date.split('-').map(Number);
  const day = new Date(y, m - 1, d);
  if (day.getMonth() !== m - 1 || day.getDate() !== d) return '';
  return `${DAYS[day.getDay()]} ${d} ${MONTHS[m - 1]} ${y}`;
}

// A party set to wait for its day keeps its games shut for guests until then (the host always plays).
export function waitingForDay(party, today) {
  return Boolean(party?.wait && isPartyDate(party.date) && isPartyDate(today) && today < party.date);
}
