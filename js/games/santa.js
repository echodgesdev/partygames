import { button, cls, div, h3, iconButton, labeledButton, option, p, plainButton, select, span, setPressed, textarea } from '../core/dom.js';
import { iconId } from '../core/icons.js';
import { evt, keys } from '../core/events.js';
import { tipLabel } from '../components/parts.js';
import { reducedMotion } from '../core/feel.js';
import { svg } from '../core/svg.js';
import { feel } from '../data/juice.js';
import { MIN_GUESTS, checkAssignment, drawNames, validateGuests } from './santa-logic.js';

const STR = {
  help: 'Press "Draw Names" and every guest is secretly given one other guest to buy a gift for. Each guest sees only their own person on their own phone. Add exclusions for pairs who should not draw each other, such as couples. You can show the full list here, but it spoils the surprise. Draw again after adding a guest.',
  budgetLabel: 'Budget (Optional)',
  budgetHint: 'Shown to every guest, e.g. "$25".',
  notesLabel: 'When, Where And Ideas (Optional)',
  notesHint: 'Shown to every guest: when and where the swap happens, a theme, gift ideas.',
  exclusions: 'Exclusions',
  exclusionsHint: 'Pairs who must not draw each other. It works both ways.',
  pickFirst: 'First guest',
  pickSecond: 'Second guest',
  add: 'Add Pair',
  remove: 'Remove pair',
  samePerson: 'Pick two different guests.',
  already: 'That pair is already listed.',
  needGuests: (n) => `Secret Santa needs at least ${MIN_GUESTS} guests. You have ${n}. Add guests first.`,
  draw: 'Draw Names',
  redraw: 'Draw Again',
  drawTitle: 'Give every guest a person to buy for',
  impossible: 'These exclusions leave no way to draw everyone. Remove a pair and try again.',
  drawn: 'Names drawn',
  list: 'Who Gives To Whom',
  show: 'Show',
  hide: 'Hide',
  showTitle: 'Show who has whom (spoils the surprise)',
  hideTitle: 'Hide the names again',
  gives: 'gives to',
  hiddenName: 'Hidden',
  change: (name) => `Change who ${name} gives to`,
  noneYet: 'Not drawn yet',
  ok: 'Every guest has a person',
  noGuests: 'Add guests first, then come back to draw names.',
  greeting: "You're Secret Santa for",
  hold: 'Hold To Reveal Your Person',
  holding: 'Release To Hide',
  showFive: 'Show For 5 Seconds',
  secret: 'Keep it secret until the gift swap.',
  budget: 'Budget',
  notes: 'Details',
  noPerson: 'No name for you yet',
  noPersonSub: 'Ask the host to draw the names again, then reopen this party.',
  hostTitle: 'Secret Santa',
  hostSub: 'Every guest sees only their own person on their own phone.',
  pairs: 'All Pairs',
  noPairs: 'No names drawn yet. Draw them in the party setup.',
  noPairName: 'no one',
  tooLong: 'Keep this under 200 characters to keep the QR code small.',
  seen: 'Seen',
  keyTitle: 'Who Gives To Whom',
};

const MAX_TEXT = 200;
const PEEK_MS = 5000;
const CHARGE_MS = 350;
const FADE_MS = 220;

function blank() {
  return {};
}

function validate(def) {
  const long = (def?.b ?? '').length > MAX_TEXT || (def?.d ?? '').length > MAX_TEXT;
  return long ? [STR.tooLong] : [];
}

function summary(def, state) {
  return state?.s ? STR.seen : '';
}

function textBox(label, hint, value, rows, onValue) {
  const field = textarea({ class: 'field', rows, 'aria-label': label, placeholder: label, maxlength: MAX_TEXT });
  field.value = value;
  field.addEventListener(evt.input, () => onValue(field.value));
  return [tipLabel(label, hint), field];
}

function guestSelect(guests, label, value) {
  const node = select({ class: 'field santa-select game-focus', 'aria-label': label });
  node.append(option({ value: '' }, label));
  for (const g of guests) node.append(option({ value: g.name }, g.name));
  node.value = value;
  return node;
}

