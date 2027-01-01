import * as THREE from 'three';
import {
  WORLD_CFG,
  BLOCK_TYPES,
  PICKAXE_TIERS,
  EXPANSION_SIZES,
  getPickaxeStats,
} from './config.js';

function toColorHex(c, fallback = 0x888888) {
  if (typeof c === 'number' && Number.isFinite(c)) return c;
  if (typeof c === 'string') {
    const parsed = parseInt(c.replace('#', ''), 16);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function hexToCss(hex) {
  return '#' + (toColorHex(hex) & 0xffffff).toString(16).padStart(6, '0');
}

function shadeHex(hex, factor) {
  const n = toColorHex(hex);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * factor)));
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}

function seededRand(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Generates crisp flat-shaded low-poly canvas textures for voxel blocks so every
 * stratum and ore type is immediately recognizable and rich without adding draw calls.
 */
function createBlockTexture(typeId, def, faceVariant = 'all') {
  if (typeof document === 'undefined') return null;
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const baseHex = toColorHex(def?.color, 0x7c7c7c);
  const accentHex = toColorHex(def?.accentColor, baseHex);
  const material = def?.material || 'stone';
  const rand = seededRand(hashStr(typeId + ':' + faceVariant));

  // Base fill
  if (typeId === 'grass_dirt' && faceVariant === 'top') {
    const grassMain = baseHex;
    const grassLite = accentHex;
    ctx.fillStyle = hexToCss(grassMain);
    ctx.fillRect(0, 0, size, size);
    // Low-poly meadow turf facets
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = i % 3 === 0 ? hexToCss(grassLite) : i % 2 === 0 ? shadeHex(grassMain, 1.1) : shadeHex(grassMain, 0.88);
      const x = Math.floor(rand() * 52);
      const y = Math.floor(rand() * 52);
      const w = 8 + Math.floor(rand() * 14);
      const h = 8 + Math.floor(rand() * 14);
      ctx.fillRect(x, y, w, h);
    }
    // Subtle lighter grass blade tips
    ctx.fillStyle = shadeHex(grassLite, 1.12);
    for (let i = 0; i < 12; i++) {
      ctx.fillRect(Math.floor(rand() * 58), Math.floor(rand() * 58), 4, 4);
    }
  } else if (typeId === 'grass_dirt' && faceVariant === 'side') {
    const dirtHex = toColorHex(BLOCK_TYPES?.dirt?.color, 0x9a6338);
    const grassMain = baseHex;
    const grassLite = accentHex;
    // Rich brown earth below
    ctx.fillStyle = hexToCss(dirtHex);
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = i % 2 === 0 ? shadeHex(dirtHex, 0.84) : shadeHex(dirtHex, 1.14);
      ctx.fillRect(Math.floor(rand() * 54), 14 + Math.floor(rand() * 44), 8 + Math.floor(rand() * 10), 6 + Math.floor(rand() * 8));
    }
    // Crisp jagged grass overhang along top edge
    ctx.fillStyle = hexToCss(grassMain);
    ctx.fillRect(0, 0, size, 14);
    for (let x = 0; x < size; x += 8) {
      const drop = 4 + Math.floor(rand() * 10);
      ctx.fillStyle = x % 16 === 0 ? hexToCss(grassLite) : hexToCss(grassMain);
      ctx.fillRect(x, 12, 8, drop);
    }
    ctx.fillStyle = shadeHex(grassMain, 0.72);
    ctx.fillRect(0, 12, size, 2);
  } else {
    ctx.fillStyle = hexToCss(baseHex);
    ctx.fillRect(0, 0, size, size);

    // Low-poly angular strata patches
    const patchCount = typeId === 'bedrock' ? 20 : 14;
    for (let i = 0; i < patchCount; i++) {
      ctx.fillStyle = i % 2 === 0 ? shadeHex(baseHex, 0.87) : shadeHex(baseHex, 1.11);
      const px = Math.floor(rand() * 52);
      const py = Math.floor(rand() * 52);
      const pw = 8 + Math.floor(rand() * 16);
      const ph = 8 + Math.floor(rand() * 16);
      ctx.fillRect(px, py, pw, ph);
    }

    if (typeId === 'bedrock') {
      // Heavy dark ribbed shaft wall bands
      ctx.fillStyle = shadeHex(baseHex, 0.65);
      for (let y = 8; y < size; y += 16) {
        ctx.fillRect(0, y, size, 3);
      }
      ctx.fillStyle = shadeHex(baseHex, 1.2);
      for (let i = 0; i < 8; i++) {
        ctx.fillRect(Math.floor(rand() * 52), Math.floor(rand() * 52), 10, 4);
      }
    } else if (material === 'ore' || material === 'crystal') {
      // Bold low-poly ore nuggets / faceted crystals
      const nuggetCount = material === 'crystal' ? 7 : 8;
      for (let i = 0; i < nuggetCount; i++) {
        const cx = 8 + Math.floor(rand() * 48);
        const cy = 8 + Math.floor(rand() * 48);
        const r = 5 + Math.floor(rand() * 5);

        // Dark socket outline
        ctx.fillStyle = shadeHex(baseHex, 0.58);
        ctx.beginPath();
        ctx.moveTo(cx, cy - r - 1);
        ctx.lineTo(cx + r + 1, cy - 1);
        ctx.lineTo(cx + r - 1, cy + r + 1);
        ctx.lineTo(cx - r, cy + r);
        ctx.lineTo(cx - r - 1, cy);
        ctx.closePath();
        ctx.fill();

        // Main ore/crystal facet
        ctx.fillStyle = hexToCss(accentHex);
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r, cy - 1);
        ctx.lineTo(cx + r - 2, cy + r - 1);
        ctx.lineTo(cx - r + 1, cy + r - 1);
        ctx.lineTo(cx - r, cy);
        ctx.closePath();
        ctx.fill();

        // Bright upper-left specular facet
        ctx.fillStyle = shadeHex(accentHex, 1.45);
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + Math.ceil(r * 0.4), cy - 1);
        ctx.lineTo(cx - Math.ceil(r * 0.5), cy);
        ctx.closePath();
        ctx.fill();
      }
    } else if (typeId === 'obsidian') {
      // Glossy volcanic purple-black diagonal shear veins
      ctx.strokeStyle = hexToCss(accentHex);
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        const sx = Math.floor(rand() * 48);
        const sy = Math.floor(rand() * 48);
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 10 + rand() * 10, sy + 6 + rand() * 10);
        ctx.stroke();
      }
    }
  }

  // Subtle voxel edge bevel border so adjacent blocks read crisply in 3D
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(2, size - 2);
  ctx.lineTo(2, 2);
  ctx.lineTo(size - 2, 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates 3 progressive mining crack textures for block breaking feedback.
 */
function createCrackTextures() {
  if (typeof document === 'undefined') return [null, null, null];
  return [1, 2, 3].map((stage) => {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return null;

    ctx.clearRect(0, 0, size, size);
    const rand = seededRand(900 + stage * 137);

    // Subtle dark bruise
    ctx.fillStyle = `rgba(12, 10, 14, ${0.08 + stage * 0.08})`;
    ctx.fillRect(0, 0, size, size);

    const arms = 3 + stage * 3;
    const cx = 32;
    const cy = 32;
    ctx.lineCap = 'square';

    for (let i = 0; i < arms; i++) {
      const baseAngle = (i / arms) * Math.PI * 2 + rand() * 0.45;
      let px = cx;
      let py = cy;
      const steps = 2 + stage;
      const stepLen = (7 + stage * 4.5);

      ctx.strokeStyle = 'rgba(10, 8, 12, 0.92)';
      ctx.lineWidth = 1.6 + stage * 0.7;
      ctx.beginPath();
      ctx.moveTo(px, py);
      for (let s = 0; s < steps; s++) {
        const ang = baseAngle + (rand() - 0.5) * 0.9;
        px += Math.cos(ang) * stepLen;
        py += Math.sin(ang) * stepLen;
        ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Subtle bright fracture rim
      ctx.strokeStyle = 'rgba(255, 240, 210, 0.35)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }

    if (stage >= 2) {
      ctx.fillStyle = 'rgba(8, 6, 10, 0.85)';
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy - 3);
      ctx.lineTo(cx + 4, cy - 6);
      ctx.lineTo(cx + 6, cy + 4);
      ctx.lineTo(cx - 4, cy + 5);
      ctx.closePath();
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
  });
}

function createSkyDome() {
  const geo = new THREE.SphereGeometry(135, 20, 14);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const zenith = new THREE.Color(0x1f76db);
  const midSky = new THREE.Color(0x55bff7);
  const horizon = new THREE.Color(0xcff2ff);
  const below = new THREE.Color(0x3a6a42);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 135;
    if (y >= 0.32) {
      tmp.copy(midSky).lerp(zenith, Math.min(1, (y - 0.32) / 0.68));
    } else if (y >= 0) {
      tmp.copy(horizon).lerp(midSky, y / 0.32);
    } else {
      tmp.copy(horizon).lerp(below, Math.min(1, -y * 3));
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -2;
  return mesh;
}

function createLowPolyCloud(seed) {
  const rand = seededRand(seed);
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    emissive: 0xdff4ff,
    emissiveIntensity: 0.25,
    flatShading: true,
  });
  const puffs = 3 + Math.floor(rand() * 3);
  for (let i = 0; i < puffs; i++) {
    const r = 1.6 + rand() * 1.6;
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mat);
    puff.position.set((i - puffs / 2) * 1.8 + (rand() - 0.5), (rand() - 0.5) * 0.7, (rand() - 0.5) * 1.4);
    puff.scale.set(1.25, 0.62, 0.95);
    group.add(puff);
  }
  return group;
}

function createLowPolyTree(scale = 1, seed = 1) {
  const rand = seededRand(seed);
  const group = new THREE.Group();

  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x7c4d2b, flatShading: true });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.35, 6), trunkMat);
  trunk.position.y = 0.675;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  const greens = [0x246b35, 0x2f8543, 0x3da152];
  const tiers = [
    { y: 1.75, r: 1.18, h: 1.55, c: greens[0] },
    { y: 2.65, r: 0.92, h: 1.35, c: greens[1] },
    { y: 3.42, r: 0.60, h: 1.05, c: greens[2] },
  ];

  tiers.forEach((t, idx) => {
    const mat = new THREE.MeshLambertMaterial({ color: t.c, flatShading: true });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 6), mat);
    cone.position.y = t.y;
    cone.rotation.y = idx * 0.45 + rand() * 0.5;
    cone.castShadow = true;
    cone.receiveShadow = true;
    group.add(cone);
  });

  group.scale.setScalar(scale);
  return group;
}

