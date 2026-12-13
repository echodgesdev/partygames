# Wording audit: everyday Quick Play content, word packs and UI text

Reviewer report from the December 2026 review, saved word for word. Read-only review; nothing here has been applied. See plan.md for the agreed recommendations and decisions.

## Table A: Content

Pack rows cite `file:idx`, where idx is the 0-based position in that pack's word list. Every pack fix must keep the word at the same position. Near-duplicate rows are a "report only": never delete or reorder. Apostrophes in packs are straight.

| # | File:line | Where | Original text (exact) | Type | Corrected text | Conf |
|---|---|---|---|---|---|---|
| 1 | js/components/party-templates.js:42 | Birthday trivia | `What do people do before blowing out the candles?` (Sing / Make a wish / Clap / Count to ten; answer Make a wish) | 8 | `What do people do silently as they blow out the candles?` (or "Check": Sing is also defensible) | Med |
| 2 | js/components/party-templates.js:72 | Checklist / dare list | `Always be 10 minutes early/late` | 3 | `Always be ten minutes early/late` (everyday uses "ten") | Med |
| 3 | js/components/party-templates.js:87 | Holiday template, wordle game name | `Twelve Days of Wordle` | 4 | `Twelve Days Of Wordle` | Med |
| 4 | js/components/party-templates.js:94 | Holiday trivia | `In the song "Frosty the Snowman," what is Frosty\'s nose?` | 3 | Straight apostrophe in a file where everyday uses curly; use one apostrophe style across all content. Wording is fine | Med |
| 5 | js/components/party-templates.js:96 | Holiday trivia | `"Macy's"` | 3 | Same apostrophe-style issue | Med |
| 6 | js/components/party-templates.js:100 | Holiday trivia | `Add up every gift in "The Twelve Days of Christmas." How many?` | 6 | `How many gifts are given in total in "The Twelve Days of Christmas"?` | Med |
| 7 | js/components/party-templates.js:123 | Holiday WYR game name | `Naughty or Nice: Would You…` | 4 | `Naughty Or Nice: Would You…` | Med |
| 8 | js/components/party-templates.js:209 | Wedding trivia | `Something old, something new, something borrowed, something...?` | 3 | `Something old, something new, something borrowed, something…?` (line 123 uses "…") | Med |
| 9 | js/components/party-templates.js:229 | Wedding mixer | `Where is the best place you have traveled?` | 2 | `Where is the best place you have traveled to?` | Med |
| 10 | js/components/party-templates.js:238 | Wedding bingo | `Has been married more than 10 years` | 3 | `Has been married more than ten years` | Low/Med |
| 11 | js/components/party-templates.js:238 | Wedding bingo | `Traveled far to be here` | 2 | `Has traveled far to be here` (sibling prompts start with Has/Is/Can) | Med |
| 12 | js/components/party-templates.js:240 | Wedding bingo | `Cried at a wedding before` | 2 | `Has cried at a wedding` | Med |
| 13 | js/components/party-templates.js:241 | Wedding bingo | `Met their partner at a party` | 2 | `Met their partner at a party` should read `Has met their partner at a party` | Med |
| 14 | js/components/quickplay-everyday.js:141 | WYR | `Hold a stage microphone for an hour` | 6 | `Be on stage with a microphone for an hour` | Med |
| 15 | js/components/quickplay-everyday.js:272 | WYR | `Be the star of a live action movie` | 2 | `Be the star of a live-action movie` | Med |
| 16 | js/components/quickplay-everyday.js:282 | WYR | `How To Train Your Dragon` | 4 | `How to Train Your Dragon` | Med |
| 17 | js/components/quickplay-everyday.js:365 | Sports trivia | `Which sport crowns a champion at the Super Bowl?` | 6 | `Which sport is played at the Super Bowl?` | Low/Med |
| 18 | js/components/quickplay-everyday.js:370 | Sports trivia | `How many players from each team play on the court in basketball?` | 10 | Near-duplicate of the guacamole-style pair below; also of line 32 `How many players per team are on the court in basketball?`. Drop one from the recipe or reword | Med |
| 19 | js/components/quickplay-everyday.js:40 / :736 | Trivia vs FOOD_TRIVIA | `What is the main ingredient in guacamole?` / `What is the main ingredient of guacamole?` | 10 | Same question twice; reword or remove line 736 (and make "in" consistent) | Med |
| 20 | js/components/quickplay-everyday.js:405 | Sports bingo | `Has been to a golf course` | 10 | Near-duplicate of `Has tried golf`; replace one | Med |
| 21 | js/components/quickplay-everyday.js:403 | Sports bingo | `Has ridden a bike for 10 miles` | 3 | `Has ridden a bike for ten miles` | Low |
| 22 | js/components/quickplay-everyday.js:583 | Animal bingo | `Has ever had a hamster or guinea pig` | 6 | `Has had a hamster or guinea pig` | Low |
| 23 | js/components/quickplay-everyday.js:644 | Trivia | `What is the tallest building in the world, in Dubai?` | 6 | `Which building in Dubai is the tallest in the world?` | Med |
| 24 | js/components/quickplay-everyday.js:720 | Food trivia | `What is the name of the Japanese noodle soup in a rich broth?` | 6 | `Which Japanese noodle soup is served in a rich broth?` | Med |
| 25 | js/components/quickplay-everyday.js:727 | Food trivia | `Which drink is made from roasted beans and often enjoyed in the morning?` (Tea / Cocoa / Coffee; answer Coffee) | 8 | Check: cocoa beans are roasted too. Use `Which drink is made from roasted coffee beans?` is too leading; suggest `Which morning drink is brewed from ground, roasted beans?` | Med |
| 26 | js/components/quickplay-everyday.js:151 / :400 | Sports bingo | `Played a sport in high school` | 2 | `Has played a sport in high school` | Med |
| 27 | js/components/quickplay-everyday.js:956 | Movie-night captions | `Lights, camera, party!` / `Grab the popcorn` / `And the winner is...` / `Roll the credits` | 3 | Mixed end punctuation in one list and "..."; the same pattern recurs in every recipe's `captions` (e.g. around lines 818, 843, 868, 888). Pick one rule: no period, `!` only where excited; use `…` | Med |
| 28 | js/components/quickplay-everyday.js (whole file) | All recipes | curly `’` apostrophes with straight `"` quotes; packs and party-templates use straight `'` | 3 | One apostrophe style for all content; straight `'` is the majority | Med |
| 29 | js/components/quickplay-everyday.js (captions) vs party-templates.js (captions) | Captions | Everyday captions are sentence case (`Grab the popcorn`); templates use Title Case (`Another Trip Around The Sun`, `Merry And Bright`, `Let The Games Begin`, `Love Is In The Air`) | 4 | Choose one for sibling captions | Med |
| 30 | js/data/packs/actions.js:138 | Actions | `Playing ping pong` | 1 | `Playing ping-pong` (sports pack has `Ping-pong`) | Med |
| 31 | js/data/packs/actions.js:434 | Actions | `Giggles` | 10 | Near-duplicate of `Giggle`/`Giggling` (kids 11, 350; body 173) | Med |
| 32 | js/data/packs/animals.js:355 | Animals | `Grey seal` | 5 | `Gray seal` (other entries use Gray) | Med |
| 33 | js/data/packs/animals.js:83 / :185 | Animals | `Sabertooth tiger` / `Saber-toothed cat` | 10 | Near-duplicates (report only). Also `Possum` 313 / `Opossum` 143, `Panda` / `Giant panda` | Med |
| 34 | js/data/packs/body.js:173 / (Giggles) | Body | `Giggle` / `Giggles`; `Lullaby` 364 / `Lullabies` 377; `Stretch` / `Stretching`; `Swim` / `Swimming` | 10 | Singular/plural and verb-form near-duplicates | Med |
| 35 | js/data/packs/body.js:185 | Body clue | `Achoo` | 3 | `Achoo!` (actions `Sneeze=Achoo!`, kids `Sneezing=Achoo!`). Also `Hiccup=Hic` | Med |
| 36 | js/data/packs/christmas.js:477 | Christmas | `Santa Clause` | 1 | `Santa Claus` (also a duplicate of the existing `Santa Claus`) | High |
| 37 | js/data/packs/christmas.js:348 | Christmas | `Do You Hear What I Hear` | 3 | `Do You Hear What I Hear?` | High |
| 38 | js/data/packs/christmas.js:284 | Christmas | `O Come All Ye Faithful` | 3 | `O Come, All Ye Faithful` (its own clue already has the comma) | Med |
| 39 | js/data/packs/christmas.js:276 | Christmas | `Hark the Herald Angels Sing` | 3 | `Hark! The Herald Angels Sing` | Med |
| 40 | js/data/packs/christmas.js:364 | Christmas | `God Rest Ye Merry Gentlemen` | 3 | `God Rest Ye Merry, Gentlemen` | Med |
| 41 | js/data/packs/christmas.js:387 / :467 | Christmas | `Twelve Days of Christmas` / `The Twelve Days of Christmas` | 10 | Duplicate title | Med |
| 42 | js/data/packs/christmas.js:365 | Christmas clue | `Jack in Nightmare Before Christmas` | 4 | `Jack in The Nightmare Before Christmas` | Low |
| 43 | js/data/packs/christmas.js:395 / :212 | Christmas | `Nick` (clue `Saint ___, Santa's other name`) / `Saint Nick` | 10 | Near-duplicate | Low |
| 44 | js/data/packs/christmas.js (many) | Christmas | Singular/plural pairs: Presents 2/Present 13; Carol 4/Carols 26; Manger 7/Mangers 40; Snowball 39/Snowballs 50; Gift 35/Gifts 57; Marshmallows 87/Marshmallow 91; Shepherd 84/Shepherds 117; Poinsettias 67/Poinsettia 150; Nutcrackers 159/Nutcracker 172; Chimney 140/Chimneys 185; Angel 111/Angels 286; Bows 196/Bow 321; Peppermint 161/Peppermints 339; Ornament 1/Ornaments 420; Sugarplums 31/Sugarplum 433; Stocking 231/Stockings 440; Snow globe 329/Snowglobe 444; Wishlist 250/Wish list 455; Wreath 78/Wreaths 460; Jingle Bells 15/Jingle bell 463; Evergreen 414/Evergreens 466; Sleigh 110/Sleighs 483; Pine cone 402/Pinecone 496 | 10 | Report only (packs only grow) | Med |
| 45 | js/data/packs/christmas.js:186 / holidays.js:77 / party.js:130 | Fairy lights | `Fairy lights` | 5 | American: `String lights` (check) | Med |
| 46 | js/data/packs/clothing.js:497 / :61 | Clothing | `Heel` / `Heels`; `Garbage bag`/`Trash bag`; `Backpack`/`Rucksack`/`Knapsack`; `Hair dryer` (263) vs body `Hairdryer` | 10 / 3 | Near-duplicates and inconsistent spelling | Med |
| 47 | js/data/packs/food.js:343 | Food | `Gingerale` | 1 | `Ginger ale` | High |
| 48 | js/data/packs/food.js:272 | Food | `Pop tart` | 4 | `Pop-Tart` | Med |
| 49 | js/data/packs/food.js:386 | Food | `Drive thru` | 3 | `Drive-thru` | Med |
| 50 | js/data/packs/food.js:170 | Food | `Stir fry` | 3 | `Stir-fry` | Med |
| 51 | js/data/packs/food.js:405 | Food | `Jalapeno` | 1 | `Jalapeño` (check: ASCII may be required for wordle/wordsearch/crossword flags `chsx`) | Med |
| 52 | js/data/packs/food.js:205 / :487 etc. | Food | `Jerky`/`Beef jerky`; `Chicken wings` 80/`Hot wings` 493; `Burger`/`Hamburger`/`Cheeseburger`; `Syrup`/`Maple syrup`; `Ice pop`/`Popsicle`; `Fridge`/`Refrigerator` | 10 | Near-duplicates (report only) | Med |
| 53 | js/data/packs/halloween.js:347 / :77 | Halloween | `Pillow Case` / `Pillowcase` | 10 / 3 | Same item, two spellings; also `Cobweb`/`Cobwebs`, `Lollipop`/`Lollipops` | Med |
| 54 | js/data/packs/halloween.js:302 / food | Halloween | `Donut` vs food `Doughnut` | 7 | Pick one spelling across packs | Low |
| 55 | js/data/packs/holidays.js:327 / :342 | Holidays | `Pinata` (chwsx) / `Piñata` (ch) | 10 | Same word twice in one list (the ASCII form is needed for the word games, so keep both; report) | Med |
| 56 | js/data/packs/holidays.js:364 / :159 | Holidays | `Noise maker` / `Noisemaker` | 1 | `Noisemaker` | Med |
| 57 | js/data/packs/holidays.js:310 | Holidays clue | `From Dublin` (word `Irish`) | 6 | `From Ireland` | Med |
| 58 | js/data/packs/holidays.js (several) | Holidays | `Boxing Day`, `Christmas pudding`, `Pancake Day` | 5 | British traditions; check whether they belong | Low |
| 59 | js/data/packs/holidays.js:166 / :285 etc. | Holidays | `Sparkler`/`Sparklers`; `Balloons`/`Balloon`; `Marshmallow`/`Marshmallows`; `Firecracker`/`Firecrackers`; `Hanukkah gelt`/`Gelt`; `Midnight kiss`/`Kiss at midnight` | 10 | Near-duplicates | Med |
| 60 | js/data/packs/house.js:484 | House | `Vacuum robot` | 6 | `Robot vacuum` | Med |
| 61 | js/data/packs/house.js:445 | House | `Washer` (clue `Laundry machine`, category Tools) | 9 | Check: sits in the hardware category but is clued as the laundry machine | Med |
| 62 | js/data/packs/house.js:52 / :494 | House | `Washing machine` / `Clothes washer` | 10 | Near-duplicates | Med |
| 63 | js/data/packs/index.js (names) | Pack names | `Around The House` vs holidays category `Dishes Around the World` | 4 | Capitalize "the" the same way | Low |
| 64 | js/data/packs/jobs.js:347 | Jobs | `Tollbooth` | 3 | `Toll booth` to match transport 134 (report; pick one) | Med |
| 65 | js/data/packs/jobs.js:79 / :90 etc. | Jobs | `Programmer`/`Computer programmer`; `Cameraman` 280/`Camera operator` 270; `Postman` 113/`Mail carrier` 92; `Chalkboard`/`Blackboard`; `Jester`/`Court jester`; `Captain`/`Ship captain`; `Spy`/`Secret agent` | 10 | Near-duplicates | Med |
| 66 | js/data/packs/kids.js:329 | Kids | `Walkie talkie` | 3 | `Walkie-talkie` | Med |
| 67 | js/data/packs/kids.js:396 | Kids | `Band-aid` | 4 | `Band-Aid` (body uses it) | Med |
| 68 | js/data/packs/kids.js:124 | Kids | `Mary had a little lamb` | 4 | `Mary Had a Little Lamb` (music pack) | Med |
| 69 | js/data/packs/kids.js:222 / :409 | Kids | `Pat-a-cake` / `Patty cake` | 10 | Near-duplicate | Med |
| 70 | js/data/packs/kids.js:136, :113, :256; party.js:232 | Kids/Party | `Pass the parcel`, `Musical statues`, `Egg and spoon race` | 5 | British party games; American: `Pass the present`, `Freeze dance`, `Egg-and-spoon race` (check) | Low |
| 71 | js/data/packs/kids.js:37 | Kids | `Legos` | 3 | Brand: `Lego bricks` in house pack; pick one | Low |
| 72 | js/data/packs/love.js:19 / :31 | Love | `Anthony and Cleopatra` / `Antony and Cleopatra` | 1 / 10 | `Antony and Cleopatra`; first is misspelled and a duplicate | High |
| 73 | js/data/packs/love.js:283 | Love | `Mr Darcy` | 5 | `Mr. Darcy` | Med |
| 74 | js/data/packs/love.js:154 | Love | `Heart Shaped Box` | 3 | `Heart-Shaped Box` | Med |
| 75 | js/data/packs/love.js:37, :49 | Love | `Father Daughter Dance`, `Mother Son Dance` | 3 | `Father-Daughter Dance`, `Mother-Son Dance` | Med |
| 76 | js/data/packs/love.js (many) | Love | `Ring`/`Rings` 207/219; `Pearl`/`Pearls` 279/291; `Elope`/`Elopement`; `Valentine Card`/`Valentine's Card`; `Love Note`/`Love Notes`; `Down on One Knee`/`Get Down on One Knee`/`One Knee`; `Vow Renewal`/`Renew Vows`; `Queen Victoria and Albert`/`Victoria and Albert` | 10 | Near-duplicates | Med |
| 77 | js/data/packs/love.js, halloween.js | Capitalization | Multi-word entries in Title Case while most packs use sentence case | 4 | Pick one (systematic) | Med |
| 78 | js/data/packs/movies.js:103 | Movies | `Wall-E` | 4 | `WALL-E` | Med |
| 79 | js/data/packs/movies.js:286 | Movies | `Avatar The Last Airbender` | 3 | `Avatar: The Last Airbender` | Med |
| 80 | js/data/packs/movies.js:234 | Movies | `Princess and the Frog` | 4 | `The Princess and the Frog` | Med |
| 81 | js/data/packs/movies.js:254 | Movies | `Mighty Ducks` | 4 | `The Mighty Ducks` | Med |
| 82 | js/data/packs/movies.js:33 / :435 etc. | Movies | `The Hobbit`/`Hobbit`; `Mickey`/`Mickey Mouse`; `Donald`/`Donald Duck`; `Winnie`/`Winnie the Pooh` | 10 | Near-duplicates | Med |
| 83 | js/data/packs/music.js:347 | Music | `Dont Stop Believin` | 1 / 3 | `Don't Stop Believin'` | High |
| 84 | js/data/packs/music.js:484 | Music | `Rockin Around the Christmas Tree` | 3 | `Rockin' Around the Christmas Tree` | High |
| 85 | js/data/packs/music.js:491 | Music | `Destinys Child` | 3 | `Destiny's Child` | High |
| 86 | js/data/packs/music.js:165 | Music clue | `Ol Blue Eyes` | 3 | `Ol' Blue Eyes` | High |
| 87 | js/data/packs/music.js:230 | Music | `Hello Dolly` | 3 | `Hello, Dolly!` | Med |
| 88 | js/data/packs/music.js:87 | Music | `Oklahoma` | 3 | `Oklahoma!` | Med |
| 89 | js/data/packs/music.js:486 | Music | `Acapella` | 1 | `A cappella` | Med |
| 90 | js/data/packs/music.js:55 | Music | `Les Miserables` | 1 | `Les Misérables` (check: ASCII rule) | Med |
| 91 | js/data/packs/music.js:464 / :392 | Music | `Chorus line` / `A Chorus Line` | 10 | Near-duplicate | Med |
| 92 | js/data/packs/music.js:42 / party.js:254 | Music | `Hip hop` | 3 | `Hip-hop` | Low |
| 93 | js/data/packs/music.js:69, people.js:15 | Music/People | `Beyonce` (chwsx) | 1 | `Beyoncé` only if the flags allow; check | Med |
| 94 | js/data/packs/nature.js:410 | Nature clue | `Below 32 degrees` (word `Freezing`) | 6 | `Below 32 degrees Fahrenheit` | Med |
| 95 | js/data/packs/nature.js (several) | Nature | `Storm cellar`/`Storm shelter`; `Forest fire`/`Wildfire`/`Brush fire`; `Twister`/`Tornado`; `Campground`/`Campsite` | 10 | Near-duplicates | Med |
| 96 | js/data/packs/party.js:373 | Party | `Pool party event` | 6 | `Pool party` | Med |
| 97 | js/data/packs/party.js:197 | Party | `DJ guy` | 6 | `DJ` | Med |
| 98 | js/data/packs/party.js:457, :216, :486, :496 | Party | `Singer guest`, `Teddy gift`, `Money gift`, `Cash card` | 6 | Awkward noun stacks; reword (e.g. `Singer`, `Teddy bear`, `Cash gift`) | Med |
| 99 | js/data/packs/party.js:206 | Party | `Balloons bouquet` | 2 | `Balloon bouquet` | Med |
| 100 | js/data/packs/party.js:276 | Party | `Party favors bag` | 2 | `Party favor bag` | Med |
| 101 | js/data/packs/party.js:482 / :12 | Party | `Charade` / `Charades` | 10 | Near-duplicate; also `Cheers` 39/`Cheer` 469, `Speakers` 35/`Speaker` 490, `Apple bobbing`/`Bobbing for apples`, `Karaoke`/`Karaoke night` | Med |
| 102 | js/data/packs/party.js:14 | Party clue | `90s dance craze` | 3 | `'90s dance craze` | Med |
| 103 | js/data/packs/party.js:164 | Party clue | `Disco line dance of the 70s` | 3 | `Disco line dance of the '70s` (also "Seventies" at 174) | Med |
| 104 | js/data/packs/people.js:264 | People | `George Bush` | 8 | Check: ambiguous (two presidents) | Med |
| 105 | js/data/packs/people.js:2, :24 etc. | People | `Einstein`/`Albert Einstein`; `Shakespeare`/`William Shakespeare`; `Picasso`/`Pablo Picasso`; `Elvis`/`Elvis Presley`; `Oprah`/`Oprah Winfrey`; `Columbus`/`Christopher Columbus`; `Magellan`/`Ferdinand Magellan`; `Amundsen`/`Roald Amundsen`; `Midas`/`King Midas`; `Sasquatch`/`Bigfoot` | 10 | Near-duplicates | Med |
| 106 | js/data/packs/people.js (clue) | People clue | `Pikachu=Yellow Pokemon ...` | 1 | `Pokémon` (check ASCII rule) | Low |
| 107 | js/data/packs/places.js:439 / :52 | Places | `Colosseum Rome` / `Colosseum` | 10 | Near-duplicate; also `Atlantic Ocean` 63/`Atlantic` 103, `Arctic Ocean`/`Arctic`, `Antarctic`/`Antarctica` | Med |
| 108 | js/data/packs/places.js:443 | Places clue | `Victoria Falls shared nation` (Zambia) | 6 | `Shares Victoria Falls with Zimbabwe` | Med |
| 109 | js/data/packs/science.js:441 | Science clue | `Butterfly's cocoon stage` (Chrysalis) | 8 | `Butterfly's pupa stage` (a chrysalis is not a cocoon) | Med |
| 110 | js/data/packs/science.js (various) | Science | `Tyrannosaurus rex`/`T-Rex`; `Mammoth`/`Woolly mammoth`; `Nuclear power`/`Nuclear` | 10 | Near-duplicates | Med |
| 111 | js/data/packs/science.js, music.js, christmas.js, love.js (categories) | Category names | `Earth science`, `Lab equipment`, `Technology & computers`, `Dinosaurs & fossils`, `Scientists & experiments`, `Music words`, `Bands & musicians`, `Concert & stage`, `Musical theater`, `Decorations & tree` vs Title Case in other packs | 4 | Title Case, e.g. `Earth Science` (check if shown in the UI) | Med |
| 112 | js/data/packs/transport.js, clothing.js (categories) | Category names | `Cars and Trucks`, `Hats and Headwear` vs `&` in others | 3 | Use `&` throughout | Med |
| 113 | js/data/packs/transport.js:486 | Transport | `Zip car` | 1 | `Zipcar` | Med |
| 114 | js/data/packs/transport.js:234 / :179 | Transport | `One way`, `One way trip` | 3 | `One-way`, `One-way trip` | Med |
| 115 | js/data/packs/transport.js:134 | Transport | `Toll booth` | 3 | Differs from jobs `Tollbooth`; pick one | Med |
| 116 | js/data/packs/transport.js (various) | Transport | `Crossing guard`/`School crossing guard`; `Patrol car`/`Squad car`; `Rescue helicopter`/`Helicopter rescue`; `Mail truck`/`Postal truck`; `Tow truck`/`Tow truck driver`; `Fire truck`/`Fire engine`; `Pickup`/`Pickup truck`; `Limo`/`Limousine`; `Track` 156/`Tracks` 336 | 10 | Near-duplicates | Med |
| 117 | js/data/packs/sports.js:476 | Sports | `Pull-ups bar` | 2 | `Pull-up bar` | Med |
| 118 | js/data/packs/sports.js:215 | Sports clue | `Bicep, for one` | 1 | `Biceps, for one` | Med |
| 119 | js/data/packs/sports.js:117 / :313 | Sports | `Ping-pong` / `Table tennis`; `Ring` 113/`Rings` 298 | 10 | Near-duplicates | Med |
| 120 | js/data/packs/ (all) | Clues | Pack clues use straight `'`; recipe content uses curly `’` | 3 | Standardize | Med |
| 121 | js/data/packs/holidays.js, science.js, transport.js | Clue | `Countdown=Ten, nine, eight...` (three packs) | 3 | `Ten, nine, eight…` | Low |

