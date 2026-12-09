import { shuffle } from '../core/math.js';

export function isValidOrder(order, count) {
  if (!Array.isArray(order) || order.length !== count) return false;
  const seen = new Set(order);
  return seen.size === count && order.every((n) => Number.isInteger(n) && n >= 0 && n < count);
}

export function newOrder(count) {
  return shuffle(Array.from({ length: count }, (_, i) => i));
}

// Reuses the saved order when it still fits the participant list, otherwise reshuffles.
export function orderFrom(state, count) {
  if (!isValidOrder(state?.o, count)) return { o: newOrder(count), d: [] };
  const gone = Array.isArray(state.d) ? state.d.filter((n) => Number.isInteger(n) && n >= 0 && n < count) : [];
  return { o: state.o, d: [...new Set(gone)] };
}

export function toggleGone(gone, person) {
  return gone.includes(person) ? gone.filter((n) => n !== person) : [...gone, person];
}

export function nextUp(order, gone) {
  return order.find((n) => !gone.includes(n)) ?? -1;
}
