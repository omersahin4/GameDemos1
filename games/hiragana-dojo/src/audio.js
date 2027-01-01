// Hiragana Dojo — Calm Japanese Zen & Koto Web Audio Synthesizer (Zero-Asset, Node-Safe)

// Japanese Yo Pentatonic scale (D4, E4, G4, A4, B4, D5, E5, G5, A5, B5, D6)
const YO_SCALE = [
  293.66, 329.63, 392.0, 440.0, 493.88,
  587.33, 659.25, 783.99, 880.0, 987.77, 1174.66,
];

// Hirajoshi scale tones for calm, solemn chords (D3, A3, D4, E4, F4, A4)
const HIRAJOSHI_CHORD = [146.83, 220.0, 293.66, 349.23];

export function createDojoAudio() {
  let ctx = null;
  let masterGain = null;
  let muted = false;

  function getAudioContextClass() {
    if (typeof window === 'undefined') return null;
    return window.AudioContext || window.webkitAudioContext || null;
  }

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = getAudioContextClass();
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.7;
      masterGain.connect(ctx.destination);
      return ctx;
    } catch (_err) {
      ctx = null;
      masterGain = null;
      return null;
    }
  }

  function unlock() {
    const audioCtx = ensureContext();
    if (!audioCtx) return false;
    try {
      if (audioCtx.state === 'suspended') {
        const res = audioCtx.resume();
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      }
      return true;
    } catch (_err) {
      return false;
    }
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (masterGain && ctx) {
      try {
        masterGain.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.015);
      } catch (_err) {
        masterGain.gain.value = muted ? 0 : 0.7;
      }
    }
  }

  function isMuted() {
    return muted;
  }

  // Plucked silk-string koto note: fundamental triangle + soft 2x sine harmonic through sweeping lowpass
  function triggerKotoPluck(audioCtx, freq, startTime, duration = 0.55, peakGain = 0.16) {
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(4800, freq * 5.2), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.45), startTime + duration * 0.85);
    filter.Q.value = 1.4;

    const env = audioCtx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.007);
    env.gain.exponentialRampToValueAtTime(peakGain * 0.28, startTime + duration * 0.28);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    const osc1 = audioCtx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq * 1.006, startTime);
    osc1.frequency.exponentialRampToValueAtTime(freq, startTime + 0.028);

    const osc2 = audioCtx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, startTime);

    const harmonicGain = audioCtx.createGain();
    harmonicGain.gain.setValueAtTime(0.32, startTime);
    harmonicGain.gain.exponentialRampToValueAtTime(0.04, startTime + duration * 0.5);

    osc1.connect(filter);
    osc2.connect(harmonicGain);
    harmonicGain.connect(filter);
    filter.connect(env);
    env.connect(masterGain);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration + 0.03);
    osc2.stop(startTime + duration + 0.03);
  }

  // Delicate Japanese temple bell / furin chime partial
  function triggerBellChime(audioCtx, freq, startTime, duration = 0.75, peakGain = 0.1) {
    const env = audioCtx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.009);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    const body = audioCtx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(freq, startTime);

    const shimmer = audioCtx.createOscillator();
    shimmer.type = 'sine';
    shimmer.frequency.setValueAtTime(freq * 2.004, startTime);

    const shimmerGain = audioCtx.createGain();
    shimmerGain.gain.setValueAtTime(0.22, startTime);
    shimmerGain.gain.exponentialRampToValueAtTime(0.001, startTime + duration * 0.65);

    body.connect(env);
    shimmer.connect(shimmerGain);
    shimmerGain.connect(env);
    env.connect(masterGain);

    body.start(startTime);
    shimmer.start(startTime);
    body.stop(startTime + duration + 0.03);
    shimmer.stop(startTime + duration + 0.03);
  }

  // Warm wooden percussion tap / clack
  function triggerWoodTap(audioCtx, startFreq, endFreq, startTime, duration = 0.075, peakGain = 0.14) {
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(startFreq * 1.35, startTime);
    filter.Q.value = 1.6;

    const env = audioCtx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    const osc = audioCtx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(masterGain);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  function safePlay(fn) {
    if (muted) return;
    const audioCtx = ensureContext();
    if (!audioCtx || !masterGain) return;
    try {
      if (audioCtx.state === 'suspended') {
        const res = audioCtx.resume();
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      }
      fn(audioCtx, audioCtx.currentTime);
    } catch (_err) {
      // Ignore audio scheduling errors in restricted environments
    }
  }

  // Delicate ascending pentatonic koto/bell chime scaling gently with streak
  function playCorrect(streak = 1) {
    safePlay((audioCtx, now) => {
      const s = Number.isFinite(streak) ? Math.max(1, Math.floor(streak)) : 1;
      const baseIdx = Math.min(s - 1, YO_SCALE.length - 3);
      const rootFreq = YO_SCALE[baseIdx];
      const nextFreq = YO_SCALE[baseIdx + 1];

      triggerKotoPluck(audioCtx, rootFreq, now, 0.42, 0.14);
      triggerKotoPluck(audioCtx, nextFreq, now + 0.075, 0.56, 0.15);
      triggerBellChime(audioCtx, nextFreq * 2, now + 0.085, 0.52, 0.045);

      if (s >= 5) {
        const sparkleFreq = YO_SCALE[Math.min(baseIdx + 2, YO_SCALE.length - 1)];
        triggerBellChime(audioCtx, sparkleFreq * 2, now + 0.155, 0.62, 0.05);
      }
    });
  }

  // Gentle muted low wooden clack (soft & non-jarring for studying)
  function playWrong() {
    safePlay((audioCtx, now) => {
      triggerWoodTap(audioCtx, 215, 138, now, 0.11, 0.13);
      triggerWoodTap(audioCtx, 170, 112, now + 0.085, 0.14, 0.1);
    });
  }

  // Tactile warm wooden tile click
  function playTileTap() {
    safePlay((audioCtx, now) => {
      triggerWoodTap(audioCtx, 540, 320, now, 0.055, 0.13);
    });
  }

  // Lush 3-note koto chord shimmer for completing a word
  function playWordComplete() {
    safePlay((audioCtx, now) => {
      const chord = [YO_SCALE[5], YO_SCALE[7], YO_SCALE[8], YO_SCALE[10]]; // D5, G5, A5, D6
      triggerKotoPluck(audioCtx, chord[0], now, 0.68, 0.14);
      triggerKotoPluck(audioCtx, chord[1], now + 0.07, 0.72, 0.14);
      triggerKotoPluck(audioCtx, chord[2], now + 0.14, 0.78, 0.15);
      triggerBellChime(audioCtx, chord[3], now + 0.2, 0.92, 0.065);
    });
  }

  // Soft high wind-chime (furin) shimmer
  function playHint() {
    safePlay((audioCtx, now) => {
      triggerBellChime(audioCtx, 1318.51, now, 0.65, 0.065); // E6
      triggerBellChime(audioCtx, 1760.0, now + 0.09, 0.78, 0.055); // A6
    });
  }

  // Solemn soft bamboo/gong chord for Challenge Game Over
  function playGameOver() {
    safePlay((audioCtx, now) => {
      triggerWoodTap(audioCtx, 260, 165, now, 0.12, 0.1);
      triggerBellChime(audioCtx, HIRAJOSHI_CHORD[0], now + 0.03, 1.35, 0.12);
      triggerBellChime(audioCtx, HIRAJOSHI_CHORD[1], now + 0.08, 1.25, 0.085);
      triggerKotoPluck(audioCtx, HIRAJOSHI_CHORD[3], now + 0.16, 1.05, 0.11);
      triggerKotoPluck(audioCtx, HIRAJOSHI_CHORD[2], now + 0.3, 1.1, 0.1);
    });
  }

  // Subtle refined UI click
  function playUiClick() {
    safePlay((audioCtx, now) => {
      triggerWoodTap(audioCtx, 620, 440, now, 0.04, 0.085);
    });
  }

  // Soft subtle bamboo tick for final 1.5s of Challenge Mode 1 countdown
  function playTimerTick() {
    safePlay((audioCtx, now) => {
      triggerWoodTap(audioCtx, 740, 520, now, 0.036, 0.095);
    });
  }

  // Gentle low temple gong for Challenge Mode 1 time-up
  function playTimeout() {
    safePlay((audioCtx, now) => {
      triggerWoodTap(audioCtx, 230, 145, now, 0.09, 0.09);
      triggerBellChime(audioCtx, 196.0, now + 0.015, 0.9, 0.13);
      triggerBellChime(audioCtx, 293.66, now + 0.04, 0.72, 0.055);
    });
  }

  return {
    unlock,
    setMuted,
    isMuted,
    playCorrect,
    playWrong,
    playTileTap,
    playWordComplete,
    playHint,
    playGameOver,
    playUiClick,
    playTimerTick,
    playTimeout,
  };
}
