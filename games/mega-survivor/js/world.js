import * as THREE from 'three';

export const ARENA_HALF = 60;

const WALL_MARGIN = 1.5;
const INITIAL_BARRELS = 6;
const MAX_BARRELS = 8;
const MAX_PICKUPS = 8;
const POTION_HEAL_AMOUNT = 35;
const CLIFF_STEP_TOLERANCE = 0.85;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function hexToRgb(hex) {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function pickPalette(palette, rand) {
  return palette[Math.floor(rand() * palette.length)];
}

/**
 * Generates crisp PS1/PS2-era procedural pixel textures with NearestFilter.
 * Node-safe when `document` is unavailable.
 * @param {'grass'|'bark'|'pine'|'stone'|'barrel'} kind
 * @param {number} [size=32]
 * @returns {THREE.Texture}
 */
export function createRetroTexture(kind, size = 32) {
  const dim = Math.max(8, Math.min(128, size | 0));
  const seedMap = {
    grass: 1337,
    bark: 2468,
    pine: 3579,
    stone: 4680,
    barrel: 5791,
  };
  const rand = mulberry32((seedMap[kind] || 9001) + dim * 17);

  if (typeof document === 'undefined') {
    const data = new Uint8Array(dim * dim * 4);
    const fallbackColor =
      kind === 'grass'
        ? [44, 80, 50]
        : kind === 'bark'
          ? [72, 48, 32]
          : kind === 'pine'
            ? [32, 82, 50]
            : kind === 'barrel'
              ? [116, 76, 42]
              : [88, 95, 102];
    for (let i = 0; i < dim * dim; i++) {
      data[i * 4] = fallbackColor[0];
      data[i * 4 + 1] = fallbackColor[1];
      data[i * 4 + 2] = fallbackColor[2];
      data[i * 4 + 3] = 255;
    }
    const tex = new THREE.DataTexture(data, dim, dim, THREE.RGBAFormat);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if ('colorSpace' in tex && THREE.SRGBColorSpace) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    return tex;
  }

  const canvas = document.createElement('canvas');
  canvas.width = dim;
  canvas.height = dim;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(dim, dim);
  const px = img.data;

  const setPx = (x, y, r, g, b) => {
    const wx = ((x % dim) + dim) % dim;
    const wy = ((y % dim) + dim) % dim;
    const idx = (wy * dim + wx) * 4;
    px[idx] = clampByte(r);
    px[idx + 1] = clampByte(g);
    px[idx + 2] = clampByte(b);
    px[idx + 3] = 255;
  };

  if (kind === 'grass') {
    const base = [0x223e28, 0x294a30, 0x2f5435, 0x1e3623, 0x355c39];
    for (let y = 0; y < dim; y++) {
      for (let x = 0; x < dim; x++) {
        const dither = ((x + y) & 1) === 0 ? 4 : -4;
        const [r, g, b] = hexToRgb(pickPalette(base, rand));
        setPx(x, y, r + dither, g + dither, b + dither * 0.5);
      }
    }
    const bladeCount = Math.floor(dim * dim * 0.08);
    for (let i = 0; i < bladeCount; i++) {
      const bx = Math.floor(rand() * dim);
      const by = Math.floor(rand() * dim);
      const bright = rand() > 0.35;
      const col = bright ? [74, 120, 68] : [26, 46, 30];
      setPx(bx, by, col[0], col[1], col[2]);
      setPx(bx, by - 1, col[0] + 10, col[1] + 14, col[2] + 6);
    }
    const pebbleCount = Math.max(4, Math.floor(dim * 0.25));
    for (let i = 0; i < pebbleCount; i++) {
      const px0 = Math.floor(rand() * dim);
      const py0 = Math.floor(rand() * dim);
      setPx(px0, py0, 74, 68, 56);
    }
  } else if (kind === 'bark') {
    const stripes = new Array(dim);
    for (let x = 0; x < dim; x++) {
      const seam = x % 5 === 0 || x % 7 === 0;
      stripes[x] = seam ? -16 : Math.floor((rand() - 0.5) * 18);
    }
    for (let y = 0; y < dim; y++) {
      for (let x = 0; x < dim; x++) {
        const wobble = Math.round(Math.sin(y * 0.45) * 0.6);
        const colBias = stripes[((x + wobble) % dim + dim) % dim];
        const grain = (rand() - 0.5) * 16;
        setPx(x, y, 72 + colBias + grain, 48 + colBias * 0.75 + grain * 0.7, 31 + colBias * 0.55 + grain * 0.5);
      }
    }
    for (let i = 0; i < Math.max(5, dim >> 2); i++) {
      const kx = Math.floor(rand() * dim);
      const ky = Math.floor(rand() * dim);
      setPx(kx, ky, 32, 20, 14);
      setPx(kx + 1, ky, 38, 25, 17);
      setPx(kx, ky + 1, 92, 65, 42);
    }
  } else if (kind === 'pine') {
    const greens = [0x1a3e28, 0x224f33, 0x2a5f3d, 0x153120, 0x336d45];
    for (let y = 0; y < dim; y++) {
      for (let x = 0; x < dim; x++) {
        const rowStep = ((y >> 1) + x) % 3 === 0 ? 7 : -5;
        const [r, g, b] = hexToRgb(pickPalette(greens, rand));
        setPx(x, y, r + rowStep * 0.5, g + rowStep, b + rowStep * 0.6);
      }
    }
    for (let y = 2; y < dim; y += 4) {
      for (let x = 0; x < dim; x += 3) {
        if (rand() > 0.35) {
          setPx(x, y, 66, 128, 82);
          setPx(x + 1, y + 1, 20, 44, 28);
        }
      }
    }
  } else if (kind === 'stone') {
    const tones = [0x474e55, 0x555d65, 0x3c4248, 0x616a73, 0x4f575f];
    for (let y = 0; y < dim; y++) {
      for (let x = 0; x < dim; x++) {
        const [r, g, b] = hexToRgb(pickPalette(tones, rand));
        const noise = (rand() - 0.5) * 14;
        setPx(x, y, r + noise, g + noise, b + noise);
      }
    }
    const brickH = Math.max(6, dim >> 2);
    const brickW = Math.max(8, dim >> 1);
    for (let y = 0; y < dim; y++) {
      const row = Math.floor(y / brickH);
      const isHoriz = y % brickH === 0;
      const offset = (row & 1) * (brickW >> 1);
      for (let x = 0; x < dim; x++) {
        const isVert = (x + offset) % brickW === 0;
        if (isHoriz || isVert) {
          const mossy = rand() > 0.72;
          if (mossy) {
            setPx(x, y, 42, 74, 52);
          } else {
            setPx(x, y, 36, 40, 45);
          }
        } else if (y % brickH === 1) {
          const idx = (y * dim + x) * 4;
          setPx(x, y, px[idx] + 16, px[idx + 1] + 16, px[idx + 2] + 16);
        }
      }
    }
  } else if (kind === 'barrel') {
    const plankW = Math.max(4, Math.floor(dim / 6));
    const bandTop = Math.floor(dim * 0.22);
    const bandBot = Math.floor(dim * 0.74);
    const bandH = Math.max(2, Math.floor(dim * 0.1));
    for (let y = 0; y < dim; y++) {
      const inBand =
        (y >= bandTop && y < bandTop + bandH) ||
        (y >= bandBot && y < bandBot + bandH);
      for (let x = 0; x < dim; x++) {
        if (inBand) {
          const isEdge = y === bandTop || y === bandBot;
          const rivet = (x % plankW === (plankW >> 1)) && (y === bandTop + 1 || y === bandBot + 1);
          if (rivet) {
            setPx(x, y, 134, 146, 158);
          } else if (isEdge) {
            setPx(x, y, 82, 92, 102);
          } else {
            const metalNoise = (rand() - 0.5) * 14;
            setPx(x, y, 48 + metalNoise, 54 + metalNoise, 62 + metalNoise);
          }
        } else {
          const isSeam = x % plankW === 0;
          const plankTint = ((Math.floor(x / plankW) * 13) % 19) - 9;
          const grain = (rand() - 0.5) * 14;
          if (isSeam) {
            setPx(x, y, 58, 35, 19);
          } else {
            setPx(x, y, 124 + plankTint + grain, 82 + plankTint * 0.7 + grain * 0.7, 46 + plankTint * 0.4 + grain * 0.5);
          }
        }
      }
    }
  } else {
    for (let y = 0; y < dim; y++) {
      for (let x = 0; x < dim; x++) {
        const v = ((x ^ y) & 4) ? 140 : 90;
        setPx(x, y, v, v, v);
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  if ('colorSpace' in texture && THREE.SRGBColorSpace) {
    texture.colorSpace = THREE.SRGBColorSpace;
  }
  texture.needsUpdate = true;
  return texture;
}

/**
 * Helper: resolves circle (cx, cz, radius) against an axis-aligned rectangle [minX, maxX] x [minZ, maxZ].
 */
function resolveCircleAABB(cx, cz, radius, minX, maxX, minZ, maxZ) {
  const closestX = Math.max(minX, Math.min(cx, maxX));
  const closestZ = Math.max(minZ, Math.min(cz, maxZ));
  const dx = cx - closestX;
  const dz = cz - closestZ;
  const dSq = dx * dx + dz * dz;

  if (dSq >= radius * radius) {
    return { x: cx, z: cz };
  }

  if (dSq > 0.000001) {
    const d = Math.sqrt(dSq);
    const push = radius - d;
    return {
      x: cx + (dx / d) * push,
      z: cz + (dz / d) * push,
    };
  }

  // Center is strictly inside AABB: push out along nearest edge
  const toLeft = cx - minX;
  const toRight = maxX - cx;
  const toTop = cz - minZ;
  const toBottom = maxZ - cz;
  const minPen = Math.min(toLeft, toRight, toTop, toBottom);
  if (minPen === toLeft) return { x: minX - radius, z: cz };
  if (minPen === toRight) return { x: maxX + radius, z: cz };
  if (minPen === toTop) return { x: cx, z: minZ - radius };
  return { x: cx, z: maxZ + radius };
}

/**
 * Builds a flat-shaded low-poly wedge ramp mesh from analytical bounds
 * so the visual deck aligns exactly with getGroundHeight(x, z).
 */
function buildRampGroup(ramp, height, topMat, sideMat, curbMat) {
  const group = new THREE.Group();
  const { minX, maxX, minZ, maxZ, dir } = ramp;

  // Determine the 4 corners of the sloped top surface:
  // (b0, b1) at y = 0 (bottom edge), (t0, t1) at y = height (top edge joined to plateau)
  let b0;
  let b1;
  let t0;
  let t1;
  if (dir === '+x') {
    // High at minX, low at maxX
    t0 = [minX, height, minZ];
    t1 = [minX, height, maxZ];
    b0 = [maxX, 0, minZ];
    b1 = [maxX, 0, maxZ];
  } else if (dir === '-x') {
    // High at maxX, low at minX
    t0 = [maxX, height, maxZ];
    t1 = [maxX, height, minZ];
    b0 = [minX, 0, maxZ];
    b1 = [minX, 0, minZ];
  } else if (dir === '+z') {
    // High at minZ, low at maxZ
    t0 = [maxX, height, minZ];
    t1 = [minX, height, minZ];
    b0 = [maxX, 0, maxZ];
    b1 = [minX, 0, maxZ];
  } else {
    // '-z': High at maxZ, low at minZ
    t0 = [minX, height, maxZ];
    t1 = [maxX, height, maxZ];
    b0 = [minX, 0, minZ];
    b1 = [maxX, 0, minZ];
  }

  const g0 = [t0[0], 0, t0[2]];
  const g1 = [t1[0], 0, t1[2]];

  // 1. Sloped grass/stone top deck
  const deckGeo = new THREE.BufferGeometry();
  const deckPos = new Float32Array([
    t0[0], t0[1], t0[2],
    b0[0], b0[1], b0[2],
    b1[0], b1[1], b1[2],
    t0[0], t0[1], t0[2],
    b1[0], b1[1], b1[2],
    t1[0], t1[1], t1[2],
  ]);
  const deckUv = new Float32Array([
    0, 0,
    2.4, 0,
    2.4, 1.5,
    0, 0,
    2.4, 1.5,
    0, 1.5,
  ]);
  deckGeo.setAttribute('position', new THREE.BufferAttribute(deckPos, 3));
  deckGeo.setAttribute('uv', new THREE.BufferAttribute(deckUv, 2));
  deckGeo.computeVertexNormals();
  const deckMesh = new THREE.Mesh(deckGeo, topMat);
  group.add(deckMesh);

  // 2. Solid stone-cliff wedge sides + back wall
  const sideGeo = new THREE.BufferGeometry();
  const sidePos = new Float32Array([
    // Side 0 triangle (t0, g0, b0)
    t0[0], t0[1], t0[2],
    g0[0], g0[1], g0[2],
    b0[0], b0[1], b0[2],
    // Side 1 triangle (t1, b1, g1)
    t1[0], t1[1], t1[2],
    b1[0], b1[1], b1[2],
    g1[0], g1[1], g1[2],
    // Back face under top edge (t0, t1, g1) + (t0, g1, g0)
    t0[0], t0[1], t0[2],
    t1[0], t1[1], t1[2],
    g1[0], g1[1], g1[2],
    t0[0], t0[1], t0[2],
    g1[0], g1[1], g1[2],
    g0[0], g0[1], g0[2],
  ]);
  const sideUv = new Float32Array([
    0, 1, 0, 0, 2.5, 0,
    0, 1, 2.5, 0, 0, 0,
    0, 1, 1.5, 1, 1.5, 0,
    0, 1, 1.5, 0, 0, 0,
  ]);
  sideGeo.setAttribute('position', new THREE.BufferAttribute(sidePos, 3));
  sideGeo.setAttribute('uv', new THREE.BufferAttribute(sideUv, 2));
  sideGeo.computeVertexNormals();
  const sideMesh = new THREE.Mesh(sideGeo, sideMat);
  group.add(sideMesh);

  // 3. Low decorative stone guide curbs flanking the ramp edges (purely visual)
  const dx = b0[0] - t0[0];
  const dz = b0[2] - t0[2];
  const horizLen = Math.hypot(dx, dz);
  const slopeLen = Math.hypot(horizLen, height);
  const slopePitch = Math.atan2(height, horizLen);
  const curbGeo = new THREE.BoxGeometry(0.32, 0.28, slopeLen);

  for (const [topPt, botPt] of [[t0, b0], [t1, b1]]) {
    const curb = new THREE.Mesh(curbGeo, curbMat);
    const mx = (topPt[0] + botPt[0]) * 0.5;
    const my = height * 0.5 + 0.08;
    const mz = (topPt[2] + botPt[2]) * 0.5;
    curb.position.set(mx, my, mz);
    const yaw = Math.atan2(topPt[0] - botPt[0], topPt[2] - botPt[2]);
    curb.rotation.order = 'YXZ';
    curb.rotation.y = yaw;
    curb.rotation.x = -slopePitch;
    group.add(curb);
  }

  return group;
}

/**
 * Builds the 120x120 PS1/PS2 misty low-poly forest arena with 4 elevated
 * high-ground plateaus & sloped ramps, obstacles, breakable wooden barrels,
 * and glowing potion/magnet pickups.
 * @param {THREE.Scene} scene
 */
export function createWorld(scene) {
  // 1. Atmospheric PS1/PS2 misty forest-night sky & clear draw-distance fog
  scene.background = new THREE.Color(0x162426);
  scene.fog = new THREE.Fog(0x162426, 26, 86);

  // 2. Retro Forest Lighting
  const hemiLight = new THREE.HemisphereLight(0x8fb8a8, 0x1d2b1f, 0.95);
  hemiLight.position.set(0, 50, 0);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffe6b8, 1.15);
  dirLight.position.set(34, 52, 26);
  scene.add(dirLight);

  // Distant atmospheric moon (fog-exempt so it glows above the misty treeline)
  const moonGroup = new THREE.Group();
  const moonMesh = new THREE.Mesh(
    new THREE.CircleGeometry(6.5, 10),
    new THREE.MeshBasicMaterial({ color: 0xeff2cc, fog: false })
  );
  const moonHalo = new THREE.Mesh(
    new THREE.CircleGeometry(11.5, 12),
    new THREE.MeshBasicMaterial({
      color: 0x7ea89e,
      transparent: true,
      opacity: 0.16,
      fog: false,
      depthWrite: false,
    })
  );
  moonHalo.position.z = -0.2;
  moonGroup.add(moonMesh, moonHalo);
  moonGroup.position.set(-48, 52, -74);
  moonGroup.lookAt(0, 4, 0);
  scene.add(moonGroup);

  // 3. Procedural Pixel Textures (NearestFilter)
  const grassTex = createRetroTexture('grass', 32);
  grassTex.repeat.set(24, 24);
  const plateauGrassTex = createRetroTexture('grass', 32);
  plateauGrassTex.repeat.set(3, 3);
  const rampGrassTex = createRetroTexture('grass', 32);
  rampGrassTex.repeat.set(1, 1);
  const barkTex = createRetroTexture('bark', 32);
  barkTex.repeat.set(1, 2);
  const pineTex = createRetroTexture('pine', 32);
  pineTex.repeat.set(2, 2);
  const stoneTex = createRetroTexture('stone', 32);
  stoneTex.repeat.set(2, 2);
  const wallStoneTex = createRetroTexture('stone', 32);
  wallStoneTex.repeat.set(3, 2);
  const cliffStoneTex = createRetroTexture('stone', 32);
  cliffStoneTex.repeat.set(3, 1);
  const barrelTex = createRetroTexture('barrel', 32);

  // 4. Shared Geometries & Materials (zero per-frame allocation)
  const groundMat = new THREE.MeshLambertMaterial({
    map: grassTex,
    flatShading: true,
  });
  const plateauTopMat = new THREE.MeshLambertMaterial({
    map: plateauGrassTex,
    color: 0xddf2d8,
    flatShading: true,
  });
  const rampTopMat = new THREE.MeshLambertMaterial({
    map: rampGrassTex,
    color: 0xcbe4c4,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const cliffMat = new THREE.MeshLambertMaterial({
    map: cliffStoneTex,
    color: 0xaab5be,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const rampCurbMat = new THREE.MeshLambertMaterial({
    map: stoneTex,
    color: 0x86929c,
    flatShading: true,
  });
  const outerSkirtMat = new THREE.MeshLambertMaterial({
    color: 0x101c19,
    flatShading: true,
  });
  const barkMat = new THREE.MeshLambertMaterial({
    map: barkTex,
    flatShading: true,
  });
  const pineMatA = new THREE.MeshLambertMaterial({
    map: pineTex,
    color: 0xd9f2dc,
    flatShading: true,
  });
  const pineMatB = new THREE.MeshLambertMaterial({
    map: pineTex,
    color: 0xaad4b8,
    flatShading: true,
  });
  const stoneMat = new THREE.MeshLambertMaterial({
    map: stoneTex,
    color: 0xc2cbd1,
    flatShading: true,
  });
  const wallMat = new THREE.MeshLambertMaterial({
    map: wallStoneTex,
    color: 0xb0bac2,
    flatShading: true,
  });
  const darkRockMat = new THREE.MeshLambertMaterial({
    map: stoneTex,
    color: 0x8d979f,
    flatShading: true,
  });
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x09110d,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });

  // Ground Plane (120 x 120)
  const groundGeo = new THREE.PlaneGeometry(ARENA_HALF * 2, ARENA_HALF * 2, 16, 16);
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.y = 0;
  scene.add(groundMesh);

  // Dark outer forest floor beyond perimeter walls
  const skirtMesh = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), outerSkirtMat);
  skirtMesh.rotation.x = -Math.PI / 2;
  skirtMesh.position.y = -0.06;
  scene.add(skirtMesh);

  // Subtle retro stone clearing ring at spawn (0,0) for orientation
  const clearingRing = new THREE.Mesh(
    new THREE.RingGeometry(4.4, 5.1, 14),
    new THREE.MeshBasicMaterial({
      color: 0x3b5844,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  clearingRing.rotation.x = -Math.PI / 2;
  clearingRing.position.y = 0.015;
  scene.add(clearingRing);

  // Shared tree & rock geometries
  const trunkGeo = new THREE.CylinderGeometry(0.3, 0.5, 2.8, 6);
  const coneLowGeo = new THREE.ConeGeometry(2.35, 3.1, 6);
  const coneMidGeo = new THREE.ConeGeometry(1.85, 2.8, 6);
  const coneTopGeo = new THREE.ConeGeometry(1.25, 2.4, 6);
  const treeShadowGeo = new THREE.CircleGeometry(2.15, 10);
  const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const rockShadowGeo = new THREE.CircleGeometry(1.55, 9);
  const wallBoxGeo = new THREE.BoxGeometry(6.8, 5.4, 3.2);
  const wallRockGeo = new THREE.DodecahedronGeometry(2.65, 0);

  const worldRand = mulberry32(84729);

  // 5. Four Scenic Elevated High-Ground Plateaus with Wide Sloped Ramps (NW, NE, SW, SE)
  const plateauSpecs = [
    { id: 'nw', cx: -28, cz: -28, halfW: 7.0, halfD: 7.0, height: 3.4, rampDir: '+x', rampLen: 11.0, rampWidth: 6.6 },
    { id: 'ne', cx: 28, cz: -28, halfW: 7.0, halfD: 7.0, height: 3.8, rampDir: '+z', rampLen: 11.5, rampWidth: 6.6 },
    { id: 'sw', cx: -28, cz: 28, halfW: 7.0, halfD: 7.0, height: 3.2, rampDir: '-z', rampLen: 11.0, rampWidth: 6.6 },
    { id: 'se', cx: 28, cz: 28, halfW: 7.0, halfD: 7.0, height: 3.6, rampDir: '-x', rampLen: 11.0, rampWidth: 6.6 },
  ];

  const plateaus = [];
  const plateauGroup = new THREE.Group();
  const plateauRingMat = new THREE.MeshBasicMaterial({
    color: 0x628c6e,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const plateauRingGeo = new THREE.RingGeometry(2.4, 2.85, 12);

  for (let i = 0; i < plateauSpecs.length; i++) {
    const spec = plateauSpecs[i];
    const minX = spec.cx - spec.halfW;
    const maxX = spec.cx + spec.halfW;
    const minZ = spec.cz - spec.halfD;
    const maxZ = spec.cz + spec.halfD;
    const rwHalf = spec.rampWidth * 0.5;

    let ramp;
    if (spec.rampDir === '+x') {
      ramp = {
        dir: '+x',
        minX: maxX,
        maxX: maxX + spec.rampLen,
        minZ: spec.cz - rwHalf,
        maxZ: spec.cz + rwHalf,
        length: spec.rampLen,
        width: spec.rampWidth,
      };
    } else if (spec.rampDir === '-x') {
      ramp = {
        dir: '-x',
        minX: minX - spec.rampLen,
        maxX: minX,
        minZ: spec.cz - rwHalf,
        maxZ: spec.cz + rwHalf,
        length: spec.rampLen,
        width: spec.rampWidth,
      };
    } else if (spec.rampDir === '+z') {
      ramp = {
        dir: '+z',
        minX: spec.cx - rwHalf,
        maxX: spec.cx + rwHalf,
        minZ: maxZ,
        maxZ: maxZ + spec.rampLen,
        length: spec.rampLen,
        width: spec.rampWidth,
      };
    } else {
      ramp = {
        dir: '-z',
        minX: spec.cx - rwHalf,
        maxX: spec.cx + rwHalf,
        minZ: minZ - spec.rampLen,
        maxZ: minZ,
        length: spec.rampLen,
        width: spec.rampWidth,
      };
    }

    const pData = {
      id: spec.id,
      x: spec.cx,
      y: spec.height,
      z: spec.cz,
      minX,
      maxX,
      minZ,
      maxZ,
      height: spec.height,
      ramp,
    };
    plateaus.push(pData);

    // Stone cliff base block
    const cliffH = Math.max(0.5, spec.height - 0.22);
    const cliffBody = new THREE.Mesh(
      new THREE.BoxGeometry(spec.halfW * 2, cliffH, spec.halfD * 2),
      cliffMat
    );
    cliffBody.position.set(spec.cx, cliffH * 0.5, spec.cz);
    plateauGroup.add(cliffBody);

    // Grass top deck flush at y = spec.height
    const grassCap = new THREE.Mesh(
      new THREE.BoxGeometry(spec.halfW * 2 + 0.16, 0.24, spec.halfD * 2 + 0.16),
      plateauTopMat
    );
    grassCap.position.set(spec.cx, spec.height - 0.12, spec.cz);
    plateauGroup.add(grassCap);

    // Subtle stone altar ring at plateau top center (highlights high-ground chests!)
    const topRing = new THREE.Mesh(plateauRingGeo, plateauRingMat);
    topRing.rotation.x = -Math.PI / 2;
    topRing.position.set(spec.cx, spec.height + 0.02, spec.cz);
    plateauGroup.add(topRing);

    // Sculpted low-poly cliff rock buttresses around corners (strictly clear of ramp opening)
    const corners = [
      [minX, minZ],
      [maxX, minZ],
      [minX, maxZ],
      [maxX, maxZ],
    ];
    for (let c = 0; c < corners.length; c++) {
      const [bx, bz] = corners[c];
      const buttress = new THREE.Mesh(rockGeo, darkRockMat);
      const bScale = 1.1 + worldRand() * 0.35;
      buttress.scale.set(bScale * 1.15, spec.height * 0.44, bScale * 1.15);
      buttress.position.set(bx, spec.height * 0.38, bz);
      buttress.rotation.set(0.15, worldRand() * Math.PI, -0.1);
      plateauGroup.add(buttress);
    }

    // Sloped ramp mesh joining seamlessly from y=0 to y=spec.height
    const rampMesh = buildRampGroup(ramp, spec.height, rampTopMat, cliffMat, rampCurbMat);
    plateauGroup.add(rampMesh);
  }
  scene.add(plateauGroup);

  /**
   * Returns exact smoothly interpolated ground elevation y >= 0 at (x, z):
   * plateau height on elevated tops, linearly interpolated slope on ramps, 0 on meadow.
   */
  function getGroundHeight(x, z) {
    let maxH = 0;
    for (let i = 0; i < plateaus.length; i++) {
      const p = plateaus[i];
      if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) {
        if (p.height > maxH) maxH = p.height;
        continue;
      }
      const r = p.ramp;
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        let t = 0;
        if (r.dir === '+x') {
          t = (r.maxX - x) / r.length;
        } else if (r.dir === '-x') {
          t = (x - r.minX) / r.length;
        } else if (r.dir === '+z') {
          t = (r.maxZ - z) / r.length;
        } else {
          t = (z - r.minZ) / r.length;
        }
        const h = p.height * Math.max(0, Math.min(1, t));
        if (h > maxH) maxH = h;
      }
    }
    return maxH;
  }

  /**
   * Returns plateau top centers `{ x, y, z }` for high-ground chests & QA teleportation.
   */
  function getHighGroundSpots() {
    return plateaus.map((p) => ({ x: p.x, y: p.y, z: p.z }));
  }

  function overlapsPlateauOrRamp(x, z, margin) {
    for (let i = 0; i < plateaus.length; i++) {
      const p = plateaus[i];
      if (
        x >= p.minX - margin &&
        x <= p.maxX + margin &&
        z >= p.minZ - margin &&
        z <= p.maxZ + margin
      ) {
        return true;
      }
      const r = p.ramp;
      if (
        x >= r.minX - margin &&
        x <= r.maxX + margin &&
        z >= r.minZ - margin &&
        z <= r.maxZ + margin
      ) {
        return true;
      }
    }
    return false;
  }

  function buildPineTree(x, z, scale, rotY, altTint) {
    const group = new THREE.Group();
    const pineMat = altTint ? pineMatB : pineMatA;

    const trunk = new THREE.Mesh(trunkGeo, barkMat);
    trunk.position.y = 1.4;
    group.add(trunk);

    const c1 = new THREE.Mesh(coneLowGeo, pineMat);
    c1.position.y = 3.25;
    group.add(c1);

    const c2 = new THREE.Mesh(coneMidGeo, pineMat);
    c2.position.y = 5.05;
    c2.rotation.y = 0.48;
    group.add(c2);

    const c3 = new THREE.Mesh(coneTopGeo, pineMat);
    c3.position.y = 6.65;
    c3.rotation.y = 0.96;
    group.add(c3);

    const shadow = new THREE.Mesh(treeShadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    group.add(shadow);

    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    group.scale.setScalar(scale);
    scene.add(group);
    return group;
  }

  function buildRockCluster(x, z, scale, rotY) {
    const group = new THREE.Group();

    const mainRock = new THREE.Mesh(rockGeo, stoneMat);
    mainRock.scale.set(1.35, 0.95, 1.15);
    mainRock.position.set(0, 0.72, 0);
    mainRock.rotation.set(0.22, 0.4, -0.15);
    group.add(mainRock);

    const sideA = new THREE.Mesh(rockGeo, darkRockMat);
    sideA.scale.set(0.75, 0.62, 0.72);
    sideA.position.set(0.92, 0.42, 0.45);
    sideA.rotation.set(-0.3, 1.1, 0.25);
    group.add(sideA);

    const sideB = new THREE.Mesh(rockGeo, stoneMat);
    sideB.scale.set(0.58, 0.48, 0.65);
    sideB.position.set(-0.82, 0.34, -0.4);
    sideB.rotation.set(0.45, -0.8, 0.2);
    group.add(sideB);

    const shadow = new THREE.Mesh(rockShadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.022;
    group.add(shadow);

    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    group.scale.setScalar(scale);
    scene.add(group);
    return group;
  }

  // 6. Blocky Low-Poly Stone/Rock Perimeter Walls encircling all 4 edges at ±ARENA_HALF
  const wallGroup = new THREE.Group();
  const segmentStep = 6.0;
  const edgeSpan = ARENA_HALF * 2;
  const segmentsPerSide = Math.ceil(edgeSpan / segmentStep);

  for (let side = 0; side < 4; side++) {
    for (let i = 0; i <= segmentsPerSide; i++) {
      const along = -ARENA_HALF + i * segmentStep;
      let wx = 0;
      let wz = 0;
      let rotY = 0;
      if (side === 0) {
        wx = along;
        wz = -ARENA_HALF - 0.9;
        rotY = 0;
      } else if (side === 1) {
        wx = along;
        wz = ARENA_HALF + 0.9;
        rotY = Math.PI;
      } else if (side === 2) {
        wx = -ARENA_HALF - 0.9;
        wz = along;
        rotY = Math.PI / 2;
      } else {
        wx = ARENA_HALF + 0.9;
        wz = along;
        rotY = -Math.PI / 2;
      }

      const hScale = 0.88 + worldRand() * 0.45;
      const box = new THREE.Mesh(wallBoxGeo, wallMat);
      box.scale.set(1.02, hScale, 1.0 + worldRand() * 0.25);
      box.position.set(wx, 2.3 * hScale, wz);
      box.rotation.y = rotY + (worldRand() - 0.5) * 0.08;
      wallGroup.add(box);

      if (i % 2 === 0) {
        const rock = new THREE.Mesh(wallRockGeo, darkRockMat);
        const rScale = 0.82 + worldRand() * 0.55;
        rock.scale.set(rScale * 1.15, rScale * 1.25, rScale * 0.95);
        const inward = (side === 0 || side === 2) ? 0.55 : -0.55;
        const rx = (side >= 2) ? wx + inward : wx + (worldRand() - 0.5) * 1.2;
        const rz = (side < 2) ? wz + inward : wz + (worldRand() - 0.5) * 1.2;
        rock.position.set(rx, 1.9 * rScale, rz);
        rock.rotation.set(worldRand() * 0.6, worldRand() * Math.PI, worldRand() * 0.5);
        wallGroup.add(rock);
      }

      if (i % 3 === 1) {
        const outDist = 5.0 + worldRand() * 4.5;
        const px = side === 2 ? wx - outDist : side === 3 ? wx + outDist : wx + (worldRand() - 0.5) * 3;
        const pz = side === 0 ? wz - outDist : side === 1 ? wz + outDist : wz + (worldRand() - 0.5) * 3;
        buildPineTree(px, pz, 1.15 + worldRand() * 0.45, worldRand() * Math.PI * 2, i % 2 === 0);
      }
    }
  }
  scene.add(wallGroup);

  // 7. Scattered Interior Pine Trees (~34) & Rock Clusters (~18)
  // Keeping spawn center (r < 12), plateaus, ramps, and cliff edges completely clear!
  const obstacles = [];

  function canPlaceObstacle(x, z, radius) {
    const distFromCenterSq = x * x + z * z;
    if (distFromCenterSq < (12 + radius) * (12 + radius)) return false;

    const maxCoord = ARENA_HALF - 5.2 - radius;
    if (Math.abs(x) > maxCoord || Math.abs(z) > maxCoord) return false;

    // Never place trees or rocks on plateaus, ramps, or cliff edges
    if (overlapsPlateauOrRamp(x, z, radius + 2.8)) return false;

    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      const minGap = radius + ob.radius + 4.0;
      const dx = x - ob.x;
      const dz = z - ob.z;
      if (dx * dx + dz * dz < minGap * minGap) return false;
    }
    return true;
  }

  const targetTrees = 34;
  let attempts = 0;
  while (obstacles.length < targetTrees && attempts < 2200) {
    attempts++;
    const x = (worldRand() * 2 - 1) * (ARENA_HALF - 6.5);
    const z = (worldRand() * 2 - 1) * (ARENA_HALF - 6.5);
    const scale = 0.86 + worldRand() * 0.42;
    const radius = 0.92 * scale;
    if (!canPlaceObstacle(x, z, radius)) continue;

    buildPineTree(x, z, scale, worldRand() * Math.PI * 2, worldRand() > 0.5);
    obstacles.push({ x, z, radius, kind: 'tree' });
  }

  const targetTotal = obstacles.length + 18;
  attempts = 0;
  while (obstacles.length < targetTotal && attempts < 1800) {
    attempts++;
    const x = (worldRand() * 2 - 1) * (ARENA_HALF - 7.0);
    const z = (worldRand() * 2 - 1) * (ARENA_HALF - 7.0);
    const scale = 0.85 + worldRand() * 0.45;
    const radius = 1.48 * scale;
    if (!canPlaceObstacle(x, z, radius)) continue;

    buildRockCluster(x, z, scale, worldRand() * Math.PI * 2);
    obstacles.push({ x, z, radius, kind: 'rock' });
  }

  // Decorative non-colliding tiny grass tufts placed flush on ground/plateau tops
  const tuftGeo = new THREE.ConeGeometry(0.24, 0.52, 4);
  const tuftMat = new THREE.MeshLambertMaterial({ color: 0x3a6d3c, flatShading: true });
  const tuftGroup = new THREE.Group();
  for (let i = 0; i < 46; i++) {
    const tx = (worldRand() * 2 - 1) * (ARENA_HALF - 4);
    const tz = (worldRand() * 2 - 1) * (ARENA_HALF - 4);
    if (tx * tx + tz * tz < 36) continue;
    const ty = getGroundHeight(tx, tz);
    const tuft = new THREE.Mesh(tuftGeo, tuftMat);
    tuft.position.set(tx, ty + 0.22, tz);
    tuft.rotation.y = worldRand() * Math.PI;
    tuft.scale.set(0.8 + worldRand() * 0.7, 0.7 + worldRand() * 0.7, 0.8 + worldRand() * 0.7);
    tuftGroup.add(tuft);
  }
  scene.add(tuftGroup);

  // 8. Shared Barrel, Pickup & Splinter Geometries/Materials
  const barrelBodyGeo = new THREE.CylinderGeometry(0.66, 0.6, 1.42, 8);
  const barrelRimGeo = new THREE.CylinderGeometry(0.7, 0.7, 0.14, 8);
  const barrelShadowGeo = new THREE.CircleGeometry(0.88, 9);
  const barrelBodyMat = new THREE.MeshLambertMaterial({
    map: barrelTex,
    flatShading: true,
  });
  const barrelIronMat = new THREE.MeshLambertMaterial({
    color: 0x383f47,
    flatShading: true,
  });

  // Potion pickup meshes (glowing red bottle with cork)
  const potionBodyGeo = new THREE.OctahedronGeometry(0.46, 0);
  const potionNeckGeo = new THREE.CylinderGeometry(0.14, 0.19, 0.28, 6);
  const potionCorkGeo = new THREE.CylinderGeometry(0.12, 0.11, 0.16, 6);
  const pickupHaloGeo = new THREE.RingGeometry(0.52, 0.78, 12);
  const potionLiquidMat = new THREE.MeshLambertMaterial({
    color: 0xff2b47,
    emissive: 0x8a0d20,
    flatShading: true,
  });
  const potionGlassMat = new THREE.MeshLambertMaterial({
    color: 0xff9aaa,
    emissive: 0x551220,
    flatShading: true,
  });
  const potionCorkMat = new THREE.MeshLambertMaterial({
    color: 0xc9965c,
    flatShading: true,
  });
  const potionHaloMat = new THREE.MeshBasicMaterial({
    color: 0xff425c,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Magnet pickup meshes (glowing red/blue U-magnet)
  const magnetArmGeo = new THREE.BoxGeometry(0.24, 0.62, 0.24);
  const magnetTipGeo = new THREE.BoxGeometry(0.25, 0.17, 0.25);
  const magnetArchGeo = new THREE.BoxGeometry(0.76, 0.24, 0.24);
  const magnetRedMat = new THREE.MeshLambertMaterial({
    color: 0xef3544,
    emissive: 0x6b0e18,
    flatShading: true,
  });
  const magnetBlueMat = new THREE.MeshLambertMaterial({
    color: 0x2d8eff,
    emissive: 0x0d3878,
    flatShading: true,
  });
  const magnetSteelMat = new THREE.MeshLambertMaterial({
    color: 0xd9e4ee,
    emissive: 0x324554,
    flatShading: true,
  });
  const magnetHaloMat = new THREE.MeshBasicMaterial({
    color: 0x4db5ff,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Splinter VFX pool (reused geometries/materials when barrels shatter)
  const splinterGeo = new THREE.BoxGeometry(0.18, 0.42, 0.08);
  const splinterMat = new THREE.MeshLambertMaterial({
    color: 0x8d5b32,
    flatShading: true,
  });
  const activeSplinters = [];

  const barrels = [];
  const pickups = [];

  let barrelRespawnTimer = 0;
  let directPickupTimer = 0;
  let barrelDropToggle = 0;

  function createBarrelMesh() {
    const group = new THREE.Group();
    const body = new THREE.Mesh(barrelBodyGeo, barrelBodyMat);
    body.position.y = 0.71;
    group.add(body);

    const rimTop = new THREE.Mesh(barrelRimGeo, barrelIronMat);
    rimTop.position.y = 1.12;
    group.add(rimTop);

    const rimBot = new THREE.Mesh(barrelRimGeo, barrelIronMat);
    rimBot.position.y = 0.34;
    group.add(rimBot);

    const shadow = new THREE.Mesh(barrelShadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    group.add(shadow);

    return group;
  }

  function createPickupMesh(type) {
    const group = new THREE.Group();
    const itemPivot = new THREE.Group();
    itemPivot.position.y = 0.9;
    group.add(itemPivot);

    if (type === 'potion') {
      const flask = new THREE.Mesh(potionBodyGeo, potionLiquidMat);
      flask.scale.set(1, 1.12, 1);
      itemPivot.add(flask);

      const neck = new THREE.Mesh(potionNeckGeo, potionGlassMat);
      neck.position.y = 0.48;
      itemPivot.add(neck);

      const cork = new THREE.Mesh(potionCorkGeo, potionCorkMat);
      cork.position.y = 0.68;
      itemPivot.add(cork);

      const halo = new THREE.Mesh(pickupHaloGeo, potionHaloMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.04;
      group.add(halo);
      group.userData = { itemPivot, halo };
    } else {
      const leftArm = new THREE.Mesh(magnetArmGeo, magnetRedMat);
      leftArm.position.set(-0.26, 0.08, 0);
      itemPivot.add(leftArm);

      const rightArm = new THREE.Mesh(magnetArmGeo, magnetBlueMat);
      rightArm.position.set(0.26, 0.08, 0);
      itemPivot.add(rightArm);

      const arch = new THREE.Mesh(magnetArchGeo, magnetSteelMat);
      arch.position.set(0, -0.24, 0);
      itemPivot.add(arch);

      const tipL = new THREE.Mesh(magnetTipGeo, magnetSteelMat);
      tipL.position.set(-0.26, 0.44, 0);
      itemPivot.add(tipL);

      const tipR = new THREE.Mesh(magnetTipGeo, magnetSteelMat);
      tipR.position.set(0.26, 0.44, 0);
      itemPivot.add(tipR);

      itemPivot.rotation.z = 0.2;

      const halo = new THREE.Mesh(pickupHaloGeo, magnetHaloMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.04;
      group.add(halo);
      group.userData = { itemPivot, halo };
    }

    return group;
  }

  function isOnCliffEdgeOrRamp(x, z, pad = 1.6) {
    for (let i = 0; i < plateaus.length; i++) {
      const p = plateaus[i];
      const r = p.ramp;
      // Avoid placing static barrels on sloped ramps
      if (x >= r.minX - pad && x <= r.maxX + pad && z >= r.minZ - pad && z <= r.maxZ + pad) {
        return true;
      }
      // Avoid cliff rim band (allow flat interior of plateau OR open meadow outside)
      const inOuter = x >= p.minX - pad && x <= p.maxX + pad && z >= p.minZ - pad && z <= p.maxZ + pad;
      const inSafeInner = x >= p.minX + pad && x <= p.maxX - pad && z >= p.minZ + pad && z <= p.maxZ - pad;
      if (inOuter && !inSafeInner) return true;
    }
    return false;
  }

  function findOpenSpot(minCenterDist, maxCenterDist, minClearance, avoidPos) {
    for (let tries = 0; tries < 70; tries++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = minCenterDist + Math.random() * (maxCenterDist - minCenterDist);
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (Math.abs(x) > ARENA_HALF - 4.5 || Math.abs(z) > ARENA_HALF - 4.5) continue;
      if (isOnCliffEdgeOrRamp(x, z, 1.8)) continue;

      if (avoidPos) {
        const pdx = x - avoidPos.x;
        const pdz = z - avoidPos.z;
        if (pdx * pdx + pdz * pdz < 100) continue;
      }

      let blocked = false;
      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        const minD = ob.radius + minClearance;
        const dx = x - ob.x;
        const dz = z - ob.z;
        if (dx * dx + dz * dz < minD * minD) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      for (let i = 0; i < barrels.length; i++) {
        const b = barrels[i];
        const dx = x - b.x;
        const dz = z - b.z;
        if (dx * dx + dz * dz < 25) {
          blocked = true;
          break;
        }
      }
      if (!blocked) return { x, z };
    }
    return null;
  }

  function spawnBarrelAt(x, z) {
    if (barrels.length >= MAX_BARRELS) return null;
    const y = getGroundHeight(x, z);
    const mesh = createBarrelMesh();
    mesh.position.set(x, y, z);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    scene.add(mesh);

    const barrel = {
      x,
      y,
      z,
      hp: 1,
      radius: 1.0,
      mesh,
    };
    barrels.push(barrel);
    return barrel;
  }

  function spawnBarrel(minR = 13, maxR = ARENA_HALF - 7, avoidPos = null) {
    if (barrels.length >= MAX_BARRELS) return null;
    const spot = findOpenSpot(minR, maxR, 1.8, avoidPos);
    if (!spot) return null;
    return spawnBarrelAt(spot.x, spot.z);
  }

  function spawnPickup(type, x, z) {
    if (pickups.length >= MAX_PICKUPS) {
      const oldest = pickups.shift();
      if (oldest && oldest.mesh) scene.remove(oldest.mesh);
    }
    const kind = type === 'magnet' ? 'magnet' : 'potion';
    const y = getGroundHeight(x, z);
    const mesh = createPickupMesh(kind);
    mesh.position.set(x, y, z);
    scene.add(mesh);

    const pickup = {
      type: kind,
      x,
      y,
      z,
      radius: 1.15,
      phase: Math.random() * Math.PI * 2,
      mesh,
    };
    pickups.push(pickup);
    return pickup;
  }

  function spawnSplinters(x, z) {
    const baseY = getGroundHeight(x, z);
    for (let i = 0; i < 6; i++) {
      const mesh = new THREE.Mesh(splinterGeo, splinterMat);
      const ang = (i / 6) * Math.PI * 2 + Math.random() * 0.5;
      const spd = 3.2 + Math.random() * 3.8;
      mesh.position.set(x, baseY + 0.75, z);
      mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      scene.add(mesh);
      activeSplinters.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: 3.5 + Math.random() * 3.2,
        vz: Math.sin(ang) * spd,
        life: 0.45,
        maxLife: 0.45,
      });
    }
  }

  function breakBarrelAtIndex(index, onDropOrAudio) {
    const barrel = barrels[index];
    if (!barrel) return null;

    if (barrel.mesh) scene.remove(barrel.mesh);
    barrels.splice(index, 1);

    spawnSplinters(barrel.x, barrel.z);

    barrelDropToggle++;
    const dropType = (barrelDropToggle % 3 === 0 || Math.random() < 0.38) ? 'magnet' : 'potion';
    const dropped = spawnPickup(dropType, barrel.x, barrel.z);

    if (typeof onDropOrAudio === 'function') {
      onDropOrAudio(dropped, barrel);
    } else if (onDropOrAudio && typeof onDropOrAudio.playBarrelBreak === 'function') {
      onDropOrAudio.playBarrelBreak();
    }
    return dropped;
  }

  function populateInitialItems() {
    // 2 nearby meadow barrels + 2 scenic plateau barrels + 2 deeper forest barrels
    for (let i = 0; i < 2; i++) {
      spawnBarrel(12, 22, null);
    }
    // Place 2 tempting barrels slightly offset on elevated plateau corners
    spawnBarrelAt(plateaus[0].x - 3.6, plateaus[0].z - 3.2);
    spawnBarrelAt(plateaus[3].x + 3.4, plateaus[3].z + 3.2);
    while (barrels.length < INITIAL_BARRELS) {
      if (!spawnBarrel(22, ARENA_HALF - 8, null)) break;
    }

    // Spawn 1 visible potion and 1 visible magnet
    const spotP = findOpenSpot(14, 24, 1.5, null);
    if (spotP) spawnPickup('potion', spotP.x, spotP.z);
    spawnPickup('magnet', plateaus[1].x + 3.4, plateaus[1].z - 3.0);
  }

  /**
   * Resolves circle collision against perimeter walls, forest obstacles,
   * and steep plateau/ramp cliff faces when targetGroundY > currentY + 0.85.
   * Smoothly allows walking up/down sloped ramps and dropping off cliffs!
   */
  function resolveCircleCollision(x, z, radius, currentY = 0) {
    const limit = ARENA_HALF - Math.max(WALL_MARGIN, radius + 0.5);
    let nx = Math.max(-limit, Math.min(limit, x));
    let nz = Math.max(-limit, Math.min(limit, z));
    const stepCap = currentY + CLIFF_STEP_TOLERANCE;

    // 1. Resolve against steep cliff faces of plateaus & tall sides of ramps
    for (let i = 0; i < plateaus.length; i++) {
      const p = plateaus[i];
      if (p.height > stepCap) {
        // Plateau main cliff AABB blocks when entity is below top minus step tolerance
        const resP = resolveCircleAABB(nx, nz, radius, p.minX, p.maxX, p.minZ, p.maxZ);
        nx = resP.x;
        nz = resP.z;

        // Ramp tall side-flank AABB (only the upper portion of the ramp where rampY > stepCap)
        const r = p.ramp;
        const tCut = Math.max(0, Math.min(1, stepCap / p.height));
        if (tCut < 0.98) {
          let bMinX = r.minX;
          let bMaxX = r.maxX;
          let bMinZ = r.minZ;
          let bMaxZ = r.maxZ;
          if (r.dir === '+x') {
            bMaxX = r.maxX - tCut * r.length;
          } else if (r.dir === '-x') {
            bMinX = r.minX + tCut * r.length;
          } else if (r.dir === '+z') {
            bMaxZ = r.maxZ - tCut * r.length;
          } else {
            bMinZ = r.minZ + tCut * r.length;
          }
          if (bMaxX > bMinX + 0.05 && bMaxZ > bMinZ + 0.05) {
            const resR = resolveCircleAABB(nx, nz, radius, bMinX, bMaxX, bMinZ, bMaxZ);
            nx = resR.x;
            nz = resR.z;
          }
        }
      }
    }

    // 2. Resolve against scattered forest trees & rocks
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      const minDist = radius + ob.radius;
      const dx = nx - ob.x;
      const dz = nz - ob.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDist * minDist) {
        if (dSq > 0.000001) {
          const d = Math.sqrt(dSq);
          const push = minDist - d;
          nx += (dx / d) * push;
          nz += (dz / d) * push;
        } else {
          nx += minDist;
        }
      }
    }

    nx = Math.max(-limit, Math.min(limit, nx));
    nz = Math.max(-limit, Math.min(limit, nz));
    return { x: nx, z: nz };
  }

  /**
   * Checks player weapons against breakable barrels in a circle area.
   * Accepts either an `audio` object (calls `audio.playBarrelBreak()`) or an `onDrop` callback.
   */
  function hitBarrelsInCircle(cx, cz, r, audio) {
    let brokenCount = 0;
    for (let i = barrels.length - 1; i >= 0; i--) {
      const b = barrels[i];
      const sumR = r + b.radius;
      const dx = b.x - cx;
      const dz = b.z - cz;
      if (dx * dx + dz * dz <= sumR * sumR) {
        b.hp -= 1;
        if (b.hp <= 0) {
          breakBarrelAtIndex(i, audio);
          brokenCount++;
        }
      }
    }
    return brokenCount;
  }

  function damageBarrelsInArea(x, z, radius, onDrop) {
    return hitBarrelsInCircle(x, z, radius, onDrop);
  }

  function update(dt, time, player, callbacks) {
    const safeDt = Math.min(dt, 0.05);

    // 1. Update barrel splinter VFX (bouncing above local ground/plateau height)
    for (let i = activeSplinters.length - 1; i >= 0; i--) {
      const sp = activeSplinters[i];
      sp.life -= safeDt;
      if (sp.life <= 0) {
        scene.remove(sp.mesh);
        activeSplinters.splice(i, 1);
        continue;
      }
      sp.vy -= 18 * safeDt;
      sp.mesh.position.x += sp.vx * safeDt;
      sp.mesh.position.z += sp.vz * safeDt;
      const floorY = getGroundHeight(sp.mesh.position.x, sp.mesh.position.z) + 0.08;
      sp.mesh.position.y = Math.max(floorY, sp.mesh.position.y + sp.vy * safeDt);
      sp.mesh.rotation.x += 9 * safeDt;
      sp.mesh.rotation.z += 7 * safeDt;
      sp.mesh.scale.setScalar(Math.max(0.1, sp.life / sp.maxLife));
    }

    // 2. Respawn wooden barrels over time (up to MAX_BARRELS)
    barrelRespawnTimer += safeDt;
    if (barrelRespawnTimer >= 11.5) {
      barrelRespawnTimer = 0;
      if (barrels.length < MAX_BARRELS) {
        spawnBarrel(12, ARENA_HALF - 7, player);
      }
    }

    // 3. Occasional direct glowing pickup spawns
    directPickupTimer += safeDt;
    if (directPickupTimer >= 26.0) {
      directPickupTimer = 0;
      if (pickups.length < 5) {
        const spot = findOpenSpot(14, ARENA_HALF - 9, 1.5, player);
        if (spot) {
          spawnPickup(Math.random() < 0.55 ? 'potion' : 'magnet', spot.x, spot.z);
        }
      }
    }

    // 4. Touch-breaking barrels by player collision (height-aware for plateaus)
    if (player) {
      const pRadius = player.radius || 0.72;
      const py = player.y || 0;
      for (let i = barrels.length - 1; i >= 0; i--) {
        const b = barrels[i];
        const touchR = pRadius + b.radius + 0.12;
        const dx = player.x - b.x;
        const dz = player.z - b.z;
        const dy = py - (b.y || 0);
        if (dx * dx + dz * dz <= touchR * touchR && dy >= -0.9 && dy < 1.35) {
          breakBarrelAtIndex(i, null);
          if (callbacks && typeof callbacks.onBarrelBreak === 'function') {
            callbacks.onBarrelBreak();
          }
        }
      }
    }

    // 5. Animate & collect pickups (Can İksiri & Mıknatıs, height-aware)
    const pRadius = player ? (player.radius || 0.72) : 0.72;
    const collectR = pRadius + 1.35;
    const collectRSq = collectR * collectR;
    const py = player ? (player.y || 0) : 0;

    for (let i = pickups.length - 1; i >= 0; i--) {
      const pk = pickups[i];
      const ud = pk.mesh.userData;
      if (ud && ud.itemPivot) {
        ud.itemPivot.position.y = 0.88 + Math.sin(time * 3.4 + pk.phase) * 0.22;
        ud.itemPivot.rotation.y = time * 2.2 + pk.phase;
      }
      if (ud && ud.halo) {
        const pulse = 1.0 + Math.sin(time * 4.5 + pk.phase) * 0.16;
        ud.halo.scale.setScalar(pulse);
      }

      if (player) {
        const dx = player.x - pk.x;
        const dz = player.z - pk.z;
        const dy = Math.abs(py - (pk.y || 0));
        if (dx * dx + dz * dz <= collectRSq && dy < 2.2) {
          scene.remove(pk.mesh);
          pickups.splice(i, 1);

          if (pk.type === 'potion') {
            if (callbacks && typeof callbacks.onHeal === 'function') {
              callbacks.onHeal(POTION_HEAL_AMOUNT);
            } else if (typeof player.heal === 'function') {
              player.heal(POTION_HEAL_AMOUNT);
            }
          } else if (pk.type === 'magnet') {
            if (callbacks && typeof callbacks.onMagnet === 'function') {
              callbacks.onMagnet();
            }
          }
        }
      }
    }
  }

  function reset() {
    for (let i = 0; i < barrels.length; i++) {
      if (barrels[i].mesh) scene.remove(barrels[i].mesh);
    }
    barrels.length = 0;

    for (let i = 0; i < pickups.length; i++) {
      if (pickups[i].mesh) scene.remove(pickups[i].mesh);
    }
    pickups.length = 0;

    for (let i = 0; i < activeSplinters.length; i++) {
      if (activeSplinters[i].mesh) scene.remove(activeSplinters[i].mesh);
    }
    activeSplinters.length = 0;

    barrelRespawnTimer = 0;
    directPickupTimer = 0;
    barrelDropToggle = 0;

    populateInitialItems();
  }

  populateInitialItems();

  return {
    arenaHalf: ARENA_HALF,
    obstacles,
    plateaus,
    barrels,
    pickups,
    getGroundHeight,
    getHighGroundSpots,
    resolveCircleCollision,
    hitBarrelsInCircle,
    damageBarrelsInArea,
    update,
    reset,
  };
}
