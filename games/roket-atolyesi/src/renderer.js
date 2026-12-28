// Dual-mode Blueprint Engineering Workshop + Dynamic Sky Flight Renderer
import { PARTS_BY_ID } from './parts.js';

const LAYER_ORDER = {
  motor: 1,
  fin: 2,
  body: 3,
  nose: 4,
  parachute: 5,
  servo: 6,
};

const ALTITUDE_MARKS = [25, 50, 100, 250, 500, 750, 1000, 1500, 2000, 3000, 5000];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpColor(c1, c2, t) {
  const k = clamp(t, 0, 1);
  const r = Math.round(lerp(c1[0], c2[0], k));
  const g = Math.round(lerp(c1[1], c2[1], k));
  const b = Math.round(lerp(c1[2], c2[2], k));
  return `rgb(${r}, ${g}, ${b})`;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createRocketRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let width = 800;
  let height = 600;
  let dpr = 1;

  // Builder transform state
  let builderOriginX = 400;
  let builderOriginY = 320;
  let builderScale = 4.2; // px per cm

  // Persistent flight visual state
  const flightFx = {
    clock: 0,
    camX: 0,
    camY: 5.5,
    leadX: 0,
    leadY: 4.5,
    camZoom: 1,
    shake: 0,
    particles: [],
    rings: [],
    popups: [],
    collectedIds: new Set(),
    recordBurstDone: false,
    impactDone: false,
    prevPhase: 'pad',
    windPhase: 0,
  };

  // Pre-seeded deterministic stars and clouds for seamless flight background
  const stars = (() => {
    const rand = seededRand(202603);
    const list = [];
    for (let i = 0; i < 160; i++) {
      const tintPick = rand();
      let color = '#ffffff';
      if (tintPick < 0.2) color = '#bae6fd';
      else if (tintPick < 0.35) color = '#fef08a';
      else if (tintPick < 0.45) color = '#e0e7ff';
      list.push({
        nx: rand(),
        ny: rand(),
        r: 0.7 + rand() * 1.7,
        phase: rand() * Math.PI * 2,
        speed: 1.2 + rand() * 2.5,
        color,
      });
    }
    return list;
  })();

  const clouds = (() => {
    const rand = seededRand(88421);
    const list = [];
    for (let i = 0; i < 28; i++) {
      const alt = 55 + rand() * 760;
      list.push({
        x: (rand() - 0.5) * 900,
        alt,
        scale: 0.65 + rand() * 1.35,
        parallax: 0.32 + rand() * 0.45,
        puffs: 3 + Math.floor(rand() * 3),
        seed: rand() * 100,
      });
    }
    return list;
  })();

  const trees = (() => {
    const rand = seededRand(9147);
    const list = [];
    for (let i = 0; i < 18; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const dist = 16 + rand() * 95;
      list.push({
        x: side * dist,
        h: 3.4 + rand() * 3.8,
        w: 1.6 + rand() * 1.6,
        hue: 122 + Math.floor(rand() * 26),
        light: 22 + Math.floor(rand() * 14),
      });
    }
    return list;
  })();

  function updateBuilderMetrics() {
    builderOriginX = width * 0.5;
    builderOriginY = height * 0.54;
    builderScale = clamp(Math.min(width, height) / 145, 3.1, 5.2);
  }

  function resize() {
    const parent = canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : canvas.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width || canvas.clientWidth || 800));
    height = Math.max(1, Math.round(rect.height || canvas.clientHeight || 600));
    dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);

    const targetW = Math.round(width * dpr);
    const targetH = Math.round(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    updateBuilderMetrics();
    return { width, height, dpr };
  }

  function builderScreenToLocal(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - builderOriginX) / builderScale,
      y: (builderOriginY - sy) / builderScale,
    };
  }

  function builderLocalToScreen(localX, localY) {
    return {
      x: builderOriginX + localX * builderScale,
      y: builderOriginY - localY * builderScale,
    };
  }

  function sortedPartsForDraw(placedParts) {
    if (!Array.isArray(placedParts)) return [];
    return [...placedParts].sort((a, b) => {
      const pa = PARTS_BY_ID[a.partId];
      const pb = PARTS_BY_ID[b.partId];
      const la = LAYER_ORDER[pa?.category] || 3;
      const lb = LAYER_ORDER[pb?.category] || 3;
      return la - lb;
    });
  }

  function hitTestBuilderPart(clientX, clientY, placedParts) {
    if (!Array.isArray(placedParts) || placedParts.length === 0) return null;
    const local = builderScreenToLocal(clientX, clientY);
    const pad = Math.max(2.6, 8 / builderScale);
    const ordered = sortedPartsForDraw(placedParts).reverse();

    for (const item of ordered) {
      const part = PARTS_BY_ID[item.partId];
      if (!part) continue;
      const halfW = (part.width || 10) * 0.5 + pad;
      const halfH = (part.height || 14) * 0.5 + pad;
      if (
        local.x >= item.x - halfW &&
        local.x <= item.x + halfW &&
        local.y >= item.y - halfH &&
        local.y <= item.y + halfH
      ) {
        return item;
      }
    }
    return null;
  }

  // =========================================================================
  // PROCEDURAL VECTOR PART RENDERING (SHARED BY BUILDER & FLIGHT)
  // =========================================================================

  function drawBodyPart(ctx2d, part, w, h, opts) {
    const id = part.id || '';
    const vtype = part.visualType || id;
    const fuelRatio = clamp(opts.fuelRatio ?? 0.68, 0, 1);
    const t = opts.time || 0;

    if (id === 'body_pet' || vtype === 'pet') {
      // Translucent Aqua PET Water Rocket Bottle (classic inverted bottle: wide nose shoulder, molded waist ribs, threaded bottom neck meeting water nozzle!)
      const neckW = w * 0.62;
      const neckH = h * 0.08;
      const taperH = h * 0.14;

      ctx2d.save();
      ctx2d.beginPath();
      ctx2d.moveTo(-w * 0.44, -h * 0.5);
      ctx2d.lineTo(w * 0.44, -h * 0.5);
      ctx2d.quadraticCurveTo(w * 0.5, -h * 0.5, w * 0.5, -h * 0.43);
      ctx2d.lineTo(w * 0.5, h * 0.5 - neckH - taperH);
      ctx2d.quadraticCurveTo(w * 0.5, h * 0.5 - neckH - taperH * 0.25, neckW * 0.5, h * 0.5 - neckH);
      ctx2d.lineTo(neckW * 0.5, h * 0.5);
      ctx2d.lineTo(-neckW * 0.5, h * 0.5);
      ctx2d.lineTo(-neckW * 0.5, h * 0.5 - neckH);
      ctx2d.quadraticCurveTo(-w * 0.5, h * 0.5 - neckH - taperH * 0.25, -w * 0.5, h * 0.5 - neckH - taperH);
      ctx2d.lineTo(-w * 0.5, -h * 0.43);
      ctx2d.quadraticCurveTo(-w * 0.5, -h * 0.5, -w * 0.44, -h * 0.5);
      ctx2d.closePath();

      // Translucent PET plastic fill
      const bottleGrad = ctx2d.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
      bottleGrad.addColorStop(0, 'rgba(186, 230, 253, 0.42)');
      bottleGrad.addColorStop(0.28, 'rgba(224, 242, 254, 0.58)');
      bottleGrad.addColorStop(0.65, 'rgba(56, 189, 248, 0.25)');
      bottleGrad.addColorStop(1, 'rgba(14, 116, 144, 0.45)');
      ctx2d.fillStyle = bottleGrad;
      ctx2d.fill();

      // Clip inside bottle to draw sloshing pressurized water
      ctx2d.save();
      ctx2d.clip();

      if (fuelRatio > 0.02) {
        const waterTopY = lerp(h * 0.46, -h * 0.14, fuelRatio);
        const waveAmp = Math.max(0.8, w * 0.045);
        const waterGrad = ctx2d.createLinearGradient(0, waterTopY, 0, h * 0.5);
        waterGrad.addColorStop(0, 'rgba(56, 189, 248, 0.8)');
        waterGrad.addColorStop(0.5, 'rgba(14, 165, 233, 0.88)');
        waterGrad.addColorStop(1, 'rgba(3, 105, 161, 0.94)');

        ctx2d.beginPath();
        ctx2d.moveTo(-w * 0.6, h * 0.6);
        ctx2d.lineTo(-w * 0.6, waterTopY);
        for (let sx = -w * 0.55; sx <= w * 0.55; sx += Math.max(2, w * 0.14)) {
          const wy = waterTopY + Math.sin(sx * 0.22 + t * 3.4) * waveAmp;
          ctx2d.lineTo(sx, wy);
        }
        ctx2d.lineTo(w * 0.6, h * 0.6);
        ctx2d.closePath();
        ctx2d.fillStyle = waterGrad;
        ctx2d.fill();

        // Bright water meniscus line & bubbles
        ctx2d.strokeStyle = 'rgba(224, 242, 254, 0.85)';
        ctx2d.lineWidth = Math.max(1, w * 0.04);
        ctx2d.beginPath();
        ctx2d.moveTo(-w * 0.48, waterTopY);
        ctx2d.quadraticCurveTo(0, waterTopY + waveAmp * 1.1, w * 0.48, waterTopY);
        ctx2d.stroke();

        ctx2d.fillStyle = 'rgba(224, 242, 254, 0.55)';
        for (let b = 0; b < 4; b++) {
          const bx = -w * 0.25 + ((b * 0.19 + 0.05) % 0.5) * w;
          const by = lerp(waterTopY + h * 0.08, h * 0.38, ((b * 0.31 + t * 0.18) % 1));
          ctx2d.beginPath();
          ctx2d.arc(bx, by, Math.max(1, w * 0.035), 0, Math.PI * 2);
          ctx2d.fill();
        }
      }

      // Molded PET bottle horizontal waist ribs
      ctx2d.strokeStyle = 'rgba(224, 242, 254, 0.38)';
      ctx2d.lineWidth = Math.max(1, w * 0.03);
      for (const ry of [-0.24, -0.04, 0.16]) {
        ctx2d.beginPath();
        ctx2d.moveTo(-w * 0.48, h * ry);
        ctx2d.lineTo(w * 0.48, h * ry);
        ctx2d.stroke();
      }

      // Glossy specular glass reflection stripe
      ctx2d.fillStyle = 'rgba(255, 255, 255, 0.34)';
      roundRectPath(ctx2d, -w * 0.34, -h * 0.42, w * 0.14, h * 0.68, w * 0.07);
      ctx2d.fill();
      ctx2d.restore();

      // Bottle threads on bottom neck collar
      ctx2d.strokeStyle = 'rgba(186, 230, 253, 0.88)';
      ctx2d.lineWidth = Math.max(1, w * 0.045);
      for (let i = 0; i < 2; i++) {
        const ty = h * 0.5 - neckH * (0.28 + i * 0.45);
        ctx2d.beginPath();
        ctx2d.moveTo(-neckW * 0.56, ty);
        ctx2d.lineTo(neckW * 0.56, ty);
        ctx2d.stroke();
      }

      // Crisp outline
      ctx2d.strokeStyle = 'rgba(125, 211, 252, 0.92)';
      ctx2d.lineWidth = Math.max(1.2, w * 0.045);
      ctx2d.stroke();
      ctx2d.restore();
      return;
    }

    if (id === 'body_cardboard' || vtype === 'cardboard') {
      // Kraft-tan spiral wound cardboard tube
      ctx2d.save();
      roundRectPath(ctx2d, -w * 0.5, -h * 0.5, w, h, Math.max(2, w * 0.08));
      const grad = ctx2d.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
      grad.addColorStop(0, '#a3784a');
      grad.addColorStop(0.28, '#ddb888');
      grad.addColorStop(0.65, '#c69862');
      grad.addColorStop(1, '#855c34');
      ctx2d.fillStyle = grad;
      ctx2d.fill();

      ctx2d.save();
      ctx2d.clip();
      // Spiral wound seams
      ctx2d.strokeStyle = 'rgba(92, 58, 25, 0.34)';
      ctx2d.lineWidth = Math.max(1, w * 0.035);
      const step = Math.max(8, w * 0.72);
      for (let sy = -h * 0.6; sy < h * 0.8; sy += step) {
        ctx2d.beginPath();
        ctx2d.moveTo(-w * 0.55, sy);
        ctx2d.lineTo(w * 0.55, sy - w * 0.58);
        ctx2d.stroke();
      }
      // Subtle top & bottom kraft tape bands
      ctx2d.fillStyle = 'rgba(245, 224, 190, 0.25)';
      ctx2d.fillRect(-w * 0.5, -h * 0.5, w, h * 0.08);
      ctx2d.fillRect(-w * 0.5, h * 0.42, w, h * 0.08);
      ctx2d.restore();

      ctx2d.strokeStyle = '#6b4724';
      ctx2d.lineWidth = Math.max(1.2, w * 0.045);
      ctx2d.stroke();
      ctx2d.restore();
      return;
    }

    if (id === 'body_fiberglass' || vtype === 'fiberglass') {
      // Glossy off-white aerodynamic tube with crimson & navy aerospace stripes
      ctx2d.save();
      roundRectPath(ctx2d, -w * 0.5, -h * 0.5, w, h, Math.max(2, w * 0.09));
      const grad = ctx2d.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
      grad.addColorStop(0, '#cbd5e1');
      grad.addColorStop(0.25, '#ffffff');
      grad.addColorStop(0.7, '#e2e8f0');
      grad.addColorStop(1, '#94a3b8');
      ctx2d.fillStyle = grad;
      ctx2d.fill();

      ctx2d.save();
      ctx2d.clip();
      // Aerospace livery stripes
      ctx2d.fillStyle = '#dc2626';
      ctx2d.fillRect(-w * 0.5, -h * 0.34, w, h * 0.085);
      ctx2d.fillStyle = '#1e3a8a';
      ctx2d.fillRect(-w * 0.5, -h * 0.23, w, h * 0.055);
      ctx2d.fillRect(-w * 0.5, h * 0.28, w, h * 0.075);

      // Vertical racing pinstripe
      ctx2d.fillStyle = 'rgba(30, 58, 138, 0.22)';
      ctx2d.fillRect(-w * 0.06, -h * 0.16, w * 0.12, h * 0.42);

      // Gloss highlight
      ctx2d.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx2d.fillRect(-w * 0.32, -h * 0.5, w * 0.14, h);
      ctx2d.restore();

      ctx2d.strokeStyle = '#64748b';
      ctx2d.lineWidth = Math.max(1.2, w * 0.045);
      ctx2d.stroke();
      ctx2d.restore();
      return;
    }

    if (id === 'body_carbon' || vtype === 'carbon') {
      // Dark carbon-weave metallic tube with precision gold accents
      ctx2d.save();
      roundRectPath(ctx2d, -w * 0.5, -h * 0.5, w, h, Math.max(2, w * 0.08));
      const grad = ctx2d.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.28, '#334155');
      grad.addColorStop(0.65, '#1e293b');
      grad.addColorStop(1, '#020617');
      ctx2d.fillStyle = grad;
      ctx2d.fill();

      ctx2d.save();
      ctx2d.clip();
      // Subtle carbon weave crosshatch
      ctx2d.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      ctx2d.lineWidth = Math.max(0.8, w * 0.025);
      const step = Math.max(4, w * 0.22);
      for (let d = -h; d < h + w; d += step) {
        ctx2d.beginPath();
        ctx2d.moveTo(-w * 0.55, d);
        ctx2d.lineTo(w * 0.55, d - w * 0.6);
        ctx2d.stroke();
        ctx2d.beginPath();
        ctx2d.moveTo(-w * 0.55, d - w * 0.6);
        ctx2d.lineTo(w * 0.55, d);
        ctx2d.stroke();
      }
      // Gold aerospace accent bands
      const goldGrad = ctx2d.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
      goldGrad.addColorStop(0, '#b45309');
      goldGrad.addColorStop(0.32, '#fde047');
      goldGrad.addColorStop(0.7, '#eab308');
      goldGrad.addColorStop(1, '#78350f');
      ctx2d.fillStyle = goldGrad;
      ctx2d.fillRect(-w * 0.5, -h * 0.36, w, h * 0.065);
      ctx2d.fillRect(-w * 0.5, h * 0.31, w, h * 0.055);

      // Sleek specular rim
      ctx2d.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx2d.fillRect(-w * 0.3, -h * 0.5, w * 0.1, h);
      ctx2d.restore();

      ctx2d.strokeStyle = '#64748b';
      ctx2d.lineWidth = Math.max(1.2, w * 0.045);
      ctx2d.stroke();
      ctx2d.restore();
      return;
    }

    // Fallback body
    ctx2d.save();
    roundRectPath(ctx2d, -w * 0.5, -h * 0.5, w, h, Math.max(2, w * 0.1));
    ctx2d.fillStyle = part.color || '#94a3b8';
    ctx2d.fill();
    ctx2d.strokeStyle = part.accent || '#e2e8f0';
    ctx2d.lineWidth = Math.max(1.2, w * 0.045);
    ctx2d.stroke();
    ctx2d.restore();
  }

  function drawMotorPart(ctx2d, part, w, h) {
    const id = part.id || '';
    const fuelType = part.fuelType || 'solid';
    ctx2d.save();

    if (fuelType === 'water' || id.includes('water')) {
      const isHp = id.includes('hp');
      // Upper collar + pressure ring
      const collarW = w * 0.86;
      const collarH = h * 0.34;
      const collarGrad = ctx2d.createLinearGradient(-collarW * 0.5, 0, collarW * 0.5, 0);
      collarGrad.addColorStop(0, isHp ? '#b45309' : '#0369a1');
      collarGrad.addColorStop(0.35, isHp ? '#fbbf24' : '#38bdf8');
      collarGrad.addColorStop(1, isHp ? '#78350f' : '#0c4a6e');
      roundRectPath(ctx2d, -collarW * 0.5, -h * 0.5, collarW, collarH, 2.5);
      ctx2d.fillStyle = collarGrad;
      ctx2d.fill();
      ctx2d.strokeStyle = isHp ? '#fef08a' : '#bae6fd';
      ctx2d.lineWidth = 1.1;
      ctx2d.stroke();

      // Molded PET nozzle throat & flare
      ctx2d.beginPath();
      ctx2d.moveTo(-w * 0.3, -h * 0.16);
      ctx2d.lineTo(w * 0.3, -h * 0.16);
      ctx2d.lineTo(w * 0.44, h * 0.48);
      ctx2d.lineTo(-w * 0.44, h * 0.48);
      ctx2d.closePath();
      const nozGrad = ctx2d.createLinearGradient(-w * 0.44, 0, w * 0.44, 0);
      nozGrad.addColorStop(0, '#0f172a');
      nozGrad.addColorStop(0.38, '#38bdf8');
      nozGrad.addColorStop(0.75, '#0284c7');
      nozGrad.addColorStop(1, '#082f49');
      ctx2d.fillStyle = nozGrad;
      ctx2d.fill();
      ctx2d.strokeStyle = '#7dd3fc';
      ctx2d.lineWidth = 1;
      ctx2d.stroke();

      // Pressure valve pin / brass clamp detail
      ctx2d.fillStyle = isHp ? '#fde047' : '#e2e8f0';
      ctx2d.fillRect(-w * 0.52, -h * 0.12, w * 1.04, h * 0.14);
      if (isHp) {
        ctx2d.beginPath();
        ctx2d.arc(w * 0.34, -h * 0.33, Math.max(2, w * 0.14), 0, Math.PI * 2);
        ctx2d.fillStyle = '#0f172a';
        ctx2d.fill();
        ctx2d.strokeStyle = '#fbbf24';
        ctx2d.lineWidth = 1;
        ctx2d.stroke();
      }
      ctx2d.restore();
      return;
    }

    if (fuelType === 'hybrid' || id.includes('hybrid')) {
      // Titanium chamber with glowing cyan cooling rings + precision De Laval bell
      const caseW = w * 0.84;
      const caseH = h * 0.48;
      const caseGrad = ctx2d.createLinearGradient(-caseW * 0.5, 0, caseW * 0.5, 0);
      caseGrad.addColorStop(0, '#1e293b');
      caseGrad.addColorStop(0.32, '#94a3b8');
      caseGrad.addColorStop(0.7, '#475569');
      caseGrad.addColorStop(1, '#0f172a');
      roundRectPath(ctx2d, -caseW * 0.5, -h * 0.5, caseW, caseH, 2.5);
      ctx2d.fillStyle = caseGrad;
      ctx2d.fill();
      ctx2d.strokeStyle = '#cbd5e1';
      ctx2d.lineWidth = 1;
      ctx2d.stroke();

      // Cyan cryogenic cooling rings
      ctx2d.fillStyle = '#22d3ee';
      ctx2d.fillRect(-caseW * 0.54, -h * 0.36, caseW * 1.08, h * 0.08);
      ctx2d.fillRect(-caseW * 0.54, -h * 0.18, caseW * 1.08, h * 0.08);

      // Titanium flared bell nozzle
      ctx2d.beginPath();
      ctx2d.moveTo(-w * 0.24, -h * 0.02);
      ctx2d.lineTo(w * 0.24, -h * 0.02);
      ctx2d.quadraticCurveTo(w * 0.48, h * 0.2, w * 0.54, h * 0.5);
      ctx2d.lineTo(-w * 0.54, h * 0.5);
      ctx2d.quadraticCurveTo(-w * 0.48, h * 0.2, -w * 0.24, -h * 0.02);
      ctx2d.closePath();
      const bellGrad = ctx2d.createLinearGradient(-w * 0.54, 0, w * 0.54, 0);
      bellGrad.addColorStop(0, '#0f172a');
      bellGrad.addColorStop(0.32, '#cbd5e1');
      bellGrad.addColorStop(0.68, '#475569');
      bellGrad.addColorStop(1, '#020617');
      ctx2d.fillStyle = bellGrad;
      ctx2d.fill();
      ctx2d.strokeStyle = '#38bdf8';
      ctx2d.lineWidth = 1.1;
      ctx2d.stroke();

      // Inner glowing throat rim
      ctx2d.strokeStyle = 'rgba(34, 211, 238, 0.85)';
      ctx2d.lineWidth = 1.4;
      ctx2d.beginPath();
      ctx2d.moveTo(-w * 0.44, h * 0.46);
      ctx2d.lineTo(w * 0.44, h * 0.46);
      ctx2d.stroke();
      ctx2d.restore();
      return;
    }

    // Solid Rocket Motors (A / B / C)
    const classLetter = id.endsWith('_c') ? 'C' : id.endsWith('_b') ? 'B' : 'A';
    const bandColor = classLetter === 'C' ? '#ef4444' : classLetter === 'B' ? '#f97316' : '#f59e0b';
    const caseW = w * 0.82;
    const caseH = h * 0.52;

    const caseGrad = ctx2d.createLinearGradient(-caseW * 0.5, 0, caseW * 0.5, 0);
    caseGrad.addColorStop(0, '#475569');
    caseGrad.addColorStop(0.3, '#e2e8f0');
    caseGrad.addColorStop(0.7, '#94a3b8');
    caseGrad.addColorStop(1, '#334155');
    roundRectPath(ctx2d, -caseW * 0.5, -h * 0.5, caseW, caseH, 2);
    ctx2d.fillStyle = caseGrad;
    ctx2d.fill();

    // Class color stripe
    ctx2d.fillStyle = bandColor;
    ctx2d.fillRect(-caseW * 0.5, -h * 0.34, caseW, h * 0.24);

    // Flared graphite bell nozzle
    ctx2d.beginPath();
    ctx2d.moveTo(-w * 0.22, h * 0.02);
    ctx2d.lineTo(w * 0.22, h * 0.02);
    ctx2d.lineTo(w * 0.48, h * 0.5);
    ctx2d.lineTo(-w * 0.48, h * 0.5);
    ctx2d.closePath();
    const bellGrad = ctx2d.createLinearGradient(-w * 0.48, 0, w * 0.48, 0);
    bellGrad.addColorStop(0, '#111827');
    bellGrad.addColorStop(0.35, '#64748b');
    bellGrad.addColorStop(1, '#090d16');
    ctx2d.fillStyle = bellGrad;
    ctx2d.fill();
    ctx2d.strokeStyle = '#94a3b8';
    ctx2d.lineWidth = 1;
    ctx2d.stroke();

    // Stamp A / B / C letter if large enough
    if (w >= 16) {
      ctx2d.fillStyle = '#ffffff';
      ctx2d.font = `700 ${Math.max(8, Math.round(h * 0.22))}px ui-monospace, monospace`;
      ctx2d.textAlign = 'center';
      ctx2d.textBaseline = 'middle';
      ctx2d.fillText(classLetter, 0, -h * 0.22);
    }
    ctx2d.restore();
  }

  function drawNosePart(ctx2d, part, w, h) {
    const id = part.id || '';
    const vtype = part.visualType || id;
    ctx2d.save();

    if (id === 'nose_flat' || vtype === 'flat') {
      // Classic ribbed bottle cap
      const grad = ctx2d.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
      grad.addColorStop(0, '#1d4ed8');
      grad.addColorStop(0.3, '#60a5fa');
      grad.addColorStop(0.75, '#2563eb');
      grad.addColorStop(1, '#1e3a8a');
      roundRectPath(ctx2d, -w * 0.5, -h * 0.42, w, h * 0.92, Math.max(2, h * 0.22));
      ctx2d.fillStyle = grad;
      ctx2d.fill();

      // Cap knurling ribs
      ctx2d.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      ctx2d.lineWidth = 1;
      for (let rx = -w * 0.36; rx <= w * 0.36; rx += Math.max(3, w * 0.14)) {
        ctx2d.beginPath();
        ctx2d.moveTo(rx, -h * 0.28);
        ctx2d.lineTo(rx, h * 0.42);
        ctx2d.stroke();
      }
      ctx2d.strokeStyle = '#93c5fd';
      ctx2d.lineWidth = 1.1;
      ctx2d.stroke();
      ctx2d.restore();
      return;
    }

    if (id === 'nose_round' || vtype === 'round') {
      // Smooth parabolic dome nosecone
      ctx2d.beginPath();
      ctx2d.moveTo(-w * 0.5, h * 0.5);
      ctx2d.quadraticCurveTo(-w * 0.5, -h * 0.5, 0, -h * 0.5);
      ctx2d.quadraticCurveTo(w * 0.5, -h * 0.5, w * 0.5, h * 0.5);
      ctx2d.closePath();

      const grad = ctx2d.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
      grad.addColorStop(0, '#c2410c');
      grad.addColorStop(0.3, '#fb923c');
      grad.addColorStop(0.72, '#ea580c');
      grad.addColorStop(1, '#7c2d12');
      ctx2d.fillStyle = grad;
      ctx2d.fill();
      ctx2d.strokeStyle = '#fdba74';
      ctx2d.lineWidth = 1.1;
      ctx2d.stroke();

      // Collar base ring
      ctx2d.fillStyle = '#e2e8f0';
      ctx2d.fillRect(-w * 0.5, h * 0.36, w, h * 0.14);
      ctx2d.restore();
      return;
    }

    if (id === 'nose_ogive' || vtype === 'ogive') {
      // Sleek curved carbon ogive tip with gold apex probe
      ctx2d.beginPath();
      ctx2d.moveTo(-w * 0.5, h * 0.5);
      ctx2d.bezierCurveTo(-w * 0.48, -h * 0.05, -w * 0.18, -h * 0.35, 0, -h * 0.5);
      ctx2d.bezierCurveTo(w * 0.18, -h * 0.35, w * 0.48, -h * 0.05, w * 0.5, h * 0.5);
      ctx2d.closePath();

      const grad = ctx2d.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.32, '#475569');
      grad.addColorStop(0.68, '#1e293b');
      grad.addColorStop(1, '#020617');
      ctx2d.fillStyle = grad;
      ctx2d.fill();

      // Gold nose tip cap & collar
      ctx2d.save();
      ctx2d.clip();
      ctx2d.fillStyle = '#eab308';
      ctx2d.fillRect(-w * 0.5, -h * 0.5, w, h * 0.22);
      ctx2d.fillRect(-w * 0.5, h * 0.38, w, h * 0.12);
      ctx2d.fillStyle = 'rgba(255, 255, 255, 0.24)';
      ctx2d.beginPath();
      ctx2d.moveTo(-w * 0.26, h * 0.5);
      ctx2d.quadraticCurveTo(-w * 0.22, -h * 0.1, -w * 0.03, -h * 0.45);
      ctx2d.lineTo(-w * 0.11, h * 0.5);
      ctx2d.closePath();
      ctx2d.fill();
      ctx2d.restore();

      ctx2d.strokeStyle = '#94a3b8';
      ctx2d.lineWidth = 1.1;
      ctx2d.stroke();

      // Pitot probe needle
      ctx2d.strokeStyle = '#fde047';
      ctx2d.lineWidth = 1.4;
      ctx2d.beginPath();
      ctx2d.moveTo(0, -h * 0.48);
      ctx2d.lineTo(0, -h * 0.64);
      ctx2d.stroke();
      ctx2d.restore();
      return;
    }

    // Default / conical nosecone
    ctx2d.beginPath();
    ctx2d.moveTo(-w * 0.5, h * 0.5);
    ctx2d.lineTo(0, -h * 0.5);
    ctx2d.lineTo(w * 0.5, h * 0.5);
    ctx2d.closePath();

    const grad = ctx2d.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
    grad.addColorStop(0, '#991b1b');
    grad.addColorStop(0.35, '#f87171');
    grad.addColorStop(0.7, '#dc2626');
    grad.addColorStop(1, '#7f1d1d');
    ctx2d.fillStyle = grad;
    ctx2d.fill();

    // Metallic nose tip
    ctx2d.save();
    ctx2d.clip();
    ctx2d.fillStyle = '#e2e8f0';
    ctx2d.fillRect(-w * 0.5, -h * 0.5, w, h * 0.22);
    ctx2d.restore();

    ctx2d.strokeStyle = '#fca5a5';
    ctx2d.lineWidth = 1.1;
    ctx2d.stroke();
    ctx2d.restore();
  }

  function drawFinPart(ctx2d, part, placed, w, h, opts) {
    const id = part.id || '';
    const vtype = part.visualType || id;
    const side = placed.side || (placed.x < -0.5 ? 'left' : placed.x > 0.5 ? 'right' : 'center');
    const servoActive = Boolean(opts.servoActive);
    const servoDeflection = clamp(opts.servoDeflection || 0, -1, 1);

    ctx2d.save();

    if (side === 'center') {
      // Edge-on dorsal fin silhouette
      const dorsalW = Math.max(3, w * 0.24);
      ctx2d.beginPath();
      ctx2d.moveTo(0, -h * 0.5);
      ctx2d.lineTo(dorsalW * 0.5, -h * 0.15);
      ctx2d.lineTo(dorsalW * 0.5, h * 0.5);
      ctx2d.lineTo(-dorsalW * 0.5, h * 0.5);
      ctx2d.lineTo(-dorsalW * 0.5, -h * 0.15);
      ctx2d.closePath();
      ctx2d.fillStyle = part.color || '#cbd5e1';
      ctx2d.fill();
      ctx2d.strokeStyle = part.accent || '#64748b';
      ctx2d.lineWidth = 1.1;
      ctx2d.stroke();
      ctx2d.restore();
      return;
    }

    if (side === 'left') {
      ctx2d.scale(-1, 1);
    }

    // Subtle servo pitch tilt during active flight stabilization
    if (servoActive && Math.abs(servoDeflection) > 0.01) {
      const sign = side === 'left' ? -1 : 1;
      ctx2d.rotate(servoDeflection * 0.12 * sign);
    }

    // Standard right-side fin geometry: root on left (-w/2), tip on right (+w/2)
    ctx2d.beginPath();
    if (id === 'fin_delta' || vtype === 'delta') {
      ctx2d.moveTo(-w * 0.5, -h * 0.5);
      ctx2d.lineTo(w * 0.52, h * 0.34);
      ctx2d.lineTo(w * 0.44, h * 0.5);
      ctx2d.lineTo(-w * 0.5, h * 0.5);
    } else if (id === 'fin_swept' || vtype === 'swept') {
      ctx2d.moveTo(-w * 0.5, -h * 0.5);
      ctx2d.lineTo(w * 0.5, h * 0.18);
      ctx2d.lineTo(w * 0.42, h * 0.56);
      ctx2d.lineTo(-w * 0.5, h * 0.32);
    } else if (id === 'fin_plastic' || vtype === 'plastic') {
      ctx2d.moveTo(-w * 0.5, -h * 0.48);
      ctx2d.lineTo(w * 0.46, -h * 0.05);
      ctx2d.lineTo(w * 0.46, h * 0.46);
      ctx2d.lineTo(-w * 0.5, h * 0.48);
    } else {
      // Cardboard clipped trapezoid fin
      ctx2d.moveTo(-w * 0.5, -h * 0.46);
      ctx2d.lineTo(w * 0.44, -h * 0.12);
      ctx2d.lineTo(w * 0.48, h * 0.48);
      ctx2d.lineTo(-w * 0.5, h * 0.48);
    }
    ctx2d.closePath();

    // Fill style per material
    const grad = ctx2d.createLinearGradient(-w * 0.5, -h * 0.5, w * 0.5, h * 0.5);
    if (id === 'fin_cardboard' || vtype === 'cardboard') {
      grad.addColorStop(0, '#d6ad78');
      grad.addColorStop(0.6, '#b88952');
      grad.addColorStop(1, '#8d6235');
      ctx2d.fillStyle = grad;
      ctx2d.fill();
      ctx2d.strokeStyle = '#6b4724';
      ctx2d.lineWidth = 1.2;
      ctx2d.stroke();

      // Silver duct-tape mounting strip along root edge
      ctx2d.fillStyle = 'rgba(203, 213, 225, 0.78)';
      ctx2d.fillRect(-w * 0.5, -h * 0.38, Math.max(3, w * 0.2), h * 0.78);
    } else if (id === 'fin_plastic' || vtype === 'plastic') {
      grad.addColorStop(0, '#38bdf8');
      grad.addColorStop(0.55, '#0284c7');
      grad.addColorStop(1, '#0369a1');
      ctx2d.fillStyle = grad;
      ctx2d.fill();
      ctx2d.strokeStyle = '#bae6fd';
      ctx2d.lineWidth = 1.2;
      ctx2d.stroke();

      // Bevel rib line
      ctx2d.strokeStyle = 'rgba(224, 242, 254, 0.5)';
      ctx2d.lineWidth = 1;
      ctx2d.beginPath();
      ctx2d.moveTo(-w * 0.36, -h * 0.25);
      ctx2d.lineTo(w * 0.36, h * 0.18);
      ctx2d.stroke();
    } else if (id === 'fin_swept' || vtype === 'swept') {
      grad.addColorStop(0, '#f8fafc');
      grad.addColorStop(0.45, '#ef4444');
      grad.addColorStop(1, '#991b1b');
      ctx2d.fillStyle = grad;
      ctx2d.fill();
      ctx2d.strokeStyle = '#fecaca';
      ctx2d.lineWidth = 1.2;
      ctx2d.stroke();
    } else if (id === 'fin_delta' || vtype === 'delta') {
      grad.addColorStop(0, '#334155');
      grad.addColorStop(0.55, '#0f172a');
      grad.addColorStop(1, '#020617');
      ctx2d.fillStyle = grad;
      ctx2d.fill();
      ctx2d.strokeStyle = '#facc15';
      ctx2d.lineWidth = 1.25;
      ctx2d.stroke();

      // Gold aerodynamic accent bevel
      ctx2d.strokeStyle = 'rgba(250, 204, 21, 0.65)';
      ctx2d.lineWidth = 1.2;
      ctx2d.beginPath();
      ctx2d.moveTo(-w * 0.34, -h * 0.2);
      ctx2d.lineTo(w * 0.36, h * 0.36);
      ctx2d.stroke();
    } else {
      ctx2d.fillStyle = part.color || '#64748b';
      ctx2d.fill();
      ctx2d.strokeStyle = part.accent || '#e2e8f0';
      ctx2d.lineWidth = 1.1;
      ctx2d.stroke();
    }

    // Active Servo articulated control tab + cyan actuator pulse
    if (servoActive) {
      const defl = servoDeflection;
      const pulse = 0.55 + 0.45 * Math.sin((opts.time || 0) * 14);
      ctx2d.save();
      ctx2d.translate(-w * 0.1, h * 0.42);
      ctx2d.rotate(defl * 0.45 * (side === 'left' ? -1 : 1));
      ctx2d.fillStyle = `rgba(34, 211, 238, ${0.55 + pulse * 0.35})`;
      roundRectPath(ctx2d, -w * 0.26, -h * 0.08, w * 0.52, h * 0.16, 2);
      ctx2d.fill();
      ctx2d.strokeStyle = '#cffafe';
      ctx2d.lineWidth = 1;
      ctx2d.stroke();
      ctx2d.restore();
    }

    ctx2d.restore();
  }

  function drawParachutePack(ctx2d, part, w, h) {
    ctx2d.save();
    const packW = w;
    const packH = h;
    roundRectPath(ctx2d, -packW * 0.5, -packH * 0.5, packW, packH, Math.max(3, packW * 0.22));
    const grad = ctx2d.createLinearGradient(-packW * 0.5, -packH * 0.5, packW * 0.5, packH * 0.5);
    grad.addColorStop(0, '#f8fafc');
    grad.addColorStop(0.55, '#e2e8f0');
    grad.addColorStop(1, '#cbd5e1');
    ctx2d.fillStyle = grad;
    ctx2d.fill();
    ctx2d.strokeStyle = '#94a3b8';
    ctx2d.lineWidth = 1.1;
    ctx2d.stroke();

    // Red/orange cross straps matching chute tier
    const strapColor = part.color || '#ef4444';
    ctx2d.fillStyle = strapColor;
    ctx2d.fillRect(-packW * 0.16, -packH * 0.5, packW * 0.32, packH);
    ctx2d.fillRect(-packW * 0.5, -packH * 0.14, packW, packH * 0.28);

    // Center white buckle + subtle canopy dome icon
    ctx2d.fillStyle = '#ffffff';
    roundRectPath(ctx2d, -packW * 0.2, -packH * 0.18, packW * 0.4, packH * 0.36, 1.8);
    ctx2d.fill();
    ctx2d.strokeStyle = strapColor;
    ctx2d.lineWidth = 1;
    ctx2d.stroke();
    ctx2d.restore();
  }

  function drawServoPart(ctx2d, part, w, h, opts) {
    const isPid = (part.id || '').includes('pid');
    const t = opts.time || 0;
    const active = Boolean(opts.servoActive);
    const hornAngle = opts.inFlight
      ? clamp(opts.servoDeflection || 0, -1, 1) * 0.72
      : Math.sin(t * 2.4) * 0.28;

    ctx2d.save();
    // Micro-PCB housing
    roundRectPath(ctx2d, -w * 0.5, -h * 0.5, w, h, Math.max(2, w * 0.14));
    const pcbGrad = ctx2d.createLinearGradient(-w * 0.5, -h * 0.5, w * 0.5, h * 0.5);
    pcbGrad.addColorStop(0, isPid ? '#0f766e' : '#115e59');
    pcbGrad.addColorStop(1, '#042f2e');
    ctx2d.fillStyle = pcbGrad;
    ctx2d.fill();
    ctx2d.strokeStyle = isPid ? '#2dd4bf' : '#eab308';
    ctx2d.lineWidth = 1.25;
    ctx2d.stroke();

    // Gold PCB copper traces
    ctx2d.strokeStyle = 'rgba(250, 204, 21, 0.72)';
    ctx2d.lineWidth = 0.9;
    ctx2d.beginPath();
    ctx2d.moveTo(-w * 0.34, -h * 0.22);
    ctx2d.lineTo(w * 0.14, -h * 0.22);
    ctx2d.lineTo(w * 0.28, -h * 0.06);
    ctx2d.moveTo(-w * 0.34, h * 0.24);
    ctx2d.lineTo(w * 0.24, h * 0.24);
    ctx2d.stroke();

    // Central dark IC chip
    ctx2d.fillStyle = '#0f172a';
    ctx2d.fillRect(-w * 0.24, -h * 0.2, w * 0.42, h * 0.4);
    ctx2d.strokeStyle = '#94a3b8';
    ctx2d.lineWidth = 0.8;
    ctx2d.strokeRect(-w * 0.24, -h * 0.2, w * 0.42, h * 0.4);

    // Mechanical actuator horn arm
    ctx2d.save();
    ctx2d.translate(w * 0.12, 0);
    ctx2d.rotate(hornAngle);
    ctx2d.fillStyle = '#e2e8f0';
    roundRectPath(ctx2d, -w * 0.1, -h * 0.12, w * 0.56, h * 0.24, 2);
    ctx2d.fill();
    ctx2d.strokeStyle = '#475569';
    ctx2d.lineWidth = 0.8;
    ctx2d.stroke();
    ctx2d.fillStyle = '#eab308';
    ctx2d.beginPath();
    ctx2d.arc(0, 0, Math.max(1.8, w * 0.11), 0, Math.PI * 2);
    ctx2d.fill();
    ctx2d.restore();

    // Status LED
    const ledPulse = active ? 0.65 + 0.35 * Math.sin(t * 16) : 0.75;
    ctx2d.beginPath();
    ctx2d.arc(-w * 0.32, -h * 0.3, Math.max(1.6, w * 0.09), 0, Math.PI * 2);
    ctx2d.fillStyle = active ? `rgba(34, 211, 238, ${ledPulse})` : '#4ade80';
    ctx2d.fill();
    if (active) {
      ctx2d.beginPath();
      ctx2d.arc(-w * 0.32, -h * 0.3, Math.max(3.5, w * 0.24), 0, Math.PI * 2);
      ctx2d.fillStyle = `rgba(34, 211, 238, ${0.28 * ledPulse})`;
      ctx2d.fill();
    }
    ctx2d.restore();
  }

  function drawSinglePart(ctx2d, part, placed, scale, opts = {}) {
    const w = (part.width || 10) * scale;
    const h = (part.height || 14) * scale;

    ctx2d.save();
    // Convert local rocket (+y UP) to canvas (+y DOWN)
    ctx2d.translate(placed.x * scale, -placed.y * scale);

    switch (part.category) {
      case 'body':
        drawBodyPart(ctx2d, part, w, h, opts);
        break;
      case 'motor':
        drawMotorPart(ctx2d, part, w, h, opts);
        break;
      case 'nose':
        drawNosePart(ctx2d, part, w, h, opts);
        break;
      case 'fin':
        drawFinPart(ctx2d, part, placed, w, h, opts);
        break;
      case 'parachute':
        if (!opts.hideParachutePack) {
          drawParachutePack(ctx2d, part, w, h, opts);
        }
        break;
      case 'servo':
        drawServoPart(ctx2d, part, w, h, opts);
        break;
      default:
        roundRectPath(ctx2d, -w * 0.5, -h * 0.5, w, h, 3);
        ctx2d.fillStyle = part.color || '#64748b';
        ctx2d.fill();
        break;
    }

    ctx2d.restore();
  }

  function drawRocketAssembly(ctx2d, placedParts, scale, opts = {}) {
    const ordered = sortedPartsForDraw(placedParts);
    for (const item of ordered) {
      const part = PARTS_BY_ID[item.partId];
      if (!part) continue;
      drawSinglePart(ctx2d, part, item, scale, opts);
    }
  }

  // =========================================================================
  // MODE 1: MÜHENDİSLİK BLUEPRINT ATÖLYESİ (renderBuilder)
  // =========================================================================

  function drawBlueprintBackground() {
    // Deep navy drafting table radial vignette
    const bgGrad = ctx.createRadialGradient(
      builderOriginX,
      builderOriginY,
      Math.min(width, height) * 0.08,
      builderOriginX,
      builderOriginY,
      Math.max(width, height) * 0.85
    );
    bgGrad.addColorStop(0, '#0E2448');
    bgGrad.addColorStop(0.55, '#0A1B36');
    bgGrad.addColorStop(1, '#071226');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    const rulerW = 38;
    const minorStepCm = 5;
    const majorStepCm = 20;

    const minLocalX = Math.floor((-builderOriginX + rulerW) / builderScale / minorStepCm) * minorStepCm;
    const maxLocalX = Math.ceil((width - builderOriginX) / builderScale / minorStepCm) * minorStepCm;
    const minLocalY = Math.floor((builderOriginY - height) / builderScale / minorStepCm) * minorStepCm;
    const maxLocalY = Math.ceil(builderOriginY / builderScale / minorStepCm) * minorStepCm;

    // Minor grid lines (5 cm)
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.065)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let lx = minLocalX; lx <= maxLocalX; lx += minorStepCm) {
      if (lx % majorStepCm === 0) continue;
      const sx = Math.round(builderOriginX + lx * builderScale) + 0.5;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, height);
    }
    for (let ly = minLocalY; ly <= maxLocalY; ly += minorStepCm) {
      if (ly % majorStepCm === 0) continue;
      const sy = Math.round(builderOriginY - ly * builderScale) + 0.5;
      ctx.moveTo(rulerW, sy);
      ctx.lineTo(width, sy);
    }
    ctx.stroke();

    // Major grid lines (20 cm)
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.145)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let lx = minLocalX; lx <= maxLocalX; lx += minorStepCm) {
      if (lx % majorStepCm !== 0 || lx === 0) continue;
      const sx = Math.round(builderOriginX + lx * builderScale) + 0.5;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, height);
    }
    for (let ly = minLocalY; ly <= maxLocalY; ly += minorStepCm) {
      if (ly % majorStepCm !== 0 || ly === 0) continue;
      const sy = Math.round(builderOriginY - ly * builderScale) + 0.5;
      ctx.moveTo(rulerW, sy);
      ctx.lineTo(width, sy);
    }
    ctx.stroke();

    // Subtle horizontal y = 0 datum line
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.24)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1;
    const y0 = Math.round(builderOriginY) + 0.5;
    ctx.beginPath();
    ctx.moveTo(rulerW, y0);
    ctx.lineTo(width - 14, y0);
    ctx.stroke();

    // Crisp vertical x = 0 symmetry centerline
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.42)';
    ctx.setLineDash([10, 6, 2, 6]);
    const x0 = Math.round(builderOriginX) + 0.5;
    ctx.beginPath();
    ctx.moveTo(x0, 14);
    ctx.lineTo(x0, height - 14);
    ctx.stroke();
    ctx.restore();

    // Minimal centerline datum tick
    ctx.fillStyle = 'rgba(125, 211, 252, 0.42)';
    ctx.font = '600 9px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('0', x0, 14);

    // Left vertical centimeter ruler
    ctx.fillStyle = 'rgba(6, 16, 34, 0.75)';
    ctx.fillRect(0, 0, rulerW, height);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rulerW + 0.5, 0);
    ctx.lineTo(rulerW + 0.5, height);
    ctx.stroke();

    ctx.font = '600 9px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let ly = minLocalY; ly <= maxLocalY; ly += minorStepCm) {
      const sy = Math.round(builderOriginY - ly * builderScale) + 0.5;
      if (sy < 14 || sy > height - 14) continue;
      const isMajor = ly % majorStepCm === 0;
      ctx.strokeStyle = isMajor ? 'rgba(186, 230, 253, 0.6)' : 'rgba(125, 211, 252, 0.22)';
      ctx.beginPath();
      ctx.moveTo(isMajor ? rulerW - 10 : rulerW - 5, sy);
      ctx.lineTo(rulerW, sy);
      ctx.stroke();

      if (isMajor) {
        ctx.fillStyle = ly === 0 ? '#7dd3fc' : 'rgba(186, 230, 253, 0.58)';
        ctx.fillText(`${ly > 0 ? '+' : ''}${ly}`, rulerW - 12, sy);
      }
    }

    // Subtle "cm" unit label on ruler top
    ctx.fillStyle = 'rgba(125, 211, 252, 0.65)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('cm', rulerW * 0.5, 6);

    // Subtle minimalist drafting border
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(rulerW + 8.5, 8.5, Math.max(10, width - rulerW - 17), Math.max(10, height - 17));
  }

  function drawPartHighlight(item, style, nowSec) {
    const part = PARTS_BY_ID[item.partId];
    if (!part) return;
    const pos = builderLocalToScreen(item.x, item.y);
    const w = (part.width || 10) * builderScale + 10;
    const h = (part.height || 14) * builderScale + 10;
    const x = pos.x - w * 0.5;
    const y = pos.y - h * 0.5;

    ctx.save();
    if (style === 'selected') {
      const pulse = 0.72 + 0.28 * Math.sin(nowSec * 5.2);
      ctx.shadowColor = 'rgba(251, 191, 36, 0.65)';
      ctx.shadowBlur = 12 * pulse;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      roundRectPath(ctx, x, y, w, h, 6);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Subtle directional drag arrows around selected part
      ctx.fillStyle = 'rgba(251, 191, 36, 0.9)';
      const arrowOffset = 7;
      const sz = 4;
      // Top
      ctx.beginPath();
      ctx.moveTo(pos.x, y - arrowOffset - sz);
      ctx.lineTo(pos.x - sz, y - arrowOffset);
      ctx.lineTo(pos.x + sz, y - arrowOffset);
      ctx.closePath();
      ctx.fill();
      // Bottom
      ctx.beginPath();
      ctx.moveTo(pos.x, y + h + arrowOffset + sz);
      ctx.lineTo(pos.x - sz, y + h + arrowOffset);
      ctx.lineTo(pos.x + sz, y + h + arrowOffset);
      ctx.closePath();
      ctx.fill();
      // Left
      ctx.beginPath();
      ctx.moveTo(x - arrowOffset - sz, pos.y);
      ctx.lineTo(x - arrowOffset, pos.y - sz);
      ctx.lineTo(x - arrowOffset, pos.y + sz);
      ctx.closePath();
      ctx.fill();
      // Right
      ctx.beginPath();
      ctx.moveTo(x + w + arrowOffset + sz, pos.y);
      ctx.lineTo(x + w + arrowOffset, pos.y - sz);
      ctx.lineTo(x + w + arrowOffset, pos.y + sz);
      ctx.closePath();
      ctx.fill();
    } else {
      // Hovered crisp cyan outline
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 3]);
      roundRectPath(ctx, x, y, w, h, 6);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawDragPreview(dragPreview, nowSec) {
    if (!dragPreview) return;
    const previews = Array.isArray(dragPreview)
      ? dragPreview
      : dragPreview.mirror
      ? [dragPreview, dragPreview.mirror]
      : [dragPreview];

    // Draw horizontal symmetry connector line when previewing symmetric fin pair
    if (previews.length === 2) {
      const s0 = builderLocalToScreen(previews[0].x, previews[0].y);
      const s1 = builderLocalToScreen(previews[1].x, previews[1].y);
      ctx.save();
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(s0.x, s0.y);
      ctx.lineTo(s1.x, s1.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    for (const preview of previews) {
      const partId = preview.partId || preview.part?.id;
      const part = PARTS_BY_ID[partId] || preview.part;
      if (!part) continue;

      const screen = builderLocalToScreen(preview.x, preview.y);

      // Alignment guide lines to centerline x = 0 and current y
      ctx.save();
      const nearCenter = Math.abs(preview.x) < 2.2;
      ctx.strokeStyle = nearCenter ? 'rgba(52, 211, 153, 0.72)' : 'rgba(56, 189, 248, 0.5)';
      ctx.lineWidth = nearCenter ? 1.6 : 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(builderOriginX, screen.y);
      ctx.lineTo(screen.x, screen.y);
      ctx.moveTo(screen.x, 18);
      ctx.lineTo(screen.x, height - 18);
      ctx.stroke();
      ctx.setLineDash([]);

      // Translucent cyan glow around dragged part
      ctx.translate(builderOriginX, builderOriginY);
      ctx.globalAlpha = 0.78;
      ctx.shadowColor = 'rgba(56, 189, 248, 0.85)';
      ctx.shadowBlur = 14;
      drawSinglePart(ctx, part, preview, builderScale, { time: nowSec, fuelRatio: 0.68 });
      ctx.restore();
    }

    // Live coordinate readout pill next to primary preview
    const main = previews[0];
    if (main && Number.isFinite(main.x) && Number.isFinite(main.y)) {
      const s = builderLocalToScreen(main.x, main.y);
      const label = `X: ${main.x.toFixed(0)} cm  Y: ${main.y.toFixed(0)} cm`;
      ctx.save();
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      const tw = ctx.measureText(label).width + 14;
      const px = clamp(s.x + 18, 46, width - tw - 14);
      const py = clamp(s.y - 26, 16, height - 30);
      roundRectPath(ctx, px, py, tw, 20, 4);
      ctx.fillStyle = 'rgba(6, 20, 42, 0.9)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#bae6fd';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, px + 7, py + 10);
      ctx.restore();
    }
  }

  function drawAeroMarkers(analysis, nowSec) {
    if (!analysis) return;
    const { comX, comY, copX, copY, stabilityStatus, stabilityMargin } = analysis;
    if (!Number.isFinite(comX) || !Number.isFinite(comY)) return;

    const comS = builderLocalToScreen(comX, comY);
    const hasCop = Number.isFinite(copX) && Number.isFinite(copY);
    const copS = hasCop ? builderLocalToScreen(copX, copY) : null;

    // Resolve 3-zone intuitive color coding ('green' | 'yellow' | 'red')
    const zone =
      analysis.stabilityZone ||
      (stabilityStatus === 'stable'
        ? 'green'
        : stabilityStatus === 'marginal'
        ? 'yellow'
        : 'red');
    const isRed = zone === 'red';
    const isYellow = zone === 'yellow';
    const pulse = 0.65 + 0.35 * Math.sin(nowSec * 7.5);
    const zoneHex = isRed ? '#EF4444' : isYellow ? '#F59E0B' : '#22C55E';
    const connColor = isRed ? `rgba(239, 68, 68, ${0.72 + 0.28 * pulse})` : zoneHex;

    // 1. Stability connector line between CoM and CoP
    if (copS) {
      ctx.save();
      ctx.strokeStyle = connColor;
      ctx.lineWidth = isRed ? 2.8 : 2.3;
      ctx.beginPath();
      ctx.moveTo(comS.x, comS.y);
      ctx.lineTo(copS.x, copS.y);
      ctx.stroke();

      // Compact color-coded stability badge on the left of the midpoint
      const midY = (comS.y + copS.y) * 0.5;
      const calloutX = Math.min(comS.x, copS.x) - 16;
      const isFar =
        analysis.stabilityLabel === 'Fazla Uzak' ||
        (Number.isFinite(stabilityMargin) && stabilityMargin > 32);
      const badgeText = isRed
        ? '✖ Takla Riski'
        : isYellow
        ? isFar
          ? '▲ Uzak'
          : '▲ Sınırda'
        : '✓ İdeal';

      ctx.font = '700 10.5px system-ui, -apple-system, sans-serif';
      const tw = ctx.measureText(badgeText).width + 14;
      const bx = clamp(calloutX - tw, 46, width - tw - 16);
      const by = clamp(midY - 11, 20, height - 32);
      roundRectPath(ctx, bx, by, tw, 22, 6);
      ctx.fillStyle = isRed
        ? `rgba(127, 29, 29, ${0.84 + 0.16 * pulse})`
        : isYellow
        ? 'rgba(120, 53, 15, 0.88)'
        : 'rgba(6, 78, 59, 0.88)';
      ctx.fill();
      ctx.strokeStyle = zoneHex;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.fillStyle = isRed ? '#fef2f2' : isYellow ? '#fef3c7' : '#dcfce7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, bx + tw * 0.5, by + 11);
      ctx.restore();
    }

    // Prevent CoM and CoP right-side label overlap when close vertically
    let comLabelY = comS.y;
    let copLabelY = copS ? copS.y : 0;
    if (copS && Math.abs(comLabelY - copLabelY) < 22) {
      if (comLabelY <= copLabelY) {
        comLabelY -= 12;
        copLabelY += 12;
      } else {
        comLabelY += 12;
        copLabelY -= 12;
      }
    }

    // 2. CoM marker — Classic yellow/black quartered circle + ultra-short pill
    ctx.save();
    const r = 8.5;
    ctx.beginPath();
    ctx.arc(comS.x, comS.y, r + 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fill();

    const quarters = [
      { start: 0, end: Math.PI * 0.5, fill: '#facc15' },
      { start: Math.PI * 0.5, end: Math.PI, fill: '#0f172a' },
      { start: Math.PI, end: Math.PI * 1.5, fill: '#facc15' },
      { start: Math.PI * 1.5, end: Math.PI * 2, fill: '#0f172a' },
    ];
    for (const q of quarters) {
      ctx.beginPath();
      ctx.moveTo(comS.x, comS.y);
      ctx.arc(comS.x, comS.y, r, q.start, q.end);
      ctx.closePath();
      ctx.fillStyle = q.fill;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(comS.x, comS.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const comLabel = 'CoM';
    ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    const comTw = ctx.measureText(comLabel).width + 12;
    const comLx = clamp(comS.x + 19, 46, width - comTw - 12);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(comS.x + r + 1, comS.y);
    ctx.lineTo(comLx, comLabelY);
    ctx.stroke();

    roundRectPath(ctx, comLx, comLabelY - 9, comTw, 18, 5);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(comLabel, comLx + comTw * 0.5, comLabelY);
    ctx.restore();

    // 3. CoP marker — Color-coded by stability zone + ultra-short pill
    if (copS) {
      const copColor = isRed ? '#EF4444' : isYellow ? '#F59E0B' : '#22C55E';
      ctx.save();
      const cr = 8;
      ctx.beginPath();
      ctx.arc(copS.x, copS.y, cr, 0, Math.PI * 2);
      ctx.fillStyle = isRed
        ? 'rgba(239, 68, 68, 0.24)'
        : isYellow
        ? 'rgba(245, 158, 11, 0.22)'
        : 'rgba(34, 197, 94, 0.22)';
      ctx.fill();
      ctx.strokeStyle = copColor;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(copS.x - cr - 4, copS.y);
      ctx.lineTo(copS.x + cr + 4, copS.y);
      ctx.moveTo(copS.x, copS.y - cr - 4);
      ctx.lineTo(copS.x, copS.y + cr + 4);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(copS.x, copS.y, 2.3, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      const copLabel = 'CoP';
      ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      const copTw = ctx.measureText(copLabel).width + 12;
      const copLx = clamp(copS.x + 19, 46, width - copTw - 12);
      ctx.strokeStyle = copColor;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(copS.x + cr + 3, copS.y);
      ctx.lineTo(copLx, copLabelY);
      ctx.stroke();

      roundRectPath(ctx, copLx, copLabelY - 9, copTw, 18, 5);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fill();
      ctx.strokeStyle = copColor;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = isRed ? '#fecaca' : isYellow ? '#fde68a' : '#bbf7d0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(copLabel, copLx + copTw * 0.5, copLabelY);
      ctx.restore();
    }
  }

  function renderBuilder(builderState = {}, time) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : (time || 0) * 0.001;

    drawBlueprintBackground();

    const placedParts = builderState.placedParts || [];
    const analysis = builderState.analysis || null;
    const selectedUid = builderState.selectedUid ?? null;
    const hoveredUid = builderState.hoveredUid ?? null;
    const dragPreview = builderState.dragPreview ?? builderState.dragPreviews ?? null;
    const showAeroMarkers = builderState.showAeroMarkers !== false;

    if (placedParts.length === 0 && !dragPreview) {
      ctx.save();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.font = '600 15px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Sağdaki Parçalar Menüsünden parça sürükleyip bırakın', builderOriginX, builderOriginY - 10);
      ctx.fillStyle = 'rgba(125, 211, 252, 0.38)';
      ctx.font = '500 12px system-ui, -apple-system, sans-serif';
      ctx.fillText('veya "Su Roketi Kur" ile hızlıca başlayın', builderOriginX, builderOriginY + 14);
      ctx.restore();
    }

    // Draw assembled rocket on blueprint
    ctx.save();
    ctx.translate(builderOriginX, builderOriginY);
    drawRocketAssembly(ctx, placedParts, builderScale, {
      time: nowSec,
      fuelRatio: 0.68,
      inFlight: false,
    });
    ctx.restore();

    // Hover & selection highlights
    for (const item of placedParts) {
      if (item.uid === hoveredUid && item.uid !== selectedUid) {
        drawPartHighlight(item, 'hovered', nowSec);
      }
    }
    if (selectedUid != null) {
      const sel = placedParts.find((p) => p.uid === selectedUid);
      if (sel) drawPartHighlight(sel, 'selected', nowSec);
    }

    // Drag preview ghost + alignment guides
    if (dragPreview) {
      drawDragPreview(dragPreview, nowSec);
    }

    // Engineering CoM / CoP markers
    if (showAeroMarkers && analysis && placedParts.length > 0) {
      drawAeroMarkers(analysis, nowSec);
    }
  }

  // =========================================================================
  // MODE 2: CANLI GÖKYÜZÜ TEST UÇUŞU (renderFlight)
  // =========================================================================

  function resetFlightEffects() {
    flightFx.clock = 0;
    flightFx.camX = 0;
    flightFx.camY = 5.5;
    flightFx.leadX = 0;
    flightFx.leadY = 4.5;
    flightFx.camZoom = 1;
    flightFx.shake = 0;
    flightFx.particles.length = 0;
    flightFx.rings.length = 0;
    flightFx.popups.length = 0;
    flightFx.collectedIds.clear();
    flightFx.recordBurstDone = false;
    flightFx.impactDone = false;
    flightFx.prevPhase = 'pad';
    flightFx.windPhase = 0;
  }

  function spawnPickupEffect(pickup) {
    if (!pickup) return;
    const spatialKey = `${pickup.type || 'orb'}:${Math.round((pickup.x || 0) * 2)}:${Math.round((pickup.y || 0) * 2)}`;
    const idKey = pickup.id != null ? `id:${pickup.id}` : null;
    if (flightFx.collectedIds.has(spatialKey) || (idKey && flightFx.collectedIds.has(idKey))) return;
    flightFx.collectedIds.add(spatialKey);
    if (idKey) flightFx.collectedIds.add(idKey);

    const px = pickup.x ?? 0;
    const py = pickup.y ?? 0;
    const isBooster = pickup.type === 'booster';

    if (isBooster) {
      flightFx.shake = Math.max(flightFx.shake, 7.5);
      flightFx.rings.push({
        x: px,
        y: py,
        life: 0,
        maxLife: 0.55,
        startR: 1.2,
        endR: 9.5,
        color: '#22d3ee',
      });
      flightFx.popups.push({
        x: px,
        y: py + 1.5,
        vy: 6.5,
        life: 0,
        maxLife: 1.05,
        text: '⚡ BOOST!',
        color: '#67e8f9',
      });
      for (let i = 0; i < 26; i++) {
        const ang = (i / 26) * Math.PI * 2 + Math.random() * 0.25;
        const spd = 7 + Math.random() * 14;
        spawnParticle({
          x: px,
          y: py,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd + 3,
          gravity: 3,
          size: 0.17 + Math.random() * 0.16,
          grow: -0.1,
          life: 0,
          maxLife: 0.5 + Math.random() * 0.35,
          kind: 'spark',
          color: i % 3 === 0 ? '#fde047' : i % 2 === 0 ? '#22d3ee' : '#f97316',
        });
      }
    } else {
      flightFx.rings.push({
        x: px,
        y: py,
        life: 0,
        maxLife: 0.42,
        startR: 0.9,
        endR: 5.5,
        color: '#facc15',
      });
      flightFx.popups.push({
        x: px,
        y: py + 1.2,
        vy: 5.2,
        life: 0,
        maxLife: 0.95,
        text: `+${Math.round(pickup.value || 15)} P`,
        color: '#fde047',
      });
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2 + Math.random() * 0.3;
        const spd = 4 + Math.random() * 10;
        spawnParticle({
          x: px,
          y: py,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd + 2,
          gravity: 5,
          size: 0.15 + Math.random() * 0.15,
          grow: -0.06,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.35,
          kind: 'gold',
          color: i % 2 === 0 ? '#fde047' : '#f59e0b',
        });
      }
    }
  }

  function drawPickupsAndEffects(flight, worldToScreen, pxPerMeter, safeDt, nowSec) {
    const pickups = Array.isArray(flight.pickups) ? flight.pickups : [];

    // 1. Render uncollected sky orbs & turbo boosters (and auto-trigger burst if collected flipped true)
    for (const p of pickups) {
      if (!p) continue;
      if (p.collected) {
        spawnPickupEffect(p);
        continue;
      }

      const bob = Math.sin(nowSec * 3.4 + (p.x || 0) * 0.3 + (p.y || 0) * 0.05) * 0.32;
      const s = worldToScreen(p.x, p.y + bob);
      if (s.x < -70 || s.x > width + 70 || s.y < -70 || s.y > height + 70) continue;

      if (p.type === 'booster') {
        const r = clamp((p.radius || 6.5) * pxPerMeter * 0.24, 19, 31);
        const pulse = (nowSec * 1.4 + (p.y || 0) * 0.01) % 1;

        ctx.save();
        ctx.translate(s.x, s.y);

        // Pulsing energy ripple ring
        ctx.strokeStyle = `rgba(34, 211, 238, ${(1 - pulse) * 0.65})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * (0.95 + pulse * 0.72), 0, Math.PI * 2);
        ctx.stroke();

        // Outer electric cyan/orange energy aura
        const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.45);
        glow.addColorStop(0, 'rgba(34, 211, 238, 0.52)');
        glow.addColorStop(0.55, 'rgba(249, 115, 22, 0.28)');
        glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
        ctx.fill();

        // Ring body
        ctx.fillStyle = 'rgba(8, 28, 52, 0.76)';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
        ctx.stroke();

        // Animated upward double chevrons (▲▲)
        const shift = ((nowSec * 3.5) % 1) * 4 - 2;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const offset of [-4, 4]) {
          const cy = offset - shift * 0.65;
          ctx.beginPath();
          ctx.moveTo(-r * 0.36, cy + r * 0.2);
          ctx.lineTo(0, cy - r * 0.2);
          ctx.lineTo(r * 0.36, cy + r * 0.2);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        // Golden score orb with halo, sparkle & +XX inside
        const r = clamp((p.radius || 5.5) * pxPerMeter * 0.23, 17, 27);
        const haloPulse = 0.7 + 0.3 * Math.sin(nowSec * 5 + (p.y || 0));

        ctx.save();
        ctx.translate(s.x, s.y);

        // Soft golden halo glow
        const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.65);
        glow.addColorStop(0, `rgba(253, 224, 71, ${0.58 * haloPulse})`);
        glow.addColorStop(0.55, `rgba(245, 158, 11, ${0.24 * haloPulse})`);
        glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
        ctx.fill();

        // Animated outer ring
        ctx.strokeStyle = `rgba(254, 240, 138, ${0.45 + 0.35 * haloPulse})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
        ctx.stroke();

        // Metallic gold coin core
        const orbGrad = ctx.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.1, 0, 0, r);
        orbGrad.addColorStop(0, '#fef9c3');
        orbGrad.addColorStop(0.45, '#facc15');
        orbGrad.addColorStop(1, '#b45309');
        ctx.fillStyle = orbGrad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Orbiting twinkle sparkle
        const spAng = nowSec * 2.4 + (p.y || 0) * 0.1;
        const spX = Math.cos(spAng) * r * 1.12;
        const spY = Math.sin(spAng) * r * 1.12;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(spX, spY, 2.4, 0, Math.PI * 2);
        ctx.fill();

        // Value text (+XX)
        ctx.fillStyle = '#451a03';
        ctx.font = `800 ${Math.round(clamp(r * 0.56, 9, 13))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`+${Math.round(p.value || 15)}`, 0, 0.5);
        ctx.restore();
      }
    }

    // 2. Expanding shockwave rings
    for (let i = flightFx.rings.length - 1; i >= 0; i--) {
      const ring = flightFx.rings[i];
      ring.life += safeDt;
      if (ring.life >= ring.maxLife) {
        flightFx.rings.splice(i, 1);
        continue;
      }
      const k = ring.life / ring.maxLife;
      const s = worldToScreen(ring.x, ring.y);
      const rad = lerp(ring.startR, ring.endR, 1 - Math.pow(1 - k, 2)) * pxPerMeter;
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.85;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = Math.max(1.5, (1 - k) * 5);
      ctx.beginPath();
      ctx.arc(s.x, s.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Floating +XX P / ⚡ BOOST! popups
    for (let i = flightFx.popups.length - 1; i >= 0; i--) {
      const pop = flightFx.popups[i];
      pop.life += safeDt;
      if (pop.life >= pop.maxLife) {
        flightFx.popups.splice(i, 1);
        continue;
      }
      pop.y += pop.vy * safeDt;
      pop.vy *= Math.max(0, 1 - 1.8 * safeDt);
      const k = pop.life / pop.maxLife;
      const s = worldToScreen(pop.x, pop.y);

      ctx.save();
      ctx.globalAlpha = clamp(1 - Math.max(0, (k - 0.55) / 0.45), 0, 1);
      ctx.font = '800 15px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.82)';
      ctx.strokeText(pop.text, s.x, s.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, s.x, s.y);
      ctx.restore();
    }
  }

  function spawnParticle(p) {
    if (flightFx.particles.length >= 420) {
      flightFx.particles.shift();
    }
    flightFx.particles.push(p);
  }

  function findRocketBounds(placedParts, analysis) {
    if (analysis?.bounds && Number.isFinite(analysis.bounds.minY)) {
      return analysis.bounds;
    }
    let minX = -10;
    let maxX = 10;
    let minY = -20;
    let maxY = 20;
    if (Array.isArray(placedParts) && placedParts.length > 0) {
      minX = Infinity;
      maxX = -Infinity;
      minY = Infinity;
      maxY = -Infinity;
      for (const item of placedParts) {
        const part = PARTS_BY_ID[item.partId];
        const hw = (part?.width || 10) * 0.5;
        const hh = (part?.height || 14) * 0.5;
        minX = Math.min(minX, item.x - hw);
        maxX = Math.max(maxX, item.x + hw);
        minY = Math.min(minY, item.y - hh);
        maxY = Math.max(maxY, item.y + hh);
      }
    }
    return { minX, maxX, minY, maxY };
  }

  function drawSkyAtmosphere(camY, nowSec) {
    // 4-band smooth atmosphere progression:
    // 0–120m: sunny meadow azure
    // 120–700m: clear sky blue
    // 700–1800m: deep cobalt -> twilight indigo stratosphere
    // 1800m+: pitch-black starry space + glowing curved horizon below
    const cTop0 = [56, 189, 248];
    const cBot0 = [186, 230, 253];

    const cTop1 = [2, 132, 199];
    const cBot1 = [96, 165, 250];

    const cTop2 = [15, 23, 66];
    const cBot2 = [37, 99, 235];

    const cTop3 = [2, 6, 20];
    const cBot3 = [10, 20, 56];

    let topColor;
    let botColor;
    if (camY < 120) {
      const t = clamp(camY / 120, 0, 1);
      topColor = lerpColor(cTop0, cTop1, t);
      botColor = lerpColor(cBot0, cBot1, t);
    } else if (camY < 700) {
      const t = clamp((camY - 120) / 580, 0, 1);
      topColor = lerpColor(cTop1, cTop2, t);
      botColor = lerpColor(cBot1, cBot2, t);
    } else {
      const t = clamp((camY - 700) / 1150, 0, 1);
      topColor = lerpColor(cTop2, cTop3, t);
      botColor = lerpColor(cBot2, cBot3, t);
    }

    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0, topColor);
    skyGrad.addColorStop(1, botColor);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Warm sun glow in lower atmosphere
    const sunAlpha = clamp(1 - (camY - 200) / 900, 0, 1);
    if (sunAlpha > 0.02) {
      const sunX = width * 0.82;
      const sunY = height * 0.19 + clamp(camY * 0.05, 0, 60);
      const sunGrad = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 150);
      sunGrad.addColorStop(0, `rgba(255, 251, 224, ${0.88 * sunAlpha})`);
      sunGrad.addColorStop(0.22, `rgba(254, 240, 138, ${0.42 * sunAlpha})`);
      sunGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 150, 0, Math.PI * 2);
      ctx.fill();
    }

    // Twinkling stars emerging above 650m
    const starAlpha = clamp((camY - 620) / 1000, 0, 1);
    if (starAlpha > 0.01) {
      for (const s of stars) {
        const twinkle = 0.45 + 0.55 * Math.sin(nowSec * s.speed + s.phase);
        const sx = ((s.nx * width - flightFx.camX * 0.35) % width + width) % width;
        const sy = ((s.ny * height + camY * 0.06) % height + height) % height;
        ctx.globalAlpha = starAlpha * twinkle * 0.92;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Curved blue atmospheric Earth horizon glow in space (above 1300m)
    const spaceRatio = clamp((camY - 1250) / 1100, 0, 1);
    if (spaceRatio > 0.01) {
      ctx.save();
      const radius = Math.max(width, height) * 1.65;
      const cx = width * 0.5;
      const cy = height + radius - 65 * spaceRatio;

      const glowGrad = ctx.createRadialGradient(cx, cy, radius - 35, cx, cy, radius + 95);
      glowGrad.addColorStop(0, `rgba(14, 165, 233, ${0.52 * spaceRatio})`);
      glowGrad.addColorStop(0.38, `rgba(56, 189, 248, ${0.32 * spaceRatio})`);
      glowGrad.addColorStop(0.7, `rgba(30, 64, 175, ${0.14 * spaceRatio})`);
      glowGrad.addColorStop(1, 'rgba(2, 6, 23, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 95, Math.PI * 1.15, Math.PI * 1.85);
      ctx.fill();

      ctx.strokeStyle = `rgba(125, 211, 252, ${0.65 * spaceRatio})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, Math.PI * 1.2, Math.PI * 1.8);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawClouds(worldToScreen, pxPerMeter, wind, nowSec) {
    const cloudFade = clamp(1 - (flightFx.camY - 700) / 450, 0, 1);
    if (cloudFade <= 0.02) return;

    ctx.save();
    for (const c of clouds) {
      const wx = c.x + (nowSec * (wind * 0.65 + 1.1) * c.parallax);
      // Wrap horizontally around camera
      const relX = ((wx - flightFx.camX * c.parallax + 450) % 900 + 900) % 900 - 450;
      const sx = width * 0.5 + relX * pxPerMeter * 0.55;
      const sy = worldToScreen(0, c.alt).y;
      if (sy < -140 || sy > height + 140) continue;

      const r = 24 * c.scale * flightFx.camZoom;
      ctx.globalAlpha = 0.78 * cloudFade;
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      for (let i = 0; i < c.puffs; i++) {
        const ox = (i - (c.puffs - 1) * 0.5) * r * 0.92;
        const oy = -Math.sin((i / Math.max(1, c.puffs - 1)) * Math.PI) * r * 0.45;
        const pr = r * (0.72 + ((i + Math.floor(c.seed)) % 3) * 0.16);
        ctx.moveTo(sx + ox + pr, sy + oy);
        ctx.arc(sx + ox, sy + oy, pr, 0, Math.PI * 2);
      }
      ctx.fill();

      // Soft cool underside shading
      ctx.globalAlpha = 0.25 * cloudFade;
      ctx.fillStyle = '#93c5fd';
      ctx.beginPath();
      ctx.ellipse(sx, sy + r * 0.28, r * (c.puffs * 0.52), r * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawAltitudeLines(worldToScreen, flight, nowSec) {
    ctx.save();
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';

    for (const alt of ALTITUDE_MARKS) {
      const sy = worldToScreen(0, alt).y;
      if (sy < -20 || sy > height + 20) continue;

      const isHigh = alt >= 1000;
      ctx.strokeStyle = isHigh ? 'rgba(186, 230, 253, 0.24)' : 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 1;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(width, sy);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = isHigh ? 'rgba(186, 230, 253, 0.72)' : 'rgba(15, 23, 42, 0.55)';
      ctx.fillText(`${alt} m`, width - 14, sy - 4);
    }

    // Golden high score dashed line
    const prevRecord = flight.prevHighScore ?? 0;
    if (prevRecord > 0) {
      const sy = worldToScreen(0, prevRecord).y;
      if (sy >= -30 && sy <= height + 30) {
        const pulse = 0.7 + 0.3 * Math.sin(nowSec * 5);
        ctx.strokeStyle = `rgba(250, 204, 21, ${0.75 + 0.25 * pulse})`;
        ctx.lineWidth = 2.2;
        ctx.shadowColor = 'rgba(250, 204, 21, 0.85)';
        ctx.shadowBlur = 10;
        ctx.setLineDash([12, 6]);
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(width, sy);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.shadowBlur = 0;

        const label = `★ REKOR: ${Math.round(prevRecord)} m`;
        ctx.font = '700 12px system-ui, -apple-system, sans-serif';
        const tw = ctx.measureText(label).width + 18;
        const bx = width - tw - 16;
        const by = sy - 26;
        roundRectPath(ctx, bx, by, tw, 22, 6);
        ctx.fillStyle = 'rgba(120, 53, 15, 0.86)';
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + tw * 0.5, by + 11);
      }
    }
    ctx.restore();
  }

  function drawLaunchMeadow(worldToScreen, pxPerMeter, flight) {
    const groundY = worldToScreen(0, 0).y;
    if (groundY > height + 260) return;

    ctx.save();
    // Distant mountain silhouettes (parallax)
    ctx.fillStyle = '#6495b3';
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let sx = 0; sx <= width + 60; sx += 60) {
      const wx = sx + flightFx.camX * pxPerMeter * 0.15;
      const peak =
        Math.sin(wx * 0.0045) * 42 +
        Math.cos(wx * 0.011 + 1.2) * 24 +
        Math.sin(wx * 0.023) * 10;
      ctx.lineTo(sx, groundY - 46 - Math.max(0, peak));
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    // Rolling emerald hills
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let sx = 0; sx <= width + 40; sx += 40) {
      const wx = sx + flightFx.camX * pxPerMeter * 0.42;
      const hill = Math.sin(wx * 0.007) * 18 + Math.cos(wx * 0.016) * 10;
      ctx.lineTo(sx, groundY - 14 - Math.max(-4, hill));
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    // Foreground meadow grass band
    const grassGrad = ctx.createLinearGradient(0, groundY, 0, Math.max(groundY + 140, height));
    grassGrad.addColorStop(0, '#22c55e');
    grassGrad.addColorStop(0.28, '#16a34a');
    grassGrad.addColorStop(1, '#14532d');
    ctx.fillStyle = grassGrad;
    ctx.fillRect(0, groundY, width, Math.max(220, height - groundY + 60));

    // Crisp sunlit turf highlight strip
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(0, groundY, width, Math.max(2, 3 * flightFx.camZoom));

    // Stylized pine trees flanking the launch field
    for (const tr of trees) {
      const p = worldToScreen(tr.x, 0);
      if (p.x < -80 || p.x > width + 80) continue;
      const th = tr.h * pxPerMeter;
      const tw = tr.w * pxPerMeter;
      // Trunk
      ctx.fillStyle = '#713f12';
      ctx.fillRect(p.x - tw * 0.14, p.y - th * 0.25, tw * 0.28, th * 0.26);
      // Layered foliage triangles
      ctx.fillStyle = `hsl(${tr.hue}, 52%, ${tr.light}%)`;
      for (let tier = 0; tier < 3; tier++) {
        const base = p.y - th * (0.2 + tier * 0.22);
        const apex = p.y - th * (0.64 + tier * 0.18);
        const halfW = tw * (0.62 - tier * 0.12);
        ctx.beginPath();
        ctx.moveTo(p.x, apex);
        ctx.lineTo(p.x + halfW, base);
        ctx.lineTo(p.x - halfW, base);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Launch Control Tent to the left of pad (x = -11m)
    const tentPos = worldToScreen(-10.5, 0);
    if (tentPos.x > -140 && tentPos.x < width + 140) {
      const tw = 4.6 * pxPerMeter;
      const th = 2.6 * pxPerMeter;
      // Tent canopy
      ctx.beginPath();
      ctx.moveTo(tentPos.x - tw * 0.5, tentPos.y - th * 0.65);
      ctx.lineTo(tentPos.x, tentPos.y - th);
      ctx.lineTo(tentPos.x + tw * 0.5, tentPos.y - th * 0.65);
      ctx.closePath();
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = Math.max(1.2, 2 * flightFx.camZoom);
      ctx.stroke();

      // Tent stripes & poles
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(tentPos.x - tw * 0.16, tentPos.y - th * 0.65);
      ctx.lineTo(tentPos.x, tentPos.y - th);
      ctx.lineTo(tentPos.x + tw * 0.16, tentPos.y - th * 0.65);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#475569';
      ctx.lineWidth = Math.max(1.2, 2 * flightFx.camZoom);
      ctx.beginPath();
      ctx.moveTo(tentPos.x - tw * 0.44, tentPos.y - th * 0.65);
      ctx.lineTo(tentPos.x - tw * 0.44, tentPos.y);
      ctx.moveTo(tentPos.x + tw * 0.44, tentPos.y - th * 0.65);
      ctx.lineTo(tentPos.x + tw * 0.44, tentPos.y);
      ctx.stroke();

      // Telemetry table & small radio antenna
      ctx.fillStyle = '#334155';
      ctx.fillRect(tentPos.x - tw * 0.28, tentPos.y - th * 0.34, tw * 0.56, th * 0.12);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(tentPos.x + tw * 0.36, tentPos.y - th * 0.7);
      ctx.lineTo(tentPos.x + tw * 0.36, tentPos.y - th * 1.45);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(tentPos.x + tw * 0.36, tentPos.y - th * 1.48, Math.max(2, 2.5 * flightFx.camZoom), 0, Math.PI * 2);
      ctx.fill();
    }

    // Animated Waving Red-White Windsock (x = +7.5m)
    const sockBase = worldToScreen(7.2, 0);
    if (sockBase.x > -100 && sockBase.x < width + 100) {
      const poleH = 4.2 * pxPerMeter;
      const wind = flight.wind ?? 0;
      const windMag = clamp(Math.abs(wind) / 6, 0.12, 1.0);
      const dir = wind >= 0 ? 1 : -1;

      // Pole
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = Math.max(1.6, 2.5 * flightFx.camZoom);
      ctx.beginPath();
      ctx.moveTo(sockBase.x, sockBase.y);
      ctx.lineTo(sockBase.x, sockBase.y - poleH);
      ctx.stroke();

      // Animated segmented windsock cone
      const topX = sockBase.x;
      const topY = sockBase.y - poleH + 2;
      const segCount = 5;
      const segLen = (0.48 + windMag * 0.24) * pxPerMeter;
      const droop = (1 - windMag) * 0.42 * pxPerMeter;

      let prevX = topX;
      let prevY = topY;
      let prevHalf = 0.28 * pxPerMeter;
      for (let i = 0; i < segCount; i++) {
        const wave = Math.sin(flightFx.windPhase * (2.6 + windMag * 4.5) - i * 0.85) * (2.5 + windMag * 4);
        const nextX = prevX + dir * segLen;
        const nextY = prevY + droop * 0.35 + wave * 0.35;
        const nextHalf = prevHalf * 0.82;

        ctx.beginPath();
        ctx.moveTo(prevX, prevY - prevHalf);
        ctx.lineTo(nextX, nextY - nextHalf);
        ctx.lineTo(nextX, nextY + nextHalf);
        ctx.lineTo(prevX, prevY + prevHalf);
        ctx.closePath();
        ctx.fillStyle = i % 2 === 0 ? '#ef4444' : '#f8fafc';
        ctx.fill();

        prevX = nextX;
        prevY = nextY;
        prevHalf = nextHalf;
      }
    }

    // Steel / Wood Launchpad at x = 0, y = 0 + Launch Guide Rod
    const padPos = worldToScreen(0, 0);
    const padW = 5.4 * pxPerMeter;
    const padH = 0.55 * pxPerMeter;

    // Concrete/steel base deck
    ctx.fillStyle = '#334155';
    roundRectPath(ctx, padPos.x - padW * 0.5, padPos.y - padH, padW, padH + 4, 3);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Caution amber stripes on pad edge
    ctx.fillStyle = '#facc15';
    const stripeW = padW * 0.1;
    for (let sx = -padW * 0.42; sx < padW * 0.38; sx += stripeW * 2) {
      ctx.fillRect(padPos.x + sx, padPos.y - padH + 1, stripeW, Math.max(2, padH * 0.35));
    }

    // Blast deflector V-plate
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(padPos.x - padW * 0.18, padPos.y - padH);
    ctx.lineTo(padPos.x, padPos.y - padH * 1.65);
    ctx.lineTo(padPos.x + padW * 0.18, padPos.y - padH);
    ctx.closePath();
    ctx.fill();

    // Vertical stainless steel launch guide rod (~2.5m tall visually)
    const rodX = padPos.x + 0.55 * pxPerMeter;
    const rodTop = worldToScreen(0, 3.6).y;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(1.5, 2.2 * flightFx.camZoom);
    ctx.beginPath();
    ctx.moveTo(rodX, padPos.y - padH);
    ctx.lineTo(rodX, rodTop);
    ctx.stroke();

    // Support tripod strut
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rodX, padPos.y - padH * 2.2);
    ctx.lineTo(padPos.x + padW * 0.34, padPos.y - padH);
    ctx.stroke();

    ctx.restore();
  }

  function emitExhaustParticles(flight, nozzleWorldX, nozzleWorldY, dt) {
    const fuelLeft = flight.fuelLeft ?? 0;
    const countdown = flight.launchCountdown ?? 0;
    const fuelType = flight.fuelType || 'water';
    const angle = flight.angle ?? 0;
    const finished = flight.phase === 'landed' || flight.phase === 'crashed';
    if (finished) return;

    // Direction opposite rocket nose: nose is (sin(angle), cos(angle)), tail exhaust is (-sin(angle), -cos(angle))
    const exDirX = -Math.sin(angle);
    const exDirY = -Math.cos(angle);
    const perpX = Math.cos(angle);
    const perpY = -Math.sin(angle);

    // Pre-ignition pad hiss / spark during launch countdown
    if (flight.phase === 'pad' && countdown > 0 && fuelLeft > 0) {
      if (Math.random() < dt * 28) {
        spawnParticle({
          x: nozzleWorldX + (Math.random() - 0.5) * 0.25,
          y: Math.max(0.05, nozzleWorldY),
          vx: (Math.random() - 0.5) * 3.5,
          vy: 0.8 + Math.random() * 1.4,
          size: 0.22 + Math.random() * 0.22,
          grow: 1.4,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.2,
          kind: fuelType === 'water' ? 'mist' : 'smoke',
          color: fuelType === 'water' ? 'rgba(224, 242, 254, 0.65)' : 'rgba(226, 232, 240, 0.6)',
        });
      }
      return;
    }

    if (fuelLeft <= 0 || flight.phase === 'pad') return;

    const rate = Math.max(1, Math.round(dt * 95));
    const speedScale = clamp((flight.analysis?.totalThrust || 60) / 80, 0.7, 2.2);

    for (let i = 0; i < rate; i++) {
      const spread = (Math.random() - 0.5) * 2;
      if (fuelType === 'water') {
        // Sparkling pressurized water droplets + cool white mist
        const isMist = Math.random() < 0.42;
        const ejSpeed = (10 + Math.random() * 11) * (isMist ? 0.65 : 1.0);
        spawnParticle({
          x: nozzleWorldX + perpX * spread * 0.14,
          y: nozzleWorldY + perpY * spread * 0.14,
          vx: (flight.vx ?? 0) * 0.35 + exDirX * ejSpeed + perpX * spread * 2.8,
          vy: (flight.vy ?? 0) * 0.35 + exDirY * ejSpeed + perpY * spread * 2.8,
          gravity: isMist ? -0.8 : 9.8,
          size: isMist ? 0.32 + Math.random() * 0.3 : 0.11 + Math.random() * 0.11,
          grow: isMist ? 2.4 : -0.05,
          life: 0,
          maxLife: isMist ? 0.5 + Math.random() * 0.35 : 0.45 + Math.random() * 0.3,
          kind: isMist ? 'mist' : 'droplet',
          color: isMist ? '#e0f2fe' : Math.random() < 0.5 ? '#38bdf8' : '#ffffff',
        });
      } else if (fuelType === 'hybrid') {
        // Intense cyan-white supersonic plasma + luminous embers
        const isEmber = Math.random() < 0.36;
        const ejSpeed = (18 + Math.random() * 14) * speedScale;
        spawnParticle({
          x: nozzleWorldX + perpX * spread * 0.12,
          y: nozzleWorldY + perpY * spread * 0.12,
          vx: (flight.vx ?? 0) * 0.25 + exDirX * ejSpeed + perpX * spread * (isEmber ? 3.5 : 1.4),
          vy: (flight.vy ?? 0) * 0.25 + exDirY * ejSpeed + perpY * spread * (isEmber ? 3.5 : 1.4),
          gravity: isEmber ? 4 : -0.4,
          size: isEmber ? 0.13 + Math.random() * 0.1 : 0.3 + Math.random() * 0.28,
          grow: isEmber ? -0.1 : 1.9,
          life: 0,
          maxLife: isEmber ? 0.45 + Math.random() * 0.3 : 0.32 + Math.random() * 0.24,
          kind: isEmber ? 'spark' : 'plasma',
          color: isEmber ? (Math.random() < 0.5 ? '#67e8f9' : '#fef08a') : '#22d3ee',
        });
      } else {
        // Solid rocket fiery orange-yellow flame + billowing warm-gray smoke puffs
        const isSmoke = Math.random() < 0.55;
        const ejSpeed = (isSmoke ? 7 + Math.random() * 7 : 14 + Math.random() * 10) * speedScale;
        spawnParticle({
          x: nozzleWorldX + perpX * spread * 0.16,
          y: nozzleWorldY + perpY * spread * 0.16,
          vx: (flight.vx ?? 0) * 0.25 + exDirX * ejSpeed + perpX * spread * (isSmoke ? 2.6 : 1.4),
          vy: (flight.vy ?? 0) * 0.25 + exDirY * ejSpeed + perpY * spread * (isSmoke ? 2.6 : 1.4),
          gravity: isSmoke ? -0.6 : 0,
          size: isSmoke ? 0.36 + Math.random() * 0.35 : 0.26 + Math.random() * 0.2,
          grow: isSmoke ? 2.9 : -0.4,
          life: 0,
          maxLife: isSmoke ? 0.9 + Math.random() * 0.6 : 0.18 + Math.random() * 0.14,
          kind: isSmoke ? 'smoke' : 'flame',
          color: isSmoke
            ? Math.random() < 0.5
              ? '#cbd5e1'
              : '#94a3b8'
            : Math.random() < 0.45
            ? '#fef08a'
            : '#f97316',
        });
      }
    }
  }

  function emitRecordBurst(flight) {
    const cx = flight.x ?? 0;
    const cy = flight.prevHighScore || flight.y || 10;
    for (let i = 0; i < 42; i++) {
      const ang = (i / 42) * Math.PI * 2 + Math.random() * 0.2;
      const spd = 6 + Math.random() * 14;
      spawnParticle({
        x: cx + (Math.random() - 0.5) * 4,
        y: cy + (Math.random() - 0.5) * 1.2,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd + 3,
        gravity: 6,
        size: 0.18 + Math.random() * 0.18,
        grow: -0.08,
        life: 0,
        maxLife: 0.8 + Math.random() * 0.55,
        kind: 'gold',
        color: i % 2 === 0 ? '#fde047' : '#fbbf24',
      });
    }
  }

  function emitLandingOrCrashBurst(flight) {
    const cx = flight.x ?? 0;
    const safe = flight.safeLanding || flight.phase === 'landed';
    if (safe && flight.phase !== 'crashed') {
      // Soft meadow dust puff + emerald celebration sparkles
      for (let i = 0; i < 22; i++) {
        const dir = Math.random() < 0.5 ? -1 : 1;
        spawnParticle({
          x: cx + (Math.random() - 0.5) * 1.2,
          y: 0.15,
          vx: dir * (1.5 + Math.random() * 4.5),
          vy: 0.8 + Math.random() * 2.5,
          gravity: 3.5,
          size: 0.26 + Math.random() * 0.25,
          grow: 1.6,
          life: 0,
          maxLife: 0.65 + Math.random() * 0.4,
          kind: 'mist',
          color: i < 16 ? '#dcfce7' : '#4ade80',
        });
      }
    } else {
      // Dramatic fiery crash sparks + billowing dark impact smoke
      flightFx.shake = Math.max(flightFx.shake, 16);
      for (let i = 0; i < 48; i++) {
        const ang = Math.random() * Math.PI;
        const isSpark = i < 26;
        const spd = isSpark ? 8 + Math.random() * 18 : 2 + Math.random() * 9;
        spawnParticle({
          x: cx + (Math.random() - 0.5) * 0.8,
          y: 0.25,
          vx: Math.cos(ang) * spd * (Math.random() < 0.5 ? -1 : 1),
          vy: Math.abs(Math.sin(ang)) * spd + 2,
          gravity: isSpark ? 14 : -1.2,
          size: isSpark ? 0.15 + Math.random() * 0.14 : 0.45 + Math.random() * 0.45,
          grow: isSpark ? -0.1 : 3.2,
          life: 0,
          maxLife: isSpark ? 0.55 + Math.random() * 0.45 : 1.0 + Math.random() * 0.7,
          kind: isSpark ? 'spark' : 'smoke',
          color: isSpark
            ? Math.random() < 0.5
              ? '#fde047'
              : '#ef4444'
            : Math.random() < 0.5
            ? '#334155'
            : '#f97316',
        });
      }
    }
  }

  function updateAndDrawParticles(worldToScreen, pxPerMeter, dt, wind) {
    for (let i = flightFx.particles.length - 1; i >= 0; i--) {
      const p = flightFx.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        flightFx.particles.splice(i, 1);
        continue;
      }
      p.vy -= (p.gravity ?? 0) * dt;
      if (p.kind === 'smoke' || p.kind === 'mist') {
        p.vx += (wind * 0.45 - p.vx * 0.9) * dt;
        p.vy *= 1 - 0.8 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y < 0.05 && p.vy < 0) {
        p.y = 0.05;
        p.vy *= -0.35;
        p.vx *= 0.6;
      }
      p.size = Math.max(0.03, p.size + (p.grow ?? 0) * dt);

      const s = worldToScreen(p.x, p.y);
      if (s.x < -80 || s.x > width + 80 || s.y < -80 || s.y > height + 80) continue;

      const alpha = clamp(1 - p.life / p.maxLife, 0, 1);
      const r = Math.max(1.2, p.size * pxPerMeter);

      ctx.save();
      if (p.kind === 'flame' || p.kind === 'plasma' || p.kind === 'spark' || p.kind === 'gold') {
        ctx.globalCompositeOperation = 'lighter';
      }
      ctx.globalAlpha = p.kind === 'smoke' ? alpha * 0.52 : p.kind === 'mist' ? alpha * 0.58 : alpha * 0.92;
      ctx.fillStyle = p.color;

      if (p.kind === 'gold') {
        // Four-point sparkle star
        ctx.translate(s.x, s.y);
        ctx.rotate(p.life * 5);
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.5);
        ctx.lineTo(r * 0.45, -r * 0.45);
        ctx.lineTo(r * 1.5, 0);
        ctx.lineTo(r * 0.45, r * 0.45);
        ctx.lineTo(0, r * 1.5);
        ctx.lineTo(-r * 0.45, r * 0.45);
        ctx.lineTo(-r * 1.5, 0);
        ctx.lineTo(-r * 0.45, -r * 0.45);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawAttachedExhaustCone(ctx2d, nozzleLocalX, nozzleLocalY, rocketScale, flight, nowSec) {
    const fuelLeft = flight.fuelLeft ?? 0;
    const countdown = flight.launchCountdown ?? 0;
    const finished = flight.phase === 'landed' || flight.phase === 'crashed';
    if (finished || fuelLeft <= 0 || countdown > 0 || flight.phase === 'pad') return;

    const fuelType = flight.fuelType || 'water';
    const flicker = 0.88 + 0.24 * Math.sin(nowSec * 58 + Math.cos(nowSec * 31));
    const thrustFactor = clamp((flight.analysis?.totalThrust || 60) / 70, 0.75, 1.9);

    ctx2d.save();
    ctx2d.translate(nozzleLocalX * rocketScale, -nozzleLocalY * rocketScale);

    if (fuelType === 'water') {
      const plumeLen = (26 + 16 * thrustFactor) * rocketScale * flicker;
      const plumeW = 7.5 * rocketScale;
      const grad = ctx2d.createLinearGradient(0, 0, 0, plumeLen);
      grad.addColorStop(0, 'rgba(224, 242, 254, 0.92)');
      grad.addColorStop(0.45, 'rgba(56, 189, 248, 0.55)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx2d.fillStyle = grad;
      ctx2d.beginPath();
      ctx2d.moveTo(-plumeW * 0.45, 0);
      ctx2d.lineTo(plumeW * 0.45, 0);
      ctx2d.lineTo(plumeW * 1.4, plumeLen);
      ctx2d.lineTo(-plumeW * 1.4, plumeLen);
      ctx2d.closePath();
      ctx2d.fill();
    } else if (fuelType === 'hybrid') {
      // Intense cyan-white supersonic shock-diamond plume!
      const plumeLen = (34 + 22 * thrustFactor) * rocketScale * flicker;
      const plumeW = 7.2 * rocketScale;
      ctx2d.globalCompositeOperation = 'lighter';

      const outerGrad = ctx2d.createLinearGradient(0, 0, 0, plumeLen);
      outerGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      outerGrad.addColorStop(0.35, 'rgba(34, 211, 238, 0.82)');
      outerGrad.addColorStop(0.78, 'rgba(59, 130, 246, 0.35)');
      outerGrad.addColorStop(1, 'rgba(59, 130, 246, 0)');
      ctx2d.fillStyle = outerGrad;
      ctx2d.beginPath();
      ctx2d.moveTo(-plumeW * 0.55, 0);
      ctx2d.lineTo(plumeW * 0.55, 0);
      ctx2d.quadraticCurveTo(plumeW * 0.7, plumeLen * 0.55, 0, plumeLen);
      ctx2d.quadraticCurveTo(-plumeW * 0.7, plumeLen * 0.55, -plumeW * 0.55, 0);
      ctx2d.closePath();
      ctx2d.fill();

      // Mach shock diamonds
      for (let d = 0; d < 4; d++) {
        const dy = plumeLen * (0.14 + d * 0.19);
        const dw = plumeW * (0.48 - d * 0.08);
        const dh = plumeLen * 0.075;
        ctx2d.fillStyle = `rgba(224, 242, 254, ${0.9 - d * 0.16})`;
        ctx2d.beginPath();
        ctx2d.moveTo(0, dy - dh);
        ctx2d.lineTo(dw, dy);
        ctx2d.lineTo(0, dy + dh);
        ctx2d.lineTo(-dw, dy);
        ctx2d.closePath();
        ctx2d.fill();
      }
    } else {
      // Solid rocket fiery orange-yellow flame cone
      const plumeLen = (28 + 20 * thrustFactor) * rocketScale * flicker;
      const plumeW = 7.8 * rocketScale;
      ctx2d.globalCompositeOperation = 'lighter';

      const outerGrad = ctx2d.createLinearGradient(0, 0, 0, plumeLen);
      outerGrad.addColorStop(0, 'rgba(254, 240, 138, 0.96)');
      outerGrad.addColorStop(0.4, 'rgba(249, 115, 22, 0.85)');
      outerGrad.addColorStop(0.8, 'rgba(220, 38, 38, 0.45)');
      outerGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx2d.fillStyle = outerGrad;
      ctx2d.beginPath();
      ctx2d.moveTo(-plumeW * 0.55, 0);
      ctx2d.lineTo(plumeW * 0.55, 0);
      ctx2d.quadraticCurveTo(plumeW * 0.9, plumeLen * 0.45, 0, plumeLen);
      ctx2d.quadraticCurveTo(-plumeW * 0.9, plumeLen * 0.45, -plumeW * 0.55, 0);
      ctx2d.closePath();
      ctx2d.fill();

      // Hot white-yellow inner core
      ctx2d.fillStyle = 'rgba(255, 255, 240, 0.92)';
      ctx2d.beginPath();
      ctx2d.moveTo(-plumeW * 0.28, 0);
      ctx2d.lineTo(plumeW * 0.28, 0);
      ctx2d.lineTo(0, plumeLen * 0.52);
      ctx2d.closePath();
      ctx2d.fill();
    }

    ctx2d.restore();
  }

  function drawDeployedParachute(attachScreenX, attachScreenY, flight, pxPerMeter, nowSec) {
    if (!flight.parachuteDeployed) return;
    const progress = clamp(flight.chuteOpenProgress ?? 1, 0, 1);
    if (progress <= 0.01) return;

    const sway =
      Math.sin(nowSec * 2.4) * 0.14 -
      clamp((flight.vx ?? 0) * 0.015, -0.35, 0.35);

    const isRipstop = (flight.analysis?.totalChuteArea ?? 0) >= 0.3;
    const cordLen = (1.6 + (isRipstop ? 2.9 : 2.3) * progress) * pxPerMeter;
    const canopyR = (0.45 + (isRipstop ? 2.55 : 1.95) * progress) * pxPerMeter;
    const canopyH = canopyR * (0.72 + 0.12 * progress);

    ctx.save();
    ctx.translate(attachScreenX, attachScreenY);
    ctx.rotate(sway);

    const rimY = -cordLen;
    // 5 taut shroud lines
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
    ctx.lineWidth = Math.max(1, 1.3 * flightFx.camZoom);
    const shroudCount = 5;
    for (let i = 0; i < shroudCount; i++) {
      const f = i / (shroudCount - 1);
      const rx = lerp(-canopyR, canopyR, f);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(rx, rimY);
      ctx.stroke();
    }

    // Vibrant multi-panel canopy dome
    const panels = 5;
    const colors = isRipstop
      ? ['#dc2626', '#f8fafc', '#ef4444', '#f8fafc', '#dc2626']
      : ['#f97316', '#fff7ed', '#fb923c', '#fff7ed', '#f97316'];
    for (let i = 0; i < panels; i++) {
      const x0 = lerp(-canopyR, canopyR, i / panels);
      const x1 = lerp(-canopyR, canopyR, (i + 1) / panels);
      const a0 = lerp(Math.PI, 0, i / panels);
      const a1 = lerp(Math.PI, 0, (i + 1) / panels);

      ctx.beginPath();
      ctx.moveTo(x0, rimY);
      ctx.ellipse(0, rimY, canopyR, canopyH, 0, a0, a1, false);
      ctx.lineTo(x1, rimY);
      ctx.quadraticCurveTo((x0 + x1) * 0.5, rimY - canopyH * 0.16, x0, rimY);
      ctx.closePath();
      ctx.fillStyle = colors[i % colors.length];
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // Crisp outer rim highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, rimY, canopyR, canopyH, 0, Math.PI, 0, false);
    ctx.stroke();

    ctx.restore();
  }

  function drawSpeedStreaks(flight, nowSec) {
    const speed = Math.hypot(flight.vx ?? 0, flight.vy ?? 0);
    const airDensity = Math.exp(-Math.max(0, flight.y ?? 0) / 5500);
    const intensity = clamp((speed - 35) / 140, 0, 1) * airDensity;
    if (intensity <= 0.03) return;

    const vx = flight.vx ?? 0;
    const vy = flight.vy ?? 0;
    const dirX = -vx / Math.max(1, speed);
    const dirY = vy / Math.max(1, speed); // canvas +y down, so rocket going up (+vy) streams air downward (+dirY)

    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.22 * intensity})`;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 16; i++) {
      const seed = i * 97.3;
      const sx = ((seed * 13.7 + nowSec * dirX * speed * 8) % width + width) % width;
      const sy = ((seed * 29.1 + nowSec * dirY * speed * 8) % height + height) % height;
      const len = (22 + (i % 4) * 14) * intensity;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + dirX * len, sy + dirY * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderFlight(flight, dt = 0.016, time) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0.016, 0.001, 0.05);
    flightFx.clock += safeDt;
    flightFx.windPhase += safeDt;
    const nowSec = flightFx.clock || (typeof time === 'number' ? time * 0.001 : 0);

    if (!flight) {
      drawSkyAtmosphere(0, nowSec);
      return;
    }

    const placedParts = flight.placedParts || [];
    const analysis = flight.analysis || null;
    const bounds = findRocketBounds(placedParts, analysis);
    const comX = Number.isFinite(flight.comX) ? flight.comX : analysis?.comX ?? 0;
    const comY = Number.isFinite(flight.comY)
      ? flight.comY
      : analysis?.comY ?? (bounds.minY + bounds.maxY) * 0.5;

    // Detect one-shot celebratory record burst & landing/crash bursts
    if (
      !flightFx.recordBurstDone &&
      (flight.newHighScoreTriggered ||
        ((flight.prevHighScore ?? 0) > 0 && (flight.y ?? 0) >= flight.prevHighScore))
    ) {
      flightFx.recordBurstDone = true;
      emitRecordBurst(flight);
    }

    const isDone = flight.phase === 'landed' || flight.phase === 'crashed';
    if (!flightFx.impactDone && isDone && flightFx.prevPhase !== 'pad') {
      flightFx.impactDone = true;
      emitLandingOrCrashBurst(flight);
    }
    flightFx.prevPhase = flight.phase;

    // Zero-lag direct tracking on flight.x/y with smooth velocity lead offset
    // so even 500+ m/s Hybrid rockets or 2x/fastForward jumps stay crisply framed!
    const speed = Math.hypot(flight.vx ?? 0, flight.vy ?? 0);
    const targetZoom = clamp(1.04 - speed * 0.0017 - Math.min(flight.y ?? 0, 1200) * 0.00014, 0.66, 1.04);
    const targetLeadX = clamp((flight.vx ?? 0) * 0.045, -5.5, 5.5);
    const targetLeadY = flight.parachuteDeployed
      ? 4.6
      : clamp((flight.vy ?? 0) * 0.035, -3.5, 4.2) + 2.2;

    const leadSmooth = 1 - Math.exp(-safeDt * 4.5);
    flightFx.leadX = lerp(flightFx.leadX, targetLeadX, leadSmooth);
    flightFx.leadY = lerp(flightFx.leadY, targetLeadY, leadSmooth);
    flightFx.camX = (flight.x ?? 0) + flightFx.leadX;
    flightFx.camY = Math.max(5.5, (flight.y ?? 0) + flightFx.leadY);
    flightFx.camZoom = lerp(flightFx.camZoom, targetZoom, 1 - Math.exp(-safeDt * 3.2));

    // Ignition camera shake during motor burn
    const isBurning =
      (flight.fuelLeft ?? 0) > 0 &&
      (flight.launchCountdown ?? 0) <= 0 &&
      flight.phase !== 'pad' &&
      !isDone;
    if (isBurning) {
      const burnShake =
        flight.fuelType === 'water'
          ? 1.8
          : flight.fuelType === 'hybrid'
          ? 4.2
          : 3.4;
      const altFade = clamp(1 - (flight.y ?? 0) / 350, 0.35, 1);
      flightFx.shake = Math.max(flightFx.shake, burnShake * altFade);
    }
    flightFx.shake = Math.max(0, flightFx.shake - safeDt * 24);
    const shakeX = flightFx.shake > 0.1 ? (Math.random() - 0.5) * flightFx.shake : 0;
    const shakeY = flightFx.shake > 0.1 ? (Math.random() - 0.5) * flightFx.shake : 0;

    const basePxPerMeter = clamp(Math.min(width, height) / 30, 16, 26);
    const pxPerMeter = basePxPerMeter * flightFx.camZoom;
    const rocketScale = 1.68 * flightFx.camZoom; // visual px/cm so rocket parts stay crisp in flight

    const screenCenterX = width * 0.5 + shakeX;
    const screenAnchorY = height * 0.6 + shakeY;

    function worldToScreen(wx, wy) {
      return {
        x: screenCenterX + (wx - flightFx.camX) * pxPerMeter,
        y: screenAnchorY - (wy - flightFx.camY) * pxPerMeter,
      };
    }

    // 1. Atmosphere sky gradient, sun, stars, curved space horizon
    drawSkyAtmosphere(flightFx.camY, nowSec);

    // 2. Parallax drifting clouds
    drawClouds(worldToScreen, pxPerMeter, flight.wind ?? 0, nowSec);

    // 3. Altitude dashed markers & golden REKOR line
    drawAltitudeLines(worldToScreen, flight, nowSec);

    // 4. Meadow, hills, launchpad, guide rod, control tent, waving windsock
    drawLaunchMeadow(worldToScreen, pxPerMeter, flight);

    // 5. High-speed airflow streaks & sky pickups (score orbs + turbo boosters)
    drawSpeedStreaks(flight, nowSec);
    drawPickupsAndEffects(flight, worldToScreen, pxPerMeter, safeDt, nowSec);

    // Locate motor nozzle & parachute attachment in rocket local coords
    let motorNozzleX = analysis?.motorOffsetX ?? 0;
    let motorNozzleY = bounds.minY;
    for (const item of placedParts) {
      const p = PARTS_BY_ID[item.partId];
      if (p?.category === 'motor') {
        motorNozzleX = item.x;
        motorNozzleY = item.y - (p.height || 12) * 0.5;
        break;
      }
    }

    // Visual offset so lowest part rests neatly on the launchpad deck at y = 0
    const padDeckWorldOffset = 0.55;
    const bottomToComMeters = ((comY - bounds.minY) * rocketScale) / pxPerMeter;
    const rocketComWorldX = flight.x ?? 0;
    const rocketComWorldY = (flight.y ?? 0) + bottomToComMeters + padDeckWorldOffset;

    // Nozzle world coordinates rotated around CoM
    const angle = flight.angle ?? 0;
    const dxNozM = ((motorNozzleX - comX) * rocketScale) / pxPerMeter;
    const dyNozM = ((motorNozzleY - comY) * rocketScale) / pxPerMeter;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    // In world (+x right, +y up) with clockwise positive angle:
    // wx = dx * cos(a) + dy * sin(a)
    // wy = -dx * sin(a) + dy * cos(a)
    const nozzleWorldX = rocketComWorldX + dxNozM * cosA + dyNozM * sinA;
    const nozzleWorldY = rocketComWorldY - dxNozM * sinA + dyNozM * cosA;

    // Emit & draw particles behind/around rocket
    emitExhaustParticles(flight, nozzleWorldX, nozzleWorldY, safeDt);
    updateAndDrawParticles(worldToScreen, pxPerMeter, safeDt, flight.wind ?? 0);

    // 6. Parachute canopy (connected to rocket nose/upper body)
    const noseOffsetM = ((bounds.maxY - comY) * rocketScale) / pxPerMeter;
    const noseWorldX = rocketComWorldX + noseOffsetM * sinA;
    const noseWorldY = rocketComWorldY + noseOffsetM * cosA;
    const noseScreen = worldToScreen(noseWorldX, noseWorldY);
    if (flight.parachuteDeployed && flight.phase !== 'crashed') {
      drawDeployedParachute(noseScreen.x, noseScreen.y, flight, pxPerMeter, nowSec);
    }

    // 7. Player's assembled rocket rotated around CoM
    const rocketScreen = worldToScreen(rocketComWorldX, rocketComWorldY);
    const fuelMax = Math.max(0.001, flight.fuelMax ?? 1);
    const fuelRatio = clamp((flight.fuelLeft ?? 0) / fuelMax, 0, 1);

    ctx.save();
    ctx.translate(rocketScreen.x, rocketScreen.y);
    ctx.rotate(angle);
    // Translate so (comX, comY) is at the rotation pivot (0, 0)
    ctx.translate(-comX * rocketScale, comY * rocketScale);

    // Attached fiery/water/hybrid exhaust flame cone right at the nozzle
    drawAttachedExhaustCone(ctx, motorNozzleX, motorNozzleY, rocketScale, flight, nowSec);

    // Glowing cyan-gold turbo boost trail when boostFlashTimer > 0
    const boostFlash = clamp(flight.boostFlashTimer ?? 0, 0, 1);
    if (boostFlash > 0.01 && !isDone) {
      ctx.save();
      ctx.translate(motorNozzleX * rocketScale, -motorNozzleY * rocketScale);
      ctx.globalCompositeOperation = 'lighter';
      const trailLen = (48 + 38 * boostFlash) * rocketScale;
      const trailW = 13 * rocketScale * (0.65 + 0.35 * boostFlash);
      const tGrad = ctx.createLinearGradient(0, 0, 0, trailLen);
      tGrad.addColorStop(0, `rgba(254, 240, 138, ${0.95 * boostFlash})`);
      tGrad.addColorStop(0.32, `rgba(34, 211, 238, ${0.88 * boostFlash})`);
      tGrad.addColorStop(0.75, `rgba(56, 189, 248, ${0.35 * boostFlash})`);
      tGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = tGrad;
      ctx.beginPath();
      ctx.moveTo(-trailW * 0.5, 0);
      ctx.lineTo(trailW * 0.5, 0);
      ctx.quadraticCurveTo(trailW * 0.9, trailLen * 0.45, 0, trailLen);
      ctx.quadraticCurveTo(-trailW * 0.9, trailLen * 0.45, -trailW * 0.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Slight scorch/tilt tint if crashed
    if (flight.phase === 'crashed') {
      ctx.filter = 'brightness(0.75) contrast(1.1)';
    }

    drawRocketAssembly(ctx, placedParts, rocketScale, {
      time: nowSec,
      fuelRatio,
      inFlight: true,
      servoActive: Boolean(flight.servoActive),
      servoDeflection: flight.servoDeflection ?? 0,
      hideParachutePack: Boolean(flight.parachuteDeployed),
    });

    // Subtle cyan active-servo aura around rocket when steering
    if (flight.servoActive && !isDone) {
      const pulse = 0.55 + 0.45 * Math.sin(nowSec * 14);
      ctx.strokeStyle = `rgba(34, 211, 238, ${0.32 * pulse})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(comX * rocketScale, -comY * rocketScale, 26 * rocketScale, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Initial sizing
  resize();

  return {
    resize,
    builderScreenToLocal,
    builderLocalToScreen,
    hitTestBuilderPart,
    renderBuilder,
    resetFlightEffects,
    spawnPickupEffect,
    renderFlight,
  };
}
