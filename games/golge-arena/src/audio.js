// 8-Bit Retro Chiptune Boss Music & SFX Synthesizer for "Gölge Arena"
// Zero external assets — pure Web Audio API pulse/triangle/noise synthesis, fully Node-safe.

const NOTE_FREQ = {
  D1: 36.71, E1: 41.20, F1: 43.65, G1: 49.00, A1: 55.00, Bb1: 58.27, C2: 65.41,
  D2: 73.42, E2: 82.41, F2: 87.31, G2: 98.00, Ab2: 103.83, A2: 110.00, Bb2: 116.54, B2: 123.47, C3: 130.81, Cs3: 138.59,
  D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.00, G3: 196.00, Ab3: 207.65, A3: 220.00, Bb3: 233.08, B3: 246.94, C4: 261.63, Cs4: 277.18,
  D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Ab4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88, C5: 523.25, Cs5: 554.37,
  D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Ab5: 830.61, A5: 880.00, Bb5: 932.33, B5: 987.77, C6: 1046.50, Cs6: 1108.73,
  D6: 1174.66, E6: 1318.51, F6: 1396.91, G6: 1567.98, A6: 1760.00,
};

// Ascending pentatonic/minor-heroic frequencies for addictive Graze combos
const GRAZE_SCALE = [
  587.33, // D5
  698.46, // F5
  783.99, // G5
  880.00, // A5
  1046.50, // C6
  1174.66, // D6
  1318.51, // E6
  1396.91, // F6
  1567.98, // G6
  1760.00, // A6
  2093.00, // C7
  2349.32, // D7
];

