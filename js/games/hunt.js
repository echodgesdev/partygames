import { cls, div, li, p, plainButton, span, ul } from '../core/dom.js';
import { celebrate } from '../data/juice.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { listEditor } from '../components/list-editor.js';
import { meter } from '../components/parts.js';
import { checkedFrom, progressText, toggleChecked } from './hunt-logic.js';

const STR = {
  placeholder: 'Something to find',
  add: 'Add item',
  hint: 'Things to find at the party. One per line, or paste a list.',
  none: 'Add at least one item',
  cheer: 'You found everything! 🎉',
  found: (n, total) => `${n} of ${total} found`,
  progressLabel: 'Items found',
};

function blank() {
  return { i: [] };
}

function validate(def) {
  return def?.i?.some((t) => String(t).trim()) ? [] : [STR.none];
}

function editor(def, onChange) {
  const box = div('stack tight');
  box.append(
    listEditor({
      items: def?.i ?? [],
      placeholder: STR.placeholder,
      addLabel: STR.add,
      maxLength: 80,
      onChange: (items) => onChange({ i: items }),
    }),
  );
  return box;
}

function play(root, ctx) {
  const items = ctx.def?.i ?? [];
  let checked = checkedFrom(ctx.state, items.length);
  const box = div('hunt-box');
  const bar = meter();
  const cheer = p('hunt-cheer', STR.cheer);
  cheer.setAttribute('aria-hidden', 'true');
  const list = ul('hunt-items');
  const live = p({ class: 'hunt-sr', role: 'status', 'aria-live': 'polite' });
  bar.el.setAttribute('aria-label', STR.progressLabel);
  const rows = items.map((text, index) => {
    const tick = span('hunt-tick');
    tick.append(icon(iconId.check));
    const row = plainButton(tick, 'hunt-item');
    row.append(span('hunt-text', text));
    row.setAttribute('role', 'checkbox');
    row.addEventListener(evt.click, () => {
      checked = toggleChecked(checked, index);
      ctx.save({ c: checked });
      refresh();
      live.textContent = checked.length === items.length ? `${STR.found(checked.length, items.length)}. ${STR.cheer}` : STR.found(checked.length, items.length);
      if (items.length && checked.length === items.length) celebrate();
    });
    const item = li();
    item.append(row);
    list.append(item);
    return row;
  });

  function refresh() {
    rows.forEach((row, i) => {
      const on = checked.includes(i);
      row.classList.toggle(cls.done, on);
      row.setAttribute('aria-checked', String(on));
    });
    bar.set(items.length ? checked.length / items.length : 0, STR.found(checked.length, items.length));
    bar.el.setAttribute('aria-valuetext', STR.found(checked.length, items.length));
    cheer.hidden = !(items.length && checked.length === items.length);
  }

  box.append(bar.el, cheer, list, live);
  root.replaceChildren(box);
  refresh();
  return () => {};
}

function answerKey() {
  return null;
}

function summary(def, state) {
  return progressText(state, def?.i?.length ?? 0);
}

export default {
  type: 'hunt',
  label: 'Scavenger Hunt',
  help: STR.hint,
  icon: '🔍',
  blank,
  validate,
  editor,
  play,
  answerKey,
  summary,
};
