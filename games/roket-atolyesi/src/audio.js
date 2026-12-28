// Procedural Web Audio sound engine for Roket Atölyesi (zero external assets)

export function createRocketAudio() {
  let ctx = null;
  let masterGain = null;
  let noiseBuffer = null;
  let muted = false;
  let flightNodes = null;

  function ensureContext() {
    if (ctx) return ctx;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.72;
      masterGain.connect(ctx.destination);
      noiseBuffer = createNoiseBuffer(ctx, 2.0);
    } catch {
      ctx = null;
      masterGain = null;
    }
    return ctx;
  }

  function createNoiseBuffer(audioCtx, durationSec) {
    const length = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Slightly softened broadband noise to avoid harsh digital fizz
      last = last * 0.18 + white * 0.82;
      data[i] = last;
    }
    return buffer;
  }

  function unlock() {
    const c = ensureContext();
    if (c && c.state === 'suspended') {
      c.resume().catch(() => {});
    }
  }

  function setMuted(value) {
    muted = Boolean(value);
    if (ctx && masterGain) {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, now, 0.02);
    }
    if (muted) {
      stopFlightSound();
    }
  }

  function isMuted() {
    return muted;
  }

  function canPlay() {
    if (muted) return false;
    const c = ensureContext();
    if (!c) return false;
    if (c.state === 'suspended') {
      c.resume().catch(() => {});
    }
    return true;
  }

  function playTone({
    type = 'sine',
    freqStart = 440,
    freqEnd = 440,
    duration = 0.1,
    delay = 0,
    gain = 0.2,
    attack = 0.008,
    filterFreq = null,
    filterType = 'lowpass',
  }) {
    if (!canPlay()) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + Math.min(attack, duration * 0.4));
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    if (filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, now);
      osc.connect(filter);
      filter.connect(env);
    } else {
      osc.connect(env);
    }

    env.connect(masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  function playNoiseBurst({
    duration = 0.15,
    delay = 0,
    gain = 0.2,
    attack = 0.01,
    filterType = 'bandpass',
    freqStart = 1200,
    freqEnd = 600,
    q = 1.0,
  }) {
    if (!canPlay() || !noiseBuffer) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, now);
    filter.frequency.setValueAtTime(Math.max(40, freqStart), now);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + Math.min(attack, duration * 0.35));
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(masterGain);

    const offset = Math.random() * 1.2;
    src.start(now, offset, duration + 0.04);
  }

  // Crisp magnetic workshop snap
  function playPlace() {
    if (!canPlay()) return;
    playNoiseBurst({
      duration: 0.035,
      gain: 0.14,
      attack: 0.003,
      filterType: 'bandpass',
      freqStart: 2200,
      freqEnd: 950,
      q: 1.6,
    });
    playTone({
      type: 'triangle',
      freqStart: 290,
      freqEnd: 520,
      duration: 0.075,
      gain: 0.18,
      attack: 0.005,
    });
    playTone({
      type: 'sine',
      freqStart: 620,
      freqEnd: 740,
      duration: 0.06,
      delay: 0.025,
      gain: 0.1,
      attack: 0.004,
    });
  }

  // Quick detach / remove pop
  function playDelete() {
    if (!canPlay()) return;
    playTone({
      type: 'triangle',
      freqStart: 370,
      freqEnd: 145,
      duration: 0.095,
      gain: 0.17,
      attack: 0.005,
    });
    playNoiseBurst({
      duration: 0.06,
      gain: 0.09,
      attack: 0.005,
      filterType: 'highpass',
      freqStart: 900,
      freqEnd: 400,
      q: 0.8,
    });
  }

  // Cheerful shop purchase chime
  function playBuy() {
    if (!canPlay()) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      playTone({
        type: 'triangle',
        freqStart: freq,
        freqEnd: freq,
        duration: 0.18 + idx * 0.03,
        delay: idx * 0.055,
        gain: 0.15,
        attack: 0.008,
      });
      playTone({
        type: 'sine',
        freqStart: freq * 2,
        freqEnd: freq * 2,
        duration: 0.11,
        delay: idx * 0.055,
        gain: 0.045,
        attack: 0.005,
      });
    });
  }

  // Subtle workshop UI click
  function playClick() {
    if (!canPlay()) return;
    playTone({
      type: 'sine',
      freqStart: 880,
      freqEnd: 620,
      duration: 0.032,
      gain: 0.09,
      attack: 0.003,
    });
    playNoiseBurst({
      duration: 0.02,
      gain: 0.05,
      attack: 0.002,
      filterType: 'bandpass',
      freqStart: 2800,
      freqEnd: 1600,
      q: 2.0,
    });
  }

  // Gentle error buzz
  function playError() {
    if (!canPlay()) return;
    playTone({
      type: 'sawtooth',
      freqStart: 185,
      freqEnd: 155,
      duration: 0.11,
      gain: 0.14,
      attack: 0.006,
      filterFreq: 520,
    });
    playTone({
      type: 'sawtooth',
      freqStart: 150,
      freqEnd: 120,
      duration: 0.14,
      delay: 0.1,
      gain: 0.14,
      attack: 0.006,
      filterFreq: 460,
    });
  }

  // Motor-specific ignition burst
  function playLaunch(fuelType = 'water') {
    if (!canPlay()) return;
    if (fuelType === 'water') {
      // Pressurized bottle release pop + PSSSSSHHH spray
      playTone({
        type: 'sine',
        freqStart: 190,
        freqEnd: 68,
        duration: 0.11,
        gain: 0.28,
        attack: 0.004,
      });
      playNoiseBurst({
        duration: 0.65,
        delay: 0.02,
        gain: 0.32,
        attack: 0.02,
        filterType: 'bandpass',
        freqStart: 2700,
        freqEnd: 950,
        q: 0.9,
      });
      playNoiseBurst({
        duration: 0.45,
        delay: 0.05,
        gain: 0.16,
        attack: 0.03,
        filterType: 'highpass',
        freqStart: 3200,
        freqEnd: 1800,
        q: 0.7,
      });
    } else if (fuelType === 'hybrid') {
      // High-tech jet ignition boom + supersonic turbine whine
      playTone({
        type: 'sine',
        freqStart: 130,
        freqEnd: 42,
        duration: 0.34,
        gain: 0.36,
        attack: 0.008,
      });
      playTone({
        type: 'sawtooth',
        freqStart: 220,
        freqEnd: 740,
        duration: 0.48,
        delay: 0.02,
        gain: 0.12,
        attack: 0.03,
        filterFreq: 1800,
      });
      playNoiseBurst({
        duration: 0.7,
        gain: 0.36,
        attack: 0.02,
        filterType: 'bandpass',
        freqStart: 1900,
        freqEnd: 780,
        q: 0.7,
      });
    } else {
      // Solid rocket thunderous ignition crackle + deep sub roar
      playTone({
        type: 'sine',
        freqStart: 105,
        freqEnd: 34,
        duration: 0.42,
        gain: 0.38,
        attack: 0.008,
      });
      playNoiseBurst({
        duration: 0.75,
        gain: 0.36,
        attack: 0.025,
        filterType: 'lowpass',
        freqStart: 1400,
        freqEnd: 380,
        q: 0.8,
      });
      playNoiseBurst({
        duration: 0.22,
        gain: 0.22,
        attack: 0.004,
        filterType: 'bandpass',
        freqStart: 2400,
        freqEnd: 800,
        q: 1.4,
      });
    }
  }

  function ensureFlightNodes() {
    if (flightNodes) return flightNodes;
    if (!canPlay() || !noiseBuffer) return null;

    const now = ctx.currentTime;

    // 1. Thrust noise branch
    const thrustSrc = ctx.createBufferSource();
    thrustSrc.buffer = noiseBuffer;
    thrustSrc.loop = true;

    const thrustFilter = ctx.createBiquadFilter();
    thrustFilter.type = 'lowpass';
    thrustFilter.frequency.setValueAtTime(600, now);
    thrustFilter.Q.setValueAtTime(0.9, now);

    const thrustGain = ctx.createGain();
    thrustGain.gain.setValueAtTime(0.0001, now);

    thrustSrc.connect(thrustFilter);
    thrustFilter.connect(thrustGain);
    thrustGain.connect(masterGain);

    // 2. Sub-rumble oscillator for solid/hybrid engines
    const rumbleOsc = ctx.createOscillator();
    rumbleOsc.type = 'sawtooth';
    rumbleOsc.frequency.setValueAtTime(58, now);

    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.setValueAtTime(160, now);

    const rumbleGain = ctx.createGain();
    rumbleGain.gain.setValueAtTime(0.0001, now);

    rumbleOsc.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(masterGain);

    // 3. Airspeed wind whoosh
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuffer;
    windSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(420, now);
    windFilter.Q.setValueAtTime(1.4, now);

    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.0001, now);

    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);

    // 4. Active fin servo whir
    const servoOsc = ctx.createOscillator();
    servoOsc.type = 'triangle';
    servoOsc.frequency.setValueAtTime(760, now);

    const servoFilter = ctx.createBiquadFilter();
    servoFilter.type = 'bandpass';
    servoFilter.frequency.setValueAtTime(1100, now);
    servoFilter.Q.setValueAtTime(3.0, now);

    const servoGain = ctx.createGain();
    servoGain.gain.setValueAtTime(0.0001, now);

    servoOsc.connect(servoFilter);
    servoFilter.connect(servoGain);
    servoGain.connect(masterGain);

    thrustSrc.start(now);
    rumbleOsc.start(now);
    windSrc.start(now, 0.5);
    servoOsc.start(now);

    flightNodes = {
      thrustSrc,
      thrustFilter,
      thrustGain,
      rumbleOsc,
      rumbleGain,
      windSrc,
      windFilter,
      windGain,
      servoOsc,
      servoGain,
    };
    return flightNodes;
  }

  function updateFlightSound(flight) {
    if (!flight || muted) {
      if (flightNodes) stopFlightSound();
      return;
    }

    const finished = flight.phase === 'landed' || flight.phase === 'crashed';
    if (finished) {
      if (flightNodes) stopFlightSound();
      return;
    }

    const nodes = ensureFlightNodes();
    if (!nodes || !ctx) return;

    const now = ctx.currentTime;
    const fuelLeft = Math.max(0, flight.fuelLeft ?? 0);
    const fuelMax = Math.max(0.001, flight.fuelMax ?? 1);
    const fuelRatio = Math.min(1, fuelLeft / fuelMax);
    const fuelType = flight.fuelType || 'water';
    const countdown = flight.launchCountdown ?? 0;
    const isBurning = fuelLeft > 0 && countdown <= 0 && flight.phase !== 'pad';

    // Thrust roar / water hiss shaping
    if (isBurning) {
      if (fuelType === 'water') {
        nodes.thrustFilter.type = 'bandpass';
        nodes.thrustFilter.frequency.setTargetAtTime(1100 + fuelRatio * 1400, now, 0.05);
        nodes.thrustFilter.Q.setTargetAtTime(0.9, now, 0.05);
        nodes.thrustGain.gain.setTargetAtTime(0.14 + fuelRatio * 0.14, now, 0.04);
        nodes.rumbleGain.gain.setTargetAtTime(0.0001, now, 0.05);
      } else if (fuelType === 'hybrid') {
        nodes.thrustFilter.type = 'bandpass';
        nodes.thrustFilter.frequency.setTargetAtTime(950 + fuelRatio * 650, now, 0.05);
        nodes.thrustFilter.Q.setTargetAtTime(0.65, now, 0.05);
        nodes.thrustGain.gain.setTargetAtTime(0.26, now, 0.04);
        nodes.rumbleOsc.frequency.setTargetAtTime(86 + fuelRatio * 24, now, 0.05);
        nodes.rumbleGain.gain.setTargetAtTime(0.12, now, 0.04);
      } else {
        // Solid rocket roar
        nodes.thrustFilter.type = 'lowpass';
        nodes.thrustFilter.frequency.setTargetAtTime(560 + fuelRatio * 340, now, 0.05);
        nodes.thrustFilter.Q.setTargetAtTime(0.8, now, 0.05);
        nodes.thrustGain.gain.setTargetAtTime(0.28, now, 0.04);
        nodes.rumbleOsc.frequency.setTargetAtTime(54 + fuelRatio * 14, now, 0.05);
        nodes.rumbleGain.gain.setTargetAtTime(0.15, now, 0.04);
      }
    } else {
      nodes.thrustGain.gain.setTargetAtTime(0.0001, now, 0.06);
      nodes.rumbleGain.gain.setTargetAtTime(0.0001, now, 0.06);
    }

    // Airspeed wind whoosh (fades cleanly into space vacuum!)
    const speed = Math.hypot(flight.vx ?? 0, flight.vy ?? 0);
    const altitude = Math.max(0, flight.y ?? 0);
    const airDensity = Math.exp(-altitude / 6500);
    const windLevel = Math.min(1, speed / 140) * airDensity;
    nodes.windFilter.frequency.setTargetAtTime(260 + windLevel * 1250, now, 0.06);
    nodes.windGain.gain.setTargetAtTime(windLevel > 0.03 ? windLevel * 0.17 : 0.0001, now, 0.06);

    // Active fin servo whir
    const defl = Math.abs(flight.servoDeflection ?? 0);
    if (flight.servoActive && defl > 0.04) {
      const targetServoGain = Math.min(0.065, 0.015 + defl * 0.05);
      nodes.servoOsc.frequency.setTargetAtTime(680 + defl * 460, now, 0.03);
      nodes.servoGain.gain.setTargetAtTime(targetServoGain, now, 0.03);
    } else {
      nodes.servoGain.gain.setTargetAtTime(0.0001, now, 0.04);
    }
  }

  function stopFlightSound() {
    if (!flightNodes || !ctx) {
      flightNodes = null;
      return;
    }
    const nodes = flightNodes;
    flightNodes = null;
    const now = ctx.currentTime;
    try {
      nodes.thrustGain.gain.cancelScheduledValues(now);
      nodes.rumbleGain.gain.cancelScheduledValues(now);
      nodes.windGain.gain.cancelScheduledValues(now);
      nodes.servoGain.gain.cancelScheduledValues(now);

      nodes.thrustGain.gain.setTargetAtTime(0.0001, now, 0.025);
      nodes.rumbleGain.gain.setTargetAtTime(0.0001, now, 0.025);
      nodes.windGain.gain.setTargetAtTime(0.0001, now, 0.025);
      nodes.servoGain.gain.setTargetAtTime(0.0001, now, 0.02);

      const stopAt = now + 0.14;
      nodes.thrustSrc.stop(stopAt);
      nodes.rumbleOsc.stop(stopAt);
      nodes.windSrc.stop(stopAt);
      nodes.servoOsc.stop(stopAt);
    } catch {
      // Ignore already stopped audio nodes
    }
  }

  // Crisp fabric WHOOMP parachute deployment
  function playChuteOpen() {
    if (!canPlay()) return;
    playNoiseBurst({
      duration: 0.22,
      gain: 0.24,
      attack: 0.03,
      filterType: 'bandpass',
      freqStart: 420,
      freqEnd: 1650,
      q: 1.1,
    });
    playTone({
      type: 'sine',
      freqStart: 155,
      freqEnd: 48,
      duration: 0.24,
      delay: 0.045,
      gain: 0.34,
      attack: 0.012,
    });
    playNoiseBurst({
      duration: 0.28,
      delay: 0.05,
      gain: 0.18,
      attack: 0.015,
      filterType: 'lowpass',
      freqStart: 950,
      freqEnd: 280,
      q: 0.7,
    });
  }

  // Bright uplifting arpeggio fanfare
  function playHighScore() {
    if (!canPlay()) return;
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    notes.forEach((freq, idx) => {
      playTone({
        type: 'triangle',
        freqStart: freq,
        freqEnd: freq,
        duration: idx === notes.length - 1 ? 0.55 : 0.22,
        delay: idx * 0.065,
        gain: idx === notes.length - 1 ? 0.18 : 0.13,
        attack: 0.008,
      });
      playTone({
        type: 'sine',
        freqStart: freq * 0.5,
        freqEnd: freq * 0.5,
        duration: 0.26,
        delay: idx * 0.065,
        gain: 0.06,
        attack: 0.01,
      });
    });
  }

  // Safe landing chime vs dramatic crash thud + debris crackle
  function playLanding(safe) {
    stopFlightSound();
    if (!canPlay()) return;
    if (safe) {
      const chord = [349.23, 440.0, 523.25, 698.46];
      chord.forEach((freq, idx) => {
        playTone({
          type: 'triangle',
          freqStart: freq,
          freqEnd: freq,
          duration: 0.45,
          delay: idx * 0.06,
          gain: 0.13,
          attack: 0.012,
        });
      });
    } else {
      // Heavy impact thump
      playTone({
        type: 'sine',
        freqStart: 120,
        freqEnd: 26,
        duration: 0.36,
        gain: 0.42,
        attack: 0.004,
      });
      playNoiseBurst({
        duration: 0.45,
        gain: 0.34,
        attack: 0.006,
        filterType: 'lowpass',
        freqStart: 1100,
        freqEnd: 160,
        q: 0.8,
      });
      // Staggered debris crackles
      for (let i = 0; i < 4; i++) {
        playNoiseBurst({
          duration: 0.07 + Math.random() * 0.06,
          delay: 0.08 + i * 0.075,
          gain: 0.15 - i * 0.025,
          attack: 0.003,
          filterType: 'bandpass',
          freqStart: 1400 + Math.random() * 900,
          freqEnd: 450,
          q: 1.5,
        });
      }
    }
  }

  // Crisp sparkling sky score orb chime
  function playOrbPickup() {
    if (!canPlay()) return;
    playTone({
      type: 'sine',
      freqStart: 987.77,
      freqEnd: 987.77,
      duration: 0.11,
      gain: 0.17,
      attack: 0.004,
    });
    playTone({
      type: 'triangle',
      freqStart: 1318.51,
      freqEnd: 1318.51,
      duration: 0.24,
      delay: 0.055,
      gain: 0.16,
      attack: 0.005,
    });
    playTone({
      type: 'sine',
      freqStart: 2637.02,
      freqEnd: 2637.02,
      duration: 0.16,
      delay: 0.06,
      gain: 0.055,
      attack: 0.004,
    });
  }

  // Punchy rising turbo booster whoosh
  function playBoosterHit() {
    if (!canPlay()) return;
    playTone({
      type: 'sine',
      freqStart: 140,
      freqEnd: 54,
      duration: 0.18,
      gain: 0.3,
      attack: 0.005,
    });
    playTone({
      type: 'sawtooth',
      freqStart: 240,
      freqEnd: 940,
      duration: 0.36,
      gain: 0.14,
      attack: 0.015,
      filterFreq: 2100,
    });
    playNoiseBurst({
      duration: 0.42,
      gain: 0.28,
      attack: 0.018,
      filterType: 'bandpass',
      freqStart: 320,
      freqEnd: 2500,
      q: 0.9,
    });
  }

  return {
    unlock,
    setMuted,
    isMuted,
    playPlace,
    playDelete,
    playBuy,
    playClick,
    playError,
    playLaunch,
    updateFlightSound,
    playChuteOpen,
    playHighScore,
    playOrbPickup,
    playBoosterHit,
    playLanding,
    stopFlightSound,
  };
}
