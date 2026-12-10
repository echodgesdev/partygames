// The party name dressed up as a logo: one canned design per theme, drawn from the LOGOS table
// as HTML (partyLogo) or on a canvas (drawPartyLogo). Colours are theme tokens only.
import { canvas, div, span } from '../core/dom.js';
import { svg } from '../core/svg.js';
import { DIDONE, FONTS, SCRIPT } from '../data/custom-theme.js';
import { CUSTOM_THEME, THEMES, activeStyle, paintTheme, styleOf } from '../data/theme.js';
import { formatPartyDate } from './parties-logic.js';

const STR = { fallback: 'Our party' };

const EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

export const SIZES = Object.freeze({ sm: 22, md: 34, lg: 54 });
const DATE_PX = Object.freeze({ sm: 11, md: 13, lg: 16 });
export const WRAP_AT = 14; // names longer than this (with a space) go on two lines
const SIDE_GAP = 0.2; // em between a side ornament and the name
const ROW_GAP = 0.12; // em between the rows
const SPARKLES = 4;
const MEASURE_ROOM = 1.05;
const STRIPE_EM = 0.09; // default candy-stripe width; keep the two stripe colours close in brightness so letters stay readable

const f1 = (n) => Number(n.toFixed(2));

function laurelLeaves() {
  const P = [[17, 22.5], [6, 18], [8, 2]];
  const at = (t) => [0, 1].map((k) => (1 - t) ** 2 * P[0][k] + 2 * (1 - t) * t * P[1][k] + t * t * P[2][k]);
  const tangent = (t) => [0, 1].map((k) => 2 * (1 - t) * (P[1][k] - P[0][k]) + 2 * t * (P[2][k] - P[1][k]));
  const leaf = ([bx, by], [ux, uy], turn, len, w) => {
    const dx = ux * Math.cos(turn) - uy * Math.sin(turn);
    const dy = ux * Math.sin(turn) + uy * Math.cos(turn);
    const [ex, ey] = [bx + dx * len, by + dy * len];
    const [mx, my] = [bx + (dx * len) / 2, by + (dy * len) / 2];
    const [nx, ny] = [-dy * w, dx * w];
    return `M${f1(bx)} ${f1(by)}Q${f1(mx + nx)} ${f1(my + ny)} ${f1(ex)} ${f1(ey)}Q${f1(mx - nx)} ${f1(my - ny)} ${f1(bx)} ${f1(by)}Z`;
  };
  let d = '';
  for (const t of [0.16, 0.34, 0.52, 0.7, 0.86]) {
    const [tx, ty] = tangent(t);
    const len = Math.hypot(tx, ty);
    const u = [tx / len, ty / len];
    d += leaf(at(t), u, -0.8, 4.2, 1.3) + leaf(at(t), u, 0.8, 4.2, 1.3);
  }
  const [tx, ty] = tangent(1);
  const len = Math.hypot(tx, ty);
  return d + leaf(at(0.97), [tx / len, ty / len], 0, 3.6, 1.2);
}

// Hand-drawn 24×24 ornaments: [[path, 'fill' | stroke width]].
export const ORNAMENTS = Object.freeze({
  sparkle: [['M12 0C13 6.5 17.5 11 24 12C17.5 13 13 17.5 12 24C11 17.5 6.5 13 0 12C6.5 11 11 6.5 12 0Z', 'fill']],
  star: [['M12 1.5l3.1 6.9 7.4.7-5.6 5 1.7 7.4L12 17.6l-6.6 3.9 1.7-7.4-5.6-5 7.4-.7Z', 'fill']],
  heart: [['M12 21.5S3 15.8 3 9.6C3 6.4 5.4 4.3 8.2 4.3c1.7 0 3 .9 3.8 2.1.8-1.2 2.1-2.1 3.8-2.1 2.8 0 5.2 2.1 5.2 5.3 0 6.2-9 11.9-9 11.9Z', 'fill']],
  moon: [['M14.5 2.5a9.5 9.5 0 1 0 7 15.8A8 8 0 0 1 14.5 2.5Z', 'fill']],
  dot: [['M12 7a5 5 0 1 1 0 10a5 5 0 1 1 0-10Z', 'fill']],
  diamond: [['M12 4l6 8-6 8-6-8Z', 'fill']],
  pixel: [['M10 1h4v6h-4ZM10 17h4v6h-4ZM1 10h6v4H1ZM17 10h6v4h-6ZM7 7h10v10H7Z', 'fill']],
  wave: [['M1 13c2.6-4.5 5.2-4.5 7.6 0s5 4.5 7.4 0 5-4.5 7.6 0', 2.2]],
  snowflake: [['M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10M9 3.6l3 2.6 3-2.6M9 20.4l3-2.6 3 2.6M3.4 10.6l3.6-.9-1-3.6M20.6 13.4l-3.6.9 1 3.6M3.4 13.4l3.6.9-1 3.6M20.6 10.6l-3.6-.9 1-3.6', 1.5]],
  rings: [
    ['M14.6 15a5.6 5.6 0 1 1-11.2 0a5.6 5.6 0 1 1 11.2 0ZM20.6 15a5.6 5.6 0 1 1-11.2 0a5.6 5.6 0 1 1 11.2 0Z', 1.5],
    ['M9 9 7 6.6 8.2 5h1.6L11 6.6Z', 'fill'],
  ],
  laurel: [['M17 22.5Q6 18 8 2', 1.1], [laurelLeaves(), 'fill']],
});

