// Asset-Swappable 2D Pixel-Art Sprite Layer for ROG
// Bakes crisp Dark Souls / Blasphemous-inspired pixel-art sprites from readable
// character matrices + palette maps into offscreen canvases (imageSmoothingEnabled = false),
// while exposing first-class external PNG sprite-sheet override hooks.

export const PALETTE = Object.freeze({
  '.': null,
  ' ': null,

  // Ink outlines & deep visor shadows
  k: '#0d0a10',
  K: '#1a1520',

  // Knight weathered gothic steel plate & blade
  s: '#3a3946',
  S: '#606273',
  m: '#9599a8',
  w: '#d9e0ea',
  W: '#fff4dc',

  // Knight / Warden crimson-charcoal cloth & tattered banners
  r: '#4a141c',
  R: '#89202b',
  c: '#bd343b',

  // Oiled leather, hilts & tarnished antique gold trim
  b: '#2c1e1a',
  B: '#573a2b',
  g: '#9b7032',
  G: '#dfb254',

  // Fire, embers & glowing Estus amber
  o: '#c2461a',
  O: '#ef7b22',
  y: '#f7ba3c',
  Y: '#fff19c',

  // Hollow tattered rags, sunken bone & corroded iron rust
  h: '#2c2426',
  H: '#504547',
  a: '#7c706b',
  A: '#b2a69c',
  u: '#4a241b',
  U: '#7d3d25',
  t: '#aa5a34',
  e: '#e03b2b',
  E: '#ff813b',

  // Gothic stonework, charred wood, wrought iron & empty flask glass
  d: '#18151d',
  D: '#2a2531',
  n: '#423c4a',
  N: '#615866',
  p: '#85777e',
  v: '#3c271f',
  V: '#614030',
  z: '#895b42',
  q: '#262a31',
  Q: '#4c535f',
  x: '#1e2c29',
  X: '#465d58',
  l: '#88a8a0',
});

// ---------------------------------------------------------------------------
// Pixel-art matrix composition helpers
// ---------------------------------------------------------------------------

function createGrid(w, h) {
  return Array.from({ length: h }, () => new Array(w).fill('.'));
}

function setPx(grid, x, y, ch) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (iy >= 0 && iy < grid.length && ix >= 0 && ix < grid[0].length) {
    grid[iy][ix] = ch;
  }
}

function rect(grid, x, y, w, h, ch) {
  for (let row = 0; row < h; row++) {
    for (let col = 0; col < w; col++) {
      setPx(grid, x + col, y + row, ch);
    }
  }
}

function blit(grid, matrix, ox, oy) {
  for (let row = 0; row < matrix.length; row++) {
    const line = matrix[row];
    for (let col = 0; col < line.length; col++) {
      const ch = line[col];
      if (ch !== '.' && ch !== ' ') {
        setPx(grid, ox + col, oy + row, ch);
      }
    }
  }
}

function drawLine(grid, x0, y0, x1, y1, ch) {
  let ix0 = Math.round(x0);
  let iy0 = Math.round(y0);
  const ix1 = Math.round(x1);
  const iy1 = Math.round(y1);
  const dx = Math.abs(ix1 - ix0);
  const dy = Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx - dy;

  while (true) {
    setPx(grid, ix0, iy0, ch);
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      ix0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      iy0 += sy;
    }
  }
}

function applyOutline(grid, outlineChar = 'k', ignoreChars = null) {
  const h = grid.length;
  const w = grid[0].length;
  const toOutline = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y][x] !== '.') continue;
      let touchesOpaque = false;
      const neighbors = [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ];
      for (let i = 0; i < neighbors.length; i++) {
        const nx = neighbors[i][0];
        const ny = neighbors[i][1];
        if (ny >= 0 && ny < h && nx >= 0 && nx < w) {
          const ch = grid[ny][nx];
          if (ch !== '.' && ch !== outlineChar && (!ignoreChars || !ignoreChars.has(ch))) {
            touchesOpaque = true;
            break;
          }
        }
      }
      if (touchesOpaque) toOutline.push([x, y]);
    }
  }

  for (let i = 0; i < toOutline.length; i++) {
    grid[toOutline[i][1]][toOutline[i][0]] = outlineChar;
  }
}

function toMatrix(grid) {
  return grid.map((row) => row.join(''));
}

// ---------------------------------------------------------------------------
// 1. HUD ICONS (16x16, top-left anchor)
// ---------------------------------------------------------------------------

const ICON_SWORD = [
  '.............kk.',
  '............kWwk',
  '...........kWmwk',
  '..........kWmwk.',
  '.........kWmSk..',
  '........kWmSk...',
  '.......kWmSk....',
  '....kkkWmSk.....',
  '...kGgGmSk......',
  '....kkGGk.......',
  '.....kBGgk......',
  '....kBbkgGk.....',
  '...kBbk..kk.....',
  '..kSbk..........',
  '..kSk...........',
  '...k............',
];

const ICON_ESTUS_FULL = [
  '......kkkk......',
  '.....kBggBk.....',
  '.....kbbbbk.....',
  '......kQQk......',
  '.....kXllXk.....',
  '....kXllllXk....',
  '...kXWWyyOOXk...',
  '..kXWWYYYYOOXk..',
  '..kXWYYYYyOOXk..',
  '..kXWYYYyyOoXk..',
  '..kXWWYyyoOoXk..',
  '..kXXyyooOorXk..',
  '...kXooOOorXk...',
  '....kXrrrrXk....',
  '.....kXXXXk.....',
  '......kkkk......',
];

const ICON_ESTUS_EMPTY = [
  '......kkkk......',
  '.....kBqqBk.....',
  '.....kbbbbk.....',
  '......kqqk......',
  '.....kxXXxk.....',
  '....kxXllXxk....',
  '...kxXlKKKXxk...',
  '..kxXlKKKKKXxk..',
  '..kxXlKKKKKXxk..',
  '..kxXKKKKKKXxk..',
  '..kxXKKKKKKXxk..',
  '..kxxKKKKKKxxk..',
  '...kxKxxxxKxk...',
  '....kxKKKKxk....',
  '.....kxxxxk.....',
  '......kkkk......',
];

// ---------------------------------------------------------------------------
// 2. ENVIRONMENT TILES (16x16, top-left anchor)
// ---------------------------------------------------------------------------

const TILE_STONE_TOP = [
  'pNpNNnNdpNpNNnnd',
  'NNnnnNDdNNnnnNDd',
  'nNDnnDDdnNDnDDD.',
  'dDDDDDDddDDDDDDd',
  'kdkkkdkkkdkkkdkk',
  'dDnNDdDnnNNDdDnD',
  'dDnDDdDnnNDDdDnD',
  'dDDDDdDDDDDDdDDD',
  'dddddddddddddddd',
  'nNDdDnnNDdDnnNDd',
  'nDDdDnnDDdDnnDDd',
  'DDDdDDDDDdDDDDDd',
  'dddddddddddddddd',
  'dDnnNDdDnnNDdDnD',
  'dDnDDDdDnDDDdDDD',
  'dddddddddddddddd',
].map((row) => row.replace(/\./g, 'd'));

const TILE_STONE_BODY = [
  'dDnNDdDnnNNDdDnD',
  'dDnDDdDnnNDDdDnD',
  'dDDnDdDDnDDDdDDD',
  'dDDDDdDDDDDDdDDD',
  'dddddddddddddddd',
  'nNDdDnnNDdDnnNDd',
  'nDDdDnnDDdDnDDDd',
  'DDDdDDDDDdDDDDDd',
  'dddddddddddddddd',
  'dDnnNDdDnNDdDnnD',
  'dDnDDDdDnDDdDnDD',
  'dDDDDDdDDDDdDDDD',
  'dddddddddddddddd',
  'DnNDdDnnNDdDnNDd',
  'DnDDdDnDDDdDnDDd',
  'dddddddddddddddd',
];

const TILE_BALCONY = [
  'kpNpNNnNdpNpNNpk',
  'kNNnnnNDdNNnnnNk',
  'knNDDDDDdnNDDDDk',
  'kddddddddddddddk',
  'kDnNDDDDDnNDDDDk',
  'kDDDDDDDDDDDDDDk',
  'kdkkkkkkkkkkkkdk',
  '.kDnNk....kDnNk.',
  '.kDDDk....kDDDk.',
  '.kDNDk....kDNDk.',
  '..kDDk....kDDk..',
  '..kDdk....kDdk..',
  '...kk......kk...',
  '................',
  '................',
  '................',
];

const TILE_ROOF_PLANK = [
  'kzVzVzVkkzVzVzVk',
  'kVVVvVVqkVVVvVVk',
  'kvvvQvvkkvvvQvvk',
  'kkkkkkkkkkkkkkkk',
  'kVzVVvvkkVzVVvvk',
  'kvvvvVvqkVVvvvvk',
  'kbbbbbbkkbbbbbbk',
  'kkkkkkkkkkkkkkkk',
  '.kVvVk....kVvVk.',
  '.kvvvk....kvvvk.',
  '..kvk......kvk..',
  '..kkk......kkk..',
  '................',
  '................',
  '................',
  '................',
];

