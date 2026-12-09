import { textarea } from '../core/dom.js';
import { openModal } from './modal.js';
import { modalRow } from './rows.js';
import { toast } from './toast.js';
import { strings } from '../strings.js';

// When the clipboard is refused, show the text selected so it can still be copied by hand.
function showText(text) {
  const box = textarea({ class: 'field', readonly: '', rows: '5', 'aria-label': strings.copyByHand });
  box.value = text;
  openModal(strings.copyByHand, modalRow(null, box));
  box.focus();
  box.select();
}

export async function copyText(text, done = strings.linkCopied) {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
    return true;
  } catch {
    showText(text);
    return false;
  }
}

// Share sheet with plain text (e.g. into Notes or an email); falls back to copying it.
export async function shareText(title, text, done = strings.copied) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text });
    } catch (err) {
      if (err.name !== 'AbortError') toast(strings.couldNotShare);
    }
    return;
  }
  await copyText(text, done);
}

export async function shareLink(title, url) {
  if (navigator.share) {
    try {
      await navigator.share({ title, url });
    } catch (err) {
      if (err.name !== 'AbortError') toast(strings.couldNotShare);
    }
    return;
  }
  await copyText(url);
}
