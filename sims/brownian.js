// A heavy grain kicked around by many invisible-scale molecules.
const cfg = { n: 1500, mass: 60, temp: 1, show: true };
const R = 28, r = 2;
let P = [], B, path = [], W = 1, H = 1;
const { c, size } = Sim.canvas(s => { W = s.w; H = s.h; reset(); });
const x = c.getContext('2d');

const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.283 * Math.random());
function reset() {
  B = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
  path = [[B.x, B.y]];
  P = [];
  while (P.length < cfg.n) {
    const p = { x: Math.random() * W, y: Math.random() * H, vx: gauss() * 120, vy: gauss() * 120 };
    if (Math.hypot(p.x - B.x, p.y - B.y) > R + r) P.push(p);
  }
}
function step(h) {
  const k = Math.sqrt(cfg.temp);
  B.x += B.vx * h; B.y += B.vy * h;
  if (B.x < R || B.x > W - R) { B.vx *= -1; B.x = Math.max(R, Math.min(W - R, B.x)); }
  if (B.y < R || B.y > H - R) { B.vy *= -1; B.y = Math.max(R, Math.min(H - R, B.y)); }
  for (const p of P) {
    p.x += p.vx * k * h; p.y += p.vy * k * h;
    if (p.x < 0 || p.x > W) { p.vx *= -1; p.x = Math.max(0, Math.min(W, p.x)); }
    if (p.y < 0 || p.y > H) { p.vy *= -1; p.y = Math.max(0, Math.min(H, p.y)); }
    const dx = p.x - B.x, dy = p.y - B.y, d2 = dx * dx + dy * dy;
    if (d2 >= (R + r) ** 2 || !d2) continue;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
    const vn = (p.vx * k - B.vx) * nx + (p.vy * k - B.vy) * ny;
    p.x = B.x + nx * (R + r); p.y = B.y + ny * (R + r);
    if (vn >= 0) continue;
    const j = 2 * vn * cfg.mass / (cfg.mass + 1);
    p.vx -= j * nx / k; p.vy -= j * ny / k;
    B.vx += j / cfg.mass * nx; B.vy += j / cfg.mass * ny;
  }
}

Sim.loop(dt => {
  for (let i = 0; i < 4; i++) step(dt / 4);
  const last = path[path.length - 1];
  if (Math.hypot(B.x - last[0], B.y - last[1]) > 1.5) path.push([B.x, B.y]);
  if (path.length > 6000) path.shift();
}, () => {
  x.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  if (cfg.show) { x.fillStyle = '#aaa'; for (const p of P) x.fillRect(p.x - 1.5, p.y - 1.5, 3, 3); }
  x.strokeStyle = '#000'; x.lineWidth = 1.2; x.beginPath();
  for (const q of path) x.lineTo(...q);
  x.stroke();
  x.fillStyle = '#000'; x.beginPath(); x.arc(B.x, B.y, R, 0, 7); x.fill();
});

Sim.panel('Brownian Motion', [
  { type: 'range', label: 'Molecules', min: 200, max: 4000, step: 100, value: cfg.n, on: v => { cfg.n = v; reset(); } },
  { type: 'range', label: 'Grain mass', min: 5, max: 300, step: 5, value: cfg.mass, on: v => cfg.mass = v },
  { type: 'range', label: 'Temperature', min: 0.1, max: 4, step: 0.1, value: cfg.temp, on: v => cfg.temp = v },
  { type: 'toggle', label: 'Molecules', value: true, on: v => cfg.show = v },
  { label: 'Reset', on: reset },
]);
