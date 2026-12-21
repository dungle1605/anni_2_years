// 8-bit Chiptune Web Audio Synthesizer + optional MediaStreamDestination for clip recording

export class PixelAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.streamDest = null;
    this.sfxEnabled = true;
    this.musicEnabled = true;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1.0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.musicEnabled && !this.musicTimer) {
      this.startMusicLoop();
    }
  }

  getRecordingStream() {
    this.unlock();
    if (!this.ctx || !this.masterGain) return null;
    if (!this.streamDest && typeof this.ctx.createMediaStreamDestination === 'function') {
      this.streamDest = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.streamDest);
    }
    return this.streamDest ? this.streamDest.stream : null;
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = Boolean(enabled);
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = Boolean(enabled);
    if (!this.musicEnabled) {
      this.stopMusicLoop();
    } else if (this.ctx) {
      this.startMusicLoop();
    }
  }

  playTone(freq, duration, { type = 'square', gain = 0.08, delay = 0, slideTo = null } = {}) {
    if (!this.ctx || !this.masterGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playMusicNote(freq, duration, { type = 'triangle', gain = 0.032 } = {}) {
    if (!this.ctx || !this.masterGain || !this.musicEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this.unlock();
    this.playTone(660, 0.06, { type: 'square', gain: 0.05 });
  }

  playDiceTick(step = 0) {
    this.unlock();
    const freqs = [320, 410, 490, 380, 520];
    this.playTone(freqs[step % freqs.length], 0.045, { type: 'square', gain: 0.045 });
  }

  playDiceLand(value) {
    this.unlock();
    const base = value === 6 ? 523.25 : 440;
    this.playTone(base, 0.09, { type: 'triangle', gain: 0.09 });
    if (value === 6) {
      this.playTone(659.25, 0.12, { type: 'square', gain: 0.06, delay: 0.07 });
    }
  }

  playHop(stepIdx = 0) {
    this.unlock();
    const freq = 392 + Math.min(stepIdx, 6) * 35;
    this.playTone(freq, 0.08, { type: 'square', gain: 0.05, slideTo: freq * 1.18 });
  }

  playShutter() {
    this.unlock();
    this.playTone(880, 0.04, { type: 'square', gain: 0.04, slideTo: 420 });
    this.playTone(1174.66, 0.08, { type: 'triangle', gain: 0.05, delay: 0.05 });
  }

  playMemoryUnlock() {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, { type: 'triangle', gain: 0.08, delay: idx * 0.075 });
    });
  }

  playCapture() {
    this.unlock();
    this.playTone(540, 0.11, { type: 'sawtooth', gain: 0.06, slideTo: 240 });
    this.playTone(360, 0.16, { type: 'square', gain: 0.06, delay: 0.09, slideTo: 620 });
  }

  playGoal() {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.15, { type: 'square', gain: 0.065, delay: idx * 0.08 });
    });
  }

  playVictory() {
    this.unlock();
    const melody = [
      [523.25, 0.14],
      [659.25, 0.14],
      [783.99, 0.14],
      [1046.5, 0.28],
      [880.0, 0.14],
      [1046.5, 0.45]
    ];
    let t = 0;
    for (const [f, d] of melody) {
      this.playTone(f, d, { type: 'square', gain: 0.07, delay: t });
      this.playTone(f * 0.5, d, { type: 'triangle', gain: 0.06, delay: t });
      t += d * 0.85;
    }
  }

  startMusicLoop() {
    if (this.musicTimer) return;
    // Cozy romantic 8-bit ballad progression (C - G/B - Am - F - G - C)
    const melody = [
      523.25, 0, 659.25, 783.99, 659.25, 0, 587.33, 523.25,
      493.88, 0, 587.33, 783.99, 659.25, 0, 0, 0,
      440.0, 0, 523.25, 659.25, 587.33, 0, 523.25, 440.0,
      349.23, 440.0, 523.25, 659.25, 587.33, 0, 0, 0,
      523.25, 0, 659.25, 783.99, 880.0, 0, 783.99, 659.25,
      587.33, 0, 659.25, 587.33, 523.25, 0, 0, 0
    ];
    const bass = [
      261.63, 0, 0, 0, 196.0, 0, 0, 0,
      246.94, 0, 0, 0, 196.0, 0, 0, 0,
      220.0, 0, 0, 0, 164.81, 0, 0, 0,
      174.61, 0, 0, 0, 196.0, 0, 0, 0,
      261.63, 0, 0, 0, 220.0, 0, 0, 0,
      196.0, 0, 0, 0, 261.63, 0, 0, 0
    ];
    const arp = [
      392.0, 523.25, 659.25, 523.25, 392.0, 523.25, 659.25, 523.25,
      392.0, 493.88, 587.33, 493.88, 392.0, 493.88, 587.33, 493.88,
      329.63, 440.0, 523.25, 440.0, 329.63, 440.0, 523.25, 440.0,
      349.23, 440.0, 523.25, 440.0, 392.0, 493.88, 587.33, 493.88,
      392.0, 523.25, 659.25, 523.25, 349.23, 440.0, 523.25, 440.0,
      392.0, 493.88, 587.33, 493.88, 392.0, 523.25, 659.25, 523.25
    ];

    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const i = this.musicStep % melody.length;
      if (melody[i]) this.playMusicNote(melody[i], 0.34, { type: 'triangle', gain: 0.03 });
      if (bass[i]) this.playMusicNote(bass[i], 0.55, { type: 'sine', gain: 0.026 });
      if (arp[i]) this.playMusicNote(arp[i], 0.18, { type: 'sine', gain: 0.014 });
      this.musicStep += 1;
    }, 280);
  }

  stopMusicLoop() {
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
