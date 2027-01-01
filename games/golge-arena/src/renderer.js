import {
  LOGICAL_W,
  LOGICAL_H,
  ARENA,
  PLAYER_RADIUS,
  GRAZE_RADIUS,
  ROLL_DURATION,
  ROLL_COOLDOWN,
  PHASES,
} from './constants.js';

// ============================================================================
// Pixel-Art Sprite Grids (Classic Retro Undertale High-Contrast Aesthetic)
// ============================================================================

const BOSS_SKULL_UPPER = [
  '.....WWWWWWWWW.....',
  '...WWWWWWWWWWWWW...',
  '..WWLLLLLLLLLLLWW..',
  '.WWLWWWWWWWWWWWLWW.',
  '.WWWWWWWWWWWWWWWWW.',
  'WWWWWWWWWWWWWWWWWWW',
  'WWWKKKKWWWWWKKKKWWW',
  'WWKKKKKWWWWWKKKKKWW',
  'WWKKKKKWWKWWKKKKKWW',
  'WWWKKKKWKKKWKKKKWWW',
  '.WWLWWWKWWWKWWWLWW.',
  '..WWLLWWWWWWWLLWW..',
  '....WKWKWKWKWKW....',
];

const BOSS_SKULL_JAW = [
  '....KWKWKWKWKWK....',
  '....LWWWWWWWWWL....',
  '.....WLLLLLLLW.....',
  '......WWWWWWW......',
];

const BOSS_CROWN_P1 = [
  '.........W.........',
  '..W.....WWW.....W..',
  '..WW...WWCWW...WW..',
  '..WWW.WWWGWWW.WWW..',
  '...WWWWWWWWWWWWW...',
  '....LLLLLLLLLLL....',
];

const BOSS_CROWN_P2 = [
  'W........A........W',
  'WW..W...AAA...W..WW',
  '.WW.WW.AAWAA.WW.WW.',
  '..WWWW.WWGWW.WWWW..',
  '...WWWWWWWWWWWWW...',
  '....LLLLLLLLLLL....',
];

const BOSS_CROWN_P3 = [
  'R..W.....R.....W..R',
  'RR.WW...RRR...WW.RR',
  '.RRWWW.RRWRR.WWWRR.',
  '..WWWWWWRGRWWWWWW..',
  '...WWWRWWWWWRWWW...',
  '....LLLLLLLLLLL....',
];

const BOSS_HAND_LEFT = [
  '..W..W..W..',
  '.WW.WW.WW..',
  '.WK.WK.WK.W',
  '.WW.WW.WW.W',
  '..WWWWWWWW.',
  '.WWLWWWWLWW',
  '.WWWKWWKWWW',
  '.WWKKEEKWWW',
  '.WWWKWWKWWW',
  '..WWLLLLWW.',
  '...WWWWWW..',
  '....W..W...',
  '....L..L...',
];

const GIANT_FIST_GRID = [
  '....RRRRRRRRR....',
  '...RWWWWWWWWWR...',
  '...RWLLWWWLLWR...',
  '..RRWWWWWWWWWRR..',
  '.RWWWWWWWWWWWWWR.',
  'RWWWLWWWWWWWLWWWR',
  'RWWWWWWWWWWWWWWWR',
  'RWWKKKWWWWWKKKWWR',
  'RWWKRRKWWWKRRKWWR',
  'RWWWWWWWWWWWWWWWR',
  'RWWKWWWKWWWKWWWWR',
  'RWWKWWWKWWWKWWWWR',
  '.RWKWWWKWWWKWWWR.',
  '.RWWWWWWWWWWWWWR.',
  '..RRRRWWWWWRRRR..',
  '....RRRRRRRRR....',
];

const PLAYER_FRONT_GRID = [
  '..WWWWW..',
  '.WDDDDDW.',
  '.WCCCCCW.',
  '.WSSSSSW.',
  '.WSSSSSW.',
  '.WCTTCCW.',
  'WDDDDDDDW',
  'WDDWDWDDW',
  '.WDDDDDW.',
];

const PLAYER_BACK_GRID = [
  '..WWWWW..',
  '.WDDDDDW.',
  '.WCCCCCW.',
  '.WDDDDDW.',
  '.WDDWDDW.',
  '.WCTTCCW.',
  'WDDDDDDDW',
  'WDDDDDDDW',
  '.WDDDDDW.',
];

const PLAYER_ROLL_GRID = [
  '..WWW..',
  '.WCCCW.',
  'WCDDDDW',
  'WCWDWCW',
  'WDDDDWW',
  '.WCCCW.',
  '..WWW..',
];

const PHASE_VISUALS = {
  1: {
    gridMajor: '#146230',
    gridMinor: '#0B351A',
    gridFrame: '#1D8442',
    eyeGlow: '#6BF3FF',
    eyeCore: '#FFFFFF',
    accent: '#5CEEFF',
    secondary: '#FFFFFF',
    ember: '#6BF3FF',
  },
  2: {
    gridMajor: '#6B4C12',
    gridMinor: '#382609',
    gridFrame: '#9A6E1C',
    eyeGlow: '#FFB824',
    eyeCore: '#FFF8C4',
    accent: '#FFB824',
    secondary: '#FFE27A',
    ember: '#FFB824',
  },
  3: {
    gridMajor: '#751526',
    gridMinor: '#3D0A14',
    gridFrame: '#B81D38',
    eyeGlow: '#FF1F3D',
    eyeCore: '#FFFFFF',
    accent: '#FF2442',
    secondary: '#FF758F',
    ember: '#FF2A4B',
  },
};

const BG_DUST = Array.from({ length: 34 }, (_, i) => {
  const flank = i % 3;
  let x;
  if (flank === 0) x = 18 + ((i * 53) % 184);
  else if (flank === 1) x = 758 + ((i * 61) % 184);
  else x = 60 + ((i * 97) % 840);
  return {
    x,
    yBase: (i * 47) % LOGICAL_H,
    speed: 14 + (i % 5) * 7,
    size: i % 4 === 0 ? 4 : 3,
    phase: i * 1.13,
    upperOnly: flank === 2,
  };
});

const RETRO_FONT = '"Courier New", "Lucida Console", Consolas, monospace';

// ============================================================================
// Pure Drawing Helpers
// ============================================================================

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function drawPixelGrid(ctx, grid, palette, cx, cy, px, flipX = false, overrideColor = null) {
  const rows = grid.length;
  const cols = grid[0].length;
  const startX = Math.round(cx - (cols * px) / 2);
  const startY = Math.round(cy - (rows * px) / 2);

  for (let r = 0; r < rows; r++) {
    const row = grid[r];
    for (let c = 0; c < cols; c++) {
      const ch = row[flipX ? cols - 1 - c : c];
      if (ch === '.' || ch === ' ') continue;
      const color = overrideColor || palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(startX + c * px, startY + r * px, px, px);
    }
  }
}

function drawOutlinedText(ctx, text, x, y, fill, font, align = 'center', stroke = '#000000', strokeWidth = 4) {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  if (strokeWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeWidth;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

// Compute edge intersections of a segment/line with the ARENA rectangle so
// emitter diamonds sit cleanly on the crisp white arena border.
function getArenaEdgePoints(x1, y1, x2, y2) {
  const minX = ARENA.x;
  const maxX = ARENA.x + ARENA.w;
  const minY = ARENA.y;
  const maxY = ARENA.y + ARENA.h;
  const dx = x2 - x1;
  const dy = y2 - y1;
  let t0 = 0;
  let t1 = 1;

  const p = [-dx, dx, -dy, dy];
  const q = [x1 - minX, maxX - x1, y1 - minY, maxY - y1];

  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-6) {
      if (q[i] < 0) {
        return [
          { x: clamp(x1, minX, maxX), y: clamp(y1, minY, maxY) },
          { x: clamp(x2, minX, maxX), y: clamp(y2, minY, maxY) },
        ];
      }
    } else {
      const r = q[i] / p[i];
      if (p[i] < 0) {
        if (r > t1) break;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) break;
        if (r < t1) t1 = r;
      }
    }
  }

  return [
    { x: x1 + dx * t0, y: y1 + dy * t0 },
    { x: x1 + dx * t1, y: y1 + dy * t1 },
  ];
}

// ============================================================================
// Renderer Factory
// ============================================================================

