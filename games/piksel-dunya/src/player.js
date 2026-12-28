import {
  TILE_SIZE,
  WORLD_W,
  WORLD_H,
  BLOCK,
  BG,
  ITEM,
  ITEMS_BY_ID,
  RECIPES,
  isSolidBlock,
} from './blocks.js';
import { getTile, setTile, getBgWall, setBgWall } from './world.js';

export const HOTBAR_SIZE = 9;
export const INVENTORY_SIZE = 27;
export const PLAYER_REACH_TILES = 5.5;

const PLAYER_WIDTH = 14;
const PLAYER_HEIGHT = 34;

const MAX_RUN_SPEED = 172;
const GROUND_ACCEL = 1520;
const GROUND_FRICTION = 1620;
const AIR_ACCEL = 1080;
const AIR_DRAG = 320;
const GRAVITY = 880;
const MAX_FALL_SPEED = 540;
const JUMP_VELOCITY = -360;
const COYOTE_DURATION = 0.11;
const JUMP_BUFFER_DURATION = 0.12;
const HAND_MINING_POWER = 0.85;
const HIT_SOUND_INTERVAL = 0.21;
const MAX_DROPS = 120;

const BG_META = {
  [BG.DIRT]: { hardness: 0.45, material: 'dirt', dropItem: ITEM.DIRT },
  [BG.STONE]: { hardness: 0.9, material: 'stone', dropItem: ITEM.STONE },
  [BG.SANDSTONE]: { hardness: 0.75, material: 'sand', dropItem: ITEM.SANDSTONE },
  [BG.WOOD]: { hardness: 0.55, material: 'wood', dropItem: ITEM.WOOD_WALL },
  [BG.STONE_BRICK]: { hardness: 0.95, material: 'stone', dropItem: ITEM.STONE_WALL },
};

function clamp(val, min, max) {
  return val < min ? min : val > max ? max : val;
}

function getMaxStack(itemId) {
  const meta = ITEMS_BY_ID[itemId];
  return meta && typeof meta.maxStack === 'number' ? meta.maxStack : 99;
}

function isReplaceableBlock(blockId) {
  return (
    blockId === BLOCK.AIR ||
    blockId === BLOCK.TALL_GRASS ||
    blockId === BLOCK.FLOWER
  );
}

function overlapsTile(player, tx, ty) {
  const tileLeft = tx * TILE_SIZE;
  const tileTop = ty * TILE_SIZE;
  const tileRight = tileLeft + TILE_SIZE;
  const tileBottom = tileTop + TILE_SIZE;
  return (
    player.x + player.width > tileLeft + 0.5 &&
    player.x < tileRight - 0.5 &&
    player.y + player.height > tileTop + 0.5 &&
    player.y < tileBottom - 0.5
  );
}

function hasPlacementSupport(world, tx, ty) {
  if (getBgWall(world, tx, ty) !== BG.NONE) return true;
  const neighbors = [
    [tx - 1, ty],
    [tx + 1, ty],
    [tx, ty - 1],
    [tx, ty + 1],
  ];
  for (let i = 0; i < neighbors.length; i++) {
    const [nx, ny] = neighbors[i];
    if (nx < 0 || nx >= WORLD_W || ny < 0 || ny >= WORLD_H) continue;
    const nTile = getTile(world, nx, ny);
    if (nTile !== BLOCK.AIR) return true;
  }
  return false;
}

