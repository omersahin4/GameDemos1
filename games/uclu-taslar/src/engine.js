import { LEVELS, TILE_TYPES, getLevelById } from './levels.js';

export const TRAY_CAPACITY = 7;
export const STORAGE_KEY = 'uclu_taslar_progress_v1';
export const GOLDEN_BONUS_POINTS = 350;

const OVERLAP_THRESHOLD = 0.85;
const SIDE_Y_THRESHOLD = 0.85;
const SIDE_X_MIN = 0.55;
const SIDE_X_MAX = 1.25;
const MIN_UNFROZEN_OPEN_TILES = 6;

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

/**
 * Top-blocking check: is `lower` covered from above by `upper`?
 */
function isTopBlockedBy(lower, upper) {
  return (
    upper.layer > lower.layer &&
    Math.abs(lower.x - upper.x) < OVERLAP_THRESHOLD &&
    Math.abs(lower.y - upper.y) < OVERLAP_THRESHOLD
  );
}

/**
 * Returns true if any other remaining tile covers `tile` from a higher layer.
 */
function isTopCovered(tile, boardTiles) {
  for (const other of boardTiles) {
    if (other.id !== tile.id && isTopBlockedBy(tile, other)) {
      return true;
    }
  }
  return false;
}

/**
 * Classic Mahjong blocking check:
 *  a) Top-covered ('top'): any other board tile on a higher layer overlaps within 0.85 in both x and y.
 *  b) Middle/Side-locked ('middle'): on the same layer (|dy| < 0.85), BOTH a left neighbor
 *     (dx in [-1.25, -0.55]) AND a right neighbor (dx in [0.55, 1.25]) are present.
 * Returns null if open, otherwise 'top' or 'middle'.
 */
export function getBlockedReason(tile, boardTiles) {
  let hasLeft = false;
  let hasRight = false;

  for (const other of boardTiles) {
    if (other.id === tile.id) continue;

    if (isTopBlockedBy(tile, other)) {
      return 'top';
    }

    if (other.layer === tile.layer && Math.abs(other.y - tile.y) < SIDE_Y_THRESHOLD) {
      const dx = other.x - tile.x;
      if (dx >= -SIDE_X_MAX && dx <= -SIDE_X_MIN) {
        hasLeft = true;
      } else if (dx >= SIDE_X_MIN && dx <= SIDE_X_MAX) {
        hasRight = true;
      }
    }
  }

  if (hasLeft && hasRight) {
    return 'middle';
  }
  return null;
}

/**
 * Recomputes `blocked` and `blockedReason` for all tiles.
 * When `revealFaceDown` is true, any board tile that is now unblocked (`!blocked`)
 * and `faceDown` immediately flips face-up (`faceDown = false`) and its ID is returned.
 */
function recomputeBlocked(tiles, { revealFaceDown = true } = {}) {
  const boardTiles = tiles.filter((t) => t.state === 'board');
  const flippedIds = [];

  for (const tile of tiles) {
    if (tile.state !== 'board') {
      tile.blocked = false;
      tile.blockedReason = null;
      continue;
    }

    const reason = getBlockedReason(tile, boardTiles);
    tile.blockedReason = reason;
    tile.blocked = reason !== null;

    if (revealFaceDown && !tile.blocked && tile.faceDown) {
      tile.faceDown = false;
      flippedIds.push(tile.id);
    }
  }

  return flippedIds;
}

function countUnblockedIfPicked(tile, boardTiles) {
  const remaining = boardTiles.filter((t) => t.id !== tile.id);
  let newlyFreed = 0;
  for (const other of remaining) {
    if (!other.blocked) continue;
    if (getBlockedReason(other, remaining) === null) {
      newlyFreed++;
    }
  }
  return newlyFreed;
}

/**
 * Generates a 100% guaranteed-solvable tile type assignment under the EXACT
 * Mahjong Top + Left/Right side-blocking rule using a forward-peel virtual-tray
 * simulation (virtual tray occupancy <= 5, strictly below TRAY_CAPACITY = 7).
 *
 * Returns `{ assignedTypes, openingSlotIndices, tripletSlotGroups }`.
 */
