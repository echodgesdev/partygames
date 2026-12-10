import { button, classes, cls, div, h3, labeledButton, li, p, plainButton, setPressed, span, ul } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { reducedMotion } from '../core/feel.js';
import { clamp } from '../core/math.js';
import { svg } from '../core/svg.js';
import { stepper } from '../components/controls.js';
import { choiceToggle } from '../components/rows.js';
import { tipLabel } from '../components/parts.js';
import { confirmDialog } from '../components/modal.js';
import { feel } from '../data/juice.js';
import { resultCard } from '../components/result-card.js';
import {
  EXTRAS, GOOD_PLAYERS, MAX_GAMES, MAX_WOLVES, MIN_PLAYERS, ROLES, WOLF,
  autoWolves, checkDeal, checkWin, cleanExtras, dealProblem, dealRoles, gameRoles, isNight, narratorSteps, roleCounts, wolvesFor,
} from './werewolf-logic.js';

const STR = {
  help: 'Werewolf is a talking game for 5 or more guests, with you as the narrator. Pick how many games to play tonight, how many werewolves, and any extra roles (Seer, Doctor, Hunter, Mayor; the info button next to Extra roles explains each). Then press Deal roles: every guest gets a secret role for each game on their own phone. Add every guest first. If you add or remove a guest later, press Deal roles again. At the party, say which game you are playing and use the narrator script on your phone.',
  games: 'Games to deal',
  fewerGames: 'Fewer games',
  moreGames: 'More games',
  gameCount: (n) => `${n} game${n === 1 ? '' : 's'}`,
  wolves: 'Werewolves per game',
  auto: (n) => `Auto (${n})`,
  extras: 'Extra roles',
  deal: 'Deal roles',
  dealAgain: 'Deal roles again',
  redealTitle: 'Deal new roles?',
  redealMessage: 'Every guest gets new secret roles. Anyone who already saw theirs will see a new one.',
  redealGo: 'Deal again',
  noGuests: 'Add guests first, then come back to deal roles.',
  few: (n) => `Werewolf needs at least ${n} guests.`,
  fewish: (n) => `${n} or more guests makes a better game.`,
  tooManyWolves: (players) => `Too many werewolves for ${players} guests. Pick fewer.`,
  tooManyRoles: (players) => `Not enough guests for all these roles. ${players} guests: pick fewer extras.`,
  dealtSummary: (games, parts) => `${STR.gameCount(games)} dealt: ${parts}`,
  wolfCount: (n) => `${n} werewol${n === 1 ? 'f' : 'ves'}`,
  villagerCount: (n) => `${n} villager${n === 1 ? '' : 's'}`,
  changed: 'Settings changed. Press Deal roles to use them.',
  notDealt: 'Roles are not dealt yet. Press Deal roles.',
  stale: 'The guest list changed since the deal. Press Deal roles again.',
  // validate / validateGuests
  badGames: `Deal between 1 and ${MAX_GAMES} games.`,
  badWolves: `Pick 1 to ${MAX_WOLVES} werewolves, or Auto.`,
  badExtras: 'Unknown extra role.',
  needDeal: 'Roles are not dealt yet: press "Deal roles".',
  fewGuests: (n) => `Werewolf needs at least ${n} guests.`,
  noRole: (names) => `${names} ${names.includes(',') ? 'have' : 'has'} no role: press "Deal roles" again.`,
  mismatch: 'The dealt roles do not match the settings: press "Deal roles" again.',
  // play
  game: 'Game',
  gameN: (n) => `Game ${n}`,
  pickGame: 'Which game? The narrator will tell you.',
  hold: 'Hold to see your role',
  holdLabel: 'Hold to reveal your role',
  yourRole: (name, team, power) => `Your role: ${name}. ${team}. ${power}`,
  stepSay: (phase, line) => `${phase}. ${line}`,
  holding: 'Release to hide',
  showFive: 'Show for 5 seconds',
  secret: 'Keep it secret! Nobody else should see this screen.',
  team: (t) => (t === WOLF ? 'Team Werewolf' : 'Team Village'),
  atNight: 'At night',
  noRoleTitle: 'No role for you yet',
  noRoleSub: 'Ask the host to deal roles again, then reopen this game.',
  howTo: 'How to play',
  rules: [
    'Hold the card to peek at your secret role. Never show it to anyone.',
    'At night everyone closes their eyes. The narrator wakes the werewolves, who silently pick someone to catch.',
    'Special roles wake when called: the Seer checks a player, the Doctor protects one.',
    'In the day, everyone wakes up, hears who was caught, talks it over and votes someone out.',
    'The village wins when every werewolf is out. The werewolves win when they equal the villagers.',
  ],
  // host
  hostTitle: 'Narrator',
  players: 'Players',
  showRoles: 'Show roles',
  hideRoles: 'Hide roles',
  hidden: '???',
  out: 'Out',
  tapHint: 'Tap a player to mark them out (tap again to bring them back).',
  noPlayers: 'No guests have roles yet. Edit the party and press Deal roles.',
  night: 'Night',
  day: 'Day',
  stepOf: (n, total) => `${n}/${total}`,
  back: 'Back',
  next: 'Next',
  nextNight: 'Next night',
  restart: 'Start this game again',
  restartTitle: 'Start this game again?',
  restartMessage: 'Everyone comes back in and the script goes back to the first night.',
  restartGo: 'Start again',
  winWolves: '🐺 The werewolves win!',
  winVillage: '🎉 The village wins!',
  winWolvesSub: 'The werewolves now equal the villagers. Awoooo!',
  winVillageSub: 'Every werewolf is out. The village is safe!',
  winTell: 'Everyone can show their role cards now.',
  statRounds: 'Rounds',
  statOut: 'Players out',
  steps: {
    sleep: ['🌙', 'Night falls. Everyone, close your eyes.', 'Wait until every eye is shut. Tap the table softly to cover small noises.'],
    wolves: ['🐺', 'Werewolves, open your eyes. Silently point at someone to catch.', 'They must agree. Remember who they pick.'],
    wolvesSleep: ['🐺', 'Werewolves, close your eyes.', ''],
    seer: ['🔮', 'Seer, open your eyes. Point at someone to check.', 'Show thumbs up if they are a werewolf, thumbs down if not.'],
    seerSleep: ['🔮', 'Seer, close your eyes.', ''],
    doctor: ['🩺', 'Doctor, open your eyes. Point at someone to protect tonight.', 'If it is the werewolves\' pick, nobody is caught tonight.'],
    doctorSleep: ['🩺', 'Doctor, close your eyes.', ''],
    wake: ['☀️', 'Everyone, wake up! The sun is rising.', ''],
    news: ['📜', 'Tell the village who the werewolves caught in the night.', 'Mark them out below. If the Doctor saved them, say "Nobody was caught!"'],
    hunter: ['🏹', 'If the Hunter is out, they point at someone to take with them.', 'Mark that player out too.'],
    talk: ['🗣️', 'Talk it over! Who is acting suspicious?', 'Give it a few minutes. Players who are out stay quiet.'],
    vote: ['🗳️', 'Vote! On three, everyone points at someone. Most votes is out.', 'A tie means nobody is out today. Mark the player out below.'],
    voteMayor: ['🗳️', 'Vote! On three, everyone points at someone. Most votes is out.', 'The Mayor\'s vote counts twice. A tie means nobody is out.'],
    reveal: ['🃏', 'The player voted out shows their role card.', 'Then night falls again.'],
  },
  // key
  noRoleKey: 'no role',
};

