// Screen tests: drive the real app in a hidden same-origin iframe, click real buttons and read real text.
// Browser only (open /test/). Each test loads its own frame; any uncaught error in the frame fails the test.
import { eq, skipped, test } from './harness.js';
import { backupText } from '../js/data/backup.js';
import { todayKey } from '../js/components/parties-logic.js';
import { encodeParty, inviteUrl, newPartyId, openParty, partyUrl } from '../js/data/codec.js';
import { getDraft, getGuestKey, getHostPin, getLastPartyId, getPartyCode, getProgress, getStamps, listParties, putParty, removeParty, clearGuestKey, setGuestKey, setHostPin, setProgress, setUnlocked, setDraft } from '../js/data/party-store.js';
import { THEMES } from '../js/data/theme.js';
import { gameCtx } from '../js/data/session.js';
import { GAME_TYPES, boothGame, categoryOf, gameType } from '../js/games/index.js';
import { routes } from '../js/routes.js';
import { DEV_GAME_ID, GUESTS, SAMPLES, SECRETS } from '../dev/samples.js';

const WAIT_MS = 5000;
const POLL_MS = 20;
const SETTLE_MS = 80;
const PIN = 'HOST1';
const BASE = 'https://example.test/';
const PREFIX = 'party.';
const BOOTH = 'Photo Booth';
const PIC = 'data:image/jpeg;base64,AAAA';
// Game types the host can add (the Photo Booth is built into every party).
const ADDABLE = GAME_TYPES.filter((mod) => categoryOf(mod.type));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const clean = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();

function clearParties() {
  for (const store of [localStorage, sessionStorage]) {
    const keys = [];
    for (let i = 0; i < store.length; i++) {
      if (store.key(i).startsWith(PREFIX)) keys.push(store.key(i));
    }
    keys.forEach((key) => store.removeItem(key));
  }
}

// ---- the app in a frame ----

function createApp() {
  const errors = [];
  let frame = null;

  const doc = () => frame.contentDocument;
  const text = () => clean(doc().body.textContent);
  const query = (selector, root = doc()) => root.querySelector(selector);
  const all = (selector, root = doc()) => [...root.querySelectorAll(selector)];

  function checkErrors() {
    if (errors.length) throw new Error(`The app raised an error: ${errors[0]}`);
  }

  function watch(win) {
    win.addEventListener('error', (e) => errors.push(e.message || String(e.error)));
    win.addEventListener('unhandledrejection', (e) => errors.push(e.reason?.message ?? String(e.reason)));
    // Screens and games catch their own failures and log them, so a logged error fails the test too.
    const log = win.console.error.bind(win.console);
    win.console.error = (...args) => {
      errors.push(args.map((a) => a?.message ?? String(a)).join(' '));
      log(...args);
    };
  }

  async function waitFor(check, what, ms = WAIT_MS) {
    const end = Date.now() + ms;
    for (;;) {
      checkErrors();
      let value = null;
      try {
        value = check();
      } catch {
        value = null;
      }
      if (value) return value;
      if (Date.now() > end) throw new Error(`Timed out waiting for ${what}. The screen shows: "${text().slice(0, 240)}"`);
      await sleep(POLL_MS);
    }
  }

  async function open(hash = '#/') {
    if (frame) {
      frame.contentWindow.location.hash = hash;
      return;
    }
    frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;left:-9999px;top:0;width:390px;height:800px;border:0;';
    const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
    frame.src = `../index.html${hash}`;
    document.body.append(frame);
    await loaded;
    watch(frame.contentWindow);
    await waitFor(() => query('#app')?.children.length, 'the app to start');
  }

  function close() {
    frame?.remove();
    frame = null;
  }

  // Dialogs sit on top: when one is open, look only inside the newest one (the welcome splash fades away by itself).
  function scope() {
    const dialogs = all('dialog[open]:not(.splash)');
    return dialogs.length ? dialogs[dialogs.length - 1] : doc();
  }

  function label(el) {
    const title = el.classList.contains('card') ? query('.card-title', el) : null;
    return clean((title ?? el).textContent);
  }

  // A button, link, card or summary by its visible text (cards by their title), else by aria-label.
  function find(wanted) {
    const items = all('button, a, summary', scope()).filter((el) => !el.disabled);
    return items.find((el) => label(el) === wanted) ?? items.find((el) => el.getAttribute('aria-label') === wanted) ?? null;
  }

  async function click(wanted) {
    const el = await waitFor(() => find(wanted), `a button called "${wanted}"`);
    el.click();
  }

  function field(wanted) {
    const items = all('input, textarea, select', scope());
    return items.find((el) => el.getAttribute('aria-label') === wanted || el.placeholder === wanted) ?? null;
  }

  async function type(wanted, value) {
    const el = await waitFor(() => field(wanted), `a field called "${wanted}"`);
    el.value = value;
    el.dispatchEvent(new el.ownerDocument.defaultView.Event('input', { bubbles: true }));
    return el;
  }

  const waitText = (wanted) => waitFor(() => text().includes(wanted), `the text "${wanted}"`);
  const seeButton = (wanted) => waitFor(() => find(wanted), `a button called "${wanted}"`);
  const waitGone = (selector, what) => waitFor(() => !query(selector), what);
  const openDialogs = () => all('dialog[open]:not(.splash)');
  const back = () => waitFor(() => query('.hdr a'), 'the back link').then((link) => link.click());
  // The greeting on the entry splash (it closes itself after about 2 s, so check it right after entering).
  const splashLine = (check, what) => waitFor(() => {
    const line = query('.splash .splash-line')?.textContent ?? '';
    return typeof check === 'string' ? line === check : check(line);
  }, `the splash to say ${what ?? `"${check}"`}`);

  async function settle() {
    await sleep(SETTLE_MS);
    checkErrors();
  }

  // Replaces the frame's clipboard; returns a function giving the last copied text.
  function catchClipboard() {
    let copied = '';
    const clip = frame.contentWindow.navigator.clipboard;
    if (clip) clip.writeText = async (value) => { copied = value; };
    else Object.defineProperty(frame.contentWindow.navigator, 'clipboard', { value: { writeText: async (value) => { copied = value; } } });
    return () => copied || clean(query('dialog[open] textarea')?.value);
  }

  return { open, close, query, all, text, waitFor, waitText, waitGone, openDialogs, find, seeButton, click, type, field, back, splashLine, settle, checkErrors, catchClipboard };
}

