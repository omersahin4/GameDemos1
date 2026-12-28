import {
  TILE_SIZE,
  PLAYER_RADIUS,
  FLASHLIGHT_HALF_ANGLE_MAX,
  FLASHLIGHT_HALF_ANGLE_MIN,
  FLASHLIGHT_RANGE,
  FLASHLIGHT_RANGE_MIN,
  FLASHLIGHT_LOW_THRESHOLD,
} from './constants.js';
import { renderMonsterBody, renderMonsterArmsAndHands } from './monster.js';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function hash2D(x, y, seed = 0) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function createSeededRandom(seed) {
  const scaled = Math.abs(seed) < 1 ? seed * 2147483647 : seed * 2654435761;
  let s = (Math.floor(scaled) || 1337) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createGrainCanvas() {
  const size = 160;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  const img = gctx.createImageData(size, size);
  const data = img.data;
  const rand = createSeededRandom(0.718281828);
  for (let i = 0; i < data.length; i += 4) {
    const v = Math.floor(rand() * 255);
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = v > 140 ? 48 : 24;
  }
  gctx.putImageData(img, 0, 0);
  return c;
}

function createDustPool(count = 84) {
  const rand = createSeededRandom(0.424242);
  const pool = [];
  for (let i = 0; i < count; i++) {
    pool.push({
      x: (rand() - 0.5) * 640,
      y: (rand() - 0.5) * 640,
      vx: (rand() - 0.5) * 7.5,
      vy: (rand() - 0.5) * 7.5,
      size: 0.9 + rand() * 1.55,
      alpha: 0.28 + rand() * 0.55,
      phase: rand() * Math.PI * 2,
    });
  }
  return pool;
}

function isSolidTile(map, c, r) {
  if (!map || !map.grid) return true;
  if (r < 0 || r >= map.rows || c < 0 || c >= map.cols) return true;
  return map.grid[r][c] !== 0;
}

function drawDecal(ctx, decal) {
  const { x, y, type, angle = 0, scale = 1, seed = 0.5 } = decal;
  const rand = createSeededRandom(seed + x * 0.013 + y * 0.029);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  if (type === 'grate') {
    const w = 26;
    const h = 26;
    ctx.fillStyle = '#07090c';
    ctx.fillRect(-w * 0.5, -h * 0.5, w, h);

    ctx.strokeStyle = '#363d46';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(-w * 0.5, -h * 0.5, w, h);

    ctx.fillStyle = '#252b33';
    for (let i = -w * 0.5 + 4; i < w * 0.5 - 2; i += 4.5) {
      ctx.fillRect(i, -h * 0.5 + 1.5, 2, h - 3);
    }
    ctx.fillStyle = 'rgba(130, 82, 48, 0.22)';
    ctx.fillRect(-w * 0.5, -h * 0.5, w, h);

    // Corner rivets
    ctx.fillStyle = '#4a5360';
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(sx * (w * 0.5 - 2.2), sy * (h * 0.5 - 2.2), 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (type === 'stain') {
    const isRustBlood = rand() > 0.45;
    const blobs = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < blobs; i++) {
      const ox = (rand() - 0.5) * 14;
      const oy = (rand() - 0.5) * 14;
      const rx = 7 + rand() * 14;
      const ry = 5 + rand() * 11;
      ctx.beginPath();
      ctx.ellipse(ox, oy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fillStyle = isRustBlood
        ? `rgba(42, 16, 14, ${0.22 + rand() * 0.22})`
        : `rgba(8, 12, 15, ${0.26 + rand() * 0.24})`;
      ctx.fill();
    }
  } else if (type === 'crack') {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const branches = 2 + Math.floor(rand() * 2);
    for (let b = 0; b < branches; b++) {
      let cx = 0;
      let cy = 0;
      let dir = (b * Math.PI * 2) / branches + (rand() - 0.5) * 0.9;
      const segs = 3 + Math.floor(rand() * 3);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < segs; s++) {
        dir += (rand() - 0.5) * 0.85;
        const len = 4 + rand() * 7;
        cx += Math.cos(dir) * len;
        cy += Math.sin(dir) * len;
        ctx.lineTo(cx, cy);
      }
      ctx.strokeStyle = 'rgba(5, 7, 10, 0.78)';
      ctx.lineWidth = 1.4 - b * 0.2;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(130, 145, 165, 0.08)';
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
  } else if (type === 'scratch') {
    const lines = 3 + (rand() > 0.5 ? 1 : 0);
    for (let i = 0; i < lines; i++) {
      const offset = (i - (lines - 1) * 0.5) * 3.4;
      const len = 14 + rand() * 10;
      ctx.beginPath();
      ctx.moveTo(-len * 0.5, offset + (rand() - 0.5) * 1.2);
      ctx.quadraticCurveTo(0, offset + (rand() - 0.5) * 2.2, len * 0.5, offset + (rand() - 0.5) * 1.2);
      ctx.strokeStyle = 'rgba(6, 7, 10, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(175, 182, 194, 0.14)';
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
  } else {
    // debris
    const count = 4 + Math.floor(rand() * 5);
    for (let i = 0; i < count; i++) {
      const dx = (rand() - 0.5) * 22;
      const dy = (rand() - 0.5) * 22;
      const r = 1.2 + rand() * 2.8;
      ctx.fillStyle = 'rgba(4, 6, 9, 0.55)';
      ctx.beginPath();
      ctx.arc(dx + 1, dy + 1, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = rand() > 0.35 ? '#313842' : '#4a3d35';
      ctx.beginPath();
      ctx.moveTo(dx - r, dy);
      ctx.lineTo(dx, dy - r * 0.8);
      ctx.lineTo(dx + r * 0.9, dy + r * 0.2);
      ctx.lineTo(dx - r * 0.2, dy + r);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

function buildMapCache(map) {
  const ts = map.tileSize || TILE_SIZE;
  const width = map.width || map.cols * ts;
  const height = map.height || map.rows * ts;

  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = width;
  floorCanvas.height = height;
  const fctx = floorCanvas.getContext('2d');

  // Base dark void fill
  fctx.fillStyle = '#090b0f';
  fctx.fillRect(0, 0, width, height);

  // 1. Concrete/Slate Floor Tiles
  for (let r = 0; r < map.rows; r++) {
    for (let c = 0; c < map.cols; c++) {
      if (map.grid[r][c] !== 0) continue;
      const x = c * ts;
      const y = r * ts;
      const h1 = hash2D(c, r, 11);
      const h2 = hash2D(c, r, 37);

      // Subtle concrete slab tone variation
      const baseR = Math.round(28 + h1 * 11 + (h2 - 0.5) * 4);
      const baseG = Math.round(33 + h1 * 12);
      const baseB = Math.round(40 + h1 * 13);
      fctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      fctx.fillRect(x, y, ts, ts);

      // Subtle slab inner bevel & grout lines
      fctx.strokeStyle = 'rgba(7, 9, 13, 0.72)';
      fctx.lineWidth = 1;
      fctx.strokeRect(x + 0.5, y + 0.5, ts - 1, ts - 1);

      fctx.strokeStyle = 'rgba(165, 185, 210, 0.045)';
      fctx.beginPath();
      fctx.moveTo(x + 1.5, y + ts - 1.5);
      fctx.lineTo(x + 1.5, y + 1.5);
      fctx.lineTo(x + ts - 1.5, y + 1.5);
      fctx.stroke();

      // Occasional sub-tile seam or dampness patch
      if (h2 > 0.68) {
        fctx.fillStyle = `rgba(10, 14, 19, ${0.14 + (h2 - 0.68) * 0.45})`;
        fctx.beginPath();
        fctx.ellipse(
          x + ts * (0.3 + h1 * 0.4),
          y + ts * (0.3 + hash2D(c, r, 73) * 0.4),
          ts * 0.28,
          ts * 0.2,
          h1 * Math.PI,
          0,
          Math.PI * 2
        );
        fctx.fill();
      }

      // Micro concrete speckles
      for (let s = 0; s < 5; s++) {
        const sx = x + 3 + hash2D(c * 7 + s, r, 101) * (ts - 6);
        const sy = y + 3 + hash2D(c, r * 7 + s, 211) * (ts - 6);
        const bright = hash2D(c + s, r + s, 307) > 0.55;
        fctx.fillStyle = bright ? 'rgba(175, 190, 205, 0.06)' : 'rgba(6, 8, 12, 0.24)';
        fctx.fillRect(sx, sy, 1.5, 1.5);
      }

      // Ambient occlusion gradients against adjacent walls/pillars
      const aoSize = 13;
      if (isSolidTile(map, c, r - 1)) {
        const g = fctx.createLinearGradient(x, y, x, y + aoSize);
        g.addColorStop(0, 'rgba(3, 5, 8, 0.62)');
        g.addColorStop(1, 'rgba(3, 5, 8, 0)');
        fctx.fillStyle = g;
        fctx.fillRect(x, y, ts, aoSize);
      }
      if (isSolidTile(map, c, r + 1)) {
        const g = fctx.createLinearGradient(x, y + ts, x, y + ts - aoSize);
        g.addColorStop(0, 'rgba(3, 5, 8, 0.54)');
        g.addColorStop(1, 'rgba(3, 5, 8, 0)');
        fctx.fillStyle = g;
        fctx.fillRect(x, y + ts - aoSize, ts, aoSize);
      }
      if (isSolidTile(map, c - 1, r)) {
        const g = fctx.createLinearGradient(x, y, x + aoSize, y);
        g.addColorStop(0, 'rgba(3, 5, 8, 0.6)');
        g.addColorStop(1, 'rgba(3, 5, 8, 0)');
        fctx.fillStyle = g;
        fctx.fillRect(x, y, aoSize, ts);
      }
      if (isSolidTile(map, c + 1, r)) {
        const g = fctx.createLinearGradient(x + ts, y, x + ts - aoSize, y);
        g.addColorStop(0, 'rgba(3, 5, 8, 0.52)');
        g.addColorStop(1, 'rgba(3, 5, 8, 0)');
        fctx.fillStyle = g;
        fctx.fillRect(x + ts - aoSize, y, aoSize, ts);
      }
    }
  }

  // 2. Floor Decals (cracks, stains, grates, scratches, debris)
  if (Array.isArray(map.decals)) {
    for (let i = 0; i < map.decals.length; i++) {
      drawDecal(fctx, map.decals[i]);
    }
  }

  // 3. Walls & Pillars Canvas (drawn over floor)
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = width;
  wallCanvas.height = height;
  const wctx = wallCanvas.getContext('2d');

  for (let r = 0; r < map.rows; r++) {
    for (let c = 0; c < map.cols; c++) {
      const cell = map.grid[r][c];
      if (cell === 0) continue;
      const x = c * ts;
      const y = r * ts;
      const h = hash2D(c, r, 509);

      if (cell === 1) {
        // Wall base fill (weathered structural concrete/steel)
        wctx.fillStyle = '#0d1117';
        wctx.fillRect(x, y, ts, ts);

        // Inner top-cap slightly darker architectural mass
        const capInset = 4;
        wctx.fillStyle = h > 0.5 ? '#090c11' : '#0b0e14';
        wctx.fillRect(x + capInset, y + capInset, ts - capInset * 2, ts - capInset * 2);

        // Exposed edges touching walkable floor get beveled metallic/concrete walls!
        const openN = !isSolidTile(map, c, r - 1);
        const openS = !isSolidTile(map, c, r + 1);
        const openW = !isSolidTile(map, c - 1, r);
        const openE = !isSolidTile(map, c + 1, r);

        const trim = 5;
        if (openS) {
          // Visible front concrete face
          const g = wctx.createLinearGradient(x, y + ts - 10, x, y + ts);
          g.addColorStop(0, '#2c3542');
          g.addColorStop(0.45, '#202731');
          g.addColorStop(1, '#12161d');
          wctx.fillStyle = g;
          wctx.fillRect(x, y + ts - 10, ts, 10);

          wctx.fillStyle = 'rgba(170, 195, 220, 0.16)';
          wctx.fillRect(x, y + ts - 10, ts, 1.2);
          wctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
          wctx.fillRect(x, y + ts - 1, ts, 1);
        }
        if (openN) {
          wctx.fillStyle = '#252d38';
          wctx.fillRect(x, y, ts, trim);
          wctx.fillStyle = 'rgba(180, 200, 225, 0.14)';
          wctx.fillRect(x, y, ts, 1.2);
        }
        if (openW) {
          wctx.fillStyle = '#222a34';
          wctx.fillRect(x, y, trim, ts);
          wctx.fillStyle = 'rgba(165, 188, 215, 0.13)';
          wctx.fillRect(x, y, 1.2, ts);
        }
        if (openE) {
          wctx.fillStyle = '#1d242e';
          wctx.fillRect(x + ts - trim, y, trim, ts);
          wctx.fillStyle = 'rgba(150, 175, 205, 0.11)';
          wctx.fillRect(x + ts - 1.2, y, 1.2, ts);
        }

        // Subtle panel seam / rivet detail on exposed wall tiles
        if (openN || openS || openW || openE) {
          wctx.strokeStyle = 'rgba(120, 140, 165, 0.07)';
          wctx.lineWidth = 1;
          wctx.strokeRect(x + 6.5, y + 6.5, ts - 13, ts - 13);
          if (h > 0.72) {
            wctx.fillStyle = 'rgba(155, 115, 70, 0.09)';
            wctx.fillRect(x + 8, y + ts - 9, ts - 16, 4);
          }
        }
      } else if (cell === 2) {
        // Industrial Pillar / Reinforced Crate
        const pad = 2;
        const bx = x + pad;
        const by = y + pad;
        const bs = ts - pad * 2;

        // Ground drop shadow
        wctx.fillStyle = 'rgba(2, 4, 7, 0.62)';
        wctx.fillRect(bx + 3, by + 4, bs, bs);

        // Outer steel frame
        wctx.fillStyle = '#28303b';
        wctx.fillRect(bx, by, bs, bs);

        // Bevel highlights
        wctx.strokeStyle = 'rgba(185, 205, 225, 0.18)';
        wctx.lineWidth = 1.2;
        wctx.strokeRect(bx + 0.6, by + 0.6, bs - 1.2, bs - 1.2);

        // Recessed inner face
        wctx.fillStyle = h > 0.5 ? '#1b222c' : '#221f1c';
        wctx.fillRect(bx + 5, by + 5, bs - 10, bs - 10);

        // Cross reinforcement struts
        wctx.strokeStyle = h > 0.5 ? '#333d4a' : '#3a332b';
        wctx.lineWidth = 2.4;
        wctx.beginPath();
        wctx.moveTo(bx + 6, by + 6);
        wctx.lineTo(bx + bs - 6, by + bs - 6);
        wctx.moveTo(bx + bs - 6, by + 6);
        wctx.lineTo(bx + 6, by + bs - 6);
        wctx.stroke();

        // Corner bolts
        wctx.fillStyle = '#536071';
        for (const sx of [bx + 3.2, bx + bs - 3.2]) {
          for (const sy of [by + 3.2, by + bs - 3.2]) {
            wctx.beginPath();
            wctx.arc(sx, sy, 1.3, 0, Math.PI * 2);
            wctx.fill();
          }
        }
      }
    }
  }

  return { mapRef: map, floorCanvas, wallCanvas };
}

function drawGroundArrows(ctx, arrows, viewLeft, viewTop, viewRight, viewBottom) {
  if (!Array.isArray(arrows) || arrows.length === 0) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < arrows.length; i++) {
    const a = arrows[i];
    if (a.x < viewLeft - 24 || a.x > viewRight + 24 || a.y < viewTop - 24 || a.y > viewBottom + 24) {
      continue;
    }

    const size = a.size || 13;
    const halfLen = size * 0.65;
    const headLen = size * 0.48;
    const headSpread = size * 0.36;
    const baseAlpha = clamp((a.alpha ?? 0.82) * 1.05, 0.58, 0.96);
    const seed = hash2D(Math.round(a.x), Math.round(a.y), i + 17);

    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle || 0);

    // Subtle scratched dark groove shadow beneath chalk
    ctx.strokeStyle = `rgba(4, 6, 9, ${baseAlpha * 0.68})`;
    ctx.lineWidth = 2.7;
    ctx.beginPath();
    ctx.moveTo(-halfLen + 0.7, 0.8);
    ctx.lineTo(halfLen + 0.7, 0.8);
    ctx.moveTo(halfLen - headLen + 0.7, -headSpread + 0.8);
    ctx.lineTo(halfLen + 0.7, 0.8);
    ctx.lineTo(halfLen - headLen + 0.7, headSpread + 0.8);
    ctx.stroke();

    // Primary eerie chalk / scratched ivory-amber stroke
    const isScratch = a.style === 'scratch';
    ctx.strokeStyle = isScratch
      ? `rgba(210, 206, 192, ${baseAlpha * 0.92})`
      : `rgba(232, 214, 168, ${baseAlpha})`;
    ctx.lineWidth = isScratch ? 1.55 : 1.9;
    ctx.beginPath();
    ctx.moveTo(-halfLen, (seed - 0.5) * 1.1);
    ctx.quadraticCurveTo(0, (0.5 - seed) * 1.3, halfLen, 0);
    ctx.moveTo(halfLen - headLen, -headSpread);
    ctx.lineTo(halfLen, 0);
    ctx.lineTo(halfLen - headLen, headSpread);
    ctx.stroke();

    // Second rough dry-chalk pass for hand-drawn horror authenticity
    ctx.strokeStyle = `rgba(246, 236, 208, ${baseAlpha * 0.42})`;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-halfLen * 0.82, -0.6);
    ctx.lineTo(halfLen * 0.92, 0.4);
    ctx.moveTo(halfLen - headLen * 0.95, -headSpread * 0.92);
    ctx.lineTo(halfLen - 0.3, 0.2);
    ctx.lineTo(halfLen - headLen * 0.9, headSpread * 0.95);
    ctx.stroke();

    // Tiny chalk dust flecks near arrow tip
    ctx.fillStyle = `rgba(235, 222, 185, ${baseAlpha * 0.5})`;
    ctx.fillRect(halfLen + 2.2, -0.8, 1.3, 1.3);
    ctx.fillRect(-halfLen * 0.3, 2.2, 1.1, 1.1);

    ctx.restore();
  }

  ctx.restore();
}

function drawBatteries(ctx, batteries, time, viewLeft, viewTop, viewRight, viewBottom) {
  if (!Array.isArray(batteries) || batteries.length === 0) return;

  for (let i = 0; i < batteries.length; i++) {
    const b = batteries[i];
    if (b.collected) continue;
    if (b.x < viewLeft - 24 || b.x > viewRight + 24 || b.y < viewTop - 24 || b.y > viewBottom + 24) {
      continue;
    }

    const phase = b.phase || i * 1.3;
    const pulse = 0.65 + 0.35 * Math.sin(time * 3.4 + phase);

    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(Math.sin(phase) * 0.35 - 0.25);

    // Subtle floor contact shadow
    ctx.fillStyle = 'rgba(2, 4, 7, 0.72)';
    ctx.beginPath();
    ctx.ellipse(1.5, 2.2, 9.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Faint electric amber-emerald floor sheen when lit
    const sheen = ctx.createRadialGradient(0, 0, 1, 0, 0, 15);
    sheen.addColorStop(0, `rgba(248, 200, 88, ${0.22 * pulse})`);
    sheen.addColorStop(0.55, `rgba(72, 232, 156, ${0.1 * pulse})`);
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();

    // Battery body (dark gunmetal housing)
    ctx.fillStyle = '#1b222b';
    ctx.strokeStyle = '#6a7a8e';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-8, -5, 14.5, 10, 2);
    ctx.fill();
    ctx.stroke();

    // Copper-amber top jacket band
    ctx.fillStyle = '#c97b32';
    ctx.fillRect(1.5, -4.3, 4.3, 8.6);

    // Metallic positive terminal nub
    ctx.fillStyle = '#e8c47a';
    ctx.fillRect(6.5, -2.5, 2.5, 5);

    // Glowing charge indicator bar
    ctx.fillStyle = `rgba(92, 245, 168, ${0.72 + 0.28 * pulse})`;
    ctx.fillRect(-5.8, -2.1, 5.5, 4.2);

    // Crisp specular edge highlight
    ctx.fillStyle = `rgba(255, 248, 220, ${0.42 + 0.35 * pulse})`;
    ctx.fillRect(-6.5, -4, 11, 1.1);

    ctx.restore();
  }
}

function drawExitDoor(ctx, exitDoor, time) {
  if (!exitDoor) return;

  const dw = Math.max(exitDoor.width || TILE_SIZE, 46);
  const leafH = Math.max(exitDoor.height || 14, 12);
  const orient = exitDoor.orientation || 'N';
  const pulse = 0.74 + 0.26 * Math.sin(time * 2.6);

  ctx.save();
  ctx.translate(exitDoor.x, exitDoor.y);

  // Local -Y is mounted against the wall; local +Y opens into the corridor floor
  let rot = 0;
  if (orient === 'N') rot = 0;
  else if (orient === 'S') rot = Math.PI;
  else if (orient === 'E') rot = Math.PI * 0.5;
  else if (orient === 'W') rot = -Math.PI * 0.5;
  ctx.rotate(rot);

  const threshY = leafH * 0.5;
  const threshH = 30;

  // Threshold hazard stripes extending into the open corridor floor
  ctx.save();
  ctx.beginPath();
  ctx.rect(-dw * 0.48, threshY, dw * 0.96, threshH);
  ctx.clip();

  ctx.fillStyle = 'rgba(20, 27, 34, 0.92)';
  ctx.fillRect(-dw * 0.48, threshY, dw * 0.96, threshH);

  ctx.fillStyle = 'rgba(218, 168, 46, 0.36)';
  for (let sx = -dw; sx < dw; sx += 11) {
    ctx.beginPath();
    ctx.moveTo(sx, threshY);
    ctx.lineTo(sx + 5.5, threshY);
    ctx.lineTo(sx - 4, threshY + threshH);
    ctx.lineTo(sx - 9.5, threshY + threshH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Subtle threshold border
  ctx.strokeStyle = 'rgba(90, 112, 125, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-dw * 0.48, threshY, dw * 0.96, threshH);

  // Heavy riveted steel blast bulkhead mounted flush along the wall
  ctx.fillStyle = '#253139';
  ctx.strokeStyle = '#627886';
  ctx.lineWidth = 1.6;
  ctx.fillRect(-dw * 0.5, -leafH * 0.5, dw, leafH);
  ctx.strokeRect(-dw * 0.5, -leafH * 0.5, dw, leafH);

  // Steel reinforcement ribs
  ctx.fillStyle = '#172027';
  ctx.fillRect(-dw * 0.43, -leafH * 0.5 + 3.2, dw * 0.86, 2.6);
  ctx.fillRect(-dw * 0.43, -leafH * 0.5 + 8.2, dw * 0.86, 2.6);

  // Corner & frame rivets
  ctx.fillStyle = '#85a0b0';
  for (let rx = -dw * 0.42; rx <= dw * 0.43; rx += dw * 0.21) {
    ctx.beginPath();
    ctx.arc(rx, -leafH * 0.5 + 2.2, 1.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eerie emerald light sliver leaking under the door seam onto the threshold
  const spill = ctx.createLinearGradient(0, threshY, 0, threshY + 28);
  spill.addColorStop(0, `rgba(68, 250, 174, ${0.72 * pulse})`);
  spill.addColorStop(0.38, `rgba(38, 198, 132, ${0.28 * pulse})`);
  spill.addColorStop(1, 'rgba(20, 110, 75, 0)');
  ctx.fillStyle = spill;
  ctx.fillRect(-dw * 0.45, threshY, dw * 0.9, 28);

  ctx.fillStyle = `rgba(175, 255, 222, ${0.92 * pulse})`;
  ctx.fillRect(-dw * 0.42, threshY - 1.2, dw * 0.84, 2.4);

  // Stenciled "ÇIKIŞ" marking upright-readable on the floor threshold
  ctx.save();
  ctx.translate(0, threshY + 15);
  ctx.rotate(-rot);
  ctx.font = 'bold 10px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
  ctx.fillText('ÇIKIŞ', 0.9, 0.9);
  ctx.fillStyle = `rgba(148, 252, 202, ${0.82 + 0.18 * pulse})`;
  ctx.fillText('ÇIKIŞ', 0, 0);
  ctx.restore();

  ctx.restore();
}

function drawPlayer(ctx, player, flashlight) {
  if (!player) return;

  const walk = player.walkPhase || 0;
  const stride = player.moving ? Math.sin(walk) * (player.sprinting ? 4.4 : 2.8) : 0;
  const sway = player.moving ? Math.cos(walk) * (player.sprinting ? 1.5 : 0.8) : 0;
  const lightOn = Boolean(flashlight && flashlight.on && (flashlight.intensity || 0) * (flashlight.flicker ?? 1) > 0.01);

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle || 0);

  // Ground shadow
  ctx.fillStyle = 'rgba(2, 4, 7, 0.65)';
  ctx.beginPath();
  ctx.ellipse(-1, 2, PLAYER_RADIUS * 1.05, PLAYER_RADIUS * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated boots peeking subtly when moving
  if (player.moving) {
    ctx.fillStyle = '#14171c';
    ctx.beginPath();
    ctx.ellipse(stride, -5.5, 4.2, 2.6, 0, 0, Math.PI * 2);
    ctx.ellipse(-stride, 5.5, 4.2, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Arms reaching forward to hold the flashlight
  ctx.strokeStyle = '#2d3740';
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  // Left support arm
  ctx.moveTo(1, -8.5 + sway * 0.35);
  ctx.quadraticCurveTo(8, -7.5, 12.5, -1.5);
  // Right flashlight arm
  ctx.moveTo(1, 8.5 + sway * 0.35);
  ctx.quadraticCurveTo(8.5, 7.5, 13.5, 2.2);
  ctx.stroke();

  // Hands gripping the tactical flashlight
  ctx.fillStyle = '#b99b84';
  ctx.beginPath();
  ctx.arc(12.2, -0.8, 2.4, 0, Math.PI * 2);
  ctx.arc(13.4, 2.1, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Tactical Metallic Flashlight
  ctx.fillStyle = '#3b444f';
  ctx.fillRect(9.5, 0.3, 9.2, 3.6);
  ctx.fillStyle = '#5c6a7a';
  ctx.fillRect(16.6, -0.3, 3.1, 4.8);
  if (lightOn) {
    ctx.fillStyle = '#f5f8ff';
    ctx.fillRect(19.2, 0.2, 1.5, 3.8);
  }

  // Shoulders / dark survival jacket torso
  ctx.fillStyle = '#252f38';
  ctx.strokeStyle = '#11161c';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(-1.2, sway * 0.25, 7.8, 11.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Jacket collar & subtle shoulder straps
  ctx.strokeStyle = '#3f4c59';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(-1, sway * 0.25, 6.2, -1.1, 1.1);
  ctx.stroke();

  // Small dark backpack on back
  ctx.fillStyle = '#1a2026';
  ctx.strokeStyle = '#343e49';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-10.5, -6.5 + sway * 0.2, 5.2, 13, 2);
  ctx.fill();
  ctx.stroke();

  // Survivor head (top-down)
  ctx.fillStyle = '#2a221f';
  ctx.strokeStyle = '#110e0d';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0.8, sway * 0.15, 6.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle hair texture & dim front rim light from flashlight bounce
  ctx.fillStyle = '#3c312c';
  ctx.beginPath();
  ctx.arc(1.8, sway * 0.15 - 1.1, 3.6, -Math.PI * 0.65, Math.PI * 0.55);
  ctx.fill();

  if (lightOn) {
    ctx.strokeStyle = 'rgba(215, 232, 250, 0.34)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(1.2, sway * 0.15, 5.8, -0.85, 0.85);
    ctx.stroke();
  }

  ctx.restore();
}

function buildFlashlightPath(ctx, player, polygon, offsetX, offsetY) {
  if (!Array.isArray(polygon) || polygon.length < 2) return false;
  ctx.beginPath();
  ctx.moveTo(player.x - offsetX, player.y - offsetY);
  for (let i = 0; i < polygon.length; i++) {
    ctx.lineTo(polygon[i].x - offsetX, polygon[i].y - offsetY);
  }
  ctx.closePath();
  return true;
}

function updateAndDrawDustMotes(ctx, renderer, player, flashlight, effIntensity, dt, time) {
  const pool = renderer.dustPool;
  const maxR = Math.max(80, flashlight.range || FLASHLIGHT_RANGE);
  const halfAngle = Math.max(0.05, flashlight.halfAngle || FLASHLIGHT_HALF_ANGLE_MAX);
  const beamAngle = player.angle || 0;
  const wrapHalf = Math.max(220, maxR + 45);
  const cx = player.x;
  const cy = player.y;

  const widthRatio = clamp(
    (halfAngle - FLASHLIGHT_HALF_ANGLE_MIN) /
      Math.max(0.001, FLASHLIGHT_HALF_ANGLE_MAX - FLASHLIGHT_HALF_ANGLE_MIN),
    0,
    1
  );
  const rCol = Math.round(lerp(244, 224, widthRatio));
  const gCol = Math.round(lerp(212, 236, widthRatio));
  const bCol = Math.round(lerp(168, 250, widthRatio));

  ctx.save();
  for (let i = 0; i < pool.length; i++) {
    const p = pool[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Keep particles clustered around player in world space seamlessly
    if (p.x < cx - wrapHalf) p.x += wrapHalf * 2;
    else if (p.x > cx + wrapHalf) p.x -= wrapHalf * 2;
    if (p.y < cy - wrapHalf) p.y += wrapHalf * 2;
    else if (p.y > cy + wrapHalf) p.y -= wrapHalf * 2;

    const dx = p.x - cx;
    const dy = p.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR || dist < 14) continue;

    const angDiff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - beamAngle));
    if (angDiff > halfAngle * 1.04) continue;

    const radialFalloff = Math.pow(1 - dist / maxR, 1.15);
    const angularFalloff = clamp(1 - Math.pow(angDiff / Math.max(0.04, halfAngle), 2.2) * 0.72, 0.18, 1);
    const twinkle = 0.55 + 0.45 * Math.sin(time * 2.2 + p.phase);
    const alpha = p.alpha * radialFalloff * angularFalloff * twinkle * effIntensity * 0.56;
    if (alpha <= 0.015) continue;

    ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawScreenPostEffects(ctx, renderer, state, viewW, viewH, time) {
  const proximity = clamp(state.proximity || 0, 0, 1);
  const status = state.status || 'playing';
  const deathProgress = clamp(state.deathProgress || 0, 0, 1);
  const pickupFlash = clamp(state.pickupFlash || 0, 0, 1);

  // 1. Subtle atmospheric corner vignette
  const baseVig = ctx.createRadialGradient(
    viewW * 0.5,
    viewH * 0.5,
    Math.min(viewW, viewH) * 0.24,
    viewW * 0.5,
    viewH * 0.5,
    Math.hypot(viewW, viewH) * 0.56
  );
  baseVig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  baseVig.addColorStop(0.68, 'rgba(0, 2, 5, 0.28)');
  baseVig.addColorStop(1, 'rgba(0, 0, 2, 0.72)');
  ctx.fillStyle = baseVig;
  ctx.fillRect(0, 0, viewW, viewH);

  // 2. Animated gritty film grain
  if (renderer.grainCanvas) {
    if (time - renderer.lastGrainShift > 0.045 || time < renderer.lastGrainShift) {
      renderer.lastGrainShift = time;
      renderer.grainOffsetX = -Math.floor(Math.random() * 140);
      renderer.grainOffsetY = -Math.floor(Math.random() * 140);
    }
    ctx.save();
    ctx.globalAlpha = 0.045 + proximity * 0.03;
    const pat = renderer.grainPattern || (renderer.grainPattern = ctx.createPattern(renderer.grainCanvas, 'repeat'));
    if (pat) {
      ctx.translate(renderer.grainOffsetX, renderer.grainOffsetY);
      ctx.fillStyle = pat;
      ctx.fillRect(-renderer.grainOffsetX, -renderer.grainOffsetY, viewW, viewH);
    }
    ctx.restore();
  }

  // 3. Pulsing crimson heartbeat edges when monster approaches
  if (proximity > 0.06 && (status === 'playing' || status === 'dying')) {
    const bpmHz = 1.05 + proximity * 1.95;
    const cycle = (time * bpmHz) % 1;
    const lub = Math.exp(-Math.pow((cycle - 0.12) / 0.055, 2));
    const dub = 0.72 * Math.exp(-Math.pow((cycle - 0.29) / 0.06, 2));
    const beat = Math.max(lub, dub);

    const pulseAlpha = clamp(proximity * (0.24 + 0.36 * beat), 0, 0.65);
    const heartVig = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.5,
      Math.min(viewW, viewH) * (0.34 - proximity * 0.12),
      viewW * 0.5,
      viewH * 0.5,
      Math.hypot(viewW, viewH) * 0.54
    );
    heartVig.addColorStop(0, 'rgba(120, 0, 12, 0)');
    heartVig.addColorStop(0.65, `rgba(118, 6, 16, ${(pulseAlpha * 0.45).toFixed(3)})`);
    heartVig.addColorStop(1, `rgba(165, 8, 22, ${pulseAlpha.toFixed(3)})`);
    ctx.fillStyle = heartVig;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // 4. Battery pickup subtle edge flash
  if (pickupFlash > 0.01) {
    const pGrad = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.5,
      Math.min(viewW, viewH) * 0.3,
      viewW * 0.5,
      viewH * 0.5,
      Math.hypot(viewW, viewH) * 0.56
    );
    pGrad.addColorStop(0, 'rgba(240, 200, 95, 0)');
    pGrad.addColorStop(0.75, `rgba(110, 235, 175, ${(pickupFlash * 0.14).toFixed(3)})`);
    pGrad.addColorStop(1, `rgba(248, 205, 96, ${(pickupFlash * 0.34).toFixed(3)})`);
    ctx.fillStyle = pGrad;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // 5. Dramatic monster claw slash & crimson-black kill overlay during 'dying'
  if (status === 'dying') {
    // Brief blinding crimson shock flash at the start of the slash
    if (deathProgress < 0.24) {
      const flash = Math.sin((deathProgress / 0.24) * Math.PI);
      ctx.fillStyle = `rgba(195, 18, 28, ${(flash * 0.42).toFixed(3)})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // Sweeping 4-claw diagonal screen tear
    const slashT = clamp((deathProgress - 0.03) / 0.36, 0, 1);
    const slashFade = clamp(1 - Math.max(0, deathProgress - 0.45) / 0.55, 0, 1);
    if (slashT > 0 && slashFade > 0.01) {
      ctx.save();
      ctx.lineCap = 'round';
      const clawOffsets = [-56, -18, 20, 58];
      for (let i = 0; i < clawOffsets.length; i++) {
        const off = clawOffsets[i];
        const x0 = viewW * 0.14 + off * 0.65;
        const y0 = viewH * 0.12 + off * 0.85;
        const x1 = lerp(x0, viewW * 0.88 + off * 0.45, slashT);
        const y1 = lerp(y0, viewH * 0.84 + off * 0.75, slashT);

        // Dark blood tear aura
        ctx.strokeStyle = `rgba(155, 6, 18, ${(0.82 * slashFade).toFixed(3)})`;
        ctx.lineWidth = 18 - i * 1.4;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo((x0 + x1) * 0.5 + 24, (y0 + y1) * 0.5 - 26, x1, y1);
        ctx.stroke();

        // Sharp pale-crimson claw core
        ctx.strokeStyle = `rgba(255, 210, 210, ${(0.88 * slashFade).toFixed(3)})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo((x0 + x1) * 0.5 + 24, (y0 + y1) * 0.5 - 26, x1, y1);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Suffocating darkness closing in
    const darkAlpha = clamp(Math.pow(deathProgress, 1.35) * 0.88, 0, 0.9);
    const killVig = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.5,
      Math.min(viewW, viewH) * (0.28 * (1 - deathProgress * 0.7)),
      viewW * 0.5,
      viewH * 0.5,
      Math.hypot(viewW, viewH) * 0.55
    );
    killVig.addColorStop(0, `rgba(38, 0, 6, ${(darkAlpha * 0.55).toFixed(3)})`);
    killVig.addColorStop(1, `rgba(6, 0, 2, ${darkAlpha.toFixed(3)})`);
    ctx.fillStyle = killVig;
    ctx.fillRect(0, 0, viewW, viewH);
  } else if (status === 'gameover') {
    ctx.fillStyle = 'rgba(14, 2, 4, 0.56)';
    ctx.fillRect(0, 0, viewW, viewH);
  } else if (status === 'victory') {
    const vicGrad = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.5,
      Math.min(viewW, viewH) * 0.12,
      viewW * 0.5,
      viewH * 0.5,
      Math.hypot(viewW, viewH) * 0.62
    );
    vicGrad.addColorStop(0, 'rgba(38, 178, 126, 0.14)');
    vicGrad.addColorStop(1, 'rgba(4, 14, 12, 0.58)');
    ctx.fillStyle = vicGrad;
    ctx.fillRect(0, 0, viewW, viewH);
  } else if (status === 'title') {
    ctx.fillStyle = 'rgba(2, 4, 8, 0.36)';
    ctx.fillRect(0, 0, viewW, viewH);
  }
}

function ensureCanvasSize(renderer) {
  const { canvas, darkCanvas } = renderer;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = Math.max(1, Math.floor(canvas.clientWidth || window.innerWidth || 1280));
  const cssH = Math.max(1, Math.floor(canvas.clientHeight || window.innerHeight || 720));
  const targetW = Math.floor(cssW * dpr);
  const targetH = Math.floor(cssH * dpr);

  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  if (darkCanvas.width !== cssW || darkCanvas.height !== cssH) {
    darkCanvas.width = cssW;
    darkCanvas.height = cssH;
  }

  renderer.viewW = cssW;
  renderer.viewH = cssH;
  renderer.dpr = dpr;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const darkCanvas = document.createElement('canvas');
  const darkCtx = darkCanvas.getContext('2d');

  const renderer = {
    canvas,
    ctx,
    darkCanvas,
    darkCtx,
    viewW: 1280,
    viewH: 720,
    dpr: 1,
    mapCache: null,
    grainCanvas: createGrainCanvas(),
    grainPattern: null,
    lastGrainShift: 0,
    grainOffsetX: 0,
    grainOffsetY: 0,
    dustPool: createDustPool(84),
    lastRenderTime: null,
  };

  ensureCanvasSize(renderer);
  return renderer;
}

export function renderGame(renderer, state, time = 0) {
  if (!renderer || !renderer.ctx || !state) return;

  ensureCanvasSize(renderer);

  const { ctx, darkCanvas, darkCtx, viewW, viewH, dpr } = renderer;
  const t = typeof time === 'number' && Number.isFinite(time) ? time : 0;
  const dt = renderer.lastRenderTime === null ? 0.016 : clamp(t - renderer.lastRenderTime, 0, 0.05);
  renderer.lastRenderTime = t;

  const { map, player, monster, flashlight, camera } = state;

  // Rebuild static map textures only when a new map instance is provided
  if (map && (!renderer.mapCache || renderer.mapCache.mapRef !== map)) {
    renderer.mapCache = buildMapCache(map);
  }

  // Camera origin (top-left world coordinate visible on screen)
  const camCenterX = (camera ? camera.x : player ? player.x : 0) + (camera ? camera.shakeX || 0 : 0);
  const camCenterY = (camera ? camera.y : player ? player.y : 0) + (camera ? camera.shakeY || 0 : 0);
  const camLeft = camCenterX - viewW * 0.5;
  const camTop = camCenterY - viewH * 0.5;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Clear full viewport with pitch-dark void
  ctx.fillStyle = '#030508';
  ctx.fillRect(0, 0, viewW, viewH);

  // === 1. LIT WORLD PASS (revealed selectively by darkness mask) ===
  ctx.save();
  ctx.translate(-camLeft, -camTop);

  if (renderer.mapCache) {
    // Draw baked concrete floor & decals
    ctx.drawImage(renderer.mapCache.floorCanvas, 0, 0);
  }

  if (map) {
    // Tiny ground-drawn chalk/scratched directional arrows (hidden in darkness until beam sweeps over!)
    drawGroundArrows(ctx, map.arrows, camLeft, camTop, camLeft + viewW, camTop + viewH);

    // Collectible battery packs
    drawBatteries(ctx, map.batteries, t, camLeft, camTop, camLeft + viewW, camTop + viewH);
  }

  if (renderer.mapCache) {
    // Draw beveled walls & pillars on top of floor/decals
    ctx.drawImage(renderer.mapCache.wallCanvas, 0, 0);
  }

  if (map) {
    // Heavy steel exit bulkhead & hazard threshold (drawn over wall edge so rivets/light slit stay crisp)
    drawExitDoor(ctx, map.exitDoor, t);
  }

  // Monster body & detailed limbs (lit layer, under darkness)
  if (monster) {
    renderMonsterBody(ctx, monster, t);
    renderMonsterArmsAndHands(ctx, monster, player, t, false);
  }

  // Top-down survivor player holding flashlight
  if (player) {
    drawPlayer(ctx, player, flashlight);
  }

  ctx.restore();

  // === 2. OPPRESSIVE DARKNESS + DYNAMIC BATTERY-SCALED RAYCASTED FLASHLIGHT COMPOSITE ===
  const intensity = flashlight ? clamp(flashlight.intensity ?? 1, 0, 1) : 0;
  const flicker = flashlight ? clamp(flashlight.flicker ?? 1, 0, 1) : 1;
  const effLight = flashlight && flashlight.on ? intensity * flicker : 0;
  const beamHalfAngle = clamp(
    flashlight && typeof flashlight.halfAngle === 'number'
      ? flashlight.halfAngle
      : FLASHLIGHT_HALF_ANGLE_MAX,
    FLASHLIGHT_HALF_ANGLE_MIN * 0.8,
    Math.PI * 0.45
  );
  const beamBaseRange = Math.max(
    FLASHLIGHT_RANGE_MIN * 0.75,
    flashlight && typeof flashlight.range === 'number' ? flashlight.range : FLASHLIGHT_RANGE
  );
  const beamRange = beamBaseRange * (0.9 + 0.1 * effLight);
  const widthRatio = clamp(
    (beamHalfAngle - FLASHLIGHT_HALF_ANGLE_MIN) /
      Math.max(0.001, FLASHLIGHT_HALF_ANGLE_MAX - FLASHLIGHT_HALF_ANGLE_MIN),
    0,
    1
  );
  const isLowBattery =
    widthRatio < 0.34 || intensity < 0.99 || intensity <= FLASHLIGHT_LOW_THRESHOLD / 100 || flicker < 0.9;

  darkCtx.save();
  darkCtx.setTransform(1, 0, 0, 1, 0, 0);
  darkCtx.globalCompositeOperation = 'source-over';
  darkCtx.clearRect(0, 0, viewW, viewH);

  // Near-total pitch darkness across the entire facility
  darkCtx.fillStyle = effLight > 0.01 ? 'rgba(2, 3, 6, 0.986)' : 'rgba(1, 2, 4, 0.994)';
  darkCtx.fillRect(0, 0, viewW, viewH);

  if (player) {
    const px = player.x - camLeft;
    const py = player.y - camTop;

    // A) Dynamic raycasted flashlight beam cutout (strictly wall-clipped, soft optical penumbra edges!)
    if (effLight > 0.01 && flashlight && Array.isArray(flashlight.polygon) && flashlight.polygon.length >= 2) {
      darkCtx.save();
      buildFlashlightPath(darkCtx, player, flashlight.polygon, camLeft, camTop);
      darkCtx.clip();

      darkCtx.globalCompositeOperation = 'destination-out';
      const beamGrad = darkCtx.createRadialGradient(px, py, 6, px, py, beamRange);
      beamGrad.addColorStop(0, `rgba(0, 0, 0, ${(0.99 * effLight).toFixed(3)})`);
      beamGrad.addColorStop(0.4, `rgba(0, 0, 0, ${(0.955 * effLight).toFixed(3)})`);
      beamGrad.addColorStop(0.7, `rgba(0, 0, 0, ${(0.64 * effLight).toFixed(3)})`);
      beamGrad.addColorStop(0.9, `rgba(0, 0, 0, ${(0.20 * effLight).toFixed(3)})`);
      beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      darkCtx.fillStyle = beamGrad;
      darkCtx.fillRect(px - beamRange - 4, py - beamRange - 4, beamRange * 2 + 8, beamRange * 2 + 8);

      // Soft polar angular penumbra along the outer 24% of the cone edges (scales cleanly with beamHalfAngle)
      if (typeof darkCtx.createConicGradient === 'function') {
        const span = clamp((beamHalfAngle * 2) / (Math.PI * 2), 0.005, 0.95);
        const edgeDark = lerp(0.56, 0.70, widthRatio);
        const startAng = (player.angle || 0) - beamHalfAngle;
        darkCtx.globalCompositeOperation = 'source-over';
        const conicGrad = darkCtx.createConicGradient(startAng, px, py);
        conicGrad.addColorStop(0, `rgba(2, 3, 6, ${edgeDark.toFixed(3)})`);
        conicGrad.addColorStop(span * 0.12, `rgba(2, 3, 6, ${(edgeDark * 0.42).toFixed(3)})`);
        conicGrad.addColorStop(span * 0.24, 'rgba(2, 3, 6, 0)');
        conicGrad.addColorStop(span * 0.76, 'rgba(2, 3, 6, 0)');
        conicGrad.addColorStop(span * 0.88, `rgba(2, 3, 6, ${(edgeDark * 0.42).toFixed(3)})`);
        conicGrad.addColorStop(span, `rgba(2, 3, 6, ${edgeDark.toFixed(3)})`);
        if (span + 0.002 < 1) {
          conicGrad.addColorStop(span + 0.002, `rgba(2, 3, 6, ${edgeDark.toFixed(3)})`);
        }
        darkCtx.fillStyle = conicGrad;
        darkCtx.fillRect(px - beamRange - 4, py - beamRange - 4, beamRange * 2 + 8, beamRange * 2 + 8);
      }

      darkCtx.restore();
    }

    // B) Tiny dim personal aura around the survivor (~30px radius, claustrophobic, always clear of edge feather)
    darkCtx.globalCompositeOperation = 'destination-out';
    const auraR = 30;
    const auraGrad = darkCtx.createRadialGradient(px, py, 5, px, py, auraR);
    auraGrad.addColorStop(0, 'rgba(0, 0, 0, 0.76)');
    auraGrad.addColorStop(0.58, 'rgba(0, 0, 0, 0.34)');
    auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    darkCtx.fillStyle = auraGrad;
    darkCtx.beginPath();
    darkCtx.arc(px, py, auraR, 0, Math.PI * 2);
    darkCtx.fill();
  } else {
    darkCtx.globalCompositeOperation = 'destination-out';
  }

  // C) Faint eerie emerald sliver leaking under the exit door when within ~260px
  let exitDist = Infinity;
  if (map && map.exitDoor && player) {
    exitDist = Math.hypot(map.exitDoor.x - player.x, map.exitDoor.y - player.y);
    if (exitDist < 285) {
      const prox = clamp(1 - exitDist / 285, 0, 1);
      const ex = map.exitDoor.x - camLeft;
      const ey = map.exitDoor.y - camTop;
      const slitR = 24 + prox * 28;
      const slitGrad = darkCtx.createRadialGradient(ex, ey, 2, ex, ey, slitR);
      slitGrad.addColorStop(0, `rgba(0, 0, 0, ${(0.52 * prox).toFixed(3)})`);
      slitGrad.addColorStop(0.55, `rgba(0, 0, 0, ${(0.18 * prox).toFixed(3)})`);
      slitGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      darkCtx.fillStyle = slitGrad;
      darkCtx.beginPath();
      darkCtx.arc(ex, ey, slitR, 0, Math.PI * 2);
      darkCtx.fill();
    }
  }

  darkCtx.restore();

  // Composite darkness layer onto viewport
  ctx.drawImage(darkCanvas, 0, 0, viewW, viewH);

  // === 3. VOLUMETRIC BEAM TINT, DUST MOTES & EXIT EMERALD GLOW (OVER DARKNESS) ===
  ctx.save();
  ctx.translate(-camLeft, -camTop);

  if (player && effLight > 0.01 && flashlight && Array.isArray(flashlight.polygon) && flashlight.polygon.length >= 2) {
    ctx.save();
    buildFlashlightPath(ctx, player, flashlight.polygon, 0, 0);
    ctx.clip();

    // Smoothly blend volumetric beam tint from cool tactical white (full battery) to dim warm tungsten (low battery)
    const warmMix = isLowBattery ? clamp(1 - widthRatio * 1.4, 0.35, 1) : (1 - widthRatio) * 0.45;
    const r0 = Math.round(lerp(218, 245, warmMix));
    const g0 = Math.round(lerp(236, 196, warmMix));
    const b0 = Math.round(lerp(254, 122, warmMix));
    const r1 = Math.round(lerp(164, 200, warmMix));
    const g1 = Math.round(lerp(198, 152, warmMix));
    const b1 = Math.round(lerp(230, 88, warmMix));

    ctx.globalCompositeOperation = 'lighter';

    // Outer volumetric cone haze across full raycasted beam
    const volGrad = ctx.createRadialGradient(player.x, player.y, 6, player.x, player.y, beamRange);
    volGrad.addColorStop(0, `rgba(${r0}, ${g0}, ${b0}, ${(0.115 * effLight).toFixed(3)})`);
    volGrad.addColorStop(0.5, `rgba(${r1}, ${g1}, ${b1}, ${(0.048 * effLight).toFixed(3)})`);
    volGrad.addColorStop(1, `rgba(${r1}, ${g1}, ${b1}, 0)`);
    ctx.fillStyle = volGrad;
    ctx.fillRect(camLeft, camTop, viewW, viewH);

    // Focused inner optical core beam (scales directly with beamHalfAngle & beamRange)
    const coreHalfAngle = beamHalfAngle * 0.56;
    const coreRange = beamRange * 0.92;
    const aim = player.angle || 0;
    const coreGrad = ctx.createRadialGradient(player.x, player.y, 8, player.x, player.y, coreRange);
    coreGrad.addColorStop(0, `rgba(${r0}, ${g0}, ${b0}, ${((0.085 + 0.03 * widthRatio) * effLight).toFixed(3)})`);
    coreGrad.addColorStop(0.45, `rgba(${r0}, ${g0}, ${b0}, ${(0.036 * effLight).toFixed(3)})`);
    coreGrad.addColorStop(1, `rgba(${r1}, ${g1}, ${b1}, 0)`);
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.arc(player.x, player.y, coreRange, aim - coreHalfAngle, aim + coreHalfAngle);
    ctx.closePath();
    ctx.fill();

    // Crisp tactical flashlight lens emitter flare right at the bulb tip
    const tipX = player.x + Math.cos(aim) * 18;
    const tipY = player.y + Math.sin(aim) * 18;
    const flareR = lerp(16, 26, widthRatio);
    const flareGrad = ctx.createRadialGradient(tipX, tipY, 1, tipX, tipY, flareR);
    flareGrad.addColorStop(0, `rgba(${r0}, ${g0}, ${b0}, ${(0.24 * effLight).toFixed(3)})`);
    flareGrad.addColorStop(0.5, `rgba(${r1}, ${g1}, ${b1}, ${(0.075 * effLight).toFixed(3)})`);
    flareGrad.addColorStop(1, `rgba(${r1}, ${g1}, ${b1}, 0)`);
    ctx.fillStyle = flareGrad;
    ctx.beginPath();
    ctx.arc(tipX, tipY, flareR, 0, Math.PI * 2);
    ctx.fill();

    // Floating dust motes drifting inside the dynamic beam cone
    updateAndDrawDustMotes(ctx, renderer, player, flashlight, effLight, dt, t);

    ctx.restore();
  }

  // Faint eerie emerald light glow peeking from under the exit door in darkness
  if (map && map.exitDoor && exitDist < 285) {
    const prox = clamp(1 - exitDist / 285, 0, 1);
    const pulse = 0.72 + 0.28 * Math.sin(t * 2.6);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glowR = 26 + prox * 26;
    const g = ctx.createRadialGradient(
      map.exitDoor.x,
      map.exitDoor.y,
      2,
      map.exitDoor.x,
      map.exitDoor.y,
      glowR
    );
    g.addColorStop(0, `rgba(72, 245, 170, ${(0.34 * prox * pulse).toFixed(3)})`);
    g.addColorStop(0.5, `rgba(26, 170, 110, ${(0.13 * prox * pulse).toFixed(3)})`);
    g.addColorStop(1, 'rgba(10, 80, 50, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(map.exitDoor.x, map.exitDoor.y, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // === 4. MONSTER LONG CLAWED ARMS EMERGING OUT OF THE DARKNESS ===
  if (monster) {
    renderMonsterArmsAndHands(ctx, monster, player, t, true);
  }

  ctx.restore();

  // === 5. SCREEN-SPACE HORROR POST-PROCESSING ===
  drawScreenPostEffects(ctx, renderer, state, viewW, viewH, t);

  ctx.restore();
}
