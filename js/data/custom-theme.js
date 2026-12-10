// The Custom theme: the host's own colours, logo font and emoji (party.style, see CLAUDE.md).
// DOM-free. customTokens turns three picked colours into every theme token, nudging shades (same hue)
// until every pair dev/contrast.mjs checks passes, so any colours stay readable. The picked colours
// themselves are stored unchanged.

export const TEXT = 4.5;
export const LARGE = 3;
export const WORDLE_GAP = 1.3;

// [foreground token, background token, minimum ratio]: the pairs dev/contrast.mjs checks for every theme.
export const CONTRAST_CHECKS = Object.freeze([
  ['fg', 'bg', TEXT], ['fg', 'surface', TEXT], ['fg', 'surface-2', TEXT],
  ['on-accent', 'accent', TEXT], ['on-accent', 'accent-2', TEXT],
  ['on-status', 'ok', TEXT], ['on-status', 'warn', TEXT], ['on-status', 'danger', TEXT],
  ['nav-fg', 'nav-bg', TEXT], ['nav-muted', 'nav-bg', TEXT], ['nav-danger', 'nav-bg', LARGE],
  ['muted', 'bg', LARGE], ['muted', 'surface', LARGE],
  ['accent', 'bg', LARGE], ['accent', 'surface', LARGE],
  ['badge-fg', 'surface', TEXT],
].map((pair) => Object.freeze(pair)));

// Wordle-style colours that must differ in lightness (ratio at least WORDLE_GAP).
export const DISTINCT_PAIRS = Object.freeze([['ok', 'warn'], ['ok', 'surface-2'], ['warn', 'surface-2']].map((pair) => Object.freeze(pair)));

export const SCRIPT = '"Snell Roundhand", "Segoe Script", "Brush Script MT", "Apple Chancery", cursive';
export const DIDONE = 'Didot, "Bodoni 72", "Bodoni MT", var(--serif)';

// Logo fonts for a custom party. The order is permanent: the index is stored in the party code. Only append.
export const FONTS = Object.freeze([
  { id: 'playful', name: 'Playful', stack: 'var(--display)' },
  { id: 'elegant', name: 'Elegant', stack: SCRIPT },
  { id: 'classic', name: 'Classic', stack: DIDONE },
  { id: 'storybook', name: 'Storybook', stack: 'var(--serif)' },
  { id: 'typewriter', name: 'Typewriter', stack: 'var(--mono)' },
].map((f) => Object.freeze(f)));

export const MAX_EMOJI = 4;
const MAX_GRAPHEME = 20; // UTF-16 units: long enough for flags and family sequences, short enough for the QR
// Transition: 0 = the party's own emoji falling; n = the celebration motion of built-in theme n - 1 (TRANSITIONS in data/juice.js).
export const OWN_BURST = 0;
export const MAX_BURST = 31; // 5 bits in the party code
export const OWN_TEXTURE = 0;
export const MAX_TEXTURE = 31; // 5 bits in the party code
// Sound pack: an index into SOUND_PACKS (core/sound.js); 0 = Classic.
export const MAX_SOUND = 7; // 3 bits in the party code
export const DEFAULT_STYLE = Object.freeze({ bg: '1d1b2e', main: 'ff5c93', second: 'ffc857', font: 0, emoji: Object.freeze(['🎉', '✨']), burst: OWN_BURST, texture: OWN_TEXTURE, sound: 0 });

