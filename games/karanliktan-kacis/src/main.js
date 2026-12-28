import {
  TILE_SIZE,
  PLAYER_RADIUS,
  PLAYER_WALK_SPEED,
  PLAYER_SPRINT_SPEED,
  BATTERY_MAX,
  BATTERY_DRAIN_PER_SEC,
  BATTERY_PICKUP_AMOUNT,
  BATTERY_PICKUP_RADIUS,
  SPRINT_MAX,
  SPRINT_DRAIN_PER_SEC,
  SPRINT_REGEN_PER_SEC,
  SPRINT_REGEN_DELAY,
  FLASHLIGHT_HALF_ANGLE_MAX,
  FLASHLIGHT_HALF_ANGLE_MIN,
  FLASHLIGHT_RANGE,
  FLASHLIGHT_RANGE_MIN,
  FLASHLIGHT_LOW_THRESHOLD,
  EXIT_TRIGGER_RADIUS,
} from './constants.js';
import {
  createGameMap,
  resolveCircleCollision,
  getFlashlightPolygon,
} from './map.js';
import { createMonster, updateMonster } from './monster.js';
import { createRenderer, renderGame } from './renderer.js';
import { createAudioEngine } from './audio.js';

const DEATH_DURATION = 0.75;
const SPRINT_RECOVER_THRESHOLD = SPRINT_MAX * 0.2;
const LOOKAHEAD_MAX_DIST = 36;
const HINT_FADE_AFTER_SEC = 18;

// DOM references
const canvas = document.getElementById('game-canvas');
const hudEl = document.getElementById('hud');
const hudHintEl = document.getElementById('hud-hint');
const pickupToastEl = document.getElementById('pickup-toast');

const batteryPanelEl = document.getElementById('battery-panel');
const batteryFillEl = document.getElementById('battery-fill');
const batteryTrackEl = document.getElementById('battery-track');
const batteryValueEl = document.getElementById('battery-value');
const flashlightStatusEl = document.getElementById('flashlight-status');

const sprintPanelEl = document.getElementById('sprint-panel');
const sprintFillEl = document.getElementById('sprint-fill');
const sprintTrackEl = document.getElementById('sprint-track');
const sprintValueEl = document.getElementById('sprint-value');
const sprintStatusEl = document.getElementById('sprint-status');

const batteryCounterEl = document.getElementById('battery-counter');
const muteBtnEl = document.getElementById('mute-btn');
const muteIconOnEl = document.getElementById('mute-icon-on');
const muteIconOffEl = document.getElementById('mute-icon-off');
const muteLabelEl = document.getElementById('mute-label');

const overlayTitleEl = document.getElementById('overlay-title');
const overlayGameoverEl = document.getElementById('overlay-gameover');
const overlayVictoryEl = document.getElementById('overlay-victory');

const gameoverTimeEl = document.getElementById('gameover-time');
const gameoverBatteriesEl = document.getElementById('gameover-batteries');
const victoryTimeEl = document.getElementById('victory-time');
const victoryBatteriesEl = document.getElementById('victory-batteries');

const btnStartEl = document.getElementById('btn-start');
const btnRetryEl = document.getElementById('btn-retry');
const btnPlayAgainEl = document.getElementById('btn-play-again');

// Core engines
const renderer = createRenderer(canvas);
const audio = createAudioEngine();

// Input state
const keysDown = new Set();
const mouse = {
  screenX: window.innerWidth * 0.5,
  screenY: window.innerHeight * 0.5,
  moved: false,
};

// Mutable game state
let status = 'title'; // 'title' | 'playing' | 'dying' | 'gameover' | 'victory'
let map = null;
let player = null;
let monster = null;

let battery = BATTERY_MAX;
let flashlightOn = true;
let flashlightFlicker = 1;
let flashlightIntensity = 1;
let beamHalfAngle = FLASHLIGHT_HALF_ANGLE_MAX;
let beamRange = FLASHLIGHT_RANGE;
let flashlightPolygon = [];
let batteriesCollected = 0;

const FLASHLIGHT_RAY_COUNT = 96;

let stamina = SPRINT_MAX;
let sprintRegenTimer = 0;
let sprintExhausted = false;

let camera = { x: 0, y: 0, shakeX: 0, shakeY: 0 };
let shakeIntensity = 0;

