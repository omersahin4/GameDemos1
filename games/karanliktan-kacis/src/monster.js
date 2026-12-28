import {
  MONSTER_RADIUS,
  MONSTER_STALK_SPEED,
  MONSTER_CHASE_SPEED,
  MONSTER_ARM_MAX_REACH,
  MONSTER_ATTACK_RANGE,
  PLAYER_RADIUS,
} from './constants.js';
import {
  resolveCircleCollision,
  hasLineOfSight,
  getNextPathTarget,
} from './map.js';

const ARM_UPPER_LEN = 78;
const ARM_FOREARM_LEN = 82;
const SHOULDER_OFFSET_SIDE = 15;
const SHOULDER_OFFSET_FWD = 4;

const REACH_START_DIST = 300;
const DARK_VISIBLE_DIST = 340;
const PROXIMITY_FAR = 520;
const PROXIMITY_NEAR = 90;

const WINDUP_DURATION = 0.30;
const SWING_DURATION = 0.24;
const RECOVER_DURATION = 0.45;
const SLASH_TRAIL_MAX_AGE = 0.30;

// Finger layout: [thumb, index, middle, ring, pinky]
const FINGER_SPECS = [
  { angleOff: -0.78, len: 16, baseShift: -5, width: 2.3, twitchFreq: 6.4 },
  { angleOff: -0.34, len: 25, baseShift: -3.5, width: 2.0, twitchFreq: 8.1 },
  { angleOff: -0.06, len: 30, baseShift: -0.8, width: 2.1, twitchFreq: 7.3 },
  { angleOff: 0.21, len: 27, baseShift: 2.0, width: 1.9, twitchFreq: 9.2 },
  { angleOff: 0.49, len: 22, baseShift: 4.4, width: 1.6, twitchFreq: 10.6 },
];

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(a, b, t) {
  return a + normalizeAngle(b - a) * t;
}

function distPointToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = clamp(((px - ax) * vx + (py - ay) * vy) / lenSq, 0, 1);
  const cx = ax + vx * t;
  const cy = ay + vy * t;
  return Math.hypot(px - cx, py - cy);
}

function createArm(side, spawnX, spawnY) {
  const fingers = FINGER_SPECS.map(() => ({
    base: { x: spawnX, y: spawnY },
    mid: { x: spawnX, y: spawnY },
    tip: { x: spawnX, y: spawnY },
    curl: 0.2,
    length: 22,
  }));

  return {
    side, // -1 left, +1 right
    shoulder: { x: spawnX, y: spawnY },
    elbow: { x: spawnX, y: spawnY },
    hand: { x: spawnX, y: spawnY },
    prevHand: { x: spawnX, y: spawnY },
    fingers,
    reach: 56,
    reachRatio: 0,
    swingAngle: side * 0.62,
    handAngle: 0,
    spread: 0.35,
    grasp: 0.2,
    upperLen: ARM_UPPER_LEN,
    forearmLen: ARM_FOREARM_LEN,
    twitchSeed: side < 0 ? 1.37 : 4.81,
  };
}

function solveArmIK(arm, monster, targetX, targetY, aimHintAngle, splay, grasp, time) {
  const cosB = Math.cos(monster.angle);
  const sinB = Math.sin(monster.angle);
  const perpX = -sinB * arm.side;
  const perpY = cosB * arm.side;

  // Shoulder shifts slightly forward when reaching or swinging
  const lungeShift = arm.reachRatio * 4;
  const sx = monster.x + cosB * (SHOULDER_OFFSET_FWD + lungeShift) + perpX * SHOULDER_OFFSET_SIDE;
  const sy = monster.y + sinB * (SHOULDER_OFFSET_FWD + lungeShift) + perpY * SHOULDER_OFFSET_SIDE;

  arm.prevHand.x = arm.hand.x;
  arm.prevHand.y = arm.hand.y;
  arm.shoulder.x = sx;
  arm.shoulder.y = sy;

  const dx = targetX - sx;
  const dy = targetY - sy;
  const rawDist = Math.hypot(dx, dy);
  const maxExt = Math.min(MONSTER_ARM_MAX_REACH + 8, arm.upperLen + arm.forearmLen - 4);
  const d = clamp(rawDist, 24, maxExt);
  const baseAngle = rawDist > 1e-4 ? Math.atan2(dy, dx) : monster.angle + arm.side * 0.4;

  const u = arm.upperLen;
  const f = arm.forearmLen;
  const cosA = clamp((u * u + d * d - f * f) / (2 * u * d), -1, 1);
  const elbowAngleOffset = Math.acos(cosA);

  // Outward creepy arachnid/mantis elbow bend
  const elbowAngle = baseAngle + arm.side * elbowAngleOffset;
  const ex = sx + Math.cos(elbowAngle) * u;
  const ey = sy + Math.sin(elbowAngle) * u;

  const hx = sx + Math.cos(baseAngle) * d;
  const hy = sy + Math.sin(baseAngle) * d;

  arm.elbow.x = ex;
  arm.elbow.y = ey;
  arm.hand.x = hx;
  arm.hand.y = hy;
  arm.reach = d;
  arm.swingAngle = normalizeAngle(baseAngle - monster.angle);

  const forearmAngle = Math.atan2(hy - ey, hx - ex);
  arm.handAngle = lerpAngle(forearmAngle, aimHintAngle, 0.35);
  arm.spread = splay;
  arm.grasp = grasp;

  // Compute 5 articulated spidery fingers
  const hCos = Math.cos(arm.handAngle);
  const hSin = Math.sin(arm.handAngle);
  const hPerpX = -hSin;
  const hPerpY = hCos;

  for (let i = 0; i < FINGER_SPECS.length; i++) {
    const spec = FINGER_SPECS[i];
    const finger = arm.fingers[i];

    // Mirror thumb & finger fan by arm side
    const sideSign = arm.side;
    const fanSpread = 0.72 + splay * 0.65;
    const twitch =
      Math.sin(time * spec.twitchFreq + arm.twitchSeed + i * 1.43) * (0.08 + splay * 0.06) +
      Math.sin(time * (spec.twitchFreq * 2.1) + i * 2.7) * 0.03;

    const baseAngleF = arm.handAngle + spec.angleOff * sideSign * fanSpread + twitch;
    const baseFwd = i === 0 ? 3 : 8.5 - Math.abs(i - 2) * 1.1;
    const baseLat = spec.baseShift * sideSign;

    const bx = hx + hCos * baseFwd + hPerpX * baseLat;
    const by = hy + hSin * baseFwd + hPerpY * baseLat;

    // Mid-knuckle and curved razor claw tip
    const seg1 = spec.len * 0.56;
    const seg2 = spec.len * 0.52;
    const curlDir = i === 0 ? sideSign : -sideSign * 0.45 + (i - 2) * 0.12 * sideSign;
    const curl = (0.22 + grasp * 0.58) * (i === 0 ? 0.9 : 1.0);

    const mx = bx + Math.cos(baseAngleF) * seg1;
    const my = by + Math.sin(baseAngleF) * seg1;

    const tipAngle = baseAngleF + curlDir * curl;
    const tx = mx + Math.cos(tipAngle) * seg2;
    const ty = my + Math.sin(tipAngle) * seg2;

    finger.base.x = bx;
    finger.base.y = by;
    finger.mid.x = mx;
    finger.mid.y = my;
    finger.tip.x = tx;
    finger.tip.y = ty;
    finger.curl = curl;
    finger.length = spec.len;
  }
}

