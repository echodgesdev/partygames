// A countdown for timed turns: whole-second ticks, a warning as the end nears, pause/resume, optional pause while the page is hidden.
import { evt } from './events.js';

export const WARN_SECONDS = 10;
export const DANGER_SECONDS = 3;

const SECOND_MS = 1000;
const TICK_MS = 250;
const STATE = Object.freeze({ idle: 'idle', running: 'running', paused: 'paused', done: 'done' });

// '' (calm), 'warn' (last 10 s) or 'danger' (last 3 s) for the seconds left on a turn clock.
export function tensionOf(secs) {
  if (secs > WARN_SECONDS || secs < 0) return '';
  return secs <= DANGER_SECONDS ? 'danger' : 'warn';
}

// The feel kind for reaching `secs` left: 'warn' at 10 and 3, a soft 'tick' in between, null otherwise.
export function tensionTick(secs) {
  if (secs <= 0 || secs > WARN_SECONDS) return null;
  return secs === WARN_SECONDS || secs === DANGER_SECONDS ? 'warn' : 'tick';
}

// Whole seconds still to go for `ms` left (rounded up, never below 0).
export function secondsLeft(ms) {
  return Math.max(0, Math.ceil(ms / SECOND_MS));
}

export function turnTimer({
  seconds,
  onTick = () => {},
  onWarn = () => {},
  onEnd = () => {},
  signal = null,
  pauseWhenHidden = false,
  warnAt = WARN_SECONDS,
  tickMs = TICK_MS,
  now = () => Date.now(),
}) {
  const total = seconds * SECOND_MS;
  let state = STATE.idle;
  let endAt = 0;
  let left = total;
  let interval = 0;
  let lastSecs = -1;
  let warned = false;
  let hiddenPause = false;
  let watch = null;

  function clear() {
    clearInterval(interval);
    interval = 0;
  }

  function unwatch() {
    watch?.abort();
    watch = null;
    hiddenPause = false;
  }

  function onVisibility() {
    if (globalThis.document?.hidden) {
      if (state !== STATE.running) return;
      pause();
      hiddenPause = true;
    } else if (hiddenPause) {
      hiddenPause = false;
      resume();
    }
  }

  function tick() {
    if (state !== STATE.running) return;
    const ms = Math.max(0, endAt - now());
    const secs = secondsLeft(ms);
    if (secs !== lastSecs) {
      lastSecs = secs;
      onTick(secs, ms);
    }
    if (state !== STATE.running) return;
    if (!warned && secs > 0 && secs <= warnAt && seconds > warnAt) {
      warned = true;
      onWarn(secs);
    }
    if (ms <= 0 && state === STATE.running) {
      state = STATE.done;
      left = 0;
      clear();
      unwatch();
      onEnd();
    }
  }

  function run() {
    state = STATE.running;
    endAt = now() + left;
    clear();
    interval = setInterval(tick, tickMs);
    tick();
  }

  function start() {
    if (signal?.aborted) return;
    unwatch();
    left = total;
    lastSecs = -1;
    warned = false;
    if (pauseWhenHidden && globalThis.document) {
      watch = new AbortController();
      globalThis.document.addEventListener(evt.visibilitychange, onVisibility, { signal: watch.signal });
    }
    run();
  }

  function pause() {
    if (state !== STATE.running) return;
    left = Math.max(0, endAt - now());
    state = STATE.paused;
    hiddenPause = false;
    clear();
  }

  function resume() {
    if (state !== STATE.paused || signal?.aborted) return;
    run();
  }

  function stop() {
    clear();
    unwatch();
    state = STATE.idle;
    left = total;
  }

  function msLeft() {
    return state === STATE.running ? Math.max(0, endAt - now()) : left;
  }

  signal?.addEventListener(evt.abort, stop, { once: true });

  return { start, pause, resume, stop, tick, msLeft, state: () => state };
}

// A count-up clock for untimed games ("ms played"). start() runs it (no-op if running), pause() stops it, elapsed() is the ms so far,
// reset(ms = 0) sets the time again.
// With pauseWhenHidden it stops while the page is hidden (a locked phone) and carries on when shown, if it was running.
// `signal` ends it (paused for good). onTick(ms) runs every tickMs while running, for a live display.
export function stopwatch({ ms = 0, signal = null, pauseWhenHidden = true, onTick = null, tickMs = 500, now = () => Date.now() } = {}) {
  let base = ms;
  let startedAt = 0;
  let on = false; // running, or wanting to run once the page is shown again
  let hiddenPause = false;
  let interval = 0;
  const hidden = () => Boolean(pauseWhenHidden && globalThis.document?.hidden);

  function halt() {
    if (startedAt) base += now() - startedAt;
    startedAt = 0;
    clearInterval(interval);
    interval = 0;
  }

  function begin() {
    startedAt = now();
    if (onTick) interval = setInterval(() => onTick(elapsed()), tickMs);
  }

  function elapsed() {
    return base + (startedAt ? now() - startedAt : 0);
  }

  function start() {
    if (on || signal?.aborted) return;
    on = true;
    if (hidden()) hiddenPause = true;
    else begin();
  }

  function pause() {
    on = false;
    hiddenPause = false;
    halt();
  }

  function onVisibility() {
    if (hidden()) {
      if (!on || hiddenPause) return;
      hiddenPause = true;
      halt();
    } else if (hiddenPause) {
      hiddenPause = false;
      begin();
    }
  }

  if (pauseWhenHidden) globalThis.document?.addEventListener(evt.visibilitychange, onVisibility, { signal });
  signal?.addEventListener(evt.abort, pause, { once: true });

  // Sets the elapsed time (for a restart); keeps running if it was.
  function reset(to = 0) {
    base = to;
    if (startedAt) startedAt = now();
  }

  return { start, pause, elapsed, reset, get running() { return startedAt > 0; } };
}
