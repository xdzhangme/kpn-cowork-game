// Favourites and per-case feedback, persisted in localStorage next to progress.js.
// - favourites: array of use case ids.
// - feedback: { [useCaseId]: { stars: 1-5 | 0, comment, date (ISO), lang, skipped? } }
//   stars 0 + skipped:true records "skip for now" so the dialog does not nag again.
// Exports (Markdown / JSON / CSV) are built from the KPN records for the current language.
import { getLang, t } from './i18n.js';
import { storage } from './storage.js';
import { shortCopy, text } from './usecases.js';

export const FAV_KEY = 'favourites';
export const FEEDBACK_KEY = 'feedback';
export const FAV_CHANGE = 'favourites-change';
export const FEEDBACK_CHANGE = 'feedback-change';

const read = (key, fallback) => storage.getJSON(key, fallback);
const write = (key, value) => storage.setJSON(key, value);

const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));

// ---- favourites ----
const favs = () => {
  const v = read(FAV_KEY, []);
  return Array.isArray(v) ? v.filter((id) => typeof id === 'string') : [];
};

export const favouriteIds = () => [...favs()];
export const isFavourite = (id) => favs().includes(id);
export const favouriteCount = () => favs().length;

// Toggles a favourite; returns the new state.
export function toggleFavourite(id) {
  const current = favs();
  const on = !current.includes(id);
  write(FAV_KEY, on ? [...current, id] : current.filter((x) => x !== id));
  emit(FAV_CHANGE, { useCaseId: id, favourite: on });
  return on;
}

export function onFavouritesChange(fn) {
  window.addEventListener(FAV_CHANGE, (e) => fn(e.detail));
}

// Heart toggle for a use case; all hearts repaint from one favourites listener (see below).
function paintHeart(b) {
  const on = isFavourite(b.dataset.uc);
  b.classList.toggle('is-on', on);
  b.setAttribute('aria-pressed', String(on));
  b.setAttribute('aria-label', t(on ? 'fav.remove' : 'fav.add'));
  b.title = b.getAttribute('aria-label');
  b.textContent = on ? '♥' : '♡';
}

export function heartButton(id, className = 'px-btn fav-btn') {
  const b = document.createElement('button');
  b.className = className;
  b.type = 'button';
  b.dataset.uc = id;
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleFavourite(id);
  });
  paintHeart(b);
  return b;
}
export function repaintHearts() {
  document.querySelectorAll('.fav-btn[data-uc]').forEach(paintHeart);
}
window.addEventListener(FAV_CHANGE, repaintHearts);

// ---- feedback ----
const fb = () => {
  const v = read(FEEDBACK_KEY, {});
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
};

export const getFeedback = (id) => fb()[id] ?? null;
// Rated means a star value was submitted (skips do not count).
export const hasRating = (id) => (fb()[id]?.stars ?? 0) > 0;
// Whether the completion dialog should be shown for this case.
export const feedbackPending = (id) => !fb()[id];

export function setFeedback(id, { stars, comment = '' }) {
  const all = fb();
  all[id] = { stars: Number(stars) || 0, comment: String(comment ?? '').trim(), date: new Date().toISOString(), lang: getLang() };
  write(FEEDBACK_KEY, all);
  emit(FEEDBACK_CHANGE, { useCaseId: id, feedback: all[id] });
  return all[id];
}

export function skipFeedback(id) {
  const all = fb();
  if (all[id]?.stars > 0) return;
  all[id] = { stars: 0, comment: '', date: new Date().toISOString(), lang: getLang(), skipped: true };
  write(FEEDBACK_KEY, all);
  emit(FEEDBACK_CHANGE, { useCaseId: id, feedback: all[id] });
}

// All submitted ratings as [{ id, stars, comment, date, lang }], newest last.
export const feedbackList = () => Object.entries(fb())
  .filter(([, f]) => f && f.stars > 0)
  .map(([id, f]) => ({ id, ...f }))
  .sort((a, b) => a.date.localeCompare(b.date));

export const ratedCount = () => feedbackList().length;

export function onFeedbackChange(fn) {
  window.addEventListener(FEEDBACK_CHANGE, (e) => fn(e.detail));
}

// ---- exports ----
const byId = (useCases) => new Map(useCases.map((u) => [u.id, u]));

function promptOf(uc) {
  const p = text(uc).prompt ?? {};
  return [p.outcome, p.inputs, p.doneWhen, p.constraints, p.approval].filter(Boolean).join('\n\n');
}

