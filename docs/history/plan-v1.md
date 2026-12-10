# Party Game Manager — original scope and subagent plan (history)

> **Out of date: kept for history only.** This is the plan the first build followed. Much has changed since: the per-section AES sealing was replaced by one compressed, scrambled block; there are 21 game types, 15 themes, open parties, plus-ones, a party passport and a built-in Photo Booth. For how the app works now, read [CLAUDE.md](../../CLAUDE.md) (contracts) and [docs/architecture.md](../architecture.md) (structure).

## Context

Build a mobile-first, serverless party game site on GitHub Pages. A host builds a party in a wizard; the whole party (games, answers, guest keys) is packed into one URL and printed as a QR code. Guests scan it, enter a 3-character key, and play. Nothing leaves the phone. It should be built fast by reusing the `echodgesdev/lead-sheets` app shell.

**What the research found:** lead-sheets is plain JavaScript ES modules with no build step, no npm and no dependencies. Its shell, styling tokens, modal/toast/controls and a compress-to-URL helper are reusable. Its music code is not. It has no QR code, no wizard and only 2 themes.

**Your decisions:** one QR with a size meter · host PIN · trivia shows a live running score.

## Key design choices (Fable's part — the contracts everything else builds on)

| Topic | Choice | Why |
|---|---|---|
| Stack | Same as lead-sheets: vanilla ES modules, no build, hand-written service worker | Fastest; direct file reuse; works offline at the party |
| Where data sits in the URL | Hash fragment `…/#/p/<code>`, not a `?query` | The fragment is never sent to GitHub, and the lead-sheets router already reads it |
| QR capacity | Code uses a 41-character uppercase alphabet so the QR can use its denser "alphanumeric" mode | About 2,800 bytes of party data instead of about 2,170 with base64 (+29%) |
| Size meter | Live "% of QR used" in the wizard; blocks Finish when over 100%, warns above 60% ("print it large") | Your choice |
| Secrets | Four kinds of sealed section inside the code, each opened by a different key (below) | Guests cannot read answers, other guests' missions, or locked games from the URL |
| Guest progress | `localStorage`, keyed by party id + game id | Survives reloads; survives a re-scan when the game did not change |
| App URL in the QR | Built from `location.origin + location.pathname` | No repo name hard-coded |

### Sealed sections

| Section | Opened with | Holds |
|---|---|---|
| Public | nothing (compressed only) | Party name, theme, game list; full definition of unlocked games |
| Host | Host PIN (4–6 chars) | Guest names + keys, every game lock code |
| Guest (one per guest) | That guest's 3-char key | Their name and their secret agent mission(s) |
| Locked game (one per locked game) | The game's access code (3–6 chars) | That game's full definition |

The host PIN opens the host section, which holds every other key, so the host can see everything with no duplicated data. Sealing = PBKDF2 key + AES-CTR from the browser's built-in WebCrypto (no library). Not Fort Knox by design.

### Shared contracts (frozen before parallel work starts)

```js
// Party model (in memory)
party = { id, name, theme /*0-11*/,
  games:  [{ id, type, name, lock /*code|null*/, def /*null while locked*/ }],
  guests: [{ name, key, secrets: { [gameId]: text } }] }   // host sees all; guest sees self

// js/data/codec.js
encodeParty(party, hostPin) -> Promise<code>
openParty(code) -> Promise<{ party, asGuest(key), unlockGame(gameId, code), asHost(pin) }>

// js/games/<type>.js — one module per game, default export
{ type, label, icon,
  blank(),                       // new empty definition for the wizard
  validate(def),                 // -> list of problems
  editor(def, onChange, ctx),    // wizard form body
  play(root, ctx),               // guest screen; returns cleanup. ctx = { def, state, save, guest, isHost }
  answerKey(def, ctx),           // host answer-key view (or null)
  summary(def, state) }          // badge on the game card, e.g. "3/5", "40 pts"
```

Binary layout for the codec agent: `[version][party id ×3][salt ×4]` then sections `[kind][length ×2][data]`; each section body is `[flag raw|deflate] + bytes` (smaller wins); sealed sections prepend 2 check bytes, then AES-CTR with the section index as the counter; a new salt on every save; text form is base-41 (`0-9 A-Z - . : + $`, 3 chars per 2 bytes) ending in the version digit.

