(function () {
  const root = window.TabOS = window.TabOS || {};
  const { clamp } = root.utils;

  // Obstacle (.terminal-window) cached rect + edge runoff state
  let obstacle = null;
  let runoffs = [];
  let wallTrickles = [];
  let drips = [];

  function refresh() {
    const el = document.querySelector('.terminal-window');
    if (!el) { obstacle = null; return; }
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) { obstacle = null; return; }
    obstacle = {
      left: r.left,
      top: r.top,
      right: r.right,
      bottom: r.bottom,
      width: r.width,
      height: r.height,
    };
  }

  function clear() {
    drips = [];
    runoffs = [];
    wallTrickles = [];
  }

  function getObstacle() {
    return obstacle;
  }

  function spawnRunoff(x, slopeX, strength) {
    if (!obstacle || runoffs.length > 140) return;
    const r = obstacle;
    const mid = (r.left + r.right) * 0.5;
    // Flow toward the nearer edge, biased by wind direction
    let dir;
    if (Math.abs(slopeX) > 0.14) dir = slopeX > 0 ? 1 : -1;
    else dir = x >= mid ? 1 : -1;
    const speed = 3.6 + Math.abs(slopeX) * 5.2 + Math.random() * 2.2;
    runoffs.push({
      x: clamp(x, r.left + 2, r.right - 2),
      dir,
      speed,
      len: 8 + Math.random() * 12,
      alpha: 0.34 + strength * 0.26,
    });
  }

  function spawnWallTrickle(edge, y, speed) {
    if (!obstacle || wallTrickles.length > 60) return;
    wallTrickles.push({
      edge,
      y,
      vy: Math.max(2.2, speed * 0.45),
      len: 8 + Math.random() * 10,
      alpha: 0.38 + Math.random() * 0.22,
    });
  }

  // Test movement segment (x0,y0)->(x1,y1) against obstacle rect
  function hit(x0, y0, x1, y1) {
    if (!obstacle) return null;
    const r = obstacle;
    if (Math.max(x0, x1) < r.left || Math.min(x0, x1) > r.right || Math.max(y0, y1) < r.top || Math.min(y0, y1) > r.bottom) {
      return null;
    }
    const dx = x1 - x0;
    const dy = y1 - y0;

    if (dy > 0 && y0 <= r.top && y1 >= r.top) {
      const t = (r.top - y0) / dy;
      const hx = x0 + dx * t;
      if (hx >= r.left - 1 && hx <= r.right + 1) {
        return { x: hx, y: r.top, edge: 'top' };
      }
    }
    if (dx > 0 && x0 <= r.left && x1 >= r.left) {
      const t = (r.left - x0) / dx;
      const hy = y0 + dy * t;
      if (hy >= r.top && hy <= r.bottom) {
        return { x: r.left, y: hy, edge: 'left' };
      }
    }
    if (dx < 0 && x0 >= r.right && x1 <= r.right) {
      const t = (r.right - x0) / dx;
      const hy = y0 + dy * t;
      if (hy >= r.top && hy <= r.bottom) {
        return { x: r.right, y: hy, edge: 'right' };
      }
    }
    if (x1 >= r.left && x1 <= r.right && y1 >= r.top && y1 <= r.bottom) {
      return { x: x1, y: r.top, edge: 'inside' };
    }
    return null;
  }

  function applyClip(ctx, width, height, slopeX) {
    if (!obstacle) return;
    const r = obstacle;
    // Exact swept dry shadow under the terminal window (umbrella effect)
    const leftEdgeDrop = slopeX > 0 ? r.bottom : r.top;
    const rightEdgeDrop = slopeX < 0 ? r.bottom : r.top;
    const xBottomLeft = r.left + (height - leftEdgeDrop) * slopeX;
    const xBottomRight = r.right + (height - rightEdgeDrop) * slopeX;

    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.moveTo(r.left, r.top);
    ctx.lineTo(r.right, r.top);
    if (slopeX < 0) {
      ctx.lineTo(r.right, r.bottom);
      ctx.lineTo(xBottomRight, height);
      ctx.lineTo(xBottomLeft, height);
      ctx.lineTo(r.left, r.top);
    } else if (slopeX > 0) {
      ctx.lineTo(xBottomRight, height);
      ctx.lineTo(xBottomLeft, height);
      ctx.lineTo(r.left, r.bottom);
      ctx.lineTo(r.left, r.top);
    } else {
      ctx.lineTo(r.right, height);
      ctx.lineTo(r.left, height);
      ctx.lineTo(r.left, r.top);
    }
    ctx.closePath();
    ctx.clip('evenodd');
  }

  function drawRoofAndDrips(ctx, height, slopeX, dtScale, onSplash) {
    if (obstacle) {
      const r = obstacle;
      const cornerR = 8;

      ctx.strokeStyle = '#b4e5f4';
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.25;
      for (let i = runoffs.length - 1; i >= 0; i--) {
        const ro = runoffs[i];
        ro.speed = Math.min(14, ro.speed + 0.16 * dtScale);
        ro.x += ro.dir * ro.speed * dtScale;

        const distEdge = ro.dir < 0 ? (ro.x - r.left) : (r.right - ro.x);
        if (distEdge <= 0.5) {
          if (drips.length < 110) {
            drips.push({
              x: ro.dir < 0 ? (r.left - 1.5 - Math.random() * 2) : (r.right + 1.5 + Math.random() * 2),
              y: r.top + cornerR + 1,
              vx: ro.dir * (0.35 + Math.random() * 0.45) + slopeX * 1.4,
              vy: 3.2 + Math.random() * 1.8,
              alpha: Math.min(0.8, ro.alpha + 0.2),
              len: 10 + Math.random() * 12,
            });
          }
          runoffs.splice(i, 1);
          continue;
        }

        const curveY = distEdge < cornerR
          ? r.top + (cornerR - Math.sqrt(Math.max(0, cornerR * cornerR - (cornerR - distEdge) * (cornerR - distEdge))))
          : r.top - 0.5;
        const tailX = clamp(ro.x - ro.dir * ro.len, r.left, r.right);
        const tailDist = ro.dir < 0 ? (tailX - r.left) : (r.right - tailX);
        const tailY = tailDist < cornerR
          ? r.top + (cornerR - Math.sqrt(Math.max(0, cornerR * cornerR - (cornerR - tailDist) * (cornerR - tailDist))))
          : r.top - 0.5;

        ctx.globalAlpha = ro.alpha;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(ro.x, curveY);
        ctx.stroke();
      }

      for (let i = wallTrickles.length - 1; i >= 0; i--) {
        const wt = wallTrickles[i];
        wt.vy = Math.min(11, wt.vy + 0.25 * dtScale);
        wt.y += wt.vy * dtScale;
        const wx = wt.edge === 'left' ? (r.left - 1.2) : (r.right + 1.2);
        ctx.globalAlpha = wt.alpha;
        ctx.beginPath();
        ctx.moveTo(wx, wt.y - wt.len);
        ctx.lineTo(wx, wt.y);
        ctx.stroke();
        if (wt.y >= r.bottom - 4) {
          if (drips.length < 110) {
            drips.push({
              x: wx,
              y: r.bottom,
              vx: slopeX * 2.2,
              vy: wt.vy,
              alpha: wt.alpha + 0.14,
              len: 10 + Math.random() * 10,
            });
          }
          wallTrickles.splice(i, 1);
        }
      }
    }

    ctx.strokeStyle = '#b8e8f6';
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.25;
    for (let i = drips.length - 1; i >= 0; i--) {
      const dr = drips[i];
      dr.vy = Math.min(15, dr.vy + 0.42 * dtScale);
      dr.x += dr.vx * dtScale;
      dr.y += dr.vy * dtScale;
      const tailLen = Math.min(dr.len || 14, dr.vy * 1.45);
      ctx.globalAlpha = dr.alpha;
      ctx.beginPath();
      ctx.moveTo(dr.x - dr.vx * 0.9, dr.y - tailLen);
      ctx.lineTo(dr.x, dr.y);
      ctx.stroke();
      if (dr.y > height - 3) {
        onSplash(dr.x, height - 2, 0, -1, 2, 0.72);
        drips.splice(i, 1);
      }
    }
  }

  root.rainUmbrella = {
    refresh,
    clear,
    getObstacle,
    spawnRunoff,
    spawnWallTrickle,
    hit,
    applyClip,
    drawRoofAndDrips,
  };
})();
