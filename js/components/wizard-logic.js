// Pure wizard draft logic (no DOM). Draft shape: CLAUDE.md "Wizard draft". Functions that change a party mutate it in place.
import { randomCode as randomChars, plural } from '../core/math.js';
import { FIRST_YEAR, LAST_YEAR, isCodableDate } from '../data/codec.js';
import { cleanStyle } from '../data/custom-theme.js';
import { CUSTOM_THEME, THEME_COUNT, styleOf } from '../data/theme.js';
import { boothCaption, gameType, isListed } from '../games/index.js';
import { cleanCaption } from '../games/photobooth-logic.js';
import { clone } from '../core/clone.js';
import { confirmDialog } from '../ui/modal.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const STR = {
  nameMissing: 'Give the party a name.',
  nameLong: (n) => `Keep the party name under ${n} characters: it is printed on the QR poster.`,
  dateRange: `Pick a party date from ${FIRST_YEAR} to ${LAST_YEAR}, or leave it empty.`,
  themeBad: 'Pick a theme.',
  guestEmpty: 'A guest name is empty.',
  guestLong: (n) => `Guest names must be ${n} characters or fewer.`,
  guestDuplicate: (name) => `There is already a guest called "${name}".`,
  guestKeyBad: (name) => `${name} has no valid key. Make a new one.`,
  guestKeyDuplicate: (name) => `${name} has the same key as another guest. Make a new one.`,
  needsGuests: (game) => `${game} needs guests. Add at least one guest.`,
  noGames: 'Add at least one game.',
  gameNameMissing: 'Give the game a name.',
  gameNameDuplicate: (name) => `There is already a game called "${name}".`,
  lockBad: 'The access code must be 3 to 6 letters or numbers.',
  lockRequired: (type) => `${type} must be locked behind an access code.`,
  gameProblem: (game, problem) => `${game}: ${problem}`,
  unknownType: (game) => `${game}: unknown game type.`,
  pinBad: 'Choose a host PIN of 4 to 6 letters or numbers.',
  needsList: (game) => `${game} needs a guest list. Remove it or switch to Guest List.`,
  loseGames: (names, many) => `${names} ${many ? 'need' : 'needs'} a guest list and will be removed.`,
  loseGuests: (n, too) => `Your ${n} ${plural(n, 'guest')} will be removed${too ? ' too' : ''}.`,
  and: ' and ',
};

// No 0 O 1 I L: easy to read aloud and to type from a printed card.
export const KEY_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const KEY_LENGTH = 3;
export const STEPS = Object.freeze(['setup', 'theme', 'guests', 'games', 'finish']);
export const MAX_PARTY_NAME = 40;
export const MAX_GUEST_NAME = 30;
export const MAX_GAME_NAME = 40;
export const LOCK_MIN = 3;
export const LOCK_MAX = 6;
export const PIN_MIN = 4;
export const PIN_MAX = 6;
// Game types that are pointless without guests. (No module flag for this exists yet.)
export const NEEDS_GUESTS = Object.freeze(['agent']);

const CODE_CHARS = /^[A-Z0-9]+$/;

export function normalizeCode(text) {
  return String(text ?? '').trim().toUpperCase();
}

export function isCode(text, min, max) {
  const s = normalizeCode(text);
  return s.length >= min && s.length <= max && CODE_CHARS.test(s);
}

export function randomCode(length = KEY_LENGTH, taken = new Set()) {
  for (;;) {
    const s = randomChars(length, KEY_ALPHABET);
    if (!taken.has(s)) return s;
  }
}

// "A", "A and B", "A, B and C".
export function joinNames(names) {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')}${STR.and}${names[names.length - 1]}`;
}

// Games that need a guest identity (`personal` in their module) cannot be in an open party.
export function needsGuestList(type) {
  return Boolean(gameType(type)?.personal);
}

// What switching the party to Open would remove: { games: [game], guests: count }.
export function openSwitchLoss(party) {
  return { games: party.games.filter((g) => needsGuestList(g.type)), guests: party.guests.length };
}

// The warning for openSwitchLoss, or '' when nothing would be removed.
export function openSwitchMessage(loss) {
  const parts = [];
  if (loss.games.length) parts.push(STR.loseGames(joinNames(loss.games.map((g) => g.name || gameType(g.type)?.label || g.type)), loss.games.length > 1));
  if (loss.guests) parts.push(STR.loseGuests(loss.guests, parts.length > 0));
  return parts.join(' ');
}

