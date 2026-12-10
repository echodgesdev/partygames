import { button, classes, cls, div, input, p, plainButton, span } from '../core/dom.js';
import { celebrate, feel } from '../data/juice.js';
import { resultCard } from '../components/result-card.js';
import { evt, keys } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { listEditor } from '../components/list-editor.js';
import { openModal } from '../components/modal.js';
import { choiceToggle, labeledField, modalRow } from '../components/rows.js';
import {
  MAX_NAME,
  MAX_PROMPT,
  MAX_PROMPTS,
  SIZES,
  buildCard,
  cardSeed,
  cleanPrompts,
  completedLines,
  done as isDone,
  defFrom,
  peopleMet,
  shareText,
  markCell,
  markedFrom,
  markedSet,
  promptsNeeded,
  sizeOf,
  summaryText,
  unmarkCell,
  validateDef,
} from './bingo-logic.js';

const STAMP_CLASS = 'bingo-stamp';
const GLOW_CLASS = 'bingo-glow';
const GLOW_STEP_MS = 90;

const STR = {
  statSquares: 'Squares',
  statLines: 'Lines',
  statPeople: 'People met',
  resultTitle: 'Bingo!',
  placeholder: 'Find someone who…',
  add: 'Add prompt',
  hint: 'Each square says "Find someone who…". Add more prompts than a card needs and every guest gets a different mix. Guests tap a square when they find that person.',
  sizeLabel: 'Card size',
  size: (n) => `${n}×${n}`,
  sizeTitle: (n) => `${n} by ${n} card`,
  count: (have, need) => `${have} of ${need} prompts`,
  free: 'FREE',
  freeTitle: 'Free square',
  markTitle: 'Find someone who…',
  whoLabel: 'Who? (their name)',
  whoPlaceholder: 'Who? (their name)',
  mark: 'Mark it',
  foundTitle: 'Found!',
  foundBy: (name) => `Found: ${name}`,
  foundNoName: 'Marked as found.',
  unmark: 'Unmark',
  bingo: 'BINGO!',
  lines: (n) => `${n} ${n === 1 ? 'line' : 'lines'}`,
  empty: 'This bingo has no prompts yet.',
  cellLabel: (text, name, on) => (name ? `${text}, found: ${name}` : on ? `${text}, found` : `${text}, not found yet`),
  freeLabel: 'Free square, found',
  markedLive: (text, name) => (name ? `Marked: ${text}, found: ${name}` : `Marked: ${text}`),
  unmarkedLive: (text) => `Unmarked: ${text}`,
  bingoLive: (n) => `BINGO! ${n} ${n === 1 ? 'line' : 'lines'}`,
};

function blank() {
  return { i: [] };
}

function validate(def) {
  return validateDef(def);
}

function editor(def, onChange) {
  let items = Array.isArray(def?.i) ? [...def.i] : [];
  let size = sizeOf(def);
  const box = div('stack tight');
  const status = div('status');

  function refresh() {
    const have = cleanPrompts({ i: items }).length;
    const need = promptsNeeded(size);
    status.textContent = STR.count(have, need);
    status.classList.toggle('text-ok', have >= need);
    status.classList.toggle('text-warn', have < need);
  }

  const sizes = choiceToggle(
    SIZES.map((n) => ({ id: n, label: STR.size(n), title: STR.sizeTitle(n) })),
    size,
    (n) => {
      if (n === size) return;
      size = n;
      refresh();
      onChange(defFrom(items, size));
    },
  );

  box.append(
    labeledField(STR.sizeLabel, sizes),
    status,
    listEditor({
      items,
      placeholder: STR.placeholder,
      addLabel: STR.add,
      maxLength: MAX_PROMPT,
      maxItems: MAX_PROMPTS,
      onChange: (next) => {
        items = next;
        refresh();
        onChange(defFrom(items, size));
      },
    }),
  );
  refresh();
  return box;
}

