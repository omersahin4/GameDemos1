import * as THREE from 'three';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createEnemyManager } from './enemies.js';
import {
  createWeaponSystem,
  WEAPON_DEFS,
  PASSIVE_DEFS,
  MAX_WEAPON_SLOTS,
  MAX_PASSIVE_SLOTS,
  MAX_ITEM_LEVEL,
} from './weapons.js';
import { createChestSystem } from './chest.js';
import { createMegaAudio } from './audio.js';

const STORAGE_KEY = 'mega_survivor_stats_v1';

// ==================== PERSISTENCE (NODE-SAFE) ====================
function loadStats() {
  const defaults = { bestTime: 0, bestKills: 0, bestLevel: 1, bossCleared: false };
  try {
    if (typeof localStorage === 'undefined') return defaults;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      bestTime: Number.isFinite(parsed.bestTime) ? parsed.bestTime : 0,
      bestKills: Number.isFinite(parsed.bestKills) ? parsed.bestKills : 0,
      bestLevel: Number.isFinite(parsed.bestLevel) ? parsed.bestLevel : 1,
      bossCleared: Boolean(parsed.bossCleared),
    };
  } catch {
    return defaults;
  }
}

function saveStats(stats) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota or sandbox errors
  }
}

function formatTime(sec) {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function calcXpToNext(level) {
  return Math.round(50 + (level - 1) * 35 + Math.pow(level - 1, 1.45) * 14);
}

// ==================== DOM ELEMENTS ====================
const canvas = document.getElementById('gameCanvas');
const hud = document.getElementById('hud');
const damageVignette = document.getElementById('damageVignette');

const xpBarWrap = document.getElementById('xpBarWrap');
const xpFill = document.getElementById('xpFill');
const xpLevelBadge = document.getElementById('xpLevelBadge');
const xpText = document.getElementById('xpText');

const weaponSlotsEl = document.getElementById('weaponSlots');
const passiveSlotsEl = document.getElementById('passiveSlots');
const weaponCountLabel = document.getElementById('weaponCountLabel');
const passiveCountLabel = document.getElementById('passiveCountLabel');

const timerDisplay = document.getElementById('timerDisplay');
const killDisplay = document.getElementById('killDisplay');
const waveDisplay = document.getElementById('waveDisplay');
const endlessBadge = document.getElementById('endlessBadge');

const bossBarWrap = document.getElementById('bossBarWrap');
const bossNameEl = document.getElementById('bossName');
const bossHpText = document.getElementById('bossHpText');
const bossHpFill = document.getElementById('bossHpFill');
const bossHpTrail = document.getElementById('bossHpTrail');

const chestPointer = document.getElementById('chestPointer');
const chestPointerArrow = document.getElementById('chestPointerArrow');
const chestPointerDist = document.getElementById('chestPointerDist');
const eventBanner = document.getElementById('eventBanner');

const pauseBtn = document.getElementById('pauseBtn');
const muteBtn = document.getElementById('muteBtn');

const lockHint = document.getElementById('lockHint');
const hpBarWrap = document.getElementById('hpBarWrap');
const hpFill = document.getElementById('hpFill');
const hpTrail = document.getElementById('hpTrail');
const hpText = document.getElementById('hpText');
const hpRegenBadge = document.getElementById('hpRegenBadge');

const rollBarWrap = document.getElementById('rollBarWrap');
const rollFill = document.getElementById('rollFill');
const rollStatusText = document.getElementById('rollStatusText');

// Overlays & Modals
const titleOverlay = document.getElementById('titleOverlay');
const bestTimeVal = document.getElementById('bestTimeVal');
const bestKillsVal = document.getElementById('bestKillsVal');
const bestLevelVal = document.getElementById('bestLevelVal');
const titleBossClearedBadge = document.getElementById('titleBossClearedBadge');
const startBtn = document.getElementById('startBtn');

const levelUpModal = document.getElementById('levelUpModal');
const levelUpSub = document.getElementById('levelUpSub');
const upgradeCardsEl = document.getElementById('upgradeCards');
const luWeaponSummary = document.getElementById('luWeaponSummary');
const luPassiveSummary = document.getElementById('luPassiveSummary');

const chestModal = document.getElementById('chestModal');
const chestModalEls = {
  modal: chestModal,
  sunburst: document.getElementById('chestSunburst'),
  confetti: document.getElementById('chestConfetti'),
  badge: document.getElementById('chestBadge'),
  header: document.getElementById('chestHeader'),
  visual: document.getElementById('chestVisual'),
  spinner: document.getElementById('chestSpinner'),
  spinnerIcon: document.getElementById('chestSpinnerIcon'),
  spinnerName: document.getElementById('chestSpinnerName'),
  rewards: document.getElementById('chestRewards'),
  bonusNote: document.getElementById('chestBonusNote'),
  skipHint: document.getElementById('chestSkipHint'),
  continueBtn: document.getElementById('chestContinueBtn'),
};

const pauseModal = document.getElementById('pauseModal');
const pauseTime = document.getElementById('pauseTime');
const pauseKills = document.getElementById('pauseKills');
const pauseLevel = document.getElementById('pauseLevel');
const resumeBtn = document.getElementById('resumeBtn');
const pauseRestartBtn = document.getElementById('pauseRestartBtn');

const victoryModal = document.getElementById('victoryModal');
const victoryTime = document.getElementById('victoryTime');
const victoryKills = document.getElementById('victoryKills');
const victoryLevel = document.getElementById('victoryLevel');
const victoryRecordBadge = document.getElementById('victoryRecordBadge');
const endlessBtn = document.getElementById('endlessBtn');
const victoryRestartBtn = document.getElementById('victoryRestartBtn');

const gameOverModal = document.getElementById('gameOverModal');
const overTime = document.getElementById('overTime');
const overKills = document.getElementById('overKills');
const overLevel = document.getElementById('overLevel');
const overBestTime = document.getElementById('overBestTime');
const overBestKills = document.getElementById('overBestKills');
const gameOverRecordBadge = document.getElementById('gameOverRecordBadge');
const retryBtn = document.getElementById('retryBtn');

// ==================== PS1 / PS2 LOW-RES RENDERER ====================
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  powerPreference: 'high-performance',
});

