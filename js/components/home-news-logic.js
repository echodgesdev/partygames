import { hashSeed } from '../core/math.js';

// DOM-free rules for Home's sparkling links: each link has a short mark (a hash of what its screen shows), and it
// sparkles while the mark differs from the one saved the last time that screen was seen.
export const NEWS = Object.freeze({ prints: 'prints', passports: 'passports', parties: 'parties' });

function mark(rows) {
  return String(hashSeed([...rows].sort().join('|')));
}

// My Parties: every party on this phone and when it was last saved (a new, joined, edited or removed party).
export function partiesMark(list) {
  return mark((list ?? []).map((p) => `${p.id}:${p.savedAt ?? ''}`));
}

// My Passport: the stamped games of every joined party. entries: [{ id, stamped: [gameId] }]
export function passportsMark(entries) {
  return mark((entries ?? []).map((e) => `${e.id}:${[...(e.stamped ?? [])].sort().join(',')}`));
}

// Party Album: the booth photos of every joined party (the end of each data URL is enough to tell photos apart).
// entries: [{ id, photos: [data URL] }]
export function printsMark(entries) {
  return mark((entries ?? []).filter((e) => e.photos?.length).map((e) => `${e.id}:${e.photos.map((url) => String(url).slice(-24)).join(',')}`));
}

// Which links sparkle: a kind with no saved mark yet does not (the first look only sets the baseline).
export function newsOf(seen, current) {
  const out = {};
  for (const kind of Object.values(NEWS)) out[kind] = typeof seen?.[kind] === 'string' && current[kind] !== undefined && seen[kind] !== current[kind];
  return out;
}

// The saved marks with any missing kind filled in from `current`.
export function withBaseline(seen, current) {
  const next = { ...(seen && typeof seen === 'object' ? seen : {}) };
  for (const kind of Object.values(NEWS)) if (typeof next[kind] !== 'string' && current[kind] !== undefined) next[kind] = current[kind];
  return next;
}