const PEEK_MS = 5000;
const CHARGE_MS = 350;
const FADE_MS = 220;
const DEFAULT_GAMES = 3;
const DEFAULT_EXTRAS = 'SD';

function blank() {
  return { k: 0 };
}

function validate(def) {
  const problems = [];
  const k = def?.k ?? 0;
  if (!Number.isInteger(k) || k < 0 || k > MAX_GAMES) problems.push(STR.badGames);
  if (def?.n !== undefined && (!Number.isInteger(def.n) || def.n < 1 || def.n > MAX_WOLVES)) problems.push(STR.badWolves);
  if (def?.x !== undefined && (typeof def.x !== 'string' || cleanExtras(def.x) !== def.x || !def.x)) problems.push(STR.badExtras);
  return problems;
}

function nameList(names) {
  return names.length > 3 ? `${names.slice(0, 3).join(', ')}, ...` : names.join(', ');
}

function validateGuests(def, guests) {
  const problems = [];
  if (guests.length < MIN_PLAYERS) problems.push(STR.fewGuests(MIN_PLAYERS));
  if (!def?.k) return [...problems, STR.needDeal];
  const { bad, games } = checkDeal(def.k, wolvesFor(def, guests.length), cleanExtras(def.x), guests.map((g) => g.secret));
  if (bad.length) problems.push(STR.noRole(nameList(bad.map((i) => guests[i].name))));
  else if (games.length) problems.push(STR.mismatch);
  return problems;
}