### Routes

| Route | Screen |
|---|---|
| `#/` | Home: Start a party · Edit a party · Resume last party |
| `#/new`, `#/edit` | Wizard (edit = paste code or full URL + host PIN, with the "everyone must re-scan" warning) |
| `#/p/<code>` | Import: decode, store, redirect to the short route below |
| `#/party/<id>` | Host or guest? → key or PIN → lobby of game cards (locked ones ask for the access code) |
| `#/party/<id>/game/<gid>` | Play a game |
| `#/party/<id>/host[/guests\|/keys\|/qr]` | Host: Edit games, Guest list (tap a guest → private modal), Answer keys + lock codes, QR (show / print / copy link) |

### Game rules as scoped

| Game | Host sets | Guest sees | Host sees |
|---|---|---|---|
| Wordle | Words (4–7 letters), one per round | Standard 6-guess colour rules, multi-round; any letters accepted (no dictionary) | All words |
| Scavenger hunt | Items to find | Checklist with progress | — |
| Trivia | Multiple-choice questions, points each; **access code required** | No right/wrong shown, answers final, live running score, total at end | Correct answers + points |
| Secret agent | A mission per guest | Their own mission (press-and-hold to reveal) | Every guest's mission |
| White elephant | Participant list (can copy the guest list) | Participants + "host has the order" | Random order, saved on host phone, reshuffle button |
| Party checklist | Itinerary lines with optional times | Itinerary they can tick off | — |
| Puzzle slider | Image URL(s), each 3×3, 5×5 or 7×7 | Always-solvable shuffle, move count, timer | — |

Any game can be "locked behind an access key". A host can add the same game type more than once, each with its own name.

## Reuse from lead-sheets

| Reuse | Files |
|---|---|
| As-is | `js/core/{dom,svg,events,compress,files,autosave,smooth-height,wakelock,time}.js`, `js/components/{modal,toast,controls}.js`, `test/{harness.js,index.html}` |
| With changes | `index.html`, `manifest.webmanifest`, `sw.js`, `js/app.js`, `js/routes.js`, `js/strings.js`, `js/data/theme.js` (2 → 12 themes), `css/app.css` (keep tokens + first ~1,100 lines of chrome), `js/core/icons.js`, `js/components/{rows,parts,share}.js`, `js/data/prefs.js`, `conventions.md` → `CLAUDE.md` |
| Not reused | All `js/sheet`, `js/audio`, music components, `css/sheet.css`, `css/keybar.css` |

New pieces with nothing to copy: QR code, wizard, 12 themes, codec/sealing, the 7 games.

## Work breakdown — 14 subagent tasks in 4 waves

```
Wave 1  Foundation ──┬─> Wave 2 (9 in parallel) ──┬─> Wave 3 (3 in parallel) ──> Wave 4 Integration + QA
        (1 agent)    │   codec · QR · themes ·    │   guest flow · host flow ·
                     │   store · 5 game agents    │   wizard
```

Every task owns its own files, so parallel agents never edit the same file. Wave 1 creates stubs (7 game modules, all views, routes) so later agents only fill in their own file.

