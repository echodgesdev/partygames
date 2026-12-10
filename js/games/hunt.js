import { cls, div, li, plainButton, span, ul } from '../core/dom.js';
import { celebrate, feel } from '../data/juice.js';
import { endGame, liveRegion } from '../ui/game-kit.js';
import { countUp } from '../core/feel.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { listEditor } from '../ui/list-editor.js';
import { meter } from '../ui/parts.js';
import { allChecked, checkedFrom, progress as progressOf, progressText, toggleChecked } from './hunt-logic.js';

const DRAW_CLASS = 'hunt-draw';
const COUNT_MS = 350;

const STR = {
  placeholder: 'Something to find',
  add: 'Add Item',
  hint: 'Things to find at the party. One per line, or paste a list.',
  none: 'Add at least one item',
  cheer: 'You Found Everything!',
  statFound: 'Items Found',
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
  const meterText = bar.el.querySelector('.meter-text');
  let shown = checked.length;
  let card = null;
  const list = ul('hunt-items');
  const live = liveRegion();
  bar.el.setAttribute('aria-label', STR.progressLabel);
  const rows = items.map((text, index) => {
    const tick = span('hunt-tick');
    tick.append(icon(iconId.check));
    const row = plainButton(tick, 'hunt-item');
    const label = span('hunt-text');
    label.append(span('hunt-strike', text));
    row.append(label);
    row.setAttribute('role', 'checkbox');
    row.addEventListener(evt.click, () => {
      checked = toggleChecked(checked, index);
      ctx.save({ c: checked });
      refresh();
      const on = checked.includes(index);
      row.classList.remove(DRAW_CLASS);
      if (on) {
        void row.offsetWidth;
        row.classList.add(DRAW_CLASS);
      }
      const finished = allChecked({ c: checked }, items.length);
      live.say(finished ? `${STR.found(checked.length, items.length)}. ${STR.cheer}` : STR.found(checked.length, items.length));
      if (finished) celebrate();
      else feel(on ? 'good' : 'tap');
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
    if (shown !== checked.length) {
      countUp(meterText, checked.length, { from: shown, ms: COUNT_MS, format: (n) => STR.found(n, items.length) });
      shown = checked.length;
    }
    const finished = allChecked({ c: checked }, items.length);
    if (finished && !card) {
      card = endGame({ glyph: '🔍', title: STR.cheer, sub: ctx.partyName ?? '', stats: [{ label: STR.statFound, value: checked.length }] });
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
  done,
  progress,
};
