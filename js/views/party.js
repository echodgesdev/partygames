import { a, classes, cls, div, h2, labeledButton, p, plainButton } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { card, codeField, emptyState, mountNotFound, screenHeader } from '../components/parts.js';
import { confirmDialog, openModal } from '../components/modal.js';
import { modalRow } from '../components/rows.js';
import { enterAsGuest, enterAsHost, gameState, isPlayable, leave, loadSession, unlock } from '../data/session.js';
import { celebrate } from '../data/juice.js';
import { gameType } from '../games/index.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';

const KEY_LENGTH = 3;
const PIN_MIN = 4;
const PIN_MAX = 6;
const CODE_MIN = 3;
const CODE_MAX = 6;

const STR = {
  welcome: 'Welcome to',
  guest: "I'm a guest",
  host: "I'm the host",
  goHome: 'Go home',
  keyPrompt: 'Ask your host for your key',
  keyPlaceholder: 'Your key',
  keyWrong: 'That key is not right. Check with your host.',
  pinPrompt: 'Host PIN',
  pinWrong: 'That PIN is not right.',
  enter: 'Enter',
  back: 'Back',
  hiGuest: (name) => `Hi ${name}`,
  hiHost: "You're the host",
  hostTools: 'Host tools',
  notYou: 'Not you? Switch',
  leaveHost: 'Leave host mode',
  switchTitle: 'Switch user?',
  switchMessage: 'You will be asked for a key again. Your game progress stays on this phone.',
  leaveTitle: 'Leave host mode?',
  leaveMessage: 'You will need the host PIN to come back.',
  switchConfirm: 'Switch',
  leaveConfirm: 'Leave',
  noGames: 'This party has no games yet.',
  unlockTitle: (name) => `Unlock ${name}`,
  codePrompt: 'Access code',
  codeWrong: 'That code is not right.',
  unlock: 'Unlock',
};

