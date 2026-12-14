// Party templates: a theme, a Photo Booth tagline and ready-made games the host then edits (no DOM).
// Defs are compact like any stored def (CLAUDE.md def table). Content is general and needs no names.
import { clone } from '../core/clone.js';
import { PACKS } from '../data/packs.js';
import { THEMES } from '../data/theme.js';
import { gameType } from '../games/index.js';
import { KEY_LENGTH, needsGuestList, nextGameId, randomCode } from './wizard-logic.js';

export const BLANK = 'blank';
const POINTS = 10;

function themeIndex(id) {
  return THEMES.findIndex((t) => t.id === id);
}

// A word game drawing `count` words from a built-in pack: `{ w: [], k: [pack id, count, pack size] }`.
function fromPack(slug, count) {
  const pack = PACKS.find((p) => p.slug === slug);
  return { w: [], k: [pack.id, count, pack.size] };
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
            ask('What do people traditionally do silently before blowing out the candles?', ['Sing', 'Make a wish', 'Clap', 'Count to ten'], 1),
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
      { type: 'charades', name: 'Party Charades', def: fromPack('party', 40) },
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
      { type: 'wordle', name: 'Twelve Days of Wordle', def: fromPack('christmas', 6) },
      {
        type: 'trivia',
        name: 'Jolly Holly Trivia',
        def: {
          q: [
            ask('Counting Jacob Marley, how many ghosts visit Scrooge?', ['Two', 'Three', 'Four', 'Five'], 2),
            ask('In the song "Frosty the Snowman," what is Frosty\'s nose?', ['A carrot', 'A button', 'A cherry', 'A pebble'], 1),
            ask('In which country is fried chicken a hugely popular Christmas dinner?', ['Brazil', 'Italy', 'Japan', 'Australia'], 2),
            ask('Rudolph was created in 1939 for a booklet from which store?', ['Sears', "Macy's", 'Montgomery Ward', 'Woolworth'], 2),
            ask('In "Elf," which is NOT one of the four main elf food groups?', ['Candy corn', 'Syrup', 'Gingerbread', 'Candy canes'], 2),
            ask('Which country sends London a giant Christmas tree every year as a thank-you?', ['Norway', 'Sweden', 'Denmark', 'Finland'], 0),
            ask('In "Xmas," what does the X stand for?', ['A Roman numeral ten', 'A kiss', 'The Greek letter chi', 'An unknown date'], 2),
            ask('How many gifts are given in total in "The Twelve Days of Christmas"?', ['78', '144', '364', '365'], 2),
          ],
        },
      },
      {
        type: 'crossword',
        name: 'Fruitcake-Hard Crossword',
        def: {
          w: [
            ['SCROOGE', 'Dickens miser who changes his ways in a single night'],
            ['MISTLETOE', 'Hanging plant that can lead to a kiss'],
            ['POINSETTIA', 'Red-leaved plant named for a U.S. envoy to Mexico'],
            ['EGGNOG', 'Creamy, nutmeg-dusted holiday drink'],
            ['BLITZEN', 'Reindeer whose name means lightning in German'],
            ['TINSEL', 'Shiny strands once made of real silver'],
            ['MANGER', 'Feeding trough that served as a cradle'],
            ['KRAMPUS', 'Horned Alpine figure who scares naughty kids'],
          ],
        },
      },
      { type: 'charades', name: 'Christmas Charades', def: fromPack('christmas', 40) },
      {
        type: 'wyr',
        name: 'Naughty or Nice: Would You…',
        def: {
          q: [
            ['Wrap every gift in newspaper', 'Wrap every gift in duct tape'],
            ['Untangle every string of lights', 'Build every toy with no instructions'],
            ['Be visited by three ghosts tonight', 'Be stuck in an elevator with Buddy the Elf'],
            ['Let Clark Griswold decorate your house', 'Let the Grinch pick your presents'],
            ['Wake up at 5 a.m. with excited kids', 'Stay up until 2 a.m. assembling toys'],
            ['Get a gift you hate and have to act thrilled', 'Give a gift someone clearly hates'],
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
        def: fromPack('actions', 40),
      },
      {
        type: 'headbands',
        name: 'Movie Headbands',
        def: fromPack('movies', 40),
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
      { type: 'wordsearch', name: 'Baby Word Search', def: fromPack('kids', 12) },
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
            ask('Something old, something new, something borrowed, something…?', ['Gold', 'Blue', 'Red', 'Green'], 1),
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
            'Where is the best place you have traveled to?',
          ],
        },
      },
      {
        type: 'bingo',
        name: 'People Bingo',
        def: {
          i: [
            'Has been married more than 10 years', 'Has traveled far to be here', 'Has caught a bouquet',
            'Has been a bridesmaid or groomsman', 'Has danced already tonight', 'Is wearing something blue',
            'Has a wedding next year', 'Has cried at a wedding', 'Knows how to waltz',
            'Has met their partner at a party', 'Has sung karaoke', 'Loves wedding cake',
            'Has given a toast', 'Has taken a photo tonight', 'Is wearing a tie', 'Has a song to request',
          ],
          n: 4,
        },
      },
      { type: 'wordsearch', name: 'Wedding Word Search', def: fromPack('love', 12) },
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

// A new party with the template's theme, tagline and games; id, name, date, guests and open stay.
// Games of the old party are gone (and their secrets with them), personal games are skipped for an open party.
export function applyTemplate(party, templateId) {
  const old = party.games.map((g) => g.id);
  const next = {
    id: party.id,
    name: party.name,
    theme: party.theme,
    ...(party.style && !templateById(templateId) ? { style: clone(party.style) } : {}),
    date: party.date ?? '',
    caption: '',
    ...(party.open ? { open: true } : {}),
    games: [],
    guests: clone(party.guests ?? []).map((g) => {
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
      def: clone(entry.def),
    });
  }
  return next;
}
