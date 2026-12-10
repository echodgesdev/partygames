import { test, eq } from '../harness.js';
import game from '../../js/games/photobooth.js';
import {
  LAYOUTS,
  MAX_PHOTOS,
  addPhoto,
  boothState,
  appLink,
  appsFor,
  CAPTION_LINES,
  captionOf,
  cardLayout,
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
  reelDone,
  removePhoto,
  summaryText,
  wrapLines,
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

test('photobooth: the reel holds 3 photos and a fourth drops the oldest', () => {
  eq(MAX_PHOTOS, 3);
  let photos = [];
  for (let i = 1; i <= MAX_PHOTOS; i++) {
    const r = addPhoto(photos, PIC(i));
    eq(r.dropped, false);
    photos = r.photos;
  }
  eq(photos, [PIC(1), PIC(2), PIC(3)]);
  const r = addPhoto(photos, PIC(4));
  eq(r.dropped, true);
  eq(r.photos, [PIC(2), PIC(3), PIC(4)]);
  eq(photos.length, 3, 'input not changed');
});

test('photobooth: only the shot that fills the 3rd slot completes the reel', () => {
  eq(completesReel(0, 1), false);
  eq(completesReel(1, 2), false);
  eq(completesReel(2, 3), true);
  eq(completesReel(3, 3), false);
  const full = [1, 2, 3].map(PIC);
  const next = addPhoto(full, PIC(4));
  eq(completesReel(full.length, next.photos.length), false);
  eq(completesReel(removePhoto(full, 0).length, addPhoto(removePhoto(full, 0), PIC(6)).photos.length), true);
});

test('photobooth: a saved reel of 4 photos loads as the newest 3', () => {
  const old = { p: [1, 2, 3, 4].map(PIC), d: 1 };
  eq(photosOf(old), [2, 3, 4].map(PIC));
  eq(summaryText(old), '3/3');
  eq(addPhoto(photosOf(old), PIC(5)), { photos: [3, 4, 5].map(PIC), dropped: true });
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
  eq(photosOf({ p: [1, 2, 3, 4, 5, 6].map(PIC) }), [4, 5, 6].map(PIC));
});

test('photobooth: summary counts photos', () => {
  eq(summaryText(null), '');
  eq(summaryText({ p: [] }), '');
  eq(summaryText({ p: [PIC(1), PIC(2)] }), '2/3');
  eq(summaryText({ p: [PIC(1), PIC(2), PIC(3)] }), '3/3');
  eq(game.summary({}, { p: [PIC(1)] }), '1/3');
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

function sameSize(a, b) {
  return a.w === b.w && a.h === b.h;
}

test('photobooth: film strip is 600x1600: 3 photos then the party card, in one column on the band', () => {
  const plan = keepsakeLayout(LAYOUTS.strip, 3);
  eq([plan.width, plan.height], [600, 1600]);
  eq(plan.photos.length, 3);
  const cells = [...plan.photos, plan.card];
  for (const box of cells) {
    eq(inside(box, plan.band), true);
    eq(sameSize(box, plan.card), true, 'card is a photo-sized cell');
    eq(box.x, plan.card.x, 'one column');
  }
  for (let i = 1; i < cells.length; i++) eq(cells[i].y - (cells[i - 1].y + cells[i - 1].h), 30, 'even gaps');
  eq(plan.photos[0].y - plan.band.y, 30);
  eq(plan.band.y + plan.band.h - (plan.card.y + plan.card.h), 30);
  eq(plan.holes.length > 20 && plan.holes.length % 2 === 0, true);
  for (const hole of plan.holes) {
    eq(inside(hole, plan.band), true);
    eq(cells.some((box) => overlaps(box, hole)), false);
  }
  eq(plan.foot.y > plan.band.y + plan.band.h && plan.foot.y < plan.height, true);
  const one = keepsakeLayout(LAYOUTS.strip, 1);
  eq([one.photos.length, one.height < plan.height, one.card.y > one.photos[0].y], [1, true, true]);
  eq(keepsakeLayout(LAYOUTS.strip, 9).photos.length, 3);
});

test('photobooth: grid cells go two to a row, an odd last one centred', () => {
  const cell = { x: 0, y: 0, w: 40, h: 30 };
  eq(gridCells(1, cell, 10), [{ x: 25, y: 0, w: 40, h: 30 }]);
  eq(gridCells(2, cell, 10), [{ x: 0, y: 0, w: 40, h: 30 }, { x: 50, y: 0, w: 40, h: 30 }]);
  eq(gridCells(3, cell, 10)[2], { x: 25, y: 40, w: 40, h: 30 });
  eq(gridCells(4, cell, 10)[3], { x: 50, y: 40, w: 40, h: 30 });
  for (let n = 1; n <= 4; n++) {
    const cells = gridCells(n, cell, 10);
    eq(cells.length, n);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) eq(overlaps(cells[i], cells[j]), false);
  }
});

test('photobooth: collage is 1200x980: 2x2 with the party card bottom right', () => {
  const plan = keepsakeLayout(LAYOUTS.collage, 3);
  eq([plan.width, plan.height], [1200, 980]);
  eq(plan.photos, [
    { x: 60, y: 60, w: 520, h: 390 },
    { x: 620, y: 60, w: 520, h: 390 },
    { x: 60, y: 490, w: 520, h: 390 },
  ]);
  eq(plan.card, { x: 620, y: 490, w: 520, h: 390 });
  for (const box of [...plan.photos, plan.card]) eq(inside(box, plan.area), true);
  eq(plan.foot.y > plan.card.y + plan.card.h && plan.foot.y < plan.height, true);
  const two = keepsakeLayout(LAYOUTS.collage, 2);
  eq([two.height, two.card.x], [980, 340], '2 photos: card centred under them');
  const one = keepsakeLayout(LAYOUTS.collage, 1);
  eq([one.height, one.card.y, one.photos[0].y], [550, 60, 60], '1 photo: side by side');
});

test('photobooth: the party card keeps padding, logo on top, caption and date below', () => {
  for (const layout of [LAYOUTS.strip, LAYOUTS.collage]) {
    const { card } = keepsakeLayout(layout, 3);
    let lastLogo = Infinity;
    for (let lines = CAPTION_LINES; lines >= 0; lines--) {
      const c = cardLayout(card, lines);
      eq(c.pad >= card.h * 0.1 - 1, true, `${layout} padding`);
      eq(inside(c.inner, card) && inside(c.logo, c.inner), true, `${layout} logo inside`);
      eq(c.caption.ys.length, lines);
      const bottom = c.date.y + c.date.size / 2;
      eq(bottom <= c.inner.y + c.inner.h + 1e-9, true, `${layout} date inside`);
      for (const y of c.caption.ys) eq(y - c.caption.size / 2 > c.logo.y + c.logo.h && y < c.date.y, true, `${layout} caption between`);
      eq(c.divider.y > c.logo.y + c.logo.h, true);
      eq(c.logo.h > c.inner.h * 0.5, true, `${layout} logo gets most of the card`);
      if (lines < CAPTION_LINES) eq(c.logo.h > lastLogo, true, `${layout} logo grows with fewer caption lines`);
      lastLogo = c.logo.h;
    }
  }
  eq(cardLayout({ x: 0, y: 0, w: 440, h: 330 }, 5).caption.ys.length, CAPTION_LINES);
});

test('photobooth: captions wrap into at most two lines', () => {
  const measure = (text) => text.length * 10;
  eq(wrapLines('Thanks for coming!', measure, 200), ['Thanks for coming!']);
  eq(wrapLines('Thanks for coming!', measure, 120), ['Thanks for', 'coming!']);
  eq(wrapLines('a b c d e f', measure, 30, 2), ['a b', 'c d e f']);
  eq(wrapLines('   ', measure, 100), []);
  eq(wrapLines('Supercalifragilistic', measure, 50), ['Supercalifragilistic']);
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
  eq(boothDone({}, { p: Array(MAX_PHOTOS - 1).fill(url) }), false);
  eq(boothDone({}, { p: Array(MAX_PHOTOS).fill(url) }), true);
  eq(boothDone({}, { p: Array(4).fill(url) }), true, 'an old reel of 4 still counts');
});

test('photobooth: a full reel is remembered (r) after photos are deleted, and keeps the stamp', () => {
  const url = 'data:image/jpeg;base64,AAAA';
  eq(reelDone(null), false);
  eq(reelDone({ p: [url, url] }), false);
  eq(reelDone({ p: Array(MAX_PHOTOS).fill(url) }), true, 'an old full save without r');
  eq(reelDone({ p: [url], r: 1 }), true);
  eq(boothState([url]), { p: [url] });
  eq(boothState([url], { saved: true }), { p: [url], d: 1 });
  eq(boothState(Array(MAX_PHOTOS).fill(url)).r, 1, 'filling the reel sets r');
  eq(boothState([url], { reel: true }), { p: [url], r: 1 }, 'r stays after a delete');
  eq(boothDone({}, { p: [], r: 1 }), true);
});

test('photobooth: progress is 0 with no state, partial mid-game, 1 exactly when done', () => {
  const url = 'data:image/jpeg;base64,AAAA';
  eq(game.progress({}, null), 0);
  eq([game.progress({}, { p: [url] }), game.done({}, { p: [url] })], [1 / 3, false]);
  eq([game.progress({}, { p: [url, url, url] }), game.done({}, { p: [url, url, url] })], [1, true]);
  eq([game.progress({}, { p: [], r: 1 }), game.done({}, { p: [], r: 1 })], [1, true]);
});
