export const MAX_PHOTOS = 4;
export const MAX_CAPTION = 40;
export const PHOTO_MAX_PX = 600;
export const PHOTO_QUALITY = 0.72;
export const PHOTO_ASPECT = 4 / 3;

export const LAYOUTS = Object.freeze({ strip: 'strip', collage: 'collage' });

const DATA_URL = /^data:image\/(jpeg|png|webp);base64,/;

const STRIP = Object.freeze({
  width: 600,
  head: 230,
  foot: 150,
  bandInset: 40,
  photoW: 440,
  photoH: 330,
  gap: 20,
  holeW: 16,
  holeH: 22,
  holeStep: 40,
});

const COLLAGE = Object.freeze({
  width: 1200,
  height: 1500,
  head: 290,
  foot: 170,
  margin: 60,
  gap: 30,
});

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

export function addPhoto(photos, url) {
  const next = [...photos, url];
  const dropped = Math.max(0, next.length - MAX_PHOTOS);
  return { photos: next.slice(dropped), dropped: dropped > 0 };
}

// True only for the shot that fills the last slot (3 -> 4); replacing the oldest of 4 does not count.
export function completesReel(before, after) {
  return before < MAX_PHOTOS && after >= MAX_PHOTOS;
}

export const APPS = Object.freeze({ instagram: 'instagram', facebook: 'facebook', whatsapp: 'whatsapp', messages: 'messages' });

export function shareMessage(partyName) {
  const name = String(partyName ?? '').trim();
  return name ? `Photos from ${name} 📸` : 'Photos 📸';
}

// Messages (sms:) only makes sense on a phone, so it is shown for touch (coarse pointer) devices only.
export function appsFor(coarsePointer) {
  const all = [APPS.instagram, APPS.facebook, APPS.whatsapp, APPS.messages];
  return coarsePointer ? all : all.filter((id) => id !== APPS.messages);
}

// url: what to open. web: url is a normal https page. fallback: website to open if the app did not take over.
export function appLink(app, partyName) {
  const text = encodeURIComponent(shareMessage(partyName));
  switch (app) {
    case APPS.instagram: return { url: 'instagram://app', web: false, fallback: 'https://www.instagram.com/' };
    case APPS.facebook: return { url: 'fb://', web: false, fallback: 'https://www.facebook.com/' };
    case APPS.whatsapp: return { url: `https://wa.me/?text=${text}`, web: true, fallback: null };
    case APPS.messages: return { url: `sms:?&body=${text}`, web: false, fallback: null };
    default: return null;
  }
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

function stripLayout(count) {
  const n = Math.max(1, count);
  const s = STRIP;
  const bandH = s.gap + n * (s.photoH + s.gap);
  const height = s.head + bandH + s.foot;
  const band = { x: s.bandInset, y: s.head, w: s.width - 2 * s.bandInset, h: bandH };
  const photoX = (s.width - s.photoW) / 2;
  const photos = Array.from({ length: n }, (_, i) => ({
    x: photoX,
    y: band.y + s.gap + i * (s.photoH + s.gap),
    w: s.photoW,
    h: s.photoH,
  }));
  const holes = [];
  const rows = Math.floor((bandH - s.holeStep / 2) / s.holeStep);
  const top = band.y + (bandH - (rows - 1) * s.holeStep - s.holeH) / 2;
  const sideGap = (photoX - band.x - s.holeW) / 2;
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
    photos,
    title: { x: s.width / 2, y: 118, maxW: s.width - 70, size: 72 },
    logo: { x: 44, y: 30, w: s.width - 88, h: 126 },
    logoSolo: { x: 44, y: 30, w: s.width - 88, h: s.head - 54 },
    caption: { x: s.width / 2, y: 192, maxW: s.width - 60, size: 32 },
    foot: { x: 30, y: height - s.foot / 2, w: s.width - 60, logo: 52, size: 26 },
  };
}

// 1 photo fills the grid, 2 stack in full-width rows, 3 = two on top and one wide, 4 = 2×2.
export function gridCells(count, area, gap) {
  const n = Math.max(1, Math.min(MAX_PHOTOS, count));
  const halfW = (area.w - gap) / 2;
  const halfH = (area.h - gap) / 2;
  const top = area.y;
  const bottom = area.y + halfH + gap;
  const left = area.x;
  const right = area.x + halfW + gap;
  if (n === 1) return [{ x: left, y: top, w: area.w, h: area.h }];
  if (n === 2) return [{ x: left, y: top, w: area.w, h: halfH }, { x: left, y: bottom, w: area.w, h: halfH }];
  const cells = [{ x: left, y: top, w: halfW, h: halfH }, { x: right, y: top, w: halfW, h: halfH }];
  if (n === 3) return [...cells, { x: left, y: bottom, w: area.w, h: halfH }];
  return [...cells, { x: left, y: bottom, w: halfW, h: halfH }, { x: right, y: bottom, w: halfW, h: halfH }];
}

function collageLayout(count) {
  const c = COLLAGE;
  const area = { x: c.margin, y: c.head, w: c.width - 2 * c.margin, h: c.height - c.head - c.foot };
  return {
    width: c.width,
    height: c.height,
    area,
    photos: gridCells(count, area, c.gap),
    title: { x: c.width / 2, y: 140, maxW: c.width - 120, size: 104 },
    logo: { x: 90, y: 40, w: c.width - 180, h: 160 },
    logoSolo: { x: 90, y: 40, w: c.width - 180, h: c.head - 76 },
    caption: { x: c.width / 2, y: 258, maxW: c.width - 120, size: 50 },
    foot: { x: c.margin, y: c.height - c.foot / 2, w: c.width - 2 * c.margin, logo: 76, size: 38 },
  };
}

export function keepsakeLayout(layout, count) {
  return layout === LAYOUTS.collage ? collageLayout(count) : stripLayout(count);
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
