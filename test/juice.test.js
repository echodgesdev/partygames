import { test, eq } from './harness.js';
import { JUICE } from '../js/data/juice.js';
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
