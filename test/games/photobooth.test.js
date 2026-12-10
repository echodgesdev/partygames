import { test, eq } from '../harness.js';
import game from '../../js/games/photobooth.js';
import {
  LAYOUTS,
  MAX_PHOTOS,
  addPhoto,
  appLink,
  appsFor,
  captionOf,
  completesReel,
  shareMessage,
  captureSize,
  cleanCaption,
  confettiBits,
  coverCrop,
  defFromCaption,
  fitSize,
  gridCells,
  keepsakeLayout,
  photosOf,
  removePhoto,
  summaryText,
} from '../../js/games/photobooth-logic.js';

const PIC = (n) => `data:image/jpeg;base64,${n}`;

function inside(box, outer) {
  return box.x >= outer.x && box.y >= outer.y && box.x + box.w <= outer.x + outer.w + 1e-9 && box.y + box.h <= outer.y + outer.h + 1e-9;
}

function overlaps(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

test('photobooth: module contract basics', () => {
  eq(game.type, 'photobooth');
  eq(game.label, 'Photo Booth');
  eq(game.icon, '📸');
  eq(game.blank(), {});
  eq(game.answerKey({}, {}), null);
  eq(typeof game.help, 'string');
});

test('photobooth: caption is optional, trimmed and never stored empty', () => {
  eq(defFromCaption(''), {});
  eq(defFromCaption('   '), {});
  eq(defFromCaption('  Merry   Christmas! '), { c: 'Merry Christmas!' });
  eq(cleanCaption('x'.repeat(60)).length, 40);
  eq(captionOf({}), '');
  eq(captionOf({ c: ' Hi ' }), 'Hi');
  eq(captionOf(null), '');
  eq(game.validate({}), []);
  eq(game.validate({ c: 'Thanks for coming!' }), []);
  eq(game.validate({ c: 'x'.repeat(41) }).length, 1);
});

test('photobooth: a fifth photo drops the oldest', () => {
  let photos = [];
  for (let i = 1; i <= MAX_PHOTOS; i++) {
    const r = addPhoto(photos, PIC(i));
    eq(r.dropped, false);
    photos = r.photos;
  }
  eq(photos, [PIC(1), PIC(2), PIC(3), PIC(4)]);
  const r = addPhoto(photos, PIC(5));
  eq(r.dropped, true);
  eq(r.photos, [PIC(2), PIC(3), PIC(4), PIC(5)]);
  eq(photos.length, 4, 'input not changed');
});

test('photobooth: only the shot that fills the 4th slot completes the reel', () => {
  eq(completesReel(0, 1), false);
  eq(completesReel(2, 3), false);
  eq(completesReel(3, 4), true);
  eq(completesReel(4, 4), false);
  const full = [1, 2, 3, 4].map(PIC);
  const next = addPhoto(full, PIC(5));
  eq(completesReel(full.length, next.photos.length), false);
  eq(completesReel(removePhoto(full, 0).length, addPhoto(removePhoto(full, 0), PIC(6)).photos.length), true);
});

test('photobooth: app links carry the party name', () => {
  const text = encodeURIComponent('Photos from Tom & Jo 📸');
  eq(shareMessage('  Tom & Jo '), 'Photos from Tom & Jo 📸');
  eq(shareMessage(''), 'Photos 📸');
  eq(appLink('instagram', 'x'), { url: 'instagram://app', web: false, fallback: 'https://www.instagram.com/' });
  eq(appLink('facebook', 'x'), { url: 'fb://', web: false, fallback: 'https://www.facebook.com/' });
  eq(appLink('whatsapp', 'Tom & Jo'), { url: `https://wa.me/?text=${text}`, web: true, fallback: null });
  eq(appLink('messages', 'Tom & Jo'), { url: `sms:?&body=${text}`, web: false, fallback: null });
  eq(appLink('nope', 'x'), null);
});

test('photobooth: Messages is offered on touch devices only', () => {
  eq(appsFor(true), ['instagram', 'facebook', 'whatsapp', 'messages']);
  eq(appsFor(false), ['instagram', 'facebook', 'whatsapp']);
});

test('photobooth: remove and read state', () => {
  eq(removePhoto([PIC(1), PIC(2), PIC(3)], 1), [PIC(1), PIC(3)]);
  eq(photosOf(null), []);
  eq(photosOf({ p: 'x' }), []);
  eq(photosOf({ p: [PIC(1), 'http://evil', 7, PIC(2)] }), [PIC(1), PIC(2)]);
  eq(photosOf({ p: [1, 2, 3, 4, 5, 6].map(PIC) }), [3, 4, 5, 6].map(PIC));
});

test('photobooth: summary counts photos', () => {
  eq(summaryText(null), '');
  eq(summaryText({ p: [] }), '');
  eq(summaryText({ p: [PIC(1), PIC(2), PIC(3)] }), '3/4');
  eq(game.summary({}, { p: [PIC(1)] }), '1/4');
});

test('photobooth: downscale keeps the long side at most 600 and never upscales', () => {
  eq(fitSize(1280, 960), { width: 600, height: 450 });
  eq(fitSize(720, 1280), { width: 338, height: 600 });
  eq(fitSize(320, 240), { width: 320, height: 240 });
  eq(fitSize(0, 100), { width: 0, height: 0 });
  eq(captureSize(1280, 720), { crop: { sx: 160, sy: 0, sw: 960, sh: 720 }, width: 600, height: 450 });
  const tall = captureSize(720, 1280);
  eq([tall.crop.sw, tall.crop.sh, tall.width, tall.height], [720, 540, 600, 450]);
});

test('photobooth: cover crop fills the target ratio from the middle', () => {
  eq(coverCrop(400, 100, 2), { sx: 100, sy: 0, sw: 200, sh: 100 });
  eq(coverCrop(100, 400, 1), { sx: 0, sy: 150, sw: 100, sh: 100 });
});

test('photobooth: film strip layout is 600x1800 for 4 photos, stacked inside the band', () => {
  const plan = keepsakeLayout(LAYOUTS.strip, 4);
  eq([plan.width, plan.height], [600, 1800]);
  eq(plan.photos.length, 4);
  for (const box of plan.photos) eq(inside(box, plan.band), true);
  for (let i = 1; i < 4; i++) eq(plan.photos[i].y > plan.photos[i - 1].y + plan.photos[i - 1].h, true);
  eq(plan.holes.length > 20 && plan.holes.length % 2 === 0, true);
  for (const hole of plan.holes) {
    eq(inside(hole, plan.band), true);
    eq(plan.photos.some((box) => overlaps(box, hole)), false);
  }
  eq(plan.title.y < plan.band.y && plan.foot.y > plan.band.y + plan.band.h, true);
  eq(keepsakeLayout(LAYOUTS.strip, 1).height < plan.height, true);
});

test('photobooth: collage grid cells for 1 to 4 photos stay inside and apart', () => {
  const area = { x: 0, y: 0, w: 100, h: 100 };
  eq(gridCells(1, area, 10), [area]);
  for (let n = 1; n <= 4; n++) {
    const cells = gridCells(n, area, 10);
    eq(cells.length, n);
    for (const c of cells) eq(inside(c, area), true);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) eq(overlaps(cells[i], cells[j]), false);
  }
  eq(gridCells(4, area, 10)[3], { x: 55, y: 55, w: 45, h: 45 });
  const plan = keepsakeLayout(LAYOUTS.collage, 4);
  eq([plan.width, plan.height], [1200, 1500]);
  for (const box of plan.photos) eq(inside(box, plan.area), true);
});

