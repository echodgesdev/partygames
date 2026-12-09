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
