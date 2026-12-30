// Synthesised sound only: granite clicks, a sliding rumble, broom swishes and a score
// chime, all built with WebAudio oscillators and filtered noise. No audio files, so the
// game loads nothing over the network. The context is created on the first user gesture.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.slideNodes = null;
    this.lastSweepAt = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.9;
    return this.muted;
  }

  noiseBuffer(seconds) {
    if (this.cachedNoise && this.cachedNoise.duration >= seconds) return this.cachedNoise;
    const rate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, Math.floor(rate * seconds), rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    this.cachedNoise = buffer;
    return buffer;
  }

  // Granite on granite: a short bright tick whose pitch and weight follow the impact.
  click(intensity) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const strength = Math.min(1, Math.max(0.08, intensity));
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1500 + strength * 900, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.07);
    gain.gain.setValueAtTime(0.22 * strength, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  // Release whoosh as the stone leaves the hand.
  whoosh() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.45);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(500, t);
    filter.frequency.exponentialRampToValueAtTime(1600, t + 0.3);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.14, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
  }

  // One broom stroke; throttled so holding sweep does not stack into a roar.
  sweep() {
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    if (now - this.lastSweepAt < 190) return;
    this.lastSweepAt = now;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.18);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2400;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.07, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
  }

  // Low rumble while any stone slides; call setSliding(speed) each frame, 0 to stop.
  setSliding(speed) {
    if (!this.ctx || this.muted) speed = 0;
    if (speed > 12 && !this.slideNodes) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer(1.2);
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(this.master);
      src.start();
      this.slideNodes = { src, filter, gain };
    }
    if (this.slideNodes) {
      const t = this.ctx.currentTime;
      const level = Math.min(0.11, speed / 4200);
      this.slideNodes.gain.gain.setTargetAtTime(level, t, 0.08);
      this.slideNodes.filter.frequency.setTargetAtTime(240 + speed * 0.9, t, 0.1);
      if (speed <= 12) {
        const nodes = this.slideNodes;
        this.slideNodes = null;
        nodes.gain.gain.setTargetAtTime(0, t, 0.06);
        setTimeout(() => { try { nodes.src.stop(); } catch { /* already stopped */ } }, 320);
      }
    }
  }

  // Two-note chime when an end is scored; a soft thud when a stone is removed.
  chime(good) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = good ? [659.25, 987.77] : [392, 311.13];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = t + i * 0.14;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.13, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
      osc.connect(gain).connect(this.master);
      osc.start(start);
      osc.stop(start + 0.6);
    });
  }

  thud() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + 0.16);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.22);
  }
}
