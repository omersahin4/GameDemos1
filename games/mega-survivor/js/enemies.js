import * as THREE from 'three';

const DEFAULT_ARENA_HALF = 60;
const MAX_REGULAR_ENEMIES = 128;
const MAX_GEMS = 260;
const MAX_ENEMY_PROJECTILES = 120;
const CELL_SIZE = 4;

export const BOSS_SCHEDULE = [
  { time: 90, id: 'king_slime', name: 'Dev Kral Slime', isFinal: false },
  { time: 180, id: 'bone_lord', name: 'Kemik Lordu', isFinal: false },
  { time: 300, id: 'vampire_lord', name: 'Vampir Lordu', isFinal: true },
];

const ENEMY_STATS = {
  slime: {
    name: 'Balçık',
    hp: 26,
    speed: 3.45,
    damage: 8,
    radius: 0.68,
    height: 1.05,
    xp: 10,
    knockResist: 1.0,
    isBoss: false,
  },
  skeleton: {
    name: 'İskelet',
    hp: 52,
    speed: 4.5,
    damage: 12,
    radius: 0.68,
    height: 1.85,
    xp: 10,
    knockResist: 0.85,
    isBoss: false,
  },
  vampire: {
    name: 'Vampir',
    hp: 88,
    speed: 5.5,
    damage: 16,
    radius: 0.72,
    height: 2.05,
    xp: 25,
    knockResist: 0.75,
    isBoss: false,
  },
  golem: {
    name: 'Taş Golem',
    hp: 210,
    speed: 2.85,
    damage: 24,
    radius: 1.12,
    height: 2.65,
    xp: 25,
    knockResist: 0.28,
    isBoss: false,
  },
  warlock: {
    name: 'Kara Büyücü',
    hp: 62,
    speed: 3.7,
    damage: 13,
    projDamage: 14,
    radius: 0.7,
    height: 2.05,
    xp: 25,
    knockResist: 0.85,
    isBoss: false,
    isRanged: true,
  },
  king_slime: {
    name: 'Dev Kral Slime',
    hp: 950,
    speed: 3.6,
    damage: 24,
    radius: 2.15,
    height: 3.4,
    xp: 160,
    knockResist: 0.14,
    isBoss: true,
  },
  bone_lord: {
    name: 'Kemik Lordu',
    hp: 2150,
    speed: 4.55,
    damage: 32,
    radius: 1.55,
    height: 4.0,
    xp: 280,
    knockResist: 0.12,
    isBoss: true,
  },
  vampire_lord: {
    name: 'Vampir Lordu',
    hp: 3800,
    speed: 5.1,
    damage: 38,
    radius: 1.7,
    height: 4.4,
    xp: 500,
    knockResist: 0.1,
    isBoss: true,
  },
};

const ENDLESS_BOSS_ORDER = ['king_slime', 'bone_lord', 'vampire_lord'];

let sharedAssets = null;

