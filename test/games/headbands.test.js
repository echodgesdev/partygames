import { test, eq } from '../harness.js';
import game from '../../js/games/headbands.js';
import {
  ANSWER,
  DEBOUNCE_MS,
  KEEP_SCORES,
  drawWord,
  newDetector,
  normaliseState,
  pitchFrom,
  recordTurn,
  stepDetector,
  summaryText,
  turnScore,
  validateDef,
} from '../../js/games/headbands-logic.js';

const run = (readings) => {
  let det = newDetector();
  const out = [];
  readings.forEach(([pitch, now]) => {
    const r = stepDetector(det, pitch, now);
    det = r.det;
    if (r.answer) out.push(r.answer);
  });
  return out;
};

test('headbands: module contract basics', () => {
  eq(game.type, 'headbands');
  eq(game.blank(), { w: [] });
  eq(game.validate({ w: ['a', 'b'] }).length > 0, true);
  eq(game.validate({ w: ['a', 'b', 'c'], t: 90 }), []);
  eq(game.validate({ w: ['a', 'b', 'c'], t: 7 }).length > 0, true);
  eq(validateDef({ w: ['a', 'b', 'c'] }).words, false);
  eq(game.answerKey({ w: [] }), null);
});

test('headbands: pitch from portrait readings', () => {
  eq(pitchFrom(90, 0, 0), 0);
  eq(pitchFrom(150, 0, 0), 60);
  eq(pitchFrom(30, 0, 0), -60);
  eq(pitchFrom(-170, 5, 0), 100);
  eq(pitchFrom(null, 0, 0), null);
});

test('headbands: pitch from landscape readings', () => {
  eq(pitchFrom(5, -90, 90), 0);
  eq(pitchFrom(170, -40, 90), 50);
  eq(pitchFrom(10, -40, 90), -50);
  eq(pitchFrom(10, 40, 270), -50);
  eq(pitchFrom(-170, 40, 270), 50);
  eq(pitchFrom(-90, 0, 180), 0);
  eq(pitchFrom(-150, 0, 180), 60);
});

test('headbands: tilt down is correct, up is pass', () => {
  eq(run([[0, 0], [50, 1000]]), [ANSWER.correct]);
  eq(run([[0, 0], [-50, 1000]]), [ANSWER.pass]);
});

test('headbands: must be upright first and between answers', () => {
  eq(run([[60, 0], [60, 1000]]), []);
  eq(run([[0, 0], [60, 1000], [60, 3000], [-60, 4000]]), [ANSWER.correct]);
  eq(run([[0, 0], [60, 1000], [0, 1500], [-60, 3000]]), [ANSWER.correct, ANSWER.pass]);
});

test('headbands: hysteresis and debounce', () => {
  eq(run([[0, 0], [60, 1000], [25, 1200], [60, 3000]]), [ANSWER.correct]);
  eq(run([[0, 0], [20, 100], [30, 200]]), []);
  eq(run([[0, 0], [60, 1000], [0, 1100], [-60, 1000 + DEBOUNCE_MS - 1]]), [ANSWER.correct]);
  eq(run([[0, 0], [60, 1000], [0, 1100], [-60, 1000 + DEBOUNCE_MS]]), [ANSWER.correct, ANSWER.pass]);
});

test('headbands: deck never repeats until exhausted, then reshuffles', () => {
  const words = ['a', 'b', 'c', 'd'];
  const first = (n) => 0 * n;
  let used = [];
  let current = -1;
  const seen = [];
  for (let i = 0; i < 4; i++) {
    const r = drawWord(words, used, current, first);
    seen.push(r.index);
    used = r.used;
    current = r.index;
  }
  eq([...seen].sort(), [0, 1, 2, 3]);
  const next = drawWord(words, used, current, first);
  eq(next.used, [next.index]);
  eq(next.index !== current, true);
  eq(drawWord([], [], -1, first).index, -1);
});

test('headbands: scoring, trimming and summary', () => {
  const results = [{ w: 'a', ok: true }, { w: 'b', ok: false }, { w: 'c', ok: true }];
  eq(turnScore(results), 2);
  const many = { u: [1], s: Array.from({ length: KEEP_SCORES }, (_, i) => i) };
  const next = recordTurn(many, results);
  eq(next.s.length, KEEP_SCORES);
  eq(next.s.at(-1), 2);
  eq(normaliseState({ u: [0, 9, 1], s: [1, -2, 3] }, 3), { u: [0, 1], s: [1, 3] });
  eq(summaryText({ u: [], s: [2, 7, 3] }), 'Best 7');
  eq(summaryText({ u: [], s: [0] }), '');
  eq(summaryText(null), '');
  eq(game.summary({ w: [] }, { u: [], s: [4] }), 'Best 4');
});

import { done as turnsDone, shareText as headbandsShare, tensionOf as tension } from '../../js/games/headbands-logic.js';

test('headbands done, tension and share text', () => {
  eq(game.done({ w: ['a', 'b', 'c'] }, null), false);
  eq(game.done({ w: ['a', 'b', 'c'] }, { s: [2] }), true);
  eq(turnsDone({ s: [] }), false);
  eq(tension(2), 'danger');
  eq(headbandsShare('', 4), 'My best turn in Headbands was 4 🤔');
});

test('headbands: progress is 0 with no state, partial mid-game, 1 exactly when done', () => {
  const def = { w: ['a', 'b', 'c', 'd'] };
  eq(game.progress(def, null), 0);
  eq([game.progress(def, { u: [0, 1], s: [] }), game.done(def, { u: [0, 1], s: [] })], [0.5, false]);
  eq([game.progress(def, { u: [0, 1], s: [3] }), game.done(def, { u: [0, 1], s: [3] })], [1, true]);
});