// ---------------------------------------------------------------------------
// 3. ENVIRONMENT PROPS (bottom-center anchored)
// ---------------------------------------------------------------------------

function buildBrazier(flameFrame) {
  const g = createGrid(20, 28);

  // Flame tongues per animation frame (no dark outline around bright fire tips)
  const flames = [
    [
      '.......Y............',
      '........o...........',
      '......oOy...........',
      '.....oOYYo..........',
      '....oOYYYOo....o....',
      '...oOYYyYYOo........',
      '...oOYyYYyOo........',
      '..oOOyYYYYOOo.......',
      '..oOoyYYYYyOo.......',
      '..roOOyYYyOOo.......',
      '...roOyyyyOOo.......',
      '....roOOOOor........',
    ],
    [
      '...........o........',
      '......o...O.........',
      '.......oOy..........',
      '....o..OYYo.........',
      '....oOYYyOOo........',
      '...oOYYYyyOOo.......',
      '..oOYYyYYyOOo.......',
      '..oOyYYYYyyOo.......',
      '..roOYYYYyOOo.......',
      '...roOyyyOOor.......',
      '...roOOOOOor........',
      '....rroOOor.........',
    ],
    [
      '....o...............',
      '.........Y..........',
      '........oOo.........',
      '......oOYYOo........',
      '.....oOYyYYOo.......',
      '....oOYYyYYYoo......',
      '...oOYYyYYyOOo......',
      '..oOOyYYYYyOOo......',
      '..roOYYYYyyOOo......',
      '..roOOyyyOOOor......',
      '...roOOOOOOor.......',
      '....rroOOor.........',
    ],
  ];

  blit(g, flames[flameFrame % flames.length], 0, 2);

  // Wrought-iron gothic brazier bowl, glowing coals, and tripod pedestal
  const ironBowl = [
    '....rroOOyOOorr.....',
    '..kkQqqqqqqqqQkk....',
    '..kQQqQqqqqQqQQk....',
    '...kQqqQQQQqqQk.....',
    '....kqqqQQqqqk......',
    '.....kkqQQqkk.......',
    '.......kQQk.........',
    '......kqQQqk........',
    '.......kQQk.........',
    '.......kqqk.........',
    '......kqQQqk........',
    '.....kQqkqqQk.......',
    '....kQkk..kkQk......',
    '...kkk......kkk.....',
  ];
  blit(g, ironBowl, 0, 14);
  return toMatrix(g);
}

function buildPillar() {
  const g = createGrid(20, 64);

  // Jagged ruined diagonal top fracture
  const ruinedTop = [
    '.....kNNk...........',
    '....kNpNDk..........',
    '....kNnnNDk.........',
    '....kDnNDnDk........',
    '....kDndNDnDk.......',
    '....kDnNDnNDk.......',
    '....kDnDDnNDk.......',
    '....kDnNDnNDk.......',
    '....kDnNDdnDk.......',
    '....kDnNDnNDk.......',
  ];
  blit(g, ruinedTop, 0, 4);

  // Fluted gothic column shaft (y = 14..53)
  for (let y = 14; y <= 53; y++) {
    const row =
      y === 24 || y === 41
        ? '....kDnddDnDk...'
        : y === 25 || y === 42
        ? '....kDnNDdnDk...'
        : y % 7 === 0
        ? '....kDnDDnNDk...'
        : '....kDnNDnNDk...';
    blit(g, [row], 0, y);
  }
  // Right edge of shaft widened cleanly to x=15
  for (let y = 10; y <= 53; y++) {
    const rightX = y < 12 ? 12 + (y - 10) : 14;
    if (y >= 12) {
      setPx(g, 4, y, 'k');
      setPx(g, 5, y, 'N');
      setPx(g, 6, y, 'n');
      setPx(g, 7, y, 'd');
      setPx(g, 8, y, 'N');
      setPx(g, 9, y, 'n');
      setPx(g, 10, y, 'D');
      setPx(g, 11, y, 'd');
      setPx(g, 12, y, 'n');
      setPx(g, 13, y, 'D');
      setPx(g, 14, y, 'k');
      if (y === 24 || y === 40) {
        setPx(g, 8, y, 'd');
        setPx(g, 9, y, 'd');
      }
    } else if (rightX > 12) {
      setPx(g, rightX, y, 'k');
    }
  }

  // Stepped molded stone plinth base (y = 54..63), centered cleanly under shaft x=4..14
  const base = [
    '...kpNNNNnnDDDk.....',
    '...kNnnDDDDDDDk.....',
    '..kpNNNnnDDDDDDk....',
    '..kNnDDdDDDDDDDk....',
    '..kDDDDdDDDDDDDk....',
    '.kpNNNNnnDDDDDDDk...',
    '.kNnnDDdDDDDDDDDk...',
    '.kDDDDDdDDDDDDDDk...',
    '.kDDDDDDDDDDDDDDk...',
    '.kkkkkkkkkkkkkkkk...',
  ];
  blit(g, base, 0, 54);
  return toMatrix(g);
}

function buildArch() {
  const g = createGrid(48, 56);

  // Left and right weathered stone piers
  for (let y = 20; y <= 49; y++) {
    // Left pier (x = 4..12)
    const seamL = y % 6 === 0;
    const lp = seamL ? 'kdddddk' : 'kNnDDDk';
    blit(g, [lp], 5, y);
    // Right pier (x = 35..43)
    const seamR = (y + 3) % 6 === 0;
    const rp = seamR ? 'kdddddk' : 'kNnDDDk';
    blit(g, [rp], 36, y);
  }

  // Pier plinth bases (y = 50..55)
  const plinth = [
    'kpNNNnnDk',
    'kNnDDDDDk',
    'kDDdDDDDk',
    'kDDDDDDDk',
    'kDDDDDDDk',
    'kkkkkkkkk',
  ];
  blit(g, plinth, 4, 50);
  blit(g, plinth, 35, 50);

  // Pointed gothic lancet arch crown (partially crumbled at upper right)
  for (let y = 2; y <= 21; y++) {
    const t = (21 - y) / 19; // 0 at springline -> 1 at apex
    const innerSpan = Math.round((1 - Math.pow(t, 1.35)) * 12);
    const outerSpan = innerSpan + 7;
    const cx = 24;

    // Left arch voussoirs
    for (let x = cx - outerSpan; x <= cx - innerSpan; x++) {
      if (x < 4) continue;
      if (x === cx - outerSpan || x === cx - innerSpan || y === 2) {
        setPx(g, x, y, 'k');
      } else if (x === cx - innerSpan - 1) {
        setPx(g, x, y, 'p'); // ember-lit inner gothic bevel
      } else {
        setPx(g, x, y, (x + y) % 5 === 0 ? 'd' : x < cx - innerSpan - 3 ? 'N' : 'n');
      }
    }

    // Right arch voussoirs (crumbled notch near y = 5..10 for ruined look)
    for (let x = cx + innerSpan; x <= cx + outerSpan; x++) {
      if (x > 43) continue;
      if (y <= 9 && x > cx + innerSpan + 3) continue;
      if (x === cx + outerSpan || x === cx + innerSpan || y === 2) {
        setPx(g, x, y, 'k');
      } else if (x === cx + innerSpan + 1) {
        setPx(g, x, y, 'N');
      } else {
        setPx(g, x, y, (x + y) % 5 === 0 ? 'd' : 'D');
      }
    }
  }

  // Re-ink exposed crumbled edges cleanly
  applyOutline(g, 'k');
  return toMatrix(g);
}

function buildBanner() {
  const g = createGrid(16, 36);

  // Iron finial & pole
  const pole = [
    '.......k........',
    '......kQk.......',
    '......kqk.......',
    '.......k........',
    '..kkkkkkkkkkkk..',
    '.kQqqqqqqqqqqQk.',
    '..kkkkkkkkkkkk..',
  ];
  blit(g, pole, 0, 0);

  // Central iron pole down to base with crisp dark outline
  for (let y = 7; y <= 33; y++) {
    setPx(g, 6, y, 'k');
    setPx(g, 7, y, 'q');
    setPx(g, 8, y, 'Q');
    setPx(g, 9, y, 'k');
  }

  // Tattered blood-crimson heraldic banner with antique gold gothic cross
  const cloth = [
    '...kRccccccRk...',
    '...kRRccccRRk...',
    '...kRRRccRRRk...',
    '...kRRRgGRRRk...',
    '...kRRRgGRRRk...',
    '...kRRgGGgRRk...',
    '...kRRRgGRRRk...',
    '...kRRRgGRRRk...',
    '...kRRRgGRRRk...',
    '...kRRRgGRRRk...',
    '...kRRRRRRRRk...',
    '...kRrrRRrrRk...',
    '...kRrrRRrrRk...',
    '...krRrkkrRrk...',
    '...krRk..krRk...',
    '...krrk..krrk...',
    '....kk....krk...',
    '...........k....',
  ];
  blit(g, cloth, 0, 7);

  // Stone/iron socket base at bottom
  const base = [
    '.....kQqqQk.....',
    '....kDnNNnDk....',
    '....kkkkkkkk....',
  ];
  blit(g, base, 0, 33);
  return toMatrix(g);
}

