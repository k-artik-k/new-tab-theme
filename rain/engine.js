(function () {
  const root = window.TabOS = window.TabOS || {};
  const storage = root.storage;
  const { clamp, escapeHtml } = root.utils;
  const { appendOutput } = root.core;
  const audio = root.rainAudio;
  const umbrella = root.rainUmbrella;

  let settings = storage.loadRain();
  let canvas, ctx;
  let width = 0, height = 0, dpr = 1;
  let raf = null;
  let lastFrame = 0;
  let lastRectCheck = 0;
  let paused = false;
  let obstacleObserver = null;

  let drops = [];
  let splashes = [];
  let bolts = [];
  let thunderCooldown = 220;

  const PRESETS = {
    light: { intensity: 22, windDirection: 98, windSpeed: 10, thunder: false },
    mist: { intensity: 18, windDirection: 100, windSpeed: 8, thunder: false },
    calm: { intensity: 38, windDirection: 104, windSpeed: 15, thunder: false },
    heavy: { intensity: 72, windDirection: 118, windSpeed: 36, thunder: false },
    storm: { intensity: 86, windDirection: 132, windSpeed: 52, thunder: true },
  };

  function save() {
    settings.intensity = clamp(settings.intensity, 0, 100);
    settings.windDirection = clamp(settings.windDirection, 0, 360);
    settings.windSpeed = clamp(settings.windSpeed, 0, 100);
    storage.saveRain(settings);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    umbrella.refresh();
  }

  function directionToDegrees(value) {
    const map = {
      right: 0, east: 0, e: 0,
      downright: 45, se: 45,
      down: 90, south: 90, s: 90,
      downleft: 135, sw: 135,
      left: 180, west: 180, w: 180,
      upleft: 225, nw: 225,
      up: 270, north: 270, n: 270,
      upright: 315, ne: 315,
    };
    const key = String(value || '').toLowerCase();
    if (map[key] !== undefined) return map[key];
    const n = Number(value);
    return Number.isFinite(n) ? clamp(n, 0, 360) : null;
  }

  function getWindVector() {
    const rad = settings.windDirection * Math.PI / 180;
    const wind = settings.windSpeed / 100;
    return { slopeX: Math.cos(rad) * wind * 0.72 };
  }

  function spawnDrop(intensity, slopeX) {
    const layer = Math.random();
    const depth = layer < 0.42 ? 0 : (layer < 0.8 ? 1 : 2);
    const speedBase = depth === 0 ? 7.5 : (depth === 1 ? 12.5 : 17.5);
    const vy = (speedBase + intensity * (depth === 2 ? 12 : 8) + Math.random() * 3.5);
    const vx = vy * slopeX + (Math.random() - 0.5) * 0.35;
    const pad = Math.min(width, Math.abs(slopeX) * height + 80);
    const x = -pad + Math.random() * (width + pad * 2);
    const len = depth === 0 ? (9 + intensity * 11) : (depth === 1 ? (14 + intensity * 18) : (22 + intensity * 26));
    drops.push({
      x,
      y: -len - Math.random() * 30,
      vx,
      vy,
      len,
      depth,
      alpha: (depth === 0 ? 0.14 : (depth === 1 ? 0.28 : 0.44)) + intensity * 0.16,
      w: depth === 2 ? (intensity > 0.65 ? 1.5 : 1.2) : (depth === 1 ? 1 : 0.75),
    });
  }

  function spawnSplash(x, y, nx, ny, count, speedScale) {
    if (splashes.length > 220) return;
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 3.0 * speedScale;
      const up = (1.1 + Math.random() * 1.9) * speedScale;
      splashes.push({
        x,
        y,
        vx: ny !== 0 ? spread : nx * (0.9 + Math.random() * 1.3) + spread * 0.25,
        vy: ny !== 0 ? ny * up : -(0.4 + Math.random() * 1.4),
        life: 6 + Math.floor(Math.random() * 5),
        maxLife: 11,
        r: 0.65 + Math.random() * 0.85,
      });
    }
  }

  function makeBolt() {
    const obstacle = umbrella.getObstacle();
    const startX = width * (0.12 + Math.random() * 0.76);
    const maxY = obstacle ? Math.max(height * 0.16, obstacle.top - 12) : height * 0.42;
    let x = startX;
    let y = 0;
    const points = [{ x, y }];
    while (y < maxY) {
      x += (Math.random() - 0.5) * 44;
      y += 20 + Math.random() * 32;
      points.push({ x, y });
    }
    const strength = 0.45 + Math.random() * 0.55;
    bolts.push({ points, life: 9, maxLife: 9, strength });
    audio.playThunder(settings, strength);
  }

  function drawBolt(bolt) {
    const alpha = (bolt.life / bolt.maxLife) * bolt.strength;
    ctx.beginPath();
    for (let i = 0; i < bolt.points.length; i++) {
      const p = bolt.points[i];
      if (i) ctx.lineTo(p.x, p.y);
      else ctx.moveTo(p.x, p.y);
    }
    ctx.strokeStyle = `rgba(170,215,245,${alpha * 0.28})`;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = `rgba(220,240,255,${alpha})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  function step(ts) {
    if (!settings.enabled || paused) return;
    raf = requestAnimationFrame(step);
    const elapsed = ts - lastFrame;
    if (elapsed < 1000 / 50) return;
    const dtScale = Math.min(2.2, Math.max(0.5, elapsed / 16.67));
    lastFrame = ts;

    if (ts - lastRectCheck > 320) {
      umbrella.refresh();
      lastRectCheck = ts;
    }

    ctx.clearRect(0, 0, width, height);
    const intensity = settings.intensity / 100;
    const { slopeX } = getWindVector();

    const spawnCount = Math.round((2 + intensity * 18) * dtScale);
    for (let i = 0; i < spawnCount; i++) {
      if (Math.random() < 0.78) spawnDrop(intensity, slopeX);
    }
    const maxDrops = 170 + Math.round(intensity * 560);
    if (drops.length > maxDrops) drops.splice(0, drops.length - maxDrops);

    thunderCooldown -= dtScale;
    if (settings.thunder && settings.intensity > 35 && thunderCooldown <= 0 && Math.random() < 0.025) {
      makeBolt();
      thunderCooldown = 200 + Math.random() * 440;
    }

    for (let i = bolts.length - 1; i >= 0; i--) {
      drawBolt(bolts[i]);
      bolts[i].life -= dtScale;
      if (bolts[i].life <= 0) bolts.splice(i, 1);
    }

    ctx.save();
    umbrella.applyClip(ctx, width, height, slopeX);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#9dd7e8';

    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      const prevX = d.x;
      const prevY = d.y;
      d.x += d.vx * dtScale;
      d.y += d.vy * dtScale;

      const hit = umbrella.hit(prevX, prevY, d.x, d.y);
      if (hit) {
        if (hit.edge === 'top') {
          if (Math.random() < 0.72) umbrella.spawnRunoff(hit.x, slopeX, d.depth === 2 ? 1 : 0.55);
          if (Math.random() < 0.36 + d.depth * 0.2) {
            spawnSplash(hit.x, hit.y - 1, 0, -1, d.depth === 2 ? 2 : 1, d.depth === 2 ? 0.95 : 0.65);
          }
        } else if (hit.edge === 'left' || hit.edge === 'right') {
          if (Math.random() < 0.45) umbrella.spawnWallTrickle(hit.edge, hit.y, d.vy);
          if (Math.random() < 0.25) {
            spawnSplash(hit.x, hit.y, hit.edge === 'left' ? -1 : 1, 0, 1, 0.62);
          }
        }
        drops.splice(i, 1);
        continue;
      }

      if (d.y > height - 4) {
        if (Math.random() < 0.2 + intensity * 0.25) {
          spawnSplash(d.x, height - 2, 0, -1, d.depth === 2 ? 2 : 1, 0.85);
        }
        drops.splice(i, 1);
        continue;
      }

      if (d.x < -width || d.x > width * 2) {
        drops.splice(i, 1);
        continue;
      }

      const norm = Math.hypot(d.vx, d.vy) || 1;
      ctx.globalAlpha = d.alpha;
      ctx.lineWidth = d.w;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - (d.vx / norm) * d.len, d.y - (d.vy / norm) * d.len);
      ctx.stroke();
    }
    ctx.restore();

    umbrella.drawRoofAndDrips(ctx, height, slopeX, dtScale, spawnSplash);

    ctx.fillStyle = '#c5ecf7';
    for (let i = splashes.length - 1; i >= 0; i--) {
      const s = splashes[i];
      s.vy += 0.24 * dtScale;
      s.x += s.vx * dtScale;
      s.y += s.vy * dtScale;
      s.life -= dtScale;
      if (s.life <= 0) {
        splashes.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = (s.life / s.maxLife) * 0.72;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    audio.update(settings);
  }

  function startLoop() {
    if (raf) cancelAnimationFrame(raf);
    lastFrame = performance.now();
    raf = requestAnimationFrame(step);
  }

  function stopLoop() {
    if (raf) cancelAnimationFrame(raf);
    raf = null;
  }

  function setEnabled(on) {
    settings.enabled = !!on;
    if (settings.enabled && root.snow && root.snow.isEnabled && root.snow.isEnabled()) {
      root.snow.setEnabled(false);
    }
    save();
    audio.update(settings);
    if (settings.enabled) {
      canvas.style.display = 'block';
      umbrella.refresh();
      if (!paused) startLoop();
    } else {
      canvas.style.display = 'none';
      stopLoop();
      drops = [];
      splashes = [];
      bolts = [];
      umbrella.clear();
      ctx.clearRect(0, 0, width, height);
    }
  }

  function setSound(on) {
    settings.sound = !!on;
    if (settings.sound && !audio.ensure()) appendOutput('audio is not supported in this browser.', 'error');
    save();
    audio.update(settings);
  }

  function update(patch) {
    settings = { ...settings, ...patch };
    save();
    audio.update(settings);
  }

  function describe() {
    return `rain ${settings.enabled ? 'on' : 'off'}, intensity ${Math.round(settings.intensity)}, wind ${Math.round(settings.windDirection)} deg @ ${Math.round(settings.windSpeed)}, sound ${settings.sound ? 'on' : 'off'}, thunder ${settings.thunder ? 'on' : 'off'}`;
  }

  function handle(words) {
    const sub = words[1];
    if (!sub || sub === 'status') {
      appendOutput(escapeHtml(describe()), 'info');
      appendOutput('try: rain mist|calm|storm|on|off, rain intensity 0-100, rain wind left|right 40, rain sound on|off', 'info');
      return;
    }
    if (sub === 'on' || sub === 'off') {
      setEnabled(sub === 'on');
      appendOutput(`rain: ${sub}`, sub === 'on' ? 'success' : 'info');
      return;
    }
    if (sub === 'toggle') {
      setEnabled(!settings.enabled);
      appendOutput(`rain: ${settings.enabled ? 'on' : 'off'}`, settings.enabled ? 'success' : 'info');
      return;
    }
    if (PRESETS[sub]) {
      update(PRESETS[sub]);
      setEnabled(true);
      appendOutput(`rain: ${sub}`, 'success');
      return;
    }
    if (sub === 'sound') {
      const v = words[2];
      if (!v || v === 'toggle') setSound(!settings.sound);
      else if (v === 'on' || v === 'off') setSound(v === 'on');
      else return appendOutput('usage: rain sound on|off', 'error');
      appendOutput(`rain sound: ${settings.sound ? 'on' : 'off'}`, settings.sound ? 'success' : 'info');
      return;
    }
    if (sub === 'thunder') {
      const v = words[2];
      if (v !== 'on' && v !== 'off') return appendOutput('usage: rain thunder on|off', 'error');
      update({ thunder: v === 'on' });
      appendOutput(`thunder: ${v}`, 'success');
      return;
    }
    if (sub === 'intensity') {
      const raw = words[2];
      if (raw === undefined || raw === '' || Number.isNaN(Number(raw))) {
        return appendOutput('usage: rain intensity <0-100>', 'error');
      }
      const n = clamp(Number(raw), 0, 100);
      update({ intensity: n });
      appendOutput(`rain intensity: ${n}`, 'success');
      return;
    }
    if (sub === 'wind') {
      const direction = directionToDegrees(words[2]);
      if (direction === null) return appendOutput('usage: rain wind left|right|down|<deg> [0-100]', 'error');
      const speed = words[3] === undefined ? settings.windSpeed : clamp(words[3], 0, 100);
      update({ windDirection: direction, windSpeed: speed });
      appendOutput(`rain wind: ${Math.round(direction)} deg @ ${Math.round(speed)}`, 'success');
      return;
    }
    if (sub === 'preset') {
      const name = words[2];
      if (!PRESETS[name]) return appendOutput(`presets: ${Object.keys(PRESETS).join(', ')}`, 'error');
      update(PRESETS[name]);
      setEnabled(true);
      appendOutput(`rain: ${name}`, 'success');
      return;
    }
    appendOutput('unknown rain option. try: rain mist|calm|storm|on|off', 'error');
  }

  function init() {
    canvas = document.getElementById('rainCanvas');
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);

    const termEl = document.querySelector('.terminal-window');
    if (termEl && typeof ResizeObserver === 'function') {
      obstacleObserver = new ResizeObserver(() => umbrella.refresh());
      obstacleObserver.observe(termEl);
    }

    document.addEventListener('visibilitychange', () => {
      paused = document.hidden;
      if (paused) {
        stopLoop();
      } else if (settings.enabled) {
        umbrella.refresh();
        startLoop();
      }
      audio.update(settings);
    });

    setEnabled(settings.enabled);
  }

  root.rain = {
    init,
    handle,
    describe,
    update,
    setEnabled,
    setSound,
    settings: () => ({ ...settings }),
  };
})();
