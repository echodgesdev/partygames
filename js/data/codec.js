// Packs a whole party into one short base-41 code (see CLAUDE.md "Codec").
//
// The whole party is ONE block, compressed together (small separately-locked pieces barely compress),
// then scrambled so the link is not readable text. Scrambling is not security: keys, the PIN and
// access codes are checked by the app, and someone who decodes the link on purpose can read it.
//
// Container: [version 3][party id x3][salt x2] then the scrambled payload. Version 2 codes still open.
// Payload: [check x2][settings, v3 only: 1-6 byte varint][flag 0 = raw UTF-8 JSON | 1 = deflate-raw of it][bytes], smaller wins.
//   check = 16-bit FNV-1a of everything after it; a damaged code fails it.
//   settings = bit fields (SETTINGS below): theme, open, font, transition, date, texture, sound pack, wait for the day. Unsigned LEB128, so
//   a party with only a theme spends 1 byte, one with a date 4, a Custom one with a texture 5, with a sound pack past Sparkle 6.
//   scramble = XOR with an xorshift32 stream seeded from the party id and salt.
// JSON (v3): [partyName, hostPin, [game...], [guest...], style?, caption?]
//   style = 'rrggbbrrggbbrrggbb' + the emoji (custom theme only, see styleCode), 0 when only a caption follows
//   caption = the built-in Photo Booth's caption (left off when empty)
// JSON (v2, read only): [partyName, theme, hostPin, [game...], [guest...], date?, open?, style?, caption?]
//   date 'YYYY-MM-DD' or ''; open 1 or 0; style [bg, main, second, font, emoji] or 0
//   game  = [id, typeIndex, name, accessCode or 0, def]
//   guest = [name, KEY] or [name, KEY, {gameId: secret}]
// Text form: base41(container) + the version digit ('3', or '2' for an old code) as the last character.
// A personal invite link adds '/KEY' after the code (#/p/<code>/<KEY>); extractCode ignores it, inviteKey reads it.
import { routes } from '../routes.js';
import { compress, decompress } from '../core/compress.js';
import { toBase41, fromBase41, ALPHABET } from '../core/base41.js';
import { cleanStyle, defaultStyle, styleCode, styleFromCode } from './custom-theme.js';
import { CUSTOM_THEME, styleOf } from './theme.js';

const VERSION = 3;
const OLD_VERSION = 2;
const VERSIONS = new Set([String(OLD_VERSION), String(VERSION)]);

// The settings bits: [name, lowest bit, width]. The date is highest so a party without one stays short. All fit in 29 bits, so plain bit operators are safe.
// day = days since 2020-01-01 plus 1, 0 = no date (15 bits: through 2109). Never move a field; only add above bit 28.
const SETTINGS = [['theme', 0, 5], ['open', 5, 1], ['font', 6, 3], ['burst', 9, 5], ['day', 14, 15], ['texture', 29, 5], ['sound', 34, 3], ['wait', 37, 1]];
const DAY_MS = 86400000;
const EPOCH = Date.UTC(2020, 0, 1);
const LAST_DAY = 2 ** 15 - 1;
// Fixed table: never reorder, only append.
const TYPES = ['wordle', 'hunt', 'trivia', 'agent', 'elephant', 'checklist', 'slider', 'charades', 'scatter', 'bingo', 'draw', 'crossword', 'wordsearch', 'headbands', 'mixer', 'photobooth', 'santa', 'spy', 'werewolf', 'wheel', 'wyr']; // order is permanent: append only
const ID = 3;
const SALT = 2;
const HEADER = 1 + ID + SALT;
const CHECK = 2;
const FORMAT = 'deflate-raw';
const IMPORT_MARK = routes.importCode('');
const KEY_MARK = '/';
const INVITE_KEY = /^[A-Z0-9]{3,6}$/;
const CODE_CHARS = new Set(ALPHABET);

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

// Keys, PINs and access codes: trimmed and uppercased.
function norm(text) {
  return String(text ?? '').trim().toUpperCase();
}

// A party date is 'YYYY-MM-DD' (local calendar day) or '' for none.
export function isPartyDate(text) {
  return typeof text === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(text);
}

// Day number for the settings bits (0 for none or a date the code cannot hold).
function dayOf(date) {
  if (!isPartyDate(date)) return 0;
  const [y, m, d] = date.split('-').map(Number);
  const day = (Date.UTC(y, m - 1, d) - EPOCH) / DAY_MS + 1;
  return day >= 1 && day <= LAST_DAY && dateOf(day) === date ? day : 0;
}

