// Derin Kazı 3D — Lazy Culled 3D Voxel Mine Engine, 3D DDA Raycaster & Persistence

import {
  STORAGE_KEY,
  WORLD_CFG,
  BLOCK_TYPES,
  EXPANSION_SIZES,
} from './config.js';

const NEIGHBORS_6 = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

const CHEST_CHANCE = 0.022;

function cellKey(bx, by, bz) {
  return `${bx},${by},${bz}`;
}

function clampExpansionLevel(lvl) {
  const maxLvl = EXPANSION_SIZES.length - 1;
  const n = Math.floor(Number(lvl) || 0);
  return Math.max(0, Math.min(maxLvl, n));
}

function generateSeed() {
  return ((Math.random() * 0x7fffffff) | 0) + 1;
}

// Deterministic avalanche hash -> [0, 1)
function hashCoords(seed, bx, by, bz, salt = 0) {
  let h = ((seed | 0) ^ Math.imul(salt | 0, 0x9e3779b1)) | 0;
  h = Math.imul(h ^ (bx | 0), 0x85ebca6b);
  h = Math.imul(h ^ (by | 0), 0xc2b2ae35);
  h = Math.imul(h ^ (bz | 0), 0x27d4eb2f);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function getInfiniteDepthScale(depth) {
  return depth >= 76 ? 1 + (depth - 75) * 0.035 : 1;
}

function computeChestStats(depth) {
  const baseValue = Math.round((50 + depth * 14) * (1 + depth * 0.025));
  const value = depth >= 76
    ? Math.round(baseValue * getInfiniteDepthScale(depth))
    : baseValue;

  let maxHp;
  if (depth <= 10) {
    maxHp = 30;
  } else if (depth <= 25) {
    maxHp = 75;
  } else if (depth <= 45) {
    maxHp = 190;
  } else if (depth <= 75) {
    maxHp = 480;
  } else {
    maxHp = Math.round(1100 * getInfiniteDepthScale(depth));
  }

  return { maxHp, value };
}

function pickTypeForDepth(depth, roll) {
  // Layer 1: Toprak Katmanı (1m - 10m)
  if (depth <= 10) {
    if (depth === 1) {
      if (roll < 0.88) return 'grass_dirt';
      if (roll < 0.96) return 'dirt';
      return 'clay';
    }
    const coalChance = 0.12 + (depth - 2) * 0.014; // 12% -> 23.2%
    const clayChance = 0.24;
    if (roll < coalChance) return 'coal';
    if (roll < coalChance + clayChance) return 'clay';
    return 'dirt';
  }

  // Layer 2: Taş Katmanı (11m - 25m)
  if (depth <= 25) {
    const ironChance = 0.10 + ((depth - 11) / 14) * 0.12; // 10% -> 22%
    const copperChance = 0.24;
    if (roll < ironChance) return 'iron';
    if (roll < ironChance + copperChance) return 'copper';
    return 'stone';
  }

  // Layer 3: Sert Kaya Katmanı (26m - 45m)
  if (depth <= 45) {
    const goldChance = 0.10 + ((depth - 26) / 19) * 0.12; // 10% -> 22%
    const silverChance = 0.24;
    if (roll < goldChance) return 'gold_ore';
    if (roll < goldChance + silverChance) return 'silver';
    return 'hardrock';
  }

  // Layer 4: Granit Katmanı (46m - 75m)
  if (depth <= 75) {
    const sapphireChance = 0.10 + ((depth - 46) / 29) * 0.12; // 10% -> 22%
    const emeraldChance = 0.24;
    if (roll < sapphireChance) return 'sapphire';
    if (roll < sapphireChance + emeraldChance) return 'emerald';
    return 'granite';
  }

  // Layer 5: Obsidyen & Çekirdek (76m+, infinite)
  const coreChance = Math.min(0.24, 0.09 + (depth - 76) * 0.002);
  const diamondChance = 0.24;
  if (roll < coreChance) return 'core_crystal';
  if (roll < coreChance + diamondChance) return 'diamond';
  return 'obsidian';
}

function buildBlockRecord(bx, by, bz, typeId) {
  const depth = -by;
  const key = cellKey(bx, by, bz);

  if (typeId === 'chest') {
    const { maxHp, value } = computeChestStats(depth);
    return {
      key,
      bx,
      by,
      bz,
      depth,
      typeId: 'chest',
      hp: maxHp,
      maxHp,
      value,
      isChest: true,
    };
  }

  const def = BLOCK_TYPES[typeId] || BLOCK_TYPES.dirt;
  const scale = getInfiniteDepthScale(depth);
  const maxHp = Math.round(def.baseHp * scale);
  const value = Math.round(def.baseValue * scale);

  return {
    key,
    bx,
    by,
    bz,
    depth,
    typeId: def.id,
    hp: maxHp,
    maxHp,
    value,
    isChest: false,
  };
}

// ---------- Persistence (Node-safe localStorage) ----------

function getSafeStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return null;
}