function editor(def, onChange, ctx) {
  let current = { ...def };
  let revealed = false;
  const box = div('stack santa-editor');
  const names = ctx.guests.map((g) => g.name);

  const setField = (name, value) => {
    current = { ...current };
    if (value) current[name] = value;
    else delete current[name];
    onChange(current);
  };

  box.append(
    ...textBox(STR.budgetLabel, STR.budgetHint, current.b ?? '', 1, (v) => setField('b', v)),
    ...textBox(STR.notesLabel, STR.notesHint, current.d ?? '', 2, (v) => setField('d', v)),
  );

  if (ctx.guests.length < MIN_GUESTS) {
    box.append(div('empty', STR.needGuests(ctx.guests.length)));
    return box;
  }

  const exclusionBox = div('stack tight santa-exclusions');
  const drawBox = div('stack santa-draw');
  box.append(tipLabel(STR.exclusions, STR.exclusionsHint), exclusionBox, drawBox);

  const currentMap = () => {
    const map = {};
    for (const g of ctx.guests) {
      const s = ctx.getSecret(g.key);
      if (s) map[g.name] = s;
    }
    return map;
  };
  const removePair = (index) => {
    const x = (current.x ?? []).filter((_, i) => i !== index);
    current = { ...current };
    if (x.length) current.x = x;
    else delete current.x;
    onChange(current);
    renderExclusions();
    renderDraw();
  };

  function renderExclusions() {
    const rows = [];
    (current.x ?? []).forEach(([a, b], i) => {
      const row = div('santa-pair');
      row.append(span('santa-pair-text', `${a} + ${b}`));
      const del = iconButton(iconId.xmark, STR.remove, 'santa-pair-del game-focus');
      del.addEventListener(evt.click, () => removePair(i));
      row.append(del);
      rows.push(row);
    });
    const first = guestSelect(ctx.guests, STR.pickFirst, '');
    const second = guestSelect(ctx.guests, STR.pickSecond, '');
    const msg = p('status text-warn santa-msg');
    msg.hidden = true;
    const add = labeledButton(iconId.plus, STR.add, 'santa-add game-focus');
    add.addEventListener(evt.click, () => {
      const a = first.value;
      const b = second.value;
      if (!a || !b) return;
      const problem = a === b ? STR.samePerson : (current.x ?? []).some(([m, n]) => (m === a && n === b) || (m === b && n === a)) ? STR.already : '';
      if (problem) {
        msg.setAttribute('role', 'alert');
        msg.textContent = problem;
        msg.hidden = false;
        return;
      }
      current = { ...current, x: [...(current.x ?? []), [a, b]] };
      onChange(current);
      renderExclusions();
      renderDraw();
    });
    const adder = div('santa-adder');
    adder.append(first, second, add);
    exclusionBox.replaceChildren(...rows, adder, msg);
  }

  function renderDraw() {
    const map = currentMap();
    const drawn = names.every((n) => map[n]);
    const problems = drawn ? checkAssignment(names, current.x, map) : [];
    const doDraw = () => {
      const result = drawNames(names, current.x);
      if (!result) {
        status.textContent = STR.impossible;
        status.className = 'status text-danger';
        return;
      }
      for (const g of ctx.guests) ctx.setSecret(g.key, result[g.name]);
      renderDraw();
      drawBox.querySelector('.santa-draw-btn')?.focus();
    };
    const drawBtn = labeledButton(iconId.dice, drawn ? STR.redraw : STR.draw, 'primary santa-draw-btn game-focus');
    drawBtn.title = STR.drawTitle;
    drawBtn.addEventListener(evt.click, doDraw);

    const status = p('status');
    if (!drawn) {
      status.textContent = STR.noneYet;
      status.classList.add('muted');
    } else if (problems.length) {
      status.textContent = problems[0];
      status.classList.add('text-warn');
    } else {
      status.textContent = STR.ok;
      status.classList.add('text-ok');
    }
    drawBox.replaceChildren(drawBtn, status);
    if (!drawn) return;

    const head = div('santa-list-head');
    const toggle = labeledButton(revealed ? iconId.eyeSlash : iconId.eye, revealed ? STR.hide : STR.show, 'santa-toggle game-focus');
    toggle.title = revealed ? STR.hideTitle : STR.showTitle;
    setPressed(toggle, revealed);
    toggle.addEventListener(evt.click, () => {
      revealed = !revealed;
      renderDraw();
      drawBox.querySelector('.santa-toggle')?.focus();
    });
    head.append(div('section-label', STR.list), toggle);
    const list = div('list santa-list');
    for (const g of ctx.guests) {
      const row = div('row santa-row');
      const main = div('row-main');
      main.append(div('row-title', g.name), div('row-sub', STR.gives));
      row.append(main);
      if (revealed) {
        const pickRecipient = select({ class: 'field santa-select game-focus', 'aria-label': STR.change(g.name) });
        for (const other of ctx.guests) if (other.name !== g.name) pickRecipient.append(option({ value: other.name }, other.name));
        pickRecipient.value = map[g.name];
        pickRecipient.addEventListener(evt.change, () => {
          ctx.setSecret(g.key, pickRecipient.value);
          renderDraw();
        });
        row.append(pickRecipient);
      } else {
        row.append(hiddenName(map[g.name]));
      }
      list.append(row);
    }
    drawBox.append(head, list);
  }

  renderExclusions();
  renderDraw();
  return box;
}