function createLowPolyFlower(colorHex) {
  const group = new THREE.Group();
  const stemMat = new THREE.MeshLambertMaterial({ color: 0x348a3e, flatShading: true });
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.05), stemMat);
  stem.position.y = 0.12;
  group.add(stem);

  const petalMat = new THREE.MeshLambertMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.12,
    flatShading: true,
  });
  const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), petalMat);
  head.position.y = 0.27;
  head.scale.set(1.2, 0.75, 1.2);
  group.add(head);

  return group;
}

/**
 * Builds the unmistakable Satış & Yükseltme Merkezi (Trading Booth) + pulsing shop ring.
 */
function buildShopBooth(shopPos, shopZone) {
  const root = new THREE.Group();

  const booth = new THREE.Group();
  booth.position.set(shopPos.x, shopPos.y, shopPos.z);
  root.add(booth);

  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x8d959e, flatShading: true });
  const darkWoodMat = new THREE.MeshLambertMaterial({ color: 0x6b3e1f, flatShading: true });
  const warmWoodMat = new THREE.MeshLambertMaterial({ color: 0xa46635, flatShading: true });
  const plankMat = new THREE.MeshLambertMaterial({ color: 0xc2854c, flatShading: true });
  const goldMat = new THREE.MeshLambertMaterial({
    color: 0xfbbf24,
    emissive: 0x92400e,
    emissiveIntensity: 0.35,
    flatShading: true,
  });

  // Stone foundation slab
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.24, 2.8), stoneMat);
  base.position.y = 0.12;
  base.receiveShadow = true;
  base.castShadow = true;
  booth.add(base);

  // Back wall
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.55, 0.22), warmWoodMat);
  backWall.position.set(0, 1.48, -1.12);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  booth.add(backWall);

  // Side half-walls
  for (const sx of [-2.02, 2.02]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 2.2), warmWoodMat);
    sideWall.position.set(sx, 0.76, -0.04);
    sideWall.castShadow = true;
    sideWall.receiveShadow = true;
    booth.add(sideWall);
  }

  // Four sturdy timber corner columns
  const postCoords = [
    [-2.05, -1.12],
    [2.05, -1.12],
    [-2.05, 1.06],
    [2.05, 1.06],
  ];
  for (const [px, pz] of postCoords) {
    const h = pz < 0 ? 2.95 : 2.60;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, h, 0.24), darkWoodMat);
    post.position.set(px, 0.22 + h / 2, pz);
    post.castShadow = true;
    post.receiveShadow = true;
    booth.add(post);
  }

  // Front counter body & overhanging plank counter top
  const counterBody = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.92, 0.75), warmWoodMat);
  counterBody.position.set(0, 0.70, 0.85);
  counterBody.castShadow = true;
  counterBody.receiveShadow = true;
  booth.add(counterBody);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.14, 1.02), plankMat);
  counterTop.position.set(0, 1.20, 0.92);
  counterTop.castShadow = true;
  counterTop.receiveShadow = true;
  booth.add(counterTop);

  // Velvet display tray + gleaming low-poly ore gems on counter
  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.06, 0.55),
    new THREE.MeshLambertMaterial({ color: 0x3b1d52, flatShading: true })
  );
  tray.position.set(-0.65, 1.30, 0.92);
  booth.add(tray);

  const gemSpecs = [
    { x: -1.18, color: 0x10b981, s: 0.16 }, // Emerald
    { x: -0.78, color: 0xfacc15, s: 0.15 }, // Gold
    { x: -0.38, color: 0x38bdf8, s: 0.17 }, // Sapphire/Diamond
    { x: -0.02, color: 0xc084fc, s: 0.15 }, // Core crystal
  ];
  for (const g of gemSpecs) {
    const gemMat = new THREE.MeshLambertMaterial({
      color: g.color,
      emissive: g.color,
      emissiveIntensity: 0.35,
      flatShading: true,
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(g.s, 0), gemMat);
    gem.position.set(g.x, 1.46, 0.92);
    gem.rotation.set(0.3, 0.6, 0.2);
    booth.add(gem);
  }

  // Stacked gold coins & small scale balance on right side of counter
  for (let i = 0; i < 3; i++) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12 + i * 0.07, 7), goldMat);
    stack.position.set(0.85 + i * 0.26, 1.33 + i * 0.035, 0.92);
    booth.add(stack);
  }

  // Angled red-amber striped roof canopy (7 alternating low-poly awning slats)
  const canopyGroup = new THREE.Group();
  canopyGroup.position.set(0, 2.98, 0.08);
  canopyGroup.rotation.x = 0.20; // pitched forward toward player (+Z)
  booth.add(canopyGroup);

  const redCanopy = new THREE.MeshLambertMaterial({ color: 0xdc2626, flatShading: true });
  const amberCanopy = new THREE.MeshLambertMaterial({ color: 0xf59e0b, flatShading: true });
  const stripeCount = 7;
  const totalWidth = 5.1;
  const stripeW = totalWidth / stripeCount;

  for (let i = 0; i < stripeCount; i++) {
    const sx = -totalWidth / 2 + stripeW * (i + 0.5);
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(stripeW + 0.01, 0.16, 3.35),
      i % 2 === 0 ? redCanopy : amberCanopy
    );
    panel.position.set(sx, 0, 0);
    panel.castShadow = true;
    panel.receiveShadow = true;
    canopyGroup.add(panel);

    // Front decorative scalloped flap
    const flap = new THREE.Mesh(
      new THREE.BoxGeometry(stripeW - 0.04, 0.26, 0.12),
      i % 2 === 0 ? redCanopy : amberCanopy
    );
    flap.position.set(sx, -0.18, 1.64);
    canopyGroup.add(flap);
  }

  // Top roof signboard with gleaming gold coin + pickaxe crest
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.62, 0.16), darkWoodMat);
  signBoard.position.set(0, 3.55, 0.88);
  signBoard.castShadow = true;
  booth.add(signBoard);

  const signInner = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.44, 0.18), plankMat);
  signInner.position.set(0, 3.55, 0.89);
  booth.add(signInner);

  const coinCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.10, 8), goldMat);
  coinCrest.rotation.x = Math.PI / 2;
  coinCrest.position.set(-0.62, 3.55, 0.99);
  booth.add(coinCrest);

  const crestBar1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.08), goldMat);
  crestBar1.position.set(0.32, 3.62, 0.99);
  booth.add(crestBar1);

  const crestBar2 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.08), goldMat);
  crestBar2.position.set(0.20, 3.47, 0.99);
  booth.add(crestBar2);

  // Hanging warm lantern under front eave
  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(1.55, 2.38, 1.32);
  booth.add(lanternGroup);

  const chain = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.05), darkWoodMat);
  chain.position.y = 0.22;
  lanternGroup.add(chain);

  const lanternCoreMat = new THREE.MeshBasicMaterial({ color: 0xffdf7a });
  const lanternCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), lanternCoreMat);
  lanternGroup.add(lanternCore);

  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 6), darkWoodMat);
  lanternCap.position.y = 0.18;
  lanternGroup.add(lanternCap);

  const shopLight = new THREE.PointLight(0xffb84d, 2.0, 10.5, 1.6);
  shopLight.position.set(shopPos.x, 2.35, shopPos.z + 1.55);
  root.add(shopLight);

  // Decorative wooden supply crates beside booth
  const crateMat = new THREE.MeshLambertMaterial({ color: 0x9c6230, flatShading: true });
  const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.76), crateMat);
  crate1.position.set(-2.92, 0.38, -0.4);
  crate1.rotation.y = 0.28;
  crate1.castShadow = true;
  crate1.receiveShadow = true;
  booth.add(crate1);

  const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), plankMat);
  crate2.position.set(-2.86, 1.04, -0.35);
  crate2.rotation.y = -0.35;
  crate2.castShadow = true;
  booth.add(crate2);

  // Pulsing golden-emerald interaction ring on the ground at WORLD_CFG.shopZone
  const ringGroup = new THREE.Group();
  ringGroup.position.set(shopZone.x, 0.035, shopZone.z);
  root.add(ringGroup);

  const outerRadius = Math.max(1.8, (shopZone.radius || 2.9) - 0.55);
  const outerRingMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });
  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(outerRadius - 0.16, outerRadius, 28),
    outerRingMat
  );
  outerRing.rotation.x = -Math.PI / 2;
  ringGroup.add(outerRing);

  const innerRingMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
  });
  const innerDisc = new THREE.Mesh(
    new THREE.RingGeometry(outerRadius * 0.58, outerRadius - 0.22, 24),
    innerRingMat
  );
  innerDisc.rotation.x = -Math.PI / 2;
  innerDisc.position.y = 0.005;
  ringGroup.add(innerDisc);

  const glowFloorMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.12,
    side: THREE.DoubleSide,
  });
  const glowFloor = new THREE.Mesh(new THREE.CircleGeometry(outerRadius - 0.16, 24), glowFloorMat);
  glowFloor.rotation.x = -Math.PI / 2;
  glowFloor.position.y = -0.005;
  ringGroup.add(glowFloor);

  // Floating 3D chevron beacons around the ring perimeter
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.8,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pip = new THREE.Mesh(new THREE.OctahedronGeometry(0.10, 0), beaconMat);
    pip.position.set(Math.cos(a) * (outerRadius - 0.08), 0.12, Math.sin(a) * (outerRadius - 0.08));
    ringGroup.add(pip);
  }

  return {
    root,
    shopLight,
    lanternGroup,
    ringGroup,
    outerRingMat,
    innerRingMat,
    glowFloorMat,
  };
}

