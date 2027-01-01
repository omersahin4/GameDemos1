import {
  KANA_ROWS,
  BASIC_KANA,
  DAKUTEN_KANA,
  BASIC_KATAKANA,
  DAKUTEN_KATAKANA,
} from './kanaData.js';
import { MODES, TEMPOS, createDojoEngine } from './engine.js';
import { createDojoAudio } from './audio.js';

const engine = createDojoEngine();
const audio = createDojoAudio();

const DIFF_LABELS = {
  beginner: 'Başlangıç',
  intermediate: 'Orta',
  advanced: 'İleri',
};

// DOM references
const el = {
  sakuraCanvas: document.getElementById('sakuraCanvas'),

  modeTabs: Array.from(document.querySelectorAll('.mode-tab')),
  tempoBtns: Array.from(document.querySelectorAll('.tempo-btn')),
  scriptBtns: Array.from(document.querySelectorAll('[data-script]')),
  diffBtns: Array.from(document.querySelectorAll('[data-difficulty]')),
  btnSettings: document.getElementById('btnSettings'),
  btnMute: document.getElementById('btnMute'),

  statStreak: document.getElementById('statStreak'),
  statAccuracy: document.getElementById('statAccuracy'),
  statMastery: document.getElementById('statMastery'),
  statFilterSummary: document.getElementById('statFilterSummary'),
  challengeStats: document.getElementById('challengeStats'),
  statHearts: document.getElementById('statHearts'),
  statScore: document.getElementById('statScore'),

  viewKanaQuiz: document.getElementById('viewKanaQuiz'),
  quizCard: document.getElementById('quizCard'),
  quizTimerWrap: document.getElementById('quizTimerWrap'),
  quizTimerText: document.getElementById('quizTimerText'),
  quizTimerFill: document.getElementById('quizTimerFill'),
  quizScriptBadge: document.getElementById('quizScriptBadge'),
  quizRowTag: document.getElementById('quizRowTag'),
  quizKanaMasteryText: document.getElementById('quizKanaMasteryText'),
  quizKanaMasteryBar: document.getElementById('quizKanaMasteryBar'),
  quizBigKana: document.getElementById('quizBigKana'),
  quizFeedback: document.getElementById('quizFeedback'),
  quizChoices: document.getElementById('quizChoices'),

  viewWordBuild: document.getElementById('viewWordBuild'),
  buildCard: document.getElementById('buildCard'),
  buildScriptBadge: document.getElementById('buildScriptBadge'),
  buildDiffTag: document.getElementById('buildDiffTag'),
  buildMeaning: document.getElementById('buildMeaning'),
  buildRomaji: document.getElementById('buildRomaji'),
  buildFeedback: document.getElementById('buildFeedback'),
  buildSlots: document.getElementById('buildSlots'),
  buildTiles: document.getElementById('buildTiles'),
  btnBuildUndo: document.getElementById('btnBuildUndo'),
  btnBuildClear: document.getElementById('btnBuildClear'),
  btnBuildHint: document.getElementById('btnBuildHint'),
  btnBuildNext: document.getElementById('btnBuildNext'),

  viewWordType: document.getElementById('viewWordType'),
  typeCard: document.getElementById('typeCard'),
  typeScriptBadge: document.getElementById('typeScriptBadge'),
  typeDiffTag: document.getElementById('typeDiffTag'),
  typeMeaning: document.getElementById('typeMeaning'),
  typeHiragana: document.getElementById('typeHiragana'),
  typeFeedback: document.getElementById('typeFeedback'),
  typeForm: document.getElementById('typeForm'),
  typeInput: document.getElementById('typeInput'),
  btnTypeSubmit: document.getElementById('btnTypeSubmit'),
  btnTypeNext: document.getElementById('btnTypeNext'),

  settingsModal: document.getElementById('settingsModal'),
  btnCloseSettings: document.getElementById('btnCloseSettings'),
  btnSettingsDone: document.getElementById('btnSettingsDone'),
  btnRowsAll: document.getElementById('btnRowsAll'),
  btnRowsFirst3: document.getElementById('btnRowsFirst3'),
  rowChips: document.getElementById('rowChips'),
  toggleDakuten: document.getElementById('toggleDakuten'),
  weakKanaChips: document.getElementById('weakKanaChips'),
  masteryTabBtns: Array.from(document.querySelectorAll('[data-mastery-script]')),
  masteryBasicLabel: document.getElementById('masteryBasicLabel'),
  masteryDakutenLabel: document.getElementById('masteryDakutenLabel'),
  masteryGridBasic: document.getElementById('masteryGridBasic'),
  masteryGridDakuten: document.getElementById('masteryGridDakuten'),
  btnResetProgress: document.getElementById('btnResetProgress'),

  gameOverModal: document.getElementById('gameOverModal'),
  goScore: document.getElementById('goScore'),
  goBestStreak: document.getElementById('goBestStreak'),
  goAccuracy: document.getElementById('goAccuracy'),
  goWeakKana: document.getElementById('goWeakKana'),
  btnGoRestart: document.getElementById('btnGoRestart'),
  btnGoPractice: document.getElementById('btnGoPractice'),
};

