import { LEVELS, TILE_TYPES, getLevelById } from './levels.js';
import { createGameEngine, TRAY_CAPACITY } from './engine.js';
import { createTileRenderer } from './renderer.js';
import { createAsmrAudio } from './audio.js';

const canvas = document.getElementById('game-canvas');

// HUD elements
const hudLevelTitle = document.getElementById('hud-level-title');
const hudDifficulty = document.getElementById('hud-difficulty');
const hudRemaining = document.getElementById('hud-remaining');
const hudScore = document.getElementById('hud-score');
const hudCombo = document.getElementById('hud-combo');
const hudComboText = document.getElementById('hud-combo-text');

const btnLevels = document.getElementById('btn-levels');
const btnMute = document.getElementById('btn-mute');
const muteIcon = document.getElementById('mute-icon');
const btnRestart = document.getElementById('btn-restart');

// Power-up buttons
const btnHint = document.getElementById('btn-hint');
const btnUndo = document.getElementById('btn-undo');
const btnShuffle = document.getElementById('btn-shuffle');
const hintCountEl = document.getElementById('hint-count');
const undoCountEl = document.getElementById('undo-count');
const shuffleCountEl = document.getElementById('shuffle-count');
const toastBanner = document.getElementById('toast-banner');

// Level Select modal
const modalLevels = document.getElementById('modal-levels');
const btnCloseLevels = document.getElementById('btn-close-levels');
const levelsGrid = document.getElementById('levels-grid');
const levelsTotalStars = document.getElementById('levels-total-stars');

// Victory modal
const modalVictory = document.getElementById('modal-victory');
const victoryLevelName = document.getElementById('victory-level-name');
const victoryStars = document.getElementById('victory-stars');
const victoryScore = document.getElementById('victory-score');
const victoryMoves = document.getElementById('victory-moves');
const victoryCombo = document.getElementById('victory-combo');
const btnNextLevel = document.getElementById('btn-next-level');
const btnVictoryReplay = document.getElementById('btn-victory-replay');
const btnVictoryLevels = document.getElementById('btn-victory-levels');

// Loss modal
const modalLoss = document.getElementById('modal-loss');
const btnLossUndo = document.getElementById('btn-loss-undo');
const btnLossRetry = document.getElementById('btn-loss-retry');
const btnLossLevels = document.getElementById('btn-loss-levels');

const engine = createGameEngine();
const renderer = createTileRenderer(canvas);
const audio = createAsmrAudio();

let sessionToken = 0;
let activeFlights = 0;
let pendingMatchFlight = false;
let endModalTimer = null;
let toastTimer = null;
let lastComboShown = 0;
let lastFrameTime = performance.now();

const DIFF_CLASS_MAP = {
  Kolay: 'diff-kolay',
  Orta: 'diff-orta',
  Zor: 'diff-zor',
  Usta: 'diff-usta',
};

function clearEndModalTimer() {
  if (endModalTimer !== null) {
    clearTimeout(endModalTimer);
    endModalTimer = null;
  }
}

function showToast(message, durationMs = 2000) {
  if (!toastBanner) return;
  toastBanner.textContent = message;
  toastBanner.hidden = false;
  if (toastTimer !== null) {
    clearTimeout(toastTimer);
  }
  toastTimer = setTimeout(() => {
    toastBanner.hidden = true;
    toastTimer = null;
  }, durationMs);
}

function hideAllModals() {
  modalLevels.hidden = true;
  modalVictory.hidden = true;
  modalLoss.hidden = true;
}

function isAnyModalOpen() {
  return !modalLevels.hidden || !modalVictory.hidden || !modalLoss.hidden;
}

function getDiffClass(difficulty) {
  return DIFF_CLASS_MAP[difficulty] || 'diff-kolay';
}

function updateMuteUi() {
  const muted = audio.isMuted();
  muteIcon.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', muted ? 'true' : 'false');
}