function infoBlock(def) {
  if (!def?.b && !def?.d) return null;
  const block = div('santa-info');
  if (def.b) block.append(div('section-label', STR.budget), p('santa-info-text', def.b));
  if (def.d) block.append(div('section-label', STR.notes), p('santa-info-text', def.d));
  return block;
}

function badge() {
  return span({ class: 'santa-badge', 'aria-hidden': 'true' }, '🎅');
}

function hiddenName(text) {
  const node = span({ class: 'santa-blur', role: 'img', 'aria-label': STR.hiddenName }, text);
  return node;
}

function playPerson(root, ctx, person) {
  let state = ctx.state ?? {};
  const abort = new AbortController();
  const { signal } = abort;
  let peekTimer = 0;
  let chargeTimer = 0;
  let fadeTimer = 0;
  let shown = false;

  const name = p('santa-name');
  name.setAttribute('aria-live', 'polite');
  name.setAttribute('role', 'status');
  const label = span('santa-pad-label', STR.hold);
  const ring = svg('svg', { viewBox: '0 0 44 44', class: 'santa-ring', 'aria-hidden': 'true' });
  ring.append(svg('circle', { cx: 22, cy: 22, r: 18, class: 'santa-ring-bg' }), svg('circle', { cx: 22, cy: 22, r: 18, class: 'santa-ring-fg' }));
  ring.style.setProperty('--charge', `${reducedMotion() ? 0 : CHARGE_MS}ms`);
  const pad = plainButton(ring, 'santa-pad game-focus');
  pad.append(label);
  pad.setAttribute('aria-label', STR.hold);
  const peek = button(STR.showFive, STR.showFive, 'santa-peek game-focus');

  const show = () => {
    if (shown) return;
    shown = true;
    clearTimeout(chargeTimer);
    clearTimeout(fadeTimer);
    pad.classList.remove('charging');
    name.textContent = person;
    void name.offsetWidth;
    name.classList.add('santa-in');
    pad.classList.add(cls.revealed);
    label.textContent = STR.holding;
    feel('reveal');
    if (!state.s) {
      state = { ...state, s: 1 };
      ctx.save(state);
    }
  };
  const charge = () => {
    if (shown || chargeTimer) return;
    pad.classList.add('charging');
    chargeTimer = setTimeout(() => {
      chargeTimer = 0;
      show();
    }, reducedMotion() ? 0 : CHARGE_MS);
  };
  const hide = () => {
    clearTimeout(peekTimer);
    clearTimeout(chargeTimer);
    peekTimer = 0;
    chargeTimer = 0;
    pad.classList.remove('charging');
    pad.classList.remove(cls.revealed);
    label.textContent = STR.hold;
    peek.disabled = false;
    if (!shown) return;
    shown = false;
    name.classList.remove('santa-in');
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => {
      name.textContent = '';
    }, reducedMotion() ? 0 : FADE_MS);
  };

  pad.addEventListener(evt.pointerdown, (e) => {
    if (e.button) return;
    try {
      pad.setPointerCapture(e.pointerId);
    } catch {
      // capture is best effort
    }
    charge();
  });
  for (const type of [evt.pointerup, evt.pointercancel, evt.lostpointercapture, evt.pointerleave]) pad.addEventListener(type, hide);
  pad.addEventListener(evt.contextmenu, (e) => e.preventDefault());
  pad.addEventListener(evt.keydown, (e) => {
    if (e.key === keys.space || e.key === keys.enter) {
      e.preventDefault();
      if (!e.repeat) charge();
    }
  });
  pad.addEventListener(evt.keyup, hide);
  pad.addEventListener(evt.blur, hide);
  peek.addEventListener(evt.click, () => {
    show();
    peek.disabled = true;
    peekTimer = setTimeout(hide, PEEK_MS);
  });
  window.addEventListener(evt.scroll, hide, { signal, capture: true, passive: true });
  document.addEventListener(evt.visibilitychange, () => {
    if (document.hidden) hide();
  }, { signal });
  window.addEventListener(evt.pagehide, hide, { signal });

  const card = div('santa-card');
  card.append(pad, name);
  const box = div('stack center santa-screen');
  box.append(
    badge(),
    h3('santa-greeting', STR.greeting),
    card,
    peek,
    p('muted santa-secret', STR.secret),
    infoBlock(ctx.def) ?? '',
  );
  root.replaceChildren(box);
  return () => {
    clearTimeout(peekTimer);
    clearTimeout(chargeTimer);
    clearTimeout(fadeTimer);
    abort.abort();
  };
}

