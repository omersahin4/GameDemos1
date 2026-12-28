import { TILE_SIZE } from './constants.js';

// 38 x 28 abandoned underground horror facility blueprint (spacious 2-3+ tile wide corridors, zero 1-tile bottlenecks)
// '#' = wall (1), 'P' = pillar/crate obstacle (2), '.' = floor (0)
// 'S' = player spawn, 'M' = monster spawn, 'E' = exit airlock door, 'B' = battery pickup
const FACILITY_BLUEPRINT = [
  '######################################',
  '#..........#..............#.......E..#',
  '#.B........#..B...........#..........#',
  '#....................................#',
  '#.....##........###...P..............#',
  '#.....##...#....###.......#..###.....#',
  '#..........#..............#..###.....#',
  '#..........#............B.#.B........#',
  '#..........#..............#..........#',
  '##...################...#######...####',
  '#..........#.B............#..........#',
  '#.........................#.......B..#',
  '#.B.##..........P.........#..M.......#',
  '#...##...............P........P......#',
  '#..........#.........................#',
  '#..........#.....B........#..........#',
  '#..........#..............#..........#',
  '##...##########...#############...####',
  '#..........#..............#..........#',
  '#..........#........B.....#.B........#',
  '#.........................#..........#',
  '#.....P...................#...###....#',
  '#..............#####......#...###....#',
  '#..........#...#####......#..........#',
  '#..S.......#.........................#',
  '#..........#.B.....................B.#',
  '#..........#.........................#',
  '######################################',
];

// Secondary corridor junctions for supplementary exit-guiding arrows
const EXTRA_ARROW_JUNCTIONS = [
  { col: 3, row: 17 },
  { col: 3, row: 9 },
  { col: 7, row: 3 },
  { col: 11, row: 3 },
  { col: 15, row: 2 },
  { col: 21, row: 7 },
  { col: 26, row: 3 },
  { col: 8, row: 12 },
  { col: 11, row: 12 },
  { col: 17, row: 11 },
  { col: 20, row: 9 },
  { col: 26, row: 13 },
  { col: 32, row: 9 },
  { col: 32, row: 17 },
  { col: 11, row: 21 },
  { col: 17, row: 17 },
  { col: 22, row: 20 },
  { col: 25, row: 25 },
  { col: 34, row: 20 },
  { col: 34, row: 14 },
  { col: 34, row: 6 },
];

// Deterministic PRNG (Mulberry32) so decals, arrows, and battery phases are stable
function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tileCenter(col, row, tileSize = TILE_SIZE) {
  return {
    x: (col + 0.5) * tileSize,
    y: (row + 0.5) * tileSize,
  };
}

export function isWallAtTile(map, col, row) {
  if (col < 0 || row < 0 || col >= map.cols || row >= map.rows) {
    return true;
  }
  return map.grid[row][col] !== 0;
}

export function isSolidAtWorld(map, x, y) {
  const col = Math.floor(x / map.tileSize);
  const row = Math.floor(y / map.tileSize);
  return isWallAtTile(map, col, row);
}

/**
 * Smooth circle vs tile-grid collision resolution with closest-contact sorting
 * so entities slide cleanly along straight walls and never snag on tile seams.
 */
