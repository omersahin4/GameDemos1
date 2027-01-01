// Bright, glossy pastel 3D mobile renderer for "Renkli Üçlü Taşlar" (Triple Tile Match)
import { TILE_TYPES } from './levels.js';
import { TRAY_CAPACITY } from './engine.js';

const FALLBACK_TILE_TYPE = {
  id: 0,
  key: 'star',
  name: 'Yıldız',
  bg: '#FFF4D4',
  accent: '#FFB21A',
};

const CONFETTI_COLORS = [
  '#FF6B9D',
  '#FFB347',
  '#FFE066',
  '#5EE6A8',
  '#6BCBFF',
  '#B695FF',
  '#FF8FA3',
  '#7CE8FF',
];

const GOLD_CONFETTI_COLORS = [
  '#FFE875',
  '#FFD038',
  '#FFB81C',
  '#FFF3B0',
  '#FF8AB8',
  '#7BE3FF',
  '#C9A4FF',
  '#FFAA5B',
];

const FIREWORK_PALETTES = [
  ['#FFE875', '#FFD038', '#FFF8CC', '#FFA800'], // 24K Gold
  ['#FF75A8', '#FFB3D9', '#FFE875', '#FFFFFF'], // Rose & Gold
  ['#7CE8FF', '#C4F5FF', '#FFE066', '#FFFFFF'], // Sky Pastel & Gold
  ['#C49BFF', '#F5C4FF', '#FFD859', '#FFFFFF'], // Lavender & Gold
  ['#73F2B0', '#FFE066', '#FF99C8', '#FFFFFF'], // Mint Pastel Jubilee
];

const ICE_SHARD_COLORS = [
  '#FFFFFF',
  '#DDF8FF',
  '#9EEBFF',
  '#5AD4FF',
  '#C2F3FF',
];

const BOKEH_COLORS = [
  'rgba(255, 255, 255, 0.52)',
  'rgba(255, 214, 232, 0.40)',
  'rgba(205, 245, 232, 0.42)',
  'rgba(205, 234, 255, 0.42)',
  'rgba(255, 239, 198, 0.42)',
  'rgba(229, 214, 255, 0.38)',
];

function getTileInfo(typeId) {
  if (Array.isArray(TILE_TYPES) && TILE_TYPES[typeId]) {
    return TILE_TYPES[typeId];
  }
  return FALLBACK_TILE_TYPE;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function hexToRgb(hex) {
  if (typeof hex !== 'string' || !hex.startsWith('#')) {
    return { r: 255, g: 178, b: 26 };
  }
  const clean = hex.slice(1);
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 255, g: 178, b: 26 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbaFromHex(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function mixHex(hexA, hexB, ratio) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const r = Math.round(lerp(a.r, b.r, ratio));
  const g = Math.round(lerp(a.g, b.g, ratio));
  const bl = Math.round(lerp(a.b, b.b, ratio));
  return `rgb(${r}, ${g}, ${bl})`;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawFourPointStar(ctx, cx, cy, outerR, innerR) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const rad = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(angle) * rad;
    const py = cy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawFivePointStar(ctx, cx, cy, outerR, innerR) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(angle) * rad;
    const py = cy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawHeartPath(ctx, cx, cy, size) {
  const s = size;
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.28);
  ctx.bezierCurveTo(cx + s * 0.24, cy - s * 0.88, cx + s * 1.02, cy - s * 0.58, cx + s * 0.86, cy + s * 0.04);
  ctx.bezierCurveTo(cx + s * 0.72, cy + s * 0.48, cx + s * 0.26, cy + s * 0.74, cx, cy + s * 0.94);
  ctx.bezierCurveTo(cx - s * 0.26, cy + s * 0.74, cx - s * 0.72, cy + s * 0.48, cx - s * 0.86, cy + s * 0.04);
  ctx.bezierCurveTo(cx - s * 1.02, cy - s * 0.58, cx - s * 0.24, cy - s * 0.88, cx, cy - s * 0.28);
  ctx.closePath();
}

function drawIceShardPath(ctx, size) {
  ctx.beginPath();
  ctx.moveTo(0, -size * 1.25);
  ctx.lineTo(size * 0.58, -size * 0.15);
  ctx.lineTo(size * 0.18, size * 1.15);
  ctx.lineTo(-size * 0.54, size * 0.28);
  ctx.lineTo(-size * 0.42, -size * 0.52);
  ctx.closePath();
}

// =============================================================================
// 12 CUSTOM VECTOR TILE ICONS (drawn in normalized [-1..1] space scaled by r)
// =============================================================================

function drawStrawberryIcon(ctx, r) {
  // Leafy green cap behind/top
  ctx.save();
  // Cute stem
  ctx.strokeStyle = '#2B8A3E';
  ctx.lineWidth = r * 0.13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.58);
  ctx.quadraticCurveTo(r * 0.08, -r * 0.85, r * 0.16, -r * 0.88);
  ctx.stroke();

  // Berry body
  const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.22, r * 0.08, 0, r * 0.1, r * 0.95);
  grad.addColorStop(0, '#FF7597');
  grad.addColorStop(0.45, '#FF3864');
  grad.addColorStop(1, '#D61C4E');

  ctx.beginPath();
  ctx.moveTo(0, -r * 0.52);
  ctx.bezierCurveTo(r * 0.72, -r * 0.54, r * 0.86, r * 0.08, r * 0.36, r * 0.68);
  ctx.quadraticCurveTo(0, r * 0.98, -r * 0.36, r * 0.68);
  ctx.bezierCurveTo(-r * 0.86, r * 0.08, -r * 0.72, -r * 0.54, 0, -r * 0.52);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = r * 0.085;
  ctx.strokeStyle = '#9E143B';
  ctx.stroke();

  // Seeds
  const seeds = [
    [-0.32, -0.14], [0.0, -0.18], [0.32, -0.14],
    [-0.36, 0.18], [-0.12, 0.14], [0.14, 0.14], [0.36, 0.18],
    [-0.18, 0.48], [0.16, 0.48], [0.0, 0.66],
  ];
  ctx.fillStyle = '#FFE899';
  for (const [sx, sy] of seeds) {
    ctx.beginPath();
    ctx.ellipse(sx * r, sy * r, r * 0.052, r * 0.082, sx * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy shine on left cheek
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.34, -r * 0.14, r * 0.11, r * 0.24, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Leafy crown
  const leafGrad = ctx.createLinearGradient(0, -r * 0.75, 0, -r * 0.26);
  leafGrad.addColorStop(0, '#63E683');
  leafGrad.addColorStop(1, '#269E47');
  ctx.fillStyle = leafGrad;
  ctx.strokeStyle = '#1B6E33';
  ctx.lineWidth = r * 0.065;
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(0, -r * 0.62);
  ctx.quadraticCurveTo(r * 0.28, -r * 0.72, r * 0.56, -r * 0.48);
  ctx.quadraticCurveTo(r * 0.32, -r * 0.36, r * 0.24, -r * 0.32);
  ctx.quadraticCurveTo(r * 0.12, -r * 0.2, 0, -r * 0.36);
  ctx.quadraticCurveTo(-r * 0.12, -r * 0.2, -r * 0.24, -r * 0.32);
  ctx.quadraticCurveTo(-r * 0.32, -r * 0.36, -r * 0.56, -r * 0.48);
  ctx.quadraticCurveTo(-r * 0.28, -r * 0.72, 0, -r * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawOrangeIcon(ctx, r) {
  ctx.save();
  // Outer orange rind
  const rindGrad = ctx.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.1, 0, 0, r * 0.92);
  rindGrad.addColorStop(0, '#FFB347');
  rindGrad.addColorStop(0.65, '#FF8019');
  rindGrad.addColorStop(1, '#E25E00');

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
  ctx.fillStyle = rindGrad;
  ctx.fill();
  ctx.lineWidth = r * 0.085;
  ctx.strokeStyle = '#B84A00';
  ctx.stroke();

  // Cream pith ring
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.70, 0, Math.PI * 2);
  ctx.fillStyle = '#FFF5DF';
  ctx.fill();

  // 6 juicy citrus segments
  const segCount = 6;
  const segGrad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 0.65);
  segGrad.addColorStop(0, '#FFC65C');
  segGrad.addColorStop(0.7, '#FF9326');
  segGrad.addColorStop(1, '#F27405');

  for (let i = 0; i < segCount; i++) {
    const a0 = (i * Math.PI * 2) / segCount + 0.11;
    const a1 = ((i + 1) * Math.PI * 2) / segCount - 0.11;
    ctx.beginPath();
    ctx.moveTo(Math.cos((a0 + a1) * 0.5) * r * 0.1, Math.sin((a0 + a1) * 0.5) * r * 0.1);
    ctx.arc(0, 0, r * 0.60, a0, a1);
    ctx.closePath();
    ctx.fillStyle = segGrad;
    ctx.fill();
  }

  // Center pith dot
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.11, 0, Math.PI * 2);
  ctx.fillStyle = '#FFF7E6';
  ctx.fill();

  // Glossy shine arc
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.lineWidth = r * 0.11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, -Math.PI * 0.82, -Math.PI * 0.35);
  ctx.stroke();
  ctx.restore();
}

