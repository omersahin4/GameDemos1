/**
 * ROG — Modular Souls-like Player State Machine, Enemy AI, Combat Engine & Persistence
 * Cleanly decoupled from DOM/Canvas so it can be simulated headlessly in Node and rendered
 * at any resolution with swappable pixel-art sprites.
 */

import {
  TILE_SIZE,
  GRAVITY,
  STORAGE_KEY,
  PLAYER_CFG,
  WEAPONS,
  ENEMY_TYPES,
  PLAYER_STATES,
  ENEMY_STATES,
} from './config.js';
import { LEVEL_1, createLevelInstance } from './level1.js';

const MAX_FALL_SPEED = 520;
const CAPE_NODE_COUNT = 5;
const CAPE_SEG_LEN = 4.6;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function defaultSave() {
  return {
    level1Cleared: false,
    bestTime: null,
    totalParries: 0,
    kills: 0,
  };
}

/**
 * Node-safe localStorage loader for ROG progress.
 */
export function loadRogSave() {
  const base = defaultSave();
  try {
    if (typeof localStorage === 'undefined' || !localStorage) return base;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return base;
    return {
      level1Cleared: Boolean(parsed.level1Cleared),
      bestTime:
        typeof parsed.bestTime === 'number' && Number.isFinite(parsed.bestTime) && parsed.bestTime > 0
          ? parsed.bestTime
          : null,
      totalParries:
        typeof parsed.totalParries === 'number' && Number.isFinite(parsed.totalParries)
          ? Math.max(0, Math.floor(parsed.totalParries))
          : 0,
      kills:
        typeof parsed.kills === 'number' && Number.isFinite(parsed.kills)
          ? Math.max(0, Math.floor(parsed.kills))
          : 0,
    };
  } catch {
    return base;
  }
}

/**
 * Node-safe localStorage saver for ROG progress.
 */
export function saveRogProgress(data = {}) {
  const prev = loadRogSave();
  const nextBestTime = (() => {
    const incoming =
      typeof data.bestTime === 'number' && Number.isFinite(data.bestTime) && data.bestTime > 0
        ? Math.round(data.bestTime * 100) / 100
        : null;
    if (incoming === null) return prev.bestTime;
    if (prev.bestTime === null) return incoming;
    return Math.min(prev.bestTime, incoming);
  })();

  const merged = {
    level1Cleared: Boolean(prev.level1Cleared || data.level1Cleared),
    bestTime: nextBestTime,
    totalParries:
      typeof data.totalParries === 'number' && Number.isFinite(data.totalParries)
        ? Math.max(prev.totalParries, Math.floor(data.totalParries))
        : prev.totalParries,
    kills:
      typeof data.kills === 'number' && Number.isFinite(data.kills)
        ? Math.max(prev.kills, Math.floor(data.kills))
        : prev.kills,
  };

  try {
    if (typeof localStorage !== 'undefined' && localStorage) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    }
  } catch {
    // Ignore storage quota / sandbox exceptions cleanly
  }
  return merged;
}

function getDefaultWeapon() {
  if (WEAPONS && WEAPONS.ashen_longsword) return WEAPONS.ashen_longsword;
  const keys = Object.keys(WEAPONS || {});
  return keys.length > 0 ? WEAPONS[keys[0]] : null;
}

function createCapeNodes(x, y, w, facing) {
  const anchorX = x + w * 0.5 - facing * 4;
  const anchorY = y + 8;
  const nodes = [];
  for (let i = 0; i < CAPE_NODE_COUNT; i++) {
    nodes.push({
      x: anchorX - facing * i * 2.4,
      y: anchorY + i * 3.8,
    });
  }
  return nodes;
}

function createPlayer(spawn) {
  const x = spawn.x;
  const y = spawn.y;
  const w = PLAYER_CFG.width;
  const h = PLAYER_CFG.height;
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    w,
    h,
    facing: 1,
    state: PLAYER_STATES.IDLE,
    stateTimer: 0,
    grounded: true,
    standingOnOneWay: false,
    coyoteTimer: PLAYER_CFG.coyoteTime,
    jumpBuffer: 0,
    dropThroughTimer: 0,
    hp: PLAYER_CFG.maxHp,
    maxHp: PLAYER_CFG.maxHp,
    hpTrail: PLAYER_CFG.maxHp,
    hpTrailDelay: 0,
    stamina: PLAYER_CFG.maxStamina,
    maxStamina: PLAYER_CFG.maxStamina,
    staminaTrail: PLAYER_CFG.maxStamina,
    staminaTrailDelay: 0,
    staminaRegenDelay: 0,
    staminaExhaustedTimer: 0,
    estus: PLAYER_CFG.maxEstus,
    maxEstus: PLAYER_CFG.maxEstus,
    estusHealedThisDrink: false,
    comboQueued: false,
    bufferedAttackTimer: 0,
    bufferedRollTimer: 0,
    attackHitIds: new Set(),
    activeSlashArc: null,
    parryWindowTimer: 0,
    blocking: false,
    invulnTimer: 0,
    hurtFlashTimer: 0,
    hurtDuration: 0.28,
    rollDir: 1,
    animTime: 0,
    capeNodes: createCapeNodes(x, y, w, 1),
  };
}

function createEnemyRuntime(spawnDef) {
  const archetype = ENEMY_TYPES[spawnDef.type] || ENEMY_TYPES.hollow_swordsman;
  return {
    id: spawnDef.id,
    type: archetype.id,
    name: archetype.name,
    spritePrefix: archetype.spritePrefix,
    x: spawnDef.x,
    y: spawnDef.y,
    vx: 0,
    vy: 0,
    w: archetype.width,
    h: archetype.height,
    facing: -1,
    state: ENEMY_STATES.PATROL,
    stateTimer: 0,
    hp: archetype.maxHp,
    maxHp: archetype.maxHp,
    hpTrail: archetype.maxHp,
    hpTrailDelay: 0,
    patrolMinX: spawnDef.patrolMinX,
    patrolMaxX: spawnDef.patrolMaxX,
    patrolDir: -1,
    speed: archetype.speed,
    chaseSpeed: archetype.chaseSpeed,
    aggroRange: archetype.aggroRange,
    attackRange: archetype.attackRange,
    damage: archetype.damage,
    windupDur: archetype.windupDur,
    parryStart: archetype.parryStart,
    activeDur: archetype.activeDur,
    recoverDur: archetype.recoverDur,
    stunDur: archetype.stunDur,
    attackHasHit: false,
    telegraphFlash: 0,
    telegraphSoundPlayed: false,
    hurtFlashTimer: 0,
    hurtDuration: 0.24,
    attackCooldown: 0,
    grounded: true,
    animTime: 0,
    deathAlpha: 1,
  };
}

/**
 * Checks whether a point directly below (probeX, footY) has support from a solid or one-way platform.
 */
function hasFloorSupportAt(level, probeX, footY) {
  if (probeX < 2 || probeX > level.width - 2) return false;
  for (let i = 0; i < level.solids.length; i++) {
    const s = level.solids[i];
    if (probeX >= s.x && probeX <= s.x + s.w && Math.abs(s.y - footY) <= 6) {
      return true;
    }
  }
  for (let i = 0; i < level.platforms.length; i++) {
    const p = level.platforms[i];
    if (probeX >= p.x && probeX <= p.x + p.w && Math.abs(p.y - footY) <= 6) {
      return true;
    }
  }
  return false;
}

