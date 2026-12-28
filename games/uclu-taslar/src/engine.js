import { LEVELS, TILE_TYPES, getLevelById } from './levels.js';

export const TRAY_CAPACITY = 7;
export const STORAGE_KEY = 'uclu_taslar_progress_v1';

const OVERLAP_THRESHOLD = 0.85;
const INITIAL_HINTS = 3;
const INITIAL_UNDOS = 3;
const INITIAL_SHUFFLES = 3;

function shuffleInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function isBlockedBy(lower, upper) {
  return (
    upper.layer > lower.layer &&
    Math.abs(lower.x - upper.x) < OVERLAP_THRESHOLD &&
    Math.abs(lower.y - upper.y) < OVERLAP_THRESHOLD
  );
}

function recomputeBlocked(tiles) {
  const boardTiles = tiles.filter((t) => t.state === 'board');
  for (const tile of tiles) {
    if (tile.state !== 'board') {
      tile.blocked = false;
      continue;
    }
    let blocked = false;
    for (const other of boardTiles) {
      if (other.id !== tile.id && isBlockedBy(tile, other)) {
        blocked = true;
        break;
      }
    }
    tile.blocked = blocked;
  }
}

function countUnblockedIfPicked(tile, boardTiles) {
  let newlyFreed = 0;
  for (const lower of boardTiles) {
    if (lower.id === tile.id || !isBlockedBy(lower, tile)) continue;
    let blockedByAnother = false;
    for (const other of boardTiles) {
      if (other.id !== tile.id && other.id !== lower.id && isBlockedBy(lower, other)) {
        blockedByAnother = true;
        break;
      }
    }
    if (!blockedByAnother) newlyFreed++;
  }
  return newlyFreed;
}

/**
 * Generates a 100% guaranteed-solvable tile type assignment using a
 * forward-peel virtual-tray simulation:
 * Every triplet is peeled strictly from currently-open slots while keeping
 * virtual tray occupancy <= 5 (well below TRAY_CAPACITY = 7), guaranteeing
 * a valid solution path AND welcoming opening triplets.
 */
