/**
 * ROG — Gothic Dark-Fantasy Web Audio Sound Engine
 * Zero external audio assets; Node-safe procedural Web Audio synthesis.
 */

export function createRogAudio() {
  let ctx = null;
  let masterGain = null;
  let compressor = null;
  let whiteNoiseBuf = null;
  let darkNoiseBuf = null;
  let muted = false;

  // Ambience state
  let ambienceRunning = false;
  let ambienceNodes = [];
  let crackleTimer = null;

  function getAudioCtor() {
    if (typeof window === 'undefined') return null;
    return window.AudioContext || window.webkitAudioContext || null;
  }

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtor = getAudioCtor();
    if (!AudioCtor) return null;
    try {
      ctx = new AudioCtor();
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.18;

      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.78;

      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      whiteNoiseBuf = createNoiseBuffer(ctx, 2.0, false);
      darkNoiseBuf = createNoiseBuffer(ctx, 3.0, true);
    } catch {
      ctx = null;
      masterGain = null;
      compressor = null;
    }
    return ctx;
  }

  function createNoiseBuffer(audioCtx, durationSec, brown) {
    const length = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    if (!brown) {
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    } else {
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.045 * white) / 1.045;
        data[i] = Math.max(-1, Math.min(1, last * 3.4));
      }
    }
    return buffer;
  }

  function ready() {
    if (muted) return false;
    const c = ensureContext();
    if (!c) return false;
    if (c.state === 'suspended') {
      c.resume().catch(() => {});
    }
    return true;
  }

  function getBus() {
    return compressor || masterGain;
  }

  function unlock() {
    const c = ensureContext();
    if (!c) return;
    if (c.state === 'suspended') {
      c.resume().catch(() => {});
    }
  }

  function setMuted(flag) {
    muted = Boolean(flag);
    if (ctx && masterGain) {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.78, now, 0.03);
    }
  }

  function isMuted() {
    return muted;
  }

  function triggerEmberCrackle() {
    if (!ambienceRunning || muted || !ctx || ctx.state !== 'running' || !whiteNoiseBuf) return;
    const now = ctx.currentTime;
    const burstCount = Math.random() < 0.35 ? 2 : 1;

    for (let i = 0; i < burstCount; i++) {
      const offset = i * (0.03 + Math.random() * 0.07);
      const src = ctx.createBufferSource();
      src.buffer = whiteNoiseBuf;
      const startOff = Math.random() * Math.max(0.1, whiteNoiseBuf.duration - 0.1);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600 + Math.random() * 3400, now + offset);
      bp.Q.value = 3.0 + Math.random() * 4.5;

      const gain = ctx.createGain();
      const peak = 0.014 + Math.random() * 0.026;
      const dur = 0.012 + Math.random() * 0.026;
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(peak, now + offset + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(getBus());

      src.start(now + offset, startOff, dur + 0.02);
      src.stop(now + offset + dur + 0.025);
    }
  }

  function startAmbience() {
    if (ambienceRunning) return;
    const c = ensureContext();
    if (!c) {
      ambienceRunning = true;
      return;
    }
    if (c.state === 'suspended') {
      c.resume().catch(() => {});
    }

    ambienceRunning = true;
    const now = c.currentTime;
    const ambGain = c.createGain();
    ambGain.gain.setValueAtTime(0.0001, now);
    ambGain.gain.linearRampToValueAtTime(1.0, now + 1.4);
    ambGain.connect(getBus());
    ambienceNodes.push(ambGain);

    // 1. Eerie cathedral low wind & dark sub-drone (D1 + A1 + hollow octave)
    const droneFilter = c.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(135, now);
    droneFilter.Q.value = 1.6;
    droneFilter.connect(ambGain);
    ambienceNodes.push(droneFilter);

    const droneLfo = c.createOscillator();
    const droneLfoGain = c.createGain();
    droneLfo.type = 'sine';
    droneLfo.frequency.value = 0.11;
    droneLfoGain.gain.value = 42;
    droneLfo.connect(droneLfoGain);
    droneLfoGain.connect(droneFilter.frequency);
    droneLfo.start(now);
    ambienceNodes.push(droneLfo, droneLfoGain);

    const droneSpecs = [
      { freq: 36.71, type: 'sawtooth', vol: 0.055 }, // D1
      { freq: 55.0, type: 'triangle', vol: 0.042 },  // A1
      { freq: 73.42, type: 'sine', vol: 0.032 },     // D2
      { freq: 87.31, type: 'sine', vol: 0.012 },     // F2 dark minor tint
    ];
    for (const spec of droneSpecs) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = spec.type;
      osc.frequency.setValueAtTime(spec.freq, now);
      g.gain.value = spec.vol;
      osc.connect(g);
      g.connect(droneFilter);
      osc.start(now);
      ambienceNodes.push(osc, g);
    }

    // 2. Burning ruins fire bed (low rumble) + hollow wind howl
    if (darkNoiseBuf) {
      const fireSrc = c.createBufferSource();
      fireSrc.buffer = darkNoiseBuf;
      fireSrc.loop = true;

      const fireLp = c.createBiquadFilter();
      fireLp.type = 'lowpass';
      fireLp.frequency.setValueAtTime(155, now);
      fireLp.Q.value = 0.9;

      const fireGain = c.createGain();
      fireGain.gain.value = 0.11;

      fireSrc.connect(fireLp);
      fireLp.connect(fireGain);
      fireGain.connect(ambGain);
      fireSrc.start(now);
      ambienceNodes.push(fireSrc, fireLp, fireGain);

      // Eerie cathedral wind draft sweeping through broken spires
      const windSrc = c.createBufferSource();
      windSrc.buffer = darkNoiseBuf;
      windSrc.loop = true;

      const windBp = c.createBiquadFilter();
      windBp.type = 'bandpass';
      windBp.frequency.setValueAtTime(290, now);
      windBp.Q.value = 3.2;

      const windLfo = c.createOscillator();
      const windLfoGain = c.createGain();
      windLfo.type = 'sine';
      windLfo.frequency.value = 0.085;
      windLfoGain.gain.value = 125;
      windLfo.connect(windLfoGain);
      windLfoGain.connect(windBp.frequency);
      windLfo.start(now);

      const windGain = c.createGain();
      windGain.gain.value = 0.055;

      windSrc.connect(windBp);
      windBp.connect(windGain);
      windGain.connect(ambGain);
      windSrc.start(now);
      ambienceNodes.push(windSrc, windBp, windLfo, windLfoGain, windGain);
    }

    // 3. Organic crackling embers timer
    if (typeof setInterval !== 'undefined') {
      crackleTimer = setInterval(() => {
        if (Math.random() < 0.72) {
          triggerEmberCrackle();
        }
      }, 240);
    }
  }

  function stopAmbience() {
    ambienceRunning = false;
    if (crackleTimer !== null && typeof clearInterval !== 'undefined') {
      clearInterval(crackleTimer);
      crackleTimer = null;
    }
    if (ctx && ambienceNodes.length > 0) {
      const now = ctx.currentTime;
      for (const node of ambienceNodes) {
        try {
          if (typeof node.stop === 'function') {
            node.stop(now + 0.05);
          }
          if (typeof node.disconnect === 'function') {
            node.disconnect();
          }
        } catch {
          // Ignore already-stopped nodes
        }
      }
    }
    ambienceNodes = [];
  }

  // ---- Combat & Gameplay SFX ----

  function playSwordSwing(comboIdx = 0) {
    if (!ready()) return;
    const now = ctx.currentTime;
    const idx = Math.max(0, Math.min(2, Number(comboIdx) || 0));

    // Steel blade whoosh (swept bandpass noise)
    if (whiteNoiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = whiteNoiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = idx === 2 ? 1.8 : 2.3;

      const gain = ctx.createGain();
      const dur = idx === 2 ? 0.22 : 0.145;
      const peak = idx === 2 ? 0.26 : 0.19;

      if (idx === 0) {
        bp.frequency.setValueAtTime(920, now);
        bp.frequency.exponentialRampToValueAtTime(220, now + dur);
      } else if (idx === 1) {
        bp.frequency.setValueAtTime(480, now);
        bp.frequency.exponentialRampToValueAtTime(1180, now + dur * 0.45);
        bp.frequency.exponentialRampToValueAtTime(260, now + dur);
      } else {
        bp.frequency.setValueAtTime(1250, now);
        bp.frequency.exponentialRampToValueAtTime(150, now + dur);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(getBus());
      src.start(now, Math.random() * 0.6, dur + 0.03);
      src.stop(now + dur + 0.04);
    }

    // Subtle steel singing edge overtone
    const blade = ctx.createOscillator();
    const bladeGain = ctx.createGain();
    blade.type = 'triangle';
    const startFreq = idx === 2 ? 520 : idx === 1 ? 660 : 590;
    const endFreq = idx === 2 ? 140 : 210;
    const bladeDur = idx === 2 ? 0.18 : 0.11;

    blade.frequency.setValueAtTime(startFreq, now);
    blade.frequency.exponentialRampToValueAtTime(endFreq, now + bladeDur);
    bladeGain.gain.setValueAtTime(0.0001, now);
    bladeGain.gain.linearRampToValueAtTime(idx === 2 ? 0.11 : 0.065, now + 0.015);
    bladeGain.gain.exponentialRampToValueAtTime(0.0001, now + bladeDur);

    blade.connect(bladeGain);
    bladeGain.connect(getBus());
    blade.start(now);
    blade.stop(now + bladeDur + 0.02);
  }

  function playHit(isCrit = false) {
    if (!ready()) return;
    const now = ctx.currentTime;

    // 1. Heavy visceral impact thud
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = isCrit ? 'sawtooth' : 'triangle';
    sub.frequency.setValueAtTime(isCrit ? 155 : 175, now);
    sub.frequency.exponentialRampToValueAtTime(isCrit ? 30 : 44, now + (isCrit ? 0.34 : 0.15));

    const subLp = ctx.createBiquadFilter();
    subLp.type = 'lowpass';
    subLp.frequency.setValueAtTime(isCrit ? 420 : 320, now);

    subGain.gain.setValueAtTime(isCrit ? 0.42 : 0.28, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + (isCrit ? 0.38 : 0.17));

    sub.connect(subLp);
    subLp.connect(subGain);
    subGain.connect(getBus());
    sub.start(now);
    sub.stop(now + (isCrit ? 0.4 : 0.19));

    // 2. Armor / flesh cleave crunch
    if (whiteNoiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = whiteNoiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isCrit ? 1150 : 950, now);
      bp.frequency.exponentialRampToValueAtTime(240, now + (isCrit ? 0.24 : 0.12));
      bp.Q.value = 1.1;

      const g = ctx.createGain();
      g.gain.setValueAtTime(isCrit ? 0.35 : 0.22, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (isCrit ? 0.25 : 0.13));

      src.connect(bp);
      bp.connect(g);
      g.connect(getBus());
      src.start(now, Math.random() * 0.5, 0.28);
      src.stop(now + 0.3);
    }

    // 3. Thunderous Critical Riposte second-stage metallic resonance & crimson boom
    if (isCrit) {
      const bellFreqs = [293.66, 440.0, 659.25, 1174.66];
      bellFreqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, now + 0.02);
        osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 0.72);
        g.gain.setValueAtTime(0.0001, now + 0.02);
        g.gain.linearRampToValueAtTime(0.14 / (idx + 1), now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
        osc.connect(g);
        g.connect(getBus());
        osc.start(now + 0.02);
        osc.stop(now + 0.75);
      });

      // Second heavy wrench/boom 70ms later
      const sub2 = ctx.createOscillator();
      const sub2Gain = ctx.createGain();
      sub2.type = 'sine';
      sub2.frequency.setValueAtTime(98, now + 0.07);
      sub2.frequency.exponentialRampToValueAtTime(26, now + 0.45);
      sub2Gain.gain.setValueAtTime(0.32, now + 0.07);
      sub2Gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
      sub2.connect(sub2Gain);
      sub2Gain.connect(getBus());
      sub2.start(now + 0.07);
      sub2.stop(now + 0.5);
    }
  }

  function playBlock() {
    if (!ready()) return;
    const now = ctx.currentTime;

    // Metallic iron-on-iron guard clang
    const partials = [
      { f: 615, type: 'square', vol: 0.12, dur: 0.19 },
      { f: 962, type: 'triangle', vol: 0.11, dur: 0.24 },
      { f: 1580, type: 'sine', vol: 0.08, dur: 0.16 },
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = p.f;
      bp.Q.value = 2.8;

      osc.type = p.type;
      osc.frequency.setValueAtTime(p.f * 1.04, now);
      osc.frequency.exponentialRampToValueAtTime(p.f * 0.94, now + p.dur);

      g.gain.setValueAtTime(p.vol, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.dur);

      osc.connect(bp);
      bp.connect(g);
      g.connect(getBus());
      osc.start(now);
      osc.stop(now + p.dur + 0.02);
    }

    // Shield knock thump
    const thump = ctx.createOscillator();
    const tGain = ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(165, now);
    thump.frequency.exponentialRampToValueAtTime(58, now + 0.1);
    tGain.gain.setValueAtTime(0.22, now);
    tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    thump.connect(tGain);
    tGain.connect(getBus());
    thump.start(now);
    thump.stop(now + 0.12);
  }

  function playParry() {
    if (!ready()) return;
    const now = ctx.currentTime;

    // 1. Razor-sharp steel deflection flash transient
    const sparkFreqs = [2180, 3290, 4420];
    sparkFreqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.88, now + 0.18);
      g.gain.setValueAtTime(0.11 / (i + 1), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      osc.connect(g);
      g.connect(getBus());
      osc.start(now);
      osc.stop(now + 0.22);
    });

    // 2. Iconic hollow Dark Souls Parry bass-bell boom!
    const boom = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(125, now);
    boom.frequency.exponentialRampToValueAtTime(42, now + 0.52);
    boomGain.gain.setValueAtTime(0.42, now);
    boomGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
    boom.connect(boomGain);
    boomGain.connect(getBus());
    boom.start(now);
    boom.stop(now + 0.6);

    // 3. Resonant gothic bronze cathedral bell partials (long eerie tail)
    const bellPartials = [
      { f: 146.83, vol: 0.20, dur: 1.25, type: 'triangle' }, // D3
      { f: 220.0,  vol: 0.15, dur: 1.05, type: 'sine' },     // A3
      { f: 293.66, vol: 0.14, dur: 1.15, type: 'triangle' }, // D4
      { f: 415.3,  vol: 0.08, dur: 0.82, type: 'sine' },     // inharmonic bell tone
      { f: 587.33, vol: 0.10, dur: 0.95, type: 'sine' },     // D5 shimmer
      { f: 874.0,  vol: 0.06, dur: 0.65, type: 'sine' },     // slightly detuned bronze partial
    ];
    for (const b of bellPartials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = b.type;
      osc.frequency.setValueAtTime(b.f, now + 0.01);
      osc.frequency.exponentialRampToValueAtTime(b.f * 0.985, now + b.dur);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(b.vol, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, now + b.dur);
      osc.connect(g);
      g.connect(getBus());
      osc.start(now);
      osc.stop(now + b.dur + 0.04);
    }

    // 4. Crisp metallic noise ring burst
    if (whiteNoiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = whiteNoiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      src.connect(hp);
      hp.connect(g);
      g.connect(getBus());
      src.start(now, Math.random() * 0.4, 0.16);
      src.stop(now + 0.18);
    }
  }

  function playRoll() {
    if (!ready()) return;
    const now = ctx.currentTime;

    // Cloak & stone dash whoosh
    if (darkNoiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = darkNoiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(540, now);
      bp.frequency.exponentialRampToValueAtTime(160, now + 0.22);
      bp.Q.value = 1.2;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.22, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

      src.connect(bp);
      bp.connect(g);
      g.connect(getBus());
      src.start(now, Math.random() * 0.5, 0.26);
      src.stop(now + 0.28);
    }

    // Soft armored plate clink during roll
    [0.03, 0.11].forEach((off, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(i === 0 ? 740 : 580, now + off);
      osc.frequency.exponentialRampToValueAtTime(320, now + off + 0.06);
      g.gain.setValueAtTime(0.045, now + off);
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.065);
      osc.connect(g);
      g.connect(getBus());
      osc.start(now + off);
      osc.stop(now + off + 0.075);
    });
  }

  function playEstus() {
    if (!ready()) return;
    const now = ctx.currentTime;

    // Warm sacred golden chime arpeggio (D4 -> A4 -> F#5 -> A5 -> D6)
    const notes = [293.66, 440.0, 739.99, 880.0, 1174.66];
    notes.forEach((freq, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i < 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.12 / (1 + i * 0.18), t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);

      osc.connect(g);
      g.connect(getBus());
      osc.start(t);
      osc.stop(t + 0.65);
    });

    // Subtle warm ember fire-heal swell
    if (whiteNoiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = whiteNoiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(600, now);
      bp.frequency.exponentialRampToValueAtTime(1800, now + 0.42);
      bp.Q.value = 3.0;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.06, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);

      src.connect(bp);
      bp.connect(g);
      g.connect(getBus());
      src.start(now, Math.random() * 0.5, 0.52);
      src.stop(now + 0.55);
    }
  }

  function playJump() {
    if (!ready()) return;
    const now = ctx.currentTime;

    const thump = ctx.createOscillator();
    const g = ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(165, now);
    thump.frequency.exponentialRampToValueAtTime(68, now + 0.09);
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    thump.connect(g);
    g.connect(getBus());
    thump.start(now);
    thump.stop(now + 0.11);

    if (whiteNoiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = whiteNoiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now);
      bp.Q.value = 1.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.05, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(getBus());
      src.start(now, Math.random() * 0.4, 0.1);
      src.stop(now + 0.12);
    }
  }

  function playPlayerHurt() {
    if (!ready()) return;
    const now = ctx.currentTime;

    // Visceral dull armor/flesh blow
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.24);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, now);

    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    osc.connect(lp);
    lp.connect(g);
    g.connect(getBus());
    osc.start(now);
    osc.stop(now + 0.28);

    // Dissonant armor groan
    const groan = ctx.createOscillator();
    const gg = ctx.createGain();
    groan.type = 'triangle';
    groan.frequency.setValueAtTime(208, now);
    groan.frequency.exponentialRampToValueAtTime(142, now + 0.18);
    gg.gain.setValueAtTime(0.11, now);
    gg.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    groan.connect(gg);
    gg.connect(getBus());
    groan.start(now);
    groan.stop(now + 0.21);

    if (whiteNoiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = whiteNoiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(620, now);
      bp.Q.value = 1.0;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.18, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(getBus());
      src.start(now, Math.random() * 0.5, 0.15);
      src.stop(now + 0.17);
    }
  }

  function playEnemyTelegraph() {
    if (!ready()) return;
    const now = ctx.currentTime;

    // Crisp gleaming blade glint cue for joyful Parry timing
    const glint = ctx.createOscillator();
    const g = ctx.createGain();
    glint.type = 'sine';
    glint.frequency.setValueAtTime(1680, now);
    glint.frequency.exponentialRampToValueAtTime(2640, now + 0.11);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    glint.connect(g);
    g.connect(getBus());
    glint.start(now);
    glint.stop(now + 0.18);

    const overtone = ctx.createOscillator();
    const og = ctx.createGain();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(840, now);
    overtone.frequency.exponentialRampToValueAtTime(1320, now + 0.12);
    og.gain.setValueAtTime(0.0001, now);
    og.gain.linearRampToValueAtTime(0.045, now + 0.02);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    overtone.connect(og);
    og.connect(getBus());
    overtone.start(now);
    overtone.stop(now + 0.16);
  }

  function playEnemyDeath() {
    if (!ready()) return;
    const now = ctx.currentTime;

    // Ghostly hollow soul exhale dissolving into ash
    if (whiteNoiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = whiteNoiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(760, now);
      bp.frequency.exponentialRampToValueAtTime(130, now + 0.55);
      bp.Q.value = 2.4;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);

      src.connect(bp);
      bp.connect(g);
      g.connect(getBus());
      src.start(now, Math.random() * 0.4, 0.6);
      src.stop(now + 0.62);
    }

    // Hollow fading soul tone + rusted blade drop clatter
    const soul = ctx.createOscillator();
    const sg = ctx.createGain();
    soul.type = 'sine';
    soul.frequency.setValueAtTime(293.66, now);
    soul.frequency.exponentialRampToValueAtTime(146.83, now + 0.52);
    sg.gain.setValueAtTime(0.11, now);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.54);
    soul.connect(sg);
    sg.connect(getBus());
    soul.start(now);
    soul.stop(now + 0.56);

    // Armor/sword collapse clatter
    [0.08, 0.17].forEach((off, i) => {
      const clink = ctx.createOscillator();
      const cg = ctx.createGain();
      clink.type = 'square';
      clink.frequency.setValueAtTime(i === 0 ? 480 : 350, now + off);
      clink.frequency.exponentialRampToValueAtTime(170, now + off + 0.08);
      cg.gain.setValueAtTime(0.04, now + off);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.09);
      clink.connect(cg);
      cg.connect(getBus());
      clink.start(now + off);
      clink.stop(now + off + 0.1);
    });
  }

  function playPlayerDeath() {
    if (!ready()) return;
    const now = ctx.currentTime;

    // Iconic deep solemn "YOU DIED" funeral impact + dark gothic minor brass/choir chord
    const impact = ctx.createOscillator();
    const ig = ctx.createGain();
    impact.type = 'sine';
    impact.frequency.setValueAtTime(76, now);
    impact.frequency.exponentialRampToValueAtTime(27, now + 0.9);
    ig.gain.setValueAtTime(0.42, now);
    ig.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
    impact.connect(ig);
    ig.connect(getBus());
    impact.start(now);
    impact.stop(now + 1.15);

    // Solemn D-minor funeral bass chord (D2, A2, D3, F3, A3) with slow dark lowpass fade
    const chordFilter = ctx.createBiquadFilter();
    chordFilter.type = 'lowpass';
    chordFilter.frequency.setValueAtTime(680, now + 0.05);
    chordFilter.frequency.exponentialRampToValueAtTime(140, now + 2.55);
    chordFilter.Q.value = 1.1;
    chordFilter.connect(getBus());

    const notes = [
      { f: 73.42,  vol: 0.18, type: 'sawtooth' }, // D2
      { f: 110.0,  vol: 0.14, type: 'sawtooth' }, // A2
      { f: 146.83, vol: 0.13, type: 'triangle' }, // D3
      { f: 174.61, vol: 0.11, type: 'sawtooth' }, // F3 (mournful minor 3rd)
      { f: 220.0,  vol: 0.08, type: 'sine' },     // A3
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = n.type;
      osc.frequency.setValueAtTime(n.f, now + 0.04);
      osc.frequency.exponentialRampToValueAtTime(n.f * 0.985, now + 2.65);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(n.vol, now + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.65);

      osc.connect(g);
      g.connect(chordFilter);
      osc.start(now);
      osc.stop(now + 2.7);
    }

    // Funeral cathedral bell toll
    const bell = ctx.createOscillator();
    const bg = ctx.createGain();
    bell.type = 'triangle';
    bell.frequency.setValueAtTime(146.83, now + 0.15);
    bg.gain.setValueAtTime(0.0001, now + 0.15);
    bg.gain.linearRampToValueAtTime(0.16, now + 0.19);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
    bell.connect(bg);
    bg.connect(getBus());
    bell.start(now + 0.15);
    bell.stop(now + 2.45);
  }

  function playVictory() {
    if (!ready()) return;
    const now = ctx.currentTime;

    // Dark triumphant Fog-Gate victory chord (open Gothic D-major cathedral brass + golden bells)
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(1850, now + 0.75);
    filter.frequency.exponentialRampToValueAtTime(520, now + 2.75);
    filter.connect(getBus());

    const brass = [
      { f: 73.42,  vol: 0.16, type: 'sawtooth', delay: 0.0 },  // D2
      { f: 110.0,  vol: 0.13, type: 'sawtooth', delay: 0.04 }, // A2
      { f: 146.83, vol: 0.14, type: 'triangle', delay: 0.08 }, // D3
      { f: 185.0,  vol: 0.11, type: 'sawtooth', delay: 0.16 }, // F#3 (triumphant major 3rd)
      { f: 220.0,  vol: 0.11, type: 'triangle', delay: 0.22 }, // A3
      { f: 293.66, vol: 0.10, type: 'sine',     delay: 0.28 }, // D4
    ];
    for (const n of brass) {
      const t = now + n.delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = n.type;
      osc.frequency.setValueAtTime(n.f, t);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(n.vol, t + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);

      osc.connect(g);
      g.connect(filter);
      osc.start(t);
      osc.stop(t + 2.65);
    }

    // Golden fog-gate bell chimes
    [587.33, 880.0, 1174.66].forEach((freq, i) => {
      const t = now + 0.18 + i * 0.14;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11 / (1 + i * 0.25), t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
      osc.connect(g);
      g.connect(getBus());
      osc.start(t);
      osc.stop(t + 1.85);
    });
  }

  function playStaminaEmpty() {
    if (!ready()) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(132, now);
    osc.frequency.exponentialRampToValueAtTime(78, now + 0.085);
    g.gain.setValueAtTime(0.1, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    osc.connect(g);
    g.connect(getBus());
    osc.start(now);
    osc.stop(now + 0.11);
  }

  return {
    unlock,
    setMuted,
    isMuted,
    startAmbience,
    stopAmbience,
    playSwordSwing,
    playHit,
    playBlock,
    playParry,
    playRoll,
    playEstus,
    playJump,
    playPlayerHurt,
    playEnemyTelegraph,
    playEnemyDeath,
    playPlayerDeath,
    playVictory,
    playStaminaEmpty,
  };
}