let renderWidth = 640;
let renderHeight = 360;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.25, 160);

function updateRendererSize() {
  const vw = Math.max(320, window.innerWidth || 1280);
  const vh = Math.max(200, window.innerHeight || 720);
  renderWidth = Math.max(360, Math.round(vw * 0.5));
  renderHeight = Math.max(202, Math.round(vh * 0.5));
  renderer.setPixelRatio(1);
  renderer.setSize(renderWidth, renderHeight, false);
  camera.aspect = vw / vh;
  camera.updateProjectionMatrix();
}

updateRendererSize();
window.addEventListener('resize', updateRendererSize);

// ==================== CORE SYSTEMS ====================
const audio = createMegaAudio();
const world = createWorld(scene);
const player = createPlayer(scene, camera, canvas, world);
const enemyMgr = createEnemyManager(scene, world);
const weaponSystem = createWeaponSystem(scene, player, enemyMgr, world, audio);
const chestSystem = createChestSystem(scene, audio);

// ==================== GAME STATE ====================
let state = 'title'; // 'title' | 'playing' | 'levelup' | 'chest' | 'paused' | 'victory' | 'gameover'
let elapsed = 0;
let totalTime = 0;
let endlessMode = false;
let headlessNoLock = false;
let pendingLevelUps = 0;
let activeChoices = [];
let lastSaveAt = 0;
let savedStats = loadStats();

let gemStreak = 0;
let gemStreakTimer = 0;
let vignetteTimer = 0;
let bannerTimer = 0;
let nearestChestState = null;

// Track previous slot snapshot for pop animations
let lastSlotSignature = '';

const input = {
  forward: false,
  back: false,
  left: false,
  right: false,
  jump: false,
};

const tmpCamDir = new THREE.Vector3();

// ==================== UI HELPERS ====================
function showBanner(text, kind = '', duration = 2.8) {
  eventBanner.textContent = text;
  eventBanner.className = kind ? kind : '';
  eventBanner.classList.remove('hidden');
  bannerTimer = duration;
}

function triggerDamageFlash() {
  vignetteTimer = 0.34;
  damageVignette.classList.add('active');
  hpBarWrap.classList.remove('hurt-flash');
  void hpBarWrap.offsetWidth;
  hpBarWrap.classList.add('hurt-flash');
}

function flashXpBar() {
  xpBarWrap.classList.remove('level-flash');
  void xpBarWrap.offsetWidth;
  xpBarWrap.classList.add('level-flash');
}

function refreshTitleStats() {
  savedStats = loadStats();
  bestTimeVal.textContent = formatTime(savedStats.bestTime);
  bestKillsVal.textContent = String(savedStats.bestKills);
  bestLevelVal.textContent = `LV ${savedStats.bestLevel}`;
  titleBossClearedBadge.classList.toggle('hidden', !savedStats.bossCleared);
}

function commitStats(bossJustCleared = false) {
  const prev = loadStats();
  const curTime = Math.floor(elapsed);
  const curKills = player.kills || 0;
  const curLevel = player.level || 1;
  const isNewRecord =
    curTime > prev.bestTime || curKills > prev.bestKills || curLevel > prev.bestLevel;

  savedStats = {
    bestTime: Math.max(prev.bestTime, curTime),
    bestKills: Math.max(prev.bestKills, curKills),
    bestLevel: Math.max(prev.bestLevel, curLevel),
    bossCleared: prev.bossCleared || bossJustCleared,
  };
  saveStats(savedStats);
  return isNewRecord;
}

function getItemDef(kind, id) {
  const map = kind === 'weapon' ? WEAPON_DEFS : PASSIVE_DEFS;
  if (!map) return null;
  if (Array.isArray(map)) return map.find((d) => d.id === id) || null;
  return map[id] || null;
}

