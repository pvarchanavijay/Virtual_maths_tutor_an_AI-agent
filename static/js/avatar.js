// Animates the single picture of Emma by bending a triangle mesh.
const Emma = (() => {
  const canvas = document.getElementById("emmaCanvas"), ctx = canvas.getContext("2d");
  const W = 560, H = 543, N = 24, img = new Image();
  const state = { talking: false, writing: false, level: () => 0 };
  let arm = 0, mouth = 0;
  canvas.width = W; canvas.height = H;
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const turn = (x, y, cx, cy, a) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a),
                                     cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)];
  function warp(u, v, pose) {
    let x = u * W, y = v * H;
    const head = (1 - smooth(.46, .62, v)) * (1 - smooth(.66, .76, u));
    [x, y] = turn(x, y, .39 * W, .5 * H, pose.head * head);
    const hand = smooth(.69, .8, u) * smooth(.5, .62, v);
    [x, y] = turn(x, y, .76 * W, .93 * H, pose.arm * hand);
    y += pose.breath * (1 - smooth(.55, 1, v));
    return [x, y];
  }
  function triangle(s, d) {
    const cx = (d[0][0] + d[1][0] + d[2][0]) / 3, cy = (d[0][1] + d[1][1] + d[2][1]) / 3;
    ctx.save();
    ctx.beginPath();
    d.forEach(([x, y]) => { const r = Math.hypot(x - cx, y - cy) || 1; ctx.lineTo(x + (x - cx) / r * .7, y + (y - cy) / r * .7); });
    ctx.clip();
    const [[x0, y0], [x1, y1], [x2, y2]] = s, det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    const solve = (a, b, c) => {
      const p = ((b - a) * (y2 - y0) - (c - a) * (y1 - y0)) / det, q = ((c - a) * (x1 - x0) - (b - a) * (x2 - x0)) / det;
      return [p, q, a - p * x0 - q * y0];
    };
    const X = solve(d[0][0], d[1][0], d[2][0]), Y = solve(d[0][1], d[1][1], d[2][1]);
    ctx.transform(X[0], Y[0], X[1], Y[1], X[2], Y[2]);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }
  function ellipse(x, y, rx, ry, colour) {
    ctx.fillStyle = colour; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, .15, 0, 7); ctx.fill();
  }
  function frame(now) {
    const t = now / 1000;
    arm += ((state.writing ? -.16 + Math.sin(t * 9) * .045 : state.talking ? Math.sin(t * 2.3) * .07 - .03 : 0) - arm) * .12;
    mouth += ((state.talking ? state.level() : 0) - mouth) * .45;
    const pose = { arm, breath: Math.sin(t * 1.7) * 2.2,
      head: Math.sin(t * .8) * .012 + (state.talking ? Math.sin(t * 2.9) * .018 : 0) + (state.writing ? .035 : 0) };
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [a / N, b / N]);
      for (const tri of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]])
        triangle(tri.map(([u, v]) => [u * img.width, v * img.height]), tri.map(([u, v]) => warp(u, v, pose)));
    }
    if (mouth > .08) { // open mouth, moving with the voice
      const [x, y] = warp(.399, .402, pose);
      ellipse(x, y, W * .028, H * .016 * mouth, "#5b2028");
      ellipse(x, y - H * .009 * mouth, W * .022, H * .004, "#fff4ee");
    }
    if (t % 4 < .14) for (const [u, v] of [[.364, .279], [.483, .3]]) { // blink
      const [x, y] = warp(u, v, pose);
      ellipse(x, y, W * .034, H * .026, "#eebaa0");
      ellipse(x, y + H * .012, W * .033, H * .004, "#3b2018");
    }
    requestAnimationFrame(frame);
  }
  img.onload = () => requestAnimationFrame(frame);
  img.src = canvas.dataset.src;
  return state;
})();
