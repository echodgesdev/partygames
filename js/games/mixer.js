import { button, cls, div, input, li, p, plainButton, span, ul } from '../core/dom.js';
import { celebrate, feel } from '../data/juice.js';
import { wait } from '../core/feel.js';
import { resultCard } from '../components/result-card.js';
import { evt, keys } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { listEditor } from '../components/list-editor.js';
import { meter } from '../components/parts.js';
import { toast } from '../components/toast.js';
import {
  MAX_NAME,
  MAX_QUESTION,
  MAX_QUESTIONS,
  askedFrom,
  cleanQuestions,
  currentFrom,
  isAsked,
  isDone,
  markAsked,
  mergeStarters,
  mixerSeed,
  nextQuestion,
  orderFor,
  peopleMet,
  shareText,
  stateFor,
  summaryText,
  unmarkAsked,
  validateDef,
} from './mixer-logic.js';

const SLIDE_MS = 220;

const STARTERS = [
  'What is the best thing that happened to you this week?',
  'What is your favourite way to spend a free Saturday?',
  'What is the best meal you have ever eaten?',
  'Where is the most memorable place you have travelled to?',
  'What is a hobby you could talk about for an hour?',
  'What was your first job?',
  'What is your go-to karaoke song?',
  'Which film can you watch over and over?',
  'What is the best gift you have ever received?',
  'If you could have dinner with anyone, who would it be?',
  'What is your hidden talent?',
  'What is the kindest thing a stranger has done for you?',
  'If you could instantly master any skill, what would it be?',
  'What was your favourite thing to do as a kid?',
  'What is a small thing that always makes your day better?',
  'What is the best concert or show you have been to?',
  'If you could live anywhere for a year, where would it be?',
  'What is your comfort food?',
  'What is something you are looking forward to?',
  'Which book or show have you recommended most often?',
  'What is the funniest thing that has happened to you recently?',
  'What is your dream holiday?',
  'What is the best piece of advice you have been given?',
  'If you won a free day off tomorrow, how would you spend it?',
  'How do you know the host?',
];

const STR = {
  placeholder: 'A question to ask someone',
  add: 'Add question',
  starters: 'Add starter questions',
  startersAdded: (n) => `Added ${n} starter ${n === 1 ? 'question' : 'questions'}`,
  startersNone: 'Starter questions are already in the list',
  hint: 'Questions guests use to start conversations. Each guest sees them in their own order. Tap "Add starter questions" for a warm, ready-made set.',
  empty: 'This game has no questions yet.',
  lead: 'Ask someone…',
  asked: 'Asked!',
  skip: 'Skip',
  whoLabel: 'Who did you ask? (optional)',
  whoPlaceholder: 'Who did you ask? (optional)',
  progress: (n, total) => `${n} of ${total} asked`,
  allDone: 'You have asked everyone a question! 🎉',
  resultsTitle: 'Mixer done',
  statAsked: 'Questions asked',
  statMet: 'People met',
  listTitle: 'All questions',
  askedBy: (name) => `Asked: ${name}`,
  askedNoName: 'Asked',
  announceAsked: (progress, next) => `Asked! ${progress}.${next ? ` Next: ${next}` : ''}`,
  rowLabel: (text, asked, name) => (asked ? `${text}, asked${name ? `: ${name}` : ''}. Tap to undo.` : `${text}. Tap to ask this one.`),
};

function blank() {
  return { q: [] };
}

function validate(def) {
  return validateDef(def);
}

function editor(def, onChange) {
  let items = Array.isArray(def?.q) ? [...def.q] : [];
  const box = div('stack tight');
  const host = div();
  const starters = button(STR.starters, STR.starters, 'mixer-starters');

  function mount() {
    host.replaceChildren(
      listEditor({
        items,
        placeholder: STR.placeholder,
        addLabel: STR.add,
        maxLength: MAX_QUESTION,
        maxItems: MAX_QUESTIONS,
        onChange: (next) => {
          items = next;
          onChange({ q: items });
        },
      }),
    );
  }

  starters.addEventListener(evt.click, () => {
    const merged = mergeStarters(cleanQuestions({ q: items }), STARTERS.slice(0, Math.max(0, MAX_QUESTIONS - cleanQuestions({ q: items }).length)));
    if (!merged.added) {
      toast(STR.startersNone);
      return;
    }
    items = merged.items;
    mount();
    onChange({ q: items });
    toast(STR.startersAdded(merged.added));
  });

  mount();
  box.append(starters, host);
  return box;
}