export function createPlayer(spawnTile = { x: Math.floor(WORLD_W / 2), y: 20 }) {
  const stx = typeof spawnTile?.x === 'number' ? spawnTile.x : Math.floor(WORLD_W / 2);
  const sty = typeof spawnTile?.y === 'number' ? spawnTile.y : 20;

  const slots = new Array(INVENTORY_SIZE).fill(null);
  const starterItems = [
    { itemId: ITEM.PICK_WOOD, count: 1 },
    { itemId: ITEM.TORCH, count: 8 },
    { itemId: ITEM.PLANKS, count: 16 },
    { itemId: ITEM.DIRT, count: 16 },
    { itemId: ITEM.WOOD_WALL, count: 16 },
    { itemId: ITEM.DOOR_CLOSED, count: 2 },
    { itemId: ITEM.GLASS, count: 8 },
  ];
  for (let i = 0; i < starterItems.length && i < HOTBAR_SIZE; i++) {
    slots[i] = { ...starterItems[i] };
  }

  return {
    x: stx * TILE_SIZE + (TILE_SIZE - PLAYER_WIDTH) * 0.5,
    y: (sty + 1) * TILE_SIZE - PLAYER_HEIGHT,
    vx: 0,
    vy: 0,
    width: PLAYER_WIDTH,
    height: PLAYER_HEIGHT,
    facing: 1,
    grounded: false,
    coyoteTimer: 0,
    jumpBuffer: 0,
    walkCycle: 0,
    swingTimer: 0,
    swingDuration: 0.24,
    selectedSlot: 0,
    slots,
    mining: {
      active: false,
      tx: -1,
      ty: -1,
      isBg: false,
      progress: 0,
      hitSoundTimer: 0,
    },
  };
}

export function serializePlayer(player) {
  return {
    x: Math.round(player.x * 100) / 100,
    y: Math.round(player.y * 100) / 100,
    facing: player.facing >= 0 ? 1 : -1,
    selectedSlot: clamp(player.selectedSlot | 0, 0, HOTBAR_SIZE - 1),
    slots: player.slots.slice(0, INVENTORY_SIZE).map((slot) =>
      slot && slot.count > 0 ? { itemId: slot.itemId, count: slot.count } : null
    ),
  };
}

export function hydratePlayer(player, savedData) {
  if (!player || !savedData || typeof savedData !== 'object') return player;

  const maxX = WORLD_W * TILE_SIZE - player.width;
  const maxY = WORLD_H * TILE_SIZE - player.height;
  if (Number.isFinite(savedData.x)) {
    player.x = clamp(savedData.x, 0, maxX);
  }
  if (Number.isFinite(savedData.y)) {
    player.y = clamp(savedData.y, 0, maxY);
  }
  if (savedData.facing === 1 || savedData.facing === -1) {
    player.facing = savedData.facing;
  }
  if (Number.isInteger(savedData.selectedSlot)) {
    player.selectedSlot = clamp(savedData.selectedSlot, 0, HOTBAR_SIZE - 1);
  }

  if (Array.isArray(savedData.slots)) {
    const nextSlots = new Array(INVENTORY_SIZE).fill(null);
    for (let i = 0; i < INVENTORY_SIZE && i < savedData.slots.length; i++) {
      const entry = savedData.slots[i];
      if (
        entry &&
        typeof entry.itemId === 'number' &&
        ITEMS_BY_ID[entry.itemId] &&
        Number.isFinite(entry.count) &&
        entry.count > 0
      ) {
        nextSlots[i] = {
          itemId: entry.itemId,
          count: Math.min(Math.floor(entry.count), getMaxStack(entry.itemId)),
        };
      }
    }
    player.slots = nextSlots;
  }

  player.vx = 0;
  player.vy = 0;
  player.grounded = false;
  player.coyoteTimer = 0;
  player.jumpBuffer = 0;
  player.swingTimer = 0;
  player.mining = {
    active: false,
    tx: -1,
    ty: -1,
    isBg: false,
    progress: 0,
    hitSoundTimer: 0,
  };

  return player;
}

function canFitInSlots(slots, itemId, count) {
  if (!ITEMS_BY_ID[itemId] || count <= 0) return false;
  const maxStack = getMaxStack(itemId);
  let capacity = 0;
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    if (!slot) {
      capacity += maxStack;
    } else if (slot.itemId === itemId && slot.count < maxStack) {
      capacity += maxStack - slot.count;
    }
    if (capacity >= count) return true;
  }
  return false;
}

