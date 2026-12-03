// Cowork task generator UI: a short form (free-text task first, a few optional choices) that turns the
// player's own task into a Copilot Chat vs Copilot Cowork comparison and a ready-to-paste Cowork
// assignment. Everything is computed locally by generator.js from official Microsoft descriptions.
// Used twice: inside a pixel dialog in the game (theme 'px', opened from the generator room's
// object) and as a section of the Use Case Library (theme 'doc').
import './styles/generator.css';
import { config } from './config.js';
import { getLang, onLangChange, pick, t } from './i18n.js';
import { ARCHETYPES, DEPARTMENTS, GENERAL, INPUTS, OUTPUTS, SOURCES, TRIGGERS, generate } from './generator.js';
import { copyText } from './clipboard.js';
import { isFavourite, onFavouritesChange, saveCustomTask } from './favfeedback.js';
import { OPEN_USE_CASE } from './rules.js';

// Map object id of the generator room's desk; shares the use-case object pipeline like the explainer.
export const GENERATOR_ID = 'cowork-task-generator';
// Dispatch on window with detail { where: 'game' | 'tab', prefill? } to open the generator
// (pixel dialog in the game, or the Cowork task generator page tab).
export const OPEN_GENERATOR = 'open-generator';

const TRIGGER_ORDER = ['ondemand', 'scheduled', 'event'];
// Free text is the primary input; the few structured controls are optional. The approval checkpoint
// is always part of the assignment (Cowork pauses for approval), so it is not a user-facing toggle.
const EMPTY_INPUT = () => ({ task: '', department: '', trigger: 'ondemand', inputs: [], outputs: [], rules: ['approval'] });

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Builds the form + live result. Returns { node, getInput(), setInput(input, { generate }), refresh() }.
 * theme: 'px' (game dialog) or 'doc' (library). The result appears after the first Generate click
 * (or a prefill) and then updates live while fields change.
 */
