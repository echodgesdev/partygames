import { randomInt } from '../core/math.js';

export const BUILT_IN_PLACES = Object.freeze([
  'Ski lodge', 'Pirate ship', 'Space station', 'Circus', 'Haunted house', 'Beach party',
  'Hospital', 'Movie set', 'Airplane', 'Submarine', 'School', 'Zoo',
  'Casino', 'Bakery', 'Supermarket', 'Cruise ship', 'Library', 'Farm',
  'Castle', 'Police station', 'Fairground', 'Wedding', 'Camping trip', 'Spa',
  'Art museum', 'Movie theater', 'Train station', 'Football stadium', 'Rock concert', 'Pizza restaurant',
]);

export const MIN_GUESTS = 3;
export const MIN_ROUNDS = 1;
export const MAX_ROUNDS = 10;
export const DEFAULT_ROUNDS = 5;
export const MAX_PLACES = 60;

const RNG_RANGE = 2 ** 30;

function defaultRng() {
  return randomInt(RNG_RANGE) / RNG_RANGE;
}

export function placesOf(def) {
  return def?.p?.length ? def.p : BUILT_IN_PLACES;
}

export function spiesOf(def) {
  return def?.s === 2 ? 2 : 1;
}

export function cleanPlaces(items) {
  return items.map((t) => String(t).trim()).filter(Boolean);
}

function shuffled(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function pickPlaces(placeCount, rounds, rng) {
  const out = [];
  while (out.length < rounds) {
    let batch = shuffled([...Array(placeCount).keys()], rng);
    if (placeCount > 1 && out.length && batch[0] === out[out.length - 1]) batch = [...batch.slice(1), batch[0]];
    out.push(...batch);
  }
  return out.slice(0, rounds);
}

export function dealRounds(guestCount, placeCount, rounds, spies, rng = defaultRng) {
  const r = pickPlaces(placeCount, rounds, rng);
  const counts = Array(guestCount).fill(0);
  const flags = Array.from({ length: guestCount }, () => []);
  for (let round = 0; round < rounds; round++) {
    const order = shuffled([...Array(guestCount).keys()], rng).sort((a, b) => counts[a] - counts[b]);
    const chosen = new Set(order.slice(0, spies));
    for (let g = 0; g < guestCount; g++) {
      const spy = chosen.has(g);
      if (spy) counts[g]++;
      flags[g].push(spy ? '1' : '0');
    }
  }
  return { r, flags: flags.map((f) => f.join('')) };
}

export function isSpy(secret, round) {
  return secret?.[round] === '1';
}

export function spyNames(guests, gameId, round) {
  return guests.filter((g) => isSpy(g.secrets?.[gameId], round)).map((g) => g.name);
}

export function checkGuests(def, guests) {
  const problems = [];
  const spies = spiesOf(def);
  const rounds = def?.r ?? [];
  if (guests.length < Math.max(MIN_GUESTS, 2 * spies + 1)) problems.push(`Needs at least ${Math.max(MIN_GUESTS, 2 * spies + 1)} guests`);
  const count = placesOf(def).length;
  if (!rounds.length) return [...problems, 'Press "Deal Rounds"'];
  if (rounds.some((i) => !Number.isInteger(i) || i < 0 || i >= count)) return [...problems, 'A round has an unknown place: press "Deal Rounds"'];
  const bad = guests.some((g) => !new RegExp(`^[01]{${rounds.length}}$`).test(g.secret ?? ''));
  if (bad) return [...problems, 'Guests changed: press "Deal Rounds"'];
  for (let i = 0; i < rounds.length; i++) {
    if (guests.filter((g) => g.secret[i] === '1').length !== spies) return [...problems, 'Spies do not match: press "Deal Rounds"'];
  }
  return problems;
}

// Reads saved play state { o: open round, s?: 1 once the role was seen } for a game of `rounds` rounds.
// Any input is safe: a bad or out-of-range value falls back to round 0, not seen.
export function readState(state, rounds) {
  const o = state?.o;
  const read = { o: Number.isInteger(o) && o >= 0 && o < rounds ? o : 0 };
  if (state?.s) read.s = 1;
  return read;
}
