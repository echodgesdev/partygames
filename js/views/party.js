import { a, classes, cls, div, h1, h2, labeledButton, p, plainButton, span } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { textField } from '../ui/controls.js';
import { card, codeField, emptyState, fieldError, infoTip, mountNotFound } from '../ui/parts.js';
import { partyHeader } from '../components/party-bar.js';
import { DEMO_ID, demoLockedCard, openDemo } from '../components/demo.js';
import { demoSeed } from '../components/demo-logic.js';
import { enterLine, lobbyTop, passportGames } from '../components/passport.js';
import { daysToGo, isStamped } from '../components/passport-logic.js';
import { formatPartyDate, todayKey, waitingForDay } from '../components/parties-logic.js';
import { showSplash } from '../components/splash.js';
import { installTip } from '../ui/install.js';
import { confirmDialog, openModal } from '../ui/modal.js';
import { modalRow } from '../ui/rows.js';
import {
  enterAsGuest,
  enterAsHost,
  enterAsPlusOne,
  enterOpen,
  gameState,
  isPlayable,
  leave,
  loadSession,
  playDefOf,
  role,
  savedName,
  unlock,
} from '../data/session.js';
import { celebrate, feel } from '../data/juice.js';
import { gameType, isListed, plusOnePlays } from '../games/index.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';

const KEY_LENGTH = 3;
const PIN_MIN = 4;
const PIN_MAX = 6;
const CODE_MIN = 3;
const CODE_MAX = 6;
const TIP_DELAY_MS = 3600; // after the stamp animation (ring ~600 ms after its start) and the splash

const STR = {
  welcome: 'Welcome to',
  guest: "I'm A Guest",
  host: "I'm The Host",
  plusOne: "I'm A Plus-One",
  plusOneTip: 'No key from the host? Join as a plus-one to play the open games. Locked games and personal ones (like secret missions) need a key.',
  plusOneNote: 'Some games need a key from the host.',
  haveKey: 'Got A Key? Enter It',
  switchKeyTitle: 'Enter A Key?',
  switchKeyMessage: 'Your game progress stays on this phone.',
  switchKeyConfirm: 'Enter Key',
  play: "Let's Play",
  openNote: 'Anyone with the link can play. No keys needed.',
  firstName: 'Your first name (optional)',
  firstNameLabel: 'Your first name',
  goHome: 'Go Home',
  keyPrompt: 'Ask your host for your key',
  keyPlaceholder: 'Your key',
  keyWrong: 'That key is not right. Check with your host.',
  pinPrompt: 'Host PIN',
  pinWrong: 'That PIN is not right.',
  enter: 'Enter',
  back: 'Back',
  notYou: 'Not You? Switch',
  leaveHost: 'Leave Host Mode',
  switchTitle: 'Switch User?',
  switchMessage: 'You will be asked for a key again. Your game progress stays on this phone.',
  leaveTitle: 'Leave Host Mode?',
  leaveMessage: 'You will need the host PIN to come back.',
  switchConfirm: 'Switch',
  leaveConfirm: 'Leave',
  noGames: 'This party has no games yet.',
  waitTitle: (date) => `The Games Open ${date}`,
  waitSub: (days) => (days === 1 ? '1 day to go' : `${days} days to go`),
  waitHost: (date) => `Guests see the games from ${date}. You can play them now.`,
  unlockTitle: (name) => `Unlock ${name}`,
  codePrompt: 'Access code',
  codeWrong: 'That code is not right.',
  unlock: 'Unlock',
  stamped: 'stamped',
  demoLine: 'Let the games begin!',
  openingDemo: 'Setting up Quick Play…',
  demoFailed: 'Quick Play would not open.',
  loadFailed: 'This party could not open. Go back to the start and try again.',
};

// #/play (Quick Play): puts the built-in sample party on this phone, enters it as its guest and lands in its lobby with the splash.
export function mountDemo(root, params = {}) {
  let disposed = false;
  root.replaceChildren(div('status', STR.openingDemo));

  function showFailed() {
    const box = div('status');
    box.append(p(null, STR.demoFailed), a({ class: 'btn', href: routes.home }, strings.backHome));
    root.replaceChildren(box);
  }

  async function start() {
    const session = await openDemo(params.seed);
    if (disposed) return;
    if (!session) {
      showFailed();
      return;
    }
    location.replace(routes.party(DEMO_ID));
    showSplash(session.party, { line: STR.demoLine });
  }

  start().catch((err) => {
    console.error('Quick Play could not open', err);
    if (!disposed) showFailed();
  });
  return () => {
    disposed = true;
  };
}

