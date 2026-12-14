// Wizard pieces: step indicator, edit warning, size meter, and the setup, theme, guests and finish steps.
import { a, classes, cls, div, iconButton, input, labeledButton, li, p, plainButton, setPressed, span, ul } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { FIRST_YEAR, LAST_YEAR, encodeParty, partyUrl } from '../data/codec.js';
import { CUSTOM_THEME, THEMES, applyTheme } from '../data/theme.js';
import { GAME_TYPES } from '../games/index.js';
import { MAX_CAPTION, MAX_PHOTOS } from '../games/photobooth-logic.js';
import { routes } from '../routes.js';
import { textField } from '../ui/controls.js';
import { confirmDialog } from '../ui/modal.js';
import { choiceToggle } from '../ui/rows.js';
import { codeField, infoTip, meter, tipLabel } from '../ui/parts.js';
import { usage } from '../ui/qr.js';
import { themePicker } from './theme-picker.js';
import { celebrate, feel } from '../data/juice.js';
import { BLANK, TEMPLATES, applyTemplate } from './party-templates.js';
import { toast } from '../ui/toast.js';
import {
  MAX_GUEST_NAME,
  MAX_PARTY_NAME,
  NEEDS_GUESTS,
  PIN_MAX,
  STEPS,
  addGuests,
  isLocked,
  makeGuestList,
  makeOpen,
  openSwitchLoss,
  openSwitchMessage,
  measurableParty,
  regenerateKey,
  removeGuest,
  splitNames,
  validateStep,
} from './wizard-logic.js';
import { plural } from '../core/math.js';

const STR = {
  steps: { setup: 'Party Setup', theme: 'Theme', guests: 'Guests', games: 'Games', finish: 'Finish' },
  stepsLabel: 'Steps',
  stepTitle: (n, total, label) => `Step ${n} of ${total}: ${label}`,
  sizeName: 'QR code space used',
  editWarning: 'Changes make a new QR code. Every guest must scan again.',
  editWarningMore: 'Guests keep their keys, and their progress in games you did not change.',
  sizeCaption: (pct) => `${pct}% of the QR code used`,
  sizeWaiting: 'Measuring the QR code…',
  sizeDense: 'The QR code will be dense. Print it full-page and test a scan before the party.',
  sizeTooBig: 'This party is too big for one QR code. What costs space: long missions, many or long trivia questions, long picture addresses, and long lists. Shorten or remove some, then try again.',
  partyName: 'Party name',
  partyNameLabel: 'Party Name',
  partyNameHint: 'Keep it short: it is printed on the QR poster.',
  date: 'Date',
  partyDate: 'Party date',
  dateHint: 'Shows the party under Coming Up until the day has passed.',
  wait: 'Lock Games Until The Party Day',
  waitHint: 'Send the link early. Guests can join now and see a countdown, and the games open on party day. You can always play them yourself.',
  madeOne: 'Already made one?',
  editParty: 'Edit A Party',
  theme: 'Theme',
  themeHint: 'The whole app takes these colors for your guests.',
  guestName: 'Guest name',
  add: 'Add',
  addTitle: 'Add guest',
  addGuests: 'Add Guests',
  guestsHint: (games) => `Each guest gets a 3-character key to unlock their own screen. Paste several names (one per line) to add them all. Guests are optional unless you add ${games}.`,
  guestsNeeded: (games) => `${games} needs guests.`,
  noGuests: 'No guests yet.',
  guestCount: (n) => `${n} ${plural(n, 'guest')}`,
  keyLabel: 'Key',
  newKey: (name) => `Make a new key for ${name}`,
  newKeyTitle: (name) => `New Key For ${name}?`,
  newKeyMessage: (key) => `The old key ${key} stops working. Give the guest the new one.`,
  newKeyGo: 'Make New Key',
  newKeyDone: (name, key) => `${name}'s new key is ${key}`,
  removeGuest: (name) => `Remove ${name}`,
  removeTitle: (name) => `Remove ${name}?`,
  removeMessage: 'Their key stops working and any secret missions written for them are deleted.',
  removeGo: 'Remove',
  mode: 'Who Can Play',
  modeHint: 'Guest List: each guest gets a key, so you can add secret games (missions, Secret Santa, roles). Open Party: anyone with the link plays, no keys to hand out.',
  modeList: 'Guest List',
  modeOpen: 'Open Party',
  openLine: 'Anyone with the link can play; no keys.',
  openMore: (games) => `Games that need a guest list (${games}) cannot be added.`,
  openTitle: 'Switch To An Open Party?',
  openGo: 'Switch',
  sumOpen: 'Open Party',
  pin: 'Host PIN',
  pinPlaceholder: '4-6 characters',
  pinHint: 'You type this PIN to open the host screens: answer keys, missions and access codes. Do not share it.',
  caption: 'Party Tagline',
  captionField: 'Party tagline',
  captionPlaceholder: 'e.g. Merry Christmas!',
  startFrom: 'Start From',
  startFromHint: 'Fills in the theme, the Photo Booth tagline and some ready-made games. You can change everything afterward.',
  startFromLabel: 'Start from',
  blank: 'Blank',
  replaceTitle: 'Replace Your Games?',
  replaceMessage: (n) => `This swaps your ${n === 1 ? 'game' : `${n} games`}, the theme and the tagline for the template's.`,
  replaceGo: 'Replace',
  captionHint: `Printed under the party name on the Photo Booth print (the camera button at the top). Guests take ${MAX_PHOTOS} photos and save them with the party name, this tagline and the date. Optional.`,
  summary: 'Summary',
  sumName: 'Party',
  sumTheme: 'Theme',
  sumGuests: 'Guests',
  sumGames: 'Games',
  sumLocked: 'Locked',
  none: 'none',
  lockedList: (list) => list.join(', '),
};

