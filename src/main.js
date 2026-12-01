import { config } from './config.js';
import { applyI18n, getLang, onLangChange, setLang } from './i18n.js';
import { initLibraryUI } from './library-ui.js';
import { initStartPane } from './start-pane.js';
import { initGovernancePane } from './governance-pane.js';
import './styles/ref-shell.css';
import './styles/ref-cards.css';
import './styles/kpn-doc.css';
import { loadTheme } from './theme.js';
import officeMap from './data/office-map.json';
import { blocked, createPlayer, drawPlayer, feetAt, tileOf } from './player.js';
import { OPEN_USE_CASE, TALK_NPC } from './rules.js';
import { createMapView, SCALE } from './tilemap.js';
import { loadUseCases } from './usecases.js';
import { EXPLAINER_ID, initScenarioPlayer } from './scenario.js';
import { GENERATOR_ID, initGeneratorDialog } from './generator-ui.js';
import { initGeneratorPane } from './generator-pane.js';
import { drawInteractables, drawPromptAt, loadObjects, nearestInteractable } from './interactables.js';
import { initRules } from './rules.js';
import { initNpcTalk } from './npc-talk.js';
import { drawProp, propBase, sprite } from './art/atlas.js';
import { initCardPanel } from './panel.js';
import { initButtons, OPEN_GUIDE } from './buttons.js';
import { playBlip } from './sound.js';
import { isCompleted, completedIds, onProgressChange } from './progress.js';
import { decorLevel, decorSpots, doorFor, roomAtPixel, roomProgress } from './rooms.js';
import { initGuide } from './guide.js';
import { createNpcs } from './npcs.js';
import npcData from './data/npcs.json';
import storyHtml from './content/kpn-story-experience.html?raw';
// Bundled so the single-file build can show the logo without fetching from file:// (a few KB).
import logoSvg from '../public/kpn-logo.svg?raw';

