# Party Games: contributor guide

Read this first. Match what is here rather than inventing new patterns.

| Doc | Holds |
|---|---|
| This file | Day-to-day contracts: data shapes, APIs, routes, rules |
| [docs/architecture.md](docs/architecture.md) | Structure: layers, where new code goes, what is engine vs app, the path to a shared engine |
| [docs/game-feel.md](docs/game-feel.md) | How every game should feel: moments, timing, shapes, end screens, words; the checklist for a new game |
| [README.md](README.md) | Host instructions, publishing, credits |
| [docs/review/2026-12/](docs/review/2026-12/) | The December 2026 review: the plan and the UX, JS and CSS findings still being worked through |

A mobile-first, serverless party-game site for GitHub Pages. A host builds a party in a wizard; the whole party is packed into one URL (`#/p/<code>`) and printed as one QR code. Guests scan it, type a 3-character key (or nothing, in an open party), and play. Nothing leaves the phone.

## Stack

- Vanilla ES modules, no build step, no dependencies, no npm install. The browser loads files as-is.
- `package.json` exists only to tell Node the `.js` files are ES modules (`"type": "module"`). Never add dependencies or scripts to it.
- Offline PWA. No network, no CDN, no downloads. The only network use is the service worker fetching the app's own files and the host-supplied slider picture URLs (shown to guests as images).
- Must run over http(s), not `file://`. Use `node dev/serve.mjs`.

## How to run

| What | Command / URL |
|---|---|
| Dev server | `node dev/serve.mjs` → http://localhost:8123/ (`PORT` env to change; `Cache-Control: no-store`). Or the `party` entry in `.claude/launch.json`. |
| Tests (Node 18) | `node test/run-node.mjs` (finds `test/**/*.test.js` itself, exits non-zero on failure) |
| Tests (browser) | http://127.0.0.1:8123/test/ (same server; use `127.0.0.1` so test runs never touch the parties you play with on `localhost`. Files listed in `test/run.js`; `test/runner.test.js` fails if one is missing). The tests wipe `party.*` storage; `run.js` sets this origin's parties aside (also under `partytest.kept`, so an interrupted run restores them on the next run) and restores them after. |
| Game harness | http://127.0.0.1:8123/dev/game.html?type=wordle (no `type` shows a picker) |
| Harness switches | `&view=editor` (editor + live def JSON + `validate()`), `&view=key` (`answerKey()`), `&host=1` (`isHost`), `&plus=1` (play as a plus-one), `&theme=0..14` (`applyTheme`; 14 = Custom with the default style), `&reset=1` (clear saved state), `&pack=1:20` (add 20 words from word pack 1 to the sample; play and key views get the merged def) |

The harness uses the sample def for the type from `dev/samples.js`, 4 fake guests with keys and one secret each (secrets keyed by `DEV_GAME_ID = 'g1'`), and saves play state in localStorage under `party.dev.<type>`. In the play view a guest (`GUESTS[0]`) is passed unless `host=1`; the key view always gets the host context.

The service worker is registered only when the host is not `localhost`, `127.0.0.1` or `[::1]`, so development never serves stale files.

Node 18 notes: `CompressionStream('deflate-raw')` is not supported under Node 18 (it is in browsers); `'deflate'` and `'gzip'` are. `crypto.subtle`, `Blob`, `Response`, `btoa` are global. The Node runner installs `globalThis.crypto` and an in-memory `localStorage`/`sessionStorage`.

## Layout

Folders are layers, top to bottom (the reasons, and which parts could become a shared engine, are in [docs/architecture.md](docs/architecture.md)). A module imports only from its own layer or below, never above, never in a cycle. `test/layers.test.js` checks every import by path (its `ALLOWED` table is the rule; known exceptions are listed there with a reason).

| Layer | Path | Job |
|---|---|---|
| Shell | `js/app.js` | Entry point and router. Maps each view name from `parseRoute` to that view's `mount`. Unknown routes get `mountNotFound`. Wraps route changes in `document.startViewTransition` (see CSS). Closes open dialogs on every route change. When a new app version takes over, it reloads at the next route change, never in the middle of a game. |
| | `js/routes.js` | `views`, `wizardMode`, `routes.*` builders and `parseRoute`. Nothing else builds or parses `#/...` strings. |
| | `js/strings.js` | `strings`: shared chrome text only (back, cancel, link copied...). |
| Views | `js/views/` | Routed screens. Each exports `mount(root, params)` and returns a cleanup function. |
| Components | `js/components/` | App UI: UI that is not a routed screen and knows about parties (party bar, wizard, passport, print pack, party logo...). |
| Games | `js/games/` | One module per game type plus `index.js` (registry). Pure rules go in `<type>-logic.js` (no DOM). |
| UI kit | `js/ui/` | Generic UI with no party knowledge: modal, toast, controls, rows, list editor, share, parts (header, card...), QR, result card, game kit. Imports only `ui/`, `data/`, `core/`, `vendor/` and `strings.js`; never `components/`, `games/`, `views/`. |
| Data | `js/data/` | Persistence, codec, themes. |
| Core | `js/core/` | App-agnostic engine. Imports nothing outside `core/`. |

