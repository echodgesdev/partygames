# Architecture and the path to a shared engine

How Party Games is built, where each kind of code lives, and which parts could become a **universal rendering engine** shared with other projects. CLAUDE.md holds the day-to-day contracts (APIs, data shapes, routes); this file holds the structure and the reasons behind it.

Party Games started by copying the app shell of `lead-sheets` and pruning it. The next project should not have to do that: it should start from the engine described in [Extraction plan](#extraction-plan).

## Principles

| Principle | What it means in code | Why |
|---|---|---|
| No build, no dependencies | Plain ES modules loaded as files; `package.json` only says `"type": "module"` | Nothing to install or upgrade; any static host works; files run as written |
| Offline first | A hand-written service worker caches an explicit asset list | Parties happen where the signal is bad |
| State in the link | The whole party is one compressed, base-41 code in the URL hash, printed as a QR | No server, nothing leaves the phone |
| Mobile first | Designed at 375×812; 44 px touch targets; safe areas handled once | Guests play on phones |
| Tokens only | Every colour, radius, shadow and easing is a CSS custom property; themes swap token sets | One stylesheet serves 15 themes, including a user-made one |
| DOM through builders | `div()`, `button()`, `svg()`… from `core/dom.js` and `core/svg.js`; never `createElement` or HTML strings | Consistent markup, no injection risk, easy to read |
| Logic apart from DOM | Pure rules live in `*-logic.js` files with no DOM | Tested under Node and the browser alike |
| One way to do each thing | One modal, one toast, one confirm, one end card, one live region, one timer | Changes land in one file, not twenty |

## Layers

Folders are layers. A module imports only from its own layer or below. `test/layers.test.js` enforces this by import path (Node only).

```
 Shell        js/app.js · js/routes.js · js/strings.js       router, route table, shared chrome text
   │
 Views        js/views/*.js                                  routed screens: mount(root, params) -> cleanup
   │
 App UI       js/components/ (party-bar, wizard, passport,   UI that knows about parties
   │            print-pack, theme-picker, party-logo…)
   │
 Games        js/games/<type>.js + <type>-logic.js           plug-in modules behind one contract
   │
 UI kit       js/ui/ (modal, rows, controls, toast,          generic UI: knows nothing about parties
   │            list-editor, share, parts, qr, result-card,
   │            game-kit)
   │
 Data         js/data/*.js                                   storage, codec, session, themes, juice
   │
 Core         js/core/*.js                                   app-agnostic engine; imports only core
```

**The UI kit / App UI split is in the folders.** Games import the generic half (`js/ui/`: modal, rows, list editor, end card, game kit); the app half (`js/components/`) imports games. Before the split both lived in `js/components/`, which put games both above and below one folder.

What each layer may import (the `ALLOWED` table in `test/layers.test.js`):

| Layer | May import |
|---|---|
| `core/` | `core/` |
| `data/` | `data/`, `core/` |
| `ui/` | `ui/`, `data/`, `core/`, `vendor/`, `strings.js` |
| `games/` | `games/`, `ui/`, `data/`, `core/`, `strings.js`, `routes.js` |
| `components/` | `components/`, `ui/`, `games/`, `data/`, `core/`, `vendor/`, `strings.js`, `routes.js` |
| `views/` | everything except `app.js`; only `app.js` and other views import a view |

Listed exceptions (each with its reason in the test): `ui/parts.js` → `routes.js` (`mountNotFound`'s home link), `data/codec.js` → `routes.js` (party and invite links), `games/photobooth.js` and `games/photobooth-share.js` → `components/party-logo.js` (the booth draws the party logo; goes away with seam 3).

## Where new code goes

| You are writing… | Put it in | Notes |
|---|---|---|
| A routed screen | `js/views/<name>.js` | Exports `mount(root, params)` returning cleanup. Add the route in `routes.js` |
| UI used by more than one screen that knows about parties | `js/components/<name>.js` (App UI) | e.g. `party-bar.js`, `passport.js` |
| Generic UI with no party knowledge | `js/ui/<name>.js` (UI kit) | Must not import from `components/`, `games/`, `views/`, `data/session`, `data/codec`. Candidates for the engine |
| A new game | `js/games/<type>.js`, pure rules in `<type>-logic.js`, CSS in `css/games/<type>.css` | Follow the game module contract in CLAUDE.md; use the game kit |
| Rules with no DOM | A `*-logic.js` beside the module that uses it, or `js/core/` if app-agnostic | Tested in `test/` |
| Something persisted on the phone | `js/data/` through `prefs.js` | Never touch `localStorage` directly |
| Something app-agnostic (timing, maths, audio, compression) | `js/core/` | Imports only `core/`; no `document` at load |
| Theme tokens | `css/themes.css` (written by hand), textures by `dev/textures.mjs` | Never raw colours elsewhere |
| A dev tool | `dev/` | Node scripts (`.mjs`) or dev pages; never shipped in `sw.js` |

Never create a folder named after a screen. A file that grows past ~500 lines usually hides a second module (as Photo Booth's sharing code did).

## Engine or app: today's inventory

**Engine** = could move into a shared library unchanged or with a small seam. **App** = Party Games only.

| Area | Files | Verdict | Seam needed |
|---|---|---|---|
| DOM and SVG builders | `core/dom.js`, `core/svg.js` | Engine | `cls` state names are generic already |
| Icons | `core/icons.js` | Engine mechanism, app icon set | Split the renderer from the icon table |
| Events, maths, time | `core/events.js`, `core/math.js`, `core/time.js` | Engine | — |
| Compression and text codes | `core/compress.js`, `core/base41.js` | Engine | — |
| Feel: haptics, sounds, count-up | `core/feel.js`, `core/sound.js` | Engine | — |
| Confetti | `core/confetti.js` | Engine | — |
| Turn timer | `core/turn-timer.js` | Engine | — |
| Files, autosave, wake lock, smooth height | `core/files.js`, `core/autosave.js`, `core/wakelock.js`, `core/smooth-height.js` | Engine | — |
| Modal, toast, controls, rows, list editor, share | `ui/modal.js`, `toast.js`, `controls.js`, `rows.js`, `list-editor.js`, `share.js` | Engine (UI kit) | Shared strings come from `strings.js`; pass them in or keep a kit strings file |
| Header, card, info tip, meter, code field | `ui/parts.js` | Engine (UI kit) | `headerBar` is generic; keep party specifics in `party-bar.js` |
| QR render and size | `ui/qr.js`, `vendor/qrcode.js`, `vendor/jsQR.js` | Engine | — |
| End card, game kit | `ui/result-card.js`, `ui/game-kit.js` | Engine | They call `celebrate()`/`feel()` from `data/juice.js`; inject a feel provider |
| Theme mechanism | `data/theme.js`, `data/custom-theme.js`, `dev/contrast.mjs`, `dev/textures.mjs` | Engine mechanism, app theme list | Separate "apply a token set" from the 15-theme table |
| Juice (theme celebrations) | `data/juice.js` | Engine mechanism, app table | Same split: `celebrate(theme)` vs `JUICE` |
| Prefs storage | `data/prefs.js` | Engine | Make the `party.` prefix a parameter |
| Router and transitions | `app.js`, `routes.js` | Engine pattern, app routes | A tiny `createRouter(routeTable, mounts)` |
| Party logo renderer | `components/party-logo.js` | Engine renderer, app designs | Split spec-driven renderer (HTML + canvas) from the `LOGOS` table |
| Base CSS | `css/app.css`, `header.css`, `result-card.css` | Engine | Already token-only |
| Test harness | `test/harness.js`, `test/run-node.mjs`, `test/run.js`, screen-test driver in `screens.test.js` | Engine | Split the driver (`app.click`, `waitText`, `seeButton`) from the app's flows |
| Dev server, service worker | `dev/serve.mjs`, `sw.js` | Engine pattern | Generate `ASSETS` from the folders instead of a hand list |
| Codec, store, session, backup | `data/codec.js`, `party-store.js`, `session.js`, `backup.js` | App | — |
| Games | `js/games/` | App (the contract is an engine idea) | — |
| Wizard, passport, party bar, print pack, splash, theme picker, style builder | `js/components/` | App | — |
| Views | `js/views/` | App | — |

## Patterns worth keeping

### Views
`mount(root, params)` builds the screen and returns a cleanup function. Listeners on `window`/`document` take a `signal` from one `AbortController`; cleanup aborts it, clears timers and sets a `disposed` flag that async work checks. Screens re-render by replacing children from state in a `renderX()` function. No framework, no virtual DOM: the screens are small enough that rebuilding is cheaper than diffing.

### Plug-in modules behind one contract
Every game is a module with the same shape (`blank`, `validate`, `editor`, `play`, `answerKey`, `summary`, optional `done`). The wizard, lobby, passport, print pack and harness work on any module without knowing its rules. `test/games.test.js` checks every module against the contract. This is the most reusable idea in the app: any "collection of activities" product can use it.

### One kit for shared behaviour
Cross-cutting behaviour lives once: `liveRegion()` for announcements, `endGame()` for end screens, `turnTimer()` + `paintTension()` for countdowns, `.sr-only` and `.game-focus` for accessibility. Before the kit existed, one feel change touched about 60 files; now it touches one.

### Feel
`feel(kind)` (haptic + optional sound) for every feedback moment; `celebrate()` for real wins, themed per party; `countUp()` for scores; a short beat before reveals. Quiet by default: sound is off until the player turns it on.

### Themes as token sets
A theme is a block of CSS custom properties. The page, the logo, the confetti and canvas drawings all read tokens, so a new theme is one block plus a logo and a celebration entry. The custom theme derives every token from three colours and nudges shades until every contrast pair passes (`customTokens`), the same pairs `dev/contrast.mjs` checks for built-in themes.

### State in a link
The party is one JSON array, deflate-compressed, scrambled and written in base-41 so the QR can use its dense alphanumeric mode. Rules that keep it small: short keys, arrays over objects, no defaults stored, optional items appended at the end. Every feature that adds bytes reports its QR cost.

### Tests in two runners
DOM-free tests run under Node and in the browser from the same files. `screens.test.js` drives the real app in a hidden iframe (home, wizard, every game as guest and host) and fails on any uncaught error. Dev harness pages (`dev/game.html`) mount one game with sample data and switches for host, plus-one, theme and editor views.

## Seams to fix before extracting

In order; each is small and can land on its own.

1. ~~**Split `js/components/`**~~ **Done.** `js/ui/` (UI kit: modal, toast, controls, rows, list-editor, share, parts, qr, result-card, game-kit) and `js/components/` (App UI). The layer rule holds by folder and `test/layers.test.js` checks it; games import only `ui/`, `data/`, `core/` (Photo Booth's party logo is the one listed exception).
2. **Inject feel into the kit**: `result-card` and `game-kit` take `celebrate`/`feel` from a small provider set by the app, instead of importing `data/juice.js`.
3. **Split tables from mechanisms**: icon set vs icon renderer, theme list vs `applyTheme`, `JUICE` vs `celebrate`, `LOGOS` vs logo renderer.
4. **Parameterise storage**: the `party.` prefix in `prefs.js`.
5. **Router factory**: move the route-change, view-transition and cleanup logic of `app.js` into `createRouter()`; keep the route table in the app.
6. **Generate `sw.js` ASSETS** from the folders with a dev script, so new files can't be forgotten.
7. **Split the screen-test driver** from the app's flows.

## Extraction plan

When a second project wants the engine:

```
engine/
  core/        dom, svg, icons (renderer), events, math, time, compress, base41,
               feel, sound, confetti, turn-timer, files, autosave, wakelock, smooth-height
  ui/          modal, toast, controls, rows, list-editor, share, parts, qr, result-card, game-kit
  theme/       applyTheme, customTokens, contrast pairs, texture generator, logo renderer
  data/        prefs
  router/      createRouter + view transitions
  css/         base.css (tokens + chrome), header.css, result-card.css
  test/        harness, node runner, browser runner, screen-test driver
  dev/         serve.mjs, contrast.mjs, textures.mjs, sw asset generator
```

1. Fix the seams above inside Party Games first, with its tests green.
2. Copy `engine/` into its own repository (no build step, so "publish" is a copy or a git submodule; no npm).
3. Point Party Games at it and delete the copies; the tests prove nothing changed.
4. The new project starts from `engine/`, a theme block, a route table and its own modules.

## Lessons from lead-sheets to Party Games

| Then | Now | Carry forward |
|---|---|---|
| Copied the shell and pruned the music code | A documented engine/app split | Start new projects from the engine |
| 2 themes | 15 token sets + a user-made one with guaranteed contrast | Themes are data, not CSS forks |
| Per-feature UI copies | One kit (live region, end card, timer, focus) | Add shared behaviour to the kit first |
| Hand-checked layouts | Screen tests that drive every flow | Test flows, not just functions |
| Security by sealing sections | One compressed block, scrambled | Measure QR cost before adding crypto back |
