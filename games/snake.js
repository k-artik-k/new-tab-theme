(function () {
  const G = window.TabOS.games;
  const { els, ctx, C, px, arcadeEnd } = G;
  let arcade = null;

  function placeSnakeFood() {
    let food;
    do {
      food = {
        x: Math.floor(Math.random() * arcade.gridW),
        y: Math.floor(Math.random() * arcade.gridH),
      };
    } while (arcade.snake.some(s => s.x === food.x && s.y === food.y));
    arcade.food = food;
  }

  G.register('snake', {
    setup() {
      arcade = {
        gridW: 28,
        gridH: 20,
        snake: [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }],
        dir: { x: 1, y: 0 },
        nextDir: { x: 1, y: 0 },
        food: { x: 18, y: 10 },
        lastMove: 0,
        speed: 105,
        score: 0,
      };
    },
    update(ts) {
      if (ts - arcade.lastMove < arcade.speed) return;
      arcade.lastMove = ts;
      arcade.dir = arcade.nextDir;
      const head = { x: arcade.snake[0].x + arcade.dir.x, y: arcade.snake[0].y + arcade.dir.y };
      if (head.x < 0 || head.x >= arcade.gridW || head.y < 0 || head.y >= arcade.gridH ||
        arcade.snake.some(s => s.x === head.x && s.y === head.y)) {
        arcadeEnd(false);
        return;
      }
      arcade.snake.unshift(head);
      if (head.x === arcade.food.x && head.y === arcade.food.y) {
        arcade.score += 10;
        els.score.textContent = `SCORE: ${arcade.score}`;
        placeSnakeFood();
      } else {
        arcade.snake.pop();
      }
    },
    draw() {
      const cell = Math.floor(Math.min(els.canvas.width / (arcade.gridW + 4), els.canvas.height / (arcade.gridH + 4)));
      const ox = Math.floor((els.canvas.width - arcade.gridW * cell) / 2);
      const oy = Math.floor((els.canvas.height - arcade.gridH * cell) / 2);
      ctx.strokeStyle = C.dark;
      ctx.strokeRect(ox - 2, oy - 2, arcade.gridW * cell + 4, arcade.gridH * cell + 4);
      arcade.snake.forEach((part, i) => {
        px(ox + part.x * cell + 1, oy + part.y * cell + 1, cell - 2, i === 0 ? C.cyan : C.green);
      });
      px(ox + arcade.food.x * cell + 2, oy + arcade.food.y * cell + 2, cell - 4, C.yellow);
    },
    onKeyDown(e) {
      if (!arcade || G.runtime.state !== 'arcade') return;
      const dir = arcade.dir;
      if ((e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') && dir.y !== 1) arcade.nextDir = { x: 0, y: -1 };
      if ((e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') && dir.y !== -1) arcade.nextDir = { x: 0, y: 1 };
      if ((e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') && dir.x !== 1) arcade.nextDir = { x: -1, y: 0 };
      if ((e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') && dir.x !== -1) arcade.nextDir = { x: 1, y: 0 };
    },
  });
})();