export function buildGeneratorForm({ theme = 'px', prefill = null } = {}) {
  const btnBase = theme === 'doc' ? 'btn' : 'px-btn';
  const root = el('section', `gen gen--${theme}`);
  const input = EMPTY_INPUT();
  let shown = false;
  let savedId = null; // custom task id once saved to My book for the current result

  // ---- form ----
  const form = el('form', 'gen-form');
  form.noValidate = true;
  const title = el('h2', 'gen-title');
  if (theme === 'doc') title.id = 'lib-generator-title';
  const lead = el('p', 'gen-lead');

  const taskLabel = el('label', 'gen-field');
  const taskSpan = el('span');
  const task = el('textarea');
  task.name = 'task';
  task.required = true;
  task.rows = 3;
  taskLabel.append(taskSpan, task);

  const deptLabel = el('label', 'gen-field');
  const deptSpan = el('span');
  const dept = el('select');
  dept.name = 'department';
  deptLabel.append(deptSpan, dept);

  // Trigger: three segmented radio pills (On-demand / Scheduled / Event-driven).
  const trigSet = el('fieldset', 'gen-field gen-chipset gen-segset');
  trigSet.dataset.name = 'trigger';
  const trigSpan = el('legend', 'gen-legend');
  const trigBox = el('div', 'gen-chips gen-seg');
  trigBox.setAttribute('role', 'radiogroup');
  trigSet.append(trigSpan, trigBox);
  const trigValue = () => trigBox.querySelector('input:checked')?.value ?? 'ondemand';

  const chipSet = (name) => {
    const fs = el('fieldset', 'gen-field gen-chipset');
    fs.dataset.name = name;
    const legend = el('legend', 'gen-legend');
    const box = el('div', 'gen-chips');
    fs.append(legend, box);
    return { fs, legend, box };
  };
  const inputsSet = chipSet('inputs');
  const outputsSet = chipSet('outputs');

  const error = el('p', 'gen-error');
  error.hidden = true;
  const actions = el('div', 'gen-actions');
  const submit = el('button', `${btnBase} gen-submit`);
  submit.type = 'button';
  const clear = el('button', `${btnBase} gen-clear ${theme === 'doc' ? 'secondary' : ''}`.trim());
  clear.type = 'button';
  actions.append(submit, clear);

  // Free text first; the structured controls are optional refinements.
  form.append(taskLabel, deptLabel, outputsSet.fs, trigSet, inputsSet.fs, error, actions);

  // ---- result ----
  const result = el('div', 'gen-result');
  result.hidden = true;
  // The page tab supplies its own hero; the pixel dialog shows title + lead inside the form.
  root.append(...(theme === 'doc' ? [] : [title, lead]), form, result);

  const fillOptions = () => {
    const lang = getLang();
    dept.replaceChildren(new Option(t('gen.department.any'), ''), ...DEPARTMENTS.map((d) => new Option(pick(d.label), d.id)));
    trigBox.replaceChildren();
    TRIGGER_ORDER.forEach((k) => {
      const label = el('label', 'gen-chip gen-seg-btn');
      const rb = el('input');
      rb.type = 'radio';
      rb.name = 'trigger';
      rb.value = k;
      rb.checked = input.trigger === k;
      label.append(rb, el('span', '', pick(TRIGGERS[k].label)));
      trigBox.append(label);
    });
    const chips = (set, dict, order, selected) => {
      set.box.replaceChildren();
      order.forEach((k) => {
        const label = el('label', 'gen-chip');
        const cb = el('input');
        cb.type = 'checkbox';
        cb.value = k;
        cb.checked = selected.includes(k);
        label.append(cb, el('span', '', pick(dict[k].label)));
        set.box.append(label);
      });
    };
    chips(inputsSet, INPUTS, Object.keys(INPUTS), input.inputs);
    chips(outputsSet, OUTPUTS, Object.keys(OUTPUTS), input.outputs);
    dept.value = input.department;
    task.value = input.task;
    root.lang = lang;
  };

  const renderStatic = () => {
    title.textContent = t('gen.title');
    lead.textContent = t('gen.lead');
    taskSpan.replaceChildren(t('gen.task'), el('span', 'gen-req', '*'));
    task.placeholder = t('gen.task.ph');
    deptSpan.textContent = t('gen.department');
    trigSpan.textContent = t('gen.trigger');
    inputsSet.legend.textContent = t('gen.inputs');
    outputsSet.legend.textContent = t('gen.outputs');
    submit.textContent = t('gen.generate');
    clear.textContent = t('gen.clear');
    error.textContent = t('gen.task.required');
  };

  const readForm = () => {
    input.task = task.value.trim();
    input.department = dept.value;
    input.trigger = trigValue();
    const picked = (set) => [...set.box.querySelectorAll('input:checked')].map((c) => c.value);
    input.inputs = picked(inputsSet);
    input.outputs = picked(outputsSet);
    return input;
  };

  const sourceLink = (src) => {
    const a = el('a', '', src.title);
    a.href = src.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  };

  function renderResult() {
    const lang = getLang();
    const out = generate(input, lang);
    const { archetype, comparison, assignment, sources } = out;
    result.replaceChildren();
    result.dataset.archetype = archetype?.id ?? 'none';
    result.append(el('h3', '', t('gen.result.title')));

    if (archetype) {
      const match = el('p', 'gen-match');
      match.append(`${t('gen.result.match')}: `, el('strong', '', pick(archetype.name)), ` — ${pick(archetype.oneLiner)}`);
      result.append(match);
    } else {
      const none = el('div', 'gen-none');
      none.append(el('h4', '', t('gen.result.none.title')), el('p', '', t('gen.result.none.text')), el('p', '', pick(GENERAL.noMatch)));
      const copyAssess = el('button', `${btnBase} gen-copy-assess`, t('gen.result.none.copy'));
      copyAssess.type = 'button';
      copyAssess.addEventListener('click', () => copyWithToast(copyAssess, out.assessPrompt));
      none.append(copyAssess);
      result.append(none);
    }

    // Two-column comparison (rows come from the engine: verbatim FAQ strings + archetype text).
    // Pixel theme: a bordered table. Doc theme: two side-by-side cards (kpn.com-style) that stack when narrow.
    if (theme === 'doc') {
      const cards = el('div', 'gen-cards');
      const card = (side) => {
        const art = el('article', `gen-card gen-card--${side}`);
        const head = el('div', 'gen-card-head');
        head.append(el('p', 'gen-card-eyebrow', t(side === 'chat' ? 'gen.col.chat' : 'gen.col.cowork')));
        if (archetype && side === 'cowork') head.append(el('span', 'gen-reco', t('gen.recommended')));
        const dl = el('dl', 'gen-card-rows');
        comparison.forEach((row) => {
          const div = el('div', 'gen-card-row');
          div.dataset.row = row.key;
          div.append(el('dt', '', row.label), el('dd', '', row[side]));
          dl.append(div);
        });
        art.append(head, dl);
        return art;
      };
      cards.append(card('chat'), card('cowork'));
      result.append(cards);
    } else {
      const table = el('table', 'gen-table');
      const thead = el('thead');
      const hr = el('tr');
      hr.append(el('th', '', ''), el('th', 'gen-th-chat', t('gen.col.chat')), el('th', 'gen-th-cowork', t('gen.col.cowork')));
      thead.append(hr);
      const tbody = el('tbody');
      comparison.forEach((row) => {
        const tr = el('tr');
        tr.dataset.row = row.key;
        tr.append(el('th', '', row.label), el('td', 'gen-td-chat', row.chat), el('td', 'gen-td-cowork', row.cowork));
        tbody.append(tr);
      });
      table.append(thead, tbody);
      result.append(table);
    }

    if (archetype?.examples?.length) {
      const ex = el('div', 'gen-examples');
      ex.append(el('h4', '', t('gen.examples')));
      const ul = el('ul');
      archetype.examples.forEach((e) => {
        const li = el('li');
        const src = SOURCES[e.source];
        li.append(`\u201C${e.quote}\u201D`);
        if (src) li.append(' — ', sourceLink(src));
        ul.append(li);
      });
      ex.append(ul);
      result.append(ex);
    }

    // Assignment block with Copy / Open Copilot / Save to My book.
    const block = el('div', 'gen-assignment');
    const head = el('div', 'gen-assignment-head');
    head.append(el('h4', '', t('gen.assignment')));
    block.append(head, el('p', 'gen-assignment-hint', t('gen.assignment.hint')));
    const pre = el('pre', 'gen-assignment-text', assignment);
    block.append(pre);
    const row = el('div', 'gen-actions');
    const copy = el('button', `${btnBase} gen-copy`, t('gen.copy'));
    copy.type = 'button';
    copy.addEventListener('click', () => copyWithToast(copy, assignment));
    const open = el('a', `${btnBase} gen-open${theme === 'doc' ? ' gen-btn-blue' : ''}`, t('gen.openCopilot'));
    open.href = config.coworkUrl;
    open.target = '_blank';
    open.rel = 'noopener noreferrer';
    const fav = el('button', `${btnBase} gen-fav${theme === 'doc' ? ' secondary' : ''}`);
    fav.type = 'button';
    const paintFav = () => {
      const on = Boolean(savedId && isFavourite(savedId));
      fav.classList.toggle('is-on', on);
      fav.setAttribute('aria-pressed', String(on));
      fav.replaceChildren(el('span', '', on ? '♥' : '♡'), ` ${t(on ? 'gen.fav.on' : 'gen.fav')}`);
    };
    fav.addEventListener('click', () => {
      if (savedId && isFavourite(savedId)) return;
      const saved = saveCustomTask({
        title: input.task,
        department: input.department ? pick(DEPARTMENTS.find((d) => d.id === input.department)?.label ?? { en: '' }) : '',
        archetype: archetype?.id ?? '',
        input: { ...input, inputs: [...input.inputs], outputs: [...input.outputs], rules: [...input.rules] },
      });
      savedId = saved.id;
      // saveCustomTask fires the favourites change (which re-renders) before savedId is known.
      renderResult();
      const freshFav = result.querySelector('.gen-fav');
      if (freshFav) toast(freshFav, t('gen.fav.saved'));
    });
    paintFav();
    row.append(copy, open, fav);
    block.append(row);
    result.append(block);

    const details = el('details', 'gen-sources');
    details.append(el('summary', '', t('gen.sources')));
    const ul = el('ul');
    sources.forEach((s) => {
      const li = el('li');
      li.append(sourceLink(s));
      ul.append(li);
    });
    details.append(ul);
    result.append(details, el('p', 'gen-disclaimer', t('gen.disclaimer')));
    result.hidden = false;
  }

  function toast(anchor, message) {
    anchor.parentElement?.querySelector('.gen-toast')?.remove();
    const s = el('span', 'gen-toast', message);
    s.setAttribute('role', 'status');
    anchor.insertAdjacentElement('afterend', s);
    setTimeout(() => s.remove(), 2200);
  }

  async function copyWithToast(button, textToCopy) {
    const ok = await copyText(textToCopy, { anchor: button });
    if (ok) toast(button, t('gen.copied'));
  }

  const update = ({ fromUser = true } = {}) => {
    readForm();
    if (fromUser) savedId = null; // edited input = a new task to save
    if (!shown) return;
    if (!input.task) { result.hidden = true; return; }
    renderResult();
  };

  form.addEventListener('input', () => update());
  form.addEventListener('change', () => update());
  // A plain button, not a submit: sandboxed hosts without allow-forms swallow the submit event.
  const generateNow = () => {
    readForm();
    if (input.task.split(/\s+/).filter(Boolean).length < 2) {
      error.hidden = false;
      task.focus();
      return;
    }
    error.hidden = true;
    shown = true;
    savedId = null;
    renderResult();
    result.classList.remove('gen-fade');
    void result.offsetWidth;
    result.classList.add('gen-fade');
    result.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  submit.addEventListener('click', generateNow);
  clear.addEventListener('click', () => {
    shown = false;
    result.hidden = true;
    result.replaceChildren();
    error.hidden = true;
    setInput(EMPTY_INPUT());
    task.focus();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    generateNow();
  });

  function setInput(next, { generate: go = false } = {}) {
    Object.assign(input, EMPTY_INPUT(), next ?? {});
    input.inputs = [...(input.inputs ?? [])];
    input.outputs = [...(input.outputs ?? [])];
    input.rules = [...(input.rules ?? [])];
    fillOptions();
    savedId = null;
    if (go && input.task) {
      shown = true;
      renderResult();
    }
  }

  const refresh = () => {
    renderStatic();
    fillOptions();
    if (shown && input.task) renderResult();
  };

  renderStatic();
  fillOptions();
  if (prefill) setInput(prefill, { generate: true });
  onLangChange(() => { readForm(); refresh(); });
  onFavouritesChange(() => { if (shown && input.task) renderResult(); });

  return { node: root, getInput: () => readForm(), setInput, refresh };
}

/**
 * Game side: a pixel dialog hosting the form, opened when the player interacts with the generator
 * room's desk (OPEN_USE_CASE with the GENERATOR_ID) or on OPEN_GENERATOR { where: 'game' }.
 */
export function initGeneratorDialog({ target = window } = {}) {
  const dlg = el('dialog', 'px-dialog px-dialog--generator');
  dlg.id = 'generator-dialog';
  const head = el('div', 'px-dialog-head px-title');
  const h = el('h2', 'px-dialog-title', t('room.generator'));
  const x = el('button', 'px-btn px-dialog-x', '×');
  x.type = 'button';
  x.setAttribute('aria-label', t('sc.close'));
  x.addEventListener('click', () => dlg.close());
  head.append(h, x);
  const body = el('div', 'px-dialog-body');
  dlg.append(head, body);
  document.body.append(dlg);
  let view = null;

  function open(prefill) {
    if (!view) {
      view = buildGeneratorForm({ theme: 'px' });
      body.append(view.node);
    }
    if (prefill) view.setInput(prefill, { generate: true });
    document.querySelectorAll('dialog[open]').forEach((d) => d !== dlg && d.close());
    if (!dlg.open) dlg.showModal();
    body.scrollTop = 0;
  }

  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
  target.addEventListener(OPEN_USE_CASE, (e) => {
    if (e.detail?.useCaseId === GENERATOR_ID) open(e.detail.prefill);
  });
  target.addEventListener(OPEN_GENERATOR, (e) => {
    if (e.detail?.where === 'game') open(e.detail?.prefill);
  });
  onLangChange(() => {
    h.textContent = t('room.generator');
    x.setAttribute('aria-label', t('sc.close'));
  });
  return { open, dialog: dlg };
}
