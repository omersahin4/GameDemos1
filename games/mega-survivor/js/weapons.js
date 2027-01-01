import * as THREE from 'three';

export const MAX_WEAPON_SLOTS = 4;
export const MAX_PASSIVE_SLOTS = 4;
export const MAX_ITEM_LEVEL = 5;

const BASE_MAX_HP = 100;
const BASE_MAGNET_RADIUS = 5.5;

export const WEAPON_DEFS = {
  wolf_claw: {
    id: 'wolf_claw',
    name: 'Kurt Pençesi',
    icon: '🐾',
    color: '#ff9d3b',
    desc: 'Ön yönde 3 paralel parlayan kurt pençesi darbesi savurur.',
    levels: [
      { dmg: 24, cd: 1.12, range: 4.9, arc: 1.6, rear: false, desc: "Ön yönde parlayan 3'lü kurt pençesi darbesi savurur." },
      { dmg: 33, cd: 1.02, range: 5.5, arc: 1.8, rear: false, desc: 'Hasar +9, daha geniş pençe yayı ve daha hızlı saldırı.' },
      { dmg: 44, cd: 0.92, range: 6.1, arc: 2.0, rear: false, desc: 'Hasar +11, menzil ve yay genişliği belirgin artar.' },
      { dmg: 55, cd: 0.85, range: 6.6, arc: 2.15, rear: true, desc: 'Çift Pençe! Ön darbeyle birlikte arkaya da pençe savurur.' },
      { dmg: 72, cd: 0.75, range: 7.3, arc: 2.38, rear: true, desc: 'Maksimum seviye! Dev ön+arka çift pençe ve yıkıcı hasar.' },
    ],
  },
  bone_blades: {
    id: 'bone_blades',
    name: 'Dönen Kemik Bıçaklar',
    icon: '🦴',
    color: '#e8e4d5',
    desc: 'Etrafında yörüngede dönen parlayan kemik-çelik bıçaklar oluşturur.',
    levels: [
      { count: 2, dmg: 19, radius: 3.2, spinSpeed: 3.1, desc: 'Etrafında dönen 2 kemik bıçak yaklaşan düşmanları biçer.' },
      { count: 3, dmg: 25, radius: 3.65, spinSpeed: 3.6, desc: '3 kemik bıçak, daha geniş yörünge ve artan dönüş hızı.' },
      { count: 4, dmg: 33, radius: 4.1, spinSpeed: 4.1, desc: '4 kemik bıçak, yüksek hasar ve keskin yörünge.' },
      { count: 5, dmg: 42, radius: 4.5, spinSpeed: 4.7, desc: '5 kemik bıçak, ölümcül koruma çemberi.' },
      { count: 6, dmg: 54, radius: 4.95, spinSpeed: 5.4, desc: '6 kemik bıçak maksimum hız ve hasarla tüm çevreni biçer.' },
    ],
  },
  fireball: {
    id: 'fireball',
    name: 'Ateş Topu',
    icon: '🔥',
    color: '#ff5522',
    desc: 'En yakın düşmana güdümlü patlayan ateş topu fırlatır.',
    levels: [
      { count: 1, dmg: 38, cd: 2.05, aoe: 3.2, speed: 16.5, desc: 'En yakın düşmana patlayan alevli ateş topu fırlatır.' },
      { count: 1, dmg: 50, cd: 1.82, aoe: 3.85, speed: 17.5, desc: 'Daha geniş patlama yarıçapı ve +12 alev hasarı.' },
      { count: 2, dmg: 60, cd: 1.68, aoe: 4.3, speed: 18.5, desc: 'Aynı anda 2 ateş topu fırlatır, patlama büyür.' },
      { count: 2, dmg: 76, cd: 1.48, aoe: 5.0, speed: 19.5, desc: 'Dev alev patlamaları ve daha kısa bekleme süresi.' },
      { count: 3, dmg: 96, cd: 1.32, aoe: 5.6, speed: 20.5, desc: '3 dev ateş topu birden! Devasa alan hasarı ve kıvılcımlar.' },
    ],
  },
  lightning: {
    id: 'lightning',
    name: 'Yıldırım Çağrısı',
    icon: '⚡',
    color: '#46e8ff',
    desc: 'Yakındaki rastgele düşmanların üzerine gökten yıldırım indirir.',
    levels: [
      { strikes: 2, dmg: 40, cd: 2.15, aoe: 2.55, desc: 'Yakındaki 2 rastgele düşmana gökten yıldırım indirir.' },
      { strikes: 3, dmg: 52, cd: 1.95, aoe: 2.95, desc: '3 yıldırım çarpması, daha geniş şok halkası.' },
      { strikes: 4, dmg: 66, cd: 1.75, aoe: 3.4, desc: '4 hedefe yüksek hasarlı yıldırım yağmuru.' },
      { strikes: 5, dmg: 84, cd: 1.55, aoe: 3.9, desc: '5 yıldırım birden! Hızlı şarj ve güçlü şok dalgası.' },
      { strikes: 7, dmg: 106, cd: 1.35, aoe: 4.4, desc: '7 gök gürültülü yıldırım düşman sürüsünü kavurur.' },
    ],
  },
  cursed_ring: {
    id: 'cursed_ring',
    name: 'Karanlık Aura',
    icon: '🌀',
    color: '#c44dff',
    desc: 'Etrafında dönen lanetli halka yakındaki düşmanlara sürekli hasar verir.',
    levels: [
      { dmg: 12, tick: 0.54, radius: 3.7, knock: 4.2, desc: 'Etrafında dönen lanetli halka yakındaki düşmanları yakar.' },
      { dmg: 17, tick: 0.49, radius: 4.4, knock: 5.0, desc: 'Alan genişler, hasar ve geri itme güçlenir.' },
      { dmg: 24, tick: 0.44, radius: 5.1, knock: 5.8, desc: 'Daha hızlı vuruşlar ve geniş karanlık halka.' },
      { dmg: 32, tick: 0.39, radius: 5.9, knock: 6.6, desc: 'Güçlü geri itme ve yoğun sürekli alan hasarı.' },
      { dmg: 44, tick: 0.33, radius: 6.8, knock: 7.6, desc: 'Devasa lanetli aura yaklaşan sürüleri eritir ve iter.' },
    ],
  },
  boomerang_axe: {
    id: 'boomerang_axe',
    name: 'Bumerang Balta',
    icon: '🪓',
    color: '#ff4265',
    desc: 'Dönerek düşmanları delip geçen ve sana geri dönen dev balta fırlatır.',
    levels: [
      { count: 1, dmg: 36, cd: 2.1, size: 1.0, range: 14.0, desc: 'Dönerek düşmanları yaran ve geri dönen dev balta fırlatır.' },
      { count: 1, dmg: 48, cd: 1.9, size: 1.24, range: 15.5, desc: 'Daha büyük balta, artan delici hasar ve menzil.' },
      { count: 2, dmg: 58, cd: 1.75, size: 1.38, range: 16.5, desc: 'Aynı anda 2 dönen bumerang balta fırlatır.' },
      { count: 2, dmg: 76, cd: 1.55, size: 1.58, range: 18.0, desc: 'Dev çift baltalar, daha hızlı dönüş ve yüksek hasar.' },
      { count: 3, dmg: 96, cd: 1.38, size: 1.78, range: 19.5, desc: '3 devasa bumerang balta tüm sürüyü biçip geri döner.' },
    ],
  },
};

