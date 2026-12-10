import { test, eq } from './harness.js';
import {
  CONTRAST_CHECKS,
  DEFAULT_STYLE,
  DISTINCT_PAIRS,
  FONTS,
  MAX_EMOJI,
  WORDLE_GAP,
  cleanEmoji,
  cleanStyle,
  contrast,
  customTokens,
  emojiIn,
  graphemes,
  hex6,
  styleCode,
  styleFromCode,
} from '../js/data/custom-theme.js';

const HEX = /^#[0-9a-f]{6}$/;

async function readCss() {
  const url = new URL('../css/themes.css', import.meta.url);
  if (!globalThis.document) {
    const { readFile } = await import('node:fs/promises');
    return readFile(url, 'utf8');
  }
  return (await fetch(url)).text();
}

// Every pair dev/contrast.mjs checks; returns the failures as text.
function failures(tokens) {
  const v = (name) => tokens[`--${name}`];
  const out = [];
  for (const [a, b, need] of CONTRAST_CHECKS) {
    if (!HEX.test(v(a)) || !HEX.test(v(b))) out.push(`${a}/${b} not hex`);
    else if (contrast(v(a), v(b)) < need) out.push(`${a} on ${b} ${contrast(v(a), v(b)).toFixed(2)} < ${need}`);
  }
  for (const [a, b] of DISTINCT_PAIRS) {
    if (contrast(v(a), v(b)) < WORDLE_GAP) out.push(`${a} vs ${b} too close`);
  }
  return out;
}

// A fixed pseudo-random sequence (xorshift32), so the sweep is the same on every run.
function colours(seed, n) {
  let x = seed;
  const next = () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return (x & 0xffffff).toString(16).padStart(6, '0');
  };
  return Array.from({ length: n }, () => ({ bg: next(), main: next(), second: next() }));
}

const HARD = [
  { bg: 'ffffff', main: 'ffffff', second: 'ffffff' },
  { bg: '000000', main: '000000', second: '000000' },
  { bg: '808080', main: '808080', second: '808080' },
  { bg: '777777', main: '767676', second: '787878' },
  { bg: 'ff0000', main: 'ff0000', second: '00ff00' },
  { bg: 'ffff00', main: 'ffff00', second: 'ffffff' },
  { bg: '0000ff', main: '000080', second: '0000ff' },
  { bg: 'e04040', main: 'ffff00', second: '0000ff' },
  { bg: '00ff00', main: 'ff00ff', second: '00ffff' },
  { bg: '2fa36b', main: 'ffc43d', second: 'ff6b6b' },
  { bg: 'fff8ee', main: 'fff8ee', second: '000000' },
  { bg: '101010', main: '101010', second: 'ffffff' },
];

test('custom theme: every token a theme block defines, with a scheme', () => {
  const t = customTokens(DEFAULT_STYLE);
  for (const name of ['--bg', '--surface', '--surface-2', '--fg', '--muted', '--line', '--accent', '--accent-2', '--accent-grad', '--on-accent',
    '--ok', '--warn', '--danger', '--on-status', '--badge-bg', '--badge-fg', '--badge-line', '--nav-bg', '--nav-fg', '--nav-muted', '--nav-line',
    '--nav-danger', '--hover', '--glass-nav', '--glass-bg', '--glass-surface', '--glass-edge', '--elev-1', '--shadow', '--shadow-lg', '--texture']) {
    eq(typeof t[name] === 'string' && t[name].length > 0, true, name);
  }
  eq(t['color-scheme'], 'dark');
  eq(t['--texture'], 'var(--texture-dark)');
  eq(customTokens({ bg: 'fdf6ff', main: '8e24aa', second: 'f06292' })['color-scheme'], 'light');
});

test('custom theme: colours that already read are kept as picked', () => {
  const t = customTokens(DEFAULT_STYLE);
  eq([t['--bg'], t['--accent'], t['--accent-2']], [`#${DEFAULT_STYLE.bg}`, `#${DEFAULT_STYLE.main}`, `#${DEFAULT_STYLE.second}`]);
  const light = customTokens({ bg: '#FFF8EE', main: '#D6246E', second: '#7B3FE4' });
  eq([light['--bg'], light['--accent'], light['--accent-2'], light['--on-accent']], ['#fff8ee', '#d6246e', '#7b3fe4', '#ffffff']);
});

test('custom theme: hard colour sets still pass every contrast pair', () => {
  for (const style of HARD) eq(failures(customTokens(style)), [], JSON.stringify(style));
});

test('custom theme: a sweep of 200 colour sets all pass every contrast pair', () => {
  for (const style of colours(0x2545f491, 200)) eq(failures(customTokens(style)), [], JSON.stringify(style));
});

test('custom theme: nudged colours keep their hue', () => {
  const t = customTokens({ bg: 'ffffff', main: 'ffeb3b', second: 'ffeb3b' });
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(t['--accent'].slice(i, i + 2), 16));
  eq(r >= g && g > b, true, `${t['--accent']} is still a yellow`);
});

