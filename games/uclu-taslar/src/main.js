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
const btnHudMedal = document.getElementById('btn-hud-medal');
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
const btnLevelsMedal = document.getElementById('btn-levels-medal');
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

// Grand Finale Medal modal (#medalModal)
const medalModal = document.getElementById('medalModal');
const medalShowcase = document.getElementById('medal-showcase');
const medalTotalStars = document.getElementById('medal-total-stars');
const medalFinalScore = document.getElementById('medal-final-score');
const medalBestCombo = document.getElementById('medal-best-combo');
const btnCloseMedal = document.getElementById('btn-close-medal');
const btnMedalCelebrate = document.getElementById('btn-medal-celebrate');
const btnMedalLevels = document.getElementById('btn-medal-levels');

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
  Efsane: 'diff-efsane',
};

function clearEndModalTimer() {
  if (endModalTimer !== null) {
    clearTimeout(endModalTimer);
    endModalTimer = null;
  }
}

function showToast(message, durationMs = 2200, tone = 'default') {
  if (!toastBanner) return;
  toastBanner.textContent = message;
  toastBanner.className = 'toast-banner';
  if (tone === 'ice') toastBanner.classList.add('toast-ice');
  else if (tone === 'gold') toastBanner.classList.add('toast-gold');
  else if (tone === 'warn') toastBanner.classList.add('toast-warn');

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
  if (medalModal) medalModal.hidden = true;
}

function isAnyModalOpen() {
  return (
    !modalLevels.hidden ||
    !modalVictory.hidden ||
    !modalLoss.hidden ||
    Boolean(medalModal && !medalModal.hidden)
  );
}

function getDiffClass(difficulty) {
  return DIFF_CLASS_MAP[difficulty] || 'diff-kolay';
}

function computeTotalStars(progress) {
  const savedLevels = progress?.levels || {};
  let totalStars = 0;
  for (const lvl of LEVELS) {
    totalStars += savedLevels[lvl.id]?.stars || 0;
  }
  return totalStars;
}

function updateMuteUi() {
  const muted = audio.isMuted();
  muteIcon.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', muted ? 'true' : 'false');
}

