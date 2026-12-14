import { report, test } from './harness.js';

const PREFIX = 'party.';
const KEPT_KEY = 'partytest.kept'; // outside party.* so the tests never touch it

// The tests wipe party.* storage. Set this origin's real parties aside first and put them back after,
// so running /test/ on the dev server never loses a party you made there. The set-aside copy is also
// written to localStorage, so a run that is interrupted (the tab reloads or navigates away) gives the
// parties back at the start of the next run instead of losing them.
function partyEntries() {
  const entries = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key.startsWith(PREFIX)) entries.push([key, localStorage.getItem(key)]);
  }
  return entries;
}

function clearParties() {
  for (const [key] of partyEntries()) localStorage.removeItem(key);
}

function restoreKept(entries) {
  clearParties();
  for (const [key, value] of entries) localStorage.setItem(key, value);
  localStorage.removeItem(KEPT_KEY);
}

const leftover = localStorage.getItem(KEPT_KEY);
if (leftover) restoreKept(JSON.parse(leftover));
const kept = partyEntries();
localStorage.setItem(KEPT_KEY, JSON.stringify(kept));
clearParties();

// Browser runner (open /test/). node test/run-node.mjs finds test files by itself; list them here too.
const files = [
  './backup.test.js',
  './base41.test.js',
  './codec.test.js',
  './compress.test.js',
  './custom-theme.test.js',
  './games.test.js',
  './invite.test.js',
  './home-news.test.js',
  './free-space.test.js',
  './juice.test.js',
  './layers.test.js',
  './list-editor.test.js',
  './math.test.js',
  './time.test.js',
  './game-feel.test.js',
  './install.test.js',
  './tv.test.js',
  './party-templates.test.js',
  './quickplay-logic.test.js',
  './quickplay.test.js',
  './feel.test.js',
  './party-logo.test.js',
  './packs.test.js',
  './parties-logic.test.js',
  './passport.test.js',
  './qr.test.js',
  './routes.test.js',
  './runner.test.js',
  './screens.test.js',
  './session.test.js',
  './store.test.js',
  './sw.test.js',
  './theme.test.js',
  './turn-timer.test.js',
  './wizard-logic.test.js',
  './games/agent.test.js',
  './games/bingo.test.js',
  './games/charades.test.js',
  './games/checklist.test.js',
  './games/crossword.test.js',
  './games/draw.test.js',
  './games/elephant.test.js',
  './games/headbands.test.js',
  './games/word-turns.test.js',
  './games/hunt.test.js',
  './games/mixer.test.js',
  './games/photobooth.test.js',
  './games/progress.test.js',
  './games/santa.test.js',
  './games/scatter.test.js',
  './games/slider.test.js',
  './games/spy.test.js',
  './games/trivia.test.js',
  './games/werewolf.test.js',
  './games/wheel.test.js',
  './games/wordle.test.js',
  './games/wordsearch.test.js',
  './games/wyr.test.js',
];

for (const file of files) {
  try {
    await import(file);
  } catch (err) {
    test(`load ${file}`, () => { throw err; });
  }
}

try {
  await report(document.getElementById('out'));
} finally {
  restoreKept(kept);
}