// Open party: anyone with the link plays, no keys. Removes the games that need a guest list, and the guests.
export function makeOpen(party, retired = []) {
  for (const game of openSwitchLoss(party).games) {
    removeGame(party, game.id);
    retired.push(game.id);
  }
  party.guests = [];
  party.open = true;
}

export function makeGuestList(party) {
  delete party.open;
}

// { style } for a custom-theme party with a valid style, else {}: other themes never keep one.
function keptStyle(party) {
  const style = party.theme === CUSTOM_THEME ? cleanStyle(party.style) : null;
  return style ? { style } : {};
}

// The one rule for "is there an unfinished draft?": a draft being edited, or a new one with a name, date, guest or game.
// An untouched blank draft is not worth a warning.
export function hasUnfinishedDraft(draft) {
  const party = draft?.party;
  if (!party) return false;
  return Boolean(draft.editing || String(party.name ?? '').trim() || party.date || party.guests?.length || party.games?.length);
}

// Resolves true when it is fine to replace `draft` (none, or nothing worth keeping), else asks once. `text` is the screen's own
// { title, message, confirmLabel }; title and confirmLabel default to the common wording.
export async function confirmReplaceDraft(draft, { title = 'Replace Unfinished Draft?', message, confirmLabel = 'Replace Draft' }) {
  if (!hasUnfinishedDraft(draft)) return true;
  return confirmDialog({ title, message, confirmLabel, danger: true });
}

export function newDraft(id) {
  return { party: { id, name: '', theme: 0, caption: '', games: [], guests: [] }, pin: '', editing: false, step: STEPS[0] };
}

// The draft for editing a saved party. A photobooth game from before the booth was built in is dropped; its caption becomes the party's.
export function draftFromParty(party, pin, step = 'games') {
  const copy = clone(party);
  return {
    party: {
      id: copy.id,
      name: copy.name ?? '',
      theme: Number.isInteger(copy.theme) ? copy.theme : 0,
      ...keptStyle(copy),
      date: DATE_RE.test(copy.date ?? '') ? copy.date : '',
      caption: boothCaption(copy),
      ...(copy.open ? { open: true } : {}),
      ...(copy.wait ? { wait: true } : {}),
      games: (copy.games ?? []).filter(isListed).map((g) => ({ id: g.id, type: g.type, name: g.name ?? '', lock: g.lock || null, def: g.def ?? null })),
      guests: (copy.guests ?? []).map((g) => ({ name: g.name ?? '', key: normalizeCode(g.key), secrets: { ...(g.secrets ?? {}) } })),
    },
    pin: normalizeCode(pin),
    editing: true,
    step,
  };
}

// Repairs a stored draft enough for the wizard to open it; null when it is not a draft at all.
export function reviveDraft(value) {
  const party = value?.party;
  if (!party || typeof party !== 'object' || typeof party.id !== 'string') return null;
  return {
    party: {
      id: party.id,
      name: typeof party.name === 'string' ? party.name : '',
      theme: Number.isInteger(party.theme) ? party.theme : 0,
      ...keptStyle(party),
      date: DATE_RE.test(party.date ?? '') ? party.date : '',
      caption: typeof party.caption === 'string' ? party.caption : '',
      ...(party.open === true ? { open: true } : {}),
      ...(party.wait === true ? { wait: true } : {}),
      games: Array.isArray(party.games) ? party.games.filter((g) => g && typeof g.id === 'string' && isListed(g)) : [],
      guests: Array.isArray(party.guests)
        ? party.guests.filter((g) => g && typeof g.key === 'string').map((g) => ({ ...g, secrets: g.secrets ?? {} }))
        : [],
    },
    pin: typeof value.pin === 'string' ? value.pin : '',
    editing: value.editing === true,
    step: STEPS.includes(value.step) ? value.step : STEPS[0],
  };
}

export function splitNames(text) {
  return String(text ?? '').split(/\r?\n|\t|,/).map((s) => s.trim()).filter(Boolean);
}