export function mount(root, params) {
  const { id } = params;
  const demo = id === DEMO_ID;
  let disposed = false;
  let session = null;
  let step = 'choice';
  let top = null;
  let tipTimer = 0;

  async function submitKey(field, out) {
    const value = field.value.trim();
    if (value.length < KEY_LENGTH) return;
    field.disabled = true;
    const ok = await enterAsGuest(session, value);
    if (disposed) return;
    if (ok) {
      showSplash(session.party, { line: enterLine(session) });
      renderLobby();
      return;
    }
    feel('bad');
    field.disabled = false;
    out.set(STR.keyWrong);
    field.value = '';
    field.focus();
  }

  async function submitPin(field, out) {
    const value = field.value.trim();
    if (value.length < PIN_MIN) return;
    field.disabled = true;
    const ok = await enterAsHost(session, value);
    if (disposed) return;
    if (ok) {
      showSplash(session.party, { line: enterLine(session) });
      renderLobby();
      return;
    }
    feel('bad');
    field.disabled = false;
    out.set(STR.pinWrong);
    field.value = '';
    field.focus();
  }

  function goBack() {
    step = 'choice';
    renderWelcome();
  }

  async function playOpen(field, btn) {
    btn.disabled = true;
    const ok = await enterOpen(session, field.value);
    if (disposed) return;
    btn.disabled = false;
    if (!ok) return;
    showSplash(session.party, { line: enterLine(session) });
    renderLobby();
  }

  function openChoice() {
    const name = textField(STR.firstName, 'guest-name', { 'aria-label': STR.firstNameLabel, maxlength: 30, autocomplete: 'given-name', autocapitalize: 'words', enterkeyhint: 'go' });
    name.value = savedName(session);
    const playBtn = labeledButton(iconId.play, STR.play, 'primary');
    playBtn.addEventListener(evt.click, () => playOpen(name, playBtn));
    name.addEventListener(evt.keydown, (e) => {
      if (e.key !== keys.enter) return;
      e.preventDefault();
      playOpen(name, playBtn);
    });
    return [p('muted', STR.openNote), name, playBtn];
  }

  function backButton() {
    const back = labeledButton(null, STR.back, 'guest-back');
    back.addEventListener(evt.click, goBack);
    return back;
  }

  function renderWelcome() {
    top?.stop();
    clearTimeout(tipTimer);
    const box = div(classes('page', 'stack', 'center', 'guest-welcome'));
    const wrap = div('stack');
    box.append(p('muted', STR.welcome), h1('guest-party-name', session.party.name));
    if (step === 'choice') {
      const hostBtn = labeledButton(iconId.key, STR.host);
      hostBtn.addEventListener(evt.click, () => {
        step = 'host';
        renderWelcome();
      });
      const home = a({ class: 'guest-home', href: routes.home });
      home.append(icon(iconId.house), STR.goHome);
      if (session.party.open) wrap.append(...openChoice(), hostBtn, home);
      else {
        const guestBtn = labeledButton(iconId.users, STR.guest, 'primary');
        guestBtn.addEventListener(evt.click, () => {
          step = 'guest';
          renderWelcome();
        });
        const plusBtn = labeledButton(iconId.plus, STR.plusOne, 'guest-plus');
        plusBtn.addEventListener(evt.click, () => {
          enterAsPlusOne(session);
          showSplash(session.party, { line: enterLine(session) });
          renderLobby();
        });
        const plusRow = div('tip-label guest-plus-row');
        plusRow.append(plusBtn, infoTip(STR.plusOneTip, `${strings.moreInfo}: ${STR.plusOne}`));
        wrap.append(guestBtn, hostBtn, plusRow, home);
      }
    } else if (step === 'guest') {
      const field = codeField(STR.keyPlaceholder, KEY_LENGTH);
      field.classList.add('guest-code');
      const out = fieldError(field, 'guest-error text-danger');
      field.addEventListener(evt.input, () => {
        out.set('');
        if (field.value.length >= KEY_LENGTH) submitKey(field, out);
      });
      wrap.append(p('muted', STR.keyPrompt), field, out.el, backButton());
      queueMicrotask(() => field.focus());
    } else {
      const field = codeField(STR.pinPrompt, PIN_MAX);
      field.classList.add('guest-code');
      const out = fieldError(field, 'guest-error text-danger');
      const go = labeledButton(iconId.check, STR.enter, 'primary');
      field.addEventListener(evt.input, () => out.set(''));
      field.addEventListener(evt.keydown, (e) => {
        if (e.key !== keys.enter) return;
        e.preventDefault();
        submitPin(field, out);
      });
      go.addEventListener(evt.click, () => submitPin(field, out));
      wrap.append(p('muted', STR.pinPrompt), field, out.el, go, backButton());
      queueMicrotask(() => field.focus());
    }
    box.append(wrap);
    root.replaceChildren(box);
  }

  function openUnlock(game) {
    const field = codeField(STR.codePrompt, CODE_MAX);
    field.classList.add('guest-code');
    const out = fieldError(field, 'guest-error text-danger');
    const go = labeledButton(iconId.check, STR.unlock, 'primary');
    const modal = openModal(STR.unlockTitle(game.name), modalRow(null, field), modalRow(null, out.el), modalRow(null, go));

    async function submit() {
      const value = field.value.trim();
      if (value.length < CODE_MIN) return;
      go.disabled = true;
      const ok = await unlock(session, game.id, value);
      if (disposed) return;
      if (ok) {
        celebrate();
        modal.close();
        location.hash = routes.game(id, game.id);
        return;
      }
      feel('bad');
      go.disabled = false;
      out.set(STR.codeWrong);
      field.value = '';
      field.focus();
    }

    field.addEventListener(evt.input, () => out.set(''));
    field.addEventListener(evt.keydown, (e) => {
      if (e.key !== keys.enter) return;
      e.preventDefault();
      submit();
    });
    go.addEventListener(evt.click, submit);
    field.focus();
  }

  function stampedGame(game) {
    return isStamped(gameType(game.type), game.def, gameState(session, game));
  }

  function gameCard(game) {
    const type = gameType(game.type);
    const playable = isPlayable(game);
    const base = { title: game.name, sub: type.label, glyph: type.icon };
    if (!playable) {
      const lockedCard = card({ ...base, locked: true, onClick: () => openUnlock(game) });
      return demo ? demoLockedCard(lockedCard) : lockedCard;
    }
    const state = gameState(session, game);
    const badge = type.summary(playDefOf(game), state);
    const node = card({ ...base, badge, href: routes.game(id, game.id) });
    if (stampedGame(game)) {
      node.classList.add(cls.done);
      node.querySelector('.card-icon')?.append(span({ class: 'guest-card-stamp', 'aria-hidden': 'true' }, '✓'));
      node.setAttribute('aria-label', `${node.getAttribute('aria-label')}, ${STR.stamped}`);
    }
    return node;
  }

  // Before the party day of a party that waits for it: a countdown instead of the games.
  function waitCard(opens, days) {
    const box = div({ class: 'guest-wait', role: 'status' });
    box.append(span({ class: 'guest-wait-glyph', 'aria-hidden': 'true' }, '⏳'), h2('guest-wait-title', STR.waitTitle(opens)), p('muted', STR.waitSub(days)));
    return box;
  }

  function renderLobby() {
    const plus = session.role === role.plus;
    const body = div(classes('page', 'stack'));
    const listed = session.party.games.filter(isListed);
    const games = plus ? listed.filter(plusOnePlays) : listed;
    top?.stop();
    clearTimeout(tipTimer);
    const stamps = passportGames(session);
    top = lobbyTop({ partyId: id, games: stamps });
    const today = todayKey();
    const waiting = waitingForDay(session.party, today);
    const opens = formatPartyDate(session.party.date);
    if (waiting && !session.isHost) body.append(waitCard(opens, daysToGo(session.party.date, today)));
    else if (games.length) {
      if (waiting) body.append(p({ class: 'guest-wait-note', role: 'note' }, STR.waitHost(opens)));
      body.append(...games.map(gameCard));
    } else body.append(emptyState(STR.noGames));
    if (plus && !waiting && games.length < listed.length) body.append(p('muted guest-plus-note', STR.plusOneNote));
    if (!demo) body.append(leaveFooter());
    if (!demo && stamps.some((g) => g.stamped)) {
      tipTimer = setTimeout(() => {
        if (disposed) return;
        const tip = installTip({ onClose: () => tip.remove() });
        if (tip) body.prepend(tip);
      }, TIP_DELAY_MS);
    }
    const onLeft = () => {
      step = 'choice';
      renderWelcome();
    };
    const header = partyHeader(session, { lobby: true, back: routes.home, onLeft });
    root.replaceChildren(header, body);
    top.play(header.querySelector('.passport-btn'));
  }

  function leaveFooter() {
    const host = session.isHost;
    const plus = session.role === role.plus;
    const btn = plainButton(host ? STR.leaveHost : plus ? STR.haveKey : STR.notYou, 'btn');
    btn.addEventListener(evt.click, async () => {
      const yes = await confirmDialog({
        title: host ? STR.leaveTitle : plus ? STR.switchKeyTitle : STR.switchTitle,
        message: host ? STR.leaveMessage : plus ? STR.switchKeyMessage : STR.switchMessage,
        confirmLabel: host ? STR.leaveConfirm : plus ? STR.switchKeyConfirm : STR.switchConfirm,
      });
      if (!yes || disposed) return;
      leave(session);
      step = plus ? 'guest' : 'choice';
      renderWelcome();
    });
    const foot = div('guest-foot');
    foot.append(btn);
    return foot;
  }

  async function open() {
    root.replaceChildren(div('status', strings.loading));
    session = await loadSession(id);
    if (disposed) return;
    if (demo && !session?.role) {
      const seed = demoSeed();
      location.replace(seed ? routes.demoSeed(seed) : routes.demo);
      return;
    }
    if (!session) {
      mountNotFound(root, strings.partyNotFound);
      return;
    }
    if (session.role) renderLobby();
    else renderWelcome();
  }

  open().catch((err) => {
    console.error('Party could not open', err);
    if (!disposed) mountNotFound(root, STR.loadFailed);
  });
  return () => {
    disposed = true;
    clearTimeout(tipTimer);
    top?.stop();
  };
}
