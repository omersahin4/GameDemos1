// Derin Kazı 3D — Configuration, Economy, Layers, Block Types & Upgrade Tables

export const STORAGE_KEY = 'deep_dig_3d_v1';

export const WORLD_CFG = {
  spawn: { x: 0, y: 0.05, z: -6.5, yaw: Math.PI },
  shopPos: { x: 0, y: 0, z: -10.5 },
  shopZone: { x: 0, z: -8.5, radius: 2.9 },
  drillPos: { x: 9.5, y: 0, z: -5.5 },
  surfaceHalfSize: 15,
  reachDist: 4.9,
};

export const LAYERS = [
  {
    id: 'dirt',
    name: 'Toprak Katmanı',
    minDepth: 0,
    maxDepth: 10,
    color: '#65a30d',
    accent: '#a3e635',
  },
  {
    id: 'stone',
    name: 'Taş Katmanı',
    minDepth: 11,
    maxDepth: 25,
    color: '#78716c',
    accent: '#d6d3d1',
  },
  {
    id: 'hardrock',
    name: 'Sert Kaya Katmanı',
    minDepth: 26,
    maxDepth: 45,
    color: '#475569',
    accent: '#f59e0b',
  },
  {
    id: 'granite',
    name: 'Granit Katmanı',
    minDepth: 46,
    maxDepth: 75,
    color: '#2563eb',
    accent: '#34d399',
  },
  {
    id: 'obsidian',
    name: 'Obsidyen & Çekirdek',
    minDepth: 76,
    maxDepth: Infinity,
    color: '#9333ea',
    accent: '#f472b6',
  },
];

