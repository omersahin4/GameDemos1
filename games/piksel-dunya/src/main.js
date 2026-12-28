import {
  TILE_SIZE,
  WORLD_W,
  WORLD_H,
  BLOCK,
  ITEMS_BY_ID,
  RECIPES,
} from './blocks.js';
import {
  generateWorld,
  getTile,
  setTile,
  getBgWall,
  setBgWall,
  getBiomeAtX,
  saveGameWorld,
  loadGameWorld,
  clearSavedWorld,
} from './world.js';
import {
  HOTBAR_SIZE,
  INVENTORY_SIZE,
  createPlayer,
  serializePlayer,
  hydratePlayer,
  countItem,
  canCraft,
  craftRecipe,
  swapSlots,
  getSelectedItem,
  isTileInReach,
  updatePlayer,
  interactOrPlace,
} from './player.js';
import { createSandboxAudio } from './audio.js';
import { createSandboxRenderer } from './renderer.js';

const DAY_DURATION_SEC = 240; // ~4 minutes full day-night cycle
const AUTOSAVE_INTERVAL_SEC = 30;

// DOM Elements
const canvas = document.getElementById('game-canvas');
const biomeIconEl = document.getElementById('biome-icon');
const biomeNameEl = document.getElementById('biome-name');
const timeBtnEl = document.getElementById('time-btn');
const timeIconEl = document.getElementById('time-icon');
const timeLabelEl = document.getElementById('time-label');
const craftBtnEl = document.getElementById('craft-btn');
const saveBtnEl = document.getElementById('save-btn');
const newWorldBtnEl = document.getElementById('new-world-btn');
const newWorldLabelEl = document.getElementById('new-world-label');
const muteBtnEl = document.getElementById('mute-btn');
const toastEl = document.getElementById('toast-banner');

const hotbarEl = document.getElementById('hotbar');
const selectedItemNameEl = document.getElementById('selected-item-name');

const craftModalEl = document.getElementById('craft-modal');
const closeCraftBtnEl = document.getElementById('close-craft-btn');
const modalHotbarGridEl = document.getElementById('modal-hotbar-grid');
const modalBagGridEl = document.getElementById('modal-bag-grid');
const swapHintEl = document.getElementById('swap-hint');
const craftTabsEl = document.getElementById('craft-tabs');
const recipeListEl = document.getElementById('recipe-list');

// Subsystems
const audio = createSandboxAudio();
const renderer = createSandboxRenderer(canvas);

// Game State
let world = null;
let player = null;
let drops = [];
let timeOfDay = 0.22; // Sunny morning start
const camera = { x: 0, y: 0 };

let craftOpen = false;
let activeCraftCat = 'all';
let swapSourceIndex = -1;
let lastBiomeId = '';
let lastTimePhase = '';
let autosaveTimer = 0;
let toastTimer = null;
let newWorldConfirmTimer = null;
let newWorldConfirming = false;

// Input State
const input = {
  left: false,
  right: false,
  jump: false,
  jumpPressed: false,
  mining: false,
  targetTx: -1,
  targetTy: -1,
  aimWorldX: 0,
  aimWorldY: 0,
};

let mouseClientX = window.innerWidth * 0.5;
let mouseClientY = window.innerHeight * 0.5;

// ==================== HELPERS ====================
function computeSunLevel(t) {
  // Smooth curve: 0.25 = noon (1.0), 0.75 = midnight (0.10)
  const raw = 0.54 + 0.50 * Math.sin(t * Math.PI * 2);
  return Math.max(0.1, Math.min(1, raw));
}

function getTimePhaseInfo(t) {
  const norm = ((t % 1) + 1) % 1;
  if (norm >= 0.08 && norm < 0.48) {
    return { key: 'day', icon: '☀️', label: 'Gündüz' };
  }
  if (norm >= 0.48 && norm < 0.63) {
    return { key: 'sunset', icon: '🌅', label: 'Gün Batımı' };
  }
  if (norm >= 0.63 && norm < 0.94) {
    return { key: 'night', icon: '🌙', label: 'Gece' };
  }
  return { key: 'dawn', icon: '🌅', label: 'Şafak' };
}

function getBiomeIcon(biomeId) {
  if (biomeId === 'snow') return '❄️';
  if (biomeId === 'desert') return '🏜';
  return '🌲';
}

function showToast(message, durationMs = 2200) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, durationMs);
}

