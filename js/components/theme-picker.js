import { THEMES } from '../data/theme.js';
import { div, span, plainButton } from '../core/dom.js';
import { evt, keys } from '../core/events.js';

const STR = { label: 'Theme' };
const COLUMNS = 3;
const MOVES = {
  [keys.arrowLeft]: -1,
  [keys.arrowUp]: -COLUMNS,
  [keys.arrowRight]: 1,
  [keys.arrowDown]: COLUMNS,
};

export function themePicker(value, onChange) {
  let current = THEMES[value] ? value : 0;
  const grid = div({ class: 'theme-grid', role: 'radiogroup', 'aria-label': STR.label });
  const items = THEMES.map((theme, i) => {
    const swatch = div({ class: 'theme-swatch', 'data-theme': theme.id });
    swatch.append(
      div('theme-preview'),
      div('theme-dots'),
      span('theme-name', theme.name),
    );
    swatch.querySelector('.theme-preview').append(span('theme-chip'));
    swatch.querySelector('.theme-dots').append(span('theme-dot'), span('theme-dot alt'));
    const item = plainButton(swatch, 'theme-item');
    item.setAttribute('role', 'radio');
    item.setAttribute('aria-label', theme.name);
    item.addEventListener(evt.click, () => choose(i, false));
    return item;
  });

  function render() {
    items.forEach((item, i) => {
      item.setAttribute('aria-checked', String(i === current));
      item.tabIndex = i === current ? 0 : -1;
    });
  }

  function choose(i, focus) {
    const changed = i !== current;
    current = i;
    render();
    if (focus) items[i].focus();
    if (changed) onChange(i);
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
  return grid;
}
