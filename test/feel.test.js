import { test, eq } from './harness.js';
import { HAPTICS, countUp, wait } from '../js/core/feel.js';
import { SOUND_KINDS, SOUND_PACKS, playSound, soundRecipe } from '../js/core/sound.js';
import { THEME_SOUNDS, feel, soundOn, setSoundOn, soundPackFor } from '../js/data/juice.js';
import { THEMES } from '../js/data/theme.js';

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
    for (const pack of SOUND_PACKS) playSound(kind, pack);
  }
});

test('feel: eight sound packs, each makes every sound; every theme has one', () => {
  eq(SOUND_PACKS, ['classic', 'sparkle', 'retro', 'marimba', 'spooky', 'jingle', 'bubbly', 'fanfare'], 'order is permanent (Custom stores the index)');
  eq(SOUND_PACKS.every((pack) => SOUND_KINDS.every((kind) => typeof soundRecipe(pack, kind) === 'function')), true);
  eq(THEMES.every((t) => SOUND_PACKS.includes(THEME_SOUNDS[t.id])), true, 'every theme names a pack');
  eq(SOUND_PACKS.every((pack) => Object.values(THEME_SOUNDS).includes(pack)), true, 'every pack is some theme\'s');
  eq([soundPackFor('spooky'), soundPackFor('july4'), soundPackFor('custom', { sound: 6 }), soundPackFor('custom', null), soundPackFor(undefined)],
    ['spooky', 'fanfare', 'bubbly', 'classic', 'classic'], 'a theme, a custom pick, and fallbacks');
});