const WHITE = '#ffffff';
const BLACK = '#000000';
const INK = '#15121c'; // near-black text on light accents
const MID = 0.179; // luminance where black and white text contrast equally
const STEP = 0.02; // lightness step when nudging
const HEX = /^#?([0-9a-f]{6})$/i;
const SHOWN_AS_EMOJI = /\p{Emoji_Presentation}|\p{Regional_Indicator}/u;
const PICTOGRAPH = /\p{Extended_Pictographic}/u;
const KEYCAP = /^[0-9#*]\ufe0f?\u20e3$/u;
const STATUS = {
  dark: { ok: '#2fa36b', warn: '#ffc43d', danger: '#ff6b6b' },
  light: { ok: '#17924f', warn: '#f5a623', danger: '#f0585c' },
};
const DEPTH = {
  dark: {
    '--glass-edge': 'rgba(255, 255, 255, 0.08)',
    '--elev-1': 'inset 0 1px 0 rgba(255, 255, 255, 0.04), 0 1px 2px rgba(0, 0, 0, 0.3)',
    '--shadow': '0 8px 24px rgba(0, 0, 0, 0.35)',
    '--shadow-lg': '0 20px 60px rgba(0, 0, 0, 0.5)',
  },
  light: {
    '--glass-edge': 'rgba(0, 0, 0, 0.08)',
    '--elev-1': '0 1px 2px rgba(0, 0, 0, 0.12)',
    '--shadow': '0 8px 24px rgba(30, 25, 40, 0.16)',
    '--shadow-lg': '0 20px 60px rgba(30, 25, 40, 0.28)',
  },
};

// --- Colour maths ---------------------------------------------------------------

// 'rrggbb' or '#rrggbb' (any case) -> 'rrggbb' lowercase; '' when it is not one.
export function hex6(value) {
  const m = HEX.exec(String(value ?? '').trim());
  return m ? m[1].toLowerCase() : '';
}

function rgb(hex) {
  const h = hex6(hex);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function toHex(channels) {
  return `#${channels.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
}

export function luminance(hex) {
  const lin = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = rgb(hex);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// t = share of b (0 = a, 1 = b).
function mix(a, b, t) {
  const x = rgb(a);
  const y = rgb(b);
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
}

function toHsl(hex) {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function fromHsl(h, s, l) {
  if (!s) return toHex([l, l, l].map((v) => v * 255));
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const part = (t) => {
    const u = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    if (u < 1 / 6) return p + (q - p) * 6 * u;
    if (u < 1 / 2) return q;
    if (u < 2 / 3) return p + (q - p) * (2 / 3 - u) * 6;
    return p;
  };
  return toHex([part(h + 1 / 3), part(h), part(h - 1 / 3)].map((v) => v * 255));
}

function rgba(hex, alpha) {
  return `rgba(${rgb(hex).join(', ')}, ${alpha})`;
}

// Steps the lightness (dir +1 lighter, -1 darker, hue kept) until ok(colour); stops at white or black.
function nudge(hex, dir, ok) {
  const [h, s, l] = toHsl(hex);
  let c = toHex(rgb(hex));
  for (let k = 1; !ok(c); k++) {
    const next = Math.min(1, Math.max(0, l + dir * STEP * k));
    c = fromHsl(h, s, next);
    if (next === 0 || next === 1) break;
  }
  return c;
}

// Mixes from a toward b in steps until ok; ends at b.
function mixUntil(a, b, from, ok) {
  for (let t = from; t < 1; t += 0.04) {
    const c = mix(a, b, t);
    if (ok(c)) return c;
  }
  return toHex(rgb(b));
}

function lightness(hex) {
  return toHsl(hex)[2];
}

// --- Tokens -----------------------------------------------------------------------

// The accents for one on-accent choice: main and second nudged away from it until text on them
// reads, and main also stands out on the page. null when no shade of main can do both.
function accents(on, main, second, bg, surface) {
  const dir = luminance(on) > MID ? -1 : 1;
  const accent = nudge(main, dir, (c) => contrast(c, on) >= TEXT && contrast(c, bg) >= LARGE && contrast(c, surface) >= LARGE);
  if (contrast(accent, on) < TEXT || contrast(accent, bg) < LARGE || contrast(accent, surface) < LARGE) return null;
  const accent2 = nudge(second, dir, (c) => contrast(c, on) >= TEXT);
  const cost = Math.abs(lightness(accent) - lightness(main)) + Math.abs(lightness(accent2) - lightness(second));
  return { on, accent, accent2, cost };
}

// Every colour token for a working background, or null when the accents cannot be made to fit.
function derive(bg, main, second, dark) {
  const [h, s] = toHsl(bg);
  const fg = dark ? mix(WHITE, bg, 0.07) : fromHsl(h, Math.min(s, 0.45), 0.12);
  const surface = dark ? mix(bg, WHITE, 0.05) : mix(bg, WHITE, 0.6);
  const surface2 = dark ? mix(bg, WHITE, 0.1) : mix(bg, BLACK, 0.08);
  const best = [accents(INK, main, second, bg, surface), accents(WHITE, main, second, bg, surface)]
    .filter(Boolean)
    .sort((x, y) => x.cost - y.cost)[0];
  if (!best) return null;
  const muted = mixUntil(bg, fg, 0.55, (c) => contrast(c, bg) >= LARGE && contrast(c, surface) >= LARGE);
  const badgeFg = nudge(best.accent, dark ? 1 : -1, (c) => contrast(c, surface) >= TEXT);
  const navBg = fromHsl(h, Math.min(s, 0.45), 0.1);
  const navMuted = mixUntil(navBg, WHITE, 0.7, (c) => contrast(c, navBg) >= TEXT);
  const status = STATUS[dark ? 'dark' : 'light'];
  return {
    bg: toHex(rgb(bg)),
    surface,
    'surface-2': surface2,
    fg,
    muted,
    line: dark ? mix(bg, WHITE, 0.14) : mix(bg, BLACK, 0.12),
    accent: best.accent,
    'accent-2': best.accent2,
    'on-accent': best.on,
    ok: status.ok,
    warn: status.warn,
    danger: status.danger,
    'on-status': fromHsl(h, Math.min(s, 0.4), 0.06),
    'badge-fg': badgeFg,
    'nav-bg': navBg,
    'nav-fg': WHITE,
    'nav-muted': navMuted,
    'nav-danger': '#ff9aa0',
  };
}

export function passes(colours) {
  return CONTRAST_CHECKS.every(([a, b, need]) => contrast(colours[a], colours[b]) >= need)
    && DISTINCT_PAIRS.every(([a, b]) => contrast(colours[a], colours[b]) >= WORDLE_GAP);
}

// Moves the background away from the middle (darker for a dark scheme, lighter for a light one)
// until every pair passes. -> { colours, steps } or null.
function solve(bg, main, second, dark) {
  const [h, s, l] = toHsl(bg);
  for (let k = 0; ; k++) {
    const next = Math.min(1, Math.max(0, l + (dark ? -STEP : STEP) * k));
    const colours = derive(k ? fromHsl(h, s, next) : bg, main, second, dark);
    if (colours && passes(colours)) return { colours, steps: k };
    if (next === 0 || next === 1) return null;
  }
}

// { bg, main, second } ('rrggbb' or '#rrggbb') -> every custom property a theme block in
// css/themes.css defines (as '--name': value) plus 'color-scheme'. Bad colours use the defaults.
export function customTokens({ bg, main, second } = {}) {
  const pick = (value, fallback) => `#${hex6(value) || fallback}`;
  const b = pick(bg, DEFAULT_STYLE.bg);
  const m = pick(main, DEFAULT_STYLE.main);
  const s2 = pick(second, DEFAULT_STYLE.second);
  const natural = luminance(b) < MID;
  const near = solve(b, m, s2, natural);
  const far = solve(b, m, s2, !natural);
  let found = near;
  let dark = natural;
  if (far && (!near || far.steps < near.steps)) {
    found = far;
    dark = !natural;
  } else if (!near) {
    found = solve(`#${DEFAULT_STYLE.bg}`, `#${DEFAULT_STYLE.main}`, `#${DEFAULT_STYLE.second}`, true);
    dark = true;
  }
  const c = found.colours;
  const scheme = dark ? 'dark' : 'light';
  return {
    '--bg': c.bg,
    '--surface': c.surface,
    '--surface-2': c['surface-2'],
    '--fg': c.fg,
    '--muted': c.muted,
    '--line': c.line,
    '--accent': c.accent,
    '--accent-2': c['accent-2'],
    '--accent-grad': 'linear-gradient(135deg, var(--accent-2), var(--accent))',
    '--on-accent': c['on-accent'],
    '--ok': c.ok,
    '--warn': c.warn,
    '--danger': c.danger,
    '--on-status': c['on-status'],
    '--badge-bg': rgba(c.accent, dark ? 0.16 : 0.12),
    '--badge-fg': c['badge-fg'],
    '--badge-line': rgba(c.accent, 0.4),
    '--nav-bg': c['nav-bg'],
    '--nav-fg': c['nav-fg'],
    '--nav-muted': c['nav-muted'],
    '--nav-line': 'rgba(255, 255, 255, 0.1)',
    '--nav-danger': c['nav-danger'],
    '--hover': 'color-mix(in srgb, var(--fg) 7%, transparent)',
    '--glass-nav': 'color-mix(in srgb, var(--nav-bg) 80%, transparent)',
    '--glass-bg': 'color-mix(in srgb, var(--bg) 78%, transparent)',
    '--glass-surface': 'color-mix(in srgb, var(--surface) 78%, transparent)',
    ...DEPTH[scheme],
    '--texture': `var(--texture-${scheme})`,
    'color-scheme': scheme,
  };
}

// --- Emoji --------------------------------------------------------------------

function joins(cp) {
  return cp === 0x200d || cp === 0xfe0f || cp === 0x20e3 || (cp >= 0x1f3fb && cp <= 0x1f3ff) || (cp >= 0xe0020 && cp <= 0xe007f);
}

function isRegional(cp) {
  return cp >= 0x1f1e6 && cp <= 0x1f1ff;
}

// User-perceived characters: Intl.Segmenter where there is one, else a rough emoji-aware split.
export function graphemes(text, native = true) {
  const s = String(text ?? '');
  if (native && typeof Intl !== 'undefined' && Intl.Segmenter) {
    return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)].map((g) => g.segment);
  }
  const out = [];
  let glue = false;
  for (const ch of Array.from(s)) {
    const cp = ch.codePointAt(0);
    const last = out[out.length - 1];
    const pairsFlag = isRegional(cp) && last && Array.from(last).length === 1 && isRegional(last.codePointAt(0));
    if (last !== undefined && (glue || joins(cp) || pairsFlag)) out[out.length - 1] += ch;
    else out.push(ch);
    glue = cp === 0x200d;
  }
  return out;
}

