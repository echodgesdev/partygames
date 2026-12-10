// DOM-free rules for the lobby greeting and the party passport (one stamp per finished game, shown as a header ring).
import { isPartyDate } from '../data/codec.js';

const DAY_MS = 86400000;

const STR = {
  host: 'host',
  plusOne: 'plus-one',
  friend: 'friend',
  today: (who) => `It's party day, ${who}!`,
  tomorrow: (who) => `Party's tomorrow, ${who}!`,
  ahead: (n, who) => `${n} days to go, ${who}`,
  thanks: (who) => `Thanks for coming, ${who}`,
  thanksHost: 'Thanks for hosting!',
  welcome: (who) => `Welcome, ${who}!`,
  welcomeBack: (who) => `Welcome back, ${who}`,
  count: (count, total) => `${count} of ${total}`,
  passportLabel: (count, total) => `Party passport, ${count} of ${total} stamped`,
};

function dayNumber(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / DAY_MS;
}

// Whole calendar days from today to the party ('YYYY-MM-DD' both): 0 today, > 0 ahead, < 0 past; null without a date.
export function daysToGo(date, today) {
  if (!isPartyDate(date) || !isPartyDate(today)) return null;
  return Math.round(dayNumber(date) - dayNumber(today));
}

// who: 'host' | 'guest' | 'plus'. name: the guest's name (ignored for host and plus-one).
// firstVisit: this phone has never shown the lobby for the party (only changes the undated line).
export function greeting({ who, name = '', date = '', today, firstVisit = false }) {
  const host = who === 'host';
  const call = host ? STR.host : who === 'plus' ? STR.plusOne : String(name).trim() || STR.friend;
  const days = daysToGo(date, today);
  if (days === null) return firstVisit ? STR.welcome(call) : STR.welcomeBack(call);
  if (days === 0) return STR.today(call);
  if (days === 1) return STR.tomorrow(call);
  if (days > 1) return STR.ahead(days, call);
  return host ? STR.thanksHost : STR.thanks(call);
}

// A game is stamped when its module's done(def, state) returns true or, for a module without done, when it has
// saved state. A game with no def (locked and not unlocked here) is never stamped.
export function isStamped(mod, def, state) {
  if (def == null) return false;
  if (typeof mod?.done === 'function') {
    try {
      return mod.done(def, state ?? null) === true;
    } catch {
      return false;
    }
  }
  return state != null;
}

// entries: [{ id, stamped }] in lobby order -> { total, count, complete, ids /* stamped ids, in order */ }.
export function passport(entries) {
  const ids = entries.filter((entry) => entry.stamped).map((entry) => entry.id);
  return { total: entries.length, count: ids.length, complete: entries.length > 0 && ids.length === entries.length, ids };
}

// Stamped ids not yet shown (animated) on this phone, in lobby order.
export function newStamps(ids, seen) {
  const shown = new Set(seen);
  return ids.filter((id) => !shown.has(id));
}

// Whole percent stamped (0 for an empty passport).
export function percent(stamped, total) {
  if (!(total > 0)) return 0;
  return Math.round((Math.min(Math.max(stamped, 0), total) / total) * 100);
}

export function passportCount(count, total) {
  return STR.count(count, total);
}

export function passportLabel(count, total) {
  return STR.passportLabel(count, total);
}
