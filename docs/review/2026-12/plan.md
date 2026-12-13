# Party Games review — recommendations and agent levels

## Context

You asked for a review of the app in three parts (UX, the English of the built-in content, and reusable code), plus a fix for Quick Play word searches. This file is the deliverable: one list of recommendations, each with the level of agent that can do it. Nothing has been changed yet.

**How it was reviewed:** five read-only reviewers (UX, wording ×2, JS, CSS), my own walk-through at 375×667 in the browser, and a 1,200-grid word search simulation. I re-checked the top findings in the code; rows marked *(check)* are not confirmed.

| Level | Use it for |
|---|---|
| **Haiku** | Mechanical edits with exact instructions (string swaps, deletions, renames) |
| **Sonnet** | A scoped fix or refactor in a few files, with tests to lean on |
| **Opus** | Cross-cutting work that needs design judgment or touches many games |
| **Fable** | A product or contract decision first; cheaper agents then build it |

Totals: 9 fix-first, 27 UX, 9 wording batches, 27 JS, 22 CSS.

---

## A. Fix first (bugs and party-day risks)

| ID | Recommendation | Evidence | Effort | Agent |
|---|---|---|---|---|
| A1 | **Word search layout.** Place words so directions are balanced, words on the same line never overlap, and words in the same direction do not sit side by side. Also cap words by letter budget (about 30% of the grid; 10×10 → 6–8 words) and skip a word contained in another chosen word. | Simulation: 55% of easy grids have 80%+ of words in one direction; 5.9 side-by-side pairs per grid. With both fixes: 0% and 0. Fewer words alone only gets to 43%. `js/games/wordsearch-logic.js` `placeAll`; `js/components/demo-logic.js:123` count cap | M | Sonnet (I have a working prototype of the placing rule to hand over) |
| A2 | **Wordle on short phones.** Enter and Backspace sit below the screen at 375×667 (y = 667–717), so each guess needs a scroll. Size tiles from screen height like Crossword does. | Measured in the browser. `css/games/wordle.css:3`, `:293` (`max-height: 640px` rule starts too late) | S | Sonnet |
| A3 | **Sideways scroll inside games.** The game screen is its own scroll box, so last turn's app-wide guard does not reach it. Add `overflow-x: hidden` (or clip) to `.guest-game`. The wheel itself is already fixed. | `css/views-guest.css:10` (`overflow-y: auto` makes x scroll too); Mixer ±32px, Trivia 16px, White Elephant 14px slides | S | Sonnet (check Mixer, Trivia, Elephant) |
| A4 | **Back button with a pop-up open.** A dialog or help bubble stays on top of the next screen. Close open dialogs on every screen change. | Seen in the browser: the "access code" bubble followed me into two games. `js/ui/modal.js:68-99`, `js/app.js:154` | S | Sonnet |
| A5 | **Failed load = stuck "Loading".** If opening a party fails after decode, or one game's saved data is bad, the screen or the whole lobby goes blank. Catch it and show "not found"; wrap each game's `play`/`summary` safely. | `js/data/session.js:142-144`, `js/views/game.js:22-59`, `js/views/party.js:299` | M | Opus |
| A6 | **Auto-reload mid-game.** A new app version reloads the page at once and loses a turn in progress. Wait for the next screen change. | `js/app.js:147-150` | S | Sonnet |
| A7 | **Storage full is silent.** Booth photos can fill storage; after that every game's save fails with no message. Show one toast. | `js/data/session.js:269`; only `photobooth.js:175` checks | S | Sonnet |
| A8 | **Confetti only for real wins.** It fires after any charades/headbands turn with 1+ point, any trivia score above 0, and every Wordle word. | `js/games/word-turns.js:125-128`, `trivia.js:303`, `wordle.js:394` | S | Sonnet |
| A9 | **Freeze the seeded random.** Three copies of `hashSeed`/`mulberry32` exist; if one drifts, every bingo, mixer and would-you-rather card re-deals. Keep one copy in `core/math.js` and add a test that pins its output. | `js/games/bingo-logic.js:51-97`, `wordsearch-logic.js:41-59`, `js/core/math.js:26-53` | S | Haiku |

---

## B. UX