function updateHud() {
  const state = engine.getState();
  const progress = state.progress || engine.getProgress();
  const medalEarned = Boolean(progress?.medalEarned);

  hudLevelTitle.textContent = `Bölüm ${state.levelId} • ${state.levelName}`;
  hudDifficulty.textContent = state.difficulty;
  hudDifficulty.className = `diff-pill ${getDiffClass(state.difficulty)}`;

  hudRemaining.textContent = String(state.boardCount);
  hudScore.textContent = String(state.score);

  if (btnHudMedal) {
    btnHudMedal.hidden = !medalEarned;
  }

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
  const medalEarned = Boolean(progress?.medalEarned);

  const totalStars = computeTotalStars(progress);
  levelsTotalStars.textContent = `★ ${totalStars} / ${LEVELS.length * 3}`;

  if (btnLevelsMedal) {
    btnLevelsMedal.hidden = !medalEarned;
  }

  levelsGrid.innerHTML = '';

  for (const lvl of LEVELS) {
    const isUnlocked = lvl.id <= unlockedLevel;
    const isCurrent = lvl.id === state.levelId;
    const isFinale = lvl.id === LEVELS.length || lvl.difficulty === 'Efsane';
    const earnedStars = savedLevels[lvl.id]?.stars || 0;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'level-tile-btn';
    btn.setAttribute('role', 'listitem');
    btn.dataset.levelId = String(lvl.id);

    if (isCurrent) btn.classList.add('is-current');
    if (isFinale) btn.classList.add('is-finale');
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
  if (medalModal) medalModal.hidden = true;
  renderLevelSelectGrid();
  modalLevels.hidden = false;
}

function closeLevelModal() {
  modalLevels.hidden = true;
}

function triggerMedalPopAnimation() {
  if (!medalShowcase) return;
  medalShowcase.classList.remove('is-celebrating');
  void medalShowcase.offsetWidth;
  medalShowcase.classList.add('is-celebrating');
}

function openMedalModal({ celebrate = true, finalScore = null, bestCombo = null } = {}) {
  if (!medalModal) return;
  const state = engine.getState();
  const progress = engine.getProgress();
  const totalStars = computeTotalStars(progress);
  const finalLevelRecord = progress?.levels?.[LEVELS.length];

  const resolvedScore =
    typeof finalScore === 'number' && Number.isFinite(finalScore)
      ? finalScore
      : state.levelId === LEVELS.length && state.score > 0
        ? state.score
        : finalLevelRecord?.bestScore || state.score || 0;

  const resolvedCombo =
    typeof bestCombo === 'number' && Number.isFinite(bestCombo)
      ? Math.max(1, bestCombo)
      : Math.max(1, state.maxCombo || 1);

  if (medalTotalStars) {
    medalTotalStars.textContent = `★ ${totalStars} / ${LEVELS.length * 3}`;
  }
  if (medalFinalScore) {
    medalFinalScore.textContent = String(resolvedScore);
  }
  if (medalBestCombo) {
    medalBestCombo.textContent = `x${resolvedCombo}`;
  }

  modalLevels.hidden = true;
  modalVictory.hidden = true;
  modalLoss.hidden = true;
  medalModal.hidden = false;

  triggerMedalPopAnimation();

  if (celebrate) {
    renderer.spawnGrandMedalCelebration();
    audio.playGrandMedalFanfare();
  }
}

function closeMedalModal() {
  if (medalModal) medalModal.hidden = true;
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
  if (medalModal) medalModal.hidden = true;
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
  if (medalModal) medalModal.hidden = true;
  modalLoss.hidden = false;
}

function checkEndState(matchResult) {
  const state = engine.getState();
  const status = matchResult?.status || state.status;

  if (status === 'won') {
    clearEndModalTimer();
    const isGrandFinale = Boolean(
      matchResult?.isFinalLevel ||
        matchResult?.justEarnedMedal ||
        state.levelId >= state.totalLevels
    );

    if (isGrandFinale) {
      audio.playGrandMedalFanfare();
      renderer.spawnGrandMedalCelebration();
      const tokenAtWin = sessionToken;
      endModalTimer = setTimeout(() => {
        if (tokenAtWin !== sessionToken) return;
        const latest = engine.getState();
        updateHud();
        openMedalModal({
          celebrate: false,
          finalScore: latest.score,
          bestCombo: latest.maxCombo,
        });
      }, 560);
      return;
    }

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

  // Provide tactile frozen / blocked feedback even if tray is currently busy
  const targetTile = state.tiles.find((t) => t.id === tileId && t.state === 'board');
  if (targetTile) {
    if ((targetTile.iceHits || 0) > 0) {
      audio.playIceTap();
      showToast('❄️ Buzlu taş! Eşleştirme yaparak buzu kır.', 2300, 'ice');
      return { ok: false, reason: 'frozen', tile: targetTile };
    }
    if (targetTile.blocked) {
      audio.playBlocked();
      if (targetTile.blockedReason === 'middle') {
        showToast('Ortadaki taş kilitli — önce sol veya sağını aç!', 2300, 'warn');
      }
      return {
        ok: false,
        reason: 'blocked',
        blockedReason: targetTile.blockedReason,
        tile: targetTile,
      };
    }
  }

  if (pendingMatchFlight || state.tray.length >= TRAY_CAPACITY) {
    return { ok: false, reason: 'tray_busy' };
  }

  const res = engine.pickTile(tileId);
  if (!res || !res.ok) {
    if (res?.reason === 'frozen') {
      audio.playIceTap();
      showToast('❄️ Buzlu taş! Eşleştirme yaparak buzu kır.', 2300, 'ice');
    } else if (res?.reason === 'blocked') {
      audio.playBlocked();
      const blockedReason = res.blockedReason || res.tile?.blockedReason;
      if (blockedReason === 'middle') {
        showToast('Ortadaki taş kilitli — önce sol veya sağını aç!', 2300, 'warn');
      }
    }
    return res || { ok: false, reason: 'invalid' };
  }

  audio.playTileTap();
  renderer.setHoverTile(null);

  // Trigger 3D flip animations & flip sound for any face-down tiles unlocked by this pick!
  if (Array.isArray(res.flippedIds) && res.flippedIds.length > 0) {
    renderer.spawnTileFlips(res.flippedIds);
    audio.playTileFlip();
  }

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
      if (matchResult.goldenBonus) {
        audio.playGoldenMatch();
        renderer.spawnMatchBurst(
          matchResult.matchedIndices,
          matchResult.tileType,
          matchResult.points,
          matchResult.combo,
          { goldenBonus: true }
        );
        showToast('★ Altın Bonus! +350 Skor ve +1 Ücretsiz İpucu!', 2800, 'gold');
      } else {
        audio.playMatch(matchResult.combo);
        renderer.spawnMatchBurst(
          matchResult.matchedIndices,
          matchResult.tileType,
          matchResult.points,
          matchResult.combo
        );
      }

      if (Array.isArray(matchResult.iceEvents) && matchResult.iceEvents.length > 0) {
        renderer.spawnIceEffect(matchResult.iceEvents);
        const anyShattered = matchResult.iceEvents.some((ev) => ev.remainingHits === 0);
        if (anyShattered) {
          audio.playIceShatter();
        } else {
          audio.playIceCrack();
        }
      }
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
      (t) =>
        t.id === state.hintTileId &&
        t.state === 'board' &&
        !t.blocked &&
        !(t.iceHits > 0)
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
    if (Array.isArray(res.flippedIds) && res.flippedIds.length > 0) {
      renderer.spawnTileFlips(res.flippedIds);
      audio.playTileFlip();
    }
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

function getBoardMechanicsSummary() {
  const state = engine.getState();
  const boardTiles = state.tiles.filter((t) => t.state === 'board');

  let open = 0;
  let blockedTop = 0;
  let blockedMiddle = 0;
  let faceDown = 0;
  let frozen = 0;
  let frozenDouble = 0;
  let golden = 0;

  for (const t of boardTiles) {
    const isFrozen = (t.iceHits || 0) > 0;
    if (!t.blocked && !isFrozen) open += 1;
    if (t.blocked && t.blockedReason === 'top') blockedTop += 1;
    if (t.blocked && t.blockedReason === 'middle') blockedMiddle += 1;
    if (t.faceDown) faceDown += 1;
    if (isFrozen) frozen += 1;
    if ((t.iceHits || 0) >= 2) frozenDouble += 1;
    if (t.golden) golden += 1;
  }

  return {
    levelId: state.levelId,
    levelName: state.levelName,
    difficulty: state.difficulty,
    totalBoard: boardTiles.length,
    open,
    blockedTop,
    blockedMiddle,
    faceDown,
    frozen,
    frozenDouble,
    golden,
  };
}

function completeFinalLevelForTest({ score = 4850, stars = 3, maxCombo = 6 } = {}) {
  const finalId = LEVELS.length;
  loadLevel(finalId);
  // Sync renderer's internal level tracker before launching grand celebration fireworks
  renderer.render(engine.getState(), 0.016, performance.now() / 1000);

  const saveRes = engine.saveLevelResult(finalId, stars, score);
  updateHud();
  openMedalModal({
    celebrate: true,
    finalScore: score,
    bestCombo: maxCombo,
  });

  return {
    ok: true,
    ...saveRes,
    state: engine.getState(),
  };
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
  if (hit && !hit.blocked && !(hit.iceHits > 0) && state.tray.length < TRAY_CAPACITY) {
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
if (btnHudMedal) {
  btnHudMedal.addEventListener('click', () => {
    audio.unlock();
    openMedalModal({ celebrate: true });
  });
}
if (btnLevelsMedal) {
  btnLevelsMedal.addEventListener('click', () => {
    audio.unlock();
    openMedalModal({ celebrate: true });
  });
}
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

// Grand Finale Medal modal bindings
if (btnCloseMedal) {
  btnCloseMedal.addEventListener('click', () => closeMedalModal());
}
if (btnMedalCelebrate) {
  btnMedalCelebrate.addEventListener('click', () => {
    audio.unlock();
    triggerMedalPopAnimation();
    renderer.spawnGrandMedalCelebration();
    audio.playGrandMedalFanfare();
  });
}
if (btnMedalLevels) {
  btnMedalLevels.addEventListener('click', () => openLevelModal());
}
if (medalModal) {
  medalModal.addEventListener('click', (event) => {
    if (event.target === medalModal) {
      closeMedalModal();
    }
  });
}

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

// Keyboard shortcuts: H Hint, Z Undo, S Shuffle, R Restart, L Level Select, M Mute, Esc Close Modals
window.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const tag = event.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;

  const key = event.key.toLowerCase();
  if (key === 'escape') {
    if (medalModal && !medalModal.hidden) {
      closeMedalModal();
      return;
    }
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

  if (isAnyModalOpen() && modalLoss.hidden) return;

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
  getProgress: () => engine.getProgress(),
  getBoardMechanicsSummary: () => getBoardMechanicsSummary(),
  pickTile: (id) => handlePickTile(id),
  useHint: () => handleUseHint({ allowAutoPick: false }),
  undo: () => handleUndo(),
  shuffle: () => handleShuffle(),
  loadLevel: (id) => loadLevel(id),
  openLevelModal: () => openLevelModal(),
  closeLevelModal: () => closeLevelModal(),
  openMedalModal: (opts) => openMedalModal(opts),
  closeMedalModal: () => closeMedalModal(),
  completeFinalLevelForTest: (opts) => completeFinalLevelForTest(opts),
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