function snapCameraToPlayer() {
  if (!player) return;
  const viewW = canvas.clientWidth || window.innerWidth;
  const viewH = canvas.clientHeight || window.innerHeight;
  const maxCamX = Math.max(0, WORLD_W * TILE_SIZE - viewW);
  const maxCamY = Math.max(0, WORLD_H * TILE_SIZE - viewH);
  camera.x = Math.max(0, Math.min(maxCamX, player.x - viewW * 0.5));
  camera.y = Math.max(0, Math.min(maxCamY, player.y - viewH * 0.5));
}

// ==================== INITIALIZATION & SAVE/LOAD ====================
function initGameFromSaveOrNew() {
  const saved = loadGameWorld();
  if (saved && saved.world) {
    world = saved.world;
    player = createPlayer(world.spawnTile);
    if (saved.playerState) {
      hydratePlayer(player, saved.playerState);
    }
    timeOfDay = typeof saved.timeOfDay === 'number' && Number.isFinite(saved.timeOfDay)
      ? ((saved.timeOfDay % 1) + 1) % 1
      : 0.22;
    drops = [];
    snapCameraToPlayer();
    showToast('💾 Kayıtlı dünya yüklendi!', 2000);
  } else {
    createFreshWorld(false);
  }
  renderHotbar();
  updateHudBadges(true);
}

function createFreshWorld(withToast = true) {
  clearSavedWorld();
  world = generateWorld(Date.now());
  player = createPlayer(world.spawnTile);
  drops = [];
  timeOfDay = 0.22;
  swapSourceIndex = -1;
  snapCameraToPlayer();
  renderHotbar();
  if (craftOpen) renderCraftModal();
  updateHudBadges(true);
  if (withToast) {
    showToast('🌍 Yeni dünya oluşturuldu!');
  }
}

function saveNow(silent = false) {
  if (!world || !player) return false;
  const ok = saveGameWorld(world, serializePlayer(player), timeOfDay);
  if (!silent) {
    showToast(ok ? '💾 Dünya kaydedildi!' : '⚠ Kaydetme başarısız oldu.');
  }
  return ok;
}

// ==================== HUD & MODAL RENDERING ====================
function updateHudBadges(force = false) {
  if (!player || !world) return;
  const ptx = Math.max(0, Math.min(WORLD_W - 1, Math.floor(player.x / TILE_SIZE)));
  const biome = getBiomeAtX(ptx);
  if (force || biome.id !== lastBiomeId) {
    lastBiomeId = biome.id;
    biomeIconEl.textContent = getBiomeIcon(biome.id);
    biomeNameEl.textContent = biome.name;
  }

  const phase = getTimePhaseInfo(timeOfDay);
  if (force || phase.key !== lastTimePhase) {
    lastTimePhase = phase.key;
    timeIconEl.textContent = phase.icon;
    timeLabelEl.textContent = phase.label;
  }
}

function buildSlotButton(slotIndex, showKeyNumber, isHotbarDock) {
  const slot = player.slots[slotIndex];
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'slot-btn';
  btn.dataset.slotIndex = String(slotIndex);

  if (isHotbarDock && player.selectedSlot === slotIndex) {
    btn.classList.add('active');
  }
  if (!isHotbarDock && swapSourceIndex === slotIndex) {
    btn.classList.add('swap-selected');
  }

  if (showKeyNumber) {
    const keySpan = document.createElement('span');
    keySpan.className = 'slot-key';
    keySpan.textContent = String(slotIndex + 1);
    btn.appendChild(keySpan);
  }

  if (slot && slot.count > 0) {
    const meta = ITEMS_BY_ID[slot.itemId];
    const iconUrl = renderer.getItemIconDataURL(slot.itemId);
    if (iconUrl) {
      const img = document.createElement('img');
      img.className = 'slot-icon';
      img.src = iconUrl;
      img.alt = meta ? meta.name : '';
      img.draggable = false;
      btn.appendChild(img);
    }
    if (slot.count > 1) {
      const countSpan = document.createElement('span');
      countSpan.className = 'slot-count';
      countSpan.textContent = String(slot.count);
      btn.appendChild(countSpan);
    }
    btn.title = meta ? `${meta.name} (${slot.count})` : '';
  } else {
    btn.title = showKeyNumber ? `Boş Slot ${slotIndex + 1}` : 'Boş Slot';
  }

  return btn;
}

