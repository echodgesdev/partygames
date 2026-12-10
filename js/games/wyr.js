import { button, cls, div, labeledButton, li, p, plainButton, span, ul } from '../core/dom.js';
import { feel } from '../data/juice.js';
import { endGame, liveRegion } from '../ui/game-kit.js';
import { evt } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { confirmDialog } from '../ui/modal.js';
import { listEditor } from '../ui/list-editor.js';
import { meter } from '../ui/parts.js';
import { toast } from '../ui/toast.js';
import {
  MAX_QUESTIONS,
  MAX_SIDE,
  cleanPairs,
  isDone,
  leaning,
  mergeStarters,
  nextPosition,
  orderFor,
  pickOf,
  picksFrom,
  positionFrom,
  prevPosition,
  shareText,
  sideCounts,
  stateFor,
  summaryText,
  togglePick,
  validateDef,
  wyrSeed,
  progress,
} from './wyr-logic.js';

const STARTERS = [
  ['Be able to fly', 'Be able to turn invisible'],
  ['Only eat pizza for a year', 'Never eat pizza again'],
  ['Always be too hot', 'Always be too cold'],
  ['Have a rewind button for your life', 'Have a pause button for your life'],
  ['Talk to animals', 'Speak every human language'],
  ['Live in a treehouse', 'Live on a houseboat'],
  ['Have a pet dragon', 'Have a pet unicorn'],
  ['Never have to sleep', 'Never have to eat'],
  ['Be the funniest person in the room', 'Be the smartest person in the room'],
  ['Have hands for feet', 'Have feet for hands'],
  ['Explore the deep ocean', 'Explore outer space'],
  ['Only whisper', 'Only shout'],
  ['Have a personal chef', 'Have a personal chauffeur'],
  ['Win a huge prize but share it with everyone', 'Win a small prize all to yourself'],
  ['Always arrive 20 minutes early', 'Always arrive 20 minutes late'],
  ['Eat ice cream for every meal', 'Eat pancakes for every meal'],
  ['Have a rainbow-colored tail', 'Have wings like a butterfly'],
  ['Be able to teleport', 'Be able to read minds'],
  ['Live without music', 'Live without films'],
  ['Have a snow day every week', 'Have a beach day every week'],
  ['Be famous for something silly', 'Be unknown but incredibly happy'],
  ['Have a giant slide instead of stairs', 'Have a fireman pole instead of stairs'],
  ['Travel back to the age of dinosaurs', 'Travel forward to the year 3000'],
  ['Only wear costumes', 'Only wear pajamas'],
  ['Be able to pause time', 'Be able to fast-forward time'],
  ['Have a robot that does your chores', 'Have a robot best friend'],
  ['Always have to sing instead of talk', 'Always have to dance when you walk'],
  ['Have unlimited candy', 'Have unlimited vacations'],
  ['Be a superhero with no secret identity', 'Be a secret superhero nobody knows about'],
  ['Eat a spoonful of hot sauce', 'Eat a spoonful of plain flour'],
];

const STR = {
  placeholderA: 'Option A',
  placeholderB: 'Option B',
  add: 'Add Question',
  starters: 'Add Starter Questions',
  startersAdded: (n) => `Added ${n} starter ${n === 1 ? 'question' : 'questions'}`,
  startersNone: 'Starter questions are already in the list',
  hint: 'Each row is a "would you rather" with two options, A and B. Add at least 3. Each guest sees them in their own order. Tap "Add Starter Questions" for a family-friendly set.',
  empty: 'This game has no questions yet.',
  resultsTitle: 'Your Answers',
  statAnswered: 'Answered',
  statSideA: 'Went With A',
  statSideB: 'Went With B',
  leanA: "You're mostly an A-side person",
  leanB: "You're mostly a B-side person",
  leanNone: "You're split down the middle",
  splitLabel: (a, b) => `A ${a}, B ${b}`,
  lead: 'Would you rather…',
  or: 'or',
  optionLabel: (letter, text) => `Option ${letter}: ${text}`,
  picked: (text) => `You picked: ${text}`,
  cleared: 'Pick cleared',
  next: 'Next',
  skip: 'Skip',
  back: 'Back',
  progress: (n, total) => `${n} of ${total}`,
  allDone: "That's all of them!",
  summaryTitle: 'Your Picks',
  noPicks: 'You did not pick any. Go back to try some!',
  pickedOver: (a, b) => `${a} (over ${b})`,
  again: 'Start again',
  againTitle: 'Start again?',
  againMessage: 'This clears your picks and goes back to the first question.',
  againConfirm: 'Start again',
};

