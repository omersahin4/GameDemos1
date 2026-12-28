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
  let prevTrayIds = new Set();

  // Active animations & effects
  const flights = [];
  const particles = [];
  const rings = [];
  const floatingTexts = [];
  const confetti = [];
  let shuffleAnim = null;
  let pendingSecondConfettiTimer = 0;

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

  function drawGlossyTile(x, y, w, h, tileType, opts = {}) {
    const {
      blocked = false,
      hoverAmt = 0,
      hinted = false,
      depth = Math.max(5, h * 0.13),
      scale = 1,
      rotation = 0,
      alpha = 1,
      extraShadow = 0,
      time = 0,
      inTray = false,
    } = opts;

    const info = getTileInfo(tileType);
    const radius = Math.max(8, w * 0.21);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x + w * 0.5, y + h * 0.5);
    if (rotation) ctx.rotate(rotation);
    if (scale !== 1) ctx.scale(scale, scale);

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

    // Warm golden hover rim glow
    if (hoverAmt > 0.02 && !blocked && !inTray) {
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
    if (hinted && !blocked && !inTray) {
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

    // 2. 3D Extruded Ceramic/Candy Lower Lip (Base)
    const lipGrad = ctx.createLinearGradient(lx, ly + h * 0.5, lx, ly + h + depth);
    lipGrad.addColorStop(0, mixHex(info.bg, '#E6D6CE', 0.35));
    lipGrad.addColorStop(0.55, mixHex(info.bg, info.accent, 0.24));
    lipGrad.addColorStop(1, mixHex(info.accent, '#B9A4C2', 0.55));

    roundRectPath(ctx, lx, ly + depth, w, h, radius);
    ctx.fillStyle = lipGrad;
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = rgbaFromHex(info.accent, 0.34);
    ctx.stroke();

    // 3. Rounded Cream-White / Ivory Glossy Tile Face with soft pastel tint
    const faceGrad = ctx.createLinearGradient(lx, ly, lx, ly + h);
    faceGrad.addColorStop(0, '#FFFFFF');
    faceGrad.addColorStop(0.52, '#FFFDFC');
    faceGrad.addColorStop(1, mixHex('#FFFFFF', info.bg, 0.92));

    roundRectPath(ctx, lx, ly, w, h, radius);
    ctx.fillStyle = faceGrad;
    ctx.fill();

    // Subtle pastel inner tint border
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

    // 5. Frosted dim overlay for blocked tiles so open tiles pop brightly!
    if (blocked) {
      // Dim face + visible 3D lip cleanly
      roundRectPath(ctx, lx, ly, w, h + depth, radius);
      ctx.fillStyle = 'rgba(65, 80, 120, 0.36)';
      ctx.fill();

      // Subtle cool mist veil to gently mute icon saturation
      roundRectPath(ctx, lx, ly, w, h, radius);
      ctx.fillStyle = 'rgba(130, 148, 188, 0.14)';
      ctx.fill();
    }

    // 6. Hint golden sparkle stars orbiting corners
    if (hinted && !blocked && !inTray) {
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

  function spawnSparkleParticle(x, y, color, speedScale = 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (65 + Math.random() * 145) * speedScale;
    const shapes = ['star', 'bubble', 'dot'];
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40 * speedScale,
      size: 4 + Math.random() * 6,
      color,
      shape: shapes[Math.floor(Math.random() * shapes.length)],
      age: 0,
      life: 0.48 + Math.random() * 0.34,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 8,
    });
  }

  function spawnConfettiWave(count) {
    const origins = [viewW * 0.2, viewW * 0.5, viewW * 0.8];
    for (let i = 0; i < count; i++) {
      const originX = origins[i % origins.length] + (Math.random() - 0.5) * viewW * 0.28;
      confetti.push({
        x: originX,
        y: -15 - Math.random() * 90,
        vx: (Math.random() - 0.5) * 140,
        vy: 75 + Math.random() * 155,
        w: 7 + Math.random() * 7,
        h: 4 + Math.random() * 5,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 7,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 2.2 + Math.random() * 2.5,
        flipPhase: Math.random() * Math.PI * 2,
        flipSpeed: 4 + Math.random() * 5,
        age: 0,
        life: 3.6 + Math.random() * 1.8,
        isStar: i % 7 === 0,
      });
    }
  }

  function updateAndDrawEffects(dt) {
    // 1. Expanding match rings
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

    // 2. Sparkle / bubble burst particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.age += dt;
      if (pt.age >= pt.life) {
        particles.splice(i, 1);
        continue;
      }
      const p = pt.age / pt.life;
      pt.vy += 260 * dt;
      pt.vx *= Math.pow(0.28, dt);
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rot += pt.vRot * dt;

      const alpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
      const sz = pt.size * (1 - p * 0.42);

      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);

      if (pt.shape === 'star') {
        ctx.fillStyle = pt.color;
        drawFourPointStar(ctx, 0, 0, sz * 1.25, sz * 0.42);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        drawFourPointStar(ctx, 0, 0, sz * 0.6, sz * 0.22);
        ctx.fill();
      } else if (pt.shape === 'bubble') {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(0, 0, sz * 0.75, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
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

    // 3. Floating score & combo text popups
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.age += dt;
      if (ft.age >= ft.life) {
        floatingTexts.splice(i, 1);
        continue;
      }
      const p = ft.age / ft.life;
      const popIn = p < 0.16 ? lerp(0.55, 1.14, easeOutCubic(p / 0.16)) : lerp(1.14, 1.0, clamp((p - 0.16) / 0.18, 0, 1));
      const alpha = p < 0.68 ? 1 : 1 - (p - 0.68) / 0.32;
      const yOffset = -easeOutCubic(p) * ft.rise;

      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.translate(ft.x, ft.y + yOffset);
      ctx.scale(popIn, popIn);
      ctx.font = `800 ${ft.fontSize}px "Nunito", "Quicksand", "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Soft candy shadow + crisp white border + bright accent fill
      ctx.lineJoin = 'round';
      ctx.lineWidth = ft.isCombo ? 6 : 5;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.shadowColor = 'rgba(62, 54, 108, 0.25)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;
      ctx.strokeText(ft.text, 0, 0);

      ctx.shadowColor = 'transparent';
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }

    // 4. Victory pastel confetti shower
    if (pendingSecondConfettiTimer > 0) {
      pendingSecondConfettiTimer -= dt;
      if (pendingSecondConfettiTimer <= 0) {
        spawnConfettiWave(42);
      }
    }

    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.age += dt;
      if (c.age >= c.life || c.y > viewH + 40) {
        confetti.splice(i, 1);
        continue;
      }
      const p = c.age / c.life;
      c.vy = Math.min(240, c.vy + 110 * dt);
      c.vx *= Math.pow(0.65, dt);
      c.x += (c.vx + Math.sin(c.age * c.swaySpeed + c.swayPhase) * 42) * dt;
      c.y += c.vy * dt;
      c.rot += c.vRot * dt;

      const tumble = Math.cos(c.age * c.flipSpeed + c.flipPhase);
      const alpha = p < 0.78 ? 0.95 : (1 - (p - 0.78) / 0.22) * 0.95;

      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.scale(1, Math.max(0.22, Math.abs(tumble)));
      ctx.fillStyle = c.color;
      if (c.isStar) {
        drawFourPointStar(ctx, 0, 0, c.w * 0.85, c.w * 0.34);
        ctx.fill();
      } else {
        roundRectPath(ctx, -c.w * 0.5, -c.h * 0.5, c.w, c.h, 2.5);
        ctx.fill();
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

  function spawnMatchBurst(trayIndices, tileType, points, combo) {
    const info = getTileInfo(tileType);
    const indices = Array.isArray(trayIndices) && trayIndices.length > 0 ? trayIndices : [0, 1, 2];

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
        endR: slot.w * 1.15,
        color: info.accent,
        age: 0,
        life: 0.42,
      });

      const burstPalette = [info.accent, '#FFFFFF', '#FFE066', info.bg, '#FF85B3'];
      for (let k = 0; k < 11; k++) {
        spawnSparkleParticle(
          slot.cx + (Math.random() - 0.5) * 14,
          slot.cy + (Math.random() - 0.5) * 14,
          burstPalette[k % burstPalette.length],
          1.05
        );
      }
    }

    const centerX = sumX / indices.length;
    const centerY = sumY / indices.length - layout.slotH * 0.45;

    if (typeof points === 'number' && points > 0) {
      floatingTexts.push({
        x: centerX,
        y: centerY,
        text: `+${points}`,
        color: info.accent,
        fontSize: 28,
        rise: 64,
        age: 0,
        life: 1.05,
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
    spawnConfettiWave(68);
    pendingSecondConfettiTimer = 0.38;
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
        boardScreenCache.clear();
        prevTrayIds.clear();
        if (state.status === 'playing') {
          confetti.length = 0;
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

        const isOpen = !tile.blocked;
        const isHovered = isOpen && hoveredTileId === tile.id && state.status === 'playing';
        const isHinted = isOpen && state.hintTileId === tile.id && state.status === 'playing';

        // Smooth hover lift interpolation
        const prevLift = hoverLiftMap.get(tile.id) || 0;
        const nextLift = lerp(prevLift, isHovered ? 1 : 0, hoverLerpFactor);
        if (nextLift < 0.005) hoverLiftMap.delete(tile.id);
        else hoverLiftMap.set(tile.id, nextLift);

        let drawY = box.y - nextLift * 4.5;
        let scale = 1 + nextLift * 0.032;
        let rotation = 0;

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

        drawGlossyTile(box.x, drawY, box.w, box.h, tile.type, {
          blocked: tile.blocked,
          hoverAmt: nextLift,
          hinted: isHinted,
          depth: box.depth,
          scale,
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

      // Delicate pastel sparkle trail along flight arc
      f.trailTimer += dt;
      if (f.trailTimer >= 0.032 && rawP < 0.88) {
        f.trailTimer = 0;
        const info = getTileInfo(f.tileType);
        particles.push({
          x: cx + (Math.random() - 0.5) * 10,
          y: cy + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 28,
          vy: (Math.random() - 0.5) * 24 - 10,
          size: 3.5 + Math.random() * 2.5,
          color: Math.random() < 0.5 ? '#FFFFFF' : info.accent,
          shape: 'star',
          age: 0,
          life: 0.24,
          rot: Math.random() * Math.PI,
          vRot: 4,
        });
      }

      drawGlossyTile(cx - w * 0.5, cy - h * 0.5, w, h, f.tileType, {
        blocked: false,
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

    // 6. Match bursts, sparkles, floating score/combo popups & victory confetti
    updateAndDrawEffects(dt);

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
    spawnMatchBurst,
    spawnShuffleAnimation,
    spawnVictoryConfetti,
    hasActiveFlights,
    render,
  };
}
