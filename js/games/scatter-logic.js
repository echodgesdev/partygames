// Pure Letter Categories rules (no DOM).
import { plural } from '../core/math.js';
export const LETTERS = 'ABCDEFGHIJKLMNOPRSTW';
export const TIMES = [60, 90, 120, 180];
export const DEFAULT_TIME = 120;
export const MIN_CATEGORIES = 3;
export const MAX_CATEGORIES = 20;
export const MAX_CATEGORY_LENGTH = 60;
export const MAX_ANSWER_LENGTH = 40;
export const MAX_ROUNDS = 99;

const LETTER = /^[A-Z]$/;
const LEADING_ARTICLE = /^(the|a|an)\s+/i;

export function roundTime(def) {
  return TIMES.includes(def?.t) ? def.t : DEFAULT_TIME;
}

export function cleanCategories(def) {
  return (Array.isArray(def?.c) ? def.c : []).map((c) => String(c ?? '').trim()).filter(Boolean);
}

// Problem codes: 'count', 'long', 'time'.
export function problems(def) {
  const found = [];
  const list = cleanCategories(def);
  if (list.length < MIN_CATEGORIES || list.length > MAX_CATEGORIES) found.push('count');
  if (list.some((c) => c.length > MAX_CATEGORY_LENGTH)) found.push('long');
  if (def && 't' in def && !TIMES.includes(def.t)) found.push('time');
  return found;
}

export function parseLetter(text) {
  const match = String(text ?? '').toUpperCase().match(/[A-Z]/);
  return match ? match[0] : '';
}

export function pickLetter(used, random) {
  const taken = new Set(used);
  const fresh = [...LETTERS].filter((l) => !taken.has(l));
  const pool = fresh.length ? fresh : [...LETTERS];
  return pool[random(pool.length)];
}

export function startsWithLetter(answer, letter) {
  const text = String(answer ?? '').trim().replace(LEADING_ARTICLE, '');
  return Boolean(text) && Boolean(letter) && text[0].toUpperCase() === String(letter).toUpperCase();
}

export function defaultCounts(answers, letter) {
  return answers.map((a) => startsWithLetter(a, letter));
}

export function scoreOf(counts) {
  return counts.filter(Boolean).length;
}

export function totalScore(rounds) {
  return rounds.reduce((sum, [, score]) => sum + score, 0);
}

export function isGoodScore(score, total) {
  return total > 0 && score * 2 >= total;
}

export function usedLetters(rounds) {
  return rounds.map(([letter]) => letter);
}

export function normaliseState(state, def) {
  const total = cleanCategories(def).length;
  const rounds = (Array.isArray(state?.r) ? state.r : [])
    .filter((e) => Array.isArray(e) && LETTER.test(e[0]) && Number.isInteger(e[1]) && e[1] >= 0 && e[1] <= total)
    .slice(-MAX_ROUNDS)
    .map(([letter, score]) => [letter, score]);
  let current = null;
  const a = state?.a;
  if (Array.isArray(a) && LETTER.test(a[0]) && Array.isArray(a[1])) {
    const answers = Array.from({ length: total }, (_, i) => String(a[1][i] ?? '').slice(0, MAX_ANSWER_LENGTH));
    current = [a[0], answers];
  }
  return { r: rounds, a: current };
}

export function serialiseState(rounds, current) {
  return current ? { r: rounds, a: current } : { r: rounds };
}

export function bestRound(rounds) {
  return rounds.reduce((best, [, score]) => Math.max(best, score), 0);
}

export function done(def, state) {
  return normaliseState(state, def).r.length > 0;
}

export function shareText(partyName, rounds, total) {
  const where = String(partyName ?? '').trim();
  return `I scored ${total} over ${rounds} ${plural(rounds, 'round')} of Letter Categories${where ? ` at ${where}` : ''} 🗂️`;
}

// 1 once a round was played (done); before that, answers typed in the open round out of all categories.
export function progress(def, state) {
  const s = normaliseState(state, def);
  if (s.r.length > 0) return 1;
  const total = cleanCategories(def).length;
  if (!total || !s.a) return 0;
  return Math.min(s.a[1].filter((t) => t.trim()).length / total, 0.99);
}