let autoAdvanceTimer = null;
let questionLocked = false;
let resetConfirmArmed = false;
let resetConfirmTimer = null;
let masteryModalScript = 'hiragana';

// Challenge Mode 1 countdown timer state
let timerActive = false;
let timerDuration = 0;
let timerRemaining = 0;
let timerLastTickMs = 0;
let lastUrgentHalfSec = -1;

function clearAutoAdvance() {
  if (autoAdvanceTimer) {
    clearTimeout(autoAdvanceTimer);
    autoAdvanceTimer = null;
  }
}

function resetQuizTimer(state = engine.getState()) {
  const dur = typeof engine.getChallengeTimerDuration === 'function'
    ? engine.getChallengeTimerDuration()
    : 0;
  if (
    dur > 0 &&
    state.mode === MODES.KANA_QUIZ &&
    state.tempo === TEMPOS.CHALLENGE &&
    !state.gameOver
  ) {
    timerDuration = dur;
    timerRemaining = dur;
    timerActive = true;
    timerLastTickMs = performance.now();
    lastUrgentHalfSec = Math.ceil(dur * 2);
  } else {
    timerDuration = 0;
    timerRemaining = 0;
    timerActive = false;
    lastUrgentHalfSec = -1;
  }
  updateTimerVisual();
}

function updateTimerVisual() {
  const state = engine.getState();
  const shouldShow =
    state.mode === MODES.KANA_QUIZ &&
    state.tempo === TEMPOS.CHALLENGE &&
    timerDuration > 0;

  el.quizTimerWrap.classList.toggle('hidden', !shouldShow);
  if (!shouldShow) return;

  const clamped = Math.max(0, timerRemaining);
  const ratio = timerDuration > 0 ? clamped / timerDuration : 0;
  const pct = Math.max(0, Math.min(100, ratio * 100));

  el.quizTimerText.textContent = `${clamped.toFixed(1)}s`;
  el.quizTimerFill.style.width = `${pct.toFixed(1)}%`;

  el.quizTimerFill.classList.remove('timer-ok', 'timer-warn', 'timer-danger');
  el.quizTimerText.classList.remove('timer-danger-text');

  if (ratio <= 0.3) {
    el.quizTimerFill.classList.add('timer-danger');
    el.quizTimerText.classList.add('timer-danger-text');
  } else if (ratio <= 0.6) {
    el.quizTimerFill.classList.add('timer-warn');
  } else {
    el.quizTimerFill.classList.add('timer-ok');
  }
}

function isModalOpen() {
  return (
    !el.settingsModal.classList.contains('hidden') ||
    !el.gameOverModal.classList.contains('hidden')
  );
}

function tickQuizTimer(nowMs) {
  if (timerActive && !questionLocked && !isModalOpen() && !document.hidden) {
    const dt = Math.min(0.12, Math.max(0, (nowMs - timerLastTickMs) / 1000));
    timerRemaining = Math.max(0, timerRemaining - dt);

    if (timerRemaining > 0 && timerRemaining <= 1.55) {
      const halfBucket = Math.ceil(timerRemaining * 2);
      if (halfBucket < lastUrgentHalfSec) {
        lastUrgentHalfSec = halfBucket;
        if (typeof audio.playTimerTick === 'function') {
          audio.playTimerTick();
        }
      }
    }

    updateTimerVisual();

    if (timerRemaining <= 0) {
      timerActive = false;
      handleQuizTimeout();
    }
  }
  timerLastTickMs = nowMs;
  requestAnimationFrame(tickQuizTimer);
}

function advanceQuestionNow() {
  clearAutoAdvance();
  questionLocked = false;
  engine.nextQuestion();
  resetQuizTimer();
  renderAll();
}

function scheduleAdvance(delayMs) {
  clearAutoAdvance();
  autoAdvanceTimer = setTimeout(() => {
    autoAdvanceTimer = null;
    if (engine.getState().gameOver) return;
    questionLocked = false;
    engine.nextQuestion();
    resetQuizTimer();
    renderAll();
  }, delayMs);
}

function getRowLabel(rowId, isDakuten) {
  const row = KANA_ROWS.find((r) => r.id === rowId);
  const base = row ? row.label : `${rowId} satırı`;
  return isDakuten ? `Dakuten • ${base}` : base;
}

function getWordText(word) {
  return word.hiragana || word.katakana || (Array.isArray(word.chars) ? word.chars.join('') : '');
}

function setScriptBadge(badgeEl, script) {
  const isKatakana = script === 'katakana';
  badgeEl.textContent = isKatakana ? 'Katakana' : 'Hiragana';
  badgeEl.classList.toggle('is-katakana', isKatakana);
}

