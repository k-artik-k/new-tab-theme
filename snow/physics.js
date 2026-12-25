(function () {
  const root = window.TabOS = window.TabOS || {};
  const cfg = root.snowConfig;

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  class SnowballPhysics {
    constructor(terrain, particles, weather, audio) {
      this.terrain = terrain;
      this.particles = particles;
      this.weather = weather;
      this.audio = audio;
      this.balls = [];
      this.nextId = 1;
      this.grabbed = null;
      this.lastGrabX = 0;
      this.lastGrabY = 0;
      this.lastRollTs = 0;
      this.lookX = 0;
      this.lookY = 0;
      this.hasActiveMotion = false;
    }

    clear() {
      this.balls = [];
      this.grabbed = null;
    }

    makeBall(x, y, r, surface) {
      if (this.balls.length >= cfg.physics.maxSnowballs) {
        const idx = this.balls.findIndex(b => !b.grabbed && !b.stackParent && !this.hasChild(b.id));
        if (idx >= 0) {
          const old = this.balls[idx];
          this.splatIntoSnow(old, old.surface, old.x);
          this.balls.splice(idx, 1);
        }
      }
      const ball = {
        id: this.nextId++,
        x,
        y,
        r: clamp(r, cfg.physics.minBallRadius, cfg.physics.maxBallRadius),
        mass: Math.max(1, r * r * 0.01),
        vx: 0,
        vy: 0,
        grounded: false,
        surface: surface || 'roof',
        fallPeakY: y,
        grabbed: false,
        stackParent: null,
        stackOffsetX: 0,
        rollTime: 0,
        role: null,
        tierCount: 1,
      };
      this.balls.push(ball);
      return ball;
    }

    findById(id) {
      return this.balls.find(b => b.id === id) || null;
    }

    hasChild(id) {
      return this.balls.some(b => b.stackParent === id);
    }

    getChild(id) {
      return this.balls.find(b => b.stackParent === id) || null;
    }

    hitTest(x, y, pad = 6) {
      for (let i = this.balls.length - 1; i >= 0; i--) {
        const b = this.balls[i];
        const dx = x - b.x;
        const dy = y - b.y;
        const hr = b.r + pad;
        if (dx * dx + dy * dy <= hr * hr) return b;
      }
      return null;
    }

    // Turns a snowball back into real accumulated snow mound (no explosive pop animation)
    splatIntoSnow(ball, surface, x) {
      const targetSurf = surface === 'roof' && this.terrain.roofRect ? 'roof' : (this.terrain.hasGroundSnow() ? 'ground' : 'roof');
      const r = this.terrain.roofRect;
      const sx = targetSurf === 'roof' && r ? clamp(x, r.left + 4, r.right - 4) : clamp(x, 4, this.terrain.width - 4);
      const peak = Math.min(36, Math.max(4, ball.r * 0.62));
      this.terrain.addMound(targetSurf, sx, Math.max(26, ball.r * 2.2), peak);
      const sy = this.terrain.getSurfaceY(targetSurf, sx);
      const py = sy !== null ? sy : ball.y;
      // Subtle low sideways granules settling immediately (no upward pop burst)
      this.particles.emitPuffs(sx, py, 6, 0, -18, ball.r * 1.4, 38);
      this.audio.playThud(0.42);
    }

    // Hold + drag creates a tiny snowball that grows naturally as you roll it (no pop-in!)
    gather(x, y, surface) {
      const rRect = this.terrain.roofRect;
      const gx = surface === 'roof' && rRect ? clamp(x, rRect.left + cfg.physics.minBallRadius, rRect.right - cfg.physics.minBallRadius) : x;
      const scooped = this.terrain.plow(surface, gx, 10, 4);
      const r = clamp(cfg.physics.minBallRadius + Math.min(2.5, scooped * 0.08), cfg.physics.minBallRadius, 8);
      const sY = this.terrain.getSurfaceY(surface, gx);
      const baseY = surface === 'roof' && rRect ? rRect.top : this.terrain.height;
      const by = (sY !== null ? sY : baseY) - r * 0.86;
      const ball = this.makeBall(gx, by, r, surface);
      ball.grabbed = true;
      ball.fallPeakY = by;
      this.grabbed = ball;
      this.lastGrabX = gx;
      this.lastGrabY = by;
      this.lastRollTs = performance.now();
      this.audio.playBrush(0.3);
      return ball;
    }

    pickUp(ball, x, y) {
      if (!ball) return null;
      this.detachSubtree(ball);
      ball.grabbed = true;
      ball.grounded = false;
      ball.vx = 0;
      ball.vy = 0;
      ball.fallPeakY = ball.y;
      this.grabbed = ball;
      this.lastGrabX = x;
      this.lastGrabY = y;
      this.lastRollTs = performance.now();
      return ball;
    }

    // Free movement anywhere on screen — NO invisible side walls, and terminal bar stays solid underneath while rolling!
    moveGrabbed(x, y) {
      const b = this.grabbed;
      if (!b) return;
      const now = performance.now();
      const dt = this.lastRollTs ? clamp((now - this.lastRollTs) / 1000, 0, 0.1) : 0.016;
      this.lastRollTs = now;

      const dx = x - this.lastGrabX;
      const dy = y - this.lastGrabY;
      const dist = Math.hypot(dx, dy);

      b.x = clamp(x, b.r, this.terrain.width - b.r);
      b.y = clamp(y, b.r, this.terrain.height - b.r);

      const rRect = this.terrain.roofRect;
      const roofY = this.terrain.getSurfaceY('roof', b.x);
      // Treat terminal bar top as a solid floor so shaky downward drags never sink through the titlebar
      if (roofY !== null && rRect && b.x >= rRect.left - 4 && b.x <= rRect.right + 4 && this.lastGrabY <= rRect.top + 14) {
        const restRoofY = roofY - b.r * 0.86;
        if (b.y > restRoofY) b.y = restRoofY;
      }

      const hasGround = this.terrain.hasGroundSnow();
      const gY = this.terrain.getSurfaceY('ground', b.x);
      if (hasGround) {
        const restGroundY = gY - b.r * 0.86;
        if (b.y > restGroundY) b.y = restGroundY;
      }

      const onRoof = roofY !== null && Math.abs((roofY - b.r * 0.86) - b.y) < 22;
      const onGround = hasGround && Math.abs((gY - b.r * 0.86) - b.y) < 24;

      if ((onRoof || onGround) && dist > 0.6) {
        const surf = onRoof ? 'roof' : 'ground';
        b.surface = surf;
        const taken = this.terrain.plow(surf, b.x, Math.max(12, b.r * 0.72), Math.min(12, dist * 0.25 + 1.0));
        if (b.r < cfg.physics.maxBallRadius) {
          b.rollTime += dt;
          const timeGrow = cfg.physics.rollGrowPerSec * dt;
          const scoopBonus = taken > 0 ? Math.min(0.45, taken * 0.035) : 0;
          b.r = Math.min(cfg.physics.maxBallRadius, b.r + timeGrow + scoopBonus);
          b.mass = Math.max(1, b.r * b.r * 0.01);
        }
        b.x = clamp(b.x, b.r, this.terrain.width - b.r);
        // Grow upward above the solid surface instead of pushing into the titlebar or bottom edge
        if (onRoof && rRect) {
          const ry2 = this.terrain.getSurfaceY('roof', b.x);
          if (ry2 !== null) b.y = Math.min(b.y, ry2 - b.r * 0.86);
        } else if (onGround) {
          const gy2 = this.terrain.getSurfaceY('ground', b.x);
          b.y = Math.min(b.y, gy2 - b.r * 0.86);
        }
        if (Math.random() < 0.25) this.audio.playBrush(0.24);
      }

      if (b.y < b.fallPeakY) b.fallPeakY = b.y;
      this.lastGrabX = b.x;
      this.lastGrabY = b.y;
    }

    releaseGrabbed(vx, vy) {
      const b = this.grabbed;
      if (!b) return;
      b.grabbed = false;
      this.grabbed = null;
      const maxS = cfg.physics.maxThrowSpeed;
      const speed = Math.hypot(vx, vy);
      if (speed > maxS) {
        vx = (vx / speed) * maxS;
        vy = (vy / speed) * maxS;
      }
      b.vx = vx * 0.62;
      b.vy = vy * 0.62;
      b.fallPeakY = b.y;
      if (speed < 340) this.tryStack(b);
    }

    detachSubtree(ball) {
      if (ball.stackParent) {
        ball.stackParent = null;
        ball.stackOffsetX = 0;
        ball.role = null;
      }
      const child = this.getChild(ball.id);
      if (child) {
        this.detachSubtree(child);
        child.grounded = false;
        child.fallPeakY = child.y;
      }
      this.recomputeRoles();
    }

    toppleIntoMound(baseBall, extraBall) {
      const mid = this.getChild(baseBall.id);
      const head = mid ? this.getChild(mid.id) : null;
      const surf = baseBall.surface === 'roof' && this.terrain.roofRect ? 'roof' : 'ground';
      const cx = baseBall.x;
      const totalSnow = (baseBall.r + (mid ? mid.r : 0) + (head ? head.r : 0) + (extraBall ? extraBall.r : 0)) * 0.36;

      const removeIds = new Set([baseBall.id]);
      if (mid) removeIds.add(mid.id);
      if (head) removeIds.add(head.id);
      if (extraBall) removeIds.add(extraBall.id);
      this.balls = this.balls.filter(b => !removeIds.has(b.id));

      this.terrain.addMound(surf, cx, 76, Math.min(34, Math.max(16, totalSnow)));
      const sy = this.terrain.getSurfaceY(surf, cx);
      this.particles.emitPuffs(cx, sy !== null ? sy : baseBall.y, 8, 0, -18, 28, 36);
      this.audio.playThud(0.55);
      this.recomputeRoles();
    }

    tryStack(ball) {
      if (ball.stackParent || ball.grabbed) return false;
      let bestParent = null;
      let bestDist = Infinity;

      for (const p of this.balls) {
        if (p.id === ball.id || p.grabbed) continue;
        if (this.hasChild(p.id)) continue;
        if (!p.grounded && !p.stackParent) continue;

        const grand = p.stackParent ? this.findById(p.stackParent) : null;
        if (grand && grand.stackParent) {
          const dx4 = ball.x - p.x;
          const dy4 = Math.abs(ball.y - (p.y - p.r - ball.r * 0.62));
          if (Math.abs(dx4) <= p.r * 1.4 && dy4 <= p.r * 1.7 && ball.y < p.y) {
            const rootBase = this.findById(grand.stackParent) || grand;
            this.toppleIntoMound(rootBase, ball);
            return true;
          }
          continue;
        }

        if (ball.r > p.r * 1.02 || ball.r < p.r * 0.28) continue;

        const dx = ball.x - p.x;
        const targetY = p.y - p.r - ball.r * 0.6;
        const dy = Math.abs(ball.y - targetY);
        if (Math.abs(dx) <= p.r * 0.95 && dy <= p.r * 1.25 && ball.y < p.y) {
          const score = Math.hypot(dx, dy);
          if (score < bestDist) {
            bestDist = score;
            bestParent = p;
          }
        }
      }

      if (!bestParent) return false;
      const dx = ball.x - bestParent.x;
      if (Math.abs(dx) > bestParent.r * 0.85) {
        ball.vx += Math.sign(dx || 1) * 90;
        return false;
      }

      ball.stackParent = bestParent.id;
      ball.stackOffsetX = clamp(dx * 0.2, -bestParent.r * 0.1, bestParent.r * 0.1);
      ball.vx = 0;
      ball.vy = 0;
      ball.grounded = false;
      ball.surface = bestParent.surface;
      ball.fallPeakY = ball.y;
      this.audio.playThud(0.28);
      this.recomputeRoles();
      return true;
    }

    recomputeRoles() {
      for (const b of this.balls) { b.role = null; b.tierCount = 1; }
      for (const base of this.balls) {
        if (base.stackParent) continue;
        const mid = this.getChild(base.id);
        if (!mid) continue;
        const head = this.getChild(mid.id);
        if (head) {
          base.role = 'base'; base.tierCount = 3;
          mid.role = 'mid';   mid.tierCount = 3;
          head.role = 'head'; head.tierCount = 3;
        } else {
          base.role = 'base'; base.tierCount = 2;
          mid.role = 'head';  mid.tierCount = 2;
        }
      }
    }

    update(dt, pointer, roofFilled) {
      const phys = cfg.physics;
      const roof = this.terrain.roofRect;
      const hasGround = roofFilled || this.terrain.hasGroundSnow();
      const w = this.terrain.width;
      const h = this.terrain.height;
      let active = !!this.grabbed;

      for (let i = this.balls.length - 1; i >= 0; i--) {
        const b = this.balls[i];
        if (b.grabbed || b.stackParent) continue;

        const prevY = b.y;
        b.vy += phys.gravity * dt;
        b.vx *= Math.pow(phys.airDrag, dt * 60);
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // Track highest point reached during free fall
        if (b.y < b.fallPeakY) b.fallPeakY = b.y;

        // Only outer screen edges constrain snowballs (no invisible wall around terminal bar)
        if (b.x - b.r < 0) { b.x = b.r; b.vx = 0; }
        else if (b.x + b.r > w) { b.x = w - b.r; b.vx = 0; }

        // Terminal-window roof collider
        let landedRoof = false;
        if (roof) {
          const roofY = this.terrain.getSurfaceY('roof', b.x);
          if (roofY !== null && b.vy >= 0 && prevY + b.r <= roofY + 20 && b.y + b.r * 0.86 >= roofY) {
            const impact = Math.abs(b.vy);
            const dropHeight = (roofY - b.r * 0.86) - b.fallPeakY;
            if (dropHeight >= phys.splatHeight || impact >= phys.splatSpeed) {
              // Dropped/thrown from height -> breaks back into snow!
              this.splatIntoSnow(b, 'roof', b.x);
              this.balls.splice(i, 1);
              continue;
            }
            b.y = roofY - b.r * 0.86;
            b.vy = 0;
            const slope = this.terrain.getSlope('roof', b.x);
            b.vx += slope * 120 * dt;
            b.vx *= Math.pow(phys.groundFriction, dt * 60 * 0.65);
            if (Math.abs(b.vx) < 4) b.vx = 0;
            b.grounded = true;
            b.surface = 'roof';
            b.fallPeakY = b.y;
            landedRoof = true;
          }
        }

        // Bottom viewport drift collider
        if (!landedRoof) {
          if (hasGround) {
            const gY = this.terrain.getSurfaceY('ground', b.x);
            if (b.y + b.r * 0.86 >= gY) {
              const impact = Math.abs(b.vy);
              const dropHeight = (gY - b.r * 0.86) - b.fallPeakY;
              if (dropHeight >= phys.splatHeight || impact >= phys.splatSpeed) {
                this.splatIntoSnow(b, 'ground', b.x);
                this.balls.splice(i, 1);
                continue;
              }
              b.y = gY - b.r * 0.86;
              b.vy = 0;
              const slope = this.terrain.getSlope('ground', b.x);
              b.vx += slope * 130 * dt;
              b.vx *= Math.pow(phys.rollingResistance * phys.groundFriction, dt * 60 * 0.35);
              if (Math.abs(b.vx) < 4) b.vx = 0;
              b.grounded = true;
              b.surface = 'ground';
              b.fallPeakY = b.y;
            } else {
              b.grounded = false;
            }
          } else if (b.y - b.r > h + 20) {
            this.detachSubtree(b);
            this.balls.splice(i, 1);
            continue;
          } else {
            b.grounded = false;
          }
        }

        if (Math.abs(b.vy) < 90 && Math.abs(b.vx) < 120) {
          this.tryStack(b);
        }
        if (Math.abs(b.vx) > 3 || Math.abs(b.vy) > 3) active = true;
      }

      // Snowball-snowball collisions
      for (let i = 0; i < this.balls.length; i++) {
        const a = this.balls[i];
        for (let j = i + 1; j < this.balls.length; j++) {
          const b = this.balls[j];
          if (a.grabbed || b.grabbed) continue;
          if (a.stackParent === b.id || b.stackParent === a.id) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDist = a.r + b.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= minDist * minDist || d2 === 0) continue;

          const d = Math.sqrt(d2);
          const nx = dx / d;
          const ny = dy / d;
          const overlap = minDist - d;

          const aStatic = !!a.stackParent || !!a.role;
          const bStatic = !!b.stackParent || !!b.role;
          const relSpeed = -(b.vx - a.vx) * nx - (b.vy - a.vy) * ny;

          if ((a.tierCount === 3 && !b.role && relSpeed > phys.collapseImpulse) ||
              (b.tierCount === 3 && !a.role && relSpeed > phys.collapseImpulse)) {
            const target = a.tierCount === 3 ? a : b;
            const hitter = target === a ? b : a;
            let rootBall = target;
            while (rootBall.stackParent) {
              const p = this.findById(rootBall.stackParent);
              if (!p) break;
              rootBall = p;
            }
            this.toppleIntoMound(rootBall, hitter);
            return;
          }

          if (!aStatic && !bStatic) {
            const total = a.mass + b.mass;
            a.x -= nx * overlap * (b.mass / total);
            a.y -= ny * overlap * (b.mass / total);
            b.x += nx * overlap * (a.mass / total);
            b.y += ny * overlap * (a.mass / total);
          } else if (aStatic && !bStatic) {
            b.x += nx * overlap;
            b.y += ny * overlap;
          } else if (!aStatic && bStatic) {
            a.x -= nx * overlap;
            a.y -= ny * overlap;
          }

          if (relSpeed > 0) {
            const imp = -(-relSpeed) / ((aStatic ? 0 : 1 / a.mass) + (bStatic ? 0 : 1 / b.mass) || 1);
            if (!aStatic) { a.vx -= (imp / a.mass) * nx; a.vy -= (imp / a.mass) * ny; }
            if (!bStatic) { b.vx += (imp / b.mass) * nx; b.vy += (imp / b.mass) * ny; }
          }
          active = true;
        }
      }

      // Pure static physical positioning for stacked snowman tiers + natural cursor eye tracking
      for (const b of this.balls) {
        if (!b.stackParent) continue;
        const p = this.findById(b.stackParent);
        if (!p) { b.stackParent = null; b.role = null; continue; }

        b.x = p.x + b.stackOffsetX;
        b.y = p.y - p.r - b.r * 0.56;
        b.surface = p.surface;

        if (b.role === 'head') {
          let tx = 0, ty = 0;
          if (pointer && pointer.inside) {
            const dx = pointer.x - b.x;
            const dy = pointer.y - b.y;
            const dist = Math.hypot(dx, dy) || 1;
            const amt = Math.min(1, dist / 240);
            tx = (dx / dist) * amt;
            ty = (dy / dist) * amt;
          }
          this.lookX += (tx - this.lookX) * Math.min(1, dt * 10);
          this.lookY += (ty - this.lookY) * Math.min(1, dt * 10);
        }
      }

      this.hasActiveMotion = active;
    }

    draw(ctx) {
      if (root.snowmanDraw) {
        root.snowmanDraw.drawAll(ctx, this.balls, id => this.findById(id), this.lookX, this.lookY);
      }
    }
  }

  root.SnowballPhysics = SnowballPhysics;
})();
