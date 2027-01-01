// Mega Survivor — 3D Dropped Boss Chests & Joyful Chest Opening Sequence
import * as THREE from 'three';

const PICKUP_RADIUS = 2.1;
const PICKUP_RADIUS_SQ = PICKUP_RADIUS * PICKUP_RADIUS;
const PICKUP_VERTICAL_TOLERANCE = 2.6;
const ARENA_CLAMP = 56.5;
const FIRST_MAP_CHEST_DELAY = 10.0;
const MAP_CHEST_INTERVAL = 45.0;
const MAX_ACTIVE_WORLD_CHESTS = 2;
const ANTICIPATION_DURATION_MS = 1250;
const TRIPLE_CHANCE = 0.35;
const CHEST_HEAL_BONUS = 30;

const SLOT_SPIN_POOL = [
  { icon: '🐺', name: 'Kurt Pençesi', color: '#f97316' },
  { icon: '🦴', name: 'Dönen Kemik Bıçaklar', color: '#e2e8f0' },
  { icon: '🔥', name: 'Ateş Topu', color: '#ef4444' },
  { icon: '⚡', name: 'Yıldırım Çağrısı', color: '#38bdf8' },
  { icon: '🟣', name: 'Karanlık Aura', color: '#c084fc' },
  { icon: '🪓', name: 'Bumerang Balta', color: '#f59e0b' },
  { icon: '💨', name: 'Kurt Hızı', color: '#34d399' },
  { icon: '🧲', name: 'Mıknatıs Tılsımı', color: '#60a5fa' },
  { icon: '💪', name: 'Vahşi Güç', color: '#fb7185' },
  { icon: '⏱️', name: 'Hızlı Refleks', color: '#fbbf24' },
  { icon: '🌀', name: 'Geniş Etki', color: '#a78bfa' },
  { icon: '🛡️', name: 'Demir Post', color: '#94a3b8' }
];

const CONFETTI_COLORS = [
  '#fde047',
  '#f59e0b',
  '#34d399',
  '#38bdf8',
  '#fb7185',
  '#c084fc',
  '#ffffff',
  '#fb923c'
];

function injectTwinkleStyles() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById('ms-chest-twinkle-style')) return;

  const style = document.createElement('style');
  style.id = 'ms-chest-twinkle-style';
  style.textContent = `
    @keyframes msChestStarTwinkle {
      0%, 100% {
        opacity: 0.45;
        transform: translate(calc(-50% + var(--sx, 0px)), calc(-50% + var(--sy, 0px))) scale(0.8) rotate(0deg);
      }
      50% {
        opacity: 1;
        transform: translate(calc(-50% + var(--sx, 0px)), calc(-50% + var(--sy, 0px) - 8px)) scale(1.22) rotate(24deg);
      }
    }
    .ms-twinkle-star {
      position: absolute;
      left: 50%;
      top: 46%;
      pointer-events: none;
      line-height: 1;
      font-weight: 900;
      text-shadow: 0 0 10px currentColor;
      animation: msChestStarTwinkle var(--sdur, 1.6s) ease-in-out var(--sdelay, 0s) infinite;
    }
    .reward-lvl.is-new {
      background: linear-gradient(90deg, #059669, #10b981);
      border-color: #a7f3d0;
      color: #022c22;
    }
    .reward-lvl.is-heal {
      background: rgba(244, 63, 94, 0.25);
      border-color: #fb7185;
      color: #ffe4e6;
    }
  `;
  document.head.appendChild(style);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolveModalRefs(modalEls) {
  const isEl = typeof HTMLElement !== 'undefined' && modalEls instanceof HTMLElement;
  const bag = isEl ? { modal: modalEls } : (modalEls || {});
  const root =
    bag.modal ||
    bag.root ||
    bag.overlay ||
    bag.container ||
    (typeof document !== 'undefined' ? document.getElementById('chestModal') : null);

  const q = (selectors) => {
    if (!root || typeof root.querySelector !== 'function') return null;
    for (const sel of selectors) {
      const found = root.querySelector(sel);
      if (found) return found;
    }
    return null;
  };

  return {
    root,
    sunburst: bag.sunburst || bag.rays || q(['#chestSunburst', '.chest-sunburst', '.chest-rays']),
    confetti: bag.confetti || bag.particles || q(['#chestConfetti', '.chest-confetti']),
    badge: bag.badge || q(['#chestBadge', '.chest-tier-badge']),
    header: bag.header || bag.title || q(['#chestHeader', '#chestTitle', '.chest-title', 'h2']),
    visual: bag.visual || bag.chestEl || bag.chestVisual || q(['#chestVisual', '.chest-visual']),
    spinner: bag.spinner || bag.slot || q(['#chestSpinner', '.chest-spinner']),
    spinnerIcon: bag.spinnerIcon || q(['#chestSpinnerIcon', '.spinner-icon']),
    spinnerName: bag.spinnerName || q(['#chestSpinnerName', '.spinner-name']),
    rewards: bag.rewards || bag.rewardsList || q(['#chestRewards', '.chest-rewards']),
    bonusNote: bag.bonusNote || bag.subtitle || bag.healNote || q(['#chestBonusNote', '.chest-bonus-note']),
    skipHint: bag.skipHint || bag.hint || q(['#chestSkipHint', '.chest-skip-hint']),
    continueBtn: bag.continueBtn || bag.btnContinue || q(['#chestContinueBtn', '.chest-continue-btn', 'button'])
  };
}

