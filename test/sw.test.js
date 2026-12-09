import { test, eq } from './harness.js';

const ROOT = new URL('../', import.meta.url);
const CACHED_DIRS = ['js', 'css', 'icons', 'img'];
const PAGES = ['./', './index.html', './manifest.webmanifest'];

async function readText(path) {
  if (!globalThis.document) {
    const { readFile } = await import('node:fs/promises');
    return readFile(new URL(path, ROOT), 'utf8');
  }
  const res = await fetch(new URL(path, ROOT));
  if (!res.ok) throw new Error(`${path} not found`);
  return res.text();
}

function assetList(source) {
  const block = source.match(/const ASSETS = \[([\s\S]*?)\];/);
  if (!block) throw new Error('ASSETS list not found in sw.js');
  return [...block[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

async function listFiles(dir) {
  const { readdir } = await import('node:fs/promises');
  const found = [];
  for (const entry of await readdir(new URL(`${dir}/`, ROOT), { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) found.push(...await listFiles(path));
    else found.push(`./${path}`);
  }
  return found;
}

test('sw: ASSETS has no duplicates and starts with the page files', async () => {
  const assets = assetList(await readText('sw.js'));
  eq(assets.length, new Set(assets).size, 'duplicates');
  eq(assets.slice(0, PAGES.length), PAGES);
});

test('sw: ASSETS lists exactly the files under js/, css/, icons/ and img/', async () => {
  const assets = assetList(await readText('sw.js'));
  if (globalThis.document) {
    for (const path of assets.slice(1)) {
      const res = await fetch(new URL(path, ROOT), { method: 'HEAD' });
      if (!res.ok) throw new Error(`ASSETS names a missing file: ${path}`);
    }
    return;
  }
  const files = (await Promise.all(CACHED_DIRS.map(listFiles))).flat().sort();
  const listed = assets.filter((path) => !PAGES.includes(path)).sort();
  eq(files.filter((path) => !listed.includes(path)), [], 'missing from ASSETS');
  eq(listed.filter((path) => !files.includes(path)), [], 'ASSETS names files that do not exist');
});

test('sw: every stylesheet and script index.html loads is cached', async () => {
  const assets = assetList(await readText('sw.js'));
  const html = await readText('index.html');
  const refs = [...html.matchAll(/(?:href|src)="(\.\/[^"]+)"/g)].map((m) => m[1]);
  eq(refs.filter((path) => !assets.includes(path)), [], 'not in ASSETS');
});
