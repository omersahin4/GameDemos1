// Core gameplay and tuning constants shared across all modules

export const TILE_SIZE = 48;

// Player
export const PLAYER_RADIUS = 13;
export const PLAYER_WALK_SPEED = 128;
export const PLAYER_SPRINT_SPEED = 225;

// Battery / Flashlight Power
export const BATTERY_MAX = 100;
export const BATTERY_DRAIN_PER_SEC = 2.6;
export const BATTERY_PICKUP_AMOUNT = 38;
export const BATTERY_PICKUP_RADIUS = 26;

// Sprint / Stamina
export const SPRINT_MAX = 100;
export const SPRINT_DRAIN_PER_SEC = 34;
export const SPRINT_REGEN_PER_SEC = 18;
export const SPRINT_REGEN_DELAY = 0.85;

// Dynamic Flashlight Cone (wider & shorter at full battery, narrows as battery drains)
export const FLASHLIGHT_HALF_ANGLE_MAX = 0.34;
export const FLASHLIGHT_HALF_ANGLE_MIN = 0.10;
export const FLASHLIGHT_HALF_ANGLE = FLASHLIGHT_HALF_ANGLE_MAX;
export const FLASHLIGHT_RANGE = 275;
export const FLASHLIGHT_RANGE_MIN = 185;
export const FLASHLIGHT_LOW_THRESHOLD = 25;

// Monster
export const MONSTER_RADIUS = 16;
export const MONSTER_STALK_SPEED = 88;
export const MONSTER_CHASE_SPEED = 118;
export const MONSTER_ARM_MAX_REACH = 148;
export const MONSTER_ATTACK_RANGE = 112;

// Exit
export const EXIT_TRIGGER_RADIUS = 38;
