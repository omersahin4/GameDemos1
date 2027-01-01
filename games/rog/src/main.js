import { PLAYER_STATES } from './config.js';
import { createSpriteBank } from './sprites.js';
import { LEVEL_1 } from './level1.js';
import { createGameEngine, loadRogSave } from './entities.js';
import { createRogRenderer } from './renderer.js';
import { createRogAudio } from './audio.js';

const canvas = document.getElementById('gameCanvas');

// HUD elements
const hudEl = document.getElementById('souls-hud');
const equipEl = document.getElementById('souls-equip');
const hpBarFrame = document.getElementById('hp-bar-frame');
const hpFillEl = document.getElementById('hp-fill');
const hpTrailFillEl = document.getElementById('hp-trail-fill');
const hpValueEl = document.getElementById('hp-value');
const staminaBarFrame = document.getElementById('stamina-bar-frame');
const staminaFillEl = document.getElementById('stamina-fill');
const staminaTrailFillEl = document.getElementById('stamina-trail-fill');
const staminaValueEl = document.getElementById('stamina-value');

const weaponSlotEl = document.getElementById('slot-weapon');
const weaponIconEl = document.getElementById('weapon-icon');
const weaponNameEl = document.getElementById('weapon-name');
const estusSlotEl = document.getElementById('slot-estus');
const estusIconEl = document.getElementById('estus-icon');
const estusCountEl = document.getElementById('estus-count');

// Top-right controls
const btnControls = document.getElementById('btn-controls');
const btnCloseControls = document.getElementById('btn-close-controls');
const controlsPopover = document.getElementById('controls-popover');
const btnMute = document.getElementById('btn-mute');
const muteIconEl = document.getElementById('mute-icon');

// Overlays
const overlayTitle = document.getElementById('overlay-title');
const titleSaveBadge = document.getElementById('title-save-badge');
const btnStart = document.getElementById('btn-start');

const overlayDeath = document.getElementById('overlay-death');
const deathKillsEl = document.getElementById('death-kills');
const deathParriesEl = document.getElementById('death-parries');
const deathTimeEl = document.getElementById('death-time');
const btnRetryDeath = document.getElementById('btn-retry-death');

const overlayVictory = document.getElementById('overlay-victory');
const vicKillsEl = document.getElementById('vic-kills');
const vicParriesEl = document.getElementById('vic-parries');
const vicEstusEl = document.getElementById('vic-estus');
const vicTimeEl = document.getElementById('vic-time');
const btnRetryVictory = document.getElementById('btn-retry-victory');

// Core game systems
const spriteBank = createSpriteBank();
const engine = createGameEngine(LEVEL_1);
const renderer = createRogRenderer(canvas, spriteBank);
const audio = createRogAudio();

// Cache icon data URLs from spriteBank
const iconUrls = {
  sword: '',
  estusFull: '',
  estusEmpty: '',
};

function refreshHudIcons() {
  if (typeof spriteBank.getIconDataURL === 'function') {
    iconUrls.sword = spriteBank.getIconDataURL('icon_sword') || '';
    iconUrls.estusFull = spriteBank.getIconDataURL('icon_estus_full') || '';
    iconUrls.estusEmpty = spriteBank.getIconDataURL('icon_estus_empty') || '';
  }
  if (weaponIconEl && iconUrls.sword) {
    weaponIconEl.src = iconUrls.sword;
  }
  if (estusIconEl && iconUrls.estusFull) {
    estusIconEl.src = iconUrls.estusFull;
  }
}

refreshHudIcons();

// Input state
const keysHeld = new Set();
let mouseBlockHeld = false;
let virtualBlockHeld = false;

const edgeQueue = {
  jumpPressed: false,
  attackPressed: false,
  blockPressed: false,
  rollPressed: false,
  estusPressed: false,
};

function clearAllInputs() {
  keysHeld.clear();
  mouseBlockHeld = false;
  virtualBlockHeld = false;
  edgeQueue.jumpPressed = false;
  edgeQueue.attackPressed = false;
  edgeQueue.blockPressed = false;
  edgeQueue.rollPressed = false;
  edgeQueue.estusPressed = false;
}

function buildFrameInput(overrides = null) {
  const input = {
    left: keysHeld.has('KeyA') || keysHeld.has('ArrowLeft'),
    right: keysHeld.has('KeyD') || keysHeld.has('ArrowRight'),
    down: keysHeld.has('KeyS') || keysHeld.has('ArrowDown'),
    jumpHeld: keysHeld.has('KeyW') || keysHeld.has('Space') || keysHeld.has('ArrowUp'),
    jumpPressed: edgeQueue.jumpPressed,
    attackPressed: edgeQueue.attackPressed,
    blockHeld: mouseBlockHeld || virtualBlockHeld || keysHeld.has('KeyK'),
    blockPressed: edgeQueue.blockPressed,
    rollPressed: edgeQueue.rollPressed,
    estusPressed: edgeQueue.estusPressed,
  };

  edgeQueue.jumpPressed = false;
  edgeQueue.attackPressed = false;
  edgeQueue.blockPressed = false;
  edgeQueue.rollPressed = false;
  edgeQueue.estusPressed = false;

  if (overrides) {
    Object.assign(input, overrides);
  }
  return input;
}

