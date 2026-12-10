import { canvas, cls, div, img, labeledButton, p, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { saveFile, safeFileName } from '../core/files.js';
import { dateStamp } from '../core/time.js';
import { celebrate } from '../data/juice.js';
import { THEMES, activeStyle, styleOf } from '../data/theme.js';
import { openModal } from '../ui/modal.js';
import { drawPartyLogo, logoSpec } from '../components/party-logo.js';
import { choiceToggle, modalRow } from '../ui/rows.js';
import { toast } from '../ui/toast.js';
import { APPS, CAPTION_LINES, LAYOUTS, appLink, appsFor, cardLayout, confettiBits, coverCrop, keepsakeLayout, wrapLines } from './photobooth-logic.js';

const STR = {
  shareTo: (app) => `Share to ${app}`,
  saveTitle: 'Save Your Keepsake',
  layoutLabel: 'Layout',
  strip: 'Film Strip',
  collage: 'Collage',
  drawing: 'Making your keepsake…',
  saveImage: 'Save Or Share…',
  saveImageTitle: 'Opens your share sheet to reach any app, or saves the picture to this device',
  shareLabel: 'Share To',
  appIcons: { [APPS.instagram]: iconId.instagram, [APPS.facebook]: iconId.facebook, [APPS.whatsapp]: iconId.whatsapp, [APPS.messages]: iconId.comment },
  apps: { [APPS.instagram]: 'Instagram', [APPS.facebook]: 'Facebook', [APPS.whatsapp]: 'WhatsApp', [APPS.messages]: 'Messages' },
  copiedFor: (app) => `Picture copied. Paste it into ${app}.`,
  chooseApp: (app) => `Choose ${app} in the list`,
  print: 'Print',
  keepsakeAlt: 'Your photo keepsake',
  saved: 'Saved',
  failed: 'Could not make the picture. Try again.',
  brand: 'Party Games',
  fileStrip: 'photo strip',
  fileCollage: 'collage',
};

const OUTPUT_QUALITY = 0.92;
const FONT_SPEC = '700 48px Fredoka';
const EVENT_AFTERPRINT = 'afterprint';
const APP_WAIT_MS = 1500;
const MIME = Object.freeze({ jpeg: 'image/jpeg', png: 'image/png' });
const MIN_TEXT = 0.45;
const MIN_CAPTION = 0.7;
const CONFETTI = Object.freeze({ strip: 90, collage: 120 });

// --- Keepsake drawing ---------------------------------------------------------

// Theme tokens as seen on `from` (the page, or an element painted with a party's theme).
function readTokens(from = document.documentElement) {
  const style = getComputedStyle(from);
  const read = (name, fallback) => style.getPropertyValue(name).trim() || fallback;
  return {
    accent: read('--accent', '#29a9dc'),
    accent2: read('--accent-2', '#c6d74c'),
    onAccent: read('--on-accent', '#0a1219'),
    bg: read('--bg', '#0f1923'),
    fg: read('--fg', '#ffffff'),
    muted: read('--muted', '#9fb0bf'),
    ink: read('--nav-bg', '#0a1219'),
    paper: read('--nav-fg', '#ffffff'),
    spark: read('--warn', '#ffc43d'),
    font: read('--display', 'Fredoka, sans-serif'),
  };
}

function withAlpha(color, alpha) {
  const hex = color.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!hex) return color;
  const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1];
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const picture = new Image();
    picture.onload = () => resolve(picture);
    picture.onerror = reject;
    picture.src = src;
  });
}

function roundRect(pen, x, y, w, h, r) {
  pen.beginPath();
  pen.moveTo(x + r, y);
  pen.arcTo(x + w, y, x + w, y + h, r);
  pen.arcTo(x + w, y + h, x, y + h, r);
  pen.arcTo(x, y + h, x, y, r);
  pen.arcTo(x, y, x + w, y, r);
  pen.closePath();
}

