// Mega Survivor — Node-safe zero-asset Web Audio API Retro SFX & Fanfare Synthesizer

const GEM_PENTATONIC_HZ = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66,// D6
  1318.51,// E6
  1567.98,// G6
  1760.0, // A6
  2093.0, // C7
  2349.32,// D7
  2637.02 // E7
];

const ANTICIPATION_NOTES_HZ = [
  261.63, // C4
  293.66, // D4
  329.63, // E4
  349.23, // F4
  392.0,  // G4
  440.0,  // A4
  493.88, // B4
  523.25, // C5
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  783.99, // G5
  880.0,  // A5
  987.77  // B5
];

export function createMegaAudio() {
  let ctx = null;
  let masterGain = null;
  let compressor = null;
  let noiseBuffer = null;
  let muted = false;

  // Active anticipation bus so skipping cuts buildup cleanly
  let anticipationBus = null;

  // Throttling timestamps (ms) for high-frequency horde events
  let lastEnemyHitMs = 0;
  let lastEnemyDeathMs = 0;
  let lastEnemyShootMs = 0;
  let lastGemMs = 0;
  let autoGemStep = 0;

  function nowMs() {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now();
  }

  function ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        ctx = new AudioCtx();
        compressor = ctx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-16, ctx.currentTime);
        compressor.knee.setValueAtTime(18, ctx.currentTime);
        compressor.ratio.setValueAtTime(6, ctx.currentTime);
        compressor.attack.setValueAtTime(0.004, ctx.currentTime);
        compressor.release.setValueAtTime(0.14, ctx.currentTime);

        masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(muted ? 0 : 0.44, ctx.currentTime);

        masterGain.connect(compressor);
        compressor.connect(ctx.destination);
      } catch (_err) {
        ctx = null;
        return null;
      }
    }
    return ctx;
  }

  function getNoiseBuffer() {
    const audioCtx = ensureContext();
    if (!audioCtx) return null;
    if (!noiseBuffer) {
      const length = Math.floor(audioCtx.sampleRate * 1.0);
      noiseBuffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return noiseBuffer;
  }

  function canPlay() {
    if (muted) return false;
    const audioCtx = ensureContext();
    if (!audioCtx) return false;
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return true;
  }

  function playTone({
    type = 'square',
    startFreq = 440,
    endFreq = null,
    duration = 0.12,
    delay = 0,
    volume = 0.18,
    attack = 0.005,
    detune = 0,
    dest = null,
    filterType = null,
    filterFreq = 2200
  }) {
    if (!ctx || !masterGain) return;
    try {
      const t0 = ctx.currentTime + delay;
      const t1 = t0 + Math.max(0.015, duration);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, startFreq), t0);
      if (endFreq !== null && endFreq !== startFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t1);
      }
      if (detune) {
        osc.detune.setValueAtTime(detune, t0);
      }

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(Math.max(0.0002, volume), t0 + Math.min(attack, duration * 0.45));
      gain.gain.exponentialRampToValueAtTime(0.0001, t1);

      const target = dest || masterGain;
      if (filterType) {
        const filter = ctx.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.setValueAtTime(filterFreq, t0);
        osc.connect(filter);
        filter.connect(gain);
      } else {
        osc.connect(gain);
      }
      gain.connect(target);

      osc.start(t0);
      osc.stop(t1 + 0.02);
    } catch (_err) {
      // Ignore Web Audio scheduling errors in constrained contexts
    }
  }

  function playNoise({
    duration = 0.14,
    delay = 0,
    volume = 0.16,
    filterType = 'bandpass',
    startFreq = 1200,
    endFreq = null,
    q = 1.4,
    dest = null
  }) {
    if (!ctx || !masterGain) return;
    const buf = getNoiseBuffer();
    if (!buf) return;
    try {
      const t0 = ctx.currentTime + delay;
      const t1 = t0 + Math.max(0.015, duration);
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(Math.max(40, startFreq), t0);
      if (endFreq !== null && endFreq !== startFreq) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t1);
      }
      filter.Q.setValueAtTime(q, t0);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(Math.max(0.0002, volume), t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t1);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest || masterGain);

      src.start(t0);
      src.stop(t1 + 0.02);
    } catch (_err) {
      // Ignore
    }
  }

  function stopAnticipation() {
    if (!ctx || !anticipationBus) return;
    try {
      const now = ctx.currentTime;
      anticipationBus.gain.cancelScheduledValues(now);
      anticipationBus.gain.setValueAtTime(Math.max(0.0001, anticipationBus.gain.value), now);
      anticipationBus.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
    } catch (_err) {
      // Ignore
    }
    anticipationBus = null;
  }

  return {
    unlock() {
      const audioCtx = ensureContext();
      if (!audioCtx) return;
      try {
        if (audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
        getNoiseBuffer();
      } catch (_err) {
        // Ignore
      }
    },

    setMuted(flag) {
      muted = Boolean(flag);
      if (ctx && masterGain) {
        try {
          masterGain.gain.setTargetAtTime(muted ? 0 : 0.44, ctx.currentTime, 0.015);
        } catch (_err) {
          // Ignore
        }
      }
    },

    isMuted() {
      return muted;
    },

    playClaw() {
      if (!canPlay()) return;
      // Ferocious triple-claw retro swipe
      playNoise({
        duration: 0.14,
        volume: 0.2,
        filterType: 'bandpass',
        startFreq: 2600,
        endFreq: 520,
        q: 1.8
      });
      playTone({
        type: 'sawtooth',
        startFreq: 420,
        endFreq: 118,
        duration: 0.12,
        volume: 0.14,
        filterType: 'lowpass',
        filterFreq: 1400
      });
      playTone({
        type: 'triangle',
        startFreq: 760,
        endFreq: 230,
        duration: 0.09,
        delay: 0.02,
        volume: 0.11
      });
    },

    playFireball() {
      if (!canPlay()) return;
      playNoise({
        duration: 0.2,
        volume: 0.16,
        filterType: 'bandpass',
        startFreq: 520,
        endFreq: 1550,
        q: 1.1
      });
      playTone({
        type: 'sawtooth',
        startFreq: 230,
        endFreq: 510,
        duration: 0.09,
        volume: 0.11,
        filterType: 'lowpass',
        filterFreq: 1200
      });
      playTone({
        type: 'triangle',
        startFreq: 460,
        endFreq: 170,
        duration: 0.14,
        delay: 0.05,
        volume: 0.1
      });
    },

    playExplosion() {
      if (!canPlay()) return;
      // Punchy PS1 low-end thump + roaring crackle
      playTone({
        type: 'sine',
        startFreq: 150,
        endFreq: 32,
        duration: 0.34,
        volume: 0.34
      });
      playTone({
        type: 'sawtooth',
        startFreq: 95,
        endFreq: 28,
        duration: 0.26,
        volume: 0.16,
        filterType: 'lowpass',
        filterFreq: 420
      });
      playNoise({
        duration: 0.34,
        volume: 0.26,
        filterType: 'lowpass',
        startFreq: 1400,
        endFreq: 140,
        q: 0.8
      });
    },

    playLightning() {
      if (!canPlay()) return;
      // High-voltage crackling bolt from the sky
      playNoise({
        duration: 0.22,
        volume: 0.24,
        filterType: 'highpass',
        startFreq: 2200,
        endFreq: 680,
        q: 0.9
      });
      playTone({
        type: 'sawtooth',
        startFreq: 1760,
        endFreq: 280,
        duration: 0.11,
        volume: 0.16
      });
      playTone({
        type: 'square',
        startFreq: 1240,
        endFreq: 190,
        duration: 0.12,
        delay: 0.045,
        volume: 0.12
      });
      playTone({
        type: 'sine',
        startFreq: 110,
        endFreq: 42,
        duration: 0.24,
        delay: 0.03,
        volume: 0.22
      });
    },

    playAxe() {
      if (!canPlay()) return;
      // Heavy spinning boomerang whoosh
      playNoise({
        duration: 0.18,
        volume: 0.14,
        filterType: 'bandpass',
        startFreq: 920,
        endFreq: 460,
        q: 2.2
      });
      playTone({
        type: 'triangle',
        startFreq: 210,
        endFreq: 310,
        duration: 0.09,
        volume: 0.14
      });
      playTone({
        type: 'triangle',
        startFreq: 310,
        endFreq: 165,
        duration: 0.11,
        delay: 0.08,
        volume: 0.12
      });
    },

    playBladeHit() {
      if (!canPlay()) return;
      // Sharp bone-steel metallic ping
      playTone({
        type: 'triangle',
        startFreq: 1040,
        endFreq: 760,
        duration: 0.065,
        volume: 0.12
      });
      playTone({
        type: 'square',
        startFreq: 1580,
        endFreq: 1180,
        duration: 0.045,
        volume: 0.06,
        filterType: 'highpass',
        filterFreq: 900
      });
    },

    playEnemyHit() {
      if (!canPlay()) return;
      const t = nowMs();
      if (t - lastEnemyHitMs < 42) return;
      lastEnemyHitMs = t;

      playTone({
        type: 'square',
        startFreq: 195 + Math.random() * 35,
        endFreq: 88,
        duration: 0.06,
        volume: 0.11,
        filterType: 'lowpass',
        filterFreq: 1100
      });
    },

    playEnemyDeath() {
      if (!canPlay()) return;
      const t = nowMs();
      if (t - lastEnemyDeathMs < 48) return;
      lastEnemyDeathMs = t;

      playTone({
        type: 'square',
        startFreq: 340,
        endFreq: 92,
        duration: 0.11,
        volume: 0.12,
        filterType: 'lowpass',
        filterFreq: 1400
      });
      playNoise({
        duration: 0.08,
        volume: 0.09,
        filterType: 'bandpass',
        startFreq: 1450,
        endFreq: 420,
        q: 1.5
      });
    },

    playJump() {
      if (!canPlay()) return;
      playTone({
        type: 'triangle',
        startFreq: 185,
        endFreq: 470,
        duration: 0.13,
        volume: 0.18
      });
      playTone({
        type: 'square',
        startFreq: 240,
        endFreq: 540,
        duration: 0.09,
        delay: 0.015,
        volume: 0.07,
        filterType: 'lowpass',
        filterFreq: 1600
      });
    },

    playRoll() {
      if (!canPlay()) return;
      // Crisp bullet-hell dodge whoosh + agile shimmer
      playNoise({
        duration: 0.22,
        volume: 0.22,
        filterType: 'bandpass',
        startFreq: 1900,
        endFreq: 380,
        q: 1.5
      });
      playTone({
        type: 'triangle',
        startFreq: 340,
        endFreq: 135,
        duration: 0.15,
        volume: 0.13
      });
      playTone({
        type: 'sine',
        startFreq: 780,
        endFreq: 1320,
        duration: 0.085,
        delay: 0.015,
        volume: 0.075
      });
    },

    playEnemyShoot() {
      if (!canPlay()) return;
      const t = nowMs();
      if (t - lastEnemyShootMs < 55) return;
      lastEnemyShootMs = t;

      // Retro arcane orb/laser pew
      playTone({
        type: 'square',
        startFreq: 760 + Math.random() * 60,
        endFreq: 205,
        duration: 0.13,
        volume: 0.11,
        filterType: 'lowpass',
        filterFreq: 2100
      });
      playTone({
        type: 'triangle',
        startFreq: 390,
        endFreq: 145,
        duration: 0.14,
        delay: 0.01,
        volume: 0.09
      });
    },

    playGem(pitchStep) {
      if (!canPlay()) return;
      const t = nowMs();
      if (t - lastGemMs < 26) return;

      let idx;
      if (typeof pitchStep === 'number' && Number.isFinite(pitchStep)) {
        idx = Math.max(0, Math.floor(pitchStep));
      } else {
        if (t - lastGemMs < 580) {
          autoGemStep = Math.min(GEM_PENTATONIC_HZ.length - 1, autoGemStep + 1);
        } else {
          autoGemStep = 0;
        }
        idx = autoGemStep;
      }
      lastGemMs = t;

      const clampedIdx = Math.min(GEM_PENTATONIC_HZ.length - 1, idx);
      const baseHz = GEM_PENTATONIC_HZ[clampedIdx];

      // Sparkling pentatonic gem chime
      playTone({
        type: 'triangle',
        startFreq: baseHz,
        endFreq: baseHz * 1.015,
        duration: 0.125,
        volume: 0.15,
        attack: 0.004
      });
      playTone({
        type: 'sine',
        startFreq: baseHz * 2,
        endFreq: baseHz * 2.01,
        duration: 0.095,
        delay: 0.012,
        volume: 0.065,
        attack: 0.004
      });
    },

    playLevelUp() {
      if (!canPlay()) return;
      // Classic triumphant RPG major-9 arpeggio
      const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
      notes.forEach((hz, i) => {
        const delay = i * 0.072;
        const isLast = i === notes.length - 1;
        playTone({
          type: 'square',
          startFreq: hz,
          duration: isLast ? 0.34 : 0.14,
          delay,
          volume: isLast ? 0.14 : 0.11,
          filterType: 'lowpass',
          filterFreq: 3200
        });
        playTone({
          type: 'triangle',
          startFreq: hz * 0.5,
          duration: isLast ? 0.38 : 0.14,
          delay,
          volume: isLast ? 0.16 : 0.1
        });
      });
    },

    playBarrelBreak() {
      if (!canPlay()) return;
      // Woody crunch & shatter
      playTone({
        type: 'triangle',
        startFreq: 175,
        endFreq: 58,
        duration: 0.14,
        volume: 0.22
      });
      playNoise({
        duration: 0.16,
        volume: 0.2,
        filterType: 'bandpass',
        startFreq: 980,
        endFreq: 340,
        q: 1.4
      });
      playNoise({
        duration: 0.09,
        delay: 0.035,
        volume: 0.13,
        filterType: 'highpass',
        startFreq: 1650,
        endFreq: 800,
        q: 1.0
      });
    },

    playPotion() {
      if (!canPlay()) return;
      // Sparkling bright heal cascade
      const notes = [659.25, 830.61, 987.77, 1318.51];
      notes.forEach((hz, i) => {
        playTone({
          type: 'sine',
          startFreq: hz,
          endFreq: hz * 1.03,
          duration: 0.16,
          delay: i * 0.055,
          volume: 0.15
        });
        playTone({
          type: 'triangle',
          startFreq: hz * 1.5,
          duration: 0.1,
          delay: i * 0.055 + 0.02,
          volume: 0.06
        });
      });
    },

    playMagnet() {
      if (!canPlay()) return;
      // Sweeping magical vacuum shimmer
      playTone({
        type: 'sine',
        startFreq: 220,
        endFreq: 960,
        duration: 0.42,
        volume: 0.18
      });
      playTone({
        type: 'triangle',
        startFreq: 330,
        endFreq: 1440,
        duration: 0.4,
        delay: 0.04,
        volume: 0.11
      });
      playTone({
        type: 'square',
        startFreq: 440,
        endFreq: 1760,
        duration: 0.34,
        delay: 0.08,
        volume: 0.06,
        filterType: 'bandpass',
        filterFreq: 1400
      });
    },

    playBossHorn() {
      if (!canPlay()) return;
      // Dramatic ominous low war-horn brass blast
      playTone({
        type: 'sawtooth',
        startFreq: 98.0, // G2
        endFreq: 92.5,
        duration: 0.92,
        volume: 0.2,
        attack: 0.09,
        filterType: 'lowpass',
        filterFreq: 540
      });
      playTone({
        type: 'sawtooth',
        startFreq: 146.83, // D3 (ominous fifth)
        endFreq: 138.59,
        duration: 0.88,
        delay: 0.03,
        volume: 0.15,
        detune: 8,
        attack: 0.1,
        filterType: 'lowpass',
        filterFreq: 720
      });
      playTone({
        type: 'sine',
        startFreq: 49.0, // G1 sub rumble
        endFreq: 46.25,
        duration: 0.96,
        volume: 0.24,
        attack: 0.08
      });
    },

    playPlayerHurt() {
      if (!canPlay()) return;
      playTone({
        type: 'sawtooth',
        startFreq: 215,
        endFreq: 68,
        duration: 0.18,
        volume: 0.24,
        filterType: 'lowpass',
        filterFreq: 920
      });
      playNoise({
        duration: 0.12,
        volume: 0.16,
        filterType: 'lowpass',
        startFreq: 900,
        endFreq: 220
      });
    },

    playChestAnticipation() {
      if (!canPlay()) return;
      stopAnticipation();

      try {
        anticipationBus = ctx.createGain();
        anticipationBus.gain.setValueAtTime(1.0, ctx.currentTime);
        anticipationBus.connect(masterGain);
      } catch (_err) {
        anticipationBus = null;
        return;
      }

      const bus = anticipationBus;
      // Exciting ~1.3s accelerating rising retro arpeggio buildup
      let offset = 0;
      for (let i = 0; i < ANTICIPATION_NOTES_HZ.length; i++) {
        const hz = ANTICIPATION_NOTES_HZ[i];
        const progress = i / (ANTICIPATION_NOTES_HZ.length - 1);
        const stepDur = 0.115 - progress * 0.048; // Accelerates from 115ms -> 67ms
        const vol = 0.09 + progress * 0.09;

        playTone({
          type: 'square',
          startFreq: hz,
          endFreq: hz * 1.02,
          duration: stepDur * 1.35,
          delay: offset,
          volume: vol,
          attack: 0.006,
          filterType: 'lowpass',
          filterFreq: 1800 + progress * 2600,
          dest: bus
        });
        playTone({
          type: 'triangle',
          startFreq: hz * 0.5,
          duration: stepDur * 1.4,
          delay: offset,
          volume: vol * 0.85,
          attack: 0.006,
          dest: bus
        });

        // Subtle sparkle overtone in second half of buildup
        if (i >= 7) {
          playTone({
            type: 'sine',
            startFreq: hz * 2,
            duration: stepDur * 1.1,
            delay: offset + 0.015,
            volume: 0.055 * progress,
            dest: bus
          });
        }
        offset += stepDur;
      }

      // Rising shimmer swell underneath (~1.28s)
      playTone({
        type: 'triangle',
        startFreq: 196,
        endFreq: 784,
        duration: 1.28,
        volume: 0.085,
        attack: 0.15,
        dest: bus
      });
    },

    playChestReveal(isTriple = false) {
      if (!canPlay()) return;
      stopAnticipation();

      // Joyful lid-pop sparkle burst
      playNoise({
        duration: 0.14,
        volume: 0.14,
        filterType: 'highpass',
        startFreq: 2600,
        endFreq: 1200,
        q: 1.0
      });

      if (isTriple) {
        // GRAND LUCKY x3 CELEBRATORY RETRO FANFARE!
        const chords = [
          { delay: 0.0, dur: 0.18, notes: [523.25, 659.25, 783.99], bass: 261.63 },        // C major
          { delay: 0.15, dur: 0.18, notes: [698.46, 880.0, 1046.5], bass: 349.23 },        // F major
          { delay: 0.3, dur: 0.2, notes: [783.99, 987.77, 1174.66], bass: 392.0 },         // G major
          { delay: 0.48, dur: 0.72, notes: [523.25, 659.25, 783.99, 1046.5, 1318.51], bass: 261.63 } // Grand C major9
        ];

        chords.forEach((chord, idx) => {
          const isFinal = idx === chords.length - 1;
          playTone({
            type: 'triangle',
            startFreq: chord.bass,
            duration: chord.dur * 1.15,
            delay: chord.delay,
            volume: isFinal ? 0.24 : 0.18,
            attack: 0.01
          });
          chord.notes.forEach((hz, nIdx) => {
            playTone({
              type: 'square',
              startFreq: hz,
              duration: chord.dur,
              delay: chord.delay + nIdx * 0.012,
              volume: isFinal ? 0.12 : 0.1,
              detune: (nIdx % 2 === 0 ? -4 : 4),
              filterType: 'lowpass',
              filterFreq: 3800
            });
            playTone({
              type: 'triangle',
              startFreq: hz * 2,
              duration: chord.dur * 0.85,
              delay: chord.delay + nIdx * 0.014,
              volume: isFinal ? 0.06 : 0.04
            });
          });
        });

        // Glittering high-register victory harp cascade
        const sparkles = [1046.5, 1318.51, 1567.98, 2093.0, 2637.02, 3135.96];
        sparkles.forEach((hz, i) => {
          playTone({
            type: 'sine',
            startFreq: hz,
            duration: 0.28,
            delay: 0.54 + i * 0.055,
            volume: 0.085
          });
        });
      } else {
        // JOYOUS STANDARD CHEST MULTI-CHORD RETRO FANFARE!
        const chords = [
          { delay: 0.0, dur: 0.16, notes: [392.0, 493.88, 587.33], bass: 196.0 },         // G major
          { delay: 0.14, dur: 0.16, notes: [440.0, 554.37, 659.25], bass: 220.0 },        // A major
          { delay: 0.29, dur: 0.56, notes: [523.25, 659.25, 783.99, 1046.5], bass: 261.63 } // C major
        ];

        chords.forEach((chord, idx) => {
          const isFinal = idx === chords.length - 1;
          playTone({
            type: 'triangle',
            startFreq: chord.bass,
            duration: chord.dur * 1.15,
            delay: chord.delay,
            volume: isFinal ? 0.21 : 0.16
          });
          chord.notes.forEach((hz, nIdx) => {
            playTone({
              type: 'square',
              startFreq: hz,
              duration: chord.dur,
              delay: chord.delay + nIdx * 0.01,
              volume: isFinal ? 0.11 : 0.09,
              filterType: 'lowpass',
              filterFreq: 3400
            });
          });
        });

        // Cheerful top chime gliss
        [1046.5, 1318.51, 1567.98, 2093.0].forEach((hz, i) => {
          playTone({
            type: 'sine',
            startFreq: hz,
            duration: 0.22,
            delay: 0.34 + i * 0.055,
            volume: 0.075
          });
        });
      }
    },

    playVictory() {
      if (!canPlay()) return;
      stopAnticipation();
      // Heroic multi-note RPG boss-slain anthem
      const melody = [
        { hz: 523.25, t: 0.0, dur: 0.14 },
        { hz: 659.25, t: 0.13, dur: 0.14 },
        { hz: 783.99, t: 0.26, dur: 0.16 },
        { hz: 1046.5, t: 0.42, dur: 0.24 },
        { hz: 987.77, t: 0.66, dur: 0.14 },
        { hz: 1046.5, t: 0.8, dur: 0.18 },
        { hz: 1174.66, t: 0.98, dur: 0.18 },
        { hz: 1318.51, t: 1.16, dur: 0.62 }
      ];
      melody.forEach((m) => {
        playTone({
          type: 'square',
          startFreq: m.hz,
          duration: m.dur,
          delay: m.t,
          volume: 0.12,
          filterType: 'lowpass',
          filterFreq: 3400
        });
        playTone({
          type: 'triangle',
          startFreq: m.hz * 0.5,
          duration: m.dur * 1.1,
          delay: m.t,
          volume: 0.14
        });
      });
      // Final warm triumph chord
      [261.63, 392.0, 523.25, 659.25, 1046.5].forEach((hz) => {
        playTone({
          type: 'triangle',
          startFreq: hz,
          duration: 0.72,
          delay: 1.16,
          volume: 0.1
        });
      });
    },

    playGameOver() {
      if (!canPlay()) return;
      stopAnticipation();
      // Somber descending retro minor cadence
      const notes = [
        { hz: 329.63, t: 0.0, dur: 0.24 },  // E4
        { hz: 293.66, t: 0.22, dur: 0.24 }, // D4
        { hz: 261.63, t: 0.44, dur: 0.24 }, // C4
        { hz: 246.94, t: 0.66, dur: 0.28 }, // B3
        { hz: 220.0, t: 0.92, dur: 0.65 }   // A3
      ];
      notes.forEach((n) => {
        playTone({
          type: 'sawtooth',
          startFreq: n.hz,
          endFreq: n.hz * 0.985,
          duration: n.dur,
          delay: n.t,
          volume: 0.12,
          filterType: 'lowpass',
          filterFreq: 1200
        });
        playTone({
          type: 'triangle',
          startFreq: n.hz * 0.5,
          duration: n.dur * 1.1,
          delay: n.t,
          volume: 0.14
        });
      });
    },

    playClick() {
      if (!canPlay()) return;
      playTone({
        type: 'triangle',
        startFreq: 680,
        endFreq: 980,
        duration: 0.045,
        volume: 0.14
      });
    }
  };
}
