// Roket Atölyesi — Gerçekçi 2D Aerodinamik ve Uçuş Fiziği Motoru
// Yerel roket koordinatları: cm (x = 0 eksen, +y burun/yukarı, -y kuyruk/aşağı)
// Dünya uçuş koordinatları: metre (x yatay +sağ, y irtifa +yukarı)
// Açı (angle): radyan, 0 = dik yukarı (+y), pozitif açı saat yönünde (sağa eğim)

import { PARTS_BY_ID } from './parts.js';

const GRAVITY = 9.81; // m/s^2
const RHO_SEA_LEVEL = 1.225; // kg/m^3
const SCALE_HEIGHT = 8500; // m (atmosfer yoğunluk ölçek yüksekliği)
const LAUNCH_ROD_HEIGHT = 1.5; // m (fırlatma çubuğu kılavuz mesafesi)
const SUBSTEPS = 4;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function getPlacedEntries(placedParts) {
  if (!Array.isArray(placedParts)) return [];
  const entries = [];
  for (const item of placedParts) {
    if (!item || typeof item !== 'object') continue;
    const def = PARTS_BY_ID[item.partId];
    if (!def) continue;
    entries.push({
      uid: item.uid || '',
      partId: item.partId,
      x: Number.isFinite(item.x) ? item.x : 0,
      y: Number.isFinite(item.y) ? item.y : 0,
      side: item.side || 'center',
      def,
    });
  }
  return entries;
}

/**
 * Verilen parça yerleşimi ve kalan yakıt oranına göre anlık kütle, CoM, CoP ve eylemsizlik momenti hesaplar.
 */
function computeMassAndAero(entries, fuelRatio = 1) {
  const ratio = clamp(fuelRatio, 0, 1);

  let dryMass = 0;
  let fuelMass = 0;
  let totalMass = 0;
  let sumMX = 0;
  let sumMY = 0;

  // Aerodinamik Basınç Merkezi (CoP) ağırlıkları (Barrowman yaklaşımı)
  let sumAeroW = 0;
  let sumAeroWX = 0;
  let sumAeroWY = 0;

  let totalThrust = 0;
  let weightedMotorX = 0;
  let maxBurnTime = 0;
  let totalImpulse = 0;

  let bodyDrag = 0;
  let bodyCount = 0;
  let noseDrag = 0;
  let noseCount = 0;
  let extraDrag = 0;
  let maxCoreWidthCm = 0;

  let finCount = 0;
  let totalFinArea = 0;
  let totalFinLift = 0;
  let finMomentX = 0;
  let finAbsX = 0;

  let totalChuteArea = 0;
  let servoGain = 0;
  let hasBody = false;
  let hasMotor = false;
  let hasNose = false;
  let hasParachute = false;
  let hasServo = false;
  let fuelType = null;
  let dominantMotorThrust = 0;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const entry of entries) {
    const { def, x, y } = entry;
    const partFuel = (def.fuelMass || 0) * ratio;
    const partMass = Math.max(0.001, (def.mass || 0) + partFuel);

    dryMass += def.mass || 0;
    fuelMass += partFuel;
    totalMass += partMass;
    sumMX += partMass * x;
    sumMY += partMass * y;

    const halfW = (def.width || 6) * 0.5;
    const halfH = (def.height || 6) * 0.5;
    if (x - halfW < minX) minX = x - halfW;
    if (x + halfW > maxX) maxX = x + halfW;
    if (y - halfH < minY) minY = y - halfH;
    if (y + halfH > maxY) maxY = y + halfH;

    switch (def.category) {
      case 'body': {
        hasBody = true;
        bodyCount += 1;
        bodyDrag += def.dragCd || 0.2;
        if (def.width > maxCoreWidthCm) maxCoreWidthCm = def.width;
        // Gövdenin yanal aerodinamik kaldırma ağırlığı
        const bodyWeight = 0.9 * ((def.width * def.height) / 400);
        sumAeroW += bodyWeight;
        sumAeroWX += bodyWeight * x;
        sumAeroWY += bodyWeight * y;
        break;
      }
      case 'nose': {
        hasNose = true;
        noseCount += 1;
        noseDrag += def.dragCd || 0.35;
        if (def.width > maxCoreWidthCm) maxCoreWidthCm = def.width;
        // Barrowman burun normal kuvvet katsayısı (Cn_alpha ≈ 2.0)
        const noseWeight = 1.9;
        const noseCopY = y - def.height * 0.1;
        sumAeroW += noseWeight;
        sumAeroWX += noseWeight * x;
        sumAeroWY += noseWeight * noseCopY;
        break;
      }
      case 'motor': {
        hasMotor = true;
        const thrust = def.thrust || 0;
        totalThrust += thrust;
        weightedMotorX += thrust * x;
        if ((def.burnTime || 0) > maxBurnTime) maxBurnTime = def.burnTime || 0;
        totalImpulse += thrust * (def.burnTime || 0);
        if (thrust >= dominantMotorThrust) {
          dominantMotorThrust = thrust;
          fuelType = def.fuelType || 'water';
        }
        extraDrag += def.dragCd || 0.04;
        // Motor nozulunun ufak aerodinamik katkısı
        const motorWeight = 0.25;
        sumAeroW += motorWeight;
        sumAeroWX += motorWeight * x;
        sumAeroWY += motorWeight * y;
        break;
      }
      case 'fin': {
        finCount += 1;
        const area = def.finArea || 60;
        const slope = def.liftSlope || 1.0;
        totalFinArea += area;
        // Her bir finin aerodinamik kaldırma ağırlığı
        const finWeight = (area * slope) / 8.0;
        totalFinLift += finWeight;
        // Fin basınç merkezi geometrik merkezin hafif gerisinde
        const finCopY = y - def.height * 0.08;
        sumAeroW += finWeight;
        sumAeroWX += finWeight * x;
        sumAeroWY += finWeight * finCopY;

        finMomentX += x * area;
        finAbsX += Math.abs(x) * area;
        extraDrag += def.dragCd || 0.03;
        break;
      }
      case 'parachute': {
        hasParachute = true;
        totalChuteArea += def.chuteArea || 0.16;
        extraDrag += def.dragCd || 0.01;
        break;
      }
      case 'servo': {
        hasServo = true;
        // Birden fazla servo takılırsa azalan verimle toplansın
        servoGain = Math.max(servoGain, def.servoGain || 0) + Math.min(servoGain, def.servoGain || 0) * 0.35;
        extraDrag += def.dragCd || 0.01;
        break;
      }
      default:
        extraDrag += def.dragCd || 0.02;
        break;
    }
  }

  if (!Number.isFinite(minX)) {
    minX = -10;
    maxX = 10;
    minY = -20;
    maxY = 20;
  }

  const comX = totalMass > 0 ? sumMX / totalMass : 0;
  const comY = totalMass > 0 ? sumMY / totalMass : 0;

  // Hiç aerodinamik parça yoksa varsayılan olarak üst merkeze yakın
  const copX = sumAeroW > 0 ? sumAeroWX / sumAeroW : comX;
  const copY = sumAeroW > 0 ? sumAeroWY / sumAeroW : comY + 12;

  const stabilityMargin = comY - copY;

  // Eylemsizlik momenti I (kg*m^2)
  let momentOfInertia = 0;
  for (const entry of entries) {
    const { def, x, y } = entry;
    const partMass = Math.max(0.001, (def.mass || 0) + (def.fuelMass || 0) * ratio);
    const dx = (x - comX) * 0.01;
    const dy = (y - comY) * 0.01;
    const wM = (def.width || 6) * 0.01;
    const hM = (def.height || 6) * 0.01;
    momentOfInertia += partMass * (dx * dx + dy * dy + (wM * wM + hM * hM) / 12);
  }
  momentOfInertia = Math.max(0.003, momentOfInertia);

  // Sürtünme katsayısı (burun takılı değilse düz açık tüp çok yüksek sürtünme üretir)
  const avgBodyDrag = bodyCount > 0 ? bodyDrag / bodyCount : 0.35;
  const avgNoseDrag = noseCount > 0 ? noseDrag / noseCount : 0.82;
  const dragCd = avgBodyDrag + avgNoseDrag + extraDrag;

  // Referans ön kesit alanı (m^2)
  const effectiveWidthCm = maxCoreWidthCm > 0 ? maxCoreWidthCm : 9;
  const radiusM = (effectiveWidthCm * 0.01) * 0.5;
  const referenceArea = Math.PI * radiusM * radiusM;

  // Fin asimetrisi (-1 .. +1 arası normalize değer; 0 = tam simetrik)
  // Ayrıca tüm finler aynı x tarafındaysa (örn. tek fin) güçlü asimetri üretir.
  let finAsymmetry = 0;
  if (finCount > 0 && totalFinArea > 0) {
    const meanFinOffsetX = finMomentX / totalFinArea - comX;
    // Referans yarıçap (~10 cm) üzerinden normalize
    finAsymmetry = clamp(meanFinOffsetX / 10, -2, 2);
    if (finAbsX === 0 && Math.abs(meanFinOffsetX) < 0.01) {
      finAsymmetry = 0;
    }
  }

  const motorOffsetX = totalThrust > 0 ? weightedMotorX / totalThrust : 0;
  const effectiveBurnTime = totalThrust > 0 ? totalImpulse / totalThrust : maxBurnTime;

  return {
    totalMass,
    dryMass,
    fuelMass,
    comX,
    comY,
    copX,
    copY,
    stabilityMargin,
    totalThrust,
    burnTime: effectiveBurnTime,
    dragCd,
    referenceArea,
    hasBody,
    hasMotor,
    hasNose,
    hasParachute,
    hasServo,
    servoGain,
    hasFins: finCount > 0,
    finCount,
    totalFinArea,
    totalFinLift,
    finAsymmetry,
    motorOffsetX,
    totalChuteArea,
    fuelType,
    momentOfInertia,
    bounds: { minX, maxX, minY, maxY },
  };
}