export function resolveCircleCollision(map, x, y, radius) {
  const ts = map.tileSize;
  let cx = x;
  let cy = y;
  let collided = false;
  const rSq = radius * radius;

  // Two passes stabilize concave corners where two solid walls meet
  for (let pass = 0; pass < 2; pass++) {
    const minCol = Math.floor((cx - radius) / ts) - 1;
    const maxCol = Math.floor((cx + radius) / ts) + 1;
    const minRow = Math.floor((cy - radius) / ts) - 1;
    const maxRow = Math.floor((cy + radius) / ts) + 1;

    const candidates = [];
    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        if (!isWallAtTile(map, col, row)) continue;
        const left = col * ts;
        const top = row * ts;
        const nearestX = Math.max(left, Math.min(cx, left + ts));
        const nearestY = Math.max(top, Math.min(cy, top + ts));
        const dx = cx - nearestX;
        const dy = cy - nearestY;
        const distSq = dx * dx + dy * dy;
        if (distSq < rSq) {
          candidates.push({ col, row, left, top, distSq });
        }
      }
    }

    if (candidates.length === 0) break;

    // Resolve closest flat-face contacts before adjacent corners to avoid seam snagging
    candidates.sort((a, b) => a.distSq - b.distSq);

    for (let i = 0; i < candidates.length; i++) {
      const { left, top } = candidates[i];
      const right = left + ts;
      const bottom = top + ts;
      const nearestX = Math.max(left, Math.min(cx, right));
      const nearestY = Math.max(top, Math.min(cy, bottom));
      const dx = cx - nearestX;
      const dy = cy - nearestY;
      const distSq = dx * dx + dy * dy;

      if (distSq >= rSq) continue;

      collided = true;
      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        cx += (dx / dist) * push;
        cy += (dy / dist) * push;
      } else {
        // Circle center is inside the solid tile; push out through nearest edge
        const penLeft = cx - left;
        const penRight = right - cx;
        const penTop = cy - top;
        const penBottom = bottom - cy;
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft) cx = left - radius;
        else if (minPen === penRight) cx = right + radius;
        else if (minPen === penTop) cy = top - radius;
        else cy = bottom + radius;
      }
    }
  }

  return { x: cx, y: cy, collided };
}

/**
 * Exact 2D Grid DDA raycast against solid tiles (walls & pillars).
 * Prevents diagonal corner light leaks and returns exact surface intersection.
 */
export function castRay(map, ox, oy, angle, maxDist) {
  const ts = map.tileSize;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);

  if (maxDist <= 0) {
    return { x: ox, y: oy, dist: 0, hit: isSolidAtWorld(map, ox, oy) };
  }

  let col = Math.floor(ox / ts);
  let row = Math.floor(oy / ts);

  if (isWallAtTile(map, col, row)) {
    return { x: ox, y: oy, dist: 0, hit: true };
  }

  const stepX = dx >= 0 ? 1 : -1;
  const stepY = dy >= 0 ? 1 : -1;

  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);

  const tDeltaX = absDx > 1e-10 ? ts / absDx : Infinity;
  const tDeltaY = absDy > 1e-10 ? ts / absDy : Infinity;

  const nextBoundaryX = dx >= 0 ? (col + 1) * ts : col * ts;
  const nextBoundaryY = dy >= 0 ? (row + 1) * ts : row * ts;

  let tMaxX = absDx > 1e-10 ? Math.max(0, (nextBoundaryX - ox) / dx) : Infinity;
  let tMaxY = absDy > 1e-10 ? Math.max(0, (nextBoundaryY - oy) / dy) : Infinity;

  let dist = 0;

  while (true) {
    if (tMaxX < tMaxY) {
      dist = tMaxX;
      if (dist >= maxDist) break;
      tMaxX += tDeltaX;
      col += stepX;
    } else if (tMaxY < tMaxX) {
      dist = tMaxY;
      if (dist >= maxDist) break;
      tMaxY += tDeltaY;
      row += stepY;
    } else {
      // Ray crosses an exact grid vertex: block if both adjacent flanking tiles are solid
      dist = tMaxX;
      if (dist >= maxDist) break;
      if (isWallAtTile(map, col + stepX, row) && isWallAtTile(map, col, row + stepY)) {
        return { x: ox + dx * dist, y: oy + dy * dist, dist, hit: true };
      }
      tMaxX += tDeltaX;
      tMaxY += tDeltaY;
      col += stepX;
      row += stepY;
    }

    if (isWallAtTile(map, col, row)) {
      return {
        x: ox + dx * dist,
        y: oy + dy * dist,
        dist,
        hit: true,
      };
    }
  }

  return {
    x: ox + dx * maxDist,
    y: oy + dy * maxDist,
    dist: maxDist,
    hit: false,
  };
}

export function hasLineOfSight(map, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-4) {
    return !isSolidAtWorld(map, x1, y1);
  }
  if (isSolidAtWorld(map, x1, y1) || isSolidAtWorld(map, x2, y2)) {
    return false;
  }
  const res = castRay(map, x1, y1, Math.atan2(dy, dx), dist);
  return !res.hit || res.dist >= dist - 0.5;
}