function renderSlotGrid(container, items, maxSlots, kind) {
  const parts = [];
  for (let i = 0; i < maxSlots; i++) {
    const entry = items[i];
    if (!entry) {
      parts.push(`<div class="item-slot empty" data-slot="${i}" data-kind="${kind}"></div>`);
    } else {
      const def = getItemDef(kind, entry.id) || {};
      const color = def.color || (kind === 'weapon' ? '#fbbf24' : '#34d399');
      const icon = def.icon || (kind === 'weapon' ? '⚔️' : '✨');
      const name = def.name || entry.id;
      const lvl = entry.level || 1;
      const isMax = lvl >= MAX_ITEM_LEVEL;
      const badge = isMax ? 'MAX' : `Lv.${lvl}`;
      parts.push(
        `<div class="item-slot filled${isMax ? ' maxed' : ''}" data-slot="${i}" data-id="${entry.id}" title="${name} (${badge})" style="border-color:${color}">` +
          `<span class="slot-icon">${icon}</span>` +
          `<span class="slot-lvl">${badge}</span>` +
        `</div>`
      );
    }
  }
  container.innerHTML = parts.join('');
}

function syncSlotsHUD(forcePop = false) {
  const weapons = weaponSystem.weapons || [];
  const passives = weaponSystem.passives || [];
  const sig =
    weapons.map((w) => `${w.id}:${w.level}`).join(',') +
    '|' +
    passives.map((p) => `${p.id}:${p.level}`).join(',');

  if (sig === lastSlotSignature && !forcePop) return;
  lastSlotSignature = sig;

  renderSlotGrid(weaponSlotsEl, weapons, MAX_WEAPON_SLOTS, 'weapon');
  renderSlotGrid(passiveSlotsEl, passives, MAX_PASSIVE_SLOTS, 'passive');
  weaponCountLabel.textContent = `${weapons.length}/${MAX_WEAPON_SLOTS}`;
  passiveCountLabel.textContent = `${passives.length}/${MAX_PASSIVE_SLOTS}`;
}

function getWaveLabel(sec) {
  if (endlessMode) return `SONSUZ • DK ${Math.floor(sec / 60) + 1}`;
  const minute = Math.floor(sec / 60) + 1;
  const names = ['SLIME AKINI', 'İSKELET ORDUSU', 'VAMPİR AVİ', 'GOLEM KUŞATMASI', 'LORDU BEKLE'];
  const tag = names[Math.min(minute - 1, names.length - 1)];
  return `DALGA ${minute} • ${tag}`;
}

function updateHUD() {
  // XP Bar
  const xpReq = Math.max(1, player.xpToNext || calcXpToNext(player.level || 1));
  const xpPct = Math.max(0, Math.min(100, (player.xp / xpReq) * 100));
  xpFill.style.width = `${xpPct.toFixed(1)}%`;
  xpLevelBadge.textContent = `LV ${player.level}`;
  xpText.textContent = `${Math.floor(player.xp)} / ${xpReq} XP`;

  // Telemetry
  timerDisplay.textContent = formatTime(elapsed);
  killDisplay.textContent = String(player.kills || 0);
  waveDisplay.textContent = getWaveLabel(elapsed);
  endlessBadge.classList.toggle('hidden', !endlessMode);

  // Werewolf HP
  const maxHp = Math.max(1, Math.round(player.maxHp));
  const curHp = Math.max(0, Math.ceil(player.hp));
  const hpPct = Math.max(0, Math.min(100, (player.hp / maxHp) * 100));
  hpFill.style.width = `${hpPct.toFixed(1)}%`;
  hpTrail.style.width = `${hpPct.toFixed(1)}%`;
  hpText.textContent = `${curHp} / ${maxHp}`;

  const regen = player.stats?.hpRegen || 0;
  if (regen > 0.05) {
    hpRegenBadge.textContent = `+${regen.toFixed(1)}/sn`;
    hpRegenBadge.classList.remove('hidden');
  } else {
    hpRegenBadge.classList.add('hidden');
  }

  // Dodge Roll Readiness / Cooldown Bar
  const rollMaxCd = Math.max(0.1, Number(player.rollMaxCooldown) || 1.35);
  const rollCd = Math.max(0, Number(player.rollCooldown) || 0);
  const isRolling = Boolean(player.rolling);
  if (isRolling) {
    rollBarWrap.className = 'roll-active';
    const rollDur = Math.max(0.05, Number(player.rollDuration) || 0.34);
    const remPct = Math.max(0, Math.min(100, (1 - (Number(player.rollTimer) || 0) / rollDur) * 100));
    rollFill.style.width = `${remPct.toFixed(1)}%`;
    rollStatusText.textContent = 'TAKLA!';
  } else if (rollCd > 0.02) {
    rollBarWrap.className = 'roll-cooling';
    const chargePct = Math.max(0, Math.min(100, (1 - rollCd / rollMaxCd) * 100));
    rollFill.style.width = `${chargePct.toFixed(1)}%`;
    rollStatusText.textContent = `${rollCd.toFixed(1)}s`;
  } else {
    rollBarWrap.className = 'roll-ready';
    rollFill.style.width = '100%';
    rollStatusText.textContent = 'HAZIR';
  }

  // Boss HP Bar
  const boss = enemyMgr.activeBoss;
  if (boss && boss.hp > 0 && !boss.dead) {
    bossBarWrap.classList.remove('hidden');
    bossNameEl.textContent = `👑 ${(boss.name || boss.bossName || 'BOSS').toUpperCase()}`;
    const bMax = Math.max(1, Math.round(boss.maxHp));
    const bHp = Math.max(0, Math.ceil(boss.hp));
    const bPct = Math.max(0, Math.min(100, (boss.hp / bMax) * 100));
    bossHpText.textContent = `${bHp} / ${bMax}`;
    bossHpFill.style.width = `${bPct.toFixed(1)}%`;
    bossHpTrail.style.width = `${bPct.toFixed(1)}%`;
  } else {
    bossBarWrap.classList.add('hidden');
  }

  // Golden Chest Directional Pointer
  if (nearestChestState) {
    chestPointer.classList.remove('hidden');
    camera.getWorldDirection(tmpCamDir);
    let fwdX = tmpCamDir.x;
    let fwdZ = tmpCamDir.z;
    const len = Math.hypot(fwdX, fwdZ) || 1;
    fwdX /= len;
    fwdZ /= len;
    const rightX = -fwdZ;
    const rightZ = fwdX;
    const dx = nearestChestState.x - player.x;
    const dz = nearestChestState.z - player.z;
    const dotFwd = dx * fwdX + dz * fwdZ;
    const dotRight = dx * rightX + dz * rightZ;
    const deg = (Math.atan2(dotRight, dotFwd) * 180) / Math.PI;
    chestPointerArrow.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    chestPointerDist.textContent = `${Math.max(1, Math.round(nearestChestState.dist || Math.hypot(dx, dz)))}m`;
  } else {
    chestPointer.classList.add('hidden');
  }

  // Lock hint visibility
  const showLockHint = state === 'playing' && !player.isLocked && !headlessNoLock;
  lockHint.classList.toggle('hidden', !showLockHint);

  // Slots
  syncSlotsHUD();
}

