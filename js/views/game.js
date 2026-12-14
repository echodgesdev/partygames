import { div } from '../core/dom.js';
import { holdWakeLock } from '../core/wakelock.js';
import { mountNotFound } from '../ui/parts.js';
import { soundButton } from '../ui/sound-button.js';
import { toast } from '../ui/toast.js';
import { partyHeader } from '../components/party-bar.js';
import { findGame, gameCtx, isPlayable, loadSession, role } from '../data/session.js';
import { boothGame, gameType, isListed, plusOnePlays } from '../games/index.js';
import { waitingForDay } from '../components/parties-logic.js';
import { todayKey } from '../core/time.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';

const STR = {
  gameNotFound: 'That game is not in this party.',
  loadFailed: 'This game could not open. Go back to the start and try again.',
  storageFull: 'This phone is out of space, so your game progress is not being saved. Delete some Photo Booth photos or remove old parties in My Parties.',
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
    const shut = !session.isHost && waitingForDay(session.party, todayKey());
    if (shut || !isPlayable(game) || (session.role === role.plus && !plusOnePlays(game))) {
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
    const onFull = () => toast(STR.storageFull);
    stopGame = type.play(body, { ...gameCtx(session, game, { onFull }), lobbyHref: routes.party(params.id) }, { back: routes.party(params.id) });
  }

  open().catch((err) => {
    console.error('Game screen could not open', err);
    if (!disposed) mountNotFound(root, STR.loadFailed);
  });
  return () => {
    disposed = true;
    abort.abort();
    stopGame?.();
  };
}
