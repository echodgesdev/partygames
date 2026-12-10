import { cls, div, labeledButton, li, ol, p, plainButton, span, ul } from '../core/dom.js';
import { evt } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { confirmDialog } from '../components/modal.js';
import { listEditor } from '../components/list-editor.js';
import { isValidOrder, newOrder, nextUp, orderFrom, toggleGone } from './elephant-logic.js';

const GIFT = '🎁';

const STR = {
  placeholder: 'Name',
  add: 'Add person',
  hint: 'Everyone who is swapping gifts.',
  copy: 'Copy guest list',
  replaceTitle: 'Replace the list?',
  replaceMessage: 'This replaces the names you have typed with the guest list.',
  replace: 'Replace',
  fewer: 'Add at least 2 names',
  empty: 'No participants yet.',
  hostNote: 'Read the order out loud. Tap a name when they have had their turn.',
  guestNote: 'The host will call out the order.',
  reshuffle: 'Reshuffle',
  reshuffleTitle: 'Reshuffle the order?',
  reshuffleMessage: 'This makes a brand new order and clears who has gone.',
  next: 'Next',
  went: 'Went',
  wentLive: (name, next) => (next ? `${name} has gone. Next up: ${next}` : `${name} has gone`),
  undoneLive: (name) => `${name} has not gone`,
  allWent: 'Everyone has gone',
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

function playGuest(root, people) {
  const box = div('elephant-box');
  const list = ul('elephant-items');
  people.forEach((name) => {
    const item = li('elephant-item');
    item.append(span({ class: 'elephant-num', 'aria-hidden': 'true' }, GIFT), span('elephant-name', name));
    list.append(item);
  });
  box.append(p('muted', STR.guestNote), list);
  root.replaceChildren(box);
}

function playHost(root, ctx, people) {
  let state = orderFrom(ctx.state, people.length);
  if (!isValidOrder(ctx.state?.o, people.length)) ctx.save(state);
  const box = div('elephant-box');
  const list = ol('elephant-items');
  const reshuffle = labeledButton(iconId.shuffle, STR.reshuffle);
  const live = p({ class: 'elephant-sr', role: 'status', 'aria-live': 'polite' });

  function announce(person) {
    const up = nextUp(state.o, state.d);
    if (state.d.includes(person)) live.textContent = up === undefined || up === null || up < 0 ? `${STR.wentLive(people[person])}. ${STR.allWent}` : STR.wentLive(people[person], people[up]);
    else live.textContent = STR.undoneLive(people[person]);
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

  reshuffle.addEventListener(evt.click, async () => {
    const ok = await confirmDialog({
      title: STR.reshuffleTitle,
      message: STR.reshuffleMessage,
      confirmLabel: STR.reshuffle,
      danger: true,
    });
    if (!ok) return;
    state = { o: newOrder(people.length), d: [] };
    ctx.save(state);
    render();
  });

  box.append(p('muted', STR.hostNote), list, reshuffle, live);
  root.replaceChildren(box);
  render();
}

function play(root, ctx) {
  const people = names(ctx.def);
  if (!people.length) {
    const box = div('elephant-box');
    box.append(p('muted', STR.empty));
    root.replaceChildren(box);
  } else if (ctx.isHost) {
    playHost(root, ctx, people);
  } else {
    playGuest(root, people);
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
