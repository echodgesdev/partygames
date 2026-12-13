import { cardSeed } from './bingo-logic.js';
import { hashSeed, mulberry32, seededShuffle } from '../core/math.js';

export const MAX_QUESTION = 100;
export const MAX_QUESTIONS = 60;
export const MAX_NAME = 30;

export { cardSeed as mixerSeed };

export function cleanQuestions(def) {
  return (Array.isArray(def?.q) ? def.q : []).map((t) => String(t ?? '').trim()).filter(Boolean);
}

export function validateDef(def) {
  return cleanQuestions(def).length ? [] : ['Add at least one question.'];
}

export function mergeStarters(current, starters) {
  const have = new Set(current.map((t) => String(t).trim().toLowerCase()));
  const added = starters.filter((t) => !have.has(t.toLowerCase()));
  return { items: [...current, ...added], added: added.length };
}

// Indexes of the questions in this guest's own order.
export function orderFor(count, seed) {
  return seededShuffle([...Array(count).keys()], mulberry32(hashSeed(seed)));
}

export function askedFrom(state, count) {
  const out = [];
  const seen = new Set();
  for (const entry of Array.isArray(state?.a) ? state.a : []) {
    const q = Array.isArray(entry) ? entry[0] : entry;
    if (!Number.isInteger(q) || q < 0 || q >= count || seen.has(q)) continue;
    seen.add(q);
    const name = Array.isArray(entry) && typeof entry[1] === 'string' ? entry[1].trim().slice(0, MAX_NAME) : '';
    out.push([q, name]);
  }
  return out;
}

export function markAsked(asked, q, name) {
  return [...asked.filter(([i]) => i !== q), [q, String(name ?? '').trim().slice(0, MAX_NAME)]];
}

export function unmarkAsked(asked, q) {
  return asked.filter(([i]) => i !== q);
}

export function isAsked(asked, q) {
  return asked.some(([i]) => i === q);
}

// Next unasked question after `from` in the guest's order, wrapping round; null when all are asked.
export function nextQuestion(order, asked, from) {
  if (!order.length) return null;
  const start = order.indexOf(from);
  for (let step = 1; step <= order.length; step++) {
    const q = order[(start + step + order.length) % order.length];
    if (!isAsked(asked, q)) return q;
  }
  return null;
}

export function currentFrom(state, order, asked) {
  const c = state?.c;
  if (Number.isInteger(c) && order.includes(c) && !isAsked(asked, c)) return c;
  return nextQuestion(order, asked, -1);
}

export function stateFor(asked, current) {
  return current === null || current === undefined ? { a: asked } : { a: asked, c: current };
}

export function summaryText(def, state) {
  const count = cleanQuestions(def).length;
  if (!count) return '';
  const done = askedFrom(state, count).length;
  if (!done) return '';
  return done >= count ? 'Done' : `${done}/${count}`;
}

export function isDone(def, state) {
  const count = cleanQuestions(def).length;
  return count > 0 && askedFrom(state, count).length >= count;
}

export function peopleMet(asked) {
  return new Set(asked.map(([, name]) => name.trim().toLowerCase()).filter(Boolean)).size;
}

export function shareText(partyName, asked, met) {
  const where = String(partyName ?? '').trim();
  const people = met ? ` and met ${met} ${met === 1 ? 'person' : 'people'}` : '';
  return `I asked ${asked} mixer ${asked === 1 ? 'question' : 'questions'}${people}${where ? ` at ${where}` : ''} 💬`;
}

// Questions asked out of all questions; 1 exactly when done.
export function progress(def, state) {
  const count = cleanQuestions(def).length;
  return count > 0 ? askedFrom(state, count).length / count : 0;
}
