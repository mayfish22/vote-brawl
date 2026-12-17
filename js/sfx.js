// ============================================================================
// Web Audio API Synthesizer for 《投票冰的啦》(Zero External Audio Files)
// P2-11: Master Gain + DynamicsCompressor, 50ms throttle, 24-voice cap,
//        reusable noise buffer, immediate mute fade & localStorage persistence.
// ============================================================================

const MUTE_KEY = 'vote_brawl_muted';
const MAX_ACTIVE_VOICES = 24;
const THROTTLE_MS = 50;

export const SFX = (() => {
  let ctx = null;
  let master = null;
  let comp = null;
  let noiseBuf = null;
  let muted = false;
  let activeVoices = 0;
  const lastPlay = new Map();

  try {
    muted = localStorage.getItem(MUTE_KEY) === '1';
  } catch (_) {}

  function ensure(allowCreate = false) {
    if (muted) return null;
    if (!ctx && allowCreate) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.7;
        comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 6;
        comp.attack.value = 0.004;
        comp.release.value = 0.12;
        master.connect(comp);
        comp.connect(ctx.destination);

        // Pre-build reusable 1-second white noise buffer
        const len = ctx.sampleRate;
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
    }
    if (!ctx) return null;
    if (ctx.state !== 'running') {
      if (allowCreate && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx.state === 'running' ? ctx : null;
    }
    return ctx;
  }

  function throttled(tag) {
    const now = performance.now();
    const prev = lastPlay.get(tag) || 0;
    if (now - prev < THROTTLE_MS) return true;
    lastPlay.set(tag, now);
    return false;
  }

  function tone(freq, endFreq, dur, type = 'square', vol = 0.11, delay = 0) {
    const c = ensure(false);
    if (!c || !master || activeVoices >= MAX_ACTIVE_VOICES) return;
    activeVoices++;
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
    gain.connect(master);
    osc.onended = () => {
      activeVoices = Math.max(0, activeVoices - 1);
      try { osc.disconnect(); gain.disconnect(); } catch (_) {}
    };
    osc.start(now);
    osc.stop(now + dur + 0.015);
  }

  function noise(dur, vol = 0.12, freq = 1200, filterType = 'lowpass', delay = 0) {
    const c = ensure(false);
    if (!c || !master || !noiseBuf || activeVoices >= MAX_ACTIVE_VOICES) return;
    activeVoices++;
    const now = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const filter = c.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.onended = () => {
      activeVoices = Math.max(0, activeVoices - 1);
      try { src.disconnect(); filter.disconnect(); gain.disconnect(); } catch (_) {}
    };
    src.start(now, Math.random() * 0.4, dur + 0.02);
    src.stop(now + dur + 0.02);
  }

  return {
    isMuted: () => muted,
    toggleMute() {
      muted = !muted;
      try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (_) {}
      if (ctx && master) {
        const now = ctx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(master.gain.value, now);
        master.gain.linearRampToValueAtTime(muted ? 0 : 0.7, now + 0.02);
      }
      if (!muted) ensure(true);
      return muted;
    },
    unlock() {
      ensure(true);
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    click() {
      if (throttled('click')) return;
      ensure(true);
      tone(680, 920, 0.045, 'triangle', 0.08);
    },
    attack(isRanged = false) {
      if (throttled('attack')) return;
      if (isRanged) {
        tone(560, 300, 0.07, 'triangle', 0.08);
      } else {
        noise(0.055, 0.09, 1200);
        tone(260, 130, 0.065, 'sine', 0.08);
      }
    },
    hit(isCrit = false) {
      if (throttled('hit')) return;
      if (isCrit) {
        noise(0.13, 0.18, 1700);
        tone(260, 75, 0.14, 'sawtooth', 0.12);
      } else {
        noise(0.07, 0.10, 1350);
        tone(175, 70, 0.08, 'square', 0.08);
      }
    },
    skill() {
      if (throttled('skill')) return;
      tone(440, 880, 0.13, 'triangle', 0.10);
      noise(0.08, 0.09, 1800);
    },
    ult() {
      if (throttled('ult')) return;
      tone(220, 880, 0.28, 'sawtooth', 0.13, 0);
      tone(440, 1320, 0.28, 'triangle', 0.11, 0.06);
      noise(0.24, 0.14, 1900);
    },
    stun() {
      if (throttled('stun')) return;
      tone(620, 240, 0.18, 'sine', 0.11, 0);
      tone(520, 210, 0.18, 'triangle', 0.09, 0.09);
    },
    convert() {
      if (throttled('convert')) return;
      tone(523, 659, 0.10, 'triangle', 0.11, 0);
      tone(659, 784, 0.10, 'triangle', 0.11, 0.07);
      tone(784, 1046, 0.18, 'sine', 0.13, 0.14);
    },
    whistle() {
      if (throttled('whistle')) return;
      tone(2650, 2780, 0.16, 'sine', 0.09, 0);
      tone(2720, 2450, 0.18, 'sine', 0.09, 0.17);
    },
    blackout() {
      if (throttled('blackout')) return;
      tone(480, 45, 0.42, 'sawtooth', 0.14, 0);
      noise(0.18, 0.14, 900, 'bandpass', 0.04);
    },
    fever() {
      if (throttled('fever')) return;
      const notes = [523, 659, 784, 1046, 784, 1046];
      notes.forEach((f, i) => tone(f, f, 0.10, 'square', 0.08, i * 0.09));
    },
    propaganda() {
      if (throttled('propaganda')) return;
      const notes = [587, 740, 880, 740, 988, 1175];
      notes.forEach((f, i) => tone(f, f, 0.11, 'triangle', 0.09, i * 0.10));
    },
    airdrop() {
      if (throttled('airdrop')) return;
      tone(880, 587, 0.14, 'sine', 0.09, 0);
      tone(587, 1175, 0.18, 'triangle', 0.09, 0.12);
    },
    shutter() {
      noise(0.05, 0.12, 3400, 'highpass', 0);
      tone(1400, 900, 0.04, 'square', 0.06, 0.01);
    },
    victory() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.18, 'triangle', 0.12, i * 0.12));
      tone(1046, 1318, 0.40, 'sine', 0.13, 0.50);
    },
    defeat() {
      [392, 370, 349, 294].forEach((f, i) => tone(f, f * 0.96, 0.25, 'sawtooth', 0.09, i * 0.22));
    }
  };
})();