function drawWatermelonIcon(ctx, r) {
  ctx.save();
  ctx.translate(0, r * 0.08);
  const startA = 0.08 * Math.PI;
  const endA = 0.92 * Math.PI;

  // Outer green rind wedge
  const rindGrad = ctx.createLinearGradient(-r * 0.85, 0, r * 0.85, r * 0.7);
  rindGrad.addColorStop(0, '#37C978');
  rindGrad.addColorStop(1, '#1A914E');

  ctx.beginPath();
  ctx.moveTo(0, -r * 0.68);
  ctx.arc(0, -r * 0.14, r * 0.90, startA, endA);
  ctx.closePath();
  ctx.fillStyle = rindGrad;
  ctx.fill();
  ctx.lineWidth = r * 0.085;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#136B39';
  ctx.stroke();

  // Pale mint inner rind
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.62);
  ctx.arc(0, -r * 0.14, r * 0.77, startA + 0.03, endA - 0.03);
  ctx.closePath();
  ctx.fillStyle = '#E4FAEC';
  ctx.fill();

  // Juicy coral-red flesh
  const fleshGrad = ctx.createRadialGradient(-r * 0.15, -r * 0.2, r * 0.08, 0, r * 0.15, r * 0.8);
  fleshGrad.addColorStop(0, '#FF7B95');
  fleshGrad.addColorStop(0.55, '#FF4769');
  fleshGrad.addColorStop(1, '#DC244C');

  ctx.beginPath();
  ctx.moveTo(0, -r * 0.58);
  ctx.arc(0, -r * 0.14, r * 0.68, startA + 0.06, endA - 0.06);
  ctx.closePath();
  ctx.fillStyle = fleshGrad;
  ctx.fill();

  // Seeds
  const seeds = [
    [-0.28, 0.12, -0.35],
    [0.0, 0.02, 0],
    [0.28, 0.12, 0.35],
    [-0.15, 0.34, -0.18],
    [0.15, 0.34, 0.18],
  ];
  ctx.fillStyle = '#3B1E28';
  for (const [sx, sy, rot] of seeds) {
    ctx.beginPath();
    ctx.ellipse(sx * r, sy * r, r * 0.055, r * 0.095, rot, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy wedge highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.22, -r * 0.14, r * 0.09, r * 0.22, 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBlueberryIcon(ctx, r) {
  ctx.save();
  // Two crisp mint leaves peeking at top
  const drawLeaf = (angle, tx, ty) => {
    ctx.save();
    ctx.translate(tx * r, ty * r);
    ctx.rotate(angle);
    const lg = ctx.createLinearGradient(-r * 0.3, 0, r * 0.3, 0);
    lg.addColorStop(0, '#6CE89D');
    lg.addColorStop(1, '#26A665');
    ctx.fillStyle = lg;
    ctx.strokeStyle = '#187043';
    ctx.lineWidth = r * 0.065;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(r * 0.26, -r * 0.34, r * 0.56, -r * 0.06);
    ctx.quadraticCurveTo(r * 0.26, r * 0.22, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  drawLeaf(-0.55, -0.05, -0.34);
  drawLeaf(-2.55, 0.05, -0.34);

  const drawBerry = (bx, by, br) => {
    const bg = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.3, br * 0.1, bx, by, br);
    bg.addColorStop(0, '#85AEFF');
    bg.addColorStop(0.45, '#4A74F5');
    bg.addColorStop(1, '#2742A8');
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = r * 0.075;
    ctx.strokeStyle = '#1C2F7D';
    ctx.stroke();

    // Scalloped little crown dimple
    ctx.fillStyle = '#1F358C';
    ctx.beginPath();
    ctx.arc(bx + br * 0.08, by - br * 0.52, br * 0.18, 0, Math.PI * 2);
    ctx.fill();

    // Bright glossy shine dot
    ctx.fillStyle = 'rgba(255, 255, 255, 0.70)';
    ctx.beginPath();
    ctx.ellipse(bx - br * 0.34, by - br * 0.24, br * 0.16, br * 0.26, -0.45, 0, Math.PI * 2);
    ctx.fill();
  };

  // Back-left and back-right berries, then plump front berry
  drawBerry(-r * 0.34, -r * 0.02, r * 0.42);
  drawBerry(r * 0.34, -r * 0.02, r * 0.42);
  drawBerry(0, r * 0.28, r * 0.48);
  ctx.restore();
}

function drawKiwiIcon(ctx, r) {
  ctx.save();
  // Warm thin fuzzy brown peel
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
  ctx.fillStyle = '#B08452';
  ctx.fill();
  ctx.lineWidth = r * 0.075;
  ctx.strokeStyle = '#7A5630';
  ctx.stroke();

  // Vivid emerald-lime flesh
  const fleshGrad = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 0.76);
  fleshGrad.addColorStop(0, '#B8F255');
  fleshGrad.addColorStop(0.55, '#7AD92B');
  fleshGrad.addColorStop(1, '#47A814');
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
  ctx.fillStyle = fleshGrad;
  ctx.fill();

  // Pale cream-green starburst core
  ctx.fillStyle = '#EEFAD1';
  ctx.beginPath();
  const rays = 12;
  for (let i = 0; i < rays * 2; i++) {
    const ang = (i * Math.PI) / rays;
    const rad = i % 2 === 0 ? r * 0.42 : r * 0.24;
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Ring of tiny dark seeds
  ctx.fillStyle = '#2B2B2B';
  const seedCount = 10;
  for (let i = 0; i < seedCount; i++) {
    const ang = (i * Math.PI * 2) / seedCount;
    const sx = Math.cos(ang) * r * 0.44;
    const sy = Math.sin(ang) * r * 0.44;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 0.04, r * 0.07, ang + Math.PI / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy shine
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.56)';
  ctx.lineWidth = r * 0.10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.56, -Math.PI * 0.85, -Math.PI * 0.40);
  ctx.stroke();
  ctx.restore();
}

function drawLemonIcon(ctx, r) {
  ctx.save();
  ctx.rotate(-0.32);

  // Fresh green leaf tucked on top-right
  ctx.save();
  ctx.translate(r * 0.22, -r * 0.42);
  ctx.rotate(-0.35);
  const lg = ctx.createLinearGradient(0, -r * 0.2, r * 0.5, r * 0.1);
  lg.addColorStop(0, '#6CE88D');
  lg.addColorStop(1, '#26A84C');
  ctx.fillStyle = lg;
  ctx.strokeStyle = '#187534';
  ctx.lineWidth = r * 0.065;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(r * 0.28, -r * 0.34, r * 0.58, -r * 0.04);
  ctx.quadraticCurveTo(r * 0.28, r * 0.24, 0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Sunny plump lemon body with pointed tips
  const bodyGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.1, 0, r * 0.1, r * 0.95);
  bodyGrad.addColorStop(0, '#FFF68F');
  bodyGrad.addColorStop(0.5, '#FFE033');
  bodyGrad.addColorStop(1, '#F0B200');

  ctx.beginPath();
  ctx.moveTo(-r * 0.88, 0);
  ctx.bezierCurveTo(-r * 0.72, -r * 0.12, -r * 0.54, -r * 0.58, 0, -r * 0.58);
  ctx.bezierCurveTo(r * 0.54, -r * 0.58, r * 0.72, -r * 0.12, r * 0.88, 0);
  ctx.bezierCurveTo(r * 0.72, r * 0.12, r * 0.54, r * 0.58, 0, r * 0.58);
  ctx.bezierCurveTo(-r * 0.54, r * 0.58, -r * 0.72, r * 0.12, -r * 0.88, 0);
  ctx.closePath();
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.lineWidth = r * 0.085;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#B88100';
  ctx.stroke();

  // Subtle citrus pores on bottom half
  ctx.fillStyle = 'rgba(184, 129, 0, 0.30)';
  const pores = [[-0.25, 0.25], [0.02, 0.34], [0.28, 0.24], [0.14, 0.16], [-0.08, 0.18]];
  for (const [px, py] of pores) {
    ctx.beginPath();
    ctx.arc(px * r, py * r, r * 0.04, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy curved highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.16, -r * 0.26, r * 0.34, r * 0.11, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDonutIcon(ctx, r) {
  ctx.save();
  // Golden baked pastry base ring
  const doughGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.2, 0, 0, r * 0.88);
  doughGrad.addColorStop(0, '#FFD89C');
  doughGrad.addColorStop(0.65, '#F0B262');
  doughGrad.addColorStop(1, '#CC8433');

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.83, 0, Math.PI * 2);
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2, true);
  ctx.fillStyle = doughGrad;
  ctx.fill();
  ctx.lineWidth = r * 0.08;
  ctx.strokeStyle = '#995C1F';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.83, 0, Math.PI * 2);
  ctx.stroke();

  // Wavy glossy pink frosting
  const frostGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.32, r * 0.1, 0, 0, r * 0.82);
  frostGrad.addColorStop(0, '#FFA3DF');
  frostGrad.addColorStop(0.55, '#FF63BC');
  frostGrad.addColorStop(1, '#E03B9B');

  ctx.beginPath();
  const waves = 8;
  for (let i = 0; i <= waves * 8; i++) {
    const ang = (i / (waves * 8)) * Math.PI * 2;
    const rad = r * (0.68 + 0.09 * Math.sin(ang * waves + 0.5));
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.moveTo(r * 0.29, 0);
  ctx.arc(0, 0, r * 0.29, 0, Math.PI * 2, true);
  ctx.fillStyle = frostGrad;
  ctx.fill('evenodd');

  // Center hole crisp outline
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.strokeStyle = '#995C1F';
  ctx.lineWidth = r * 0.07;
  ctx.stroke();

  // Glossy icing highlight arc
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = r * 0.09;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.52, -Math.PI * 0.84, -Math.PI * 0.38);
  ctx.stroke();

  // Colorful candy sprinkles
  const sprinkles = [
    [-0.44, -0.22, 0.5, '#FFF066'],
    [0.05, -0.52, -0.3, '#6CE8FF'],
    [0.46, -0.18, 0.9, '#73F2A8'],
    [0.42, 0.32, -0.7, '#FFFFFF'],
    [-0.08, 0.52, 0.2, '#FFE066'],
    [-0.48, 0.24, -0.6, '#8CE8FF'],
  ];
  ctx.lineWidth = r * 0.085;
  ctx.lineCap = 'round';
  for (const [sx, sy, rot, col] of sprinkles) {
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.moveTo(sx * r - Math.cos(rot) * r * 0.08, sy * r - Math.sin(rot) * r * 0.08);
    ctx.lineTo(sx * r + Math.cos(rot) * r * 0.08, sy * r + Math.sin(rot) * r * 0.08);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStarIcon(ctx, r) {
  ctx.save();
  // Plump rounded 5-point candy star
  const starGrad = ctx.createRadialGradient(-r * 0.22, -r * 0.28, r * 0.1, 0, r * 0.1, r * 0.95);
  starGrad.addColorStop(0, '#FFF6A3');
  starGrad.addColorStop(0.45, '#FFD038');
  starGrad.addColorStop(1, '#F59300');

  const points = 5;
  const outer = r * 0.88;
  const inner = r * 0.44;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const ang = (i * Math.PI) / points - Math.PI / 2;
    const rad = i % 2 === 0 ? outer : inner;
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad + r * 0.06;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = r * 0.14;
  ctx.strokeStyle = '#C46D00';
  ctx.stroke();
  ctx.fillStyle = starGrad;
  ctx.fill();

  // Inner warm golden bevel
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const ang = (i * Math.PI) / points - Math.PI / 2;
    const rad = i % 2 === 0 ? outer * 0.62 : inner * 0.62;
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad + r * 0.06;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 250, 210, 0.45)';
  ctx.fill();

  // Glossy shine dot near top point
  ctx.fillStyle = 'rgba(255, 255, 255, 0.80)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.16, -r * 0.26, r * 0.09, r * 0.17, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGemIcon(ctx, r) {
  ctx.save();
  // Faceted sparkling aqua crystal diamond
  const topY = -r * 0.64;
  const midY = -r * 0.16;
  const botY = r * 0.80;

  // Main base fill
  const baseGrad = ctx.createLinearGradient(0, topY, 0, botY);
  baseGrad.addColorStop(0, '#B5F8FF');
  baseGrad.addColorStop(0.42, '#22C8F2');
  baseGrad.addColorStop(1, '#0C7BC4');

  ctx.beginPath();
  ctx.moveTo(-r * 0.50, topY);
  ctx.lineTo(r * 0.50, topY);
  ctx.lineTo(r * 0.86, midY);
  ctx.lineTo(0, botY);
  ctx.lineTo(-r * 0.86, midY);
  ctx.closePath();
  ctx.fillStyle = baseGrad;
  ctx.fill();

  // Upper-left bright facet
  ctx.beginPath();
  ctx.moveTo(-r * 0.50, topY);
  ctx.lineTo(-r * 0.28, midY);
  ctx.lineTo(-r * 0.86, midY);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.50)';
  ctx.fill();

  // Crown table facet
  ctx.beginPath();
  ctx.moveTo(-r * 0.50, topY);
  ctx.lineTo(r * 0.50, topY);
  ctx.lineTo(r * 0.28, midY);
  ctx.lineTo(-r * 0.28, midY);
  ctx.closePath();
  ctx.fillStyle = 'rgba(225, 252, 255, 0.68)';
  ctx.fill();

  // Lower-right shadow facet
  ctx.beginPath();
  ctx.moveTo(r * 0.28, midY);
  ctx.lineTo(r * 0.86, midY);
  ctx.lineTo(0, botY);
  ctx.closePath();
  ctx.fillStyle = 'rgba(8, 86, 152, 0.36)';
  ctx.fill();

  // Center pavilion highlight
  ctx.beginPath();
  ctx.moveTo(-r * 0.28, midY);
  ctx.lineTo(r * 0.28, midY);
  ctx.lineTo(0, botY);
  ctx.closePath();
  ctx.fillStyle = 'rgba(130, 240, 255, 0.36)';
  ctx.fill();

  // Crisp facet divider lines & outer outline
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = r * 0.045;
  ctx.beginPath();
  ctx.moveTo(-r * 0.86, midY);
  ctx.lineTo(r * 0.86, midY);
  ctx.moveTo(-r * 0.50, topY);
  ctx.lineTo(-r * 0.28, midY);
  ctx.lineTo(0, botY);
  ctx.moveTo(r * 0.50, topY);
  ctx.lineTo(r * 0.28, midY);
  ctx.lineTo(0, botY);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-r * 0.50, topY);
  ctx.lineTo(r * 0.50, topY);
  ctx.lineTo(r * 0.86, midY);
  ctx.lineTo(0, botY);
  ctx.lineTo(-r * 0.86, midY);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = r * 0.085;
  ctx.strokeStyle = '#095A96';
  ctx.stroke();

  // Sparkling star gleam
  ctx.fillStyle = '#FFFFFF';
  drawFourPointStar(ctx, -r * 0.34, topY + r * 0.22, r * 0.22, r * 0.06);
  ctx.fill();
  ctx.restore();
}

function drawSakuraIcon(ctx, r) {
  ctx.save();
  // 5 soft notched pink cherry-blossom petals
  const petals = 5;
  for (let i = 0; i < petals; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / petals - Math.PI / 2);

    const pg = ctx.createRadialGradient(r * 0.22, 0, r * 0.04, r * 0.45, 0, r * 0.52);
    pg.addColorStop(0, '#FF7EB6');
    pg.addColorStop(0.5, '#FFB3D5');
    pg.addColorStop(1, '#FFE6F2');

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(r * 0.22, -r * 0.44, r * 0.72, -r * 0.42, r * 0.84, -r * 0.10);
    ctx.lineTo(r * 0.68, 0); // cute sakura petal notch
    ctx.lineTo(r * 0.84, r * 0.10);
    ctx.bezierCurveTo(r * 0.72, r * 0.42, r * 0.22, r * 0.44, 0, 0);
    ctx.closePath();
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.lineWidth = r * 0.068;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#D64886';
    ctx.stroke();
    ctx.restore();
  }

  // Sunny golden center + delicate stamen dots
  const cg = ctx.createRadialGradient(-r * 0.05, -r * 0.05, r * 0.02, 0, 0, r * 0.24);
  cg.addColorStop(0, '#FFF49E');
  cg.addColorStop(1, '#FFB82E');
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = cg;
  ctx.fill();
  ctx.lineWidth = r * 0.055;
  ctx.strokeStyle = '#D97B00';
  ctx.stroke();

  ctx.fillStyle = '#FF5C8D';
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.27, Math.sin(a) * r * 0.27, r * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCloverIcon(ctx, r) {
  ctx.save();
  // Cute curved emerald stem at bottom
  ctx.strokeStyle = '#18804A';
  ctx.lineWidth = r * 0.12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, r * 0.12);
  ctx.quadraticCurveTo(r * 0.10, r * 0.62, r * 0.36, r * 0.84);
  ctx.stroke();

  // 4 plump heart-shaped emerald-mint leaves
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);

    const lg = ctx.createRadialGradient(r * 0.34, -r * 0.08, r * 0.05, r * 0.42, 0, r * 0.48);
    lg.addColorStop(0, '#78F5AE');
    lg.addColorStop(0.55, '#29C972');
    lg.addColorStop(1, '#169650');

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(r * 0.14, -r * 0.48, r * 0.72, -r * 0.48, r * 0.78, -r * 0.10);
    ctx.quadraticCurveTo(r * 0.64, 0, r * 0.78, r * 0.10);
    ctx.bezierCurveTo(r * 0.72, r * 0.48, r * 0.14, r * 0.48, 0, 0);
    ctx.closePath();
    ctx.fillStyle = lg;
    ctx.fill();
    ctx.lineWidth = r * 0.072;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#126B3B';
    ctx.stroke();

    // Inner bright vein highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = r * 0.045;
    ctx.beginPath();
    ctx.moveTo(r * 0.14, 0);
    ctx.lineTo(r * 0.48, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Center jewel dot
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.10, 0, Math.PI * 2);
  ctx.fillStyle = '#B8FFD6';
  ctx.fill();
  ctx.restore();
}

