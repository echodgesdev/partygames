import { button, cls, details, div, h3, iconButton, li, p, plainButton, setPressed, span, summary as summaryEl, ul } from '../core/dom.js';
import { evt } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { clamp } from '../core/math.js';
import { clockTime } from '../core/time.js';
import { turnTimer } from '../core/turn-timer.js';
import { feel } from '../data/juice.js';
import { holdReveal, liveRegion, paintTension } from '../ui/game-kit.js';
import { infoTip, tipLabel } from '../ui/parts.js';
import { listEditor } from '../ui/list-editor.js';
import { segToggle, stepper } from '../ui/controls.js';
import {
  BUILT_IN_PLACES, DEFAULT_ROUNDS, MAX_PLACES, MAX_ROUNDS, MIN_ROUNDS,
  checkGuests, cleanPlaces, dealRounds, isSpy, placesOf, spiesOf, spyNames,
} from './spy-logic.js';

const STR = {
  help: 'Everyone secretly learns the same place, except the spy, who only learns they are the spy. Take turns asking each other questions about the place. The spy bluffs and tries to work out where you are; everyone else tries to spot the spy. Then vote out loud. Each round has a new place and spy, all dealt here before the party. Add guests first, then press Deal rounds again if the guest list changes.',
  placesLabel: 'Places',
  placesTip: 'Leave empty to use the built-in list of 30 places.',
  placeholder: 'A place, e.g. Ski lodge',
  addPlace: 'Add Place',
  builtIn: (n) => `Using the ${n} built-in places`,
  roundsLabel: 'Rounds',
  roundsDown: 'Fewer rounds',
  roundsUp: 'More rounds',
  rounds: (n) => `${n} round${n === 1 ? '' : 's'}`,
  spiesLabel: 'Spies Per Round',
  spiesOne: '1 Spy',
  spiesTwo: '2 Spies',
  deal: 'Deal Rounds',
  redeal: 'Deal Again',
  dealt: (r, g) => `${r} round${r === 1 ? '' : 's'} dealt for ${g} guest${g === 1 ? '' : 's'}`,
  notDealt: 'Rounds not dealt yet',
  changed: 'Settings changed: deal the rounds again',
  tooFew: (n) => `Add at least ${n} guests before dealing`,
  tooFewPlaces: 'Add at least 2 places',
  dealToast: 'Rounds dealt',
  needDeal: 'Rounds are not dealt',
  needDealSub: 'The host needs to press Deal Rounds.',
  round: 'Round',
  roundN: (n) => `Round ${n}`,
  pickRound: 'Pick the round the host calls out',
  hold: 'Hold To Reveal',
  holdLabel: 'Hold to reveal your role',
  holding: 'Release To Hide',
  place: 'Place',
  findSpy: 'Find the spy!',
  spy: 'You are the SPY',
  spySub: 'Work out the place without getting caught',
  secret: 'Keep it secret. Do not show anyone this screen.',
  allPlaces: 'All Possible Places',
  howTo: 'How to play: take turns asking each other a question about the place. Answer so the spy cannot tell where you are, but the others can tell you know. The spy listens and bluffs. Vote out loud on who the spy is. If the spy is caught they get one guess at the place.',
  howToLabel: 'How To Play',
  hostSpies: (n) => (n === 1 ? 'The spy' : 'The spies'),
  show: 'Show',
  hide: 'Hide',
  hidden: 'Hidden until you press Show',
  noSpies: 'No spies dealt',
  timer: 'Round Timer',
  start: 'Start',
  pause: 'Pause',
  reset: 'Reset',
  timeUp: "Time's up! Vote out loud.",
  roleSay: (main, sub) => `${main}. ${sub}`,
  summary: (n) => `Round ${n}`,
};

const TIMER_SECONDS = 8 * 60;
const SECOND_MS = 1000;
const MAX_PLACE_LEN = 30;

function blank() {
  return { r: [] };
}

function validate(def) {
  const problems = [];
  const raw = def?.p;
  if (raw && !raw.length) return [STR.tooFewPlaces];
  if (raw && raw.length < 2) problems.push(STR.tooFewPlaces);
  if (!def?.r?.length) problems.push(STR.needDeal);
  return problems;
}

