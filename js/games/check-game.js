// A tick-list game: a list of rows the guest ticks off, with progress and an end card.
// Scavenger Hunt and Party Checklist are both this, with their own rows and text.
import { cls, div, li, plainButton, ul, replayClass } from '../core/dom.js';
import { feel } from '../data/juice.js';
import { liveRegion, resultSlot } from '../ui/game-kit.js';
import { TIMING, countUp } from '../core/feel.js';
import { evt } from '../core/events.js';
import { listEditor } from '../ui/list-editor.js';
import { meter } from '../ui/parts.js';
import { allChecked, checkedFrom, progress as progressOf, progressText, toggleChecked } from './check-logic.js';

/**
 * type, label, icon, glyph (end card), STR: { hint, none, count(n, total), progressLabel, cheer, stat }.
 * rowsOf(def) -> the rows as the game shows them. rowContent(item) -> the row's button (a plainButton
 * with its own class and children); this module adds the checkbox role, click and done state.
 * editorOptions: the listEditor options (placeholder, addLabel, maxLength, secondary...).
 * validate(def) is optional; the default asks for at least one non-blank row.
 * celebrates: false = finishing gets the end card's quiet cheer, no confetti (docs/game-feel.md).
 * Classes come from the type: `<type>-box`, `<type>-items`, `<type>-draw`.
 */
export function checkGame({ type, label, icon, glyph, STR, rowsOf, rowContent, editorOptions, validate: check = null, celebrates = true }) {
  const drawClass = `${type}-draw`;

  function blank() {
    return { i: [] };
  }

  function validate(def) {
    if (check) return check(def);
    return def?.i?.some((t) => String(t).trim()) ? [] : [STR.none];
  }

  function editor(def, onChange) {
    const box = div('stack tight');
    box.append(listEditor({ ...editorOptions, items: def?.i ?? [], onChange: (items) => onChange({ i: items }) }));
    return box;
  }

  function play(root, ctx) {
    const items = rowsOf(ctx.def);
    let checked = checkedFrom(ctx.state, items.length);
    const box = div(`${type}-box`);
    const bar = meter();
    const meterText = bar.el.querySelector('.meter-text');
    let shown = checked.length;
    const list = ul(`${type}-items`);
    const live = liveRegion();
    bar.el.setAttribute('aria-label', STR.progressLabel);
    const rows = items.map((item, index) => {
      const row = rowContent(item);
      row.setAttribute('role', 'checkbox');
      row.addEventListener(evt.click, () => {
        checked = toggleChecked(checked, index);
        ctx.save({ c: checked });
        const on = checked.includes(index);
        const finished = allChecked({ c: checked }, items.length);
        refresh();
        row.classList.remove(drawClass);
        if (on) {
          replayClass(row, drawClass);
        }
        live.say(finished ? `${STR.count(checked.length, items.length)}. ${STR.cheer}` : STR.count(checked.length, items.length));
        if (!finished) feel(on ? 'good' : 'tap');
      });
      const entry = li();
      entry.append(row);
      list.append(entry);
      return row;
    });

    const end = resultSlot(bar.el, ctx);

    function refresh() {
      rows.forEach((row, i) => {
        const on = checked.includes(i);
        row.classList.toggle(cls.done, on);
        row.setAttribute('aria-checked', String(on));
      });
      bar.set(items.length ? checked.length / items.length : 0, STR.count(checked.length, items.length));
      bar.el.setAttribute('aria-valuetext', STR.count(checked.length, items.length));
      if (shown !== checked.length) {
        countUp(meterText, checked.length, { from: shown, ms: TIMING.count, format: (n) => STR.count(n, items.length) });
        shown = checked.length;
      }
      const finished = allChecked({ c: checked }, items.length);
      if (finished) end.show({ win: celebrates, glyph, title: STR.cheer, sub: ctx.partyName ?? '', stats: [{ label: STR.stat, value: checked.length }] });
      else end.clear();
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

  return { type, label, help: STR.hint, icon, blank, validate, editor, play, answerKey, summary, done, progress };
}