// Audio event bridge
const audioEvents = {
  onSwordSwing: (comboIdx) => audio.playSwordSwing(comboIdx),
  onHit: (isCrit) => audio.playHit(isCrit),
  onBlock: () => audio.playBlock(),
  onParry: () => audio.playParry(),
  onRoll: () => audio.playRoll(),
  onEstus: () => audio.playEstus(),
  onJump: () => audio.playJump(),
  onPlayerHurt: () => audio.playPlayerHurt(),
  onEnemyTelegraph: () => audio.playEnemyTelegraph(),
  onEnemyDeath: () => audio.playEnemyDeath(),
  onPlayerDeath: () => audio.playPlayerDeath(),
  onVictory: () => audio.playVictory(),
  onStaminaEmpty: () => audio.playStaminaEmpty(),
};

function formatTime(seconds) {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

function updateTitleSaveBadge() {
  if (!titleSaveBadge) return;
  try {
    const save = loadRogSave();
    if (save && save.level1Cleared) {
      const timeStr = typeof save.bestTime === 'number' && save.bestTime > 0
        ? ` • En İyi: ${formatTime(save.bestTime)}`
        : '';
      titleSaveBadge.textContent = `🔥 Bölüm 1 Tamamlandı${timeStr}`;
      titleSaveBadge.classList.remove('is-hidden');
    } else {
      titleSaveBadge.classList.add('is-hidden');
    }
  } catch (_err) {
    titleSaveBadge.classList.add('is-hidden');
  }
}

updateTitleSaveBadge();

// Overlay & HUD sync
let lastStatus = null;
let lastEstusIconState = null;
let lastPlayerHp = 100;

function syncUI(state) {
  if (!state || !state.player) return;

  const { status, player, stats, weapon } = state;

  // Toggle overlays on status change
  if (status !== lastStatus) {
    const isPlaying = status === 'playing';
    const isTitle = status === 'title';
    const isDead = status === 'dead';
    const isVictory = status === 'victory';

    overlayTitle.classList.toggle('is-hidden', !isTitle);
    overlayDeath.classList.toggle('is-hidden', !isDead);
    overlayVictory.classList.toggle('is-hidden', !isVictory);

    // Show HUD during active play (and keep visible faintly behind death/victory or visible during play)
    const showHud = isPlaying || isDead || isVictory;
    hudEl.classList.toggle('is-hidden', !showHud);
    equipEl.classList.toggle('is-hidden', !showHud);

    if (isTitle) {
      updateTitleSaveBadge();
    }

    if (isDead) {
      deathKillsEl.textContent = String(stats ? stats.kills : 0);
      deathParriesEl.textContent = String(stats ? stats.parries : 0);
      deathTimeEl.textContent = formatTime(stats ? stats.elapsed : 0);
    }

    if (isVictory) {
      vicKillsEl.textContent = String(stats ? stats.kills : 0);
      vicParriesEl.textContent = String(stats ? stats.parries : 0);
      vicEstusEl.textContent = String(Math.max(0, player.estus));
      vicTimeEl.textContent = formatTime(stats ? stats.elapsed : 0);
      updateTitleSaveBadge();
    }

    lastStatus = status;
  }

  // Update HP & delayed trail
  const maxHp = Math.max(1, player.maxHp || 100);
  const hp = Math.max(0, Math.min(maxHp, player.hp));
  const hpTrail = Math.max(hp, Math.min(maxHp, player.hpTrail ?? hp));
  const hpPct = (hp / maxHp) * 100;
  const hpTrailPct = (hpTrail / maxHp) * 100;

  hpFillEl.style.width = `${hpPct.toFixed(2)}%`;
  hpTrailFillEl.style.width = `${hpTrailPct.toFixed(2)}%`;
  hpBarFrame.setAttribute('aria-valuenow', String(Math.ceil(hp)));
  hpBarFrame.setAttribute('aria-valuemax', String(Math.ceil(maxHp)));
  hpValueEl.textContent = `${Math.ceil(hp)} / ${Math.ceil(maxHp)}`;

  if (hp < lastPlayerHp - 0.5) {
    hpBarFrame.classList.remove('is-hurt');
    // Force reflow only when taking damage
    void hpBarFrame.offsetWidth;
    hpBarFrame.classList.add('is-hurt');
  }
  lastPlayerHp = hp;

  // Update Stamina & delayed trail
  const maxStam = Math.max(1, player.maxStamina || 100);
  const stam = Math.max(0, Math.min(maxStam, player.stamina));
  const stamTrail = Math.max(stam, Math.min(maxStam, player.staminaTrail ?? stam));
  const stamPct = (stam / maxStam) * 100;
  const stamTrailPct = (stamTrail / maxStam) * 100;

  staminaFillEl.style.width = `${stamPct.toFixed(2)}%`;
  staminaTrailFillEl.style.width = `${stamTrailPct.toFixed(2)}%`;
  staminaBarFrame.setAttribute('aria-valuenow', String(Math.round(stam)));
  staminaValueEl.textContent = String(Math.round(stam));

  const isExhausted = (player.staminaExhaustedTimer || 0) > 0 || stam <= 3;
  staminaBarFrame.classList.toggle('is-exhausted', isExhausted);

  // Equipment slots
  if (weaponNameEl && weapon && weapon.name) {
    weaponNameEl.title = weapon.name;
  }

  const isAttacking =
    player.state === PLAYER_STATES.ATTACK1 ||
    player.state === PLAYER_STATES.ATTACK2 ||
    player.state === PLAYER_STATES.ATTACK3 ||
    player.state === PLAYER_STATES.PARRY;
  weaponSlotEl.classList.toggle('is-active', isAttacking);

  const estusLeft = Math.max(0, Math.floor(player.estus ?? 0));
  estusCountEl.textContent = String(estusLeft);

  const hasEstus = estusLeft > 0;
  estusSlotEl.classList.toggle('is-empty', !hasEstus);
  estusSlotEl.classList.toggle('is-drinking', player.state === PLAYER_STATES.ESTUS);

  if (lastEstusIconState !== hasEstus) {
    const targetSrc = hasEstus ? iconUrls.estusFull : iconUrls.estusEmpty;
    if (estusIconEl && targetSrc) {
      estusIconEl.src = targetSrc;
    }
    lastEstusIconState = hasEstus;
  }
}

function toggleControlsPopover(forceState) {
  const shouldOpen = typeof forceState === 'boolean'
    ? forceState
    : controlsPopover.classList.contains('is-hidden');
  controlsPopover.classList.toggle('is-hidden', !shouldOpen);
  btnControls.setAttribute('aria-expanded', String(shouldOpen));
}

function updateMuteButton() {
  const muted = audio.isMuted();
  muteIconEl.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
  btnMute.setAttribute('aria-label', muted ? 'Sesi Aç' : 'Sesi Kapat');
}

function handleStartGame() {
  audio.unlock();
  audio.startAmbience();
  clearAllInputs();
  toggleControlsPopover(false);
  engine.startGame();
  const state = engine.getState();
  lastPlayerHp = state.player.hp;
  syncUI(state);
  renderer.render(state, 0, state.time || 0);
}

function handleRestartGame() {
  audio.unlock();
  audio.startAmbience();
  clearAllInputs();
  toggleControlsPopover(false);
  engine.restartGame();
  const state = engine.getState();
  lastPlayerHp = state.player.hp;
  syncUI(state);
  renderer.render(state, 0, state.time || 0);
}

// Button listeners
btnStart.addEventListener('click', handleStartGame);
btnRetryDeath.addEventListener('click', handleRestartGame);
btnRetryVictory.addEventListener('click', handleRestartGame);

btnControls.addEventListener('click', (ev) => {
  ev.stopPropagation();
  toggleControlsPopover();
});

btnCloseControls.addEventListener('click', (ev) => {
  ev.stopPropagation();
  toggleControlsPopover(false);
});

btnMute.addEventListener('click', () => {
  audio.unlock();
  audio.setMuted(!audio.isMuted());
  updateMuteButton();
});

document.addEventListener('click', (ev) => {
  if (
    !controlsPopover.classList.contains('is-hidden') &&
    !controlsPopover.contains(ev.target) &&
    !btnControls.contains(ev.target)
  ) {
    toggleControlsPopover(false);
  }
});

// Keyboard bindings
window.addEventListener('keydown', (ev) => {
  const code = ev.code;
  const state = engine.getState();

  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
    ev.preventDefault();
  }

  audio.unlock();

  if (code === 'KeyM' && !ev.repeat) {
    audio.setMuted(!audio.isMuted());
    updateMuteButton();
    return;
  }

  if (code === 'Escape') {
    toggleControlsPopover(false);
    return;
  }

  if ((ev.key === '?' || code === 'Slash') && !ev.repeat) {
    toggleControlsPopover();
    return;
  }

  // Title quick start
  if (state.status === 'title') {
    if ((code === 'Space' || code === 'Enter') && !ev.repeat) {
      handleStartGame();
    }
    return;
  }

  // Death / Victory instant 1-key retry
  if (state.status === 'dead' || state.status === 'victory') {
    if ((code === 'Space' || code === 'KeyR' || code === 'Enter') && !ev.repeat) {
      handleRestartGame();
    }
    return;
  }

  // Active gameplay bindings
  if (!keysHeld.has(code)) {
    if (code === 'KeyW' || code === 'Space' || code === 'ArrowUp') {
      edgeQueue.jumpPressed = true;
    } else if (code === 'KeyJ') {
      edgeQueue.attackPressed = true;
    } else if (code === 'KeyK') {
      edgeQueue.blockPressed = true;
    } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
      edgeQueue.rollPressed = true;
    } else if (code === 'KeyE' || code === 'KeyR') {
      edgeQueue.estusPressed = true;
    }
  }

  keysHeld.add(code);
});

