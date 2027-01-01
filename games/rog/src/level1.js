/**
 * ROG — Bölüm 1: Yanan Harabe Şehir
 * Modular, data-driven level definition so future chapters (level2.js, bosses)
 * plug directly into createLevelInstance() and createGameEngine().
 *
 * Jump reachability reference (PLAYER_CFG.jumpVel = -295, GRAVITY = 780, runSpeed = 122):
 *   Max vertical jump height = 295^2 / (2 * 780) ≈ 55.8 px
 *   All upward step spacings are kept <= 40 px; all horizontal rooftop gaps <= 72 px.
 */

export const LEVEL_1 = {
  id: 1,
  name: 'Bölüm 1: Yanan Harabe Şehir',
  subtitle: 'KÜL KAPISINA GİDEN YOL',
  width: 2400,
  height: 270,
  groundY: 224,

  playerSpawn: { x: 76, y: 196 },

  // Gothic Fog Gate (Kül Kapısı) at the eastern end of the burning city
  goal: { x: 2290, y: 156, w: 36, h: 68 },

  // Solid stone cobblestone street, boundary ruin walls, and stepped ruined stone foundations
  solids: [
    // Continuous cobblestone street floor
    { x: 0, y: 224, w: 2400, h: 46, kind: 'ground' },

    // Ruined city entry buttress (left) & sanctuary backstop wall (right of Fog Gate)
    { x: 0, y: 120, w: 20, h: 104, kind: 'wall' },
    { x: 2368, y: 100, w: 32, h: 124, kind: 'wall' },

    // Zone 2 — Ruined Watchpost Dais (+22 px step)
    { x: 560, y: 202, w: 128, h: 22, kind: 'building' },

    // Zone 3 — Collapsed Courtyard Terrace (+28 px step)
    { x: 1008, y: 196, w: 160, h: 28, kind: 'building' },

    // Zone 4 — Sunken Bell-Tower Plinth (+24 px step)
    { x: 1520, y: 200, w: 144, h: 24, kind: 'building' },

    // Zone 5 — Ashen Gate Sanctuary Steps (+16 px step)
    { x: 1968, y: 208, w: 128, h: 16, kind: 'building' },
  ],

  // Jump-through one-way upper routes: collapsed gothic balconies, ledges, and rooftop walkways
  platforms: [
    // Zone 1 — Entry Street Ledge & Balcony (immediately visible in opening viewport)
    { x: 176, y: 186, w: 84, h: 10, kind: 'ledge' },    // dy = 38 from street (224)
    { x: 288, y: 150, w: 124, h: 10, kind: 'balcony' }, // dy = 36 from ledge (186), gap 28

    // Zone 2 — Burned Tenement Balconies & Twin Rooftops
    { x: 468, y: 146, w: 112, h: 10, kind: 'balcony' }, // dy = 4 from 150, gap 56
    { x: 596, y: 168, w: 88, h: 10, kind: 'ledge' },    // dy = 34 from Watchpost Dais (202)
    { x: 696, y: 132, w: 168, h: 10, kind: 'roof' },    // dy = 36 from 168, gap 12
    { x: 840, y: 184, w: 116, h: 10, kind: 'balcony' }, // dy = 40 from street (224)
    { x: 916, y: 124, w: 144, h: 10, kind: 'roof' },    // dy = 8 from 132, gap 52

    // Zone 3 — Collapsed Viaduct & High Rooftop Walkway
    { x: 1092, y: 158, w: 120, h: 10, kind: 'balcony' }, // dy = 38 from Courtyard (196)
    { x: 1244, y: 120, w: 176, h: 10, kind: 'roof' },    // dy = 38 from 158, gap 32
    { x: 1272, y: 184, w: 112, h: 10, kind: 'ledge' },   // dy = 40 from street (224)
    { x: 1456, y: 148, w: 116, h: 10, kind: 'balcony' }, // drop 28 from 120, gap 36

    // Zone 4 — Bell-Tower Ruins & High Catwalk
    { x: 1580, y: 164, w: 92, h: 10, kind: 'ledge' },    // dy = 36 from Plinth (200)
    { x: 1704, y: 128, w: 164, h: 10, kind: 'roof' },    // dy = 36 from 164, gap 32
    { x: 1760, y: 186, w: 120, h: 10, kind: 'balcony' }, // dy = 38 from street (224)

    // Zone 5 — Sanctuary Overlook leading to the Fog Gate arena
    { x: 1916, y: 148, w: 132, h: 10, kind: 'balcony' }, // dy = 38 from 186 (gap 36) / drop 20 from 128 (gap 48)
    { x: 2076, y: 178, w: 88, h: 10, kind: 'ledge' },    // dy = 30 from Ashen Step (208), dy = 30 below 148 (gap 28)
  ],

  // 14 flickering fire braziers illuminating both street and elevated rooftop paths
  braziers: [
    { x: 116, y: 224, radius: 74 },
    { x: 276, y: 224, radius: 68 },
    { x: 520, y: 146, radius: 62 },
    { x: 670, y: 202, radius: 70 },
    { x: 772, y: 132, radius: 64 },
    { x: 960, y: 224, radius: 72 },
    { x: 1152, y: 196, radius: 76 },
    { x: 1332, y: 120, radius: 64 },
    { x: 1472, y: 224, radius: 70 },
    { x: 1644, y: 200, radius: 72 },
    { x: 1784, y: 128, radius: 64 },
    { x: 2030, y: 208, radius: 72 },
    { x: 2268, y: 224, radius: 84 },
    { x: 2342, y: 224, radius: 80 },
  ],

  // Gothic environmental storytelling props (pillars, arches, tattered banners, burning rubble)
  props: [
    // Zone 1 — Entry Street
    { kind: 'arch', x: 56, y: 224 },
    { kind: 'pillar', x: 160, y: 224 },
    { kind: 'rubble', x: 224, y: 224 },
    { kind: 'banner', x: 350, y: 150 },
    { kind: 'pillar', x: 444, y: 224 },

    // Zone 2 — Burned Tenements
    { kind: 'banner', x: 576, y: 202 },
    { kind: 'rubble', x: 740, y: 224 },
    { kind: 'banner', x: 830, y: 132 },
    { kind: 'arch', x: 860, y: 224 },
    { kind: 'pillar', x: 980, y: 124 },

    // Zone 3 — Collapsed Viaduct & Courtyard
    { kind: 'pillar', x: 1024, y: 196 },
    { kind: 'banner', x: 1120, y: 196 },
    { kind: 'arch', x: 1224, y: 224 },
    { kind: 'banner', x: 1280, y: 120 },
    { kind: 'rubble', x: 1368, y: 224 },
    { kind: 'pillar', x: 1492, y: 224 },

    // Zone 4 — Bell-Tower Ruins
    { kind: 'arch', x: 1556, y: 200 },
    { kind: 'rubble', x: 1712, y: 224 },
    { kind: 'banner', x: 1740, y: 128 },
    { kind: 'pillar', x: 1896, y: 224 },
    { kind: 'banner', x: 1978, y: 148 },

    // Zone 5 — Approach to Kül Kapısı
    { kind: 'pillar', x: 2116, y: 224 },
    { kind: 'banner', x: 2168, y: 224 },
    { kind: 'rubble', x: 2232, y: 224 },
    { kind: 'banner', x: 2262, y: 224 },
  ],

  // 7 hand-placed enemies across lower burning streets, stone ruins, rooftops, and Fog Gate
  enemies: [
    // 1. Fair opening 1-on-1 duel on the burning street right past spawn
    {
      id: 'hollow_1',
      type: 'hollow_swordsman',
      x: 340,
      y: 196,
      patrolMinX: 255,
      patrolMaxX: 430,
    },
    // 2. Watchpost Dais guardian
    {
      id: 'hollow_2',
      type: 'hollow_swordsman',
      x: 620,
      y: 174,
      patrolMinX: 568,
      patrolMaxX: 668,
    },
    // 3. Rooftop ambush duelist (High Roof 1)
    {
      id: 'hollow_3',
      type: 'hollow_swordsman',
      x: 780,
      y: 104,
      patrolMinX: 708,
      patrolMaxX: 842,
    },
    // 4. First heavy Warden holding the Collapsed Courtyard Terrace
    {
      id: 'warden_courtyard',
      type: 'hollow_warden',
      x: 1088,
      y: 164,
      patrolMinX: 1018,
      patrolMaxX: 1144,
    },
    // 5. High Viaduct Roof sentinel
    {
      id: 'hollow_4',
      type: 'hollow_swordsman',
      x: 1330,
      y: 92,
      patrolMinX: 1256,
      patrolMaxX: 1398,
    },
    // 6. Burning street prowler past Bell-Tower Plinth
    {
      id: 'hollow_5',
      type: 'hollow_swordsman',
      x: 1790,
      y: 196,
      patrolMinX: 1690,
      patrolMaxX: 1910,
    },
    // 7. Heavy Gate Warden defending Kül Kapısı (Fog Gate)
    {
      id: 'warden_gate',
      type: 'hollow_warden',
      x: 2195,
      y: 192,
      patrolMinX: 2120,
      patrolMaxX: 2265,
    },
  ],
};

/**
 * Returns a clean runtime deep copy of a level definition so runs never mutate static data.
 */
export function createLevelInstance(levelData = LEVEL_1) {
  return {
    id: levelData.id,
    name: levelData.name,
    subtitle: levelData.subtitle,
    width: levelData.width,
    height: levelData.height,
    groundY: levelData.groundY,
    playerSpawn: { ...levelData.playerSpawn },
    goal: { ...levelData.goal },
    solids: (levelData.solids || []).map((s) => ({ ...s })),
    platforms: (levelData.platforms || []).map((p) => ({ ...p })),
    braziers: (levelData.braziers || []).map((b) => ({ ...b })),
    props: (levelData.props || []).map((pr) => ({ ...pr })),
    enemies: (levelData.enemies || []).map((e) => ({ ...e })),
  };
}