function buildRubble() {
  const g = createGrid(28, 14);
  const rubble = [
    '..........kkk...............',
    '.........kNpNk..............',
    '........kNnnDDk.............',
    '......kkDnDDdDDkk...........',
    '.....kNpNDDDDnNDpk...kk.....',
    '....kNnnDDdDDDnDDnk.kVVk....',
    '..kkDDDDDDdDDnNDDDk.kVvVk...',
    '.kNpNDnNDdDDDnDDvVk.kVvvkk..',
    '.kNnDDnDDroODDDVvvkkDDDDnDk.',
    'kDDDDnNDroOorDDvvVkkDDDDDDDk',
    'kDDDddDDdrrddDDDDDdDDdDnDDDk',
    'kDDDDDDDDDDDDDDDDDDDDdDDDDDk',
    'kddddDDDDddddDDDDddddDDDDddk',
    'kkkkkkkkkkkkkkkkkkkkkkkkkkkk',
  ];
  blit(g, rubble, 0, 0);
  return toMatrix(g);
}

// ---------------------------------------------------------------------------
// 4. ASHEN KNIGHT SPRITES (40x36, anchorX: 20, anchorY: 36)
// Connected anatomical proportions: helm y=11..17, torso y=18..25, legs y=26..34
// (with 1px ink outline -> y=10..35, matching PLAYER_CFG height ~28px)
// ---------------------------------------------------------------------------

const KNIGHT_HELM = [
  '..S.S....',
  '..SmSm...',
  '.sSmwmS..',
  '.sSKKKwS.',
  '.sSSmwmS.',
  '..sSSmm..',
  '..rrRRrr.',
];

const KNIGHT_TORSO = [
  '.smSSSmw.',
  'sSmSSSmwS',
  'sSsrRrsSS',
  '.sSrRrsS.',
  '.ssRcrss.',
  '.sbBgGbs.',
  '.sSrRrsS.',
  '..srRrs..',
];

const KNIGHT_CAPE_STUB = [
  '..rRR',
  '.rRRc',
  'rRrcR',
  'rRrR.',
  'rrr..',
];

function paintSword(grid, hx, hy, tx, ty, bright = false) {
  const dx = tx - hx;
  const dy = ty - hy;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  // Solid 2px contiguous forged steel blade (no diagonal pixel gaps)
  const steps = Math.ceil(len * 1.5);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = hx + dx * t;
    const y = hy + dy * t;
    setPx(grid, x + nx * 0.65, y + ny * 0.65, bright ? 'W' : 'w');
    setPx(grid, x, y, bright ? 'w' : 'm');
    setPx(grid, x - nx * 0.65, y - ny * 0.65, bright ? 'm' : 'S');
  }
  setPx(grid, tx + ux * 0.6, ty + uy * 0.6, 'W');

  // Antique gold crossguard perpendicular near hilt
  const gx = hx + ux * 1.6;
  const gy = hy + uy * 1.6;
  for (let i = -2; i <= 2; i++) {
    setPx(grid, gx + nx * i, gy + ny * i, Math.abs(i) <= 1 ? 'G' : 'g');
  }

  // Grip & steel pommel behind hand
  setPx(grid, hx - ux, hy - uy, 'b');
  setPx(grid, hx - ux * 2, hy - uy * 2, 'B');
  setPx(grid, hx - ux * 3, hy - uy * 3, 'm');
}

function buildKnightIdle(frame) {
  const g = createGrid(40, 36);
  const bob = frame === 1 ? 1 : 0;

  // Cape stub attached directly to back shoulder
  blit(g, KNIGHT_CAPE_STUB, 12, 18 + bob);

  // Connected armored legs (y=26..34 -> outline rests cleanly on y=35)
  const legs = [
    '..sS..sS..',
    '..sS..sS..',
    '..sm..sm..',
    '..sS..sS..',
    '..sS..sS..',
    '..sS..sS..',
    '.sSS..sSS.',
    '.Kss..Kss.',
    '.KKs..KKs.',
  ];
  blit(g, legs, 15, 26);

  // Torso & helm connected seamlessly
  blit(g, KNIGHT_TORSO, 15, 18 + bob);
  blit(g, KNIGHT_HELM, 16, 11 + bob);

  // Front armored gauntlet connected to shoulder -> gripping longsword
  drawLine(g, 22, 20 + bob, 24, 23 + bob, 'S');
  setPx(g, 24, 23 + bob, 'm');

  // Longsword angled cleanly down-forward
  paintSword(g, 25, 23 + bob, 35, 30 + bob, frame === 1);

  applyOutline(g, 'k');
  return toMatrix(g);
}

function buildKnightRun(frame) {
  const g = createGrid(40, 36);
  const bounce = frame === 1 || frame === 3 ? -1 : 0;

  // Fluttering crimson cape stub attached to back shoulder
  const cape =
    frame % 2 === 0
      ? ['...rRR', '.rRRcR', 'rRrc..', 'rr....']
      : ['..rRRR', 'rRRcR.', 'rRr...', '.r....'];
  blit(g, cape, 11, 18 + bounce);

  // 4-frame connected armored running legs (y=26..34)
  const legPoses = [
    // Frame 0: wide stride A
    [
      '....sSsS....',
      '...sS..sS...',
      '..sm....sm..',
      '.sS......sS.',
      '.sS.......sS',
      'sS........sS',
      'KKs......KKs',
      'KK.......KKs',
    ],
    // Frame 1: passing high knee
    [
      '....sSsS....',
      '....sSsS....',
      '...sm..sm...',
      '...sS...sS..',
      '...sS...sS..',
      '...sS..KKs..',
      '...KKs.KK...',
      '...KK.......',
    ],
    // Frame 2: wide stride B
    [
      '....sSsS....',
      '...sS..sS...',
      '..sm....sm..',
      '.sS......sS.',
      'sS........sS',
      'sS........sS',
      'KKs......KKs',
      'KK.......KK.',
    ],
    // Frame 3: passing opposite
    [
      '....sSsS....',
      '....sSsS....',
      '...sS..sm...',
      '..sS...sS...',
      '..sS...sS...',
      '..KKs..sS...',
      '..KK...KKs..',
      '.......KK...',
    ],
  ];
  blit(g, legPoses[frame], 14, 26 + bounce);

  // Forward-leaning torso & helm
  blit(g, KNIGHT_TORSO, 16, 18 + bounce);
  blit(g, KNIGHT_HELM, 17, 11 + bounce);

  // Sword held swept back-low while sprinting
  const sway = frame % 2 === 0 ? 0 : 1;
  drawLine(g, 21, 21 + bounce, 18, 24 + bounce, 'S');
  paintSword(g, 18, 24 + bounce, 8, 28 + sway + bounce, false);

  applyOutline(g, 'k');
  return toMatrix(g);
}

function buildKnightJump() {
  const g = createGrid(40, 36);
  blit(g, KNIGHT_CAPE_STUB, 12, 16);

  // Tucked ascending jump legs connected to hips (y=24..31)
  const legs = [
    '..sS..sS..',
    '.sS....sm.',
    '.sm....sS.',
    'sS....sSS.',
    'sS....KKs.',
    'KKs...KK..',
    'KK........',
  ];
  blit(g, legs, 15, 24);

  blit(g, KNIGHT_TORSO, 15, 16);
  blit(g, KNIGHT_HELM, 16, 9);

  // Sword angled cleanly upward-forward
  drawLine(g, 22, 18, 24, 20, 'S');
  paintSword(g, 24, 20, 34, 13, false);

  applyOutline(g, 'k');
  return toMatrix(g);
}

function buildKnightFall() {
  const g = createGrid(40, 36);
  // Cape billowing upward from shoulders during fall
  blit(g, ['rRc..', '.rRR.', '..rRR', '...rR'], 12, 13);

  // Braced descending legs connected to hips (y=25..33)
  const legs = [
    '..sS..sS..',
    '..sS..sS..',
    '.sm....sm.',
    '.sS....sS.',
    '.sS....sS.',
    'sS......sS',
    'KKs....KKs',
    'KK.....KK.',
  ];
  blit(g, legs, 15, 25);

  blit(g, KNIGHT_TORSO, 15, 17);
  blit(g, KNIGHT_HELM, 16, 10);

  // Sword braced forward
  drawLine(g, 22, 19, 25, 20, 'S');
  paintSword(g, 25, 20, 35, 23, false);

  applyOutline(g, 'k');
  return toMatrix(g);
}

function buildKnightRoll(frame) {
  const g = createGrid(40, 36);
  if (frame === 0) {
    // Diving shoulder-first tucked combat roll right near ground (y=24..34)
    const roll0 = [
      '.....sSmwmS.....',
      '...rRsSmwmmS....',
      '..rRRcSSsSmwS...',
      '.rRRcSsSSKKwS...',
      '.rRrsSsmSSsmS...',
      '..rrsSsSmmssS...',
      '...sSSsbBsss....',
      '....sSSssSS.....',
      '....KKs.KKs.....',
    ];
    blit(g, roll0, 12, 25);
    drawLine(g, 11, 27, 18, 24, 'm');
    drawLine(g, 12, 26, 17, 23, 'w');
  } else {
    // Mid-somersault tucked ball rolling across cobblestones
    const roll1 = [
      '....KKs.sSm.....',
      '...sSSssSmwS....',
      '..rRRcSSmwmS....',
      '..rRrcSssSSs....',
      '..rRrsSSmSss....',
      '...rrsSmwmSs....',
      '....sSSsSSs.....',
      '....KKs.KKs.....',
    ];
    blit(g, roll1, 13, 26);
    drawLine(g, 22, 27, 30, 31, 'w');
    drawLine(g, 21, 28, 29, 32, 'S');
  }
  applyOutline(g, 'k');
  return toMatrix(g);
}

