import { MAX_HEARTS, ROLL_COOLDOWN, STRIKE_CHARGE_MAX, PHASES } from './constants.js';
import { createArenaEngine } from './engine.js';
import { createRetroAudio } from './audio.js';
import { createArenaRenderer } from './renderer.js';

const canvas = document.getElementById('game-canvas');

// Top HUD elements
const heartsPanel = document.getElementById('hearts-panel');
const heartNodes = Array.from(document.querySelectorAll('#hearts-row .pixel-heart'));
const heartsCountEl = document.getElementById('hearts-count');

const bossNameEl = document.getElementById('boss-name');
const phasePillEl = document.getElementById('phase-pill');
const bossHpWrap = document.getElementById('boss-hp-wrap');
const bossHpTrack = document.getElementById('boss-hp-track');
const bossHpTrail = document.getElementById('boss-hp-trail');
const bossHpFill = document.getElementById('boss-hp-fill');
const bossHpText = document.getElementById('boss-hp-text');

const endlessTimerWrap = document.getElementById('endless-timer-wrap');
const endlessTimeVal = document.getElementById('endless-time-val');
const endlessTempoVal = document.getElementById('endless-tempo-val');

const hudScoreEl = document.getElementById('hud-score');
const grazePillEl = document.getElementById('graze-pill');
const hudGrazeText = document.getElementById('hud-graze-text');
const hudBestEl = document.getElementById('hud-best');
const muteBtn = document.getElementById('mute-btn');
const muteIcon = document.getElementById('mute-icon');

// Bottom bar elements
const strikePanel = document.getElementById('strike-panel');
const strikeLabel = document.getElementById('strike-label');
const strikePct = document.getElementById('strike-pct');
const strikeFill = document.getElementById('strike-fill');

const rollPanel = document.getElementById('roll-panel');
const rollStatus = document.getElementById('roll-status');
const rollFill = document.getElementById('roll-fill');

// Overlays
const overlayTitle = document.getElementById('overlay-title');
const titleRecordBar = document.getElementById('title-record-bar');
const btnStartBoss = document.getElementById('btn-start-boss');
const btnStartEndless = document.getElementById('btn-start-endless');

const overlayVictory = document.getElementById('overlay-victory');
const vicRecordBadge = document.getElementById('vic-record-badge');
const vicScoreEl = document.getElementById('vic-score');
const vicTimeEl = document.getElementById('vic-time');
const vicGrazeEl = document.getElementById('vic-graze');
const vicComboEl = document.getElementById('vic-combo');
const btnVicEndless = document.getElementById('btn-vic-endless');
const btnVicRetry = document.getElementById('btn-vic-retry');

const overlayGameOver = document.getElementById('overlay-gameover');
const goPhaseEl = document.getElementById('go-phase');
const goScoreEl = document.getElementById('go-score');
const goTimeEl = document.getElementById('go-time');
const goGrazeEl = document.getElementById('go-graze');
const btnGoRetry = document.getElementById('btn-go-retry');

// Core modules
const engine = createArenaEngine();
const audio = createRetroAudio();
const renderer = createArenaRenderer(canvas);

// Input & transition tracking
const pressedKeys = new Set();
let audioUnlocked = false;
let prevStatus = 'title';
let prevPhase = 1;
let prevHp = MAX_HEARTS;
let prevGrazeCount = 0;
let bestScoreBeforeRun = 0;
let lastFrameTime = performance.now();

function formatTime(sec) {
  const clamped = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const mins = Math.floor(clamped / 60);
  const rem = clamped - mins * 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
}