function sameName(a, b) {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function guestNameProblem(party, name, exceptKey = null) {
  const clean = String(name ?? '').trim();
  if (!clean) return STR.guestEmpty;
  if (clean.length > MAX_GUEST_NAME) return STR.guestLong(MAX_GUEST_NAME);
  const twin = party.guests.find((g) => g.key !== exceptKey && sameName(g.name, clean));
  return twin ? STR.guestDuplicate(twin.name) : null;
}

function guestKeys(party) {
  return new Set(party.guests.map((g) => normalizeCode(g.key)));
}

// -> { added: [guest], problems: [text] }
export function addGuests(party, names) {
  const added = [];
  const problems = [];
  for (const name of names) {
    const problem = guestNameProblem(party, name);
    if (problem) {
      problems.push(problem);
      continue;
    }
    const guest = { name: name.trim(), key: randomCode(KEY_LENGTH, guestKeys(party)), secrets: {} };
    party.guests.push(guest);
    added.push(guest);
  }
  return { added, problems };
}

export function regenerateKey(party, key) {
  const guest = party.guests.find((g) => g.key === key);
  if (!guest) return null;
  guest.key = randomCode(KEY_LENGTH, guestKeys(party));
  return guest.key;
}

export function removeGuest(party, key) {
  party.guests = party.guests.filter((g) => g.key !== key);
}

export function nextGameId(party, retired = []) {
  let top = 0;
  for (const id of [...party.games.map((g) => g.id), ...retired]) {
    const n = /^[a-z0-9]+$/.test(id) ? parseInt(id, 36) : NaN;
    if (Number.isFinite(n) && n > top) top = n;
  }
  return (top + 1).toString(36);
}

export function uniqueGameName(party, base, exceptId = null) {
  const others = party.games.filter((g) => g.id !== exceptId).map((g) => g.name);
  const taken = (name) => others.some((o) => sameName(o, name));
  if (!taken(base)) return base;
  for (let n = 2; ; n++) {
    const name = `${base} ${n}`;
    if (!taken(name)) return name;
  }
}

export function removeGame(party, gameId) {
  party.games = party.games.filter((g) => g.id !== gameId);
  for (const guest of party.guests) delete guest.secrets?.[gameId];
}

export function moveGame(party, gameId, delta) {
  const from = party.games.findIndex((g) => g.id === gameId);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= party.games.length) return false;
  const [game] = party.games.splice(from, 1);
  party.games.splice(to, 0, game);
  return true;
}

export function getSecret(party, gameId, key) {
  return party.guests.find((g) => g.key === key)?.secrets?.[gameId] ?? '';
}

export function setSecret(party, gameId, key, text) {
  const guest = party.guests.find((g) => g.key === key);
  if (!guest) return;
  guest.secrets ??= {};
  if (String(text ?? '').trim()) guest.secrets[gameId] = String(text);
  else delete guest.secrets[gameId];
}

// { [guestKey]: text|undefined } for one game: used to undo a cancelled game form.
export function snapshotSecrets(party, gameId) {
  return Object.fromEntries(party.guests.map((g) => [g.key, g.secrets?.[gameId]]));
}

export function restoreSecrets(party, gameId, snapshot) {
  for (const guest of party.guests) {
    guest.secrets ??= {};
    const text = snapshot[guest.key];
    if (text === undefined) delete guest.secrets[gameId];
    else guest.secrets[gameId] = text;
  }
}

// A game is locked when lock is a string, even an unfinished one ('' while the host types).
export function isLocked(game) {
  return typeof game.lock === 'string';
}

export function needsGuests(type) {
  return NEEDS_GUESTS.includes(type);
}

function guestDemand(party) {
  if (party.open) return party.games.filter((g) => needsGuestList(g.type)).map((g) => STR.needsList(g.name || gameType(g.type)?.label || g.type));
  if (party.guests.length) return [];
  const game = party.games.find((g) => needsGuests(g.type));
  return game ? [STR.needsGuests(game.name || gameType(game.type)?.label || game.type)] : [];
}

// Problems with one game as the game form sees it (without the game's own name prefix).
export function gameProblems(party, game) {
  const mod = gameType(game.type);
  if (!mod) return [STR.unknownType(game.name)];
  const problems = [];
  const name = String(game.name ?? '').trim();
  if (!name) problems.push(STR.gameNameMissing);
  else if (party.games.some((g) => g.id !== game.id && sameName(g.name, name))) problems.push(STR.gameNameDuplicate(name));
  const locked = isLocked(game);
  if (mod.requiresLock && !locked) problems.push(STR.lockRequired(mod.label));
  if (locked && !isCode(game.lock, LOCK_MIN, LOCK_MAX)) problems.push(STR.lockBad);
  let own;
  try {
    own = mod.validate(game.def ?? mod.blank());
  } catch {
    own = [STR.unknownType(name)];
  }
  if (typeof mod.validateGuests === 'function') {
    const guests = party.guests.map((g) => ({ name: g.name, key: g.key, secret: g.secrets?.[game.id] ?? '' }));
    try {
      own = [...own, ...mod.validateGuests(game.def ?? mod.blank(), guests)];
    } catch {
      own = [...own, STR.unknownType(name)];
    }
  }
  return [...problems, ...own];
}