const MEASURE_DELAY_MS = 350;
export const SIZE_WARN = 0.6;
export const SIZE_MAX = 0.97;
const PIN_PLACEHOLDER = 'XXXX';

const needLabels = GAME_TYPES.filter((g) => NEEDS_GUESTS.includes(g.type)).map((g) => g.label).join(', ');
const personalLabels = GAME_TYPES.filter((g) => g.personal).map((g) => g.label).join(', ');
const MODE_LIST = 'list';
const MODE_OPEN = 'open';

// The template picked in this wizard session (not stored with the party): { partyId, id }.
let pickedTemplate = null;

// "Start From": a sideways row of square tiles (Blank, then each template). onPick(id) runs after a tap.
function templateRow(draft, onPick) {
  const choices = [[BLANK, '✏️', STR.blank], ...TEMPLATES.map((t) => [t.id, t.glyph, t.name])];
  const row = div({ class: 'template-row', role: 'group', 'aria-label': STR.startFromLabel });
  const tiles = choices.map(([id, glyph, title]) => {
    const tile = plainButton(span({ class: 'style-pill-glyph', 'aria-hidden': 'true' }, glyph), 'btn chip style-pill template-pill');
    tile.append(span('style-pill-name', title));
    tile.setAttribute('aria-label', title);
    tile.addEventListener(evt.click, () => onPick(id));
    return [id, tile];
  });
  row.append(...tiles.map(([, tile]) => tile));
  const render = () => {
    const picked = pickedTemplate?.partyId === draft.party.id ? pickedTemplate.id : draft.party.games.length ? null : BLANK;
    for (const [id, tile] of tiles) {
      tile.classList.toggle(cls.active, id === picked);
      tile.setAttribute('aria-pressed', String(id === picked));
    }
  };
  render();
  return { row, render };
}

export function stepIndicator(current, reachable, go) {
  const list = div({ class: 'wizard-steps', role: 'group', 'aria-label': STR.stepsLabel });
  STEPS.forEach((step, i) => {
    const label = STR.steps[step];
    const item = plainButton(span('wizard-step-no', String(i + 1)), classes('wizard-step', step === current && cls.active));
    item.append(span('wizard-step-label', label));
    item.setAttribute('aria-label', STR.stepTitle(i + 1, STEPS.length, label));
    if (step === current) item.setAttribute('aria-current', 'step');
    item.disabled = !reachable(step);
    item.addEventListener(evt.click, () => go(step));
    list.append(item);
  });
  return list;
}

// A label (with an optional info tip) over a control, for full-width page fields (pageField is sized for modal rows).
export function pageField(text, control, tip = '') {
  const box = div('stack tight wizard-field');
  box.append(tip ? tipLabel(text, tip) : div('section-label', text), control);
  return box;
}