function renderTopAndStats(state) {
  el.modeTabs.forEach((btn) => {
    const active = btn.dataset.mode === state.mode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });

  el.tempoBtns.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tempo === state.tempo);
  });

  el.scriptBtns.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.script === state.script);
  });

  el.diffBtns.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.difficulty === state.difficulty);
  });

  el.btnMute.textContent = audio.isMuted() ? '🔇' : '🔊';

  el.statStreak.textContent = `🔥 ${state.streak}`;
  el.statAccuracy.textContent = state.sessionAnswered === 0 ? '%100' : `%${state.accuracyPct}`;
  el.statMastery.textContent = `🌸 %${state.overallMasteryPct}`;

  const rowCount = state.enabledRows.length;
  const scriptTag =
    state.script === 'katakana'
      ? 'Katakana'
      : state.script === 'mixed'
        ? 'Karışık'
        : 'Hiragana';
  el.statFilterSummary.textContent = state.includeDakuten
    ? `${scriptTag} • ${rowCount} Satır + Dakuten`
    : `${scriptTag} • ${rowCount} Satır`;

  const isChallenge = state.tempo === TEMPOS.CHALLENGE;
  el.challengeStats.classList.toggle('hidden', !isChallenge);
  if (isChallenge) {
    const heartsHtml = [];
    for (let i = 0; i < state.maxLives; i += 1) {
      heartsHtml.push(i < state.lives ? '<span>♥</span>' : '<span class="heart-lost">♥</span>');
    }
    el.statHearts.innerHTML = heartsHtml.join(' ');
    el.statScore.textContent = String(state.score);
  }
}

function renderKanaQuiz(state) {
  const q = state.question;
  if (!q || !q.kana) return;

  const kana = q.kana;
  const masteryMap = engine.getMasteryMap('mixed');
  const stat = masteryMap[kana.char] || { mastery: 0 };
  const pct = Math.round(stat.mastery || 0);

  setScriptBadge(el.quizScriptBadge, kana.script || state.script);
  el.quizRowTag.textContent = getRowLabel(kana.row, kana.dakuten);
  el.quizKanaMasteryText.textContent = `Ustalık: %${pct}`;
  el.quizKanaMasteryBar.style.width = `${pct}%`;
  el.quizBigKana.textContent = kana.char;

  updateTimerVisual();

  if (!questionLocked) {
    el.quizCard.classList.remove('feedback-correct', 'feedback-wrong');
    el.quizFeedback.className = 'card-feedback';
    el.quizFeedback.innerHTML = 'Doğru okunuşu seç veya <strong>1–4</strong> tuşlarını kullan';
  }

  el.quizChoices.innerHTML = '';
  (q.options || []).forEach((opt, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'choice-btn';
    btn.dataset.romaji = opt.romaji;
    btn.disabled = questionLocked;
    btn.innerHTML = `<span class="choice-key">${idx + 1}</span><span>${opt.romaji}</span>`;
    btn.addEventListener('click', () => handleQuizAnswer(opt.romaji));
    el.quizChoices.appendChild(btn);
  });
}

function renderWordBuild(state) {
  const q = state.question;
  if (!q || !q.word) return;

  const wordScript = q.word.script || (state.script === 'katakana' ? 'katakana' : 'hiragana');
  setScriptBadge(el.buildScriptBadge, wordScript);
  el.buildDiffTag.textContent = DIFF_LABELS[q.word.difficulty] || DIFF_LABELS[state.difficulty] || 'Orta';
  el.buildMeaning.textContent = q.word.english;
  el.buildRomaji.textContent = q.word.romaji;

  if (!questionLocked) {
    el.buildCard.classList.remove('feedback-correct', 'feedback-wrong');
    el.buildFeedback.className = 'card-feedback';
    el.buildFeedback.textContent =
      wordScript === 'katakana'
        ? 'Aşağıdaki Katakana taşlarına sırayla tıklayarak kelimeyi oluştur'
        : 'Aşağıdaki Hiragana taşlarına sırayla tıklayarak kelimeyi oluştur';
    el.btnBuildNext.classList.add('hidden');
  }

  const expectedLen = q.word.chars.length;
  const selected = q.selectedTiles || [];

  el.buildSlots.innerHTML = '';
  for (let i = 0; i < expectedLen; i += 1) {
    const slot = document.createElement('div');
    slot.className = 'answer-slot';
    slot.lang = 'ja';
    if (selected[i]) {
      slot.textContent = selected[i].char;
      slot.classList.add('filled');
      if (!questionLocked) {
        slot.title = 'Geri almak için tıkla';
        slot.addEventListener('click', () => {
          audio.unlock();
          audio.playTileTap();
          engine.toggleWordTile(selected[i].id);
          renderWordBuild(engine.getState());
        });
      }
    }
    el.buildSlots.appendChild(slot);
  }

  el.btnBuildUndo.disabled = questionLocked || selected.length === 0;
  el.btnBuildClear.disabled = questionLocked || selected.length === 0;
  el.btnBuildHint.disabled = questionLocked;

  el.buildTiles.innerHTML = '';
  (q.tiles || []).forEach((tile) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'kana-tile';
    btn.lang = 'ja';
    btn.textContent = tile.char;
    btn.dataset.tileId = String(tile.id);
    if (tile.used) {
      btn.classList.add('used');
    }
    btn.disabled = questionLocked || tile.used;
    btn.addEventListener('click', () => handleWordTileClick(tile.id));
    el.buildTiles.appendChild(btn);
  });
}

