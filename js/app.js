import { mount as mountHome } from './views/home.js';
import { mount as mountWizard } from './views/wizard.js';
import { mount as mountImport } from './views/import.js';
import { mount as mountJoin } from './views/join.js';
import { mount as mountParties } from './views/parties.js';
import { mount as mountParty } from './views/party.js';
import { mount as mountGame } from './views/game.js';
import { mount as mountHost } from './views/host.js';
import { mount as mountHostGuests } from './views/host-guests.js';
import { mount as mountHostKeys } from './views/host-keys.js';
import { mount as mountHostQr } from './views/host-qr.js';
import { mountNotFound } from './components/parts.js';
import { evt } from './core/events.js';
import { views, parseRoute } from './routes.js';

const DEV_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const TRANSITION_WAIT_MS = 250;

const MOUNTS = {
  [views.home]: mountHome,
  [views.wizard]: mountWizard,
  [views.import]: mountImport,
  [views.join]: mountJoin,
  [views.parties]: mountParties,
  [views.party]: mountParty,
  [views.game]: mountGame,
  [views.host]: mountHost,
  [views.hostGuests]: mountHostGuests,
  [views.hostKeys]: mountHostKeys,
  [views.hostQr]: mountHostQr,
};

const app = document.getElementById('app');
let cleanup = null;
let renders = 0;
let swapped = 0;

function swap() {
  cleanup?.();
  cleanup = null;
  app.replaceChildren();
  window.scrollTo(0, 0);
  const { view, params } = parseRoute(location.hash);
  const mount = MOUNTS[view];
  cleanup = mount ? mount(app, params) : mountNotFound(app);
}

function render() {
  const turn = ++renders;
  const once = () => {
    if (turn !== renders || swapped === turn) return;
    swapped = turn;
    swap();
  };
  if (!document.startViewTransition || document.visibilityState !== 'visible') {
    once();
    return;
  }
  // A page that is not painting may never run the transition callback: the content must not wait for it.
  const transition = document.startViewTransition(once);
  transition.ready.catch(() => {});
  transition.updateCallbackDone.catch(() => {});
  setTimeout(once, TRANSITION_WAIT_MS);
}

function registerWorker() {
  if (!('serviceWorker' in navigator) || DEV_HOSTS.has(location.hostname)) return;
  const updating = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener(evt.controllerchange, () => {
    if (updating) location.reload();
  });
  navigator.serviceWorker.register('./sw.js').catch((err) => console.error(err));
}

window.addEventListener(evt.hashchange, render);
registerWorker();
render();
