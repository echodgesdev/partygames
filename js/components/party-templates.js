// Party templates: a theme, a Photo Booth tagline and ready-made games the host then edits (no DOM).
// Defs are compact like any stored def (CLAUDE.md def table). Content is general and needs no names.
import { THEMES } from '../data/theme.js';
import { gameType } from '../games/index.js';
import { KEY_LENGTH, needsGuestList, nextGameId, randomCode } from './wizard-logic.js';

export const BLANK = 'blank';
const POINTS = 10;

function themeIndex(id) {
  return THEMES.findIndex((t) => t.id === id);
}

// [question, [choices], correct index, points]
function ask(text, choices, correct) {
  return [text, choices, correct, POINTS];
}

// Spy rounds (place indexes) do not depend on the guests, so the def starts valid; the host deals roles once the guests are in.
const SPY_ROUNDS = [3, 12, 21, 8, 26];

export const TEMPLATES = Object.freeze([
  {
    id: 'birthday',
    name: 'Birthday',
    glyph: '🎂',
    theme: themeIndex('confetti'),
    caption: 'Another Trip Around The Sun',
    games: [
      {
        type: 'trivia',
        name: 'Birthday Trivia',
        def: {
          q: [
            ask('What do people do before blowing out the candles?', ['Sing', 'Make a wish', 'Clap', 'Count to ten'], 1),
            ask('What was the "Happy Birthday" tune first called?', ['Good Morning To All', 'Cake Song', 'Many Happy Returns', 'Candle Waltz'], 0),
            ask('How often does a February 29 birthday come around?', ['Every year', 'Every 2 years', 'Every 4 years', 'Every 10 years'], 2),
            ask('Which gem is the April birthstone?', ['Ruby', 'Diamond', 'Emerald', 'Pearl'], 1),
            ask('Which gem is the May birthstone?', ['Emerald', 'Sapphire', 'Opal', 'Garnet'], 0),
            ask('How many days are in a leap year?', ['364', '365', '366', '367'], 2),
          ],
        },
      },
      {
        type: 'bingo',
        name: 'People Bingo',
        def: {
          i: [
            'Has a pet', 'Plays an instrument', 'Speaks two languages', 'Was born in another state',
            'Loves pineapple on pizza', 'Has run a race', 'Can juggle', 'Has been on a plane this year',
            'Is a morning person', 'Has met a celebrity', 'Can whistle a tune', 'Loves spicy food',
            'Has a birthday this month', 'Knows how to knit', 'Has a twin', 'Has visited another country',
          ],
          n: 4,
        },
      },
      {
        type: 'wyr',
        name: 'Would You Rather',
        def: {
          q: [
            ['Cake for breakfast every day', 'Pizza for dessert every day'],
            ['Have a party every weekend', 'Have one giant party each year'],
            ['Always be 10 minutes early', 'Always be 10 minutes late'],
            ['Fly anywhere you like', 'Be invisible whenever you like'],
            ['Sing every word you say', 'Dance everywhere you go'],
          ],
        },
      },
    ],
  },
  {
    id: 'holiday',
    name: 'Holiday',
    glyph: '🎄',
    theme: themeIndex('lodge'),
    caption: 'Merry And Bright',
    games: [
      { type: 'wordle', name: 'Holiday Wordle', def: { w: ['SANTA', 'TINSEL', 'SLEIGH', 'JOLLY', 'ELVES', 'COCOA'] } },
      {
        type: 'trivia',
        name: 'Holiday Trivia',
        def: {
          q: [
            ask('Which reindeer has a red nose?', ['Dasher', 'Rudolph', 'Prancer', 'Comet'], 1),
            ask('Which country started the Christmas tree tradition?', ['Germany', 'Spain', 'Brazil', 'Japan'], 0),
            ask('How many days of Christmas are in the song?', ['7', '10', '12', '14'], 2),
            ask('What do people kiss under at Christmas?', ['A snowflake', 'Mistletoe', 'A stocking', 'A bell'], 1),
            ask('Who visits Scrooge first in A Christmas Carol?', ['Ghost of Christmas Past', 'Jacob Marley', 'Tiny Tim', 'Bob Cratchit'], 1),
            ask('Which holiday sweet is shaped like a hook?', ['Gumdrop', 'Peppermint bark', 'Candy cane', 'Fudge'], 2),
          ],
        },
      },
      {
        type: 'charades',
        name: 'Holiday Charades',
        def: {
          w: [
            'Decorating the tree', 'Wrapping a gift', 'Building a snowman', 'Hanging stockings',
            'Roasting chestnuts', 'Sleigh ride', 'Singing carols', 'Ice skating',
            'Baking cookies', 'Sipping cocoa', 'Shoveling snow', 'Opening presents',
          ],
        },
      },
      { type: 'santa', name: 'Secret Santa', def: {} },
    ],
  },
  {
    id: 'gamenight',
    name: 'Game Night',
    glyph: '🎲',
    theme: themeIndex('arcade'),
    caption: 'Let The Games Begin',
    games: [
      {
        type: 'charades',
        name: 'Charades',
        def: {
          w: [
            'Riding a bike', 'Brushing teeth', 'Playing guitar', 'Surfing', 'Baking a cake', 'Taking a selfie',
            'Walking a dog', 'Mowing the lawn', 'Juggling', 'Fishing', 'Painting a wall', 'Swimming',
          ],
        },
      },
      {
        type: 'headbands',
        name: 'Headbands',
        def: {
          w: [
            'Pizza', 'Elephant', 'Pirate', 'Astronaut', 'Giraffe', 'Mermaid',
            'Dinosaur', 'Cowboy', 'Unicorn', 'Robot', 'Lighthouse', 'Penguin',
          ],
        },
      },
      { type: 'scatter', name: 'Letter Categories', def: { c: ['Animal', 'Food', 'City', 'Movie', 'Something in a kitchen', 'Job'] } },
      { type: 'spy', name: 'Spy Among Us', def: { r: SPY_ROUNDS } },
    ],
  },
  {
    id: 'shower',
    name: 'Baby Shower',
    glyph: '🍼',
    theme: themeIndex('garden'),
    caption: 'Oh Baby!',
    games: [
      { type: 'wordsearch', name: 'Baby Word Search', def: { w: ['BABY', 'CRIB', 'DIAPER', 'ONESIE', 'BOTTLE', 'RATTLE', 'LULLABY', 'STROLLER'] } },
      {
        type: 'trivia',
        name: 'Baby Trivia',
        def: {
          q: [
            ask('About how many hours a day does a newborn sleep?', ['4 to 6', '8 to 10', '14 to 17', '20 to 22'], 2),
            ask('What is a baby kangaroo called?', ['Cub', 'Joey', 'Pup', 'Kit'], 1),
            ask('What is a baby swan called?', ['Gosling', 'Cygnet', 'Duckling', 'Chick'], 1),
            ask('What is a baby goat called?', ['Kid', 'Lamb', 'Calf', 'Foal'], 0),
            ask('About how many bones is a baby born with?', ['150', '206', '300', '400'], 2),
            ask('How many teeth does a newborn usually have?', ['None', 'Two', 'Eight', 'Twenty'], 0),
          ],
        },
      },
      {
        type: 'wyr',
        name: 'Would You Rather',
        def: {
          q: [
            ['Change every diaper', 'Do every night feeding'],
            ['Have a baby who sleeps all day', 'Have a baby who laughs all day'],
            ['Always know what baby wants', 'Always have a nap when you need one'],
            ['Have triplets', 'Have a baby who never cries'],
            ['Sing a lullaby in public', 'Dance a silly dance in public'],
          ],
        },
      },
    ],
  },
  {
    id: 'wedding',
    name: 'Wedding',
    glyph: '💍',
    theme: themeIndex('wedding'),
    caption: 'Love Is In The Air',
    games: [
      {
        type: 'trivia',
        name: 'Wedding Trivia',
        def: {
          q: [
            ask('Which finger traditionally wears the wedding ring in the U.S.?', ['Left index', 'Left middle', 'Left ring', 'Right pinky'], 2),
            ask('Something old, something new, something borrowed, something...?', ['Gold', 'Blue', 'Red', 'Green'], 1),
            ask('Which gift is traditional for a 25th anniversary?', ['Silver', 'Gold', 'Paper', 'Pearl'], 0),
            ask('Which gift is traditional for a 50th anniversary?', ['Silver', 'Crystal', 'Gold', 'Diamond'], 2),
            ask('Which gem is classic for an engagement ring?', ['Ruby', 'Diamond', 'Opal', 'Topaz'], 1),
            ask('Which flower is the classic symbol of love?', ['Daisy', 'Tulip', 'Rose', 'Sunflower'], 2),
          ],
        },
      },
      {
        type: 'mixer',
        name: 'Mixer Questions',
        def: {
          q: [
            'How do you know the couple?',
            'What is the best advice you have for a happy marriage?',
            'What is your go-to karaoke song?',
            'What is the best wedding you have been to?',
            'What is your favorite dance move?',
            'What is the best meal you have ever had?',
            'Which movie couple is your favorite?',
            'Where is the best place you have traveled?',
          ],
        },
      },
      {
        type: 'bingo',
        name: 'People Bingo',
        def: {
          i: [
            'Has been married more than 10 years', 'Traveled far to be here', 'Has caught a bouquet',
            'Has been a bridesmaid or groomsman', 'Has danced already tonight', 'Is wearing something blue',
            'Has a wedding next year', 'Cried at a wedding before', 'Knows how to waltz',
            'Met their partner at a party', 'Has sung karaoke', 'Loves wedding cake',
            'Has given a toast', 'Has taken a photo tonight', 'Is wearing a tie', 'Has a song to request',
          ],
          n: 4,
        },
      },
      {
        type: 'checklist',
        name: 'Party Checklist',
        def: {
          i: [
            ['4:00 PM', 'Guests arrive'],
            ['4:30 PM', 'Ceremony'],
            ['5:30 PM', 'Cocktail hour'],
            ['6:30 PM', 'Dinner'],
            ['7:30 PM', 'Toasts'],
            ['8:00 PM', 'Cake cutting'],
            ['8:15 PM', 'First dance'],
            ['9:00 PM', 'Dance party'],
          ],
        },
      },
    ],
  },
]);

