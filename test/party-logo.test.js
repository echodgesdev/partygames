import { test, eq } from './harness.js';
import {
  FONT_LOOKS,
  LOGOS,
  ORNAMENTS,
  SIZES,
  WRAP_AT,
  cssColor,
  cssFill,
  cssFilter,
  fitSize,
  lineEms,
  logoEms,
  logoHeights,
  logoName,
  logoSpec,
  resolveFont,
  sideEms,
  splitName,
} from '../js/components/party-logo.js';
import { THEMES } from '../js/data/theme.js';
import { FONTS } from '../js/data/custom-theme.js';

const TOKEN = /^[a-z][a-z0-9-]*(\/\d{1,3}\/([a-z][a-z0-9-]*))?$/;

function ornaments(spec) {
  return [...(spec.above ?? []), ...(spec.sides ?? []), ...(spec.below ?? []), ...(spec.rule ? [spec.rule] : [])];
}

test('party-logo: one design per theme, and nothing extra', () => {
  eq(Object.keys(LOGOS).sort(), THEMES.map((t) => t.id).sort());
  eq(Object.keys(LOGOS).length, THEMES.length);
});

test('party-logo: every design is complete', () => {
  for (const [id, spec] of Object.entries(LOGOS)) {
    eq(typeof spec.font === 'string' && spec.font.length > 0, true, `${id} font`);
    eq(spec.weight >= 300 && spec.weight <= 700, true, `${id} weight (Fredoka tops out at 700)`);
    eq(typeof spec.upper, 'boolean', `${id} upper`);
    eq(spec.track >= 0 && spec.track < 0.3, true, `${id} track`);
    eq(spec.charEm > 0.4 && spec.charEm < 0.9, true, `${id} charEm`);
    eq(spec.lh >= 1 && spec.lh <= 1.4, true, `${id} lh`);
    const fills = spec.fill.stripes ?? spec.fill;
    eq(fills.length >= 1 && fills.every((c) => TOKEN.test(c)), true, `${id} fill`);
    for (const c of [spec.glow?.color, spec.drop?.color, spec.stroke?.color, spec.tagline.color].filter(Boolean)) eq(TOKEN.test(c), true, `${id} colour ${c}`);
    eq(Boolean(spec.tagline.font) && spec.tagline.weight <= 700, true, `${id} tagline`);
    if (spec.sides) eq(spec.sides.length, 2, `${id} sides`);
    eq(ornaments(spec).length > 0, true, `${id} has ornaments`);
    for (const o of ornaments(spec)) {
      eq(o.size > 0 && o.size <= 1, true, `${id} ornament size`);
      if (!o.glyph) {
        eq(Boolean(ORNAMENTS[o.path]), true, `${id} ornament ${o.path}`);
        eq(TOKEN.test(o.color), true, `${id} ornament colour`);
      }
    }
  }
});

test('party-logo: ornament paths are fill or a stroke width', () => {
  for (const [name, parts] of Object.entries(ORNAMENTS)) {
    for (const [d, mode] of parts) {
      eq(/^M[\d.\sMmLlHhVvCcSsQqTtAaZz,-]+$/.test(d), true, `${name} path`);
      eq(mode === 'fill' || (mode > 0 && mode < 4), true, `${name} mode`);
    }
  }
});

test('party-logo: unknown theme falls back; empty name gets a fallback', () => {
  eq(logoSpec('nope'), LOGOS.midnight);
  eq(logoName({ name: '  Ann\'s 40th ' }), 'Ann\'s 40th');
  eq(logoName({ name: '   ' }), 'Our party');
  eq(logoName(null), 'Our party');
});

test('party-logo: short names stay on one line, long ones split near the middle', () => {
  eq(splitName('Ann\'s 40th'), ['Ann\'s 40th']);
  eq(splitName('Office Christmas Party'), ['Office', 'Christmas Party']);
  eq(splitName('Ed & Chris\'s Christmas Party'), ['Ed & Chris\'s', 'Christmas Party']);
  eq(splitName('Supercalifragilistic'), ['Supercalifragilistic']);
  eq(splitName('  Big   Summer   Bash  '), ['Big Summer', 'Bash']);
  eq(splitName('x'.repeat(WRAP_AT)), ['x'.repeat(WRAP_AT)]);
});

test('party-logo: widths in em grow with letters, tracking and side ornaments', () => {
  const spec = { charEm: 0.5, track: 0.1, sides: [{ size: 0.5 }, { size: 0.7 }] };
  eq(lineEms('abcd', spec), 4 * 0.5 + 3 * 0.1);
  eq(lineEms('', spec), 0);
  eq(sideEms(spec), 0.5 + 0.7 + 0.4);
  eq(sideEms({}), 0);
  eq(logoEms(['ab', 'abcd'], spec), lineEms('abcd', spec) + sideEms(spec));
});

test('party-logo: heights add the ornament rows and the lines', () => {
  const spec = { lh: 1.2, above: [{ size: 0.3 }, { size: 0.5 }], rule: { size: 0.2 } };
  const h = logoHeights(spec, 2);
  eq(Number(h.above.toFixed(2)), 0.62);
  eq(Number(h.name.toFixed(2)), 2.4);
  eq(Number(h.below.toFixed(2)), 0.32);
  eq(Number(h.total.toFixed(2)), 3.34);
  eq(logoHeights({ lh: 1 }, 1).total, 1);
});

