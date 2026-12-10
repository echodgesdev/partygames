import { test, eq } from './harness.js';
import { BURSTS, JUICE, customJuice } from '../js/data/juice.js';
import { THEMES } from '../js/data/theme.js';

const MOTIONS = ['fall', 'sway', 'rise', 'burst', 'pop', 'cannon'];

test('juice: every theme has its own celebration, and nothing extra', () => {
  eq(Object.keys(JUICE).sort(), THEMES.map((t) => t.id).sort());
});

test('juice: each celebration uses a known motion and sane ranges', () => {
  for (const [id, juice] of Object.entries(JUICE)) {
    eq(MOTIONS.includes(juice.motion), true, `${id} motion`);
    for (const key of ['size', 'duration']) {
      if (juice[key]) eq(juice[key][0] <= juice[key][1], true, `${id} ${key}`);
    }
    if (juice.count) eq(juice.count > 0 && juice.count <= 60, true, `${id} count`);
  }
});

test('juice: a custom party celebrates with its own emoji', () => {
  eq(customJuice({ emoji: ['🦄', '🌈'] }).glyphs, ['🦄', '🌈', null, null]);
  eq(customJuice(null), JUICE.custom);
  eq(customJuice({ emoji: [] }), JUICE.custom);
  const { glyphs, ...motion } = customJuice({ emoji: ['🦄', '🌈'], burst: 5 });
  const { glyphs: spookyGlyphs, ...spooky } = JUICE.spooky;
  eq(motion, spooky, 'explosion 5 borrows theme 4 (Spooky): its motion, count, sizes and timing');
  eq(glyphs, ['🦄', '🌈', '🦄', '🌈'], 'the party emoji in place of the bats and ghosts');
  eq(customJuice({ emoji: ['🦄'], burst: 2 }).glyphs, ['🦄', null], 'a paper-only theme (Confetti) mixes the emoji in');
  eq(customJuice({ emoji: ['🦄'], burst: 9 }).look, undefined, 'no tint or bubble look on emoji (Champagne)');
  eq(customJuice({ emoji: ['🦄', '🌈', '🎶'], burst: 10 }).glyphs, ['🦄', '🌈', '🎶', null, null, null], 'every emoji shows, paper pieces kept (Fiesta)');
  eq(customJuice({ emoji: [], burst: 5 }), JUICE.spooky, 'no emoji: the theme as it is');
  eq(customJuice({ emoji: ['🦄'], burst: 15 }).glyphs, ['🦄', null, null], 'the Custom theme itself is not borrowable');
  eq(customJuice({ emoji: ['🦄'], burst: 31 }).glyphs, ['🦄', null, null], 'an unknown theme falls back to the emoji');
  eq(BURSTS.length, 14, 'every built-in theme');
});