function renderWordType(state) {
  const q = state.question;
  if (!q || !q.word) return;

  const wordScript = q.word.script || (state.script === 'katakana' ? 'katakana' : 'hiragana');
  setScriptBadge(el.typeScriptBadge, wordScript);
  el.typeDiffTag.textContent = DIFF_LABELS[q.word.difficulty] || DIFF_LABELS[state.difficulty] || 'Orta';
  el.typeMeaning.textContent = q.word.english;
  el.typeHiragana.textContent = getWordText(q.word);

  if (!questionLocked) {
    el.typeCard.classList.remove('feedback-correct', 'feedback-wrong');
    el.typeFeedback.className = 'card-feedback';
    el.typeFeedback.textContent = "Bu kelimenin romaji okunuşunu yaz ve Enter'a bas";
    el.typeInput.value = '';
    el.typeInput.disabled = false;
    el.btnTypeSubmit.classList.remove('hidden');
    el.btnTypeNext.classList.add('hidden');
    if (!isModalOpen()) {
      setTimeout(() => el.typeInput.focus(), 10);
    }
  }
}

function renderGameOver(state) {
  if (!state.gameOver) {
    el.gameOverModal.classList.add('hidden');
    return;
  }
  timerActive = false;
  el.goScore.textContent = String(state.score);
  el.goBestStreak.textContent = String(state.bestStreak);
  el.goAccuracy.textContent = `%${state.accuracyPct}`;
  renderWeakChips(el.goWeakKana, state.weakKanaList);
  el.gameOverModal.classList.remove('hidden');
}

function renderWeakChips(container, weakList) {
  container.innerHTML = '';
  if (!weakList || weakList.length === 0) {
    container.innerHTML = '<span class="weak-empty">Henüz zayıf harf yok — pratik yaptıkça burada görünür.</span>';
    return;
  }
  weakList.slice(0, 8).forEach((item) => {
    const chip = document.createElement('span');
    chip.className = 'weak-chip';
    chip.innerHTML = `<span lang="ja">${item.char}</span> <span>(${item.romaji})</span> <span>%${Math.round(item.mastery || 0)}</span>`;
    container.appendChild(chip);
  });
}

function renderSettingsModal() {
  const state = engine.getState();
  const masteryMap = engine.getMasteryMap(masteryModalScript);

  el.rowChips.innerHTML = '';
  KANA_ROWS.forEach((row) => {
    const active = state.enabledRows.includes(row.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `row-chip${active ? ' active' : ''}`;
    btn.dataset.rowId = row.id;
    btn.textContent = row.label;
    btn.addEventListener('click', () => {
      audio.unlock();
      audio.playUiClick();
      const current = new Set(engine.getState().enabledRows);
      if (current.has(row.id)) {
        if (current.size > 1) current.delete(row.id);
      } else {
        current.add(row.id);
      }
      clearAutoAdvance();
      questionLocked = false;
      engine.setEnabledRows(Array.from(current));
      resetQuizTimer();
      renderAll();
      renderSettingsModal();
    });
    el.rowChips.appendChild(btn);
  });

  el.toggleDakuten.checked = Boolean(state.includeDakuten);
  renderWeakChips(el.weakKanaChips, state.weakKanaList);

  el.masteryTabBtns.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.masteryScript === masteryModalScript);
  });

  const isKatakana = masteryModalScript === 'katakana';
  el.masteryBasicLabel.textContent = isKatakana ? 'Temel Katakana (46)' : 'Temel Hiragana (46)';
  el.masteryDakutenLabel.textContent = isKatakana
    ? 'Katakana Dakuten & Handakuten (25)'
    : 'Hiragana Dakuten & Handakuten (25)';

  const buildGrid = (container, list) => {
    container.innerHTML = '';
    list.forEach((k) => {
      const st = masteryMap[k.char] || { seen: 0, mastery: 0 };
      const pct = Math.round(st.mastery || 0);
      let tier = 'tier-unseen';
      if (st.seen > 0) {
        if (pct >= 80) tier = 'tier-mastered';
        else if (pct >= 40) tier = 'tier-learning';
        else tier = 'tier-weak';
      }
      const cell = document.createElement('div');
      cell.className = `mastery-cell ${tier}`;
      cell.title = `${k.char} (${k.romaji}) — Ustalık: %${pct}`;
      cell.innerHTML = `
        <span class="m-char" lang="ja">${k.char}</span>
        <span class="m-romaji">${k.romaji}</span>
        <span class="m-pct">${st.seen > 0 ? `%${pct}` : '—'}</span>
      `;
      container.appendChild(cell);
    });
  };

  buildGrid(el.masteryGridBasic, isKatakana ? BASIC_KATAKANA : BASIC_KANA);
  buildGrid(el.masteryGridDakuten, isKatakana ? DAKUTEN_KATAKANA : DAKUTEN_KANA);
}