// One logo design per theme id. Colours are token names ('accent'), or 'a/40/b' for
// color-mix(in srgb, var(--a) 40%, var(--b)) ('transparent' allowed as b).
// fill: [colour, ...] (one = solid, more = gradient at angle) or { stripes: [a, b], width? (em) }.
// above / below: ornaments in a row; sides: [left, right]; rule: a line-ornament-line divider below.
// An ornament is { glyph } (emoji) or { path, color, flip }; size is em of the name.
// charEm: average glyph width in em, for fitting long names before they are measured.
export const LOGOS = Object.freeze({
  midnight: {
    font: 'var(--display)', weight: 700, upper: false, track: 0.02, charEm: 0.56, lh: 1.08,
    fill: ['fg', 'fg', 'accent'], angle: 180,
    glow: { color: 'accent', blur: 0.28 },
    above: [{ path: 'sparkle', color: 'accent-2', size: 0.3 }, { path: 'moon', color: 'accent-2', size: 0.5 }, { path: 'sparkle', color: 'accent-2', size: 0.3 }],
    sides: [{ path: 'sparkle', color: 'accent', size: 0.5 }, { path: 'sparkle', color: 'accent', size: 0.5 }],
    tagline: { font: 'var(--display)', weight: 600, upper: true, track: 0.16, color: 'muted' },
  },
  confetti: {
    font: 'var(--display)', weight: 700, upper: false, track: 0.02, charEm: 0.56, lh: 1.08,
    fill: ['accent-2', 'accent'], angle: 120,
    drop: { color: 'accent/22/transparent', x: 0.05, y: 0.06 },
    above: [{ glyph: '🎈', size: 0.55 }],
    sides: [{ glyph: '🎉', size: 0.6 }, { glyph: '🎊', size: 0.6 }],
    below: [{ path: 'dot', color: 'accent', size: 0.2 }, { path: 'dot', color: 'accent-2', size: 0.2 }, { path: 'dot', color: 'warn', size: 0.2 }, { path: 'dot', color: 'ok', size: 0.2 }, { path: 'dot', color: 'accent', size: 0.2 }],
    tagline: { font: 'var(--display)', weight: 700, upper: true, track: 0.14, color: 'accent-2' },
  },
  tiki: {
    font: 'var(--display)', weight: 700, upper: true, track: 0.05, charEm: 0.66, lh: 1.04,
    fill: ['accent-2', 'accent'], angle: 180,
    drop: { color: 'nav-bg', x: 0, y: 0.07 },
    above: [{ glyph: '🌺', size: 0.5 }],
    sides: [{ glyph: '🌴', size: 0.7 }, { glyph: '🌴', size: 0.7 }],
    below: [{ path: 'wave', color: 'accent-2/60/transparent', size: 0.36 }, { path: 'wave', color: 'accent-2/60/transparent', size: 0.36 }, { path: 'wave', color: 'accent-2/60/transparent', size: 0.36 }],
    tagline: { font: 'var(--display)', weight: 600, upper: true, track: 0.2, color: 'accent-2' },
  },
  lodge: {
    font: 'var(--serif)', weight: 700, upper: false, track: 0.01, charEm: 0.56, lh: 1.08,
    fill: ['accent-2'],
    drop: { color: 'nav-bg', x: 0, y: 0.05 },
    above: [{ path: 'snowflake', color: 'fg', size: 0.26 }, { path: 'snowflake', color: 'fg', size: 0.4 }, { path: 'snowflake', color: 'fg', size: 0.26 }],
    sides: [{ glyph: '🌲', size: 0.66 }, { glyph: '🌲', size: 0.66 }],
    tagline: { font: 'var(--display)', weight: 600, upper: true, track: 0.18, color: 'muted' },
  },
  spooky: {
    font: 'var(--serif)', weight: 700, upper: true, track: 0.05, charEm: 0.74, lh: 1.04,
    fill: ['warn', 'accent'], angle: 180,
    glow: { color: 'accent-2', blur: 0.32 },
    above: [{ glyph: '🦇', size: 0.36 }, { glyph: '🌕', size: 0.44 }, { glyph: '🦇', size: 0.36 }],
    sides: [{ glyph: '🕸️', size: 0.5 }, { glyph: '🕸️', size: 0.5 }],
    tagline: { font: 'var(--serif)', weight: 700, upper: true, track: 0.22, color: 'muted' },
  },
  disco: {
    font: 'var(--display)', weight: 700, upper: false, track: 0.03, charEm: 0.57, lh: 1.08,
    fill: ['accent-2', 'accent', 'accent-2'], angle: 180,
    glow: { color: 'accent', blur: 0.36 },
    above: [{ glyph: '🪩', size: 0.6 }],
    sides: [{ path: 'sparkle', color: 'accent-2', size: 0.56 }, { path: 'sparkle', color: 'accent-2', size: 0.56 }],
    tagline: { font: 'var(--display)', weight: 700, upper: true, track: 0.22, color: 'accent-2' },
  },
  garden: {
    font: 'var(--serif)', weight: 700, italic: true, upper: false, track: 0.01, charEm: 0.6, lh: 1.1,
    fill: ['accent-2', 'accent'], angle: 180,
    above: [{ glyph: '🦋', size: 0.46 }],
    sides: [{ glyph: '🌸', size: 0.56 }, { glyph: '🌼', size: 0.56 }],
    rule: { path: 'dot', color: 'accent', size: 0.16 },
    tagline: { font: 'var(--display)', weight: 600, upper: true, track: 0.16, color: 'accent-2' },
  },
  arcade: {
    font: 'var(--mono)', weight: 700, upper: true, track: 0.06, charEm: 0.62, lh: 1.08,
    fill: ['accent'],
    drop: { color: 'accent-2', x: 0.07, y: 0.07 },
    glow: { color: 'accent/60/transparent', blur: 0.22 },
    above: [{ glyph: '👾', size: 0.5 }],
    sides: [{ path: 'pixel', color: 'warn', size: 0.48 }, { path: 'pixel', color: 'warn', size: 0.48 }],
    tagline: { font: 'var(--mono)', weight: 700, upper: true, track: 0.2, color: 'accent-2' },
  },
  champagne: {
    font: DIDONE, weight: 700, upper: true, track: 0.08, charEm: 0.74, lh: 1.06,
    fill: ['accent', 'accent/45/warn', 'accent', 'accent/45/warn', 'accent'], angle: 100,
    above: [{ path: 'sparkle', color: 'accent', size: 0.24 }, { path: 'sparkle', color: 'warn', size: 0.36 }, { path: 'sparkle', color: 'accent', size: 0.24 }],
    sides: [{ path: 'star', color: 'accent', size: 0.4 }, { path: 'star', color: 'accent', size: 0.4 }],
    rule: { path: 'diamond', color: 'accent', size: 0.26 },
    tagline: { font: 'var(--serif)', weight: 400, upper: true, track: 0.28, color: 'accent-2' },
  },
  fiesta: {
    font: 'var(--display)', weight: 700, upper: true, track: 0.04, charEm: 0.66, lh: 1.04,
    fill: ['warn', 'accent'], angle: 180,
    drop: { color: 'accent-2', x: 0.06, y: 0.06 },
    above: [{ glyph: '🪅', size: 0.56 }],
    sides: [{ glyph: '🌵', size: 0.62 }, { glyph: '🌶️', size: 0.62 }],
    tagline: { font: 'var(--display)', weight: 700, upper: true, track: 0.2, color: 'accent-2' },
  },
  ocean: {
    font: 'var(--display)', weight: 700, upper: false, track: 0.02, charEm: 0.56, lh: 1.08,
    fill: ['accent', 'ok'], angle: 180,
    drop: { color: 'accent/20/transparent', x: 0, y: 0.06 },
    above: [{ glyph: '🌊', size: 0.5 }],
    sides: [{ glyph: '🐚', size: 0.58 }, { glyph: '🐠', size: 0.58 }],
    below: [{ path: 'wave', color: 'accent/45/transparent', size: 0.36 }, { path: 'wave', color: 'accent/45/transparent', size: 0.36 }, { path: 'wave', color: 'accent/45/transparent', size: 0.36 }],
    tagline: { font: 'var(--display)', weight: 600, upper: true, track: 0.16, color: 'muted' },
  },
  candy: {
    font: 'var(--display)', weight: 700, upper: false, track: 0.03, charEm: 0.57, lh: 1.08,
    fill: { stripes: ['accent/85/fg', 'accent/68/surface'], width: 0.14 },
    stroke: { color: 'accent/55/fg', width: 0.035 },
    drop: { color: 'fg/22/transparent', x: 0, y: 0.06 },
    above: [{ glyph: '🍬', size: 0.48 }],
    sides: [{ glyph: '🍭', size: 0.62 }, { glyph: '🍭', size: 0.62 }],
    tagline: { font: 'var(--display)', weight: 700, upper: true, track: 0.16, color: 'accent-2' },
  },
  wedding: {
    font: SCRIPT, weight: 400, upper: false, track: 0, charEm: 0.62, lh: 1.3,
    fill: ['accent/75/fg', 'accent/80/warn', 'accent/75/fg'], angle: 100,
    stroke: { color: 'accent/70/fg', width: 0.025 }, // script faces are thin: a same-colour outline thickens them
    drop: { color: 'accent/18/transparent', x: 0, y: 0.04 },
    above: [{ path: 'rings', color: 'accent', size: 0.64 }],
    sides: [{ path: 'laurel', color: 'accent/80/bg', size: 0.9 }, { path: 'laurel', color: 'accent/80/bg', size: 0.78, flip: true }],
    rule: { path: 'heart', color: 'accent-2', size: 0.2 },
    tagline: { font: 'var(--serif)', weight: 400, upper: true, track: 0.24, color: 'muted' },
  },
  july4: {
    font: 'var(--display)', weight: 700, upper: true, track: 0.04, charEm: 0.62, lh: 1.04,
    fill: ['fg', 'fg', 'fg/82/accent-2'], angle: 180,
    stroke: { color: 'accent', width: 0.04 },
    drop: { color: 'accent-2', x: 0.06, y: 0.06 },
    above: [{ path: 'star', color: 'accent', size: 0.3 }, { path: 'star', color: 'fg', size: 0.44 }, { path: 'star', color: 'accent', size: 0.3 }],
    sides: [{ glyph: '🎆', size: 0.6 }, { glyph: '🎆', size: 0.6 }],
    tagline: { font: 'var(--display)', weight: 700, upper: true, track: 0.2, color: 'muted' },
  },
  // The base of a custom party's logo; logoSpec swaps in the party's font and emoji.
  custom: {
    font: 'var(--display)', weight: 700, upper: false, track: 0.02, charEm: 0.56, lh: 1.08,
    fill: ['accent', 'accent/60/fg'], angle: 180,
    drop: { color: 'accent-2', x: 0.05, y: 0.05 },
    above: [{ glyph: '🎉', size: 0.5 }],
    sides: [{ glyph: '✨', size: 0.56 }, { glyph: '✨', size: 0.56 }],
    tagline: { font: 'var(--display)', weight: 700, upper: true, track: 0.16, color: 'accent' },
  },
});