function dealGuaranteedSolvableTypes(level) {
  const layout = level.layout;
  const total = layout.length;
  const totalTriplets = Math.floor(total / 3);
  const clampedSymbols = Math.max(
    1,
    Math.min(level.symbolCount, TILE_TYPES.length, totalTriplets)
  );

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
    id: index + 1,
    index,
    x: slot.x,
    y: slot.y,
    layer: slot.layer,
  }));

  const assignedTypes = new Array(total).fill(0);
  const openingSlotIndices = [];
  const tripletSlotGroups = []; // [{ type, indices: [i1, i2, i3] }]

  function getOpenSlots() {
    const open = [];
    for (const a of remaining) {
      if (getBlockedReason(a, remaining) === null) {
        open.push(a);
      }
    }
    return open;
  }

  function removeSlot(slot) {
    const remIdx = remaining.findIndex((item) => item.index === slot.index);
    if (remIdx !== -1) remaining.splice(remIdx, 1);
    return slot;
  }

  function pickAndRemoveSlot(openSlots, preferHighLayer = true) {
    let chosenIdx = 0;
    if (preferHighLayer && openSlots.length > 1) {
      const weights = openSlots.map((s) => 1 + s.layer * 0.9);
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
    return removeSlot(openSlots[chosenIdx]);
  }

  let nextTripletPtr = 0;

  // Special grand finale touch: peel the 3 Crown Peak tiles (highest layer) as the
  // opening golden crown triplet (preferring Star or Heart symbol if present!).
  if (level.goldenOnCrownPeak) {
    const maxLayer = remaining.reduce((m, s) => Math.max(m, s.layer), 0);
    const peakSlots = remaining.filter((s) => s.layer === maxLayer);
    if (peakSlots.length === 3) {
      // Prefer Heart (11) or Star (7) for the Anne Tacı golden crown triplet
      const preferredIdx = tripletTypes.findIndex((t) => t === 11 || t === 7);
      if (preferredIdx > 0) {
        const tmp = tripletTypes[0];
        tripletTypes[0] = tripletTypes[preferredIdx];
        tripletTypes[preferredIdx] = tmp;
      }
      const sym = tripletTypes[nextTripletPtr++];
      const groupIndices = [];
      for (const peak of peakSlots) {
        // Ensure peak is open (it always is on maxLayer if <= 2 neighbors)
        removeSlot(peak);
        assignedTypes[peak.index] = sym;
        openingSlotIndices.push(peak.index);
        groupIndices.push(peak.index);
      }
      tripletSlotGroups.push({ type: sym, indices: groupIndices });
    }
  }

  // Opening guarantee: peel clean triplet(s) right from initially open Mahjong slots
  // so players always have welcoming, immediately clearable opening move(s).
  const openingCleanTriplets = level.difficulty === 'Kolay' ? 2 : 1;
  const alreadyPeeledOpening = tripletSlotGroups.length;

  for (
    let k = alreadyPeeledOpening;
    k < openingCleanTriplets && nextTripletPtr < tripletTypes.length;
    k++
  ) {
    const sym = tripletTypes[nextTripletPtr++];
    const groupIndices = [];
    for (let m = 0; m < 3 && remaining.length > 0; m++) {
      const openSlots = getOpenSlots();
      const slot = pickAndRemoveSlot(openSlots, true);
      assignedTypes[slot.index] = sym;
      if (openingSlotIndices.length < 3) {
        openingSlotIndices.push(slot.index);
      }
      groupIndices.push(slot.index);
    }
    tripletSlotGroups.push({ type: sym, indices: groupIndices });
  }

  // Interleaved virtual-tray peel for remaining triplets (max virtual tray occupancy <= 5)
  const isEasy = level.difficulty === 'Kolay';
  const maxActiveGroups = isEasy ? 2 : 3;
  const maxVirtualTray = isEasy ? 4 : 5;
  const activeGroups = []; // [{ type, indices }]

  while (remaining.length > 0) {
    const openSlots = getOpenSlots();
    const slot = pickAndRemoveSlot(openSlots, true);

    const virtualTrayCount = activeGroups.reduce((sum, g) => sum + g.indices.length, 0);
    const canOpenNew =
      nextTripletPtr < tripletTypes.length &&
      activeGroups.length < maxActiveGroups &&
      virtualTrayCount + 1 <= maxVirtualTray;

    let chosenGroup = null;

    if (activeGroups.length === 0) {
      chosenGroup = { type: tripletTypes[nextTripletPtr++], indices: [] };
      activeGroups.push(chosenGroup);
    } else if (canOpenNew && Math.random() < 0.45) {
      chosenGroup = { type: tripletTypes[nextTripletPtr++], indices: [] };
      activeGroups.push(chosenGroup);
    } else {
      const pairs = activeGroups.filter((g) => g.indices.length === 2);
      if (virtualTrayCount >= maxVirtualTray && pairs.length > 0) {
        chosenGroup = pairs[Math.floor(Math.random() * pairs.length)];
      } else {
        chosenGroup = activeGroups[Math.floor(Math.random() * activeGroups.length)];
      }
    }

    assignedTypes[slot.index] = chosenGroup.type;
    chosenGroup.indices.push(slot.index);

    if (chosenGroup.indices.length >= 3) {
      tripletSlotGroups.push({ type: chosenGroup.type, indices: chosenGroup.indices });
      const idx = activeGroups.indexOf(chosenGroup);
      if (idx !== -1) activeGroups.splice(idx, 1);
    }
  }

  return { assignedTypes, openingSlotIndices, tripletSlotGroups };
}

