// Act 1 "Situation" and Act 4 "after" vignettes: small pixel scenes composed from the game's own
// sprites so a player grasps the mess (and later the tidy result) in a few seconds without reading.
// Everything is derived from the use case: an archetype chosen from the title, department,
// capabilities and collaboration scope picks the layout; the department room gives the floor tint;
// the input files, deadline / missing / volume words in the short copy add folders and badges; a
// PRNG seeded from the case id jitters props, picks colleagues and wall decor so the 50 cases all
// look different yet each case always renders identically. Nothing is hand-drawn per case.
import { currentPalette, sprite } from './art/atlas.js';
import { npcSprite, SKIN_TONES } from './art/npc-sprites.js';
import map from './data/office-map.json';

const W = 176;
const H = 88;
const SCALE = 3;
const TILE = 16;
const WALL = 12;

const DEADLINE = /deadline|ahead|today|tomorrow|tonight|week|monday|tuesday|wednesday|thursday|friday|month|quarter|hour|day|late|before|by |soon|urgent|renewal|review/i;
const MISSING = /missing|no |not |unclear|scattered|gap|unknown|nobody|unsure|guess|mixed|confus|contradict|ontbreek|geen|niet|onduidelijk|versnipper|niemand/i;
const VOLUME = /\d{2,}|rows|pages|files|folders|records|tickets|mails|threads|exports|transcripts|regels|pagina|bestanden|mappen|records|exports/i;

// Pixel glyphs drawn with fillRect; 1 = ink pixel.
const Q_MARK = ['111', '..1', '.11', '...', '.1.'];
const BANG = ['1', '1', '1', '.', '1'];
const CHECK = ['....1', '...1.', '1.1..', '.1...'];

// ---------------------------------------------------------------- archetype rules
// First matching row wins. `title` is the English title, `scene` the short copy scene + tags
// (both lower-cased), `dept` the room id, `caps` the capability list, `scope` the collaboration scope.
// Mirrors the table in docs/VISUAL-SPEC.md ("Scene archetypes").
export const ARCHETYPE_RULES = [
  ['ops', ({ title, dept }) => dept === 'noi' || /incident|outage|network|maintenance|capacity/.test(title)],
  ['stage', ({ title, dept, caps }) => /workshop|learning|training|literacy|\bkit\b|session|adoption/.test(title) || (dept === 'pla' && caps.includes('PowerPoint'))],
  ['ledger', ({ title, dept }) => dept === 'fin' || /reconciliation|month-end|close|variance|value-case|pricing|budget|control evidence/.test(title)],
  ['inbox', ({ title, scene }) => /inbox|digest|newsletter|mailbox/.test(title) || /\be-?mail|inbox|mailbox/.test(scene)],
  ['move', ({ title }) => /migration|transition|onboarding|handover|rollout|release|launch/.test(title)],
  ['meeting', ({ title, scope, caps }) => scope !== 'Personal' && (/meeting|checkpoint|status pack|pre-read|decision|weekly/.test(title) || (/review/.test(title) && scope === 'Group' && caps.includes('PowerPoint')))],
  ['counter', ({ title }) => /customer|complaint|service|\blead\b|partner|churn|retention|journey|offer|roaming/.test(title)],
  ['desk', () => true],
];

export const ARCHETYPES = ARCHETYPE_RULES.map(([id]) => id);

/** Scene archetype id for a use case (see ARCHETYPE_RULES). */
export function sceneArchetype(uc, short = {}) {
  const ctx = {
    title: String(uc.en?.title ?? uc.title?.en ?? '').toLowerCase(),
    scene: [short.scene, ...(short.tags ?? [])].filter(Boolean).join(' ').toLowerCase(),
    dept: uc.meta?.department ?? 'general',
    caps: uc.capabilities ?? [],
    scope: uc.collaborationScope ?? uc.en?.collaborationScope ?? 'Group',
  };
  return ARCHETYPE_RULES.find(([, test]) => test(ctx))[0];
}