function buildKnightAttack1() {
  // Heavy overhead downward cleave
  const g = createGrid(40, 36);
  blit(g, KNIGHT_CAPE_STUB, 13, 18);

  // Connected forward lunging legs (y=26..34)
  const legs = [
    '...sS..sS...',
    '..sS....sm..',
    '..sm.....sS.',
    '.sS.......sS',
    '.sS.......sS',
    'sS........sS',
    'KKs......KKs',
    'KK.......KK.',
  ];
  blit(g, legs, 14, 26);

  blit(g, KNIGHT_TORSO, 16, 18);
  blit(g, KNIGHT_HELM, 17, 11);

  // Extended slashing arm connected to shoulder
  drawLine(g, 23, 20, 27, 22, 'S');
  setPx(g, 27, 21, 'm');

  // Sweeping downward sword + steel crescent motion smear
  drawLine(g, 27, 11, 35, 17, 'm');
  drawLine(g, 29, 12, 37, 20, 'w');
  drawLine(g, 31, 14, 38, 24, 'W');
  paintSword(g, 27, 22, 38, 31, true);

  applyOutline(g, 'k', new Set(['W']));
  return toMatrix(g);
}

function buildKnightAttack2() {
  // Rising upward diagonal slash
  const g = createGrid(40, 36);
  blit(g, KNIGHT_CAPE_STUB, 13, 17);

  const legs = [
    '...sS..sS...',
    '..sS....sm..',
    '..sm.....sS.',
    '.sS......sS.',
    '.sS......sS.',
    'sS.......sS.',
    'KKs.....KKs.',
    'KK......KK..',
  ];
  blit(g, legs, 15, 26);

  blit(g, KNIGHT_TORSO, 16, 18);
  blit(g, KNIGHT_HELM, 17, 11);

  // Arm swept high forward from shoulder
  drawLine(g, 23, 19, 27, 16, 'S');
  setPx(g, 27, 16, 'm');

  // Rising slash crescent smear beneath blade
  drawLine(g, 27, 28, 35, 21, 'm');
  drawLine(g, 29, 26, 37, 17, 'w');
  drawLine(g, 31, 23, 38, 13, 'W');
  paintSword(g, 26, 16, 38, 6, true);

  applyOutline(g, 'k', new Set(['W']));
  return toMatrix(g);
}

function buildKnightAttack3() {
  // Finisher heavy horizontal lunge thrust (maximum reach!)
  const g = createGrid(40, 36);
  blit(g, ['..rRR', '.rRRc', 'rRr..', 'rr...'], 13, 19);

  // Deep connected fencing lunge stance (y=26..34)
  const legs = [
    '....sS...sS...',
    '...sS.....sm..',
    '..sm.......sS.',
    '.sS.........sS',
    '.sS.........sS',
    'sS..........sS',
    'KKs........KKs',
    'KK.........KK.',
  ];
  blit(g, legs, 12, 26);

  blit(g, KNIGHT_TORSO, 17, 19);
  blit(g, KNIGHT_HELM, 19, 12);

  // Fully extended thrusting arm
  rect(g, 23, 21, 5, 2, 'S');
  setPx(g, 27, 21, 'm');

  // Longsword driven straight horizontally to x=39 with blazing point gleam
  paintSword(g, 26, 21, 38, 21, true);
  setPx(g, 39, 20, 'Y');
  setPx(g, 39, 21, 'W');
  setPx(g, 39, 22, 'Y');

  applyOutline(g, 'k', new Set(['Y']));
  return toMatrix(g);
}

function buildKnightBlock() {
  // Braced two-handed defensive guard
  const g = createGrid(40, 36);
  blit(g, KNIGHT_CAPE_STUB, 12, 19);

  const legs = [
    '..sS..sS..',
    '.sS....sS.',
    '.sm....sm.',
    'sS......sS',
    'sS......sS',
    'sS......sS',
    'KKs....KKs',
    'KK.....KK.',
  ];
  blit(g, legs, 15, 26);

  blit(g, KNIGHT_TORSO, 15, 19);
  blit(g, KNIGHT_HELM, 16, 12);

  // Both gauntlets holding sword upright cleanly in front of visor/chest
  rect(g, 22, 21, 4, 3, 'S');
  setPx(g, 25, 22, 'm');
  paintSword(g, 26, 25, 27, 11, true);

  applyOutline(g, 'k');
  return toMatrix(g);
}

function buildKnightParry() {
  // Dynamic outward deflecting parry sweep with golden crossguard flash
  const g = createGrid(40, 36);
  blit(g, KNIGHT_CAPE_STUB, 12, 18);

  const legs = [
    '..sS..sS..',
    '.sS....sS.',
    '.sm....sm.',
    'sS......sS',
    'sS......sS',
    'sS......sS',
    'KKs....KKs',
    'KK.....KK.',
  ];
  blit(g, legs, 15, 26);

  blit(g, KNIGHT_TORSO, 16, 18);
  blit(g, KNIGHT_HELM, 17, 11);

  // Outward deflect arm + tilted blade
  drawLine(g, 23, 20, 28, 18, 'm');
  paintSword(g, 27, 19, 35, 8, true);

  // Golden-white parry spark star right on the forte
  setPx(g, 31, 14, 'W');
  setPx(g, 31, 12, 'Y');
  setPx(g, 31, 16, 'Y');
  setPx(g, 29, 14, 'Y');
  setPx(g, 33, 14, 'Y');
  setPx(g, 30, 13, 'G');
  setPx(g, 32, 15, 'G');

  applyOutline(g, 'k', new Set(['Y', 'W']));
  return toMatrix(g);
}

function buildKnightEstus() {
  // Drinking glowing Estus Flask with sword lowered behind hip
  const g = createGrid(40, 36);
  blit(g, KNIGHT_CAPE_STUB, 12, 18);

  const legs = [
    '..sS..sS..',
    '..sS..sS..',
    '..sm..sm..',
    '..sS..sS..',
    '..sS..sS..',
    '..sS..sS..',
    '.sSS..sSS.',
    '.Kss..Kss.',
    '.KKs..KKs.',
  ];
  blit(g, legs, 15, 26);

  blit(g, KNIGHT_TORSO, 15, 18);
  blit(g, KNIGHT_HELM, 16, 11);

  // Lowered sword resting at left hip
  paintSword(g, 15, 24, 8, 32, false);

  // Raised gauntlet tipping glowing golden Estus flask right to visor
  drawLine(g, 22, 20, 25, 17, 'S');
  const miniFlask = [
    '.gQ.',
    'XyYX',
    'XYYX',
    '.OO.',
  ];
  blit(g, miniFlask, 24, 13);

  // Rising warm Estus light motes
  setPx(g, 26, 10, 'Y');
  setPx(g, 28, 12, 'y');
  setPx(g, 23, 9, 'y');

  applyOutline(g, 'k', new Set(['Y', 'y']));
  return toMatrix(g);
}

function buildKnightHurt() {
  // Staggered backward hit recoil
  const g = createGrid(40, 36);
  blit(g, KNIGHT_CAPE_STUB, 10, 18);

  const legs = [
    '..sS..sS..',
    '.sS....sS.',
    '.sm....sm.',
    '.sS....sS.',
    'sS.....sS.',
    'sS.....sS.',
    'KKs...KKs.',
    'KK....KK..',
  ];
  blit(g, legs, 14, 26);

  blit(g, KNIGHT_TORSO, 13, 18);
  blit(g, KNIGHT_HELM, 13, 11);

  // Arms jolted open
  drawLine(g, 20, 21, 25, 24, 'S');
  paintSword(g, 24, 24, 31, 32, false);

  // Impact spark ticks
  setPx(g, 24, 14, 'W');
  setPx(g, 26, 16, 'O');

  applyOutline(g, 'k', new Set(['W', 'O']));
  return toMatrix(g);
}

function buildKnightDead() {
  // Collapsed armored knight + fallen longsword on cobblestones
  const g = createGrid(40, 36);
  const prone = [
    '.....sSmwmS.....................',
    '....sSKKmwS.rRRc................',
    '...sSmSssSmrRRRcSss.............',
    '..sSSsrRrSSrRrrssSSssKKs........',
    '..sSsrRrrSSrrssSSssKKss.........',
    '...ssbbbbsssSSsKKsKKs...........',
  ];
  blit(g, prone, 5, 29);

  // Fallen longsword resting across the front stones
  paintSword(g, 23, 33, 36, 33, false);

  applyOutline(g, 'k');
  return toMatrix(g);
}