function fitText(pen, text, { maxW, size }, weight, font) {
  let px = size;
  pen.font = `${weight} ${px}px ${font}`;
  while (pen.measureText(text).width > maxW && px > size * MIN_TEXT) {
    px -= 2;
    pen.font = `${weight} ${px}px ${font}`;
  }
  return trimTo(pen, text, maxW);
}

function trimTo(pen, text, maxW) {
  let out = text;
  while (pen.measureText(out).width > maxW && out.length > 1) out = `${out.slice(0, -2)}…`;
  return out;
}

// The caption in up to CAPTION_LINES lines, shrunk a little if needed; leaves pen.font set to the size used.
function captionLines(pen, text, { maxW, size }, font) {
  if (!text) return [];
  const measure = (line) => pen.measureText(line).width;
  let px = size;
  let lines;
  for (;;) {
    pen.font = `600 ${px}px ${font}`;
    lines = wrapLines(text, measure, maxW, CAPTION_LINES);
    if (lines.every((line) => measure(line) <= maxW) || px <= size * MIN_CAPTION) break;
    px -= 1;
  }
  return lines.map((line) => trimTo(pen, line, maxW));
}

function drawPhoto(pen, picture, box, radius) {
  const crop = coverCrop(picture.naturalWidth || picture.width, picture.naturalHeight || picture.height, box.w / box.h);
  pen.save();
  roundRect(pen, box.x, box.y, box.w, box.h, radius);
  pen.clip();
  pen.drawImage(picture, crop.sx, crop.sy, crop.sw, crop.sh, box.x, box.y, box.w, box.h);
  pen.restore();
}

function drawBackground(pen, plan, t, layout) {
  const grad = pen.createLinearGradient(0, 0, plan.width, plan.height);
  grad.addColorStop(0, t.accent2);
  grad.addColorStop(1, t.accent);
  pen.fillStyle = grad;
  pen.fillRect(0, 0, plan.width, plan.height);
  const glow = pen.createRadialGradient(plan.width / 2, 0, 0, plan.width / 2, 0, plan.width);
  glow.addColorStop(0, withAlpha(t.paper, 0.35));
  glow.addColorStop(1, withAlpha(t.paper, 0));
  pen.fillStyle = glow;
  pen.fillRect(0, 0, plan.width, plan.height);
  const colours = [withAlpha(t.paper, 0.7), withAlpha(t.spark, 0.85), withAlpha(t.onAccent, 0.25)];
  for (const [x, y, size, colour, shape] of confettiBits(plan.width, plan.height, CONFETTI[layout])) {
    pen.fillStyle = colours[colour];
    if (shape) {
      roundRect(pen, x, y, size * 1.4, size * 0.8, size * 0.3);
      pen.fill();
    } else {
      pen.beginPath();
      pen.arc(x, y, size / 2, 0, Math.PI * 2);
      pen.fill();
    }
  }
  const inset = plan.width / 40;
  pen.strokeStyle = withAlpha(t.paper, 0.75);
  pen.lineWidth = plan.width / 200;
  roundRect(pen, inset, inset, plan.width - 2 * inset, plan.height - 2 * inset, inset * 1.5);
  pen.stroke();
}

// The logo (of the page theme, or of look.theme with look.style) already ends in a divider or an ornament row.
function logoHasRule(look) {
  const theme = Number.isInteger(look.theme) ? THEMES[look.theme] : null;
  const id = theme?.id ?? document.documentElement.dataset.theme;
  const own = theme ? styleOf(look.theme, look.style) ?? undefined : activeStyle() ?? undefined;
  const spec = logoSpec(id, id === 'custom' ? own : undefined);
  return Boolean(spec?.rule || spec?.below);
}

