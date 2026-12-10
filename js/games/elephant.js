import { cls, div, labeledButton, li, ol, p, plainButton, span, ul } from '../core/dom.js';
import { evt } from '../core/events.js';
import { wait } from '../core/feel.js';
import { iconId } from '../core/icons.js';
import { confirmDialog } from '../ui/modal.js';
import { liveRegion } from '../ui/game-kit.js';
import { feel } from '../data/juice.js';
import { listEditor } from '../ui/list-editor.js';
import { isValidOrder, newOrder, nextUp, orderFrom, toggleGone } from './elephant-logic.js';

const GIFT = '🎁';
const REVEAL_STEP_MS = 350;
const SHUFFLE_MS = 450;

const STR = {
  placeholder: 'Name',
  add: 'Add Person',
  hint: 'Everyone who is swapping gifts.',
  copy: 'Copy Guest List',
  replaceTitle: 'Replace The List?',
  replaceMessage: 'This replaces the names you have typed with the guest list.',
  replace: 'Replace',
  fewer: 'Add at least 2 names',
  empty: 'No participants yet.',
  hostNote: 'Read the order out loud. Tap a name when they have had their turn.',
  guestNote: 'The host will call out the order.',
  reshuffle: 'Reshuffle',
  reshuffleTitle: 'Reshuffle The Order?',
  reshuffleMessage: 'This makes a brand new order and clears who has gone.',
  next: 'Next',
  went: 'Went',
  wentLive: (name, next) => (next ? `${name} has gone. Next up: ${next}` : `${name} has gone`),
  undoneLive: (name) => `${name} has not gone`,
  allWent: 'Everyone has gone',
  orderLive: (list) => `New order: ${list}`,
};

const NEXT = 'next';

function names(def) {
  return (def?.p ?? []).map((n) => String(n).trim()).filter(Boolean);
}

function blank() {
  return { p: [] };
}

function validate(def) {
  return names(def).length < 2 ? [STR.fewer] : [];
}

function editor(def, onChange, ctx) {
  const box = div('stack tight');
  let current = def?.p ?? [];
  const copy = labeledButton(iconId.users, STR.copy);
  const holder = div();
  function mountList(items) {
    holder.replaceChildren(listEditor({
      items,
      placeholder: STR.placeholder,
      addLabel: STR.add,
      maxLength: 40,
      onChange: (next) => {
        current = next;
        onChange({ p: next });
      },
    }));
  }
  copy.addEventListener(evt.click, async () => {
    const guestNames = (ctx?.guests ?? []).map((g) => g.name.trim()).filter(Boolean);
    if (!guestNames.length) return;
    if (current.some((n) => n.trim()) && !(await confirmDialog({
      title: STR.replaceTitle,
      message: STR.replaceMessage,
      confirmLabel: STR.replace,
    }))) return;
    current = guestNames;
    mountList(current);
    onChange({ p: current });
  });
  mountList(current);
  box.append(copy, holder);
  return box;
}

// Shows the names one by one (on open and after a reshuffle). Resolves when done or aborted.
async function revealList(list, signal) {
  const items = [...list.children];
  items.forEach((item) => item.classList.add('elephant-wait'));
  for (const item of items) {
    await wait(REVEAL_STEP_MS, signal);
    if (signal.aborted) return;
    item.classList.remove('elephant-wait');
    item.classList.add('elephant-in');
    feel('tick');
  }
}

function playGuest(root, people) {
  const abort = new AbortController();
  const box = div('elephant-box');
  const list = ul('elephant-items');
  people.forEach((name) => {
    const item = li('elephant-item');
    item.append(span({ class: 'elephant-num', 'aria-hidden': 'true' }, GIFT), span('elephant-name', name));
    list.append(item);
  });
  box.append(p('muted', STR.guestNote), list);
  root.replaceChildren(box);
  revealList(list, abort.signal);
  return () => abort.abort();
}

function playHost(root, ctx, people) {
  let state = orderFrom(ctx.state, people.length);
  if (!isValidOrder(ctx.state?.o, people.length)) ctx.save(state);
  const box = div('elephant-box');
  const list = ol('elephant-items');
  const reshuffle = labeledButton(iconId.shuffle, STR.reshuffle);
  const buttons = div('elephant-actions');
  buttons.append(reshuffle);
  let busy = false;
  let disposed = false;
  const abort = new AbortController();
  const live = liveRegion();

  function announce(person) {
    const up = nextUp(state.o, state.d);
    if (state.d.includes(person)) live.say(up === undefined || up === null || up < 0 ? `${STR.wentLive(people[person])}. ${STR.allWent}` : STR.wentLive(people[person], people[up]));
    else live.say(STR.undoneLive(people[person]));
  }

  function render(focusPos = -1) {
    const up = nextUp(state.o, state.d);
    list.replaceChildren(...state.o.map((person, pos) => {
      const gone = state.d.includes(person);
      const tag = gone ? STR.went : person === up ? STR.next : '';
      const row = plainButton(span('elephant-num', String(pos + 1)), 'elephant-item');
      row.append(span('elephant-name', people[person]), span('elephant-tag', tag));
      row.classList.toggle(cls.done, gone);
      row.classList.toggle(NEXT, person === up);
      row.setAttribute('role', 'checkbox');
      row.setAttribute('aria-checked', String(gone));
      row.addEventListener(evt.click, () => {
        if (busy) return;
        feel('tap');
        state = { o: state.o, d: toggleGone(state.d, person) };
        ctx.save(state);
        render(pos);
        announce(person);
      });
      const item = li();
      item.append(row);
      return item;
    }));
    if (focusPos >= 0) list.children[focusPos]?.firstChild.focus();
  }

  async function revealRows() {
    busy = true;
    reshuffle.disabled = true;
    await revealList(list, abort.signal);
    if (disposed) return;
    busy = false;
    reshuffle.disabled = false;
  }

  reshuffle.addEventListener(evt.click, async () => {
    const ok = await confirmDialog({
      title: STR.reshuffleTitle,
      message: STR.reshuffleMessage,
      confirmLabel: STR.reshuffle,
      danger: true,
    });
    if (!ok || busy) return;
    state = { o: newOrder(people.length), d: [] };
    ctx.save(state);
    render();
    feel('tap');
    list.classList.add('elephant-shuffle');
    busy = true;
    await wait(SHUFFLE_MS, abort.signal);
    list.classList.remove('elephant-shuffle');
    if (disposed) return;
    await revealRows();
    if (disposed) return;
    feel('reveal');
    live.say(STR.orderLive(state.o.map((person) => people[person]).join(', ')));
  });

  box.append(p('muted', STR.hostNote), list, buttons, live.el);
  root.replaceChildren(box);
  render();
  revealRows();
  return () => {
    disposed = true;
    abort.abort();
  };
}

function play(root, ctx) {
  const people = names(ctx.def);
  if (!people.length) {
    const box = div('elephant-box');
    box.append(p('muted', STR.empty));
    root.replaceChildren(box);
  } else if (ctx.isHost) {
    return playHost(root, ctx, people);
  } else {
    return playGuest(root, people);
  }
  return () => {};
}

function answerKey() {
  return null;
}

function summary() {
  return '';
}

export default {
  type: 'elephant',
  label: 'White Elephant',
  help: STR.hint,
  icon: '🎁',
  blank,
  validate,
  editor,
  play,
  answerKey,
  summary,
};
