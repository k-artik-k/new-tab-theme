(function () {
  const G = window.TabOS.games;
  const { els, ctx, C, px, arcadeEnd } = G;
  let arcade = null;

  const TETRIS_SHAPES = [
    [[1, 1, 1, 1]],
    [[1, 1], [1, 1]],
    [[0, 1, 0], [1, 1, 1]],
    [[1, 0, 0], [1, 1, 1]],
    [[0, 0, 1], [1, 1, 1]],
    [[1, 1, 0], [0, 1, 1]],
    [[0, 1, 1], [1, 1, 0]],
  ];

  function cloneShape(shape) {
    return shape.map(row => row.slice());
  }

  function rotateShape(shape) {
    const out = [];
    for (let x = 0; x < shape[0].length; x++) {
      out[x] = [];
      for (let y = shape.length - 1; y >= 0; y--) out[x].push(shape[y][x]);
    }
    return out;
  }

  function collides(px0, py0, shape) {
    for (let y = 0; y < shape.length; y++) {
      for (let x = 0; x < shape[y].length; x++) {
        if (!shape[y][x]) continue;
        const bx = px0 + x;
        const by = py0 + y;
        if (bx < 0 || bx >= 10 || by >= 20) return true;
        if (by >= 0 && arcade.board[by][bx]) return true;
      }
    }
    return false;
  }

  function spawnPiece() {
    arcade.piece = cloneShape(TETRIS_SHAPES[Math.floor(Math.random() * TETRIS_SHAPES.length)]);
    arcade.x = 3;
    arcade.y = 0;
    if (collides(arcade.x, arcade.y, arcade.piece)) arcadeEnd(false);
  }

  function move(dx, dy) {
    if (!collides(arcade.x + dx, arcade.y + dy, arcade.piece)) {
      arcade.x += dx;
      arcade.y += dy;
      return true;
    }
    return false;
  }

  function mergePiece() {
    arcade.piece.forEach((row, y) => {
      row.forEach((v, x) => {
        if (v && arcade.y + y >= 0) arcade.board[arcade.y + y][arcade.x + x] = 1;
      });
    });
    let lines = 0;
    arcade.board = arcade.board.filter(row => {
      if (row.every(Boolean)) { lines++; return false; }
      return true;
    });
    while (arcade.board.length < 20) arcade.board.unshift(Array(10).fill(0));
    if (lines) {
      arcade.score += lines * lines * 100;
      els.score.textContent = `SCORE: ${arcade.score}`;
    }
    spawnPiece();
  }

  G.register('tetris', {
    setup() {
      arcade = {
        board: Array.from({ length: 20 }, () => Array(10).fill(0)),
        piece: null,
        x: 3,
        y: 0,
        dropAt: 0,
        dropMs: 620,
        score: 0,
      };
      spawnPiece();
    },
    update(ts) {
      if (ts < arcade.dropAt) return;
      arcade.dropAt = ts + arcade.dropMs;
      if (!move(0, 1)) mergePiece();
    },
    draw() {
      const cell = Math.floor(Math.min(els.canvas.width / 18, els.canvas.height / 24));
      const ox = Math.floor((els.canvas.width - 10 * cell) / 2);
      const oy = Math.floor((els.canvas.height - 20 * cell) / 2);
      ctx.strokeStyle = C.dark;
      ctx.strokeRect(ox - 2, oy - 2, 10 * cell + 4, 20 * cell + 4);
      arcade.board.forEach((row, y) => {
        row.forEach((v, x) => { if (v) px(ox + x * cell + 1, oy + y * cell + 1, cell - 2, C.blue); });
      });
      arcade.piece.forEach((row, y) => {
        row.forEach((v, x) => { if (v) px(ox + (arcade.x + x) * cell + 1, oy + (arcade.y + y) * cell + 1, cell - 2, C.cyan); });
      });
    },
    onKeyDown(e) {
      if (!arcade || G.runtime.state !== 'arcade') return;
      if (e.key === 'ArrowLeft') move(-1, 0);
      if (e.key === 'ArrowRight') move(1, 0);
      if (e.key === 'ArrowDown') move(0, 1);
      if (e.key === 'ArrowUp') {
        const rotated = rotateShape(arcade.piece);
        if (!collides(arcade.x, arcade.y, rotated)) arcade.piece = rotated;
      }
      if (e.key === ' ') {
        while (move(0, 1)) {}
        mergePiece();
      }
    },
  });
})();
