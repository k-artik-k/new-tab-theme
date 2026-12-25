(function () {
  const root = window.TabOS = window.TabOS || {};
  const cfg = root.snowConfig;
  const pal = cfg.palette;

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function resample(oldArr, newLen) {
    const out = new Float32Array(newLen);
    if (!oldArr || oldArr.length === 0) return out;
    if (oldArr.length === 1) { out.fill(oldArr[0]); return out; }
    const scale = (oldArr.length - 1) / Math.max(1, newLen - 1);
    for (let i = 0; i < newLen; i++) {
      const pos = i * scale;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const a = oldArr[idx];
      const b = oldArr[Math.min(oldArr.length - 1, idx + 1)];
      out[i] = a + (b - a) * frac;
    }
    return out;
  }

  class TerrainSimulation {
    constructor() {
      this.cellW = cfg.terrain.cellWidth;
      this.width = 0;
      this.height = 0;
      this.ground = new Float32Array(0);
      this.groundMax = cfg.terrain.groundMaxCap;

      this.roof = new Float32Array(0);
      this.roofLip = new Float32Array(0);
      this.roofRect = null;
      this.roofMax = cfg.terrain.roofMaxCap;
      this.seed = Math.random() * 100;
    }

    initGround(width, height, preserve) {
      this.width = width;
      this.height = height;
      this.groundMax = Math.min(cfg.terrain.groundMaxCap, Math.max(44, height * 0.1));
      const cols = Math.max(24, Math.ceil(width / this.cellW) + 1);
      if (preserve && this.ground.length > 0) {
        this.ground = resample(this.ground, cols);
        for (let i = 0; i < cols; i++) this.ground[i] = clamp(this.ground[i], 0, this.groundMax);
      } else {
        // Start completely bare (0px) — ground only begins accumulating after roof is filled!
        this.ground = new Float32Array(cols);
      }
    }

    syncRoof(rect, preserve) {
      if (!rect || rect.width < 60 || rect.height < 40) {
        this.roofRect = null;
        this.roof = new Float32Array(0);
        this.roofLip = new Float32Array(0);
        return;
      }
      const cols = Math.max(20, Math.ceil(rect.width / this.cellW) + 1);
      const changedWidth = !this.roofRect || Math.abs(this.roofRect.width - rect.width) > 4;
      this.roofRect = {
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      };
      if (!this.roof.length) {
        // Start completely bare (0px) — snow builds naturally from scratch on the terminal top!
        this.roof = new Float32Array(cols);
        this.roofLip = new Float32Array(cols);
        for (let i = 0; i < cols; i++) {
          const u = i / Math.max(1, cols - 1);
          this.roofLip[i] = Math.max(0.8, 3.6 + Math.sin(u * Math.PI * 9.5 + this.seed * 2.1) * 1.8 + Math.sin(u * Math.PI * 4.2 + this.seed) * 1.0);
        }
      } else if (changedWidth) {
        this.roof = resample(this.roof, cols);
        this.roofLip = resample(this.roofLip, cols);
      }
    }

    reset() {
      this.seed = Math.random() * 100;
      this.initGround(this.width, this.height, false);
      if (this.roofRect) {
        this.roof = new Float32Array(0);
        this.roofLip = new Float32Array(0);
        this.syncRoof(this.roofRect, false);
      }
    }

    // Smoothly dust snow across the terminal roof from scratch (~2.5 min to fill at calm snowfall)
    dustRoof(dt, density) {
      const len = this.roof.length;
      if (len < 3) return;
      const rate = cfg.terrain.roofFrostRate * density * dt;
      for (let i = 0; i < len; i++) {
        const u = i / (len - 1);
        const taper = Math.pow(Math.sin(u * Math.PI), 0.24);
        const shape = 0.8 + 0.2 * (Math.sin(u * Math.PI * 3.1 + this.seed) * 0.6 + Math.sin(u * Math.PI * 6.5 + this.seed * 1.3) * 0.4);
        // Let edges build softer and thinner naturally while center mounds up
        this.roof[i] = Math.min(this.roofMax, this.roof[i] + rate * shape * (0.28 + 0.72 * taper));
      }
    }

    // Smoothly dust snow along the bottom viewport edge (only called once roof is filled!)
    dustGround(dt, density) {
      const len = this.ground.length;
      if (len < 3) return;
      const rate = cfg.terrain.groundFrostRate * density * dt;
      const s = this.seed + 3.1;
      for (let i = 0; i < len; i++) {
        const n = 0.78 + 0.22 * (Math.sin(i * 0.015 + s) * 0.6 + Math.sin(i * 0.037 + s * 1.4) * 0.4);
        this.ground[i] = Math.min(this.groundMax, this.ground[i] + rate * n);
      }
    }

    // Returns true once the terminal window title bar is organically filled from scratch
    isRoofFilled() {
      const len = this.roof.length;
      if (len < 12) return false;
      const pad = Math.min(4, Math.floor(len * 0.04));
      let sum = 0;
      let covered = 0;
      let count = 0;
      for (let i = pad; i < len - pad; i++) {
        const h = this.roof[i];
        sum += h;
        if (h >= cfg.terrain.roofFillMinCol) covered++;
        count++;
      }
      if (!count) return false;
      return (covered / count) >= cfg.terrain.roofFillCoverage && (sum / count) >= cfg.terrain.roofFillAvg;
    }

    hasGroundSnow() {
      for (let i = 0; i < this.ground.length; i++) {
        if (this.ground[i] > 0.4) return true;
      }
      return false;
    }

    getSurfaceY(surface, x) {
      if (surface === 'roof' && this.roofRect && this.roof.length) {
        const local = x - this.roofRect.left;
        if (local < -2 || local > this.roofRect.width + 2) return null;
        const idx = clamp(local / this.cellW, 0, this.roof.length - 1);
        const i0 = Math.floor(idx);
        const i1 = Math.min(this.roof.length - 1, i0 + 1);
        const f = idx - i0;
        const h = this.roof[i0] + (this.roof[i1] - this.roof[i0]) * f;
        return this.roofRect.top - h;
      }
      if (!this.ground.length) return this.height;
      const idx = clamp(x / this.cellW, 0, this.ground.length - 1);
      const i0 = Math.floor(idx);
      const i1 = Math.min(this.ground.length - 1, i0 + 1);
      const f = idx - i0;
      const h = this.ground[i0] + (this.ground[i1] - this.ground[i0]) * f;
      return this.height - h;
    }

    getSurfaceHeight(surface, x) {
      if (surface === 'roof' && this.roofRect && this.roof.length) {
        const i = clamp(Math.round((x - this.roofRect.left) / this.cellW), 0, this.roof.length - 1);
        return this.roof[i];
      }
      if (!this.ground.length) return 0;
      const i = clamp(Math.round(x / this.cellW), 0, this.ground.length - 1);
      return this.ground[i];
    }

    getSlope(surface, x) {
      const yL = this.getSurfaceY(surface, x - this.cellW);
      const yR = this.getSurfaceY(surface, x + this.cellW);
      if (yL === null || yR === null) return 0;
      return (yR - yL) / (this.cellW * 2);
    }

    // Wide soft Gaussian-like spread so landing flakes create smooth rolling bumps
    depositSpread(arr, center, maxH, amount, radiusCells, taperEdges) {
      const len = arr.length;
      if (len < 3) return;
      const lo = Math.max(0, center - radiusCells);
      const hi = Math.min(len - 1, center + radiusCells);
      let weightSum = 0;
      for (let i = lo; i <= hi; i++) {
        const u = Math.abs(i - center) / (radiusCells + 1);
        weightSum += Math.cos(u * Math.PI * 0.5);
      }
      if (weightSum <= 0) return;
      for (let i = lo; i <= hi; i++) {
        const u = Math.abs(i - center) / (radiusCells + 1);
        const w = Math.cos(u * Math.PI * 0.5) / weightSum;
        const edge = taperEdges ? (0.3 + 0.7 * Math.min(1, Math.min(i, len - 1 - i) / 3.5)) : 1;
        arr[i] = Math.min(maxH, arr[i] + amount * w * edge);
      }
    }

    deposit(surface, x, amount) {
      if (surface === 'roof') {
        if (!this.roofRect || !this.roof.length) return;
        const i = Math.round((x - this.roofRect.left) / this.cellW);
        if (i < 0 || i >= this.roof.length) return;
        this.depositSpread(this.roof, i, this.roofMax, amount, 4, true);
        return;
      }
      if (!this.ground.length) return;
      const i = clamp(Math.round(x / this.cellW), 0, this.ground.length - 1);
      this.depositSpread(this.ground, i, this.groundMax, amount, 5, false);
    }

    addMound(surface, x, radiusPx, peakHeight) {
      const arr = surface === 'roof' ? this.roof : this.ground;
      if (!arr.length) return;
      const originX = surface === 'roof' && this.roofRect ? this.roofRect.left : 0;
      const maxH = surface === 'roof' ? this.roofMax : this.groundMax;
      const center = (x - originX) / this.cellW;
      const rad = Math.max(4, Math.ceil(radiusPx / this.cellW));
      const lo = Math.max(0, Math.floor(center - rad));
      const hi = Math.min(arr.length - 1, Math.ceil(center + rad));
      for (let i = lo; i <= hi; i++) {
        const u = Math.abs(i - center) / rad;
        if (u > 1) continue;
        const bump = Math.cos(u * Math.PI * 0.5);
        arr[i] = Math.min(maxH, arr[i] + peakHeight * bump * bump);
      }
    }

    plow(surface, x, radiusPx, depthCut) {
      const arr = surface === 'roof' ? this.roof : this.ground;
      if (!arr.length) return 0;
      const originX = surface === 'roof' && this.roofRect ? this.roofRect.left : 0;
      const center = (x - originX) / this.cellW;
      const radCells = Math.max(2, Math.ceil(radiusPx / this.cellW));
      const lo = Math.max(0, Math.floor(center - radCells));
      const hi = Math.min(arr.length - 1, Math.ceil(center + radCells));
      let removed = 0;
      for (let i = lo; i <= hi; i++) {
        const u = Math.abs(i - center) / radCells;
        if (u > 1) continue;
        const w = Math.cos(u * Math.PI * 0.5);
        const cut = Math.min(arr[i], depthCut * w);
        if (cut > 0) {
          arr[i] -= cut;
          if (arr[i] < 0.7 && u < 0.55) arr[i] = 0;
          removed += cut;
        }
      }
      return removed;
    }

    relaxArray(arr, maxSlope, rate, zeroGuard) {
      const len = arr.length;
      if (len < 3) return;
      for (let i = 1; i < len - 1; i++) {
        if (arr[i] === 0 && arr[i - 1] < 2.2 && arr[i + 1] < 2.2) continue;
        const diffL = arr[i] - arr[i - 1];
        if (Math.abs(diffL) > maxSlope && (diffL > 0 ? arr[i] : arr[i - 1]) > zeroGuard) {
          const move = (Math.abs(diffL) - maxSlope) * rate * (diffL > 0 ? 1 : -1);
          arr[i] -= move;
          arr[i - 1] += move;
        }
        const diffR = arr[i] - arr[i + 1];
        if (Math.abs(diffR) > maxSlope && (diffR > 0 ? arr[i] : arr[i + 1]) > zeroGuard) {
          const move = (Math.abs(diffR) - maxSlope) * rate * (diffR > 0 ? 1 : -1);
          arr[i] -= move;
          arr[i + 1] += move;
        }
      }
    }

    update(dt) {
      const rate = clamp(cfg.terrain.relaxRate * (dt * 30), 0.015, 0.16);
      this.relaxArray(this.ground, cfg.terrain.maxSlope, rate, 2.5);
      if (this.roof.length) {
        this.relaxArray(this.roof, cfg.terrain.maxSlope * 1.15, rate * 0.85, 2.5);
      }
    }

    fillPureSnow(ctx) {
      ctx.fillStyle = pal.snow;
      ctx.fill();
    }

    drawGround(ctx) {
      const arr = this.ground;
      if (arr.length < 2) return;
      const w = this.width;
      const h = this.height;
      const cw = this.cellW;

      ctx.save();
      let segStart = -1;
      for (let i = 0; i <= arr.length; i++) {
        const hasSnow = i < arr.length && arr[i] > 0.4;
        if (hasSnow && segStart === -1) {
          segStart = i;
        } else if (!hasSnow && segStart !== -1) {
          const segEnd = i - 1;
          ctx.beginPath();
          const sx = segStart * cw;
          ctx.moveTo(Math.max(0, sx - cw), h);
          ctx.lineTo(sx, h - arr[segStart]);
          for (let j = segStart + 1; j < segEnd; j++) {
            const xc = (j * cw + (j + 1) * cw) * 0.5;
            const yc = h - (arr[j] + arr[j + 1]) * 0.5;
            ctx.quadraticCurveTo(j * cw, h - arr[j], xc, yc);
          }
          const ex = Math.min(w, segEnd * cw);
          ctx.lineTo(ex, h - arr[segEnd]);
          ctx.lineTo(Math.min(w, ex + cw), h);
          ctx.closePath();
          this.fillPureSnow(ctx);
          segStart = -1;
        }
      }
      ctx.restore();
    }

    drawRoof(ctx) {
      const r = this.roofRect;
      const arr = this.roof;
      const lip = this.roofLip;
      if (!r || arr.length < 3) return;
      const cw = this.cellW;

      ctx.save();
      let segStart = -1;
      for (let i = 0; i <= arr.length; i++) {
        const hasSnow = i < arr.length && arr[i] > 0.35;
        if (hasSnow && segStart === -1) {
          segStart = i;
        } else if (!hasSnow && segStart !== -1) {
          const segEnd = i - 1;
          if (segEnd - segStart < 3) {
            for (let k = segStart; k <= segEnd; k++) arr[k] = 0;
            segStart = -1;
            continue;
          }
          const x0 = r.left + segStart * cw;
          const x1 = Math.min(r.right, r.left + segEnd * cw);
          const isLeftCorner = segStart <= 1;
          const isRightCorner = segEnd >= arr.length - 2;
          const maxSegH = Math.max(arr[segStart], arr[Math.floor((segStart + segEnd) * 0.5)], arr[segEnd]);
          const baseBottom = r.top + Math.min(3.5, Math.max(1.0, maxSegH * 0.35));

          ctx.beginPath();
          ctx.moveTo(isLeftCorner ? r.left - 0.5 : x0 - cw * 0.4, baseBottom);
          if (isLeftCorner) {
            ctx.quadraticCurveTo(r.left - 2.0, r.top - arr[segStart] * 0.55, x0, r.top - arr[segStart]);
          } else {
            ctx.lineTo(x0, r.top - arr[segStart]);
          }
          for (let j = segStart + 1; j < segEnd; j++) {
            const px = r.left + j * cw;
            const nx = r.left + (j + 1) * cw;
            const xc = (px + nx) * 0.5;
            const yc = r.top - (arr[j] + arr[j + 1]) * 0.5;
            ctx.quadraticCurveTo(px, r.top - arr[j], xc, yc);
          }
          ctx.lineTo(x1, r.top - arr[segEnd]);
          if (isRightCorner) {
            ctx.quadraticCurveTo(r.right + 2.0, r.top - arr[segEnd] * 0.55, r.right + 0.5, baseBottom);
          } else {
            ctx.lineTo(x1 + cw * 0.4, baseBottom);
          }

          // Scalloped overhang scales smoothly from 0px up as snow accumulates
          for (let j = segEnd; j >= segStart; j -= 3) {
            const lx = Math.min(r.right, r.left + j * cw);
            const hScale = Math.min(1, arr[j] / 12);
            const drape = (lip[j] || 3.2) * hScale + Math.min(2.2, arr[j] * 0.04);
            ctx.lineTo(lx, r.top + drape);
          }
          ctx.closePath();

          this.fillPureSnow(ctx);
          segStart = -1;
        }
      }
      ctx.restore();
    }
  }

  root.SnowTerrain = TerrainSimulation;
})();
