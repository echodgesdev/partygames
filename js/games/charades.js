import { button, div, h2, li, p, span, strong, ul } from '../core/dom.js';
import { evt } from '../core/events.js';
import { celebrate, feel } from '../data/juice.js';
import { countUp, wait } from '../core/feel.js';
import { resultCard } from '../components/result-card.js';
import { randomInt } from '../core/math.js';
import { choiceToggle } from '../components/rows.js';
import { listEditor } from '../components/list-editor.js';
import { confirmDialog } from '../components/modal.js';
import {
  DEFAULT_SECONDS,
  MAX_WORD,
  MAX_WORDS,
  MIN_WORDS,
  RECENT_SCORES,
  SECONDS,
  STARTERS,
  addScore,
  bestTurn,
  done as turnsDone,
  markUsed,
  mergeStarters,
  normaliseState,
  pickWord,
  shareText,
  summaryText,
  tensionOf,
  tensionTick,
  turnSeconds,
  unusedIndices,
  validateDef,
  wordsOf,
} from './charades-logic.js';

const STR = {
  hint: 'Words or phrases to act out. One per line, or paste a list. One phone is passed around: the person holding it acts out the word shown while everyone else guesses.',
  placeholder: 'Word or phrase',
  add: 'Add word',
  starter: 'Add starter words',
  secondsLabel: 'Seconds per turn',
  seconds: (n) => `${n}s`,
  tooFew: `Add at least ${MIN_WORDS} words`,
  tooLong: `Words can be up to ${MAX_WORD} characters`,
  badSeconds: 'Pick a turn length from the list',
  passPhone: 'Pass the phone to the next actor',
  wordsLeft: (n) => `${n} ${n === 1 ? 'word' : 'words'} left`,
  start: 'Start turn',
  gotIt: 'Got it',
  skip: 'Skip',
  score: (n) => `${n} correct`,
  timesUp: (n) => `Time's up — ${n} correct`,
  recent: 'Recent turns',
  allPlayed: 'All words played',
  again: 'Shuffle and start again',
  timesUpShort: "Time's up",
  allTitle: 'All words played',
  statBest: 'Best turn',
  statLast: 'Last turn',
  statTurns: 'Turns played',
  againTitle: 'Shuffle and start again?',
  againMessage: 'Every word goes back in the pile and played words are forgotten.',
  empty: 'This game has no words yet.',
  keyTitle: (n) => `${n} words`,
  timerLabel: 'Time left',
  yourWord: (w) => `Your word: ${w}`,
  nextWord: (w) => `Next word: ${w}`,
  gotAnnounce: (n) => `Got it. ${n} correct.`,
  skipAnnounce: 'Skipped.',
  secondsLeft: (n) => `${n} seconds left`,
  timeUpAnnounce: (n) => `Time's up. ${n} correct this turn.`,
  allDoneAnnounce: (n) => `All words played. ${n} correct this turn.`,
};

const TICK_MS = 250;
const MS = 1000;
const WARN_SECONDS = 10;
const TICK_EVERY = 3;
const BEAT_MS = 600;
const SHAKE_MS = 500;
const COUNT_MS = 700;
const SCORE_MS = 300;
const FINISH_GLYPH = '🎭';

function blank() {
  return { w: [] };
}

function validate(def) {
  const problems = validateDef(def);
  const out = [];
  if (problems.words) out.push(STR.tooFew);
  if (problems.long) out.push(STR.tooLong);
  if (problems.seconds) out.push(STR.badSeconds);
  return out;
}

function editor(def, onChange) {
  let words = def?.w ?? [];
  let seconds = turnSeconds(def);
  const emit = () => {
    const next = { w: words };
    if (seconds !== DEFAULT_SECONDS) next.t = seconds;
    onChange(next);
  };
  const box = div('stack tight charades-editor');
  const slot = div('charades-list');
  const options = SECONDS.map((n) => ({ id: n, label: STR.seconds(n) }));
  const toggle = choiceToggle(options, seconds, (n) => {
    if (n === seconds) return;
    seconds = n;
    emit();
  });

  function renderList() {
    slot.replaceChildren(listEditor({
      items: words,
      placeholder: STR.placeholder,
      addLabel: STR.add,
      maxLength: MAX_WORD,
      maxItems: MAX_WORDS,
      onChange: (items) => {
        words = items;
        emit();
      },
    }));
  }

  const starter = button(STR.starter, STR.starter, 'charades-starter');
  starter.addEventListener(evt.click, () => {
    words = mergeStarters(words, STARTERS).items.slice(0, MAX_WORDS);
    renderList();
    emit();
  });
  renderList();
  box.append(span('section-label', STR.secondsLabel), toggle, slot, starter);
  return box;
}

