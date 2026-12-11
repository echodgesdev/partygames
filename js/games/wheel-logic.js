export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 24;
export const MAX_TEXT = 30;
export const MAX_HISTORY = 10;
export const MIN_TURNS = 4;
export const MAX_TURNS = 6;
const FULL = 360;
const EDGE = 0.12;
const LABEL_MIN = 5.5;
const LABEL_MAX = 12;
const CHAR_EM = 0.56;
export const LINE_EM = 1.1;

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

// An upright label must stay inside its slice however the wheel turns, so it gets the slice's
// largest inner circle: its centre (r from the middle), a font size, characters per line and lines.
export function labelLayout(count, radius) {
  const s = Math.sin(Math.PI / Math.max(MIN_OPTIONS, count));
  const r = radius / (1 + s);
  const room = 2 * r * s;
  const size = Math.min(LABEL_MAX, Math.max(LABEL_MIN, room / 6));
  const chars = Math.max(3, Math.floor((room * 0.86) / (size * CHAR_EM)));
  const lines = Math.min(3, Math.max(1, Math.floor((room * 0.5) / (size * LINE_EM))));
  return { r, size, chars, lines };
}

// Word-wraps text into at most `lines` lines of `chars` characters; a cut ends in '…'.
export function wrapLabel(text, chars, lines) {
  const out = [];
  let line = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    let rest = word;
    while (rest.length > chars) {
      if (line) out.push(line);
      line = '';
      out.push(rest.slice(0, chars));
      rest = rest.slice(chars);
    }
    if (!rest) continue;
    if (!line) line = rest;
    else if (line.length + 1 + rest.length <= chars) line = `${line} ${rest}`;
    else {
      out.push(line);
      line = rest;
    }
  }
  if (line) out.push(line);
  if (out.length <= lines) return out;
  const kept = out.slice(0, lines);
  const last = kept[lines - 1];
  kept[lines - 1] = last.length >= chars ? `${last.slice(0, chars - 1)}…` : `${last}…`;
  return kept;
}

export function summaryText(def, state) {
  const options = cleanOptions(def?.o);
  const { history } = stateFrom(state, options.length, false);
  const last = history[history.length - 1];
  return last == null ? '' : shortText(options[last]);
}
