import { test, eq } from '../harness.js';
import {
  cleanOptions, finalRotation, pickResult, problems, pushHistory, remaining, segmentAt, shortText, stateFrom, summaryText, labelLayout, wrapLabel } from '../../js/games/wheel-logic.js';
import wheel from '../../js/games/wheel.js';

test('wheel: landing angle maps back to the picked segment for many sizes', () => {
  for (let n = 2; n <= 24; n += 1) {
    for (let i = 0; i < n; i += 1) {
      for (const frac of [0, 0.3, 0.5, 1]) {
        const current = (i * 137.5) % 720;
        const end = finalRotation(current, n, i, 5, frac);
        eq(segmentAt(end, n), i, `n=${n} i=${i} frac=${frac}`);
        eq(end - current >= 5 * 360 && end - current < 6 * 360, true, 'turns');
      }
    }
  }
});

test('wheel: pickResult skips removed options', () => {
  eq(pickResult(4, [0, 2], () => 0), 1);
  eq(pickResult(4, [0, 2], (n) => n - 1), 3);
  eq(pickResult(2, [0, 1], () => 0), -1);
  eq(remaining(3, [1]), [0, 2]);
});

test('wheel: state and history are cleaned', () => {
  eq(stateFrom({ h: [0, 9, 1.5, 2], g: [1, 1, 7] }, 4, true), { history: [0, 2], gone: [1] });
  eq(stateFrom({ h: [0], g: [1] }, 4, false), { history: [0], gone: [] });
  eq(pushHistory([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 3).length, 10);
});

test('wheel: options, problems and summary', () => {
  eq(cleanOptions([' a ', '', 'b']), ['a', 'b']);
  eq(problems({ o: ['a'] }), ['few']);
  eq(problems({ o: ['a', 'b'] }), []);
  eq(shortText('abcdefghijklmnop'), 'abcdefghijk…');
  eq(summaryText({ o: ['Sing a song', 'x'] }, { h: [0] }), 'Sing a song');
  eq(summaryText({ o: ['Sing a song!!', 'x'] }, { h: [0] }), 'Sing a song…');
  eq(summaryText({ o: ['a', 'b'] }, null), '');
});

test('wheel: module contract', () => {
  eq(wheel.type, 'wheel');
  eq(wheel.blank(), { o: [] });
  eq(wheel.validate({ o: ['a'] }).length, 1);
  eq(wheel.validate({ o: ['a', 'b'] }), []);
  eq(wheel.summary({ o: ['a', 'b'] }, null), '');
});

test('wheel: slice labels wrap by word, cut with an ellipsis, and fit their slice', () => {
  eq(wrapLabel('Pick the next song', 9, 2), ['Pick the', 'next song']);
  eq(wrapLabel('Pick the next song please', 9, 2), ['Pick the', 'next son…']);
  eq(wrapLabel('Alexandra', 5, 1), ['Alex…']);
  eq(wrapLabel('Sing a song', 12, 3), ['Sing a song']);
  for (const n of [2, 6, 12, 24]) {
    const fit = labelLayout(n, 100);
    const halfWidth = (fit.chars * fit.size * 0.56) / 2;
    const halfHeight = (fit.lines * fit.size * 1.1) / 2;
    // The label's box stays inside the slice's inner circle, so turning never pushes it out.
    eq(Math.hypot(halfWidth, halfHeight) <= (100 - fit.r) + 0.01, true, `${n} slices`);
  }
});