function play(root, ctx) {
  const words = wordsOf(ctx.def);
  const total = unusedIndices(words, []).length;
  const length = turnSeconds(ctx.def);
  let saved = normaliseState(ctx.state, words.length);
  let phase = 'ready';
  let current = -1;
  let got = 0;
  let endAt = 0;
  let timer = 0;
  let last = null;
  let disposed = false;
  let lastSecs = Infinity;
  const life = new AbortController();
  const box = div('stack center charades-play');
  const timerNode = div({ class: 'charades-timer', role: 'timer', 'aria-label': STR.timerLabel });
  const live = div({ class: 'charades-sr', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
  let warned = false;
  const wordNode = strong('charades-word');
  const scoreNode = div('charades-score muted');
  root.replaceChildren(box, live);

  function announce(text) {
    live.textContent = '';
    live.textContent = text;
  }

  function persist() {
    ctx.save({ u: saved.u, s: saved.s });
  }

  function stopTimer() {
    clearInterval(timer);
    timer = 0;
  }

  function leftNow() {
    return unusedIndices(words, saved.u);
  }

  function recentNode() {
    const recent = saved.s.slice(-RECENT_SCORES).reverse();
    if (!recent.length) return null;
    const list = ul('charades-recent');
    recent.forEach((n) => list.append(li('charades-recent-item', String(n))));
    const wrap = div('charades-recent-wrap');
    wrap.append(span('section-label', STR.recent), list);
    return wrap;
  }

  function renderReady() {
    phase = 'ready';
    const left = leftNow();
    if (!total) {
      box.replaceChildren(p('muted', STR.empty));
      return;
    }
    if (!left.length) {
      renderAllDone();
      return;
    }
    const start = button(STR.start, STR.start, 'primary charades-start');
    start.addEventListener(evt.click, startTurn);
    const parts = [];
    let result = null;
    if (last !== null) {
      result = h2('charades-result', STR.timesUp(last));
      parts.push(result);
    }
    parts.push(p('charades-pass', STR.passPhone), div('charades-left', STR.wordsLeft(left.length)), start);
    const recent = recentNode();
    if (recent) parts.push(recent);
    box.replaceChildren(...parts);
    if (result) rollResult(result);
  }

  async function rollResult(node) {
    const to = last;
    node.textContent = STR.timesUpShort;
    await wait(BEAT_MS, life.signal);
    if (disposed) return;
    let steps = 0;
    await countUp(node, to, {
      ms: COUNT_MS,
      format: STR.timesUp,
      onStep: () => (++steps % TICK_EVERY === 0 ? feel('tick') : null),
      signal: life.signal,
    });
    if (disposed) return;
    node.textContent = STR.timesUp(to);
    if (to > 0) {
      feel('good');
      celebrate();
    }
  }

  function finishCard() {
    const turns = saved.s.length;
    return resultCard({
      glyph: FINISH_GLYPH,
      title: STR.allTitle,
      stats: [
        { label: STR.statBest, value: bestTurn(saved.s) },
        { label: STR.statLast, value: saved.s.at(-1) ?? 0 },
        { label: STR.statTurns, value: turns },
      ],
      share: { title: STR.allTitle, text: shareText(ctx.partyName, bestTurn(saved.s)) },
    });
  }

  function renderAllDone() {
    phase = 'done';
    const again = button(STR.again, STR.again, 'primary charades-start');
    again.addEventListener(evt.click, async () => {
      const ok = await confirmDialog({
        title: STR.againTitle,
        message: STR.againMessage,
        confirmLabel: STR.again,
        danger: true,
      });
      if (!ok || disposed) return;
      saved = { u: [], s: saved.s };
      last = null;
      persist();
      renderReady();
    });
    const parts = [];
    if (last !== null) parts.push(h2('charades-result', STR.timesUp(last)));
    parts.push(saved.s.length ? finishCard() : h2('charades-result', STR.allPlayed), again);
    const recent = recentNode();
    if (recent) parts.push(recent);
    box.replaceChildren(...parts);
  }

  function refreshTurn() {
    const secs = Math.max(0, Math.ceil((endAt - Date.now()) / MS));
    timerNode.textContent = String(secs);
    if (secs !== lastSecs) {
      lastSecs = secs;
      const tension = tensionOf(secs);
      timerNode.classList.toggle('warn', tension === 'warn');
      timerNode.classList.toggle('danger', tension === 'danger');
      timerNode.classList.toggle('tense', tension !== '');
      const kind = tensionTick(secs);
      if (kind && length > WARN_SECONDS) feel(kind);
    }
    if (!warned && secs <= WARN_SECONDS && length > WARN_SECONDS) {
      warned = true;
      announce(STR.secondsLeft(WARN_SECONDS));
    }
    wordNode.textContent = words[current];
    scoreNode.textContent = STR.score(got);
  }

  function buildTurn() {
    const gotBtn = button(STR.gotIt, STR.gotIt, 'primary charades-got');
    const skipBtn = button(STR.skip, STR.skip, 'charades-skip');
    gotBtn.addEventListener(evt.click, onGot);
    skipBtn.addEventListener(evt.click, onSkip);
    const card = div('charades-card');
    card.append(wordNode);
    const actions = div('charades-actions');
    actions.append(skipBtn, gotBtn);
    box.replaceChildren(timerNode, card, scoreNode, actions);
  }

  function startTurn() {
    phase = 'turn';
    got = 0;
    warned = false;
    lastSecs = Infinity;
    timerNode.className = 'charades-timer';
    last = null;
    current = pickWord(leftNow(), -1, randomInt);
    endAt = Date.now() + length * MS;
    buildTurn();
    refreshTurn();
    announce(STR.yourWord(words[current]));
    box.querySelector('.charades-got')?.focus();
    stopTimer();
    timer = setInterval(() => {
      if (Date.now() >= endAt) timeUp();
      else refreshTurn();
    }, TICK_MS);
  }

  function swapWord() {
    wordNode.classList.remove('charades-swap');
    void wordNode.offsetWidth;
    wordNode.classList.add('charades-swap');
  }

  function onGot() {
    if (phase !== 'turn') return;
    feel('good');
    got += 1;
    saved = { u: markUsed(saved.u, current), s: saved.s };
    persist();
    const left = leftNow();
    if (!left.length) {
      endTurn();
      return;
    }
    current = pickWord(left, current, randomInt);
    refreshTurn();
    swapWord();
    countUp(scoreNode, got, { from: got - 1, ms: SCORE_MS, format: STR.score, signal: life.signal });
    announce(`${STR.gotAnnounce(got)} ${STR.nextWord(words[current])}`);
  }

  function onSkip() {
    if (phase !== 'turn') return;
    feel('bad');
    current = pickWord(leftNow(), current, randomInt);
    refreshTurn();
    swapWord();
    announce(`${STR.skipAnnounce} ${STR.nextWord(words[current])}`);
  }

  async function timeUp() {
    if (phase !== 'turn') return;
    phase = 'timesup';
    stopTimer();
    timerNode.textContent = '0';
    timerNode.classList.remove('warn');
    timerNode.classList.add('danger', 'shake');
    feel('bad');
    await wait(SHAKE_MS, life.signal);
    if (disposed) return;
    phase = 'turn';
    endTurn();
  }

  function endTurn() {
    if (phase !== 'turn') return;
    stopTimer();
    last = got;
    saved = { u: saved.u, s: addScore(saved.s, got) };
    persist();
    renderReady();
    announce(leftNow().length ? STR.timeUpAnnounce(got) : STR.allDoneAnnounce(got));
    box.querySelector('.charades-start')?.focus();
  }

  renderReady();
  return () => {
    disposed = true;
    life.abort();
    stopTimer();
  };
}

function answerKey(def) {
  const words = wordsOf(def).filter(Boolean);
  const box = div('stack tight charades-key');
  const list = ul('charades-key-list');
  words.forEach((w) => list.append(li('charades-key-item', w)));
  box.append(span('section-label', STR.keyTitle(words.length)), list);
  return box;
}

function summary(def, state) {
  return summaryText(def, state);
}

function done(def, state) {
  return turnsDone(state ?? null) === true;
}

export default {
  type: 'charades',
  label: 'Charades',
  help: STR.hint,
  icon: '\u{1F3AD}',
  blank,
  validate,
  editor,
  play,
  answerKey,
  summary,
  done,
};
