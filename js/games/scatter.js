import { button, classes, cls, div, input, li, ol, p, plainButton, span, strong } from '../core/dom.js';
import { feel } from '../data/juice.js';
import { TIMING, wait } from '../core/feel.js';
import { liveRegion, resultSlot, shake, tickingCountUp, turnClock } from '../ui/game-kit.js';
import { evt, keys } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { randomInt, randomItem, plural } from '../core/math.js';
import { clockTime } from '../core/time.js';
import { choiceToggle, labeledField } from '../ui/rows.js';
import { letterKeyboard } from '../ui/keyboard.js';
import { listEditor } from '../ui/list-editor.js';
import { confirmDialog } from '../ui/modal.js';
import {
  DEFAULT_TIME,
  LETTERS,
  MAX_ANSWER_LENGTH,
  MAX_CATEGORIES,
  MAX_CATEGORY_LENGTH,
  TIMES,
  bestRound,
  cleanCategories,
  defaultCounts,
  isGoodScore,
  normaliseState,
  parseLetter,
  pickLetter,
  problems,
  done as roundsDone,
  roundTime,
  scoreOf,
  serialiseState,
  shareText,
  totalScore,
  usedLetters,
  progress,
} from './scatter-logic.js';

const STR = {
  help: 'One player rolls the letter and reads it out, so everyone uses the same one (or types it in below). Everyone writes one answer per category that starts with it, then you compare out loud.',
  placeholder: 'Category, e.g. Animal',
  add: 'Add Category',
  timeLabel: 'Time Per Round',
  time: (s) => `${s / 60} min`,
  timeTitle: (s) => `${s} seconds per round`,
  needCount: 'Add 3 to 20 categories',
  needLong: `Keep each category to ${MAX_CATEGORY_LENGTH} characters or fewer`,
  needTime: 'Pick a round time from the list',
  roll: 'Roll A Letter',
  rollTitle: 'Roll a random letter',
  enterLabel: 'Or Enter A Letter',
  enterPlaceholder: 'A-Z',
  start: 'Start Round',
  startTitle: 'Start the timer',
  unknown: '?',
  letterLabel: (l) => `Letter ${l}`,
  timeLeft: (s) => `${s} ${plural(s, 'second')} left`,
  oneMinute: '1 minute left',
  tenSeconds: '10 seconds left',
  timeUp: "Time's up",
  roundStarted: (letter) => `Round started. Letter ${letter}`,
  rolled: (letter) => `Letter ${letter}`,
  done: "I'm Done",
  doneTitle: 'End the round early',
  endTitle: 'End This Round?',
  endMessage: 'Your answers will be scored now.',
  endGo: 'End Round',
  space: 'Space',
  nextField: 'Next ›',
  nextFieldTitle: 'Next category',
  backspace: 'Backspace',
  countsTitle: (cat) => `Counts: ${cat}`,
  countsLabel: (cat, answer) => `Counts: ${cat}, ${answer || 'no answer'}`,
  noAnswer: 'No answer',
  scoreLine: (n, total) => `${n} of ${total}`,
  save: 'Save Round',
  saveTitle: 'Save this round to your total',
  saved: (n, total) => `Round saved: ${n} of ${total}`,
  total: (n) => `Total: ${n} pts`,
  history: 'Rounds',
  round: (letter, n) => `${letter}: ${n} pts`,
  next: 'Next Round',
  againAsk: 'Play Again?',
  againMessage: 'Your round history and total are removed.',
  againGo: 'Play Again',
  empty: 'This game has no categories yet.',
  statRounds: 'Rounds',
  statBest: 'Best Round',
  statTotal: 'Total',
  resultsTitle: 'Your Rounds',
};

const FLICK_MS = 70;
const ROLL_MS = 600;
const SECOND_MS = 1000;
const RESULT_GLYPH = '🗂️';
const PHASE = Object.freeze({ start: 'start', round: 'round', score: 'score', saved: 'saved' });

function blank() {
  return { c: [] };
}

function validate(def) {
  const text = { count: STR.needCount, long: STR.needLong, time: STR.needTime };
  return problems(def).map((code) => text[code]);
}

