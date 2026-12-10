import { button, div, setPressed, setTitle } from '../core/dom.js';
import { evt } from '../core/events.js';
import { svg } from '../core/svg.js';
import { holdWakeLock } from '../core/wakelock.js';
import { mountNotFound } from '../ui/parts.js';
import { partyHeader } from '../components/party-bar.js';
import { feel, setSoundOn, soundOn } from '../data/juice.js';
import { findGame, gameCtx, isPlayable, loadSession, role } from '../data/session.js';
import { boothGame, gameType, isListed, plusOnePlays } from '../games/index.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';

const STR = {
  gameNotFound: 'That game is not in this party.',
  soundOn: 'Sound on',
  soundOff: 'Sound off',
};

// Hand-drawn 24×24 speaker: a filled body plus stroked sound waves (on) or a cross (off).
const SPEAKER = 'M3 9h4l5-4v14l-5-4H3z';
const WAVES = ['M15.5 9a4 4 0 0 1 0 6', 'M18.5 6a8.5 8.5 0 0 1 0 12'];
const CROSS = ['M16 9.5l5 5', 'M21 9.5l-5 5'];

function soundIcon(on) {
  const node = svg('svg', { class: 'fa', viewBox: '0 0 24 24', 'aria-hidden': 'true' });
  node.append(svg('path', { d: SPEAKER }));
  for (const d of on ? WAVES : CROSS) {
    node.append(svg('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round' }));
  }
  return node;
}

function soundButton() {
  const btn = button('', '', 'icon');
  const show = () => {
    const on = soundOn();
    btn.replaceChildren(soundIcon(on));
    setPressed(btn, on);
    setTitle(btn, on ? STR.soundOn : STR.soundOff);
  };
  btn.addEventListener(evt.click, () => {
    const on = !soundOn();
    setSoundOn(on);
    show();
    if (on) feel('tap');
  });
  show();
  return btn;
}

export function mount(root, params) {
  const abort = new AbortController();
  let disposed = false;
  let stopGame = null;

  async function open() {
    const session = await loadSession(params.id);
    if (disposed) return;
    if (!session) {
      mountNotFound(root, strings.partyNotFound);
      return;
    }
    if (!session.role) {
      location.replace(routes.party(params.id));
      return;
    }
    const booth = !params.gameId;
    const game = booth ? boothGame(session.party) : findGame(session, params.gameId);
    if (game && !isListed(game) && !booth) {
      location.replace(routes.photos(params.id));
      return;
    }
    if (!game) {
      mountNotFound(root, STR.gameNotFound);
      return;
    }
    if (!isPlayable(game) || (session.role === role.plus && !plusOnePlays(game))) {
      location.replace(routes.party(params.id));
      return;
    }
    const type = gameType(game.type);
    const body = div('guest-game');
    const screen = div('screen');
    const hdr = partyHeader(session, { title: game.name, back: routes.party(params.id), end: [soundButton()], compact: true, booth });
    hdr.classList.add('game-hdr');
    screen.append(hdr, body);
    root.replaceChildren(screen);
    holdWakeLock(abort.signal);
    stopGame = type.play(body, gameCtx(session, game));
  }

  open();
  return () => {
    disposed = true;
    abort.abort();
    stopGame?.();
  };
}
