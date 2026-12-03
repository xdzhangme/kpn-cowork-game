// "Cowork task generator" page tab: the web-side entry to the generator.
// Hard baseline is the approved .kpn-doc landing-page system (tokens, Segoe UI, skip link,
// focus rings, heading hierarchy, doc-strings EN/NL); on top of it a kpn.com-inspired
// layout: full-bleed green hero, overlapping white form card, pill chips, lime primary button.
// The in-game room opens the pixel dialog instead (see generator-ui.js).
import { el, tr } from './doc-i18n.js';
import { onLangChange } from './i18n.js';
import { buildGeneratorForm, OPEN_GENERATOR } from './generator-ui.js';

export function initGeneratorPane(root, { showTab } = {}) {
  if (!root) return null;

  const hero = el('header', { class: 'gen-hero' });
  const heroInner = el('div', { class: 'gen-hero-inner' });
  const eyebrow = el('p', { class: 'gen-eyebrow' });
  const h1 = el('h1', { class: 'gen-h1' });
  const lead = el('p', { class: 'gen-hero-lead' });
  const sticker = el('span', { class: 'gen-sticker' });
  heroInner.append(eyebrow, h1, lead, sticker);
  hero.append(heroInner);

  const body = el('div', { class: 'gen-body' });
  const card = el('section', { class: 'gen-form-card', 'aria-labelledby': 'gen-form-title' });
  const formTitle = el('h2', { class: 'gen-form-title', id: 'gen-form-title' });
  const formHint = el('p', { class: 'gen-form-hint' });
  card.append(formTitle, formHint);

  const gen = buildGeneratorForm({ theme: 'doc' });
  const formEl = gen.node.querySelector('form');
  if (formEl) formEl.id = 'gen-form';
  card.append(gen.node);
  body.append(card);
  root.append(hero, body);

  const paint = () => {
    eyebrow.textContent = tr('gen.page.eyebrow');
    h1.textContent = tr('gen.page.title');
    lead.textContent = tr('gen.page.lead');
    sticker.textContent = tr('gen.page.sticker');
    formTitle.textContent = tr('gen.page.formTitle');
    formHint.textContent = tr('gen.page.formHint');
  };
  paint();
  onLangChange(paint);

  // Library tile / My book "Play" on a custom task → switch to this tab and (re)generate.
  window.addEventListener(OPEN_GENERATOR, (e) => {
    if (e.detail?.where !== 'tab') return;
    if (typeof showTab === 'function') showTab('generator');
    else document.getElementById('tab-generator')?.click();
    const prefill = e.detail?.prefill;
    if (prefill) gen.setInput(prefill, { generate: true });
    requestAnimationFrame(() => {
      const target = prefill ? root.querySelector('.gen-result') : root.querySelector('textarea');
      if (prefill) target?.scrollIntoView({ block: 'start' });
      else target?.focus({ preventScroll: true });
    });
  });

  return { setInput: gen.setInput, refresh: gen.refresh };
}
