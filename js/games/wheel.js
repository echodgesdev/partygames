import { cls, div, labeledButton, li, ol, p, setPressed, span } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { TIMING, reducedMotion, wait } from '../core/feel.js';
import { iconId } from '../core/icons.js';
import { randomInt } from '../core/math.js';
import { annularSector, polar, svg } from '../core/svg.js';
import { feel } from '../data/juice.js';
import { liveRegion } from '../ui/game-kit.js';
import { listEditor } from '../ui/list-editor.js';
import { confirmDialog } from '../ui/modal.js';
import {
  MAX_OPTIONS,
  MAX_TEXT,
  cleanOptions,
  finalRotation,
  pickResult,
  problems,
  pushHistory,
  remaining,
  segmentAngle,
  segmentAt,
  segmentCenter,
  stateFrom,
  summaryText,
} from './wheel-logic.js';

const SPIN_MS = 3500;
const SPIN_MS_REDUCED = 900;
const TICK_GAP_MS = 70;
const RADIUS = 100;
const HUB = 14;
const LABEL_R = 66;
const COLOURS = 5;
const FLICK = [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-18deg)', offset: 0.3 }, { transform: 'rotate(0deg)' }];

const STR = {
  hint: 'Add 2 to 24 short options: names, dares or prizes. Everyone spins the same wheel on their own phone. Turn on removal to take each result off the wheel until it is reset.',
  title: 'Options',
  placeholder: 'Option',
  add: 'Add Option',
  guests: 'Use Guest Names',
  replaceTitle: 'Replace The Options?',
  replaceMessage: 'This replaces the options you have typed with the guest names.',
  replace: 'Replace',
  remove: 'Remove Each Result After It Is Picked',
  few: 'Add at least 2 options',
  spin: 'Spin!',
  spinning: 'Spinning...',
  wheelLabel: 'Spin the wheel',
  ready: 'Tap the wheel or press Spin',
  result: 'Result',
  recent: 'Recent results',
  legend: 'On The Wheel',
  reset: 'Reset Wheel',
  allPicked: 'Every option has been picked. Reset the wheel to go again.',
  empty: 'No options yet.',
  chip: (n, text) => `${n}. ${text}`,
  landed: (n, text) => `${n}. ${text}.`,
};

function blank() {
  return { o: [] };
}

function validate(def) {
  return problems(def).map(() => STR.few);
}

function editor(def, onChange, ctx) {
  const box = div('stack');
  let options = def?.o ?? [];
  let removeOn = Boolean(def?.r);
  const holder = div();
  const fill = labeledButton(iconId.users, STR.guests);

  function emit() {
    onChange(removeOn ? { o: options, r: 1 } : { o: options });
  }
  function mountList() {
    holder.replaceChildren(listEditor({
      items: options,
      placeholder: STR.placeholder,
      addLabel: STR.add,
      maxLength: MAX_TEXT,
      maxItems: MAX_OPTIONS,
      onChange: (next) => {
        options = next;
        emit();
      },
    }));
  }
  fill.addEventListener(evt.click, async () => {
    const names = (ctx?.guests ?? []).map((g) => g.name.trim()).filter(Boolean);
    if (!names.length) return;
    if (options.some((t) => t.trim()) && !(await confirmDialog({
      title: STR.replaceTitle,
      message: STR.replaceMessage,
      confirmLabel: STR.replace,
    }))) return;
    options = names.slice(0, MAX_OPTIONS).map((n) => n.slice(0, MAX_TEXT));
    mountList();
    emit();
  });

  const toggle = labeledButton(iconId.check, STR.remove, 'wheel-toggle');
  setPressed(toggle, removeOn);
  toggle.addEventListener(evt.click, () => {
    removeOn = !removeOn;
    setPressed(toggle, removeOn);
    emit();
  });
  mountList();
  box.append(div('section-label', STR.title), fill, holder, toggle);
  return box;
}

function segmentClass(index, count) {
  const wrap = count > 1 && index === count - 1 && index % COLOURS === 0;
  return `wheel-seg wheel-c${wrap ? COLOURS - 1 : index % COLOURS}`;
}

function buildWheel(count) {
  const root = svg('svg', { viewBox: `${-RADIUS - 4} ${-RADIUS - 4} ${RADIUS * 2 + 8} ${RADIUS * 2 + 8}`, class: 'wheel-svg', 'aria-hidden': 'true' });
  const labels = [];
  const segs = [];
  root.append(svg('circle', { r: RADIUS + 3, class: 'wheel-rim' }));
  const span0 = segmentAngle(count);
  for (let i = 0; i < count; i += 1) {
    const center = segmentCenter(count, i) - 90;
    const seg = svg('path', { d: annularSector([0, RADIUS], center, span0), class: segmentClass(i, count) });
    root.append(seg);
    segs.push(seg);
  }
  for (let i = 0; i < count; i += 1) {
    const [x, y] = polar(LABEL_R, segmentCenter(count, i) - 90);
    const text = svg('text', { x, y, class: 'wheel-num' }, String(i + 1));
    root.append(text);
    labels.push(text);
  }
  root.append(svg('circle', { r: HUB, class: 'wheel-hub' }));
  return { root, labels, segs };
}

