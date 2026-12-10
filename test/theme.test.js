import { test, eq } from './harness.js';
import { CUSTOM_THEME, TEXTURE_CHOICES, THEMES, THEME_COUNT, activeStyle, applyTheme, customTexture, paintTheme, styleOf, textureChoice } from '../js/data/theme.js';
import { TEXTURES, TEXTURE_LOOKS, textureFor } from '../js/data/textures.js';
import { DEFAULT_STYLE } from '../js/data/custom-theme.js';

async function readCss() {
  const url = new URL('../css/themes.css', import.meta.url);
  if (!globalThis.document) {
    const { readFile } = await import('node:fs/promises');
    return readFile(url, 'utf8');
  }
  return (await fetch(url)).text();
}

// A stand-in element: dataset and inline custom properties only.
function fakeElement() {
  const props = new Map();
  return {
    dataset: {},
    style: {
      setProperty: (name, value) => props.set(name, value),
      removeProperty: (name) => props.delete(name),
      getPropertyValue: (name) => props.get(name) ?? '',
    },
  };
}

// Under Node there is no document: stand in a minimal one for the duration of fn.
// fn(bar, scheme, root): bar() and scheme() read the metas (undefined when the page has none).
function withDocument(fn) {
  if (globalThis.document) {
    const root = document.documentElement;
    const before = root.dataset.theme;
    const style = root.getAttribute('style');
    const meta = (name) => () => document.querySelector(`meta[name="${name}"]`)?.content;
    try {
      fn(meta('theme-color'), meta('color-scheme'), root);
    } finally {
      if (before === undefined) delete root.dataset.theme;
      else root.dataset.theme = before;
      if (style === null) root.removeAttribute('style');
      else root.setAttribute('style', style);
    }
    return;
  }
  const meta = { theme: { content: '' }, scheme: { content: '' } };
  const mk = (m) => ({ setAttribute: (_, v) => { m.content = v; } });
  const root = fakeElement();
  globalThis.document = {
    documentElement: root,
    querySelector: (s) => mk(s.includes('theme-color') ? meta.theme : meta.scheme),
  };
  try {
    fn(() => meta.theme.content, () => meta.scheme.content, root);
  } finally {
    delete globalThis.document;
  }
}

