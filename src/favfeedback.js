// Favourites and per-case feedback, persisted in localStorage next to progress.js.
// - favourites: array of use case ids.
// - feedback: { [useCaseId]: { stars: 1-5 | 0, comment, date (ISO), lang, skipped? } }
//   stars 0 + skipped:true records "skip for now" so the dialog does not nag again.
// Exports (Markdown / JSON / CSV) are built from the KPN records for the current language.
import { getLang, t } from './i18n.js';
import { shortCopy, text } from './usecases.js';

export const FAV_KEY = 'favourites';
export const FEEDBACK_KEY = 'feedback';
export const FAV_CHANGE = 'favourites-change';
export const FEEDBACK_CHANGE = 'feedback-change';

const memory = { [FAV_KEY]: null, [FEEDBACK_KEY]: null };

function read(key, fallback) {
  if (memory[key]) return memory[key];
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    memory[key] = null;
  } catch {
    // Storage unavailable: keep it for this page view only.
    memory[key] = value;
  }
}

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