export function addItem(player, itemId, count = 1) {
  if (!player || !ITEMS_BY_ID[itemId] || count <= 0) return false;
  const amount = Math.floor(count);
  if (amount <= 0) return false;

  if (!canFitInSlots(player.slots, itemId, amount)) {
    return false;
  }

  const maxStack = getMaxStack(itemId);
  let remaining = amount;

  // Stack into existing matching stacks first
  for (let i = 0; i < player.slots.length && remaining > 0; i++) {
    const slot = player.slots[i];
    if (slot && slot.itemId === itemId && slot.count < maxStack) {
      const space = maxStack - slot.count;
      const toAdd = Math.min(space, remaining);
      slot.count += toAdd;
      remaining -= toAdd;
    }
  }

  // Fill first available empty hotbar/inventory slot
  for (let i = 0; i < player.slots.length && remaining > 0; i++) {
    if (!player.slots[i]) {
      const toAdd = Math.min(maxStack, remaining);
      player.slots[i] = { itemId, count: toAdd };
      remaining -= toAdd;
    }
  }

  return remaining === 0;
}

export function countItem(player, itemId) {
  if (!player || !Array.isArray(player.slots)) return 0;
  let total = 0;
  for (let i = 0; i < player.slots.length; i++) {
    const slot = player.slots[i];
    if (slot && slot.itemId === itemId) {
      total += slot.count;
    }
  }
  return total;
}

export function removeItem(player, itemId, count = 1) {
  if (!player || count <= 0) return false;
  const amount = Math.floor(count);
  if (countItem(player, itemId) < amount) return false;

  let remaining = amount;
  // Consume from backpack slots first so hotbar stacks stay organized
  for (let i = player.slots.length - 1; i >= 0 && remaining > 0; i--) {
    const slot = player.slots[i];
    if (slot && slot.itemId === itemId) {
      const take = Math.min(slot.count, remaining);
      slot.count -= take;
      remaining -= take;
      if (slot.count <= 0) {
        player.slots[i] = null;
      }
    }
  }

  return remaining === 0;
}

export function canCraft(player, recipe) {
  if (!player || !recipe || !Array.isArray(recipe.ingredients) || !recipe.output) {
    return false;
  }
  for (let i = 0; i < recipe.ingredients.length; i++) {
    const ing = recipe.ingredients[i];
    if (countItem(player, ing.itemId) < ing.count) {
      return false;
    }
  }

  // Dry-run slot availability after consuming ingredients
  const simSlots = player.slots.map((s) => (s ? { itemId: s.itemId, count: s.count } : null));
  for (let i = 0; i < recipe.ingredients.length; i++) {
    const ing = recipe.ingredients[i];
    let rem = ing.count;
    for (let j = simSlots.length - 1; j >= 0 && rem > 0; j--) {
      if (simSlots[j] && simSlots[j].itemId === ing.itemId) {
        const take = Math.min(simSlots[j].count, rem);
        simSlots[j].count -= take;
        rem -= take;
        if (simSlots[j].count <= 0) simSlots[j] = null;
      }
    }
  }

  return canFitInSlots(simSlots, recipe.output.itemId, recipe.output.count);
}

export function craftRecipe(player, recipe) {
  if (!canCraft(player, recipe)) return false;

  for (let i = 0; i < recipe.ingredients.length; i++) {
    const ing = recipe.ingredients[i];
    removeItem(player, ing.itemId, ing.count);
  }
  addItem(player, recipe.output.itemId, recipe.output.count);
  return true;
}