function dateOf(day) {
  return day ? new Date(EPOCH + (day - 1) * DAY_MS).toISOString().slice(0, 10) : '';
}

// A real calendar day the party code can hold (2020-01-01 to 2109-09-18).
export function isCodableDate(text) {
  return dayOf(text) > 0;
}

export const FIRST_YEAR = 2020;
export const LAST_YEAR = Number(dateOf(LAST_DAY).slice(0, 4)) - 1;

// Plain arithmetic, not bitwise operators: the fields run past bit 31.
function packSettings(values) {
  let n = 0;
  for (const [name, at, width] of SETTINGS) n += ((values[name] ?? 0) % 2 ** width) * 2 ** at;
  return n;
}

function readSettings(n) {
  return Object.fromEntries(SETTINGS.map(([name, at, width]) => [name, Math.floor(n / 2 ** at) % 2 ** width]));
}

// Unsigned LEB128: 7 bits a byte, low first, the top bit set on every byte but the last.
function varint(n) {
  const out = [];
  do {
    const low = n % 128;
    n = Math.floor(n / 128);
    out.push(n ? low + 0x80 : low);
  } while (n);
  return out;
}

// -> [value, index after it]; throws on a run past the end or past 6 bytes.
function readVarint(bytes, at) {
  let n = 0;
  for (let shift = 0; shift < 42; shift += 7) {
    if (at >= bytes.length) break;
    const b = bytes[at++];
    n += (b & 0x7f) * 2 ** shift;
    if (!(b & 0x80)) return [n, at];
  }
  throw corrupt('bad settings');
}

export function newPartyId() {
  const bytes = new Uint8Array(ID);
  globalThis.crypto.getRandomValues(bytes);
  return [...bytes].map((n) => n.toString(16).padStart(2, '0')).join('');
}

function hereBase() {
  return `${globalThis.location?.origin ?? ''}${globalThis.location?.pathname ?? '/'}`;
}

export function partyUrl(code, base = hereBase()) {
  return `${base}${routes.importCode(code)}`;
}

// A guest's personal invite: opening it enters the party as that guest.
export function inviteUrl(code, key, base = hereBase()) {
  return `${base}${routes.invite(code, norm(key))}`;
}

// The text after '#/p/' (or the whole text), decoded and uppercased, split into [code, suffix]; null when undecodable.
function splitLink(text) {
  let s = String(text ?? '').trim();
  const at = s.lastIndexOf(IMPORT_MARK);
  if (at >= 0) s = s.slice(at + IMPORT_MARK.length);
  try {
    s = decodeURIComponent(s);
  } catch {
    return null;
  }
  s = s.trim().toUpperCase();
  const cut = s.indexOf(KEY_MARK);
  return cut >= 0 ? [s.slice(0, cut), s.slice(cut + 1)] : [s, ''];
}

// The guest key from an invite link (#/p/<code>/<KEY>), or null.
export function inviteKey(text) {
  const parts = splitLink(text);
  if (!parts || !extractCode(parts[0])) return null;
  const key = parts[1].replace(/\/+$/, '');
  return INVITE_KEY.test(key) ? key : null;
}

// Accepts a full URL or a bare code (any case, surrounding whitespace, an invite's /KEY suffix); returns the normalised code or null.
export function extractCode(text) {
  const parts = splitLink(text);
  if (!parts) return null;
  const s = parts[0];
  const body = s.length - 1;
  if (body < (HEADER / 2) * 3 || body % 3 === 1 || !VERSIONS.has(s[body])) return null;
  for (const c of s) if (!CODE_CHARS.has(c)) return null;
  return s;
}

function fnv16(bytes) {
  let h = 0x811c9dc5;
  for (const b of bytes) h = Math.imul(h ^ b, 0x01000193);
  return (h ^ (h >>> 16)) & 0xffff;
}

// XOR with a keystream; the same call scrambles and unscrambles.
function scramble(bytes, seedBytes) {
  let x = 0x9e3779b9;
  for (const b of seedBytes) x = Math.imul(x ^ b, 0x01000193) >>> 0;
  if (!x) x = 1;
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    out[i] = bytes[i] ^ (x >>> 24);
  }
  return out;
}

