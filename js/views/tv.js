// TV Mode: the party QR, logo, date and games on a big screen so guests can scan in from across the room.
// Opens for any role: it shows only public party info.
import { partyLogo } from '../components/party-logo.js';
import { todayKey } from '../components/parties-logic.js';
import { tvDateLine, tvTiles } from '../components/tv-logic.js';
import { button, cls, div, iconLink, p, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { TIMING, reducedMotion } from '../core/feel.js';
import { icon, iconId } from '../core/icons.js';
import { holdWakeLock } from '../core/wakelock.js';
import { partyUrl } from '../data/codec.js';
import { loadSession } from '../data/session.js';
import { routes } from '../routes.js';
import { mountNotFound } from '../ui/parts.js';
import { renderQr } from '../ui/qr.js';
import { strings } from '../strings.js';

const STR = {
  scan: 'Scan To Join',
  needKey: 'Ask the host for your 3-letter key',
  noKey: 'No key needed',
  exit: 'Exit TV Mode',
  fullscreen: 'Fullscreen',
  exitFullscreen: 'Exit Fullscreen',
  games: 'Games',
  locked: 'Locked',
  tooBig: 'This party is too big for one QR code.',
  loadFailed: 'TV Mode could not open. Go back to the start and try again.',
};

const IDLE_MS = 3000;
const REPLAY_MS = 45000;
const FULLSCREEN_CHANGE = 'fullscreenchange';
const IDLE_CLASS = 'tv-idle';
const GENTLE_CLASS = 'gentle';

function qrCard(session) {
  const { party } = session;
  const box = div('tv-qr-card');
  const qr = renderQr(partyUrl(session.code));
  if (qr) {
    const wrap = div('qr-box tv-qr');
    wrap.append(qr);
    box.append(wrap);
  } else {
    box.append(p('tv-qr-fail', STR.tooBig));
  }
  box.append(p('tv-scan', STR.scan), p('tv-key', party.open ? STR.noKey : STR.needKey));
  return box;
}

function tile(item, index) {
  const node = div('tv-tile');
  node.style.setProperty('--tv-delay', `${index * TIMING.stagger}ms`);
  if (item.locked) node.classList.add(cls.locked);
  node.append(span({ class: 'tv-glyph', 'aria-hidden': 'true' }, item.glyph), span('tv-name', item.name));
  if (item.locked) {
    const lock = span({ class: 'tv-lock', role: 'img', 'aria-label': STR.locked });
    lock.append(icon(iconId.lock));
    node.append(lock);
  }
  return node;
}

function mainPanel(session, today) {
  const { party } = session;
  const panel = div('tv-main');
  panel.append(partyLogo(party, { size: 'lg', animate: true }));
  const dateLine = tvDateLine(party.date, today);
  if (dateLine) panel.append(p('tv-date', dateLine));
  const grid = div({ class: `tv-grid ${cls.entering}`, role: 'list', 'aria-label': STR.games });
  tvTiles(party).forEach((item, i) => {
    const node = tile(item, i);
    node.setAttribute('role', 'listitem');
    grid.append(node);
  });
  panel.append(grid);
  return { panel, grid };
}

export function mount(root, params) {
  const { id } = params;
  const abort = new AbortController();
  const { signal } = abort;
  let disposed = false;
  let idleTimer = 0;
  let replayTimer = 0;

  loadSession(id).then((session) => {
    if (disposed) return;
    if (!session) {
      mountNotFound(root, strings.partyNotFound);
      return;
    }
    holdWakeLock(signal);
    const screen = div('tv');
    const { panel, grid } = mainPanel(session, todayKey());
    const stage = div('tv-stage');
    stage.append(qrCard(session), panel);

    // Back to the lobby for everyone (the host's bar is there), never the host tools page.
    const exit = iconLink(iconId.xmark, STR.exit, routes.party(id), 'tv-exit');
    const fs = button(STR.fullscreen, null, 'tv-fs');
    const controls = div('tv-controls');
    controls.append(fs, exit);
    screen.append(stage, controls);
    root.replaceChildren(screen);

    const showControls = () => {
      screen.classList.remove(IDLE_CLASS);
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => screen.classList.add(IDLE_CLASS), IDLE_MS);
    };
    const syncFullscreen = () => {
      fs.textContent = document.fullscreenElement ? STR.exitFullscreen : STR.fullscreen;
    };
    const onFullscreen = () => {
      try {
        if (document.fullscreenElement) document.exitFullscreen?.()?.catch?.(() => {});
        else document.documentElement.requestFullscreen?.()?.catch?.(() => {});
      } catch {
        // fullscreen is best effort
      }
    };
    fs.addEventListener(evt.click, onFullscreen);
    for (const type of [evt.pointermove, evt.pointerdown, evt.keydown]) window.addEventListener(type, showControls, { signal });
    document.addEventListener(FULLSCREEN_CHANGE, syncFullscreen, { signal });
    showControls();

    // A gentle pop-in again now and then, so the screen is alive but quiet.
    const replay = () => {
      grid.classList.remove(cls.entering, GENTLE_CLASS);
      void grid.offsetWidth;
      grid.classList.add(GENTLE_CLASS);
    };
    if (!reducedMotion()) replayTimer = setInterval(replay, REPLAY_MS);
  }).catch((err) => {
    console.error('TV Mode could not open', err);
    if (!disposed) mountNotFound(root, STR.loadFailed);
  });

  return () => {
    disposed = true;
    abort.abort();
    clearTimeout(idleTimer);
    clearInterval(replayTimer);
    if (document.fullscreenElement) document.exitFullscreen?.()?.catch?.(() => {});
  };
}