function validateGuests(def, guests) {
  return checkGuests(def, guests);
}

function summary(def, state) {
  const o = state?.o;
  return Number.isInteger(o) && def?.r?.length && o < def.r.length ? STR.summary(o + 1) : '';
}

function editor(def, onChange, ctx) {
  let current = { ...def };
  let rounds = clamp(def?.r?.length || DEFAULT_ROUNDS, MIN_ROUNDS, MAX_ROUNDS);
  const box = div('stack spy-editor');
  const minGuests = () => (spiesOf(current) === 2 ? 5 : 3);

  const commit = (next) => {
    current = next;
    onChange(current);
  };
  const invalidate = () => {
    if (current.r?.length) commit({ ...current, r: [] });
    refresh();
  };

  const builtIn = div('muted spy-builtin');
  const list = listEditor({
    items: current.p ?? [],
    placeholder: STR.placeholder,
    addLabel: STR.addPlace,
    maxLength: MAX_PLACE_LEN,
    maxItems: MAX_PLACES,
    onChange: (items) => {
      const places = cleanPlaces(items);
      const next = { ...current, r: [] };
      if (places.length) next.p = places;
      else delete next.p;
      commit(next);
      refresh();
    },
  });
  box.append(tipLabel(STR.placesLabel, STR.placesTip), list, builtIn);

  const roundsValue = span('spy-stepper-value');
  const roundsStepper = stepper({
    center: roundsValue,
    downTitle: STR.roundsDown,
    upTitle: STR.roundsUp,
    min: MIN_ROUNDS,
    max: MAX_ROUNDS,
    onStep: (d) => {
      rounds = clamp(rounds + d, MIN_ROUNDS, MAX_ROUNDS);
      invalidate();
    },
  });
  box.append(div('section-label', STR.roundsLabel), roundsStepper.el);

  const spyButtons = [[1, STR.spiesOne], [2, STR.spiesTwo]].map(([n, label]) => {
    const b = button(label, label);
    b.addEventListener(evt.click, () => {
      const next = { ...current, r: [] };
      if (n === 2) next.s = 2;
      else delete next.s;
      commit(next);
      refresh();
    });
    return [n, b];
  });
  box.append(div('section-label', STR.spiesLabel), segToggle(...spyButtons.map(([, b]) => b)));

  const status = p('status spy-status');
  const deal = button(STR.deal, STR.deal, 'primary spy-deal');
  box.append(status, deal);

  deal.addEventListener(evt.click, () => {
    const places = placesOf(current);
    if (ctx.guests.length < minGuests() || places.length < 2) return;
    const result = dealRounds(ctx.guests.length, places.length, rounds, spiesOf(current));
    ctx.guests.forEach((g, i) => ctx.setSecret(g.key, result.flags[i]));
    commit({ ...current, r: result.r });
    refresh();
  });

  function dealtOk() {
    return checkGuests(current, ctx.guests.map((g) => ({ ...g, secret: ctx.getSecret(g.key) ?? '' }))).length === 0;
  }

  function refresh() {
    roundsValue.textContent = STR.rounds(rounds);
    roundsStepper.set(rounds);
    for (const [n, b] of spyButtons) setPressed(b, spiesOf(current) === n);
    const custom = current.p?.length;
    builtIn.hidden = !!custom;
    builtIn.textContent = STR.builtIn(BUILT_IN_PLACES.length);
    const places = placesOf(current).length;
    const tooFew = ctx.guests.length < minGuests();
    const ok = current.r?.length && dealtOk();
    deal.textContent = ok ? STR.redeal : STR.deal;
    deal.disabled = tooFew || places < 2;
    status.classList.toggle('text-ok', !!ok);
    status.classList.toggle('text-warn', !ok);
    if (tooFew) status.textContent = STR.tooFew(minGuests());
    else if (ok) status.textContent = STR.dealt(current.r.length, ctx.guests.length);
    else status.textContent = STR.notDealt;
  }

  refresh();
  return box;
}