// ==================== MODAL FLOW & POINTER LOCK RULE ====================
function releasePointerLockSafely() {
  try {
    if (player && typeof player.exitLock === 'function') {
      player.exitLock();
    } else if (document.pointerLockElement && document.exitPointerLock) {
      document.exitPointerLock();
    }
  } catch {
    // Ignore
  }
}

function requestPointerLockSafely() {
  if (headlessNoLock) return;
  try {
    if (player && typeof player.requestLock === 'function') {
      player.requestLock();
    }
  } catch {
    // Ignore
  }
}

function hideAllModals() {
  titleOverlay.classList.add('hidden');
  levelUpModal.classList.add('hidden');
  chestModal.classList.add('hidden');
  pauseModal.classList.add('hidden');
  victoryModal.classList.add('hidden');
  gameOverModal.classList.add('hidden');
}

function clearInputs() {
  input.forward = false;
  input.back = false;
  input.left = false;
  input.right = false;
  input.jump = false;
}

// --- Level-Up Modal ---
function openLevelUpModal() {
  state = 'levelup';
  clearInputs();
  releasePointerLockSafely();
  audio.playLevelUp();
  flashXpBar();

  let choices = weaponSystem.getLevelUpChoices(3) || [];
  if (choices.length === 0) {
    choices = [
      {
        kind: 'bonus',
        id: 'blood_feast',
        name: 'Kurt Ziyafeti',
        icon: '🥩',
        color: '#ef4444',
        currentLevel: 0,
        nextLevel: 1,
        isNew: false,
        desc: 'Tüm eşyalar MAX! +45 Can yenile ve tüm silah hasarını +%10 artır.',
      },
    ];
  }
  activeChoices = choices;

  levelUpSub.textContent = `SEVİYE ${player.level} — Bir güçlendirme seç (1 / 2 / 3)`;
  luWeaponSummary.textContent = `${weaponSystem.weapons.length}/${MAX_WEAPON_SLOTS}`;
  luPassiveSummary.textContent = `${weaponSystem.passives.length}/${MAX_PASSIVE_SLOTS}`;

  upgradeCardsEl.innerHTML = '';
  choices.forEach((choice, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'upgrade-card';
    btn.dataset.index = String(idx);
    btn.style.setProperty('--card-accent', choice.color || '#fbbf24');

    const isWeapon = choice.kind === 'weapon';
    const kindLabel = choice.kind === 'bonus' ? 'BONUS' : isWeapon ? 'SİLAH' : 'PASİF';
    const kindClass = isWeapon ? 'weapon' : 'passive';
    const lvlBadge = choice.isNew
      ? 'YENİ!'
      : choice.kind === 'bonus'
      ? 'ÖZEL'
      : `Lv.${choice.currentLevel} → Lv.${choice.nextLevel}`;

    btn.innerHTML =
      `<span class="upgrade-key">[${idx + 1}]</span>` +
      `<span class="upgrade-kind ${kindClass}">${kindLabel}</span>` +
      `<div class="upgrade-icon-box">${choice.icon || '✨'}</div>` +
      `<div class="upgrade-lvl-badge${choice.isNew ? ' is-new' : ''}">${lvlBadge}</div>` +
      `<h3 class="upgrade-name">${choice.name}</h3>` +
      `<p class="upgrade-desc">${choice.desc || ''}</p>`;

    btn.addEventListener('click', () => {
      chooseUpgrade(idx, true);
    });
    upgradeCardsEl.appendChild(btn);
  });

  levelUpModal.classList.remove('hidden');
  updateHUD();
}

