import { readPref, writePref, removePref, listPrefs, prefSize } from './prefs.js';

const KEY_PARTY = 'p.';
const KEY_ACCESS = 'a.';
const KEY_PROGRESS = 'g.';
const KEY_STAMPS = 's.';
const KEY_LAST = 'last';
const KEY_DRAFT = 'draft';
const MAX_NAME = 30;

// Try A Demo Party keeps its built-in sample party under this reserved id. It plays like any party but leaves no
// trace: never listed (My Parties, Home, My Passport, backups) and never the last party.
export const DEMO_ID = 'de0de0';

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readObject(name) {
  const value = readPref(name, null);
  return isObject(value) ? value : null;
}

function normalize(text) {
  return typeof text === 'string' ? text.trim().toUpperCase() : '';
}

function hash(def) {
  const text = JSON.stringify(def ?? null) ?? 'null';
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

function partyKey(id) {
  return KEY_PARTY + id;
}

function accessKey(id) {
  return KEY_ACCESS + id;
}

function progressKey(id, gameId) {
  return `${KEY_PROGRESS}${id}.${gameId}`;
}

function readAccess(id) {
  return readObject(accessKey(id)) ?? {};
}

function updateAccess(id, change) {
  const access = { ...readAccess(id), ...change };
  for (const field of Object.keys(access)) {
    if (access[field] === undefined) delete access[field];
  }
  if (Object.keys(access).length) writePref(accessKey(id), access);
  else removePref(accessKey(id));
}

function readText(id, field) {
  const value = readAccess(id)[field];
  return typeof value === 'string' && value ? value : null;
}

function writeText(id, field, value) {
  const text = normalize(value);
  updateAccess(id, { [field]: text || undefined });
}

// date: the party's 'YYYY-MM-DD' or '' (kept here so lists can sort and split without opening every code).
// glyph: the party's emoji for lists (partyGlyph in theme.js); '' when not known yet.
export function putParty(id, code, name, date = '', glyph = '') {
  writePref(partyKey(id), { code: normalize(code), name: String(name ?? ''), date: String(date ?? ''), glyph: String(glyph ?? ''), savedAt: Date.now() });
}

// Fills in a stored party's emoji without changing when it was saved (parties saved before glyphs were kept).
export function setPartyGlyph(id, glyph) {
  const record = readObject(partyKey(id));
  if (record) writePref(partyKey(id), { ...record, glyph: String(glyph ?? '') });
}

export function getPartyCode(id) {
  const code = readObject(partyKey(id))?.code;
  return typeof code === 'string' && code ? code : null;
}

export function listParties() {
  const parties = [];
  for (const name of listPrefs(KEY_PARTY)) {
    const record = readObject(name);
    const id = name.slice(KEY_PARTY.length);
    if (!record || typeof record.code !== 'string' || id === DEMO_ID) continue;
    parties.push({
      id,
      name: typeof record.name === 'string' ? record.name : '',
      date: typeof record.date === 'string' ? record.date : '',
      glyph: typeof record.glyph === 'string' ? record.glyph : '',
      savedAt: Number.isFinite(record.savedAt) ? record.savedAt : 0,
    });
  }
  return parties.sort((a, b) => b.savedAt - a.savedAt);
}

export function removeParty(id) {
  removePref(partyKey(id));
  removePref(accessKey(id));
  for (const name of listPrefs(`${KEY_PROGRESS}${id}.`)) removePref(name);
  removePref(KEY_STAMPS + id);
  if (getLastPartyId() === id) removePref(KEY_LAST);
}

export function getLastPartyId() {
  const id = readPref(KEY_LAST, null);
  return typeof id === 'string' && id && id !== DEMO_ID ? id : null;
}

export function setLastPartyId(id) {
  if (id === DEMO_ID) return;
  if (id) writePref(KEY_LAST, String(id));
  else removePref(KEY_LAST);
}

export function getGuestKey(id) {
  return readText(id, 'key');
}

export function setGuestKey(id, key) {
  writeText(id, 'key', key);
}

export function clearGuestKey(id) {
  updateAccess(id, { key: undefined });
}

// A plus-one: a guest without a key who plays the open games.
export function isPlusOne(id) {
  return readText(id, 'plus') === '1';
}

export function setPlusOne(id) {
  writeText(id, 'plus', '1');
}

export function clearPlusOne(id) {
  updateAccess(id, { plus: undefined });
}

// The first name a guest of an open party typed on this phone (optional; personalises greetings).
export function getPlayerName(id) {
  const value = readAccess(id).name;
  return typeof value === 'string' ? value : '';
}

export function setPlayerName(id, name) {
  const text = String(name ?? '').trim().slice(0, MAX_NAME);
  updateAccess(id, { name: text || undefined });
}

export function getHostPin(id) {
  return readText(id, 'pin');
}

export function setHostPin(id, pin) {
  writeText(id, 'pin', pin);
}

export function clearHostPin(id) {
  updateAccess(id, { pin: undefined });
}

export function getUnlocked(id) {
  const stored = readAccess(id).unlocked;
  const unlocked = {};
  if (isObject(stored)) {
    for (const [gameId, code] of Object.entries(stored)) {
      if (typeof code === 'string' && code) unlocked[gameId] = code;
    }
  }
  return unlocked;
}

export function setUnlocked(id, gameId, code) {
  const unlocked = getUnlocked(id);
  const text = normalize(code);
  if (text) unlocked[gameId] = text;
  else delete unlocked[gameId];
  updateAccess(id, { unlocked: Object.keys(unlocked).length ? unlocked : undefined });
}

export function getProgress(id, gameId, def) {
  const record = readObject(progressKey(id, gameId));
  if (!record || record.h !== hash(def)) return null;
  return record.s ?? null;
}

export function setProgress(id, gameId, def, state) {
  return writePref(progressKey(id, gameId), { h: hash(def), s: state ?? null });
}

// The characters one game's saved progress takes on this phone (Free Up Space shows it).
export function progressSize(id, gameId) {
  return prefSize(progressKey(id, gameId));
}

export function clearProgress(id, gameId) {
  removePref(progressKey(id, gameId));
}

// Reset this phone's play for a party: every game's progress (Photo Booth photos included) and the stamps already shown.
// Who this phone is (guest key, host PIN, name) and unlocked game codes stay.
export function clearPartyProgress(id) {
  for (const name of listPrefs(`${KEY_PROGRESS}${id}.`)) removePref(name);
  removePref(KEY_STAMPS + id);
}

// Passport stamps already shown (animated) in the lobby, as game ids. hasStamps: setStamps was ever called (the lobby was seen).
export function getStamps(id) {
  const list = readPref(KEY_STAMPS + id, null);
  return Array.isArray(list) ? list.filter((gameId) => typeof gameId === 'string' && gameId) : [];
}

export function hasStamps(id) {
  return Array.isArray(readPref(KEY_STAMPS + id, null));
}

export function setStamps(id, list) {
  writePref(KEY_STAMPS + id, [...new Set((Array.isArray(list) ? list : []).filter((gameId) => typeof gameId === 'string' && gameId))]);
}

export function getDraft() {
  return readObject(KEY_DRAFT);
}

export function setDraft(draft) {
  writePref(KEY_DRAFT, draft);
}

export function clearDraft() {
  removePref(KEY_DRAFT);
}
