export const MAX_PHOTOS = 3;
export const MAX_CAPTION = 40;
export const PHOTO_MAX_PX = 600;
export const PHOTO_QUALITY = 0.72;
export const PHOTO_ASPECT = 4 / 3;

const DATA_URL = /^data:image\/(jpeg|png|webp);base64,/;

// Film strip: the photos, then the party card, stacked in one column of 4:3 cells on the film band.
const STRIP = Object.freeze({
  width: 600,
  top: 50,
  foot: 80,
  bandInset: 40,
  cellW: 440,
  cellH: 330,
  gap: 30,
  holeW: 16,
  holeH: 22,
  holeStep: 40,
  radius: 10,
});

// The party card: padding around its inner box, then the sizes in that box (fractions of its height).
const CARD = Object.freeze({
  pad: 0.1,
  caption: 0.11,
  captionLead: 1.2,
  date: 0.075,
  dateLead: 1.5,
  divider: 0.08,
});

export const CAPTION_LINES = 2;

export function captionOf(def) {
  return typeof def?.c === 'string' ? def.c.trim() : '';
}

export function cleanCaption(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_CAPTION);
}

export function defFromCaption(text) {
  const c = cleanCaption(text);
  return c ? { c } : {};
}

export function validateDef(def) {
  return { long: captionOf(def).length > MAX_CAPTION };
}

export function photosOf(state) {
  const list = Array.isArray(state?.p) ? state.p : [];
  return list.filter((url) => typeof url === 'string' && DATA_URL.test(url)).slice(-MAX_PHOTOS);
}

// The reel was filled (every photo slot) at least once on this phone: `r` keeps it true after a photo is deleted.
export function reelDone(state) {
  return state?.r === 1 || photosOf(state).length >= MAX_PHOTOS;
}

// The state to save: the photos, `d` once saved or shared, `r` once the reel was full.
export function boothState(photos, { saved = false, reel = false } = {}) {
  const state = { p: photos };
  if (saved) state.d = 1;
  if (reel || photos.length >= MAX_PHOTOS) state.r = 1;
  return state;
}

// True once every photo slot is filled: the reel is complete and the finished strip is shown.
export function reelFull(photos) {
  return photos.length >= MAX_PHOTOS;
}

export function removePhoto(photos, index) {
  return photos.filter((_, i) => i !== index);
}

export function summaryText(state) {
  const n = photosOf(state).length;
  return n ? `${n}/${MAX_PHOTOS}` : '';
}

// Size to draw a captured frame at: never upscaled, long side at most max.
export function fitSize(width, height, max = PHOTO_MAX_PX) {
  if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 };
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

// Source rectangle that fills a target aspect ratio from the middle of the source (object-fit: cover).
export function coverCrop(srcW, srcH, aspect) {
  if (srcW / srcH > aspect) {
    const sw = srcH * aspect;
    return { sx: (srcW - sw) / 2, sy: 0, sw, sh: srcH };
  }
  const sh = srcW / aspect;
  return { sx: 0, sy: (srcH - sh) / 2, sw: srcW, sh };
}

// Capture size for a video frame: the 4:3 crop, downscaled.
export function captureSize(videoW, videoH) {
  const crop = coverCrop(videoW, videoH, PHOTO_ASPECT);
  return { crop, ...fitSize(crop.sw, crop.sh) };
}

export function keepsakeLayout(count) {
  const s = STRIP;
  const cells = Math.max(1, Math.min(MAX_PHOTOS, count)) + 1;
  const bandH = s.gap + cells * (s.cellH + s.gap);
  const height = s.top + bandH + s.foot;
  const band = { x: s.bandInset, y: s.top, w: s.width - 2 * s.bandInset, h: bandH };
  const cellX = (s.width - s.cellW) / 2;
  const boxes = Array.from({ length: cells }, (_, i) => ({
    x: cellX,
    y: band.y + s.gap + i * (s.cellH + s.gap),
    w: s.cellW,
    h: s.cellH,
  }));
  const holes = [];
  const rows = Math.floor((bandH - s.holeStep / 2) / s.holeStep);
  const top = band.y + (bandH - (rows - 1) * s.holeStep - s.holeH) / 2;
  const sideGap = (cellX - band.x - s.holeW) / 2;
  for (let i = 0; i < rows; i++) {
    const y = top + i * s.holeStep;
    holes.push({ x: band.x + sideGap, y, w: s.holeW, h: s.holeH });
    holes.push({ x: band.x + band.w - sideGap - s.holeW, y, w: s.holeW, h: s.holeH });
  }
  return {
    width: s.width,
    height,
    band,
    holes,
    photos: boxes.slice(0, -1),
    card: boxes[cells - 1],
    radius: s.radius,
    foot: { x: s.width / 2, y: height - s.foot / 2, icon: 34, size: 22 },
  };
}

// Inside the party card: the logo on top, a short divider, the caption lines, then the date at the bottom.
export function cardLayout(card, captionLines) {
  const pad = Math.round(Math.min(card.w, card.h) * CARD.pad);
  const inner = { x: card.x + pad, y: card.y + pad, w: card.w - 2 * pad, h: card.h - 2 * pad };
  const cx = inner.x + inner.w / 2;
  const dateSize = Math.round(inner.h * CARD.date);
  const captionSize = Math.round(inner.h * CARD.caption);
  const lead = Math.round(captionSize * CARD.captionLead);
  const lines = Math.max(0, Math.min(CAPTION_LINES, captionLines));
  const dateY = inner.y + inner.h - dateSize / 2;
  const textTop = inner.y + inner.h - dateSize * CARD.dateLead - lines * lead;
  const gap = Math.round(inner.h * CARD.divider);
  const logoH = textTop - gap - inner.y;
  return {
    pad,
    inner,
    logo: { x: inner.x, y: inner.y, w: inner.w, h: logoH },
    divider: { x: cx - inner.w * 0.15, y: textTop - gap / 2, w: inner.w * 0.3 },
    caption: { x: cx, maxW: inner.w, size: captionSize, ys: Array.from({ length: lines }, (_, i) => textTop + (i + 0.5) * lead) },
    date: { x: cx, y: dateY, maxW: inner.w, size: dateSize },
  };
}

// Greedy word wrap into at most maxLines; words past the last line stay on it (the caller shrinks or trims).
export function wrapLines(text, measure, maxW, maxLines = CAPTION_LINES) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  for (const word of words) {
    const last = lines.length - 1;
    if (last >= 0 && (measure(`${lines[last]} ${word}`) <= maxW || lines.length >= maxLines)) lines[last] = `${lines[last]} ${word}`;
    else lines.push(word);
  }
  return lines;
}

// Deterministic confetti scattered over the keepsake background: [x, y, size, colour slot 0-2, shape 0-1].
export function confettiBits(width, height, count, seed = 7) {
  let n = seed >>> 0;
  const next = () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 2 ** 32;
  };
  return Array.from({ length: count }, () => [
    Math.round(next() * width),
    Math.round(next() * height),
    Math.round(6 + next() * 14),
    Math.floor(next() * 3),
    Math.floor(next() * 2),
  ]);
}

// Photos out of MAX_PHOTOS; 1 once the reel was full or the keepsake was saved or shared (done).
export function progress(state) {
  if (state?.d || reelDone(state)) return 1;
  return photosOf(state).length / MAX_PHOTOS;
}
