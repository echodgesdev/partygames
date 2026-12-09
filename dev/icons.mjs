// Draws the app icon (a party hat with confetti) as icons/icon.svg and the PNG sizes, from one shape list.
// No dependencies: a tiny anti-aliased rasterizer and PNG writer. Run: node dev/icons.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../icons/', import.meta.url));
const SIZE = 512; // design units; everything that matters sits inside the maskable safe circle (r = 205)
const TOP = '#7c3aed';
const BOTTOM = '#db2777';
const SVG_CORNER = 112; // the SVG (browser tab, "any") is rounded; PNGs are full-bleed for masking
const HAT = [[256, 118], [166, 388], [346, 388]];

const SHAPES = [
  { kind: 'circle', cx: 128, cy: 150, r: 14, fill: '#22d3ee' },
  { kind: 'circle', cx: 398, cy: 328, r: 12, fill: '#fde047' },
  { kind: 'circle', cx: 340, cy: 432, r: 10, fill: '#ffffff' },
  { kind: 'circle', cx: 372, cy: 196, r: 9, fill: '#a3e635' },
  { kind: 'rect', cx: 384, cy: 128, w: 30, h: 14, r: 3, angle: 30, fill: '#fde047' },
  { kind: 'rect', cx: 118, cy: 300, w: 30, h: 14, r: 3, angle: -25, fill: '#a3e635' },
  { kind: 'rect', cx: 178, cy: 426, w: 26, h: 12, r: 3, angle: 15, fill: '#22d3ee' },
  { kind: 'rect', cx: 418, cy: 246, w: 24, h: 12, r: 3, angle: -40, fill: '#ffffff' },
  { kind: 'rect', cx: 150, cy: 222, w: 22, h: 11, r: 3, angle: 50, fill: '#ffffff' },
  { kind: 'poly', points: HAT, fill: '#fde047' },
  { kind: 'band', y0: 192, y1: 222, clip: HAT, fill: '#22d3ee' },
  { kind: 'band', y0: 282, y1: 312, clip: HAT, fill: '#22d3ee' },
  { kind: 'rect', cx: 256, cy: 390, w: 212, h: 28, r: 14, angle: 0, fill: '#ffffff' },
  { kind: 'circle', cx: 256, cy: 112, r: 28, fill: '#ffffff' },
];

function hex(color) {
  return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
}

function inPoly(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function inRect(x, y, s) {
  const a = (-s.angle * Math.PI) / 180;
  const dx = x - s.cx;
  const dy = y - s.cy;
  const lx = Math.abs(dx * Math.cos(a) - dy * Math.sin(a));
  const ly = Math.abs(dx * Math.sin(a) + dy * Math.cos(a));
  const hx = s.w / 2 - s.r;
  const hy = s.h / 2 - s.r;
  if (lx > s.w / 2 || ly > s.h / 2) return false;
  if (lx <= hx || ly <= hy) return true;
  return (lx - hx) ** 2 + (ly - hy) ** 2 <= s.r ** 2;
}

function inside(s, x, y) {
  if (s.kind === 'circle') return (x - s.cx) ** 2 + (y - s.cy) ** 2 <= s.r ** 2;
  if (s.kind === 'poly') return inPoly(x, y, s.points);
  if (s.kind === 'band') return y >= s.y0 && y <= s.y1 && inPoly(x, y, s.clip);
  return inRect(x, y, s);
}

const SHAPE_RGB = SHAPES.map((s) => hex(s.fill));
const TOP_RGB = hex(TOP);
const BOTTOM_RGB = hex(BOTTOM);

function sample(x, y) {
  for (let i = SHAPES.length - 1; i >= 0; i--) if (inside(SHAPES[i], x, y)) return SHAPE_RGB[i];
  const t = Math.min(1, Math.max(0, y / SIZE));
  return TOP_RGB.map((c, k) => c + (BOTTOM_RGB[k] - c) * t);
}

const GRID = 4;

function raster(size) {
  const scale = SIZE / size;
  const rows = [];
  for (let py = 0; py < size; py++) {
    const row = Buffer.alloc(1 + size * 4);
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < GRID; sy++) {
        for (let sx = 0; sx < GRID; sx++) {
          const c = sample((px + (sx + 0.5) / GRID) * scale, (py + (sy + 0.5) / GRID) * scale);
          sum[0] += c[0];
          sum[1] += c[1];
          sum[2] += c[2];
        }
      }
      const o = 1 + px * 4;
      for (let k = 0; k < 3; k++) row[o + k] = Math.round(sum[k] / (GRID * GRID));
      row[o + 3] = 255;
    }
    rows.push(row);
  }
  return png(size, Buffer.concat(rows));
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function png(size, raw) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function svgShape(s) {
  if (s.kind === 'circle') return `<circle cx="${s.cx}" cy="${s.cy}" r="${s.r}" fill="${s.fill}"/>`;
  if (s.kind === 'poly') return `<polygon points="${s.points.map((p) => p.join(',')).join(' ')}" fill="${s.fill}"/>`;
  if (s.kind === 'band') return `<rect x="0" y="${s.y0}" width="${SIZE}" height="${s.y1 - s.y0}" fill="${s.fill}" clip-path="url(#hat)"/>`;
  const turn = s.angle ? ` transform="rotate(${s.angle} ${s.cx} ${s.cy})"` : '';
  return `<rect x="${s.cx - s.w / 2}" y="${s.cy - s.h / 2}" width="${s.w}" height="${s.h}" rx="${s.r}" fill="${s.fill}"${turn}/>`;
}

function svg() {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}">`,
    `<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${TOP}"/><stop offset="1" stop-color="${BOTTOM}"/></linearGradient>`,
    `<clipPath id="hat"><polygon points="${HAT.map((p) => p.join(',')).join(' ')}"/></clipPath></defs>`,
    `<rect width="${SIZE}" height="${SIZE}" rx="${SVG_CORNER}" fill="url(#bg)"/>`,
    ...SHAPES.map(svgShape),
    '</svg>',
    '',
  ].join('\n');
}

writeFileSync(`${OUT}icon.svg`, svg());
for (const [name, size] of [['icon-512.png', 512], ['icon-192.png', 192], ['apple-touch-icon.png', 180]]) {
  writeFileSync(`${OUT}${name}`, raster(size));
}
console.log('wrote icons/icon.svg, icon-512.png, icon-192.png, apple-touch-icon.png');
