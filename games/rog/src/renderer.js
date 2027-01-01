/**
 * ROG — Dark Souls / Blasphemous-Inspired 2D Pixel-Art Renderer
 * Renders into a razor-sharp 480x270 logical pixel buffer (imageSmoothingEnabled = false)
 * scaled cleanly to the responsive viewport canvas.
 */

import {
  LOGICAL_W,
  LOGICAL_H,
  TILE_SIZE,
  PLAYER_STATES,
  ENEMY_STATES,
} from './config.js';
import { createSpriteBank } from './sprites.js';

// Deterministic seeded PRNG for consistent gothic skyline & embers
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

// Pre-generated gothic architectural templates for seamless far & mid parallax
function buildFarSkyline() {
  const period = 720;
  const structures = [
    // { x, w, h, kind: 'cathedral'|'belfry'|'spire'|'ruin'|'dome', broken }
    { x: 10,  w: 62, h: 112, kind: 'ruin',      broken: true },
    { x: 64,  w: 42, h: 158, kind: 'belfry',    broken: false },
    { x: 112, w: 96, h: 196, kind: 'cathedral', broken: false },
    { x: 204, w: 46, h: 126, kind: 'spire',     broken: true },
    { x: 244, w: 72, h: 104, kind: 'ruin',      broken: true },
    { x: 310, w: 54, h: 168, kind: 'belfry',    broken: true },
    { x: 368, w: 68, h: 132, kind: 'dome',      broken: false },
    { x: 432, w: 88, h: 184, kind: 'cathedral', broken: true },
    { x: 516, w: 44, h: 146, kind: 'spire',     broken: false },
    { x: 556, w: 76, h: 114, kind: 'ruin',      broken: true },
    { x: 628, w: 48, h: 162, kind: 'belfry',    broken: false },
    { x: 672, w: 52, h: 122, kind: 'spire',     broken: true },
  ];
  const fireZones = [
    { x: 46,  w: 74, phase: 0.2 },
    { x: 188, w: 88, phase: 1.7 },
    { x: 334, w: 92, phase: 3.1 },
    { x: 492, w: 84, phase: 4.4 },
    { x: 620, w: 96, phase: 5.3 },
  ];
  const smokeStacks = [
    { x: 86,  y: 122, phase: 0.5, scale: 1.0 },
    { x: 226, y: 134, phase: 2.1, scale: 1.15 },
    { x: 392, y: 126, phase: 3.8, scale: 0.95 },
    { x: 542, y: 130, phase: 5.0, scale: 1.2 },
    { x: 668, y: 120, phase: 1.2, scale: 1.0 },
  ];
  return { period, structures, fireZones, smokeStacks };
}

function buildMidRuins() {
  const period = 640;
  const segments = [
    { x: 0,   w: 92,  h: 134, kind: 'facade',  windows: [1, 0, 1], brokenTop: 1 },
    { x: 92,  w: 116, h: 102, kind: 'viaduct', arches: 3, collapsedIdx: 1 },
    { x: 208, w: 82,  h: 152, kind: 'tower',   windows: [1, 1], brokenTop: 2 },
    { x: 290, w: 108, h: 98,  kind: 'viaduct', arches: 3, collapsedIdx: 2 },
    { x: 398, w: 98,  h: 142, kind: 'facade',  windows: [0, 1, 1], brokenTop: 3 },
    { x: 496, w: 68,  h: 116, kind: 'ruinwall', windows: [1], brokenTop: 1 },
    { x: 564, w: 76,  h: 148, kind: 'tower',   windows: [0, 1], brokenTop: 0 },
  ];
  const plumes = [
    { x: 54,  baseY: 138, phase: 0.4 },
    { x: 244, baseY: 126, phase: 2.0 },
    { x: 448, baseY: 132, phase: 3.9 },
    { x: 598, baseY: 128, phase: 5.2 },
  ];
  return { period, segments, plumes };
}

function createAmbientParticles() {
  const rand = mulberry32(0x524f4731); // 'ROG1'
  const embers = [];
  const ash = [];

  // 46 glowing rising ember sparks
  for (let i = 0; i < 46; i++) {
    embers.push({
      x: rand() * LOGICAL_W,
      y: rand() * LOGICAL_H,
      vx: 8 + rand() * 18,
      vy: -(14 + rand() * 34),
      size: rand() < 0.72 ? 1 : 2,
      phase: rand() * Math.PI * 2,
      flickerSpeed: 5 + rand() * 10,
      parallax: rand() < 0.55 ? 1.08 : 0.72,
      hot: rand() < 0.42,
    });
  }

  // 26 drifting gray ash flakes (total = 72 ambient particles > 55 required!)
  for (let i = 0; i < 26; i++) {
    ash.push({
      x: rand() * LOGICAL_W,
      y: rand() * LOGICAL_H,
      vx: -(6 + rand() * 12),
      vy: 5 + rand() * 11,
      wobbleAmp: 4 + rand() * 9,
      wobbleFreq: 1.2 + rand() * 2.0,
      phase: rand() * Math.PI * 2,
      size: rand() < 0.65 ? 1 : 2,
      parallax: 0.6 + rand() * 0.5,
      alpha: 0.25 + rand() * 0.32,
    });
  }

  return { embers, ash };
}