// 32-step (2-bar, 16th note) chiptune boss patterns in D minor
const PHASE_TRACKS = {
  1: {
    bpm: 132,
    lead: [
      'D5', null, 'D5', null, 'A5', null, null, 'Ab5',
      null, 'G5', null, 'F5', 'D5', 'F5', 'G5', null,
      'C5', null, 'C5', null, 'A5', null, null, 'Ab5',
      null, 'G5', null, 'F5', 'E5', 'F5', 'E5', 'C5',
    ],
    harmony: [
      null, null, null, null, 'F4', null, null, null,
      null, 'E4', null, 'D4', null, null, null, null,
      null, null, null, null, 'E4', null, null, null,
      null, 'D4', null, 'C4', null, null, null, null,
    ],
    bass: [
      'D2', null, 'D3', null, 'D2', null, 'D3', null,
      'Bb1', null, 'Bb2', null, 'Bb1', null, 'Bb2', null,
      'G1', null, 'G2', null, 'G1', null, 'G2', null,
      'A1', null, 'A2', null, 'A1', 'C2', 'Cs3', null,
    ],
    arp: [
      'D4', 'F4', 'A4', 'F4', 'D4', 'F4', 'A4', 'F4',
      'Bb3', 'D4', 'F4', 'D4', 'Bb3', 'D4', 'F4', 'D4',
      'G3', 'Bb3', 'D4', 'Bb3', 'G3', 'Bb3', 'D4', 'Bb3',
      'A3', 'Cs4', 'E4', 'A4', 'E4', 'Cs4', 'A3', null,
    ],
    drums: [
      'K', '.', 'H', '.', 'S', '.', 'H', '.',
      'K', '.', 'H', 'K', 'S', '.', 'H', '.',
      'K', '.', 'H', '.', 'S', '.', 'H', '.',
      'K', 'K', 'H', '.', 'S', '.', 'S', 'H',
    ],
    arpGain: 0.045,
    leadGain: 0.115,
  },
  2: {
    bpm: 150,
    lead: [
      'D5', 'F5', 'A5', null, 'Bb5', 'A5', 'G5', 'F5',
      'G5', null, 'F5', 'E5', 'D5', null, 'A4', 'D5',
      'F5', 'G5', 'A5', null, 'C6', 'Bb5', 'A5', 'G5',
      'A5', null, 'E5', 'G5', 'Cs5', 'E5', 'A5', null,
    ],
    harmony: [
      'A4', null, 'F4', null, 'G4', null, 'E4', null,
      'E4', null, 'D4', null, 'A3', null, null, null,
      'D4', null, 'F4', null, 'A4', null, 'G4', null,
      'E4', null, 'Cs4', null, 'A3', null, 'E4', null,
    ],
    bass: [
      'D2', 'D2', 'D3', 'D2', 'D2', 'F2', 'G2', 'A2',
      'Bb1', 'Bb1', 'Bb2', 'Bb1', 'Bb1', 'A1', 'G1', 'F1',
      'G1', 'G1', 'G2', 'G1', 'G1', 'Bb1', 'C2', 'D2',
      'A1', 'A1', 'A2', 'A1', 'Cs3', 'A2', 'G2', 'E2',
    ],
    arp: [
      'D4', 'A4', 'F4', 'A4', 'D5', 'A4', 'F4', 'D4',
      'Bb3', 'F4', 'D4', 'F4', 'Bb4', 'F4', 'D4', 'Bb3',
      'G3', 'D4', 'Bb3', 'D4', 'G4', 'D4', 'Bb3', 'G3',
      'A3', 'E4', 'Cs4', 'E4', 'A4', 'G4', 'E4', 'Cs4',
    ],
    drums: [
      'K', 'H', 'H', 'K', 'S', 'H', 'H', '.',
      'K', 'H', 'K', 'H', 'S', 'H', 'K', 'H',
      'K', 'H', 'H', 'K', 'S', 'H', 'H', 'K',
      'K', 'H', 'S', 'H', 'S', 'K', 'S', 'S',
    ],
    arpGain: 0.062,
    leadGain: 0.125,
  },
  3: {
    bpm: 168,
    lead: [
      'D6', null, 'A5', 'D6', 'F6', 'E6', 'D6', 'C6',
      'Bb5', 'A5', 'G5', 'A5', 'Bb5', 'C6', 'D6', null,
      'E6', 'D6', 'C6', 'Bb5', 'A5', 'G5', 'F5', 'E5',
      'F5', 'G5', 'A5', 'Bb5', 'Cs6', 'A5', 'E6', 'D6',
    ],
    harmony: [
      'A5', null, 'F5', 'A5', 'D6', 'C6', 'Bb5', 'A5',
      'G5', 'F5', 'E5', 'F5', 'G5', 'A5', 'Bb5', null,
      'C6', 'Bb5', 'A5', 'G5', 'F5', 'E5', 'D5', 'Cs5',
      'D5', 'E5', 'F5', 'G5', 'A5', 'E5', 'Cs6', 'A5',
    ],
    bass: [
      'D2', 'D3', 'D2', 'D3', 'F2', 'F3', 'D2', 'D3',
      'Bb1', 'Bb2', 'Bb1', 'Bb2', 'C2', 'C3', 'Bb1', 'Bb2',
      'G1', 'G2', 'G1', 'G2', 'Bb1', 'Bb2', 'G1', 'G2',
      'A1', 'A2', 'Cs3', 'A2', 'A1', 'E2', 'A2', 'Cs3',
    ],
    arp: [
      'D4', 'F4', 'A4', 'D5', 'A4', 'F4', 'D4', 'A4',
      'Bb3', 'D4', 'F4', 'Bb4', 'F4', 'D4', 'Bb3', 'F4',
      'G3', 'Bb3', 'D4', 'G4', 'D4', 'Bb3', 'G3', 'D4',
      'A3', 'Cs4', 'E4', 'A4', 'Cs5', 'A4', 'E4', 'Cs4',
    ],
    drums: [
      'K', 'H', 'K', 'H', 'S', 'H', 'K', 'H',
      'K', 'K', 'H', 'K', 'S', 'H', 'S', 'H',
      'K', 'H', 'K', 'H', 'S', 'H', 'K', 'K',
      'K', 'S', 'K', 'S', 'S', 'K', 'S', 'C',
    ],
    arpGain: 0.072,
    leadGain: 0.132,
  },
};

