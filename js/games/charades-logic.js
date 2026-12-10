import { filledCount, usedFrom, wordsOf } from './word-turns-logic.js';

export {
  DEFAULT_SECONDS,
  KEEP_SCORES,
  MAX_WORD,
  MAX_WORDS,
  MIN_WORDS,
  SECONDS,
  addScore,
  bestTurn,
  done,
  filledCount,
  markUsed,
  mergeStarters,
  normaliseState,
  pickWord,
  progress,
  scoresFrom,
  turnSeconds,
  unusedIndices,
  usedFrom,
  validateDef,
  wordsOf,
} from './word-turns-logic.js';
export { DANGER_SECONDS, WARN_SECONDS, tensionOf, tensionTick } from '../core/turn-timer.js';

export const RECENT_SCORES = 5;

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

export function shareText(partyName, best) {
  const where = String(partyName ?? '').trim();
  return `My best turn in Charades was ${best}${where ? ` at ${where}` : ''} 🎭`;
}
