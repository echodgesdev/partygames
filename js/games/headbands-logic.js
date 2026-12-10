import { addScore, markUsed, pickWord, scoresFrom, unusedIndices } from './charades-logic.js';

export {
  DANGER_SECONDS,
  DEFAULT_SECONDS,
  KEEP_SCORES,
  MAX_WORD,
  MAX_WORDS,
  MIN_WORDS,
  SECONDS,
  WARN_SECONDS,
  addScore,
  bestTurn,
  filledCount,
  markUsed,
  normaliseState,
  scoresFrom,
  tensionOf,
  tensionTick,
  turnSeconds,
  unusedIndices,
  usedFrom,
  validateDef,
  wordsOf,
} from './charades-logic.js';

export const TRIGGER_DEG = 35;
export const REARM_DEG = 15;
export const DEBOUNCE_MS = 700;
export const ANSWER = Object.freeze({ correct: 'correct', pass: 'pass' });

const FULL = 360;
const HALF = 180;
const QUARTER = 90;

// Pitch in degrees: 0 = upright, + = screen facing the floor, - = screen facing the ceiling.
export function pitchFrom(beta, gamma, angle = 0) {
  if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return null;
  const turn = ((Math.round(angle) % FULL) + FULL) % FULL;
  if (turn === 90 || turn === 270) {
    const size = QUARTER - Math.abs(gamma);
    return Math.abs(beta) > QUARTER ? size : -size;
  }
  if (turn === HALF) {
    const b = beta > QUARTER ? beta - FULL : beta;
    return -(b + QUARTER);
  }
  const b = beta < -QUARTER ? beta + FULL : beta;
  return b - QUARTER;
}

export function newDetector() {
  return { armed: false, at: -Infinity };
}

// Needs an upright reading before each answer; returns the next detector and the answer (or null).
export function stepDetector(det, pitch, now) {
  if (pitch === null || pitch === undefined) return { det, answer: null };
  if (!det.armed) {
    return Math.abs(pitch) <= REARM_DEG ? { det: { ...det, armed: true }, answer: null } : { det, answer: null };
  }
  if (now - det.at < DEBOUNCE_MS) return { det, answer: null };
  if (pitch >= TRIGGER_DEG) return { det: { armed: false, at: now }, answer: ANSWER.correct };
  if (pitch <= -TRIGGER_DEG) return { det: { armed: false, at: now }, answer: ANSWER.pass };
  return { det, answer: null };
}

// Every shown word counts as used; when none are left the pile is reshuffled.
export function drawWord(words, used, current, random) {
  let pool = unusedIndices(words, used);
  let base = used;
  if (!pool.length) {
    base = [];
    pool = unusedIndices(words, base);
  }
  const index = pickWord(pool, current, random);
  return { index, used: index < 0 ? base : markUsed(base, index) };
}

export function turnScore(results) {
  return results.filter((r) => r.ok).length;
}

export function bestScore(scores) {
  return scores.length ? Math.max(...scores) : 0;
}

export function recordTurn(state, results) {
  return { u: state.u, s: addScore(state.s, turnScore(results)) };
}

export function summaryText(state) {
  const best = bestScore(Array.isArray(state?.s) ? state.s.filter((n) => Number.isInteger(n)) : []);
  return best > 0 ? `Best ${best}` : '';
}

export function done(state) {
  return scoresFrom(state).length > 0;
}

export function shareText(partyName, best) {
  const where = String(partyName ?? '').trim();
  return `My best turn in Headbands was ${best}${where ? ` at ${where}` : ''} 🤔`;
}