export function swapSlots(player, indexA, indexB) {
  if (
    !player ||
    !Array.isArray(player.slots) ||
    indexA === indexB ||
    indexA < 0 ||
    indexA >= INVENTORY_SIZE ||
    indexB < 0 ||
    indexB >= INVENTORY_SIZE
  ) {
    return;
  }

  const slotA = player.slots[indexA];
  const slotB = player.slots[indexB];

  // Merge matching stacks if destination has room
  if (slotA && slotB && slotA.itemId === slotB.itemId) {
    const maxStack = getMaxStack(slotB.itemId);
    if (slotB.count < maxStack) {
      const transfer = Math.min(maxStack - slotB.count, slotA.count);
      slotB.count += transfer;
      slotA.count -= transfer;
      if (slotA.count <= 0) {
        player.slots[indexA] = null;
      }
      return;
    }
  }

  player.slots[indexA] = slotB;
  player.slots[indexB] = slotA;
}

export function getSelectedItem(player) {
  if (!player || !Array.isArray(player.slots)) return null;
  const idx = clamp(player.selectedSlot | 0, 0, HOTBAR_SIZE - 1);
  const slot = player.slots[idx];
  if (!slot || slot.count <= 0) return null;
  const meta = ITEMS_BY_ID[slot.itemId] || null;
  return { itemId: slot.itemId, count: slot.count, meta };
}

export function getBestMiningPower(player) {
  const selected = getSelectedItem(player);
  if (
    selected &&
    selected.meta &&
    selected.meta.category === 'tool' &&
    typeof selected.meta.miningPower === 'number'
  ) {
    return selected.meta.miningPower;
  }
  return HAND_MINING_POWER;
}

export function isTileInReach(player, tx, ty) {
  if (!player) return false;
  if (tx < 0 || tx >= WORLD_W || ty < 0 || ty >= WORLD_H) return false;
  const px = player.x + player.width * 0.5;
  const py = player.y + player.height * 0.45;
  const cx = (tx + 0.5) * TILE_SIZE;
  const cy = (ty + 0.5) * TILE_SIZE;
  const distTiles = Math.hypot(cx - px, cy - py) / TILE_SIZE;
  return distTiles <= PLAYER_REACH_TILES;
}

function resolveAxisX(player, world) {
  const minTy = Math.floor((player.y + 0.05) / TILE_SIZE);
  const maxTy = Math.floor((player.y + player.height - 0.05) / TILE_SIZE);

  if (player.vx > 0) {
    const tx = Math.floor((player.x + player.width) / TILE_SIZE);
    for (let ty = minTy; ty <= maxTy; ty++) {
      if (isSolidBlock(getTile(world, tx, ty))) {
        player.x = tx * TILE_SIZE - player.width - 0.01;
        player.vx = 0;
        break;
      }
    }
  } else if (player.vx < 0) {
    const tx = Math.floor(player.x / TILE_SIZE);
    for (let ty = minTy; ty <= maxTy; ty++) {
      if (isSolidBlock(getTile(world, tx, ty))) {
        player.x = (tx + 1) * TILE_SIZE + 0.01;
        player.vx = 0;
        break;
      }
    }
  }
}

function resolveAxisY(player, world) {
  const minTx = Math.floor((player.x + 0.05) / TILE_SIZE);
  const maxTx = Math.floor((player.x + player.width - 0.05) / TILE_SIZE);

  player.grounded = false;
  if (player.vy >= 0) {
    const ty = Math.floor((player.y + player.height) / TILE_SIZE);
    for (let tx = minTx; tx <= maxTx; tx++) {
      if (isSolidBlock(getTile(world, tx, ty))) {
        player.y = ty * TILE_SIZE - player.height;
        player.vy = 0;
        player.grounded = true;
        break;
      }
    }
  } else {
    const ty = Math.floor(player.y / TILE_SIZE);
    for (let tx = minTx; tx <= maxTx; tx++) {
      if (isSolidBlock(getTile(world, tx, ty))) {
        player.y = (ty + 1) * TILE_SIZE + 0.01;
        player.vy = 0;
        break;
      }
    }
  }
}

function resetMining(player) {
  player.mining.active = false;
  player.mining.tx = -1;
  player.mining.ty = -1;
  player.mining.isBg = false;
  player.mining.progress = 0;
  player.mining.hitSoundTimer = 0;
}

