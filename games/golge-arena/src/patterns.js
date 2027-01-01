// Undertale-style 3-phase boss attack pattern director, hazard simulation,
// and exact collision/graze geometry helpers for "Gölge Arena"

import { ARENA } from './constants.js';

let _nextHazardId = 1;
function nextId() {
  return _nextHazardId++;
}

const ARENA_RIGHT = ARENA.x + ARENA.w;
const ARENA_BOTTOM = ARENA.y + ARENA.h;
const ARENA_CX = ARENA.x + ARENA.w * 0.5;
const ARENA_CY = ARENA.y + ARENA.h * 0.5;

const PHASE_QUEUES = {
  1: ['red_lasers', 'rapid_aimed', 'radial_fan'],
  2: ['moving_walls', 'blade_corridor', 'rapid_aimed'],
  3: ['boss_slams', 'cross_lasers', 'shadow_climax'],
};

const ENDLESS_QUEUE = [
  'red_lasers',
  'moving_walls',
  'boss_slams',
  'blade_corridor',
  'cross_lasers',
  'rapid_aimed',
  'radial_fan',
  'shadow_climax',
];

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function getPlayerTarget(state) {
  const p = state && state.player;
  if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) {
    return {
      x: clamp(p.x, ARENA.x + 12, ARENA_RIGHT - 12),
      y: clamp(p.y, ARENA.y + 12, ARENA_BOTTOM - 12),
      vx: Number.isFinite(p.vx) ? p.vx : 0,
      vy: Number.isFinite(p.vy) ? p.vy : 0,
    };
  }
  return { x: ARENA_CX, y: ARENA_CY, vx: 0, vy: 0 };
}

/**
 * Clips an infinite line passing through (cx, cy) along direction (dx, dy)
 * to the exact rectangular edges of ARENA so warning lasers terminate crisply
 * on the white arena border.
 */
function clipLineToArena(cx, cy, dx, dy) {
  const px = clamp(cx, ARENA.x + 2, ARENA_RIGHT - 2);
  const py = clamp(cy, ARENA.y + 2, ARENA_BOTTOM - 2);
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  let tMinX = -Infinity;
  let tMaxX = Infinity;
  if (Math.abs(ux) > 1e-6) {
    const tx1 = (ARENA.x - px) / ux;
    const tx2 = (ARENA_RIGHT - px) / ux;
    tMinX = Math.min(tx1, tx2);
    tMaxX = Math.max(tx1, tx2);
  }

  let tMinY = -Infinity;
  let tMaxY = Infinity;
  if (Math.abs(uy) > 1e-6) {
    const ty1 = (ARENA.y - py) / uy;
    const ty2 = (ARENA_BOTTOM - py) / uy;
    tMinY = Math.min(ty1, ty2);
    tMaxY = Math.max(ty1, ty2);
  }

  const tEnter = Math.max(tMinX, tMinY);
  const tExit = Math.min(tMaxX, tMaxY);
  return {
    x1: px + tEnter * ux,
    y1: py + tEnter * uy,
    x2: px + tExit * ux,
    y2: py + tExit * uy,
  };
}

function spawnBullet(state, { x, y, vx, vy, radius = 5.5, style = 'pellet', color = '#FFFFFF' }) {
  if (!Array.isArray(state.bullets)) return null;
  const bullet = {
    id: nextId(),
    x,
    y,
    vx,
    vy,
    radius,
    style,
    color,
    angle: Math.atan2(vy, vx),
    grazed: false,
    age: 0,
  };
  state.bullets.push(bullet);
  return bullet;
}

function spawnBeam(state, { x1, y1, x2, y2, width = 15, warnDur = 0.72, fireDur = 0.23, fadeDur = 0.21 }) {
  if (!Array.isArray(state.beams)) return null;
  const beam = {
    id: nextId(),
    x1,
    y1,
    x2,
    y2,
    width,
    state: 'warn',
    timer: 0,
    warnDur,
    fireDur,
    fadeDur,
    grazed: false,
  };
  state.beams.push(beam);
  return beam;
}

function spawnAngledBeam(state, cx, cy, angleRad, opts = {}) {
  const seg = clipLineToArena(cx, cy, Math.cos(angleRad), Math.sin(angleRad));
  return spawnBeam(state, { ...seg, ...opts });
}

function spawnWallBlock(state, { x, y, w, h, vx, vy, kind = 'bone', maxLife }) {
  if (!Array.isArray(state.walls) || w < 8 || h < 8) return null;
  const wall = {
    id: nextId(),
    x,
    y,
    w,
    h,
    vx,
    vy,
    kind,
    grazed: false,
    life: 0,
    maxLife,
  };
  state.walls.push(wall);
  return wall;
}

/**
 * Spawns a full-height vertical wall (2 segments with a clear safe vertical gap)
 * sweeping horizontally across ARENA.
 */
