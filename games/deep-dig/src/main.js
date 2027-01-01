// Derin Kazı 3D — Main Game Loop, HUD, Sales & 4-Upgrade Modal, and QA Hooks

import {
  WORLD_CFG,
  LAYERS,
  BLOCK_TYPES,
  PICKAXE_TIERS,
  getPickaxeStats,
  getBackpackStats,
  getAutoMinerStats,
  getExpansionStats,
  getLayerForDepth,
} from './config.js';
import {
  createMineWorld,
  loadDigSave,
  saveDigProgress,
  resetDigSave,
} from './mine.js';
import { createWorld3D } from './world3d.js';
import { createPlayerController } from './player3d.js';
import { createDigAudio } from './audio.js';

// ---------- Formatting Helpers ----------

function formatNumber(n) {
  const num = Math.floor(Number(n) || 0);
  return num.toLocaleString('tr-TR');
}

function formatRate(rate) {
  const num = Number(rate) || 0;
  if (num <= 0) return '+0/sn';
  if (num >= 10 || Math.abs(num - Math.round(num)) < 0.05) {
    return `+${Math.round(num).toLocaleString('tr-TR')}/sn`;
  }
  return `+${num.toFixed(1).replace('.', ',')}/sn`;
}

function hexIntToCss(hexInt) {
  const clamped = (Number(hexInt) || 0) & 0xffffff;
  return `#${clamped.toString(16).padStart(6, '0')}`;
}

