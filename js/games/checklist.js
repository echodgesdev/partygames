import { cls, div, li, plainButton, span, ul } from '../core/dom.js';
import { feel } from '../data/juice.js';
import { endGame, liveRegion } from '../ui/game-kit.js';
import { TIMING, countUp } from '../core/feel.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { listEditor } from '../ui/list-editor.js';
import { meter } from '../ui/parts.js';
import { allChecked, checkedFrom, progress as progressOf, progressText, toggleChecked } from './hunt-logic.js';

const STR = {
  placeholder: 'What happens',
  timePlaceholder: 'Time',
  add: 'Add Line',
  hint: 'The plan for the night. The time is optional.',
  none: 'Add at least one line',
  noText: (n) => `Line ${n} has a time but no text`,
  done: (n, total) => `${n} of ${total} done`,
  progressLabel: 'Lines done',
  allDone: 'Everything Is Done!',
  statDone: 'Lines Done',
};

const TIME_MAX = 8;
const DRAW_CLASS = 'checklist-draw';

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
  const live = liveRegion();
  bar.el.setAttribute('aria-label', STR.progressLabel);
  const meterText = bar.el.querySelector('.meter-text');
  let shown = checked.length;
  let card = null;
  const rows = all.map(([time, text], index) => {
    const line = div('checklist-line');
    const check = icon(iconId.check);
    check.classList.add('checklist-check');
    const label = span('checklist-text');
    label.append(span('checklist-strike', text));
    line.append(span('checklist-dot'), label, check);
    const row = plainButton(span('checklist-time', time), 'checklist-item');
    row.append(line);
    row.setAttribute('role', 'checkbox');
    row.setAttribute('aria-label', `${time} ${text}`.trim());
    row.addEventListener(evt.click, () => {
      checked = toggleChecked(checked, index);
      ctx.save({ c: checked });
      const on = checked.includes(index);
      const finished = allChecked({ c: checked }, all.length);
      refresh(finished);
      row.classList.remove(DRAW_CLASS);
      if (on) {
        void row.offsetWidth;
        row.classList.add(DRAW_CLASS);
      }
      live.say(finished ? `${STR.done(checked.length, all.length)}. ${STR.allDone}` : STR.done(checked.length, all.length));
      if (!finished) feel(on ? 'good' : 'tap');
    });
    const item = li();
    item.append(row);
    list.append(item);
    return row;
  });

  function refresh(win = false) {
    rows.forEach((row, i) => {
      const on = checked.includes(i);
      row.classList.toggle(cls.done, on);
      row.setAttribute('aria-checked', String(on));
    });
    bar.set(all.length ? checked.length / all.length : 0, STR.done(checked.length, all.length));
    bar.el.setAttribute('aria-valuetext', STR.done(checked.length, all.length));
    if (shown !== checked.length) {
      countUp(meterText, checked.length, { from: shown, ms: TIMING.count, format: (n) => STR.done(n, all.length) });
      shown = checked.length;
    }
    const finished = allChecked({ c: checked }, all.length);
    if (finished && !card) {
      card = endGame({ win, glyph: '📋', title: STR.allDone, sub: ctx.partyName ?? '', stats: [{ label: STR.statDone, value: checked.length }] });
      list.after(card);
    } else if (!finished && card) {
      card.remove();
      card = null;
    }
  }

  box.append(bar.el, list, live.el);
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

function done(def, state) {
  return allChecked(state, def?.i?.length ?? 0);
}

function progress(def, state) {
  return progressOf(state, def?.i?.length ?? 0);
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
  done,
  progress,
};