function summary(def, state) {
  return Number.isInteger(state?.o) && def?.k ? STR.gameN(clamp(state.o, 0, def.k - 1) + 1) : '';
}

function countsText(players, wolves, extras) {
  const counts = roleCounts(players, wolves, extras);
  const parts = [STR.wolfCount(counts.W), ...[...extras].map((c) => ROLES[c].name.toLowerCase())];
  if (counts.V) parts.push(STR.villagerCount(counts.V));
  return parts.join(', ');
}

function editor(def, onChange, ctx) {
  let current = { ...def };
  const players = ctx.guests.length;
  let games = current.k || DEFAULT_GAMES;
  let wolves = current.n || 0;
  let extras = current.k ? cleanExtras(current.x) : DEFAULT_EXTRAS;
  let built = false;
  const box = div('stack werewolf-editor');

  const gamesValue = span('werewolf-step-value');
  const gamesStep = stepper({
    center: gamesValue,
    downTitle: STR.fewerGames,
    upTitle: STR.moreGames,
    min: 1,
    max: MAX_GAMES,
    onStep: (d) => {
      games = clamp(games + d, 1, MAX_GAMES);
      refresh();
    },
  });

  const wolfToggle = choiceToggle(
    [{ id: 0, label: STR.auto(autoWolves(players)) }, ...[1, 2, 3].map((n) => ({ id: n, label: String(n) }))],
    wolves,
    (id) => {
      wolves = id;
      if (built) refresh();
    },
  );
  wolfToggle.classList.add('werewolf-wolves');

  const chips = div('chips werewolf-extras');
  const chipFor = new Map();
  for (const c of EXTRAS) {
    const role = ROLES[c];
    const chip = labeledButton(null, `${role.emoji} ${role.name}`, 'chip');
    chip.title = role.power;
    chip.addEventListener(evt.click, () => {
      extras = cleanExtras(extras.includes(c) ? extras.replace(c, '') : extras + c);
      refresh();
    });
    chipFor.set(c, chip);
    chips.append(chip);
  }

  const problem = p('text-danger werewolf-problem');
  const note = p('status text-warn werewolf-note');
  const status = p('status werewolf-status');
  const deal = button(STR.deal, STR.deal, 'primary werewolf-deal');

  const settingsChanged = () => current.k !== games || (current.n || 0) !== wolves || cleanExtras(current.x) !== extras;

  function refresh() {
    gamesValue.textContent = STR.gameCount(games);
    gamesStep.set(games);
    for (const [c, chip] of chipFor) setPressed(chip, extras.includes(c));

    const count = wolves || autoWolves(players);
    const why = dealProblem(players, count, extras);
    problem.textContent = why === 'few' ? STR.few(MIN_PLAYERS) : why === 'wolves' ? STR.tooManyWolves(players) : why === 'roles' ? STR.tooManyRoles(players) : '';
    problem.hidden = !why;
    note.textContent = STR.fewish(GOOD_PLAYERS);
    note.hidden = Boolean(why) || players >= GOOD_PLAYERS;
    deal.disabled = Boolean(why);
    const label = current.k ? STR.dealAgain : STR.deal;
    deal.textContent = label;
    deal.title = label;
    deal.setAttribute('aria-label', label);

    const secrets = ctx.guests.map((g) => ctx.getSecret(g.key) ?? '');
    const check = checkDeal(current.k || 0, wolvesFor(current, players), cleanExtras(current.x), secrets);
    const dealtOk = current.k > 0 && !check.bad.length && !check.games.length;
    let text;
    let ok = false;
    if (!current.k) text = STR.notDealt;
    else if (!dealtOk) text = STR.stale;
    else if (settingsChanged()) text = STR.changed;
    else {
      text = STR.dealtSummary(current.k, countsText(players, wolvesFor(current, players), cleanExtras(current.x)));
      ok = true;
    }
    status.textContent = text;
    status.classList.toggle('text-ok', ok);
    status.classList.toggle('text-warn', !ok);
  }

  deal.addEventListener(evt.click, async () => {
    if (current.k && !(await confirmDialog({ title: STR.redealTitle, message: STR.redealMessage, confirmLabel: STR.redealGo }))) return;
    const count = wolves || autoWolves(players);
    if (dealProblem(players, count, extras)) return;
    const roles = dealRoles(players, games, count, extras);
    ctx.guests.forEach((g, i) => ctx.setSecret(g.key, roles[i]));
    current = { k: games };
    if (wolves) current.n = wolves;
    if (extras) current.x = extras;
    onChange(current);
    refresh();
  });

  if (!players) {
    box.append(div('empty', STR.noGuests));
    return box;
  }

  box.append(
    div('section-label', STR.games), gamesStep.el,
    div('section-label', STR.wolves), wolfToggle,
    tipLabel(STR.extras, [...EXTRAS].map((c) => `${ROLES[c].emoji} ${ROLES[c].name}: ${ROLES[c].power}`).join(' ')), chips,
    problem, note, deal, status,
  );
  built = true;
  refresh();
  return box;
}

