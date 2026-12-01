// Small props for the Act 1 / Act 4 scenario vignettes (src/scenario-scene.js), authored as the same
// indexed character grids as src/art/sprites.js (palette letters from palette.js, '.' transparent).
// They are spread into the main sprite table so `sprite(name)` renders and caches them like any prop.
// Original pixel art; nothing here is copied or traced from any reference artwork.

function draw(w, h, fn) {
  const g = Array.from({ length: h }, () => Array(w).fill('.'));
  const d = {
    px(x, y, c) {
      if (x >= 0 && y >= 0 && x < w && y < h) g[y][x] = c;
    },
    rect(x, y, rw, rh, c) {
      for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) d.px(i, j, c);
    },
    box(x, y, bw, bh, fill, { hl, sh } = {}) {
      d.rect(x, y, bw, bh, 'o');
      d.rect(x + 1, y + 1, bw - 2, bh - 2, fill);
      if (hl) d.rect(x + 1, y + 1, bw - 2, 1, hl);
      if (sh) d.rect(x + 1, y + bh - 2, bw - 2, 1, sh);
    },
  };
  fn(d);
  return g.map((r) => r.join(''));
}

// Closed envelope lying flat (inbox walls, mail piles).
const envelope = () =>
  draw(16, 16, (d) => {
    d.box(1, 4, 14, 9, 'W', { sh: 'P' });
    d.rect(2, 5, 12, 1, 'P');
    for (let i = 0; i < 6; i++) {
      d.px(2 + i, 5 + i, 'o');
      d.px(13 - i, 5 + i, 'o');
    }
    d.rect(7, 10, 2, 1, 'o');
    d.px(12, 6, 'r');
  });

// Envelope stamped with a green check (sent / handled).
const envelopeDone = () =>
  draw(16, 16, (d) => {
    d.box(1, 4, 14, 9, 'W', { sh: 'P' });
    for (let i = 0; i < 6; i++) {
      d.px(2 + i, 5 + i, 'o');
      d.px(13 - i, 5 + i, 'o');
    }
    d.rect(9, 0, 7, 7, 'd');
    d.rect(10, 1, 5, 5, 'd');
    d.px(10, 3, 'W');
    d.px(11, 4, 'W');
    d.px(12, 3, 'W');
    d.px(13, 2, 'W');
    d.px(14, 1, 'W');
  });

// Letter tray with a leaning stack of paper.
const inboxTray = () =>
  draw(16, 16, (d) => {
    d.rect(1, 9, 14, 6, 'o');
    d.rect(2, 10, 12, 4, 'P');
    d.rect(2, 10, 12, 1, 'p');
    d.rect(3, 4, 10, 6, 'W');
    d.rect(3, 4, 10, 1, 'o');
    d.rect(3, 4, 1, 6, 'o');
    d.rect(12, 4, 1, 6, 'o');
    d.rect(5, 6, 6, 1, 'P');
    d.rect(5, 8, 4, 1, 'P');
    d.rect(4, 2, 10, 2, 'W');
    d.rect(4, 2, 10, 1, 'o');
  });

// Three ring binders stacked flat, spines towards us.
const binderStack = () =>
  draw(16, 16, (d) => {
    const colours = ['a', 'r', 'm'];
    colours.forEach((c, i) => {
      const y = 11 - i * 4;
      d.box(1 + i, y, 14 - i * 2, 5, c, { hl: 'W' });
      d.rect(3 + i, y + 2, 2, 1, 'W');
      d.rect(7 + i, y + 2, 4, 1, 'W');
    });
  });

// Spreadsheet sheet: white page with a header band and grid cells.
const sheet = () =>
  draw(16, 16, (d) => {
    d.box(1, 1, 14, 14, 'W');
    d.rect(2, 2, 12, 2, 'd');
    for (let y = 5; y < 14; y += 2) d.rect(2, y, 12, 1, 'P');
    d.rect(5, 2, 1, 12, 'P');
    d.rect(9, 2, 1, 12, 'P');
    d.rect(10, 9, 3, 1, 'r');
  });

// Pocket calculator.
const calculator = () =>
  draw(16, 16, (d) => {
    d.box(3, 1, 10, 14, 'P', { hl: 'p', sh: 'o' });
    d.rect(4, 2, 8, 3, 'c');
    d.rect(5, 3, 5, 1, 'i');
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) d.px(5 + c * 3, 7 + r * 2, r === 2 && c === 2 ? 'r' : 'i');
  });

// Desk phone with the handset off the hook.
const phone = () =>
  draw(16, 16, (d) => {
    d.box(2, 7, 12, 8, 'i', { hl: 'o' });
    d.rect(4, 9, 4, 3, 'c');
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) d.px(9 + c * 2, 9 + r * 2, 'W');
    d.rect(1, 3, 14, 3, 'i');
    d.rect(1, 2, 3, 2, 'i');
    d.rect(12, 2, 3, 2, 'i');
    d.rect(2, 4, 12, 1, 'o');
  });