export function validateStep(draft, step) {
  const { party } = draft;
  const problems = [];
  if (step === 'setup') {
    const name = String(party.name ?? '').trim();
    if (!name) problems.push(STR.nameMissing);
    else if (name.length > MAX_PARTY_NAME) problems.push(STR.nameLong(MAX_PARTY_NAME));
    if (party.date && !isCodableDate(party.date)) problems.push(STR.dateRange);
  } else if (step === 'theme') {
    if (!Number.isInteger(party.theme) || party.theme < 0 || party.theme >= THEME_COUNT) problems.push(STR.themeBad);
  } else if (step === 'guests' && party.open) {
    problems.push(...guestDemand(party));
  } else if (step === 'guests') {
    const seen = new Set();
    for (const guest of party.guests) {
      const problem = guestNameProblem(party, guest.name, guest.key);
      if (problem) problems.push(problem);
      const key = normalizeCode(guest.key);
      if (key.length !== KEY_LENGTH || !CODE_CHARS.test(key)) problems.push(STR.guestKeyBad(guest.name));
      else if (seen.has(key)) problems.push(STR.guestKeyDuplicate(guest.name));
      seen.add(key);
    }
    problems.push(...guestDemand(party));
  } else if (step === 'games') {
    if (!party.games.length) problems.push(STR.noGames);
    for (const game of party.games) {
      for (const problem of gameProblems(party, game)) problems.push(STR.gameProblem(game.name || game.type, problem));
    }
    problems.push(...guestDemand(party));
  } else if (step === 'finish') {
    if (!isCode(draft.pin, PIN_MIN, PIN_MAX)) problems.push(STR.pinBad);
  }
  return [...new Set(problems)];
}

// -> { setup: [...], theme: [...], guests: [...], games: [...], finish: [...] }
export function validateDraft(draft) {
  return Object.fromEntries(STEPS.map((step) => [step, validateStep(draft, step)]));
}

export function firstInvalidStep(draft) {
  return STEPS.find((step) => validateStep(draft, step).length) ?? null;
}

// The party exactly as it goes into encodeParty: trimmed, uppercase codes, no empty or orphan secrets.
// Only a custom-theme party keeps a style (a missing or bad one becomes the default).
// An open party keeps `open: true` and drops its guest list (saves QR space).
export function cleanParty(party) {
  const ids = new Set(party.games.map((g) => g.id));
  return {
    id: party.id,
    name: String(party.name ?? '').trim(),
    theme: party.theme,
    ...(party.theme === CUSTOM_THEME ? { style: styleOf(party.theme, party.style) } : {}),
    date: DATE_RE.test(party.date ?? '') ? party.date : '',
    caption: cleanCaption(party.caption),
    ...(party.open ? { open: true } : {}),
    ...(party.wait && DATE_RE.test(party.date ?? '') ? { wait: true } : {}),
    games: party.games.map((g) => ({
      id: g.id,
      type: g.type,
      name: String(g.name ?? '').trim(),
      lock: isLocked(g) ? normalizeCode(g.lock) : null,
      def: g.def ?? gameType(g.type)?.blank() ?? null,
    })),
    guests: (party.open ? [] : party.guests).map((g) => {
      const secrets = {};
      for (const [gameId, text] of Object.entries(g.secrets ?? {})) {
        if (ids.has(gameId) && String(text ?? '').trim()) secrets[gameId] = String(text).trim();
      }
      return { name: String(g.name ?? '').trim(), key: normalizeCode(g.key), secrets };
    }),
  };
}

// A party that encodeParty accepts even while the draft is unfinished: only for measuring size.
export function measurableParty(party) {
  const clean = cleanParty(party);
  if (!isCodableDate(clean.date)) clean.date = '';
  const keys = new Set();
  clean.guests = clean.guests.filter((g) => g.key && !keys.has(g.key) && keys.add(g.key));
  clean.games = clean.games.map((g) => (g.lock === '' ? { ...g, lock: 'XXX' } : g));
  return clean;
}