// How each custom font (FONTS id) sets the name: weight, case, spacing and its average glyph width.
export const FONT_LOOKS = Object.freeze({
  playful: { weight: 700, upper: false, track: 0.02, charEm: 0.56, lh: 1.08 },
  elegant: { weight: 400, upper: false, track: 0, charEm: 0.62, lh: 1.3, stroke: { color: 'accent/80/fg', width: 0.025 } },
  classic: { weight: 700, upper: true, track: 0.08, charEm: 0.74, lh: 1.06 },
  storybook: { weight: 700, italic: true, upper: false, track: 0.01, charEm: 0.6, lh: 1.1 },
  typewriter: { weight: 700, upper: false, track: 0.02, charEm: 0.62, lh: 1.08 },
});
const ABOVE_EM = 0.5;
const SIDE_EM = 0.58;
const BELOW_EM = 0.4;

// --- Pure helpers (tested) -----------------------------------------------------

// The design for a theme id. For 'custom' with a style: the party's font, and its emoji as
// ornaments (one: both sides; two: first above, second both sides; three: first above, the others
// as sides; four: the last goes below).
export function logoSpec(themeId, style) {
  const spec = LOGOS[themeId] ?? LOGOS.midnight;
  if (themeId !== 'custom' || !style) return spec;
  const font = FONTS[style.font] ?? FONTS[0];
  const emoji = style.emoji?.length ? style.emoji : [spec.sides[0].glyph];
  const glyph = (text, size) => ({ glyph: text, size });
  const [first, ...rest] = emoji;
  const sides = emoji.length === 1 ? [first, first] : [rest[0], rest[1] ?? rest[0]];
  return {
    ...spec,
    ...FONT_LOOKS[font.id],
    font: font.stack,
    above: emoji.length > 1 ? [glyph(first, ABOVE_EM)] : undefined,
    sides: sides.map((text) => glyph(text, SIDE_EM)),
    below: emoji.length > 3 ? [glyph(emoji[3], BELOW_EM)] : undefined,
  };
}