let proximity = 0;
let armReaching = false;
let elapsedTime = 0;
let deathTimer = 0;
let deathProgress = 0;
let pickupFlash = 0;
let toastTimer = 0;
let lastFrameTime = 0;
let simTime = 0;

function formatTime(seconds) {
  const totalSec = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function normalizeAngleDiff(target, current) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function getTargetBeamMetrics(batValue = battery) {
  const batRatio = clamp(batValue / BATTERY_MAX, 0, 1);
  const halfAngle =
    FLASHLIGHT_HALF_ANGLE_MIN +
    (FLASHLIGHT_HALF_ANGLE_MAX - FLASHLIGHT_HALF_ANGLE_MIN) * Math.pow(batRatio, 0.85);
  const range =
    FLASHLIGHT_RANGE_MIN +
    (FLASHLIGHT_RANGE - FLASHLIGHT_RANGE_MIN) * Math.pow(batRatio, 0.7);
  return { halfAngle, range, batRatio };
}

function getViewportSize() {
  const rect = canvas.getBoundingClientRect();
  return {
    width: rect.width || window.innerWidth,
    height: rect.height || window.innerHeight,
  };
}

function resetWorld() {
  map = createGameMap();
  const spawn = map.playerSpawn || { x: TILE_SIZE * 2, y: TILE_SIZE * 2, angle: 0 };

  player = {
    x: spawn.x,
    y: spawn.y,
    angle: typeof spawn.angle === 'number' ? spawn.angle : 0,
    moving: false,
    sprinting: false,
    walkPhase: 0,
  };

  const mSpawn = map.monsterSpawn || { x: map.width - TILE_SIZE * 3, y: map.height - TILE_SIZE * 3 };
  monster = createMonster(mSpawn.x, mSpawn.y);

  battery = BATTERY_MAX;
  flashlightOn = true;
  flashlightFlicker = 1;
  flashlightIntensity = 1;
  const initialBeam = getTargetBeamMetrics(battery);
  beamHalfAngle = initialBeam.halfAngle;
  beamRange = initialBeam.range;
  batteriesCollected = 0;

  stamina = SPRINT_MAX;
  sprintRegenTimer = 0;
  sprintExhausted = false;

  camera = {
    x: player.x,
    y: player.y,
    shakeX: 0,
    shakeY: 0,
  };
  shakeIntensity = 0;

  proximity = 0;
  armReaching = false;
  elapsedTime = 0;
  deathTimer = 0;
  deathProgress = 0;
  pickupFlash = 0;
  toastTimer = 0;

  hidePickupToast();
  hudHintEl.classList.remove('subtle');

  flashlightPolygon = getFlashlightPolygon(
    map,
    player.x,
    player.y,
    player.angle,
    beamHalfAngle,
    beamRange,
    FLASHLIGHT_RAY_COUNT
  );

  updateHud();
}

function setOverlaysForStatus(nextStatus) {
  overlayTitleEl.classList.toggle('hidden', nextStatus !== 'title');
  overlayGameoverEl.classList.toggle('hidden', nextStatus !== 'gameover');
  overlayVictoryEl.classList.toggle('hidden', nextStatus !== 'victory');
  hudEl.classList.toggle('hidden', nextStatus !== 'playing' && nextStatus !== 'dying');
}

function startGame() {
  audio.unlock();
  resetWorld();
  status = 'playing';
  setOverlaysForStatus(status);
  updateHud();
}

function restartGame() {
  audio.unlock();
  resetWorld();
  status = 'playing';
  setOverlaysForStatus(status);
  updateHud();
}

function toggleFlashlight() {
  if (status !== 'playing') return;
  audio.unlock();
  if (battery <= 0) {
    flashlightOn = false;
    audio.playFlashlightClick();
    showPickupToast('PİL TÜKENDİ — PİL BUL!', true);
    updateHud();
    return;
  }
  flashlightOn = !flashlightOn;
  audio.playFlashlightClick();
  updateHud();
}

function syncMuteUI() {
  const muted = audio.isMuted();
  muteBtnEl.classList.toggle('muted', muted);
  muteBtnEl.setAttribute('aria-pressed', String(muted));
  muteIconOnEl.classList.toggle('hidden', muted);
  muteIconOffEl.classList.toggle('hidden', !muted);
  muteLabelEl.textContent = muted ? 'SESSİZ' : 'SES';
}

function toggleMute() {
  audio.unlock();
  audio.setMuted(!audio.isMuted());
  syncMuteUI();
}

function showPickupToast(text, isWarn = false) {
  pickupToastEl.textContent = text;
  pickupToastEl.style.color = isWarn ? '#ff9380' : '#fbe18f';
  pickupToastEl.style.borderColor = isWarn
    ? 'rgba(235, 76, 58, 0.55)'
    : 'rgba(243, 198, 93, 0.45)';
  pickupToastEl.classList.add('visible');
  pickupToastEl.setAttribute('aria-hidden', 'false');
  toastTimer = 1.9;
}

function hidePickupToast() {
  pickupToastEl.classList.remove('visible');
  pickupToastEl.setAttribute('aria-hidden', 'true');
  toastTimer = 0;
}

function updateHud() {
  const batteryPct = clamp((battery / BATTERY_MAX) * 100, 0, 100);
  const batteryRound = Math.round(batteryPct);
  const isBatteryEmpty = battery <= 0.05;
  const isBatteryLow = !isBatteryEmpty && battery <= FLASHLIGHT_LOW_THRESHOLD;

  batteryFillEl.style.width = `${batteryPct.toFixed(1)}%`;
  batteryTrackEl.setAttribute('aria-valuenow', String(batteryRound));
  batteryValueEl.textContent = `${batteryRound}%`;
  batteryPanelEl.classList.toggle('low', isBatteryLow);
  batteryPanelEl.classList.toggle('empty', isBatteryEmpty);

  if (isBatteryEmpty) {
    flashlightStatusEl.textContent = 'PİL BİTTİ';
    flashlightStatusEl.className = 'status-pill warn';
  } else if (!flashlightOn) {
    flashlightStatusEl.textContent = 'KAPALI';
    flashlightStatusEl.className = 'status-pill off';
  } else if (isBatteryLow) {
    flashlightStatusEl.textContent = 'DÜŞÜK PİL';
    flashlightStatusEl.className = 'status-pill warn';
  } else {
    flashlightStatusEl.textContent = 'FENER AÇIK';
    flashlightStatusEl.className = 'status-pill on';
  }

  const sprintPct = clamp((stamina / SPRINT_MAX) * 100, 0, 100);
  const sprintRound = Math.round(sprintPct);
  sprintFillEl.style.width = `${sprintPct.toFixed(1)}%`;
  sprintTrackEl.setAttribute('aria-valuenow', String(sprintRound));
  sprintValueEl.textContent = `${sprintRound}%`;
  sprintPanelEl.classList.toggle('exhausted', sprintExhausted);

  if (sprintExhausted) {
    sprintStatusEl.textContent = 'YORGUN';
    sprintStatusEl.className = 'status-pill exhausted';
  } else if (player && player.sprinting) {
    sprintStatusEl.textContent = 'KOŞUYOR';
    sprintStatusEl.className = 'status-pill sprinting';
  } else {
    sprintStatusEl.textContent = 'HAZIR';
    sprintStatusEl.className = 'status-pill ready';
  }

  const totalBatteries = map && Array.isArray(map.batteries) ? map.batteries.length : 0;
  batteryCounterEl.textContent = `${batteriesCollected} / ${totalBatteries}`;
}

function computeFlashlightMetrics(time, dt = 0) {
  const target = getTargetBeamMetrics(battery);
  if (dt > 0) {
    // Smooth optical bloom when picking up a battery or draining power
    const beamLerp = 1 - Math.exp(-9.0 * dt);
    beamHalfAngle += (target.halfAngle - beamHalfAngle) * beamLerp;
    beamRange += (target.range - beamRange) * beamLerp;
  } else {
    beamHalfAngle = target.halfAngle;
    beamRange = target.range;
  }

  if (!flashlightOn || battery <= 0.01) {
    flashlightIntensity = 0;
    flashlightFlicker = 0;
    return;
  }

  if (battery > FLASHLIGHT_LOW_THRESHOLD) {
    flashlightIntensity = 1;
    // Extremely subtle organic bulb hum
    flashlightFlicker = 0.985 + 0.015 * Math.sin(time * 27.3);
  } else {
    const lowRatio = clamp(battery / FLASHLIGHT_LOW_THRESHOLD, 0, 1);
    flashlightIntensity = 0.36 + 0.64 * lowRatio;

    // Eerie low-battery stutter flicker
    const wave =
      Math.sin(time * 31.7) * 0.5 +
      Math.sin(time * 53.1) * 0.3 +
      Math.sin(time * 13.9) * 0.2;
    const dropThreshold = -0.35 + (1 - lowRatio) * 0.45;
    if (wave < dropThreshold) {
      flashlightFlicker = 0.22 + 0.35 * lowRatio;
    } else {
      flashlightFlicker = 0.85 + 0.15 * Math.sin(time * 19.4);
    }
  }
}

function updateCamera(dt) {
  const { width: viewW, height: viewH } = getViewportSize();

  let lookX = 0;
  let lookY = 0;
  if (status === 'playing' && mouse.moved) {
    const nx = clamp((mouse.screenX - viewW * 0.5) / Math.max(1, viewW * 0.5), -1, 1);
    const ny = clamp((mouse.screenY - viewH * 0.5) / Math.max(1, viewH * 0.5), -1, 1);
    lookX = nx * LOOKAHEAD_MAX_DIST;
    lookY = ny * LOOKAHEAD_MAX_DIST;
  }

  let targetX = player.x + lookX;
  let targetY = player.y + lookY;

  if (map) {
    const halfW = viewW * 0.5;
    const halfH = viewH * 0.5;
    if (map.width > viewW) {
      targetX = clamp(targetX, halfW - TILE_SIZE * 0.5, map.width - halfW + TILE_SIZE * 0.5);
    } else {
      targetX = map.width * 0.5;
    }
    if (map.height > viewH) {
      targetY = clamp(targetY, halfH - TILE_SIZE * 0.5, map.height - halfH + TILE_SIZE * 0.5);
    } else {
      targetY = map.height * 0.5;
    }
  }

  const camLerp = 1 - Math.exp(-7.5 * dt);
  camera.x += (targetX - camera.x) * camLerp;
  camera.y += (targetY - camera.y) * camLerp;

  if (shakeIntensity > 0.05) {
    camera.shakeX = (Math.random() * 2 - 1) * shakeIntensity;
    camera.shakeY = (Math.random() * 2 - 1) * shakeIntensity;
    const decay = status === 'dying' ? 14 : 28;
    shakeIntensity = Math.max(0, shakeIntensity - decay * dt);
  } else {
    shakeIntensity = 0;
    camera.shakeX = 0;
    camera.shakeY = 0;
  }
}

function isMoveKey(code) {
  return (
    keysDown.has(code)
  );
}

function getMoveVector() {
  let dx = 0;
  let dy = 0;

  if (isMoveKey('KeyW') || isMoveKey('ArrowUp') || isMoveKey('w')) dy -= 1;
  if (isMoveKey('KeyS') || isMoveKey('ArrowDown') || isMoveKey('s')) dy += 1;
  if (isMoveKey('KeyA') || isMoveKey('ArrowLeft') || isMoveKey('a')) dx -= 1;
  if (isMoveKey('KeyD') || isMoveKey('ArrowRight') || isMoveKey('d')) dx += 1;

  const len = Math.hypot(dx, dy);
  if (len > 0) {
    dx /= len;
    dy /= len;
  }
  return { dx, dy, moving: len > 0 };
}

function isShiftHeld() {
  return keysDown.has('ShiftLeft') || keysDown.has('ShiftRight') || keysDown.has('Shift');
}

function updatePlaying(dt, time) {
  elapsedTime += dt;

  if (elapsedTime > HINT_FADE_AFTER_SEC) {
    hudHintEl.classList.add('subtle');
  }

  // Aim player toward mouse cursor in world space
  if (mouse.moved) {
    const { width: viewW, height: viewH } = getViewportSize();
    const worldMouseX = camera.x + (mouse.screenX - viewW * 0.5);
    const worldMouseY = camera.y + (mouse.screenY - viewH * 0.5);
    const desiredAngle = Math.atan2(worldMouseY - player.y, worldMouseX - player.x);
    const diff = normalizeAngleDiff(desiredAngle, player.angle);
    const turnLerp = 1 - Math.exp(-28 * dt);
    player.angle += diff * turnLerp;
  }

  // Movement & Sprint stamina
  const { dx, dy, moving } = getMoveVector();
  const wantsSprint = moving && isShiftHeld() && !sprintExhausted && stamina > 0.01;

  if (wantsSprint) {
    stamina = Math.max(0, stamina - SPRINT_DRAIN_PER_SEC * dt);
    sprintRegenTimer = SPRINT_REGEN_DELAY;
    if (stamina <= 0.01) {
      stamina = 0;
      sprintExhausted = true;
    }
  } else {
    if (sprintRegenTimer > 0) {
      sprintRegenTimer = Math.max(0, sprintRegenTimer - dt);
    } else if (stamina < SPRINT_MAX) {
      stamina = Math.min(SPRINT_MAX, stamina + SPRINT_REGEN_PER_SEC * dt);
      if (sprintExhausted && stamina >= SPRINT_RECOVER_THRESHOLD) {
        sprintExhausted = false;
      }
    }
  }

  const speed = wantsSprint ? PLAYER_SPRINT_SPEED : PLAYER_WALK_SPEED;
  if (moving) {
    const resolved = resolveCircleCollision(
      map,
      player.x + dx * speed * dt,
      player.y + dy * speed * dt,
      PLAYER_RADIUS
    );
    player.x = resolved.x;
    player.y = resolved.y;
    player.walkPhase += dt * (wantsSprint ? 13.5 : 8.2);
  }
  player.moving = moving;
  player.sprinting = wantsSprint;

  // Battery drain
  if (flashlightOn && battery > 0) {
    battery = Math.max(0, battery - BATTERY_DRAIN_PER_SEC * dt);
    if (battery <= 0) {
      battery = 0;
      flashlightOn = false;
      audio.playFlashlightClick();
    }
  }

  // Collectible battery pickups
  if (Array.isArray(map.batteries)) {
    for (const item of map.batteries) {
      if (item.collected) continue;
      const dist = Math.hypot(player.x - item.x, player.y - item.y);
      if (dist <= BATTERY_PICKUP_RADIUS) {
        item.collected = true;
        batteriesCollected += 1;
        const wasDepleted = battery <= 0.01;
        const before = battery;
        battery = Math.min(BATTERY_MAX, battery + BATTERY_PICKUP_AMOUNT);
        if (wasDepleted && battery > 0) {
          flashlightOn = true;
        }
        const gained = Math.round(battery - before);
        pickupFlash = 1.0;
        audio.playPickup();
        showPickupToast(gained > 0 ? `+${gained}% PİL TOPLANDI` : 'PİL TAM DOLU');
      }
    }
  }

  computeFlashlightMetrics(time, dt);

  // Raycast battery-scaled flashlight beam
  const beamActive = flashlightOn && battery > 0.01;
  flashlightPolygon = beamActive
    ? getFlashlightPolygon(
        map,
        player.x,
        player.y,
        player.angle,
        beamHalfAngle,
        beamRange,
        FLASHLIGHT_RAY_COUNT
      )
    : [];

  // Check exit door escape (victory)
  if (map.exitDoor) {
    const exitDist = Math.hypot(player.x - map.exitDoor.x, player.y - map.exitDoor.y);
    if (exitDist <= EXIT_TRIGGER_RADIUS) {
      status = 'victory';
      player.moving = false;
      player.sprinting = false;
      proximity = 0;
      armReaching = false;
      audio.playVictory();
      victoryTimeEl.textContent = formatTime(elapsedTime);
      victoryBatteriesEl.textContent = `${batteriesCollected} / ${map.batteries.length}`;
      setOverlaysForStatus(status);
      updateHud();
      return;
    }
  }

  // Update chasing monster
  const flashlightInfo = {
    on: beamActive,
    intensity: flashlightIntensity * flashlightFlicker,
    ox: player.x,
    oy: player.y,
    angle: player.angle,
    halfAngle: beamHalfAngle,
    range: beamRange,
  };

  const monsterResult = updateMonster(monster, player, map, dt, flashlightInfo);
  if (monsterResult) {
    proximity = clamp(monsterResult.proximity ?? 0, 0, 1);
    armReaching = Boolean(monsterResult.armReaching);

    if (monsterResult.swingStarted) {
      shakeIntensity = Math.max(shakeIntensity, 8.5);
      audio.playMonsterSwing();
    }

    if (monsterResult.killedPlayer) {
      status = 'dying';
      deathTimer = 0;
      deathProgress = 0;
      proximity = 1;
      armReaching = true;
      player.moving = false;
      player.sprinting = false;
      shakeIntensity = 24;
      audio.playJumpscareKill();
      updateHud();
      return;
    }
  }

  // Decay pickup flash & toast
  if (pickupFlash > 0) {
    pickupFlash = Math.max(0, pickupFlash - dt * 2.2);
  }
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) {
      hidePickupToast();
    }
  }

  updateCamera(dt);
  updateHud();
}