| ID | Recommendation | Evidence | Effort | Agent |
|---|---|---|---|---|
| U1 | After an edit, say "Party updated: everyone must scan this new code. Reprint posters and slips." Add a TV Mode button there. | `js/views/host-qr.js:15`, `js/components/wizard.js:43` | S | Sonnet |
| U2 | Decide how a host can tell guests are on an old copy of the party (for example a "Saved 7:42 PM" line on lobby and TV). | `js/views/import.js:32` | M | Sonnet (decided: F1) |
| U3 | Print each guest's own invite QR on their key slip (no key to type). Fall back to the key when the code is too dense. | `js/components/print-pack.js:21,59-67`, `js/views/host-guests.js:82` | M | Opus |
| U4 | Welcome screen: keep "I'm A Guest" big; make "I'm The Host" a small link. | `js/views/party.js:197-219` | S | Sonnet |
| U5 | Add a guest-facing "How To Play" for each game behind an info button in the game header. | Rules exist only as host `help`: `js/components/add-game.js:185` | M | Sonnet (decided: F2) |
| U6 | End card: add a primary "More Games" button back to the lobby; make Share secondary. | `js/ui/result-card.js:38-42` | M | Opus (one task with U7, U12, A8, J8; contract F3) |
| U7 | One replay pattern for all games ("Play Again" in the end card, confirm when it clears progress). | `slider.js:36`, `wyr.js:90`, `scatter.js:80` | M | Opus |
| U8 | Quick Play: do not hide the trivia code behind a small "i". Show "The code is DEMO" inside the unlock pop-up (and remove the empty row there). | Seen in the browser. `js/components/demo.js:22,81` | S | Sonnet |
| U9 | Letter Categories: confirm before "I'm Done" ends the round. | `js/games/scatter.js:371-373` | S | Haiku |
| U10 | Secret Santa and Spy: confirm before "Draw Again" / "Deal Again", as Werewolf does. | `santa.js:176-189`, `spy.js:156-182` | S | Haiku |
| U11 | People Bingo: default to 4×4 (5×5 text is 10.5px and clipped). | `css/games/bingo.css:132-133` | S | Sonnet |
| U12 | People Bingo: build the end card once (it re-animates on every tap after the first line). | `js/games/bingo.js:191-209` | S | Sonnet |
| U13 | Spy host screen: hide the current place behind Show/Hide. | `js/games/spy.js:399-402` | S | Sonnet |
| U14 | Werewolf / Spy reveal: same border color for every role (red gives the role away at a glance). | `css/games/werewolf.css:43`, `spy.css:36` | S | Haiku |
| U15 | Secret Agent: flag guests with no mission in the wizard. | `js/games/agent.js:40-42` | S | Sonnet |
| U16 | Host empty states ("no games", "no guests"): add an "Edit Party" button. | `js/views/party.js:332`, `host-guests.js:80` | S | Sonnet |
| U17 | Edit mode: Back and Discard return to the party, not Home. | `js/views/wizard.js:245-247,301` | S | Haiku |
| U18 | Tap targets to 44px: info tips (32), toggles (32), steppers (32), chips (36), modal close (36), host dock (38), carousel dots (22×40), crossword cells (25). | `css/app.css:320,489,566,1300`, `header.css:298`, `passport.css:365` | M | Sonnet |
| U19 | Lobby: put the install tip below the games (it shifts cards 3.6s after load). | `js/views/party.js:336-339` | S | Haiku |
| U20 | Install tip on iPhone promises "find this party later", but a Home Screen app may have empty storage. Test on an iPhone, then fix the wording. *(check)* | `js/ui/install.js:9-13` | S | Opus (needs a device) |
| U21 | Letter Categories: keep the clock when a guest leaves mid-round and comes back. | `js/games/scatter.js:149` | M | Sonnet |
| U22 | Word Search 12×12 and 15×15: the grid blocks scrolling to the word list. | `css/games/wordsearch.css:25` | M | Opus |
| U23 | Mixer: undo toast when un-asking; scroll the changed card into view. | `js/games/mixer.js:258-268` | S | Sonnet |
| U24 | Small game fixes: Trivia end text only when answers are hidden (`trivia.js:281`); Hunt/Checklist end card above the list (`hunt.js:100`); Headbands end-turn X is a hold (`headbands.js:215`); Spy shows the round hint as text (`spy.js:213`); White Elephant guests see "Waiting For The Host" (`elephant.js:103`). | as listed | S each | Sonnet (one batch) |
| U25 | Photo Booth: separate iPhone and Android steps when the camera is blocked. | `js/games/photobooth.js:42,252` | M | Sonnet |
| U26 | Guest List: sort A–Z or add a filter. | `js/views/host-guests.js:145` | S | Sonnet |
| U27 | Home: "Continue Setting Up your party" is cut off and mixed case. Shorten to "Finish Your Party". Stopwatches in Crossword and Word Search keep counting while the phone is locked. | `js/views/home.js:22,25`; `crossword.js:316`, `wordsearch.js:233` | S | Sonnet |

**Keep doing:** confirms before deleting; auto-submit key entry; screen stays awake in games; secrets hide on release; Home and QR screens fit small phones.

---

## C. Wording (English audit)

About 230 items found; most are small. Grouped into batches. Exact fixes are in the appendix.

