import { button, cls, div, h3, p, plainButton, span, textarea } from '../core/dom.js';
import { tipLabel } from '../components/parts.js';
import { evt, keys } from '../core/events.js';
import { reducedMotion } from '../core/feel.js';
import { svg } from '../core/svg.js';
import { feel } from '../data/juice.js';

const STR = {
  greeting: 'Agent',
  briefing: 'Briefing',
  hold: 'Hold To Reveal Your Mission',
  holding: 'Release To Hide',
  showFive: 'Show For 5 Seconds',
  secret: 'Keep it secret. Do not show anyone this screen.',
  noMission: 'No mission for you tonight',
  noMissionSub: 'Relax, enjoy the party, and keep an eye on everyone else. You might spot an agent at work.',
  hostNote: 'Your list of missions is under the answer keys. Read it out at the end of the night.',
  hostSub: 'Every guest has their own private mission on their own phone.',
  briefingLabel: 'Briefing for all agents (optional)',
  briefingTitle: 'Briefing For All Agents (Optional)',
  briefingHint: 'Shown to every guest, e.g. when the mission ends.',
  guests: 'Missions',
  missionFor: 'Mission for',
  missionHint: 'Secret mission',
  noGuests: 'Add guests first, then come back to write a mission for each of them.',
  missing: (n) => `${n} guest${n === 1 ? ' has' : 's have'} no mission yet`,
  allSet: 'Every guest has a mission',
  counter: (n) => `${n}/${SOFT_LIMIT}`,
  tooLong: 'Short missions keep the QR code small. Try to stay under 60 characters.',
  noMissionKey: 'no mission',
  tooLongBriefing: 'The briefing is too long. Keep it under 200 characters.',
  seen: 'Seen',
};

const SOFT_LIMIT = 60;
const MAX_BRIEFING = 200;
const PEEK_MS = 5000;
const CHARGE_MS = 350;
const FADE_MS = 220;

function blank() {
  return {};
}

function validate(def) {
  return (def?.b ?? '').length > MAX_BRIEFING ? [STR.tooLongBriefing] : [];
}

function summary(def, state) {
  return state?.s ? STR.seen : '';
}

function editor(def, onChange, ctx) {
  let current = { ...def };
  const box = div('stack agent-editor');

  const briefing = textarea({ class: 'field', rows: 2, 'aria-label': STR.briefingLabel, placeholder: STR.briefingLabel });
  briefing.value = current.b ?? '';
  briefing.addEventListener(evt.input, () => {
    current = { ...current };
    if (briefing.value) current.b = briefing.value;
    else delete current.b;
    onChange(current);
  });
  box.append(tipLabel(STR.briefingTitle, STR.briefingHint), briefing);

  box.append(div('section-label', STR.guests));
  if (!ctx.guests.length) {
    box.append(div('empty', STR.noGuests));
    return box;
  }

  const status = p('status');
  const missions = new Map();
  const updateStatus = () => {
    const missing = ctx.guests.filter((g) => !(missions.get(g.key) ?? '').trim()).length;
    status.textContent = missing ? STR.missing(missing) : STR.allSet;
    status.classList.toggle('text-warn', missing > 0);
    status.classList.toggle('text-ok', missing === 0);
  };
  box.append(status);

  for (const guest of ctx.guests) {
    const text = ctx.getSecret(guest.key) ?? '';
    missions.set(guest.key, text);
    const field = textarea({ class: 'field', rows: 2, 'aria-label': `${STR.missionFor} ${guest.name}`, placeholder: STR.missionHint });
    field.value = text;
    const count = span('agent-count muted', STR.counter(text.length));
    const hint = span('agent-hint text-warn', STR.tooLong);
    const refresh = () => {
      const over = field.value.length > SOFT_LIMIT;
      count.textContent = STR.counter(field.value.length);
      count.classList.toggle(cls.over, over);
      hint.hidden = !over;
    };
    field.addEventListener(evt.input, () => {
      missions.set(guest.key, field.value);
      ctx.setSecret(guest.key, field.value);
      refresh();
      updateStatus();
    });
    const head = div('agent-row-head');
    head.append(span('row-title', guest.name), count);
    const row = div('agent-row');
    row.append(head, field, hint);
    refresh();
    box.append(row);
  }
  updateStatus();
  return box;
}

