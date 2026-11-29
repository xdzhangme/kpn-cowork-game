// Pixel-style feedback dialog: 5-star rating (required) + optional comment, Submit / Skip for now.
// One shared <dialog> is appended lazily; opened from the scenario player (after a case is
// completed) and from the Use Case Library ("Rate"). Strings come from the game i18n table.
import { pick, t } from './i18n.js';
import { getFeedback, setFeedback, skipFeedback } from './favfeedback.js';

const STAR = '★';

function el(tag, className, textContent) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (textContent !== undefined) node.textContent = textContent;
  return node;
}

let dlg = null;
let state = null; // { uc, stars, onDone }

function build() {
  dlg = el('dialog', 'px-dialog px-panel fb-dialog');
  dlg.id = 'feedback-dialog';
  dlg.setAttribute('aria-labelledby', 'fb-title');
  const head = el('header', 'px-dialog-head px-title');
  const title = el('h2', 'px-dialog-title');
  title.id = 'fb-title';
  const x = el('button', 'px-btn px-dialog-x', '×');
  x.type = 'button';
  x.addEventListener('click', () => skip());
  head.append(title, x);
  const body = el('div', 'px-dialog-body fb-body');
  const caseLine = el('p', 'fb-case');
  const question = el('p', 'fb-question');
  const stars = el('div', 'fb-stars');
  stars.setAttribute('role', 'radiogroup');
  for (let i = 1; i <= 5; i += 1) {
    const b = el('button', 'fb-star', STAR);
    b.type = 'button';
    b.dataset.value = String(i);
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', 'false');
    b.tabIndex = i === 1 ? 0 : -1;
    b.addEventListener('click', () => setStars(i));
    b.addEventListener('mouseenter', () => paint(i));
    b.addEventListener('mouseleave', () => paint(state?.stars ?? 0));
    stars.append(b);
  }
  stars.addEventListener('keydown', (e) => {
    const cur = state?.stars || 0;
    let next = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = Math.min(5, cur + 1);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = Math.max(1, cur - 1);
    if (/^[1-5]$/.test(e.key)) next = Number(e.key);
    if (next === null) return;
    e.preventDefault();
    setStars(next);
    stars.querySelector(`[data-value="${next}"]`)?.focus();
  });
  const starLabel = el('p', 'fb-star-label');
  starLabel.setAttribute('aria-live', 'polite');
  const commentLabel = el('label', 'fb-comment-label');
  const comment = el('textarea', 'fb-comment');
  comment.id = 'fb-comment';
  comment.rows = 3;
  comment.maxLength = 1000;
  commentLabel.htmlFor = comment.id;
  const foot = el('div', 'px-dialog-foot');
  const skipBtn = el('button', 'px-btn fb-skip');
  skipBtn.type = 'button';
  skipBtn.addEventListener('click', () => skip());
  const submit = el('button', 'px-btn px-btn--primary fb-submit');
  submit.type = 'button';
  submit.addEventListener('click', () => {
    if (!state || !state.stars) return;
    setFeedback(state.uc.id, { stars: state.stars, comment: comment.value });
    finish('submitted');
  });
  foot.append(skipBtn, submit);
  body.append(caseLine, question, stars, starLabel, commentLabel, comment, foot);
  dlg.append(head, body);
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    skip();
  });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) skip();
  });
  document.body.append(dlg);
  dlg.refs = { title, caseLine, question, stars, starLabel, commentLabel, comment, skipBtn, submit, x };
}

function paint(n) {
  dlg.refs.stars.querySelectorAll('.fb-star').forEach((b) => b.classList.toggle('is-on', Number(b.dataset.value) <= n));
}

function setStars(n) {
  state.stars = n;
  dlg.refs.stars.querySelectorAll('.fb-star').forEach((b) => {
    const on = Number(b.dataset.value) === n;
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
  });
  paint(n);
  dlg.refs.starLabel.textContent = t(`fb.star${n}`);
  dlg.refs.submit.disabled = false;
}

function skip() {
  if (!state) return dlg.close();
  if (!getFeedback(state.uc.id)) skipFeedback(state.uc.id);
  finish('skipped');
}

function finish(result) {
  const done = state?.onDone;
  state = null;
  dlg.close();
  done?.(result);
}

function renderStrings() {
  const r = dlg.refs;
  r.title.textContent = t('fb.title');
  r.question.textContent = t('fb.question');
  r.commentLabel.textContent = t('fb.comment');
  r.comment.placeholder = t('fb.commentHint');
  r.skipBtn.textContent = t('fb.skip');
  r.submit.textContent = t('fb.submit');
  r.x.setAttribute('aria-label', t('fb.skip'));
  r.stars.setAttribute('aria-label', t('fb.question'));
  r.stars.querySelectorAll('.fb-star').forEach((b) => b.setAttribute('aria-label', t(`fb.star${b.dataset.value}`)));
}

/**
 * Opens the feedback dialog for a use case. Pre-fills an existing rating so it can be changed.
 * onDone('submitted' | 'skipped') runs after the dialog closes.
 */
export function openFeedbackDialog(uc, { onDone } = {}) {
  if (!dlg) build();
  renderStrings();
  const existing = getFeedback(uc.id);
  state = { uc, stars: existing?.stars ?? 0, onDone };
  dlg.refs.caseLine.textContent = `${uc.id} · ${pick(uc.title)}`;
  dlg.refs.comment.value = existing?.comment ?? '';
  dlg.refs.stars.querySelectorAll('.fb-star').forEach((b) => {
    b.setAttribute('aria-checked', 'false');
    b.tabIndex = Number(b.dataset.value) === 1 ? 0 : -1;
  });
  paint(0);
  dlg.refs.starLabel.textContent = '';
  dlg.refs.submit.disabled = true;
  if (state.stars) setStars(state.stars);
  if (!dlg.open) dlg.showModal();
  dlg.refs.stars.querySelector(`[data-value="${state.stars || 1}"]`)?.focus();
}

// Renders "★★★★☆" for a rating (0 = none) as a span, used on cards and in the scenario.
export function starsNode(n, className = 'fb-rating') {
  const span = el('span', className);
  span.setAttribute('aria-label', n ? t(`fb.star${n}`) : t('fb.notRated'));
  for (let i = 1; i <= 5; i += 1) span.append(el('span', i <= n ? 'fb-dot is-on' : 'fb-dot', STAR));
  return span;
}