function hexToRgba(hexStr, alpha) {
  const clean = String(hexStr || '#65a30d').replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Piecewise mapping across the 5 visual stratum bands (20% each)
function computeDepthTrackPercent(depth) {
  const d = Math.max(0, Number(depth) || 0);
  if (d <= 10) {
    return 2 + (d / 11) * 18;
  }
  if (d <= 25) {
    return 20 + ((d - 11) / 15) * 20;
  }
  if (d <= 45) {
    return 40 + ((d - 26) / 20) * 20;
  }
  if (d <= 75) {
    return 60 + ((d - 46) / 30) * 20;
  }
  const extra = 1 - Math.exp(-(d - 76) / 40);
  return 80 + extra * 18;
}

// ---------- DOM References ----------

const dom = {
  canvas: document.getElementById('game-canvas'),
  teleportFlash: document.getElementById('teleport-flash'),

  goldValue: document.getElementById('gold-value'),
  passiveBadge: document.getElementById('passive-badge'),
  backpackCard: document.getElementById('backpack-card'),
  backpackCount: document.getElementById('backpack-count'),
  backpackFill: document.getElementById('backpack-fill'),

  shopHintBtn: document.getElementById('shop-hint-btn'),
  soundToggleBtn: document.getElementById('sound-toggle-btn'),
  backHubBtn: document.getElementById('back-hub-btn'),

  depthMeter: document.getElementById('depth-meter'),
  depthMeterAccent: document.getElementById('depth-meter-accent'),
  depthValue: document.getElementById('depth-value'),
  layerPill: document.getElementById('layer-pill'),
  layerDot: document.getElementById('layer-dot'),
  layerName: document.getElementById('layer-name'),
  nextLayerText: document.getElementById('next-layer-text'),
  depthMarker: document.getElementById('depth-marker'),
  recordDepth: document.getElementById('record-depth'),
  stratumZones: Array.from(document.querySelectorAll('.stratum-zone')),

  crosshair: document.getElementById('crosshair'),
  targetInfo: document.getElementById('target-info'),
  targetSwatch: document.getElementById('target-swatch'),
  targetName: document.getElementById('target-name'),
  targetValue: document.getElementById('target-value'),
  targetHpFill: document.getElementById('target-hp-fill'),
  targetHpText: document.getElementById('target-hp-text'),

  chestBanner: document.getElementById('chest-banner'),
  chestBannerText: document.getElementById('chest-banner-text'),
  toastStack: document.getElementById('toast-stack'),
  backpackWarning: document.getElementById('backpack-warning'),

  startOverlay: document.getElementById('start-overlay'),
  startCard: document.getElementById('start-card'),
  pauseCard: document.getElementById('pause-card'),
  startPlayBtn: document.getElementById('start-play-btn'),
  resumeBtn: document.getElementById('resume-btn'),
  pauseShopBtn: document.getElementById('pause-shop-btn'),

  shopModal: document.getElementById('shop-modal'),
  shopCloseBtn: document.getElementById('shop-close-btn'),
  modalGold: document.getElementById('modal-gold'),
  modalPassive: document.getElementById('modal-passive'),
  modalBackpackStatus: document.getElementById('modal-backpack-status'),
  sellOreChips: document.getElementById('sell-ore-chips'),
  sellAllBtn: document.getElementById('sell-all-btn'),
  resetSaveBtn: document.getElementById('reset-save-btn'),
  modalResumeBtn: document.getElementById('modal-resume-btn'),

  upgradeCards: {
    pickaxe: document.querySelector('[data-upgrade="pickaxe"]'),
    backpack: document.querySelector('[data-upgrade="backpack"]'),
    autoMiner: document.querySelector('[data-upgrade="autoMiner"]'),
    expansion: document.querySelector('[data-upgrade="expansion"]'),
  },
  upgradeLvls: {
    pickaxe: document.getElementById('upg-pickaxe-lvl'),
    backpack: document.getElementById('upg-backpack-lvl'),
    autoMiner: document.getElementById('upg-autoMiner-lvl'),
    expansion: document.getElementById('upg-expansion-lvl'),
  },
  upgradePreviews: {
    pickaxe: document.getElementById('upg-pickaxe-preview'),
    backpack: document.getElementById('upg-backpack-preview'),
    autoMiner: document.getElementById('upg-autoMiner-preview'),
    expansion: document.getElementById('upg-expansion-preview'),
  },
  upgradeBtns: {
    pickaxe: document.getElementById('upg-pickaxe-btn'),
    backpack: document.getElementById('upg-backpack-btn'),
    autoMiner: document.getElementById('upg-autoMiner-btn'),
    expansion: document.getElementById('upg-expansion-btn'),
  },
};

// ---------- Game State & Mine Proxy ----------

let state = loadDigSave();
let activeMine = createMineWorld(state.seed, state.upgrades.expansion);

// Stable delegate so world3d & player3d never hold stale references across resetSave()
const mineProxy = {
  get seed() {
    return activeMine.seed;
  },
  get dirty() {
    return activeMine.dirty;
  },
  set dirty(v) {
    activeMine.dirty = v;
  },
  markClean() {
    return activeMine.markClean();
  },
  getExpansionLevel() {
    return activeMine.getExpansionLevel();
  },
  getHalfExtent() {
    return activeMine.getHalfExtent();
  },
  getSizeLabel() {
    return activeMine.getSizeLabel();
  },
  isInsidePit(bx, bz) {
    return activeMine.isInsidePit(bx, bz);
  },
  isSolidAt(bx, by, bz) {
    return activeMine.isSolidAt(bx, by, bz);
  },
  getBlock(bx, by, bz) {
    return activeMine.getBlock(bx, by, bz);
  },
  getVisibleBlocks() {
    return activeMine.getVisibleBlocks();
  },
  getVisibleWallCells() {
    return activeMine.getVisibleWallCells();
  },
  damageBlock(bx, by, bz, dmg) {
    return activeMine.damageBlock(bx, by, bz, dmg);
  },
  expandPit(lvl) {
    return activeMine.expandPit(lvl);
  },
  setBlockType(bx, by, bz, typeId) {
    return activeMine.setBlockType(bx, by, bz, typeId);
  },
  raycastBlock(ox, oy, oz, dx, dy, dz, maxDist) {
    return activeMine.raycastBlock(ox, oy, oz, dx, dy, dz, maxDist);
  },
  getStats() {
    return activeMine.getStats();
  },
};

const audio = createDigAudio();
const world = createWorld3D(dom.canvas, mineProxy);
const player = createPlayerController(world.camera, dom.canvas, mineProxy);

// Apply persisted upgrade visuals on boot
world.setPickaxeTier(getPickaxeStats(state.upgrades.pickaxe).tierIndex);
world.setAutoMinerLevel(state.upgrades.autoMiner);
world.syncExpansion();
world.syncMineMeshes();
player.teleportToSurface();

// Runtime flags
let hasStarted = false;
let manualPlayMode = false;
let isShopOpen = false;
let isMouseDown = false;
let swingCooldown = 0;
let passiveGoldRemainder = 0;
let backpackDepthSurplus = 0;
let saveDirty = false;
let saveTimer = 0;
let stepSoundTimer = 0;
let currentTarget = null;
let currentDepth = 0;
let lastChestPopupText = '';

let chestBannerTimeout = null;
let warningTimeout = null;
let flashTimeout = null;
let crosshairHitTimeout = null;
let resetConfirmActive = false;
let resetConfirmTimeout = null;

// Cached HUD values to minimize redundant DOM writes
const hudCache = {
  gold: -1,
  passiveText: '',
  passiveActive: null,
  bagCount: -1,
  bagCap: -1,
  depth: -1,
  recordDepth: -1,
  layerIndex: -1,
  nearShop: null,
  targetKey: '',
  targetHp: -1,
};

const input = {
  forward: false,
  back: false,
  left: false,
  right: false,
  jump: false,
};

// ---------- Economy & Backpack Helpers ----------

function getBackpackCount() {
  let total = 0;
  for (const count of Object.values(state.backpack)) {
    total += Math.max(0, Math.floor(Number(count) || 0));
  }
  return total;
}

function getBackpackCapacity() {
  return getBackpackStats(state.upgrades.backpack).capacity;
}

function getBackpackValue() {
  let total = 0;
  for (const [typeId, count] of Object.entries(state.backpack)) {
    const def = BLOCK_TYPES[typeId];
    if (!def || def.unbreakable || def.isChest) continue;
    total += def.baseValue * Math.max(0, Math.floor(Number(count) || 0));
  }
  return Math.round(total + backpackDepthSurplus);
}

function isGameplayActive() {
  if (!hasStarted || isShopOpen) return false;
  return Boolean(player.isLocked || manualPlayMode);
}

function clearInputs() {
  input.forward = false;
  input.back = false;
  input.left = false;
  input.right = false;
  input.jump = false;
  isMouseDown = false;
}

function persistNow() {
  state = saveDigProgress(state);
  saveDirty = false;
  saveTimer = 0;
}

function markSaveDirty() {
  saveDirty = true;
}

// ---------- Feedback Banners & Toasts ----------

function showToast(message, variant = 'emerald', durationMs = 2600) {
  if (!dom.toastStack) return;
  const el = document.createElement('div');
  el.className = `toast-item ${variant}`;
  el.textContent = message;
  dom.toastStack.appendChild(el);

  while (dom.toastStack.children.length > 3) {
    dom.toastStack.removeChild(dom.toastStack.firstChild);
  }

  window.setTimeout(() => {
    if (el.parentNode) {
      el.parentNode.removeChild(el);
    }
  }, durationMs);
}

function showBackpackWarning(durationMs = 2600) {
  if (!dom.backpackWarning) return;
  dom.backpackWarning.classList.remove('hidden');
  // Restart subtle shake animation
  dom.backpackWarning.style.animation = 'none';
  void dom.backpackWarning.offsetWidth;
  dom.backpackWarning.style.animation = '';

  if (warningTimeout) window.clearTimeout(warningTimeout);
  warningTimeout = window.setTimeout(() => {
    dom.backpackWarning.classList.add('hidden');
  }, durationMs);
}

function hideBackpackWarning() {
  if (warningTimeout) {
    window.clearTimeout(warningTimeout);
    warningTimeout = null;
  }
  if (dom.backpackWarning) {
    dom.backpackWarning.classList.add('hidden');
  }
}

function showChestBanner(goldBonus) {
  const msg = `+${formatNumber(goldBonus)} Altın! (Hazine)`;
  lastChestPopupText = msg;
  if (!dom.chestBanner || !dom.chestBannerText) return;

  dom.chestBannerText.textContent = msg;
  dom.chestBanner.classList.remove('hidden');
  dom.chestBanner.style.animation = 'none';
  void dom.chestBanner.offsetWidth;
  dom.chestBanner.style.animation = '';

  if (chestBannerTimeout) window.clearTimeout(chestBannerTimeout);
  chestBannerTimeout = window.setTimeout(() => {
    dom.chestBanner.classList.add('hidden');
  }, 3000);
}

function triggerScreenTeleportFlash() {
  if (!dom.teleportFlash) return;
  dom.teleportFlash.classList.add('active');
  if (flashTimeout) window.clearTimeout(flashTimeout);
  flashTimeout = window.setTimeout(() => {
    dom.teleportFlash.classList.remove('active');
  }, 150);
}

function pulseCrosshair() {
  if (!dom.crosshair) return;
  dom.crosshair.classList.add('hitting');
  if (crosshairHitTimeout) window.clearTimeout(crosshairHitTimeout);
  crosshairHitTimeout = window.setTimeout(() => {
    dom.crosshair.classList.remove('hitting');
  }, 90);
}

// ---------- HUD Rendering ----------

function updateResourceHUD(force = false) {
  const goldInt = Math.floor(state.gold);
  if (force || hudCache.gold !== goldInt) {
    hudCache.gold = goldInt;
    dom.goldValue.textContent = formatNumber(goldInt);
  }

  const autoStats = getAutoMinerStats(state.upgrades.autoMiner, state.maxDepth);
  const passiveText = formatRate(autoStats.goldPerSec);
  const passiveActive = autoStats.goldPerSec > 0;
  if (force || hudCache.passiveText !== passiveText || hudCache.passiveActive !== passiveActive) {
    hudCache.passiveText = passiveText;
    hudCache.passiveActive = passiveActive;
    dom.passiveBadge.textContent = passiveText;
    dom.passiveBadge.classList.toggle('active', passiveActive);
  }

  const bagCount = getBackpackCount();
  const bagCap = getBackpackCapacity();
  if (force || hudCache.bagCount !== bagCount || hudCache.bagCap !== bagCap) {
    hudCache.bagCount = bagCount;
    hudCache.bagCap = bagCap;
    const pct = Math.min(100, bagCap > 0 ? (bagCount / bagCap) * 100 : 0);
    dom.backpackCount.textContent = `${bagCount} / ${bagCap}`;
    dom.backpackFill.style.width = `${pct.toFixed(1)}%`;

    const isFull = bagCount >= bagCap;
    const isNearFull = !isFull && pct >= 80;
    dom.backpackCard.classList.toggle('full', isFull);
    dom.backpackCard.classList.toggle('near-full', isNearFull);
  }

  const nearShop = Boolean(player.isNearShop());
  if (force || hudCache.nearShop !== nearShop) {
    hudCache.nearShop = nearShop;
    dom.shopHintBtn.classList.toggle('hidden', !nearShop);
  }
}

function updateDepthHUD(force = false) {
  const depth = Math.max(0, player.getDepth());
  currentDepth = depth;
  if (depth > state.maxDepth) {
    state.maxDepth = depth;
    markSaveDirty();
  }

  if (
    !force &&
    hudCache.depth === depth &&
    hudCache.recordDepth === state.maxDepth
  ) {
    return;
  }

  const info = getLayerForDepth(depth);
  hudCache.depth = depth;
  hudCache.recordDepth = state.maxDepth;

  dom.depthValue.textContent = `${depth}m`;
  dom.recordDepth.textContent = `${state.maxDepth}m`;

  if (info.metersToNext !== null) {
    dom.nextLayerText.textContent = `Sonraki: ${info.metersToNext}m`;
  } else {
    dom.nextLayerText.textContent = 'Sonsuz Derinlik!';
  }

  const trackPct = computeDepthTrackPercent(depth);
  dom.depthMarker.style.top = `${trackPct.toFixed(1)}%`;

  if (force || hudCache.layerIndex !== info.index) {
    hudCache.layerIndex = info.index;
    dom.layerName.textContent = info.layer.name;
    dom.depthMeter.style.setProperty('--layer-color', info.layer.color);
    dom.depthMeter.style.setProperty('--layer-accent', info.layer.accent);
    dom.layerPill.style.background = hexToRgba(info.layer.color, 0.28);
    dom.layerPill.style.borderColor = hexToRgba(info.layer.accent, 0.58);

    dom.stratumZones.forEach((zoneEl, idx) => {
      zoneEl.classList.toggle('active-zone', idx === info.index);
    });
  }
}

function updateTargetHUD(hit) {
  if (!hit || !hit.block || isShopOpen) {
    if (hudCache.targetKey !== '') {
      hudCache.targetKey = '';
      hudCache.targetHp = -1;
      dom.targetInfo.classList.add('hidden');
      dom.targetInfo.classList.remove('is-chest');
    }
    return;
  }

  const blk = hit.block;
  const def = BLOCK_TYPES[blk.typeId] || BLOCK_TYPES.dirt;
  const hpCeil = Math.ceil(blk.hp);

  if (hudCache.targetKey === blk.key && hudCache.targetHp === hpCeil) {
    return;
  }

  hudCache.targetKey = blk.key;
  hudCache.targetHp = hpCeil;

  dom.targetInfo.classList.remove('hidden');
  dom.targetInfo.classList.toggle('is-chest', Boolean(blk.isChest));
  dom.targetSwatch.style.background = hexIntToCss(blk.isChest ? def.accentColor : def.color);
  dom.targetName.textContent = blk.isChest ? `✨ ${def.name}` : def.name;
  dom.targetValue.textContent = blk.isChest
    ? 'Bonus Altın!'
    : `~${formatNumber(blk.value)} Altın`;

  const ratio = Math.max(0, Math.min(1, blk.maxHp > 0 ? blk.hp / blk.maxHp : 0));
  dom.targetHpFill.style.width = `${(ratio * 100).toFixed(1)}%`;
  dom.targetHpText.textContent = `${hpCeil}/${blk.maxHp}`;

  if (!blk.isChest) {
    if (ratio > 0.55) {
      dom.targetHpFill.style.background = 'linear-gradient(90deg, #22c55e, #84cc16)';
    } else if (ratio > 0.28) {
      dom.targetHpFill.style.background = 'linear-gradient(90deg, #f59e0b, #fbbf24)';
    } else {
      dom.targetHpFill.style.background = 'linear-gradient(90deg, #e11d48, #fb7185)';
    }
  } else {
    dom.targetHpFill.style.background = '';
  }
}

// ---------- Raycasting & Mining ----------

function raycastCurrentTarget() {
  const dir = player.getLookDirection();
  const camPos = world.camera.position;
  return mineProxy.raycastBlock(
    camPos.x,
    camPos.y,
    camPos.z,
    dir.dx,
    dir.dy,
    dir.dz,
    WORLD_CFG.reachDist
  );
}

function refreshTargetAndHighlight() {
  currentTarget = raycastCurrentTarget();
  if (currentTarget && currentTarget.block) {
    const blk = currentTarget.block;
    const damageRatio = blk.maxHp > 0 ? Math.max(0, Math.min(1, 1 - blk.hp / blk.maxHp)) : 0;
    world.setHighlight(currentTarget, damageRatio);
  } else {
    world.setHighlight(null, 0);
  }
  updateTargetHUD(currentTarget);
  return currentTarget;
}

function performMineSwing({ allowEmptySwing = true } = {}) {
  const pickaxe = getPickaxeStats(state.upgrades.pickaxe);
  const hit = refreshTargetAndHighlight();

  if (!hit || !hit.block) {
    if (allowEmptySwing) {
      world.triggerSwing();
      swingCooldown = pickaxe.swingInterval;
    }
    return {
      hit: false,
      broken: false,
      blockedByFullBackpack: false,
      block: null,
      gold: Math.floor(state.gold),
      backpackCount: getBackpackCount(),
    };
  }

  const blk = hit.block;
  const def = BLOCK_TYPES[blk.typeId] || BLOCK_TYPES.dirt;
  const bagCount = getBackpackCount();
  const bagCap = getBackpackCapacity();

  // Check full backpack (Treasure Chests bypass backpack capacity!)
  if (!blk.isChest && bagCount >= bagCap) {
    audio.playBackpackFull();
    showBackpackWarning();
    swingCooldown = Math.max(0.45, pickaxe.swingInterval);
    return {
      hit: false,
      broken: false,
      blockedByFullBackpack: true,
      block: blk,
      gold: Math.floor(state.gold),
      backpackCount: bagCount,
    };
  }

  world.triggerSwing();
  pulseCrosshair();
  swingCooldown = pickaxe.swingInterval;

  const res = mineProxy.damageBlock(hit.bx, hit.by, hit.bz, pickaxe.damage);
  if (!res.hit) {
    return {
      hit: false,
      broken: false,
      blockedByFullBackpack: false,
      block: null,
      gold: Math.floor(state.gold),
      backpackCount: bagCount,
    };
  }

  const pitchRatio = 0.96 + (1 - res.hpRatio) * 0.36;
  audio.playHit(def.material, pitchRatio);

  if (res.broken) {
    const brokenBlock = res.block;
    world.spawnBlockBurst(
      brokenBlock.bx,
      brokenBlock.by,
      brokenBlock.bz,
      brokenBlock.isChest ? def.accentColor : def.color,
      Boolean(brokenBlock.isChest)
    );
    world.syncMineMeshes();
    state.stats.blocksBroken += 1;

    if (brokenBlock.isChest) {
      const bonus = Math.max(1, Math.round(brokenBlock.value));
      state.gold += bonus;
      state.stats.chestsFound += 1;
      state.stats.totalEarned += bonus;
      audio.playChestOpen();
      showChestBanner(bonus);
      persistNow();
    } else {
      state.backpack[brokenBlock.typeId] = (state.backpack[brokenBlock.typeId] || 0) + 1;
      if (brokenBlock.value > def.baseValue) {
        backpackDepthSurplus += brokenBlock.value - def.baseValue;
      }
      audio.playBreak(def.material);
      markSaveDirty();

      if (getBackpackCount() >= getBackpackCapacity()) {
        showBackpackWarning(3200);
      }
    }

    updateResourceHUD(true);
    refreshTargetAndHighlight();

    return {
      hit: true,
      broken: true,
      blockedByFullBackpack: false,
      block: brokenBlock,
      gold: Math.floor(state.gold),
      backpackCount: getBackpackCount(),
    };
  }

  // Block damaged but not broken yet — update cracks & target HP bar immediately
  refreshTargetAndHighlight();
  return {
    hit: true,
    broken: false,
    blockedByFullBackpack: false,
    block: res.block,
    gold: Math.floor(state.gold),
    backpackCount: bagCount,
  };
}

// ---------- Surface Teleport ----------

function triggerSurfaceTeleport() {
  audio.unlock();
  player.teleportToSurface();
  world.triggerTeleportFlash();
  triggerScreenTeleportFlash();
  audio.playTeleport();
  updateDepthHUD(true);
  updateResourceHUD(true);
  refreshTargetAndHighlight();
  showToast('✨ Yüzeye ışınlandın!', 'info', 1800);
}

// ---------- Sales & Upgrade Center Modal ----------

function resetConfirmClear() {
  resetConfirmActive = false;
  if (resetConfirmTimeout) {
    window.clearTimeout(resetConfirmTimeout);
    resetConfirmTimeout = null;
  }
  if (dom.resetSaveBtn) {
    dom.resetSaveBtn.textContent = 'İlerlemeyi Sıfırla';
    dom.resetSaveBtn.classList.remove('confirming');
  }
}

function renderShopModal() {
  if (!isShopOpen) return;

  const goldInt = Math.floor(state.gold);
  const autoStats = getAutoMinerStats(state.upgrades.autoMiner, state.maxDepth);
  const bagCount = getBackpackCount();
  const bagCap = getBackpackCapacity();
  const bagValue = getBackpackValue();

  dom.modalGold.textContent = formatNumber(goldInt);
  dom.modalPassive.textContent = formatRate(autoStats.goldPerSec);
  dom.modalBackpackStatus.textContent = `${bagCount} / ${bagCap} Blok`;

  // Render ore chips sorted by value descending
  const entries = Object.entries(state.backpack)
    .filter(([typeId, cnt]) => cnt > 0 && BLOCK_TYPES[typeId])
    .sort((a, b) => (BLOCK_TYPES[b[0]].baseValue * b[1]) - (BLOCK_TYPES[a[0]].baseValue * a[1]));

  dom.sellOreChips.innerHTML = '';
  if (entries.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-ore-msg';
    empty.textContent = 'Çantanız boş — maden ocağında cevher kazın!';
    dom.sellOreChips.appendChild(empty);
  } else {
    for (const [typeId, cnt] of entries) {
      const def = BLOCK_TYPES[typeId];
      const chip = document.createElement('div');
      chip.className = 'ore-chip';

      const dot = document.createElement('span');
      dot.className = 'ore-chip-dot';
      dot.style.background = hexIntToCss(def.color);

      const label = document.createElement('span');
      label.textContent = `${def.name} ×${cnt}`;

      const val = document.createElement('span');
      val.className = 'ore-chip-val';
      val.textContent = `+${formatNumber(def.baseValue * cnt)}`;

      chip.append(dot, label, val);
      dom.sellOreChips.appendChild(chip);
    }
  }

  dom.sellAllBtn.disabled = bagCount <= 0;
  dom.sellAllBtn.textContent = `💰 Çantayı Boşalt / Hepsini Sat (+${formatNumber(bagValue)} Altın)`;

  // 1. Pickaxe Upgrade
  const pickCur = getPickaxeStats(state.upgrades.pickaxe);
  const pickNext = getPickaxeStats(state.upgrades.pickaxe + 1);
  const curTierName = PICKAXE_TIERS[pickCur.tierIndex]?.name || pickCur.name;
  const nextTierName = PICKAXE_TIERS[pickNext.tierIndex]?.name || pickNext.name;
  dom.upgradeLvls.pickaxe.textContent = `Sv. ${pickCur.level}`;
  dom.upgradePreviews.pickaxe.textContent =
    `${curTierName} (${pickCur.damage} Hasar) → ${nextTierName} (${pickNext.damage} Hasar)`;
  updateUpgradeButton('pickaxe', pickCur.cost, false, goldInt);

  // 2. Backpack Upgrade
  const bagCur = getBackpackStats(state.upgrades.backpack);
  const bagNext = getBackpackStats(state.upgrades.backpack + 1);
  dom.upgradeLvls.backpack.textContent = `Sv. ${bagCur.level}`;
  dom.upgradePreviews.backpack.textContent = `${bagCur.capacity} → ${bagNext.capacity} Blok`;
  updateUpgradeButton('backpack', bagCur.cost, false, goldInt);

  // 3. Auto-Miner Upgrade
  const autoNext = getAutoMinerStats(state.upgrades.autoMiner + 1, state.maxDepth);
  dom.upgradeLvls.autoMiner.textContent = `Sv. ${autoStats.level}`;
  if (autoStats.level === 0) {
    dom.upgradePreviews.autoMiner.textContent = `Kapalı → ${formatRate(autoNext.goldPerSec)} (3D Matkap)`;
  } else {
    dom.upgradePreviews.autoMiner.textContent =
      `${formatRate(autoStats.goldPerSec)} → ${formatRate(autoNext.goldPerSec)}`;
  }
  updateUpgradeButton('autoMiner', autoStats.cost, false, goldInt);

  // 4. Mine Expansion Upgrade
  const expCur = getExpansionStats(state.upgrades.expansion);
  const isMaxExp = expCur.cost === null || expCur.level >= expCur.maxLevel;
  dom.upgradeLvls.expansion.textContent = `Sv. ${expCur.level} / ${expCur.maxLevel}`;
  if (isMaxExp) {
    dom.upgradePreviews.expansion.textContent = `${expCur.label} (Maksimum Alan)`;
  } else {
    const expNext = getExpansionStats(state.upgrades.expansion + 1);
    dom.upgradePreviews.expansion.textContent = `${expCur.label} → ${expNext.label}`;
  }
  updateUpgradeButton('expansion', expCur.cost, isMaxExp, goldInt);
}

function updateUpgradeButton(key, cost, isMax, goldInt) {
  const card = dom.upgradeCards[key];
  const btn = dom.upgradeBtns[key];
  if (!card || !btn) return;

  if (isMax || cost === null) {
    btn.disabled = true;
    btn.textContent = '✓ MAKSİMUM';
    card.classList.add('maxed');
    card.classList.remove('affordable');
    return;
  }

  const canAfford = goldInt >= cost;
  btn.disabled = !canAfford;
  btn.textContent = `💰 ${formatNumber(cost)} Altın`;
  card.classList.remove('maxed');
  card.classList.toggle('affordable', canAfford);
}

function openShopModal() {
  if (isShopOpen) return;
  audio.unlock();
  isShopOpen = true;
  clearInputs();
  resetConfirmClear();
  player.exitLock();
  dom.startOverlay.classList.add('hidden');
  dom.shopModal.classList.remove('hidden');
  dom.targetInfo.classList.add('hidden');
  persistNow();
  renderShopModal();
}

function closeShopModal({ relock = false } = {}) {
  if (!isShopOpen) return;
  isShopOpen = false;
  resetConfirmClear();
  dom.shopModal.classList.add('hidden');

  if (!hasStarted) {
    showStartOverlay();
    return;
  }

  if (relock && !manualPlayMode) {
    player.requestLock();
  } else if (!manualPlayMode && !player.isLocked) {
    showPauseOverlay();
  }
  refreshTargetAndHighlight();
}

function sellAllBackpack() {
  const soldCount = getBackpackCount();
  const earnedGold = getBackpackValue();

  if (soldCount <= 0 || earnedGold <= 0) {
    return { soldCount: 0, earnedGold: 0, totalGold: Math.floor(state.gold) };
  }

  state.gold += earnedGold;
  state.stats.totalEarned += earnedGold;
  state.backpack = {};
  backpackDepthSurplus = 0;

  audio.playSell();
  hideBackpackWarning();
  persistNow();
  updateResourceHUD(true);
  renderShopModal();
  showToast(`💰 ${soldCount} blok satıldı: +${formatNumber(earnedGold)} Altın!`, 'gold', 2800);

  return {
    soldCount,
    earnedGold,
    totalGold: Math.floor(state.gold),
  };
}

function buyUpgrade(key) {
  const goldInt = Math.floor(state.gold);
  let cost = null;
  let newLevel = 0;
  let toastText = '';

  if (key === 'pickaxe') {
    const cur = getPickaxeStats(state.upgrades.pickaxe);
    cost = cur.cost;
    if (goldInt < cost) {
      return { ok: false, reason: 'insufficient_gold', level: cur.level, gold: goldInt };
    }
    state.gold -= cost;
    state.upgrades.pickaxe += 1;
    newLevel = state.upgrades.pickaxe;
    const next = getPickaxeStats(newLevel);
    world.setPickaxeTier(next.tierIndex);
    toastText = `⛏ ${next.name} açıldı! (${next.damage} Hasar)`;
  } else if (key === 'backpack') {
    const cur = getBackpackStats(state.upgrades.backpack);
    cost = cur.cost;
    if (goldInt < cost) {
      return { ok: false, reason: 'insufficient_gold', level: cur.level, gold: goldInt };
    }
    state.gold -= cost;
    state.upgrades.backpack += 1;
    newLevel = state.upgrades.backpack;
    const next = getBackpackStats(newLevel);
    hideBackpackWarning();
    toastText = `🎒 Çanta Kapasitesi: ${next.capacity} Blok!`;
  } else if (key === 'autoMiner') {
    const cur = getAutoMinerStats(state.upgrades.autoMiner, state.maxDepth);
    cost = cur.cost;
    if (goldInt < cost) {
      return { ok: false, reason: 'insufficient_gold', level: cur.level, gold: goldInt };
    }
    state.gold -= cost;
    state.upgrades.autoMiner += 1;
    newLevel = state.upgrades.autoMiner;
    world.setAutoMinerLevel(newLevel);
    const next = getAutoMinerStats(newLevel, state.maxDepth);
    toastText = newLevel === 1
      ? `⚙ Yüzey 3D Matkabı aktif! (${formatRate(next.goldPerSec)})`
      : `⚙ Otomatik Kazıcı Sv.${newLevel}: ${formatRate(next.goldPerSec)}!`;
  } else if (key === 'expansion') {
    const cur = getExpansionStats(state.upgrades.expansion);
    if (cur.cost === null || cur.level >= cur.maxLevel) {
      return { ok: false, reason: 'max_level', level: cur.level, gold: goldInt };
    }
    cost = cur.cost;
    if (goldInt < cost) {
      return { ok: false, reason: 'insufficient_gold', level: cur.level, gold: goldInt };
    }
    state.gold -= cost;
    state.upgrades.expansion += 1;
    newLevel = state.upgrades.expansion;
    mineProxy.expandPit(newLevel);
    world.syncExpansion();
    world.syncMineMeshes();
    const next = getExpansionStats(newLevel);
    toastText = `📐 Kazı Alanı ${next.label} boyutuna genişletildi!`;
  } else {
    return { ok: false, reason: 'unknown_upgrade', level: 0, gold: goldInt };
  }

  audio.playUpgrade();
  persistNow();
  updateResourceHUD(true);
  renderShopModal();
  if (toastText) showToast(toastText, 'emerald', 2800);

  return {
    ok: true,
    level: newLevel,
    gold: Math.floor(state.gold),
  };
}

function resetProgressCompletely() {
  state = resetDigSave();
  passiveGoldRemainder = 0;
  backpackDepthSurplus = 0;
  lastChestPopupText = '';
  saveDirty = false;
  resetConfirmClear();
  hideBackpackWarning();

  activeMine = createMineWorld(state.seed, state.upgrades.expansion);
  world.setPickaxeTier(getPickaxeStats(state.upgrades.pickaxe).tierIndex);
  world.setAutoMinerLevel(state.upgrades.autoMiner);
  world.syncExpansion();
  world.syncMineMeshes();
  player.teleportToSurface();

  updateResourceHUD(true);
  updateDepthHUD(true);
  refreshTargetAndHighlight();
  renderShopModal();
  showToast('🔄 Tüm ilerleme sıfırlandı.', 'warn', 2400);
}

// ---------- Start / Pause Overlay Control ----------

function showStartOverlay() {
  dom.startOverlay.classList.remove('hidden');
  dom.startCard.classList.remove('hidden');
  dom.pauseCard.classList.add('hidden');
}

function showPauseOverlay() {
  if (isShopOpen) return;
  dom.startOverlay.classList.remove('hidden');
  dom.startCard.classList.add('hidden');
  dom.pauseCard.classList.remove('hidden');
}

function hideOverlays() {
  dom.startOverlay.classList.add('hidden');
}

function beginPlayWithLock() {
  audio.unlock();
  hasStarted = true;
  manualPlayMode = false;
  hideOverlays();
  player.requestLock();
}

// ---------- Event Listeners ----------

player.onLockChange((locked) => {
  if (locked) {
    hasStarted = true;
    hideOverlays();
    if (isShopOpen) {
      isShopOpen = false;
      dom.shopModal.classList.add('hidden');
    }
  } else {
    clearInputs();
    if (hasStarted && !isShopOpen && !manualPlayMode) {
      showPauseOverlay();
    }
  }
});

dom.startPlayBtn.addEventListener('click', () => {
  beginPlayWithLock();
});

dom.resumeBtn.addEventListener('click', () => {
  beginPlayWithLock();
});

dom.pauseShopBtn.addEventListener('click', () => {
  openShopModal();
});

dom.shopHintBtn.addEventListener('click', () => {
  openShopModal();
});

dom.soundToggleBtn.addEventListener('click', () => {
  audio.unlock();
  const nextMuted = !audio.isMuted();
  audio.setMuted(nextMuted);
  dom.soundToggleBtn.textContent = nextMuted ? '🔇' : '🔊';
  dom.soundToggleBtn.title = nextMuted ? 'Sesi Aç (M)' : 'Sesi Kapat (M)';
});

dom.shopCloseBtn.addEventListener('click', () => {
  closeShopModal({ relock: false });
});

dom.modalResumeBtn.addEventListener('click', () => {
  closeShopModal({ relock: true });
});

dom.shopModal.addEventListener('click', (e) => {
  if (e.target === dom.shopModal) {
    closeShopModal({ relock: false });
  }
});

dom.sellAllBtn.addEventListener('click', () => {
  sellAllBackpack();
});

for (const [key, btn] of Object.entries(dom.upgradeBtns)) {
  if (!btn) continue;
  btn.addEventListener('click', () => {
    buyUpgrade(key);
  });
}

dom.resetSaveBtn.addEventListener('click', () => {
  if (!resetConfirmActive) {
    resetConfirmActive = true;
    dom.resetSaveBtn.textContent = 'Emin misin? Tekrar Tıkla';
    dom.resetSaveBtn.classList.add('confirming');
    if (resetConfirmTimeout) window.clearTimeout(resetConfirmTimeout);
    resetConfirmTimeout = window.setTimeout(() => {
      resetConfirmClear();
    }, 4000);
    return;
  }
  resetProgressCompletely();
});

// Canvas click: request lock when playing or swing when in manual mode
dom.canvas.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  if (isShopOpen || !dom.startOverlay.classList.contains('hidden')) return;
  audio.unlock();
  if (!player.isLocked && !manualPlayMode) {
    player.requestLock();
    return;
  }
  isMouseDown = true;
  if (swingCooldown <= 0) {
    performMineSwing({ allowEmptySwing: true });
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) {
    isMouseDown = false;
  }
});