function renderAll() {
  const state = engine.getState();
  renderTopAndStats(state);

  el.viewKanaQuiz.classList.toggle('hidden', state.mode !== MODES.KANA_QUIZ);
  el.viewWordBuild.classList.toggle('hidden', state.mode !== MODES.WORD_BUILD);
  el.viewWordType.classList.toggle('hidden', state.mode !== MODES.WORD_TYPE);

  if (state.mode === MODES.KANA_QUIZ) {
    renderKanaQuiz(state);
  } else if (state.mode === MODES.WORD_BUILD) {
    renderWordBuild(state);
  } else if (state.mode === MODES.WORD_TYPE) {
    renderWordType(state);
  }

  renderGameOver(state);
}

// ===== INTERACTION HANDLERS =====

function handleQuizAnswer(romaji) {
  audio.unlock();
  if (engine.getState().gameOver) return null;
  if (questionLocked) {
    advanceQuestionNow();
  }

  const result = engine.submitKanaChoice(romaji);
  if (!result || !result.ok) return result;

  questionLocked = true;
  timerActive = false;
  const state = engine.getState();
  renderTopAndStats(state);

  const masteryMap = engine.getMasteryMap('mixed');
  const curPct = Math.round((masteryMap[result.char]?.mastery) || 0);
  el.quizKanaMasteryText.textContent = `Ustalık: %${curPct}`;
  el.quizKanaMasteryBar.style.width = `${curPct}%`;

  const buttons = Array.from(el.quizChoices.querySelectorAll('.choice-btn'));
  buttons.forEach((btn) => {
    btn.disabled = true;
    if (btn.dataset.romaji === result.expectedRomaji) {
      btn.classList.add('is-correct');
    } else if (btn.dataset.romaji === romaji && !result.correct) {
      btn.classList.add('is-wrong');
    }
  });

  if (result.correct) {
    audio.playCorrect(state.streak);
    el.quizCard.classList.remove('feedback-wrong');
    el.quizCard.classList.add('feedback-correct');
    el.quizFeedback.className = 'card-feedback is-correct';
    el.quizFeedback.textContent = `✓ Doğru! ${result.char} = ${result.expectedRomaji}`;
    scheduleAdvance(780);
  } else {
    audio.playWrong();
    el.quizCard.classList.remove('feedback-correct');
    el.quizCard.classList.add('feedback-wrong');
    el.quizFeedback.className = 'card-feedback is-wrong';
    el.quizFeedback.textContent = `✕ Yanlış — Doğrusu: ${result.char} = ${result.expectedRomaji}`;
    if (result.gameOver) {
      audio.playGameOver();
      renderGameOver(state);
    } else {
      scheduleAdvance(1350);
    }
  }

  return result;
}

function handleQuizTimeout() {
  const preState = engine.getState();
  if (preState.gameOver || preState.mode !== MODES.KANA_QUIZ || preState.tempo !== TEMPOS.CHALLENGE) {
    return null;
  }
  if (questionLocked) {
    advanceQuestionNow();
  }

  timerRemaining = 0;
  timerActive = false;
  updateTimerVisual();

  const result = engine.handleKanaTimeout();
  if (!result || !result.ok) return result;

  questionLocked = true;
  const state = engine.getState();
  renderTopAndStats(state);

  const buttons = Array.from(el.quizChoices.querySelectorAll('.choice-btn'));
  buttons.forEach((btn) => {
    btn.disabled = true;
    if (btn.dataset.romaji === result.expectedRomaji) {
      btn.classList.add('is-correct');
    }
  });

  if (typeof audio.playTimeout === 'function') {
    audio.playTimeout();
  } else {
    audio.playWrong();
  }

  el.quizCard.classList.remove('feedback-correct');
  el.quizCard.classList.add('feedback-wrong');
  el.quizFeedback.className = 'card-feedback is-wrong';
  el.quizFeedback.textContent = `⏱ Süre Doldu! Doğru cevap: ${result.char} = ${result.expectedRomaji}`;

  if (result.gameOver) {
    audio.playGameOver();
    renderGameOver(state);
  } else {
    scheduleAdvance(1350);
  }

  return result;
}

function handleWordTileClick(tileIdOrIndex) {
  audio.unlock();
  const beforeState = engine.getState();
  if (beforeState.gameOver || beforeState.mode !== MODES.WORD_BUILD) return null;
  if (questionLocked) {
    advanceQuestionNow();
  }

  const q = engine.getState().question;
  if (!q || !q.tiles) return null;

  let resolvedTileId = tileIdOrIndex;
  if (typeof tileIdOrIndex === 'number' && q.tiles[tileIdOrIndex]) {
    resolvedTileId = q.tiles[tileIdOrIndex].id;
  }

  audio.playTileTap();
  const res = engine.toggleWordTile(resolvedTileId);

  const afterState = engine.getState();
  renderWordBuild(afterState);

  if (res && res.autoChecked) {
    applyWordBuildResult(res, afterState);
  }

  return res;
}