export function logoName(party) {
  return String(party?.name ?? '').trim() || STR.fallback;
}

// One line, or two balanced lines split at the space nearest the middle.
export function splitName(name, wrapAt = WRAP_AT) {
  const text = String(name).trim().replace(/\s+/g, ' ');
  if (text.length <= wrapAt || !text.includes(' ')) return [text];
  let best = null;
  for (let i = text.indexOf(' '); i !== -1; i = text.indexOf(' ', i + 1)) {
    const longest = Math.max(i, text.length - i - 1);
    if (!best || longest < best.longest) best = { at: i, longest };
  }
  return [text.slice(0, best.at), text.slice(best.at + 1)];
}

export function lineEms(line, spec) {
  const n = [...line].length;
  return n * spec.charEm + Math.max(0, n - 1) * spec.track;
}

export function sideEms(spec) {
  return spec.sides ? spec.sides[0].size + spec.sides[1].size + 2 * SIDE_GAP : 0;
}

// Width of the widest line plus the side ornaments, in em of the name size.
export function logoEms(lines, spec) {
  return Math.max(...lines.map((line) => lineEms(line, spec))) + sideEms(spec);
}

function rowEms(row) {
  return row?.length ? Math.max(...row.map((o) => o.size)) : 0;
}

// Heights in em of the name size: { above, name, below, total } (gaps included, date not).
export function logoHeights(spec, lineCount) {
  const above = spec.above ? rowEms(spec.above) + ROW_GAP : 0;
  const name = lineCount * spec.lh;
  const below = spec.rule ? spec.rule.size + ROW_GAP : spec.below ? rowEms(spec.below) + ROW_GAP : 0;
  return { above, name, below, total: above + name + below };
}

