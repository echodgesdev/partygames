import { eq, test } from './harness.js';
import { GAME_TYPES, gameType } from '../js/games/index.js';
import { resultSlot } from '../js/ui/game-kit.js';

// The rules in docs/game-feel.md that a machine can check. Source checks run under Node only.

// Games with no passport ring: one-shot reveals and host tools.
const NO_PROGRESS = ['agent', 'santa', 'spy', 'werewolf', 'wheel', 'elephant', 'draw'];
// setInterval drives an animation here, not a countdown (countdowns use turnTimer).
const INTERVAL_OK = {
  scatter: 'the letter flicker before a letter lands',
};
// Games that call celebrate() themselves: a win in the middle of a game, not an end card (end cards celebrate through resultSlot).
const CELEBRATE_OK = {
  bingo: 'a bingo line or a full card',
  werewolf: 'a team win on the host screen',
  photobooth: 'the reel is full',
  'photobooth-share': 'a print saved or shared',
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

test("game feel: a win is resultSlot or celebrate, never feel('win')", async () => {
  if (globalThis.document) return;
  eq(failing(await gameScreens(), (s) => /feel\(\s*['"]win['"]\s*\)/.test(s)), []);
});

test('game feel: every end card goes through resultSlot', async () => {
  if (globalThis.document) return;
  eq(failing(await gameScreens(), (s) => /\b(?:endGame|resultCard)\(/.test(s)), []);
});

test('game feel: only the listed games call celebrate() themselves', async () => {
  if (globalThis.document) return;
  const files = await gameScreens();
  eq(failing(files, (s, name) => !CELEBRATE_OK[name] && /\bcelebrate\(/.test(s)), [], 'celebrate() in games');
  eq(Object.keys(CELEBRATE_OK).filter((name) => !/\bcelebrate\(/.test(files[name] ?? '')), [], 'exceptions no longer needed');
});

test('game feel: resultSlot builds the card once and celebrates once', async () => {
  if (!globalThis.document) return;
  const host = document.createElement('div');
  const anchor = document.createElement('div');
  host.append(anchor);
  document.body.append(host);
  const layers = [];
  const watch = new MutationObserver((records) => {
    for (const r of records) for (const node of r.addedNodes) if (node.classList?.contains('confetti')) layers.push(node);
  });
  watch.observe(document.body, { childList: true });
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
  try {
    const opened = resultSlot(anchor, {});
    opened.show({ win: true, title: 'Solved!' }); // a game that opens finished: no confetti
    await tick();
    eq(layers.length, 0, 'no confetti while opening');
    opened.clear();

    const slot = resultSlot(anchor, { lobbyHref: '#/party/abc123' });
    await tick();
    const card = slot.show({ title: 'Nice', stats: [{ label: 'Moves', value: 3 }], share: { title: 'T', text: 'x' } });
    slot.show({ title: 'Nice', stats: [{ label: 'Moves', value: 4 }], share: { title: 'T', text: 'y' } });
    eq(host.querySelectorAll('.result-card').length, 1, 'one card after two shows');
    eq(slot.show({ win: true, title: 'Solved!', stats: [{ label: 'Moves', value: 5 }] }), card, 'the same card');
    slot.show({ win: true, title: 'Solved!', stats: [{ label: 'Moves', value: 6 }] });
    await tick();
    eq(card.querySelector('.result-value').textContent, '6', 'stats update in place');
    eq(card.querySelector('.result-title').textContent, 'Solved!', 'the title updates in place');
    const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) eq(layers.length, 1, 'celebrates once when win first turns true');
    const more = card.querySelector('a.btn.primary');
    eq(more?.textContent, 'More Games', 'a primary More Games link');
    eq(more?.getAttribute('href'), '#/party/abc123', 'to the lobby');
    eq(card.querySelectorAll('.btn.primary').length, 1, 'Share is not primary next to it');
    slot.clear();
    eq(host.querySelector('.result-card'), null, 'clear removes the card');
  } finally {
    watch.disconnect();
    layers.forEach((node) => node.remove());
    host.remove();
  }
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
  eq(failing(files, (s) => /\bturnTimer\(/.test(s) && !/\b(?:paintTension|turnClock)\(/.test(s)), [], 'turnTimer without paintTension');
});

test('game feel: every game announces results through liveRegion and keeps its words in STR', async () => {
  if (globalThis.document) return;
  const files = await gameScreens();
  const types = GAME_TYPES.map((m) => m.type);
  // A game built on a shared screen (check-game.js, secret-screen.js) announces through that screen.
  const announces = (t) => [t, ...[...(files[t] ?? '').matchAll(/from '\.\/([\w-]+)\.js'/g)].map((m) => m[1])]
    .some((name) => /\bliveRegion\(/.test(files[name] ?? ''));
  eq(types.filter((t) => !announces(t)), [], 'no liveRegion');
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