function placesList(def) {
  const box = details('spy-places');
  const places = placesOf(def);
  const items = ul('spy-place-list');
  for (const name of places) items.append(li(null, name));
  box.append(summaryEl('spy-places-title', `${STR.allPlaces} (${places.length})`), items);
  return box;
}

function howTo() {
  const row = div('spy-howto');
  row.append(span('muted', STR.howToLabel), infoTip(STR.howTo));
  return row;
}

function roundPicker(count, onPick) {
  const row = div('spy-rounds');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', STR.pickRound);
  const buttons = Array.from({ length: count }, (_, i) => {
    const b = plainButton(String(i + 1), 'spy-round game-focus');
    b.setAttribute('aria-label', STR.roundN(i + 1));
    b.addEventListener(evt.click, () => onPick(i));
    row.append(b);
    return b;
  });
  return {
    el: row,
    set(open) {
      buttons.forEach((b, i) => {
        b.classList.toggle(cls.active, i === open);
        b.setAttribute('aria-pressed', String(i === open));
      });
    },
  };
}

function badge() {
  return span({ class: 'spy-badge', 'aria-hidden': 'true' }, '🕵️');
}

function emoji(glyph) {
  return span({ 'aria-hidden': 'true' }, glyph);
}

function openIndex(ctx, count) {
  const o = ctx.state?.o;
  return Number.isInteger(o) && o >= 0 && o < count ? o : 0;
}

function playGuest(root, ctx) {
  const def = ctx.def;
  const rounds = def?.r ?? [];
  const secret = ctx.guest?.secrets?.[ctx.gameId] ?? '';
  const places = placesOf(def);
  if (!rounds.length || secret.length !== rounds.length) {
    const box = div('stack center spy-screen');
    box.append(badge(), h3('spy-title', STR.needDeal), p('muted', STR.needDealSub));
    root.replaceChildren(box);
    return () => {};
  }

  let open = openIndex(ctx, rounds.length);
  let seen = Boolean(ctx.state?.s);
  const abort = new AbortController();
  const live = liveRegion();
  const reveal = div('spy-reveal');

  const { pad, hide } = holdReveal({
    name: 'spy',
    hold: STR.hold,
    holding: STR.holding,
    label: STR.holdLabel,
    output: reveal,
    inClass: 'spy-in',
    fill: () => {
      const spy = isSpy(secret, open);
      const what = spy ? STR.spy : places[rounds[open]];
      const sub = spy ? STR.spySub : STR.findSpy;
      const main = span('spy-reveal-main');
      main.append(emoji(spy ? '🕵️ ' : '📍 '), what);
      reveal.replaceChildren(main, span('spy-reveal-sub', sub));
      reveal.classList.toggle('spy-is-spy', spy);
      if (!seen) {
        seen = true;
        ctx.save({ o: open, s: 1 });
      }
      return STR.roleSay(what, sub);
    },
    clear: () => reveal.classList.remove('spy-is-spy'),
    say: live.say,
    signal: abort.signal,
  });
  const picker = roundPicker(rounds.length, (i) => {
    open = i;
    ctx.save(seen ? { o: open, s: 1 } : { o: open });
    hide();
    picker.set(open);
  });

  const card = div('spy-card');
  card.append(pad, reveal);
  const box = div('stack center spy-screen');
  box.append(
    badge(),
    div('section-label', STR.round),
    picker.el,
    card,
    p('muted spy-secret', STR.secret),
    howTo(),
    placesList(def),
    live.el,
  );
  root.replaceChildren(box);
  picker.set(open);
  return () => abort.abort();
}