function dealGuaranteedSolvableTypes(layout, symbolCount, difficulty) {
  const total = layout.length;
  const totalTriplets = Math.floor(total / 3);
  const clampedSymbols = Math.max(1, Math.min(symbolCount, TILE_TYPES.length, totalTriplets));

  // Build balanced list of triplet symbol IDs (each symbol appears evenly)
  const tripletTypes = [];
  const basePerSymbol = Math.floor(totalTriplets / clampedSymbols);
  const extraSymbols = totalTriplets % clampedSymbols;
  const symbolOrder = [];
  for (let s = 0; s < clampedSymbols; s++) symbolOrder.push(s);
  shuffleInPlace(symbolOrder);

  for (let i = 0; i < clampedSymbols; i++) {
    const sym = symbolOrder[i];
    const count = basePerSymbol + (i < extraSymbols ? 1 : 0);
    for (let k = 0; k < count; k++) {
      tripletTypes.push(sym);
    }
  }
  shuffleInPlace(tripletTypes);

  const remaining = layout.map((slot, index) => ({
    index,
    x: slot.x,
    y: slot.y,
    layer: slot.layer,
  }));

  const assignedTypes = new Array(total).fill(0);

  function getOpenSlots() {
    const open = [];
    for (const a of remaining) {
      let blocked = false;
      for (const b of remaining) {
        if (b.index !== a.index && isBlockedBy(a, b)) {
          blocked = true;
          break;
        }
      }
      if (!blocked) open.push(a);
    }
    return open;
  }

  function pickAndRemoveSlot(openSlots, preferHighLayer = true) {
    // Weight higher layers slightly so pyramids peel naturally from top down
    let chosenIdx = 0;
    if (preferHighLayer && openSlots.length > 1) {
      const weights = openSlots.map((s) => 1 + s.layer * 0.85);
      const totalWeight = weights.reduce((acc, w) => acc + w, 0);
      let r = Math.random() * totalWeight;
      for (let i = 0; i < openSlots.length; i++) {
        r -= weights[i];
        if (r <= 0) {
          chosenIdx = i;
          break;
        }
      }
    } else {
      chosenIdx = Math.floor(Math.random() * openSlots.length);
    }
    const chosen = openSlots[chosenIdx];
    const remIdx = remaining.findIndex((item) => item.index === chosen.index);
    if (remIdx !== -1) remaining.splice(remIdx, 1);
    return chosen;
  }

  // Opening guarantee: peel 1 clean triplet on Kolay/Orta right from the top
  // so players always see an encouraging, immediately clearable match!
  const openingCleanTriplets = difficulty === 'Kolay' ? 2 : 1;
  let nextTripletPtr = 0;

  for (let k = 0; k < openingCleanTriplets && nextTripletPtr < tripletTypes.length; k++) {
    const sym = tripletTypes[nextTripletPtr++];
    for (let m = 0; m < 3 && remaining.length > 0; m++) {
      const openSlots = getOpenSlots();
      const slot = pickAndRemoveSlot(openSlots, true);
      assignedTypes[slot.index] = sym;
    }
  }

  // Interleaved virtual-tray peel for remaining triplets (max virtual tray occupancy <= 5)
  const maxActiveGroups = difficulty === 'Kolay' ? 2 : 3;
  const maxVirtualTray = difficulty === 'Kolay' ? 4 : 5;
  const activeGroups = []; // [{ type, placed }]

  while (remaining.length > 0) {
    const openSlots = getOpenSlots();
    const slot = pickAndRemoveSlot(openSlots, true);

    const virtualTrayCount = activeGroups.reduce((sum, g) => sum + g.placed, 0);
    const canOpenNew =
      nextTripletPtr < tripletTypes.length &&
      activeGroups.length < maxActiveGroups &&
      virtualTrayCount + 1 <= maxVirtualTray;

    let chosenGroup = null;

    if (activeGroups.length === 0) {
      chosenGroup = { type: tripletTypes[nextTripletPtr++], placed: 0 };
      activeGroups.push(chosenGroup);
    } else if (canOpenNew && Math.random() < 0.45) {
      chosenGroup = { type: tripletTypes[nextTripletPtr++], placed: 0 };
      activeGroups.push(chosenGroup);
    } else {
      // Pick one of the active groups; if tray is near limit, favor completing a pair (placed === 2)
      const pairs = activeGroups.filter((g) => g.placed === 2);
      if (virtualTrayCount >= maxVirtualTray && pairs.length > 0) {
        chosenGroup = pairs[Math.floor(Math.random() * pairs.length)];
      } else {
        chosenGroup = activeGroups[Math.floor(Math.random() * activeGroups.length)];
      }
    }

    assignedTypes[slot.index] = chosenGroup.type;
    chosenGroup.placed += 1;

    if (chosenGroup.placed >= 3) {
      const idx = activeGroups.indexOf(chosenGroup);
      if (idx !== -1) activeGroups.splice(idx, 1);
    }
  }

  return assignedTypes;
}

function defaultProgress() {
  return { unlockedLevel: 1, levels: {} };
}

function cloneProgress(prog) {
  const levelsCopy = {};
  for (const [k, v] of Object.entries(prog.levels || {})) {
    levelsCopy[k] = { stars: v.stars || 0, bestScore: v.bestScore || 0 };
  }
  return {
    unlockedLevel: Math.max(1, Math.min(LEVELS.length, Number(prog.unlockedLevel) || 1)),
    levels: levelsCopy,
  };
}

function safeReadStorage() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return cloneProgress(parsed);
  } catch {
    return null;
  }
}

function safeWriteStorage(progress) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage errors (private mode / quota / Node)
  }
}

