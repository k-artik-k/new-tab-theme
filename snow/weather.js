(function () {
  const root = window.TabOS = window.TabOS || {};
  const cfg = root.snowConfig;

  class WeatherController {
    constructor(initialPreset = 'calm', windOffset = 0) {
      const start = cfg.weather[initialPreset] ? initialPreset : 'calm';
      this.preset = start;
      this.target = { ...cfg.weather[start] };
      this.current = { ...cfg.weather[start] };
      this.windOffset = Math.max(-1, Math.min(1, Number(windOffset) || 0));
      this.time = Math.random() * 100;
      this.liveWind = this.current.baseWind;
      this.gustValue = 0;
    }

    setPreset(name) {
      const key = String(name || '').toLowerCase();
      const map = { snow: 'strong', snowfall: 'strong', heavy: 'strong', light: 'calm', gentle: 'breeze', wind: 'breeze', storm: 'blizzard' };
      const resolved = cfg.weather[key] ? key : map[key];
      if (!resolved) return false;
      this.preset = resolved;
      this.target = { ...cfg.weather[resolved] };
      return true;
    }

    setWindOffset(normalized) {
      this.windOffset = Math.max(-1, Math.min(1, normalized));
    }

    adjustWind(delta) {
      this.setWindOffset(this.windOffset + delta);
      return this.windOffset;
    }

    update(dt) {
      this.time += dt;
      // Smooth exponential interpolation between weather states
      const k = 1 - Math.exp(-dt * 1.15);
      for (const field of ['density', 'fallSpeed', 'baseWind', 'gustAmp', 'gustFreq', 'turbulence', 'roofAccum', 'groundAccum']) {
        this.current[field] += (this.target[field] - this.current[field]) * k;
      }

      // Layered organic gusts
      const t = this.time * this.current.gustFreq;
      this.gustValue = Math.sin(t) * 0.52 + Math.sin(t * 2.31 + 1.4) * 0.31 + Math.sin(t * 0.43 + 4.1) * 0.17;

      const userWind = this.windOffset * 2.1;
      const desiredWind = this.current.baseWind + this.gustValue * this.current.gustAmp + userWind;
      this.liveWind += (desiredWind - this.liveWind) * (1 - Math.exp(-dt * 3.2));
    }

    getWindPx() {
      return this.liveWind * 82;
    }

    getNormalizedWindStrength() {
      return Math.min(1, Math.abs(this.liveWind) / 2.6);
    }

    getSlopeX() {
      // Used for subtle terminal-window umbrella shadow angle
      const speedY = 68 * this.current.fallSpeed;
      return Math.max(-1.1, Math.min(1.1, (this.getWindPx() * 0.65) / Math.max(20, speedY)));
    }

    describe() {
      return `${this.preset} (wind ${Math.round(this.windOffset * 100)}%)`;
    }
  }

  root.SnowWeather = WeatherController;
})();
