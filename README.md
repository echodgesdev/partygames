# Party Games

Party games on your guests' phones, with no app to install and no server. You build a party on your phone (games, answers, a key for each guest). The whole party goes into one link, printed as one QR code. Guests scan it, type their 3-character key and play. Nothing is sent anywhere: each phone keeps its own copy.

Games, grouped for the host: Pastimes (Wordle, Crossword, Word Search, Puzzle Slider), Party Games (Trivia, Charades, Headbands, Spy Among Us, Werewolf, Letter Categories, Scavenger Hunt), Icebreakers (Mixer Questions, Would You Rather, People Bingo, Secret Agent) and Extras (Secret Santa, Spin the Wheel, White Elephant, Prize Draw, Party Checklist). Every party also has a built-in Photo Booth (the camera button at the top of the lobby; set its tagline on the Party Setup step). Each guest's party passport (the stamp button) fills as they finish games; **Reset Passport** in it clears that phone's progress for the party. **My Passport** (the stamp button on Home) keeps every party's passport as a keepsake, with its Photo Booth prints. Secret Santa, Spy Among Us and Werewolf are dealt in the wizard: if you add a guest later, deal again.

## Publish it on GitHub Pages

1. Push this folder to a GitHub repository.
2. In the repository: **Settings → Pages → Build and deployment → Deploy from a branch**, branch `main`, folder `/ (root)`. Save.
3. After a minute the site is at `https://<user>.github.io/<repo>/`.

The party link uses whatever address the site is opened from. **Build the party on the published site**, not on `localhost`: a QR code made on your computer points at your computer, and guests' phones cannot open it.

## Host a party, step by step

Not sure yet? Tap **Quick Play** on Home: a ready-made party you play right away, with fresh words each time. Share its link so friends get the same games, or tap the sparkling QR code and **Make It Your Own** to turn it into your own party. It stays out of your parties list.

1. Open the site and tap **Start A Party**. Optional: pick a template under **Start From** (Birthday, Holiday, Game Night, Baby Shower, Wedding) to fill in a theme and ready-made games you can edit. Holiday and Game Night include Secret Santa and Spy Among Us: after adding guests, open each and tap **Draw Names** / **Deal Rounds**.
2. **Name**: the party name and a color theme. The whole app takes these colors for your guests.
3. **Guests**: add each guest (or paste a list, one name per line). Each gets a 3-character key. Add a few spare names ("Guest 1", "Guest 2") for plus-ones.
4. **Games**: tap **Add A Game**, pick a type, give it a name and fill it in. You can add the same type more than once.
   - **Lock behind an access key**: the game stays closed until you say its key out loud. Trivia is always locked, so everyone starts together.
   - Secret Agent needs guests: you write one mission per guest. Each guest sees only their own.
   - White Elephant: tap **Copy Guest List**. On the night, your phone shows the gift order; guests only see the names.
   - Puzzle Slider: pick one of the six built-in artworks (they work offline), or paste a picture web address (`https://...`). Short addresses save QR space.
5. **Finish**: choose a host PIN (4-6 characters). It opens the host screens on any phone. Do not share it.
6. Watch the size meter: under 60% is easy to scan; over 60% print it large; over 100% will not fit, so trim the games.
7. Tap **Finish**. You land on the QR page: **Print** gives a full-page sign with the party name. Print it, then **scan it with a phone before the party**.

## On the night