export function mount(root, params) {
  const { id } = params;
  let disposed = false;
  let session = null;
  let step = 'choice';

  function setError(field, message, out) {
    field.classList.toggle(cls.over, !!message);
    out.textContent = message;
  }

  async function submitKey(field, out) {
    const value = field.value.trim();
    if (value.length < KEY_LENGTH) return;
    field.disabled = true;
    const ok = await enterAsGuest(session, value);
    if (disposed) return;
    if (ok) {
      renderLobby();
      celebrate();
      return;
    }
    field.disabled = false;
    setError(field, STR.keyWrong, out);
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
      renderLobby();
      celebrate();
      return;
    }
    field.disabled = false;
    setError(field, STR.pinWrong, out);
    field.value = '';
    field.focus();
  }

  function goBack() {
    step = 'choice';
    renderWelcome();
  }

  function backButton() {
    const back = labeledButton(null, STR.back, 'guest-back');
    back.addEventListener(evt.click, goBack);
    return back;
  }

  function renderWelcome() {
    const box = div(classes('page', 'stack', 'center', 'guest-welcome'));
    const wrap = div('stack');
    box.append(p('muted', STR.welcome), h2(null, session.party.name));
    if (step === 'choice') {
      const guestBtn = labeledButton(iconId.users, STR.guest, 'primary');
      const hostBtn = labeledButton(iconId.key, STR.host);
      guestBtn.addEventListener(evt.click, () => {
        step = 'guest';
        renderWelcome();
      });
      hostBtn.addEventListener(evt.click, () => {
        step = 'host';
        renderWelcome();
      });
      const home = a({ class: 'guest-home', href: routes.home });
      home.append(icon(iconId.house), STR.goHome);
      wrap.append(guestBtn, hostBtn, home);
    } else if (step === 'guest') {
      const field = codeField(STR.keyPlaceholder, KEY_LENGTH);
      const out = p('guest-error text-danger');
      out.setAttribute('role', 'alert');
      field.addEventListener(evt.input, () => {
        setError(field, '', out);
        if (field.value.length >= KEY_LENGTH) submitKey(field, out);
      });
      wrap.append(p('muted', STR.keyPrompt), field, out, backButton());
      queueMicrotask(() => field.focus());
    } else {
      const field = codeField(STR.pinPrompt, PIN_MAX);
      const out = p('guest-error text-danger');
      out.setAttribute('role', 'alert');
      const go = labeledButton(iconId.check, STR.enter, 'primary');
      field.addEventListener(evt.input, () => setError(field, '', out));
      field.addEventListener(evt.keydown, (e) => {
        if (e.key !== keys.enter) return;
        e.preventDefault();
        submitPin(field, out);
      });
      go.addEventListener(evt.click, () => submitPin(field, out));
      wrap.append(p('muted', STR.pinPrompt), field, out, go, backButton());
      queueMicrotask(() => field.focus());
    }
    box.append(wrap);
    root.replaceChildren(box);
  }

  function openUnlock(game) {
    const field = codeField(STR.codePrompt, CODE_MAX);
    const out = p('guest-error text-danger');
    out.setAttribute('role', 'alert');
    const go = labeledButton(iconId.check, STR.unlock, 'primary');
    const modal = openModal(STR.unlockTitle(game.name), modalRow(null, field), modalRow(null, out), modalRow(null, go));

    async function submit() {
      const value = field.value.trim();
      if (value.length < CODE_MIN) return;
      go.disabled = true;
      const ok = await unlock(session, game.id, value);
      if (disposed) return;
      if (ok) {
        modal.close();
        celebrate();
        location.hash = routes.game(id, game.id);
        return;
      }
      go.disabled = false;
      setError(field, STR.codeWrong, out);
      field.value = '';
      field.focus();
    }

    field.addEventListener(evt.input, () => setError(field, '', out));
    field.addEventListener(evt.keydown, (e) => {
      if (e.key !== keys.enter) return;
      e.preventDefault();
      submit();
    });
    go.addEventListener(evt.click, submit);
    field.focus();
  }

  function gameCard(game) {
    const type = gameType(game.type);
    const playable = isPlayable(game);
    const base = { title: game.name, sub: type.label, glyph: type.icon };
    if (!playable) return card({ ...base, locked: true, onClick: () => openUnlock(game) });
    const state = gameState(session, game);
    const badge = type.summary(game.def, state);
    return card({ ...base, badge, href: routes.game(id, game.id) });
  }

  function renderLobby() {
    const body = div(classes('page', 'stack'));
    body.append(p('muted', session.isHost ? STR.hiHost : STR.hiGuest(session.guest.name)));
    if (session.isHost) body.append(hostTools());
    const games = session.party.games;
    if (games.length) body.append(...games.map(gameCard));
    else body.append(emptyState(STR.noGames));
    body.append(leaveFooter());
    root.replaceChildren(screenHeader(session.party.name, session.isHost ? routes.home : null), body);
  }

  function hostTools() {
    const link = a({ class: 'btn', href: routes.host(id) });
    link.append(icon(iconId.gear), STR.hostTools);
    return link;
  }

  function leaveFooter() {
    const host = session.isHost;
    const btn = plainButton(host ? STR.leaveHost : STR.notYou, 'btn');
    btn.addEventListener(evt.click, async () => {
      const yes = await confirmDialog({
        title: host ? STR.leaveTitle : STR.switchTitle,
        message: host ? STR.leaveMessage : STR.switchMessage,
        confirmLabel: host ? STR.leaveConfirm : STR.switchConfirm,
      });
      if (!yes || disposed) return;
      leave(session);
      step = 'choice';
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
    if (!session) {
      mountNotFound(root, strings.partyNotFound);
      return;
    }
    if (session.role) renderLobby();
    else renderWelcome();
  }

  open();
  return () => {
    disposed = true;
  };
}
