import {
  CATEGORIES,
  PARTS,
  PARTS_BY_ID,
  createStarterRocket,
  createUnstableDemoRocket,
  loadSave,
  saveProgress,
} from './parts.js';
import {
  analyzeRocket,
  createFlightState,
  stepFlight,
  deployParachute,
  skipDescent as physicsSkipDescent,
} from './physics.js';
import { createRocketRenderer } from './renderer.js';
import { createRocketAudio } from './audio.js';

// ---------------------------------------------------------------------------
// DOM REFERENCES
// ---------------------------------------------------------------------------
const appShell = document.getElementById('app-shell');
const canvas = document.getElementById('rocket-canvas');

// Top bar
const hudPointsEl = document.getElementById('hud-points');
const hudHighScoreEl = document.getElementById('hud-highscore');
const btnSound = document.getElementById('btn-sound');
const soundIconEl = document.getElementById('sound-icon');
const modeBadgeEl = document.getElementById('mode-badge');
const btnMobileDrawer = document.getElementById('btn-mobile-drawer');

// Builder overlays
const builderOverlays = document.getElementById('builder-overlays');
const aeroStabilityBadge = document.getElementById('aero-stability-badge');
const aeroGaugeDot = document.getElementById('aero-gauge-dot');
const aeroTipEl = document.getElementById('aero-tip');
const aeroMassEl = document.getElementById('aero-mass');
const aeroTwrEl = document.getElementById('aero-twr');
const aeroServoEl = document.getElementById('aero-servo');
const aeroAlertEl = document.getElementById('aero-alert');

const btnToggleAero = document.getElementById('btn-toggle-aero');
const btnToggleSym = document.getElementById('btn-toggle-sym');
const btnPresetStarter = document.getElementById('btn-preset-starter');
const btnDeleteSelected = document.getElementById('btn-delete-selected');
const btnClear = document.getElementById('btn-clear');
const clearBtnLabel = document.getElementById('clear-btn-label');
const btnLaunch = document.getElementById('btn-launch');

// Right-side parts menu
const partsPanel = document.getElementById('parts-panel');
const btnCloseDrawer = document.getElementById('btn-close-drawer');
const categoryTabsEl = document.getElementById('category-tabs');
const partsListEl = document.getElementById('parts-list');

// Flight overlays
const flightOverlays = document.getElementById('flight-overlays');
const telAltEl = document.getElementById('tel-alt');
const telMaxAltEl = document.getElementById('tel-max-alt');
const telSpeedEl = document.getElementById('tel-speed');
const telTiltEl = document.getElementById('tel-tilt');
const telWindEl = document.getElementById('tel-wind');
const telChuteEl = document.getElementById('tel-chute');
const telServoBadge = document.getElementById('tel-servo-badge');
const telOrbPill = document.getElementById('tel-orb-pill');
const telSkyPtsEl = document.getElementById('tel-sky-pts');
const telBoostPill = document.getElementById('tel-boost-pill');
const telBoostersEl = document.getElementById('tel-boosters');
const telFuelLabel = document.getElementById('tel-fuel-label');
const telFuelPct = document.getElementById('tel-fuel-pct');
const telFuelFill = document.getElementById('tel-fuel-fill');
const highscoreBanner = document.getElementById('highscore-banner');
const hsBannerAlt = document.getElementById('hs-banner-alt');
const btnDeployChute = document.getElementById('btn-deploy-chute');
const btnSkipDescent = document.getElementById('btn-skip-descent');
const btnTimeScale = document.getElementById('btn-time-scale');
const timeScaleLabel = document.getElementById('time-scale-label');
const btnAbortFlight = document.getElementById('btn-abort-flight');

// Post-flight summary modal
const summaryModal = document.getElementById('summary-modal');
const summaryRecordBadge = document.getElementById('summary-record-badge');
const summaryTitleEl = document.getElementById('summary-title');
const summaryLandingBadge = document.getElementById('summary-landing-badge');
const sumMaxAltEl = document.getElementById('sum-max-alt');
const sumMaxSpeedEl = document.getElementById('sum-max-speed');
const sumFlightTimeEl = document.getElementById('sum-flight-time');
const sumLandingTextEl = document.getElementById('sum-landing-text');
const sumPtsAltEl = document.getElementById('sum-pts-alt');
const sumPtsSkyRow = document.getElementById('sum-pts-sky-row');
const sumPtsSkyEl = document.getElementById('sum-pts-sky');
const sumPtsRecordRow = document.getElementById('sum-pts-record-row');
const sumPtsRecordEl = document.getElementById('sum-pts-record');
const sumPtsLandingRow = document.getElementById('sum-pts-landing-row');
const sumPtsLandingEl = document.getElementById('sum-pts-landing');
const sumPtsTotalEl = document.getElementById('sum-pts-total');
const sumDiagnosisEl = document.getElementById('sum-diagnosis');
const btnSummaryBuilder = document.getElementById('btn-summary-builder');
const btnSummaryRelaunch = document.getElementById('btn-summary-relaunch');

// Misc UI
const toastEl = document.getElementById('toast');
const dragGhostEl = document.getElementById('drag-ghost');

// ---------------------------------------------------------------------------
// SUBSYSTEMS & STATE
// ---------------------------------------------------------------------------
const renderer = createRocketRenderer(canvas);
const audio = createRocketAudio();

let uidCounter = 1;
function nextUid(prefix = 'p') {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
}

function clonePlacedParts(parts) {
  return (parts || [])
    .filter((p) => p && PARTS_BY_ID[p.partId])
    .map((p) => ({
      uid: p.uid || nextUid(),
      partId: p.partId,
      x: Number.isFinite(p.x) ? p.x : 0,
      y: Number.isFinite(p.y) ? p.y : 0,
      side: p.side || 'center',
    }));
}

const initialSave = loadSave();
const starterIds = PARTS.filter((p) => p.starter).map((p) => p.id);
const initialOwned = new Set([...starterIds, ...(initialSave.ownedIds || [])]);

const initialParts =
  Array.isArray(initialSave.savedParts) && initialSave.savedParts.length > 0
    ? clonePlacedParts(initialSave.savedParts)
    : clonePlacedParts(createStarterRocket());

const state = {
  mode: 'builder', // 'builder' | 'flight'
  points: Number.isFinite(initialSave.points) ? initialSave.points : 80,
  highScore: Number.isFinite(initialSave.highScore) ? initialSave.highScore : 0,
  flightsCount: Number.isFinite(initialSave.flightsCount) ? initialSave.flightsCount : 0,
  ownedIds: initialOwned,
  placedParts: initialParts.length > 0 ? initialParts : clonePlacedParts(createStarterRocket()),
  analysis: null,

  activeCategory: CATEGORIES[0]?.id || 'body',
  selectedUid: null,
  hoveredUid: null,
  showAeroMarkers: true,
  symmetricFins: true,

  // 2-step Clear All confirmation state
  clearConfirmActive: false,

  // Active flight state
  flight: null,
  flightFinishedHandled: false,
  timeScale: 1,
  highScoreBannerTimer: 0,

  // Drag-and-drop state
  drag: null,
  dragPreview: null,
};