function updateArmsPose(monster, player, time, dt) {
  const px = player ? player.x : monster.x + Math.cos(monster.angle) * 200;
  const py = player ? player.y : monster.y + Math.sin(monster.angle) * 200;
  const dx = px - monster.x;
  const dy = py - monster.y;
  const dist = Math.hypot(dx, dy);
  const toPlayerAngle = dist > 1e-4 ? Math.atan2(dy, dx) : monster.angle;

  const isAttacking =
    monster.state === 'windup' ||
    monster.state === 'swinging' ||
    monster.state === 'recover' ||
    monster.killTriggered;

  // Determine reaching intensity (0..1)
  let targetReachRatio = 0;
  if (isAttacking) {
    targetReachRatio = 1;
  } else if (dist < REACH_START_DIST && (monster.losToPlayer || dist < 220)) {
    targetReachRatio = clamp((REACH_START_DIST - dist) / (REACH_START_DIST - 105), 0.22, 1);
  } else if (monster.state === 'chasing' && dist < 350) {
    targetReachRatio = clamp((350 - dist) / 220, 0, 0.42);
  }

  monster.armReachingRatio = lerp(monster.armReachingRatio, targetReachRatio, clamp(dt * 9.5, 0, 1));

  for (let idx = 0; idx < 2; idx++) {
    const arm = monster.arms[idx];
    const side = arm.side;
    const isStrikeArm = idx === monster.killArmIndex;

    let targetX;
    let targetY;
    let aimHint = toPlayerAngle;
    let splay = 0.28;
    let grasp = 0.25;

    if (monster.killTriggered && isStrikeArm) {
      // Frozen/follow-through vicious claw rake right across the player!
      const followT = clamp(monster.attackTimer / SWING_DURATION, 0.55, 1);
      const slashAng = lerp(monster.swingStartAngle, monster.swingEndAngle, followT);
      const worldAng = monster.swingAimAngle + slashAng * 0.45;
      const reachDist = clamp(dist + 22, 58, MONSTER_ARM_MAX_REACH);
      const shudder = Math.sin(time * 36) * 3.5;
      targetX = monster.x + Math.cos(worldAng) * reachDist + Math.cos(worldAng + Math.PI * 0.5) * shudder;
      targetY = monster.y + Math.sin(worldAng) * reachDist + Math.sin(worldAng + Math.PI * 0.5) * shudder;
      aimHint = worldAng;
      splay = 0.95;
      grasp = 0.7;
      arm.reachRatio = 1;
    } else if (monster.state === 'windup' && isStrikeArm) {
      // Pull striking arm wide back, coiling with claws splayed
      const t = clamp(monster.attackTimer / WINDUP_DURATION, 0, 1);
      const ease = 1 - Math.pow(1 - t, 2.2);
      const windAngle = monster.swingAimAngle + lerp(side * 0.55, monster.swingStartAngle, ease);
      const windReach = lerp(92, MONSTER_ARM_MAX_REACH * 0.86, ease);
      const tremble = Math.sin(time * 42 + side) * (3.5 * t);
      targetX = monster.x + Math.cos(windAngle) * windReach + Math.cos(windAngle + Math.PI * 0.5) * tremble;
      targetY = monster.y + Math.sin(windAngle) * windReach + Math.sin(windAngle + Math.PI * 0.5) * tremble;
      aimHint = windAngle - side * 0.35;
      splay = 0.75 + t * 0.25;
      grasp = 0.1; // wide open claws ready to tear
      arm.reachRatio = 0.9 + t * 0.1;
    } else if (monster.state === 'swinging' && isStrikeArm) {
      // Explosive sweeping scythe-like slash across the player!
      const t = clamp(monster.attackTimer / SWING_DURATION, 0, 1);
      // Fast whip acceleration through the strike arc
      const whip = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const sweepOffset = lerp(monster.swingStartAngle, monster.swingEndAngle, whip);
      const worldAng = monster.swingAimAngle + sweepOffset;
      // Arm stretches furthest at the center of the slash arc!
      const arcBoost = Math.sin(t * Math.PI) * 12;
      const reachDist = clamp(monster.swingReach + arcBoost, 102, MONSTER_ARM_MAX_REACH - 6);
      targetX = monster.x + Math.cos(worldAng) * reachDist;
      targetY = monster.y + Math.sin(worldAng) * reachDist;
      aimHint = worldAng + (monster.swingEndAngle > monster.swingStartAngle ? 0.35 : -0.35);
      splay = 1.0;
      grasp = 0.45 + Math.sin(t * Math.PI) * 0.35;
      arm.reachRatio = 1.0;
    } else if (monster.state === 'recover' && isStrikeArm) {
      // Heavy follow-through recoil back to predatory stance
      const t = clamp(monster.attackTimer / RECOVER_DURATION, 0, 1);
      const ease = 1 - Math.pow(1 - t, 2);
      const recAngle = monster.swingAimAngle + lerp(monster.swingEndAngle, side * 0.42, ease);
      const recReach = lerp(MONSTER_ARM_MAX_REACH * 0.9, 78, ease);
      targetX = monster.x + Math.cos(recAngle) * recReach;
      targetY = monster.y + Math.sin(recAngle) * recReach;
      aimHint = lerpAngle(recAngle, toPlayerAngle, ease);
      splay = lerp(0.85, 0.35, ease);
      grasp = lerp(0.65, 0.3, ease);
      arm.reachRatio = lerp(0.95, 0.55, ease);
    } else {
      // Stalking, chasing, or off-hand arm reaching creepily from the darkness
      const reachBlend = monster.armReachingRatio;
      const speedMag = Math.hypot(monster.vx, monster.vy);
      const stride = Math.sin(time * (3.4 + speedMag * 0.025) + (side < 0 ? 0 : Math.PI));
      const creepWave = Math.sin(time * 2.9 + arm.twitchSeed);
      const grabPulse = 0.5 + 0.5 * Math.sin(time * 4.8 + arm.twitchSeed * 1.4);

      // Idle/stalking gangly posture
      const idleAngle = monster.angle + side * (0.64 + stride * 0.16) + creepWave * 0.08;
      const idleReach = 58 + stride * 14 + creepWave * 6;

      // Reaching-toward-player horror posture: long arms stretching out ahead of the body!
      const isPrimaryReach = idx === monster.nextAttackArm;
      const desiredReach = clamp(
        dist - (isPrimaryReach ? 4 : 20),
        86,
        MONSTER_ARM_MAX_REACH * (isPrimaryReach ? 0.99 : 0.88)
      );
      const offHandSwingPull =
        monster.state === 'windup' || monster.state === 'swinging' ? side * 0.42 : 0;
      const lateralFan =
        side * lerp(0.36, 0.16, reachBlend) +
        Math.sin(time * 3.7 + arm.twitchSeed) * 0.11 +
        offHandSwingPull;
      const reachAngle = toPlayerAngle + lateralFan;
      const gropingSurge = Math.sin(time * 4.5 + (isPrimaryReach ? 0 : 2.1)) * 11 * reachBlend;

      const blendedAngle = lerpAngle(idleAngle, reachAngle, reachBlend);
      const blendedReach = clamp(
        lerp(idleReach, desiredReach + gropingSurge, reachBlend),
        40,
        MONSTER_ARM_MAX_REACH
      );

      targetX = monster.x + Math.cos(blendedAngle) * blendedReach;
      targetY = monster.y + Math.sin(blendedAngle) * blendedReach;
      aimHint = lerpAngle(blendedAngle, toPlayerAngle, reachBlend * 0.85);
      splay = lerp(0.25, 0.78, reachBlend) + grabPulse * 0.14;
      grasp = lerp(0.2, 0.65, reachBlend * grabPulse);
      arm.reachRatio = reachBlend;
    }

    solveArmIK(arm, monster, targetX, targetY, aimHint, splay, grasp, time);
  }
}

