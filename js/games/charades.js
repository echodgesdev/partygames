import { button, div, h2, li, p, span, strong, ul } from '../core/dom.js';
import { evt } from '../core/events.js';
import { feel } from '../data/juice.js';
import { countUp } from '../core/feel.js';
import { WARN_SECONDS } from '../core/turn-timer.js';
import { liveRegion, resultSlot, turnClock } from '../ui/game-kit.js';
import { randomInt, plural } from '../core/math.js';
import { confirmDialog } from '../ui/modal.js';
import { rollScore, shakeTimeUp, swapWord, validateWords, wordsEditor } from './word-turns.js';
import {
  MAX_WORD,
  MIN_WORDS,
  RECENT_SCORES,
  STARTERS,
  addScore,
  bestTurn,
  done as turnsDone,
  markUsed,
  normaliseState,
  pickWord,
  shareText,
  summaryText,
  turnSeconds,
  unusedIndices,
  wordsOf,
  progress,
} from './charades-logic.js';

const STR = {
  hint: 'Words or phrases to act out. One per line, or paste a list. One phone is passed around: the person holding it acts out the word shown while everyone else guesses.',
  placeholder: 'Word or phrase',
  add: 'Add Word',
  starter: 'Add Starter Words',
  secondsLabel: 'Seconds Per Turn',
  seconds: (n) => `${n}s`,
  tooFew: `Add at least ${MIN_WORDS} words`,
  tooLong: `Words can be up to ${MAX_WORD} characters`,
  badSeconds: 'Pick a turn length from the list',
  passPhone: 'Pass the phone to the next actor',
  wordsLeft: (n) => `${n} ${plural(n, 'word')} left`,
  start: 'Start Turn',
  gotIt: 'Got It',
  skip: 'Skip',
  score: (n) => `${n} correct`,
  timesUp: (n) => `Time's up — ${n} correct`,
  recent: 'Recent Turns',
  allPlayed: 'All Words Played',
  again: 'Shuffle And Start Over',
  timesUpShort: "Time's up",
  allTitle: 'All Words Played',
  statBest: 'Best Turn',
  statLast: 'Last Turn',
  statTurns: 'Turns Played',
  againTitle: 'Shuffle And Start Over?',
  againMessage: 'Every word goes back in the pile and played words are forgotten.',
  empty: 'This game has no words yet.',
  keyTitle: (n) => `${n} words`,
  timerLabel: 'Time left',
  yourWord: (w) => `Your word: ${w}`,
  nextWord: (w) => `Next word: ${w}`,
  gotAnnounce: (n) => `Got it. ${n} correct.`,
  skipAnnounce: 'Skipped.',
  secondsLeft: (n) => `${n} ${plural(n, 'second')} left`,
  timeUpAnnounce: (n) => `Time's up. ${n} correct this turn.`,
  allDoneAnnounce: (n) => `All words played. ${n} correct this turn.`,
};

const SCORE_MS = 300;
const FINISH_GLYPH = '🎭';

function blank() {
  return { w: [] };
}

function validate(def) {
  return validateWords(def, STR, 'charades');
}

function editor(def, onChange) {
  return wordsEditor({ type: 'charades', def, onChange, STR, starters: STARTERS });
}

function play(root, ctx) {
  const words = wordsOf(ctx.def);
  const total = unusedIndices(words, []).length;
  const length = turnSeconds(ctx.def);
  let saved = normaliseState(ctx.state, words.length);
  let phase = 'ready';
  let current = -1;
  let got = 0;
  let last = null;
  let disposed = false;
  const life = new AbortController();
  const box = div('stack center charades-play');
  const timerNode = div({ class: 'charades-timer', role: 'timer', 'aria-label': STR.timerLabel });
  const live = liveRegion();
  const wordNode = strong('charades-word');
  const scoreNode = div('charades-score muted');
  root.replaceChildren(box, live.el);
  const endHost = div('result-slot');
  const endCard = resultSlot(endHost, ctx, { place: 'append' });
  const clock = turnClock({
    node: timerNode,
    seconds: length,
    signal: life.signal,
    say: live.say,
    warnText: STR.secondsLeft(WARN_SECONDS),
    onEnd: timeUp,
  });

  function persist() {
    ctx.save({ u: saved.u, s: saved.s });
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
    node.textContent = STR.timesUpShort;
    await rollScore(node, last, { format: STR.timesUp, signal: life.signal, alive: () => !disposed });
  }

  function finishCard() {
    const turns = saved.s.length;
    endCard.show({
      glyph: FINISH_GLYPH,
      title: STR.allTitle,
      stats: [
        { label: STR.statBest, value: bestTurn(saved.s) },
        { label: STR.statLast, value: saved.s.at(-1) ?? 0 },
        { label: STR.statTurns, value: turns },
      ],
      share: { title: STR.allTitle, text: shareText(ctx.partyName, bestTurn(saved.s)) },
    });
    return endHost;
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
      endCard.clear();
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
    timerNode.className = 'charades-timer';
    last = null;
    current = pickWord(leftNow(), -1, randomInt);
    buildTurn();
    refreshTurn();
    live.say(STR.yourWord(words[current]));
    box.querySelector('.charades-got')?.focus();
    clock.start();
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
    swapWord(wordNode, 'charades');
    countUp(scoreNode, got, { from: got - 1, ms: SCORE_MS, format: STR.score, signal: life.signal });
    live.say(`${STR.gotAnnounce(got)} ${STR.nextWord(words[current])}`);
  }

  function onSkip() {
    if (phase !== 'turn') return;
    feel('bad');
    current = pickWord(leftNow(), current, randomInt);
    refreshTurn();
    swapWord(wordNode, 'charades');
    live.say(`${STR.skipAnnounce} ${STR.nextWord(words[current])}`);
  }

  async function timeUp() {
    if (phase !== 'turn') return;
    phase = 'timesup';
    await shakeTimeUp(timerNode, life.signal);
    if (disposed) return;
    phase = 'turn';
    endTurn();
  }

  function endTurn() {
    if (phase !== 'turn') return;
    clock.stop();
    last = got;
    saved = { u: saved.u, s: addScore(saved.s, got) };
    persist();
    renderReady();
    live.say(leftNow().length ? STR.timeUpAnnounce(got) : STR.allDoneAnnounce(got));
    box.querySelector('.charades-start')?.focus();
  }

  renderReady();
  return () => {
    disposed = true;
    life.abort();
    clock.stop();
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
  progress,
};
