# Wording audit: Christmas and seasonal Quick Play content

Reviewer report from the December 2026 review, saved word for word. Read-only review; nothing here has been applied. See plan.md for the agreed recommendations and decisions.

| # | File:line | Recipe / list | Original text (exact) | Problem type | Corrected text | Confidence |
|---|---|---|---|---|---|---|
| 1 | christmas:7 | TRIVIA | `Who wrote A Christmas Carol?` | 3 (title not quoted; the file quotes other titles) | `Who wrote "A Christmas Carol"?` | Med |
| 2 | christmas:31 | TRIVIA | `Who composed the music for The Nutcracker ballet?` | 3 (same) | `Who composed the music for "The Nutcracker" ballet?` | Med |
| 3 | christmas:32 | TRIVIA | `Which fairy dances in The Nutcracker?` | 3 (same) | `Which fairy dances in "The Nutcracker"?` | Med |
| 4 | christmas:36 | TRIVIA | `In Italy, which kind witch brings gifts on the eve of Epiphany?` | 6 (awkward, reads "kind witch") | `In Italy, which kindly witch brings gifts on the eve of Epiphany?` | Med |
| 5 | christmas:46 | TRIVIA | `The Italian-American Christmas Eve "Feast of the Seven" what?` | 3, 6 (no question mark; does not parse as a question) | `The Italian-American Christmas Eve tradition is the "Feast of the Seven" what?` | High |
| 6 | christmas:110 | MOVIE_TRIVIA | `Which "is it a Christmas movie?" favorite is set in Nakatomi Plaza?` | 10 (answer is the R-rated "Die Hard") | Fine for adults; for a family recipe consider swapping the question | Med |
| 7 | christmas:129 | KIDS_TRIVIA | `What is the name of the Grinch's dog?` | 9 (identical question and options to line 70) | Drop one, or reword the kids one | Med |
| 8 | christmas:139 | KIDS_TRIVIA | `In the song, what is Frosty the Snowman's nose?` | 9 (same as line 63, same options) | Drop one | Med |
| 9 | christmas:212 | KIDS_WYR | `["Have a nose that glows like Rudolph's", 'Have pointy ears like an elf']` | 9 (same pair as line 170) | Drop one | Med |
| 10 | christmas:214 | KIDS_WYR | `['Sled down a giant hill', 'Ice skate on a frozen pond']` | 9 (same pair as WINTER_WYR line 712, order swapped) | Drop one | Med |
| 11 | christmas:238 | BINGO | `Traveled more than 500 miles for a Christmas` | 2, 6 (awkward "for a Christmas") | `Has traveled more than 500 miles for Christmas` | Med |
| 12 | christmas:242 | BINGO | `Has seen The Nutcracker live` | 3 (title not quoted; other titles are) | `Has seen "The Nutcracker" live` | Med |
| 13 | christmas:410 | CROSSWORD (CLARENCE) | `Angel who earns his wings in It's a Wonderful Life` | 3 (title not quoted; line 413 quotes its title) | `Angel who earns his wings in "It's a Wonderful Life"` | Med |
| 14 | christmas:421 | CROSSWORD (MITTENS) | `Gloves with a room for the thumb only` | 6 (mittens are not gloves; "a room" is odd) | `Hand warmers with a space just for the thumb` | High |
| 15 | christmas:453 | MOVIE_HEADBANDS | `'Die Hard', 'Love Actually'` | 10 (adult-rated films in a kid-readable list) | Replace with family titles, e.g. `'The Snowman'`, `'Prancer'` | Med |
| 16 | christmas:464 | EVE_CHECKLIST | `Lights out before Santa comes!` | 3 (only item with end punctuation) | `Lights out before Santa comes` | Med |
| 17 | christmas:537 | NYE_TRIVIA | `Which sparkling wine is named for a region of France?` | 10 (alcohol in a recipe that is not clearly adult; same recipe also has CHAMPAGNE at 1048, 1146 and 1169, "Popping a bottle of bubbly" at 1195, and "Pour the bubbly or sparkling cider" at 1244) | Note only | Med |
| 18 | christmas:588 | WORLD_TRIVIA | `In Catalonia, Spain, a smiling log called Caga Tió gives treats after kids do what?` | 10 (the name means "poop log"; kids will notice) | Note only | Med |
| 19 | christmas:674 | NATIVITY_TRIVIA | `How many candles circle a traditional Advent wreath?` with options `['Three', 'Five', 'Seven', 'Four'], 3` | 7 (check: many wreaths have a fifth center candle, so "Five" is defensible) | Replace `'Five'` with `'Six'` | Med |
| 20 | christmas:676 | NATIVITY_TRIVIA | `The word "Advent" comes from Latin for what?` with options `['Waiting', 'Light', 'Coming', 'Praise']` | 7 (the season is about waiting, so "Waiting" is defensible against the answer "Coming") | Replace `'Waiting'` with `'Winter'` | Med |
| 21 | christmas:697 | PAJAMA_WYR | `['Hot cocoa with lots of tiny marshmallows', 'Hot cocoa with one giant marshmallow']` | 6 (every other prompt starts with a verb) | `['Drink hot cocoa with lots of tiny marshmallows', 'Drink hot cocoa with one giant marshmallow']` | High |
| 22 | christmas:764 | WORLD_WYR | `['Sip German Glühwein', 'Sip Mexican hot chocolate']` | 10 (Glühwein is mulled wine; also GLUHWEIN at 1072 and 576) | `['Sip German hot spiced cider', 'Sip Mexican hot chocolate']` | Med |
| 23 | christmas:787 | MUSIC_WYR | `Dance in The Nutcracker` | 3 (title not quoted) | `Dance in "The Nutcracker"` | Med |
| 24 | christmas:798 | MUSIC_WYR | `['Only listen to the classic Christmas songs', 'Only listen to new Christmas songs']` | 6 (not parallel: "the classic" vs "new") | `['Only listen to classic Christmas songs', 'Only listen to new Christmas songs']` | Med |
| 25 | christmas:818 | COZY_MIXER | `Book or movie: which one wins, and for what story?` | 6 (unclear) | `Book or movie: which one wins, and why?` | High |
| 26 | christmas:838 | RESOLUTION_MIXER | `What one word do you want for your next year?` | 6 (awkward) | `What one word do you want for next year?` | Med |
| 27 | christmas:950 | MUSIC_BINGO | `Has seen The Nutcracker live` | 3 (title not quoted; line 953 of this list quotes "Messiah") | `Has seen "The Nutcracker" live` | Med |
| 28 | christmas:953 | MUSIC_BINGO | `Can name all twelve days of gifts` | 6 (unclear) | `Can name all the gifts in "The Twelve Days of Christmas"` | Med |
| 29 | christmas:954 | MUSIC_BINGO | `Knows a holiday song by heart in full` | 6 (awkward) | `Knows every word of a holiday song` | High |
| 30 | christmas:990 | NYE_WHEEL | `Best moment of your year` | 6 (no verb; every other entry is an action) | `Share your best moment` | Med |
| 31 | christmas:994 | NYE_WHEEL | `Best joke of the year, go!` | 6 (same) | `Tell your best joke, go!` | Med |
| 32 | christmas:1015 | CAROL_WHEEL | `God Rest Ye Merry Gentlemen` | 3 (the standard title has a comma) | `God Rest Ye Merry, Gentlemen` (28 characters, fits the 30-character limit) | Med |
| 33 | christmas:1025 | WINTER_CROSSWORD (MITTENS) | `Hand warmers with a room just for the thumb` | 6 (same "room" problem as line 421) | `Hand warmers with a space just for the thumb` | Med |
| 34 | christmas:1266 | xmas-sweater game name | `Naughty or Nice: Would You…` | 3 (uses "…"; elsewhere the file uses "..." at 52, 1049 and 1245; same name at 1326 and 1393) | Make one style the standard | Med |
| 35 | seasonal:21 | HALLOWEEN_TRIVIA | `Which vegetable-like fruit is carved into a jack-o’-lantern in the U.S.?` | 6 (awkward) | `Which large orange fruit is carved into a jack-o’-lantern in the U.S.?` | Med |
| 36 | seasonal:31 | HALLOWEEN_TRIVIA | `Who sang the 1982 hit Thriller?` | 7 (check: 1982 is the album; the single came out in 1984) | `Who sang the 1982 album Thriller?` | Med |
| 37 | seasonal:60 | HALLOWEEN_WYR | `Go through a haunted hayride at dusk` | 6 (you go on a hayride, not through one) | `Go on a haunted hayride at dusk` | Med |
| 38 | seasonal:151 | THANKS_TRIVIA | `Pinata` | 1 (missing ñ; line 64 has "piñata") | `Piñata` | High |
| 39 | seasonal:155 | THANKS_TRIVIA | `Corn, beans and which other crop are the "Three Sisters"?` | 3 (straight double quotes in a file that uses curly ’ apostrophes; also 267, 374, 495, 605, 610, 831) | Use “ ” throughout the file, or straight ' throughout | Med |
| 40 | seasonal:175 | THANKS_WYR | `['Have a turkey as a pet', 'Have a pet pig']` | 6 (not parallel) | `['Have a pet turkey', 'Have a pet pig']` | Med |
| 41 | seasonal:180 | THANKS_WYR | `Share one thing you’re thankfu out loud` | 1 | `Share one thing you’re thankful for out loud` | High |
| 42 | seasonal:265 | LOVE_TRIVIA | `What are small, colorful parrots called that are a symbol of devotion?` | 6 (clumsy word order) | `What small, colorful parrots are a symbol of devotion?` | Med |
| 43 | seasonal:283 | LOVE_WYR | `['Watch a romantic comedy', 'Watch an action movie with your favorite person']` | 6 (not parallel; only option B has the extra phrase) | `['Watch a romantic comedy', 'Watch an action movie']` | Med |
| 44 | seasonal:284 | LOVE_WYR | `['Be Cupid for a day', 'Be a Valentine’s card designer']` | 6 (not parallel) | `['Be Cupid for a day', 'Be a Valentine’s card designer for a day']` | Med |
| 45 | seasonal:293 | LOVE_WYR | `Karaoke a love song` | 6 (karaoke is not a verb) | `Sing a love song at karaoke` | Med |
| 46 | seasonal:381 | PADDY_TRIVIA | `Which Irish band sang One and Beautiful Day?` | 6 (reads as one song title) | `Which Irish band sang "One" and "Beautiful Day"?` | Med |
| 47 | seasonal:385 | PADDY_TRIVIA | `What kind of creature is a leprechaun?` with options `'A fairy', 'A dwarf', 'An elf'` | 7 (check: sources also call leprechauns elves or goblins) | Replace `'An elf'` with `'A mermaid'` | Med |
| 48 | seasonal:406 | PADDY_WYR | `Dye your pet’s ears green for a day` | 10 (dyeing a pet will bother some guests) | `Dye your shoes green for a day` | Med |
| 49 | seasonal:522 | SPRING_WYR | `['Have brunch outside', 'Have brunch on a balcony']` | 6 (options overlap; a balcony is outside) | `['Have brunch outside', 'Have brunch indoors']` | Med |
| 50 | seasonal:534 | SPRING_BINGO | `Likes mimosa-style juice` | 6, 10 (unclear; hints at alcohol) | `Likes sparkling juice with brunch` | Med |
| 51 | seasonal:610 | JULY_TRIVIA | `Which pie is said to be "as American as" something?` | 6 (awkward) | `Which pie completes the saying "as American as ... pie"?` | Med |
| 52 | seasonal:624 | JULY_WYR | `['Watch fireworks from a rooftop', 'Watch fireworks from a boat']` | 9 (same pair as christmas NYE_WYR line 733) | Reword one | Med |
| 53 | seasonal:791 | SUMMER_WHEEL | `Splash someone with kindness` | 6 (guests may take it literally and splash water) | `Give someone a kind word` | Med |
| 54 | seasonal:798 | SUMMER_CROSSWORD (SURFBOARD) | `Rides a wave` | 8 (clue is a verb phrase, the answer is a noun) | `Board you ride on a wave` | Med |
| 55 | seasonal:816 | FALL_TRIVIA | `Which figure stands in a field to scare crows?` | 9 (gives away line 834, "Which birds do scarecrows try to scare?" = Crows) | `Which figure stands in a field to keep birds away?` | Med |
| 56 | seasonal:831 | FALL_TRIVIA | `Which potato nickname is "spud"?` | 6 (does not parse; the answer is "Potato") | `Which vegetable is nicknamed "spud"?` | High |
| 57 | seasonal:840 | FALL_WYR | `['Go apple picking', 'Go pumpkin picking']` | 9 (near-duplicate of line 851, `['Pick your own apples at an orchard', 'Pick your own pumpkin at a patch']`) | Delete line 851 | Med |
| 58 | seasonal:860 | FALL_WYR | `['Drive through a tunnel of orange trees', 'Walk through a tunnel of red trees']` | 6 (not parallel; "orange trees" reads as fruit trees) | `['Walk through a tunnel of orange leaves', 'Walk through a tunnel of red leaves']` | Med |
| 59 | seasonal:868 | FALL_BINGO | `Has a October birthday` | 2 | `Has an October birthday` | High |
| 60 | seasonal:989 | Thanksgiving `nameFor.wheel` | `Spin For Thanks` | 4 (inconsistent with lowercase "of" in `Wheel of Frights`) | `Spin for Thanks` | Med |
| 61 | seasonal:1005 | Valentine's `nameFor.mixer` | `Heart To Heart` | 4 | `Heart to Heart` | Med |
| 62 | seasonal:1053 | July 4 `nameFor.scatter` | `Stars And Stripes Letters` | 4 | `Stars and Stripes Letters` | Med |

Totals: christmas 34 rows, seasonal 28 rows. Each file's spelling, trivia answers and indexes, and doubled-word checks came back clean. Seasonal trivia uses the `trivia()` helper, which computes the index.

Systematic patterns:
- **Quotes:** seasonal uses curly ’ in content but straight " for quoted terms; pick one. Seasonal leaves song, movie and book titles unquoted (Dracula, Thriller, Hocus Pocus, Titanic), while christmas quotes them, so a few christmas titles (rows 1-3, 12, 13, 23, 27) are the odd ones out.
- **Name capitalization:** seasonal Title Case names capitalize "For", "To" and "And" (rows 60-62), while christmas keeps them lowercase ("Naughty or Nice", "Wheel of Merriment"). Captions are Title Case in christmas and sentence case in seasonal; each file is consistent internally.
- **Cross-recipe repeats:** the same prompts or pairs appear in more than one list (rows 7-10, 52, plus christmas 159/196/789 and mixer 260/881). They matter only if guests play both recipes.
