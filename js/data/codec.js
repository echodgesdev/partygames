// Packs a whole party into one short base-41 code (see CLAUDE.md "Codec").
//
// The whole party is ONE block, compressed together (small separately-locked pieces barely compress),
// then scrambled so the link is not readable text. Scrambling is not security: keys, the PIN and
// access codes are checked by the app, and someone who decodes the link on purpose can read it.
//
// Container: [version 2][party id x3][salt x2] then the scrambled payload.
// Payload: [check x2][flag 0 = raw UTF-8 JSON | 1 = deflate-raw of it][bytes], smaller wins.
//   check = 16-bit FNV-1a of flag + bytes; a damaged code fails it.
//   scramble = XOR with an xorshift32 stream seeded from the party id and salt.
// JSON: [partyName, theme, hostPin, [game...], [guest...], date?, open?, style?, caption?]
//   date 'YYYY-MM-DD' or '' (left off when empty and nothing follows); open = 1 for an open party, 0 when only later items follow
//   style = [bg, main, second, font, emoji] (custom theme only: 'rrggbb' colours, font index, the emoji joined into one string), 0 when only a caption follows
//   caption = the built-in Photo Booth's caption (left off when empty)
//   game  = [id, typeIndex, name, accessCode or 0, def]
//   guest = [name, KEY] or [name, KEY, {gameId: secret}]
// Text form: base41(container) + the version digit '2' as the last character.
// A personal invite link adds '/KEY' after the code (#/p/<code>/<KEY>); extractCode ignores it, inviteKey reads it.
import { routes } from '../routes.js';
import { compress, decompress } from '../core/compress.js';
import { toBase41, fromBase41, ALPHABET } from '../core/base41.js';
import { styleCode, styleFromCode } from './custom-theme.js';
import { CUSTOM_THEME, styleOf } from './theme.js';

const VERSION = 2;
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
  if (body < (HEADER / 2) * 3 || body % 3 === 1 || s[body] !== String(VERSION)) return null;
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

async function pack(value) {
  const text = JSON.stringify(value);
  const raw = encoder.encode(text);
  const packed = await compress(text, FORMAT);
  const [flag, bytes] = packed.length < raw.length ? [1, packed] : [0, raw];
  const out = new Uint8Array(CHECK + 1 + bytes.length);
  out[CHECK] = flag;
  out.set(bytes, CHECK + 1);
  const check = fnv16(out.subarray(CHECK));
  out[0] = check >> 8;
  out[1] = check & 0xff;
  return out;
}

async function unpack(payload) {
  if (payload.length < CHECK + 2) throw corrupt('truncated');
  const body = payload.subarray(CHECK);
  if (((payload[0] << 8) | payload[1]) !== fnv16(body)) throw corrupt('check failed');
  const bytes = body.subarray(1);
  try {
    if (body[0] === 0) return JSON.parse(decoder.decode(bytes));
    if (body[0] === 1) return JSON.parse(await decompress(bytes, FORMAT));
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
  if (party.date && !isPartyDate(party.date)) fail(`party date must be YYYY-MM-DD, got "${party.date}"`);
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
  const value = [
    party.name ?? '',
    party.theme ?? 0,
    norm(hostPin),
    (party.games ?? []).map((g) => [g.id, TYPES.indexOf(g.type), g.name ?? '', g.lock ? norm(g.lock) : 0, g.def ?? null]),
    (party.guests ?? []).map((g) => {
      const head = [g.name ?? '', norm(g.key)];
      return g.secrets && Object.keys(g.secrets).length ? [...head, g.secrets] : head;
    }),
  ];
  const style = party.theme === CUSTOM_THEME ? styleCode(party.style) : null;
  const caption = String(party.caption ?? '').trim();
  if (party.date || party.open || style || caption) value.push(party.date || '');
  if (party.open || style || caption) value.push(party.open ? 1 : 0);
  if (style || caption) value.push(style || 0);
  if (caption) value.push(caption);
  const head = new Uint8Array(HEADER);
  head[0] = VERSION;
  head.set(party.id.match(/../g).map((h) => parseInt(h, 16)), 1);
  globalThis.crypto.getRandomValues(head.subarray(1 + ID));
  const payload = scramble(await pack(value), head.subarray(1));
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
  if (bytes[0] !== VERSION) throw corrupt(`unknown version ${bytes[0]}`);
  const value = await unpack(scramble(bytes.subarray(HEADER), bytes.subarray(1, HEADER)));
  if (!Array.isArray(value) || typeof value[0] !== 'string' || typeof value[2] !== 'string'
    || !Array.isArray(value[3]) || !value[3].every(isGame) || !Array.isArray(value[4]) || !value[4].every(isGuest)) {
    throw corrupt('bad contents');
  }
  return {
    id: [...bytes.subarray(1, 1 + ID)].map((n) => n.toString(16).padStart(2, '0')).join(''),
    value,
  };
}

// Same API as before the switch to one block: the async methods resolve null for a wrong key and never throw.
export async function openParty(code) {
  const { id, value } = await readCode(code);
  const [name, theme, pin, gameList, guestList, rawDate, rawOpen, rawStyle, rawCaption] = value;
  const date = isPartyDate(rawDate) ? rawDate : '';
  const caption = typeof rawCaption === 'string' ? rawCaption.trim() : '';
  const games = gameList.map(([gid, t, gname, lock, def]) => ({ id: gid, type: TYPES[t], name: gname, lock: lock || null, def: def ?? null }));
  const guests = guestList.map(([gname, key, secrets]) => ({ name: gname, key, secrets: secrets ?? {} }));
  const clone = (v) => JSON.parse(JSON.stringify(v));

  const themeIndex = Number.isInteger(theme) ? theme : 0;
  const style = themeIndex === CUSTOM_THEME ? styleOf(themeIndex, styleFromCode(rawStyle)) : null;
  const party = {
    id,
    name,
    theme: themeIndex,
    date,
    caption,
    ...(rawOpen === 1 ? { open: true } : {}),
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

  return { party, asGuest, unlockGame, asHost };
}
