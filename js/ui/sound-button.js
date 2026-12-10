// The speaker toggle for feel() sounds (pref `sound`, default off): game screens and the party lobby.
import { button, setPressed, setTitle } from '../core/dom.js';
import { evt } from '../core/events.js';
import { svg } from '../core/svg.js';
import { feel, setSoundOn, soundOn } from '../data/juice.js';

const STR = {
  soundOn: 'Sound on',
  soundOff: 'Sound off',
};

// Hand-drawn 24×24 speaker: a filled body plus stroked sound waves (on) or a cross (off).
const SPEAKER = 'M3 9h4l5-4v14l-5-4H3z';
const WAVES = ['M15.5 9a4 4 0 0 1 0 6', 'M18.5 6a8.5 8.5 0 0 1 0 12'];
const CROSS = ['M16 9.5l5 5', 'M21 9.5l-5 5'];

function soundIcon(on) {
  const node = svg('svg', { class: 'fa', viewBox: '0 0 24 24', 'aria-hidden': 'true' });
  node.append(svg('path', { d: SPEAKER }));
  for (const d of on ? WAVES : CROSS) {
    node.append(svg('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round' }));
  }
  return node;
}

export function soundButton() {
  const btn = button('', '', 'icon');
  const show = () => {
    const on = soundOn();
    btn.replaceChildren(soundIcon(on));
    setPressed(btn, on);
    setTitle(btn, on ? STR.soundOn : STR.soundOff);
  };
  btn.addEventListener(evt.click, () => {
    const on = !soundOn();
    setSoundOn(on);
    show();
    if (on) feel('tap');
  });
  show();
  return btn;
}