window.addEventListener('keydown', (e) => {
  const code = e.code;

  if (code === 'Escape') {
    if (isShopOpen) {
      e.preventDefault();
      closeShopModal({ relock: false });
    }
    return;
  }

  if (code === 'KeyM' && !e.repeat) {
    audio.unlock();
    const nextMuted = !audio.isMuted();
    audio.setMuted(nextMuted);
    dom.soundToggleBtn.textContent = nextMuted ? '🔇' : '🔊';
    return;
  }

  if (code === 'KeyE' && !e.repeat) {
    if (isShopOpen) {
      e.preventDefault();
      closeShopModal({ relock: true });
      return;
    }
    if (hasStarted && dom.startOverlay.classList.contains('hidden')) {
      e.preventDefault();
      if (player.isNearShop()) {
        openShopModal();
      } else {
        showToast('🏪 Mağaza için [T] ile yüzeye dönüp satış kulübesine yaklaş!', 'info', 2500);
      }
      return;
    }
  }

  if (code === 'KeyT' && !e.repeat) {
    if (hasStarted && !isShopOpen && dom.startOverlay.classList.contains('hidden')) {
      e.preventDefault();
      triggerSurfaceTeleport();
      return;
    }
  }

  if (!isGameplayActive()) return;

  if (code === 'KeyW' || code === 'ArrowUp') input.forward = true;
  if (code === 'KeyS' || code === 'ArrowDown') input.back = true;
  if (code === 'KeyA' || code === 'ArrowLeft') input.left = true;
  if (code === 'KeyD' || code === 'ArrowRight') input.right = true;
  if (code === 'Space') {
    e.preventDefault();
    input.jump = true;
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'KeyW' || code === 'ArrowUp') input.forward = false;
  if (code === 'KeyS' || code === 'ArrowDown') input.back = false;
  if (code === 'KeyA' || code === 'ArrowLeft') input.left = false;
  if (code === 'KeyD' || code === 'ArrowRight') input.right = false;
  if (code === 'Space') input.jump = false;
});