test('custom theme: bad colours fall back to the defaults', () => {
  eq(customTokens({ bg: 'nope', main: 12, second: null })['--bg'], `#${DEFAULT_STYLE.bg}`);
  eq(customTokens()['--accent'], `#${DEFAULT_STYLE.main}`);
});

test('custom theme: the css block is the default style (the fallback when a party has none)', async () => {
  const css = await readCss();
  const block = css.match(/\[data-theme="custom"\] \{([^}]*)\}/)?.[1] ?? '';
  const t = customTokens(DEFAULT_STYLE);
  for (const [name, value] of Object.entries(t)) {
    if (name === '--texture') eq(block.includes('--texture: var(--texture-dark);'), true, '--texture');
    else if (name === 'color-scheme') eq(block.includes(`color-scheme: ${value};`), true, name);
    else eq(block.includes(`  ${name}: ${value};`), true, name);
  }
  eq(/--texture-light: url\(/.test(block) && /--texture-dark: url\(/.test(block), true, 'both textures (node dev/textures.mjs)');
});

test('custom theme: hex6', () => {
  eq([hex6('#AbCdEf'), hex6('abcdef'), hex6(' #123456 '), hex6('#abc'), hex6('zzzzzz'), hex6(null)], ['abcdef', 'abcdef', '123456', '', '', '']);
});

test('custom theme: graphemes keep emoji sequences whole, with or without Intl.Segmenter', () => {
  const text = 'a🎉👍🏽👩‍👩‍👧🇬🇧1️⃣🏖️';
  const want = ['a', '🎉', '👍🏽', '👩‍👩‍👧', '🇬🇧', '1️⃣', '🏖️'];
  eq(graphemes(text, false), want, 'fallback');
  eq(graphemes(text), want, 'native');
  eq(graphemes('🇬🇧🇫🇷', false), ['🇬🇧', '🇫🇷'], 'flag pairs');
});

test('custom theme: emojiIn keeps emoji only', () => {
  eq(emojiIn('hi 🎉 there ✨!'), ['🎉', '✨']);
  eq(emojiIn('abc 123 © ® ‼'), []);
  eq(emojiIn('1️⃣🇬🇧'), ['1️⃣', '🇬🇧']);
  eq(emojiIn(''), []);
});

test('custom theme: cleanEmoji keeps up to 4 distinct single emoji', () => {
  eq(cleanEmoji(['🎉', '🎉', 'x', '🎉✨', '✨', '🎈', '🎂', '🥳']), ['🎉', '✨', '🎈', '🎂']);
  eq(cleanEmoji('🎉'), []);
  eq(cleanEmoji([1, null, '🎂']), ['🎂']);
  eq(MAX_EMOJI, 4);
});

test('custom theme: cleanStyle repairs, or refuses bad colours', () => {
  eq(cleanStyle({ bg: '#AABBCC', main: '112233', second: '445566', font: 3, emoji: ['🦄'], burst: 6, texture: 4, sound: 5 }), { bg: 'aabbcc', main: '112233', second: '445566', font: 3, emoji: ['🦄'], burst: 6, texture: 4, sound: 5 });
  eq(cleanStyle({ bg: 'aabbcc', main: '112233', second: '445566', font: 99, emoji: [], burst: 32, texture: -1, sound: 8 }), { bg: 'aabbcc', main: '112233', second: '445566', font: 0, emoji: [...DEFAULT_STYLE.emoji], burst: 0, texture: 0, sound: 0 }, 'unknown font, transition, texture and sound fall back');
  eq(cleanStyle({ bg: 'aabbcc', main: '112233' }), null);
  eq([cleanStyle(null), cleanStyle('x'), cleanStyle([])], [null, null, null]);
});

test('custom theme: the stored form round-trips', () => {
  const style = { bg: 'aabbcc', main: '112233', second: '445566', font: 4, emoji: ['🎉', '👩‍👩‍👧', '🇬🇧', '1️⃣'], burst: 9, texture: 12, sound: 6 };
  const code = styleCode(style);
  eq(code, 'aabbcc112233445566🎉👩‍👩‍👧🇬🇧1️⃣', 'colours run together, then the emoji; font, explosion and texture go in the settings bits');
  eq(styleFromCode(code, 4, 9, 12, 6), style);
  eq(styleCode(null), styleCode(DEFAULT_STYLE));
  eq(styleFromCode(['aabbcc', '112233', '445566', 4, '🎉']), { bg: 'aabbcc', main: '112233', second: '445566', font: 4, emoji: ['🎉'], burst: 0, texture: 0, sound: 0 }, 'a version 2 style');
  for (const bad of [null, 'x', 'aabbcc11223344556', 'zzbbcc112233445566🎉', [], ['aabbcc'], ['aabbcc', '112233', '445566', 0, 5], ['zz', '112233', '445566', 0, '🎉']]) eq(styleFromCode(bad), null, JSON.stringify(bad));
});

test('custom theme: fonts have ids, names and stacks', () => {
  eq(FONTS.map((f) => f.id), ['playful', 'elegant', 'classic', 'storybook', 'typewriter']);
  eq(FONTS.every((f) => f.name && f.stack), true);
});