export function hasDeadline(short) {
  return DEADLINE.test([short.scene, ...(short.tags ?? [])].join(' '));
}

export function hasMissing(short) {
  return MISSING.test([short.scene, ...(short.tags ?? [])].join(' '));
}

const hasVolume = (short) => VOLUME.test([short.scene, ...(short.tags ?? [])].join(' '));

// ---------------------------------------------------------------- seeded randomness
function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rngFor = (uc) => mulberry32(hashSeed(String(uc.id)));
const pick = (rng, list) => list[Math.floor(rng() * list.length)];
const jitter = (rng, n) => Math.round((rng() * 2 - 1) * n);

// ---------------------------------------------------------------- colleagues
const HAIR = ['short', 'curly', 'bun', 'braids', 'long', 'hijab', 'bald'];
const HAIR_COLORS = ['#3a2c28', '#8a4a2c', '#aeb4bc', '#1c1c1c', '#c98a3a'];
const TOPS = ['accent', 'accentDark', 'red', 'leafDark', 'marker', 'done'];

// Builds a deterministic colleague definition; the id doubles as the sprite cache key.
function colleague(rng, tintToken, n) {
  const look = {
    skin: pick(rng, SKIN_TONES),
    hair: pick(rng, HAIR),
    hairColor: pick(rng, HAIR_COLORS),
    top: n === 0 && tintToken ? tintToken : pick(rng, TOPS),
    bottom: pick(rng, ['accentDark', 'ink', 'woodDark']),
    build: pick(rng, ['regular', 'regular', 'broad', 'slim']),
    glasses: rng() < 0.25 ? 'clear' : undefined,
  };
  const key = JSON.stringify(look);
  return { id: `scene-${hashSeed(key).toString(36)}`, kind: 'human', look };
}

function colleagueCount(scope, rng) {
  if (scope === 'Personal') return 1;
  return scope === 'Cross-team' ? 3 : 2 + (rng() < 0.4 ? 1 : 0);
}

// ---------------------------------------------------------------- drawing helpers
function glyph(ctx, rows, x, y, color) {
  ctx.fillStyle = color;
  rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) if (row[rx] === '1') ctx.fillRect(x + rx, y + ry, 1, 1);
  });
}

function put(ctx, name, x, y, opts) {
  const img = sprite(name, opts);
  if (img) ctx.drawImage(img, x, y);
  return img;
}

function roomFor(dept) {
  return (map.rooms ?? []).find((r) => r.id === dept) ?? (map.rooms ?? []).find((r) => r.id === 'general') ?? null;
}

// Red badge with a white "!" (deadline / missing information marker).
function badge(ctx, x, y) {
  ctx.fillStyle = '#d02020';
  ctx.fillRect(x + 1, y, 7, 9);
  ctx.fillRect(x, y + 1, 9, 7);
  glyph(ctx, BANG, x + 4, y + 2, '#fff');
}

// Green badge with a white check (Act 4: done).
function checkBadge(ctx, x, y) {
  ctx.fillStyle = currentPalette().done;
  ctx.fillRect(x + 1, y, 9, 11);
  ctx.fillRect(x, y + 1, 11, 9);
  glyph(ctx, CHECK, x + 3, y + 3, '#fff');
}

// Small "?" over an object (unknown content) or over a colleague's head (open question).
const qmark = (ctx, x, y) => glyph(ctx, Q_MARK, x, y, '#131313');

function npc(ctx, def, x, y, facing = 'down') {
  const img = npcSprite(def, facing, 0)?.canvas;
  if (img) ctx.drawImage(img, x, y);
}

// Output artifact sprites in capability order (Act 4).
const ARTIFACT = { word: 'doc-word', powerpoint: 'doc-slide', excel: 'doc-excel', outlook: 'envelope-done', teams: 'doc-teams', dashboard: 'doc-dash', html: 'doc-dash' };
const CAP_ORDER = ['Word', 'PowerPoint', 'Excel', 'Outlook', 'Teams', 'Dashboard', 'HTML'];