## Table B: UI text

| # | File:line | Where | Original text (exact) | Type | Corrected text | Conf |
|---|---|---|---|---|---|---|
| 1 | README.md:67 | Run it locally | `how the code is organised` | 5 | `organized` | High |
| 2 | README.md:5, :73 | Host guide | `Photo Booth prints` / `Photo Booth` "prints" | 7 | See Term consistency (prints / strips / album) | Med |
| 3 | js/components/add-game.js:46 | Crossword blurb | `Your own words and clues, crossed automatically.` | 6 | `Your own words and clues, arranged into a grid for you.` | Med |
| 4 | js/components/passport-logic.js:15 | Greeting | `${n} days to go, ${who}` | 3 | `${n} days to go, ${who}!` (siblings at 13, 14, 18 end with "!") | Med |
| 5 | js/components/passport-logic.js:16, :19 | Greeting | `Thanks for coming, ${who}` / `Welcome back, ${who}` | 3 | Add "!" to match `Thanks for hosting!` and `Welcome, ${who}!` | Med |
| 6 | js/components/print-pack.js:21 | Poster | `Scan the QR code, choose I'm a guest, enter your key` | 4 | `Scan the QR code, choose I'm A Guest, enter your key` (button reads `I'm A Guest`) | High |
| 7 | js/components/print-pack.js:31, :48; js/components/parties-logic.js:32; js/components/invite-logic.js:14 | Dates | `en-GB`; `Sat 19 Dec 2026`; `(Sat 19 Dec)` | 5 | Day-before-month is British. American: `Sat, Dec 19, 2026` and `(Sat, Dec 19)` (check: CLAUDE.md shows the British form) | Med |
| 8 | js/components/wizard.js:54 | Date hint | `Shows the party under Coming up until the day has passed.` | 4 | `Coming Up` (the Home heading is `Coming Up`) | High |
| 9 | js/components/wizard.js:46 | Size meter | `Measuring the QR code...` | 3 | `Measuring the QR code…` | Med |
| 10 | js/components/wizard.js:90 | Host PIN hint | `answer keys, missions and access keys` | 7 | `access codes` (the host screen says Access Codes) | Med |
| 11 | js/components/wizard-logic.js:30 | Validation | `Remove it or switch to Guest list.` | 4 | `switch to Guest List` (the option is `Guest List`) | Med |
| 12 | js/components/party-bar.js:48 | Host menu | `QR poster, key slips, guest list, answers` | 7 | The print dialog calls them `QR Poster`, `Guest Keys`, `Guest List`, `Answer Keys`; use the same words (`guest keys`) | Med |
| 13 | js/components/party-bar.js:44 | Host menu | `Show, print or share the door sign` | 7 | `door sign` vs `QR Poster` vs README `sign`: pick one | Med |
| 14 | js/components/splash.js:7 | Splash default | `Let’s party!` | 3 | Curly `’`; party.js:53 uses straight `Let's Play`. Pick one (straight is the UI majority): `Let's party!` | Med |
| 15 | js/views/prints.js:15 | Empty state | `Your album is empty. Snap some photos in a party’s Photo Booth and your strips show up here.` | 3 | Curly `’`; use straight `party's` | Med |
| 16 | js/ui/install.js:13 | Install tip | `Tap Share, then Add to Home Screen` | 4 | Matches the iOS menu name, but the button on line 11 is `Add To Home Screen`; align (check) | Low |
| 17 | js/strings.js:18 | Shared | `Loading...` | 3 | `Loading…` (used elsewhere: `Starting the camera…`) | Med |
| 18 | js/strings.js:19 | Shared | `Page not found.` | 6 | `Page not found. Go back to the start.` | Med |
| 19 | js/strings.js:16 | Shared toast | `Could not share` | 6 | `Could not share. Try Copy Link instead.` | Med |
| 20 | js/views/host-guests.js:16 | Empty state | `No guests yet. Add guests in Edit party.` | 4 | `No guests yet. Add guests in Edit Party.` | High |
| 21 | js/views/join.js:19 | Camera error | `Open your phone\'s camera app` | 3 | Straight apostrophe is fine; keep consistent with item 14 | Low |
| 22 | js/views/party.js:84 | Error | `Quick Play would not open.` | 6 | `Quick Play would not open. Go back and try again.` | Med |
| 23 | js/views/tv.js:19 | TV sign | `Ask the host for your 3-letter key` | 7 | `3-character key` (keys can contain digits; README and wizard say 3-character) | High |
| 24 | js/views/wizard.js:56, :78 | Buttons | `Saving...` / `Opening...` | 3 | `Saving…` / `Opening…` | Med |
| 25 | js/views/wizard.js:59 | Dialog | `This party has not been finished. Everything you entered is deleted.` | 6 | `This party is not finished. Everything you entered will be deleted.` | Med |
| 26 | js/views/wizard.js:82 | Error | `Copy the whole link (or the code after #/p/) and paste it again.` | 6 | `Copy the whole link and paste it again.` (the "#/p/" detail is technical) | Med |
| 27 | js/games/charades.js:45 | Result | `Time's up — ${n} correct` | 3 | `Time's up. ${n} correct` (line 64 uses a period) | Low |
| 28 | js/games/charades.js:63; scatter.js:57 | Announce | `${n} seconds left` / `${s} seconds left` | 2 | Check for n = 1 ("1 seconds left") | Low |
| 29 | js/games/charades-logic.js:45 | Starter words | `Mr Bean` | 5 | `Mr. Bean` | Med |
| 30 | js/games/headbands.js:48 | Button | `End turn` | 4 | `End Turn` (siblings `Start Turn`, `Next Player`) | High |
| 31 | js/games/mixer.js:41 | Starter question | `Which film can you watch over and over?` | 5 | `Which movie can you watch over and over?` | Med |
| 32 | js/games/wyr.js:50 | Starter question | `Live without films` | 5 | `Live without movies` | Med |
| 33 | js/games/wyr.js:90, :91, :93 | Buttons | `Start again` / `Start again?` / `Start again` | 4 | `Start Again` / `Start Again?` / `Start Again` | Med |
| 34 | js/games/photobooth.js:40 | Error | `The camera only works on a secure (https) page.` | 6 | `The camera only works on a secure page. Open the party link again from the QR code.` | Med |
| 35 | js/games/photobooth.js:35 | Validation | `Keep the caption under ${MAX_CAPTION} characters` (max 40) | 6 | `Keep the caption to ${MAX_CAPTION} characters or fewer` (under 40 would exclude 40) | Med |
| 36 | js/games/photobooth-share.js:22 | Hint | `Opens your share sheet to reach any app, or saves the picture to this device` | 3 / 6 | `Choose any app to share to, or save the picture to this phone.` | Med |
| 37 | js/games/santa-logic.js:68, :71, :72, :73, :77 | Host problems | `Press "Draw names" again.` | 4 | `Press "Draw Names" again.` (button label) | High |
| 38 | js/games/santa-logic.js:71 | Host problem | `is not a guest any more` | 2 | `is no longer a guest` | Med |
| 39 | js/games/scatter.js:47 | Validation | `Keep each category under ${MAX_CATEGORY_LENGTH + 1} characters` | 6 | `Keep each category to ${MAX_CATEGORY_LENGTH} characters or fewer` (says "under 61" for a 60 limit) | Med |
| 40 | js/games/slider.js:32 | Loading | `Loading picture...` | 3 | `Loading picture…` | Med |
| 41 | js/games/slider.js:33, :53 | Messages | `The picture couldn't load...` / `Can't load` | 3 | Elsewhere errors avoid contractions (`Could not make the picture`); use `could not` / `Cannot load` (check) | Low |
| 42 | js/games/spy-logic.js:84, :85, :87, :89 | Host problems | `Press "Deal rounds"` | 4 | `Press "Deal Rounds"` (button label) | High |
| 43 | js/games/spy.js:18 | Help | `press Deal rounds again` | 4 | `press Deal Rounds again` | High |
| 44 | js/games/werewolf.js:17, :80 | Help | `press Deal roles` / `press Deal roles` | 4 | `press Deal Roles` | High |
| 45 | js/games/werewolf.js:59 vs agent.js:12, spy.js:51 | Secret screens | `Keep it secret! Do not let anyone else see this screen.` vs `Keep it secret. Do not show anyone this screen.` | 3 | One sentence for all three games | Med |
| 46 | js/games/werewolf.js:135 | Summary | `, ...` | 3 | `, …` | Med |
| 47 | js/games/wheel.js:50 | Button | `Spinning...` | 3 | `Spinning…` | Med |
| 48 | js/games/trivia-logic.js:63 | Starter trivia | `What color do you get mixing blue and yellow?` | 2 | `What color do you get when you mix blue and yellow?` | Med |
| 49 | js/games/trivia-logic.js:65 | Starter trivia | `What gas do plants take in from the air?` (Oxygen / Nitrogen / Helium / Carbon dioxide) | 8 | Check: plants also take in oxygen; `What gas do plants use to make food?` is safer | Med |
| 50 | js/games/trivia-logic.js:75 | Starter trivia | `Which planet has the most famous rings?` | 6 | `Which planet is best known for its rings?` | Low |
| 51 | js/games/index.js:32 | Category | `Party Games` | 7 | Same as the app name (`Party Games`); consider `Party Favorites` or similar (check) | Low |
| 52 | js/games/elephant.js:24 | Empty state | `No participants yet.` | 7 | `No guests yet.` / `No names yet.` | Low |