window.addEventListener('keyup', (ev) => {
  keysHeld.delete(ev.code);
});

// Mouse bindings on canvas (Left-Click Attack, Right-Click Block/Parry)
canvas.addEventListener('contextmenu', (ev) => {
  ev.preventDefault();
});

window.addEventListener('contextmenu', (ev) => {
  if (ev.target === canvas || ev.target.closest('#game-stage')) {
    ev.preventDefault();
  }
});

canvas.addEventListener('mousedown', (ev) => {
  audio.unlock();
  const state = engine.getState();
  if (state.status !== 'playing') return;

  if (ev.button === 0) {
    ev.preventDefault();
    edgeQueue.attackPressed = true;
  } else if (ev.button === 2) {
    ev.preventDefault();
    if (!mouseBlockHeld) {
      edgeQueue.blockPressed = true;
    }
    mouseBlockHeld = true;
  }
});

window.addEventListener('mouseup', (ev) => {
  if (ev.button === 2) {
    mouseBlockHeld = false;
  }
});

window.addEventListener('blur', clearAllInputs);

// Resize handling
function handleResize() {
  renderer.resize();
  const state = engine.getState();
  renderer.render(state, 0, state.time || 0);
}

window.addEventListener('resize', handleResize);
handleResize();

// Main RAF game loop
let lastFrameTime = performance.now();
let animElapsed = 0;

