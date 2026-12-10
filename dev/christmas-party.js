// The sample Christmas Party. To (re)create it on this browser, open the app on the dev server and run in the console:
//   (await import('/dev/christmas-party.js')).seedChristmasParty()
// It saves the party with host PIN NOEL and returns the link. Guest keys: Zach ZK7, Monica MN4, Josh JS9,
// Hodges HG3, Lafay FY6. Trivia access code: SNOW.
import { encodeParty, partyUrl } from '../js/data/codec.js';
import { putParty, setLastPartyId } from '../js/data/party-store.js';

export const CHRISTMAS_ID = '7e4768';
export const CHRISTMAS_PIN = 'NOEL';

const NAMES = ['Zach', 'Monica', 'Josh', 'Hodges', 'Lafay'];
const KEYS = ['ZK7', 'MN4', 'JS9', 'HG3', 'FY6'];
const MISSIONS = [
  'Get three different people to say "ho ho ho" tonight.',
  'Convince someone that reindeer really can fly, for at least a full minute.',
  'Hum "Jingle Bells" until somebody else starts singing along.',
  'Get someone to swap one piece of their outfit with you for the rest of the party.',
  'Slip the words "figgy pudding" into three separate conversations.',
];

export function christmasParty() {
  return {
    id: CHRISTMAS_ID,
    name: 'Christmas Party',
    theme: 11,
    date: '2026-12-19',
    games: [
      { id: 'wd', type: 'wordle', name: 'Holiday Wordle', lock: null, def: { w: ['SNOW', 'MERRY', 'TINSEL', 'JINGLE'] } },
      { id: 'xw', type: 'crossword', name: 'Holiday Crossword', lock: null, def: { w: [
        ['SNOWMAN', 'Frosty is one'], ['REINDEER', 'Rudolph, for one'], ['TINSEL', 'Shiny tree garland'],
        ['STOCKING', 'Hung by the chimney with care'], ['CAROL', 'Song sung door to door'],
        ['MISTLETOE', 'Stand under it for a kiss'], ['COCOA', 'Hot drink with marshmallows'],
        ['SLEIGH', "Santa's ride"], ['ELF', "One of Santa's helpers"],
      ] } },
      { id: 'ws', type: 'wordsearch', name: 'Holiday Word Search', lock: null, def: { w: ['SANTA', 'SLEIGH', 'STAR', 'GIFTS', 'HOLLY', 'WREATH', 'CANDY', 'BELLS', 'ANGEL', 'FROST'], n: 12 } },
      { id: 'sh', type: 'hunt', name: 'Christmas scavenger hunt', lock: null, def: { i: [
        'A candy cane', 'Someone wearing a Santa hat', 'An ornament shaped like an animal', 'A gingerbread person',
        'Mistletoe (stand under it at your own risk)', 'A wrapped gift with a bow on top', 'Lights that blink',
        'Something that smells like pine', 'A snow globe', 'A stocking with a name on it',
      ] } },
      { id: 'tr', type: 'trivia', name: 'Holiday trivia', lock: 'SNOW', def: { q: [
        ["How many reindeer pull Santa's sleigh, counting Rudolph?", ['7', '8', '9', '12'], 2, 10],
        ['In the song, what does my true love give me on the fifth day?', ['Five French hens', 'Five golden rings', 'Five calling birds', 'Five turtle doves'], 1, 10],
        ['In "Home Alone", where is the family flying when they leave Kevin behind?', ['London', 'Rome', 'Paris', 'Miami'], 2, 10],
        ["What is the name of the Grinch's dog?", ['Max', 'Buddy', 'Rex', 'Spot'], 0, 10],
        ["In the song, what is Frosty the Snowman's nose?", ['A carrot', 'A lump of coal', 'A corncob', 'A button'], 3, 15],
        ['In "Elf", what are the four main food groups?', ['Cookies, milk, cocoa and cake', 'Candy, candy canes, candy corn and syrup', 'Pie, fudge, eggnog and toffee', 'Sugar, spice, everything nice'], 1, 15],
        ['Which ghost visits Scrooge first in "A Christmas Carol"?', ['Christmas Past', 'Christmas Present', 'Jacob Marley', 'Christmas Yet to Come'], 2, 20],
        ['Which country is usually credited with starting the Christmas tree tradition?', ['England', 'Norway', 'United States', 'Germany'], 3, 10],
      ] } },
      { id: 'ag', type: 'agent', name: 'Secret elf missions', lock: null, def: { b: 'Complete your mission before dessert without anyone catching on. If someone guesses it, you are out!' } },
      { id: 'pb', type: 'photobooth', name: 'Photo Booth', lock: null, def: { c: 'Merry Christmas!' } },
      { id: 'we', type: 'elephant', name: 'White elephant', lock: null, def: { p: [...NAMES] } },
      { id: 'ck', type: 'checklist', name: 'Tonight', lock: null, def: { i: [
        ['18:00', 'Arrive and grab a hot cocoa'], ['18:30', 'Ugly sweater photos'], ['19:00', 'Dinner'],
        ['19:45', 'Holiday trivia'], ['20:15', 'White elephant swap'], ['21:00', 'Dessert and secret mission reveals'], ['', 'Cookie swap all night'],
      ] } },
      { id: 'sl', type: 'slider', name: 'Holiday picture puzzles', lock: null, def: { p: [['@snow', 3], ['@fireworks', 4], ['@picnic', 5]] } },
    ],
    guests: NAMES.map((name, i) => ({ name, key: KEYS[i], secrets: { ag: MISSIONS[i] } })),
  };
}

// Saves the party on this browser and returns its link (for base, the app's address; defaults to this page's).
export async function seedChristmasParty(base) {
  const party = christmasParty();
  const code = await encodeParty(party, CHRISTMAS_PIN);
  putParty(party.id, code, party.name, party.date);
  setLastPartyId(party.id);
  return partyUrl(code, base);
}
