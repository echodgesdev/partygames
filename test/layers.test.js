import { eq, test } from './harness.js';

// Folders are layers (CLAUDE.md "Layout"): each layer lists what it may import, by path under js/.
const ALLOWED = {
  core: ['core'],
  ui: ['ui', 'data', 'core', 'vendor', 'strings.js'],
  data: ['data', 'core'],
  games: ['games', 'ui', 'data', 'core', 'strings.js', 'routes.js'],
  components: ['components', 'ui', 'games', 'data', 'core', 'vendor', 'strings.js', 'routes.js'],
  views: ['views', 'components', 'ui', 'games', 'data', 'core', 'vendor', 'strings.js', 'routes.js'],
  vendor: ['vendor'],
  'routes.js': [],
  'strings.js': [],
  'app.js': null, // the shell: may import anything
};

// Known imports that break the rule, each with its reason. Keep this list short.
const EXCEPTIONS = {
  'ui/parts.js -> routes.js': 'mountNotFound links home; routes.js is a leaf with no imports (goes with the router factory, seam #5)',
  'data/codec.js -> routes.js': 'partyUrl, inviteUrl and extractCode build and read #/p/ links, and only routes.js may build #/ strings; routes.js is a leaf with no imports',
  'games/photobooth.js -> components/party-logo.js': 'the booth shows the party logo on its page; party-logo.js imports no games, so no cycle (moves to ui/ when its renderer is split from LOGOS, seam #3)',
  'games/photobooth-share.js -> components/party-logo.js': 'the keepsake strip draws the party logo; same reason as photobooth.js',
};

const IMPORT = /(?:\bfrom\s*|\bimport\s*\(\s*|^\s*import\s+)['"](\.{1,2}\/[^'"]+)['"]/gm;

// 'js/ui/parts.js' -> 'ui'; 'js/routes.js' -> 'routes.js'
function layerOf(path) {
  return path.split('/')[1];
}

function resolve(from, spec) {
  const parts = from.split('/').slice(0, -1);
  for (const piece of spec.split('/')) {
    if (piece === '..') parts.pop();
    else if (piece !== '.') parts.push(piece);
  }
  return parts.join('/');
}

async function jsFiles() {
  const { readdir, readFile } = await import('node:fs/promises');
  const root = new URL('../', import.meta.url);
  const found = [];
  async function walk(dir) {
    for (const entry of await readdir(new URL(`${dir}/`, root), { withFileTypes: true })) {
      const path = `${dir}/${entry.name}`;
      if (entry.isDirectory()) await walk(path);
      else if (entry.name.endsWith('.js')) found.push({ path, source: await readFile(new URL(path, root), 'utf8') });
    }
  }
  await walk('js');
  return found;
}

function importsOf({ path, source }) {
  return [...source.matchAll(IMPORT)].map((m) => resolve(path, m[1]));
}

test('layers: every js/ import follows the layer rule', async () => {
  if (globalThis.document) return;
  const files = await jsFiles();
  const broken = [];
  const used = new Set();
  for (const file of files) {
    const allowed = ALLOWED[layerOf(file.path)];
    if (allowed === undefined) {
      broken.push(`${file.path}: not in a known layer`);
      continue;
    }
    if (allowed === null) continue;
    for (const target of importsOf(file)) {
      if (allowed.includes(layerOf(target))) continue;
      const key = `${file.path.slice(3)} -> ${target.slice(3)}`;
      if (EXCEPTIONS[key]) used.add(key);
      else broken.push(key);
    }
  }
  eq(broken, [], 'imports that break the layer rule');
  eq(Object.keys(EXCEPTIONS).filter((key) => !used.has(key)), [], 'exceptions no longer needed');
});

test('layers: nothing outside views/ imports a view except app.js', async () => {
  if (globalThis.document) return;
  const files = await jsFiles();
  const broken = [];
  for (const file of files) {
    const from = layerOf(file.path);
    if (from === 'app.js' || from === 'views') continue;
    for (const target of importsOf(file)) if (layerOf(target) === 'views') broken.push(`${file.path} -> ${target}`);
  }
  eq(broken, []);
});