function createPulseWave(ac, duty = 0.25) {
  const harmonics = 28;
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);
  for (let n = 1; n <= harmonics; n++) {
    // Fourier series for pulse wave with duty cycle d:
    // b_n = (2 / (n * pi)) * sin(n * pi * d)
    real[n] = 0;
    imag[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
  }
  return ac.createPeriodicWave(real, imag, { disableNormalization: false });
}

export function createRetroAudio() {
  let ctx = null;
  let masterGain = null;
  let musicGain = null;
  let sfxGain = null;
  let compressor = null;
  let noiseBuffer = null;
  let pulse25 = null;
  let pulse12 = null;

  let muted = false;
  let musicPlaying = false;
  let musicWanted = false;
  let currentPhase = 1;
  let schedulerId = null;
  let nextStepTime = 0;
  let stepIndex = 0;

  // Rate-limiting timestamps (in seconds of AudioContext time) to avoid stacking identical SFX
  const lastSfxTime = {
    warn: -1,
    laser: -1,
    bullet: -1,
    graze: -1,
  };

  function ensureContext() {
    if (ctx) return ctx;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      ctx = new AudioCtx();
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 12;
      compressor.ratio.value = 5;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.1;

      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.78;

      musicGain = ctx.createGain();
      musicGain.gain.value = 0.56;

      sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.92;

      musicGain.connect(compressor);
      sfxGain.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      pulse25 = createPulseWave(ctx, 0.25);
      pulse12 = createPulseWave(ctx, 0.125);

      // Retro LFSR-like stepped 8-bit noise buffer
      const length = Math.floor(ctx.sampleRate * 0.6);
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let lfsr = 0x7fff;
      let held = 0;
      for (let i = 0; i < length; i++) {
        if (i % 3 === 0) {
          const bit = ((lfsr >> 0) ^ (lfsr >> 1)) & 1;
          lfsr = (lfsr >> 1) | (bit << 14);
          held = (lfsr & 1) ? 0.9 : -0.9;
        }
        data[i] = held;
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
        // Ignore until user gesture
      }
    }
    return ac;
  }

  function scheduleTone(ac, dest, {
    freq,
    endFreq = null,
    startTime,
    duration,
    type = 'square',
    wave = null,
    gain = 0.14,
    attack = 0.004,
  }) {
    if (!freq || !Number.isFinite(freq)) return;
    const osc = ac.createOscillator();
    const env = ac.createGain();

    if (wave) {
      osc.setPeriodicWave(wave);
    } else {
      osc.type = type;
    }

    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq && Number.isFinite(endFreq)) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gain, startTime + Math.min(attack, duration * 0.35));
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(env);
    env.connect(dest);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.015);
  }

  function scheduleNoise(ac, dest, {
    startTime,
    duration,
    gain = 0.12,
    filterType = 'bandpass',
    freq = 1800,
    endFreq = null,
    q = 1.2,
  }) {
    if (!noiseBuffer) return;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = ac.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, startTime);
    if (endFreq && Number.isFinite(endFreq)) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), startTime + duration);
    }
    filter.Q.setValueAtTime(q, startTime);

    const env = ac.createGain();
    env.gain.setValueAtTime(gain, startTime);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(dest);

    src.start(startTime);
    src.stop(startTime + duration + 0.015);
  }

  function scheduleMusicStep(ac, step, time) {
    const track = PHASE_TRACKS[currentPhase] || PHASE_TRACKS[1];
    const stepDur = 60 / track.bpm / 4; // 16th note duration
    const idx = step % 32;

    // 1. Lead melody (25% duty pulse)
    const leadNote = track.lead[idx];
    if (leadNote && NOTE_FREQ[leadNote]) {
      scheduleTone(ac, musicGain, {
        freq: NOTE_FREQ[leadNote],
        startTime: time,
        duration: stepDur * 1.65,
        wave: pulse25,
        gain: track.leadGain,
        attack: 0.005,
      });
    }

    // 2. Harmony counter-voice (12.5% thin pulse)
    const harmNote = track.harmony[idx];
    if (harmNote && NOTE_FREQ[harmNote]) {
      scheduleTone(ac, musicGain, {
        freq: NOTE_FREQ[harmNote],
        startTime: time,
        duration: stepDur * 1.4,
        wave: pulse12,
        gain: currentPhase === 3 ? 0.068 : 0.048,
        attack: 0.005,
      });
    }

    // 3. Driving Triangle Bass
    const bassNote = track.bass[idx];
    if (bassNote && NOTE_FREQ[bassNote]) {
      scheduleTone(ac, musicGain, {
        freq: NOTE_FREQ[bassNote],
        startTime: time,
        duration: stepDur * 1.35,
        type: 'triangle',
        gain: 0.22,
        attack: 0.003,
      });
    }

    // 4. Pulse Arpeggio
    const arpNote = track.arp[idx];
    if (arpNote && NOTE_FREQ[arpNote]) {
      scheduleTone(ac, musicGain, {
        freq: NOTE_FREQ[arpNote],
        startTime: time,
        duration: stepDur * 0.85,
        wave: pulse12,
        gain: track.arpGain,
        attack: 0.002,
      });
    }

    // 5. 8-bit Drums (K = Kick, S = Snare, H = Hi-hat, C = Crash)
    const drum = track.drums[idx];
    if (drum === 'K') {
      scheduleTone(ac, musicGain, {
        freq: 145,
        endFreq: 42,
        startTime: time,
        duration: 0.085,
        type: 'triangle',
        gain: 0.28,
        attack: 0.002,
      });
    } else if (drum === 'S') {
      scheduleNoise(ac, musicGain, {
        startTime: time,
        duration: 0.095,
        gain: 0.13,
        filterType: 'bandpass',
        freq: 1950,
        endFreq: 900,
        q: 0.9,
      });
      scheduleTone(ac, musicGain, {
        freq: 210,
        endFreq: 110,
        startTime: time,
        duration: 0.045,
        type: 'triangle',
        gain: 0.12,
        attack: 0.002,
      });
    } else if (drum === 'H') {
      scheduleNoise(ac, musicGain, {
        startTime: time,
        duration: 0.032,
        gain: 0.055,
        filterType: 'highpass',
        freq: 5200,
        q: 0.7,
      });
    } else if (drum === 'C') {
      scheduleNoise(ac, musicGain, {
        startTime: time,
        duration: 0.24,
        gain: 0.14,
        filterType: 'highpass',
        freq: 3600,
        q: 0.5,
      });
    }
  }

  function runScheduler() {
    if (!musicPlaying || !ctx || ctx.state !== 'running') return;
    const lookAhead = 0.12;
    const track = PHASE_TRACKS[currentPhase] || PHASE_TRACKS[1];
    const stepDur = 60 / track.bpm / 4;

    // Catch up cleanly if the browser tab was backgrounded
    if (nextStepTime < ctx.currentTime - 0.25) {
      nextStepTime = ctx.currentTime + 0.03;
    }

    while (nextStepTime < ctx.currentTime + lookAhead) {
      if (!muted) {
        scheduleMusicStep(ctx, stepIndex, nextStepTime);
      }
      nextStepTime += stepDur;
      stepIndex = (stepIndex + 1) % 32;
    }
  }

  function startSchedulerLoop() {
    if (schedulerId !== null || typeof setInterval === 'undefined') return;
    const ac = ensureContext();
    if (!ac) return;
    nextStepTime = ac.currentTime + 0.04;
    schedulerId = setInterval(runScheduler, 25);
  }

  function stopSchedulerLoop() {
    if (schedulerId !== null && typeof clearInterval !== 'undefined') {
      clearInterval(schedulerId);
      schedulerId = null;
    }
  }

  function unlock() {
    const ac = ensureContext();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') {
        ac.resume().then(() => {
          if (musicWanted && !musicPlaying) {
            startMusic(currentPhase);
          } else if (musicPlaying) {
            nextStepTime = ac.currentTime + 0.04;
          }
        }).catch(() => {});
      }
      const buf = ac.createBuffer(1, 1, ac.sampleRate);
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.connect(ac.destination);
      src.start(0);
    } catch {
      // Safe fallback
    }
    if (musicWanted && !musicPlaying) {
      startMusic(currentPhase);
    }
  }

  function setMuted(val) {
    muted = Boolean(val);
    if (ctx && masterGain) {
      const now = ctx.currentTime;
      try {
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setTargetAtTime(muted ? 0 : 0.78, now, 0.015);
      } catch {
        masterGain.gain.value = muted ? 0 : 0.78;
      }
    }
  }

  function isMuted() {
    return muted;
  }

  function clampPhase(phase) {
    const p = Math.floor(Number(phase) || 1);
    return Math.max(1, Math.min(3, p));
  }

  function startMusic(phase = 1) {
    currentPhase = clampPhase(phase);
    musicWanted = true;
    const ac = ensureContext();
    if (!ac) return;
    if (ac.state === 'suspended') {
      try {
        ac.resume().catch(() => {});
      } catch {
        // Will resume on unlock
      }
    }
    if (!musicPlaying) {
      musicPlaying = true;
      stepIndex = 0;
      nextStepTime = ac.currentTime + 0.04;
      startSchedulerLoop();
    }
  }

  function setMusicPhase(phase = 1) {
    currentPhase = clampPhase(phase);
  }

  function stopMusic() {
    musicWanted = false;
    musicPlaying = false;
    stopSchedulerLoop();
  }

  function playWarnBeep() {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;
    if (now - lastSfxTime.warn < 0.045) return;
    lastSfxTime.warn = now;

    scheduleTone(ac, sfxGain, {
      freq: 920,
      endFreq: 1280,
      startTime: now,
      duration: 0.055,
      wave: pulse25,
      gain: 0.085,
    });
  }

  function playLaserFire() {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;
    if (now - lastSfxTime.laser < 0.05) return;
    lastSfxTime.laser = now;

    scheduleTone(ac, sfxGain, {
      freq: 1420,
      endFreq: 155,
      startTime: now,
      duration: 0.17,
      type: 'sawtooth',
      gain: 0.17,
      attack: 0.003,
    });
    scheduleNoise(ac, sfxGain, {
      startTime: now,
      duration: 0.15,
      gain: 0.13,
      filterType: 'bandpass',
      freq: 2600,
      endFreq: 520,
      q: 1.1,
    });
  }

  function playBulletShot() {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;
    if (now - lastSfxTime.bullet < 0.055) return;
    lastSfxTime.bullet = now;

    scheduleTone(ac, sfxGain, {
      freq: 740,
      endFreq: 290,
      startTime: now,
      duration: 0.045,
      wave: pulse12,
      gain: 0.065,
      attack: 0.002,
    });
  }

  function playRoll() {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;

    scheduleTone(ac, sfxGain, {
      freq: 240,
      endFreq: 660,
      startTime: now,
      duration: 0.11,
      type: 'triangle',
      gain: 0.16,
      attack: 0.004,
    });
    scheduleNoise(ac, sfxGain, {
      startTime: now,
      duration: 0.12,
      gain: 0.09,
      filterType: 'bandpass',
      freq: 1400,
      endFreq: 3200,
      q: 1.4,
    });
  }

  function playGraze(combo = 1) {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;
    if (now - lastSfxTime.graze < 0.03) return;
    lastSfxTime.graze = now;

    const idx = Math.max(0, Math.min(GRAZE_SCALE.length - 1, (Math.floor(combo) || 1) - 1));
    const baseFreq = GRAZE_SCALE[idx];

    scheduleTone(ac, sfxGain, {
      freq: baseFreq,
      startTime: now,
      duration: 0.065,
      wave: pulse25,
      gain: 0.11,
      attack: 0.002,
    });
    scheduleTone(ac, sfxGain, {
      freq: baseFreq * 1.5,
      startTime: now + 0.022,
      duration: 0.06,
      type: 'triangle',
      gain: 0.08,
      attack: 0.002,
    });
  }

  function playSlamImpact() {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;

    scheduleTone(ac, sfxGain, {
      freq: 148,
      endFreq: 34,
      startTime: now,
      duration: 0.28,
      type: 'triangle',
      gain: 0.34,
      attack: 0.002,
    });
    scheduleTone(ac, sfxGain, {
      freq: 92,
      endFreq: 38,
      startTime: now,
      duration: 0.2,
      type: 'square',
      gain: 0.14,
      attack: 0.002,
    });
    scheduleNoise(ac, sfxGain, {
      startTime: now,
      duration: 0.3,
      gain: 0.24,
      filterType: 'lowpass',
      freq: 1400,
      endFreq: 210,
      q: 0.8,
    });
  }

  function playHurt() {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;

    // Classic Undertale crunch-stutter hurt sound
    const steps = [240, 155, 102];
    steps.forEach((f, i) => {
      scheduleTone(ac, sfxGain, {
        freq: f,
        endFreq: f * 0.72,
        startTime: now + i * 0.055,
        duration: 0.06,
        type: 'square',
        gain: 0.21,
        attack: 0.002,
      });
    });
    scheduleNoise(ac, sfxGain, {
      startTime: now,
      duration: 0.18,
      gain: 0.18,
      filterType: 'bandpass',
      freq: 950,
      endFreq: 320,
      q: 0.8,
    });
  }

  function playStrikeReady() {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;

    const notes = [NOTE_FREQ.D5, NOTE_FREQ.A5, NOTE_FREQ.D6];
    notes.forEach((f, i) => {
      scheduleTone(ac, sfxGain, {
        freq: f,
        startTime: now + i * 0.055,
        duration: 0.13,
        wave: pulse25,
        gain: 0.15,
        attack: 0.003,
      });
    });
  }

  function playSlash(isCrit = false) {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;

    // Sharp Undertale blade slice noise sweep
    scheduleNoise(ac, sfxGain, {
      startTime: now,
      duration: isCrit ? 0.22 : 0.15,
      gain: isCrit ? 0.26 : 0.18,
      filterType: 'bandpass',
      freq: 3600,
      endFreq: 420,
      q: 1.0,
    });
    scheduleTone(ac, sfxGain, {
      freq: isCrit ? 980 : 660,
      endFreq: 130,
      startTime: now,
      duration: isCrit ? 0.2 : 0.14,
      type: 'sawtooth',
      gain: isCrit ? 0.22 : 0.15,
      attack: 0.002,
    });

    if (isCrit) {
      // Triumphant crisp critical impact chime + bass thud
      scheduleTone(ac, sfxGain, {
        freq: 165,
        endFreq: 46,
        startTime: now + 0.02,
        duration: 0.22,
        type: 'triangle',
        gain: 0.28,
        attack: 0.002,
      });
      scheduleTone(ac, sfxGain, {
        freq: NOTE_FREQ.A5,
        startTime: now + 0.03,
        duration: 0.18,
        wave: pulse25,
        gain: 0.16,
      });
      scheduleTone(ac, sfxGain, {
        freq: NOTE_FREQ.D6,
        startTime: now + 0.08,
        duration: 0.26,
        wave: pulse25,
        gain: 0.17,
      });
    }
  }

  function playPhaseChange() {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;

    const arp = [NOTE_FREQ.D4, NOTE_FREQ.F4, NOTE_FREQ.A4, NOTE_FREQ.D5, NOTE_FREQ.F5, NOTE_FREQ.A5];
    arp.forEach((f, i) => {
      scheduleTone(ac, sfxGain, {
        freq: f,
        startTime: now + i * 0.055,
        duration: 0.16,
        wave: pulse25,
        gain: 0.14,
        attack: 0.004,
      });
    });
    scheduleTone(ac, sfxGain, {
      freq: NOTE_FREQ.D2,
      endFreq: NOTE_FREQ.A2,
      startTime: now,
      duration: 0.42,
      type: 'sawtooth',
      gain: 0.16,
      attack: 0.01,
    });
  }

  function playVictory() {
    stopMusic();
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;

    const fanfare = [
      { n: 'D5', t: 0.00, d: 0.13 },
      { n: 'D5', t: 0.13, d: 0.10 },
      { n: 'D5', t: 0.23, d: 0.10 },
      { n: 'Fs5', t: 0.34, d: 0.22 },
      { n: 'E5', t: 0.56, d: 0.15 },
      { n: 'Fs5', t: 0.72, d: 0.14 },
      { n: 'A5', t: 0.87, d: 0.24 },
      { n: 'D6', t: 1.12, d: 0.52 },
    ];
    fanfare.forEach(({ n, t, d }) => {
      scheduleTone(ac, sfxGain, {
        freq: NOTE_FREQ[n],
        startTime: now + t,
        duration: d,
        wave: pulse25,
        gain: 0.16,
        attack: 0.005,
      });
    });

    // Warm bass chord beneath final victory note
    scheduleTone(ac, sfxGain, {
      freq: NOTE_FREQ.D3,
      startTime: now + 1.12,
      duration: 0.58,
      type: 'triangle',
      gain: 0.22,
      attack: 0.01,
    });
    scheduleTone(ac, sfxGain, {
      freq: NOTE_FREQ.A3,
      startTime: now + 1.12,
      duration: 0.55,
      wave: pulse12,
      gain: 0.1,
      attack: 0.01,
    });
  }

  function playGameOver() {
    stopMusic();
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;

    const descent = [
      { n: 'D5', t: 0.00, d: 0.22 },
      { n: 'C5', t: 0.22, d: 0.22 },
      { n: 'Bb4', t: 0.44, d: 0.22 },
      { n: 'A4', t: 0.66, d: 0.28 },
      { n: 'D4', t: 0.95, d: 0.55 },
    ];
    descent.forEach(({ n, t, d }) => {
      scheduleTone(ac, sfxGain, {
        freq: NOTE_FREQ[n],
        startTime: now + t,
        duration: d,
        wave: pulse25,
        gain: 0.15,
        attack: 0.008,
      });
      scheduleTone(ac, sfxGain, {
        freq: NOTE_FREQ[n] * 0.5,
        startTime: now + t,
        duration: d,
        type: 'triangle',
        gain: 0.14,
        attack: 0.01,
      });
    });
  }

  function playMenuClick() {
    const ac = readyContext();
    if (!ac) return;
    const now = ac.currentTime;

    scheduleTone(ac, sfxGain, {
      freq: 660,
      endFreq: 990,
      startTime: now,
      duration: 0.04,
      wave: pulse25,
      gain: 0.11,
      attack: 0.002,
    });
  }

  return {
    unlock,
    setMuted,
    isMuted,
    startMusic,
    setMusicPhase,
    stopMusic,
    playWarnBeep,
    playLaserFire,
    playBulletShot,
    playRoll,
    playGraze,
    playSlamImpact,
    playHurt,
    playStrikeReady,
    playSlash,
    playPhaseChange,
    playVictory,
    playGameOver,
    playMenuClick,
  };
}