function renderHotbar() {
  if (!player || !hotbarEl) return;
  hotbarEl.innerHTML = '';
  for (let i = 0; i < HOTBAR_SIZE; i++) {
    const btn = buildSlotButton(i, true, true);
    btn.addEventListener('click', () => {
      audio.unlock();
      audio.playUiClick();
      selectSlot(i);
    });
    hotbarEl.appendChild(btn);
  }

  const sel = getSelectedItem(player);
  if (sel && sel.meta) {
    selectedItemNameEl.textContent = sel.meta.name;
    selectedItemNameEl.style.opacity = '1';
  } else {
    selectedItemNameEl.textContent = 'Boş El';
    selectedItemNameEl.style.opacity = '0.68';
  }
}

function renderCraftModal() {
  if (!player || !craftOpen) return;

  // Render 27-slot inventory
  modalHotbarGridEl.innerHTML = '';
  modalBagGridEl.innerHTML = '';

  for (let i = 0; i < INVENTORY_SIZE; i++) {
    const isHotbar = i < HOTBAR_SIZE;
    const btn = buildSlotButton(i, isHotbar, false);
    btn.addEventListener('click', () => {
      audio.unlock();
      audio.playUiClick();
      handleInventorySlotClick(i);
    });
    if (isHotbar) {
      modalHotbarGridEl.appendChild(btn);
    } else {
      modalBagGridEl.appendChild(btn);
    }
  }

  if (swapSourceIndex >= 0) {
    const srcSlot = player.slots[swapSourceIndex];
    const srcName = srcSlot && ITEMS_BY_ID[srcSlot.itemId]
      ? ITEMS_BY_ID[srcSlot.itemId].name
      : `Slot ${swapSourceIndex + 1}`;
    swapHintEl.textContent = `Seçili: ${srcName} → hedef slota tıkla`;
  } else {
    swapHintEl.textContent = 'Taşımak için slot seç';
  }

  // Render Recipes
  recipeListEl.innerHTML = '';
  const filtered = activeCraftCat === 'all'
    ? RECIPES
    : RECIPES.filter((r) => r.category === activeCraftCat);

  for (const recipe of filtered) {
    const craftable = canCraft(player, recipe);
    const outMeta = ITEMS_BY_ID[recipe.output.itemId];

    const card = document.createElement('div');
    card.className = `recipe-card${craftable ? ' craftable' : ''}`;

    const left = document.createElement('div');
    left.className = 'recipe-left';

    const iconWrap = document.createElement('div');
    iconWrap.className = 'recipe-icon-wrap';
    const outIconUrl = renderer.getItemIconDataURL(recipe.output.itemId);
    if (outIconUrl) {
      const img = document.createElement('img');
      img.src = outIconUrl;
      img.alt = recipe.name;
      iconWrap.appendChild(img);
    }
    if (recipe.output.count > 1) {
      const badge = document.createElement('span');
      badge.className = 'recipe-out-count';
      badge.textContent = `×${recipe.output.count}`;
      iconWrap.appendChild(badge);
    }

    const info = document.createElement('div');
    info.className = 'recipe-info';

    const nameEl = document.createElement('div');
    nameEl.className = 'recipe-name';
    nameEl.textContent = recipe.name || (outMeta ? outMeta.name : recipe.id);

    const ingWrap = document.createElement('div');
    ingWrap.className = 'recipe-ingredients';

    for (const ing of recipe.ingredients) {
      const owned = countItem(player, ing.itemId);
      const ingMeta = ITEMS_BY_ID[ing.itemId];
      const pill = document.createElement('span');
      pill.className = `ing-pill ${owned >= ing.count ? 'enough' : 'missing'}`;
      pill.title = ingMeta ? ingMeta.name : '';

      const ingUrl = renderer.getItemIconDataURL(ing.itemId);
      if (ingUrl) {
        const iImg = document.createElement('img');
        iImg.src = ingUrl;
        iImg.alt = ingMeta ? ingMeta.name : '';
        pill.appendChild(iImg);
      }

      const txt = document.createElement('span');
      txt.textContent = `${owned}/${ing.count}`;
      pill.appendChild(txt);
      ingWrap.appendChild(pill);
    }

    info.appendChild(nameEl);
    info.appendChild(ingWrap);
    left.appendChild(iconWrap);
    left.appendChild(info);

    const actionBtn = document.createElement('button');
    actionBtn.type = 'button';
    actionBtn.className = 'craft-action-btn';
    actionBtn.textContent = 'Üret';
    actionBtn.disabled = !craftable;
    actionBtn.addEventListener('click', () => {
      audio.unlock();
      if (craftRecipe(player, recipe)) {
        audio.playCraft();
        renderHotbar();
        renderCraftModal();
        showToast(`🛠 ${recipe.name} üretildi (+${recipe.output.count})`, 1600);
      }
    });

    card.appendChild(left);
    card.appendChild(actionBtn);
    recipeListEl.appendChild(card);
  }
}