test('photobooth: the party logo plate sits in the head, above the caption and the photos', () => {
  for (const layout of [LAYOUTS.strip, LAYOUTS.collage]) {
    const plan = keepsakeLayout(layout, 4);
    const top = Math.min(...plan.photos.map((box) => box.y));
    for (const box of [plan.logo, plan.logoSolo]) {
      eq(box.x > 0 && box.x + box.w < plan.width && box.y > 0, true, layout);
      eq(box.y + box.h < top, true, `${layout} above the photos`);
    }
    eq(plan.logo.y + plan.logo.h < plan.caption.y - plan.caption.size, true, `${layout} above the caption`);
    eq(plan.logoSolo.h > plan.logo.h, true, `${layout} grows without a caption`);
  }
});

test('photobooth: confetti is deterministic and on the canvas', () => {
  const bits = confettiBits(600, 1800, 50);
  eq(bits, confettiBits(600, 1800, 50));
  eq(bits.every(([x, y, s, c, k]) => x >= 0 && x <= 600 && y >= 0 && y <= 1800 && s >= 4 && c >= 0 && c < 3 && (k === 0 || k === 1)), true);
});

import { done as boothDone } from '../../js/games/photobooth.js';

test('photobooth: done when the reel is full or saved', () => {
  const url = 'data:image/jpeg;base64,AAAA';
  eq(boothDone({}, null), false);
  eq(boothDone({}, { p: [url] }), false);
  eq(boothDone({}, { p: [url], d: 1 }), true);
  eq(boothDone({}, { p: Array(MAX_PHOTOS).fill(url) }), true);
});
