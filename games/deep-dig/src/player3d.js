import { WORLD_CFG } from './config.js';

const HALF_W = 0.30;
const HEIGHT = 1.68;
const EYE_HEIGHT = 1.50;
const MOVE_SPEED = 5.4;
const JUMP_VEL = 7.4;
const GRAVITY = 21.0;
const MAX_FALL_SPEED = 36.0;
const MOUSE_SENS = 0.0022;
const PITCH_LIMIT = 1.52;
const EPS = 1e-4;
const COYOTE_TIME = 0.09;
const JUMP_BUFFER_TIME = 0.10;

function clamp(val, min, max) {
  return val < min ? min : val > max ? max : val;
}

/**
 * Creates the First-Person (FPS) Controller with Pointer Lock, Mouse Look,
 * smooth axis-separated AABB voxel collision, and gravity physics.
 *
 * Voxel convention (matches mine.js):
 *   Block (bx, by, bz) spans X: [bx - 0.5, bx + 0.5], Y: [by, by + 1], Z: [bz - 0.5, bz + 0.5].
 *
 * @param {object} camera - Three.js PerspectiveCamera (or compatible object with position & rotation)
 * @param {HTMLElement|null} domElement - Canvas element for pointer lock
 * @param {object} mine - Mine world instance exposing isSolidAt(bx, by, bz)
 */