| # | Task | Model | Owns | Needs |
|---|---|---|---|---|
| 1 | **Foundation.** Copy/prune lead-sheets shell into this repo; router with all routes pointing at stub views; game registry + 7 stub game modules; `dev/game.html?type=…` harness that mounts one game with sample data; Node test runner beside the browser one; `CLAUDE.md` with conventions + the contracts above | Opus | repo skeleton, `js/app.js`, `js/routes.js`, `css/app.css`, `js/games/index.js`, `dev/`, `test/` | — |
| 2 | **Codec + sealing.** Binary layout, base-41, PBKDF2/AES-CTR, `encodeParty`/`openParty`; tests incl. wrong-key cases and a "typical party" fixture that reports bytes used | Opus | `js/data/codec.js`, `js/core/{seal,base41}.js`, tests | 1 |
| 3 | **QR.** Vendor the QR library, render to SVG with byte-mode prefix + alphanumeric payload, `usage(url)` for the meter, print stylesheet (full-page code + party name) | Sonnet | `js/vendor/qrcode.js`, `js/components/qr.js`, `css/print.css` | 1 |
| 4 | **Themes.** 12 named palettes as `:root[data-theme]` token blocks, contrast-checked (AA) by a small script, swatch picker component | Sonnet | `css/themes.css`, `js/data/theme.js`, `js/components/theme-picker.js` | 1 |
| 5 | **Party store.** localStorage for imported parties, guest key, host PIN, unlocked codes, per-game progress, wizard draft, last party | Sonnet | `js/data/party-store.js`, tests | 1 |
| 6 | **Wordle** (scoring logic incl. duplicate letters, on-screen keyboard, rounds) | Sonnet | `js/games/wordle*.js`, `css/games/wordle.css`, tests | 1 |
| 7 | **Trivia** (question flow, final answers, live score, answer key) | Sonnet | `js/games/trivia*.js`, css, tests | 1 |
| 8 | **Secret agent** (per-guest mission editor, hold-to-reveal, host table) | Sonnet | `js/games/agent*.js`, css | 1 |
| 9 | **Puzzle slider** (3/5/7 grids, solvable shuffle, tile slicing by CSS, broken-image handling) | Sonnet | `js/games/slider*.js`, css, tests | 1 |
| 10 | **List games**: scavenger hunt, party checklist, white elephant (one shared list editor) | Sonnet | `js/games/{hunt,checklist,elephant}.js`, `js/components/list-editor.js`, css | 1 |
| 11 | **Guest flow.** Import view, host/guest choice, key entry, lobby cards with lock + unlock modal, game screen wrapper | Sonnet | `js/views/{import,party,game}.js` | 2, 4, 5 |
| 12 | **Host flow.** Dashboard, guest list + private show-to-guest modal, answer keys + lock codes, QR screen | Sonnet | `js/views/host*.js` | 2, 3, 5 |
| 13 | **Wizard.** Home, new/edit, name + theme with live preview, guests with auto keys, add-game modal (type, name, lock box, game editor), size meter, PIN, re-scan warning | Opus | `js/views/{home,wizard}.js`, `js/components/{wizard,add-game}.js` | 2, 3, 4, 5, games' `editor()` |
| 14 | **Integration + QA.** Service worker asset list, full run-through at phone size, fix seams between tasks, README with host instructions | Opus | `sw.js`, `README.md`, cross-cutting fixes | all |

Fable is needed only for this plan and, optionally, a short review of task 2's fixture numbers and the final result. I will run the waves from this session with the Agent tool, one model per row above.

## Needs your OK (covered by approving this plan)

- Copy files from your public `lead-sheets` repo (temporary clone outside the project folder).
- Download one file: `qrcode.js` from `github.com/kazuhikoarase/qrcode-generator` (MIT licence, about 60 KB), saved as `js/vendor/qrcode.js`.
- `git init` in `C:\Users\edward.hodges\Documents\Chris`. No commits or pushes unless you ask; you create the GitHub repo and turn on Pages.

## Risks and limits

| Risk | Handling |
|---|---|
| Party does not fit one QR (about 2,800 bytes ≈ 4–5k characters of host text) | Size meter; task 2 measures a typical party first, before the UI waves depend on it |
| Dense QR is hard to scan | Print view uses a full page; meter warns above 60% |
| Guest not on the list (plus-ones) | Out of scope for v1; host can add spare "Guest 1…" names in the wizard |
| Slider images need the internet and long URLs eat QR space | Stated in the wizard; images are the only network use |
| Short keys can be guessed by a determined guest | Accepted ("not Fort Knox") |

## Verification

1. `node test/run-node.mjs` — codec round-trip, wrong PIN/key rejected, base-41, Wordle scoring, slider solvability, store.
2. Serve the folder locally and open it in the Browser pane at phone size (375×812); walk the full path: Start a party → add one of each game → Finish → open the generated link → guest key → play each game → host PIN → guest list, answer keys, QR.
3. Edit path: paste the link, change a game, confirm the re-scan warning and that old progress for unchanged games survives.
4. Size check: the typical-party fixture stays under 100% and the meter blocks an oversized party.
5. You: print the QR page and scan it with a real phone (iOS and Android cameras) — the one check that cannot be automated here.
