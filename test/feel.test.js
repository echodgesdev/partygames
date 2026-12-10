import { test, eq } from './harness.js';
import { HAPTICS, countUp, wait } from '../js/core/feel.js';
import { SOUND_KINDS, playSound } from '../js/core/sound.js';
import { feel, soundOn, setSoundOn } from '../js/data/juice.js';

test('feel: every haptic kind has a sound and the reverse', () => {
  eq(Object.keys(HAPTICS).sort(), [...SOUND_KINDS].sort());
});

test('feel: countUp lands on the final value', async () => {
  const el = { textContent: '' };
  await countUp(el, 42, { format: (n) => `${n} pts`, ms: 10 });
  eq(el.textContent, '42 pts');
});

test('feel: wait resolves early when aborted', async () => {
  const ctl = new AbortController();
  const done = wait(10000, ctl.signal);
  ctl.abort();
  await done;
  eq(true, true);
});

test('feel: sound preference defaults off and round-trips; calls never throw', () => {
  eq(soundOn(), false);
  setSoundOn(true);
  eq(soundOn(), true);
  setSoundOn(false);
  eq(soundOn(), false);
  for (const kind of SOUND_KINDS) {
    feel(kind);
    playSound(kind);
  }
});