test('15 unique theme ids with names and bar colours', () => {
  eq(THEME_COUNT, 15);
  eq(THEMES.length, 15);
  eq(new Set(THEMES.map((t) => t.id)).size, 15);
  eq(THEMES.every((t) => t.name && /^#[0-9a-f]{6}$/i.test(t.bar)), true);
});

test('the order is permanent: july4 is index 13, custom 14', () => {
  eq(THEMES.map((t) => t.id), ['midnight', 'confetti', 'tiki', 'lodge', 'spooky', 'disco', 'garden', 'arcade', 'champagne', 'fiesta', 'ocean', 'candy', 'wedding', 'july4', 'custom']);
  eq(CUSTOM_THEME, 14);
});

test('every theme id has a block in css/themes.css', async () => {
  const css = await readCss();
  for (const t of THEMES) eq(css.includes(`[data-theme="${t.id}"] {`), true, t.id);
});

test('applyTheme falls back to 0 for a bad index', () => {
  withDocument((bar) => {
    applyTheme(3);
    eq(document.documentElement.dataset.theme, THEMES[3].id);
    if (bar() !== undefined) eq(bar(), THEMES[3].bar);
    for (const bad of [-1, 15, 1.5, NaN, undefined, 'x']) {
      applyTheme(bad);
      eq(document.documentElement.dataset.theme, THEMES[0].id);
    }
  });
});

test('applyTheme paints a custom style inline and removes it for other themes', () => {
  withDocument((bar, scheme, root) => {
    const style = { bg: 'fff3e0', main: 'e65100', second: '6a1b9a', font: 2, emoji: ['🎂'], burst: 0, texture: 0, sound: 0 };
    applyTheme(CUSTOM_THEME, style);
    eq(root.dataset.theme, 'custom');
    eq(root.style.getPropertyValue('--bg'), '#fff3e0', 'the picked background');
    eq(root.style.getPropertyValue('--texture'), 'var(--texture-light)');
    applyTheme(CUSTOM_THEME, { ...style, texture: 4 });
    eq(root.style.getPropertyValue('--texture'), textureFor('lodge', 'light'), 'a borrowed texture, drawn for the light background');
    applyTheme(CUSTOM_THEME, style);
    eq(activeStyle(), style);
    if (bar() !== undefined) eq(/^#[0-9a-f]{6}$/.test(bar()), true, 'theme-color is the nav colour');
    if (scheme() !== undefined) eq(scheme(), 'light');
    applyTheme(CUSTOM_THEME, null);
    eq(root.style.getPropertyValue('--bg'), `#${DEFAULT_STYLE.bg}`, 'a missing style falls back to the default');
    applyTheme(2, style);
    eq([root.dataset.theme, root.style.getPropertyValue('--bg'), activeStyle()], ['tiki', '', null]);
  });
});

test('paintTheme: custom tokens on any element; null clears', () => {
  const el = fakeElement();
  paintTheme(el, CUSTOM_THEME, { bg: '000000', main: 'ffffff', second: '888888', font: 0, emoji: ['🎉'] });
  eq([el.dataset.theme, el.style.getPropertyValue('color-scheme')], ['custom', 'dark']);
  paintTheme(el, 5, null);
  eq([el.dataset.theme, el.style.getPropertyValue('--accent')], ['disco', '']);
  paintTheme(el, CUSTOM_THEME, null);
  paintTheme(el, null);
  eq(['theme' in el.dataset, el.style.getPropertyValue('--fg')], [false, '']);
});

test('styleOf: only the custom theme has a style', () => {
  eq(styleOf(3, DEFAULT_STYLE), null);
  eq(styleOf(CUSTOM_THEME, { bg: 'nope' }).bg, DEFAULT_STYLE.bg);
});

test('textures: every theme has one; a custom style picks one of ten looks, older numbers map onto them', async () => {
  const n = (id) => THEMES.findIndex((t) => t.id === id) + 1;
  eq(THEMES.every((t) => TEXTURES[t.id]), true, 'a texture per theme');
  eq(Object.values(TEXTURE_LOOKS).flat().sort(), THEMES.map((t) => t.id).sort(), 'every theme texture is in exactly one look');
  eq(TEXTURE_CHOICES.map(([, look]) => look), ['plain', 'stars', 'bubbles', 'dots', 'crosshatch', 'grid', 'scanlines', 'stripes', 'clouds', 'waves']);
  eq([textureChoice(n('disco')), textureChoice(n('july4')), textureChoice(n('candy')), textureChoice(n('wedding')), textureChoice(n('garden'))],
    [n('midnight'), n('midnight'), n('fiesta'), n('lodge'), n('spooky')], 'look-alikes map onto the look drawn');
  eq(customTexture({ texture: n('candy') }, 'light'), textureFor('fiesta', 'light'), 'an old Candy Cane code shows Stripes');
  eq([customTexture({ texture: 0 }, 'dark'), customTexture({ texture: CUSTOM_THEME + 1 }, 'dark'), customTexture({ texture: 31 }, 'dark')], ['', '', ''], 'own grain for 0, Custom or unknown');
  eq(customTexture({ texture: 3 }, 'dark'), textureFor('tiki', 'dark'));
  const css = await readCss();
  const tiki = css.match(/\[data-theme="tiki"\] \{[\s\S]*?\n  --texture: ([^\n]*);/)[1];
  eq(tiki, textureFor('tiki', 'dark'), 'themes.css matches textures.js (run node dev/textures.mjs after changing one)');
});

import { partyGlyph as glyphOf } from '../js/data/theme.js';
test('theme: every theme has an emoji; partyGlyph uses a Custom party\'s first emoji', () => {
  eq(THEMES.every((t) => typeof t.glyph === 'string' && t.glyph.length > 0), true);
  eq(glyphOf({ theme: 4 }), '🦇');
  eq(glyphOf({ theme: 14, style: { bg: '1d1b2e', main: 'ff5c93', second: 'ffc857', font: 0, emoji: ['🦄', '✨'] } }), '🦄');
  eq(glyphOf({ theme: 14 }), glyphOf({ theme: 14, style: null }), 'Custom with no style: the default style\'s first emoji');
  eq(glyphOf({ theme: 99 }), THEMES[0].glyph, 'an unknown theme falls back to the first');
});