function applyWordBuildResult(result, state) {
  questionLocked = true;
  renderTopAndStats(state);

  const slots = Array.from(el.buildSlots.querySelectorAll('.answer-slot'));
  slots.forEach((slot) => {
    slot.classList.add(result.correct ? 'slot-correct' : 'slot-wrong');
  });

  Array.from(el.buildTiles.querySelectorAll('.kana-tile')).forEach((b) => {
    b.disabled = true;
  });
  el.btnBuildUndo.disabled = true;
  el.btnBuildClear.disabled = true;
  el.btnBuildHint.disabled = true;

  const expectedText = result.expectedHiragana || getWordText(result.word);

  if (result.correct) {
    audio.playWordComplete();
    el.buildCard.classList.add('feedback-correct');
    el.buildFeedback.className = 'card-feedback is-correct';
    el.buildFeedback.textContent = `✓ Harika! ${expectedText} (${result.word.romaji}) — ${result.word.english}`;
    scheduleAdvance(1050);
  } else {
    audio.playWrong();
    el.buildCard.classList.add('feedback-wrong');
    el.buildFeedback.className = 'card-feedback is-wrong';
    el.buildFeedback.textContent = `✕ Doğru yazılış: ${expectedText} (${result.word.romaji})`;
    if (result.gameOver) {
      audio.playGameOver();
      renderGameOver(state);
    } else {
      el.btnBuildNext.classList.remove('hidden');
      scheduleAdvance(1900);
    }
  }
}

function handleWordTyping(rawText) {
  audio.unlock();
  if (engine.getState().gameOver) return null;
  if (questionLocked) {
    advanceQuestionNow();
  }

  const text = typeof rawText === 'string' ? rawText : el.typeInput.value;
  if (!text.trim()) return null;

  const result = engine.submitWordTyping(text);
  if (!result || !result.ok) return result;

  questionLocked = true;
  const state = engine.getState();
  renderTopAndStats(state);
  el.typeInput.disabled = true;

  const wordText = getWordText(result.word);

  if (result.correct) {
    audio.playCorrect(state.streak);
    el.typeCard.classList.add('feedback-correct');
    el.typeFeedback.className = 'card-feedback is-correct';
    el.typeFeedback.textContent = `✓ Doğru! ${wordText} = ${result.expectedRomaji}`;
    scheduleAdvance(900);
  } else {
    audio.playWrong();
    el.typeCard.classList.add('feedback-wrong');
    el.typeFeedback.className = 'card-feedback is-wrong';
    el.typeFeedback.textContent = `✕ Doğru okunuş: ${result.expectedRomaji} (${result.word.english})`;
    if (result.gameOver) {
      audio.playGameOver();
      renderGameOver(state);
    } else {
      el.btnTypeSubmit.classList.add('hidden');
      el.btnTypeNext.classList.remove('hidden');
      scheduleAdvance(1800);
    }
  }

  return result;
}

function openSettings() {
  audio.unlock();
  audio.playUiClick();
  const state = engine.getState();
  masteryModalScript = state.script === 'katakana' ? 'katakana' : 'hiragana';
  resetConfirmArmed = false;
  el.btnResetProgress.classList.remove('confirming');
  el.btnResetProgress.textContent = 'İlerlemeyi Sıfırla';
  renderSettingsModal();
  el.settingsModal.classList.remove('hidden');
}

function closeSettings() {
  el.settingsModal.classList.add('hidden');
  timerLastTickMs = performance.now();
  if (engine.getState().mode === MODES.WORD_TYPE && !questionLocked) {
    el.typeInput.focus();
  }
}

// ===== EVENT LISTENERS =====

el.modeTabs.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    clearAutoAdvance();
    questionLocked = false;
    engine.setMode(btn.dataset.mode);
    resetQuizTimer();
    renderAll();
  });
});

el.tempoBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    clearAutoAdvance();
    questionLocked = false;
    engine.setTempo(btn.dataset.tempo);
    resetQuizTimer();
    renderAll();
  });
});

el.scriptBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    clearAutoAdvance();
    questionLocked = false;
    engine.setScript(btn.dataset.script);
    resetQuizTimer();
    renderAll();
  });
});

el.diffBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    clearAutoAdvance();
    questionLocked = false;
    engine.setDifficulty(btn.dataset.difficulty);
    resetQuizTimer();
    renderAll();
  });
});

el.masteryTabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    masteryModalScript = btn.dataset.masteryScript;
    renderSettingsModal();
  });
});

el.btnSettings.addEventListener('click', openSettings);
el.btnCloseSettings.addEventListener('click', closeSettings);
el.btnSettingsDone.addEventListener('click', closeSettings);
el.settingsModal.addEventListener('click', (e) => {
  if (e.target === el.settingsModal) closeSettings();
});

el.btnMute.addEventListener('click', () => {
  audio.unlock();
  audio.setMuted(!audio.isMuted());
  el.btnMute.textContent = audio.isMuted() ? '🔇' : '🔊';
});