// Stack of service tickets / slips in alternating colours.
const ticketStack = () =>
  draw(16, 16, (d) => {
    const cs = ['m', 'W', 'r', 'W', 'c'];
    cs.forEach((c, i) => {
      const y = 12 - i * 2;
      d.rect(2 + (i % 2), y, 11, 3, 'o');
      d.rect(3 + (i % 2), y + 1, 9, 1, c);
    });
    d.rect(5, 2, 1, 1, 'o');
    d.rect(10, 2, 1, 1, 'o');
  });

// Radio mast with a dish and a status lamp.
const antenna = () =>
  draw(16, 32, (d) => {
    d.rect(7, 2, 2, 28, 'o');
    d.rect(5, 28, 6, 3, 'o');
    d.rect(4, 30, 8, 2, 'P');
    for (const y of [8, 14, 20]) {
      d.rect(4, y, 8, 1, 'o');
      d.px(4, y + 1, 'o');
      d.px(11, y + 1, 'o');
    }
    d.rect(9, 10, 4, 5, 'P');
    d.rect(10, 11, 2, 3, 'W');
    d.px(13, 12, 'o');
    d.rect(7, 0, 2, 2, 'r');
    d.px(6, 1, 'r');
    d.px(9, 1, 'r');
  });

// Server cabinet with an alert column (red and amber lamps).
const serverLights = () =>
  draw(16, 32, (d) => {
    d.box(1, 2, 14, 30, 'P', { hl: 'W' });
    for (let y = 5; y < 28; y += 5) {
      d.rect(3, y, 10, 3, 'o');
      d.rect(4, y + 1, 4, 1, 'c');
      d.px(10, y + 1, y === 10 || y === 20 ? 'r' : 'm');
      d.px(11, y + 1, y === 15 ? 'r' : 'd');
    }
    d.rect(2, 29, 12, 1, 'o');
  });

// Status wall panel: a row of lamps, mostly green with two red.
const statusPanel = () =>
  draw(32, 16, (d) => {
    d.box(1, 2, 30, 12, 'i', { hl: 'o' });
    const lamps = ['d', 'd', 'r', 'd', 'm', 'd', 'r', 'd'];
    lamps.forEach((c, i) => {
      d.rect(3 + i * 3 + (i > 3 ? 2 : 0), 5, 2, 2, c);
      d.rect(3 + i * 3 + (i > 3 ? 2 : 0), 9, 2, 1, 'o');
    });
    d.rect(3, 11, 26, 1, 'c');
  });

// Hand trolley loaded with two boxes.
const trolley = () =>
  draw(16, 16, (d) => {
    d.rect(13, 1, 1, 12, 'o');
    d.rect(11, 1, 3, 1, 'o');
    d.box(2, 2, 10, 5, 'b', { hl: 'W' });
    d.box(1, 7, 12, 5, 'b', { hl: 'W' });
    d.rect(6, 3, 1, 3, 'B');
    d.rect(7, 8, 1, 3, 'B');
    d.rect(1, 12, 13, 1, 'o');
    d.rect(2, 13, 3, 3, 'i');
    d.rect(10, 13, 3, 3, 'i');
    d.px(3, 14, 'P');
    d.px(11, 14, 'P');
  });

// Clipboard checklist with ticked and open rows.
const checklist = () =>
  draw(16, 16, (d) => {
    d.box(2, 1, 12, 14, 'b', { sh: 'B' });
    d.rect(4, 3, 8, 11, 'W');
    d.rect(6, 0, 4, 2, 'o');
    d.rect(7, 1, 2, 1, 'P');
    const rows = ['d', 'd', 'r', 'o'];
    rows.forEach((c, i) => {
      d.px(5, 5 + i * 2, c);
      d.rect(7, 5 + i * 2, 4, 1, 'P');
    });
  });

// Lectern seen from the audience.
const lectern = () =>
  draw(16, 24, (d) => {
    d.box(2, 2, 12, 5, 'B', { hl: 'b' });
    d.rect(4, 3, 8, 2, 'W');
    d.rect(5, 4, 5, 1, 'P');
    d.box(4, 7, 8, 15, 'b', { hl: 'W', sh: 'B' });
    d.rect(7, 10, 2, 7, 'B');
    d.rect(2, 22, 12, 2, 'o');
  });

// Presentation screen on the wall with a title and a bar chart slide.
const screen = () =>
  draw(32, 24, (d) => {
    d.rect(0, 0, 32, 2, 'o');
    d.box(1, 2, 30, 20, 'W', { sh: 'P' });
    d.rect(4, 5, 12, 2, 'i');
    d.rect(4, 9, 20, 1, 'P');
    d.rect(4, 11, 16, 1, 'P');
    d.rect(5, 18, 3, 2, 'a');
    d.rect(9, 16, 3, 4, 'a');
    d.rect(13, 14, 3, 6, 'd');
    d.rect(17, 17, 3, 3, 'a');
    d.rect(24, 5, 4, 4, 'm');
    d.rect(14, 22, 4, 2, 'o');
  });