function gamePicker(count, selected, onPick) {
  const row = div('werewolf-games');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', STR.game);
  row.append(span('werewolf-games-label', STR.game));
  const buttons = [];
  for (let i = 0; i < count; i++) {
    const b = plainButton(String(i + 1), 'werewolf-game');
    b.setAttribute('aria-label', STR.gameN(i + 1));
    setPressed(b, i === selected);
    b.addEventListener(evt.click, () => {
      buttons.forEach((x, n) => setPressed(x, n === i));
      onPick(i);
    });
    buttons.push(b);
    row.append(b);
  }
  return row;
}

function howToPlay() {
  const toggle = labeledButton(iconId.circleInfo, STR.howTo, 'werewolf-howto');
  toggle.setAttribute('aria-expanded', 'false');
  const list = ul('werewolf-rules');
  list.append(...STR.rules.map((t) => li(null, t)));
  list.hidden = true;
  toggle.addEventListener(evt.click, () => {
    list.hidden = !list.hidden;
    toggle.setAttribute('aria-expanded', String(!list.hidden));
  });
  const box = div('stack tight werewolf-help');
  box.append(toggle, list);
  return box;
}

function roleCard(letter) {
  const role = ROLES[letter];
  const card = span(classes('werewolf-role', role.team === WOLF && 'werewolf-is-wolf'));
  const night = span('werewolf-role-night');
  night.append(span('werewolf-role-night-label', `${STR.atNight}: `), role.night);
  card.append(
    span({ class: 'werewolf-role-emoji', 'aria-hidden': 'true' }, role.emoji),
    span('werewolf-role-name', role.name),
    span('badge werewolf-team', STR.team(role.team)),
    span('werewolf-role-power', role.power),
    night,
  );
  return card;
}

function badge() {
  return span({ class: 'werewolf-badge', 'aria-hidden': 'true' }, '🐺');
}

