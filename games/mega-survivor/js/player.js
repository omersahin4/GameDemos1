import * as THREE from 'three';

const DEFAULT_BASE_HP = 100;
const DEFAULT_BASE_XP_NEXT = 50;
const DEFAULT_MOVE_SPEED = 10.5;
const JUMP_VELOCITY = 11.2;
const GRAVITY = 28.0;
const ROLL_SPEED = 24.0;
const ROLL_DURATION = 0.34;
const ROLL_IFRAMES = 0.30;
const ROLL_MAX_COOLDOWN = 1.35;
const RAMP_SNAP_DROP = 0.62;
const CAM_DISTANCE = 10.5;
const CAM_TARGET_Y_OFFSET = 1.6;
const PITCH_MIN = 0.16;
const PITCH_MAX = 1.08;
const DEFAULT_PITCH = 0.42;
const MOUSE_SENSITIVITY = 0.0026;
const GHOST_POOL_SIZE = 4;
const GHOST_LIFETIME = 0.28;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function shortestAngleDiff(from, to) {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Builds the Megabonk-inspired PS1/PS2 low-poly upright Werewolf (Kurt Adam)
 * character, ramp elevation + jump physics, bullet-hell dodge roll with ghost
 * afterimages, and 3rd-person Pointer Lock camera.
 *
 * Camera yaw convention:
 *   cameraForward = (-Math.sin(player.yaw), -Math.cos(player.yaw))
 *   camera sits behind player at (+Math.sin(player.yaw) * d, +Math.cos(player.yaw) * d).
 *
 * @param {THREE.Scene} scene
 * @param {THREE.PerspectiveCamera} camera
 * @param {HTMLElement|null} domElement
 * @param {{ arenaHalf?: number, resolveCircleCollision?: Function, getGroundHeight?: Function }} world
 */
export function createPlayer(scene, camera, domElement, world) {
  // 1. Low-Poly Werewolf Shared Materials (flatShading: true for authentic PS1/PS2 look)
  const furMainMat = new THREE.MeshLambertMaterial({
    color: 0x463a35,
    flatShading: true,
  });
  const furLightMat = new THREE.MeshLambertMaterial({
    color: 0x6b5a50,
    flatShading: true,
  });
  const furDarkMat = new THREE.MeshLambertMaterial({
    color: 0x241d1b,
    flatShading: true,
  });
  const sashMat = new THREE.MeshLambertMaterial({
    color: 0x8a2328,
    flatShading: true,
  });
  const clawMat = new THREE.MeshLambertMaterial({
    color: 0xe9e2cf,
    flatShading: true,
  });
  const eyeMat = new THREE.MeshBasicMaterial({
    color: 0xffe938,
  });
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x070e0a,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });

  const flashableMaterials = [furMainMat, furLightMat, furDarkMat, sashMat];

  // 2. Build Articulated Upright Werewolf Mesh Hierarchy (Local +Z = facing forward)
  const root = new THREE.Group();

  // Ground blob shadow (tracks exact ground/plateau elevation under player)
  const shadowMesh = new THREE.Mesh(new THREE.CircleGeometry(0.95, 12), shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.035;
  root.add(shadowMesh);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Pelvis / Waist
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.54), furMainMat);
  hips.position.set(0, 1.02, 0);
  bodyPivot.add(hips);

  // Tattered crimson waist belt / loincloth accent for RPG readability from behind
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.22, 0.6), sashMat);
  belt.position.set(0, 0.94, 0);
  bodyPivot.add(belt);

  const sashFront = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.08), sashMat);
  sashFront.position.set(0, 0.74, 0.28);
  bodyPivot.add(sashFront);

  const sashBack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.08), sashMat);
  sashBack.position.set(0, 0.74, -0.28);
  bodyPivot.add(sashBack);

  // Upper Muscular Torso Group
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 1.22, 0);
  bodyPivot.add(torsoGroup);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.88, 0.68), furMainMat);
  chest.position.set(0, 0.42, 0.04);
  torsoGroup.add(chest);

  const chestFur = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.7, 0.18), furLightMat);
  chestFur.position.set(0, 0.38, 0.34);
  torsoGroup.add(chestFur);

  // Broad Muscular Shoulders & Wolf Mane Ruff (iconic rear silhouette)
  const shoulderGeo = new THREE.DodecahedronGeometry(0.36, 0);
  const shoulderL = new THREE.Mesh(shoulderGeo, furLightMat);
  shoulderL.position.set(-0.62, 0.72, 0.02);
  shoulderL.scale.set(1.1, 0.95, 1.0);
  torsoGroup.add(shoulderL);

  const shoulderR = new THREE.Mesh(shoulderGeo, furLightMat);
  shoulderR.position.set(0.62, 0.72, 0.02);
  shoulderR.scale.set(1.1, 0.95, 1.0);
  torsoGroup.add(shoulderR);

  const maneSpikeGeo = new THREE.ConeGeometry(0.24, 0.56, 4);
  for (let i = -1; i <= 1; i++) {
    const spike = new THREE.Mesh(maneSpikeGeo, furLightMat);
    spike.position.set(i * 0.28, 0.84, -0.26);
    spike.rotation.x = -0.68;
    spike.rotation.z = -i * 0.28;
    torsoGroup.add(spike);
  }

  // Wolf Head Group (snout, jaw, fangs, pointed ears, glowing yellow eyes)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.96, 0.16);
  torsoGroup.add(headGroup);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.54, 0.6), furMainMat);
  skull.position.set(0, 0.2, 0);
  headGroup.add(skull);

  const cheekGeo = new THREE.ConeGeometry(0.16, 0.36, 4);
  const cheekL = new THREE.Mesh(cheekGeo, furLightMat);
  cheekL.position.set(-0.34, 0.12, 0.04);
  cheekL.rotation.z = 1.25;
  headGroup.add(cheekL);

  const cheekR = new THREE.Mesh(cheekGeo, furLightMat);
  cheekR.position.set(0.34, 0.12, 0.04);
  cheekR.rotation.z = -1.25;
  headGroup.add(cheekR);

  // Elongated Wolf Snout & Nose
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.54), furLightMat);
  snout.position.set(0, 0.16, 0.44);
  headGroup.add(snout);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.11, 0.11), furDarkMat);
  nose.position.set(0, 0.23, 0.71);
  headGroup.add(nose);

  // Lower Jaw & Fangs
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.42), furDarkMat);
  jaw.position.set(0, 0.01, 0.36);
  jaw.rotation.x = 0.14;
  headGroup.add(jaw);

  const fangGeo = new THREE.ConeGeometry(0.036, 0.13, 4);
  const fangL = new THREE.Mesh(fangGeo, clawMat);
  fangL.position.set(-0.09, 0.05, 0.54);
  fangL.rotation.x = Math.PI;
  headGroup.add(fangL);

  const fangR = new THREE.Mesh(fangGeo, clawMat);
  fangR.position.set(0.09, 0.05, 0.54);
  fangR.rotation.x = Math.PI;
  headGroup.add(fangR);

  // Pointed Wolf Ears
  const earGeo = new THREE.ConeGeometry(0.15, 0.48, 4);
  const earL = new THREE.Mesh(earGeo, furDarkMat);
  earL.position.set(-0.22, 0.62, -0.04);
  earL.rotation.set(0.15, 0.2, 0.22);
  headGroup.add(earL);

  const earR = new THREE.Mesh(earGeo, furDarkMat);
  earR.position.set(0.22, 0.62, -0.04);
  earR.rotation.set(0.15, -0.2, -0.22);
  headGroup.add(earR);

  // Bright Glowing Yellow Eyes (MeshBasicMaterial)
  const eyeGeo = new THREE.BoxGeometry(0.14, 0.085, 0.06);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.17, 0.33, 0.31);
  eyeL.rotation.z = -0.18;
  headGroup.add(eyeL);

  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.17, 0.33, 0.31);
  eyeR.rotation.z = 0.18;
  headGroup.add(eyeR);

  // Clawed Forearms (Left & Right)
  const upperArmGeo = new THREE.BoxGeometry(0.32, 0.52, 0.32);
  const foreArmGeo = new THREE.BoxGeometry(0.28, 0.52, 0.32);
  const pawGeo = new THREE.BoxGeometry(0.3, 0.22, 0.32);
  const clawGeo = new THREE.ConeGeometry(0.045, 0.26, 4);

  function buildClawedArm(sideSign) {
    const arm = new THREE.Group();
    arm.position.set(sideSign * 0.74, 0.66, 0.02);

    const upper = new THREE.Mesh(upperArmGeo, furMainMat);
    upper.position.set(0, -0.24, 0);
    arm.add(upper);

    const forearm = new THREE.Mesh(foreArmGeo, furLightMat);
    forearm.position.set(0, -0.66, 0.14);
    forearm.rotation.x = -0.36;
    arm.add(forearm);

    const paw = new THREE.Mesh(pawGeo, furDarkMat);
    paw.position.set(0, -0.92, 0.25);
    arm.add(paw);

    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(clawGeo, clawMat);
      claw.position.set(c * 0.09, -1.03, 0.34);
      claw.rotation.x = 2.35;
      arm.add(claw);
    }

    return arm;
  }

  const leftArm = buildClawedArm(-1);
  const rightArm = buildClawedArm(1);
  torsoGroup.add(leftArm, rightArm);

  // Wolf Legs (Left & Right)
  const thighGeo = new THREE.BoxGeometry(0.34, 0.5, 0.38);
  const shinGeo = new THREE.BoxGeometry(0.25, 0.48, 0.28);
  const footGeo = new THREE.BoxGeometry(0.29, 0.18, 0.42);
  const toeClawGeo = new THREE.ConeGeometry(0.038, 0.16, 4);

  function buildWolfLeg(sideSign) {
    const leg = new THREE.Group();
    leg.position.set(sideSign * 0.27, 0.92, 0);

    const thigh = new THREE.Mesh(thighGeo, furMainMat);
    thigh.position.set(0, -0.22, 0.03);
    thigh.rotation.x = -0.14;
    leg.add(thigh);

    const shin = new THREE.Mesh(shinGeo, furDarkMat);
    shin.position.set(0, -0.62, -0.04);
    shin.rotation.x = 0.16;
    leg.add(shin);

    const foot = new THREE.Mesh(footGeo, furLightMat);
    foot.position.set(0, -0.83, 0.09);
    leg.add(foot);

    for (let t = -1; t <= 1; t += 2) {
      const toe = new THREE.Mesh(toeClawGeo, clawMat);
      toe.position.set(t * 0.07, -0.86, 0.33);
      toe.rotation.x = Math.PI / 2;
      leg.add(toe);
    }

    return leg;
  }

  const leftLeg = buildWolfLeg(-1);
  const rightLeg = buildWolfLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // Swaying Bushy Wolf Tail
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.02, -0.3);
  torsoGroup.add(tailGroup);

  const tailBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.54), furMainMat);
  tailBase.position.set(0, 0.05, -0.26);
  tailBase.rotation.x = 0.42;
  tailGroup.add(tailBase);

  const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.64, 5), furLightMat);
  tailTip.position.set(0, 0.26, -0.64);
  tailTip.rotation.x = -1.05;
  tailGroup.add(tailTip);

  scene.add(root);

  // 3. Pre-allocated Pool of 4 Translucent Cyan-Gold PS1 Dodge Roll Ghost Afterimages
  const ghostBodyGeo = new THREE.BoxGeometry(1.12, 0.92, 0.72);
  const ghostHeadGeo = new THREE.BoxGeometry(0.62, 0.54, 0.74);
  const ghostEarGeo = new THREE.ConeGeometry(0.15, 0.46, 4);
  const ghostTailGeo = new THREE.ConeGeometry(0.22, 0.68, 4);
  const ghostRingGeo = new THREE.RingGeometry(0.65, 1.05, 10);

  const ghostPool = [];
  for (let i = 0; i < GHOST_POOL_SIZE; i++) {
    const isCyan = i % 2 === 0;
    const mat = new THREE.MeshBasicMaterial({
      color: isCyan ? 0x38f2ff : 0xffd447,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: isCyan ? 0xffd447 : 0x38f2ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const ghostRoot = new THREE.Group();
    const ghostSpin = new THREE.Group();
    ghostSpin.position.y = 0.95;
    ghostRoot.add(ghostSpin);

    const gTorso = new THREE.Mesh(ghostBodyGeo, mat);
    gTorso.position.set(0, 0.05, 0);
    ghostSpin.add(gTorso);

    const gHead = new THREE.Mesh(ghostHeadGeo, mat);
    gHead.position.set(0, 0.62, 0.24);
    ghostSpin.add(gHead);

    const gEarL = new THREE.Mesh(ghostEarGeo, mat);
    gEarL.position.set(-0.22, 1.04, 0.14);
    ghostSpin.add(gEarL);

    const gEarR = new THREE.Mesh(ghostEarGeo, mat);
    gEarR.position.set(0.22, 1.04, 0.14);
    ghostSpin.add(gEarR);

    const gTail = new THREE.Mesh(ghostTailGeo, mat);
    gTail.position.set(0, -0.1, -0.58);
    gTail.rotation.x = -1.1;
    ghostSpin.add(gTail);

    const gRing = new THREE.Mesh(ghostRingGeo, ringMat);
    gRing.rotation.x = -Math.PI / 2;
    gRing.position.y = 0.08;
    ghostRoot.add(gRing);

    ghostRoot.visible = false;
    scene.add(ghostRoot);

    ghostPool.push({
      mesh: ghostRoot,
      spinPivot: ghostSpin,
      mat,
      ringMat,
      life: 0,
      maxLife: GHOST_LIFETIME,
    });
  }

  // 4. Player State & Stats
  const stats = {
    moveSpeedMult: 1,
    magnetRadius: 5.5,
    damageMult: 1,
    cooldownMult: 1,
    areaMult: 1,
    maxHpBonus: 0,
    hpRegen: 0,
  };

  const player = {
    mesh: root,
    x: 0,
    y: 0,
    z: 0,
    vy: 0,
    grounded: true,
    radius: 0.72,
    facingAngle: Math.PI,
    facingX: 0,
    facingZ: -1,
    yaw: 0,
    pitch: DEFAULT_PITCH,
    isLocked: false,
    hp: DEFAULT_BASE_HP,
    maxHp: DEFAULT_BASE_HP,
    xp: 0,
    xpToNext: DEFAULT_BASE_XP_NEXT,
    level: 1,
    kills: 0,
    invulnTimer: 0,
    hurtFlashTimer: 0,
    regenAccum: 0,
    baseMoveSpeed: DEFAULT_MOVE_SPEED,
    rolling: false,
    rollTimer: 0,
    rollDuration: ROLL_DURATION,
    rollIFrames: ROLL_IFRAMES,
    rollCooldown: 0,
    rollMaxCooldown: ROLL_MAX_COOLDOWN,
    stats,
    requestLock,
    exitLock,
    onLockChange,
    takeDamage,
    heal,
    addShake,
    triggerRoll,
    getForwardDir,
    update,
    reset,
  };

  // Internal animation, roll, input & camera state
  const internalKeys = new Set();
  const lockListeners = [];
  let isDragging = false;
  let walkPhase = 0;
  let idleTime = 0;
  let shakeMag = 0;
  let jumpBufferTimer = 0;
  let jumpWasHeld = false;
  let landSquashTimer = 0;
  let rollDirX = 0;
  let rollDirZ = -1;
  let ghostNextIndex = 0;
  let ghostSpawnTimer = 0;

  const camTarget = new THREE.Vector3(0, CAM_TARGET_Y_OFFSET, 0);

  function getGroundY(gx, gz) {
    if (world && typeof world.getGroundHeight === 'function') {
      return world.getGroundHeight(gx, gz);
    }
    return 0;
  }

  function notifyLockChange(locked) {
    if (player.isLocked === locked) return;
    player.isLocked = locked;
    if (!locked) {
      isDragging = false;
      internalKeys.clear();
    }
    for (let i = 0; i < lockListeners.length; i++) {
      try {
        lockListeners[i](locked);
      } catch (_) {
        // Ignore callback errors to keep player loop resilient
      }
    }
  }

  function requestLock() {
    if (!domElement || typeof domElement.requestPointerLock !== 'function') return;
    try {
      const maybePromise = domElement.requestPointerLock();
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {});
      }
    } catch (_) {
      // Safe no-op if pointer lock is blocked or unsupported
    }
  }

  function exitLock() {
    isDragging = false;
    internalKeys.clear();
    if (typeof document !== 'undefined' && document.pointerLockElement && typeof document.exitPointerLock === 'function') {
      try {
        const maybePromise = document.exitPointerLock();
        if (maybePromise && typeof maybePromise.catch === 'function') {
          maybePromise.catch(() => {});
        }
      } catch (_) {
        // Safe no-op
      }
    }
    notifyLockChange(false);
  }

  function onLockChange(cb) {
    if (typeof cb === 'function') {
      lockListeners.push(cb);
    }
    return () => {
      const idx = lockListeners.indexOf(cb);
      if (idx >= 0) lockListeners.splice(idx, 1);
    };
  }

  function takeDamage(amount) {
    if (amount <= 0 || player.hp <= 0) return false;
    // Complete bullet-hell invulnerability during Dodge Roll i-frames!
    if (player.rolling && player.rollTimer < player.rollIFrames) return false;
    if (player.invulnTimer > 0) return false;
    player.hp = Math.max(0, player.hp - amount);
    player.invulnTimer = 0.55;
    player.hurtFlashTimer = 0.24;
    addShake(Math.min(0.65, 0.22 + amount * 0.018));
    return true;
  }

  function heal(amount) {
    if (amount <= 0 || player.hp <= 0) return 0;
    const prev = player.hp;
    player.hp = Math.min(player.maxHp, player.hp + amount);
    return player.hp - prev;
  }

  function addShake(mag) {
    if (mag > 0) {
      shakeMag = Math.min(1.25, Math.max(shakeMag, mag));
    }
  }

  function getForwardDir() {
    return { x: player.facingX, z: player.facingZ };
  }

  function spawnGhostAfterimage(spinAngle) {
    const g = ghostPool[ghostNextIndex];
    ghostNextIndex = (ghostNextIndex + 1) % GHOST_POOL_SIZE;

    g.mesh.position.set(player.x, player.y, player.z);
    g.mesh.rotation.y = player.facingAngle;
    g.spinPivot.rotation.x = spinAngle;
    g.mesh.scale.set(1.04, 0.86, 1.04);
    g.life = GHOST_LIFETIME;
    g.maxLife = GHOST_LIFETIME;
    g.mat.opacity = 0.62;
    g.ringMat.opacity = 0.55;
    g.mesh.visible = true;
  }

  function updateGhostAfterimages(dt) {
    for (let i = 0; i < ghostPool.length; i++) {
      const g = ghostPool[i];
      if (g.life <= 0) continue;
      g.life -= dt;
      if (g.life <= 0) {
        g.life = 0;
        g.mesh.visible = false;
        g.mat.opacity = 0;
        g.ringMat.opacity = 0;
        continue;
      }
      const ratio = g.life / g.maxLife;
      g.mat.opacity = 0.62 * ratio;
      g.ringMat.opacity = 0.55 * ratio;
      const expand = 1.0 + (1 - ratio) * 0.14;
      g.mesh.scale.set(expand, 0.86 * (0.85 + ratio * 0.15), expand);
    }
  }

  function readInputState(input) {
    if (!input) {
      return {
        forward: internalKeys.has('KeyW') || internalKeys.has('ArrowUp'),
        back: internalKeys.has('KeyS') || internalKeys.has('ArrowDown'),
        left: internalKeys.has('KeyA') || internalKeys.has('ArrowLeft'),
        right: internalKeys.has('KeyD') || internalKeys.has('ArrowRight'),
        jump: internalKeys.has('Space'),
        roll: internalKeys.has('ShiftLeft') || internalKeys.has('ShiftRight'),
      };
    }

    if (input instanceof Set) {
      return {
        forward: input.has('KeyW') || input.has('ArrowUp'),
        back: input.has('KeyS') || input.has('ArrowDown'),
        left: input.has('KeyA') || input.has('ArrowLeft'),
        right: input.has('KeyD') || input.has('ArrowRight'),
        jump: input.has('Space'),
        roll: input.has('ShiftLeft') || input.has('ShiftRight'),
      };
    }

    const keysObj = input.keys;
    if (keysObj instanceof Set) {
      return {
        forward: Boolean(input.forward || keysObj.has('KeyW') || keysObj.has('ArrowUp')),
        back: Boolean(input.back || input.backward || keysObj.has('KeyS') || keysObj.has('ArrowDown')),
        left: Boolean(input.left || keysObj.has('KeyA') || keysObj.has('ArrowLeft')),
        right: Boolean(input.right || keysObj.has('KeyD') || keysObj.has('ArrowRight')),
        jump: Boolean(input.jump || keysObj.has('Space')),
        roll: Boolean(input.roll || keysObj.has('ShiftLeft') || keysObj.has('ShiftRight')),
      };
    }

    const k = keysObj && typeof keysObj === 'object' ? keysObj : input;
    return {
      forward: Boolean(input.forward || input.up || k.KeyW || k.ArrowUp || k.w || k.W),
      back: Boolean(input.back || input.backward || input.down || k.KeyS || k.ArrowDown || k.s || k.S),
      left: Boolean(input.left || k.KeyA || k.ArrowLeft || k.a || k.A),
      right: Boolean(input.right || k.KeyD || k.ArrowRight || k.d || k.D),
      jump: Boolean(input.jump || k.Space || k.space || k[' ']),
      roll: Boolean(input.roll || k.ShiftLeft || k.ShiftRight || k.shift),
      moveX: typeof input.moveX === 'number' ? input.moveX : null,
      moveZ: typeof input.moveZ === 'number' ? input.moveZ : null,
    };
  }

  function computeCameraRelativeMove(ctrl) {
    let localForward = 0;
    let localRight = 0;
    if (typeof ctrl.moveZ === 'number' || typeof ctrl.moveX === 'number') {
      localRight = ctrl.moveX || 0;
      localForward = ctrl.moveZ || 0;
    } else {
      if (ctrl.forward) localForward += 1;
      if (ctrl.back) localForward -= 1;
      if (ctrl.right) localRight += 1;
      if (ctrl.left) localRight -= 1;
    }

    const fwdX = -Math.sin(player.yaw);
    const fwdZ = -Math.cos(player.yaw);
    const rightX = Math.cos(player.yaw);
    const rightZ = -Math.sin(player.yaw);

    return {
      x: fwdX * localForward + rightX * localRight,
      z: fwdZ * localForward + rightZ * localRight,
    };
  }

  /**
   * Triggers a high-speed Bullet-Hell Dodge Roll (24 u/s) with i-frames
   * and translucent cyan-gold PS1 ghost afterimages.
   * @param {any} [input]
   * @param {{ playRoll?: Function }} [audio]
   * @returns {boolean}
   */
  function triggerRoll(input, audio) {
    if (player.rolling || player.rollCooldown > 0 || player.hp <= 0) return false;

    const ctrl = readInputState(input);
    const moveVec = computeCameraRelativeMove(ctrl);
    const len = Math.hypot(moveVec.x, moveVec.z);

    if (len > 0.01) {
      rollDirX = moveVec.x / len;
      rollDirZ = moveVec.z / len;
    } else {
      const fLen = Math.hypot(player.facingX, player.facingZ);
      if (fLen > 0.001) {
        rollDirX = player.facingX / fLen;
        rollDirZ = player.facingZ / fLen;
      } else {
        rollDirX = -Math.sin(player.yaw);
        rollDirZ = -Math.cos(player.yaw);
      }
    }

    player.facingAngle = Math.atan2(rollDirX, rollDirZ);
    player.facingX = rollDirX;
    player.facingZ = rollDirZ;

    player.rolling = true;
    player.rollTimer = 0;
    player.rollCooldown = player.rollMaxCooldown;
    ghostSpawnTimer = 0;

    spawnGhostAfterimage(0.35);
    addShake(0.14);

    if (audio && typeof audio.playRoll === 'function') {
      audio.playRoll();
    }
    return true;
  }

  // 5. DOM Event Listeners (Node-safe)
  if (typeof document !== 'undefined') {
    document.addEventListener('pointerlockchange', () => {
      const locked = Boolean(domElement && document.pointerLockElement === domElement);
      notifyLockChange(locked);
    });

    document.addEventListener('mousemove', (e) => {
      if (!player.isLocked && !isDragging) return;
      const mx = e.movementX || 0;
      const my = e.movementY || 0;
      player.yaw -= mx * MOUSE_SENSITIVITY;
      player.pitch = clamp(player.pitch + my * MOUSE_SENSITIVITY, PITCH_MIN, PITCH_MAX);
    });
  }

  if (domElement && typeof domElement.addEventListener === 'function') {
    domElement.addEventListener('mousedown', (e) => {
      // Left-click drag fallback only (Right-Click is dedicated to Dodge Roll)
      if (e.button === 0) {
        isDragging = true;
      }
    });
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('mouseup', () => {
      isDragging = false;
    });
    window.addEventListener('blur', () => {
      isDragging = false;
      internalKeys.clear();
    });
    window.addEventListener('keydown', (e) => {
      internalKeys.add(e.code);
      if (
        (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') &&
        (player.isLocked || (typeof document !== 'undefined' && (document.activeElement === document.body || document.activeElement === domElement)))
      ) {
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => {
      internalKeys.delete(e.code);
    });
  }

  function updateCamera(dt, instant = false) {
    if (!camera) return;

    const desiredTargetX = player.x;
    const desiredTargetY = player.y + CAM_TARGET_Y_OFFSET;
    const desiredTargetZ = player.z;

    if (instant) {
      camTarget.set(desiredTargetX, desiredTargetY, desiredTargetZ);
    } else {
      const alpha = 1 - Math.exp(-16 * dt);
      camTarget.x += (desiredTargetX - camTarget.x) * alpha;
      camTarget.y += (desiredTargetY - camTarget.y) * alpha;
      camTarget.z += (desiredTargetZ - camTarget.z) * alpha;
    }

    const horizDist = Math.cos(player.pitch) * CAM_DISTANCE;
    const vertDist = Math.sin(player.pitch) * CAM_DISTANCE;

    const offX = Math.sin(player.yaw) * horizDist;
    const offZ = Math.cos(player.yaw) * horizDist;

    const camLimit = (world && world.arenaHalf ? world.arenaHalf : 60) - 1.2;
    let t = 1.0;
    if (offX > 0 && camTarget.x + offX > camLimit) {
      t = Math.min(t, (camLimit - camTarget.x) / offX);
    } else if (offX < 0 && camTarget.x + offX < -camLimit) {
      t = Math.min(t, (-camLimit - camTarget.x) / offX);
    }
    if (offZ > 0 && camTarget.z + offZ > camLimit) {
      t = Math.min(t, (camLimit - camTarget.z) / offZ);
    } else if (offZ < 0 && camTarget.z + offZ < -camLimit) {
      t = Math.min(t, (-camLimit - camTarget.z) / offZ);
    }
    t = clamp(t, 0.34, 1.0);

    let camX = camTarget.x + offX * t;
    let camZ = camTarget.z + offZ * t;
    const camGround = getGroundY(camX, camZ);
    let camY = Math.max(camGround + 1.0, camTarget.y + vertDist * Math.max(0.68, t));

    if (shakeMag > 0.001) {
      const sx = (Math.random() * 2 - 1) * shakeMag * 0.55;
      const sy = (Math.random() * 2 - 1) * shakeMag * 0.42;
      const sz = (Math.random() * 2 - 1) * shakeMag * 0.55;
      camX += sx;
      camY = Math.max(camGround + 0.9, camY + sy);
      camZ += sz;
      shakeMag = Math.max(0, shakeMag - dt * 2.6);
    } else {
      shakeMag = 0;
    }

    camera.position.set(camX, camY, camZ);
    camera.lookAt(camTarget.x, camTarget.y, camTarget.z);
  }

  function updateWerewolfVisuals(dt, moveSpeedNorm, groundY) {
    // 1. Hurt flash OR cyan-gold i-frame shimmer during Dodge Roll
    if (player.hurtFlashTimer > 0) {
      const pulse = Math.sin(player.hurtFlashTimer * 75) > 0;
      const hex = pulse ? 0xff4444 : 0xffe0e0;
      for (let i = 0; i < flashableMaterials.length; i++) {
        flashableMaterials[i].emissive.setHex(hex);
      }
    } else if (player.rolling && player.rollTimer < player.rollIFrames) {
      const shimmerHex = Math.sin(player.rollTimer * 60) > 0 ? 0x1e6b78 : 0x5c4712;
      for (let i = 0; i < flashableMaterials.length; i++) {
        flashableMaterials[i].emissive.setHex(shimmerHex);
      }
    } else {
      for (let i = 0; i < flashableMaterials.length; i++) {
        if (flashableMaterials[i].emissive.getHex() !== 0) {
          flashableMaterials[i].emissive.setHex(0x000000);
        }
      }
    }

    idleTime += dt;

    if (landSquashTimer > 0) {
      landSquashTimer = Math.max(0, landSquashTimer - dt);
    }

    // 2. Spinning tucked Dodge Roll animation vs Jump vs Walk/Idle
    if (player.rolling) {
      const p = clamp(player.rollTimer / player.rollDuration, 0, 1);
      const spin = p * Math.PI * 2;
      const pivotH = 0.92;
      bodyPivot.scale.set(1.06, 0.82, 1.06);
      bodyPivot.rotation.x = spin;
      bodyPivot.position.y = pivotH * (1 - Math.cos(spin)) + Math.sin(p * Math.PI) * 0.24;
      bodyPivot.position.z = -pivotH * Math.sin(spin);

      torsoGroup.rotation.x = 0.52;
      torsoGroup.rotation.z = 0;
      leftArm.rotation.x = -1.65;
      rightArm.rotation.x = -1.65;
      leftArm.rotation.z = -0.18;
      rightArm.rotation.z = 0.18;
      leftLeg.rotation.x = -1.15;
      rightLeg.rotation.x = -1.15;
      headGroup.rotation.y = 0;
      tailGroup.rotation.y = Math.sin(p * Math.PI * 4) * 0.3;
      tailGroup.rotation.x = -0.5;
    } else if (!player.grounded) {
      bodyPivot.rotation.x = 0;
      bodyPivot.position.z = 0;

      const stretch = clamp(1 + player.vy * 0.013, 0.9, 1.15);
      const squashXZ = 1 / Math.sqrt(stretch);
      bodyPivot.scale.set(squashXZ, stretch, squashXZ);
      bodyPivot.position.y = 0;

      const airBlend = clamp(player.vy / JUMP_VELOCITY, -1, 1);
      torsoGroup.rotation.x = 0.14 - airBlend * 0.1;
      leftArm.rotation.x = -0.85 - airBlend * 0.35;
      rightArm.rotation.x = -0.85 - airBlend * 0.35;
      leftArm.rotation.z = -0.26;
      rightArm.rotation.z = 0.26;
      leftLeg.rotation.x = airBlend > 0 ? 0.45 : -0.32;
      rightLeg.rotation.x = airBlend > 0 ? -0.25 : 0.42;
      tailGroup.rotation.y = Math.sin(idleTime * 11) * 0.28;
      tailGroup.rotation.x = -0.24;
    } else {
      bodyPivot.rotation.x = 0;
      bodyPivot.position.z = 0;

      if (landSquashTimer > 0) {
        const k = landSquashTimer / 0.12;
        bodyPivot.scale.set(1 + 0.12 * k, 1 - 0.15 * k, 1 + 0.12 * k);
      } else {
        bodyPivot.scale.set(1, 1, 1);
      }

      if (moveSpeedNorm > 0.05) {
        walkPhase += dt * (8.5 + moveSpeedNorm * 5.2);
        const swing = Math.sin(walkPhase);
        const bounce = Math.abs(Math.cos(walkPhase));

        bodyPivot.position.y = bounce * 0.14 * moveSpeedNorm;
        torsoGroup.rotation.x = 0.18 * moveSpeedNorm;
        torsoGroup.rotation.z = swing * 0.05 * moveSpeedNorm;

        leftLeg.rotation.x = swing * 0.72 * moveSpeedNorm;
        rightLeg.rotation.x = -swing * 0.72 * moveSpeedNorm;

        leftArm.rotation.x = -swing * 0.68 * moveSpeedNorm - 0.22;
        rightArm.rotation.x = swing * 0.68 * moveSpeedNorm - 0.22;
        leftArm.rotation.z = -0.1;
        rightArm.rotation.z = 0.1;

        headGroup.rotation.y = -swing * 0.08 * moveSpeedNorm;
        tailGroup.rotation.y = Math.sin(walkPhase * 1.15) * 0.42;
        tailGroup.rotation.x = 0.08;
      } else {
        const breathe = Math.sin(idleTime * 3.1);
        const settle = 1 - Math.exp(-12 * dt);

        bodyPivot.position.y += (breathe * 0.035 - bodyPivot.position.y) * settle;
        torsoGroup.rotation.x += ((0.06 + breathe * 0.03) - torsoGroup.rotation.x) * settle;
        torsoGroup.rotation.z += (0 - torsoGroup.rotation.z) * settle;

        leftLeg.rotation.x += (0 - leftLeg.rotation.x) * settle;
        rightLeg.rotation.x += (0 - rightLeg.rotation.x) * settle;
        leftArm.rotation.x += ((-0.16 + breathe * 0.04) - leftArm.rotation.x) * settle;
        rightArm.rotation.x += ((-0.16 - breathe * 0.04) - rightArm.rotation.x) * settle;
        leftArm.rotation.z += (-0.08 - leftArm.rotation.z) * settle;
        rightArm.rotation.z += (0.08 - rightArm.rotation.z) * settle;

        headGroup.rotation.y += (Math.sin(idleTime * 1.4) * 0.09 - headGroup.rotation.y) * settle;
        tailGroup.rotation.y = Math.sin(idleTime * 3.4) * 0.2;
        tailGroup.rotation.x = 0;
      }
    }

    // Sync root mesh position, facing, and elevated ground blob shadow
    root.position.set(player.x, player.y, player.z);
    root.rotation.y = player.facingAngle;

    const heightAboveGround = Math.max(0, player.y - groundY);
    shadowMesh.position.y = (groundY + 0.035) - player.y;
    const shadowScale = clamp(1 - heightAboveGround * 0.14, 0.52, 1.0);
    shadowMesh.scale.setScalar(shadowScale);
    shadowMat.opacity = clamp(0.48 - heightAboveGround * 0.09, 0.16, 0.48);
  }

  function update(dt, input) {
    const safeDt = Math.min(dt, 0.05);
    player.pitch = clamp(player.pitch, PITCH_MIN, PITCH_MAX);

    // Cooldown & status timers
    if (player.invulnTimer > 0) {
      player.invulnTimer = Math.max(0, player.invulnTimer - safeDt);
    }
    if (player.hurtFlashTimer > 0) {
      player.hurtFlashTimer = Math.max(0, player.hurtFlashTimer - safeDt);
    }
    if (player.rollCooldown > 0) {
      player.rollCooldown = Math.max(0, player.rollCooldown - safeDt);
    }

    // Passive HP Regen (Iron Pelt)
    if (player.hp > 0 && player.hp < player.maxHp && player.stats.hpRegen > 0) {
      player.regenAccum += player.stats.hpRegen * safeDt;
      if (player.regenAccum >= 1) {
        const whole = Math.floor(player.regenAccum);
        player.regenAccum -= whole;
        player.hp = Math.min(player.maxHp, player.hp + whole);
      }
    } else {
      player.regenAccum = 0;
    }

    const ctrl = readInputState(input);
    if (ctrl.roll && !player.rolling && player.rollCooldown <= 0) {
      triggerRoll(input);
    }

    let moveSpeedNorm = 0;

    // Horizontal motion: Dodge Roll burst (24 u/s) OR normal camera-relative WASD
    if (player.rolling) {
      player.rollTimer += safeDt;
      moveSpeedNorm = 1;

      const nextX = player.x + rollDirX * ROLL_SPEED * safeDt;
      const nextZ = player.z + rollDirZ * ROLL_SPEED * safeDt;

      if (world && typeof world.resolveCircleCollision === 'function') {
        const resolved = world.resolveCircleCollision(nextX, nextZ, player.radius, player.y);
        player.x = resolved.x;
        player.z = resolved.z;
      } else {
        const limit = (world && world.arenaHalf ? world.arenaHalf : 60) - 1.5;
        player.x = clamp(nextX, -limit, limit);
        player.z = clamp(nextZ, -limit, limit);
      }

      ghostSpawnTimer += safeDt;
      if (ghostSpawnTimer >= 0.068) {
        ghostSpawnTimer -= 0.068;
        const spin = clamp(player.rollTimer / player.rollDuration, 0, 1) * Math.PI * 2;
        spawnGhostAfterimage(spin);
      }

      if (player.rollTimer >= player.rollDuration) {
        player.rolling = false;
        player.rollTimer = 0;
        bodyPivot.rotation.x = 0;
        bodyPivot.position.z = 0;
      }
    } else {
      const moveVec = computeCameraRelativeMove(ctrl);
      const moveLen = Math.hypot(moveVec.x, moveVec.z);

      if (moveLen > 0.001) {
        const dirX = moveVec.x / moveLen;
        const dirZ = moveVec.z / moveLen;
        moveSpeedNorm = Math.min(1, moveLen);

        const speed = player.baseMoveSpeed * (player.stats.moveSpeedMult || 1);
        const nextX = player.x + dirX * speed * safeDt;
        const nextZ = player.z + dirZ * speed * safeDt;

        if (world && typeof world.resolveCircleCollision === 'function') {
          const resolved = world.resolveCircleCollision(nextX, nextZ, player.radius, player.y);
          player.x = resolved.x;
          player.z = resolved.z;
        } else {
          const limit = (world && world.arenaHalf ? world.arenaHalf : 60) - 1.5;
          player.x = clamp(nextX, -limit, limit);
          player.z = clamp(nextZ, -limit, limit);
        }

        const targetAngle = Math.atan2(dirX, dirZ);
        const diff = shortestAngleDiff(player.facingAngle, targetAngle);
        player.facingAngle += diff * (1 - Math.exp(-14 * safeDt));
        player.facingX = Math.sin(player.facingAngle);
        player.facingZ = Math.cos(player.facingAngle);
      }
    }

    // Sloped ramp elevation & jump / plateau drop-off physics
    const groundY = getGroundY(player.x, player.z);

    const jumpJustPressed = ctrl.jump && !jumpWasHeld;
    jumpWasHeld = ctrl.jump;
    if (jumpJustPressed) {
      jumpBufferTimer = 0.1;
    } else if (jumpBufferTimer > 0) {
      jumpBufferTimer = Math.max(0, jumpBufferTimer - safeDt);
    }

    if ((ctrl.jump || jumpBufferTimer > 0) && player.grounded) {
      player.vy = JUMP_VELOCITY;
      player.grounded = false;
      jumpBufferTimer = 0;
    }

    if (player.grounded) {
      // Follow sloped ramps smoothly up/down; step off sheer cliffs into airborne fall
      if (player.y - groundY > RAMP_SNAP_DROP) {
        player.grounded = false;
        player.vy = 0;
      } else {
        player.y = groundY;
        player.vy = 0;
      }
    }

    if (!player.grounded) {
      const prevVy = player.vy;
      player.vy -= GRAVITY * safeDt;
      player.y += 0.5 * (prevVy + player.vy) * safeDt;
      if (player.y <= groundY) {
        player.y = groundY;
        if (player.vy <= 0) {
          player.vy = 0;
          player.grounded = true;
          landSquashTimer = 0.12;
        }
      }
    }

    updateGhostAfterimages(safeDt);
    updateWerewolfVisuals(safeDt, moveSpeedNorm, groundY);
    updateCamera(safeDt, false);
  }

  function reset() {
    player.x = 0;
    player.y = getGroundY(0, 0);
    player.z = 0;
    player.vy = 0;
    player.grounded = true;
    player.facingAngle = Math.PI;
    player.facingX = 0;
    player.facingZ = -1;
    player.yaw = 0;
    player.pitch = DEFAULT_PITCH;
    player.hp = DEFAULT_BASE_HP;
    player.maxHp = DEFAULT_BASE_HP;
    player.xp = 0;
    player.xpToNext = DEFAULT_BASE_XP_NEXT;
    player.level = 1;
    player.kills = 0;
    player.invulnTimer = 0;
    player.hurtFlashTimer = 0;
    player.regenAccum = 0;
    player.rolling = false;
    player.rollTimer = 0;
    player.rollCooldown = 0;

    player.stats.moveSpeedMult = 1;
    player.stats.magnetRadius = 5.5;
    player.stats.damageMult = 1;
    player.stats.cooldownMult = 1;
    player.stats.areaMult = 1;
    player.stats.maxHpBonus = 0;
    player.stats.hpRegen = 0;

    internalKeys.clear();
    isDragging = false;
    walkPhase = 0;
    idleTime = 0;
    shakeMag = 0;
    jumpBufferTimer = 0;
    jumpWasHeld = false;
    landSquashTimer = 0;
    rollDirX = 0;
    rollDirZ = -1;
    ghostNextIndex = 0;
    ghostSpawnTimer = 0;

    for (let i = 0; i < flashableMaterials.length; i++) {
      flashableMaterials[i].emissive.setHex(0x000000);
    }

    for (let i = 0; i < ghostPool.length; i++) {
      ghostPool[i].life = 0;
      ghostPool[i].mesh.visible = false;
      ghostPool[i].mat.opacity = 0;
      ghostPool[i].ringMat.opacity = 0;
    }

    bodyPivot.scale.set(1, 1, 1);
    bodyPivot.position.set(0, 0, 0);
    bodyPivot.rotation.set(0, 0, 0);
    root.position.set(0, player.y, 0);
    root.rotation.set(0, player.facingAngle, 0);
    shadowMesh.position.y = 0.035;
    shadowMesh.scale.setScalar(1);
    shadowMat.opacity = 0.48;

    updateCamera(0.016, true);
  }

  // Initialize transforms cleanly on creation
  reset();

  return player;
}