const WORKSPACE_BOUNDS = {
  minX: -65,
  maxX: 65,
  minY: -95,
  maxY: 115,
};

let toastTimer = null;
let clearConfirmTimer = null;
let orbPopTimer = null;
let boostPopTimer = null;

// ---------------------------------------------------------------------------
// PERSISTENCE & HELPERS
// ---------------------------------------------------------------------------
function persist() {
  saveProgress({
    points: Math.round(state.points),
    highScore: Math.round(state.highScore * 10) / 10,
    ownedIds: Array.from(state.ownedIds),
    savedParts: state.placedParts.map(({ uid, partId, x, y, side }) => ({
      uid,
      partId,
      x: Math.round(x * 100) / 100,
      y: Math.round(y * 100) / 100,
      side,
    })),
    flightsCount: state.flightsCount,
  });
}

function showToast(message, variant = 'info', durationMs = 2200) {
  toastEl.textContent = message;
  toastEl.className = 'toast';
  if (variant === 'warn') toastEl.classList.add('is-warn');
  if (variant === 'error') toastEl.classList.add('is-error');
  toastEl.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, durationMs);
}

function resetClearConfirm() {
  state.clearConfirmActive = false;
  if (clearConfirmTimer) {
    clearTimeout(clearConfirmTimer);
    clearConfirmTimer = null;
  }
  btnClear.dataset.confirm = 'false';
  clearBtnLabel.textContent = '🗑 Tümünü Temizle';
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function formatMass(kg) {
  if (!Number.isFinite(kg) || kg <= 0) return '0 g';
  if (kg < 1) return `${Math.round(kg * 1000)} g`;
  return `${kg.toFixed(2)} kg`;
}

function formatAltitude(m) {
  if (!Number.isFinite(m) || m < 0) return '0';
  return `${Math.round(m)}`;
}

function resolveHitUid(hit) {
  if (!hit) return null;
  if (typeof hit === 'string') return hit;
  if (typeof hit === 'object' && hit.uid) return hit.uid;
  if (typeof hit === 'number' && state.placedParts[hit]) return state.placedParts[hit].uid;
  return null;
}

function findPlacedByUid(uid) {
  if (!uid) return null;
  return state.placedParts.find((p) => p.uid === uid) || null;
}

function findSymmetricTwin(finPart) {
  if (!finPart) return null;
  const spec = PARTS_BY_ID[finPart.partId];
  if (!spec || spec.category !== 'fin') return null;
  const targetSide = finPart.side === 'left' ? 'right' : finPart.side === 'right' ? 'left' : null;
  if (!targetSide) return null;

  let best = null;
  let bestDist = Infinity;
  for (const other of state.placedParts) {
    if (other.uid === finPart.uid) continue;
    if (other.partId !== finPart.partId || other.side !== targetSide) continue;
    const dx = Math.abs(other.x + finPart.x);
    const dy = Math.abs(other.y - finPart.y);
    if (dx <= 5 && dy <= 5) {
      const dist = dx + dy;
      if (dist < bestDist) {
        bestDist = dist;
        best = other;
      }
    }
  }
  return best;
}

function computeSmartDropPos(part) {
  const bodies = state.placedParts.filter((p) => PARTS_BY_ID[p.partId]?.category === 'body');
  const analysis = state.analysis || analyzeRocket(state.placedParts);
  const b = analysis.bounds || { minX: -6, maxX: 6, minY: -20, maxY: 20 };

  let bodyMinY = b.minY;
  let bodyMaxY = b.maxY;
  let bodyHalfW = 4.5;
  if (bodies.length > 0) {
    bodyMinY = Infinity;
    bodyMaxY = -Infinity;
    for (const bp of bodies) {
      const spec = PARTS_BY_ID[bp.partId];
      bodyMinY = Math.min(bodyMinY, bp.y - spec.height / 2);
      bodyMaxY = Math.max(bodyMaxY, bp.y + spec.height / 2);
      bodyHalfW = Math.max(bodyHalfW, spec.width / 2);
    }
  }

  switch (part.category) {
    case 'body': {
      if (bodies.length === 0) return { x: 0, y: 0, side: 'center' };
      return {
        x: 0,
        y: clamp(bodyMaxY + part.height / 2, WORKSPACE_BOUNDS.minY, WORKSPACE_BOUNDS.maxY),
        side: 'center',
      };
    }
    case 'nose': {
      const y = bodies.length > 0 ? bodyMaxY + part.height / 2 : 24;
      return { x: 0, y: clamp(y, WORKSPACE_BOUNDS.minY, WORKSPACE_BOUNDS.maxY), side: 'center' };
    }
    case 'motor': {
      const y = bodies.length > 0 ? bodyMinY - part.height / 2 + 1 : -20;
      return { x: 0, y: clamp(y, WORKSPACE_BOUNDS.minY, WORKSPACE_BOUNDS.maxY), side: 'center' };
    }
    case 'fin': {
      const x = bodyHalfW + part.width * 0.45;
      const y = bodies.length > 0 ? bodyMinY + part.height * 0.55 : -12;
      return { x, y: clamp(y, WORKSPACE_BOUNDS.minY, WORKSPACE_BOUNDS.maxY), side: 'right' };
    }
    case 'parachute': {
      const y = bodies.length > 0 ? bodyMinY + (bodyMaxY - bodyMinY) * 0.72 : 10;
      return { x: 0, y: clamp(y, WORKSPACE_BOUNDS.minY, WORKSPACE_BOUNDS.maxY), side: 'center' };
    }
    case 'servo': {
      const y = bodies.length > 0 ? bodyMinY + (bodyMaxY - bodyMinY) * 0.28 : -4;
      return { x: 0, y: clamp(y, WORKSPACE_BOUNDS.minY, WORKSPACE_BOUNDS.maxY), side: 'center' };
    }
    default:
      return { x: 0, y: 0, side: 'center' };
  }
}

function isPointInsideCanvas(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return (
    clientX >= rect.left &&
    clientX <= rect.right &&
    clientY >= rect.top &&
    clientY <= rect.bottom
  );
}

// ---------------------------------------------------------------------------
// ANALYSIS & HUD REFRESH
// ---------------------------------------------------------------------------
function recomputeAndRefreshUI() {
  state.analysis = analyzeRocket(state.placedParts);
  updateTopBar();
  updateAeroCard();
  updateBuilderToolbar();
}

function updateTopBar() {
  hudPointsEl.textContent = `${Math.round(state.points)}`;
  hudHighScoreEl.textContent = formatAltitude(state.highScore);

  const isFlight = state.mode === 'flight';
  modeBadgeEl.textContent = isFlight ? 'TEST UÇUŞU' : 'ATÖLYE';
  modeBadgeEl.classList.toggle('mode-builder', !isFlight);
  modeBadgeEl.classList.toggle('mode-flight', isFlight);
}

function updateAeroCard() {
  const a = state.analysis;
  if (!a) return;

  // Derive 3-zone stability fields cleanly (with safe fallback)
  const zone =
    a.stabilityZone ||
    (a.stabilityStatus === 'stable'
      ? 'green'
      : a.stabilityStatus === 'marginal'
        ? 'yellow'
        : 'red');

  const gauge = Number.isFinite(a.stabilityGauge)
    ? clamp(a.stabilityGauge, 0.03, 0.97)
    : zone === 'green'
      ? 0.52
      : zone === 'yellow'
        ? 0.32
        : 0.12;

  const labelText =
    a.stabilityLabel ||
    (zone === 'green' ? 'İdeal Denge' : zone === 'yellow' ? 'Sınırda' : 'Takla Riski!');

  const iconPrefix = zone === 'green' ? '✓ ' : zone === 'yellow' ? '▲ ' : '✖ ';
  aeroStabilityBadge.textContent = `${iconPrefix}${labelText}`;
  aeroStabilityBadge.className = `stability-badge zone-${zone}`;

  aeroGaugeDot.style.left = `${(gauge * 100).toFixed(1)}%`;
  aeroGaugeDot.className = `gauge-dot zone-${zone}`;

  const tipText =
    a.stabilityTip ||
    (zone === 'green'
      ? 'Düz ve kararlı uçar.'
      : zone === 'yellow'
        ? 'Finleri biraz aşağı çek.'
        : 'Finleri gövdenin altına çek!');
  aeroTipEl.textContent = tipText;
  aeroTipEl.className = `aero-tip tip-${zone}`;

  // Compact metrics row
  aeroMassEl.textContent = formatMass(a.totalMass);

  const twrVal = Number.isFinite(a.twr) ? a.twr : 0;
  aeroTwrEl.textContent = a.hasMotor ? `${twrVal.toFixed(1)}x` : '0.0x';
  aeroTwrEl.className = 'metric-val';
  if (!a.hasMotor || twrVal < 1.05) {
    aeroTwrEl.classList.add('val-bad');
  } else if (twrVal < 1.6) {
    aeroTwrEl.classList.add('val-warn');
  } else {
    aeroTwrEl.classList.add('val-good');
  }

  if (a.hasServo) {
    aeroServoEl.textContent = 'Aktif';
    aeroServoEl.className = 'metric-val val-cyan';
  } else {
    aeroServoEl.textContent = 'Yok';
    aeroServoEl.className = 'metric-val val-muted';
  }

  // Only display hard launch blockers in alert box to keep UI super clean
  if (a.errors && a.errors.length > 0) {
    aeroAlertEl.textContent = a.errors[0];
    aeroAlertEl.hidden = false;
  } else {
    aeroAlertEl.hidden = true;
  }
}

function updateBuilderToolbar() {
  const a = state.analysis;
  btnToggleAero.classList.toggle('is-active', state.showAeroMarkers);
  btnToggleAero.setAttribute('aria-pressed', String(state.showAeroMarkers));

  btnToggleSym.classList.toggle('is-active', state.symmetricFins);
  btnToggleSym.setAttribute('aria-pressed', String(state.symmetricFins));

  const hasSelection = Boolean(state.selectedUid && findPlacedByUid(state.selectedUid));
  btnDeleteSelected.disabled = !hasSelection;
  btnClear.disabled = state.placedParts.length === 0;

  const canLaunch = Boolean(a && a.valid);
  btnLaunch.disabled = !canLaunch;
  if (!canLaunch) {
    btnLaunch.title =
      (a && a.errors && a.errors[0]) ||
      'Fırlatmak için en az 1 gövde ve 1 motor ekle.';
  } else {
    btnLaunch.title = 'Test uçuşunu başlat';
  }
}

// ---------------------------------------------------------------------------
// PARTS MENU RENDERING (CLEAN & SCANNABLE RIGHT SIDEBAR)
// ---------------------------------------------------------------------------
function buildPartThumbSvg(part) {
  const c = part.color || '#cbd5e1';
  const a = part.accent || '#38bdf8';

  switch (part.category) {
    case 'body':
      return `<svg viewBox="0 0 36 36" aria-hidden="true">
        <rect x="11" y="4" width="14" height="28" rx="3" fill="${c}" stroke="${a}" stroke-width="1.6"/>
        <line x1="11" y1="12" x2="25" y2="12" stroke="${a}" stroke-width="2"/>
        <line x1="11" y1="24" x2="25" y2="24" stroke="${a}" stroke-width="1.4" opacity="0.7"/>
      </svg>`;
    case 'motor':
      return `<svg viewBox="0 0 36 36" aria-hidden="true">
        <rect x="12" y="5" width="12" height="15" rx="2" fill="${c}" stroke="${a}" stroke-width="1.5"/>
        <path d="M13 20h10l3 10H10z" fill="${a}"/>
        <path d="M15 30h6l-3 5z" fill="#facc15" opacity="0.9"/>
      </svg>`;
    case 'nose':
      return `<svg viewBox="0 0 36 36" aria-hidden="true">
        <path d="M18 4 C24 12 26 22 26 30 H10 C10 22 12 12 18 4 Z" fill="${c}" stroke="${a}" stroke-width="1.6"/>
        <line x1="10" y1="27" x2="26" y2="27" stroke="${a}" stroke-width="2"/>
      </svg>`;
    case 'fin':
      return `<svg viewBox="0 0 36 36" aria-hidden="true">
        <path d="M10 6 L27 20 L27 30 L10 26 Z" fill="${c}" stroke="${a}" stroke-width="1.6" stroke-linejoin="round"/>
      </svg>`;
    case 'parachute':
      return `<svg viewBox="0 0 36 36" aria-hidden="true">
        <path d="M6 18 A12 12 0 0 1 30 18 Z" fill="${c}" stroke="${a}" stroke-width="1.5"/>
        <line x1="8" y1="18" x2="18" y2="30" stroke="#e2e8f0" stroke-width="1.2"/>
        <line x1="18" y1="18" x2="18" y2="30" stroke="#e2e8f0" stroke-width="1.2"/>
        <line x1="28" y1="18" x2="18" y2="30" stroke="#e2e8f0" stroke-width="1.2"/>
        <circle cx="18" cy="30" r="2.2" fill="${a}"/>
      </svg>`;
    case 'servo':
      return `<svg viewBox="0 0 36 36" aria-hidden="true">
        <rect x="7" y="10" width="22" height="16" rx="3" fill="${c}" stroke="${a}" stroke-width="1.6"/>
        <circle cx="22" cy="18" r="4" fill="${a}"/>
        <line x1="22" y1="18" x2="31" y2="12" stroke="#fef08a" stroke-width="2.4" stroke-linecap="round"/>
      </svg>`;
    default:
      return `<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="10" fill="${c}"/></svg>`;
  }
}

function buildPartSpecsHtml(part) {
  const chips = [];
  if (part.mass > 0) {
    chips.push(`<span class="spec-chip">${formatMass(part.mass)}</span>`);
  }
  if (part.thrust > 0) {
    chips.push(`<span class="spec-chip">İtki <strong>${part.thrust} N</strong></span>`);
  }
  if (part.burnTime > 0) {
    chips.push(`<span class="spec-chip"><strong>${part.burnTime}s</strong></span>`);
  }
  if (part.category === 'nose' || part.category === 'body') {
    if (Number.isFinite(part.dragCd)) {
      chips.push(`<span class="spec-chip">Cd <strong>${part.dragCd.toFixed(2)}</strong></span>`);
    }
  }
  if (part.finArea > 0) {
    chips.push(`<span class="spec-chip">Alan <strong>${part.finArea} cm²</strong></span>`);
  }
  if (part.chuteArea > 0) {
    chips.push(`<span class="spec-chip">Kubbe <strong>${part.chuteArea} m²</strong></span>`);
  }
  if (part.servoGain > 0) {
    chips.push(`<span class="spec-chip">Güç <strong>${part.servoGain}x</strong></span>`);
  }
  return chips.join('');
}

function renderCategoryTabs() {
  categoryTabsEl.innerHTML = '';
  for (const cat of CATEGORIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cat-tab';
    btn.role = 'tab';
    btn.dataset.category = cat.id;
    btn.textContent = cat.label;
    const isActive = cat.id === state.activeCategory;
    btn.classList.toggle('is-active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
    btn.addEventListener('click', () => {
      audio.unlock();
      audio.playClick();
      state.activeCategory = cat.id;
      renderCategoryTabs();
      renderPartsList();
    });
    categoryTabsEl.appendChild(btn);
  }
}

function renderPartsList() {
  partsListEl.innerHTML = '';
  const items = PARTS.filter((p) => p.category === state.activeCategory);

  for (const part of items) {
    const isOwned = state.ownedIds.has(part.id);
    const canAfford = state.points >= part.cost;

    const card = document.createElement('article');
    card.className = `part-card ${isOwned ? 'is-owned' : 'is-locked'}`;
    card.dataset.partId = part.id;
    card.title = part.desc || part.name;

    card.innerHTML = `
      <div class="part-card-top">
        <div class="part-thumb">${buildPartThumbSvg(part)}</div>
        <div class="part-info">
          <div class="part-name-row">
            <h3 class="part-name">${part.name}</h3>
            <span class="part-badge ${isOwned ? 'badge-owned' : 'badge-cost'}">
              ${isOwned ? (part.starter ? 'Ücretsiz' : 'Sahip') : `💰 ${part.cost} P`}
            </span>
          </div>
          <div class="part-specs">${buildPartSpecsHtml(part)}</div>
        </div>
      </div>
      <div class="part-actions">
        ${
          isOwned
            ? `<span class="drag-hint">⋮⋮ Sürükle</span>
               <button type="button" class="part-add-btn" data-add-id="${part.id}">+ Ekle</button>`
            : `<button type="button" class="part-buy-btn" data-buy-id="${part.id}" ${canAfford ? '' : 'disabled'}>
                 Satın Al (${part.cost} P)
               </button>`
        }
      </div>
    `;

    if (isOwned) {
      const addBtn = card.querySelector('.part-add-btn');
      addBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
      addBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        audio.unlock();
        quickAddPart(part.id);
      });

      card.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        if (e.target.closest('button')) return;
        audio.unlock();
        startMenuPartDrag(part, e);
      });
    } else {
      const buyBtn = card.querySelector('.part-buy-btn');
      buyBtn.addEventListener('click', () => {
        audio.unlock();
        buyPartById(part.id);
      });
    }

    partsListEl.appendChild(card);
  }
}

