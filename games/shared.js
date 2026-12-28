(function () {
  const root = window.TabOS = window.TabOS || {};
  const els = {
    overlay: document.getElementById('gameOverlay'),
    canvas: document.getElementById('gameCanvas'),
    score: document.getElementById('gameScore'),
    level: document.getElementById('gameLevel'),
    startScreen: document.getElementById('gameStartScreen'),
    overScreen: document.getElementById('gameOverScreen'),
    winScreen: document.getElementById('gameWinScreen'),
    finalScore: document.getElementById('finalScore'),
    winScore: document.getElementById('winScore'),
    hud: document.getElementById('gameHud'),
    healthBar: document.getElementById('healthBar'),
    healthFill: document.getElementById('healthFill'),
    bossBar: document.getElementById('bossBar'),
    bossFill: document.getElementById('bossFill'),
    leaderboard: document.getElementById('gameLeaderboard'),
    winLeaderboard: document.getElementById('winLeaderboard'),
    title: document.querySelector('.game-title'),
    subtitle: document.getElementById('gameSubtitle'),
    controls1: document.getElementById('gameControlsLine1'),
    controls2: document.getElementById('gameControlsLine2'),
  };
  const ctx = els.canvas.getContext('2d');

  const C = {
    bg: '#0a0e14',
    white: '#e8e8e8',
    cream: '#f5f0e0',
    green: '#7fd962',
    blue: '#59c2ff',
    red: '#f07178',
    yellow: '#e6b450',
    magenta: '#d2a6ff',
    cyan: '#95e6cb',
    dim: '#565b66',
    dark: '#1e2630',
  };

  const registry = {};
  const runtime = {
    animId: null,
    mode: 'chicken',
    state: 'idle',
    keys: {},
    activeGame: null,
    arcadeOver: false,
    arcadeWin: false,
  };

  function resize() {
    els.canvas.width = innerWidth;
    els.canvas.height = innerHeight;
  }

  function cancelLoop() {
    if (runtime.animId) cancelAnimationFrame(runtime.animId);
    runtime.animId = null;
  }

  function clearCanvas() {
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, els.canvas.width, els.canvas.height);
  }

  function px(x, y, size, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(x), Math.floor(y), size, size);
  }

  function drawText(text, x, y, size = 16, color = C.cyan, align = 'center') {
    ctx.fillStyle = color;
    ctx.font = `${size}px JetBrains Mono, monospace`;
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    ctx.textAlign = 'left';
  }

  function drawSprite(sprite, x, y, scale, colors) {
    sprite.forEach((row, ry) => {
      row.split('').forEach((ch, rx) => {
        if (colors[ch]) px(x + rx * scale, y + ry * scale, scale, colors[ch]);
      });
    });
  }

  function spriteSize(sprite, scale) {
    return { w: sprite[0].length * scale, h: sprite.length * scale };
  }

  function hideScreens() {
    els.startScreen.style.display = 'none';
    els.overScreen.style.display = 'none';
    els.winScreen.style.display = 'none';
  }

  function setGameIntro(gameMode) {
    const labels = {
      chicken: ['CHICKEN', 'DEFENDER', 'WASD / MOUSE / SPACE', 'easy | medium | hard'],
      snake: ['SNAKE', 'CLASSIC', 'WASD / ARROWS', ''],
      pacman: ['PACMAN', 'MAZE RUN', 'WASD / ARROWS', ''],
      tetris: ['TETRIS', 'STACK', 'ARROWS / UP / SPACE', ''],
    };
    const data = labels[gameMode] || labels.chicken;
    els.title.textContent = `\n${data[0]}\n`;
    els.subtitle.textContent = data[1];
    els.controls1.textContent = data[2];
    els.controls2.textContent = data[3];
  }

  function arcadeEnd(win = false) {
    runtime.state = 'arcade-over';
    runtime.arcadeOver = true;
    runtime.arcadeWin = win;
  }

  function arcadeLoop(ts) {
    const g = runtime.activeGame;
    if (!g) return;
    if (runtime.state === 'arcade') g.update(ts);
    clearCanvas();
    g.draw();
    if (runtime.state === 'arcade-over') {
      ctx.fillStyle = 'rgba(10,14,20,0.74)';
      ctx.fillRect(0, 0, els.canvas.width, els.canvas.height);
      drawText(runtime.arcadeWin ? 'YOU WIN' : 'GAME OVER', els.canvas.width / 2, els.canvas.height / 2 - 20, 30, runtime.arcadeWin ? C.green : C.red);
      drawText('press SPACE to restart, ESC to quit', els.canvas.width / 2, els.canvas.height / 2 + 22, 13, C.cyan);
    }
    if (runtime.state === 'arcade' || runtime.state === 'arcade-over') {
      runtime.animId = requestAnimationFrame(arcadeLoop);
    }
  }

  function startArcade(gameMode) {
    const g = registry[gameMode];
    if (!g) return;
    runtime.mode = gameMode;
    runtime.activeGame = g;
    runtime.state = 'arcade';
    runtime.arcadeOver = false;
    runtime.arcadeWin = false;
    runtime.keys = {};
    cancelLoop();
    resize();
    setGameIntro(gameMode);
    hideScreens();
    els.overlay.style.display = 'flex';
    els.hud.style.display = 'flex';
    els.healthBar.style.display = 'none';
    els.bossBar.style.display = 'none';
    els.score.textContent = 'SCORE: 0';
    els.level.textContent = gameMode.toUpperCase();
    g.setup();
    runtime.animId = requestAnimationFrame(arcadeLoop);
  }

  function exitGame() {
    if (runtime.activeGame && runtime.activeGame.stop) runtime.activeGame.stop();
    runtime.state = 'idle';
    cancelLoop();
    els.overlay.style.display = 'none';
    els.bossBar.style.display = 'none';
    els.healthBar.style.display = 'none';
    runtime.keys = {};
    const input = document.getElementById('cmdInput');
    if (input) input.focus();
  }

  function onKeyDown(e) {
    if (runtime.state === 'idle') return;
    e.preventDefault();
    runtime.keys[e.key] = true;
    if (e.key === 'Escape') return exitGame();
    if (runtime.state === 'arcade-over' && e.key === ' ') return startArcade(runtime.mode);
    if (runtime.activeGame && runtime.activeGame.onKeyDown) runtime.activeGame.onKeyDown(e);
  }

  function onKeyUp(e) {
    if (runtime.state === 'idle') return;
    runtime.keys[e.key] = false;
  }

  els.canvas.addEventListener('mousemove', e => {
    if (runtime.activeGame && runtime.activeGame.onMouseMove) runtime.activeGame.onMouseMove(e);
  });
  els.canvas.addEventListener('mousedown', e => {
    if (runtime.activeGame && runtime.activeGame.onMouseDown) runtime.activeGame.onMouseDown(e);
  });
  addEventListener('mouseup', () => {
    if (runtime.activeGame && runtime.activeGame.onMouseUp) runtime.activeGame.onMouseUp();
  });
  els.canvas.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);
  addEventListener('resize', () => { if (runtime.state !== 'idle') resize(); });

  function startGame(gameMode = 'chicken', option = 'medium') {
    const chosen = String(gameMode || 'chicken').toLowerCase();
    const g = registry[chosen];
    if (!g) return;
    if (g.start) {
      runtime.mode = chosen;
      runtime.activeGame = g;
      g.start(String(option || 'medium').toLowerCase());
    } else {
      startArcade(chosen);
    }
  }

  root.games = {
    els,
    ctx,
    C,
    runtime,
    resize,
    cancelLoop,
    clearCanvas,
    px,
    drawText,
    drawSprite,
    spriteSize,
    hideScreens,
    setGameIntro,
    arcadeEnd,
    register: (name, def) => { registry[name] = def; },
  };
  window.startGame = startGame;
  window.exitGame = exitGame;
})();
