import { readdir } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

globalThis.crypto ??= (await import('node:crypto')).webcrypto;

function memoryStorage() {
  const data = new Map();
  return {
    get length() {
      return data.size;
    },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (k) => (data.has(String(k)) ? data.get(String(k)) : null),
    setItem: (k, v) => {
      data.set(String(k), String(v));
    },
    removeItem: (k) => {
      data.delete(String(k));
    },
    clear: () => data.clear(),
  };
}

// Node 18 lacks 'deflate-raw' in CompressionStream/DecompressionStream (browsers have it): back it with zlib.
function supportsRaw(Stream) {
  try {
    new Stream('deflate-raw');
    return true;
  } catch {
    return false;
  }
}

function zlibStream(run) {
  const chunks = [];
  return new TransformStream({
    transform(chunk) {
      chunks.push(chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk));
    },
    flush(controller) {
      controller.enqueue(new Uint8Array(run(Buffer.concat(chunks))));
    },
  });
}

if (globalThis.CompressionStream && !supportsRaw(globalThis.CompressionStream)) {
  const { deflateRawSync, inflateRawSync } = await import('node:zlib');
  const wrap = (Native, run) => class extends Native {
    constructor(format) {
      if (format === 'deflate-raw') return zlibStream(run);
      super(format);
    }
  };
  globalThis.CompressionStream = wrap(globalThis.CompressionStream, deflateRawSync);
  globalThis.DecompressionStream = wrap(globalThis.DecompressionStream, inflateRawSync);
}

globalThis.localStorage ??= memoryStorage();
globalThis.sessionStorage ??= memoryStorage();

const DIR = fileURLToPath(new URL('.', import.meta.url));

async function find(dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...await find(path));
    else if (entry.name.endsWith('.test.js')) found.push(path);
  }
  return found.sort();
}

const { run, test } = await import('./harness.js');
const files = await find(DIR);

for (const file of files) {
  try {
    await import(pathToFileURL(file).href);
  } catch (err) {
    test(`load ${relative(DIR, file).split(sep).join('/')}`, () => { throw err; });
  }
}

const result = await run();
console.log(`${files.length} test files`);
console.log(result.text);
process.exitCode = result.failed ? 1 : 0;