// ---------------------------------------------------------------------------
// SHOP & PART PLACEMENT ACTIONS
// ---------------------------------------------------------------------------
function buyPartById(partId) {
  const part = PARTS_BY_ID[partId];
  if (!part) return { ok: false, reason: 'Parça bulunamadı' };
  if (state.ownedIds.has(partId)) return { ok: true, alreadyOwned: true };
  if (state.points < part.cost) {
    audio.playError();
    showToast(`Yetersiz puan (${part.cost} P gerekli)`, 'warn');
    return { ok: false, reason: 'Yetersiz puan' };
  }

  state.points -= part.cost;
  state.ownedIds.add(partId);
  audio.playBuy();
  persist();
  updateTopBar();
  renderPartsList();
  showToast(`✓ ${part.name} alındı`, 'info', 1800);
  return { ok: true };
}

function addPartAt(partId, x, y, side = null, respectSymmetry = false) {
  const part = PARTS_BY_ID[partId];
  if (!part) return [];

  resetClearConfirm();

  const clampedX = clamp(Number(x) || 0, WORKSPACE_BOUNDS.minX, WORKSPACE_BOUNDS.maxX);
  const clampedY = clamp(Number(y) || 0, WORKSPACE_BOUNDS.minY, WORKSPACE_BOUNDS.maxY);

  let resolvedSide = side;
  if (!resolvedSide) {
    if (part.category === 'fin') {
      resolvedSide = clampedX < 0 ? 'left' : 'right';
    } else {
      resolvedSide = 'center';
    }
  }

  const created = [];

  if (part.category === 'fin' && respectSymmetry && state.symmetricFins) {
    const absX = Math.max(3.5, Math.abs(clampedX));
    const rightFin = {
      uid: nextUid('finR'),
      partId,
      x: absX,
      y: clampedY,
      side: 'right',
    };
    const leftFin = {
      uid: nextUid('finL'),
      partId,
      x: -absX,
      y: clampedY,
      side: 'left',
    };
    state.placedParts.push(leftFin, rightFin);
    state.selectedUid = clampedX < 0 ? leftFin.uid : rightFin.uid;
    created.push(leftFin, rightFin);
  } else {
    const placed = {
      uid: nextUid(part.category.slice(0, 3)),
      partId,
      x: clampedX,
      y: clampedY,
      side: resolvedSide,
    };
    state.placedParts.push(placed);
    state.selectedUid = placed.uid;
    created.push(placed);
  }

  recomputeAndRefreshUI();
  persist();
  return created;
}