function artifacts(caps) {
  const list = CAP_ORDER.filter((c) => (caps ?? []).includes(c)).map((c) => ARTIFACT[c.toLowerCase()]);
  return [...new Set(list.length ? list : ['doc-word'])].slice(0, 3);
}

// ---------------------------------------------------------------- scene state
function makeScene(uc, { files, short, after }) {
  const room = roomFor(uc.meta?.department);
  const tint = room?.tint ?? null;
  const rng = rngFor(uc);
  const scope = uc.collaborationScope ?? uc.en?.collaborationScope ?? 'Group';
  const count = colleagueCount(scope, rng);
  const tintToken = tint ? `tint${tint[0].toUpperCase()}${tint.slice(1)}` : null;
  const people = Array.from({ length: 3 }, (_, i) => colleague(rng, tintToken, i));
  return {
    uc,
    rng,
    tint,
    room,
    after,
    short,
    scope,
    count,
    people,
    caps: uc.capabilities ?? [],
    files: Math.min(Math.max(files.length, 2), 5),
    deadline: hasDeadline(short),
    missing: hasMissing(short),
    volume: hasVolume(short),
    arts: artifacts(uc.capabilities),
    dx: jitter(rng, 5),
    decor: pick(rng, [
      ['window', 'poster'],
      ['window', 'frame'],
      ['pinboard', 'window'],
      ['poster', 'window'],
      ['frame', 'pinboard'],
    ]),
  };
}

// Floor tiles in the department pattern + tint, a wall band and two decor items in the corners.
function drawRoom(ctx, s) {
  const pal = currentPalette();
  const floor = sprite(s.room ? `floor-${s.room.floor}` : 'floor', { tint: s.tint }) ?? sprite('floor');
  for (let y = 0; y < H; y += TILE) for (let x = 0; x < W; x += TILE) if (floor) ctx.drawImage(floor, x, y);
  ctx.fillStyle = pal.wall;
  ctx.fillRect(0, 0, W, WALL);
  ctx.fillStyle = pal.outline;
  ctx.fillRect(0, WALL, W, 1);
  ctx.fillStyle = 'rgba(19,19,19,0.08)';
  ctx.fillRect(0, WALL + 1, W, 2);
  put(ctx, s.deadline ? 'clock' : s.decor[0], 4, -1);
  if (s.deadline && !s.after) badge(ctx, 14, 2);
  put(ctx, s.decor[1], 156, -1);
}

// Folders (one per input file) with "?" glyphs; Act 4 replaces them with nothing.
function folders(ctx, s, spots) {
  if (s.after) return;
  const n = Math.min(s.files, spots.length);
  for (let i = 0; i < n; i++) {
    const [x, y] = spots[i];
    put(ctx, 'folders', x, y);
    qmark(ctx, x + 12, y - 6);
  }
  if (s.missing) badge(ctx, spots[0][0] + 10, spots[0][1] - 14);
}

// Output artifacts laid out from (x, y) stepping `step` px.
function outputs(ctx, s, x, y, step = 14) {
  s.arts.forEach((name, i) => put(ctx, name, x + i * step, y));
}

// Sitting / standing colleague with an open question above the head in Act 1.
function person(ctx, s, i, x, y, facing, { afterFacing = facing, ask = true } = {}) {
  npc(ctx, s.people[i], x, y, s.after ? afterFacing : facing);
  if (!s.after && ask) qmark(ctx, x + 6, y - 7);
}