function screenTest(name, fn) {
  test(`screens: ${name}`, async () => {
    clearParties();
    const app = createApp();
    try {
      await fn(app);
      await app.settle();
    } finally {
      app.close();
      clearParties();
    }
  });
}

// ---- parties ----

async function save(party, pin = PIN) {
  const code = await encodeParty(party, pin);
  putParty(party.id, code, party.name, party.date);
  return code;
}

function smallParty(name = 'Small Party') {
  return {
    id: newPartyId(),
    name,
    theme: 2,
    games: [
      { id: 'a', type: 'hunt', name: 'Hunt', lock: null, def: { i: ['Sock', 'Hat'] } },
      { id: 'b', type: 'trivia', name: 'Quiz', lock: 'QZ1', def: SAMPLES.trivia },
      { id: 'c', type: 'agent', name: 'Spy', lock: null, def: SAMPLES.agent },
    ],
    guests: [
      { name: 'Ann', key: 'AAA', secrets: { c: 'Wink twice' } },
      { name: 'Bob', key: 'BBB', secrets: {} },
    ],
  };
}

// Saves the built-in Photo Booth's progress as this phone would (a fake session: no theme is applied to the test page).
function saveBooth(party, state) {
  gameCtx({ id: party.id, party, guest: null, isHost: false }, boothGame(party)).save(state);
}

// A real (tiny) JPEG data URL, so the keepsake can be drawn from it.
function jpeg() {
  const board = document.createElement('canvas');
  board.width = 40;
  board.height = 30;
  const pen = board.getContext('2d');
  pen.fillStyle = '#d04060';
  pen.fillRect(0, 0, 40, 30);
  return board.toDataURL('image/jpeg', 0.8);
}

// One game of every type the host can add, each from its sample def. Trivia (requiresLock) gets the code TRV.
function everyGameParty() {
  const games = ADDABLE.map((mod, i) => {
    if (!SAMPLES[mod.type]) throw new Error(`dev/samples.js has no sample for "${mod.type}"`);
    return {
      id: String.fromCharCode(97 + i),
      type: mod.type,
      name: mod.label,
      lock: mod.requiresLock ? 'TRV' : null,
      def: SAMPLES[mod.type],
    };
  });
  const guests = GUESTS.map((g, i) => {
    const secrets = {};
    for (const game of games) {
      if (SECRETS[game.type]) secrets[game.id] = SECRETS[game.type][i];
      else if (game.type === 'agent') secrets[game.id] = g.secrets[DEV_GAME_ID];
    }
    return { name: g.name, key: g.key, secrets };
  });
  return { id: newPartyId(), name: 'Every Game', theme: 5, games, guests };
}

// ---- tests ----