// The party card in the last cell: a plate in the page colour with an accent frame, the party logo,
// a short divider, the caption and the date. look: { theme, style } to draw the logo in (empty = the page's).
async function drawCard(pen, plan, t, { title, caption, date, look }) {
  const box = plan.card;
  const frame = Math.max(3, box.w / 110);
  pen.save();
  pen.shadowColor = withAlpha(t.ink, 0.4);
  pen.shadowBlur = box.h / 12;
  pen.shadowOffsetY = box.h / 40;
  pen.fillStyle = t.bg;
  roundRect(pen, box.x, box.y, box.w, box.h, plan.radius);
  pen.fill();
  pen.restore();
  pen.save();
  pen.strokeStyle = t.accent;
  pen.lineWidth = frame;
  roundRect(pen, box.x + frame / 2, box.y + frame / 2, box.w - frame, box.h - frame, Math.max(2, plan.radius - frame / 2));
  pen.stroke();
  const probe = cardLayout(box, CAPTION_LINES);
  const inset = probe.pad * 0.45;
  pen.globalAlpha = 0.35;
  pen.lineWidth = Math.max(1, frame / 3);
  roundRect(pen, box.x + inset, box.y + inset, box.w - 2 * inset, box.h - 2 * inset, Math.max(2, plan.radius - inset / 2));
  pen.stroke();
  pen.restore();

  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  const lines = captionLines(pen, caption, probe.caption, t.font);
  const captionFont = pen.font;
  const spec = cardLayout(box, lines.length);
  await drawPartyLogo(pen, { name: title }, { x: spec.logo.x, y: spec.logo.y, width: spec.logo.w, height: spec.logo.h, ...look });

  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  if (lines.length && !logoHasRule(look)) {
    pen.save();
    pen.strokeStyle = t.accent;
    pen.lineWidth = Math.max(2, frame * 0.6);
    pen.lineCap = 'round';
    pen.beginPath();
    pen.moveTo(spec.divider.x, spec.divider.y);
    pen.lineTo(spec.divider.x + spec.divider.w, spec.divider.y);
    pen.stroke();
    pen.restore();
  }
  if (lines.length) {
    pen.font = captionFont;
    pen.fillStyle = t.fg;
    lines.forEach((line, i) => pen.fillText(line, spec.caption.x, spec.caption.ys[i]));
  }
  pen.fillStyle = t.muted;
  pen.fillText(fitText(pen, date, spec.date, 500, t.font), spec.date.x, spec.date.y);
}

// A quiet credit under the photos: the app icon and the name, centred.
function drawFooter(pen, plan, t, logo) {
  const f = plan.foot;
  pen.save();
  pen.globalAlpha = 0.85;
  pen.textBaseline = 'middle';
  pen.textAlign = 'left';
  pen.fillStyle = t.onAccent;
  pen.font = `600 ${f.size}px ${t.font}`;
  const gap = f.size * 0.4;
  const textW = pen.measureText(STR.brand).width;
  const iconW = logo ? f.icon + gap : 0;
  let x = f.x - (iconW + textW) / 2;
  if (logo) {
    pen.drawImage(logo, x, f.y - f.icon / 2, f.icon, f.icon);
    x += iconW;
  }
  pen.fillText(STR.brand, x, f.y);
  pen.restore();
}

function drawStrip(pen, plan, t, pictures) {
  const { band } = plan;
  pen.save();
  pen.shadowColor = withAlpha(t.ink, 0.45);
  pen.shadowBlur = 24;
  pen.shadowOffsetY = 8;
  pen.fillStyle = t.ink;
  roundRect(pen, band.x, band.y, band.w, band.h, 18);
  pen.fill();
  pen.restore();
  pen.fillStyle = withAlpha(t.paper, 0.92);
  for (const hole of plan.holes) {
    roundRect(pen, hole.x, hole.y, hole.w, hole.h, 4);
    pen.fill();
  }
  plan.photos.forEach((box, i) => drawPhoto(pen, pictures[i], box, plan.radius));
}

function drawCollage(pen, plan, t, pictures) {
  const pad = 16;
  plan.photos.forEach((box, i) => {
    pen.save();
    pen.shadowColor = withAlpha(t.ink, 0.4);
    pen.shadowBlur = 30;
    pen.shadowOffsetY = 10;
    pen.fillStyle = t.paper;
    roundRect(pen, box.x, box.y, box.w, box.h, plan.radius);
    pen.fill();
    pen.restore();
    drawPhoto(pen, pictures[i], { x: box.x + pad, y: box.y + pad, w: box.w - 2 * pad, h: box.h - 2 * pad }, 12);
  });
}

function readDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function todayLabel() {
  return new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

// Draws the keepsake (film strip or collage of the photos, the party card, the credit) and resolves a picture Blob.
// By default it wears the page's theme and today's date. For a party seen from elsewhere (My Passport) pass
// tokensFrom (an element painted with the party's theme), theme and style (for the logo) and date (its date label).
export async function renderKeepsake({ photos, layout = LAYOUTS.strip, title, caption = '', date = '', type = MIME.jpeg, tokensFrom, theme, style }) {
  const t = readTokens(tokensFrom);
  const look = Number.isInteger(theme) ? { theme, style } : {};
  try {
    await document.fonts?.load(FONT_SPEC);
  } catch {
    // Falls back to the next font in --display.
  }
  const logoUrl = new URL('../../icons/icon-512.png', import.meta.url).href;
  const [pictures, logo] = await Promise.all([
    Promise.all(photos.map(loadImage)),
    loadImage(logoUrl).catch(() => null),
  ]);
  const plan = keepsakeLayout(layout, pictures.length);
  const board = canvas();
  board.width = plan.width;
  board.height = plan.height;
  const pen = board.getContext('2d');
  drawBackground(pen, plan, t, layout);
  if (layout === LAYOUTS.collage) drawCollage(pen, plan, t, pictures);
  else drawStrip(pen, plan, t, pictures);
  await drawCard(pen, plan, t, { title, caption, date: date || todayLabel(), look });
  drawFooter(pen, plan, t, logo);
  const blob = await new Promise((resolve, reject) => {
    board.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), type, OUTPUT_QUALITY);
  });
  return blob;
}