function checkSeenByFlashlight(monster, map, flashlightInfo) {
  if (!flashlightInfo || !flashlightInfo.on || (flashlightInfo.intensity ?? 1) <= 0.04) {
    return false;
  }
  const ox = flashlightInfo.ox;
  const oy = flashlightInfo.oy;
  const range = flashlightInfo.range || 420;
  const halfAngle = (flashlightInfo.halfAngle || 0.145) + 0.085;
  const beamAngle = flashlightInfo.angle || 0;

  // Test body + both reaching hands so catching a hand in the narrow beam registers immediately
  const testPoints = [
    { x: monster.x, y: monster.y, pad: MONSTER_RADIUS },
    { x: monster.arms[0].hand.x, y: monster.arms[0].hand.y, pad: 12 },
    { x: monster.arms[1].hand.x, y: monster.arms[1].hand.y, pad: 12 },
  ];

  for (let i = 0; i < testPoints.length; i++) {
    const pt = testPoints[i];
    const dx = pt.x - ox;
    const dy = pt.y - oy;
    const d = Math.hypot(dx, dy);
    if (d > range + pt.pad) continue;
    const angDiff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - beamAngle));
    const angularPad = d > 1 ? Math.atan2(pt.pad, d) : Math.PI;
    if (angDiff <= halfAngle + angularPad) {
      if (hasLineOfSight(map, ox, oy, pt.x, pt.y)) {
        return true;
      }
    }
  }
  return false;
}

function checkSwingHit(monster, player, map, arm) {
  const px = player.x;
  const py = player.y;
  const hitRadius = PLAYER_RADIUS + 11;

  // Extend slightly past palm to include the long needle claws
  const clawTipX = arm.hand.x + Math.cos(arm.handAngle) * 14;
  const clawTipY = arm.hand.y + Math.sin(arm.handAngle) * 14;

  const distForearm = distPointToSegment(px, py, arm.elbow.x, arm.elbow.y, arm.hand.x, arm.hand.y);
  const distClaws = distPointToSegment(px, py, arm.hand.x, arm.hand.y, clawTipX, clawTipY);
  const distSweptHand = distPointToSegment(px, py, arm.prevHand.x, arm.prevHand.y, arm.hand.x, arm.hand.y);

  const minDist = Math.min(distForearm, distClaws, distSweptHand);
  if (minDist > hitRadius) return false;

  // Ensure claws cannot kill unfairly through thick solid walls
  return (
    hasLineOfSight(map, monster.x, monster.y, px, py) ||
    hasLineOfSight(map, arm.elbow.x, arm.elbow.y, px, py)
  );
}

/**
 * Create the chasing horror monster state object.
 */
export function createMonster(spawnX, spawnY) {
  const monster = {
    x: spawnX,
    y: spawnY,
    vx: 0,
    vy: 0,
    angle: 0,
    state: 'stalking', // 'stalking' | 'chasing' | 'windup' | 'swinging' | 'recover'
    distanceToPlayer: Infinity,
    seenByLight: false,
    arms: [createArm(-1, spawnX, spawnY), createArm(1, spawnX, spawnY)],
    attackTimer: 0,
    killTriggered: false,
    killArmIndex: 0,
    eyeGlow: 0.35,
    animTime: 0,
    slashTrail: [],

    // Internal AI & animation fields
    pathTimer: 0,
    pathTarget: { x: spawnX, y: spawnY },
    nextAttackArm: 0,
    swingStartAngle: -1.45,
    swingEndAngle: 1.05,
    swingAimAngle: 0,
    swingReach: MONSTER_ARM_MAX_REACH,
    losToPlayer: false,
    lightExposure: 0,
    armReachingRatio: 0,
    darkVisibility: 0,
    twitchTimer: 1.2,
    twitchImpulse: 0,
    twitchDir: 1,
  };

  // Initialize arm joints cleanly around spawn before first update
  updateArmsPose(monster, null, 0, 1);
  return monster;
}

/**
 * Update monster AI, pathfinding, reaching arms, and one-hit slash attack.
 */