function chooseUpgrade(idx, fromUserClick = false) {
  if (state !== 'levelup') return false;
  const choice = activeChoices[idx];
  if (!choice) return false;

  audio.playClick();
  weaponSystem.applyUpgrade(choice.kind, choice.id);

  pendingLevelUps = Math.max(0, pendingLevelUps - 1);
  activeChoices = [];
  syncSlotsHUD(true);

  if (pendingLevelUps > 0) {
    openLevelUpModal();
    return true;
  }

  levelUpModal.classList.add('hidden');
  state = 'playing';
  updateHUD();
  if (fromUserClick) {
    requestPointerLockSafely();
  }
  return true;
}

// --- Joyful Chest Opening Modal ---
function openChestSequence() {
  if (state === 'chest') return;
  state = 'chest';
  clearInputs();
  releasePointerLockSafely();

  chestModal.classList.remove('hidden');
  chestSystem.openChestModal(chestModalEls, weaponSystem, player, () => {
    chestModal.classList.add('hidden');
    syncSlotsHUD(true);
    if (pendingLevelUps > 0) {
      openLevelUpModal();
    } else {
      state = 'playing';
      updateHUD();
      requestPointerLockSafely();
    }
  });
  updateHUD();
}

// --- Pause Modal ---
function openPauseModal() {
  if (state !== 'playing') return;
  state = 'paused';
  clearInputs();
  releasePointerLockSafely();
  audio.playClick();

  pauseTime.textContent = formatTime(elapsed);
  pauseKills.textContent = String(player.kills || 0);
  pauseLevel.textContent = `LV ${player.level}`;
  pauseModal.classList.remove('hidden');
  updateHUD();
}

function resumeFromPause(fromUserClick = false) {
  if (state !== 'paused') return;
  audio.playClick();
  pauseModal.classList.add('hidden');
  state = 'playing';
  updateHUD();
  if (fromUserClick) {
    requestPointerLockSafely();
  }
}

function togglePause() {
  if (state === 'playing') {
    openPauseModal();
  } else if (state === 'paused') {
    resumeFromPause(false);
  }
}

// --- Victory Modal ---
function triggerVictory() {
  state = 'victory';
  clearInputs();
  releasePointerLockSafely();
  audio.playVictory();

  const isNewRecord = commitStats(true);
  victoryTime.textContent = formatTime(elapsed);
  victoryKills.textContent = String(player.kills || 0);
  victoryLevel.textContent = `LV ${player.level}`;
  victoryRecordBadge.classList.toggle('hidden', !isNewRecord);

  hideAllModals();
  victoryModal.classList.remove('hidden');
  updateHUD();
}

function continueEndlessMode(fromUserClick = false) {
  audio.playClick();
  endlessMode = true;
  victoryModal.classList.add('hidden');
  player.heal(Math.round(player.maxHp * 0.5));
  state = 'playing';
  showBanner('∞ SONSUZ MOD BAŞLADI! Her 2 dakikada daha güçlü bosslar!', '', 3.5);
  updateHUD();
  if (fromUserClick) {
    requestPointerLockSafely();
  }
}

// --- Game Over Modal ---
function triggerGameOver() {
  if (state === 'gameover') return;
  state = 'gameover';
  clearInputs();
  releasePointerLockSafely();
  audio.playGameOver();

  const isNewRecord = commitStats(false);
  overTime.textContent = formatTime(elapsed);
  overKills.textContent = String(player.kills || 0);
  overLevel.textContent = `LV ${player.level}`;
  overBestTime.textContent = formatTime(savedStats.bestTime);
  overBestKills.textContent = String(savedStats.bestKills);
  gameOverRecordBadge.classList.toggle('hidden', !isNewRecord);

  hideAllModals();
  gameOverModal.classList.remove('hidden');
  updateHUD();
}

// --- Start / Reset Game ---
function resetRunState() {
  elapsed = 0;
  endlessMode = false;
  pendingLevelUps = 0;
  activeChoices = [];
  lastSaveAt = 0;
  gemStreak = 0;
  gemStreakTimer = 0;
  vignetteTimer = 0;
  bannerTimer = 0;
  nearestChestState = null;
  lastSlotSignature = '';

  damageVignette.classList.remove('active');
  eventBanner.classList.add('hidden');
  bossBarWrap.classList.add('hidden');
  chestPointer.classList.add('hidden');

  world.reset();
  player.reset();
  player.xp = 0;
  player.level = 1;
  player.xpToNext = calcXpToNext(1);
  player.kills = 0;
  enemyMgr.reset();
  weaponSystem.reset();
  chestSystem.reset();
  clearInputs();
  syncSlotsHUD(true);
}

function startGame(withPointerLock = true) {
  audio.unlock();
  audio.playClick();
  headlessNoLock = !withPointerLock;
  resetRunState();
  hideAllModals();
  hud.classList.remove('hidden');
  state = 'playing';
  updateHUD();
  showBanner('🐺 AV BAŞLADI! 05:00 boyunca hayatta kal ve Vampir Lordu\'nu yen!', '', 3.2);
  if (withPointerLock) {
    requestPointerLockSafely();
  }
}