// ---------------------------------------------------------------------------
// 5. HOLLOW SWORDSMAN SPRITES (40x36, anchorX: 20, anchorY: 36)
// Connected gaunt proportions: head y=12..17, torso y=18..25, legs y=26..34
// ---------------------------------------------------------------------------

const HOLLOW_HEAD = [
  '..hHHh..',
  '.hHaAHh.',
  '.hHKKeA.',
  '..hAaa..',
  '..hrRh..',
  '..hHrH..',
];

const HOLLOW_TORSO = [
  '.hUuUt..',
  'hUuUUuh.',
  'hHruUrh.',
  '.hHrHrh.',
  '.hHrrHh.',
  '.hhHrhh.',
  '.hrHhrh.',
  '..hr.rh.',
];

function paintJaggedBlade(grid, hx, hy, tx, ty, glint = false) {
  const dx = tx - hx;
  const dy = ty - hy;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  const steps = Math.ceil(len * 1.5);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = hx + dx * t;
    const y = hy + dy * t;
    setPx(grid, x + nx * 0.55, y + ny * 0.55, glint ? 'w' : 't');
    setPx(grid, x, y, glint ? 'S' : 'U');
    setPx(grid, x - nx * 0.55, y - ny * 0.55, 'u');
  }
  // Jagged corroded notch mid-blade
  const mx = hx + dx * 0.55;
  const my = hy + dy * 0.55;
  setPx(grid, mx + nx, my + ny, glint ? 'W' : 'u');
  // Rusted crossguard & wrapped grip
  setPx(grid, hx + ux + nx, hy + uy + ny, 'u');
  setPx(grid, hx + ux - nx, hy + uy - ny, 'u');
  setPx(grid, hx - ux, hy - uy, 'b');
  setPx(grid, hx - ux * 2, hy - uy * 2, 'B');
}

function buildHollowIdle(frame) {
  const g = createGrid(40, 36);
  const bob = frame === 1 ? 1 : 0;

  // Connected gaunt wrapped legs (y=26..34)
  const legs = [
    '..hH..hH..',
    '..hH..hH..',
    '..ha..ha..',
    '.hH...hH..',
    '.hh...hh..',
    '.bh...bh..',
    '.bh...bh..',
    'bbh...bbh.',
    'bb....bb..',
  ];
  blit(g, legs, 15, 26);

  // Tattered trailing rags attached directly to back
  blit(g, ['hHh', 'hrH', 'hh.'], 14, 20 + bob);

  // Hunched torso & sunken hooded head connected seamlessly
  blit(g, HOLLOW_TORSO, 16, 18 + bob);
  blit(g, HOLLOW_HEAD, 18, 12 + bob);

  // Gaunt arm + low hanging jagged rusted blade
  drawLine(g, 21, 20 + bob, 24, 24 + bob, 'H');
  paintJaggedBlade(g, 24, 24 + bob, 34, 30 + bob, false);

  applyOutline(g, 'k');
  return toMatrix(g);
}

function buildHollowWalk(frame) {
  const g = createGrid(40, 36);
  const bob = frame === 1 ? -1 : 0;

  const legPoses = [
    [
      '...hH.hH...',
      '..hH...hH..',
      '..ha....ha.',
      '.hH......hH',
      '.hh......hh',
      'hh.......hh',
      'bh.......bh',
      'bb.......bb',
    ],
    [
      '....hHhH...',
      '...hH..hH..',
      '...ha..ha..',
      '...hH..hH..',
      '...hh..hh..',
      '...bh..hh..',
      '...bb..bh..',
      '.......bb..',
    ],
  ];
  blit(g, legPoses[frame], 14, 26 + Math.min(0, bob));

  blit(g, ['hHh', 'hrH', 'hh.'], 13, 20 + bob);
  blit(g, HOLLOW_TORSO, 16, 18 + bob);
  blit(g, HOLLOW_HEAD, 18, 12 + bob);

  const swing = frame === 0 ? 0 : 2;
  drawLine(g, 21, 20 + bob, 24, 23 + bob, 'H');
  paintJaggedBlade(g, 24, 23 + bob, 34, 27 + swing + bob, false);

  applyOutline(g, 'k');
  return toMatrix(g);
}

function buildHollowWindup() {
  // High overhead coiled telegraph — unmistakable for Parry timing!
  const g = createGrid(40, 36);

  const legs = [
    '..hH..hH..',
    '.hH....hH.',
    '.ha....ha.',
    'hH......hH',
    'hh......hh',
    'hh......hh',
    'bh......bh',
    'bb......bb',
  ];
  blit(g, legs, 14, 26);

  blit(g, ['hHh', 'hrH', 'hh.'], 12, 20);
  blit(g, HOLLOW_TORSO, 14, 18);
  blit(g, HOLLOW_HEAD, 16, 12);
  // Flaring crimson-amber eye during telegraph!
  setPx(g, 21, 14, 'E');

  // Arm raised HIGH behind head hoisting jagged blade overhead
  drawLine(g, 19, 19, 21, 12, 'a');
  paintJaggedBlade(g, 20, 11, 10, 3, true);
  // Telegraph gleam star at blade tip
  setPx(g, 10, 2, 'W');
  setPx(g, 11, 1, 'Y');

  applyOutline(g, 'k', new Set(['Y', 'W']));
  return toMatrix(g);
}

function buildHollowAttack() {
  // Lunging savage downward/forward slash
  const g = createGrid(40, 36);

  const legs = [
    '...hH..hH..',
    '..hH....hH.',
    '.ha......ha',
    '.hH......hH',
    'hh.......hh',
    'bh.......bh',
    'bb.......bb',
  ];
  blit(g, legs, 13, 27);

  blit(g, ['hHh', 'hrH'], 14, 21);
  blit(g, HOLLOW_TORSO, 17, 19);
  blit(g, HOLLOW_HEAD, 20, 13);

  // Extended slashing arm & far-reaching jagged blade
  drawLine(g, 22, 21, 27, 23, 'a');
  drawLine(g, 28, 14, 36, 21, 't');
  drawLine(g, 30, 16, 37, 24, 'w');
  paintJaggedBlade(g, 26, 23, 38, 30, true);

  applyOutline(g, 'k', new Set(['w']));
  return toMatrix(g);
}

function buildHollowStunned() {
  // Parried! Dropped onto one knee, arms flung wide, head bowed, blade dropped
  const g = createGrid(40, 36);

  const legs = [
    '..hH..hH..',
    '.hH....hH.',
    '.ha....ha.',
    '.hh.hH.hh.',
    '.bbhhb.bb.',
  ];
  blit(g, legs, 13, 29);

  blit(g, HOLLOW_TORSO, 14, 21);
  blit(g, HOLLOW_HEAD, 17, 16);

  // Arms flung wide open in vulnerability
  drawLine(g, 14, 23, 10, 26, 'H');
  drawLine(g, 21, 23, 26, 26, 'H');
  // Dropped blade pointing into stone
  paintJaggedBlade(g, 26, 26, 31, 34, false);

  applyOutline(g, 'k');
  return toMatrix(g);
}

function buildHollowHurt() {
  const g = createGrid(40, 36);
  const legs = [
    '..hH..hH..',
    '.hH....hH.',
    '.ha....ha.',
    '.hH....hH.',
    'hh.....hh.',
    'hh.....hh.',
    'bh.....bh.',
    'bb.....bb.',
  ];
  blit(g, legs, 14, 26);

  blit(g, HOLLOW_TORSO, 13, 18);
  blit(g, HOLLOW_HEAD, 14, 12);
  drawLine(g, 19, 20, 23, 23, 'H');
  paintJaggedBlade(g, 23, 23, 29, 31, false);

  applyOutline(g, 'k');
  return toMatrix(g);
}

function buildHollowDead() {
  const g = createGrid(40, 36);
  const heap = [
    '......hHHh................',
    '.....hHaAHh.hUuUth........',
    '...hhHruUrhhUuUUuHhh......',
    '..bbhHHrHrrHHhhaahhhbb....',
    '..bbbhhhhhhhhaaaahhhbb....',
  ];
  blit(g, heap, 6, 30);
  paintJaggedBlade(g, 24, 34, 35, 33, false);

  applyOutline(g, 'k');
  return toMatrix(g);
}

// ---------------------------------------------------------------------------
// 6. HOLLOW WARDEN SPRITES (44x40, anchorX: 22, anchorY: 40)
// Connected towering sentinel: helm y=11..19, torso y=20..28, legs y=29..38
// (with 1px ink outline -> y=10..39, matching ENEMY_TYPES.hollow_warden height ~32px)
// ---------------------------------------------------------------------------

const WARDEN_HELM = [
  '.m.......', // Tall intact left curved horn
  '.Sm....m.', // Broken shorter right horn!
  '..Ss..sS.',
  '..sSmSmS.',
  '..sSKKEw.',
  '..sSuUmS.',
  '...sSSs..',
  '..rRRRrr.',
  '.rRRRRrr.',
];

const WARDEN_TORSO = [
  '.uSsmSmSsU.',
  'uSSmSSSmSSu',
  'uSsSrRrsSSu',
  '.sSSrRrsSS.',
  '.sSsrRrsSs.',
  '.ssSggGsSs.',
  '.sSrRrRrSs.',
  '..rrRrrRr..',
  '..rSs.sSr..',
];

