// ASMR Web Audio synthesizer for "Renkli Üçlü Taşlar"
// Zero external audio assets — pure tactile ceramic, bamboo marimba, kalimba, bubble & chime synthesis.

const PENTATONIC_HZ = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.00, // A5
  1046.50, // C6
  1174.66, // D6
  1318.51, // E6
  1567.98, // G6
  1760.00, // A6
  2093.00, // C7
  2349.32, // D7
];

export function createAsmrAudio() {
  let ctx = null;
  let masterGain = null;
  let compressor = null;
  let noiseBuffer = null;
  let muted = false;

  function ensureContext() {
    if (ctx) return ctx;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.14;

      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.88;

      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Pre-generate a short smooth noise buffer for tactile ceramic/air micro-clicks
      const length = Math.floor(ctx.sampleRate * 0.25);
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.72 * b0 + 0.28 * white; // slightly warmed pink-ish noise
        data[i] = b0;
      }
      return ctx;
    } catch {
      ctx = null;
      return null;
    }
  }

  function readyContext() {
    if (muted) return null;
    const ac = ensureContext();
    if (!ac) return null;
    if (ac.state === 'suspended') {
      try {
        ac.resume().catch(() => {});
      } catch {
        // Ignore autoplay restrictions until user gesture
      }
    }
    return ac;
  }

  function unlock() {
    const ac = ensureContext();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') {
        ac.resume().catch(() => {});
      }
      // Silent 1-sample trigger to reliably unlock Safari / mobile WebAudio
      const buf = ac.createBuffer(1, 1, ac.sampleRate);
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.connect(ac.destination);
      src.start(0);
    } catch {
      // Ignore safely
    }
  }

  function setMuted(val) {
    muted = Boolean(val);
    if (ctx && masterGain) {
      const now = ctx.currentTime;
      try {
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setTargetAtTime(muted ? 0 : 0.88, now, 0.015);
      } catch {
        masterGain.gain.value = muted ? 0 : 0.88;
      }
    }
  }

  function isMuted() {
    return muted;
  }

  function playNoiseBurst(ac, startTime, duration, freq, q, peakGain) {
    if (!noiseBuffer || !compressor) return;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, startTime);
    filter.Q.setValueAtTime(q, startTime);

    const env = ac.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(compressor);

    src.start(startTime);
    src.stop(startTime + duration + 0.01);
  }

  function playTone(ac, {
    type = 'sine',
    startTime,
    freqStart,
    freqEnd = freqStart,
    duration = 0.16,
    attack = 0.004,
    gain = 0.18,
    filterFreq = null,
  }) {
    if (!compressor) return;
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration * 0.85);
    }

    const env = ac.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gain, startTime + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    if (filterFreq) {
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(filterFreq, startTime);
      osc.connect(lp);
      lp.connect(env);
    } else {
      osc.connect(env);
    }

    env.connect(compressor);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  function playKalimbaNote(ac, startTime, freq, gain = 0.16, duration = 0.34) {
    // Warm fundamental sine
    playTone(ac, {
      type: 'sine',
      startTime,
      freqStart: freq,
      duration,
      attack: 0.005,
      gain,
    });
    // Soft glassy marimba harmonic (2x octave shimmer)
    playTone(ac, {
      type: 'sine',
      startTime,
      freqStart: freq * 2,
      duration: duration * 0.55,
      attack: 0.003,
      gain: gain * 0.24,
    });
    // Subtle wooden/glass mallet overtone (~2.76x, very fast decay)
    playTone(ac, {
      type: 'triangle',
      startTime,
      freqStart: freq * 2.756,
      duration: Math.min(0.055, duration * 0.2),
      attack: 0.002,
      gain: gain * 0.11,
      filterFreq: 4200,
    });
  }

  // 1. Crisp warm ceramic/bamboo marimba "tok" + delicate glass micro-click
  function playTileTap() {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;
    const jitter = 0.97 + Math.random() * 0.06;

    // Warm hollow bamboo/ceramic body "tok"
    playTone(ac, {
      type: 'triangle',
      startTime: now,
      freqStart: 540 * jitter,
      freqEnd: 315 * jitter,
      duration: 0.075,
      attack: 0.002,
      gain: 0.22,
      filterFreq: 1600,
    });
    // Soft sine resonance core
    playTone(ac, {
      type: 'sine',
      startTime: now,
      freqStart: 690 * jitter,
      freqEnd: 460 * jitter,
      duration: 0.055,
      attack: 0.002,
      gain: 0.14,
    });
    // Delicate glass micro-click
    playTone(ac, {
      type: 'sine',
      startTime: now,
      freqStart: 1920 * jitter,
      freqEnd: 1560 * jitter,
      duration: 0.032,
      attack: 0.001,
      gain: 0.055,
    });
    playNoiseBurst(ac, now, 0.018, 3400 * jitter, 3.8, 0.065);
  }

  // 2. Soft velvety pop when tile snaps into tray
  function playTileLand() {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;
    const jitter = 0.98 + Math.random() * 0.05;

    // Velvety upward bubble-settle pop
    playTone(ac, {
      type: 'sine',
      startTime: now,
      freqStart: 245 * jitter,
      freqEnd: 455 * jitter,
      duration: 0.068,
      attack: 0.004,
      gain: 0.17,
    });
    // Gentle warm cushion thud
    playTone(ac, {
      type: 'sine',
      startTime: now,
      freqStart: 195 * jitter,
      freqEnd: 120 * jitter,
      duration: 0.055,
      attack: 0.003,
      gain: 0.13,
      filterFreq: 520,
    });
  }

  // 3. Sparkling bubble-pop + ascending pentatonic kalimba triad rising with combo
  function playMatch(combo = 1) {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;
    const safeCombo = Math.max(1, Math.floor(Number(combo) || 1));
    const baseIdx = Math.min(safeCombo - 1, 6);

    // Sparkling double bubble-pop upfront
    playTone(ac, {
      type: 'sine',
      startTime: now,
      freqStart: 420 + baseIdx * 45,
      freqEnd: 880 + baseIdx * 90,
      duration: 0.075,
      attack: 0.003,
      gain: 0.14,
    });
    playTone(ac, {
      type: 'sine',
      startTime: now + 0.042,
      freqStart: 560 + baseIdx * 55,
      freqEnd: 1180 + baseIdx * 110,
      duration: 0.07,
      attack: 0.003,
      gain: 0.11,
    });

    // Ascending pentatonic glass-marimba / kalimba triad
    const triadOffsets = [0, 2, 4];
    triadOffsets.forEach((step, i) => {
      const idx = Math.min(PENTATONIC_HZ.length - 1, baseIdx + step);
      const freq = PENTATONIC_HZ[idx];
      const t = now + 0.025 + i * 0.058;
      playKalimbaNote(ac, t, freq, 0.18 - i * 0.015, 0.36 + i * 0.07);
    });

    // Extra shimmering high sparkle chime on combo >= 2
    if (safeCombo >= 2) {
      const topIdx = Math.min(PENTATONIC_HZ.length - 1, baseIdx + 5);
      playKalimbaNote(ac, now + 0.2, PENTATONIC_HZ[topIdx], 0.12, 0.48);
    }
  }

  // 4. Gentle shimmering wind-chime / bell arpeggio
  function playHint() {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;
    const notes = [783.99, 987.77, 1174.66, 1567.98]; // G5, B5, D6, G6
    notes.forEach((freq, i) => {
      const t = now + i * 0.062;
      playTone(ac, {
        type: 'sine',
        startTime: t,
        freqStart: freq,
        duration: 0.42,
        attack: 0.006,
        gain: 0.11 - i * 0.01,
      });
      playTone(ac, {
        type: 'sine',
        startTime: t,
        freqStart: freq * 2,
        duration: 0.22,
        attack: 0.004,
        gain: 0.04,
      });
    });
  }

  // 5. Soft airy reverse pop
  function playUndo() {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;

    playTone(ac, {
      type: 'sine',
      startTime: now,
      freqStart: 560,
      freqEnd: 290,
      duration: 0.11,
      attack: 0.018,
      gain: 0.15,
    });
    playTone(ac, {
      type: 'sine',
      startTime: now + 0.045,
      freqStart: 360,
      freqEnd: 460,
      duration: 0.07,
      attack: 0.006,
      gain: 0.09,
    });
    playNoiseBurst(ac, now + 0.01, 0.065, 1350, 2.2, 0.045);
  }

  // 6. Cascading rhythmic wooden tile clatter
  function playShuffle() {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;
    const freqs = [340, 420, 385, 495, 450, 560, 620];
    let offset = 0;

    freqs.forEach((f, i) => {
      const t = now + offset;
      const accent = i === freqs.length - 1 ? 0.16 : 0.11 + (i % 2) * 0.03;
      playTone(ac, {
        type: 'triangle',
        startTime: t,
        freqStart: f * 1.18,
        freqEnd: f * 0.78,
        duration: 0.055,
        attack: 0.002,
        gain: accent,
        filterFreq: 1850,
      });
      playNoiseBurst(ac, t, 0.016, 2600 + i * 160, 3.2, 0.045);
      offset += 0.036 + (i % 2) * 0.01;
    });
  }

  // 7. Soft muted dampened tap (never harsh)
  function playBlocked() {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;

    playTone(ac, {
      type: 'sine',
      startTime: now,
      freqStart: 205,
      freqEnd: 140,
      duration: 0.06,
      attack: 0.004,
      gain: 0.13,
      filterFreq: 420,
    });
    playTone(ac, {
      type: 'sine',
      startTime: now + 0.055,
      freqStart: 170,
      freqEnd: 122,
      duration: 0.055,
      attack: 0.004,
      gain: 0.09,
      filterFreq: 360,
    });
  }

  // 8. Warm sparkling celebration chime melody
  function playWin() {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;
    const melody = [
      { f: 523.25, t: 0.00, g: 0.16, d: 0.38 }, // C5
      { f: 659.25, t: 0.08, g: 0.16, d: 0.38 }, // E5
      { f: 783.99, t: 0.16, g: 0.17, d: 0.42 }, // G5
      { f: 987.77, t: 0.24, g: 0.16, d: 0.45 }, // B5
      { f: 1174.66, t: 0.33, g: 0.15, d: 0.52 }, // D6
      { f: 1567.98, t: 0.43, g: 0.16, d: 0.68 }, // G6
    ];
    melody.forEach((n) => {
      playKalimbaNote(ac, now + n.t, n.f, n.g, n.d);
    });

    // Warm final C-major shimmering bloom
    const chordTime = now + 0.52;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      playTone(ac, {
        type: 'sine',
        startTime: chordTime + i * 0.015,
        freqStart: freq,
        duration: 0.85,
        attack: 0.02,
        gain: 0.09,
      });
    });
  }

  // 9. Gentle soft descending marimba notes
  function playLose() {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;
    const notes = [392.00, 349.23, 293.66, 261.63]; // G4, F4, D4, C4
    notes.forEach((freq, i) => {
      const t = now + i * 0.135;
      playTone(ac, {
        type: 'triangle',
        startTime: t,
        freqStart: freq,
        freqEnd: freq * 0.985,
        duration: 0.34,
        attack: 0.008,
        gain: 0.15 - i * 0.012,
        filterFreq: 950,
      });
      playTone(ac, {
        type: 'sine',
        startTime: t,
        freqStart: freq * 0.5,
        duration: 0.32,
        attack: 0.01,
        gain: 0.07,
      });
    });
  }

  return {
    unlock,
    setMuted,
    isMuted,
    playTileTap,
    playTileLand,
    playMatch,
    playHint,
    playUndo,
    playShuffle,
    playBlocked,
    playWin,
    playLose,
  };
}