window.addEventListener('blur', () => {
  clearInputs();
});

window.addEventListener('resize', () => {
  world.resize();
});

window.addEventListener('beforeunload', () => {
  if (saveDirty) persistNow();
});

window.addEventListener('pagehide', () => {
  if (saveDirty) persistNow();
});

document.querySelectorAll('a[href*="index.html"]').forEach((link) => {
  link.addEventListener('click', () => {
    persistNow();
  });
});

// ---------- Main Frame Loop ----------

let lastTime = performance.now();
let elapsedTime = 0;

function tick(now) {
  requestAnimationFrame(tick);

  const dt = Math.min(0.05, Math.max(0.0001, (now - lastTime) / 1000));
  lastTime = now;
  elapsedTime += dt;

  // 1. Passive Auto-Miner Income (runs whenever game has started, even while viewing shop!)
  if (state.upgrades.autoMiner > 0) {
    const autoStats = getAutoMinerStats(state.upgrades.autoMiner, state.maxDepth);
    if (autoStats.goldPerSec > 0) {
      passiveGoldRemainder += autoStats.goldPerSec * dt;
      if (passiveGoldRemainder >= 1) {
        const gained = Math.floor(passiveGoldRemainder);
        passiveGoldRemainder -= gained;
        state.gold += gained;
        state.stats.totalEarned += gained;
        markSaveDirty();
        if (isShopOpen) {
          renderShopModal();
        }
      }
    }
  }

  // 2. Player movement & physics
  if (isGameplayActive()) {
    const moveRes = player.update(dt, input);
    if (moveRes) {
      if (moveRes.jumped) {
        audio.playJump();
      }
      if (moveRes.landed) {
        audio.playStep();
      }
      if (moveRes.moving) {
        stepSoundTimer += dt;
        if (stepSoundTimer >= 0.37) {
          stepSoundTimer = 0;
          audio.playStep();
        }
      } else {
        stepSoundTimer = 0.25;
      }
    }

    // Hold-to-mine loop
    if (swingCooldown > 0) {
      swingCooldown = Math.max(0, swingCooldown - dt);
    }
    if (isMouseDown && swingCooldown <= 0) {
      performMineSwing({ allowEmptySwing: true });
    }
  } else {
    // Keep camera synced cleanly even while paused or in shop
    if (swingCooldown > 0) {
      swingCooldown = Math.max(0, swingCooldown - dt);
    }
  }

  // 3. Target highlight, depth & HUD refresh
  updateDepthHUD(false);
  updateResourceHUD(false);
  refreshTargetAndHighlight();

  // 4. Periodic auto-save
  if (saveDirty) {
    saveTimer += dt;
    if (saveTimer >= 3.0) {
      persistNow();
    }
  }

  // 5. Update 3D world animations (drill rig, particles, pickaxe swing, lighting) & render
  world.update(dt, elapsedTime, player);
  world.render();
}