export function getFlashlightPolygon(
  map,
  ox,
  oy,
  aimAngle,
  halfAngle,
  maxRange,
  rayCount = 96
) {
  const count = Math.max(2, Math.floor(rayCount));
  const points = new Array(count);
  const startAngle = aimAngle - halfAngle;
  const step = (halfAngle * 2) / (count - 1);

  for (let i = 0; i < count; i++) {
    const angle = startAngle + i * step;
    const hit = castRay(map, ox, oy, angle, maxRange);
    points[i] = { x: hit.x, y: hit.y, dist: hit.dist };
  }

  return points;
}

// Per-map cached BFS distance/next-step field keyed by target tile index
const pathFieldCache = new WeakMap();

const CARDINAL_DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

const ALL_DIRS = [
  [1, 0, 10],
  [-1, 0, 10],
  [0, 1, 10],
  [0, -1, 10],
  [1, 1, 14],
  [1, -1, 14],
  [-1, 1, 14],
  [-1, -1, 14],
];

function findNearestWalkableTile(map, col, row) {
  const clampedCol = Math.max(0, Math.min(map.cols - 1, col));
  const clampedRow = Math.max(0, Math.min(map.rows - 1, row));
  if (!isWallAtTile(map, clampedCol, clampedRow)) {
    return { col: clampedCol, row: clampedRow };
  }

  for (let radius = 1; radius <= 4; radius++) {
    let best = null;
    let bestDistSq = Infinity;
    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        const nc = clampedCol + dc;
        const nr = clampedRow + dr;
        if (!isWallAtTile(map, nc, nr)) {
          const dSq = dc * dc + dr * dr;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            best = { col: nc, row: nr };
          }
        }
      }
    }
    if (best) return best;
  }

  return { col: clampedCol, row: clampedRow };
}

/**
 * Computes exact BFS shortest-path parent & distance tables rooted at (targetCol, targetRow).
 * Uses 4-way cardinal steps for clean corridor paths (used by ground arrow placement).
 */
function computeCardinalBfsField(map, targetCol, targetRow) {
  const total = map.cols * map.rows;
  const dist = new Int16Array(total);
  const nextIdx = new Int16Array(total);
  dist.fill(-1);
  nextIdx.fill(-1);

  const startIdx = targetRow * map.cols + targetCol;
  const queue = new Int16Array(total);
  let head = 0;
  let tail = 0;

  dist[startIdx] = 0;
  nextIdx[startIdx] = startIdx;
  queue[tail++] = startIdx;

  while (head < tail) {
    const cur = queue[head++];
    const c = cur % map.cols;
    const r = (cur - c) / map.cols;
    const nextDist = dist[cur] + 1;

    for (let i = 0; i < CARDINAL_DIRS.length; i++) {
      const nc = c + CARDINAL_DIRS[i][0];
      const nr = r + CARDINAL_DIRS[i][1];
      if (isWallAtTile(map, nc, nr)) continue;
      const nIdx = nr * map.cols + nc;
      if (dist[nIdx] !== -1) continue;
      dist[nIdx] = nextDist;
      nextIdx[nIdx] = cur;
      queue[tail++] = nIdx;
    }
  }

  return { dist, nextIdx };
}

/**
 * Computes corner-safe 8-way shortest path field rooted at (targetCol, targetRow)
 * so AI entities glide smoothly through wide rooms without clipping wall corners.
 */
function computeFlowField(map, targetCol, targetRow) {
  const total = map.cols * map.rows;
  const cost = new Int32Array(total);
  const nextIdx = new Int16Array(total);
  cost.fill(0x3fffffff);
  nextIdx.fill(-1);

  const startIdx = targetRow * map.cols + targetCol;
  cost[startIdx] = 0;
  nextIdx[startIdx] = startIdx;

  // Lightweight circular queue (SPFA / bucket-free Dijkstra on small 884-tile grid)
  const queue = new Int16Array(total * 4);
  const inQueue = new Uint8Array(total);
  let head = 0;
  let tail = 0;
  const mask = queue.length;

  queue[tail] = startIdx;
  tail = (tail + 1) % mask;
  inQueue[startIdx] = 1;

  while (head !== tail) {
    const cur = queue[head];
    head = (head + 1) % mask;
    inQueue[cur] = 0;

    const c = cur % map.cols;
    const r = (cur - c) / map.cols;
    const baseCost = cost[cur];

    for (let i = 0; i < ALL_DIRS.length; i++) {
      const dc = ALL_DIRS[i][0];
      const dr = ALL_DIRS[i][1];
      const stepCost = ALL_DIRS[i][2];
      const nc = c + dc;
      const nr = r + dr;
      if (isWallAtTile(map, nc, nr)) continue;

      // Diagonal move is only legal if BOTH adjacent cardinal tiles are open floor
      if (dc !== 0 && dr !== 0) {
        if (isWallAtTile(map, c + dc, r) || isWallAtTile(map, c, r + dr)) {
          continue;
        }
      }

      const nIdx = nr * map.cols + nc;
      const newCost = baseCost + stepCost;
      if (newCost < cost[nIdx]) {
        cost[nIdx] = newCost;
        nextIdx[nIdx] = cur;
        if (!inQueue[nIdx]) {
          queue[tail] = nIdx;
          tail = (tail + 1) % mask;
          inQueue[nIdx] = 1;
        }
      }
    }
  }

  return { cost, nextIdx };
}