/**
 * Builds the Auto-Miner Drill Rig (hidden at level 0, spinning & sparking at level >= 1).
 */
function buildAutoMinerRig(drillPos) {
  const group = new THREE.Group();
  group.position.set(drillPos.x, drillPos.y, drillPos.z);
  group.visible = false;

  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x4b5563, flatShading: true });
  const timberMat = new THREE.MeshLambertMaterial({ color: 0x854d27, flatShading: true });
  const steelMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8, flatShading: true });
  const darkSteelMat = new THREE.MeshLambertMaterial({ color: 0x334155, flatShading: true });
  const hazardMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b, flatShading: true });

  // Hexagonal stone drill pad + dark bore hole
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.72, 0.24, 8), stoneMat);
  pad.position.y = 0.12;
  pad.receiveShadow = true;
  pad.castShadow = true;
  group.add(pad);

  const boreHole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.54, 0.54, 0.26, 8),
    new THREE.MeshBasicMaterial({ color: 0x111318 })
  );
  boreHole.position.y = 0.13;
  group.add(boreHole);

  const boreGlow = new THREE.Mesh(
    new THREE.RingGeometry(0.52, 0.68, 16),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
  );
  boreGlow.rotation.x = -Math.PI / 2;
  boreGlow.position.y = 0.26;
  group.add(boreGlow);

  // 4-leg A-frame timber/steel gantry derrick
  const legAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  for (const a of legAngles) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.1, 0.18), timberMat);
    leg.position.set(Math.cos(a) * 0.92, 2.02, Math.sin(a) * 0.92);
    leg.rotation.z = Math.cos(a) * 0.18;
    leg.rotation.x = -Math.sin(a) * 0.18;
    leg.castShadow = true;
    group.add(leg);
  }

  // Cross steel braces + crown platform
  const midRing = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.16, 1.75), darkSteelMat);
  midRing.position.y = 2.35;
  group.add(midRing);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.92, 0.34, 8), darkSteelMat);
  crown.position.y = 3.92;
  crown.castShadow = true;
  group.add(crown);

  // Bobbing hydraulic piston carriage
  const pistonGroup = new THREE.Group();
  pistonGroup.position.y = 2.25;
  group.add(pistonGroup);

  const pistonBlock = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.64, 0.95), hazardMat);
  pistonBlock.castShadow = true;
  pistonGroup.add(pistonBlock);

  const pistonCap = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.16, 1.06), darkSteelMat);
  pistonCap.position.y = 0.36;
  pistonGroup.add(pistonCap);

  // Continuously spinning metallic spiral drill auger
  const augerGroup = new THREE.Group();
  augerGroup.position.y = 1.1;
  group.add(augerGroup);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.08, 2.35, 7), steelMat);
  shaft.position.y = 0.1;
  shaft.castShadow = true;
  augerGroup.add(shaft);

  // Stacked angled spiral cutting blades along shaft
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const radius = 0.18 + t * 0.34;
    const blade = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 0.88, 0.12, 5),
      i % 2 === 0 ? steelMat : darkSteelMat
    );
    blade.position.y = -0.78 + t * 1.65;
    blade.rotation.y = i * 0.95;
    blade.rotation.z = 0.24;
    augerGroup.add(blade);
  }

  // Pulsing Energy Crystal atop the derrick (changes color & intensity with level)
  const crystalMat = new THREE.MeshLambertMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 0.75,
    flatShading: true,
  });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.44, 0), crystalMat);
  crystal.position.y = 4.68;
  group.add(crystal);

  const crystalLight = new THREE.PointLight(0x22c55e, 1.8, 9.5, 1.6);
  crystalLight.position.y = 4.75;
  group.add(crystalLight);

  // Rising miniature gold sparks pool
  const sparkCount = 16;
  const sparkGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  const sparks = [];
  for (let i = 0; i < sparkCount; i++) {
    const m = new THREE.Mesh(sparkGeo, sparkMat);
    group.add(m);
    sparks.push({
      mesh: m,
      phase: (i / sparkCount) * Math.PI * 2,
      speed: 0.75 + (i % 5) * 0.18,
      radius: 0.28 + (i % 4) * 0.14,
      offset: i / sparkCount,
    });
  }

  return {
    group,
    pistonGroup,
    augerGroup,
    crystal,
    crystalMat,
    crystalLight,
    boreGlow,
    sparks,
  };
}

/**
 * Builds a miniature low-poly 3D Treasure Chest for rare underground chest blocks.
 */
function createTreasureChestMesh() {
  const group = new THREE.Group();

  const woodMat = new THREE.MeshLambertMaterial({ color: 0x8f4e22, flatShading: true });
  const lidWoodMat = new THREE.MeshLambertMaterial({ color: 0xa65e2a, flatShading: true });
  const goldMat = new THREE.MeshLambertMaterial({
    color: 0xfbbf24,
    emissive: 0xb45309,
    emissiveIntensity: 0.55,
    flatShading: true,
  });

  // Subtle dark stone plinth underneath chest
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.10, 0.92),
    new THREE.MeshLambertMaterial({ color: 0x3f3c42, flatShading: true })
  );
  plinth.position.y = -0.45;
  group.add(plinth);

  // Chest visual sub-group so we can gently pulse/shimmer
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = -0.08;
  group.add(bodyGroup);

  // Wooden base box
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.42, 0.58), woodMat);
  base.position.y = -0.10;
  bodyGroup.add(base);

  // Curved arched low-poly lid (half cylinder oriented along X)
  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.29, 0.82, 7, 1, false, 0, Math.PI),
    lidWoodMat
  );
  lid.rotation.z = Math.PI / 2;
  lid.rotation.y = Math.PI / 2;
  lid.position.y = 0.11;
  bodyGroup.add(lid);

  // Gleaming golden trim bands (left, right, center)
  for (const bx of [-0.30, 0, 0.30]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.62), goldMat);
    band.position.set(bx, -0.08, 0);
    bodyGroup.add(band);

    const lidBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.31, 0.31, 0.08, 7, 1, false, 0, Math.PI),
      goldMat
    );
    lidBand.rotation.z = Math.PI / 2;
    lidBand.rotation.y = Math.PI / 2;
    lidBand.position.set(bx, 0.11, 0);
    bodyGroup.add(lidBand);
  }

  // Front & back golden lock clasp
  for (const bz of [0.31, -0.31]) {
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.06), goldMat);
    clasp.position.set(0, 0.06, bz);
    bodyGroup.add(clasp);
  }

  // Glowing golden aura ring
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
  });
  const aura = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.50, 14), auraMat);
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = -0.38;
  group.add(aura);

  group.userData = { bodyGroup, aura, auraMat };
  return group;
}

/**
 * Builds the First-Person 3D Low-Poly Pickaxe Viewmodel attached to the camera.
 */