Open the party on your phone (Home → your party, or scan the sign and choose **I'm The Host** with your PIN). **Host Tools** has:

| Screen | Use |
|---|---|
| Guest List | Each guest's key. **Hide Keys** masks them; tap a guest to show their key and personal invite QR full-screen, with Share and Copy Invite. |
| Answer Keys & Access Codes | The codes to read out for locked games, and the answers (Wordle words, trivia answers, every mission). |
| Party QR Code | Show, print, copy or share the link again. |
| TV Mode | A big-screen sign for a TV or laptop: the party QR, logo, date and every game, so guests can scan in from across the room. Tap **Fullscreen**; the screen stays awake. Also on the Party QR Code screen as **Show On TV**. |
| Play / View The Games | The lobby, as the host. White Elephant shows your secret order here (reshuffle if you need to). |

Guests: scan → **I'm A Guest** → key → lobby. Their progress is kept if they reload or come back later.

## Changing the party

Host Tools → **Edit Party** (or Home → **Edit A Party** and paste the link with your PIN). Saving makes a **new QR code**: print it and ask everyone to scan again. Guest keys stay the same, progress in games you did not change is kept, and games you changed start fresh.

## Limits

- One QR code holds the whole party; the meter shows how full it is (roughly 2,800 bytes, about 4-5 thousand characters of text).
- Puzzle pictures from web addresses load from the internet at the party. Everything else, including the built-in artworks, works offline once the site has been opened.
- Keys, PINs and access codes are party-grade, not bank-grade. The link is compressed and scrambled so nothing in it is readable, but a determined guest who decodes it on purpose could see the answers and every mission.
- Each phone's progress lives only on that phone. Clearing the browser data clears it.

## Run it locally

Needs Node 18 or newer; no install step, no dependencies.

| What | Command |
|---|---|
| Dev server | `node dev/serve.mjs`, then open http://localhost:8123/ |
| Tests (Node) | `node test/run-node.mjs` |
| Tests (browser) | http://127.0.0.1:8123/test/ with the dev server running |
| One game on its own | http://127.0.0.1:8123/dev/game.html |

Contributor notes are in [CLAUDE.md](CLAUDE.md); how the code is organised is in [docs/architecture.md](docs/architecture.md).

## Credits

- Font: [Fredoka](https://github.com/google/fonts/tree/main/ofl/fredoka) by The Fredoka Project Authors, SIL Open Font License 1.1 (`css/fonts/`, license in `css/fonts/OFL.txt`).
- QR code reader (Join A Party, on browsers without a built-in reader): [jsQR](https://github.com/cozmo/jsQR) by Cosmo Wolfe, Apache License 2.0 (`js/vendor/jsQR.js`, license in `js/vendor/jsQR.LICENSE.txt`).
- QR code generator: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase, MIT license (`js/vendor/qrcode.js`). "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
- Icons: [Font Awesome Free](https://fontawesome.com) 6.7.2 by Fonticons, Inc., CC BY 4.0. The share buttons use its Instagram, Facebook and WhatsApp brand icons; the brands are trademarks of their owners. A few simple icons (chevron up, dice, copy, eye, gear, house, image, key, print, QR code, rotate, shuffle, users) were drawn as simple paths for this project with AI help. See `js/core/icons.js`. The app icon (`dev/icons.mjs`) was also drawn in code with AI help.
- Built-in puzzle pictures (`img/puzzles/`): public-domain artworks from the [Art Institute of Chicago](https://www.artic.edu/open-access/open-access-images), released under [CC0](https://creativecommons.org/publicdomain/zero/1.0/):
  - `fireworks.jpg`: Utagawa Hiroshige, [Fireworks at Ryōgoku](https://www.artic.edu/artworks/26522), 1858
  - `picnic.jpg`: Georges Seurat, [A Sunday on La Grande Jatte — 1884](https://www.artic.edu/artworks/27992), 1884–86
  - `wave.jpg`: Katsushika Hokusai, [Under the Wave off Kanagawa (The Great Wave)](https://www.artic.edu/artworks/24645), 1830/33
  - `lilies.jpg`: Claude Monet, [Water Lily Pond](https://www.artic.edu/artworks/87088), 1900
  - `bedroom.jpg`: Vincent van Gogh, [The Bedroom](https://www.artic.edu/artworks/28560), 1889
  - `snow.jpg`: Claude Monet, [Stacks of Wheat (Sunset, Snow Effect)](https://www.artic.edu/artworks/81545), 1890–91