function getCachedFlowField(map, targetCol, targetRow) {
  let cache = pathFieldCache.get(map);
  const key = targetRow * map.cols + targetCol;
  if (cache && cache.key === key) {
    return cache.field;
  }
  const field = computeFlowField(map, targetCol, targetRow);
  pathFieldCache.set(map, { key, field });
  return field;
}

/**
 * Returns the world coordinates of the next waypoint along the shortest walkable
 * path from (fromX, fromY) to (toX, toY). Handles same-tile and wall-adjacent edges safely.
 */
export function getNextPathTarget(map, fromX, fromY, toX, toY) {
  const ts = map.tileSize;
  const rawFromCol = Math.floor(fromX / ts);
  const rawFromRow = Math.floor(fromY / ts);
  const rawToCol = Math.floor(toX / ts);
  const rawToRow = Math.floor(toY / ts);

  if (rawFromCol === rawToCol && rawFromRow === rawToRow) {
    return { x: toX, y: toY };
  }

  const fromTile = findNearestWalkableTile(map, rawFromCol, rawFromRow);
  const toTile = findNearestWalkableTile(map, rawToCol, rawToRow);

  if (fromTile.col === toTile.col && fromTile.row === toTile.row) {
    return { x: toX, y: toY };
  }

  const field = getCachedFlowField(map, toTile.col, toTile.row);
  const fromIdx = fromTile.row * map.cols + fromTile.col;
  const nextIdx = field.nextIdx[fromIdx];

  if (nextIdx === -1) {
    return { x: toX, y: toY };
  }

  const nextCol = nextIdx % map.cols;
  const nextRow = (nextIdx - nextCol) / map.cols;

  if (nextCol === toTile.col && nextRow === toTile.row) {
    if (hasLineOfSight(map, fromX, fromY, toX, toY)) {
      return { x: toX, y: toY };
    }
  }

  return tileCenter(nextCol, nextRow, ts);
}

/**
 * Computes exact BFS path from spawn and key junctions to exitDoor, placing ~28-34
 * small chalk/scratched directional arrows along the true route to the exit.
 */