const WARDEN_MANTLE = [
  '...rRRc',
  '..rRRRc',
  '.rRRRrc',
  'rRRrR..',
  'rRrR...',
  'rrr....',
];

function paintGreatsword(grid, hx, hy, tx, ty, bright = false) {
  const dx = tx - hx;
  const dy = ty - hy;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  // Solid 3px-wide heavy forged iron greatsword (dense step interpolation -> zero gaps)
  const steps = Math.ceil(len * 2);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = hx + dx * t;
    const y = hy + dy * t;
    setPx(grid, x + nx * 1.1, y + ny * 1.1, bright ? 'W' : 'w');
    setPx(grid, x + nx * 0.4, y + ny * 0.4, bright ? 'w' : 'm');
    setPx(grid, x - nx * 0.4, y - ny * 0.4, 'S');
    setPx(grid, x - nx * 1.1, y - ny * 1.1, 's');
  }

  // Tapered heavy point
  setPx(grid, tx + ux, ty + uy, bright ? 'W' : 'm');
  setPx(grid, tx + ux * 1.8, ty + uy * 1.8, bright ? 'W' : 'w');

  // Wide tarnished-bronze crossguard
  for (let i = -3; i <= 3; i++) {
    setPx(grid, hx + ux * 2 + nx * i, hy + uy * 2 + ny * i, Math.abs(i) <= 1 ? 'G' : 'g');
  }
  // Long two-handed hilt & heavy pommel
  for (let i = 1; i <= 4; i++) {
    setPx(grid, hx - ux * i, hy - uy * i, i === 4 ? 'g' : 'b');
  }
}

function buildWardenIdle(frame) {
  const g = createGrid(44, 40);
  const bob = frame === 1 ? 1 : 0;

  blit(g, WARDEN_MANTLE, 12, 20 + bob);

  // Connected heavy sentinel armored legs (y=29..38 -> outline at y=39)
  const legs = [
    '..sSS..sSS..',
    '..ssS..ssS..',
    '..sSm..sSm..',
    '..sSS..sSS..',
    '.sSS...sSS..',
    '.sSu...sSu..',
    '.sSS...sSS..',
    '.sSS...sSS..',
    'KKss...KKss.',
    'KKK....KKK..',
  ];
  blit(g, legs, 16, 29);

  blit(g, WARDEN_TORSO, 16, 20 + bob);
  blit(g, WARDEN_HELM, 18, 11 + bob);

  // Heavy armored gauntlet holding massive greatsword diagonally low-forward
  rect(g, 24, 24 + bob, 3, 3, 'S');
  paintGreatsword(g, 26, 25 + bob, 39, 34 + bob, frame === 1);

  applyOutline(g, 'k');
  return toMatrix(g);
}

function buildWardenWalk(frame) {
  const g = createGrid(44, 40);
  const bob = frame === 1 ? -1 : 0;

  blit(g, WARDEN_MANTLE, 11, 20 + bob);

  const legPoses = [
    [
      '...sSS.sSS...',
      '...ssS..ssS..',
      '..sSm....sSm.',
      '.sSS......sSS',
      '.sSu......sSu',
      'sSu.......sSu',
      'sSS.......sSS',
      'KKss.....KKss',
      'KKK......KKK.',
    ],
    [
      '....sSSsSS...',
      '....ssSssS...',
      '...sSm..sSm..',
      '...sSS..sSS..',
      '...sSu..sSu..',
      '...sSS..sSS..',
      '...KKss.sSS..',
      '...KKK..KKss.',
      '........KKK..',
    ],
  ];
  blit(g, legPoses[frame], 15, 29 + Math.min(0, bob));

  blit(g, WARDEN_TORSO, 16, 20 + bob);
  blit(g, WARDEN_HELM, 18, 11 + bob);

  const lift = frame === 0 ? 0 : -2;
  rect(g, 24, 24 + bob, 3, 3, 'S');
  paintGreatsword(g, 26, 25 + bob, 39, 31 + lift + bob, false);

  applyOutline(g, 'k');
  return toMatrix(g);
}

function buildWardenWindup() {
  // Massive overhead two-handed greatsword windup — terrifying & crystal-clear!
  const g = createGrid(44, 40);
  blit(g, WARDEN_MANTLE, 11, 20);

  const legs = [
    '..sSS..sSS..',
    '.ssS....ssS.',
    '.sSm....sSm.',
    'sSS......sSS',
    'sSu......sSu',
    'sSS......sSS',
    'sSS......sSS',
    'KKss....KKss',
    'KKK.....KKK.',
  ];
  blit(g, legs, 15, 29);

  blit(g, WARDEN_TORSO, 15, 20);
  blit(g, WARDEN_HELM, 17, 11);
  // Fierce glowing eye blaze
  setPx(g, 23, 15, 'Y');
  setPx(g, 22, 15, 'E');

  // Both gauntlets raised high behind horned helm gripping greatsword
  drawLine(g, 21, 21, 23, 14, 'S');
  paintGreatsword(g, 22, 13, 8, 3, true);
  setPx(g, 7, 2, 'Y');
  setPx(g, 8, 1, 'W');

  applyOutline(g, 'k', new Set(['Y', 'W']));
  return toMatrix(g);
}

function buildWardenAttack() {
  // Crushing heavy forward cleave
  const g = createGrid(44, 40);
  blit(g, WARDEN_MANTLE, 12, 21);

  const legs = [
    '..sSS...sSS..',
    '.ssS.....ssS.',
    'sSm.......sSm',
    'sSS.......sSS',
    'sSu.......sSu',
    'sSS.......sSS',
    'KKss.....KKss',
    'KKK......KKK.',
  ];
  blit(g, legs, 14, 30);

  blit(g, WARDEN_TORSO, 18, 21);
  blit(g, WARDEN_HELM, 20, 12);

  // Heavy forward smash + blazing steel/ember smear
  drawLine(g, 25, 23, 30, 25, 'S');
  drawLine(g, 29, 13, 39, 21, 'O');
  drawLine(g, 31, 15, 41, 24, 'w');
  paintGreatsword(g, 28, 25, 41, 33, true);

  applyOutline(g, 'k', new Set(['O', 'w']));
  return toMatrix(g);
}

function buildWardenStunned() {
  // Dropped heavily onto one knee, greatsword wedged downward into stone
  const g = createGrid(44, 40);
  blit(g, WARDEN_MANTLE, 11, 24);

  const legs = [
    '..sSS..sSS..',
    '.sSm....sSm.',
    '.sSS.ssS.sSS',
    '.sSS.sSS.sSS',
    '.KKssKKs.KKs',
    '.KKK.....KKK',
  ];
  blit(g, legs, 14, 32);

  blit(g, WARDEN_TORSO, 15, 24);
  blit(g, WARDEN_HELM, 18, 16);

  // Slumped arms, greatsword jammed into floor ahead
  drawLine(g, 24, 27, 29, 30, 'S');
  paintGreatsword(g, 29, 30, 34, 38, false);

  applyOutline(g, 'k');
  return toMatrix(g);
}

function buildWardenHurt() {
  const g = createGrid(44, 40);
  blit(g, WARDEN_MANTLE, 10, 20);

  const legs = [
    '..sSS..sSS..',
    '..ssS..ssS..',
    '.sSm....sSm.',
    '.sSS....sSS.',
    'sSu.....sSu.',
    'sSS.....sSS.',
    'KKss...KKss.',
    'KKK....KKK..',
  ];
  blit(g, legs, 15, 30);

  blit(g, WARDEN_TORSO, 14, 20);
  blit(g, WARDEN_HELM, 15, 11);
  drawLine(g, 21, 23, 26, 26, 'S');
  paintGreatsword(g, 26, 26, 34, 35, false);

  applyOutline(g, 'k');
  return toMatrix(g);
}

function buildWardenDead() {
  const g = createGrid(44, 40);
  const corpse = [
    '....m...sSmSmS......................',
    '....SmsSKKmwS.rRRRc.................',
    '...sSSsuUmSsSrRRRRcsSSs.............',
    '..uSSmrRrrSSsrRRrruSSssSSssKKss.....',
    '..sSSsrRrrSSrrssSSssuSSssKKKss......',
    '...sssggGssssSSsKKssKKKssKKK........',
  ];
  blit(g, corpse, 5, 33);
  paintGreatsword(g, 25, 36, 40, 36, false);

  applyOutline(g, 'k');
  return toMatrix(g);
}

// ---------------------------------------------------------------------------
// Sprite definitions catalog (exact 50 keys)
// ---------------------------------------------------------------------------

