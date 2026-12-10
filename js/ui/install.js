import { button, div, h2, labeledButton, p, section, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { readPref, writePref } from '../data/prefs.js';
import { installKind, isIos } from './install-logic.js';

const STR = {
  glyph: '📲',
  title: 'Keep Your Passport',
  text: 'Add Party Games to your Home Screen to find this party and your stamps later.',
  add: 'Add To Home Screen',
  notNow: 'Not Now',
  tapShare: 'Tap Share, then Add to Home Screen',
};

const PREF = 'installTip';

let saved = null; // the browser's beforeinstallprompt event
let installed = false; // appinstalled fired this session

// Call once at startup.
export function watchInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    saved = e;
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    saved = null;
  });
}

function runningInstalled() {
  return Boolean(window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone);
}

// The card, or null when there is nothing to offer. onClose runs when the card should go away.
export function installTip({ onClose } = {}) {
  const kind = installKind({
    standalone: installed || runningInstalled(),
    dismissed: readPref(PREF, false) === true,
    hasPrompt: Boolean(saved),
    ios: isIos(navigator.userAgent, navigator.maxTouchPoints, navigator.platform),
  });
  if (!kind) return null;

  const done = () => {
    writePref(PREF, true);
    onClose?.();
  };
  const box = section({ class: 'install-tip', 'aria-label': STR.title });
  const head = h2('install-title', STR.title);
  const text = div('install-main');
  text.append(head, p('install-text', STR.text));
  const actions = div('install-actions');

  if (kind === 'prompt') {
    const add = button(STR.add, null, 'primary');
    add.addEventListener(evt.click, async () => {
      add.disabled = true;
      const event = saved;
      saved = null;
      try {
        await event.prompt();
        await event.userChoice;
      } catch {
        // prompt refused: treat like any other answer
      }
      done();
    });
    actions.append(add);
  } else {
    const line = p('install-ios');
    const share = span({ class: 'install-share', 'aria-hidden': 'true' });
    share.append(icon(iconId.arrowUpFromBracket));
    const [before, after] = STR.tapShare.split('Share');
    line.append(before, share, 'Share', after);
    text.append(line);
  }
  const later = button(STR.notNow, null, 'install-later');
  later.addEventListener(evt.click, done);
  actions.append(later);

  box.append(span({ class: 'install-glyph', 'aria-hidden': 'true' }, STR.glyph), text, actions);
  return box;
}