// Initial HUD hydration & loop launch
updateResourceHUD(true);
updateDepthHUD(true);
refreshTargetAndHighlight();
requestAnimationFrame(tick);

// ---------- QA Hook (window.__DIG_GAME__) ----------

function applyPlayerLook(yaw, pitch) {
  if (typeof player.setLook === 'function') {
    player.setLook(yaw, pitch);
  } else {
    player.yaw = Number(yaw) || 0;
    player.pitch = Math.max(-1.52, Math.min(1.52, Number(pitch) || 0));
    if (world.camera) {
      world.camera.rotation.order = 'YXZ';
      world.camera.rotation.y = player.yaw;
      world.camera.rotation.x = player.pitch;
      world.camera.rotation.z = 0;
    }
  }
  refreshTargetAndHighlight();
}

function applyPlayerPosition(x, y, z) {
  if (typeof player.setPosition === 'function') {
    player.setPosition(x, y, z);
  } else {
    player.x = Number(x) || 0;
    player.y = Number(y) || 0;
    player.z = Number(z) || 0;
    if (player.vy !== undefined) player.vy = 0;
    if (world.camera) {
      world.camera.position.set(player.x, player.y + 1.5, player.z);
    }
  }
  updateDepthHUD(true);
  updateResourceHUD(true);
  refreshTargetAndHighlight();
}