const LETTERS = ['A', 'B'];
const SPLIT_DELAY_MS = 120;

function blank() {
  return { q: [] };
}

function validate(def) {
  return validateDef(def);
}

function editor(def, onChange) {
  let items = Array.isArray(def?.q) ? def.q.map((x) => [String(x?.[0] ?? ''), String(x?.[1] ?? '')]) : [];
  const box = div('stack tight');
  const host = div();
  const starters = button(STR.starters, STR.starters, 'wyr-starters');

  function mount() {
    host.replaceChildren(
      listEditor({
        items,
        placeholder: STR.placeholderB,
        addLabel: STR.add,
        maxLength: MAX_SIDE,
        maxItems: MAX_QUESTIONS,
        secondary: { placeholder: STR.placeholderA, maxLength: MAX_SIDE },
        onChange: (next) => {
          items = next;
          onChange({ q: items });
        },
      }),
    );
  }

  starters.addEventListener(evt.click, () => {
    const have = cleanPairs({ q: items });
    const room = Math.max(0, MAX_QUESTIONS - have.length);
    const merged = mergeStarters(have, STARTERS);
    const added = Math.min(merged.added, room);
    if (!added) {
      toast(STR.startersNone);
      return;
    }
    items = merged.items.slice(0, have.length + added);
    mount();
    onChange({ q: items });
    toast(STR.startersAdded(added));
  });

  mount();
  box.append(starters, host);
  return box;
}