export function analyzeRocket(placedParts) {
  const entries = getPlacedEntries(placedParts);
  const m = computeMassAndAero(entries, 1);

  const errors = [];
  const warnings = [];

  if (!m.hasBody) {
    errors.push('Roket için en az bir Gövde eklemelisin.');
  }
  if (!m.hasMotor) {
    errors.push('Fırlatma için en az bir Motor eklemelisin.');
  }

  const twr = m.totalMass > 0 ? m.totalThrust / (m.totalMass * GRAVITY) : 0;

  if (m.hasMotor && twr < 1.05) {
    warnings.push('İtki/Ağırlık (TWR) çok düşük — roket yerden kalkamayabilir.');
  }
  if (!m.hasNose && m.hasBody) {
    warnings.push('Burun konisi yok — hava direnci çok yüksek olacak.');
  }
  if (!m.hasFins && m.hasBody) {
    warnings.push('Fin yok! Roket havada dengesini kaybedip takla atabilir.');
  }

  // 3-bölge sezgisel CoM/CoP denge değerlendirmesi (Kırmızı / Sarı / Yeşil)
  const margin = m.stabilityMargin;
  let stabilityZone = 'green';
  let stabilityGauge = 0.5;
  let stabilityLabel = 'İdeal Denge';
  let stabilityTip = 'Düz ve kararlı uçar.';

  if (margin <= 0) {
    stabilityZone = 'red';
    stabilityGauge = clamp(0.24 + (margin / 24) * 0.20, 0.04, 0.24);
    stabilityLabel = 'Takla Riski!';
    stabilityTip = 'Finleri gövdenin altına çek!';
  } else if (margin < 8) {
    stabilityZone = 'yellow';
    stabilityGauge = 0.25 + (margin / 8) * 0.13;
    stabilityLabel = 'Sınırda';
    stabilityTip = 'Finleri biraz aşağı çek.';
  } else if (margin <= 32) {
    stabilityZone = 'green';
    stabilityGauge = 0.38 + ((margin - 8) / 24) * 0.30;
    stabilityLabel = 'İdeal Denge';
    stabilityTip = 'Düz ve kararlı uçar.';
  } else if (margin <= 52) {
    stabilityZone = 'yellow';
    stabilityGauge = 0.68 + ((margin - 32) / 20) * 0.14;
    stabilityLabel = 'Fazla Uzak';
    stabilityTip = 'Finler çok aşağıda, biraz yukarı al.';
  } else {
    stabilityZone = 'red';
    stabilityGauge = clamp(0.83 + ((margin - 52) / 28) * 0.13, 0.83, 0.96);
    stabilityLabel = 'Fazla Uzak';
    stabilityTip = 'Finler çok aşağıda, biraz yukarı al.';
  }

  // Kritik yapısal dengesizlik kontrolleri (her zaman kırmızı)
  if (!m.hasFins) {
    stabilityZone = 'red';
    stabilityGauge = Math.min(stabilityGauge, 0.14);
    stabilityLabel = 'Takla Riski!';
    stabilityTip = 'Gövdenin altına simetrik fin ekle!';
  } else if (Math.abs(m.finAsymmetry) >= 0.35) {
    stabilityZone = 'red';
    stabilityGauge = Math.min(stabilityGauge, 0.2);
    stabilityLabel = 'Takla Riski!';
    stabilityTip = 'Finler asimetrik, karşılıklı dengele!';
  } else if (m.hasMotor && (Math.abs(m.motorOffsetX) > 3 || Math.abs(m.motorOffsetX - m.comX) > 3)) {
    stabilityZone = 'red';
    stabilityGauge = Math.min(stabilityGauge, 0.18);
    stabilityLabel = 'Takla Riski!';
    stabilityTip = 'Motor eksen dışı, merkeze hizala!';
  }

  let stabilityStatus = 'stable';
  if (stabilityZone === 'red') {
    stabilityStatus = 'unstable';
    warnings.push(stabilityTip);
  } else if (stabilityZone === 'yellow') {
    stabilityStatus = 'marginal';
    warnings.push(stabilityTip);
  }

  if (m.hasFins && Math.abs(m.finAsymmetry) > 0.2 && Math.abs(m.finAsymmetry) < 0.35) {
    warnings.push('Asimetrik fin yerleşimi roketin yana dönmesine yol açar.');
  }
  if (m.hasMotor && Math.abs(m.motorOffsetX - m.comX) > 1.5 && Math.abs(m.motorOffsetX) <= 3) {
    warnings.push('Motor eksen dışı! Merkez çizgisine (x = 0) hizala.');
  }
  if (!m.hasParachute && m.hasBody && m.hasMotor) {
    warnings.push('Paraşüt yok — inişte roket sert çakılacak (+%40 bonus kaçıyor).');
  }

  const valid = errors.length === 0;

  return {
    valid,
    errors,
    warnings,
    totalMass: round3(m.totalMass),
    dryMass: round3(m.dryMass),
    fuelMass: round3(m.fuelMass),
    comX: round2(m.comX),
    comY: round2(m.comY),
    copX: round2(m.copX),
    copY: round2(m.copY),
    stabilityMargin: round2(m.stabilityMargin),
    stabilityStatus,
    stabilityZone,
    stabilityGauge: round3(stabilityGauge),
    stabilityLabel,
    stabilityTip,
    twr: round2(twr),
    totalThrust: round2(m.totalThrust),
    burnTime: round2(m.burnTime),
    dragCd: round3(m.dragCd),
    hasMotor: m.hasMotor,
    hasBody: m.hasBody,
    hasParachute: m.hasParachute,
    hasServo: m.hasServo,
    servoGain: round2(m.servoGain),
    hasFins: m.hasFins,
    finCount: m.finCount,
    finAsymmetry: round3(m.finAsymmetry),
    motorOffsetX: round2(m.motorOffsetX),
    bounds: {
      minX: round2(m.bounds.minX),
      maxX: round2(m.bounds.maxX),
      minY: round2(m.bounds.minY),
      maxY: round2(m.bounds.maxY),
    },
    referenceArea: m.referenceArea,
    totalFinArea: m.totalFinArea,
    totalChuteArea: m.totalChuteArea,
    fuelType: m.fuelType || 'water',
    momentOfInertia: m.momentOfInertia,
  };
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function round3(n) {
  return Math.round(n * 1000) / 1000;
}

function generateSkyPickups(wind) {
  const pickups = [];
  let nextId = 1;
  const windSign = wind >= 0 ? 1 : -1;
  // Rüzgâra hafifçe eğilen yükseliş yayı + merkez eksen hedefleri
  const pushPickup = (type, x, y, value) => {
    pickups.push({
      id: `pk_${nextId++}`,
      type,
      x: round2(x),
      y: round2(y),
      radius: type === 'booster' ? 6.5 : 5.5,
      value: Math.round(value),
      collected: false,
    });
  };

  // 1) Alçak gökyüzü (Su roketi irtifası: 22m – 85m)
  // Başlangıç su roketi ile dahi hem altın puan topu hem turbo booster yakalanabilir!
  pushPickup('orb', 0, 23, 15);
  pushPickup('booster', -windSign * 1.2, 39, 26);
  pushPickup('orb', -windSign * 2.5, 56, 20);
  pushPickup('orb', windSign * 9.5, 48, 20);
  pushPickup('orb', -windSign * 1.8, 76, 25);

  // 2) Orta-alçak gökyüzü (Yüksek basınçlı su & A-Sınıfı: 95m – 330m)
  const midLowPlan = [
    { y: 105, type: 'orb', x: -windSign * 2.5, val: 28 },
    { y: 132, type: 'orb', x: windSign * 11, val: 30 },
    { y: 155, type: 'booster', x: -windSign * 3.2, val: 30 },
    { y: 195, type: 'orb', x: -windSign * 2.0, val: 35 },
    { y: 240, type: 'orb', x: 1.5, val: 40 },
    { y: 285, type: 'booster', x: -windSign * 3.8, val: 33 },
    { y: 325, type: 'orb', x: -windSign * 1.5, val: 45 },
  ];
  for (const item of midLowPlan) {
    pushPickup(item.type, item.x, item.y, item.val);
  }

  // 3) Orta-yüksek gökyüzü (B & C Sınıfı: 380m – 1450m)
  const midHighPlan = [
    { y: 390, type: 'orb', x: -windSign * 4.0, val: 50 },
    { y: 465, type: 'orb', x: 0.8, val: 55 },
    { y: 540, type: 'booster', x: -windSign * 2.5, val: 36 },
    { y: 635, type: 'orb', x: -windSign * 5.0, val: 62 },
    { y: 740, type: 'orb', x: 0, val: 68 },
    { y: 855, type: 'booster', x: -windSign * 1.8, val: 38 },
    { y: 970, type: 'orb', x: 1.2, val: 76 },
    { y: 1110, type: 'orb', x: -windSign * 2.5, val: 84 },
    { y: 1260, type: 'booster', x: 0.5, val: 40 },
    { y: 1410, type: 'orb', x: -1.2, val: 92 },
  ];
  for (const item of midHighPlan) {
    pushPickup(item.type, item.x, item.y, item.val);
  }

  // 4) Stratosfer & Uzay (Hibrit sınıfı: 1580m – 2600m)
  const spacePlan = [
    { y: 1590, type: 'orb', x: 0, val: 98 },
    { y: 1780, type: 'booster', x: 1.0, val: 42 },
    { y: 1970, type: 'orb', x: -1.5, val: 105 },
    { y: 2180, type: 'orb', x: 1.2, val: 112 },
    { y: 2380, type: 'booster', x: 0, val: 45 },
    { y: 2580, type: 'orb', x: 0, val: 120 },
  ];
  for (const item of spacePlan) {
    pushPickup(item.type, item.x, item.y, item.val);
  }

  return pickups;
}

export function createFlightState(placedParts, prevHighScore = 0, windSpeed = null) {
  const clonedParts = Array.isArray(placedParts)
    ? placedParts.map((p) => ({ ...p }))
    : [];
  const analysis = analyzeRocket(clonedParts);

  // Varsayılan rüzgâr: gerçekçi hafif yanal meltem (1.0 – 1.9 m/s, rastgele yön)
  let wind = windSpeed;
  if (wind === null || wind === undefined || !Number.isFinite(wind)) {
    const dir = Math.random() < 0.5 ? -1 : 1;
    wind = round2(dir * (1.0 + Math.random() * 0.9));
  }

  return {
    phase: 'pad',
    time: 0,
    flightTime: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: 0,
    omega: 0,
    fuelLeft: analysis.fuelMass,
    fuelMax: analysis.fuelMass,
    fuelType: analysis.fuelType || 'water',
    wind,
    maxAltitude: 0,
    maxSpeed: 0,
    prevHighScore: Number.isFinite(prevHighScore) ? Math.max(0, prevHighScore) : 0,
    newHighScoreTriggered: false,
    parachuteDeployed: false,
    chuteOpenProgress: 0,
    servoActive: false,
    servoDeflection: 0,
    tumbled: false,
    maxTiltDeg: 0,
    impactSpeed: 0,
    safeLanding: false,
    pickups: generateSkyPickups(wind),
    skyPoints: 0,
    orbsCollected: 0,
    boostersCollected: 0,
    boostFlashTimer: 0,
    comX: analysis.comX,
    comY: analysis.comY,
    copX: analysis.copX,
    copY: analysis.copY,
    stabilityMargin: analysis.stabilityMargin,
    currentThrust: 0,
    currentMass: analysis.totalMass,
    analysis,
    placedParts: clonedParts,
    summary: null,
    launchCountdown: 0.35,
    _entries: getPlacedEntries(clonedParts),
    _burnElapsed: 0,
    _leftPad: false,
  };
}

export function deployParachute(flight) {
  if (!flight || !flight.analysis) return false;
  if (!flight.analysis.hasParachute) return false;
  if (flight.parachuteDeployed) return false;
  if (flight.phase === 'pad' || flight.phase === 'landed' || flight.phase === 'crashed') {
    return false;
  }
  if (flight.y < 1.5) return false;

  flight.parachuteDeployed = true;
  flight.phase = 'chute';
  flight.servoActive = false;
  flight.servoDeflection = 0;
  return true;
}

export function computeFlightSummary(flight) {
  const maxAltitude = Math.max(0, Math.round(flight.maxAltitude * 10) / 10);
  const maxSpeed = Math.max(0, Math.round(flight.maxSpeed * 10) / 10);
  const flightTime = Math.max(0, Math.round(flight.flightTime * 10) / 10);
  const newHighScore = Boolean(flight.newHighScoreTriggered);
  const safeLanding = Boolean(flight.safeLanding);
  const tumbled = Boolean(flight.tumbled);

  // Kademeli irtifa puanı:
  // 0-100m: ~0.95 P/m (starter su roketi ~55m -> ~52 P + rekor bonusu ~38 P = ~90 P)
  // 100-500m: ~0.55 P/m
  // 500-1500m: ~0.36 P/m
  // 1500m+: ~0.26 P/m
  let rawAltPts = 0;
  if (maxAltitude <= 100) {
    rawAltPts = maxAltitude * 0.95;
  } else if (maxAltitude <= 500) {
    rawAltPts = 95 + (maxAltitude - 100) * 0.55;
  } else if (maxAltitude <= 1500) {
    rawAltPts = 315 + (maxAltitude - 500) * 0.36;
  } else {
    rawAltPts = 675 + (maxAltitude - 1500) * 0.26;
  }
  const altitudePoints = Math.max(0, Math.round(rawAltPts));

  let highScoreBonus = 0;
  if (newHighScore && maxAltitude >= 5) {
    const delta = Math.max(0, maxAltitude - (flight.prevHighScore || 0));
    highScoreBonus = Math.round(18 + Math.min(240, delta * 0.34));
  }

  const landingBonus = safeLanding ? Math.round(altitudePoints * 0.4) : 0;
  const skyPoints = Math.max(0, Math.round(flight.skyPoints || 0));
  const orbsCollected = Math.max(0, Math.floor(flight.orbsCollected || 0));
  const boostersCollected = Math.max(0, Math.floor(flight.boostersCollected || 0));
  const totalEarned = altitudePoints + highScoreBonus + landingBonus + skyPoints;

  const analysis = flight.analysis || {};
  let diagnosis = '';
  if (maxAltitude < 1.5 && analysis.twr < 1.05) {
    diagnosis =
      'İtki/Ağırlık oranı (TWR) 1.0 altında! Roket yerden kalkamayacak kadar ağır — daha güçlü motor seç veya ağırlığı azalt.';
  } else if (tumbled && analysis.stabilityMargin <= 0) {
    if (!analysis.hasFins) {
      diagnosis =
        'Fin takılı değil! Basınç Merkezi (CoP) Ağırlık Merkezinin (CoM) üzerinde kaldığı için roket havada takla attı. Gövdenin alt ucuna simetrik fin ekle.';
    } else {
      diagnosis =
        'Finler çok yukarıda veya küçük! Basınç Merkezi (CoP) Ağırlık Merkezinin (CoM) üstünde kaldığı için roket takla attı. Finleri gövdenin alt kısmına indir.';
    }
  } else if (tumbled && Math.abs((analysis.motorOffsetX || 0) - (analysis.comX || 0)) > 1.5) {
    diagnosis =
      'Motor merkez çizgisinden kayık! Eksen dışı itki roketi döndürüp takla attırdı. Motoru x = 0 eksenine hizala.';
  } else if (tumbled && Math.abs(analysis.finAsymmetry || 0) > 0.22) {
    diagnosis =
      'Asimetrik fin yerleşimi roketi yana çevirip dengesini bozdu. Simetrik Fin moduyla sol ve sağ finleri dengele.';
  } else if (tumbled) {
    diagnosis =
      'Roket uçuş sırasında dengesini kaybedip takla attı. Finleri daha aşağı çek, daha büyük fin kullan veya Aktif Fin Servosu ekle.';
  } else if (safeLanding && newHighScore) {
    diagnosis =
      'Harika mühendislik! Roketin kararlı yükseldi, yeni irtifa rekoru kırdı ve paraşütle yumuşak iniş yaptı (+%40 İniş Bonusu).';
  } else if (safeLanding) {
    diagnosis =
      'Kararlı uçuş ve güvenli iniş! Daha yüksek rekorlar için motor, gövde, aerodinamik burun veya Fin Servosu geliştirmesi yapabilirsin.';
  } else if (!analysis.hasParachute) {
    diagnosis =
      'Roketin kararlı yükseldi ama paraşüt olmadığı için sert çakıldı. +%40 Güvenli İniş Bonusu için Parçalar Menüsünden paraşüt ekle!';
  } else {
    diagnosis =
      'Roket sert iniş yaptı. Ağır motorlu roketlerde daha büyük Ripstop Pro Paraşüt kullanarak iniş hızını düşürebilirsin.';
  }

  return {
    maxAltitude,
    maxSpeed,
    flightTime,
    newHighScore,
    safeLanding,
    tumbled,
    altitudePoints,
    highScoreBonus,
    landingBonus,
    skyPoints,
    orbsCollected,
    boostersCollected,
    totalEarned,
    diagnosis,
  };
}

function segmentToPointDistSq(x1, y1, x2, y2, px, py) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = 0;
  if (lenSq > 1e-9) {
    t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  }
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  const ex = px - cx;
  const ey = py - cy;
  return ex * ex + ey * ey;
}