function handleInventorySlotClick(index) {
  if (swapSourceIndex === -1) {
    swapSourceIndex = index;
    renderCraftModal();
    return;
  }
  if (swapSourceIndex === index) {
    swapSourceIndex = -1;
    renderCraftModal();
    return;
  }
  swapSlots(player, swapSourceIndex, index);
  swapSourceIndex = -1;
  renderHotbar();
  renderCraftModal();
}

function selectSlot(index) {
  if (!player) return;
  const clamped = ((index % HOTBAR_SIZE) + HOTBAR_SIZE) % HOTBAR_SIZE;
  player.selectedSlot = clamped;
  renderHotbar();
}

function openCraft() {
  craftOpen = true;
  input.mining = false;
  input.left = false;
  input.right = false;
  input.jump = false;
  swapSourceIndex = -1;
  craftModalEl.classList.remove('hidden');
  renderCraftModal();
}

function closeCraft() {
  craftOpen = false;
  swapSourceIndex = -1;
  craftModalEl.classList.add('hidden');
}

// ==================== GAMEPLAY EVENTS ====================
const gameEvents = {
  onHit(material, tx, ty) {
    audio.playHit(material);
    const tileId = getTile(world, tx, ty);
    if (tileId !== BLOCK.AIR) {
      renderer.spawnBlockParticles(tx, ty, tileId, 3);
    }
  },
  onBreak(blockId, material, tx, ty, isBg) {
    audio.playBreak(material);
    if (!isBg && blockId !== BLOCK.AIR) {
      renderer.spawnBlockParticles(tx, ty, blockId, 10);
    } else {
      renderer.spawnBlockParticles(tx, ty, BLOCK.STONE, 6);
    }
  },
  onPlace(material) {
    audio.playPlace(material);
    renderHotbar();
    if (craftOpen) renderCraftModal();
  },
  onPickup() {
    audio.playPickup();
    renderHotbar();
    if (craftOpen) renderCraftModal();
  },
  onJump() {
    audio.playJump();
  },
  onDoor(open) {
    audio.playDoor(open);
  },
};

// ==================== INPUT LISTENERS ====================
window.addEventListener('resize', () => {
  renderer.resize();
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyC' || e.code === 'KeyE') {
    e.preventDefault();
    audio.unlock();
    audio.playUiClick();
    if (craftOpen) closeCraft();
    else openCraft();
    return;
  }

  if (e.code === 'Escape') {
    if (craftOpen) {
      e.preventDefault();
      audio.playUiClick();
      closeCraft();
    }
    return;
  }

  if (craftOpen) return;

  if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
    input.left = true;
  } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
    input.right = true;
  } else if (e.code === 'KeyW' || e.code === 'Space' || e.code === 'ArrowUp') {
    if (!input.jump) input.jumpPressed = true;
    input.jump = true;
    if (e.code === 'Space') e.preventDefault();
  } else if (e.code.startsWith('Digit')) {
    const num = Number(e.code.slice(5));
    if (num >= 1 && num <= 9) {
      audio.unlock();
      selectSlot(num - 1);
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
    input.left = false;
  } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
    input.right = false;
  } else if (e.code === 'KeyW' || e.code === 'Space' || e.code === 'ArrowUp') {
    input.jump = false;
  }
});

window.addEventListener('blur', () => {
  input.left = false;
  input.right = false;
  input.jump = false;
  input.mining = false;
});

canvas.addEventListener('mousemove', (e) => {
  mouseClientX = e.clientX;
  mouseClientY = e.clientY;
});

canvas.addEventListener('mousedown', (e) => {
  if (craftOpen) return;
  audio.unlock();
  mouseClientX = e.clientX;
  mouseClientY = e.clientY;
  if (e.button === 0) {
    input.mining = true;
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) {
    input.mining = false;
  }
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (craftOpen || !player || !world) return;
  audio.unlock();
  mouseClientX = e.clientX;
  mouseClientY = e.clientY;
  const pt = renderer.screenToWorld(mouseClientX, mouseClientY);
  const res = interactOrPlace(player, world, pt.tx, pt.ty, gameEvents);
  if (res && res.ok) {
    renderHotbar();
  }
});

