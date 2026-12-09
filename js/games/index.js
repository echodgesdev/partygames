import wordle from './wordle.js';
import crossword from './crossword.js';
import wordsearch from './wordsearch.js';
import slider from './slider.js';
import trivia from './trivia.js';
import charades from './charades.js';
import headbands from './headbands.js';
import spy from './spy.js';
import werewolf from './werewolf.js';
import scatter from './scatter.js';
import hunt from './hunt.js';
import mixer from './mixer.js';
import wyr from './wyr.js';
import bingo from './bingo.js';
import agent from './agent.js';
import santa from './santa.js';
import photobooth from './photobooth.js';
import wheel from './wheel.js';
import elephant from './elephant.js';
import draw from './draw.js';
import checklist from './checklist.js';

// Display order only. Never use an index into this list as a stored id.
export const GAME_TYPES = Object.freeze([wordle, crossword, wordsearch, slider, trivia, charades, headbands, spy, werewolf, scatter, hunt, mixer, wyr, bingo, agent, santa, photobooth, wheel, elephant, draw, checklist]);

// Host-only grouping for the wizard (guests never see categories). Every type is in exactly one.
export const CATEGORIES = Object.freeze([
  { id: 'pastime', label: 'Pastimes', icon: '🧩', types: ['wordle', 'crossword', 'wordsearch', 'slider'] },
  { id: 'party', label: 'Party games', icon: '🎉', types: ['trivia', 'charades', 'headbands', 'spy', 'werewolf', 'scatter', 'hunt'] },
  { id: 'icebreaker', label: 'Icebreakers', icon: '👋', types: ['mixer', 'wyr', 'bingo', 'agent'] },
  { id: 'extra', label: 'Extras', icon: '✨', types: ['santa', 'photobooth', 'wheel', 'elephant', 'draw', 'checklist'] },
]);

const BY_TYPE = new Map(GAME_TYPES.map((g) => [g.type, g]));
const CATEGORY_OF = new Map(CATEGORIES.flatMap((c) => c.types.map((t) => [t, c])));

export function gameType(type) {
  return BY_TYPE.get(type) ?? null;
}

// Plus-ones (no key) see only open games that need no guest identity (not locked, not `personal`).
export function plusOnePlays(game) {
  return !game.lock && !gameType(game.type)?.personal;
}

export function categoryOf(type) {
  return CATEGORY_OF.get(type) ?? null;
}
