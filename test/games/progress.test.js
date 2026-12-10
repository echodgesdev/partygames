import { test, eq } from '../harness.js';
import { GAME_TYPES } from '../../js/games/index.js';

test('progress: every game that has it returns a number in [0, 1] and never throws', () => {
  const withProgress = GAME_TYPES.filter((g) => g.progress !== undefined);
  eq(withProgress.length > 0, true, 'some game has progress');
  const junk = [undefined, null, 0, 'x', [], {}, { w: 'x', i: 7, q: {}, p: 'p', c: 1 }, { w: [null, 5], q: [null], p: [null], i: [null] }];
  for (const g of withProgress) {
    eq(typeof g.progress, 'function', `${g.type}.progress is a function`);
    const defs = [g.blank(), ...junk];
    const states = [null, undefined, ...junk, { g: 7, f: 'x', c: null, a: 3, m: 'x', u: {}, s: 5, r: 'r', p: 'p', i: 'i' }];
    for (const def of defs) {
      for (const state of states) {
        const n = g.progress(def, state);
        eq(typeof n === 'number' && n >= 0 && n <= 1, true, `${g.type} progress ${n}`);
      }
    }
    eq(g.progress(g.blank(), null), 0, `${g.type} blank, no state`);
    if (g.done) {
      for (const def of defs) {
        for (const state of states) {
          let finished = false;
          try { finished = g.done(def, state) === true; } catch { /* done may throw on junk: not ours */ }
          if (finished) eq(g.progress(def, state), 1, `${g.type} done means progress 1`);
        }
      }
    }
  }
});