function spawnHorizontalSweepWall(state, { fromLeft, gapCenterY, gapHeight, thickness, speed, kind }) {
  const safeGapH = clamp(gapHeight, 68, ARENA.h - 44);
  const halfGap = safeGapH * 0.5;
  const clampedCenter = clamp(gapCenterY, ARENA.y + 22 + halfGap, ARENA_BOTTOM - 22 - halfGap);
  const gapTop = clampedCenter - halfGap;
  const gapBottom = clampedCenter + halfGap;

  const startX = fromLeft ? ARENA.x - thickness : ARENA_RIGHT;
  const vx = fromLeft ? speed : -speed;
  const maxLife = (ARENA.w + thickness * 2 + 16) / Math.max(40, Math.abs(vx));

  const topH = gapTop - ARENA.y;
  const botH = ARENA_BOTTOM - gapBottom;

  if (topH >= 10) {
    spawnWallBlock(state, {
      x: startX,
      y: ARENA.y,
      w: thickness,
      h: topH,
      vx,
      vy: 0,
      kind,
      maxLife,
    });
  }
  if (botH >= 10) {
    spawnWallBlock(state, {
      x: startX,
      y: gapBottom,
      w: thickness,
      h: botH,
      vx,
      vy: 0,
      kind,
      maxLife,
    });
  }
}

/**
 * Spawns a full-width horizontal wall (2 segments with a clear safe horizontal gap)
 * sweeping vertically across ARENA.
 */
function spawnVerticalSweepWall(state, { fromTop, gapCenterX, gapWidth, thickness, speed, kind }) {
  const safeGapW = clamp(gapWidth, 84, ARENA.w - 64);
  const halfGap = safeGapW * 0.5;
  const clampedCenter = clamp(gapCenterX, ARENA.x + 28 + halfGap, ARENA_RIGHT - 28 - halfGap);
  const gapLeft = clampedCenter - halfGap;
  const gapRight = clampedCenter + halfGap;

  const startY = fromTop ? ARENA.y - thickness : ARENA_BOTTOM;
  const vy = fromTop ? speed : -speed;
  const maxLife = (ARENA.h + thickness * 2 + 16) / Math.max(40, Math.abs(vy));

  const leftW = gapLeft - ARENA.x;
  const rightW = ARENA_RIGHT - gapRight;

  if (leftW >= 10) {
    spawnWallBlock(state, {
      x: ARENA.x,
      y: startY,
      w: leftW,
      h: thickness,
      vx: 0,
      vy,
      kind,
      maxLife,
    });
  }
  if (rightW >= 10) {
    spawnWallBlock(state, {
      x: gapRight,
      y: startY,
      w: rightW,
      h: thickness,
      vx: 0,
      vy,
      kind,
      maxLife,
    });
  }
}

function spawnSlam(state, { x, y, radius = 60, hand = 'left', warnDur = 0.85, impactDur = 0.28, fadeDur = 0.30 }) {
  if (!Array.isArray(state.slams)) return null;
  const pad = radius * 0.72;
  const sx = clamp(x, ARENA.x + pad, ARENA_RIGHT - pad);
  const sy = clamp(y, ARENA.y + pad, ARENA_BOTTOM - pad);
  const slam = {
    id: nextId(),
    x: sx,
    y: sy,
    radius,
    hand,
    state: 'warn',
    timer: 0,
    warnDur,
    impactDur,
    fadeDur,
    grazed: false,
    spawnedDebris: false,
  };
  state.slams.push(slam);
  return slam;
}

function buildQueueFor(mode, phase) {
  if (mode === 'endless') {
    return ENDLESS_QUEUE.slice();
  }
  const p = clamp(Math.round(phase || 1), 1, 3);
  return (PHASE_QUEUES[p] || PHASE_QUEUES[1]).slice();
}

/**
 * Creates a fresh boss attack pattern director.
 */
export function createPatternDirector(mode = 'boss') {
  const normalizedMode = mode === 'endless' ? 'endless' : 'boss';
  return {
    mode: normalizedMode,
    phase: 1,
    patternName: 'idle',
    patternTimer: 0,
    cooldown: 0.22,
    step: 0,
    waveIndex: 0,
    bossGesture: 'idle',
    activeQueue: buildQueueFor(normalizedMode, 1),
    tempo: 1.0,
    totalTime: 0,
    _subTimer: 0,
    _patternDuration: 0,
    _meta: {},
  };
}

/**
 * Resets director state cleanly when transitioning into a new phase.
 */
export function resetDirectorForPhase(director, phase) {
  const p = clamp(Math.round(phase || 1), 1, 3);
  director.phase = p;
  director.patternName = 'idle';
  director.patternTimer = 0;
  director.cooldown = 0.25;
  director.step = 0;
  director.waveIndex = 0;
  director.bossGesture = 'idle';
  director.activeQueue = buildQueueFor(director.mode, p);
  director._subTimer = 0;
  director._patternDuration = 0;
  director._meta = {};
  if (director.mode !== 'endless') {
    director.tempo = 1.0;
  }
  return director;
}

function computeTempo(director, state) {
  const mode = state?.mode || director.mode || 'boss';
  if (mode === 'endless') {
    const elapsed = Math.max(Number(state?.elapsed) || 0, director.totalTime || 0);
    // Smoothly escalates 1.0 -> 1.8 over ~75 seconds of survival
    const t = clamp(1.0 + (elapsed / 75) * 0.8 + director.waveIndex * 0.015, 1.0, 1.8);
    director.tempo = t;
    return t;
  }
  director.tempo = 1.0;
  return 1.0;
}