export function editWarning() {
  const box = div({ class: 'wizard-warning text-warn', role: 'note' });
  box.append(icon(iconId.triangleExclamation), span(null, STR.editWarning), infoTip(STR.editWarningMore));
  return box;
}

export function problemList(problems) {
  const list = ul('wizard-problems text-danger');
  list.append(...problems.map((text) => li(null, text)));
  list.hidden = !problems.length;
  return list;
}

// Fraction of one QR code the party would use (throws while the draft cannot be encoded at all).
export async function measureDraft(draft) {
  const code = await encodeParty(measurableParty(draft.party), draft.pin || PIN_PLACEHOLDER);
  return usage(partyUrl(code));
}

export function sizeMeter(getDraft) {
  const bar = meter('', STR.sizeName);
  const note = p({ class: 'wizard-size-note', 'aria-live': 'polite' });
  const el = div('wizard-size stack tight');
  el.append(bar.el, note);
  let timer = 0;
  let seq = 0;
  let disposed = false;
  let fraction = null;
  bar.set(0, STR.sizeWaiting);

  function show(f) {
    bar.set(f, STR.sizeCaption(Math.round(f * 100)));
    const tooBig = f > SIZE_MAX;
    if (tooBig) bar.el.classList.add(cls.over);
    const message = tooBig ? STR.sizeTooBig : f > SIZE_WARN ? STR.sizeDense : '';
    if (note.textContent !== message) note.textContent = message;
    note.className = classes('wizard-size-note', tooBig ? 'text-danger' : 'text-warn');
    note.hidden = !note.textContent;
  }

  async function run() {
    const mine = ++seq;
    try {
      const f = await measureDraft(getDraft());
      if (disposed || mine !== seq) return;
      fraction = f;
      show(f);
    } catch {
      // the draft cannot be encoded yet; keep the last reading
    }
  }

  function update(now = false) {
    clearTimeout(timer);
    timer = setTimeout(run, now ? 0 : MEASURE_DELAY_MS);
  }

  function dispose() {
    disposed = true;
    clearTimeout(timer);
  }

  note.hidden = true;
  update(true);
  return { el, update, dispose, get fraction() { return fraction; } };
}

// The setup step: party name, date and tagline.
export function setupStep(draft, change) {
  const box = div('stack wizard-step-body');
  const name = textField(STR.partyName, 'wizard-name', { maxlength: MAX_PARTY_NAME, enterkeyhint: 'done', autocomplete: 'off' });
  name.value = draft.party.name;
  name.addEventListener(evt.input, () => {
    draft.party.name = name.value;
    change();
  });
  const date = input({ class: 'field wizard-date', type: 'date', 'aria-label': STR.partyDate, min: `${FIRST_YEAR}-01-01`, max: `${LAST_YEAR}-12-31` });
  date.value = draft.party.date || '';
  // Waiting for the day needs a day: the toggle shows once there is a date.
  const wait = labeledButton(iconId.lock, STR.wait, 'wizard-wait');
  const waitRow = div('wizard-wait-row');
  waitRow.append(wait, infoTip(STR.waitHint));
  const showWait = () => {
    waitRow.hidden = !date.value;
    setPressed(wait, Boolean(draft.party.wait));
  };
  wait.addEventListener(evt.click, () => {
    if (draft.party.wait) delete draft.party.wait;
    else draft.party.wait = true;
    feel('tap');
    showWait();
    change();
  });
  const onDate = () => {
    if (draft.party.date === date.value) return;
    draft.party.date = date.value;
    if (!date.value) delete draft.party.wait;
    showWait();
    change();
  };
  showWait();
  date.addEventListener(evt.input, onDate);
  date.addEventListener(evt.change, onDate);
  const caption = textField(STR.captionPlaceholder, 'wizard-caption', { maxlength: MAX_CAPTION, autocomplete: 'off', enterkeyhint: 'done', 'aria-label': STR.captionField });
  caption.value = draft.party.caption ?? '';
  caption.addEventListener(evt.input, () => {
    draft.party.caption = caption.value;
    change();
  });
  let templates = null;
  if (!draft.editing) {
    async function pick(id) {
      const party = draft.party;
      if (party.games.length) {
        const ok = await confirmDialog({ title: STR.replaceTitle, message: STR.replaceMessage(party.games.length), confirmLabel: STR.replaceGo, danger: true });
        if (!ok) return;
      }
      feel('tap');
      const next = applyTemplate(party, id);
      for (const key of Object.keys(party)) delete party[key];
      Object.assign(party, next);
      pickedTemplate = { partyId: party.id, id };
      applyTheme(party.theme, party.style);
      caption.value = party.caption ?? '';
      templates.render();
      change();
    }
    templates = templateRow(draft, pick);
    const edit = a({ class: 'btn wizard-switch-link', href: routes.editParty });
    edit.append(icon(iconId.penToSquare), STR.editParty);
    const row = div('wizard-switch');
    row.append(span('muted', STR.madeOne), edit);
    box.append(row);
  }
  if (templates) box.append(pageField(STR.startFrom, templates.row, STR.startFromHint));
  box.append(
    pageField(STR.partyNameLabel, name, STR.partyNameHint),
    pageField(STR.date, date, STR.dateHint),
    waitRow,
    pageField(STR.caption, caption, STR.captionHint),
  );
  return box;
}

