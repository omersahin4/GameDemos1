/**
 * Procedural zero-asset Web Audio API synthesizer for Derin Kazı 3D.
 * Completely Node-safe when AudioContext is unavailable.
 */

function getAudioContextCtor() {
  if (typeof globalThis === 'undefined') return null;
  return globalThis.AudioContext || globalThis.webkitAudioContext || null;
}

function jitter(base, ratio = 0.06) {
  return base * (1 + (Math.random() * 2 - 1) * ratio);
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function nowMs() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export function createDigAudio() {
  let ctx = null;
  let masterGain = null;
  let compressor = null;
  let noiseBuffer = null;
  let warmNoiseBuffer = null;
  let muted = false;
  let lastBackpackFullMs = 0;
  let lastStepMs = 0;

  function buildNoiseBuffers(audio) {
    if (!noiseBuffer) {
      const length = Math.floor(audio.sampleRate * 0.65);
      noiseBuffer = audio.createBuffer(1, length, audio.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (!warmNoiseBuffer) {
      const length = Math.floor(audio.sampleRate * 0.65);
      warmNoiseBuffer = audio.createBuffer(1, length, audio.sampleRate);
      const data = warmNoiseBuffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = last * 0.62 + white * 0.38;
        data[i] = clamp(last * 1.9, -1, 1);
      }
    }
  }

  function ensureContext(allowWhenMuted = false) {
    if (muted && !allowWhenMuted) return null;
    const Ctor = getAudioContextCtor();
    if (!Ctor) return null;

    if (!ctx) {
      try {
        ctx = new Ctor();
        masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(muted ? 0.0001 : 0.82, ctx.currentTime);

        if (typeof ctx.createDynamicsCompressor === 'function') {
          compressor = ctx.createDynamicsCompressor();
          compressor.threshold.setValueAtTime(-14, ctx.currentTime);
          compressor.knee.setValueAtTime(16, ctx.currentTime);
          compressor.ratio.setValueAtTime(6, ctx.currentTime);
          compressor.attack.setValueAtTime(0.004, ctx.currentTime);
          compressor.release.setValueAtTime(0.14, ctx.currentTime);
          masterGain.connect(compressor);
          compressor.connect(ctx.destination);
        } else {
          masterGain.connect(ctx.destination);
        }
      } catch {
        ctx = null;
        masterGain = null;
        compressor = null;
        return null;
      }
    }

    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }

    buildNoiseBuffers(ctx);
    return ctx;
  }

  function getOutputNode(audio) {
    return masterGain || audio.destination;
  }

  function playTone({
    type = 'triangle',
    startFreq = 320,
    endFreq = startFreq,
    duration = 0.09,
    gain = 0.14,
    delay = 0,
    attack = 0.005,
    filterFreq = null,
    filterType = 'lowpass',
    jitterRatio = 0.04,
  }) {
    const audio = ensureContext();
    if (!audio) return;

    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    osc.type = type;

    const f0 = Math.max(24, jitter(startFreq, jitterRatio));
    const f1 = Math.max(24, jitter(endFreq, jitterRatio));
    osc.frequency.setValueAtTime(f0, now);
    if (Math.abs(f1 - f0) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(f1, now + duration);
    }

    const amp = audio.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(Math.max(0.0002, gain), now + Math.min(attack, duration * 0.45));
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    if (filterFreq) {
      const filter = audio.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, now);
      osc.connect(filter);
      filter.connect(amp);
    } else {
      osc.connect(amp);
    }

    amp.connect(getOutputNode(audio));
    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  function playNoise({
    warm = false,
    filterType = 'bandpass',
    startFreq = 900,
    endFreq = startFreq,
    q = 1.4,
    duration = 0.08,
    gain = 0.14,
    delay = 0,
    attack = 0.006,
    jitterRatio = 0.08,
  }) {
    const audio = ensureContext();
    if (!audio) return;
    const buf = warm ? warmNoiseBuffer : noiseBuffer;
    if (!buf) return;

    const now = audio.currentTime + delay;
    const src = audio.createBufferSource();
    src.buffer = buf;

    const filter = audio.createBiquadFilter();
    filter.type = filterType;
    const f0 = Math.max(40, jitter(startFreq, jitterRatio));
    const f1 = Math.max(40, jitter(endFreq, jitterRatio));
    filter.frequency.setValueAtTime(f0, now);
    if (Math.abs(f1 - f0) > 1) {
      filter.frequency.exponentialRampToValueAtTime(f1, now + duration);
    }
    filter.Q.setValueAtTime(q, now);

    const amp = audio.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(Math.max(0.0002, gain), now + Math.min(attack, duration * 0.45));
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(amp);
    amp.connect(getOutputNode(audio));

    src.start(now, Math.random() * 0.12);
    src.stop(now + duration + 0.03);
  }

  function normalizePitch(pitchRatio) {
    if (typeof pitchRatio !== 'number' || !Number.isFinite(pitchRatio) || pitchRatio <= 0) {
      return 1;
    }
    return clamp(pitchRatio, 0.55, 2.2);
  }

  function unlock() {
    ensureContext(true);
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (ctx && masterGain) {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.82, now, 0.015);
    }
  }

  function isMuted() {
    return muted;
  }

  /**
   * Tactile pickaxe clink/thud varying across:
   * 'dirt' | 'stone' | 'ore' | 'crystal' | 'chest'
   */
  function playHit(material = 'dirt', pitchRatio = 1) {
    if (muted) return;
    const p = normalizePitch(pitchRatio);
    const mat = typeof material === 'string' ? material.toLowerCase() : 'dirt';

    if (mat === 'crystal') {
      // High crystalline glassy bell chime
      playTone({
        type: 'sine',
        startFreq: 1318 * p,
        endFreq: 1295 * p,
        duration: 0.21,
        gain: 0.13,
        attack: 0.003,
        jitterRatio: 0.025,
      });
      playTone({
        type: 'sine',
        startFreq: 1976 * p,
        endFreq: 1950 * p,
        duration: 0.17,
        gain: 0.085,
        delay: 0.008,
        attack: 0.003,
        jitterRatio: 0.025,
      });
      playTone({
        type: 'triangle',
        startFreq: 2637 * p,
        endFreq: 2560 * p,
        duration: 0.11,
        gain: 0.045,
        attack: 0.002,
        jitterRatio: 0.03,
      });
      playNoise({
        filterType: 'highpass',
        startFreq: 4200 * p,
        q: 1.8,
        duration: 0.035,
        gain: 0.075,
        attack: 0.002,
      });
      return;
    }

    if (mat === 'ore') {
      // Crisp rocky contact + bright metallic pickaxe ring
      playTone({
        type: 'triangle',
        startFreq: 860 * p,
        endFreq: 690 * p,
        duration: 0.13,
        gain: 0.13,
        attack: 0.002,
        jitterRatio: 0.035,
      });
      playTone({
        type: 'sine',
        startFreq: 1620 * p,
        endFreq: 1580 * p,
        duration: 0.16,
        gain: 0.09,
        attack: 0.002,
        jitterRatio: 0.03,
      });
      playTone({
        type: 'sine',
        startFreq: 2440 * p,
        endFreq: 2380 * p,
        duration: 0.11,
        gain: 0.05,
        delay: 0.005,
        attack: 0.002,
        jitterRatio: 0.03,
      });
      playNoise({
        filterType: 'bandpass',
        startFreq: 2150 * p,
        q: 2.6,
        duration: 0.045,
        gain: 0.11,
        attack: 0.002,
      });
      return;
    }

    if (mat === 'chest') {
      // Hollow wooden box knock + gleaming brass clasp ping
      playTone({
        type: 'triangle',
        startFreq: 215 * p,
        endFreq: 122 * p,
        duration: 0.095,
        gain: 0.17,
        attack: 0.003,
        filterFreq: 900,
      });
      playTone({
        type: 'sine',
        startFreq: 355 * p,
        endFreq: 275 * p,
        duration: 0.08,
        gain: 0.1,
        attack: 0.003,
      });
      playTone({
        type: 'sine',
        startFreq: 1480 * p,
        endFreq: 1440 * p,
        duration: 0.12,
        gain: 0.075,
        delay: 0.006,
        attack: 0.002,
        jitterRatio: 0.025,
      });
      playNoise({
        warm: true,
        filterType: 'bandpass',
        startFreq: 820 * p,
        q: 1.8,
        duration: 0.05,
        gain: 0.09,
        attack: 0.003,
      });
      return;
    }

    if (mat === 'stone') {
      // Crisp rocky knock with stony bite
      playTone({
        type: 'triangle',
        startFreq: 310 * p,
        endFreq: 142 * p,
        duration: 0.07,
        gain: 0.16,
        attack: 0.002,
      });
      playTone({
        type: 'sine',
        startFreq: 520 * p,
        endFreq: 330 * p,
        duration: 0.048,
        gain: 0.075,
        attack: 0.002,
      });
      playNoise({
        filterType: 'bandpass',
        startFreq: 1520 * p,
        endFreq: 980 * p,
        q: 2.1,
        duration: 0.055,
        gain: 0.14,
        attack: 0.002,
      });
      return;
    }

    // Default: 'dirt' — earthy low thump + warm soil grit
    playTone({
      type: 'sine',
      startFreq: 138 * p,
      endFreq: 54 * p,
      duration: 0.085,
      gain: 0.2,
      attack: 0.004,
    });
    playNoise({
      warm: true,
      filterType: 'lowpass',
      startFreq: 680 * p,
      endFreq: 290 * p,
      q: 0.9,
      duration: 0.075,
      gain: 0.16,
      attack: 0.004,
    });
  }

  /**
   * Satisfying crumbling crunch / shatter burst when a block breaks.
   */
  function playBreak(material = 'dirt') {
    if (muted) return;
    const mat = typeof material === 'string' ? material.toLowerCase() : 'dirt';

    if (mat === 'crystal') {
      // Sparkling crystalline shatter burst
      playNoise({
        filterType: 'highpass',
        startFreq: 3400,
        endFreq: 5400,
        q: 1.2,
        duration: 0.15,
        gain: 0.14,
        attack: 0.002,
      });
      const notes = [1318.5, 1661.2, 1975.5, 2637.0];
      notes.forEach((freq, idx) => {
        playTone({
          type: 'sine',
          startFreq: freq,
          endFreq: freq * 0.985,
          duration: 0.24 - idx * 0.02,
          gain: 0.11 - idx * 0.014,
          delay: idx * 0.028,
          attack: 0.002,
          jitterRatio: 0.02,
        });
      });
      return;
    }

    if (mat === 'ore') {
      // Stone crack + resonant metallic ore extraction chime
      playTone({
        type: 'triangle',
        startFreq: 245,
        endFreq: 76,
        duration: 0.11,
        gain: 0.17,
        attack: 0.003,
      });
      playNoise({
        filterType: 'bandpass',
        startFreq: 1350,
        endFreq: 620,
        q: 1.6,
        duration: 0.14,
        gain: 0.17,
        attack: 0.003,
      });
      const rings = [987.8, 1480.0, 2217.5];
      rings.forEach((freq, idx) => {
        playTone({
          type: 'sine',
          startFreq: freq,
          endFreq: freq * 0.99,
          duration: 0.22,
          gain: 0.095 - idx * 0.018,
          delay: 0.01 + idx * 0.024,
          attack: 0.002,
          jitterRatio: 0.02,
        });
      });
      return;
    }

    if (mat === 'chest') {
      // Crisp wooden snap + gleaming treasure lock burst
      playTone({
        type: 'triangle',
        startFreq: 210,
        endFreq: 86,
        duration: 0.11,
        gain: 0.18,
        attack: 0.003,
      });
      playNoise({
        warm: true,
        filterType: 'bandpass',
        startFreq: 950,
        endFreq: 480,
        q: 1.5,
        duration: 0.12,
        gain: 0.14,
      });
      playTone({
        type: 'sine',
        startFreq: 1318.5,
        endFreq: 1568.0,
        duration: 0.18,
        gain: 0.11,
        delay: 0.02,
        attack: 0.003,
      });
      return;
    }

    if (mat === 'stone') {
      // Punchy rock fracture + tumbling pebble clatter
      playTone({
        type: 'triangle',
        startFreq: 235,
        endFreq: 72,
        duration: 0.12,
        gain: 0.19,
        attack: 0.003,
      });
      playNoise({
        filterType: 'bandpass',
        startFreq: 1280,
        endFreq: 520,
        q: 1.4,
        duration: 0.15,
        gain: 0.19,
        attack: 0.003,
      });
      [0.035, 0.075, 0.115].forEach((d, idx) => {
        playNoise({
          filterType: 'bandpass',
          startFreq: 1750 - idx * 260,
          q: 2.3,
          duration: 0.045,
          gain: 0.095 - idx * 0.02,
          delay: d,
        });
      });
      return;
    }

    // Default: 'dirt' — rich earthy crumble cascade
    playTone({
      type: 'sine',
      startFreq: 125,
      endFreq: 44,
      duration: 0.13,
      gain: 0.22,
      attack: 0.004,
    });
    playNoise({
      warm: true,
      filterType: 'lowpass',
      startFreq: 760,
      endFreq: 240,
      q: 0.9,
      duration: 0.17,
      gain: 0.2,
      attack: 0.004,
    });
    playNoise({
      warm: true,
      filterType: 'bandpass',
      startFreq: 460,
      endFreq: 280,
      q: 1.1,
      duration: 0.12,
      gain: 0.11,
      delay: 0.055,
    });
  }

  /**
   * Sparkling joyful arpeggio fanfare + golden coin shimmer!
   */
  function playChestOpen() {
    if (muted) return;

    // Warm wooden chest pop
    playTone({
      type: 'triangle',
      startFreq: 196,
      endFreq: 340,
      duration: 0.08,
      gain: 0.14,
      attack: 0.004,
    });

    // Radiant ascending major-9th arpeggio fanfare (C5 E5 G5 B5 D6 G6)
    const fanfare = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    fanfare.forEach((freq, idx) => {
      const delay = 0.03 + idx * 0.055;
      playTone({
        type: 'triangle',
        startFreq: freq,
        endFreq: freq * 1.004,
        duration: 0.28 + idx * 0.03,
        gain: 0.13,
        delay,
        attack: 0.004,
        jitterRatio: 0.008,
      });
      playTone({
        type: 'sine',
        startFreq: freq * 2,
        endFreq: freq * 2.005,
        duration: 0.24 + idx * 0.025,
        gain: 0.055,
        delay: delay + 0.008,
        attack: 0.004,
        jitterRatio: 0.008,
      });
    });

    // Golden coin shimmer tail
    const coins = [2349.3, 2793.8, 3136.0, 3520.0, 4186.0];
    coins.forEach((freq, idx) => {
      playTone({
        type: 'sine',
        startFreq: freq,
        endFreq: freq * 0.992,
        duration: 0.18,
        gain: 0.055 - idx * 0.006,
        delay: 0.26 + idx * 0.042,
        attack: 0.002,
        jitterRatio: 0.015,
      });
    });
  }

  /**
   * Crisp cascading cash-register / gold coin clinks!
   */
  function playSell() {
    if (muted) return;

    // Subtle mechanical register latch click
    playNoise({
      filterType: 'bandpass',
      startFreq: 2600,
      q: 2.8,
      duration: 0.03,
      gain: 0.09,
      attack: 0.002,
    });

    // Classic bright register double-ping (G6 -> C7)
    playTone({
      type: 'sine',
      startFreq: 1567.98,
      endFreq: 1564.0,
      duration: 0.2,
      gain: 0.14,
      delay: 0.01,
      attack: 0.002,
      jitterRatio: 0.01,
    });
    playTone({
      type: 'sine',
      startFreq: 2093.0,
      endFreq: 2088.0,
      duration: 0.28,
      gain: 0.15,
      delay: 0.075,
      attack: 0.002,
      jitterRatio: 0.01,
    });

    // Cascading bright coin clinks
    const clinks = [2489.0, 2960.0, 2637.0, 3520.0];
    clinks.forEach((freq, idx) => {
      const delay = 0.12 + idx * 0.045;
      playTone({
        type: 'triangle',
        startFreq: freq,
        endFreq: freq * 0.985,
        duration: 0.13,
        gain: 0.068 - idx * 0.008,
        delay,
        attack: 0.002,
        jitterRatio: 0.025,
      });
    });
  }

  /**
   * Futuristic bright rising shimmer-whoosh!
   */
  function playTeleport() {
    if (muted) return;

    // Rising airy shimmer-whoosh
    playNoise({
      filterType: 'bandpass',
      startFreq: 340,
      endFreq: 3600,
      q: 2.4,
      duration: 0.34,
      gain: 0.15,
      attack: 0.025,
    });

    // Dual rising harmonic energy sweep
    playTone({
      type: 'sine',
      startFreq: 280,
      endFreq: 1174.66,
      duration: 0.31,
      gain: 0.14,
      attack: 0.015,
      jitterRatio: 0.015,
    });
    playTone({
      type: 'triangle',
      startFreq: 420,
      endFreq: 1760.0,
      duration: 0.3,
      gain: 0.085,
      delay: 0.02,
      attack: 0.015,
      jitterRatio: 0.015,
    });

    // Sparkling arrival bell chord
    playTone({
      type: 'sine',
      startFreq: 1046.5,
      endFreq: 1046.5,
      duration: 0.24,
      gain: 0.1,
      delay: 0.24,
      attack: 0.004,
      jitterRatio: 0.01,
    });
    playTone({
      type: 'sine',
      startFreq: 1567.98,
      endFreq: 1567.98,
      duration: 0.28,
      gain: 0.085,
      delay: 0.27,
      attack: 0.004,
      jitterRatio: 0.01,
    });
  }

  /**
   * Punchy uplifting harmonic chime!
   */
  function playUpgrade() {
    if (muted) return;

    // Warm punchy bass lift
    playTone({
      type: 'triangle',
      startFreq: 220,
      endFreq: 440,
      duration: 0.09,
      gain: 0.14,
      attack: 0.004,
      jitterRatio: 0.01,
    });

    // Bright rising D-major power-up chord (D5 F#5 A5 D6)
    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((freq, idx) => {
      const delay = 0.02 + idx * 0.052;
      playTone({
        type: 'triangle',
        startFreq: freq,
        endFreq: freq * 1.003,
        duration: 0.26 + idx * 0.03,
        gain: 0.135,
        delay,
        attack: 0.004,
        jitterRatio: 0.008,
      });
      playTone({
        type: 'sine',
        startFreq: freq * 2,
        endFreq: freq * 2,
        duration: 0.2,
        gain: 0.048,
        delay: delay + 0.008,
        attack: 0.004,
        jitterRatio: 0.008,
      });
    });
  }

  /**
   * Gentle double low wooden-buzz alert (never harsh).
   */
  function playBackpackFull() {
    if (muted) return;
    const t = nowMs();
    if (t - lastBackpackFullMs < 180) return;
    lastBackpackFullMs = t;

    // First soft low wooden tap
    playTone({
      type: 'triangle',
      startFreq: 192,
      endFreq: 158,
      duration: 0.095,
      gain: 0.135,
      attack: 0.008,
      filterFreq: 620,
      jitterRatio: 0.015,
    });
    playTone({
      type: 'sine',
      startFreq: 96,
      endFreq: 84,
      duration: 0.09,
      gain: 0.09,
      attack: 0.008,
      jitterRatio: 0.015,
    });

    // Second slightly lower polite wooden tap
    playTone({
      type: 'triangle',
      startFreq: 156,
      endFreq: 126,
      duration: 0.12,
      gain: 0.13,
      delay: 0.115,
      attack: 0.008,
      filterFreq: 560,
      jitterRatio: 0.015,
    });
    playTone({
      type: 'sine',
      startFreq: 82,
      endFreq: 70,
      duration: 0.11,
      gain: 0.085,
      delay: 0.115,
      attack: 0.008,
      jitterRatio: 0.015,
    });
  }

  /**
   * Subtle soft hop sound.
   */
  function playJump() {
    if (muted) return;
    playTone({
      type: 'sine',
      startFreq: 145,
      endFreq: 265,
      duration: 0.085,
      gain: 0.085,
      attack: 0.006,
      jitterRatio: 0.05,
    });
    playNoise({
      warm: true,
      filterType: 'bandpass',
      startFreq: 650,
      endFreq: 980,
      q: 1.1,
      duration: 0.05,
      gain: 0.045,
      attack: 0.005,
    });
  }

  /**
   * Subtle soft footstep.
   */
  function playStep() {
    if (muted) return;
    const t = nowMs();
    if (t - lastStepMs < 130) return;
    lastStepMs = t;

    playTone({
      type: 'sine',
      startFreq: 96,
      endFreq: 54,
      duration: 0.042,
      gain: 0.042,
      attack: 0.004,
      jitterRatio: 0.12,
    });
    playNoise({
      warm: true,
      filterType: 'lowpass',
      startFreq: 520,
      endFreq: 260,
      q: 0.8,
      duration: 0.038,
      gain: 0.045,
      attack: 0.004,
      jitterRatio: 0.14,
    });
  }

  return {
    unlock,
    setMuted,
    isMuted,
    playHit,
    playBreak,
    playChestOpen,
    playSell,
    playTeleport,
    playUpgrade,
    playBackpackFull,
    playJump,
    playStep,
  };
}
