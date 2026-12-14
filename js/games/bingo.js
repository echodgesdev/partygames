import { button, classes, cls, div, input, p, plainButton, span, replayClass } from '../core/dom.js';
import { celebrate, feel } from '../data/juice.js';
import { liveRegion, resultSlot } from '../ui/game-kit.js';
import { TIMING } from '../core/feel.js';
import { evt, keys } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { listEditor } from '../ui/list-editor.js';
import { openModal } from '../ui/modal.js';
import { choiceToggle, labeledField, modalRow } from '../ui/rows.js';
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
  newPhoneSeed,
  phoneSeed,
  matchNames,
  promptsNeeded,
  sizeOf,
  summaryText,
  unmarkCell,
  validateDef,
  progress,
} from './bingo-logic.js';
import { plural } from '../core/math.js';

const STAMP_CLASS = 'bingo-stamp';
const GLOW_CLASS = 'bingo-glow';

const STR = {
  statSquares: 'Squares',
  statLines: 'Lines',
  statPeople: 'People Met',
  resultTitle: 'Bingo!',
  placeholder: 'Find someone who…',
  add: 'Add Prompt',
  hint: 'Each square says "Find someone who…". Add more prompts than a card needs and every guest gets a different mix. Guests tap a square when they find that person.',
  sizeLabel: 'Card Size',
  size: (n) => `${n}×${n}`,
  sizeTitle: (n) => `${n} by ${n} card`,
  count: (have, need) => `${have} of ${need} prompts`,
  free: 'FREE',
  freeTitle: 'Free square',
  markTitle: 'Find Someone Who…',
  whoLabel: 'Who? (their name)',
  whoPlaceholder: 'Who? (their name)',
  suggestions: 'Guests',
  pickName: (name) => `Mark with ${name}`,
  mark: 'Mark It',
  foundTitle: 'Found!',
  foundBy: (name) => `Found: ${name}`,
  foundNoName: 'Marked as found.',
  unmark: 'Unmark',
  bingo: 'BINGO!',
  lines: (n) => `${n} ${plural(n, 'line')}`,
  empty: 'This bingo has no prompts yet.',
  cellLabel: (text, name, on) => (name ? `${text}, found: ${name}` : on ? `${text}, found` : `${text}, not found yet`),
  freeLabel: 'Free square, found',
  markedLive: (text, name) => (name ? `Marked: ${text}, found: ${name}` : `Marked: ${text}`),
  unmarkedLive: (text) => `Unmarked: ${text}`,
  bingoLive: (n) => `BINGO! ${n} ${plural(n, 'line')}`,
};

function blank() {
  return { i: [], n: 4 };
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

  // A plus-one (a guest with no key) gets a card of their own from a seed kept with their marks.
  const plusOne = !ctx.isHost && ctx.guest && !ctx.guest.key;
  const phone = plusOne ? phoneSeed(ctx.state) ?? newPhoneSeed() : null;
  const card = buildCard(prompts, n, cardSeed(ctx.gameId, ctx.guest, phone));
  let marks = markedFrom(ctx.state, n);
  const saveMarks = () => ctx.save(phone ? { m: marks, s: phone } : { m: marks });
  if (phone && !phoneSeed(ctx.state)) saveMarks();
  let lineCount = completedLines(n, marks).length;
  let stamped = -1;

  const banner = div({ class: 'bingo-banner', 'aria-hidden': 'true' }, STR.bingo);
  const count = span('bingo-lines');
  const live = liveRegion();
  const head = div('bingo-head');
  head.append(banner, count);
  const grid = div({ class: 'bingo-grid', style: `--bingo-n: ${n}` });
  const end = resultSlot(grid, ctx);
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
    if (!lines) {
      end.clear();
      return;
    }
    const squares = markedSet(marks, n).size;
    const people = peopleMet(marks);
    const stats = [{ label: STR.statSquares, value: squares }, { label: STR.statLines, value: lines }];
    if (people) stats.push({ label: STR.statPeople, value: people });
    end.show({ // built once; later taps update its numbers in place
      glyph: '🎯',
      title: STR.resultTitle,
      sub: ctx.partyName ?? '',
      stats,
      share: { title: `${ctx.partyName ? `${ctx.partyName} ` : ''}People Bingo`, text: shareText(ctx.partyName ?? '', lines, squares, people) },
    });
  }

  function glow(lines) {
    const seen = new Set();
    for (const line of lines) {
      line.forEach((c, at) => {
        if (seen.has(c)) return;
        seen.add(c);
        const cell = cells[c];
        replayClass(cell, GLOW_CLASS);
        cell.style.setProperty('--glow-delay', `${at * TIMING.stagger}ms`);
      });
    }
  }

  function isFull() {
    return markedSet(marks, n).size === card.length;
  }

  function commit(next, spoken) {
    const before = completedLines(n, marks).map((line) => line.join());
    const wasFull = isFull();
    const added = next.find(([c]) => !marks.some(([m]) => m === c));
    marks = next;
    saveMarks();
    stamped = added ? added[0] : -1;
    render();
    const fresh = completedLines(n, marks).filter((line) => !before.includes(line.join()));
    const lines = completedLines(n, marks).length;
    live.say(lines > lineCount ? `${spoken}. ${STR.bingoLive(lines)}` : spoken);
    if (fresh.length) glow(fresh);
    if ((lines > lineCount && lineCount === 0) || (isFull() && !wasFull)) celebrate(); // the first line or a full card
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
      // Guest names to tap, filtered as you type (names come from the party; an open party has none).
      const names = div({ class: 'chips bingo-names', role: 'group', 'aria-label': STR.suggestions });
      const namesRow = modalRow(null, names);
      const used = marks.map(([, name]) => name).filter(Boolean);
      const submit = () => {
        modal.close();
        commit(markCell(marks, index, who.value), STR.markedLive(text, who.value.trim()));
      };
      const drawNames = () => {
        const found = matchNames(ctx.names, who.value, used);
        names.replaceChildren(
          ...found.map((name) => {
            const chip = button(name, STR.pickName(name), 'chip');
            chip.addEventListener(evt.click, () => {
              who.value = name;
              submit();
            });
            return chip;
          }),
        );
        namesRow.hidden = !found.length;
      };
      drawNames();
      who.addEventListener(evt.input, drawNames);
      const modal = openModal(STR.markTitle, p('bingo-prompt', text), modalRow(null, who), namesRow, modalRow(null, mark));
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

  box.append(head, live.el, grid);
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
  progress,
};