function startNextPattern(director, state) {
  const mode = state?.mode || director.mode || 'boss';
  const phase = clamp(Math.round(state?.phase || director.phase || 1), 1, 3);
  director.phase = phase;

  if (!Array.isArray(director.activeQueue) || director.activeQueue.length === 0) {
    director.activeQueue = buildQueueFor(mode, phase);
  }

  const nextName = director.activeQueue.shift();
  const tempo = computeTempo(director, state);

  director.patternName = nextName;
  director.patternTimer = 0;
  director.step = 0;
  director._subTimer = 0;
  director._meta = {
    dir: director.waveIndex % 2 === 0 ? 1 : -1,
    lastGapY: ARENA_CY,
    lastGapX: ARENA_CX,
  };

  // Base durations keep waves brisk, readable, and exciting (slightly tighter in endless)
  const endlessScale = mode === 'endless' ? 0.82 : 1.0;
  const baseDurations = {
    red_lasers: 3.1,
    rapid_aimed: 2.9,
    radial_fan: 3.1,
    moving_walls: 3.9,
    blade_corridor: 3.7,
    boss_slams: 3.9,
    cross_lasers: 3.6,
    shadow_climax: 4.3,
  };

  director._patternDuration = ((baseDurations[nextName] || 3.2) * endlessScale) / Math.sqrt(tempo);
  director.waveIndex += 1;

  // Initial gesture matching the pattern
  switch (nextName) {
    case 'red_lasers':
    case 'rapid_aimed':
      director.bossGesture = 'aim';
      break;
    case 'moving_walls':
    case 'blade_corridor':
      director.bossGesture = 'sweep';
      break;
    case 'boss_slams':
      director.bossGesture = 'slam_left';
      break;
    case 'radial_fan':
    case 'cross_lasers':
    case 'shadow_climax':
      director.bossGesture = 'cross';
      break;
    default:
      director.bossGesture = 'idle';
  }
}

// ---------------------------------------------------------------------------
// Pattern step executors
// ---------------------------------------------------------------------------

function stepRedLasers(director, state, tempo, events) {
  const step = director.step;
  const target = getPlayerTarget(state);
  const warnDur = clamp(0.72 / Math.sqrt(tempo), 0.46, 0.72);
  const fireDur = 0.24;
  const fadeDur = 0.21;

  director.bossGesture = 'aim';

  if (step === 0) {
    // Immediate crimson horizontal lock on player + crisp top-corner aimed pellets
    spawnBeam(state, {
      x1: ARENA.x,
      y1: target.y,
      x2: ARENA_RIGHT,
      y2: target.y,
      width: 15,
      warnDur,
      fireDur,
      fadeDur,
    });
    const speed = 210 * Math.sqrt(tempo);
    for (const sx of [ARENA.x + 36, ARENA_RIGHT - 36]) {
      const sy = ARENA.y + 6;
      const a = Math.atan2(target.y - sy, target.x - sx);
      spawnBullet(state, {
        x: sx,
        y: sy,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: 5.5,
        style: 'pellet',
        color: '#FFFFFF',
      });
    }
    events?.onWarnBeep?.();
    events?.onBulletShot?.();
  } else if (step === 1) {
    // Vertical crimson sniper line + parallel offset lane
    const offset = target.x < ARENA_CX ? 105 : -105;
    spawnBeam(state, {
      x1: target.x,
      y1: ARENA.y,
      x2: target.x,
      y2: ARENA_BOTTOM,
      width: 15,
      warnDur,
      fireDur,
      fadeDur,
    });
    const altX = clamp(target.x + offset, ARENA.x + 34, ARENA_RIGHT - 34);
    spawnBeam(state, {
      x1: altX,
      y1: ARENA.y,
      x2: altX,
      y2: ARENA_BOTTOM,
      width: 14,
      warnDur: warnDur + 0.08,
      fireDur,
      fadeDur,
    });
    events?.onWarnBeep?.();
  } else if (step === 2) {
    // Angled crimson slash slicing directly across the player's route
    const angle = (director.waveIndex % 2 === 0 ? 0.52 : -0.52);
    spawnAngledBeam(state, target.x, target.y, angle, {
      width: 16,
      warnDur,
      fireDur,
      fadeDur,
    });
    // Plus 3 rapid top spears
    const speed = 230 * Math.sqrt(tempo);
    const sx = ARENA_CX;
    const sy = ARENA.y + 4;
    const baseA = Math.atan2(target.y - sy, target.x - sx);
    for (let i = -1; i <= 1; i++) {
      const a = baseA + i * 0.24;
      spawnBullet(state, {
        x: sx,
        y: sy,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: 5.5,
        style: 'spear',
        color: '#38BDF8',
      });
    }
    events?.onWarnBeep?.();
    events?.onBulletShot?.();
  } else if (step === 3) {
    // Crisp pincer pair: angled + horizontal lock
    const angle = (director.waveIndex % 2 === 0 ? -0.48 : 0.48);
    spawnAngledBeam(state, target.x, target.y, angle, {
      width: 15,
      warnDur,
      fireDur,
      fadeDur,
    });
    const horY = target.y < ARENA_CY ? ARENA_BOTTOM - 58 : ARENA.y + 58;
    spawnBeam(state, {
      x1: ARENA.x,
      y1: horY,
      x2: ARENA_RIGHT,
      y2: horY,
      width: 14,
      warnDur,
      fireDur,
      fadeDur,
    });
    events?.onWarnBeep?.();
  }

  return 0.72 / Math.sqrt(tempo);
}