export function stepFlight(flight, dt) {
  const result = {
    justHitNewHighScore: false,
    justDeployedChute: false,
    justFinished: false,
    summary: flight.summary,
    collectedPickups: [],
  };

  if (!flight || flight.phase === 'landed' || flight.phase === 'crashed') {
    return result;
  }

  const clampedDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.05);
  if (clampedDt <= 0) return result;

  flight.time += clampedDt;

  // Fırlatma geri sayımı (rampa üzerinde)
  if (flight.phase === 'pad') {
    flight.launchCountdown -= clampedDt;
    if (flight.launchCountdown > 0) {
      flight.currentThrust =
        flight.launchCountdown < 0.14 ? flight.analysis.totalThrust * 0.25 : 0;
      return result;
    }
    flight.launchCountdown = 0;
    flight.phase = 'burn';
    // Fırlatma çubuğundan çıkarken doğal mikro sapma (dengesiz roketlerin 0 rüzgârda bile bıçak sırtında kalmaması için)
    if (flight.analysis.stabilityMargin <= 0 && Math.abs(flight.wind) < 0.15) {
      flight.omega = 0.08;
    }
  }

  const entries = flight._entries || getPlacedEntries(flight.placedParts);
  const subDt = clampedDt / SUBSTEPS;

  for (let s = 0; s < SUBSTEPS; s++) {
    if (flight.phase === 'landed' || flight.phase === 'crashed') break;

    flight.flightTime += subDt;
    if (flight.boostFlashTimer > 0) {
      flight.boostFlashTimer = Math.max(0, flight.boostFlashTimer - subDt);
    }

    // 1. Yakıt tüketimi & dinamik kütle/CoM/CoP güncellemesi
    const burnTime = flight.analysis.burnTime || 0;
    let isBurning = false;
    if (flight.phase === 'burn' && burnTime > 0 && flight._burnElapsed < burnTime) {
      isBurning = true;
      flight._burnElapsed = Math.min(burnTime, flight._burnElapsed + subDt);
      const remainingRatio = clamp(1 - flight._burnElapsed / burnTime, 0, 1);
      flight.fuelLeft = flight.fuelMax * remainingRatio;
    } else if (flight.phase === 'burn') {
      flight.fuelLeft = 0;
      flight.phase = flight.parachuteDeployed ? 'chute' : 'coast';
    }

    const fuelRatio = flight.fuelMax > 0 ? clamp(flight.fuelLeft / flight.fuelMax, 0, 1) : 0;
    const dyn = computeMassAndAero(entries, fuelRatio);
    flight.comX = round2(dyn.comX);
    flight.comY = round2(dyn.comY);
    flight.copX = round2(dyn.copX);
    flight.copY = round2(dyn.copY);
    flight.stabilityMargin = round2(dyn.stabilityMargin);
    flight.currentMass = dyn.totalMass;

    // Su roketlerinde basınç başlangıçta güçlü, bitişe doğru hafifçe sönümlenir
    let thrustMag = 0;
    if (isBurning) {
      if (flight.fuelType === 'water') {
        const progress = burnTime > 0 ? flight._burnElapsed / burnTime : 1;
        const pressureFactor = 1.24 - 0.48 * progress;
        thrustMag = dyn.totalThrust * pressureFactor;
      } else {
        thrustMag = dyn.totalThrust;
      }
    }
    flight.currentThrust = thrustMag;

    // 2. Atmosfer & rüzgâr
    const rho = RHO_SEA_LEVEL * Math.exp(-Math.max(0, flight.y) / SCALE_HEIGHT);
    // Rüzgâr yerden yükseldikçe yumuşakça güçlenir, çok yüksek irtifada zayıflar
    const altWindFactor =
      clamp(0.18 + (flight.y / 22) * 0.82, 0.18, 1.05) * Math.exp(-Math.max(0, flight.y) / 3500);
    const gust = 0.18 * Math.sin(flight.flightTime * 2.1 + flight.y * 0.04);
    const windEff = (flight.wind + gust) * altWindFactor;

    const dirX = Math.sin(flight.angle);
    const dirY = Math.cos(flight.angle);
    const rightX = Math.cos(flight.angle);
    const rightY = -Math.sin(flight.angle);

    // Roketin havaya göre bağıl hızı
    const vRelX = flight.vx - windEff;
    const vRelY = flight.vy;
    const vRelSq = vRelX * vRelX + vRelY * vRelY;
    const vRel = Math.sqrt(vRelSq);

    const vAxial = vRelX * dirX + vRelY * dirY;
    const vNormal = vRelX * rightX + vRelY * rightY;

    // 3. Kuvvetler & torklar
    let fx = thrustMag * dirX;
    let fy = thrustMag * dirY - dyn.totalMass * GRAVITY;
    let torque = 0;

    // Eksenel ve yanal sürtünme + kaldırma kuvveti
    const q = 0.5 * rho * vRelSq;
    if (vRel > 0.05) {
      const sinAlpha = clamp(vNormal / vRel, -1, 1);
      const cosAlpha = clamp(vAxial / vRel, -1, 1);

      // Eksenel sürtünme (eğik uçarken çapraz akış sürtünmesi hızla artar!)
      const crossDragPenalty = 1 + 2.8 * sinAlpha * sinAlpha;
      const axialDragMag = q * dyn.dragCd * dyn.referenceArea * crossDragPenalty;

      // Hız yönünün tersine temel sürtünme
      fx -= axialDragMag * (vRelX / vRel);
      fy -= axialDragMag * (vRelY / vRel);

      // Aerodinamik normal kuvvet (yerel +x ekseninde: -sign(vNormal))
      // Küçük açılarda lineer kaldırma + büyük açılarda düz plaka çapraz akış direnci
      const cnAlpha = 2.2 + Math.min(18, dyn.totalFinLift * 0.65);
      const normalCoeff =
        cnAlpha * sinAlpha * (0.35 + 0.65 * Math.abs(cosAlpha)) +
        1.8 * sinAlpha * Math.abs(sinAlpha);
      const fNormalLocal = -q * dyn.referenceArea * normalCoeff;

      // Normal kuvveti dünya eksenlerine ekle (yanal aerodinamik sapma)
      fx += fNormalLocal * rightX * 0.35;
      fy += fNormalLocal * rightY * 0.35;

      // Statik denge torku: ry = (copY - comY) metre cinsinden
      // CoM > CoP (kararlı) -> ry < 0 -> onarıcı tork
      // CoM < CoP (dengesiz) -> ry > 0 -> bozucu (takla attırıcı) tork!
      const ryMeters = (dyn.copY - dyn.comY) * 0.01;
      const stabilityTorqueScale = ryMeters > 0 ? 1.85 : 0.72;
      torque += ryMeters * fNormalLocal * stabilityTorqueScale;

      // Asimetrik fin sürtünme & yanal kaldırma torku:
      // Tek taraflı veya dengesiz fin, kendi tarafında sürtünme + asimetrik akış yaratarak roketi belirgin biçimde çevirir/döndürür!
      if (Math.abs(dyn.finAsymmetry) > 0.03) {
        const finDragForce = q * (dyn.totalFinArea * 0.0001) * 0.85;
        const asymLeverM = dyn.finAsymmetry * 0.14; // metre
        torque += asymLeverM * finDragForce * (vAxial >= 0 ? 1 : -1) * 5.5;
      }

      // Aerodinamik yunuslama sönümlemesi (pitch damping)
      const finDistScale = Math.max(0.08, Math.abs(ryMeters) + 0.12);
      const pitchDamp =
        rho *
        (vRel + 1.5) *
        (dyn.referenceArea * 0.55 + dyn.totalFinArea * 0.0001 * 1.9) *
        finDistScale *
        finDistScale *
        4.6;
      torque -= flight.omega * pitchDamp;
    }

    // Eksen dışı motor itki torku (motorOffsetX != comX)
    if (thrustMag > 0 && Math.abs(dyn.motorOffsetX - dyn.comX) > 0.15) {
      const rxMotorM = (dyn.motorOffsetX - dyn.comX) * 0.01;
      // +y yönündeki itki, +x tarafında uygulanırsa sola (-omega) döndürür
      torque -= rxMotorM * thrustMag * 1.35;
    }

    // 4. Aktif Fin Servosu (PD Kontrolcü — Geç Oyun Yükseltmesi)
    const canUseServo =
      dyn.hasServo &&
      !flight.parachuteDeployed &&
      flight.y > LAUNCH_ROD_HEIGHT * 0.65 &&
      (isBurning || flight.vy > 1.5);

    if (canUseServo) {
      flight.servoActive = true;
      // Hedef: dimdik gökyüzüne (angle = 0, omega = 0)
      const kp = 3.4 * dyn.servoGain;
      const kd = 1.35 * dyn.servoGain;
      // Açıyı [-PI, PI] aralığına normalize et
      const normAngle = Math.atan2(Math.sin(flight.angle), Math.cos(flight.angle));
      const cmd = clamp(-(kp * normAngle + kd * flight.omega), -1, 1);

      // Gerçekçi servo hareket hızı
      flight.servoDeflection += (cmd - flight.servoDeflection) * Math.min(1, 16 * subDt);

      // Fiziksel kontrol otoritesi: fin alanı, hava hızı ve gerçekçi servo maksimum tork limiti ile sınırlı
      const finAuthority = dyn.hasFins
        ? clamp(dyn.totalFinArea / 110, 0.35, 1.8)
        : 0.08;
      const airAuthority = Math.min(q, 14000) * 0.0032 + thrustMag * 0.004;
      const leverM = Math.max(0.14, Math.abs((dyn.copY - dyn.comY) * 0.01) + 0.14);
      const maxServoTorque = 1.45 * dyn.servoGain * finAuthority;
      const rawServoTorque =
        flight.servoDeflection * dyn.servoGain * finAuthority * airAuthority * leverM * 2.8;
      torque += clamp(rawServoTorque, -maxServoTorque, maxServoTorque);
    } else {
      flight.servoActive = false;
      flight.servoDeflection *= Math.max(0, 1 - 10 * subDt);
    }

    // 5. Paraşüt Fiziği & Otomatik Açılma
    if (
      !flight.parachuteDeployed &&
      dyn.hasParachute &&
      flight.y > 4 &&
      flight.maxAltitude > 5 &&
      flight.vy < -1.5
    ) {
      if (deployParachute(flight)) {
        result.justDeployedChute = true;
      }
    }

    if (flight.parachuteDeployed) {
      flight.chuteOpenProgress = Math.min(1, flight.chuteOpenProgress + subDt * 1.45);
      // Yüksek irtifada kademeli açılma (drogue -> ana paraşüt) sayesinde 3000m inişi akıcı kalır, 120m altında tam frenler
      const highAltReef =
        flight.y > 120 ? Math.max(0.03, 1 / (1 + Math.pow((flight.y - 120) / 80, 1.65))) : 1.0;
      const effChuteArea =
        dyn.totalChuteArea * flight.chuteOpenProgress * flight.chuteOpenProgress * highAltReef;

      if (vRel > 0.05) {
        const chuteDragMag = 0.5 * rho * vRelSq * 1.5 * effChuteArea;
        fx -= chuteDragMag * (vRelX / vRel);
        fy -= chuteDragMag * (vRelY / vRel);
      }

      // Paraşüt ipleri roketi sarkaç gibi dikleştirir
      const normAngle = Math.atan2(Math.sin(flight.angle), Math.cos(flight.angle));
      torque += (-2.8 * Math.sin(normAngle) - 1.15 * flight.omega) * flight.chuteOpenProgress;
    }

    // 6. Entegrasyon
    const safeMass = Math.max(0.01, dyn.totalMass);
    const ax = fx / safeMass;
    const ay = fy / safeMass;

    flight.vx += ax * subDt;
    flight.vy += ay * subDt;

    // Rampa üzerinde itki yetersizse yere çakılmasın
    if (!flight._leftPad && flight.y <= 0 && flight.vy <= 0) {
      flight.y = 0;
      flight.vy = 0;
      flight.vx = 0;
      flight.angle = 0;
      flight.omega = 0;
      if (!isBurning) {
        flight.phase = 'crashed';
        flight.impactSpeed = 0;
        flight.safeLanding = false;
        flight.summary = computeFlightSummary(flight);
        result.justFinished = true;
        result.summary = flight.summary;
        break;
      }
      continue;
    }

    const prevX = flight.x;
    const prevY = flight.y;
    flight.x += flight.vx * subDt;
    flight.y += flight.vy * subDt;
    if (flight.y > 0.15) {
      flight._leftPad = true;
    }

    // Gökyüzü Puan Topları (orb) & Turbo İticiler (booster) — tünel önlemeli doğru parçası çarpışması
    if (Array.isArray(flight.pickups) && flight.y > 1) {
      const segMinX = Math.min(prevX, flight.x);
      const segMaxX = Math.max(prevX, flight.x);
      const segMinY = Math.min(prevY, flight.y);
      const segMaxY = Math.max(prevY, flight.y);

      for (const pk of flight.pickups) {
        if (pk.collected) continue;
        const r = pk.radius || 5.5;
        if (
          pk.x + r < segMinX ||
          pk.x - r > segMaxX ||
          pk.y + r < segMinY ||
          pk.y - r > segMaxY
        ) {
          continue;
        }
        // Booster yalnızca paraşüt kapalıyken ve yükseliş/zirve sırasında etkinleşir
        if (pk.type === 'booster' && (flight.parachuteDeployed || flight.vy < -5)) {
          continue;
        }
        const distSq = segmentToPointDistSq(prevX, prevY, flight.x, flight.y, pk.x, pk.y);
        if (distSq <= r * r) {
          pk.collected = true;
          if (pk.type === 'orb') {
            flight.skyPoints = (flight.skyPoints || 0) + pk.value;
            flight.orbsCollected = (flight.orbsCollected || 0) + 1;
          } else if (pk.type === 'booster') {
            // Roket doğrultusunda güçlü yukarı yönlü anlık hız artışı
            const rawBx = Math.sin(flight.angle) * 0.45;
            const rawBy = Math.max(0.78, Math.cos(flight.angle));
            const norm = Math.hypot(rawBx, rawBy) || 1;
            flight.vx += (rawBx / norm) * pk.value;
            flight.vy += (rawBy / norm) * pk.value;
            flight.boostFlashTimer = 0.7;
            flight.boostersCollected = (flight.boostersCollected || 0) + 1;
          }
          result.collectedPickups.push({
            type: pk.type,
            x: pk.x,
            y: pk.y,
            value: pk.value,
          });
        }
      }
    }

    // Fırlatma çubuğu kılavuzu (ilk ~1.5 m)
    if (flight.y < LAUNCH_ROD_HEIGHT && flight.vy > 0 && !flight.tumbled) {
      flight.angle = 0;
      flight.omega = 0;
      flight.vx *= 0.85;
    } else {
      const alphaAcc = torque / dyn.momentOfInertia;
      flight.omega = clamp(flight.omega + alphaAcc * subDt, -16, 16);
      flight.angle += flight.omega * subDt;
    }

    // 7. İstatistik & Takla Tespiti
    const speed = Math.hypot(flight.vx, flight.vy);
    if (speed > flight.maxSpeed) flight.maxSpeed = speed;
    if (flight.y > flight.maxAltitude) {
      flight.maxAltitude = flight.y;
      if (
        !flight.newHighScoreTriggered &&
        flight.maxAltitude > flight.prevHighScore &&
        flight.maxAltitude >= 5
      ) {
        flight.newHighScoreTriggered = true;
        result.justHitNewHighScore = true;
      }
    }

    const absAngleDeg = Math.abs(flight.angle) * (180 / Math.PI);
    const inAscentOrBurn = isBurning || flight.vy > 1.5;

    if (!flight.parachuteDeployed) {
      if (
        (inAscentOrBurn && absAngleDeg > 58) ||
        (inAscentOrBurn && absAngleDeg > 30 && Math.abs(flight.omega) > 3.2)
      ) {
        flight.tumbled = true;
      }
    }

    if (inAscentOrBurn || flight.tumbled) {
      if (absAngleDeg > flight.maxTiltDeg) {
        flight.maxTiltDeg = round2(absAngleDeg);
      }
    }

    // 8. Yere İniş / Çakılma Kontrolü
    if (flight._leftPad && flight.y <= 0 && flight.vy <= 0) {
      flight.y = 0;
      flight.impactSpeed = round2(Math.hypot(flight.vx, flight.vy));
      flight.vx = 0;
      flight.vy = 0;
      flight.omega = 0;
      flight.currentThrust = 0;
      flight.servoActive = false;

      flight.safeLanding =
        flight.parachuteDeployed &&
        flight.chuteOpenProgress > 0.35 &&
        flight.impactSpeed < 12 &&
        flight.maxAltitude >= 5;

      flight.phase = flight.safeLanding ? 'landed' : 'crashed';
      flight.summary = computeFlightSummary(flight);
      result.justFinished = true;
      result.summary = flight.summary;
      break;
    }
  }

  return result;
}

