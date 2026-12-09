import { randomInt } from '../core/math.js';

export const MIN_GUESTS = 3;

function pairKey(a, b) {
  return a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`;
}

function blockedSet(exclusions) {
  const set = new Set();
  for (const pair of exclusions ?? []) {
    if (Array.isArray(pair) && pair.length === 2) set.add(pairKey(pair[0], pair[1]));
  }
  return set;
}

function pick(max, rng) {
  return rng ? rng(max) : randomInt(max);
}

function shuffled(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = pick(i + 1, rng);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Random perfect matching giver -> recipient (augmenting paths, so impossible cases end fast with null).
export function drawNames(names, exclusions = [], rng) {
  const list = [...new Set(names)];
  if (list.length < 2 || list.length !== names.length) return null;
  const blocked = blockedSet(exclusions);
  const options = new Map();
  for (const giver of list) {
    options.set(giver, shuffled(list.filter((r) => r !== giver && !blocked.has(pairKey(giver, r))), rng));
  }
  const takenBy = new Map();
  const place = (giver, seen) => {
    for (const recipient of options.get(giver)) {
      if (seen.has(recipient)) continue;
      seen.add(recipient);
      if (!takenBy.has(recipient) || place(takenBy.get(recipient), seen)) {
        takenBy.set(recipient, giver);
        return true;
      }
    }
    return false;
  };
  for (const giver of shuffled(list, rng)) {
    if (!place(giver, new Set())) return null;
  }
  const map = {};
  for (const [recipient, giver] of takenBy) map[giver] = recipient;
  return map;
}

// map: { giver: recipient }. Returns short problems ([] when valid).
export function checkAssignment(names, exclusions, map) {
  const problems = [];
  const blocked = blockedSet(exclusions);
  const known = new Set(names);
  const drawn = new Map();
  for (const giver of names) {
    const recipient = map[giver];
    if (!recipient) {
      problems.push(`${giver} has no one to give to. Press "Draw names" again.`);
      continue;
    }
    if (!known.has(recipient)) problems.push(`${giver}'s person is not a guest any more. Press "Draw names" again.`);
    else if (recipient === giver) problems.push(`${giver} has themselves. Press "Draw names" again.`);
    else if (blocked.has(pairKey(giver, recipient))) problems.push(`${giver} and ${recipient} must not draw each other. Press "Draw names" again.`);
    drawn.set(recipient, (drawn.get(recipient) ?? 0) + 1);
  }
  for (const [recipient, count] of drawn) {
    if (count > 1 && known.has(recipient)) problems.push(`${recipient} is drawn ${count} times. Press "Draw names" again.`);
  }
  return problems;
}

export function validateGuests(def, guests) {
  if (guests.length < MIN_GUESTS) return [`Secret Santa needs at least ${MIN_GUESTS} guests.`];
  const names = guests.map((g) => g.name);
  const map = {};
  for (const g of guests) if (g.secret) map[g.name] = g.secret;
  return checkAssignment(names, def?.x, map);
}