function getOwnedLevel(weaponSystem, kind, id) {
  if (!weaponSystem || !id) return 0;
  const list = kind === 'weapon' ? weaponSystem.weapons : weaponSystem.passives;
  if (!Array.isArray(list)) return 0;
  const entry = list.find((item) => item && item.id === id);
  return entry && typeof entry.level === 'number' ? entry.level : 0;
}

function applyPlayerHeal(player, amount) {
  if (!player || amount <= 0) return;
  if (typeof player.heal === 'function') {
    player.heal(amount);
  } else if (typeof player.hp === 'number') {
    const cap = typeof player.maxHp === 'number' ? player.maxHp : 100;
    player.hp = Math.min(cap, player.hp + amount);
  }
}

export function createChestSystem(scene, audio) {
  const chests = [];
  let nextChestId = 1;
  let activeSession = null;
  let mapChestTimer = 0;
  let nextMapChestAt = FIRST_MAP_CHEST_DELAY;
  let lastHighGroundIdx = -1;

  // Shared PS1/PS2 flat-shaded geometries & materials (allocated ONCE!)
  const shadowGeo = new THREE.CircleGeometry(1.18, 12);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x05090a,
    transparent: true,
    opacity: 0.48,
    depthWrite: false
  });

  const ringGeo = new THREE.RingGeometry(0.95, 1.35, 12);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffd54f,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const outerBeamGeo = new THREE.CylinderGeometry(0.32, 0.78, 26, 8, 1, true);
  const outerBeamMat = new THREE.MeshBasicMaterial({
    color: 0xffca28,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const innerBeamGeo = new THREE.CylinderGeometry(0.11, 0.28, 24, 6, 1, true);
  const innerBeamMat = new THREE.MeshBasicMaterial({
    color: 0xfff59d,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const starGeo = new THREE.OctahedronGeometry(0.2, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffe566 });

  const woodBaseGeo = new THREE.BoxGeometry(1.36, 0.68, 0.92);
  const woodLidGeo = new THREE.BoxGeometry(1.42, 0.3, 0.96);
  const woodCrownGeo = new THREE.BoxGeometry(1.32, 0.16, 0.72);
  const goldRimGeo = new THREE.BoxGeometry(1.46, 0.12, 1.02);
  const goldStrapGeo = new THREE.BoxGeometry(0.16, 1.12, 1.04);
  const goldLockGeo = new THREE.BoxGeometry(0.28, 0.34, 0.14);
  const jewelGeo = new THREE.BoxGeometry(0.12, 0.14, 0.06);

  const woodBaseMat = new THREE.MeshLambertMaterial({
    color: 0x7c3f16,
    flatShading: true
  });
  const woodLidMat = new THREE.MeshLambertMaterial({
    color: 0xa2531c,
    flatShading: true
  });
  const goldMat = new THREE.MeshLambertMaterial({
    color: 0xffc824,
    emissive: 0x7c4d00,
    emissiveIntensity: 0.52,
    flatShading: true
  });
  const jewelMat = new THREE.MeshBasicMaterial({ color: 0xfff59d });

  function buildChestMesh() {
    const group = new THREE.Group();

    // Ground blob shadow
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    group.add(shadow);

    // Rotating golden floor aura ring
    const starRing = new THREE.Mesh(ringGeo, ringMat);
    starRing.rotation.x = -Math.PI / 2;
    starRing.position.y = 0.06;
    group.add(starRing);

    // Warm golden vertical beacon beam
    const beacon = new THREE.Mesh(outerBeamGeo, outerBeamMat);
    beacon.position.y = 13.0;
    group.add(beacon);

    const innerBeacon = new THREE.Mesh(innerBeamGeo, innerBeamMat);
    innerBeacon.position.y = 12.0;
    group.add(innerBeacon);

    // Orbiting low-poly golden star ring
    const orbitStars = new THREE.Group();
    orbitStars.position.y = 0.88;
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      const star = new THREE.Mesh(starGeo, starMat);
      star.position.set(Math.cos(ang) * 1.25, i % 2 === 0 ? 0.14 : -0.1, Math.sin(ang) * 1.25);
      orbitStars.add(star);
    }
    group.add(orbitStars);

    // Gleaming flat-shaded low-poly golden-trimmed Treasure Chest
    const chestVisual = new THREE.Group();
    chestVisual.position.y = 0.44;

    const base = new THREE.Mesh(woodBaseGeo, woodBaseMat);
    base.position.y = 0.0;
    chestVisual.add(base);

    const lid = new THREE.Mesh(woodLidGeo, woodLidMat);
    lid.position.y = 0.49;
    chestVisual.add(lid);

    const crown = new THREE.Mesh(woodCrownGeo, woodLidMat);
    crown.position.y = 0.7;
    chestVisual.add(crown);

    const rim = new THREE.Mesh(goldRimGeo, goldMat);
    rim.position.y = 0.34;
    chestVisual.add(rim);

    const strapL = new THREE.Mesh(goldStrapGeo, goldMat);
    strapL.position.set(-0.42, 0.22, 0);
    chestVisual.add(strapL);

    const strapR = new THREE.Mesh(goldStrapGeo, goldMat);
    strapR.position.set(0.42, 0.22, 0);
    chestVisual.add(strapR);

    const lock = new THREE.Mesh(goldLockGeo, goldMat);
    lock.position.set(0, 0.32, 0.5);
    chestVisual.add(lock);

    const jewel = new THREE.Mesh(jewelGeo, jewelMat);
    jewel.position.set(0, 0.32, 0.58);
    chestVisual.add(jewel);

    group.add(chestVisual);

    return { group, chestVisual, beacon, innerBeacon, starRing, orbitStars };
  }

  function getGroundY(world, x, z) {
    if (world && typeof world.getGroundHeight === 'function') {
      const h = world.getGroundHeight(x, z);
      if (Number.isFinite(h)) return h;
    }
    return 0;
  }

  function hasNearbyChest(x, z, minDist = 4.5) {
    const minSq = minDist * minDist;
    for (let i = 0; i < chests.length; i++) {
      const dx = chests[i].x - x;
      const dz = chests[i].z - z;
      if (dx * dx + dz * dz < minSq) return true;
    }
    return false;
  }

  function pickMapChestLocation(world, player) {
    const spots =
      world && typeof world.getHighGroundSpots === 'function'
        ? world.getHighGroundSpots()
        : null;

    if (Array.isArray(spots) && spots.length > 0) {
      const validIndices = [];
      for (let i = 0; i < spots.length; i++) {
        const s = spots[i];
        if (!s || !Number.isFinite(s.x) || !Number.isFinite(s.z)) continue;
        if (!hasNearbyChest(s.x, s.z, 4.5)) {
          validIndices.push(i);
        }
      }

      let pool = validIndices.length > 0 ? validIndices : spots.map((_, i) => i);
      if (pool.length > 1 && lastHighGroundIdx >= 0) {
        const filtered = pool.filter((idx) => idx !== lastHighGroundIdx);
        if (filtered.length > 0) pool = filtered;
      }
      if (pool.length > 1 && player) {
        const away = pool.filter((idx) => {
          const s = spots[idx];
          const dx = s.x - player.x;
          const dz = s.z - player.z;
          return dx * dx + dz * dz > 36;
        });
        if (away.length > 0) pool = away;
      }

      const chosenIdx = pool[Math.floor(Math.random() * pool.length)];
      lastHighGroundIdx = chosenIdx;
      const spot = spots[chosenIdx];
      return { x: spot.x, z: spot.z };
    }

    // Fallback: open forest position outside immediate center
    for (let attempt = 0; attempt < 10; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 18 + Math.random() * 18;
      const x = Math.max(-ARENA_CLAMP, Math.min(ARENA_CLAMP, Math.cos(ang) * dist));
      const z = Math.max(-ARENA_CLAMP, Math.min(ARENA_CLAMP, Math.sin(ang) * dist));
      if (!hasNearbyChest(x, z, 6)) {
        return { x, z };
      }
    }
    return { x: 24, z: -24 };
  }

  function spawnChest(x, z, world = null) {
    const cx = Math.max(-ARENA_CLAMP, Math.min(ARENA_CLAMP, Number(x) || 0));
    const cz = Math.max(-ARENA_CLAMP, Math.min(ARENA_CLAMP, Number(z) || 0));
    const groundY = getGroundY(world, cx, cz);
    const parts = buildChestMesh();
    parts.group.position.set(cx, groundY, cz);
    if (scene) {
      scene.add(parts.group);
    }

    const chest = {
      id: nextChestId++,
      x: cx,
      y: groundY,
      z: cz,
      spawnAge: 0,
      phaseOffset: Math.random() * Math.PI * 2,
      ...parts
    };
    chests.push(chest);
    return chest;
  }

  function spawnMapChestNow(world = null, callbacks = null) {
    const loc = pickMapChestLocation(world, null);
    const chest = spawnChest(loc.x, loc.z, world);
    callbacks?.onWorldChestSpawn?.(chest);
    return chest;
  }

  function update(dt, time, player, world = null, callbacks = null) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.1);
    const t = typeof time === 'number' ? time : 0;

    // Periodic World-Spawning Map Chests (first at ~10s, then every ~45s while active < 2)
    mapChestTimer += safeDt;
    if (mapChestTimer >= nextMapChestAt) {
      if (chests.length < MAX_ACTIVE_WORLD_CHESTS) {
        const loc = pickMapChestLocation(world, player);
        const spawned = spawnChest(loc.x, loc.z, world);
        callbacks?.onWorldChestSpawn?.(spawned);
        nextMapChestAt = mapChestTimer + MAP_CHEST_INTERVAL;
      } else {
        nextMapChestAt = mapChestTimer + 5.0;
      }
    }

    let collectedChest = null;
    let nearestChest = null;
    let nearestDistSq = Infinity;

    for (let i = chests.length - 1; i >= 0; i--) {
      const c = chests[i];
      c.spawnAge += safeDt;

      // Celebratory drop-bounce on spawn, then joyful hover & spin
      const popT = Math.min(1, c.spawnAge / 0.45);
      const bounceY = popT < 1 ? Math.sin(popT * Math.PI) * 1.65 : 0;
      const hoverY = 0.48 + Math.sin(t * 3.4 + c.phaseOffset) * 0.16 + bounceY;

      c.chestVisual.position.y = hoverY;
      c.chestVisual.rotation.y += safeDt * 1.15;
      c.chestVisual.rotation.z = Math.sin(t * 4.4 + c.phaseOffset) * 0.065;

      // Rotating star ring & orbiting stars
      c.starRing.rotation.z += safeDt * 1.85;
      const ringPulse = 0.94 + Math.sin(t * 4.2 + c.phaseOffset) * 0.1;
      c.starRing.scale.set(ringPulse, ringPulse, 1);

      c.orbitStars.rotation.y -= safeDt * 2.3;
      c.orbitStars.position.y = hoverY + 0.35;
      for (let s = 0; s < c.orbitStars.children.length; s++) {
        c.orbitStars.children[s].rotation.y += safeDt * 4.5;
        c.orbitStars.children[s].rotation.x += safeDt * 2.8;
      }

      // Beacon shimmer
      const beamScale = 0.9 + Math.sin(t * 5.2 + c.phaseOffset) * 0.14;
      c.beacon.scale.set(beamScale, 1, beamScale);
      const innerScale = 0.88 + Math.cos(t * 6.4) * 0.16;
      c.innerBeacon.scale.set(innerScale, 1, innerScale);

      if (player) {
        const dx = c.x - player.x;
        const dz = c.z - player.z;
        const distSq = dx * dx + dz * dz;
        const dy = Math.abs((player.y || 0) - (c.y || 0));

        if (!collectedChest && distSq <= PICKUP_RADIUS_SQ && dy <= PICKUP_VERTICAL_TOLERANCE) {
          collectedChest = { id: c.id, x: c.x, y: c.y, z: c.z };
          if (scene) {
            scene.remove(c.group);
          }
          chests.splice(i, 1);
          continue;
        }

        if (distSq < nearestDistSq) {
          nearestDistSq = distSq;
          nearestChest = { x: c.x, y: c.y, z: c.z, dist: Math.sqrt(distSq) };
        }
      }
    }

    return { collectedChest, nearestChest };
  }

  function cleanupActiveSession(hideModal = false) {
    if (!activeSession) return;
    const s = activeSession;
    activeSession = null;

    if (s.spinInterval) clearInterval(s.spinInterval);
    if (s.revealTimeout) clearTimeout(s.revealTimeout);

    if (typeof window !== 'undefined' && s.onKeyDown) {
      window.removeEventListener('keydown', s.onKeyDown);
    }
    if (s.refs && s.refs.root && s.onBackdropClick) {
      s.refs.root.removeEventListener('click', s.onBackdropClick);
    }
    if (s.refs && s.refs.continueBtn && s.onContinueClick) {
      s.refs.continueBtn.removeEventListener('click', s.onContinueClick);
    }
    if (hideModal && s.refs && s.refs.root) {
      s.refs.root.classList.add('hidden');
      s.refs.root.classList.remove('revealed', 'super-chest', 'is-anticipation', 'is-revealed', 'is-triple');
      s.refs.root.setAttribute('aria-hidden', 'true');
    }
  }

  function spawnConfettiBurst(container, isTriple) {
    if (!container || typeof document === 'undefined') return;
    container.innerHTML = '';

    const pieceCount = isTriple ? 58 : 38;
    const frag = document.createDocumentFragment();

    for (let i = 0; i < pieceCount; i++) {
      const el = document.createElement('span');
      const isStar = i % 4 === 0;
      el.className = isStar ? 'confetti-piece star' : 'confetti-piece';

      const angle = (Math.PI * 2 * i) / pieceCount + (Math.random() - 0.5) * 0.24;
      const dist = (isTriple ? 170 : 140) + Math.random() * 240;
      const tx = Math.cos(angle) * dist;
      const ty = Math.sin(angle) * dist - 45;
      const rot = (Math.random() > 0.5 ? 1 : -1) * (240 + Math.random() * 440);
      const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];

      if (isStar) {
        el.textContent = i % 8 === 0 ? '★' : '✦';
        el.style.color = color;
        el.style.fontSize = `${14 + Math.floor(Math.random() * 10)}px`;
        el.style.textShadow = `0 0 10px ${color}`;
      } else {
        el.style.width = `${7 + Math.floor(Math.random() * 6)}px`;
        el.style.height = `${11 + Math.floor(Math.random() * 7)}px`;
        el.style.backgroundColor = color;
      }

      el.style.setProperty('--tx', `${tx.toFixed(1)}px`);
      el.style.setProperty('--ty', `${ty.toFixed(1)}px`);
      el.style.setProperty('--rot', `${rot.toFixed(0)}deg`);
      el.style.setProperty('--dur', `${(1.8 + Math.random() * 1.2).toFixed(2)}s`);
      el.style.setProperty('--delay', `${(Math.random() * 0.24).toFixed(2)}s`);
      frag.appendChild(el);
    }

    // Persistent twinkling celebration stars & confetti ribbons framing the open chest
    const twinkleCount = isTriple ? 22 : 14;
    for (let i = 0; i < twinkleCount; i++) {
      const st = document.createElement('span');
      st.className = 'ms-twinkle-star';
      const ang = (Math.PI * 2 * i) / twinkleCount;
      const rx = 185 + (i % 3) * 95 + Math.random() * 40;
      const ry = 105 + (i % 2) * 85 + Math.random() * 35;
      const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      st.textContent = i % 3 === 0 ? '★' : i % 3 === 1 ? '✦' : '◆';
      st.style.color = color;
      st.style.fontSize = `${12 + (i % 3) * 4}px`;
      st.style.setProperty('--sx', `${(Math.cos(ang) * rx).toFixed(1)}px`);
      st.style.setProperty('--sy', `${(Math.sin(ang) * ry - 12).toFixed(1)}px`);
      st.style.setProperty('--sdur', `${(1.3 + (i % 4) * 0.35).toFixed(2)}s`);
      st.style.setProperty('--sdelay', `${(i * 0.09).toFixed(2)}s`);
      frag.appendChild(st);
    }

    container.appendChild(frag);
  }

  function rollChestRewards(weaponSystem, player) {
    const rolledTriple = Math.random() < TRIPLE_CHANCE;
    const count = rolledTriple ? 3 : 1;
    const rewards = [];
    let extraHeal = 0;

    for (let i = 0; i < count; i++) {
      const pick =
        weaponSystem && typeof weaponSystem.getRandomOwnedUpgrade === 'function'
          ? weaponSystem.getRandomOwnedUpgrade()
          : null;

      if (pick && (pick.kind === 'weapon' || pick.kind === 'passive') && pick.id) {
        const beforeLv =
          typeof pick.currentLevel === 'number'
            ? pick.currentLevel
            : getOwnedLevel(weaponSystem, pick.kind, pick.id);

        if (!pick.alreadyApplied && typeof weaponSystem.applyUpgrade === 'function') {
          weaponSystem.applyUpgrade(pick.kind, pick.id);
        }

        const afterLv =
          typeof pick.nextLevel === 'number'
            ? pick.nextLevel
            : Math.max(beforeLv + 1, getOwnedLevel(weaponSystem, pick.kind, pick.id));

        rewards.push({
          kind: pick.kind,
          id: pick.id,
          name: pick.name || pick.id,
          icon: pick.icon || (pick.kind === 'weapon' ? '⚔️' : '✨'),
          color: pick.color || '#fbbf24',
          currentLevel: beforeLv,
          nextLevel: afterLv,
          isNew: Boolean(pick.isNew || beforeLv === 0),
          desc: pick.desc || 'Seviye yükseltildi!'
        });
      } else {
        const bonusAmt = pick && typeof pick.healAmount === 'number' ? pick.healAmount : 25;
        extraHeal += bonusAmt;
        applyPlayerHeal(player, bonusAmt);
        rewards.push({
          kind: 'heal',
          id: 'max_bonus_heal',
          name: (pick && pick.name) || 'Altın Kurt İksiri',
          icon: (pick && pick.icon) || '🧪',
          color: (pick && pick.color) || '#fb7185',
          currentLevel: null,
          nextLevel: null,
          isNew: false,
          healAmount: bonusAmt,
          desc: (pick && pick.desc) || `Tüm ekipman MAX! Ekstra +${bonusAmt} Can yenilendi.`
        });
      }
    }

    // Guaranteed +30 HP Boss Chest heal bonus
    applyPlayerHeal(player, CHEST_HEAL_BONUS);

    return {
      rewards,
      isTriple: rewards.length === 3,
      totalHeal: CHEST_HEAL_BONUS + extraHeal
    };
  }

  function renderRewardCards(container, rewards) {
    if (!container) return;
    container.innerHTML = '';

    rewards.forEach((r, idx) => {
      const card = document.createElement('div');
      card.className = 'chest-reward-card';
      card.style.setProperty('--reward-color', r.color || '#fbbf24');
      card.style.animationDelay = `${idx * 110}ms`;

      let badgeHtml;
      if (r.kind === 'heal') {
        badgeHtml = `<div class="reward-lvl is-heal">+${r.healAmount || 25} CAN</div>`;
      } else if (r.isNew || r.currentLevel === 0) {
        badgeHtml = `<div class="reward-lvl is-new">YENİ • Lv.${r.nextLevel || 1}</div>`;
      } else {
        badgeHtml = `<div class="reward-lvl">Lv.${r.currentLevel} → Lv.${r.nextLevel}</div>`;
      }

      card.innerHTML =
        `<div class="reward-icon">${escapeHtml(r.icon)}</div>` +
        badgeHtml +
        `<div class="reward-name">${escapeHtml(r.name)}</div>` +
        `<div class="reward-desc">${escapeHtml(r.desc)}</div>`;

      container.appendChild(card);
    });
  }

  function openChestModal(modalEls, weaponSystem, player, onComplete) {
    cleanupActiveSession(false);
    injectTwinkleStyles();

    const { rewards, isTriple, totalHeal } = rollChestRewards(weaponSystem, player);
    const refs = resolveModalRefs(modalEls);

    // Node-safe / headless fallback if DOM modal is missing
    if (!refs.root || typeof document === 'undefined') {
      audio?.playChestReveal?.(isTriple);
      onComplete?.({ rewards, isTriple, healAmount: totalHeal });
      return { skipAnimation() {}, rewards, isTriple };
    }

    const spinPool = [...SLOT_SPIN_POOL];
    rewards.forEach((r) => {
      spinPool.push({ icon: r.icon, name: r.name, color: r.color });
    });

    // Reset modal to joyful anticipation buildup phase
    refs.root.classList.remove('hidden', 'revealed', 'super-chest', 'is-revealed', 'is-triple');
    refs.root.classList.add('is-anticipation');
    refs.root.setAttribute('aria-hidden', 'false');

    if (refs.badge) {
      refs.badge.textContent = 'BOSS HAZİNESİ';
    }
    if (refs.header) {
      refs.header.textContent = '🎁 HAZİNE SANDIĞI AÇILIYOR...';
    }
    if (refs.visual) {
      refs.visual.classList.remove('state-open', 'is-open', 'opened');
      refs.visual.classList.add('state-shaking');
    }
    if (refs.confetti) {
      refs.confetti.innerHTML = '';
    }
    if (refs.rewards) {
      refs.rewards.innerHTML = '';
      refs.rewards.classList.add('hidden');
    }
    if (refs.bonusNote) {
      refs.bonusNote.classList.add('hidden');
    }
    if (refs.spinner) {
      refs.spinner.classList.remove('hidden');
    }
    if (refs.skipHint) {
      refs.skipHint.classList.remove('hidden');
    }
    if (refs.continueBtn) {
      refs.continueBtn.classList.add('hidden');
      refs.continueBtn.disabled = true;
    }

    // Play exciting ~1.3s rising retro arpeggio buildup
    audio?.playChestAnticipation?.();

    const session = {
      phase: 'anticipation',
      refs,
      rewards,
      isTriple,
      totalHeal,
      spinIdx: Math.floor(Math.random() * spinPool.length),
      spinInterval: null,
      revealTimeout: null,
      onKeyDown: null,
      onBackdropClick: null,
      onContinueClick: null,
      revealNow: null,
      finishNow: null
    };
    activeSession = session;

    function updateSlotDisplay() {
      const item = spinPool[session.spinIdx % spinPool.length];
      session.spinIdx += 1;
      if (refs.spinnerIcon && refs.spinnerName) {
        refs.spinnerIcon.textContent = item.icon;
        refs.spinnerName.textContent = item.name;
        if (refs.spinner) {
          refs.spinner.style.borderColor = item.color || '#fbbf24';
        }
      } else if (refs.spinner) {
        refs.spinner.textContent = `${item.icon} ${item.name}`;
      }
    }

    updateSlotDisplay();
    session.spinInterval = setInterval(updateSlotDisplay, 68);

    session.finishNow = () => {
      if (!activeSession || activeSession !== session) return;
      cleanupActiveSession(true);
      audio?.playClick?.();
      onComplete?.({ rewards, isTriple, healAmount: totalHeal });
    };

    session.revealNow = () => {
      if (!activeSession || activeSession !== session || session.phase === 'revealed') return;
      session.phase = 'revealed';

      if (session.spinInterval) {
        clearInterval(session.spinInterval);
        session.spinInterval = null;
      }
      if (session.revealTimeout) {
        clearTimeout(session.revealTimeout);
        session.revealTimeout = null;
      }

      refs.root.classList.remove('is-anticipation');
      refs.root.classList.add('revealed', 'is-revealed');
      if (isTriple) {
        refs.root.classList.add('super-chest', 'is-triple');
      }

      if (refs.visual) {
        refs.visual.classList.remove('state-shaking');
        refs.visual.classList.add('state-open');
      }
      if (refs.spinner) {
        refs.spinner.classList.add('hidden');
      }
      if (refs.skipHint) {
        refs.skipHint.classList.add('hidden');
      }

      if (refs.badge) {
        refs.badge.textContent = isTriple ? '✨ ŞANSLI x3 SÜPER SANDIK! ✨' : 'BOSS HAZİNESİ';
      }
      if (refs.header) {
        refs.header.textContent = isTriple ? '🎉 SÜPER SANDIK x3! 🎉' : '🎁 HAZİNE AÇILDI!';
      }

      // Celebratory fanfare + radial confetti & twinkling stars!
      audio?.playChestReveal?.(isTriple);
      spawnConfettiBurst(refs.confetti, isTriple);

      if (refs.rewards) {
        renderRewardCards(refs.rewards, rewards);
        refs.rewards.classList.remove('hidden');
      }

      if (refs.bonusNote) {
        refs.bonusNote.textContent = `🧪 Bonus: +${totalHeal} Can Yenilendi!`;
        refs.bonusNote.classList.remove('hidden');
      }

      if (refs.continueBtn) {
        refs.continueBtn.classList.remove('hidden');
        refs.continueBtn.disabled = false;
        try {
          refs.continueBtn.focus({ preventScroll: true });
        } catch (_err) {
          // Ignore focus failures
        }
      }
    };

    session.onContinueClick = (ev) => {
      if (ev) ev.stopPropagation();
      if (session.phase === 'anticipation') {
        session.revealNow();
        return;
      }
      session.finishNow();
    };

    session.onBackdropClick = (ev) => {
      if (session.phase === 'anticipation') {
        if (ev) ev.stopPropagation();
        session.revealNow();
      }
    };

    session.onKeyDown = (ev) => {
      if (!activeSession || activeSession !== session) return;
      if (ev.code === 'Escape' && session.phase === 'revealed') {
        ev.preventDefault();
        session.finishNow();
      }
    };

    if (refs.continueBtn) {
      refs.continueBtn.addEventListener('click', session.onContinueClick);
    }
    refs.root.addEventListener('click', session.onBackdropClick);
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', session.onKeyDown);
    }

    session.revealTimeout = setTimeout(() => {
      session.revealNow();
    }, ANTICIPATION_DURATION_MS);

    return {
      skipAnimation() {
        if (activeSession === session) {
          session.revealNow();
        }
      },
      rewards,
      isTriple
    };
  }

  function skipAnimation() {
    if (activeSession && activeSession.phase === 'anticipation' && activeSession.revealNow) {
      activeSession.revealNow();
    }
  }

  function reset() {
    cleanupActiveSession(true);
    mapChestTimer = 0;
    nextMapChestAt = FIRST_MAP_CHEST_DELAY;
    lastHighGroundIdx = -1;
    for (let i = chests.length - 1; i >= 0; i--) {
      if (scene && chests[i].group) {
        scene.remove(chests[i].group);
      }
    }
    chests.length = 0;
  }

  return {
    chests,
    spawnChest,
    spawnMapChestNow,
    update,
    openChestModal,
    skipAnimation,
    isOpen() {
      return activeSession !== null;
    },
    reset
  };
}