function updateHud() {
  const state = engine.getState();

  hudLevelTitle.textContent = `Bölüm ${state.levelId} • ${state.levelName}`;
  hudDifficulty.textContent = state.difficulty;
  hudDifficulty.className = `diff-pill ${getDiffClass(state.difficulty)}`;

  hudRemaining.textContent = String(state.boardCount);
  hudScore.textContent = String(state.score);

  if (state.combo >= 2) {
    hudComboText.textContent = `KOMBO x${state.combo}`;
    if (hudCombo.hidden || lastComboShown !== state.combo) {
      hudCombo.hidden = false;
      hudCombo.style.animation = 'none';
      // Force reflow so combo pop replays cleanly on increment
      void hudCombo.offsetWidth;
      hudCombo.style.animation = '';
    }
    lastComboShown = state.combo;
  } else {
    hudCombo.hidden = true;
    lastComboShown = 0;
  }

  hintCountEl.textContent = String(state.hintsLeft);
  undoCountEl.textContent = String(state.undosLeft);
  shuffleCountEl.textContent = String(state.shufflesLeft);

  const isPlaying = state.status === 'playing';
  const hasActiveHint = state.hintTileId !== null && state.hintTileId !== undefined;

  btnHint.classList.toggle('is-active-hint', isPlaying && hasActiveHint);
  btnHint.disabled = !isPlaying || (!hasActiveHint && state.hintsLeft <= 0) || state.boardCount === 0;
  btnUndo.disabled = !(isPlaying || state.status === 'lost') || state.undosLeft <= 0 || state.tray.length === 0;
  btnShuffle.disabled = !isPlaying || state.shufflesLeft <= 0 || state.boardCount <= 1;

  updateMuteUi();
}

function renderLevelSelectGrid() {
  const state = engine.getState();
  const progress = engine.getProgress();
  const unlockedLevel = progress?.unlockedLevel || 1;
  const savedLevels = progress?.levels || {};

  let totalStars = 0;
  for (const lvl of LEVELS) {
    totalStars += savedLevels[lvl.id]?.stars || 0;
  }
  levelsTotalStars.textContent = `★ ${totalStars} / ${LEVELS.length * 3}`;

  levelsGrid.innerHTML = '';

  for (const lvl of LEVELS) {
    const isUnlocked = lvl.id <= unlockedLevel;
    const isCurrent = lvl.id === state.levelId;
    const earnedStars = savedLevels[lvl.id]?.stars || 0;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'level-tile-btn';
    btn.setAttribute('role', 'listitem');
    btn.dataset.levelId = String(lvl.id);

    if (isCurrent) btn.classList.add('is-current');
    if (!isUnlocked) {
      btn.classList.add('is-locked');
      btn.disabled = true;
    }

    if (isCurrent) {
      const activeTag = document.createElement('span');
      activeTag.className = 'level-current-tag';
      activeTag.textContent = 'Aktif';
      btn.appendChild(activeTag);
    }

    const numEl = document.createElement('span');
    numEl.className = 'level-num';
    numEl.textContent = String(lvl.id);
    btn.appendChild(numEl);

    const nameEl = document.createElement('span');
    nameEl.className = 'level-card-name';
    nameEl.textContent = lvl.name;
    btn.appendChild(nameEl);

    const diffEl = document.createElement('span');
    diffEl.className = `diff-pill ${getDiffClass(lvl.difficulty)}`;
    diffEl.textContent = lvl.difficulty;
    btn.appendChild(diffEl);

    if (isUnlocked) {
      const starsRow = document.createElement('span');
      starsRow.className = 'level-stars-row';
      starsRow.setAttribute('aria-label', `${earnedStars} / 3 yıldız`);
      for (let i = 1; i <= 3; i += 1) {
        const starSpan = document.createElement('span');
        starSpan.className = i <= earnedStars ? 'star-on' : 'star-off';
        starSpan.textContent = i <= earnedStars ? '★' : '☆';
        starsRow.appendChild(starSpan);
      }
      btn.appendChild(starsRow);

      btn.addEventListener('click', () => {
        audio.unlock();
        audio.playTileTap();
        loadLevel(lvl.id);
        closeLevelModal();
      });
    } else {
      const lockEl = document.createElement('span');
      lockEl.className = 'level-lock-icon';
      lockEl.textContent = '🔒';
      lockEl.setAttribute('aria-label', 'Kilitli bölüm');
      btn.appendChild(lockEl);
    }

    levelsGrid.appendChild(btn);
  }
}

