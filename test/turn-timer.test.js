import { test, eq } from './harness.js';
import { DANGER_SECONDS, WARN_SECONDS, secondsLeft, stopwatch, tensionOf, tensionTick, turnTimer } from '../js/core/turn-timer.js';

const HOUR_MS = 3600000;

function fakeClock() {
  let t = 1000;
  return { now: () => t, add: (ms) => { t += ms; } };
}

function recorder(seconds, extra = {}) {
  const clock = fakeClock();
  const log = [];
  const timer = turnTimer({
    seconds,
    now: clock.now,
    tickMs: HOUR_MS,
    onTick: (secs) => log.push(['tick', secs]),
    onWarn: (secs) => log.push(['warn', secs]),
    onEnd: () => log.push(['end']),
    ...extra,
  });
  return { clock, log, timer };
}

test('turn-timer: tension levels and feel kinds', () => {
  eq([WARN_SECONDS, DANGER_SECONDS], [10, 3]);
  eq([11, 10, 4, 3, 1, 0, -1].map(tensionOf), ['', 'warn', 'warn', 'danger', 'danger', 'danger', '']);
  eq([11, 10, 9, 4, 3, 2, 1, 0].map(tensionTick), [null, 'warn', 'tick', 'tick', 'warn', 'tick', 'tick', null]);
  eq([0, 1, 999, 1000, 1001, -50].map(secondsLeft), [0, 1, 1, 1, 2, 0]);
});

test('turn-timer: ticks once per whole second, warns once, ends once', () => {
  const { clock, log, timer } = recorder(12);
  eq(timer.state(), 'idle');
  timer.start();
  eq(timer.state(), 'running');
  eq(log, [['tick', 12]]);
  clock.add(250);
  timer.tick();
  eq(log.length, 1, 'no repeat within a second');
  clock.add(750);
  timer.tick();
  clock.add(1000);
  timer.tick();
  eq(log.slice(1), [['tick', 11], ['tick', 10], ['warn', 10]]);
  clock.add(3500);
  timer.tick();
  eq(log.at(-1), ['tick', 7], 'skipped seconds jump straight to the current one');
  clock.add(10000);
  timer.tick();
  eq(log.slice(-2), [['tick', 0], ['end']]);
  eq(timer.state(), 'done');
  eq(timer.msLeft(), 0);
  timer.tick();
  eq(log.filter(([k]) => k === 'end').length, 1);
  eq(log.filter(([k]) => k === 'warn').length, 1);
});

test('turn-timer: a turn no longer than the warning never warns', () => {
  const { clock, log, timer } = recorder(10);
  timer.start();
  clock.add(10000);
  timer.tick();
  eq(log.some(([k]) => k === 'warn'), false);
  eq(log.at(-1), ['end']);
});

test('turn-timer: pause freezes the clock and resume carries on', () => {
  const { clock, log, timer } = recorder(30);
  timer.start();
  clock.add(4200);
  timer.pause();
  eq(timer.state(), 'paused');
  eq(timer.msLeft(), 25800);
  clock.add(60000);
  timer.tick();
  eq(timer.msLeft(), 25800);
  eq(log.at(-1), ['tick', 30], 'no ticks while paused');
  timer.resume();
  eq(log.at(-1), ['tick', 26]);
  clock.add(800);
  timer.tick();
  eq(log.at(-1), ['tick', 25]);
  eq(timer.msLeft(), 25000);
  timer.stop();
});

test('turn-timer: stop and abort end quietly; start begins a full turn again', () => {
  const { clock, log, timer } = recorder(20);
  timer.start();
  clock.add(5000);
  timer.tick();
  timer.stop();
  eq(timer.state(), 'idle');
  eq(timer.msLeft(), 20000);
  clock.add(60000);
  timer.tick();
  eq(log.some(([k]) => k === 'end'), false);
  timer.start();
  eq(log.at(-1), ['tick', 20]);
  timer.stop();

  const life = new AbortController();
  const run = recorder(20, { signal: life.signal });
  run.timer.start();
  life.abort();
  eq(run.timer.state(), 'idle');
  run.clock.add(60000);
  run.timer.tick();
  run.timer.start();
  eq(run.timer.state(), 'idle', 'an aborted timer does not start');
  eq(run.log, [['tick', 20]]);
});

test('turn-timer: pauseWhenHidden pauses while hidden and resumes when shown', () => {
  if (globalThis.document) return; // needs a fake document; covered under Node
  const doc = new EventTarget();
  doc.hidden = false;
  globalThis.document = doc;
  try {
    const { clock, log, timer } = recorder(30, { pauseWhenHidden: true });
    timer.start();
    clock.add(2000);
    doc.hidden = true;
    doc.dispatchEvent(new Event('visibilitychange'));
    eq(timer.state(), 'paused');
    clock.add(60000);
    doc.hidden = false;
    doc.dispatchEvent(new Event('visibilitychange'));
    eq(timer.state(), 'running');
    eq(timer.msLeft(), 28000);
    timer.pause();
    doc.hidden = true;
    doc.dispatchEvent(new Event('visibilitychange'));
    doc.hidden = false;
    doc.dispatchEvent(new Event('visibilitychange'));
    eq(timer.state(), 'paused', 'a pause by the player is not undone by showing the page');
    timer.stop();
    doc.hidden = true;
    doc.dispatchEvent(new Event('visibilitychange'));
    eq(timer.state(), 'idle');
    eq(log[0], ['tick', 30]);
  } finally {
    delete globalThis.document;
  }
});

test('stopwatch: counts ms played from a start, pauses, resumes, resets', () => {
  const clock = fakeClock();
  const sw = stopwatch({ ms: 500, pauseWhenHidden: false, now: clock.now });
  eq(sw.elapsed(), 500);
  eq(sw.running, false);
  sw.start();
  sw.start();
  clock.add(1200);
  eq([sw.running, sw.elapsed()], [true, 1700]);
  sw.pause();
  clock.add(5000);
  eq([sw.running, sw.elapsed()], [false, 1700]);
  sw.start();
  clock.add(300);
  eq(sw.elapsed(), 2000);
  sw.reset(0);
  clock.add(100);
  eq(sw.elapsed(), 100);
});

test('stopwatch: pauses while the page is hidden and resumes only if it was running', () => {
  if (globalThis.window) return; // swaps in a fake document: Node only
  const clock = fakeClock();
  const doc = new EventTarget();
  doc.hidden = false;
  const saved = globalThis.document;
  globalThis.document = doc;
  const show = (hidden) => {
    doc.hidden = hidden;
    doc.dispatchEvent(new Event('visibilitychange'));
  };
  try {
    const sw = stopwatch({ now: clock.now });
    sw.start();
    clock.add(1000);
    show(true);
    clock.add(60000);
    eq([sw.running, sw.elapsed()], [false, 1000]);
    show(false);
    clock.add(500);
    eq([sw.running, sw.elapsed()], [true, 1500]);
    sw.pause();
    show(true);
    show(false);
    clock.add(900);
    eq([sw.running, sw.elapsed()], [false, 1500]);
    show(true);
    sw.start();
    clock.add(700);
    eq(sw.elapsed(), 1500);
    show(false);
    clock.add(200);
    eq(sw.elapsed(), 1700);
    const stopper = new AbortController();
    const sw2 = stopwatch({ signal: stopper.signal, now: clock.now });
    sw2.start();
    clock.add(100);
    stopper.abort();
    clock.add(100);
    eq(sw2.elapsed(), 100);
  } finally {
    globalThis.document = saved;
  }
});