// Drawn as an emoji: an emoji-style character, a flag, a keycap, or a pictograph asking for emoji
// style (U+FE0F). Plain ©, ★ or ‼ are text.
function isEmoji(g) {
  if (g.length > MAX_GRAPHEME) return false;
  return SHOWN_AS_EMOJI.test(g) || KEYCAP.test(g) || (PICTOGRAPH.test(g) && g.includes('\ufe0f'));
}

// The emoji in text, in order, one per grapheme (letters and spaces are dropped).
export function emojiIn(text) {
  return graphemes(text).filter(isEmoji);
}

// A list of emoji -> at most MAX_EMOJI distinct single emoji.
export function cleanEmoji(list) {
  const out = [];
  for (const item of Array.isArray(list) ? list : []) {
    const found = emojiIn(item);
    if (found.length === 1 && found[0] === item && !out.includes(item)) out.push(item);
    if (out.length === MAX_EMOJI) break;
  }
  return out;
}

// --- Style ----------------------------------------------------------------------

// A party style repaired: colours 'rrggbb', a known font index (unknown -> 0), 1-4 emoji
// (none -> the default ones), a transition 0..MAX_BURST, a texture 0..MAX_TEXTURE and a sound pack 0..MAX_SOUND (else 0).
// null when the colours are missing or bad.
export function cleanStyle(value) {
  if (!value || typeof value !== 'object') return null;
  const [bg, main, second] = [value.bg, value.main, value.second].map(hex6);
  if (!bg || !main || !second) return null;
  const font = Number.isInteger(value.font) && FONTS[value.font] ? value.font : 0;
  const emoji = cleanEmoji(value.emoji);
  const burst = Number.isInteger(value.burst) && value.burst >= 0 && value.burst <= MAX_BURST ? value.burst : OWN_BURST;
  const texture = Number.isInteger(value.texture) && value.texture >= 0 && value.texture <= MAX_TEXTURE ? value.texture : OWN_TEXTURE;
  const sound = Number.isInteger(value.sound) && value.sound >= 0 && value.sound <= MAX_SOUND ? value.sound : 0;
  return { bg, main, second, font, emoji: emoji.length ? emoji : [...DEFAULT_STYLE.emoji], burst, texture, sound };
}