async function pack(value, settings) {
  const text = JSON.stringify(value);
  const raw = encoder.encode(text);
  const packed = await compress(text, FORMAT);
  const [flag, bytes] = packed.length < raw.length ? [1, packed] : [0, raw];
  const head = [...varint(settings), flag];
  const out = new Uint8Array(CHECK + head.length + bytes.length);
  out.set(head, CHECK);
  out.set(bytes, CHECK + head.length);
  const check = fnv16(out.subarray(CHECK));
  out[0] = check >> 8;
  out[1] = check & 0xff;
  return out;
}

// -> { settings (0 for a v2 code), value }.
async function unpack(payload, hasSettings) {
  if (payload.length < CHECK + 2) throw corrupt('truncated');
  const body = payload.subarray(CHECK);
  if (((payload[0] << 8) | payload[1]) !== fnv16(body)) throw corrupt('check failed');
  const [settings, at] = hasSettings ? readVarint(body, 0) : [0, 0];
  const flag = body[at];
  const bytes = body.subarray(at + 1);
  try {
    if (flag === 0) return { settings, value: JSON.parse(decoder.decode(bytes)) };
    if (flag === 1) return { settings, value: JSON.parse(await decompress(bytes, FORMAT)) };
  } catch {
    // fall through
  }
  throw corrupt('unreadable');
}

function fail(message) {
  throw new Error(`Cannot encode party: ${message}`);
}

function corrupt(why) {
  return new Error(`Party code is damaged or incomplete (${why})`);
}

function checkParty(party, hostPin) {
  if (!norm(hostPin)) fail('missing host PIN');
  if (!/^[0-9a-f]{6}$/.test(String(party.id))) fail(`party id must be 6 hex characters, got "${party.id}"`);
  if (party.date && !isCodableDate(party.date)) fail(`party date must be a real YYYY-MM-DD day from ${FIRST_YEAR} to ${LAST_YEAR}, got "${party.date}"`);
  if (!Number.isInteger(party.theme ?? 0) || (party.theme ?? 0) < 0 || (party.theme ?? 0) > 31) fail(`theme must be 0-31, got "${party.theme}"`);
  const gameIds = new Set();
  for (const g of party.games ?? []) {
    if (gameIds.has(g.id)) fail(`duplicate game id "${g.id}"`);
    gameIds.add(g.id);
    if (!TYPES.includes(g.type)) fail(`unknown game type "${g.type}"`);
    if (g.lock && (typeof g.lock !== 'string' || !norm(g.lock))) fail(`locked game "${g.id}" has no access code`);
  }
  const keys = new Set();
  for (const guest of party.guests ?? []) {
    const key = norm(guest.key);
    if (!key) fail(`guest "${guest.name}" has no key`);
    if (keys.has(key)) fail(`duplicate guest key "${key}"`);
    keys.add(key);
  }
}

export async function encodeParty(party, hostPin) {
  checkParty(party, hostPin);
  const custom = party.theme === CUSTOM_THEME ? cleanStyle(party.style) ?? defaultStyle() : null;
  const settings = packSettings({
    theme: party.theme ?? 0,
    open: party.open ? 1 : 0,
    font: custom?.font ?? 0,
    burst: custom?.burst ?? 0,
    day: dayOf(party.date),
    texture: custom?.texture ?? 0,
    sound: custom?.sound ?? 0,
    wait: party.wait && dayOf(party.date) ? 1 : 0,
  });
  const value = [
    party.name ?? '',
    norm(hostPin),
    (party.games ?? []).map((g) => [g.id, TYPES.indexOf(g.type), g.name ?? '', g.lock ? norm(g.lock) : 0, g.def ?? null]),
    (party.guests ?? []).map((g) => {
      const head = [g.name ?? '', norm(g.key)];
      return g.secrets && Object.keys(g.secrets).length ? [...head, g.secrets] : head;
    }),
  ];
  const caption = String(party.caption ?? '').trim();
  if (custom || caption) value.push(custom ? styleCode(custom) : 0);
  if (caption) value.push(caption);
  const head = new Uint8Array(HEADER);
  head[0] = VERSION;
  head.set(party.id.match(/../g).map((h) => parseInt(h, 16)), 1);
  globalThis.crypto.getRandomValues(head.subarray(1 + ID));
  const payload = scramble(await pack(value, settings), head.subarray(1));
  const out = new Uint8Array(HEADER + payload.length);
  out.set(head);
  out.set(payload, HEADER);
  return toBase41(out) + String(VERSION);
}