`dev/samples.js` and `dev/christmas-party.js` have no spelling errors (only a straight/curly apostrophe and comma-inside-quotes nit in `dev/christmas-party.js:45`). `index.html` and `manifest.webmanifest` have no issues.

## Term consistency

| Concept | Variants found (with file:line) | Recommended single term |
|---|---|---|
| Game lock secret | `Access Key`/`Lock Behind An Access Key`/`Suggest Another Key` (add-game.js:73,76,78); `access key` (wizard-logic.js:25); `access keys` (wizard.js:90); `Access Codes` (host-keys.js:15, party-bar.js:41); `Access code` (party.js:78); `access code` (demo.js:22, trivia.js:30); README:23 `access key`, README:38 `Access Codes` | `access code` |
| Guest key vs other "keys" | `key` (guest), `Answer Keys`, `Guest Keys` (print-pack.js:17), `key slips` (party-bar.js:48) | `guest key` for people; `Answer Key` only for answers |
| Key length | `3-letter key` (tv.js:19) vs `3-character key` (wizard.js:65, README:3) | `3-character key` |
| Host secret | `PIN` throughout; `Host PIN`; `host mode` | `host PIN` (consistent) |
| Photo output | `Party Album` (strings.js:10, prints), `Prints` (prints.js:19), `View Prints` (passports.js:21), `strips`/`Photo strip` (prints.js:15,17; passports.js:22), `Save Strip` (photobooth.js:61), `Save Image` (passports.js:23), `Save Your Keepsake`/`keepsake` (photobooth-share.js:16,20,29), README `prints` | Screen: `Party Album`; item: `photo strip`; `View Photo Strip`, `Save Image` |
| Passport / book | `Passport`/`My Passport`/`Party Passport`; `book` is code-only | `Passport` (no user-visible "book") |
| Party QR sign | `door sign` (party-bar.js:44, wizard.js:51), `QR Poster` (print-pack.js:16), `sign` (README) | `QR poster` |
| People at the party | `guest`, `player` (werewolf.js:74,79,97), `participants` (elephant.js:24), `people`, `Plus-One` (party.js:46) | `guest` for people; `player` only in game roles |
| Home destination | `Go Home` (party.js:57), `Back To Start` (strings.js:21), README `Home` | `Home` (e.g. `Back Home`) |
| Coming Up | `Coming Up` (home.js:26) vs `Coming up` (wizard.js:54) | `Coming Up` |
| Start over | `Start Over` (draw.js:47, wizard.js:57), `Start again` (wyr.js:90), `Start Again` (werewolf.js:87 as `Start This Game Again`) | `Start Over` |
| Film / movie | `film` (mixer.js:41, wyr.js:50) vs `Movie` elsewhere | `movie` |
| Quick Play | Always `Quick Play` | consistent |
| Ellipsis | `...` (strings.js:18, wizard.js:56,78, comp wizard.js:46, slider.js:32, wheel.js:50, werewolf.js:135, party-templates.js:209, everyday.js:956) vs `…` (join.js:16,23, import.js:12, party.js:83, photobooth.js:39, etc.) | `…` |
| Apostrophes | straight `'` (party.js:44,53, demo.js:22, packs, party-templates.js) vs curly `’` (splash.js:7, prints.js:15, quickplay-everyday.js) | straight `'` |
| Dates | `Sat 19 Dec 2026` (British order) | `Sat, Dec 19, 2026` |

Totals: Table A 121 rows, Table B 52 rows. The main fixes available by find-and-replace are "..." to "…" in UI strings (about 9 places), curly to straight apostrophes in `quickplay-everyday.js`, splash.js and prints.js, "Press "Deal rounds"/"Draw names"" to Title Case button names, and "access key" to "access code".
