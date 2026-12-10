// Wizard games step: the game list, the "Add a game" type picker and the full-height game form.
import { classes, cls, div, iconButton, input, label, labeledButton, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { CATEGORIES, categoryOf, gameType } from '../games/index.js';
import { textField } from './controls.js';
import { confirmDialog, openModal } from './modal.js';
import { card, codeField, emptyState, infoTip, tipLabel } from './parts.js';
import { labeledField, problemList, sizeMeter } from './wizard.js';
import { strings } from '../strings.js';
import {
  KEY_LENGTH,
  LOCK_MAX,
  LOCK_MIN,
  MAX_GAME_NAME,
  gameProblems,
  getSecret,
  isCode,
  isLocked,
  moveGame,
  needsGuestList,
  nextGameId,
  randomCode,
  removeGame,
  restoreSecrets,
  setSecret,
  snapshotSecrets,
  uniqueGameName,
} from './wizard-logic.js';

const STR = {
  addGame: 'Add A Game',
  pickTitle: 'Pick A Game',
  describe: {
    wordle: 'Guess the secret word in six tries.',
    hunt: 'A list of things to find around the party.',
    trivia: 'Multiple-choice quiz with points.',
    agent: 'A secret mission for each guest.',
    elephant: 'Gift swap: you keep the secret order.',
    checklist: 'The plan for the night, to tick off.',
    slider: 'Slide the tiles back into a picture.',
    charades: 'Act it out on a timer while your team guesses.',
    scatter: 'Roll a letter, fill the categories before time runs out.',
    bingo: 'Find guests who match each square.',
    draw: 'Randomly draw winners for each prize.',
    crossword: 'Your own words and clues, crossed automatically.',
    wordsearch: 'Find the hidden words in a grid of letters.',
    headbands: 'Phone on your forehead; friends give clues.',
    mixer: 'Questions to ask other guests while you mingle.',
    photobooth: 'Guests keep three photos and save a keepsake strip.',
    santa: 'Draw names; each guest sees only who they buy for.',
    spy: 'Everyone knows the place except the spy. Find them!',
    werewolf: 'Secret roles, a night and a day. You narrate.',
    wheel: 'Spin for names, dares or prizes.',
    wyr: 'Two choices, one card, lots of arguing.',
  },
  breakdown: 'Party Mix',
  breakdownTip: 'How your games split across categories. Only you see this; guests just see the games.',
  noGames: 'No games yet. Add the first one.',
  count: (n) => `${n} game${n === 1 ? '' : 's'}`,
  needsWork: 'Needs Work',
  edit: (name) => `Edit ${name}`,
  up: (name) => `Move ${name} up`,
  down: (name) => `Move ${name} down`,
  remove: (name) => `Remove ${name}`,
  lockedCode: (code) => `locked, key ${code}`,
  removeTitle: (name) => `Remove ${name}?`,
  removeMessage: 'The game and everything written for it are deleted, including any secret missions.',
  removeGo: 'Remove',
  newTitle: (label) => `New ${label}`,
  editTitle: (name) => `Edit ${name}`,
  gameName: 'Game Name',
  gameNameHint: 'Guests see this name on the game card.',
  lock: 'Lock Behind An Access Key',
  lockHint: 'Guests need this key to open the game. Say it out loud when it is time to play.',
  lockForced: (label) => `${label} is always locked. You say the key out loud so everyone starts together.`,
  lockCode: 'Access Key',
  lockPlaceholder: '3-6 characters',
  newCode: 'Suggest Another Key',
  setup: 'Game Setup',
  save: 'Save',
  cancel: 'Cancel',
  discardTitle: 'Discard Changes?',
  discardMessage: 'Your changes to this game will be lost.',
  discardGo: 'Discard',
  needsList: 'Needs A Guest List',
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

// Opens the game form for an existing game (gameId) or a new one of `type`. Returns { close(keep) }.
export function openGameForm({ draft, gameId = null, type = null, save, retired, onDone }) {
  const party = draft.party;
  let game = party.games.find((g) => g.id === gameId);
  const isNew = !game;
  const mod = gameType(isNew ? type : game.type);
  if (isNew) {
    game = {
      id: nextGameId(party, retired),
      type: mod.type,
      name: uniqueGameName(party, mod.label),
      lock: mod.requiresLock ? randomCode(KEY_LENGTH) : null,
      def: mod.blank(),
    };
    party.games.push(game);
    save();
  }
  const before = clone(game);
  const secretsBefore = snapshotSecrets(party, game.id);
  let lockCode = isLocked(game) ? game.lock : randomCode(KEY_LENGTH);
  let dirty = false;
  let saved = false;
  let keep = false;

  const meterBox = sizeMeter(() => draft);

  const name = textField(STR.gameName, null, { maxlength: MAX_GAME_NAME, autocomplete: 'off' });
  name.value = game.name;
  name.addEventListener(evt.input, () => {
    game.name = name.value;
    changed();
  });

  const lockBox = input({ type: 'checkbox', class: 'wizard-lock-box' });
  lockBox.checked = isLocked(game) || Boolean(mod.requiresLock);
  lockBox.disabled = Boolean(mod.requiresLock);
  const lockLabel = label('wizard-lock-label');
  lockLabel.append(lockBox, span(null, STR.lock));
  const code = codeField(STR.lockPlaceholder, LOCK_MAX);
  code.value = lockCode;
  code.setAttribute('aria-label', STR.lockCode);
  const reroll = iconButton(iconId.dice, STR.newCode);
  const codeRow = div('wizard-lock-code');
  codeRow.append(code, reroll);
  const lockRow = div('tip-label wizard-lock-row');
  lockRow.append(lockLabel, infoTip(mod.requiresLock ? STR.lockForced(mod.label) : STR.lockHint, `${strings.moreInfo}: ${STR.lock}`));

  function syncLock() {
    game.lock = lockBox.checked ? lockCode : null;
    codeRow.hidden = !lockBox.checked;
  }
  lockBox.addEventListener(evt.change, () => {
    syncLock();
    changed();
  });
  code.addEventListener(evt.input, () => {
    lockCode = code.value;
    syncLock();
    changed();
  });
  reroll.addEventListener(evt.click, () => {
    lockCode = randomCode(KEY_LENGTH);
    code.value = lockCode;
    syncLock();
    changed();
  });

  const ctx = {
    gameId: game.id,
    guests: party.guests.map((g) => ({ name: g.name, key: g.key })),
    getSecret: (key) => getSecret(party, game.id, key),
    setSecret: (key, text) => {
      setSecret(party, game.id, key, text);
      changed();
    },
  };
  const editorHost = div('wizard-game-editor');
  editorHost.append(mod.editor(clone(game.def ?? mod.blank()), (def) => {
    game.def = def;
    changed();
  }, ctx));

  const problems = div('wizard-form-problems');
  const cancelBtn = labeledButton(null, STR.cancel);
  const saveBtn = labeledButton(iconId.check, STR.save, 'primary');
  const foot = div('wizard-form-foot');
  foot.append(cancelBtn, saveBtn);

  const body = div('stack wizard-form');
  body.append(
    labeledField(STR.gameName, name, STR.gameNameHint),
    lockRow,
    codeRow,
    mod.help ? tipLabel(STR.setup, mod.help) : div('section-label', STR.setup),
    editorHost,
    problems,
    meterBox.el,
  );

  function refresh() {
    const list = gameProblems(party, game);
    problems.replaceChildren(problemList(list));
    saveBtn.disabled = list.length > 0;
    code.classList.toggle(cls.over, lockBox.checked && !isCode(code.value, LOCK_MIN, LOCK_MAX));
  }

  function changed() {
    dirty = true;
    save();
    refresh();
    meterBox.update();
  }

  const modal = openModal(isNew ? STR.newTitle(mod.label) : STR.editTitle(game.name), body, foot);
  modal.classList.add('wizard-form-modal');

  const askDiscard = async () => {
    if (!dirty) {
      modal.close();
      return;
    }
    const ok = await confirmDialog({ title: STR.discardTitle, message: STR.discardMessage, confirmLabel: STR.discardGo, danger: true });
    if (ok) modal.close();
  };
  // A stray tap on the backdrop must not throw away a long form.
  modal.addEventListener(evt.click, (e) => {
    if (e.target === modal) e.stopImmediatePropagation();
  }, true);
  modal.addEventListener(evt.cancel, (e) => {
    e.preventDefault();
    askDiscard();
  });
  let done = false;
  function finalize() {
    if (done) return;
    done = true;
    meterBox.dispose();
    if (!saved && !keep) {
      if (isNew) removeGame(party, game.id);
      else {
        const at = party.games.findIndex((g) => g.id === game.id);
        if (at >= 0) party.games[at] = before;
        restoreSecrets(party, game.id, secretsBefore);
      }
      save();
    }
    onDone?.(saved);
  }

  cancelBtn.addEventListener(evt.click, () => {
    finalize();
    modal.close();
  });
  saveBtn.addEventListener(evt.click, () => {
    if (gameProblems(party, game).length) return;
    saved = true;
    finalize();
    modal.close();
  });
  modal.addEventListener(evt.close, finalize);

  syncLock();
  refresh();
  if (isNew) name.select();
  return {
    close(keepChanges = false) {
      keep = keepChanges;
      finalize();
      if (modal.open) modal.close();
    },
  };
}

// open: an open party, where games that need a guest list are greyed out and cannot be picked.
export function openTypePicker(onPick, { open = false } = {}) {
  const list = div('stack tight wizard-types');
  const modal = openModal(STR.pickTitle, list);
  for (const category of CATEGORIES) {
    list.append(div('section-label wizard-type-group', `${category.icon} ${category.label}`));
    for (const mod of category.types.map(gameType)) {
      const off = open && needsGuestList(mod.type);
      const node = card({
        glyph: mod.icon,
        title: mod.label,
        sub: off ? STR.needsList : STR.describe[mod.type] ?? '',
        onClick: () => {
          if (off) return;
          modal.close();
          onPick(mod.type);
        },
      });
      if (off) {
        node.disabled = true;
        node.classList.add('wizard-type-off');
      }
      list.append(node);
    }
  }
  return modal;
}

// The games step body. `track(handle)` registers open dialogs so the view can close them on unmount.
export function gamesStep(draft, { change, retired, track }) {
  const party = draft.party;
  const box = div('stack wizard-step-body');
  const count = div('section-label');
  const list = div('stack tight wizard-games');
  const meterBox = sizeMeter(() => draft);
  const addBtn = labeledButton(iconId.plus, STR.addGame, 'primary wizard-add-game');

  // The form's opener is re-rendered while it is open, so focus goes back to the game's new card (or Add a game).
  function refocus(gameId) {
    const at = party.games.findIndex((g) => g.id === gameId);
    (list.children[at]?.querySelector('.card') ?? addBtn).focus();
  }

  function openForm(options) {
    const handle = openGameForm({
      draft,
      retired,
      save: change,
      onDone: (saved) => {
        track(handle, false);
        render();
        refocus(options.gameId ?? (saved ? party.games[party.games.length - 1]?.id : null));
      },
      ...options,
    });
    track(handle, true);
  }

  const onAdd = () => {
    const picker = openTypePicker((type) => openForm({ type }), { open: Boolean(party.open) });
    track({ close: () => picker.open && picker.close() }, true);
  };

  async function remove(game) {
    const ok = await confirmDialog({ title: STR.removeTitle(game.name), message: STR.removeMessage, confirmLabel: STR.removeGo, danger: true });
    if (!ok) return;
    removeGame(party, game.id);
    retired.push(game.id);
    change();
    render();
  }

  function gameItem(game, index) {
    const mod = gameType(game.type);
    const problems = gameProblems(party, game);
    const category = categoryOf(game.type);
    const node = card({
      glyph: mod?.icon ?? '',
      title: game.name,
      sub: [mod?.label ?? game.type, category?.label].filter(Boolean).join(' · '),
      badge: problems.length ? `⚠ ${STR.needsWork}` : '',
      onClick: () => openForm({ gameId: game.id }),
    });
    const code = isLocked(game) ? String(game.lock).toUpperCase() : '';
    node.setAttribute('aria-label', [
      STR.edit(game.name),
      mod?.label ?? game.type,
      problems.length && STR.needsWork,
      code && STR.lockedCode(code.split('').join(' ')),
    ].filter(Boolean).join(', '));
    if (code) {
      const lock = span({ class: 'wizard-game-lock', 'aria-hidden': 'true' });
      lock.append(icon(iconId.lock), span('wizard-game-code', code));
      node.append(lock);
    }
    const up = iconButton(iconId.chevronUp, STR.up(game.name));
    up.disabled = index === 0;
    up.addEventListener(evt.click, () => {
      if (moveGame(party, game.id, -1)) change();
      render();
      keepFocus(game.id, 0);
    });
    const down = iconButton(iconId.chevronDown, STR.down(game.name));
    down.disabled = index === party.games.length - 1;
    down.addEventListener(evt.click, () => {
      if (moveGame(party, game.id, 1)) change();
      render();
      keepFocus(game.id, 1);
    });
    const del = iconButton(iconId.trashCan, STR.remove(game.name));
    del.addEventListener(evt.click, () => remove(game));
    const tools = div('wizard-game-tools');
    tools.append(up, down, del);
    const item = div({ class: classes('wizard-game', problems.length && 'warn'), role: 'listitem' });
    item.append(node, tools);
    return item;
  }

  // After a move re-renders the list, put focus back on the same arrow (or the other one at an end).
  function keepFocus(gameId, which) {
    const at = party.games.findIndex((g) => g.id === gameId);
    const arrows = [...(list.children[at]?.querySelectorAll('.wizard-game-tools .btn') ?? [])].slice(0, 2);
    (arrows[which]?.disabled ? arrows[1 - which] : arrows[which])?.focus();
  }

  function renderBreakdown() {
    const counts = new Map();
    for (const game of party.games) {
      const category = categoryOf(game.type);
      if (category) counts.set(category, (counts.get(category) ?? 0) + 1);
    }
    const chips = div('wizard-mix');
    for (const category of CATEGORIES) {
      const n = counts.get(category) ?? 0;
      if (n) chips.append(span('wizard-mix-chip', `${category.icon} ${category.label} ${n}`));
    }
    breakdown.replaceChildren(tipLabel(STR.breakdown, STR.breakdownTip), chips);
    breakdown.hidden = !party.games.length;
  }

  function render() {
    count.textContent = STR.count(party.games.length);
    renderBreakdown();
    list.replaceChildren(...party.games.map(gameItem));
    if (party.games.length) list.setAttribute('role', 'list');
    else {
      list.removeAttribute('role');
      list.append(emptyState(STR.noGames));
    }
    meterBox.update();
  }

  addBtn.addEventListener(evt.click, onAdd);
  const breakdown = div('stack tight wizard-breakdown');
  box.append(count, list, addBtn, breakdown, meterBox.el);
  render();
  return { el: box, dispose: meterBox.dispose, refresh: render };
}
