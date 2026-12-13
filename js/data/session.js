import { openParty } from './codec.js';
import { playDef, preloadPacks } from './packs.js';
import { applyTheme, partyGlyph } from './theme.js';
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
  getStamps,
  getUnlocked,
  isPlusOne,
  setGuestKey,
  setHostPin,
  setLastPartyId,
  setPartyGlyph,
  setPlayerName,
  setPlusOne,
  setProgress,
  setStamps,
  setUnlocked,
} from './party-store.js';

// Every party has a built-in Photo Booth outside party.games, kept under this id (not [a-z0-9], so never a wizard game id).
// Its progress is saved against a fixed def, so changing the party caption keeps everyone's photos.
export const BOOTH_ID = '@booth';
export const BOOTH_TYPE = 'photobooth';
const BOOTH_KEY = null;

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

// A party made before the booth was built in may have a photobooth game: its saved photos (and its seen stamp) move to the built-in booth.
function adoptOldBooth(session) {
  if (getProgress(session.id, BOOTH_ID, BOOTH_KEY) != null) return;
  for (const game of session.party.games) {
    if (game.type !== BOOTH_TYPE || game.def == null) continue;
    const state = getProgress(session.id, game.id, game.def);
    if (state == null) continue;
    setProgress(session.id, BOOTH_ID, BOOTH_KEY, state);
    const seen = getStamps(session.id);
    if (seen.includes(game.id) && !seen.includes(BOOTH_ID)) setStamps(session.id, [...seen, BOOTH_ID]);
    return;
  }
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
  adoptOldBooth(session);
}

function asHostView(session, party) {
  Object.assign(session, { party, role: role.host, guest: null, isHost: true, pin: getHostPin(session.id) });
  adoptOldBooth(session);
}

function asPlusOneView(session) {
  Object.assign(session, { party: publicView(session.opened), role: role.plus, guest: PLUS_ONE, isHost: false, pin: null });
  adoptOldBooth(session);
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

// The cache entry { code, session, seen } for a party, opening and restoring it on a miss; null when the party is
// not stored on this phone or its code no longer opens. seen: loadSession has shown it (set it as the last party).
async function openSession(id) {
  const code = getPartyCode(id);
  if (!code) return null;
  const hit = cache.get(id);
  if (hit?.code === code) return hit;
  let opened;
  try {
    opened = await openParty(code);
  } catch {
    return null;
  }
  const session = { id, code, opened };
  try {
    await restore(session);
    await preloadPacks(session.party.games);
  } catch (err) {
    console.error('Party could not load', id, err);
    return null;
  }
  const entry = { code, session, seen: false };
  cache.set(id, entry);
  return entry;
}

// Session = { id, code, opened, party, role: 'host' | 'guest' | 'plus' | null, guest, isHost, pin /* host PIN, host only, else null */ }.
// party is the best view this phone may see: the full host view, or the public view
// with the defs of games this guest has unlocked filled in. Resolves null when the
// party is not stored on this phone or its code no longer opens.
export async function loadSession(id) {
  const entry = await openSession(id);
  if (!entry) return null;
  if (!entry.seen) {
    entry.seen = true;
    setLastPartyId(id);
  }
  showTheme(entry.session);
  return entry.session;
}

// The same Session as loadSession (same cache) for looking at a party from elsewhere (My Passport):
// it neither becomes the last party nor themes the page.
export async function readSession(id) {
  const entry = await openSession(id);
  return entry?.session ?? null;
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
  await preloadPacks(party.games);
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
  await preloadPacks([game]);
  return true;
}

function progressDef(game) {
  return game.id === BOOTH_ID ? BOOTH_KEY : game.def;
}

export function gameState(session, game) {
  return isPlayable(game) ? getProgress(session.id, game.id, progressDef(game)) : null;
}

// The ctx a game module's play() and answerKey() receive.
// The def a game plays and counts with: its own words plus any word pack's (see data/packs.js).
export function playDefOf(game) {
  return game.def == null ? game.def : playDef(game.type, game.def, game.id);
}

// onFull (optional) runs the first time a save fails because storage is full; save still returns false every time.
export function gameCtx(session, game, { onFull } = {}) {
  let full = false;
  const save = (state) => {
    const ok = setProgress(session.id, game.id, progressDef(game), state);
    if (!ok && !full) {
      full = true;
      onFull?.();
    }
    return ok;
  };
  return {
    gameId: game.id,
    def: playDefOf(game),
    state: gameState(session, game),
    save, // false when storage is full
    guest: session.guest,
    isHost: session.isHost,
    guests: session.isHost ? session.party.guests : null,
    names: (session.opened?.names ?? []).filter((n) => n !== session.guest?.name), // other guests' names, for suggestions
    partyName: session.party.name,
  };
}

// Parties saved before their emoji was kept: opens each once and stores its partyGlyph. Resolves true when any changed.
export async function fillPartyGlyphs(parties) {
  let changed = false;
  for (const { id, glyph } of parties) {
    if (glyph) continue;
    const session = await readSession(id).catch(() => null);
    if (!session) continue;
    setPartyGlyph(id, partyGlyph(session.party));
    changed = true;
  }
  return changed;
}