function spawnDrop(drops, tx, ty, itemId) {
  if (!Array.isArray(drops) || !itemId || !ITEMS_BY_ID[itemId]) return;
  if (drops.length >= MAX_DROPS) {
    drops.shift();
  }
  drops.push({
    x: (tx + 0.5) * TILE_SIZE,
    y: (ty + 0.5) * TILE_SIZE,
    vx: (Math.random() - 0.5) * 95,
    vy: -115 - Math.random() * 45,
    itemId,
    count: 1,
    age: 0,
    bobPhase: Math.random() * Math.PI * 2,
  });
}

function updateDrops(player, world, drops, dt, events) {
  if (!Array.isArray(drops) || drops.length === 0) return;

  const px = player.x + player.width * 0.5;
  const py = player.y + player.height * 0.5;
  const magnetRadius = TILE_SIZE * 3.1;
  const pickupRadius = TILE_SIZE * 0.95;

  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.age = (d.age || 0) + dt;
    if (d.age > 300) {
      drops.splice(i, 1);
      continue;
    }

    const dx = px - d.x;
    const dy = py - d.y;
    const dist = Math.hypot(dx, dy);

    if (d.age > 0.12 && dist <= pickupRadius) {
      if (addItem(player, d.itemId, d.count || 1)) {
        events?.onPickup?.(d.itemId);
        drops.splice(i, 1);
        continue;
      }
    }

    if (d.age > 0.16 && dist < magnetRadius && dist > 0.001) {
      const pull = (1 - dist / magnetRadius) * 680 + 180;
      d.vx += (dx / dist) * pull * dt;
      d.vy += (dy / dist) * pull * dt;
      const speed = Math.hypot(d.vx, d.vy);
      if (speed > 280) {
        d.vx = (d.vx / speed) * 280;
        d.vy = (d.vy / speed) * 280;
      }
    } else {
      d.vy = Math.min(d.vy + GRAVITY * 0.72 * dt, 380);
      d.vx *= Math.max(0, 1 - 5.5 * dt);
    }

    // Move drop X
    const nextX = clamp(d.x + d.vx * dt, 4, WORLD_W * TILE_SIZE - 4);
    const txX = Math.floor(nextX / TILE_SIZE);
    const tyCur = Math.floor(d.y / TILE_SIZE);
    if (isSolidBlock(getTile(world, txX, tyCur))) {
      d.vx *= -0.35;
    } else {
      d.x = nextX;
    }

    // Move drop Y
    const nextY = clamp(d.y + d.vy * dt, 4, WORLD_H * TILE_SIZE - 4);
    const txCur = Math.floor(d.x / TILE_SIZE);
    const tyFeet = Math.floor((nextY + 5) / TILE_SIZE);
    if (d.vy >= 0 && isSolidBlock(getTile(world, txCur, tyFeet))) {
      d.y = tyFeet * TILE_SIZE - 5;
      d.vy = 0;
      d.vx *= 0.78;
    } else {
      d.y = nextY;
    }
  }
}

