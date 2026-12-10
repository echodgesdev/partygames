import { test, eq } from './harness.js';
import { JUICE, TRANSITIONS, customJuice, transitionOf } from '../js/data/juice.js';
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
  const { glyphs, ...motion } = customJuice({ emoji: ['🦄', '🌈'], burst: n('ocean') });
  const { glyphs: oceanGlyphs, ...ocean } = JUICE.ocean;
  eq(motion, ocean, 'Float borrows Ocean: its motion, count, sizes and timing');
  eq(glyphs, ['🦄', '🌈', '🦄', '🌈'], 'the party emoji in place of the bubbles and fish');
  eq(customJuice({ emoji: ['🦄'], burst: n('disco') }).look, undefined, 'no tint or bubble look on emoji');
  eq(customJuice({ emoji: ['🦄', '🌈', '🎶'], burst: n('fiesta') }).glyphs, ['🦄', '🌈', '🎶', null, null, null], 'every emoji shows, paper pieces kept (Cannon)');
  eq(customJuice({ emoji: [], burst: n('ocean') }), JUICE.ocean, 'no emoji: the theme as it is');
  eq(customJuice({ emoji: ['🦄'], burst: 15 }).glyphs, ['🦄', null, null], 'the Custom theme itself is not borrowable');
  eq(customJuice({ emoji: ['🦄'], burst: 31 }).glyphs, ['🦄', null, null], 'an unknown number falls back to Fall');
});

test('juice: six transitions, one per motion; older explosion numbers map onto them', () => {
  eq(TRANSITIONS.map(([, motion]) => motion), ['fall', 'sway', 'rise', 'burst', 'pop', 'cannon']);
  eq(TRANSITIONS.every(([b, motion]) => b === 0 || JUICE[THEMES[b - 1].id].motion === motion), true, 'each borrows a theme with that motion');
  eq(['midnight', 'confetti', 'candy'].map((id) => transitionOf(n(id))), [0, 0, 0], 'falling themes are Fall');
  eq(['tiki', 'lodge', 'wedding'].map((id) => transitionOf(n(id))), [n('garden'), n('garden'), n('garden')], 'swaying themes are Sway');
  eq(['spooky', 'champagne'].map((id) => transitionOf(n(id))), [n('ocean'), n('ocean')], 'rising themes are Float');
  eq(transitionOf(n('july4')), n('disco'), 'Independence Day is Burst');
  eq(customJuice({ emoji: ['🦄'], burst: n('spooky') }), customJuice({ emoji: ['🦄'], burst: n('ocean') }), 'an old Spooky code plays Float');
});

function n(id) {
  return THEMES.findIndex((t) => t.id === id) + 1;
}