export function updateMonster(monster, player, map, dt, flashlightInfo) {
  const stepDt = clamp(dt || 0, 0, 0.1);
  monster.animTime += stepDt;

  const dx = player.x - monster.x;
  const dy = player.y - monster.y;
  const dist = Math.hypot(dx, dy);
  const toPlayerAngle = dist > 1e-4 ? Math.atan2(dy, dx) : monster.angle;

  monster.distanceToPlayer = dist;
  const proximity = clamp((PROXIMITY_FAR - dist) / (PROXIMITY_FAR - PROXIMITY_NEAR), 0, 1);

  const los = hasLineOfSight(map, monster.x, monster.y, player.x, player.y);
  monster.losToPlayer = los;

  const seenByLight = checkSeenByFlashlight(monster, map, flashlightInfo);
  monster.seenByLight = seenByLight;
  monster.lightExposure = lerp(monster.lightExposure, seenByLight ? 1 : 0, clamp(stepDt * 8, 0, 1));

  // Uncanny periodic head/body twitch
  monster.twitchTimer -= stepDt;
  if (monster.twitchTimer <= 0) {
    monster.twitchTimer = 0.65 + ((Math.sin(monster.animTime * 19.3) * 0.5 + 0.5) * 1.6);
    monster.twitchImpulse = 1.0;
    monster.twitchDir = Math.sin(monster.animTime * 37.1) >= 0 ? 1 : -1;
  }
  monster.twitchImpulse = Math.max(0, monster.twitchImpulse - stepDt * 7.5);

  // Decay slash trail points
  for (let i = monster.slashTrail.length - 1; i >= 0; i--) {
    const pt = monster.slashTrail[i];
    pt.age += stepDt;
    pt.alpha = clamp(1 - pt.age / pt.maxAge, 0, 1);
    if (pt.age >= pt.maxAge) {
      monster.slashTrail.splice(i, 1);
    }
  }

  // Smooth visibility in darkness overlay (only clearly emerges when approaching with LOS or around close corner)
  const wantDarkVis =
    monster.killTriggered || monster.state === 'windup' || monster.state === 'swinging'
      ? 1
      : dist < DARK_VISIBLE_DIST
        ? los
          ? 1
          : dist < 155
            ? 0.45
            : 0
        : 0;
  monster.darkVisibility = lerp(monster.darkVisibility, wantDarkVis, clamp(stepDt * 7, 0, 1));

  // Eye glow pulses stronger as it closes in or prepares to strike
  const targetGlow =
    monster.state === 'windup' || monster.state === 'swinging' || monster.killTriggered
      ? 1.0
      : seenByLight
        ? 0.9
        : 0.25 + proximity * 0.65;
  monster.eyeGlow = lerp(monster.eyeGlow, targetGlow, clamp(stepDt * 6, 0, 1));

  // If kill was already triggered, animate dramatic follow-through without re-running chase
  if (monster.killTriggered) {
    monster.attackTimer += stepDt * 0.45;
    monster.vx *= 0.85;
    monster.vy *= 0.85;
    monster.angle = lerpAngle(monster.angle, toPlayerAngle, clamp(stepDt * 12, 0, 1));
    updateArmsPose(monster, player, monster.animTime, stepDt);
    return {
      killedPlayer: true,
      proximity: 1,
      armReaching: true,
      swingStarted: false,
      sawPlayer: true,
    };
  }

  let swingStarted = false;
  let killedPlayer = false;
  const sawPlayer = (los && dist < 460) || seenByLight;

  // State machine & desired velocity
  let desiredSpeed = MONSTER_STALK_SPEED;
  let moveAngle = toPlayerAngle;
  let lookAngle = toPlayerAngle;

  if (monster.state === 'stalking' || monster.state === 'chasing') {
    // Transition between stalking & chasing
    if (monster.state === 'stalking') {
      if ((los && dist < 430) || dist < 230 || seenByLight) {
        monster.state = 'chasing';
      }
    } else if (!los && dist > 500 && !seenByLight) {
      monster.state = 'stalking';
    }

    // Check attack range trigger
    const canStartAttack =
      (dist <= MONSTER_ATTACK_RANGE && los) ||
      dist <= MONSTER_RADIUS + PLAYER_RADIUS + 28;

    if (canStartAttack) {
      monster.state = 'windup';
      monster.attackTimer = 0;
      monster.killArmIndex = monster.nextAttackArm;
      monster.swingAimAngle = toPlayerAngle;
      const side = monster.arms[monster.killArmIndex].side;
      // Wide, unmistakable windup -> brutal cross-body scythe slash
      monster.swingStartAngle = side * 1.48;
      monster.swingEndAngle = -side * 1.08;
      monster.swingReach = clamp(dist + 18, MONSTER_ATTACK_RANGE + 8, MONSTER_ARM_MAX_REACH - 10);
    } else {
      // Pathfind smoothly around walls
      if (los && dist < 320) {
        monster.pathTarget.x = player.x;
        monster.pathTarget.y = player.y;
        monster.pathTimer = 0.08;
      } else {
        monster.pathTimer -= stepDt;
        const distToWaypoint = Math.hypot(
          monster.pathTarget.x - monster.x,
          monster.pathTarget.y - monster.y
        );
        if (monster.pathTimer <= 0 || distToWaypoint < 18) {
          const wp = getNextPathTarget(map, monster.x, monster.y, player.x, player.y);
          if (wp && Number.isFinite(wp.x) && Number.isFinite(wp.y)) {
            monster.pathTarget.x = wp.x;
            monster.pathTarget.y = wp.y;
          } else {
            monster.pathTarget.x = player.x;
            monster.pathTarget.y = player.y;
          }
          monster.pathTimer = 0.16;
        }
      }

      const wdx = monster.pathTarget.x - monster.x;
      const wdy = monster.pathTarget.y - monster.y;
      moveAngle = Math.hypot(wdx, wdy) > 1 ? Math.atan2(wdy, wdx) : toPlayerAngle;
      lookAngle = los && dist < 340 ? toPlayerAngle : moveAngle;

      if (monster.state === 'chasing') {
        // Slightly faster in darkness; slight unsettling flinch when beam hits directly
        desiredSpeed = seenByLight ? MONSTER_CHASE_SPEED * 0.94 : MONSTER_CHASE_SPEED;
      } else {
        // Relentless stalking; tiny catchup when far away so dread never fades
        desiredSpeed = dist > 580 ? MONSTER_STALK_SPEED + 14 : MONSTER_STALK_SPEED;
      }
    }
  }

  if (monster.state === 'windup') {
    monster.attackTimer += stepDt;
    const t = clamp(monster.attackTimer / WINDUP_DURATION, 0, 1);

    // Track player slightly during early windup so player must truly juke/sprint
    if (t < 0.58) {
      monster.swingAimAngle = lerpAngle(monster.swingAimAngle, toPlayerAngle, clamp(stepDt * 8.5, 0, 1));
    }

    const side = monster.arms[monster.killArmIndex].side;
    moveAngle = monster.swingAimAngle;
    // Slight torso twist back into the windup
    lookAngle = monster.swingAimAngle + side * 0.28 * t;
    desiredSpeed = MONSTER_CHASE_SPEED * 0.24;

    if (monster.attackTimer >= WINDUP_DURATION) {
      monster.state = 'swinging';
      monster.attackTimer = 0;
      monster.slashTrail = [];
      monster.swingReach = clamp(dist + 16, MONSTER_ATTACK_RANGE + 6, MONSTER_ARM_MAX_REACH - 10);
      swingStarted = true;
    }
  } else if (monster.state === 'swinging') {
    monster.attackTimer += stepDt;
    const t = clamp(monster.attackTimer / SWING_DURATION, 0, 1);

    moveAngle = monster.swingAimAngle;
    const side = monster.arms[monster.killArmIndex].side;
    lookAngle = monster.swingAimAngle + lerp(side * 0.26, -side * 0.34, t);
    // Explosive forward lunge during first half of slash
    desiredSpeed = MONSTER_CHASE_SPEED * (t < 0.45 ? 0.55 : 0.18);

    if (monster.attackTimer >= SWING_DURATION) {
      monster.state = 'recover';
      monster.attackTimer = 0;
      monster.nextAttackArm = 1 - monster.killArmIndex;
    }
  } else if (monster.state === 'recover') {
    monster.attackTimer += stepDt;
    moveAngle = toPlayerAngle;
    lookAngle = toPlayerAngle;
    desiredSpeed = MONSTER_CHASE_SPEED * 0.26;

    if (monster.attackTimer >= RECOVER_DURATION) {
      monster.state = los || dist < 380 ? 'chasing' : 'stalking';
      monster.attackTimer = 0;
    }
  }

  // Apply smooth velocity & wall-sliding collision
  const targetVx = Math.cos(moveAngle) * desiredSpeed;
  const targetVy = Math.sin(moveAngle) * desiredSpeed;
  const accel = monster.state === 'swinging' ? 18 : 10;
  monster.vx = lerp(monster.vx, targetVx, clamp(stepDt * accel, 0, 1));
  monster.vy = lerp(monster.vy, targetVy, clamp(stepDt * accel, 0, 1));

  const prevX = monster.x;
  const prevY = monster.y;
  const resolved = resolveCircleCollision(
    map,
    monster.x + monster.vx * stepDt,
    monster.y + monster.vy * stepDt,
    MONSTER_RADIUS
  );
  monster.x = resolved.x;
  monster.y = resolved.y;

  // If stuck against a corner during navigation, force quick repath
  if (resolved.collided && (monster.state === 'stalking' || monster.state === 'chasing')) {
    const moved = Math.hypot(monster.x - prevX, monster.y - prevY);
    if (moved < desiredSpeed * stepDt * 0.25) {
      monster.pathTimer = 0;
    }
  }

  // Smoothly turn body toward lookAngle
  const turnSpeed = monster.state === 'swinging' ? 16 : 9;
  monster.angle = lerpAngle(monster.angle, lookAngle, clamp(stepDt * turnSpeed, 0, 1));

  // Update articulated arm IK & fingers
  updateArmsPose(monster, player, monster.animTime, stepDt);

  // Record sweeping slash trail & perform lethal hit detection during swinging
  if (monster.state === 'swinging') {
    const strikeArm = monster.arms[monster.killArmIndex];
    const t = clamp(monster.attackTimer / SWING_DURATION, 0, 1);

    const clawTipX = strikeArm.hand.x + Math.cos(strikeArm.handAngle) * 22;
    const clawTipY = strikeArm.hand.y + Math.sin(strikeArm.handAngle) * 22;
    const midX = lerp(strikeArm.elbow.x, strikeArm.hand.x, 0.65);
    const midY = lerp(strikeArm.elbow.y, strikeArm.hand.y, 0.65);

    monster.slashTrail.push({
      x: clawTipX,
      y: clawTipY,
      handX: strikeArm.hand.x,
      handY: strikeArm.hand.y,
      midX,
      midY,
      age: 0,
      maxAge: SLASH_TRAIL_MAX_AGE,
      alpha: 1,
      armIndex: monster.killArmIndex,
    });
    if (monster.slashTrail.length > 18) {
      monster.slashTrail.shift();
    }

    if (t >= 0.12 && t <= 0.90) {
      if (checkSwingHit(monster, player, map, strikeArm)) {
        monster.killTriggered = true;
        killedPlayer = true;
      }
    }
  }

  // Direct body overlap also results in an instant lethal grab/slash
  const postDist = Math.hypot(player.x - monster.x, player.y - monster.y);
  monster.distanceToPlayer = postDist;
  if (!killedPlayer && postDist <= MONSTER_RADIUS + PLAYER_RADIUS + 2) {
    monster.killTriggered = true;
    killedPlayer = true;
    monster.state = 'swinging';
    monster.attackTimer = SWING_DURATION * 0.55;
    swingStarted = true;
  }

  const armReaching =
    monster.armReachingRatio > 0.22 ||
    monster.state === 'windup' ||
    monster.state === 'swinging';

  return {
    killedPlayer,
    proximity: killedPlayer ? 1 : proximity,
    armReaching,
    swingStarted,
    sawPlayer,
  };
}

