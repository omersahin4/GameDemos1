function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let compressor = null;
  let whiteNoiseBuffer = null;
  let brownNoiseBuffer = null;

  // Continuous ambient / tension nodes
  let droneOsc1 = null;
  let droneOsc2 = null;
  let droneFilter = null;
  let droneGain = null;
  let droneLfo = null;
  let droneLfoGain = null;

  let windSource = null;
  let windFilter = null;
  let windGain = null;

  // Reaching arm metallic whisper/scrape nodes
  let reachNoise = null;
  let reachFilter = null;
  let reachOsc1 = null;
  let reachOsc2 = null;
  let reachGain = null;

  let muted = false;
  let unlocked = false;
  let unavailable = false;

  // Procedural timers & edge detection
  let heartbeatTimer = 0.2;
  let stepTimer = 0.12;
  let stepSide = 0;
  let crackleTimer = 0.4;
  let wasArmReaching = false;
  let scrapeCooldown = 0;

  function createNoiseBuffers(audioCtx) {
    const sampleRate = audioCtx.sampleRate;
    const length = sampleRate * 2;

    const white = audioCtx.createBuffer(1, length, sampleRate);
    const wData = white.getChannelData(0);
    for (let i = 0; i < length; i++) {
      wData[i] = Math.random() * 2 - 1;
    }

    const brown = audioCtx.createBuffer(1, length, sampleRate);
    const bData = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const r = Math.random() * 2 - 1;
      last = (last + 0.03 * r) / 1.03;
      bData[i] = clamp(last * 3.4, -1, 1);
    }

    whiteNoiseBuffer = white;
    brownNoiseBuffer = brown;
  }

  function initGraph() {
    if (ctx || unavailable) return Boolean(ctx);
    const AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx) {
      unavailable = true;
      return false;
    }

    try {
      ctx = new AudioCtx();
      createNoiseBuffers(ctx);

      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.18;

      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.85;

      masterGain.connect(compressor);
      compressor.connect(ctx.destination);

      // 1. Deep dark ambient horror drone
      droneFilter = ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.value = 135;
      droneFilter.Q.value = 2.4;

      droneGain = ctx.createGain();
      droneGain.gain.value = 0.0001;

      droneOsc1 = ctx.createOscillator();
      droneOsc1.type = 'sine';
      droneOsc1.frequency.value = 39;

      droneOsc2 = ctx.createOscillator();
      droneOsc2.type = 'triangle';
      droneOsc2.frequency.value = 58.6;

      droneLfo = ctx.createOscillator();
      droneLfo.type = 'sine';
      droneLfo.frequency.value = 0.09;
      droneLfoGain = ctx.createGain();
      droneLfoGain.gain.value = 42;
      droneLfo.connect(droneLfoGain);
      droneLfoGain.connect(droneFilter.frequency);

      droneOsc1.connect(droneFilter);
      droneOsc2.connect(droneFilter);
      droneFilter.connect(droneGain);
      droneGain.connect(masterGain);

      droneOsc1.start();
      droneOsc2.start();
      droneLfo.start();

      // 2. Eerie hollow facility air/wind hiss
      windSource = ctx.createBufferSource();
      windSource.buffer = brownNoiseBuffer;
      windSource.loop = true;

      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 290;
      windFilter.Q.value = 3.2;

      windGain = ctx.createGain();
      windGain.gain.value = 0.0001;

      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(masterGain);
      windSource.start();

      // 3. Eerie metallic scrape / whisper swell when monster arm reaches out
      reachGain = ctx.createGain();
      reachGain.gain.value = 0.0001;

      reachNoise = ctx.createBufferSource();
      reachNoise.buffer = whiteNoiseBuffer;
      reachNoise.loop = true;

      reachFilter = ctx.createBiquadFilter();
      reachFilter.type = 'bandpass';
      reachFilter.frequency.value = 2150;
      reachFilter.Q.value = 7.5;

      const reachToneFilter = ctx.createBiquadFilter();
      reachToneFilter.type = 'highpass';
      reachToneFilter.frequency.value = 420;

      const reachOscGain = ctx.createGain();
      reachOscGain.gain.value = 0.16;

      reachOsc1 = ctx.createOscillator();
      reachOsc1.type = 'sawtooth';
      reachOsc1.frequency.value = 618;

      reachOsc2 = ctx.createOscillator();
      reachOsc2.type = 'sine';
      reachOsc2.frequency.value = 657;

      reachNoise.connect(reachFilter);
      reachFilter.connect(reachGain);

      reachOsc1.connect(reachOscGain);
      reachOsc2.connect(reachOscGain);
      reachOscGain.connect(reachToneFilter);
      reachToneFilter.connect(reachGain);

      reachGain.connect(masterGain);

      reachNoise.start();
      reachOsc1.start();
      reachOsc2.start();

      return true;
    } catch {
      unavailable = true;
      ctx = null;
      return false;
    }
  }

  function isReady() {
    return Boolean(ctx && !unavailable && ctx.state === 'running');
  }

  function playHeartbeat(proximity) {
    if (!isReady()) return;
    const now = ctx.currentTime;
    const vol = clamp(Math.pow(proximity, 1.25) * 0.62, 0.04, 0.65);

    const scheduleThump = (offset, startFreq, endFreq, gainMul) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const lp = ctx.createBiquadFilter();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + offset + 0.12);

      lp.type = 'lowpass';
      lp.frequency.value = 140;

      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(vol * gainMul, now + offset + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.16);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(masterGain);

      osc.start(now + offset);
      osc.stop(now + offset + 0.18);
    };

    const dubDelay = 0.175 - proximity * 0.045;
    scheduleThump(0, 82, 34, 1.0);
    scheduleThump(dubDelay, 66, 29, 0.72);
  }

  function playFootstep(sprinting) {
    if (!isReady() || !whiteNoiseBuffer) return;
    const now = ctx.currentTime;
    stepSide = 1 - stepSide;
    const pitchJitter = (stepSide === 0 ? 0.96 : 1.05) * (0.94 + Math.random() * 0.12);

    // Concrete grit scuff
    const noise = ctx.createBufferSource();
    noise.buffer = whiteNoiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = (sprinting ? 1320 : 980) * pitchJitter;
    bp.Q.value = 2.1;

    const nGain = ctx.createGain();
    const peak = sprinting ? 0.13 : 0.068;
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(peak, now + 0.009);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + (sprinting ? 0.068 : 0.052));

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(masterGain);
    noise.start(now, Math.random() * 1.4, 0.09);

    // Low heel thud
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime((sprinting ? 128 : 102) * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.055);

    oGain.gain.setValueAtTime(0.0001, now);
    oGain.gain.linearRampToValueAtTime(sprinting ? 0.12 : 0.055, now + 0.007);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

    osc.connect(oGain);
    oGain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  function playBatteryCrackle() {
    if (!isReady() || !whiteNoiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = whiteNoiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3200 + Math.random() * 1800;

    const gain = ctx.createGain();
    const dur = 0.018 + Math.random() * 0.025;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045 + Math.random() * 0.035, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(masterGain);
    src.start(now, Math.random() * 1.6, dur + 0.01);
  }

  function playArmScrapeTransient() {
    if (!isReady() || !whiteNoiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = whiteNoiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, now);
    bp.frequency.exponentialRampToValueAtTime(3400, now + 0.24);
    bp.Q.value = 9.5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(masterGain);
    src.start(now, Math.random(), 0.34);
  }

  function unlock() {
    if (unavailable) return;
    if (!initGraph()) return;
    unlocked = true;
    try {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore resume errors in restricted contexts
    }
  }

  function setMuted(flag) {
    muted = Boolean(flag);
    if (ctx && masterGain) {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, now, 0.025);
    }
  }

  function isMuted() {
    return muted;
  }

  function update(dt, params = {}) {
    if (!unlocked || !isReady()) return;
    const safeDt = clamp(dt || 0, 0, 0.1);
    const now = ctx.currentTime;

    const playing = Boolean(params.playing);
    const moving = Boolean(params.moving);
    const sprinting = Boolean(params.sprinting);
    const proximity = clamp(params.proximity || 0, 0, 1);
    const armReaching = Boolean(params.armReaching);
    const flashlightLow = Boolean(params.flashlightLow);
    const flashlightOn = Boolean(params.flashlightOn);

    // 1. Dark ambient drone + corridor wind modulation
    const targetDrone = playing ? 0.11 + proximity * 0.1 : 0.032;
    const targetWind = playing ? 0.03 + proximity * 0.05 : 0.015;
    droneGain.gain.setTargetAtTime(targetDrone, now, 0.18);
    windGain.gain.setTargetAtTime(targetWind, now, 0.22);
    droneOsc1.frequency.setTargetAtTime(39 - proximity * 4.5, now, 0.25);
    windFilter.frequency.setTargetAtTime(260 + proximity * 240, now, 0.25);

    // 2. Eerie metallic scrape / whisper swell when long arms reach out
    const targetReach = playing && armReaching ? 0.085 + proximity * 0.075 : 0.0001;
    reachGain.gain.setTargetAtTime(targetReach, now, armReaching ? 0.12 : 0.22);
    if (playing && armReaching) {
      reachFilter.frequency.setTargetAtTime(1900 + Math.sin(now * 6.5) * 480 + proximity * 500, now, 0.08);
    }

    scrapeCooldown = Math.max(0, scrapeCooldown - safeDt);
    if (playing && armReaching && !wasArmReaching && scrapeCooldown <= 0) {
      playArmScrapeTransient();
      scrapeCooldown = 1.6;
    }
    wasArmReaching = playing && armReaching;

    if (!playing) return;

    // 3. Dynamic heartbeat scaling with monster proximity
    if (proximity > 0.06) {
      heartbeatTimer -= safeDt;
      if (heartbeatTimer <= 0) {
        playHeartbeat(proximity);
        heartbeatTimer = clamp(1.08 - proximity * 0.72, 0.35, 1.08);
      }
    } else {
      heartbeatTimer = 0.18;
    }

    // 4. Crisp footsteps when moving / sprinting
    if (moving) {
      stepTimer -= safeDt;
      if (stepTimer <= 0) {
        playFootstep(sprinting);
        stepTimer = sprinting ? 0.265 : 0.44;
      }
    } else {
      stepTimer = 0.08;
    }

    // 5. Low-battery static crackle
    if (flashlightOn && flashlightLow) {
      crackleTimer -= safeDt;
      if (crackleTimer <= 0) {
        playBatteryCrackle();
        crackleTimer = 0.25 + Math.random() * 0.95;
      }
    } else {
      crackleTimer = 0.35;
    }
  }

  function playFlashlightClick() {
    if (!isReady() || !whiteNoiseBuffer) return;
    const now = ctx.currentTime;

    const clickBurst = (offset, freq, dur, amp) => {
      const src = ctx.createBufferSource();
      src.buffer = whiteNoiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq;
      bp.Q.value = 3.2;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(amp, now + offset + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(masterGain);
      src.start(now + offset, Math.random(), dur + 0.01);
    };

    clickBurst(0, 2900, 0.015, 0.28);
    clickBurst(0.026, 1350, 0.022, 0.18);
  }

  function playPickup() {
    if (!isReady()) return;
    const now = ctx.currentTime;

    // Metallic contact snap
    playFlashlightClick();

    // Crisp ascending electronic battery charge chime
    const notes = [440, 587.33, 880];
    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 2 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.015, t0 + 0.16);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.14 - idx * 0.02, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  }

  function playMonsterSwing() {
    if (!isReady() || !whiteNoiseBuffer) return;
    const now = ctx.currentTime;

    // Violent air-whip whoosh
    const src = ctx.createBufferSource();
    src.buffer = whiteNoiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(320, now);
    bp.frequency.exponentialRampToValueAtTime(1950, now + 0.11);
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.29);
    bp.Q.value = 1.9;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.46, now + 0.055);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(masterGain);
    src.start(now, Math.random() * 0.6, 0.35);

    // Raspy creature snarl/claw shriek
    const osc = ctx.createOscillator();
    const oscFilter = ctx.createBiquadFilter();
    const oGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(510, now);
    osc.frequency.exponentialRampToValueAtTime(215, now + 0.24);

    oscFilter.type = 'bandpass';
    oscFilter.frequency.value = 980;
    oscFilter.Q.value = 3.5;

    oGain.gain.setValueAtTime(0.0001, now);
    oGain.gain.linearRampToValueAtTime(0.22, now + 0.03);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    osc.connect(oscFilter);
    oscFilter.connect(oGain);
    oGain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  function playJumpscareKill() {
    if (!isReady() || !whiteNoiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Visceral sub-bass impact slam
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.42);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.72, now + 0.015);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    sub.connect(subGain);
    subGain.connect(masterGain);
    sub.start(now);
    sub.stop(now + 0.75);

    // 2. Chilling dissonant horror screech cluster
    const freqs = [295, 418, 765, 1140];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = idx % 2 === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * (idx % 2 === 0 ? 0.68 : 1.18), now + 0.62);

      lfo.type = 'sine';
      lfo.frequency.value = 28 + idx * 9;
      lfoG.gain.value = 35 + idx * 14;
      lfo.connect(lfoG);
      lfoG.connect(osc.frequency);

      filter.type = 'bandpass';
      filter.frequency.value = 1150 + idx * 320;
      filter.Q.value = 2.2;

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24 / (1 + idx * 0.25), now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);

      osc.connect(filter);
      filter.connect(g);
      g.connect(masterGain);

      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.8);
      lfo.stop(now + 0.8);
    });

    // 3. Ripping claw-tear noise burst
    const tear = ctx.createBufferSource();
    tear.buffer = whiteNoiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400, now);
    bp.frequency.exponentialRampToValueAtTime(520, now + 0.52);
    bp.Q.value = 1.2;

    const tGain = ctx.createGain();
    tGain.gain.setValueAtTime(0.001, now);
    tGain.gain.linearRampToValueAtTime(0.55, now + 0.018);
    tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);

    tear.connect(bp);
    bp.connect(tGain);
    tGain.connect(masterGain);
    tear.start(now, 0, 0.65);
  }

  function playVictory() {
    if (!isReady()) return;
    const now = ctx.currentTime;

    // Heavy bulkhead door unlatch clunk + pneumatic air release
    const clunk = ctx.createOscillator();
    const clunkGain = ctx.createGain();
    clunk.type = 'triangle';
    clunk.frequency.setValueAtTime(145, now);
    clunk.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    clunkGain.gain.setValueAtTime(0.001, now);
    clunkGain.gain.linearRampToValueAtTime(0.32, now + 0.01);
    clunkGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    clunk.connect(clunkGain);
    clunkGain.connect(masterGain);
    clunk.start(now);
    clunk.stop(now + 0.24);

    if (whiteNoiseBuffer) {
      const air = ctx.createBufferSource();
      air.buffer = whiteNoiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1500, now + 0.04);
      bp.frequency.exponentialRampToValueAtTime(520, now + 0.65);
      bp.Q.value = 1.8;
      const aGain = ctx.createGain();
      aGain.gain.setValueAtTime(0.0001, now + 0.04);
      aGain.gain.linearRampToValueAtTime(0.14, now + 0.1);
      aGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.68);
      air.connect(bp);
      bp.connect(aGain);
      aGain.connect(masterGain);
      air.start(now + 0.04, 0, 0.7);
    }

    // Relieving resonant escape chord (C4, G4, B4, E5)
    const chord = [261.63, 392.0, 493.88, 659.25];
    chord.forEach((freq, idx) => {
      const t0 = now + 0.12 + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx < 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.13 - idx * 0.015, t0 + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.65);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(t0);
      osc.stop(t0 + 1.7);
    });
  }

  function stopAll() {
    wasArmReaching = false;
    heartbeatTimer = 0.2;
    stepTimer = 0.12;
    crackleTimer = 0.4;
    if (!ctx) return;
    const now = ctx.currentTime;
    if (droneGain) droneGain.gain.setTargetAtTime(0.0001, now, 0.08);
    if (windGain) windGain.gain.setTargetAtTime(0.0001, now, 0.08);
    if (reachGain) reachGain.gain.setTargetAtTime(0.0001, now, 0.05);
  }

  return {
    unlock,
    setMuted,
    isMuted,
    update,
    playPickup,
    playFlashlightClick,
    playMonsterSwing,
    playJumpscareKill,
    playVictory,
    stopAll,
  };
}