const deptName = (uc) => text(uc).department || 'General';

// Markdown export of all favourited cases (empty string when none).
export function favouritesMarkdown(useCases) {
  const map = byId(useCases);
  const picked = favs().map((id) => map.get(id)).filter(Boolean);
  if (!picked.length) return '';
  const lines = [`# My favourite Cowork use cases`, '', `Exported ${new Date().toISOString().slice(0, 10)} · ${picked.length} case(s) · language: ${getLang()}`, ''];
  picked.forEach((uc) => {
    const d = text(uc);
    const s = shortCopy(uc);
    const roles = d.applicability?.allRoles ? 'All roles' : (d.roles ?? []).join(', ');
    lines.push(`## ${uc.id} · ${d.title}`, '',
      `- **Department:** ${deptName(uc)}`,
      `- **Role:** ${roles || '-'}`,
      `- **Tools:** ${(uc.capabilities ?? []).join(', ') || '-'}`,
      `- **Goal:** ${s.goal || d.hook || ''}`,
      `- **Situation:** ${s.scene || d.situation || ''}`, '',
      '### Cowork prompt', '', '```text', promptOf(uc), '```', '',
      '### Done when', '', ...(Array.isArray(s.done) && s.done.length ? s.done.map((x) => `- ${x}`) : [d.prompt?.doneWhen ?? '-']), '');
  });
  return lines.join('\n');
}

// JSON export of the same cases (array of plain objects).
export function favouritesJson(useCases) {
  const map = byId(useCases);
  const picked = favs().map((id) => map.get(id)).filter(Boolean);
  return JSON.stringify(picked.map((uc) => {
    const d = text(uc);
    const s = shortCopy(uc);
    return {
      id: uc.id, title: d.title, department: deptName(uc), roles: d.roles ?? [], tools: uc.capabilities ?? [],
      goal: s.goal ?? d.hook ?? '', situation: s.scene ?? d.situation ?? '', prompt: promptOf(uc), doneWhen: d.prompt?.doneWhen ?? '',
    };
  }), null, 2);
}

