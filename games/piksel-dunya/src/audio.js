/**
 * Zero-asset procedural Web Audio API sound engine for Piksel Dünya.
 * Completely Node-safe when AudioContext is unavailable.
 */

function getAudioContextCtor() {
  if (typeof globalThis === 'undefined') return null;
  return globalThis.AudioContext || globalThis.webkitAudioContext || null;
}

function jitter(base, ratio = 0.08) {
  return base * (1 + (Math.random() * 2 - 1) * ratio);
}

export function createSandboxAudio() {
  let ctx = null;
  let noiseBuffer = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    const Ctor = getAudioContextCtor();
    if (!Ctor) return null;

    if (!ctx) {
      try {
        ctx = new Ctor();
      } catch {
        return null;
      }
    }

    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }

    if (!noiseBuffer && ctx) {
      const length = Math.floor(ctx.sampleRate * 0.5);
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }

    return ctx;
  }

  function playNoiseBurst({
    filterType = 'bandpass',
    freq = 900,
    q = 1.4,
    duration = 0.08,
    gain = 0.14,
    delay = 0,
  }) {
    const audio = ensureContext();
    if (!audio || !noiseBuffer) return;

    const now = audio.currentTime + delay;
    const src = audio.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = audio.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(jitter(freq, 0.1), now);
    filter.Q.setValueAtTime(q, now);

    const amp = audio.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(amp);
    amp.connect(audio.destination);

    src.start(now);
    src.stop(now + duration + 0.02);
  }

  function playTone({
    type = 'triangle',
    startFreq = 320,
    endFreq = 220,
    duration = 0.09,
    gain = 0.12,
    delay = 0,
    attack = 0.006,
  }) {
    const audio = ensureContext();
    if (!audio) return;

    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(jitter(startFreq, 0.06), now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(24, jitter(endFreq, 0.06)),
        now + duration
      );
    }

    const amp = audio.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(audio.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playMaterialSound(material, intensity = 1) {
    const mat = material || 'dirt';
    const g = intensity;

    switch (mat) {
      case 'stone':
        // Crisp mineral clink
        playTone({
          type: 'triangle',
          startFreq: 980,
          endFreq: 680,
          duration: 0.065 * g,
          gain: 0.09 * g,
        });
        playTone({
          type: 'sine',
          startFreq: 1620,
          endFreq: 1240,
          duration: 0.045 * g,
          gain: 0.055 * g,
          delay: 0.008,
        });
        playNoiseBurst({
          filterType: 'highpass',
          freq: 1900,
          q: 2.2,
          duration: 0.045 * g,
          gain: 0.06 * g,
        });
        break;

      case 'wood':
        // Warm hollow knock
        playTone({
          type: 'triangle',
          startFreq: 265,
          endFreq: 145,
          duration: 0.085 * g,
          gain: 0.15 * g,
        });
        playTone({
          type: 'sine',
          startFreq: 510,
          endFreq: 340,
          duration: 0.045 * g,
          gain: 0.05 * g,
        });
        playNoiseBurst({
          filterType: 'bandpass',
          freq: 720,
          q: 2.0,
          duration: 0.04 * g,
          gain: 0.05 * g,
        });
        break;

      case 'sand':
        // Soft granular shhh
        playNoiseBurst({
          filterType: 'bandpass',
          freq: 2600,
          q: 1.1,
          duration: 0.095 * g,
          gain: 0.09 * g,
        });
        playNoiseBurst({
          filterType: 'highpass',
          freq: 3800,
          q: 0.8,
          duration: 0.075 * g,
          gain: 0.05 * g,
          delay: 0.015,
        });
        break;

      case 'glass':
        // Sparkling crystal tinkle
        playTone({
          type: 'sine',
          startFreq: 1850,
          endFreq: 2150,
          duration: 0.09 * g,
          gain: 0.08 * g,
        });
        playTone({
          type: 'sine',
          startFreq: 2740,
          endFreq: 2420,
          duration: 0.11 * g,
          gain: 0.06 * g,
          delay: 0.02,
        });
        if (g > 1.05) {
          playTone({
            type: 'sine',
            startFreq: 3320,
            endFreq: 2890,
            duration: 0.12,
            gain: 0.055,
            delay: 0.045,
          });
        }
        break;

      case 'leaves':
        // Soft leafy rustle
        playNoiseBurst({
          filterType: 'bandpass',
          freq: 1550,
          q: 0.9,
          duration: 0.09 * g,
          gain: 0.085 * g,
        });
        playNoiseBurst({
          filterType: 'bandpass',
          freq: 2200,
          q: 1.3,
          duration: 0.06 * g,
          gain: 0.045 * g,
          delay: 0.02,
        });
        break;

      case 'dirt':
      default:
        // Earthy soft crunch
        playNoiseBurst({
          filterType: 'lowpass',
          freq: 620,
          q: 1.1,
          duration: 0.085 * g,
          gain: 0.14 * g,
        });
        playTone({
          type: 'sine',
          startFreq: 155,
          endFreq: 78,
          duration: 0.07 * g,
          gain: 0.11 * g,
        });
        break;
    }
  }

  return {
    unlock() {
      const Ctor = getAudioContextCtor();
      if (!Ctor) return;
      if (!ctx) {
        try {
          ctx = new Ctor();
        } catch {
          return;
        }
      }
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume().catch(() => {});
      }
    },

    setMuted(value) {
      muted = Boolean(value);
    },

    isMuted() {
      return muted;
    },

    playHit(material = 'dirt') {
      if (muted) return;
      playMaterialSound(material, 0.8);
    },

    playBreak(material = 'dirt') {
      if (muted) return;
      playMaterialSound(material, 1.25);
      // Satisfying subtle pop on block break
      playTone({
        type: 'triangle',
        startFreq: 240,
        endFreq: 420,
        duration: 0.055,
        gain: 0.06,
        delay: 0.025,
      });
    },

    playPlace(material = 'dirt') {
      if (muted) return;
      playMaterialSound(material, 0.95);
      playTone({
        type: 'sine',
        startFreq: 190,
        endFreq: 135,
        duration: 0.05,
        gain: 0.07,
      });
    },

    playPickup() {
      if (muted) return;
      playTone({
        type: 'sine',
        startFreq: 560,
        endFreq: 780,
        duration: 0.065,
        gain: 0.09,
      });
      playTone({
        type: 'triangle',
        startFreq: 840,
        endFreq: 1120,
        duration: 0.075,
        gain: 0.08,
        delay: 0.045,
      });
    },

    playJump() {
      if (muted) return;
      playTone({
        type: 'sine',
        startFreq: 210,
        endFreq: 410,
        duration: 0.1,
        gain: 0.085,
      });
    },

    playDoor(open = true) {
      if (muted) return;
      if (open) {
        playTone({
          type: 'triangle',
          startFreq: 190,
          endFreq: 310,
          duration: 0.09,
          gain: 0.11,
        });
        playNoiseBurst({
          filterType: 'bandpass',
          freq: 920,
          q: 2.4,
          duration: 0.05,
          gain: 0.05,
          delay: 0.02,
        });
      } else {
        playTone({
          type: 'triangle',
          startFreq: 280,
          endFreq: 150,
          duration: 0.095,
          gain: 0.12,
        });
        playNoiseBurst({
          filterType: 'lowpass',
          freq: 640,
          q: 1.5,
          duration: 0.055,
          gain: 0.07,
          delay: 0.015,
        });
      }
    },

    playCraft() {
      if (muted) return;
      playTone({
        type: 'triangle',
        startFreq: 523.25,
        endFreq: 523.25,
        duration: 0.09,
        gain: 0.1,
        delay: 0,
      });
      playTone({
        type: 'triangle',
        startFreq: 659.25,
        endFreq: 659.25,
        duration: 0.1,
        gain: 0.1,
        delay: 0.065,
      });
      playTone({
        type: 'sine',
        startFreq: 783.99,
        endFreq: 1046.5,
        duration: 0.15,
        gain: 0.11,
        delay: 0.13,
      });
    },

    playUiClick() {
      if (muted) return;
      playTone({
        type: 'sine',
        startFreq: 680,
        endFreq: 520,
        duration: 0.035,
        gain: 0.065,
      });
    },
  };
}