export function createRogRenderer(canvas, passedSpriteBank) {
  const spriteBank = passedSpriteBank || createSpriteBank();

  // Offscreen crisp logical pixel buffer (480 x 270)
  const hasDoc = typeof document !== 'undefined';
  const buffer = hasDoc ? document.createElement('canvas') : null;
  if (buffer) {
    buffer.width = LOGICAL_W;
    buffer.height = LOGICAL_H;
  }
  const bctx = buffer ? buffer.getContext('2d', { alpha: false }) : null;
  if (bctx) {
    bctx.imageSmoothingEnabled = false;
  }

  const displayCtx = canvas && typeof canvas.getContext === 'function'
    ? canvas.getContext('2d', { alpha: false })
    : null;
  if (displayCtx) {
    displayCtx.imageSmoothingEnabled = false;
  }

  const farSkyline = buildFarSkyline();
  const midRuins = buildMidRuins();
  const ambient = createAmbientParticles();

  // Renderer internal state
  let camX = 0;
  let camInitialized = false;
  let lastCssW = 0;
  let lastCssH = 0;
  let dstRect = { x: 0, y: 0, w: LOGICAL_W, h: LOGICAL_H };

  // Roll ghost trail buffer
  const rollGhosts = [];
  let ghostAccum = 0;

  // Parry flash origin memory (kept near player's clash point)
  let lastParryOrigin = null;

  function resize() {
    if (!canvas || !displayCtx) return;
    const rect = typeof canvas.getBoundingClientRect === 'function'
      ? canvas.getBoundingClientRect()
      : { width: 0, height: 0 };
    const winW = typeof window !== 'undefined' ? window.innerWidth : LOGICAL_W * 2;
    const winH = typeof window !== 'undefined' ? window.innerHeight : LOGICAL_H * 2;
    const cssW = Math.max(1, Math.round(rect.width || canvas.clientWidth || winW));
    const cssH = Math.max(1, Math.round(rect.height || canvas.clientHeight || winH));
    const dpr = typeof window !== 'undefined'
      ? Math.min(window.devicePixelRatio || 1, 2)
      : 1;

    lastCssW = cssW;
    lastCssH = cssH;

    const targetW = Math.max(LOGICAL_W, Math.round(cssW * dpr));
    const targetH = Math.max(LOGICAL_H, Math.round(cssH * dpr));

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    displayCtx.imageSmoothingEnabled = false;

    const logicalAspect = LOGICAL_W / LOGICAL_H;
    const canvasAspect = targetW / targetH;
    if (Math.abs(canvasAspect - logicalAspect) < 0.025) {
      dstRect = { x: 0, y: 0, w: targetW, h: targetH };
    } else {
      const scale = Math.min(targetW / LOGICAL_W, targetH / LOGICAL_H);
      const dw = Math.round(LOGICAL_W * scale);
      const dh = Math.round(LOGICAL_H * scale);
      dstRect = {
        x: Math.floor((targetW - dw) * 0.5),
        y: Math.floor((targetH - dh) * 0.5),
        w: dw,
        h: dh,
      };
    }
  }

  function autoCheckResize() {
    if (!canvas) return;
    const cw = canvas.clientWidth || 0;
    const ch = canvas.clientHeight || 0;
    if (cw > 0 && ch > 0 && (cw !== lastCssW || ch !== lastCssH)) {
      resize();
    }
  }

  // ---- Sprite alignment helper (works cleanly whether sprite uses bottom-center or top-left anchor) ----
  function drawAnchoredSprite(ctx, key, anchorScreenX, anchorScreenY, opts = {}) {
    if (!spriteBank || typeof spriteBank.drawSprite !== 'function') return;
    const sp = typeof spriteBank.getSprite === 'function' ? spriteBank.getSprite(key) : null;
    if (!sp) return;
    // spriteBank.drawSprite draws at (x, y) using its internal anchorX / anchorY.
    // For tiles (anchorX=0, anchorY=0), callers pass top-left directly.
    // For bottom-centered entities/props, callers pass bottom-center directly.
    spriteBank.drawSprite(ctx, key, Math.round(anchorScreenX), Math.round(anchorScreenY), opts);
  }

  function drawTileSprite(ctx, key, screenX, screenY) {
    if (!spriteBank || typeof spriteBank.drawSprite !== 'function') return;
    const sp = typeof spriteBank.getSprite === 'function' ? spriteBank.getSprite(key) : null;
    const ax = sp && typeof sp.anchorX === 'number' ? sp.anchorX : 0;
    const ay = sp && typeof sp.anchorY === 'number' ? sp.anchorY : 0;
    spriteBank.drawSprite(ctx, key, Math.round(screenX + ax), Math.round(screenY + ay), {
      flipX: false,
      scale: 1,
      alpha: 1,
    });
  }

  function drawPropAtBase(ctx, key, baseCenterX, baseBottomY, opts = {}) {
    if (!spriteBank || typeof spriteBank.drawSprite !== 'function') return;
    const sp = typeof spriteBank.getSprite === 'function' ? spriteBank.getSprite(key) : null;
    if (!sp) return;
    // Convert desired bottom-center into whatever anchor the sprite defines
    const ax = typeof sp.anchorX === 'number' ? sp.anchorX : 0;
    const ay = typeof sp.anchorY === 'number' ? sp.anchorY : 0;
    const w = sp.w || 16;
    const h = sp.h || 16;
    const drawX = Math.round(baseCenterX - w * 0.5 + ax);
    const drawY = Math.round(baseBottomY - h + ay);
    spriteBank.drawSprite(ctx, key, drawX, drawY, opts);
  }

  function drawEntityAtFeet(ctx, key, feetCenterX, feetBottomY, opts = {}) {
    if (!spriteBank || typeof spriteBank.drawSprite !== 'function') return;
    const sp = typeof spriteBank.getSprite === 'function' ? spriteBank.getSprite(key) : null;
    if (!sp) return;
    const ax = typeof sp.anchorX === 'number' ? sp.anchorX : sp.w * 0.5;
    const ay = typeof sp.anchorY === 'number' ? sp.anchorY : sp.h;
    const w = sp.w || 32;
    const h = sp.h || 32;
    // If sprite anchor is already near bottom-center (ay >= h - 4), pass feet directly so hand-tuned anchors shine!
    // Otherwise adjust cleanly from top-left to bottom-center.
    const usesBottomCenter = ay >= h - 6 && ax > 2;
    const drawX = usesBottomCenter
      ? Math.round(feetCenterX)
      : Math.round(feetCenterX - w * 0.5 + ax);
    const drawY = usesBottomCenter
      ? Math.round(feetBottomY)
      : Math.round(feetBottomY - h + ay);
    spriteBank.drawSprite(ctx, key, drawX, drawY, opts);
  }

  // ---- LAYER 1: Burning Ash-Crimson Sky & Veiled Pale Ash Moon ----
  function drawSkyLayer(ctx, cam, time) {
    // Banded gothic pixel-art gradient with crisp dither transitions
    const bands = [
      { y: 0,   h: 26, color: '#09070c', next: '#120b14' },
      { y: 26,  h: 28, color: '#120b14', next: '#1d1019' },
      { y: 54,  h: 30, color: '#1d1019', next: '#2d141c' },
      { y: 84,  h: 30, color: '#2d141c', next: '#44191d' },
      { y: 114, h: 28, color: '#44191d', next: '#68211d' },
      { y: 142, h: 28, color: '#68211d', next: '#8f2c1b' },
      { y: 170, h: 28, color: '#8f2c1b', next: '#b7451b' },
      { y: 198, h: 32, color: '#b7451b', next: '#d6641f' },
      { y: 230, h: 40, color: '#d6641f', next: null },
    ];

    for (const b of bands) {
      ctx.fillStyle = b.color;
      ctx.fillRect(0, b.y, LOGICAL_W, b.h);
      if (b.next) {
        // 2px crisp Bayer-style pixel dither seam
        ctx.fillStyle = b.next;
        const seamY = b.y + b.h - 2;
        for (let x = 0; x < LOGICAL_W; x += 2) {
          ctx.fillRect(x, seamY, 1, 1);
          ctx.fillRect(x + 1, seamY + 1, 1, 1);
        }
      }
    }

    // Pulsing furnace horizon firelight glow
    const pulse = 0.72 + 0.28 * Math.sin(time * 2.4) * Math.cos(time * 1.13);
    const horizonGrad = ctx.createLinearGradient(0, 148, 0, LOGICAL_H);
    horizonGrad.addColorStop(0, 'rgba(235, 92, 24, 0)');
    horizonGrad.addColorStop(0.55, `rgba(235, 92, 24, ${(0.18 * pulse).toFixed(3)})`);
    horizonGrad.addColorStop(1, `rgba(255, 145, 42, ${(0.34 * pulse).toFixed(3)})`);
    ctx.fillStyle = horizonGrad;
    ctx.fillRect(0, 148, LOGICAL_W, LOGICAL_H - 148);

    // Subtle dead ash-stars high in upper charcoal sky
    ctx.fillStyle = 'rgba(218, 206, 196, 0.32)';
    const stars = [
      [34, 14], [78, 28], [136, 11], [192, 22], [248, 16],
      [294, 32], [322, 12], [434, 18], [462, 34], [156, 36],
    ];
    for (let i = 0; i < stars.length; i++) {
      const sx = Math.round(((stars[i][0] - cam * 0.015) % LOGICAL_W + LOGICAL_W) % LOGICAL_W);
      const sy = stars[i][1];
      if (Math.sin(time * 1.7 + i * 2.3) > -0.4) {
        ctx.fillRect(sx, sy, 1, 1);
      }
    }

    // Veiled Pale Ash Moon (pixel-crisp layered disc with craters)
    const moonX = Math.round(374 - cam * 0.022);
    const moonY = 47;
    const moonR = 17;

    // Outer ash haze rings
    const haloGrad = ctx.createRadialGradient(moonX, moonY, 10, moonX, moonY, 54);
    haloGrad.addColorStop(0, 'rgba(235, 220, 200, 0.22)');
    haloGrad.addColorStop(0.45, 'rgba(180, 130, 115, 0.10)');
    haloGrad.addColorStop(1, 'rgba(120, 50, 45, 0)');
    ctx.fillStyle = haloGrad;
    ctx.fillRect(moonX - 56, moonY - 56, 112, 112);

    // Crisp pixel circle spans for moon disc
    for (let dy = -moonR; dy <= moonR; dy++) {
      const halfW = Math.floor(Math.sqrt(moonR * moonR - dy * dy));
      ctx.fillStyle = dy < -4 ? '#dfd7ca' : dy < 6 ? '#c8beb0' : '#aba093';
      ctx.fillRect(moonX - halfW, moonY + dy, halfW * 2 + 1, 1);
    }
    // Moon craters & weathered shadow crescent
    ctx.fillStyle = '#978b7e';
    ctx.fillRect(moonX - 8, moonY - 6, 5, 4);
    ctx.fillRect(moonX + 3, moonY - 9, 4, 3);
    ctx.fillRect(moonX - 3, moonY + 2, 6, 4);
    ctx.fillRect(moonX + 6, moonY + 4, 4, 4);
    ctx.fillStyle = '#f0eadf';
    ctx.fillRect(moonX - 11, moonY - 10, 4, 2);
    ctx.fillRect(moonX - 13, moonY - 6, 2, 4);

    // Drifting smoke haze ribbons partially veiling moon & upper sky
    const drift1 = (time * 6.5 + cam * 0.04) % (LOGICAL_W + 180);
    const drift2 = (time * 4.2 + cam * 0.03 + 220) % (LOGICAL_W + 200);
    drawSmokeRibbon(ctx, Math.round(LOGICAL_W + 60 - drift1), 42, 150, 10, 'rgba(26, 16, 24, 0.48)');
    drawSmokeRibbon(ctx, Math.round(LOGICAL_W + 90 - drift2), 58, 178, 12, 'rgba(38, 20, 26, 0.42)');
    drawSmokeRibbon(ctx, Math.round(((cam * 0.05 + time * 5) % (LOGICAL_W + 160)) - 140), 92, 190, 14, 'rgba(48, 21, 24, 0.34)');
  }

  function drawSmokeRibbon(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x + 12, y, w - 24, h);
    ctx.fillRect(x + 4, y + 2, w - 8, Math.max(2, h - 4));
    ctx.fillRect(x, y + 4, w, Math.max(2, h - 7));
  }

  // ---- LAYER 2: Far Parallax (0.14x) — Jagged Gothic Cathedral Spires & Backlit Inferno ----
  function drawFarParallax(ctx, cam, time) {
    const p = farSkyline.period;
    const scrollX = Math.round(cam * 0.14);
    const startTile = Math.floor(scrollX / p) - 1;
    const endTile = Math.floor((scrollX + LOGICAL_W) / p) + 1;
    const baseLine = 232;

    for (let t = startTile; t <= endTile; t++) {
      const originX = t * p - scrollX;

      // 1. Distant pulsing orange-red fire glow behind cathedral skyline
      for (const fz of farSkyline.fireZones) {
        const fx = Math.round(originX + fz.x);
        if (fx + fz.w < -40 || fx > LOGICAL_W + 40) continue;
        const flick = 0.72 + 0.28 * Math.sin(time * 5.2 + fz.phase) * Math.sin(time * 3.1 + fz.phase * 1.7);
        const cx = fx + fz.w * 0.5;
        const r = fz.w * 0.72;
        const grad = ctx.createRadialGradient(cx, baseLine - 24, 4, cx, baseLine - 20, r);
        grad.addColorStop(0, `rgba(255, 165, 48, ${(0.42 * flick).toFixed(3)})`);
        grad.addColorStop(0.5, `rgba(218, 68, 22, ${(0.28 * flick).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(130, 24, 18, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(Math.round(cx - r), Math.round(baseLine - 24 - r), Math.round(r * 2), Math.round(r * 2));

        // Animated pixel flame tongues licking between ruined roofs
        for (let i = 0; i < 6; i++) {
          const tx = Math.round(fx + 6 + i * (fz.w / 6));
          const th = Math.round(12 + 12 * Math.abs(Math.sin(time * 6.5 + fz.phase + i * 1.4)));
          const tw = 6;
          ctx.fillStyle = '#cf3f17';
          ctx.fillRect(tx, baseLine - 46 - th, tw, th + 14);
          ctx.fillStyle = '#f28c24';
          ctx.fillRect(tx + 1, baseLine - 44 - Math.round(th * 0.65), tw - 2, Math.round(th * 0.65) + 10);
          ctx.fillStyle = '#ffd257';
          ctx.fillRect(tx + 2, baseLine - 42 - Math.round(th * 0.3), tw - 4, Math.round(th * 0.3) + 6);
        }
      }

      // 2. Distant rising smoke plumes
      for (const sm of farSkyline.smokeStacks) {
        const sx = Math.round(originX + sm.x);
        if (sx < -40 || sx > LOGICAL_W + 40) continue;
        for (let k = 0; k < 5; k++) {
          const prog = ((time * 0.14 + sm.phase + k * 0.2) % 1);
          const py = Math.round(sm.y - prog * 86);
          const px = Math.round(sx + Math.sin(prog * 5 + sm.phase) * 9 + prog * 18);
          const rw = Math.round((8 + prog * 16) * sm.scale);
          const rh = Math.round((6 + prog * 10) * sm.scale);
          const a = (1 - prog) * 0.36;
          ctx.fillStyle = `rgba(22, 13, 20, ${a.toFixed(3)})`;
          ctx.fillRect(px - Math.floor(rw * 0.5), py - Math.floor(rh * 0.5), rw, rh);
        }
      }

      // 3. Gothic cathedral spires, bell towers & crumbled skyline silhouettes
      for (const s of farSkyline.structures) {
        const sx = Math.round(originX + s.x);
        if (sx + s.w < -16 || sx > LOGICAL_W + 16) continue;
        const topY = baseLine - s.h;

        ctx.fillStyle = '#150d16';
        ctx.fillRect(sx, topY + 26, s.w, s.h - 26);

        if (s.kind === 'cathedral') {
          // Twin gothic pointed spires + central nave & rose window
          drawPointedSpire(ctx, sx + 4, topY + 28, 16, 42, '#150d16');
          drawPointedSpire(ctx, sx + s.w - 20, topY + 28, 16, 42, '#150d16');
          // Central taller spire (broken if s.broken)
          if (s.broken) {
            drawPointedSpire(ctx, sx + Math.floor(s.w * 0.5) - 11, topY + 34, 22, 34, '#150d16');
            // Jagged snapped crown
            ctx.fillStyle = '#150d16';
            ctx.fillRect(sx + Math.floor(s.w * 0.5) - 5, topY + 2, 3, 8);
          } else {
            drawPointedSpire(ctx, sx + Math.floor(s.w * 0.5) - 12, topY + 26, 24, 58, '#150d16');
            // Gothic cross finial
            const cx = sx + Math.floor(s.w * 0.5);
            ctx.fillStyle = '#150d16';
            ctx.fillRect(cx, topY - 38, 1, 9);
            ctx.fillRect(cx - 2, topY - 35, 5, 1);
          }
          // Flying buttress shoulders
          ctx.fillStyle = '#150d16';
          ctx.fillRect(sx - 6, topY + 56, 8, s.h - 56);
          ctx.fillRect(sx + s.w - 2, topY + 56, 8, s.h - 56);
          // Backlit gothic rose window glowing faint crimson-amber
          const rwX = sx + Math.floor(s.w * 0.5);
          const rwY = topY + 56;
          ctx.fillStyle = '#b8421b';
          ctx.fillRect(rwX - 4, rwY - 4, 9, 9);
          ctx.fillStyle = '#150d16';
          ctx.fillRect(rwX - 4, rwY - 4, 2, 2);
          ctx.fillRect(rwX + 3, rwY - 4, 2, 2);
          ctx.fillRect(rwX - 4, rwY + 3, 2, 2);
          ctx.fillRect(rwX + 3, rwY + 3, 2, 2);
          ctx.fillRect(rwX, rwY - 4, 1, 9);
          ctx.fillRect(rwX - 4, rwY, 9, 1);
        } else if (s.kind === 'belfry') {
          // Tall ruined bell tower
          if (s.broken) {
            ctx.fillRect(sx, topY + 12, 12, 16);
            ctx.fillRect(sx + s.w - 14, topY + 16, 14, 12);
            ctx.fillRect(sx + 10, topY + 20, 8, 8);
          } else {
            drawPointedSpire(ctx, sx + 4, topY + 26, s.w - 8, 44, '#150d16');
          }
          // Glowing belfry lancet cutouts backlit by fire
          const winFlick = 0.65 + 0.35 * Math.sin(time * 5.7 + s.x);
          ctx.fillStyle = winFlick > 0.78 ? '#e67924' : '#a83418';
          ctx.fillRect(sx + 9, topY + 38, 6, 16);
          ctx.fillRect(sx + s.w - 15, topY + 38, 6, 16);
        } else if (s.kind === 'spire') {
          drawPointedSpire(ctx, sx + 2, topY + 26, s.w - 4, s.broken ? 30 : 48, '#150d16');
          ctx.fillStyle = '#a33318';
          ctx.fillRect(sx + Math.floor(s.w * 0.5) - 2, topY + 46, 4, 12);
        } else if (s.kind === 'dome') {
          // Crumbling gothic dome silhouette
          for (let dy = 0; dy < 24; dy++) {
            const halfW = Math.floor((s.w * 0.44) * Math.sqrt(1 - Math.pow((24 - dy) / 24, 2)));
            ctx.fillRect(sx + Math.floor(s.w * 0.5) - halfW, topY + 4 + dy, halfW * 2, 1);
          }
          ctx.fillRect(sx + Math.floor(s.w * 0.5) - 2, topY - 8, 4, 13);
        } else {
          // Jagged crumbling ruin parapet
          for (let px = 0; px < s.w; px += 8) {
            const notch = ((px * 13 + s.x) % 14);
            ctx.fillRect(sx + px, topY + 14 + notch, 7, 16);
          }
        }

        // Subtle warm crimson backlit rim highlight on lower edges
        ctx.fillStyle = 'rgba(186, 62, 24, 0.35)';
        ctx.fillRect(sx, topY + 26, 1, Math.min(48, s.h - 26));
        ctx.fillRect(sx + s.w - 1, topY + 26, 1, Math.min(48, s.h - 26));
      }
    }

    // Solid dark far skyline base skirt
    ctx.fillStyle = '#150d16';
    ctx.fillRect(0, baseLine - 18, LOGICAL_W, LOGICAL_H - (baseLine - 18));
  }

  function drawPointedSpire(ctx, x, baseY, w, h, color) {
    ctx.fillStyle = color;
    const cx = x + w * 0.5;
    for (let row = 0; row < h; row++) {
      const frac = row / h;
      const halfW = Math.max(1, Math.round((w * 0.5) * frac));
      ctx.fillRect(Math.round(cx - halfW), Math.round(baseY - h + row), halfW * 2, 1);
    }
  }

  // ---- LAYER 3: Mid Parallax (0.35x) — Shattered Viaduct Arches & Burning Stone Facades ----
  function drawMidParallax(ctx, cam, time) {
    const p = midRuins.period;
    const scrollX = Math.round(cam * 0.35);
    const startTile = Math.floor(scrollX / p) - 1;
    const endTile = Math.floor((scrollX + LOGICAL_W) / p) + 1;
    const baseLine = 248;

    for (let t = startTile; t <= endTile; t++) {
      const originX = t * p - scrollX;

      // Midground rising smoke plumes behind ruined facades
      for (const pl of midRuins.plumes) {
        const px0 = Math.round(originX + pl.x);
        if (px0 < -40 || px0 > LOGICAL_W + 40) continue;
        for (let k = 0; k < 6; k++) {
          const prog = (time * 0.18 + pl.phase + k / 6) % 1;
          const py = Math.round(pl.baseY - prog * 92);
          const px = Math.round(px0 + Math.sin(prog * 6 + pl.phase) * 8 + prog * 16);
          const sz = Math.round(9 + prog * 18);
          const a = (1 - prog) * 0.38;
          ctx.fillStyle = `rgba(28, 18, 24, ${a.toFixed(3)})`;
          ctx.fillRect(px - Math.floor(sz * 0.5), py - Math.floor(sz * 0.4), sz, Math.round(sz * 0.72));
        }
      }

      // Ruined gothic facades, towers & shattered viaduct arches
      for (const seg of midRuins.segments) {
        const sx = Math.round(originX + seg.x);
        if (sx + seg.w < -16 || sx > LOGICAL_W + 16) continue;
        const topY = baseLine - seg.h;

        if (seg.kind === 'viaduct') {
          drawMidViaduct(ctx, sx, topY, seg.w, seg.h, seg.arches, seg.collapsedIdx);
        } else {
          drawMidBuilding(ctx, sx, topY, seg.w, seg.h, seg, time);
        }
      }
    }

    // Subtle crimson-ash atmospheric veil separating mid-parallax from 1.0x world
    const hazeGrad = ctx.createLinearGradient(0, 128, 0, LOGICAL_H);
    hazeGrad.addColorStop(0, 'rgba(38, 18, 24, 0)');
    hazeGrad.addColorStop(0.55, 'rgba(72, 26, 22, 0.16)');
    hazeGrad.addColorStop(1, 'rgba(110, 38, 20, 0.24)');
    ctx.fillStyle = hazeGrad;
    ctx.fillRect(0, 128, LOGICAL_W, LOGICAL_H - 128);
  }

  function drawMidBuilding(ctx, x, topY, w, h, seg, time) {
    // Dark weathered gothic stone silhouette
    ctx.fillStyle = '#20151e';
    ctx.fillRect(x, topY + 14, w, h - 14);

    // Jagged ruined roofline masonry
    ctx.fillStyle = '#20151e';
    if (seg.kind === 'tower') {
      // Gothic battlements with broken teeth
      for (let bx = 0; bx < w; bx += 10) {
        const broken = ((bx + seg.brokenTop * 7) % 3) === 0;
        ctx.fillRect(x + bx, topY + (broken ? 10 : 2), 7, broken ? 6 : 14);
      }
    } else {
      // Jagged crumbling gable & broken stones
      const mid = Math.floor(w * 0.5);
      for (let bx = 0; bx < w; bx += 6) {
        const dist = Math.abs(bx - mid) / Math.max(1, mid);
        const crumble = ((bx * 17 + seg.brokenTop * 11) % 9);
        const roofY = Math.round(topY + dist * 16 + crumble);
        ctx.fillRect(x + bx, roofY, 6, topY + 18 - roofY);
      }
    }

    // Subtle stone masonry block bands & vertical gothic buttress shadow
    ctx.fillStyle = '#160e16';
    ctx.fillRect(x, topY + 16, 4, h - 16);
    ctx.fillRect(x + w - 5, topY + 16, 5, h - 16);
    ctx.fillStyle = '#2c1d27';
    for (let my = topY + 24; my < topY + h - 8; my += 14) {
      ctx.fillRect(x + 5, my, w - 11, 1);
    }
    // Warm top firelight trim on ruined eaves
    ctx.fillStyle = 'rgba(176, 74, 34, 0.34)';
    ctx.fillRect(x + 2, topY + 15, w - 4, 1);

    // Pointed gothic windows (some glowing with flickering orange firelight!)
    const wins = seg.windows || [1];
    const spacing = Math.floor((w - 16) / wins.length);
    for (let i = 0; i < wins.length; i++) {
      const wx = x + 8 + i * spacing + Math.floor((spacing - 10) * 0.5);
      const wy = topY + 32;
      const lit = wins[i] === 1;

      // Dark pointed recess frame
      ctx.fillStyle = '#0e080e';
      ctx.fillRect(wx - 1, wy + 2, 12, 22);
      ctx.fillRect(wx + 1, wy, 8, 3);
      ctx.fillRect(wx + 3, wy - 2, 4, 2);

      if (lit) {
        const flick = 0.65 + 0.35 * Math.sin(time * 7.2 + x * 0.1 + i * 2.1);
        ctx.fillStyle = flick > 0.78 ? '#f59227' : '#cc5519';
        ctx.fillRect(wx + 1, wy + 3, 8, 19);
        ctx.fillRect(wx + 3, wy + 1, 4, 3);
        // Bright inner flame core
        ctx.fillStyle = flick > 0.8 ? '#ffdf6b' : '#f29e38';
        ctx.fillRect(wx + 3, wy + 10, 4, 11);
        // Gothic stone mullion cross inside window
        ctx.fillStyle = '#1b111a';
        ctx.fillRect(wx + 4, wy + 1, 2, 21);
        ctx.fillRect(wx + 1, wy + 11, 8, 2);
        // Warm glow spilling onto stone sill
        ctx.fillStyle = `rgba(245, 130, 38, ${(0.28 * flick).toFixed(3)})`;
        ctx.fillRect(wx - 2, wy + 23, 14, 3);
      } else {
        ctx.fillStyle = '#150d16';
        ctx.fillRect(wx + 1, wy + 3, 8, 19);
      }

      // Lower-story smaller arched window
      if (h > 128) {
        const wy2 = wy + 36;
        ctx.fillStyle = '#0e080e';
        ctx.fillRect(wx, wy2, 10, 16);
        if (lit && i % 2 === 0) {
          ctx.fillStyle = '#993316';
          ctx.fillRect(wx + 2, wy2 + 2, 6, 12);
        }
      }
    }
  }

  function drawMidViaduct(ctx, x, topY, w, h, arches, collapsedIdx) {
    const spanW = Math.floor(w / arches);
    const deckH = 14;

    for (let i = 0; i < arches; i++) {
      const ax = x + i * spanW;
      const isCollapsed = i === collapsedIdx;

      // Support piers
      ctx.fillStyle = '#21161f';
      ctx.fillRect(ax, topY + (isCollapsed ? 18 : 0), 8, h - (isCollapsed ? 18 : 0));
      ctx.fillStyle = '#150d15';
      ctx.fillRect(ax + 6, topY + (isCollapsed ? 18 : 0), 2, h - (isCollapsed ? 18 : 0));

      if (!isCollapsed) {
        // Intact upper viaduct bridge deck & crenellations
        ctx.fillStyle = '#21161f';
        ctx.fillRect(ax, topY, spanW, deckH);
        ctx.fillStyle = '#33222d';
        ctx.fillRect(ax, topY, spanW, 2);
        // Pointed gothic arch spandrels
        const innerW = spanW - 8;
        const archR = Math.floor(innerW * 0.5);
        for (let row = 0; row < archR + 4; row++) {
          const frac = clamp(row / (archR + 4), 0, 1);
          const inset = Math.round(Math.pow(1 - frac, 1.5) * archR);
          if (inset > 0) {
            ctx.fillStyle = '#21161f';
            ctx.fillRect(ax + 8, topY + deckH + row, inset, 1);
            ctx.fillRect(ax + spanW - inset, topY + deckH + row, inset, 1);
          }
        }
      } else {
        // Shattered broken arch stubs sticking out from both piers!
        ctx.fillStyle = '#21161f';
        ctx.fillRect(ax, topY + 6, 14, 10);
        ctx.fillRect(ax + 8, topY + 12, 9, 8);
        ctx.fillRect(ax + spanW - 12, topY + 8, 12, 10);
        ctx.fillRect(ax + spanW - 16, topY + 14, 7, 7);
        // Highlight broken masonry edge
        ctx.fillStyle = '#472c30';
        ctx.fillRect(ax + 13, topY + 7, 1, 9);
        ctx.fillRect(ax + spanW - 13, topY + 9, 1, 9);
      }
    }
    // End closing pier
    ctx.fillStyle = '#21161f';
    ctx.fillRect(x + w - 7, topY, 7, h);
  }

  // ---- LAYER 4: World Geometry (1.0x) — Solids, Balconies, Props, Braziers, Fog Gate ----
  function drawWorldGeometry(ctx, level, cam, time) {
    if (!level) return;

    // 4a. Solid Cobblestone Streets & Stepped Stone Ruin Foundations
    if (Array.isArray(level.solids)) {
      for (const s of level.solids) {
        const sx = Math.round(s.x - cam);
        const sy = Math.round(s.y);
        if (sx + s.w < -TILE_SIZE || sx > LOGICAL_W + TILE_SIZE) continue;

        ctx.save();
        ctx.beginPath();
        ctx.rect(sx, sy, s.w, s.h);
        ctx.clip();

        const cols = Math.ceil(s.w / TILE_SIZE);
        const rows = Math.ceil(s.h / TILE_SIZE);
        for (let r = 0; r < rows; r++) {
          const tileKey = r === 0 ? 'tile_stone_top' : 'tile_stone_body';
          const ty = sy + r * TILE_SIZE;
          for (let c = 0; c < cols; c++) {
            const tx = sx + c * TILE_SIZE;
            if (tx + TILE_SIZE < 0 || tx > LOGICAL_W) continue;
            drawTileSprite(ctx, tileKey, tx, ty);
          }
        }

        // Masonry depth shading, gothic pilasters & crisp curb highlights
        ctx.fillStyle = 'rgba(245, 206, 166, 0.16)';
        ctx.fillRect(sx, sy, s.w, 1);
        ctx.fillStyle = 'rgba(10, 6, 10, 0.45)';
        ctx.fillRect(sx, sy + 4, s.w, 1);

        if (s.kind === 'building' || s.kind === 'wall') {
          // Carved gothic side stone edges
          ctx.fillStyle = 'rgba(12, 8, 12, 0.52)';
          ctx.fillRect(sx, sy, 2, s.h);
          ctx.fillRect(sx + s.w - 2, sy, 2, s.h);
          ctx.fillStyle = 'rgba(210, 162, 128, 0.14)';
          ctx.fillRect(sx + 2, sy + 1, 1, s.h - 2);
        }

        // Underground shadow depth
        if (s.h > 22) {
          const depthGrad = ctx.createLinearGradient(0, sy + 14, 0, sy + s.h);
          depthGrad.addColorStop(0, 'rgba(8, 5, 10, 0)');
          depthGrad.addColorStop(1, 'rgba(6, 4, 8, 0.65)');
          ctx.fillStyle = depthGrad;
          ctx.fillRect(sx, sy + 14, s.w, s.h - 14);
        }
        ctx.restore();
      }
    }

    // 4b. Climbable Upper-Route Balconies, Ledges & Rooftops (one-way platforms)
    if (Array.isArray(level.platforms)) {
      for (const plat of level.platforms) {
        const sx = Math.round(plat.x - cam);
        const sy = Math.round(plat.y);
        const pw = Math.round(plat.w);
        if (sx + pw < -TILE_SIZE || sx > LOGICAL_W + TILE_SIZE) continue;

        const isRoof = plat.kind === 'roof';

        // Broken gothic wrought-iron fence railing behind balconies/ledges
        if (!isRoof) {
          drawBrokenWroughtIronFence(ctx, sx, sy, pw, plat.x);
        } else {
          // Subtle charred gable rafters under rooftops
          ctx.fillStyle = '#181014';
          ctx.fillRect(sx + 2, sy + 8, pw - 4, 3);
        }

        // Carved stone corbels / timber support struts beneath platform
        const corbelStep = 32;
        for (let ox = 4; ox <= pw - 10; ox += corbelStep) {
          ctx.fillStyle = isRoof ? '#291a16' : '#261e24';
          ctx.fillRect(sx + ox, sy + 9, 6, 4);
          ctx.fillRect(sx + ox + 1, sy + 13, 4, 3);
          ctx.fillStyle = '#120c10';
          ctx.fillRect(sx + ox + 5, sy + 9, 1, 4);
        }
        // Always place end support corbel on right
        if (pw >= 24) {
          const rx = sx + pw - 10;
          ctx.fillStyle = isRoof ? '#291a16' : '#261e24';
          ctx.fillRect(rx, sy + 9, 6, 4);
          ctx.fillRect(rx + 1, sy + 13, 4, 3);
        }

        // Tile surface cleanly using spriteBank (tile_roof_plank or tile_balcony)
        ctx.save();
        ctx.beginPath();
        ctx.rect(sx, sy, pw, Math.max(10, plat.h || 10));
        ctx.clip();

        const tileKey = isRoof ? 'tile_roof_plank' : 'tile_balcony';
        const cols = Math.ceil(pw / TILE_SIZE);
        for (let c = 0; c < cols; c++) {
          drawTileSprite(ctx, tileKey, sx + c * TILE_SIZE, sy);
        }
        ctx.restore();

        // Crisp readable firelit top edge highlight so players spot every climbable ledge instantly
        ctx.fillStyle = isRoof ? 'rgba(245, 176, 108, 0.28)' : 'rgba(245, 214, 178, 0.26)';
        ctx.fillRect(sx, sy, pw, 1);
        ctx.fillStyle = 'rgba(10, 6, 10, 0.6)';
        ctx.fillRect(sx, sy + Math.max(9, (plat.h || 10) - 1), pw, 1);
      }
    }

    // 4c. Architectural Storytelling Props resting cleanly atop stone & balconies (behind entities)
    if (Array.isArray(level.props)) {
      for (const prop of level.props) {
        const sx = Math.round(prop.x - cam);
        const sy = Math.round(prop.y);
        if (sx < -64 || sx > LOGICAL_W + 64) continue;
        const key = `prop_${prop.kind}`;
        if (prop.kind === 'banner') {
          // Subtle wind sway on tattered gothic banner
          const sway = Math.round(Math.sin(time * 2.8 + prop.x * 0.05) * 1);
          drawPropAtBase(ctx, key, sx + sway, sy);
        } else {
          drawPropAtBase(ctx, key, sx, sy);
        }
      }
    }

    // 4d. Animated Burning Braziers (prop_brazier_0..2)
    if (Array.isArray(level.braziers)) {
      for (let i = 0; i < level.braziers.length; i++) {
        const b = level.braziers[i];
        const sx = Math.round(b.x - cam);
        const sy = Math.round(b.y);
        if (sx < -48 || sx > LOGICAL_W + 48) continue;

        const frameIdx = Math.floor(time * 9.5 + i * 1.7) % 3;
        drawPropAtBase(ctx, `prop_brazier_${frameIdx}`, sx, sy);

        // Local animated rising ember sparks right above the brazier flames
        for (let k = 0; k < 3; k++) {
          const prog = (time * 1.45 + i * 0.73 + k * 0.33) % 1;
          const ex = Math.round(sx + Math.sin(prog * 7 + i + k * 2) * 4);
          const ey = Math.round(sy - 18 - prog * 22);
          ctx.fillStyle = prog < 0.45 ? '#ffe078' : '#f27824';
          ctx.fillRect(ex, ey, 1, 1);
        }
      }
    }

    // 4e. Bölüm 1 Sonu — Kül Kapısı (Gothic Fog Gate at level.goal)
    if (level.goal) {
      drawFogGate(ctx, level.goal, cam, time);
    }
  }

  function drawBrokenWroughtIronFence(ctx, sx, sy, pw, seedX) {
    const picketSpacing = 7;
    const fenceH = 12;
    ctx.fillStyle = '#181118';
    // Horizontal lower bar (broken in gaps)
    for (let ox = 2; ox < pw - 4; ox += picketSpacing) {
      const hash = ((Math.floor(seedX) + ox * 19) % 11);
      if (hash === 0 || hash === 6) continue; // Missing broken section
      const bent = hash === 3;
      const h = hash === 9 ? 7 : fenceH;
      const px = sx + ox;

      // Vertical wrought-iron picket
      ctx.fillStyle = '#171018';
      ctx.fillRect(px + (bent ? 1 : 0), sy - h, 1, h);
      // Faint highlight on left side
      ctx.fillStyle = '#47363d';
      ctx.fillRect(px + (bent ? 1 : 0), sy - h, 1, 3);
      // Pointed gothic spearhead tip
      if (h >= 11) {
        ctx.fillStyle = '#2d2028';
        ctx.fillRect(px - 1 + (bent ? 1 : 0), sy - h + 2, 3, 1);
        ctx.fillStyle = '#5c464a';
        ctx.fillRect(px + (bent ? 1 : 0), sy - h - 1, 1, 2);
      }
      // Connecting rail segment
      if (ox + picketSpacing < pw - 3) {
        ctx.fillStyle = '#1e151d';
        ctx.fillRect(px, sy - 5, picketSpacing, 1);
      }
    }
  }

  function drawFogGate(ctx, goal, cam, time) {
    const gx = Math.round(goal.x - cam);
    const gy = Math.round(goal.y);
    const gw = Math.round(goal.w || 36);
    const gh = Math.round(goal.h || 68);
    if (gx + gw < -60 || gx > LOGICAL_W + 60) return;

    const pillarW = 10;
    const archTop = gy - 22;
    const cx = gx + Math.floor(gw * 0.5);

    // 1. Swirling pale-amber Fog Curtain inside the archway
    const fogGrad = ctx.createLinearGradient(gx, gy, gx, gy + gh);
    fogGrad.addColorStop(0, 'rgba(248, 224, 172, 0.72)');
    fogGrad.addColorStop(0.5, 'rgba(226, 184, 118, 0.62)');
    fogGrad.addColorStop(1, 'rgba(180, 122, 68, 0.78)');
    ctx.fillStyle = fogGrad;
    ctx.fillRect(gx, gy, gw, gh);

    // Layered vertical undulating mist ribbons
    for (let y = 0; y < gh; y += 2) {
      const wave1 = Math.sin(time * 2.8 + y * 0.14) * 4;
      const wave2 = Math.cos(time * 1.9 - y * 0.11) * 3;
      const w1 = Math.max(4, Math.round(gw * 0.44 + wave1));
      const x1 = Math.round(gx + (gw - w1) * 0.5 + wave2 * 0.6);
      ctx.fillStyle = 'rgba(255, 245, 218, 0.34)';
      ctx.fillRect(x1, gy + y, w1, 2);

      const x2 = Math.round(gx + 3 + ((Math.sin(time * 3.4 + y * 0.2) + 1) * 0.5) * (gw - 12));
      ctx.fillStyle = 'rgba(255, 225, 160, 0.42)';
      ctx.fillRect(x2, gy + y, 6, 1);
    }

    // Rising pale-amber mist wisps inside gate
    for (let i = 0; i < 10; i++) {
      const prog = (time * 0.55 + i * 0.13) % 1;
      const mx = Math.round(gx + 4 + ((i * 11 + Math.sin(time * 2 + i) * 6) % Math.max(6, gw - 8)));
      const my = Math.round(gy + gh - prog * (gh - 4));
      ctx.fillStyle = `rgba(255, 248, 226, ${(0.8 * (1 - prog)).toFixed(2)})`;
      ctx.fillRect(mx, my, 2, 3);
    }

    // 2. Massive Gothic Carved Basalt Pillars flanking the Fog Gate
    const leftPillarX = gx - pillarW;
    const rightPillarX = gx + gw;

    for (const px of [leftPillarX, rightPillarX]) {
      // Main monolith column
      ctx.fillStyle = '#251d24';
      ctx.fillRect(px, gy - 4, pillarW, gh + 4);
      // Base pedestal & capital molding
      ctx.fillStyle = '#332830';
      ctx.fillRect(px - 2, gy + gh - 7, pillarW + 4, 7);
      ctx.fillRect(px - 2, gy - 7, pillarW + 4, 5);
      // Deep side shadow & inner fog-lit bevel
      ctx.fillStyle = '#120d13';
      ctx.fillRect(px, gy - 4, 2, gh + 4);
      ctx.fillStyle = '#5e4b45';
      const innerEdge = px === leftPillarX ? px + pillarW - 2 : px + 1;
      ctx.fillRect(innerEdge, gy - 4, 1, gh + 4);

      // Glowing ancient carved runes pulsing down the stone monoliths!
      const runePulse = 0.55 + 0.45 * Math.sin(time * 3.2 + (px === leftPillarX ? 0 : 1.5));
      ctx.fillStyle = `rgba(255, 206, 108, ${runePulse.toFixed(2)})`;
      for (let r = 0; r < 4; r++) {
        const ry = gy + 8 + r * 14;
        ctx.fillRect(px + 4, ry, 2, 5);
        ctx.fillRect(px + 3, ry + 2, 4, 1);
      }
    }

    // 3. Pointed Gothic Keystone Archway & Spire Crown
    for (let row = 0; row < 20; row++) {
      const span = Math.round((gw + pillarW * 2 + 4) * (1 - row / 24));
      const rx = Math.round(cx - span * 0.5);
      ctx.fillStyle = row < 4 ? '#342830' : '#241b23';
      ctx.fillRect(rx, gy - 7 - row, span, 1);
      // Highlight bevel on pointed rim
      ctx.fillStyle = '#544146';
      ctx.fillRect(rx, gy - 7 - row, 2, 1);
      ctx.fillRect(rx + span - 2, gy - 7 - row, 2, 1);
    }
    // Glowing golden keystone crest in center of arch
    ctx.fillStyle = '#ffcf6b';
    ctx.fillRect(cx - 2, gy - 15, 4, 5);
    ctx.fillStyle = '#fff3cc';
    ctx.fillRect(cx - 1, gy - 14, 2, 3);

    // Tall spire finial atop Fog Gate
    ctx.fillStyle = '#251c24';
    ctx.fillRect(cx - 1, archTop - 13, 3, 12);
    ctx.fillRect(cx - 4, archTop - 9, 9, 2);

    // Flanking twin ritual flames atop pillar brackets
    const fl = Math.floor(time * 10) % 2;
    for (const fx of [leftPillarX + 4, rightPillarX + 4]) {
      ctx.fillStyle = '#d9481a';
      ctx.fillRect(fx - 2, gy - 13 - fl, 5, 6 + fl);
      ctx.fillStyle = '#ffb838';
      ctx.fillRect(fx - 1, gy - 12, 3, 4);
      ctx.fillStyle = '#fff2b0';
      ctx.fillRect(fx, gy - 11, 1, 2);
    }

    // Crisp floating label above Fog Gate
    const labelAlpha = 0.65 + 0.35 * Math.sin(time * 2.5);
    drawPixelText(ctx, 'KÜL KAPISI', cx, archTop - 18, `rgba(255, 224, 152, ${labelAlpha.toFixed(2)})`, 'center', 7);
  }

  // ---- LAYER 5: Dynamic Entities (Knight + Cape + Hollows + Telegraphs + HP Bars) ----
  function drawPlayer(ctx, player, cam, time, dt) {
    if (!player) return;
    const feetX = Math.round(player.x + player.w * 0.5 - cam);
    const feetY = Math.round(player.y + player.h);
    const flipX = player.facing < 0;

    // 1. Update & render subtle translucent Dodge Roll ghost trail
    if (player.state === PLAYER_STATES.ROLL) {
      ghostAccum += dt;
      if (ghostAccum >= 0.038) {
        ghostAccum = 0;
        const rFrame = Math.floor((player.animTime || time) * 12) % 2;
        rollGhosts.push({
          x: player.x + player.w * 0.5,
          y: player.y + player.h,
          flipX,
          key: `knight_roll_${rFrame}`,
          life: 0.16,
          maxLife: 0.16,
        });
        if (rollGhosts.length > 5) rollGhosts.shift();
      }
    } else {
      ghostAccum = 0.04;
    }

    for (let i = rollGhosts.length - 1; i >= 0; i--) {
      const g = rollGhosts[i];
      g.life -= dt;
      if (g.life <= 0) {
        rollGhosts.splice(i, 1);
        continue;
      }
      const alpha = (g.life / g.maxLife) * 0.34;
      drawEntityAtFeet(ctx, g.key, Math.round(g.x - cam), Math.round(g.y), {
        flipX: g.flipX,
        alpha,
      });
    }

    // 2. Ground contact shadow
    if (player.state !== PLAYER_STATES.DEAD) {
      const shadowW = player.grounded ? 14 : 9;
      ctx.fillStyle = player.grounded ? 'rgba(6, 4, 8, 0.52)' : 'rgba(6, 4, 8, 0.28)';
      ctx.fillRect(feetX - Math.floor(shadowW * 0.5), feetY - 1, shadowW, 2);
    }

    // 3. Estus warm golden healing aura BEHIND knight
    if (player.state === PLAYER_STATES.ESTUS) {
      const auraR = 20 + Math.sin(time * 12) * 3;
      const aura = ctx.createRadialGradient(feetX, feetY - 15, 2, feetX, feetY - 15, auraR);
      aura.addColorStop(0, 'rgba(255, 232, 138, 0.45)');
      aura.addColorStop(0.55, 'rgba(245, 162, 42, 0.22)');
      aura.addColorStop(1, 'rgba(245, 132, 24, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(feetX - 26, feetY - 40, 52, 52);
    }

    // 4. Flowing Multi-Segment Dark Crimson-Charcoal Cape from player.capeNodes!
    if (player.state !== PLAYER_STATES.DEAD && Array.isArray(player.capeNodes) && player.capeNodes.length >= 2) {
      drawFlowingCape(ctx, player.capeNodes, cam, player.facing, time);
    }

    // 5. Select exact sprite key from player.state
    const animT = player.animTime ?? time;
    let key = 'knight_idle_0';
    switch (player.state) {
      case PLAYER_STATES.IDLE:
        key = `knight_idle_${Math.floor(animT * 2.5) % 2}`;
        break;
      case PLAYER_STATES.RUN:
        key = `knight_run_${Math.floor(animT * 9.5) % 4}`;
        break;
      case PLAYER_STATES.JUMP:
        key = 'knight_jump';
        break;
      case PLAYER_STATES.FALL:
        key = 'knight_fall';
        break;
      case PLAYER_STATES.ROLL:
        key = `knight_roll_${Math.floor(animT * 12) % 2}`;
        break;
      case PLAYER_STATES.ATTACK1:
        key = 'knight_attack1';
        break;
      case PLAYER_STATES.ATTACK2:
        key = 'knight_attack2';
        break;
      case PLAYER_STATES.ATTACK3:
        key = 'knight_attack3';
        break;
      case PLAYER_STATES.BLOCK:
        key = 'knight_block';
        break;
      case PLAYER_STATES.PARRY:
        key = 'knight_parry';
        break;
      case PLAYER_STATES.ESTUS:
        key = 'knight_estus';
        break;
      case PLAYER_STATES.HURT:
        key = 'knight_hurt';
        break;
      case PLAYER_STATES.DEAD:
        key = 'knight_dead';
        break;
      default:
        key = 'knight_idle_0';
        break;
    }

    const flashWhite = (player.hurtFlashTimer || 0) > 0 && (Math.floor(time * 30) % 2 === 0);
    const invulnAlpha = player.state === PLAYER_STATES.ROLL ? 0.92 : 1;

    drawEntityAtFeet(ctx, key, feetX, feetY, {
      flipX,
      flashWhite,
      alpha: invulnAlpha,
    });

    // 6. State-Specific Combat Stance VFX IN FRONT of knight
    const frontX = feetX + (flipX ? -10 : 10);
    const chestY = feetY - 15;

    // Active Parry Window gold shimmer ring!
    if (player.state === PLAYER_STATES.PARRY || (player.parryWindowTimer || 0) > 0) {
      const pFrac = clamp((player.parryWindowTimer || 0.14) / 0.20, 0, 1);
      const ringR = Math.round(7 + (1 - pFrac) * 7);
      drawPixelRing(ctx, frontX, chestY, ringR, '#ffe580');
      drawPixelRing(ctx, frontX, chestY, Math.max(3, ringR - 2), '#ffffff');
      // 4-point golden glint spark on parry guard
      ctx.fillStyle = '#fff9d6';
      ctx.fillRect(frontX - 4, chestY, 9, 1);
      ctx.fillRect(frontX, chestY - 4, 1, 9);
    } else if (player.state === PLAYER_STATES.BLOCK || player.blocking) {
      // Metallic shield/sword guard stance sheen
      const guardX = feetX + (flipX ? -9 : 8);
      ctx.fillStyle = 'rgba(218, 232, 248, 0.72)';
      ctx.fillRect(guardX, chestY - 7, 2, 14);
      ctx.fillStyle = 'rgba(255, 224, 150, 0.85)';
      const glintY = chestY - 5 + Math.round(((Math.sin(time * 9) + 1) * 0.5) * 9);
      ctx.fillRect(guardX - 1, glintY, 4, 1);
      ctx.fillRect(guardX, glintY - 1, 2, 3);
    }

    // Estus rising golden healing sparkles
    if (player.state === PLAYER_STATES.ESTUS) {
      for (let i = 0; i < 6; i++) {
        const prog = (time * 2.2 + i * 0.19) % 1;
        const sx = Math.round(feetX + Math.sin(prog * 8 + i * 2.1) * 9);
        const sy = Math.round(feetY - 2 - prog * 28);
        ctx.fillStyle = i % 2 === 0 ? '#fff6bf' : '#ffb838';
        ctx.fillRect(sx, sy, prog < 0.5 ? 2 : 1, prog < 0.5 ? 2 : 1);
      }
    }
  }

  function drawFlowingCape(ctx, nodes, cam, facing, time) {
    const count = nodes.length;
    if (count < 2) return;

    // Build crisp pixel ribbon segments from shoulder (node 0) to tattered tail (node N-1)
    const pts = [];
    for (let i = 0; i < count; i++) {
      const n = nodes[i];
      // Slight ember-wind flutter on trailing tail nodes
      const flutter = i >= 2 ? Math.sin(time * 11 + i * 1.4) * (i * 0.35) : 0;
      pts.push({
        x: Math.round(n.x - cam),
        y: Math.round(n.y + flutter),
      });
    }

    // Draw dark charcoal underside shadow first, then crimson-burgundy body, then burnt edge rim
    for (let i = 0; i < count - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const w0 = 3 + i * 1.4;
      const w1 = 3 + (i + 1) * 1.4;
      const steps = Math.max(2, Math.ceil(Math.hypot(p1.x - p0.x, p1.y - p0.y)));

      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const px = Math.round(p0.x + (p1.x - p0.x) * t);
        const py = Math.round(p0.y + (p1.y - p0.y) * t);
        const thickness = Math.round(w0 + (w1 - w0) * t);

        // Dark charcoal lining underneath
        ctx.fillStyle = '#241218';
        ctx.fillRect(px - Math.floor(thickness * 0.5), py + 1, thickness, 3);
        // Deep weathered crimson cloth
        ctx.fillStyle = i < count - 2 ? '#6e1922' : '#57131c';
        ctx.fillRect(px - Math.floor(thickness * 0.5), py - 1, thickness, 3);
        // Subtle ember-lit upper fold highlight
        if (s % 2 === 0 && i < count - 2) {
          ctx.fillStyle = '#9e2b30';
          ctx.fillRect(px - Math.floor(thickness * 0.4), py - 1, Math.max(1, thickness - 2), 1);
        }
      }
    }

    // Tattered jagged cape hem threads trailing off final node
    const tail = pts[count - 1];
    const dir = facing > 0 ? -1 : 1;
    ctx.fillStyle = '#471018';
    ctx.fillRect(tail.x + dir * 2, tail.y - 1, 2, 2);
    ctx.fillRect(tail.x + dir * 3, tail.y + 2, 2, 1);
    ctx.fillStyle = '#7c2028';
    ctx.fillRect(tail.x + dir * 1, tail.y, 2, 1);
  }

  function drawEnemies(ctx, enemies, cam, time) {
    if (!Array.isArray(enemies)) return;

    for (const enemy of enemies) {
      const alpha = enemy.deathAlpha !== undefined ? enemy.deathAlpha : 1;
      if (alpha <= 0.02) continue;

      const feetX = Math.round(enemy.x + enemy.w * 0.5 - cam);
      const feetY = Math.round(enemy.y + enemy.h);
      if (feetX < -64 || feetX > LOGICAL_W + 64) continue;

      const flipX = enemy.facing < 0;
      const prefix = enemy.spritePrefix || 'hollow';
      const animT = enemy.animTime ?? time;

      // Ground contact shadow
      if (enemy.state !== ENEMY_STATES.DEAD) {
        const sw = prefix === 'warden' ? 18 : 14;
        ctx.fillStyle = `rgba(6, 4, 8, ${(0.5 * alpha).toFixed(2)})`;
        ctx.fillRect(feetX - Math.floor(sw * 0.5), feetY - 1, sw, 2);
      }

      // Subtle golden vulnerability aura behind STUNNED enemy
      if (enemy.state === ENEMY_STATES.STUNNED) {
        const pulse = 0.65 + 0.35 * Math.sin(time * 10);
        const aura = ctx.createRadialGradient(feetX, feetY - 14, 2, feetX, feetY - 14, 22);
        aura.addColorStop(0, `rgba(255, 205, 82, ${(0.36 * pulse).toFixed(3)})`);
        aura.addColorStop(1, 'rgba(220, 62, 32, 0)');
        ctx.fillStyle = aura;
        ctx.fillRect(feetX - 24, feetY - 38, 48, 48);
      }

      // Select exact enemy sprite frame
      let suffix = 'idle_0';
      switch (enemy.state) {
        case ENEMY_STATES.IDLE:
        case ENEMY_STATES.RECOVER:
          suffix = `idle_${Math.floor(animT * 2.2) % 2}`;
          break;
        case ENEMY_STATES.PATROL:
          suffix = `walk_${Math.floor(animT * 5.0) % 2}`;
          break;
        case ENEMY_STATES.CHASE:
          suffix = `walk_${Math.floor(animT * 8.2) % 2}`;
          break;
        case ENEMY_STATES.WINDUP:
          suffix = 'windup';
          break;
        case ENEMY_STATES.ATTACK:
          suffix = 'attack';
          break;
        case ENEMY_STATES.STUNNED:
          suffix = 'stunned';
          break;
        case ENEMY_STATES.HURT:
          suffix = 'hurt';
          break;
        case ENEMY_STATES.DEAD:
          suffix = 'dead';
          break;
        default:
          suffix = 'idle_0';
          break;
      }

      const key = `${prefix}_${suffix}`;
      const flashWhite = (enemy.hurtFlashTimer || 0) > 0 && (Math.floor(time * 32) % 2 === 0);
      drawEntityAtFeet(ctx, key, feetX, feetY, {
        flipX,
        flashWhite,
        alpha,
      });

      // ---- UNMISTAKABLE ATTACK TELEGRAPH GLINT (for joyful Parry timing!) ----
      if (enemy.state === ENEMY_STATES.WINDUP) {
        const isWarden = prefix === 'warden';
        const tipOffX = isWarden ? 14 : 9;
        const tipOffY = isWarden ? 38 : 34;
        const bladeX = Math.round(feetX + (flipX ? tipOffX : -tipOffX));
        const bladeY = Math.round(feetY - tipOffY);
        const tf = clamp(enemy.telegraphFlash || 0, 0, 1);

        if (tf > 0.04) {
          // Blazing crimson-gold diamond star flare + expanding crisp glint ring!
          const rayLen = Math.round(5 + tf * 10);
          const diagLen = Math.round(3 + tf * 5);

          // Soft crimson-gold radial flare
          const g = ctx.createRadialGradient(bladeX, bladeY, 1, bladeX, bladeY, 14 + tf * 6);
          g.addColorStop(0, `rgba(255, 250, 210, ${(0.85 * tf).toFixed(2)})`);
          g.addColorStop(0.45, `rgba(255, 162, 42, ${(0.65 * tf).toFixed(2)})`);
          g.addColorStop(0.75, `rgba(235, 38, 46, ${(0.45 * tf).toFixed(2)})`);
          g.addColorStop(1, 'rgba(200, 24, 34, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(bladeX - 22, bladeY - 22, 44, 44);

          // Expanding crimson-gold parry timing ring
          drawPixelRing(ctx, bladeX, bladeY, Math.round(4 + (1 - tf) * 9), '#ff4b3a');

          // Crisp crimson outer cross spikes
          ctx.fillStyle = '#ff3838';
          ctx.fillRect(bladeX - rayLen, bladeY, rayLen * 2 + 1, 1);
          ctx.fillRect(bladeX, bladeY - rayLen, 1, rayLen * 2 + 1);

          // Diagonal diamond spurs in blazing gold
          ctx.fillStyle = '#ffd24c';
          for (let d = 1; d <= diagLen; d++) {
            ctx.fillRect(bladeX - d, bladeY - d, 1, 1);
            ctx.fillRect(bladeX + d, bladeY - d, 1, 1);
            ctx.fillRect(bladeX - d, bladeY + d, 1, 1);
            ctx.fillRect(bladeX + d, bladeY + d, 1, 1);
          }

          // Diamond inner gold star + blazing white-hot pixel core
          ctx.fillStyle = '#ffdf73';
          ctx.fillRect(bladeX - 3, bladeY - 1, 7, 3);
          ctx.fillRect(bladeX - 1, bladeY - 3, 3, 7);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(bladeX - 1, bladeY - 1, 3, 3);
        } else {
          // Subtle crimson gathering ember before the active parry glint pops
          const prePulse = 0.4 + 0.4 * Math.sin(time * 18);
          ctx.fillStyle = `rgba(235, 58, 42, ${prePulse.toFixed(2)})`;
          ctx.fillRect(bladeX - 2, bladeY, 5, 1);
          ctx.fillRect(bladeX, bladeY - 2, 1, 5);
        }
      }

      // ---- STUNNED / PARRIED OVERHEAD HALO + "KRİTİK AÇIK!" ----
      if (enemy.state === ENEMY_STATES.STUNNED) {
        const haloY = feetY - enemy.h - 6;
        // Orbiting golden stun stars
        for (let s = 0; s < 3; s++) {
          const ang = time * 5.2 + s * ((Math.PI * 2) / 3);
          const ox = Math.round(feetX + Math.cos(ang) * 9);
          const oy = Math.round(haloY + Math.sin(ang) * 3);
          ctx.fillStyle = s === 0 ? '#fff5c0' : '#ffbf38';
          ctx.fillRect(ox - 1, oy, 3, 1);
          ctx.fillRect(ox, oy - 1, 1, 3);
        }
        // Subtle pulsing crimson-gold riposte prompt
        const bob = Math.round(Math.sin(time * 7) * 1.5);
        drawPixelText(ctx, 'KRİTİK AÇIK!', feetX, haloY - 11 + bob, '#ffd45e', 'center', 7, '#5c1118');
      }

      // ---- COMPACT DARK SOULS MINI ENEMY HP BAR (with delayed yellow damage trail!) ----
      const showHpBar = enemy.state !== ENEMY_STATES.DEAD && (
        enemy.hp < enemy.maxHp ||
        enemy.state === ENEMY_STATES.STUNNED ||
        (enemy.hurtFlashTimer || 0) > 0
      );
      if (showHpBar) {
        const barW = prefix === 'warden' ? 36 : 28;
        const barH = 4;
        const bx = Math.round(feetX - barW * 0.5);
        const by = Math.round(feetY - enemy.h - (enemy.state === ENEMY_STATES.STUNNED ? 26 : 11));
        const maxHp = Math.max(1, enemy.maxHp || 1);
        const hpFrac = clamp(enemy.hp / maxHp, 0, 1);
        const trailFrac = clamp((enemy.hpTrail ?? enemy.hp) / maxHp, hpFrac, 1);

        // Dark iron frame
        ctx.fillStyle = '#090609';
        ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
        // Tarnished metallic top/bottom hairline rim
        ctx.fillStyle = '#4e3f3b';
        ctx.fillRect(bx - 1, by - 1, barW + 2, 1);
        // Empty blood-well
        ctx.fillStyle = '#1b0d10';
        ctx.fillRect(bx, by, barW, barH);
        // Trailing yellow/amber damage bar
        const trailW = Math.round(barW * trailFrac);
        if (trailW > 0) {
          ctx.fillStyle = '#d9a436';
          ctx.fillRect(bx, by, trailW, barH);
        }
        // Crimson HP fill + bright highlight line
        const hpW = Math.round(barW * hpFrac);
        if (hpW > 0) {
          ctx.fillStyle = '#a31c24';
          ctx.fillRect(bx, by, hpW, barH);
          ctx.fillStyle = '#df3b3b';
          ctx.fillRect(bx, by, hpW, 1);
        }
      }
    }
  }

  // ---- LAYER 6: Sword Slash Arcs, Parry Shockwave, Particles, Floating Texts ----
  function drawSlashArcs(ctx, slashArcs, cam) {
    if (!Array.isArray(slashArcs)) return;

    for (const arc of slashArcs) {
      const duration = Math.max(0.01, arc.maxTimer || arc.duration || arc.maxLife || 0.15);
      const remaining = arc.timer !== undefined ? arc.timer : (arc.life ?? duration);
      const prog = clamp(1 - remaining / duration, 0, 1);
      const alpha = clamp(1 - prog * 0.85, 0, 1);
      if (alpha <= 0.03) continue;

      const sx = Math.round((arc.x || 0) - cam);
      const sy = Math.round(arc.y || 0);
      const dir = (arc.facing || 1) >= 0 ? 1 : -1;
      const reach = arc.reach || arc.radius || 30;
      const kind = arc.arc || arc.kind || 'down';
      const isCrit = Boolean(arc.isCrit);

      const coreColor = isCrit ? '#fff6cc' : '#ffffff';
      const midColor = isCrit ? '#ffaa29' : '#f0ca86';
      const outerColor = isCrit ? '#d9222b' : '#7a5c52';

      ctx.save();
      ctx.globalAlpha = alpha;

      if (kind === 'thrust') {
        // Piercing horizontal steel lance streak (Attack 3 / Critical thrust!)
        const len = Math.round(reach * (0.65 + 0.45 * Math.sin(prog * Math.PI)));
        const startX = sx + dir * 2;
        const endX = startX + dir * len;
        const minX = Math.min(startX, endX);
        const spanW = Math.abs(endX - startX);

        ctx.fillStyle = outerColor;
        ctx.fillRect(minX, sy - 4, spanW, 9);
        ctx.fillStyle = midColor;
        ctx.fillRect(minX, sy - 2, spanW, 5);
        ctx.fillStyle = coreColor;
        ctx.fillRect(minX + (dir > 0 ? 3 : 0), sy - 1, Math.max(2, spanW - 3), 2);

        // Shock cone chevrons along thrust
        const tipX = endX - dir * 3;
        ctx.fillStyle = coreColor;
        ctx.fillRect(tipX, sy - 6, 2, 3);
        ctx.fillRect(tipX, sy + 4, 2, 3);
        if (isCrit) {
          ctx.fillStyle = '#ff3333';
          ctx.fillRect(endX - dir * 8, sy - 8, 3, 17);
        }
      } else {
        // Crisp pixel sweeping crescent arc ('down' or 'up')
        const r = Math.round(reach * 0.82);
        const steps = 18;
        const startAng = kind === 'up' ? 1.18 : -1.32;
        const endAng = kind === 'up' ? -1.25 : 1.15;

        for (let i = 0; i <= steps; i++) {
          const frac = i / steps;
          // Sweep trails across progression
          if (frac > prog * 1.45 + 0.25) continue;
          const tailFade = clamp((frac - (prog - 0.55)) * 2.1, 0, 1);
          if (tailFade <= 0) continue;

          const ang = startAng + (endAng - startAng) * frac;
          const px = Math.round(sx + Math.cos(ang) * r * dir);
          const py = Math.round(sy + Math.sin(ang) * (r * 0.78));

          const thickness = Math.max(1, Math.round((isCrit ? 5 : 3.5) * Math.sin(frac * Math.PI) * tailFade));
          // Outer dark/crimson edge
          ctx.fillStyle = outerColor;
          ctx.fillRect(px - thickness, py - thickness, thickness * 2 + 1, thickness * 2 + 1);
          // Mid amber/steel band
          ctx.fillStyle = midColor;
          const m = Math.max(1, thickness - 1);
          ctx.fillRect(px - m, py - m, m * 2, m * 2);
          // Bright razor steel-white core
          ctx.fillStyle = coreColor;
          ctx.fillRect(px, py, Math.max(1, m), Math.max(1, m));
        }
      }

      ctx.restore();
    }
  }

  function drawParryFlashShockwave(ctx, state, cam) {
    const timer = state.parryFlashTimer || 0;
    if (timer <= 0) {
      lastParryOrigin = null;
      return;
    }

    const player = state.player;
    if (!lastParryOrigin && player) {
      lastParryOrigin = {
        x: player.x + player.w * 0.5 + (player.facing || 1) * 14,
        y: player.y + player.h * 0.45,
      };
    }

    const maxDur = 0.22;
    const prog = clamp(1 - timer / maxDur, 0, 1);
    const alpha = clamp(1 - prog * 0.9, 0, 1);

    // 1. Screen-edge golden-white impact flash
    const edgeAlpha = alpha * 0.28;
    ctx.fillStyle = `rgba(255, 240, 185, ${edgeAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, LOGICAL_W, 5);
    ctx.fillRect(0, LOGICAL_H - 5, LOGICAL_W, 5);
    ctx.fillRect(0, 0, 5, LOGICAL_H);
    ctx.fillRect(LOGICAL_W - 5, 0, 5, LOGICAL_H);

    // Brief subtle warm screen wash on initial impact frame
    if (prog < 0.25) {
      ctx.fillStyle = `rgba(255, 245, 210, ${((0.25 - prog) * 0.55).toFixed(3)})`;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }

    // 2. Expanding concentric gold-white shockwave rings at parry point
    if (lastParryOrigin) {
      const cx = Math.round(lastParryOrigin.x - cam);
      const cy = Math.round(lastParryOrigin.y);

      ctx.save();
      ctx.globalAlpha = alpha;

      const outerR = Math.round(7 + prog * 46);
      const innerR = Math.round(4 + prog * 30);
      drawPixelRing(ctx, cx, cy, outerR, '#ffd24c');
      drawPixelRing(ctx, cx, cy, Math.max(2, outerR - 1), '#fffbe6');
      drawPixelRing(ctx, cx, cy, innerR, '#ff9d2e');

      // Sharp cathedral cross-star flash fading out quickly
      if (prog < 0.55) {
        const starLen = Math.round((1 - prog / 0.55) * 34);
        ctx.fillStyle = '#fff9d6';
        ctx.fillRect(cx - starLen, cy, starLen * 2 + 1, 2);
        ctx.fillRect(cx, cy - starLen, 2, starLen * 2 + 1);
        // Radial metal sparks flying outward
        ctx.fillStyle = '#ffd45e';
        const sparkR = Math.round(10 + prog * 42);
        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI) / 4 + 0.35;
          const sx = Math.round(cx + Math.cos(ang) * sparkR);
          const sy = Math.round(cy + Math.sin(ang) * sparkR);
          ctx.fillRect(sx, sy, 2, 2);
        }
      }

      ctx.restore();
    }
  }

  function drawCombatParticles(ctx, particles, cam) {
    if (!Array.isArray(particles)) return;
    for (const p of particles) {
      const sx = Math.round((p.x || 0) - cam);
      const sy = Math.round(p.y || 0);
      if (sx < -12 || sx > LOGICAL_W + 12 || sy < -12 || sy > LOGICAL_H + 12) continue;

      const maxLife = Math.max(0.01, p.maxLife || p.duration || 0.4);
      const life = p.life !== undefined ? p.life : (p.timer ?? maxLife);
      const a = p.alpha !== undefined ? p.alpha : clamp(life / maxLife, 0, 1);
      if (a <= 0.02) continue;

      const size = Math.max(1, Math.round(p.size || 2));
      const color = p.color || (
        p.kind === 'blood' ? '#b81d28' :
        p.kind === 'estus' ? '#ffd666' :
        p.kind === 'parry' ? '#fff4b8' :
        p.kind === 'spark' ? '#ffbe47' :
        p.kind === 'dust' ? '#8c7d78' : '#f28b30'
      );

      ctx.save();
      ctx.globalAlpha = clamp(a, 0, 1);
      ctx.fillStyle = color;
      ctx.fillRect(sx, sy, size, size);

      // Directional streak tail for high-velocity sparks/blood/parry
      if ((p.kind === 'spark' || p.kind === 'parry' || p.kind === 'crit') && (Math.abs(p.vx || 0) > 60 || Math.abs(p.vy || 0) > 60)) {
        const tx = Math.round(sx - clamp((p.vx || 0) * 0.018, -5, 5));
        const ty = Math.round(sy - clamp((p.vy || 0) * 0.018, -5, 5));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx, sy, 1, 1);
        ctx.fillStyle = color;
        ctx.fillRect(tx, ty, 1, 1);
      }
      ctx.restore();
    }
  }

  function drawFloatingTexts(ctx, floatingTexts, cam) {
    if (!Array.isArray(floatingTexts)) return;
    for (const ft of floatingTexts) {
      const sx = Math.round((ft.x || 0) - cam);
      const sy = Math.round(ft.y || 0);
      if (sx < -60 || sx > LOGICAL_W + 60) continue;

      const maxLife = Math.max(0.01, ft.maxLife || ft.duration || 0.9);
      const life = ft.life !== undefined ? ft.life : (ft.timer ?? maxLife);
      const alpha = clamp((life / maxLife) * 1.4, 0, 1);
      if (alpha <= 0.03) continue;

      const text = String(ft.text || '');
      if (!text) continue;

      let color = ft.color || '#f4e6d0';
      const baseScale = typeof ft.scale === 'number' && ft.scale > 0 ? ft.scale : 1;
      let fontSize = ft.size || Math.max(7, Math.min(11, Math.round(7 * baseScale)));
      if (text.includes('PARRY')) {
        color = ft.color || '#ffe885';
        fontSize = Math.max(fontSize, 9);
      } else if (text.includes('KRİTİK')) {
        color = ft.color || '#ff6b3d';
        fontSize = Math.max(fontSize, 9);
      } else if (text.includes('BLOK')) {
        color = ft.color || '#b8d4f2';
        fontSize = Math.max(fontSize, 8);
      }

      ctx.save();
      ctx.globalAlpha = alpha;
      drawPixelText(ctx, text, sx, sy, color, 'center', fontSize);
      ctx.restore();
    }
  }

  // ---- LAYER 7: Flickering Additive Firelight, Foreground Embers/Ash & Gothic Vignette ----
  function drawFirelightPass(ctx, state, cam, time) {
    const level = state.level;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Warm flickering additive radial firelight from every visible brazier!
    if (level && Array.isArray(level.braziers)) {
      for (let i = 0; i < level.braziers.length; i++) {
        const b = level.braziers[i];
        const sx = Math.round(b.x - cam);
        const sy = Math.round(b.y - 14);
        const baseR = b.radius || 76;
        if (sx + baseR < -20 || sx - baseR > LOGICAL_W + 20) continue;

        const flick = 0.84 + 0.16 * Math.sin(time * 9.3 + i * 2.4) * Math.cos(time * 5.7 + i);
        const r = Math.round(baseR * flick);

        const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
        grad.addColorStop(0, `rgba(255, 168, 62, ${(0.24 * flick).toFixed(3)})`);
        grad.addColorStop(0.42, `rgba(225, 92, 26, ${(0.14 * flick).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(160, 38, 14, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
      }
    }

    // Mystical pale-amber Fog Gate radiance
    if (level && level.goal) {
      const gx = Math.round(level.goal.x + (level.goal.w || 36) * 0.5 - cam);
      const gy = Math.round(level.goal.y + (level.goal.h || 68) * 0.5);
      if (gx > -110 && gx < LOGICAL_W + 110) {
        const pulse = 0.85 + 0.15 * Math.sin(time * 2.6);
        const r = 82;
        const grad = ctx.createRadialGradient(gx, gy, 6, gx, gy, r);
        grad.addColorStop(0, `rgba(255, 224, 148, ${(0.22 * pulse).toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(218, 148, 66, ${(0.10 * pulse).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(180, 95, 32, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
      }
    }

    ctx.restore();
  }

  function updateAndDrawAmbientEmbers(ctx, dt, camDelta, time) {
    // 1. Drifting gray ash motes
    for (const a of ambient.ash) {
      a.x += a.vx * dt - camDelta * a.parallax;
      a.y += a.vy * dt;
      if (a.x < -8) a.x += LOGICAL_W + 16;
      if (a.x > LOGICAL_W + 8) a.x -= LOGICAL_W + 16;
      if (a.y > LOGICAL_H + 8) {
        a.y = -6;
        a.x = (a.x + 97) % LOGICAL_W;
      }

      const drawX = Math.round(a.x + Math.sin(time * a.wobbleFreq + a.phase) * a.wobbleAmp);
      const drawY = Math.round(a.y);
      ctx.fillStyle = `rgba(185, 174, 168, ${a.alpha.toFixed(2)})`;
      ctx.fillRect(drawX, drawY, a.size, 1);
    }

    // 2. Continuously rising glowing orange-gold ember sparks (46 embers!)
    for (const e of ambient.embers) {
      const gust = Math.sin(time * 1.9 + e.phase) * 14;
      e.x += (e.vx + gust) * dt - camDelta * e.parallax;
      e.y += e.vy * dt;

      if (e.y < -10) {
        e.y = LOGICAL_H + 6;
        e.x = ((e.x + 131) % LOGICAL_W + LOGICAL_W) % LOGICAL_W;
      }
      if (e.x < -10) e.x += LOGICAL_W + 20;
      if (e.x > LOGICAL_W + 10) e.x -= LOGICAL_W + 20;

      const flick = 0.52 + 0.48 * Math.sin(time * e.flickerSpeed + e.phase);
      const ex = Math.round(e.x);
      const ey = Math.round(e.y);

      // Subtle glowing halo pixel around hotter embers
      if (e.hot && flick > 0.65) {
        ctx.fillStyle = `rgba(255, 118, 28, ${(0.34 * flick).toFixed(2)})`;
        ctx.fillRect(ex - 1, ey - 1, e.size + 2, e.size + 2);
      }

      // Crisp bright ember core
      ctx.fillStyle = e.hot
        ? `rgba(255, 226, 112, ${(0.72 + 0.28 * flick).toFixed(2)})`
        : `rgba(246, 124, 34, ${(0.55 + 0.45 * flick).toFixed(2)})`;
      ctx.fillRect(ex, ey, e.size, e.size);

      // 1px faint trailing spark
      ctx.fillStyle = `rgba(196, 56, 18, ${(0.38 * flick).toFixed(2)})`;
      ctx.fillRect(ex - 1, ey + e.size, 1, 1);
    }
  }

  function drawAtmosphereVignette(ctx, state, time) {
    // 1. Subtle flickering bottom firelight edge glow
    const edgeFlick = 0.72 + 0.28 * Math.sin(time * 4.7) * Math.cos(time * 2.9);
    const botGrad = ctx.createLinearGradient(0, LOGICAL_H - 36, 0, LOGICAL_H);
    botGrad.addColorStop(0, 'rgba(220, 74, 20, 0)');
    botGrad.addColorStop(1, `rgba(225, 86, 22, ${(0.12 * edgeFlick).toFixed(3)})`);
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, LOGICAL_H - 36, LOGICAL_W, 36);

    // 2. Dark gothic corner vignette
    const vig = ctx.createRadialGradient(
      LOGICAL_W * 0.5,
      LOGICAL_H * 0.48,
      LOGICAL_H * 0.36,
      LOGICAL_W * 0.5,
      LOGICAL_H * 0.5,
      LOGICAL_W * 0.65
    );
    vig.addColorStop(0, 'rgba(6, 4, 8, 0)');
    vig.addColorStop(0.72, 'rgba(8, 5, 10, 0.22)');
    vig.addColorStop(1, 'rgba(5, 3, 7, 0.64)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    // 3. Solemn gothic gloom tint on player death ("ÖLDÜN / YOU DIED")
    if (state.status === 'dead') {
      const fade = clamp((state.deathTimer || 0.8) / 1.0, 0.25, 0.62);
      ctx.fillStyle = `rgba(18, 6, 9, ${fade.toFixed(3)})`;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }
  }

  // ---- Pixel Drawing Primitives ----
  function drawPixelRing(ctx, cx, cy, r, color) {
    if (r <= 0) return;
    ctx.fillStyle = color;
    let x = r;
    let y = 0;
    let err = 1 - x;
    while (x >= y) {
      ctx.fillRect(cx + x, cy + y, 1, 1);
      ctx.fillRect(cx + y, cy + x, 1, 1);
      ctx.fillRect(cx - y, cy + x, 1, 1);
      ctx.fillRect(cx - x, cy + y, 1, 1);
      ctx.fillRect(cx - x, cy - y, 1, 1);
      ctx.fillRect(cx - y, cy - x, 1, 1);
      ctx.fillRect(cx + y, cy - x, 1, 1);
      ctx.fillRect(cx + x, cy - y, 1, 1);
      y++;
      if (err < 0) {
        err += 2 * y + 1;
      } else {
        x--;
        err += 2 * (y - x + 1);
      }
    }
  }

  function drawPixelText(ctx, text, x, y, color, align = 'center', size = 7, outline = '#090609') {
    const rx = Math.round(x);
    const ry = Math.round(y);
    ctx.font = `bold ${size}px monospace`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = outline;
    ctx.fillText(text, rx - 1, ry);
    ctx.fillText(text, rx + 1, ry);
    ctx.fillText(text, rx, ry - 1);
    ctx.fillText(text, rx, ry + 1);
    ctx.fillStyle = color;
    ctx.fillText(text, rx, ry);
  }

  // ---- Main Render Entrypoint ----
  function render(state, dt = 0, time = 0) {
    if (!bctx || !buffer || !displayCtx || !canvas) return;
    autoCheckResize();

    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    const safeTime = Number.isFinite(time) ? time : (state?.time || 0);
    const level = state?.level || null;
    const player = state?.player || null;
    const levelW = level?.width || LOGICAL_W;

    // 1. Update follow camera smoothly (snap on initial frame, teleport, or dt === 0)
    const prevCamX = camX;
    if (player) {
      const lookAhead = (player.facing || 1) * 28;
      const desired = clamp(
        player.x + player.w * 0.5 + lookAhead - LOGICAL_W * 0.44,
        0,
        Math.max(0, levelW - LOGICAL_W)
      );
      if (!camInitialized || safeDt === 0 || Math.abs(desired - camX) > 130) {
        camX = desired;
        camInitialized = true;
      } else {
        camX += (desired - camX) * (1 - Math.exp(-7.5 * safeDt));
      }
    }
    const camDelta = camX - prevCamX;

    // 2. Integer pixel screen shake offset
    let shakeX = 0;
    let shakeY = 0;
    if (state && (state.shakeTimer || 0) > 0 && (state.shakeMag || 0) > 0) {
      const mag = state.shakeMag;
      shakeX = Math.round((Math.random() * 2 - 1) * mag);
      shakeY = Math.round((Math.random() * 2 - 1) * mag);
    }

    const snappedCam = Math.round(camX);

    // 3. Render complete frame into crisp 480x270 logical pixel buffer
    bctx.imageSmoothingEnabled = false;
    bctx.save();
    bctx.translate(shakeX, shakeY);

    drawSkyLayer(bctx, snappedCam, safeTime);
    drawFarParallax(bctx, snappedCam, safeTime);
    drawMidParallax(bctx, snappedCam, safeTime);
    drawWorldGeometry(bctx, level, snappedCam, safeTime);

    if (state) {
      drawEnemies(bctx, state.enemies, snappedCam, safeTime);
      drawPlayer(bctx, state.player, snappedCam, safeTime, safeDt);
      drawSlashArcs(bctx, state.slashArcs, snappedCam);
      drawCombatParticles(bctx, state.particles, snappedCam);
      drawFirelightPass(bctx, state, snappedCam, safeTime);
      drawParryFlashShockwave(bctx, state, snappedCam);
      drawFloatingTexts(bctx, state.floatingTexts, snappedCam);
    }

    bctx.restore();

    // Foreground embers, drifting ash & dark gothic vignette (unshaken screen-space)
    updateAndDrawAmbientEmbers(bctx, safeDt, camDelta, safeTime);
    if (state) {
      drawAtmosphereVignette(bctx, state, safeTime);
    }

    // 4. Blit logical 480x270 pixel buffer cleanly onto display canvas with ZERO blur!
    displayCtx.imageSmoothingEnabled = false;
    if (dstRect.x > 0 || dstRect.y > 0) {
      displayCtx.fillStyle = '#070507';
      displayCtx.fillRect(0, 0, canvas.width, canvas.height);
    }
    displayCtx.drawImage(
      buffer,
      0,
      0,
      LOGICAL_W,
      LOGICAL_H,
      dstRect.x,
      dstRect.y,
      dstRect.w,
      dstRect.h
    );
  }

  function getSpriteBank() {
    return spriteBank;
  }

  // Initial sizing if canvas is already mounted
  resize();

  return {
    resize,
    render,
    getSpriteBank,
  };
}
