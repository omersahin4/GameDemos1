// Modular Phase-1 configuration & extensible registries for ROG
// Designed so additional weapons, enemy archetypes, bosses, and levels plug in cleanly.

export const LOGICAL_W = 480;
export const LOGICAL_H = 270;
export const TILE_SIZE = 16;
export const GRAVITY = 780;

export const STORAGE_KEY = 'rog_progress_v1';

export const PLAYER_CFG = Object.freeze({
  width: 14,
  height: 28,
  maxHp: 100,
  maxStamina: 100,
  runSpeed: 122,
  jumpVel: -295,
  rollSpeed: 235,
  rollDuration: 0.34,
  rollIFrames: 0.28,
  rollStamina: 24,
  staminaRegen: 34,
  staminaBlockRegen: 12,
  staminaDelay: 0.65,
  parryWindow: 0.20,
  parryStaminaRefund: 14,
  blockDamageMult: 0.20,
  blockStaminaMult: 0.85,
  maxEstus: 3,
  estusHeal: 48,
  estusDuration: 0.68,
  coyoteTime: 0.10,
  jumpBuffer: 0.12,
});

export const DEFAULT_WEAPON_ID = 'ashen_longsword';

// Extensible weapon registry — future weapons can be added directly or via registerWeapon()
export const WEAPONS = {
  ashen_longsword: {
    id: 'ashen_longsword',
    name: 'Kül Şövalye Kılıcı',
    iconKey: 'icon_sword',
    combos: [
      {
        name: 'attack1',
        windup: 0.08,
        active: 0.10,
        recover: 0.16,
        damage: 22,
        stamina: 16,
        reach: 30,
        knockback: 95,
        arc: 'down',
      },
      {
        name: 'attack2',
        windup: 0.07,
        active: 0.10,
        recover: 0.16,
        damage: 25,
        stamina: 18,
        reach: 32,
        knockback: 105,
        arc: 'up',
      },
      {
        name: 'attack3',
        windup: 0.11,
        active: 0.12,
        recover: 0.24,
        damage: 36,
        stamina: 24,
        reach: 38,
        knockback: 160,
        arc: 'thrust',
      },
    ],
    riposteMult: 2.5,
  },
};

// Extensible enemy registry — future archetypes and bosses plug in cleanly via registerEnemyType()
export const ENEMY_TYPES = {
  hollow_swordsman: {
    id: 'hollow_swordsman',
    name: 'Kül Kılıçlı Sefil',
    width: 14,
    height: 28,
    maxHp: 70,
    speed: 62,
    chaseSpeed: 84,
    aggroRange: 175,
    attackRange: 30,
    damage: 24,
    windupDur: 0.56,
    parryStart: 0.34,
    activeDur: 0.12,
    recoverDur: 0.58,
    stunDur: 1.85,
    spritePrefix: 'hollow',
  },
  hollow_warden: {
    id: 'hollow_warden',
    name: 'Harabe Nöbetçisi',
    width: 16,
    height: 32,
    maxHp: 115,
    speed: 52,
    chaseSpeed: 74,
    aggroRange: 195,
    attackRange: 34,
    damage: 32,
    windupDur: 0.64,
    parryStart: 0.40,
    activeDur: 0.14,
    recoverDur: 0.66,
    stunDur: 2.0,
    spritePrefix: 'warden',
  },
};

export const PLAYER_STATES = Object.freeze({
  IDLE: 'idle',
  RUN: 'run',
  JUMP: 'jump',
  FALL: 'fall',
  ATTACK1: 'attack1',
  ATTACK2: 'attack2',
  ATTACK3: 'attack3',
  BLOCK: 'block',
  PARRY: 'parry',
  ROLL: 'roll',
  ESTUS: 'estus',
  HURT: 'hurt',
  DEAD: 'dead',
});

export const ENEMY_STATES = Object.freeze({
  IDLE: 'idle',
  PATROL: 'patrol',
  CHASE: 'chase',
  WINDUP: 'windup',
  ATTACK: 'attack',
  RECOVER: 'recover',
  STUNNED: 'stunned',
  HURT: 'hurt',
  DEAD: 'dead',
});

/**
 * Registers a new weapon definition into the modular WEAPONS registry.
 */
export function registerWeapon(weaponDef) {
  if (!weaponDef || typeof weaponDef.id !== 'string' || !weaponDef.id) {
    throw new Error('registerWeapon requires a weapon definition with a non-empty string id');
  }
  WEAPONS[weaponDef.id] = weaponDef;
  return weaponDef;
}

/**
 * Retrieves a weapon definition by id, falling back to DEFAULT_WEAPON_ID.
 */
export function getWeapon(id = DEFAULT_WEAPON_ID) {
  return WEAPONS[id] || WEAPONS[DEFAULT_WEAPON_ID];
}

/**
 * Registers a new enemy or boss archetype into the modular ENEMY_TYPES registry.
 */
export function registerEnemyType(enemyDef) {
  if (!enemyDef || typeof enemyDef.id !== 'string' || !enemyDef.id) {
    throw new Error('registerEnemyType requires an enemy definition with a non-empty string id');
  }
  ENEMY_TYPES[enemyDef.id] = enemyDef;
  return enemyDef;
}

/**
 * Retrieves an enemy archetype by id.
 */
export function getEnemyType(id) {
  return ENEMY_TYPES[id] || null;
}