const csvCell = (v) => {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// CSV of all submitted ratings; header only when nothing is rated. BOM so Excel reads UTF-8.
export function feedbackCsv(useCases) {
  const map = byId(useCases);
  const rows = [['id', 'title', 'department', 'stars', 'comment', 'date', 'lang']];
  feedbackList().forEach((f) => {
    const uc = map.get(f.id);
    rows.push([f.id, uc ? text(uc).title : '', uc ? deptName(uc) : '', f.stars, f.comment, f.date, f.lang]);
  });
  return `\uFEFF${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

export function downloadText(filename, content, mime = 'text/plain') {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const stamp = () => new Date().toISOString().slice(0, 10);
export const downloadFavouritesMd = (useCases) => downloadText(`cowork-favourites-${stamp()}.md`, favouritesMarkdown(useCases), 'text/markdown');
export const downloadFavouritesJson = (useCases) => downloadText(`cowork-favourites-${stamp()}.json`, favouritesJson(useCases), 'application/json');
export const downloadFeedbackCsv = (useCases) => downloadText(`cowork-feedback-${stamp()}.csv`, feedbackCsv(useCases), 'text/csv');

// ---- custom tasks from the Cowork task generator ----
// { [id]: { id: 'custom-<ts>', title, department, archetype, input, date, lang } }; saving one also favourites it.
export const CUSTOM_KEY = 'customTasks';
const customs = () => {
  const v = read(CUSTOM_KEY, {});
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
};
export const customTasks = () => Object.values(customs());
export const getCustomTask = (id) => customs()[id] ?? null;
export const isCustomId = (id) => typeof id === 'string' && id.startsWith('custom-');

export function saveCustomTask({ title, department = '', archetype = '', input = {} }) {
  const all = customs();
  const id = `custom-${Date.now().toString(36)}`;
  all[id] = { id, title: String(title ?? '').trim().slice(0, 140), department, archetype, input, date: new Date().toISOString(), lang: getLang() };
  write(CUSTOM_KEY, all);
  if (!favs().includes(id)) toggleFavourite(id);
  return all[id];
}

export function removeCustomTask(id) {
  const all = customs();
  if (!all[id]) return;
  delete all[id];
  write(CUSTOM_KEY, all);
  if (favs().includes(id)) toggleFavourite(id);
}
// Unfavouriting a custom task forgets it entirely (it has no other home).
window.addEventListener(FAV_CHANGE, (e) => {
  if (e.detail?.useCaseId && isCustomId(e.detail.useCaseId) && !e.detail.favourite) removeCustomTask(e.detail.useCaseId);
});

// ---- "My book": favourites and ratings as one browsable list ----

// Removes every favourite, rating and custom task (after the caller confirmed).
export function clearBook() {
  write(FAV_KEY, []);
  write(FEEDBACK_KEY, {});
  write(CUSTOM_KEY, {});
  emit(FAV_CHANGE, { useCaseId: null, favourite: false, cleared: true });
  emit(FEEDBACK_CHANGE, { useCaseId: null, feedback: null, cleared: true });
}

export const bookCount = () => new Set([...favs(), ...feedbackList().map((f) => f.id)]).size;

/**
 * One entry per case that is favourited or rated:
 * { id, uc, title, department, roles, tools, favourite, stars, comment, date, lang }.
 * Custom tasks saved from the generator appear with uc: null and custom: { archetype, input }.
 * Favourites come first in the order they were added, then other rated cases, newest first.
 */
export function bookEntries(useCases, filter = 'all') {
  const map = byId(useCases);
  const ratings = fb();
  const ids = [...favs()];
  feedbackList().slice().reverse().forEach((f) => { if (!ids.includes(f.id)) ids.push(f.id); });
  const entries = ids.map((id) => {
    const uc = map.get(id);
    const f = ratings[id]?.stars > 0 ? ratings[id] : null;
    if (!uc) {
      const c = getCustomTask(id);
      if (!c) return null;
      return {
        id, uc: null, custom: c, title: c.title, department: c.department || t('gen.custom'), roles: [], tools: [],
        favourite: true, stars: f?.stars ?? 0, comment: f?.comment ?? '', date: f?.date ?? c.date, lang: f?.lang ?? c.lang,
      };
    }
    const d = text(uc);
    return {
      id, uc, title: d.title, department: deptName(uc), roles: d.roles ?? [], tools: uc.capabilities ?? [],
      favourite: favs().includes(id), stars: f?.stars ?? 0, comment: f?.comment ?? '', date: f?.date ?? '', lang: f?.lang ?? '',
    };
  }).filter(Boolean);
  if (filter === 'fav') return entries.filter((e) => e.favourite);
  if (filter === 'rated') return entries.filter((e) => e.stars > 0);
  return entries;
}

// Average of all submitted ratings, 0 when none.
export function ratingSummary() {
  const list = feedbackList();
  const avg = list.length ? list.reduce((s, f) => s + f.stars, 0) / list.length : 0;
  return { count: list.length, avg: Math.round(avg * 10) / 10 };
}

// One CSV with favourites and feedback together. BOM so Excel reads UTF-8.
export function bookCsv(useCases) {
  const rows = [['id', 'title', 'department', 'favourite', 'stars', 'comment', 'date', 'lang']];
  bookEntries(useCases).forEach((e) => rows.push([e.id, e.title, e.department, e.favourite ? 'yes' : 'no', e.stars || '', e.comment, e.date, e.lang]));
  return `\uFEFF${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;
}
export const downloadBookCsv = (useCases) => downloadText(`cowork-my-book-${stamp()}.csv`, bookCsv(useCases), 'text/csv');

// Plain-text summary for the clipboard: header, favourites, ratings with stars and comments.
export function bookSummary(useCases) {
  const entries = bookEntries(useCases);
  const favsList = entries.filter((e) => e.favourite);
  const rated = entries.filter((e) => e.stars > 0);
  const { count, avg } = ratingSummary();
  const starText = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
  const lines = [t('book.shareTitle'), `${stamp()} · ${favsList.length} ${t(favsList.length === 1 ? 'fav.countOne' : 'fav.count')} · ${count} ${t(count === 1 ? 'fb.ratedOne' : 'fb.rated')}${count ? ` · ${t('book.avg')} ${avg}/5` : ''}`, ''];
  lines.push(`${t('fav.title')}:`);
  if (favsList.length) favsList.forEach((e) => lines.push(`- ${e.id} · ${e.title} (${e.department})`));
  else lines.push(`- ${t('book.noneShort')}`);
  lines.push('', `${t('fb.panelTitle')}:`);
  if (rated.length) rated.forEach((e) => lines.push(`- ${starText(e.stars)} ${e.id} · ${e.title}${e.comment ? ` — "${e.comment}"` : ''}`));
  else lines.push(`- ${t('book.noneShort')}`);
  return lines.join('\n');
}
