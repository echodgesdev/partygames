import { div } from '../core/dom.js';
import { holdWakeLock } from '../core/wakelock.js';
import { mountNotFound, screenHeader } from '../components/parts.js';
import { findGame, gameCtx, isPlayable, loadSession, role } from '../data/session.js';
import { gameType, plusOnePlays } from '../games/index.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';

const STR = {
  gameNotFound: 'That game is not in this party.',
};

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
    const game = findGame(session, params.gameId);
    if (!game) {
      mountNotFound(root, STR.gameNotFound);
      return;
    }
    if (!isPlayable(game) || (session.role === role.plus && !plusOnePlays(game))) {
      location.replace(routes.party(params.id));
      return;
    }
    const body = div('guest-game');
    const screen = div('screen');
    screen.append(screenHeader(game.name, routes.party(params.id)), body);
    root.replaceChildren(screen);
    holdWakeLock(abort.signal);
    stopGame = gameType(game.type).play(body, gameCtx(session, game));
  }

  open();
  return () => {
    disposed = true;
    abort.abort();
    stopGame?.();
  };
}