export function templateById(id) {
  return TEMPLATES.find((t) => t.id === id) ?? null;
}

function copy(value) {
  return JSON.parse(JSON.stringify(value));
}

// A new party with the template's theme, tagline and games; id, name, date, guests and open stay.
// Games of the old party are gone (and their secrets with them), personal games are skipped for an open party.
export function applyTemplate(party, templateId) {
  const old = party.games.map((g) => g.id);
  const next = {
    id: party.id,
    name: party.name,
    theme: party.theme,
    ...(party.style && !templateById(templateId) ? { style: copy(party.style) } : {}),
    date: party.date ?? '',
    caption: '',
    ...(party.open ? { open: true } : {}),
    games: [],
    guests: copy(party.guests ?? []).map((g) => {
      const secrets = { ...(g.secrets ?? {}) };
      for (const id of old) delete secrets[id];
      return { ...g, secrets };
    }),
  };
  const template = templateById(templateId);
  if (!template) return next; // 'blank': no games, no tagline
  next.theme = template.theme;
  next.caption = template.caption;
  for (const entry of template.games) {
    if (party.open && needsGuestList(entry.type)) continue;
    const mod = gameType(entry.type);
    next.games.push({
      id: nextGameId(next, old),
      type: entry.type,
      name: entry.name,
      lock: mod.requiresLock ? randomCode(KEY_LENGTH) : null,
      def: copy(entry.def),
    });
  }
  return next;
}