export function createGameEngine() {
  let memoryProgress = safeReadStorage() || defaultProgress();
  let currentLevel = LEVELS[0];
  let tiles = [];
  let tileById = new Map();
  let tray = [];
  let undoStack = [];
  let status = 'playing';
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let nonMatchStreak = 0;
  let moves = 0;
  let hintsLeft = INITIAL_HINTS;
  let undosLeft = INITIAL_UNDOS;
  let shufflesLeft = INITIAL_SHUFFLES;
  let hintTileId = null;
  let stars = 0;

  function getProgress() {
    const stored = safeReadStorage();
    if (stored) {
      memoryProgress = stored;
    }
    return cloneProgress(memoryProgress);
  }

  function saveWinProgress(levelId, earnedStars, finalScore) {
    const prog = getProgress();
    const prev = prog.levels[levelId] || { stars: 0, bestScore: 0 };
    prog.levels[levelId] = {
      stars: Math.max(prev.stars, earnedStars),
      bestScore: Math.max(prev.bestScore, finalScore),
    };
    const nextUnlocked = Math.min(LEVELS.length, Math.max(prog.unlockedLevel, levelId + 1));
    prog.unlockedLevel = nextUnlocked;
    memoryProgress = prog;
    safeWriteStorage(prog);
  }

  function calculateStars() {
    const powerUpsUsed =
      (INITIAL_HINTS - hintsLeft) +
      (INITIAL_UNDOS - undosLeft) +
      (INITIAL_SHUFFLES - shufflesLeft);
    if (powerUpsUsed <= 1) return 3;
    if (powerUpsUsed <= 3) return 2;
    return 1;
  }

  function getBoardCount() {
    let count = 0;
    for (const t of tiles) {
      if (t.state === 'board') count++;
    }
    return count;
  }

  function getState() {
    return {
      levelId: currentLevel.id,
      levelName: currentLevel.name,
      difficulty: currentLevel.difficulty,
      totalLevels: LEVELS.length,
      status,
      tiles: tiles.map((t) => ({ ...t })),
      tray: [...tray],
      boardCount: getBoardCount(),
      totalTiles: tiles.length,
      score,
      combo,
      maxCombo,
      moves,
      hintsLeft,
      undosLeft,
      shufflesLeft,
      hintTileId,
      stars,
      progress: getProgress(),
    };
  }

  function getOpenTiles() {
    return tiles
      .filter((t) => t.state === 'board' && !t.blocked)
      .map((t) => ({ ...t }));
  }

  function loadLevel(levelId = 1) {
    currentLevel = getLevelById(levelId);
    const assignedTypes = dealGuaranteedSolvableTypes(
      currentLevel.layout,
      currentLevel.symbolCount,
      currentLevel.difficulty
    );

    tiles = currentLevel.layout.map((slot, idx) => ({
      id: idx + 1,
      type: assignedTypes[idx],
      x: slot.x,
      y: slot.y,
      layer: slot.layer,
      blocked: false,
      state: 'board',
    }));

    tileById = new Map();
    for (const t of tiles) {
      tileById.set(t.id, t);
    }

    recomputeBlocked(tiles);

    tray = [];
    undoStack = [];
    status = 'playing';
    score = 0;
    combo = 0;
    maxCombo = 0;
    nonMatchStreak = 0;
    moves = 0;
    hintsLeft = INITIAL_HINTS;
    undosLeft = INITIAL_UNDOS;
    shufflesLeft = INITIAL_SHUFFLES;
    hintTileId = null;
    stars = 0;

    return getState();
  }

  function findMatchGroupInTray() {
    const byType = new Map();
    for (let i = 0; i < tray.length; i++) {
      const id = tray[i];
      const tile = tileById.get(id);
      if (!tile) continue;
      if (!byType.has(tile.type)) byType.set(tile.type, []);
      byType.get(tile.type).push({ index: i, tile });
    }
    for (const [type, entries] of byType.entries()) {
      if (entries.length >= 3) {
        return { type, entries: entries.slice(0, 3) };
      }
    }
    return null;
  }

  function pickTile(tileId) {
    if (status !== 'playing') {
      return { ok: false, reason: 'not_playing' };
    }
    if (tray.length >= TRAY_CAPACITY) {
      return { ok: false, reason: 'tray_full' };
    }
    const tile = tileById.get(tileId);
    if (!tile || tile.state !== 'board') {
      return { ok: false, reason: 'not_on_board' };
    }
    if (tile.blocked) {
      return { ok: false, reason: 'blocked' };
    }

    // Insert right after the last matching tile in the tray (classic Triple Tile UX)
    let lastMatchIndex = -1;
    for (let i = 0; i < tray.length; i++) {
      const existing = tileById.get(tray[i]);
      if (existing && existing.type === tile.type) {
        lastMatchIndex = i;
      }
    }
    const trayIndex = lastMatchIndex !== -1 ? lastMatchIndex + 1 : tray.length;
    tray.splice(trayIndex, 0, tile.id);

    tile.state = 'tray';
    tile.blocked = false;
    recomputeBlocked(tiles);

    moves += 1;
    hintTileId = null;
    undoStack.push(tile.id);

    const willMatch = findMatchGroupInTray() !== null;

    return {
      ok: true,
      tile: { ...tile },
      trayIndex,
      willMatch,
    };
  }

  function resolveMatches() {
    const match = findMatchGroupInTray();
    if (match) {
      const matchedTiles = match.entries.map((e) => e.tile);
      const matchedIndices = match.entries.map((e) => e.index);
      const matchedIdSet = new Set(matchedTiles.map((t) => t.id));

      // Remove matched tiles from tray
      tray = tray.filter((id) => !matchedIdSet.has(id));
      for (const t of matchedTiles) {
        t.state = 'matched';
        t.blocked = false;
      }

      // Remove matched IDs from undo history so completed matches cannot be undone
      undoStack = undoStack.filter((id) => !matchedIdSet.has(id));

      combo += 1;
      if (combo > maxCombo) maxCombo = combo;
      nonMatchStreak = 0;

      const points = 100 * combo;
      score += points;

      if (getBoardCount() === 0 && tray.length === 0) {
        status = 'won';
        stars = calculateStars();
        saveWinProgress(currentLevel.id, stars, score);
      }

      return {
        matched: true,
        matchedTiles: matchedTiles.map((t) => ({ ...t })),
        matchedIndices,
        tileType: match.type,
        points,
        combo,
        status,
        stars,
      };
    }

    // Non-matching pick: decay combo after 4 consecutive non-matching picks
    nonMatchStreak += 1;
    if (nonMatchStreak >= 4) {
      combo = 0;
    }

    if (status === 'playing' && tray.length >= TRAY_CAPACITY) {
      status = 'lost';
    }

    return {
      matched: false,
      matchedTiles: [],
      matchedIndices: [],
      tileType: null,
      points: 0,
      combo,
      status,
      stars,
    };
  }

  function undo() {
    if (undosLeft <= 0) {
      return { ok: false, tile: null, reason: 'no_undos_left' };
    }
    if (status !== 'playing' && status !== 'lost') {
      return { ok: false, tile: null, reason: 'not_allowed' };
    }

    let targetId = null;
    while (undoStack.length > 0) {
      const candidateId = undoStack.pop();
      if (tray.includes(candidateId)) {
        targetId = candidateId;
        break;
      }
    }

    if (targetId === null) {
      return { ok: false, tile: null, reason: 'nothing_to_undo' };
    }

    const tile = tileById.get(targetId);
    tray = tray.filter((id) => id !== targetId);
    tile.state = 'board';
    recomputeBlocked(tiles);

    if (status === 'lost') {
      status = 'playing';
    }

    hintTileId = null;
    undosLeft -= 1;

    return {
      ok: true,
      tile: { ...tile },
    };
  }

  function pickBestCandidate(candidates, boardTiles) {
    if (candidates.length === 1) return candidates[0];
    return [...candidates].sort((a, b) => {
      const freedDiff =
        countUnblockedIfPicked(b, boardTiles) - countUnblockedIfPicked(a, boardTiles);
      if (freedDiff !== 0) return freedDiff;
      if (b.layer !== a.layer) return b.layer - a.layer;
      return a.id - b.id;
    })[0];
  }

  function useHint() {
    if (status !== 'playing') {
      return { ok: false, tileId: null, reason: 'not_playing' };
    }
    if (hintsLeft <= 0) {
      return { ok: false, tileId: null, reason: 'no_hints_left' };
    }

    const boardTiles = tiles.filter((t) => t.state === 'board');
    const openTiles = boardTiles.filter((t) => !t.blocked);
    if (openTiles.length === 0) {
      return { ok: false, tileId: null, reason: 'no_open_tiles' };
    }

    const trayCounts = new Map();
    for (const id of tray) {
      const t = tileById.get(id);
      if (!t) continue;
      trayCounts.set(t.type, (trayCounts.get(t.type) || 0) + 1);
    }

    const openByType = new Map();
    for (const t of openTiles) {
      if (!openByType.has(t.type)) openByType.set(t.type, []);
      openByType.get(t.type).push(t);
    }

    const boardCountByType = new Map();
    for (const t of boardTiles) {
      boardCountByType.set(t.type, (boardCountByType.get(t.type) || 0) + 1);
    }

    let chosen = null;

    // 1. Completes a pair already in the tray
    const completesPair = openTiles.filter((t) => (trayCounts.get(t.type) || 0) === 2);
    if (completesPair.length > 0) {
      chosen = pickBestCandidate(completesPair, boardTiles);
    }

    // 2. Matches a single tile in the tray if another matching tile is reachable
    if (!chosen) {
      const matchesSingleWithOpenTwin = openTiles.filter(
        (t) =>
          (trayCounts.get(t.type) || 0) === 1 &&
          (openByType.get(t.type)?.length || 0) >= 2
      );
      if (matchesSingleWithOpenTwin.length > 0) {
        chosen = pickBestCandidate(matchesSingleWithOpenTwin, boardTiles);
      } else {
        const matchesSingleReachable = openTiles.filter(
          (t) =>
            (trayCounts.get(t.type) || 0) === 1 &&
            (boardCountByType.get(t.type) || 0) >= 2
        );
        if (matchesSingleReachable.length > 0) {
          chosen = pickBestCandidate(matchesSingleReachable, boardTiles);
        }
      }
    }

    // 3. Symbol that has >= 3 open tiles on board
    if (!chosen) {
      const openTripletTiles = openTiles.filter(
        (t) => (openByType.get(t.type)?.length || 0) >= 3
      );
      if (openTripletTiles.length > 0) {
        chosen = pickBestCandidate(openTripletTiles, boardTiles);
      }
    }

    // 4. Symbol that has >= 2 open tiles on board
    if (!chosen) {
      const openPairTiles = openTiles.filter(
        (t) => (openByType.get(t.type)?.length || 0) >= 2
      );
      if (openPairTiles.length > 0) {
        chosen = pickBestCandidate(openPairTiles, boardTiles);
      }
    }

    // 5. Fallback: any open tile (prefer highest unblocking potential)
    if (!chosen) {
      chosen = pickBestCandidate(openTiles, boardTiles);
    }

    hintsLeft -= 1;
    hintTileId = chosen.id;

    return {
      ok: true,
      tileId: chosen.id,
    };
  }

  function scoreShuffleCandidate(boardTiles, candidateTypes, trayCounts) {
    const openCounts = new Map();
    for (let i = 0; i < boardTiles.length; i++) {
      if (!boardTiles[i].blocked) {
        const sym = candidateTypes[i];
        openCounts.set(sym, (openCounts.get(sym) || 0) + 1);
      }
    }

    let bestScore = 0;
    for (const [sym, count] of openCounts.entries()) {
      const inTray = trayCounts.get(sym) || 0;
      if (inTray === 2 && count >= 1) bestScore = Math.max(bestScore, 4);
      else if (count >= 3) bestScore = Math.max(bestScore, 3);
      else if (inTray === 1 && count >= 2) bestScore = Math.max(bestScore, 3);
      else if (count >= 2) bestScore = Math.max(bestScore, 2);
      else if (inTray === 1 && count >= 1) bestScore = Math.max(bestScore, 1);
    }
    return bestScore;
  }

  function shuffle() {
    if (status !== 'playing') {
      return { ok: false, reason: 'not_playing' };
    }
    if (shufflesLeft <= 0) {
      return { ok: false, reason: 'no_shuffles_left' };
    }

    const boardTiles = tiles.filter((t) => t.state === 'board');
    if (boardTiles.length < 2) {
      return { ok: false, reason: 'not_enough_tiles' };
    }

    const trayCounts = new Map();
    for (const id of tray) {
      const t = tileById.get(id);
      if (!t) continue;
      trayCounts.set(t.type, (trayCounts.get(t.type) || 0) + 1);
    }

    const originalTypes = boardTiles.map((t) => t.type);
    const allSame = originalTypes.every((t) => t === originalTypes[0]);

    let bestTypes = null;
    let bestScore = -1;

    for (let attempt = 0; attempt < 20; attempt++) {
      const candidate = shuffleInPlace([...originalTypes]);
      const changed = allSame || candidate.some((t, i) => t !== originalTypes[i]);
      const quality = scoreShuffleCandidate(boardTiles, candidate, trayCounts);
      const totalScore = quality * 10 + (changed ? 1 : 0);

      if (totalScore > bestScore) {
        bestScore = totalScore;
        bestTypes = candidate;
      }
      if (quality >= 3 && changed) {
        break;
      }
    }

    if (bestTypes) {
      for (let i = 0; i < boardTiles.length; i++) {
        boardTiles[i].type = bestTypes[i];
      }
    }

    shufflesLeft -= 1;
    hintTileId = null;

    return { ok: true };
  }

  // Initialize Level 1 by default so getState() is always valid
  loadLevel(1);

  return {
    loadLevel,
    getState,
    getOpenTiles,
    pickTile,
    resolveMatches,
    undo,
    useHint,
    shuffle,
    getProgress,
  };
}
