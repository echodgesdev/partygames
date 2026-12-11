import { div, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { clamp } from '../core/math.js';
import { PACKS, packCount, packInfo, packRef } from '../data/packs.js';
import { selectPill, stepper } from '../ui/controls.js';
import { tipLabel } from '../ui/parts.js';

const STR = {
  label: 'Word Pack',
  tip: 'Built-in words that come with the app, so they take almost no room in the QR code. Every phone gets the same words. You can mix in your own too.',
  none: 'None',
  option: (pack, n) => `${pack.glyph} ${pack.name} (${n})`,
  pick: 'Word pack',
  howMany: 'How Many',
  fewer: 'Fewer pack words',
  more: 'More pack words',
  count: (n) => (n === 1 ? '1 word' : `${n} words`),
};
const NONE = '';

// The editor part for choosing a word pack (def.k = [pack id, how many, pack size]).
// type: the game type; value: the def's k; max: the most pack words the game may take now (its limit minus
// the host's own words); step: the − + jump; start: how many a newly picked pack gives; onChange(k | null).
// -> { el, setMax(n) } (call setMax when the host's own words change; it trims the count and emits if needed).
export function packPicker({ type, value, max = Infinity, step = 1, start = 10, onChange }) {
  const box = div('stack tight pack-picker');
  let ref = packRef({ k: value });
  let most = max;
  const options = [{ id: NONE, label: STR.none }];
  for (const pack of PACKS) {
    const n = packCount(pack.id, type);
    if (n > 0) options.push({ id: String(pack.id), label: STR.option(pack, n) });
  }
  const pill = selectPill(null, STR.pick, options, ref ? String(ref.id) : NONE);
  const row = div('pack-picker-row');

  const emit = () => onChange(ref ? [ref.id, ref.count, ref.size] : null);
  const top = () => (ref ? Math.max(1, Math.min(packCount(ref.id, type), most)) : 1);

  function render() {
    row.hidden = !ref;
    if (!ref) {
      row.replaceChildren();
      return;
    }
    const limit = top();
    const value = span('pack-picker-count', STR.count(ref.count));
    const steps = stepper({
      center: value,
      downTitle: STR.fewer,
      upTitle: STR.more,
      min: 1,
      max: limit,
      onStep: (d) => {
        const next = d > 0 ? Math.floor(ref.count / step) * step + step : Math.ceil(ref.count / step) * step - step;
        ref.count = clamp(next, 1, limit);
        render();
        emit();
      },
    });
    steps.set(ref.count);
    row.replaceChildren(span('section-label', STR.howMany), steps.el);
  }

  pill.select.addEventListener(evt.change, () => {
    const id = Number(pill.select.value);
    ref = id ? { id, count: 0, size: packInfo(id).size } : null;
    if (ref) ref.count = Math.min(start, top());
    render();
    emit();
  });

  box.append(tipLabel(STR.label, STR.tip), pill.pill, row);
  render();
  return {
    el: box,
    setMax(n) {
      most = n;
      if (!ref) return;
      const trimmed = clamp(ref.count, 1, top());
      const changed = trimmed !== ref.count;
      ref.count = trimmed;
      render();
      if (changed) emit();
    },
  };
}