// The theme step: a named palette, or Custom with its style builder.
export function themeStep(draft, change) {
  const box = div('stack wizard-step-body');
  const picker = themePicker(draft.party.theme, (index) => {
    draft.party.theme = index;
    applyTheme(index, draft.party.style);
    celebrate();
    change();
  }, () => draft.party.name, {
    getStyle: () => draft.party.style ?? null,
    onStyle: (style) => {
      draft.party.style = style;
      if (draft.party.theme === CUSTOM_THEME) applyTheme(CUSTOM_THEME, style);
      change();
    },
  });
  box.append(pageField(STR.theme, picker, STR.themeHint));
  return box;
}

// The guests step: Guest list (names and keys) or Open party (no keys). retired collects ids of games an Open switch removes.
export function guestsStep(draft, change, { retired = [] } = {}) {
  const party = draft.party;
  const box = div('stack wizard-step-body');
  const modeBox = div('stack tight wizard-mode');
  const openBox = div({ class: 'wizard-open-note', role: 'note' });
  const openText = div('stack tight');
  openText.append(p(null, STR.openLine), p('muted', STR.openMore(personalLabels)));
  openBox.append(icon(iconId.lockOpen), openText);
  const listBox = div('stack wizard-guest-list-box');
  const field = textField(STR.guestName, 'wizard-guest-field', { maxlength: MAX_GUEST_NAME, enterkeyhint: 'enter', autocomplete: 'off', autocapitalize: 'words' });
  const addBtn = iconButton(iconId.plus, STR.addTitle, 'primary wizard-guest-add');
  const entry = div('wizard-guest-entry');
  entry.append(field, addBtn);
  const feedback = p({ class: 'wizard-guest-feedback text-danger', 'aria-live': 'polite' });
  feedback.hidden = true;
  const count = div('section-label');
  const list = div('list wizard-guests');
  const needed = p('text-danger');

  function add(names) {
    const { added, problems } = addGuests(party, names);
    feedback.textContent = problems.join(' ');
    feedback.hidden = !problems.length;
    if (added.length) change();
    renderList();
    return added.length > 0 || names.length === 0;
  }

  const onAdd = () => {
    const names = splitNames(field.value);
    if (!names.length) return;
    add(names);
    field.value = '';
    field.focus();
  };
  const onKey = (e) => {
    if (e.key !== keys.enter) return;
    e.preventDefault();
    onAdd();
  };
  const onPaste = (e) => {
    const names = splitNames(e.clipboardData?.getData('text') ?? '');
    if (names.length < 2) return;
    e.preventDefault();
    add(names);
    field.value = '';
  };

  async function regenerate(guest) {
    const ok = await confirmDialog({ title: STR.newKeyTitle(guest.name), message: STR.newKeyMessage(guest.key), confirmLabel: STR.newKeyGo });
    if (!ok || !party.guests.includes(guest)) return;
    const key = regenerateKey(party, guest.key);
    change();
    renderList();
    toast(STR.newKeyDone(guest.name, key));
  }

  async function remove(guest) {
    const hasSecrets = Object.values(guest.secrets ?? {}).some((t) => String(t).trim());
    if (draft.editing || hasSecrets) {
      const ok = await confirmDialog({ title: STR.removeTitle(guest.name), message: STR.removeMessage, confirmLabel: STR.removeGo, danger: true });
      if (!ok) return;
    }
    removeGuest(party, guest.key);
    change();
    renderList();
  }

  function guestRow(guest) {
    const row = div('row wizard-guest');
    const main = div('row-main');
    main.append(div('row-title', guest.name));
    const keyBadge = span({ class: 'badge wizard-key', title: STR.keyLabel, 'aria-label': `${STR.keyLabel} ${guest.key.split('').join(' ')}` }, guest.key);
    const renew = iconButton(iconId.rotateLeft, STR.newKey(guest.name));
    renew.addEventListener(evt.click, () => regenerate(guest));
    const del = iconButton(iconId.trashCan, STR.removeGuest(guest.name));
    del.addEventListener(evt.click, () => remove(guest));
    row.append(main, keyBadge, renew, del);
    return row;
  }

  function renderList() {
    count.textContent = STR.guestCount(party.guests.length);
    list.replaceChildren(...party.guests.map(guestRow));
    if (!party.guests.length) list.append(p('muted', STR.noGuests));
    const needy = party.games.some((g) => NEEDS_GUESTS.includes(g.type));
    needed.textContent = STR.guestsNeeded(needLabels);
    needed.hidden = !(needy && !party.guests.length);
  }

  const onMode = async (id) => {
    const open = id === MODE_OPEN;
    if (open === Boolean(party.open)) return;
    if (open) {
      const message = openSwitchMessage(openSwitchLoss(party));
      if (message) {
        const ok = await confirmDialog({ title: STR.openTitle, message, confirmLabel: STR.openGo, danger: true });
        if (!ok) {
          renderMode();
          return;
        }
      }
      makeOpen(party, retired);
    } else makeGuestList(party);
    change();
    renderMode();
  };

  function renderMode() {
    const options = [
      { id: MODE_LIST, label: STR.modeList, icon: iconId.users },
      { id: MODE_OPEN, label: STR.modeOpen, icon: iconId.lockOpen },
    ];
    const toggle = choiceToggle(options, party.open ? MODE_OPEN : MODE_LIST, onMode, STR.mode);
    toggle.classList.add('wizard-mode-toggle');
    modeBox.replaceChildren(tipLabel(STR.mode, STR.modeHint), toggle);
    openBox.hidden = !party.open;
    listBox.hidden = Boolean(party.open);
    feedback.hidden = true;
    renderList();
  }

  field.addEventListener(evt.keydown, onKey);
  field.addEventListener(evt.paste, onPaste);
  addBtn.addEventListener(evt.click, onAdd);
  listBox.append(tipLabel(STR.addGuests, STR.guestsHint(needLabels)), entry, feedback, needed, count, list);
  box.append(modeBox, openBox, listBox);
  renderMode();
  return box;
}

