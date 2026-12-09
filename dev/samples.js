// One realistic sample def per game type, for dev/game.html. Each game's task owns its own entry.
// Def shapes are proposals from task 1; a game task may change its own shape (keep it compact).

export const DEV_GAME_ID = 'g1';

export const GUESTS = [
  { name: 'Alice', key: 'A7K', secrets: { [DEV_GAME_ID]: 'Get three people to say "fantastic" before dessert.' } },
  { name: 'Ben', key: 'B3Q', secrets: { [DEV_GAME_ID]: 'Swap seats with the host without them noticing.' } },
  { name: 'Chloe', key: 'C9X', secrets: { [DEV_GAME_ID]: 'Start a toast and make it about the weather.' } },
  { name: 'Dev', key: 'D4M', secrets: { [DEV_GAME_ID]: 'Learn the middle name of everyone at your table.' } },
];

export const SAMPLES = {
  // w: one word per round, uppercase, 4-7 letters
  wordle: { w: ['PARTY', 'CAKE', 'BALLOON'] },
  // i: items to find
  hunt: { i: ['Something blue', 'A spoon', 'A photo of the host as a child', 'A party hat', 'A board game'] },
  // q: [question, [choices], correct index, points]
  trivia: {
    q: [
      ['What year did the host move to this city?', ['2015', '2017', '2019', '2021'], 1, 10],
      ['Which is the host\'s favourite cake?', ['Carrot', 'Chocolate', 'Lemon drizzle'], 2, 10],
      ['How many countries has the host visited?', ['5', '12', '20', '31'], 2, 20],
      ['Which of these long-winded, rather wordy answers describes what the host said at their own wedding speech?', ['Absolutely nothing at all, because they forgot the cue cards at home', 'A heartfelt thank you to everyone who travelled so far to be there', 'An extremely long story about a goat'], 1, 30],
    ],
  },
  // b: briefing shown to every agent; each guest's mission is a secret (guest.secrets[gameId])
  agent: { b: 'Complete your mission before 10pm. Do not get caught!' },
  // p: participants
  elephant: { p: GUESTS.map((g) => g.name) },
  // i: [time or '', text]
  checklist: { i: [['18:00', 'Guests arrive'], ['18:30', 'Trivia'], ['19:30', 'Dinner'], ['', 'White elephant swap'], ['22:00', 'Cake']] },
  // p: [image URL or @built-in name, grid size 3|5|7]
  slider: { p: [['@fireworks', 3], ['@wave', 4], ['../icons/icon-512.png', 3]] },
  // w: words or phrases to act out; t: seconds per turn (omitted = 60)
  charades: { w: ['Brushing your teeth', 'Titanic', 'Riding a horse', 'Making a pizza', 'The Lion King', 'Surfing', 'Changing a light bulb', 'Superman'], t: 45 },
  // c: categories; t: seconds per round (omitted = 120)
  scatter: { c: ['A fruit', 'Something in a kitchen', 'A famous person', 'A city', 'A TV show', 'Something cold', 'An animal', 'A reason to be late'] },
  // i: "find someone who..." prompts; n: card size 3|4|5 (omitted = 5)
  bingo: { i: ['Has been to Japan', 'Plays an instrument', 'Has a pet', 'Was born in winter', 'Speaks three languages', 'Has run a marathon', 'Hates chocolate', 'Can juggle', 'Has met a celebrity'], n: 3 },
  // p: prizes in draw order; n: names in the hat
  draw: { p: ['Grand prize: gift card', 'Bottle of bubbly', 'Box of chocolates'], n: GUESTS.map((g) => g.name) },
  crossword: { w: [['CANDLE', 'It glows on a cake'], ['PARTY', 'A celebration'], ['BALLOON', 'Fill it with air'], ['DANCE', 'Move to the music'], ['GIFT', 'Wrapped surprise'], ['CAKE', 'Sweet treat with layers']] },
  wordsearch: { w: ['PARTY', 'CAKE', 'BALLOON', 'MUSIC', 'DANCE', 'GIFT', 'CANDLE', 'CONFETTI'] },
  headbands: { w: ['Elephant', 'Pizza', 'Taylor Swift', 'Penguin', 'Batman', 'Eiffel Tower', 'Toothbrush', 'Harry Potter', 'Volcano', 'Snowman'], t: 45 },
  mixer: { q: ['What was your first concert?', 'Who here have you known the longest?', 'What is the best gift you have ever received?', 'If you could live anywhere, where would it be?', 'What is your hidden talent?', 'What is your go-to karaoke song?'] },
  photobooth: { c: 'Thanks for coming!' },
  santa: { b: '$25', d: 'Gift swap after dinner' },
  spy: { r: [0, 3, 5] },
  werewolf: { k: 3, x: 'SD' },
  wheel: { o: ['Sing a song', 'Tell a joke', 'Do a dance', 'Give a toast', 'Pick the next song', 'Free pass'] },
  wyr: { q: [['Always be cold', 'Always be hot'], ['Have a rewind button', 'Have a pause button'], ['Only eat pizza', 'Never eat pizza again'], ['Be able to fly', 'Be invisible']] },
};

// Per-type guest secrets (guest.secrets[DEV_GAME_ID]) for games that keep something private per guest,
// one per GUESTS entry. Types not listed use the secret agent missions in GUESTS.
export const SECRETS = {
  santa: ['Ben', 'Chloe', 'Dev', 'Alice'],
  spy: ['100', '010', '000', '001'],
  werewolf: ['WVD', 'SWV', 'DSW', 'VDS'],
};