function getMoveVector() {
  let mx = 0;
  let my = 0;
  if (pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft')) mx -= 1;
  if (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight')) mx += 1;
  if (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp')) my -= 1;
  if (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown')) my += 1;
  if (mx !== 0 && my !== 0) {
    const inv = 1 / Math.SQRT2;
    mx *= inv;
    my *= inv;
  }
  return { mx, my };
}

function unlockAudioOnce() {
  if (audioUnlocked) return;
  audioUnlocked = true;
  audio.unlock();
}

function updateMuteUi() {
  const muted = audio.isMuted();
  muteIcon.textContent = muted ? '🔇' : '🔊';
  muteBtn.classList.toggle('is-muted', muted);
  muteBtn.setAttribute('aria-pressed', String(muted));
  muteBtn.setAttribute('aria-label', muted ? 'Ses Kapalı' : 'Ses Açık');
}

function setMuted(muted) {
  audio.setMuted(Boolean(muted));
  updateMuteUi();
}

function renderTitleRecords() {
  const save = engine.getState().save || {};
  const parts = [];
  if (save.bossDefeated) parts.push('👑 Boss Yenildi');
  if (save.bestScore > 0) parts.push(`🏆 Rekor: ${Math.floor(save.bestScore)}`);
  if (save.bestGraze > 0) parts.push(`⚡ En İyi Graze: ${Math.floor(save.bestGraze)}`);
  if (save.bestEndlessTime > 0) parts.push(`∞ Sonsuz: ${formatTime(save.bestEndlessTime)}`);

  if (parts.length > 0) {
    titleRecordBar.textContent = parts.join('  •  ');
    titleRecordBar.classList.remove('hidden');
  } else {
    titleRecordBar.classList.add('hidden');
  }
}

function triggerClassRestart(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

function syncHearts(hp, maxHp) {
  const safeMax = Math.max(1, maxHp || MAX_HEARTS);
  const safeHp = Math.max(0, Math.min(safeMax, Math.ceil(hp)));

  heartNodes.forEach((node, idx) => {
    const filled = idx < safeHp;
    const wasFull = node.classList.contains('is-full');
    node.classList.toggle('is-full', filled);
    node.classList.toggle('is-empty', !filled);
    if (wasFull && !filled) {
      triggerClassRestart(node, 'heart-lost');
    }
  });

  if (safeHp < prevHp) {
    triggerClassRestart(heartsPanel, 'is-hurt');
  }
  heartsPanel.classList.toggle('is-low', safeHp === 1);
  heartsCountEl.textContent = `${safeHp}/${safeMax}`;
  prevHp = safeHp;
}

function syncOverlays(state) {
  overlayTitle.classList.toggle('hidden', state.status !== 'title');
  overlayVictory.classList.toggle('hidden', state.status !== 'victory');
  overlayGameOver.classList.toggle('hidden', state.status !== 'gameover');

  if (state.status === 'title') {
    renderTitleRecords();
  } else if (state.status === 'victory') {
    const score = Math.floor(state.score || 0);
    vicScoreEl.textContent = String(score);
    vicTimeEl.textContent = formatTime(state.elapsed);
    vicGrazeEl.textContent = String(state.grazeCount || 0);
    vicComboEl.textContent = `x${state.maxGrazeCombo || 0}`;
    const isNewRecord = Boolean(state.newRecord) || (score > 0 && score > bestScoreBeforeRun);
    vicRecordBadge.classList.toggle('hidden', !isNewRecord);
  } else if (state.status === 'gameover') {
    const score = Math.floor(state.score || 0);
    goPhaseEl.textContent = state.mode === 'endless' ? 'SONSUZ MOD' : `FAZ ${state.phase} / ${PHASES.length}`;
    goScoreEl.textContent = String(score);
    goTimeEl.textContent = formatTime(state.elapsed);
    goGrazeEl.textContent = String(state.grazeCount || 0);
  }
}

function syncHud() {
  const state = engine.getState();
  const isEndless = state.mode === 'endless';
  const totalPhases = PHASES.length || 3;

  // Top-Left Hearts
  syncHearts(state.player.hp, state.player.maxHp);

  // Top-Center Boss / Endless
  if (isEndless) {
    bossNameEl.textContent = 'GÖLGE HÜKÜMDAR';
    phasePillEl.textContent = '∞ SONSUZ MOD';
    phasePillEl.className = 'phase-pill phase-endless';
    bossHpWrap.classList.add('hidden');
    endlessTimerWrap.classList.remove('hidden');
    endlessTimeVal.textContent = formatTime(state.elapsed);
    const tempo = Math.min(1.8, 1 + (state.elapsed || 0) / 75);
    endlessTempoVal.textContent = `HIZ ${tempo.toFixed(1)}x`;
  } else {
    const maxHp = Math.max(1, state.bossMaxHp || 120);
    const curHp = Math.max(0, Math.ceil(state.bossHp || 0));
    const pct = Math.max(0, Math.min(100, (curHp / maxHp) * 100));

    bossNameEl.textContent = 'GÖLGE HÜKÜMDAR';
    phasePillEl.textContent = `FAZ ${state.phase} / ${totalPhases}`;
    phasePillEl.className = `phase-pill phase-${state.phase}`;
    bossHpWrap.classList.remove('hidden');
    endlessTimerWrap.classList.add('hidden');

    bossHpFill.style.width = `${pct}%`;
    bossHpFill.className = `boss-hp-fill phase-${state.phase}`;
    bossHpTrail.style.width = `${pct}%`;
    bossHpTrack.setAttribute('aria-valuemax', String(maxHp));
    bossHpTrack.setAttribute('aria-valuenow', String(curHp));
    bossHpText.textContent = `${curHp} / ${maxHp}`;
  }

  // Top-Right Score, Graze, Best
  const score = Math.floor(state.score || 0);
  const best = Math.max(score, Math.floor(state.save?.bestScore || 0));
  hudScoreEl.textContent = String(score);
  hudBestEl.textContent = String(best);

  const combo = state.grazeCombo || 0;
  hudGrazeText.textContent = `⚡ GRAZE x${combo}`;
  grazePillEl.classList.toggle('is-active', combo > 0);
  if ((state.grazeCount || 0) > prevGrazeCount) {
    triggerClassRestart(grazePillEl, 'graze-pop');
  }
  prevGrazeCount = state.grazeCount || 0;

  // Bottom [SALDIRI] bar
  if (isEndless) {
    strikePanel.classList.remove('is-ready', 'is-striking');
    strikePanel.classList.add('is-endless');
    strikeLabel.textContent = '∞ GRAZE ENERJİSİ';
    const endlessPct = Math.min(100, combo * 10);
    strikePct.textContent = `${state.grazeCount || 0} GRAZE`;
    strikeFill.style.width = `${endlessPct}%`;
  } else {
    strikePanel.classList.remove('is-endless');
    const charge = Math.max(0, Math.min(STRIKE_CHARGE_MAX, state.strikeCharge || 0));
    const chargePct = Math.round((charge / STRIKE_CHARGE_MAX) * 100);
    const isStriking = state.status === 'strike';
    const isReady = isStriking || chargePct >= 100;

    strikePanel.classList.toggle('is-ready', isReady);
    strikePanel.classList.toggle('is-striking', isStriking);
    strikeLabel.textContent = isStriking ? '⚔ [SALDIRI] VUR!' : '⚔ [SALDIRI]';
    strikePct.textContent = isStriking ? 'SPACE / TIKLA' : `${chargePct}%`;
    strikeFill.style.width = `${isStriking ? 100 : chargePct}%`;
  }

  // Bottom TAKLA bar
  const cd = Math.max(0, state.player.rollCooldown || 0);
  const rolling = Boolean(state.player.rolling);
  rollPanel.classList.toggle('is-rolling', rolling);
  rollPanel.classList.toggle('is-ready', !rolling && cd <= 0.001);

  if (rolling) {
    rollStatus.textContent = 'TAKLA!';
    rollFill.style.width = '100%';
  } else if (cd <= 0.001) {
    rollStatus.textContent = 'HAZIR [SPACE]';
    rollFill.style.width = '100%';
  } else {
    const readyFrac = Math.max(0, Math.min(1, 1 - cd / ROLL_COOLDOWN));
    rollStatus.textContent = `${cd.toFixed(1)}s`;
    rollFill.style.width = `${Math.round(readyFrac * 100)}%`;
  }
}

function handleStateTransitions(state) {
  if (state.phase !== prevPhase && (state.status === 'playing' || state.status === 'phase_transition')) {
    audio.playPhaseChange();
    audio.setMusicPhase(state.phase);
    prevPhase = state.phase;
  }

  if (state.status !== prevStatus) {
    if (state.status === 'victory') {
      audio.stopMusic();
      audio.playVictory();
    } else if (state.status === 'gameover') {
      audio.stopMusic();
      audio.playGameOver();
    } else if (state.status === 'title') {
      audio.stopMusic();
    }
    prevStatus = state.status;
    syncOverlays(state);
  }
}

const audioEvents = {
  onWarnBeep: () => audio.playWarnBeep(),
  onLaserFire: () => audio.playLaserFire(),
  onBulletShot: () => audio.playBulletShot(),
  onSlamImpact: () => audio.playSlamImpact(),
  onRoll: () => audio.playRoll(),
  onGraze: (combo) => audio.playGraze(combo),
  onHurt: () => audio.playHurt(),
  onStrikeReady: () => audio.playStrikeReady(),
  onSlash: (isCrit) => audio.playSlash(isCrit),
  onPhaseChange: () => {},
  onVictory: () => {},
  onGameOver: () => {},
};

function startRun(mode = 'boss') {
  unlockAudioOnce();
  audio.playMenuClick();
  const safeMode = mode === 'endless' ? 'endless' : 'boss';
  bestScoreBeforeRun = Math.floor(engine.getState().save?.bestScore || 0);
  pressedKeys.clear();

  engine.startGame(safeMode);
  const state = engine.getState();
  prevStatus = state.status;
  prevPhase = state.phase;
  prevHp = state.player.hp;
  prevGrazeCount = 0;

  audio.startMusic(state.phase || 1);
  syncOverlays(state);
  syncHud();
  renderer.render(state, performance.now() / 1000);
}

function performRoll(dx, dy) {
  const state = engine.getState();
  if (state.status !== 'playing') return false;
  let mx = dx;
  let my = dy;
  if (mx === undefined || my === undefined) {
    const vec = getMoveVector();
    mx = vec.mx;
    my = vec.my;
  }
  const triggered = engine.triggerRoll(mx, my);
  if (triggered) {
    audio.playRoll();
    syncHud();
  }
  return triggered;
}

function performStrikeHit() {
  const state = engine.getState();
  if (state.status !== 'strike') return { ok: false };
  const result = engine.triggerStrikeInput();
  if (result && result.ok) {
    audio.playSlash(result.rating === 'KRİTİK!');
    syncHud();
    renderer.render(engine.getState(), performance.now() / 1000);
  }
  return result;
}

// ==================== EVENT LISTENERS ====================
window.addEventListener('pointerdown', unlockAudioOnce, { passive: true });
window.addEventListener('keydown', (e) => {
  unlockAudioOnce();

  if (
    e.code === 'Space' ||
    e.code === 'ArrowUp' ||
    e.code === 'ArrowDown' ||
    e.code === 'ArrowLeft' ||
    e.code === 'ArrowRight'
  ) {
    e.preventDefault();
  }

  pressedKeys.add(e.code);

  if (e.repeat) return;

  if (e.code === 'KeyM') {
    setMuted(!audio.isMuted());
    return;
  }

  const state = engine.getState();

  if (e.code === 'KeyR' && (state.status === 'victory' || state.status === 'gameover')) {
    startRun(state.mode);
    return;
  }

  if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    if (state.status === 'playing') {
      performRoll();
    } else if (state.status === 'strike') {
      performStrikeHit();
    }
  }
});

window.addEventListener('keyup', (e) => {
  pressedKeys.delete(e.code);
});

window.addEventListener('blur', () => {
  pressedKeys.clear();
});

window.addEventListener('resize', () => {
  renderer.resize();
  renderer.render(engine.getState(), performance.now() / 1000);
});

canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  unlockAudioOnce();
  if (engine.getState().status === 'strike') {
    performStrikeHit();
  }
});

strikePanel.addEventListener('click', () => {
  unlockAudioOnce();
  if (engine.getState().status === 'strike') {
    performStrikeHit();
  }
});

muteBtn.addEventListener('click', () => {
  unlockAudioOnce();
  setMuted(!audio.isMuted());
});

btnStartBoss.addEventListener('click', () => startRun('boss'));
btnStartEndless.addEventListener('click', () => startRun('endless'));
btnVicEndless.addEventListener('click', () => startRun('endless'));
btnVicRetry.addEventListener('click', () => startRun('boss'));
btnGoRetry.addEventListener('click', () => startRun(engine.getState().mode || 'boss'));

// ==================== MAIN GAME LOOP ====================
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastFrameTime) / 1000));
  lastFrameTime = now;

  const { mx, my } = getMoveVector();
  engine.step(dt, { moveX: mx, moveY: my, rollPressed: false, strikePressed: false }, audioEvents);

  const state = engine.getState();
  handleStateTransitions(state);
  syncHud();
  renderer.render(state, now / 1000);

  requestAnimationFrame(frame);
}

