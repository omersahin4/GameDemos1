/**
 * Hiragana Dojo — Smart Spaced-Repetition & 3-Mode Learning Engine
 * Modes: kana_quiz, word_build, word_type
 * Tempos: practice (unlimited lives), challenge (3 lives)
 */

import {
  STORAGE_KEY,
  KANA_ROWS,
  BASIC_KANA,
  ALL_KANA,
  KANA_BY_CHAR,
  WORDS,
  normalizeRomaji,
} from './kanaData.js';

export const MODES = {
  KANA_QUIZ: 'kana_quiz',
  WORD_BUILD: 'word_build',
  WORD_TYPE: 'word_type',
};

export const TEMPOS = {
  PRACTICE: 'practice',
  CHALLENGE: 'challenge',
};

const MAX_LIVES = 3;
const VALID_ROW_IDS = new Set(KANA_ROWS.map((r) => r.id));
const VALID_MODES = new Set(Object.values(MODES));
const VALID_TEMPOS = new Set(Object.values(TEMPOS));

function getStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Storage unavailable
  }
  return null;
}

function createDefaultSave() {
  return {
    kanaStats: {},
    bestStreak: 0,
    bestChallengeScore: 0,
    totalAnswered: 0,
    totalCorrect: 0,
    enabledRows: KANA_ROWS.map((r) => r.id),
    includeDakuten: false,
  };
}

function sanitizeRows(rows) {
  if (!Array.isArray(rows)) return KANA_ROWS.map((r) => r.id);
  const filtered = [];
  const seen = new Set();
  for (const r of rows) {
    if (VALID_ROW_IDS.has(r) && !seen.has(r)) {
      seen.add(r);
      filtered.push(r);
    }
  }
  return filtered.length > 0 ? filtered : [KANA_ROWS[0].id];
}

function sanitizeSave(raw) {
  const def = createDefaultSave();
  if (!raw || typeof raw !== 'object') return def;

  const kanaStats = {};
  if (raw.kanaStats && typeof raw.kanaStats === 'object') {
    for (const [char, stat] of Object.entries(raw.kanaStats)) {
      if (!KANA_BY_CHAR[char] || !stat || typeof stat !== 'object') continue;
      kanaStats[char] = {
        seen: Math.max(0, Number(stat.seen) || 0),
        correct: Math.max(0, Number(stat.correct) || 0),
        wrong: Math.max(0, Number(stat.wrong) || 0),
        mastery: Math.min(100, Math.max(0, Number(stat.mastery) || 0)),
      };
    }
  }

  return {
    kanaStats,
    bestStreak: Math.max(0, Number(raw.bestStreak) || 0),
    bestChallengeScore: Math.max(0, Number(raw.bestChallengeScore) || 0),
    totalAnswered: Math.max(0, Number(raw.totalAnswered) || 0),
    totalCorrect: Math.max(0, Number(raw.totalCorrect) || 0),
    enabledRows: sanitizeRows(raw.enabledRows),
    includeDakuten: Boolean(raw.includeDakuten),
  };
}

export function loadDojoSave() {
  const storage = getStorage();
  if (!storage) return createDefaultSave();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    return sanitizeSave(JSON.parse(raw));
  } catch {
    return createDefaultSave();
  }
}

export function saveDojoProgress(data) {
  const storage = getStorage();
  if (!storage) return false;
  try {
    const sanitized = sanitizeSave(data);
    storage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    return true;
  } catch {
    return false;
  }
}