/**
 * Marks 3 tiles of 1 symbol with `golden = true` (Level 3+).
 * Prefers a symbol that appears exactly 3 times (impossible to split) and has
 * initially visible open tiles, or uses the top Crown Peak triplet on Level 25.
 */
function assignGoldenTriplet(tiles, level, tripletSlotGroups) {
  if (level.hasGolden === false) return;

  if (level.goldenOnCrownPeak) {
    const maxLayer = tiles.reduce((m, t) => Math.max(m, t.layer), 0);
    const peakTiles = tiles.filter((t) => t.layer === maxLayer);
    if (
      peakTiles.length === 3 &&
      peakTiles.every((t) => t.type === peakTiles[0].type)
    ) {
      for (const t of peakTiles) t.golden = true;
      return;
    }
  }

  // Group tiles by symbol type
  const byType = new Map();
  for (const t of tiles) {
    if (!byType.has(t.type)) byType.set(t.type, []);
    byType.get(t.type).push(t);
  }

  // Score each candidate triplet group:
  //  - Strongly prefer symbols with total count === 3 (so all tiles of that symbol are golden!)
  //  - Strongly prefer groups that have >= 1 initially open (!blocked) tile so players see gold immediately!
  let bestThree = null;
  let bestScore = -1;

  for (const grp of tripletSlotGroups) {
    if (grp.indices.length !== 3) continue;
    const trio = grp.indices.map((i) => tiles[i]);
    if (!trio.every((t) => t && t.type === trio[0].type)) continue;

    const totalOfType = byType.get(trio[0].type)?.length || 3;
    const openCount = trio.filter((t) => !t.blocked).length;
    const avgLayer = (trio[0].layer + trio[1].layer + trio[2].layer) / 3;

    const exactTripletBonus = totalOfType === 3 ? 60 : Math.max(0, 30 - totalOfType * 2);
    const visibilityBonus =
      openCount >= 3 ? 140 : openCount === 2 ? 120 : openCount === 1 ? 85 : 0;
    const score = exactTripletBonus + visibilityBonus + avgLayer * 4 + Math.random() * 2;

    if (score > bestScore) {
      bestScore = score;
      bestThree = trio;
    }
  }

  // Fallback: pick any symbol with >= 3 tiles
  if (!bestThree) {
    for (const list of byType.values()) {
      if (list.length >= 3) {
        const sorted = [...list].sort(
          (a, b) => Number(a.blocked) - Number(b.blocked) || b.layer - a.layer
        );
        bestThree = sorted.slice(0, 3);
        break;
      }
    }
  }

  if (bestThree) {
    for (const t of bestThree) {
      t.golden = true;
    }
  }
}

