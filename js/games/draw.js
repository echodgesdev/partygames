import { cls, div, labeledButton, li, ol, p, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { wait } from '../core/feel.js';
import { iconId } from '../core/icons.js';
import { randomInt } from '../core/math.js';
import { feel } from '../data/juice.js';
import { resultCard } from '../components/result-card.js';
import { confirmDialog } from '../components/modal.js';
import { listEditor } from '../components/list-editor.js';
import {
  MAX_NAME,
  MAX_PRIZE,
  cleanList,
  drawWinner,
  drawnText,
  eligible,
  problems,
  undoLast,
  winnersFrom,
} from './draw-logic.js';

const ROLL_MS = 1500;
const FIRST_DELAY = 60;
const SLOW_FACTOR = 1.1;
const SILENCE_MS = 400;
const TROPHY = '🏆';

const STR = {
  hint: 'List the prizes in the order you will draw them, and everyone in the hat. Each person wins at most once, so you need at least as many names as prizes. Results stay on the host phone.',
  prizeTitle: 'Prizes',
  prizePlaceholder: 'Prize',
  prizeAdd: 'Add prize',
  nameTitle: 'Names in the hat',
  namePlaceholder: 'Name',
  nameAdd: 'Add person',
  copy: 'Use guest list',
  replaceTitle: 'Replace the names?',
  replaceMessage: 'This replaces the names you have typed with the guest list.',
  replace: 'Replace',
  noPrizes: 'Add at least one prize',
  noNames: 'Add at least one name',
  tooMany: 'You need at least as many names as prizes',
  empty: 'No prizes yet.',
  notDrawn: 'Not drawn yet',
  draw: (prize) => `Draw: ${prize}`,
  wins: (name, prize) => `${name} wins ${prize}`,
  undo: 'Undo last draw',
  start: 'Start over',
  startTitle: 'Start over?',
  startMessage: 'This clears every winner and lets you draw again.',
  allDone: 'All prizes drawn!',
  drawing: 'Drawing',
  undone: 'Last draw undone',
  cleared: 'All winners cleared',
  guestNote: 'The host draws the winners.',
};

const PROBLEM_TEXT = {
  prizes: STR.noPrizes,
  names: STR.noNames,
  tooMany: STR.tooMany,
};

function blank() {
  return { p: [], n: [] };
}

function validate(def) {
  return problems(def).map((code) => PROBLEM_TEXT[code]);
}

function editor(def, onChange, ctx) {
  const box = div('stack');
  let prizes = def?.p ?? [];
  let people = def?.n ?? [];
  const holder = div();
  const copy = labeledButton(iconId.users, STR.copy);

  function emit() {
    onChange({ p: prizes, n: people });
  }
  function mountNames() {
    holder.replaceChildren(listEditor({
      items: people,
      placeholder: STR.namePlaceholder,
      addLabel: STR.nameAdd,
      maxLength: MAX_NAME,
      onChange: (next) => {
        people = next;
        emit();
      },
    }));
  }
  copy.addEventListener(evt.click, async () => {
    const guestNames = (ctx?.guests ?? []).map((g) => g.name.trim()).filter(Boolean);
    if (!guestNames.length) return;
    if (people.some((n) => n.trim()) && !(await confirmDialog({
      title: STR.replaceTitle,
      message: STR.replaceMessage,
      confirmLabel: STR.replace,
    }))) return;
    people = guestNames.map((n) => n.slice(0, MAX_NAME));
    mountNames();
    emit();
  });

  mountNames();
  box.append(
    div('section-label', STR.prizeTitle),
    listEditor({
      items: prizes,
      placeholder: STR.prizePlaceholder,
      addLabel: STR.prizeAdd,
      maxLength: MAX_PRIZE,
      onChange: (next) => {
        prizes = next;
        emit();
      },
    }),
    div('section-label', STR.nameTitle),
    copy,
    holder,
  );
  return box;
}

function prizeRow(pos, prize, winner, showWinner) {
  const item = li('draw-item');
  const text = div('draw-text');
  text.append(span('draw-prize', prize));
  if (showWinner) text.append(span('draw-winner', winner ?? STR.notDrawn));
  item.append(span({ class: 'draw-num', 'aria-hidden': 'true' }, String(pos + 1)), text);
  item.classList.toggle(cls.done, winner != null);
  return item;
}

function playGuest(root, prizes) {
  const box = div('draw-box');
  const list = ol('draw-items');
  list.append(...prizes.map((prize, i) => prizeRow(i, prize, null, false)));
  box.append(p('draw-note', STR.guestNote), list);
  root.replaceChildren(box);
}

function playHost(root, ctx, prizes, people) {
  let winners = winnersFrom(ctx.state, people.length, prizes.length);
  let rolling = false;
  let disposed = false;
  const abort = new AbortController();
  let shown = null;

  const box = div('draw-box');
  const stage = div('draw-stage');
  const live = p({ class: 'draw-sr', role: 'status', 'aria-live': 'polite' });
  const stageName = div('draw-stage-name');
  const stageSub = div('draw-stage-sub');
  stage.append(stageName, stageSub);
  const drawLabel = span();
  const drawBtn = labeledButton(iconId.dice, drawLabel, 'primary draw-go');
  const done = div('draw-done-slot');
  const list = ol('draw-items');
  const undo = labeledButton(iconId.rotateLeft, STR.undo);
  const start = labeledButton(iconId.trashCan, STR.start, 'danger');
  const actions = div('draw-actions');
  actions.append(undo, start);

  function render() {
    const next = winners.length;
    const finished = next >= prizes.length;
    list.replaceChildren(...prizes.map((prize, i) => prizeRow(i, prize, i < next ? people[winners[i]] : null, true)));
    drawLabel.textContent = STR.draw(prizes[next] ?? '');
    drawBtn.hidden = finished;
    done.hidden = !finished;
    done.replaceChildren(...(finished ? [resultCard({
      glyph: TROPHY,
      title: STR.allDone,
      stats: prizes.map((prize, i) => ({ label: prize, value: people[winners[i]] ?? '' })),
    })] : []));
    drawBtn.disabled = rolling || finished;
    undo.disabled = rolling || !winners.length;
    start.disabled = rolling || !winners.length;
    stage.hidden = !shown;
    stage.classList.toggle('rolling', rolling);
    stage.setAttribute('aria-hidden', String(rolling));
    stageName.textContent = shown?.name ?? '';
    stageSub.textContent = shown?.sub ?? '';
  }

  function land(index) {
    rolling = false;
    winners = [...winners, index];
    ctx.save({ w: winners });
    shown = { name: people[index], sub: STR.wins(people[index], prizes[winners.length - 1]) };
    const hadFocus = document.activeElement === document.body;
    render();
    live.textContent = winners.length >= prizes.length ? `${shown.sub}. ${STR.allDone}` : shown.sub;
    if (hadFocus && !drawBtn.hidden) drawBtn.focus();
    stageName.classList.remove('draw-in');
    void stageName.offsetWidth;
    stageName.classList.add('draw-in');
    feel('good');
  }

  async function startRoll() {
    if (rolling || winners.length >= prizes.length) return;
    const pick = drawWinner(people.length, winners, randomInt);
    if (pick < 0) return;
    const pool = eligible(people.length, winners);
    const flick = () => ({ name: people[pool[randomInt(pool.length)]], sub: TROPHY });
    rolling = true;
    feel('tap');
    live.textContent = STR.drawing;
    let elapsed = 0;
    let delay = FIRST_DELAY;
    shown = flick();
    render();
    while (elapsed < ROLL_MS && !disposed) {
      feel('tick');
      await wait(delay, abort.signal);
      elapsed += delay;
      delay *= SLOW_FACTOR;
      shown = flick();
      stageName.textContent = shown.name;
    }
    await wait(SILENCE_MS, abort.signal);
    if (!disposed) land(pick);
  }

  drawBtn.addEventListener(evt.click, startRoll);
  undo.addEventListener(evt.click, () => {
    if (rolling || !winners.length) return;
    winners = undoLast(winners);
    shown = null;
    ctx.save({ w: winners });
    render();
    live.textContent = STR.undone;
  });
  start.addEventListener(evt.click, async () => {
    if (rolling || !winners.length) return;
    const ok = await confirmDialog({
      title: STR.startTitle,
      message: STR.startMessage,
      confirmLabel: STR.start,
      danger: true,
    });
    if (!ok || rolling) return;
    winners = [];
    shown = null;
    ctx.save({ w: winners });
    render();
    live.textContent = STR.cleared;
  });

  box.append(stage, live, drawBtn, done, list, actions);
  root.replaceChildren(box);
  render();
  return () => {
    disposed = true;
    abort.abort();
  };
}

function play(root, ctx) {
  const prizes = cleanList(ctx.def?.p);
  const people = cleanList(ctx.def?.n);
  if (!prizes.length) {
    root.replaceChildren(div('draw-box', p('muted', STR.empty)));
    return () => {};
  }
  if (ctx.isHost && people.length) return playHost(root, ctx, prizes, people);
  playGuest(root, prizes);
  return () => {};
}

function answerKey() {
  return null;
}

function summary(def, state) {
  const total = cleanList(def?.p).length;
  const drawn = winnersFrom(state, cleanList(def?.n).length, total).length;
  return drawnText(drawn, total);
}

export default {
  type: 'draw',
  label: 'Prize Draw',
  help: STR.hint,
  icon: '🏆',
  blank,
  validate,
  editor,
  play,
  answerKey,
  summary,
};
