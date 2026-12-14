import { a, div, p } from '../core/dom.js';
import { DEMO_ID, openQuickPlay } from '../components/quickplay.js';
import { showSplash } from '../components/splash.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';

const STR = {
  quickPlayLine: 'Let the games begin!',
  openingQuickPlay: 'Setting up Quick Play…',
  quickPlayFailed: 'Quick Play would not open. Go back and try again.',
};

// #/play (Quick Play): puts the built-in sample party on this phone, enters it as its guest and lands in its lobby with the splash.
export function mountQuickPlay(root, params = {}) {
  let disposed = false;
  root.replaceChildren(div('status', STR.openingQuickPlay));

  function showFailed() {
    const box = div('status');
    box.append(p(null, STR.quickPlayFailed), a({ class: 'btn', href: routes.home }, strings.backHome));
    root.replaceChildren(box);
  }

  async function start() {
    const session = await openQuickPlay(params.seed);
    if (disposed) return;
    if (!session) {
      showFailed();
      return;
    }
    location.replace(routes.party(DEMO_ID));
    showSplash(session.party, { line: STR.quickPlayLine });
  }

  start().catch((err) => {
    console.error('Quick Play could not open', err);
    if (!disposed) showFailed();
  });
  return () => {
    disposed = true;
  };
}