/**
 * Render the creature's hunched dark organic torso, spine/ribs silhouette,
 * gaunt twitching head, and eerie dim eyes in world coordinates (under darkness mask).
 */
export function renderMonsterBody(ctx, monster, time) {
  const t = typeof time === 'number' ? time : monster.animTime;
  const speed = Math.hypot(monster.vx, monster.vy);
  const breathe = Math.sin(t * 3.2) * 1.1;
  const strideSway = Math.sin(t * (3.6 + speed * 0.02)) * (speed > 10 ? 0.08 : 0.02);
  const twitchRot = monster.twitchImpulse * monster.twitchDir * 0.22;

  ctx.save();
  ctx.translate(monster.x, monster.y);

  // Ground void shadow pool beneath creature
  const auraGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, 34 + breathe * 2);
  auraGrad.addColorStop(0, 'rgba(3, 2, 5, 0.85)');
  auraGrad.addColorStop(0.55, 'rgba(6, 4, 10, 0.45)');
  auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 34 + breathe * 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(monster.angle + strideSway);

  // Tattered shadowy tendrils trailing behind the hunched torso
  for (let i = -2; i <= 2; i++) {
    const wave = Math.sin(t * 5.2 + i * 1.45) * 4.5;
    const len = 18 + (2 - Math.abs(i)) * 5;
    ctx.strokeStyle = 'rgba(12, 10, 16, 0.72)';
    ctx.lineWidth = 3.2 - Math.abs(i) * 0.45;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, i * 4.2);
    ctx.quadraticCurveTo(-len * 0.6, i * 6.5 + wave * 0.6, -len, i * 5.5 + wave);
    ctx.stroke();
  }

  // Hunched gaunt torso (broad bony shoulders tapering to narrow hunched back)
  const torsoGrad = ctx.createRadialGradient(4, 0, 2, -2, 0, 22);
  torsoGrad.addColorStop(0, '#27202a');
  torsoGrad.addColorStop(0.55, '#141018');
  torsoGrad.addColorStop(1, '#08060a');

  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.bezierCurveTo(10, -14 - breathe * 0.5, 1, -20, -9, -14);
  ctx.bezierCurveTo(-18, -9, -20, 0, -18, 0);
  ctx.bezierCurveTo(-20, 0, -18, 9, -9, 14);
  ctx.bezierCurveTo(1, 20, 10, 14 + breathe * 0.5, 12, 0);
  ctx.closePath();
  ctx.fill();

  // Dark outline rim around torso
  ctx.strokeStyle = 'rgba(155, 142, 138, 0.24)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Protruding pale-ashen spine vertebrae & gaunt rib ridges
  ctx.strokeStyle = 'rgba(168, 158, 150, 0.26)';
  ctx.lineWidth = 1.3;
  for (let i = 0; i < 4; i++) {
    const rx = -1 - i * 4.1;
    const rw = 9.5 - i * 1.4;
    ctx.beginPath();
    ctx.moveTo(rx + 1.5, -rw);
    ctx.quadraticCurveTo(rx - 2, 0, rx + 1.5, rw);
    ctx.stroke();

    // Vertebra knot
    ctx.fillStyle = 'rgba(182, 172, 164, 0.34)';
    ctx.beginPath();
    ctx.ellipse(rx - 0.8, 0, 1.8, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Protruding shoulder blade knobs
  ctx.fillStyle = 'rgba(140, 130, 126, 0.28)';
  ctx.beginPath();
  ctx.ellipse(2, -13, 4.2, 2.5, -0.35, 0, Math.PI * 2);
  ctx.ellipse(2, 13, 4.2, 2.5, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Gaunt, twitching pale-corpse head thrust slightly forward
  ctx.save();
  ctx.translate(10, 0);
  ctx.rotate(twitchRot + Math.sin(t * 2.1) * 0.07);

  const headGrad = ctx.createRadialGradient(2, 0, 1, 0, 0, 12);
  headGrad.addColorStop(0, '#5a5358');
  headGrad.addColorStop(0.55, '#2b252c');
  headGrad.addColorStop(1, '#100c12');

  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(1.5, 0, 10.5, 7.6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(190, 180, 174, 0.32)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Hollow sunken eye sockets
  ctx.fillStyle = '#050307';
  ctx.beginPath();
  ctx.ellipse(5.5, -3.1, 2.6, 1.7, -0.2, 0, Math.PI * 2);
  ctx.ellipse(5.5, 3.1, 2.6, 1.7, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Haunting dim eye glints
  const glow = clamp(monster.eyeGlow, 0.15, 1);
  const eyeColor =
    monster.state === 'windup' || monster.state === 'swinging' || monster.killTriggered
      ? `rgba(255, 110, 95, ${0.75 + glow * 0.25})`
      : `rgba(235, 224, 200, ${0.45 + glow * 0.5})`;

  ctx.fillStyle = eyeColor;
  ctx.beginPath();
  ctx.arc(6.2, -3.1, 1.25, 0, Math.PI * 2);
  ctx.arc(6.2, 3.1, 1.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function drawDetailedArmUnderLight(ctx, arm, time, isStriking) {
  const { shoulder, elbow, hand, fingers, side } = arm;

  // Compute subtle curved midpoints for sinewy organic look
  const upMidX = (shoulder.x + elbow.x) * 0.5 - (elbow.y - shoulder.y) * 0.06 * side;
  const upMidY = (shoulder.y + elbow.y) * 0.5 + (elbow.x - shoulder.x) * 0.06 * side;

  const foreMidX = (elbow.x + hand.x) * 0.5 + (hand.y - elbow.y) * 0.05 * side;
  const foreMidY = (elbow.y + hand.y) * 0.5 - (hand.x - elbow.x) * 0.05 * side;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Soft floor shadow under limb
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(shoulder.x + 2, shoulder.y + 3);
  ctx.quadraticCurveTo(upMidX + 2, upMidY + 3, elbow.x + 2, elbow.y + 3);
  ctx.quadraticCurveTo(foreMidX + 2, foreMidY + 3, hand.x + 2, hand.y + 3);
  ctx.stroke();

  // Upper arm — dark sinewy flesh
  ctx.strokeStyle = '#17121b';
  ctx.lineWidth = 8.2;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y);
  ctx.quadraticCurveTo(upMidX, upMidY, elbow.x, elbow.y);
  ctx.stroke();

  // Upper arm pale bone/tendon ridge
  ctx.strokeStyle = 'rgba(162, 152, 146, 0.30)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y);
  ctx.quadraticCurveTo(upMidX, upMidY, elbow.x, elbow.y);
  ctx.stroke();

  // Crooked bony elbow joint with spur
  ctx.fillStyle = '#1f1924';
  ctx.beginPath();
  ctx.arc(elbow.x, elbow.y, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180, 170, 162, 0.36)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Long gaunt forearm — dark core
  ctx.strokeStyle = '#1a141e';
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.moveTo(elbow.x, elbow.y);
  ctx.quadraticCurveTo(foreMidX, foreMidY, hand.x, hand.y);
  ctx.stroke();

  // Secondary parallel sinew strand along forearm
  const fdx = hand.x - elbow.x;
  const fdy = hand.y - elbow.y;
  const flen = Math.hypot(fdx, fdy) || 1;
  const fPerpX = (-fdy / flen) * 2.2 * side;
  const fPerpY = (fdx / flen) * 2.2 * side;

  ctx.strokeStyle = 'rgba(175, 165, 158, 0.34)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(elbow.x + fPerpX, elbow.y + fPerpY);
  ctx.quadraticCurveTo(foreMidX + fPerpX * 1.1, foreMidY + fPerpY * 1.1, hand.x + fPerpX * 0.5, hand.y + fPerpY * 0.5);
  ctx.stroke();

  // Gaunt wrist & skeletal palm
  ctx.save();
  ctx.translate(hand.x, hand.y);
  ctx.rotate(arm.handAngle);

  ctx.fillStyle = '#251e28';
  ctx.beginPath();
  ctx.moveTo(-4, -3.5);
  ctx.lineTo(7, -6.5);
  ctx.lineTo(10, 0);
  ctx.lineTo(7, 6.5);
  ctx.lineTo(-4, 3.5);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(195, 185, 176, 0.42)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Bony knuckle dots
  ctx.fillStyle = 'rgba(205, 195, 184, 0.55)';
  for (let k = -1.5; k <= 1.5; k += 1) {
    ctx.beginPath();
    ctx.arc(7.2, k * 3.1, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 5 Spidery articulated clawed fingers
  for (let i = 0; i < fingers.length; i++) {
    const f = fingers[i];
    const spec = FINGER_SPECS[i];

    // Proximal bone segment
    ctx.strokeStyle = '#2b232d';
    ctx.lineWidth = spec.width + 0.6;
    ctx.beginPath();
    ctx.moveTo(f.base.x, f.base.y);
    ctx.lineTo(f.mid.x, f.mid.y);
    ctx.stroke();

    // Pale bone highlight on knuckle segment
    ctx.strokeStyle = 'rgba(196, 186, 178, 0.45)';
    ctx.lineWidth = spec.width * 0.55;
    ctx.beginPath();
    ctx.moveTo(f.base.x, f.base.y);
    ctx.lineTo(f.mid.x, f.mid.y);
    ctx.stroke();

    // Knuckle joint dot
    ctx.fillStyle = 'rgba(210, 200, 190, 0.5)';
    ctx.beginPath();
    ctx.arc(f.mid.x, f.mid.y, 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Razor claw tip segment (pale ivory/blood-tinted when striking)
    ctx.strokeStyle = isStriking ? '#f0c4bc' : '#d2c8be';
    ctx.lineWidth = Math.max(1.1, spec.width * 0.72);
    ctx.beginPath();
    ctx.moveTo(f.mid.x, f.mid.y);
    ctx.lineTo(f.tip.x, f.tip.y);
    ctx.stroke();
  }
}

function drawArmEmergingFromDarkness(ctx, arm, approachAlpha, isStriking, isWindup, time) {
  if (approachAlpha <= 0.015) return;

  const { shoulder, elbow, hand, fingers, side } = arm;
  const foreMidX = (elbow.x + hand.x) * 0.5 + (hand.y - elbow.y) * 0.05 * side;
  const foreMidY = (elbow.y + hand.y) * 0.5 - (hand.x - elbow.x) * 0.05 * side;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Gradient from pitch-void shoulder (invisible) -> creeping elbow -> pale-rimmed hand emerging from darkness!
  const limbShadowGrad = ctx.createLinearGradient(shoulder.x, shoulder.y, hand.x, hand.y);
  limbShadowGrad.addColorStop(0.0, 'rgba(6, 5, 10, 0)');
  limbShadowGrad.addColorStop(0.32, `rgba(14, 12, 20, ${0.35 * approachAlpha})`);
  limbShadowGrad.addColorStop(0.70, `rgba(28, 24, 34, ${0.72 * approachAlpha})`);
  limbShadowGrad.addColorStop(1.0, `rgba(42, 36, 46, ${0.90 * approachAlpha})`);

  // Creeping dark void aura around reaching forearm & hand so it visibly looms out of the black
  ctx.strokeStyle = limbShadowGrad;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y);
  ctx.lineTo(elbow.x, elbow.y);
  ctx.quadraticCurveTo(foreMidX, foreMidY, hand.x, hand.y);
  ctx.stroke();

  // Eerie cold moonlit/ashen bone rim light along forearm -> wrist (stronger toward hand!)
  const rimGrad = ctx.createLinearGradient(shoulder.x, shoulder.y, hand.x, hand.y);
  rimGrad.addColorStop(0.0, 'rgba(180, 175, 170, 0)');
  rimGrad.addColorStop(0.36, `rgba(170, 165, 175, ${0.14 * approachAlpha})`);
  rimGrad.addColorStop(0.72, `rgba(206, 198, 194, ${0.46 * approachAlpha})`);
  rimGrad.addColorStop(
    1.0,
    isStriking
      ? `rgba(255, 158, 148, ${0.88 * approachAlpha})`
      : isWindup
        ? `rgba(245, 182, 168, ${0.76 * approachAlpha})`
        : `rgba(222, 214, 208, ${0.68 * approachAlpha})`
  );

  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y);
  ctx.lineTo(elbow.x, elbow.y);
  ctx.quadraticCurveTo(foreMidX, foreMidY, hand.x, hand.y);
  ctx.stroke();

  // Faint secondary bone tendon highlight on forearm
  const fdx = hand.x - elbow.x;
  const fdy = hand.y - elbow.y;
  const flen = Math.hypot(fdx, fdy) || 1;
  const px = (-fdy / flen) * 2.5 * side;
  const py = (fdx / flen) * 2.5 * side;

  ctx.strokeStyle = `rgba(195, 188, 185, ${0.30 * approachAlpha})`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(elbow.x + px, elbow.y + py);
  ctx.quadraticCurveTo(foreMidX + px, foreMidY + py, hand.x + px * 0.5, hand.y + py * 0.5);
  ctx.stroke();

  // Subtle eerie halo right around the grasping hand emerging from the pitch black
  const handGlowRadius = isStriking ? 34 : isWindup ? 28 : 22;
  const handGlow = ctx.createRadialGradient(hand.x, hand.y, 2, hand.x, hand.y, handGlowRadius);
  if (isStriking || isWindup) {
    handGlow.addColorStop(0, `rgba(220, 48, 52, ${0.34 * approachAlpha})`);
    handGlow.addColorStop(0.55, `rgba(120, 22, 32, ${0.14 * approachAlpha})`);
    handGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    handGlow.addColorStop(0, `rgba(185, 180, 195, ${0.18 * approachAlpha})`);
    handGlow.addColorStop(0.6, `rgba(90, 88, 108, ${0.07 * approachAlpha})`);
    handGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  ctx.fillStyle = handGlow;
  ctx.beginPath();
  ctx.arc(hand.x, hand.y, handGlowRadius, 0, Math.PI * 2);
  ctx.fill();

  // Shadowed skeletal palm with pale ghostly outline
  ctx.save();
  ctx.translate(hand.x, hand.y);
  ctx.rotate(arm.handAngle);

  ctx.fillStyle = `rgba(22, 18, 28, ${0.92 * approachAlpha})`;
  ctx.beginPath();
  ctx.moveTo(-4, -3.5);
  ctx.lineTo(7, -6.5);
  ctx.lineTo(10, 0);
  ctx.lineTo(7, 6.5);
  ctx.lineTo(-4, 3.5);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isStriking
    ? `rgba(255, 140, 130, ${0.85 * approachAlpha})`
    : `rgba(215, 208, 200, ${0.62 * approachAlpha})`;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.restore();

  // Spidery fingers & sharp gleaming claws reaching out of darkness
  for (let i = 0; i < fingers.length; i++) {
    const f = fingers[i];
    const spec = FINGER_SPECS[i];

    // Dark finger silhouette
    ctx.strokeStyle = `rgba(24, 19, 30, ${0.9 * approachAlpha})`;
    ctx.lineWidth = spec.width + 1.2;
    ctx.beginPath();
    ctx.moveTo(f.base.x, f.base.y);
    ctx.lineTo(f.mid.x, f.mid.y);
    ctx.lineTo(f.tip.x, f.tip.y);
    ctx.stroke();

    // Pale eerie finger bone rim
    ctx.strokeStyle = `rgba(212, 204, 198, ${0.68 * approachAlpha})`;
    ctx.lineWidth = Math.max(1.1, spec.width * 0.65);
    ctx.beginPath();
    ctx.moveTo(f.base.x, f.base.y);
    ctx.lineTo(f.mid.x, f.mid.y);
    ctx.stroke();

    // Gleaming lethal claw tips (sharp pale-ivory / crimson-hot during windup & slash)
    ctx.strokeStyle = isStriking
      ? `rgba(255, 220, 212, ${0.98 * approachAlpha})`
      : isWindup
        ? `rgba(255, 162, 150, ${0.92 * approachAlpha})`
        : `rgba(238, 232, 224, ${0.88 * approachAlpha})`;
    ctx.lineWidth = Math.max(1.2, spec.width * 0.78);
    ctx.beginPath();
    ctx.moveTo(f.mid.x, f.mid.y);
    ctx.lineTo(f.tip.x, f.tip.y);
    ctx.stroke();

    // Subtle windup claw-tip danger glint
    if (isWindup) {
      const pulse = 0.55 + 0.45 * Math.sin(time * 28 + i * 1.2);
      ctx.fillStyle = `rgba(255, 80, 75, ${0.65 * pulse * approachAlpha})`;
      ctx.beginPath();
      ctx.arc(f.tip.x, f.tip.y, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSlashArc(ctx, monster, inDarknessOverlay) {
  const trail = monster.slashTrail;
  if (!trail || trail.length < 2) return;

  const boost = inDarknessOverlay ? 1.0 : 0.55;
  const killBoost = monster.killTriggered ? 1.35 : 1.0;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Wide crimson-shadow slash ribbon connecting swept claw tips & mid-forearm
  for (let i = 1; i < trail.length; i++) {
    const p0 = trail[i - 1];
    const p1 = trail[i];
    const frac = i / trail.length;
    const alpha = clamp(p1.alpha * frac * boost * killBoost, 0, 1);
    if (alpha <= 0.02) continue;

    // Outer crimson motion blur swath
    ctx.strokeStyle = `rgba(215, 24, 38, ${alpha * 0.52})`;
    ctx.lineWidth = 4 + frac * 15;
    ctx.beginPath();
    ctx.moveTo(p0.handX, p0.handY);
    ctx.lineTo(p1.handX, p1.handY);
    ctx.stroke();

    // Outer claw rake streak (bright pale crimson/ivory)
    ctx.strokeStyle = `rgba(255, 92, 88, ${alpha * 0.85})`;
    ctx.lineWidth = 1.6 + frac * 4.2;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();

    // Razor-sharp inner white-bone claw streak
    ctx.strokeStyle = `rgba(255, 236, 230, ${alpha * 0.92})`;
    ctx.lineWidth = 0.9 + frac * 2.1;
    ctx.beginPath();
    ctx.moveTo(lerp(p0.handX, p0.x, 0.72), lerp(p0.handY, p0.y, 0.72));
    ctx.lineTo(lerp(p1.handX, p1.x, 0.72), lerp(p1.handY, p1.y, 0.72));
    ctx.stroke();

    // Inner secondary claw streak
    ctx.strokeStyle = `rgba(255, 195, 185, ${alpha * 0.65})`;
    ctx.lineWidth = 0.8 + frac * 1.5;
    ctx.beginPath();
    ctx.moveTo(lerp(p0.midX, p0.handX, 0.75), lerp(p0.midY, p0.handY, 0.75));
    ctx.lineTo(lerp(p1.midX, p1.handX, 0.75), lerp(p1.midY, p1.handY, 0.75));
    ctx.stroke();
  }

  ctx.restore();
}

function drawDarknessEyes(ctx, monster, approachAlpha, time) {
  if (approachAlpha <= 0.05) return;

  const twitchRot = monster.twitchImpulse * monster.twitchDir * 0.22;
  const headAngle = monster.angle + twitchRot + Math.sin(time * 2.1) * 0.07;

  const headX = monster.x + Math.cos(monster.angle) * 10;
  const headY = monster.y + Math.sin(monster.angle) * 10;

  const cosH = Math.cos(headAngle);
  const sinH = Math.sin(headAngle);
  const perpX = -sinH;
  const perpY = cosH;

  const eyeAlpha = clamp(approachAlpha * (0.35 + monster.eyeGlow * 0.65), 0, 0.95);
  const isAngry =
    monster.state === 'windup' || monster.state === 'swinging' || monster.killTriggered;

  const eyes = [
    { x: headX + cosH * 6.2 - perpX * 3.1, y: headY + sinH * 6.2 - perpY * 3.1 },
    { x: headX + cosH * 6.2 + perpX * 3.1, y: headY + sinH * 6.2 + perpY * 3.1 },
  ];

  for (let i = 0; i < 2; i++) {
    const e = eyes[i];
    const r = isAngry ? 7.5 : 5.2;
    const g = ctx.createRadialGradient(e.x, e.y, 0.5, e.x, e.y, r);
    if (isAngry) {
      g.addColorStop(0, `rgba(255, 225, 215, ${eyeAlpha})`);
      g.addColorStop(0.35, `rgba(235, 55, 52, ${eyeAlpha * 0.78})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      g.addColorStop(0, `rgba(245, 236, 215, ${eyeAlpha * 0.9})`);
      g.addColorStop(0.4, `rgba(195, 165, 130, ${eyeAlpha * 0.35})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    }

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
    ctx.fill();

    // Pinprick glowing pupil
    ctx.fillStyle = isAngry
      ? `rgba(255, 240, 235, ${eyeAlpha})`
      : `rgba(255, 248, 230, ${eyeAlpha * 0.85})`;
    ctx.beginPath();
    ctx.arc(e.x, e.y, isAngry ? 1.45 : 1.15, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Render the monster's long articulated skeletal arms & clawed hands.
 * - inDarknessOverlay === false: detailed dark limbs, sinew, knuckles & claws under the light layer.
 * - inDarknessOverlay === true: eerie hands & forearms emerging out of the pitch darkness +
 *   haunting eye glints + vivid motion-blur slash arc during windup/swinging!
 */
export function renderMonsterArmsAndHands(ctx, monster, player, time, inDarknessOverlay) {
  if (!monster || !monster.arms) return;

  const t = typeof time === 'number' ? time : monster.animTime;
  const dist =
    player && Number.isFinite(player.x) && Number.isFinite(player.y)
      ? Math.hypot(player.x - monster.x, player.y - monster.y)
      : monster.distanceToPlayer;

  ctx.save();

  if (!inDarknessOverlay) {
    // Pass 1: Detailed horror limbs under darkness mask (illuminated by flashlight)
    drawSlashArc(ctx, monster, false);
    for (let i = 0; i < monster.arms.length; i++) {
      const isStriking =
        i === monster.killArmIndex &&
        (monster.state === 'swinging' || monster.state === 'windup' || monster.killTriggered);
      drawDetailedArmUnderLight(ctx, monster.arms[i], t, isStriking);
    }
  } else {
    // Pass 2: On top of darkness — hands creeping out of pitch black + eyes + vivid slash arc
    const isAttacking =
      monster.state === 'windup' ||
      monster.state === 'swinging' ||
      monster.state === 'recover' ||
      monster.killTriggered;

    const rawApproach = isAttacking
      ? 1.0
      : clamp((DARK_VISIBLE_DIST - dist) / (DARK_VISIBLE_DIST - 115), 0, 0.94);

    // Respect wall occlusion smoothly (darkVisibility is 1 when LOS or attacking, fades behind solid walls)
    const visFactor = isAttacking ? 1.0 : Math.max(monster.darkVisibility, dist < 135 ? 0.55 : 0);
    const approachAlpha = rawApproach * visFactor;

    if (approachAlpha > 0.02) {
      drawDarknessEyes(ctx, monster, approachAlpha * 0.85, t);
      for (let i = 0; i < monster.arms.length; i++) {
        const isStrikeArm = i === monster.killArmIndex;
        const isWindup = isStrikeArm && monster.state === 'windup';
        const isStriking = isStrikeArm && (monster.state === 'swinging' || monster.killTriggered);
        // Emphasize the striking/reaching arm even more in the darkness
        const armAlpha = isStriking || isWindup ? 1.0 : approachAlpha;
        drawArmEmergingFromDarkness(ctx, monster.arms[i], armAlpha, isStriking, isWindup, t);
      }
    }

    // Vivid crimson/pale slash smear on top of darkness so fatal swing is unmistakable
    drawSlashArc(ctx, monster, true);
  }

  ctx.restore();
}
