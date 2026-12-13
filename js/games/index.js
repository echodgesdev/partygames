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
import { captionOf, cleanCaption, defFromCaption } from './photobooth-logic.js';
import { a, div, p } from '../core/dom.js';
import { BOOTH_ID, BOOTH_TYPE } from '../data/session.js';

const STR = {
  playFailed: 'This game could not open. Go back to the games.',
  back: 'Back To Games',
};

// What a game's lobby, passport and answer-key helpers give when the module throws (bad saved state, a bug).
const FALLBACKS = Object.freeze({ summary: '', done: false, progress: 0, answerKey: null });

// Display order only. Never use an index into this list as a stored id.
export const GAME_TYPES = Object.freeze([wordle, crossword, wordsearch, slider, trivia, charades, headbands, spy, werewolf, scatter, hunt, mixer, wyr, bingo, agent, santa, photobooth, wheel, elephant, draw, checklist]);

// Host-only grouping for the wizard (guests never see categories). Every type the host can add is in exactly one;
// the Photo Booth is built into every party, so it is in none.
export const CATEGORIES = Object.freeze([
  { id: 'pastime', label: 'Pastimes', icon: '🧩', types: ['wordle', 'crossword', 'wordsearch', 'slider'] },
  { id: 'party', label: 'Party Games', icon: '🎉', types: ['trivia', 'charades', 'headbands', 'spy', 'werewolf', 'scatter', 'hunt'] },
  { id: 'icebreaker', label: 'Icebreakers', icon: '👋', types: ['mixer', 'wyr', 'bingo', 'agent'] },
  { id: 'extra', label: 'Extras', icon: '✨', types: ['santa', 'wheel', 'elephant', 'draw', 'checklist'] },
]);

// A module whose play, summary, done, progress and answerKey never throw, so one game's bad state cannot blank
// the game screen or break the lobby. Methods the module leaves off stay off; editor, validate and blank are untouched.
export function guardGame(mod) {
  const safe = { ...mod };
  for (const [name, fallback] of Object.entries(FALLBACKS)) {
    if (typeof mod[name] !== 'function') continue;
    safe[name] = (...args) => {
      try {
        return mod[name](...args);
      } catch (err) {
        console.error(`${mod.type}.${name} failed`, err);
        return fallback;
      }
    };
  }
  // back (optional): the lobby link shown when the game cannot open.
  safe.play = (root, ctx, { back } = {}) => {
    let stop;
    try {
      stop = mod.play(root, ctx);
    } catch (err) {
      console.error(`${mod.type}.play failed`, err);
      return playFailed(root, back);
    }
    return () => {
      try {
        stop?.();
      } catch (err) {
        console.error(`${mod.type} cleanup failed`, err);
      }
    };
  };
  return Object.freeze(safe);
}

function playFailed(root, back) {
  const box = div('status');
  box.append(p(null, STR.playFailed));
  if (back) box.append(a({ class: 'btn', href: back }, STR.back));
  root.replaceChildren(box);
  return () => {};
}

const BY_TYPE = new Map(GAME_TYPES.map((g) => [g.type, guardGame(g)]));
const CATEGORY_OF = new Map(CATEGORIES.flatMap((c) => c.types.map((t) => [t, c])));

// The guarded module for a type (see guardGame); GAME_TYPES holds the modules as written.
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

// A game the host added (not the built-in Photo Booth: old codes may still hold a photobooth game, which the lobby hides).
export function isListed(game) {
  return game.type !== BOOTH_TYPE;
}

// The built-in booth's caption: the party's, else an old photobooth game's.
export function boothCaption(party) {
  const own = cleanCaption(party?.caption);
  if (own) return own;
  const old = (party?.games ?? []).find((game) => game.type === BOOTH_TYPE && game.def);
  return old ? cleanCaption(captionOf(old.def)) : '';
}

// Every party's built-in Photo Booth as a game (never in party.games); progress is kept under BOOTH_ID.
export function boothGame(party) {
  return { id: BOOTH_ID, type: BOOTH_TYPE, name: photobooth.label, lock: null, def: defFromCaption(boothCaption(party)) };
}
