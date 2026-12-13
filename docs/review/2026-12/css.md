# CSS consolidation review

Reviewer report from the December 2026 review, saved word for word. Read-only review; nothing here has been applied. See plan.md for the agreed recommendations and decisions.

| # | Theme | Problem | Sites (file:line) | Proposed fix (shared class/token, home file) | Payoff | Risk | Effort | Agent level needed |
|---|---|---|---|---|---|---|---|---|
| 1 | 2 | No font-size tokens exist. About 250 raw `px` and 45 `rem` sizes across 30 files, mostly 11 to 18px. Sizes drift (10.5, 12.5, 13, 14, 15, 17). Counts: app.css 34, wizard.css 31, header.css 18, views-guest.css 12, werewolf.css 12, passport.css 9, trivia.css 9, headbands.css 9, wordle.css 8, scatter.css 8, draw.css 8. | app.css:442,652,770 (11px); bingo.css:133 (10.5px); passport.css:238 (12.5px); charades.css:10,21,29,34,55 (rem); headbands.css:10,23,31,36,44,98,123,129,137 (rem) | Add `--fs-xs/sm/md/base/lg/xl/display` (+ `--fs-hero` clamp) in the `:root` block of app.css, then replace each raw size with the nearest token. | High | Med | L | Fable: type scale is a design decision |
| 2 | 1 | Turn-clock tension is copy-pasted four times: `.tense` pulse, `.warn`/`.danger` colours, a colour transition and a near-identical keyframe. Also a dead conflict: scatter.css:54-56 sets `.warn` to danger but scatter.css:207 overrides it to warn. | charades.css:134-141,153-157; headbands.css:231-238,247-251; scatter.css:45-56,201-208,216-220; spy.css:59-62,70-72 | `.turn-clock` (`.tense`, `.warn`, `.danger`) + `@keyframes clock-pulse` in app.css, next to `paintTension`'s classes. Games keep only font and size. | High | Low | M | Sonnet: few files, needs visual check |
| 3 | 1 | Secret-reveal blur and fade-in, the user-select block and `:empty` hide are repeated in 4 games. The role-card chrome is also repeated 4 times: `.xxx-screen` (padding 8px 0; text-align center), `.xxx-badge` (44px), `.xxx-secret` (13px), `.xxx-peek:disabled` (opacity 0.6). | spy.css:20-35,1,3,39; werewolf.css:46-47,45,1-3,58,57; agent.css:14-33,1-2,35,34; santa.css:5-21,1-2,23,22 | `.hold-out` / `.hold-out.in` (holdReveal's `inClass`), `.role-screen`, `.role-badge`, `.role-secret` and `.hold-peek:disabled` in app.css beside `.hold-pad` (app.css:1400). Remove the per-game copies. | High | Low | M | Sonnet: shared with game-kit.js classes |
| 4 | 1 | Exact-duplicate keyframes under different names. | guest-shake views-guest.css:119 = shake app.css:1392. mixer-pop mixer.css:163 = wyr-pop wyr.css:175. charades-swap charades.css:158 = headbands-in headbands.css:252 = werewolf-fade werewolf.css:122 (6px vs 8px). charades-pulse charades.css:153 = headbands-pulse headbands.css:247. hunt-draw hunt.css:143 = checklist-draw checklist.css:96. hdr-twinkle header.css:198 = home-twinkle wizard.css:58 = logo-twinkle logo.css:160. hdr-breathe header.css:193 ≈ home-breathe wizard.css:71 ≈ logo-breathe logo.css:149. mixer-arrive mixer.css:195 ≈ trivia-slide trivia.css:151. | In app.css keep `shake`, `pop-soft`, `rise-in`, `pulse`, `draw-in`, `twinkle`, `breathe`, `slide-in-x`. Point every `animation:` at them. | High | Low | S | Haiku: exact name mapping given |
| 5 | 1 | Near-duplicate "pop" keyframes, scale ≈0.9 to 1.1 to 1, differing only in start and peak. | wordle-pop wordle.css:96; crossword-pop crossword.css:133; wheel-pop wheel.css:130; trivia-pop trivia.css:222; bingo-pop bingo.css:194; werewolf-pop werewolf.css:64; draw-in draw.css:145; elephant-in elephant.css:109; pop-in app.css:1467; result-in result-card.css:75 | One `@keyframes pop` driven by `--pop-from` and `--pop-peak` in app.css, plus `.pop-in` and `.pop-hit` classes. | Med | Med | M | Sonnet: timing feel needs eyeballing |
| 6 | 1 | Wordle hand-rolls a keyboard that duplicates the shared `.kb` / `.kb-key` rules. Crossword and Scatter already use `letterKeyboard`. | wordle.css:135-189 vs app.css:255-297; wordle.js:251-270 | Use `letterKeyboard` (`js/ui/keyboard.js`) with a state-class hook. Keep only `.kb-key.c/.p/.a` colours, `--ok`/`--warn`/`--surface-2`, in app.css. | High | Med | M | Sonnet: CSS and JS, visual check |
| 7 | 1 | "Badge" pill re-implemented 5 times (badge-bg, badge-fg, badge-line, pill radius) instead of reusing `.badge`. | charades.css:96-104; scatter.css:193-199; wheel.css:160-168; wizard.css:528-536; trivia.css:1-10; base app.css:763-774 | Reuse `.badge` and add `.badge.lg` (padding 6px 12px, 14px) in app.css. | Med | Low | S | Haiku: class swap, rules listed |
| 8 | 1 | Circle tick/check indicators re-built per game (circle, `--ok` fill, SVG tick). | hunt.css:90-119; mixer.css:117-146; bingo.css:143-158; checklist.css:109-119; slider.css:245-260; headbands.css:189-208; scatter.css:140-166; views-guest.css:99-113 | `.tick` (`--tick-size`, `.on`) in app.css. | Med | Low | M | Sonnet: touches 7 games |
| 9 | 1 | The same surface+line/elev-1 radius-md panel, repeated for rows and cards in about 25 files. Verbatim twins: elephant-item = draw-item = hunt-item, and elephant-num = draw-num. | elephant.css:15-31,37-49; draw.css:71-94; hunt.css:66-84; wordle.css:222-231; headbands.css:175-183; scatter.css:117-127; charades.css:114-120; crossword.css:174-190,285-293; spy.css:45-54; wyr.css:157-165; trivia.css:66-74; slider.css:262-270; hunt.css:7-15 | `.panel` (`.panel.row`, `.panel.tap`) and `.num-chip` in app.css. | High | Med | L | Opus: cross-game visual refactor |
| 10 | 1 | Big primary action buttons are each given their own height and size. | charades.css:26-30,66-78; headbands.css:28-32; wheel.css:136-139; draw.css:52-57; santa.css:54; views-guest.css:30-33; wizard.css:495-498; views-host.css:57-60; photobooth.css:232-237; trivia.css:62; scatter.css:58-62 | `.btn.big` (56px, `--fs-lg`) and `.btn.xl` (72px) in app.css. | Med | Low | S | Sonnet: JS adds the class |
| 11 | 1 | Prompt/hero cards (`border`, `radius-lg`, surface or `accent-grad`, shadow) are repeated. | wyr.css:13-22; mixer.css:13-23; charades.css:39-51; result-card.css:2-15; wheel.css:93-105; draw.css:19-28; scatter.css:7-21 | `.card-hero` (+ `.card-hero.grad`) in app.css, or `.panel.lg` from #9. | Med | Low | M | Sonnet: depends on #9 |
| 12 | 4 | Same-selector duplicates inside one file, so the earlier rule is dead. | `.btn:active` app.css:162 and 1356 (0.96 loses to 0.97); `.card:active` 1101 and 1372; `.card-icon` 1105 and 1378; `.list` 630, 636, 658; `.hdr .btn.icon` header.css:112 and 211; `.wyr-side.wyr-chosen` wyr.css:74 and 80; `.trivia-choice` trivia.css:25, 130, 164; `.spy-reveal` 20 and 33; `.agent-mission-text` 14 and 27; `.santa-name` 5 and 19 | Merge each pair into its first block and drop the dead press scale. | Low | Low | S | Haiku: mechanical merges |
| 13 | 4 | Cross-file conflict: `.home-title` is defined in both app.css:1348 (38px) and wizard.css:36 (40px). wizard.css loads later and wins. `.hdr-title` is also split across app.css:1336 and header.css:20. | app.css:1348-1354; wizard.css:36-41; app.css:1336-1346; header.css:20-30 | Keep the wizard.css (home) value, delete the app.css:1348 copy. Keep `.hdr-title` in header.css. | Low | Low | S | Haiku |
| 14 | 3 | Dead CSS, verified by grep across js/, index.html, dev/ and test/: no hits. | `.slider` and `.slider-value` app.css:479-486 (no range input exists, and it collides with the slider game root `div('stack slider')` at slider.js:147 and `.slider` in slider.css:1); `.input-icon` / `.search-pill` app.css:515-544,603-622; `.row-item` / `.row-menu` 685-702; `.new-row` 936-943; `.modal-note` 398-403; `.step-pill-text` 575-579; `.hdr-alert` header.css:50-54; `.werewolf-win-title` / `-sub` werewolf.css:92-93; `.draw-done` draw.css:8; `.slider-actions` slider.css:209-217; `.headbands-stats` headbands.css:14-18 | Delete these. Template-built, so keep: `juice-*`, `wheel-c0-4`, `wordsearch-c0-4`, `bingo-n3-5`, `wyr-side-a/b`, `trivia-ok/bad/reveal`, `*-pad`, `*-peek`, `*-ring`, `*-starter`, `*-swap`, `*-editor`. "Check" before deleting: `.trivia-done-score` trivia.css:64. | Med | Low | S | Haiku: verified list given |
| 15 | 4 | 21 `.x[hidden]{display:none}` rules, all redundant with the global `[hidden]{display:none !important}` at app.css:68. | app.css:244; wizard.css:835; agent.css:42; bingo.css:28; crossword.css:26; draw.css:30,59,137; mixer.css:25-26; santa.css:55; spy.css:65,68; werewolf.css:10,62,91; wheel.css:147-149; wyr.css:28-30 | Delete them. | Low | Low | S | Haiku |
| 16 | 5 | `.guest-game` has `overflow-y:auto`, which makes overflow-x compute to `auto`. The `#app{overflow-x:clip}` guard does not cover transforms inside it. Sideways animations can scroll the game at 375px. | views-guest.css:10; mixer.css:192-198 (±32px); trivia.css:151 (16px); elephant.css:114-124 (14px); app.css:1392 | Add `overflow-x: hidden` to `.guest-game` (views-guest.css:1). | High | Low | S | Sonnet: check mixer, trivia, elephant on device |
| 17 | 6 | Colour pairings that can fail contrast in some themes. Labels use `--on-status` on accent fills. `--on-accent` is paired with `--accent-2` where only `--accent` is guaranteed. Color-only states: trivia wrong answer, wordsearch hit colours, wordle absent key at opacity 0.6. | wheel.css:47-51,63-72; wyr.css:62-68,89-100; slider.css:125-128; wordle.css:185-189; trivia.css:179-187; wordsearch.css:47-51 | New `--on-accent-2` token in themes.css and `customTokens`. Add an icon or text cue for wrong and absent. Check with `dev/contrast.mjs`. | High | Med | M | Fable: token pairing decision |
| 18 | 6 | Per-game focus rings duplicate `.game-focus`. `.field:focus` and `.code-input:focus` remove the outline and keep only a faint `--badge-bg` ring, and they beat the global `:focus-visible` rule on specificity. | wyr.css:195-201; charades.css:126-132; trivia.css:113-121,163,221; headbands.css:224-229; app.css:624-628,1193-1197 | `--ring` token (`0 0 0 3px color-mix(--accent 45%)`) used by `.field:focus`, `.code-input:focus`, `.search-pill:focus-within`. Add `game-focus` in JS and delete the per-game outlines. | Med | Low | M | Sonnet: includes JS class additions |
| 19 | 5 | Tap targets under 44px (CLAUDE.md says 44px minimum). | `.chip` app.css:489 (36, plus werewolf.css:9 patch); `.seg-toggle .btn` app.css:320 (32); `.step-pill .btn` app.css:566 (32); `.pill` app.css:550 (32); `.info-tip` app.css:1300 (32); `.modal-head .btn` 376 and `.modal-close` 380 (36); `.hdr .btn.icon` header.css:115 (42); `.host-dock-btn` header.css:298 (38); `.swipe-turn` passport.css:351 (40); `.swipe-dot-btn` passport.css:365 (22×40); `.wizard-game-tools .btn` wizard.css:375 (36); `.kb-key` app.css:295 (40 short screens); `.wordle-key` wordle.css:300 (42) | Raise to 44, or add a transparent `::after` hit area (`.hit44`) in app.css. | Med | Med | M | Sonnet: layout side effects in header and docks |
| 20 | 4 | Redundant `min-height:44px` on `.btn` (base already 44 at app.css:146), plus per-game restyles. | slider.css:197,216; elephant.css:90; draw.css:134; hunt.css:39; werewolf.css:8,56,60,96,118; santa.css:37 | Delete these declarations. | Low | Low | S | Haiku |
| 21 | 5 | Long text without `overflow-wrap`, and `1fr 1fr` grid blow-out. The 40+ per-game `overflow-wrap:anywhere` rules are repeated because the property inherits. | Missing: spy.css:37,56; werewolf.css:113; agent.css:14-26; scatter.css:82-88; views-guest.css:25; grid spy.css:43 (`1fr 1fr`). Repeats in bingo.css, draw.css, santa.css, wyr.css | `overflow-wrap: anywhere` on `.guest-game`, `.page`, `.modal` in app.css. Use `minmax(0,1fr)` for the spy grid. Then trim the repeats. | Med | Low | S | Sonnet: judgement on which repeats go |
| 22 | 5 | Headbands (landscape) fixed stage has no left/right safe-area inset. The back button, zones and top row run under the notch. | headbands.css:51-60,72-86,110-119,144-158 | `padding-inline: env(safe-area-inset-left/right)` on `.headbands-stage`, and use the inset in `.headbands-end` left. | Med | Low | S | Sonnet: needs a landscape device check |
| 23 | 8 | Mis-filed CSS. | Shared list-editor styles in hunt.css:1-49. Theme picker in themes.css:456-573, in the middle of the theme token blocks. Home (wizard.css:1-188), join (480-512), parties (157-188) and templates (803-826) all in wizard.css. Carousel `.swipe-*` (passport.css:300-403), `.keepsake-*` (405-426) and `.prints-*` (428-463) in passport.css. | New files: `css/list-editor.css`, `css/theme-picker.css`, `css/home.css`, `css/carousel.css`. Add each to sw.js ASSETS (bump CACHE), index.html and dev/game.html. Keep wizard.css for wizard and style-builder only. | Med | Med | M | Sonnet: file moves, no visual change |
| 24 | 7 | z-index: values 1, 2, 8, 9, 10, 40, 50, 200, 900, 1000. Four different bars share 10 and tie by DOM order. See inventory. | app.css:885; header.css:6,264; passport.css:334; headbands.css:53; tv.css:5; app.css:780; logo.css:180; app.css:1477 | `--z-sticky:10`, `--z-takeover:50`, `--z-toast:200`, `--z-splash:900`, `--z-confetti:1000` in app.css. Keep local 1, 2, -1 inside games. | Low | Low | S | Haiku: names and values given |
| 25 | 5 | Magic viewport arithmetic (`100dvh - Npx`) that will break when header or dock height changes. | crossword.css:31 (400px); slider.css:31 (290px); views-host.css:103,117 (80px, 400px); scatter.css:99-100 (260px, 120px); app.css:778 (toast 64px vs `--hdr-h`) | `--chrome-top` and `--chrome-bottom` tokens set from `--hdr-h` and `--dock-host` in app.css and header.css. Use `calc(100dvh - var(--chrome-top) - Npx)`. | Med | Med | M | Sonnet: 375×667 visual check |
| 26 | 2 | Raw colour and shadow leftovers (print.css is intentionally raw). | app.css:316 (`rgba(255,255,255,.08)`); app.css:346 (`rgba(5,10,15,.5)`); header.css:3 (`--hover` rgba); glow shadow `0 Npx Mpx color-mix(accent 35%)` at app.css:186, header.css:105,291, wizard.css:796; ring `0 0 0 3px var(--badge-bg)` at app.css:535,627,1196 | `--scrim`, `--glow`, `--ring` tokens in app.css and themes.css. Counts by file: print.css 12 (intended), app.css 2, header.css 1. | Low | Low | S | Haiku |
| 27 | 1 | Palette ladder repeated and wordsearch hit colours duplicated 10 lines apart. | wordsearch.css:47-51 vs 115-124; wheel.css:47-51; app.css:1507-1510 (`juice-c0..3`) | `--cat-0..4` tokens in app.css. In wordsearch use `background: var(--hit)` for `.done` and `.key` rules. | Low | Low | S | Sonnet |
| 28 | 2 | `font-weight` above 700 (Fredoka stops at 700, and CLAUDE.md forbids it). Raw durations and press scales: 0.3s ×17, 0.15s ×14, 0.35s ×9; press scales 0.92, 0.94, 0.95, 0.96, 0.97, 0.985. | themes.css:571; trivia.css:64; wordle.css:52; scales at bingo.css:69, charades.css:150, hunt.css:87, mixer.css:109, photobooth.css:177, scatter.css:160, trivia.css:133, werewolf.css:29, wyr.css:71 | `--t-fast`/`--t-med` and `--press` / `--press-sm` tokens in app.css. Cap weights at 700. | Low | Low | S | Fable: token naming, then Haiku applies |
| 29 | 6 | Local `prefers-reduced-motion` overrides that CLAUDE.md says not to add. The global rule already covers them. | passport.css:394-398; views-guest.css:216-220 | Delete both. | Low | Low | S | Haiku |
| 30 | 4 | Per-game overrides of app.css basics: `.werewolf-pad` redefines `.hold-pad` layout (row, 330px). `.spy-pad` and `.werewolf-peek` only restyle min-heights. `.pill`/`.chip` are re-skinned in games. | werewolf.css:34-39; spy.css:19; app.css:1400-1422 | `.hold-pad.tall` modifier in app.css. | Low | Low | S | Sonnet |

## @keyframes inventory (about 75)

**app.css**
- toast-in :809, drop in from above, scale 0.96
- modal-in :816, dialog rise and fade
- modal-out :839, dialog leave
- sheet-out :846, bottom sheet slides down
- fade-out :852
- sheet-in :858, bottom sheet slides up
- fade-in :864
- nav-out-left :1009, view transition, 12px slide out
- nav-in-left :1013
- nav-out-right :1017
- nav-in-right :1021
- shake :1392, wrong-answer shake
- pop-in :1467, card pop
- juice-fall :1529, confetti fall
- juice-sway :1533, confetti sway
- juice-rise :1540, confetti rise
- juice-burst :1547, confetti burst
- juice-pop :1553, confetti hop
- juice-cannon :1559, confetti arc

**header.css**
- hdr-breathe :193, title scale 1.035
- hdr-twinkle :198, sparkle fade and scale
- hdr-booth-glow :252, icon glow

**logo.css**
- logo-breathe :149, scale 1.04
- logo-shimmer :154, light sweep over the name
- logo-twinkle :160, same as hdr-twinkle
- splash-pop :217, logo pop-in
- splash-rise :223, line rises 8px

**passport.css**
- stamp-thud :282, icon scale 1.3 to 1
- stamp-bubble :287, "+N" bubble floats up
- stamp-drop :293, stamp drops in

**Other shared files**
- result-card.css: result-in :75 (card rise and pop), result-glyph :80 (glyph overshoot)
- tv.css: tv-nudge :144 (tile re-entry)
- views-guest.css: guest-shake :119 (same as shake), install-in :209 (tip drops 6px)
- wizard.css: home-twinkle :58 (same as hdr-twinkle), home-breathe :71 (scale 1.04), home-shimmer :131 (button sweep)

**Games**
- bingo.css: bingo-stamp :101 (cell scale 1.2 to 1), bingo-ink :106 (tick scale 2.2 to 1), bingo-ring :111 (ring burst), bingo-glow :117 (line glow), bingo-pop :194 (banner pop)
- charades.css: charades-pulse :153 (1.12 pulse), charades-swap :158 (word fade and rise)
- checklist.css: checklist-draw :96 (clip-path tick draw), checklist-ring :101 (dot scale 1.3)
- crossword.css: crossword-pop :133, crossword-flash :139 (win flash)
- draw.css: draw-in :145 (scale 0.8 to 1)
- elephant.css: elephant-in :109, elephant-shuffle-a :114, elephant-shuffle-b :120 (mirror wobble)
- headbands.css: headbands-pulse :247, headbands-in :252
- hunt.css: hunt-draw :143 (same as checklist-draw), hunt-ring :148 (scale 1.15)
- mixer.css: mixer-pop :163 (same as wyr-pop), mixer-away :192 (card leaves 32px left), mixer-arrive :195 (card enters from right)
- photobooth.css: photobooth-tick :337 (countdown number), photobooth-flash :344 (white flash)
- scatter.css: scatter-pulse :216 (1.1)
- slider.css: slider-nudge :66 (uses the `translate` property)
- spy.css: spy-pulse :70 (1.06)
- trivia.css: trivia-settle :146 (press settle), trivia-slide :151, trivia-dots :155 (typing dots), trivia-pop :222 (correct pop), trivia-spark :227 (spark scatter)
- werewolf.css: werewolf-pop :64, werewolf-fade :122
- wheel.css: wheel-pop :130
- wordle.css: wordle-pop :96, wordle-flip :102 (rotateX reveal), wordle-wave :129 (win wave)
- wordsearch.css: wordsearch-draw :86 (scaleX highlight)
- wyr.css: wyr-pop :175, wyr-press :186 (chosen side scale)

## z-index inventory

| Value | Where | Role |
|---|---|---|
| -1 | wordsearch.css:63; wizard.css:762 | highlight and backdrop pseudo-elements |
| 1 | app.css:355 (`.modal-head`); headbands.css:148 (`.headbands-end`); scatter.css:30 (`.scatter-head`); slider.css:74 (focused tile) | local stacking |
| 2 | crossword.css:227 (`.crossword-dock`); scatter.css:106 (`.scatter-dock`); passport.css:50 (`.passport-bubble`) | local stacking |
| 8 | wizard.css:804 | sticky theme logo preview |
| 9 | wizard.css:244 | sticky wizard steps |
| 10 | header.css:6 (`.hdr`); app.css:885 (`.bar`); header.css:264 (`.bottom-docks`); passport.css:334 (`.swipe-nav`) | four different bars on one level |
| 40 | headbands.css:53 | full-screen play stage |
| 50 | tv.css:5 | TV Mode |
| 200 | app.css:780 | toast |
| 900 | logo.css:180 | splash (uses `show()`, not `showModal`) |
| 1000 | app.css:1477 | confetti |

A small named scale is worth adding for 10, 50, 200, 900 and 1000 (row 24). Keep the local 1, 2 and -1 values as they are.
