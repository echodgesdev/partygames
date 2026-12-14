# Game feel

How every Party Games game should feel, so a new one fits in with the rest. Read this before you build or change a game. `test/game-feel.test.js` checks the rules marked **(tested)**.

## The vibe

Quiet, tactile and well timed. Don't add more confetti.

Guests play in a loud room, with one hand, often glancing away. So:

- **Every tap answers back** right away: a press, a sound or a buzz. Nothing should feel dead.
- **Big moments are rare.** A real win gets confetti. Everything else gets a small, clear signal.
- **Never punish.** A wrong answer is a shake and a soft buzz, never a scolding.
- **One thing to do at a time.** Each screen has one obvious main action.

## Moments

Every feedback moment goes through `feel(kind)` from `js/data/juice.js`. It plays a haptic and, when the guest has turned sound on, a sound in the party theme's sound pack.

| Moment | `feel` | What you see | Screen reader (`say`) | Helper |
|---|---|---|---|---|
| Tap a choice, a key or a card | `tap` | `.btn` / `.card` press (CSS) | — | — |
| A small step: a count-up digit, a wheel click | `tick` | — | — | `countUp` ticks for you |
| Right answer, found, checked | `good` | Short `--ok` flash (`TIMING.flash`) | "Correct", "Found CAT" | — |
| Wrong answer, not allowed | `bad` | `shake(node)` | "Not a word" | `shake` (game kit) |
| Last 10 s of a turn | `tick` / `warn` | `.warn` / `.danger` pulse | Milestones only ("10 seconds") | `turnTimer` + `paintTension` |
| Time is up | `warn` | — | "Time's up" | `turnTimer` `onEnd` |
| Collect something: a bingo mark, a photo | `stamp` | A small pop | "Marked" | — |
| A reveal: a role, a secret, a score | `reveal` | After a `TIMING.beat` pause | The revealed text | `wait(TIMING.beat, signal)` |
| A finished photo reel (Photo Booth) | `complete` | Full-screen flash, then the strip | "Your photo strip is ready" | — |
| A real win: solved, all found, game over with a win | `win` (by `celebrate`) | Theme confetti | The result | `resultSlot(...).show({ win: true })` |

What gets confetti and what does not:

| Celebrates (`celebrate()`, confetti) | `feel('good')` only (no confetti) |
|---|---|
| A puzzle fully solved: Crossword, Word Search, Slider, Wordle (on the end card, when the last round was won) | A charades or headbands turn |
| Scavenger Hunt complete | Finishing Would You Rather, Mixer or the Party Checklist |
| A bingo line or a full card | A single Wordle round that is not the last |
| Trivia with half the possible points or more | Trivia below half the possible points |
| A Werewolf team win | |
| Letter Categories with a good score (`isGoodScore`) | |

Rules:

- Games call only `feel`. They never call `haptic` or `playSound` directly. **(tested)**
- Games never call `feel('win')`. A win is the end card's `win: true` (`resultSlot`), or `celebrate()` for a win in the middle of a game. **(tested)**
- Only Bingo (a line or a full card), Werewolf (a team win) and the Photo Booth (a saved print; a full reel gets the flash and the `complete` jingle instead) call `celebrate()` themselves; every other celebration is an end card's. **(tested)**
- `win` says whether the game is won; the slot celebrates only the first time it turns true, never while the game is opening (a finished game shows its card without confetti) and never on a re-render.
- A new kind of moment uses the nearest kind above. `complete` is the Photo Booth's finished-reel jingle (with a full-screen flash); otherwise don't invent new sounds.

## Timing

Use `TIMING` from `js/core/feel.js` instead of your own numbers, so every game moves at the same pace.

| `TIMING.` | ms | For |
|---|---|---|
| `flash` | 450 | A right or wrong colour flash |
| `shake` | 400 | The wrong-answer shake (`.shake` in `app.css`) |
| `beat` | 600 | The pause before a reveal or a score lands |
| `count` | 600 | A score counting up (`countUp(el, n, { ms: TIMING.count })`) |
| `stagger` | 60 | Between items that drop in one after another |
| `slide` | 220 | A card or panel moving |
| `charge` | 350 | How long to hold before a secret reveals |
| `peek` | 5000 | How long a revealed secret stays before it hides |

- A game-only timing (a wheel spin, a letter roll) keeps its own constant, named for what it does.
- Clocks: a turn countdown is `turnTimer` with `paintTension` in `onTick`, never your own `setInterval`. **(tested: no `setInterval` in games, except the listed animations)**
- Every timer and listener stops in `play`'s cleanup (one `AbortController`; `wait` takes its `signal`).

## Shapes of a game

| Shape | Examples | Feels like |
|---|---|---|
| **Puzzle** (solo, at your own pace) | Wordle, Crossword, Word Search, Slider | Calm. Small `good` ticks as you go, one big win at the end, stats that count up (moves, time) |
| **Round with a clock** (pass the phone) | Charades, Headbands, Letter Categories | Tension rises in the last 10 s; the score lands after a beat; the phone says clearly whose turn ends |
| **Quiz** | Trivia | Pick, then a beat, then the result; running score always on screen |
| **Secret reveal** (one-shot) | Secret Agent, Secret Santa, Spy Among Us, Werewolf | Hold to reveal, it hides by itself; private by default (see below) |
| **Social** (talk to people) | Mixer, Would You Rather, People Bingo, Scavenger Hunt | The phone stays out of the way; big readable text; quick taps to log who you met |
| **Host tool** (host runs it for the room) | Spin the Wheel, White Elephant, Prize Draw | Show-off moments: a long build-up (spin, shuffle, drum roll), then a clear result big enough to show the room |
| **List** | Party Checklist | Ticks feel satisfying (`good`), nothing else |