function buildDefaultSpriteSpecs() {
  const specs = {};
  const add = (key, matrix, anchorX, anchorY) => {
    const h = matrix.length;
    const w = matrix[0].length;
    specs[key] = {
      key,
      matrix,
      w,
      h,
      anchorX: anchorX ?? Math.floor(w / 2),
      anchorY: anchorY ?? h,
    };
  };

  // Knight (18 frames — 40x36, bottom-center anchor 20, 36)
  add('knight_idle_0', buildKnightIdle(0), 20, 36);
  add('knight_idle_1', buildKnightIdle(1), 20, 36);
  add('knight_run_0', buildKnightRun(0), 20, 36);
  add('knight_run_1', buildKnightRun(1), 20, 36);
  add('knight_run_2', buildKnightRun(2), 20, 36);
  add('knight_run_3', buildKnightRun(3), 20, 36);
  add('knight_jump', buildKnightJump(), 20, 36);
  add('knight_fall', buildKnightFall(), 20, 36);
  add('knight_roll_0', buildKnightRoll(0), 20, 36);
  add('knight_roll_1', buildKnightRoll(1), 20, 36);
  add('knight_attack1', buildKnightAttack1(), 20, 36);
  add('knight_attack2', buildKnightAttack2(), 20, 36);
  add('knight_attack3', buildKnightAttack3(), 20, 36);
  add('knight_block', buildKnightBlock(), 20, 36);
  add('knight_parry', buildKnightParry(), 20, 36);
  add('knight_estus', buildKnightEstus(), 20, 36);
  add('knight_hurt', buildKnightHurt(), 20, 36);
  add('knight_dead', buildKnightDead(), 20, 36);

  // Hollow Swordsman (9 frames — 40x36, bottom-center anchor 20, 36)
  add('hollow_idle_0', buildHollowIdle(0), 20, 36);
  add('hollow_idle_1', buildHollowIdle(1), 20, 36);
  add('hollow_walk_0', buildHollowWalk(0), 20, 36);
  add('hollow_walk_1', buildHollowWalk(1), 20, 36);
  add('hollow_windup', buildHollowWindup(), 20, 36);
  add('hollow_attack', buildHollowAttack(), 20, 36);
  add('hollow_stunned', buildHollowStunned(), 20, 36);
  add('hollow_hurt', buildHollowHurt(), 20, 36);
  add('hollow_dead', buildHollowDead(), 20, 36);

  // Hollow Warden (9 frames — 44x40, bottom-center anchor 22, 40)
  add('warden_idle_0', buildWardenIdle(0), 22, 40);
  add('warden_idle_1', buildWardenIdle(1), 22, 40);
  add('warden_walk_0', buildWardenWalk(0), 22, 40);
  add('warden_walk_1', buildWardenWalk(1), 22, 40);
  add('warden_windup', buildWardenWindup(), 22, 40);
  add('warden_attack', buildWardenAttack(), 22, 40);
  add('warden_stunned', buildWardenStunned(), 22, 40);
  add('warden_hurt', buildWardenHurt(), 22, 40);
  add('warden_dead', buildWardenDead(), 22, 40);

  // Tiles (4 tiles — 16x16, top-left anchor 0, 0)
  add('tile_stone_top', TILE_STONE_TOP, 0, 0);
  add('tile_stone_body', TILE_STONE_BODY, 0, 0);
  add('tile_balcony', TILE_BALCONY, 0, 0);
  add('tile_roof_plank', TILE_ROOF_PLANK, 0, 0);

  // Props (7 props — bottom-center anchor)
  add('prop_brazier_0', buildBrazier(0), 10, 28);
  add('prop_brazier_1', buildBrazier(1), 10, 28);
  add('prop_brazier_2', buildBrazier(2), 10, 28);
  add('prop_pillar', buildPillar(), 10, 64);
  add('prop_arch', buildArch(), 24, 56);
  add('prop_banner', buildBanner(), 8, 36);
  add('prop_rubble', buildRubble(), 14, 14);

  // HUD Icons (3 icons — 16x16, top-left anchor 0, 0)
  add('icon_sword', ICON_SWORD, 0, 0);
  add('icon_estus_full', ICON_ESTUS_FULL, 0, 0);
  add('icon_estus_empty', ICON_ESTUS_EMPTY, 0, 0);

  return specs;
}

export const REQUIRED_SPRITE_KEYS = Object.freeze([
  'knight_idle_0', 'knight_idle_1',
  'knight_run_0', 'knight_run_1', 'knight_run_2', 'knight_run_3',
  'knight_jump', 'knight_fall',
  'knight_roll_0', 'knight_roll_1',
  'knight_attack1', 'knight_attack2', 'knight_attack3',
  'knight_block', 'knight_parry', 'knight_estus', 'knight_hurt', 'knight_dead',
  'hollow_idle_0', 'hollow_idle_1',
  'hollow_walk_0', 'hollow_walk_1',
  'hollow_windup', 'hollow_attack', 'hollow_stunned', 'hollow_hurt', 'hollow_dead',
  'warden_idle_0', 'warden_idle_1',
  'warden_walk_0', 'warden_walk_1',
  'warden_windup', 'warden_attack', 'warden_stunned', 'warden_hurt', 'warden_dead',
  'tile_stone_top', 'tile_stone_body', 'tile_balcony', 'tile_roof_plank',
  'prop_brazier_0', 'prop_brazier_1', 'prop_brazier_2',
  'prop_pillar', 'prop_arch', 'prop_banner', 'prop_rubble',
  'icon_sword', 'icon_estus_full', 'icon_estus_empty',
]);

// ---------------------------------------------------------------------------
// Offscreen canvas baking & Node-safe fallbacks
// ---------------------------------------------------------------------------