test('party-logo: fitSize is limited by width, height or the cap', () => {
  const spec = { lh: 1, sides: [{ size: 0.4 }, { size: 0.4 }] };
  // across = 4 + 0.4 + 0.4 + 0.4 = 5.2 em; down = 1 em
  eq(Number(fitSize({ width: 520, height: 1000, widths: [4], spec, lineCount: 1 }).toFixed(2)), 100);
  eq(Number(fitSize({ width: 5200, height: 80, widths: [4], spec, lineCount: 1 }).toFixed(2)), 80);
  eq(Number(fitSize({ width: 5200, height: 80, widths: [4], spec, lineCount: 1, dateEm: 0.6 }).toFixed(2)), 50);
  eq(fitSize({ width: 5200, height: 5000, widths: [4], spec, lineCount: 1, max: 60 }), 60);
  eq(fitSize({ width: 520, height: 1000, widths: [2, 4], spec, lineCount: 2 }) <= 100, true);
});

test('party-logo: every design fits a 40-character name across a 375 px phone', () => {
  const name = 'The Hodges Family Christmas Eve Party 26';
  for (const [id, spec] of Object.entries(LOGOS)) {
    const lines = splitName(spec.upper ? name.toUpperCase() : name);
    eq(lines.length, 2, `${id} wraps`);
    const px = Math.min(SIZES.lg, 343 / logoEms(lines, spec));
    eq(px >= 16, true, `${id} stays readable (${px.toFixed(1)} px)`);
  }
});

test('party-logo: CSS built only from tokens', () => {
  eq(cssColor('accent'), 'var(--accent)');
  eq(cssColor('accent/40/transparent'), 'color-mix(in srgb, var(--accent) 40%, transparent)');
  eq(cssColor('accent/40/bg'), 'color-mix(in srgb, var(--accent) 40%, var(--bg))');
  eq(cssFill({ fill: ['fg'] }), 'linear-gradient(180deg, var(--fg), var(--fg))');
  eq(cssFill({ fill: ['a', 'b'], angle: 90 }), 'linear-gradient(90deg, var(--a), var(--b))');
  eq(cssFill({ fill: { stripes: ['a', 'b'] } }).startsWith('repeating-linear-gradient(135deg, var(--a) 0'), true);
  eq(cssFilter({}), 'none');
  eq(cssFilter({ drop: { color: 'a', x: 0, y: 0.1 }, glow: { color: 'b', blur: 0.3 } }), 'drop-shadow(0em 0.1em 0 var(--a)) drop-shadow(0 0 0.3em var(--b))');
  for (const spec of Object.values(LOGOS)) eq(/#|rgba?\(/.test(cssFill(spec) + cssFilter(spec)), false);
});

test('party-logo: canvas font stacks resolve token fonts', () => {
  const read = (name) => ({ '--display': 'Fredoka, sans-serif' }[name] ?? '');
  eq(resolveFont('var(--display)', read), 'Fredoka, sans-serif');
  eq(resolveFont('Didot, var(--serif)', read), 'Didot, sans-serif');
  eq(resolveFont('"Segoe Script", cursive', read), '"Segoe Script", cursive');
});

test('party-logo: a custom style swaps in its font and emoji', () => {
  const style = (emoji, font = 0) => ({ bg: '000000', main: 'ffffff', second: '888888', font, emoji });
  const glyphs = (row) => row?.map((o) => o.glyph);
  const one = logoSpec('custom', style(['🦄']));
  eq([glyphs(one.above), glyphs(one.sides), glyphs(one.below)], [undefined, ['🦄', '🦄'], undefined], 'one: both sides');
  const two = logoSpec('custom', style(['🦄', '🌈']));
  eq([glyphs(two.above), glyphs(two.sides)], [['🦄'], ['🌈', '🌈']], 'two: first above');
  const three = logoSpec('custom', style(['🦄', '🌈', '⭐']));
  eq([glyphs(three.above), glyphs(three.sides)], [['🦄'], ['🌈', '⭐']], 'three: the others as sides');
  const four = logoSpec('custom', style(['🦄', '🌈', '⭐', '🎈']));
  eq([glyphs(four.above), glyphs(four.sides), glyphs(four.below)], [['🦄'], ['🌈', '⭐'], ['🎈']], 'four: the last below');
  FONTS.forEach((font, i) => {
    const spec = logoSpec('custom', style(['🎉'], i));
    eq([spec.font, spec.charEm], [font.stack, FONT_LOOKS[font.id].charEm], font.id);
  });
  eq(logoSpec('custom'), LOGOS.custom, 'no style: the base design');
  eq(logoSpec('tiki', style(['🦄'])), LOGOS.tiki, 'other themes ignore a style');
});

test('party-logo: every custom font fits a 40-character name across a 375 px phone', () => {
  const name = 'The Hodges Family Christmas Eve Party 26';
  for (const [id, look] of Object.entries(FONT_LOOKS)) {
    eq(FONTS.some((f) => f.id === id), true, `${id} is a font`);
    eq(look.weight <= 700 && look.charEm > 0.4 && look.charEm < 0.9 && look.lh >= 1 && look.lh <= 1.4, true, `${id} look`);
    const spec = logoSpec('custom', { bg: '000000', main: 'ffffff', second: '888888', font: FONTS.findIndex((f) => f.id === id), emoji: ['🎉', '✨', '🎈'] });
    const lines = splitName(spec.upper ? name.toUpperCase() : name);
    const px = Math.min(SIZES.lg, 343 / logoEms(lines, spec));
    eq(px >= 16, true, `${id} stays readable (${px.toFixed(1)} px)`);
  }
  eq(Object.keys(FONT_LOOKS).length, FONTS.length);
});