function stepRapidAimed(director, state, tempo, events) {
  const step = director.step;
  const target = getPlayerTarget(state);
  const isPhase2Plus = director.phase >= 2 || (state?.mode || director.mode) === 'endless';
  director.bossGesture = 'aim';

  // Alternating emitter positions along top & upper flanks
  const emitters = [
    { x: ARENA_CX, y: ARENA.y + 4 },
    { x: ARENA.x + 70, y: ARENA.y + 6 },
    { x: ARENA_RIGHT - 70, y: ARENA.y + 6 },
    { x: ARENA.x + 165, y: ARENA.y + 4 },
    { x: ARENA_RIGHT - 165, y: ARENA.y + 4 },
  ];
  const src = emitters[step % emitters.length];

  // Slight predictive lead on player's velocity
  const leadX = clamp(target.x + target.vx * 0.14, ARENA.x + 16, ARENA_RIGHT - 16);
  const leadY = clamp(target.y + target.vy * 0.14, ARENA.y + 16, ARENA_BOTTOM - 16);
  const baseAngle = Math.atan2(leadY - src.y, leadX - src.x);
  const bulletSpeed = (isPhase2Plus ? 255 : 225) * Math.sqrt(tempo);
  const spread = isPhase2Plus ? 0.19 : 0.22;

  for (let i = -1; i <= 1; i++) {
    const a = baseAngle + i * spread;
    const isCenter = i === 0;
    spawnBullet(state, {
      x: src.x,
      y: src.y,
      vx: Math.cos(a) * bulletSpeed * (isCenter ? 1.07 : 0.96),
      vy: Math.sin(a) * bulletSpeed * (isCenter ? 1.07 : 0.96),
      radius: isCenter ? 6 : 5,
      style: isCenter ? 'spear' : 'pellet',
      color: isCenter ? (isPhase2Plus ? '#FBBF24' : '#38BDF8') : '#FFFFFF',
    });
  }
  events?.onBulletShot?.();

  // Mid-wave pressure: red sniper line (Phase 1) or bonus bone sweep (Phase 2)
  if (step === 3) {
    if (director.phase === 2) {
      spawnHorizontalSweepWall(state, {
        fromLeft: director.waveIndex % 2 === 0,
        gapCenterY: target.y,
        gapHeight: 88,
        thickness: 20,
        speed: 170 * Math.sqrt(tempo),
        kind: 'bone',
      });
    } else {
      spawnBeam(state, {
        x1: ARENA.x,
        y1: target.y,
        x2: ARENA_RIGHT,
        y2: target.y,
        width: 15,
        warnDur: clamp(0.72 / Math.sqrt(tempo), 0.48, 0.72),
        fireDur: 0.22,
        fadeDur: 0.2,
      });
      events?.onWarnBeep?.();
    }
  }

  const baseCadence = isPhase2Plus ? 0.27 : 0.33;
  return baseCadence / Math.sqrt(tempo);
}

function stepRadialFan(director, state, tempo, events) {
  const step = director.step;
  const dir = director._meta.dir || 1;
  director.bossGesture = 'cross';

  const originX = step % 3 === 0 ? ARENA_CX : (step % 3 === 1 ? ARENA.x + 115 : ARENA_RIGHT - 115);
  const originY = ARENA.y + 8;

  const count = 8;
  const arcStart = 0.24 + step * 0.14 * dir;
  const arcSpan = Math.PI - 0.48;
  const speed = 188 * Math.sqrt(tempo);

  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    const angle = arcStart + t * arcSpan;
    const isAccent = i % 2 === 0;
    spawnBullet(state, {
      x: originX,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: isAccent ? 6.5 : 5,
      style: isAccent ? 'orb' : 'shard',
      color: isAccent ? '#38BDF8' : '#FFFFFF',
    });
  }
  events?.onBulletShot?.();

  return 0.48 / Math.sqrt(tempo);
}

function stepMovingWalls(director, state, tempo, events) {
  const step = director.step;
  const target = getPlayerTarget(state);
  director.bossGesture = 'sweep';

  const horizontalSpeed = 168 * Math.sqrt(tempo);
  const verticalSpeed = 132 * Math.sqrt(tempo);
  const useVertical = director.waveIndex % 2 === 0 && step % 2 === 1;

  if (!useVertical) {
    // Sweeping vertical bone/blade wall moving L->R or R->L with shifting safe gap
    const fromLeft = (director.waveIndex + step) % 2 === 0;
    const gapPresets = [
      ARENA.y + 68,
      ARENA_CY,
      ARENA_BOTTOM - 68,
      ARENA_CY - 45,
      ARENA_CY + 45,
    ];
    let gapY = gapPresets[(step + director.waveIndex) % gapPresets.length];
    // Keep consecutive gap shifts comfortably reachable
    const prevY = director._meta.lastGapY ?? ARENA_CY;
    gapY = clamp(gapY, prevY - 120, prevY + 120);
    director._meta.lastGapY = gapY;

    spawnHorizontalSweepWall(state, {
      fromLeft,
      gapCenterY: gapY,
      gapHeight: clamp(86 - (tempo - 1) * 14, 72, 86),
      thickness: step % 2 === 0 ? 22 : 18,
      speed: horizontalSpeed,
      kind: step % 2 === 0 ? 'bone' : 'blade',
    });
  } else {
    // Sweeping horizontal bone/blade wall moving T->B with safe X gap
    const fromTop = step % 4 === 1;
    const gapPresetsX = [
      ARENA.x + 120,
      ARENA_CX,
      ARENA_RIGHT - 120,
    ];
    const gapX = gapPresetsX[(step + director.waveIndex) % gapPresetsX.length];
    director._meta.lastGapX = gapX;

    spawnVerticalSweepWall(state, {
      fromTop,
      gapCenterX: gapX,
      gapWidth: clamp(104 - (tempo - 1) * 14, 88, 104),
      thickness: 20,
      speed: verticalSpeed,
      kind: 'bone',
    });
  }

  // Crisp aimed bullet bursts between wall sweeps!
  if (step === 1 || step === 3) {
    const sx = ARENA_CX;
    const sy = ARENA.y + 6;
    const baseA = Math.atan2(target.y - sy, target.x - sx);
    const speed = 225 * Math.sqrt(tempo);
    for (let i = -1; i <= 1; i++) {
      const a = baseA + i * 0.23;
      spawnBullet(state, {
        x: sx,
        y: sy,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: 5.5,
        style: 'spear',
        color: '#FBBF24',
      });
    }
    events?.onBulletShot?.();
  }

  return 0.86 / Math.sqrt(tempo);
}