function quickAddPart(partId) {
  const part = PARTS_BY_ID[partId];
  if (!part) return;
  const pos = computeSmartDropPos(part);
  addPartAt(partId, pos.x, pos.y, pos.side, true);
  audio.playPlace();
  partsPanel.classList.remove('is-open');
  btnMobileDrawer.setAttribute('aria-expanded', 'false');
}

function deleteSelectedPart() {
  if (!state.selectedUid) return;
  const target = findPlacedByUid(state.selectedUid);
  if (!target) return;

  resetClearConfirm();

  const toRemove = new Set([target.uid]);
  if (state.symmetricFins) {
    const twin = findSymmetricTwin(target);
    if (twin) toRemove.add(twin.uid);
  }

  state.placedParts = state.placedParts.filter((p) => !toRemove.has(p.uid));
  state.selectedUid = null;
  audio.playDelete();
  recomputeAndRefreshUI();
  persist();
}

// ---------------------------------------------------------------------------
// POINTER DRAG-AND-DROP (RIGHT MENU -> CANVAS & CANVAS FREE REPOSITION)
// ---------------------------------------------------------------------------
function computePreviewFromPointer(part, clientX, clientY) {
  const local = renderer.builderScreenToLocal(clientX, clientY);
  let x = clamp(local.x, WORKSPACE_BOUNDS.minX, WORKSPACE_BOUNDS.maxX);
  const y = clamp(local.y, WORKSPACE_BOUNDS.minY, WORKSPACE_BOUNDS.maxY);

  if (part.category !== 'fin' && Math.abs(x) < 2.2) {
    x = 0;
  }

  const side = part.category === 'fin' ? (x < 0 ? 'left' : 'right') : 'center';
  const preview = {
    partId: part.id,
    x,
    y,
    side,
  };

  if (part.category === 'fin' && state.symmetricFins) {
    const absX = Math.max(3.5, Math.abs(x));
    preview.x = x < 0 ? -absX : absX;
    preview.side = x < 0 ? 'left' : 'right';
    preview.mirror = {
      partId: part.id,
      x: -preview.x,
      y,
      side: preview.side === 'left' ? 'right' : 'left',
    };
  }

  return preview;
}