function hasDomCanvas() {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

function makeOffscreenCanvas(w, h) {
  if (!hasDomCanvas()) {
    return {
      width: w,
      height: h,
      isStub: true,
      toDataURL() {
        return '';
      },
    };
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function bakeMatrixToCanvas(matrix, palette = PALETTE, forceColor = null) {
  const h = matrix.length;
  const w = matrix[0].length;
  const canvas = makeOffscreenCanvas(w, h);
  if (canvas.isStub) {
    canvas.matrix = matrix;
    return canvas;
  }

  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) {
    const row = matrix[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = forceColor || color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

function buildMatrixSvgDataURL(matrix, palette = PALETTE) {
  if (!matrix || !matrix.length) return '';
  const h = matrix.length;
  const w = matrix[0].length;
  let rects = '';
  for (let y = 0; y < h; y++) {
    const row = matrix[y];
    for (let x = 0; x < w; x++) {
      const color = palette[row[x]];
      if (color) {
        rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${color}"/>`;
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${rects}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function createWhiteSilhouetteCanvas(entry) {
  if (entry.matrix && !entry.isExternal) {
    return bakeMatrixToCanvas(entry.matrix, PALETTE, '#ffffff');
  }
  if (!hasDomCanvas() || !entry.canvas || entry.canvas.isStub) {
    return entry.canvas;
  }
  const c = makeOffscreenCanvas(entry.w, entry.h);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(entry.canvas, 0, 0, entry.w, entry.h);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, entry.w, entry.h);
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

function resolveDefaultAnchor(key, w, h, existingEntry = null, options = null) {
  if (options && typeof options.anchorX === 'number' && typeof options.anchorY === 'number') {
    return { anchorX: options.anchorX, anchorY: options.anchorY };
  }
  if (existingEntry && existingEntry.w > 0 && existingEntry.h > 0) {
    const rx = existingEntry.anchorX / existingEntry.w;
    const ry = existingEntry.anchorY / existingEntry.h;
    return {
      anchorX: Math.round(rx * w),
      anchorY: Math.round(ry * h),
    };
  }
  if (key.startsWith('tile_') || key.startsWith('icon_')) {
    return { anchorX: 0, anchorY: 0 };
  }
  return { anchorX: Math.floor(w / 2), anchorY: h };
}

function sliceFrameCanvas(imageOrCanvas, sx, sy, sw, sh) {
  if (!hasDomCanvas()) {
    return {
      width: sw,
      height: sh,
      source: imageOrCanvas,
      sx,
      sy,
      sw,
      sh,
      isStub: true,
      toDataURL() {
        return '';
      },
    };
  }
  const frameCanvas = makeOffscreenCanvas(sw, sh);
  const ctx = frameCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  try {
    ctx.drawImage(imageOrCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
  } catch {
    // Allow mock/non-DOM objects passed in hybrid test harnesses
    return {
      width: sw,
      height: sh,
      source: imageOrCanvas,
      sx,
      sy,
      sw,
      sh,
      isStub: true,
      toDataURL() {
        return '';
      },
    };
  }
  return frameCanvas;
}

// ---------------------------------------------------------------------------
// Public Sprite Bank Factory
// ---------------------------------------------------------------------------

/**
 * Creates the asset-swappable 2D pixel-art sprite bank for ROG.
 * Baked pixel-art canvases load immediately with zero network latency, and any
 * key or animation strip can be swapped at runtime via registerExternalSheet()
 * or loadManifestOverrides().
 */
export function createSpriteBank() {
  const specs = buildDefaultSpriteSpecs();
  const sprites = new Map();
  const iconDataUrlCache = new Map();

  // Bake all default pixel-art matrices
  for (const key of Object.keys(specs)) {
    const spec = specs[key];
    sprites.set(key, {
      key,
      canvas: bakeMatrixToCanvas(spec.matrix, PALETTE),
      whiteCanvas: null,
      matrix: spec.matrix,
      w: spec.w,
      h: spec.h,
      anchorX: spec.anchorX,
      anchorY: spec.anchorY,
      isExternal: false,
    });
  }

  /**
   * Registers an external HTMLImageElement / HTMLCanvasElement / ImageBitmap
   * to override one sprite key or slice an entire animation sprite sheet.
   *
   * Single-frame example:
   *   spriteBank.registerExternalSheet('knight_idle_0', img, 40, 36)
   * Multi-frame strip example (e.g. 160x36 image sliced into 40x36 frames):
   *   spriteBank.registerExternalSheet('knight_run', img, 40, 36)
   *   -> updates knight_run_0 .. knight_run_3 (and knight_run -> frame 0)
   */
  function registerExternalSheet(key, imageOrCanvas, frameW, frameH, options = {}) {
    if (!key || typeof key !== 'string') {
      throw new Error('registerExternalSheet requires a non-empty string key');
    }
    if (!imageOrCanvas) {
      throw new Error(`registerExternalSheet('${key}') requires a valid imageOrCanvas`);
    }

    const srcW = Number(imageOrCanvas.naturalWidth || imageOrCanvas.width || frameW || 0);
    const srcH = Number(imageOrCanvas.naturalHeight || imageOrCanvas.height || frameH || 0);
    const fw = Math.max(1, Math.floor(frameW || srcW || 16));
    const fh = Math.max(1, Math.floor(frameH || srcH || 16));

    const cols = srcW >= fw ? Math.max(1, Math.floor(srcW / fw)) : 1;
    const rows = srcH >= fh ? Math.max(1, Math.floor(srcH / fh)) : 1;
    const totalFrames = cols * rows;
    const registeredKeys = [];

    const putFrame = (targetKey, sx, sy) => {
      const existing = sprites.get(targetKey) || sprites.get(`${key}_0`) || null;
      const { anchorX, anchorY } = resolveDefaultAnchor(targetKey, fw, fh, existing, options);
      const canvas = sliceFrameCanvas(imageOrCanvas, sx, sy, fw, fh);
      sprites.set(targetKey, {
        key: targetKey,
        canvas,
        whiteCanvas: null,
        matrix: null,
        w: fw,
        h: fh,
        anchorX,
        anchorY,
        isExternal: true,
      });
      iconDataUrlCache.delete(targetKey);
      registeredKeys.push(targetKey);
    };

    if (totalFrames === 1 || typeof options.frameIndex === 'number') {
      const idx = Math.max(0, Math.min(totalFrames - 1, options.frameIndex || 0));
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const sx = typeof options.sx === 'number' ? options.sx : col * fw;
      const sy = typeof options.sy === 'number' ? options.sy : row * fh;
      putFrame(key, sx, sy);
    } else {
      const frameNames = Array.isArray(options.frameNames) ? options.frameNames : null;
      for (let i = 0; i < totalFrames; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const frameKey = frameNames && frameNames[i] ? frameNames[i] : `${key}_${i}`;
        putFrame(frameKey, col * fw, row * fh);
      }
      // Also point base key at frame 0 unless base key was already covered in frameNames
      if (!registeredKeys.includes(key)) {
        putFrame(key, 0, 0);
      }
    }

    return {
      keys: registeredKeys,
      count: registeredKeys.length,
      primary: sprites.get(registeredKeys[0]) || null,
    };
  }

  /**
   * Loads external PNG overrides from a manifest object:
   *   {
   *     basePath: './assets/', // optional
   *     sprites: {
   *       knight_idle_0: { src: 'knight_idle.png', frameW: 40, frameH: 36 },
   *       icon_sword: 'sword.png',
   *     }
   *   }
   * Or a flat key -> descriptor/canvas map.
   * Failed URL loads are caught gracefully so baked pixel-art fallbacks stay intact.
   */
  async function loadManifestOverrides(manifestObj) {
    const result = { loaded: [], failed: [] };
    if (!manifestObj || typeof manifestObj !== 'object') {
      return result;
    }

    const basePath = typeof manifestObj.basePath === 'string' ? manifestObj.basePath : '';
    const entriesObj =
      manifestObj.sprites && typeof manifestObj.sprites === 'object'
        ? manifestObj.sprites
        : manifestObj;

    const tasks = Object.keys(entriesObj).map(async (key) => {
      if (key === 'basePath' && entriesObj === manifestObj) return;
      const raw = entriesObj[key];
      if (!raw) return;

      // Direct image/canvas object shorthand
      if (typeof raw === 'object' && !raw.src && (raw.width || raw.naturalWidth || raw.image || raw.canvas)) {
        const img = raw.image || raw.canvas || raw;
        try {
          const reg = registerExternalSheet(key, img, raw.frameW, raw.frameH, raw);
          result.loaded.push(...reg.keys);
        } catch (err) {
          result.failed.push({ key, error: String(err && err.message ? err.message : err) });
        }
        return;
      }

      const desc = typeof raw === 'string' ? { src: raw } : raw;
      if (!desc.src || typeof desc.src !== 'string') {
        result.failed.push({ key, error: 'Missing src or image/canvas in manifest entry' });
        return;
      }

      if (typeof Image === 'undefined') {
        result.failed.push({ key, error: 'Image loader unavailable in non-browser environment' });
        return;
      }

      const url = /^(?:https?:|data:|blob:|\/|\.)/.test(desc.src)
        ? desc.src
        : `${basePath}${desc.src}`;

      await new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          try {
            const reg = registerExternalSheet(key, img, desc.frameW, desc.frameH, desc);
            result.loaded.push(...reg.keys);
          } catch (err) {
            result.failed.push({ key, error: String(err && err.message ? err.message : err) });
          }
          resolve();
        };
        img.onerror = () => {
          result.failed.push({ key, error: `Failed to load external sprite: ${url}` });
          resolve();
        };
        img.src = url;
      });
    });

    await Promise.all(tasks);
    return result;
  }

  /**
   * Returns { canvas, w, h, anchorX, anchorY } (plus metadata) for a registered key,
   * or null if not found. Safe in Node when document is undefined.
   */
  function getSprite(key) {
    return sprites.get(key) || null;
  }

  function hasSprite(key) {
    return sprites.has(key);
  }

  /**
   * Draws a registered sprite onto a 2D CanvasRenderingContext2D with crisp
   * nearest-neighbor pixel rendering (imageSmoothingEnabled = false).
   */
  function drawSprite(
    ctx,
    key,
    x,
    y,
    { flipX = false, scale = 1, flashWhite = false, alpha = 1, anchorX, anchorY } = {}
  ) {
    if (!ctx || typeof ctx.drawImage !== 'function') return false;
    const entry = sprites.get(key);
    if (!entry || !entry.canvas || entry.canvas.isStub) return false;

    const ax = typeof anchorX === 'number' ? anchorX : entry.anchorX;
    const ay = typeof anchorY === 'number' ? anchorY : entry.anchorY;
    const drawX = Math.round(x);
    const drawY = Math.round(y);
    const dw = Math.round(entry.w * scale);
    const dh = Math.round(entry.h * scale);

    const drawImg = (img, extraAlpha = 1) => {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      const totalAlpha = alpha * extraAlpha;
      if (totalAlpha < 1) {
        ctx.globalAlpha *= Math.max(0, totalAlpha);
      }
      if (flipX) {
        ctx.translate(drawX, drawY);
        ctx.scale(-1, 1);
        ctx.drawImage(img, Math.round(-ax * scale), Math.round(-ay * scale), dw, dh);
      } else {
        ctx.drawImage(img, Math.round(drawX - ax * scale), Math.round(drawY - ay * scale), dw, dh);
      }
      ctx.restore();
    };

    if (flashWhite === true || (typeof flashWhite === 'number' && flashWhite >= 1)) {
      if (!entry.whiteCanvas) {
        entry.whiteCanvas = createWhiteSilhouetteCanvas(entry);
      }
      drawImg(entry.whiteCanvas, 1);
    } else if (typeof flashWhite === 'number' && flashWhite > 0) {
      drawImg(entry.canvas, 1);
      if (!entry.whiteCanvas) {
        entry.whiteCanvas = createWhiteSilhouetteCanvas(entry);
      }
      drawImg(entry.whiteCanvas, flashWhite);
    } else {
      drawImg(entry.canvas, 1);
    }

    return true;
  }

  /**
   * Returns a cached crisp PNG data URL (in browser) or crisp SVG data URL fallback
   * (in Node) for HUD equipment boxes (icon_sword, icon_estus_full, icon_estus_empty).
   */
  function getIconDataURL(key) {
    if (iconDataUrlCache.has(key)) {
      return iconDataUrlCache.get(key);
    }
    const entry = sprites.get(key);
    if (!entry) return '';

    let url = '';
    if (entry.canvas && !entry.canvas.isStub && typeof entry.canvas.toDataURL === 'function') {
      url = entry.canvas.toDataURL('image/png');
    } else if (entry.matrix) {
      url = buildMatrixSvgDataURL(entry.matrix, PALETTE);
    }
    iconDataUrlCache.set(key, url);
    return url;
  }

  /**
   * Returns an array of all registered sprite keys.
   */
  function listKeys() {
    return Array.from(sprites.keys());
  }

  return {
    registerExternalSheet,
    loadManifestOverrides,
    getSprite,
    hasSprite,
    drawSprite,
    getIconDataURL,
    listKeys,
  };
}