el.btnRowsAll.addEventListener('click', () => {
  audio.unlock();
  audio.playUiClick();
  clearAutoAdvance();
  questionLocked = false;
  engine.setEnabledRows(KANA_ROWS.map((r) => r.id));
  resetQuizTimer();
  renderAll();
  renderSettingsModal();
});

el.btnRowsFirst3.addEventListener('click', () => {
  audio.unlock();
  audio.playUiClick();
  clearAutoAdvance();
  questionLocked = false;
  engine.setEnabledRows(KANA_ROWS.slice(0, 3).map((r) => r.id));
  resetQuizTimer();
  renderAll();
  renderSettingsModal();
});

el.toggleDakuten.addEventListener('change', (e) => {
  audio.unlock();
  audio.playUiClick();
  clearAutoAdvance();
  questionLocked = false;
  engine.setIncludeDakuten(Boolean(e.target.checked));
  resetQuizTimer();
  renderAll();
  renderSettingsModal();
});

el.btnResetProgress.addEventListener('click', () => {
  audio.unlock();
  if (!resetConfirmArmed) {
    resetConfirmArmed = true;
    el.btnResetProgress.classList.add('confirming');
    el.btnResetProgress.textContent = 'Emin misin? Tekrar Tıkla';
    clearTimeout(resetConfirmTimer);
    resetConfirmTimer = setTimeout(() => {
      resetConfirmArmed = false;
      el.btnResetProgress.classList.remove('confirming');
      el.btnResetProgress.textContent = 'İlerlemeyi Sıfırla';
    }, 4000);
    return;
  }
  clearTimeout(resetConfirmTimer);
  resetConfirmArmed = false;
  el.btnResetProgress.classList.remove('confirming');
  el.btnResetProgress.textContent = 'İlerlemeyi Sıfırla';
  clearAutoAdvance();
  questionLocked = false;
  engine.resetProgress();
  resetQuizTimer();
  renderAll();
  renderSettingsModal();
});

// Mode 2 buttons
el.btnBuildUndo.addEventListener('click', () => {
  audio.unlock();
  audio.playTileTap();
  engine.undoWordTile();
  renderWordBuild(engine.getState());
});

el.btnBuildClear.addEventListener('click', () => {
  audio.unlock();
  audio.playTileTap();
  engine.clearWordSelection();
  renderWordBuild(engine.getState());
});

el.btnBuildHint.addEventListener('click', () => {
  audio.unlock();
  audio.playHint();
  const hint = engine.getWordHint();
  if (hint && hint.ok) {
    const afterState = engine.getState();
    renderWordBuild(afterState);
    if (hint.autoChecked) {
      applyWordBuildResult(hint, afterState);
    } else if (hint.hintChar) {
      el.buildFeedback.className = 'card-feedback';
      el.buildFeedback.textContent = `💡 İpucu: "${hint.hintChar}" harfi yerleştirildi`;
    }
  }
});

el.btnBuildNext.addEventListener('click', () => {
  audio.unlock();
  audio.playUiClick();
  advanceQuestionNow();
});

// Mode 3 form
el.typeForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (questionLocked) {
    advanceQuestionNow();
    return;
  }
  handleWordTyping(el.typeInput.value);
});

el.btnTypeNext.addEventListener('click', () => {
  audio.unlock();
  audio.playUiClick();
  advanceQuestionNow();
});

// Game Over modal buttons
el.btnGoRestart.addEventListener('click', () => {
  audio.unlock();
  audio.playUiClick();
  clearAutoAdvance();
  questionLocked = false;
  engine.restartRun();
  resetQuizTimer();
  renderAll();
});

el.btnGoPractice.addEventListener('click', () => {
  audio.unlock();
  audio.playUiClick();
  clearAutoAdvance();
  questionLocked = false;
  engine.setTempo(TEMPOS.PRACTICE);
  resetQuizTimer();
  renderAll();
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!el.settingsModal.classList.contains('hidden')) {
      closeSettings();
      return;
    }
    if (engine.getState().mode === MODES.WORD_BUILD && !questionLocked) {
      engine.clearWordSelection();
      renderWordBuild(engine.getState());
    }
    return;
  }

  if (isModalOpen()) return;

  const state = engine.getState();

  if (state.mode === MODES.KANA_QUIZ) {
    if (['1', '2', '3', '4'].includes(e.key)) {
      const idx = Number(e.key) - 1;
      const opt = state.question?.options?.[idx];
      if (opt) {
        e.preventDefault();
        handleQuizAnswer(opt.romaji);
      }
    } else if ((e.key === 'Enter' || e.key === ' ') && questionLocked) {
      e.preventDefault();
      advanceQuestionNow();
    }
  } else if (state.mode === MODES.WORD_BUILD) {
    if (e.key === 'Backspace' && !questionLocked) {
      e.preventDefault();
      engine.undoWordTile();
      renderWordBuild(engine.getState());
    } else if (e.key === 'Enter' && questionLocked) {
      e.preventDefault();
      advanceQuestionNow();
    }
  } else if (state.mode === MODES.WORD_TYPE) {
    if (e.key === 'Enter' && questionLocked) {
      e.preventDefault();
      advanceQuestionNow();
    }
  }
});

