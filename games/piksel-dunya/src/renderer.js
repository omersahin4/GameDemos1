import {
  TILE_SIZE,
  WORLD_W,
  WORLD_H,
  BLOCK,
  BG,
  ITEM,
  ITEMS_BY_ID,
  isSolidBlock,
} from './blocks.js';
import {
  getTile,
  getBgWall,
  getBiomeAtX,
  updateLighting,
} from './world.js';

// Render 16x16 pixel sprites at an exact 2x ratio (32px per 24-unit world tile)
const RENDER_TILE_PX = 32;
const ZOOM = RENDER_TILE_PX / TILE_SIZE;
const SPRITE_SIZE = 16;

// Deterministic fast hash for pixel-art textures & stars
function hash2(x, y, seed = 0) {
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpRGB(c1, c2, t) {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  return [r, g, b];
}

function rgbStr(c, a = 1) {
  return a >= 1
    ? `rgb(${c[0]},${c[1]},${c[2]})`
    : `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
}

// Offscreen canvas helper (Node-safe)
function makeCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function px(ctx, x, y, color, w = 1, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

// ============================================================================
// 16x16 CRISP PIXEL-ART SPRITE ATLAS (Blocks, Bg Walls, Items, Tools, Cracks)
// ============================================================================

const spriteAtlas = {
  built: false,
  blocks: new Map(),
  bgs: new Map(),
  items: new Map(),
  cracks: [],
  iconURLs: new Map(),
};

// Debris particle palettes per block ID
const BLOCK_PARTICLE_COLORS = {
  [BLOCK.GRASS]: ['#4db83b', '#388e2c', '#8b5a34', '#6b4226'],
  [BLOCK.DIRT]: ['#8b5a34', '#744827', '#9f6c43', '#5c381d'],
  [BLOCK.STONE]: ['#8b949e', '#6e7681', '#a4adb7', '#545c65'],
  [BLOCK.SAND]: ['#ead088', '#d9ba6a', '#f5e1a4', '#c7a452'],
  [BLOCK.SANDSTONE]: ['#d4ae67', '#bc934d', '#e3c382', '#9e7939'],
  [BLOCK.SNOW_GRASS]: ['#f4faff', '#cfe8f8', '#7d563c', '#5e3d28'],
  [BLOCK.SNOW]: ['#ffffff', '#e4f2fb', '#c5dff2', '#d7ecfa'],
  [BLOCK.ICE]: ['#9be7ff', '#6cccf0', '#d6f7ff', '#4eaed6'],
  [BLOCK.WOOD]: ['#8a5a32', '#6f4422', '#a36f42', '#523117'],
  [BLOCK.LEAVES]: ['#3ea832', '#2d8225', '#5cc64a', '#1f611b'],
  [BLOCK.CACTUS]: ['#3b9c36', '#2a7828', '#52ba4a', '#d7e8a7'],
  [BLOCK.COAL_ORE]: ['#7d858e', '#26292e', '#3a3f47', '#5a626b'],
  [BLOCK.IRON_ORE]: ['#7d858e', '#d6a485', '#b88263', '#f2cfb8'],
  [BLOCK.GOLD_ORE]: ['#7d858e', '#f7c93b', '#ffe67a', '#c99616'],
  [BLOCK.DIAMOND_ORE]: ['#7d858e', '#3de8ff', '#a8f9ff', '#16b5d4'],
  [BLOCK.FLOWER]: ['#f4435c', '#ffd54f', '#46b33d', '#ff8095'],
  [BLOCK.TALL_GRASS]: ['#4ec23e', '#339428', '#73de5d'],
  [BLOCK.BEDROCK]: ['#2a2a33', '#1a1a22', '#444452'],
  [BLOCK.PLANKS]: ['#c99252', '#a87439', '#dfa96a', '#855827'],
  [BLOCK.BRICK]: ['#b84b39', '#993a2b', '#d1624e', '#d9cbb8'],
  [BLOCK.GLASS]: ['#d8f6ff', '#9be2f7', '#ffffff', '#75c4de'],
  [BLOCK.TORCH]: ['#ffaa2b', '#ffe869', '#8a5a32', '#ff5722'],
  [BLOCK.DOOR_CLOSED]: ['#a8703b', '#875529', '#c4894f', '#f0c448'],
  [BLOCK.DOOR_OPEN]: ['#a8703b', '#875529', '#c4894f'],
};

function drawNoiseBase(ctx, palette, seed) {
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const h = hash2(x, y, seed);
      const idx = Math.min(palette.length - 1, Math.floor(h * palette.length));
      px(ctx, x, y, palette[idx]);
    }
  }
}

function drawOreVein(ctx, stoneSeed, oreColors, oreSeed) {
  drawNoiseBase(ctx, ['#7b838d', '#707882', '#868e98', '#68707a'], stoneSeed);
  // Subtle rock cracks
  for (let i = 0; i < 6; i++) {
    const rx = Math.floor(hash2(i, 1, stoneSeed + 3) * 14);
    const ry = Math.floor(hash2(i, 2, stoneSeed + 3) * 14);
    px(ctx, rx, ry, '#596069', 2, 1);
  }
  // 4 chunky pixel ore clusters
  const spots = [
    [3, 3], [10, 4], [5, 10], [11, 11],
  ];
  for (let i = 0; i < spots.length; i++) {
    const ox = spots[i][0] + (hash2(i, 4, oreSeed) > 0.5 ? 1 : 0);
    const oy = spots[i][1] + (hash2(i, 5, oreSeed) > 0.5 ? -1 : 0);
    px(ctx, ox, oy, oreColors[0], 3, 2);
    px(ctx, ox + 1, oy + 2, oreColors[0], 2, 1);
    px(ctx, ox, oy, oreColors[1], 2, 1);
    px(ctx, ox + 1, oy + 1, oreColors[2], 1, 1);
  }
}

function createBlockSprite(blockId) {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  if (!c) return null;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  switch (blockId) {
    case BLOCK.DIRT: {
      drawNoiseBase(ctx, ['#875732', '#7a4d2b', '#93623a', '#6e4323'], 11);
      // Tiny pebbles
      px(ctx, 3, 5, '#593419', 2, 1);
      px(ctx, 11, 3, '#a8754a', 1, 1);
      px(ctx, 9, 11, '#593419', 2, 1);
      px(ctx, 4, 13, '#a8754a', 1, 1);
      break;
    }

    case BLOCK.GRASS: {
      drawNoiseBase(ctx, ['#875732', '#7a4d2b', '#93623a', '#6e4323'], 12);
      px(ctx, 4, 10, '#593419', 2, 1);
      px(ctx, 11, 12, '#a8754a', 1, 1);
      // Lush green turf cap with organic overhang blades
      const overhang = [4, 5, 4, 3, 5, 6, 4, 4, 5, 6, 5, 3, 4, 5, 4, 3];
      for (let x = 0; x < 16; x++) {
        const h = overhang[x];
        px(ctx, x, 0, x % 3 === 0 ? '#74db4d' : '#58c439', 1, 2);
        px(ctx, x, 2, '#3ea82e', 1, Math.max(1, h - 2));
        px(ctx, x, h - 1, '#2b7a22', 1, 1);
        // Subtle shadow on dirt right beneath grass blade
        if (h < 16) px(ctx, x, h, '#5a361b', 1, 1);
      }
      break;
    }

    case BLOCK.STONE: {
      drawNoiseBase(ctx, ['#7c848e', '#717983', '#878f99', '#676f79'], 13);
      // Layered stone ridges & bevels
      px(ctx, 0, 0, '#969fa9', 16, 1);
      px(ctx, 1, 4, '#5c646e', 6, 1);
      px(ctx, 8, 5, '#929ba6', 6, 1);
      px(ctx, 3, 10, '#5c646e', 8, 1);
      px(ctx, 11, 9, '#929ba6', 4, 1);
      px(ctx, 0, 15, '#59616b', 16, 1);
      break;
    }

    case BLOCK.SAND: {
      drawNoiseBase(ctx, ['#ebd188', '#e1c476', '#f2dc9b', '#d4b564'], 14);
      // Wind-swept sand ripples
      px(ctx, 1, 3, '#f7e7b4', 6, 1);
      px(ctx, 9, 4, '#caa958', 5, 1);
      px(ctx, 3, 9, '#caa958', 6, 1);
      px(ctx, 10, 12, '#f7e7b4', 5, 1);
      break;
    }

    case BLOCK.SANDSTONE: {
      drawNoiseBase(ctx, ['#d5af68', '#c89f58', '#dfc07c', '#bb924b'], 15);
      // Sedimentary horizontal bands
      px(ctx, 0, 0, '#ebd094', 16, 2);
      px(ctx, 0, 5, '#a8813e', 16, 1);
      px(ctx, 0, 6, '#e2c382', 16, 1);
      px(ctx, 0, 11, '#a8813e', 16, 1);
      px(ctx, 7, 6, '#b08844', 1, 5);
      px(ctx, 12, 12, '#b08844', 1, 4);
      break;
    }

    case BLOCK.SNOW_GRASS: {
      drawNoiseBase(ctx, ['#785239', '#6b4730', '#845d43', '#5f3e28'], 16);
      const cap = [5, 6, 5, 4, 6, 7, 5, 4, 5, 6, 5, 4, 5, 6, 5, 4];
      for (let x = 0; x < 16; x++) {
        const h = cap[x];
        px(ctx, x, 0, '#ffffff', 1, 2);
        px(ctx, x, 2, '#e3f3fc', 1, Math.max(1, h - 3));
        px(ctx, x, h - 1, '#b6d8f0', 1, 1);
        if (h < 16) px(ctx, x, h, '#4f3321', 1, 1);
      }
      break;
    }

    case BLOCK.SNOW: {
      drawNoiseBase(ctx, ['#f5fbff', '#e8f5fd', '#ffffff', '#d8ecf9'], 17);
      px(ctx, 2, 4, '#c2dff2', 4, 1);
      px(ctx, 9, 10, '#c2dff2', 5, 1);
      px(ctx, 5, 12, '#ffffff', 3, 1);
      break;
    }

    case BLOCK.ICE: {
      drawNoiseBase(ctx, ['#8be1fa', '#76d3f2', '#a3ebff', '#66c5e8'], 18);
      // Crystalline specular diagonal glints
      px(ctx, 2, 2, '#ffffff', 2, 1);
      px(ctx, 3, 3, '#e3faff', 2, 1);
      px(ctx, 4, 4, '#ffffff', 1, 1);
      px(ctx, 10, 7, '#ffffff', 2, 1);
      px(ctx, 11, 8, '#e3faff', 2, 1);
      px(ctx, 6, 12, '#d6f7ff', 3, 1);
      // Subtle icy border
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5, 0.5, 15, 15);
      break;
    }

    case BLOCK.WOOD: {
      // Tree trunk bark with vertical wood grain
      for (let x = 0; x < 16; x++) {
        const ridge = (x % 4 === 0) ? '#5e391c' : (x % 4 === 2) ? '#99663b' : '#7d4f29';
        px(ctx, x, 0, ridge, 1, 16);
      }
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const h = hash2(x, y, 19);
          if (h > 0.82) px(ctx, x, y, '#4a2b14');
          else if (h < 0.14) px(ctx, x, y, '#ad784a');
        }
      }
      // Subtle bark side shading
      px(ctx, 0, 0, '#4a2b14', 1, 16);
      px(ctx, 15, 0, '#4a2b14', 1, 16);
      break;
    }

    case BLOCK.LEAVES: {
      // Airy pixel leafy clusters with tiny sky peep-holes
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const h = hash2(x, y, 20);
          if (h < 0.11 && (x > 1 && x < 14 && y > 1 && y < 14)) continue; // peep-hole
          if (h > 0.78) px(ctx, x, y, '#64cf4c');
          else if (h > 0.45) px(ctx, x, y, '#3ea832');
          else if (h > 0.22) px(ctx, x, y, '#2c8225');
          else px(ctx, x, y, '#1d5e19');
        }
      }
      // Sunlit leaf clusters on top-left
      px(ctx, 2, 2, '#7ce35d', 3, 2);
      px(ctx, 9, 3, '#7ce35d', 3, 2);
      px(ctx, 5, 8, '#5cc746', 3, 2);
      break;
    }

    case BLOCK.CACTUS: {
      // Ribbed desert cactus with tiny cream spines
      px(ctx, 1, 0, '#2c7d28', 14, 16);
      px(ctx, 2, 0, '#3ca337', 12, 16);
      px(ctx, 4, 0, '#50bd48', 2, 16);
      px(ctx, 8, 0, '#2a7526', 1, 16);
      px(ctx, 10, 0, '#50bd48', 2, 16);
      px(ctx, 13, 0, '#236620', 1, 16);
      // Spines
      const spines = [[0, 3], [0, 10], [15, 5], [15, 13], [5, 2], [11, 8], [4, 13]];
      for (const [sx, sy] of spines) {
        px(ctx, sx, sy, '#e9f2b6', 1, 1);
      }
      break;
    }

    case BLOCK.COAL_ORE:
      drawOreVein(ctx, 21, ['#21252b', '#39404a', '#14171c'], 31);
      break;

    case BLOCK.IRON_ORE:
      drawOreVein(ctx, 22, ['#ba8161', '#e8b99b', '#fff0e3'], 32);
      break;

    case BLOCK.GOLD_ORE:
      drawOreVein(ctx, 23, ['#cf9615', '#ffd33d', '#fff8ba'], 33);
      break;

    case BLOCK.DIAMOND_ORE:
      drawOreVein(ctx, 24, ['#11a8cc', '#44ecff', '#d6ffff'], 34);
      break;

    case BLOCK.FLOWER: {
      // Non-solid pixel wildflower
      px(ctx, 7, 8, '#36992c', 2, 8);
      px(ctx, 5, 11, '#4ec23e', 2, 2);
      px(ctx, 9, 12, '#4ec23e', 2, 2);
      // Blossom petals
      px(ctx, 6, 3, '#f4435c', 4, 5);
      px(ctx, 5, 4, '#ff6b81', 6, 3);
      px(ctx, 7, 5, '#ffe052', 2, 2);
      px(ctx, 7, 3, '#ff8fa0', 2, 1);
      break;
    }

    case BLOCK.TALL_GRASS: {
      // Non-solid lush wild grass blades
      const blades = [
        [2, 9, 7, '#3ea82e'],
        [4, 6, 10, '#59c944'],
        [7, 8, 8, '#308524'],
        [9, 5, 11, '#68db51'],
        [12, 8, 8, '#3ea82e'],
        [14, 10, 6, '#2d7a22'],
      ];
      for (const [bx, by, bh, col] of blades) {
        px(ctx, bx, by, col, 1, bh);
        if (by > 5) px(ctx, bx + (bx < 8 ? -1 : 1), by - 1, '#79e861', 1, 2);
      }
      break;
    }

    case BLOCK.BEDROCK: {
      drawNoiseBase(ctx, ['#262630', '#181820', '#383847', '#101017'], 25);
      px(ctx, 2, 3, '#4c4c5e', 4, 2);
      px(ctx, 9, 7, '#0d0d12', 5, 2);
      px(ctx, 4, 12, '#4c4c5e', 5, 2);
      break;
    }

    case BLOCK.PLANKS: {
      // Warm golden-oak crafted planks
      const rows = [
        ['#d19b58', '#c48b48', '#b8803f', '#825525'],
        ['#c7904d', '#d6a160', '#be8746', '#825525'],
        ['#d19b58', '#c28a48', '#b8803f', '#825525'],
        ['#c48d4b', '#d49e5c', '#ba8241', '#825525'],
      ];
      for (let r = 0; r < 4; r++) {
        const y0 = r * 4;
        px(ctx, 0, y0, rows[r][0], 16, 1);
        px(ctx, 0, y0 + 1, rows[r][1], 16, 1);
        px(ctx, 0, y0 + 2, rows[r][2], 16, 1);
        px(ctx, 0, y0 + 3, rows[r][3], 16, 1);
      }
      // Vertical joints + tiny nail dots
      px(ctx, 8, 0, '#784e22', 1, 4);
      px(ctx, 4, 4, '#784e22', 1, 4);
      px(ctx, 12, 8, '#784e22', 1, 4);
      px(ctx, 6, 12, '#784e22', 1, 4);
      px(ctx, 2, 1, '#613e1a', 1, 1);
      px(ctx, 10, 5, '#613e1a', 1, 1);
      px(ctx, 14, 9, '#613e1a', 1, 1);
      break;
    }

    case BLOCK.BRICK: {
      // Terracotta masonry bricks with cream mortar
      px(ctx, 0, 0, '#d8cab8', 16, 16);
      const brickCols = ['#b84c3a', '#c95744', '#a84131', '#bf503d'];
      for (let row = 0; row < 4; row++) {
        const y = row * 4;
        const offset = (row % 2) * 4;
        for (let b = -1; b < 3; b++) {
          const bx = b * 8 + offset;
          const col = brickCols[(row * 3 + b + 4) % brickCols.length];
          px(ctx, bx, y, col, 7, 3);
          px(ctx, bx, y, '#d9725f', 7, 1);
          px(ctx, bx, y + 2, '#8f3325', 7, 1);
        }
      }
      break;
    }

    case BLOCK.GLASS: {
      // Crisp translucent glass pane with reflection streaks
      ctx.clearRect(0, 0, 16, 16);
      px(ctx, 0, 0, 'rgba(182, 236, 252, 0.22)', 16, 16);
      // Frame
      px(ctx, 0, 0, '#9bd8eb', 16, 1);
      px(ctx, 0, 15, '#6faec4', 16, 1);
      px(ctx, 0, 0, '#9bd8eb', 1, 16);
      px(ctx, 15, 0, '#6faec4', 1, 16);
      // Crisp white diagonal reflection glints
      px(ctx, 3, 3, '#ffffff', 2, 1);
      px(ctx, 4, 4, '#e0f8ff', 2, 1);
      px(ctx, 5, 5, '#ffffff', 1, 1);
      px(ctx, 10, 9, '#ffffff', 2, 1);
      px(ctx, 11, 10, '#e0f8ff', 1, 1);
      break;
    }

    case BLOCK.TORCH: {
      // Wooden handle + glowing ember cap + vibrant pixel flame
      px(ctx, 7, 7, '#7d4f29', 2, 9);
      px(ctx, 7, 7, '#a86e3b', 1, 9);
      px(ctx, 6, 6, '#3d2817', 4, 2);
      // Outer flame
      px(ctx, 6, 2, '#ff6a1a', 4, 4);
      px(ctx, 7, 1, '#ff8e24', 2, 1);
      // Inner flame
      px(ctx, 7, 2, '#ffd84d', 2, 4);
      px(ctx, 7, 4, '#fffbd1', 2, 2);
      break;
    }

    case BLOCK.DOOR_CLOSED: {
      // Cozy framed wooden door with hinges & brass handle
      px(ctx, 2, 0, '#69401f', 12, 16);
      px(ctx, 3, 1, '#a8703b', 10, 14);
      // Vertical plank grooves
      px(ctx, 6, 1, '#855327', 1, 14);
      px(ctx, 9, 1, '#855327', 1, 14);
      // Highlight panel
      px(ctx, 4, 2, '#bf854d', 2, 5);
      px(ctx, 10, 2, '#bf854d', 2, 5);
      // Iron hinges
      px(ctx, 2, 3, '#485059', 2, 2);
      px(ctx, 2, 11, '#485059', 2, 2);
      // Golden doorknob
      px(ctx, 11, 8, '#ffd24c', 2, 2);
      px(ctx, 11, 8, '#fff2a6', 1, 1);
      break;
    }

    case BLOCK.DOOR_OPEN: {
      // Open wooden door swung aside on left edge so player walks cleanly through
      px(ctx, 0, 0, '#5c371a', 4, 16);
      px(ctx, 1, 1, '#9c6634', 2, 14);
      px(ctx, 1, 2, '#ba814a', 1, 12);
      // Iron hinges
      px(ctx, 0, 3, '#485059', 2, 2);
      px(ctx, 0, 11, '#485059', 2, 2);
      // Tiny doorknob edge
      px(ctx, 3, 8, '#ffd24c', 1, 2);
      break;
    }

    default: {
      drawNoiseBase(ctx, ['#999999', '#777777'], 99);
      break;
    }
  }

  return c;
}

function createBgSprite(bgId) {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  if (!c) return null;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  switch (bgId) {
    case BG.DIRT:
      drawNoiseBase(ctx, ['#4b301b', '#412816', '#54361f', '#382212'], 41);
      px(ctx, 3, 6, '#301c0e', 2, 1);
      px(ctx, 10, 12, '#301c0e', 2, 1);
      break;

    case BG.STONE:
      drawNoiseBase(ctx, ['#3f454d', '#373c44', '#474e57', '#30353c'], 42);
      px(ctx, 1, 5, '#292e34', 6, 1);
      px(ctx, 8, 11, '#292e34', 6, 1);
      break;

    case BG.SANDSTONE:
      drawNoiseBase(ctx, ['#735a34', '#664f2c', '#7d633b', '#594425'], 43);
      px(ctx, 0, 5, '#4c391e', 16, 1);
      px(ctx, 0, 11, '#4c391e', 16, 1);
      break;

    case BG.WOOD:
      // Cozy recessed dark oak cabin paneling
      for (let r = 0; r < 4; r++) {
        const y0 = r * 4;
        px(ctx, 0, y0, '#6e4c2a', 16, 1);
        px(ctx, 0, y0 + 1, '#634324', 16, 2);
        px(ctx, 0, y0 + 3, '#472f18', 16, 1);
      }
      px(ctx, 7, 0, '#452e17', 1, 4);
      px(ctx, 3, 4, '#452e17', 1, 4);
      px(ctx, 11, 8, '#452e17', 1, 4);
      px(ctx, 5, 12, '#452e17', 1, 4);
      break;

    case BG.STONE_BRICK:
      // Recessed castle stone-brick wall
      px(ctx, 0, 0, '#2d323a', 16, 16);
      for (let row = 0; row < 4; row++) {
        const y = row * 4;
        const offset = (row % 2) * 4;
        for (let b = -1; b < 3; b++) {
          const bx = b * 8 + offset;
          px(ctx, bx, y, '#4a525e', 7, 3);
          px(ctx, bx, y, '#58616f', 7, 1);
          px(ctx, bx, y + 2, '#3c434d', 7, 1);
        }
      }
      break;

    default:
      return null;
  }

  return c;
}

function createPickaxeSprite(headMain, headLight, headDark, handleMain, handleDark) {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  if (!c) return null;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // Diagonal wooden handle (bottom-left -> top-right)
  for (let i = 0; i < 10; i++) {
    const x = 2 + i;
    const y = 13 - i;
    px(ctx, x, y, handleMain, 2, 2);
    px(ctx, x + 1, y + 1, handleDark, 1, 1);
  }

  // Curved dual-prong pickaxe head (top-right arc)
  const headPixels = [
    [5, 2, headDark], [6, 2, headMain], [7, 2, headLight], [8, 2, headLight], [9, 2, headMain], [10, 2, headDark],
    [4, 3, headDark], [5, 3, headMain], [9, 3, headLight], [10, 3, headMain], [11, 3, headMain], [12, 3, headDark],
    [10, 4, headDark], [11, 4, headLight], [12, 4, headMain], [13, 4, headDark],
    [11, 5, headDark], [12, 5, headMain], [13, 5, headMain],
    [12, 6, headDark], [13, 6, headLight], [14, 6, headDark],
    [12, 7, headDark], [13, 7, headMain], [14, 7, headDark],
    [13, 8, headDark], [13, 9, headMain], [13, 10, headDark],
  ];
  for (const [x, y, col] of headPixels) {
    px(ctx, x, y, col, 1, 1);
  }
  return c;
}

function createWallItemIcon(bgSprite) {
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  if (!c) return null;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  // Slightly inset framed swatch so background wall items read distinctly in Hotbar/Craft
  px(ctx, 1, 1, '#1b1f27', 14, 14);
  if (bgSprite) {
    ctx.drawImage(bgSprite, 2, 2, 12, 12, 2, 2, 12, 12);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(1.5, 1.5, 13, 13);
  return c;
}

function createCrackSprites() {
  const stages = [];
  const lines = [
    [[7, 7], [8, 8], [8, 7]],
    [[6, 6], [7, 7], [8, 8], [9, 9], [6, 9], [5, 10]],
    [[4, 4], [5, 5], [6, 6], [7, 7], [8, 8], [9, 9], [10, 10], [6, 9], [5, 10], [9, 6], [10, 5]],
    [[3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [8, 8], [9, 9], [10, 10], [11, 11], [6, 9], [5, 10], [4, 12], [9, 6], [10, 5], [12, 4], [7, 4], [8, 12]],
    [[2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [8, 8], [9, 9], [10, 10], [11, 11], [12, 12], [13, 13],
      [6, 9], [5, 10], [4, 11], [3, 13], [9, 6], [10, 5], [11, 4], [13, 3], [7, 3], [7, 4], [8, 11], [8, 13], [2, 8], [4, 8], [12, 8], [14, 8]],
  ];
  for (let s = 0; s < lines.length; s++) {
    const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
    if (!c) continue;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    for (const [x, y] of lines[s]) {
      px(ctx, x, y, 'rgba(15, 12, 10, 0.85)', 1, 1);
      if (x + 1 < 16) px(ctx, x + 1, y, 'rgba(255, 255, 255, 0.22)', 1, 1);
    }
    stages.push(c);
  }
  return stages;
}

function ensureAtlas() {
  if (spriteAtlas.built || typeof document === 'undefined') return;
  spriteAtlas.built = true;

  // Build all foreground block sprites
  for (const id of Object.values(BLOCK)) {
    if (id === BLOCK.AIR) continue;
    const spr = createBlockSprite(id);
    if (spr) {
      spriteAtlas.blocks.set(id, spr);
      spriteAtlas.items.set(id, spr);
    }
  }

  // Build all background wall sprites
  for (const id of Object.values(BG)) {
    if (id === BG.NONE) continue;
    const spr = createBgSprite(id);
    if (spr) spriteAtlas.bgs.set(id, spr);
  }

  // Wall item icons
  if (ITEM.WOOD_WALL != null) {
    spriteAtlas.items.set(ITEM.WOOD_WALL, createWallItemIcon(spriteAtlas.bgs.get(BG.WOOD)));
  }
  if (ITEM.STONE_WALL != null) {
    spriteAtlas.items.set(ITEM.STONE_WALL, createWallItemIcon(spriteAtlas.bgs.get(BG.STONE_BRICK)));
  }

  // Pickaxe sprites
  if (ITEM.PICK_WOOD != null) {
    spriteAtlas.items.set(ITEM.PICK_WOOD, createPickaxeSprite('#ba8246', '#dea96c', '#7a5022', '#8f5b2e', '#5c3818'));
  }
  if (ITEM.PICK_STONE != null) {
    spriteAtlas.items.set(ITEM.PICK_STONE, createPickaxeSprite('#8c96a1', '#bcc6d1', '#535b63', '#8f5b2e', '#5c3818'));
  }
  if (ITEM.PICK_IRON != null) {
    spriteAtlas.items.set(ITEM.PICK_IRON, createPickaxeSprite('#cfd8e3', '#ffffff', '#758291', '#7d4d25', '#4d2d13'));
  }
  if (ITEM.PICK_DIAMOND != null) {
    spriteAtlas.items.set(ITEM.PICK_DIAMOND, createPickaxeSprite('#30e0f7', '#c2fbff', '#0d8da8', '#6b3f1e', '#40240f'));
  }

  spriteAtlas.cracks = createCrackSprites();
}

/**
 * Draw any item's crisp 16x16 pixel-art icon onto any 2D canvas context.
 */
export function drawItemIcon(ctx, itemId, x, y, size) {
  ensureAtlas();
  const spr = spriteAtlas.items.get(itemId);
  if (!spr || !ctx) return false;
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(spr, Math.round(x), Math.round(y), Math.round(size), Math.round(size));
  ctx.imageSmoothingEnabled = prevSmooth;
  return true;
}

function getCachedItemIconDataURL(itemId) {
  ensureAtlas();
  if (spriteAtlas.iconURLs.has(itemId)) {
    return spriteAtlas.iconURLs.get(itemId);
  }
  const spr = spriteAtlas.items.get(itemId);
  if (!spr) return '';
  // Scale cleanly 2x (32x32) with nearest-neighbor so CSS <img> icons stay razor crisp
  const out = makeCanvas(32, 32);
  if (!out) return '';
  const octx = out.getContext('2d');
  octx.imageSmoothingEnabled = false;
  octx.drawImage(spr, 0, 0, 32, 32);
  const url = out.toDataURL('image/png');
  spriteAtlas.iconURLs.set(itemId, url);
  return url;
}

// ============================================================================
// SKY, DAY-NIGHT CYCLE & MULTI-BIOME PARALLAX HELPERS
// ============================================================================

// Sky color keyframes across timeOfDay (0..1)
// 0.00 dawn, 0.25 sunny noon, 0.55 sunset, 0.78 starry night
const SKY_KEYS = [
  { t: 0.00, top: [46, 56, 118], mid: [176, 118, 134], bot: [252, 184, 126], sun: 0.45, night: 0.35 },
  { t: 0.10, top: [56, 146, 232], mid: [122, 198, 250], bot: [204, 238, 255], sun: 0.85, night: 0.00 },
  { t: 0.25, top: [40, 136, 235], mid: [108, 194, 252], bot: [192, 236, 255], sun: 1.00, night: 0.00 },
  { t: 0.45, top: [54, 132, 220], mid: [134, 192, 238], bot: [232, 224, 196], sun: 0.88, night: 0.00 },
  { t: 0.55, top: [48, 46, 114], mid: [176, 92, 112], bot: [252, 152, 92], sun: 0.42, night: 0.30 },
  { t: 0.66, top: [18, 24, 62], mid: [44, 48, 96], bot: [92, 74, 118], sun: 0.16, night: 0.82 },
  { t: 0.78, top: [9, 13, 34], mid: [17, 24, 56], bot: [30, 42, 78], sun: 0.12, night: 1.00 },
  { t: 0.92, top: [13, 18, 46], mid: [26, 36, 74], bot: [58, 62, 102], sun: 0.15, night: 0.88 },
];

function sampleSky(timeOfDay) {
  const t = ((timeOfDay % 1) + 1) % 1;
  let a = SKY_KEYS[SKY_KEYS.length - 1];
  let b = SKY_KEYS[0];
  let span = 1 - a.t + b.t;
  let u = (t >= a.t ? t - a.t : t + 1 - a.t) / span;

  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    if (t >= SKY_KEYS[i].t && t <= SKY_KEYS[i + 1].t) {
      a = SKY_KEYS[i];
      b = SKY_KEYS[i + 1];
      u = (t - a.t) / (b.t - a.t);
      break;
    }
  }
  return {
    top: lerpRGB(a.top, b.top, u),
    mid: lerpRGB(a.mid, b.mid, u),
    bot: lerpRGB(a.bot, b.bot, u),
    sun: lerp(a.sun, b.sun, u),
    night: lerp(a.night, b.night, u),
  };
}

const BIOME_PALETTES = {
  forest: {
    far: [92, 134, 148],
    mid: [64, 128, 84],
    midHighlight: [92, 162, 98],
  },
  desert: {
    far: [176, 136, 108],
    mid: [208, 164, 98],
    midHighlight: [232, 192, 120],
  },
  snow: {
    far: [148, 178, 206],
    mid: [186, 214, 232],
    midHighlight: [232, 246, 255],
  },
};

// Precomputed stars & clouds
const STARS = Array.from({ length: 85 }, (_, i) => ({
  x: hash2(i, 1, 701),
  y: hash2(i, 2, 701) * 0.62,
  size: hash2(i, 3, 701) > 0.78 ? 2 : 1,
  phase: hash2(i, 4, 701) * Math.PI * 2,
  speed: 1.5 + hash2(i, 5, 701) * 2.5,
}));

const CLOUDS = Array.from({ length: 11 }, (_, i) => ({
  baseX: i * 240 + hash2(i, 1, 809) * 140,
  yFrac: 0.08 + hash2(i, 2, 809) * 0.28,
  w: 64 + Math.floor(hash2(i, 3, 809) * 60),
  h: 16 + Math.floor(hash2(i, 4, 809) * 14),
  speed: 5 + hash2(i, 5, 809) * 8,
}));

// ============================================================================
// MAIN RENDERER FACTORY
// ============================================================================

export function createSandboxRenderer(canvas) {
  ensureAtlas();
  const ctx = canvas ? canvas.getContext('2d') : null;

  let viewW = 1280;
  let viewH = 720;
  let dpr = 1;
  let cameraX = 0;
  let cameraY = 0;
  let cameraInit = false;

  // Smoothly blended biome parallax colors
  let curFar = [...BIOME_PALETTES.forest.far];
  let curMid = [...BIOME_PALETTES.forest.mid];
  let curMidHi = [...BIOME_PALETTES.forest.midHighlight];

  // Track last lit tile bounds so walking/teleporting always updates lighting
  let lastLit = null;
  let lastWorldSeed = null;

  // Active pixel particles (block debris + rising torch embers)
  const particles = [];

  function resize() {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    viewW = Math.max(1, Math.floor(rect.width || window.innerWidth || 1280));
    viewH = Math.max(1, Math.floor(rect.height || window.innerHeight || 720));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.floor(viewW * dpr);
    const targetH = Math.floor(viewH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
  }

  function screenToWorld(clientX, clientY) {
    if (!canvas) return { wx: 0, wy: 0, tx: 0, ty: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const wx = cameraX + sx / ZOOM;
    const wy = cameraY + sy / ZOOM;
    const tx = Math.floor(wx / TILE_SIZE);
    const ty = Math.floor(wy / TILE_SIZE);
    return { wx, wy, tx, ty };
  }

  function getItemIconDataURL(itemId) {
    return getCachedItemIconDataURL(itemId);
  }

  function spawnBlockParticles(tx, ty, blockId, count = 8) {
    const palette = BLOCK_PARTICLE_COLORS[blockId] || ['#a0a8b0', '#707880'];
    const cx = (tx + 0.5) * TILE_SIZE;
    const cy = (ty + 0.5) * TILE_SIZE;
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * 0.9 + Math.random() * Math.PI * 0.8 + (Math.random() - 0.5) * 1.4;
      const speed = 35 + Math.random() * 95;
      particles.push({
        x: cx + (Math.random() - 0.5) * TILE_SIZE * 0.7,
        y: cy + (Math.random() - 0.5) * TILE_SIZE * 0.7,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        size: 2 + Math.floor(Math.random() * 3),
        color: palette[Math.floor(Math.random() * palette.length)],
        life: 0,
        maxLife: 0.35 + Math.random() * 0.35,
        gravity: 340,
        kind: 'debris',
      });
    }
  }

  function spawnTorchEmber(tx, ty) {
    if (particles.length > 220) return;
    particles.push({
      x: (tx + 0.5) * TILE_SIZE + (Math.random() - 0.5) * 4,
      y: (ty + 0.25) * TILE_SIZE,
      vx: (Math.random() - 0.5) * 10,
      vy: -(16 + Math.random() * 18),
      size: 2,
      color: Math.random() > 0.45 ? '#ffd84d' : '#ff7b24',
      life: 0,
      maxLife: 0.55 + Math.random() * 0.45,
      gravity: -8,
      kind: 'ember',
    });
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function drawSkyAndParallax(sky, timeOfDay, time, biomeId, dt) {
    // 1. Sky vertical gradient
    const grad = ctx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0, rgbStr(sky.top));
    grad.addColorStop(0.55, rgbStr(sky.mid));
    grad.addColorStop(1, rgbStr(sky.bot));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    // 2. Twinkling pixel stars at night
    if (sky.night > 0.04) {
      for (const s of STARS) {
        const twinkle = 0.55 + 0.45 * Math.sin(time * s.speed + s.phase);
        const alpha = clamp(sky.night * twinkle, 0, 1);
        ctx.fillStyle = `rgba(240, 248, 255, ${alpha.toFixed(3)})`;
        const sx = Math.floor(s.x * viewW);
        const sy = Math.floor(s.y * viewH);
        ctx.fillRect(sx, sy, s.size * 2, s.size * 2);
      }
    }

    // 3. Pixel Sun & Crescent Moon arcing across the sky
    const tNorm = ((timeOfDay % 1) + 1) % 1;
    // Sun visible roughly 0.00..0.58
    if (tNorm >= 0.0 && tNorm <= 0.60) {
      const u = tNorm / 0.60;
      const angle = Math.PI * (1 - u);
      const sunX = Math.round(viewW * (0.1 + 0.8 * u));
      const sunY = Math.round(viewH * 0.56 - Math.sin(angle) * viewH * 0.46);
      const sunAlpha = clamp(Math.sin(angle) * 2.2, 0, 1);

      // Soft warm glow rings
      ctx.fillStyle = `rgba(255, 224, 120, ${(0.12 * sunAlpha).toFixed(3)})`;
      ctx.fillRect(sunX - 36, sunY - 36, 72, 72);
      ctx.fillStyle = `rgba(255, 236, 156, ${(0.24 * sunAlpha).toFixed(3)})`;
      ctx.fillRect(sunX - 24, sunY - 24, 48, 48);
      // Crisp pixel sun disc
      ctx.fillStyle = `rgba(255, 218, 88, ${sunAlpha.toFixed(3)})`;
      ctx.fillRect(sunX - 16, sunY - 16, 32, 32);
      ctx.fillStyle = `rgba(255, 248, 196, ${sunAlpha.toFixed(3)})`;
      ctx.fillRect(sunX - 12, sunY - 12, 24, 24);
    }

    // Crescent Moon visible roughly 0.56..1.00 (and fading out at 0.00..0.04)
    if (tNorm >= 0.54 || tNorm <= 0.05) {
      const u = tNorm >= 0.54 ? (tNorm - 0.54) / 0.51 : (tNorm + 0.46) / 0.51;
      const angle = Math.PI * (1 - clamp(u, 0, 1));
      const moonX = Math.round(viewW * (0.12 + 0.76 * clamp(u, 0, 1)));
      const moonY = Math.round(viewH * 0.52 - Math.sin(angle) * viewH * 0.42);
      const moonAlpha = clamp(Math.sin(angle) * 2.4, 0, 1);

      // Soft cool moonlight glow
      ctx.fillStyle = `rgba(186, 216, 255, ${(0.12 * moonAlpha).toFixed(3)})`;
      ctx.fillRect(moonX - 26, moonY - 26, 52, 52);
      // Pixel crescent moon
      ctx.fillStyle = `rgba(232, 242, 255, ${moonAlpha.toFixed(3)})`;
      ctx.fillRect(moonX - 12, moonY - 12, 24, 24);
      // Cutout shadow matching sky tone to form crisp crescent
      ctx.fillStyle = rgbStr(sky.mid, moonAlpha);
      ctx.fillRect(moonX - 4, moonY - 14, 16, 18);
    }

    // 4. Fluffy slow-drifting pixel clouds
    const cloudRgb = sky.night > 0.5
      ? lerpRGB([230, 238, 248], [62, 74, 108], clamp((sky.night - 0.3) * 1.4, 0, 1))
      : lerpRGB([255, 255, 255], [255, 206, 178], clamp((1 - sky.sun) * 0.9, 0, 1));
    const cloudShadow = lerpRGB(cloudRgb, [40, 56, 88], 0.22);
    const wrapW = viewW + 400;
    for (const cl of CLOUDS) {
      const rawX = cl.baseX + time * cl.speed - cameraX * 0.12;
      const cx = ((rawX % wrapW) + wrapW) % wrapW - 200;
      const cy = Math.round(cl.yFrac * viewH);
      const cw = cl.w;
      const ch = cl.h;
      ctx.fillStyle = rgbStr(cloudShadow, 0.72);
      ctx.fillRect(Math.round(cx + 4), Math.round(cy + ch * 0.55), cw - 4, Math.round(ch * 0.55));
      ctx.fillStyle = rgbStr(cloudRgb, 0.86);
      ctx.fillRect(Math.round(cx), Math.round(cy + ch * 0.3), cw, Math.round(ch * 0.6));
      ctx.fillRect(Math.round(cx + cw * 0.18), Math.round(cy), Math.round(cw * 0.56), Math.round(ch * 0.55));
    }

    // 5. Smooth biome tint transition for parallax mountains & hills
    const targetPal = BIOME_PALETTES[biomeId] || BIOME_PALETTES.forest;
    const blend = clamp(dt * 2.5, 0, 1);
    curFar = lerpRGB(curFar, targetPal.far, blend);
    curMid = lerpRGB(curMid, targetPal.mid, blend);
    curMidHi = lerpRGB(curMidHi, targetPal.midHighlight, blend);

    // Darken mountains gently at night
    const nightDarken = sky.night * 0.68;
    const farCol = lerpRGB(curFar, [16, 22, 44], nightDarken);
    const midCol = lerpRGB(curMid, [14, 22, 36], nightDarken);
    const midHiCol = lerpRGB(curMidHi, [24, 34, 52], nightDarken);

    // Layer 1: Far distant jagged mountain peaks (parallax 0.08)
    const farBaseY = viewH * 0.70 - cameraY * 0.04;
    const farStep = 36;
    const farScroll = cameraX * 0.08;
    const farStart = Math.floor(farScroll / farStep) - 1;
    const farCount = Math.ceil(viewW / farStep) + 3;
    ctx.fillStyle = rgbStr(farCol, 0.85);
    ctx.beginPath();
    ctx.moveTo(0, viewH);
    for (let i = 0; i <= farCount; i++) {
      const idx = farStart + i;
      const sx = idx * farStep - farScroll;
      const h = Math.sin(idx * 0.45) * 44 + Math.cos(idx * 1.13) * 28 + Math.sin(idx * 2.1) * 14;
      ctx.lineTo(sx, farBaseY - Math.abs(h) - 24);
    }
    ctx.lineTo(viewW, viewH);
    ctx.closePath();
    ctx.fill();

    // Layer 2: Mid-ground rolling hills (parallax 0.20)
    const midBaseY = viewH * 0.78 - cameraY * 0.08;
    const midStep = 28;
    const midScroll = cameraX * 0.20;
    const midStart = Math.floor(midScroll / midStep) - 1;
    const midCount = Math.ceil(viewW / midStep) + 3;
    ctx.fillStyle = rgbStr(midHiCol, 0.92);
    ctx.beginPath();
    ctx.moveTo(0, viewH);
    for (let i = 0; i <= midCount; i++) {
      const idx = midStart + i;
      const sx = idx * midStep - midScroll;
      const h = Math.sin(idx * 0.32 + 1.2) * 30 + Math.cos(idx * 0.72) * 16;
      ctx.lineTo(sx, midBaseY - h - 6);
    }
    ctx.lineTo(viewW, viewH);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = rgbStr(midCol, 0.96);
    ctx.beginPath();
    ctx.moveTo(0, viewH);
    for (let i = 0; i <= midCount; i++) {
      const idx = midStart + i;
      const sx = idx * midStep - midScroll;
      const h = Math.sin(idx * 0.32 + 1.2) * 30 + Math.cos(idx * 0.72) * 16;
      ctx.lineTo(sx, midBaseY - h + 4);
    }
    ctx.lineTo(viewW, viewH);
    ctx.closePath();
    ctx.fill();
  }

  function drawPlayer(player, time, world, sunFactor) {
    if (!player) return;
    const centerX = player.x + (player.width || 14) * 0.5;
    const feetY = player.y + (player.height || 34);
    const facing = player.facing >= 0 ? 1 : -1;

    // Sample ambient light at player center
    const ptx = clamp(Math.floor(centerX / TILE_SIZE), 0, WORLD_W - 1);
    const pty = clamp(Math.floor((feetY - 16) / TILE_SIZE), 0, WORLD_H - 1);
    const idx = pty * WORLD_W + ptx;
    const skyL = world.skyLight ? (world.skyLight[idx] / 15) * sunFactor : 1;
    const torchL = world.torchLight ? (world.torchLight[idx] / 15) : 0;
    const heldSlot = player.slots && player.slots[player.selectedSlot];
    const holdingTorch = heldSlot && heldSlot.itemId === BLOCK.TORCH;
    const playerLight = Math.max(0.28, skyL, torchL, holdingTorch ? 0.92 : 0);

    // Subtle warm aura if holding a torch
    if (holdingTorch) {
      const glow = ctx.createRadialGradient(
        centerX + facing * 8, feetY - 18, 2,
        centerX + facing * 8, feetY - 18, 68
      );
      glow.addColorStop(0, 'rgba(255, 200, 96, 0.28)');
      glow.addColorStop(1, 'rgba(255, 160, 48, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(centerX - 68, feetY - 86, 136, 136);
    }

    ctx.save();
    ctx.translate(Math.round(centerX), Math.round(feetY));
    ctx.scale(facing, 1);

    // Pixel unit = 1.85 world px so adventurer is crisp ~22x34 world px
    const u = 1.9;
    const isMoving = Math.abs(player.vx || 0) > 8;
    const walk = isMoving && player.grounded ? Math.sin((player.walkCycle || 0) * 1.1) : 0;
    const bob = isMoving && player.grounded ? Math.abs(Math.cos((player.walkCycle || 0) * 1.1)) * -1.2 : 0;

    // Back leg
    const backLegShift = player.grounded ? -walk * 2.4 : -1.5;
    ctx.fillStyle = '#2b3d54';
    ctx.fillRect((-2 + backLegShift) * u, (-6 + bob) * u, 2.2 * u, 4.5 * u);
    ctx.fillStyle = '#4a2d18';
    ctx.fillRect((-2.2 + backLegShift) * u, (-2 + bob) * u, 2.6 * u, 2 * u);

    // Front leg
    const frontLegShift = player.grounded ? walk * 2.4 : 1.8;
    ctx.fillStyle = '#384f6e';
    ctx.fillRect((0 + frontLegShift) * u, (-6 + bob) * u, 2.2 * u, 4.5 * u);
    ctx.fillStyle = '#5e3a1f';
    ctx.fillRect((0 + frontLegShift) * u, (-2 + bob) * u, 2.8 * u, 2 * u);

    // Back arm (subtle)
    ctx.fillStyle = '#186b68';
    ctx.fillRect((-3.2 - walk * 1.2) * u, (-11.5 + bob) * u, 1.8 * u, 4.2 * u);

    // Torso: Vibrant teal/forest explorer tunic
    ctx.fillStyle = '#1e857d';
    ctx.fillRect(-3 * u, (-12 + bob) * u, 6 * u, 6.2 * u);
    // Tunic chest highlight & collar
    ctx.fillStyle = '#2ca69c';
    ctx.fillRect(-1.5 * u, (-11.5 + bob) * u, 3.5 * u, 4.5 * u);
    ctx.fillStyle = '#e8d5b0';
    ctx.fillRect(-1 * u, (-12 + bob) * u, 2.5 * u, 1 * u);

    // Leather belt + gold buckle
    ctx.fillStyle = '#5c361a';
    ctx.fillRect(-3 * u, (-7 + bob) * u, 6 * u, 1.2 * u);
    ctx.fillStyle = '#f5c842';
    ctx.fillRect(0.5 * u, (-7.1 + bob) * u, 1.5 * u, 1.3 * u);

    // Head: warm peach skin
    ctx.fillStyle = '#f4c39a';
    ctx.fillRect(-3 * u, (-17.5 + bob) * u, 6 * u, 5.5 * u);
    // Subtle cheek blush / shade
    ctx.fillStyle = '#e3a87d';
    ctx.fillRect(-3 * u, (-13.5 + bob) * u, 1.2 * u, 1.5 * u);

    // Expressive eyes looking forward
    ctx.fillStyle = '#1c1f26';
    ctx.fillRect(0.8 * u, (-15.5 + bob) * u, 1.2 * u, 1.6 * u);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(1.3 * u, (-15.5 + bob) * u, 0.6 * u, 0.7 * u);

    // Messy chestnut-brown hair with cowlick tuft
    ctx.fillStyle = '#5c351c';
    ctx.fillRect(-3.6 * u, (-18.6 + bob) * u, 7.2 * u, 2.4 * u);
    ctx.fillRect(-3.6 * u, (-16.6 + bob) * u, 2.2 * u, 3.4 * u);
    ctx.fillRect(-2.2 * u, (-19.4 + bob) * u, 3.5 * u, 1.1 * u);
    // Hair highlight
    ctx.fillStyle = '#7d4a28';
    ctx.fillRect(-1.5 * u, (-18.2 + bob) * u, 3.5 * u, 1 * u);

    // Swinging front arm + held item/pickaxe
    let swingAngle = walk * 0.25;
    if (player.swingTimer > 0 && player.swingDuration > 0) {
      const p = 1 - clamp(player.swingTimer / player.swingDuration, 0, 1);
      // Snappy forward mining/placing chop arc
      swingAngle = -1.35 + Math.sin(p * Math.PI) * 2.15;
    }

    ctx.save();
    ctx.translate(0.4 * u, (-10.8 + bob) * u);
    ctx.rotate(swingAngle);

    // Arm sleeve + hand
    ctx.fillStyle = '#25998f';
    ctx.fillRect(-0.8 * u, 0, 2 * u, 3.6 * u);
    ctx.fillStyle = '#f4c39a';
    ctx.fillRect(-0.7 * u, 3.4 * u, 1.9 * u, 1.5 * u);

    // Held item sprite
    if (heldSlot && heldSlot.itemId != null) {
      const spr = spriteAtlas.items.get(heldSlot.itemId);
      const meta = ITEMS_BY_ID[heldSlot.itemId];
      if (spr) {
        ctx.imageSmoothingEnabled = false;
        if (meta && meta.category === 'tool') {
          // Pickaxe held cleanly at hand pivot
          ctx.save();
          ctx.translate(0.6 * u, 3.8 * u);
          ctx.rotate(-0.65);
          ctx.drawImage(spr, -2, -13, 15, 15);
          ctx.restore();
        } else {
          // Mini block / torch / wall item in hand
          ctx.drawImage(spr, 0.2 * u, 1.5 * u, 9, 9);
        }
      }
    }
    ctx.restore();

    // Subtle darkness tint on character when in deep cave/night
    if (playerLight < 0.95) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = `rgba(8, 14, 30, ${((1 - playerLight) * 0.72).toFixed(3)})`;
      ctx.fillRect(-20, -45, 40, 50);
    }

    ctx.restore();
  }

  function render(state, dt = 0.016, time = 0) {
    if (!ctx || !canvas || !state || !state.world) return;
    ensureAtlas();

    const safeDt = clamp(dt || 0.016, 0.001, 0.08);
    const { world, player, drops, timeOfDay = 0.25, targetTile } = state;

    // Ensure canvas backing store matches CSS size
    if (canvas.width === 0 || canvas.height === 0) resize();

    // Camera smooth tracking (snap on first frame or large teleport)
    const viewWorldW = viewW / ZOOM;
    const viewWorldH = viewH / ZOOM;
    const maxCamX = Math.max(0, WORLD_W * TILE_SIZE - viewWorldW);
    const maxCamY = Math.max(0, WORLD_H * TILE_SIZE - viewWorldH);

    if (player) {
      const desiredX = clamp(player.x + (player.width || 14) * 0.5 - viewWorldW * 0.5, 0, maxCamX);
      const desiredY = clamp(player.y + (player.height || 34) * 0.5 - viewWorldH * 0.52, 0, maxCamY);
      const distSq = (desiredX - cameraX) ** 2 + (desiredY - cameraY) ** 2;
      if (!cameraInit || distSq > 220 * 220) {
        cameraX = desiredX;
        cameraY = desiredY;
        cameraInit = true;
      } else {
        const smooth = 1 - Math.exp(-10 * safeDt);
        cameraX += (desiredX - cameraX) * smooth;
        cameraY += (desiredY - cameraY) * smooth;
      }
    }

    if (state.camera) {
      state.camera.x = cameraX;
      state.camera.y = cameraY;
    }

    // Visible tile bounds
    const minTx = clamp(Math.floor(cameraX / TILE_SIZE) - 1, 0, WORLD_W - 1);
    const maxTx = clamp(Math.ceil((cameraX + viewWorldW) / TILE_SIZE) + 1, 0, WORLD_W - 1);
    const minTy = clamp(Math.floor(cameraY / TILE_SIZE) - 1, 0, WORLD_H - 1);
    const maxTy = clamp(Math.ceil((cameraY + viewWorldH) / TILE_SIZE) + 1, 0, WORLD_H - 1);

    // Update tile flood-fill lighting whenever dirty or camera shifted into new area
    const needLight =
      world.lightDirty ||
      lastWorldSeed !== world.seed ||
      !lastLit ||
      minTx < lastLit.minTx - 4 ||
      maxTx > lastLit.maxTx + 4 ||
      minTy < lastLit.minTy - 4 ||
      maxTy > lastLit.maxTy + 4;

    if (needLight && typeof updateLighting === 'function') {
      updateLighting(world, minTx, maxTx, minTy, maxTy);
      lastLit = { minTx, maxTx, minTy, maxTy };
      lastWorldSeed = world.seed;
    }

    // Sample sky & current biome
    const sky = sampleSky(timeOfDay);
    const sunFactor = typeof state.sunLevel === 'number'
      ? clamp(0.12 + state.sunLevel * 0.88, 0.12, 1)
      : sky.sun;

    const camCenterTx = clamp(Math.floor((cameraX + viewWorldW * 0.5) / TILE_SIZE), 0, WORLD_W - 1);
    const biome = getBiomeAtX(camCenterTx);

    // Reset transform & draw sky + parallax in CSS pixel space
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    drawSkyAndParallax(sky, timeOfDay, time, biome ? biome.id : 'forest', safeDt);

    // Switch into camera-translated world space
    ctx.save();
    ctx.scale(ZOOM, ZOOM);
    ctx.translate(-cameraX, -cameraY);
    ctx.imageSmoothingEnabled = false;

    const visibleTorches = [];

    // 1. Render Background Walls & Foreground Tiles
    for (let ty = minTy; ty <= maxTy; ty++) {
      const py = ty * TILE_SIZE;
      const rowOff = ty * WORLD_W;
      for (let tx = minTx; tx <= maxTx; tx++) {
        const pxPos = tx * TILE_SIZE;
        const tile = getTile(world, tx, ty);
        const bg = getBgWall(world, tx, ty);

        // Draw background wall if present and foreground isn't fully opaque solid
        if (bg !== BG.NONE) {
          const drawBg =
            tile === BLOCK.AIR ||
            tile === BLOCK.GLASS ||
            tile === BLOCK.TORCH ||
            tile === BLOCK.FLOWER ||
            tile === BLOCK.TALL_GRASS ||
            tile === BLOCK.DOOR_CLOSED ||
            tile === BLOCK.DOOR_OPEN ||
            tile === BLOCK.LEAVES;
          if (drawBg) {
            const bgSpr = spriteAtlas.bgs.get(bg);
            if (bgSpr) {
              ctx.drawImage(bgSpr, pxPos, py, TILE_SIZE, TILE_SIZE);
            }
          }
        }

        // Draw foreground block sprite
        if (tile !== BLOCK.AIR) {
          const spr = spriteAtlas.blocks.get(tile);
          if (spr) {
            ctx.drawImage(spr, pxPos, py, TILE_SIZE, TILE_SIZE);
          }

          if (tile === BLOCK.TORCH) {
            visibleTorches.push([tx, ty]);
            // Animated flame flicker tip
            const fl = Math.sin(time * 15 + tx * 3.1 + ty * 1.7);
            ctx.fillStyle = fl > 0 ? 'rgba(255, 240, 140, 0.85)' : 'rgba(255, 165, 48, 0.75)';
            ctx.fillRect(pxPos + 10.5, py + 1.5 + (fl > 0 ? -1 : 0), 3, 3);
            // Occasional tiny rising fire ember
            if (Math.random() < safeDt * 2.4) {
              spawnTorchEmber(tx, ty);
            }
          }
        }

        // Apply dynamic per-tile lighting (sunlight + warm flickering torchlight)
        const hasSurface = tile !== BLOCK.AIR || bg !== BG.NONE;
        const idx = rowOff + tx;
        const skyVal = world.skyLight ? world.skyLight[idx] : 15;
        const torchVal = world.torchLight ? world.torchLight[idx] : 0;

        if (hasSurface || skyVal < 15 || torchVal > 0) {
          const sLight = (skyVal / 15) * sunFactor;
          const flicker = torchVal > 0
            ? 0.94 + 0.06 * Math.sin(time * 9.5 + tx * 1.7 + ty * 2.3)
            : 1;
          const tLight = clamp((torchVal / 15) * flicker, 0, 1);
          const combined = clamp(Math.max(sLight, tLight) + Math.min(sLight, tLight) * 0.12, 0, 1);

          // Darkness overlay (only on tiles/walls or enclosed underground air so open sky stays crisp)
          const undergroundAir = !hasSurface && world.surfaceY && ty > world.surfaceY[tx] + 1;
          if ((hasSurface || undergroundAir) && combined < 0.99) {
            const darkAlpha = Math.pow(1 - combined, 1.15) * 0.94;
            ctx.fillStyle = `rgba(7, 11, 24, ${darkAlpha.toFixed(3)})`;
            ctx.fillRect(pxPos, py, TILE_SIZE, TILE_SIZE);
          }

          // Warm golden torch glow tint on illuminated tiles
          if (tLight > 0.08 && hasSurface) {
            const warmAlpha = tLight * (1 - sLight * 0.55) * 0.24;
            if (warmAlpha > 0.01) {
              ctx.fillStyle = `rgba(255, 178, 72, ${warmAlpha.toFixed(3)})`;
              ctx.fillRect(pxPos, py, TILE_SIZE, TILE_SIZE);
            }
          }
        }
      }
    }

    // 2. Soft golden radial glow around visible torches
    for (const [tx, ty] of visibleTorches) {
      const cx = (tx + 0.5) * TILE_SIZE;
      const cy = (ty + 0.3) * TILE_SIZE;
      const pulse = 1 + 0.06 * Math.sin(time * 10 + tx * 2.3 + ty);
      const radius = TILE_SIZE * 3.4 * pulse;
      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
      glow.addColorStop(0, 'rgba(255, 224, 128, 0.34)');
      glow.addColorStop(0.45, 'rgba(255, 168, 56, 0.14)');
      glow.addColorStop(1, 'rgba(255, 140, 32, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    }

    // 3. Mining crack overlay (stages 1..5)
    if (player && player.mining && player.mining.active && player.mining.progress > 0) {
      const stage = clamp(Math.floor(player.mining.progress * spriteAtlas.cracks.length), 0, spriteAtlas.cracks.length - 1);
      const crackSpr = spriteAtlas.cracks[stage];
      if (crackSpr) {
        ctx.drawImage(
          crackSpr,
          player.mining.tx * TILE_SIZE,
          player.mining.ty * TILE_SIZE,
          TILE_SIZE,
          TILE_SIZE
        );
      }
    }

    // 4. Dropped miniature pixel items bobbing on the ground
    if (Array.isArray(drops)) {
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        if (!d) continue;
        const spr = spriteAtlas.items.get(d.itemId);
        if (!spr) continue;
        const bob = Math.sin(time * 4.5 + i * 1.4) * 2.2;
        const dx = Math.round(d.x - 6);
        const dy = Math.round(d.y - 6 + bob);
        // Subtle shadow beneath drop
        ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
        ctx.fillRect(dx + 2, Math.round(d.y + 5), 8, 2);
        // Crisp mini icon
        ctx.drawImage(spr, dx, dy, 12, 12);
      }
    }

    // 5. Animated pixel adventurer character
    drawPlayer(player, time, world, sunFactor);

    // 6. Block debris & rising torch ember particles
    updateParticles(safeDt);
    for (const p of particles) {
      const alpha = clamp(1 - p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // 7. Target tile reticle outline
    if (
      targetTile &&
      targetTile.tx >= 0 &&
      targetTile.tx < WORLD_W &&
      targetTile.ty >= 0 &&
      targetTile.ty < WORLD_H
    ) {
      const rx = targetTile.tx * TILE_SIZE;
      const ry = targetTile.ty * TILE_SIZE;
      const inReach = !!targetTile.inReach;

      ctx.fillStyle = inReach
        ? 'rgba(255, 255, 255, 0.10)'
        : 'rgba(248, 113, 113, 0.06)';
      ctx.fillRect(rx, ry, TILE_SIZE, TILE_SIZE);

      // Clean corner brackets
      const col = inReach ? 'rgba(255, 244, 196, 0.94)' : 'rgba(248, 113, 113, 0.45)';
      const len = 6;
      const t = 1.5;
      ctx.fillStyle = col;
      // Top-left
      ctx.fillRect(rx, ry, len, t);
      ctx.fillRect(rx, ry, t, len);
      // Top-right
      ctx.fillRect(rx + TILE_SIZE - len, ry, len, t);
      ctx.fillRect(rx + TILE_SIZE - t, ry, t, len);
      // Bottom-left
      ctx.fillRect(rx, ry + TILE_SIZE - t, len, t);
      ctx.fillRect(rx, ry + TILE_SIZE - len, t, len);
      // Bottom-right
      ctx.fillRect(rx + TILE_SIZE - len, ry + TILE_SIZE - t, len, t);
      ctx.fillRect(rx + TILE_SIZE - t, ry + TILE_SIZE - len, t, len);
    }

    ctx.restore();
  }

  return {
    resize,
    screenToWorld,
    getItemIconDataURL,
    spawnBlockParticles,
    render,
  };
}