function startMenuPartDrag(part, startEvent) {
  resetClearConfirm();
  const drag = {
    source: 'menu',
    part,
    pointerId: startEvent.pointerId,
    startX: startEvent.clientX,
    startY: startEvent.clientY,
    active: false,
  };
  state.drag = drag;

  const onMove = (e) => {
    if (e.pointerId !== drag.pointerId) return;
    const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    if (!drag.active && dist < 5) return;

    if (!drag.active) {
      drag.active = true;
      partsPanel.classList.remove('is-open');
      btnMobileDrawer.setAttribute('aria-expanded', 'false');
    }

    if (isPointInsideCanvas(e.clientX, e.clientY)) {
      dragGhostEl.hidden = true;
      state.dragPreview = computePreviewFromPointer(part, e.clientX, e.clientY);
    } else {
      state.dragPreview = null;
      dragGhostEl.textContent = part.name;
      dragGhostEl.style.left = `${e.clientX}px`;
      dragGhostEl.style.top = `${e.clientY}px`;
      dragGhostEl.hidden = false;
    }
  };

  const onEnd = (e) => {
    if (e.pointerId !== drag.pointerId) return;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onEnd);
    window.removeEventListener('pointercancel', onEnd);

    dragGhostEl.hidden = true;

    if (drag.active && isPointInsideCanvas(e.clientX, e.clientY)) {
      const preview = computePreviewFromPointer(part, e.clientX, e.clientY);
      addPartAt(part.id, preview.x, preview.y, preview.side, true);
      audio.playPlace();
    }

    state.drag = null;
    state.dragPreview = null;
  };

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onEnd);
  window.addEventListener('pointercancel', onEnd);
}

canvas.addEventListener('pointerdown', (e) => {
  if (state.mode !== 'builder') return;
  if (e.button !== 0) return;
  audio.unlock();
  resetClearConfirm();

  const hit = renderer.hitTestBuilderPart(e.clientX, e.clientY, state.placedParts);
  const hitUid = resolveHitUid(hit);

  if (!hitUid) {
    state.selectedUid = null;
    updateBuilderToolbar();
    return;
  }

  const target = findPlacedByUid(hitUid);
  if (!target) return;

  state.selectedUid = target.uid;
  updateBuilderToolbar();

  const local = renderer.builderScreenToLocal(e.clientX, e.clientY);
  const twin = state.symmetricFins ? findSymmetricTwin(target) : null;

  state.drag = {
    source: 'canvas',
    uid: target.uid,
    twinUid: twin ? twin.uid : null,
    pointerId: e.pointerId,
    grabDx: target.x - local.x,
    grabDy: target.y - local.y,
    moved: false,
  };

  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // Ignore pointer capture errors on synthetic events
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (state.mode !== 'builder') return;

  if (state.drag && state.drag.source === 'canvas' && e.pointerId === state.drag.pointerId) {
    const target = findPlacedByUid(state.drag.uid);
    if (!target) return;

    const spec = PARTS_BY_ID[target.partId];
    const local = renderer.builderScreenToLocal(e.clientX, e.clientY);

    let nx = clamp(local.x + state.drag.grabDx, WORKSPACE_BOUNDS.minX, WORKSPACE_BOUNDS.maxX);
    const ny = clamp(local.y + state.drag.grabDy, WORKSPACE_BOUNDS.minY, WORKSPACE_BOUNDS.maxY);

    if (spec && spec.category !== 'fin' && Math.abs(nx) < 1.8) {
      nx = 0;
    }

    if (spec && spec.category === 'fin') {
      if (state.drag.twinUid) {
        const absX = Math.max(2.5, Math.abs(nx));
        const sign = target.side === 'left' ? -1 : 1;
        nx = sign * absX;
        const twin = findPlacedByUid(state.drag.twinUid);
        if (twin) {
          twin.x = -nx;
          twin.y = ny;
        }
      } else {
        target.side = nx < 0 ? 'left' : 'right';
      }
    }

    if (Math.abs(nx - target.x) > 0.05 || Math.abs(ny - target.y) > 0.05) {
      state.drag.moved = true;
    }

    target.x = nx;
    target.y = ny;
    recomputeAndRefreshUI();
    return;
  }

  if (!state.drag) {
    const hit = renderer.hitTestBuilderPart(e.clientX, e.clientY, state.placedParts);
    const hitUid = resolveHitUid(hit);
    state.hoveredUid = hitUid;
    canvas.style.cursor = hitUid ? 'grab' : 'crosshair';
  }
});

function finishCanvasDrag(e) {
  if (!state.drag || state.drag.source !== 'canvas') return;
  if (e && e.pointerId !== state.drag.pointerId) return;

  if (state.drag.moved) {
    audio.playPlace();
    persist();
  }

  try {
    if (e) canvas.releasePointerCapture(e.pointerId);
  } catch {
    // Ignore
  }

  state.drag = null;
}

canvas.addEventListener('pointerup', finishCanvasDrag);
canvas.addEventListener('pointercancel', finishCanvasDrag);
canvas.addEventListener('pointerleave', () => {
  if (!state.drag) {
    state.hoveredUid = null;
  }
});

