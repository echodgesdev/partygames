import { classes, cls, div, h2, labeledButton, p, plainButton, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { card, emptyState, mountNotFound } from '../ui/parts.js';
import { codeEntry } from '../ui/code-entry.js';
import { partyHeader, startEdit, versionGlyphs } from '../components/party-bar.js';
import { DEMO_ID, quickPlayCodeLine } from '../components/quickplay.js';
import { quickPlaySeed } from '../components/quickplay-logic.js';
import { enterLine, lobbyTop, passportGames } from '../components/passport.js';
import { daysToGo, isStamped } from '../components/passport-logic.js';
import { waitingForDay } from '../components/parties-logic.js';
import { formatPartyDate, todayKey } from '../core/time.js';
import { showSplash } from '../components/splash.js';
import { installTip } from '../ui/install.js';
import { confirmDialog, openModal } from '../ui/modal.js';
import { modalRow } from '../ui/rows.js';
import {
  gameState,
  isPlayable,
  leave,
  loadSession,
  playDefOf,
  role,
  unlock,
} from '../data/session.js';
import { celebrate } from '../data/juice.js';
import { gameType, isListed, plusOnePlays } from '../games/index.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';
import { welcomeScreen } from './party-welcome.js';
import { plural } from '../core/math.js';

const CODE_MIN = 3;
const CODE_MAX = 6;
const TIP_DELAY_MS = 3600; // after the stamp animation (ring ~600 ms after its start) and the splash

const STR = {
  plusOneNote: 'Some games need a key from the host.',
  haveKey: 'Got A Key? Enter It',
  switchKeyTitle: 'Enter A Key?',
  switchKeyMessage: 'Your game progress stays on this phone.',
  switchKeyConfirm: 'Enter Key',
  notYou: 'Not You? Switch',
  leaveHost: 'Leave Host Mode',
  switchTitle: 'Switch User?',
  switchMessage: 'You will be asked for a key again. Your game progress stays on this phone.',
  leaveTitle: 'Leave Host Mode?',
  leaveMessage: 'You will need the host PIN to come back.',
  switchConfirm: 'Switch',
  leaveConfirm: 'Leave',
  noGames: 'This party has no games yet.',
  editParty: 'Edit Party',
  waitTitle: (date) => `The Games Open ${date}`,
  waitSub: (days) => `${days} ${plural(days, 'day')} to go`,
  waitHost: (date) => `Guests see the games from ${date}. You can play them now.`,
  unlockTitle: (name) => `Unlock ${name}`,
  codePrompt: 'Access code',
  codeWrong: 'That code is not right.',
  unlock: 'Unlock',
  stamped: 'stamped',
  version: 'Party Version',
  loadFailed: 'This party could not open. Go back to the start and try again.',
};

export { mountQuickPlay } from './party-quickplay.js';

export function mount(root, params) {
  const { id } = params;
  const demo = id === DEMO_ID;
  let disposed = false;
  let session = null;
  let welcome = null;
  let top = null;
  let tipTimer = 0;

  function inLobby() {
    showSplash(session.party, { line: enterLine(session) });
    renderLobby();
  }

  function enter() {
    showSplash(session.party, { line: enterLine(session) });
    renderLobby();
  }

  function stopLobby() {
    top?.stop();
    clearTimeout(tipTimer);
  }

  function openUnlock(game) {
    let modal = null;
    const go = labeledButton(iconId.check, STR.unlock, 'primary');
    const entry = codeEntry({
      placeholder: STR.codePrompt,
      min: CODE_MIN,
      max: CODE_MAX,
      check: async (value) => {
        go.disabled = true;
        try {
          return await unlock(session, game.id, value);
        } finally {
          go.disabled = false;
        }
      },
      wrong: STR.codeWrong,
      onOk: () => {
        celebrate();
        modal.close();
        location.hash = routes.game(id, game.id);
      },
      isDisposed: () => disposed,
    });
    const { field, error: out } = entry;
    // Quick Play says its code out loud, and the error shares the field's row (no empty row).
    const rows = demo
      ? [modalRow(null, quickPlayCodeLine()), modalRow(null, field, out.el), modalRow(null, go)]
      : [modalRow(null, field), modalRow(null, out.el), modalRow(null, go)];
    modal = openModal(STR.unlockTitle(game.name), ...rows);

    go.addEventListener(evt.click, entry.submit);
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
      return card({ ...base, locked: true, onClick: () => openUnlock(game) });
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

  function editParty() {
    const btn = labeledButton(iconId.penToSquare, STR.editParty);
    btn.addEventListener(evt.click, () => startEdit(session));
    return btn;
  }

  function renderLobby() {
    const plus = session.role === role.plus;
    const body = div(classes('page', 'stack'));
    const listed = session.party.games.filter(isListed);
    const games = plus ? listed.filter(plusOnePlays) : listed;
    stopLobby();
    const stamps = passportGames(session);
    top = lobbyTop({ partyId: id, games: stamps });
    const today = todayKey();
    const waiting = waitingForDay(session.party, today);
    const opens = formatPartyDate(session.party.date);
    if (waiting && !session.isHost) body.append(waitCard(opens, daysToGo(session.party.date, today)));
    else if (games.length) {
      if (waiting) body.append(p({ class: 'guest-wait-note', role: 'note' }, STR.waitHost(opens)));
      body.append(...games.map(gameCard));
    } else body.append(emptyState(STR.noGames, ...(session.isHost && !demo ? [editParty()] : [])));
    if (plus && !waiting && games.length < listed.length) body.append(p('muted guest-plus-note', STR.plusOneNote));
    if (!demo) body.append(leaveFooter());
    const versionLine = p('guest-version');
    versionLine.append(`${STR.version} `, versionGlyphs(session.code));
    body.append(versionLine);
    // The install tip goes below everything, so the cards never shift when it appears.
    if (!demo && stamps.some((g) => g.stamped)) {
      tipTimer = setTimeout(() => {
        if (disposed) return;
        const tip = installTip({ onClose: () => tip.remove() });
        if (tip) body.append(tip);
      }, TIP_DELAY_MS);
    }
    const onLeft = () => welcome.show('choice');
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
      welcome.show(plus ? 'guest' : 'choice');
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
      const seed = quickPlaySeed();
      location.replace(seed ? routes.quickPlaySeed(seed) : routes.quickPlay);
      return;
    }
    if (!session) {
      mountNotFound(root, strings.partyNotFound);
      return;
    }
    welcome = welcomeScreen({ root, session, isDisposed: () => disposed, enter, beforeShow: stopLobby });
    if (session.role) renderLobby();
    else welcome.show('choice');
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
