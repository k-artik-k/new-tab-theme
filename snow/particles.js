(function () {
  const root = window.TabOS = window.TabOS || {};
  const cfg = root.snowConfig;

  // Soft irregular organic white pebble/oval sprites (matching claude.ai — NO stars/crystals/glow!)
  function makePebbleSprite(w, h, tilt, squashX, squashY) {
    const pad = 3;
    const dim = Math.ceil(Math.max(w, h) + pad * 2);
    const c = document.createElement('canvas');
    c.width = dim;
    c.height = dim;
    const ctx = c.getContext('2d');
    const cx = dim * 0.5;
    const cy = dim * 0.5;

    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.scale(squashX, squashY);

    const r = Math.max(w, h) * 0.5;
    const g = ctx.createRadialGradient(-r * 0.12, -r * 0.1, 0, 0, 0, r);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.82)');
    g.addColorStop(0.88, 'rgba(255,255,255,0.28)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    return c;
  }

  class ParticleSystem {
    constructor(terrain, weather) {
      this.terrain = terrain;
      this.weather = weather;
      this.width = 0;
      this.height = 0;

      // 6 slightly varied organic pebble sprites (anisotropic, tilted, feathered)
      this.sprites = [
        makePebbleSprite(5, 4, 0.3, 1.0, 0.78),
        makePebbleSprite(5, 5, -0.5, 0.88, 1.0),
        makePebbleSprite(4, 3, 1.1, 1.0, 0.72),
        makePebbleSprite(4, 4, 0.2, 0.92, 0.86),
        makePebbleSprite(3, 3, -0.8, 0.84, 1.0),
        makePebbleSprite(6, 4, 0.65, 1.0, 0.74),
      ];

      this.poolSize = cfg.perf.maxFlakes;
      this.flakes = new Array(this.poolSize);
      for (let i = 0; i < this.poolSize; i++) {
        this.flakes[i] = this.createFlake(false);
      }
      this.baseCount = 108;
      this.activeCount = 108;

      this.puffPoolSize = cfg.perf.maxPuffs;
      this.puffs = new Array(this.puffPoolSize);
      for (let i = 0; i < this.puffPoolSize; i++) {
        this.puffs[i] = { active: false, x: 0, y: 0, vx: 0, vy: 0, r: 1.5, life: 0, maxLife: 1, alpha: 0.8 };
      }
      this.puffCursor = 0;
    }

    createFlake(atTop) {
      const rnd = Math.random();
      let size, baseSpeed, windFactor, peakAlpha, spriteIdx;
      if (rnd < 0.42) {
        // Small distant specks (2–2.7px)
        size = 3.2 + Math.random() * 1.4;
        baseSpeed = 20 + Math.random() * 9;
        windFactor = 0.55 + Math.random() * 0.2;
        peakAlpha = 0.36 + Math.random() * 0.16;
        spriteIdx = 4;
      } else if (rnd < 0.8) {
        // Medium organic pebbles (2.8–3.6px)
        size = 4.6 + Math.random() * 1.6;
        baseSpeed = 27 + Math.random() * 8;
        windFactor = 0.8 + Math.random() * 0.22;
        peakAlpha = 0.44 + Math.random() * 0.18;
        spriteIdx = Math.random() < 0.5 ? 2 : 3;
      } else {
        // Larger soft pebbles (3.8–4.8px)
        size = 6.2 + Math.random() * 2.0;
        baseSpeed = 33 + Math.random() * 9;
        windFactor = 1.0 + Math.random() * 0.25;
        peakAlpha = 0.52 + Math.random() * 0.16;
        const p = Math.random();
        spriteIdx = p < 0.38 ? 0 : (p < 0.72 ? 1 : 5);
      }

      const w = this.width || window.innerWidth;
      const h = this.height || window.innerHeight;
      return {
        x: Math.random() * w,
        y: atTop ? (-size - Math.random() * 40) : (Math.random() * h),
        vx: 0,
        vy: baseSpeed,
        baseSpeed,
        size,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.45,
        windFactor,
        swayPhase: Math.random() * Math.PI * 2,
        swayFreq: 0.45 + Math.random() * 0.75,
        swayAmp: 6 + Math.random() * 9,
        peakAlpha,
        spriteIdx,
      };
    }

    respawn(f, atTop) {
      const w = this.width || window.innerWidth;
      const h = this.height || window.innerHeight;
      const wind = this.weather.liveWind;
      const pad = Math.min(w * 0.65, Math.abs(wind) * 120 + 60);
      f.x = -pad + Math.random() * (w + pad * 2);
      f.y = atTop ? (-f.size - Math.random() * 48) : (Math.random() * h);
      f.vx = 0;
      f.vy = f.baseSpeed * this.weather.current.fallSpeed;
      f.swayPhase = Math.random() * Math.PI * 2;
    }

    resize(width, height) {
      this.width = width;
      this.height = height;
      // Higher density baseline so calm matches old blizzard and blizzard is a full whiteout
      const count = Math.round((width * height) / 13000);
      this.baseCount = Math.max(40, Math.min(180, count));
      for (let i = 0; i < this.poolSize; i++) {
        if (this.flakes[i].x > width + 80 || this.flakes[i].y > height + 40) {
          this.respawn(this.flakes[i], false);
        }
      }
    }

    emitPuffs(x, y, count, vxBase, vyBase, spread, speed) {
      for (let i = 0; i < count; i++) {
        const p = this.puffs[this.puffCursor];
        this.puffCursor = (this.puffCursor + 1) % this.puffPoolSize;
        p.active = true;
        p.x = x + (Math.random() - 0.5) * spread;
        p.y = y + (Math.random() - 0.5) * spread * 0.4;
        p.vx = vxBase + (Math.random() - 0.5) * speed * 1.3;
        p.vy = vyBase - Math.random() * speed * 0.85;
        p.r = 1.1 + Math.random() * 1.8;
        p.maxLife = 0.35 + Math.random() * 0.45;
        p.life = p.maxLife;
        p.alpha = 0.72 + Math.random() * 0.24;
      }
    }

    update(dt, pointer, roofFilled) {
      const w = this.width;
      const h = this.height;
      const wState = this.weather.current;
      const windPx = this.weather.getWindPx() * 0.72;
      const targetActive = Math.max(cfg.perf.minFlakes, Math.min(this.poolSize, Math.round(this.baseCount * wState.density)));
      // Smoothly ramp active flake count in calm/breeze; avoid sudden pop
      this.activeCount += (targetActive - this.activeCount) * Math.min(1, dt * 1.8);
      const count = Math.round(this.activeCount);

      const roof = this.terrain.roofRect;
      const hasGround = roofFilled || this.terrain.hasGroundSnow();
      const hasPtr = pointer && pointer.inside;
      const ptrSpeed = hasPtr ? Math.hypot(pointer.vx, pointer.vy) : 0;

      for (let i = 0; i < count; i++) {
        const f = this.flakes[i];
        f.swayPhase += dt * f.swayFreq * (1 + wState.turbulence * 0.5);
        const swayX = Math.sin(f.swayPhase) * f.swayAmp;

        const targetVx = windPx * f.windFactor + swayX;
        const targetVy = f.baseSpeed * wState.fallSpeed;

        f.vx += (targetVx - f.vx) * Math.min(1, dt * 2.4);
        f.vy += (targetVy - f.vy) * Math.min(1, dt * 2.2);

        if (hasPtr && ptrSpeed > 45) {
          const dx = f.x - pointer.x;
          const dy = f.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 68 * 68 && d2 > 4) {
            const d = Math.sqrt(d2);
            const push = (1 - d / 68) * Math.min(190, ptrSpeed * 0.3);
            f.vx += (dx / d) * push * dt * 4;
          }
        }

        const prevY = f.y;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.rotation += f.rotSpeed * dt;

        // Spawn heavy sideways windward flakes so blizzard stays uniformly dense across entire screen
        if (f.x < -80) {
          f.x = w + Math.random() * 40;
          f.y = Math.random() * h;
        } else if (f.x > w + 80) {
          f.x = -Math.random() * 40;
          f.y = Math.random() * h;
        }

        // Accumulate on top of terminal window from scratch
        if (roof && f.x >= roof.left && f.x <= roof.right) {
          const roofY = this.terrain.getSurfaceY('roof', f.x);
          if (roofY !== null && prevY <= roofY + 2 && f.y >= roofY) {
            this.terrain.deposit('roof', f.x, wState.roofAccum);
            this.respawn(f, true);
            continue;
          }
        }

        // Bottom accumulation ONLY starts after the terminal roof is filled!
        if (roofFilled) {
          const gY = this.terrain.getSurfaceY('ground', f.x);
          if (f.y >= gY) {
            this.terrain.deposit('ground', f.x, wState.groundAccum);
            this.respawn(f, true);
          }
        } else if (f.y > h + f.size) {
          // Before roof is filled, snow simply falls straight off the bottom of the screen!
          this.respawn(f, true);
        }
      }

      // Loose snow puffs
      for (let i = 0; i < this.puffPoolSize; i++) {
        const p = this.puffs[i];
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) { p.active = false; continue; }
        p.vx += (windPx * 0.35 - p.vx) * Math.min(1, dt * 2.2);
        p.vy += 420 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (hasGround) {
          const gY = this.terrain.getSurfaceY('ground', p.x);
          if (p.y >= gY) {
            if (roofFilled) this.terrain.deposit('ground', p.x, 0.14);
            p.active = false;
          }
        } else if (p.y > h + 10) {
          p.active = false;
        }
      }
    }

    verticalFade(y) {
      // Soft top fade; keep bottom subtle so full-tab snow accumulation stays crisp as it rises
      if (y < 95) return Math.max(0.08, y / 95);
      const fadeStart = this.height - 110;
      if (y > fadeStart) {
        return Math.max(0.35, 1 - ((y - fadeStart) / 110) * 0.65);
      }
      return 1;
    }

    drawBack(ctx) {
      // Recycle fast flakes seamlessly
      const count = Math.round(this.activeCount);
      ctx.save();
      for (let i = 0; i < count; i++) {
        const f = this.flakes[i];
        const a = f.peakAlpha * this.verticalFade(f.y);
        if (a <= 0.02) continue;
        const sp = this.sprites[f.spriteIdx];
        ctx.globalAlpha = a;
        if (Math.abs(f.vx) > 110) {
          // Subtle physical motion elongation in strong wind / blizzard
          const streak = Math.min(18, Math.abs(f.vx) * 0.045);
          ctx.beginPath();
          ctx.strokeStyle = cfg.palette.snow;
          ctx.lineWidth = Math.max(1.2, f.size * 0.34);
          ctx.lineCap = 'round';
          ctx.moveTo(f.x, f.y);
          ctx.lineTo(f.x - f.vx * (streak / Math.abs(f.vx)), f.y - f.vy * 0.032);
          ctx.stroke();
        } else {
          ctx.drawImage(sp, f.x - f.size * 0.5, f.y - f.size * 0.5, f.size, f.size);
        }
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    drawPuffs(ctx) {
      ctx.save();
      ctx.fillStyle = cfg.palette.snow;
      for (let i = 0; i < this.puffPoolSize; i++) {
        const p = this.puffs[i];
        if (!p.active) continue;
        ctx.globalAlpha = (p.life / p.maxLife) * p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  root.SnowParticles = ParticleSystem;
})();
