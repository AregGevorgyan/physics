// Elastic hard disks. Speeds relax to the 2D Maxwell-Boltzmann distribution.
const cfg = { n: 900, gravity: 0, wall: true };
const R = 3.5, BINS = 40, VMAX = 420;
let P = [], W = 1, H = 1;
const hist = new Float32Array(BINS);
const { c, size } = Sim.canvas(s => { W = s.w; H = s.h; reset(); });
const x = c.getContext('2d');

function reset() {
  cfg.wall = true; hist.fill(0);
  P = Array.from({ length: cfg.n }, (_, i) => {
    const hot = i < cfg.n / 2, a = Math.random() * 6.283, v = hot ? 200 : 40;
    return { x: (hot ? 0 : W / 2) + R + Math.random() * (W / 2 - 2 * R), y: R + Math.random() * (H - 2 * R), vx: v * Math.cos(a), vy: v * Math.sin(a) };
  });
}

const ptr = Sim.pointer(c);
function step(h) {
  for (const p of P) {
    p.vy += cfg.gravity * h;
    if (ptr.down) {
      const dx = p.x - ptr.x, dy = p.y - ptr.y, d = Math.hypot(dx, dy);
      if (d < 110 && d > 1) { const f = (ptr.shift || ptr.button === 2 ? -1 : 1) * 900 * (1 - d / 110) * h / d; p.vx += dx * f; p.vy += dy * f; }
    }
    const before = p.x;
    p.x += p.vx * h; p.y += p.vy * h;
    if (cfg.wall && (before - W / 2) * (p.x - W / 2) <= 0) { p.vx = -p.vx; p.x = before; }
    if (p.x < R) { p.x = R; p.vx = Math.abs(p.vx); } else if (p.x > W - R) { p.x = W - R; p.vx = -Math.abs(p.vx); }
    if (p.y < R) { p.y = R; p.vy = Math.abs(p.vy); } else if (p.y > H - R) { p.y = H - R; p.vy = -Math.abs(p.vy); }
  }
  const cell = R * 2, cols = Math.ceil(W / cell) + 1, grid = new Map();
  for (const p of P) {
    const i = p.x / cell | 0, j = p.y / cell | 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const bucket = grid.get((j + b) * cols + i + a);
      if (!bucket) continue;
      for (const q of bucket) {
        const dx = p.x - q.x, dy = p.y - q.y, d2 = dx * dx + dy * dy;
        if (d2 >= 4 * R * R || !d2) continue;
        if (cfg.wall && (p.x < W / 2) !== (q.x < W / 2)) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, push = (2 * R - d) / 2;
        p.x += nx * push; p.y += ny * push; q.x -= nx * push; q.y -= ny * push;
        const vn = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
        if (vn < 0) { p.vx -= vn * nx; p.vy -= vn * ny; q.vx += vn * nx; q.vy += vn * ny; }
      }
    }
    const key = j * cols + i;
    grid.has(key) ? grid.get(key).push(p) : grid.set(key, [p]);
  }
}

Sim.loop(dt => { for (let i = 0; i < 3; i++) step(dt / 3); }, () => {
  x.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
  x.fillStyle = 'rgba(5,6,13,.55)'; x.fillRect(0, 0, W, H);
  const now = new Float32Array(BINS);
  let v2 = 0;
  for (const p of P) {
    const s2 = p.vx * p.vx + p.vy * p.vy, s = Math.sqrt(s2);
    v2 += s2;
    now[Math.min(BINS - 1, s / VMAX * BINS | 0)]++;
    x.fillStyle = `hsl(${Math.max(0, 230 - s * 0.85)},95%,62%)`;
    x.beginPath(); x.arc(p.x, p.y, R, 0, 7); x.fill();
  }
  v2 /= P.length;
  if (cfg.wall) { x.fillStyle = '#d9c8a0'; x.fillRect(W / 2 - 1.5, 0, 3, H); }

  // speed histogram vs theory: f(v) = 2v/<v²> · exp(-v²/<v²>)
  const bw = Math.min(360, W - 28), bh = 150, bx = W - bw - 14, by = H - bh - 14, dv = VMAX / BINS;
  x.fillStyle = 'rgba(14,17,34,.88)'; x.fillRect(bx, by, bw, bh);
  const theory = v => 2 * v / v2 * Math.exp(-v * v / v2) * dv * P.length;
  const top = theory(Math.sqrt(v2 / 2)) * 1.6;
  const Y = n => by + bh - 6 - Math.min(1, n / top) * (bh - 30);
  for (let i = 0; i < BINS; i++) {
    hist[i] += (now[i] - hist[i]) * 0.08;
    x.fillStyle = `hsl(${Math.max(0, 230 - (i + 0.5) * dv * 0.85)},85%,58%)`;
    x.fillRect(bx + 6 + i * (bw - 12) / BINS, Y(hist[i]), (bw - 12) / BINS - 1, by + bh - 6 - Y(hist[i]));
  }
  x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath();
  for (let i = 0; i <= BINS; i++) x.lineTo(bx + 6 + i * (bw - 12) / BINS, Y(theory(i * dv)));
  x.stroke();
  x.fillStyle = '#e8ebff'; x.font = '12px system-ui';
  x.fillText('Speed distribution · white = Maxwell–Boltzmann', bx + 8, by + 16);
});

Sim.panel('Gas & Entropy', 'Hot gas on the left, cold on the right. Remove the wall and watch them thermalise.', [
  { type: 'range', label: 'Particles', min: 100, max: 2000, step: 100, value: cfg.n, on: v => { cfg.n = v; reset(); } },
  { type: 'range', label: 'Gravity', min: 0, max: 400, step: 10, value: 0, on: v => cfg.gravity = v },
  { label: 'Remove wall', on: () => cfg.wall = false },
  { label: 'Reset', on: reset },
], 'Hold to push particles, shift-hold to attract.');
