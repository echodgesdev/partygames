import { test, eq } from './harness.js';
import { CATEGORIES, GAME_TYPES, categoryOf, gameType } from '../js/games/index.js';

const TYPES = ['wordle', 'crossword', 'wordsearch', 'slider', 'trivia', 'charades', 'headbands', 'spy', 'werewolf', 'scatter', 'hunt', 'mixer', 'wyr', 'bingo', 'agent', 'santa', 'photobooth', 'wheel', 'elephant', 'draw', 'checklist'];
const METHODS = ['blank', 'validate', 'editor', 'play', 'answerKey', 'summary'];

test('registry lists every game type in order', () => {
  eq(GAME_TYPES.map((g) => g.type), TYPES);
  for (const type of TYPES) eq(gameType(type)?.type, type);
  eq(gameType('nope'), null);
});

test('every game module meets the contract', () => {
  for (const g of GAME_TYPES) {
    eq(typeof g.label === 'string' && g.label.length > 0, true, `${g.type} label`);
    eq(typeof g.icon === 'string' && g.icon.length > 0, true, `${g.type} icon`);
    for (const m of METHODS) eq(typeof g[m], 'function', `${g.type}.${m}`);
  }
  eq(gameType('trivia').requiresLock, true);
});

test('blank defs are JSON-safe and validate returns a list of strings', () => {
  for (const g of GAME_TYPES) {
    const def = g.blank();
    eq(JSON.parse(JSON.stringify(def)), def, `${g.type} blank is JSON-safe`);
    eq(g.blank() !== def, true, `${g.type} blank returns a new object`);
    const problems = g.validate(def);
    eq(Array.isArray(problems) && problems.every((t) => typeof t === 'string'), true, `${g.type} validate`);
    eq(typeof g.summary(def, null), 'string', `${g.type} summary with no state`);
    if (g.done !== undefined) {
      eq(typeof g.done, 'function', `${g.type}.done is a function`);
      eq(typeof g.done(def, null), 'boolean', `${g.type}.done returns a boolean with no state`);
    }
  }
});

test('every game type is in exactly one category, in display order', () => {
  eq(CATEGORIES.flatMap((c) => c.types), TYPES);
  for (const type of TYPES) eq(typeof categoryOf(type)?.label, 'string', type);
  eq(categoryOf('nope'), null);
});
