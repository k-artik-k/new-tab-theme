(function () {
  const G = window.TabOS.games;
  const { els, ctx, C, runtime, resize, cancelLoop, clearCanvas, px, drawSprite, spriteSize, hideScreens, setGameIntro } = G;
  const canvas = els.canvas;

  let mouseX = 0;
  let mouseY = 0;
  let mouseActive = false;
  let score = 0;
  let combo = 1;
  let comboTimer = 0;
  let hitTaken = false;
  let wave = 1;
  let chicken;
  let bullets = [];
  let enemies = [];
  let enemyShots = [];
  let particles = [];
  let stars = [];
  let shootCooldown = 0;
  let mouseDown = false;
  let spawnTimer = 0;
  let bossSpawned = false;
  let enemiesKilled = 0;
  let chickenDifficulty = 'medium';
  let chickenRules = null;

  const CHICKEN_DIFFICULTY = {
    easy: { hp: 8, speed: 6.2, waveKills: [10, 16, 0], spawn: 0.95, enemySpeed: 1.0, fire: 1.15, bossHp: 80, bossFire: 1.15, bossSpread: 3, playerCooldown: 7, shotSpeed: 14.5, hardLock: false },
    medium: { hp: 5, speed: 5.9, waveKills: [14, 22, 0], spawn: 0.72, enemySpeed: 1.32, fire: 0.74, bossHp: 120, bossFire: 0.76, bossSpread: 3, playerCooldown: 8, shotSpeed: 13.8, hardLock: false },
    hard: { hp: 3, speed: 5.6, waveKills: [18, 28, 0], spawn: 0.44, enemySpeed: 1.9, fire: 0.3, bossHp: 9999, bossFire: 0.22, bossSpread: 5, playerCooldown: 11, shotSpeed: 12.2, hardLock: true },
  };

  const chickenSprite = [
    '   WW   ',
    '  WWWW  ',
    '  WOOW  ',
    ' WWWWWW ',
    'WWWWWWWG',
    'WWWWWWGG',
    ' WWWWWG ',
    ' WW  WW ',
    '  Y  Y  ',
  ];
  const birdSmall = ['  ##  ', ' #### ', '##OO##', ' #### ', '  ##  '];
  const birdMed = ['  ####  ', ' ###### ', '##OO####', '########', ' ###### ', '  ####  '];
  const bossSprite = [
    '    ########    ',
    '  ############  ',
    ' ####OO######## ',
    '################',
    '################',
    ' ############## ',
    '  ############  ',
    '   ##########   ',
    '    ########    ',
    '     ######     ',
  ];

  function initStars() {
    stars = [];
    for (let i = 0; i < 70; i++) {
      stars.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        s: Math.random() * 2 + 1,
        sp: Math.random() * 0.7 + 0.2,
      });
    }
  }

  function drawStars() {
    stars.forEach(star => {
      ctx.globalAlpha = 0.25 + Math.random() * 0.2;
      px(star.x, star.y, star.s, C.dark);
      ctx.globalAlpha = 1;
      star.x -= star.sp;
      if (star.x < 0) {
        star.x = canvas.width;
        star.y = Math.random() * canvas.height;
      }
    });
  }

  function initChicken() {
    chicken = {
      x: 105,
      y: canvas.height / 2,
      speed: chickenRules.speed,
      hp: chickenRules.hp,
      maxHp: chickenRules.hp,
      iframes: 0,
      radius: 26,
      scale: 5,
    };
  }

  function drawChicken() {
    const size = spriteSize(chickenSprite, chicken.scale);
    const x = Math.floor(chicken.x - size.w / 2);
    const y = Math.floor(chicken.y - size.h / 2);
    drawSprite(chickenSprite, x, y, chicken.scale, { W: C.white, O: C.bg, Y: C.yellow, G: '#888888' });
    if (chicken.iframes > 0 && Math.floor(chicken.iframes / 4) % 2 === 0) {
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = C.red;
      ctx.fillRect(x, y, size.w, size.h);
      ctx.globalAlpha = 1;
    }
  }

  function updateChicken() {
    const keys = runtime.keys;
    let dx = 0;
    let dy = 0;
    if (keys.ArrowUp || keys.w || keys.W) dy = -1;
    if (keys.ArrowDown || keys.s || keys.S) dy = 1;
    if (keys.ArrowLeft || keys.a || keys.A) dx = -1;
    if (keys.ArrowRight || keys.d || keys.D) dx = 1;
    if (dx || dy) {
      const len = Math.hypot(dx, dy);
      chicken.x += dx / len * chicken.speed;
      chicken.y += dy / len * chicken.speed;
      mouseActive = false;
    }
    if (mouseActive) {
      chicken.x = mouseX;
      chicken.y = mouseY;
    }
    chicken.x = Math.max(34, Math.min(canvas.width - 34, chicken.x));
    chicken.y = Math.max(34, Math.min(canvas.height - 34, chicken.y));
    if (chicken.iframes > 0) chicken.iframes--;
  }

  function shootChicken() {
    if (shootCooldown > 0) return;
    bullets.push({ x: chicken.x + 26, y: chicken.y - 4, w: 12, h: 7, speed: chickenRules.shotSpeed });
    shootCooldown = chickenRules.playerCooldown;
  }

  function drawBullets() {
    bullets.forEach(b => {
      px(b.x, b.y, 4, C.white);
      px(b.x + 4, b.y - 1, 4, C.cream);
      px(b.x + 8, b.y, 4, C.cream);
    });
  }

  function updateBullets() {
    for (let i = bullets.length - 1; i >= 0; i--) {
      bullets[i].x += bullets[i].speed;
      if (bullets[i].x > canvas.width + 30) bullets.splice(i, 1);
    }
  }

  function spawnEnemy() {
    let enemy;
    if (wave === 3 && !bossSpawned) {
      bossSpawned = true;
      enemy = {
        type: 'boss',
        hp: chickenRules.bossHp,
        maxHp: chickenRules.bossHp,
        sprite: bossSprite,
        color: C.red,
        scale: 8,
        x: canvas.width + 140,
        y: canvas.height * 0.5 - 70,
        vx: -1.2 * chickenRules.enemySpeed,
        vy: 0,
        shootRate: Math.max(8, 36 * chickenRules.bossFire),
        shootTimer: 50,
        hitbox: 74,
      };
      els.bossBar.style.display = 'block';
    } else if (wave === 3) {
      return;
    } else {
      const blue = wave === 2 && Math.random() < 0.45;
      const sprite = blue ? birdMed : birdSmall;
      const scale = 5;
      const size = spriteSize(sprite, scale);
      enemy = {
        type: blue ? 'blue' : 'green',
        hp: blue ? 3 : 1,
        maxHp: blue ? 3 : 1,
        sprite,
        color: blue ? C.blue : C.green,
        scale,
        x: canvas.width + 40,
        y: Math.random() * Math.max(40, canvas.height - size.h - 80) + 40,
        vx: -(2.1 + Math.random() * 1.4) * chickenRules.enemySpeed,
        vy: (Math.random() - 0.5) * 1.7 * chickenRules.enemySpeed,
        shootRate: (blue ? 105 : 155) * chickenRules.fire,
        shootTimer: 60 + Math.random() * 100,
        hitbox: blue ? 27 : 22,
      };
    }
    enemies.push(enemy);
  }

  function enemyCenter(enemy) {
    const size = spriteSize(enemy.sprite, enemy.scale);
    return { x: enemy.x + size.w / 2, y: enemy.y + size.h / 2, w: size.w, h: size.h };
  }

  function drawEnemies() {
    enemies.forEach(enemy => {
      const col = enemy.hp > enemy.maxHp * 0.45 ? enemy.color : C.dim;
      drawSprite(enemy.sprite, Math.floor(enemy.x), Math.floor(enemy.y), enemy.scale, {
        '#': col,
        O: enemy.type === 'boss' ? C.white : C.bg,
      });
      if (enemy.type === 'boss') els.bossFill.style.width = `${enemy.hp / enemy.maxHp * 100}%`;
    });
  }

  function fireEnemyShot(enemy) {
    const c = enemyCenter(enemy);
    const baseAngle = Math.atan2(chicken.y - c.y, chicken.x - c.x);
    const speed = (enemy.type === 'boss' ? 6.0 : 5.0) * (chickenDifficulty === 'hard' ? 1.42 : (chickenDifficulty === 'medium' ? 1.15 : 1));
    const count = enemy.type === 'boss' ? chickenRules.bossSpread : 1;
    const spread = 0.22;
    for (let i = 0; i < count; i++) {
      const a = baseAngle + (i - (count - 1) / 2) * spread;
      enemyShots.push({
        x: c.x,
        y: c.y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        r: enemy.type === 'boss' ? 7 : 5,
        damage: enemy.type === 'boss' ? (chickenDifficulty === 'easy' ? 1 : 2) : 1,
        color: enemy.type === 'boss' ? C.red : C.yellow,
      });
    }
  }

  function updateScoreHud() {
    els.score.textContent = combo > 1 ? `SCORE: ${score}  x${combo}` : `SCORE: ${score}`;
  }

  function updateHealthBar() {
    const pct = Math.max(0, chicken.hp / chicken.maxHp * 100);
    els.healthFill.style.width = `${pct}%`;
    els.healthFill.className = `game-health-bar-fill${pct <= 40 ? ' low' : ''}`;
  }

  function damageChicken(amount) {
    if (chicken.iframes > 0) return;
    chicken.hp -= amount;
    chicken.iframes = 40;
    hitTaken = true;
    combo = 1;
    comboTimer = 0;
    updateScoreHud();
    updateHealthBar();
    if (chicken.hp <= 0) gameOver();
  }

  function updateEnemies() {
    spawnTimer++;
    const rate = wave === 3 ? 9999 : Math.max(16, (wave === 2 ? 46 : 62) * chickenRules.spawn);
    if (spawnTimer >= rate) {
      spawnEnemy();
      spawnTimer = 0;
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const enemy = enemies[i];
      const size = spriteSize(enemy.sprite, enemy.scale);
      if (enemy.type === 'boss') {
        const stopX = canvas.width - size.w - 70;
        if (enemy.x > stopX) enemy.x += enemy.vx;
        else {
          enemy.x = stopX;
          enemy.y = Math.max(50, Math.min(canvas.height - size.h - 30, enemy.y + Math.sin(Date.now() / 190) * 3.1));
        }
      } else {
        enemy.x += enemy.vx;
        enemy.y += enemy.vy + (wave >= 2 ? Math.sin(Date.now() / 220 + enemy.x * 0.02) * 1.4 : 0);
        if (enemy.y < 20 || enemy.y > canvas.height - size.h - 20) enemy.vy *= -1;
      }

      if (enemy.x < -size.w - 50) {
        enemies.splice(i, 1);
        continue;
      }
      enemy.shootTimer--;
      if (enemy.x < canvas.width - 20 && enemy.x > 0 && enemy.shootTimer <= 0) {
        fireEnemyShot(enemy);
        enemy.shootTimer = enemy.shootRate + Math.random() * 45 * chickenRules.fire;
      }

      const c = enemyCenter(enemy);
      if (Math.hypot(c.x - chicken.x, c.y - chicken.y) < enemy.hitbox + chicken.radius && chicken.iframes <= 0) {
        damageChicken(enemy.type === 'boss' ? 2 : 1);
        if (enemy.type !== 'boss') {
          spawnParticles(c.x, c.y, enemy.color);
          enemies.splice(i, 1);
        }
      }
    }
  }

  function drawEnemyShots() {
    enemyShots.forEach(s => {
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function updateEnemyShots() {
    for (let i = enemyShots.length - 1; i >= 0; i--) {
      const s = enemyShots[i];
      s.x += s.vx;
      s.y += s.vy;
      if (s.x < -30 || s.x > canvas.width + 30 || s.y < -30 || s.y > canvas.height + 30) {
        enemyShots.splice(i, 1);
        continue;
      }
      if (Math.hypot(s.x - chicken.x, s.y - chicken.y) < s.r + chicken.radius) {
        enemyShots.splice(i, 1);
        damageChicken(s.damage);
      }
    }
  }

  function checkChickenCollisions() {
    for (let bi = bullets.length - 1; bi >= 0; bi--) {
      const b = bullets[bi];
      let hit = false;

      // Player bullets destroy incoming enemy shots too
      for (let si = enemyShots.length - 1; si >= 0; si--) {
        const s = enemyShots[si];
        if (Math.hypot(b.x + 6 - s.x, b.y + 3 - s.y) < s.r + 10) {
          spawnParticles(s.x, s.y, s.color);
          enemyShots.splice(si, 1);
          bullets.splice(bi, 1);
          score += 5 * combo;
          comboTimer = 180;
          updateScoreHud();
          hit = true;
          break;
        }
      }
      if (hit) continue;

      for (let ei = enemies.length - 1; ei >= 0; ei--) {
        const enemy = enemies[ei];
        const c = enemyCenter(enemy);
        if (Math.hypot(b.x - c.x, b.y - c.y) < enemy.hitbox + 8) {
          bullets.splice(bi, 1);
          enemy.hp--;
          if (enemy.hp <= 0) {
            if (enemy.type === 'boss' && chickenRules.hardLock) {
              enemy.hp = enemy.maxHp;
              score += 75 * combo;
              combo = Math.min(8, combo + 1);
              comboTimer = 180;
              updateScoreHud();
              els.level.textContent = 'BOSS: ∞';
              spawnParticles(c.x, c.y, enemy.color);
              break;
            }
            spawnParticles(c.x, c.y, enemy.color);
            enemies.splice(ei, 1);
            const basePts = enemy.type === 'boss' ? 500 : enemy.type === 'blue' ? 40 : 15 * wave;
            score += basePts * combo;
            combo = Math.min(8, combo + 1);
            comboTimer = 180;
            updateScoreHud();
            enemiesKilled++;
            if (enemy.type === 'boss') {
              score += chicken.hp * 60 + (hitTaken ? 0 : 300);
              updateScoreHud();
              gameWin();
              return;
            }
            if (wave < 3 && enemiesKilled >= chickenRules.waveKills[wave - 1]) {
              wave++;
              enemiesKilled = 0;
              els.level.textContent = wave === 3 ? 'BOSS' : `WAVE: ${wave}`;
              if (wave === 3) spawnEnemy();
            }
          }
          break;
        }
      }
    }
  }

  function spawnParticles(x, y, color) {
    for (let i = 0; i < 14; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 3.4 + 1;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 26 + Math.random() * 22,
        maxLife: 48,
        size: Math.random() * 4 + 2,
        color,
      });
    }
  }

  function drawParticles() {
    particles.forEach(p => {
      ctx.globalAlpha = p.life / p.maxLife;
      px(p.x, p.y, p.size, p.color);
    });
    ctx.globalAlpha = 1;
  }

  function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
      particles[i].x += particles[i].vx;
      particles[i].y += particles[i].vy;
      particles[i].life--;
      if (particles[i].life <= 0) particles.splice(i, 1);
    }
  }

  function leaderboardKey() {
    return (window.TabOS && window.TabOS.storage && window.TabOS.storage.keys.leaderboard) || 'chickenLeaderboard';
  }

  function getLeaderboard() {
    try {
      const parsed = JSON.parse(localStorage.getItem(leaderboardKey()) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveToLeaderboard(points) {
    const lb = getLeaderboard();
    lb.push({ score: points, date: new Date().toLocaleDateString() });
    lb.sort((a, b) => b.score - a.score);
    if (lb.length > 10) lb.length = 10;
    localStorage.setItem(leaderboardKey(), JSON.stringify(lb));
  }

  function renderLeaderboard(container, currentScore) {
    const lb = getLeaderboard();
    if (!lb.length) { container.innerHTML = ''; return; }
    container.innerHTML = '';
    const title = document.createElement('div');
    title.className = 'game-leaderboard-title';
    title.textContent = 'LEADERBOARD';
    container.appendChild(title);
    lb.forEach((entry, i) => {
      const row = document.createElement('div');
      row.className = `game-leaderboard-row${entry.score === currentScore ? ' current' : ''}`;
      row.textContent = `${i + 1}. ${Number(entry.score) || 0} - ${String(entry.date || '')}`;
      container.appendChild(row);
    });
  }

  function resetChickenGame() {
    chickenRules = CHICKEN_DIFFICULTY[chickenDifficulty] || CHICKEN_DIFFICULTY.medium;
    score = 0; combo = 1; comboTimer = 0; hitTaken = false; wave = 1;
    enemiesKilled = 0; bossSpawned = false; spawnTimer = 0; shootCooldown = 0; mouseDown = false;
    bullets = []; enemies = []; enemyShots = []; particles = [];
    els.score.textContent = 'SCORE: 0';
    els.level.textContent = `WAVE: 1 (${chickenDifficulty.toUpperCase()})`;
    els.bossBar.style.display = 'none';
    resize();
    initStars();
    initChicken();
    updateHealthBar();
  }

  function chickenLoop() {
    clearCanvas();
    drawStars();
    updateChicken();
    updateBullets();
    updateEnemies();
    updateEnemyShots();
    checkChickenCollisions();
    updateParticles();
    if (comboTimer > 0) {
      comboTimer--;
      if (comboTimer === 0 && combo > 1) { combo = 1; updateScoreHud(); }
    }
    if (shootCooldown > 0) shootCooldown--;
    if (runtime.keys[' '] || runtime.keys.Space || mouseDown) shootChicken();
    drawBullets();
    drawEnemies();
    drawEnemyShots();
    drawChicken();
    drawParticles();
    if (runtime.state === 'playing' && runtime.mode === 'chicken') {
      runtime.animId = requestAnimationFrame(chickenLoop);
    }
  }

  function playChicken() {
    runtime.state = 'playing';
    hideScreens();
    els.hud.style.display = 'flex';
    els.healthBar.style.display = 'block';
    resetChickenGame();
    runtime.animId = requestAnimationFrame(chickenLoop);
  }

  function gameOver() {
    runtime.state = 'over';
    cancelLoop();
    saveToLeaderboard(score);
    els.finalScore.textContent = `SCORE: ${score}`;
    renderLeaderboard(els.leaderboard, score);
    els.overScreen.style.display = 'flex';
    els.bossBar.style.display = 'none';
  }

  function gameWin() {
    runtime.state = 'win';
    cancelLoop();
    saveToLeaderboard(score);
    els.winScore.textContent = `SCORE: ${score}`;
    renderLeaderboard(els.winLeaderboard, score);
    els.winScreen.style.display = 'flex';
    els.bossBar.style.display = 'none';
  }

  G.register('chicken', {
    start(difficulty = 'medium') {
      chickenDifficulty = CHICKEN_DIFFICULTY[difficulty] ? difficulty : 'medium';
      chickenRules = CHICKEN_DIFFICULTY[chickenDifficulty];
      runtime.state = 'start';
      runtime.keys = {};
      mouseActive = false;
      cancelLoop();
      resize();
      initStars();
      setGameIntro('chicken');
      els.controls2.textContent = chickenDifficulty === 'hard'
        ? 'SURVIVAL'
        : `${chickenDifficulty.toUpperCase()} · 3 WAVES + BOSS`;
      els.overlay.style.display = 'flex';
      els.startScreen.style.display = 'flex';
      els.overScreen.style.display = 'none';
      els.winScreen.style.display = 'none';
      els.hud.style.display = 'none';
      els.healthBar.style.display = 'none';
      els.bossBar.style.display = 'none';
      clearCanvas();
      drawStars();
    },
    stop() { mouseActive = false; mouseDown = false; },
    onKeyDown(e) {
      if (e.key === ' ' && (runtime.state === 'start' || runtime.state === 'over' || runtime.state === 'win')) {
        playChicken();
      }
    },
    onMouseMove(e) {
      if (runtime.mode === 'chicken' && runtime.state === 'playing') {
        mouseX = e.clientX;
        mouseY = e.clientY;
        mouseActive = true;
        if (chicken) {
          chicken.x = Math.max(34, Math.min(canvas.width - 34, mouseX));
          chicken.y = Math.max(34, Math.min(canvas.height - 34, mouseY));
        }
      }
    },
    onMouseDown(e) {
      if (e.button === 0 && runtime.mode === 'chicken' && runtime.state === 'playing') {
        mouseDown = true;
        shootChicken();
      }
    },
    onMouseUp() { mouseDown = false; },
  });
})();
