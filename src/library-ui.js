// Use Case Library pane, following the approved KPN landing page: search with suggestions and
// "Try:" chips, a department/role rail with more filters, active-filter chips, a count, and one
// expandable card per KPN case (see doc-card.js). Re-renders on language or progress change.
import { getLang, onLangChange } from './i18n.js';
import { isCompleted, onProgressChange } from './progress.js';
import { favouriteCount, isFavourite, onFavouritesChange, onFeedbackChange, ratedCount } from './favfeedback.js';
import { buildBookView } from './book-view.js';
import { OPEN_GENERATOR } from './generator-ui.js';
import { text } from './usecases.js';
import { buildCard } from './doc-card.js';
import { el, tr } from './doc-i18n.js';

const GROUPS = ['department', 'role', 'workload', 'scope', 'capability', 'execution'];
const PRIMARY = ['department', 'role'];
const FIXED = {
  workload: ['light', 'medium', 'heavy'],
  scope: ['personal', 'group', 'cross-team'],
  execution: ['on-demand', 'scheduled', 'automated'],
};
const TRY = ['meeting', 'report', 'email', 'budget', 'contract', 'customer'];
const slug = (s) => String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// KPN department order (as on the approved landing page); unknown departments sort after these.
const DEPT_ORDER = ['consumer', 'business-sme', 'business-tailored-solutions', 'business-lce',
  'network-operations-it-noi', 'wholesale', 'people-learning-adoption', 'finance-tax-business-control'];
// Tile fills cycle green / black / yellow, as on the approved landing page.
const TILE_FILLS = [['#00c300', '#ffffff'], ['#131313', '#ffffff'], ['#ddff44', '#111111']];
const GRID_ICON = '<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="13" height="13" rx="2"/><rect x="27" y="8" width="13" height="13" rx="2"/><rect x="8" y="27" width="13" height="13" rx="2"/><rect x="27" y="27" width="13" height="13" rx="2"/></g></svg>';

// Facet values of one case: { department: ['consumer'] | ['general'], role: [...], ... }.
function facetValues(c) {
  return {
    department: c.applicability?.allDepartments || !c.department ? ['general'] : [slug(c.department)],
    role: c.applicability?.allRoles ? ['general'] : c.roles?.length ? c.roles.map(slug) : ['unclassified'],
    workload: c.workload ? [slug(c.workload)] : [],
    scope: c.collaborationScope ? [slug(c.collaborationScope)] : [],
    capability: (c.capabilities ?? []).map(slug),
    execution: c.executionMode ? [slug(c.executionMode)] : [],
  };
}

