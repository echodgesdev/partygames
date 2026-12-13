import { eq, test } from './harness.js';
import { GAME_TYPES, gameType } from '../js/games/index.js';

// The rules in docs/game-feel.md that a machine can check. Source checks run under Node only.

// Games with no passport ring: one-shot reveals and host tools.
const NO_PROGRESS = ['agent', 'santa', 'spy', 'werewolf', 'wheel', 'elephant', 'draw'];
// setInterval drives an animation here, not a countdown (countdowns use turnTimer).
const INTERVAL_OK = {
  scatter: 'the letter flicker before a letter lands',
  slider: 'the stopwatch counts up while solving',
};
const RAW_COLOUR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/;
const DIALOG = /(?<![\w.])(?:confirm|alert|prompt)\(/;

async function sources(dir, ext) {
  const { readdir, readFile } = await import('node:fs/promises');
  const root = new URL(`../${dir}/`, import.meta.url);
  const out = {};
  for (const name of await readdir(root)) {
    if (name.endsWith(ext)) out[name.slice(0, -ext.length)] = await readFile(new URL(name, root), 'utf8');
  }
  return out;
}

async function gameScreens() {
  const all = await sources('js/games', '.js');
  return Object.fromEntries(Object.entries(all).filter(([name]) => !name.endsWith('-logic') && name !== 'index'));
}

function failing(files, broken) {
  return Object.entries(files).filter(([name, source]) => broken(source, name)).map(([name]) => name);
}

test('game feel: games use feel() only, never haptic or playSound', async () => {
  if (globalThis.document) return;
  eq(failing(await gameScreens(), (s) => /\b(?:haptic|playSound)\(|core\/sound\.js/.test(s)), []);
});

test("game feel: a win is endGame or celebrate, never feel('win')", async () => {
  if (globalThis.document) return;
  eq(failing(await gameScreens(), (s) => /feel\(\s*['"]win['"]\s*\)/.test(s)), []);
});

test('game feel: a charades or headbands turn gets feel(good), not confetti', async () => {
  if (globalThis.document) return;
  const all = await sources('js/games', '.js');
  eq(/\bcelebrate\b/.test(all['word-turns']), false, 'word-turns.js uses celebrate');
});

test('game feel: countdowns use turnTimer, not setInterval', async () => {
  if (globalThis.document) return;
  const files = await gameScreens();
  eq(failing(files, (s, name) => !INTERVAL_OK[name] && /\bsetInterval\(/.test(s)), [], 'setInterval in games');
  eq(Object.keys(INTERVAL_OK).filter((name) => !/\bsetInterval\(/.test(files[name] ?? '')), [], 'exceptions no longer needed');
  eq(failing(files, (s) => /\bturnTimer\(/.test(s) && !/\bpaintTension\(/.test(s)), [], 'turnTimer without paintTension');
});

test('game feel: every game announces results through liveRegion and keeps its words in STR', async () => {
  if (globalThis.document) return;
  const files = await gameScreens();
  const types = GAME_TYPES.map((m) => m.type);
  eq(types.filter((t) => !/\bliveRegion\(/.test(files[t] ?? '')), [], 'no liveRegion');
  eq(types.filter((t) => !/^const STR = /m.test(files[t] ?? '')), [], 'no STR');
});

test('game feel: no browser confirm/alert/prompt in games', async () => {
  if (globalThis.document) return;
  eq(failing(await gameScreens(), (s) => DIALOG.test(s)), []);
});

test('game feel: game CSS uses colour tokens only', async () => {
  if (globalThis.document) return;
  eq(failing(await sources('css/games', '.css'), (s) => RAW_COLOUR.test(s)), []);
});

test('game feel: every game but one-shot reveals and host tools has a passport ring', () => {
  const missing = GAME_TYPES.filter((m) => !NO_PROGRESS.includes(m.type) && typeof m.progress !== 'function');
  eq(missing.map((m) => m.type), []);
  eq(NO_PROGRESS.filter((type) => typeof gameType(type).progress === 'function'), [], 'listed as having no ring but has one');
});