/**
 * İniş aşamasındaki (veya paraşütü açılmış) uçuşu anında yere indirerek özet üretir.
 */
export function skipDescent(flight) {
  if (!flight) {
    return { finished: false, summary: null };
  }
  if (flight.phase === 'landed' || flight.phase === 'crashed') {
    if (!flight.summary) {
      flight.summary = computeFlightSummary(flight);
    }
    return { finished: true, summary: flight.summary };
  }
  // Yalnızca havada iniş başlarken veya paraşüt açıldıktan sonra atlanabilir
  const canSkip =
    flight.parachuteDeployed ||
    flight.phase === 'chute' ||
    (flight._leftPad && flight.y > 0 && flight.vy <= 0.5);
  if (!canSkip) {
    return { finished: false, summary: null };
  }

  const maxSteps = 12000; // 12000 * 0.05s = 600s maksimum simülasyon süresi
  for (let i = 0; i < maxSteps; i++) {
    if (flight.phase === 'landed' || flight.phase === 'crashed') break;
    stepFlight(flight, 0.05);
  }

  // Çok yüksekten aşırı geniş paraşütle 600s içinde hâlâ inmediyse güvenli biçimde zemine oturt
  if (flight.phase !== 'landed' && flight.phase !== 'crashed') {
    flight.y = 0;
    flight.impactSpeed = round2(Math.hypot(flight.vx, flight.vy));
    flight.vx = 0;
    flight.vy = 0;
    flight.omega = 0;
    flight.currentThrust = 0;
    flight.servoActive = false;
    flight.safeLanding =
      flight.parachuteDeployed &&
      flight.chuteOpenProgress > 0.35 &&
      flight.impactSpeed < 12 &&
      flight.maxAltitude >= 5;
    flight.phase = flight.safeLanding ? 'landed' : 'crashed';
    flight.summary = computeFlightSummary(flight);
  }

  return { finished: true, summary: flight.summary };
}