function play(root, ctx) {
  const n = sizeOf(ctx.def);
  const prompts = cleanPrompts(ctx.def);
  const box = div('bingo-box');
  if (prompts.length < promptsNeeded(n)) {
    box.append(p('muted', STR.empty));
    root.replaceChildren(box);
    return () => {};
  }

  const card = buildCard(prompts, n, cardSeed(ctx.gameId, ctx.guest));
  let marks = markedFrom(ctx.state, n);
  let lineCount = completedLines(n, marks).length;
  let stamped = -1;
  let results = null;

  const banner = div({ class: 'bingo-banner', 'aria-hidden': 'true' }, STR.bingo);
  const count = span('bingo-lines');
  const live = p({ class: 'bingo-sr', role: 'status', 'aria-live': 'polite' });
  const head = div('bingo-head');
  head.append(banner, count);
  const grid = div({ class: 'bingo-grid', style: `--bingo-n: ${n}` });
  const cells = card.map((text, index) => {
    const cell = plainButton('', classes('bingo-cell', `bingo-n${n}`));
    cell.addEventListener(evt.click, () => (text === null ? null : openCell(index)));
    grid.append(cell);
    return cell;
  });

  function nameOf(index) {
    return marks.find(([c]) => c === index)?.[1] ?? '';
  }

  function render() {
    const set = markedSet(marks, n);
    cells.forEach((cell, index) => {
      const text = card[index];
      const on = set.has(index);
      const tick = span('bingo-tick');
      tick.append(icon(iconId.check));
      cell.replaceChildren();
      cell.classList.toggle(cls.done, on);
      cell.classList.toggle(STAMP_CLASS, index === stamped);
      if (text !== null) cell.setAttribute('aria-haspopup', 'dialog');
      if (text === null) {
        cell.classList.add('bingo-free');
        cell.setAttribute('aria-label', STR.freeLabel);
        cell.append(tick, span('bingo-text', STR.free));
        return;
      }
      const name = nameOf(index);
      cell.setAttribute('aria-label', STR.cellLabel(text, name, on));
      if (on) cell.append(tick, span('bingo-text', text), ...(name ? [span('bingo-name', name)] : []));
      else cell.append(span('bingo-text', text));
    });
    const lines = completedLines(n, marks).length;
    count.textContent = STR.lines(lines);
    banner.hidden = lines === 0;
    stamped = -1;
    paintResults(lines);
  }

  function paintResults(lines) {
    results?.remove();
    results = null;
    if (!lines) return;
    const squares = markedSet(marks, n).size;
    const people = peopleMet(marks);
    const stats = [{ label: STR.statSquares, value: squares }, { label: STR.statLines, value: lines }];
    if (people) stats.push({ label: STR.statPeople, value: people });
    results = resultCard({
      glyph: '🎯',
      title: STR.resultTitle,
      sub: ctx.partyName ?? '',
      stats,
      share: { title: `${ctx.partyName ? `${ctx.partyName} ` : ''}People Bingo`, text: shareText(ctx.partyName ?? '', lines, squares, people) },
    });
    grid.after(results);
  }

  function glow(lines) {
    const seen = new Set();
    for (const line of lines) {
      line.forEach((c, at) => {
        if (seen.has(c)) return;
        seen.add(c);
        const cell = cells[c];
        cell.classList.remove(GLOW_CLASS);
        void cell.offsetWidth;
        cell.style.setProperty('--glow-delay', `${at * GLOW_STEP_MS}ms`);
        cell.classList.add(GLOW_CLASS);
      });
    }
  }

  function commit(next, spoken) {
    const before = completedLines(n, marks).map((line) => line.join());
    const added = next.find(([c]) => !marks.some(([m]) => m === c));
    marks = next;
    ctx.save({ m: marks });
    stamped = added ? added[0] : -1;
    render();
    const fresh = completedLines(n, marks).filter((line) => !before.includes(line.join()));
    const lines = completedLines(n, marks).length;
    live.textContent = lines > lineCount ? `${spoken}. ${STR.bingoLive(lines)}` : spoken;
    if (fresh.length) glow(fresh);
    if (lines > lineCount && lineCount === 0) celebrate();
    else if (lines > lineCount) feel('good');
    else feel(added ? 'stamp' : 'tap');
    lineCount = lines;
  }

  function openCell(index) {
    const text = card[index];
    feel('tap');
    const on = marks.some(([c]) => c === index);
    if (!on) {
      const who = input({ class: 'field', type: 'text', maxlength: MAX_NAME, placeholder: STR.whoPlaceholder, 'aria-label': STR.whoLabel, autocomplete: 'off' });
      const mark = button(STR.mark, STR.mark, 'primary');
      const modal = openModal(STR.markTitle, p('bingo-prompt', text), modalRow(null, who), modalRow(null, mark));
      const submit = () => {
        modal.close();
        commit(markCell(marks, index, who.value), STR.markedLive(text, who.value.trim()));
      };
      mark.addEventListener(evt.click, submit);
      who.addEventListener(evt.keydown, (e) => {
        if (e.key === keys.enter) submit();
      });
    } else {
      const name = nameOf(index);
      const undo = button(STR.unmark, STR.unmark, 'danger');
      const modal = openModal(STR.foundTitle, p('bingo-prompt', text), p('bingo-who', name ? STR.foundBy(name) : STR.foundNoName), modalRow(null, undo));
      undo.addEventListener(evt.click, () => {
        modal.close();
        commit(unmarkCell(marks, index), STR.unmarkedLive(text));
      });
    }
  }

  box.append(head, live, grid);
  root.replaceChildren(box);
  render();
  return () => {};
}

function answerKey() {
  return null;
}

function summary(def, state) {
  return summaryText(def, state);
}

export default {
  type: 'bingo',
  label: 'People Bingo',
  help: STR.hint,
  icon: '🎯',
  blank,
  validate,
  editor,
  play,
  answerKey,
  summary,
  done: isDone,
};