export const PASSIVE_DEFS = {
  wolf_speed: {
    id: 'wolf_speed',
    name: 'Kurt Hızı',
    icon: '💨',
    color: '#58f29c',
    desc: 'Hareket Hızı +%12/sv',
    perLevelDesc: (nextLv) => `Hareket Hızı +%12 (Toplam +%${nextLv * 12})`,
  },
  magnet_charm: {
    id: 'magnet_charm',
    name: 'Mıknatıs Tılsımı',
    icon: '🧲',
    color: '#56c2ff',
    desc: 'XP Çekim Alanı +%30/sv',
    perLevelDesc: (nextLv) => `XP Çekim Alanı +%30 (Toplam +%${nextLv * 30})`,
  },
  feral_might: {
    id: 'feral_might',
    name: 'Vahşi Güç',
    icon: '💪',
    color: '#ff5e4d',
    desc: 'Tüm Silah Hasarı +%18/sv',
    perLevelDesc: (nextLv) => `Tüm Silah Hasarı +%18 (Toplam +%${nextLv * 18})`,
  },
  quick_reflex: {
    id: 'quick_reflex',
    name: 'Hızlı Refleks',
    icon: '⏱️',
    color: '#ffe052',
    desc: 'Bekleme Süresi -%10/sv',
    perLevelDesc: (nextLv) => `Bekleme Süresi -%10 (Toplam -%${nextLv * 10})`,
  },
  wide_reach: {
    id: 'wide_reach',
    name: 'Geniş Etki',
    icon: '💥',
    color: '#d46bff',
    desc: 'Silah Alanı/Boyutu +%16/sv',
    perLevelDesc: (nextLv) => `Silah Alanı/Boyutu +%16 (Toplam +%${nextLv * 16})`,
  },
  iron_pelt: {
    id: 'iron_pelt',
    name: 'Demir Post',
    icon: '🛡️',
    color: '#ff7799',
    desc: '+20 Maks Can & +1.2 Can/sn',
    perLevelDesc: (nextLv) => `+20 Maks Can & +1.2 Can/sn (Toplam +${nextLv * 20} Can, +${(nextLv * 1.2).toFixed(1)}/sn)`,
  },
};

const BONUS_FALLBACK_CHOICE = {
  kind: 'bonus',
  id: 'blood_feast',
  name: 'Altın Kan İksiri',
  icon: '❤️',
  color: '#ff3b5c',
  currentLevel: MAX_ITEM_LEVEL,
  nextLevel: MAX_ITEM_LEVEL,
  isNew: false,
  healAmount: 45,
  desc: 'Tüm eşyalar maks seviye! +45 Can yeniler ve haritadaki tüm XP taşlarını çeker.',
};

