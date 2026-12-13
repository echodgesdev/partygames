import { div, p } from '../core/dom.js';
import { mountNotFound } from '../ui/parts.js';
import { partyHeader } from '../components/party-bar.js';
import { loadSession } from '../data/session.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';

const STR = {
  loadFailed: 'This screen could not open. Go back to the start and try again.',
};

// Loads the session, bounces non-hosts to the guest flow, then renders build(session, onCleanup) -> nodes.
export function mountHostScreen(root, id, build) {
  let disposed = false;
  const cleanups = [];
  root.replaceChildren(div('status', strings.loading));

  async function start() {
    const session = await loadSession(id);
    if (disposed) return;
    if (!session) {
      mountNotFound(root, strings.partyNotFound);
      return;
    }
    if (!session.isHost) {
      location.replace(routes.party(id));
      root.replaceChildren(p('status muted', strings.loading));
      return;
    }
    root.replaceChildren(...build(session, (fn) => cleanups.push(fn)));
  }

  start().catch((err) => {
    console.error('Host screen could not open', err);
    if (!disposed) mountNotFound(root, STR.loadFailed);
  });
  return () => {
    disposed = true;
    for (const fn of cleanups) fn();
  };
}

// The header of a host screen: back to the lobby, the party logo over the screen's title, party tools.
export function hostHeader(session, title, ...actions) {
  return partyHeader(session, { title, back: routes.party(session.id), actions });
}