/**
 * Assigns Transparent Frozen Ice tiles (`iceHits: 1 | 2`) for Level 5+.
 * Guarantees:
 *  - Never leaves fewer than `MIN_UNFROZEN_OPEN_TILES` (6) unfrozen open tiles at start.
 *  - Keeps the opening clean triplet unfrozen so a first match is always reachable.
 *  - Places a visible subset on open tiles (with double-layer ice from Level 13+)
 *    and remaining ice on upper/lower top-covered layers (avoiding middle-locked tiles
 *    so Mahjong middle-locking stays crisp and unmistakable).
 */
function assignFrozenTiles(tiles, level, openingSlotIndices) {
  const targetIce = Math.max(0, Number(level.iceCount) || 0);
  if (targetIce <= 0) return;

  const targetDouble = Math.min(
    Math.max(0, Number(level.doubleIceCount) || 0),
    targetIce
  );

  const openingProtected = new Set(openingSlotIndices.map((idx) => idx + 1));
  const openTiles = tiles.filter((t) => !t.blocked);
  const maxOpenToFreeze = Math.max(0, openTiles.length - MIN_UNFROZEN_OPEN_TILES);

  const openCandidates = shuffleInPlace(
    openTiles.filter((t) => !t.golden && !openingProtected.has(t.id))
  );

  // Put ~40-50% of ice (at least 2 when room allows) on initially-open tiles so transparent
  // frozen tiles are immediately interactive & visible right from move 1!
  const desiredOpenIce = Math.min(
    maxOpenToFreeze,
    openCandidates.length,
    Math.min(targetIce, Math.max(2, Math.ceil(targetIce * 0.42)))
  );

  const chosenOpen = openCandidates.slice(0, desiredOpenIce);
  const chosenAll = [...chosenOpen];
  const chosenSet = new Set(chosenAll.map((t) => t.id));

  // Fill remaining ice quota primarily from top-covered tiles (preferring higher layers
  // so they emerge and crack progressively during the level)
  let remainingNeeded = targetIce - chosenAll.length;
  if (remainingNeeded > 0) {
    const topBlockedPool = tiles.filter(
      (t) =>
        t.blocked &&
        t.blockedReason === 'top' &&
        !t.golden &&
        !chosenSet.has(t.id)
    );
    // Shuffle within same layer, prefer higher layers slightly
    shuffleInPlace(topBlockedPool);
    topBlockedPool.sort((a, b) => b.layer - a.layer);

    for (const t of topBlockedPool) {
      if (remainingNeeded <= 0) break;
      chosenAll.push(t);
      chosenSet.add(t.id);
      remainingNeeded--;
    }
  }

  // Fallback pool if a layout has fewer top-covered tiles than remainingNeeded
  if (remainingNeeded > 0) {
    const fallbackPool = shuffleInPlace(
      tiles.filter(
        (t) =>
          t.blocked &&
          !t.golden &&
          !chosenSet.has(t.id)
      )
    );
    for (const t of fallbackPool) {
      if (remainingNeeded <= 0) break;
      chosenAll.push(t);
      chosenSet.add(t.id);
      remainingNeeded--;
    }
  }

  // Assign iceHits = 2 (double-layer ice) first, putting at least 1–2 on open frozen tiles
  // when available so players immediately see `❄2` frosted tiles from Level 13+!
  let doublesLeft = targetDouble;
  const openDoubleQuota = Math.min(
    doublesLeft,
    chosenOpen.length,
    Math.max(1, Math.ceil(targetDouble * 0.5))
  );

  for (let i = 0; i < chosenOpen.length; i++) {
    if (i < openDoubleQuota && doublesLeft > 0) {
      chosenOpen[i].iceHits = 2;
      doublesLeft--;
    } else {
      chosenOpen[i].iceHits = 1;
    }
  }

  const chosenBlocked = chosenAll.slice(chosenOpen.length);
  for (const t of chosenBlocked) {
    if (doublesLeft > 0) {
      t.iceHits = 2;
      doublesLeft--;
    } else {
      t.iceHits = 1;
    }
  }
}

/**
 * Marks a progressive percentage (`level.faceDownRatio`) of initially blocked,
 * non-frozen tiles as `faceDown = true`, preferring lower layers (`layer < maxLayer`)
 * and middle-locked tiles.
 */
