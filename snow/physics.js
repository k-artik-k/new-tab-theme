(function () {
  const root = window.TabOS = window.TabOS || {};
  const cfg = root.snowConfig;

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  // Distinct hand-packed irregular shape per snowball (clearly varied, never a stamped circle)
  function makeShape() {
    const n = 14;
    const raw = new Array(n);
    const p1 = Math.random() * Math.PI * 2;
    const p2 = Math.random() * Math.PI * 2;
    const p3 = Math.random() * Math.PI * 2;
    const a1 = 0.045 + Math.random() * 0.055; // noticeable oval/lumpiness
    const a2 = 0.03 + Math.random() * 0.05;   // 3-lobe hand-packed asymmetry
    const a3 = 0.018 + Math.random() * 0.028; // smaller organic bumps
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const jitter = (Math.random() - 0.5) * 0.07;
      raw[i] = 1 + Math.sin(a * 2 + p1) * a1 + Math.sin(a * 3 + p2) * a2 + Math.sin(a * 4 + p3) * a3 + jitter;
    }
    // One neighbor smoothing pass so contours read as soft packed snow, not jagged spikes
    const smooth = new Array(n);
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const v = raw[(i - 1 + n) % n] * 0.25 + raw[i] * 0.5 + raw[(i + 1) % n] * 0.25;
      smooth[i] = clamp(v, 0.84, 1.16);
      sum += smooth[i];
    }
    const mean = sum / n;
    for (let i = 0; i < n; i++) smooth[i] /= mean;
    return {
      profile: smooth,
      aspectX: 0.91 + Math.random() * 0.18,
      aspectY: 0.89 + Math.random() * 0.18,
    };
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
      this.swayTime = Math.random() * 20;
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
      const s = makeShape();
      const ball = {
        id: this.nextId++,
        x,
        y,
        r: clamp(r, cfg.physics.minBallRadius, cfg.physics.maxBallRadius),
        mass: Math.max(1, r * r * 0.01),
        vx: 0,
        vy: 0,
        spin: Math.random() * Math.PI * 2,
        shape: s.profile,
        aspectX: s.aspectX,
        aspectY: s.aspectY,
        squashX: 1,
        squashY: 1,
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

    // Rest Y that keeps the ball flush ON top of the terminal bezel (never poking inside the titlebar!)
    roofRestY(x, b) {
      const rRect = this.terrain.roofRect;
      if (!rRect) return null;
      const roofY = this.terrain.getSurfaceY('roof', x);
      if (roofY === null) return null;
      const surfH = this.terrain.getSurfaceHeight('roof', x);
      const packSink = Math.min(1.8, surfH * 0.18);
      const effR = b.r * Math.max(b.aspectY || 1, 1.04);
      return Math.min(rRect.top - effR, roofY - effR + packSink);
    }

    // Hold + drag creates a visible packed snowball that grows naturally as you roll it (no pop-in!)
    gather(x, y, surface) {
      const rRect = this.terrain.roofRect;
      const gx = surface === 'roof' && rRect ? clamp(x, rRect.left + cfg.physics.minBallRadius, rRect.right - cfg.physics.minBallRadius) : x;
      const scooped = this.terrain.plow(surface, gx, 12, 4.5);
      const baseMin = surface === 'ground' ? 7 : cfg.physics.minBallRadius;
      const r = clamp(baseMin + Math.min(2.5, scooped * 0.08), baseMin, 9.5);
      const tempBall = { r };
      const gY = this.terrain.getSurfaceY('ground', gx);
      const by = surface === 'roof' && rRect
        ? this.roofRestY(gx, tempBall)
        : Math.max(r + 4, gY - r * 0.94);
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
      const onRoofSpan = !!rRect && b.x >= rRect.left - 2 && b.x <= rRect.right + 2;
      const roofRest = onRoofSpan ? this.roofRestY(b.x, b) : null;
      // Treat terminal bar top as a solid floor so drags never sink into the titlebar border (even at extreme edges!)
      if (roofRest !== null && this.lastGrabY <= rRect.top - b.r + 18) {
        if (b.y > roofRest) b.y = roofRest;
      }

      const hasGround = this.terrain.hasGroundSnow();
      const gY = this.terrain.getSurfaceY('ground', b.x);
      const restGroundY = hasGround ? Math.max(b.r + 4, gY - b.r * 0.94) : this.terrain.height;
      if (hasGround) {
        if (b.y > restGroundY) b.y = restGroundY;
      }

      const onRoof = roofRest !== null && Math.abs(roofRest - b.y) < 18;
      const onGround = hasGround && Math.abs(restGroundY - b.y) < 36;

      if ((onRoof || onGround) && dist > 0.6) {
        const surf = onRoof ? 'roof' : 'ground';
        b.surface = surf;
        // Spin organically based on horizontal rolling displacement
        b.spin += dx / Math.max(6, b.r);
        const taken = this.terrain.plow(surf, b.x, Math.max(10, b.r * 0.68), Math.min(10, dist * 0.22 + 0.9));
        // Push a tiny rim of displaced snow slightly ahead of the roll
        if (taken > 0.4 && Math.abs(dx) > 0.5) {
          this.terrain.deposit(surf, b.x + Math.sign(dx) * (b.r * 0.92), taken * 0.14);
        }
        if (b.r < cfg.physics.maxBallRadius) {
          b.rollTime += dt;
          const timeGrow = cfg.physics.rollGrowPerSec * dt;
          const scoopBonus = taken > 0 ? Math.min(0.22, taken * 0.022) : 0;
          b.r = Math.min(cfg.physics.maxBallRadius, b.r + timeGrow + scoopBonus);
          b.mass = Math.max(1, b.r * b.r * 0.01);
        }
        b.x = clamp(b.x, b.r, this.terrain.width - b.r);
        // Grow upward above the solid surface instead of pushing into the titlebar or bottom edge
        if (onRoof && rRect) {
          const ry2 = this.roofRestY(b.x, b);
          if (ry2 !== null) b.y = Math.min(b.y, ry2);
        } else if (onGround) {
          const gy2 = this.terrain.getSurfaceY('ground', b.x);
          b.y = Math.max(b.r + 4, Math.min(b.y, gy2 - b.r * 0.94));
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
      this.particles.emitPuffs(cx, sy !== null ? sy : baseBall.y, 12, this.weather.getWindPx() * 0.2, -22, 32, 42);
      this.audio.playThud(0.55);
      this.recomputeRoles();
    }

    collapseSnowman(ball) {
      if (!ball) return false;
      let rootBall = ball;
      while (rootBall.stackParent) {
        const p = this.findById(rootBall.stackParent);
        if (!p) break;
        rootBall = p;
      }
      if (!this.hasChild(rootBall.id)) return false;
      this.toppleIntoMound(rootBall, null);
      return true;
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
      const liveWind = this.weather.liveWind;
      this.swayTime += dt;
      let active = !!this.grabbed;

      for (let i = this.balls.length - 1; i >= 0; i--) {
        const b = this.balls[i];
        // Smoothly relax landing squash back to natural packed shape
        b.squashX += (1 - b.squashX) * Math.min(1, dt * 11);
        b.squashY += (1 - b.squashY) * Math.min(1, dt * 11);
        if (b.grabbed || b.stackParent) continue;

        const prevY = b.y;
        const prevVy = b.vy;
        const windAccel = (liveWind * phys.windPushScale) / Math.max(1, b.mass * 0.65);
        b.vx += windAccel * dt * (b.grounded ? 0.35 : 1);
        b.vy += phys.gravity * dt;
        b.vx *= Math.pow(phys.airDrag, dt * 60);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (!b.grounded && Math.abs(b.vx) > 8) {
          b.spin += (b.vx * dt) / Math.max(10, b.r * 2.2);
        }

        // Track highest point reached during free fall
        if (b.y < b.fallPeakY) b.fallPeakY = b.y;

        // Only outer screen edges constrain snowballs (no invisible wall around terminal bar)
        if (b.x - b.r < 0) { b.x = b.r; b.vx = 0; }
        else if (b.x + b.r > w) { b.x = w - b.r; b.vx = 0; }

        // Terminal-window roof collider (flush on top of bezel — never sinks inside!)
        let landedRoof = false;
        if (roof && b.x >= roof.left - 2 && b.x <= roof.right + 2) {
          const restY = this.roofRestY(b.x, b);
          const roofY = this.terrain.getSurfaceY('roof', b.x);
          if (restY !== null && roofY !== null && b.vy >= 0 && prevY <= restY + 18 && b.y >= restY) {
            const impact = Math.abs(b.vy);
            const dropHeight = restY - b.fallPeakY;
            if (dropHeight >= phys.splatHeight || impact >= phys.splatSpeed) {
              this.splatIntoSnow(b, 'roof', b.x);
              this.balls.splice(i, 1);
              continue;
            }
            if (!b.grounded && prevVy > 110) {
              const s = Math.min(0.14, prevVy / 2800);
              b.squashX = 1 + s;
              b.squashY = 1 - s;
              this.audio.playThud(Math.min(0.35, prevVy / 900));
            }
            b.y = restY;
            b.vy = 0;
            const slope = this.terrain.getSlope('roof', b.x);
            b.vx += slope * 135 * dt;
            b.vx *= Math.pow(phys.groundFriction, dt * 60 * 0.65);
            if (Math.abs(b.vx) < 3) b.vx = 0;
            else b.spin += (b.vx * dt) / Math.max(6, b.r);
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
            const restG = Math.max(b.r + 4, gY - b.r * 0.94);
            if (b.y >= restG) {
              const impact = Math.abs(b.vy);
              const dropHeight = restG - b.fallPeakY;
              if (dropHeight >= phys.splatHeight || impact >= phys.splatSpeed) {
                this.splatIntoSnow(b, 'ground', b.x);
                this.balls.splice(i, 1);
                continue;
              }
              if (!b.grounded && prevVy > 110) {
                const s = Math.min(0.14, prevVy / 2800);
                b.squashX = 1 + s;
                b.squashY = 1 - s;
                this.audio.playThud(Math.min(0.35, prevVy / 900));
              }
              b.y = restG;
              b.vy = 0;
              const slope = this.terrain.getSlope('ground', b.x);
              b.vx += slope * 145 * dt;
              b.vx *= Math.pow(phys.rollingResistance * phys.groundFriction, dt * 60 * 0.35);
              if (Math.abs(b.vx) < 3) b.vx = 0;
              else b.spin += (b.vx * dt) / Math.max(6, b.r);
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
        if (Math.abs(b.vx) > 3 || Math.abs(b.vy) > 3 || Math.abs(b.squashX - 1) > 0.01) active = true;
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
            active = true;
            i = this.balls.length;
            break;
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

      // Static physical positioning for stacked snowman tiers + subtle wind lean + cursor eye tracking
      for (const b of this.balls) {
        if (!b.stackParent) continue;
        const p = this.findById(b.stackParent);
        if (!p) { b.stackParent = null; b.role = null; continue; }

        const windSway = Math.abs(liveWind) > 0.7
          ? (liveWind * 0.45 + Math.sin(this.swayTime * 2.4 + b.id) * Math.min(1.4, Math.abs(liveWind) * 0.4))
          : 0;
        b.x = p.x + b.stackOffsetX + windSway;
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