function play(root, ctx) {
  const questions = cleanQuestions(ctx.def);
  const box = div('mixer-box');
  if (!questions.length) {
    box.append(p('muted', STR.empty));
    root.replaceChildren(box);
    return () => {};
  }

  const order = orderFor(questions.length, mixerSeed(ctx.gameId, ctx.guest));
  let asked = askedFrom(ctx.state, questions.length);
  let current = currentFrom(ctx.state, order, asked);
  let busy = false;
  const life = new AbortController();

  const bar = meter();
  const lead = span('mixer-lead', STR.lead);
  const text = p('mixer-question');
  const who = input({ class: 'field mixer-who', type: 'text', maxlength: MAX_NAME, placeholder: STR.whoPlaceholder, 'aria-label': STR.whoLabel, autocomplete: 'off' });
  const askedBtn = button(STR.asked, STR.asked, 'primary mixer-asked');
  const skipBtn = button(STR.skip, STR.skip, 'mixer-skip');
  const actions = div('mixer-actions');
  actions.append(askedBtn, skipBtn);
  const live = div({ class: 'mixer-sr', role: 'status', 'aria-live': 'polite' });
  const card = div('mixer-card');
  card.append(lead, text, who, actions);
  const cheer = p('mixer-cheer', STR.allDone);
  const cardSlot = div('mixer-card-slot');
  const list = ul('mixer-list');
  const rows = questions.map((q, index) => {
    const tick = span('mixer-tick');
    tick.append(icon(iconId.check));
    const body = span('mixer-text', q);
    const row = plainButton(tick, 'mixer-item');
    row.append(body);
    row.addEventListener(evt.click, () => onRow(index));
    const item = li();
    item.append(row);
    list.append(item);
    return { row, body };
  });

  function nameOf(index) {
    return asked.find(([i]) => i === index)?.[1] ?? '';
  }

  function render() {
    const finished = current === null;
    card.hidden = finished;
    cheer.hidden = !finished;
    if (!finished) cardSlot.replaceChildren();
    if (!finished) text.textContent = questions[current];
    bar.set(asked.length / questions.length, STR.progress(asked.length, questions.length));
    rows.forEach(({ row, body }, index) => {
      const on = isAsked(asked, index);
      const name = nameOf(index);
      row.classList.toggle(cls.done, on);
      row.classList.toggle('mixer-current', index === current);
      if (index === current) row.setAttribute('aria-current', 'true');
      else row.removeAttribute('aria-current');
      row.setAttribute('aria-pressed', String(on));
      row.setAttribute('aria-label', STR.rowLabel(questions[index], on, name));
      body.replaceChildren(questions[index]);
      if (on) body.append(span('mixer-name', name ? STR.askedBy(name) : STR.askedNoName));
    });
  }

  function commit(nextAsked, nextCurrent) {
    const before = asked.length;
    asked = nextAsked;
    current = nextCurrent;
    ctx.save(stateFor(asked, current));
    render();
    if (asked.length > before) live.textContent = STR.announceAsked(STR.progress(asked.length, questions.length), current === null ? '' : questions[current]);
    if (asked.length > before && asked.length === questions.length) {
      showResults();
      celebrate();
    }
  }

  function showResults() {
    const met = peopleMet(asked);
    cardSlot.replaceChildren(
      resultCard({
        glyph: '💬',
        title: STR.resultsTitle,
        stats: [
          { label: STR.statAsked, value: asked.length },
          { label: STR.statMet, value: met },
        ],
        share: { title: STR.resultsTitle, text: shareText(ctx.partyName, asked.length, met) },
      }),
    );
  }

  function slideIn() {
    card.classList.remove('mixer-out', 'mixer-in');
    void card.offsetWidth;
    card.classList.add('mixer-in');
  }

  async function advance(nextAsked, nextCurrent) {
    if (busy) return;
    busy = true;
    card.classList.add('mixer-out');
    await wait(SLIDE_MS, life.signal);
    busy = false;
    if (life.signal.aborted) return;
    commit(nextAsked, nextCurrent);
    if (nextCurrent !== null) slideIn();
    else card.classList.remove('mixer-out');
  }

  const onAsked = () => {
    if (current === null || busy) return;
    feel('good');
    const next = markAsked(asked, current, who.value);
    who.value = '';
    advance(next, nextQuestion(order, next, current));
  };
  const onSkip = () => {
    if (current === null || busy) return;
    feel('tap');
    advance(asked, nextQuestion(order, asked, current) ?? current);
  };
  function onRow(index) {
    if (busy) return;
    feel('tap');
    if (isAsked(asked, index)) {
      const next = unmarkAsked(asked, index);
      commit(next, index);
      return;
    }
    who.value = '';
    commit(asked, index);
  }

  askedBtn.addEventListener(evt.click, onAsked);
  skipBtn.addEventListener(evt.click, onSkip);
  who.addEventListener(evt.keydown, (e) => {
    if (e.key === keys.enter) onAsked();
  });

  box.append(live, bar.el, card, cheer, cardSlot, div('section-label', STR.listTitle), list);
  root.replaceChildren(box);
  render();
  if (current === null) showResults();
  return () => life.abort();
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
  type: 'mixer',
  label: 'Mixer Questions',
  help: STR.hint,
  icon: '💬',
  blank,
  validate,
  editor,
  play,
  answerKey,
  summary,
  done,
};
