export const SECONDS = [30, 45, 60, 90, 120];
export const DEFAULT_SECONDS = 60;
export const MAX_WORD = 60;
export const MAX_WORDS = 200;
export const MIN_WORDS = 3;
export const KEEP_SCORES = 20;
export const RECENT_SCORES = 5;

export function wordsOf(def) {
  return Array.isArray(def?.w) ? def.w.map((w) => String(w ?? '').trim()) : [];
}

export function filledCount(def) {
  return wordsOf(def).filter(Boolean).length;
}

export function turnSeconds(def) {
  return SECONDS.includes(def?.t) ? def.t : DEFAULT_SECONDS;
}

export function validateDef(def) {
  const problems = { words: filledCount(def) < MIN_WORDS, long: false, seconds: false };
  problems.long = wordsOf(def).some((w) => w.length > MAX_WORD);
  problems.seconds = def?.t !== undefined && !SECONDS.includes(def.t);
  return problems;
}

export function usedFrom(state, count) {
  const list = Array.isArray(state?.u) ? state.u : [];
  const valid = list.filter((n) => Number.isInteger(n) && n >= 0 && n < count);
  return [...new Set(valid)].sort((x, y) => x - y);
}

export function scoresFrom(state) {
  const list = Array.isArray(state?.s) ? state.s : [];
  return list.filter((n) => Number.isInteger(n) && n >= 0).slice(-KEEP_SCORES);
}

export function normaliseState(state, count) {
  return { u: usedFrom(state, count), s: scoresFrom(state) };
}

export function markUsed(used, index) {
  return used.includes(index) ? used : [...used, index].sort((x, y) => x - y);
}

export function addScore(scores, n) {
  return [...scores, n].slice(-KEEP_SCORES);
}

export function unusedIndices(words, used) {
  const gone = new Set(used);
  const out = [];
  words.forEach((w, i) => {
    if (w && !gone.has(i)) out.push(i);
  });
  return out;
}

// Skipped words stay unused, so they simply stay in the pile; the current one is avoided when others exist.
export function pickWord(unused, current, random) {
  const others = unused.filter((i) => i !== current);
  const pool = others.length ? others : unused;
  return pool.length ? pool[random(pool.length)] : -1;
}

export function summaryText(def, state) {
  const used = unusedCountUsed(def, state);
  return used ? `${used}/${filledCount(def)}` : '';
}

function unusedCountUsed(def, state) {
  const words = wordsOf(def);
  return usedFrom(state, words.length).filter((i) => words[i]).length;
}

export const STARTERS = [
  'Titanic', 'Jaws', 'Frozen', 'The Lion King', 'Toy Story', 'Finding Nemo', 'Shrek', 'Jurassic Park',
  'Star Wars', 'Harry Potter', 'Brushing your teeth', 'Riding a bike', 'Swimming', 'Playing the guitar',
  'Baking a cake', 'Walking the dog', 'Skiing', 'Fishing', 'Painting a wall', 'Taking a selfie',
  'Elephant', 'Penguin', 'Monkey', 'Kangaroo', 'Snake', 'Chicken', 'Giraffe', 'Octopus', 'Dolphin', 'Crab',
  'Pirate', 'Superman', 'Santa Claus', 'Mermaid', 'Robot', 'Astronaut', 'Wizard', 'Dracula', 'Cowboy', 'Mr Bean',
];

export function mergeStarters(current, starters) {
  const have = new Set(current.map((t) => String(t).trim().toLowerCase()));
  const added = [];
  for (const t of starters) {
    const key = t.trim().toLowerCase();
    if (have.has(key)) continue;
    have.add(key);
    added.push(t);
  }
  return { items: [...current, ...added], added: added.length };
}

export const WARN_SECONDS = 10;
export const DANGER_SECONDS = 3;

// '' (calm), 'warn' (last 10 s) or 'danger' (last 3 s) for the seconds left on a turn clock.
export function tensionOf(secs) {
  if (secs > WARN_SECONDS || secs < 0) return '';
  return secs <= DANGER_SECONDS ? 'danger' : 'warn';
}

// The sound to play when the clock reaches `secs` left: 'warn' at 10 and 3, a soft 'tick' in between, null otherwise.
export function tensionTick(secs) {
  if (secs <= 0 || secs > WARN_SECONDS) return null;
  return secs === WARN_SECONDS || secs === DANGER_SECONDS ? 'warn' : 'tick';
}

export function bestTurn(scores) {
  return scores.length ? Math.max(...scores) : 0;
}

export function done(state) {
  return scoresFrom(state).length > 0;
}

export function shareText(partyName, best) {
  const where = String(partyName ?? '').trim();
  return `My best turn in Charades was ${best}${where ? ` at ${where}` : ''} 🎭`;
}