- `routes.js` and `strings.js` have no imports. `strings.js` may be imported by every layer except `core/` and `data/`; `routes.js` by views, components and games (plus two listed exceptions: `ui/parts.js` for `mountNotFound`'s home link, `data/codec.js` for party links).
- Where a new file goes: routed screen → `views/`; UI that knows about parties, sessions or games → `components/`; generic UI a game or any screen could use → `ui/`; game → `games/`; logic with no DOM → a `*-logic.js` beside its user or `core/` if app-agnostic; persisted state → `data/`. Never a folder named after a screen.
- **Importable under Node**: every module except views, `app.js` and `dev/game.js` must not touch `document`, `window` or `location` at module load (only inside functions). The Node test `test/games.test.js` imports every game module.

## Contracts

### Party model (in memory)

```js
party = {
  id,        // 6 lowercase hex chars (3 random bytes), from newPartyId(); stable across edits
  name,      // party name
  theme,     // 0-14, index into THEMES (14 = Custom)
  style,     // Custom theme only (omitted otherwise): { bg, main, second /* 'rrggbb' as picked */, font /* index into FONTS */, emoji /* 1-4 emoji strings */, burst /* transition: 0 = Fall (its own emoji falling), n = built-in theme n-1's celebration motion, always with its own emoji; shown as one of 6 TRANSITIONS (transitionOf) */, texture /* 0 = plain paper grain, n = built-in theme n-1's texture, drawn for the party's light or dark background; shown as one of 10 looks (textureChoice) */, sound /* sound pack: index into SOUND_PACKS (core/sound.js), 0 = Classic */ }
  date,      // 'YYYY-MM-DD' (the party's day, local calendar) or '' for none; isPartyDate(text) in codec.js checks it
  open,      // true for an open party (anyone with the link plays, no keys, no guest list); omitted otherwise
  wait,      // true = games stay shut for guests until the party day (needs a date; the link can go out early): the lobby shows a countdown, game links go back to it; the host always plays (`waitingForDay(party, today)`). Omitted otherwise
  caption,   // the built-in Photo Booth's caption (≤40 chars, printed on the keepsake strip) or '' for none
  games: [{
    id,      // short [a-z0-9] string unique within the party, stable across edits (progress is keyed by it)
    type,    // game module type, e.g. 'wordle'
    name,    // host's name for this game
    lock,    // host view: access code string | null.  Public/guest view: true if locked | null
    def,     // the game's definition; null while locked and not unlocked
  }],
  guests: [{ name, key, secrets: { [gameId]: text } }],  // host sees all; guest view holds only self; public view []
}
```

Every party has a built-in **Photo Booth** (for guests, plus-ones and the host) that is not in `games`: the host never adds it, the lobby never lists it, the toolbar camera opens it at `#/party/<id>/photos`, and the passport has a badge for it. `boothGame(party)` (`js/games/index.js`) gives it as a game `{ id: BOOTH_ID ('@booth'), type: 'photobooth', name: 'Photo Booth', lock: null, def: { c: caption } or {} }`. A code from before may still hold a `photobooth` game: it is hidden (`isListed`), lends its caption when `party.caption` is empty (`boothCaption`), hands its progress to the built-in booth on session load, and the wizard drops it on edit (caption moved to `party.caption`).

Keys, PINs and access codes are stored uppercase and compared case-insensitively. Guest keys are 3 characters, the host PIN 4-6, game access codes 3-6.

Open party: `guests` is always `[]` (`cleanParty` drops it on save) and no `personal` game can be added (agent, santa, spy, werewolf). Its guests tap **Let's play** (optional first name, no plus-one button) and get a per-phone 4-character key starting with a digit (`isOpenKey`), so seeded games (bingo, mixer, wyr) differ between phones; `secrets` is `{}`.

### Codec: `js/data/codec.js`

```js
newPartyId() -> string                       // 6 hex chars
encodeParty(party, hostPin) -> Promise<code> // code = base-41 text (0-9 A-Z - . : + $), ends in the version digit
openParty(code) -> Promise<{
  party,                                     // public view (see model above); rejects if the code is corrupt
  names,                                     // every guest's name (never keys), for suggestions; [] for an open party
  asGuest(key) -> Promise<guest | null>,     // {name, key, secrets}; null for a wrong key
  unlockGame(gameId, code) -> Promise<def | null>,  // null for a wrong code
  asHost(pin) -> Promise<party | null>,      // full host view: all guests, lock codes, every def; null for a wrong PIN
}>
partyUrl(code, base?) -> string              // base defaults to location.origin + location.pathname; returns base + '#/p/' + code
inviteUrl(code, key, base?) -> string        // a guest's personal invite: base + '#/p/' + code + '/' + KEY (import.js enters as that guest)
extractCode(text) -> code | null             // the code from a pasted link, '#/p/...' or a bare code (an invite's '/KEY' is ignored); null if it is not one
inviteKey(text) -> KEY | null                // the '/KEY' of an invite link (3-6 letters/digits), else null
```

Wrong keys never throw; they resolve `null`.

Format (version 3, layout in the header of `codec.js`): small settings are **bit-packed**, not JSON. The payload starts with a settings varint (unsigned LEB128) holding `SETTINGS` bit fields, low first: theme 5 bits, open 1, font 3, transition (`burst`) 5, day 15 (days since 2020-01-01 plus 1; 0 = no date; dates 2020 to 2109, `isCodableDate`, the wizard refuses others), texture 5 (bits 29-33), sound pack 3 (bits 34-36), wait for the day 1 (bit 37, only with a date). A theme-only party spends 1 byte on it; a date makes it 4, a Custom texture 5, a sound pack past Sparkle 6 (the varint reads at most 6 bytes). The fields run past bit 31, so pack and read them with arithmetic, never bitwise operators. Then JSON `[name, pin, games, guests, style?, caption?]`: `style` (Custom theme only) = one string, the three colours run together then the emoji (`'1d1b2eff5c93ffc857🎉✨'`, `styleCode`), 0 when only a caption follows; a theme-14 code with no or a bad style opens with the default style. The caption is left off when empty. **New small settings go in `SETTINGS` (only add fields above bit 37, up to bit 41: the varint reads 6 bytes; never move one), not in the JSON.** Version 2 codes (`[name, theme, pin, games, guests, date?, open?, style?, caption?]`, style `[bg, main, second, font, emoji]`) still open: `readCode` lines a v3 list up with v2's positions, and `test/codec.test.js` keeps two real v2 codes. The whole party is ONE JSON block, compressed with deflate-raw and scrambled (XOR keystream) so the link is not readable text. This replaced the earlier per-guest PBKDF2/AES sealing (see git history), because many small sealed pieces barely compress: the typical party went from 75% to 52% of one QR. Scrambling is not security. Keys, the PIN and access codes are checked by the app; the guest's phone holds the whole party and the screens show only what that guest may see. Never add per-section encryption back without measuring the QR cost.

### Game module contract: `js/games/<type>.js`

```js
export default {
  type, label, icon, requiresLock /* optional */, personal /* optional: needs a guest identity, hidden from plus-ones */,
  blank(),                         // -> new empty def (plain JSON-safe object, short keys, as compact as possible: it is stored in a QR code)
  validate(def),                   // -> array of human-readable problems; [] means OK
  editor(def, onChange, ctx),      // -> HTMLElement, the wizard form body. Call onChange(newDef) on every edit.
                                   //    ctx = { gameId, guests: [{name, key}], getSecret(guestKey), setSecret(guestKey, text) }
  play(root, ctx),                 // mounts the guest screen into root; returns cleanup().
                                   //    ctx = { gameId, def, state /* last saved object or null */, save(state) /* sync, persists; returns false when storage is full */,
                                   //            guest: {name, key, secrets: {[gameId]: text}} | null, isHost, guests /* host only: full list, else null */,
                                   //            partyName /* the party's name */, lobbyHref /* the lobby link for More Games; unset in the dev harness */, albumHref /* this party's Party Album page (the Photo Booth's "added to your Party Album" toast); null in Quick Play and unset in the harness */, names /* the other guests' names (no keys) for suggestions, e.g. People Bingo's Who?; [] in an open party */ }
                                   //    A plus-one (no key) gets guest = { name: 'Plus-one', key: '', secrets: {} }: never rely on key being non-empty.
  answerKey(def, ctx),             // -> HTMLElement or null. Host-only view of answers. Same ctx as play.
  summary(def, state),             // -> short badge text for the lobby card ('' if nothing), e.g. '3/5', '40 pts', 'Done'
  done(def, state),                // optional -> boolean: true = this guest finished the game (stamps the party passport).
  progress(def, state),            // optional -> 0..1: how far along (the passport stamp's ring); exactly 1 when done; never throws. Left off for one-shot reveals (agent, santa, spy, werewolf) and host tools (wheel, elephant, draw).
                                   //    Must accept state null. Without done, any saved state counts as stamped.
};
```

- `icon` is an emoji string. `requiresLock: true` means the wizard forces an access code (trivia).
- `help` (optional string): the editor's hint. The wizard shows it behind an info button next to "Game setup"; editors do not print hint lines themselves.
- `getSecret`/`setSecret` read and write `guest.secrets[gameId]` for the game being edited (secret agent missions, Secret Santa names, dealt roles). Secrets are short strings.
- `validateGuests(def, guests)` (optional): `guests = [{ name, key, secret }]` (secret = that guest's `secrets[gameId]` or `''`) → problems. The wizard adds them to the game's problems, so a game whose per-guest secrets no longer match the guest list (a guest added later) shows "Needs work".
- `dev/samples.js` `SECRETS[type]` gives the harness and screen tests one secret per sample guest for such games.
- `play` gets `guest: null` when the host plays. `state` is whatever the game last passed to `save`; keep it JSON-safe and small. The store drops it when the def changed (`getProgress` returns null).
- `play` renders inside the game view's own header and padding (`.guest-game`); do not render a `.hdr` or a `.page`. The game header (`.hdr-wrap.game-hdr`) is the toolbar (Back, party tools, then the sound toggle at the far right) and the title row under it (the game's name, no emoji).
- When a game ends, show its card through `resultSlot(...)` from `js/ui/game-kit.js` (wraps `resultCard`; adds More Games and Play Again) and use `feel(kind)` for haptics and sounds (see Game feel and docs/game-feel.md).
- `GAME_TYPES` in `js/games/index.js` is display order only. Never store an index into it; the codec maps `type` strings with its own fixed table.
- Pure logic (scoring, shuffles, solvability) goes in `js/games/<type>-logic.js`, tested in `test/games/<type>.test.js`. Saved state is read through a pure reader there that returns a valid state for any input (`readState` in slider and spy, `readGuestState` / `readHostState` in werewolf), so old or damaged saves never crash a screen.

**Word packs** (charades, headbands, wordle, wordsearch, crossword): `k: [pack id, how many, pack size]` adds that many words from a built-in pack (`js/data/packs.js`) after the host's own `w`. The editor shows `packPicker` (`js/games/pack-picker.js`: Word Pack select and How Many stepper, `setMax` as own words change) and `validate` counts own words + `packTotal(def, type)`. Everything else gets the merged def from the app (`playDefOf(game)` in `session.js`: ctx.def, lobby badges, passport stamps, answer keys), so `play`, `summary`, `done`, `progress` and `answerKey` never read `k`. Sessions preload a party's packs (`preloadPacks`) so the merge is synchronous; progress stays keyed to the stored def.

Def and saved-state shapes (samples in `dev/samples.js`):

| Type | `def` | `state` (what `play` saves) |
|---|---|---|
| wordle | `{ w: [WORD], k? }` (4-7 letters, uppercase; `k` = word pack, see below) | `{ r: round, g: [[guess, ...] per word] }` |
| hunt | `{ i: [text] }` | `{ c: [checked index] }` |
| trivia (`requiresLock`) | `{ q: [[question, [choices], correctIndex, points]], r?: 1 }` (`r` = show right/wrong after each question; correct answers always get a cheer) | `{ a: [chosen index per answered question] }` |
| agent | `{ b: briefing }`; missions live in `guest.secrets[gameId]` | `{ s: 1 }` once the mission was seen |
| elephant | `{ p: [name] }` | host only: `{ o: [order], d: [gone index] }` |
| checklist | `{ i: [[time or '', text]] }` | `{ c: [checked index] }` |
| slider | `{ p: [[url or @name, 3 to 7]] }` (`@fireworks`, `@picnic`, `@wave`, `@lilies`, `@bedroom`, `@snow` = built-in `img/puzzles/<name>.jpg`) | `{ o: open index, n: 0 or 1, s: [[tiles, moves, ms, done, bestMoves, bestMs]] }` |
| charades | `{ w: [word], t?: 30|45|90|120, k? }` (seconds per turn; omitted = 60) | `{ u: [used word index], s: [last 20 turn scores] }` |
| scatter (Letter Categories) | `{ c: [category], t?: 60|90|180 }` (omitted = 120); a round is one compact row per category (name, answer field) typed on the shared on-screen keyboard (`inputmode="none"`; Space, Next ›; each word starts with a capital) | `{ r: [[letter, score]], a?: [letter, [answers]] }` (`a` only mid-round) |
| bingo | `{ i: [prompt], n?: 3|4 }` (card size; omitted = 5, so old parties keep 5×5; `blank()` starts new games at 4; odd sizes have a FREE centre) | `{ m: [[cell index, name or '']], s?: seed }`; each card is seeded from `gameId:KEY` (host `gameId:HOST`); a plus-one (no key) gets a random per-phone `s` on first open, saved with the marks, so each plus-one has their own card (`gameId:~SEED`) |
| draw (Prize Draw) | `{ p: [prize], n: [name] }` | host only: `{ w: [name index per drawn prize] }` |
| crossword | `{ w: [[ANSWER, clue]], k? }` (A-Z, 2-15 letters; the grid is laid out from the words, the same on every phone) | `{ g: letters per cell, d?: 1, t?: ms played, k?: checks used }` |
| wordsearch | `{ w: [WORD], n?: 8|12|15, d?: 1, k? }` (grid size, omitted = 10; `d` = hard: diagonals and backwards); grid seeded from `gameId`. `buildGrid` never lets two words on the same axis share a cell, balances directions and avoids side-by-side words on one axis; if that leaves a word out it falls back to the old first-fit layout. Quick Play caps word searches at 6/8/10/12 words for 8/10/12/15 grids and never picks a pool word inside another | `{ f: [found word index], t?: ms played }` |
| headbands | `{ w: [word], t?: 30|45|90|120, k? }` (omitted = 60) | `{ u: [used word index], s: [last 20 turn scores] }` |
| mixer (Mixer Questions) | `{ q: [question] }`; order seeded per guest like bingo | `{ a: [[question index, name or '']], c?: current }` |
| photobooth (Photo Booth, built into every party: not in the wizard picker; `def` comes from `party.caption`) | `{ c?: caption }` | `{ p: [jpeg data URL], d?: 1, r?: 1 }` (at most 3, ≤600 px; older saves load as the newest 3; the one game with big state; `d` = saved or shared; `r` = the reel was full once, so deleting photos keeps the stamp and the toolbar camera stops sparkling: `reelDone(state)`); saved under `BOOTH_ID` against a fixed def, so a caption change keeps the photos |
| santa (Secret Santa, `personal`) | `{ b?: budget, d?: notes, x?: [[nameA, nameB]] }` (`x` = pairs who never draw each other); `secrets[gameId]` = recipient's name | `{ s: 1 }` once revealed |
| spy (Spy Among Us, `personal`) | `{ p?: [place], r: [place index per round], s?: 2 }` (`p` omitted = built-in places; `s` spies, omitted = 1); `secrets[gameId]` = `'0'`/`'1'` per round (1 = spy) | `{ o: open round, s?: 1 }` (`s` once a role was revealed) |
| werewolf (`personal`) | `{ k: games dealt, n?: wolves, x?: extra role letters }` (W wolf, V villager, S seer, D doctor, H hunter, M mayor); `secrets[gameId]` = one role letter per game | guest `{ o, r?: 1 }` (`r` once a role was revealed); host also eliminated players and `n` rounds |
| wheel (Spin the Wheel) | `{ o: [option], r?: 1 }` (`r` = remove each result); each option is written upright on its slice (`labelLayout` fits the slice's inner circle, `wrapLabel` wraps and cuts with …), the result box shows the full text | `{ h: [last results], g?: [removed] }` |
| wyr (Would You Rather) | `{ q: [[a, b]] }`; order seeded per guest | `{ c: [[question index, 0 or 1]], i?: position }` |

### Party store: `js/data/party-store.js`

All storage goes through `prefs.js` (keys `party.*`). Sync API:

```js
putParty(id, code, name, date?, glyph?), getPartyCode(id) -> code|null, listParties() -> [{id, name, date, glyph, savedAt}], removeParty(id)
setPartyGlyph(id, glyph)                     // fills in a party's list emoji without changing savedAt
getLastPartyId(), setLastPartyId(id)
getGuestKey(id), setGuestKey(id, key), clearGuestKey(id)
getHostPin(id), setHostPin(id, pin), clearHostPin(id)
isPlusOne(id), setPlusOne(id), clearPlusOne(id)    // joined as a plus-one
getPlayerName(id), setPlayerName(id, name)  // open party: the first name typed on this phone (trimmed, ≤30, '' for none)
getUnlocked(id) -> {[gameId]: code}, setUnlocked(id, gameId, code)
getProgress(id, gameId, def) -> state|null   // null when the def changed since the state was saved
setProgress(id, gameId, def, state), clearProgress(id, gameId), progressSize(id, gameId) /* characters stored */
getStamps(id) -> [gameId], setStamps(id, list) // passport stamps the lobby has already shown (animated) on this phone
clearPartyProgress(id)                       // the passport's Reset: every game's progress (booth photos too) and the shown stamps; keys, PIN, name and unlocks stay
hasStamps(id) -> boolean                     // setStamps was ever called: the lobby was seen before (greeting says "Welcome back")
getDraft(), setDraft(draft), clearDraft()    // wizard draft
DEMO_ID                                      // 'de0de0': the demo party; listParties skips it, setLastPartyId ignores it, getLastPartyId never returns it
```

### Other shared APIs

| Module | Exports |
|---|---|
| `js/data/theme.js` | `THEMES` (15 × `{id, name, bar, glyph}`; `glyph` = the theme's emoji (its logo's first emoji; 🌙 Midnight, 🥂 Champagne, 💍 Wedding, whose logos are drawn); `partyGlyph(party)` = the party's icon in lists: the theme's glyph, or a Custom party's first chosen emoji; the order is permanent, the index is stored in the code), `THEME_COUNT`, `CUSTOM_THEME` (14), `applyTheme(index, style?)` (sets `data-theme="<id>"` on `<html>` and the `theme-color` / `color-scheme` metas; for Custom also the tokens from `customTokens(style)` as inline custom properties, removed for any other theme; every caller that shows a party passes `party.style`), `paintTheme(el, index, style?) -> tokens | null` (the same on any element carrying its own `data-theme`: picker swatches, logo preview, logo probe; `index` null clears), `styleOf(index, style)` (the style a party shows: its own when valid, else the default; null for other themes), `activeStyle()` (the custom style on the page, or null), `TEXTURE_CHOICES` (`[texture number, look]`, one per `TEXTURE_LOOKS` look: Plain, Stars, Bubbles, Dots, Crosshatch, Grid, Scanlines, Stripes, Clouds, Waves), `textureChoice(n)` (the look a stored number shows as: a theme's texture maps to its look's first theme, so older codes keep their pattern), `customTexture(style, scheme)` (that look's CSS value, or '' for plain grain; `paintTheme` puts it in `--texture`) |
| `js/data/custom-theme.js` | DOM-free Custom theme rules, tested in `test/custom-theme.test.js`. `customTokens({ bg, main, second }) -> { '--bg': ..., 'color-scheme' }` (every token a theme block defines, light or dark from the background; main/second/background lightness is nudged, hue kept, until every `CONTRAST_CHECKS` / `DISTINCT_PAIRS` pair passes, so any colours read; the picked colours are stored unchanged), `CONTRAST_CHECKS`, `DISTINCT_PAIRS` (also used by `dev/contrast.mjs`), `FONTS` (permanent order: Playful, Elegant, Classic, Storybook, Typewriter; `{ id, name, stack }`), `DEFAULT_STYLE`, `OWN_BURST` (0), `MAX_BURST` (31), `OWN_TEXTURE` (0), `MAX_TEXTURE` (31), `MAX_SOUND` (7), `defaultStyle()`, `cleanStyle(value) -> style | null`, `styleCode(style)` / `styleFromCode(value, font, burst, texture, sound)` (the codec form; also reads a v2 array), `emojiIn(text)` (emoji graphemes only), `cleanEmoji(list)`, `graphemes(text)`, `hex6`, `contrast`, `luminance` |
| `js/components/theme-picker.js` | `themePicker(value, onChange(index), getName?, custom?) -> HTMLElement` (the wizard passes `() => draft.party.name` and `{ getStyle, onStyle(style) }`: the Custom tile (🎨, the draft's colours once picked) opens the style builder under the grid, first seeded from the theme chosen before: its colours, logo font, celebration emoji and that theme's explosion style). The wizard's step ribbon is clear at rest and gets a light frost (`.covering`) only while it is stuck under the header (a frame-throttled scroll check in `views/wizard.js`). In the wizard the logo preview is sticky right under the step bar (`--wizard-steps-h`, a fixed 72px bar height, plus a `--wizard-stack-gap` of 10px, in `css/wizard.css`), so it stays in view while the themes and the Custom builder scroll |
| `js/components/style-builder.js` | `styleBuilder(getStyle, onStyle(style)) -> { el, sync }` (a frosted, see-through panel so the page texture shows): Background / Main colour / Second colour pickers, a Font radio chip row (each name in its own font), up to 4 emoji (chosen chips "Remove 🎉", a "Type or paste emoji" field, an emoji keyboard: 11 drawn at random from `EMOJI_POOL` each time the builder opens or Custom is tapped, a centered row of 6 over 5 plus a Shuffle button that draws again), a Transitions radio grid (the theme grid's 3 columns and gap; square tap targets with no box until picked, the picked one gets the accent box; a motion hint emoji over the name: Fall, Sway, Float, Burst, Pop, Cannon from `TRANSITIONS`; tapping one plays it with the party's emoji) a Texture grid the same way (a square swatch of each look, drawn bold (`SWATCH_BOLD`) on the party's background, over its name, from `TEXTURE_CHOICES`) and a Sounds grid (one per `SOUND_PACKS` pack; tapping one plays its win sound even with the speaker off). Both grids come from one `pillGrid` helper. Font and emoji rows are centered like a keyboard; colour drags are saved once per frame. CSS in `css/wizard.css` |
| `js/ui/qr.js` | `renderQr(url) -> SVGElement`, `usage(url) -> number` (1 = full QR; >1 does not fit), `qrVersion(url) -> 1..40 or null`, `qrSheet({ title, url, note }) -> HTMLElement` (the printable `.qr-sheet`), `qrBox(url, className) -> .qr-box | null` (null when the link is too big), `qrShare({ url, message, title, boxClass, shareLabel, copyLabel, copied }) -> { box, actions }` (QR box plus the Share / Copy row; party QR and guest card) |
| `js/ui/list-editor.js` | `listEditor({ items, onChange(items), placeholder, addLabel, maxLength, maxItems, secondary: { placeholder, maxLength } })` (items are strings, or `[secondary, text]` pairs with `secondary`), `namesEditor({ items, names, placeholder, addLabel, maxLength, maxItems, fill: { label, title, message, confirm }, onChange })` (the list plus a fill-from-guests button that asks before replacing; White Elephant, Prize Draw, Spin the Wheel), `fillNames`, `cleanItems`, `pasteLines` |
| `js/views/host-common.js` | `mountHostScreen(root, id, build(session, onCleanup) -> nodes)`: loads the session, sends non-hosts to the lobby, renders a host screen; `hostHeader(session, title, ...actions)` (back to the lobby) |
| `js/components/wizard.js` | Wizard parts: `stepIndicator`, `pageField` (full-width page field with a section label), `editWarning`, `problemList`, `sizeMeter(getDraft)`, `measureDraft`, `setupStep` (new parties first get a Start From row of square template tiles, Blank then `TEMPLATES`, sideways scrolling; picking one over existing games asks first; then party name, date, Lock Games Until The Party Day (`party.wait`, shown once there is a date), the optional Party Tagline = `party.caption`), `themeStep` (theme picker with the Custom style builder), `guestsStep(draft, change, { retired })` (Who can play: Guest list / Open party; switching to Open asks first when games or guests would go), `finishStep` (host PIN, summary). Steps: `STEPS` = Party Setup, Theme, Guests, Games, Finish, `SIZE_WARN`, `SIZE_MAX` |
| `js/components/add-game.js` | `gamesStep(draft, { change, retired, track })`, `openGameForm({...})`, `openTypePicker(onPick, { open })` (open: `personal` games greyed out, "Needs a guest list") |
| `js/components/wizard-logic.js` | DOM-free wizard rules (keys, codes, guests, game ids, step validation, `cleanParty`; open party: `needsGuestList(type)`, `openSwitchLoss(party)`, `openSwitchMessage(loss)`, `makeOpen(party, retired)`, `makeGuestList(party)`, `joinNames`; drafts: `hasUnfinishedDraft(draft)` (the one rule for "is there an unfinished draft?") and `confirmReplaceDraft(draft, { title, message, confirmLabel })`, used by Home, the wizard, Quick Play and the party bar), tested in `test/wizard-logic.test.js` |
| `js/ui/share.js` | `shareLink(title, url)`, `copyText(text, done?)` (when the clipboard is refused it shows the text selected in a dialog) |
| `js/components/party-bar.js` | `partyHeader(session, { title, back, actions, end, lobby, compact, booth, onLeft })`: the header of every party screen (lobby: the party logo is the h1; host screens: small logo over the title; compact: game screens, slim title row, no host tools; `end`: buttons after the party tools, the game screens' sound toggle). Party tools are plain buttons (`.hdr-shared`, like Home's top links; in Quick Play the QR (`.hdr-qr`) sparkles with four glints instead of the camera or passport): party passport button (every party screen once this phone has a role), Photo Booth camera link (likewise, not the booth itself; `partyHeader(..., { booth: true })` leaves it out; `.hdr-booth`, with `cls.sparkle` and two `.hdr-glint`s until `reelDone` for this phone; its camera icon turns into a film strip while the booth holds a full reel; after that the passport button sparkles the same way until the passport is complete: one sparkling tool at a time), QR code (everyone), then on the lobby and host screens the sound toggle (`soundButton`, after the QR; game screens keep it at the far end via `end`). Host actions: on the lobby and host screens a labelled bar fixed to the bottom (`.host-dock`, group "Host only", accent gradient, 52px, 38px buttons: Guest List for guest-list parties (`aria-current` on its own screen), TV Mode, Host Tools (wrench icon)); on game screens only the Host Tools wrench in the small colourful top pill (`.hdr-tools`), so keyboards and boards stay clear. The host bar sits in a `.bottom-docks` stack (`header.css`); `#app` gets room for it. Also `openPartyShare(session)`, `openHostMenu(session, { onLeft })`, `hostToolList(session, { onLeft })` (card options shared by the menu and `#/party/<id>/host`), `startEdit(session)` (on or after the party day it first warns that guests already there must scan the new code), `versionGlyphs(code)` |
| `js/components/print-pack.js` | `openPrintDialog(session)`, `removePrintPack()`, `answerKeyNode(session, game)`: the printable host pack (QR poster, guest key slips, guest list, answer keys) |
| `js/components/invite-logic.js` | DOM-free share text: `partyLabel(party)` ('Christmas Party (Sat, Dec 19)'), `partyMessage(party, link)` (the party QR's Copy link; says to get a guest key from the host, except for open parties), `inviteMessage(party, guest, link)` (a guest's personal invite with their own `inviteUrl`, which opens the party as them, so no key in the text), `versionMark(code) -> { glyphs, names }` (the **Party Version**: two different emoji from `MARK_EMOJI`, 32 easy-to-name emoji in a permanent order, picked with `hashSeed` on the code; shown on the host QR screen, the lobby footer and TV so guests can spot an old copy; screen readers get the names); tested in `test/invite.test.js` |
| `js/ui/game-kit.js` | Shared game parts; games use these instead of their own copies. `liveRegion() -> { el, say(text) }` (polite `.sr-only` status region, `aria-atomic`; `say` clears, then speaks after 50 ms so repeats are heard; `''` clears); `resultSlot(anchor, ctx, { place }) -> { show({ ...resultCard options, win, again }), clear() }` (the one end-of-game card: built once, then updated in place; `celebrate()` only the first time `win` turns true, never for a game that opens already finished; scrolls into view when it first appears; a primary **More Games** link when `ctx.lobbyHref` is set (game.js sets it); `again: { onAgain, confirm? }` adds **Play Again** (Slider, Would You Rather, Letter Categories); `clear()` removes it); `paintTension(node, secs)` (turn clock: toggles `.warn` / `.danger` / `.tense` from `tensionOf` and plays `feel(tensionTick(secs))`; call from `onTick`); `holdReveal({ name, hold, holding, label, peek, cover, output, inClass, fill, clear, say, keepPad, signal }) -> { pad, peek, hide }` (the shared hold-to-reveal for secrets: hold `TIMING.charge` while a ring fills, `feel('reveal')` + `say`, hides after `TIMING.peek`; pad and ring CSS are the `hold-` classes in `app.css`; used by agent, santa, spy, werewolf); `turnClock({ node, seconds, signal, say, warnText, format, pauseWhenHidden, onTick, onEnd }) -> timer` (a turn countdown written into `node` with the shared `.turn-clock` look in `app.css` and `paintTension`; Charades, Headbands, Letter Categories, Spy); `tickingCountUp(el, to, { from, ms, format, signal })` (`countUp` with a soft tick every 3rd step; lives in `result-card.js`, re-exported here); `shake(node)` (the shared wrong-answer shake: `cls.shake` / `.shake` in `app.css` for `TIMING.shake`; pair with `feel('bad')`) |
| `js/core/turn-timer.js` | DOM-free turn countdown, tested in `test/turn-timer.test.js`. `turnTimer({ seconds, onTick(secs, msLeft), onWarn(secs), onEnd(), signal, pauseWhenHidden, warnAt = 10, tickMs = 250, now }) -> { start, pause, resume, stop, tick, msLeft, state }`: `onTick` on start and whenever the whole seconds left (rounded up) change, ending with `onTick(0)` then `onEnd()`; `onWarn` once per run when ≤ `warnAt` s are left (only for turns longer than `warnAt`); `stop`/abort never call `onEnd`; `state()` is `'idle' | 'running' | 'paused' | 'done'`. `stopwatch({ ms, signal, pauseWhenHidden = true, onTick, tickMs, now }) -> { start, pause, elapsed, reset(ms), running }` (a count-up clock that stops while the phone is locked; Crossword, Word Search, Slider). Also `WARN_SECONDS` (10), `DANGER_SECONDS` (3), `tensionOf(secs)`, `tensionTick(secs)`, `secondsLeft(ms)` |
| `js/ui/result-card.js` | `resultCard({ glyph, title, sub, stats: [{ label, value, format?, countUp? }], share: { title, text }?, actions: [node], links: [node]? })` (with links, Share is no longer primary); `updateResultCard(card, { title, sub, stats, share })` changes a card in place; `tickingCountUp`: the end-of-game card; number stats count up with soft ticks, then `feel('good')`. CSS in `css/result-card.css` |
| `js/components/passport.js` | The party passport. `passportGames(session)` -> `[{ id, name, glyph, stamped, progress, playable, href }]` (listed games, then the built-in Photo Booth 📸 for every party); `passportButton(session)` -> the header button (stamp icon in a progress ring, aria-label "Party passport, 3 of 10 stamped", drawn from state each time) or null; `passportPage(session, { live })` (the one passport renderer: live only, a title row "Party Passport" + slim progress bar + '3/10'; a stitched cover with the party logo, booth tagline and date, like the Photo Booth card; one `.passport-stamp` per game = a donut ring filled to its `progress` with the game's emoji inside, no inner disc, the name under it, a full `--ok` ring and ✓ when stamped, dropping in staggered; `live` = lobby, stamps link to their games; not live = keepsake, nothing tappable); `openPassport(session)` (the live page in a sheet, "Passport complete!", and a **Reset Passport** button that asks first (`confirmDialog`, danger), then `clearPartyProgress` and redraws the screen); `enterLine(session)` (the greeting for the splash: "Welcome back, Zach", "It's party day, Ann!"); `lobbyTop({ partyId, games }) -> { play(btn), stop }` (no greeting: it is on the splash): `play(headerBtn)` animates the button for stamps not yet shown (ring fills ~600 ms, icon thud, `feel('stamp')`, "+N" bubble), saves them with `setStamps` and `celebrate()`s once when the passport is first completed |
| `js/components/passport-logic.js` | DOM-free: `greeting({ who, name, date, today, firstVisit })`, `daysToGo(date, today)`, `isStamped(module, def, state)`, `stampProgress(module, def, state, stamped) -> 0..1` (stamped 1; else the module's `progress`, clamped; without one `STARTED` (0.12) once there is saved state, else 0), `passportParties(list, joined)` (My Passport order: joined parties, newest date first, undated last), `passport(entries) -> { total, count, complete, ids }`, `newStamps(ids, seen)`, `percent(stamped, total)`, `passportCount`, `passportLabel`; tested in `test/passport.test.js` |
| `js/components/parties-logic.js` | DOM-free parties-list rules: `splitParties(list, today)` → `{ upcoming, past }` (upcoming soonest first, then undated; past most recent first); dates come from `core/time.js`; `waitingForDay(party, today)` (a `wait` party before its date: guests get the countdown); tested in `test/parties-logic.test.js` |

### Session: `js/data/session.js`

How every party screen learns who this phone is. Views never call `openParty` or read keys/PINs from the store themselves.

```js
loadSession(id) -> Promise<Session | null>   // null: party not on this phone, its code no longer opens, or restoring it failed (logged, not cached). Cached per id+code; applies the party theme and sets the last party.
readSession(id) -> Promise<Session | null>   // the same session and cache, with no side effects (no theme, no last party): for lists such as My Passport
Session = { id, code, opened, party, role /* 'host' | 'guest' | 'plus' | null */, guest /* {name,key,secrets} | null */, isHost, pin /* host PIN when host, else null */ }
// session.party: host -> full host view; guest/visitor -> public view, with defs filled in for games this phone has unlocked
enterAsGuest(session, key) -> Promise<boolean>   // false = wrong key; true = stored, session updated in place
enterAsHost(session, pin)  -> Promise<boolean>
enterAsPlusOne(session)                          // a plus-one: no key; guest = PLUS_ONE; the lobby shows only plusOnePlays(game) games and game.js refuses the rest (never offered in an open party)
enterOpen(session, name?) -> Promise<boolean>    // open party guest: role 'guest', guest = { name: name || 'Guest', key: per-phone open key, secrets: {} }; false if the party is not open
savedName(session) -> string                     // the first name last typed for this open party on this phone
isOpenKey(key) -> boolean                        // a digit then 3 letters/digits (stored like a guest key; dropped if the party is no longer open)
leave(session)                                   // forget key and PIN on this phone (progress stays)
findGame(session, gameId) -> game | null
isPlayable(game) -> boolean                      // false = locked and not yet unlocked here
unlock(session, gameId, code) -> Promise<boolean>
gameState(session, game) -> state | null         // saved progress (for summary badges)
gameCtx(session, game, { onFull }?) -> ctx       // exactly the ctx for play() and answerKey(); save() returns false when storage is full and calls onFull once per run of failures (game.js shows a toast with Free Up Space)
BOOTH_ID, BOOTH_TYPE                             // '@booth', 'photobooth': the built-in Photo Booth (game from boothGame(party) in games/index.js); its progress ignores the def
// On load (and on entering), an old photobooth game's saved progress is copied to BOOTH_ID once, with its seen stamp.
dropSession(id)
fillPartyGlyphs(parties) -> Promise<boolean>  // parties saved before their emoji was kept (glyph ''): opens each once and stores partyGlyph; Home and My Parties call it and redraw when true
```

### Wizard draft (`getDraft` / `setDraft` / `clearDraft`)

```js
draft = { party /* full host-view party model, see above */, pin /* host PIN or '' */, editing /* true = an existing party is being changed */, step /* 'name' | 'guests' | 'games' | 'finish' */ }
```

- The host dashboard starts an edit by writing `{ party: <copy of session.party>, pin, editing: true, step: 'games' }` and going to `routes.editParty`.
- The wizard finishes with `encodeParty(party, pin)` → `putParty(id, code, name)` → `setHostPin(id, pin)` → `clearDraft()` → `routes.hostQr(id)`. The party id never changes on edit.

### Routes

| Builder | Hash | View file | `params` |
|---|---|---|---|
| `routes.home` | `#/` (also empty hash) | `views/home.js` | `{}` |
| `routes.newParty` | `#/new` | `views/wizard.js` | `{ mode: 'new' }` |
| `routes.editParty` | `#/edit` | `views/wizard.js` | `{ mode: 'edit' }` |
| `routes.join` | `#/join` | `views/join.js` | `{}` |
| `routes.parties` | `#/parties` | `views/parties.js` | `{}` |
| `routes.passports` | `#/passports` | `views/passports.js` | `{}` |
| `routes.prints` | `#/prints` | `views/prints.js` | `{}` |
| `routes.printsOf(id)` | `#/prints/<id>` | `views/prints.js` | `{ id }`: opens on that party's strip |
| `routes.importCode(code)` | `#/p/<code>` | `views/import.js` | `{ code }` (everything after `#/p/`, unparsed) |
| `routes.invite(code, key)` | `#/p/<code>/<KEY>` | `views/import.js` | `{ code: '<code>/<KEY>' }`; a key that matches a guest enters as them (splash) |
| `routes.party(id)` | `#/party/<id>` | `views/party.js` | `{ id }` |
| `routes.game(id, gameId)` | `#/party/<id>/game/<gid>` | `views/game.js` | `{ id, gameId }` (an old photobooth game's id redirects to `routes.photos`) |
| `routes.photos(id)` | `#/party/<id>/photos` | `views/game.js` (view `photos`) | `{ id }`: the built-in Photo Booth |
| `routes.host(id)` | `#/party/<id>/host` | `views/host.js` | `{ id }` |
| `routes.hostGuests(id)` | `#/party/<id>/host/guests` | `views/host-guests.js` | `{ id }` |
| `routes.hostKeys(id)` | `#/party/<id>/host/keys` | `views/host-keys.js` | `{ id }` |
| `routes.hostQr(id)` | `#/party/<id>/host/qr` | `views/host-qr.js` | `{ id }` |
| `routes.quickPlay` | `#/play` | `views/party-quickplay.js` (`mountQuickPlay`, re-exported by `party.js`) | `{}`: Quick Play: stores and enters the sample party (a new seed each time) as its guest, then the lobby. `#/demo` links from before open it too |
| `routes.quickPlaySeed(seed)` | `#/play/<SEED>` | `views/party-quickplay.js` (`mountQuickPlay`) | `{ seed }` (1-8 letters/digits, uppercased; `#/demo/<SEED>` too): the same Quick Play, same words, on any phone; its share sheet sends this link |
| `routes.tv(id)` | `#/party/<id>/tv` | `views/tv.js` | `{ id }`: TV Mode (any role; entry points are host tools and the host bar's TV Mode) |

`parseRoute(hash)` returns `{ view, params }`; `view` is a value of `views` or `null` (not found). `quickPlayLink(text)` returns the `#/play[/SEED]` hash in a scanned or pasted link, or `null`.

## Working rules

1. Each view and game keeps its UI strings in `const STR = { ... }` at the top of its module; shared chrome text goes in `js/strings.js`.
   - **Words:** buttons, labels, headings and chips capitalize every word ("Start A Party", "End Turn"). Game, recipe, pack, song, movie and book names use standard title case ("Christmas Around the World", "Spin for Thanks"). Sentences (hints, messages, prompts, questions) use sentence case. American spelling, straight quotes and apostrophes, "…" (one character), dates as "Sat, Dec 19, 2026" (`formatPartyDate`).
   - **Names for things:** a game has an **Access Code**; a guest has a **Key** (3 characters); the printed sign is the **QR Poster**; a Photo Booth result is a **print** (screen: **Party Album**; button: **Save Image**); **Start Over**; **Go Home**; "guest", not "participant"; "movie", not "film".
2. Game CSS goes only in `css/games/<type>.css`, class names prefixed with the type (`.wordle-row`, `.slider-tile`). View CSS: `css/views-guest.css`, `css/views-host.css`, `css/wizard.css`. Shared chrome: `css/app.css`, except the header (`css/header.css`), result card (`css/result-card.css`), party passport (`css/passport.css`), carousel (`css/carousel.css`), list editor (`css/list-editor.css`), Home (`css/home.css`) and theme picker (`css/theme-picker.css`). Shared game looks (pop keyframes, badges, ticks, panels, big buttons) are grouped rules in `app.css`; a game file keeps only its differences. Colours only through tokens (list below).
3. Defs must be compact: short keys, arrays over objects, no defaults stored, because every byte lands in the QR code.
4. No network, no dependencies, no downloads.
5. A new file under `js/`, `css/`, `icons/` or `img/` goes into `sw.js` `ASSETS` (bump `CACHE`); a new stylesheet is linked in `index.html` and `dev/game.html` (shared chrome files right after `app.css`, before `themes.css`); a new test file is listed in `test/run.js`. Tests fail if the first or the last is forgotten.
6. Run `node test/run-node.mjs` and http://127.0.0.1:8123/test/ before finishing.
7. Put new code where [docs/architecture.md](docs/architecture.md) "Where new code goes" says; `test/layers.test.js` fails on an import that crosses layers the wrong way.

## File map

| File | Job |
|---|---|
| `CLAUDE.md` | This guide |
| `README.md` | Host instructions: publishing, hosting a party, limits, credits |
| `docs/architecture.md` | Structure, layers, engine vs app inventory, seams, extraction plan |
| `package.json` | `"type": "module"` for Node only |
| `.gitattributes` | LF line endings |
| `.claude/launch.json` | Dev server entry `party` |
| `index.html` | App page; links every stylesheet |
| `manifest.webmanifest` | PWA manifest |
| `sw.js` | Service worker, cache `party-vN`, explicit `ASSETS` |
| `img/puzzles/*.jpg` | Built-in slider pictures: CC0 public-domain artworks from the Art Institute of Chicago, made by people (never AI-generated; credit each in README.md). Referenced in a def as `@<name>` |
| `icons/*` | App icons (made by `node dev/icons.mjs`; edit the shapes there, never by hand) |
| `css/app.css` | Tokens, reset, layout and shared components (starts with the Fredoka `@font-face`) |
| `css/header.css` | Header: sticky toolbar (`.hdr`), the back pill and tools pill, the Photo Booth button's sparkle, title row with sparkles |
| `css/result-card.css` | End-of-game card (`result-card.js`) |
| `css/passport.css` | Party passport (header button, sheet, stamps, cover), My Passport cards (`.passport-book`) and Party Album pages (`.prints-*`) |
| `css/carousel.css` | The shared keepsake carousel (`.swipe-*`, `.keepsake-*`) |
| `css/list-editor.css`, `home.css`, `theme-picker.css` | The list editor, Home and My Parties, the theme picker |
| `css/fonts/Fredoka.ttf`, `OFL.txt` | Bundled font and its licence (both in `ASSETS`) |
| `css/themes.css` | 15 `[data-theme="<id>"]` token blocks, each with a `--texture` (the page background texture; written by `node dev/textures.mjs`, never by hand). The `custom` block is the default style (`test/custom-theme.test.js` checks it matches `customTokens(DEFAULT_STYLE)`) and holds `--texture-light` / `--texture-dark` (plain paper grain), which a party's inline `--texture` points at |
| `css/views-guest.css`, `views-host.css`, `wizard.css` | Guest flow, host screens, home + wizard |
| `css/print.css` | Print layout for the QR page (`media="print"`) |
| `css/games/<type>.css` | One per game |
| `js/app.js` | Router |
| `js/routes.js` | Route builders and parser |
| `js/strings.js` | Shared chrome strings |
| `js/core/dom.js` | Tag builders, buttons, `cls`, `classes`, `setPressed`, `setTitle`, `newId(prefix)` (unique ids for aria links), `replayClass(node, add, ...remove)` (restart a CSS animation) |
| `js/core/svg.js` | `svg(tag, attrs, text)`, `polar`, `annularSector` |
| `js/core/icons.js` | `iconId`, `icon(name)` |
| `js/core/events.js` | `evt`, `keys` |
| `js/core/math.js` | `clamp`, `mod`, `randomInt` (crypto), `randomItem(list)`, `randomCode(length, alphabet)`, `plural(n, one, many?)`, `shuffle` (returns a new array), `hashSeed(text)`, `mulberry32(seed)`, `seededShuffle(list, rand)` (the same order on every phone; never change them) |
| `js/core/compress.js` | `compress`, `decompress`, `toBase64Url`, `fromBase64Url` |
| `js/core/feel.js` | `TIMING` (shared ms: flash, shake, beat, count, stagger, slide, charge, peek; see docs/game-feel.md), `haptic(kind)` (vibration pattern from `HAPTICS`; a light tick on iOS), `HAPTICS`, `countUp(el, to, { from, ms, format, onStep, signal }) -> Promise`, `wait(ms, signal)`, `reducedMotion()` |
| `js/core/sound.js` | `playSound(kind, pack)`, `SOUND_KINDS`, `SOUND_PACKS` (permanent order: classic, sparkle, retro, marimba, spooky, jingle, bubbly, fanfare; a Custom party stores the index), `soundRecipe(pack, kind)`: tiny synthesised sounds (Web Audio, no files) in eight voices, every pack makes every kind; only after a user tap |
| `js/core/confetti.js` | `confetti(options)`: a short full-screen celebration (motions fall, sway, rise, burst, pop, cannon; glyphs or paper shapes); skipped for reduced motion |
| `js/core/files.js` | `saveFile(file) -> 'shared' | 'saved' | 'cancelled'` (the share sheet at most once, else a download), `imageFile(blob, baseName)`, `urlKeeper() -> { make(blob), revokeAll() }`, `safeFileName` |
| `js/core/camera.js` | `openCamera({ facing, width, height }) -> Promise<{ stream, stop() } | { error: 'insecure' | 'unsupported' | 'notFound' | 'blocked' | 'busy' }>` (never throws; Join and the Photo Booth) |
| `js/core/autosave.js` | `createAutosave` |
| `js/core/clone.js` | `clone(value)` (deep copy of plain data) |
| `js/core/wakelock.js` | `holdWakeLock(signal)` |
| `js/core/time.js` | `dateStamp`, `clockTime(ms)`, `todayKey(now)` (local `'YYYY-MM-DD'`), `formatPartyDate(date)` (`'Sat, Dec 19, 2026'` or `''`), `formatPartyDay(date)` (`'Sat, Dec 19'`); tested in `test/time.test.js` |
| `js/core/turn-timer.js` | `turnTimer` countdown, `tensionOf`, `tensionTick`, `secondsLeft` (API above) |
| `js/core/base41.js` | Base-41 text form |
| `js/data/prefs.js` | `readPref`, `writePref`, `removePref`, `listPrefs`, `prefSize` (characters stored; prefix `party.`) |
| `js/data/backup.js` | `makeBackup()` (text with every party link + host PIN on this phone), `readBackup`, `looksLikeBackup`, `restoreBackup(text)` (Join a party restores a pasted backup) |
| `js/data/codec.js` | Party to code and back (API above) |
| `js/data/party-store.js` | Parties, keys, PINs, unlocks, progress and the draft on this phone |
| `js/data/session.js` | Who this phone is for a party (API above) |
| `js/data/theme.js` | `THEMES`, `applyTheme`, `paintTheme` (API above) |
| `js/data/custom-theme.js` | Custom theme colours, fonts, emoji and style (API above) |
| `js/data/textures.js` | `TEXTURES` (per theme id: the background-image layers for a scheme, as tiny SVG data URIs: paper grain, linen, scanlines, stripes, bubbles...; white ink on dark, black on light, so any texture suits any colours), `textureFor(id, scheme, { bold })` (bold > 1: a stronger version for a small swatch: ink × bold, paper grain at most × 2, specks and clouds shrunk so a tile shows several; the page always uses bold 1), `TEXTURE_LOOKS` (look -> theme ids that look alike, the first one drawn) |
| `js/data/packs.js`, `js/data/packs/` | Built-in word packs (words that ship with the app, so a game's QR holds `[pack id, how many, pack size]` instead of the words; used by the five word games, see Word packs under the def table). `PACKS` (from the written `packs/index.js`: `{ id, slug, name, glyph, size, counts: { c, h, w, s, x } }`), `PACK_GAMES` (type -> letter: charades c, headbands h, wordle w, wordsearch s, crossword x), `packInfo(id)`, `packCount(id, type)`, `loadPack(id) -> Promise<{ id, cats, words: [[word, cat index, games, clue?]] } | null>` (dynamic import, cached), `entryProblems(entry)` (each letter's rule: w one word of 4-7 letters, s 3-12, x 2-15 with a clue that does not contain it, c/h up to 60 characters), `packWords(pack, type, size)` (`[{ word, clue, cat }]` from the first `size` entries, so words added later never change an old party), `drawPack(pack, type, { count, size, seed, fits })` (the same words on every phone: `seededShuffle` from `core/math.js`; `test/packs.test.js` freezes one draw), `packRef(def)`, `packTotal(def, type)`, `preloadPacks(games)`, `cachedPack(id)`, `playDef(type, def, gameId)` (own words, then the drawn words seeded by the game id, repeats skipped; word search only words that fit `n`; crossword `[ANSWER, clue]`). **Packs only grow**: never delete, reorder or change the game letters of a word (clues and categories may change). A word used only by Charades and Headbands (letters `c`/`h`) may have its spelling fixed, since those games show the word and save turns by number; a word in Wordle, Word Search or Crossword never changes. `dev/packs.mjs` refuses anything else |
| `js/data/juice.js` | `JUICE` (one celebration per theme id; `test/juice.test.js` checks every theme), `celebrate()` (confetti + `feel('win')`; real wins only; a Custom party's confetti is `customJuice(activeStyle())`: always its own emoji: the motion, count, sizes and timing of its transition's theme, each of that theme's emoji swapped for the party's and its paper pieces kept, no tint/snow/bubble look), `TRANSITIONS` (`[burst number, motion]`: Fall = own, Sway = Garden Party, Float = Ocean, Burst = Disco, Pop = Arcade, Cannon = Fiesta), `transitionOf(burst)` (the transition a stored number shows as: the one with its theme's motion, so older codes keep their feel), `THEME_SOUNDS` (theme id -> sound pack: Sparkle for Midnight, Champagne, Wedding; Retro for Arcade, Disco; Marimba for Tiki, Fiesta, Garden Party; Jingle for Winter Lodge, Candy Cane; Spooky, Bubbly (Ocean), Fanfare (Independence Day), Classic for Confetti and Custom's default), `soundPackFor(id, style)`, `feel(kind)` (haptic + sound when on, in the page theme's pack), `soundOn()`, `setSoundOn(on)` (pref `sound`, default off; the speaker button on game screens) |
| `js/ui/modal.js` | `openModal`, `confirmDialog`, `openPopover`, `closeDialogs()` (closes every open dialog at once; the router calls it on every route change, so no pop-up follows the guest to the next screen) |
| `js/ui/toast.js` | `toast(text, action?, { ms }?)` |
| `js/ui/game-kit.js` | `liveRegion`, `resultSlot`, `paintTension`, `turnClock`, `holdReveal`, `shake` (API above) |
| `js/ui/controls.js` | `segToggle`, `stepper`, `textField`, `selectPill` |
| `js/ui/rows.js` | `modalRow`, `choiceToggle`, `choiceRow`, `chipsRow`, `labeledField`, `accordionRow` |
| `js/ui/parts.js` | `screenHeader`, `headerBar` (a toolbar with only the back link on the left, plus actions, tools and end; the title row is always under it), `card`, `emptyState`, `codeField`, `meter(label, name)`, `fieldError(field)` (an error line linked to the field and announced), `mountNotFound` |
| `js/ui/share.js` | `shareLink`, `shareText`, `copyText` |
| `js/ui/keyboard.js` | `letterKeyboard({ onLetter(A-Z), onBack, backTitle, enter: { text, title, onPress }?, keyTitle?, extra: [{ text, title, extra, onPress }] })` (every letter key has `data-key`; `keyOf(kb, letter)` finds it), `physicalKeys({ onLetter, onBack, onEnter, onArrow, when, signal })` (one keydown handler; ignores typing in fields, Ctrl/Alt/Meta and anything while a dialog is open) (`.kb` QWERTY rows with ⌫ on the last, an optional last row of extra keys), `keyButton`, `KEY_ROWS`: the one on-screen keyboard typing games share (Wordle, Crossword, Letter Categories); keys never take focus, so the field or grid keeps it. CSS `.kb*` in `app.css` |
| `js/ui/sound-button.js` | `soundButton()`: the hand-drawn speaker toggle (`soundOn` / `setSoundOn`, `aria-pressed`, "Sound on" / "Sound off"); game screens and the lobby |
| `js/ui/qr.js` | QR rendering and size (API above) |
| `js/vendor/qrcode.js` | Vendored QR generator (MIT, Kazuhiko Arase) |
| `js/vendor/jsQR.js`, `jsQR.LICENSE.txt` | Vendored QR reader (Apache-2.0, Cosmo Wolfe); loaded by `join.js` only when `BarcodeDetector` is missing |
| `js/components/theme-picker.js` | `themePicker` |
| `js/ui/party-logo.js` | `partyLogo(party, { size: 'sm'|'md'|'lg', date, animate }) -> HTMLElement` (the party name dressed up per theme, from the `LOGOS` table), `drawPartyLogo(pen, party, { theme, style, ... })` (the same on a canvas; no theme = the page's theme and custom style), `logoSpec(themeId, style?)` (Custom: `LOGOS.custom` with the party's font from `FONT_LOOKS` and its emoji as ornaments: one = both sides; first above, the next as sides, a fourth below), `logoName(party)`, sizing helpers; tested in `test/party-logo.test.js` |
| `js/components/splash.js` | `showSplash(party, { line }) -> Promise`: full-screen party logo with `line` under it (default "Let’s party!"; entering a party passes the greeting) with the theme's celebration (calls `celebrate()` itself) when someone gets into a party; fades after ~2 s or on a tap |
| `css/logo.css` | Party logo and splash styles |
| `js/ui/list-editor.js` | `listEditor`, `namesEditor` |
| `js/ui/code-entry.js` | `codeEntry({ placeholder, min, max, auto, check(value) -> Promise<boolean>, wrong, onOk, isDisposed }) -> { el, field, error, submit, focus }`: the one key / PIN / access code entry (wrong: `feel('bad')`, shake, clear; right: `feel('good')`; the field always unlocks again, even if `check` throws) |
| `js/components/wizard.js`, `add-game.js`, `wizard-logic.js` | Wizard steps (Party Setup: name, date, tagline; Theme: picker with the Custom style builder), games step + game form, wizard rules (`reviveDraft`, `draftFromParty` and `cleanParty` keep `style` only for theme 14) |
| `js/components/parties-logic.js`, `party-card.js` | Upcoming/past split for home and My Parties; `partyCard(party, noDateText)`, the party row both screens show |
| `js/games/index.js` | `GAME_TYPES` (the modules as written), `gameType(type)` (the module wrapped by `guardGame`: `summary`/`done`/`progress`/`answerKey` that throw log and fall back to `''`/`false`/`0`/`null`; a `play` that throws shows "This game could not open" with a Back To Games link from its optional third argument `{ back }`; methods a module lacks stay missing; `editor`/`validate`/`blank` are not wrapped), `CATEGORIES` (host-only wizard grouping: Pastimes, Party games, Icebreakers, Extras; every addable type in exactly one, photobooth in none), `categoryOf(type)`, `plusOnePlays(game)`, `isListed(game)` (not a photobooth game), `boothCaption(party)`, `boothGame(party)` |
| `js/games/<type>.js` (+ `<type>-logic.js`) | One module per game, every type in `GAME_TYPES` (21, listed in the def table above). photobooth is built into every party, not addable; its editor stays for the harness and the contract. The codec's `TYPES` table is append-only (it keeps photobooth so old codes open). |
| `js/games/check-game.js`, `check-logic.js` | `checkGame({ type, label, icon, glyph, STR, rowsOf, rowContent, editorOptions, validate?, celebrates? }) -> game module`: Scavenger Hunt and Party Checklist are both this (tick rows, progress bar, end card; `celebrates: false` for the checklist); DOM-free tick rules in `check-logic.js` |
| `js/games/secret-screen.js` | `secretNote(root, { type, glyph, title, sub, extra })`, `secretReveal(root, ctx, { type, glyph, greeting, secret, extra, STR }) -> cleanup` (hold to reveal, saves `{ s: 1 }` once seen), `roleBadge(glyph)`: shared by Secret Agent, Secret Santa, Werewolf and Spy; CSS `.role-screen`, `.role-badge`, `.role-card`, `.role-secret`, `.hold-out` in `app.css` |
| `js/games/slider-editor.js` | Slider's editor and picture picker (`slider.js` keeps play) |
| `js/games/word-turns.js`, `word-turns-logic.js` | Shared by Charades and Headbands: `validateWords(def, STR)`, `wordsEditor({ type, def, onChange, STR, starters })`, `swapWord`, `shakeTimeUp`, `rollScore`; DOM-free word pile, turn length, saved state and scores (tested in `test/games/word-turns.test.js`) |
| `js/games/photobooth-share.js` | Photo Booth keepsake (a film strip; there is no other layout): `renderKeepsake({ photos, title, caption, date?, type?, tokensFrom?, theme?, style? }) -> Blob` (tokens from `tokensFrom`, else the page; the logo in `theme`/`style`, else the page's), `saveKeepsake(blob, title) -> 'shared' | 'saved' | 'cancelled'` (one tap: the share sheet, else a download). The play screen: Start Camera (and Try Again) sit in the shutter's place under the preview; one tap on the shutter fills the rest of the reel (3-2-1, photo, "Next pose!", again); the 3rd photo flashes the whole screen, plays `feel('complete')`, stops the camera and shows the finished strip in its place with **Save Image** and **Start Over** (asks first; clears the photos, keeps the passport stamp); a full reel opens straight on the strip. Once the strip is drawn, a toast says the print was added to the Party Album, with **View Album** (`ctx.albumHref`) |
| `js/components/free-space.js`, `free-space-logic.js` | Free Up Space: when a game's save fails because storage is full, the game screen's toast offers **Free Up Space**; `openFreeSpace({ currentId, onFreed })` lists the Photo Booth photos of every other party (Quick Play first, then oldest first; `spaceRows`, `formatSize`, tested in `test/free-space.test.js`) with **Save Image** (the party's print) and **Clear Photos** (asks first; keeps the passport stamp). After a clear, `game.js` saves the state that did not fit again |
| `js/components/home-news.js`, `home-news-logic.js` | Home's sparkling top links: `homeNews(isDisposed) -> { prints, passports, parties }` (true while that screen has something new: a new booth photo, a new stamp, a party added, joined, edited or removed; the first look only sets the baseline, pref `homeSeen`), `markSeen(kind)` (Party Album and My Passport call it on open, My Parties on leaving); the pure marks are tested in `test/home-news.test.js` |
| `js/views/home.js`, `wizard.js` | Home (the Party Album, My Passport and My Parties links sparkle (`.hdr-glint`s) while `homeNews` says their screen has news; Start A Party always opens Party Setup: an unfinished draft is resumed only from Finish Your Party, and Start asks before replacing it; no header bar: the Party Album film strip, My Passport stamp and My Parties calendar links top right, the only screen that has them; sparkly title, Start / Join, then Quick Play as a small pill of its own, unfinished draft, up to 3 Coming up parties, each with its `partyGlyph`; fits one screen with no scrolling: `fitHome` squeezes the spacing through `--home-fit` (1 roomy, 0 tightest, in `wizard.css`), then shows fewer Coming Up cards (at least one) so More Parties always shows; refits on resize); wizard for `#/new` (Party Setup step links to Edit a party) and `#/edit` |
| `js/views/prints.js` | Party Album (`#/prints`, `#/prints/<id>` opens on that party): one page per joined party with booth photos in the shared carousel, each a `keepsakeCard` holding just its film strip in a stitched frame like the passport cover (`drawPrint`, drawn one at a time, the chosen one first; the strip already shows the party's name and date); one Save Image under the carousel saves the strip in view (`swipePages` `onShow`) |
| `js/components/prints.js` | `joinedSessions(isDisposed)` (sessions of every party this phone joined, My Passport order), `boothPhotos(session)`, `drawPrint(session, tokensFrom) -> { blob, file, name } | null` (the strip from `renderKeepsake` in the party's theme; views make its URL with a `urlKeeper`), `savePrint(print) -> saveFile result`, `albumShell(page, joinHref) -> { urls, renderEmpty(text, joinLabel) }` (loading line, URL cleanup and empty state shared by My Passport and Party Album) |
| `js/components/swipe-pages.js` | The keepsake carousel shared by My Passport and Party Album: `swipePages([{ node, name }], { label, prev, next, goTo(n, name) }, { start }) -> [pages, nav]` (CSS scroll snap, one card per page, off-screen pages `inert`; turning a page while scrolled down brings the new page's top back under the toolbar; the `.swipe-nav` pill (‹, a dot per page, '2 of 5', ›) is fixed to the bottom of the screen and `#app` gets room for it; arrow keys turn pages; `start` opens on a page; `onShow(i)` hears page changes); `fillScreen(target, signal)` stretches the carousel (or a lone card) from under the header down to the nav, leaving room for what follows it, and sets `--fill-h` (the film strip's max height), then calls `onFit(height)`; slides stretch to the tallest. Both screens build it the same way: `keepsakeCard(party, extra)` (an `article.keepsake-card` painted in the party's theme: its paper, texture and accent spine) per party, then `showKeepsakes(page, slides, text, { action, start, onShow, onFit, signal })` (carousel or lone card, the one action button under it as `.keepsake-action`, filled to the screen; `onFit(room)` gets each card's inner height). CSS `.swipe-*`, `.keepsake-*` in `passport.css` |
| `js/views/parties.js` | My parties: every party on this phone, Upcoming and Past, remove, Back up my parties |
| `js/views/passports.js` | My Passport: a keepsake `passportPage(session, { live: false })` per party this phone joined (`joinedSessions`), each card painted in its own theme (`paintTheme`) while the page stays on theme 0; nothing playable. Several parties are pages of the shared carousel (`swipePages`). Cards have no title row or progress bar (`passportPage` keepsake), and a card with many games shrinks its stamps (`zoom`, down to 0.55) so it fits the screen with no scrolling. Under the carousel, **View Prints** (film icon) pops up the film strip of the passport in view (`drawPrint` in its theme, drawn the first time, with Save Image); it is greyed out when that party has no booth photos |
| `js/views/join.js` | Join a party from home: scan the QR with the camera (`BarcodeDetector`, else jsQR) or paste the link; a Quick Play QR or link (`quickPlayLink(text)` in `routes.js`) opens that Quick Play |
| `js/views/import.js`, `party.js`, `party-welcome.js`, `party-quickplay.js`, `game.js` | Guest flow (`party.js` = route mount and lobby; `party-welcome.js` = `welcomeScreen(...)`, the welcome and key/PIN/open entry steps; `party-quickplay.js` = the Quick Play mount): import a code (an invite's `/KEY` enters as that guest); welcome (guest / host / plus-one; open party: first name + Let's play / host), key/PIN and lobby (Back goes home for every role; party logo header with the passport button, stamped cards get `cls.done`; the greeting is the splash line, `enterLine`); game screen (compact header: toolbar with passport, Photo Booth camera, party QR, then the sound toggle; the title row under it is just the game's name, Back goes to the lobby; also serves the built-in booth at `#/party/<id>/photos`) |
| `js/views/host.js`, `host-guests.js`, `host-keys.js`, `host-qr.js`, `host-common.js` | Host tools screen (same list as the Host Tools menu) and host screens. The QR screen is also where the wizard lands, so it fits above the host bar at 375×812: a "Party saved!" line (after an edit: "Party updated! Everyone must scan this new code…" and a TV Mode tile; the wizard marks an edit with the session pref `justEdited`), the size meter, the code (the sheet's title and note are print-only), Print / Copy Link / Share tiles, then a primary **Go To Your Games** link to the lobby. The guest list: each row is one button (name, key or dots under Hide Keys, QR icon) that opens a full-screen guest card (name, invite QR, key, Share / Copy Invite). Every on-screen QR sits in a `.qr-box` (centered, full width, `--qr-max` caps it); `.btn.tile` + `.tile-name` is the compact icon-over-label button (Hide Keys, share-to-app) |
| `js/views/tv.js`, `css/tv.css` | TV Mode: a landscape big-screen sign (party QR with Scan To Join, the party logo, the date line, a tile per game plus the Photo Booth), no header; Fullscreen and Exit controls fade after 3 s idle (Exit goes to the lobby for every role); wake lock; tiles pop in staggered and nudge again every 45 s (none for reduced motion); portrait stacks the QR on top |
| `js/components/tv-logic.js` | DOM-free `tvTiles(party)` (listed games then the booth: `{ id, glyph, name, locked }`), `tvDateLine(date, today)` (Tonight!, Tomorrow, else the date); tested in `test/tv.test.js` |
| `js/ui/install.js`, `install-logic.js` | The one-time install nudge: `watchInstall()` (app.js calls it at startup; keeps `beforeinstallprompt`, notes `appinstalled`), `installTip({ onClose }) -> HTMLElement | null` ("Keep Your Passport" card: Add To Home Screen via the saved prompt, or iOS Share steps; Not Now; either answer sets pref `installTip` for good). The lobby shows it ~3.6 s after render once this phone has a stamp. Logic: `isIos(ua, maxTouchPoints, platform)`, `installKind({ standalone, dismissed, hasPrompt, ios })`; tested in `test/install.test.js` |
| `js/components/quickplay.js`, `quickplay-logic.js`, `quickplay-recipes.js`, `quickplay-everyday.js`, `quickplay-christmas.js`, `quickplay-seasonal.js` | Quick Play (Home pill -> `#/play`). A 4-character seed builds the whole party, the same on every phone. **Recipes** (`RECIPES` in `quickplay-recipes.js`, whose header is the format; content in `quickplay-everyday.js` (12 year-round), `quickplay-christmas.js` (14, Nov-Feb) and `quickplay-seasonal.js` (8 holidays)) are hidden party templates, never shown in the wizard: name, optional `months` (seasonal), theme ids, captions, and 5-8 game slots, each a game or `{ pick: [...] }`; a game draws from a word `pack` (a slug or `*` = any pack, `{pack}` in its name), or a content `pool` (`count` items), plus fixed `def` fields and `vary` variants (word search grid size and hard mode). Every recipe always has a Pastime, a Party Game and an Icebreaker; only guest-playable types (no personal or host-only games). `test/quickplay.test.js` checks the format and builds 12 seeds per recipe (every def valid, fits one QR). Logic (DOM-free): `recipeFor(seed)`, `quickPlayParty(today, seed)` (the recipe's name, a theme and caption picked by the seed, one game per slot with id `q<slot><seed>` so a new seed starts fresh; trivia locked with `DEMO_LOCK` 'DEMO'; guests You + 3 made up), `newQuickPlaySeed(pick, today)` (4 characters from `SEED_CHARS`, no look-alikes; in a seasonal recipe's months new seeds favor it ×4, out of season never roll it; a shared seed builds the same party any day), `cleanSeed(text)`, `quickPlaySeed()` (pref `demoSeed`), `DEMO_KEY`, `DEMO_PIN`, `storeQuickPlay(today, seed)` (stores the code under `DEMO_ID`, re-encoded when the day or seed changes), `ownDraft(id, today, seed)` (Make It Your Own: a new-party wizard draft with the theme, tagline and games, no name, date or guests, on the first step). UI: `openQuickPlay(seed?)` (a new seed when none; always enters as the guest), `quickPlayShare(session)` (the sparkling party QR opens Share Quick Play: a smaller QR of the `#/play/<SEED>` link, the code, a warning naming the games that use made-up guest names (bingo, mixer), Share / Copy / New Words, then **Make It Your Own**, which asks before replacing an unfinished draft, then opens `#/new` with `ownDraft`), `isQuickPlay(session)`, `quickPlayCodeLine()` (the line "The code is **DEMO**" that the unlock pop-up shows in Quick Play). Quick Play has no bottom bar, no host view and no Start Your Own. The lobby hides the install tip and Not You / Leave Host; the splash says "Let the games begin!" |
| `js/components/party-templates.js` | DOM-free wizard templates, tested in `test/party-templates.test.js`: `TEMPLATES` (Birthday, Holiday, Game Night, Baby Shower, Wedding: `{ id, name, glyph, theme, caption, games: [{ type, name, def }] }`; every def passes its `validate`; each party with 8 guests stays at or under 50% of one QR; word games draw from word packs with `fromPack(slug, count)` (Birthday Party Charades, Holiday Wordle and Charades from the Christmas pack, Game Night Charades and Movie Headbands, Baby and Wedding Word Search); the Holiday template's trivia, crossword and Would You Rather are hand-picked from the Christmas Quick Play pools), `BLANK`, `templateById(id)`, `applyTemplate(party, id)` (theme, caption and games with fresh ids, a lock code for `requiresLock` games, style dropped, personal games skipped for open parties; keeps id, name, date, guests, open; `BLANK` clears games and caption). Secret Santa and Spy still need Draw Names / Deal Rounds after guests are added |
| `dev/serve.mjs` | Static dev server |
| `dev/game.html`, `dev/game.js`, `dev/samples.js` | Game harness + sample defs |
| `dev/contrast.mjs` | Theme contrast check (pairs from `js/data/custom-theme.js`) |
| `dev/textures.mjs` | Writes each theme's `--texture` from `js/data/textures.js` into `css/themes.css` (the `custom` block gets both `--texture-light` and `--texture-dark`). Edit a texture in `textures.js` and re-run it; `test/theme.test.js` checks the two agree |
| `dev/packs.mjs`, `dev/packs/` | Word packs: `packs.json` (permanent ids, slug, name, glyph) and one `<slug>.csv` per pack (`word,category,games,clue`; most famous words first). `node dev/packs.mjs` checks every row and writes `js/data/packs/<slug>.js` + `index.js` (never edit those); `--check` only checks. New pack files go in `sw.js` `ASSETS` |
| `dev/icons.mjs` | Draws the party-hat icon as SVG + PNGs (no dependencies) |
| `test/harness.js` | `test`, `eq`, `fixture`, `skipped`, `run`, `report` |
| `test/run.js`, `test/index.html` | Browser runner |
| `test/run-node.mjs` | Node runner |
| `test/*.test.js`, `test/games/<type>.test.js` | Tests. `games.test.js` checks every game module against the contract, `sw.test.js` checks `ASSETS`, `runner.test.js` checks `test/run.js`, `layers.test.js` checks the layer rule (Node only), `game-feel.test.js` checks the game-feel rules (source checks Node only) |

## Views

- `mount(root, params)` returns cleanup. The router calls cleanup before the next mount.
- No magic strings: events from `evt`, keys from `keys`, runtime state classes from `cls`, navigation from `routes.*`, icons from `iconId`. Structural class names passed to builders stay plain strings.
- Handlers are `const onX = () => ...` with `addEventListener`. Listeners on anything that outlives the view (`window`, `document`) take `{ signal }` from one `AbortController`; cleanup calls `abort()`, clears timers/rAF/wake lock and sets a `disposed` flag that async callbacks check.
- Build DOM only with the builders in `core/dom.js` (`div(attrs, text)`, `span`, `p`, `ul`, `li`, `table`, `img`, `form`, ...). `attrs` is a class string, an attribute object, or `null`. Never call `document.createElement`; a missing tag gets a builder in `dom.js`. SVG through `svg()` in `core/svg.js`.
- Buttons from `dom.js`; the last argument is *extra* classes: `button(text, title, extra)` → `.btn`; `iconButton(name, title, extra)` → `.btn.icon`; `labeledButton(icon, content, extra)`; `iconLink(name, title, href, extra)`; `plainButton(content, className)` for unstyled buttons. Toggled state is `.active` + `aria-pressed` via `setPressed`. Join classes with `classes(...)`.
- Re-render by replacing children from state in a `renderX()` function.
- Anything modal is a `<dialog>`.

## Dialogs

- `openModal(title, ...rows)` builds, shows and removes on close (a bottom sheet under 600px). Listen for `close` on the returned dialog. Modals and popovers close smoothly (`closeSmoothly(dialog)` in `ui/modal.js`): any `close()`, the X, Escape or a tap outside first plays `.closing` (`modal-out` / `sheet-out` in `app.css`), and `close` fires after it.
- `confirmDialog({ title, message, confirmLabel, danger })` → `Promise<boolean>`; the one confirmation UI. Never `confirm()`/`alert()`/`prompt()`.
- Rows come from `modalRow(label, ...controls)` (`null` label for none); `labeledField(label, control)` stacks a label over a control.

## Shared CSS classes and components (reuse, don't re-invent)

| Class / builder | Use |
|---|---|
| `.page` | Centred content column with padding (max `--content-w`) |
| `.stack` (`.tight`, `.center`) | Vertical flex column, 12px gap (6px tight; centred) |
| `screenHeader(title, backHref, ...actions)` → `.hdr-wrap` | Two rows: the sticky toolbar `.hdr` (left: the `.hdr-nav` back pill only, in the nav colour; right: `.hdr-actions`, then `.hdr-tools` party tools on the accent gradient) and `.hdr-head`, a title row that scrolls away (h1 `.hdr-title`, gradient text with sparkles and a slow breathe). `headerBar({ title, heading, logo, back, actions, shared, tools, end, compact })` is the general form (`shared`: plain tool buttons; `tools`: the colourful host-only pill) (`end`: buttons after the tools; `compact`: the same `.hdr-head` title at 22px on one line with an ellipsis, for game screens); party screens use `partyHeader` |
| `.btn`, `.btn.icon`, `.btn.primary`, `.btn.active`, `.btn.danger` | Buttons (via `dom.js` builders) |
| `.bar` | Floating bottom action bar (`.away` hides); pair with `.with-bar` on the page |
| `card({ title, sub, badge, glyph, locked, href, onClick })` → `.card` | Tappable game/party card: emoji `.card-icon`, title, subtitle, `.badge` or lock icon; `.locked` dims it, add `cls.done` for finished |
| `.badge` | Small pill label |
| `.chips` / `.chip` | Wrapping row of toggle chips (`chipsRow`) |
| `.pill`, `selectPill(...)` | Compact pill, native select shown as a pill |
| `.seg-toggle` (`segToggle`, `choiceToggle`) | Segmented control |
| `stepper({...})` | − value + control |
| `.field` (`textField(placeholder, extra, attrs)`), `textarea.field` | Text inputs |
| `codeField(placeholder, maxLength)` → `.code-input` | Big centred monospace input for 3-6 character keys/PINs/codes (uppercases as you type); add `cls.over` for an error border |
| `meter(label)` → `.meter` `{ el, set(fraction, caption) }` | Progress bar; `set` applies `.ok` (≤60%), `.warn` (>60%), `.over` (>100%) |
| `emptyState(text, ...actions)` → `.empty` | Empty-state message box |
| `infoTip(text)` → `.info-tip`, `tipLabel(label, text)` → `.section-label` | Info button (`iconId.circleInfo`) that shows a hint in a popover. **Hints go behind an info button, never as an always-visible muted line.** Warnings, errors and empty states stay visible. |
| `.list` / `.row` / `.row-main` / `.row-title` / `.row-sub` | Vertical list of rows |
| `.section-label` | Small uppercase section heading |
| `.modal-*`, `.popover` | Dialog parts (built by `modal.js`) |
| `toast(text, { label, run }?)` → `.toast` | Transient message, optional action |
| `.status`, `.muted`, `.text-ok`, `.text-warn`, `.text-danger` | Status/secondary text |
| `.sr-only`, `.game-focus` | Visually hidden text (screen readers only); heavier 3px `:focus-visible` ring for big game pads |
| `mountNotFound(root, message)` | Full-screen not-found with a link home |
| `shareLink(title, url)`, `copyText(text)` | Share sheet, falls back to clipboard + toast |

## CSS

- Colours, radii, shadows and easing are tokens. Use tokens only, never raw colours, so all 15 themes work. Themes override tokens in `css/themes.css` with `[data-theme="<id>"]`; the dark set on `:root` is the fallback. The Custom theme's tokens are inline custom properties on `<html>` (and on any element `paintTheme` paints), set by `applyTheme` from `customTokens(party.style)`; its CSS block is only the fallback.
- Type: `--font` and `--display` use Fredoka, bundled in `css/fonts/` (variable, weights 300-700, so never ask for more than 700). The app should feel like a party (bouncy taps, cards that pop in, and a win celebration that matches the theme: `celebrate()` from `js/data/juice.js`), but text always sits straight: never rotate text.
- Tokens: `--display`, `--tracking` (letter spacing for Fredoka; use it instead of negative letter-spacing), `--bg`, `--surface`, `--surface-2`, `--fg`, `--muted`, `--line`, `--accent`, `--accent-2`, `--accent-grad`, `--on-accent`, `--ok`, `--warn`, `--danger`, `--on-status` (text on ok/warn/danger fills), `--badge-bg`, `--badge-fg`, `--badge-line`, `--hover`, `--nav-bg`, `--nav-fg`, `--nav-muted`, `--nav-line`, `--nav-danger`, `--glass-nav`, `--glass-bg`, `--glass-surface`, `--glass-edge`, `--elev-1`, `--shadow`, `--shadow-lg`, `--r-sm`, `--r-md`, `--r-lg`, `--r-pill`, `--ease`, `--spring`, `--blur`, `--font`, `--serif`, `--mono`, `--content-w`, `--bar-h`, `--dock-gap`, `--game-hdr-h`, `--game-pad-y`, `--dock-h`, `--kb-dock-h` (sizes for screen-height math: never subtract a raw px number from `100dvh`), `--fs-2xs` … `--fs-hero`, `--fs-5xl` … `--fs-jumbo` (font sizes: always a token, never a raw size, except tiny sparkle glyphs and inputs, which stay ≥16px), `--focus-color`, `--focus-w`, `--focus-w-lg`, `--focus-gap`, `--focus-gap-lg`, `--ring`, `--cat-0` … `--cat-4` (Word Search and Wheel colours), `--texture` (background-image layers on `body`). Wordle-style colours: correct `--ok`, present `--warn`, absent `--surface-2`/`--muted`.
- A global `prefers-reduced-motion` rule already shortens animations; don't add per-component overrides.
- No stray text selection: `.btn`, `.card`, `.row` and the play surfaces (`.guest-game`, the header, the bottom bars, TV Mode, passport pages, the splash) set `user-select: none` and no long-press callout in `app.css`; text fields inside a game stay selectable and pictures keep their save menu. New play surfaces outside those go in that rule.
- Screen transitions: `app.js` sets `data-nav="forward|back"` on `<html>` (deeper route = forward, slide left) and, for lobby ↔ game, `data-morph="open|close"`: the lobby card's `.card-title` gets `view-transition-name: game-title` inline, and `app.css` names `.game-hdr .hdr-title` (`game-hdr` is on the header's `.hdr-wrap`) the same while `data-morph` is set. Names must be unique at any moment: never set these names anywhere else. Skipped for reduced motion or when the API is missing.
- `#app` has `overflow-x: clip`, so a pop, shake or slide that pokes past the screen edge never adds a sideways scrollbar (clip, not hidden, so sticky headers still work). Anything that spins or grows past its box still clips itself (the Spin the Wheel disc clips to its circle).
- Presses: `.btn` and `.card` scale to 0.97 and drop their shadow on `:active` (fast press, springy release); cards pop in staggered. Safe areas (`env(safe-area-inset-*)`) are handled by `#app`, `.hdr`, `.bar`, `.toast` and the bottom sheet.
- Mobile first: design at 375×812; 44px minimum touch targets.

## Game feel

Quiet, tactile, well timed; not more confetti. **The full guide is [docs/game-feel.md](docs/game-feel.md)** (read it before building or changing a game; `test/game-feel.test.js` checks its machine-checkable rules). In short:

- `feel(kind)` from `js/data/juice.js` for every feedback moment: kinds `tap`, `tick`, `good`, `bad`, `win`, `warn`, `stamp`, `reveal`, `complete` (the Photo Booth's finished-reel jingle) (haptic always where supported, sound only when the player turned it on). Never call `haptic`/`playSound` directly from games.
- `countUp(el, to, ...)` for scores; `resultSlot(...)` (game kit) for end screens.
- Timers tense up in the last 10 s (`warn` ticks, a visual pulse); reveals get a short anticipation beat (`wait(...)` then `feel('reveal')`).
- Turn clocks use `turnClock` (game kit: `turnTimer` + `paintTension`); count-up clocks use `stopwatch`; never their own `setInterval` countdown or tension code.
- Correct key/PIN/code: `feel('good')`; wrong: `feel('bad')` and a short shake (`.guest-code.over`).
- Confetti (`celebrate()`) for real wins (solving, winning, completing the passport) and for unlocking a game. The per-game list (what celebrates and what only gets `feel('good')`) is in docs/game-feel.md. Getting into a party (guest key, host PIN, plus-one, open party, invite link) shows `showSplash(party, { line: enterLine(session) })` instead, which celebrates itself. Not for everyday taps.
- Finished games stamp the party passport through `done(def, state)` (game contract).

## Preferences and storage

- Only through `js/data/prefs.js`: `readPref(name, fallback, { session })`, `writePref(name, value, { session })`, `removePref`, `listPrefs(start)`. Keys are stored as `party.<name>`, values as JSON. Storage errors are swallowed.
- Party data, keys and progress go through `party-store.js`, which uses `prefs.js`.

## Icons

- Font Awesome Free 6.7.2 solid paths in `js/core/icons.js` as `[iconId.name]: [viewBox, path, fillRule?]`, plus a few hand-drawn 24×24 ones (`calendar`, `camera`, `film`, `tv`, `chevronUp`, `circleInfo`, `dice`, `copy`, `eye`, `eyeSlash`, `gear`, `house`, `image`, `key`, `print`, `qrcode`, `rotateLeft`, `shuffle`, `stamp`, `users`).
- Font Awesome Free 6.7.2 brand paths for share buttons only: `facebook`, `instagram`, `whatsapp` (plus solid `comment` for Messages).
- Use only through `iconId`. Need another icon? Hand-draw a simple 24×24 path; never download one without asking.

## Service worker

- `sw.js` caches an explicit `ASSETS` list (cache-first). Adding, renaming or removing any file under `js/`, `css/` or `icons/` means updating `ASSETS`. **Any** change to a cached file, even a one-line edit, means bumping `CACHE` (`party-vN`): otherwise phones keep serving the old copy. `test/sw.test.js` fails when `ASSETS` and the folders disagree.

## Tests

- `test/harness.js` exports `test(name, fn)`, `eq(actual, expected, msg)` (JSON comparison), `fixture(name)` (reads `test/fixtures/<name>.txt`), `skipped(name, reason)`.
- One `*.test.js` per logic module, importing from `../js/...` (or `../../js/...` from `test/games/`). Tests import DOM-free modules only.
- Node finds new test files automatically; the browser runner needs them in `test/run.js` (`test/runner.test.js` checks).
- Tests run in both runners: never import `node:` modules at the top of a test file; import them inside a test behind `if (!globalThis.document)`.
- `test/screens.test.js` (browser only; skipped under Node) drives the real app in a hidden iframe: home, join, guest and host flows, every game opened as guest and host, the wizard, every add-game form, and backup restore. Any uncaught error or `console.error` in the frame fails the test (screens and games catch their own failures and log them). When you change a button label or screen flow, run http://127.0.0.1:8123/test/ and update it. The whole browser run takes about 30 s in a visible tab (much longer in a background tab).

## Accessibility

- Icon-only buttons get an `aria-label` that names the item ("Remove Ann"); decorative emoji are `aria-hidden`.
- Results (guesses, scores, timers, reveals) go to the game's `liveRegion()` (game kit), never a hand-made `aria-live` node; timers announce milestones only, never every tick.
- Screen-reader-only text uses the shared `.sr-only` class (`app.css`), never a per-game `.<type>-sr` class.
- Text fields (`.field`, `.code-input`, textarea, select) show an accent border and a faint `--ring` on focus, no outline. `body` sets `overflow-wrap: anywhere` once (buttons reset it to `normal`), so components need no rule of their own.
- Focus: `app.css` already outlines `button`, `a`, `input`, `select`, `textarea`, `summary` and `[tabindex]` on `:focus-visible` (2px, offset 2px), so games add no rule for that. Big pads and cards that want the heavier ring add the `game-focus` class (3px, offset 3px); only a different look (e.g. an inset ring) gets a rule in the game's CSS.
- Pure label builders (e.g. `tileLabel` in `wordle-logic.js`) live in the logic file and are tested.
- Never change visible button text just for accessibility: the screen tests click by it.

## Code style

- 2-space indent, single quotes, semicolons, trailing commas in multi-line literals.
- Named `function` declarations for module-level and inner functions; arrow functions for handlers and callbacks.
- Module constants in `UPPER_SNAKE` at the top of the file.
- Clamp numbers with `clamp`; random numbers with `randomInt`/`shuffle` from `core/math.js`.
- Comments are rare: only where code cannot speak for itself. Never narrate history.
- Best-effort browser APIs (wake lock, storage, share, clipboard) are wrapped in `try/catch` and degrade silently.
