import qrcode from '../vendor/qrcode.js';
import { svg } from '../core/svg.js';
import { div, h2, labeledButton, p } from '../core/dom.js';
import { evt } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { copyText, shareText } from './share.js';

const STR = {
  label: 'QR code',
  tooBig: 'This party is too big for one QR code.',
};

const ROUTE_MARK = '#/p/';
const ALPHANUMERIC = /^[0-9A-Z $%*+\-./:]+$/;
const LEVEL = 'L';
const MAX_VERSION = 40;
const QUIET_ZONE = 4;
const DATA_BITS = 2956 * 8;
const BYTE_OVERHEAD = 4 + 16;
const ALPHA_OVERHEAD = 4 + 13;
const BLACK = '#000';
const WHITE = '#fff';

qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];

let lastUrl = null;
let lastQr = null;

function segments(url) {
  const at = url.indexOf(ROUTE_MARK);
  if (at >= 0) {
    const split = at + ROUTE_MARK.length;
    const tail = url.slice(split);
    if (tail && ALPHANUMERIC.test(tail)) {
      return [
        { mode: 'Byte', data: url.slice(0, split) },
        { mode: 'Alphanumeric', data: tail },
      ];
    }
  }
  return [{ mode: 'Byte', data: url }];
}

function utf8Length(text) {
  return qrcode.stringToBytes(text).length;
}

function segmentBits({ mode, data }) {
  if (mode === 'Alphanumeric') {
    return ALPHA_OVERHEAD + 11 * Math.floor(data.length / 2) + 6 * (data.length % 2);
  }
  return BYTE_OVERHEAD + 8 * utf8Length(data);
}

export function usage(url) {
  return segments(url).reduce((sum, segment) => sum + segmentBits(segment), 0) / DATA_BITS;
}

function build(url) {
  if (url === lastUrl) return lastQr;
  let made = null;
  if (usage(url) <= 1) {
    try {
      const qr = qrcode(0, LEVEL);
      for (const { data, mode } of segments(url)) qr.addData(data, mode);
      qr.make();
      if (qr.getModuleCount() <= 17 + 4 * MAX_VERSION) made = qr;
    } catch {
      made = null;
    }
  }
  lastUrl = url;
  lastQr = made;
  return made;
}

export function qrVersion(url) {
  const qr = build(url);
  return qr ? (qr.getModuleCount() - 17) / 4 : null;
}

function darkPath(qr) {
  const count = qr.getModuleCount();
  let d = '';
  for (let row = 0; row < count; row++) {
    let col = 0;
    while (col < count) {
      if (!qr.isDark(row, col)) {
        col++;
        continue;
      }
      const start = col;
      while (col < count && qr.isDark(row, col)) col++;
      d += `M${start + QUIET_ZONE} ${row + QUIET_ZONE}h${col - start}v1h-${col - start}z`;
    }
  }
  return d;
}

export function renderQr(url) {
  const qr = build(url);
  if (!qr) return null;
  const size = qr.getModuleCount() + 2 * QUIET_ZONE;
  const node = svg('svg', {
    class: 'qr',
    viewBox: `0 0 ${size} ${size}`,
    role: 'img',
    'aria-label': STR.label,
    'shape-rendering': 'crispEdges',
    style: 'display:block;width:100%;height:auto',
  });
  node.append(
    svg('rect', { width: size, height: size, fill: WHITE }),
    svg('path', { d: darkPath(qr), fill: BLACK }),
  );
  return node;
}

// The white QR box (.qr-box plus `className`) around a code; null when the link is too big for one.
export function qrBox(url, className = '') {
  const code = renderQr(url);
  if (!code) return null;
  const box = div(`qr-box ${className}`.trim());
  box.append(code);
  return box;
}

// The QR box and a Share / Copy row (.guest-share-actions): { box, actions }. Share is the primary button.
export function qrShare({ url, message, title, boxClass, shareLabel, copyLabel, copied }) {
  const box = qrBox(url, boxClass) ?? div(`qr-box ${boxClass}`);
  const shareBtn = labeledButton(iconId.arrowUpFromBracket, shareLabel, 'primary');
  const copyBtn = labeledButton(iconId.copy, copyLabel);
  shareBtn.addEventListener(evt.click, () => shareText(title, message, copied));
  copyBtn.addEventListener(evt.click, () => copyText(message, copied));
  const actions = div('guest-share-actions');
  actions.append(shareBtn, copyBtn);
  return { box, actions };
}

export function qrSheet({ title, url, note }) {
  const code = renderQr(url);
  const sheet = div('qr-sheet stack center');
  if (title) sheet.append(h2('qr-sheet-title', title));
  if (code) {
    const box = div('qr-box qr-sheet-code');
    box.append(code);
    sheet.append(box);
  } else {
    sheet.append(p('qr-sheet-note text-danger', STR.tooBig));
  }
  if (note && code) sheet.append(p('qr-sheet-note muted', note));
  return sheet;
}