function updateDying(dt, time) {
  deathTimer += dt;
  deathProgress = clamp(deathTimer / DEATH_DURATION, 0, 1);
  shakeIntensity = Math.max(shakeIntensity, (1 - deathProgress) * 18);

  // Keep dramatic slow-mo tension on monster animation & flickering light
  if (monster && typeof monster.animTime === 'number') {
    monster.animTime += dt * 0.35;
  }
  computeFlashlightMetrics(time, dt);
  updateCamera(dt);

  if (deathTimer >= DEATH_DURATION) {
    status = 'gameover';
    deathProgress = 1;
    shakeIntensity = 0;
    camera.shakeX = 0;
    camera.shakeY = 0;
    gameoverTimeEl.textContent = formatTime(elapsedTime);
    gameoverBatteriesEl.textContent = `${batteriesCollected} / ${map.batteries.length}`;
    setOverlaysForStatus(status);
  }
}

function updateTitlePreview(dt, time) {
  const baseAngle = map && map.playerSpawn && typeof map.playerSpawn.angle === 'number'
    ? map.playerSpawn.angle
    : 0;
  player.angle = baseAngle + Math.sin(time * 0.55) * 0.32;
  computeFlashlightMetrics(time, dt);
  flashlightPolygon = getFlashlightPolygon(
    map,
    player.x,
    player.y,
    player.angle,
    beamHalfAngle,
    beamRange,
    FLASHLIGHT_RAY_COUNT
  );
  updateCamera(dt);
}

