import { div, p } from '../core/dom.js';
import { mountNotFound } from '../components/parts.js';
import { loadSession } from '../data/session.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';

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

  start();
  return () => {
    disposed = true;
    for (const fn of cleanups) fn();
  };
}
