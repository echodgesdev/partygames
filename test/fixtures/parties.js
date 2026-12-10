// Realistic parties for codec size checks. Def shapes follow CLAUDE.md.

const NAMES = ['Alice', 'Ben', 'Chloe', 'Dev', 'Ella', 'Finn', 'Grace', 'Hugo', 'Isla', 'Jack', 'Kiran', 'Lucy'];
const KEYS = ['A7K', 'B3Q', 'C9X', 'D4M', 'E2R', 'F8T', 'G5W', 'H6Z', 'J3N', 'K7P', 'L9V', 'M4Y'];
const MISSIONS = [
  'Get three people to say "fantastic" before dessert.',
  'Swap seats with the host without anyone noticing it.',
  'Start a toast and make it entirely about the weather.',
  'Learn the middle name of everyone sitting at your table.',
  'Convince someone you once met a famous footballer.',
  'Hum the same tune all night until someone joins in.',
  'Get the host to show you their oldest photo on a phone.',
  'Use the word "magnificent" in five different sentences.',
  'Persuade two guests to swap drinks without explaining.',
  'Find out what everyone had for breakfast this morning.',
  'Get someone to teach you a card trick before 10pm.',
  'Compliment every guest on their shoes at least once.',
];

export const TRIVIA = {
  q: [
    ['What year did the host move to this city?', ['2015', '2017', '2019', '2021'], 1, 10],
    ['Which is the host\'s favourite cake?', ['Carrot', 'Chocolate', 'Lemon drizzle', 'Red velvet'], 2, 10],
    ['How many countries has the host visited?', ['5', '12', '20', '31'], 2, 20],
    ['What was the host\'s first job?', ['Paper round', 'Waiter', 'Shop assistant', 'Lifeguard'], 0, 10],
    ['Which band did the host see live first?', ['Oasis', 'Blur', 'Coldplay', 'Muse'], 3, 10],
    ['What is the name of the host\'s first pet?', ['Biscuit', 'Pepper', 'Max', 'Luna'], 1, 10],
    ['Where did the host go on their last holiday?', ['Lisbon', 'Rome', 'Edinburgh', 'Crete'], 0, 10],
    ['Which sport did the host play at school?', ['Hockey', 'Netball', 'Rugby', 'Tennis'], 3, 10],
    ['What is the host\'s go-to karaoke song?', ['Bohemian Rhapsody', 'Dancing Queen', 'Mr Brightside', 'Wonderwall'], 2, 20],
    ['How many siblings does the host have?', ['None', 'One', 'Two', 'Three'], 2, 10],
  ],
};

function guests(n, withMission) {
  return NAMES.slice(0, n).map((name, i) => ({
    name,
    key: KEYS[i],
    secrets: withMission ? { ag: MISSIONS[i] } : {},
  }));
}

export function typicalParty() {
  return {
    id: '3fa09c',
    name: 'Sam\'s 30th Birthday Bash',
    theme: 5,
    date: '',
    caption: '',
    games: [
      { id: 'tr', type: 'trivia', name: 'How well do you know Sam?', lock: 'QUIZ7', def: TRIVIA },
      { id: 'wd', type: 'wordle', name: 'Party Wordle', lock: null, def: { w: ['PARTY', 'CAKE', 'BALLOON', 'GIFTS', 'DANCE'] } },
      {
        id: 'hu', type: 'hunt', name: 'Garden scavenger hunt', lock: null, def: {
          i: ['Something blue', 'A spoon', 'A photo of Sam as a child', 'A party hat', 'A board game',
            'A pine cone', 'Something older than you', 'A feather', 'A red sock', 'A birthday card'],
        },
      },
      {
        id: 'cl', type: 'checklist', name: 'Tonight', lock: null, def: {
          i: [['18:00', 'Guests arrive'], ['18:30', 'Trivia'], ['19:00', 'Scavenger hunt'], ['19:30', 'Dinner'],
            ['20:30', 'Speeches'], ['', 'White elephant swap'], ['22:00', 'Cake'], ['23:00', 'Dancing']],
        },
      },
      { id: 'we', type: 'elephant', name: 'White elephant', lock: null, def: { p: [...NAMES] } },
      { id: 'ag', type: 'agent', name: 'Secret agents', lock: null, def: { b: 'Complete your mission before 10pm. Do not get caught!' } },
      {
        id: 'sl', type: 'slider', name: 'Photo puzzles', lock: null, def: {
          p: [['https://images.example.com/party/sam-30th/beach-holiday-2019-photo.jpg', 3],
            ['https://images.example.com/party/sam-30th/graduation-day-photo-full.jpg', 5]],
        },
      },
    ],
    guests: guests(12, true),
  };
}

export function smallParty() {
  return {
    id: '0a1b2c',
    name: 'Games night',
    theme: 2,
    date: '',
    caption: '',
    games: [
      { id: 'wd', type: 'wordle', name: 'Wordle', lock: null, def: { w: ['PIZZA', 'GAMES', 'NIGHT'] } },
      { id: 'tr', type: 'trivia', name: 'Quiz', lock: 'ABC', def: { q: TRIVIA.q.slice(0, 5) } },
      { id: 'ag', type: 'agent', name: 'Agents', lock: null, def: { b: 'Before midnight.' } },
    ],
    guests: guests(6, true),
  };
}
