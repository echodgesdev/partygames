// Quick Play recipes ("ghost templates"): ready-made parties the Quick Play seed builds from. They are not offered in
// the wizard. DOM-free data; quickplay-logic.js turns a seed into a party (quickPlayParty) and test/quickplay.test.js checks every
// recipe. Content lives beside this file: quickplay-everyday.js (any time of year), quickplay-christmas.js and
// quickplay-seasonal.js (other holidays and seasons).
//
// recipe = {
//   id,                  // unique id ('xmas-sweater'); a seed always gives the same recipe, so keep the list order
//   name,                // the party's name, shown as its logo (≤ 30 characters)
//   months?,             // [1-12]: a seasonal recipe. A new Quick Play only rolls it in these months, and then favors it
//   themes?,             // theme ids the seed picks from (js/data/theme.js); omitted = any built-in theme
//   captions,            // Photo Booth taglines (≤ 40 characters); the seed picks one
//   games: [slot],       // 5 to 8 slots in lobby order; at least one is always a Pastime, one a Party Game, one an Icebreaker
// }
// slot = game | { pick: [game, ...] }   // the seed picks one game for a pick slot
// game = {
//   type,                // a game type. Allowed: wordle, crossword, wordsearch, slider (Pastimes); trivia, charades,
//                        // headbands, scatter, hunt (Party Games); mixer, wyr, bingo (Icebreakers); wheel, checklist (Extras).
//                        // Never personal games (agent, santa, spy, werewolf) or host-only ones (elephant, draw).
//   name,                // the lobby name (≤ 30 characters); '{pack}' becomes the drawn pack's name
//   pack?,               // word games (wordle, crossword, wordsearch, charades, headbands): a pack slug, or '*' = any pack
//   pool?,               // otherwise: the items the seed draws from (shapes below); a word game may use a pool too
//   count?,              // how many to draw from the pack or pool (default: the whole pool); a word search is capped by grid size (8: 6, 10: 8, 12: 10, 15: 12)
//   def?,                // def fields kept as they are (charades { t: 45 }, bingo { n: 4 }, slider { p: [['@snow', 4]] })
//   vary?: [def fields], // the seed picks one and merges it in (word search difficulty: [{}, { n: 12 }, { n: 15, d: 1 }])
// }
// Pool items by type (the def table in CLAUDE.md has the limits):
//   trivia    [question, [2-4 choices], correct index]   10 points each; trivia is always locked with the code DEMO
//   wyr       [option A, option B]                       each ≤ 70 characters
//   bingo     'prompt' (≤ 60)                            enough for the card: n 3 → 8, n 4 → 16, 5 → 24
//   mixer     'question' (≤ 100)
//   scatter   'category' (≤ 60)                          at most 20 per game
//   hunt      'item to find'
//   wheel     'option' (≤ 30)                            at most 24
//   checklist [time or '', 'line']
//   crossword [ANSWER, clue]                             A-Z, 2-15 letters; the clue never contains the answer
//   wordle    'WORD' (4-7 letters); wordsearch 'WORD' (3-12, fits the grid); charades / headbands 'word or phrase' (≤ 60)
import { CHRISTMAS_RECIPES } from './quickplay-christmas.js';
import { EVERYDAY_RECIPES } from './quickplay-everyday.js';
import { SEASONAL_RECIPES } from './quickplay-seasonal.js';

export const RECIPES = Object.freeze([...EVERYDAY_RECIPES, ...CHRISTMAS_RECIPES, ...SEASONAL_RECIPES]);
