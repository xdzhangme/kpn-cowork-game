import { onLangChange, pick, t } from './i18n.js';
import { completedIds, onProgressChange, progressCounts } from './progress.js';
import { favouriteCount, onFavouritesChange, onFeedbackChange, ratedCount } from './favfeedback.js';
import { OPEN_MY_BOOK } from './buttons.js';
import { EXPLAINER_ID } from './scenario.js';
import { GENERATOR_ID } from './generator-ui.js';

// Rooms that are not use cases but deserve a card at the top of the panel; caveman copy on purpose.
const ROOM_CARDS = [
  { id: EXPLAINER_ID, room: 'intro', icon: '💬' },
  { id: GENERATOR_ID, room: 'generator', icon: '🛠' },
];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function bookButton(label, filter) {
  const b = el('button', 'px-btn gp-download gp-book', label);
  b.type = 'button';
  b.dataset.filter = filter;
  b.addEventListener('click', () => window.dispatchEvent(new CustomEvent(OPEN_MY_BOOK, { detail: { filter } })));
  return b;
}

function roomCard(card, onOpen) {
  const b = el('button', 'gp-room-card');
  b.type = 'button';
  b.dataset.room = card.room;
  b.append(
    el('span', 'gp-room-icon', card.icon),
    el('strong', 'gp-room-title', t(`panel.card.${card.room}.title`)),
    el('span', 'gp-room-text', t(`panel.card.${card.room}.text`)),
    el('span', 'gp-room-go', `${t('panel.card.go')} →`),
  );
  b.addEventListener('click', () => onOpen(card.id));
  return b;
}

// "plant-fern" -> "Plant fern"
function rewardName(id) {
  const s = id.replace(/-/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Right-side game panel: progress, unlocked rewards, next recommended case and how to play.
 * Use cases themselves open in the scenario overlay (scenario.js), not here.
 * options.introSeen(): hides the "visit the intro room" nudge once the player has been there.
 * options.onOpen(useCaseId): teleport next to that object and open it (room cards, nudge, next case).
 */
export function initCardPanel(container, useCases, { introSeen = () => true, onOpen = () => {} } = {}) {
  const cases = useCases.filter((u) => u.meta.department !== 'intro' && u.meta.department !== 'generator');

  function render() {
    const done = new Set(completedIds());
    const counts = progressCounts(cases);
    const unlocked = cases.filter((u) => done.has(u.id) && u.rewardId);
    const next = cases.find((u) => !done.has(u.id));
    const view = el('div', 'gp-idle');
    const head = el('header', 'uc-head px-title');
    head.append(el('h3', 'uc-title', t('panel.idle.title')));
    const body = el('div', 'uc-body');
    body.append(el('p', 'gp-hint', t('panel.hint')));
    if (!introSeen()) {
      const nudge = el('button', 'gp-nudge', t('panel.intro.hint'));
      nudge.type = 'button';
      nudge.addEventListener('click', () => onOpen(EXPLAINER_ID));
      body.append(nudge);
    }
    body.append(el('h4', 'uc-label', t('panel.rooms')));
    const cards = el('div', 'gp-room-cards');
    ROOM_CARDS.forEach((c) => cards.append(roomCard(c, onOpen)));
    body.append(cards);
    body.append(
      el('h4', 'uc-label', t('panel.progress')),
      el('p', 'gp-progress', `${counts.completed} / ${counts.total} ${t('panel.completed')}`),
      el('p', 'gp-progress', `${counts.rewards} / ${counts.total} ${t('panel.unlocked')}`),
      el('h4', 'uc-label', t('panel.rewards')),
    );
    if (unlocked.length) {
      const list = el('ul', 'gp-rewards');
      unlocked.forEach((u) => list.append(el('li', '', rewardName(u.rewardId))));
      body.append(list);
    } else {
      body.append(el('p', 'placeholder', t('panel.rewards.none')));
    }
    body.append(el('h4', 'uc-label', t('panel.next')));
    if (next) {
      const link = el('button', 'gp-next gp-next--link', `${next.id} · ${pick(next.title)}`);
      link.type = 'button';
      link.title = t('panel.next.open');
      link.dataset.useCase = next.id;
      link.addEventListener('click', () => onOpen(next.id));
      body.append(link);
    } else {
      body.append(el('p', 'placeholder', t('panel.next.none')));
    }
    const favN = favouriteCount();
    body.append(el('h4', 'uc-label', t('fav.title')),
      el('p', 'gp-progress', `${favN} ${t(favN === 1 ? 'fav.countOne' : 'fav.count')}`),
      favN ? bookButton(t('book.openFav'), 'fav') : el('p', 'placeholder', t('fav.none')));
    const fbN = ratedCount();
    body.append(el('h4', 'uc-label', t('fb.panelTitle')),
      el('p', 'gp-progress', `${fbN} ${t(fbN === 1 ? 'fb.ratedOne' : 'fb.rated')}`),
      fbN ? bookButton(t('book.openRated'), 'rated') : el('p', 'placeholder', t('fb.none')));
    body.append(bookButton(t('book.open'), 'all'));
    view.append(head, body);
    container.replaceChildren(view);
  }

  onLangChange(render);
  onProgressChange(render);
  onFavouritesChange(render);
  onFeedbackChange(render);
  render();
  return { refresh: render };
}