// ---------------------------------------------------------------- layouts
const LAYOUTS = {
  // (a) Lone desk buried in folders.
  desk(ctx, s) {
    const x = 72 + s.dx;
    const y = 46;
    put(ctx, 'cabinet', 2, 14);
    put(ctx, s.after ? 'plant' : 'lamp', 160, 22);
    if (s.volume && !s.after) put(ctx, 'boxes', 148, 36);
    if (s.count > 1 && !s.after) person(ctx, s, 1, x + 44, 26, 'left');
    put(ctx, 'chair', x + 8, y - 20);
    put(ctx, 'char-down-0', x + 8, y - 24);
    put(ctx, 'desk', x, y);
    put(ctx, 'mug', x + 22, y + 2);
    folders(ctx, s, [[x - 58, 60], [x - 36, 68], [x + 62, 64], [x + 80, 56], [x + 46, 72]]);
    if (s.after) outputs(ctx, s, x - 20, 62, 16);
  },

  // (b) Meeting table with colleagues and a whiteboard.
  meeting(ctx, s) {
    const x = 56 + s.dx;
    const y = 36;
    put(ctx, s.after ? 'whiteboard' : 'sticky-wall', 72, -1);
    if (!s.after) qmark(ctx, 100, 3);
    put(ctx, 'plant-bush', 4, 30);
    const seats = s.count === 3 ? [0, 1, 2] : [0, 2];
    seats.forEach((seat, i) => person(ctx, s, i, x + 5 + seat * 17, 18, 'down'));
    put(ctx, 'meeting-table', x, y);
    put(ctx, 'char-up-0', x + 22, y + 16);
    if (s.after) outputs(ctx, s, x + 12, y + 8, 14);
    else {
      put(ctx, 'folders', x + 10, y + 6);
      qmark(ctx, x + 22, y);
      put(ctx, 'folders', x + 40, y + 8);
      if (s.files > 3) put(ctx, 'folders', x + 44, y - 6);
    }
    if (s.missing && !s.after) badge(ctx, x + 56, y - 4);
    if (s.volume && !s.after) put(ctx, 'boxes', 150, 56);
  },

  // (c) Wall of envelopes and a full inbox tray.
  inbox(ctx, s) {
    const x = 64 + s.dx;
    const y = 48;
    put(ctx, 'printer', 150, 18);
    if (!s.after) for (let i = 0; i < 4; i++) put(ctx, 'envelope', 28 + i * 24 + (i % 2) * 3, -2 + (i % 2));
    put(ctx, 'chair', x + 8, y - 20);
    put(ctx, 'char-down-0', x + 8, y - 24);
    put(ctx, 'desk', x, y);
    put(ctx, 'inbox-tray', x + 20, y - 8);
    if (s.count > 1) person(ctx, s, 1, x + 52, 30, 'left', { ask: false });
    if (s.after) {
      for (let i = 0; i < 3; i++) put(ctx, 'envelope-done', x - 40 + i * 20, 66);
      outputs(ctx, s, x + 48, 64, 16);
    } else {
      const spots = [[x - 52, 58], [x - 36, 70], [x - 18, 64], [x + 40, 70], [x + 58, 60], [x + 76, 70], [x - 50, 40], [x + 86, 48]];
      const n = Math.min(2 + s.files, spots.length);
      for (let i = 0; i < n; i++) put(ctx, 'envelope', spots[i][0] + jitter(s.rng, 2), spots[i][1] + jitter(s.rng, 2));
      qmark(ctx, x + 36, y - 16);
      if (s.missing) badge(ctx, x - 30, 46);
    }
  },

  // (d) Spreadsheet wall, calculator and binder stacks.
  ledger(ctx, s) {
    const x = 80 + s.dx;
    const y = 46;
    for (let i = 0; i < 4; i++) put(ctx, 'sheet', 28 + i * 18, -1);
    if (!s.after) qmark(ctx, 52, 3);
    put(ctx, 'ledger', x - 18, y + 4);
    put(ctx, 'calculator', x + 32, y + 4);
    put(ctx, 'safe', 2, 20);
    put(ctx, 'chair', x + 8, y - 20);
    put(ctx, 'char-down-0', x + 8, y - 24);
    put(ctx, 'desk', x, y);
    if (s.count > 1) person(ctx, s, 1, x - 46, 24, 'right');
    if (s.after) {
      put(ctx, 'binder-stack', 150, 60);
      outputs(ctx, s, x - 8, 66, 16);
    } else {
      put(ctx, 'binder-stack', 16, 54);
      put(ctx, 'binder-stack', 32, 66);
      put(ctx, 'binder-stack', 148, 58);
      if (s.files > 3) put(ctx, 'binder-stack', 132, 68);
      qmark(ctx, 46, 52);
      if (s.missing) badge(ctx, 24, 40);
      if (s.volume) put(ctx, 'boxes', 160, 36);
    }
  },

  // (e) Server rack, antenna and a status panel with alarms.
  ops(ctx, s) {
    const x = 36 + s.dx;
    const y = 48;
    put(ctx, 'status-panel', 60, -1);
    if (s.after) {
      ctx.fillStyle = currentPalette().done;
      ctx.fillRect(69, 4, 2, 2);
      ctx.fillRect(85, 4, 2, 2);
    } else qmark(ctx, 96, 3);
    put(ctx, 'antenna', 118, 10);
    put(ctx, s.after ? 'server' : 'server-lights', 136, 20);
    put(ctx, s.after ? 'server' : 'server-lights', 152, 20);
    put(ctx, 'chair', x + 8, y - 20);
    put(ctx, 'char-down-0', x + 8, y - 24);
    put(ctx, 'desk', x, y);
    if (s.count > 1) person(ctx, s, 1, 100, 46, 'left');
    if (s.count > 2) person(ctx, s, 2, 122, 56, 'left');
    folders(ctx, s, [[x + 36, 66], [x - 26, 60], [x + 54, 72], [x - 10, 70], [x + 60, 50]]);
    if (s.after) outputs(ctx, s, x + 38, 64, 16);
    if (s.volume && !s.after) put(ctx, 'ticket-stack', x + 70, 60);
  },

  // (f) Service counter with waiting customers and a ticket pile.
  counter(ctx, s) {
    const x = 72 + s.dx;
    const y = 36;
    put(ctx, 'poster', 72, -1);
    put(ctx, 'vending-blue', 2, 14);
    put(ctx, 'char-down-0', x + 8, y - 16);
    put(ctx, 'counter', x, y);
    put(ctx, 'phone', x - 16, y + 10);
    const faces = s.after ? 'down' : 'up';
    const spots = [[x + 4, y + 18], [x + 24, y + 26], [x + 44, y + 16]];
    for (let i = 0; i < s.count; i++) person(ctx, s, i, spots[i][0], spots[i][1], faces, { ask: i === 0 });
    if (s.after) outputs(ctx, s, x + 36, y + 2, 14);
    else {
      put(ctx, 'ticket-stack', x + 36, y + 2);
      put(ctx, 'ticket-stack', x + 48, y + 8);
      if (s.files > 3) put(ctx, 'ticket-stack', 150, 64);
      qmark(ctx, x + 50, y - 6);
      if (s.missing) badge(ctx, x - 12, y - 4);
      if (s.volume) put(ctx, 'boxes', 154, 40);
    }
  },

  // (g) Boxes, a trolley and a checklist (migration / onboarding / rollout).
  move(ctx, s) {
    const x = 48 + s.dx;
    put(ctx, 'pinboard', 76, -1);
    put(ctx, 'checklist', 100, 52);
    if (!s.after) qmark(ctx, 112, 46);
    if (s.after) {
      put(ctx, 'crate-stack', 140, 24);
      put(ctx, 'boxes', 156, 48);
      put(ctx, 'boxes', 140, 60);
      put(ctx, 'trolley', x + 24, 56);
      put(ctx, 'char-down-0', x, 38);
      outputs(ctx, s, 24, 64, 16);
    } else {
      put(ctx, 'crate-stack', 140, 22);
      put(ctx, 'boxes', 14, 30 + jitter(s.rng, 3));
      put(ctx, 'boxes', 30, 54 + jitter(s.rng, 3));
      put(ctx, 'boxes', 128, 50);
      if (s.files > 3) put(ctx, 'boxes', 156, 62);
      if (s.volume) put(ctx, 'crate-stack', 4, 56);
      put(ctx, 'char-right-0', x, 38);
      put(ctx, 'trolley', x + 16, 46);
      put(ctx, 'folders', 70, 68);
      qmark(ctx, 82, 62);
      if (s.missing) badge(ctx, 24, 44);
    }
    if (s.count > 1) person(ctx, s, 1, 112, 24, 'left');
    if (s.count > 2) person(ctx, s, 2, 86, 30, 'right');
  },

  // (h) Presentation screen, lectern and rows of chairs.
  stage(ctx, s) {
    const x = 72 + s.dx;
    put(ctx, 'screen', x, 0);
    if (s.after) put(ctx, s.arts[0], x + 8, 4);
    else qmark(ctx, x + 14, 6);
    put(ctx, 'plant', 2, 20);
    put(ctx, 'char-down-0', x + 44, 16);
    put(ctx, 'lectern', x + 44, 28);
    const rows = [[x - 36, 56], [x + 4, 60]];
    const seats = [[0, 0], [1, 2], [0, 2]].slice(0, s.count);
    seats.forEach(([row, seat], i) => person(ctx, s, i, rows[row][0] + seat * 11 - 2, rows[row][1] - 12, 'up', { afterFacing: 'down', ask: i === 0 }));
    rows.forEach(([rx, ry]) => put(ctx, 'chair-row', rx, ry));
    if (s.after) outputs(ctx, s, x + 64, 50, 14);
    else {
      put(ctx, 'folders', x + 66, 52);
      qmark(ctx, x + 78, 46);
      if (s.files > 3) put(ctx, 'folders', x + 80, 64);
      if (s.missing) badge(ctx, x + 36, 44);
      if (s.volume) put(ctx, 'boxes', 150, 30);
    }
  },
};