function assignFaceDownTiles(tiles, level) {
  const ratio = Math.max(0, Math.min(0.85, Number(level.faceDownRatio) || 0));
  if (ratio <= 0) return;

  const maxLayer = tiles.reduce((m, t) => Math.max(m, t.layer), 0);

  // Eligible: strictly blocked, NOT frozen (transparent ice always reveals its symbol!),
  // and prefer non-golden tiles so golden tiles gleam visibly.
  const eligible = tiles.filter(
    (t) => t.state === 'board' && t.blocked && t.iceHits === 0 && !t.golden
  );
  if (eligible.length === 0) return;

  const targetCount = Math.max(1, Math.min(eligible.length, Math.round(eligible.length * ratio)));

  const middleTiles = shuffleInPlace(eligible.filter((t) => t.blockedReason === 'middle'));
  const lowerLayerTiles = shuffleInPlace(
    eligible.filter((t) => t.blockedReason !== 'middle' && t.layer < maxLayer)
  );
  const otherBlocked = shuffleInPlace(
    eligible.filter((t) => t.blockedReason !== 'middle' && t.layer >= maxLayer)
  );

  // Prioritize a visible mix of middle-locked tiles + lower-layer hidden tiles:
  // take up to half of middle-locked tiles (at least 1 when available) so players immediately
  // spot `?` mystery tiles AND also see some face-up middle-locked tiles, then fill from lower layers!
  const chosen = [];
  const chosenSet = new Set();

  const middleQuota =
    middleTiles.length > 0
      ? Math.min(middleTiles.length, Math.max(1, Math.ceil(middleTiles.length * 0.5)), targetCount)
      : 0;

  for (let i = 0; i < middleQuota; i++) {
    chosen.push(middleTiles[i]);
    chosenSet.add(middleTiles[i].id);
  }

  for (const t of lowerLayerTiles) {
    if (chosen.length >= targetCount) break;
    if (!chosenSet.has(t.id)) {
      chosen.push(t);
      chosenSet.add(t.id);
    }
  }

  for (const t of middleTiles.slice(middleQuota)) {
    if (chosen.length >= targetCount) break;
    if (!chosenSet.has(t.id)) {
      chosen.push(t);
      chosenSet.add(t.id);
    }
  }

  for (const t of otherBlocked) {
    if (chosen.length >= targetCount) break;
    if (!chosenSet.has(t.id)) {
      chosen.push(t);
      chosenSet.add(t.id);
    }
  }

  for (const t of chosen) {
    t.faceDown = true;
  }
}

function defaultProgress() {
  return { unlockedLevel: 1, levels: {}, medalEarned: false };
}

