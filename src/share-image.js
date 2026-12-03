// Renders "My book" (favourites + ratings) as a 1200x630 PNG with KPN branding.
// Pure canvas drawing with system fonts so it works offline and under file://.
import { t } from './i18n.js';
import { bookEntries, ratingSummary } from './favfeedback.js';

const W = 1200;
const H = 630;
const GREEN = '#00c300';
const INK = '#131313';
const PAPER = '#ffffff';
const SANS = '"Segoe UI", Arial, sans-serif';

function ellipsize(ctx, s, max) {
  if (ctx.measureText(s).width <= max) return s;
  let out = s;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > max) out = out.slice(0, -1);
  return `${out.trimEnd()}…`;
}

function wrap(ctx, s, max, maxLines) {
  const words = String(s).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width > max && cur) { lines.push(cur); cur = w; } else cur = next;
    if (lines.length === maxLines) break;
  }
  if (lines.length < maxLines && cur) lines.push(cur);
  if (lines.length === maxLines && words.join(' ') !== lines.join(' ')) lines[maxLines - 1] = ellipsize(ctx, `${lines[maxLines - 1]} …`, max);
  return lines;
}

const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

export function drawBookImage(useCases) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const entries = bookEntries(useCases);
  const favs = entries.filter((e) => e.favourite);
  const rated = entries.filter((e) => e.stars > 0);
  const { count, avg } = ratingSummary();

  // paper + pixel dots texture
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(0,195,0,0.10)';
  for (let y = 120; y < H; y += 16) for (let x = 0; x < W; x += 16) ctx.fillRect(x, y, 3, 3);

  // header band
  ctx.fillStyle = GREEN;
  ctx.fillRect(0, 0, W, 104);
  ctx.fillStyle = INK;
  ctx.fillRect(0, 104, W, 6);
  ctx.fillStyle = PAPER;
  ctx.font = `700 22px ${SANS}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('kpn', 48, 44);
  ctx.font = `700 40px ${SANS}`;
  ctx.fillText(ellipsize(ctx, t('book.shareTitle'), 760), 48, 86);
  ctx.textAlign = 'right';
  ctx.font = `400 20px ${SANS}`;
  const who = '';
  ctx.fillText(`${who ? `${who} · ` : ''}${new Date().toISOString().slice(0, 10)}`, W - 48, 44);
  ctx.font = `600 20px ${SANS}`;
  ctx.fillText(t('book.shareTagline'), W - 48, 82);
  ctx.textAlign = 'left';

  // left column: favourites
  const colX = 48;
  const colW = 620;
  let y = 160;
  ctx.fillStyle = GREEN;
  ctx.fillRect(colX, y - 26, 6, 28);
  ctx.fillStyle = INK;
  ctx.font = `700 24px ${SANS}`;
  ctx.fillText(`${t('fav.title').toUpperCase()} · ${favs.length}`, colX + 16, y);
  y += 30;
  ctx.font = `400 20px ${SANS}`;
  if (!favs.length) {
    ctx.fillStyle = '#737373';
    ctx.fillText(t('book.noneShort'), colX, y + 8);
  }
  const maxFav = 9;
  favs.slice(0, maxFav).forEach((e) => {
    ctx.fillStyle = '#ffe5ea';
    ctx.fillRect(colX, y - 4, colW, 40);
    ctx.fillStyle = '#d61f3c';
    ctx.font = `700 20px ${SANS}`;
    ctx.fillText('♥', colX + 12, y + 23);
    ctx.fillStyle = INK;
    ctx.font = `700 19px ${SANS}`;
    ctx.fillText(e.id, colX + 40, y + 23);
    ctx.font = `400 19px ${SANS}`;
    ctx.fillText(ellipsize(ctx, `${e.title} · ${e.department}`, colW - 140), colX + 120, y + 23);
    y += 46;
  });
  if (favs.length > maxFav) {
    ctx.fillStyle = '#737373';
    ctx.font = `400 18px ${SANS}`;
    ctx.fillText(`+${favs.length - maxFav}`, colX, y + 14);
  }

  // right column: ratings
  const rx = 720;
  const rw = W - rx - 48;
  y = 160;
  ctx.fillStyle = GREEN;
  ctx.fillRect(rx, y - 26, 6, 28);
  ctx.fillStyle = INK;
  ctx.font = `700 24px ${SANS}`;
  ctx.fillText(`${t('fb.panelTitle').toUpperCase()} · ${count}`, rx + 16, y);
  y += 34;
  ctx.fillStyle = INK;
  ctx.fillRect(rx, y - 10, rw, 86);
  ctx.fillStyle = '#ddff44';
  ctx.font = `700 52px ${SANS}`;
  ctx.fillText(count ? avg.toFixed(1) : '–', rx + 20, y + 48);
  ctx.fillStyle = PAPER;
  ctx.font = `400 20px ${SANS}`;
  ctx.fillText(`/ 5 · ${t('book.avg')}`, rx + 130, y + 48);
  ctx.fillStyle = '#f2b705';
  ctx.font = `400 26px ${SANS}`;
  ctx.fillText(stars(Math.round(avg)), rx + 130, y + 20);
  y += 110;
  ctx.font = `400 18px ${SANS}`;
  if (!rated.length) {
    ctx.fillStyle = '#737373';
    ctx.fillText(t('book.noneShort'), rx, y);
  }
  for (const e of rated.slice(0, 4)) {
    if (y > H - 60) break;
    ctx.fillStyle = '#f2b705';
    ctx.font = `400 20px ${SANS}`;
    ctx.fillText(stars(e.stars), rx, y);
    ctx.fillStyle = INK;
    ctx.font = `700 18px ${SANS}`;
    ctx.fillText(ellipsize(ctx, `${e.id} · ${e.title}`, rw - 130), rx + 125, y);
    y += 26;
    if (e.comment) {
      ctx.fillStyle = '#333333';
      ctx.font = `italic 400 17px ${SANS}`;
      for (const line of wrap(ctx, `“${e.comment}”`, rw, 2)) { ctx.fillText(line, rx, y); y += 22; }
    }
    y += 12;
  }

  // footer
  ctx.fillStyle = INK;
  ctx.fillRect(0, H - 40, W, 40);
  ctx.fillStyle = PAPER;
  ctx.font = `400 16px ${SANS}`;
  ctx.fillText(t('book.shareFooter'), 48, H - 15);
  return canvas;
}

export function bookImageBlob(useCases) {
  const canvas = drawBookImage(useCases);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}