function editor(def, onChange) {
  let categories = Array.isArray(def?.c) ? def.c.map(String) : [];
  let time = roundTime(def);
  const box = div('stack');

  function emit() {
    const next = { c: categories };
    if (time !== DEFAULT_TIME) next.t = time;
    onChange(next);
  }

  const list = listEditor({
    items: categories,
    placeholder: STR.placeholder,
    addLabel: STR.add,
    maxLength: MAX_CATEGORY_LENGTH,
    maxItems: MAX_CATEGORIES,
    onChange: (items) => {
      categories = items;
      emit();
    },
  });
  const times = choiceToggle(
    TIMES.map((s) => ({ id: s, label: STR.time(s), title: STR.timeTitle(s) })),
    time,
    (s) => {
      if (s === time) return;
      time = s;
      emit();
    },
  );
  box.append(list, labeledField(STR.timeLabel, times));
  return box;
}

function play(root, ctx) {
  const categories = cleanCategories(ctx.def);
  const total = categories.length;
  const seconds = roundTime(ctx.def);
  const saved = normaliseState(ctx.state, ctx.def);
  let rounds = saved.r;
  let current = saved.a;
  let phase = current ? PHASE.score : PHASE.start;
  let pending = '';
  let counts = current ? defaultCounts(current[1], current[0]) : [];
  let lastScore = 0;
  let rolling = false;
  let flickTimer = 0;
  let landTimer = 0;
  let clock = null;
  let disposed = false;
  const life = new AbortController();
  const box = div('stack scatter');
  const live = liveRegion();
  root.replaceChildren(box, live.el);

  function persist() {
    ctx.save(serialiseState(rounds, current));
  }

  function stopTimers() {
    clearInterval(flickTimer);
    clearTimeout(landTimer);
    clock?.stop();
    flickTimer = 0;
    landTimer = 0;
  }

  function bigLetter(letter) {
    return div({ class: 'scatter-letter', role: 'img', 'aria-label': letter ? STR.letterLabel(letter) : STR.unknown }, letter || STR.unknown);
  }

  function historyBlock() {
    const block = div('stack tight scatter-history');
    if (!rounds.length) return block;
    block.append(strong('scatter-total', STR.total(totalScore(rounds))), span('section-label', STR.history));
    const list = ol('scatter-rounds');
    rounds.forEach(([letter, score]) => list.append(li('scatter-round', STR.round(letter, score))));
    block.append(list);
    return block;
  }

  function renderStart() {
    const stage = div('scatter-stage');
    const show = (l) => stage.replaceChildren(bigLetter(l));
    show(pending);
    const startBtn = button(STR.start, STR.startTitle, 'primary scatter-go');
    startBtn.disabled = !pending;
    const rollBtn = button(STR.roll, STR.rollTitle, 'scatter-roll');
    const entry = input({
      class: 'field scatter-entry',
      type: 'text',
      maxlength: 1,
      placeholder: STR.enterPlaceholder,
      'aria-label': STR.enterLabel,
      autocomplete: 'off',
      autocapitalize: 'characters',
      spellcheck: 'false',
    });

    rollBtn.addEventListener(evt.click, () => {
      if (rolling) return;
      feel('tap');
      rolling = true;
      rollBtn.disabled = true;
      entry.disabled = true;
      startBtn.disabled = true;
      stage.classList.add('rolling');
      flickTimer = setInterval(() => show(randomItem(LETTERS)), FLICK_MS);
      landTimer = setTimeout(() => {
        clearInterval(flickTimer);
        rolling = false;
        pending = pickLetter(usedLetters(rounds), randomInt);
        feel('reveal');
        render();
        live.say(STR.rolled(pending));
      }, ROLL_MS);
    });
    entry.addEventListener(evt.input, () => {
      const l = parseLetter(entry.value);
      entry.value = l;
      pending = l;
      show(l);
      startBtn.disabled = !l;
    });
    startBtn.addEventListener(evt.click, () => {
      if (pending) startRound(pending);
    });

    box.replaceChildren(stage, rollBtn, labeledField(STR.enterLabel, entry), startBtn, historyBlock());
  }

  function startRound(letter) {
    stopTimers();
    current = [letter, categories.map(() => '')];
    counts = [];
    phase = PHASE.round;
    persist();
    render();
    live.say(STR.roundStarted(letter));
  }

  function finishRound() {
    stopTimers();
    counts = defaultCounts(current[1], current[0]);
    phase = PHASE.score;
    render();
  }

  function renderRound() {
    const face = div({ class: 'scatter-clock', role: 'timer' });
    const timeUp = async () => {
      face.classList.remove('warn', 'tense'); // .tense's pulse would override the shake
      face.classList.add('danger');
      shake(face);
      live.say(STR.timeUp);
      feel('warn');
      await wait(TIMING.shake, life.signal);
      if (!disposed) finishRound();
    };
    clock = turnClock({
      node: face,
      seconds,
      signal: life.signal,
      say: live.say,
      warnText: STR.tenSeconds,
      format: (left) => clockTime(left * SECOND_MS),
      onTick: (left) => {
        face.setAttribute('aria-label', STR.timeLeft(left));
        if (left === 60 && seconds > 60) live.say(STR.oneMinute);
      },
      onEnd: timeUp,
    });
    const head = div('scatter-head');
    head.append(bigLetter(current[0]), face);
    const list = div('stack tight scatter-fields');
    const fields = [];
    const rows = [];
    let active = 0;
    const select = (i) => {
      active = i;
      rows.forEach((row, n) => row.classList.toggle(cls.active, n === i));
    };
    const goTo = (i) => {
      const next = (i + fields.length) % fields.length;
      select(next);
      const field = fields[next];
      field.focus({ preventScroll: true });
      field.scrollIntoView({ block: 'nearest' });
    };
    categories.forEach((cat, i) => {
      // inputmode none: the on-screen keyboard below types, so the phone's own stays away; a real keyboard still works.
      const field = input({
        class: 'field scatter-input',
        type: 'text',
        maxlength: MAX_ANSWER_LENGTH,
        'aria-label': cat,
        autocomplete: 'off',
        spellcheck: 'false',
        inputmode: 'none',
        enterkeyhint: 'next',
      });
      field.value = current[1][i];
      field.addEventListener(evt.input, () => {
        current[1][i] = field.value;
        persist();
      });
      field.addEventListener(evt.focus, () => select(i));
      field.addEventListener(evt.keydown, (e) => {
        if (e.key !== keys.enter) return;
        e.preventDefault();
        goTo(i + 1);
      });
      const row = div('scatter-field');
      const name = span('scatter-cat', cat);
      name.addEventListener(evt.click, () => goTo(i));
      row.append(name, field);
      list.append(row);
      fields.push(field);
      rows.push(row);
    });

    // Typing from the on-screen keys goes where the caret is; each word starts with a capital.
    const edit = (text, from, to) => {
      const field = fields[active];
      field.setRangeText(text, from, to, 'end');
      field.dispatchEvent(new Event(evt.input));
    };
    const caret = () => {
      const field = fields[active];
      return [field.selectionStart ?? field.value.length, field.selectionEnd ?? field.value.length];
    };
    const typeText = (text) => {
      const [from, to] = caret();
      const value = fields[active].value;
      const before = value.slice(0, from);
      const wordStart = !before || before.endsWith(' ');
      if (text === ' ' && wordStart) return;
      if (value.length - (to - from) + text.length > MAX_ANSWER_LENGTH) return;
      edit(wordStart ? text : text.toLowerCase(), from, to);
    };
    const backspace = () => {
      const [from, to] = caret();
      if (from !== to) edit('', from, to);
      else if (from > 0) edit('', from - 1, from);
    };
    const kb = letterKeyboard({
      onLetter: typeText,
      onBack: backspace,
      backTitle: STR.backspace,
      extra: [
        { text: STR.space, title: STR.space, extra: 'scatter-space', onPress: () => typeText(' ') },
        { text: STR.nextField, title: STR.nextFieldTitle, extra: 'kb-key-wide', onPress: () => goTo(active + 1) },
      ],
    });
    const dock = div('scatter-dock');
    dock.append(kb);
    const done = button(STR.done, STR.doneTitle, 'primary scatter-go');
    done.addEventListener(evt.click, async () => {
      if (!(await confirmDialog({ title: STR.endTitle, message: STR.endMessage, confirmLabel: STR.endGo }))) return;
      if (phase === PHASE.round && !disposed) finishRound();
    });
    box.replaceChildren(head, list, done, dock);
    select(0);
    fields[0]?.focus({ preventScroll: true });
    clock.start();
  }

  function renderScore() {
    const line = div('scatter-scoreline');
    const paint = () => {
      line.textContent = STR.scoreLine(scoreOf(counts), total);
    };
    const head = div('scatter-head');
    head.append(bigLetter(current[0]), line);
    const list = div('stack tight scatter-fields');
    categories.forEach((cat, i) => {
      const answer = current[1][i].trim();
      const tick = span('scatter-tick');
      tick.append(icon(iconId.check));
      const toggle = plainButton(tick, classes('scatter-count', counts[i] && 'active'));
      toggle.setAttribute('aria-pressed', String(counts[i]));
      toggle.setAttribute('aria-label', STR.countsLabel(cat, answer));
      toggle.title = STR.countsTitle(cat);
      toggle.addEventListener(evt.click, () => {
        feel('tap');
        counts[i] = !counts[i];
        toggle.classList.toggle('active', counts[i]);
        toggle.setAttribute('aria-pressed', String(counts[i]));
        paint();
        live.say(line.textContent);
      });
      const text = div('scatter-answer');
      text.append(span('scatter-cat', cat), span(answer ? 'scatter-text' : 'scatter-text muted', answer || STR.noAnswer));
      const row = div('scatter-score-row');
      row.append(text, toggle);
      list.append(row);
    });
    const save = button(STR.save, STR.saveTitle, 'primary scatter-go');
    save.addEventListener(evt.click, () => {
      lastScore = scoreOf(counts);
      rounds = [...rounds, [current[0], lastScore]];
      current = null;
      persist();
      phase = PHASE.saved;
      render();
      live.say(STR.saved(lastScore, total));
      feel('stamp');
    });
    paint();
    box.replaceChildren(head, list, save);
  }

  function renderSaved() {
    const result = p('scatter-result', STR.saved(lastScore, total));
    const next = button(STR.next, STR.next, 'primary scatter-go');
    next.addEventListener(evt.click, () => {
      pending = '';
      phase = PHASE.start;
      render();
    });
    const slot = div('scatter-card-slot');
    box.replaceChildren(result, slot, next, historyBlock());
    rollSaved(result, resultSlot(slot, ctx, { place: 'append' })); // a slot per round, so every good round celebrates
  }

  function playAgain() {
    if (disposed) return;
    rounds = [];
    pending = '';
    phase = PHASE.start;
    persist();
    render();
  }

  async function rollSaved(result, endCard) {
    const to = lastScore;
    await tickingCountUp(result, to, { ms: TIMING.count, format: (n) => STR.saved(n, total), signal: life.signal });
    if (disposed || !result.isConnected) return;
    result.textContent = STR.saved(to, total);
    endCard.show({
      win: isGoodScore(to, total),
      glyph: RESULT_GLYPH,
      title: STR.resultsTitle,
      stats: [
        { label: STR.statRounds, value: rounds.length },
        { label: STR.statBest, value: bestRound(rounds) },
        { label: STR.statTotal, value: totalScore(rounds) },
      ],
      share: { title: STR.resultsTitle, text: shareText(ctx.partyName, rounds.length, totalScore(rounds)) },
      again: {
        onAgain: playAgain,
        confirm: { title: STR.againAsk, message: STR.againMessage, confirmLabel: STR.againGo, danger: true },
      },
    });
  }

  function render() {
    if (disposed) return;
    if (phase === PHASE.round) renderRound();
    else if (phase === PHASE.score) renderScore();
    else if (phase === PHASE.saved) renderSaved();
    else renderStart();
  }

  if (!total) box.replaceChildren(p('muted', STR.empty));
  else render();

  return () => {
    disposed = true;
    life.abort();
    stopTimers();
    box.replaceChildren();
    live.el.remove();
  };
}

function answerKey() {
  return null;
}

function done(def, state) {
  return roundsDone(def, state ?? null) === true;
}

function summary(def, state) {
  const { r } = normaliseState(state, def);
  return r.length ? `${totalScore(r)} pts` : '';
}

export default {
  type: 'scatter',
  label: 'Letter Categories',
  help: STR.help,
  icon: '🗂️',
  blank,
  validate,
  editor,
  play,
  answerKey,
  summary,
  done,
  progress,
};