export const BLOCK_TYPES = {
  // Layer 1: Toprak Katmanı (0m - 10m)
  grass_dirt: {
    id: 'grass_dirt',
    name: 'Çimenli Toprak',
    color: 0x65a30d,
    accentColor: 0xa3e635,
    baseHp: 20,
    baseValue: 3,
    material: 'dirt',
  },
  dirt: {
    id: 'dirt',
    name: 'Toprak',
    color: 0x9a6338,
    accentColor: 0xc08457,
    baseHp: 24,
    baseValue: 4,
    material: 'dirt',
  },
  clay: {
    id: 'clay',
    name: 'Kil',
    color: 0xc97b5d,
    accentColor: 0xe2a085,
    baseHp: 34,
    baseValue: 7,
    material: 'dirt',
  },
  coal: {
    id: 'coal',
    name: 'Kömür',
    color: 0x2b3340,
    accentColor: 0x64748b,
    baseHp: 44,
    baseValue: 12,
    material: 'ore',
  },

  // Layer 2: Taş Katmanı (11m - 25m)
  stone: {
    id: 'stone',
    name: 'Taş',
    color: 0x85807b,
    accentColor: 0xb8b2ac,
    baseHp: 72,
    baseValue: 14,
    material: 'stone',
  },
  copper: {
    id: 'copper',
    name: 'Bakır Cevheri',
    color: 0xd96b27,
    accentColor: 0xfdba74,
    baseHp: 95,
    baseValue: 26,
    material: 'ore',
  },
  iron: {
    id: 'iron',
    name: 'Demir Cevheri',
    color: 0x9aa8b8,
    accentColor: 0xe2e8f0,
    baseHp: 125,
    baseValue: 42,
    material: 'ore',
  },

  // Layer 3: Sert Kaya Katmanı (26m - 45m)
  hardrock: {
    id: 'hardrock',
    name: 'Sert Kaya',
    color: 0x475569,
    accentColor: 0x94a3b8,
    baseHp: 210,
    baseValue: 55,
    material: 'stone',
  },
  silver: {
    id: 'silver',
    name: 'Gümüş Cevheri',
    color: 0xdbe4ee,
    accentColor: 0xffffff,
    baseHp: 270,
    baseValue: 95,
    material: 'ore',
  },
  gold_ore: {
    id: 'gold_ore',
    name: 'Altın Cevheri',
    color: 0xeab308,
    accentColor: 0xfef08a,
    baseHp: 340,
    baseValue: 155,
    material: 'ore',
  },

  // Layer 4: Granit Katmanı (46m - 75m)
  granite: {
    id: 'granite',
    name: 'Granit',
    color: 0x36507d,
    accentColor: 0x60a5fa,
    baseHp: 560,
    baseValue: 190,
    material: 'stone',
  },
  emerald: {
    id: 'emerald',
    name: 'Zümrüt',
    color: 0x10b981,
    accentColor: 0x6ee7b7,
    baseHp: 740,
    baseValue: 340,
    material: 'crystal',
  },
  sapphire: {
    id: 'sapphire',
    name: 'Safir',
    color: 0x2563eb,
    accentColor: 0x60a5fa,
    baseHp: 940,
    baseValue: 520,
    material: 'crystal',
  },

  // Layer 5: Obsidyen & Çekirdek (76m+)
  obsidian: {
    id: 'obsidian',
    name: 'Obsidyen',
    color: 0x4c1d95,
    accentColor: 0xa855f7,
    baseHp: 1550,
    baseValue: 680,
    material: 'stone',
  },
  diamond: {
    id: 'diamond',
    name: 'Elmas',
    color: 0x06b6d4,
    accentColor: 0xa5f3fc,
    baseHp: 2100,
    baseValue: 1250,
    material: 'crystal',
  },
  core_crystal: {
    id: 'core_crystal',
    name: 'Çekirdek Kristali',
    color: 0xd946ef,
    accentColor: 0xf9a8d4,
    baseHp: 2900,
    baseValue: 2200,
    material: 'crystal',
  },

  // Special Blocks
  chest: {
    id: 'chest',
    name: 'Hazine Sandığı',
    color: 0xb45309,
    accentColor: 0xfacc15,
    baseHp: 32,
    baseValue: 80,
    material: 'chest',
    isChest: true,
  },
  bedrock: {
    id: 'bedrock',
    name: 'Ana Kaya',
    color: 0x272a38,
    accentColor: 0x3e4459,
    baseHp: Infinity,
    baseValue: 0,
    material: 'stone',
    unbreakable: true,
  },
};

export const PICKAXE_TIERS = [
  {
    id: 'wood',
    name: 'Tahta',
    fullName: 'Tahta Kazma',
    headColor: 0xb07d4b,
    accentColor: 0x85582e,
    handleColor: 0x7c4d2b,
    glow: 0x000000,
  },
  {
    id: 'stone',
    name: 'Taş',
    fullName: 'Taş Kazma',
    headColor: 0x9ca3af,
    accentColor: 0xd1d5db,
    handleColor: 0x7c4d2b,
    glow: 0x000000,
  },
  {
    id: 'iron',
    name: 'Demir',
    fullName: 'Demir Kazma',
    headColor: 0xdbe4ee,
    accentColor: 0x94a3b8,
    handleColor: 0x6b4226,
    glow: 0x38bdf8,
  },
  {
    id: 'gold',
    name: 'Altın',
    fullName: 'Altın Kazma',
    headColor: 0xfacc15,
    accentColor: 0xfef08a,
    handleColor: 0x78350f,
    glow: 0xf59e0b,
  },
  {
    id: 'diamond',
    name: 'Elmas',
    fullName: 'Elmas Kazma',
    headColor: 0x22d3ee,
    accentColor: 0xa5f3fc,
    handleColor: 0x1e3a5f,
    glow: 0x06b6d4,
  },
  {
    id: 'core_crystal',
    name: 'Çekirdek Kristali',
    fullName: 'Çekirdek Kristali Kazma',
    headColor: 0xe879f9,
    accentColor: 0xfce7f3,
    handleColor: 0x3b0764,
    glow: 0xd946ef,
  },
];