// The name size in px that fits a box: widths are the measured line widths at 1 px.
// dateEm: the date block's height in em of the name; max caps the size.
export function fitSize({ width, height, widths, spec, lineCount, dateEm = 0, max = Infinity }) {
  const across = Math.max(...widths) + sideEms(spec);
  const down = logoHeights(spec, lineCount).total + dateEm;
  return Math.max(0, Math.min(max, width / across, height / down));
}

// color 'accent' -> var(--accent); 'accent/40/bg' -> color-mix(...).
export function cssColor(token) {
  const [a, pct, b] = token.split('/');
  const v = (name) => (name === 'transparent' ? name : `var(--${name})`);
  return pct ? `color-mix(in srgb, ${v(a)} ${pct}%, ${v(b)})` : v(a);
}

export function cssFill(spec) {
  const fill = spec.fill;
  if (fill.stripes) {
    const [a, b] = fill.stripes.map(cssColor);
    const w = fill.width ?? STRIPE_EM;
    return `repeating-linear-gradient(135deg, ${a} 0 ${w}em, ${b} ${w}em ${w * 2}em)`;
  }
  const stops = fill.map(cssColor);
  return `linear-gradient(${spec.angle ?? 180}deg, ${(stops.length === 1 ? [stops[0], stops[0]] : stops).join(', ')})`;
}

export function cssFilter(spec) {
  const parts = [];
  if (spec.drop) parts.push(`drop-shadow(${spec.drop.x}em ${spec.drop.y}em 0 ${cssColor(spec.drop.color)})`);
  if (spec.glow) parts.push(`drop-shadow(0 0 ${spec.glow.blur}em ${cssColor(spec.glow.color)})`);
  return parts.join(' ') || 'none';
}

// Replaces var(--x) in a font stack with the value read(name) returns (for canvas fonts).
export function resolveFont(stack, read) {
  return stack.replace(/var\(--([\w-]+)\)/g, (_, name) => read(`--${name}`) || 'sans-serif');
}

// --- HTML ----------------------------------------------------------------------

