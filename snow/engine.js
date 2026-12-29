(function () {
  const root = window.TabOS = window.TabOS || {};
  const storage = root.storage;
  const { escapeHtml } = root.utils;
  const { appendOutput } = root.core;

  class SnowEngine {
    constructor() {
      this.initialized = false;
      this.enabled = false;
      this.paused = false;

      this.backCanvas = null;
      this.backCtx = null;
      this.frontCanvas = null;
      this.frontCtx = null;
      this.width = 0;
      this.height = 0;
      this.dpr = 1;

      this.raf = null;
      this.lastFrame = 0;
      this.lastRectCheck = 0;
      this.lastActiveTs = 0;

      this.settings = storage.loadSnow();
      this.weather = new root.SnowWeather(this.settings.weather, this.settings.windOffset);
      this.terrain = new root.SnowTerrain();
      this.particles = new root.SnowParticles(this.terrain, this.weather);
      this.audio = new root.SnowAudio();
      this.physics = new root.SnowballPhysics(this.terrain, this.particles, this.weather, this.audio);

      this.pointer = { x: -999, y: -999, vx: 0, vy: 0, inside: false, down: false, samples: [] };
      this.pendingGather = null;
      this.pendingSnowmanClick = null;
      this.hoverEnterTs = 0;       // cursor dwell timer on snow (1s gap before hover clears)
      this.hoverSuppressUntil = 0; // brief grace window after releasing a snowball
      this.hoveredBall = null;
      this.roofObserver = null;
      this.melting = false;
      this.lastPersistTs = 0;
      this.bound = false;
    }

    init() {
      if (this.initialized) return;
      this.backCanvas = document.getElementById('snowBackCanvas');
      this.frontCanvas = document.getElementById('snowFrontCanvas');
      if (!this.backCanvas || !this.frontCanvas) return;
      this.backCtx = this.backCanvas.getContext('2d');
      this.frontCtx = this.frontCanvas.getContext('2d');

      this.initialized = true;
      this.resize(false);
      this.audio.setEnabled(this.settings.sound);
      this.bindGlobalListeners();
    }

    isEnabled() {
      return this.enabled;
    }

    save() {
      this.settings.weather = this.weather.preset;
      this.settings.windOffset = Math.round(this.weather.windOffset * 100) / 100;
      this.settings.sound = this.audio.enabled;
      this.settings.persist = !!this.settings.persist;
      this.settings.enabled = this.enabled;
      storage.saveSnow(this.settings);
    }

    saveSnapshot() {
      if (!this.settings.persist || !this.enabled) return;
      if (!this.terrain.hasAnySnow()) {
        try { localStorage.removeItem(storage.keys.snowSnapshot); } catch {}
        return;
      }
      storage.setJson(storage.keys.snowSnapshot, this.terrain.serialize());
    }

    resize(preserve = true) {
      if (!this.backCanvas || !this.frontCanvas) return;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;

      for (const [c, ctx] of [[this.backCanvas, this.backCtx], [this.frontCanvas, this.frontCtx]]) {
        c.width = Math.round(this.width * this.dpr);
        c.height = Math.round(this.height * this.dpr);
        c.style.width = `${this.width}px`;
        c.style.height = `${this.height}px`;
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      }

      this.terrain.initGround(this.width, this.height, preserve);
      this.syncRoofRect(preserve);
      this.particles.resize(this.width, this.height);

      for (const b of this.physics.balls) {
        if (b.stackParent) continue;
        b.x = Math.max(b.r, Math.min(this.width - b.r, b.x));
        if (b.surface === 'roof' && this.terrain.roofRect) {
          const ry = this.physics.roofRestY(b.x, b);
          if (ry !== null) b.y = ry;
        } else if (this.terrain.hasGroundSnow()) {
          b.y = Math.min(this.terrain.getSurfaceY('ground', b.x) - b.r * 0.94, b.y);
        }
      }
      this.markActive();
    }

    syncRoofRect(preserve = true) {
      const el = document.querySelector('.terminal-window');
      if (!el) { this.terrain.syncRoof(null, false); return; }
      const r = el.getBoundingClientRect();
      if (r.width < 60 || r.height < 40) { this.terrain.syncRoof(null, false); return; }
      this.terrain.syncRoof(r, preserve);
    }

    markActive() {
      this.lastActiveTs = performance.now();
    }

    isBlockedTarget(target) {
      if (!target || !target.closest) return false;
      return !!target.closest('.terminal-window, .todo-panel, .sticky-panel, .calendar-panel, .countdown-panel, .fact-bar, .modal-overlay.show, button, input, textarea, a');
    }

    hasSnowNear(surf, x, radiusPx = 12) {
      if (!surf) return false;
      const step = this.terrain.cellW || 3;
      for (let dx = -radiusPx; dx <= radiusPx; dx += step) {
        if (this.terrain.getSurfaceHeight(surf, x + dx) > 0.8) return true;
      }
      return false;
    }

    isScrollableTarget(target) {
      if (!target || !target.closest) return false;
      return !!target.closest('.terminal-body, .todo-list, .notes-container, .note-editor, .note-preview, .autocomplete-popup');
    }

    isOnRoofSnow(x, y, target) {
      if (!this.terrain.roofRect) return false;
      if (target && target.closest && target.closest('button, input, textarea, a, .terminal-dots')) return false;
      const r = this.terrain.roofRect;
      if (x < r.left - 6 || x > r.right + 6) return false;
      const ry = this.terrain.getSurfaceY('roof', x);
      return ry !== null && y >= ry - 26 && y <= r.top + 12;
    }

    getSnowSurfaceAt(x, y) {
      if (this.terrain.roofRect) {
        const r = this.terrain.roofRect;
        if (x >= r.left - 4 && x <= r.right + 4) {
          const ry = this.terrain.getSurfaceY('roof', x);
          if (ry !== null && y >= ry - 26 && y <= r.top + 12) return 'roof';
        }
      }
      if (this.terrain.hasGroundSnow()) {
        const gy = this.terrain.getSurfaceY('ground', x);
        if (y >= gy - 28 && y <= this.height + 4) return 'ground';
      }
      return null;
    }

    updateCursor(onSnow) {
      if (!this.enabled) {
        document.body.style.cursor = '';
        return;
      }
      if (this.physics.grabbed) document.body.style.cursor = 'grabbing';
      else if (this.hoveredBall || onSnow) document.body.style.cursor = 'grab';
      else document.body.style.cursor = '';
    }

    recordPointerSample(x, y) {
      const now = performance.now();
      const s = this.pointer.samples;
      s.push({ x, y, t: now });
      while (s.length > 8 || (s.length > 2 && now - s[0].t > 120)) s.shift();
      if (s.length >= 2) {
        const first = s[0];
        const last = s[s.length - 1];
        const dt = Math.max(0.016, (last.t - first.t) / 1000);
        this.pointer.vx = (last.x - first.x) / dt;
        this.pointer.vy = (last.y - first.y) / dt;
      }
    }

    bindGlobalListeners() {
      if (this.bound) return;
      this.bound = true;

      this.onResize = () => { if (this.enabled) this.resize(true); };
      this.onVisibility = () => {
        this.paused = document.hidden;
        if (this.paused) {
          this.saveSnapshot();
          this.stopLoop();
        } else if (this.enabled) this.startLoop();
        this.audio.updateWind(this.weather.getNormalizedWindStrength(), this.enabled);
      };

      this.onPointerMove = e => {
        if (!this.enabled) return;
        this.pointer.inside = true;
        this.pointer.x = e.clientX;
        this.pointer.y = e.clientY;
        this.recordPointerSample(e.clientX, e.clientY);
        this.markActive();

        if (this.physics.grabbed) {
          this.physics.moveGrabbed(e.clientX, e.clientY);
          return;
        }

        // Distinguish clicking a snowman (collapse into snow) from dragging one of its balls
        if (this.pendingSnowmanClick && this.pointer.down) {
          const dist = Math.hypot(e.clientX - this.pendingSnowmanClick.x, e.clientY - this.pendingSnowmanClick.y);
          if (dist >= 6) {
            const ps = this.pendingSnowmanClick;
            this.pendingSnowmanClick = null;
            this.physics.pickUp(ps.ball, e.clientX, e.clientY);
            this.updateCursor(true);
            return;
          }
          return;
        }

        // Only create a snowball once holding AND moving on the snow surface!
        if (this.pendingGather && this.pointer.down) {
          const dist = Math.hypot(e.clientX - this.pendingGather.x, e.clientY - this.pendingGather.y);
          if (dist >= 6) {
            const pg = this.pendingGather;
            this.pendingGather = null;
            this.physics.gather(pg.x, pg.y, pg.surface);
            this.physics.moveGrabbed(e.clientX, e.clientY);
            this.updateCursor(true);
            return;
          }
          return;
        }

        const now = performance.now();
        this.hoveredBall = this.physics.hitTest(e.clientX, e.clientY, 5);
        const onRoofSnow = this.isOnRoofSnow(e.clientX, e.clientY, e.target);
        const surf = onRoofSnow ? 'roof' : this.getSnowSurfaceAt(e.clientX, e.clientY);
        const blocked = this.isBlockedTarget(e.target) && !this.hoveredBall && !onRoofSnow;
        const hasSnow = !blocked && !!surf && this.hasSnowNear(surf, e.clientX);
        this.updateCursor(hasSnow);

        if (blocked || !surf) {
          this.hoverEnterTs = 0;
          return;
        }

        // Start 1s dwell timer when entering snow so user has time to click, hold & roll a ball!
        if (!this.hoverEnterTs) {
          this.hoverEnterTs = now;
          return;
        }
        if (now < this.hoverSuppressUntil || (now - this.hoverEnterTs) < root.snowConfig.physics.hoverClearDelayMs) {
          return;
        }

        // After 1s hovering over snow, moving clears snow (no pop bursts, no ball created)
        const speed = Math.hypot(this.pointer.vx, this.pointer.vy);
        if (speed > 20 && Math.abs(this.pointer.vx) > 8) {
          const sy = this.terrain.getSurfaceY(surf, e.clientX);
          if (sy !== null && Math.abs(e.clientY - sy) < 34 && this.terrain.getSurfaceHeight(surf, e.clientX) > 0.5) {
            const removed = this.terrain.plow(surf, e.clientX, 20, Math.min(26, speed * 0.05 + 4));
            if (removed > 0.3) {
              this.audio.playBrush(Math.min(0.65, speed / 600));
            }
          }
        }
      };

      this.onPointerDown = e => {
        if (!this.enabled || e.button !== 0) return;
        this.pointer.x = e.clientX;
        this.pointer.y = e.clientY;
        this.pointer.samples = [{ x: e.clientX, y: e.clientY, t: performance.now() }];

        const onRoofSnow = this.isOnRoofSnow(e.clientX, e.clientY, e.target);
        const hit = this.physics.hitTest(e.clientX, e.clientY, 7);
        if (hit && (!this.isBlockedTarget(e.target) || onRoofSnow || (this.terrain.roofRect && hit.y <= this.terrain.roofRect.top + 8))) {
          if (hit.role) {
            this.pendingSnowmanClick = { ball: hit, x: e.clientX, y: e.clientY };
          } else {
            this.physics.pickUp(hit, e.clientX, e.clientY);
          }
          this.pointer.down = true;
          this.updateCursor(true);
          this.markActive();
          e.preventDefault();
          return;
        }

        if (this.isBlockedTarget(e.target) && !onRoofSnow) return;

        const surf = onRoofSnow ? 'roof' : this.getSnowSurfaceAt(e.clientX, e.clientY);
        if (surf && this.hasSnowNear(surf, e.clientX)) {
          this.pendingGather = { x: e.clientX, y: e.clientY, surface: surf };
          this.hoverEnterTs = 0;
          this.pointer.down = true;
          this.markActive();
          e.preventDefault();
        }
      };

      this.onPointerUp = () => {
        if (!this.enabled) return;
        this.pointer.down = false;
        this.pendingGather = null;
        this.hoverEnterTs = 0;
        this.hoverSuppressUntil = performance.now() + 900;
        if (this.pendingSnowmanClick) {
          const ps = this.pendingSnowmanClick;
          this.pendingSnowmanClick = null;
          this.physics.collapseSnowman(ps.ball);
          this.updateCursor(false);
          this.markActive();
          return;
        }
        if (this.physics.grabbed) {
          this.physics.releaseGrabbed(this.pointer.vx * 0.65, this.pointer.vy * 0.65);
          this.updateCursor(false);
          this.markActive();
        }
      };

      this.onPointerLeave = () => {
        this.pointer.inside = false;
        this.hoveredBall = null;
        this.pendingGather = null;
        this.pendingSnowmanClick = null;
        this.hoverEnterTs = 0;
        if (this.physics.grabbed) this.physics.releaseGrabbed(0, 0);
        this.updateCursor(false);
      };

      this.onWheel = e => {
        if (!this.enabled || this.isScrollableTarget(e.target)) return;
        this.weather.adjustWind(e.deltaY > 0 ? 0.08 : -0.08);
        this.save();
        this.markActive();
      };

      window.addEventListener('resize', this.onResize);
      document.addEventListener('visibilitychange', this.onVisibility);
      window.addEventListener('pointermove', this.onPointerMove, { passive: true });
      window.addEventListener('pointerdown', this.onPointerDown);
      window.addEventListener('pointerup', this.onPointerUp);
      window.addEventListener('pointercancel', this.onPointerUp);
      document.addEventListener('pointerleave', this.onPointerLeave);
      window.addEventListener('wheel', this.onWheel, { passive: true });

      const termEl = document.querySelector('.terminal-window');
      if (termEl && typeof ResizeObserver === 'function') {
        this.roofObserver = new ResizeObserver(() => {
          if (this.enabled) this.syncRoofRect(true);
        });
        this.roofObserver.observe(termEl);
      }
    }

    startLoop() {
      if (this.raf) cancelAnimationFrame(this.raf);
      this.lastFrame = performance.now();
      this.raf = requestAnimationFrame(ts => this.frame(ts));
    }

    stopLoop() {
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = null;
    }

    frame(ts) {
      if (!this.enabled || this.paused) return;
      this.raf = requestAnimationFrame(t => this.frame(t));

      const reduced = root.utils.prefersReducedMotion && root.utils.prefersReducedMotion();
      const isActive = this.physics.hasActiveMotion || this.pointer.down || this.melting || (ts - this.lastActiveTs < root.snowConfig.perf.activeHoldMs);
      const targetFps = reduced ? 15 : (isActive ? root.snowConfig.perf.activeFps : root.snowConfig.perf.ambientFps);
      const elapsed = ts - this.lastFrame;
      if (elapsed < 1000 / targetFps) return;

      const dt = Math.min(0.05, Math.max(0.008, elapsed / 1000));
      this.lastFrame = ts;

      if (ts - this.lastRectCheck > 380) {
        this.syncRoofRect(true);
        this.lastRectCheck = ts;
      }

      this.weather.update(dt);
      const density = this.weather.current.density;

      if (this.melting) {
        const stillHasSnow = this.terrain.melt(dt, 28);
        if (!stillHasSnow) this.melting = false;
      } else {
        // Always accumulate on terminal roof from scratch
        this.terrain.dustRoof(dt, density);
      }
      const roofFilled = this.terrain.isRoofFilled();
      // Only add new snow to the bottom ground while the terminal roof is filled and not melting
      if (roofFilled && !this.melting) {
        this.terrain.dustGround(dt, density);
      }

      if (this.settings.persist && ts - this.lastPersistTs > 5000) {
        this.lastPersistTs = ts;
        this.saveSnapshot();
      }

      this.terrain.update(dt, this.weather.liveWind, this.particles, this.weather.getWindPx());
      this.terrain.applyWindDrift(dt, this.weather.liveWind, this.weather.getWindPx(), this.particles);
      this.particles.update(dt, this.pointer, roofFilled);
      this.physics.update(dt, this.pointer, roofFilled);
      this.audio.updateWind(this.weather.getNormalizedWindStrength(), this.enabled);

      // Back canvas (behind terminal window): falling flakes + bottom snowbank (empty until roof fills)
      this.backCtx.clearRect(0, 0, this.width, this.height);
      this.particles.drawBack(this.backCtx);
      const hasGround = this.terrain.hasGroundSnow();
      if (hasGround) {
        this.terrain.drawGround(this.backCtx);
        // Add subtle dark scrim behind transparent corner panels when unattended snow rises high
        let gAvg = 0;
        const gArr = this.terrain.ground;
        for (let i = 0; i < gArr.length; i++) gAvg += gArr[i];
        document.body.classList.toggle('snow-deep', (gAvg / Math.max(1, gArr.length)) > this.height * 0.14);
      } else {
        document.body.classList.remove('snow-deep');
      }

      // Front canvas (above terminal top border): roof accumulation + snowballs/snowman + puffs
      this.frontCtx.clearRect(0, 0, this.width, this.height);
      this.terrain.drawRoof(this.frontCtx);
      this.physics.draw(this.frontCtx);
      this.particles.drawPuffs(this.frontCtx);
    }

    setEnabled(on) {
      this.enabled = !!on;
      if (this.enabled) {
        if (root.rain && root.rain.settings && root.rain.settings().enabled) {
          root.rain.setEnabled(false);
        }
        this.backCanvas.style.display = 'block';
        this.frontCanvas.style.display = 'block';
        this.physics.clear();
        this.melting = false;
        this.resize(false); // Always start fresh from 0px bare bezel unless persist is on
        if (this.settings.persist) {
          const snap = storage.getJson(storage.keys.snowSnapshot, null);
          if (snap) this.terrain.restore(snap);
        }
        this.markActive();
        if (!this.paused) this.startLoop();
      } else {
        this.stopLoop();
        document.body.style.cursor = '';
        document.body.classList.remove('snow-deep');
        this.backCanvas.style.display = 'none';
        this.frontCanvas.style.display = 'none';
        this.backCtx.clearRect(0, 0, this.width, this.height);
        this.frontCtx.clearRect(0, 0, this.width, this.height);
        this.audio.dispose();
        this.hoveredBall = null;
        this.physics.grabbed = null;
        this.pointer.down = false;
      }
      this.save();
    }

    handle(words) {
      const sub = (words[1] || '').toLowerCase();
      if (!sub) {
        if (!this.enabled) {
          this.setEnabled(true);
          appendOutput('snow: on', 'success');
        } else {
          const filled = this.terrain.isRoofFilled();
          appendOutput(`snow: on, ${escapeHtml(this.weather.describe())}, roof ${filled ? 'filled' : 'filling'}, sound ${this.audio.enabled ? 'on' : 'off'}`, 'info');
        }
        return;
      }
      if (sub === 'status') {
        const filled = this.terrain.isRoofFilled();
        appendOutput(`snow: ${this.enabled ? 'on' : 'off'}, ${escapeHtml(this.weather.describe())}, roof ${filled ? 'filled' : 'filling'}`, 'info');
        return;
      }
      if (sub === 'on') { this.setEnabled(true); appendOutput('snow: on', 'success'); return; }
      if (sub === 'off') { this.setEnabled(false); appendOutput('snow: off', 'info'); return; }
      if (sub === 'toggle') { this.setEnabled(!this.enabled); appendOutput(`snow: ${this.enabled ? 'on' : 'off'}`, this.enabled ? 'success' : 'info'); return; }
      if (sub === 'clear') { this.physics.clear(); this.markActive(); appendOutput('snowballs cleared.', 'info'); return; }
      if (sub === 'melt') {
        this.physics.clear();
        this.melting = true;
        this.markActive();
        appendOutput('melting...', 'info');
        return;
      }
      if (sub === 'persist') {
        const v = (words[2] || '').toLowerCase();
        const next = v === 'on' ? true : (v === 'off' ? false : !this.settings.persist);
        this.settings.persist = next;
        if (next) this.saveSnapshot();
        else localStorage.removeItem(storage.keys.snowSnapshot);
        this.save();
        appendOutput(`snow persist: ${next ? 'on' : 'off'}`, next ? 'success' : 'info');
        return;
      }
      if (sub === 'reset') {
        this.melting = false;
        this.physics.clear();
        this.terrain.reset();
        this.weather.setWindOffset(0);
        try { localStorage.removeItem(storage.keys.snowSnapshot); } catch {}
        this.save();
        this.markActive();
        appendOutput('snow reset.', 'success');
        return;
      }
      if (sub === 'sound') {
        const v = (words[2] || '').toLowerCase();
        const next = v === 'on' ? true : (v === 'off' ? false : !this.audio.enabled);
        const ok = this.audio.setEnabled(next);
        this.save();
        if (!ok && next) appendOutput('audio not supported in this browser.', 'error');
        else appendOutput(`snow sound: ${next ? 'on' : 'off'}`, next ? 'success' : 'info');
        return;
      }
      if (sub === 'wind') {
        const n = Number(words[2]);
        if (words[2] === undefined || Number.isNaN(n)) return appendOutput('usage: snow wind <-100..100>', 'error');
        const clamped = Math.max(-100, Math.min(100, n));
        this.weather.setWindOffset(clamped / 100);
        this.save();
        this.markActive();
        appendOutput(`snow wind: ${Math.round(clamped)}%`, 'success');
        return;
      }
      if (this.weather.setPreset(sub)) {
        this.melting = false;
        if (!this.enabled) this.setEnabled(true);
        this.save();
        this.markActive();
        appendOutput(`snow weather: ${escapeHtml(this.weather.preset)}`, 'success');
        return;
      }
      appendOutput('try: snow on|off|calm|breeze|strong|blizzard|wind|sound|clear|reset', 'error');
    }
  }

  root.snow = new SnowEngine();
})();
