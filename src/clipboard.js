// Shared clipboard helper: `copyText` only reports success when a write really happened.
// Order: async Clipboard API -> execCommand('copy') on a hidden textarea -> a visible fallback
// panel with the text pre-selected so the user can press Ctrl+C / Cmd+C themselves. The fallback
// is what sandboxed iframes (opaque origin, no clipboard permission) and file:// pages end up with.
import './styles/clipboard.css';
import { getLang } from './i18n.js';

const STR = {
  en: { hint: 'Press Ctrl+C / \u2318C to copy', close: 'Close', label: 'Copy text manually' },
  nl: { hint: 'Druk op Ctrl+C / \u2318C om te kopi\u00ebren', close: 'Sluiten', label: 'Tekst handmatig kopi\u00ebren' },
};
const s = () => STR[getLang()] ?? STR.en;

let panel = null;
let unbind = null;

async function viaClipboardApi(text) {
  if (!navigator.clipboard?.writeText) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function viaExecCommand(text) {
  if (typeof document.execCommand !== 'function') return false;
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.setAttribute('aria-hidden', 'true');
  ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none';
  document.body.appendChild(ta);
  let ok = false;
  try {
    ta.focus({ preventScroll: true });
    ta.select();
    ta.setSelectionRange(0, text.length);
    ok = document.execCommand('copy') === true;
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

export function copyFallbackOpen() {
  return !!panel && panel.isConnected;
}

export function closeCopyFallback() {
  if (unbind) unbind();
  unbind = null;
  if (panel) panel.remove();
  panel = null;
}

function selectAll(ta) {
  ta.focus({ preventScroll: true });
  ta.select();
  try { ta.setSelectionRange(0, ta.value.length); } catch { /* not selectable */ }
}

function position(box, anchor) {
  if (!anchor?.getBoundingClientRect) return;
  const r = anchor.getBoundingClientRect();
  if (!r.width && !r.height) return;
  const w = Math.min(520, window.innerWidth - 24);
  const left = Math.max(12, Math.min(r.left, window.innerWidth - w - 12));
  box.style.left = `${left}px`;
  box.style.transform = 'none';
  // Prefer below the anchor; above it when there is more room there.
  const below = window.innerHeight - r.bottom;
  if (below >= 220 || below >= r.top) {
    box.style.top = `${Math.round(r.bottom + 8)}px`;
    box.style.bottom = 'auto';
  } else {
    box.style.bottom = `${Math.round(window.innerHeight - r.top + 8)}px`;
    box.style.top = 'auto';
  }
}

// A modal <dialog> sits in the top layer and makes the rest of the document inert, so the panel
// must live inside it to be visible and focusable; otherwise it goes on <body>.
function mountPoint(anchor) {
  const fromAnchor = anchor?.closest?.('dialog[open]');
  if (fromAnchor) return fromAnchor;
  const open = [...document.querySelectorAll('dialog[open]')];
  for (let i = open.length - 1; i >= 0; i--) {
    try { if (open[i].matches(':modal')) return open[i]; } catch { return open[i]; }
  }
  return document.body;
}

function showFallback(text, anchor) {
  closeCopyFallback();
  const L = s();
  const box = document.createElement('div');
  box.className = 'copy-fallback';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', L.label);
  const hint = document.createElement('p');
  hint.className = 'copy-fallback-hint';
  hint.textContent = L.hint;
  const ta = document.createElement('textarea');
  ta.className = 'copy-fallback-text';
  ta.readOnly = true;
  ta.value = text;
  ta.rows = Math.min(8, Math.max(3, text.split('\n').length));
  ta.setAttribute('aria-label', L.label);
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'copy-fallback-close';
  close.textContent = L.close;
  box.append(hint, ta, close);
  position(box, anchor);
  mountPoint(anchor).appendChild(box);
  panel = box;

  close.addEventListener('click', closeCopyFallback);
  ta.addEventListener('focus', () => selectAll(ta));
  // Esc closes only the panel (preventDefault keeps a surrounding <dialog> open).
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeCopyFallback(); } };
  const onDown = (e) => { if (panel && !panel.contains(e.target)) closeCopyFallback(); };
  // Capture so the panel sees the events before <dialog> handlers that may cancel them.
  document.addEventListener('keydown', onKey, true);
  // Deferred so the click that triggered the copy does not close the panel immediately.
  const t = setTimeout(() => document.addEventListener('pointerdown', onDown, true), 0);
  unbind = () => {
    clearTimeout(t);
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('pointerdown', onDown, true);
  };
  selectAll(ta);
}

// Copies `text`; resolves true only when the clipboard really received it. When every
// programmatic route fails the fallback panel opens (near `anchor` if given) and false is returned.
// `window.__forceCopyFallback === true` skips the programmatic routes; test-only, used by the
// headless sandbox check to exercise the panel in browsers where execCommand still succeeds.
export async function copyText(text, { anchor } = {}) {
  const value = String(text ?? '');
  if (window.__forceCopyFallback !== true) {
    if (await viaClipboardApi(value)) { closeCopyFallback(); return true; }
    if (viaExecCommand(value)) { closeCopyFallback(); return true; }
  }
  showFallback(value, anchor);
  return false;
}