/**
 * Moves an entity with AABB resolution against level solids and one-way platforms.
 */
function moveAndCollide(entity, level, dt, ignoreOneWay = false) {
  const prevTop = entity.y;
  const prevBottom = entity.y + entity.h;

  // Horizontal integration + solid wall resolution
  entity.x += entity.vx * dt;
  entity.x = clamp(entity.x, 0, level.width - entity.w);

  for (let i = 0; i < level.solids.length; i++) {
    const s = level.solids[i];
    if (entity.y + entity.h > s.y + 1 && entity.y < s.y + s.h - 1) {
      if (entity.x + entity.w > s.x && entity.x < s.x + s.w) {
        if (entity.vx > 0) {
          entity.x = s.x - entity.w;
          entity.vx = 0;
        } else if (entity.vx < 0) {
          entity.x = s.x + s.w;
          entity.vx = 0;
        }
      }
    }
  }

  // Vertical integration + gravity
  entity.vy = Math.min(MAX_FALL_SPEED, entity.vy + GRAVITY * dt);
  entity.y += entity.vy * dt;

  let grounded = false;
  let onOneWay = false;

  // Solid vertical resolution
  for (let i = 0; i < level.solids.length; i++) {
    const s = level.solids[i];
    if (entity.x + entity.w > s.x + 1 && entity.x < s.x + s.w - 1) {
      if (entity.vy >= 0 && prevBottom <= s.y + 6 && entity.y + entity.h >= s.y) {
        entity.y = s.y - entity.h;
        entity.vy = 0;
        grounded = true;
        onOneWay = false;
      } else if (entity.vy < 0 && prevTop >= s.y + s.h - 6 && entity.y <= s.y + s.h) {
        entity.y = s.y + s.h;
        entity.vy = 0;
      }
    }
  }

  // One-way platform landing (only when falling and not dropping through)
  if (!grounded && !ignoreOneWay && entity.vy >= 0) {
    for (let i = 0; i < level.platforms.length; i++) {
      const p = level.platforms[i];
      if (entity.x + entity.w > p.x + 1 && entity.x < p.x + p.w - 1) {
        if (prevBottom <= p.y + 6 && entity.y + entity.h >= p.y) {
          entity.y = p.y - entity.h;
          entity.vy = 0;
          grounded = true;
          onOneWay = true;
          break;
        }
      }
    }
  }

  // Safety guard against falling below map floor
  if (entity.y + entity.h > level.height + TILE_SIZE * 2) {
    entity.y = level.groundY - entity.h;
    entity.vy = 0;
    grounded = true;
    onOneWay = false;
  }

  entity.grounded = grounded;
  if ('standingOnOneWay' in entity) {
    entity.standingOnOneWay = onOneWay;
  }
}

/**
 * Updates 5-node flowing cape cloth physics anchored to the knight's shoulders.
 */
function updateCapePhysics(player, dt, time) {
  const nodes = player.capeNodes;
  if (!nodes || nodes.length === 0) return;

  const isRolling = player.state === PLAYER_STATES.ROLL;
  const isDead = player.state === PLAYER_STATES.DEAD;
  const anchorX = player.x + player.w * 0.5 - player.facing * (isRolling ? 2 : 4);
  const anchorY = player.y + (isDead ? player.h - 5 : isRolling ? 14 : 8);

  nodes[0].x = anchorX;
  nodes[0].y = anchorY;

  // Ambient ember wind plus movement drag
  const windBase = -player.facing * 22 - player.vx * 0.34;
  const droopY = isDead ? 3 : 28 - Math.min(20, Math.abs(player.vx) * 0.12);

  for (let i = 1; i < nodes.length; i++) {
    const prev = nodes[i - 1];
    const curr = nodes[i];

    const flutter = Math.sin(time * 7.2 + i * 1.15) * (5 + i * 2.2);
    const lift = Math.cos(time * 5.4 + i * 0.85) * 4;

    const targetX = prev.x + (windBase + flutter) * dt * 4.5 - player.facing * (CAPE_SEG_LEN * 0.55);
    const targetY = prev.y + (droopY + lift - player.vy * 0.16) * dt * 3.8 + (isDead ? 0.5 : CAPE_SEG_LEN * 0.55);

    const follow = Math.min(1, dt * 16);
    curr.x += (targetX - curr.x) * follow;
    curr.y += (targetY - curr.y) * follow;

    // Enforce fixed cloth segment length
    const dx = curr.x - prev.x;
    const dy = curr.y - prev.y;
    const dist = Math.hypot(dx, dy) || 0.001;
    if (dist > CAPE_SEG_LEN) {
      curr.x = prev.x + (dx / dist) * CAPE_SEG_LEN;
      curr.y = prev.y + (dy / dist) * CAPE_SEG_LEN;
    }
  }
}

function getAttackComboIndex(playerState) {
  if (playerState === PLAYER_STATES.ATTACK1) return 0;
  if (playerState === PLAYER_STATES.ATTACK2) return 1;
  if (playerState === PLAYER_STATES.ATTACK3) return 2;
  return -1;
}

function isAttackState(playerState) {
  return (
    playerState === PLAYER_STATES.ATTACK1 ||
    playerState === PLAYER_STATES.ATTACK2 ||
    playerState === PLAYER_STATES.ATTACK3
  );
}

/**
 * Creates a modular Souls-like game engine instance for ROG.
 */