| ID | Recommendation | Count | Effort | Agent |
|---|---|---|---|---|
| W1 | Fix real errors in Quick Play content (typos, broken questions, wrong grammar). Examples: "thankfu", "Has a October birthday", "Which potato nickname is 'spud'?", "Feast of the Seven" with no verb. | 14 | S | Haiku |
| W2 | Fix real errors in word packs, in place (same position). Examples: "Santa Clause", "Gingerale", "Anthony and Cleopatra", "Dont Stop Believin", "Destinys Child", "Grey seal". Check `dev/packs.mjs` allows a spelling fix; some fixes create a duplicate of an existing word. | ~35 | S | Sonnet (pack rules need care) |
| W3 | UI labels that break Title Case or name a button wrongly: "End turn", "Start again", "Press 'Deal rounds'", "Edit party", "Coming up", "choose I'm a guest". | ~15 | S | Haiku |
| W4 | One name per thing, everywhere (decided: F6). | ~25 strings | S | Haiku |
| W5 | One punctuation style: "…" not "..." (9 places); straight apostrophes; "!" on all greetings; quote song and movie titles the same way. | ~40 | S | Haiku |
| W6 | Clearer error messages that say what to do next ("Could not share. Try Copy Link."; drop "#/p/" and "(https)" jargon; "under 61 characters" → "60 characters or fewer"). | 9 | S | Sonnet |
| W7 | Trivia with two defensible answers or a shaky fact: Advent candles (4 vs 5), "Advent" meaning, leprechaun, Thriller 1982, roasted beans, plants' gas. | 8 | S | Sonnet (fact check) |
| W8 | Awkward or non-parallel prompts (would-you-rather pairs, bingo squares without "Has…", wheel entries with no verb). | ~35 | S | Sonnet |
| W9 | Your call, not errors: adult items in family recipes (Die Hard, champagne, Glühwein); the same prompt in two recipes (about 10); near-duplicate pack words (Gift/Gifts, about 90 pairs, cannot be deleted, only left alone). | 8 swaps | S | Haiku (decided: F7) |

---

## D. Code consolidation (JS)

| ID | Recommendation | Sites | Payoff | Effort | Agent |
|---|---|---|---|---|---|
| J1 | One screen loader for party screens with error handling (pairs with A5). | `game.js`, `host-common.js`, `party.js`, `tv.js` | No dead screens | M | Opus |
| J2 | Hunt and Checklist are ~90% the same file: build both from one `checkGame(...)`. | `hunt.js:46-127`, `checklist.js:60-144` | −110 lines | S | Sonnet |
| J3 | One shared screen for the four secret games (badge, note, hold-to-reveal). | `agent.js`, `santa.js`, `werewolf.js`, `spy.js` | −80 lines | M | Sonnet |
| J4 | One `codeEntry` widget for key, PIN and access code (three copies; none recovers if the check throws). | `party.js:120-154,221-245,250-284` | −50 lines, no stuck field | M | Sonnet |
| J5 | One "names list + Fill From Guests" editor. | `elephant.js:52`, `draw.js:75`, `wheel.js:72` | −50 lines | S | Sonnet |
| J6 | One `stopwatch` (pauses when hidden) for Crossword, Word Search, Slider. | `crossword.js:316`, `wordsearch.js:233`, `slider.js:219` | −30 lines, true solve times | S | Sonnet |
| J7 | One `turnClock` for the four timed games; one `tickingCountUp`. | `charades.js:100`, `headbands.js:195`, `scatter.js:275`, `spy.js:335` | −50 lines | S | Sonnet |
| J8 | One `resultSlot` so end cards build once and celebrate once (pairs with A8, U6, U12). | 10 games | No double or missing celebration | M | Opus |
| J9 | Wordle uses the shared keyboard; one physical-key handler that ignores typing while a dialog is open. | `wordle.js:250-275,398-414`, `ui/keyboard.js` | −40 lines JS, −55 CSS | S | Sonnet |
| J10 | Shared shell for My Passport and Party Album (loading, empty state, image cleanup). | `passports.js:42-63`, `prints.js:22-36` | −35 lines | S | Sonnet |
| J11 | One `openCamera` (Join can start two cameras on a double tap and never stops one). | `join.js:104-171`, `photobooth.js:213-273` | Fixes camera left on | M | Sonnet |
| J12 | `saveFile` reports shared/saved/cancelled (today a failed share opens the share sheet twice). | `photobooth-share.js:407-424`, `core/files.js:21-31` | Fixes double share sheet | S | Sonnet |
| J13 | Move saved-state readers into logic files with bad-data tests (Werewolf host crashes on an unexpected shape). | `werewolf.js:138,395`, `slider.js:99-122`, `spy.js:86` | No crash on old data | S | Sonnet |
| J14 | One "unfinished draft?" rule and confirm (four places disagree). | `party-bar.js:101`, `demo.js:51`, `home.js:83`, `views/wizard.js:96` | One rule | S | Sonnet |
| J15 | QR box + Share/Copy row built once. | `party-bar.js:78`, `host-guests.js:32`, `host-qr.js:46`, `tv.js:38` | −25 lines | S | Sonnet |
| J16 | Rename leftover "demo" names to Quick Play (keep stored ids and old links working). | `demo.js`, `demo-logic.js`, routes, CSS classes | Clarity | M | Sonnet |
| J17 | Split `party.js` (welcome + code entry + lobby) and `slider.js` (editor vs play). | `party.js` 394 lines, `slider.js` 638 | Smaller files | M | Opus |
| J18 | Fix the one layer leak: the photo-strip renderer lives in a game but the album uses it; split `party-logo.js` (655 lines). | `photobooth-share.js:297-324`, `components/prints.js:8` | Removes the layer exception | M | Sonnet (decided: F8; do J22 first) |
| J19 | Delete dead code: `smooth-height.js`, `attachDialog`, `attachPopover`, `promptNumber`, `mountStub`, `dateTimeStamp`, unused wheel constants. Update `sw.js` and CLAUDE.md. | grep-verified, 0 uses | −140 lines | S | Haiku |
| J20 | `replayClass(node, cls)` for the 14 hand-written "restart animation" snippets. | 14 files | −30 lines | S | Haiku |
| J21 | One `clone()` (7 copies, two styles). | 7 files | −15 lines | S | Haiku |
| J22 | One date formatter and one `todayKey` (pairs with decision D2). | `parties-logic.js:7-33`, `print-pack.js:31-49`, `core/time.js` | One date look | S | Haiku |
| J23 | `plural()` and share-text helpers (41 inline plurals). | ~15 logic files | −40 lines | S | Haiku |
| J24 | `partyCard` shared by Home and My Parties; `listRow` for 9 hand-built rows; `numberPicker` for Spy/Werewolf. | `home.js:103`, `parties.js:48`; 9 sites; `spy.js:210`, `werewolf.js:275` | −80 lines | S | Haiku |
| J25 | `randomCode` / `randomItem` (7 copies). | 7 files | −15 lines | S | Haiku |
| J26 | Two different `labeledField` exports: rename the wizard one `pageField`. | `components/wizard.js:164`, `ui/rows.js:52` | No wrong import | S | Haiku |
| J27 | Add missing tests: `core/math`, `core/time`, list-editor, Secret Agent. | `test/` | Guards "never change" code | S | Haiku |