export function updatePlayer(player, world, input = {}, dt = 1 / 60, drops = [], events = {}) {
  if (!player || !world) return;
  const step = clamp(Number.isFinite(dt) ? dt : 1 / 60, 0, 0.05);

  // Horizontal movement
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0) {
    const accel = player.grounded ? GROUND_ACCEL : AIR_ACCEL;
    player.vx += moveDir * accel * step;
    player.vx = clamp(player.vx, -MAX_RUN_SPEED, MAX_RUN_SPEED);
    player.facing = moveDir;
  } else {
    const decel = player.grounded ? GROUND_FRICTION : AIR_DRAG;
    if (Math.abs(player.vx) <= decel * step) {
      player.vx = 0;
    } else {
      player.vx -= Math.sign(player.vx) * decel * step;
    }
  }

  // Coyote time & jump buffer
  if (player.grounded) {
    player.coyoteTimer = COYOTE_DURATION;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - step);
  }

  if (input.jumpPressed) {
    player.jumpBuffer = JUMP_BUFFER_DURATION;
  } else {
    player.jumpBuffer = Math.max(0, player.jumpBuffer - step);
  }

  if ((player.jumpBuffer > 0 || (input.jump && player.grounded)) && player.coyoteTimer > 0) {
    player.vy = JUMP_VELOCITY;
    player.grounded = false;
    player.coyoteTimer = 0;
    player.jumpBuffer = 0;
    events?.onJump?.();
  }

  // Variable jump height when jump button released early
  if (!input.jump && player.vy < -130) {
    player.vy *= Math.pow(0.45, step * 10);
  }

  // Gravity
  player.vy = Math.min(player.vy + GRAVITY * step, MAX_FALL_SPEED);

  // Move X then resolve X
  player.x = clamp(player.x + player.vx * step, 0, WORLD_W * TILE_SIZE - player.width);
  resolveAxisX(player, world);

  // Move Y then resolve Y
  player.y = clamp(player.y + player.vy * step, 0, WORLD_H * TILE_SIZE - player.height);
  resolveAxisY(player, world);

  // Walk & swing animations
  if (player.grounded && Math.abs(player.vx) > 8) {
    player.walkCycle += Math.abs(player.vx) * step * 0.085;
  } else {
    player.walkCycle *= Math.max(0, 1 - 10 * step);
  }

  if (player.swingTimer > 0) {
    player.swingTimer = Math.max(0, player.swingTimer - step);
  }

  // Mining foreground block or background wall
  const tx = Number.isInteger(input.targetTx) ? input.targetTx : -1;
  const ty = Number.isInteger(input.targetTy) ? input.targetTy : -1;

  if (input.mining && isTileInReach(player, tx, ty)) {
    const fg = getTile(world, tx, ty);
    const bg = getBgWall(world, tx, ty);

    let isBg = false;
    let targetId = BLOCK.AIR;
    let hardness = Infinity;
    let material = 'dirt';
    let dropItem = null;

    if (fg !== BLOCK.AIR) {
      const meta = ITEMS_BY_ID[fg];
      isBg = false;
      targetId = fg;
      hardness = meta && typeof meta.hardness === 'number' ? meta.hardness : 0.6;
      material = meta?.material || 'dirt';
      dropItem = meta?.dropItem ?? fg;
    } else if (bg !== BG.NONE) {
      const bgInfo = BG_META[bg] || { hardness: 0.6, material: 'wood', dropItem: null };
      isBg = true;
      targetId = bg;
      hardness = bgInfo.hardness;
      material = bgInfo.material;
      dropItem = bgInfo.dropItem;
    }

    if (targetId === BLOCK.AIR || !Number.isFinite(hardness)) {
      resetMining(player);
    } else {
      const sameTarget =
        player.mining.active &&
        player.mining.tx === tx &&
        player.mining.ty === ty &&
        player.mining.isBg === isBg;

      if (!sameTarget) {
        player.mining.active = true;
        player.mining.tx = tx;
        player.mining.ty = ty;
        player.mining.isBg = isBg;
        player.mining.progress = 0;
        player.mining.hitSoundTimer = 0;
      }

      // Face target while mining
      const targetWorldX =
        typeof input.aimWorldX === 'number' ? input.aimWorldX : (tx + 0.5) * TILE_SIZE;
      const playerCenterX = player.x + player.width * 0.5;
      if (Math.abs(targetWorldX - playerCenterX) > 2) {
        player.facing = targetWorldX >= playerCenterX ? 1 : -1;
      }

      if (player.swingTimer <= 0) {
        player.swingTimer = player.swingDuration;
      }

      const power = getBestMiningPower(player);
      const effectiveHardness = Math.max(0.06, hardness);
      player.mining.progress += (step * power) / effectiveHardness;

      player.mining.hitSoundTimer -= step;
      if (player.mining.hitSoundTimer <= 0) {
        events?.onHit?.(material, tx, ty);
        player.mining.hitSoundTimer = HIT_SOUND_INTERVAL;
      }

      if (player.mining.progress >= 1) {
        if (isBg) {
          setBgWall(world, tx, ty, BG.NONE);
        } else {
          setTile(world, tx, ty, BLOCK.AIR);
        }

        if (dropItem && dropItem !== BLOCK.AIR) {
          spawnDrop(drops, tx, ty, dropItem);
        }
        events?.onBreak?.(targetId, material, tx, ty, isBg);
        resetMining(player);
      }
    }
  } else if (player.mining.active) {
    resetMining(player);
  }

  // Update dropped items & magnetic pickup
  updateDrops(player, world, drops, step, events);
}

