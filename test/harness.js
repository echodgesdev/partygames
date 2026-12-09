const tests = [];
const skips = [];

export function test(name, fn) {
  tests.push({ name, fn });
}

export function eq(actual, expected, msg = '') {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${msg ? msg + ': ' : ''}expected ${b} but got ${a}`);
}

export async function fixture(name) {
  if (!globalThis.document) {
    const { readFile } = await import('node:fs/promises');
    return readFile(new URL(`./fixtures/${name}.txt`, import.meta.url), 'utf8');
  }
  const res = await fetch(`./fixtures/${name}.txt`);
  if (!res.ok) throw new Error(`fixture ${name} not found (serve the folder over http)`);
  return res.text();
}

export function skipped(name, err) {
  skips.push(`${name}: ${err && err.message ? err.message : err}`);
}

export async function run() {
  let pass = 0;
  const failures = [];
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
    } catch (err) {
      failures.push(`FAIL ${t.name}\n  ${err && err.message ? err.message : err}`);
    }
  }
  const lines = [`${pass} passed, ${failures.length} failed`, ...failures];
  skips.forEach((s) => lines.push(`SKIPPED ${s}`));
  return { pass, failed: failures.length, text: lines.join('\n') };
}

export async function report(el) {
  const result = await run();
  el.textContent = result.text;
  el.dataset.failed = String(result.failed);
  document.title = `${result.failed ? 'FAIL' : 'PASS'} ${result.pass}/${result.pass + result.failed}`;
  return result;
}
