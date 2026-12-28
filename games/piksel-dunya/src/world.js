import {
  WORLD_W,
  WORLD_H,
  BLOCK,
  BG,
  ITEMS_BY_ID,
  isTransparentBlock,
} from './blocks.js';

export const STORAGE_KEY = 'piksel_dunya_v1';

const SNOW_END = 68;
const FOREST_END = 150;
const SPAWN_X = 110;
const LIGHT_PADDING = 14;
const MAX_LIGHT = 15;

// Pre-allocated BFS buffers for zero-allocation lighting updates
const TOTAL_TILES = WORLD_W * WORLD_H;
const LIGHT_QUEUE = new Int32Array(TOTAL_TILES * 4);
const LIGHT_EMIT_BY_BLOCK = new Uint8Array(256);
for (const key in ITEMS_BY_ID) {
  const item = ITEMS_BY_ID[key];
  if (item.id >= 0 && item.id < 256) {
    LIGHT_EMIT_BY_BLOCK[item.id] = item.lightEmit || 0;
  }
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function hash1D(ix, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(seed, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t) {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function valueNoise1D(x, seed) {
  const ix = Math.floor(x);
  const fx = smoothstep(x - ix);
  return lerp(hash1D(ix, seed), hash1D(ix + 1, seed), fx);
}

function valueNoise2D(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);
  const v00 = hash2D(ix, iy, seed);
  const v10 = hash2D(ix + 1, iy, seed);
  const v01 = hash2D(ix, iy + 1, seed);
  const v11 = hash2D(ix + 1, iy + 1, seed);
  return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fy);
}

function fbm2D(x, y, seed) {
  const n1 = valueNoise2D(x, y, seed);
  const n2 = valueNoise2D(x * 2.03 + 17.3, y * 2.03 + 31.7, seed ^ 0x51a7b3c9);
  const n3 = valueNoise2D(x * 4.11 + 53.1, y * 4.11 + 11.9, seed ^ 0x2c9e1f4d);
  return n1 * 0.58 + n2 * 0.29 + n3 * 0.13;
}

export function getBiomeAtX(tx) {
  if (tx <= SNOW_END) {
    return { id: 'snow', name: 'Karlı Dağlar' };
  }
  if (tx <= FOREST_END) {
    return { id: 'forest', name: 'Yeşil Orman' };
  }
  return { id: 'desert', name: 'Altın Çöl' };
}

export function getTile(world, tx, ty) {
  if (tx < 0 || tx >= world.width || ty < 0 || ty >= world.height) {
    return BLOCK.AIR;
  }
  return world.tiles[ty * world.width + tx];
}

export function setTile(world, tx, ty, blockId) {
  if (tx < 0 || tx >= world.width || ty < 0 || ty >= world.height) {
    return;
  }
  world.tiles[ty * world.width + tx] = blockId;
  world.lightDirty = true;
}

export function getBgWall(world, tx, ty) {
  if (tx < 0 || tx >= world.width || ty < 0 || ty >= world.height) {
    return BG.NONE;
  }
  return world.bgWalls[ty * world.width + tx];
}

export function setBgWall(world, tx, ty, bgId) {
  if (tx < 0 || tx >= world.width || ty < 0 || ty >= world.height) {
    return;
  }
  world.bgWalls[ty * world.width + tx] = bgId;
  world.lightDirty = true;
}

function computeBiomeHeights(x, seed) {
  // Snow mountains: taller dramatic peaks & alpine ridges
  const snowBase = 25;
  const snowRidge =
    (valueNoise1D(x * 0.065, seed ^ 0x111) - 0.5) * 14 +
    (valueNoise1D(x * 0.15, seed ^ 0x222) - 0.5) * 6;
  const snowH = snowBase + snowRidge;

  // Forest & meadow: rolling cozy hills
  const forestBase = 34;
  const forestHills =
    (valueNoise1D(x * 0.055, seed ^ 0x333) - 0.5) * 9 +
    (valueNoise1D(x * 0.14, seed ^ 0x444) - 0.5) * 3.5;
  const forestH = forestBase + forestHills;

  // Desert: smooth sweeping sand dunes
  const desertBase = 36;
  const desertDunes =
    (valueNoise1D(x * 0.05, seed ^ 0x555) - 0.5) * 7.5 +
    Math.sin(x * 0.12 + (seed & 255)) * 1.4;
  const desertH = desertBase + desertDunes;

  // Smooth blending across biome borders (14-tile transition zones)
  const snowToForest = smoothstep((x - (SNOW_END - 7)) / 14);
  const forestToDesert = smoothstep((x - (FOREST_END - 7)) / 14);

  let h = lerp(snowH, forestH, snowToForest);
  h = lerp(h, desertH, forestToDesert);

  // Gently level a cozy clearing around spawn (x = 110)
  const spawnDist = Math.abs(x - SPAWN_X);
  if (spawnDist < 10) {
    const flatten = 1 - smoothstep(spawnDist / 10);
    h = lerp(h, 33, flatten * 0.8);
  }

  return Math.max(15, Math.min(48, Math.round(h)));
}

function placeOreVein(tiles, width, height, startX, startY, oreBlock, veinSize, rng, allowedHost) {
  let cx = startX;
  let cy = startY;
  for (let i = 0; i < veinSize; i++) {
    if (cx >= 1 && cx < width - 1 && cy >= 1 && cy < height - 2) {
      const idx = cy * width + cx;
      const cur = tiles[idx];
      if (cur === BLOCK.STONE || (allowedHost && cur === allowedHost)) {
        tiles[idx] = oreBlock;
      }
    }
    const dir = Math.floor(rng() * 6);
    if (dir === 0) cx += 1;
    else if (dir === 1) cx -= 1;
    else if (dir === 2) cy += 1;
    else if (dir === 3) cy -= 1;
    else if (dir === 4) {
      cx += rng() < 0.5 ? 1 : -1;
      cy += rng() < 0.5 ? 1 : -1;
    }
  }
}

function placeOakTree(tiles, width, height, x, groundY, rng) {
  const trunkH = 4 + Math.floor(rng() * 3); // 4..6
  const topY = groundY - trunkH;
  if (topY < 4) return;

  for (let y = groundY - 1; y >= topY; y--) {
    tiles[y * width + x] = BLOCK.WOOD;
  }

  // Rounded oak canopy
  for (let dy = -2; dy <= 1; dy++) {
    const radius = dy === -2 || dy === 1 ? 1 : 2;
    const ly = topY + dy;
    if (ly < 1 || ly >= height) continue;
    for (let dx = -radius; dx <= radius; dx++) {
      const lx = x + dx;
      if (lx < 1 || lx >= width - 1) continue;
      if (dx === 0 && dy > 0) continue; // keep trunk visible below canopy
      if (Math.abs(dx) === 2 && (dy === -1 || dy === 0) && rng() < 0.25) continue;
      const idx = ly * width + lx;
      if (tiles[idx] === BLOCK.AIR) {
        tiles[idx] = BLOCK.LEAVES;
      }
    }
  }
}

function placeSpruceTree(tiles, width, height, x, groundY, rng) {
  const trunkH = 5 + Math.floor(rng() * 4); // 5..8
  const topY = groundY - trunkH;
  if (topY < 3) return;

  for (let y = groundY - 1; y >= topY; y--) {
    tiles[y * width + x] = BLOCK.WOOD;
  }

  // Conical pine/spruce foliage tiers
  if (topY - 1 >= 1) {
    tiles[(topY - 1) * width + x] = BLOCK.LEAVES;
  }
  const tiers = [
    { dy: 0, r: 1 },
    { dy: 1, r: 1 },
    { dy: 2, r: 2 },
    { dy: 3, r: 2 },
    { dy: 4, r: 1 },
  ];
  for (const tier of tiers) {
    const ly = topY + tier.dy;
    if (ly >= groundY - 1 || ly < 1) continue;
    for (let dx = -tier.r; dx <= tier.r; dx++) {
      if (dx === 0 && tier.dy >= 2) continue;
      const lx = x + dx;
      if (lx < 1 || lx >= width - 1) continue;
      const idx = ly * width + lx;
      if (tiles[idx] === BLOCK.AIR) {
        tiles[idx] = BLOCK.LEAVES;
      }
    }
  }
}

export function generateWorld(seed = Date.now()) {
  const normSeed = (Math.floor(seed) || 1337) >>> 0;
  const rng = mulberry32(normSeed);

  const tiles = new Uint8Array(TOTAL_TILES);
  const bgWalls = new Uint8Array(TOTAL_TILES);
  const skyLight = new Uint8Array(TOTAL_TILES);
  const torchLight = new Uint8Array(TOTAL_TILES);
  const surfaceY = new Int16Array(WORLD_W);

  // 1. Terrain heightmap & biome strata
  for (let x = 0; x < WORLD_W; x++) {
    const sy = computeBiomeHeights(x, normSeed);
    surfaceY[x] = sy;
    const biome = getBiomeAtX(x).id;
    const soilDepth = 4 + Math.floor(valueNoise1D(x * 0.25, normSeed ^ 0x777) * 3); // 4..6

    for (let y = sy; y < WORLD_H; y++) {
      const idx = y * WORLD_W + x;

      if (y >= WORLD_H - 2) {
        tiles[idx] = BLOCK.BEDROCK;
        bgWalls[idx] = BG.STONE;
        continue;
      }

      const depth = y - sy;

      if (biome === 'snow') {
        if (depth === 0) {
          tiles[idx] = sy <= 22 ? BLOCK.SNOW : BLOCK.SNOW_GRASS;
        } else if (depth <= soilDepth) {
          const iceNoise = valueNoise2D(x * 0.25, y * 0.25, normSeed ^ 0x991);
          if (depth >= 2 && iceNoise > 0.72) {
            tiles[idx] = BLOCK.ICE;
          } else {
            tiles[idx] = depth <= 2 ? BLOCK.SNOW : BLOCK.DIRT;
          }
        } else {
          tiles[idx] = BLOCK.STONE;
        }

        if (depth >= 1) {
          bgWalls[idx] = depth <= soilDepth ? BG.DIRT : BG.STONE;
        }
      } else if (biome === 'forest') {
        if (depth === 0) {
          tiles[idx] = BLOCK.GRASS;
        } else if (depth <= soilDepth) {
          tiles[idx] = BLOCK.DIRT;
        } else {
          tiles[idx] = BLOCK.STONE;
        }

        if (depth >= 1) {
          bgWalls[idx] = depth <= soilDepth ? BG.DIRT : BG.STONE;
        }
      } else {
        // Desert biome
        const sandDepth = soilDepth;
        const sandstoneDepth = sandDepth + 7;
        if (depth <= sandDepth) {
          tiles[idx] = BLOCK.SAND;
        } else if (depth <= sandstoneDepth) {
          tiles[idx] = BLOCK.SANDSTONE;
        } else {
          tiles[idx] = BLOCK.STONE;
        }

        if (depth >= 1) {
          bgWalls[idx] = depth <= sandstoneDepth ? BG.SANDSTONE : BG.STONE;
        }
      }
    }
  }

  // 2. Winding organic underground cave systems (2D layered value noise)
  const caveSeedA = normSeed ^ 0x4a5b6c7d;
  const caveSeedB = normSeed ^ 0x1e2f3a4b;
  for (let y = 18; y < WORLD_H - 2; y++) {
    for (let x = 1; x < WORLD_W - 1; x++) {
      const sy = surfaceY[x];
      const depth = y - sy;
      if (depth < 5) continue;

      // Protect immediate ground below spawn from collapsing
      if (Math.abs(x - SPAWN_X) <= 6 && depth < 11) continue;

      const idx = y * WORLD_W + x;
      if (tiles[idx] === BLOCK.BEDROCK) continue;

      const n1 = fbm2D(x * 0.075, y * 0.11, caveSeedA);
      const n2 = fbm2D(x * 0.095 + 41.2, y * 0.13 + 19.8, caveSeedB);

      // Combine winding tunnels (ridge around 0.5) and cavern chambers (n1 > threshold)
      const isTunnel = Math.abs(n1 - 0.5) < 0.068 && n2 > 0.36;
      const isChamber = n1 > 0.67 && n2 > 0.52 && depth > 10;

      if (isTunnel || isChamber) {
        tiles[idx] = BLOCK.AIR;
      }
    }
  }

  // 3. Underground ore veins
  const coalVeins = 62;
  for (let i = 0; i < coalVeins; i++) {
    const vx = 2 + Math.floor(rng() * (WORLD_W - 4));
    const minY = surfaceY[vx] + 6;
    const maxY = WORLD_H - 5;
    if (minY < maxY) {
      const vy = minY + Math.floor(rng() * (maxY - minY));
      placeOreVein(tiles, WORLD_W, WORLD_H, vx, vy, BLOCK.COAL_ORE, 4 + Math.floor(rng() * 5), rng, BLOCK.SANDSTONE);
    }
  }

  const ironVeins = 46;
  for (let i = 0; i < ironVeins; i++) {
    const vx = 2 + Math.floor(rng() * (WORLD_W - 4));
    const minY = Math.max(surfaceY[vx] + 12, 42);
    const maxY = WORLD_H - 4;
    if (minY < maxY) {
      const vy = minY + Math.floor(rng() * (maxY - minY));
      placeOreVein(tiles, WORLD_W, WORLD_H, vx, vy, BLOCK.IRON_ORE, 3 + Math.floor(rng() * 5), rng, 0);
    }
  }

  const goldVeins = 26;
  for (let i = 0; i < goldVeins; i++) {
    const vx = 2 + Math.floor(rng() * (WORLD_W - 4));
    const minY = 54;
    const maxY = WORLD_H - 4;
    const vy = minY + Math.floor(rng() * (maxY - minY));
    placeOreVein(tiles, WORLD_W, WORLD_H, vx, vy, BLOCK.GOLD_ORE, 3 + Math.floor(rng() * 4), rng, 0);
  }

  const diamondVeins = 16;
  for (let i = 0; i < diamondVeins; i++) {
    const vx = 2 + Math.floor(rng() * (WORLD_W - 4));
    const minY = 67;
    const maxY = WORLD_H - 3;
    const vy = minY + Math.floor(rng() * (maxY - minY));
    placeOreVein(tiles, WORLD_W, WORLD_H, vx, vy, BLOCK.DIAMOND_ORE, 2 + Math.floor(rng() * 4), rng, 0);
  }

  // 4. Surface flora (trees, flowers, tall grass, cacti)
  let lastTreeX = -10;
  for (let x = 4; x < WORLD_W - 4; x++) {
    const sy = surfaceY[x];
    const groundTile = tiles[sy * WORLD_W + x];
    const aboveIdx = (sy - 1) * WORLD_W + x;
    if (tiles[aboveIdx] !== BLOCK.AIR) continue;

    const biome = getBiomeAtX(x).id;

    // Keep spawn clearing open & welcoming
    if (Math.abs(x - SPAWN_X) <= 5) {
      if (Math.abs(x - SPAWN_X) >= 3 && groundTile === BLOCK.GRASS && rng() < 0.35) {
        tiles[aboveIdx] = rng() < 0.5 ? BLOCK.FLOWER : BLOCK.TALL_GRASS;
      }
      continue;
    }

    if (biome === 'snow') {
      if (
        (groundTile === BLOCK.SNOW_GRASS || groundTile === BLOCK.SNOW) &&
        x - lastTreeX >= 6 &&
        Math.abs(surfaceY[x - 1] - sy) <= 1 &&
        Math.abs(surfaceY[x + 1] - sy) <= 1 &&
        rng() < 0.32
      ) {
        placeSpruceTree(tiles, WORLD_W, WORLD_H, x, sy, rng);
        lastTreeX = x;
      }
    } else if (biome === 'forest') {
      if (
        groundTile === BLOCK.GRASS &&
        x - lastTreeX >= 6 &&
        Math.abs(surfaceY[x - 1] - sy) <= 1 &&
        Math.abs(surfaceY[x + 1] - sy) <= 1 &&
        rng() < 0.34
      ) {
        placeOakTree(tiles, WORLD_W, WORLD_H, x, sy, rng);
        lastTreeX = x;
      } else if (groundTile === BLOCK.GRASS && rng() < 0.38) {
        tiles[aboveIdx] = rng() < 0.35 ? BLOCK.FLOWER : BLOCK.TALL_GRASS;
      }
    } else {
      // Desert cacti
      if (groundTile === BLOCK.SAND && x - lastTreeX >= 5 && rng() < 0.24) {
        const cactusH = 2 + Math.floor(rng() * 3); // 2..4
        for (let h = 1; h <= cactusH; h++) {
          const cy = sy - h;
          if (cy >= 2 && tiles[cy * WORLD_W + x] === BLOCK.AIR) {
            tiles[cy * WORLD_W + x] = BLOCK.CACTUS;
          }
        }
        lastTreeX = x;
      }
    }
  }

  // Ensure spawn tile and headroom are completely clear & safe
  const spawnGroundY = surfaceY[SPAWN_X];
  tiles[spawnGroundY * WORLD_W + SPAWN_X] = BLOCK.GRASS;
  tiles[(spawnGroundY - 1) * WORLD_W + SPAWN_X] = BLOCK.AIR;
  tiles[(spawnGroundY - 2) * WORLD_W + SPAWN_X] = BLOCK.AIR;
  const spawnTile = { x: SPAWN_X, y: spawnGroundY - 1 };

  const world = {
    seed: normSeed,
    width: WORLD_W,
    height: WORLD_H,
    tiles,
    bgWalls,
    skyLight,
    torchLight,
    surfaceY,
    spawnTile,
    lightDirty: true,
  };

  updateLighting(world, 0, WORLD_W - 1, 0, WORLD_H - 1);
  world.lightDirty = true;

  return world;
}

function floodFillLight(lightMap, tiles, width, x0, x1, y0, y1, queueHead, queueTail) {
  let head = queueHead;
  let tail = queueTail;

  while (head < tail) {
    const idx = LIGHT_QUEUE[head++];
    const curLight = lightMap[idx];
    if (curLight <= 1) continue;

    const tx = idx % width;
    const ty = (idx - tx) / width;

    // Left
    if (tx > x0) {
      const nIdx = idx - 1;
      const step = isTransparentBlock(tiles[nIdx]) ? 1 : 3;
      const nextL = curLight - step;
      if (nextL > lightMap[nIdx]) {
        lightMap[nIdx] = nextL;
        LIGHT_QUEUE[tail++] = nIdx;
      }
    }
    // Right
    if (tx < x1) {
      const nIdx = idx + 1;
      const step = isTransparentBlock(tiles[nIdx]) ? 1 : 3;
      const nextL = curLight - step;
      if (nextL > lightMap[nIdx]) {
        lightMap[nIdx] = nextL;
        LIGHT_QUEUE[tail++] = nIdx;
      }
    }
    // Up
    if (ty > y0) {
      const nIdx = idx - width;
      const step = isTransparentBlock(tiles[nIdx]) ? 1 : 3;
      const nextL = curLight - step;
      if (nextL > lightMap[nIdx]) {
        lightMap[nIdx] = nextL;
        LIGHT_QUEUE[tail++] = nIdx;
      }
    }
    // Down
    if (ty < y1) {
      const nIdx = idx + width;
      const step = isTransparentBlock(tiles[nIdx]) ? 1 : 3;
      const nextL = curLight - step;
      if (nextL > lightMap[nIdx]) {
        lightMap[nIdx] = nextL;
        LIGHT_QUEUE[tail++] = nIdx;
      }
    }
  }
}

export function updateLighting(world, minX = 0, maxX = world.width - 1, minY = 0, maxY = world.height - 1) {
  const { width, height, tiles, bgWalls, skyLight, torchLight } = world;

  const x0 = Math.max(0, Math.floor(minX) - LIGHT_PADDING);
  const x1 = Math.min(width - 1, Math.ceil(maxX) + LIGHT_PADDING);
  const y0 = Math.max(0, Math.floor(minY) - LIGHT_PADDING);
  const y1 = Math.min(height - 1, Math.ceil(maxY) + LIGHT_PADDING);

  // 1. Reset region and seed direct sunlight from top of world
  let skyTail = 0;
  for (let x = x0; x <= x1; x++) {
    let sun = MAX_LIGHT;
    for (let y = 0; y <= y1; y++) {
      const idx = y * width + x;
      const tile = tiles[idx];

      if (sun > 0) {
        if (tile === BLOCK.LEAVES || tile === BLOCK.ICE || tile === BLOCK.DOOR_CLOSED) {
          sun = sun > 2 ? sun - 2 : 0;
        } else if (!isTransparentBlock(tile)) {
          sun = 0;
        } else if (bgWalls[idx] !== BG.NONE && tile !== BLOCK.GLASS) {
          // Natural underground/interior background walls dim vertical sky shafts
          sun = sun > 2 ? sun - 2 : 0;
        }
      }

      if (y >= y0) {
        skyLight[idx] = sun;
        if (sun > 1) {
          LIGHT_QUEUE[skyTail++] = idx;
        }
      }
    }
  }

  floodFillLight(skyLight, tiles, width, x0, x1, y0, y1, 0, skyTail);

  // 2. Reset region and seed torch / emissive block light
  let torchTail = 0;
  for (let y = y0; y <= y1; y++) {
    const rowOffset = y * width;
    for (let x = x0; x <= x1; x++) {
      const idx = rowOffset + x;
      const emit = LIGHT_EMIT_BY_BLOCK[tiles[idx]];
      torchLight[idx] = emit;
      if (emit > 1) {
        LIGHT_QUEUE[torchTail++] = idx;
      }
    }
  }

  if (torchTail > 0) {
    floodFillLight(torchLight, tiles, width, x0, x1, y0, y1, 0, torchTail);
  }

  world.lightDirty = false;
}

function encodeRLE(arr) {
  if (!arr || arr.length === 0) return '';
  const parts = [];
  let prev = arr[0];
  let run = 1;
  for (let i = 1; i < arr.length; i++) {
    const val = arr[i];
    if (val === prev) {
      run++;
    } else {
      parts.push(run === 1 ? `${prev}` : `${prev}:${run}`);
      prev = val;
      run = 1;
    }
  }
  parts.push(run === 1 ? `${prev}` : `${prev}:${run}`);
  return parts.join(',');
}

function decodeRLE(str, expectedLength) {
  const out = new Uint8Array(expectedLength);
  if (typeof str !== 'string' || str.length === 0) return out;
  const parts = str.split(',');
  let offset = 0;
  for (let i = 0; i < parts.length && offset < expectedLength; i++) {
    const token = parts[i];
    const colon = token.indexOf(':');
    let val;
    let count;
    if (colon === -1) {
      val = parseInt(token, 10) & 255;
      count = 1;
    } else {
      val = parseInt(token.slice(0, colon), 10) & 255;
      count = parseInt(token.slice(colon + 1), 10) || 1;
    }
    const end = Math.min(expectedLength, offset + count);
    out.fill(val, offset, end);
    offset = end;
  }
  return out;
}

export function saveGameWorld(world, playerState, timeOfDay) {
  if (typeof localStorage === 'undefined' || !localStorage) {
    return false;
  }
  try {
    const payload = {
      v: 1,
      seed: world.seed,
      width: world.width,
      height: world.height,
      tiles: encodeRLE(world.tiles),
      bgWalls: encodeRLE(world.bgWalls),
      surfaceY: Array.from(world.surfaceY),
      spawnTile: world.spawnTile,
      playerState: playerState ?? null,
      timeOfDay: typeof timeOfDay === 'number' ? timeOfDay : 0.25,
      savedAt: Date.now(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch (_) {
    return false;
  }
}

export function loadGameWorld() {
  if (typeof localStorage === 'undefined' || !localStorage) {
    return null;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.v !== 1 || data.width !== WORLD_W || data.height !== WORLD_H) {
      return null;
    }

    const total = data.width * data.height;
    const tiles = decodeRLE(data.tiles, total);
    const bgWalls = decodeRLE(data.bgWalls, total);
    const skyLight = new Uint8Array(total);
    const torchLight = new Uint8Array(total);
    const surfaceY = new Int16Array(data.width);
    if (Array.isArray(data.surfaceY) && data.surfaceY.length === data.width) {
      for (let i = 0; i < data.width; i++) {
        surfaceY[i] = data.surfaceY[i];
      }
    }

    const spawnTile =
      data.spawnTile && typeof data.spawnTile.x === 'number' && typeof data.spawnTile.y === 'number'
        ? { x: data.spawnTile.x, y: data.spawnTile.y }
        : { x: SPAWN_X, y: Math.max(1, (surfaceY[SPAWN_X] || 33) - 1) };

    const world = {
      seed: data.seed || 1337,
      width: data.width,
      height: data.height,
      tiles,
      bgWalls,
      skyLight,
      torchLight,
      surfaceY,
      spawnTile,
      lightDirty: true,
    };

    updateLighting(world, 0, world.width - 1, 0, world.height - 1);
    world.lightDirty = true;

    return {
      world,
      playerState: data.playerState ?? null,
      timeOfDay: typeof data.timeOfDay === 'number' ? data.timeOfDay : 0.25,
    };
  } catch (_) {
    return null;
  }
}

export function clearSavedWorld() {
  if (typeof localStorage === 'undefined' || !localStorage) {
    return;
  }
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (_) {
    // Ignore storage errors
  }
}
