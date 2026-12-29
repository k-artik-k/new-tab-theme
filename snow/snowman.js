(function () {
  const root = window.TabOS = window.TabOS || {};
  const pal = root.snowConfig.palette;

  function traceOrganicBall(ctx, b) {
    const profile = b.shape;
    if (!profile || profile.length < 6) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.closePath();
      return;
    }
    const n = profile.length;
    const step = (Math.PI * 2) / n;
    const rot = b.spin || 0;
    const sx = (b.squashX || 1) * (b.aspectX || 1);
    const sy = (b.squashY || 1) * (b.aspectY || 1);

    ctx.beginPath();
    let prevX = 0;
    let prevY = 0;
    let firstX = 0;
    let firstY = 0;
    for (let i = 0; i <= n; i++) {
      const idx = i % n;
      const a = idx * step + rot;
      const rad = b.r * profile[idx];
      const px = b.x + Math.cos(a) * rad * sx;
      const py = b.y + Math.sin(a) * rad * sy;
      if (i === 0) {
        firstX = px;
        firstY = py;
        prevX = px;
        prevY = py;
      } else {
        const mx = (prevX + px) * 0.5;
        const my = (prevY + py) * 0.5;
        if (i === 1) ctx.moveTo(mx, my);
        else ctx.quadraticCurveTo(prevX, prevY, mx, my);
        prevX = px;
        prevY = py;
      }
    }
    const endX = (prevX + firstX) * 0.5;
    const endY = (prevY + firstY) * 0.5;
    ctx.quadraticCurveTo(firstX, firstY, endX, endY);
    ctx.closePath();
  }

  function drawBall(ctx, b) {
    ctx.save();
    traceOrganicBall(ctx, b);
    ctx.fillStyle = pal.snow;
    ctx.fill();
    // Hairline dark occlusion rim: invisible on midnight bg, keeps white balls legible on white snowbanks
    ctx.strokeStyle = 'rgba(10,14,20,0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  function drawTwigArms(ctx, b) {
    ctx.save();
    ctx.translate(b.x, b.y - b.r * 0.34);
    ctx.strokeStyle = pal.coal;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.5, b.r * 0.082);

    for (const side of [-1, 1]) {
      const sx = side * b.r * 0.84;
      const ex = side * b.r * 1.44;
      const ey = -b.r * 0.34;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(ex, ey);
      ctx.moveTo(side * b.r * 1.24, -b.r * 0.22);
      ctx.lineTo(side * b.r * 1.38, -b.r * 0.52);
      ctx.moveTo(side * b.r * 1.28, -b.r * 0.24);
      ctx.lineTo(side * b.r * 1.56, -b.r * 0.2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawScarf(ctx, head, torso) {
    const neckY = head.y + head.r * 0.72;
    const bandW = head.r * 1.72;
    const bandH = Math.max(5.5, head.r * 0.42);
    const xL = torso.x - bandW * 0.5;
    const xR = torso.x + bandW * 0.5;

    ctx.save();
    ctx.fillStyle = pal.carrot;
    const tailX = torso.x + bandW * 0.22;
    const tailW = Math.max(6.5, head.r * 0.52);
    const tailLen = Math.max(13, head.r * 0.96);
    ctx.beginPath();
    ctx.moveTo(tailX - tailW * 0.5, neckY + 1);
    ctx.lineTo(tailX + tailW * 0.48, neckY + 1);
    ctx.quadraticCurveTo(tailX + tailW * 0.72, neckY + tailLen * 0.6, tailX + tailW * 0.55, neckY + tailLen);
    ctx.quadraticCurveTo(tailX + tailW * 0.1, neckY + tailLen + 2.5, tailX - tailW * 0.32, neckY + tailLen - 1);
    ctx.quadraticCurveTo(tailX - tailW * 0.4, neckY + tailLen * 0.5, tailX - tailW * 0.5, neckY + 1);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(xL, neckY - bandH * 0.2);
    ctx.quadraticCurveTo(torso.x, neckY + bandH * 0.52, xR, neckY - bandH * 0.2);
    ctx.quadraticCurveTo(xR + 2.5, neckY + bandH * 0.45, xR, neckY + bandH * 0.85);
    ctx.quadraticCurveTo(torso.x, neckY + bandH * 1.48, xL, neckY + bandH * 0.85);
    ctx.quadraticCurveTo(xL - 2.5, neckY + bandH * 0.45, xL, neckY - bandH * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawFace3D(ctx, head, lookX, lookY) {
    const eyeOffsetX = lookX * head.r * 0.22;
    const eyeOffsetY = lookY * head.r * 0.14;
    const eyeY = head.y - head.r * 0.26 + eyeOffsetY;
    const eyeGap = head.r * 0.34;
    const eyeR = Math.max(1.3, head.r * 0.088);

    ctx.fillStyle = pal.coal;
    ctx.beginPath();
    ctx.arc(head.x - eyeGap + eyeOffsetX, eyeY, eyeR, 0, Math.PI * 2);
    ctx.arc(head.x + eyeGap + eyeOffsetX, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fill();

    const baseX = head.x + lookX * head.r * 0.24;
    const baseY = head.y - head.r * 0.04 + lookY * head.r * 0.16;
    const noseBaseR = Math.max(1.6, head.r * 0.115);
    const extendX = lookX * head.r * 0.56;
    const extendY = lookY * head.r * 0.18 + 0.6;
    const tipX = baseX + extendX;
    const tipY = baseY + extendY;
    const noseLen = Math.hypot(extendX, extendY);

    ctx.fillStyle = pal.carrot;
    if (noseLen < 2.2) {
      ctx.beginPath();
      ctx.ellipse(baseX, baseY + 0.4, noseBaseR * 0.9, noseBaseR * 1.15, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const perpX = -(extendY / noseLen) * noseBaseR;
      const perpY = (extendX / noseLen) * noseBaseR;
      ctx.beginPath();
      ctx.moveTo(baseX + perpX, baseY + perpY);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(baseX - perpX, baseY - perpY);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(baseX, baseY, noseBaseR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawAll(ctx, balls, findById, lookX, lookY) {
    const order = { base: 1, mid: 2, head: 3 };
    const sorted = balls.slice().sort((a, b) => (order[a.role] || 0) - (order[b.role] || 0));

    for (const b of sorted) {
      if ((b.tierCount === 2 && b.role === 'base') || (b.tierCount === 3 && b.role === 'mid')) {
        drawTwigArms(ctx, b);
      }
      if (b.stackParent) {
        const p = findById(b.stackParent);
        if (p) {
          ctx.save();
          traceOrganicBall(ctx, p);
          ctx.clip();
          ctx.fillStyle = 'rgba(0,0,0,0.06)';
          const shadowBall = { x: b.x, y: b.y + 1.5, r: b.r * 1.02, shape: b.shape, aspectX: b.aspectX, aspectY: b.aspectY, spin: b.spin, squashX: b.squashX, squashY: b.squashY };
          traceOrganicBall(ctx, shadowBall);
          ctx.fill();
          ctx.restore();
        }
      }
      drawBall(ctx, b);
      if (b.role === 'head') {
        if (b.tierCount === 3 && b.stackParent) {
          const torso = findById(b.stackParent);
          if (torso) drawScarf(ctx, b, torso);
        }
        drawFace3D(ctx, b, lookX, lookY);
      }
    }
  }

  root.snowmanDraw = { drawAll };
})();
