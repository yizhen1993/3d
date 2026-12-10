class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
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

  playTone({ freq = 440, endFreq = 440, duration = 0.14, type = 'sine', gain = 0.12, delay = 0 }) {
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
    amp.gain.linearRampToValueAtTime(gain, now + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCollect(points = 1) {
    if (points >= 3) {
      this.playTone({ freq: 523.25, endFreq: 659.25, duration: 0.11, type: 'triangle', gain: 0.15, delay: 0 });
      this.playTone({ freq: 659.25, endFreq: 783.99, duration: 0.11, type: 'triangle', gain: 0.15, delay: 0.07 });
      this.playTone({ freq: 783.99, endFreq: 1046.5, duration: 0.18, type: 'triangle', gain: 0.16, delay: 0.14 });
    } else if (points === 2) {
      this.playTone({ freq: 587.33, endFreq: 783.99, duration: 0.11, type: 'triangle', gain: 0.14, delay: 0 });
      this.playTone({ freq: 783.99, endFreq: 987.77, duration: 0.15, type: 'triangle', gain: 0.14, delay: 0.07 });
    } else {
      this.playTone({ freq: 523.25, endFreq: 783.99, duration: 0.13, type: 'sine', gain: 0.12 });
    }
  }

  playJump() {
    this.playTone({ freq: 240, endFreq: 520, duration: 0.14, type: 'sine', gain: 0.1 });
  }

  playDash() {
    this.playTone({ freq: 380, endFreq: 180, duration: 0.16, type: 'triangle', gain: 0.11 });
  }

  playBump() {
    this.playTone({ freq: 180, endFreq: 95, duration: 0.18, type: 'square', gain: 0.08 });
    this.playTone({ freq: 320, endFreq: 480, duration: 0.12, type: 'sine', gain: 0.08, delay: 0.04 });
  }

  playVictory(won = true) {
    const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 349.23, 329.63, 261.63];
    notes.forEach((n, i) => {
      this.playTone({ freq: n, endFreq: n, duration: 0.22, type: 'triangle', gain: 0.13, delay: i * 0.11 });
    });
  }
}

export const sfx = new SoundFX();