function setBattery(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return battery;
  battery = clamp(num, 0, BATTERY_MAX);
  flashlightOn = battery > 0.01;
  computeFlashlightMetrics(simTime, 0);
  if (map && player) {
    flashlightPolygon = flashlightOn
      ? getFlashlightPolygon(
          map,
          player.x,
          player.y,
          player.angle,
          beamHalfAngle,
          beamRange,
          FLASHLIGHT_RAY_COUNT
        )
      : [];
  }
  updateHud();
  return battery;
}

function buildRenderState() {
  return {
    map,
    player,
    monster,
    flashlight: {
      on: flashlightOn && battery > 0.01,
      intensity: flashlightIntensity,
      batteryRatio: clamp(battery / BATTERY_MAX, 0, 1),
      halfAngle: beamHalfAngle,
      range: beamRange,
      flicker: flashlightFlicker,
      polygon: flashlightPolygon,
    },
    camera,
    proximity,
    status,
    deathProgress,
    pickupFlash,
  };
}

function tick(nowMs) {
  const rawDt = lastFrameTime ? (nowMs - lastFrameTime) / 1000 : 1 / 60;
  lastFrameTime = nowMs;
  const dt = Math.min(0.05, Math.max(0.001, rawDt));
  simTime += dt;

  if (status === 'title') {
    updateTitlePreview(dt, simTime);
  } else if (status === 'playing') {
    updatePlaying(dt, simTime);
  } else if (status === 'dying') {
    updateDying(dt, simTime);
  } else {
    updateCamera(dt);
  }

  audio.update(dt, {
    playing: status === 'playing',
    moving: Boolean(player && player.moving),
    sprinting: Boolean(player && player.sprinting),
    proximity: status === 'playing' || status === 'dying' ? proximity : 0,
    armReaching: (status === 'playing' || status === 'dying') && armReaching,
    flashlightLow: battery > 0 && battery <= FLASHLIGHT_LOW_THRESHOLD,
    flashlightOn: flashlightOn && battery > 0.01,
  });

  renderGame(renderer, buildRenderState(), simTime);
  requestAnimationFrame(tick);
}

