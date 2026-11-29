// audio.js — tiny WebAudio sound effects, synthesized, no audio files.
// The context is created on the first user gesture; silent until then.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.unlocked = false; // true only after a user gesture (autoplay policy)
  }

  unlock() {
    this.unlocked = true;
    this.ensure();
  }

  ensure() {
    if (!this.unlocked) return null;
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  blip(freq, dur, type = 'sine', vol = 0.12) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  }

  play(name) {
    if (name === 'place') this.blip(520, 0.07, 'triangle', 0.1);
    else if (name === 'pop') this.blip(300, 0.09, 'square', 0.08);
    else if (name === 'break') this.blip(140, 0.16, 'sawtooth', 0.1);
    else if (name === 'goal') { this.blip(660, 0.12, 'sine', 0.14); setTimeout(() => this.blip(880, 0.2, 'sine', 0.14), 110); }
    else if (name === 'boom') {
      const ctx = this.ensure();
      if (!ctx || this.muted) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(120, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(35, ctx.currentTime + 0.35);
      g.gain.setValueAtTime(0.22, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.4);
    }
  }

  thud(strength) {
    if (strength < 0.7) return;
    this.blip(90 + strength * 20, 0.1, 'sine', Math.min(0.16, strength * 0.05));
  }
}