// ==================== XP & COMBAT CALLBACKS ====================
function grantXp(amount) {
  const val = Math.max(0, Number(amount) || 0);
  if (val <= 0) return;
  player.xp += val;
  while (player.xp >= player.xpToNext) {
    player.xp -= player.xpToNext;
    player.level += 1;
    player.xpToNext = calcXpToNext(player.level);
    pendingLevelUps += 1;
  }
  if (pendingLevelUps > 0 && state === 'playing') {
    openLevelUpModal();
  } else {
    updateHUD();
  }
}

const enemyCallbacks = {
  onEnemyHit() {
    audio.playEnemyHit();
  },
  onEnemyKill(enemy) {
    player.kills = (player.kills || 0) + 1;
    audio.playEnemyDeath();
    if (enemy && enemy.isBoss) {
      // Handled via onBossKill below
    }
  },
  onBossSpawn(boss) {
    audio.playBossHorn();
    const label = (boss?.name || boss?.bossName || 'BOSS').toUpperCase();
    showBanner(`⚠️ ${label} ORTAYA ÇIKTI!`, 'danger', 3.6);
    updateHUD();
  },
  onBossKill(boss) {
    if (!boss) return;
    const isFinal = Boolean(boss.isFinal);
    if (isFinal && !endlessMode) {
      triggerVictory();
      return;
    }
    chestSystem.spawnChest(boss.x, boss.z, world);
    const label = boss.name || boss.bossName || 'Boss';
    showBanner(`🎁 ${label} yenildi! Hazine Sandığı düştü!`, '', 3.6);
    commitStats(false);
    updateHUD();
  },
  onEnemyShoot() {
    if (typeof audio.playEnemyShoot === 'function') {
      audio.playEnemyShoot();
    }
  },
  onGemCollect(xpValue) {
    audio.playGem(gemStreak);
    gemStreak = Math.min(11, gemStreak + 1);
    gemStreakTimer = 0.65;
    grantXp(xpValue);
  },
  onPlayerHit(dmg) {
    if (state !== 'playing') return;
    const hpBefore = player.hp;
    const took = player.takeDamage(dmg);
    if (took !== false && player.hp < hpBefore) {
      audio.playPlayerHurt();
      player.addShake(0.42);
      triggerDamageFlash();
      if (player.hp <= 0) {
        triggerGameOver();
      }
    }
  },
};

const worldCallbacks = {
  onHeal(amount) {
    const healed = amount || 35;
    player.heal(healed);
    audio.playPotion();
    showBanner(`🧪 Can İksiri! +${healed} Can`, 'heal', 2.0);
  },
  onMagnet() {
    enemyMgr.triggerGlobalMagnet();
    audio.playMagnet();
    showBanner('🧲 MIKNATIS! Tüm XP kristalleri çekiliyor!', 'info', 2.4);
  },
  onBarrelBreak() {
    audio.playBarrelBreak();
  },
};

const chestCallbacks = {
  onWorldChestSpawn() {
    showBanner('🎁 HARİTADA HAZİNE SANDIĞI BELİRDİ!', '', 3.4);
  },
};