document.title = `${config.companyName} Cowork game`;
const logo = document.getElementById('logo');
const introLogo = document.getElementById('intro-logo');
if (config.logo) {
  if (__SINGLE_FILE__) {
    logo.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(logoSvg)}`;
  } else if (!logo.getAttribute('src').endsWith(config.logo)) {
    logo.src = `${import.meta.env.BASE_URL}${config.logo}`;
  }
  logo.alt = config.companyName;
  if (introLogo) {
    introLogo.src = logo.src;
    introLogo.alt = config.companyName;
  }
  document.getElementById('badge').hidden = true;
  document.getElementById('company').hidden = true;
} else {
  logo.hidden = true;
  if (introLogo) introLogo.hidden = true;
  document.getElementById('badge').textContent = config.badge;
  document.getElementById('company').textContent = config.companyName;
}

// The intro room's explainer object shares the object/progress pipeline with real cases.
const EXPLAINER_STUB = {
  id: EXPLAINER_ID,
  icon: 'intro',
  capabilities: [],
  meta: { department: 'intro', code: 'INTRO' },
  title: { en: 'Chat vs Cowork: start here', nl: 'Chat vs Cowork: begin hier' },
  hook: { en: 'A three-minute tour of why Cowork beats pasting into Chat.', nl: 'Een rondleiding van drie minuten over waarom Cowork wint van plakken in Chat.' },
};

// The generator room's desk: describe your own task, get Chat vs Cowork and an assignment.
const GENERATOR_STUB = {
  id: GENERATOR_ID,
  icon: 'generator',
  capabilities: [],
  meta: { department: 'generator', code: 'GEN' },
  title: { en: 'Cowork task generator', nl: 'Cowork-taakgenerator' },
  hook: { en: 'Describe a task. Get Chat vs Cowork side by side, plus a ready-to-paste Cowork assignment.', nl: 'Beschrijf een taak. Krijg Chat vs Cowork naast elkaar, plus een kant-en-klare Cowork-opdracht.' },
};

// A free tile next to the object (below first), as feet position; null if none is free.
function standingSpot(map, o) {
  const t = map.tileSize;
  const sides = [[0, 1, 'up'], [-1, 0, 'right'], [1, 0, 'left'], [0, -1, 'down'], [-1, 1, 'up'], [1, 1, 'up'], [-1, -1, 'down'], [1, -1, 'down']];
  for (const [dx, dy, facing] of sides) {
    const x = (o.x + dx + 0.5) * t;
    const y = (o.y + dy + 1) * t - 1;
    if (!blocked(map, x, y)) return { x, y, facing };
  }
  return null;
}

const tabs = [...document.querySelectorAll('[data-tab]')];
function showTab(name) {
  tabs.forEach((tab) => {
    const on = tab.dataset.tab === name;
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !on;
  });
}
tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => showTab(tab.dataset.tab));
  tab.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const next = tabs[(i + step + tabs.length) % tabs.length];
    showTab(next.dataset.tab);
    next.focus();
  });
});
showTab('game');

document.querySelectorAll('.lang button').forEach((b) =>
  b.addEventListener('click', () => setLang(b.dataset.lang)),
);

const dialog = document.getElementById('disclaimer-dialog');
document.getElementById('disclaimer-btn').addEventListener('click', () => dialog.showModal());
document.getElementById('disclaimer-close').addEventListener('click', () => dialog.close());
// The header Guide button switches to the game tab and reopens the How to play guide.
document.getElementById('guide-btn').addEventListener('click', () => {
  document.getElementById('tab-game')?.click();
  window.dispatchEvent(new CustomEvent(OPEN_GUIDE));
});

const gamePanel = document.getElementById('panel-game');

// Story entry page: the user-authored KPN story runs in a sandboxed-by-origin iframe (srcdoc) so
// its fixed-position stage, @property animations and keyboard handling stay intact. The outer
// EN/NL toggle drives both layers; the story's own toggle reports back via postMessage.
// The app (game loop, key bindings, first-visit dialogs) only boots once the player presses Enter.
const STORY_LOGO = 'https://static.kpn.com/ssi/svg/kpn-logo.svg';
function initIntro() {
  const intro = document.getElementById('intro');
  const frame = document.getElementById('story-frame');
  if (!intro || !frame) return false;
  const localLogo = config.logo ? logo.src : '';
  const doc = storyHtml
    .replace('<html lang="en">', `<html lang="en" data-init-lang="${getLang()}">`)
    .split(STORY_LOGO).join(localLogo || STORY_LOGO);
  frame.srcdoc = doc;
  onLangChange((lang) => frame.contentWindow?.postMessage({ type: 'kpn-lang', lang }, '*'));
  window.addEventListener('message', (e) => {
    if (e.source === frame.contentWindow && e.data?.type === 'kpn-story-lang') setLang(e.data.lang);
  });
  document.getElementById('intro-disclaimer-btn').addEventListener('click', () => dialog.showModal());
  document.getElementById('enter-btn').addEventListener('click', () => {
    frame.srcdoc = ''; // stops the story's timers and animations
    intro.remove();
    document.body.classList.remove('intro-active');
    boot().catch(bootFailed);
    document.getElementById('tab-game')?.focus();
  }, { once: true });
  applyI18n();
  return true;
}

async function boot() {
const kpnCases = await loadUseCases();
const useCases = [EXPLAINER_STUB, GENERATOR_STUB, ...kpnCases];
const player = createPlayer(officeMap, () => !gamePanel.hidden);
const objects = loadObjects(officeMap, useCases);

// "Open in game" from a Library card: switch tab, stand next to the object and open its card.
// Returns false (and changes nothing) when the use case has no map object.
function openInGame(useCaseId) {
  const object = objects.find((o) => o.useCaseId === useCaseId);
  if (!object) return false;
  const spot = standingSpot(officeMap, object);
  if (spot) {
    player.clearPath();
    player.x = spot.x;
    player.y = spot.y;
    player.facing = spot.facing;
  }
  showTab('game');
  mapView.setTarget(player.x, player.y - 8);
  mapView.snap();
  active = nearestInteractable(officeMap, objects, player);
  window.dispatchEvent(new CustomEvent(OPEN_USE_CASE, { detail: { useCaseId, objectId: object.id } }));
  return true;
}

initLibraryUI(document.getElementById('library-list'), {
  useCases: kpnCases,
  hasObject: (id) => objects.some((o) => o.useCaseId === id),
  onOpenInGame: openInGame,
});
initStartPane(document.getElementById('start-pane'));
initGeneratorPane(document.getElementById('generator-pane'), { showTab });
initGovernancePane(document.getElementById('rai-pane'));
applyI18n();
let active = null;
initRules(window, () => active, () => !gamePanel.hidden);
const guide = initGuide(officeMap, document.body);
initCardPanel(document.getElementById('card'), useCases, { introSeen: guide.introSeen, onOpen: openInGame });
initScenarioPlayer({ useCases: kpnCases });
initGeneratorDialog();

// Each bound object has a reward item two tiles to its right: grey silhouette until the case is finished.
const rewardProps = objects
  .map((o) => {
    const rewardId = useCases.find((u) => u.id === o.useCaseId)?.rewardId;
    return rewardId && sprite(`reward-${rewardId}`) ? { useCaseId: o.useCaseId, sprite: `reward-${rewardId}`, x: o.x + 2, y: o.y, w: 1, h: 1 } : null;
  })
  .filter(Boolean);
const SPARKLE_MS = 1200;
const sparkles = new Map();
onProgressChange((e) => {
  if (e.type === 'complete') {
    sparkles.set(e.useCaseId, performance.now());
    playBlip();
  }
  else sparkles.clear();
});

// Short pixel sparkle: four 2px stars twinkling outward around a freshly unlocked reward.
function drawSparkle(ctx, map, p, camX, camY, age) {
  const t = map.tileSize;
  const cx = Math.round(p.x * t + t / 2 - camX);
  const cy = Math.round((p.y + 1) * t - t / 2 - camY);
  const r = 6 + Math.round(age * 10);
  const on = Math.floor(age * 12) % 2 === 0;
  ctx.fillStyle = playerColors().marker;
  [[-r, -r], [r - 2, -r], [-r, r - 2], [r - 2, r - 2]].forEach(([dx, dy]) => {
    ctx.fillRect(cx + dx, cy + dy, 2, 2);
    if (on) ctx.fillRect(cx + dx - 1, cy + dy + 0, 4, 2);
  });
}

function playerColors() {
  const css = getComputedStyle(document.documentElement);
  const v = (name) => css.getPropertyValue(name).trim();
  return { outline: v('--ink'), marker: v('--marker'), done: v('--done'), accent: v('--accent'), onAccent: v('--on-accent') };
}

const npcs = createNpcs(officeMap, npcData.npcs, { reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches });
initNpcTalk(window);
// Objects win over NPCs when both are in range; otherwise the nearest NPC becomes the E target.
// Objects and NPCs share the E key. The one in front of the player wins; otherwise the closer
// one does, so an NPC standing next to a desk can still be talked to. Ties go to the use case.
function pickActive() {
  const object = nearestInteractable(officeMap, objects, player);
  const npc = npcs.nearest(player);
  if (!npc) return object;
  if (!object) return { npc };
  const t = officeMap.tileSize;
  const obj = { dx: (object.x + 0.5) * t - player.x, dy: (object.y + 0.5) * t - player.y };
  const per = { dx: npc.x - player.x, dy: npc.y - player.y };
  const inFront = ({ dx, dy }) => {
    if (player.facing === 'up') return dy < 0 && Math.abs(dx) <= -dy;
    if (player.facing === 'down') return dy > 0 && Math.abs(dx) <= dy;
    if (player.facing === 'left') return dx < 0 && Math.abs(dy) <= -dx;
    return dx > 0 && Math.abs(dy) <= dx;
  };
  if (inFront(per) !== inFront(obj)) return inFront(per) ? { npc } : object;
  return Math.hypot(per.dx, per.dy) < Math.hypot(obj.dx, obj.dy) - 1 ? { npc } : object;
}
const caseRooms = officeMap.rooms.filter((r) => r.type === 'department' || r.type === 'general' || r.type === 'intro');
const signs = new Map(
  caseRooms.map((r) => [r.id, officeMap.props.find((p) => p.sprite.startsWith('sign-') && p.x >= r.x && p.x < r.x + r.w && p.y === r.y - 1)]),
);

// Extra decor props for rooms whose progress has grown.
function decorProps() {
  const done = completedIds();
  return caseRooms.flatMap((r) => decorSpots(officeMap, r).slice(0, decorLevel(roomProgress(r, useCases, done))));
}

// Progress plate ("FINANCE 2/5") above each room sign.
function drawRoomSigns(ctx, camX, camY, colors) {
  const t = officeMap.tileSize;
  const done = completedIds();
  ctx.font = '12px "Jersey 10", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  caseRooms.forEach((r) => {
    const sign = signs.get(r.id);
    const prog = roomProgress(r, useCases, done);
    if (!sign || !prog.total) return;
    const label = `${r.name.toUpperCase()} ${prog.done}/${prog.total}`;
    const w = Math.ceil(ctx.measureText(label).width) + 6;
    const cx = sign.x * t + t - camX;
    const y = sign.y * t - 11 - camY;
    ctx.fillStyle = colors.outline;
    ctx.fillRect(Math.round(cx - w / 2) - 1, y - 1, w + 2, 12);
    ctx.fillStyle = prog.done === prog.total ? colors.done : colors.accent;
    ctx.fillRect(Math.round(cx - w / 2), y, w, 10);
    ctx.fillStyle = colors.onAccent;
    ctx.fillText(label, Math.round(cx), y + 8);
  });
}

// Bobbing arrow above the door of the room picked on first run.
function drawGuideArrow(ctx, now, camX, camY) {
  const id = guide.target();
  const room = officeMap.rooms.find((r) => r.id === id);
  const door = room && doorFor(officeMap, room);
  if (!door) return;
  const t = officeMap.tileSize;
  const bob = Math.round(Math.sin(now / 200) * 3);
  ctx.drawImage(sprite('guide-arrow'), Math.round(door.x * t + t / 2 - 7 - camX), Math.round(door.y * t - 20 - camY + bob));
}

// Click-to-move: a click on a walkable tile walks the player there; a click on a desk or an NPC
// walks next to it and then triggers the same interaction as pressing E. Ignored while a dialog
// is open (the Map overlay has its own jump-to-room click) and when the tile is unreachable.
const canvas = document.getElementById('game');
let missMark = null; // { x, y, at } for the brief "x" on an unreachable click
function tileFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const cam = mapView.camera();
  const t = officeMap.tileSize;
  return {
    col: Math.floor((((e.clientX - rect.left) * canvas.width) / rect.width + cam.x) / t),
    row: Math.floor((((e.clientY - rect.top) * canvas.height) / rect.height + cam.y) / t),
  };
}
// A free tile next to a tile (below first, then the sides), or null.
function adjacentTile(col, row) {
  const sides = [[0, 1], [-1, 0], [1, 0], [0, -1], [-1, 1], [1, 1], [-1, -1], [1, -1]];
  for (const [dx, dy] of sides) {
    const f = feetAt(officeMap, col + dx, row + dy);
    if (!blocked(officeMap, f.x, f.y)) return { col: col + dx, row: row + dy };
  }
  return null;
}
canvas.addEventListener('click', (e) => {
  if (gamePanel.hidden || document.querySelector('dialog[open]')) return;
  const tile = tileFromEvent(e);
  const t = officeMap.tileSize;
  const object = objects.find((o) => o.x === tile.col && (o.y === tile.row || o.y === tile.row + 1));
  const npc = npcs.list.find((n) => Math.floor(n.x / t) === tile.col && Math.floor((n.y - 1) / t) === tile.row);
  let ok = false;
  if (object) {
    const spot = adjacentTile(object.x, object.y);
    ok = Boolean(spot) && player.walkTo(spot, () => {
      player.facing = spot.row > object.y ? 'up' : spot.row < object.y ? 'down' : spot.col < object.x ? 'right' : 'left';
      active = pickActive();
      window.dispatchEvent(new CustomEvent(OPEN_USE_CASE, { detail: { useCaseId: object.useCaseId, objectId: object.id } }));
    });
  } else if (npc) {
    const spot = adjacentTile(tile.col, tile.row);
    ok = Boolean(spot) && player.walkTo(spot, () => {
      const dx = npc.x - player.x;
      const dy = npc.y - player.y;
      player.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      active = pickActive();
      window.dispatchEvent(new CustomEvent(TALK_NPC, { detail: { npc } }));
    });
  } else {
    ok = player.walkTo(tile);
  }
  if (!ok) missMark = { x: (tile.col + 0.5) * t, y: (tile.row + 0.5) * t, at: performance.now() };
});

// Pulsing pixel target where the player is walking to; a small "x" where a click could not go.
function drawTarget(ctx, now, camX, camY, colors) {
  const dest = player.destination();
  if (dest) {
    const x = Math.round(dest.x - camX);
    const y = Math.round(dest.y - camY - 3);
    const r = 4 + (Math.floor(now / 250) % 2);
    ctx.fillStyle = colors.outline;
    ctx.fillRect(x - r - 1, y - 1, 2 * r + 2, 3);
    ctx.fillRect(x - 1, y - r - 1, 3, 2 * r + 2);
    ctx.fillStyle = colors.marker;
    ctx.fillRect(x - r, y, 2 * r, 1);
    ctx.fillRect(x, y - r, 1, 2 * r);
  }
  if (missMark && now - missMark.at < 500) {
    const x = Math.round(missMark.x - camX);
    const y = Math.round(missMark.y - camY);
    ctx.fillStyle = colors.outline;
    for (let i = -3; i <= 3; i++) {
      ctx.fillRect(x + i, y + i, 1, 1);
      ctx.fillRect(x + i, y - i, 1, 1);
    }
  } else missMark = null;
}
const mapView = createMapView(
  document.getElementById('game'),
  document.getElementById('viewport'),
  officeMap,
  (ctx, camX, camY) => {
    const colors = playerColors();
    const t = officeMap.tileSize;
    const props = [...(officeMap.props ?? []), ...decorProps()].filter((p) => {
      const x = p.x * t - camX;
      const y = (p.y + (p.h ?? 1)) * t - camY;
      return x > -80 && x < 1400 && y > -8 && y < 1400;
    });
    // rugs lie on the floor; everything else is depth-sorted with the player by its base line
    props.filter((p) => p.layer === 'floor').forEach((p) => drawProp(ctx, officeMap, p, camX, camY));
    const sorted = [
      ...props.filter((p) => p.layer !== 'floor').map((p) => ({ base: propBase(officeMap, p), draw: () => drawProp(ctx, officeMap, p, camX, camY) })),
      ...npcs.drawables.filter((n) => Math.abs(n.base - player.y) < 1400).map((n) => ({ base: n.base, draw: () => n.draw(ctx, camX, camY) })),
      { base: player.y + 0.5, draw: () => drawPlayer(ctx, player, camX, camY) },
    ].sort((a, b) => a.base - b.base);
    sorted.forEach((s) => s.draw());
    const now = performance.now();
    rewardProps.forEach((p) => {
      const x = p.x * t - camX;
      const y = p.y * t - camY;
      if (x < -40 || x > 1400 || y < -40 || y > 1400) return;
      const unlocked = isCompleted(p.useCaseId);
      drawProp(ctx, officeMap, p, camX, camY, { locked: !unlocked });
      const at = sparkles.get(p.useCaseId);
      if (unlocked && at !== undefined && now - at < SPARKLE_MS) drawSparkle(ctx, officeMap, p, camX, camY, (now - at) / SPARKLE_MS);
    });
    const room = roomAtPixel(officeMap, player.x, player.y - 2);
    if (room) guide.arrive(room.id);
    drawRoomSigns(ctx, camX, camY, colors);
    drawInteractables(ctx, officeMap, objects, active, camX, camY, colors, room, isCompleted);
    if (active?.npc) drawPromptAt(ctx, Math.round(active.npc.x - camX), Math.round(active.npc.y - camY - npcs.spriteHeight(active.npc) - 4), colors);
    drawGuideArrow(ctx, now, camX, camY);
    drawTarget(ctx, now, camX, camY, colors);
  },
);
loadTheme();

initButtons({ container: document.getElementById('bottom-bar'), map: officeMap, useCases, player, mapView });
// `?debug` exposes the live player and NPC list for headless smoke tests (see docs/SMOKE-CHECKLIST.md).
if (new URLSearchParams(location.search).has('debug')) window.__kpnGame = { player, npcs, objects, map: officeMap, camera: () => mapView.camera() };

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (!gamePanel.hidden) {
    player.update(dt);
    npcs.update(dt, player, active?.npc ?? null);
    active = pickActive();
    mapView.setTarget(player.x, player.y - 8);
    mapView.step(dt);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
}

function bootFailed(e) {
  console.error(e);
  const card = document.getElementById('card');
  if (card) card.textContent = `Could not load the KPN use cases: ${e.message}`;
}

if (!initIntro()) boot().catch(bootFailed);
