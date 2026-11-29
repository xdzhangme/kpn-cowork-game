// Shared "My book" view: a filterable list of favourited and rated use cases plus the
// share action bar (Create share image / Export CSV / Copy summary / Clear book).
// Both the pixel game overlay and the kpn-doc library section build on this; `L(key)`
// supplies the strings and `theme` selects the class vocabulary.
import { bookEntries, bookCsv, bookSummary, clearBook, downloadBookCsv, downloadText, toggleFavourite, ratingSummary } from './favfeedback.js';
import { bookImageBlob } from './share-image.js';
import { openFeedbackDialog, starsNode } from './feedback-dialog.js';

const FILTERS = ['all', 'fav', 'rated'];

function h(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text != null) n.textContent = text;
  return n;
}

let toastTimer = 0;
export function toast(msg) {
  let n = document.getElementById('book-toast');
  if (!n) {
    n = h('div', 'book-toast');
    n.id = 'book-toast';
    n.setAttribute('role', 'status');
    document.body.appendChild(n);
  }
  n.textContent = msg;
  n.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => n.classList.remove('is-on'), 2200);
}

const stampName = (ext) => `cowork-my-book-${new Date().toISOString().slice(0, 10)}.${ext}`;

// Copies text; returns true on success. Falls back to a .txt download when the clipboard
// is unavailable (e.g. insecure context or file:// in some browsers).
export async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fall through */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand && document.execCommand('copy');
    ta.remove();
    if (ok) return true;
  } catch { /* fall through */ }
  downloadText(stampName('txt'), text, 'text/plain');
  return false;
}

async function copyImage(blob) {
  try {
    if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      return true;
    }
  } catch { /* unsupported */ }
  return false;
}