// One sharer per play screen: it owns the print sheet and the app-open timer.
export function createSharer({ root, signal, isDisposed }) {
  let printBox = null;
  let appTimer = 0;

  function dispose() {
    clearTimeout(appTimer);
    printBox?.remove();
  }

  // Opens the save dialog and returns it. onLayout(id) when the layout toggle changes; onSaved() after a save or share.
  function openSave({ photos, layout, title, caption, onLayout, onSaved }) {
      let file = null;
      let url = '';
      let job = 0;
      const picture = img({ class: 'photobooth-keepsake', alt: STR.keepsakeAlt });
      const frame = div('photobooth-preview');
      const status = p('photobooth-msg muted', STR.drawing);
      frame.append(picture, status);
      const go = labeledButton(iconId.download, STR.saveImage, 'primary photobooth-save game-focus');
      go.title = STR.saveImageTitle;
      const printBtn = labeledButton(iconId.print, STR.print, 'photobooth-save game-focus');
      const coarse = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;
      const appButtons = appsFor(coarse).map((id) => {
        const b = labeledButton(STR.appIcons[id], span('tile-name', STR.apps[id]), 'tile photobooth-app game-focus');
        b.setAttribute('aria-label', STR.shareTo(STR.apps[id]));
        b.addEventListener(evt.click, () => onApp(id));
        return b;
      });
      const share = div('photobooth-share');
      share.append(...appButtons);
      const actions = div('photobooth-actions');
      actions.append(go, printBtn);
      const pngs = new Map();
      const toggle = choiceToggle([
        { id: LAYOUTS.strip, label: STR.strip },
        { id: LAYOUTS.collage, label: STR.collage },
      ], layout, (id) => {
        layout = id;
        onLayout(id);
        draw();
      });
      const modal = openModal(STR.saveTitle, modalRow(STR.layoutLabel, toggle), modalRow(null, frame), modalRow(STR.shareLabel, share), modalRow(null, actions));

      function setReady(ready) {
        for (const b of [go, printBtn, ...appButtons]) b.disabled = !ready;
      }

      function pngFor(kind) {
        if (!pngs.has(kind)) {
          const made = renderKeepsake({ photos, layout: kind, title, caption, type: MIME.png });
          made.catch(() => pngs.delete(kind));
          pngs.set(kind, made);
        }
        return pngs.get(kind);
      }

      async function draw() {
        const mine = ++job;
        file = null;
        setReady(false);
        status.hidden = false;
        status.textContent = STR.drawing;
        frame.classList.add(cls.loading);
        try {
          const blob = await renderKeepsake({ photos, layout, title, caption });
          if (mine !== job || isDisposed()) return;
          const kind = layout === LAYOUTS.collage ? STR.fileCollage : STR.fileStrip;
          const name = `${safeFileName(`${title} ${kind} ${dateStamp(new Date())}`) || 'photos'}.jpg`;
          file = new File([blob], name, { type: blob.type || 'image/jpeg' });
          if (url) URL.revokeObjectURL(url);
          url = URL.createObjectURL(blob);
          picture.src = url;
          status.hidden = true;
          setReady(true);
        } catch {
          if (mine === job) status.textContent = STR.failed;
        }
        frame.classList.remove(cls.loading);
      }

      async function shareOrSave(hint) {
        if (!file) return;
        if (navigator.canShare?.({ files: [file] })) {
          if (hint) toast(hint);
          try {
            await navigator.share({ files: [file], title });
            onSaved();
            celebrate();
            return;
          } catch (err) {
            if (err?.name === 'AbortError') return;
          }
        }
        await saveFile(file, title);
        onSaved();
        celebrate();
        toast(STR.saved);
      }

      function openApp(link) {
        try {
          if (link.web) {
            if (!window.open(link.url, '_blank', 'noopener')) window.location.href = link.url;
          } else {
            window.location.href = link.url;
          }
        } catch {
          // The toast already tells the guest what to do.
        }
        if (!link.fallback) return;
        clearTimeout(appTimer);
        appTimer = setTimeout(() => {
          if (isDisposed() || document.hidden) return;
          try {
            window.open(link.fallback, '_blank', 'noopener');
          } catch {
            // Pop-up blocked; the picture is still on the clipboard.
          }
        }, APP_WAIT_MS);
      }

      // The clipboard write must start inside the tap, with a promise for the picture (Safari).
      async function onApp(id) {
        if (!file) return;
        const link = appLink(id, title);
        const name = STR.apps[id];
        let copied = false;
        try {
          if (navigator.clipboard?.write && globalThis.ClipboardItem) {
            const pending = navigator.clipboard.write([new ClipboardItem({ [MIME.png]: pngFor(layout) })]);
            await pending;
            copied = true;
          }
        } catch {
          copied = false;
        }
        if (isDisposed()) return;
        if (!copied) {
          await shareOrSave(STR.chooseApp(name));
          return;
        }
        toast(STR.copiedFor(name));
        openApp(link);
      }

      function clearPrint() {
        printBox?.remove();
        printBox = null;
      }

      const onPrint = async () => {
        if (!file) return;
        let src;
        try {
          src = await readDataUrl(file);
        } catch {
          toast(STR.failed);
          return;
        }
        if (isDisposed()) return;
        modal.close();
        clearPrint();
        const pic = img({ src, alt: STR.keepsakeAlt });
        printBox = div('photobooth-print');
        printBox.append(pic);
        root.append(printBox);
        try {
          await pic.decode();
        } catch {
          // Printing still works once the picture has loaded.
        }
        if (isDisposed()) return;
        window.addEventListener(EVENT_AFTERPRINT, clearPrint, { signal, once: true });
        try {
          window.print();
        } catch {
          clearPrint();
        }
      };

      go.addEventListener(evt.click, () => shareOrSave(''));
      printBtn.addEventListener(evt.click, onPrint);
      modal.addEventListener(evt.close, () => {
        job++;
        if (url) URL.revokeObjectURL(url);
      });
      draw();
    return modal;
  }

  return { openSave, dispose };
}
