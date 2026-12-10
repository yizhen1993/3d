class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.coinPitchStep = 0;
    this.lastCoinTime = 0;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone({ freq = 440, endFreq = 440, duration = 0.12, type = 'sine', gain = 0.12, delay = 0 }) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCoin() {
    const now = performance.now();
    if (now - this.lastCoinTime < 450) {
      this.coinPitchStep = Math.min(8, this.coinPitchStep + 1);
    } else {
      this.coinPitchStep = 0;
    }
    this.lastCoinTime = now;
    const base = 740 * Math.pow(1.06, this.coinPitchStep);
    this.playTone({ freq: base, endFreq: base * 1.45, duration: 0.09, type: 'sine', gain: 0.1 });
  }

  playLane() {
    this.playTone({ freq: 260, endFreq: 340, duration: 0.06, type: 'triangle', gain: 0.06 });
  }

  playJump() {
    this.playTone({ freq: 240, endFreq: 560, duration: 0.13, type: 'sine', gain: 0.1 });
  }

  playRoll() {
    this.playTone({ freq: 320, endFreq: 150, duration: 0.11, type: 'triangle', gain: 0.09 });
  }

  playPowerup() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone({ freq: f, endFreq: f, duration: 0.11, type: 'triangle', gain: 0.12, delay: i * 0.055 });
    });
  }

  playHoverboard() {
    this.playTone({ freq: 330, endFreq: 880, duration: 0.22, type: 'sawtooth', gain: 0.07 });
  }

  playShieldBreak() {
    this.playTone({ freq: 620, endFreq: 140, duration: 0.26, type: 'sawtooth', gain: 0.13 });
    this.playTone({ freq: 880, endFreq: 220, duration: 0.2, type: 'triangle', gain: 0.11, delay: 0.04 });
  }

  playStumble() {
    this.playTone({ freq: 190, endFreq: 95, duration: 0.18, type: 'square', gain: 0.09 });
    // Chaser whistle chirp
    this.playTone({ freq: 1180, endFreq: 1380, duration: 0.11, type: 'sine', gain: 0.07, delay: 0.08 });
  }

  playCrash() {
    this.playTone({ freq: 160, endFreq: 48, duration: 0.32, type: 'sawtooth', gain: 0.15 });
    this.playTone({ freq: 1200, endFreq: 980, duration: 0.25, type: 'sine', gain: 0.08, delay: 0.16 });
  }
}

export const sfx = new SoundFX();