export function createPlayerController(camera, domElement, mine) {
  const spawn = WORLD_CFG.spawn || { x: 0, y: 0.05, z: -6.5, yaw: Math.PI };
  const shopPos = WORLD_CFG.shopPos || { x: 0, y: 0, z: -10.5 };
  const shopZone = WORLD_CFG.shopZone || { x: 0, z: -8.5, radius: 2.9 };
  const fenceLimit = (WORLD_CFG.surfaceHalfSize ?? 15) - 1.2; // ±13.8

  // Static solid AABB for the Sales & Upgrade Shop Booth on the surface
  const shopBox = {
    minX: shopPos.x - 2.3,
    maxX: shopPos.x + 2.3,
    minY: 0,
    maxY: 3.6,
    minZ: shopPos.z - 1.4,
    maxZ: shopPos.z + 1.4,
  };

  const state = {
    x: spawn.x,
    y: spawn.y,
    z: spawn.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: typeof spawn.yaw === 'number' ? spawn.yaw : Math.PI,
    pitch: -0.14,
    onGround: false,
    isLocked: false,
    coyoteTimer: 0,
    jumpBuffer: 0,
    bobPhase: 0,
    bobAmount: 0,
    stepAccum: 0,
    horizontalSpeed: 0,
  };

  if (camera && camera.rotation) {
    camera.rotation.order = 'YXZ';
  }

  const lockListeners = new Set();

  function emitLockChange(locked) {
    if (state.isLocked === locked) return;
    state.isLocked = locked;
    for (const cb of lockListeners) {
      try {
        cb(locked);
      } catch {
        // Ignore listener errors so physics loop never stalls
      }
    }
  }

  function handlePointerLockChange() {
    if (typeof document === 'undefined') return;
    const locked = Boolean(domElement && document.pointerLockElement === domElement);
    emitLockChange(locked);
  }

  function handleMouseMove(e) {
    if (!state.isLocked) return;
    // Clamp sudden browser pointer-lock jumps
    const mx = clamp(e.movementX || 0, -140, 140);
    const my = clamp(e.movementY || 0, -140, 140);
    state.yaw -= mx * MOUSE_SENS;
    state.pitch = clamp(state.pitch - my * MOUSE_SENS, -PITCH_LIMIT, PITCH_LIMIT);
    syncCamera();
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('pointerlockchange', handlePointerLockChange);
    document.addEventListener('mousemove', handleMouseMove);
  }

  function requestLock() {
    if (!domElement || typeof domElement.requestPointerLock !== 'function') return;
    try {
      const res = domElement.requestPointerLock();
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // Browser may reject if not invoked from user gesture
    }
  }

  function exitLock() {
    if (typeof document === 'undefined') return;
    try {
      if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
        document.exitPointerLock();
      }
    } catch {
      // Ignore exit errors
    }
    emitLockChange(false);
  }

  function onLockChange(cb) {
    if (typeof cb === 'function') {
      lockListeners.add(cb);
    }
    return () => lockListeners.delete(cb);
  }

  function syncCamera() {
    if (!camera) return;
    const bobOffsetY = Math.sin(state.bobPhase) * 0.036 * state.bobAmount;
    if (camera.position) {
      camera.position.x = state.x;
      camera.position.y = state.y + EYE_HEIGHT + bobOffsetY;
      camera.position.z = state.z;
    }
    if (camera.rotation) {
      camera.rotation.order = 'YXZ';
      camera.rotation.y = state.yaw;
      camera.rotation.x = state.pitch;
      camera.rotation.z = 0;
    }
  }

  function boxesOverlap(ax0, ax1, ay0, ay1, az0, az1, box) {
    return (
      ax0 < box.maxX - EPS &&
      ax1 > box.minX + EPS &&
      ay0 < box.maxY - EPS &&
      ay1 > box.minY + EPS &&
      az0 < box.maxZ - EPS &&
      az1 > box.minZ + EPS
    );
  }

  function collectSolidBoxes(minX, maxX, minY, maxY, minZ, maxZ, out) {
    out.length = 0;

    if (mine && typeof mine.isSolidAt === 'function') {
      const bx0 = Math.floor(minX + 0.5 + EPS);
      const bx1 = Math.floor(maxX + 0.5 - EPS);
      const by0 = Math.floor(minY + EPS);
      const by1 = Math.floor(maxY - EPS);
      const bz0 = Math.floor(minZ + 0.5 + EPS);
      const bz1 = Math.floor(maxZ + 0.5 - EPS);

      for (let by = by0; by <= by1; by++) {
        for (let bz = bz0; bz <= bz1; bz++) {
          for (let bx = bx0; bx <= bx1; bx++) {
            if (mine.isSolidAt(bx, by, bz)) {
              out.push({
                minX: bx - 0.5,
                maxX: bx + 0.5,
                minY: by,
                maxY: by + 1,
                minZ: bz - 0.5,
                maxZ: bz + 0.5,
              });
            }
          }
        }
      }
    }

    // Surface Shop Booth collider
    if (boxesOverlap(minX, maxX, minY, maxY, minZ, maxZ, shopBox)) {
      out.push(shopBox);
    }
  }

  const scratchBoxes = [];

  function stepPhysics(stepDt) {
    // 1. Resolve X axis
    if (state.vx !== 0) {
      state.x += state.vx * stepDt;
      collectSolidBoxes(
        state.x - HALF_W,
        state.x + HALF_W,
        state.y,
        state.y + HEIGHT,
        state.z - HALF_W,
        state.z + HALF_W,
        scratchBoxes
      );
      if (state.vx > 0) {
        for (let i = 0; i < scratchBoxes.length; i++) {
          const b = scratchBoxes[i];
          if (state.x + HALF_W > b.minX) {
            state.x = Math.min(state.x, b.minX - HALF_W);
            state.vx = 0;
          }
        }
      } else if (state.vx < 0) {
        for (let i = 0; i < scratchBoxes.length; i++) {
          const b = scratchBoxes[i];
          if (state.x - HALF_W < b.maxX) {
            state.x = Math.max(state.x, b.maxX + HALF_W);
            state.vx = 0;
          }
        }
      }
    }

    if (state.x < -fenceLimit) {
      state.x = -fenceLimit;
      if (state.vx < 0) state.vx = 0;
    } else if (state.x > fenceLimit) {
      state.x = fenceLimit;
      if (state.vx > 0) state.vx = 0;
    }

    // 2. Resolve Z axis
    if (state.vz !== 0) {
      state.z += state.vz * stepDt;
      collectSolidBoxes(
        state.x - HALF_W,
        state.x + HALF_W,
        state.y,
        state.y + HEIGHT,
        state.z - HALF_W,
        state.z + HALF_W,
        scratchBoxes
      );
      if (state.vz > 0) {
        for (let i = 0; i < scratchBoxes.length; i++) {
          const b = scratchBoxes[i];
          if (state.z + HALF_W > b.minZ) {
            state.z = Math.min(state.z, b.minZ - HALF_W);
            state.vz = 0;
          }
        }
      } else if (state.vz < 0) {
        for (let i = 0; i < scratchBoxes.length; i++) {
          const b = scratchBoxes[i];
          if (state.z - HALF_W < b.maxZ) {
            state.z = Math.max(state.z, b.maxZ + HALF_W);
            state.vz = 0;
          }
        }
      }
    }

    if (state.z < -fenceLimit) {
      state.z = -fenceLimit;
      if (state.vz < 0) state.vz = 0;
    } else if (state.z > fenceLimit) {
      state.z = fenceLimit;
      if (state.vz > 0) state.vz = 0;
    }

    // 3. Apply Gravity & Resolve Y axis
    state.vy = Math.max(-MAX_FALL_SPEED, state.vy - GRAVITY * stepDt);
    state.y += state.vy * stepDt;

    collectSolidBoxes(
      state.x - HALF_W,
      state.x + HALF_W,
      state.y,
      state.y + HEIGHT,
      state.z - HALF_W,
      state.z + HALF_W,
      scratchBoxes
    );

    let hitGround = false;
    if (state.vy <= 0) {
      for (let i = 0; i < scratchBoxes.length; i++) {
        const b = scratchBoxes[i];
        if (state.y < b.maxY) {
          state.y = Math.max(state.y, b.maxY);
          state.vy = 0;
          hitGround = true;
        }
      }
    } else {
      for (let i = 0; i < scratchBoxes.length; i++) {
        const b = scratchBoxes[i];
        if (state.y + HEIGHT > b.minY) {
          state.y = Math.min(state.y, b.minY - HEIGHT);
          state.vy = 0;
        }
      }
    }

    state.onGround = hitGround;
  }

  function update(dt, input = {}) {
    const safeDt = clamp(typeof dt === 'number' && Number.isFinite(dt) ? dt : 0, 0, 0.05);
    if (safeDt <= 0) {
      syncCamera();
      return { landed: false, jumped: false, moving: false };
    }

    const wasOnGround = state.onGround;
    const prevVy = state.vy;

    // Horizontal movement direction from yaw
    const fwdX = -Math.sin(state.yaw);
    const fwdZ = -Math.cos(state.yaw);
    const rightX = Math.cos(state.yaw);
    const rightZ = -Math.sin(state.yaw);

    const moveFwd = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
    const moveSide = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    let wishX = fwdX * moveFwd + rightX * moveSide;
    let wishZ = fwdZ * moveFwd + rightZ * moveSide;
    const wishLen = Math.hypot(wishX, wishZ);
    if (wishLen > 1e-5) {
      wishX = (wishX / wishLen) * MOVE_SPEED;
      wishZ = (wishZ / wishLen) * MOVE_SPEED;
    } else {
      wishX = 0;
      wishZ = 0;
    }

    // Crisp ground response & responsive air steering
    const blendRate = state.onGround ? (wishLen > 0 ? 28 : 32) : (wishLen > 0 ? 13 : 3.5);
    const alpha = Math.min(1, blendRate * safeDt);
    state.vx += (wishX - state.vx) * alpha;
    state.vz += (wishZ - state.vz) * alpha;
    if (wishLen === 0 && Math.hypot(state.vx, state.vz) < 0.04) {
      state.vx = 0;
      state.vz = 0;
    }

    // Coyote time & jump buffer for effortless 1-block ledge climbing
    if (state.onGround) {
      state.coyoteTimer = COYOTE_TIME;
    } else {
      state.coyoteTimer = Math.max(0, state.coyoteTimer - safeDt);
    }

    if (input.jump) {
      state.jumpBuffer = JUMP_BUFFER_TIME;
    } else {
      state.jumpBuffer = Math.max(0, state.jumpBuffer - safeDt);
    }

    let jumped = false;
    if (state.jumpBuffer > 0 && state.coyoteTimer > 0) {
      state.vy = JUMP_VEL;
      state.onGround = false;
      state.coyoteTimer = 0;
      state.jumpBuffer = 0;
      jumped = true;
    }

    // Substep when dt is larger to prevent tunneling on falls or fast moves
    const substeps = safeDt > 0.025 ? 2 : 1;
    const subDt = safeDt / substeps;
    for (let s = 0; s < substeps; s++) {
      stepPhysics(subDt);
    }

    const landed = !wasOnGround && state.onGround && prevVy < -2.2;
    const horizSpeed = Math.hypot(state.vx, state.vz);
    state.horizontalSpeed = horizSpeed;
    const moving = state.onGround && horizSpeed > 0.45;

    // Subtle smooth walk bob
    if (moving) {
      state.bobPhase += safeDt * (8.5 + (horizSpeed / MOVE_SPEED) * 2.5);
      state.bobAmount = Math.min(1, state.bobAmount + safeDt * 7.5);
    } else {
      state.bobAmount = Math.max(0, state.bobAmount - safeDt * 8.0);
    }

    syncCamera();

    return { landed, jumped, moving };
  }

  function teleportToSurface() {
    state.x = spawn.x;
    state.y = spawn.y;
    state.z = spawn.z;
    state.vx = 0;
    state.vy = 0;
    state.vz = 0;
    state.yaw = typeof spawn.yaw === 'number' ? spawn.yaw : Math.PI;
    state.pitch = -0.14;
    state.onGround = false;
    state.coyoteTimer = 0;
    state.jumpBuffer = 0;
    state.bobAmount = 0;
    syncCamera();
  }

  function teleportTo(nx, ny, nz) {
    state.x = clamp(nx, -fenceLimit, fenceLimit);
    state.y = ny;
    state.z = clamp(nz, -fenceLimit, fenceLimit);
    state.vx = 0;
    state.vy = 0;
    state.vz = 0;
    state.onGround = false;
    state.coyoteTimer = 0;
    state.jumpBuffer = 0;
    syncCamera();
  }

  function setLook(newYaw, newPitch) {
    if (typeof newYaw === 'number' && Number.isFinite(newYaw)) {
      state.yaw = newYaw;
    }
    if (typeof newPitch === 'number' && Number.isFinite(newPitch)) {
      state.pitch = clamp(newPitch, -PITCH_LIMIT, PITCH_LIMIT);
    }
    syncCamera();
  }

  function getDepth() {
    return Math.max(0, Math.floor(-state.y + 0.12));
  }

  function isNearShop() {
    const dist = Math.hypot(state.x - shopZone.x, state.z - shopZone.z);
    return dist <= shopZone.radius && state.y >= -1.2;
  }

  function getEyePosition() {
    return {
      x: state.x,
      y: state.y + EYE_HEIGHT,
      z: state.z,
    };
  }

  function getLookDirection() {
    const cp = Math.cos(state.pitch);
    return {
      dx: -Math.sin(state.yaw) * cp,
      dy: Math.sin(state.pitch),
      dz: -Math.cos(state.yaw) * cp,
    };
  }

  function dispose() {
    if (typeof document !== 'undefined') {
      document.removeEventListener('pointerlockchange', handlePointerLockChange);
      document.removeEventListener('mousemove', handleMouseMove);
    }
    lockListeners.clear();
  }

  syncCamera();

  return {
    get x() { return state.x; },
    set x(v) { state.x = v; syncCamera(); },
    get y() { return state.y; },
    set y(v) { state.y = v; syncCamera(); },
    get z() { return state.z; },
    set z(v) { state.z = v; syncCamera(); },
    get vx() { return state.vx; },
    set vx(v) { state.vx = v; },
    get vy() { return state.vy; },
    set vy(v) { state.vy = v; },
    get vz() { return state.vz; },
    set vz(v) { state.vz = v; },
    get yaw() { return state.yaw; },
    set yaw(v) { state.yaw = v; syncCamera(); },
    get pitch() { return state.pitch; },
    set pitch(v) { state.pitch = clamp(v, -PITCH_LIMIT, PITCH_LIMIT); syncCamera(); },
    get onGround() { return state.onGround; },
    get isLocked() { return state.isLocked; },
    get horizontalSpeed() { return state.horizontalSpeed; },
    get bobPhase() { return state.bobPhase; },
    get bobAmount() { return state.bobAmount; },
    halfW: HALF_W,
    height: HEIGHT,
    eyeHeight: EYE_HEIGHT,
    moveSpeed: MOVE_SPEED,
    jumpVel: JUMP_VEL,
    gravity: GRAVITY,
    requestLock,
    exitLock,
    onLockChange,
    teleportToSurface,
    teleportTo,
    setPosition: teleportTo,
    setLook,
    getDepth,
    isNearShop,
    getEyePosition,
    getLookDirection,
    syncCamera,
    update,
    dispose,
  };
}