function generateExitArrows(map, spawnTile, exitTile, batteries, rng) {
  const { dist, nextIdx } = computeCardinalBfsField(map, exitTile.col, exitTile.row);
  const ts = map.tileSize;

  // Trace full shortest path from playerSpawn to exitDoor
  const mainPath = [];
  let curIdx = spawnTile.row * map.cols + spawnTile.col;
  const exitIdx = exitTile.row * map.cols + exitTile.col;
  const maxSteps = map.cols * map.rows;
  let guard = 0;

  while (curIdx !== -1 && guard++ < maxSteps) {
    const c = curIdx % map.cols;
    const r = (curIdx - c) / map.cols;
    mainPath.push({ col: c, row: r, idx: curIdx });
    if (curIdx === exitIdx) break;
    curIdx = nextIdx[curIdx];
  }

  // Helper: compute accurate heading along the BFS path from a given tile index
  function getDirectionAngleFromIdx(idx) {
    const step1 = nextIdx[idx];
    if (step1 === -1 || step1 === idx) {
      return -Math.PI / 2;
    }
    const c0 = idx % map.cols;
    const r0 = (idx - c0) / map.cols;
    const c1 = step1 % map.cols;
    const r1 = (step1 - c1) / map.cols;

    // Look 1 additional step ahead when straight or cleanly visible for natural flow
    const step2 = nextIdx[step1];
    if (step2 !== -1 && step2 !== step1) {
      const c2 = step2 % map.cols;
      const r2 = (step2 - c2) / map.cols;
      const p0 = tileCenter(c0, r0, ts);
      const p2 = tileCenter(c2, r2, ts);
      // Only blend angle if the 2-step line is collinear or safely unobstructed
      const collinear = (c1 - c0) === (c2 - c1) && (r1 - r0) === (r2 - r1);
      if (collinear) {
        return Math.atan2(p2.y - p0.y, p2.x - p0.x);
      }
    }

    return Math.atan2(r1 - r0, c1 - c0);
  }

  const arrows = [];
  const usedPositions = [];

  function isTooCloseToExisting(wx, wy, minDist) {
    const minSq = minDist * minDist;
    for (let i = 0; i < usedPositions.length; i++) {
      const dx = wx - usedPositions[i].x;
      const dy = wy - usedPositions[i].y;
      if (dx * dx + dy * dy < minSq) return true;
    }
    for (let i = 0; i < batteries.length; i++) {
      const dx = wx - batteries[i].x;
      const dy = wy - batteries[i].y;
      if (dx * dx + dy * dy < 24 * 24) return true;
    }
    return false;
  }

  function tryAddArrow(col, row, idx, minSpacing) {
    if (isWallAtTile(map, col, row)) return false;
    if (idx === exitIdx || dist[idx] <= 0) return false;
    const base = tileCenter(col, row, ts);
    const jitterX = (rng() - 0.5) * 8;
    const jitterY = (rng() - 0.5) * 8;
    const wx = base.x + jitterX;
    const wy = base.y + jitterY;
    if (isSolidAtWorld(map, wx, wy)) return false;
    if (isTooCloseToExisting(wx, wy, minSpacing)) return false;

    const baseAngle = getDirectionAngleFromIdx(idx);
    // Subtle hand-scratched imperfection (±0.05 rad ~ ±2.8 deg) while remaining true
    const angle = baseAngle + (rng() - 0.5) * 0.1;
    const size = 11.5 + rng() * 3.2; // 11.5 .. 14.7 (within 11..15)
    const alpha = 0.62 + rng() * 0.24;
    const style = rng() < 0.65 ? 'chalk' : 'scratch';

    arrows.push({ x: wx, y: wy, angle, size, alpha, style });
    usedPositions.push({ x: wx, y: wy });
    return true;
  }

  // 1. Place arrows along the primary shortest path from spawn to exit
  // Always place one right ahead of spawn (index 1) and at every turning corner + every 2-3 steps
  let stepsSinceLast = 0;
  for (let i = 1; i < mainPath.length - 1; i++) {
    const prev = mainPath[i - 1];
    const cur = mainPath[i];
    const next = mainPath[i + 1];
    const isCorner = (cur.col - prev.col) !== (next.col - cur.col) ||
                     (cur.row - prev.row) !== (next.row - cur.row);
    const isFirstHint = i === 1;
    const isFinalApproach = i === mainPath.length - 2;

    if (isFirstHint || isFinalApproach || isCorner || stepsSinceLast >= 3) {
      if (tryAddArrow(cur.col, cur.row, cur.idx, ts * 1.45)) {
        stepsSinceLast = 0;
        continue;
      }
    }
    stepsSinceLast++;
  }

  // 2. Place supplementary arrows at key alternate-wing junctions so kiting loops still guide home
  for (let i = 0; i < EXTRA_ARROW_JUNCTIONS.length && arrows.length < 34; i++) {
    const j = EXTRA_ARROW_JUNCTIONS[i];
    const idx = j.row * map.cols + j.col;
    tryAddArrow(j.col, j.row, idx, ts * 2.2);
  }

  return { arrows, mainPath };
}