function openLevelModal() {
  audio.unlock();
  modalVictory.hidden = true;
  modalLoss.hidden = true;
  renderLevelSelectGrid();
  modalLevels.hidden = false;
}

function closeLevelModal() {
  modalLevels.hidden = true;
}

function openVictoryModal(state) {
  victoryLevelName.textContent = `Bölüm ${state.levelId} • ${state.levelName}`;
  victoryScore.textContent = String(state.score);
  victoryMoves.textContent = String(state.moves);
  victoryCombo.textContent = `x${Math.max(1, state.maxCombo || 1)}`;

  const earned = Math.max(1, Math.min(3, state.stars || 1));
  const slots = victoryStars.querySelectorAll('.star-slot');
  slots.forEach((slot) => {
    const idx = Number(slot.dataset.star);
    slot.classList.remove('earned');
    void slot.offsetWidth;
    if (idx <= earned) {
      slot.classList.add('earned');
    }
  });

  const isFinalLevel = state.levelId >= state.totalLevels;
  btnNextLevel.textContent = isFinalLevel ? 'Bölümler' : 'Sonraki Bölüm →';
  btnNextLevel.dataset.final = isFinalLevel ? 'true' : 'false';

  modalLevels.hidden = true;
  modalLoss.hidden = true;
  modalVictory.hidden = false;
}

function openLossModal(state) {
  const canRescue = state.undosLeft > 0 && state.tray.length > 0;
  btnLossUndo.hidden = !canRescue;
  if (canRescue) {
    btnLossUndo.textContent = `Geri Al ile Kurtar (${state.undosLeft})`;
  }

  modalLevels.hidden = true;
  modalVictory.hidden = true;
  modalLoss.hidden = false;
}

function checkEndState(matchResult) {
  const state = engine.getState();
  const status = matchResult?.status || state.status;

  if (status === 'won') {
    clearEndModalTimer();
    audio.playWin();
    renderer.spawnVictoryConfetti();
    const tokenAtWin = sessionToken;
    endModalTimer = setTimeout(() => {
      if (tokenAtWin !== sessionToken) return;
      openVictoryModal(engine.getState());
    }, 520);
    return;
  }

  if (status === 'lost' && activeFlights === 0 && !renderer.hasActiveFlights()) {
    clearEndModalTimer();
    audio.playLose();
    const tokenAtLoss = sessionToken;
    endModalTimer = setTimeout(() => {
      if (tokenAtLoss !== sessionToken) return;
      const latest = engine.getState();
      if (latest.status === 'lost') {
        openLossModal(latest);
      }
    }, 260);
  }
}

function loadLevel(levelId) {
  const targetLevel = getLevelById(levelId) || LEVELS[0];
  sessionToken += 1;
  activeFlights = 0;
  pendingMatchFlight = false;
  clearEndModalTimer();
  hideAllModals();
  renderer.setHoverTile(null);
  canvas.style.cursor = 'default';

  const state = engine.loadLevel(targetLevel.id);
  renderer.resize();
  updateHud();
  return state;
}

function handlePickTile(tileId) {
  const state = engine.getState();
  if (state.status !== 'playing') {
    return { ok: false, reason: 'not_playing' };
  }

  if (pendingMatchFlight || state.tray.length >= TRAY_CAPACITY) {
    return { ok: false, reason: 'tray_busy' };
  }

  const res = engine.pickTile(tileId);
  if (!res || !res.ok) {
    if (res?.reason === 'blocked') {
      audio.playBlocked();
    }
    return res || { ok: false, reason: 'invalid' };
  }

  audio.playTileTap();
  renderer.setHoverTile(null);

  const tokenAtPick = sessionToken;
  const pickedTileId = res.tile.id;
  activeFlights += 1;
  if (res.willMatch) {
    pendingMatchFlight = true;
  }

  updateHud();

  renderer.spawnFlyAnimation(res.tile, res.trayIndex, () => {
    if (tokenAtPick !== sessionToken) return;

    activeFlights = Math.max(0, activeFlights - 1);
    if (res.willMatch) {
      pendingMatchFlight = false;
    }

    const currentState = engine.getState();
    const currentTile = currentState.tiles.find((t) => t.id === pickedTileId);
    if (!currentTile || currentTile.state !== 'tray') {
      updateHud();
      return;
    }

    audio.playTileLand();

    const matchResult = engine.resolveMatches();
    if (matchResult && matchResult.matched) {
      audio.playMatch(matchResult.combo);
      renderer.spawnMatchBurst(
        matchResult.matchedIndices,
        matchResult.tileType,
        matchResult.points,
        matchResult.combo
      );
    }

    checkEndState(matchResult);
    updateHud();
  });

  return res;
}

