// Full-screen splash with the party logo, shown when someone gets into a party.
import { dialog, div, p } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { celebrate } from '../data/juice.js';
import { logoName, partyLogo } from '../ui/party-logo.js';

const STR = { line: "Let's party!" };
const SHOW_MS = 2200;
const FADE_IN_MS = 220;
const FADE_OUT_MS = 360;

function fade(node, from, to, ms) {
  try {
    return node.animate([{ opacity: from }, { opacity: to }], { duration: ms, easing: 'ease', fill: 'forwards' }).finished;
  } catch {
    return Promise.resolve();
  }
}

// Shows the party logo over the whole screen with the theme's celebration, then fades away after
// about 2 s (or on a tap / Escape). line: the text under the logo (default "Let's party!"). Resolves once it has closed.
export function showSplash(party, { line = '' } = {}) {
  return new Promise((resolve) => {
    const before = document.activeElement;
    const box = dialog({ class: 'splash', 'aria-label': logoName(party), 'aria-modal': 'true', tabindex: '-1' });
    const logo = div('splash-logo');
    logo.append(partyLogo(party, { size: 'lg', date: true, animate: true }));
    box.append(logo, p('splash-line', line || STR.line));
    let closing = false;
    let timer = 0;

    const close = async () => {
      if (closing) return;
      closing = true;
      clearTimeout(timer);
      await fade(box, 1, 0, FADE_OUT_MS);
      box.close();
      box.remove();
      try {
        if (before?.isConnected) before.focus({ preventScroll: true });
      } catch {
        // Focus is best-effort.
      }
      resolve();
    };
    const onKey = (e) => {
      if (e.key !== keys.escape) return;
      e.preventDefault();
      close();
    };

    box.addEventListener(evt.click, close);
    box.addEventListener(evt.keydown, onKey);
    box.addEventListener(evt.cancel, (e) => {
      e.preventDefault();
      close();
    });
    document.body.append(box);
    // Not showModal: a modal dialog sits in the top layer, above the confetti.
    box.show();
    box.focus({ preventScroll: true });
    fade(box, 0, 1, FADE_IN_MS);
    celebrate();
    timer = setTimeout(close, SHOW_MS);
  });
}