export function createDefaultDigSave(seed = generateSeed()) {
  return {
    gold: 0,
    maxDepth: 0,
    seed: Number.isFinite(seed) && seed > 0 ? Math.floor(seed) : generateSeed(),
    upgrades: {
      pickaxe: 1,
      backpack: 1,
      autoMiner: 0,
      expansion: 0,
    },
    backpack: {},
    stats: {
      blocksBroken: 0,
      chestsFound: 0,
      totalEarned: 0,
    },
  };
}

function sanitizeSaveData(raw) {
  const base = createDefaultDigSave();
  if (!raw || typeof raw !== 'object') return base;

  const gold = Number(raw.gold);
  base.gold = Number.isFinite(gold) && gold >= 0 ? Math.floor(gold * 100) / 100 : 0;

  const maxDepth = Number(raw.maxDepth);
  base.maxDepth = Number.isFinite(maxDepth) && maxDepth >= 0 ? Math.floor(maxDepth) : 0;

  const seed = Number(raw.seed);
  if (Number.isFinite(seed) && seed > 0) {
    base.seed = Math.floor(seed);
  }

  if (raw.upgrades && typeof raw.upgrades === 'object') {
    base.upgrades.pickaxe = Math.max(1, Math.floor(Number(raw.upgrades.pickaxe) || 1));
    base.upgrades.backpack = Math.max(1, Math.floor(Number(raw.upgrades.backpack) || 1));
    base.upgrades.autoMiner = Math.max(0, Math.floor(Number(raw.upgrades.autoMiner) || 0));
    base.upgrades.expansion = clampExpansionLevel(raw.upgrades.expansion);
  }

  if (raw.backpack && typeof raw.backpack === 'object') {
    const cleanBag = {};
    for (const [typeId, count] of Object.entries(raw.backpack)) {
      const def = BLOCK_TYPES[typeId];
      const n = Math.floor(Number(count) || 0);
      if (def && !def.unbreakable && !def.isChest && n > 0) {
        cleanBag[typeId] = n;
      }
    }
    base.backpack = cleanBag;
  }

  if (raw.stats && typeof raw.stats === 'object') {
    base.stats.blocksBroken = Math.max(0, Math.floor(Number(raw.stats.blocksBroken) || 0));
    base.stats.chestsFound = Math.max(0, Math.floor(Number(raw.stats.chestsFound) || 0));
    base.stats.totalEarned = Math.max(0, Math.floor(Number(raw.stats.totalEarned) || 0));
  }

  return base;
}

export function loadDigSave() {
  const storage = getSafeStorage();
  if (!storage) return createDefaultDigSave();
  try {
    const rawText = storage.getItem(STORAGE_KEY);
    if (!rawText) return createDefaultDigSave();
    return sanitizeSaveData(JSON.parse(rawText));
  } catch {
    return createDefaultDigSave();
  }
}

export function saveDigProgress(data) {
  const clean = sanitizeSaveData(data);
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore quota / security errors cleanly
    }
  }
  return clean;
}