export const EXPANSION_SIZES = [4, 5, 6, 7];

const EXPANSION_COSTS = [180, 650, 2200, null];
const BACKPACK_PRESET_CAPS = [15, 30, 55, 95, 155];

function roundToStep(value, step = 5) {
  return Math.max(step, Math.round(value / step) * step);
}

export function getPickaxeStats(lvl = 1) {
  const level = Math.max(1, Math.floor(Number(lvl) || 1));
  const tierIndex = Math.min(PICKAXE_TIERS.length - 1, level - 1);
  const tier = PICKAXE_TIERS[tierIndex];
  const plus = level > PICKAXE_TIERS.length ? ` +${level - PICKAXE_TIERS.length}` : '';
  const name = `${tier.name} Kazma${plus}`;
  const damage = Math.round(12 * Math.pow(1.88, level - 1));
  const swingInterval = Number(Math.max(0.14, 0.36 - (level - 1) * 0.025).toFixed(3));
  const cost = roundToStep(45 * Math.pow(2.35, level - 1), 5);

  return {
    level,
    name,
    tierIndex,
    damage,
    swingInterval,
    cost,
  };
}

export function getBackpackStats(lvl = 1) {
  const level = Math.max(1, Math.floor(Number(lvl) || 1));
  let capacity;
  if (level <= BACKPACK_PRESET_CAPS.length) {
    capacity = BACKPACK_PRESET_CAPS[level - 1];
  } else {
    capacity = roundToStep(155 * Math.pow(1.52, level - BACKPACK_PRESET_CAPS.length), 5);
  }
  const cost = roundToStep(40 * Math.pow(2.15, level - 1), 5);

  return {
    level,
    capacity,
    cost,
  };
}

export function getAutoMinerStats(lvl = 0, maxDepth = 0) {
  const level = Math.max(0, Math.floor(Number(lvl) || 0));
  const depthFactor = Math.max(5, Number.isFinite(maxDepth) ? maxDepth : 0);

  if (level === 0) {
    return {
      level: 0,
      goldPerSec: 0,
      cost: 85,
    };
  }

  const baseRate = 1.6 * Math.pow(1.65, level - 1);
  const depthMult = 1 + (depthFactor - 5) * 0.08;
  const goldPerSec = Number((baseRate * depthMult).toFixed(1));
  const cost = roundToStep(85 * Math.pow(2.25, level), 5);

  return {
    level,
    goldPerSec,
    cost,
  };
}

export function getExpansionStats(lvl = 0) {
  const maxLevel = EXPANSION_SIZES.length - 1;
  const level = Math.max(0, Math.min(maxLevel, Math.floor(Number(lvl) || 0)));
  const halfExtent = EXPANSION_SIZES[level];
  const side = halfExtent * 2 + 1;
  const label = `${side}×${side}`;
  const cost = level < maxLevel ? EXPANSION_COSTS[level] : null;

  return {
    level,
    maxLevel,
    halfExtent,
    side,
    label,
    cost,
  };
}

export const UPGRADES = {
  getPickaxeStats,
  getBackpackStats,
  getAutoMinerStats,
  getExpansionStats,
};

export function getLayerForDepth(depth = 0) {
  const d = Math.max(0, Math.floor(Number.isFinite(depth) ? depth : 0));
  let index = LAYERS.length - 1;
  for (let i = 0; i < LAYERS.length; i += 1) {
    if (d >= LAYERS[i].minDepth && d <= LAYERS[i].maxDepth) {
      index = i;
      break;
    }
  }
  const layer = LAYERS[index];
  const nextLayer = index < LAYERS.length - 1 ? LAYERS[index + 1] : null;
  const metersToNext = nextLayer ? Math.max(0, nextLayer.minDepth - d) : null;

  return {
    layer,
    index,
    nextLayer,
    metersToNext,
  };
}