function handleUseHint({ allowAutoPick = true } = {}) {
  audio.unlock();
  const state = engine.getState();
  if (state.status !== 'playing') {
    return { ok: false, reason: 'not_playing' };
  }

  if (allowAutoPick && state.hintTileId !== null && state.hintTileId !== undefined) {
    const hinted = state.tiles.find(
      (t) => t.id === state.hintTileId && t.state === 'board' && !t.blocked
    );
    if (hinted && state.tray.length < TRAY_CAPACITY && !pendingMatchFlight) {
      return handlePickTile(hinted.id);
    }
  }

  const res = engine.useHint();
  if (res && res.ok) {
    audio.playHint();
    const tile = engine.getState().tiles.find((t) => t.id === res.tileId);
    const symbolName = tile && TILE_TYPES[tile.type] ? TILE_TYPES[tile.type].name : 'Taş';
    showToast(`İpucu: ${symbolName} vurgulandı! Tekrar basarak seçebilirsin.`);
  } else {
    audio.playBlocked();
    if (state.hintsLeft <= 0) {
      showToast('Bu bölümde ipucu hakkın kalmadı.');
    }
  }
  updateHud();
  return res;
}

function handleUndo() {
  audio.unlock();
  clearEndModalTimer();
  const res = engine.undo();
  if (res && res.ok) {
    audio.playUndo();
    modalLoss.hidden = true;
    pendingMatchFlight = false;
    showToast('Son hamle geri alındı.');
  } else {
    audio.playBlocked();
    const state = engine.getState();
    if (state.undosLeft <= 0) {
      showToast('Geri alma hakkın kalmadı.');
    } else {
      showToast('Tepside geri alınacak taş yok.');
    }
  }
  updateHud();
  return res;
}

function handleShuffle() {
  audio.unlock();
  const state = engine.getState();
  if (state.status !== 'playing') {
    return { ok: false, reason: 'not_playing' };
  }
  const res = engine.shuffle();
  if (res && res.ok) {
    renderer.spawnShuffleAnimation();
    audio.playShuffle();
    showToast('Taşlar karıştırıldı!');
  } else {
    audio.playBlocked();
    if (state.shufflesLeft <= 0) {
      showToast('Karıştırma hakkın kalmadı.');
    }
  }
  updateHud();
  return res;
}

function toggleMute() {
  audio.unlock();
  audio.setMuted(!audio.isMuted());
  updateMuteUi();
  showToast(audio.isMuted() ? 'ASMR sesleri kapatıldı.' : 'ASMR sesleri açıldı.');
}

// =========================================================
// POINTER & KEYBOARD INPUT
// =========================================================
function handlePointerMove(event) {
  if (isAnyModalOpen()) {
    renderer.setHoverTile(null);
    canvas.style.cursor = 'default';
    return;
  }

  const state = engine.getState();
  if (state.status !== 'playing') {
    renderer.setHoverTile(null);
    canvas.style.cursor = 'default';
    return;
  }

  const hit = renderer.hitTestTile(event.clientX, event.clientY, state);
  if (hit && !hit.blocked && state.tray.length < TRAY_CAPACITY) {
    renderer.setHoverTile(hit.id);
    canvas.style.cursor = 'pointer';
  } else {
    renderer.setHoverTile(null);
    canvas.style.cursor = 'default';
  }
}

function handlePointerDown(event) {
  audio.unlock();

  if (event.button !== undefined && event.button !== 0) return;
  if (isAnyModalOpen()) return;

  const state = engine.getState();
  if (state.status !== 'playing') return;

  const hit = renderer.hitTestTile(event.clientX, event.clientY, state);
  if (!hit) return;

  if (hit.blocked) {
    audio.playBlocked();
    return;
  }

  handlePickTile(hit.id);
}

