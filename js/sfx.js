// ============================================================================
// Web Audio API Synthesizer for 《投票冰的啦》(Zero External Audio Files)
// ============================================================================

export const SFX = (() => {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, endFreq, dur, type = 'square', vol = 0.11, delay = 0) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    }
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  function noise(dur, vol = 0.12, freq = 1200, filterType = 'lowpass', delay = 0) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime + delay;
    const bufSize = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, bufSize, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(now);
  }

  return {
    isMuted: () => muted,
    toggleMute() { muted = !muted; return muted; },
    unlock() { ensure(); },
    click() { tone(680, 920, 0.045, 'triangle', 0.08); },
    attack(isRanged = false) {
      if (isRanged) {
        tone(560, 300, 0.07, 'triangle', 0.08);
      } else {
        noise(0.055, 0.09, 1200);
        tone(260, 130, 0.065, 'sine', 0.08);
      }
    },
    hit(isCrit = false) {
      if (isCrit) {
        noise(0.13, 0.20, 1700);
        tone(260, 75, 0.14, 'sawtooth', 0.14);
      } else {
        noise(0.07, 0.11, 1350);
        tone(175, 70, 0.08, 'square', 0.09);
      }
    },
    skill() {
      tone(440, 880, 0.13, 'triangle', 0.11);
      noise(0.08, 0.09, 1800);
    },
    ult() {
      tone(220, 880, 0.28, 'sawtooth', 0.14, 0);
      tone(440, 1320, 0.28, 'triangle', 0.12, 0.06);
      noise(0.24, 0.16, 1900);
    },
    stun() {
      tone(620, 240, 0.18, 'sine', 0.12, 0);
      tone(520, 210, 0.18, 'triangle', 0.10, 0.09);
    },
    convert() {
      tone(523, 659, 0.10, 'triangle', 0.12, 0);
      tone(659, 784, 0.10, 'triangle', 0.12, 0.07);
      tone(784, 1046, 0.18, 'sine', 0.14, 0.14);
    },
    whistle() {
      tone(2650, 2780, 0.16, 'sine', 0.10, 0);
      tone(2720, 2450, 0.18, 'sine', 0.10, 0.17);
    },
    blackout() {
      tone(480, 45, 0.42, 'sawtooth', 0.16, 0);
      noise(0.18, 0.16, 900, 'bandpass', 0.04);
    },
    fever() {
      // Energetic "凍蒜!" campaign fanfare
      const notes = [523, 659, 784, 1046, 784, 1046];
      notes.forEach((f, i) => tone(f, f, 0.10, 'square', 0.09, i * 0.09));
    },
    propaganda() {
      // Catchy political talk-show jingle
      const notes = [587, 740, 880, 740, 988, 1175];
      notes.forEach((f, i) => tone(f, f, 0.11, 'triangle', 0.10, i * 0.10));
    },
    airdrop() {
      tone(880, 587, 0.14, 'sine', 0.10, 0);
      tone(587, 1175, 0.18, 'triangle', 0.10, 0.12);
    },
    ballotTick() {
      tone(1050, 1320, 0.04, 'triangle', 0.06);
    },
    shutter() {
      noise(0.05, 0.14, 3400, 'highpass', 0);
      tone(1400, 900, 0.04, 'square', 0.06, 0.01);
    },
    victory() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.18, 'triangle', 0.13, i * 0.12));
      tone(1046, 1318, 0.40, 'sine', 0.14, 0.50);
    },
    defeat() {
      [392, 370, 349, 294].forEach((f, i) => tone(f, f * 0.96, 0.25, 'sawtooth', 0.09, i * 0.22));
    }
  };
})();