// Row of three audience chairs seen from behind.
const chairRow = () =>
  draw(32, 16, (d) => {
    for (let i = 0; i < 3; i++) {
      const x = 1 + i * 11;
      d.box(x, 2, 9, 7, 'A', { hl: 'a' });
      d.box(x, 8, 9, 4, 'a', { hl: 'W' });
      d.rect(x + 1, 12, 1, 3, 'o');
      d.rect(x + 7, 12, 1, 3, 'o');
    }
  });

// Wall sign: question mark board (unknowns on the wall, meeting / move scenes).
const stickyWall = () =>
  draw(32, 16, (d) => {
    d.box(1, 1, 30, 13, 'p', { sh: 'P' });
    const cs = ['m', 'c', 'm', 'r', 'c', 'm', 'r', 'c', 'm', 'c'];
    cs.forEach((c, i) => {
      const x = 3 + (i % 5) * 5;
      const y = 3 + Math.floor(i / 5) * 5;
      d.rect(x, y, 4, 4, c);
      d.rect(x, y, 4, 1, 'W');
    });
  });

// Wall screen showing a dashboard with tiles and a line.
const dashboard = () =>
  draw(32, 16, (d) => {
    d.box(1, 1, 30, 13, 'i', { hl: 'o' });
    d.rect(3, 3, 8, 4, 'c');
    d.rect(12, 3, 8, 4, 'd');
    d.rect(21, 3, 8, 4, 'm');
    d.rect(3, 9, 26, 4, 'P');
    for (let i = 0; i < 12; i++) d.px(4 + i * 2, 12 - (i % 4), 'd');
  });

// ---- Act 4 output artifacts (16x16) ----
const docWord = () =>
  draw(16, 16, (d) => {
    d.box(2, 0, 12, 16, 'W', { sh: 'P' });
    d.rect(3, 1, 10, 3, 'a');
    d.rect(4, 2, 3, 1, 'W');
    for (let y = 6; y < 14; y += 2) d.rect(4, y, y === 12 ? 5 : 8, 1, 'P');
  });

const docExcel = () =>
  draw(16, 16, (d) => {
    d.box(2, 0, 12, 16, 'W', { sh: 'P' });
    d.rect(3, 1, 10, 3, 'd');
    for (let y = 5; y < 14; y += 2) d.rect(3, y, 10, 1, 'P');
    d.rect(6, 1, 1, 14, 'P');
    d.rect(10, 1, 1, 14, 'P');
  });

const docSlide = () =>
  draw(16, 16, (d) => {
    d.box(0, 2, 16, 12, 'W', { sh: 'P' });
    d.rect(1, 3, 14, 3, 'm');
    d.rect(2, 4, 5, 1, 'W');
    d.rect(3, 9, 2, 3, 'a');
    d.rect(6, 8, 2, 4, 'd');
    d.rect(9, 7, 2, 5, 'a');
    d.rect(12, 9, 2, 3, 'A');
  });

const docTeams = () =>
  draw(16, 16, (d) => {
    d.box(1, 2, 14, 12, 'W', { sh: 'P' });
    d.rect(2, 3, 12, 3, 'A');
    d.rect(3, 4, 3, 1, 'W');
    d.rect(3, 8, 4, 3, 'a');
    d.rect(8, 8, 5, 1, 'P');
    d.rect(8, 10, 4, 1, 'P');
    d.rect(11, 0, 4, 4, 'd');
    d.px(12, 2, 'W');
    d.px(13, 1, 'W');
  });

const docDash = () =>
  draw(16, 16, (d) => {
    d.box(1, 2, 14, 12, 'i', { hl: 'o' });
    d.rect(3, 4, 4, 3, 'c');
    d.rect(8, 4, 5, 3, 'd');
    d.rect(3, 9, 10, 3, 'P');
    for (let i = 0; i < 5; i++) d.px(4 + i * 2, 11 - (i % 3), 'd');
  });

export const SCENE_PROPS = {
  envelope: envelope(),
  'envelope-done': envelopeDone(),
  'inbox-tray': inboxTray(),
  'binder-stack': binderStack(),
  sheet: sheet(),
  calculator: calculator(),
  phone: phone(),
  'ticket-stack': ticketStack(),
  antenna: antenna(),
  'server-lights': serverLights(),
  'status-panel': statusPanel(),
  trolley: trolley(),
  checklist: checklist(),
  lectern: lectern(),
  screen: screen(),
  'chair-row': chairRow(),
  'sticky-wall': stickyWall(),
  dashboard: dashboard(),
  'doc-word': docWord(),
  'doc-excel': docExcel(),
  'doc-slide': docSlide(),
  'doc-teams': docTeams(),
  'doc-dash': docDash(),
};
