(function () {
  const root = window.TabOS = window.TabOS || {};

  class SnowAudio {
    constructor() {
      this.enabled = false;
      this.ctx = null;
      this.noiseBuffer = null;
      this.windGain = null;
      this.windFilter = null;
      this.lastBrush = 0;
    }

    ensure() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      if (this.ctx) {
        this.ctx.resume().catch(() => {});
        return true;
      }
      try { this.ctx = new AC(); } catch { return false; }

      const len = this.ctx.sampleRate * 2.5;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        last = (last + (Math.random() * 2 - 1) * 0.09) * 0.99;
        data[i] = last * 3;
      }
      this.noiseBuffer = buf;

      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 320;
      this.windFilter.Q.value = 1.1;

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;

      src.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.ctx.destination);
      this.ctx.resume().then(() => src.start()).catch(() => {});
      return true;
    }

    setEnabled(on) {
      this.enabled = !!on;
      if (this.enabled) return this.ensure();
      if (this.windGain && this.ctx) {
        this.windGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
      }
      return true;
    }

    updateWind(strength, active) {
      if (!this.ctx || !this.windGain || !this.windFilter) return;
      const targetGain = this.enabled && active && !document.hidden ? 0.008 + strength * 0.036 : 0;
      const targetFreq = 220 + strength * 420;
      this.windGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.18);
      this.windFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.2);
    }

    playBrush(intensity = 0.4) {
      if (!this.enabled || document.hidden || !this.ctx || !this.noiseBuffer) return;
      const now = performance.now();
      if (now - this.lastBrush < 95) return;
      this.lastBrush = now;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100 + Math.random() * 600;
      filter.Q.value = 0.9;
      const gain = this.ctx.createGain();
      const peak = Math.min(0.03, 0.008 + intensity * 0.02);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(peak, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(t, Math.random() * 1.5, 0.14);
    }

    playThud(strength = 0.5) {
      if (!this.enabled || document.hidden || !this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(110 + Math.random() * 25, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.14);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(Math.min(0.045, 0.015 + strength * 0.03), t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    }

    dispose() {
      if (this.windGain && this.ctx) {
        this.windGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      }
    }
  }

  root.SnowAudio = SnowAudio;
})();
