import { a, classes, div, h1, labeledButton, p } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { textField } from '../ui/controls.js';
import { infoTip } from '../ui/parts.js';
import { codeEntry } from '../ui/code-entry.js';
import { enterAsGuest, enterAsHost, enterAsPlusOne, enterOpen, savedName } from '../data/session.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';

const KEY_LENGTH = 3;
const PIN_MIN = 4;
const PIN_MAX = 6;

const STR = {
  welcome: 'Welcome to',
  guest: "I'm A Guest",
  host: "I'm The Host",
  plusOne: "I'm A Plus-One",
  plusOneTip: 'No key from the host? Join as a plus-one to play the open games. Locked games and personal ones (like secret missions) need a key.',
  play: "Let's Play",
  openNote: 'Anyone with the link can play. No keys needed.',
  firstName: 'Your first name (optional)',
  firstNameLabel: 'Your first name',
  goHome: 'Go Home',
  keyPrompt: 'Ask your host for your key',
  keyPlaceholder: 'Your key',
  keyWrong: 'That key is not right. Check with your host.',
  pinPrompt: 'Host PIN',
  pinWrong: 'That PIN is not right.',
  enter: 'Enter',
  back: 'Back',
};

// The welcome screen and the key / PIN / open-party entry steps of a party link.
// `enter()` runs once the visitor is in (the caller shows the lobby); `beforeShow()` lets the caller stop its lobby timers.
// Returns { show(step) } with step 'choice' (default), 'guest' or 'host'.
export function welcomeScreen({ root, session, isDisposed, enter, beforeShow }) {
  let step = 'choice';

  function show(next = 'choice') {
    step = next;
    render();
  }

  async function playOpen(field, btn) {
    btn.disabled = true;
    const ok = await enterOpen(session, field.value);
    if (isDisposed()) return;
    btn.disabled = false;
    if (!ok) return;
    enter();
  }

  function openChoice() {
    const name = textField(STR.firstName, 'guest-name', { 'aria-label': STR.firstNameLabel, maxlength: 30, autocomplete: 'given-name', autocapitalize: 'words', enterkeyhint: 'go' });
    name.value = savedName(session);
    const playBtn = labeledButton(iconId.play, STR.play, 'primary');
    playBtn.addEventListener(evt.click, () => playOpen(name, playBtn));
    name.addEventListener(evt.keydown, (e) => {
      if (e.key !== keys.enter) return;
      e.preventDefault();
      playOpen(name, playBtn);
    });
    return [p('muted', STR.openNote), name, playBtn];
  }

  function backButton() {
    const back = labeledButton(null, STR.back, 'guest-back');
    back.addEventListener(evt.click, () => show('choice'));
    return back;
  }

  function render() {
    beforeShow?.();
    const box = div(classes('page', 'stack', 'center', 'guest-welcome'));
    const wrap = div('stack');
    box.append(p('muted', STR.welcome), h1('guest-party-name', session.party.name));
    if (step === 'choice') {
      const hostBtn = labeledButton(iconId.key, STR.host, session.party.open ? '' : 'guest-host-link');
      hostBtn.addEventListener(evt.click, () => show('host'));
      const home = a({ class: 'guest-home', href: routes.home });
      home.append(icon(iconId.house), STR.goHome);
      if (session.party.open) wrap.append(...openChoice(), hostBtn, home);
      else {
        const guestBtn = labeledButton(iconId.users, STR.guest, 'primary');
        guestBtn.addEventListener(evt.click, () => show('guest'));
        const plusBtn = labeledButton(iconId.plus, STR.plusOne, 'guest-plus');
        plusBtn.addEventListener(evt.click, () => {
          enterAsPlusOne(session);
          enter();
        });
        const plusRow = div('tip-label guest-plus-row');
        plusRow.append(plusBtn, infoTip(STR.plusOneTip, `${strings.moreInfo}: ${STR.plusOne}`));
        wrap.append(guestBtn, hostBtn, plusRow, home);
      }
    } else if (step === 'guest') {
      const entry = codeEntry({
        placeholder: STR.keyPlaceholder,
        min: KEY_LENGTH,
        max: KEY_LENGTH,
        auto: true,
        check: (value) => enterAsGuest(session, value),
        wrong: STR.keyWrong,
        onOk: enter,
        isDisposed,
      });
      wrap.append(p('muted', STR.keyPrompt), entry.field, entry.error.el, backButton());
      queueMicrotask(entry.focus);
    } else {
      const entry = codeEntry({
        placeholder: STR.pinPrompt,
        min: PIN_MIN,
        max: PIN_MAX,
        check: (value) => enterAsHost(session, value),
        wrong: STR.pinWrong,
        onOk: enter,
        isDisposed,
      });
      const go = labeledButton(iconId.check, STR.enter, 'primary');
      go.addEventListener(evt.click, entry.submit);
      wrap.append(p('muted', STR.pinPrompt), entry.field, entry.error.el, go, backButton());
      queueMicrotask(entry.focus);
    }
    box.append(wrap);
    root.replaceChildren(box);
  }

  return { show };
}