function downloadBlob(name, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Builds the view. Options:
 *  useCases, L(key, vars) -> string, theme: 'px' | 'doc',
 *  onPlay(entry), confirm(message) -> Promise<boolean>, filter (initial), onFilter(filter).
 * Returns { node, refresh(), setFilter(f) }.
 */
export function buildBookView({ useCases, L: rawL, theme = 'px', onPlay, confirm, filter = 'all', onFilter }) {
  // Game i18n `t(key)` has no interpolation; the library `tr(key, vars)` does. Handle both.
  const L = (key, vars = {}) => String(rawL(key, vars)).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  const btnBase = theme === 'px' ? 'px-btn px-btn--small' : 'btn secondary small';
  const root = h('div', `book book--${theme}`);
  let current = FILTERS.includes(filter) ? filter : 'all';

  // summary line
  const summary = h('p', 'book-summary');
  root.appendChild(summary);

  // filter segment
  const seg = h('div', 'book-seg');
  seg.setAttribute('role', 'tablist');
  const segBtns = {};
  FILTERS.forEach((f) => {
    const b = h('button', 'book-seg-btn');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.dataset.filter = f;
    b.addEventListener('click', () => setFilter(f));
    segBtns[f] = b;
    seg.appendChild(b);
  });
  root.appendChild(seg);

  const list = h('ul', 'book-list');
  list.setAttribute('aria-live', 'polite');
  root.appendChild(list);

  const empty = h('p', `book-empty ${theme === 'px' ? 'placeholder' : 'muted'}`);
  root.appendChild(empty);

  // action bar
  const bar = h('div', 'share-bar');
  bar.setAttribute('aria-label', L('book.actions'));
  const mk = (cls, icon, key, handler) => {
    const b = h('button', `pill ${cls}`.trim());
    b.type = 'button';
    b.appendChild(h('span', 'pill-ico', icon));
    b.appendChild(h('span', 'pill-label', L(key)));
    b.dataset.action = key.split('.').pop();
    b.addEventListener('click', handler);
    return b;
  };
  const row1 = h('div', 'share-row');
  const row2 = h('div', 'share-row');
  row1.appendChild(mk('pill--primary', '🖼', 'book.shareImage', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const blob = await bookImageBlob(useCases);
      if (!blob) throw new Error('no blob');
      downloadBlob(stampName('png'), blob);
      const copied = await copyImage(blob);
      toast(L(copied ? 'book.imageCopied' : 'book.imageSaved'));
    } catch {
      toast(L('book.failed'));
    } finally {
      btn.disabled = false;
    }
  }));
  row1.appendChild(mk('', '⬇', 'book.exportCsv', () => { downloadBookCsv(useCases); toast(L('book.csvSaved')); }));
  row1.appendChild(mk('', '📋', 'book.copySummary', async () => {
    const ok = await copyText(bookSummary(useCases));
    toast(L(ok ? 'book.copied' : 'book.copyFallback'));
  }));
  row2.appendChild(mk('pill--danger', '', 'book.clear', async () => {
    const ok = confirm ? await confirm(L('book.clearConfirm')) : window.confirm(L('book.clearConfirm'));
    if (!ok) return;
    clearBook();
    toast(L('book.cleared'));
  }));
  bar.appendChild(row1);
  bar.appendChild(row2);
  root.appendChild(bar);

  function buildCard(e) {
    const li = h('li', 'book-card');
    li.dataset.id = e.id;
    const head = h('div', 'book-card-head');
    head.appendChild(h('span', 'book-id', e.id));
    head.appendChild(h('span', 'book-dept', e.department));
    if (e.favourite) head.appendChild(h('span', 'book-fav-mark', '♥'));
    li.appendChild(head);
    li.appendChild(h('h4', 'book-title', e.title));
    const meta = h('div', 'book-meta');
    if (e.stars > 0) {
      const r = h('span', 'book-rating');
      r.appendChild(starsNode(e.stars, 'fb-rating'));
      r.appendChild(h('span', 'book-rating-n', `${e.stars}/5`));
      if (e.date) r.appendChild(h('span', 'book-date', e.date.slice(0, 10)));
      meta.appendChild(r);
    } else {
      meta.appendChild(h('span', 'book-unrated', L('book.notRated')));
    }
    li.appendChild(meta);
    if (e.comment) li.appendChild(h('blockquote', 'book-comment', e.comment));
    const actions = h('div', 'book-card-actions');
    const play = h('button', `${btnBase} book-play`, L('book.play'));
    play.type = 'button';
    play.addEventListener('click', () => onPlay?.(e));
    actions.appendChild(play);
    const rate = h('button', `${btnBase} book-rate`, L(e.stars > 0 ? 'book.rateAgain' : 'book.rate'));
    rate.type = 'button';
    rate.addEventListener('click', () => openFeedbackDialog(e.uc, { onDone: refresh }));
    actions.appendChild(rate);
    const fav = h('button', `${btnBase} book-unfav`, L(e.favourite ? 'book.unfavourite' : 'book.favourite'));
    fav.type = 'button';
    fav.addEventListener('click', () => toggleFavourite(e.id));
    actions.appendChild(fav);
    li.appendChild(actions);
    return li;
  }

  function refresh() {
    const all = bookEntries(useCases);
    const favN = all.filter((e) => e.favourite).length;
    const ratedN = all.filter((e) => e.stars > 0).length;
    const { avg } = ratingSummary();
    summary.textContent = L('book.summary', { fav: favN, rated: ratedN, avg: ratedN ? avg : '–' });
    const counts = { all: all.length, fav: favN, rated: ratedN };
    FILTERS.forEach((f) => {
      segBtns[f].textContent = `${L(`book.filter.${f}`)} (${counts[f]})`;
      segBtns[f].setAttribute('aria-selected', String(f === current));
      segBtns[f].classList.toggle('is-on', f === current);
    });
    const entries = bookEntries(useCases, current);
    list.replaceChildren(...entries.map(buildCard));
    empty.textContent = all.length ? L('book.emptyFilter') : L('book.empty');
    empty.hidden = entries.length > 0;
    const hasAny = all.length > 0;
    bar.querySelectorAll('.pill').forEach((b) => { b.disabled = !hasAny; });
  }

  function setFilter(f) {
    current = FILTERS.includes(f) ? f : 'all';
    onFilter?.(current);
    refresh();
  }

  refresh();
  return { node: root, refresh, setFilter };
}
