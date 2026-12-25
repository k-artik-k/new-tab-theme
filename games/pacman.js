(function () {
  const G = window.TabOS.games;
  const { els, ctx, C, px, arcadeEnd } = G;
  let arcade = null;

  const PAC_MAP = [
    '############################',
    '#............##............#',
    '#.####.#####.##.#####.####.#',
    '#o####.#####.##.#####.####o#',
    '#.####.#####.##.#####.####.#',
    '#..........................#',
    '#.####.##.########.##.####.#',
    '#......##....##....##......#',
    '######.##### ## #####.######',
    '     #.##          ##.#     ',
    '######.## ###--### ##.######',
    '      .   #      #   .      ',
    '######.## ######## ##.######',
    '     #.##          ##.#     ',
    '######.## ######## ##.######',
    '#............##............#',
    '#.####.#####.##.#####.####.#',
    '#o..##................##..o#',
    '###.##.##.########.##.##.###',
    '#......##....##....##......#',
    '#.##########.##.##########.#',
    '#..........................#',
    '############################',
  ];

  function walkable(x, y) {
    const cols = arcade.map[0].length;
    const nx = (x + cols) % cols;
    return arcade.map[y] && arcade.map[y][nx] && arcade.map[y][nx] !== '#';
  }

  G.register('pacman', {
    setup() {
      const map = PAC_MAP.map(row => row.split(''));
      arcade = {
        map,
        player: { x: 14, y: 17, mouth: 0 },
        dir: { x: 1, y: 0 },
        want: { x: 1, y: 0 },
        ghosts: [
          { x: 13, y: 11, startX: 13, startY: 11, color: C.red, scatter: { x: 1, y: 1 } },
          { x: 14, y: 11, startX: 14, startY: 11, color: C.green, scatter: { x: 26, y: 1 } },
          { x: 13, y: 10, startX: 13, startY: 10, color: C.blue, scatter: { x: 1, y: 21 } },
          { x: 14, y: 10, startX: 14, startY: 10, color: C.magenta || '#d2a6ff', scatter: { x: 26, y: 21 } },
        ],
        lastMove: 0,
        lastGhost: 0,
        score: 0,
        pellets: map.flat().filter(ch => ch === '.' || ch === 'o').length,
        frightened: 0,
        tick: 0,
      };
    },
    update(ts) {
      if (ts - arcade.lastMove > 118) {
        arcade.lastMove = ts;
        arcade.tick++;
        arcade.player.mouth = (arcade.player.mouth + 1) % 8;
        const cols = arcade.map[0].length;
        if (walkable(arcade.player.x + arcade.want.x, arcade.player.y + arcade.want.y)) arcade.dir = arcade.want;
        const nx = (arcade.player.x + arcade.dir.x + cols) % cols;
        const ny = arcade.player.y + arcade.dir.y;
        if (walkable(nx, ny)) {
          arcade.player.x = nx;
          arcade.player.y = ny;
        }
        const tile = arcade.map[arcade.player.y][arcade.player.x];
        if (tile === '.' || tile === 'o') {
          arcade.map[arcade.player.y][arcade.player.x] = ' ';
          arcade.pellets--;
          arcade.score += tile === 'o' ? 50 : 10;
          if (tile === 'o') arcade.frightened = 70;
          els.score.textContent = `SCORE: ${arcade.score}`;
          if (arcade.pellets <= 0) arcadeEnd(true);
        }
        if (arcade.frightened > 0) arcade.frightened--;
      }
      if (ts - arcade.lastGhost > (arcade.frightened ? 245 : 185)) {
        arcade.lastGhost = ts;
        const cols = arcade.map[0].length;
        arcade.ghosts.forEach((g, idx) => {
          const choices = [[1, 0], [-1, 0], [0, 1], [0, -1]]
            .filter(([dx, dy]) => walkable(g.x + dx, g.y + dy))
            .sort((a, b) => {
              const target = arcade.frightened || arcade.tick % 48 < 12 ? g.scatter : arcade.player;
              const ax = (g.x + a[0] + cols) % cols;
              const bx = (g.x + b[0] + cols) % cols;
              const da = Math.abs(ax - target.x) + Math.abs(g.y + a[1] - target.y);
              const db = Math.abs(bx - target.x) + Math.abs(g.y + b[1] - target.y);
              return da - db;
            });
          const pick = arcade.frightened
            ? choices[choices.length - 1]
            : (Math.random() < 0.82 - idx * 0.08 ? choices[0] : choices[Math.floor(Math.random() * choices.length)]);
          if (pick) {
            g.x = (g.x + pick[0] + cols) % cols;
            g.y += pick[1];
          }
        });
      }
      arcade.ghosts.forEach(g => {
        if (g.x === arcade.player.x && g.y === arcade.player.y) {
          if (arcade.frightened) {
            arcade.score += 200;
            els.score.textContent = `SCORE: ${arcade.score}`;
            g.x = g.startX;
            g.y = g.startY;
          } else {
            arcadeEnd(false);
          }
        }
      });
    },
    draw() {
      const rows = arcade.map.length;
      const cols = arcade.map[0].length;
      const cell = Math.floor(Math.min(els.canvas.width / (cols + 4), els.canvas.height / (rows + 4)));
      const ox = Math.floor((els.canvas.width - cols * cell) / 2);
      const oy = Math.floor((els.canvas.height - rows * cell) / 2);
      arcade.map.forEach((row, y) => {
        row.forEach((ch, x) => {
          if (ch === '#') {
            ctx.fillStyle = C.blue;
            ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
            ctx.fillStyle = C.bg;
            ctx.fillRect(ox + x * cell + 3, oy + y * cell + 3, Math.max(1, cell - 6), Math.max(1, cell - 6));
          }
          if (ch === '.') px(ox + x * cell + cell * 0.44, oy + y * cell + cell * 0.44, Math.max(2, cell * 0.12), C.cream);
          if (ch === 'o') {
            ctx.fillStyle = C.cream;
            ctx.beginPath();
            ctx.arc(ox + x * cell + cell / 2, oy + y * cell + cell / 2, cell * 0.28, 0, Math.PI * 2);
            ctx.fill();
          }
        });
      });
      ctx.fillStyle = C.yellow;
      const px0 = ox + arcade.player.x * cell + cell / 2;
      const py0 = oy + arcade.player.y * cell + cell / 2;
      const mouth = arcade.player.mouth < 4 ? 0.22 : 0.06;
      ctx.save();
      ctx.translate(px0, py0);
      ctx.rotate(Math.atan2(arcade.dir.y, arcade.dir.x));
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, cell * 0.42, mouth * Math.PI, (2 - mouth) * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      arcade.ghosts.forEach(g => {
        ctx.fillStyle = arcade.frightened ? C.blue : g.color;
        ctx.fillRect(ox + g.x * cell + 2, oy + g.y * cell + 3, cell - 4, cell - 5);
        ctx.fillStyle = C.white;
        ctx.fillRect(ox + g.x * cell + cell * 0.28, oy + g.y * cell + cell * 0.32, 3, 3);
        ctx.fillRect(ox + g.x * cell + cell * 0.58, oy + g.y * cell + cell * 0.32, 3, 3);
      });
    },
    onKeyDown(e) {
      if (!arcade || G.runtime.state !== 'arcade') return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') arcade.want = { x: 0, y: -1 };
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') arcade.want = { x: 0, y: 1 };
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') arcade.want = { x: -1, y: 0 };
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') arcade.want = { x: 1, y: 0 };
    },
  });
})();