export function finishStep(draft, change) {
  const party = draft.party;
  const box = div('stack wizard-step-body');
  const pin = codeField(STR.pinPlaceholder, PIN_MAX);
  pin.value = draft.pin;
  pin.setAttribute('aria-label', STR.pin);
  pin.addEventListener(evt.input, () => {
    draft.pin = pin.value;
    pin.classList.toggle(cls.over, validateStep(draft, 'finish').length > 0 && pin.value.length >= PIN_MAX);
    change();
  });

  const locked = party.games.filter(isLocked).map((g) => `${g.name} (${String(g.lock).toUpperCase()})`);
  const rows = [
    [STR.sumName, party.name.trim()],
    [STR.sumTheme, THEMES[party.theme]?.name ?? ''],
    [STR.sumGuests, party.open ? STR.sumOpen : String(party.guests.length)],
    [STR.sumGames, String(party.games.length)],
    [STR.sumLocked, locked.length ? STR.lockedList(locked) : STR.none],
  ];
  const summary = div('list wizard-summary');
  for (const [label, value] of rows) {
    const row = div('row');
    const main = div('row-main');
    main.append(div('row-sub', label), div('row-title', value));
    row.append(main);
    summary.append(row);
  }
  box.append(pageField(STR.pin, pin, STR.pinHint), div('section-label', STR.summary), summary);
  return { el: box, focus: () => (draft.pin ? null : pin.focus()) };
}