window.__DIG_GAME__ = {
  getState() {
    const depth = Math.max(0, player.getDepth());
    const layerInfo = getLayerForDepth(depth);
    const pickaxe = getPickaxeStats(state.upgrades.pickaxe);
    const backpackStats = getBackpackStats(state.upgrades.backpack);
    const autoMiner = getAutoMinerStats(state.upgrades.autoMiner, state.maxDepth);
    const expansion = getExpansionStats(state.upgrades.expansion);
    const tgt = currentTarget && currentTarget.block ? currentTarget : null;

    return {
      started: hasStarted,
      paused: hasStarted && !isShopOpen && !dom.startOverlay.classList.contains('hidden'),
      shopOpen: isShopOpen,
      isLocked: Boolean(player.isLocked),
      manualPlayMode,
      gold: Math.floor(state.gold),
      passiveGoldPerSec: autoMiner.goldPerSec,
      maxDepth: state.maxDepth,
      currentDepth: depth,
      layer: layerInfo.layer,
      metersToNext: layerInfo.metersToNext,
      backpack: { ...state.backpack },
      backpackCount: getBackpackCount(),
      backpackCapacity: backpackStats.capacity,
      backpackValue: getBackpackValue(),
      upgrades: { ...state.upgrades },
      pickaxe,
      pickaxeTier: typeof world.getPickaxeTier === 'function' ? world.getPickaxeTier() : pickaxe.tierIndex,
      autoMiner,
      drillVisible: typeof world.isDrillVisible === 'function' ? world.isDrillVisible() : state.upgrades.autoMiner >= 1,
      expansion,
      pitSize: mineProxy.getSizeLabel(),
      player: {
        x: player.x,
        y: player.y,
        z: player.z,
        yaw: player.yaw,
        pitch: player.pitch,
        isNearShop: Boolean(player.isNearShop()),
      },
      target: tgt
        ? {
            bx: tgt.bx,
            by: tgt.by,
            bz: tgt.bz,
            dist: tgt.dist,
            typeId: tgt.block.typeId,
            name: (BLOCK_TYPES[tgt.block.typeId] || BLOCK_TYPES.dirt).name,
            hp: tgt.block.hp,
            maxHp: tgt.block.maxHp,
            value: tgt.block.value,
            isChest: Boolean(tgt.block.isChest),
          }
        : null,
      mineStats: mineProxy.getStats(),
      stats: { ...state.stats },
      muted: audio.isMuted(),
      seed: state.seed,
      lastChestPopup: lastChestPopupText,
      backpackWarningVisible: !dom.backpackWarning.classList.contains('hidden'),
      chestBannerVisible: !dom.chestBanner.classList.contains('hidden'),
    };
  },

  startWithoutLock() {
    audio.unlock();
    hasStarted = true;
    manualPlayMode = true;
    isShopOpen = false;
    dom.shopModal.classList.add('hidden');
    hideOverlays();
    updateResourceHUD(true);
    updateDepthHUD(true);
    refreshTargetAndHighlight();
    return this.getState();
  },

  lookAt(yaw, pitch) {
    applyPlayerLook(yaw, pitch);
    return this.getState().target;
  },

  mineTargetNow(hits = 1) {
    const count = Math.max(1, Math.floor(Number(hits) || 1));
    let lastRes = null;
    for (let i = 0; i < count; i += 1) {
      swingCooldown = 0;
      lastRes = performMineSwing({ allowEmptySwing: false });
      if (lastRes.broken || lastRes.blockedByFullBackpack || !lastRes.hit) {
        break;
      }
    }
    return lastRes;
  },

  teleportSurface() {
    triggerSurfaceTeleport();
    return this.getState().player;
  },

  openShop() {
    openShopModal();
    return true;
  },

  closeShop() {
    closeShopModal({ relock: false });
    return true;
  },

  sellAll() {
    return sellAllBackpack();
  },

  buyUpgrade(key) {
    return buyUpgrade(key);
  },

  grantGold(amount) {
    const add = Math.max(0, Math.floor(Number(amount) || 0));
    state.gold += add;
    state.stats.totalEarned += add;
    persistNow();
    updateResourceHUD(true);
    renderShopModal();
    return Math.floor(state.gold);
  },

  spawnTestChestBelow() {
    let bx = Math.round(player.x);
    let bz = Math.round(player.z);
    if (!mineProxy.isInsidePit(bx, bz)) {
      bx = 0;
      bz = 0;
    }

    // Find topmost solid block inside pit at (bx, bz) at or below player's feet
    const startBy = Math.min(-1, Math.floor(player.y + 0.05) - 1);
    let targetBy = startBy;
    for (let by = startBy; by >= startBy - 40; by -= 1) {
      if (mineProxy.isSolidAt(bx, by, bz)) {
        targetBy = by;
        break;
      }
    }

    const chestBlock = mineProxy.setBlockType(bx, targetBy, bz, 'chest');
    world.syncMineMeshes(true);
    refreshTargetAndHighlight();
    return chestBlock
      ? { bx, by: targetBy, bz, block: chestBlock }
      : null;
  },

  teleportTo(x, y, z) {
    applyPlayerPosition(x, y, z);
    return this.getState().player;
  },

  resetSave() {
    resetProgressCompletely();
    return this.getState();
  },
};
