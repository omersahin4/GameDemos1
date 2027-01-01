// Core Game State Machine, Player Movement, Takla/Dodge-Roll, Graze, 3-Heart Combat
// & Undertale Counter-Strike Minigame Engine for "Gölge Arena"

import {
  LOGICAL_W,
  LOGICAL_H,
  ARENA,
  PLAYER_RADIUS,
  GRAZE_RADIUS,
  PLAYER_SPEED,
  ROLL_DURATION,
  ROLL_IFRAMES,
  ROLL_SPEED,
  ROLL_COOLDOWN,
  GRAZE_CD_REDUCTION,
  MAX_HEARTS,
  HURT_IFRAMES,
  STRIKE_CHARGE_PER_SEC,
  STRIKE_CHARGE_PER_GRAZE,
  STRIKE_CHARGE_MAX,
  PHASES,
  STORAGE_KEY,
} from './constants.js';

import {
  createPatternDirector,
  resetDirectorForPhase,
  updateDirector,
  updateHazards,
  pointToSegmentDist,
  circleRectDist,
} from './patterns.js';

const BOSS_CENTER_X = LOGICAL_W / 2;
const BOSS_CENTER_Y = 118;
const ARENA_PADDING = PLAYER_RADIUS + 4;
const GRAZE_COMBO_WINDOW = 3.2;
const STRIKE_RESOLVE_DURATION = 0.85;
const PHASE_TRANSITION_DURATION = 1.6;
const AFTERIMAGE_INTERVAL = 0.032;

const DEFAULT_SAVE = {
  bestScore: 0,
  bestEndlessTime: 0,
  bossDefeated: false,
  bestGraze: 0,
};

function sanitizeSave(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SAVE };
  return {
    bestScore: Number.isFinite(raw.bestScore) ? Math.max(0, Math.floor(raw.bestScore)) : 0,
    bestEndlessTime: Number.isFinite(raw.bestEndlessTime) ? Math.max(0, Number(raw.bestEndlessTime.toFixed(2))) : 0,
    bossDefeated: Boolean(raw.bossDefeated),
    bestGraze: Number.isFinite(raw.bestGraze) ? Math.max(0, Math.floor(raw.bestGraze)) : 0,
  };
}

export function loadArenaSave() {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_SAVE };
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    return sanitizeSave(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function saveArenaProgress(data = {}) {
  const prev = loadArenaSave();
  const incoming = sanitizeSave(data);
  const merged = {
    bestScore: Math.max(prev.bestScore, incoming.bestScore),
    bestEndlessTime: Math.max(prev.bestEndlessTime, incoming.bestEndlessTime),
    bossDefeated: Boolean(prev.bossDefeated || incoming.bossDefeated),
    bestGraze: Math.max(prev.bestGraze, incoming.bestGraze),
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    }
  } catch {
    // Node-safe / private browsing safe
  }
  return merged;
}