function play(root, ctx) {
  const pairs = cleanPairs(ctx.def);
  const box = div('wyr-box');
  if (!pairs.length) {
    box.append(p('muted', STR.empty));
    root.replaceChildren(box);
    return () => {};
  }

  const count = pairs.length;
  const order = orderFor(count, wyrSeed(ctx.gameId, ctx.guest));
  let picks = picksFrom(ctx.state, count);
  let pos = positionFrom(ctx.state, count);
  let splitTimer = 0;

  const bar = meter();
  const lead = span('wyr-lead', STR.lead);
  const sides = [0, 1].map((s) => {
    const text = span('wyr-text');
    const node = plainButton(text, `wyr-side wyr-side-${LETTERS[s].toLowerCase()}`);
    const tag = span('wyr-letter', LETTERS[s]);
    node.prepend(tag);
    node.addEventListener(evt.click, () => onPick(s));
    return { node, text };
  });
  const or = span('wyr-or', STR.or);
  const result = p('wyr-result');
  const backBtn = labeledButton(iconId.chevronLeft, STR.back, 'wyr-back');
  backBtn.setAttribute('aria-label', STR.back);
  const nextBtn = labeledButton(null, STR.skip, 'wyr-next');
  const actions = div('wyr-actions');
  actions.append(backBtn, nextBtn);
  const live = liveRegion();
  const card = div('wyr-card');
  card.append(lead, sides[0].node, or, sides[1].node, result, actions);

  const cheer = p('wyr-cheer', STR.allDone);
  const summaryHead = div('section-label', STR.summaryTitle);
  const list = ul('wyr-list');
  const again = button(STR.again, STR.again, 'wyr-again');
  const finish = div('wyr-finish');
  const cardSlot = div('wyr-card-slot');
  const splitA = span('wyr-split-a');
  const splitB = span('wyr-split-b');
  const split = div({ class: 'wyr-split', role: 'img' });
  split.append(splitA, splitB);
  finish.append(cheer, cardSlot, summaryHead, list, again);
  const LEAN = { a: STR.leanA, b: STR.leanB, '': STR.leanNone };

  function renderCard(win) {
    const [a, b] = sideCounts(picks);
    const sum = a + b;
    split.setAttribute('aria-label', STR.splitLabel(a, b));
    splitA.style.flexGrow = '1';
    splitB.style.flexGrow = '1';
    cardSlot.replaceChildren(
      endGame({
        win,
        glyph: '🤷',
        title: STR.resultsTitle,
        sub: LEAN[leaning(picks)],
        stats: [
          { label: STR.statAnswered, value: sum },
          { label: STR.statSideA, value: a },
          { label: STR.statSideB, value: b },
        ],
        share: { title: STR.resultsTitle, text: shareText(ctx.partyName, sum) },
        actions: [split],
      }),
    );
    clearTimeout(splitTimer);
    splitTimer = setTimeout(() => {
      splitA.style.flexGrow = String(sum ? a : 1);
      splitB.style.flexGrow = String(sum ? b : 1);
    }, SPLIT_DELAY_MS);
  }

  function renderSummary() {
    list.replaceChildren();
    const sorted = [...picks].sort((x, y) => order.indexOf(x[0]) - order.indexOf(y[0]));
    if (!sorted.length) {
      list.append(li('wyr-none', STR.noPicks));
      return;
    }
    for (const [q, s] of sorted) {
      const pair = pairs[q];
      const item = li('wyr-pick');
      item.append(span('wyr-pick-text', STR.pickedOver(pair[s], pair[1 - s])));
      list.append(item);
    }
  }

  function render(fresh, win = false) {
    const finished = pos >= count;
    card.hidden = finished;
    finish.hidden = !finished;
    bar.set(Math.min(pos + 1, count) / count, finished ? STR.progress(count, count) : STR.progress(pos + 1, count));
    if (finished) {
      renderSummary();
      if (fresh) renderCard(win);
      return;
    }
    const q = order[pos];
    const mine = pickOf(picks, q);
    sides.forEach(({ node, text }, s) => {
      text.textContent = pairs[q][s];
      node.setAttribute('aria-label', STR.optionLabel(LETTERS[s], pairs[q][s]));
      node.setAttribute('aria-pressed', String(mine === s));
      node.classList.toggle('wyr-chosen', mine === s);
      node.classList.toggle('wyr-other', mine !== null && mine !== s);
    });
    result.hidden = mine === null;
    result.textContent = mine === null ? '' : STR.picked(pairs[q][mine]);
    nextBtn.replaceChildren(mine === null ? STR.skip : STR.next);
    nextBtn.classList.toggle('primary', mine !== null);
    backBtn.disabled = pos === 0;
    if (fresh) {
      card.classList.remove('wyr-in');
      void card.offsetWidth;
      card.classList.add('wyr-in');
    }
  }

  function commit(nextPicks, nextPos) {
    const moved = nextPos !== pos;
    picks = nextPicks;
    pos = nextPos;
    ctx.save(stateFor(picks, pos));
    render(moved, moved && pos >= count);
    if (moved) live.say(pos >= count ? STR.allDone : STR.progress(pos + 1, count));
  }

  function onPick(s) {
    if (pos >= count) return;
    feel('tap');
    const next = togglePick(picks, order[pos], s);
    commit(next, pos);
    live.say(pickOf(next, order[pos]) === null ? STR.cleared : STR.picked(pairs[order[pos]][s]));
  }

  const onNext = () => {
    feel('tap');
    if (pos < count) commit(picks, nextPosition(pos, count));
  };
  const onBack = () => {
    feel('tap');
    commit(picks, prevPosition(pos));
  };
  const onAgain = async () => {
    const ok = await confirmDialog({ title: STR.againTitle, message: STR.againMessage, confirmLabel: STR.againConfirm, danger: true });
    if (ok) commit([], 0);
  };

  nextBtn.addEventListener(evt.click, onNext);
  backBtn.addEventListener(evt.click, onBack);
  again.addEventListener(evt.click, onAgain);

  box.append(live.el, bar.el, card, finish);
  root.replaceChildren(box);
  render(true);
  return () => clearTimeout(splitTimer);
}

function answerKey() {
  return null;
}

function summary(def, state) {
  return summaryText(def, state);
}

function done(def, state) {
  return isDone(def, state ?? null) === true;
}

export default {
  type: 'wyr',
  label: 'Would You Rather',
  help: STR.hint,
  icon: '🤷',
  blank,
  validate,
  editor,
  play,
  answerKey,
  summary,
  done,
  progress,
};
