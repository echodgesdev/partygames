import { test, eq } from './harness.js';

async function listTests(dir, prefix) {
  const { readdir } = await import('node:fs/promises');
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) found.push(...await listTests(new URL(`${entry.name}/`, dir), `${prefix}${entry.name}/`));
    else if (entry.name.endsWith('.test.js')) found.push(`${prefix}${entry.name}`);
  }
  return found;
}

test('runner: test/run.js lists every test file', async () => {
  if (globalThis.document) return;
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('./run.js', import.meta.url), 'utf8');
  const listed = [...source.matchAll(/'(\.\/[^']+\.test\.js)'/g)].map((m) => m[1]);
  const files = await listTests(new URL('./', import.meta.url), './');
  eq(files.filter((file) => !listed.includes(file)).sort(), [], 'missing from test/run.js');
  eq(listed.filter((file) => !files.includes(file)).sort(), [], 'listed but missing');
});