function performDodgeRoll() {
  if (state !== 'playing') return false;
  if (typeof player.triggerRoll !== 'function') return false;
  const triggered = player.triggerRoll(input, audio);
  updateHUD();
  return Boolean(triggered);
}
// ==================== INPUT & EVENT LISTENERS ====================
window.addEventListener('keydown', (e) => {
  const code = e.code;

  if (code === 'KeyM') {
    const nextMuted = !audio.isMuted();
    audio.setMuted(nextMuted);
    muteBtn.textContent = nextMuted ? '🔇' : '🔊';
    return;
  }

  if (state === 'levelup') {
    if (code === 'Digit1' || code === 'Numpad1') chooseUpgrade(0, true);
    else if (code === 'Digit2' || code === 'Numpad2') chooseUpgrade(1, true);
    else if (code === 'Digit3' || code === 'Numpad3') chooseUpgrade(2, true);
    return;
  }

  if (state === 'chest') {
    if (code === 'Space' || code === 'Enter') {
      e.preventDefault();
      if (!chestModalEls.continueBtn.classList.contains('hidden')) {
        chestModalEls.continueBtn.click();
      } else if (typeof chestSystem.skipAnimation === 'function') {
        chestSystem.skipAnimation();
      }
    }
    return;
  }

  if (code === 'KeyP' || code === 'Escape') {
    if (state === 'playing' || state === 'paused') {
      e.preventDefault();
      togglePause();
    }
    return;
  }

  if (state !== 'playing') return;

  if (code === 'KeyW' || code === 'ArrowUp') input.forward = true;
  if (code === 'KeyS' || code === 'ArrowDown') input.back = true;
  if (code === 'KeyA' || code === 'ArrowLeft') input.left = true;
  if (code === 'KeyD' || code === 'ArrowRight') input.right = true;
  if (code === 'Space') {
    e.preventDefault();
    input.jump = true;
  }
  if (code === 'ShiftLeft' || code === 'ShiftRight') {
    e.preventDefault();
    performDodgeRoll();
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

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

canvas.addEventListener('mousedown', (e) => {
  if (e.button === 2 && state === 'playing') {
    e.preventDefault();
    audio.unlock();
    performDodgeRoll();
  }
});

canvas.addEventListener('click', () => {
  if (state === 'playing' && !player.isLocked && !headlessNoLock) {
    audio.unlock();
    requestPointerLockSafely();
  }
});

if (typeof player.onLockChange === 'function') {
  player.onLockChange((locked) => {
    // Only update lock hint; do not force pause when intentionally leaving lock for modals
    updateHUD();
  });
}

// Button Bindings
startBtn.addEventListener('click', () => startGame(true));

pauseBtn.addEventListener('click', () => togglePause());

muteBtn.addEventListener('click', () => {
  audio.unlock();
  const nextMuted = !audio.isMuted();
  audio.setMuted(nextMuted);
  muteBtn.textContent = nextMuted ? '🔇' : '🔊';
});

resumeBtn.addEventListener('click', () => resumeFromPause(true));
pauseRestartBtn.addEventListener('click', () => startGame(!headlessNoLock));
endlessBtn.addEventListener('click', () => continueEndlessMode(true));
victoryRestartBtn.addEventListener('click', () => startGame(!headlessNoLock));
retryBtn.addEventListener('click', () => startGame(!headlessNoLock));

// ==================== MAIN GAME LOOP ====================
let lastTimestamp = performance.now();

function tick(now) {
  requestAnimationFrame(tick);

  const rawDt = (now - lastTimestamp) / 1000;
  lastTimestamp = now;
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  totalTime += dt;

  // Vignette & Banner timers
  if (vignetteTimer > 0) {
    vignetteTimer = Math.max(0, vignetteTimer - dt);
    if (vignetteTimer === 0) damageVignette.classList.remove('active');
  }
  if (bannerTimer > 0) {
    bannerTimer = Math.max(0, bannerTimer - dt);
    if (bannerTimer === 0) eventBanner.classList.add('hidden');
  }
  if (gemStreakTimer > 0) {
    gemStreakTimer = Math.max(0, gemStreakTimer - dt);
    if (gemStreakTimer === 0) gemStreak = 0;
  }

  if (state === 'title') {
    // Gentle scenic orbit around the werewolf in the PS1 misty pine forest
    const angle = totalTime * 0.22;
    camera.position.set(Math.sin(angle) * 12, 6.2, Math.cos(angle) * 12);
    camera.lookAt(0, 1.8, 0);
    renderer.render(scene, camera);
    return;
  }

  if (state === 'playing') {
    elapsed += dt;

    // Periodic stats persistence every 5 seconds
    if (elapsed - lastSaveAt >= 5) {
      lastSaveAt = elapsed;
      commitStats(false);
    }

    const wasGrounded = player.grounded;
    player.update(dt, input);
    if (wasGrounded && !player.grounded && player.vy > 1) {
      audio.playJump();
    }

    world.update(dt, totalTime, player, worldCallbacks);
    weaponSystem.update(dt, totalTime, enemyCallbacks);
    enemyMgr.update(dt, elapsed, totalTime, player, enemyCallbacks);

    const chestRes = chestSystem.update(dt, totalTime, player, world, chestCallbacks) || {};
    nearestChestState = chestRes.nearestChest || null;
    if (chestRes.collectedChest) {
      openChestSequence();
    }

    updateHUD();
  }

  renderer.render(scene, camera);
}

// ==================== QA VERIFICATION HOOK ====================
window.__MEGA_SURVIVOR__ = {
  getState() {
    const boss = enemyMgr.activeBoss;
    return {
      state,
      elapsed,
      endlessMode,
      kills: player.kills || 0,
      level: player.level || 1,
      xp: player.xp || 0,
      xpToNext: player.xpToNext || 50,
      hp: player.hp,
      maxHp: player.maxHp,
      playerPos: { x: player.x, y: player.y, z: player.z },
      playerY: player.y,
      rolling: Boolean(player.rolling),
      rollCooldown: Number(player.rollCooldown || 0),
      grounded: Boolean(player.grounded),
      isLocked: Boolean(player.isLocked),
      stats: { ...(player.stats || {}) },
      weapons: (weaponSystem.weapons || []).map((w) => ({
        id: w.id,
        level: w.level,
        name: getItemDef('weapon', w.id)?.name || w.id,
      })),
      passives: (weaponSystem.passives || []).map((p) => ({
        id: p.id,
        level: p.level,
        name: getItemDef('passive', p.id)?.name || p.id,
      })),
      weaponCount: (weaponSystem.weapons || []).length,
      passiveCount: (weaponSystem.passives || []).length,
      enemyCount: (enemyMgr.enemies || []).length,
      enemyProjectilesCount: Array.isArray(enemyMgr.enemyProjectiles)
        ? enemyMgr.enemyProjectiles.length
        : 0,
      gemCount: (enemyMgr.gems || []).length,
      barrelCount: (world.barrels || []).length,
      pickupCount: (world.pickups || []).length,
      chestCount: Array.isArray(chestSystem.chests) ? chestSystem.chests.length : 0,
      highGroundCount:
        typeof world.getHighGroundSpots === 'function' ? world.getHighGroundSpots().length : 0,
      activeBoss:
        boss && boss.hp > 0 && !boss.dead
          ? {
              id: boss.bossId || boss.type,
              name: boss.name || boss.bossName,
              hp: boss.hp,
              maxHp: boss.maxHp,
              isFinal: Boolean(boss.isFinal),
            }
          : null,
      bossBarVisible: !bossBarWrap.classList.contains('hidden'),
      nearestChest: nearestChestState ? { ...nearestChestState } : null,
      chestPointerVisible: !chestPointer.classList.contains('hidden'),
      levelUpChoices: activeChoices.map((c) => ({ ...c })),
      modals: {
        title: !titleOverlay.classList.contains('hidden'),
        levelUp: !levelUpModal.classList.contains('hidden'),
        chest: !chestModal.classList.contains('hidden'),
        pause: !pauseModal.classList.contains('hidden'),
        victory: !victoryModal.classList.contains('hidden'),
        gameOver: !gameOverModal.classList.contains('hidden'),
      },
      renderSize: this.getRenderSize(),
      savedStats: loadStats(),
      muted: audio.isMuted(),
    };
  },

  startWithoutLock() {
    startGame(false);
    return this.getState();
  },

  grantXp(n) {
    grantXp(n);
    return this.getState();
  },

  chooseUpgrade(idx = 0) {
    chooseUpgrade(idx, false);
    return this.getState();
  },

  spawnBoss(bossId = 'king_slime') {
    enemyMgr.spawnBossNow(bossId, player, enemyCallbacks);
    updateHUD();
    return this.getState();
  },

  killActiveBoss() {
    const boss = enemyMgr.activeBoss;
    if (!boss || boss.hp <= 0) return this.getState();
    enemyMgr.damageEnemy(boss, boss.maxHp * 10 + 9999, 0, 0, enemyCallbacks);
    // Sync chest state right away if a chest dropped
    const chestRes = chestSystem.update(0.016, totalTime, player, world, chestCallbacks) || {};
    nearestChestState = chestRes.nearestChest || null;
    updateHUD();
    return this.getState();
  },

  triggerChestOpen() {
    if (Array.isArray(chestSystem.chests) && chestSystem.chests.length > 0) {
      const removed = chestSystem.chests.shift();
      if (removed && removed.group) {
        scene.remove(removed.group);
      }
      const chestRes = chestSystem.update(0, totalTime, player, world, chestCallbacks) || {};
      nearestChestState = chestRes.nearestChest || null;
    }
    openChestSequence();
    return this.getState();
  },

  triggerRoll() {
    performDodgeRoll();
    return this.getState();
  },

  spawnWarlock() {
    if (typeof enemyMgr.spawnWarlockNear === 'function') {
      enemyMgr.spawnWarlockNear(player);
    }
    updateHUD();
    return this.getState();
  },

  spawnMapChest() {
    if (typeof chestSystem.spawnMapChestNow === 'function') {
      const chest = chestSystem.spawnMapChestNow(world);
      if (chest) {
        chestCallbacks.onWorldChestSpawn(chest);
      }
    }
    const chestRes = chestSystem.update(0, totalTime, player, world, chestCallbacks) || {};
    nearestChestState = chestRes.nearestChest || null;
    updateHUD();
    return this.getState();
  },

  teleportToHighGround(index = 0) {
    const spots =
      typeof world.getHighGroundSpots === 'function' ? world.getHighGroundSpots() : [];
    if (spots.length > 0) {
      const spot = spots[Math.abs(Math.floor(index)) % spots.length];
      player.x = spot.x;
      player.z = spot.z;
      player.y =
        typeof world.getGroundHeight === 'function'
          ? world.getGroundHeight(spot.x, spot.z)
          : spot.y || 3.5;
      player.vy = 0;
      player.grounded = true;
      player.update(0.016, {
        forward: false,
        back: false,
        left: false,
        right: false,
        jump: false,
      });
    }
    updateHUD();
    return this.getState();
  },

  finishChestAnim() {
    if (typeof chestSystem.skipAnimation === 'function') {
      chestSystem.skipAnimation();
    }
    return this.getState();
  },

  setElapsed(sec) {
    elapsed = Math.max(0, Number(sec) || 0);
    updateHUD();
    return this.getState();
  },

  forceVictory() {
    triggerVictory();
    return this.getState();
  },

  forceGameOver() {
    triggerGameOver();
    return this.getState();
  },

  restart() {
    startGame(!headlessNoLock);
    return this.getState();
  },

  togglePause() {
    togglePause();
    return this.getState();
  },

  getRenderSize() {
    return {
      width: renderWidth,
      height: renderHeight,
      cssWidth: window.innerWidth || 1280,
      cssHeight: window.innerHeight || 720,
      pixelRatio: renderer.getPixelRatio(),
      antialias: false,
    };
  },
};

// ==================== BOOT ====================
refreshTitleStats();
syncSlotsHUD(true);
requestAnimationFrame(tick);
