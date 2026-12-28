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
      // Allow snow to pile all the way over the viewport if left unattended
      this.groundMax = Math.max(height + 24, 120);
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

    // Smoothly dust snow across the terminal roof from scratch, tapering to 0 at rounded ends so no cliff box forms
    dustRoof(dt, density) {
      const len = this.roof.length;
      if (len < 3) return;
      const rate = cfg.terrain.roofFrostRate * density * dt;
      const edgeSpan = Math.min(10, Math.max(5, Math.floor(len * 0.08)));
      for (let i = 0; i < len; i++) {
        const edgeDist = Math.min(i, len - 1 - i);
        if (edgeDist === 0) continue; // open cliff edge: never pile straight onto pixel 0
        const edgeTaper = edgeDist < edgeSpan ? Math.pow(edgeDist / edgeSpan, 0.85) : 1;
        const u = i / (len - 1);
        const shape = 0.78 + 0.22 * (Math.sin(u * Math.PI * 3.1 + this.seed) * 0.6 + Math.sin(u * Math.PI * 6.5 + this.seed * 1.3) * 0.4);
        this.roof[i] = Math.min(this.roofMax, this.roof[i] + rate * shape * edgeTaper);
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

    // Wind lifts tiny spindrift plumes off piled-up snow crests and drifts them downwind
    applyWindDrift(dt, liveWind, windPx, particles) {
      const strength = Math.abs(liveWind);
      if (strength < 0.7 || !particles) return;
      const dir = liveWind >= 0 ? 1 : -1;
      const minH = cfg.terrain.windErodeThreshold;
      const liftChance = Math.min(0.85, (strength - 0.6) * 0.38) * (dt * 30);

      // Spindrift off terminal roof crests
      if (this.roofRect && this.roof.length > 4 && Math.random() < liftChance) {
        const idx = 1 + Math.floor(Math.random() * (this.roof.length - 2));
        const h = this.roof[idx];
        const upwindNeighbor = this.roof[idx - dir] !== undefined ? this.roof[idx - dir] : h;
        if (h >= minH && h >= upwindNeighbor - 0.6) {
          const shave = Math.min(h - minH * 0.5, 0.25 + strength * 0.14);
          if (shave > 0.05) {
            this.roof[idx] -= shave;
            const px = this.roofRect.left + idx * this.cellW;
            const py = this.roofRect.top - this.roof[idx];
            particles.emitPuffs(px, py - 1, 1 + (strength > 1.9 ? 1 : 0), windPx * 0.58, -16 - strength * 11, 8, 22 + strength * 14);
          }
        }
      }

      // Spindrift off bottom ground snowbank
      if (this.ground.length > 4 && Math.random() < liftChance * 1.3) {
        const idx = 1 + Math.floor(Math.random() * (this.ground.length - 2));
        const h = this.ground[idx];
        const upwindNeighbor = this.ground[idx - dir] !== undefined ? this.ground[idx - dir] : h;
        if (h >= minH && h >= upwindNeighbor - 0.8) {
          const shave = Math.min(h - minH * 0.5, 0.28 + strength * 0.18);
          if (shave > 0.05) {
            this.ground[idx] -= shave;
            const px = idx * this.cellW;
            const py = this.height - this.ground[idx];
            particles.emitPuffs(px, py - 1, 1 + (strength > 1.8 ? 1 : 0), windPx * 0.64, -18 - strength * 13, 14, 24 + strength * 16);
          }
        }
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

    hasAnySnow() {
      if (this.hasGroundSnow()) return true;
      for (let i = 0; i < this.roof.length; i++) {
        if (this.roof[i] > 0.4) return true;
      }
      return false;
    }

    // Smoothly melt roof and ground drifts down to 0px (no abrupt disappear)
    melt(dt, speed = 22) {
      let remaining = false;
      const roofDrop = speed * 0.7 * dt;
      for (let i = 0; i < this.roof.length; i++) {
        if (this.roof[i] > 0) {
          this.roof[i] = Math.max(0, this.roof[i] - roofDrop * (0.85 + 0.3 * ((i % 3) * 0.5)));
          if (this.roof[i] < 0.25) this.roof[i] = 0;
          else remaining = true;
        }
      }
      const groundDrop = speed * dt;
      for (let i = 0; i < this.ground.length; i++) {
        if (this.ground[i] > 0) {
          this.ground[i] = Math.max(0, this.ground[i] - groundDrop * (0.85 + 0.3 * ((i % 3) * 0.5)));
          if (this.ground[i] < 0.25) this.ground[i] = 0;
          else remaining = true;
        }
      }
      return remaining;
    }

    serialize() {
      const pack = (arr, targetLen) => {
        const res = resample(arr, Math.min(arr.length, targetLen));
        return Array.from(res, v => Math.round(v * 10) / 10);
      };
      return {
        ground: this.ground.length ? pack(this.ground, 120) : [],
        roof: this.roof.length ? pack(this.roof, 90) : [],
        seed: Math.round(this.seed * 100) / 100,
      };
    }

    restore(snap) {
      if (!snap || typeof snap !== 'object') return false;
      if (typeof snap.seed === 'number' && Number.isFinite(snap.seed)) this.seed = snap.seed;
      if (Array.isArray(snap.ground) && snap.ground.length && this.ground.length) {
        const src = Float32Array.from(snap.ground, v => clamp(Number(v) || 0, 0, this.groundMax));
        this.ground = resample(src, this.ground.length);
      }
      if (Array.isArray(snap.roof) && snap.roof.length && this.roof.length) {
        const src = Float32Array.from(snap.roof, v => clamp(Number(v) || 0, 0, this.roofMax));
        this.roof = resample(src, this.roof.length);
      }
      return true;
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
        if (i <= 0 || i >= this.roof.length - 1) return; // flakes at extreme edge tumble off instead of forming a wall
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

    relaxArray(arr, maxSlope, rate, zeroGuard, windBias = 0) {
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
        // Subtle wind-driven creep so piles migrate downwind
        if (windBias !== 0 && arr[i] > cfg.terrain.windErodeThreshold) {
          const target = windBias > 0 ? i + 1 : i - 1;
          const creep = Math.min(arr[i] * 0.02, Math.abs(windBias));
          arr[i] -= creep;
          arr[target] = Math.min(arr === this.roof ? this.roofMax : this.groundMax, arr[target] + creep);
        }
      }
    }

    // Shed excess snow off the open left/right ends of the terminal titlebar (no imaginary retaining walls!)
    shedRoofEdges(dt, liveWind, windPx, particles) {
      const r = this.roofRect;
      const arr = this.roof;
      const len = arr.length;
      if (!r || len < 8) return;
      const maxEdge = 1.6;
      const drainRate = clamp(dt * 12, 0.08, 0.65);

      for (const side of [-1, 1]) {
        const edgeIdx = side < 0 ? 0 : len - 1;
        const innerIdx = side < 0 ? 1 : len - 2;
        const spillIdx = side < 0 ? 2 : len - 3;

        // Taper outermost cells down naturally like real snow sliding off a rounded ledge
        let spilled = arr[edgeIdx];
        arr[edgeIdx] = 0;

        if (arr[innerIdx] > maxEdge) {
          const drop = (arr[innerIdx] - maxEdge) * drainRate;
          arr[innerIdx] -= drop;
          spilled += drop;
        }
        if (arr[spillIdx] > maxEdge * 2.6) {
          const drop = (arr[spillIdx] - maxEdge * 2.6) * (drainRate * 0.6);
          arr[spillIdx] -= drop;
          spilled += drop;
        }

        if (particles && spilled > 0.12) {
          const ex = side < 0 ? (r.left - 1) : (r.right + 1);
          const count = spilled > 1.0 ? 2 : 1;
          const outVx = side * (16 + Math.random() * 24) + windPx * 0.25 + liveWind * 8;
          particles.emitPuffs(ex, r.top + 3, count, outVx, 20 + Math.random() * 25, 4, 24);
        }
      }
    }

    update(dt, liveWind = 0, particles = null, windPx = 0) {
      const rate = clamp(cfg.terrain.relaxRate * (dt * 30), 0.015, 0.16);
      const windBias = Math.abs(liveWind) > 0.9 ? clamp(liveWind * 0.035 * (dt * 30), -0.14, 0.14) : 0;
      this.relaxArray(this.ground, cfg.terrain.maxSlope, rate, 2.5, windBias);
      if (this.roof.length) {
        this.relaxArray(this.roof, cfg.terrain.maxSlope * 1.15, rate * 0.85, 2.5, windBias * 0.7);
        this.shedRoofEdges(dt, liveWind, windPx, particles);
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
          const isLeftCorner = segStart <= 2;
          const isRightCorner = segEnd >= arr.length - 3;
          const maxSegH = Math.max(arr[segStart], arr[Math.floor((segStart + segEnd) * 0.5)], arr[segEnd]);
          const baseBottom = r.top + Math.min(2.6, Math.max(0.8, maxSegH * 0.28));
          const cornerInset = 4;

          ctx.beginPath();
          if (isLeftCorner) {
            ctx.moveTo(r.left + cornerInset, r.top + 1.5);
            ctx.quadraticCurveTo(r.left + cornerInset * 0.5, r.top - arr[segStart] * 0.45, x0 + 2, r.top - arr[segStart]);
          } else {
            ctx.moveTo(x0 - cw * 0.4, baseBottom);
            ctx.lineTo(x0, r.top - arr[segStart]);
          }
          for (let j = segStart + 1; j < segEnd; j++) {
            const px = r.left + j * cw;
            const nx = r.left + (j + 1) * cw;
            const xc = (px + nx) * 0.5;
            const yc = r.top - (arr[j] + arr[j + 1]) * 0.5;
            ctx.quadraticCurveTo(px, r.top - arr[j], xc, yc);
          }
          if (isRightCorner) {
            ctx.lineTo(x1 - 2, r.top - arr[segEnd]);
            ctx.quadraticCurveTo(r.right - cornerInset * 0.5, r.top - arr[segEnd] * 0.45, r.right - cornerInset, r.top + 1.5);
          } else {
            ctx.lineTo(x1, r.top - arr[segEnd]);
            ctx.lineTo(x1 + cw * 0.4, baseBottom);
          }

          // Scalloped overhang hugs inner ledge and fades to 0 near the rounded corners
          for (let j = segEnd; j >= segStart; j -= 3) {
            const lx = Math.min(r.right - cornerInset, Math.max(r.left + cornerInset, r.left + j * cw));
            const hScale = Math.min(1, arr[j] / 14);
            const endFade = Math.min(1, Math.min(j - segStart, segEnd - j) / 4);
            const drape = ((lip[j] || 2.8) * hScale * 0.72 + Math.min(1.6, arr[j] * 0.025)) * endFade;
            ctx.lineTo(lx, r.top + Math.min(2.6, drape));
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