function buildClawRibbonGeo(innerR, outerR, arcAngle, segments = 14) {
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = -arcAngle * 0.5 + t * arcAngle;
    const taper = Math.sin(t * Math.PI);
    const midR = (innerR + outerR) * 0.5;
    const halfW = (outerR - innerR) * 0.5 * (0.14 + 0.86 * taper);
    const r0 = midR - halfW;
    const r1 = midR + halfW;
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);
    const archY = taper * 0.14;

    const base = i * 6;
    positions[base] = sinA * r0;
    positions[base + 1] = archY;
    positions[base + 2] = cosA * r0;
    positions[base + 3] = sinA * r1;
    positions[base + 4] = archY + 0.05;
    positions[base + 5] = cosA * r1;

    if (i < segments) {
      const v0 = i * 2;
      indices.push(v0, v0 + 1, v0 + 2, v0 + 1, v0 + 3, v0 + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

let sharedWeaponGeo = null;
let sharedWeaponMat = null;

function getSharedWeaponAssets() {
  if (sharedWeaponGeo && sharedWeaponMat) {
    return { geo: sharedWeaponGeo, mat: sharedWeaponMat };
  }

  sharedWeaponGeo = {
    clawRibbon: buildClawRibbonGeo(0.55, 1.0, 1.75, 14),
    // Bone blades
    bladeHilt: new THREE.CylinderGeometry(0.08, 0.1, 0.42, 6),
    bladeBody: new THREE.BoxGeometry(0.24, 0.08, 1.05),
    bladeTip: new THREE.ConeGeometry(0.16, 0.44, 4),
    bladeGlow: new THREE.BoxGeometry(0.32, 0.04, 0.94),
    orbitGuide: new THREE.RingGeometry(0.97, 1.0, 28),
    // Fireball
    fbCore: new THREE.IcosahedronGeometry(0.42, 0),
    fbShell: new THREE.OctahedronGeometry(0.64, 0),
    fbEmber: new THREE.BoxGeometry(0.2, 0.2, 0.2),
    expSphere: new THREE.IcosahedronGeometry(1.0, 0),
    expRing: new THREE.RingGeometry(0.64, 1.0, 16),
    spark: new THREE.BoxGeometry(0.22, 0.22, 0.22),
    // Lightning
    boltSeg: new THREE.CylinderGeometry(0.17, 0.21, 1.0, 5),
    boltCoreSeg: new THREE.CylinderGeometry(0.08, 0.1, 1.0, 5),
    shockRing: new THREE.RingGeometry(0.62, 1.0, 16),
    impactFlash: new THREE.OctahedronGeometry(0.62, 0),
    // Cursed ring
    auraOuter: new THREE.RingGeometry(0.84, 1.0, 28),
    auraFill: new THREE.CircleGeometry(0.85, 24),
    auraInner: new THREE.RingGeometry(0.56, 0.68, 8),
    auraPulse: new THREE.RingGeometry(0.88, 1.0, 24),
    auraShard: new THREE.OctahedronGeometry(0.18, 0),
    // Boomerang axe
    axeHandle: new THREE.CylinderGeometry(0.08, 0.08, 1.55, 6),
    axeBlade: new THREE.BoxGeometry(0.76, 0.12, 0.56),
    axeEdge: new THREE.BoxGeometry(0.86, 0.06, 0.44),
    axeHalo: new THREE.RingGeometry(0.82, 1.04, 14),
  };

  sharedWeaponMat = {
    bone: new THREE.MeshLambertMaterial({ color: 0xf0e9d2, emissive: 0x3b3526, flatShading: true }),
    steel: new THREE.MeshLambertMaterial({ color: 0xcbe8ff, emissive: 0x20405a, flatShading: true }),
    bladeEdge: new THREE.MeshBasicMaterial({ color: 0x7ef6ff }),
    orbitGuide: new THREE.MeshBasicMaterial({
      color: 0xb7f0ff,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    fbCore: new THREE.MeshBasicMaterial({ color: 0xfff176 }),
    fbShell: new THREE.MeshBasicMaterial({
      color: 0xff4c1a,
      transparent: true,
      opacity: 0.78,
    }),
    fbEmber: new THREE.MeshBasicMaterial({ color: 0xff9d2e }),
    auraOuter: new THREE.MeshBasicMaterial({
      color: 0xc24bff,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraFill: new THREE.MeshBasicMaterial({
      color: 0x5c118f,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraInner: new THREE.MeshBasicMaterial({
      color: 0xff2b75,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraShard: new THREE.MeshBasicMaterial({ color: 0xff5ca8 }),
    wood: new THREE.MeshLambertMaterial({ color: 0x7c4a26, flatShading: true }),
    axeSteel: new THREE.MeshLambertMaterial({ color: 0xc7d2e0, emissive: 0x263140, flatShading: true }),
    axeCrimson: new THREE.MeshBasicMaterial({ color: 0xff3b62 }),
    axeHalo: new THREE.MeshBasicMaterial({
      color: 0xff5c7a,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  };

  return { geo: sharedWeaponGeo, mat: sharedWeaponMat };
}

function shuffleInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function createWeaponSystem(scene, player, enemyMgr, world, audio) {
  const { geo, mat } = getSharedWeaponAssets();

  const vfxRoot = new THREE.Group();
  scene.add(vfxRoot);

  const weapons = [{ id: 'wolf_claw', level: 1 }];
  const passives = [];

  const cooldowns = {
    wolf_claw: 0.25,
    fireball: 0.4,
    lightning: 0.5,
    cursed_ring: 0.15,
    boomerang_axe: 0.45,
  };

  let boneOrbitAngle = 0;
  let lastBladeSfxTime = -10;
  let auraPulseAge = 1;

  // =========================================================================
  // PRE-ALLOCATED 3D VFX POOLS (ZERO GEOMETRY/MATERIAL ALLOCATION IN UPDATE!)
  // =========================================================================

  // 1. Wolf Claw slash pool (6 slots, 3 parallel glowing ribbons each)
  const clawPool = [];
  for (let i = 0; i < 6; i++) {
    const group = new THREE.Group();
    group.visible = false;
    const matOuter = new THREE.MeshBasicMaterial({
      color: 0xff9429,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const matCenter = new THREE.MeshBasicMaterial({
      color: 0xfff4b0,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const tilt = new THREE.Group();
    tilt.rotation.z = 0.22;

    const rTop = new THREE.Mesh(geo.clawRibbon, matOuter);
    rTop.position.y = 0.34;
    rTop.scale.set(0.92, 1, 0.92);

    const rMid = new THREE.Mesh(geo.clawRibbon, matCenter);
    rMid.position.y = 0;
    rMid.scale.set(1.04, 1, 1.04);

    const rBot = new THREE.Mesh(geo.clawRibbon, matOuter);
    rBot.position.y = -0.34;
    rBot.scale.set(0.92, 1, 0.92);

    tilt.add(rTop, rMid, rBot);
    group.add(tilt);
    vfxRoot.add(group);

    clawPool.push({
      active: false,
      group,
      tilt,
      matOuter,
      matCenter,
      age: 0,
      duration: 0.24,
      baseAngle: 0,
      baseScale: 1,
      sweepSign: 1,
    });
  }

  // 2. Bone Blades persistent orbit group (max 6 blades)
  const boneOrbitGroup = new THREE.Group();
  boneOrbitGroup.visible = false;
  const boneGuideRing = new THREE.Mesh(geo.orbitGuide, mat.orbitGuide);
  boneGuideRing.rotation.x = -Math.PI * 0.5;
  boneGuideRing.position.y = -0.98;
  boneOrbitGroup.add(boneGuideRing);

  const boneBladeMeshes = [];
  for (let i = 0; i < 6; i++) {
    const blade = new THREE.Group();
    const hilt = new THREE.Mesh(geo.bladeHilt, mat.bone);
    hilt.rotation.x = Math.PI * 0.5;
    hilt.position.z = -0.58;
    const body = new THREE.Mesh(geo.bladeBody, mat.steel);
    body.position.z = 0.08;
    const tip = new THREE.Mesh(geo.bladeTip, mat.steel);
    tip.rotation.x = Math.PI * 0.5;
    tip.position.z = 0.8;
    const glow = new THREE.Mesh(geo.bladeGlow, mat.bladeEdge);
    glow.position.z = 0.14;
    blade.add(hilt, body, tip, glow);
    blade.visible = false;
    boneOrbitGroup.add(blade);
    boneBladeMeshes.push(blade);
  }
  vfxRoot.add(boneOrbitGroup);

  // 3. Fireball projectiles pool (12) + Explosion bursts pool (10)
  const fireballPool = [];
  for (let i = 0; i < 12; i++) {
    const group = new THREE.Group();
    group.visible = false;
    const core = new THREE.Mesh(geo.fbCore, mat.fbCore);
    const shell = new THREE.Mesh(geo.fbShell, mat.fbShell);
    const emb1 = new THREE.Mesh(geo.fbEmber, mat.fbEmber);
    emb1.position.set(0.22, 0.12, -0.58);
    const emb2 = new THREE.Mesh(geo.fbEmber, mat.fbEmber);
    emb2.position.set(-0.2, -0.1, -0.82);
    group.add(core, shell, emb1, emb2);
    vfxRoot.add(group);

    fireballPool.push({
      active: false,
      group,
      shell,
      x: 0,
      y: 1.25,
      z: 0,
      vx: 0,
      vz: 0,
      speed: 17,
      dmg: 38,
      aoe: 3.2,
      target: null,
      travelled: 0,
      maxDist: 28,
    });
  }

  const explosionPool = [];
  for (let i = 0; i < 10; i++) {
    const group = new THREE.Group();
    group.visible = false;
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xff521b,
      transparent: true,
      opacity: 0.78,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfff08a,
      transparent: true,
      opacity: 0.92,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffa62b,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const outer = new THREE.Mesh(geo.expSphere, outerMat);
    const core = new THREE.Mesh(geo.expSphere, coreMat);
    core.scale.set(0.62, 0.62, 0.62);
    const ring = new THREE.Mesh(geo.expRing, ringMat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = -0.7;

    const sparks = [];
    for (let s = 0; s < 6; s++) {
      const sm = new THREE.Mesh(geo.spark, coreMat);
      group.add(sm);
      sparks.push({ mesh: sm, vx: 0, vy: 0, vz: 0 });
    }

    group.add(outer, core, ring);
    vfxRoot.add(group);

    explosionPool.push({
      active: false,
      group,
      outer,
      core,
      ring,
      outerMat,
      coreMat,
      ringMat,
      sparks,
      age: 0,
      duration: 0.42,
      maxRadius: 3.5,
    });
  }

  // 4. Lightning Strike pool (14 jagged sky-to-ground bolts + cyan shockwave rings)
  const lightningPool = [];
  for (let i = 0; i < 14; i++) {
    const group = new THREE.Group();
    group.visible = false;

    const boltOuterMat = new THREE.MeshBasicMaterial({
      color: 0x2cd8ff,
      transparent: true,
      opacity: 0.85,
    });
    const boltCoreMat = new THREE.MeshBasicMaterial({
      color: 0xeaffff,
      transparent: true,
      opacity: 0.98,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x4ef0ff,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const boltGroup = new THREE.Group();
    const segs = [];
    for (let s = 0; s < 6; s++) {
      const segRoot = new THREE.Group();
      const outer = new THREE.Mesh(geo.boltSeg, boltOuterMat);
      const core = new THREE.Mesh(geo.boltCoreSeg, boltCoreMat);
      segRoot.add(outer, core);
      boltGroup.add(segRoot);
      segs.push(segRoot);
    }

    const impact = new THREE.Mesh(geo.impactFlash, boltCoreMat);
    impact.position.y = 0.55;

    const shock = new THREE.Mesh(geo.shockRing, ringMat);
    shock.rotation.x = -Math.PI * 0.5;
    shock.position.y = 0.08;

    group.add(boltGroup, impact, shock);
    vfxRoot.add(group);

    lightningPool.push({
      active: false,
      group,
      boltGroup,
      segs,
      impact,
      shock,
      boltOuterMat,
      boltCoreMat,
      ringMat,
      age: 0,
      duration: 0.36,
      maxRadius: 3.0,
    });
  }

  // 5. Cursed Ring persistent ground aura
  const cursedRingGroup = new THREE.Group();
  cursedRingGroup.visible = false;

  const auraOuterMesh = new THREE.Mesh(geo.auraOuter, mat.auraOuter);
  auraOuterMesh.rotation.x = -Math.PI * 0.5;
  auraOuterMesh.position.y = 0.06;

  const auraFillMesh = new THREE.Mesh(geo.auraFill, mat.auraFill);
  auraFillMesh.rotation.x = -Math.PI * 0.5;
  auraFillMesh.position.y = 0.05;

  const auraInnerMesh = new THREE.Mesh(geo.auraInner, mat.auraInner);
  auraInnerMesh.rotation.x = -Math.PI * 0.5;
  auraInnerMesh.position.y = 0.07;

  const auraPulseMat = new THREE.MeshBasicMaterial({
    color: 0xe270ff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraPulseMesh = new THREE.Mesh(geo.auraPulse, auraPulseMat);
  auraPulseMesh.rotation.x = -Math.PI * 0.5;
  auraPulseMesh.position.y = 0.08;

  const auraShardsGroup = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const shard = new THREE.Mesh(geo.auraShard, mat.auraShard);
    shard.position.set(Math.cos(a) * 0.92, 0.24, Math.sin(a) * 0.92);
    auraShardsGroup.add(shard);
  }

  cursedRingGroup.add(auraOuterMesh, auraFillMesh, auraInnerMesh, auraPulseMesh, auraShardsGroup);
  vfxRoot.add(cursedRingGroup);

  // 6. Boomerang Axe pool (8 giant spinning double-headed battle-axes)
  const axePool = [];
  for (let i = 0; i < 8; i++) {
    const group = new THREE.Group();
    group.visible = false;

    const spinGroup = new THREE.Group();
    const handle = new THREE.Mesh(geo.axeHandle, mat.wood);
    handle.rotation.x = Math.PI * 0.5;

    const bladeL = new THREE.Mesh(geo.axeBlade, mat.axeSteel);
    bladeL.position.set(-0.46, 0, 0.36);
    const bladeR = new THREE.Mesh(geo.axeBlade, mat.axeSteel);
    bladeR.position.set(0.46, 0, 0.36);

    const edgeL = new THREE.Mesh(geo.axeEdge, mat.axeCrimson);
    edgeL.position.set(-0.56, 0, 0.36);
    const edgeR = new THREE.Mesh(geo.axeEdge, mat.axeCrimson);
    edgeR.position.set(0.56, 0, 0.36);

    const halo = new THREE.Mesh(geo.axeHalo, mat.axeHalo);
    halo.rotation.x = -Math.PI * 0.5;

    spinGroup.add(handle, bladeL, bladeR, edgeL, edgeR, halo);
    group.add(spinGroup);
    vfxRoot.add(group);

    axePool.push({
      active: false,
      group,
      spinGroup,
      x: 0,
      y: 1.2,
      z: 0,
      vx: 0,
      vz: 0,
      curveX: 0,
      curveZ: 0,
      dmg: 36,
      hitRadius: 1.35,
      size: 1.0,
      age: 0,
      outTime: 0.65,
      returning: false,
      hitMap: new Map(),
    });
  }

  // =========================================================================
  // HELPERS
  // =========================================================================

  function getGroundY(x, z) {
    if (world && typeof world.getGroundHeight === 'function') {
      const h = world.getGroundHeight(x, z);
      return typeof h === 'number' && Number.isFinite(h) ? h : 0;
    }
    return 0;
  }

  function getWeaponEntry(id) {
    for (let i = 0; i < weapons.length; i++) {
      if (weapons[i].id === id) return weapons[i];
    }
    return null;
  }

  function getPassiveEntry(id) {
    for (let i = 0; i < passives.length; i++) {
      if (passives[i].id === id) return passives[i];
    }
    return null;
  }

  function getPassiveLevel(id) {
    const p = getPassiveEntry(id);
    return p ? p.level : 0;
  }

  function getPlayerForward() {
    if (player && typeof player.getForwardDir === 'function') {
      const f = player.getForwardDir();
      if (f) {
        const lsq = f.x * f.x + f.z * f.z;
        if (lsq > 0.0001) {
          const inv = 1 / Math.sqrt(lsq);
          return { x: f.x * inv, z: f.z * inv };
        }
      }
    }
    if (player && typeof player.facingX === 'number' && typeof player.facingZ === 'number') {
      const lsq = player.facingX * player.facingX + player.facingZ * player.facingZ;
      if (lsq > 0.0001) {
        const inv = 1 / Math.sqrt(lsq);
        return { x: player.facingX * inv, z: player.facingZ * inv };
      }
    }
    const a = player && typeof player.facingAngle === 'number' ? player.facingAngle : 0;
    return { x: Math.sin(a), z: Math.cos(a) };
  }

  function hitBarrels(cx, cz, radius) {
    if (!world) return;
    if (typeof world.hitBarrelsInCircle === 'function') {
      world.hitBarrelsInCircle(cx, cz, radius, audio);
    } else if (typeof world.damageBarrelsInArea === 'function') {
      world.damageBarrelsInArea(cx, cz, radius);
    }
  }

  function syncPersistentMeshes() {
    const areaMult = (player.stats && player.stats.areaMult) || 1;

    // Sync Bone Blades
    const bb = getWeaponEntry('bone_blades');
    if (bb) {
      const cfg = WEAPON_DEFS.bone_blades.levels[bb.level - 1];
      boneOrbitGroup.visible = true;
      const r = cfg.radius * areaMult;
      boneGuideRing.scale.set(r, r, 1);
      const bladeScale = 0.85 + 0.12 * bb.level + (areaMult - 1) * 0.4;
      for (let i = 0; i < boneBladeMeshes.length; i++) {
        boneBladeMeshes[i].visible = i < cfg.count;
        boneBladeMeshes[i].scale.set(bladeScale, bladeScale, bladeScale);
      }
    } else {
      boneOrbitGroup.visible = false;
    }

    // Sync Cursed Ring
    const cr = getWeaponEntry('cursed_ring');
    if (cr) {
      const cfg = WEAPON_DEFS.cursed_ring.levels[cr.level - 1];
      cursedRingGroup.visible = true;
      const r = cfg.radius * areaMult;
      cursedRingGroup.scale.set(r, 1, r);
    } else {
      cursedRingGroup.visible = false;
    }
  }

  function recalcPassives() {
    if (!player || !player.stats) return;
    const speedLv = getPassiveLevel('wolf_speed');
    const magnetLv = getPassiveLevel('magnet_charm');
    const mightLv = getPassiveLevel('feral_might');
    const reflexLv = getPassiveLevel('quick_reflex');
    const reachLv = getPassiveLevel('wide_reach');
    const ironLv = getPassiveLevel('iron_pelt');

    const prevMaxHp = typeof player.maxHp === 'number' ? player.maxHp : BASE_MAX_HP;

    player.stats.moveSpeedMult = 1 + speedLv * 0.12;
    player.stats.magnetRadius = BASE_MAGNET_RADIUS * (1 + magnetLv * 0.3);
    player.stats.damageMult = 1 + mightLv * 0.18;
    player.stats.cooldownMult = Math.max(0.45, 1 - reflexLv * 0.1);
    player.stats.areaMult = 1 + reachLv * 0.16;
    player.stats.maxHpBonus = ironLv * 20;
    player.stats.hpRegen = ironLv * 1.2;

    const newMaxHp = BASE_MAX_HP + player.stats.maxHpBonus;
    player.maxHp = newMaxHp;
    if (newMaxHp > prevMaxHp) {
      player.hp = Math.min(newMaxHp, player.hp + (newMaxHp - prevMaxHp));
    } else if (player.hp > newMaxHp) {
      player.hp = newMaxHp;
    }

    syncPersistentMeshes();
  }

  function makeChoiceObj(kind, id, currentLevel) {
    const nextLevel = Math.min(MAX_ITEM_LEVEL, currentLevel + 1);
    const isNew = currentLevel === 0;
    if (kind === 'weapon') {
      const def = WEAPON_DEFS[id];
      const lvInfo = def.levels[nextLevel - 1];
      return {
        kind: 'weapon',
        id: def.id,
        name: def.name,
        icon: def.icon,
        color: def.color,
        currentLevel,
        nextLevel,
        isNew,
        desc: lvInfo ? lvInfo.desc : def.desc,
      };
    }
    const def = PASSIVE_DEFS[id];
    return {
      kind: 'passive',
      id: def.id,
      name: def.name,
      icon: def.icon,
      color: def.color,
      currentLevel,
      nextLevel,
      isNew,
      desc: typeof def.perLevelDesc === 'function' ? def.perLevelDesc(nextLevel) : def.desc,
    };
  }

  function getLevelUpChoices(count = 3) {
    const eligibleWeapons = [];
    const eligiblePassives = [];

    const weaponList = Object.values(WEAPON_DEFS);
    for (let i = 0; i < weaponList.length; i++) {
      const def = weaponList[i];
      const owned = getWeaponEntry(def.id);
      if (owned) {
        if (owned.level < MAX_ITEM_LEVEL) {
          eligibleWeapons.push(makeChoiceObj('weapon', def.id, owned.level));
        }
      } else if (weapons.length < MAX_WEAPON_SLOTS) {
        eligibleWeapons.push(makeChoiceObj('weapon', def.id, 0));
      }
    }

    const passiveList = Object.values(PASSIVE_DEFS);
    for (let i = 0; i < passiveList.length; i++) {
      const def = passiveList[i];
      const owned = getPassiveEntry(def.id);
      if (owned) {
        if (owned.level < MAX_ITEM_LEVEL) {
          eligiblePassives.push(makeChoiceObj('passive', def.id, owned.level));
        }
      } else if (passives.length < MAX_PASSIVE_SLOTS) {
        eligiblePassives.push(makeChoiceObj('passive', def.id, 0));
      }
    }

    const combined = eligibleWeapons.concat(eligiblePassives);
    if (combined.length === 0) {
      return [{ ...BONUS_FALLBACK_CHOICE }];
    }

    shuffleInPlace(combined);
    const picks = combined.slice(0, Math.min(count, combined.length));

    // Early build-crafting polish: if player has only 1 weapon and weapons are eligible,
    // guarantee at least one weapon option in the 3 cards.
    if (weapons.length <= 1 && eligibleWeapons.length > 0 && !picks.some((p) => p.kind === 'weapon')) {
      const wPick = eligibleWeapons[Math.floor(Math.random() * eligibleWeapons.length)];
      picks[picks.length - 1] = wPick;
    }

    return picks;
  }

  function applyUpgrade(kind, id) {
    if (kind === 'bonus') {
      if (player) {
        if (typeof player.heal === 'function') player.heal(45);
        else player.hp = Math.min(player.maxHp || BASE_MAX_HP, (player.hp || 0) + 45);
      }
      if (enemyMgr && typeof enemyMgr.triggerGlobalMagnet === 'function') {
        enemyMgr.triggerGlobalMagnet();
      }
      return { ...BONUS_FALLBACK_CHOICE };
    }

    if (kind === 'weapon') {
      const def = WEAPON_DEFS[id];
      if (!def) return null;
      const owned = getWeaponEntry(id);
      if (owned) {
        if (owned.level < MAX_ITEM_LEVEL) {
          owned.level += 1;
        }
        syncPersistentMeshes();
        return owned;
      }
      if (weapons.length >= MAX_WEAPON_SLOTS) {
        return null;
      }
      const created = { id, level: 1 };
      weapons.push(created);
      if (cooldowns[id] !== undefined) {
        cooldowns[id] = 0.15;
      }
      syncPersistentMeshes();
      return created;
    }

    if (kind === 'passive') {
      const def = PASSIVE_DEFS[id];
      if (!def) return null;
      const owned = getPassiveEntry(id);
      if (owned) {
        if (owned.level < MAX_ITEM_LEVEL) {
          owned.level += 1;
        }
        recalcPassives();
        return owned;
      }
      if (passives.length >= MAX_PASSIVE_SLOTS) {
        return null;
      }
      const created = { id, level: 1 };
      passives.push(created);
      recalcPassives();
      return created;
    }

    return null;
  }

  function getRandomOwnedUpgrade() {
    const upgradable = [];
    for (let i = 0; i < weapons.length; i++) {
      if (weapons[i].level < MAX_ITEM_LEVEL) {
        upgradable.push(makeChoiceObj('weapon', weapons[i].id, weapons[i].level));
      }
    }
    for (let i = 0; i < passives.length; i++) {
      if (passives[i].level < MAX_ITEM_LEVEL) {
        upgradable.push(makeChoiceObj('passive', passives[i].id, passives[i].level));
      }
    }
    if (upgradable.length === 0) {
      return { ...BONUS_FALLBACK_CHOICE };
    }
    return upgradable[Math.floor(Math.random() * upgradable.length)];
  }

  // =========================================================================
  // WEAPON FIRING & VFX SPAWNERS
  // =========================================================================

  function spawnClawVfx(angle, range, arc, sweepSign) {
    let slot = null;
    for (let i = 0; i < clawPool.length; i++) {
      if (!clawPool[i].active) {
        slot = clawPool[i];
        break;
      }
    }
    if (!slot) slot = clawPool[0];

    slot.active = true;
    slot.age = 0;
    slot.duration = 0.24;
    slot.baseAngle = angle;
    slot.baseScale = range;
    slot.sweepSign = sweepSign;
    slot.group.visible = true;
    slot.group.position.set(player.x, (player.y || 0) + 1.25, player.z);
    slot.group.rotation.y = angle - sweepSign * 0.22;
    const widthScale = arc / 1.75;
    slot.group.scale.set(range * widthScale, 1.0, range);
    slot.tilt.rotation.z = sweepSign * 0.24;
    slot.matOuter.opacity = 0.92;
    slot.matCenter.opacity = 0.98;
  }

  function fireWolfClaw(level, callbacks) {
    const cfg = WEAPON_DEFS.wolf_claw.levels[level - 1];
    const dmgMult = (player.stats && player.stats.damageMult) || 1;
    const areaMult = (player.stats && player.stats.areaMult) || 1;
    const dmg = cfg.dmg * dmgMult;
    const range = cfg.range * areaMult;
    const arc = Math.min(Math.PI * 1.45, cfg.arc * (1 + (areaMult - 1) * 0.35));
    const cosHalf = Math.cos(arc * 0.5);

    const fwd = getPlayerForward();
    const baseAngle = Math.atan2(fwd.x, fwd.z);

    const directions = [{ fx: fwd.x, fz: fwd.z, angle: baseAngle, sign: 1 }];
    if (cfg.rear) {
      directions.push({ fx: -fwd.x, fz: -fwd.z, angle: baseAngle + Math.PI, sign: -1 });
    }

    const enemies = enemyMgr ? enemyMgr.enemies : [];
    const px = player.x;
    const pz = player.z;
    const closeSq = 2.1 * 2.1;

    for (let d = 0; d < directions.length; d++) {
      const dir = directions[d];
      spawnClawVfx(dir.angle, range, arc, dir.sign);

      // Hit barrels in front of slash
      hitBarrels(px + dir.fx * (range * 0.55), pz + dir.fz * (range * 0.55), range * 0.65);

      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.dead) continue;
        const dx = e.x - px;
        const dz = e.z - pz;
        const maxR = range + e.radius;
        const distSq = dx * dx + dz * dz;
        if (distSq > maxR * maxR) continue;

        let inCone = distSq <= closeSq;
        let invDist = 1;
        if (distSq > 0.0001) {
          invDist = 1 / Math.sqrt(distSq);
          if (!inCone) {
            const dot = (dx * invDist) * dir.fx + (dz * invDist) * dir.fz;
            if (dot >= cosHalf) inCone = true;
          }
        }
        if (inCone) {
          const kx = distSq > 0.0001 ? dx * invDist * 10.5 : dir.fx * 10.5;
          const kz = distSq > 0.0001 ? dz * invDist * 10.5 : dir.fz * 10.5;
          enemyMgr.damageEnemy(e, dmg, kx, kz, callbacks);
        }
      }
    }

    if (audio && typeof audio.playClaw === 'function') {
      audio.playClaw();
    }
  }

  function spawnExplosion(x, z, aoeRadius, dmg, callbacks) {
    let slot = null;
    for (let i = 0; i < explosionPool.length; i++) {
      if (!explosionPool[i].active) {
        slot = explosionPool[i];
        break;
      }
    }
    if (!slot) slot = explosionPool[0];

    slot.active = true;
    slot.age = 0;
    slot.duration = 0.42;
    slot.maxRadius = aoeRadius;
    slot.group.visible = true;
    slot.group.position.set(x, getGroundY(x, z) + 0.85, z);
    slot.outer.scale.set(0.3, 0.3, 0.3);
    slot.core.scale.set(0.2, 0.2, 0.2);
    slot.ring.scale.set(0.3, 0.3, 1);
    slot.outerMat.opacity = 0.85;
    slot.coreMat.opacity = 0.96;
    slot.ringMat.opacity = 0.9;

    for (let s = 0; s < slot.sparks.length; s++) {
      const sp = slot.sparks[s];
      const a = (s / slot.sparks.length) * Math.PI * 2 + Math.random() * 0.5;
      const spd = (2.8 + Math.random() * 2.4) * (aoeRadius * 0.45);
      sp.vx = Math.cos(a) * spd;
      sp.vy = 4.5 + Math.random() * 4.5;
      sp.vz = Math.sin(a) * spd;
      sp.mesh.position.set(0, 0, 0);
      sp.mesh.scale.set(1, 1, 1);
    }

    // Damage enemies in explosion circle (squared distance!)
    const enemies = enemyMgr ? enemyMgr.enemies : [];
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.dead) continue;
      const dx = e.x - x;
      const dz = e.z - z;
      const hitR = aoeRadius + e.radius;
      const distSq = dx * dx + dz * dz;
      if (distSq <= hitR * hitR) {
        const inv = distSq > 0.0001 ? 1 / Math.sqrt(distSq) : 0;
        enemyMgr.damageEnemy(e, dmg, dx * inv * 12, dz * inv * 12, callbacks);
      }
    }

    hitBarrels(x, z, aoeRadius);

    if (audio && typeof audio.playExplosion === 'function') {
      audio.playExplosion();
    }
  }

  function fireFireballs(level) {
    const cfg = WEAPON_DEFS.fireball.levels[level - 1];
    const dmgMult = (player.stats && player.stats.damageMult) || 1;
    const areaMult = (player.stats && player.stats.areaMult) || 1;
    const dmg = cfg.dmg * dmgMult;
    const aoe = cfg.aoe * areaMult;

    const enemies = enemyMgr ? enemyMgr.enemies : [];
    const px = player.x;
    const pz = player.z;
    const maxTargetSq = 34 * 34;

    // Pick up to cfg.count nearest living enemies
    const nearest = [];
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      const dx = e.x - px;
      const dz = e.z - pz;
      const dSq = dx * dx + dz * dz;
      if (dSq > maxTargetSq) continue;
      if (nearest.length < cfg.count) {
        nearest.push({ enemy: e, dSq });
        nearest.sort((a, b) => a.dSq - b.dSq);
      } else if (dSq < nearest[nearest.length - 1].dSq) {
        nearest[nearest.length - 1] = { enemy: e, dSq };
        nearest.sort((a, b) => a.dSq - b.dSq);
      }
    }

    const fwd = getPlayerForward();
    const baseAngle = Math.atan2(fwd.x, fwd.z);
    let launched = 0;

    for (let k = 0; k < cfg.count; k++) {
      let slot = null;
      for (let i = 0; i < fireballPool.length; i++) {
        if (!fireballPool[i].active) {
          slot = fireballPool[i];
          break;
        }
      }
      if (!slot) break;

      const target = nearest[k] ? nearest[k].enemy : nearest[0] ? nearest[0].enemy : null;
      let dirX;
      let dirZ;
      if (target) {
        const dx = target.x - px;
        const dz = target.z - pz;
        const len = Math.sqrt(dx * dx + dz * dz) || 1;
        const spread = cfg.count > 1 && !nearest[k] ? (k - (cfg.count - 1) * 0.5) * 0.24 : 0;
        const a = Math.atan2(dx / len, dz / len) + spread;
        dirX = Math.sin(a);
        dirZ = Math.cos(a);
      } else {
        const spread = cfg.count > 1 ? (k - (cfg.count - 1) * 0.5) * 0.26 : 0;
        const a = baseAngle + spread;
        dirX = Math.sin(a);
        dirZ = Math.cos(a);
      }

      slot.active = true;
      slot.x = px + dirX * 0.85;
      slot.y = (player.y || 0) + 1.3;
      slot.z = pz + dirZ * 0.85;
      slot.vx = dirX * cfg.speed;
      slot.vz = dirZ * cfg.speed;
      slot.speed = cfg.speed;
      slot.dmg = dmg;
      slot.aoe = aoe;
      slot.target = target;
      slot.travelled = 0;
      slot.maxDist = 28;
      slot.group.visible = true;
      slot.group.position.set(slot.x, slot.y, slot.z);
      slot.group.rotation.y = Math.atan2(dirX, dirZ);
      const s = 0.88 + areaMult * 0.18;
      slot.group.scale.set(s, s, s);
      launched++;
    }

    if (launched > 0 && audio && typeof audio.playFireball === 'function') {
      audio.playFireball();
    }
  }

  function spawnLightningBolt(x, z, aoeRadius, dmg, callbacks) {
    let slot = null;
    for (let i = 0; i < lightningPool.length; i++) {
      if (!lightningPool[i].active) {
        slot = lightningPool[i];
        break;
      }
    }
    if (!slot) slot = lightningPool[0];

    slot.active = true;
    slot.age = 0;
    slot.duration = 0.36;
    slot.maxRadius = aoeRadius;
    slot.group.visible = true;
    slot.group.position.set(x, getGroundY(x, z), z);
    slot.boltGroup.visible = true;
    slot.boltGroup.scale.set(1, 1, 1);
    slot.impact.scale.set(1.2, 1.2, 1.2);
    slot.shock.scale.set(0.35, 0.35, 1);
    slot.boltOuterMat.opacity = 0.88;
    slot.boltCoreMat.opacity = 1.0;
    slot.ringMat.opacity = 0.95;

    // Position 6 jagged sky-to-ground segments without allocating new geometry
    let curX = 0;
    let curZ = 0;
    const segCount = slot.segs.length;
    const segH = 22 / segCount;
    for (let s = 0; s < segCount; s++) {
      const nextX = s === segCount - 1 ? (Math.random() - 0.5) * 1.4 : (Math.random() - 0.5) * 2.1;
      const nextZ = s === segCount - 1 ? (Math.random() - 0.5) * 1.4 : (Math.random() - 0.5) * 2.1;
      const dx = nextX - curX;
      const dz = nextZ - curZ;
      const segLen = Math.sqrt(dx * dx + segH * segH + dz * dz);
      const seg = slot.segs[s];
      seg.position.set((curX + nextX) * 0.5, (s + 0.5) * segH, (curZ + nextZ) * 0.5);
      seg.scale.set(1, segLen, 1);
      seg.rotation.set(Math.atan2(dz, segH), 0, -Math.atan2(dx, segH));
      curX = nextX;
      curZ = nextZ;
    }

    // Zap enemies in AoE circle (squared distance!)
    const enemies = enemyMgr ? enemyMgr.enemies : [];
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.dead) continue;
      const dx = e.x - x;
      const dz = e.z - z;
      const hitR = aoeRadius + e.radius;
      const distSq = dx * dx + dz * dz;
      if (distSq <= hitR * hitR) {
        const inv = distSq > 0.0001 ? 1 / Math.sqrt(distSq) : 0;
        enemyMgr.damageEnemy(e, dmg, dx * inv * 6.5, dz * inv * 6.5, callbacks);
      }
    }

    hitBarrels(x, z, aoeRadius);
  }

  function fireLightning(level, callbacks) {
    const cfg = WEAPON_DEFS.lightning.levels[level - 1];
    const dmgMult = (player.stats && player.stats.damageMult) || 1;
    const areaMult = (player.stats && player.stats.areaMult) || 1;
    const dmg = cfg.dmg * dmgMult;
    const aoe = cfg.aoe * areaMult;

    const enemies = enemyMgr ? enemyMgr.enemies : [];
    const px = player.x;
    const pz = player.z;
    const maxRangeSq = 26 * 26;

    const nearby = [];
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      const dx = e.x - px;
      const dz = e.z - pz;
      if (dx * dx + dz * dz <= maxRangeSq) {
        nearby.push(e);
      }
    }

    if (nearby.length === 0) {
      return false;
    }

    shuffleInPlace(nearby);
    const strikeCount = Math.min(cfg.strikes, nearby.length);
    for (let s = 0; s < strikeCount; s++) {
      const t = nearby[s];
      spawnLightningBolt(t.x, t.z, aoe, dmg, callbacks);
    }

    if (audio && typeof audio.playLightning === 'function') {
      audio.playLightning();
    }
    return true;
  }

  function fireBoomerangAxes(level) {
    const cfg = WEAPON_DEFS.boomerang_axe.levels[level - 1];
    const dmgMult = (player.stats && player.stats.damageMult) || 1;
    const areaMult = (player.stats && player.stats.areaMult) || 1;
    const dmg = cfg.dmg * dmgMult;
    const size = cfg.size * (1 + (areaMult - 1) * 0.65);

    const fwd = getPlayerForward();
    let aimAngle = Math.atan2(fwd.x, fwd.z);

    // Slight auto-aim toward closest enemy within 20 units if available
    const enemies = enemyMgr ? enemyMgr.enemies : [];
    let bestSq = 20 * 20;
    let bestEnemy = null;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      const dx = e.x - player.x;
      const dz = e.z - player.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestSq) {
        bestSq = dSq;
        bestEnemy = e;
      }
    }
    if (bestEnemy) {
      aimAngle = Math.atan2(bestEnemy.x - player.x, bestEnemy.z - player.z);
    }

    let launched = 0;
    const launchSpeed = cfg.range * 1.48;
    for (let k = 0; k < cfg.count; k++) {
      let slot = null;
      for (let i = 0; i < axePool.length; i++) {
        if (!axePool[i].active) {
          slot = axePool[i];
          break;
        }
      }
      if (!slot) break;

      const spread = cfg.count > 1 ? (k - (cfg.count - 1) * 0.5) * 0.42 : 0;
      const a = aimAngle + spread;
      const dx = Math.sin(a);
      const dz = Math.cos(a);
      const curveSign = k % 2 === 0 ? 1 : -1;

      slot.active = true;
      slot.x = player.x + dx * 0.9;
      slot.y = (player.y || 0) + 1.2;
      slot.z = player.z + dz * 0.9;
      slot.vx = dx * launchSpeed;
      slot.vz = dz * launchSpeed;
      slot.curveX = -dz * 6.5 * curveSign;
      slot.curveZ = dx * 6.5 * curveSign;
      slot.dmg = dmg;
      slot.size = size;
      slot.hitRadius = 1.25 * size;
      slot.age = 0;
      slot.outTime = 0.68;
      slot.returning = false;
      slot.hitMap.clear();

      slot.group.visible = true;
      slot.group.position.set(slot.x, slot.y, slot.z);
      slot.group.scale.set(size, size, size);
      launched++;
    }

    if (launched > 0 && audio && typeof audio.playAxe === 'function') {
      audio.playAxe();
    }
  }

  // =========================================================================
  // MAIN FRAME UPDATE
  // =========================================================================

  function update(dt, time, callbacks) {
    if (!player) return;

    const cdMult = (player.stats && player.stats.cooldownMult) || 1;
    const dmgMult = (player.stats && player.stats.damageMult) || 1;
    const areaMult = (player.stats && player.stats.areaMult) || 1;
    const px = player.x;
    const py = player.y || 0;
    const pz = player.z;
    const enemies = enemyMgr ? enemyMgr.enemies : [];

    // 1. Auto-fire active cooldown weapons
    for (let w = 0; w < weapons.length; w++) {
      const item = weapons[w];
      const id = item.id;
      const lv = item.level;

      if (id === 'wolf_claw') {
        cooldowns.wolf_claw -= dt;
        if (cooldowns.wolf_claw <= 0) {
          const cfg = WEAPON_DEFS.wolf_claw.levels[lv - 1];
          cooldowns.wolf_claw = Math.max(0.25, cfg.cd * cdMult);
          fireWolfClaw(lv, callbacks);
        }
      } else if (id === 'fireball') {
        cooldowns.fireball -= dt;
        if (cooldowns.fireball <= 0) {
          const cfg = WEAPON_DEFS.fireball.levels[lv - 1];
          cooldowns.fireball = Math.max(0.35, cfg.cd * cdMult);
          fireFireballs(lv);
        }
      } else if (id === 'lightning') {
        cooldowns.lightning -= dt;
        if (cooldowns.lightning <= 0) {
          const cfg = WEAPON_DEFS.lightning.levels[lv - 1];
          const fired = fireLightning(lv, callbacks);
          cooldowns.lightning = fired ? Math.max(0.35, cfg.cd * cdMult) : 0.35;
        }
      } else if (id === 'boomerang_axe') {
        cooldowns.boomerang_axe -= dt;
        if (cooldowns.boomerang_axe <= 0) {
          const cfg = WEAPON_DEFS.boomerang_axe.levels[lv - 1];
          cooldowns.boomerang_axe = Math.max(0.4, cfg.cd * cdMult);
          fireBoomerangAxes(lv);
        }
      } else if (id === 'cursed_ring') {
        const cfg = WEAPON_DEFS.cursed_ring.levels[lv - 1];
        const radius = cfg.radius * areaMult;
        cursedRingGroup.visible = true;
        cursedRingGroup.position.set(px, getGroundY(px, pz), pz);
        cursedRingGroup.scale.set(radius, 1, radius);
        auraOuterMesh.rotation.z = time * 0.9;
        auraInnerMesh.rotation.z = -time * 1.55;
        auraShardsGroup.rotation.y = time * 1.3;

        cooldowns.cursed_ring -= dt;
        if (cooldowns.cursed_ring <= 0) {
          cooldowns.cursed_ring = Math.max(0.16, cfg.tick * cdMult);
          auraPulseAge = 0;
          const dmg = cfg.dmg * dmgMult;
          const knock = cfg.knock;

          hitBarrels(px, pz, radius);

          for (let i = enemies.length - 1; i >= 0; i--) {
            const e = enemies[i];
            if (e.dead) continue;
            const dx = e.x - px;
            const dz = e.z - pz;
            const hitR = radius + e.radius;
            const dSq = dx * dx + dz * dz;
            if (dSq <= hitR * hitR) {
              const inv = dSq > 0.0001 ? 1 / Math.sqrt(dSq) : 0;
              enemyMgr.damageEnemy(e, dmg, dx * inv * knock, dz * inv * knock, callbacks);
            }
          }
        }
      } else if (id === 'bone_blades') {
        const cfg = WEAPON_DEFS.bone_blades.levels[lv - 1];
        const radius = cfg.radius * areaMult;
        const dmg = cfg.dmg * dmgMult;
        boneOrbitGroup.visible = true;
        boneOrbitGroup.position.set(px, py + 1.15, pz);
        boneGuideRing.position.y = getGroundY(px, pz) - (py + 1.15) + 0.08;
        boneGuideRing.scale.set(radius, radius, 1);

        boneOrbitAngle += cfg.spinSpeed * dt;
        const bladeHitBase = 0.88 * (1 + (areaMult - 1) * 0.45);

        for (let b = 0; b < cfg.count; b++) {
          const a = boneOrbitAngle + (b / cfg.count) * Math.PI * 2;
          const ox = Math.cos(a) * radius;
          const oz = Math.sin(a) * radius;
          const mesh = boneBladeMeshes[b];
          mesh.visible = true;
          mesh.position.set(ox, Math.sin(time * 5 + b) * 0.1, oz);
          mesh.rotation.y = -a + Math.PI * 0.5;
          mesh.rotation.z = Math.sin(time * 7 + b) * 0.22;

          const wx = px + ox;
          const wz = pz + oz;
          hitBarrels(wx, wz, bladeHitBase + 0.35);

          for (let i = enemies.length - 1; i >= 0; i--) {
            const e = enemies[i];
            if (e.dead || e._bladeCd > 0) continue;
            const dx = e.x - wx;
            const dz = e.z - wz;
            const hitR = bladeHitBase + e.radius;
            if (dx * dx + dz * dz <= hitR * hitR) {
              e._bladeCd = 0.34;
              const kdx = e.x - px;
              const kdz = e.z - pz;
              const kInv = 1 / (Math.sqrt(kdx * kdx + kdz * kdz) || 1);
              enemyMgr.damageEnemy(e, dmg, kdx * kInv * 8.5, kdz * kInv * 8.5, callbacks);
              if (time - lastBladeSfxTime > 0.11 && audio && typeof audio.playBladeHit === 'function') {
                lastBladeSfxTime = time;
                audio.playBladeHit();
              }
            }
          }
        }
      }
    }

    // Update Cursed Ring tick pulse animation
    if (cursedRingGroup.visible) {
      if (auraPulseAge < 0.35) {
        auraPulseAge += dt;
        const p = Math.min(1, auraPulseAge / 0.35);
        const s = 0.28 + p * 0.76;
        auraPulseMesh.scale.set(s, s, 1);
        auraPulseMat.opacity = (1 - p) * 0.72;
      } else {
        auraPulseMat.opacity = 0;
      }
    }

    // 2. Update active Wolf Claw VFX
    for (let i = 0; i < clawPool.length; i++) {
      const c = clawPool[i];
      if (!c.active) continue;
      c.age += dt;
      if (c.age >= c.duration) {
        c.active = false;
        c.group.visible = false;
        continue;
      }
      const p = c.age / c.duration;
      c.group.position.set(px, py + 1.25, pz);
      c.group.rotation.y = c.baseAngle + c.sweepSign * (-0.24 + p * 0.52);
      const grow = 0.92 + p * 0.26;
      c.group.scale.y = 1 + p * 0.18;
      c.tilt.scale.set(grow, 1, grow);
      const alpha = 1 - p * p;
      c.matOuter.opacity = alpha * 0.9;
      c.matCenter.opacity = alpha;
    }

    // 3. Update active Fireball projectiles
    const arenaHalf = (world && world.arenaHalf) || 60;
    const bound = arenaHalf - 1.5;

    for (let i = 0; i < fireballPool.length; i++) {
      const f = fireballPool[i];
      if (!f.active) continue;

      // Soft homing toward living target
      if (f.target && !f.target.dead) {
        const tx = f.target.x - f.x;
        const tz = f.target.z - f.z;
        const tSq = tx * tx + tz * tz;
        if (tSq > 0.01) {
          const invT = 1 / Math.sqrt(tSq);
          const desVx = tx * invT * f.speed;
          const desVz = tz * invT * f.speed;
          const steer = Math.min(1, 3.6 * dt);
          f.vx += (desVx - f.vx) * steer;
          f.vz += (desVz - f.vz) * steer;
          const curLen = Math.sqrt(f.vx * f.vx + f.vz * f.vz) || 1;
          f.vx = (f.vx / curLen) * f.speed;
          f.vz = (f.vz / curLen) * f.speed;
        }
      }

      const stepX = f.vx * dt;
      const stepZ = f.vz * dt;
      f.x += stepX;
      f.z += stepZ;
      f.travelled += Math.sqrt(stepX * stepX + stepZ * stepZ);

      const fbGroundY = getGroundY(f.x, f.z);
      const desiredFbY =
        f.target && !f.target.dead
          ? Math.max(fbGroundY + 0.85, (f.target.y || 0) + 1.05)
          : fbGroundY + 1.15;
      f.y += (desiredFbY - f.y) * Math.min(1, 7.5 * dt);

      f.group.position.set(f.x, f.y, f.z);
      f.group.rotation.y = Math.atan2(f.vx, f.vz);
      f.shell.rotation.x += 9 * dt;
      f.shell.rotation.y += 11 * dt;

      let explode = f.travelled >= f.maxDist || Math.abs(f.x) >= bound || Math.abs(f.z) >= bound;

      if (!explode) {
        for (let j = 0; j < enemies.length; j++) {
          const e = enemies[j];
          if (e.dead) continue;
          const dx = e.x - f.x;
          const dz = e.z - f.z;
          const hitR = 0.72 + e.radius;
          if (dx * dx + dz * dz <= hitR * hitR) {
            explode = true;
            break;
          }
        }
      }

      if (!explode && world && Array.isArray(world.barrels)) {
        for (let b = 0; b < world.barrels.length; b++) {
          const bar = world.barrels[b];
          if (!bar || bar.broken) continue;
          const dx = bar.x - f.x;
          const dz = bar.z - f.z;
          if (dx * dx + dz * dz <= 1.55 * 1.55) {
            explode = true;
            break;
          }
        }
      }

      if (explode) {
        f.active = false;
        f.group.visible = false;
        spawnExplosion(f.x, f.z, f.aoe, f.dmg, callbacks);
      }
    }

    // 4. Update active Fireball Explosions
    for (let i = 0; i < explosionPool.length; i++) {
      const ex = explosionPool[i];
      if (!ex.active) continue;
      ex.age += dt;
      if (ex.age >= ex.duration) {
        ex.active = false;
        ex.group.visible = false;
        continue;
      }
      const p = ex.age / ex.duration;
      const easeOut = 1 - (1 - p) * (1 - p);
      const r = 0.35 + easeOut * ex.maxRadius;
      ex.outer.scale.set(r, r * 0.78, r);
      ex.outer.rotation.y += 4.5 * dt;
      const cr = Math.max(0.05, r * 0.62 * (1 - p * 0.4));
      ex.core.scale.set(cr, cr * 0.8, cr);
      ex.ring.scale.set(r * 1.08, r * 1.08, 1);

      const alpha = 1 - p;
      ex.outerMat.opacity = alpha * 0.75;
      ex.coreMat.opacity = alpha * 0.95;
      ex.ringMat.opacity = alpha * 0.88;

      for (let s = 0; s < ex.sparks.length; s++) {
        const sp = ex.sparks[s];
        sp.vy -= 18 * dt;
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y = Math.max(-0.7, sp.mesh.position.y + sp.vy * dt);
        sp.mesh.position.z += sp.vz * dt;
        const ss = Math.max(0.05, 1 - p);
        sp.mesh.scale.set(ss, ss, ss);
      }
    }

    // 5. Update active Lightning VFX
    for (let i = 0; i < lightningPool.length; i++) {
      const bolt = lightningPool[i];
      if (!bolt.active) continue;
      bolt.age += dt;
      if (bolt.age >= bolt.duration) {
        bolt.active = false;
        bolt.group.visible = false;
        continue;
      }
      const p = bolt.age / bolt.duration;
      const boltFade = Math.max(0, 1 - p * 1.35);
      const flicker = Math.sin(bolt.age * 70) > -0.35 ? 1 : 0.45;
      bolt.boltGroup.visible = boltFade > 0.02;
      bolt.boltGroup.scale.set(0.35 + boltFade * 0.95, 1, 0.35 + boltFade * 0.95);
      bolt.boltOuterMat.opacity = boltFade * 0.86 * flicker;
      bolt.boltCoreMat.opacity = boltFade * flicker;

      const impS = Math.max(0.05, (1 - p) * 1.5);
      bolt.impact.scale.set(impS, impS, impS);
      bolt.impact.rotation.y += 12 * dt;

      const ringR = 0.35 + (1 - (1 - p) * (1 - p)) * bolt.maxRadius;
      bolt.shock.scale.set(ringR, ringR, 1);
      bolt.ringMat.opacity = (1 - p) * 0.92;
    }

    // 6. Update active Boomerang Axes
    for (let i = 0; i < axePool.length; i++) {
      const axe = axePool[i];
      if (!axe.active) continue;
      axe.age += dt;

      if (axe.age >= 2.7) {
        axe.active = false;
        axe.group.visible = false;
        continue;
      }

      if (!axe.returning) {
        // Decelerate smoothly with a gentle curved boomerang arc
        const drag = Math.max(0, 1 - 2.35 * dt);
        axe.vx = axe.vx * drag + axe.curveX * dt;
        axe.vz = axe.vz * drag + axe.curveZ * dt;
        if (axe.age >= axe.outTime) {
          axe.returning = true;
        }
      } else {
        // Curve back smoothly toward live player position
        const dx = px - axe.x;
        const dz = pz - axe.z;
        const distSq = dx * dx + dz * dz;
        if (distSq <= 1.5 * 1.5) {
          axe.active = false;
          axe.group.visible = false;
          continue;
        }
        const inv = 1 / Math.sqrt(distSq);
        const pull = 36 + (axe.age - axe.outTime) * 18;
        axe.vx += dx * inv * pull * dt;
        axe.vz += dz * inv * pull * dt;
        const spdSq = axe.vx * axe.vx + axe.vz * axe.vz;
        const maxSpd = 26;
        if (spdSq > maxSpd * maxSpd) {
          const invS = maxSpd / Math.sqrt(spdSq);
          axe.vx *= invS;
          axe.vz *= invS;
        }
      }

      axe.x += axe.vx * dt;
      axe.z += axe.vz * dt;
      const targetAxeY = Math.max(getGroundY(axe.x, axe.z) + 1.05, py + 1.15);
      axe.y += (targetAxeY - axe.y) * Math.min(1, 9 * dt);
      axe.group.position.set(axe.x, axe.y, axe.z);
      axe.spinGroup.rotation.y += 15 * dt;

      // Decay per-enemy hit cooldowns so outbound + return both hit cleanly
      for (const [eid, rem] of axe.hitMap) {
        if (rem - dt <= 0) axe.hitMap.delete(eid);
        else axe.hitMap.set(eid, rem - dt);
      }

      hitBarrels(axe.x, axe.z, axe.hitRadius);

      for (let j = enemies.length - 1; j >= 0; j--) {
        const e = enemies[j];
        if (e.dead || axe.hitMap.has(e.id)) continue;
        const dx = e.x - axe.x;
        const dz = e.z - axe.z;
        const hitR = axe.hitRadius + e.radius;
        if (dx * dx + dz * dz <= hitR * hitR) {
          axe.hitMap.set(e.id, 0.38);
          const vLen = Math.sqrt(axe.vx * axe.vx + axe.vz * axe.vz) || 1;
          enemyMgr.damageEnemy(e, axe.dmg, (axe.vx / vLen) * 9, (axe.vz / vLen) * 9, callbacks);
        }
      }
    }
  }

  function reset() {
    weapons.length = 0;
    weapons.push({ id: 'wolf_claw', level: 1 });
    passives.length = 0;

    cooldowns.wolf_claw = 0.25;
    cooldowns.fireball = 0.4;
    cooldowns.lightning = 0.5;
    cooldowns.cursed_ring = 0.15;
    cooldowns.boomerang_axe = 0.45;
    boneOrbitAngle = 0;
    lastBladeSfxTime = -10;
    auraPulseAge = 1;

    for (let i = 0; i < clawPool.length; i++) {
      clawPool[i].active = false;
      clawPool[i].group.visible = false;
    }
    for (let i = 0; i < fireballPool.length; i++) {
      fireballPool[i].active = false;
      fireballPool[i].target = null;
      fireballPool[i].group.visible = false;
    }
    for (let i = 0; i < explosionPool.length; i++) {
      explosionPool[i].active = false;
      explosionPool[i].group.visible = false;
    }
    for (let i = 0; i < lightningPool.length; i++) {
      lightningPool[i].active = false;
      lightningPool[i].group.visible = false;
    }
    for (let i = 0; i < axePool.length; i++) {
      axePool[i].active = false;
      axePool[i].hitMap.clear();
      axePool[i].group.visible = false;
    }

    boneOrbitGroup.visible = false;
    cursedRingGroup.visible = false;
    auraPulseMat.opacity = 0;

    recalcPassives();
  }

  // Initialize starter state cleanly
  recalcPassives();

  return {
    weapons,
    passives,
    recalcPassives,
    getLevelUpChoices,
    applyUpgrade,
    getRandomOwnedUpgrade,
    update,
    reset,
  };
}
