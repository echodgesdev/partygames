// Builds the word packs: reads dev/packs/packs.json (id, slug, name, glyph; ids are permanent) and
// dev/packs/<slug>.csv (columns: word,category,games,clue), checks every row, and writes
// js/data/packs/<slug>.js and js/data/packs/index.js. Edit the CSVs, never the written files.
// Run: node dev/packs.mjs            (check and write)
//      node dev/packs.mjs --check    (check only)
// A pack only grows: a written pack's words must keep their place, spelling and game letters
// (clues and categories may change), or old parties would draw different words.
// A Charades/Headbands-only word may have its spelling fixed: those games only show it.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { entryProblems } from '../js/data/packs.js';

const DIR = new URL('./packs/', import.meta.url);
const OUT = new URL('../js/data/packs/', import.meta.url);
const LETTERS = 'chwsx';
const checkOnly = process.argv.includes('--check');

// RFC 4180-ish: commas, "quoted, fields" and "" for a quote inside quotes.
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((f) => f.trim()));
}

function readWritten(slug) {
  const file = new URL(`${slug}.js`, OUT);
  if (!existsSync(file)) return null;
  const text = readFileSync(file, 'utf8');
  return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
}

const manifest = JSON.parse(readFileSync(new URL('packs.json', DIR), 'utf8'));
const index = [];
let failed = false;
for (const { id, slug, name, glyph } of manifest) {
  const file = new URL(`${slug}.csv`, DIR);
  if (!existsSync(file)) { console.error(`${slug}: no ${slug}.csv`); failed = true; continue; }
  const [head, ...rows] = parseCsv(readFileSync(file, 'utf8').replace(/^﻿/, ''));
  if (head.join(',').trim().toLowerCase() !== 'word,category,games,clue') { console.error(`${slug}: the header must be word,category,games,clue`); failed = true; continue; }
  const cats = [];
  const words = [];
  const seen = new Map();
  const problems = [];
  rows.forEach((cells, n) => {
    const [word = '', category = '', games = '', clue = ''] = cells.map((c) => c.trim());
    const line = n + 2;
    if (!cats.includes(category) && category) cats.push(category);
    const order = [...LETTERS].filter((l) => games.includes(l)).join('');
    const entry = clue ? [word, cats.indexOf(category), order, clue] : [word, cats.indexOf(category), order];
    const key = word.toUpperCase();
    if (seen.has(key)) problems.push(`line ${line} "${word}": same word as line ${seen.get(key)}`);
    seen.set(key, line);
    if (order.length !== games.replace(/\s/g, '').length) problems.push(`line ${line} "${word}": games may only use ${LETTERS}, each once`);
    for (const p of entryProblems(entry)) problems.push(`line ${line} "${word}": ${p}`);
    words.push(entry);
  });
  const old = readWritten(slug);
  if (old) {
    old.words.forEach(([word, , games], i) => {
      const now = words[i];
      // Charades and Headbands only show the word and save turns by number, so their spelling may be fixed.
      // Letter games (wordle, word search, crossword) build puzzles from the letters, so those words never change.
      const showOnly = !/[wsx]/.test(games);
      if (!now || now[2] !== games || (now[0] !== word && !showOnly)) problems.push(`word ${i + 1} was "${word}" (${games}); packs only grow, so it must stay`);
    });
  }
  const counts = Object.fromEntries([...LETTERS].map((l) => [l, words.filter((w) => w[2].includes(l)).length]));
  console.log(`${slug}: ${words.length} words, ${cats.length} categories; charades ${counts.c}, headbands ${counts.h}, wordle ${counts.w}, word search ${counts.s}, crossword ${counts.x}`);
  if (problems.length) {
    failed = true;
    console.error(problems.slice(0, 40).map((p) => `  ${slug}: ${p}`).join('\n'));
    if (problems.length > 40) console.error(`  ...and ${problems.length - 40} more`);
    continue;
  }
  index.push({ id, slug, name, glyph, size: words.length, counts });
  if (!checkOnly) {
    writeFileSync(new URL(`${slug}.js`, OUT), `// Written by node dev/packs.mjs from dev/packs/${slug}.csv: edit the CSV, never this file.\n// Entries: [word, category index, games (c charades, h headbands, w wordle, s word search, x crossword), clue?]\nexport default ${JSON.stringify({ id, cats, words })};\n`);
  }
}
if (failed) process.exit(1);
if (!checkOnly) {
  writeFileSync(new URL('index.js', OUT), `// Written by node dev/packs.mjs from dev/packs/packs.json: edit that, never this file.\n// size = words in the pack; counts = words per game letter. Ids are permanent.\nexport const PACKS = ${JSON.stringify(index, null, 2)};\n`);
  console.log(`wrote ${index.length} packs`);
}