function isGame(g) {
  return Array.isArray(g) && g.length === 5 && typeof g[0] === 'string'
    && Number.isInteger(g[1]) && TYPES[g[1]] !== undefined && (g[3] === 0 || typeof g[3] === 'string');
}

function isGuest(g) {
  return Array.isArray(g) && typeof g[0] === 'string' && typeof g[1] === 'string'
    && (g[2] === undefined || (g[2] && typeof g[2] === 'object' && !Array.isArray(g[2])));
}

async function readCode(code) {
  const clean = extractCode(code);
  if (!clean) throw corrupt('not a party code');
  const bytes = fromBase41(clean.slice(0, -1));
  if (!bytes || bytes.length < HEADER) throw corrupt('bad characters');
  if (String(bytes[0]) !== clean.slice(-1)) throw corrupt(`unknown version ${bytes[0]}`);
  const version = bytes[0];
  const { settings, value: stored } = await unpack(scramble(bytes.subarray(HEADER), bytes.subarray(1, HEADER)), version !== OLD_VERSION);
  // A v3 list lines up with v2's (where index 1 was the theme) so both are checked and read alike.
  const value = version === OLD_VERSION || !Array.isArray(stored) ? stored : [stored[0], settings, ...stored.slice(1)];
  if (!Array.isArray(value) || typeof value[0] !== 'string' || typeof value[2] !== 'string'
    || !Array.isArray(value[3]) || !value[3].every(isGame) || !Array.isArray(value[4]) || !value[4].every(isGuest)) {
    throw corrupt('bad contents');
  }
  return {
    id: [...bytes.subarray(1, 1 + ID)].map((n) => n.toString(16).padStart(2, '0')).join(''),
    version,
    value,
  };
}

function readV3(value) {
  const s = readSettings(value[1]);
  return { theme: s.theme, date: dateOf(s.day), open: s.open === 1, font: s.font, burst: s.burst, texture: s.texture, sound: s.sound, wait: s.wait === 1 && s.day > 0, rawStyle: value[5], rawCaption: value[6] };
}

function readV2(value) {
  const [, theme, , , , rawDate, rawOpen, rawStyle, rawCaption] = value;
  return { theme, date: isPartyDate(rawDate) ? rawDate : '', open: rawOpen === 1, rawStyle, rawCaption };
}

// Same API as before the switch to one block: the async methods resolve null for a wrong key and never throw.
export async function openParty(code) {
  const { id, version, value } = await readCode(code);
  const [name, , pin, gameList, guestList] = value;
  const { theme, date, open, wait, rawStyle, rawCaption, font, burst, texture, sound } = version === OLD_VERSION ? readV2(value) : readV3(value);
  const caption = typeof rawCaption === 'string' ? rawCaption.trim() : '';
  const games = gameList.map(([gid, t, gname, lock, def]) => ({ id: gid, type: TYPES[t], name: gname, lock: lock || null, def: def ?? null }));
  const guests = guestList.map(([gname, key, secrets]) => ({ name: gname, key, secrets: secrets ?? {} }));
  const clone = (v) => JSON.parse(JSON.stringify(v));

  const themeIndex = Number.isInteger(theme) ? theme : 0;
  const style = themeIndex === CUSTOM_THEME ? styleOf(themeIndex, styleFromCode(rawStyle, font, burst, texture, sound)) : null;
  const party = {
    id,
    name,
    theme: themeIndex,
    date,
    caption,
    ...(open ? { open: true } : {}),
    ...(wait ? { wait: true } : {}),
    ...(style ? { style } : {}),
    games: games.map((g) => (g.lock ? { ...g, lock: true, def: null } : clone(g))),
    guests: [],
  };

  async function asGuest(guestKey) {
    const key = norm(guestKey);
    const guest = key && guests.find((g) => g.key === key);
    return guest ? clone(guest) : null;
  }

  async function unlockGame(gameId, accessCode) {
    const code = norm(accessCode);
    const game = games.find((g) => g.id === gameId);
    return game?.lock && code && game.lock === code ? clone(game.def) : null;
  }

  async function asHost(hostPin) {
    return norm(hostPin) && norm(hostPin) === pin ? { ...clone(party), games: clone(games), guests: clone(guests) } : null;
  }

  // Every guest's name (never keys): games suggest them, e.g. People Bingo's "Who?". [] for an open party.
  const names = guests.map((g) => g.name);
  return { party, names, asGuest, unlockGame, asHost };
}