export function createArenaRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let dpr = 1;
  let lastCssW = 0;
  let lastCssH = 0;

  // Local visual-juice timers so feedback stays crisp without mutating engine state
  let animTime = 0;
  let lastPerfMs = typeof performance !== 'undefined' ? performance.now() : 0;
  let lastArgTime = null;
  let argIsMs = null;

  let prevGrazeCount = 0;
  let grazeFlashTimer = 0;
  let prevRollCooldown = 0;
  let rollReadyFlashTimer = 0;

  // Compute exact normalized 0..1 progress for patterns.js upward timers
  function getUpProgress(entity, duration) {
    const dur = Math.max(0.001, duration || 0.5);
    const timer = typeof entity.timer === 'number' ? entity.timer : 0;
    return clamp(timer / dur, 0, 1);
  }

  function resize() {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
    const parentRect =
      canvas.parentElement && canvas.parentElement.getBoundingClientRect
        ? canvas.parentElement.getBoundingClientRect()
        : null;

    let cssW = rect && rect.width > 2 ? rect.width : parentRect && parentRect.width > 2 ? parentRect.width : LOGICAL_W;
    let cssH = rect && rect.height > 2 ? rect.height : parentRect && parentRect.height > 2 ? parentRect.height : LOGICAL_H;

    dpr = Math.min(typeof window !== 'undefined' && window.devicePixelRatio ? window.devicePixelRatio : 1, 2);
    const targetW = Math.max(1, Math.round(cssW * dpr));
    const targetH = Math.max(1, Math.round(cssH * dpr));

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    lastCssW = cssW;
    lastCssH = cssH;
  }

  function ensureSize() {
    if (!canvas || !canvas.getBoundingClientRect) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 2 && rect.height > 2) {
      if (Math.abs(rect.width - lastCssW) > 1 || Math.abs(rect.height - lastCssH) > 1 || canvas.width < 10) {
        resize();
      }
    } else if (canvas.width < 10 || canvas.height < 10) {
      canvas.width = LOGICAL_W;
      canvas.height = LOGICAL_H;
    }
  }

  function resolveTime(timeArg) {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : lastPerfMs + 16.67;
    const dtReal = clamp((nowMs - lastPerfMs) / 1000, 0, 0.08);
    lastPerfMs = nowMs;

    if (typeof timeArg === 'number' && Number.isFinite(timeArg)) {
      if (lastArgTime !== null) {
        const delta = Math.abs(timeArg - lastArgTime);
        if (delta > 0.5) argIsMs = true;
        else if (delta > 0) argIsMs = false;
      } else if (argIsMs === null) {
        argIsMs = timeArg > 500;
      }
      lastArgTime = timeArg;
      const tSec = argIsMs ? timeArg * 0.001 : timeArg;
      const dt = dtReal > 0 ? dtReal : 1 / 60;
      animTime = tSec;
      return { t: tSec, dt };
    }

    const dt = dtReal > 0 ? dtReal : 1 / 60;
    animTime += dt;
    return { t: animTime, dt };
  }

  // --------------------------------------------------------------------------
  // Layer 0: Pitch-Black Stage + Classic Undertale Battle Grid
  // --------------------------------------------------------------------------
  function drawBackgroundGrid(phase, t, state) {
    const vis = PHASE_VISUALS[phase] || PHASE_VISUALS[1];
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    // Subtle classic Undertale rectangular battle-grid backdrop behind Boss
    const gx = 44;
    const gy = 14;
    const gw = LOGICAL_W - 88;
    const gh = 204;
    const cell = 34;

    const pulse = 0.78 + 0.22 * Math.sin(t * (phase === 3 ? 6.5 : phase === 2 ? 3.8 : 2.1));

    ctx.save();
    ctx.globalAlpha = 0.85 * pulse;

    // Subtle minor sub-grid
    ctx.strokeStyle = vis.gridMinor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = gx + cell / 2; x < gx + gw; x += cell) {
      ctx.moveTo(Math.round(x) + 0.5, gy);
      ctx.lineTo(Math.round(x) + 0.5, gy + gh);
    }
    for (let y = gy + cell / 2; y < gy + gh; y += cell) {
      ctx.moveTo(gx, Math.round(y) + 0.5);
      ctx.lineTo(gx + gw, Math.round(y) + 0.5);
    }
    ctx.stroke();

    // Primary crisp retro Undertale green/phase grid lines
    ctx.strokeStyle = vis.gridMajor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = gx; x <= gx + gw; x += cell) {
      ctx.moveTo(Math.round(x), gy);
      ctx.lineTo(Math.round(x), gy + gh);
    }
    for (let y = gy; y <= gy + gh; y += cell) {
      ctx.moveTo(gx, Math.round(y));
      ctx.lineTo(gx + gw, Math.round(y));
    }
    ctx.stroke();

    // Crisp outer frame around the upper battle grid
    ctx.strokeStyle = vis.gridFrame;
    ctx.lineWidth = 2;
    ctx.strokeRect(gx, gy, gw, gh);

    // Subtle perspective floor grid flanking the Arena box (very restrained!)
    ctx.globalAlpha = 0.34 * pulse;
    ctx.strokeStyle = vis.gridMinor;
    ctx.lineWidth = 1;
    const floorTop = ARENA.y + 4;
    const floorBottom = LOGICAL_H - 14;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const y = floorTop + ((floorBottom - floorTop) * i) / 6;
      ctx.moveTo(24, Math.round(y) + 0.5);
      ctx.lineTo(LOGICAL_W - 24, Math.round(y) + 0.5);
    }
    // Radiating retro perspective columns on left and right flanks
    for (let i = -5; i <= 5; i++) {
      if (i === 0) continue;
      const topX = LOGICAL_W / 2 + i * 74;
      const botX = LOGICAL_W / 2 + i * 116;
      ctx.moveTo(Math.round(topX) + 0.5, floorTop);
      ctx.lineTo(Math.round(botX) + 0.5, floorBottom);
    }
    ctx.stroke();

    // Floating retro pixel dust / phase embers in flanks & upper boss backdrop
    const speedMult = phase === 3 ? 1.9 : phase === 2 ? 1.35 : 0.9;
    for (let i = 0; i < BG_DUST.length; i++) {
      const d = BG_DUST[i];
      const maxH = d.upperOnly ? 210 : LOGICAL_H;
      const y = maxH - ((d.yBase + t * d.speed * speedMult) % maxH);
      const x = d.x + Math.sin(t * 1.4 + d.phase) * 8;
      if (x > ARENA.x - 10 && x < ARENA.x + ARENA.w + 10 && y > ARENA.y - 10 && y < ARENA.y + ARENA.h + 10) {
        continue;
      }
      const blink = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 3.5 + d.phase));
      ctx.globalAlpha = blink;
      ctx.fillStyle = i % 3 === 0 ? '#FFFFFF' : vis.ember;
      ctx.fillRect(Math.round(x), Math.round(y), d.size, d.size);
    }

    // Subtle dark vignette at very top of boss grid so Boss pops cleanly
    if (state.status === 'strike') {
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // Layer 2: Animated Retro Pixel Boss ("GÖLGE HÜKÜMDAR") + Floating Hands
  // --------------------------------------------------------------------------
  function drawBossHaloAndAura(cx, cy, phase, t, vis) {
    ctx.save();

    if (phase === 1) {
      // Crisp floating retro pixel diamond runes behind Boss
      const rot = t * 0.65;
      for (let i = 0; i < 6; i++) {
        const a = rot + (i * Math.PI * 2) / 6;
        const rx = Math.round(cx + Math.cos(a) * 88);
        const ry = Math.round(cy - 6 + Math.sin(a) * 34);
        ctx.fillStyle = i % 2 === 0 ? '#5CEEFF' : '#FFFFFF';
        ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t * 4 + i);
        ctx.fillRect(rx - 2, ry - 4, 4, 8);
        ctx.fillRect(rx - 4, ry - 2, 8, 4);
      }
    } else if (phase === 2) {
      // Swirling dark-gold pixel aura & orbiting jagged bone shards
      const rot = t * 1.45;
      for (let i = 0; i < 10; i++) {
        const a = rot + (i * Math.PI * 2) / 10;
        const radX = 96 + Math.sin(t * 3 + i) * 8;
        const radY = 44 + Math.cos(t * 2.5 + i) * 6;
        const rx = Math.round(cx + Math.cos(a) * radX);
        const ry = Math.round(cy - 4 + Math.sin(a) * radY);
        ctx.globalAlpha = 0.45 + 0.35 * Math.sin(t * 5 + i);
        ctx.fillStyle = i % 2 === 0 ? '#FFB824' : '#FFFFFF';
        ctx.fillRect(rx - 4, ry - 4, 8, 8);
        ctx.fillStyle = '#000000';
        ctx.fillRect(rx - 2, ry - 2, 4, 4);
      }
      // Subtle amber flare spikes behind shoulders
      ctx.globalAlpha = 0.26 + 0.14 * Math.sin(t * 7);
      ctx.fillStyle = '#FFB824';
      for (let k = -3; k <= 3; k++) {
        if (k === 0) continue;
        const sx = cx + k * 24;
        const sh = 26 + ((Math.abs(k) * 9) % 18) + Math.round(Math.sin(t * 8 + k) * 6);
        ctx.fillRect(Math.round(sx - 3), Math.round(cy - 54 - sh / 2), 6, sh);
      }
    } else {
      // Phase 3: Cracked Burning Crimson Halo + Furious Trembling Pixel Fire!
      const haloX = cx;
      const haloY = cy - 28;
      const haloR = 56;
      const steps = 36;
      const spin = t * 0.9;

      for (let i = 0; i < steps; i++) {
        // Leave 3 jagged cracked gaps in the burning halo!
        if (i === 4 || i === 5 || i === 17 || i === 18 || i === 29) continue;
        const a = spin + (i * Math.PI * 2) / steps;
        const jitter = (i % 3 === 0 ? 3 : 0) + Math.sin(t * 18 + i * 2.1) * 2;
        const hx = Math.round(haloX + Math.cos(a) * (haloR + jitter));
        const hy = Math.round(haloY + Math.sin(a) * (haloR * 0.82 + jitter));
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = i % 4 === 0 ? '#FF8844' : '#FF1E3C';
        ctx.fillRect(hx - 4, hy - 4, 8, 8);
        if (i % 2 === 0) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(hx - 2, hy - 2, 4, 4);
        }
      }

      // Rising burning crimson energy sparks around Boss
      for (let i = 0; i < 12; i++) {
        const lift = ((t * 68 + i * 19) % 92);
        const fx = Math.round(cx + Math.sin(i * 2.3 + t * 5) * 72);
        const fy = Math.round(cy + 42 - lift);
        ctx.globalAlpha = clamp(1 - lift / 92, 0, 0.9);
        ctx.fillStyle = lift < 34 ? '#FFFFFF' : lift < 62 ? '#FF9444' : '#FF1E3C';
        ctx.fillRect(fx - 2, fy - 2, 4, 4);
      }

      // Occasional crackling red lightning ticks
      if (Math.sin(t * 23) > 0.35) {
        ctx.strokeStyle = vis.eyeGlow;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.7;
        for (let side = -1; side <= 1; side += 2) {
          ctx.beginPath();
          let lx = cx + side * 52;
          let ly = cy - 36;
          ctx.moveTo(lx, ly);
          for (let s = 1; s <= 4; s++) {
            lx += side * (10 + ((s * 7) % 9));
            ly += ((s % 2 === 0 ? -1 : 1) * 10);
            ctx.lineTo(Math.round(lx), Math.round(ly));
          }
          ctx.stroke();
        }
      }
    }

    ctx.restore();
  }

  function drawBossRobes(cx, cy, phase, t, vis, flashWhite) {
    const px = 4;
    const shoulderY = Math.round(cy + 14);
    const bodyCol = flashWhite ? '#FFFFFF' : '#0A0B10';
    const shadeCol = flashWhite ? '#FFFFFF' : '#1E2333';
    const trimCol = '#FFFFFF';
    const accentCol = flashWhite ? '#FFFFFF' : vis.accent;

    // Stepped pixel silhouette for broad hooded dark mantle & cloak
    const cloakRows = [
      { y: 0, hw: 44 },
      { y: 1, hw: 56 },
      { y: 2, hw: 64 },
      { y: 3, hw: 68 },
      { y: 4, hw: 66 },
      { y: 5, hw: 60 },
      { y: 6, hw: 56 },
      { y: 7, hw: 54 },
      { y: 8, hw: 52 },
      { y: 9, hw: 54 },
      { y: 10, hw: 56 },
      { y: 11, hw: 58 },
      { y: 12, hw: 54 },
      { y: 13, hw: 48 },
    ];

    // White pixel outer border (2px/4px crisp Undertale outline)
    ctx.fillStyle = trimCol;
    for (let i = 0; i < cloakRows.length; i++) {
      const r = cloakRows[i];
      const ry = shoulderY + r.y * px;
      ctx.fillRect(Math.round(cx - r.hw - px), ry, (r.hw + px) * 2, px);
    }

    // Inner dark robe fill + shoulder shading
    for (let i = 0; i < cloakRows.length; i++) {
      const r = cloakRows[i];
      const ry = shoulderY + r.y * px;
      ctx.fillStyle = bodyCol;
      ctx.fillRect(Math.round(cx - r.hw), ry, r.hw * 2, px);
      if (!flashWhite && i >= 1 && i <= 11) {
        ctx.fillStyle = shadeCol;
        ctx.fillRect(Math.round(cx - r.hw + px), ry, px * 2, px);
        ctx.fillRect(Math.round(cx + r.hw - px * 3), ry, px * 2, px);
      }
    }

    // Tattered floating pixel cloak tendrils swaying at bottom
    const tendrilCount = 7;
    const baseBottom = shoulderY + cloakRows.length * px;
    for (let i = 0; i < tendrilCount; i++) {
      const frac = i / (tendrilCount - 1) - 0.5;
      const sway = Math.round(Math.sin(t * (phase === 3 ? 6.5 : 3.4) + i * 1.1) * 5);
      const tx = Math.round(cx + frac * 92 + sway);
      const len = 16 + ((i * 11) % 14);
      ctx.fillStyle = trimCol;
      ctx.fillRect(tx - 6, baseBottom - 4, 12, len + 4);
      ctx.fillStyle = bodyCol;
      ctx.fillRect(tx - 4, baseBottom - 4, 8, len);
    }

    // Crisp white skeletal shoulder pauldrons & ribcage collar trim
    if (!flashWhite) {
      ctx.fillStyle = trimCol;
      // Shoulder bone spikes
      ctx.fillRect(Math.round(cx - 68), shoulderY + 4, 16, 4);
      ctx.fillRect(Math.round(cx + 52), shoulderY + 4, 16, 4);
      ctx.fillRect(Math.round(cx - 64), shoulderY + 12, 12, 4);
      ctx.fillRect(Math.round(cx + 52), shoulderY + 12, 12, 4);

      // Ribcage V-lines on chest
      for (let r = 0; r < 3; r++) {
        const ry = shoulderY + 16 + r * 10;
        const span = 22 - r * 4;
        ctx.fillRect(Math.round(cx - span), ry, 10, 4);
        ctx.fillRect(Math.round(cx + span - 10), ry, 10, 4);
      }
    }

    // Pulsing Phase Core Sigil in Boss chest
    const coreY = shoulderY + 26;
    const corePulse = Math.sin(t * (phase === 3 ? 10 : 5)) > 0 ? 1 : 0;
    ctx.fillStyle = accentCol;
    ctx.fillRect(Math.round(cx - 8 - corePulse * 2), coreY - 4, 16 + corePulse * 4, 8);
    ctx.fillRect(Math.round(cx - 4), coreY - 8 - corePulse * 2, 8, 16 + corePulse * 4);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(Math.round(cx - 4), coreY - 4, 8, 8);
  }

  function drawBossHands(bossCx, bossCy, state, phase, t, vis, flashWhite) {
    const gesture = state.director?.bossGesture || 'idle';
    const slams = Array.isArray(state.slams) ? state.slams : [];

    // Check whether either hand is currently slammed DOWN inside the arena
    let leftSlamming = false;
    let rightSlamming = false;
    let leftWarn = false;
    let rightWarn = false;

    for (let i = 0; i < slams.length; i++) {
      const s = slams[i];
      if (s.hand === 'left') {
        if (s.state === 'impact') leftSlamming = true;
        else if (s.state === 'warn') leftWarn = true;
      } else if (s.hand === 'right') {
        if (s.state === 'impact') rightSlamming = true;
        else if (s.state === 'warn') rightWarn = true;
      }
    }

    const handPalette = {
      W: '#FFFFFF',
      L: '#B9C4D6',
      K: '#000000',
      E: vis.eyeGlow,
    };

    const sides = [
      { side: -1, name: 'left', slamming: leftSlamming, warn: leftWarn },
      { side: 1, name: 'right', slamming: rightSlamming, warn: rightWarn },
    ];

    for (let i = 0; i < sides.length; i++) {
      const info = sides[i];
      // When that giant fist is actively slamming inside the arena, hide the upper floating hand
      if (info.slamming) continue;

      let hx = bossCx + info.side * 124;
      let hy = bossCy + 14 + Math.sin(t * 3.1 + (info.side > 0 ? Math.PI : 0)) * 9;
      let handGlow = false;

      if (gesture === 'aim') {
        hx = bossCx + info.side * 102;
        hy = bossCy + 34 + Math.sin(t * 14) * 3;
        handGlow = true;
      } else if (gesture === 'sweep') {
        const sweepOffset = Math.sin(t * 5.2) * 56;
        hx = bossCx + info.side * 134 + sweepOffset;
        hy = bossCy + 26 + Math.cos(t * 5.2) * 14;
        handGlow = true;
      } else if (gesture === 'cross') {
        const pulse = Math.sin(t * 7.5);
        hx = bossCx + info.side * (92 + pulse * 44);
        hy = bossCy + 18 - pulse * 14;
        handGlow = true;
      }

      // Lift hand sharply up high right before slamming down into the arena!
      if (
        (gesture === 'slam_left' && info.name === 'left') ||
        (gesture === 'slam_right' && info.name === 'right') ||
        info.warn
      ) {
        hy = bossCy - 66 - Math.abs(Math.sin(t * 16)) * 12;
        hx = bossCx + info.side * 136 + Math.round(Math.sin(t * 40) * 3);
        handGlow = true;
      }

      const drawX = Math.round(hx);
      const drawY = Math.round(hy);

      // Subtle charge aura behind palm during active gestures
      if (handGlow && !flashWhite) {
        ctx.save();
        ctx.globalAlpha = 0.45 + 0.3 * Math.sin(t * 18);
        ctx.fillStyle = vis.eyeGlow;
        ctx.fillRect(drawX - 18, drawY - 18, 36, 36);
        ctx.fillStyle = '#000000';
        ctx.fillRect(drawX - 12, drawY - 12, 24, 24);
        ctx.restore();
      }

      drawPixelGrid(
        ctx,
        BOSS_HAND_LEFT,
        handPalette,
        drawX,
        drawY,
        4,
        info.side > 0,
        flashWhite ? '#FFFFFF' : null
      );

      // Pointing laser charge glint beneath fingertips on aim / cross
      if ((gesture === 'aim' || gesture === 'cross') && !flashWhite) {
        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        const sparkR = 3 + Math.round(Math.abs(Math.sin(t * 20 + i)) * 3);
        ctx.fillRect(drawX - sparkR, drawY + 26, sparkR * 2, 4);
        ctx.fillStyle = vis.eyeGlow;
        ctx.fillRect(drawX - 2, drawY + 22, 4, 12);
        ctx.restore();
      }
    }
  }

  function drawBoss(state, t) {
    const phase = clamp(state.phase || 1, 1, 3);
    const vis = PHASE_VISUALS[phase] || PHASE_VISUALS[1];
    const gesture = state.director?.bossGesture || 'idle';

    // Victory dissolve animation (classic Undertale horizontal white dust crumble!)
    if (state.status === 'victory') {
      const cx = LOGICAL_W / 2;
      const cy = 114;
      ctx.save();
      for (let i = 0; i < 42; i++) {
        const lift = ((t * 55 + i * 17) % 140);
        const dx = cx + Math.sin(i * 4.7) * (20 + lift * 0.75);
        const dy = cy + 36 - lift;
        ctx.globalAlpha = clamp(1 - lift / 140, 0, 0.85);
        ctx.fillStyle = i % 3 === 0 ? '#FFFFFF' : '#94A3B8';
        ctx.fillRect(Math.round(dx), Math.round(dy), 4, 4);
      }
      ctx.restore();
      return;
    }

    const hurtTimer = state.bossHurtTimer || 0;
    const isHurt = hurtTimer > 0;
    const flashWhite = isHurt && Math.floor(hurtTimer * 26) % 2 === 0;
    const shudderX = isHurt ? Math.round(Math.sin(hurtTimer * 62) * 15 * Math.min(1, hurtTimer * 2.5)) : 0;

    // Phase-reactive idle float + Phase 3 furious trembling
    const floatSpeed = phase === 3 ? 4.4 : phase === 2 ? 3.2 : 2.3;
    const floatAmp = phase === 3 ? 6.5 : phase === 2 ? 5.5 : 4.5;
    const trembleX = phase === 3 ? Math.round(Math.sin(t * 47) * 1.8) : 0;
    const trembleY = phase === 3 ? Math.round(Math.cos(t * 53) * 1.5) : 0;

    const bossCx = Math.round(LOGICAL_W / 2 + shudderX + trembleX);
    const bossCy = Math.round(114 + Math.sin(t * floatSpeed) * floatAmp + trembleY);

    // 1. Phase Aura / Halo behind Boss
    drawBossHaloAndAura(bossCx, bossCy, phase, t, vis);

    // 2. Dark Robed Torso
    drawBossRobes(bossCx, bossCy, phase, t, vis, flashWhite);

    // 3. Crown (Phase-reactive)
    const crownPalette = {
      W: '#FFFFFF',
      L: '#B9C4D6',
      C: '#5CEEFF',
      G: vis.accent,
      A: '#FFB824',
      R: '#FF2442',
    };
    const crownGrid = phase === 3 ? BOSS_CROWN_P3 : phase === 2 ? BOSS_CROWN_P2 : BOSS_CROWN_P1;
    drawPixelGrid(ctx, crownGrid, crownPalette, bossCx, bossCy - 52, 4, false, flashWhite ? '#FFFFFF' : null);

    // 4. Skull Head + Animated Jaw
    const skullPalette = {
      W: '#FFFFFF',
      L: '#C4CEDE',
      K: '#000000',
    };
    const skullY = bossCy - 12;
    const jawDrop =
      isHurt
        ? 8
        : gesture === 'slam_left' || gesture === 'slam_right' || gesture === 'cross'
          ? 6
          : gesture === 'aim'
            ? 4
            : Math.sin(t * floatSpeed) > 0.65
              ? 2
              : 0;

    // Dark mouth cavity when jaw drops
    if (jawDrop > 0 && !flashWhite) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(bossCx - 22, skullY + 18, 44, jawDrop + 8);
    }

    drawPixelGrid(ctx, BOSS_SKULL_JAW, skullPalette, bossCx, skullY + 26 + jawDrop, 4, false, flashWhite ? '#FFFFFF' : null);
    drawPixelGrid(ctx, BOSS_SKULL_UPPER, skullPalette, bossCx, skullY - 4, 4, false, flashWhite ? '#FFFFFF' : null);

    // 5. Glowing Eyes (track player X subtly!)
    if (!flashWhite) {
      const pxPos = state.player ? state.player.x : LOGICAL_W / 2;
      const lookX = clamp(Math.round(((pxPos - LOGICAL_W / 2) / (ARENA.w / 2)) * 4), -4, 4);

      const leftEyeX = bossCx - 18 + lookX;
      const rightEyeX = bossCx + 18 + lookX;
      const eyeY = skullY - 4;

      // Outer eye glow pixels
      ctx.fillStyle = vis.eyeGlow;
      const eyeH = phase === 2 ? 6 : 8;
      ctx.fillRect(leftEyeX - 6, eyeY - 4, 12, eyeH);
      ctx.fillRect(rightEyeX - 6, eyeY - 4, 12, eyeH);

      // Pure white pinpoint pupil
      ctx.fillStyle = vis.eyeCore;
      ctx.fillRect(leftEyeX - 2, eyeY - 2, 4, 4);
      ctx.fillRect(rightEyeX - 2, eyeY - 2, 4, 4);

      // Phase 2/3 Undertale flaming eye-streak!
      if (phase >= 2) {
        const streakLen = phase === 3 ? 18 : 10;
        const flicker = Math.round(Math.sin(t * 28) * 3);
        ctx.fillStyle = vis.eyeGlow;
        ctx.fillRect(leftEyeX - 10, eyeY - 8 - flicker, 6, streakLen);
        ctx.fillRect(rightEyeX + 4, eyeY - 8 + flicker, 6, streakLen);
        if (phase === 3) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(leftEyeX - 8, eyeY - 6, 3, 6);
          ctx.fillRect(rightEyeX + 5, eyeY - 6, 3, 6);
        }
      }

      // Low-HP hairline skull crack when boss below 35% HP
      if (state.bossMaxHp > 0 && state.bossHp / state.bossMaxHp < 0.35) {
        ctx.fillStyle = '#000000';
        ctx.fillRect(bossCx + 8, skullY - 28, 3, 8);
        ctx.fillRect(bossCx + 11, skullY - 20, 3, 6);
        ctx.fillRect(bossCx + 8, skullY - 14, 3, 6);
      }
    }

    // 6. Floating Skeletal Clawed Hands
    drawBossHands(bossCx, bossCy, state, phase, t, vis, flashWhite);
  }

  // --------------------------------------------------------------------------
  // Layer 4A: Red Warning Line Beams (warn inside clip; fire + edge emitters)
  // --------------------------------------------------------------------------
  function drawBeamWarn(beam, t) {
    const p = getUpProgress(beam, beam.warnDur || 0.72);
    const width = beam.width || 24;
    const urgent = p > 0.72;
    const blinkFast = Math.floor(t * (urgent ? 36 : 18)) % 2 === 0;

    ctx.save();
    ctx.lineCap = 'butt';

    // Translucent danger corridor widening as fire nears
    const bandWidth = Math.max(4, width * (0.25 + 0.75 * p));
    ctx.strokeStyle = urgent
      ? blinkFast
        ? 'rgba(255, 50, 80, 0.45)'
        : 'rgba(255, 255, 255, 0.32)'
      : `rgba(255, 34, 68, ${0.14 + 0.2 * p})`;
    ctx.lineWidth = bandWidth;
    ctx.beginPath();
    ctx.moveTo(beam.x1, beam.y1);
    ctx.lineTo(beam.x2, beam.y2);
    ctx.stroke();

    // Outer thin crimson corridor rails
    const dx = beam.x2 - beam.x1;
    const dy = beam.y2 - beam.y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * (width * 0.5);
    const ny = (dx / len) * (width * 0.5);

    ctx.strokeStyle = urgent && blinkFast ? '#FF99AA' : 'rgba(255, 34, 68, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -t * 90;
    ctx.beginPath();
    ctx.moveTo(beam.x1 + nx, beam.y1 + ny);
    ctx.lineTo(beam.x2 + nx, beam.y2 + ny);
    ctx.moveTo(beam.x1 - nx, beam.y1 - ny);
    ctx.lineTo(beam.x2 - nx, beam.y2 - ny);
    ctx.stroke();

    // Sharp pulsing crimson inner telegraph core + white-hot pre-fire flash
    ctx.setLineDash(urgent ? [] : [14, 8]);
    ctx.lineDashOffset = -t * 150;
    ctx.strokeStyle = urgent && blinkFast ? '#FFFFFF' : '#FF2244';
    ctx.lineWidth = 2 + p * 4;
    ctx.beginPath();
    ctx.moveTo(beam.x1, beam.y1);
    ctx.lineTo(beam.x2, beam.y2);
    ctx.stroke();

    ctx.restore();
  }

  function drawBeamFireOrFade(beam, t) {
    const isFire = beam.state === 'fire';
    const p = isFire
      ? getUpProgress(beam, beam.fireDur || 0.23)
      : getUpProgress(beam, beam.fadeDur || 0.21);
    const baseW = beam.width || 24;
    const scaleW = isFire ? 1 + 0.14 * Math.sin(t * 70) : Math.max(0.05, 1 - p);
    const alpha = isFire ? 1 : Math.max(0, 1 - p);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'butt';

    // Intense crimson outer glow
    ctx.strokeStyle = 'rgba(255, 24, 58, 0.42)';
    ctx.lineWidth = baseW * 1.55 * scaleW;
    ctx.beginPath();
    ctx.moveTo(beam.x1, beam.y1);
    ctx.lineTo(beam.x2, beam.y2);
    ctx.stroke();

    // Vivid scarlet energy wall
    ctx.strokeStyle = '#FF2244';
    ctx.lineWidth = baseW * 1.05 * scaleW;
    ctx.beginPath();
    ctx.moveTo(beam.x1, beam.y1);
    ctx.lineTo(beam.x2, beam.y2);
    ctx.stroke();

    // Blinding pure white inner core
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(2, baseW * 0.62 * scaleW);
    ctx.beginPath();
    ctx.moveTo(beam.x1, beam.y1);
    ctx.lineTo(beam.x2, beam.y2);
    ctx.stroke();

    ctx.restore();
  }

  function drawBeamEdgeEmitters(beams, t) {
    for (let i = 0; i < beams.length; i++) {
      const b = beams[i];
      if (b.state !== 'warn' && b.state !== 'fire') continue;
      const pts = getArenaEdgePoints(b.x1, b.y1, b.x2, b.y2);
      const isFire = b.state === 'fire';
      const blink = Math.floor(t * 24) % 2 === 0;

      for (let j = 0; j < pts.length; j++) {
        const pt = pts[j];
        const ex = Math.round(pt.x);
        const ey = Math.round(pt.y);
        const sz = isFire ? 11 : 7 + (blink ? 2 : 0);

        ctx.save();
        // Diamond emitter sitting dramatically on the crisp white arena border
        ctx.translate(ex, ey);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = isFire ? '#FFFFFF' : '#FF2244';
        ctx.fillRect(-sz, -sz, sz * 2, sz * 2);
        ctx.fillStyle = isFire ? '#FF2244' : blink ? '#FFFFFF' : '#000000';
        const inner = Math.max(2, Math.round(sz * 0.48));
        ctx.fillRect(-inner, -inner, inner * 2, inner * 2);
        ctx.restore();

        // Retro '!' warning pip just outside the origin emitter during warn
        if (!isFire && j === 0) {
          const outX = ex <= ARENA.x + 4 ? ex - 16 : ex >= ARENA.x + ARENA.w - 4 ? ex + 16 : ex;
          const outY = ey <= ARENA.y + 4 ? ey - 16 : ey >= ARENA.y + ARENA.h - 4 ? ey + 16 : ey;
          drawOutlinedText(
            ctx,
            '!',
            outX,
            outY,
            blink ? '#FFFFFF' : '#FF2244',
            `bold 15px ${RETRO_FONT}`,
            'center',
            '#000000',
            3
          );
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // Layer 4B: Phase 2 Moving Obstacle Walls (Undertale Bones & Crimson Blades)
  // --------------------------------------------------------------------------
  function drawMovingWall(wall, t) {
    const x = Math.round(wall.x);
    const y = Math.round(wall.y);
    const w = Math.max(6, Math.round(wall.w));
    const h = Math.max(6, Math.round(wall.h));
    const isHorizontal = w > h;

    ctx.save();

    if (wall.kind === 'blade') {
      // Serrated crimson-edged blade barrier
      ctx.fillStyle = '#FF2244';
      ctx.fillRect(x, y, w, h);

      ctx.fillStyle = '#1B0D16';
      ctx.fillRect(x + 3, y + 3, Math.max(2, w - 6), Math.max(2, h - 6));

      // Pulsing crimson inner energy spine
      const pulse = Math.floor(t * 16) % 2 === 0;
      ctx.fillStyle = pulse ? '#FF5570' : '#FF2244';
      if (isHorizontal) {
        ctx.fillRect(x + 4, Math.round(y + h / 2 - 2), Math.max(2, w - 8), 4);
      } else {
        ctx.fillRect(Math.round(x + w / 2 - 2), y + 4, 4, Math.max(2, h - 8));
      }

      // Razor serrated teeth along cutting edges
      const toothStep = 14;
      ctx.fillStyle = '#FFFFFF';
      if (isHorizontal) {
        const count = Math.floor((w - 8) / toothStep);
        for (let i = 0; i <= count; i++) {
          const tx = x + 4 + i * toothStep;
          ctx.fillRect(tx, y - 3, 6, 4);
          ctx.fillRect(tx + 2, y - 5, 2, 2);
          ctx.fillRect(tx, y + h - 1, 6, 4);
          ctx.fillRect(tx + 2, y + h + 3, 2, 2);
        }
      } else {
        const count = Math.floor((h - 8) / toothStep);
        for (let i = 0; i <= count; i++) {
          const ty = y + 4 + i * toothStep;
          ctx.fillRect(x - 3, ty, 4, 6);
          ctx.fillRect(x - 5, ty + 2, 2, 2);
          ctx.fillRect(x + w - 1, ty, 4, 6);
          ctx.fillRect(x + w + 3, ty + 2, 2, 2);
        }
      }
    } else {
      // Iconic Undertale White Pixel Bone Pillar with knobby twin bone caps!
      const knobOut = 4;
      const capThick = 8;

      if (isHorizontal) {
        const shaftH = Math.max(6, h - 4);
        const shaftY = Math.round(y + (h - shaftH) / 2);

        // Black pixel outline + Pure white bone shaft
        ctx.fillStyle = '#000000';
        ctx.fillRect(x - 1, shaftY - 2, w + 2, shaftH + 4);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(x + 2, shaftY, Math.max(2, w - 4), shaftH);

        // Cool subtle retro bone shading strip
        ctx.fillStyle = '#CBD5E1';
        ctx.fillRect(x + 4, shaftY + shaftH - 3, Math.max(2, w - 8), 2);

        // Twin knobby bone caps at Left & Right ends
        const ends = [x, x + w - capThick];
        for (let e = 0; e < ends.length; e++) {
          const ex = ends[e];
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(ex, shaftY - knobOut, capThick, Math.ceil(shaftH / 2) + knobOut);
          ctx.fillRect(ex, shaftY + Math.floor(shaftH / 2), capThick, Math.ceil(shaftH / 2) + knobOut);
          // Notch between the twin knobs
          ctx.fillStyle = '#000000';
          ctx.fillRect(e === 0 ? ex : ex + capThick - 2, Math.round(y + h / 2 - 1), 2, 2);
        }
      } else {
        const shaftW = Math.max(6, w - 4);
        const shaftX = Math.round(x + (w - shaftW) / 2);

        ctx.fillStyle = '#000000';
        ctx.fillRect(shaftX - 2, y - 1, shaftW + 4, h + 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(shaftX, y + 2, shaftW, Math.max(2, h - 4));

        ctx.fillStyle = '#CBD5E1';
        ctx.fillRect(shaftX + shaftW - 3, y + 4, 2, Math.max(2, h - 8));

        // Twin knobby bone caps at Top & Bottom ends
        const ends = [y, y + h - capThick];
        for (let e = 0; e < ends.length; e++) {
          const ey = ends[e];
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(shaftX - knobOut, ey, Math.ceil(shaftW / 2) + knobOut, capThick);
          ctx.fillRect(shaftX + Math.floor(shaftW / 2), ey, Math.ceil(shaftW / 2) + knobOut, capThick);
          ctx.fillStyle = '#000000';
          ctx.fillRect(Math.round(x + w / 2 - 1), e === 0 ? ey : ey + capThick - 2, 2, 2);
        }
      }
    }

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // Layer 4C: Phase 3 Giant Boss Fist/Claw Slams (Warn inside clip; Impact over!)
  // --------------------------------------------------------------------------
  function drawSlamWarn(slam, t) {
    const p = getUpProgress(slam, slam.warnDur || 0.85);
    const r = slam.radius || 58;
    const x = Math.round(slam.x);
    const y = Math.round(slam.y);
    const urgent = p > 0.7;
    const blink = Math.floor(t * (urgent ? 32 : 14)) % 2 === 0;

    ctx.save();

    // Pulsing crimson danger zone fill
    ctx.fillStyle = urgent && blink ? 'rgba(255, 50, 80, 0.34)' : `rgba(255, 24, 56, ${0.12 + 0.18 * p})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Outer dashed crimson ring
    ctx.strokeStyle = urgent && blink ? '#FFFFFF' : '#FF2244';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = -t * 50;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();

    // Shrinking inner impact timer ring
    const innerR = Math.max(6, r * (1 - p));
    ctx.setLineDash([]);
    ctx.strokeStyle = urgent ? '#FFFFFF' : '#FF8899';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, innerR, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp retro corner reticle brackets & '⚠' pixel symbol
    const b = Math.round(r * 0.42);
    ctx.strokeStyle = '#FF2244';
    ctx.lineWidth = 2;
    const corners = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    for (let i = 0; i < 4; i++) {
      const sx = corners[i][0];
      const sy = corners[i][1];
      ctx.beginPath();
      ctx.moveTo(x + sx * b, y + sy * (b - 8));
      ctx.lineTo(x + sx * b, y + sy * b);
      ctx.lineTo(x + sx * (b - 8), y + sy * b);
      ctx.stroke();
    }

    // Center warning triangle + '!'
    const triY = y + 2;
    ctx.fillStyle = urgent && blink ? '#FFFFFF' : '#FF2244';
    ctx.beginPath();
    ctx.moveTo(x, triY - 14);
    ctx.lineTo(x + 14, triY + 10);
    ctx.lineTo(x - 14, triY + 10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#000000';
    ctx.fillRect(x - 2, triY - 7, 4, 9);
    ctx.fillRect(x - 2, triY + 4, 4, 3);

    ctx.restore();
  }

  function drawSlamImpact(slam, t) {
    const isImpact = slam.state === 'impact';
    const p = isImpact
      ? getUpProgress(slam, slam.impactDur || 0.34)
      : getUpProgress(slam, slam.fadeDur || 0.28);
    const r = slam.radius || 58;
    const x = Math.round(slam.x);
    const y = Math.round(slam.y);
    const alpha = isImpact ? 1 : clamp(1 - p, 0, 1);

    ctx.save();
    ctx.globalAlpha = alpha;

    // Ground fracture lines radiating from impact epicenter
    const crackReach = r * (isImpact ? 0.9 + 0.55 * Math.min(1, p * 2.5) : 1.35);
    ctx.strokeStyle = isImpact && p < 0.25 ? '#FFFFFF' : '#FF3355';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + 0.22;
      const midR = crackReach * 0.55;
      const zig = (i % 2 === 0 ? 1 : -1) * 7;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14);
      ctx.lineTo(
        x + Math.cos(a) * midR - Math.sin(a) * zig,
        y + Math.sin(a) * midR + Math.cos(a) * zig
      );
      ctx.lineTo(x + Math.cos(a) * crackReach, y + Math.sin(a) * crackReach);
      ctx.stroke();
    }

    // Expanding double shockwave ring
    const waveP = isImpact ? p : 1;
    const waveR = r * (0.65 + waveP * 0.95);
    ctx.strokeStyle = '#FF2244';
    ctx.lineWidth = Math.max(1.5, 6 * (1 - waveP * 0.7));
    ctx.beginPath();
    ctx.arc(x, y, waveR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1, 3 * (1 - waveP * 0.75));
    ctx.beginPath();
    ctx.arc(x, y, Math.max(4, waveR - 5), 0, Math.PI * 2);
    ctx.stroke();

    // Giant Pixel Skeletal Fist smashing onto (x, y)!
    const dropOffsetY = isImpact
      ? p < 0.14
        ? -Math.round((1 - p / 0.14) * 56)
        : Math.round(Math.sin(t * 70) * (1 - p) * 3)
      : -Math.round(p * 36);

    const fistPx = clamp(Math.round((r * 1.48) / 17), 4, 7);
    const fistPalette = {
      W: '#FFFFFF',
      L: '#CBD5E1',
      K: '#0B0D14',
      R: isImpact && p < 0.18 ? '#FFFFFF' : '#FF2244',
    };
    const flip = slam.hand === 'right';
    drawPixelGrid(ctx, GIANT_FIST_GRID, fistPalette, x, y + dropOffsetY - 4, fistPx, flip);

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // Layer 4D: Top-Down Pixel Character + Dodge Roll + Graze Ring + Cooldown Bar
  // --------------------------------------------------------------------------
  function drawPlayer(state, t) {
    const p = state.player;
    if (!p) return;

    const px = Math.round(p.x);
    const py = Math.round(p.y);
    const hurtTimer = p.hurtTimer || 0;
    const isRolling = Boolean(p.rolling);
    const activeGrazeFlash = Math.max(grazeFlashTimer, state.grazeFlashTimer || 0);
    const isFlashingGraze = activeGrazeFlash > 0 || (state.grazeCombo || 0) > 0;

    // 1. Faint Dotted Graze Boundary Ring (pulses bright cyan/gold on Graze!)
    ctx.save();
    const ringAlpha =
      activeGrazeFlash > 0
        ? 0.45 + 0.45 * clamp(activeGrazeFlash / 0.28, 0, 1)
        : (state.grazeCombo || 0) > 0
          ? 0.32 + 0.14 * Math.sin(t * 12)
          : 0.15;
    ctx.strokeStyle = activeGrazeFlash > 0 ? '#FFE64D' : '#38F2FF';
    ctx.globalAlpha = ringAlpha;
    ctx.lineWidth = activeGrazeFlash > 0 ? 2 : 1.5;
    ctx.setLineDash([4, 5]);
    ctx.lineDashOffset = -t * (isFlashingGraze ? 36 : 14);
    ctx.beginPath();
    ctx.arc(px, py, GRAZE_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 2. Dodge-Roll Glowing Cyan/White Fading Pixel Afterimages
    const afterimages = Array.isArray(p.afterimages) ? p.afterimages : [];
    for (let i = 0; i < afterimages.length; i++) {
      const img = afterimages[i];
      const a = clamp(img.alpha ?? 0.45, 0, 1);
      if (a <= 0.02) continue;
      ctx.save();
      ctx.translate(Math.round(img.x), Math.round(img.y));
      if (typeof img.angle === 'number') ctx.rotate(img.angle);
      ctx.globalAlpha = a * 0.7;
      drawPixelGrid(
        ctx,
        PLAYER_ROLL_GRID,
        { W: '#FFFFFF', C: '#2BF0FF', D: '#0CA5C4' },
        0,
        0,
        2,
        false,
        i % 2 === 0 ? '#2BF0FF' : '#B8FCFF'
      );
      ctx.restore();
    }

    // 3. Player Sprite (with crisp hurt i-frame opacity blink)
    ctx.save();
    let spriteAlpha = 1;
    let hurtRedTint = false;
    if (hurtTimer > 0) {
      const blinkOff = Math.floor(hurtTimer * 22) % 2 === 0;
      spriteAlpha = blinkOff ? 0.3 : 1;
      hurtRedTint = hurtTimer > 1.02;
    }
    ctx.globalAlpha = spriteAlpha;

    if (isRolling) {
      // Tucked Spinning Pixel Roll Sprite + Cyan I-Frame Speed Halo!
      const rollProg = clamp((p.rollTimer || 0) / (ROLL_DURATION || 0.28), 0, 1);
      const dirSign = (p.rollDirX || p.facingX || 1) >= 0 ? 1 : -1;
      const spinAngle = rollProg * Math.PI * 4 * dirSign;

      // Crisp cyan i-frame ring around rolling warrior
      ctx.strokeStyle = '#2BF0FF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, PLAYER_RADIUS + 4, spinAngle, spinAngle + Math.PI * 1.35);
      ctx.stroke();

      ctx.translate(px, py);
      ctx.rotate(spinAngle);
      drawPixelGrid(
        ctx,
        PLAYER_ROLL_GRID,
        {
          W: '#FFFFFF',
          C: '#2BF0FF',
          D: '#1A243B',
        },
        0,
        0,
        2
      );
      ctx.restore();
    } else {
      // Expressive Top-Down Pixel Adventurer (~18x20 px)
      const fx = typeof p.facingX === 'number' ? p.facingX : 0;
      const fy = typeof p.facingY === 'number' ? p.facingY : -1;
      const moving = Math.hypot(p.vx || 0, p.vy || 0) > 12;
      const walkPhase = p.walkPhase || 0;
      const stepOsc = moving ? Math.sin(walkPhase * 12) : 0;

      // Subtle grounded pixel shadow
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(px - 7, py + 8, 14, 3);

      // Fluttering cyan scarf tail trailing behind facing vector
      const tailDirX = -fx;
      const tailDirY = -fy;
      const tailLen = Math.hypot(tailDirX, tailDirY) || 1;
      const ux = tailDirX / tailLen;
      const uy = tailDirY / tailLen;
      const flutter = Math.sin(t * 14 + walkPhase * 4) * 2;
      ctx.fillStyle = hurtRedTint ? '#FF4466' : '#2BF0FF';
      ctx.fillRect(Math.round(px + ux * 8 - 2), Math.round(py + uy * 5), 4, 4);
      ctx.fillStyle = hurtRedTint ? '#FF99AA' : '#96FAFF';
      ctx.fillRect(
        Math.round(px + ux * 12 - 1 + -uy * flutter),
        Math.round(py + uy * 8 + ux * flutter),
        3,
        3
      );

      // Animated Stepping Boots (drawn at bottom row y = py + 8)
      const leftBootOff = moving ? (stepOsc > 0.2 ? -2 : stepOsc < -0.2 ? 1 : 0) : 0;
      const rightBootOff = moving ? (stepOsc < -0.2 ? -2 : stepOsc > 0.2 ? 1 : 0) : 0;
      ctx.fillStyle = '#E2EEFF';
      ctx.fillRect(px - 5, py + 7 + leftBootOff, 4, 3);
      ctx.fillRect(px + 1, py + 7 + rightBootOff, 4, 3);

      // Main Pixel Adventurer Body (front view or back-of-hood when facing straight UP)
      const facingStraightUp = fy < -0.78 && Math.abs(fx) < 0.4;
      const bodyPalette = {
        W: '#FFFFFF',
        C: hurtRedTint ? '#FF5570' : '#2BF0FF',
        T: hurtRedTint ? '#B81D38' : '#09A3BF',
        D: '#192136',
        S: '#F7D7B5',
      };
      drawPixelGrid(
        ctx,
        facingStraightUp ? PLAYER_BACK_GRID : PLAYER_FRONT_GRID,
        bodyPalette,
        px,
        py - 1,
        2
      );

      // Expressive Pixel Eyes shifting cleanly toward (facingX, facingY)
      if (!facingStraightUp) {
        const lookX = clamp(Math.round(fx * 2), -2, 2);
        const lookY = clamp(Math.round(fy * 1.2), -1, 1);
        ctx.fillStyle = '#080B14';
        ctx.fillRect(px - 4 + lookX, py - 3 + lookY, 2, 3);
        ctx.fillRect(px + 2 + lookX, py - 3 + lookY, 2, 3);
        // Tiny crisp white specular eye glint
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(px - 4 + lookX, py - 3 + lookY, 1, 1);
        ctx.fillRect(px + 2 + lookX, py - 3 + lookY, 1, 1);
      }

      ctx.restore();
    }

    // 4. Micro Roll-Cooldown Bar right beneath the character
    const cd = p.rollCooldown || 0;
    const maxCd = ROLL_COOLDOWN || 0.9;
    if (cd > 0 || rollReadyFlashTimer > 0) {
      const barW = 22;
      const barH = 4;
      const bx = Math.round(px - barW / 2);
      const by = Math.round(py + 15);

      ctx.save();
      if (cd > 0) {
        const fillFrac = clamp(1 - cd / maxCd, 0, 1);
        ctx.fillStyle = '#000000';
        ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
        ctx.fillStyle = '#334155';
        ctx.fillRect(bx, by, barW, barH);
        ctx.fillStyle = '#2BF0FF';
        ctx.fillRect(bx, by, Math.round(barW * fillFrac), barH);
      } else if (rollReadyFlashTimer > 0) {
        // Crisp cyan/white flash when Takla finishes recharging!
        const a = clamp(rollReadyFlashTimer / 0.28, 0, 1);
        ctx.globalAlpha = a;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(bx - 2, by - 1, barW + 4, barH + 2);
        ctx.fillStyle = '#2BF0FF';
        ctx.fillRect(bx, by, barW, barH);
      }
      ctx.restore();
    }
  }

  // --------------------------------------------------------------------------
  // Layer 4E: Retro Pixel Bullets (pellet, spear, shard, orb)
  // --------------------------------------------------------------------------
  function drawBullet(b, t) {
    const x = Math.round(b.x);
    const y = Math.round(b.y);
    const r = Math.max(3, Math.round(b.radius || 5));
    const color = b.color || '#FFFFFF';
    const style = b.style || 'pellet';
    const age = b.age || 0;

    ctx.save();

    if (style === 'spear') {
      const ang = typeof b.angle === 'number' ? b.angle : Math.atan2(b.vy || 0, b.vx || 1);
      ctx.translate(x, y);
      ctx.rotate(ang);
      // Directional sharp pixel spearhead
      ctx.fillStyle = color;
      ctx.fillRect(-r * 1.9, -2, r * 2.6, 4);
      ctx.beginPath();
      ctx.moveTo(r * 1.8, 0);
      ctx.lineTo(-r * 0.3, -r * 0.95);
      ctx.lineTo(-r * 0.7, 0);
      ctx.lineTo(-r * 0.3, r * 0.95);
      ctx.closePath();
      ctx.fill();
      // Gleaming white spear core
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-r * 0.5, -1.5, r * 1.7, 3);
    } else if (style === 'shard') {
      const ang = (typeof b.angle === 'number' ? b.angle : 0) + age * 8.5;
      ctx.translate(x, y);
      ctx.rotate(ang);
      const s = Math.round(r * 1.25);
      ctx.fillStyle = color;
      ctx.fillRect(-s, -s, s * 2, s * 2);
      ctx.fillStyle = '#FFFFFF';
      const inner = Math.max(2, Math.round(s * 0.52));
      ctx.fillRect(-inner, -inner, inner * 2, inner * 2);
    } else if (style === 'orb') {
      const pulse = 1 + 0.16 * Math.sin(age * 16 + t * 4);
      const pr = Math.max(4, Math.round(r * pulse));
      // Retro stepped pixel circle
      ctx.fillStyle = color;
      ctx.fillRect(x - pr, y - Math.round(pr * 0.6), pr * 2, Math.round(pr * 1.2));
      ctx.fillRect(x - Math.round(pr * 0.6), y - pr, Math.round(pr * 1.2), pr * 2);
      // Bright pulsing white core
      const cr = Math.max(2, Math.round(pr * 0.55));
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x - cr, y - cr, cr * 2, cr * 2);
    } else {
      // Classic crisp retro pixel pellet
      ctx.fillStyle = color;
      ctx.fillRect(x - r, y - Math.max(2, r - 2), r * 2, Math.max(4, (r - 2) * 2));
      ctx.fillRect(x - Math.max(2, r - 2), y - r, Math.max(4, (r - 2) * 2), r * 2);
      const cr = Math.max(2, Math.round(r * 0.55));
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x - cr, y - cr, cr * 2, cr * 2);
    }

    // Subtle fleeting cyan graze glint if already grazed
    if (b.grazed) {
      ctx.strokeStyle = 'rgba(56, 242, 255, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x - r - 2, y - r - 2, (r + 2) * 2, (r + 2) * 2);
    }

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // Layer 6: Iconic Undertale Counter-Strike Eye-Shaped Target Minigame
  // --------------------------------------------------------------------------
  function drawStrikeMinigame(state, t) {
    const sb = state.strikeBar;
    if (!sb) return;

    const cx = ARENA.x + ARENA.w / 2;
    const cy = ARENA.y + ARENA.h / 2 - 4;
    const barW = 428;
    const barH = 128;
    const left = Math.round(cx - barW / 2);
    const right = Math.round(cx + barW / 2);

    ctx.save();

    // Header label above eye target
    drawOutlinedText(
      ctx,
      '⚔ KARŞI SALDIRI ⚔',
      cx,
      ARENA.y + 30,
      '#FFE64D',
      `bold 17px ${RETRO_FONT}`,
      'center',
      '#000000',
      4
    );

    // Define iconic Undertale almond/eye silhouette path
    const defineEyePath = () => {
      ctx.beginPath();
      ctx.moveTo(left, cy);
      ctx.quadraticCurveTo(cx, cy - barH * 0.96, right, cy);
      ctx.quadraticCurveTo(cx, cy + barH * 0.96, left, cy);
      ctx.closePath();
    };

    // Fill graded retro vertical bands clipped inside the eye shape
    ctx.save();
    defineEyePath();
    ctx.clip();

    // Exact bands matching engine thresholds: <=0.07 KRİTİK, <=0.18 GÜÇLÜ, <=0.34 İYİ, else ZAYIF
    const bands = [
      { from: 0.0, to: 0.16, color: '#991529' },
      { from: 0.16, to: 0.32, color: '#D96B0B' },
      { from: 0.32, to: 0.43, color: '#F5B81D' },
      { from: 0.43, to: 0.57, color: '#1EE87A' }, // Center CRITICAL sweet spot!
      { from: 0.57, to: 0.68, color: '#F5B81D' },
      { from: 0.68, to: 0.84, color: '#D96B0B' },
      { from: 0.84, to: 1.0, color: '#991529' },
    ];

    for (let i = 0; i < bands.length; i++) {
      const b = bands[i];
      const bx = left + b.from * barW;
      const bw = (b.to - b.from) * barW + 1;
      ctx.fillStyle = b.color;
      ctx.fillRect(bx, cy - barH, bw, barH * 2);
    }

    // Subtle horizontal pixel scanlines across target eye for authentic Undertale grid texture
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (let sy = cy - barH; sy <= cy + barH; sy += 6) {
      ctx.fillRect(left, sy, barW, 2);
    }

    // Vertical retro divider ticks between zones
    const dividers = [0.16, 0.32, 0.43, 0.57, 0.68, 0.84];
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    for (let i = 0; i < dividers.length; i++) {
      ctx.fillRect(Math.round(left + dividers[i] * barW) - 1, cy - barH, 2, barH * 2);
    }

    // Exact dead-center white/gold critical crosshair line
    const centerPulse = 0.7 + 0.3 * Math.sin(t * 14);
    ctx.fillStyle = `rgba(255, 255, 255, ${centerPulse})`;
    ctx.fillRect(Math.round(cx - 2), cy - barH, 4, barH * 2);

    ctx.restore();

    // Crisp 4px pure white pixel-style eye outline
    defineEyePath();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Inner subtle dark border line
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(left + 12, cy);
    ctx.quadraticCurveTo(cx, cy - barH * 0.82, right - 12, cy);
    ctx.quadraticCurveTo(cx, cy + barH * 0.82, left + 12, cy);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Zipping Vertical White Strike Cursor
    const cursorFrac = clamp(typeof sb.cursor === 'number' ? sb.cursor : 0.5, 0, 1);
    const cursorX = Math.round(left + cursorFrac * barW);
    const cursorTop = Math.round(cy - barH * 0.62);
    const cursorH = Math.round(barH * 1.24);
    const resolved = Boolean(sb.resolved);

    // Subtle motion trail while moving
    if (!resolved) {
      const dir = sb.dir || 1;
      for (let tr = 1; tr <= 3; tr++) {
        ctx.fillStyle = `rgba(255, 255, 255, ${0.26 - tr * 0.07})`;
        ctx.fillRect(cursorX - dir * tr * 9 - 3, cursorTop + 6, 6, cursorH - 12);
      }
    }

    // Iconic Undertale hit-confirm black/white alternating flash when resolved
    const flashBlack = resolved && Math.floor(t * 28) % 2 === 0;
    ctx.fillStyle = flashBlack ? '#FFFFFF' : '#000000';
    ctx.fillRect(cursorX - 7, cursorTop - 3, 14, cursorH + 6);
    ctx.fillStyle = flashBlack ? '#000000' : '#FFFFFF';
    ctx.fillRect(cursorX - 4, cursorTop, 8, cursorH);

    // Top & bottom diamond pointer tips on cursor
    ctx.fillStyle = resolved ? '#FFE64D' : '#FFFFFF';
    ctx.fillRect(cursorX - 6, cursorTop - 8, 12, 4);
    ctx.fillRect(cursorX - 6, cursorTop + cursorH + 4, 12, 4);

    // Bottom prompt OR resolved strike rating banner
    if (resolved) {
      const rating = sb.rating || 'VURUŞ!';
      const dmg = sb.dmg || 0;
      const ratingColor =
        rating.includes('KRİTİK')
          ? '#22FF88'
          : rating.includes('GÜÇLÜ')
            ? '#FFE64D'
            : rating.includes('İYİ')
              ? '#5CEEFF'
              : '#CBD5E1';
      drawOutlinedText(
        ctx,
        `${rating}  -${dmg} HP`,
        cx,
        ARENA.y + ARENA.h - 28,
        ratingColor,
        `bold 22px ${RETRO_FONT}`,
        'center',
        '#000000',
        5
      );
    } else {
      const blinkPrompt = Math.floor(t * 6) % 2 === 0;
      drawOutlinedText(
        ctx,
        '[SPACE / TIKLA] VUR!',
        cx,
        ARENA.y + ARENA.h - 28,
        blinkPrompt ? '#FFFFFF' : '#FFE64D',
        `bold 19px ${RETRO_FONT}`,
        'center',
        '#000000',
        4
      );
    }

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // Layer 7: Iconic Undertale Diagonal Boss Slash & Retro Damage Popup
  // --------------------------------------------------------------------------
  function drawBossSlash(state, t) {
    const slash = state.bossSlash;
    if (!slash || !slash.active) return;

    const sx = Math.round(typeof slash.x === 'number' ? slash.x : LOGICAL_W / 2);
    const sy = Math.round(typeof slash.y === 'number' ? slash.y : 114);
    const maxT = Math.max(0.001, slash.maxTimer || 0.85);
    const prog = clamp(1 - (typeof slash.timer === 'number' ? slash.timer : 0) / maxT, 0, 1);

    ctx.save();

    // Phase A (first 48%): Sweeping pixel-stepped crimson/white diagonal crescent slash!
    if (prog < 0.56) {
      const sp = clamp(prog / 0.42, 0, 1);
      const fade = prog > 0.36 ? clamp(1 - (prog - 0.36) / 0.2, 0, 1) : 1;
      ctx.globalAlpha = fade;

      const x0 = sx + 82;
      const y0 = sy - 76;
      const x1 = sx - 82;
      const y1 = sy + 76;
      const curX = x0 + (x1 - x0) * sp;
      const curY = y0 + (y1 - y0) * sp;

      // Stepped pixel crescent slash trail
      const segs = 18;
      for (let i = 0; i <= segs; i++) {
        const f = (i / segs) * sp;
        const bx = x0 + (x1 - x0) * f;
        const by = y0 + (y1 - y0) * f;
        // Slight outward arc curve
        const bend = Math.sin(f * Math.PI) * 18;
        const px = Math.round(bx - bend);
        const py = Math.round(by - bend * 0.65);
        const thickness = Math.max(4, Math.round(Math.sin((i / segs) * Math.PI) * 20));

        // Crimson outer slash aura
        ctx.fillStyle = '#FF2244';
        ctx.fillRect(px - thickness / 2 - 3, py - thickness / 2 - 3, thickness + 6, thickness + 6);
        // Blinding white pixel blade core
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(px - thickness / 2, py - thickness / 2, thickness, thickness);
      }

      // Impact star glint at slash tip
      if (sp < 0.98) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(Math.round(curX - 18), Math.round(curY - 3), 36, 6);
        ctx.fillRect(Math.round(curX - 3), Math.round(curY - 18), 6, 36);
      }
    }

    // Phase B: Iconic Undertale Bouncing Damage Popup (`-68 KRİTİK!`)
    const bounceT = clamp(prog * 1.45, 0, 1);
    const bounceY = -Math.sin(bounceT * Math.PI) * 34 - prog * 12;
    const dmg = slash.dmg || 0;
    const rating = slash.rating || '';
    const isCrit = rating.includes('KRİTİK');
    const popColor = isCrit
      ? Math.floor(t * 20) % 2 === 0
        ? '#FFE64D'
        : '#FF3355'
      : rating.includes('GÜÇLÜ')
        ? '#FF9F1C'
        : rating.includes('İYİ')
          ? '#5CEEFF'
          : '#FFFFFF';

    const label = rating ? `-${dmg} ${rating}` : `-${dmg}`;
    drawOutlinedText(
      ctx,
      label,
      sx,
      Math.round(sy - 56 + bounceY),
      popColor,
      `bold ${isCrit ? 30 : 25}px ${RETRO_FONT}`,
      'center',
      '#000000',
      6
    );

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // Layer 8: Crisp Pixel Particles & Floating Micro-Texts
  // --------------------------------------------------------------------------
  function drawParticles(particles) {
    if (!Array.isArray(particles) || particles.length === 0) return;

    ctx.save();
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      const alpha =
        typeof pt.alpha === 'number'
          ? pt.alpha
          : typeof pt.life === 'number' && typeof pt.maxLife === 'number' && pt.maxLife > 0
            ? pt.life / pt.maxLife
            : 1;
      if (alpha <= 0.02) continue;

      const sz = Math.max(2, Math.round(pt.size || pt.r || 4));
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.fillStyle = pt.color || '#FFFFFF';
      ctx.fillRect(Math.round(pt.x - sz / 2), Math.round(pt.y - sz / 2), sz, sz);
    }
    ctx.restore();
  }

  function drawFloatingTexts(floatingTexts, state) {
    if (!Array.isArray(floatingTexts) || floatingTexts.length === 0) return;

    // Avoid duplicating the big Boss Slash damage popup drawn by drawBossSlash
    const activeSlash = state && state.bossSlash && state.bossSlash.active ? state.bossSlash : null;
    const slashTextKey = activeSlash
      ? (activeSlash.rating ? `-${activeSlash.dmg} ${activeSlash.rating}` : `-${activeSlash.dmg}`)
      : null;

    const isStrike = Boolean(state && state.status === 'strike');

    ctx.save();
    for (let i = 0; i < floatingTexts.length; i++) {
      const ft = floatingTexts[i];
      if (!ft || !ft.text) continue;
      if (slashTextKey && ft.text === slashTextKey) continue;
      if (isStrike && String(ft.text).toUpperCase().includes('SALDIRI')) continue;
      const alpha =
        typeof ft.alpha === 'number'
          ? ft.alpha
          : typeof ft.life === 'number' && typeof ft.maxLife === 'number' && ft.maxLife > 0
            ? clamp(ft.life / ft.maxLife, 0, 1)
            : 1;
      if (alpha <= 0.02) continue;

      const size = Math.round(ft.size || (ft.scale ? 14 * ft.scale : 14));
      ctx.globalAlpha = alpha;
      drawOutlinedText(
        ctx,
        String(ft.text),
        Math.round(ft.x),
        Math.round(ft.y),
        ft.color || '#5CEEFF',
        `bold ${size}px ${RETRO_FONT}`,
        'center',
        '#000000',
        4
      );
    }
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // Layer 9: Dramatic Retro Phase Transition Banner
  // --------------------------------------------------------------------------
  function drawPhaseTransitionBanner(state, t) {
    if (state.status !== 'phase_transition') return;

    const phaseIdx = clamp((state.phase || 1) - 1, 0, PHASES.length - 1);
    const meta = PHASES[phaseIdx] || {
      id: state.phase || 1,
      name: `FAZ ${state.phase || 1}`,
      subtitle: '',
      color: '#FFFFFF',
      accent: '#FF2442',
      bossQuote: 'Gölge yükseliyor...',
    };
    const vis = PHASE_VISUALS[state.phase] || PHASE_VISUALS[1];

    const bandY = ARENA.y + 62;
    const bandH = 176;
    const cx = LOGICAL_W / 2;
    const flash = (state.phaseBannerTimer || 0) > 1.38;

    ctx.save();

    // Subtle dark backdrop dim
    ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
    ctx.fillRect(0, ARENA.y - 4, LOGICAL_W, ARENA.h + 8);

    // Pure black dramatic retro sash with crisp 4px pure white borders
    ctx.fillStyle = flash ? '#FFFFFF' : '#000000';
    ctx.fillRect(0, bandY, LOGICAL_W, bandH);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, bandY, LOGICAL_W, 4);
    ctx.fillRect(0, bandY + bandH - 4, LOGICAL_W, 4);

    ctx.fillStyle = vis.accent;
    ctx.fillRect(0, bandY + 8, LOGICAL_W, 2);
    ctx.fillRect(0, bandY + bandH - 10, LOGICAL_W, 2);

    if (!flash) {
      // Phase eyebrow tag
      drawOutlinedText(
        ctx,
        `★  FAZ ${meta.id || state.phase} / 3  ★`,
        cx,
        bandY + 38,
        vis.accent,
        `bold 16px ${RETRO_FONT}`,
        'center',
        '#000000',
        3
      );

      // Bold Phase Title (avoid duplicating subtitle if name already includes it)
      const title =
        meta.subtitle && !String(meta.name || '').toLowerCase().includes(String(meta.subtitle).toLowerCase())
          ? `${meta.name}: ${meta.subtitle}`
          : meta.name;
      drawOutlinedText(
        ctx,
        String(title).toUpperCase(),
        cx,
        bandY + 78,
        '#FFFFFF',
        `bold 22px ${RETRO_FONT}`,
        'center',
        '#000000',
        4
      );

      // Boss's Turkish retro battle quote with Undertale '*' prefix & blinking cursor
      const rawQuote = String(meta.bossQuote || 'Gölgeden kaçış yok!').trim();
      const formattedQuote = /^[“"']/.test(rawQuote) ? rawQuote : `"${rawQuote}"`;
      const cursorBlink = Math.floor(t * 7) % 2 === 0 ? ' _' : '  ';
      drawOutlinedText(
        ctx,
        `* ${formattedQuote}${cursorBlink}`,
        cx,
        bandY + 128,
        vis.secondary,
        `bold 15px ${RETRO_FONT}`,
        'center',
        '#000000',
        3
      );
    }

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // Layer 10: Crisp Retro Stage Caption Below Arena + Subtle CRT Backdrop Lines
  // --------------------------------------------------------------------------
  function drawStageCaption(state, t) {
    const phaseIdx = clamp((state.phase || 1) - 1, 0, PHASES.length - 1);
    const meta = PHASES[phaseIdx];
    const vis = PHASE_VISUALS[state.phase] || PHASE_VISUALS[1];

    ctx.save();
    let caption = '';
    if (state.status === 'strike') {
      caption = '* Tam ortadaki yeşil şeritte vur — KRİTİK HASAR!';
    } else if (state.mode === 'endless' && state.status === 'playing') {
      caption = `* SONSUZ ARENA — Tempo yükseliyor! Graze ile takla süreni kısalt.`;
    } else if (meta && state.status === 'playing') {
      caption = `* ${meta.name}`;
    } else if (state.status === 'title') {
      caption = '* GÖLGE HÜKÜMDAR seni bekliyor...';
    }

    if (caption) {
      drawOutlinedText(
        ctx,
        caption,
        LOGICAL_W / 2,
        ARENA.y + ARENA.h + 36,
        state.status === 'strike' ? '#FFE64D' : vis.secondary,
        `bold 14px ${RETRO_FONT}`,
        'center',
        '#000000',
        3
      );
    }

    // Active Graze Combo callout tucked crisply next to top-right outside Arena border
    if ((state.grazeCombo || 0) >= 2 && state.status === 'playing') {
      const pulse = 1 + 0.08 * Math.sin(t * 16);
      ctx.save();
      ctx.translate(ARENA.x + ARENA.w + 18, ARENA.y + 24);
      ctx.scale(pulse, pulse);
      drawOutlinedText(
        ctx,
        `GRAZE x${state.grazeCombo}`,
        0,
        0,
        '#38F2FF',
        `bold 16px ${RETRO_FONT}`,
        'left',
        '#000000',
        4
      );
      ctx.restore();
    }

    // Ultra-subtle CRT scanline polish across full logical stage
    ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
    for (let y = 0; y < LOGICAL_H; y += 4) {
      ctx.fillRect(0, y, LOGICAL_W, 1);
    }

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // Main Render Entrypoint
  // --------------------------------------------------------------------------
  function render(state, time) {
    if (!ctx || !state) return;
    ensureSize();

    const { t, dt } = resolveTime(time);

    // Track local graze flash & roll-ready flash cleanly
    const curGraze = state.grazeCount || 0;
    if (curGraze > prevGrazeCount) {
      grazeFlashTimer = 0.3;
    }
    prevGrazeCount = curGraze;
    if (grazeFlashTimer > 0) grazeFlashTimer = Math.max(0, grazeFlashTimer - dt);

    const curCd = state.player ? state.player.rollCooldown || 0 : 0;
    if (prevRollCooldown > 0 && curCd <= 0) {
      rollReadyFlashTimer = 0.28;
    }
    prevRollCooldown = curCd;
    if (rollReadyFlashTimer > 0) rollReadyFlashTimer = Math.max(0, rollReadyFlashTimer - dt);

    // Reset transform & clear entire backing buffer pitch-black
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Uniform aspect-preserving scale from logical 960x620 into responsive canvas
    const scale = Math.min(canvas.width / LOGICAL_W, canvas.height / LOGICAL_H);
    const offsetX = Math.floor((canvas.width - LOGICAL_W * scale) * 0.5);
    const offsetY = Math.floor((canvas.height - LOGICAL_H * scale) * 0.5);

    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    ctx.imageSmoothingEnabled = false;

    const phase = clamp(state.phase || 1, 1, 3);

    // Layer 0: Pitch-black stage + classic Undertale retro battle-grid backdrop
    drawBackgroundGrid(phase, t, state);

    // Layer 1: Smooth pixel-snapped screen shake offset
    let shakeX = 0;
    let shakeY = 0;
    if ((state.shakeTimer || 0) > 0) {
      const mag = (state.shakeMag || 6) * clamp(state.shakeTimer / 0.18, 0.25, 1);
      shakeX = Math.round(Math.sin(t * 95) * mag);
      shakeY = Math.round(Math.cos(t * 113) * mag);
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // Layer 2: Animated Retro Pixel Boss above Arena
    drawBoss(state, t);

    // Layer 3: Pure-Black Arena Interior Box (100% hazard readability!)
    ctx.fillStyle = '#000000';
    ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // Ultra-subtle interior pixel corner dots for spatial grounding without hurting pure-black contrast
    ctx.fillStyle = '#141924';
    for (let gx = ARENA.x + 52; gx < ARENA.x + ARENA.w; gx += 52) {
      for (let gy = ARENA.y + 50; gy < ARENA.y + ARENA.h; gy += 50) {
        ctx.fillRect(gx, gy, 2, 2);
      }
    }

    const beams = Array.isArray(state.beams) ? state.beams : [];
    const walls = Array.isArray(state.walls) ? state.walls : [];
    const slams = Array.isArray(state.slams) ? state.slams : [];
    const bullets = Array.isArray(state.bullets) ? state.bullets : [];

    // Layer 4: Clipped Arena Interior Gameplay Entities
    ctx.save();
    ctx.beginPath();
    ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    ctx.clip();

    // 4A. Warning beams underneath everything
    for (let i = 0; i < beams.length; i++) {
      if (beams[i].state === 'warn') drawBeamWarn(beams[i], t);
    }

    // 4B. Phase 3 Slam danger zones underneath player & bullets
    for (let i = 0; i < slams.length; i++) {
      if (slams[i].state === 'warn') drawSlamWarn(slams[i], t);
    }

    // 4C. Phase 2 Moving Bone & Blade Obstacle Walls
    for (let i = 0; i < walls.length; i++) {
      drawMovingWall(walls[i], t);
    }

    // 4D. Top-Down Pixel Character (hidden during Strike eye minigame so eye stays crystal clean)
    if (state.status !== 'strike') {
      drawPlayer(state, t);
    }

    // 4E. Crisp Pixel Bullets
    for (let i = 0; i < bullets.length; i++) {
      drawBullet(bullets[i], t);
    }

    // 4F. Firing / Fading Beams (blinding pure white core + intense crimson glow!)
    for (let i = 0; i < beams.length; i++) {
      if (beams[i].state === 'fire' || beams[i].state === 'fade') {
        drawBeamFireOrFade(beams[i], t);
      }
    }

    ctx.restore();

    // Layer 5: Crisp 4px Pure White Arena Box Border + Overlapping Dramatic Elements
    const justHurt = state.player && (state.player.hurtTimer || 0) > 1.0;
    ctx.strokeStyle = justHurt ? '#FF2442' : '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.strokeRect(ARENA.x - 2, ARENA.y - 2, ARENA.w + 4, ARENA.h + 4);

    // Beam origin emitter diamonds sitting dramatically right on the white Arena border!
    drawBeamEdgeEmitters(beams, t);

    // Phase 3 Giant Boss Fist/Claw Impacts (unclipped so massive fist overlaps Arena border!)
    for (let i = 0; i < slams.length; i++) {
      if (slams[i].state === 'impact' || slams[i].state === 'fade') {
        drawSlamImpact(slams[i], t);
      }
    }

    // Layer 6: Undertale Counter-Strike Eye-Shaped Target Minigame
    if (state.status === 'strike') {
      drawStrikeMinigame(state, t);
    }

    // Layer 7: Iconic Undertale Diagonal Red/White Boss Slash & Damage Popup
    drawBossSlash(state, t);

    // Layer 8: Crisp Pixel Particles (graze sparks, impact debris) & Floating Micro-Texts
    drawParticles(state.particles);
    drawFloatingTexts(state.floatingTexts, state);

    // Layer 9: Dramatic Retro Phase Transition Banner
    drawPhaseTransitionBanner(state, t);

    // Layer 10: Subtle Stage Caption, Graze Callout & CRT Polish
    drawStageCaption(state, t);

    ctx.restore();
  }

  resize();

  return {
    resize,
    render,
  };
}