export function createGameEngine(levelData = LEVEL_1) {
  const weapon = getDefaultWeapon();

  let state = null;

  function buildFreshState(initialStatus) {
    const level = createLevelInstance(levelData);
    const player = createPlayer(level.playerSpawn);
    const enemies = level.enemies.map(createEnemyRuntime);
    return {
      status: initialStatus,
      time: 0,
      level,
      weapon,
      player,
      enemies,
      particles: [],
      slashArcs: [],
      floatingTexts: [],
      hitstopTimer: 0,
      shakeTimer: 0,
      shakeMag: 0,
      parryFlashTimer: 0,
      deathTimer: 0,
      stats: {
        kills: 0,
        parries: 0,
        blocks: 0,
        dodges: 0,
        estusUsed: 0,
        elapsed: 0,
      },
      save: loadRogSave(),
    };
  }

  state = buildFreshState('title');

  // --- VFX Spawners ---

  function spawnParticles(x, y, count, opts = {}) {
    const {
      color = '#ffd166',
      altColor = null,
      speedMin = 30,
      speedMax = 110,
      angleMin = 0,
      angleMax = Math.PI * 2,
      lifeMin = 0.18,
      lifeMax = 0.45,
      sizeMin = 1,
      sizeMax = 2.5,
      gravity = 260,
      kind = 'spark',
    } = opts;

    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 0.5;
      const jitter = ((i * 73 + Math.floor(state.time * 1000)) % 100) / 100;
      const angle = angleMin + (angleMax - angleMin) * ((t * 0.65 + jitter * 0.35) % 1);
      const speed = speedMin + (speedMax - speedMin) * jitter;
      const life = lifeMin + (lifeMax - lifeMin) * (1 - jitter * 0.5);
      const size = sizeMin + (sizeMax - sizeMin) * ((i % 3) / 2);

      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size,
        color: altColor && i % 2 === 1 ? altColor : color,
        alpha: 1,
        life,
        maxLife: life,
        gravity,
        kind,
      });
    }
  }

  function spawnFloatingText(x, y, text, color = '#f4e8d1', scale = 1) {
    state.floatingTexts.push({
      x,
      y,
      vy: -28,
      text,
      color,
      life: 0.78,
      maxLife: 0.78,
      scale,
    });
  }

  function addShake(duration, mag) {
    state.shakeTimer = Math.max(state.shakeTimer, duration);
    state.shakeMag = Math.max(state.shakeMag, mag);
  }

  // --- Stamina & Death / Victory Helpers ---

  function consumeStamina(amount) {
    const p = state.player;
    p.stamina = Math.max(0, p.stamina - amount);
    p.staminaRegenDelay = PLAYER_CFG.staminaDelay;
    p.staminaTrailDelay = 0.22;
    if (p.stamina <= 0) {
      p.staminaExhaustedTimer = 0.58;
    }
  }

  function triggerPlayerDeath(audioEvents) {
    const p = state.player;
    if (state.status === 'dead') return;
    p.hp = 0;
    p.blocking = false;
    p.parryWindowTimer = 0;
    p.comboQueued = false;
    p.state = PLAYER_STATES.DEAD;
    p.stateTimer = 0;
    p.vx *= 0.35;
    state.status = 'dead';
    state.deathTimer = 0;
    state.hitstopTimer = 0.08;
    addShake(0.32, 5);
    spawnParticles(p.x + p.w * 0.5, p.y + p.h * 0.45, 18, {
      color: '#c92a2a',
      altColor: '#5c1419',
      speedMin: 25,
      speedMax: 120,
      lifeMin: 0.35,
      lifeMax: 0.8,
      gravity: 220,
      kind: 'blood',
    });
    audioEvents?.onPlayerDeath?.();
  }

  function triggerVictory(audioEvents) {
    if (state.status === 'victory') return;
    state.status = 'victory';
    state.player.vx = 0;
    state.player.blocking = false;
    state.player.parryWindowTimer = 0;
    state.player.state = PLAYER_STATES.IDLE;

    state.save = saveRogProgress({
      level1Cleared: true,
      bestTime: Math.max(0.1, state.stats.elapsed),
      totalParries: (state.save.totalParries || 0),
      kills: (state.save.kills || 0),
    });

    const g = state.level.goal;
    spawnParticles(g.x + g.w * 0.5, g.y + g.h * 0.5, 24, {
      color: '#ffe08a',
      altColor: '#ff9f43',
      speedMin: 20,
      speedMax: 95,
      lifeMin: 0.45,
      lifeMax: 1.0,
      gravity: -35,
      kind: 'estus',
    });
    audioEvents?.onVictory?.();
  }

  // --- Attack, Parry, Block & Damage Resolution ---

  function startPlayerAttack(comboIndex, moveDir, audioEvents) {
    const p = state.player;
    const combo = weapon.combos[comboIndex];
    if (!combo) return false;

    if (p.stamina <= 0) {
      audioEvents?.onStaminaEmpty?.();
      return false;
    }

    if (moveDir !== 0) p.facing = moveDir;
    consumeStamina(combo.stamina);

    p.blocking = false;
    p.parryWindowTimer = 0;
    p.comboQueued = false;
    p.attackHitIds = new Set();
    p.activeSlashArc = null;
    p.stateTimer = 0;
    p.state =
      comboIndex === 0
        ? PLAYER_STATES.ATTACK1
        : comboIndex === 1
          ? PLAYER_STATES.ATTACK2
          : PLAYER_STATES.ATTACK3;

    // Subtle Dark Souls forward step lunge
    const lunge = comboIndex === 2 ? 74 : 46;
    p.vx = p.facing * lunge;

    audioEvents?.onSwordSwing?.(comboIndex);
    return true;
  }

  function executePerfectParry(enemy, audioEvents) {
    const p = state.player;
    enemy.attackHasHit = true;
    enemy.state = ENEMY_STATES.STUNNED;
    enemy.stateTimer = 0;
    enemy.telegraphFlash = 0;
    enemy.vx = -enemy.facing * 90;

    // Zero HP damage, zero stamina loss, +14 stamina refund!
    p.stamina = Math.min(p.maxStamina, p.stamina + PLAYER_CFG.parryStaminaRefund);
    p.staminaTrail = Math.max(p.staminaTrail, p.stamina);
    p.staminaRegenDelay = 0;
    p.staminaExhaustedTimer = 0;
    p.parryWindowTimer = 0;
    p.invulnTimer = Math.max(p.invulnTimer, 0.30);

    state.hitstopTimer = 0.12;
    state.parryFlashTimer = 0.22;
    addShake(0.22, 4.6);

    const clashX = (p.x + p.w * 0.5 + enemy.x + enemy.w * 0.5) * 0.5;
    const clashY = p.y + p.h * 0.38;
    spawnParticles(clashX, clashY, 20, {
      color: '#fff3b0',
      altColor: '#ffb703',
      speedMin: 55,
      speedMax: 165,
      lifeMin: 0.22,
      lifeMax: 0.48,
      sizeMin: 1.5,
      sizeMax: 3,
      gravity: 160,
      kind: 'parry',
    });
    spawnFloatingText(clashX, clashY - 14, 'PARRY!', '#ffe066', 1.35);

    state.stats.parries += 1;
    state.save = saveRogProgress({
      totalParries: (state.save.totalParries || 0) + 1,
    });

    audioEvents?.onParry?.();
  }

  function resolveEnemyHitOnPlayer(enemy, audioEvents) {
    const p = state.player;
    if (p.state === PLAYER_STATES.DEAD || state.status !== 'playing') return;

    enemy.attackHasHit = true;

    // 1. Dodge roll i-frames or post-hurt invulnerability -> DODGED!
    if (p.invulnTimer > 0) {
      if (p.state === PLAYER_STATES.ROLL) {
        state.stats.dodges += 1;
        spawnParticles(p.x + p.w * 0.5, p.y + p.h * 0.7, 6, {
          color: '#cbd5e1',
          speedMin: 15,
          speedMax: 55,
          lifeMin: 0.15,
          lifeMax: 0.3,
          gravity: 40,
          kind: 'dust',
        });
      }
      return;
    }

    // 2. Active Parry Window -> PERFECT PARRY!
    if (p.parryWindowTimer > 0) {
      executePerfectParry(enemy, audioEvents);
      return;
    }

    const pushDir = p.x + p.w * 0.5 >= enemy.x + enemy.w * 0.5 ? 1 : -1;

    // 3. Guarding / Blocking -> 80% damage reduction + stamina drain
    if (p.blocking && p.state === PLAYER_STATES.BLOCK) {
      const chipDmg = Math.max(1, Math.round(enemy.damage * PLAYER_CFG.blockDamageMult));
      const stamCost = Math.round(enemy.damage * PLAYER_CFG.blockStaminaMult);

      p.hp = Math.max(0, p.hp - chipDmg);
      p.hpTrailDelay = 0.36;
      consumeStamina(stamCost);
      p.vx = pushDir * 96;
      state.stats.blocks += 1;

      state.hitstopTimer = 0.04;
      addShake(0.12, 2.4);

      const sparkX = p.x + p.w * 0.5 + p.facing * 6;
      const sparkY = p.y + p.h * 0.42;
      spawnParticles(sparkX, sparkY, 10, {
        color: '#e2e8f0',
        altColor: '#f59e0b',
        speedMin: 40,
        speedMax: 120,
        lifeMin: 0.16,
        lifeMax: 0.34,
        gravity: 240,
        kind: 'spark',
      });
      spawnFloatingText(sparkX, p.y - 6, 'BLOK', '#a9d6e5', 1.0);
      audioEvents?.onBlock?.();

      if (p.hp <= 0) {
        triggerPlayerDeath(audioEvents);
        return;
      }

      // Guard-break stagger if stamina depleted
      if (p.stamina <= 0) {
        p.blocking = false;
        p.state = PLAYER_STATES.HURT;
        p.stateTimer = 0;
        p.hurtDuration = 0.42;
        p.hurtFlashTimer = 0.22;
        spawnFloatingText(p.x + p.w * 0.5, p.y - 16, 'KIRILDI!', '#ff9f1c', 1.1);
      }
      return;
    }

    // 4. Full unblocked hit
    p.hp = Math.max(0, p.hp - enemy.damage);
    p.hpTrailDelay = 0.40;
    p.hurtFlashTimer = 0.26;
    p.invulnTimer = 0.45;
    p.blocking = false;
    p.parryWindowTimer = 0;
    p.comboQueued = false;
    p.vx = pushDir * 135;
    p.vy = -105;

    state.hitstopTimer = 0.05;
    addShake(0.22, 4.2);

    spawnParticles(p.x + p.w * 0.5, p.y + p.h * 0.42, 12, {
      color: '#d90429',
      altColor: '#ff6b6b',
      speedMin: 35,
      speedMax: 120,
      lifeMin: 0.2,
      lifeMax: 0.45,
      gravity: 300,
      kind: 'blood',
    });
    spawnFloatingText(p.x + p.w * 0.5, p.y - 8, `-${enemy.damage}`, '#ff595e', 1.1);

    if (p.hp <= 0) {
      triggerPlayerDeath(audioEvents);
    } else {
      p.state = PLAYER_STATES.HURT;
      p.stateTimer = 0;
      p.hurtDuration = 0.28;
      audioEvents?.onPlayerHurt?.();
    }
  }

  function checkPlayerAttackHits(comboIndex, combo, audioEvents) {
    const p = state.player;
    const hitbox = {
      x: p.facing === 1 ? p.x + p.w - 4 : p.x - combo.reach + 4,
      y: p.y - 2,
      w: combo.reach,
      h: p.h + 4,
    };

    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (e.state === ENEMY_STATES.DEAD) continue;
      if (p.attackHitIds.has(e.id)) continue;

      if (!rectsOverlap(hitbox, e)) continue;

      p.attackHitIds.add(e.id);
      const isCrit = e.state === ENEMY_STATES.STUNNED;
      const damage = Math.round(combo.damage * (isCrit ? weapon.riposteMult : 1));

      e.hp = Math.max(0, e.hp - damage);
      e.hpTrailDelay = 0.36;
      e.hurtFlashTimer = isCrit ? 0.26 : 0.16;
      e.vx = p.facing * combo.knockback * (isCrit ? 0.65 : 1.0);

      const hitX = e.x + e.w * 0.5;
      const hitY = e.y + e.h * 0.38;

      if (isCrit) {
        if (p.activeSlashArc) p.activeSlashArc.isCrit = true;
        state.hitstopTimer = Math.max(state.hitstopTimer, 0.11);
        addShake(0.24, 5.4);
        spawnParticles(hitX, hitY, 22, {
          color: '#ffd166',
          altColor: '#e63946',
          speedMin: 55,
          speedMax: 175,
          lifeMin: 0.26,
          lifeMax: 0.56,
          sizeMin: 1.5,
          sizeMax: 3,
          gravity: 210,
          kind: 'crit',
        });
        spawnFloatingText(hitX, e.y - 14, `KRİTİK! -${damage}`, '#ffd166', 1.35);
      } else {
        state.hitstopTimer = Math.max(state.hitstopTimer, 0.045);
        addShake(0.11, 2.5);
        spawnParticles(hitX, hitY, 10, {
          color: '#f8fafc',
          altColor: '#c92a2a',
          speedMin: 35,
          speedMax: 115,
          lifeMin: 0.16,
          lifeMax: 0.36,
          gravity: 260,
          kind: 'blood',
        });
        spawnFloatingText(hitX, e.y - 8, `-${damage}`, '#f4d5c6', 1.0);
      }

      audioEvents?.onHit?.(isCrit);

      if (e.hp <= 0) {
        e.state = ENEMY_STATES.DEAD;
        e.stateTimer = 0;
        e.telegraphFlash = 0;
        e.deathAlpha = 1;
        state.stats.kills += 1;
        state.save = saveRogProgress({
          kills: (state.save.kills || 0) + 1,
        });
        spawnParticles(hitX, hitY, 18, {
          color: '#ff9f43',
          altColor: '#475569',
          speedMin: 20,
          speedMax: 100,
          lifeMin: 0.35,
          lifeMax: 0.78,
          gravity: -25,
          kind: 'spark',
        });
        audioEvents?.onEnemyDeath?.();
      } else if (isCrit) {
        e.state = ENEMY_STATES.HURT;
        e.stateTimer = 0;
        e.hurtDuration = 0.38;
        e.telegraphFlash = 0;
      } else {
        // Stagger enemy unless mid-hyperarmor attack (attack3 breaks poise!)
        const hasPoise =
          e.state === ENEMY_STATES.ATTACK ||
          (e.state === ENEMY_STATES.WINDUP && comboIndex < 2);
        if (!hasPoise) {
          e.state = ENEMY_STATES.HURT;
          e.stateTimer = 0;
          e.hurtDuration = 0.24;
          e.telegraphFlash = 0;
        }
      }
    }
  }

  // --- Player State Machine Update ---

  function updatePlayer(dt, input, audioEvents) {
    const p = state.player;
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    p.animTime += dt;
    p.stateTimer += dt;
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hurtFlashTimer = Math.max(0, p.hurtFlashTimer - dt);
    p.dropThroughTimer = Math.max(0, p.dropThroughTimer - dt);
    p.staminaRegenDelay = Math.max(0, p.staminaRegenDelay - dt);
    p.staminaExhaustedTimer = Math.max(0, p.staminaExhaustedTimer - dt);
    p.bufferedAttackTimer = Math.max(0, p.bufferedAttackTimer - dt);
    p.bufferedRollTimer = Math.max(0, p.bufferedRollTimer - dt);

    const attackTriggered = Boolean(input.attackPressed || p.bufferedAttackTimer > 0);
    const rollTriggered = Boolean(input.rollPressed || p.bufferedRollTimer > 0);

    if (p.grounded) {
      p.coyoteTimer = PLAYER_CFG.coyoteTime;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if (input.jumpPressed) {
      p.jumpBuffer = PLAYER_CFG.jumpBuffer;
    } else {
      p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
    }

    const canActFreely =
      p.state === PLAYER_STATES.IDLE ||
      p.state === PLAYER_STATES.RUN ||
      p.state === PLAYER_STATES.JUMP ||
      p.state === PLAYER_STATES.FALL ||
      p.state === PLAYER_STATES.BLOCK;

    // 1. Handle ongoing committed states first
    if (p.state === PLAYER_STATES.DEAD) {
      p.vx *= Math.pow(0.02, dt);
      moveAndCollide(p, state.level, dt, false);
      return;
    }

    if (p.state === PLAYER_STATES.HURT) {
      p.vx *= Math.pow(0.04, dt);
      if (p.stateTimer >= p.hurtDuration) {
        p.state = p.grounded ? PLAYER_STATES.IDLE : PLAYER_STATES.FALL;
        p.stateTimer = 0;
      }
      moveAndCollide(p, state.level, dt, p.dropThroughTimer > 0);
      return;
    }

    if (p.state === PLAYER_STATES.ROLL) {
      const progress = p.stateTimer / PLAYER_CFG.rollDuration;
      const speedScale = progress < 0.72 ? 1.0 : Math.max(0.28, 1 - (progress - 0.72) / 0.28);
      p.vx = p.rollDir * PLAYER_CFG.rollSpeed * speedScale;
      if (p.stateTimer >= PLAYER_CFG.rollDuration) {
        p.state = p.grounded ? PLAYER_STATES.IDLE : PLAYER_STATES.FALL;
        p.stateTimer = 0;
      }
      moveAndCollide(p, state.level, dt, p.dropThroughTimer > 0);
      return;
    }

    if (p.state === PLAYER_STATES.ESTUS) {
      // Slow cautious movement while drinking Estus
      p.vx = moveDir * PLAYER_CFG.runSpeed * 0.32;
      if (moveDir !== 0) p.facing = moveDir;

      if (!p.estusHealedThisDrink && p.stateTimer >= PLAYER_CFG.estusDuration * 0.45) {
        p.estusHealedThisDrink = true;
        const before = p.hp;
        p.hp = Math.min(p.maxHp, p.hp + PLAYER_CFG.estusHeal);
        const healed = Math.round(p.hp - before);
        p.hpTrail = Math.max(p.hpTrail, p.hp);
        p.estus = Math.max(0, p.estus - 1);
        state.stats.estusUsed += 1;

        spawnParticles(p.x + p.w * 0.5, p.y + p.h * 0.45, 16, {
          color: '#ffbe0b',
          altColor: '#fff3b0',
          speedMin: 18,
          speedMax: 65,
          lifeMin: 0.32,
          lifeMax: 0.65,
          gravity: -65,
          kind: 'estus',
        });
        spawnFloatingText(p.x + p.w * 0.5, p.y - 10, `+${healed || PLAYER_CFG.estusHeal}`, '#ffbe0b', 1.1);
        audioEvents?.onEstus?.();
      }

      if (p.stateTimer >= PLAYER_CFG.estusDuration) {
        p.state = p.grounded ? PLAYER_STATES.IDLE : PLAYER_STATES.FALL;
        p.stateTimer = 0;
      }
      moveAndCollide(p, state.level, dt, p.dropThroughTimer > 0);
      return;
    }

    if (p.state === PLAYER_STATES.PARRY) {
      const wasActiveParry = p.parryWindowTimer > 0;
      p.parryWindowTimer = Math.max(0, p.parryWindowTimer - dt);
      p.blocking = true;
      p.vx *= Math.pow(0.02, dt);

      // Proactive late-windup parry check so pressing Parry on the enemy glint triggers reliably!
      if (wasActiveParry) {
        for (let i = 0; i < state.enemies.length; i++) {
          const e = state.enemies[i];
          if (e.state !== ENEMY_STATES.WINDUP || e.attackHasHit) continue;
          if (e.stateTimer < e.parryStart) continue;

          const pCenterX = p.x + p.w * 0.5;
          const eCenterX = e.x + e.w * 0.5;
          const dx = Math.abs(pCenterX - eCenterX);
          const dy = Math.abs((p.y + p.h * 0.5) - (e.y + e.h * 0.5));
          const inParryReach = dx <= e.attackRange + 14 && dy <= 30;
          const nearClash = e.stateTimer >= e.windupDur - 0.06 || p.parryWindowTimer <= 0.035;

          if (inParryReach && nearClash) {
            executePerfectParry(e, audioEvents);
            // Hold PARRY pose during hitstop freeze-frame for dramatic visual feedback
            moveAndCollide(p, state.level, dt, p.dropThroughTimer > 0);
            return;
          }
        }
      }

      if (p.parryWindowTimer <= 0) {
        // Allow immediate follow-up Riposte attack without dropping the input edge!
        if (attackTriggered) {
          p.bufferedAttackTimer = 0;
          if (startPlayerAttack(0, moveDir, audioEvents)) {
            moveAndCollide(p, state.level, dt, p.dropThroughTimer > 0);
            return;
          }
        }
        if (input.blockHeld) {
          p.state = PLAYER_STATES.BLOCK;
          p.stateTimer = 0;
          p.blocking = true;
        } else {
          p.blocking = false;
          p.state = p.grounded ? PLAYER_STATES.IDLE : PLAYER_STATES.FALL;
          p.stateTimer = 0;
        }
      }
      moveAndCollide(p, state.level, dt, p.dropThroughTimer > 0);
      return;
    }

    if (isAttackState(p.state)) {
      const comboIdx = getAttackComboIndex(p.state);
      const combo = weapon.combos[comboIdx];
      const activeStart = combo.windup;
      const activeEnd = combo.windup + combo.active;
      const totalDur = activeEnd + combo.recover;

      // Smooth friction on swing lunge
      p.vx *= Math.pow(0.015, dt);

      // Queue next combo step when Attack pressed during swing
      if (attackTriggered && comboIdx < weapon.combos.length - 1 && p.stateTimer >= 0.05) {
        p.comboQueued = true;
        p.bufferedAttackTimer = 0;
      }

      // Active blade window
      if (p.stateTimer >= activeStart && p.stateTimer <= activeEnd) {
        if (!p.activeSlashArc) {
          const arcDur = Math.max(0.15, combo.active + 0.05);
          const arcObj = {
            x: p.x + p.w * 0.5 + p.facing * 4,
            y: p.y + p.h * 0.45,
            facing: p.facing,
            arc: combo.arc,
            comboIndex: comboIdx,
            reach: combo.reach,
            isCrit: false,
            timer: arcDur,
            duration: arcDur,
            maxTimer: arcDur,
          };
          p.activeSlashArc = arcObj;
          state.slashArcs.push(arcObj);
        }
        checkPlayerAttackHits(comboIdx, combo, audioEvents);
      }

      // Allow responsive combo chaining / dodge cancel in recovery
      if (p.stateTimer >= activeEnd + combo.recover * 0.42) {
        if (p.comboQueued && comboIdx < weapon.combos.length - 1) {
          if (startPlayerAttack(comboIdx + 1, moveDir, audioEvents)) {
            moveAndCollide(p, state.level, dt, p.dropThroughTimer > 0);
            return;
          }
          p.comboQueued = false;
        }
        if (rollTriggered) {
          p.bufferedRollTimer = 0;
          if (p.stamina > 0) {
            consumeStamina(PLAYER_CFG.rollStamina);
            p.rollDir = moveDir !== 0 ? moveDir : p.facing;
            p.facing = p.rollDir;
            p.state = PLAYER_STATES.ROLL;
            p.stateTimer = 0;
            p.invulnTimer = Math.max(p.invulnTimer, PLAYER_CFG.rollIFrames);
            p.vx = p.rollDir * PLAYER_CFG.rollSpeed;
            audioEvents?.onRoll?.();
            moveAndCollide(p, state.level, dt, p.dropThroughTimer > 0);
            return;
          }
          audioEvents?.onStaminaEmpty?.();
        }
        if (input.blockPressed && p.stateTimer >= activeEnd + combo.recover * 0.6) {
          p.state = PLAYER_STATES.PARRY;
          p.stateTimer = 0;
          p.parryWindowTimer = PLAYER_CFG.parryWindow;
          p.blocking = true;
          moveAndCollide(p, state.level, dt, p.dropThroughTimer > 0);
          return;
        }
      }

      if (p.stateTimer >= totalDur) {
        p.activeSlashArc = null;
        p.state = p.grounded ? PLAYER_STATES.IDLE : PLAYER_STATES.FALL;
        p.stateTimer = 0;
      }

      moveAndCollide(p, state.level, dt, p.dropThroughTimer > 0);
      return;
    }

    // 2. Action initiation from free states (IDLE / RUN / JUMP / FALL / BLOCK)
    if (canActFreely) {
      // Estus Flask
      if (input.estusPressed && p.grounded && p.estus > 0 && p.hp < p.maxHp) {
        p.state = PLAYER_STATES.ESTUS;
        p.stateTimer = 0;
        p.estusHealedThisDrink = false;
        p.blocking = false;
        p.parryWindowTimer = 0;
        p.vx *= 0.3;
        moveAndCollide(p, state.level, dt, p.dropThroughTimer > 0);
        return;
      }

      // Dodge Roll
      if (rollTriggered) {
        p.bufferedRollTimer = 0;
        if (p.stamina > 0) {
          consumeStamina(PLAYER_CFG.rollStamina);
          p.rollDir = moveDir !== 0 ? moveDir : p.facing;
          p.facing = p.rollDir;
          p.state = PLAYER_STATES.ROLL;
          p.stateTimer = 0;
          p.blocking = false;
          p.parryWindowTimer = 0;
          p.invulnTimer = Math.max(p.invulnTimer, PLAYER_CFG.rollIFrames);
          p.vx = p.rollDir * PLAYER_CFG.rollSpeed;
          spawnParticles(p.x + p.w * 0.5, p.y + p.h, 6, {
            color: '#94a3b8',
            speedMin: 15,
            speedMax: 45,
            angleMin: Math.PI,
            angleMax: Math.PI * 2,
            lifeMin: 0.14,
            lifeMax: 0.28,
            gravity: 60,
            kind: 'dust',
          });
          audioEvents?.onRoll?.();
          moveAndCollide(p, state.level, dt, p.dropThroughTimer > 0);
          return;
        }
        audioEvents?.onStaminaEmpty?.();
      }

      // Parry & Block initiation (Right-Click / K)
      if (input.blockPressed) {
        if (moveDir !== 0) p.facing = moveDir;
        p.state = PLAYER_STATES.PARRY;
        p.stateTimer = 0;
        p.parryWindowTimer = PLAYER_CFG.parryWindow;
        p.blocking = true;
        p.vx *= 0.35;
        moveAndCollide(p, state.level, dt, p.dropThroughTimer > 0);
        return;
      }

      // Sword Attack (J / Left-Click)
      if (attackTriggered) {
        p.bufferedAttackTimer = 0;
        if (startPlayerAttack(0, moveDir, audioEvents)) {
          moveAndCollide(p, state.level, dt, p.dropThroughTimer > 0);
          return;
        }
      }

      // Drop through one-way platform (S + Space)
      if (input.down && input.jumpPressed && p.grounded && p.standingOnOneWay) {
        p.dropThroughTimer = 0.22;
        p.y += 2;
        p.vy = 45;
        p.grounded = false;
        p.standingOnOneWay = false;
        p.coyoteTimer = 0;
        p.jumpBuffer = 0;
        p.blocking = false;
        p.state = PLAYER_STATES.FALL;
        p.stateTimer = 0;
      } else if (p.jumpBuffer > 0 && p.coyoteTimer > 0) {
        // Jump with coyote time & jump buffer
        p.vy = PLAYER_CFG.jumpVel;
        p.grounded = false;
        p.standingOnOneWay = false;
        p.coyoteTimer = 0;
        p.jumpBuffer = 0;
        p.blocking = false;
        p.state = PLAYER_STATES.JUMP;
        p.stateTimer = 0;
        spawnParticles(p.x + p.w * 0.5, p.y + p.h, 5, {
          color: '#a8a29e',
          speedMin: 15,
          speedMax: 45,
          angleMin: Math.PI,
          angleMax: Math.PI * 2,
          lifeMin: 0.14,
          lifeMax: 0.26,
          gravity: 80,
          kind: 'dust',
        });
        audioEvents?.onJump?.();
      }

      // Continuous Block hold
      if (input.blockHeld && p.grounded && p.state !== PLAYER_STATES.JUMP) {
        p.blocking = true;
        p.state = PLAYER_STATES.BLOCK;
      } else if (!input.blockHeld && p.state === PLAYER_STATES.BLOCK) {
        p.blocking = false;
        p.state = p.grounded ? PLAYER_STATES.IDLE : PLAYER_STATES.FALL;
      }

      // Horizontal locomotion
      const maxSpeed = p.blocking ? PLAYER_CFG.runSpeed * 0.42 : PLAYER_CFG.runSpeed;
      if (moveDir !== 0) {
        p.facing = moveDir;
        p.vx = moveDir * maxSpeed;
      } else {
        p.vx *= Math.pow(0.001, dt);
        if (Math.abs(p.vx) < 2) p.vx = 0;
      }

      moveAndCollide(p, state.level, dt, p.dropThroughTimer > 0);

      // Update locomotion visual state
      if (!p.blocking) {
        if (!p.grounded) {
          p.state = p.vy < 0 ? PLAYER_STATES.JUMP : PLAYER_STATES.FALL;
        } else if (Math.abs(p.vx) > 8) {
          p.state = PLAYER_STATES.RUN;
        } else {
          p.state = PLAYER_STATES.IDLE;
        }
      }
    }
  }

  function updateStaminaAndTrails(dt) {
    const p = state.player;

    // Stamina regeneration (slower while blocking, paused during swings/rolls/parry/hurt)
    const regenBlocked =
      isAttackState(p.state) ||
      p.state === PLAYER_STATES.ROLL ||
      p.state === PLAYER_STATES.PARRY ||
      p.state === PLAYER_STATES.HURT ||
      p.state === PLAYER_STATES.DEAD;

    if (!regenBlocked && p.staminaRegenDelay <= 0 && p.stamina < p.maxStamina) {
      const rate = p.blocking ? PLAYER_CFG.staminaBlockRegen : PLAYER_CFG.staminaRegen;
      p.stamina = Math.min(p.maxStamina, p.stamina + rate * dt);
    }

    // Smooth delayed Player HP trail
    if (p.hpTrail > p.hp) {
      if (p.hpTrailDelay > 0) {
        p.hpTrailDelay = Math.max(0, p.hpTrailDelay - dt);
      } else {
        p.hpTrail = Math.max(p.hp, p.hpTrail - 55 * dt);
      }
    } else {
      p.hpTrail = p.hp;
    }

    // Smooth delayed Player Stamina trail
    if (p.staminaTrail > p.stamina) {
      if (p.staminaTrailDelay > 0) {
        p.staminaTrailDelay = Math.max(0, p.staminaTrailDelay - dt);
      } else {
        p.staminaTrail = Math.max(p.stamina, p.staminaTrail - 78 * dt);
      }
    } else {
      p.staminaTrail = p.stamina;
    }

    // Enemy delayed HP trails
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (e.hpTrail > e.hp) {
        if (e.hpTrailDelay > 0) {
          e.hpTrailDelay = Math.max(0, e.hpTrailDelay - dt);
        } else {
          e.hpTrail = Math.max(e.hp, e.hpTrail - 58 * dt);
        }
      } else {
        e.hpTrail = e.hp;
      }
    }
  }

  // --- Enemy AI Update ---

  function updateEnemies(dt, audioEvents) {
    const p = state.player;
    const playerAlive = p.state !== PLAYER_STATES.DEAD && state.status === 'playing';
    const pCenterX = p.x + p.w * 0.5;
    const pCenterY = p.y + p.h * 0.5;

    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      e.animTime += dt;
      e.stateTimer += dt;
      e.hurtFlashTimer = Math.max(0, e.hurtFlashTimer - dt);
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);

      if (e.state === ENEMY_STATES.DEAD) {
        e.vx *= Math.pow(0.01, dt);
        e.deathAlpha = Math.max(0, 1 - e.stateTimer / 1.45);
        moveAndCollide(e, state.level, dt, false);
        continue;
      }

      const eCenterX = e.x + e.w * 0.5;
      const eCenterY = e.y + e.h * 0.5;
      const dx = pCenterX - eCenterX;
      const dy = pCenterY - eCenterY;
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);
      const onElevatedSurface = e.y + e.h < state.level.groundY - 4;

      if (e.state === ENEMY_STATES.STUNNED) {
        e.vx *= Math.pow(0.01, dt);
        e.telegraphFlash = 0;
        if (e.stateTimer >= e.stunDur) {
          e.state = playerAlive && absDx <= e.aggroRange ? ENEMY_STATES.CHASE : ENEMY_STATES.PATROL;
          e.stateTimer = 0;
          e.attackCooldown = 0.35;
        }
        moveAndCollide(e, state.level, dt, false);
        continue;
      }

      if (e.state === ENEMY_STATES.HURT) {
        e.vx *= Math.pow(0.02, dt);
        e.telegraphFlash = 0;
        if (e.stateTimer >= e.hurtDuration) {
          e.state = playerAlive && absDx <= e.aggroRange * 1.25 ? ENEMY_STATES.CHASE : ENEMY_STATES.PATROL;
          e.stateTimer = 0;
        }
        moveAndCollide(e, state.level, dt, false);
        continue;
      }

      if (e.state === ENEMY_STATES.WINDUP) {
        e.vx *= Math.pow(0.01, dt);
        if (e.stateTimer < e.parryStart * 0.75 && absDx > 2) {
          e.facing = dx >= 0 ? 1 : -1;
        }

        if (e.stateTimer >= e.parryStart) {
          const span = Math.max(0.01, e.windupDur - e.parryStart);
          const progress = clamp((e.stateTimer - e.parryStart) / span, 0, 1);
          e.telegraphFlash = 0.35 + progress * 0.65;
          if (!e.telegraphSoundPlayed) {
            e.telegraphSoundPlayed = true;
            audioEvents?.onEnemyTelegraph?.();
          }
        } else {
          e.telegraphFlash = clamp((e.stateTimer / Math.max(0.01, e.parryStart)) * 0.18, 0, 0.2);
        }

        if (e.stateTimer >= e.windupDur) {
          e.state = ENEMY_STATES.ATTACK;
          e.stateTimer = 0;
          e.telegraphFlash = 0;
          e.attackHasHit = false;
          e.vx = e.facing * 72;
        }
        moveAndCollide(e, state.level, dt, false);
        continue;
      }

      if (e.state === ENEMY_STATES.ATTACK) {
        e.vx *= Math.pow(0.04, dt);
        e.telegraphFlash = 0;

        if (!e.attackHasHit && playerAlive) {
          const reach = e.attackRange + 6;
          const strikeBox = {
            x: e.facing === 1 ? e.x + e.w - 4 : e.x - reach + 4,
            y: e.y - 2,
            w: reach,
            h: e.h + 4,
          };
          if (rectsOverlap(strikeBox, p)) {
            resolveEnemyHitOnPlayer(e, audioEvents);
          }
        }

        // If enemy got parried mid-attack, state is already STUNNED
        if (e.state === ENEMY_STATES.ATTACK && e.stateTimer >= e.activeDur) {
          e.state = ENEMY_STATES.RECOVER;
          e.stateTimer = 0;
        }
        moveAndCollide(e, state.level, dt, false);
        continue;
      }

      if (e.state === ENEMY_STATES.RECOVER) {
        e.vx *= Math.pow(0.02, dt);
        e.telegraphFlash = 0;
        if (e.stateTimer >= e.recoverDur) {
          e.attackCooldown = 0.22;
          e.state = playerAlive && absDx <= e.aggroRange * 1.25 && absDy <= 64
            ? ENEMY_STATES.CHASE
            : ENEMY_STATES.PATROL;
          e.stateTimer = 0;
        }
        moveAndCollide(e, state.level, dt, false);
        continue;
      }

      // IDLE / PATROL / CHASE decision logic
      e.telegraphFlash = 0;
      const canSeePlayer = playerAlive && absDx <= e.aggroRange && absDy <= 56;

      if (e.state === ENEMY_STATES.CHASE) {
        if (!playerAlive || absDx > e.aggroRange * 1.45 || absDy > 92) {
          e.state = ENEMY_STATES.PATROL;
          e.stateTimer = 0;
        } else {
          if (absDx > 4) e.facing = dx >= 0 ? 1 : -1;

          if (absDx <= e.attackRange && absDy <= 30 && e.attackCooldown <= 0) {
            e.state = ENEMY_STATES.WINDUP;
            e.stateTimer = 0;
            e.vx = 0;
            e.attackHasHit = false;
            e.telegraphFlash = 0;
            e.telegraphSoundPlayed = false;
          } else {
            const desiredDir = dx >= 0 ? 1 : -1;
            const probeX = desiredDir > 0 ? e.x + e.w + 4 : e.x - 4;
            const edgeSafe = !onElevatedSurface || hasFloorSupportAt(state.level, probeX, e.y + e.h);
            if (edgeSafe && absDx > e.attackRange * 0.65) {
              e.vx = desiredDir * e.chaseSpeed;
            } else {
              e.vx = 0;
            }
          }
        }
      } else if (e.state === ENEMY_STATES.IDLE) {
        e.vx = 0;
        if (canSeePlayer) {
          e.state = ENEMY_STATES.CHASE;
          e.stateTimer = 0;
        } else if (e.stateTimer >= 0.75) {
          e.state = ENEMY_STATES.PATROL;
          e.stateTimer = 0;
        }
      } else {
        // PATROL
        if (canSeePlayer) {
          e.state = ENEMY_STATES.CHASE;
          e.stateTimer = 0;
        } else {
          const probeX = e.patrolDir > 0 ? e.x + e.w + 4 : e.x - 4;
          const hitMin = e.x <= e.patrolMinX && e.patrolDir < 0;
          const hitMax = e.x + e.w >= e.patrolMaxX + e.w && e.patrolDir > 0;
          const noFloorAhead = !hasFloorSupportAt(state.level, probeX, e.y + e.h);

          if (hitMin || hitMax || noFloorAhead) {
            e.patrolDir *= -1;
            e.facing = e.patrolDir;
            e.vx = 0;
            e.state = ENEMY_STATES.IDLE;
            e.stateTimer = 0;
          } else {
            e.facing = e.patrolDir;
            e.vx = e.patrolDir * e.speed;
          }
        }
      }

      moveAndCollide(e, state.level, dt, false);
    }
  }

  // --- VFX Timers Update ---

  function updateVfx(dt) {
    // Slash arcs
    for (let i = state.slashArcs.length - 1; i >= 0; i--) {
      const arc = state.slashArcs[i];
      arc.timer -= dt;
      if (arc.timer <= 0) {
        state.slashArcs.splice(i, 1);
      }
    }

    // Particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.alpha = clamp(pt.life / pt.maxLife, 0, 1);
    }

    // Floating combat texts
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        state.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.25, dt);
    }
  }

  // --- Public Engine API ---

  function getState() {
    return state;
  }

  function startGame() {
    if (state.status === 'title') {
      state.status = 'playing';
      return state;
    }
    return restartGame();
  }

  function restartGame() {
    state = buildFreshState('playing');
    return state;
  }

  function step(rawDt, input = {}, audioEvents = null) {
    const dt = clamp(typeof rawDt === 'number' && Number.isFinite(rawDt) ? rawDt : 0, 0, 0.05);
    if (dt <= 0) return state;

    state.time += dt;

    // Ambient idle animations on title screen
    if (state.status === 'title') {
      state.player.animTime += dt;
      updateCapePhysics(state.player, dt, state.time);
      for (let i = 0; i < state.enemies.length; i++) {
        state.enemies[i].animTime += dt;
      }
      return state;
    }

    // Decay global VFX timers
    if (state.shakeTimer > 0) {
      state.shakeTimer = Math.max(0, state.shakeTimer - dt);
      if (state.shakeTimer <= 0) state.shakeMag = 0;
    }
    if (state.parryFlashTimer > 0) {
      state.parryFlashTimer = Math.max(0, state.parryFlashTimer - dt);
    }

    // Post-death / post-victory soft simulation
    if (state.status === 'dead') {
      state.deathTimer += dt;
      updateStaminaAndTrails(dt);
      updateCapePhysics(state.player, dt, state.time);
      updateVfx(dt);
      return state;
    }

    if (state.status === 'victory') {
      state.player.animTime += dt;
      updateStaminaAndTrails(dt);
      updateCapePhysics(state.player, dt, state.time);
      updateVfx(dt);
      return state;
    }

    // Active playing state
    state.stats.elapsed += dt;

    // Hitstop freeze frame for heavy hits & Perfect Parry!
    // Buffer attack/roll/jump edges during hitstop so combat never drops player inputs.
    if (state.hitstopTimer > 0) {
      const p = state.player;
      if (input.attackPressed) {
        if (p.state === PLAYER_STATES.ATTACK1 || p.state === PLAYER_STATES.ATTACK2) {
          p.comboQueued = true;
        } else {
          p.bufferedAttackTimer = 0.20;
        }
      }
      if (input.rollPressed) {
        p.bufferedRollTimer = 0.18;
      }
      if (input.jumpPressed) {
        p.jumpBuffer = PLAYER_CFG.jumpBuffer;
      }
      state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
      updateVfx(dt * 0.35);
      return state;
    }

    updatePlayer(dt, input, audioEvents);
    updateEnemies(dt, audioEvents);
    updateStaminaAndTrails(dt);
    updateCapePhysics(state.player, dt, state.time);
    updateVfx(dt);

    // Check Fog Gate (Kül Kapısı) victory trigger
    if (state.status === 'playing' && state.player.state !== PLAYER_STATES.DEAD) {
      if (rectsOverlap(state.player, state.level.goal)) {
        triggerVictory(audioEvents);
      }
    }

    return state;
  }

  // --- QA / Automated Verification Helpers ---

  function teleportPlayer(x, y) {
    const p = state.player;
    p.x = clamp(x, 0, state.level.width - p.w);
    p.y = y;
    p.vx = 0;
    p.vy = 0;
    p.capeNodes = createCapeNodes(p.x, p.y, p.w, p.facing);
    return p;
  }

  function forceTriggerEnemyWindup(enemyId) {
    let target = null;
    if (enemyId) {
      target = state.enemies.find((e) => e.id === enemyId && e.state !== ENEMY_STATES.DEAD) || null;
    } else {
      // Pick closest living enemy to the player
      let bestDist = Infinity;
      const px = state.player.x + state.player.w * 0.5;
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.state === ENEMY_STATES.DEAD) continue;
        const d = Math.abs(e.x + e.w * 0.5 - px);
        if (d < bestDist) {
          bestDist = d;
          target = e;
        }
      }
    }

    if (!target) return null;
    const dx = state.player.x + state.player.w * 0.5 - (target.x + target.w * 0.5);
    target.facing = dx >= 0 ? 1 : -1;
    target.state = ENEMY_STATES.WINDUP;
    target.stateTimer = target.parryStart;
    target.telegraphFlash = 0.65;
    target.attackHasHit = false;
    target.telegraphSoundPlayed = false;
    target.vx = 0;
    return target;
  }

  function forceDeath(audioEvents = null) {
    triggerPlayerDeath(audioEvents);
    return state;
  }

  function forceVictory(audioEvents = null) {
    triggerVictory(audioEvents);
    return state;
  }

  return {
    getState,
    startGame,
    restartGame,
    step,
    teleportPlayer,
    forceTriggerEnemyWindup,
    forceDeath,
    forceVictory,
  };
}