function briefingBlock(def) {
  if (!def?.b) return null;
  const note = div('agent-briefing');
  note.append(div('section-label', STR.briefing), p(null, def.b));
  return note;
}

function badge() {
  return span({ class: 'agent-badge', 'aria-hidden': 'true' }, '🕵️');
}

function playMission(root, ctx, mission) {
  let state = ctx.state ?? {};
  const abort = new AbortController();
  const { signal } = abort;
  let peekTimer = 0;
  let chargeTimer = 0;
  let fadeTimer = 0;
  let shown = false;

  const text = p('agent-mission-text');
  text.setAttribute('aria-live', 'polite');
  text.setAttribute('role', 'status');
  const ring = svg('svg', { viewBox: '0 0 44 44', class: 'agent-ring', 'aria-hidden': 'true' });
  ring.append(svg('circle', { cx: 22, cy: 22, r: 18, class: 'agent-ring-bg' }), svg('circle', { cx: 22, cy: 22, r: 18, class: 'agent-ring-fg' }));
  ring.style.setProperty('--charge', `${reducedMotion() ? 0 : CHARGE_MS}ms`);
  const pad = plainButton(ring, 'agent-pad game-focus');
  pad.append(span('agent-pad-label', STR.hold));
  pad.setAttribute('aria-label', STR.hold);
  const peek = button(STR.showFive, STR.showFive, 'agent-peek game-focus');

  const markSeen = () => {
    if (state.s) return;
    state = { ...state, s: 1 };
    ctx.save(state);
  };
  const show = () => {
    if (shown) return;
    shown = true;
    clearTimeout(chargeTimer);
    clearTimeout(fadeTimer);
    pad.classList.remove('charging');
    text.textContent = mission;
    void text.offsetWidth;
    text.classList.add('agent-in');
    pad.classList.add(cls.revealed);
    pad.querySelector('.agent-pad-label').textContent = STR.holding;
    feel('reveal');
    markSeen();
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
    pad.querySelector('.agent-pad-label').textContent = STR.hold;
    peek.disabled = false;
    if (!shown) return;
    shown = false;
    text.classList.remove('agent-in');
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => {
      text.textContent = '';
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
  for (const name of [evt.pointerup, evt.pointercancel, evt.lostpointercapture, evt.pointerleave]) pad.addEventListener(name, hide);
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

  const card = div('agent-mission');
  card.append(pad, text);
  const box = div('stack center agent-screen');
  box.append(
    badge(),
    h3('agent-greeting', `${STR.greeting} ${ctx.guest.name}`),
    briefingBlock(ctx.def) ?? '',
    card,
    peek,
    p('muted agent-secret', STR.secret),
  );
  root.replaceChildren(box);
  return () => {
    clearTimeout(peekTimer);
    clearTimeout(chargeTimer);
    clearTimeout(fadeTimer);
    abort.abort();
  };
}

function playNote(root, ctx, title, sub) {
  const box = div('stack center agent-screen');
  box.append(badge(), h3('agent-greeting', title), briefingBlock(ctx.def) ?? '', p('muted', sub));
  root.replaceChildren(box);
  return () => {};
}

function play(root, ctx) {
  if (ctx.isHost || !ctx.guest) return playNote(root, ctx, STR.hostNote, STR.hostSub);
  const mission = ctx.guest.secrets?.[ctx.gameId];
  if (!mission) return playNote(root, ctx, STR.noMission, STR.noMissionSub);
  return playMission(root, ctx, mission);
}

function answerKey(def, ctx) {
  const box = div('list agent-key');
  for (const guest of ctx.guests ?? []) {
    const mission = guest.secrets?.[ctx.gameId];
    const row = div('row');
    const main = div('row-main');
    main.append(div('row-title', guest.name), div(mission ? 'row-sub' : 'row-sub muted', mission || STR.noMissionKey));
    row.append(main);
    box.append(row);
  }
  return box;
}

export function done(def, state) {
  return Boolean(state?.s);
}

export default {
  type: 'agent',
  done,
  personal: true,
  label: 'Secret Agent',
  icon: '🕵️',
  blank,
  validate,
  editor,
  play,
  answerKey,
  summary,
};