function generateDecals(map, monsterSpawn, rng) {
  const decals = [];
  const ts = map.tileSize;
  const types = ['crack', 'stain', 'grate', 'scratch', 'debris'];

  for (let r = 1; r < map.rows - 1; r++) {
    for (let c = 1; c < map.cols - 1; c++) {
      if (map.grid[r][c] !== 0) continue;

      const roll = rng();
      if (roll > 0.22) continue;

      const center = tileCenter(c, r, ts);
      const nearWall =
        isWallAtTile(map, c + 1, r) ||
        isWallAtTile(map, c - 1, r) ||
        isWallAtTile(map, c, r + 1) ||
        isWallAtTile(map, c, r - 1);
      const distToMonster = Math.hypot(center.x - monsterSpawn.x, center.y - monsterSpawn.y);

      let type;
      if (distToMonster < ts * 5 && rng() < 0.45) {
        type = rng() < 0.6 ? 'scratch' : 'stain';
      } else if (!nearWall && rng() < 0.25) {
        type = 'grate';
      } else if (nearWall && rng() < 0.42) {
        type = rng() < 0.55 ? 'debris' : 'crack';
      } else {
        type = types[Math.floor(rng() * types.length)];
      }

      const spread = type === 'grate' ? 4 : 14;
      const x = center.x + (rng() - 0.5) * spread * 2;
      const y = center.y + (rng() - 0.5) * spread * 2;

      decals.push({
        x,
        y,
        type,
        angle: type === 'grate' ? (rng() < 0.5 ? 0 : Math.PI / 2) : rng() * Math.PI * 2,
        scale: 0.72 + rng() * 0.62,
        seed: Math.floor(rng() * 100000),
      });
    }
  }

  return decals;
}

export function createGameMap() {
  const rows = FACILITY_BLUEPRINT.length;
  const cols = FACILITY_BLUEPRINT[0].length;
  const tileSize = TILE_SIZE;
  const width = cols * tileSize;
  const height = rows * tileSize;
  const rng = createRng(0x5f3759df);

  const grid = new Array(rows);
  let spawnTile = { col: 3, row: 22 };
  let monsterTile = { col: 23, row: 10 };
  let exitTile = { col: 31, row: 1 };
  const batteries = [];
  let batteryCounter = 1;

  for (let r = 0; r < rows; r++) {
    const line = FACILITY_BLUEPRINT[r];
    const rowArr = new Array(cols);
    for (let c = 0; c < cols; c++) {
      const ch = line[c];
      if (ch === '#') {
        rowArr[c] = 1;
      } else if (ch === 'P') {
        rowArr[c] = 2;
      } else {
        rowArr[c] = 0;
        if (ch === 'S') {
          spawnTile = { col: c, row: r };
        } else if (ch === 'M') {
          monsterTile = { col: c, row: r };
        } else if (ch === 'E') {
          exitTile = { col: c, row: r };
        } else if (ch === 'B') {
          const pos = tileCenter(c, r, tileSize);
          batteries.push({
            id: `bat-${batteryCounter++}`,
            x: pos.x,
            y: pos.y,
            collected: false,
            phase: rng() * Math.PI * 2,
          });
        }
      }
    }
    grid[r] = rowArr;
  }

  const spawnPos = tileCenter(spawnTile.col, spawnTile.row, tileSize);
  const monsterPos = tileCenter(monsterTile.col, monsterTile.row, tileSize);

  // Heavy steel exit door mounted flush on the north wall of the exit airlock tile
  const exitDoor = {
    x: (exitTile.col + 0.5) * tileSize,
    y: exitTile.row * tileSize + 7,
    width: 56,
    height: 14,
    orientation: 'N',
    tileCol: exitTile.col,
    tileRow: exitTile.row,
  };

  const map = {
    cols,
    rows,
    tileSize,
    width,
    height,
    grid,
    playerSpawn: { x: spawnPos.x, y: spawnPos.y, angle: 0 },
    monsterSpawn: { x: monsterPos.x, y: monsterPos.y },
    exitDoor,
    batteries,
    arrows: [],
    decals: [],
  };

  const { arrows, mainPath } = generateExitArrows(map, spawnTile, exitTile, batteries, rng);
  map.arrows = arrows;

  // Orient player initially toward the first corridor step / first floor arrow
  if (mainPath.length >= 2) {
    const firstTarget = tileCenter(mainPath[1].col, mainPath[1].row, tileSize);
    map.playerSpawn.angle = Math.atan2(
      firstTarget.y - spawnPos.y,
      firstTarget.x - spawnPos.x
    );
  }

  map.decals = generateDecals(map, monsterPos, rng);

  return map;
}