function stepBladeCorridor(director, state, tempo, events) {
  const step = director.step;
  const target = getPlayerTarget(state);
  director.bossGesture = 'sweep';
  const warnDur = clamp(0.68 / Math.sqrt(tempo), 0.46, 0.68);

  if (step === 0) {
    // Parallel top & bottom serrated blade rails sweeping across to narrow the arena into a corridor!
    const fromLeft = director.waveIndex % 2 === 0;
    const railW = 280;
    const railH = 56;
    const speed = 152 * Math.sqrt(tempo);
    const startX = fromLeft ? ARENA.x - railW : ARENA_RIGHT;
    const vx = fromLeft ? speed : -speed;
    const maxLife = (ARENA.w + railW + 40) / speed;

    spawnWallBlock(state, {
      x: startX,
      y: ARENA.y,
      w: railW,
      h: railH,
      vx,
      vy: 0,
      kind: 'blade',
      maxLife,
    });
    spawnWallBlock(state, {
      x: startX,
      y: ARENA_BOTTOM - railH,
      w: railW,
      h: railH,
      vx,
      vy: 0,
      kind: 'blade',
      maxLife,
    });

    // Immediate perpendicular red-line sniper laser slicing the corridor
    spawnBeam(state, {
      x1: target.x,
      y1: ARENA.y,
      x2: target.x,
      y2: ARENA_BOTTOM,
      width: 15,
      warnDur,
      fireDur: 0.22,
      fadeDur: 0.20,
    });
    events?.onWarnBeep?.();
  } else if (step === 1 || step === 2) {
    // Perpendicular red sniper lasers + sweeping narrow blade gate inside the corridor
    spawnBeam(state, {
      x1: target.x,
      y1: ARENA.y,
      x2: target.x,
      y2: ARENA_BOTTOM,
      width: 15,
      warnDur,
      fireDur: 0.22,
      fadeDur: 0.20,
    });
    const flankX = clamp(target.x + (target.x < ARENA_CX ? 130 : -130), ARENA.x + 36, ARENA_RIGHT - 36);
    spawnBeam(state, {
      x1: flankX,
      y1: ARENA.y,
      x2: flankX,
      y2: ARENA_BOTTOM,
      width: 14,
      warnDur: warnDur + 0.1,
      fireDur: 0.22,
      fadeDur: 0.20,
    });
    events?.onWarnBeep?.();

    // Sweeping blade wall with generous central safe gap
    spawnHorizontalSweepWall(state, {
      fromLeft: step === 1,
      gapCenterY: step === 1 ? ARENA_CY - 22 : ARENA_CY + 22,
      gapHeight: 84,
      thickness: 18,
      speed: 178 * Math.sqrt(tempo),
      kind: 'blade',
    });
  } else if (step === 3) {
    // Horizontal center laser + aimed shard burst finisher
    spawnBeam(state, {
      x1: ARENA.x,
      y1: target.y,
      x2: ARENA_RIGHT,
      y2: target.y,
      width: 15,
      warnDur,
      fireDur: 0.22,
      fadeDur: 0.20,
    });
    events?.onWarnBeep?.();

    const speed = 235 * Math.sqrt(tempo);
    const sx = ARENA_CX;
    const sy = ARENA.y + 6;
    const baseA = Math.atan2(target.y - sy, target.x - sx);
    for (let i = -1; i <= 1; i++) {
      const a = baseA + i * 0.22;
      spawnBullet(state, {
        x: sx,
        y: sy,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: 5.5,
        style: 'shard',
        color: '#F59E0B',
      });
    }
    events?.onBulletShot?.();
  }

  return 0.84 / Math.sqrt(tempo);
}