// ---------------------------------------------------------------------------
// FLIGHT MODE LIFECYCLE, PICKUPS, SKIP DESCENT & TELEMETRY
// ---------------------------------------------------------------------------
function pulsePickupPill(el, kind) {
  el.classList.add('is-pop');
  if (kind === 'orb') {
    if (orbPopTimer) clearTimeout(orbPopTimer);
    orbPopTimer = setTimeout(() => el.classList.remove('is-pop'), 260);
  } else {
    if (boostPopTimer) clearTimeout(boostPopTimer);
    boostPopTimer = setTimeout(() => el.classList.remove('is-pop'), 320);
  }
}

function handleCollectedPickups(collectedPickups, playSfx = true) {
  if (!Array.isArray(collectedPickups) || collectedPickups.length === 0) return;
  for (const ev of collectedPickups) {
    if (ev.type === 'orb') {
      if (playSfx) audio.playOrbPickup?.();
      renderer.spawnPickupEffect?.(ev);
      pulsePickupPill(telOrbPill, 'orb');
    } else if (ev.type === 'booster') {
      if (playSfx) audio.playBoosterHit?.();
      renderer.spawnPickupEffect?.(ev);
      pulsePickupPill(telBoostPill, 'booster');
    }
  }
}

function canSkipDescentNow(flight) {
  if (!flight || state.flightFinishedHandled) return false;
  if (flight.phase === 'landed' || flight.phase === 'crashed' || flight.phase === 'pad') {
    return false;
  }
  return Boolean(
    flight.parachuteDeployed ||
      flight.phase === 'descent' ||
      flight.phase === 'chute' ||
      (flight.phase === 'coast' && flight.vy < -1.5 && flight.maxAltitude > 5)
  );
}

function startFlight() {
  resetClearConfirm();
  state.analysis = analyzeRocket(state.placedParts);
  if (!state.analysis.valid) {
    audio.playError();
    const msg =
      (state.analysis.errors && state.analysis.errors[0]) ||
      'Roket fırlatmaya hazır değil!';
    showToast(msg, 'error', 2600);
    return { ok: false, reason: msg };
  }

  state.mode = 'flight';
  state.timeScale = 1;
  state.flightFinishedHandled = false;
  state.highScoreBannerTimer = 0;
  state.selectedUid = null;
  state.hoveredUid = null;
  state.drag = null;
  state.dragPreview = null;

  appShell.dataset.mode = 'flight';
  builderOverlays.hidden = true;
  flightOverlays.hidden = false;
  summaryModal.hidden = true;
  highscoreBanner.hidden = true;
  btnSkipDescent.hidden = true;
  partsPanel.classList.remove('is-open');
  timeScaleLabel.textContent = 'Hız: 1x';
  canvas.style.cursor = 'default';

  renderer.resize();
  renderer.resetFlightEffects();

  state.flight = createFlightState(clonePlacedParts(state.placedParts), state.highScore);

  audio.unlock();
  audio.playLaunch(state.flight.fuelType || 'water');

  updateTopBar();
  updateFlightHud();
  return { ok: true };
}

function triggerNewHighScoreBanner(alt) {
  hsBannerAlt.textContent = `${formatAltitude(alt)} m`;
  highscoreBanner.hidden = false;
  state.highScoreBannerTimer = 4.2;
}

function onFlightFinished(summaryObj) {
  if (state.flightFinishedHandled) return;
  state.flightFinishedHandled = true;

  const flight = state.flight;
  const summary = summaryObj || (flight && flight.summary);
  if (!summary) return;

  btnSkipDescent.hidden = true;
  btnDeployChute.hidden = true;

  audio.stopFlightSound();
  audio.playLanding(Boolean(summary.safeLanding));

  // Award points & update high score
  const earned = Math.max(0, Math.round(summary.totalEarned || 0));
  state.points += earned;
  if (summary.maxAltitude > state.highScore) {
    state.highScore = Math.round(summary.maxAltitude * 10) / 10;
  }
  state.flightsCount += 1;
  persist();
  updateTopBar();
  renderPartsList();

  // Populate summary modal
  summaryRecordBadge.hidden = !summary.newHighScore;
  summaryTitleEl.textContent = summary.safeLanding
    ? 'Başarılı Test Uçuşu'
    : summary.tumbled
      ? 'Roket Takla Attı!'
      : 'Sert İniş Gerçekleşti';

  summaryLandingBadge.textContent = summary.safeLanding
    ? '✓ Güvenli İniş'
    : '✖ Sert Çakılma';
  summaryLandingBadge.className = `summary-landing-pill ${
    summary.safeLanding ? 'landing-safe' : 'landing-crash'
  }`;

  sumMaxAltEl.textContent = `${formatAltitude(summary.maxAltitude)} m`;
  sumMaxSpeedEl.textContent = `${(summary.maxSpeed || 0).toFixed(1)} m/s`;
  sumFlightTimeEl.textContent = `${(summary.flightTime || 0).toFixed(1)} s`;
  sumLandingTextEl.textContent = summary.safeLanding ? 'Güvenli İniş' : 'Sert Çakılma';

  sumPtsAltEl.textContent = `+${Math.round(summary.altitudePoints || 0)} P`;

  const skyPts = Math.round(summary.skyPoints || 0);
  sumPtsSkyEl.textContent = `+${skyPts} P`;
  sumPtsSkyRow.classList.toggle('is-sky', skyPts > 0);

  const recBonus = Math.round(summary.highScoreBonus || 0);
  sumPtsRecordEl.textContent = `+${recBonus} P`;
  sumPtsRecordRow.classList.toggle('is-bonus', recBonus > 0);

  const landBonus = Math.round(summary.landingBonus || 0);
  sumPtsLandingEl.textContent = `+${landBonus} P`;
  sumPtsLandingRow.classList.toggle('is-bonus', landBonus > 0);

  sumPtsTotalEl.textContent = `+${earned} Puan`;
  sumDiagnosisEl.textContent =
    summary.diagnosis || 'Roketini geliştirerek daha yüksek irtifalara çıkabilirsin!';

  summaryModal.hidden = false;
}

function skipDescentNow() {
  if (state.mode !== 'flight' || !state.flight || state.flightFinishedHandled) {
    return { finished: false };
  }
  const res = physicsSkipDescent(state.flight);
  const summary = (res && res.summary) || state.flight.summary;
  if (summary) {
    onFlightFinished(summary);
  }
  updateFlightHud();
  return { finished: Boolean(summary), summary };
}

function returnToBuilder() {
  audio.stopFlightSound();
  state.mode = 'builder';
  state.flight = null;
  state.flightFinishedHandled = false;

  appShell.dataset.mode = 'builder';
  flightOverlays.hidden = true;
  builderOverlays.hidden = false;
  summaryModal.hidden = true;
  highscoreBanner.hidden = true;
  btnSkipDescent.hidden = true;

  renderer.resize();
  recomputeAndRefreshUI();
  renderPartsList();
}

