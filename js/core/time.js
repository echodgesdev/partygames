const SECOND_MS = 1000;
const MINUTE_S = 60;
const HOUR_S = 3600;

function pad(n) {
  return String(n).padStart(2, '0');
}

export function dateStamp(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function clockTime(ms) {
  const total = Math.max(0, Math.floor(ms / SECOND_MS));
  const hours = Math.floor(total / HOUR_S);
  const minutes = Math.floor((total % HOUR_S) / MINUTE_S);
  const seconds = pad(total % MINUTE_S);
  return hours ? `${hours}:${pad(minutes)}:${seconds}` : `${minutes}:${seconds}`;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_TEXT = /^\d{4}-\d{2}-\d{2}$/;

// 'YYYY-MM-DD' for the local calendar day of `now` (not UTC).
export function todayKey(now = new Date()) {
  return dateStamp(now);
}

// 'Sat, Dec 19' for '2026-12-19' (American style, no year); '' for no date or a bad one.
export function formatPartyDay(date) {
  if (typeof date !== 'string' || !DAY_TEXT.test(date)) return '';
  const [y, m, d] = date.split('-').map(Number);
  const day = new Date(y, m - 1, d);
  if (day.getMonth() !== m - 1 || day.getDate() !== d) return '';
  return `${DAYS[day.getDay()]}, ${MONTHS[m - 1]} ${d}`;
}

// 'Sat, Dec 19, 2026' for '2026-12-19'; '' for no date or a bad one.
export function formatPartyDate(date) {
  const short = formatPartyDay(date);
  return short ? `${short}, ${date.split('-')[0] * 1}` : '';
}