function stepBossSlams(director, state, tempo, events) {
  const step = director.step;
  const target = getPlayerTarget(state);
  const warnDur = clamp(0.85 / Math.sqrt(tempo), 0.58, 0.85);
  const impactDur = 0.28;
  const fadeDur = 0.30;

  const isLeft = step % 2 === 0;
  const hand = isLeft ? 'left' : 'right';
  director.bossGesture = isLeft ? 'slam_left' : 'slam_right';

  const radii = [58, 64, 56, 68];
  const radius = radii[step % radii.length];

  // Lead slightly toward player's motion while keeping slam fair & dodgeable
  const aimX = target.x + target.vx * 0.18;
  const aimY = target.y + target.vy * 0.18;

  spawnSlam(state, {
    x: aimX,
    y: aimY,
    radius,
    hand,
    warnDur,
    impactDur,
    fadeDur,
  });

  // On step 2, add a contrasting opposite-side second fist slam or sniper laser!
  if (step === 2) {
    const oppX = target.x < ARENA_CX ? ARENA_RIGHT - 105 : ARENA.x + 105;
    const oppY = target.y < ARENA_CY ? ARENA_BOTTOM - 85 : ARENA.y + 85;
    spawnSlam(state, {
      x: oppX,
      y: oppY,
      radius: 54,
      hand: isLeft ? 'right' : 'left',
      warnDur: warnDur + 0.14,
      impactDur,
      fadeDur,
    });
  } else if (step === 1) {
    // Accompanying angled crimson laser slicing away from the slam zone
    const laserX = target.x < ARENA_CX ? ARENA_RIGHT - 110 : ARENA.x + 110;
    spawnAngledBeam(state, laserX, ARENA_CY, isLeft ? 0.58 : -0.58, {
      width: 15,
      warnDur: clamp(0.70 / Math.sqrt(tempo), 0.48, 0.70),
      fireDur: 0.22,
      fadeDur: 0.20,
    });
  }

  events?.onWarnBeep?.();
  return 0.86 / Math.sqrt(tempo);
}

function stepCrossLasers(director, state, tempo, events) {
  const step = director.step;
  const target = getPlayerTarget(state);
  director.bossGesture = 'cross';
  const warnDur = clamp(0.66 / Math.sqrt(tempo), 0.46, 0.66);
  const fireDur = 0.22;
  const fadeDur = 0.20;

  if (step === 0) {
    // Iconic X-shaped intersecting warning lines centered on player!
    spawnAngledBeam(state, target.x, target.y, 0.58, { width: 16, warnDur, fireDur, fadeDur });
    spawnAngledBeam(state, target.x, target.y, -0.58, { width: 16, warnDur, fireDur, fadeDur });
    events?.onWarnBeep?.();
  } else if (step === 1) {
    // + Grid intersecting cross centered on player + framing outer laser
    spawnBeam(state, {
      x1: ARENA.x,
      y1: target.y,
      x2: ARENA_RIGHT,
      y2: target.y,
      width: 15,
      warnDur,
      fireDur,
      fadeDur,
    });
    spawnBeam(state, {
      x1: target.x,
      y1: ARENA.y,
      x2: target.x,
      y2: ARENA_BOTTOM,
      width: 15,
      warnDur,
      fireDur,
      fadeDur,
    });
    const gridX = target.x < ARENA_CX ? ARENA_RIGHT - 95 : ARENA.x + 95;
    spawnBeam(state, {
      x1: gridX,
      y1: ARENA.y,
      x2: gridX,
      y2: ARENA_BOTTOM,
      width: 14,
      warnDur: warnDur + 0.08,
      fireDur,
      fadeDur,
    });
    events?.onWarnBeep?.();
  } else if (step === 2) {
    // Double-X diamond crisscross across left & right halves + crimson orbs
    const lx = ARENA.x + ARENA.w * 0.30;
    const rx = ARENA.x + ARENA.w * 0.70;
    spawnAngledBeam(state, lx, ARENA_CY, 0.62, { width: 15, warnDur, fireDur, fadeDur });
    spawnAngledBeam(state, lx, ARENA_CY, -0.62, { width: 15, warnDur, fireDur, fadeDur });
    spawnAngledBeam(state, rx, ARENA_CY, 0.62, { width: 15, warnDur: warnDur + 0.12, fireDur, fadeDur });
    spawnAngledBeam(state, rx, ARENA_CY, -0.62, { width: 15, warnDur: warnDur + 0.12, fireDur, fadeDur });
    events?.onWarnBeep?.();

    const speed = 195 * Math.sqrt(tempo);
    for (let i = 0; i < 5; i++) {
      const a = 0.45 + (i / 4) * (Math.PI - 0.90);
      spawnBullet(state, {
        x: ARENA_CX,
        y: ARENA.y + 6,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: 6.5,
        style: 'orb',
        color: '#FF3355',
      });
    }
    events?.onBulletShot?.();
  } else if (step === 3) {
    // Crisp final X-lock on player + aimed spears
    spawnAngledBeam(state, target.x, target.y, 0.48, { width: 16, warnDur, fireDur, fadeDur });
    spawnAngledBeam(state, target.x, target.y, -0.48, { width: 16, warnDur, fireDur, fadeDur });
    events?.onWarnBeep?.();

    const speed = 250 * Math.sqrt(tempo);
    const sx = ARENA_CX;
    const sy = ARENA.y + 6;
    const baseA = Math.atan2(target.y - sy, target.x - sx);
    for (let i = -1; i <= 1; i++) {
      const a = baseA + i * 0.20;
      spawnBullet(state, {
        x: sx,
        y: sy,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: 5.5,
        style: 'spear',
        color: '#FACC15',
      });
    }
    events?.onBulletShot?.();
  }

  return 0.78 / Math.sqrt(tempo);
}