function updateFlightHud() {
  const f = state.flight;
  if (!f) return;

  const speed = Math.hypot(f.vx || 0, f.vy || 0);
  const normAngle = Math.atan2(Math.sin(f.angle || 0), Math.cos(f.angle || 0));
  const tiltDeg = Math.round((normAngle * 180) / Math.PI);

  telAltEl.textContent = formatAltitude(f.y);
  telMaxAltEl.textContent = formatAltitude(f.maxAltitude);
  telSpeedEl.textContent = speed.toFixed(1);
  telTiltEl.textContent = `${tiltDeg >= 0 ? '+' : ''}${tiltDeg}°`;

  const wind = Number.isFinite(f.wind) ? f.wind : 0;
  const windDir = wind > 0.15 ? '→' : wind < -0.15 ? '←' : '•';
  telWindEl.textContent = `${windDir} ${Math.abs(wind).toFixed(1)} m/s`;

  // Sky pickups live counters
  telSkyPtsEl.textContent = `${Math.round(f.skyPoints || 0)}`;
  telBoostersEl.textContent = `${Math.round(f.boostersCollected || 0)}`;

  if (f.newHighScoreTriggered && !highscoreBanner.hidden) {
    hsBannerAlt.textContent = `${formatAltitude(f.maxAltitude)} m`;
  }

  // Fuel / Pressure bar
  const fuelRatio = f.fuelMax > 0 ? clamp((f.fuelLeft || 0) / f.fuelMax, 0, 1) : 0;
  const fuelPct = Math.round(fuelRatio * 100);
  telFuelPct.textContent = `${fuelPct}%`;
  telFuelFill.style.width = `${fuelPct}%`;

  const ft = f.fuelType || 'water';
  telFuelLabel.textContent =
    ft === 'water' ? 'Su & Basınç' : ft === 'hybrid' ? 'Hibrit Yakıt' : 'Katı Yakıt';
  telFuelFill.className = `fuel-bar-fill fuel-${ft === 'hybrid' ? 'hybrid' : ft === 'solid' ? 'solid' : 'water'}`;

  // Parachute status & manual deploy button
  const hasChute = Boolean(f.analysis && f.analysis.hasParachute);
  if (!hasChute) {
    telChuteEl.textContent = 'Yok';
    telChuteEl.className = 'chute-pill chute-none';
    btnDeployChute.hidden = true;
  } else if (f.parachuteDeployed) {
    telChuteEl.textContent = 'Açıldı';
    telChuteEl.className = 'chute-pill chute-open';
    btnDeployChute.hidden = true;
  } else {
    telChuteEl.textContent = 'Hazır';
    telChuteEl.className = 'chute-pill chute-ready';
    const canManualDeploy =
      f.y > 4 && f.phase !== 'landed' && f.phase !== 'crashed' && !state.flightFinishedHandled;
    btnDeployChute.hidden = !canManualDeploy;
  }

  // Prominent Skip Descent button once parachute opens or descending
  btnSkipDescent.hidden = !canSkipDescentNow(f);

  // Servo live badge
  const hasServo = Boolean(f.analysis && f.analysis.hasServo);
  if (hasServo) {
    telServoBadge.hidden = false;
    telServoBadge.classList.toggle('is-steering', Boolean(f.servoActive));
  } else {
    telServoBadge.hidden = true;
  }
}

function triggerManualParachute() {
  if (state.mode !== 'flight' || !state.flight) return;
  const opened = deployParachute(state.flight);
  if (opened) {
    audio.playChuteOpen();
    showToast('🪂 Paraşüt açıldı!', 'info', 1500);
    updateFlightHud();
  }
}

function fastForwardFlight(seconds) {
  if (state.mode !== 'flight' || !state.flight) return null;
  const stepDt = 0.02;
  const totalSteps = Math.max(1, Math.ceil((Number(seconds) || 0) / stepDt));

  for (let i = 0; i < totalSteps; i += 1) {
    if (state.flightFinishedHandled || state.flight.phase === 'landed' || state.flight.phase === 'crashed') {
      break;
    }
    const res = stepFlight(state.flight, stepDt);
    if (res?.collectedPickups?.length) {
      handleCollectedPickups(res.collectedPickups, false);
    }
    if (res?.justHitNewHighScore) {
      triggerNewHighScoreBanner(state.flight.maxAltitude);
    }
    if (res?.justFinished || state.flight.phase === 'landed' || state.flight.phase === 'crashed') {
      onFlightFinished(res?.summary || state.flight.summary);
      break;
    }
  }

  updateFlightHud();
  return state.flight;
}

// ---------------------------------------------------------------------------
// BUTTON & KEYBOARD WIRING
// ---------------------------------------------------------------------------
btnSound.addEventListener('click', () => {
  audio.unlock();
  const nextMuted = !audio.isMuted();
  audio.setMuted(nextMuted);
  soundIconEl.textContent = nextMuted ? '🔇' : '🔊';
  btnSound.setAttribute('aria-pressed', String(nextMuted));
  if (!nextMuted) audio.playClick();
});

btnToggleAero.addEventListener('click', () => {
  audio.unlock();
  audio.playClick();
  state.showAeroMarkers = !state.showAeroMarkers;
  updateBuilderToolbar();
});

btnToggleSym.addEventListener('click', () => {
  audio.unlock();
  audio.playClick();
  state.symmetricFins = !state.symmetricFins;
  updateBuilderToolbar();
  showToast(
    state.symmetricFins ? 'Simetrik Fin: AÇIK' : 'Simetrik Fin: KAPALI (tek fin)',
    'info',
    1700
  );
});

btnPresetStarter.addEventListener('click', () => {
  audio.unlock();
  resetClearConfirm();
  audio.playPlace();
  state.placedParts = clonePlacedParts(createStarterRocket());
  state.selectedUid = null;
  recomputeAndRefreshUI();
  persist();
  showToast('Su Roketi kuruldu', 'info', 1500);
});

btnDeleteSelected.addEventListener('click', () => {
  audio.unlock();
  deleteSelectedPart();
});

// 2-step safety confirmation for "Tümünü Temizle"
btnClear.addEventListener('click', () => {
  audio.unlock();
  if (state.placedParts.length === 0) return;

  if (!state.clearConfirmActive) {
    state.clearConfirmActive = true;
    btnClear.dataset.confirm = 'true';
    clearBtnLabel.textContent = '⚠ Emin misin?';
    audio.playClick();
    showToast('Tüm parçaları silmek için 3 sn içinde tekrar tıkla', 'warn', 3000);
    if (clearConfirmTimer) clearTimeout(clearConfirmTimer);
    clearConfirmTimer = setTimeout(() => {
      resetClearConfirm();
    }, 3000);
    return;
  }

  // Confirmed second click
  resetClearConfirm();
  state.placedParts = [];
  state.selectedUid = null;
  audio.playDelete();
  recomputeAndRefreshUI();
  persist();
  showToast('Tüm parçalar temizlendi', 'info', 1600);
});

