import { screenHeader } from '../components/parts.js';
import { classes, div, labeledButton, p, textarea, video } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { extractCode } from '../data/codec.js';
import { applyTheme } from '../data/theme.js';
import { routes } from '../routes.js';

const STR = {
  title: 'Join a party',
  scanLabel: 'Scan the party QR code',
  scan: 'Scan QR code',
  stop: 'Stop scanning',
  starting: 'Starting the camera…',
  aim: 'Point the camera at the party QR code.',
  notParty: 'That QR code is not a party code. Try the one the host showed you.',
  noScanner: 'This browser cannot scan QR codes here. Open your phone\'s camera app, point it at the code and tap the link it shows, or paste the link below.',
  blocked: 'The camera is blocked. Allow camera access for this site in your browser settings, or paste the link below.',
  noCamera: 'No camera was found. Paste the link below instead.',
  pasteLabel: 'Or paste the party link',
  pastePlaceholder: 'https://.../#/p/...',
  join: 'Join',
  notLink: 'That is not a party link. Copy the whole link the host sent and paste it again.',
};

const SCAN_EVERY_MS = 250;

async function makeDetector() {
  const Detector = globalThis.BarcodeDetector;
  if (!Detector) return null;
  try {
    const formats = await Detector.getSupportedFormats();
    return formats.includes('qr_code') ? new Detector({ formats: ['qr_code'] }) : null;
  } catch {
    return null;
  }
}

export function mount(root) {
  let disposed = false;
  let stream = null;
  let timer = 0;
  applyTheme(0);

  const go = (code) => {
    stopCamera();
    location.hash = routes.importCode(code);
  };

  const page = div(classes('page', 'stack', 'join'));

  const view = video({ class: 'join-video', playsinline: '', muted: '', autoplay: '', 'aria-label': STR.scanLabel });
  view.muted = true;
  view.playsInline = true;
  const frame = div('join-frame');
  frame.append(view);
  frame.hidden = true;
  const scanStatus = p('join-status muted');
  const scanBtn = labeledButton(iconId.qrcode, STR.scan, 'primary join-scan');

  const text = textarea({ class: 'field join-paste', rows: 3, placeholder: STR.pastePlaceholder, 'aria-label': STR.pasteLabel, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const pasteError = p('join-status text-danger');
  const joinBtn = labeledButton(iconId.chevronRight, STR.join);

  function say(message, danger = false) {
    scanStatus.textContent = message;
    scanStatus.classList.toggle('text-danger', danger);
    scanStatus.classList.toggle('muted', !danger);
  }

  function stopCamera() {
    clearTimeout(timer);
    timer = 0;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    view.srcObject = null;
    frame.hidden = true;
    scanBtn.lastChild.textContent = STR.scan;
  }

  async function scanLoop(detector) {
    if (disposed || !stream) return;
    try {
      const found = await detector.detect(view);
      for (const hit of found) {
        const code = extractCode(hit.rawValue);
        if (code) {
          go(code);
          return;
        }
        say(STR.notParty, true);
      }
    } catch {
      // The video may not have a frame yet; try again on the next tick.
    }
    if (!disposed && stream) timer = setTimeout(() => scanLoop(detector), SCAN_EVERY_MS);
  }

  async function startCamera() {
    const detector = await makeDetector();
    if (disposed) return;
    if (!detector || !navigator.mediaDevices?.getUserMedia) {
      say(STR.noScanner, true);
      return;
    }
    say(STR.starting);
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    } catch (err) {
      say(err?.name === 'NotFoundError' || err?.name === 'OverconstrainedError' ? STR.noCamera : STR.blocked, true);
      return;
    }
    if (disposed) {
      stopCamera();
      return;
    }
    view.srcObject = stream;
    frame.hidden = false;
    scanBtn.lastChild.textContent = STR.stop;
    view.play().catch(() => {}); // muted inline video may autoplay; scanning retries until frames arrive
    say(STR.aim);
    scanLoop(detector);
  }

  const onScan = () => {
    if (stream) {
      stopCamera();
      say('');
    } else {
      startCamera();
    }
  };

  const submit = () => {
    const code = extractCode(text.value);
    if (!code) {
      pasteError.textContent = STR.notLink;
      return;
    }
    go(code);
  };

  const onKey = (e) => {
    if (e.key !== keys.enter) return;
    e.preventDefault();
    submit();
  };

  scanBtn.addEventListener(evt.click, onScan);
  joinBtn.addEventListener(evt.click, submit);
  text.addEventListener(evt.keydown, onKey);
  text.addEventListener(evt.input, () => { pasteError.textContent = ''; });

  page.append(
    scanBtn,
    frame,
    scanStatus,
    div('section-label', STR.pasteLabel),
    text,
    pasteError,
    joinBtn,
  );
  root.replaceChildren(screenHeader(STR.title, routes.home), page);

  return () => {
    disposed = true;
    stopCamera();
  };
}