function drawHeartIcon(ctx, r) {
  ctx.save();
  // Glossy plump lavender-violet candy heart
  const hg = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.08, 0, r * 0.1, r * 0.98);
  hg.addColorStop(0, '#E2C2FF');
  hg.addColorStop(0.42, '#A76BFF');
  hg.addColorStop(1, '#6C32D6');

  ctx.beginPath();
  ctx.moveTo(0, -r * 0.34);
  ctx.bezierCurveTo(r * 0.22, -r * 0.84, r * 0.94, -r * 0.66, r * 0.84, -r * 0.04);
  ctx.bezierCurveTo(r * 0.76, r * 0.40, r * 0.28, r * 0.66, 0, r * 0.84);
  ctx.bezierCurveTo(-r * 0.28, r * 0.66, -r * 0.76, r * 0.40, -r * 0.84, -r * 0.04);
  ctx.bezierCurveTo(-r * 0.94, -r * 0.66, -r * 0.22, -r * 0.84, 0, -r * 0.34);
  ctx.closePath();
  ctx.fillStyle = hg;
  ctx.fill();
  ctx.lineWidth = r * 0.085;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#4B1EA3';
  ctx.stroke();

  // Soft glossy candy bean highlight on left lobe
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.38, -r * 0.24, r * 0.13, r * 0.24, 0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.beginPath();
  ctx.arc(-r * 0.50, r * 0.04, r * 0.065, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const ICON_DRAWERS = {
  strawberry: drawStrawberryIcon,
  orange: drawOrangeIcon,
  watermelon: drawWatermelonIcon,
  blueberry: drawBlueberryIcon,
  kiwi: drawKiwiIcon,
  lemon: drawLemonIcon,
  donut: drawDonutIcon,
  star: drawStarIcon,
  gem: drawGemIcon,
  sakura: drawSakuraIcon,
  clover: drawCloverIcon,
  heart: drawHeartIcon,
};

const ICON_BY_INDEX = [
  drawStrawberryIcon,
  drawOrangeIcon,
  drawWatermelonIcon,
  drawBlueberryIcon,
  drawKiwiIcon,
  drawLemonIcon,
  drawDonutIcon,
  drawStarIcon,
  drawGemIcon,
  drawSakuraIcon,
  drawCloverIcon,
  drawHeartIcon,
];

function drawTileIcon(ctx, tileType, cx, cy, iconRadius) {
  const info = getTileInfo(tileType);
  const drawer = ICON_DRAWERS[info.key] || ICON_BY_INDEX[tileType % ICON_BY_INDEX.length] || drawStarIcon;
  ctx.save();
  ctx.translate(cx, cy);
  drawer(ctx, iconRadius);
  ctx.restore();
}

// =============================================================================
// MAIN RENDERER FACTORY
// =============================================================================

export function createTileRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let viewW = 1280;
  let viewH = 720;
  let dpr = 1;
  let topOverlayInset = 80;
  let bottomOverlayInset = 82;

  let hoveredTileId = null;
  let lastLevelId = null;
  let lastStatus = null;
  let lastMoves = 0;

  // Per-tile smooth visual state maps
  const hoverLiftMap = new Map(); // tileId -> 0..1
  const trayVisualMap = new Map(); // tileId -> { x, y, pop }
  const boardScreenCache = new Map(); // tileId -> { x, y, w, h, cx, cy, depth, layer }
  const undoPopMap = new Map(); // tileId -> 0..1 pop-in when returned to board
  const flipAnimMap = new Map(); // tileId -> { age, duration, sparkled }
  const prevFaceDownMap = new Map(); // tileId -> boolean (auto-detect true -> false flips)
  const iceShakeMap = new Map(); // tileId -> 0..1 chilled crack vibration
  let prevTrayIds = new Set();

  // Active animations & effects
  const flights = [];
  const particles = [];
  const rings = [];
  const sunbursts = [];
  const floatingTexts = [];
  const confetti = [];
  const fireworkRockets = [];
  const fireworkFlashes = [];
  const floatingEmblems = [];
  let shuffleAnim = null;
  let pendingSecondConfettiTimer = 0;
  let grandCelebration = {
    active: false,
    elapsed: 0,
    duration: 6.4,
    nextFirework: 0,
    nextEmblem: 0,
    nextConfetti: 0,
  };

  // Ambient pastel bokeh bubbles & twinkling sparkles (normalized 0..1 coords)
  const bokehBubbles = Array.from({ length: 18 }, (_, i) => ({
    x: ((i * 0.37 + 0.11) % 1),
    y: ((i * 0.23 + 0.07) % 1),
    r: 18 + (i % 5) * 14,
    speedY: 0.008 + (i % 4) * 0.004,
    swayAmp: 10 + (i % 3) * 8,
    swayFreq: 0.4 + (i % 5) * 0.14,
    phase: i * 1.37,
    color: BOKEH_COLORS[i % BOKEH_COLORS.length],
  }));

  const bgSparkles = Array.from({ length: 14 }, (_, i) => ({
    x: ((i * 0.43 + 0.06) % 0.94) + 0.03,
    y: ((i * 0.29 + 0.12) % 0.84) + 0.06,
    size: 4 + (i % 4) * 2.2,
    phase: i * 1.9,
    speed: 1.4 + (i % 4) * 0.45,
  }));

  // Cached layout metrics updated every frame / resize
  let layout = {
    tileW: 66,
    tileH: 72,
    tileDepth: 9,
    layerStepX: -2.4,
    layerStepY: -7.5,
    boardOriginX: 300,
    boardOriginY: 160,
    trayX: 360,
    trayY: 560,
    trayW: 560,
    trayH: 88,
    slotW: 66,
    slotH: 72,
    slotGap: 8,
    slots: [],
  };

  function resize() {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(320, Math.round(rect.width || window.innerWidth || 1280));
    const cssH = Math.max(360, Math.round(rect.height || window.innerHeight || 720));
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    viewW = cssW;
    viewH = cssH;

    // Smartly detect whether canvas sits behind fixed HUD bars or inside a flex stage
    const winH = window.innerHeight || cssH;
    topOverlayInset = rect.top < 24 ? clamp(cssH * 0.115, 72, 92) : clamp(cssH * 0.03, 14, 24);
    bottomOverlayInset = (winH - rect.bottom) < 24 ? clamp(cssH * 0.125, 80, 98) : clamp(cssH * 0.025, 12, 20);

    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
  }

  function computeLayout(state) {
    const capacity = TRAY_CAPACITY || 7;
    const compact = viewW < 540;

    // 1. Glossy 7-slot Tray geometry at bottom
    const maxTrayW = Math.min(viewW - (compact ? 18 : 48), 580);
    const trayPadX = compact ? 10 : 16;
    const slotGap = compact ? 5 : 9;
    const slotW = clamp((maxTrayW - trayPadX * 2 - slotGap * (capacity - 1)) / capacity, 36, 70);
    const slotH = Math.round(slotW * 1.07);
    const trayW = slotW * capacity + slotGap * (capacity - 1) + trayPadX * 2;
    const trayPadY = compact ? 10 : 13;
    const trayH = slotH + trayPadY * 2;
    const trayX = (viewW - trayW) * 0.5;
    const trayY = viewH - bottomOverlayInset - trayH;

    const slots = [];
    for (let i = 0; i < capacity; i++) {
      const sx = trayX + trayPadX + i * (slotW + slotGap);
      const sy = trayY + trayPadY;
      slots.push({
        x: sx,
        y: sy,
        w: slotW,
        h: slotH,
        cx: sx + slotW * 0.5,
        cy: sy + slotH * 0.5,
      });
    }

    // 2. Board bounding box across ALL level tiles (so board never jumps as tiles clear)
    const allTiles = state && Array.isArray(state.tiles) && state.tiles.length > 0 ? state.tiles : [];
    let minX = 0;
    let maxX = 4;
    let minY = 0;
    let maxY = 3;
    let maxLayer = 1;

    if (allTiles.length > 0) {
      minX = Infinity;
      maxX = -Infinity;
      minY = Infinity;
      maxY = -Infinity;
      maxLayer = 0;
      for (const t of allTiles) {
        if (t.x < minX) minX = t.x;
        if (t.x > maxX) maxX = t.x;
        if (t.y < minY) minY = t.y;
        if (t.y > maxY) maxY = t.y;
        if (t.layer > maxLayer) maxLayer = t.layer;
      }
    }

    const spanCols = Math.max(1, maxX - minX + 1);
    const spanRows = Math.max(1, maxY - minY + 1);

    const sideMargin = compact ? 18 : 44;
    const boardTop = topOverlayInset + 8;
    const boardBottom = trayY - (compact ? 18 : 24);
    const availW = Math.max(200, viewW - sideMargin * 2);
    const availH = Math.max(180, boardBottom - boardTop);

    // Account for 3D bottom lip & multi-layer elevation
    const effectiveCols = spanCols + maxLayer * 0.04 + 0.2;
    const effectiveRows = spanRows * 1.07 + maxLayer * 0.11 + 0.32;

    const tileW = clamp(
      Math.min(availW / effectiveCols, availH / effectiveRows),
      38,
      78
    );
    const tileH = tileW * 1.06;
    const tileDepth = Math.max(5.5, tileH * 0.135);
    const layerStepX = -tileW * 0.032;
    const layerStepY = -tileH * 0.105;

    // Center the full stack visually inside the playable board area
    const stackW = spanCols * tileW + Math.abs(layerStepX) * maxLayer;
    const stackH = spanRows * tileH + Math.abs(layerStepY) * maxLayer + tileDepth;

    const boardOriginX = (viewW - stackW) * 0.5 - minX * tileW + Math.abs(layerStepX) * maxLayer;
    const boardOriginY = boardTop + (availH - stackH) * 0.5 - minY * tileH + Math.abs(layerStepY) * maxLayer;

    layout = {
      tileW,
      tileH,
      tileDepth,
      layerStepX,
      layerStepY,
      boardOriginX,
      boardOriginY,
      trayX,
      trayY,
      trayW,
      trayH,
      slotW,
      slotH,
      slotGap,
      slots,
    };
  }

  function getBoardTileRect(tile) {
    const x = layout.boardOriginX + tile.x * layout.tileW + tile.layer * layout.layerStepX;
    const y = layout.boardOriginY + tile.y * layout.tileH + tile.layer * layout.layerStepY;
    return {
      x,
      y,
      w: layout.tileW,
      h: layout.tileH,
      cx: x + layout.tileW * 0.5,
      cy: y + layout.tileH * 0.5,
      depth: layout.tileDepth,
      layer: tile.layer,
    };
  }

  function getSlotCenter(slotIndex) {
    if (!layout.slots.length) {
      return { cx: viewW * 0.5, cy: viewH - 120, w: 62, h: 66 };
    }
    const idx = clamp(slotIndex, 0, layout.slots.length - 1);
    return layout.slots[idx];
  }

  // ===========================================================================
  // DRAWING PRIMITIVES
  // ===========================================================================

  function drawPastelBackdrop(time) {
    // Dreamy mint / sky blue / soft cream / peach mobile gradient
    const bgGrad = ctx.createLinearGradient(0, 0, viewW * 0.35, viewH);
    bgGrad.addColorStop(0, '#D4F0FF');
    bgGrad.addColorStop(0.32, '#E9F8F6');
    bgGrad.addColorStop(0.68, '#FAFDF6');
    bgGrad.addColorStop(1, '#FFEFE6');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, viewW, viewH);

    // Soft pastel atmospheric glow clouds
    const drawCloudGlow = (cx, cy, rad, col) => {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    };

    drawCloudGlow(viewW * 0.16, viewH * 0.22, Math.max(viewW, viewH) * 0.36, 'rgba(186, 232, 255, 0.42)');
    drawCloudGlow(viewW * 0.86, viewH * 0.20, Math.max(viewW, viewH) * 0.34, 'rgba(255, 214, 235, 0.38)');
    drawCloudGlow(viewW * 0.22, viewH * 0.80, Math.max(viewW, viewH) * 0.35, 'rgba(195, 246, 224, 0.38)');
    drawCloudGlow(viewW * 0.82, viewH * 0.82, Math.max(viewW, viewH) * 0.32, 'rgba(255, 226, 198, 0.38)');

    // Slowly drifting translucent pastel bokeh bubbles
    for (const b of bokehBubbles) {
      const yy = ((b.y - time * b.speedY) % 1.18 + 1.18) % 1.18 - 0.09;
      const bx = b.x * viewW + Math.sin(time * b.swayFreq + b.phase) * b.swayAmp;
      const by = yy * viewH;
      const g = ctx.createRadialGradient(bx - b.r * 0.25, by - b.r * 0.25, b.r * 0.1, bx, by, b.r);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
      g.addColorStop(0.6, b.color);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle twinkling pastel sparkles
    for (const s of bgSparkles) {
      const twinkle = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(time * s.speed + s.phase), 2);
      const sx = s.x * viewW;
      const sy = s.y * viewH;
      const r = s.size * (0.65 + 0.45 * twinkle);
      ctx.save();
      ctx.globalAlpha = twinkle * 0.55;
      ctx.fillStyle = '#FFFFFF';
      drawFourPointStar(ctx, sx, sy, r, r * 0.28);
      ctx.fill();
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // SPECIAL TILE SURFACE SUB-RENDERERS (Face-Down, Golden, Middle-Lock, Ice)
  // ---------------------------------------------------------------------------

  function drawFaceDownBack(lx, ly, w, h, radius, depth, time) {
    // 1. Soft lavender-rose 3D lower lip
    const lipGrad = ctx.createLinearGradient(lx, ly + h * 0.5, lx, ly + h + depth);
    lipGrad.addColorStop(0, '#E7CFE9');
    lipGrad.addColorStop(0.55, '#CCA5DC');
    lipGrad.addColorStop(1, '#A47BBF');

    roundRectPath(ctx, lx, ly + depth, w, h, radius);
    ctx.fillStyle = lipGrad;
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = 'rgba(136, 92, 168, 0.42)';
    ctx.stroke();

    // 2. Glossy pastel quilted top face (lavender-rose gradient)
    const faceGrad = ctx.createLinearGradient(lx, ly, lx + w * 0.65, ly + h);
    faceGrad.addColorStop(0, '#FFF5FB');
    faceGrad.addColorStop(0.45, '#F5D6EC');
    faceGrad.addColorStop(1, '#DEC2F3');

    roundRectPath(ctx, lx, ly, w, h, radius);
    ctx.fillStyle = faceGrad;
    ctx.fill();

    // 3. Subtle woven diamond quilted grid clipped inside face
    ctx.save();
    roundRectPath(ctx, lx + 2.5, ly + 2.5, w - 5, h - 5, Math.max(4, radius - 2.5));
    ctx.clip();

    const step = Math.max(10, w * 0.22);
    ctx.lineWidth = 1;
    // Soft lavender diagonal shadow stitch
    ctx.strokeStyle = 'rgba(158, 108, 194, 0.20)';
    ctx.beginPath();
    for (let d = -h; d <= w + h; d += step) {
      ctx.moveTo(lx + d, ly);
      ctx.lineTo(lx + d - h, ly + h);
      ctx.moveTo(lx + d, ly);
      ctx.lineTo(lx + d + h, ly + h);
    }
    ctx.stroke();

    // Crisp pearl highlight offset stitch
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.46)';
    ctx.beginPath();
    for (let d = -h; d <= w + h; d += step) {
      ctx.moveTo(lx + d + 1, ly);
      ctx.lineTo(lx + d - h + 1, ly + h);
      ctx.moveTo(lx + d + 1, ly);
      ctx.lineTo(lx + d + h + 1, ly + h);
    }
    ctx.stroke();

    // Glossy candy dome highlight
    const glossGrad = ctx.createLinearGradient(0, ly, 0, ly + h * 0.48);
    glossGrad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
    glossGrad.addColorStop(1, 'rgba(255, 255, 255, 0.04)');
    ctx.fillStyle = glossGrad;
    ctx.beginPath();
    ctx.ellipse(0, ly + h * 0.06, w * 0.68, h * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Outer pastel lavender rim + inner white bevel + delicate inner quilted frame
    roundRectPath(ctx, lx, ly, w, h, radius);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(164, 112, 196, 0.48)';
    ctx.stroke();

    roundRectPath(ctx, lx + 1.5, ly + 1.5, w - 3, h - 3, Math.max(4, radius - 1.5));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    roundRectPath(ctx, lx + 4.5, ly + 4.5, w - 9, h - 9, Math.max(4, radius - 4));
    ctx.strokeStyle = 'rgba(176, 122, 208, 0.36)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 4. Dainty centered '?' star crest medallion
    const crestR = Math.min(w, h) * 0.275;
    const cy = h * 0.01;

    // Pearlescent medallion disc
    const medGrad = ctx.createRadialGradient(-crestR * 0.25, cy - crestR * 0.3, crestR * 0.1, 0, cy, crestR * 1.15);
    medGrad.addColorStop(0, '#FFFFFF');
    medGrad.addColorStop(0.68, '#FDF0FA');
    medGrad.addColorStop(1, '#EED3F7');
    ctx.beginPath();
    ctx.arc(0, cy, crestR, 0, Math.PI * 2);
    ctx.fillStyle = medGrad;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(186, 130, 214, 0.62)';
    ctx.stroke();

    // Subtle warm gold inner halo ring
    ctx.beginPath();
    ctx.arc(0, cy, crestR * 0.86, 0, Math.PI * 2);
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = 'rgba(242, 196, 118, 0.62)';
    ctx.stroke();

    // Two dainty twinkling 4-point crest stars flanking the medallion
    const twinkle = 0.65 + 0.35 * Math.sin(time * 2.8);
    ctx.fillStyle = '#FFE499';
    ctx.strokeStyle = 'rgba(196, 136, 218, 0.65)';
    ctx.lineWidth = 0.7;
    drawFourPointStar(ctx, -crestR * 0.98, cy - crestR * 0.84, crestR * 0.34 * twinkle, crestR * 0.12 * twinkle);
    ctx.fill();
    ctx.stroke();
    drawFourPointStar(ctx, crestR * 0.96, cy + crestR * 0.82, crestR * 0.28, crestR * 0.10);
    ctx.fill();
    ctx.stroke();

    // Crisp charming '?' emblem
    const qSize = Math.max(15, Math.round(Math.min(w, h) * 0.39));
    ctx.font = `900 ${qSize}px "Nunito", "Quicksand", "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const qGrad = ctx.createLinearGradient(0, cy - qSize * 0.45, 0, cy + qSize * 0.48);
    qGrad.addColorStop(0, '#9B56CC');
    qGrad.addColorStop(0.55, '#C4539E');
    qGrad.addColorStop(1, '#7D3EA8');
    ctx.lineWidth = 2.6;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.strokeText('?', 0, cy + 1);
    ctx.fillStyle = qGrad;
    ctx.fillText('?', 0, cy + 1);
  }

  function drawGoldenFaceDecor(lx, ly, w, h, radius, time, tileId, blocked) {
    // 1. Animated diagonal specular gold-white shine sweep clipped to face
    ctx.save();
    roundRectPath(ctx, lx + 1.5, ly + 1.5, w - 3, h - 3, Math.max(4, radius - 1.5));
    ctx.clip();

    const period = 2.75;
    const phase = ((time + (tileId || 0) * 0.37) % period) / period;
    if (phase < 0.46) {
      const sweepP = phase / 0.46;
      const offset = lerp(-w * 1.15, w * 1.15, sweepP);
      ctx.save();
      ctx.translate(offset, 0);
      ctx.rotate(0.58);
      const sheenGrad = ctx.createLinearGradient(-w * 0.28, 0, w * 0.28, 0);
      sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      sheenGrad.addColorStop(0.35, 'rgba(255, 244, 178, 0.30)');
      sheenGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.72)');
      sheenGrad.addColorStop(0.65, 'rgba(255, 244, 178, 0.30)');
      sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sheenGrad;
      ctx.fillRect(-w * 0.3, -h * 1.1, w * 0.6, h * 2.2);
      ctx.restore();
    }
    ctx.restore();

    // 2. Gleaming 24K metallic gold outer rim bevel
    const rimGrad = ctx.createLinearGradient(lx, ly, lx + w, ly + h);
    rimGrad.addColorStop(0, '#FFF5B8');
    rimGrad.addColorStop(0.28, '#FFC82E');
    rimGrad.addColorStop(0.52, '#D98908');
    rimGrad.addColorStop(0.76, '#FFE678');
    rimGrad.addColorStop(1, '#C47704');

    roundRectPath(ctx, lx + 0.5, ly + 0.5, w - 1, h - 1, radius);
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = rimGrad;
    ctx.stroke();

    // Subtle crisp champagne inner highlight line
    roundRectPath(ctx, lx + 2.6, ly + 2.6, w - 5.2, h - 5.2, Math.max(4, radius - 2.4));
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = 'rgba(255, 250, 212, 0.85)';
    ctx.stroke();

    // 3. Tiny gleaming golden star crest in top-right corner
    const starInsetX = Math.max(9, w * 0.17);
    const starInsetY = Math.max(9, h * 0.165);
    const sx = lx + w - starInsetX;
    const sy = ly + starInsetY;
    const outerR = clamp(w * 0.135, 5.5, 9.5);
    const innerR = outerR * 0.48;

    ctx.save();
    ctx.translate(sx, sy);
    const pulse = blocked ? 0 : 0.5 + 0.5 * Math.sin(time * 4.8 + (tileId || 0));
    const starScale = 1 + pulse * 0.08;
    ctx.scale(starScale, starScale);

    // Subtle glow behind badge star
    if (!blocked) {
      ctx.shadowColor = 'rgba(255, 194, 24, 0.85)';
      ctx.shadowBlur = 6 + pulse * 4;
    }
    const sg = ctx.createRadialGradient(-outerR * 0.2, -outerR * 0.25, outerR * 0.08, 0, 0, outerR);
    sg.addColorStop(0, '#FFFBE0');
    sg.addColorStop(0.55, '#FFD233');
    sg.addColorStop(1, '#E08E00');
    drawFivePointStar(ctx, 0, 0, outerR, innerR);
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 1.1;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#A86200';
    ctx.stroke();

    // Tiny white glint star on corner
    if (!blocked && pulse > 0.45) {
      ctx.globalAlpha = (pulse - 0.45) / 0.55;
      ctx.fillStyle = '#FFFFFF';
      drawFourPointStar(ctx, -outerR * 0.32, -outerR * 0.32, outerR * 0.48, outerR * 0.14);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMiddleLockShadows(lx, ly, w, h, radius, depth) {
    // Subtle cool edge-shadow cue on left & right sides so players intuitively feel pinched middle-lock!
    ctx.save();
    roundRectPath(ctx, lx, ly, w, h + depth, radius);
    ctx.clip();

    const edgeW = w * 0.27;
    const leftGrad = ctx.createLinearGradient(lx, 0, lx + edgeW, 0);
    leftGrad.addColorStop(0, 'rgba(34, 46, 88, 0.48)');
    leftGrad.addColorStop(0.55, 'rgba(46, 60, 108, 0.16)');
    leftGrad.addColorStop(1, 'rgba(46, 60, 108, 0)');
    ctx.fillStyle = leftGrad;
    ctx.fillRect(lx, ly, edgeW, h + depth);

    const rightGrad = ctx.createLinearGradient(lx + w, 0, lx + w - edgeW, 0);
    rightGrad.addColorStop(0, 'rgba(34, 46, 88, 0.48)');
    rightGrad.addColorStop(0.55, 'rgba(46, 60, 108, 0.16)');
    rightGrad.addColorStop(1, 'rgba(46, 60, 108, 0)');
    ctx.fillStyle = rightGrad;
    ctx.fillRect(lx + w - edgeW, ly, edgeW, h + depth);

    // Subtle crisp vertical pinch-shadow accents along left & right edges
    ctx.strokeStyle = 'rgba(32, 44, 84, 0.42)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    const barTop = ly + h * 0.20;
    const barBot = ly + h * 0.80;
    ctx.beginPath();
    ctx.moveTo(lx + 2.2, barTop);
    ctx.lineTo(lx + 2.2, barBot);
    ctx.moveTo(lx + w - 2.2, barTop);
    ctx.lineTo(lx + w - 2.2, barBot);
    ctx.stroke();
    ctx.restore();
  }

  function drawFrozenIceOverlay(lx, ly, w, h, radius, depth, iceHits, blocked, time, tileId) {
    const isDouble = iceHits >= 2;

    // 1. Subtle frozen crystalline glaze along 3D lower lip
    ctx.save();
    roundRectPath(ctx, lx, ly + depth, w, h, radius);
    ctx.fillStyle = isDouble ? 'rgba(116, 218, 255, 0.34)' : 'rgba(136, 226, 255, 0.26)';
    ctx.fill();
    ctx.restore();

    // 2. Translucent frosty-cyan ice layer RIGHT OVER tile face (alpha ~0.38-0.48, symbol stays clearly visible!)
    ctx.save();
    roundRectPath(ctx, lx, ly, w, h, radius);
    ctx.clip();

    const iceGrad = ctx.createLinearGradient(lx, ly, lx + w * 0.85, ly + h);
    if (isDouble) {
      iceGrad.addColorStop(0, 'rgba(182, 244, 255, 0.48)');
      iceGrad.addColorStop(0.48, 'rgba(110, 214, 252, 0.38)');
      iceGrad.addColorStop(1, 'rgba(162, 236, 255, 0.48)');
    } else {
      iceGrad.addColorStop(0, 'rgba(192, 246, 255, 0.42)');
      iceGrad.addColorStop(0.5, 'rgba(122, 220, 252, 0.30)');
      iceGrad.addColorStop(1, 'rgba(176, 240, 255, 0.42)');
    }
    ctx.fillStyle = iceGrad;
    ctx.fillRect(lx, ly, w, h);

    // Glossy diagonal ice sheen bands
    const shimmer = 0.06 * Math.sin(time * 2.0 + (tileId || 0) * 0.9);
    ctx.save();
    ctx.rotate(-0.56);
    ctx.fillStyle = `rgba(255, 255, 255, ${clamp(0.32 + shimmer, 0.2, 0.44)})`;
    ctx.fillRect(-w * 0.9, -h * 0.28, w * 1.8, h * 0.14);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(-w * 0.9, h * 0.06, w * 1.8, h * 0.075);
    ctx.restore();

    // Frosted crystalline corner facets (all 4 corners; thicker when iceHits >= 2)
    const cornerScale = isDouble ? 0.30 : 0.23;
    const cw = w * cornerScale;
    const ch = h * cornerScale;
    ctx.fillStyle = isDouble ? 'rgba(232, 252, 255, 0.52)' : 'rgba(232, 252, 255, 0.38)';
    // Top-left crystal corner
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + cw * 1.15, ly);
    ctx.lineTo(lx + cw * 0.45, ly + ch * 0.55);
    ctx.lineTo(lx, ly + ch * 1.1);
    ctx.closePath();
    ctx.fill();
    // Top-right crystal corner
    ctx.beginPath();
    ctx.moveTo(lx + w, ly);
    ctx.lineTo(lx + w - cw * 1.05, ly);
    ctx.lineTo(lx + w - cw * 0.45, ly + ch * 0.52);
    ctx.lineTo(lx + w, ly + ch);
    ctx.closePath();
    ctx.fill();
    // Bottom-left crystal corner
    ctx.beginPath();
    ctx.moveTo(lx, ly + h);
    ctx.lineTo(lx + cw * 1.1, ly + h);
    ctx.lineTo(lx + cw * 0.4, ly + h - ch * 0.45);
    ctx.lineTo(lx, ly + h - ch * 1.05);
    ctx.closePath();
    ctx.fill();
    // Bottom-right crystal corner
    ctx.beginPath();
    ctx.moveTo(lx + w, ly + h);
    ctx.lineTo(lx + w - cw * 1.15, ly + h);
    ctx.lineTo(lx + w - cw * 0.42, ly + h - ch * 0.48);
    ctx.lineTo(lx + w, ly + h - ch * 1.1);
    ctx.closePath();
    ctx.fill();

    // Extra subtle internal ice facet lines when double-frozen
    if (isDouble) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.44)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(lx + w * 0.14, ly + h * 0.08);
      ctx.lineTo(lx + w * 0.34, ly + h * 0.24);
      ctx.moveTo(lx + w * 0.84, ly + h * 0.72);
      ctx.lineTo(lx + w * 0.66, ly + h * 0.88);
      ctx.stroke();
    }

    // 3. Crisp white-blue spiderweb fracture crack lines when iceHits === 1!
    if (iceHits === 1) {
      const variant = Math.abs(tileId || 0) % 2;
      const hx = variant === 0 ? lx + w * 0.64 : lx + w * 0.36;
      const hy = variant === 0 ? ly + h * 0.34 : ly + h * 0.36;
      const dir = variant === 0 ? 1 : -1;

      const drawCracks = () => {
        ctx.beginPath();
        // Main fracture branch 1 (toward top-right/left edge)
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx + dir * w * 0.14, hy - h * 0.12);
        ctx.lineTo(hx + dir * w * 0.28, hy - h * 0.24);
        ctx.lineTo(hx + dir * w * 0.36, hy - h * 0.18);
        // Main fracture branch 2 (sweeping diagonally across tile)
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx - dir * w * 0.16, hy + h * 0.10);
        ctx.lineTo(hx - dir * w * 0.34, hy + h * 0.06);
        ctx.lineTo(hx - dir * w * 0.54, hy + h * 0.20);
        // Fork off branch 2
        ctx.moveTo(hx - dir * w * 0.16, hy + h * 0.10);
        ctx.lineTo(hx - dir * w * 0.24, hy + h * 0.32);
        ctx.lineTo(hx - dir * w * 0.36, hy + h * 0.48);
        // Main fracture branch 3 (downward toward lower edge)
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx + dir * w * 0.08, hy + h * 0.22);
        ctx.lineTo(hx + dir * w * 0.22, hy + h * 0.38);
        ctx.lineTo(hx + dir * w * 0.18, hy + h * 0.58);
        // Short top-center spider branch
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx - dir * w * 0.10, hy - h * 0.18);
        ctx.lineTo(hx - dir * w * 0.04, hy - h * 0.32);
        // Inner web cross-crack
        ctx.moveTo(hx - dir * w * 0.16, hy + h * 0.10);
        ctx.lineTo(hx + dir * w * 0.08, hy + h * 0.22);
      };

      // Deep cyan-blue crack depth stroke
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(18, 120, 178, 0.72)';
      ctx.lineWidth = 2.0;
      drawCracks();
      ctx.stroke();

      // Crisp bright glacial white highlight slightly offset
      ctx.save();
      ctx.translate(-0.8, -0.8);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.lineWidth = 1.25;
      drawCracks();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // 4. Frosty crystalline outer bevel rim
    const iceRimGrad = ctx.createLinearGradient(lx, ly, lx + w, ly + h);
    iceRimGrad.addColorStop(0, '#FFFFFF');
    iceRimGrad.addColorStop(0.32, '#9BEBFF');
    iceRimGrad.addColorStop(0.68, '#46C2FA');
    iceRimGrad.addColorStop(1, '#E6FAFF');

    roundRectPath(ctx, lx + 0.5, ly + 0.5, w - 1, h - 1, radius);
    ctx.lineWidth = isDouble ? 2.6 : 2.1;
    ctx.strokeStyle = iceRimGrad;
    ctx.stroke();

    // Crisp inner frosty bevel
    roundRectPath(ctx, lx + 2.6, ly + 2.6, w - 5.2, h - 5.2, Math.max(4, radius - 2.2));
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = blocked ? 'rgba(218, 246, 255, 0.55)' : 'rgba(240, 253, 255, 0.85)';
    ctx.stroke();

    // 5. Corner frost badge: subtle tiny '❄2' frosted badge for iceHits >= 2, tiny crystal glint for iceHits === 1
    if (isDouble) {
      const badgeW = clamp(w * 0.42, 23, 31);
      const badgeH = clamp(h * 0.245, 15, 19);
      const bx = lx + 3.5;
      const by = ly + 3.5;
      const br = badgeH * 0.48;

      ctx.save();
      roundRectPath(ctx, bx, by, badgeW, badgeH, br);
      const bg = ctx.createLinearGradient(bx, by, bx, by + badgeH);
      bg.addColorStop(0, 'rgba(34, 158, 218, 0.88)');
      bg.addColorStop(1, 'rgba(18, 114, 174, 0.90)');
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = 'rgba(235, 252, 255, 0.95)';
      ctx.stroke();

      const fontSize = Math.max(9.5, Math.round(badgeH * 0.68));
      ctx.font = `800 ${fontSize}px "Nunito", "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('❄2', bx + badgeW * 0.5, by + badgeH * 0.53);
      ctx.restore();
    } else {
      // Delicate gleaming frost sparkle dot on top-left corner for 1-hit ice
      const fx = lx + Math.max(9, w * 0.16);
      const fy = ly + Math.max(9, h * 0.16);
      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = 'rgba(42, 168, 224, 0.72)';
      ctx.lineWidth = 0.8;
      drawFourPointStar(ctx, fx, fy, clamp(w * 0.10, 4.2, 6.8), clamp(w * 0.036, 1.5, 2.4));
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawGlossyTile(x, y, w, h, tileType, opts = {}) {
    const {
      blocked = false,
      blockedReason = null,
      faceDown = false,
      iceHits = 0,
      golden = false,
      tileId = 0,
      hoverAmt = 0,
      hinted = false,
      depth = Math.max(5, h * 0.13),
      scale = 1,
      scaleX = 1,
      scaleY = 1,
      flipFlash = 0,
      rotation = 0,
      alpha = 1,
      extraShadow = 0,
      time = 0,
      inTray = false,
    } = opts;

    const info = getTileInfo(tileType);
    const radius = Math.max(8, w * 0.21);
    const isFrozen = iceHits > 0;
    const isGoldenVisible = Boolean(golden) && !faceDown;
    const isPlayable = !blocked && !isFrozen;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x + w * 0.5, y + h * 0.5);
    if (rotation) ctx.rotate(rotation);
    if (scale !== 1 || scaleX !== 1 || scaleY !== 1) {
      ctx.scale(scale * scaleX, scale * scaleY);
    }

    const lx = -w * 0.5;
    const ly = -h * 0.5;

    // 1. Multi-layer soft drop shadow cast onto tiles below
    if (!inTray) {
      const shadowShiftY = depth + 4 + hoverAmt * 5 + extraShadow * 8;
      const shadowShiftX = 2 + hoverAmt * 1.5 + extraShadow * 3;

      ctx.save();
      ctx.fillStyle = `rgba(54, 68, 114, ${blocked ? 0.13 : 0.17 + hoverAmt * 0.05})`;
      roundRectPath(
        ctx,
        lx + shadowShiftX - 1.5,
        ly + shadowShiftY - 1,
        w + 3,
        h + 2,
        radius + 2
      );
      ctx.fill();

      // Tighter contact shadow
      ctx.fillStyle = `rgba(48, 60, 102, ${blocked ? 0.16 : 0.20})`;
      roundRectPath(ctx, lx + 1, ly + depth + 2.5, w - 1, h, radius);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(65, 76, 118, 0.14)';
      roundRectPath(ctx, lx + 1, ly + depth + 2, w - 2, h, radius);
      ctx.fill();
    }

    // Gleaming golden aura glow behind unblocked golden tiles
    if (isGoldenVisible && !blocked) {
      const gPulse = 0.5 + 0.5 * Math.sin(time * 3.8 + tileId);
      ctx.save();
      ctx.shadowColor = `rgba(255, 198, 36, ${inTray ? 0.58 : 0.65 + gPulse * 0.25})`;
      ctx.shadowBlur = inTray ? 10 : 12 + gPulse * 8;
      ctx.strokeStyle = `rgba(255, 214, 72, ${0.62 + gPulse * 0.28})`;
      ctx.lineWidth = 2.2;
      roundRectPath(ctx, lx - 1, ly - 1, w + 2, h + depth + 2, radius + 1.5);
      ctx.stroke();
      ctx.restore();
    }

    // Warm golden hover rim glow (only on playable tiles)
    if (hoverAmt > 0.02 && isPlayable && !inTray) {
      ctx.save();
      ctx.shadowColor = 'rgba(255, 190, 92, 0.78)';
      ctx.shadowBlur = 14 * hoverAmt;
      ctx.strokeStyle = `rgba(255, 198, 102, ${0.75 * hoverAmt})`;
      ctx.lineWidth = 2.5;
      roundRectPath(ctx, lx - 1, ly - 1, w + 2, h + depth + 2, radius + 1);
      ctx.stroke();
      ctx.restore();
    }

    // Hint glowing golden pulsing halo behind tile
    if (hinted && isPlayable && !inTray) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 6.2);
      ctx.save();
      ctx.shadowColor = 'rgba(255, 196, 26, 0.95)';
      ctx.shadowBlur = 16 + pulse * 12;
      ctx.strokeStyle = `rgba(255, 206, 46, ${0.75 + pulse * 0.25})`;
      ctx.lineWidth = 3.5 + pulse * 1.5;
      roundRectPath(
        ctx,
        lx - 3 - pulse * 2.5,
        ly - 3 - pulse * 2.5,
        w + 6 + pulse * 5,
        h + depth + 6 + pulse * 5,
        radius + 4
      );
      ctx.stroke();
      ctx.restore();
    }

    if (faceDown) {
      // Render charming glossy pastel quilted back with woven diamonds & '?' crest
      drawFaceDownBack(lx, ly, w, h, radius, depth, time);

      // Gentle cool dim if blocked (kept lighter so quilted '?' mystery tile stays crisp & readable!)
      if (blocked) {
        roundRectPath(ctx, lx, ly, w, h + depth, radius);
        ctx.fillStyle = 'rgba(62, 74, 118, 0.22)';
        ctx.fill();

        if (blockedReason === 'middle') {
          drawMiddleLockShadows(lx, ly, w, h, radius, depth);
        }
      }
    } else {
      // 2. 3D Extruded Lower Lip (24K Beveled Gold for Golden Tiles, Ceramic Pastel otherwise)
      const lipGrad = ctx.createLinearGradient(lx, ly + h * 0.5, lx, ly + h + depth);
      if (isGoldenVisible) {
        lipGrad.addColorStop(0, '#FFE88A');
        lipGrad.addColorStop(0.5, '#F2B21B');
        lipGrad.addColorStop(1, '#B87106');
      } else {
        lipGrad.addColorStop(0, mixHex(info.bg, '#E6D6CE', 0.35));
        lipGrad.addColorStop(0.55, mixHex(info.bg, info.accent, 0.24));
        lipGrad.addColorStop(1, mixHex(info.accent, '#B9A4C2', 0.55));
      }

      roundRectPath(ctx, lx, ly + depth, w, h, radius);
      ctx.fillStyle = lipGrad;
      ctx.fill();
      ctx.lineWidth = isGoldenVisible ? 1.5 : 1.25;
      ctx.strokeStyle = isGoldenVisible ? '#9A5B02' : rgbaFromHex(info.accent, 0.34);
      ctx.stroke();

      // 3. Rounded Glossy Tile Face
      const faceGrad = ctx.createLinearGradient(lx, ly, lx, ly + h);
      if (isGoldenVisible) {
        faceGrad.addColorStop(0, '#FFFDF2');
        faceGrad.addColorStop(0.5, '#FFF5CC');
        faceGrad.addColorStop(1, '#FFE694');
      } else {
        faceGrad.addColorStop(0, '#FFFFFF');
        faceGrad.addColorStop(0.52, '#FFFDFC');
        faceGrad.addColorStop(1, mixHex('#FFFFFF', info.bg, 0.92));
      }

      roundRectPath(ctx, lx, ly, w, h, radius);
      ctx.fillStyle = faceGrad;
      ctx.fill();

      // Subtle pastel inner tint border (for non-golden; golden draws its own 24K rim below)
      if (!isGoldenVisible) {
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = rgbaFromHex(info.accent, 0.28);
        ctx.stroke();

        // Crisp inner white top-edge bevel
        ctx.save();
        roundRectPath(ctx, lx + 1.5, ly + 1.5, w - 3, h - 3, Math.max(4, radius - 1.5));
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.restore();
      }

      // Glossy curved top dome highlight (candy/glass sheen)
      ctx.save();
      roundRectPath(ctx, lx + 2, ly + 2, w - 4, h - 4, Math.max(4, radius - 2));
      ctx.clip();
      const glossGrad = ctx.createLinearGradient(0, ly, 0, ly + h * 0.48);
      glossGrad.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
      glossGrad.addColorStop(1, 'rgba(255, 255, 255, 0.04)');
      ctx.fillStyle = glossGrad;
      ctx.beginPath();
      ctx.ellipse(0, ly + h * 0.06, w * 0.68, h * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 4. Custom Vector Icon centered on face
      const iconRadius = Math.min(w, h) * 0.355;
      drawTileIcon(ctx, tileType, 0, h * 0.01, iconRadius);

      // 4b. Gleaming 24K Golden Bonus Tile rim, animated sweep sheen & corner star crest
      if (isGoldenVisible) {
        drawGoldenFaceDecor(lx, ly, w, h, radius, time, tileId, blocked);
      }

      // 5. Frosted dim overlay for blocked tiles + middle-lock left/right pinch shadows
      if (blocked) {
        roundRectPath(ctx, lx, ly, w, h + depth, radius);
        ctx.fillStyle = 'rgba(65, 80, 120, 0.36)';
        ctx.fill();

        roundRectPath(ctx, lx, ly, w, h, radius);
        ctx.fillStyle = 'rgba(130, 148, 188, 0.14)';
        ctx.fill();

        if (blockedReason === 'middle') {
          drawMiddleLockShadows(lx, ly, w, h, radius, depth);
        }
      }

      // 5b. Transparent Frozen Ice Overlay (drawn over symbol so icon stays clearly visible!)
      if (isFrozen) {
        drawFrozenIceOverlay(lx, ly, w, h, radius, depth, iceHits, blocked, time, tileId);
      }
    }

    // 5c. Brief pearlescent white-gold sheen right at the midpoint of a 3D flip
    if (flipFlash > 0.01) {
      roundRectPath(ctx, lx, ly, w, h, radius);
      ctx.fillStyle = `rgba(255, 252, 228, ${flipFlash * 0.44})`;
      ctx.fill();
    }

    // 6. Hint golden sparkle stars orbiting corners
    if (hinted && isPlayable && !inTray) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 6.2);
      const starPositions = [
        [-w * 0.48, -h * 0.44, 0],
        [w * 0.48, -h * 0.34, 2.1],
        [w * 0.42, h * 0.44, 4.2],
      ];
      for (const [sx, sy, ph] of starPositions) {
        const sp = 0.55 + 0.45 * Math.sin(time * 7.5 + ph);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(time * 1.4 + ph);
        ctx.fillStyle = '#FFF3A8';
        ctx.strokeStyle = '#FFA800';
        ctx.lineWidth = 1.2;
        drawFourPointStar(ctx, 0, 0, (5.5 + pulse * 3) * sp, (2 + pulse) * sp);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  function drawTrayDock(state, time) {
    const { trayX, trayY, trayW, trayH, slots } = layout;
    const capacity = TRAY_CAPACITY || 7;
    const filledCount = state && Array.isArray(state.tray) ? state.tray.length : 0;
    const isNearFull = filledCount >= capacity - 1 && (!state || state.status === 'playing');
    const warnPulse = isNearFull ? 0.5 + 0.5 * Math.sin(time * 7.2) : 0;

    const dockRadius = 22;
    const dockDepth = 8;

    ctx.save();

    // Soft floating shadow underneath the tray dock
    ctx.fillStyle = 'rgba(68, 72, 118, 0.16)';
    roundRectPath(ctx, trayX + 3, trayY + dockDepth + 6, trayW - 6, trayH, dockRadius);
    ctx.fill();

    // Warm coral warning glow when 6/7 slots are filled
    if (isNearFull) {
      ctx.save();
      ctx.shadowColor = `rgba(255, 86, 108, ${0.55 + warnPulse * 0.38})`;
      ctx.shadowBlur = 18 + warnPulse * 14;
      ctx.strokeStyle = `rgba(255, 92, 114, ${0.55 + warnPulse * 0.42})`;
      ctx.lineWidth = 4 + warnPulse * 2;
      roundRectPath(ctx, trayX - 2, trayY - 2, trayW + 4, trayH + dockDepth + 4, dockRadius + 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3D bottom lip of tray dock (warm pastel wood-candy tone)
    const lipGrad = ctx.createLinearGradient(trayX, trayY, trayX, trayY + trayH + dockDepth);
    lipGrad.addColorStop(0, '#E8D5CB');
    lipGrad.addColorStop(1, '#CFAEB8');
    roundRectPath(ctx, trayX, trayY + dockDepth, trayW, trayH, dockRadius);
    ctx.fillStyle = lipGrad;
    ctx.fill();

    // Main frosted candy/pastel-wood tray surface
    const bodyGrad = ctx.createLinearGradient(trayX, trayY, trayX, trayY + trayH);
    bodyGrad.addColorStop(0, 'rgba(255, 252, 248, 0.94)');
    bodyGrad.addColorStop(0.5, 'rgba(255, 244, 238, 0.92)');
    bodyGrad.addColorStop(1, 'rgba(246, 231, 240, 0.94)');
    roundRectPath(ctx, trayX, trayY, trayW, trayH, dockRadius);
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    ctx.lineWidth = isNearFull ? 2.5 : 1.8;
    ctx.strokeStyle = isNearFull
      ? `rgba(255, 92, 114, ${0.65 + warnPulse * 0.35})`
      : 'rgba(255, 255, 255, 0.95)';
    ctx.stroke();

    // Subtle top gloss bar across dock
    ctx.save();
    roundRectPath(ctx, trayX + 2, trayY + 2, trayW - 4, trayH * 0.45, dockRadius - 2);
    const gloss = ctx.createLinearGradient(0, trayY, 0, trayY + trayH * 0.42);
    gloss.addColorStop(0, 'rgba(255, 255, 255, 0.65)');
    gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = gloss;
    ctx.fill();
    ctx.restore();

    // 7 distinct indented slot bays
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      const sr = Math.max(8, s.w * 0.20);
      const isLastDangerSlot = isNearFull && i === capacity - 1 && filledCount === capacity - 1;

      // Recessed bay fill
      const bayGrad = ctx.createLinearGradient(s.x, s.y, s.x, s.y + s.h);
      bayGrad.addColorStop(0, isLastDangerSlot ? 'rgba(255, 196, 204, 0.65)' : 'rgba(205, 190, 212, 0.42)');
      bayGrad.addColorStop(1, isLastDangerSlot ? 'rgba(255, 230, 234, 0.72)' : 'rgba(255, 248, 244, 0.76)');

      roundRectPath(ctx, s.x, s.y, s.w, s.h, sr);
      ctx.fillStyle = bayGrad;
      ctx.fill();

      // Inner top bevel shadow for indented depth
      ctx.save();
      roundRectPath(ctx, s.x + 1, s.y + 1, s.w - 2, s.h - 2, Math.max(5, sr - 1));
      ctx.strokeStyle = isLastDangerSlot
        ? `rgba(255, 92, 114, ${0.42 + warnPulse * 0.45})`
        : 'rgba(166, 146, 178, 0.34)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();

      // Subtle center pastel dot in empty bays
      ctx.fillStyle = isLastDangerSlot
        ? `rgba(255, 86, 108, ${0.35 + warnPulse * 0.4})`
        : 'rgba(182, 166, 194, 0.30)';
      ctx.beginPath();
      ctx.arc(s.cx, s.cy, Math.max(2.6, s.w * 0.06), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // ===========================================================================
  // EFFECTS & PARTICLE UPDATES
  // ===========================================================================

  function spawnSparkleParticle(x, y, color, speedScale = 1, extra = null) {
    const angle = extra && typeof extra.angle === 'number' ? extra.angle : Math.random() * Math.PI * 2;
    const speed = extra && typeof extra.speed === 'number'
      ? extra.speed
      : (65 + Math.random() * 145) * speedScale;
    const shapes = ['star', 'bubble', 'dot'];
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (extra && typeof extra.lift === 'number' ? extra.lift : 40 * speedScale),
      size: extra && typeof extra.size === 'number' ? extra.size : 4 + Math.random() * 6,
      color,
      shape: extra && extra.shape ? extra.shape : shapes[Math.floor(Math.random() * shapes.length)],
      age: 0,
      life: extra && typeof extra.life === 'number' ? extra.life : 0.48 + Math.random() * 0.34,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * (extra && extra.shape === 'shard' ? 12 : 8),
      gravity: extra && typeof extra.gravity === 'number' ? extra.gravity : 260,
      drag: extra && typeof extra.drag === 'number' ? extra.drag : 0.28,
      glow: Boolean(extra && extra.glow),
    });
  }

  function spawnConfettiWave(count, includeGoldRibbons = false) {
    const origins = [viewW * 0.14, viewW * 0.36, viewW * 0.64, viewW * 0.86];
    const palette = includeGoldRibbons ? GOLD_CONFETTI_COLORS : CONFETTI_COLORS;
    for (let i = 0; i < count; i++) {
      const originX = origins[i % origins.length] + (Math.random() - 0.5) * viewW * 0.24;
      const isRibbon = includeGoldRibbons && i % 4 === 0;
      confetti.push({
        x: originX,
        y: -15 - Math.random() * 110,
        vx: (Math.random() - 0.5) * (includeGoldRibbons ? 185 : 140),
        vy: (isRibbon ? 60 : 75) + Math.random() * 150,
        w: isRibbon ? 18 + Math.random() * 10 : 7 + Math.random() * 7,
        h: isRibbon ? 4.5 + Math.random() * 2.5 : 4 + Math.random() * 5,
        color: isRibbon ? '#FFD23F' : palette[i % palette.length],
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * (isRibbon ? 4.5 : 7),
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 2.2 + Math.random() * 2.5,
        flipPhase: Math.random() * Math.PI * 2,
        flipSpeed: isRibbon ? 6 + Math.random() * 4 : 4 + Math.random() * 5,
        age: 0,
        life: 3.8 + Math.random() * 2.1,
        isStar: !isRibbon && i % 6 === 0,
        isRibbon,
      });
    }
  }

  function burstFireworkAt(cx, cy, paletteIndex) {
    const palette = FIREWORK_PALETTES[paletteIndex % FIREWORK_PALETTES.length];
    const primary = palette[0];

    // Luminous pastel-gold aerial bloom flash
    fireworkFlashes.push({
      x: cx,
      y: cy,
      r: 18,
      maxR: 92 + Math.random() * 38,
      color: primary,
      age: 0,
      life: 0.44,
    });

    // Expanding shockwave shimmer ring
    rings.push({
      x: cx,
      y: cy,
      startR: 12,
      endR: 98 + Math.random() * 36,
      color: primary,
      age: 0,
      life: 0.55,
    });

    // Outer chrysanthemum starburst ring
    const outerCount = 26;
    for (let i = 0; i < outerCount; i++) {
      const ang = (i / outerCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
      const spd = 135 + Math.random() * 115;
      spawnSparkleParticle(cx, cy, palette[i % palette.length], 1, {
        angle: ang,
        speed: spd,
        lift: 0,
        size: 4.8 + Math.random() * 4.5,
        shape: i % 3 === 0 ? 'star' : 'bubble',
        life: 0.85 + Math.random() * 0.48,
        gravity: 135,
        drag: 0.16,
        glow: true,
      });
    }

    // Inner gleaming 24K gold glitter core
    for (let k = 0; k < 12; k++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 75;
      spawnSparkleParticle(cx, cy, k % 2 === 0 ? '#FFF6B8' : '#FFD038', 1, {
        angle: ang,
        speed: spd,
        lift: 0,
        size: 3.8 + Math.random() * 3.2,
        shape: 'star',
        life: 0.65 + Math.random() * 0.35,
        gravity: 95,
        drag: 0.22,
        glow: true,
      });
    }
  }

  function launchFireworkRocket(sideBias = null) {
    let startX;
    let targetX;
    if (sideBias === 'left') {
      startX = viewW * (0.08 + Math.random() * 0.16);
      targetX = viewW * (0.10 + Math.random() * 0.20);
    } else if (sideBias === 'right') {
      startX = viewW * (0.76 + Math.random() * 0.16);
      targetX = viewW * (0.70 + Math.random() * 0.20);
    } else {
      startX = viewW * (0.14 + Math.random() * 0.72);
      targetX = clamp(startX + (Math.random() - 0.5) * viewW * 0.14, viewW * 0.10, viewW * 0.90);
    }
    const startY = viewH + 14;
    const targetY = viewH * (0.14 + Math.random() * 0.32);
    const paletteIndex = Math.floor(Math.random() * FIREWORK_PALETTES.length);

    fireworkRockets.push({
      startX,
      startY,
      targetX,
      targetY,
      x: startX,
      y: startY,
      elapsed: 0,
      duration: 0.44 + Math.random() * 0.22,
      trailTimer: 0,
      paletteIndex,
      color: FIREWORK_PALETTES[paletteIndex][0],
    });
  }

  function spawnFloatingGoldEmblem(initialSpread = false) {
    const isHeart = Math.random() < 0.52;
    // Favor the full canvas width with rich visibility around the edges too
    const x = viewW * (0.06 + Math.random() * 0.88);
    const y = initialSpread
      ? viewH * (0.16 + Math.random() * 0.76)
      : viewH + 22 + Math.random() * 35;

    floatingEmblems.push({
      x,
      y,
      vy: -(48 + Math.random() * 54),
      size: isHeart ? 11 + Math.random() * 10 : 10 + Math.random() * 9,
      isHeart,
      isRoseGold: isHeart && Math.random() < 0.42,
      swayAmp: 16 + Math.random() * 24,
      swaySpeed: 1.8 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
      rot: (Math.random() - 0.5) * 0.45,
      vRot: (Math.random() - 0.5) * 0.8,
      age: 0,
      life: initialSpread ? 2.8 + Math.random() * 2.2 : 4.2 + Math.random() * 2.2,
    });
  }

  function updateAndDrawEffects(dt, time = 0) {
    // 0. Advance Grand "Anne Madalyası" multi-wave celebration scheduler
    if (grandCelebration.active) {
      grandCelebration.elapsed += dt;
      if (grandCelebration.elapsed >= grandCelebration.duration) {
        grandCelebration.active = false;
      } else {
        grandCelebration.nextFirework -= dt;
        if (grandCelebration.nextFirework <= 0) {
          const biasCycle = Math.floor(grandCelebration.elapsed * 2) % 3;
          const bias = biasCycle === 0 ? 'left' : biasCycle === 1 ? 'right' : null;
          launchFireworkRocket(bias);
          grandCelebration.nextFirework = 0.52 + Math.random() * 0.34;
        }

        grandCelebration.nextEmblem -= dt;
        if (grandCelebration.nextEmblem <= 0) {
          spawnFloatingGoldEmblem(false);
          grandCelebration.nextEmblem = 0.22 + Math.random() * 0.14;
        }

        grandCelebration.nextConfetti -= dt;
        if (grandCelebration.nextConfetti <= 0) {
          spawnConfettiWave(34, true);
          grandCelebration.nextConfetti = 0.95;
        }
      }
    }

    // 0b. Rising firework rockets
    for (let i = fireworkRockets.length - 1; i >= 0; i--) {
      const rk = fireworkRockets[i];
      rk.elapsed += dt;
      const p = clamp(rk.elapsed / rk.duration, 0, 1);
      const eased = easeOutCubic(p);
      rk.x = lerp(rk.startX, rk.targetX, eased);
      rk.y = lerp(rk.startY, rk.targetY, eased);

      rk.trailTimer += dt;
      if (rk.trailTimer >= 0.022) {
        rk.trailTimer = 0;
        particles.push({
          x: rk.x + (Math.random() - 0.5) * 4,
          y: rk.y + (Math.random() - 0.5) * 4,
          vx: (Math.random() - 0.5) * 20,
          vy: 25 + Math.random() * 35,
          size: 3.2 + Math.random() * 2.2,
          color: Math.random() < 0.5 ? '#FFF7C2' : rk.color,
          shape: 'star',
          age: 0,
          life: 0.26,
          rot: Math.random() * Math.PI,
          vRot: 5,
          gravity: 60,
          drag: 0.35,
          glow: true,
        });
      }

      // Draw glowing rocket tip
      ctx.save();
      ctx.fillStyle = '#FFFCE6';
      ctx.shadowColor = rk.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(rk.x, rk.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (p >= 1) {
        burstFireworkAt(rk.targetX, rk.targetY, rk.paletteIndex);
        fireworkRockets.splice(i, 1);
      }
    }

    // 0c. Firework radial luminous flashes
    for (let i = fireworkFlashes.length - 1; i >= 0; i--) {
      const fl = fireworkFlashes[i];
      fl.age += dt;
      if (fl.age >= fl.life) {
        fireworkFlashes.splice(i, 1);
        continue;
      }
      const p = fl.age / fl.life;
      const rad = lerp(fl.r, fl.maxR, easeOutCubic(p));
      const alpha = (1 - p) * 0.55;
      ctx.save();
      ctx.globalAlpha = alpha;
      const g = ctx.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, rad);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.35, fl.color);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 0d. Golden bonus rotating sunburst rays
    for (let i = sunbursts.length - 1; i >= 0; i--) {
      const sb = sunbursts[i];
      sb.age += dt;
      if (sb.age >= sb.life) {
        sunbursts.splice(i, 1);
        continue;
      }
      const p = sb.age / sb.life;
      const rad = lerp(24, sb.maxR, easeOutCubic(p));
      const alpha = p < 0.25 ? (p / 0.25) * 0.72 : (1 - (p - 0.25) / 0.75) * 0.72;
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.translate(sb.x, sb.y);
      ctx.rotate(p * 0.85);
      const rays = 12;
      for (let r = 0; r < rays; r++) {
        ctx.rotate((Math.PI * 2) / rays);
        const rg = ctx.createLinearGradient(0, 0, rad, 0);
        rg.addColorStop(0, 'rgba(255, 248, 196, 0.92)');
        rg.addColorStop(0.5, 'rgba(255, 206, 48, 0.52)');
        rg.addColorStop(1, 'rgba(255, 190, 0, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(rad, -rad * 0.085);
        ctx.lineTo(rad, rad * 0.085);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 1. Expanding match / ice / firework rings
    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.age += dt;
      if (rg.age >= rg.life) {
        rings.splice(i, 1);
        continue;
      }
      const p = rg.age / rg.life;
      const eased = easeOutCubic(p);
      const rad = lerp(rg.startR, rg.endR, eased);
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = Math.max(1.5, (1 - p) * 6);
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rad, 0, Math.PI * 2);
      ctx.stroke();

      // Soft inner white bloom at start
      if (p < 0.45) {
        ctx.globalAlpha = (1 - p / 0.45) * 0.45;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rad * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Sparkle / bubble / ice crystal shard / firework particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.age += dt;
      if (pt.age >= pt.life) {
        particles.splice(i, 1);
        continue;
      }
      const p = pt.age / pt.life;
      const grav = typeof pt.gravity === 'number' ? pt.gravity : 260;
      const drag = typeof pt.drag === 'number' ? pt.drag : 0.28;
      pt.vy += grav * dt;
      pt.vx *= Math.pow(drag, dt);
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rot += pt.vRot * dt;

      const alpha = p < 0.68 ? 1 : 1 - (p - 0.68) / 0.32;
      const sz = pt.size * (1 - p * 0.38);

      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      if (pt.glow) {
        ctx.shadowColor = pt.color;
        ctx.shadowBlur = 9;
      }

      if (pt.shape === 'shard') {
        // Faceted icy cyan crystal shard splinter
        drawIceShardPath(ctx, sz);
        ctx.fillStyle = pt.color;
        ctx.fill();
        ctx.lineWidth = 1.0;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.stroke();
        // Bright crystal ridge glint
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.beginPath();
        ctx.moveTo(0, -sz * 1.05);
        ctx.lineTo(sz * 0.28, -sz * 0.1);
        ctx.lineTo(-sz * 0.18, sz * 0.25);
        ctx.closePath();
        ctx.fill();
      } else if (pt.shape === 'star') {
        ctx.fillStyle = pt.color;
        drawFourPointStar(ctx, 0, 0, sz * 1.25, sz * 0.42);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        drawFourPointStar(ctx, 0, 0, sz * 0.6, sz * 0.22);
        ctx.fill();
      } else if (pt.shape === 'bubble') {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(0, 0, sz * 0.75, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.80)';
        ctx.beginPath();
        ctx.arc(-sz * 0.24, -sz * 0.24, sz * 0.24, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = pt.color;
        roundRectPath(ctx, -sz * 0.55, -sz * 0.35, sz * 1.1, sz * 0.7, sz * 0.3);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2b. Shimmering floating golden hearts & stars (Grand Medal Celebration)
    for (let i = floatingEmblems.length - 1; i >= 0; i--) {
      const em = floatingEmblems[i];
      em.age += dt;
      if (em.age >= em.life || em.y < -45) {
        floatingEmblems.splice(i, 1);
        continue;
      }
      const p = em.age / em.life;
      em.y += em.vy * dt;
      const drawX = em.x + Math.sin(em.age * em.swaySpeed + em.phase) * em.swayAmp;
      const rot = em.rot + Math.sin(em.age * 1.7 + em.phase) * 0.22;
      const fadeIn = clamp(p / 0.14, 0, 1);
      const fadeOut = p > 0.74 ? 1 - (p - 0.74) / 0.26 : 1;
      const shimmerScale = 0.92 + 0.12 * Math.sin(time * 5.2 + em.phase);

      ctx.save();
      ctx.globalAlpha = clamp(fadeIn * fadeOut * 0.94, 0, 1);
      ctx.translate(drawX, em.y);
      ctx.rotate(rot);
      ctx.scale(shimmerScale, shimmerScale);

      ctx.shadowColor = em.isRoseGold ? 'rgba(255, 130, 168, 0.75)' : 'rgba(255, 202, 46, 0.85)';
      ctx.shadowBlur = 12;

      if (em.isHeart) {
        const hg = ctx.createRadialGradient(-em.size * 0.25, -em.size * 0.25, em.size * 0.1, 0, 0, em.size * 1.1);
        if (em.isRoseGold) {
          hg.addColorStop(0, '#FFF5E6');
          hg.addColorStop(0.45, '#FF9EBA');
          hg.addColorStop(1, '#E6678E');
        } else {
          hg.addColorStop(0, '#FFFBE0');
          hg.addColorStop(0.45, '#FFD43B');
          hg.addColorStop(1, '#E09200');
        }
        drawHeartPath(ctx, 0, 0, em.size);
        ctx.fillStyle = hg;
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.stroke();

        // Glossy heart specular glint
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.beginPath();
        ctx.ellipse(-em.size * 0.34, -em.size * 0.24, em.size * 0.14, em.size * 0.24, 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const sg = ctx.createRadialGradient(-em.size * 0.2, -em.size * 0.2, em.size * 0.08, 0, 0, em.size);
        sg.addColorStop(0, '#FFFBE0');
        sg.addColorStop(0.5, '#FFD43B');
        sg.addColorStop(1, '#E08F00');
        drawFivePointStar(ctx, 0, 0, em.size, em.size * 0.46);
        ctx.fillStyle = sg;
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = '#FFF7CC';
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Floating score, combo & golden bonus text popups
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.age += dt;
      if (ft.age >= ft.life) {
        floatingTexts.splice(i, 1);
        continue;
      }
      const p = ft.age / ft.life;
      const popIn = p < 0.16 ? lerp(0.55, 1.16, easeOutCubic(p / 0.16)) : lerp(1.16, 1.0, clamp((p - 0.16) / 0.18, 0, 1));
      const alpha = p < 0.70 ? 1 : 1 - (p - 0.70) / 0.30;
      const yOffset = -easeOutCubic(p) * ft.rise;

      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.translate(ft.x, ft.y + yOffset);
      ctx.scale(popIn, popIn);
      ctx.font = `900 ${ft.fontSize}px "Nunito", "Quicksand", "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.lineJoin = 'round';
      ctx.lineWidth = ft.isGolden ? 7 : ft.isCombo ? 6 : 5;
      ctx.strokeStyle = ft.strokeColor || 'rgba(255, 255, 255, 0.96)';
      ctx.shadowColor = ft.glowColor || 'rgba(62, 54, 108, 0.25)';
      ctx.shadowBlur = ft.isGolden ? 14 : 8;
      ctx.shadowOffsetY = 3;
      ctx.strokeText(ft.text, 0, 0);

      ctx.shadowColor = 'transparent';
      if (ft.isGolden) {
        const tg = ctx.createLinearGradient(0, -ft.fontSize * 0.55, 0, ft.fontSize * 0.55);
        tg.addColorStop(0, '#FFF59D');
        tg.addColorStop(0.45, '#FFC107');
        tg.addColorStop(1, '#E67700');
        ctx.fillStyle = tg;
      } else {
        ctx.fillStyle = ft.color;
      }
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }

    // 4. Victory pastel confetti & metallic gold-ribbon shower
    if (pendingSecondConfettiTimer > 0) {
      pendingSecondConfettiTimer -= dt;
      if (pendingSecondConfettiTimer <= 0) {
        spawnConfettiWave(42, false);
      }
    }

    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.age += dt;
      if (c.age >= c.life || c.y > viewH + 50) {
        confetti.splice(i, 1);
        continue;
      }
      const p = c.age / c.life;
      c.vy = Math.min(c.isRibbon ? 185 : 240, c.vy + (c.isRibbon ? 80 : 110) * dt);
      c.vx *= Math.pow(0.65, dt);
      c.x += (c.vx + Math.sin(c.age * c.swaySpeed + c.swayPhase) * (c.isRibbon ? 58 : 42)) * dt;
      c.y += c.vy * dt;
      c.rot += c.vRot * dt;

      const tumble = Math.cos(c.age * c.flipSpeed + c.flipPhase);
      const alpha = p < 0.78 ? 0.96 : (1 - (p - 0.78) / 0.22) * 0.96;

      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);

      if (c.isRibbon) {
        // Shimmering curved metallic gold ribbon strip
        const glint = 0.5 + 0.5 * tumble;
        const rg = ctx.createLinearGradient(-c.w * 0.5, 0, c.w * 0.5, 0);
        rg.addColorStop(0, '#E09200');
        rg.addColorStop(clamp(0.25 + glint * 0.45, 0.2, 0.8), '#FFF8C4');
        rg.addColorStop(1, '#F2B218');
        ctx.strokeStyle = rg;
        ctx.lineWidth = c.h;
        ctx.lineCap = 'round';
        ctx.beginPath();
        const wave = Math.sin(c.age * 7 + c.flipPhase) * 4.5;
        ctx.moveTo(-c.w * 0.5, -wave * 0.4);
        ctx.quadraticCurveTo(-c.w * 0.15, wave, 0, 0);
        ctx.quadraticCurveTo(c.w * 0.15, -wave, c.w * 0.5, wave * 0.4);
        ctx.stroke();
      } else {
        ctx.scale(1, Math.max(0.22, Math.abs(tumble)));
        ctx.fillStyle = c.color;
        if (c.isStar) {
          drawFourPointStar(ctx, 0, 0, c.w * 0.85, c.w * 0.34);
          ctx.fill();
        } else {
          roundRectPath(ctx, -c.w * 0.5, -c.h * 0.5, c.w, c.h, 2.5);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  // ===========================================================================
  // PUBLIC API METHODS
  // ===========================================================================

  function setHoverTile(tileId) {
    hoveredTileId = tileId === undefined ? null : tileId;
  }

  function hasActiveFlights() {
    return flights.length > 0;
  }

  function spawnFlyAnimation(tile, trayIndex, onArrive) {
    if (!tile) {
      if (typeof onArrive === 'function') onArrive();
      return;
    }

    // Grab exact cached screen rect, or compute from current layout
    const cached = boardScreenCache.get(tile.id) || getBoardTileRect(tile);
    const hoverLift = (hoverLiftMap.get(tile.id) || 0) * 4.5;

    flights.push({
      tileId: tile.id,
      tileType: tile.type,
      golden: Boolean(tile.golden),
      startX: cached.cx,
      startY: cached.cy - hoverLift,
      startW: cached.w,
      startH: cached.h,
      startDepth: cached.depth,
      fallbackTrayIndex: typeof trayIndex === 'number' ? trayIndex : 0,
      elapsed: 0,
      duration: 0.22,
      trailTimer: 0,
      onArrive: typeof onArrive === 'function' ? onArrive : null,
      done: false,
    });
  }

  function spawnTileFlips(tileIds) {
    if (!tileIds) return;
    const list = Array.isArray(tileIds) ? tileIds : [tileIds];
    for (const id of list) {
      if (id === null || id === undefined) continue;
      const existing = flipAnimMap.get(id);
      if (!existing || existing.age > existing.duration * 0.55) {
        flipAnimMap.set(id, {
          age: 0,
          duration: 0.34,
          sparkled: false,
        });
      }
    }
  }

  function spawnIceEffect(iceEvents) {
    if (!Array.isArray(iceEvents) || iceEvents.length === 0) return;

    for (const ev of iceEvents) {
      if (!ev) continue;
      const box =
        boardScreenCache.get(ev.tileId) ||
        getBoardTileRect({
          x: typeof ev.x === 'number' ? ev.x : 0,
          y: typeof ev.y === 'number' ? ev.y : 0,
          layer: typeof ev.layer === 'number' ? ev.layer : 0,
        });

      const remaining = typeof ev.remainingHits === 'number' ? ev.remainingHits : 0;
      const shattered = remaining <= 0;

      // Crisp icy shockwave ring
      rings.push({
        x: box.cx,
        y: box.cy,
        startR: box.w * 0.18,
        endR: box.w * (shattered ? 1.15 : 0.78),
        color: shattered ? '#9EEBFF' : '#6FD4FF',
        age: 0,
        life: shattered ? 0.42 : 0.32,
      });

      // Sparkling icy cyan crystal shards bursting outward
      const shardCount = shattered ? 18 : 10;
      for (let i = 0; i < shardCount; i++) {
        const ang = (i / shardCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.42;
        const speed = (shattered ? 95 : 65) + Math.random() * (shattered ? 145 : 90);
        spawnSparkleParticle(
          box.cx + (Math.random() - 0.5) * box.w * 0.55,
          box.cy + (Math.random() - 0.5) * box.h * 0.55,
          ICE_SHARD_COLORS[i % ICE_SHARD_COLORS.length],
          1,
          {
            angle: ang,
            speed,
            lift: shattered ? 70 : 45,
            size: (shattered ? 5.2 : 4.0) + Math.random() * 4.5,
            shape: 'shard',
            life: (shattered ? 0.55 : 0.42) + Math.random() * 0.25,
            gravity: 340,
            drag: 0.32,
            glow: i % 3 === 0,
          }
        );
      }

      // White & glacial-cyan frost sparkles
      const frostCount = shattered ? 12 : 6;
      for (let k = 0; k < frostCount; k++) {
        spawnSparkleParticle(
          box.cx + (Math.random() - 0.5) * box.w * 0.6,
          box.cy + (Math.random() - 0.5) * box.h * 0.6,
          k % 2 === 0 ? '#FFFFFF' : '#B8F3FF',
          shattered ? 1.0 : 0.72,
          {
            shape: k % 3 === 0 ? 'bubble' : 'star',
            size: 3.8 + Math.random() * 3.8,
            life: 0.45 + Math.random() * 0.25,
            gravity: 120,
            glow: true,
          }
        );
      }

      // Trigger crisp chilled micro-shake on partially cracked frozen tile
      if (!shattered && ev.tileId !== undefined && ev.tileId !== null) {
        iceShakeMap.set(ev.tileId, 1.0);
      }
    }
  }

  function spawnMatchBurst(trayIndices, tileType, points, combo, options = null) {
    const info = getTileInfo(tileType);
    const indices = Array.isArray(trayIndices) && trayIndices.length > 0 ? trayIndices : [0, 1, 2];
    const isGoldenBonus = Boolean(options && options.goldenBonus);

    let sumX = 0;
    let sumY = 0;

    for (const idx of indices) {
      const slot = getSlotCenter(idx);
      sumX += slot.cx;
      sumY += slot.cy;

      rings.push({
        x: slot.cx,
        y: slot.cy,
        startR: slot.w * 0.25,
        endR: slot.w * (isGoldenBonus ? 1.55 : 1.15),
        color: isGoldenBonus ? '#FFD038' : info.accent,
        age: 0,
        life: isGoldenBonus ? 0.55 : 0.42,
      });

      const burstPalette = isGoldenBonus
        ? ['#FFE875', '#FFD038', '#FFFBE0', '#FFA800', '#FFFFFF']
        : [info.accent, '#FFFFFF', '#FFE066', info.bg, '#FF85B3'];
      const perSlotParticles = isGoldenBonus ? 18 : 11;
      for (let k = 0; k < perSlotParticles; k++) {
        spawnSparkleParticle(
          slot.cx + (Math.random() - 0.5) * 18,
          slot.cy + (Math.random() - 0.5) * 18,
          burstPalette[k % burstPalette.length],
          isGoldenBonus ? 1.38 : 1.05,
          isGoldenBonus
            ? {
                shape: k % 3 === 0 ? 'bubble' : 'star',
                size: 5 + Math.random() * 6,
                life: 0.65 + Math.random() * 0.35,
                glow: true,
              }
            : null
        );
      }
    }

    const centerX = sumX / indices.length;
    const centerY = sumY / indices.length - layout.slotH * 0.45;

    if (isGoldenBonus) {
      // Huge golden starburst bloom & radiant triple rings at match center
      const burstY = sumY / indices.length;
      sunbursts.push({
        x: centerX,
        y: burstY,
        maxR: Math.max(layout.slotW * 2.4, 145),
        age: 0,
        life: 0.72,
      });

      rings.push({
        x: centerX,
        y: burstY,
        startR: 20,
        endR: Math.max(layout.slotW * 2.5, 165),
        color: '#FFF2A6',
        age: 0,
        life: 0.62,
      });

      for (let i = 0; i < 20; i++) {
        const ang = (i / 20) * Math.PI * 2;
        spawnSparkleParticle(centerX, burstY, i % 2 === 0 ? '#FFE875' : '#FFB800', 1, {
          angle: ang,
          speed: 140 + Math.random() * 140,
          lift: 65,
          size: 5.5 + Math.random() * 5,
          shape: 'star',
          life: 0.78 + Math.random() * 0.35,
          gravity: 160,
          glow: true,
        });
      }

      const clampedBonusX = clamp(centerX, 165, Math.max(165, viewW - 165));
      floatingTexts.push({
        x: clampedBonusX,
        y: centerY - (typeof combo === 'number' && combo >= 2 ? 72 : 42),
        text: '★ ALTIN BONUS! +1 İPUCU',
        color: '#FFB800',
        strokeColor: '#FFFDF2',
        glowColor: 'rgba(255, 186, 0, 0.58)',
        fontSize: viewW < 540 ? 19 : 25,
        rise: 94,
        age: 0,
        life: 1.75,
        isCombo: true,
        isGolden: true,
      });
    }

    if (typeof points === 'number' && points > 0) {
      floatingTexts.push({
        x: centerX,
        y: centerY,
        text: `+${points}`,
        color: isGoldenBonus ? '#F59F00' : info.accent,
        fontSize: isGoldenBonus ? 30 : 28,
        rise: 64,
        age: 0,
        life: 1.1,
        isCombo: false,
      });
    }

    if (typeof combo === 'number' && combo >= 2) {
      floatingTexts.push({
        x: centerX,
        y: centerY - 34,
        text: `KOMBO x${combo}!`,
        color: combo >= 4 ? '#FF4D79' : '#FF922B',
        fontSize: 24,
        rise: 78,
        age: 0,
        life: 1.25,
        isCombo: true,
      });
    }
  }

  function spawnShuffleAnimation() {
    shuffleAnim = {
      age: 0,
      duration: 0.5,
    };

    // Sprinkle lavender & gold shimmer sparkles across the board
    const palette = ['#B695FF', '#FFE066', '#7CE8FF', '#FFFFFF', '#FF99C8'];
    for (let i = 0; i < 18; i++) {
      const px = viewW * (0.24 + Math.random() * 0.52);
      const py = topOverlayInset + Math.random() * Math.max(120, layout.trayY - topOverlayInset - 40);
      spawnSparkleParticle(px, py, palette[i % palette.length], 0.72);
    }
  }

  function spawnVictoryConfetti() {
    spawnConfettiWave(68, false);
    pendingSecondConfettiTimer = 0.38;
  }

  function spawnGrandMedalCelebration() {
    // 1. Immediate aerial golden & pastel fireworks so the finale erupts right away!
    burstFireworkAt(viewW * 0.17, viewH * 0.24, 0);
    burstFireworkAt(viewW * 0.83, viewH * 0.22, 1);
    burstFireworkAt(viewW * 0.50, viewH * 0.16, 2);

    // 2. Launch 2 rising firework rockets right away
    launchFireworkRocket('left');
    launchFireworkRocket('right');

    // 3. Immediate shimmering golden hearts & stars scattered gracefully across the canvas
    for (let i = 0; i < 14; i++) {
      spawnFloatingGoldEmblem(true);
    }

    // 4. Rich immediate wave of pastel confetti + shimmering metallic gold ribbons
    spawnConfettiWave(76, true);

    // 5. Sustain multi-wave fireworks, floating hearts/stars & gold-ribbon confetti for ~6.4s
    grandCelebration = {
      active: true,
      elapsed: 0,
      duration: 6.4,
      nextFirework: 0.42,
      nextEmblem: 0.18,
      nextConfetti: 0.90,
    };
  }

  function hitTestTile(clientX, clientY, state) {
    if (!canvas || !state || !Array.isArray(state.tiles)) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;

    const px = ((clientX - rect.left) / rect.width) * viewW;
    const py = ((clientY - rect.top) / rect.height) * viewH;

    // Ensure layout matches current state
    computeLayout(state);

    // Filter board tiles, sorted TOPMOST first (exact inverse of painter's order)
    const boardTiles = state.tiles.filter((t) => t.state === 'board');
    boardTiles.sort((a, b) => {
      if (b.layer !== a.layer) return b.layer - a.layer;
      if (b.y !== a.y) return b.y - a.y;
      return b.x - a.x;
    });

    for (const tile of boardTiles) {
      const box = boardScreenCache.get(tile.id) || getBoardTileRect(tile);
      const lift = (hoverLiftMap.get(tile.id) || 0) * 4.5;
      const topY = box.y - lift;
      const bottomY = box.y + box.h + box.depth * 0.65 - lift;
      if (px >= box.x && px <= box.x + box.w && py >= topY && py <= bottomY) {
        return tile;
      }
    }
    return null;
  }

  function render(state, rawDt, rawTime) {
    if (!ctx) return;
    const dt = clamp(typeof rawDt === 'number' && Number.isFinite(rawDt) ? rawDt : 0.016, 0.001, 0.05);
    const time = typeof rawTime === 'number' && Number.isFinite(rawTime) ? rawTime : performance.now() * 0.001;

    // Auto-sync canvas backing resolution if container changed size after init
    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.round(rect.width || 0);
      const cssH = Math.round(rect.height || 0);
      if (cssW >= 100 && cssH >= 100 && (cssW !== viewW || cssH !== viewH)) {
        resize();
      }
    }

    // Detect level reset / transition / mid-game restart to clear stale visual maps cleanly
    if (state) {
      const levelChanged = lastLevelId !== null && state.levelId !== lastLevelId;
      const restarted =
        (lastStatus && lastStatus !== 'playing' && state.status === 'playing' && state.moves === 0) ||
        (state.moves === 0 && lastMoves > 0);
      if (levelChanged || restarted) {
        flights.length = 0;
        trayVisualMap.clear();
        hoverLiftMap.clear();
        undoPopMap.clear();
        flipAnimMap.clear();
        prevFaceDownMap.clear();
        iceShakeMap.clear();
        boardScreenCache.clear();
        prevTrayIds.clear();
        if (state.status === 'playing') {
          confetti.length = 0;
          fireworkRockets.length = 0;
          fireworkFlashes.length = 0;
          floatingEmblems.length = 0;
          sunbursts.length = 0;
          grandCelebration.active = false;
          pendingSecondConfettiTimer = 0;
        }
      }
      lastLevelId = state.levelId;
      lastStatus = state.status;
      lastMoves = typeof state.moves === 'number' ? state.moves : 0;
    }

    computeLayout(state);

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Airy pastel backdrop with floating bokeh & sparkles
    drawPastelBackdrop(time);

    const tileById = new Map();
    if (state && Array.isArray(state.tiles)) {
      for (const t of state.tiles) {
        tileById.set(t.id, t);
      }
    }

    // Track tiles returning from tray back to board (Undo pop-in)
    const currentTraySet = new Set(state && Array.isArray(state.tray) ? state.tray : []);
    for (const prevId of prevTrayIds) {
      if (!currentTraySet.has(prevId)) {
        const t = tileById.get(prevId);
        if (t && t.state === 'board') {
          undoPopMap.set(prevId, 1.0);
        }
      }
    }
    prevTrayIds = currentTraySet;

    // Advance shuffle animation
    if (shuffleAnim) {
      shuffleAnim.age += dt;
      if (shuffleAnim.age >= shuffleAnim.duration) {
        shuffleAnim = null;
      }
    }

    // 2. Layered 3D Board Tiles (painter's order: lowest layer first, back-to-front)
    boardScreenCache.clear();
    if (state && Array.isArray(state.tiles)) {
      const boardTiles = state.tiles.filter((t) => t.state === 'board');
      boardTiles.sort((a, b) => {
        if (a.layer !== b.layer) return a.layer - b.layer;
        if (a.y !== b.y) return a.y - b.y;
        return a.x - b.x;
      });

      const hoverLerpFactor = 1 - Math.exp(-18 * dt);

      for (const tile of boardTiles) {
        const box = getBoardTileRect(tile);
        boardScreenCache.set(tile.id, box);

        const isFrozen = (tile.iceHits || 0) > 0;
        const isPlayable = !tile.blocked && !isFrozen;
        const isHovered = isPlayable && hoveredTileId === tile.id && state.status === 'playing';
        const isHinted = isPlayable && state.hintTileId === tile.id && state.status === 'playing';

        // Auto-detect faceDown flipping true -> false between frames so flips ALWAYS animate seamlessly!
        const prevFaceDown = prevFaceDownMap.get(tile.id);
        const nowFaceDown = Boolean(tile.faceDown);
        if (prevFaceDown === true && !nowFaceDown && !flipAnimMap.has(tile.id)) {
          flipAnimMap.set(tile.id, {
            age: 0,
            duration: 0.34,
            sparkled: false,
          });
        }
        prevFaceDownMap.set(tile.id, nowFaceDown);

        // Smooth hover lift interpolation
        const prevLift = hoverLiftMap.get(tile.id) || 0;
        const nextLift = lerp(prevLift, isHovered ? 1 : 0, hoverLerpFactor);
        if (nextLift < 0.005) hoverLiftMap.delete(tile.id);
        else hoverLiftMap.set(tile.id, nextLift);

        let drawX = box.x;
        let drawY = box.y - nextLift * 4.5;
        let scale = 1 + nextLift * 0.032;
        let scaleX = 1;
        let scaleY = 1;
        let flipFlash = 0;
        let renderFaceDown = nowFaceDown;
        let rotation = 0;

        // 3D horizontal flip animation (~0.34s, scaleX: 1 -> 0 -> 1, switching back -> front at 0.5!)
        if (flipAnimMap.has(tile.id)) {
          const anim = flipAnimMap.get(tile.id);
          anim.age += dt;
          if (anim.age >= anim.duration) {
            flipAnimMap.delete(tile.id);
          } else {
            const ep = easeInOutQuad(clamp(anim.age / anim.duration, 0, 1));
            scaleX = Math.max(0.06, Math.abs(Math.cos(ep * Math.PI)));
            scaleY = 1 + Math.sin(ep * Math.PI) * 0.08;
            drawY -= Math.sin(ep * Math.PI) * 9.5;
            renderFaceDown = ep < 0.5;
            flipFlash = Math.max(0, 1 - Math.abs(ep - 0.5) / 0.16);

            // Soft white-gold reveal sparkle right at the midpoint!
            if (ep >= 0.5 && !anim.sparkled) {
              anim.sparkled = true;
              const revealCx = box.cx;
              const revealCy = drawY + box.h * 0.5;
              rings.push({
                x: revealCx,
                y: revealCy,
                startR: box.w * 0.15,
                endR: box.w * 0.78,
                color: tile.golden ? '#FFD43B' : '#FFF1B8',
                age: 0,
                life: 0.34,
              });
              const revealCount = tile.golden ? 11 : 7;
              for (let k = 0; k < revealCount; k++) {
                spawnSparkleParticle(
                  revealCx + (Math.random() - 0.5) * box.w * 0.45,
                  revealCy + (Math.random() - 0.5) * box.h * 0.45,
                  k % 2 === 0 ? '#FFFFFF' : '#FFE480',
                  0.68,
                  {
                    shape: 'star',
                    size: 3.6 + Math.random() * 3.4,
                    life: 0.42 + Math.random() * 0.22,
                    gravity: 95,
                    glow: true,
                  }
                );
              }
            }
          }
        }

        // Chilled micro-shiver when frozen tile is cracked
        if (iceShakeMap.has(tile.id)) {
          const rem = iceShakeMap.get(tile.id) - dt * 4.2;
          if (rem <= 0) {
            iceShakeMap.delete(tile.id);
          } else {
            iceShakeMap.set(tile.id, rem);
            drawX += Math.sin(rem * Math.PI * 6) * 3.5 * rem;
          }
        }

        // Gentle bounce for hinted tile
        if (isHinted) {
          const bounce = Math.abs(Math.sin(time * 5.2));
          drawY -= bounce * 5.5;
          scale += bounce * 0.035;
        }

        // Undo return pop-in animation
        if (undoPopMap.has(tile.id)) {
          const rem = undoPopMap.get(tile.id) - dt * 4.5;
          if (rem <= 0) {
            undoPopMap.delete(tile.id);
          } else {
            undoPopMap.set(tile.id, rem);
            scale += Math.sin(rem * Math.PI) * 0.14;
            drawY -= Math.sin(rem * Math.PI) * 6;
          }
        }

        // Playful shuffle ripple wave
        if (shuffleAnim) {
          const waveDelay = ((tile.x + tile.y * 0.65) * 0.025) % 0.18;
          const localP = clamp((shuffleAnim.age - waveDelay) / (shuffleAnim.duration - 0.18), 0, 1);
          if (localP > 0 && localP < 1) {
            const wave = Math.sin(localP * Math.PI);
            scale += wave * 0.12;
            drawY -= wave * 7.5;
            rotation += Math.sin(localP * Math.PI * 3) * 0.095 * wave;
          }
        }

        // Occasional ambient golden micro-sparkles on visible golden bonus tiles
        if (tile.golden && !renderFaceDown && !tile.blocked && particles.length < 220 && Math.random() < dt * 1.45) {
          particles.push({
            x: drawX + Math.random() * box.w,
            y: drawY + Math.random() * box.h * 0.85,
            vx: (Math.random() - 0.5) * 14,
            vy: -(18 + Math.random() * 24),
            size: 3.0 + Math.random() * 2.6,
            color: Math.random() < 0.45 ? '#FFFFFF' : '#FFE066',
            shape: 'star',
            age: 0,
            life: 0.45 + Math.random() * 0.25,
            rot: Math.random() * Math.PI,
            vRot: 3.5,
            gravity: -12,
            drag: 0.85,
            glow: true,
          });
        }

        drawGlossyTile(drawX, drawY, box.w, box.h, tile.type, {
          blocked: tile.blocked,
          blockedReason: tile.blockedReason || null,
          faceDown: renderFaceDown,
          iceHits: tile.iceHits || 0,
          golden: Boolean(tile.golden),
          tileId: tile.id,
          hoverAmt: nextLift,
          hinted: isHinted,
          depth: box.depth,
          scale,
          scaleX,
          scaleY,
          flipFlash,
          rotation,
          time,
          inTray: false,
        });
      }
    }

    // 3. Glossy 7-slot Tray Dock
    drawTrayDock(state, time);

    // Track which tile IDs are currently flying so they aren't double-drawn in tray
    const flyingIds = new Set();
    for (const f of flights) {
      flyingIds.add(f.tileId);
    }

    // 4. Tray Tiles with smooth horizontal slide (lerp) & landing settle pop
    if (state && Array.isArray(state.tray)) {
      const slideLerp = 1 - Math.exp(-16 * dt);
      const trayTileW = layout.slotW - 4;
      const trayTileH = layout.slotH - 6;
      const trayDepth = Math.max(4, trayTileH * 0.11);

      for (let i = 0; i < state.tray.length; i++) {
        const tid = state.tray[i];
        if (flyingIds.has(tid)) continue;

        const tile = tileById.get(tid);
        if (!tile) continue;

        const targetSlot = getSlotCenter(i);
        let vis = trayVisualMap.get(tid);
        if (!vis) {
          vis = { x: targetSlot.cx, y: targetSlot.cy, pop: 0 };
          trayVisualMap.set(tid, vis);
        } else {
          vis.x = lerp(vis.x, targetSlot.cx, slideLerp);
          vis.y = lerp(vis.y, targetSlot.cy, slideLerp);
          if (vis.pop > 0) {
            vis.pop = Math.max(0, vis.pop - dt * 6.5);
          }
        }

        const popScale = vis.pop > 0 ? 1 + Math.sin(vis.pop * Math.PI) * 0.12 : 1;

        drawGlossyTile(
          vis.x - trayTileW * 0.5,
          vis.y - trayTileH * 0.5 - trayDepth * 0.35,
          trayTileW,
          trayTileH,
          tile.type,
          {
            blocked: false,
            golden: Boolean(tile.golden),
            tileId: tile.id,
            depth: trayDepth,
            scale: popScale,
            time,
            inTray: true,
          }
        );
      }

      // Clean stale entries from trayVisualMap
      for (const tid of trayVisualMap.keys()) {
        if (!currentTraySet.has(tid)) {
          trayVisualMap.delete(tid);
        }
      }
    }

    // 5. Parabolic Flying Tiles (rendered on top of board & tray!)
    const arrivedCallbacks = [];
    const trayTileW = layout.slotW - 4;
    const trayTileH = layout.slotH - 6;

    for (let i = flights.length - 1; i >= 0; i--) {
      const f = flights[i];
      // If tile was undone back to board mid-flight, finish cleanly without drawing in flight
      const liveTile = tileById.get(f.tileId);
      if (liveTile && liveTile.state !== 'tray') {
        flights.splice(i, 1);
        if (f.onArrive && !f.done) {
          f.done = true;
          arrivedCallbacks.push(f.onArrive);
        }
        continue;
      }

      f.elapsed += dt;
      const rawP = clamp(f.elapsed / f.duration, 0, 1);

      // Dynamically follow current slot index in tray (handles rapid multi-clicks cleanly!)
      let targetIdx = f.fallbackTrayIndex;
      if (state && Array.isArray(state.tray)) {
        const liveIdx = state.tray.indexOf(f.tileId);
        if (liveIdx !== -1) targetIdx = liveIdx;
      }
      const targetSlot = getSlotCenter(targetIdx);

      const t = easeInOutQuad(rawP);
      const dx = targetSlot.cx - f.startX;
      const dy = targetSlot.cy - f.startY;
      const dist = Math.hypot(dx, dy);
      const arcHeight = clamp(dist * 0.24, 42, 92);

      const cx = lerp(f.startX, targetSlot.cx, t);
      const cy = lerp(f.startY, targetSlot.cy, t) - Math.sin(rawP * Math.PI) * arcHeight;
      const w = lerp(f.startW, trayTileW, t);
      const h = lerp(f.startH, trayTileH, t);
      const depth = lerp(f.startDepth, Math.max(4, trayTileH * 0.11), t);
      const scale = 1 + Math.sin(rawP * Math.PI) * 0.16;
      const rot = Math.sin(rawP * Math.PI) * (dx >= 0 ? 0.085 : -0.085);

      // Delicate pastel (or golden!) sparkle trail along flight arc
      f.trailTimer += dt;
      if (f.trailTimer >= 0.032 && rawP < 0.88) {
        f.trailTimer = 0;
        const info = getTileInfo(f.tileType);
        particles.push({
          x: cx + (Math.random() - 0.5) * 10,
          y: cy + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 28,
          vy: (Math.random() - 0.5) * 24 - 10,
          size: f.golden ? 4.2 + Math.random() * 2.8 : 3.5 + Math.random() * 2.5,
          color: f.golden ? (Math.random() < 0.5 ? '#FFF5B0' : '#FFD038') : (Math.random() < 0.5 ? '#FFFFFF' : info.accent),
          shape: 'star',
          age: 0,
          life: f.golden ? 0.32 : 0.24,
          rot: Math.random() * Math.PI,
          vRot: 4,
          glow: f.golden,
        });
      }

      drawGlossyTile(cx - w * 0.5, cy - h * 0.5, w, h, f.tileType, {
        blocked: false,
        golden: Boolean(f.golden),
        tileId: f.tileId,
        depth,
        scale,
        rotation: rot,
        extraShadow: Math.sin(rawP * Math.PI),
        time,
        inTray: false,
      });

      if (rawP >= 1) {
        flights.splice(i, 1);
        trayVisualMap.set(f.tileId, {
          x: targetSlot.cx,
          y: targetSlot.cy,
          pop: 1.0,
        });
        if (f.onArrive && !f.done) {
          f.done = true;
          arrivedCallbacks.push(f.onArrive);
        }
      }
    }

    // 6. Match bursts, ice shards, golden starbursts, floating popups, fireworks & confetti
    updateAndDrawEffects(dt, time);

    ctx.restore();

    // Trigger arrival callbacks after frame draw so state mutations are clean
    for (const cb of arrivedCallbacks) {
      try {
        cb();
      } catch (err) {
        console.error('Flight onArrive error:', err);
      }
    }
  }

  // Initial sizing
  resize();

  return {
    resize,
    hitTestTile,
    setHoverTile,
    spawnFlyAnimation,
    spawnTileFlips,
    spawnIceEffect,
    spawnMatchBurst,
    spawnShuffleAnimation,
    spawnVictoryConfetti,
    spawnGrandMedalCelebration,
    hasActiveFlights,
    render,
  };
}
