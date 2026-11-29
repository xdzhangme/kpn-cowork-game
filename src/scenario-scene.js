// Act 1 "Situation" vignette: a small pixel scene composed from the game's own sprites so a player
// grasps the mess in a few seconds without reading. Everything is derived from the use case
// (department room tint, number of input files, deadline / missing-info words in the short copy);
// nothing is hand-drawn per case.
import { sprite } from './art/atlas.js';
import map from './data/office-map.json';

const W = 176;
const H = 88;
const SCALE = 3;
const TILE = 16;

const DEADLINE = /deadline|ahead|today|tomorrow|tonight|week|monday|tuesday|wednesday|thursday|friday|month|quarter|hour|day|late|before|by |soon|urgent|renewal|review/i;
const MISSING = /missing|no |not |unclear|scattered|gap|unknown|nobody|unsure|guess|mixed|confus|contradict|ontbreek|geen|niet|onduidelijk|versnipper|niemand/i;
const VOLUME = /\d{2,}|rows|pages|files|folders|records|tickets|mails|threads|exports|transcripts|regels|pagina|bestanden|mappen|records|exports/i;

// Pixel glyphs drawn with fillRect; 1 = ink pixel.
const Q_MARK = ['111', '..1', '.11', '...', '.1.'];
const BANG = ['1', '1', '1', '.', '1'];

// Folder spots on the floor around the desk, used in order.
const FOLDER_SPOTS = [
  [14, 60],
  [36, 68],
  [134, 64],
  [152, 56],
  [118, 72],
];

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

export function hasDeadline(short) {
  return DEADLINE.test([short.scene, ...(short.tags ?? [])].join(' '));
}

export function hasMissing(short) {
  return MISSING.test([short.scene, ...(short.tags ?? [])].join(' '));
}

/**
 * Draws the vignette for a use case. `files` is the list of input files (length drives the number
 * of folders on the floor), `short` the plain-language short copy (drives the deadline / missing
 * badges). Returns a <canvas> scaled up with crisp pixels.
 */
export function sceneCanvas(uc, { files = [], short = {} } = {}) {
  const base = document.createElement('canvas');
  base.width = W;
  base.height = H;
  const ctx = base.getContext('2d');
  const room = roomFor(uc.meta?.department);
  const tint = room?.tint ?? null;
  const floor = sprite(room ? `floor-${room.floor}` : 'floor', { tint }) ?? sprite('floor');

  // Floor and a strip of back wall.
  for (let y = 0; y < H; y += TILE) for (let x = 0; x < W; x += TILE) if (floor) ctx.drawImage(floor, x, y);
  ctx.fillStyle = 'rgba(19,19,19,0.18)';
  ctx.fillRect(0, 0, W, 10);
  put(ctx, 'window', 10, 0);
  put(ctx, 'window', 150, 0);
  put(ctx, 'pinboard', 64, 0);
  put(ctx, 'plant', 160, 20);
  put(ctx, 'cabinet', 2, 14);

  // Desk with the player behind it, facing us.
  const deskX = 72;
  const deskY = 46;
  put(ctx, 'chair', deskX + 8, deskY - 20);
  put(ctx, 'char-down-0', deskX + 8, deskY - 24);
  put(ctx, 'desk', deskX, deskY);
  put(ctx, 'monitors', deskX, deskY - 10);
  put(ctx, 'mug', deskX + 22, deskY + 2);

  // Input files as folders on the floor, each with a question mark.
  const n = Math.min(Math.max(files.length, 2), FOLDER_SPOTS.length);
  for (let i = 0; i < n; i++) {
    const [x, y] = FOLDER_SPOTS[i];
    put(ctx, 'folders', x, y);
    glyph(ctx, Q_MARK, x + 12, y - 6, '#131313');
  }
  if (VOLUME.test([short.scene, ...(short.tags ?? [])].join(' '))) put(ctx, 'boxes', 150, 36);
  if (hasDeadline(short)) {
    put(ctx, 'clock', 40, 14);
    badge(ctx, 52, 10);
  }
  if (hasMissing(short)) badge(ctx, FOLDER_SPOTS[0][0] + 10, FOLDER_SPOTS[0][1] - 14);

  const out = document.createElement('canvas');
  out.width = W * SCALE;
  out.height = H * SCALE;
  const octx = out.getContext('2d');
  octx.imageSmoothingEnabled = false;
  octx.drawImage(base, 0, 0, W, H, 0, 0, out.width, out.height);
  out.className = 'sc-scene';
  out.setAttribute('role', 'img');
  return out;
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