---

## E. CSS

| ID | Recommendation | Sites | Effort | Agent |
|---|---|---|---|---|
| C1 | Add a font-size scale (`--fs-xs` … `--fs-display`); ~295 raw sizes today, drifting (10.5, 12.5, 13, 14, 15, 17px). | all CSS, e.g. `app.css:442`, `bingo.css:133` | L | Haiku for exact matches, Sonnet for the rest (decided: F9) |
| C2 | One `.turn-clock` (warn/danger/pulse) instead of four copies. | `charades.css:134`, `headbands.css:231`, `scatter.css:45`, `spy.css:59` | M | Sonnet |
| C3 | Shared classes for the secret games (`.role-screen`, `.role-badge`, `.hold-out`). Pairs with J3. | `spy.css`, `werewolf.css`, `agent.css`, `santa.css` | M | Sonnet |
| C4 | Merge exact-duplicate animations: shake ×2, twinkle ×3, breathe ×3, pop ×2, rise-in ×3, tick-draw ×2 (about 75 keyframes in all). | list in the CSS review | S | Haiku |
| C5 | One `pop` animation with two variables for the 10 near-copies. | `wordle.css:96`, `bingo.css:194`, … | M | Sonnet |
| C6 | Reuse `.badge` (5 copies) and add `.btn.big` (11 one-off big buttons). | `charades.css:96`, `wheel.css:160`, … | S | Sonnet |
| C7 | One `.tick` check-mark circle (8 copies). | `hunt.css:90`, `mixer.css:117`, `bingo.css:143`, … | M | Sonnet |
| C8 | One `.panel` card/row (about 25 copies; three are identical twins). | `elephant.css:15`, `draw.css:71`, `hunt.css:66`, … | L | Opus |
| C9 | Delete dead CSS (grep-verified): `.slider`, `.search-pill`, `.row-item`, `.new-row`, `.modal-note`, `.hdr-alert` and 6 more. | `app.css:479-702`, … | S | Haiku |
| C10 | Delete 21 redundant `[hidden]` rules and 11 redundant `min-height: 44px`. | 14 files | S | Haiku |
| C11 | Merge same-selector duplicates (`.btn:active` ×2, `.card:active` ×2, `.home-title` in two files). | `app.css:162,1356`, `wizard.css:36` | S | Haiku |
| C12 | Trivia: give right and wrong answers an icon, not only a color. No new token is needed: text on the second accent color is already contrast-checked (`js/data/custom-theme.js:13`). | `trivia.css:179-187` | S | Sonnet |
| C13 | One focus ring token; inputs remove the outline and keep only a faint ring. | `app.css:624,1193` | M | Sonnet |
| C14 | Long text: set `overflow-wrap` once on the page; fix the Spy grid (`minmax(0, 1fr)`). | `spy.css:43`, 40+ repeats | S | Sonnet |
| C15 | Headbands (landscape): respect the notch on left and right. | `headbands.css:51-60` | S | Sonnet (needs a phone) |
| C16 | Move mis-filed styles into `home.css`, `carousel.css`, `list-editor.css`, `theme-picker.css` (add to `sw.js` and `index.html`). | `wizard.css:1-188`, `passport.css:300-463`, `hunt.css:1-49`, `themes.css:456-573` | M | Sonnet |
| C17 | Named z-index scale (four bars share 10). | `header.css:6`, `app.css:885`, `passport.css:334` | S | Haiku |
| C18 | Replace "screen minus 400px" math with header/dock tokens. | `crossword.css:31`, `slider.css:31`, `scatter.css:99` | M | Sonnet |
| C19 | Last raw colors and shadows → `--scrim`, `--glow`, `--ring`. The toggle track is invisible on light themes. | `app.css:316,346` | S | Haiku |
| C20 | Tokens for durations and press scale (6 different press scales); cap font weight at 700 (decided: F9). | `themes.css:571`, `trivia.css:64`, … | S | Haiku |
| C21 | Remove two local reduced-motion rules (the global one covers them). | `passport.css:394`, `views-guest.css:216` | S | Haiku |
| C22 | Word Search and Wheel color ladders → `--cat-0..4` tokens. | `wordsearch.css:47,115`, `wheel.css:47` | S | Sonnet |