btnLaunch.addEventListener('click', () => {
  audio.unlock();
  startFlight();
});

btnDeployChute.addEventListener('click', () => {
  audio.unlock();
  triggerManualParachute();
});

btnSkipDescent.addEventListener('click', () => {
  audio.unlock();
  skipDescentNow();
});

btnTimeScale.addEventListener('click', () => {
  audio.unlock();
  audio.playClick();
  state.timeScale = state.timeScale === 1 ? 2 : 1;
  timeScaleLabel.textContent = `Hız: ${state.timeScale}x`;
});

btnAbortFlight.addEventListener('click', () => {
  audio.unlock();
  audio.playClick();
  returnToBuilder();
});

btnSummaryBuilder.addEventListener('click', () => {
  audio.unlock();
  audio.playClick();
  returnToBuilder();
});

btnSummaryRelaunch.addEventListener('click', () => {
  audio.unlock();
  startFlight();
});

btnMobileDrawer.addEventListener('click', () => {
  const isOpen = partsPanel.classList.toggle('is-open');
  btnMobileDrawer.setAttribute('aria-expanded', String(isOpen));
});

btnCloseDrawer.addEventListener('click', () => {
  partsPanel.classList.remove('is-open');
  btnMobileDrawer.setAttribute('aria-expanded', 'false');
});

window.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;

  if (e.key === 'm' || e.key === 'M') {
    btnSound.click();
    return;
  }

  if (state.mode === 'builder') {
    if ((e.key === 'Delete' || e.key === 'Backspace') && state.selectedUid) {
      e.preventDefault();
      deleteSelectedPart();
    } else if (e.key === 'Escape' && state.clearConfirmActive) {
      resetClearConfirm();
    }
  } else if (state.mode === 'flight') {
    if (e.code === 'Space') {
      e.preventDefault();
      triggerManualParachute();
    } else if (e.key === 'Enter' && !btnSkipDescent.hidden) {
      e.preventDefault();
      skipDescentNow();
    } else if (e.key === 'Escape') {
      returnToBuilder();
    }
  }
});

window.addEventListener('resize', () => {
  renderer.resize();
});

// ---------------------------------------------------------------------------
// MAIN ANIMATION LOOP
// ---------------------------------------------------------------------------
let lastFrameTime = performance.now();

function frame(now) {
  const rawDt = (now - lastFrameTime) / 1000;
  lastFrameTime = now;
  const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
  const timeSec = now / 1000;

  if (state.mode === 'builder') {
    renderer.renderBuilder(
      {
        placedParts: state.placedParts,
        analysis: state.analysis,
        selectedUid: state.selectedUid,
        hoveredUid: state.hoveredUid,
        showAeroMarkers: state.showAeroMarkers,
        symmetricFins: state.symmetricFins,
        dragPreview: state.dragPreview,
      },
      timeSec
    );
  } else if (state.mode === 'flight' && state.flight) {
    const f = state.flight;
    const isFinished =
      state.flightFinishedHandled || f.phase === 'landed' || f.phase === 'crashed';

    if (!isFinished) {
      const scaledDt = dt * state.timeScale;
      const chunks = state.timeScale > 1 ? 2 : 1;
      const chunkDt = scaledDt / chunks;

      for (let i = 0; i < chunks; i += 1) {
        if (state.flightFinishedHandled || f.phase === 'landed' || f.phase === 'crashed') break;
        const res = stepFlight(f, chunkDt);
        if (res?.collectedPickups?.length) {
          handleCollectedPickups(res.collectedPickups, true);
        }
        if (res?.justHitNewHighScore) {
          audio.playHighScore();
          triggerNewHighScoreBanner(f.maxAltitude);
        }
        if (res?.justDeployedChute) {
          audio.playChuteOpen();
        }
        if (res?.justFinished || f.phase === 'landed' || f.phase === 'crashed') {
          onFlightFinished(res?.summary || f.summary);
          break;
        }
      }

      if (!state.flightFinishedHandled) {
        audio.updateFlightSound(f);
      }
    }

    if (state.highScoreBannerTimer > 0) {
      state.highScoreBannerTimer -= dt;
      if (state.highScoreBannerTimer <= 0) {
        highscoreBanner.hidden = true;
      }
    }

    renderer.renderFlight(f, dt, timeSec);
    updateFlightHud();
  }

  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------------------
// VERIFICATION & TEST HOOK (window.__ROCKET_GAME__)
// ---------------------------------------------------------------------------
window.__ROCKET_GAME__ = {
  getState() {
    return {
      mode: state.mode,
      points: Math.round(state.points),
      highScore: Math.round(state.highScore),
      flightsCount: state.flightsCount,
      ownedIds: Array.from(state.ownedIds),
      placedParts: state.placedParts.map((p) => ({ ...p })),
      analysis: state.analysis ? { ...state.analysis } : null,
      flight: state.flight,
      selectedUid: state.selectedUid,
      showAeroMarkers: state.showAeroMarkers,
      symmetricFins: state.symmetricFins,
      clearConfirmActive: state.clearConfirmActive,
      timeScale: state.timeScale,
      muted: audio.isMuted(),
    };
  },
  getAnalysis() {
    state.analysis = analyzeRocket(state.placedParts);
    return state.analysis;
  },
  setParts(parts) {
    resetClearConfirm();
    state.placedParts = clonePlacedParts(parts);
    state.selectedUid = null;
    recomputeAndRefreshUI();
    persist();
    return state.analysis;
  },
  loadStarter() {
    resetClearConfirm();
    state.placedParts = clonePlacedParts(createStarterRocket());
    state.selectedUid = null;
    recomputeAndRefreshUI();
    persist();
    return state.analysis;
  },
  loadUnstableDemo() {
    resetClearConfirm();
    state.placedParts = clonePlacedParts(createUnstableDemoRocket());
    state.selectedUid = null;
    recomputeAndRefreshUI();
    persist();
    return state.analysis;
  },
  buyPart(id) {
    return buyPartById(id);
  },
  addPartAt(partId, x, y, side = null) {
    return addPartAt(partId, x, y, side, false);
  },
  startFlight() {
    return startFlight();
  },
  fastForward(seconds) {
    return fastForwardFlight(seconds);
  },
  skipDescent() {
    return skipDescentNow();
  },
  returnToBuilder() {
    returnToBuilder();
  },
  grantPoints(amount) {
    const add = Number(amount) || 0;
    state.points = Math.max(0, state.points + add);
    persist();
    updateTopBar();
    renderPartsList();
    return Math.round(state.points);
  },
};

// ---------------------------------------------------------------------------
// BOOTSTRAP
// ---------------------------------------------------------------------------
renderer.resize();
recomputeAndRefreshUI();
renderCategoryTabs();
renderPartsList();
requestAnimationFrame(frame);