export function initLibraryUI(root, { useCases, hasObject = () => false, onOpenInGame }) {
  const state = { q: '', fav: false, sel: Object.fromEntries(GROUPS.map((g) => [g, new Set()])) };
  let cards = [];
  let labels = {};
  let openId = null;
  let browseAll = false;

  const prepare = () => {
    const lang = getLang();
    labels = Object.fromEntries(GROUPS.map((g) => [g, new Map()]));
    cards = useCases.map((uc) => {
      const c = text(uc);
      const values = facetValues(c);
      values.department.forEach((id) => labels.department.set(id, c.department || tr('lib.general')));
      values.role.forEach((id, i) => { if (id !== 'general' && id !== 'unclassified') labels.role.set(id, c.roles[i]); });
      values.capability.forEach((id, i) => labels.capability.set(id, c.capabilities[i]));
      const searchable = [c.title, c.hook, c.situation, c.department, ...(c.roles ?? []), ...(c.capabilities ?? []),
        c.prompt?.outcome, c.why?.lead, uc.title.en, uc.hook.en].filter(Boolean).join(' ').toLowerCase();
      return { id: uc.id, uc, c, values, searchable, lang };
    });
  };

  const labelFor = (group, id) => {
    if (FIXED[group]) return tr(`value.${group}.${id}`);
    if (id === 'general') return tr(group === 'role' ? 'lib.allRoles' : 'lib.general');
    if (id === 'unclassified') return tr('lib.unclassified');
    return labels[group].get(id) ?? id;
  };
  const optionIds = (group) => {
    if (FIXED[group]) return FIXED[group].filter((id) => cards.some((k) => k.values[group].includes(id)));
    const ids = [...new Set(cards.flatMap((k) => k.values[group]))];
    const general = ids.filter((id) => id === 'general');
    const rest = ids.filter((id) => id !== 'general');
    if (group === 'department') {
      const rank = (id) => (DEPT_ORDER.includes(id) ? DEPT_ORDER.indexOf(id) : DEPT_ORDER.length);
      rest.sort((a, b) => rank(a) - rank(b) || labelFor(group, a).localeCompare(labelFor(group, b), getLang()));
      return [...general, ...rest];
    }
    rest.sort((a, b) => labelFor(group, a).localeCompare(labelFor(group, b), getLang()));
    if (group === 'role') {
      // All-roles cases match every role selection, so they are not listed as an option of their own.
      const tail = rest.filter((id) => id === 'unclassified');
      return [...rest.filter((id) => id !== 'unclassified'), ...tail];
    }
    return [...rest, ...general];
  };

  // Matching: text AND every group; capability is AND across its selection, other groups OR.
  // A "general" case applies to all roles, so it matches any role selection. Departments are
  // exact: General is its own entry on the landing page and in the rail.
  const groupMatch = (card, group, sel) => {
    if (!sel.size) return true;
    const v = card.values[group];
    if (group === 'capability') return [...sel].every((id) => v.includes(id));
    if (group === 'role' && v.includes('general') && [...sel].some((id) => id !== 'unclassified')) return true;
    return v.some((id) => sel.has(id));
  };
  const matches = (card, except = null) =>
    (!state.q || card.searchable.includes(state.q)) &&
    (!state.fav || isFavourite(card.id)) &&
    GROUPS.every((g) => g === except || groupMatch(card, g, state.sel[g]));
  const countFor = (group, id) => cards.filter((k) => matches(k, group) && (k.values[group].includes(id) || (group === 'role' && id !== 'unclassified' && k.values[group].includes('general')))).length;
  const availableRoles = () => {
    const depts = state.sel.department;
    const pool = depts.size ? cards.filter((k) => groupMatch(k, 'department', depts)) : cards;
    const ids = new Set(pool.flatMap((k) => k.values.role));
    return optionIds('role').filter((id) => ids.has(id));
  };

  // ---- static shell ----
  root.replaceChildren();
  const title = el('h2', { id: 'lib-title' });
  const intro = el('p', { id: 'lib-intro' });
  const searchLabel = el('label', { for: 'lib-search' });
  const search = el('input', { id: 'lib-search', type: 'search', autocomplete: 'off', 'aria-controls': 'lib-suggestions', 'aria-expanded': 'false' });
  const tryLabel = el('span', { id: 'lib-try-label' });
  const tryChips = el('span', { id: 'lib-try', class: 'chips', role: 'group', 'aria-labelledby': 'lib-try-label' });
  const suggestions = el('ul', { id: 'lib-suggestions', hidden: true, role: 'listbox' });
  const railTitle = el('h3', { class: 'vh' });
  const railToggle = el('button', { type: 'button', id: 'rail-toggle', class: 'btn secondary rail-toggle', 'aria-expanded': 'false', 'aria-controls': 'rail-body' });
  const primary = el('div', { id: 'lib-primary' });
  const favBox = el('div', { id: 'lib-fav-filter', class: 'fav-filter' });
  const tools = el('div', { id: 'lib-tools', class: 'lib-tools', role: 'group' });
  const more = el('div', { id: 'lib-more', class: 'more-panel', hidden: true });
  const moreToggle = el('button', { type: 'button', id: 'more-toggle', class: 'btn secondary small', 'aria-expanded': 'false', 'aria-controls': 'lib-more' });
  const railBody = el('div', { id: 'rail-body', class: 'rail-body is-collapsed' }, el('div', { class: 'facets' }, favBox, primary, more), moreToggle);
  const count = el('p', { id: 'lib-count', 'aria-live': 'polite' });
  const notice = el('p', { id: 'lib-notice', class: 'small', 'aria-live': 'polite', hidden: true });
  const chips = el('div', { id: 'lib-chips', class: 'chips', 'aria-label': tr('lib.filters') });
  const emptyTitle = el('h3');
  const emptyHelp = el('p');
  const emptyReset = el('button', { type: 'button', id: 'empty-reset', class: 'btn' });
  const empty = el('div', { id: 'lib-empty', hidden: true }, emptyTitle, emptyHelp, emptyReset);
  const results = el('div', { id: 'lib-results' });
  const landing = el('section', { id: 'co-landing', 'aria-labelledby': 'co-title' });
  const book = el('section', { id: 'lib-book', 'aria-labelledby': 'lib-book-title', hidden: true });
  const bar = el('div', { id: 'co-bar' });
  const main = el('div', { class: 'lib-main' },
    bar, landing, book,
    el('div', { class: 'lib-status' }, count, notice, chips),
    empty, results);
  root.append(el('section', { id: 'library-top', 'aria-labelledby': 'lib-title' },
    el('div', { class: 'lib-head' }, title, intro, tools),
    el('div', { class: 'lib-searchpanel' },
      el('div', { class: 'lib-search' }, searchLabel, search),
      el('p', { class: 'try-row' }, tryLabel, ' ', tryChips),
      suggestions),
    el('div', { class: 'lib-layout' },
      el('aside', { class: 'lib-rail', 'aria-labelledby': 'lib-rail-title' }, railTitle, railToggle, railBody),
      main)));
  railTitle.id = 'lib-rail-title';

  // ---- rendering ----
  const openState = new Set(PRIMARY);
  const buildGroup = (group) => {
    const ids = group === 'role' ? availableRoles() : optionIds(group);
    const box = el('details', { class: 'ms', 'data-group': group });
    if (openState.has(group)) box.open = true;
    box.addEventListener('toggle', () => { if (box.open) openState.add(group); else openState.delete(group); });
    const n = state.sel[group].size;
    box.append(el('summary', {}, el('span', { text: tr(`group.${group}`) }),
      el('span', { class: 'ms-count', 'aria-hidden': 'true', text: n ? String(n) : '' }),
      el('span', { class: 'vh', text: n ? tr('lib.selected', { n }) : '' })));
    const fieldset = el('fieldset', {}, el('legend', { class: 'vh', text: tr(`group.${group}`) }));
    ids.forEach((id) => {
      const input = el('input', { type: 'checkbox', value: id, 'data-group': group });
      input.checked = state.sel[group].has(id);
      fieldset.append(el('label', { class: 'ms-option' }, input, el('span', { text: labelFor(group, id) }),
        el('span', { class: 'n', 'aria-hidden': 'true', text: String(countFor(group, id)) })));
    });
    box.append(fieldset);
    return box;
  };
  const renderFacets = () => {
    const favInput = el('input', { type: 'checkbox', id: 'lib-fav-only' });
    favInput.checked = state.fav;
    favInput.addEventListener('change', () => { state.fav = favInput.checked; browseAll = false; update(); });
    favBox.replaceChildren(el('label', { class: 'ms-option fav-option', for: 'lib-fav-only' }, favInput,
      el('span', { class: 'fav-heart', 'aria-hidden': 'true', text: '♥' }), el('span', { text: tr('lib.favOnly') }),
      el('span', { class: 'n', 'aria-hidden': 'true', text: String(favouriteCount()) })));
    primary.replaceChildren(...PRIMARY.map(buildGroup));
    more.replaceChildren(...GROUPS.filter((g) => !PRIMARY.includes(g)).map(buildGroup));
  };
  // Header toolbar: favourite / rating counts and the "My book" entry.
  const renderTools = () => {
    const favN = favouriteCount();
    const fbN = ratedCount();
    const openBtn = el('button', { type: 'button', id: 'lib-book-open', class: 'btn small tool-btn', text: tr('book.open') });
    openBtn.setAttribute('aria-pressed', String(bookMode));
    openBtn.addEventListener('click', () => openBook('all'));
    tools.setAttribute('aria-label', tr('lib.tools'));
    tools.replaceChildren(
      el('span', { class: 'tool-count', html: `<span class="fav-heart" aria-hidden="true">♥</span> ${tr(favN === 1 ? 'lib.favCountOne' : 'lib.favCount', { n: favN })}` }),
      el('span', { class: 'tool-sep', 'aria-hidden': 'true' }),
      el('span', { class: 'tool-count', text: tr(fbN === 1 ? 'lib.feedbackCountOne' : 'lib.feedbackCount', { n: fbN }) }),
      openBtn);
  };

  // ---- My book: browsable favourites + ratings with the share action bar ----
  let bookMode = false;
  let bookFilter = 'all';
  let bookView = null;
  const bookConfirm = (message) => new Promise((resolve) => {
    const dlg = el('dialog', { class: 'book-confirm' },
      el('h3', { id: 'book-confirm-title', text: tr('book.clearTitle') }), el('p', { text: message }));
    dlg.setAttribute('aria-labelledby', 'book-confirm-title');
    const no = el('button', { type: 'button', class: 'btn secondary', text: tr('book.cancel') });
    const yes = el('button', { type: 'button', class: 'btn', text: tr('book.clearOk') });
    let answer = false;
    yes.addEventListener('click', () => { answer = true; dlg.close(); });
    no.addEventListener('click', () => dlg.close());
    dlg.addEventListener('close', () => { dlg.remove(); resolve(answer); });
    dlg.append(el('div', { class: 'book-confirm-actions' }, no, yes));
    document.body.append(dlg);
    dlg.showModal();
  });
  const renderBook = () => {
    main.classList.toggle('book-on', bookMode);
    book.hidden = !bookMode;
    if (!bookMode) return;
    bookView = buildBookView({
      useCases, L: tr, theme: 'doc', filter: bookFilter,
      onFilter: (f) => { bookFilter = f; },
      confirm: bookConfirm,
      onPlay: (e) => (e.custom ? openGenerator(e.custom.input) : onOpenInGame(e.id)),
    });
    book.replaceChildren(
      el('div', { class: 'co-head' }, el('h2', { id: 'lib-book-title', text: tr('book.title') }), el('p', { text: tr('book.lead') })),
      bookView.node);
  };
  function openBook(filter = 'all') {
    // My book replaces the results, so any active search/filter is cleared first.
    state.q = '';
    state.fav = false;
    search.value = '';
    GROUPS.forEach((g) => state.sel[g].clear());
    browseAll = false;
    bookFilter = filter;
    bookMode = true;
    update();
    main.querySelector('#lib-book-title')?.scrollIntoView({ block: 'start' });
  }

  // Cowork task generator lives on its own page tab; the Library only links to it.
  const openGenerator = (prefill) =>
    window.dispatchEvent(new CustomEvent(OPEN_GENERATOR, { detail: { where: 'tab', prefill } }));
  const renderChips = () => {
    const active = GROUPS.flatMap((g) => [...state.sel[g]].map((id) => ({ g, id })));
    chips.replaceChildren();
    if (state.fav) active.unshift({ g: 'fav', id: 'fav' });
    if (state.q) active.unshift({ g: 'q', id: state.q });
    active.forEach(({ g, id }) => {
      const label = g === 'q' ? `“${id}”` : g === 'fav' ? tr('lib.favourites') : labelFor(g, id);
      const rm = el('button', { type: 'button', 'aria-label': tr('lib.removeFilter', { label }), text: '×' });
      rm.addEventListener('click', () => {
        if (g === 'q') { state.q = ''; search.value = ''; } else if (g === 'fav') state.fav = false; else state.sel[g].delete(id);
        update();
      });
      chips.append(el('span', { class: g === 'fav' ? 'chip chip-fav' : 'chip' }, label, rm));
    });
    if (active.length > 1) {
      const clear = el('button', { type: 'button', class: 'link-btn', 'data-clear-all': true, text: tr('lib.clearAll') });
      clear.addEventListener('click', reset);
      chips.append(clear);
    }
  };
  const renderResults = () => {
    let shown = 0;
    cards.forEach((k) => {
      const on = matches(k);
      k.node.hidden = !on;
      if (on) shown += 1;
    });
    count.textContent = tr('lib.count', { n: shown, total: cards.length });
    empty.hidden = shown > 0;
    results.hidden = shown === 0;
  };
  const reconcileRoles = () => {
    const ok = new Set(availableRoles());
    const removed = [...state.sel.role].filter((id) => !ok.has(id));
    removed.forEach((id) => state.sel.role.delete(id));
    notice.hidden = !removed.length;
    if (removed.length) notice.textContent = tr('lib.roleCleared', { labels: removed.map((id) => labelFor('role', id)).join(', ') });
  };
  const update = () => {
    // Any search or filter leaves the My book view.
    if (bookMode && isFiltered()) bookMode = false;
    reconcileRoles();
    renderFacets();
    renderTools();
    renderChips();
    renderResults();
    renderLanding();
    renderBook();
  };
  function reset() {
    state.q = '';
    state.fav = false;
    search.value = '';
    GROUPS.forEach((g) => state.sel[g].clear());
    browseAll = false;
    bookMode = false;
    update();
  }

  // ---- department landing (shown while nothing is searched or filtered) ----
  const isFiltered = () => Boolean(state.q) || state.fav || GROUPS.some((g) => state.sel[g].size > 0);
  const deptCount = (id) => cards.filter((k) => k.values.department.includes(id)).length;
  const tile = (id, fill) => {
    const name = labelFor('department', id);
    const n = deptCount(id);
    const b = el('button', { type: 'button', class: `co-tile ${id === 'general' ? 'co-general' : 'co-theme'}`, 'data-department': id,
      'aria-label': tr('lib.tileLabel', { name, n }) });
    if (fill) { b.style.setProperty('--tile-bg', fill[0]); b.style.setProperty('--tile-fg', fill[1]); }
    const countText = n === 1 ? tr('lib.caseOne') : tr('lib.caseMany', { n });
    b.append(el('span', { class: 'co-ico', html: GRID_ICON }), el('span', { class: 'co-name', text: name }),
      el('span', { class: 'co-count', text: id === 'general' ? `${countText} · ${tr('lib.generalNote')}` : countText }),
      el('span', { class: 'co-arrow', 'aria-hidden': 'true', text: '→' }));
    b.addEventListener('click', () => {
      state.sel.department.clear();
      state.sel.department.add(id);
      browseAll = false;
      update();
      main.querySelector('.lib-status').scrollIntoView({ block: 'start' });
    });
    return b;
  };
  const group = (heading, tiles, cls) => el('div', { class: `co-group ${cls}` }, el('h3', { text: heading }), el('div', { class: 'co-grid' }, ...tiles));
  const renderLanding = () => {
    const tiles = !isFiltered() && !browseAll && !bookMode;
    main.classList.toggle('co-tiles-on', tiles);
    const ids = optionIds('department');
    const depts = ids.filter((id) => id !== 'general');
    const browse = el('button', { type: 'button', class: 'co-browse btn secondary', text: tr('lib.browseAll') });
    browse.addEventListener('click', () => { browseAll = true; update(); });
    const favN = favouriteCount();
    const fbN = ratedCount();
    const favTile = el('button', { type: 'button', class: 'co-tile co-fav', 'aria-label': tr('lib.favTileLabel', { n: favN }) },
      el('span', { class: 'co-ico fav-heart', 'aria-hidden': 'true', text: '♥' }), el('span', { class: 'co-name', text: tr('lib.favourites') }),
      el('span', { class: 'co-count', text: favN === 1 ? tr('lib.caseOne') : tr('lib.caseMany', { n: favN }) }),
      el('span', { class: 'co-arrow', 'aria-hidden': 'true', text: '→' }));
    favTile.addEventListener('click', () => { state.fav = true; browseAll = false; update(); main.querySelector('.lib-status').scrollIntoView({ block: 'start' }); });
    const bookTile = el('button', { type: 'button', class: 'co-tile co-book', 'aria-label': tr('book.tileLabel', { fav: favN, rated: fbN }) },
      el('span', { class: 'co-ico', 'aria-hidden': 'true', text: '📖' }), el('span', { class: 'co-name', text: tr('book.title') }),
      el('span', { class: 'co-count', text: tr('book.tileCount', { fav: favN, rated: fbN }) }),
      el('span', { class: 'co-arrow', 'aria-hidden': 'true', text: '→' }));
    bookTile.addEventListener('click', () => openBook('all'));
    const genTile = el('button', { type: 'button', class: 'co-tile co-gen', id: 'lib-gen-tile', 'aria-label': tr('gen.tileLabel') },
      el('span', { class: 'co-ico', 'aria-hidden': 'true', text: '🛠' }), el('span', { class: 'co-name', text: tr('gen.title') }),
      el('span', { class: 'co-count', text: tr('gen.tileCount') }),
      el('span', { class: 'co-arrow', 'aria-hidden': 'true', text: '→' }));
    genTile.addEventListener('click', () => openGenerator());
    landing.replaceChildren(
      el('div', { class: 'co-head' }, el('h2', { id: 'co-title', text: tr('lib.landingTitle') }), el('p', { text: tr('lib.landingLead') })),
      group(tr('gen.groupTitle'), [genTile], 'co-grp-gen'),
      group(tr('lib.businessAreas'), depts.map((id, i) => tile(id, TILE_FILLS[i % TILE_FILLS.length])), 'co-themes'),
      ...(ids.includes('general') ? [group(tr('lib.general'), [tile('general')], 'co-grp-general')] : []),
      group(tr('book.title'), favN ? [favTile, bookTile] : [bookTile], 'co-grp-fav'),
      browse);
    // Bar above the results: back to the landing, plus the single selected department.
    const back = el('button', { type: 'button', class: 'co-back', text: `← ${tr('lib.back')}` });
    back.addEventListener('click', () => { reset(); landing.querySelector('#co-title')?.scrollIntoView({ block: 'start' }); });
    bar.replaceChildren(back);
    const sel = [...state.sel.department];
    if (bookMode) {
      bar.append(el('span', { class: 'co-current co-current-book', text: tr('book.title') }));
    } else if (sel.length === 1 && !state.q && !state.fav && GROUPS.every((g) => g === 'department' || !state.sel[g].size)) {
      const cur = el('span', { class: 'co-current', text: labelFor('department', sel[0]) });
      const i = depts.indexOf(sel[0]);
      if (i >= 0) { const fill = TILE_FILLS[i % TILE_FILLS.length]; cur.style.background = fill[0]; cur.style.color = fill[1]; }
      bar.append(cur);
    }
  };

  const openCase = (id, { scroll = true } = {}) => {
    openId = id;
    cards.forEach((k) => { k.shell.open = k.id === id; });
    const target = cards.find((k) => k.id === id);
    if (target && scroll) {
      results.style.setProperty('--case-scroll-offset', `${root.querySelector('.lib-status').getBoundingClientRect().height + 12}px`);
      target.node.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  };

  const buildCards = () => {
    results.replaceChildren();
    cards.forEach((k) => {
      const built = buildCard(k.c, { onPlay: onOpenInGame, hasObject: hasObject(k.id), completed: isCompleted(k.id), uc: k.uc });
      k.node = built.node;
      k.shell = built.shell;
      built.summary.addEventListener('click', (e) => {
        e.preventDefault();
        if (k.shell.open) { k.shell.open = false; openId = null; } else openCase(k.id, { scroll: false });
      });
      if (k.id === openId) k.shell.open = true;
      results.append(k.node);
    });
  };

  const renderStatic = () => {
    title.textContent = tr('lib.title');
    intro.textContent = tr('lib.intro', { total: useCases.length });
    searchLabel.textContent = tr('lib.search');
    search.placeholder = tr('lib.searchPlaceholder');
    tryLabel.textContent = tr('lib.try');
    tryChips.replaceChildren(...TRY.map((w) => {
      const b = el('button', { type: 'button', class: 'try-chip', text: w });
      b.addEventListener('click', () => { search.value = w; state.q = w; update(); search.focus(); });
      return b;
    }));
    railTitle.textContent = tr('lib.filters');
    const collapsed = railBody.classList.contains('is-collapsed');
    railToggle.textContent = tr(collapsed ? 'lib.showFilters' : 'lib.hideFilters');
    moreToggle.textContent = tr(more.hidden ? 'lib.moreFilters' : 'lib.fewerFilters');
    emptyTitle.textContent = tr('lib.emptyTitle');
    emptyHelp.textContent = tr('lib.emptyHelp');
    emptyReset.textContent = tr('lib.reset');
  };

  const renderAll = () => {
    prepare();
    renderStatic();
    buildCards();
    update();
  };

  // ---- events ----
  railToggle.addEventListener('click', () => {
    const open = railBody.classList.toggle('is-collapsed') === false;
    railToggle.setAttribute('aria-expanded', String(open));
    railToggle.textContent = tr(open ? 'lib.hideFilters' : 'lib.showFilters');
  });
  moreToggle.addEventListener('click', () => {
    more.hidden = !more.hidden;
    moreToggle.setAttribute('aria-expanded', String(!more.hidden));
    moreToggle.textContent = tr(more.hidden ? 'lib.moreFilters' : 'lib.fewerFilters');
  });
  railBody.addEventListener('change', (e) => {
    const input = e.target.closest('input[type=checkbox][data-group]');
    if (!input) return;
    const set = state.sel[input.dataset.group];
    if (input.checked) set.add(input.value); else set.delete(input.value);
    update();
  });
  emptyReset.addEventListener('click', reset);
  const hideSuggestions = () => { suggestions.hidden = true; suggestions.replaceChildren(); search.setAttribute('aria-expanded', 'false'); };
  search.addEventListener('input', () => {
    state.q = search.value.trim().toLowerCase();
    update();
    const q = state.q;
    const hits = q.length >= 2 ? cards.filter((k) => k.c.title.toLowerCase().includes(q)).slice(0, 6) : [];
    suggestions.replaceChildren(...hits.map((k) => {
      const b = el('button', { type: 'button', role: 'option', text: k.c.title });
      b.addEventListener('click', () => { hideSuggestions(); openCase(k.id); });
      return el('li', {}, b);
    }));
    suggestions.hidden = !hits.length;
    search.setAttribute('aria-expanded', String(Boolean(hits.length)));
  });
  search.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideSuggestions(); });
  document.addEventListener('click', (e) => { if (!e.target.closest('.lib-searchpanel')) hideSuggestions(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !root.closest('section')?.hidden && !/input|textarea/i.test(document.activeElement?.tagName ?? '')) {
      e.preventDefault();
      search.focus();
    }
  });

  renderAll();
  onLangChange(renderAll);
  onProgressChange(() => { buildCards(); renderResults(); });
  // Cards repaint their own hearts; counts, the fav filter, the toolbar and My book need a refresh.
  onFavouritesChange(update);
  onFeedbackChange(() => { buildCards(); renderResults(); renderTools(); renderLanding(); renderBook(); });
  return { openCase, reset, openBook };
}
