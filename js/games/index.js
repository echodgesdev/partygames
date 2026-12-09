import wordle from './wordle.js';
import hunt from './hunt.js';
import trivia from './trivia.js';
import agent from './agent.js';
import elephant from './elephant.js';
import checklist from './checklist.js';
import slider from './slider.js';
import charades from './charades.js';
import scatter from './scatter.js';
import bingo from './bingo.js';
import draw from './draw.js';

// Display order only. Never use an index into this list as a stored id.
export const GAME_TYPES = Object.freeze([wordle, hunt, trivia, agent, bingo, charades, scatter, elephant, draw, checklist, slider]);

const BY_TYPE = new Map(GAME_TYPES.map((g) => [g.type, g]));

export function gameType(type) {
  return BY_TYPE.get(type) ?? null;
}
