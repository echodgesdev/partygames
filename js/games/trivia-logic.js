export const MIN_CHOICES = 2;
export const MAX_CHOICES = 6;
export const DEFAULT_POINTS = 10;

function questions(def) {
  return Array.isArray(def?.q) ? def.q : [];
}

export function validAnswers(def, state) {
  const q = questions(def);
  const a = state?.a;
  if (!Array.isArray(a) || a.length > q.length) return [];
  const fits = a.every((c, i) => Number.isInteger(c) && c >= 0 && c < (q[i]?.[1]?.length ?? 0));
  return fits ? a : [];
}

export function currentIndex(def, state) {
  return validAnswers(def, state).length;
}

export function isFinished(def, state) {
  const n = questions(def).length;
  return n > 0 && currentIndex(def, state) >= n;
}

export function score(def, state) {
  const q = questions(def);
  return validAnswers(def, state).reduce((sum, c, i) => sum + (c === q[i][2] ? q[i][3] : 0), 0);
}

export function maxScore(def) {
  return questions(def).reduce((sum, item) => sum + item[3], 0);
}

export function validatePoints(points) {
  return Number.isInteger(points) && points > 0;
}
