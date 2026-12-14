import { div } from '../core/dom.js';
import { holdWakeLock } from '../core/wakelock.js';
import { mountNotFound } from '../ui/parts.js';
import { soundButton } from '../ui/sound-button.js';
import { toast } from '../ui/toast.js';
import { partyHeader } from '../components/party-bar.js';
import { isQuickPlay } from '../components/quickplay.js';
import { openFreeSpace } from '../components/free-space.js';
import { findGame, gameCtx, isPlayable, loadSession, role } from '../data/session.js';
import { boothGame, gameType, isListed, plusOnePlays } from '../games/index.js';
import { waitingForDay } from '../components/parties-logic.js';
import { todayKey } from '../core/time.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';

const FULL_MS = 10000; // the storage-full toast stays long enough to tap Free Up Space

const STR = {
  gameNotFound: 'That game is not in this party.',
  loadFailed: 'This game could not open. Go back to the start and try again.',
  storageFull: 'This phone is out of space, so your progress is not being saved.',
  freeSpace: 'Free Up Space',
  savedAgain: 'Saved. Your progress is safe again.',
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
    // A save that did not fit is kept, and saved again once Free Up Space has cleared some photos.
    let pending;
    const retry = () => {
      if (pending === undefined || disposed) return false;
      if (base.save(pending) === false) return false;
      pending = undefined;
      toast(STR.savedAgain);
      return true;
    };
    const onFull = () => toast(STR.storageFull, { label: STR.freeSpace, run: () => openFreeSpace({ currentId: params.id, onFreed: retry }) }, { ms: FULL_MS });
    const base = gameCtx(session, game, { onFull });
    const save = (state) => {
      const ok = base.save(state);
      pending = ok === false ? state : undefined;
      return ok;
    };
    // The Party Album lists joined parties only, so Quick Play has no album link.
    const albumHref = isQuickPlay(session) ? null : routes.printsOf(params.id);
    stopGame = type.play(body, { ...base, save, lobbyHref: routes.party(params.id), albumHref }, { back: routes.party(params.id) });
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