function getSharedAssets() {
  if (sharedAssets) return sharedAssets;

  // Shared geometries (allocated ONCE)
  const geo = {
    shadow: new THREE.CircleGeometry(1, 10),
    // Slime
    slimeOuter: new THREE.BoxGeometry(1.06, 0.92, 1.06),
    slimeCore: new THREE.BoxGeometry(0.54, 0.48, 0.54),
    slimeEye: new THREE.BoxGeometry(0.16, 0.2, 0.08),
    slimeEyeShine: new THREE.BoxGeometry(0.06, 0.06, 0.04),
    // Skeleton
    skelTorso: new THREE.BoxGeometry(0.62, 0.72, 0.34),
    skelRib: new THREE.BoxGeometry(0.66, 0.09, 0.37),
    skelPelvis: new THREE.BoxGeometry(0.52, 0.18, 0.3),
    skelSkull: new THREE.BoxGeometry(0.54, 0.52, 0.5),
    skelJaw: new THREE.BoxGeometry(0.36, 0.16, 0.36),
    skelEye: new THREE.BoxGeometry(0.13, 0.13, 0.08),
    skelLimb: new THREE.BoxGeometry(0.16, 0.68, 0.16),
    swordBlade: new THREE.BoxGeometry(0.12, 0.92, 0.06),
    swordGuard: new THREE.BoxGeometry(0.32, 0.09, 0.12),
    swordHilt: new THREE.BoxGeometry(0.09, 0.22, 0.09),
    // Vampire
    vampTorso: new THREE.BoxGeometry(0.66, 0.84, 0.38),
    vampVest: new THREE.BoxGeometry(0.42, 0.72, 0.41),
    vampHead: new THREE.BoxGeometry(0.5, 0.54, 0.48),
    vampHair: new THREE.BoxGeometry(0.54, 0.18, 0.52),
    vampEye: new THREE.BoxGeometry(0.13, 0.09, 0.06),
    vampCapeBack: new THREE.BoxGeometry(0.95, 1.38, 0.12),
    vampCapeSide: new THREE.BoxGeometry(0.28, 1.32, 0.48),
    vampCollar: new THREE.BoxGeometry(0.76, 0.36, 0.12),
    vampArm: new THREE.BoxGeometry(0.18, 0.68, 0.18),
    vampLeg: new THREE.BoxGeometry(0.22, 0.72, 0.22),
    // Golem
    golemChest: new THREE.BoxGeometry(1.48, 1.24, 0.96),
    golemWaist: new THREE.BoxGeometry(1.06, 0.44, 0.74),
    golemHead: new THREE.BoxGeometry(0.68, 0.58, 0.66),
    golemVisor: new THREE.BoxGeometry(0.52, 0.14, 0.08),
    golemShoulder: new THREE.DodecahedronGeometry(0.5, 0),
    golemArm: new THREE.BoxGeometry(0.46, 1.22, 0.48),
    golemFist: new THREE.BoxGeometry(0.58, 0.52, 0.58),
    golemLeg: new THREE.BoxGeometry(0.48, 0.95, 0.54),
    golemRune: new THREE.BoxGeometry(0.2, 0.54, 0.08),
    // King Slime extras
    crownBand: new THREE.CylinderGeometry(0.82, 0.74, 0.34, 8),
    crownSpike: new THREE.ConeGeometry(0.22, 0.56, 4),
    crownGem: new THREE.OctahedronGeometry(0.16, 0),
    kingCore: new THREE.OctahedronGeometry(0.92, 0),
    kingGrin: new THREE.BoxGeometry(1.15, 0.22, 0.12),
    // Bone Lord extras
    horn: new THREE.ConeGeometry(0.18, 0.95, 5),
    pauldrons: new THREE.DodecahedronGeometry(0.58, 0),
    greatBlade: new THREE.BoxGeometry(0.28, 2.3, 0.1),
    greatFlame: new THREE.BoxGeometry(0.38, 2.1, 0.06),
    greatGuard: new THREE.BoxGeometry(0.9, 0.22, 0.24),
    // Vampire Lord extras
    haloRing: new THREE.TorusGeometry(1.15, 0.11, 6, 14),
    haloShard: new THREE.OctahedronGeometry(0.22, 0),
    batWing: new THREE.BoxGeometry(1.75, 1.45, 0.12),
    bossAura: new THREE.RingGeometry(1.45, 1.85, 18),
    // Warlock (ranged hooded mage)
    warlockSkirt: new THREE.ConeGeometry(0.56, 1.05, 6),
    warlockTorso: new THREE.BoxGeometry(0.58, 0.72, 0.36),
    warlockTrim: new THREE.BoxGeometry(0.22, 0.74, 0.39),
    warlockHood: new THREE.ConeGeometry(0.42, 0.74, 5),
    warlockFaceVoid: new THREE.BoxGeometry(0.36, 0.34, 0.34),
    warlockSleeve: new THREE.BoxGeometry(0.2, 0.62, 0.2),
    warlockStaff: new THREE.CylinderGeometry(0.055, 0.065, 2.05, 5),
    warlockOrb: new THREE.OctahedronGeometry(0.22, 0),
    // Enemy bullet-hell projectile
    projCore: new THREE.OctahedronGeometry(0.28, 0),
    projHalo: new THREE.IcosahedronGeometry(0.46, 0),
    projGround: new THREE.RingGeometry(0.22, 0.42, 10),
    // XP Gem
    gem: new THREE.OctahedronGeometry(0.32, 0),
  };

  // Shared materials (allocated ONCE, flatShading: true)
  const mat = {
    shadow: new THREE.MeshBasicMaterial({
      color: 0x050a08,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    }),
    flash: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    // Slime
    slimeOuter: new THREE.MeshLambertMaterial({
      color: 0x3be858,
      emissive: 0x0d3d16,
      transparent: true,
      opacity: 0.84,
      flatShading: true,
    }),
    slimeCore: new THREE.MeshLambertMaterial({
      color: 0x168029,
      emissive: 0x082e10,
      flatShading: true,
    }),
    darkEye: new THREE.MeshBasicMaterial({ color: 0x0f1712 }),
    whiteShine: new THREE.MeshBasicMaterial({ color: 0xf4fff6 }),
    // Skeleton
    bone: new THREE.MeshLambertMaterial({ color: 0xe6dfc8, flatShading: true }),
    boneDark: new THREE.MeshLambertMaterial({ color: 0x33302b, flatShading: true }),
    skelEyeGlow: new THREE.MeshBasicMaterial({ color: 0xb9ff66 }),
    iron: new THREE.MeshLambertMaterial({ color: 0x9aa4b2, flatShading: true }),
    ironDark: new THREE.MeshLambertMaterial({ color: 0x3b424d, flatShading: true }),
    // Vampire
    vampBlack: new THREE.MeshLambertMaterial({ color: 0x1c1724, flatShading: true }),
    vampCrimson: new THREE.MeshLambertMaterial({
      color: 0xa61229,
      emissive: 0x2d040b,
      flatShading: true,
    }),
    vampSkin: new THREE.MeshLambertMaterial({ color: 0xd9d2e0, flatShading: true }),
    redGlow: new THREE.MeshBasicMaterial({ color: 0xff223c }),
    // Golem
    stone: new THREE.MeshLambertMaterial({ color: 0x6c747e, flatShading: true }),
    stoneDark: new THREE.MeshLambertMaterial({ color: 0x454c54, flatShading: true }),
    cyanGlow: new THREE.MeshBasicMaterial({ color: 0x40f0ff }),
    // King Slime
    kingSlimeOuter: new THREE.MeshLambertMaterial({
      color: 0x22f56b,
      emissive: 0x105e2a,
      transparent: true,
      opacity: 0.86,
      flatShading: true,
    }),
    kingSlimeCore: new THREE.MeshBasicMaterial({ color: 0xa8ff70 }),
    gold: new THREE.MeshLambertMaterial({
      color: 0xffcb2b,
      emissive: 0x614200,
      flatShading: true,
    }),
    goldEye: new THREE.MeshBasicMaterial({ color: 0xffe44d }),
    rubyGlow: new THREE.MeshBasicMaterial({ color: 0xff2a55 }),
    // Bone Lord
    boneLordArmor: new THREE.MeshLambertMaterial({ color: 0x282633, flatShading: true }),
    hornMat: new THREE.MeshLambertMaterial({ color: 0x3a2a24, flatShading: true }),
    fireGlow: new THREE.MeshBasicMaterial({ color: 0xff7315 }),
    fireCore: new THREE.MeshBasicMaterial({ color: 0xffe46b }),
    // Vampire Lord
    haloDark: new THREE.MeshLambertMaterial({
      color: 0x12091c,
      emissive: 0x3c0722,
      flatShading: true,
    }),
    bossAuraMat: new THREE.MeshBasicMaterial({
      color: 0xff1e42,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    // XP Gems (3 tiers)
    gemBlue: new THREE.MeshLambertMaterial({
      color: 0x38b6ff,
      emissive: 0x0f56a6,
      flatShading: true,
    }),
    gemGreen: new THREE.MeshLambertMaterial({
      color: 0x34f57b,
      emissive: 0x0d7033,
      flatShading: true,
    }),
    gemPurple: new THREE.MeshLambertMaterial({
      color: 0xd04bff,
      emissive: 0x65128a,
      flatShading: true,
    }),
    // Warlock & enemy projectiles
    warlockRobe: new THREE.MeshLambertMaterial({
      color: 0x2f154c,
      emissive: 0x130624,
      flatShading: true,
    }),
    warlockTrim: new THREE.MeshLambertMaterial({
      color: 0xb81852,
      emissive: 0x38051a,
      flatShading: true,
    }),
    warlockVoid: new THREE.MeshBasicMaterial({ color: 0x0b0712 }),
    warlockWood: new THREE.MeshLambertMaterial({ color: 0x4d311d, flatShading: true }),
    magentaGlow: new THREE.MeshBasicMaterial({ color: 0xff3ec4 }),
    projCore: new THREE.MeshBasicMaterial({ color: 0xffe6f9 }),
    projShell: new THREE.MeshBasicMaterial({
      color: 0xff1e6e,
      transparent: true,
      opacity: 0.78,
    }),
    projBossShell: new THREE.MeshBasicMaterial({
      color: 0xff4c1e,
      transparent: true,
      opacity: 0.82,
    }),
    projGround: new THREE.MeshBasicMaterial({
      color: 0xff2b80,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  };

  sharedAssets = { geo, mat };
  return sharedAssets;
}

function addShadow(parent, radius, assets) {
  const shadow = new THREE.Mesh(assets.geo.shadow, assets.mat.shadow);
  shadow.rotation.x = -Math.PI * 0.5;
  shadow.position.y = 0.04;
  shadow.scale.set(radius, radius, 1);
  shadow.userData.noFlash = true;
  parent.add(shadow);
  return shadow;
}

function tagBaseMaterials(root) {
  const flashables = [];
  root.traverse((obj) => {
    if (obj.isMesh && !obj.userData.noFlash) {
      obj.userData.baseMat = obj.material;
      flashables.push(obj);
    }
  });
  root.userData.flashables = flashables;
}

function buildEnemyMesh(type, assets) {
  const { geo, mat } = assets;
  const root = new THREE.Group();
  const parts = {};

  if (type === 'slime') {
    addShadow(root, 0.78, assets);
    const body = new THREE.Group();
    body.position.y = 0.48;

    const core = new THREE.Mesh(geo.slimeCore, mat.slimeCore);
    body.add(core);

    const outer = new THREE.Mesh(geo.slimeOuter, mat.slimeOuter);
    body.add(outer);

    const eyeL = new THREE.Mesh(geo.slimeEye, mat.darkEye);
    eyeL.position.set(-0.22, 0.1, 0.52);
    body.add(eyeL);

    const eyeR = new THREE.Mesh(geo.slimeEye, mat.darkEye);
    eyeR.position.set(0.22, 0.1, 0.52);
    body.add(eyeR);

    const shineL = new THREE.Mesh(geo.slimeEyeShine, mat.whiteShine);
    shineL.position.set(-0.18, 0.15, 0.56);
    body.add(shineL);

    const shineR = new THREE.Mesh(geo.slimeEyeShine, mat.whiteShine);
    shineR.position.set(0.26, 0.15, 0.56);
    body.add(shineR);

    root.add(body);
    parts.body = body;
  } else if (type === 'skeleton') {
    addShadow(root, 0.72, assets);
    const body = new THREE.Group();

    const pelvis = new THREE.Mesh(geo.skelPelvis, mat.bone);
    pelvis.position.y = 0.72;
    body.add(pelvis);

    const torso = new THREE.Mesh(geo.skelTorso, mat.bone);
    torso.position.y = 1.15;
    body.add(torso);

    const rib1 = new THREE.Mesh(geo.skelRib, mat.boneDark);
    rib1.position.y = 1.24;
    body.add(rib1);

    const rib2 = new THREE.Mesh(geo.skelRib, mat.boneDark);
    rib2.position.y = 1.04;
    body.add(rib2);

    const skull = new THREE.Mesh(geo.skelSkull, mat.bone);
    skull.position.y = 1.78;
    body.add(skull);

    const jaw = new THREE.Mesh(geo.skelJaw, mat.bone);
    jaw.position.set(0, 1.52, 0.05);
    body.add(jaw);

    const eyeL = new THREE.Mesh(geo.skelEye, mat.darkEye);
    eyeL.position.set(-0.13, 1.8, 0.24);
    body.add(eyeL);
    const eyeR = new THREE.Mesh(geo.skelEye, mat.darkEye);
    eyeR.position.set(0.13, 1.8, 0.24);
    body.add(eyeR);

    const pupilL = new THREE.Mesh(geo.slimeEyeShine, mat.skelEyeGlow);
    pupilL.position.set(-0.13, 1.8, 0.28);
    body.add(pupilL);
    const pupilR = new THREE.Mesh(geo.slimeEyeShine, mat.skelEyeGlow);
    pupilR.position.set(0.13, 1.8, 0.28);
    body.add(pupilR);

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.17, 0.68, 0);
    const leftLegMesh = new THREE.Mesh(geo.skelLimb, mat.bone);
    leftLegMesh.position.y = -0.34;
    leftLeg.add(leftLegMesh);
    body.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.17, 0.68, 0);
    const rightLegMesh = new THREE.Mesh(geo.skelLimb, mat.bone);
    rightLegMesh.position.y = -0.34;
    rightLeg.add(rightLegMesh);
    body.add(rightLeg);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.42, 1.4, 0);
    const leftArmMesh = new THREE.Mesh(geo.skelLimb, mat.bone);
    leftArmMesh.position.y = -0.3;
    leftArm.add(leftArmMesh);
    body.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.42, 1.4, 0);
    const rightArmMesh = new THREE.Mesh(geo.skelLimb, mat.bone);
    rightArmMesh.position.y = -0.3;
    rightArm.add(rightArmMesh);

    const sword = new THREE.Group();
    sword.position.set(0, -0.58, 0.28);
    sword.rotation.x = Math.PI * 0.38;
    const hilt = new THREE.Mesh(geo.swordHilt, mat.ironDark);
    const guard = new THREE.Mesh(geo.swordGuard, mat.ironDark);
    guard.position.y = 0.14;
    const blade = new THREE.Mesh(geo.swordBlade, mat.iron);
    blade.position.y = 0.64;
    sword.add(hilt, guard, blade);
    rightArm.add(sword);
    body.add(rightArm);

    root.add(body);
    parts.body = body;
    parts.leftLeg = leftLeg;
    parts.rightLeg = rightLeg;
    parts.leftArm = leftArm;
    parts.rightArm = rightArm;
  } else if (type === 'vampire') {
    addShadow(root, 0.82, assets);
    const body = new THREE.Group();

    const torso = new THREE.Mesh(geo.vampTorso, mat.vampBlack);
    torso.position.y = 1.18;
    body.add(torso);

    const vest = new THREE.Mesh(geo.vampVest, mat.vampCrimson);
    vest.position.y = 1.18;
    body.add(vest);

    const capeBack = new THREE.Mesh(geo.vampCapeBack, mat.vampBlack);
    capeBack.position.set(0, 1.05, -0.32);
    capeBack.rotation.x = 0.22;
    body.add(capeBack);

    const capeInner = new THREE.Mesh(geo.vampCapeBack, mat.vampCrimson);
    capeInner.scale.set(0.84, 0.94, 0.5);
    capeInner.position.set(0, 1.04, -0.24);
    capeInner.rotation.x = 0.22;
    body.add(capeInner);

    const capeL = new THREE.Mesh(geo.vampCapeSide, mat.vampBlack);
    capeL.position.set(-0.46, 1.02, -0.06);
    capeL.rotation.z = 0.18;
    body.add(capeL);

    const capeR = new THREE.Mesh(geo.vampCapeSide, mat.vampBlack);
    capeR.position.set(0.46, 1.02, -0.06);
    capeR.rotation.z = -0.18;
    body.add(capeR);

    const collar = new THREE.Mesh(geo.vampCollar, mat.vampCrimson);
    collar.position.set(0, 1.66, -0.22);
    collar.rotation.x = -0.18;
    body.add(collar);

    const head = new THREE.Mesh(geo.vampHead, mat.vampSkin);
    head.position.y = 1.86;
    body.add(head);

    const hair = new THREE.Mesh(geo.vampHair, mat.vampBlack);
    hair.position.set(0, 2.12, -0.02);
    body.add(hair);

    const eyeL = new THREE.Mesh(geo.vampEye, mat.redGlow);
    eyeL.position.set(-0.12, 1.88, 0.24);
    body.add(eyeL);
    const eyeR = new THREE.Mesh(geo.vampEye, mat.redGlow);
    eyeR.position.set(0.12, 1.88, 0.24);
    body.add(eyeR);

    const leftLeg = new THREE.Mesh(geo.vampLeg, mat.vampBlack);
    leftLeg.position.set(-0.18, 0.42, 0);
    body.add(leftLeg);
    const rightLeg = new THREE.Mesh(geo.vampLeg, mat.vampBlack);
    rightLeg.position.set(0.18, 0.42, 0);
    body.add(rightLeg);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.44, 1.44, 0.08);
    const leftArmMesh = new THREE.Mesh(geo.vampArm, mat.vampBlack);
    leftArmMesh.position.set(0, -0.24, 0.16);
    leftArmMesh.rotation.x = -0.75;
    leftArm.add(leftArmMesh);
    body.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.44, 1.44, 0.08);
    const rightArmMesh = new THREE.Mesh(geo.vampArm, mat.vampBlack);
    rightArmMesh.position.set(0, -0.24, 0.16);
    rightArmMesh.rotation.x = -0.75;
    rightArm.add(rightArmMesh);
    body.add(rightArm);

    root.add(body);
    parts.body = body;
    parts.leftArm = leftArm;
    parts.rightArm = rightArm;
    parts.capeBack = capeBack;
  } else if (type === 'golem') {
    addShadow(root, 1.3, assets);
    const body = new THREE.Group();

    const waist = new THREE.Mesh(geo.golemWaist, mat.stoneDark);
    waist.position.y = 1.06;
    body.add(waist);

    const chest = new THREE.Mesh(geo.golemChest, mat.stone);
    chest.position.y = 1.84;
    body.add(chest);

    const runeC = new THREE.Mesh(geo.golemRune, mat.cyanGlow);
    runeC.position.set(0, 1.88, 0.49);
    body.add(runeC);

    const shoulderL = new THREE.Mesh(geo.golemShoulder, mat.stoneDark);
    shoulderL.position.set(-0.96, 2.28, 0);
    body.add(shoulderL);

    const shoulderR = new THREE.Mesh(geo.golemShoulder, mat.stoneDark);
    shoulderR.position.set(0.96, 2.28, 0);
    body.add(shoulderR);

    const head = new THREE.Mesh(geo.golemHead, mat.stone);
    head.position.set(0, 2.52, 0.14);
    body.add(head);

    const visor = new THREE.Mesh(geo.golemVisor, mat.cyanGlow);
    visor.position.set(0, 2.54, 0.47);
    body.add(visor);

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.38, 0.92, 0);
    const leftLegMesh = new THREE.Mesh(geo.golemLeg, mat.stoneDark);
    leftLegMesh.position.y = -0.46;
    leftLeg.add(leftLegMesh);
    body.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.38, 0.92, 0);
    const rightLegMesh = new THREE.Mesh(geo.golemLeg, mat.stoneDark);
    rightLegMesh.position.y = -0.46;
    rightLeg.add(rightLegMesh);
    body.add(rightLeg);

    const leftArm = new THREE.Group();
    leftArm.position.set(-1.02, 2.1, 0);
    const leftArmMesh = new THREE.Mesh(geo.golemArm, mat.stone);
    leftArmMesh.position.y = -0.58;
    const leftFist = new THREE.Mesh(geo.golemFist, mat.stoneDark);
    leftFist.position.y = -1.24;
    leftArm.add(leftArmMesh, leftFist);
    body.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(1.02, 2.1, 0);
    const rightArmMesh = new THREE.Mesh(geo.golemArm, mat.stone);
    rightArmMesh.position.y = -0.58;
    const rightFist = new THREE.Mesh(geo.golemFist, mat.stoneDark);
    rightFist.position.y = -1.24;
    rightArm.add(rightArmMesh, rightFist);
    body.add(rightArm);

    root.add(body);
    parts.body = body;
    parts.leftLeg = leftLeg;
    parts.rightLeg = rightLeg;
    parts.leftArm = leftArm;
    parts.rightArm = rightArm;
  } else if (type === 'warlock') {
    addShadow(root, 0.82, assets);
    const body = new THREE.Group();

    const skirt = new THREE.Mesh(geo.warlockSkirt, mat.warlockRobe);
    skirt.position.y = 0.56;
    body.add(skirt);

    const torso = new THREE.Mesh(geo.warlockTorso, mat.warlockRobe);
    torso.position.y = 1.2;
    body.add(torso);

    const trim = new THREE.Mesh(geo.warlockTrim, mat.warlockTrim);
    trim.position.set(0, 1.18, 0.02);
    body.add(trim);

    const faceVoid = new THREE.Mesh(geo.warlockFaceVoid, mat.warlockVoid);
    faceVoid.position.set(0, 1.72, 0.06);
    body.add(faceVoid);

    const hood = new THREE.Mesh(geo.warlockHood, mat.warlockRobe);
    hood.position.set(0, 1.98, -0.04);
    hood.rotation.x = -0.22;
    body.add(hood);

    const eyeL = new THREE.Mesh(geo.vampEye, mat.magentaGlow);
    eyeL.position.set(-0.09, 1.73, 0.24);
    body.add(eyeL);
    const eyeR = new THREE.Mesh(geo.vampEye, mat.magentaGlow);
    eyeR.position.set(0.09, 1.73, 0.24);
    body.add(eyeR);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.4, 1.44, 0.04);
    const leftSleeve = new THREE.Mesh(geo.warlockSleeve, mat.warlockRobe);
    leftSleeve.position.set(0, -0.24, 0.14);
    leftSleeve.rotation.x = -0.55;
    leftArm.add(leftSleeve);
    body.add(leftArm);

    const staffArm = new THREE.Group();
    staffArm.position.set(0.42, 1.46, 0.06);
    const rightSleeve = new THREE.Mesh(geo.warlockSleeve, mat.warlockTrim);
    rightSleeve.position.set(0, -0.22, 0.16);
    rightSleeve.rotation.x = -0.78;
    staffArm.add(rightSleeve);

    const staff = new THREE.Mesh(geo.warlockStaff, mat.warlockWood);
    staff.position.set(0.04, 0.16, 0.36);
    staff.rotation.x = 0.14;
    staffArm.add(staff);

    const staffOrb = new THREE.Mesh(geo.warlockOrb, mat.magentaGlow);
    staffOrb.position.set(0.04, 1.24, 0.5);
    staffArm.add(staffOrb);
    body.add(staffArm);

    root.add(body);
    parts.body = body;
    parts.leftArm = leftArm;
    parts.staffArm = staffArm;
    parts.staffOrb = staffOrb;
  } else if (type === 'king_slime') {
    addShadow(root, 2.45, assets);
    const body = new THREE.Group();
    body.position.y = 1.4;

    const core = new THREE.Mesh(geo.kingCore, mat.kingSlimeCore);
    body.add(core);

    const outer = new THREE.Mesh(geo.slimeOuter, mat.kingSlimeOuter);
    outer.scale.set(3.2, 2.9, 3.2);
    body.add(outer);

    const eyeL = new THREE.Mesh(geo.slimeEye, mat.darkEye);
    eyeL.scale.set(3.0, 3.0, 2.0);
    eyeL.position.set(-0.68, 0.35, 1.66);
    body.add(eyeL);

    const eyeR = new THREE.Mesh(geo.slimeEye, mat.darkEye);
    eyeR.scale.set(3.0, 3.0, 2.0);
    eyeR.position.set(0.68, 0.35, 1.66);
    body.add(eyeR);

    const irisL = new THREE.Mesh(geo.slimeEyeShine, mat.goldEye);
    irisL.scale.set(3.2, 3.2, 2.0);
    irisL.position.set(-0.64, 0.36, 1.74);
    body.add(irisL);

    const irisR = new THREE.Mesh(geo.slimeEyeShine, mat.goldEye);
    irisR.scale.set(3.2, 3.2, 2.0);
    irisR.position.set(0.64, 0.36, 1.74);
    body.add(irisR);

    const grin = new THREE.Mesh(geo.kingGrin, mat.darkEye);
    grin.position.set(0, -0.35, 1.68);
    body.add(grin);

    // Golden low-poly crown
    const crown = new THREE.Group();
    crown.position.y = 1.52;
    const band = new THREE.Mesh(geo.crownBand, mat.gold);
    crown.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(geo.crownSpike, mat.gold);
      spike.position.set(Math.cos(a) * 0.66, 0.36, Math.sin(a) * 0.66);
      crown.add(spike);
    }
    const ruby = new THREE.Mesh(geo.crownGem, mat.rubyGlow);
    ruby.position.set(0, 0.08, 0.8);
    crown.add(ruby);
    body.add(crown);

    root.add(body);
    parts.body = body;
    parts.core = core;
    parts.crown = crown;
  } else if (type === 'bone_lord') {
    addShadow(root, 1.85, assets);
    const body = new THREE.Group();
    body.scale.set(1.75, 1.75, 1.75);

    const pelvis = new THREE.Mesh(geo.skelPelvis, mat.boneLordArmor);
    pelvis.position.y = 0.72;
    body.add(pelvis);

    const torso = new THREE.Mesh(geo.skelTorso, mat.boneLordArmor);
    torso.scale.set(1.22, 1.15, 1.25);
    torso.position.y = 1.18;
    body.add(torso);

    const ribGlow = new THREE.Mesh(geo.skelRib, mat.fireGlow);
    ribGlow.position.set(0, 1.22, 0.06);
    body.add(ribGlow);

    const pauldronL = new THREE.Mesh(geo.pauldrons, mat.boneLordArmor);
    pauldronL.scale.set(0.62, 0.55, 0.62);
    pauldronL.position.set(-0.56, 1.54, 0);
    body.add(pauldronL);

    const pauldronR = new THREE.Mesh(geo.pauldrons, mat.boneLordArmor);
    pauldronR.scale.set(0.62, 0.55, 0.62);
    pauldronR.position.set(0.56, 1.54, 0);
    body.add(pauldronR);

    const cape = new THREE.Mesh(geo.vampCapeBack, mat.vampCrimson);
    cape.position.set(0, 1.0, -0.34);
    cape.rotation.x = 0.18;
    body.add(cape);

    const skull = new THREE.Mesh(geo.skelSkull, mat.bone);
    skull.scale.set(1.15, 1.15, 1.15);
    skull.position.y = 1.88;
    body.add(skull);

    const eyeL = new THREE.Mesh(geo.skelEye, mat.fireGlow);
    eyeL.position.set(-0.15, 1.9, 0.29);
    body.add(eyeL);
    const eyeR = new THREE.Mesh(geo.skelEye, mat.fireGlow);
    eyeR.position.set(0.15, 1.9, 0.29);
    body.add(eyeR);

    const hornL = new THREE.Mesh(geo.horn, mat.hornMat);
    hornL.scale.set(0.7, 0.72, 0.7);
    hornL.position.set(-0.36, 2.26, 0);
    hornL.rotation.z = 0.58;
    body.add(hornL);

    const hornR = new THREE.Mesh(geo.horn, mat.hornMat);
    hornR.scale.set(0.7, 0.72, 0.7);
    hornR.position.set(0.36, 2.26, 0);
    hornR.rotation.z = -0.58;
    body.add(hornR);

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.22, 0.7, 0);
    const leftLegMesh = new THREE.Mesh(geo.skelLimb, mat.bone);
    leftLegMesh.scale.set(1.3, 1.05, 1.3);
    leftLegMesh.position.y = -0.35;
    leftLeg.add(leftLegMesh);
    body.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.22, 0.7, 0);
    const rightLegMesh = new THREE.Mesh(geo.skelLimb, mat.bone);
    rightLegMesh.scale.set(1.3, 1.05, 1.3);
    rightLegMesh.position.y = -0.35;
    rightLeg.add(rightLegMesh);
    body.add(rightLeg);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.55, 1.44, 0);
    const leftArmMesh = new THREE.Mesh(geo.skelLimb, mat.bone);
    leftArmMesh.scale.set(1.2, 1.05, 1.2);
    leftArmMesh.position.y = -0.32;
    leftArm.add(leftArmMesh);
    body.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.55, 1.44, 0);
    const rightArmMesh = new THREE.Mesh(geo.skelLimb, mat.bone);
    rightArmMesh.scale.set(1.2, 1.05, 1.2);
    rightArmMesh.position.y = -0.32;
    rightArm.add(rightArmMesh);

    // Blazing Greatsword
    const sword = new THREE.Group();
    sword.position.set(0, -0.62, 0.34);
    sword.rotation.x = Math.PI * 0.34;
    const guard = new THREE.Mesh(geo.greatGuard, mat.ironDark);
    guard.scale.set(0.7, 0.7, 0.7);
    const blade = new THREE.Mesh(geo.greatBlade, mat.ironDark);
    blade.scale.set(0.7, 0.7, 0.7);
    blade.position.y = 0.88;
    const flame = new THREE.Mesh(geo.greatFlame, mat.fireGlow);
    flame.scale.set(0.74, 0.74, 0.74);
    flame.position.y = 0.92;
    const coreFlame = new THREE.Mesh(geo.greatFlame, mat.fireCore);
    coreFlame.scale.set(0.35, 0.65, 1.15);
    coreFlame.position.y = 0.92;
    sword.add(guard, blade, flame, coreFlame);
    rightArm.add(sword);
    body.add(rightArm);

    root.add(body);
    parts.body = body;
    parts.leftLeg = leftLeg;
    parts.rightLeg = rightLeg;
    parts.leftArm = leftArm;
    parts.rightArm = rightArm;
  } else {
    // 'vampire_lord' — Final Boss
    addShadow(root, 2.15, assets);
    const aura = new THREE.Mesh(geo.bossAura, mat.bossAuraMat);
    aura.rotation.x = -Math.PI * 0.5;
    aura.position.y = 0.07;
    aura.userData.noFlash = true;
    root.add(aura);

    const body = new THREE.Group();
    body.scale.set(1.75, 1.75, 1.75);

    const torso = new THREE.Mesh(geo.vampTorso, mat.vampBlack);
    torso.scale.set(1.18, 1.12, 1.15);
    torso.position.y = 1.24;
    body.add(torso);

    const vest = new THREE.Mesh(geo.vampVest, mat.vampCrimson);
    vest.scale.set(1.15, 1.1, 1.15);
    vest.position.y = 1.24;
    body.add(vest);

    const capeBack = new THREE.Mesh(geo.vampCapeBack, mat.vampBlack);
    capeBack.scale.set(1.32, 1.18, 1.1);
    capeBack.position.set(0, 1.12, -0.38);
    capeBack.rotation.x = 0.24;
    body.add(capeBack);

    const capeInner = new THREE.Mesh(geo.vampCapeBack, mat.vampCrimson);
    capeInner.scale.set(1.12, 1.1, 0.5);
    capeInner.position.set(0, 1.12, -0.3);
    capeInner.rotation.x = 0.24;
    body.add(capeInner);

    const collar = new THREE.Mesh(geo.vampCollar, mat.vampCrimson);
    collar.scale.set(1.3, 1.35, 1.2);
    collar.position.set(0, 1.82, -0.26);
    collar.rotation.x = -0.22;
    body.add(collar);

    const pauldronL = new THREE.Mesh(geo.pauldrons, mat.vampBlack);
    pauldronL.scale.set(0.55, 0.48, 0.55);
    pauldronL.position.set(-0.56, 1.62, 0);
    body.add(pauldronL);

    const pauldronR = new THREE.Mesh(geo.pauldrons, mat.vampBlack);
    pauldronR.scale.set(0.55, 0.48, 0.55);
    pauldronR.position.set(0.56, 1.62, 0);
    body.add(pauldronR);

    const leftWing = new THREE.Group();
    leftWing.position.set(-0.42, 1.48, -0.24);
    const leftWingMesh = new THREE.Mesh(geo.batWing, mat.vampCrimson);
    leftWingMesh.scale.set(0.7, 0.65, 1);
    leftWingMesh.position.set(-0.55, 0.08, -0.1);
    leftWingMesh.rotation.y = 0.35;
    leftWing.add(leftWingMesh);
    body.add(leftWing);

    const rightWing = new THREE.Group();
    rightWing.position.set(0.42, 1.48, -0.24);
    const rightWingMesh = new THREE.Mesh(geo.batWing, mat.vampCrimson);
    rightWingMesh.scale.set(0.7, 0.65, 1);
    rightWingMesh.position.set(0.55, 0.08, -0.1);
    rightWingMesh.rotation.y = -0.35;
    rightWing.add(rightWingMesh);
    body.add(rightWing);

    const head = new THREE.Mesh(geo.vampHead, mat.vampSkin);
    head.scale.set(1.08, 1.08, 1.08);
    head.position.y = 1.98;
    body.add(head);

    const hair = new THREE.Mesh(geo.vampHair, mat.vampBlack);
    hair.scale.set(1.1, 1.1, 1.1);
    hair.position.set(0, 2.26, -0.02);
    body.add(hair);

    const eyeL = new THREE.Mesh(geo.vampEye, mat.redGlow);
    eyeL.scale.set(1.3, 1.3, 1.3);
    eyeL.position.set(-0.14, 2.0, 0.27);
    body.add(eyeL);
    const eyeR = new THREE.Mesh(geo.vampEye, mat.redGlow);
    eyeR.scale.set(1.3, 1.3, 1.3);
    eyeR.position.set(0.14, 2.0, 0.27);
    body.add(eyeR);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.54, 1.5, 0.12);
    const leftArmMesh = new THREE.Mesh(geo.vampArm, mat.vampBlack);
    leftArmMesh.position.set(0, -0.24, 0.2);
    leftArmMesh.rotation.x = -0.82;
    leftArm.add(leftArmMesh);
    body.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.54, 1.5, 0.12);
    const rightArmMesh = new THREE.Mesh(geo.vampArm, mat.vampBlack);
    rightArmMesh.position.set(0, -0.24, 0.2);
    rightArmMesh.rotation.x = -0.82;
    rightArm.add(rightArmMesh);
    body.add(rightArm);

    // Floating Dark Halo with orbiting crimson shards
    const halo = new THREE.Group();
    halo.position.y = 2.66;
    const haloRing = new THREE.Mesh(geo.haloRing, mat.haloDark);
    haloRing.scale.set(0.55, 0.55, 0.55);
    haloRing.rotation.x = Math.PI * 0.5;
    halo.add(haloRing);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const shard = new THREE.Mesh(geo.haloShard, mat.redGlow);
      shard.scale.set(0.65, 0.9, 0.65);
      shard.position.set(Math.cos(a) * 0.64, 0, Math.sin(a) * 0.64);
      halo.add(shard);
    }
    body.add(halo);

    root.add(body);
    parts.body = body;
    parts.leftWing = leftWing;
    parts.rightWing = rightWing;
    parts.halo = halo;
    parts.aura = aura;
    parts.leftArm = leftArm;
    parts.rightArm = rightArm;
  }

  root.userData.parts = parts;
  tagBaseMaterials(root);
  return root;
}