canvas.addEventListener('pointermove', handlePointerMove);
canvas.addEventListener('pointerdown', handlePointerDown);
canvas.addEventListener('pointerleave', () => {
  renderer.setHoverTile(null);
  canvas.style.cursor = 'default';
});

// Unlock audio on first general interaction as well
window.addEventListener('pointerdown', () => audio.unlock(), { passive: true });

// Header & Power-up button bindings
btnLevels.addEventListener('click', () => openLevelModal());
btnCloseLevels.addEventListener('click', () => closeLevelModal());
btnMute.addEventListener('click', () => toggleMute());
btnRestart.addEventListener('click', () => {
  audio.unlock();
  audio.playUndo();
  loadLevel(engine.getState().levelId);
  showToast('Bölüm yeniden başlatıldı.');
});

btnHint.addEventListener('click', () => handleUseHint({ allowAutoPick: true }));
btnUndo.addEventListener('click', () => handleUndo());
btnShuffle.addEventListener('click', () => handleShuffle());

// Victory modal bindings
btnNextLevel.addEventListener('click', () => {
  audio.unlock();
  const state = engine.getState();
  if (state.levelId >= state.totalLevels) {
    openLevelModal();
  } else {
    loadLevel(state.levelId + 1);
  }
});

btnVictoryReplay.addEventListener('click', () => {
  audio.unlock();
  loadLevel(engine.getState().levelId);
});

btnVictoryLevels.addEventListener('click', () => openLevelModal());

// Loss modal bindings
btnLossUndo.addEventListener('click', () => handleUndo());
btnLossRetry.addEventListener('click', () => {
  audio.unlock();
  loadLevel(engine.getState().levelId);
});
btnLossLevels.addEventListener('click', () => openLevelModal());

// Backdrop click closes Level Select modal
modalLevels.addEventListener('click', (event) => {
  if (event.target === modalLevels) {
    closeLevelModal();
  }
});

// Keyboard shortcuts: H Hint, Z Undo, S Shuffle, R Restart, L Level Select, M Mute, Esc Close Level Modal
window.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const tag = event.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;

  const key = event.key.toLowerCase();
  if (key === 'escape') {
    if (!modalLevels.hidden) closeLevelModal();
    return;
  }

  if (key === 'l') {
    event.preventDefault();
    if (modalLevels.hidden) {
      openLevelModal();
    } else {
      closeLevelModal();
    }
    return;
  }

  if (key === 'm') {
    event.preventDefault();
    toggleMute();
    return;
  }

  if (key === 'r') {
    event.preventDefault();
    audio.unlock();
    loadLevel(engine.getState().levelId);
    return;
  }

  if (!modalLevels.hidden || !modalVictory.hidden) return;

  if (key === 'z') {
    event.preventDefault();
    handleUndo();
  } else if (key === 'h') {
    event.preventDefault();
    handleUseHint({ allowAutoPick: true });
  } else if (key === 's') {
    event.preventDefault();
    handleShuffle();
  }
});

// Responsive resize handling
window.addEventListener('resize', () => {
  renderer.resize();
});

// =========================================================
// ANIMATION LOOP
// =========================================================
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
  lastFrameTime = now;

  renderer.render(engine.getState(), dt, now / 1000);
  requestAnimationFrame(frame);
}

// =========================================================
// VERIFICATION HOOK (window.__TILE_GAME__)
// =========================================================
window.__TILE_GAME__ = {
  getState: () => engine.getState(),
  getOpenTiles: () => engine.getOpenTiles(),
  pickTile: (id) => handlePickTile(id),
  useHint: () => handleUseHint({ allowAutoPick: false }),
  undo: () => handleUndo(),
  shuffle: () => handleShuffle(),
  loadLevel: (id) => loadLevel(id),
  openLevelModal: () => openLevelModal(),
  closeLevelModal: () => closeLevelModal(),
};

// =========================================================
// BOOTSTRAP
// =========================================================
const initialProgress = engine.getProgress();
const startLevelId = Math.max(
  1,
  Math.min(LEVELS.length, initialProgress?.unlockedLevel || 1)
);
loadLevel(startLevelId);
requestAnimationFrame(frame);