function srRegion() {
  return div({ class: 'werewolf-sr', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
}

function playNote(root, title, sub) {
  const box = div('stack center werewolf-screen');
  box.append(badge(), h3('werewolf-title', title), p('muted', sub));
  root.replaceChildren(box);
  return () => {};
}

function playGuest(root, ctx) {
  const k = ctx.def?.k ?? 0;
  const roles = String(ctx.guest.secrets?.[ctx.gameId] ?? '');
  if (!k || roles.length !== k || [...roles].some((c) => !ROLES[c])) return playNote(root, STR.noRoleTitle, STR.noRoleSub);

  let state = ctx.state ?? {};
  let open = clamp(Number.isInteger(state.o) ? state.o : 0, 0, k - 1);
  const abort = new AbortController();
  const { signal } = abort;
  let peekTimer = 0;
  let chargeTimer = 0;
  let fadeTimer = 0;
  let shown = false;

  const padLabel = span('werewolf-pad-label', STR.hold);
  const cover = span('werewolf-pad-cover');
  const ring = svg('svg', { viewBox: '0 0 44 44', class: 'werewolf-ring', 'aria-hidden': 'true' });
  ring.append(svg('circle', { cx: 22, cy: 22, r: 18, class: 'werewolf-ring-bg' }), svg('circle', { cx: 22, cy: 22, r: 18, class: 'werewolf-ring-fg' }));
  ring.style.setProperty('--charge', `${reducedMotion() ? 0 : CHARGE_MS}ms`);
  cover.append(span({ class: 'werewolf-pad-moon', 'aria-hidden': 'true' }, '🌙'), ring, padLabel);
  const reveal = span({ class: 'werewolf-reveal', 'aria-hidden': 'true' });
  const announcer = srRegion();
  const pad = plainButton(cover, 'werewolf-pad');
  pad.append(reveal);
  pad.setAttribute('aria-label', STR.holdLabel);
  const peek = button(STR.showFive, STR.showFive, 'werewolf-peek');

  const keep = (o, seen = false) => {
    if (state.o === o && (state.r || !seen)) return;
    state = seen ? { ...state, o, r: 1 } : { ...state, o };
    ctx.save(state);
  };
  const show = () => {
    if (shown) return;
    shown = true;
    clearTimeout(chargeTimer);
    clearTimeout(fadeTimer);
    pad.classList.remove('charging');
    const role = ROLES[roles[open]];
    reveal.replaceChildren(roleCard(roles[open]), span('werewolf-pad-release', STR.holding));
    announcer.textContent = STR.yourRole(role.name, STR.team(role.team), role.power);
    pad.classList.add(cls.revealed);
    void reveal.offsetWidth;
    reveal.classList.add('werewolf-in');
    feel('reveal');
    keep(open, true);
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
    peek.disabled = false;
    if (!shown) return;
    shown = false;
    announcer.textContent = '';
    reveal.classList.remove('werewolf-in');
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => {
      reveal.replaceChildren();
      pad.classList.remove(cls.revealed);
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
  pad.addEventListener(evt.keyup, (e) => {
    if (e.key === keys.space || e.key === keys.enter) e.preventDefault();
    hide();
  });
  pad.addEventListener(evt.click, (e) => {
    if (e.detail) return;
    show();
    peekTimer = setTimeout(hide, PEEK_MS);
  });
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

  const box = div('stack center werewolf-screen');
  box.append(badge());
  if (k > 1) {
    box.append(gamePicker(k, open, (o) => {
      hide();
      open = o;
      keep(o);
    }), p('muted werewolf-pick-hint', STR.pickGame));
  }
  box.append(pad, announcer, peek, p('muted werewolf-secret', STR.secret), howToPlay());
  root.replaceChildren(box);
  return () => {
    clearTimeout(peekTimer);
    clearTimeout(chargeTimer);
    clearTimeout(fadeTimer);
    abort.abort();
  };
}

function playHost(root, ctx) {
  const def = ctx.def ?? {};
  const k = def.k ?? 0;
  const guests = ctx.guests ?? [];
  const secrets = guests.map((g) => g.secrets?.[ctx.gameId] ?? '');
  const steps = narratorSteps(cleanExtras(def.x));
  let state = { o: 0, e: [], s: 0, ...(ctx.state ?? {}) };
  let open = clamp(Number.isInteger(state.o) ? state.o : 0, 0, Math.max(0, k - 1));
  let step = clamp(Number.isInteger(state.s) ? state.s : 0, 0, steps.length - 1);
  let shown = false;
  let winKey = '';

  if (!k || !secrets.some((s) => s.length === k)) return playNote(root, STR.hostTitle, STR.noPlayers);

  const outKeys = () => state.e.find(([g]) => g === open)?.[1] ?? [];
  const persist = (changes) => {
    state = { ...state, ...changes };
    ctx.save(state);
  };
  const setOut = (list) => {
    const e = state.e.filter(([g]) => g !== open);
    if (list.length) e.push([open, list]);
    persist({ e });
  };
  const winner = () => {
    const out = new Set(outKeys());
    return checkWin(gameRoles(secrets, open), guests.map((g, i) => (out.has(g.key) ? i : -1)).filter((i) => i >= 0));
  };

  const announcer = srRegion();
  const script = div('werewolf-script');
  const winBox = div('werewolf-win');
  const list = div('list werewolf-players');
  const eye = labeledButton(iconId.eye, STR.showRoles, 'werewolf-eye');
  const restart = labeledButton(iconId.rotateLeft, STR.restart, 'werewolf-restart');

  function renderScript(say = false) {
    const id = steps[step];
    const [emoji, line, tip] = STR.steps[id];
    const night = isNight(id);
    script.classList.toggle('werewolf-day', !night);
    const head = div('werewolf-script-head');
    head.append(span('werewolf-phase', night ? `🌙 ${STR.night}` : `☀️ ${STR.day}`), span('muted', STR.stepOf(step + 1, steps.length)));
    const back = labeledButton(iconId.chevronLeft, STR.back, 'werewolf-back');
    back.disabled = step === 0;
    const last = step === steps.length - 1;
    const next = labeledButton(null, last ? STR.nextNight : STR.next, 'primary werewolf-next');
    next.append(icon(iconId.chevronRight));
    back.addEventListener(evt.click, () => {
      step = Math.max(0, step - 1);
      persist({ s: step });
      renderScript(true);
      (script.querySelector('.werewolf-back:not(:disabled)') ?? script.querySelector('.werewolf-next')).focus();
    });
    next.addEventListener(evt.click, () => {
      step = last ? 0 : step + 1;
      persist(last ? { s: step, n: (state.n ?? 0) + 1 } : { s: step });
      feel('tap');
      renderScript(true);
      script.querySelector('.werewolf-next').focus();
    });
    const nav = div('werewolf-script-nav');
    nav.append(back, next);
    const body = div('werewolf-line-box');
    body.append(span({ class: 'werewolf-line-emoji', 'aria-hidden': 'true' }, emoji), p('werewolf-line', line));
    if (tip) body.append(p('muted werewolf-tip', tip));
    if (say) body.classList.add('werewolf-in');
    script.replaceChildren(head, body, nav);
    if (say) announcer.textContent = STR.stepSay(night ? STR.night : STR.day, line);
  }

  function renderPlayers() {
    const roles = gameRoles(secrets, open);
    const out = new Set(outKeys());
    const rows = guests.map((g, i) => {
      const letter = roles[i];
      const role = ROLES[letter];
      const isOut = out.has(g.key);
      const row = plainButton(span('werewolf-player-name', g.name), classes('row werewolf-player', isOut && cls.done));
      row.setAttribute('aria-pressed', String(isOut));
      const tag = span(classes('werewolf-player-role', shown && role?.team === WOLF && 'werewolf-is-wolf'));
      tag.textContent = !role ? STR.noRoleKey : shown ? `${role.emoji} ${role.name}` : STR.hidden;
      row.append(tag);
      if (isOut) row.append(span('badge werewolf-out', STR.out));
      row.disabled = !role;
      row.addEventListener(evt.click, () => {
        const before = winner();
        const keysOut = outKeys();
        setOut(isOut ? keysOut.filter((x) => x !== g.key) : [...keysOut, g.key]);
        renderPlayers();
        list.children[i]?.focus();
        const after = winner();
        if (after && after !== before) {
          announcer.textContent = (after === WOLF ? `${STR.winWolves} ${STR.winWolvesSub}` : `${STR.winVillage} ${STR.winVillageSub}`).replace(/^S+s/u, '');
          feel('win');
          winBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
      return row;
    });
    list.replaceChildren(...rows);
    renderWin();
  }

  function renderWin() {
    const side = winner();
    winBox.hidden = !side;
    if (!side) {
      winBox.replaceChildren();
      winKey = '';
      return;
    }
    const rounds = (state.n ?? 0) + 1;
    const key = `${side}:${rounds}:${outKeys().length}`;
    if (key === winKey) return;
    winKey = key;
    winBox.classList.toggle('werewolf-is-wolf', side === WOLF);
    winBox.replaceChildren(resultCard({
      glyph: side === WOLF ? '🐺' : '🏡',
      title: side === WOLF ? STR.winWolves : STR.winVillage,
      sub: `${side === WOLF ? STR.winWolvesSub : STR.winVillageSub} ${STR.winTell}`,
      stats: [
        { label: STR.statRounds, value: rounds },
        { label: STR.statOut, value: outKeys().length },
      ],
    }));
  }

  eye.addEventListener(evt.click, () => {
    shown = !shown;
    eye.replaceChildren();
    const fresh = labeledButton(shown ? iconId.eyeSlash : iconId.eye, shown ? STR.hideRoles : STR.showRoles);
    eye.append(...fresh.childNodes);
    setPressed(eye, shown);
    renderPlayers();
  });
  setPressed(eye, false);
  restart.addEventListener(evt.click, async () => {
    if (!(await confirmDialog({ title: STR.restartTitle, message: STR.restartMessage, confirmLabel: STR.restartGo }))) return;
    step = 0;
    setOut([]);
    persist({ s: 0, n: 0 });
    renderScript();
    renderPlayers();
  });

  const box = div('stack werewolf-screen werewolf-host');
  if (k > 1) {
    box.append(gamePicker(k, open, (o) => {
      open = o;
      step = 0;
      persist({ o, s: 0, n: 0 });
      renderScript();
      renderPlayers();
    }));
  }
  const playersHead = div('werewolf-players-head');
  playersHead.append(div('section-label', STR.players), eye);
  box.append(announcer, winBox, script, playersHead, p('muted werewolf-tap-hint', STR.tapHint), list, restart);
  renderScript();
  renderPlayers();
  root.replaceChildren(box);
  return () => {};
}

function play(root, ctx) {
  if (ctx.isHost || !ctx.guest) return playHost(root, ctx);
  return playGuest(root, ctx);
}

function answerKey(def, ctx) {
  const k = def?.k ?? 0;
  const guests = ctx.guests ?? [];
  if (!k || !guests.length) return null;
  const secrets = guests.map((g) => g.secrets?.[ctx.gameId] ?? '');
  const box = div('stack werewolf-key');
  for (let g = 0; g < k; g++) {
    const roles = gameRoles(secrets, g);
    const list = div('list');
    guests.forEach((guest, i) => {
      const role = ROLES[roles[i]];
      const row = div('row');
      const main = div('row-main');
      main.append(div('row-title', guest.name));
      row.append(main, span(classes('werewolf-player-role', role?.team === WOLF && 'werewolf-is-wolf', !role && 'muted'), role ? `${role.emoji} ${role.name}` : STR.noRoleKey));
      list.append(row);
    });
    box.append(div('section-label', STR.gameN(g + 1)), list);
  }
  return box;
}

export function done(def, state) {
  return Boolean(state?.r);
}

export default {
  type: 'werewolf',
  done,
  label: 'Werewolf',
  icon: '🐺',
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

