import { button, cls, div, h3, p, plainButton, span, textarea } from '../core/dom.js';
import { tipLabel } from '../components/parts.js';
import { evt, keys } from '../core/events.js';

const STR = {
  greeting: 'Agent',
  briefing: 'Briefing',
  hold: 'Hold to reveal your mission',
  holding: 'Release to hide',
  showFive: 'Show for 5 seconds',
  secret: 'Keep it secret. Do not show anyone this screen.',
  noMission: 'No mission for you tonight',
  noMissionSub: 'Relax, enjoy the party, and keep an eye on everyone else. You might spot an agent at work.',
  hostNote: 'Your list of missions is under the answer keys. Read it out at the end of the night.',
  hostSub: 'Every guest has their own private mission on their own phone.',
  briefingLabel: 'Briefing for all agents (optional)',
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
  box.append(tipLabel(STR.briefingLabel, STR.briefingHint), briefing);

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

  const text = p('agent-mission-text');
  text.setAttribute('aria-live', 'polite');
  text.setAttribute('role', 'status');
  const pad = plainButton(span('agent-pad-label', STR.hold), 'agent-pad');
  pad.setAttribute('aria-label', STR.hold);
  const peek = button(STR.showFive, STR.showFive, 'agent-peek');

  const markSeen = () => {
    if (state.s) return;
    state = { ...state, s: 1 };
    ctx.save(state);
  };
  const show = () => {
    text.textContent = mission;
    pad.classList.add(cls.revealed);
    pad.querySelector('.agent-pad-label').textContent = STR.holding;
    markSeen();
  };
  const hide = () => {
    clearTimeout(peekTimer);
    peekTimer = 0;
    text.textContent = '';
    pad.classList.remove(cls.revealed);
    pad.querySelector('.agent-pad-label').textContent = STR.hold;
    peek.disabled = false;
  };

  pad.addEventListener(evt.pointerdown, (e) => {
    if (e.button) return;
    try {
      pad.setPointerCapture(e.pointerId);
    } catch {
      // capture is best effort
    }
    show();
  });
  for (const name of [evt.pointerup, evt.pointercancel, evt.lostpointercapture, evt.pointerleave]) pad.addEventListener(name, hide);
  pad.addEventListener(evt.contextmenu, (e) => e.preventDefault());
  pad.addEventListener(evt.keydown, (e) => {
    if (e.key === keys.space || e.key === keys.enter) {
      e.preventDefault();
      if (!e.repeat) show();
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

export default {
  type: 'agent',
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