function tick(now) {
  const rawDt = (now - lastFrameTime) / 1000;
  lastFrameTime = now;
  const dt = Math.min(0.05, Math.max(0, rawDt));
  animElapsed += dt;

  const input = buildFrameInput();
  engine.step(dt, input, audioEvents);

  const state = engine.getState();
  syncUI(state);
  renderer.render(state, dt, animElapsed);

  requestAnimationFrame(tick);
}

syncUI(engine.getState());
updateMuteButton();
requestAnimationFrame(tick);

// ==================== QA & ASSET-SWAP HOOKS ====================
function pulseInputAction(overrides, stepDt = 0.004) {
  const input = buildFrameInput(overrides);
  engine.step(stepDt, input, audioEvents);
  const state = engine.getState();
  syncUI(state);
  renderer.render(state, stepDt, animElapsed);
  return state;
}

window.__ROG_GAME__ = {
  getState: () => engine.getState(),

  startGame: () => {
    handleStartGame();
    return engine.getState();
  },

  restartGame: () => {
    handleRestartGame();
    return engine.getState();
  },

  teleportPlayer: (x, y) => {
    engine.teleportPlayer(x, y);
    const state = engine.getState();
    syncUI(state);
    renderer.render(state, 0, animElapsed);
    return state;
  },

  forceTriggerEnemyWindup: (enemyId) => {
    engine.forceTriggerEnemyWindup(enemyId);
    const state = engine.getState();
    syncUI(state);
    renderer.render(state, 0, animElapsed);
    return state;
  },

  pressAttack: () => pulseInputAction({ attackPressed: true }),

  pressBlockParry: () => {
    virtualBlockHeld = true;
    return pulseInputAction({ blockPressed: true, blockHeld: true });
  },

  releaseBlock: () => {
    virtualBlockHeld = false;
    mouseBlockHeld = false;
    return pulseInputAction({ blockHeld: false, blockPressed: false });
  },

  pressRoll: () => pulseInputAction({ rollPressed: true }),

  pressEstus: () => pulseInputAction({ estusPressed: true }),

  forceDeath: () => {
    engine.forceDeath(audioEvents);
    const state = engine.getState();
    syncUI(state);
    renderer.render(state, 0, animElapsed);
    return state;
  },

  forceVictory: () => {
    engine.forceVictory(audioEvents);
    const state = engine.getState();
    syncUI(state);
    renderer.render(state, 0, animElapsed);
    return state;
  },

  spriteBank,
  refreshHudIcons,
};