function buildPickaxeViewmodel() {
  const pivot = new THREE.Group();
  // Bottom-right FPS hero placement
  const restPos = new THREE.Vector3(0.43, -0.34, -0.66);
  const restRot = new THREE.Euler(0.18, -0.52, 0.14, 'YXZ');
  pivot.position.copy(restPos);
  pivot.rotation.copy(restRot);

  const handleMat = new THREE.MeshLambertMaterial({ color: 0x8b5a2b, flatShading: true });
  const gripMat = new THREE.MeshLambertMaterial({ color: 0x4b2e19, flatShading: true });
  const headMat = new THREE.MeshLambertMaterial({
    color: 0xa16207,
    emissive: 0x000000,
    emissiveIntensity: 0,
    flatShading: true,
  });
  const accentMat = new THREE.MeshLambertMaterial({
    color: 0xd97706,
    emissive: 0x000000,
    emissiveIntensity: 0,
    flatShading: true,
  });

  // Low-poly hexagonal wooden shaft
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.029, 0.62, 6), handleMat);
  shaft.position.set(0, 0.02, 0);
  pivot.add(shaft);

  // Wrapped pommel grip near bottom
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.16, 6), gripMat);
  grip.position.set(0, -0.22, 0);
  pivot.add(grip);

  // Ferrule collar binding head to shaft
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.082, 0.088), accentMat);
  collar.position.set(0, 0.28, 0);
  pivot.add(collar);

  // Central beveled head hub
  const hub = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.086, 0.16), headMat);
  hub.position.set(0, 0.30, 0);
  pivot.add(hub);

  // Front angled dual-segment beveled pick spike (pointing forward -Z and slightly downward)
  const frontMid = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.068, 0.14), headMat);
  frontMid.position.set(0, 0.275, -0.12);
  frontMid.rotation.x = 0.28;
  pivot.add(frontMid);

  const frontTip = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.18, 4), headMat);
  frontTip.position.set(0, 0.21, -0.25);
  frontTip.rotation.x = -Math.PI / 2 - 0.48;
  frontTip.rotation.z = Math.PI / 4;
  pivot.add(frontTip);

  // Rear angled counter-pick blade (+Z)
  const backMid = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.062, 0.12), headMat);
  backMid.position.set(0, 0.28, 0.11);
  backMid.rotation.x = -0.25;
  pivot.add(backMid);

  const backTip = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.15, 4), accentMat);
  backTip.position.set(0, 0.23, 0.22);
  backTip.rotation.x = Math.PI / 2 + 0.44;
  backTip.rotation.z = Math.PI / 4;
  pivot.add(backTip);

  // Glowing decorative crest gem on top of head
  const crestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), accentMat);
  crestGem.position.set(0, 0.365, 0);
  pivot.add(crestGem);

  // Render on top slightly? Keep standard depth test with near=0.08 so it feels grounded in 3D space!
  return {
    pivot,
    restPos,
    restRot,
    handleMat,
    headMat,
    accentMat,
    crestGem,
  };
}

/**
 * Creates the Three.js 3D Low-Poly World Renderer for Derin Kazı 3D.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {object} mine - Voxel mine controller from mine.js
 */