function playHost(root, ctx) {
  const def = ctx.def;
  const rounds = def?.r ?? [];
  const places = placesOf(def);
  const guests = ctx.guests ?? [];
  if (!rounds.length) {
    const box = div('stack center spy-screen');
    box.append(badge(), h3('spy-title', STR.needDeal), p('muted', STR.needDealSub));
    root.replaceChildren(box);
    return () => {};
  }

  let open = openIndex(ctx, rounds.length);
  let shown = false;
  const abort = new AbortController();
  const live = liveRegion();
  const clock = div('spy-clock', clockTime(TIMER_SECONDS * SECOND_MS));
  clock.setAttribute('role', 'timer');
  const toggle = button(STR.start, STR.start, 'primary');
  const reset = iconButton(iconId.rotateLeft, STR.reset);
  const done = p('text-warn spy-timeup', STR.timeUp);
  done.hidden = true;
  const timer = turnTimer({
    seconds: TIMER_SECONDS,
    signal: abort.signal,
    onTick: (secs) => {
      clock.textContent = clockTime(secs * SECOND_MS);
      paintTension(clock, secs);
    },
    onEnd: () => {
      feel('warn');
      live.say(STR.timeUp);
      paintTimer();
    },
  });

  const picker = roundPicker(rounds.length, (i) => {
    open = i;
    shown = false;
    resetTimer();
    ctx.save({ o: open });
    render();
  });
  const info = div('spy-host-info');

  function resetTimer() {
    timer.stop();
    clock.textContent = clockTime(TIMER_SECONDS * SECOND_MS);
    paintTension(clock, TIMER_SECONDS);
  }
  function paintTimer() {
    const state = timer.state();
    const over = state === 'done';
    toggle.textContent = state === 'running' ? STR.pause : STR.start;
    toggle.title = toggle.textContent;
    toggle.setAttribute('aria-label', toggle.textContent);
    done.hidden = !over;
    toggle.disabled = over;
  }
  toggle.addEventListener(evt.click, () => {
    const state = timer.state();
    if (state === 'running') timer.pause();
    else if (state === 'paused') timer.resume();
    else if (state === 'idle') timer.start();
    paintTimer();
  });
  reset.addEventListener(evt.click, () => {
    resetTimer();
    paintTimer();
  });

  function render() {
    picker.set(open);
    const names = spyNames(guests, ctx.gameId, open);
    const toggleSpies = button(shown ? STR.hide : STR.show, shown ? STR.hide : STR.show);
    toggleSpies.addEventListener(evt.click, () => {
      shown = !shown;
      render();
      info.querySelector('button')?.focus();
    });
    const spyRow = div('spy-host-row');
    spyRow.append(
      div('spy-host-label', STR.hostSpies(names.length)),
      div(shown ? 'spy-host-value' : 'spy-host-value muted', shown ? names.join(', ') || STR.noSpies : STR.hidden),
      toggleSpies,
    );
    const placeRow = div('spy-host-row');
    const placeValue = div('spy-host-value');
    placeValue.append(emoji('📍 '), places[rounds[open]]);
    placeRow.append(div('spy-host-label', STR.place), placeValue);
    info.replaceChildren(placeRow, spyRow);
    paintTimer();
  }

  const timerBox = div('spy-timer');
  const controls = div('spy-timer-controls');
  controls.append(toggle, reset);
  timerBox.append(div('section-label', STR.timer), clock, controls, done);

  const box = div('stack spy-screen spy-host');
  box.append(div('section-label', STR.round), picker.el, info, timerBox, howTo(), placesList(def), live.el);
  root.replaceChildren(box);
  render();
  return () => abort.abort();
}

function play(root, ctx) {
  if (ctx.isHost || !ctx.guest) return playHost(root, ctx);
  return playGuest(root, ctx);
}

function answerKey(def, ctx) {
  const rounds = def?.r ?? [];
  if (!rounds.length) return null;
  const places = placesOf(def);
  const box = div('list spy-key');
  rounds.forEach((index, round) => {
    const names = spyNames(ctx.guests ?? [], ctx.gameId, round);
    const row = div('row');
    const main = div('row-main');
    main.append(
      div('row-title', `${STR.roundN(round + 1)}: ${places[index] ?? '?'}`),
      div(names.length ? 'row-sub' : 'row-sub muted', names.length ? `${STR.hostSpies(names.length)}: ${names.join(', ')}` : STR.noSpies),
    );
    row.append(main);
    box.append(row);
  });
  return box;
}

export function done(def, state) {
  return Boolean(state?.s);
}

export default {
  type: 'spy',
  done,
  label: 'Spy Among Us',
  icon: '🕵️',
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