---

## Decisions made

**Your answers**

| Topic | Decision |
|---|---|
| Orchestrator | Opus runs the waves; the Fable-level calls are settled below |
| Dates | "Sat, Dec 19, 2026" (short form "Sat, Dec 19") |
| Capitalization | Buttons and labels: every word capitalized. Game, recipe, song and movie names: standard title case |
| Photo booth result | "print" everywhere; the screen is "Party Album" |
| Adult items | Swap them in family and kids recipes; keep them in adult ones (New Year's Eve) |
| Word search size | Fewer words plus the new placing rule (A1) |

**Fable-level calls (so no builder has to guess)**

| ID | For | Decision |
|---|---|---|
| F1 | U2 old copies | Show a **Party Version**: two emoji worked out from the party code (`versionMark(code)`, pure, in `js/components/invite-logic.js`; 32 easy-to-name emoji, picked with `hashSeed`). Show it on the host QR screen ("Guests should see the same pair"), small in the lobby footer, and on TV. Screen readers get the names ("Tree, Star"). No codec change, no extra QR bytes. Also: starting an edit of a party dated today or earlier warns "Guests already here must scan again." |
| F2 | U5 how to play | New optional game field `howTo` (string, 160 characters or fewer, sentence case, written for guests, no host steps). `js/views/game.js` adds `infoTip(type.howTo, 'How To Play')` to the header's `end`, before the sound button. `test/games.test.js` checks every game has one. `help` stays host-only. Add the field to the contract in CLAUDE.md. |
| F3 | U6, U7, U12, A8, J8 end of game | One helper in `js/ui/game-kit.js`: `resultSlot(anchor, ctx, { place = 'after' }) -> { show({ ...card, win = false, again = null }), clear() }`. `show` builds the card once and only updates it after that; it celebrates only when a win first appears; it scrolls the card into view. It adds a primary **More Games** link when `ctx.lobbyHref` is set (`views/game.js` adds `lobbyHref: routes.party(id)` to the ctx; the dev harness leaves it out). Share becomes secondary. `again: { onAgain, confirm? }` adds **Play Again** (confirm when it clears answers); only Slider, Would You Rather and Letter Categories get it. Every game's end card goes through `resultSlot`; no game calls `celebrate()` itself except Bingo (a line) and Werewolf (a team win). |
| F4 | A8 confetti rule | Celebrate: a puzzle fully solved (Wordle only after the last round, Crossword, Word Search, Slider), Hunt complete, Bingo line or full card, Trivia at half the points or more, Werewolf win. `feel('good')` only: a charades or headbands turn, finishing Would You Rather, Mixer or the Checklist, a single Wordle round. Write this table into `docs/game-feel.md`. |
| F5 | Wave 5 shared kit | Signatures are in "Shared kit contract" below. Saved state shapes, strings and class names do not change unless a CSS row says so. |
| F6 | W4 names | Games have an **Access Code**. Guests have a **Key** ("3-character key"). The sign is the **QR Poster**. A photo booth result is a **print**; save buttons read **Save Image**; "strip" and "keepsake" go. **Start Over** (not "Start Again"). "movie" (not "film"). "guest" (not "participant"). **Go Home** (not "Back To Start"). |
| F7 | W9 swaps | `quickplay-christmas.js:453` 'Die Hard', 'Love Actually' → 'The Snowman', 'Prancer'. `:110` swap the Nakatomi Plaza question in family recipes. `:764` 'Sip German Glühwein' → 'Sip German hot spiced cider'; drop GLUHWEIN from the family word lists (`:576`, `:1072`). `:588` replace the Caga Tió question. `quickplay-seasonal.js:406` pet's ears → 'Dye your shoes green for a day'. `:534` → 'Likes sparkling juice with brunch'. New Year's Eve keeps its champagne. Repeated prompts across recipes and near-duplicate pack words stay as they are. |
| F8 | J18 layer leak | No split needed. Move `formatPartyDate` into `js/core/time.js` (J22), then move `party-logo.js` whole to `js/ui/party-logo.js`. Update its 8 importers, `sw.js` ASSETS, CLAUDE.md, and delete both exceptions in `test/layers.test.js`. |
| F9 | C1, C20 tokens | Font sizes in `:root` of `css/app.css`: `--fs-2xs: 11px; --fs-xs: 12px; --fs-sm: 13px; --fs-md: 14px; --fs-base: 15px; --fs-input: 16px; --fs-lg: 18px; --fs-xl: 20px; --fs-2xl: 22px; --fs-3xl: 26px; --fs-4xl: 32px; --fs-hero: 44px`. Pass 1 (Haiku): replace exact matches only, so nothing changes on screen. Pass 2 (Sonnet, with a visual check): snap the odd ones (10.5 → 11, 12.5 → 12, 17 → 18, 24 → 26, 30 → 32, rem values to the nearest step). Never take an input below 16px. Leave `clamp()`, `calc()`, `var()`, print `pt` sizes and `tv.css` alone. Timing: `--t-fast: 0.15s; --t-med: 0.3s; --press: 0.97; --press-sm: 0.94`, exact matches only. |
| F10 | D3 rule | Add the capitalization rule to CLAUDE.md. Lowercase "For", "To", "And" in recipe game names (`quickplay-seasonal.js:989`, `:1005`, `:1053`); pack name "Around The House" → "Around the House". Game type labels such as "Spin The Wheel" are labels and keep every word capitalized. |
| F11 | Dates | `formatPartyDate('2026-12-19')` → `'Sat, Dec 19, 2026'`; the short form drops the year. `print-pack.js` uses it and drops `en-GB`. `backup.js:46` and `photobooth-share.js:291` pass `'en-US'`. Update the tests and the CLAUDE.md example. |

### Shared kit contract (wave 5)

| Helper | Home | Signature and behavior |
|---|---|---|
| `replayClass` | `js/core/dom.js` | `(node, add, ...remove)`: removes, forces a reflow, adds |
| `stopwatch` | `js/core/turn-timer.js` | `({ ms = 0, signal, pauseWhenHidden = true, onTick = null }) -> { start(), pause(), elapsed(), running }` |
| `turnClock` | `js/ui/game-kit.js` | `({ node, seconds, signal, say = null, warnText = null, format = String, pauseWhenHidden = false, onTick = null, onEnd }) -> timer`: writes the time, calls `paintTension`, announces on warn; returns what `turnTimer` returns |
| `tickingCountUp` | `js/ui/game-kit.js` | `(el, to, { from, ms, format, signal }) -> Promise`: `countUp` with a soft tick every 3rd step; `result-card.js` uses it too |
| `resultSlot` | `js/ui/game-kit.js` | see F3 |
| `letterKeyboard` | `js/ui/keyboard.js` | add `enter = null` (`{ text, title, onPress }`) and a `data-key` on each key; new `keyOf(kb, letter)`. Still returns the element. Wordle paints key states through `keyOf` |
| `physicalKeys` | `js/ui/keyboard.js` | `({ onLetter, onBack, onEnter = null, onArrow = null, when = () => true, signal })`: ignores typing in a field, with Ctrl/Alt/Meta, or while a dialog is open |
| `codeEntry` | `js/ui/code-entry.js` (new) | `({ placeholder, min, max, auto = false, check(value) -> Promise<boolean>, wrong, onOk, isDisposed }) -> { el, field, error, focus() }`: `try/finally` re-enables the field; wrong → `feel('bad')`, `shake`, clear, refocus |
| `namesEditor` | `js/ui/list-editor.js` | `({ items, names, placeholder, addLabel, maxLength, maxItems, fill: { label, title, message, confirm }, onChange }) -> HTMLElement` |
| `checkGame` | `js/games/check-game.js` (new) | `({ type, label, icon, glyph, STR, rowsOf(def), rowContent(item), editorOptions }) -> game module`; `hunt-logic.js` is renamed `check-logic.js` |
| `secretNote`, `secretReveal` | `js/games/secret-screen.js` (new) | `secretNote(root, { type, glyph, title, sub, extra })`; `secretReveal(root, ctx, { type, glyph, greeting, secret, extra, STR }) -> cleanup` (wraps `holdReveal` and `liveRegion`, saves `{ s: 1 }` once seen) |
| `openCamera` | `js/core/camera.js` (new) | `({ facing, width, height }) -> Promise<{ stream, stop() } \| { error: 'insecure' \| 'unsupported' \| 'notFound' \| 'blocked' \| 'busy' }>` |
| `saveFile` | `js/core/files.js` | returns `'shared' \| 'saved' \| 'cancelled'`, never opens the share sheet twice; add `imageFile(blob, baseName)` and `urlKeeper() -> { make(blob), revokeAll() }` |

## Order of work

**Step 0 (before any wave):** save this review where every later session can read it. Copy the five reviewer reports word for word from this session's transcript into `docs/review/2026-12/` (`ux.md`, `wording-christmas-seasonal.md`, `wording-everyday-packs-ui.md`, `js.md`, `css.md`), plus this plan as `plan.md` and the word search placing prototype (the `place2` function from the simulation) as `wordsearch-prototype.md`. Each builder's brief points at its rows there.

| Wave | What | Agents |
|---|---|---|
| 1 | A1–A9 (bugs and party-day risks) | see the table below |
| 2 | W1–W9 wording, F10, F11 | Haiku ×3, Sonnet ×3 |
| 3 | Quick UX wins: U1, U4, U8–U19, U24, U27 | Haiku and Sonnet |
| 4 | Quick code wins: J19–J27, C4, C9–C11, C17, C19–C21, C1 pass 1 | Haiku |
| 5 | Shared kit: J2–J12, J15, C2, C3, C5–C7, with F3 and F4 | Sonnet builds; Opus does the end-of-game task |
| 6 | Bigger pieces: U2 (F1), U3, U5 (F2), J1, J13–J18, C1 pass 2, C8, C13–C18, C22 | Sonnet and Opus |

**Wave 1 file ownership** (two writers never share a file)

| Task | Items | Files | Agent |
|---|---|---|---|
| 1a | A1, then the word search part of A9 | `js/games/wordsearch-logic.js`, `js/components/demo-logic.js`, word search counts in the three `quickplay-*.js` files, `test/games/wordsearch.test.js`, `test/demo.test.js`, `test/quickplay.test.js` | Sonnet |
| 1b | A2, A3 | `css/games/wordle.css`, `css/views-guest.css` | Sonnet |
| 1c | A4, A6 | `js/ui/modal.js`, `js/app.js` | Sonnet |
| 1d | A5, A7 | `js/data/session.js`, `js/views/game.js`, `js/views/host-common.js`, `js/views/party.js`, `js/views/tv.js`, `js/games/index.js`, tests | Opus |
| 1e | A9 (bingo, mixer, would-you-rather) | `js/games/bingo-logic.js`, `mixer-logic.js`, `wyr-logic.js`, `js/core/math.js`, new `test/math.test.js` | Haiku |
| 1f | A8 with F4 | `js/games/word-turns.js`, `trivia.js`, `wordle.js`, `docs/game-feel.md` | Sonnet |

Rules for every wave:
- The orchestrator alone edits `sw.js` (one CACHE bump per wave, new files into ASSETS), `test/run.js` and CLAUDE.md, after the builders report.
- Builders do not use browser tools. The orchestrator runs both test suites and does the phone-size checks at `http://[::1]:8123/`.
- Never touch `localhost:8123` or `127.0.0.1:8123` data. Nothing is committed; the user commits.
- Word packs: fix a word in place only; never delete, reorder or change its game letters.
- Screen tests click by visible button text, so a renamed button needs its test updated in the same task.

## Verification

- `node test/run-node.mjs` (415 now) and `http://[::1]:8123/test/` (437 now) after every wave.
- Step 0 first. Then A1: rerun the grid simulation (target: under 5% one-direction grids, 0 same-line overlaps, 0 unplaced) and add a test that pins it. Existing found-word progress stays valid (it is saved by word number).
- A2, A3, U18: measure at 375×667 and 375×812 in the browser (no scroll to reach Enter; page width stays 375 during Mixer, Trivia and Elephant slides).
- Any cached-file change: bump `sw.js` CACHE (now party-v91); new files go in `sw.js` ASSETS and `test/run.js`.
- Packs (W2): run `dev/packs.mjs`; `test/packs.test.js` must still pass.
- Needs a real phone: U20, C15, U25.

---

## Appendix: exact wording fixes (high confidence)

**Quick Play content**

| File:line | Now | Change to |
|---|---|---|
| `quickplay-seasonal.js:180` | Share one thing you’re thankfu out loud | Share one thing you’re thankful for out loud |
| `quickplay-seasonal.js:868` | Has a October birthday | Has an October birthday |
| `quickplay-seasonal.js:831` | Which potato nickname is "spud"? | Which vegetable is nicknamed "spud"? |
| `quickplay-seasonal.js:151` | Pinata | Piñata |
| `quickplay-seasonal.js:381` | Which Irish band sang One and Beautiful Day? | Which Irish band sang "One" and "Beautiful Day"? |
| `quickplay-seasonal.js:60` | Go through a haunted hayride at dusk | Go on a haunted hayride at dusk |
| `quickplay-seasonal.js:798` | Rides a wave (SURFBOARD) | Board you ride on a wave |
| `quickplay-christmas.js:46` | The Italian-American Christmas Eve "Feast of the Seven" what? | The Italian-American Christmas Eve tradition is the "Feast of the Seven" what? |
| `quickplay-christmas.js:421` | Gloves with a room for the thumb only | Hand warmers with a space just for the thumb |
| `quickplay-christmas.js:1025` | Hand warmers with a room just for the thumb | Hand warmers with a space just for the thumb |
| `quickplay-christmas.js:36` | which kind witch brings gifts | which kindly witch brings gifts |
| `quickplay-christmas.js:954` | Knows a holiday song by heart in full | Knows every word of a holiday song |
| `quickplay-christmas.js:818` | Book or movie: which one wins, and for what story? | Book or movie: which one wins, and why? |
| `quickplay-everyday.js:272` | live action movie | live-action movie |

**Word packs (fix in place, same position)**

| File | Now | Change to |
|---|---|---|
| `packs/christmas.js` | Santa Clause | Santa Claus *(already exists: check for a duplicate)* |
| `packs/christmas.js` | Do You Hear What I Hear | Do You Hear What I Hear? |
| `packs/food.js` | Gingerale | Ginger ale |
| `packs/love.js` | Anthony and Cleopatra | Antony and Cleopatra *(already exists)* |
| `packs/music.js` | Dont Stop Believin | Don't Stop Believin' |
| `packs/music.js` | Rockin Around the Christmas Tree | Rockin' Around the Christmas Tree |
| `packs/music.js` | Destinys Child | Destiny's Child |
| `packs/music.js` | Ol Blue Eyes (clue) | Ol' Blue Eyes |
| `packs/animals.js` | Grey seal | Gray seal |
| `packs/party.js` | Balloons bouquet / Party favors bag | Balloon bouquet / Party favor bag |
| `packs/sports.js` | Pull-ups bar / Bicep, for one | Pull-up bar / Biceps, for one |
| `packs/science.js` | Butterfly's cocoon stage (clue) | Butterfly's pupa stage |

**UI text**

| File:line | Now | Change to |
|---|---|---|
| `README.md:67` | organised | organized |
| `js/views/tv.js:19` | 3-letter key | 3-character key |
| `js/games/headbands.js:48` | End turn | End Turn |
| `js/games/wyr.js:90-93` | Start again | Start Over |
| `js/games/santa-logic.js:68-77` | Press "Draw names" | Press "Draw Names" |
| `js/games/spy-logic.js:84-89`, `spy.js:18` | Deal rounds | Deal Rounds |
| `js/games/werewolf.js:17,80` | Deal roles | Deal Roles |
| `js/views/host-guests.js:16` | Edit party | Edit Party |
| `js/components/wizard.js:54` | Coming up | Coming Up |
| `js/components/wizard.js:90` | access keys | access codes |
| `js/components/print-pack.js:21` | choose I'm a guest | choose I'm A Guest |
| `js/games/mixer.js:41`, `wyr.js:50` | film / films | movie / movies |
| `js/games/scatter.js:47` | under 61 characters | 60 characters or fewer |
| `js/views/wizard.js:59` | has not been finished. Everything you entered is deleted. | is not finished. Everything you entered will be deleted. |

The full lists (about 230 wording rows, 30 CSS rows, 32 JS rows, 36 UX rows with line numbers) are in this session's reviewer reports. Step 0 saves them to `docs/review/2026-12/`; each builder gets its rows from there.

In the UI text table above, two rows change with your answers: `wyr.js:90-93` becomes "Start Over", and photo booth labels follow F6.
