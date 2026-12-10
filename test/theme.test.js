import { test, eq } from './harness.js';
import { THEMES, THEME_COUNT, applyTheme } from '../js/data/theme.js';

async function readCss() {
  const url = new URL('../css/themes.css', import.meta.url);
  if (!globalThis.document) {
    const { readFile } = await import('node:fs/promises');
    return readFile(url, 'utf8');
  }
  return (await fetch(url)).text();
}

// Under Node there is no document: stand in a minimal one for the duration of fn.
function withDocument(fn) {
  if (globalThis.document) {
    const before = document.documentElement.dataset.theme;
    try {
      fn(() => document.querySelector('meta[name="theme-color"]')?.content);
    } finally {
      if (before === undefined) delete document.documentElement.dataset.theme;
      else document.documentElement.dataset.theme = before;
    }
    return;
  }
  const meta = { theme: { content: '' }, scheme: { content: '' } };
  const mk = (m) => ({ setAttribute: (_, v) => { m.content = v; } });
  globalThis.document = {
    documentElement: { dataset: {} },
    querySelector: (s) => mk(s.includes('theme-color') ? meta.theme : meta.scheme),
  };
  try {
    fn(() => meta.theme.content);
  } finally {
    delete globalThis.document;
  }
}

test('13 unique theme ids with names and bar colours', () => {
  eq(THEME_COUNT, 13);
  eq(THEMES.length, 13);
  eq(new Set(THEMES.map((t) => t.id)).size, 13);
  eq(THEMES.every((t) => t.name && /^#[0-9a-f]{6}$/i.test(t.bar)), true);
});

test('the order is permanent: wedding is index 12', () => {
  eq(THEMES.map((t) => t.id), ['midnight', 'confetti', 'tiki', 'lodge', 'spooky', 'disco', 'garden', 'arcade', 'champagne', 'fiesta', 'ocean', 'candy', 'wedding']);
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
    for (const bad of [-1, 13, 1.5, NaN, undefined, 'x']) {
      applyTheme(bad);
      eq(document.documentElement.dataset.theme, THEMES[0].id);
    }
  });
});
