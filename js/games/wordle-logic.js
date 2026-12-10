export const MAX_GUESSES = 6;
export const MIN_LEN = 4;
export const MAX_LEN = 7;

export const MARK = Object.freeze({ correct: 'c', present: 'p', absent: 'a' });
const RANK = { [MARK.absent]: 1, [MARK.present]: 2, [MARK.correct]: 3 };

export function cleanWord(text) {
  return String(text ?? '').toUpperCase().replace(/[^A-Z]/g, '');
}

export function isValidGuess(guess, answer) {
  return typeof guess === 'string' && guess.length === answer.length && /^[A-Z]+$/.test(guess);
}

export function scoreGuess(guess, answer) {
  const marks = Array(guess.length).fill(MARK.absent);
  const left = {};
  for (let i = 0; i < guess.length; i++) {
    if (guess[i] === answer[i]) marks[i] = MARK.correct;
    else left[answer[i]] = (left[answer[i]] ?? 0) + 1;
  }
  for (let i = 0; i < guess.length; i++) {
    if (marks[i] !== MARK.correct && left[guess[i]] > 0) {
      marks[i] = MARK.present;
      left[guess[i]]--;
    }
  }
  return marks;
}

export function mergeKeys(keyMarks, guess, marks) {
  const next = { ...keyMarks };
  for (let i = 0; i < guess.length; i++) {
    const old = next[guess[i]];
    if (!old || RANK[marks[i]] > RANK[old]) next[guess[i]] = marks[i];
  }
  return next;
}

export function keyMarksFor(guesses, answer) {
  return guesses.reduce((keys, g) => mergeKeys(keys, g, scoreGuess(g, answer)), {});
}

export function roundStatus(guesses, answer) {
  if (guesses.includes(answer)) return 'won';
  return guesses.length >= MAX_GUESSES ? 'lost' : 'playing';
}

export function freshState(def) {
  return { r: 0, g: (def?.w ?? []).map(() => []) };
}

export function normalizeState(def, state) {
  const words = def?.w ?? [];
  const fresh = freshState(def);
  if (!state || !Array.isArray(state.g) || state.g.length !== words.length) return fresh;
  if (!Number.isInteger(state.r) || state.r < 0 || state.r > words.length) return fresh;
  const g = [];
  for (let i = 0; i < words.length; i++) {
    const list = state.g[i];
    if (!Array.isArray(list) || list.length > MAX_GUESSES) return fresh;
    if (!list.every((x) => isValidGuess(x, words[i]))) return fresh;
    const hit = list.indexOf(words[i]);
    if (hit !== -1 && hit !== list.length - 1) return fresh;
    if (i > state.r && list.length) return fresh;
    if (i < state.r && roundStatus(list, words[i]) === 'playing') return fresh;
    g.push(list);
  }
  return { r: state.r, g };
}

export function isFinished(def, state) {
  return state.r >= def.w.length;
}

export function currentStatus(def, state) {
  if (isFinished(def, state)) return 'finished';
  return roundStatus(state.g[state.r], def.w[state.r]);
}

export function submitGuess(def, state, guess) {
  if (currentStatus(def, state) !== 'playing') return null;
  if (!isValidGuess(guess, def.w[state.r])) return null;
  return { r: state.r, g: state.g.map((list, i) => (i === state.r ? [...list, guess] : list)) };
}

export function nextRound(def, state) {
  const status = currentStatus(def, state);
  if (status === 'playing' || status === 'finished') return state;
  return { r: state.r + 1, g: state.g };
}

export function solvedCount(def, state) {
  return def.w.filter((word, i) => state.g[i]?.includes(word)).length;
}

export function summaryText(def, state) {
  const words = def?.w ?? [];
  if (!words.length) return '';
  const s = normalizeState(def, state);
  return s.g.some((list) => list.length > 0) ? `${solvedCount(def, s)}/${words.length}` : '';
}

export function validateWords(words) {
  if (!Array.isArray(words) || !words.length) return ['Add at least one word'];
  const problems = [];
  words.forEach((w, i) => {
    const n = i + 1;
    if (typeof w !== 'string' || !/^[A-Z]*$/.test(w)) problems.push(`Word ${n} may only use the letters A to Z`);
    else if (w.length < MIN_LEN || w.length > MAX_LEN) problems.push(`Word ${n} needs ${MIN_LEN} to ${MAX_LEN} letters (it has ${w.length})`);
  });
  return problems;
}

const MARK_LABEL = { [MARK.correct]: 'correct spot', [MARK.present]: 'present', [MARK.absent]: 'not in word' };

export function tileLabel(row, col, letter, mark) {
  const head = `Row ${row}, letter ${col}`;
  if (!letter) return `${head}, empty`;
  return mark ? `${head}, ${letter}, ${MARK_LABEL[mark]}` : `${head}, ${letter}`;
}

export function guessAnnouncement(row, guess, marks) {
  const parts = [...guess].map((letter, i) => `${letter} ${MARK_LABEL[marks[i]]}`);
  return `Guess ${row}: ${parts.join(', ')}`;
}

export function done(def, state) {
  const words = def?.w ?? [];
  if (!words.length || !state) return false;
  return isFinished(def, normalizeState(def, state));
}

export function guessesUsed(def, state) {
  return (state?.g ?? []).reduce((sum, list) => sum + list.length, 0);
}

// The solved word reached in the fewest guesses (first one on a tie), or null.
export function bestWord(def, state) {
  let best = null;
  def.w.forEach((word, i) => {
    const list = state.g[i] ?? [];
    if (list.includes(word) && (!best || list.length < best.guesses)) best = { word, guesses: list.length };
  });
  return best;
}

const EMOJI = { [MARK.correct]: '🟩', [MARK.present]: '🟨', [MARK.absent]: '⬛' };

// "<party> Wordle 3/4" then one block of emoji rows per word (a blank line between words).
export function shareText(def, state, partyName = '') {
  const head = `${partyName ? `${partyName} ` : ''}Wordle ${solvedCount(def, state)}/${def.w.length}`;
  const blocks = def.w.map((word, i) => (state.g[i] ?? []).map((g) => scoreGuess(g, word).map((m) => EMOJI[m]).join('')).join('\n'));
  return [head, ...blocks.filter(Boolean)].join('\n\n');
}

// Rounds finished (solved or out of guesses) out of all rounds; 1 exactly when done.
export function progress(def, state) {
  try {
    const words = Array.isArray(def?.w) ? def.w : [];
    if (!words.length || !state) return 0;
    return normalizeState({ w: words }, state).r / words.length;
  } catch {
    return 0;
  }
}