function stepShadowClimax(director, state, tempo, events) {
  const step = director.step;
  const target = getPlayerTarget(state);
  const slamWarn = clamp(0.85 / Math.sqrt(tempo), 0.58, 0.85);
  const beamWarn = clamp(0.66 / Math.sqrt(tempo), 0.46, 0.66);

  if (step === 0) {
    // Left fist slam + fast aimed crimson burst
    director.bossGesture = 'slam_left';
    spawnSlam(state, {
      x: target.x + target.vx * 0.14,
      y: target.y + target.vy * 0.14,
      radius: 60,
      hand: 'left',
      warnDur: slamWarn,
      impactDur: 0.28,
      fadeDur: 0.30,
    });
    const speed = 245 * Math.sqrt(tempo);
    const baseA = Math.atan2(target.y - (ARENA.y + 6), target.x - ARENA_CX);
    for (let i = -1; i <= 1; i++) {
      const a = baseA + i * 0.20;
      spawnBullet(state, {
        x: ARENA_CX,
        y: ARENA.y + 6,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: 5.5,
        style: 'spear',
        color: '#FF3355',
      });
    }
    events?.onWarnBeep?.();
    events?.onBulletShot?.();
  } else if (step === 1) {
    // Center X-cross lasers
    director.bossGesture = 'cross';
    spawnAngledBeam(state, ARENA_CX, ARENA_CY, 0.54, { width: 16, warnDur: beamWarn, fireDur: 0.22, fadeDur: 0.20 });
    spawnAngledBeam(state, ARENA_CX, ARENA_CY, -0.54, { width: 16, warnDur: beamWarn, fireDur: 0.22, fadeDur: 0.20 });
    events?.onWarnBeep?.();
  } else if (step === 2) {
    // Right giant fist slam + 5-shard radial fan
    director.bossGesture = 'slam_right';
    spawnSlam(state, {
      x: target.x + target.vx * 0.16,
      y: target.y + target.vy * 0.16,
      radius: 66,
      hand: 'right',
      warnDur: slamWarn,
      impactDur: 0.28,
      fadeDur: 0.30,
    });
    const speed = 215 * Math.sqrt(tempo);
    const baseA = Math.atan2(target.y - (ARENA.y + 6), target.x - ARENA_CX);
    for (let i = -2; i <= 2; i++) {
      const a = baseA + i * 0.22;
      spawnBullet(state, {
        x: ARENA_CX,
        y: ARENA.y + 6,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: 5.5,
        style: 'shard',
        color: i % 2 === 0 ? '#FACC15' : '#FFFFFF',
      });
    }
    events?.onWarnBeep?.();
    events?.onBulletShot?.();
  } else if (step === 3) {
    // Intersecting + grid on player + sweeping blade barrier
    director.bossGesture = 'sweep';
    spawnBeam(state, {
      x1: ARENA.x,
      y1: target.y,
      x2: ARENA_RIGHT,
      y2: target.y,
      width: 15,
      warnDur: beamWarn,
      fireDur: 0.22,
      fadeDur: 0.20,
    });
    spawnBeam(state, {
      x1: target.x,
      y1: ARENA.y,
      x2: target.x,
      y2: ARENA_BOTTOM,
      width: 15,
      warnDur: beamWarn,
      fireDur: 0.22,
      fadeDur: 0.20,
    });
    spawnHorizontalSweepWall(state, {
      fromLeft: director.waveIndex % 2 === 0,
      gapCenterY: target.y < ARENA_CY ? ARENA_BOTTOM - 76 : ARENA.y + 76,
      gapHeight: 84,
      thickness: 18,
      speed: 185 * Math.sqrt(tempo),
      kind: 'blade',
    });
    events?.onWarnBeep?.();
  }

  return 0.90 / Math.sqrt(tempo);
}

/**
 * Advances the pattern director and spawns phase-appropriate hazards into `state`.
 */
export function updateDirector(director, state, dt, events) {
  if (!director || !state) return;
  const stepDt = clamp(Number(dt) || 0, 0, 0.1);
  if (stepDt <= 0) return;

  director.totalTime = (director.totalTime || 0) + stepDt;
  const tempo = computeTempo(director, state);

  // Brief cooldown beat between waves
  if (director.patternName === 'idle' || director.cooldown > 0) {
    director.cooldown -= stepDt;
    if (director.cooldown > 0) {
      director.bossGesture = 'idle';
      return;
    }
    director.cooldown = 0;
    startNextPattern(director, state);
  }

  director.patternTimer += stepDt;
  director._subTimer -= stepDt;

  if (director._subTimer <= 0) {
    let nextInterval = 0.8;
    switch (director.patternName) {
      case 'red_lasers':
        nextInterval = stepRedLasers(director, state, tempo, events);
        break;
      case 'rapid_aimed':
        nextInterval = stepRapidAimed(director, state, tempo, events);
        break;
      case 'radial_fan':
        nextInterval = stepRadialFan(director, state, tempo, events);
        break;
      case 'moving_walls':
        nextInterval = stepMovingWalls(director, state, tempo, events);
        break;
      case 'blade_corridor':
        nextInterval = stepBladeCorridor(director, state, tempo, events);
        break;
      case 'boss_slams':
        nextInterval = stepBossSlams(director, state, tempo, events);
        break;
      case 'cross_lasers':
        nextInterval = stepCrossLasers(director, state, tempo, events);
        break;
      case 'shadow_climax':
        nextInterval = stepShadowClimax(director, state, tempo, events);
        break;
      default:
        nextInterval = 0.6;
        break;
    }
    director.step += 1;
    director._subTimer = Math.max(0.12, nextInterval);
  }

  if (director.patternTimer >= director._patternDuration) {
    director.patternName = 'idle';
    director.patternTimer = 0;
    director.step = 0;
    director._subTimer = 0;
    director.bossGesture = 'idle';
    const mode = state?.mode || director.mode || 'boss';
    director.cooldown = mode === 'endless' ? clamp(0.38 / tempo, 0.20, 0.38) : 0.42;
  }
}