### Secret reveals

A secret (a mission, a role, a name) is never on screen until the guest asks for it, because someone may be looking over their shoulder.

- Hold the pad for `TIMING.charge`; a ring fills while holding. Letting go early cancels.
- On reveal: `feel('reveal')` and `say` the secret.
- It hides by itself after `TIMING.peek`, and on leaving the screen.
- Use the shared `holdReveal` from `js/ui/game-kit.js`, not your own copy:

```js
const { pad, peek, hide } = holdReveal({
  name,            // class prefix: the pad is `.hold-pad.<name>-pad`, the ring `.hold-ring.<name>-ring`, the peek button `.<name>-peek`
  hold,            // the pad's visible text ("Hold To Reveal Your Mission")
  holding,         // its text while the secret shows (default: hold)
  label,           // the pad's aria-label (default: hold)
  peek,            // text of a "Show For 5 Seconds" button (shows it for TIMING.peek); '' = no button
  cover,           // optional element (e.g. holding an emoji) that gets the ring and label, instead of the pad
  output,          // where the secret goes; emptied after it fades out
  inClass,         // class that fades `output` in
  fill,            // () => text: put the secret into `output`, save that it was seen, return the text to `say`
  clear,           // optional: runs after the fade-out (remove extra classes)
  say,             // the game's liveRegion().say; cleared again on hide
  keepPad,         // the pad stays `.revealed` until the fade ends (a secret shown inside the pad)
  signal,          // play's AbortController signal: stops timers and window/document listeners
});
```

  It handles the ring (`TIMING.charge`), `feel('reveal')`, pointer and keyboard holds, a screen reader's click (a peek), and hiding on release, blur, scroll, a hidden page and `pagehide`. Shared pad and ring styles are the `hold-` classes in `app.css`; the game's CSS sets only its size and revealed look.

### Host tools

- Build-up, then payoff: a spin or shuffle lasts about 1.5 to 3.5 s with `tick`s, then a short silence, then `reveal` and the result.
- The result is large enough to hold the phone up to the room.
- No passport stamp (`done` and `progress` are left off).

## The end of a game

Every end card goes through `resultSlot` from the game kit, never `resultCard` or a card of your own. **(tested)**

```js
const end = resultSlot(anchor, ctx, { place: 'after' }); // 'after' | 'before' | 'append' | 'prepend' of anchor
end.show({ glyph, title, sub, stats, share, actions, win, again }); // call it on every render while the game is finished
end.clear(); // the game is not finished any more (a hunt row un-ticked)
```

- `show` builds the card once, scrolls it into view (smoothly; not while the game is opening), and after that only updates its title, sub, stats and share text in place: no new count-up, no new animation.
- Make the slot once per screen in `play`. A game that rebuilds its screen keeps a `div('result-slot')` (CSS `display: contents`) as the anchor (`place: 'append'`) and puts it back in each render, or calls `clear()` when the card leaves the screen.
- `stats` count up with ticks, then `good`. `actions`: the game's own buttons (Next Puzzle).
- In the app, `ctx.lobbyHref` gives the card a primary **More Games** link back to the lobby, and Share becomes a plain button.
- `again: { onAgain, confirm? }` adds **Play Again** (with `confirm` = `confirmDialog` options when it clears answers). Only Slider, Would You Rather and Letter Categories have it.
- Titles are short and warm: "Solved!", "All Found!", "Nice Round". At most one `!` on a screen.
- Stats are the 1 to 3 numbers a guest would brag about (moves, time, points). No tables.

## The party passport

- `done(def, state)` is true once this guest has finished. It stamps the passport.
- `progress(def, state)` gives 0..1 and is exactly 1 when done. Every game has it except the one-shot reveals and host tools (agent, santa, spy, werewolf, wheel, elephant, draw). **(tested)**
- Both accept `state === null` and never throw.

## Words

- Every string lives in `const STR = { ... }` at the top of the module. **(tested)**
- Buttons and labels in Title Case ("Play Again", "Next Round"). Sentences in sentence case. American spelling.
- Talk to the guest as "you". Short and friendly: "Not quite" beats "Wrong answer".
- Hints go behind an info button (the module's `help`), never as an always-visible grey line.
- Never use `confirm()`, `alert()` or `prompt()`; use `confirmDialog`. **(tested)**

## Look

- Colours only through tokens, so all 15 themes and Custom work. No raw hex, `rgb()` or `hsl()` in game CSS. **(tested)**
- Text never rotates (a ring or a flip card may turn; the words on it may not).
- Big pads get `game-focus`. Touch targets are at least 44 px.
- Let the global reduced-motion rule handle animations; don't add your own.

## Accessibility

- Every game announces results through one `liveRegion()` from the game kit. **(tested)**
- Timers announce milestones only, never every second.
- Icon-only buttons get an `aria-label` that names the thing ("Remove Ann").

## Checklist for a new game

- [ ] Picks a shape above and feels like it
- [ ] `feel` at every moment in the Moments table, and only there
- [ ] `TIMING` for flashes, shakes, beats, count-ups, staggers and reveals
- [ ] `turnTimer` + `paintTension` for any countdown
- [ ] `resultSlot` for the end card, `win` only for a win in the table above
- [ ] `done` and `progress` (unless a one-shot reveal or host tool)
- [ ] `liveRegion` for every result
- [ ] `STR` for every string, Title Case buttons, `help` for the hint
- [ ] Tokens only in `css/games/<type>.css`, class names prefixed with the type
- [ ] `node test/run-node.mjs` passes (includes `test/game-feel.test.js`)