// ==================== VERIFICATION HOOK ====================
window.__ARENA_GAME__ = {
  getState: () => engine.getState(),
  startMode: (mode = 'boss') => {
    startRun(mode);
    return engine.getState();
  },
  setPhase: (p) => {
    engine.setPhase(p);
    const state = engine.getState();
    prevPhase = state.phase;
    audio.setMusicPhase(state.phase);
    handleStateTransitions(state);
    syncHud();
    renderer.render(state, performance.now() / 1000);
    return state;
  },
  triggerRoll: (dx, dy) => {
    const ok = performRoll(dx, dy);
    renderer.render(engine.getState(), performance.now() / 1000);
    return ok;
  },
  forceStartStrike: () => {
    engine.forceStartStrike();
    const state = engine.getState();
    audio.playStrikeReady();
    handleStateTransitions(state);
    syncHud();
    renderer.render(state, performance.now() / 1000);
    return state;
  },
  performStrikeHit: () => performStrikeHit(),
  applyDebugDamage: () => {
    engine.applyDebugDamage();
    const state = engine.getState();
    audio.playHurt();
    handleStateTransitions(state);
    syncHud();
    renderer.render(state, performance.now() / 1000);
    return state;
  },
  forceVictory: () => {
    engine.forceVictory();
    const state = engine.getState();
    handleStateTransitions(state);
    syncHud();
    renderer.render(state, performance.now() / 1000);
    return state;
  },
  setMuted: (b) => {
    setMuted(b);
    return audio.isMuted();
  },
};

// ==================== INITIALIZE ====================
renderer.resize();
updateMuteUi();
renderTitleRecords();
syncOverlays(engine.getState());
syncHud();
renderer.render(engine.getState(), performance.now() / 1000);
requestAnimationFrame(frame);