function ornamentNode(o, cls) {
  if (o.glyph) {
    const node = span(`party-logo-orn party-logo-glyph ${cls}`, o.glyph);
    node.style.setProperty('--orn', `${o.size}em`);
    return node;
  }
  const art = svg('svg', { class: `party-logo-orn ${cls}`, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
  const g = svg('g', o.flip ? { transform: 'translate(24 0) scale(-1 1)' } : {});
  for (const [d, mode] of ORNAMENTS[o.path]) {
    g.append(svg('path', mode === 'fill'
      ? { d, fill: 'currentColor' }
      : { d, fill: 'none', stroke: 'currentColor', 'stroke-width': mode, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  }
  art.append(g);
  art.style.setProperty('--orn', `${o.size}em`);
  art.style.color = cssColor(o.color);
  return art;
}

function ornamentRow(list, className) {
  const row = div({ class: className, 'aria-hidden': 'true' });
  row.append(...list.map((o) => ornamentNode(o, '')));
  return row;
}

function ruleRow(o) {
  const row = div({ class: 'party-logo-rule', 'aria-hidden': 'true' });
  row.style.color = cssColor(o.color);
  row.append(span('party-logo-line-rule'), ornamentNode(o, ''), span('party-logo-line-rule'));
  return row;
}

let ruler = null;

// The widest line in em, measured with the real font where a canvas is available (the
// estimate from charEm otherwise), plus a little room for fonts still loading.
function measuredEms(lines, spec) {
  try {
    ruler ??= canvas().getContext('2d');
    const root = getComputedStyle(document.documentElement);
    ruler.font = fontString(spec, 100, resolveFont(spec.font, (name) => root.getPropertyValue(name).trim()));
    setTracking(ruler, spec.track, 100);
    return Math.max(...lines.map((line) => ruler.measureText(spec.upper ? line.toUpperCase() : line).width / 100)) * MEASURE_ROOM + sideEms(spec);
  } catch {
    return logoEms(lines, spec);
  }
}

// party: { name, theme (index), date, style (custom theme) }. options: size 'sm' | 'md' | 'lg', date: show
// the date line, animate: twinkles, a shimmer and a slow breathe. The visible name is the accessible text;
// ornaments are hidden from screen readers.
export function partyLogo(party, { size = 'md', date = false, animate = false } = {}) {
  const index = THEMES[party?.theme] ? party.theme : 0;
  const theme = THEMES[index];
  const spec = logoSpec(theme.id, styleOf(index, party?.style));
  const name = logoName(party);
  const lines = splitName(name);
  const box = div({ class: 'party-logo', 'data-logo': theme.id, 'data-size': SIZES[size] ? size : 'md' });
  if (animate) box.dataset.animate = 'true';
  const props = {
    '--logo-ems': f1(measuredEms(lines, spec)),
    '--logo-font': spec.font,
    '--logo-weight': spec.weight,
    '--logo-style': spec.italic ? 'italic' : 'normal',
    '--logo-case': spec.upper ? 'uppercase' : 'none',
    '--logo-track': `${spec.track}em`,
    '--logo-lh': spec.lh,
    '--logo-fill': cssFill(spec),
    '--logo-filter': cssFilter(spec),
    '--logo-stroke': spec.stroke ? `${spec.stroke.width}em ${cssColor(spec.stroke.color)}` : '0 transparent',
    '--logo-tag-font': spec.tagline.font,
    '--logo-tag-weight': spec.tagline.weight,
    '--logo-tag-case': spec.tagline.upper ? 'uppercase' : 'none',
    '--logo-tag-track': `${spec.tagline.track}em`,
    '--logo-tag-color': cssColor(spec.tagline.color),
  };
  for (const [key, value] of Object.entries(props)) box.style.setProperty(key, String(value));

  if (spec.above) box.append(ornamentRow(spec.above, 'party-logo-above'));
  const row = div('party-logo-row');
  const title = span('party-logo-name');
  title.append(...lines.map((line) => span('party-logo-line', line)));
  if (spec.sides) {
    row.append(ornamentNode(spec.sides[0], 'party-logo-side'), title, ornamentNode(spec.sides[1], 'party-logo-side'));
    for (const node of row.querySelectorAll('.party-logo-side')) node.setAttribute('aria-hidden', 'true');
  } else {
    row.append(title);
  }
  if (animate) {
    for (let i = 0; i < SPARKLES; i++) row.append(span({ class: 'party-logo-twinkle', 'aria-hidden': 'true' }, '✦'));
  }
  box.append(row);
  if (spec.rule) box.append(ruleRow(spec.rule));
  else if (spec.below) box.append(ornamentRow(spec.below, 'party-logo-below'));
  const when = date ? formatPartyDate(party?.date) : '';
  if (when) box.append(div('party-logo-date', when));
  return box;
}

// --- Canvas --------------------------------------------------------------------

function themeOf(theme) {
  if (typeof theme === 'string') return THEMES.find((t) => t.id === theme) ?? THEMES[0];
  if (Number.isInteger(theme)) return THEMES[theme] ?? THEMES[0];
  const id = document.documentElement.dataset.theme;
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

// The custom style to draw with: the one given, else (drawing the page's own theme) the page's, else the default.
function styleFor(t, style, fromPage) {
  return t.id === 'custom' ? styleOf(CUSTOM_THEME, style ?? (fromPage ? activeStyle() : null)) : null;
}

// Reads the theme's tokens through a hidden element carrying data-theme (and a custom style's tokens), so any theme can be drawn.
function tokenReader(themeId, custom) {
  const host = div({ 'aria-hidden': 'true', class: 'party-logo-probe' });
  paintTheme(host, THEMES.findIndex((t) => t.id === themeId), custom);
  const probe = span(null);
  host.append(probe);
  document.body.append(host);
  const style = getComputedStyle(host);
  const cache = new Map();
  return {
    color(token) {
      if (!cache.has(token)) {
        probe.style.color = cssColor(token);
        cache.set(token, getComputedStyle(probe).color);
      }
      return cache.get(token);
    },
    font: (stack) => resolveFont(stack, (name) => style.getPropertyValue(name).trim()),
    done: () => host.remove(),
  };
}

function fontString(spec, px, family) {
  return `${spec.italic ? 'italic ' : ''}${spec.weight} ${px}px ${family}`;
}

// Waits until the logo's fonts for a theme (and custom style) can be drawn on a canvas.
export async function logoFontsReady(theme, style) {
  const t = themeOf(theme);
  const custom = styleFor(t, style, theme === undefined);
  const spec = logoSpec(t.id, custom);
  const tokens = tokenReader(t.id, custom);
  try {
    await Promise.all([
      document.fonts?.load(fontString(spec, 40, tokens.font(spec.font))),
      document.fonts?.load(`${spec.tagline.weight} 16px ${tokens.font(spec.tagline.font)}`),
    ]);
    await document.fonts?.ready;
  } catch {
    // Falls back to the next font in the stack.
  } finally {
    tokens.done();
  }
}

function setTracking(pen, em, px) {
  if ('letterSpacing' in pen) pen.letterSpacing = `${f1(em * px)}px`;
}

function drawOrnament(pen, o, cx, cy, px, tokens) {
  const s = o.size * px;
  if (o.glyph) {
    pen.save();
    pen.font = `${s * 0.9}px ${EMOJI}`;
    pen.fillStyle = tokens.color('fg'); // colour emoji ignore the colour but not its alpha
    setTracking(pen, 0, 0);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText(o.glyph, cx, cy);
    pen.restore();
    return;
  }
  pen.save();
  pen.translate(cx - s / 2, cy - s / 2);
  pen.scale(s / 24, s / 24);
  if (o.flip) {
    pen.translate(24, 0);
    pen.scale(-1, 1);
  }
  const colour = tokens.color(o.color);
  for (const [d, mode] of ORNAMENTS[o.path]) {
    const path = new Path2D(d);
    if (mode === 'fill') {
      pen.fillStyle = colour;
      pen.fill(path);
    } else {
      pen.strokeStyle = colour;
      pen.lineWidth = mode;
      pen.lineCap = 'round';
      pen.lineJoin = 'round';
      pen.stroke(path);
    }
  }
  pen.restore();
}

function drawRow(pen, list, cx, cy, px, tokens) {
  const gap = 0.14 * px;
  const total = list.reduce((sum, o) => sum + o.size * px, 0) + gap * (list.length - 1);
  let x = cx - total / 2;
  for (const o of list) {
    drawOrnament(pen, o, x + (o.size * px) / 2, cy, px, tokens);
    x += o.size * px + gap;
  }
}

function nameFill(pen, spec, tokens, box, px) {
  if (spec.fill.stripes) {
    const tile = Math.max(4, Math.round(px * (spec.fill.width ?? STRIPE_EM) * 2));
    const cell = canvas();
    cell.width = tile * 2;
    cell.height = tile * 2;
    const c = cell.getContext('2d');
    const [a, b] = spec.fill.stripes.map((t) => tokens.color(t));
    c.fillStyle = b;
    c.fillRect(0, 0, tile * 2, tile * 2);
    c.fillStyle = a;
    c.beginPath();
    for (const k of [-2, 0, 2]) {
      c.moveTo(k * tile, 0);
      c.lineTo((k + 1) * tile, 0);
      c.lineTo((k + 3) * tile, tile * 2);
      c.lineTo((k + 2) * tile, tile * 2);
      c.closePath();
    }
    c.fill();
    return pen.createPattern(cell, 'repeat');
  }
  const stops = spec.fill.length === 1 ? [spec.fill[0], spec.fill[0]] : spec.fill;
  const rad = (((spec.angle ?? 180) - 90) * Math.PI) / 180;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const half = (Math.abs(box.w * Math.cos(rad)) + Math.abs(box.h * Math.sin(rad))) / 2;
  const grad = pen.createLinearGradient(cx - Math.cos(rad) * half, cy - Math.sin(rad) * half, cx + Math.cos(rad) * half, cy + Math.sin(rad) * half);
  stops.forEach((t, i) => grad.addColorStop(i / (stops.length - 1), tokens.color(t)));
  return grad;
}

// Draws the party logo centred in the box { x, y, width, height } of a 2D canvas context.
// theme: a THEMES index or id; omitted = the party's theme, else the theme on <html>.
// style: a custom style; omitted = party.style, else the page's. Resolves when drawn.
export async function drawPartyLogo(pen, party, { x = 0, y = 0, width, height, theme, style, date = false } = {}) {
  const which = theme ?? party?.theme;
  const t = themeOf(which);
  const custom = styleFor(t, style ?? party?.style, which === undefined);
  const spec = logoSpec(t.id, custom);
  await logoFontsReady(t.id, custom);
  const tokens = tokenReader(t.id, custom);
  try {
    const raw = logoName(party);
    const lines = splitName(raw).map((line) => (spec.upper ? line.toUpperCase() : line));
    const family = tokens.font(spec.font);
    const when = date ? formatPartyDate(party?.date) : '';
    pen.save();
    pen.font = fontString(spec, 100, family);
    setTracking(pen, spec.track, 100);
    const widths = lines.map((line) => pen.measureText(line).width / 100);
    const dateEm = when ? 0.42 : 0;
    const px = fitSize({ width, height, widths, spec, lineCount: lines.length, dateEm });
    const h = logoHeights(spec, lines.length);
    const total = (h.total + dateEm) * px;
    const cx = x + width / 2;
    let top = y + (height - total) / 2;

    if (spec.above) drawRow(pen, spec.above, cx, top + (h.above - ROW_GAP) * px / 2, px, tokens);
    top += h.above * px;

    pen.font = fontString(spec, px, family);
    setTracking(pen, spec.track, px);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    const lineW = Math.max(...widths) * px;
    const box = { x: cx - lineW / 2, y: top, w: lineW, h: h.name * px };
    const fill = nameFill(pen, spec, tokens, box, px);
    const lineYs = lines.map((_, i) => top + (i + 0.5) * spec.lh * px);
    if (spec.drop) {
      pen.fillStyle = tokens.color(spec.drop.color);
      lines.forEach((line, i) => pen.fillText(line, cx + spec.drop.x * px, lineYs[i] + spec.drop.y * px));
    }
    pen.save();
    if (spec.glow) {
      pen.shadowColor = tokens.color(spec.glow.color);
      pen.shadowBlur = spec.glow.blur * px;
    }
    pen.fillStyle = fill;
    lines.forEach((line, i) => pen.fillText(line, cx, lineYs[i]));
    pen.restore();
    if (spec.stroke) {
      pen.strokeStyle = tokens.color(spec.stroke.color);
      pen.lineWidth = spec.stroke.width * px;
      pen.lineJoin = 'round';
      lines.forEach((line, i) => pen.strokeText(line, cx, lineYs[i]));
    }
    if (spec.sides) {
      const mid = top + (h.name * px) / 2;
      const [left, right] = spec.sides;
      drawOrnament(pen, left, box.x - SIDE_GAP * px - (left.size * px) / 2, mid, px, tokens);
      drawOrnament(pen, right, box.x + lineW + SIDE_GAP * px + (right.size * px) / 2, mid, px, tokens);
    }
    top += h.name * px;

    if (spec.rule) {
      const cy = top + ROW_GAP * px + (spec.rule.size * px) / 2;
      const s = spec.rule.size * px;
      const reach = Math.min(lineW / 2, px * 1.6);
      pen.strokeStyle = tokens.color(spec.rule.color);
      pen.lineWidth = Math.max(1, px * 0.025);
      pen.beginPath();
      pen.moveTo(cx - reach, cy);
      pen.lineTo(cx - s * 0.9, cy);
      pen.moveTo(cx + s * 0.9, cy);
      pen.lineTo(cx + reach, cy);
      pen.stroke();
      drawOrnament(pen, spec.rule, cx, cy, px, tokens);
    } else if (spec.below) {
      drawRow(pen, spec.below, cx, top + ROW_GAP * px + (rowEms(spec.below) * px) / 2, px, tokens);
    }
    top += h.below * px;

    if (when) {
      const tag = spec.tagline;
      const dpx = px * 0.3;
      pen.font = `${tag.weight} ${dpx}px ${tokens.font(tag.font)}`;
      setTracking(pen, tag.track, dpx);
      pen.fillStyle = tokens.color(tag.color);
      pen.fillText(tag.upper ? when.toUpperCase() : when, cx, top + dateEm * px * 0.6);
    }
    pen.restore();
  } finally {
    tokens.done();
  }
}
