import { test, eq } from './harness.js';
import { DEMO_LOCK, RECIPES, SEED_CHARS, quickPlayParty, newQuickPlaySeed, recipeFor } from '../js/components/quickplay-logic.js';
import { mulberry32 } from '../js/core/math.js';
import { encodeParty } from '../js/data/codec.js';
import { PACKS, packCount, playDef, preloadPacks } from '../js/data/packs.js';
import { THEMES } from '../js/data/theme.js';
import { categoryOf, gameType } from '../js/games/index.js';

const ALLOWED = ['wordle', 'crossword', 'wordsearch', 'slider', 'trivia', 'charades', 'headbands', 'scatter', 'hunt', 'mixer', 'wyr', 'bingo', 'wheel', 'checklist'];
const WORD_GAMES = ['wordle', 'crossword', 'wordsearch', 'charades', 'headbands'];
const SEEDS_PER_RECIPE = 12;
const QR_CHARS = 4200 * 0.9;

function options(slot) {
  return slot.pick ?? [slot];
}

// Seeds (in a fixed order) that build each recipe.
function seedsByRecipe() {
  const found = new Map(RECIPES.map((r) => [r.id, []]));
  const chars = SEED_CHARS;
  for (let i = 0; i < chars.length ** 3 && [...found.values()].some((list) => list.length < SEEDS_PER_RECIPE); i++) {
    const seed = `Q${chars[Math.floor(i / chars.length ** 2) % chars.length]}${chars[Math.floor(i / chars.length) % chars.length]}${chars[i % chars.length]}`;
    const list = found.get(recipeFor(seed).id);
    if (list.length < SEEDS_PER_RECIPE) list.push(seed);
  }
  return found;
}

test('quick play: every recipe follows the format', () => {
  eq(RECIPES.length > 0, true, 'at least one recipe');
  eq(new Set(RECIPES.map((r) => r.id)).size, RECIPES.length, 'unique ids');
  for (const r of RECIPES) {
    const at = `recipe ${r.id}`;
    eq(typeof r.name === 'string' && r.name.length > 0 && r.name.length <= 30, true, `${at}: name ≤ 30`);
    eq(Array.isArray(r.captions) && r.captions.length > 0 && r.captions.every((c) => c.length > 0 && c.length <= 40), true, `${at}: captions ≤ 40`);
    if (r.themes) eq(r.themes.every((id) => THEMES.some((t) => t.id === id && id !== 'custom')), true, `${at}: theme ids`);
    if (r.months) eq(r.months.every((m) => Number.isInteger(m) && m >= 1 && m <= 12), true, `${at}: months`);
    eq(r.games.length >= 5 && r.games.length <= 8, true, `${at}: 5 to 8 games`);
    const slotCats = r.games.map((slot) => new Set(options(slot).map((g) => categoryOf(g.type)?.id)));
    for (const cat of ['pastime', 'party', 'icebreaker']) {
      eq(slotCats.some((cats) => cats.size === 1 && cats.has(cat)), true, `${at}: always has a ${cat}`);
    }
    for (const g of r.games.flatMap(options)) {
      const gat = `${at} ${g.name}`;
      eq(ALLOWED.includes(g.type), true, `${gat}: allowed type ${g.type}`);
      eq(typeof g.name === 'string' && g.name.replace('{pack}', 'Around The House').length <= 30, true, `${gat}: name ≤ 30`);
      if (g.pack) {
        eq(WORD_GAMES.includes(g.type), true, `${gat}: packs only for word games`);
        eq(g.pack === '*' || PACKS.some((p) => p.slug === g.pack), true, `${gat}: pack slug`);
        if (g.pack !== '*') eq(packCount(PACKS.find((p) => p.slug === g.pack).id, g.type) >= g.count, true, `${gat}: pack has enough words`);
      } else if (g.pool) {
        eq(Array.isArray(g.pool) && g.pool.length > 0, true, `${gat}: pool`);
        eq((g.count ?? g.pool.length) <= g.pool.length, true, `${gat}: count within the pool`);
        const keys = g.pool.map((item) => JSON.stringify(item).toLowerCase());
        eq(new Set(keys).size, keys.length, `${gat}: no repeats in the pool`);
      }
      if (g.vary) eq(Array.isArray(g.vary) && g.vary.length > 0, true, `${gat}: vary`);
    }
  }
});