function pairsList(ctx) {
  const wrap = div('stack santa-pairs');
  const guests = ctx.guests ?? [];
  let revealed = false;
  const render = () => {
    const list = div('list santa-list');
    for (const g of guests) {
      const row = div('row santa-row');
      const main = div('row-main');
      main.append(div('row-title', g.name), div('row-sub', STR.gives));
      const to = g.secrets?.[ctx.gameId] || STR.noPairName;
      row.append(main, revealed ? span('santa-to', to) : hiddenName(to));
      list.append(row);
    }
    const head = div('santa-list-head');
    const toggle = labeledButton(revealed ? iconId.eyeSlash : iconId.eye, revealed ? STR.hide : STR.show, 'santa-toggle game-focus');
    toggle.title = revealed ? STR.hideTitle : STR.showTitle;
    setPressed(toggle, revealed);
    toggle.addEventListener(evt.click, () => {
      revealed = !revealed;
      render();
      wrap.querySelector('.santa-toggle')?.focus();
    });
    head.append(div('section-label', STR.pairs), toggle);
    wrap.replaceChildren(head, list);
  };
  if (guests.length) render();
  else wrap.append(div('empty', STR.noPairs));
  return wrap;
}

function play(root, ctx) {
  if (ctx.isHost || !ctx.guest) {
    const box = div('stack center santa-screen');
    box.append(badge(), h3('santa-greeting', STR.hostTitle), p('muted', STR.hostSub), infoBlock(ctx.def) ?? '');
    const pairs = pairsList(ctx);
    pairs.classList.add('santa-host-pairs');
    box.append(pairs);
    root.replaceChildren(box);
    return () => {};
  }
  const person = ctx.guest.secrets?.[ctx.gameId];
  if (!person) {
    const box = div('stack center santa-screen');
    box.append(badge(), h3('santa-greeting', STR.noPerson), p('muted', STR.noPersonSub), infoBlock(ctx.def) ?? '');
    root.replaceChildren(box);
    return () => {};
  }
  return playPerson(root, ctx, person);
}

function answerKey(def, ctx) {
  const box = div('list santa-key');
  for (const g of ctx.guests ?? []) {
    const to = g.secrets?.[ctx.gameId];
    const row = div('row');
    const main = div('row-main');
    main.append(div('row-title', `${g.name} → ${to || STR.noPairName}`));
    row.append(main);
    box.append(row);
  }
  return box;
}

export function done(def, state) {
  return Boolean(state?.s);
}

export default {
  type: 'santa',
  done,
  label: 'Secret Santa',
  icon: '🎅',
  personal: true,
  help: STR.help,
  blank,
  validate,
  validateGuests,
  editor,
  play,
  answerKey,
  summary,
};