function play(root, ctx) {
  const options = cleanOptions(ctx.def?.o);
  const count = options.length;
  if (count < 2) {
    root.replaceChildren(div('wheel-box', p('muted', STR.empty)));
    return () => {};
  }
  const removable = Boolean(ctx.def?.r);
  const saved = stateFrom(ctx.state, count, removable);
  let history = saved.history;
  let gone = saved.gone;
  let rotation = 0;
  let spinning = false;
  let frameId = 0;
  let disposed = false;
  const abort = new AbortController();
  let current = history[history.length - 1] ?? -1;

  const wheel = buildWheel(count);

  const disc = div({ class: 'wheel-disc', role: 'button', tabindex: '0', 'aria-label': STR.wheelLabel });
  disc.append(wheel.root);
  const stage = div('wheel-stage');
  const pointer = div({ class: 'wheel-pointer', 'aria-hidden': 'true' });
  stage.append(disc, pointer);

  const live = liveRegion();
  const resultBox = div('wheel-result');
  const resultNum = span('wheel-result-num');
  const resultText = div('wheel-result-text');
  resultBox.append(resultNum, resultText);
  const spinLabel = span();
  const spinBtn = labeledButton(iconId.play, spinLabel, 'primary wheel-go');
  const done = p('wheel-done', STR.allPicked);
  const resetBtn = labeledButton(iconId.rotateLeft, STR.reset);
  const chips = div({ class: 'wheel-chips', role: 'list', 'aria-label': STR.recent });
  const legend = ol('wheel-legend');
  const rows = options.map((text, i) => {
    const row = li('wheel-row');
    row.append(
      span({ class: `wheel-swatch ${segmentClass(i, count).split(' ')[1]}`, 'aria-hidden': 'true' }),
      span('wheel-row-num', String(i + 1)),
      span('wheel-row-text', text),
    );
    legend.append(row);
    return row;
  });

  function setRotation(deg) {
    wheel.root.style.transform = `rotate(${deg}deg)`;
    wheel.labels.forEach((label) => {
      label.style.transform = `rotate(${-deg}deg)`;
    });
  }

  function render() {
    const left = remaining(count, gone).length;
    const finished = left === 0;
    spinLabel.textContent = spinning ? STR.spinning : STR.spin;
    spinBtn.disabled = spinning;
    spinBtn.hidden = finished;
    done.hidden = !finished;
    resetBtn.hidden = !removable || !gone.length;
    resetBtn.disabled = spinning;
    disc.setAttribute('aria-disabled', String(spinning || finished));
    rows.forEach((row, i) => row.classList.toggle(cls.done, gone.includes(i)));
    wheel.segs.forEach((seg, i) => seg.classList.toggle('wheel-gone', gone.includes(i)));
    resultBox.classList.toggle('wheel-empty', current < 0);
    resultNum.textContent = current < 0 ? '' : String(current + 1);
    resultText.textContent = current < 0 ? STR.ready : options[current];
    chips.replaceChildren(...history.map((n) => {
      const chip = span('wheel-chip', STR.chip(n + 1, options[n]));
      chip.setAttribute('role', 'listitem');
      return chip;
    }));
    chips.hidden = !history.length;
  }

  function flick() {
    try {
      pointer.animate(FLICK, { duration: 110, easing: 'ease-out' });
    } catch {
      // Web Animations are best effort.
    }
  }

  function land(index) {
    spinning = false;
    current = index;
    history = pushHistory(history, index);
    if (removable) gone = [...gone, index];
    ctx.save(removable ? { h: history, g: gone } : { h: history });
    render();
    resultBox.classList.remove('wheel-pop');
    void resultBox.offsetWidth;
    resultBox.classList.add('wheel-pop');
    feel('reveal');
    const landed = STR.landed(index + 1, options[index]);
    live.say(remaining(count, gone).length ? landed : `${landed} ${STR.allPicked}`);
  }

  function animate(from, to, ms, quiet) {
    return new Promise((resolve) => {
      const start = performance.now();
      let lastSeg = segmentAt(from, count);
      let lastTick = 0;
      const frame = (now) => {
        if (disposed) return resolve();
        const t = Math.min(1, (now - start) / ms);
        const angle = from + (to - from) * (1 - (1 - t) ** 3);
        setRotation(angle);
        const seg = segmentAt(angle, count);
        if (seg !== lastSeg) {
          lastSeg = seg;
          if (!quiet && now - lastTick >= TICK_GAP_MS) {
            lastTick = now;
            feel('tick');
            flick();
          }
        }
        if (t < 1) frameId = requestAnimationFrame(frame);
        else resolve();
      };
      frameId = requestAnimationFrame(frame);
    });
  }

  async function spin() {
    if (spinning) return;
    const pick = pickResult(count, gone, randomInt);
    if (pick < 0) return;
    spinning = true;
    feel('tap');
    render();
    const turns = 4 + randomInt(3);
    const from = rotation;
    rotation = finalRotation(rotation, count, pick, turns, randomInt(1000) / 1000);
    const quiet = reducedMotion();
    await animate(from, rotation, quiet ? SPIN_MS_REDUCED : SPIN_MS, quiet);
    await wait(TIMING.beat, abort.signal);
    if (!disposed) land(pick);
  }

  spinBtn.addEventListener(evt.click, spin);
  disc.addEventListener(evt.click, spin);
  disc.addEventListener(evt.keydown, (e) => {
    if (e.key === keys.enter || e.key === keys.space) {
      e.preventDefault();
      spin();
    }
  });
  resetBtn.addEventListener(evt.click, () => {
    if (spinning) return;
    gone = [];
    ctx.save({ h: history });
    render();
  });

  const box = div('wheel-box');
  box.append(stage, resultBox, spinBtn, done, resetBtn, chips, div('section-label', STR.legend), legend, live.el);
  root.replaceChildren(box);
  setRotation(0);
  render();
  return () => {
    disposed = true;
    abort.abort();
    cancelAnimationFrame(frameId);
  };
}

function answerKey() {
  return null;
}

function summary(def, state) {
  return summaryText(def, state);
}

export default {
  type: 'wheel',
  label: 'Spin The Wheel',
  help: STR.hint,
  icon: '🎡',
  blank,
  validate,
  editor,
  play,
  answerKey,
  summary,
};