export function defaultStyle() {
  return cleanStyle(DEFAULT_STYLE);
}

const COLOUR_CHARS = 18;

// The style's text in the party code: the three colours run together, then the emoji
// ('1d1b2eff5c93ffc857🎉✨'). The font, transition, texture and sound pack ride in the code's settings bits.
export function styleCode(style) {
  const s = cleanStyle(style) ?? defaultStyle();
  return `${s.bg}${s.main}${s.second}${s.emoji.join('')}`;
}

// The stored form back to a style; null when it is not one. Takes the text above with the font,
// transition, texture and sound pack from the settings bits, or a version-2 code's [bg, main, second, font, emoji].
export function styleFromCode(value, font = 0, burst = OWN_BURST, texture = OWN_TEXTURE, sound = 0) {
  if (typeof value === 'string') {
    const colours = value.slice(0, COLOUR_CHARS);
    if (!/^[0-9a-f]{18}$/.test(colours)) return null;
    const [bg, main, second] = colours.match(/.{6}/g);
    return cleanStyle({ bg, main, second, font, burst, texture, sound, emoji: emojiIn(value.slice(COLOUR_CHARS)) });
  }
  if (!Array.isArray(value) || typeof value[4] !== 'string') return null;
  const [bg, main, second, oldFont, emoji] = value;
  return cleanStyle({ bg, main, second, font: oldFont, emoji: emojiIn(emoji) });
}
