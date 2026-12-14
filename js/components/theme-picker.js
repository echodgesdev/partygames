import { CUSTOM_THEME, THEMES, paintTheme, textureChoice } from '../data/theme.js';
import { FONTS, cleanEmoji, defaultStyle, hex6 } from '../data/custom-theme.js';
import { JUICE, THEME_SOUNDS, transitionOf } from '../data/juice.js';
import { SOUND_PACKS } from '../core/sound.js';
import { div, span, plainButton } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { LOGOS, partyLogo } from '../ui/party-logo.js';
import { styleBuilder } from './style-builder.js';

const STR = { label: 'Theme', preview: 'Logo preview', fallback: 'Your party' };
const COLUMNS = 3;
const CUSTOM_GLYPH = '🎨';
const SEED_EMOJI = 3;
const MOVES = {
  [keys.arrowLeft]: -1,
  [keys.arrowUp]: -COLUMNS,
  [keys.arrowRight]: 1,
  [keys.arrowDown]: COLUMNS,
};

// getName (optional) -> the party name: shows a live logo preview above the swatches, and the
// picker returns a wrapper around the preview and the grid (without it, the grid as before).
// custom (optional) = { getStyle() -> party.style or null, onStyle(style) }: choosing the Custom
// tile opens the style builder under the grid (it starts from the theme chosen before).
export function themePicker(value, onChange, getName, custom = null) {
  let current = THEMES[value] ? value : 0;
  const getStyle = () => custom?.getStyle() ?? null;
  const grid = div({ class: 'theme-grid', role: 'radiogroup', 'aria-label': STR.label });
  const swatches = [];
  const items = THEMES.map((theme, i) => {
    const swatch = div({ class: 'theme-swatch', 'data-theme': theme.id });
    swatch.append(
      div('theme-preview'),
      div('theme-dots'),
      span('theme-name', theme.name),
    );
    swatch.querySelector('.theme-preview').append(span('theme-chip'));
    swatch.querySelector('.theme-dots').append(span('theme-dot'), span('theme-dot alt'));
    if (i === CUSTOM_THEME) swatch.append(span({ class: 'theme-glyph', 'aria-hidden': 'true' }, CUSTOM_GLYPH));
    swatches.push(swatch);
    const item = plainButton(swatch, 'theme-item');
    item.setAttribute('role', 'radio');
    item.setAttribute('aria-label', theme.name);
    item.addEventListener(evt.click, () => choose(i, false));
    return item;
  });

  const preview = getName ? div({ class: 'theme-logo-preview', role: 'img' }) : null;
  const panel = custom ? div('theme-custom') : null;
  let builder = null;

  // A first custom style from the theme on screen: its colours, logo font, celebration emoji, transition, texture and sounds.
  function seedStyle(from) {
    const theme = THEMES[from];
    const css = getComputedStyle(swatches[from]);
    const base = defaultStyle();
    const read = (name, fallback) => hex6(css.getPropertyValue(name)) || fallback;
    const font = FONTS.findIndex((f) => f.stack === LOGOS[theme.id]?.font);
    const emoji = cleanEmoji([...new Set(JUICE[theme.id]?.glyphs ?? [])]).slice(0, SEED_EMOJI);
    return {
      bg: read('--bg', base.bg),
      main: read('--accent', base.main),
      second: read('--accent-2', base.second),
      font: Math.max(0, font),
      emoji: emoji.length ? emoji : base.emoji,
      burst: from === CUSTOM_THEME ? base.burst : transitionOf(from + 1),
      texture: from === CUSTOM_THEME ? base.texture : textureChoice(from + 1),
      sound: from === CUSTOM_THEME ? base.sound : Math.max(0, SOUND_PACKS.indexOf(THEME_SOUNDS[theme.id])),
    };
  }

  function renderPreview() {
    if (!preview) return;
    const name = String(getName() ?? '').trim() || STR.fallback;
    paintTheme(preview, current, getStyle());
    preview.setAttribute('aria-label', `${STR.preview}: ${name}, ${THEMES[current].name}`);
    preview.replaceChildren(partyLogo({ name, theme: current, style: getStyle() }, { size: 'md' }));
  }

  // The Custom tile shows the chosen colours, or the page's own until there are some.
  function renderCustomTile() {
    const style = getStyle();
    paintTheme(swatches[CUSTOM_THEME], style ? CUSTOM_THEME : null, style);
  }

  const onStyle = (style) => {
    custom.onStyle(style);
    renderCustomTile();
    renderPreview();
  };

  function renderPanel() {
    if (!panel) return;
    panel.hidden = current !== CUSTOM_THEME;
    if (panel.hidden) return;
    if (!builder) {
      builder = styleBuilder(() => getStyle(), onStyle);
      panel.append(builder.el);
    } else builder.sync();
  }

  function render() {
    renderPreview();
    renderCustomTile();
    renderPanel();
    items.forEach((item, i) => {
      item.setAttribute('aria-checked', String(i === current));
      item.tabIndex = i === current ? 0 : -1;
    });
  }

  function choose(i, focus) {
    const changed = i !== current;
    if (changed && i === CUSTOM_THEME && custom && !getStyle()) custom.onStyle(seedStyle(current));
    current = i;
    if (changed) onChange(i);
    render();
    if (focus) items[i].focus();
  }

  const onKey = (e) => {
    const step = MOVES[e.key];
    if (!step) return;
    e.preventDefault();
    const next = current + step;
    if (next >= 0 && next < items.length) choose(next, true);
  };

  grid.addEventListener(evt.keydown, onKey);
  grid.append(...items);
  render();
  if (!preview && !panel) return grid;
  const box = div('theme-picker');
  box.append(...[preview, grid, panel].filter(Boolean));
  if (!preview) return box;
  // Follows the name as it is typed anywhere on the page, until the picker leaves the page.
  const stop = new AbortController();
  let shown = false;
  const onInput = (e) => {
    if (!box.isConnected) {
      if (shown) stop.abort();
      return;
    }
    shown = true;
    if (!panel?.contains(e.target)) renderPreview();
  };
  document.addEventListener(evt.input, onInput, { signal: stop.signal });
  return box;
}