export function resetDigSave() {
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors cleanly
    }
  }
  return createDefaultDigSave();
}

// ---------- Culled 3D Voxel Mine Engine ----------

export function createMineWorld(seed = generateSeed(), expansionLevel = 0) {
  const worldSeed = Number.isFinite(seed) && seed > 0 ? Math.floor(seed) : generateSeed();
  let expLevel = clampExpansionLevel(expansionLevel);
  let halfExtent = EXPANSION_SIZES[expLevel];

  // dug maps key -> { bx, by, bz } so expansion & wall rebuild never need string splitting
  const dug = new Map();
  // Lazy cache of active (un-dug) blocks inside the pit
  const blocks = new Map();
  // Neighbor-culled visible pit blocks (at least 1 empty/air orthogonal neighbor)
  const visibleBlocks = new Map();
  // Neighbor-culled perimeter bedrock wall cells (outside pit, touching >= 1 dug pit cell)
  const visibleWallCells = new Map();

  let dirty = true;

  function isInsidePit(bx, bz) {
    return Math.abs(bx) <= halfExtent && Math.abs(bz) <= halfExtent;
  }

  function isSolidAt(bx, by, bz) {
    if (by >= 0) return false;
    if (isInsidePit(bx, bz)) {
      return !dug.has(cellKey(bx, by, bz));
    }
    // Perimeter shaft walls & surface ground floor (by <= -1 outside pit)
    return true;
  }

  function generateBlock(bx, by, bz) {
    const depth = -by;
    if (depth >= 2) {
      const chestRoll = hashCoords(worldSeed, bx, by, bz, 17);
      if (chestRoll < CHEST_CHANCE) {
        return buildBlockRecord(bx, by, bz, 'chest');
      }
    }
    const oreRoll = hashCoords(worldSeed, bx, by, bz, 31);
    const typeId = pickTypeForDepth(depth, oreRoll);
    return buildBlockRecord(bx, by, bz, typeId);
  }

  function getBlock(bx, by, bz) {
    if (by >= 0) return null;
    if (!isInsidePit(bx, bz)) return null;
    const key = cellKey(bx, by, bz);
    if (dug.has(key)) return null;

    let blk = blocks.get(key);
    if (!blk) {
      blk = generateBlock(bx, by, bz);
      blocks.set(key, blk);
    }
    return blk;
  }

  function hasAirNeighbor(bx, by, bz) {
    for (let i = 0; i < NEIGHBORS_6.length; i += 1) {
      const [dx, dy, dz] = NEIGHBORS_6[i];
      if (!isSolidAt(bx + dx, by + dy, bz + dz)) {
        return true;
      }
    }
    return false;
  }

  function initSurfaceLayer() {
    for (let bx = -halfExtent; bx <= halfExtent; bx += 1) {
      for (let bz = -halfExtent; bz <= halfExtent; bz += 1) {
        const blk = getBlock(bx, -1, bz);
        if (blk) {
          visibleBlocks.set(blk.key, blk);
        }
      }
    }
  }

  initSurfaceLayer();

  function damageBlock(bx, by, bz, dmg) {
    const block = getBlock(bx, by, bz);
    if (!block) {
      return {
        hit: false,
        broken: false,
        block: null,
        hpRatio: 0,
        newlyExposed: [],
      };
    }

    const amount = Math.max(0, Number(dmg) || 0);
    block.hp = Math.max(0, block.hp - amount);

    if (block.hp > 0) {
      return {
        hit: true,
        broken: false,
        block,
        hpRatio: block.hp / block.maxHp,
        newlyExposed: [],
      };
    }

    // Break block
    dug.set(block.key, { bx, by, bz });
    blocks.delete(block.key);
    visibleBlocks.delete(block.key);

    const newlyExposed = [];

    for (let i = 0; i < NEIGHBORS_6.length; i += 1) {
      const [dx, dy, dz] = NEIGHBORS_6[i];
      const nx = bx + dx;
      const ny = by + dy;
      const nz = bz + dz;

      if (ny >= 0) continue;

      const nKey = cellKey(nx, ny, nz);
      if (isInsidePit(nx, nz)) {
        if (!dug.has(nKey) && !visibleBlocks.has(nKey)) {
          const nb = getBlock(nx, ny, nz);
          if (nb) {
            visibleBlocks.set(nKey, nb);
            newlyExposed.push(nb);
          }
        }
      } else if (!visibleWallCells.has(nKey)) {
        visibleWallCells.set(nKey, { key: nKey, bx: nx, by: ny, bz: nz });
      }
    }

    dirty = true;

    return {
      hit: true,
      broken: true,
      block,
      hpRatio: 0,
      newlyExposed,
    };
  }

  function expandPit(newExpansionLevel) {
    const nextLevel = clampExpansionLevel(newExpansionLevel);
    const nextHalf = EXPANSION_SIZES[nextLevel];
    if (nextHalf <= halfExtent) return false;

    const prevHalf = halfExtent;
    expLevel = nextLevel;
    halfExtent = nextHalf;

    // 1. Rebuild visible shaft walls cleanly & expose any newly-inside blocks next to dug tunnels
    visibleWallCells.clear();

    for (const pos of dug.values()) {
      for (let i = 0; i < NEIGHBORS_6.length; i += 1) {
        const [dx, dy, dz] = NEIGHBORS_6[i];
        const nx = pos.bx + dx;
        const ny = pos.by + dy;
        const nz = pos.bz + dz;

        if (ny >= 0) continue;

        const nKey = cellKey(nx, ny, nz);
        if (isInsidePit(nx, nz)) {
          if (!dug.has(nKey) && !visibleBlocks.has(nKey)) {
            const nb = getBlock(nx, ny, nz);
            if (nb) visibleBlocks.set(nKey, nb);
          }
        } else if (!visibleWallCells.has(nKey)) {
          visibleWallCells.set(nKey, { key: nKey, bx: nx, by: ny, bz: nz });
        }
      }
    }

    // 2. Expose the newly opened perimeter ring on the top surface (by = -1)
    for (let bx = -halfExtent; bx <= halfExtent; bx += 1) {
      for (let bz = -halfExtent; bz <= halfExtent; bz += 1) {
        if (Math.abs(bx) > prevHalf || Math.abs(bz) > prevHalf) {
          const key = cellKey(bx, -1, bz);
          if (!dug.has(key) && !visibleBlocks.has(key)) {
            const blk = getBlock(bx, -1, bz);
            if (blk) visibleBlocks.set(key, blk);
          }
        }
      }
    }

    dirty = true;
    return true;
  }

  // Helper for deterministic chest/block placement (e.g. QA hooks)
  function setBlockType(bx, by, bz, typeId) {
    if (by >= 0 || !isInsidePit(bx, bz)) return null;
    if (!BLOCK_TYPES[typeId] || BLOCK_TYPES[typeId].unbreakable) return null;

    const key = cellKey(bx, by, bz);
    if (dug.has(key)) {
      dug.delete(key);
    }

    const blk = buildBlockRecord(bx, by, bz, typeId);
    blocks.set(key, blk);

    if (hasAirNeighbor(bx, by, bz)) {
      visibleBlocks.set(key, blk);
    } else {
      visibleBlocks.delete(key);
    }

    dirty = true;
    return blk;
  }

  // Exact 3D Amanatides-Woo voxel DDA raycaster
  // Voxel (bx, by, bz) spans X:[bx-0.5, bx+0.5], Y:[by, by+1], Z:[bz-0.5, bz+0.5]
  function raycastBlock(ox, oy, oz, dx, dy, dz, maxDist = WORLD_CFG.reachDist) {
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-9 || maxDist <= 0) return null;

    const ndx = dx / len;
    const ndy = dy / len;
    const ndz = dz / len;

    // Shift into unit integer grid space [vx, vx+1] x [vy, vy+1] x [vz, vz+1]
    const sx = ox + 0.5;
    const sy = oy;
    const sz = oz + 0.5;

    let vx = Math.floor(sx);
    let vy = Math.floor(sy);
    let vz = Math.floor(sz);

    // Check if origin is already inside a solid cell
    if (isSolidAt(vx, vy, vz)) {
      if (vy <= -1 && isInsidePit(vx, vz)) {
        const blk = getBlock(vx, vy, vz);
        if (blk) {
          return {
            bx: vx,
            by: vy,
            bz: vz,
            block: blk,
            dist: 0,
            normal: { x: 0, y: 1, z: 0 },
          };
        }
      }
      return null;
    }

    const stepX = ndx > 0 ? 1 : ndx < 0 ? -1 : 0;
    const stepY = ndy > 0 ? 1 : ndy < 0 ? -1 : 0;
    const stepZ = ndz > 0 ? 1 : ndz < 0 ? -1 : 0;

    const tDeltaX = stepX !== 0 ? Math.abs(1 / ndx) : Infinity;
    const tDeltaY = stepY !== 0 ? Math.abs(1 / ndy) : Infinity;
    const tDeltaZ = stepZ !== 0 ? Math.abs(1 / ndz) : Infinity;

    let tMaxX = stepX > 0 ? (vx + 1 - sx) * tDeltaX : stepX < 0 ? (sx - vx) * tDeltaX : Infinity;
    let tMaxY = stepY > 0 ? (vy + 1 - sy) * tDeltaY : stepY < 0 ? (sy - vy) * tDeltaY : Infinity;
    let tMaxZ = stepZ > 0 ? (vz + 1 - sz) * tDeltaZ : stepZ < 0 ? (sz - vz) * tDeltaZ : Infinity;

    const maxSteps = Math.ceil(maxDist * 4) + 24;

    for (let step = 0; step < maxSteps; step += 1) {
      let t;
      let nx = 0;
      let ny = 0;
      let nz = 0;

      if (tMaxX <= tMaxY && tMaxX <= tMaxZ) {
        t = tMaxX;
        if (t > maxDist) return null;
        vx += stepX;
        tMaxX += tDeltaX;
        nx = -stepX;
      } else if (tMaxY <= tMaxZ) {
        t = tMaxY;
        if (t > maxDist) return null;
        vy += stepY;
        tMaxY += tDeltaY;
        ny = -stepY;
      } else {
        t = tMaxZ;
        if (t > maxDist) return null;
        vz += stepZ;
        tMaxZ += tDeltaZ;
        nz = -stepZ;
      }

      if (isSolidAt(vx, vy, vz)) {
        if (vy <= -1 && isInsidePit(vx, vz)) {
          const block = getBlock(vx, vy, vz);
          if (block) {
            return {
              bx: vx,
              by: vy,
              bz: vz,
              block,
              dist: t,
              normal: { x: nx, y: ny, z: nz },
            };
          }
        }
        // Hit unbreakable bedrock shaft wall or surface floor — stop ray!
        return null;
      }
    }

    return null;
  }

  return {
    seed: worldSeed,
    get dirty() {
      return dirty;
    },
    set dirty(val) {
      dirty = Boolean(val);
    },
    markClean() {
      dirty = false;
    },
    getExpansionLevel() {
      return expLevel;
    },
    getHalfExtent() {
      return halfExtent;
    },
    getSizeLabel() {
      const side = halfExtent * 2 + 1;
      return `${side}×${side}`;
    },
    isInsidePit,
    isSolidAt,
    getBlock,
    getVisibleBlocks() {
      return visibleBlocks;
    },
    getVisibleWallCells() {
      return visibleWallCells;
    },
    damageBlock,
    expandPit,
    setBlockType,
    raycastBlock,
    getStats() {
      return {
        visibleCount: visibleBlocks.size,
        wallCount: visibleWallCells.size,
        dugCount: dug.size,
      };
    },
  };
}