// ==================== EVENT LISTENERS ====================
window.addEventListener('keydown', (e) => {
  const code = e.code || e.key;
  if (
    code === 'ArrowUp' ||
    code === 'ArrowDown' ||
    code === 'ArrowLeft' ||
    code === 'ArrowRight' ||
    code === 'Space'
  ) {
    if (status === 'playing') {
      e.preventDefault();
    }
  }

  const isRepeat = e.repeat;
  keysDown.add(code);
  if (e.key && e.key.length === 1) {
    keysDown.add(e.key.toLowerCase());
  }
  if (e.shiftKey) {
    keysDown.add('Shift');
  }

  if (isRepeat) return;

  if (code === 'KeyF' || e.key === 'f' || e.key === 'F') {
    toggleFlashlight();
  } else if (code === 'KeyM' || e.key === 'm' || e.key === 'M') {
    toggleMute();
  } else if (code === 'KeyR' || e.key === 'r' || e.key === 'R') {
    if (status === 'gameover' || status === 'victory') {
      restartGame();
    }
  } else if (code === 'Enter' && status === 'title') {
    startGame();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code || e.key;
  keysDown.delete(code);
  if (e.key && e.key.length === 1) {
    keysDown.delete(e.key.toLowerCase());
  }
  if (!e.shiftKey) {
    keysDown.delete('Shift');
    keysDown.delete('ShiftLeft');
    keysDown.delete('ShiftRight');
  }
});

window.addEventListener('blur', () => {
  keysDown.clear();
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse.screenX = e.clientX - rect.left;
  mouse.screenY = e.clientY - rect.top;
  mouse.moved = true;
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

canvas.addEventListener('mousedown', (e) => {
  if (e.button === 2 && status === 'playing') {
    e.preventDefault();
    toggleFlashlight();
  }
});

btnStartEl.addEventListener('click', startGame);
btnRetryEl.addEventListener('click', restartGame);
btnPlayAgainEl.addEventListener('click', restartGame);
muteBtnEl.addEventListener('click', toggleMute);

// ==================== READ-ONLY INSPECTION API ====================
Object.defineProperty(window, '__HORROR_GAME__', {
  configurable: false,
  enumerable: true,
  value: Object.freeze({
    get status() {
      return status;
    },
    get player() {
      return player
        ? {
            x: player.x,
            y: player.y,
            angle: player.angle,
            moving: player.moving,
            sprinting: player.sprinting,
          }
        : null;
    },
    get monster() {
      return monster
        ? {
            x: monster.x,
            y: monster.y,
            angle: monster.angle,
            state: monster.state,
            distanceToPlayer: monster.distanceToPlayer,
            killTriggered: Boolean(monster.killTriggered),
            armsCount: Array.isArray(monster.arms) ? monster.arms.length : 0,
          }
        : null;
    },
    get battery() {
      return battery;
    },
    get stamina() {
      return stamina;
    },
    get sprintExhausted() {
      return sprintExhausted;
    },
    get flashlightOn() {
      return flashlightOn && battery > 0.01;
    },
    get flashlightHalfAngle() {
      return beamHalfAngle;
    },
    get flashlightRange() {
      return beamRange;
    },
    get proximity() {
      return proximity;
    },
    get elapsedTime() {
      return elapsedTime;
    },
    get exitDoor() {
      return map && map.exitDoor ? { ...map.exitDoor } : null;
    },
    get batteriesRemaining() {
      return map && Array.isArray(map.batteries)
        ? map.batteries.filter((b) => !b.collected).length
        : 0;
    },
    get batteriesCollected() {
      return batteriesCollected;
    },
    get batteriesTotal() {
      return map && Array.isArray(map.batteries) ? map.batteries.length : 0;
    },
    get batteries() {
      return map && Array.isArray(map.batteries)
        ? map.batteries.map((b) => ({ id: b.id, x: b.x, y: b.y, collected: Boolean(b.collected) }))
        : [];
    },
    get arrowsCount() {
      return map && Array.isArray(map.arrows) ? map.arrows.length : 0;
    },
    get arrows() {
      return map && Array.isArray(map.arrows)
        ? map.arrows.map((a) => ({ x: a.x, y: a.y, angle: a.angle, size: a.size }))
        : [];
    },
    get mapSize() {
      return map
        ? {
            cols: map.cols,
            rows: map.rows,
            width: map.width,
            height: map.height,
            tileSize: map.tileSize,
          }
        : null;
    },
    startGame,
    restartGame,
    toggleFlashlight,
    toggleMute,
    setBattery,
  }),
});

// Boot
resetWorld();
setOverlaysForStatus(status);
syncMuteUI();
requestAnimationFrame(tick);
