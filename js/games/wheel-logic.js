export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 24;
export const MAX_TEXT = 30;
export const MAX_HISTORY = 10;
export const MIN_TURNS = 4;
export const MAX_TURNS = 6;
const FULL = 360;
const EDGE = 0.12;

export function cleanOptions(list) {
  return (Array.isArray(list) ? list : []).map((t) => String(t).trim()).filter(Boolean).slice(0, MAX_OPTIONS);
}

export function problems(def) {
  const n = cleanOptions(def?.o).length;
  if (n < MIN_OPTIONS) return ['few'];
  return [];
}

export function segmentAngle(count) {
  return count > 0 ? FULL / count : FULL;
}

// Centre of segment i, clockwise from the top.
export function segmentCenter(count, index) {
  return (index + 0.5) * segmentAngle(count);
}

export function stateFrom(state, count, removable) {
  const valid = (n) => Number.isInteger(n) && n >= 0 && n < count;
  const history = (Array.isArray(state?.h) ? state.h : []).filter(valid).slice(-MAX_HISTORY);
  const gone = [];
  if (removable) {
    for (const n of Array.isArray(state?.g) ? state.g : []) if (valid(n) && !gone.includes(n)) gone.push(n);
  }
  return { history, gone };
}

export function remaining(count, gone) {
  const out = [];
  for (let i = 0; i < count; i += 1) if (!gone.includes(i)) out.push(i);
  return out;
}

// Returns the picked option index, or -1 when none is left. random(n) -> 0..n-1.
export function pickResult(count, gone, random) {
  const pool = remaining(count, gone);
  return pool.length ? pool[random(pool.length)] : -1;
}

// New total rotation (degrees clockwise, always above `current`) that puts
// the pointer (at the top) inside segment `index`, `frac` (0..1) of the way across it.
export function finalRotation(current, count, index, turns, frac) {
  const f = EDGE + (1 - 2 * EDGE) * Math.min(1, Math.max(0, frac));
  const target = (index + f) * segmentAngle(count);
  const extra = (((-target - current) % FULL) + FULL) % FULL;
  return current + turns * FULL + extra;
}

// Which segment the pointer at the top points at for a total rotation.
export function segmentAt(rotation, count) {
  const a = ((-rotation % FULL) + FULL) % FULL;
  return Math.min(count - 1, Math.floor(a / segmentAngle(count)));
}

export function pushHistory(history, index) {
  return [...history, index].slice(-MAX_HISTORY);
}

export function shortText(text, max = 12) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function summaryText(def, state) {
  const options = cleanOptions(def?.o);
  const { history } = stateFrom(state, options.length, false);
  const last = history[history.length - 1];
  return last == null ? '' : shortText(options[last]);
}
