import { mount as mountHome } from './views/home.js';
import { mount as mountWizard } from './views/wizard.js';
import { mount as mountImport } from './views/import.js';
import { mount as mountJoin } from './views/join.js';
import { mount as mountParties } from './views/parties.js';
import { mount as mountPassports } from './views/passports.js';
import { mount as mountPrints } from './views/prints.js';
import { mount as mountParty, mountQuickPlay } from './views/party.js';
import { mount as mountGame } from './views/game.js';
import { mount as mountHost } from './views/host.js';
import { mount as mountHostGuests } from './views/host-guests.js';
import { mount as mountHostKeys } from './views/host-keys.js';
import { mount as mountHostQr } from './views/host-qr.js';
import { mount as mountTv } from './views/tv.js';
import { mountNotFound } from './ui/parts.js';
import { watchInstall } from './ui/install.js';
import { closeDialogs } from './ui/modal.js';
import { evt } from './core/events.js';
import { reducedMotion } from './core/feel.js';
import { views, parseRoute } from './routes.js';

const DEV_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const TRANSITION_WAIT_MS = 250;
const NAV = Object.freeze({ forward: 'forward', back: 'back' });
const MORPH = Object.freeze({ open: 'open', close: 'close' });
// Lobby card parts that morph into the game header (the header side is named in app.css under data-morph).
const MORPH_NAMES = Object.freeze([['.card-title', 'game-title']]);

const MOUNTS = {
  [views.home]: mountHome,
  [views.wizard]: mountWizard,
  [views.import]: mountImport,
  [views.join]: mountJoin,
  [views.parties]: mountParties,
  [views.passports]: mountPassports,
  [views.prints]: mountPrints,
  [views.quickPlay]: mountQuickPlay,
  [views.party]: mountParty,
  [views.game]: mountGame,
  [views.photos]: mountGame, // the built-in Photo Booth: game.js without a gameId
  [views.host]: mountHost,
  [views.hostGuests]: mountHostGuests,
  [views.hostKeys]: mountHostKeys,
  [views.hostQr]: mountHostQr,
  [views.tv]: mountTv,
};

const app = document.getElementById('app');
let cleanup = null;
let renders = 0;
let swapped = 0;
let shownHash = location.hash;
let reloadPending = false;

function swap() {
  closeDialogs(); // also catches a dialog the old screen opened while the transition waited
  cleanup?.();
  cleanup = null;
  app.replaceChildren();
  window.scrollTo(0, 0);
  const { view, params } = parseRoute(location.hash);
  const mount = MOUNTS[view];
  cleanup = mount ? mount(app, params) : mountNotFound(app);
}

function depth(hash) {
  return (hash || '#/').replace(/^#\/?/, '').split('/').filter(Boolean).length;
}

// open: lobby -> one of its games; close: that game -> its lobby; else null.
function morphKind(from, to) {
  const a = parseRoute(from);
  const b = parseRoute(to);
  if (a.params.id !== b.params.id) return null;
  if (a.view === views.party && b.view === views.game) return MORPH.open;
  if (a.view === views.game && b.view === views.party) return MORPH.close;
  return null;
}

// The lobby card that opens the game at gameHash, if it is on screen.
function cardFor(gameHash) {
  return [...app.querySelectorAll('a.card')].find((el) => el.getAttribute('href') === gameHash) ?? null;
}

function nameCard(card, on) {
  if (!card) return;
  for (const [selector, name] of MORPH_NAMES) {
    const part = card.querySelector(selector);
    if (part) part.style.viewTransitionName = on ? name : '';
  }
  if (on) card.style.animation = 'none'; // no pop-in for the morph target (never restored: that would replay it)
}

function render() {
  if (reloadPending) {
    location.reload();
    return;
  }
  closeDialogs();
  const turn = ++renders;
  const from = shownHash;
  const to = location.hash;
  shownHash = to;
  const once = () => {
    if (turn !== renders || swapped === turn) return;
    swapped = turn;
    swap();
  };
  if (!document.startViewTransition || document.visibilityState !== 'visible' || reducedMotion()) {
    once();
    return;
  }
  const root = document.documentElement;
  const morph = morphKind(from, to);
  const gameHash = morph === MORPH.open ? to : from;
  let card = null;
  const tidy = () => {
    nameCard(card, false);
    if (turn !== renders) return;
    delete root.dataset.nav;
    delete root.dataset.morph;
  };
  try {
    root.dataset.nav = depth(to) < depth(from) ? NAV.back : NAV.forward;
    if (morph) root.dataset.morph = morph;
    else delete root.dataset.morph;
    if (morph === MORPH.open) {
      card = cardFor(gameHash);
      nameCard(card, true);
    }
    // Views mount after a cached session load (microtasks): let them finish before the new state is captured.
    const update = () => {
      once();
      return new Promise((resolve) => setTimeout(resolve, 0)).then(() => {
        if (morph !== MORPH.close || turn !== renders) return;
        card = cardFor(gameHash);
        nameCard(card, true);
      });
    };
    const transition = document.startViewTransition(update);
    transition.ready.catch(() => {});
    transition.updateCallbackDone.catch(() => {});
    transition.finished.catch(() => {}).finally(tidy);
  } catch {
    tidy();
    once();
    return;
  }
  // A page that is not painting may never run the transition callback: the content must not wait for it.
  setTimeout(once, TRANSITION_WAIT_MS);
}

function registerWorker() {
  if (!('serviceWorker' in navigator) || DEV_HOSTS.has(location.hostname)) return;
  const updating = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener(evt.controllerchange, () => {
    if (updating) reloadPending = true; // reload at the next screen change, not mid-turn or mid-round
  });
  navigator.serviceWorker.register('./sw.js').catch((err) => console.error(err));
}

window.addEventListener(evt.hashchange, render);
registerWorker();
watchInstall();
render();