// ===== AMBIENT DRIFTING SAKURA PETALS =====
function initSakuraBackdrop() {
  const canvas = el.sakuraCanvas;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let width = 0;
  let height = 0;
  const petals = [];
  const PETAL_COUNT = 28;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnPetal(randomY = false) {
    const scale = 0.55 + Math.random() * 0.9;
    return {
      x: Math.random() * (width || 1280),
      y: randomY ? Math.random() * (height || 720) : -24 - Math.random() * 40,
      vx: -0.25 - Math.random() * 0.45,
      vy: 0.45 + Math.random() * 0.65,
      swayAmp: 0.35 + Math.random() * 0.55,
      swayFreq: 0.008 + Math.random() * 0.012,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.02,
      size: 7.5 * scale,
      alpha: 0.22 + Math.random() * 0.34,
      tint: Math.random() > 0.35 ? '#fbcfe8' : '#f472b6',
    };
  }

  resize();
  for (let i = 0; i < PETAL_COUNT; i += 1) {
    petals.push(spawnPetal(true));
  }
  window.addEventListener('resize', resize);

  let frame = 0;
  function tick() {
    frame += 1;
    if (!document.hidden) {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < petals.length; i += 1) {
        const p = petals[i];
        p.x += p.vx + Math.sin(frame * p.swayFreq + p.phase) * p.swayAmp;
        p.y += p.vy;
        p.rot += p.vRot;

        if (p.y > height + 30 || p.x < -40) {
          petals[i] = spawnPetal(false);
          petals[i].x = Math.random() * (width + 120);
          continue;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.tint;
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.bezierCurveTo(p.size * 0.9, -p.size * 0.5, p.size * 0.8, p.size * 0.7, 0, p.size);
        ctx.bezierCurveTo(-p.size * 0.8, p.size * 0.7, -p.size * 0.9, -p.size * 0.5, 0, -p.size);
        ctx.fill();
        ctx.restore();
      }
    }
    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}

// ===== QA VERIFICATION HOOK =====
function getExtendedState() {
  const st = engine.getState();
  return {
    ...st,
    script: st.script,
    difficulty: st.difficulty,
    timerActive,
    timerRemaining: Number(timerRemaining.toFixed(2)),
    timerDuration,
  };
}

window.__HIRAGANA_GAME__ = {
  getState: () => getExtendedState(),
  setMode: (mode) => {
    clearAutoAdvance();
    questionLocked = false;
    engine.setMode(mode);
    resetQuizTimer();
    renderAll();
    return getExtendedState();
  },
  setTempo: (tempo) => {
    clearAutoAdvance();
    questionLocked = false;
    engine.setTempo(tempo);
    resetQuizTimer();
    renderAll();
    return getExtendedState();
  },
  setScript: (script) => {
    clearAutoAdvance();
    questionLocked = false;
    engine.setScript(script);
    resetQuizTimer();
    renderAll();
    return getExtendedState();
  },
  setDifficulty: (difficulty) => {
    clearAutoAdvance();
    questionLocked = false;
    engine.setDifficulty(difficulty);
    resetQuizTimer();
    renderAll();
    return getExtendedState();
  },
  setIncludeDakuten: (bool) => {
    clearAutoAdvance();
    questionLocked = false;
    engine.setIncludeDakuten(Boolean(bool));
    resetQuizTimer();
    renderAll();
    if (!el.settingsModal.classList.contains('hidden')) renderSettingsModal();
    return getExtendedState();
  },
  setEnabledRows: (rows) => {
    clearAutoAdvance();
    questionLocked = false;
    engine.setEnabledRows(rows);
    resetQuizTimer();
    renderAll();
    if (!el.settingsModal.classList.contains('hidden')) renderSettingsModal();
    return getExtendedState();
  },
  answerQuiz: (romaji) => handleQuizAnswer(romaji),
  forceTimeout: () => handleQuizTimeout(),
  clickWordTile: (idx) => handleWordTileClick(idx),
  submitTyping: (text) => {
    el.typeInput.value = text;
    return handleWordTyping(text);
  },
  openSettings: () => openSettings(),
  closeSettings: () => closeSettings(),
  restartRun: () => {
    clearAutoAdvance();
    questionLocked = false;
    engine.restartRun();
    resetQuizTimer();
    renderAll();
    return getExtendedState();
  },
  resetProgress: () => {
    clearAutoAdvance();
    questionLocked = false;
    engine.resetProgress();
    resetQuizTimer();
    renderAll();
    if (!el.settingsModal.classList.contains('hidden')) renderSettingsModal();
    return getExtendedState();
  },
};

// Boot
initSakuraBackdrop();
resetQuizTimer();
renderAll();
timerLastTickMs = performance.now();
requestAnimationFrame(tickQuizTimer);