export function resetDojoSave() {
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return createDefaultSave();
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function pickWeighted(items, weightFn) {
  if (items.length === 0) return null;
  if (items.length === 1) return items[0];

  const weights = items.map((item) => Math.max(0.01, weightFn(item)));
  const total = weights.reduce((acc, w) => acc + w, 0);
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i += 1) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

/**
 * Flexible canonical romaji form for forgiving typing validation:
 * handles shi/si, chi/ti, tsu/tu, fu/hu, ji/zi, ou/o, oo/o, nn/n, mp/np, mb/nb.
 */
function canonicalizeRomaji(str) {
  let s = normalizeRomaji(str);
  s = s
    .replace(/shi/g, 'si')
    .replace(/chi/g, 'ti')
    .replace(/tsu/g, 'tu')
    .replace(/fu/g, 'hu')
    .replace(/ji/g, 'zi')
    .replace(/ou/g, 'o')
    .replace(/oo/g, 'o')
    .replace(/mp/g, 'np')
    .replace(/mb/g, 'nb')
    .replace(/nn/g, 'n');
  return s;
}

export function createDojoEngine() {
  let save = loadDojoSave();
  let mode = MODES.KANA_QUIZ;
  let tempo = TEMPOS.PRACTICE;
  let lives = MAX_LIVES;
  let score = 0;
  let streak = 0;
  let sessionAnswered = 0;
  let sessionCorrect = 0;
  let gameOver = false;
  let question = null;
  let lastFeedback = null;
  let lastKanaChar = null;
  let lastWordId = null;

  // Tracks chars recently missed in this session for stronger smart-repeat
  const recentMissCounts = new Map();

  function getActiveKanaPool() {
    const rowSet = new Set(save.enabledRows);
    const pool = ALL_KANA.filter(
      (k) => rowSet.has(k.row) && (save.includeDakuten || !k.dakuten)
    );
    return pool.length > 0 ? pool : [...BASIC_KANA];
  }

  function getKanaWeight(kana) {
    const stat = save.kanaStats[kana.char];
    const recentMisses = recentMissCounts.get(kana.char) || 0;

    if (!stat || stat.seen === 0) {
      return 3.5 + recentMisses * 10;
    }

    const masteryFactor = (100 - stat.mastery) / 14;
    const wrongRatio = stat.wrong / Math.max(1, stat.seen);
    const wrongBoost = stat.wrong * 2.8 + wrongRatio * 9;
    const recentBoost = recentMisses * 14;

    return Math.max(0.35, 0.45 + masteryFactor + wrongBoost + recentBoost);
  }

  function recordKanaResult(char, isCorrect) {
    if (!KANA_BY_CHAR[char]) return;
    const prev = save.kanaStats[char] || {
      seen: 0,
      correct: 0,
      wrong: 0,
      mastery: 0,
    };

    const next = {
      seen: prev.seen + 1,
      correct: prev.correct + (isCorrect ? 1 : 0),
      wrong: prev.wrong + (isCorrect ? 0 : 1),
      mastery: isCorrect
        ? Math.min(100, prev.mastery + 22)
        : Math.max(0, prev.mastery - 18),
    };

    save.kanaStats[char] = next;

    if (isCorrect) {
      const currentMiss = recentMissCounts.get(char) || 0;
      if (currentMiss <= 1) {
        recentMissCounts.delete(char);
      } else {
        recentMissCounts.set(char, currentMiss - 1);
      }
    } else {
      recentMissCounts.set(char, (recentMissCounts.get(char) || 0) + 1);
    }
  }

  function applyRunOutcome(isCorrect, basePoints, streakStep) {
    sessionAnswered += 1;
    save.totalAnswered += 1;

    if (isCorrect) {
      sessionCorrect += 1;
      save.totalCorrect += 1;
      streak += 1;
      const gained = basePoints + Math.min(streak - 1, 10) * streakStep;
      score += gained;
      if (streak > save.bestStreak) {
        save.bestStreak = streak;
      }
      if (tempo === TEMPOS.CHALLENGE && score > save.bestChallengeScore) {
        save.bestChallengeScore = score;
      }
    } else {
      streak = 0;
      if (tempo === TEMPOS.CHALLENGE) {
        lives = Math.max(0, lives - 1);
        if (lives === 0) {
          gameOver = true;
        }
      }
    }

    saveDojoProgress(save);
  }

  function generateKanaQuizQuestion() {
    const activePool = getActiveKanaPool();
    const candidates =
      activePool.length > 1
        ? activePool.filter((k) => k.char !== lastKanaChar)
        : activePool;

    const target = pickWeighted(candidates, getKanaWeight);
    lastKanaChar = target.char;

    // Pick 3 distinct distractor romaji options
    const usedRomaji = new Set([target.romaji]);
    const distractors = [];

    const primaryDistractorPool = shuffleArray(
      activePool.filter((k) => k.char !== target.char)
    );
    for (const k of primaryDistractorPool) {
      if (distractors.length >= 3) break;
      if (!usedRomaji.has(k.romaji)) {
        usedRomaji.add(k.romaji);
        distractors.push(k);
      }
    }

    // Fallback to global kana pool if active rows have < 4 unique romaji (e.g. only ya-row selected)
    if (distractors.length < 3) {
      const fallbackPool = shuffleArray(
        (save.includeDakuten ? ALL_KANA : BASIC_KANA).filter(
          (k) => k.char !== target.char
        )
      );
      for (const k of fallbackPool) {
        if (distractors.length >= 3) break;
        if (!usedRomaji.has(k.romaji)) {
          usedRomaji.add(k.romaji);
          distractors.push(k);
        }
      }
    }

    const options = shuffleArray([
      { romaji: target.romaji, char: target.char, isCorrect: true },
      ...distractors.map((d) => ({
        romaji: d.romaji,
        char: d.char,
        isCorrect: false,
      })),
    ]);

    return {
      type: MODES.KANA_QUIZ,
      kana: target,
      char: target.char,
      romaji: target.romaji,
      options,
      answered: false,
    };
  }

  function pickSmartWord() {
    const eligible = WORDS.filter((w) => save.includeDakuten || !w.hasDakuten);
    const pool = eligible.length > 0 ? eligible : WORDS;
    const candidates =
      pool.length > 1 ? pool.filter((w) => w.id !== lastWordId) : pool;

    const activePool = getActiveKanaPool();
    const activeCharSet = new Set(activePool.map((k) => k.char));

    const chosen = pickWeighted(candidates, (word) => {
      let activeMatches = 0;
      let kanaWeightSum = 0;
      for (const ch of word.chars) {
        if (activeCharSet.has(ch)) activeMatches += 1;
        const kanaObj = KANA_BY_CHAR[ch];
        if (kanaObj) {
          kanaWeightSum += getKanaWeight(kanaObj);
        }
      }
      const activeRatio = activeMatches / Math.max(1, word.chars.length);
      const avgKanaWeight = kanaWeightSum / Math.max(1, word.chars.length);
      return 0.5 + activeRatio * 4 + avgKanaWeight;
    });

    lastWordId = chosen.id;
    return chosen;
  }

  function generateWordBuildQuestion() {
    const word = pickSmartWord();
    const distractorCount = word.chars.length <= 3 ? 3 : 4;

    const wordCharSet = new Set(word.chars);
    const wordRowSet = new Set(
      word.chars.map((c) => KANA_BY_CHAR[c]?.row).filter(Boolean)
    );

    const allowedKana = save.includeDakuten ? ALL_KANA : BASIC_KANA;
    const sameRowCandidates = shuffleArray(
      allowedKana.filter((k) => !wordCharSet.has(k.char) && wordRowSet.has(k.row))
    );
    const otherCandidates = shuffleArray(
      allowedKana.filter((k) => !wordCharSet.has(k.char) && !wordRowSet.has(k.row))
    );

    const distractorChars = [];
    for (const k of [...sameRowCandidates, ...otherCandidates]) {
      if (distractorChars.length >= distractorCount) break;
      distractorChars.push(k.char);
    }

    const rawTiles = shuffleArray([...word.chars, ...distractorChars]);
    const tiles = rawTiles.map((char, idx) => ({
      id: `tile-${idx}`,
      char,
      used: false,
    }));

    return {
      type: MODES.WORD_BUILD,
      word,
      tiles,
      selectedTiles: [],
      hintRevealed: 0,
      answered: false,
    };
  }

  function generateWordTypeQuestion() {
    const word = pickSmartWord();
    return {
      type: MODES.WORD_TYPE,
      word,
      answered: false,
    };
  }

  function nextQuestion() {
    if (mode === MODES.KANA_QUIZ) {
      question = generateKanaQuizQuestion();
    } else if (mode === MODES.WORD_BUILD) {
      question = generateWordBuildQuestion();
    } else {
      question = generateWordTypeQuestion();
    }
    return question;
  }

  function getMasteryMap() {
    const map = {};
    for (const kana of ALL_KANA) {
      const stat = save.kanaStats[kana.char];
      map[kana.char] = {
        char: kana.char,
        romaji: kana.romaji,
        row: kana.row,
        dakuten: kana.dakuten,
        seen: stat?.seen || 0,
        correct: stat?.correct || 0,
        wrong: stat?.wrong || 0,
        mastery: stat?.mastery || 0,
      };
    }
    return map;
  }

  function getWeakKanaList() {
    const activePool = getActiveKanaPool();
    return activePool
      .map((k) => {
        const stat = save.kanaStats[k.char];
        return {
          char: k.char,
          romaji: k.romaji,
          row: k.row,
          dakuten: k.dakuten,
          seen: stat?.seen || 0,
          correct: stat?.correct || 0,
          wrong: stat?.wrong || 0,
          mastery: stat?.mastery || 0,
        };
      })
      .filter((item) => item.seen > 0 && (item.wrong > 0 || item.mastery < 70))
      .sort((a, b) => a.mastery - b.mastery || b.wrong - a.wrong)
      .slice(0, 10);
  }

  function getOverallMasteryPct() {
    const activePool = getActiveKanaPool();
    if (activePool.length === 0) return 0;
    let sum = 0;
    for (const k of activePool) {
      sum += save.kanaStats[k.char]?.mastery || 0;
    }
    return Math.round(sum / activePool.length);
  }

  function getState() {
    const accuracyPct =
      sessionAnswered > 0
        ? Math.round((sessionCorrect / sessionAnswered) * 100)
        : 0;

    return {
      mode,
      tempo,
      enabledRows: [...save.enabledRows],
      includeDakuten: save.includeDakuten,
      lives,
      maxLives: MAX_LIVES,
      score,
      streak,
      bestStreak: save.bestStreak,
      sessionAnswered,
      sessionCorrect,
      accuracyPct,
      overallMasteryPct: getOverallMasteryPct(),
      gameOver,
      question,
      lastFeedback,
      weakKanaList: getWeakKanaList(),
      save: {
        ...save,
        enabledRows: [...save.enabledRows],
        kanaStats: { ...save.kanaStats },
      },
    };
  }

  function restartRun() {
    lives = MAX_LIVES;
    score = 0;
    streak = 0;
    sessionAnswered = 0;
    sessionCorrect = 0;
    gameOver = false;
    lastFeedback = null;
    nextQuestion();
    return getState();
  }

  function setMode(nextMode) {
    if (!VALID_MODES.has(nextMode)) return getState();
    mode = nextMode;
    lastFeedback = null;
    nextQuestion();
    return getState();
  }

  function setTempo(nextTempo) {
    if (!VALID_TEMPOS.has(nextTempo)) return getState();
    tempo = nextTempo;
    return restartRun();
  }

  function setEnabledRows(rowsArray) {
    save.enabledRows = sanitizeRows(rowsArray);
    saveDojoProgress(save);
    lastFeedback = null;
    nextQuestion();
    return getState();
  }

  function setIncludeDakuten(bool) {
    save.includeDakuten = Boolean(bool);
    saveDojoProgress(save);
    lastFeedback = null;
    nextQuestion();
    return getState();
  }

  function submitKanaChoice(romaji) {
    if (gameOver || !question || question.type !== MODES.KANA_QUIZ || question.answered) {
      return { ok: false, correct: false, expectedRomaji: question?.romaji || '', char: question?.char || '', gameOver };
    }

    const expectedRomaji = question.romaji;
    const targetChar = question.char;
    const normChoice = normalizeRomaji(romaji);
    const validAnswers = [expectedRomaji, ...(question.kana.aliases || [])].map(normalizeRomaji);
    const correct = validAnswers.includes(normChoice);

    question.answered = true;
    recordKanaResult(targetChar, correct);
    applyRunOutcome(correct, 10, 2);

    const result = {
      ok: true,
      correct,
      expectedRomaji,
      char: targetChar,
      chosenRomaji: romaji,
      gameOver,
    };
    lastFeedback = result;
    return result;
  }

  function submitWordBuild() {
    if (gameOver || !question || question.type !== MODES.WORD_BUILD || question.answered) {
      return {
        ok: false,
        correct: false,
        expectedHiragana: question?.word?.hiragana || '',
        builtHiragana: '',
        word: question?.word || null,
        gameOver,
      };
    }

    const builtHiragana = question.selectedTiles.map((t) => t.char).join('');
    const expectedHiragana = question.word.hiragana;
    const correct = builtHiragana === expectedHiragana;

    question.answered = true;
    const uniqueChars = new Set(question.word.chars);
    for (const ch of uniqueChars) {
      recordKanaResult(ch, correct);
    }
    applyRunOutcome(correct, 20, 3);

    const result = {
      ok: true,
      correct,
      expectedHiragana,
      builtHiragana,
      word: question.word,
      gameOver,
    };
    lastFeedback = result;
    return result;
  }

  function toggleWordTile(tileId) {
    if (gameOver || !question || question.type !== MODES.WORD_BUILD || question.answered) {
      return { ok: false, gameOver };
    }

    const tile = question.tiles.find((t) => t.id === tileId);
    if (!tile) return { ok: false, gameOver };

    if (tile.used) {
      tile.used = false;
      question.selectedTiles = question.selectedTiles.filter((t) => t.id !== tileId);
      return {
        ok: true,
        action: 'removed',
        autoChecked: false,
        selectedTiles: [...question.selectedTiles],
        gameOver,
      };
    }

    if (question.selectedTiles.length >= question.word.chars.length) {
      return {
        ok: false,
        action: 'full',
        selectedTiles: [...question.selectedTiles],
        gameOver,
      };
    }

    tile.used = true;
    question.selectedTiles.push({ id: tile.id, char: tile.char });

    if (question.selectedTiles.length === question.word.chars.length) {
      const checkResult = submitWordBuild();
      return {
        ...checkResult,
        action: 'added',
        autoChecked: true,
        selectedTiles: [...question.selectedTiles],
      };
    }

    return {
      ok: true,
      action: 'added',
      autoChecked: false,
      selectedTiles: [...question.selectedTiles],
      gameOver,
    };
  }

  function undoWordTile() {
    if (gameOver || !question || question.type !== MODES.WORD_BUILD || question.answered) {
      return { ok: false, selectedTiles: question?.selectedTiles || [] };
    }
    if (question.selectedTiles.length === 0) {
      return { ok: false, selectedTiles: [] };
    }

    const last = question.selectedTiles.pop();
    const tile = question.tiles.find((t) => t.id === last.id);
    if (tile) tile.used = false;

    return {
      ok: true,
      removedTile: last,
      selectedTiles: [...question.selectedTiles],
    };
  }

  function clearWordSelection() {
    if (gameOver || !question || question.type !== MODES.WORD_BUILD || question.answered) {
      return { ok: false, selectedTiles: question?.selectedTiles || [] };
    }

    for (const tile of question.tiles) {
      tile.used = false;
    }
    question.selectedTiles = [];

    return { ok: true, selectedTiles: [] };
  }

  function getWordHint() {
    if (gameOver || !question || question.type !== MODES.WORD_BUILD || question.answered) {
      return { ok: false };
    }

    const targetChars = question.word.chars;
    let mismatchIdx = 0;
    while (
      mismatchIdx < question.selectedTiles.length &&
      mismatchIdx < targetChars.length &&
      question.selectedTiles[mismatchIdx].char === targetChars[mismatchIdx]
    ) {
      mismatchIdx += 1;
    }

    if (mismatchIdx >= targetChars.length) {
      return { ok: false };
    }

    // Remove any incorrect trailing tiles from mismatchIdx onward
    while (question.selectedTiles.length > mismatchIdx) {
      const removed = question.selectedTiles.pop();
      const t = question.tiles.find((tile) => tile.id === removed.id);
      if (t) t.used = false;
    }

    const neededChar = targetChars[mismatchIdx];
    const matchingTile = question.tiles.find(
      (t) => !t.used && t.char === neededChar
    );
    if (!matchingTile) return { ok: false };

    question.hintRevealed += 1;
    const toggleResult = toggleWordTile(matchingTile.id);
    return {
      ...toggleResult,
      hintChar: neededChar,
      hintIndex: mismatchIdx,
    };
  }

  function submitWordTyping(userText) {
    if (gameOver || !question || question.type !== MODES.WORD_TYPE || question.answered) {
      return {
        ok: false,
        correct: false,
        expectedRomaji: question?.word?.romaji || '',
        word: question?.word || null,
        gameOver,
      };
    }

    const normInput = normalizeRomaji(userText);
    const canonInput = canonicalizeRomaji(userText);

    const acceptedList = [
      question.word.romaji,
      ...(question.word.accepted || []),
    ];

    const correct =
      normInput.length > 0 &&
      acceptedList.some((acc) => {
        const normAcc = normalizeRomaji(acc);
        const canonAcc = canonicalizeRomaji(acc);
        return normInput === normAcc || canonInput === canonAcc;
      });

    question.answered = true;
    const uniqueChars = new Set(question.word.chars);
    for (const ch of uniqueChars) {
      recordKanaResult(ch, correct);
    }
    applyRunOutcome(correct, 25, 4);

    const result = {
      ok: true,
      correct,
      expectedRomaji: question.word.romaji,
      userInput: userText,
      word: question.word,
      gameOver,
    };
    lastFeedback = result;
    return result;
  }

  function resetProgress() {
    save = resetDojoSave();
    recentMissCounts.clear();
    lastKanaChar = null;
    lastWordId = null;
    return restartRun();
  }

  // Initialize with a first question
  nextQuestion();

  return {
    getState,
    setMode,
    setTempo,
    setEnabledRows,
    setIncludeDakuten,
    restartRun,
    nextQuestion,
    submitKanaChoice,
    toggleWordTile,
    undoWordTile,
    clearWordSelection,
    getWordHint,
    submitWordBuild,
    submitWordTyping,
    getMasteryMap,
    resetProgress,
  };
}