test('quick play: every recipe builds valid games for many seeds', async () => {
  for (const [id, seeds] of seedsByRecipe()) {
    eq(seeds.length, SEEDS_PER_RECIPE, `${id}: seeds found`);
    for (const seed of seeds) {
      const party = quickPlayParty('2026-12-10', seed);
      const at = `${id} ${seed}`;
      eq(party.theme >= 0 && party.theme < THEMES.length - 1, true, `${at}: built-in theme`);
      eq(new Set(party.games.map((g) => g.id)).size, party.games.length, `${at}: unique game ids`);
      await preloadPacks(party.games);
      for (const game of party.games) {
        eq(/^[a-z0-9]+$/.test(game.id), true, `${at}: game id ${game.id}`);
        const module = gameType(game.type);
        eq(module.validate(playDef(game.type, game.def, game.id)), [], `${at}: ${game.name} (${game.type}) is valid`);
        eq(game.lock, module.requiresLock ? DEMO_LOCK : null, `${at}: ${game.type} lock`);
        eq(game.name.length <= 30, true, `${at}: ${game.name} name ≤ 30`);
      }
      const code = await encodeParty(party, '2468');
      eq(code.length <= QR_CHARS, true, `${at}: fits one QR (${code.length} characters)`);
    }
  }
});

test('quick play: seasonal recipes', () => {
  const seasonal = RECIPES.filter((r) => r.months);
  if (!seasonal.length) return;
  const rand = mulberry32(7);
  const pick = (max) => Math.floor(rand() * max);
  const roll = (today, count) => Array.from({ length: count }, () => recipeFor(newQuickPlaySeed(pick, today)));
  const months = (r) => r.months ?? [];
  // In a month, each seasonal recipe in season weighs SEASON_WEIGHT (4) and each everyday one 1.
  for (const month of [...new Set(seasonal.flatMap((r) => r.months))]) {
    const today = `2026-${String(month).padStart(2, '0')}-10`;
    const inMonth = seasonal.filter((r) => r.months.includes(month)).length;
    const everyday = RECIPES.filter((r) => !r.months).length;
    const expected = (inMonth * 4) / (inMonth * 4 + everyday);
    const rolled = roll(today, 400);
    const share = rolled.filter((x) => months(x).includes(month)).length / rolled.length;
    eq(share > expected * 0.75 && share < Math.min(1, expected * 1.25 + 0.02), true, `month ${month}: seasonal share ${share.toFixed(2)} near ${expected.toFixed(2)}`);
    eq(rolled.every((x) => !x.months || x.months.includes(month)), true, `month ${month}: nothing out of season`);
  }
  const offMonth = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].find((m) => !seasonal.some((r) => r.months.includes(m)));
  if (offMonth) {
    const today = `2026-${String(offMonth).padStart(2, '0')}-10`;
    eq(roll(today, 200).some((x) => x.months), false, `no seasonal recipe out of season (month ${offMonth})`);
  }
});

test('quick play: word searches respect the per-grid word cap and pool words stay apart', () => {
  const CAP = { 8: 6, 10: 8, 12: 10, 15: 12 };
  const squash = (w) => String(w).toUpperCase().replace(/\s+/g, '');
  let searches = 0;
  for (const recipe of RECIPES) {
    for (const seed of ['AAAA', 'B2C3', 'XY7Z', 'KMNP', 'QRST', 'H8J9']) {
      const party = quickPlayParty('2026-12-13', seed);
      if (party.name !== recipe.name) continue;
      party.games.filter((g) => g.type === 'wordsearch').forEach((g) => {
        searches++;
        const cap = CAP[g.def.n ?? 10];
        const own = g.def.k ? g.def.k[1] : g.def.w.length;
        eq(own <= cap, true, `${recipe.id}: ${own} words in a ${g.def.n ?? 10} grid`);
        if (!g.def.k) {
          const words = g.def.w.map(squash);
          words.forEach((a, i) => words.forEach((b, j) => {
            if (i !== j) eq(a.includes(b), false, `${recipe.id}: ${a} contains ${b}`);
          }));
        }
      });
    }
  }
  eq(searches > 0, true, 'some word searches were checked');
});