/**
 * Advances all active hazards (bullets, beams, walls, slams), prunes expired ones,
 * and spawns 8-way radial pixel debris bullets when giant boss slams impact.
 */
export function updateHazards(state, dt, events) {
  if (!state) return;
  const stepDt = clamp(Number(dt) || 0, 0, 0.1);
  if (stepDt <= 0) return;

  // 1. Bullets
  if (Array.isArray(state.bullets)) {
    const bullets = state.bullets;
    const margin = 48;
    let write = 0;
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      b.x += b.vx * stepDt;
      b.y += b.vy * stepDt;
      b.age = (b.age || 0) + stepDt;
      if (b.style === 'shard') {
        b.angle = (b.angle || 0) + 6.5 * stepDt;
      } else if (b.style === 'spear') {
        b.angle = Math.atan2(b.vy, b.vx);
      }

      const outOfBounds =
        b.x < ARENA.x - margin ||
        b.x > ARENA_RIGHT + margin ||
        b.y < ARENA.y - margin ||
        b.y > ARENA_BOTTOM + margin ||
        b.age > 8.5;

      if (!outOfBounds) {
        bullets[write++] = b;
      }
    }
    bullets.length = write;
  }

  // 2. Red warning line lasers / beams
  if (Array.isArray(state.beams)) {
    const beams = state.beams;
    let firedLaserThisStep = false;
    let write = 0;
    for (let i = 0; i < beams.length; i++) {
      const beam = beams[i];
      beam.timer += stepDt;

      let alive = true;
      if (beam.state === 'warn') {
        if (beam.timer >= beam.warnDur) {
          beam.state = 'fire';
          beam.timer = 0;
          if (!firedLaserThisStep) {
            firedLaserThisStep = true;
            events?.onLaserFire?.(beam);
          }
        }
      } else if (beam.state === 'fire') {
        if (beam.timer >= beam.fireDur) {
          beam.state = 'fade';
          beam.timer = 0;
        }
      } else {
        if (beam.timer >= beam.fadeDur) {
          alive = false;
        }
      }

      if (alive) {
        beams[write++] = beam;
      }
    }
    beams.length = write;
  }

  // 3. Moving bone & blade obstacle walls
  if (Array.isArray(state.walls)) {
    const walls = state.walls;
    let write = 0;
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      w.x += w.vx * stepDt;
      w.y += w.vy * stepDt;
      w.life = (w.life || 0) + stepDt;

      const expired =
        w.life >= w.maxLife ||
        w.x + w.w < ARENA.x - 320 ||
        w.x > ARENA_RIGHT + 320 ||
        w.y + w.h < ARENA.y - 320 ||
        w.y > ARENA_BOTTOM + 320;

      if (!expired) {
        walls[write++] = w;
      }
    }
    walls.length = write;
  }

  // 4. Giant Boss fist/claw slams (+ 8-way radial debris bullets on impact!)
  if (Array.isArray(state.slams)) {
    const slams = state.slams;
    let slammedThisStep = false;
    let write = 0;
    for (let i = 0; i < slams.length; i++) {
      const slam = slams[i];
      slam.timer += stepDt;

      let alive = true;
      if (slam.state === 'warn') {
        if (slam.timer >= slam.warnDur) {
          slam.state = 'impact';
          slam.timer = 0;

          if (!slam.spawnedDebris) {
            slam.spawnedDebris = true;
            const debrisCount = 8;
            const baseAngle = slam.hand === 'left' ? 0 : Math.PI / debrisCount;
            const speed = 205;
            for (let k = 0; k < debrisCount; k++) {
              const angle = baseAngle + (k / debrisCount) * Math.PI * 2;
              spawnBullet(state, {
                x: slam.x,
                y: slam.y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                radius: 5.5,
                style: k % 2 === 0 ? 'shard' : 'pellet',
                color: k % 2 === 0 ? '#FF3355' : '#FACC15',
              });
            }
          }

          if (!slammedThisStep) {
            slammedThisStep = true;
            events?.onSlamImpact?.(slam);
          }
        }
      } else if (slam.state === 'impact') {
        if (slam.timer >= slam.impactDur) {
          slam.state = 'fade';
          slam.timer = 0;
        }
      } else {
        if (slam.timer >= slam.fadeDur) {
          alive = false;
        }
      }

      if (alive) {
        slams[write++] = slam;
      }
    }
    slams.length = write;
  }
}

/**
 * Shortest Euclidean distance from point (px, py) to segment (x1, y1)-(x2, y2).
 * Used for crisp red-laser beam collision and near-miss graze detection.
 */
export function pointToSegmentDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-9) {
    return Math.hypot(px - x1, py - y1);
  }
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return Math.hypot(px - projX, py - projY);
}

/**
 * Shortest Euclidean distance from circle center (cx, cy) to axis-aligned
 * rectangle (rx, ry, rw, rh). Returns 0 when the point is inside the rectangle.
 * Used for crisp moving-wall collision and near-miss graze detection.
 */
export function circleRectDist(cx, cy, rx, ry, rw, rh) {
  const minX = rw >= 0 ? rx : rx + rw;
  const maxX = rw >= 0 ? rx + rw : rx;
  const minY = rh >= 0 ? ry : ry + rh;
  const maxY = rh >= 0 ? ry + rh : ry;
  const closestX = clamp(cx, minX, maxX);
  const closestY = clamp(cy, minY, maxY);
  return Math.hypot(cx - closestX, cy - closestY);
}
