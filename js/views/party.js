import { a, classes, cls, div, h2, iconButton, labeledButton, p, plainButton } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { card, codeField, emptyState, infoTip, mountNotFound, screenHeader } from '../components/parts.js';
import { renderQr } from '../components/qr.js';
import { copyText, shareLink } from '../components/share.js';
import { partyUrl } from '../data/codec.js';
import { confirmDialog, openModal } from '../components/modal.js';
import { modalRow } from '../components/rows.js';
import { enterAsGuest, enterAsHost, enterAsPlusOne, gameState, isPlayable, leave, loadSession, role, unlock } from '../data/session.js';
import { celebrate } from '../data/juice.js';
import { gameType, plusOnePlays } from '../games/index.js';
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
  plusOne: "I'm a plus-one",
  plusOneTip: 'No key from the host? Join as a plus-one to play the open games. Locked games and personal ones (like secret missions) need a key.',
  hiPlusOne: 'Hi, plus-one! 👋',
  plusOneNote: 'Some games need a key from the host.',
  haveKey: 'Got a key? Enter it',
  switchKeyTitle: 'Enter a key?',
  switchKeyMessage: 'Your game progress stays on this phone.',
  switchKeyConfirm: 'Enter key',
  share: 'Share party',
  shareTitle: 'Share this party',
  shareNote: 'Let someone at the party scan this, or send them the link. They need their own key from the host, or they can join as a plus-one.',
  shareSend: 'Share link',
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
      const plusBtn = labeledButton(iconId.plus, STR.plusOne, 'guest-plus');
      plusBtn.addEventListener(evt.click, () => {
        enterAsPlusOne(session);
        renderLobby();
        celebrate();
      });
      const plusRow = div('tip-label guest-plus-row');
      plusRow.append(plusBtn, infoTip(STR.plusOneTip));
      const home = a({ class: 'guest-home', href: routes.home });
      home.append(icon(iconId.house), STR.goHome);
      wrap.append(guestBtn, hostBtn, plusRow, home);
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

  function openShare() {
    const url = partyUrl(session.code);
    const qr = div('guest-share-qr');
    qr.append(renderQr(url));
    const copyBtn = labeledButton(iconId.copy, strings.copyLink);
    const sendBtn = labeledButton(iconId.arrowUpFromBracket, STR.shareSend, 'primary');
    copyBtn.addEventListener(evt.click, () => copyText(url));
    sendBtn.addEventListener(evt.click, () => shareLink(session.party.name, url));
    const actions = div('guest-share-actions');
    actions.append(sendBtn, copyBtn);
    openModal(STR.shareTitle, modalRow(null, qr), modalRow(null, p('muted guest-share-note', STR.shareNote)), modalRow(null, actions));
  }

  function renderLobby() {
    const plus = session.role === role.plus;
    const body = div(classes('page', 'stack'));
    const hello = session.isHost ? STR.hiHost : plus ? STR.hiPlusOne : STR.hiGuest(session.guest.name);
    body.append(p('muted', hello));
    if (session.isHost) body.append(hostTools());
    const games = plus ? session.party.games.filter(plusOnePlays) : session.party.games;
    if (games.length) body.append(...games.map(gameCard));
    else body.append(emptyState(STR.noGames));
    if (plus && games.length < session.party.games.length) body.append(p('muted guest-plus-note', STR.plusOneNote));
    body.append(leaveFooter());
    const shareBtn = iconButton(iconId.qrcode, STR.share);
    shareBtn.addEventListener(evt.click, openShare);
    root.replaceChildren(screenHeader(session.party.name, session.isHost ? routes.home : null, shareBtn), body);
  }

  function hostTools() {
    const link = a({ class: 'btn', href: routes.host(id) });
    link.append(icon(iconId.gear), STR.hostTools);
    return link;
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