window.addEventListener('wheel', (e) => {
  if (craftOpen || !player) return;
  if (Math.abs(e.deltaY) < 4) return;
  const dir = e.deltaY > 0 ? 1 : -1;
  selectSlot(player.selectedSlot + dir);
}, { passive: true });

// ==================== HUD BUTTONS ====================
timeBtnEl.addEventListener('click', () => {
  audio.unlock();
  audio.playUiClick();
  timeOfDay = (timeOfDay + 0.25) % 1;
  updateHudBadges(true);
  const phase = getTimePhaseInfo(timeOfDay);
  showToast(`${phase.icon} Zaman ilerletildi: ${phase.label}`, 1500);
});

craftBtnEl.addEventListener('click', () => {
  audio.unlock();
  audio.playUiClick();
  if (craftOpen) closeCraft();
  else openCraft();
});

closeCraftBtnEl.addEventListener('click', () => {
  audio.playUiClick();
  closeCraft();
});

craftModalEl.addEventListener('click', (e) => {
  if (e.target === craftModalEl) {
    audio.playUiClick();
    closeCraft();
  }
});

craftTabsEl.addEventListener('click', (e) => {
  const btn = e.target.closest('.craft-tab');
  if (!btn) return;
  audio.playUiClick();
  activeCraftCat = btn.dataset.cat || 'all';
  craftTabsEl.querySelectorAll('.craft-tab').forEach((tab) => {
    const isActive = tab === btn;
    tab.classList.toggle('active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
  });
  renderCraftModal();
});

saveBtnEl.addEventListener('click', () => {
  audio.unlock();
  audio.playUiClick();
  saveNow(false);
});

function resetNewWorldConfirm() {
  newWorldConfirming = false;
  newWorldBtnEl.classList.remove('confirming');
  newWorldLabelEl.textContent = 'Yeni Dünya';
  if (newWorldConfirmTimer) {
    clearTimeout(newWorldConfirmTimer);
    newWorldConfirmTimer = null;
  }
}

newWorldBtnEl.addEventListener('click', () => {
  audio.unlock();
  audio.playUiClick();
  if (!newWorldConfirming) {
    newWorldConfirming = true;
    newWorldBtnEl.classList.add('confirming');
    newWorldLabelEl.textContent = '⚠ Emin misin?';
    newWorldConfirmTimer = setTimeout(resetNewWorldConfirm, 4000);
  } else {
    resetNewWorldConfirm();
    createFreshWorld(true);
  }
});

muteBtnEl.addEventListener('click', () => {
  audio.unlock();
  const nextMuted = !audio.isMuted();
  audio.setMuted(nextMuted);
  muteBtnEl.textContent = nextMuted ? '🔇' : '🔊';
  if (!nextMuted) audio.playUiClick();
});

window.addEventListener('pagehide', () => {
  saveNow(true);
});

// ==================== VERIFIER API ====================
window.__SANDBOX_GAME__ = {
  getState() {
    const ptx = Math.max(0, Math.min(WORLD_W - 1, Math.floor(player.x / TILE_SIZE)));
    const pty = Math.max(0, Math.min(WORLD_H - 1, Math.floor(player.y / TILE_SIZE)));
    return {
      player: {
        x: player.x,
        y: player.y,
        tx: ptx,
        ty: pty,
        vx: player.vx,
        vy: player.vy,
        grounded: player.grounded,
        selectedSlot: player.selectedSlot,
        selectedItem: getSelectedItem(player),
        slots: player.slots.map((s) => (s ? { ...s } : null)),
      },
      biome: getBiomeAtX(ptx),
      timeOfDay,
      sunLevel: computeSunLevel(timeOfDay),
      world: {
        seed: world.seed,
        width: world.width,
        height: world.height,
        spawnTile: { ...world.spawnTile },
      },
      dropsCount: drops.length,
      craftOpen,
      camera: { x: camera.x, y: camera.y },
    };
  },

  mineTile(tx, ty) {
    if (!world || !player) return { ok: false, reason: 'not_ready' };
    const fg = getTile(world, tx, ty);
    if (fg !== BLOCK.AIR) {
      const meta = ITEMS_BY_ID[fg];
      if (!meta || meta.hardness === Infinity) {
        return { ok: false, reason: 'unbreakable' };
      }
      setTile(world, tx, ty, BLOCK.AIR);
      const dropItemId = meta.dropItem || fg;
      drops.push({
        x: (tx + 0.5) * TILE_SIZE,
        y: (ty + 0.5) * TILE_SIZE,
        vx: (Math.random() - 0.5) * 40,
        vy: -80,
        itemId: dropItemId,
        count: 1,
        age: 0,
      });
      gameEvents.onBreak(fg, meta.material || 'dirt', tx, ty, false);
      renderHotbar();
      if (craftOpen) renderCraftModal();
      return { ok: true, brokenId: fg, dropItemId, isBg: false };
    }
    const bg = getBgWall(world, tx, ty);
    if (bg !== 0) {
      setBgWall(world, tx, ty, 0);
      gameEvents.onBreak(bg, 'stone', tx, ty, true);
      return { ok: true, brokenId: bg, isBg: true };
    }
    return { ok: false, reason: 'empty' };
  },

  placeTile(tx, ty) {
    if (!world || !player) return { ok: false, reason: 'not_ready' };
    const res = interactOrPlace(player, world, tx, ty, gameEvents);
    renderHotbar();
    if (craftOpen) renderCraftModal();
    return res;
  },

  craft(recipeId) {
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return { ok: false, reason: 'not_found' };
    const ok = craftRecipe(player, recipe);
    if (ok) {
      audio.playCraft();
      renderHotbar();
      if (craftOpen) renderCraftModal();
    }
    return { ok, recipeId };
  },

  setTimeOfDay(t) {
    timeOfDay = ((Number(t) % 1) + 1) % 1;
    updateHudBadges(true);
    return timeOfDay;
  },

  teleportToBiome(id) {
    let targetTx = 110;
    if (id === 'snow') targetTx = 34;
    else if (id === 'desert') targetTx = 185;
    else if (id === 'forest') targetTx = 110;
    else return { ok: false, reason: 'unknown_biome' };

    const sy = world.surfaceY ? world.surfaceY[targetTx] : 30;
    player.x = (targetTx + 0.5) * TILE_SIZE;
    player.y = Math.max(2, sy - 2) * TILE_SIZE;
    player.vx = 0;
    player.vy = 0;
    snapCameraToPlayer();
    updateHudBadges(true);
    return { ok: true, biome: getBiomeAtX(targetTx), tx: targetTx, ty: Math.floor(player.y / TILE_SIZE) };
  },

  selectSlot(i) {
    selectSlot(Number(i) || 0);
    return player.selectedSlot;
  },

  openCraft() {
    openCraft();
    return true;
  },

  closeCraft() {
    closeCraft();
    return true;
  },

  saveNow() {
    return saveNow(false);
  },

  newWorld() {
    createFreshWorld(false);
    return { seed: world.seed };
  },
};

// ==================== MAIN LOOP ====================
let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  // Advance day-night cycle smoothly
  timeOfDay = (timeOfDay + dt / DAY_DURATION_SEC) % 1;
  const sunLevel = computeSunLevel(timeOfDay);

  // Update pointer world target
  const aim = renderer.screenToWorld(mouseClientX, mouseClientY);
  input.aimWorldX = aim.wx;
  input.aimWorldY = aim.wy;
  input.targetTx = aim.tx;
  input.targetTy = aim.ty;

  // Update player & drops
  if (!craftOpen) {
    updatePlayer(player, world, input, dt, drops, gameEvents);
  }
  input.jumpPressed = false;

  // Periodic autosave
  autosaveTimer += dt;
  if (autosaveTimer >= AUTOSAVE_INTERVAL_SEC) {
    autosaveTimer = 0;
    saveNow(true);
  }

  // Update HUD badges
  updateHudBadges(false);

  // Render pixel world
  const targetTile = {
    tx: input.targetTx,
    ty: input.targetTy,
    inReach: !craftOpen && isTileInReach(player, input.targetTx, input.targetTy),
  };

  renderer.render(
    {
      world,
      player,
      drops,
      timeOfDay,
      sunLevel,
      targetTile,
      camera,
    },
    dt,
    now / 1000
  );

  requestAnimationFrame(frame);
}

// Start!
renderer.resize();
initGameFromSaveOrNew();
requestAnimationFrame(frame);