function cloneProgress(prog) {
  const levelsCopy = {};
  for (const [k, v] of Object.entries(prog.levels || {})) {
    levelsCopy[k] = { stars: v.stars || 0, bestScore: v.bestScore || 0 };
  }
  return {
    unlockedLevel: Math.max(1, Math.min(LEVELS.length, Number(prog.unlockedLevel) || 1)),
    levels: levelsCopy,
    medalEarned: Boolean(prog.medalEarned),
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
  let hintsUsed = 0;
  let undosUsed = 0;
  let shufflesUsed = 0;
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

    const isFinalLevel = levelId >= LEVELS.length;
    const prevMedal = Boolean(prog.medalEarned);
    let justEarnedMedal = false;
    if (isFinalLevel) {
      prog.medalEarned = true;
      justEarnedMedal = !prevMedal;
    }

    memoryProgress = prog;
    safeWriteStorage(prog);

    return {
      progress: cloneProgress(prog),
      isFinalLevel,
      justEarnedMedal,
    };
  }

  function calculateStars() {
    const powerUpsUsed = hintsUsed + undosUsed + shufflesUsed;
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
      isFinalLevel: currentLevel.id === LEVELS.length,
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
      .filter((t) => t.state === 'board' && !t.blocked && t.iceHits === 0)
      .map((t) => ({ ...t }));
  }

  function loadLevel(levelId = 1) {
    currentLevel = getLevelById(levelId);
    const { assignedTypes, openingSlotIndices, tripletSlotGroups } =
      dealGuaranteedSolvableTypes(currentLevel);

    tiles = currentLevel.layout.map((slot, idx) => ({
      id: idx + 1,
      type: assignedTypes[idx],
      x: slot.x,
      y: slot.y,
      layer: slot.layer,
      blocked: false,
      blockedReason: null,
      faceDown: false,
      iceHits: 0,
      golden: false,
      state: 'board',
    }));

    tileById = new Map();
    for (const t of tiles) {
      tileById.set(t.id, t);
    }

    // 1. Compute initial Mahjong Top + Left/Right blocked status
    recomputeBlocked(tiles, { revealFaceDown: false });

    // 2. Assign Golden Bonus Triplet (Level 3+)
    assignGoldenTriplet(tiles, currentLevel, tripletSlotGroups);

    // 3. Assign Transparent Frozen Ice tiles (Level 5+, double-layer ice from Level 13+)
    assignFrozenTiles(tiles, currentLevel, openingSlotIndices);

    // 4. Assign Face-Down Mystery tiles (only on blocked, non-frozen tiles!)
    assignFaceDownTiles(tiles, currentLevel);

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
    hintsUsed = 0;
    undosUsed = 0;
    shufflesUsed = 0;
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
    if (tile.iceHits > 0) {
      return { ok: false, reason: 'frozen', tile: { ...tile } };
    }
    if (tile.blocked) {
      return {
        ok: false,
        reason: 'blocked',
        blockedReason: tile.blockedReason,
        tile: { ...tile },
      };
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
    tile.blockedReason = null;
    tile.faceDown = false;

    const flippedIds = recomputeBlocked(tiles, { revealFaceDown: true });

    moves += 1;
    hintTileId = null;
    undoStack.push(tile.id);

    const willMatch = findMatchGroupInTray() !== null;

    return {
      ok: true,
      tile: { ...tile },
      trayIndex,
      willMatch,
      flippedIds,
    };
  }

  function resolveMatches() {
    const isFinalLevel = currentLevel.id === LEVELS.length;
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
        t.blockedReason = null;
      }

      // Remove matched IDs from undo history so completed matches cannot be undone
      undoStack = undoStack.filter((id) => !matchedIdSet.has(id));

      combo += 1;
      if (combo > maxCombo) maxCombo = combo;
      nonMatchStreak = 0;

      // Golden Bonus Triplet: +350 extra score & +1 free Hint!
      const goldenBonus =
        matchedTiles.length === 3 && matchedTiles.every((t) => t.golden);
      const basePoints = 100 * combo;
      const goldenPoints = goldenBonus ? GOLDEN_BONUS_POINTS : 0;
      const points = basePoints + goldenPoints;
      score += points;

      if (goldenBonus) {
        hintsLeft += 1;
      }

      // Melt/crack transparent ice on every 3-tile match
      const boardTiles = tiles.filter((t) => t.state === 'board');
      const frozenBoardTiles = boardTiles.filter((t) => t.iceHits > 0);
      const iceEvents = [];

      if (frozenBoardTiles.length > 0) {
        const hasUnfrozenOpen = boardTiles.some(
          (t) => !t.blocked && t.iceHits === 0
        );
        const meltTargets = hasUnfrozenOpen
          ? frozenBoardTiles.filter((t) => !isTopCovered(t, boardTiles))
          : frozenBoardTiles;

        const eventByTileId = new Map();
        for (const t of meltTargets) {
          const prevHits = t.iceHits;
          t.iceHits = Math.max(0, t.iceHits - 1);
          const ev = {
            tileId: t.id,
            x: t.x,
            y: t.y,
            layer: t.layer,
            prevHits,
            remainingHits: t.iceHits,
          };
          iceEvents.push(ev);
          eventByTileId.set(t.id, ev);
        }

        // Deadlock safety net: if board still has tiles but ZERO unfrozen open tiles
        // remain after cracking (e.g., all open tiles were iceHits=2 -> 1), shatter open ice!
        if (!boardTiles.some((t) => !t.blocked && t.iceHits === 0)) {
          const openFrozen = boardTiles.filter((t) => !t.blocked && t.iceHits > 0);
          for (const t of openFrozen) {
            const existing = eventByTileId.get(t.id);
            if (existing) {
              t.iceHits = 0;
              existing.remainingHits = 0;
            } else {
              const prevHits = t.iceHits;
              t.iceHits = 0;
              iceEvents.push({
                tileId: t.id,
                x: t.x,
                y: t.y,
                layer: t.layer,
                prevHits,
                remainingHits: 0,
              });
            }
          }
        }
      }

      let justEarnedMedal = false;
      if (getBoardCount() === 0 && tray.length === 0) {
        status = 'won';
        stars = calculateStars();
        const saveRes = saveWinProgress(currentLevel.id, stars, score);
        justEarnedMedal = saveRes.justEarnedMedal;
      }

      return {
        matched: true,
        matchedTiles: matchedTiles.map((t) => ({ ...t })),
        matchedIndices,
        tileType: match.type,
        points,
        basePoints,
        goldenBonus,
        goldenPoints,
        iceEvents,
        combo,
        status,
        stars,
        isFinalLevel,
        justEarnedMedal,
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
      basePoints: 0,
      goldenBonus: false,
      goldenPoints: 0,
      iceEvents: [],
      combo,
      status,
      stars,
      isFinalLevel,
      justEarnedMedal: false,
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
    const flippedIds = recomputeBlocked(tiles, { revealFaceDown: true });

    if (status === 'lost') {
      status = 'playing';
    }

    hintTileId = null;
    undosLeft -= 1;
    undosUsed += 1;

    return {
      ok: true,
      tile: { ...tile },
      flippedIds,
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
    // Strictly suggest only unblocked, unfrozen open tiles!
    const openTiles = boardTiles.filter((t) => !t.blocked && t.iceHits === 0);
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

    // 5. Fallback: any open unfrozen tile (prefer highest unblocking potential)
    if (!chosen) {
      chosen = pickBestCandidate(openTiles, boardTiles);
    }

    hintsLeft -= 1;
    hintsUsed += 1;
    hintTileId = chosen.id;

    return {
      ok: true,
      tileId: chosen.id,
    };
  }

  function scoreShuffleCandidate(boardTiles, candidatePairs, trayCounts) {
    const openCounts = new Map();
    for (let i = 0; i < boardTiles.length; i++) {
      if (!boardTiles[i].blocked && boardTiles[i].iceHits === 0) {
        const sym = candidatePairs[i].type;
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

    // Keep (type, golden) paired together so the 3 golden tiles ALWAYS stay the same symbol!
    const originalPairs = boardTiles.map((t) => ({ type: t.type, golden: t.golden }));
    const allSame = originalPairs.every(
      (p) => p.type === originalPairs[0].type && p.golden === originalPairs[0].golden
    );

    let bestPairs = null;
    let bestScore = -1;

    for (let attempt = 0; attempt < 20; attempt++) {
      const candidate = shuffleInPlace(originalPairs.map((p) => ({ ...p })));
      const changed =
        allSame ||
        candidate.some(
          (p, i) => p.type !== originalPairs[i].type || p.golden !== originalPairs[i].golden
        );
      const quality = scoreShuffleCandidate(boardTiles, candidate, trayCounts);
      const totalScore = quality * 10 + (changed ? 1 : 0);

      if (totalScore > bestScore) {
        bestScore = totalScore;
        bestPairs = candidate;
      }
      if (quality >= 3 && changed) {
        break;
      }
    }

    if (bestPairs) {
      for (let i = 0; i < boardTiles.length; i++) {
        boardTiles[i].type = bestPairs[i].type;
        boardTiles[i].golden = bestPairs[i].golden;
      }
    }

    shufflesLeft -= 1;
    shufflesUsed += 1;
    hintTileId = null;

    return { ok: true };
  }

  /**
   * Persists a level win directly (useful for testing/QA hooks like Level 25 medal unlock).
   */
  function saveLevelResult(levelId, earnedStars = 3, finalScore = 1000) {
    return saveWinProgress(levelId, earnedStars, finalScore);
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
    saveLevelResult,
  };
}