export function interactOrPlace(player, world, tx, ty, events = {}) {
  if (!player || !world) return { ok: false, reason: 'invalid_state' };
  if (!isTileInReach(player, tx, ty)) {
    return { ok: false, reason: 'out_of_reach' };
  }

  const targetCenterX = (tx + 0.5) * TILE_SIZE;
  const playerCenterX = player.x + player.width * 0.5;
  if (Math.abs(targetCenterX - playerCenterX) > 2) {
    player.facing = targetCenterX >= playerCenterX ? 1 : -1;
  }

  const fg = getTile(world, tx, ty);

  // Door interaction
  if (fg === BLOCK.DOOR_CLOSED) {
    setTile(world, tx, ty, BLOCK.DOOR_OPEN);
    player.swingTimer = player.swingDuration;
    events?.onDoor?.(true);
    return { ok: true, action: 'door' };
  }
  if (fg === BLOCK.DOOR_OPEN) {
    if (overlapsTile(player, tx, ty)) {
      return { ok: false, reason: 'blocked_by_player' };
    }
    setTile(world, tx, ty, BLOCK.DOOR_CLOSED);
    player.swingTimer = player.swingDuration;
    events?.onDoor?.(false);
    return { ok: true, action: 'door' };
  }

  const selected = getSelectedItem(player);
  if (!selected || !selected.meta) {
    return { ok: false, reason: 'no_item' };
  }

  const { meta } = selected;
  const slotIndex = clamp(player.selectedSlot | 0, 0, HOTBAR_SIZE - 1);

  // Background wall placement
  if (meta.category === 'wall' && typeof meta.placesBg === 'number') {
    const currentBg = getBgWall(world, tx, ty);
    if (currentBg === meta.placesBg) {
      return { ok: false, reason: 'same_wall' };
    }
    setBgWall(world, tx, ty, meta.placesBg);
    player.slots[slotIndex].count -= 1;
    if (player.slots[slotIndex].count <= 0) {
      player.slots[slotIndex] = null;
    }
    player.swingTimer = player.swingDuration;
    events?.onPlace?.(meta.material || 'wood', tx, ty);
    return { ok: true, action: 'place_wall' };
  }

  // Foreground block placement
  if (meta.category === 'block' && typeof meta.placesBlock === 'number') {
    if (!isReplaceableBlock(fg)) {
      return { ok: false, reason: 'occupied' };
    }
    if (isSolidBlock(meta.placesBlock) && overlapsTile(player, tx, ty)) {
      return { ok: false, reason: 'blocked_by_player' };
    }
    if (!hasPlacementSupport(world, tx, ty)) {
      return { ok: false, reason: 'no_support' };
    }

    setTile(world, tx, ty, meta.placesBlock);
    player.slots[slotIndex].count -= 1;
    if (player.slots[slotIndex].count <= 0) {
      player.slots[slotIndex] = null;
    }
    player.swingTimer = player.swingDuration;
    events?.onPlace?.(meta.material || 'dirt', tx, ty);
    return { ok: true, action: 'place_block' };
  }

  return { ok: false, reason: 'not_placeable' };
}

export { RECIPES };
