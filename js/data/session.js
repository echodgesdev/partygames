import { openParty } from './codec.js';
import { applyTheme } from './theme.js';
import { randomInt } from '../core/math.js';
import {
  clearGuestKey,
  clearHostPin,
  clearPlusOne,
  getGuestKey,
  getHostPin,
  getPartyCode,
  getPlayerName,
  getProgress,
  getUnlocked,
  isPlusOne,
  setGuestKey,
  setHostPin,
  setLastPartyId,
  setPlayerName,
  setPlusOne,
  setProgress,
  setUnlocked,
} from './party-store.js';

export const role = Object.freeze({ host: 'host', guest: 'guest', plus: 'plus' });

// The guest a plus-one plays as: no key, no secrets.
export const PLUS_ONE = Object.freeze({ name: 'Plus-one', key: '', secrets: Object.freeze({}) });

// Guests of an open party get a per-phone key (a digit, then 3 letters or digits) so seeded games differ
// between phones. Real guest keys are 3 characters, so the two never clash.
const OPEN_FIRST = '23456789';
const OPEN_REST = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const OPEN_KEY = /^[0-9][A-Z0-9]{3}$/;
const OPEN_NAME = 'Guest';

const cache = new Map();

export function isOpenKey(key) {
  return OPEN_KEY.test(String(key ?? ''));
}

function newOpenKey() {
  let key = OPEN_FIRST[randomInt(OPEN_FIRST.length)];
  for (let i = 0; i < 3; i++) key += OPEN_REST[randomInt(OPEN_REST.length)];
  return key;
}

function openGuest(id, key) {
  return { name: getPlayerName(id) || OPEN_NAME, key, secrets: {} };
}

function showTheme(session) {
  if (globalThis.document) applyTheme(session.party.theme, session.party.style);
}

function publicView(opened) {
  return { ...opened.party, games: opened.party.games.map((game) => ({ ...game })) };
}

async function asGuestView(session, guest) {
  const party = publicView(session.opened);
  const unlocked = getUnlocked(session.id);
  for (const game of party.games) {
    const code = game.lock ? unlocked[game.id] : null;
    if (!code) continue;
    game.def = await session.opened.unlockGame(game.id, code);
    if (!game.def) setUnlocked(session.id, game.id, '');
  }
  Object.assign(session, { party, role: role.guest, guest, isHost: false, pin: null });
}

function asHostView(session, party) {
  Object.assign(session, { party, role: role.host, guest: null, isHost: true, pin: getHostPin(session.id) });
}

function asPlusOneView(session) {
  Object.assign(session, { party: publicView(session.opened), role: role.plus, guest: PLUS_ONE, isHost: false, pin: null });
}

function asVisitor(session) {
  Object.assign(session, { party: publicView(session.opened), role: null, guest: null, isHost: false, pin: null });
}

async function restore(session) {
  const pin = getHostPin(session.id);
  if (pin) {
    const party = await session.opened.asHost(pin);
    if (party) return asHostView(session, party);
    clearHostPin(session.id);
  }
  const key = getGuestKey(session.id);
  if (key && session.opened.party.open && isOpenKey(key)) return asGuestView(session, openGuest(session.id, key));
  if (key) {
    const guest = await session.opened.asGuest(key);
    if (guest) return asGuestView(session, guest);
    clearGuestKey(session.id);
  }
  if (isPlusOne(session.id)) return asPlusOneView(session);
  return asVisitor(session);
}

// Session = { id, code, opened, party, role: 'host' | 'guest' | 'plus' | null, guest, isHost, pin /* host PIN, host only, else null */ }.
// party is the best view this phone may see: the full host view, or the public view
// with the defs of games this guest has unlocked filled in. Resolves null when the
// party is not stored on this phone or its code no longer opens.
export async function loadSession(id) {
  const code = getPartyCode(id);
  if (!code) return null;
  const hit = cache.get(id);
  if (hit?.code === code) {
    showTheme(hit.session);
    return hit.session;
  }
  let opened;
  try {
    opened = await openParty(code);
  } catch {
    return null;
  }
  const session = { id, code, opened };
  await restore(session);
  cache.set(id, { code, session });
  setLastPartyId(id);
  showTheme(session);
  return session;
}

export function dropSession(id) {
  cache.delete(id);
}

export async function enterAsGuest(session, key) {
  const guest = await session.opened.asGuest(key);
  if (!guest) return false;
  clearHostPin(session.id);
  clearPlusOne(session.id);
  setGuestKey(session.id, guest.key);
  await asGuestView(session, guest);
  return true;
}

export async function enterAsHost(session, pin) {
  const party = await session.opened.asHost(pin);
  if (!party) return false;
  clearGuestKey(session.id);
  clearPlusOne(session.id);
  setHostPin(session.id, pin);
  asHostView(session, party);
  return true;
}

// A guest of an open party: no key to type. name (optional) personalises greetings. false when the party is not open.
export async function enterOpen(session, name = '') {
  if (!session.opened.party.open) return false;
  const stored = getGuestKey(session.id);
  const key = isOpenKey(stored) ? stored : newOpenKey();
  clearHostPin(session.id);
  clearPlusOne(session.id);
  setGuestKey(session.id, key);
  setPlayerName(session.id, name);
  await asGuestView(session, openGuest(session.id, key));
  return true;
}

// The first name last typed for this open party on this phone ('' for none).
export function savedName(session) {
  return getPlayerName(session.id);
}

export function enterAsPlusOne(session) {
  clearGuestKey(session.id);
  clearHostPin(session.id);
  setPlusOne(session.id);
  asPlusOneView(session);
}

// Forget who this phone is for the party. Unlocked codes and progress stay.
export function leave(session) {
  clearGuestKey(session.id);
  clearHostPin(session.id);
  clearPlusOne(session.id);
  asVisitor(session);
}

export function findGame(session, gameId) {
  return session.party.games.find((game) => game.id === gameId) ?? null;
}

export function isPlayable(game) {
  return game.def != null;
}

export async function unlock(session, gameId, code) {
  const game = findGame(session, gameId);
  if (!game) return false;
  if (isPlayable(game)) return true;
  const def = await session.opened.unlockGame(gameId, code);
  if (!def) return false;
  setUnlocked(session.id, gameId, code);
  game.def = def;
  return true;
}

export function gameState(session, game) {
  return isPlayable(game) ? getProgress(session.id, game.id, game.def) : null;
}

// The ctx a game module's play() and answerKey() receive.
export function gameCtx(session, game) {
  return {
    gameId: game.id,
    def: game.def,
    state: gameState(session, game),
    save: (state) => setProgress(session.id, game.id, game.def, state), // false when storage is full
    guest: session.guest,
    isHost: session.isHost,
    guests: session.isHost ? session.party.guests : null,
    partyName: session.party.name,
  };
}