function register() {
  screenTest('home: title, buttons and the storage tip', async (app) => {
    await app.open('#/');
    await app.waitText('Party Games');
    for (const wanted of ['Start A Party', 'Join A Party', 'My Parties', 'My Passport']) await app.seeButton(wanted);
    eq(app.find('Edit A Party'), null, 'Edit a party lives in the wizard now');
    await app.waitText('Games for your party, on every phone.');
    await app.click('More info');
    await app.waitFor(() => app.query('dialog.popover[open]')?.textContent.includes('this phone only'), 'the storage popover');
  });

  screenTest('home: coming up shows at most 3 upcoming parties, then More parties', async (app) => {
    const today = todayKey();
    const year = Number(today.slice(0, 4));
    const dated = [['Past One', `${year - 1}-01-02`], ['Soon', today], ['Later', `${year + 1}-03-04`], ['Much Later', `${year + 2}-05-06`], ['Undated', '']];
    for (const [name, date] of dated) await save({ ...smallParty(name), date });
    await app.open('#/');
    await app.waitText('Coming Up');
    await app.waitFor(() => app.all('.home-coming .card').length === 3, 'three party cards');
    eq(app.all('.home-coming .card-title').map((el) => el.textContent), ['Soon', 'Later', 'Much Later']);
    await app.click('More Parties');
    await app.waitText('Upcoming');
    await app.waitText('Past');
    eq(app.all('.parties-row .card-title').map((el) => el.textContent), ['Soon', 'Later', 'Much Later', 'Undated', 'Past One']);
    eq(app.find('My Parties'), null, 'no My parties link on My parties');
    await app.click('Remove Undated from this phone');
    await app.click('Remove');
    await app.waitFor(() => app.all('.parties-row').length === 4, 'the party to go');
    eq(listParties().some((x) => x.name === 'Undated'), false);
  });

  screenTest('header: only Back on the left, My Parties only on home, titles under the toolbar without emoji', async (app) => {
    const party = smallParty();
    await save(party);
    setGuestKey(party.id, 'AAA');
    const navLinks = () => app.all('.hdr a, .hdr button').filter((el) => ['Home', 'My Parties'].includes(el.getAttribute('aria-label')));
    const backHref = () => app.all('.hdr-nav a').map((el) => el.getAttribute('href'));
    await app.open('#/');
    await app.seeButton('Start A Party');
    eq(Boolean(app.find('My Parties')), true, 'My Parties on home');
    const screens = [
      [routes.join, 'Join A Party', routes.home],
      [routes.parties, 'My Parties', routes.home],
      [routes.passports, 'My Passport', routes.home],
      [routes.newParty, 'Start A Party', routes.home],
      [routes.party(party.id), party.name, routes.home],
      [routes.game(party.id, 'a'), 'Hunt', routes.party(party.id)],
      [routes.photos(party.id), BOOTH, routes.party(party.id)],
    ];
    for (const [hash, title, back] of screens) {
      await app.open(hash);
      await app.waitFor(() => app.query('.hdr-head .hdr-title')?.textContent === title || app.query('.hdr-head .hdr-title')?.getAttribute('aria-label') === title, `the ${title} title under the toolbar`);
      eq(navLinks().length, 0, `no Home or My Parties on ${hash}`);
      eq(backHref(), [back], `Back on ${hash}`);
      eq(app.query('.hdr .hdr-title'), null, `no title on the toolbar on ${hash}`);
    }
    eq(app.query('.game-hdr-icon'), null, 'no game emoji in the game title');
  });

  screenTest('my parties: empty state starts a party', async (app) => {
    await app.open(routes.parties);
    await app.waitText('No parties on this phone yet.');
    await app.click('Start A Party');
    await app.waitText('Party Name');
  });

  screenTest('join: junk shows an error, a real link opens the party', async (app) => {
    const party = smallParty();
    const code = await encodeParty(party, PIN);
    await app.open('#/');
    await app.click('Join A Party');
    await app.waitText('Join A Party');
    await app.type('https://.../#/p/...', 'hello there');
    await app.click('Join');
    await app.waitText('That is not a party link');
    eq(listParties().length, 0, 'junk saves nothing');

    await app.type('https://.../#/p/...', partyUrl(code, BASE));
    await app.click('Join');
    await app.waitText('Welcome to');
    await app.waitText(party.name);
    eq(listParties().map((p) => p.id), [party.id]);
    eq(Boolean(getPartyCode(party.id)), true);
  });

  screenTest('guest: welcome, wrong key, lobby, locked game', async (app) => {
    const party = smallParty();
    await save(party);
    await app.open(routes.party(party.id));
    await app.waitText('Welcome to');
    await app.waitText(party.name);
    for (const wanted of ["I'm A Guest", "I'm The Host", 'Go Home']) await app.seeButton(wanted);

    await app.click("I'm A Guest");
    await app.type('Your key', 'zzz');
    await app.waitText('That key is not right');
    await app.type('Your key', 'aaa');
    await app.splashLine('Welcome, Ann!');
    await app.seeButton('Party passport, 0 of 4 stamped');
    eq(app.query('.passport-hello'), null, 'no greeting in the lobby: it is on the splash');
    eq(app.all('.passport-slot').length, 0, 'no passport strip in the lobby body');
    await app.click('Party passport, 0 of 4 stamped');
    await app.waitFor(() => app.query('dialog.passport-modal[open]'), 'the passport sheet');
    await app.waitText('0/4');
    eq(app.query('dialog.passport-modal .modal-head .passport-title')?.textContent, 'Party Passport', 'the title row in the sheet header');
    eq(Boolean(app.query('dialog.passport-modal .passport-cover .party-logo')), true, 'the party logo on the cover');
    eq(app.all('.passport-stamp').length, party.games.length + 1, 'one stamp per game, plus the Photo Booth');
    eq(app.query('.passport-stamp:last-child')?.getAttribute('href'), routes.photos(party.id), 'the Photo Booth stamp opens the booth');
    eq(app.all('.passport-stamp.done').length, 0, 'no stamped stamps yet');
    app.query('dialog.passport-modal .modal-close').click();
    await app.waitGone('dialog.passport-modal[open]', 'the passport sheet to close');
    eq(app.all('.card').length, party.games.length, 'one card per game');
    for (const game of party.games) await app.seeButton(game.name);

    await app.click('Quiz');
    await app.waitText('Unlock Quiz');
    await app.type('Access code', 'zzz');
    await app.click('Unlock');
    await app.waitText('That code is not right');
    await app.type('Access code', 'qz1');
    await app.click('Unlock');
    await app.waitFor(() => app.query('.guest-game > *'), 'the Quiz screen');
  });

  screenTest('a party that waits for its day: guests get a countdown, the host gets the games', async (app) => {
    const [y, m, d] = todayKey().split('-').map(Number);
    const later = new Date(y, m - 1, d + 3);
    const date = `${later.getFullYear()}-${String(later.getMonth() + 1).padStart(2, '0')}-${String(later.getDate()).padStart(2, '0')}`;
    const party = { ...smallParty(), date, wait: true };
    await save(party);
    setGuestKey(party.id, 'AAA');
    await app.open(routes.party(party.id));
    await app.waitFor(() => app.query('.guest-wait'), 'the countdown');
    eq(app.all('.page .card').length, 0, 'no game cards before the day');
    eq(app.query('.guest-wait').textContent.includes('3 days to go'), true, 'the days to go');
    await app.open(routes.game(party.id, 'a'));
    await app.waitFor(() => app.query('.guest-wait'), 'a game link goes back to the countdown');

    const hosted = { ...party, id: newPartyId() };
    await save(hosted);
    setHostPin(hosted.id, PIN);
    await app.open(routes.party(hosted.id));
    await app.waitFor(() => app.query('.page .card'), 'the host sees the games');
    eq(Boolean(app.query('.guest-wait-note')), true, 'with a note that guests wait');
    eq(app.query('.guest-wait'), null, 'and no countdown');
  });

  screenTest('lobby: passport stamps played games; game screen sound toggle', async (app) => {
    const party = { ...smallParty(), date: todayKey() };
    await save(party);
    setGuestKey(party.id, 'AAA');
    setProgress(party.id, 'a', party.games[0].def, { c: [0, 1] }); // every item found: stamped with or without hunt.done
    await app.open(routes.party(party.id));
    await app.seeButton('Party passport, 1 of 4 stamped');
    eq(app.query('.passport-hello'), null, 'no greeting in the lobby');
    eq(app.all('.card.done').length, 1, 'one stamped card');
    eq(getStamps(party.id), ['a'], 'the stamp is remembered');
    await app.click('Party passport, 1 of 4 stamped');
    await app.waitText('1/4');
    eq(app.all('.passport-stamp.done').length, 1, 'one stamped stamp');
    eq(app.query('.passport-stamp.done')?.style.getPropertyValue('--pct'), '100', 'a stamped ring is full');
    app.query('dialog.passport-modal .modal-close').click();
    await app.waitGone('dialog.passport-modal[open]', 'the passport sheet to close');

    await app.click('Hunt');
    await app.waitFor(() => app.query('.guest-game > *'), 'the Hunt screen');
    await app.seeButton('Party passport, 1 of 4 stamped');
    await app.seeButton(BOOTH);
    await app.click('Sound off');
    await app.waitFor(() => app.find('Sound on')?.getAttribute('aria-pressed') === 'true', 'sound to turn on');
    await app.click('Sound on');
    await app.waitFor(() => app.find('Sound off')?.getAttribute('aria-pressed') === 'false', 'sound to turn off');
    await app.back();
    await app.waitFor(() => !app.query('.guest-game') && app.query('.card'), 'the lobby again');

    await app.click('Party passport, 1 of 4 stamped');
    await app.click('Reset Passport');
    await app.waitText('Reset Your Passport?');
    await app.click('Cancel');
    eq(getStamps(party.id), ['a'], 'cancel keeps the stamps');
    await app.click('Party passport, 1 of 4 stamped');
    await app.click('Reset Passport');
    await app.click('Reset Everything');
    await app.seeButton('Party passport, 0 of 4 stamped');
    eq(app.all('.card.done').length, 0, 'no stamped cards after the reset');
    eq(getProgress(party.id, 'a', party.games[0].def), null, 'game progress cleared');
    await app.waitFor(() => app.all('.card').length === party.games.length, 'the lobby after the reset');
    eq(getGuestKey(party.id), 'AAA', 'still signed in as the same guest');
  });

  screenTest('photo booth: the toolbar camera sparkles until the reel is full, for a guest and the host; never a lobby card', async (app) => {
    const party = smallParty();
    party.games.push({ id: 'pb', type: 'photobooth', name: 'Old Booth', lock: null, def: { c: 'Old caption' } }); // an old code's booth game
    await save(party);
    setGuestKey(party.id, 'BBB');
    await app.open(routes.party(party.id));
    await app.waitFor(() => app.query('.card'), "Bob's lobby");
    const camera = await app.waitFor(() => app.query(`.hdr-shared a[aria-label="${BOOTH}"]`), 'the Photo Booth button');
    eq(camera.classList.contains('sparkle'), true, 'it sparkles before the reel is full');
    eq(app.all('.card-title').some((el) => [BOOTH, 'Old Booth'].includes(el.textContent)), false, 'no Photo Booth card');
    eq(app.all('.card').length, party.games.length - 1, 'one card per listed game');
    await app.click(BOOTH);
    await app.waitFor(() => app.query('.guest-game .photobooth'), 'the Photo Booth screen');
    eq(app.query('.hdr-title')?.textContent, BOOTH);
    await app.seeButton('Party passport, 0 of 4 stamped');
    app.query('.hdr a').click();
    await app.waitFor(() => app.query('.card'), 'the lobby');

    saveBooth(party, { p: [PIC], r: 1 }); // the reel was filled once, then photos deleted
    clearGuestKey(party.id);
    setHostPin(party.id, PIN);
    app.close();
    await app.open(routes.party(party.id));
    await app.seeButton('Host Tools');
    const plain = await app.waitFor(() => app.query(`.hdr-shared a[aria-label="${BOOTH}"]`), 'the host Photo Booth button');
    eq([plain.classList.contains('sparkle'), plain.querySelectorAll('.hdr-glint').length], [false, 0], 'a plain icon once the reel was full');
    eq(app.query('.hdr .passport-btn')?.querySelectorAll('.hdr-glint').length, 2, 'then the passport sparkles');
    await app.seeButton('Party passport, 1 of 4 stamped');
    await app.click(BOOTH);
    await app.waitFor(() => app.query('.guest-game .photobooth'), 'the host Photo Booth screen');
    await app.open(routes.game(party.id, 'pb'));
    await app.waitFor(() => app.query('.guest-game .photobooth') && app.query('html').ownerDocument.defaultView.location.hash === routes.photos(party.id), 'the old booth link to land on the built-in booth');
  });

  screenTest('my passports: every joined party as a keepsake in its own theme, stamps are not links, View Prints pops up the strip', async (app) => {
    const played = { ...smallParty('Played Party'), date: '2026-01-02', caption: 'Best night ever' };
    const hosted = { ...smallParty('Hosted Party'), theme: 5, date: '2026-06-01' };
    const stranger = smallParty('Never Joined');
    for (const party of [played, hosted, stranger]) await save(party);
    setGuestKey(played.id, 'AAA');
    setProgress(played.id, 'a', played.games[0].def, { c: [0, 1] });
    saveBooth(played, { p: [jpeg()] });
    setHostPin(hosted.id, PIN);
    await app.open('#/');
    await app.click('My Passport');
    await app.waitFor(() => app.all('.passport-book').length === 2, 'two passports');
    eq(app.query('.hdr-head .hdr-title')?.textContent, 'My Passport');
    const books = app.all('.passport-book');
    eq(books.map((el) => el.getAttribute('aria-label')), ['1 of 2: Hosted Party', '2 of 2: Played Party'], 'newest party first, one per page; a party never joined is left out');
    const [host, book] = books;
    eq([host.dataset.theme, book.dataset.theme], [THEMES[hosted.theme].id, THEMES[played.theme].id], 'each in its own theme');
    eq(app.query('html').dataset.theme, THEMES[0].id, 'the page keeps the home theme');
    eq(getLastPartyId(), null, 'looking at passports is not visiting a party');
    eq(app.query('.passport-tagline', book)?.textContent, 'Best night ever', 'the tagline on the cover');
    eq(app.all('.passport-stamp', book).length, played.games.length + 1, 'one stamp per game, plus the Photo Booth');
    eq(app.all('.passport-stamp', book).every((el) => el.tagName === 'DIV'), true, 'stamps are not links');
    eq(app.all('a, button, [tabindex]', app.query('.passport-stamps', book)).length, 0, 'nothing to tap in the stamps');
    eq(app.all('.passport-stamp.done', book).some((el) => el.getAttribute('aria-label') === 'Hunt, stamped'), true, 'the played game is stamped');
    eq(app.find('Reset Passport'), null, 'no reset on a keepsake');
    eq([app.query('.passport-title', book), app.query('.passport-bar', book)], [null, null], 'no title row or progress bar on a keepsake: it fits one screen');
    eq(app.query('.swipe-count')?.textContent, '1 of 2', 'one passport per page');
    eq([host.inert, book.inert, app.query('.swipe-turn[aria-label="Previous passport"]').disabled], [false, true, true], 'only the page in view is live');
    await app.click('Next passport');
    await app.waitFor(() => app.query('.swipe-count')?.textContent === '2 of 2', 'the next page');
    eq([host.inert, book.inert, app.query('.swipe-turn[aria-label="Next passport"]').disabled], [true, false, true], 'turned to the second passport');
    eq(app.all('.swipe-dot-btn').map((el) => el.getAttribute('aria-current')), ['false', 'true'], 'the second dot is current');
    eq(app.query('img', book), null, 'the strip itself is not in the passport');
    const view = app.query('.passport-prints-btn');
    eq(view.disabled, false, 'View Prints is on for a party with booth photos');
    await app.click('View Prints');
    await app.waitFor(() => app.query('dialog.prints-modal[open] .prints-image[src^="blob:"]'), 'the strip pops up');
    await app.seeButton('Save Image');
    app.query('dialog.prints-modal .modal-close').click();
    await app.waitGone('dialog.prints-modal[open]', 'the pop-up to close');
    await app.click('Previous passport');
    await app.waitFor(() => app.query('.swipe-count')?.textContent === '1 of 2', 'back to the first page');
    eq(view.disabled, true, 'greyed out for a party without booth photos');
  });

  screenTest('my passports: empty when this phone joined no party', async (app) => {
    await save(smallParty('Not Mine'));
    await app.open(routes.passports);
    await app.waitText('No passports yet.');
    await app.seeButton('Join A Party');
  });

  screenTest('every game opens, as a guest and as the host', async (app) => {
    const party = everyGameParty();
    const trivia = party.games.find((g) => g.type === 'trivia');
    await save(party);

    async function openEach(asHost) {
      await app.open(routes.party(party.id));
      await app.waitFor(() => app.all('.card').length === party.games.length, 'the lobby');
      eq(Boolean(app.find('Host Tools')), asHost, asHost ? 'the host lobby' : 'the guest lobby');
      for (const game of party.games) {
        await app.click(game.name);
        await app.waitFor(() => app.query('.guest-game > *'), `the ${game.name} screen`);
        await app.settle();
        app.query('.hdr a').click();
        await app.waitFor(() => !app.query('.guest-game') && app.query('.card'), `the lobby after ${game.name}`);
      }
      await app.click(BOOTH);
      await app.waitFor(() => app.query('.guest-game .photobooth'), 'the Photo Booth screen');
      eq(app.query('.hdr-booth'), null, 'no camera button on the booth itself');
      await app.settle();
      app.query('.hdr a').click();
      await app.waitFor(() => !app.query('.guest-game') && app.query('.card'), 'the lobby after the Photo Booth');
    }

    setGuestKey(party.id, party.guests[0].key);
    if (trivia) setUnlocked(party.id, trivia.id, 'TRV');
    await openEach(false);

    clearGuestKey(party.id);
    setHostPin(party.id, PIN);
    app.close();
    await openEach(true);
  });

  screenTest('host: PIN, the ⋯ menu, guest list with invite QR, answer keys and QR code', async (app) => {
    const party = { ...smallParty(), date: '2026-12-19' };
    const code = await save(party);
    await app.open(routes.party(party.id));
    await app.click("I'm The Host");
    await app.type('Host PIN', '0000');
    await app.click('Enter');
    await app.waitText('That PIN is not right');
    await app.type('Host PIN', 'host1');
    await app.click('Enter');
    await app.splashLine((line) => line.includes('host'), 'a greeting for the host');
    await app.seeButton('Host Tools');
    eq(app.all('.page a, .page button').some((el) => el.textContent.trim() === 'Host Tools'), false, 'no Host tools button in the lobby');
    eq(app.all('.host-dock .host-dock-label').map((el) => el.textContent), ['Guest List', 'TV Mode', 'Host Tools'], 'the host bar at the bottom');
    eq(app.query('.hdr-tools'), null, 'no host pill in the lobby toolbar');
    eq(app.all('.hdr-shared > *').map((el) => el.getAttribute('aria-label')).slice(-2), ['Show party QR code', 'Sound off'], 'the sound toggle right after the QR code');
    eq(app.all('.hdr-nav a').map((el) => [el.getAttribute('aria-label'), el.getAttribute('href')]), [['Back', routes.home]], 'only Back, to home, on the left');

    app.query('.host-dock a[href$="/tv"]').click();
    await app.waitFor(() => app.query('.tv-exit'), 'TV Mode');
    eq(app.query('.tv-exit').getAttribute('href'), routes.party(party.id), 'Exit TV Mode goes back to the lobby');
    app.query('.tv-exit').click();
    await app.waitFor(() => app.query('.host-dock') && app.query('.card'), 'the host lobby again');

    await app.click('Host Tools');
    await app.waitFor(() => app.query('dialog.host-menu-modal[open]'), 'the host tools menu');
    for (const item of ['Edit Party', 'Guest List', 'Answer Keys & Access Codes', 'QR Code & Print', 'Print Host Pack', 'Leave Host Mode']) await app.seeButton(item);
    await app.click('Guest List');
    await app.waitText('AAA');
    await app.waitText('BBB');
    await app.waitFor(() => app.openDialogs().length === 0, 'the menu to close (it slides away first)');

    const hideIcon = () => app.find('Hide Keys').querySelector('.fa path').getAttribute('d');
    const eyeOpen = hideIcon();
    eq(app.find('Hide Keys').getAttribute('aria-pressed'), 'false', 'Hide Keys starts off');
    await app.click('Hide Keys');
    await app.waitFor(() => app.find('Hide Keys').getAttribute('aria-pressed') === 'true', 'keys hidden');
    eq([hideIcon() !== eyeOpen, app.query('.host-guest-list').textContent.includes('AAA')], [true, false], 'icon swaps, keys masked');
    await app.click('Hide Keys');
    await app.waitText('AAA');

    const copied = app.catchClipboard();
    await app.click("Show Ann's key and invite QR");
    await app.waitFor(() => app.query('dialog.host-guest-modal[open] .qr-box svg'), 'the invite QR on the guest card');
    eq(app.query('dialog[open] .host-guest-key').textContent, 'AAA', 'the big key under the QR');
    await app.click('Copy Invite');
    await app.waitFor(() => copied().startsWith('Hi Ann! Here are the games for Small Party (Sat 19 Dec). Tap to join: '), 'the invite message');
    eq(copied().endsWith(inviteUrl(code, 'AAA', new URL('../index.html', location.href).href)), true, "Ann's own invite link");
    eq(copied().includes('Your key'), false, 'no key to type');
    app.query('dialog[open] .modal-close').click();
    await app.back();

    await app.click('Show party QR code');
    await app.waitText('Share This Party');
    await app.click('Copy Link');
    await app.waitFor(() => copied().startsWith("You're invited to Small Party (Sat 19 Dec)! "), 'the party message');
    eq(copied().includes('Ask the host for your own guest key, then tap to join: '), true);
    app.query('dialog[open] .modal-close').click();

    await app.click('Host Tools');
    await app.click('Answer Keys & Access Codes');
    await app.waitText(PIN);
    await app.waitText('QZ1');
    for (const row of app.all('details')) row.open = true;
    await app.waitFor(() => app.all('.host-key-body').length === party.games.length, 'every answer key to open');
    await app.back();

    await app.click('Host Tools');
    await app.click('QR Code & Print');
    await app.waitFor(() => /\d+% full/.test(app.query('.meter')?.textContent ?? ''), 'the "% full" meter');
    await app.waitFor(() => app.query('.qr-sheet svg'), 'the QR code picture');

    await app.open(routes.host(party.id));
    await app.click('Leave Host Mode');
    await app.click('Leave');
    await app.waitText("I'm A Guest");
    eq(getHostPin(party.id), null, 'host mode left');
  });

  screenTest('invite: a /KEY link enters the party as that guest', async (app) => {
    const party = smallParty();
    const code = await encodeParty(party, PIN);
    await app.open(routes.invite(code, 'bbb'));
    await app.splashLine('Welcome, Bob!');
    eq(getGuestKey(party.id), 'BBB');
    eq(listParties().map((p) => p.id), [party.id]);
    eq(inviteUrl(code, 'bbb', BASE), `${BASE}#/p/${code}/BBB`);
  });

  screenTest('open party: one Let\'s play button, a first name, no plus-one, seeded key', async (app) => {
    const party = { ...smallParty('Open Party'), open: true, guests: [], games: smallParty().games.filter((g) => g.type !== 'agent') };
    await save(party);
    await app.open(routes.party(party.id));
    await app.waitText('Anyone with the link can play');
    eq(app.find("I'm A Guest"), null, 'no key entry');
    eq(app.find("I'm A Plus-One"), null, 'no plus-one');
    await app.seeButton("I'm The Host");
    await app.type('Your first name', 'Monica');
    await app.click("Let's Play");
    await app.splashLine('Welcome, Monica!');
    eq(/^[0-9][A-Z0-9]{3}$/.test(getGuestKey(party.id) ?? ''), true, 'a per-phone key');
    await app.click('Quiz');
    await app.type('Access code', 'qz1');
    await app.click('Unlock');
    await app.waitFor(() => app.query('.guest-game > *'), 'the Quiz screen');
    await app.back();
    await app.click('Show party QR code');
    await app.waitText('Anyone with the link can play.');
  });

  screenTest('host: every game shows an answer key row', async (app) => {
    const party = everyGameParty();
    await save(party);
    setHostPin(party.id, PIN);
    await app.open(routes.hostKeys(party.id));
    await app.waitText('Answer Keys & Access Codes');
    await app.waitText('TRV');
    const rows = app.all('details');
    eq(rows.length, party.games.length, 'one row per game');
    for (const row of rows) row.open = true;
    await app.waitFor(() => app.all('.host-key-body').length === party.games.length, 'every answer key to open');
    await app.waitFor(() => app.all('.host-key-body').every((b) => b.textContent.trim()), 'every answer key to have text');
  });

  screenTest('wizard: start a party, add a game, finish on the QR page', async (app) => {
    const hunt = gameType('hunt');
    await app.open('#/');
    await app.click('Start A Party');
    await app.type('Party name', 'Wizard Party');
    await app.type('Party date', '2030-05-04');
    await app.type('Party tagline', 'Cheers!');
    await app.click('Next');

    await app.click(THEMES[2].name);
    await app.click('Next');

    await app.type('Guest name', 'Zed');
    await app.click('Add guest');
    await app.waitText('1 guest');
    await app.click('Next');

    await app.click('Add A Game');
    await app.waitText('Pick A Game');
    await app.click(hunt.label);
    await app.waitText(`New ${hunt.label}`);
    await app.type('Something to find', 'Sock');
    await app.click('Save');
    await app.waitGone('dialog[open]', 'the game form to close');
    await app.waitText('1 game');
    await app.click('Next');

    await app.type('Host PIN', 'wiz1');
    await app.click('Finish');
    await app.waitText('Party saved');
    await app.waitFor(() => /\d+% full/.test(app.query('.meter')?.textContent ?? ''), 'the "% full" meter');
    await app.waitFor(() => app.query('.qr-sheet svg'), 'the QR code picture');
    eq(listParties().map((p) => ({ name: p.name, date: p.date })), [{ name: 'Wizard Party', date: '2030-05-04' }]);
    eq((await openParty(getPartyCode(listParties()[0].id))).party.caption, 'Cheers!', 'the caption is in the code');
    await app.click('Go To Your Games');
    await app.waitFor(() => app.query('.host-dock') && app.query('.card'), 'the lobby with the games');
  });

  screenTest('wizard: a custom theme with picked colours, font and emoji dresses the lobby', async (app) => {
    const hunt = gameType('hunt');
    await app.open('#/');
    await app.click('Start A Party');
    await app.type('Party name', 'Dream Party');
    await app.click('Next');
    await app.click('Custom');
    await app.waitFor(() => app.field('Background'), 'the style builder');
    const bg = await app.type('Background', '#fff3e0');
    bg.dispatchEvent(new bg.ownerDocument.defaultView.Event('change', { bubbles: true }));
    await app.click('Classic');
    await app.type('Type or paste emoji', 'x🦄');
    await app.seeButton('Remove 🦄');
    const html = app.query('html');
    await app.waitFor(() => html.dataset.theme === 'custom' && html.style.getPropertyValue('--bg') === '#fff3e0', 'the page to take the picked background');
    eq(app.find('Classic').getAttribute('aria-checked'), 'true', 'Classic is chosen');
    await app.click('Next');

    await app.click('Next');
    await app.click('Add A Game');
    await app.waitText('Pick A Game');
    await app.click(hunt.label);
    await app.waitText(`New ${hunt.label}`);
    await app.type('Something to find', 'Sock');
    await app.click('Save');
    await app.waitGone('dialog[open]', 'the game form to close');
    await app.click('Next');
    await app.type('Host PIN', 'dream');
    await app.click('Finish');
    await app.waitText('Party saved');

    const [saved] = listParties();
    await app.open(routes.party(saved.id));
    await app.waitFor(() => app.query('.party-logo')?.textContent.includes('Dream Party'), 'the lobby logo');
    eq(html.dataset.theme, 'custom');
    eq(html.style.getPropertyValue('--bg'), '#fff3e0');
    eq(app.query('.party-logo').textContent.includes('🦄'), true, 'the emoji dress the logo');
  });

  screenTest('wizard: switching to Open warns, removes guest-only games and guests; the picker greys them out', async (app) => {
    const party = smallParty('Switch Party');
    party.guests = [...party.guests, { name: 'Cy', key: 'CCC', secrets: {} }];
    setDraft({ party, pin: '', editing: false, step: 'guests' });
    await app.open(routes.newParty);
    await app.waitText('3 guests');
    await app.click('Open Party');
    await app.waitText('Spy needs a guest list and will be removed. Your 3 guests will be removed too.');
    await app.click('Cancel');
    await app.waitGone('dialog[open]', 'the warning to close');
    await app.waitFor(() => app.find('Guest List')?.getAttribute('aria-pressed') === 'true', 'cancel to keep Guest list');
    eq(app.query('.wizard-open-note').hidden, true);

    await app.click('Open Party');
    await app.click('Switch');
    await app.waitFor(() => !app.query('.wizard-open-note').hidden, 'the open party note');
    await app.waitText('Anyone with the link can play; no keys.');
    await app.click('Next');
    await app.waitText('2 games');
    await app.click('Add A Game');
    await app.waitText('Pick A Game');
    const agent = app.all('dialog[open] .card').find((el) => el.textContent.includes(gameType('agent').label));
    eq([agent.disabled, agent.textContent.includes('Needs A Guest List')], [true, true], 'guest-only games are greyed out');
    app.query('dialog[open] .modal-close').click();
    await app.settle();
    eq(getDraft().party.open, true, 'the draft is open');
    eq(getDraft().party.guests, []);
  });

  screenTest('wizard: the Party Setup step links to Edit a party', async (app) => {
    await app.open(routes.newParty);
    await app.waitText('Already made one?');
    await app.click('Edit A Party');
    await app.seeButton('Open Party');
  });

  screenTest('wizard: the add-game form opens for every game type', async (app) => {
    setDraft({ party: { id: newPartyId(), name: 'Draft', theme: 0, games: [], guests: [] }, pin: '', editing: false, step: 'games' });
    await app.open('#/new');
    await app.waitText('0 games');
    await app.click('Add A Game');
    await app.waitText('Pick A Game');
    eq(app.all('dialog[open] .card-title').some((el) => el.textContent === BOOTH), false, 'the built-in Photo Booth is not in the picker');
    app.query('dialog[open] .modal-close').click();
    await app.waitGone('dialog[open]', 'the picker to close');
    for (const mod of ADDABLE) {
      await app.click('Add A Game');
      await app.waitText('Pick A Game');
      await app.click(mod.label);
      const form = await app.waitFor(() => app.query('dialog.wizard-form-modal[open]'), `the ${mod.label} form`);
      await app.waitFor(() => form.textContent.includes(`New ${mod.label}`), `the ${mod.label} form title`);
      await app.waitFor(() => app.query('.wizard-game-editor > *', form), `the ${mod.label} editor`);
      await app.settle();
      await app.click('Cancel');
      await app.waitGone('dialog[open]', `the ${mod.label} form to close`);
    }
    await app.waitText('0 games');
  });

  screenTest('backup: the button shows, and pasting a backup into Join restores both parties', async (app) => {
    const one = smallParty('Party One');
    const two = smallParty('Party Two');
    const entries = [];
    for (const [party, pin] of [[one, PIN], [two, '']]) {
      const code = await save(party);
      entries.push({ name: party.name, url: partyUrl(code, BASE), pin });
    }
    await app.open(routes.parties);
    await app.seeButton('Back Up My Parties');
    await app.waitText('Party One');
    await app.waitText('Party Two');

    removeParty(one.id);
    removeParty(two.id);
    eq(listParties().length, 0);
    await app.open(routes.join);
    await app.waitText('Join A Party');
    await app.type('https://.../#/p/...', backupText(entries, '1 Jan 2030'));
    await app.click('Join');
    await app.waitFor(() => app.all('.home-coming .card').length === 2, 'both parties on the home screen');
    eq(listParties().map((p) => p.name).sort(), ['Party One', 'Party Two']);
  });
}

if (!globalThis.document) skipped('screens', 'browser only');
else register();