export function createWorld3D(canvas, mine) {
  const outerHalf = WORLD_CFG.surfaceHalfSize ?? 15;
  const shopPos = WORLD_CFG.shopPos || { x: 0, y: 0, z: -10.5 };
  const shopZone = WORLD_CFG.shopZone || { x: 0, z: -8.5, radius: 2.9 };
  const drillPos = WORLD_CFG.drillPos || { x: 9.5, y: 0, z: -5.5 };

  // Scene & Fog
  const scene = new THREE.Scene();
  const surfaceFogColor = new THREE.Color(0xa6e1ff);
  const midCaveFogColor = new THREE.Color(0x3a3245);
  const deepCaveFogColor = new THREE.Color(0x160e26);
  const fogColorWorking = surfaceFogColor.clone();
  scene.background = surfaceFogColor.clone();
  scene.fog = new THREE.Fog(surfaceFogColor.clone(), 28, 108);

  // Camera
  const parent = canvas && canvas.parentElement;
  const initW = (parent && parent.clientWidth) || (canvas && (canvas.clientWidth || canvas.width)) || (typeof window !== 'undefined' ? window.innerWidth : 1280);
  const initH = (parent && parent.clientHeight) || (canvas && (canvas.clientHeight || canvas.height)) || (typeof window !== 'undefined' ? window.innerHeight : 720);
  const camera = new THREE.PerspectiveCamera(70, initW / Math.max(1, initH), 0.08, 190);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  // Renderer
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2));
  renderer.setSize(initW, initH, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  // Sky Dome, Sun & Drifting Low-Poly Clouds
  const skyDome = createSkyDome();
  scene.add(skyDome);

  const sunDisc = new THREE.Mesh(
    new THREE.IcosahedronGeometry(6.5, 0),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0, fog: false })
  );
  sunDisc.position.set(55, 68, 42);
  scene.add(sunDisc);

  const clouds = [];
  for (let i = 0; i < 8; i++) {
    const cloud = createLowPolyCloud(200 + i * 31);
    const angle = (i / 8) * Math.PI * 2;
    const dist = 28 + (i % 3) * 16;
    cloud.position.set(Math.cos(angle) * dist, 27 + (i % 3) * 4.5, Math.sin(angle) * dist);
    scene.add(cloud);
    clouds.push({ mesh: cloud, speed: 0.45 + (i % 3) * 0.2, baseZ: cloud.position.z });
  }

  // Lighting Setup (crisp sunlit surface + headlamp for deep readable shafts)
  const hemiLight = new THREE.HemisphereLight(0x9be2ff, 0x4e7e3b, 0.96);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff5dc, 1.85);
  sunLight.position.set(22, 34, 18);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 4;
  sunLight.shadow.camera.far = 90;
  sunLight.shadow.camera.left = -20;
  sunLight.shadow.camera.right = 20;
  sunLight.shadow.camera.top = 20;
  sunLight.shadow.camera.bottom = -20;
  sunLight.shadow.bias = -0.0008;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0xffcb8c, 0.45);
  rimLight.position.set(-20, 14, -22);
  scene.add(rimLight);

  // Subtle player headlamp attached directly to camera so deep 50m-100m+ shafts stay dramatic & 100% readable!
  const headlamp = new THREE.PointLight(0xfff2d2, 0.5, 22, 1.35);
  headlamp.position.set(0, 0.06, -0.1);
  camera.add(headlamp);

  // Teleport flash camera light
  const teleportLight = new THREE.PointLight(0x7ef9ff, 0, 14, 1.5);
  teleportLight.position.set(0, 0, -0.4);
  camera.add(teleportLight);

  // ---------------------------------------------------------------------------
  // Dynamic Surface Environment (rebuilt cleanly whenever mine pit expands!)
  // ---------------------------------------------------------------------------
  const surfaceDynamicGroup = new THREE.Group();
  scene.add(surfaceDynamicGroup);

  const grassMat = new THREE.MeshLambertMaterial({ color: 0x55b848, flatShading: true });
  const grassRimMat = new THREE.MeshLambertMaterial({ color: 0x69472c, flatShading: true });
  const pathMat = new THREE.MeshLambertMaterial({ color: 0xc9a36b, flatShading: true });
  const timberMat = new THREE.MeshLambertMaterial({ color: 0x8a5628, flatShading: true });
  const darkTimberMat = new THREE.MeshLambertMaterial({ color: 0x5c3718, flatShading: true });
  const torchGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd76a });

  const surfaceCornerTorches = [];

  function clearGroupMeshes(grp) {
    while (grp.children.length > 0) {
      const child = grp.children[0];
      grp.remove(child);
      if (child.geometry && !child.userData?.sharedGeo) {
        child.geometry.dispose();
      }
    }
  }

  function buildDynamicSurface() {
    clearGroupMeshes(surfaceDynamicGroup);
    surfaceCornerTorches.length = 0;

    const halfExtent = mine && typeof mine.getHalfExtent === 'function'
      ? mine.getHalfExtent()
      : (EXPANSION_SIZES?.[0] ?? 4);
    const holeHalf = halfExtent + 0.5; // 4.5, 5.5, 6.5, 7.5
    const outerSpan = outerHalf * 2 + 24; // extend lush meadow beyond perimeter fence!
    const outerEdge = outerSpan / 2;

    // 4 crisp surface deck slabs surrounding the pit opening [-holeHalf, +holeHalf]
    // Top flush at y = 0, thickness 1.0 (down to y = -1.0)
    const slabs = [
      // North slab (z from -outerEdge to -holeHalf)
      {
        w: outerSpan,
        d: outerEdge - holeHalf,
        x: 0,
        z: -(outerEdge + holeHalf) / 2,
      },
      // South slab (z from +holeHalf to +outerEdge)
      {
        w: outerSpan,
        d: outerEdge - holeHalf,
        x: 0,
        z: (outerEdge + holeHalf) / 2,
      },
      // West slab (between -holeHalf and +holeHalf on Z)
      {
        w: outerEdge - holeHalf,
        d: holeHalf * 2,
        x: -(outerEdge + holeHalf) / 2,
        z: 0,
      },
      // East slab
      {
        w: outerEdge - holeHalf,
        d: holeHalf * 2,
        x: (outerEdge + holeHalf) / 2,
        z: 0,
      },
    ];

    const slabMaterials = [grassRimMat, grassRimMat, grassMat, grassRimMat, grassRimMat, grassRimMat];
    for (const s of slabs) {
      if (s.w <= 0.05 || s.d <= 0.05) continue;
      const geo = new THREE.BoxGeometry(s.w, 1.0, s.d);
      const mesh = new THREE.Mesh(geo, slabMaterials);
      mesh.position.set(s.x, -0.5, s.z);
      mesh.receiveShadow = true;
      surfaceDynamicGroup.add(mesh);
    }

    // Timber border frame cleanly lining the pit opening
    const beamThick = 0.28;
    const beamHeight = 0.20;
    const span = holeHalf * 2 + beamThick * 2;
    const borderOffset = holeHalf + beamThick / 2;

    const beamSpecs = [
      { w: span, d: beamThick, x: 0, z: -borderOffset },
      { w: span, d: beamThick, x: 0, z: borderOffset },
      { w: beamThick, d: holeHalf * 2, x: -borderOffset, z: 0 },
      { w: beamThick, d: holeHalf * 2, x: borderOffset, z: 0 },
    ];
    for (const b of beamSpecs) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(b.w, beamHeight, b.d), timberMat);
      m.position.set(b.x, beamHeight / 2, b.z);
      m.castShadow = true;
      m.receiveShadow = true;
      surfaceDynamicGroup.add(m);
    }

    // 4 Corner Timber Posts + Warm Mining Lanterns around pit opening
    const corners = [
      [-borderOffset, -borderOffset],
      [borderOffset, -borderOffset],
      [-borderOffset, borderOffset],
      [borderOffset, borderOffset],
    ];
    for (const [cx, cz] of corners) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.05, 0.32), darkTimberMat);
      post.position.set(cx, 0.525, cz);
      post.castShadow = true;
      surfaceDynamicGroup.add(post);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.10, 0.40), timberMat);
      cap.position.set(cx, 1.08, cz);
      surfaceDynamicGroup.add(cap);

      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), torchGlowMat);
      flame.position.set(cx, 1.24, cz);
      surfaceDynamicGroup.add(flame);
      surfaceCornerTorches.push(flame);
    }

    // Cozy stepping-stone / dirt pathway connecting Shop Booth to Pit north rim
    const pathStartZ = shopPos.z + 1.9;
    const pathEndZ = -holeHalf - 0.55;
    if (pathEndZ > pathStartZ + 0.4) {
      const steps = Math.max(2, Math.floor((pathEndZ - pathStartZ) / 0.95));
      for (let i = 0; i < steps; i++) {
        const tz = pathStartZ + ((i + 0.5) / steps) * (pathEndZ - pathStartZ);
        const stone = new THREE.Mesh(
          new THREE.BoxGeometry(1.45 + (i % 2) * 0.25, 0.04, 0.62),
          pathMat
        );
        stone.position.set((i % 2 === 0 ? -0.08 : 0.08), 0.02, tz);
        stone.receiveShadow = true;
        surfaceDynamicGroup.add(stone);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Static Cozy Outer Surface Props (Fences, Pines, Boulders, Flowers, Hills)
  // ---------------------------------------------------------------------------
  const staticPropsGroup = new THREE.Group();
  scene.add(staticPropsGroup);

  function buildOuterEnvironment() {
    const fenceR = outerHalf - 0.6; // ±14.4
    const fencePostMat = new THREE.MeshLambertMaterial({ color: 0x7c4c24, flatShading: true });
    const fenceRailMat = new THREE.MeshLambertMaterial({ color: 0xa46c3a, flatShading: true });
    const postGeo = new THREE.BoxGeometry(0.22, 1.15, 0.22);

    const sideLen = fenceR * 2;
    const segments = 12;
    const segStep = sideLen / segments;

    // 4-sided low-poly wooden perimeter fence
    for (let s = 0; s < 4; s++) {
      for (let i = 0; i <= segments; i++) {
        const t = -fenceR + i * segStep;
        let px = 0;
        let pz = 0;
        if (s === 0) { px = t; pz = -fenceR; }
        else if (s === 1) { px = t; pz = fenceR; }
        else if (s === 2) { px = -fenceR; pz = t; }
        else { px = fenceR; pz = t; }

        if (s >= 2 && (i === 0 || i === segments)) continue; // Avoid duplicate corners
        const post = new THREE.Mesh(postGeo, fencePostMat);
        post.position.set(px, 0.575, pz);
        post.castShadow = true;
        post.receiveShadow = true;
        staticPropsGroup.add(post);
      }

      // Twin horizontal fence rails per side
      for (const ry of [0.42, 0.84]) {
        const isHorizontalX = s < 2;
        const railGeo = isHorizontalX
          ? new THREE.BoxGeometry(sideLen, 0.11, 0.09)
          : new THREE.BoxGeometry(0.09, 0.11, sideLen);
        const rail = new THREE.Mesh(railGeo, fenceRailMat);
        if (s === 0) rail.position.set(0, ry, -fenceR);
        else if (s === 1) rail.position.set(0, ry, fenceR);
        else if (s === 2) rail.position.set(-fenceR, ry, 0);
        else rail.position.set(fenceR, ry, 0);
        rail.castShadow = true;
        staticPropsGroup.add(rail);
      }
    }

    // Low-poly pine trees nestled inside outer corners & scenic distant ring
    const treePlacements = [
      // Inside perimeter corners (safely outside ±8.5, shop, and drill pad!)
      [-12.2, -12.0, 1.12],
      [-12.8, -8.5, 0.88],
      [12.4, -12.2, 1.18],
      [12.8, 12.2, 1.15],
      [-12.4, 12.0, 1.05],
      [-12.6, 5.2, 0.92],
      [12.6, 6.2, 0.96],
      [-5.2, 12.5, 0.94],
      [5.6, 12.4, 1.04],
      [8.8, -12.4, 0.90],
      [-8.5, -12.5, 0.98],
      // Scenic outer meadow pines beyond the wooden fence
      [-19.5, -15.5, 1.45],
      [-21.0, 2.0, 1.60],
      [-18.0, 17.5, 1.50],
      [0.5, 20.0, 1.65],
      [19.0, 17.0, 1.55],
      [21.5, -1.5, 1.48],
      [18.5, -17.5, 1.40],
      [-7.5, -20.5, 1.52],
      [9.0, -21.0, 1.42],
    ];
    treePlacements.forEach(([tx, tz, sc], idx) => {
      const tree = createLowPolyTree(sc, 300 + idx * 17);
      tree.position.set(tx, 0, tz);
      staticPropsGroup.add(tree);
    });

    // Distant rolling low-poly green hills around outer horizon
    const hillMat1 = new THREE.MeshLambertMaterial({ color: 0x45a349, flatShading: true });
    const hillMat2 = new THREE.MeshLambertMaterial({ color: 0x3b8f48, flatShading: true });
    const hillSpecs = [
      [-34, -32, 18, 9, hillMat1],
      [35, -30, 20, 10, hillMat2],
      [38, 28, 22, 11, hillMat1],
      [-36, 30, 19, 9.5, hillMat2],
      [0, 42, 24, 10.5, hillMat1],
      [-42, 2, 17, 8.5, hillMat1],
      [43, 0, 18, 8.5, hillMat2],
      [2, -42, 23, 9.5, hillMat2],
    ];
    for (const [hx, hz, hr, hh, mat] of hillSpecs) {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 7), mat);
      hill.position.set(hx, hh * 0.42, hz);
      staticPropsGroup.add(hill);
    }

    // Faceted low-poly boulders scattered around perimeter (outside max ±7.5 pit)
    const boulderColors = [0x828b94, 0x97a0a8, 0x6f7780];
    const boulderCoords = [
      [-10.6, -9.8, 0.85],
      [-11.8, -1.8, 0.72],
      [-10.4, 9.8, 0.92],
      [11.4, 9.6, 0.78],
      [11.8, 1.5, 0.68],
      [6.4, -12.2, 0.64],
      [-4.2, -12.8, 0.58],
      [1.8, 12.2, 0.82],
    ];
    boulderCoords.forEach(([bx, bz, r], i) => {
      const bMat = new THREE.MeshLambertMaterial({
        color: boulderColors[i % boulderColors.length],
        flatShading: true,
      });
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), bMat);
      rock.position.set(bx, r * 0.42, bz);
      rock.scale.set(1.25, 0.72, 1.05);
      rock.rotation.set(i * 0.5, i * 1.1, 0.2);
      rock.castShadow = true;
      rock.receiveShadow = true;
      staticPropsGroup.add(rock);
    });

    // Colorful low-poly flower clusters on the sunny meadow
    const flowerPalette = [0xfef08a, 0xfb7185, 0xc084fc, 0x60a5fa, 0xffffff, 0xfbbf24];
    const rand = seededRand(4242);
    for (let i = 0; i < 42; i++) {
      let fx = (rand() * 2 - 1) * 13.4;
      let fz = (rand() * 2 - 1) * 13.4;
      // Keep flowers outside max 15×15 pit (±8.2), shop booth, and drill pad
      if (Math.abs(fx) < 8.4 && Math.abs(fz) < 8.4) continue;
      if (Math.abs(fx - shopPos.x) < 3.4 && Math.abs(fz - shopPos.z) < 2.6) continue;
      if (Math.hypot(fx - drillPos.x, fz - drillPos.z) < 2.3) continue;
      const fl = createLowPolyFlower(flowerPalette[i % flowerPalette.length]);
      fl.position.set(fx, 0, fz);
      fl.rotation.y = rand() * Math.PI * 2;
      staticPropsGroup.add(fl);
    }
  }

  buildDynamicSurface();
  buildOuterEnvironment();

  // Shop Booth & Auto-Miner Drill Rig
  const shopRig = buildShopBooth(shopPos, shopZone);
  scene.add(shopRig.root);

  const drillRig = buildAutoMinerRig(drillPos);
  scene.add(drillRig.group);

  let autoMinerLevel = 0;
  const DRILL_LEVEL_COLORS = [0x22c55e, 0x06b6d4, 0xfacc15, 0xa855f7, 0xf43f5e];

  function setAutoMinerLevel(lvl) {
    autoMinerLevel = Math.max(0, Math.floor(lvl || 0));
    drillRig.group.visible = autoMinerLevel >= 1;
    if (autoMinerLevel >= 1) {
      const cHex = DRILL_LEVEL_COLORS[Math.min(autoMinerLevel - 1, DRILL_LEVEL_COLORS.length - 1)];
      drillRig.crystalMat.color.setHex(cHex);
      drillRig.crystalMat.emissive.setHex(cHex);
      drillRig.crystalMat.emissiveIntensity = Math.min(1.6, 0.72 + autoMinerLevel * 0.16);
      drillRig.crystalLight.color.setHex(cHex);
      drillRig.crystalLight.intensity = Math.min(3.2, 1.5 + autoMinerLevel * 0.35);
      drillRig.boreGlow.material.color.setHex(cHex);
    }
  }

  // ---------------------------------------------------------------------------
  // High-Performance Voxel Pit Rendering (InstancedMesh pool + 3D Treasure Chests)
  // ---------------------------------------------------------------------------
  const sharedBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const voxelGroup = new THREE.Group();
  scene.add(voxelGroup);

  const blockDefs = Array.isArray(BLOCK_TYPES)
    ? Object.fromEntries(BLOCK_TYPES.map((b) => [b.id, b]))
    : (BLOCK_TYPES || {});

  const materialCache = new Map();
  const instancedPools = new Map(); // typeId -> { mesh, capacity, material }

  function getOrCreateBlockMaterial(typeId) {
    if (materialCache.has(typeId)) return materialCache.get(typeId);
    const def = blockDefs[typeId] || {
      id: typeId,
      color: typeId === 'bedrock' ? 0x2a2f3a : 0x7c7c7c,
      accentColor: typeId === 'bedrock' ? 0x1b1f28 : 0x999999,
      material: 'stone',
    };

    let mat;
    if (typeId === 'grass_dirt') {
      const topTex = createBlockTexture(typeId, def, 'top');
      const sideTex = createBlockTexture(typeId, def, 'side');
      const bottomTex = createBlockTexture('dirt', blockDefs.dirt || def, 'all');
      const dirtColor = toColorHex(blockDefs.dirt?.color, 0x9a6338);
      const topMat = new THREE.MeshLambertMaterial({
        color: topTex ? 0xffffff : toColorHex(def.color, 0x65a30d),
        map: topTex,
        flatShading: true,
      });
      const sideMat = new THREE.MeshLambertMaterial({
        color: sideTex ? 0xffffff : dirtColor,
        map: sideTex,
        flatShading: true,
      });
      const bottomMat = new THREE.MeshLambertMaterial({
        color: bottomTex ? 0xffffff : dirtColor,
        map: bottomTex,
        flatShading: true,
      });
      mat = [sideMat, sideMat, topMat, bottomMat, sideMat, sideMat];
    } else {
      const tex = createBlockTexture(typeId, def, 'all');
      const isGlowing =
        def.material === 'crystal' ||
        typeId === 'gold_ore' ||
        typeId === 'emerald' ||
        typeId === 'sapphire' ||
        typeId === 'diamond' ||
        typeId === 'core_crystal';
      mat = new THREE.MeshLambertMaterial({
        color: tex ? 0xffffff : toColorHex(def.color, 0x7c7c7c),
        map: tex,
        emissive: isGlowing ? toColorHex(def.accentColor, 0x000000) : 0x000000,
        emissiveIntensity: typeId === 'core_crystal' ? 0.42 : isGlowing ? 0.18 : 0,
        flatShading: true,
      });
    }

    materialCache.set(typeId, mat);
    return mat;
  }

  function ensureInstancedPool(typeId, minCapacity) {
    let entry = instancedPools.get(typeId);
    if (entry && entry.capacity >= minCapacity) return entry;

    const newCapacity = Math.max(
      minCapacity,
      entry ? entry.capacity * 2 : (typeId === 'bedrock' ? 1024 : 384)
    );
    const mat = entry ? entry.material : getOrCreateBlockMaterial(typeId);

    if (entry && entry.mesh) {
      voxelGroup.remove(entry.mesh);
      entry.mesh.dispose();
    }

    const mesh = new THREE.InstancedMesh(sharedBoxGeo, mat, newCapacity);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    voxelGroup.add(mesh);

    entry = { mesh, capacity: newCapacity, material: mat };
    instancedPools.set(typeId, entry);
    return entry;
  }

  // Pre-warm InstancedMeshes for all known non-chest block types + bedrock
  for (const typeId of Object.keys(blockDefs)) {
    if (typeId === 'chest') continue;
    ensureInstancedPool(typeId, typeId === 'bedrock' ? 1024 : 256);
  }
  ensureInstancedPool('bedrock', 1024);

  // 3D Treasure Chest Pool (actual miniature 3D low-poly chests + golden aura lights)
  const chestGroup = new THREE.Group();
  scene.add(chestGroup);
  const chestPool = [];
  let activeChestCount = 0;

  // Up to 6 pooled golden PointLights for closest visible chests (fast shader light budget)
  const chestLights = [];
  for (let i = 0; i < 6; i++) {
    const pl = new THREE.PointLight(0xffcb3c, 0, 7.5, 1.7);
    pl.visible = false;
    scene.add(pl);
    chestLights.push(pl);
  }

  const dummyObj = new THREE.Object3D();
  const groupedBlocks = new Map();

  function syncMineMeshes(force = false) {
    if (!mine) return;
    if (!force && !mine.dirty) return;

    groupedBlocks.clear();
    const chests = [];

    const visibleBlocks = mine.getVisibleBlocks ? mine.getVisibleBlocks() : null;
    if (visibleBlocks) {
      for (const blk of visibleBlocks.values()) {
        if (blk.isChest || blk.typeId === 'chest') {
          chests.push(blk);
        } else {
          let list = groupedBlocks.get(blk.typeId);
          if (!list) {
            list = [];
            groupedBlocks.set(blk.typeId, list);
          }
          list.push(blk);
        }
      }
    }

    // Reset counts on all existing non-bedrock pools
    for (const [typeId, entry] of instancedPools.entries()) {
      if (typeId === 'bedrock') continue;
      entry.mesh.count = 0;
    }

    // Populate voxel InstancedMeshes
    for (const [typeId, list] of groupedBlocks.entries()) {
      const entry = ensureInstancedPool(typeId, list.length);
      const mesh = entry.mesh;
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        dummyObj.position.set(b.bx, b.by + 0.5, b.bz);
        dummyObj.rotation.set(0, 0, 0);
        dummyObj.scale.set(1, 1, 1);
        dummyObj.updateMatrix();
        mesh.setMatrixAt(i, dummyObj.matrix);
      }
      mesh.count = list.length;
      mesh.instanceMatrix.needsUpdate = true;
    }

    // Populate perimeter bedrock shaft wall InstancedMesh
    const visibleWalls = mine.getVisibleWallCells ? mine.getVisibleWallCells() : null;
    const wallCount = visibleWalls ? visibleWalls.size : 0;
    const bedrockEntry = ensureInstancedPool('bedrock', Math.max(64, wallCount));
    let wi = 0;
    if (visibleWalls) {
      for (const cell of visibleWalls.values()) {
        dummyObj.position.set(cell.bx, cell.by + 0.5, cell.bz);
        dummyObj.rotation.set(0, 0, 0);
        dummyObj.scale.set(1, 1, 1);
        dummyObj.updateMatrix();
        bedrockEntry.mesh.setMatrixAt(wi++, dummyObj.matrix);
      }
    }
    bedrockEntry.mesh.count = wi;
    bedrockEntry.mesh.instanceMatrix.needsUpdate = true;

    // Sync 3D Treasure Chest meshes
    while (chestPool.length < chests.length) {
      const cm = createTreasureChestMesh();
      cm.visible = false;
      chestGroup.add(cm);
      chestPool.push(cm);
    }
    activeChestCount = chests.length;
    for (let i = 0; i < chestPool.length; i++) {
      const cm = chestPool[i];
      if (i < chests.length) {
        const b = chests[i];
        cm.position.set(b.bx, b.by + 0.5, b.bz);
        // Subtle deterministic yaw orientation per cell
        cm.rotation.y = (((b.bx * 31 + b.bz * 17 + b.by * 13) & 3) * Math.PI) / 2;
        cm.visible = true;
      } else {
        cm.visible = false;
      }
    }

    if (typeof mine.markClean === 'function') {
      mine.markClean();
    }
  }

  // Initial voxel mesh sync
  syncMineMeshes(true);

  // ---------------------------------------------------------------------------
  // Mining Visual Feedback (Wireframe Highlight + Crack/Shrink Overlay + Bursts)
  // ---------------------------------------------------------------------------
  const highlightEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.018, 1.018, 1.018));
  const highlightMat = new THREE.LineBasicMaterial({
    color: 0xfff8c4,
    transparent: true,
    opacity: 0.96,
  });
  const highlightBox = new THREE.LineSegments(highlightEdges, highlightMat);
  highlightBox.visible = false;
  scene.add(highlightBox);

  const crackTextures = createCrackTextures();
  const crackMat = new THREE.MeshBasicMaterial({
    map: crackTextures[0],
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const crackOverlay = new THREE.Mesh(new THREE.BoxGeometry(1.01, 1.01, 1.01), crackMat);
  crackOverlay.visible = false;
  scene.add(crackOverlay);

  let activeDamageFrac = 0;
  let activeHitIsChest = false;
  const activeHitCenter = new THREE.Vector3();

  function setHighlight(hit, damageRatio) {
    if (!hit) {
      highlightBox.visible = false;
      crackOverlay.visible = false;
      activeDamageFrac = 0;
      activeHitIsChest = false;
      return;
    }

    activeHitCenter.set(hit.bx, hit.by + 0.5, hit.bz);
    highlightBox.position.copy(activeHitCenter);
    highlightBox.visible = true;

    const blk = hit.block;
    activeHitIsChest = Boolean(blk && (blk.isChest || blk.typeId === 'chest'));

    // Read exact damageFrac from block hp/maxHp when available; fallback to damageRatio (0 = undamaged, 1 = broken)
    let damageFrac = 0;
    if (blk && typeof blk.hp === 'number' && typeof blk.maxHp === 'number' && blk.maxHp > 0) {
      damageFrac = Math.max(0, Math.min(1, 1 - blk.hp / blk.maxHp));
    } else if (typeof damageRatio === 'number' && Number.isFinite(damageRatio)) {
      damageFrac = Math.max(0, Math.min(1, damageRatio));
    }
    activeDamageFrac = damageFrac;

    if (damageFrac > 0.01) {
      const stageIdx = damageFrac > 0.66 ? 2 : damageFrac > 0.33 ? 1 : 0;
      if (crackTextures[stageIdx] && crackMat.map !== crackTextures[stageIdx]) {
        crackMat.map = crackTextures[stageIdx];
        crackMat.needsUpdate = true;
      }
      const shrinkScale = 1.01 - damageFrac * 0.075;
      crackOverlay.position.copy(activeHitCenter);
      crackOverlay.scale.setScalar(shrinkScale);
      crackOverlay.visible = true;

      highlightBox.scale.setScalar(1.0 - damageFrac * 0.055);
      highlightMat.color.setHex(activeHitIsChest ? 0xfef08a : 0xffd166);
    } else {
      crackOverlay.visible = false;
      highlightBox.scale.setScalar(1.0);
      highlightMat.color.setHex(activeHitIsChest ? 0xfde047 : 0xfff8c4);
    }
  }

  // Instanced 3D Low-Poly Particle Burst Pool (1 draw call!)
  const MAX_PARTICLES = 180;
  const particleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  const particleMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  const particleMesh = new THREE.InstancedMesh(particleGeo, particleMat, MAX_PARTICLES);
  particleMesh.setColorAt(0, new THREE.Color(0xffffff));
  particleMesh.count = 0;
  particleMesh.frustumCulled = false;
  scene.add(particleMesh);

  const particles = [];
  const tmpColor = new THREE.Color();

  function spawnBlockBurst(bx, by, bz, colorHex, isChest = false) {
    const count = isChest ? 24 : 18;
    const baseColor = toColorHex(colorHex, isChest ? 0xfbbf24 : 0xa37c52);
    const chestPalette = [0xfde047, 0xfbbf24, 0xf59e0b, 0xfff7b0, 0x9c5a27];

    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) {
        particles.shift();
      }
      const angle = Math.random() * Math.PI * 2;
      const horizSpeed = (isChest ? 1.8 : 1.2) + Math.random() * (isChest ? 3.8 : 2.8);
      const col = isChest
        ? chestPalette[i % chestPalette.length]
        : (i % 3 === 0 ? toColorHex(shadeHex(baseColor, 1.22), baseColor) : baseColor);

      particles.push({
        x: bx + (Math.random() - 0.5) * 0.65,
        y: by + 0.5 + (Math.random() - 0.5) * 0.65,
        z: bz + (Math.random() - 0.5) * 0.65,
        vx: Math.cos(angle) * horizSpeed,
        vy: (isChest ? 3.4 : 2.1) + Math.random() * (isChest ? 3.6 : 2.6),
        vz: Math.sin(angle) * horizSpeed,
        rx: Math.random() * Math.PI,
        ry: Math.random() * Math.PI,
        rz: Math.random() * Math.PI,
        vrx: (Math.random() - 0.5) * 11,
        vry: (Math.random() - 0.5) * 11,
        vrz: (Math.random() - 0.5) * 11,
        life: 0,
        maxLife: (isChest ? 0.65 : 0.46) + Math.random() * 0.34,
        scale: (isChest ? 0.95 : 0.72) + Math.random() * 0.65,
        color: col,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 3D Low-Poly Pickaxe Viewmodel (Camera Child, Bottom-Right)
  // ---------------------------------------------------------------------------
  const pickaxe = buildPickaxeViewmodel();
  camera.add(pickaxe.pivot);

  let currentPickaxeTier = 0;
  let swingTimer = 0;
  const SWING_DURATION = 0.25;

  function setPickaxeTier(tierIdx) {
    const tiers = Array.isArray(PICKAXE_TIERS) && PICKAXE_TIERS.length > 0
      ? PICKAXE_TIERS
      : [{ name: 'Tahta', headColor: 0xa16207, accentColor: 0xd97706, handleColor: 0x7c4a21 }];
    const clamped = Math.max(0, Math.min(Math.floor(tierIdx || 0), tiers.length - 1));
    currentPickaxeTier = clamped;
    const tier = tiers[clamped];

    const headHex = toColorHex(tier.headColor, 0x9ca3af);
    const accentHex = toColorHex(tier.accentColor, headHex);
    const handleHex = toColorHex(tier.handleColor, 0x8b5a2b);
    const glowHex = typeof tier.glow === 'number' ? tier.glow : (tier.glow ? headHex : 0x000000);

    pickaxe.headMat.color.setHex(headHex);
    pickaxe.accentMat.color.setHex(accentHex);
    pickaxe.handleMat.color.setHex(handleHex);

    const hasGlow = glowHex !== 0 || clamped >= 3;
    const emissiveHex = glowHex !== 0 ? glowHex : headHex;
    const emissiveStrength =
      clamped >= 5 ? 0.65 :
      clamped === 4 ? 0.46 :
      clamped === 3 ? 0.28 :
      clamped === 2 && hasGlow ? 0.14 :
      hasGlow ? 0.24 : 0;

    pickaxe.headMat.emissive.setHex(hasGlow ? emissiveHex : 0x000000);
    pickaxe.headMat.emissiveIntensity = emissiveStrength;
    pickaxe.accentMat.emissive.setHex(hasGlow ? emissiveHex : 0x000000);
    pickaxe.accentMat.emissiveIntensity = emissiveStrength * 1.25;
  }

  // Initialize starter tier (Lv 1 pickaxe)
  const initStats = typeof getPickaxeStats === 'function' ? getPickaxeStats(1) : null;
  setPickaxeTier(initStats?.tierIndex ?? 0);

  function triggerSwing() {
    swingTimer = SWING_DURATION;
  }

  // Teleport flash state
  let teleportFlashTimer = 0;

  function triggerTeleportFlash() {
    teleportFlashTimer = 0.55;
    const sp = WORLD_CFG.spawn || { x: 0, y: 0.05, z: -6.5 };
    spawnBlockBurst(sp.x, sp.y + 0.6, sp.z, 0x7ef9ff, true);
  }

  function syncExpansion() {
    buildDynamicSurface();
    syncMineMeshes(true);
  }

  function resize() {
    if (!canvas) return;
    const parent = canvas.parentElement;
    const w = (parent && parent.clientWidth) || canvas.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280);
    const h = (parent && parent.clientHeight) || canvas.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 720);
    if (w <= 0 || h <= 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  // ---------------------------------------------------------------------------
  // Per-Frame Animation & Depth Atmosphere Update
  // ---------------------------------------------------------------------------
  function update(dt, time, player) {
    const safeDt = Math.min(Math.max(dt || 0.016, 0), 0.05);
    const t = typeof time === 'number' ? time : performance.now() * 0.001;

    // Auto-sync mine voxels if marked dirty
    if (mine && mine.dirty) {
      syncMineMeshes();
    }

    // 1. Depth-Adaptive Atmosphere, Fog & Camera Headlamp
    const depth = player && typeof player.getDepth === 'function'
      ? player.getDepth()
      : Math.max(0, -(camera.position.y - 1.5));

    const midBlend = Math.min(1, Math.max(0, (depth - 4) / 36));
    const deepBlend = Math.min(1, Math.max(0, (depth - 36) / 48));

    fogColorWorking.copy(surfaceFogColor).lerp(midCaveFogColor, midBlend).lerp(deepCaveFogColor, deepBlend);
    scene.fog.color.copy(fogColorWorking);
    scene.fog.near = 28 - midBlend * 14 - deepBlend * 5; // 28 -> 9 underground
    scene.fog.far = 108 - midBlend * 48 - deepBlend * 18; // 108 -> 42 deep underground
    scene.background.copy(fogColorWorking);

    sunLight.intensity = 1.85 * (1 - midBlend * 0.45 - deepBlend * 0.25);
    hemiLight.intensity = 0.96 - midBlend * 0.28 - deepBlend * 0.16;
    headlamp.intensity = 0.48 + midBlend * 1.35 + deepBlend * 0.95;

    // 2. Drifting Sky Clouds
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      c.mesh.position.x += c.speed * safeDt;
      if (c.mesh.position.x > 68) c.mesh.position.x = -68;
    }

    // 3. Shop Ring Pulse & Warm Lantern Flicker
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.4);
    shopRig.ringGroup.rotation.y = t * 0.35;
    shopRig.outerRingMat.opacity = 0.68 + pulse * 0.28;
    shopRig.innerRingMat.opacity = 0.22 + pulse * 0.22;
    shopRig.glowFloorMat.opacity = 0.08 + pulse * 0.09;
    shopRig.shopLight.intensity = 1.85 + Math.sin(t * 7.2) * 0.18;
    shopRig.lanternGroup.rotation.z = Math.sin(t * 1.9) * 0.05;

    for (let i = 0; i < surfaceCornerTorches.length; i++) {
      const fl = surfaceCornerTorches[i];
      const sc = 0.9 + Math.sin(t * 9 + i * 1.7) * 0.14;
      fl.scale.setScalar(sc);
      fl.rotation.y = t * 2.2 + i;
    }

    // 4. Auto-Miner Drill Rig Animation (when level >= 1)
    if (autoMinerLevel >= 1 && drillRig.group.visible) {
      const spinRate = 5.2 + autoMinerLevel * 1.35;
      drillRig.augerGroup.rotation.y += spinRate * safeDt;
      drillRig.pistonGroup.position.y = 2.15 + Math.sin(t * (4.4 + autoMinerLevel * 0.55)) * 0.32;
      drillRig.crystal.rotation.y = t * 2.1;
      drillRig.crystal.position.y = 4.68 + Math.sin(t * 3.2) * 0.10;
      const glowPulse = 1 + Math.sin(t * 5.0) * 0.18;
      drillRig.crystal.scale.setScalar(glowPulse * 0.96);
      drillRig.boreGlow.rotation.z = -t * 1.6;

      for (let i = 0; i < drillRig.sparks.length; i++) {
        const sp = drillRig.sparks[i];
        const prog = (t * sp.speed + sp.offset) % 1;
        const ang = sp.phase + prog * 4.5;
        sp.mesh.position.set(
          Math.cos(ang) * sp.radius * (1 + prog * 0.9),
          0.32 + prog * 2.25,
          Math.sin(ang) * sp.radius * (1 + prog * 0.9)
        );
        sp.mesh.rotation.set(t * 5, t * 4, i);
        const s = Math.sin(prog * Math.PI) * 1.15;
        sp.mesh.scale.setScalar(Math.max(0.01, s));
      }
    }

    // 5. 3D Treasure Chest Shimmer & Closest Chest Aura Lights
    if (activeChestCount > 0) {
      const px = camera.position.x;
      const py = camera.position.y;
      const pz = camera.position.z;
      const nearest = [];

      for (let i = 0; i < activeChestCount; i++) {
        const cm = chestPool[i];
        const ud = cm.userData;
        if (ud) {
          ud.aura.rotation.z = t * 1.4 + i;
          ud.auraMat.opacity = 0.45 + 0.3 * Math.sin(t * 4.5 + i);
          ud.bodyGroup.position.y = -0.08 + Math.sin(t * 2.8 + i) * 0.025;
        }
        const d2 = (cm.position.x - px) ** 2 + (cm.position.y - py) ** 2 + (cm.position.z - pz) ** 2;
        if (d2 < 24 * 24) {
          nearest.push({ d2, x: cm.position.x, y: cm.position.y + 0.25, z: cm.position.z });
        }
      }

      nearest.sort((a, b) => a.d2 - b.d2);
      for (let i = 0; i < chestLights.length; i++) {
        const pl = chestLights[i];
        if (i < nearest.length) {
          pl.position.set(nearest[i].x, nearest[i].y, nearest[i].z);
          pl.intensity = 1.45 + Math.sin(t * 5.2 + i) * 0.25;
          pl.visible = true;
        } else {
          pl.visible = false;
        }
      }
    } else {
      for (let i = 0; i < chestLights.length; i++) {
        chestLights[i].visible = false;
      }
    }

    // 6. Active Cracking Block Pulse
    if (crackOverlay.visible && activeDamageFrac > 0.01) {
      const jitter = Math.sin(t * 42) * 0.012 * activeDamageFrac;
      const baseScale = 1.01 - activeDamageFrac * 0.075;
      crackOverlay.scale.setScalar(baseScale + jitter);
    }

    // 7. 3D Low-Poly Particle Bursts Physics
    if (particles.length > 0) {
      let writeIdx = 0;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.life += safeDt;
        if (p.life >= p.maxLife) continue;

        p.vy -= 14.5 * safeDt;
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.z += p.vz * safeDt;
        p.rx += p.vrx * safeDt;
        p.ry += p.vry * safeDt;
        p.rz += p.vrz * safeDt;

        const lifeRatio = 1 - p.life / p.maxLife;
        const s = Math.max(0.01, p.scale * lifeRatio);

        dummyObj.position.set(p.x, p.y, p.z);
        dummyObj.rotation.set(p.rx, p.ry, p.rz);
        dummyObj.scale.setScalar(s);
        dummyObj.updateMatrix();
        particleMesh.setMatrixAt(writeIdx, dummyObj.matrix);
        tmpColor.setHex(p.color);
        particleMesh.setColorAt(writeIdx, tmpColor);

        particles[writeIdx] = p;
        writeIdx++;
      }
      particles.length = writeIdx;
      particleMesh.count = writeIdx;
      particleMesh.instanceMatrix.needsUpdate = true;
      if (particleMesh.instanceColor) {
        particleMesh.instanceColor.needsUpdate = true;
      }
    } else if (particleMesh.count !== 0) {
      particleMesh.count = 0;
    }

    // 8. 3D Pickaxe Viewmodel Swing + Idle Breath + Walk Sway
    const bobPhase = player?.bobPhase ?? t * 2;
    const bobAmt = player?.bobAmount ?? 0;
    const idleX = Math.cos(t * 1.8) * 0.006;
    const idleY = Math.sin(t * 2.4) * 0.008;
    const walkX = Math.cos(bobPhase * 0.5) * 0.022 * bobAmt;
    const walkY = Math.abs(Math.sin(bobPhase * 0.5)) * 0.020 * bobAmt;

    let swingRotX = 0;
    let swingRotY = 0;
    let swingRotZ = 0;
    let swingPosY = 0;
    let swingPosZ = 0;

    if (swingTimer > 0) {
      swingTimer = Math.max(0, swingTimer - safeDt);
      const u = 1 - swingTimer / SWING_DURATION; // 0 -> 1
      if (u < 0.18) {
        // Quick windup raise
        const k = u / 0.18;
        swingRotX = 0.24 * k;
        swingPosY = 0.04 * k;
      } else if (u < 0.52) {
        // Punchy downward chop
        const k = (u - 0.18) / 0.34;
        const ease = Math.sin(k * Math.PI * 0.5);
        swingRotX = 0.24 - 1.32 * ease;
        swingRotY = 0.26 * ease;
        swingRotZ = 0.22 * ease;
        swingPosY = 0.04 - 0.14 * ease;
        swingPosZ = -0.14 * ease;
      } else {
        // Elastic recoil recovery
        const k = (u - 0.52) / 0.48;
        const ease = 1 - (1 - k) * (1 - k);
        swingRotX = -1.08 * (1 - ease);
        swingRotY = 0.26 * (1 - ease);
        swingRotZ = 0.22 * (1 - ease);
        swingPosY = -0.10 * (1 - ease);
        swingPosZ = -0.14 * (1 - ease);
      }
    }

    pickaxe.pivot.position.set(
      pickaxe.restPos.x + idleX + walkX,
      pickaxe.restPos.y + idleY - walkY + swingPosY,
      pickaxe.restPos.z + swingPosZ
    );
    pickaxe.pivot.rotation.set(
      pickaxe.restRot.x + swingRotX,
      pickaxe.restRot.y + swingRotY,
      pickaxe.restRot.z + swingRotZ
    );

    if (currentPickaxeTier >= 4) {
      pickaxe.crestGem.rotation.y = t * 2.6;
    }

    // 9. Teleport Flash Decay
    if (teleportFlashTimer > 0) {
      teleportFlashTimer = Math.max(0, teleportFlashTimer - safeDt);
      const k = teleportFlashTimer / 0.55;
      teleportLight.intensity = k * 4.5;
      renderer.toneMappingExposure = 1.08 + k * 0.42;
    } else if (teleportLight.intensity !== 0) {
      teleportLight.intensity = 0;
      renderer.toneMappingExposure = 1.08;
    }
  }

  function render() {
    renderer.render(scene, camera);
  }

  return {
    scene,
    camera,
    renderer,
    drillGroup: drillRig.group,
    pickaxeGroup: pickaxe.pivot,
    getPickaxeTier: () => currentPickaxeTier,
    getAutoMinerLevel: () => autoMinerLevel,
    isDrillVisible: () => drillRig.group.visible,
    resize,
    syncMineMeshes,
    syncExpansion,
    setAutoMinerLevel,
    setPickaxeTier,
    triggerSwing,
    setHighlight,
    spawnBlockBurst,
    triggerTeleportFlash,
    update,
    render,
  };
}