function setEnemyFlash(enemy, flashing, flashMat) {
  if (enemy.isFlashing === flashing) return;
  enemy.isFlashing = flashing;
  const list = enemy.mesh.userData.flashables;
  for (let i = 0; i < list.length; i++) {
    list[i].material = flashing ? flashMat : list[i].userData.baseMat;
  }
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createEnemyManager(scene, world) {
  const assets = getSharedAssets();
  const arenaHalf = world && typeof world.arenaHalf === 'number' ? world.arenaHalf : DEFAULT_ARENA_HALF;
  const spawnLimit = arenaHalf - 3;

  const enemyContainer = new THREE.Group();
  const gemContainer = new THREE.Group();
  const projContainer = new THREE.Group();
  scene.add(enemyContainer);
  scene.add(gemContainer);
  scene.add(projContainer);

  const enemies = [];
  const gems = [];
  const enemyProjectiles = [];
  let activeBoss = null;
  let nextEnemyId = 1;

  // Per-type mesh pools to eliminate runtime geometry/material/mesh churn
  const meshPools = {
    slime: [],
    skeleton: [],
    vampire: [],
    golem: [],
    warlock: [],
    king_slime: [],
    bone_lord: [],
    vampire_lord: [],
  };

  // Pre-allocate XP gem mesh pool
  const gemPool = [];
  for (let i = 0; i < MAX_GEMS; i++) {
    const m = new THREE.Mesh(assets.geo.gem, assets.mat.gemBlue);
    m.visible = false;
    gemContainer.add(m);
    gemPool.push(m);
  }

  // Pre-allocate Enemy Bullet-Hell Projectile mesh pool (zero runtime allocations!)
  const projPool = [];
  for (let i = 0; i < MAX_ENEMY_PROJECTILES; i++) {
    const grp = new THREE.Group();
    grp.visible = false;
    const core = new THREE.Mesh(assets.geo.projCore, assets.mat.projCore);
    const halo = new THREE.Mesh(assets.geo.projHalo, assets.mat.projShell);
    const groundMark = new THREE.Mesh(assets.geo.projGround, assets.mat.projGround);
    groundMark.rotation.x = -Math.PI * 0.5;
    groundMark.position.y = -0.9;
    grp.add(core, halo, groundMark);
    grp.userData.core = core;
    grp.userData.halo = halo;
    grp.userData.groundMark = groundMark;
    projContainer.add(grp);
    projPool.push(grp);
  }

  function getGroundY(x, z) {
    if (world && typeof world.getGroundHeight === 'function') {
      const h = world.getGroundHeight(x, z);
      return typeof h === 'number' && Number.isFinite(h) ? h : 0;
    }
    return 0;
  }

  function spawnEnemyProjectile(x, y, z, vx, vy, vz, damage, isBossProj = false) {
    let mesh;
    if (projPool.length > 0) {
      mesh = projPool.pop();
    } else if (enemyProjectiles.length > 0) {
      const recycled = enemyProjectiles[0];
      mesh = recycled.mesh;
      enemyProjectiles[0] = enemyProjectiles[enemyProjectiles.length - 1];
      enemyProjectiles.pop();
    } else {
      return null;
    }

    mesh.visible = true;
    mesh.position.set(x, y, z);
    mesh.userData.halo.material = isBossProj ? assets.mat.projBossShell : assets.mat.projShell;
    const scale = isBossProj ? 1.18 : 1.0;
    mesh.scale.set(scale, scale, scale);

    const proj = {
      mesh,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      radius: isBossProj ? 0.52 : 0.44,
      damage: Math.max(4, Math.round(damage)),
      age: 0,
      maxAge: isBossProj ? 5.2 : 4.2,
      isBoss: isBossProj,
    };
    enemyProjectiles.push(proj);
    return proj;
  }

  // Reusable flat spatial grid for O(N) enemy soft separation
  const gridCols = Math.ceil((arenaHalf * 2) / CELL_SIZE) + 2;
  const gridCount = gridCols * gridCols;
  const gridBuckets = new Array(gridCount);
  for (let i = 0; i < gridCount; i++) gridBuckets[i] = [];
  const usedBuckets = [];

  // Wave & Boss director state
  let spawnTimer = 0.25;
  let initialBurstDone = false;
  let triggeredBossIds = new Set();
  let nextEndlessBossTime = 420;
  let endlessBossIndex = 0;
  let globalMagnetTimer = 0;
  let lastPlayer = { x: 0, y: 0, z: 0, radius: 0.72, stats: { magnetRadius: 5.5 } };
  let lastCallbacks = null;
  let lastElapsed = 0;

  function acquireEnemyMesh(type) {
    const pool = meshPools[type] || (meshPools[type] = []);
    let mesh;
    if (pool.length > 0) {
      mesh = pool.pop();
      mesh.visible = true;
    } else {
      mesh = buildEnemyMesh(type, assets);
      enemyContainer.add(mesh);
    }
    return mesh;
  }

  function releaseEnemyMesh(enemy) {
    setEnemyFlash(enemy, false, assets.mat.flash);
    enemy.mesh.visible = false;
    const pool = meshPools[enemy.type];
    if (pool) pool.push(enemy.mesh);
  }

  function pickSpawnPoint(playerRef, minDist, maxDist) {
    const px = playerRef ? playerRef.x : 0;
    const pz = playerRef ? playerRef.z : 0;
    const minSq = 15 * 15;

    for (let attempt = 0; attempt < 6; attempt++) {
      let angle;
      if (attempt < 4) {
        angle = Math.random() * Math.PI * 2;
      } else {
        // Aim back toward center if player is deep in a corner
        angle = Math.atan2(-pz, -px) + (Math.random() - 0.5) * 1.4;
      }
      const dist = minDist + Math.random() * (maxDist - minDist);
      const sx = clamp(px + Math.cos(angle) * dist, -spawnLimit, spawnLimit);
      const sz = clamp(pz + Math.sin(angle) * dist, -spawnLimit, spawnLimit);
      const dx = sx - px;
      const dz = sz - pz;
      if (dx * dx + dz * dz >= minSq) {
        return { x: sx, z: sz };
      }
    }
    const fallbackAngle = Math.atan2(-pz, -px);
    return {
      x: clamp(px + Math.cos(fallbackAngle) * 24, -spawnLimit, spawnLimit),
      z: clamp(pz + Math.sin(fallbackAngle) * 24, -spawnLimit, spawnLimit),
    };
  }

  function spawnGem(x, z, xpValue, scatterSpeed = 2.6) {
    let tier = 'blue';
    let mat = assets.mat.gemBlue;
    let scale = 0.85;
    if (xpValue >= 60) {
      tier = 'purple';
      mat = assets.mat.gemPurple;
      scale = 1.42;
    } else if (xpValue >= 22) {
      tier = 'green';
      mat = assets.mat.gemGreen;
      scale = 1.12;
    }

    let mesh;
    if (gemPool.length > 0) {
      mesh = gemPool.pop();
    } else if (gems.length > 0) {
      // Recycle oldest non-magnetized gem and fold its XP into this gem so XP is never lost
      let recycleIdx = 0;
      for (let i = 0; i < gems.length; i++) {
        if (!gems[i].magnetized) {
          recycleIdx = i;
          break;
        }
      }
      const recycled = gems[recycleIdx];
      xpValue += recycled.xp;
      mesh = recycled.mesh;
      gems[recycleIdx] = gems[gems.length - 1];
      gems.pop();
      if (xpValue >= 60) {
        tier = 'purple';
        mat = assets.mat.gemPurple;
        scale = 1.42;
      } else if (xpValue >= 22) {
        tier = 'green';
        mat = assets.mat.gemGreen;
        scale = 1.12;
      }
    } else {
      return null;
    }

    mesh.material = mat;
    mesh.scale.set(scale, scale * 1.25, scale);
    mesh.visible = true;
    const angle = Math.random() * Math.PI * 2;
    const spd = scatterSpeed * (0.45 + Math.random() * 0.75);
    const gx = clamp(x, -spawnLimit, spawnLimit);
    const gz = clamp(z, -spawnLimit, spawnLimit);
    const gy = getGroundY(gx, gz) + 0.55;
    mesh.position.set(gx, gy, gz);

    const gem = {
      mesh,
      x: gx,
      y: gy,
      z: gz,
      vx: Math.cos(angle) * spd,
      vz: Math.sin(angle) * spd,
      xp: xpValue,
      tier,
      age: 0,
      phase: Math.random() * Math.PI * 2,
      magnetized: globalMagnetTimer > 0,
      pullSpeed: 10,
    };
    gems.push(gem);
    return gem;
  }

  function spawnEnemy(type, x, z, isBoss = false, bossMeta = null) {
    const base = ENEMY_STATS[type] || ENEMY_STATS.slime;
    const bossFlag = Boolean(isBoss || base.isBoss);
    const mesh = acquireEnemyMesh(ENEMY_STATS[type] ? type : 'slime');

    const minutes = lastElapsed / 60;
    let hpMult = bossMeta && typeof bossMeta.hpMult === 'number' ? bossMeta.hpMult : 1;
    let dmgMult = bossMeta && typeof bossMeta.dmgMult === 'number' ? bossMeta.dmgMult : 1;

    if (!bossFlag) {
      hpMult *= 1 + minutes * 0.22 + (minutes > 5 ? (minutes - 5) * 0.35 : 0);
      dmgMult *= 1 + minutes * 0.1;
    } else if (minutes > 5.2 && !(bossMeta && bossMeta.hpMult)) {
      hpMult *= 1 + (minutes - 5) * 0.42;
      dmgMult *= 1 + (minutes - 5) * 0.16;
    }

    let sx = clamp(x, -spawnLimit, spawnLimit);
    let sz = clamp(z, -spawnLimit, spawnLimit);
    let sy = getGroundY(sx, sz);
    if (world && typeof world.resolveCircleCollision === 'function') {
      const res = world.resolveCircleCollision(sx, sz, base.radius, sy);
      if (res) {
        sx = res.x;
        sz = res.z;
        sy = getGroundY(sx, sz);
      }
    }

    const maxHp = Math.round(base.hp * hpMult);
    const resolvedType = ENEMY_STATS[type] ? type : 'slime';
    const enemy = {
      id: nextEnemyId++,
      type: resolvedType,
      bossId: bossFlag ? (bossMeta?.id || resolvedType) : null,
      name: (bossMeta && bossMeta.name) || base.name,
      isBoss: bossFlag,
      isRanged: Boolean(base.isRanged),
      isFinal: Boolean(bossMeta && bossMeta.isFinal),
      mesh,
      x: sx,
      y: sy,
      z: sz,
      kvx: 0,
      kvz: 0,
      facing: 0,
      hp: maxHp,
      maxHp,
      speed: base.speed * (bossFlag ? 1 : 1 + Math.min(0.28, minutes * 0.04)),
      damage: Math.round(base.damage * dmgMult),
      projDamage: Math.round((base.projDamage || base.damage * 0.72) * dmgMult),
      radius: base.radius,
      height: base.height,
      xp: base.xp,
      knockResist: base.knockResist,
      animPhase: Math.random() * Math.PI * 2,
      flashTimer: 0,
      isFlashing: false,
      dead: false,
      _bladeCd: 0,
      shootCd: base.isRanged ? 0.75 + Math.random() * 0.5 : bossFlag ? 2.4 : 0,
      telegraphTimer: 0,
      bossRingPhase: 0,
      strafeDir: Math.random() < 0.5 ? 1 : -1,
    };

    mesh.position.set(sx, sy, sz);
    mesh.rotation.set(0, 0, 0);
    setEnemyFlash(enemy, false, assets.mat.flash);

    enemies.push(enemy);
    if (bossFlag) {
      activeBoss = enemy;
    }
    return enemy;
  }

  function spawnWarlockNear(playerArg = null) {
    const p = playerArg || lastPlayer;
    const px = p ? p.x : 0;
    const pz = p ? p.z : 0;
    const fx = p && typeof p.facingX === 'number' ? p.facingX : 0;
    const fz = p && typeof p.facingZ === 'number' ? p.facingZ : -1;
    const fLen = Math.sqrt(fx * fx + fz * fz) || 1;
    const angle = Math.atan2(fx / fLen, fz / fLen) + (Math.random() - 0.5) * 0.6;
    const dist = 14 + Math.random() * 3;
    const sx = clamp(px + Math.sin(angle) * dist, -spawnLimit, spawnLimit);
    const sz = clamp(pz + Math.cos(angle) * dist, -spawnLimit, spawnLimit);
    const warlock = spawnEnemy('warlock', sx, sz, false, null);
    warlock.shootCd = 0.25;
    warlock.telegraphTimer = 0.22;
    return warlock;
  }

  function spawnBossNow(bossId, playerArg = null, callbacksArg = null) {
    const scheduleMatch = BOSS_SCHEDULE.find((b) => b.id === bossId);
    const resolvedId = ENEMY_STATS[bossId] ? bossId : 'king_slime';
    const meta = scheduleMatch
      ? { id: scheduleMatch.id, name: scheduleMatch.name, isFinal: scheduleMatch.isFinal }
      : { id: resolvedId, name: ENEMY_STATS[resolvedId].name, isFinal: resolvedId === 'vampire_lord' };

    const p = playerArg || lastPlayer;
    const pt = pickSpawnPoint(p, 20, 28);
    const boss = spawnEnemy(resolvedId, pt.x, pt.z, true, meta);
    triggeredBossIds.add(resolvedId);

    const cb = callbacksArg || lastCallbacks;
    if (cb && typeof cb.onBossSpawn === 'function') {
      cb.onBossSpawn(boss);
    }
    return boss;
  }

  function chooseWaveType(elapsed) {
    const r = Math.random();
    if (elapsed < 35) return 'slime';
    if (elapsed < 60) {
      if (r < 0.25) return 'warlock';
      if (r < 0.85) return 'slime';
      return 'skeleton';
    }
    if (elapsed < 120) {
      if (r < 0.22) return 'warlock';
      if (r < 0.62) return 'slime';
      return 'skeleton';
    }
    if (elapsed < 180) {
      if (r < 0.24) return 'warlock';
      if (r < 0.4) return 'slime';
      if (r < 0.74) return 'skeleton';
      return 'vampire';
    }
    if (elapsed < 240) {
      if (r < 0.24) return 'warlock';
      if (r < 0.44) return 'skeleton';
      if (r < 0.78) return 'vampire';
      return 'golem';
    }
    if (r < 0.22) return 'warlock';
    if (r < 0.36) return 'skeleton';
    if (r < 0.7) return 'vampire';
    return 'golem';
  }

  function dropLootForEnemy(enemy) {
    if (enemy.isBoss) {
      const burstCount = enemy.bossId === 'vampire_lord' ? 10 : enemy.bossId === 'bone_lord' ? 8 : 6;
      const perGem = Math.max(25, Math.round(enemy.xp / burstCount));
      for (let i = 0; i < burstCount; i++) {
        spawnGem(enemy.x, enemy.z, perGem >= 60 ? 65 : 25, 4.8);
      }
      return;
    }

    let xpVal = enemy.xp;
    if (enemy.type === 'skeleton' && Math.random() < 0.22) xpVal = 25;
    else if (enemy.type === 'golem' && Math.random() < 0.48) xpVal = 65;
    else if (enemy.type === 'vampire' && Math.random() < 0.16) xpVal = 65;
    spawnGem(enemy.x, enemy.z, xpVal, 2.5);
  }

  function refreshActiveBoss() {
    if (activeBoss && !activeBoss.dead) return;
    activeBoss = null;
    for (let i = enemies.length - 1; i >= 0; i--) {
      if (enemies[i].isBoss && !enemies[i].dead) {
        activeBoss = enemies[i];
        break;
      }
    }
  }

  function damageEnemy(enemy, amount, knockX = 0, knockZ = 0, callbacks = null) {
    if (!enemy || enemy.dead || amount <= 0) return false;
    const cb = callbacks || lastCallbacks;
    const dmg = Math.max(1, Math.round(amount));
    enemy.hp -= dmg;
    enemy.flashTimer = 0.11;
    setEnemyFlash(enemy, true, assets.mat.flash);

    if (knockX !== 0 || knockZ !== 0) {
      enemy.kvx += knockX * enemy.knockResist;
      enemy.kvz += knockZ * enemy.knockResist;
    }

    if (cb && typeof cb.onEnemyHit === 'function') {
      cb.onEnemyHit(enemy, dmg);
    }

    if (enemy.hp <= 0) {
      enemy.hp = 0;
      enemy.dead = true;
      releaseEnemyMesh(enemy);
      dropLootForEnemy(enemy);

      const idx = enemies.indexOf(enemy);
      if (idx !== -1) {
        enemies[idx] = enemies[enemies.length - 1];
        enemies.pop();
      }

      if (enemy.isBoss) {
        refreshActiveBoss();
      }

      if (cb && typeof cb.onEnemyKill === 'function') {
        cb.onEnemyKill(enemy);
      }
      if (enemy.isBoss && cb && typeof cb.onBossKill === 'function') {
        cb.onBossKill(enemy);
      }
      return true;
    }
    return false;
  }

  function triggerGlobalMagnet() {
    globalMagnetTimer = 1.4;
    for (let i = 0; i < gems.length; i++) {
      gems[i].magnetized = true;
      if (gems[i].pullSpeed < 16) gems[i].pullSpeed = 16;
    }
  }

  function animateEnemy(enemy, dt, time) {
    const parts = enemy.mesh.userData.parts;
    if (!parts) return;
    enemy.animPhase += dt * (enemy.speed * 1.45);
    const p = enemy.animPhase;
    const type = enemy.type;

    if (type === 'slime') {
      const hop = Math.abs(Math.sin(p));
      parts.body.position.y = 0.48 + hop * 0.42;
      const sx = 1.12 - hop * 0.22;
      const sy = 0.84 + hop * 0.34;
      parts.body.scale.set(sx, sy, sx);
    } else if (type === 'skeleton') {
      const swing = Math.sin(p * 1.35);
      parts.leftLeg.rotation.x = swing * 0.65;
      parts.rightLeg.rotation.x = -swing * 0.65;
      parts.leftArm.rotation.x = -swing * 0.55;
      parts.rightArm.rotation.x = swing * 0.72 - 0.35;
      parts.body.position.y = Math.abs(swing) * 0.08;
    } else if (type === 'vampire') {
      const glide = Math.sin(p * 1.15);
      parts.body.position.y = 0.16 + glide * 0.14;
      parts.leftArm.rotation.x = glide * 0.22;
      parts.rightArm.rotation.x = -glide * 0.22;
      if (parts.capeBack) parts.capeBack.rotation.x = 0.26 + Math.sin(p * 1.8) * 0.1;
    } else if (type === 'golem') {
      const stomp = Math.sin(p * 0.95);
      parts.leftLeg.rotation.x = stomp * 0.45;
      parts.rightLeg.rotation.x = -stomp * 0.45;
      parts.leftArm.rotation.x = -stomp * 0.42;
      parts.rightArm.rotation.x = stomp * 0.42;
      parts.body.rotation.z = stomp * 0.06;
      parts.body.position.y = Math.abs(stomp) * 0.1;
    } else if (type === 'warlock') {
      const hover = Math.sin(time * 3.4 + enemy.id);
      parts.body.position.y = 0.08 + hover * 0.1;
      parts.leftArm.rotation.x = hover * 0.2;
      const telegraphing = enemy.telegraphTimer > 0;
      if (parts.staffArm) {
        parts.staffArm.rotation.x = telegraphing ? -0.58 : hover * 0.16;
      }
      if (parts.staffOrb) {
        parts.staffOrb.rotation.y = time * (telegraphing ? 9 : 3.2);
        parts.staffOrb.rotation.x = time * 2.1;
        const orbScale = telegraphing ? 1.55 + Math.sin(time * 36) * 0.25 : 1.0;
        parts.staffOrb.scale.set(orbScale, orbScale, orbScale);
      }
    } else if (type === 'king_slime') {
      const hop = Math.abs(Math.sin(p * 0.75));
      parts.body.position.y = 1.4 + hop * 1.1;
      const sx = 1.12 - hop * 0.2;
      const sy = 0.86 + hop * 0.28;
      parts.body.scale.set(sx, sy, sx);
      if (parts.core) {
        parts.core.rotation.y = time * 1.8;
        parts.core.rotation.x = time * 1.1;
      }
      if (parts.crown) {
        parts.crown.rotation.z = Math.sin(p * 0.75) * 0.12;
      }
    } else if (type === 'bone_lord') {
      const swing = Math.sin(p * 1.05);
      parts.leftLeg.rotation.x = swing * 0.55;
      parts.rightLeg.rotation.x = -swing * 0.55;
      parts.leftArm.rotation.x = -swing * 0.45;
      parts.rightArm.rotation.x = swing * 0.8 - 0.35;
      parts.body.position.y = Math.abs(swing) * 0.14;
    } else if (type === 'vampire_lord') {
      const hover = Math.sin(time * 2.6 + enemy.id);
      parts.body.position.y = 0.32 + hover * 0.24;
      const flap = Math.sin(time * 5.2) * 0.32;
      if (parts.leftWing) parts.leftWing.rotation.y = flap;
      if (parts.rightWing) parts.rightWing.rotation.y = -flap;
      if (parts.halo) {
        parts.halo.rotation.y = time * 2.2;
        parts.halo.position.y = 2.66 + Math.sin(time * 3.4) * 0.08;
      }
      if (parts.aura) {
        parts.aura.rotation.z = -time * 1.4;
      }
    }
  }

  function updateWaveDirector(dt, elapsed, player, callbacks) {
    // Immediate welcoming slime wave so action starts right at 00:00
    if (!initialBurstDone) {
      initialBurstDone = true;
      for (let i = 0; i < 8; i++) {
        const pt = pickSpawnPoint(player, 18, 30);
        spawnEnemy('slime', pt.x, pt.z, false, null);
      }
    }

    // Scheduled Bosses (01:30, 03:00, 05:00)
    for (let i = 0; i < BOSS_SCHEDULE.length; i++) {
      const sched = BOSS_SCHEDULE[i];
      if (elapsed >= sched.time && !triggeredBossIds.has(sched.id)) {
        triggeredBossIds.add(sched.id);
        // Avoid dumping old skipped bosses if QA jumped elapsed far ahead
        if (elapsed - sched.time <= 18) {
          const pt = pickSpawnPoint(player, 22, 30);
          const boss = spawnEnemy(sched.id, pt.x, pt.z, true, {
            id: sched.id,
            name: sched.name,
            isFinal: sched.isFinal,
          });
          if (callbacks && typeof callbacks.onBossSpawn === 'function') {
            callbacks.onBossSpawn(boss);
          }
        }
      }
    }

    // Endless Mode scaled bosses every 120s after 05:00 (420s, 540s, 660s...)
    if (elapsed >= nextEndlessBossTime) {
      const bossId = ENDLESS_BOSS_ORDER[endlessBossIndex % ENDLESS_BOSS_ORDER.length];
      endlessBossIndex++;
      const cycle = Math.floor((elapsed - 300) / 120);
      nextEndlessBossTime = 300 + (cycle + 1) * 120;

      const baseName = ENEMY_STATS[bossId].name;
      const pt = pickSpawnPoint(player, 24, 34);
      const boss = spawnEnemy(bossId, pt.x, pt.z, true, {
        id: bossId,
        name: `${baseName} +${cycle}`,
        isFinal: false,
        hpMult: 1.35 + cycle * 0.6,
        dmgMult: 1.15 + cycle * 0.2,
      });
      if (callbacks && typeof callbacks.onBossSpawn === 'function') {
        callbacks.onBossSpawn(boss);
      }
    }

    // Regular enemy density & interval curve
    const minutes = elapsed / 60;
    const targetMax = Math.min(MAX_REGULAR_ENEMIES, Math.round(24 + minutes * 20));
    const interval = Math.max(0.32, 1.08 - minutes * 0.14);
    const batchSize = minutes < 1 ? 2 : minutes < 2.5 ? 3 : minutes < 4 ? 4 : 5;

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnTimer = interval;
      let regularCount = 0;
      for (let i = 0; i < enemies.length; i++) {
        if (!enemies[i].isBoss) regularCount++;
      }
      if (regularCount < targetMax) {
        const toSpawn = Math.min(batchSize, targetMax - regularCount);
        for (let s = 0; s < toSpawn; s++) {
          const type = chooseWaveType(elapsed);
          const pt = pickSpawnPoint(player, 22, 38);
          spawnEnemy(type, pt.x, pt.z, false, null);
        }
      }
    }
  }

  function update(dt, elapsed, time, player, callbacks) {
    lastPlayer = player;
    lastCallbacks = callbacks;
    lastElapsed = elapsed;

    updateWaveDirector(dt, elapsed, player, callbacks);

    const px = player.x;
    const py = player.y || 0;
    const pz = player.z;
    const pRadius = player.radius || 0.72;
    const rollIFrames = typeof player.rollIFrames === 'number' ? player.rollIFrames : 0.3;
    const rollInvuln = Boolean(player.rolling && (player.rollTimer || 0) < rollIFrames);
    const knockDecay = Math.max(0, 1 - 10 * dt);

    // Clear spatial grid buckets used last frame
    for (let i = 0; i < usedBuckets.length; i++) {
      usedBuckets[i].length = 0;
    }
    usedBuckets.length = 0;

    // Populate spatial grid
    const n = enemies.length;
    for (let i = 0; i < n; i++) {
      const e = enemies[i];
      const cx = clamp(Math.floor((e.x + arenaHalf) / CELL_SIZE), 0, gridCols - 1);
      const cz = clamp(Math.floor((e.z + arenaHalf) / CELL_SIZE), 0, gridCols - 1);
      const bucket = gridBuckets[cz * gridCols + cx];
      if (bucket.length === 0) usedBuckets.push(bucket);
      bucket.push(e);
    }

    let hitPlayerThisFrame = false;

    for (let i = 0; i < n; i++) {
      const e = enemies[i];
      if (e.dead) continue;

      if (e._bladeCd > 0) e._bladeCd -= dt;

      if (e.flashTimer > 0) {
        e.flashTimer -= dt;
        if (e.flashTimer <= 0) {
          setEnemyFlash(e, false, assets.mat.flash);
        }
      }

      // Move toward player (Warlocks maintain mid-range 13–22 and strafe!)
      const dx = px - e.x;
      const dz = pz - e.z;
      const distSq = dx * dx + dz * dz;
      let vx = 0;
      let vz = 0;

      if (distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const invDist = 1 / dist;
        const dirX = dx * invDist;
        const dirZ = dz * invDist;
        e.facing = Math.atan2(dx, dz);

        if (e.isRanged) {
          if (dist > 20.5) {
            vx = dirX * e.speed;
            vz = dirZ * e.speed;
          } else if (dist < 11.5) {
            // Back off slightly & strafe to keep casting range
            vx = (-dirX * 0.55 - dirZ * 0.55 * e.strafeDir) * e.speed;
            vz = (-dirZ * 0.55 + dirX * 0.55 * e.strafeDir) * e.speed;
          } else {
            vx = -dirZ * 0.42 * e.strafeDir * e.speed;
            vz = dirX * 0.42 * e.strafeDir * e.speed;
          }
        } else {
          vx = dirX * e.speed;
          vz = dirZ * e.speed;
        }
      }

      // Ranged Warlock telegraph + crimson-magenta arcane projectile volley
      if (e.isRanged) {
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          if (e.telegraphTimer <= 0) {
            const aimAngle = Math.atan2(dx, dz);
            const fanSpread = elapsed >= 150 ? [-0.22, 0, 0.22] : [0];
            const projSpeed = 13.5;
            const originY = e.y + 1.55;
            const horizDist = Math.sqrt(distSq) || 1;
            const flightTime = Math.max(0.35, horizDist / projSpeed);
            const aimVy = clamp(((py + 1.0) - originY) / flightTime, -8, 8);

            for (let f = 0; f < fanSpread.length; f++) {
              const a = aimAngle + fanSpread[f];
              spawnEnemyProjectile(
                e.x + Math.sin(a) * 0.75,
                originY,
                e.z + Math.cos(a) * 0.75,
                Math.sin(a) * projSpeed,
                aimVy,
                Math.cos(a) * projSpeed,
                e.projDamage,
                false
              );
            }
            if (callbacks && typeof callbacks.onEnemyShoot === 'function') {
              callbacks.onEnemyShoot();
            }
            e.shootCd = elapsed >= 150 ? 2.45 : 2.7;
          }
        } else {
          e.shootCd -= dt;
          if (e.shootCd <= 0 && distSq <= 32 * 32) {
            e.telegraphTimer = 0.4;
          }
        }
      }

      // Boss periodic radial bullet-hell rings (6–10 glowing orbs!)
      if (e.isBoss) {
        e.shootCd -= dt;
        if (e.shootCd <= 0 && distSq <= 42 * 42) {
          const isFinal = e.bossId === 'vampire_lord';
          const isBone = e.bossId === 'bone_lord';
          const count = isFinal ? 10 : isBone ? 8 : 6;
          const speed = isFinal ? 13.0 : isBone ? 11.8 : 10.2;
          const nextCd = isFinal ? 3.3 : isBone ? 4.0 : 4.6;
          const dmg = isFinal ? 22 : isBone ? 18 : 15;
          const originY = e.y + (isFinal ? 1.8 : 1.45);
          e.bossRingPhase += Math.PI / count;

          for (let k = 0; k < count; k++) {
            const a = e.bossRingPhase + (k / count) * Math.PI * 2;
            const sinA = Math.sin(a);
            const cosA = Math.cos(a);
            spawnEnemyProjectile(
              e.x + sinA * (e.radius * 0.7),
              originY,
              e.z + cosA * (e.radius * 0.7),
              sinA * speed,
              0,
              cosA * speed,
              dmg,
              true
            );
          }
          if (callbacks && typeof callbacks.onEnemyShoot === 'function') {
            callbacks.onEnemyShoot();
          }
          e.shootCd = nextCd;
        }
      }

      // Soft neighbor separation via 3x3 spatial grid cells (squared distances!)
      let sepX = 0;
      let sepZ = 0;
      const cx = clamp(Math.floor((e.x + arenaHalf) / CELL_SIZE), 0, gridCols - 1);
      const cz = clamp(Math.floor((e.z + arenaHalf) / CELL_SIZE), 0, gridCols - 1);

      for (let oz = -1; oz <= 1; oz++) {
        const nz = cz + oz;
        if (nz < 0 || nz >= gridCols) continue;
        const rowOff = nz * gridCols;
        for (let ox = -1; ox <= 1; ox++) {
          const nx = cx + ox;
          if (nx < 0 || nx >= gridCols) continue;
          const bucket = gridBuckets[rowOff + nx];
          const bLen = bucket.length;
          for (let j = 0; j < bLen; j++) {
            const o = bucket[j];
            if (o === e) continue;
            const sdx = e.x - o.x;
            const sdz = e.z - o.z;
            const minD = (e.radius + o.radius) * 0.88;
            const d2 = sdx * sdx + sdz * sdz;
            if (d2 > 0.0001 && d2 < minD * minD) {
              const inv = 1 / Math.sqrt(d2);
              const push = (minD - d2 * inv) * 4.2;
              sepX += sdx * inv * push;
              sepZ += sdz * inv * push;
            }
          }
        }
      }

      e.x += (vx + sepX + e.kvx) * dt;
      e.z += (vz + sepZ + e.kvz) * dt;
      e.kvx *= knockDecay;
      e.kvz *= knockDecay;

      // Arena bounds, cliff faces & obstacle collision (elevation-aware!)
      if (world && typeof world.resolveCircleCollision === 'function') {
        const res = world.resolveCircleCollision(e.x, e.z, e.radius, e.y);
        if (res) {
          e.x = res.x;
          e.z = res.z;
        }
      }
      const bound = arenaHalf - 1.4 - e.radius;
      e.x = clamp(e.x, -bound, bound);
      e.z = clamp(e.z, -bound, bound);

      // Update enemy ground elevation cleanly on sloped ramps & plateaus
      const targetGroundY = getGroundY(e.x, e.z);
      if (targetGroundY < e.y) {
        e.y = Math.max(targetGroundY, e.y - 18 * dt);
      } else {
        e.y = targetGroundY;
      }

      e.mesh.position.set(e.x, e.y, e.z);
      e.mesh.rotation.y = e.facing;
      animateEnemy(e, dt, time);

      // Contact damage check: horizontal dist² overlap AND height-relative jump clearance
      // AND complete invulnerability during Dodge Roll i-frames!
      if (!hitPlayerThisFrame && !rollInvuln && (player.invulnTimer || 0) <= 0) {
        const hitR = pRadius + e.radius * 0.86;
        const cdx = px - e.x;
        const cdz = pz - e.z;
        const relY = py - e.y;
        if (cdx * cdx + cdz * cdz <= hitR * hitR && relY > -1.35 && relY < e.height * 0.78) {
          hitPlayerThisFrame = true;
          if (callbacks && typeof callbacks.onPlayerHit === 'function') {
            callbacks.onPlayerHit(e.damage);
          }
        }
      }
    }

    // Update Enemy Bullet-Hell Projectiles (squared distances, zero allocations!)
    const projBound = arenaHalf - 1.2;
    for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
      const p = enemyProjectiles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      const gY = getGroundY(p.x, p.z);
      p.y += p.vy * dt;
      const minProjY = gY + 0.9;
      if (p.y < minProjY) {
        p.y = minProjY;
        if (p.vy < 0) p.vy = 0;
      }

      if (
        p.age >= p.maxAge ||
        Math.abs(p.x) >= projBound ||
        Math.abs(p.z) >= projBound
      ) {
        p.mesh.visible = false;
        projPool.push(p.mesh);
        enemyProjectiles[i] = enemyProjectiles[enemyProjectiles.length - 1];
        enemyProjectiles.pop();
        continue;
      }

      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.userData.core.rotation.y = time * 8 + i;
      p.mesh.userData.halo.rotation.x = time * 5;
      p.mesh.userData.halo.rotation.z = time * 6;
      const scaleInv = p.isBoss ? 1 / 1.18 : 1;
      p.mesh.userData.groundMark.position.y = (gY - p.y + 0.08) * scaleInv;

      // Squared-distance hit check against player (respects jump height AND Dodge Roll i-frames!)
      const dx = px - p.x;
      const dz = pz - p.z;
      const hitR = pRadius + p.radius;
      if (dx * dx + dz * dz <= hitR * hitR && Math.abs((py + 1.0) - p.y) <= 1.25) {
        if (!rollInvuln && (player.invulnTimer || 0) <= 0) {
          const dmg = p.damage;
          p.mesh.visible = false;
          projPool.push(p.mesh);
          enemyProjectiles[i] = enemyProjectiles[enemyProjectiles.length - 1];
          enemyProjectiles.pop();
          if (callbacks && typeof callbacks.onPlayerHit === 'function') {
            callbacks.onPlayerHit(dmg);
          }
        }
      }
    }

    // Update XP Gems (squared distances!)
    if (globalMagnetTimer > 0) globalMagnetTimer -= dt;
    const magnetR = (player.stats && player.stats.magnetRadius) || 5.5;
    const magnetRSq = magnetR * magnetR;
    const collectRSq = 1.28 * 1.28;
    const scatterDecay = Math.max(0, 1 - 6.5 * dt);

    for (let i = gems.length - 1; i >= 0; i--) {
      const g = gems[i];
      g.age += dt;

      if (!g.magnetized) {
        if (g.vx !== 0 || g.vz !== 0) {
          g.x = clamp(g.x + g.vx * dt, -spawnLimit, spawnLimit);
          g.z = clamp(g.z + g.vz * dt, -spawnLimit, spawnLimit);
          g.vx *= scatterDecay;
          g.vz *= scatterDecay;
          if (g.vx * g.vx + g.vz * g.vz < 0.01) {
            g.vx = 0;
            g.vz = 0;
          }
        }

        const dx = px - g.x;
        const dz = pz - g.z;
        const dSq = dx * dx + dz * dz;
        if (globalMagnetTimer > 0 || dSq <= magnetRSq) {
          g.magnetized = true;
          g.pullSpeed = 13;
        } else {
          g.y = getGroundY(g.x, g.z) + 0.55 + Math.sin(time * 3.4 + g.phase) * 0.14;
          g.mesh.position.set(g.x, g.y, g.z);
          g.mesh.rotation.y = time * 2.5 + g.phase;
          continue;
        }
      }

      // Smoothly accelerating magnetic pull toward player
      const dx = px - g.x;
      const dy = py + 1.0 - g.y;
      const dz = pz - g.z;
      const horizSq = dx * dx + dz * dz;

      if (horizSq <= collectRSq) {
        const xpVal = g.xp;
        g.mesh.visible = false;
        gemPool.push(g.mesh);
        gems[i] = gems[gems.length - 1];
        gems.pop();
        if (callbacks && typeof callbacks.onGemCollect === 'function') {
          callbacks.onGemCollect(xpVal);
        }
        continue;
      }

      g.pullSpeed = Math.min(34, g.pullSpeed + 38 * dt);
      const inv = 1 / Math.sqrt(horizSq + 0.0001);
      const step = g.pullSpeed * dt;
      g.x += dx * inv * step;
      g.z += dz * inv * step;
      g.y += dy * Math.min(1, 10 * dt);
      g.mesh.position.set(g.x, g.y, g.z);
      g.mesh.rotation.y = time * 6 + g.phase;
    }
  }

  function reset() {
    for (let i = 0; i < enemies.length; i++) {
      releaseEnemyMesh(enemies[i]);
    }
    enemies.length = 0;
    activeBoss = null;

    for (let i = 0; i < gems.length; i++) {
      gems[i].mesh.visible = false;
      gemPool.push(gems[i].mesh);
    }
    gems.length = 0;

    for (let i = 0; i < enemyProjectiles.length; i++) {
      enemyProjectiles[i].mesh.visible = false;
      projPool.push(enemyProjectiles[i].mesh);
    }
    enemyProjectiles.length = 0;

    spawnTimer = 0.25;
    initialBurstDone = false;
    triggeredBossIds = new Set();
    nextEndlessBossTime = 420;
    endlessBossIndex = 0;
    globalMagnetTimer = 0;
    lastElapsed = 0;
  }

  return {
    enemies,
    gems,
    enemyProjectiles,
    get activeBoss() {
      return activeBoss;
    },
    spawnEnemy,
    spawnBossNow,
    spawnWarlockNear,
    damageEnemy,
    triggerGlobalMagnet,
    update,
    reset,
  };
}
