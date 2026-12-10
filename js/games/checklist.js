import { cls, div, li, p, plainButton, span, ul } from '../core/dom.js';
import { celebrate } from '../data/juice.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { listEditor } from '../components/list-editor.js';
import { meter } from '../components/parts.js';
import { checkedFrom, progressText, toggleChecked } from './hunt-logic.js';

const STR = {
  placeholder: 'What happens',
  timePlaceholder: 'Time',
  add: 'Add line',
  hint: 'The plan for the night. The time is optional.',
  none: 'Add at least one line',
  noText: (n) => `Line ${n} has a time but no text`,
  done: (n, total) => `${n} of ${total} done`,
  progressLabel: 'Lines done',
};

const TIME_MAX = 8;

function blank() {
  return { i: [] };
}

function lines(def) {
  return (def?.i ?? []).map((line) => [String(line?.[0] ?? '').trim(), String(line?.[1] ?? '').trim()]);
}

function validate(def) {
  const all = lines(def);
  if (!all.some(([time, text]) => time || text)) return [STR.none];
  const problems = [];
  all.forEach(([time, text], i) => {
    if (time && !text) problems.push(STR.noText(i + 1));
  });
  return problems;
}

function editor(def, onChange) {
  const box = div('stack tight');
  box.append(
    listEditor({
      items: def?.i ?? [],
      placeholder: STR.placeholder,
      addLabel: STR.add,
      maxLength: 80,
      secondary: { placeholder: STR.timePlaceholder, maxLength: TIME_MAX },
      onChange: (items) => onChange({ i: items }),
    }),
  );
  return box;
}

function play(root, ctx) {
  const all = lines(ctx.def);
  let checked = checkedFrom(ctx.state, all.length);
  const box = div('checklist-box');
  const bar = meter();
  const list = ul('checklist-items');
  const live = p({ class: 'checklist-sr', role: 'status', 'aria-live': 'polite' });
  bar.el.setAttribute('aria-label', STR.progressLabel);
  const rows = all.map(([time, text], index) => {
    const line = div('checklist-line');
    const check = icon(iconId.check);
    check.classList.add('checklist-check');
    line.append(span('checklist-dot'), span('checklist-text', text), check);
    const row = plainButton(span('checklist-time', time), 'checklist-item');
    row.append(line);
    row.setAttribute('role', 'checkbox');
    row.setAttribute('aria-label', `${time} ${text}`.trim());
    row.addEventListener(evt.click, () => {
      checked = toggleChecked(checked, index);
      ctx.save({ c: checked });
      refresh();
      live.textContent = STR.done(checked.length, all.length);
      if (all.length && checked.length === all.length) celebrate();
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
    bar.set(all.length ? checked.length / all.length : 0, STR.done(checked.length, all.length));
    bar.el.setAttribute('aria-valuetext', STR.done(checked.length, all.length));
  }

  box.append(bar.el, list, live);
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
  type: 'checklist',
  label: 'Party Checklist',
  help: STR.hint,
  icon: '📋',
  blank,
  validate,
  editor,
  play,
  answerKey,
  summary,
};