function getPhaseMeta(phase) {
  const idx = Math.max(0, Math.min((PHASES?.length || 3) - 1, (Math.floor(phase) || 1) - 1));
  return PHASES[idx] || { id: 1, hp: 120, bpm: 132 };
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function createInitialPlayer() {
  return {
    x: ARENA.x + ARENA.w / 2,
    y: ARENA.y + ARENA.h / 2,
    vx: 0,
    vy: 0,
    facingX: 0,
    facingY: -1,
    walkPhase: 0,
    hp: MAX_HEARTS,
    maxHp: MAX_HEARTS,
    hurtTimer: 0,
    rolling: false,
    rollTimer: 0,
    rollCooldown: 0,
    rollDirX: 0,
    rollDirY: -1,
    afterimages: [],
  };
}

function createInitialStrikeBar() {
  return {
    active: false,
    cursor: 0,
    dir: 1,
    speed: 0.96,
    resolved: false,
    resultTimer: 0,
    rating: '',
    dmg: 0,
  };
}

function createInitialBossSlash() {
  return {
    active: false,
    timer: 0,
    maxTimer: STRIKE_RESOLVE_DURATION,
    dmg: 0,
    rating: '',
    x: BOSS_CENTER_X,
    y: BOSS_CENTER_Y,
  };
}

export function createArenaEngine() {
  let afterimageAccum = 0;
  let scoreFloatAccum = 0;

  const phase1 = getPhaseMeta(1);

  const state = {
    status: 'title', // 'title'|'playing'|'strike'|'phase_transition'|'victory'|'gameover'
    mode: 'boss', // 'boss'|'endless'
    phase: 1,
    bossHp: phase1.hp,
    bossMaxHp: phase1.hp,
    bossHurtTimer: 0,
    bossSlash: createInitialBossSlash(),
    phaseBannerTimer: 0,
    elapsed: 0,
    score: 0,
    grazeCount: 0,
    grazeCombo: 0,
    maxGrazeCombo: 0,
    grazeComboTimer: 0,
    grazeFlashTimer: 0,
    strikeCharge: 0,
    strikeBar: createInitialStrikeBar(),
    player: createInitialPlayer(),
    bullets: [],
    beams: [],
    walls: [],
    slams: [],
    particles: [],
    floatingTexts: [],
    shakeTimer: 0,
    shakeMag: 0,
    hitstopTimer: 0,
    director: createPatternDirector('boss'),
    save: loadArenaSave(),
    newRecord: false,
  };

  function spawnParticles(x, y, count, opts = {}) {
    const {
      colors = ['#FFFFFF'],
      minSpeed = 50,
      maxSpeed = 190,
      minSize = 2.5,
      maxSize = 5.5,
      minLife = 0.22,
      maxLife = 0.52,
      spread = Math.PI * 2,
      baseAngle = 0,
    } = opts;

    for (let i = 0; i < count; i++) {
      const angle = baseAngle + (Math.random() - 0.5) * spread;
      const speed = minSpeed + Math.random() * (maxSpeed - minSpeed);
      const maxLifeVal = minLife + Math.random() * (maxLife - minLife);
      const color = colors[Math.floor(Math.random() * colors.length)];
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: minSize + Math.random() * (maxSize - minSize),
        color,
        life: maxLifeVal,
        maxLife: maxLifeVal,
        alpha: 1,
      });
    }

    if (state.particles.length > 260) {
      state.particles.splice(0, state.particles.length - 260);
    }
  }

  function spawnFloatingText(x, y, text, color = '#FFFFFF', size = 14, duration = 0.72) {
    state.floatingTexts.push({
      x,
      y,
      vy: -44,
      text,
      color,
      size,
      life: duration,
      maxLife: duration,
      alpha: 1,
    });

    if (state.floatingTexts.length > 40) {
      state.floatingTexts.splice(0, state.floatingTexts.length - 40);
    }
  }

  function dissolveHazardsIntoSparks() {
    for (const b of state.bullets) {
      spawnParticles(b.x, b.y, 2, {
        colors: ['#FFD84D', '#FFFFFF'],
        minSpeed: 30,
        maxSpeed: 110,
        minSize: 2,
        maxSize: 4,
        minLife: 0.2,
        maxLife: 0.42,
      });
    }
    for (const beam of state.beams) {
      const mx = (beam.x1 + beam.x2) * 0.5;
      const my = (beam.y1 + beam.y2) * 0.5;
      spawnParticles(mx, my, 5, {
        colors: ['#FFD84D', '#FFF0A0'],
        minSpeed: 40,
        maxSpeed: 130,
        minSize: 2.5,
        maxSize: 4.5,
      });
    }
    for (const wall of state.walls) {
      spawnParticles(wall.x + wall.w * 0.5, wall.y + wall.h * 0.5, 4, {
        colors: ['#FFD84D', '#FFFFFF'],
        minSpeed: 35,
        maxSpeed: 120,
        minSize: 2.5,
        maxSize: 5,
      });
    }
    for (const slam of state.slams) {
      spawnParticles(slam.x, slam.y, 6, {
        colors: ['#FFD84D', '#FF8844'],
        minSpeed: 45,
        maxSpeed: 140,
        minSize: 3,
        maxSize: 5.5,
      });
    }

    state.bullets.length = 0;
    state.beams.length = 0;
    state.walls.length = 0;
    state.slams.length = 0;
  }

  function persistProgress(didDefeatBoss = false) {
    const prevBestScore = state.save.bestScore || 0;
    const prevBestTime = state.save.bestEndlessTime || 0;
    const finalScore = Math.floor(state.score);
    const isEndless = state.mode === 'endless';

    state.newRecord = finalScore > prevBestScore || (isEndless && state.elapsed > prevBestTime);
    state.save = saveArenaProgress({
      bestScore: finalScore,
      bestEndlessTime: isEndless ? state.elapsed : prevBestTime,
      bossDefeated: didDefeatBoss || state.save.bossDefeated,
      bestGraze: Math.max(state.grazeCount, state.save.bestGraze || 0),
    });
  }

  function clearHazards() {
    state.bullets.length = 0;
    state.beams.length = 0;
    state.walls.length = 0;
    state.slams.length = 0;
  }

  function startGame(mode = 'boss') {
    const normalizedMode = mode === 'endless' ? 'endless' : 'boss';
    const meta = getPhaseMeta(1);

    state.status = 'playing';
    state.mode = normalizedMode;
    state.phase = 1;
    state.bossHp = meta.hp;
    state.bossMaxHp = meta.hp;
    state.bossHurtTimer = 0;
    state.bossSlash = createInitialBossSlash();
    state.phaseBannerTimer = 0;
    state.elapsed = 0;
    state.score = 0;
    state.grazeCount = 0;
    state.grazeCombo = 0;
    state.maxGrazeCombo = 0;
    state.grazeComboTimer = 0;
    state.grazeFlashTimer = 0;
    state.strikeCharge = 0;
    state.strikeBar = createInitialStrikeBar();
    state.player = createInitialPlayer();
    clearHazards();
    state.particles.length = 0;
    state.floatingTexts.length = 0;
    state.shakeTimer = 0;
    state.shakeMag = 0;
    state.hitstopTimer = 0;
    state.director = createPatternDirector(normalizedMode);
    resetDirectorForPhase(state.director, 1);
    state.save = loadArenaSave();
    state.newRecord = false;

    afterimageAccum = 0;
    scoreFloatAccum = 0;
  }

  function enterStrike(audioEvents = null) {
    dissolveHazardsIntoSparks();
    state.status = 'strike';
    state.strikeCharge = 0;
    state.player.rolling = false;
    state.player.rollTimer = 0;
    state.player.vx = 0;
    state.player.vy = 0;

    state.strikeBar = {
      active: true,
      cursor: 0.02,
      dir: 1,
      speed: 0.92 + (state.phase - 1) * 0.15,
      resolved: false,
      resultTimer: 0,
      rating: '',
      dmg: 0,
    };

    state.shakeTimer = 0.16;
    state.shakeMag = 4;
    spawnFloatingText(ARENA.x + ARENA.w / 2, ARENA.y + 38, 'SALDIRI HAZIR!', '#FFD84D', 16, 0.85);
    audioEvents?.onStrikeReady?.();
  }

  function triggerRoll(moveX = 0, moveY = 0, audioEvents = null) {
    const p = state.player;
    if (state.status !== 'playing' || p.rolling || p.rollCooldown > 0) {
      return false;
    }

    let dx = Number(moveX) || 0;
    let dy = Number(moveY) || 0;
    const len = Math.hypot(dx, dy);
    if (len > 0.01) {
      dx /= len;
      dy /= len;
    } else {
      const fLen = Math.hypot(p.facingX, p.facingY);
      if (fLen > 0.01) {
        dx = p.facingX / fLen;
        dy = p.facingY / fLen;
      } else {
        dx = 0;
        dy = -1;
      }
    }

    p.rolling = true;
    p.rollTimer = 0;
    p.rollCooldown = ROLL_COOLDOWN;
    p.rollDirX = dx;
    p.rollDirY = dy;
    p.facingX = dx;
    p.facingY = dy;
    afterimageAccum = 0;

    p.afterimages.push({
      x: p.x,
      y: p.y,
      alpha: 0.78,
      angle: Math.atan2(dy, dx),
    });

    spawnParticles(p.x, p.y, 7, {
      colors: ['#5AF7FF', '#FFFFFF'],
      minSpeed: 40,
      maxSpeed: 135,
      minSize: 2,
      maxSize: 4,
      minLife: 0.16,
      maxLife: 0.32,
      baseAngle: Math.atan2(-dy, -dx),
      spread: 1.4,
    });

    audioEvents?.onRoll?.();
    return true;
  }

  function resolveStrike(audioEvents = null, forcedWeak = false) {
    const bar = state.strikeBar;
    if (state.status !== 'strike' || bar.resolved) {
      return { ok: false, rating: '', dmg: 0 };
    }

    const dist = forcedWeak ? 0.5 : Math.abs(bar.cursor - 0.5);
    let rating = 'ZAYIF';
    let dmg = 22;
    let scoreBonus = 80;
    let textColor = '#FF8A8A';

    if (dist <= 0.07) {
      rating = 'KRİTİK!';
      dmg = 68;
      scoreBonus = 450;
      textColor = '#FFD84D';
    } else if (dist <= 0.18) {
      rating = 'GÜÇLÜ!';
      dmg = 50;
      scoreBonus = 280;
      textColor = '#55FF99';
    } else if (dist <= 0.34) {
      rating = 'İYİ';
      dmg = 36;
      scoreBonus = 160;
      textColor = '#66E3FF';
    }

    const isCrit = rating === 'KRİTİK!';
    state.bossHp = Math.max(0, state.bossHp - dmg);
    state.score += scoreBonus;

    bar.resolved = true;
    bar.resultTimer = STRIKE_RESOLVE_DURATION;
    bar.rating = rating;
    bar.dmg = dmg;

    state.bossHurtTimer = 0.65;
    state.bossSlash = {
      active: true,
      timer: STRIKE_RESOLVE_DURATION,
      maxTimer: STRIKE_RESOLVE_DURATION,
      dmg,
      rating,
      x: BOSS_CENTER_X,
      y: BOSS_CENTER_Y,
    };

    state.hitstopTimer = isCrit ? 0.085 : 0.045;
    state.shakeTimer = isCrit ? 0.38 : 0.22;
    state.shakeMag = isCrit ? 11 : 6;

    spawnParticles(BOSS_CENTER_X, BOSS_CENTER_Y, isCrit ? 28 : 16, {
      colors: isCrit ? ['#FFD84D', '#FFFFFF', '#FF2442'] : ['#FF2442', '#FFFFFF', '#FFA040'],
      minSpeed: 80,
      maxSpeed: isCrit ? 300 : 210,
      minSize: 3,
      maxSize: isCrit ? 7 : 5,
      minLife: 0.25,
      maxLife: 0.6,
    });

    spawnFloatingText(BOSS_CENTER_X, BOSS_CENTER_Y - 30, `-${dmg} ${rating}`, textColor, isCrit ? 20 : 16, 0.9);
    audioEvents?.onSlash?.(isCrit, rating, dmg);

    return { ok: true, rating, dmg };
  }

  function triggerStrikeInput(audioEvents = null) {
    return resolveStrike(audioEvents, false);
  }

  function applyPlayerDamage(audioEvents = null) {
    const p = state.player;
    if (state.status !== 'playing' && state.status !== 'phase_transition' && state.status !== 'strike') {
      return;
    }

    p.hp = Math.max(0, p.hp - 1);
    p.hurtTimer = HURT_IFRAMES;
    state.grazeCombo = 0;
    state.grazeComboTimer = 0;
    state.hitstopTimer = 0.08;
    state.shakeTimer = 0.28;
    state.shakeMag = 9;

    spawnParticles(p.x, p.y, 16, {
      colors: ['#FF2442', '#FF6B7D', '#FFFFFF'],
      minSpeed: 70,
      maxSpeed: 220,
      minSize: 2.5,
      maxSize: 5.5,
      minLife: 0.22,
      maxLife: 0.5,
    });
    spawnFloatingText(p.x, p.y - 16, '-1 ♥', '#FF2442', 16, 0.78);
    audioEvents?.onHurt?.();

    if (p.hp <= 0) {
      state.status = 'gameover';
      state.strikeBar.active = false;
      state.shakeTimer = 0.42;
      state.shakeMag = 12;
      persistProgress(false);
      audioEvents?.onGameOver?.();
    }
  }

  function triggerGraze(hazardX, hazardY, audioEvents = null) {
    const p = state.player;
    state.grazeCount += 1;
    state.grazeCombo += 1;
    state.maxGrazeCombo = Math.max(state.maxGrazeCombo, state.grazeCombo);
    state.grazeComboTimer = GRAZE_COMBO_WINDOW;
    state.grazeFlashTimer = 0.22;

    state.score += 15 * Math.min(state.grazeCombo, 10);
    p.rollCooldown = Math.max(0, p.rollCooldown - GRAZE_CD_REDUCTION);

    if (state.mode === 'boss') {
      state.strikeCharge = Math.min(STRIKE_CHARGE_MAX, state.strikeCharge + STRIKE_CHARGE_PER_GRAZE);
    }

    const sx = (p.x + hazardX) * 0.5;
    const sy = (p.y + hazardY) * 0.5;
    spawnParticles(sx, sy, 6, {
      colors: ['#5AF7FF', '#FFD84D', '#FFFFFF'],
      minSpeed: 45,
      maxSpeed: 150,
      minSize: 2,
      maxSize: 4,
      minLife: 0.16,
      maxLife: 0.34,
    });

    const label = state.grazeCombo > 1 ? `GRAZE x${state.grazeCombo}` : 'GRAZE!';
    const color = state.grazeCombo >= 5 ? '#FFD84D' : '#5AF7FF';
    spawnFloatingText(p.x, p.y - 18, label, color, 12, 0.58);
    audioEvents?.onGraze?.(state.grazeCombo);
  }

  function updateVisualFX(dt) {
    if (state.shakeTimer > 0) {
      state.shakeTimer = Math.max(0, state.shakeTimer - dt);
      if (state.shakeTimer === 0) state.shakeMag = 0;
    }
    if (state.bossHurtTimer > 0) {
      state.bossHurtTimer = Math.max(0, state.bossHurtTimer - dt);
    }
    if (state.bossSlash.active) {
      state.bossSlash.timer = Math.max(0, state.bossSlash.timer - dt);
      if (state.bossSlash.timer === 0) {
        state.bossSlash.active = false;
      }
    }
    if (state.grazeFlashTimer > 0) {
      state.grazeFlashTimer = Math.max(0, state.grazeFlashTimer - dt);
    }

    // Afterimages decay
    const imgs = state.player.afterimages;
    for (let i = imgs.length - 1; i >= 0; i--) {
      imgs[i].alpha -= dt * 3.1;
      if (imgs[i].alpha <= 0) {
        imgs.splice(i, 1);
      }
    }

    // Particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(0.08, dt);
      pt.vy *= Math.pow(0.08, dt);
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
      } else {
        pt.alpha = clamp(pt.life / pt.maxLife, 0, 1);
      }
    }

    // Floating texts
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) {
        state.floatingTexts.splice(i, 1);
      } else {
        ft.alpha = clamp(ft.life / ft.maxLife, 0, 1);
      }
    }
  }

  function updatePlayerMovement(dt, input, audioEvents) {
    const p = state.player;
    const moveX = Number(input?.moveX) || 0;
    const moveY = Number(input?.moveY) || 0;

    if (p.hurtTimer > 0) {
      p.hurtTimer = Math.max(0, p.hurtTimer - dt);
    }
    if (p.rollCooldown > 0) {
      p.rollCooldown = Math.max(0, p.rollCooldown - dt);
    }

    if (input?.rollPressed && state.status === 'playing') {
      triggerRoll(moveX, moveY, audioEvents);
    }

    if (p.rolling) {
      p.rollTimer += dt;
      const progress = clamp(p.rollTimer / ROLL_DURATION, 0, 1);
      const speedMult = progress < 0.75 ? 1.04 : 1.04 - ((progress - 0.75) / 0.25) * 0.36;
      const speed = ROLL_SPEED * speedMult;

      p.vx = p.rollDirX * speed;
      p.vy = p.rollDirY * speed;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      afterimageAccum += dt;
      if (afterimageAccum >= AFTERIMAGE_INTERVAL) {
        afterimageAccum -= AFTERIMAGE_INTERVAL;
        p.afterimages.push({
          x: p.x,
          y: p.y,
          alpha: 0.72,
          angle: Math.atan2(p.rollDirY, p.rollDirX),
        });
      }

      if (p.rollTimer >= ROLL_DURATION) {
        p.rolling = false;
        p.rollTimer = 0;
      }
    } else {
      const len = Math.hypot(moveX, moveY);
      if (len > 0.01) {
        const nx = moveX / len;
        const ny = moveY / len;
        p.vx = nx * PLAYER_SPEED;
        p.vy = ny * PLAYER_SPEED;
        p.facingX = nx;
        p.facingY = ny;
        p.walkPhase += dt * 14;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else {
        p.vx = 0;
        p.vy = 0;
      }
    }

    // Clamp cleanly inside ARENA walls
    p.x = clamp(p.x, ARENA.x + ARENA_PADDING, ARENA.x + ARENA.w - ARENA_PADDING);
    p.y = clamp(p.y, ARENA.y + ARENA_PADDING, ARENA.y + ARENA.h - ARENA_PADDING);
  }

  function runCollisionAndGrazePass(audioEvents) {
    const p = state.player;
    const px = p.x;
    const py = p.y;
    const isRollInvuln = p.rolling && p.rollTimer < ROLL_IFRAMES;
    let isInvuln = p.hurtTimer > 0 || isRollInvuln;

    // 1. Bullets
    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const b = state.bullets[i];
      const br = b.radius || 6;
      const dist = Math.hypot(px - b.x, py - b.y);

      if (!isInvuln && dist <= PLAYER_RADIUS + br) {
        b.grazed = true;
        state.bullets.splice(i, 1);
        applyPlayerDamage(audioEvents);
        isInvuln = true;
        if (state.status !== 'playing') return;
        continue;
      }

      if (!b.grazed && p.hurtTimer <= 0 && dist <= GRAZE_RADIUS + br) {
        b.grazed = true;
        triggerGraze(b.x, b.y, audioEvents);
      }
    }

    // 2. Firing Beams
    for (let i = 0; i < state.beams.length; i++) {
      const beam = state.beams[i];
      if (beam.state !== 'fire') continue;
      const halfW = (beam.width || 14) * 0.5;
      const dist = pointToSegmentDist(px, py, beam.x1, beam.y1, beam.x2, beam.y2);

      if (!isInvuln && dist <= PLAYER_RADIUS + halfW * 0.85) {
        beam.grazed = true;
        applyPlayerDamage(audioEvents);
        isInvuln = true;
        if (state.status !== 'playing') return;
        continue;
      }

      if (!beam.grazed && p.hurtTimer <= 0 && dist <= GRAZE_RADIUS + halfW) {
        beam.grazed = true;
        triggerGraze((beam.x1 + beam.x2) * 0.5, (beam.y1 + beam.y2) * 0.5, audioEvents);
      }
    }

    // 3. Moving Obstacle Walls
    for (let i = 0; i < state.walls.length; i++) {
      const wall = state.walls[i];
      const dist = circleRectDist(px, py, wall.x, wall.y, wall.w, wall.h);

      if (!isInvuln && dist <= PLAYER_RADIUS) {
        wall.grazed = true;
        applyPlayerDamage(audioEvents);
        isInvuln = true;
        if (state.status !== 'playing') return;
        continue;
      }

      if (!wall.grazed && p.hurtTimer <= 0 && dist <= GRAZE_RADIUS) {
        wall.grazed = true;
        triggerGraze(wall.x + wall.w * 0.5, wall.y + wall.h * 0.5, audioEvents);
      }
    }

    // 4. Boss Fist/Claw Slams
    for (let i = 0; i < state.slams.length; i++) {
      const slam = state.slams[i];
      if (slam.state !== 'impact') continue;
      const sr = slam.radius || 58;
      const dist = Math.hypot(px - slam.x, py - slam.y);

      if (!isInvuln && dist <= PLAYER_RADIUS + sr * 0.88) {
        slam.grazed = true;
        applyPlayerDamage(audioEvents);
        isInvuln = true;
        if (state.status !== 'playing') return;
        continue;
      }

      if (!slam.grazed && p.hurtTimer <= 0 && dist <= GRAZE_RADIUS + sr) {
        slam.grazed = true;
        triggerGraze(slam.x, slam.y, audioEvents);
      }
    }
  }

  function step(dt, input = {}, audioEvents = null) {
    const safeDt = clamp(Number(dt) || 0, 0, 0.05);
    if (safeDt <= 0) return state;

    // Hitstop pauses gameplay simulation briefly for crunchy impact feel
    if (state.hitstopTimer > 0) {
      state.hitstopTimer = Math.max(0, state.hitstopTimer - safeDt);
      if (state.shakeTimer > 0) {
        state.shakeTimer = Math.max(0, state.shakeTimer - safeDt * 0.5);
      }
      return state;
    }

    updateVisualFX(safeDt);

    if (state.status === 'title' || state.status === 'victory' || state.status === 'gameover') {
      return state;
    }

    if (state.status === 'phase_transition') {
      state.phaseBannerTimer = Math.max(0, state.phaseBannerTimer - safeDt);
      updatePlayerMovement(safeDt, { ...input, rollPressed: false }, audioEvents);
      if (state.phaseBannerTimer <= 0) {
        state.status = 'playing';
      }
      return state;
    }

    if (state.status === 'strike') {
      const bar = state.strikeBar;
      if (!bar.resolved) {
        if (input?.strikePressed) {
          resolveStrike(audioEvents, false);
        } else {
          bar.cursor += bar.dir * bar.speed * safeDt;
          if (bar.cursor >= 1) {
            bar.cursor = 1;
            resolveStrike(audioEvents, true);
          } else if (bar.cursor <= 0) {
            bar.cursor = 0;
            resolveStrike(audioEvents, true);
          }
        }
      } else {
        bar.resultTimer -= safeDt;
        if (bar.resultTimer <= 0) {
          bar.active = false;
          state.bossSlash.active = false;

          if (state.bossHp <= 0) {
            if (state.phase < 3) {
              state.phase += 1;
              const nextMeta = getPhaseMeta(state.phase);
              state.bossMaxHp = nextMeta.hp;
              state.bossHp = nextMeta.hp;
              state.phaseBannerTimer = PHASE_TRANSITION_DURATION;
              state.status = 'phase_transition';
              clearHazards();
              resetDirectorForPhase(state.director, state.phase);
              state.shakeTimer = 0.35;
              state.shakeMag = 8;

              spawnParticles(BOSS_CENTER_X, BOSS_CENTER_Y, 26, {
                colors: ['#FFD84D', '#FF2442', '#FFFFFF'],
                minSpeed: 70,
                maxSpeed: 260,
                minSize: 3,
                maxSize: 6.5,
                minLife: 0.35,
                maxLife: 0.7,
              });
              audioEvents?.onPhaseChange?.(state.phase);
            } else {
              state.status = 'victory';
              state.score += 1500 + state.player.hp * 300;
              clearHazards();
              persistProgress(true);
              spawnParticles(BOSS_CENTER_X, BOSS_CENTER_Y, 42, {
                colors: ['#FFD84D', '#5AF7FF', '#FFFFFF', '#FF2442'],
                minSpeed: 90,
                maxSpeed: 320,
                minSize: 3,
                maxSize: 7,
                minLife: 0.45,
                maxLife: 1.0,
              });
              audioEvents?.onVictory?.();
            }
          } else {
            state.status = 'playing';
            if (state.director && typeof state.director.cooldown === 'number') {
              state.director.cooldown = Math.max(state.director.cooldown, 0.5);
            }
          }
        }
      }
      return state;
    }

    // Main active 'playing' simulation
    state.elapsed += safeDt;

    if (state.grazeComboTimer > 0) {
      state.grazeComboTimer = Math.max(0, state.grazeComboTimer - safeDt);
      if (state.grazeComboTimer === 0) {
        state.grazeCombo = 0;
      }
    }

    // Endless mode score & escalating phase tempo
    if (state.mode === 'endless') {
      scoreFloatAccum += safeDt * 25;
      if (scoreFloatAccum >= 1) {
        const whole = Math.floor(scoreFloatAccum);
        state.score += whole;
        scoreFloatAccum -= whole;
      }
      const targetEndlessPhase = state.elapsed >= 45 ? 3 : state.elapsed >= 20 ? 2 : 1;
      if (targetEndlessPhase !== state.phase) {
        state.phase = targetEndlessPhase;
        audioEvents?.onPhaseChange?.(state.phase);
      }
    } else {
      // Gentle survival score in boss mode
      scoreFloatAccum += safeDt * 10;
      if (scoreFloatAccum >= 1) {
        const whole = Math.floor(scoreFloatAccum);
        state.score += whole;
        scoreFloatAccum -= whole;
      }
    }

    updatePlayerMovement(safeDt, input, audioEvents);

    // Advance boss pattern director & hazards
    const patternEvents = {
      onWarnBeep: () => audioEvents?.onWarnBeep?.(),
      onLaserFire: () => audioEvents?.onLaserFire?.(),
      onBulletShot: () => audioEvents?.onBulletShot?.(),
      onSlamImpact: () => {
        state.shakeTimer = Math.max(state.shakeTimer, 0.24);
        state.shakeMag = Math.max(state.shakeMag, 8);
        audioEvents?.onSlamImpact?.();
      },
    };

    updateDirector(state.director, state, safeDt, patternEvents);
    updateHazards(state, safeDt, patternEvents);

    runCollisionAndGrazePass(audioEvents);
    if (state.status !== 'playing') {
      return state;
    }

    // Boss mode Undertale Strike charge accumulation
    if (state.mode === 'boss') {
      state.strikeCharge = Math.min(STRIKE_CHARGE_MAX, state.strikeCharge + STRIKE_CHARGE_PER_SEC * safeDt);
      if (state.strikeCharge >= STRIKE_CHARGE_MAX) {
        enterStrike(audioEvents);
      }
    }

    return state;
  }

  // ---- Test & Verification Helpers ----

  function setPhase(p, audioEvents = null) {
    const target = clamp(Math.floor(Number(p) || 1), 1, 3);
    if (state.status === 'title' || state.status === 'gameover' || state.status === 'victory') {
      startGame('boss');
    }
    const meta = getPhaseMeta(target);
    state.phase = target;
    state.bossMaxHp = meta.hp;
    state.bossHp = meta.hp;
    state.bossHurtTimer = 0;
    state.bossSlash.active = false;
    state.strikeBar.active = false;
    state.strikeCharge = 0;
    state.phaseBannerTimer = 0;
    state.status = 'playing';
    clearHazards();
    resetDirectorForPhase(state.director, target);
    audioEvents?.onPhaseChange?.(target);
    return state;
  }

  function forceStartStrike(audioEvents = null) {
    if (state.status === 'title' || state.status === 'gameover' || state.status === 'victory') {
      startGame('boss');
    }
    state.mode = 'boss';
    state.strikeCharge = STRIKE_CHARGE_MAX;
    enterStrike(audioEvents);
    return state;
  }

  function applyDebugDamage(audioEvents = null) {
    if (state.status === 'title') {
      startGame('boss');
    }
    if (state.status === 'gameover' || state.status === 'victory') {
      return state;
    }
    state.player.hurtTimer = 0;
    state.player.rolling = false;
    applyPlayerDamage(audioEvents);
    return state;
  }

  function forceVictory(audioEvents = null) {
    if (state.status === 'title') {
      startGame('boss');
    }
    state.mode = 'boss';
    state.phase = 3;
    state.bossHp = 0;
    state.strikeBar.active = false;
    state.bossSlash.active = false;
    clearHazards();
    state.score = Math.max(state.score, 2400);
    state.status = 'victory';
    persistProgress(true);
    spawnParticles(BOSS_CENTER_X, BOSS_CENTER_Y, 36, {
      colors: ['#FFD84D', '#5AF7FF', '#FFFFFF', '#FF2442'],
      minSpeed: 80,
      maxSpeed: 300,
      minSize: 3,
      maxSize: 6.5,
    });
    audioEvents?.onVictory?.();
    return state;
  }

  function getState() {
    return state;
  }

  return {
    getState,
    startGame,
    triggerRoll,
    triggerStrikeInput,
    step,
    setPhase,
    forceStartStrike,
    applyDebugDamage,
    forceVictory,
  };
}