// ---------------------------------------------------------------- canvases
function render(uc, { files = [], short = {}, after = false } = {}) {
  const base = document.createElement('canvas');
  base.width = W;
  base.height = H;
  const ctx = base.getContext('2d');
  const s = makeScene(uc, { files, short, after });
  const archetype = sceneArchetype(uc, short);
  drawRoom(ctx, s);
  LAYOUTS[archetype](ctx, s);
  if (after) checkBadge(ctx, W - 16, H - 16);

  const out = document.createElement('canvas');
  out.width = W * SCALE;
  out.height = H * SCALE;
  const octx = out.getContext('2d');
  octx.imageSmoothingEnabled = false;
  octx.drawImage(base, 0, 0, W, H, 0, 0, out.width, out.height);
  out.className = after ? 'sc-scene sc-scene--after' : 'sc-scene';
  out.dataset.archetype = archetype;
  out.dataset.phase = after ? 'after' : 'before';
  out.setAttribute('role', 'img');
  return out;
}

/**
 * Act 1 vignette for a use case. `files` is the list of input files (length drives the number of
 * folders / envelopes / binders), `short` the plain-language short copy (deadline, missing and
 * volume signals). Returns a <canvas> scaled up with crisp pixels.
 */
export function sceneCanvas(uc, opts = {}) {
  return render(uc, { ...opts, after: false });
}

/** Act 4 vignette: same archetype, seed and room, but tidy, with the output artifacts and a green check. */
export function afterSceneCanvas(uc, opts = {}) {
  return render(uc, { ...opts, after: true });
}

// The player's face for the speech bubble, scaled up with crisp pixels.
export function playerPortrait(scale = 3) {
  const img = sprite('char-down-0');
  const out = document.createElement('canvas');
  if (!img) return out;
  out.width = img.width * scale;
  out.height = img.height * scale;
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, img.width, img.height, 0, 0, out.width, out.height);
  out.className = 'sc-portrait';
  out.setAttribute('aria-hidden', 'true');
  return out;
}
