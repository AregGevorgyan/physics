// Diffusion-limited aggregation: Brownian particles stick where they first touch.
const cfg = { stick: 1, speed: 25 };
const CELL = 2;
let W, H, grid, radius, count, done;
const { c, size } = Sim.canvas(() => reset());
const x = c.getContext('2d');

function reset() {
  W = Math.ceil(size.w / CELL); H = Math.ceil(size.h / CELL);
  grid = new Uint8Array(W * H);
  radius = 1; count = 0; done = false;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  stick(W >> 1, H >> 1);
}
function stick(i, j) {
  grid[j * W + i] = 1; count++;
  radius = Math.max(radius, Math.hypot(i - (W >> 1), j - (H >> 1)));
  const k = size.dpr * CELL;
  const shade = Math.round(150 * Math.min(1, radius / (Math.min(W, H) / 2)));
  x.fillStyle = `rgb(${shade},${shade},${shade})`;
  x.fillRect(i * k, j * k, Math.ceil(k), Math.ceil(k));
}
const touching = (i, j) => grid[j * W + i - 1] || grid[j * W + i + 1] || grid[(j - 1) * W + i] || grid[(j + 1) * W + i];

function walker() {
  const cx = W >> 1, cy = H >> 1, launch = radius + 4;
  let a = Math.random() * 6.283;
  let i = Math.round(cx + launch * Math.cos(a)), j = Math.round(cy + launch * Math.sin(a));
  for (let n = 0; n < 20000; n++) {
    const d = Math.hypot(i - cx, j - cy);
    if (d > launch * 2 + 20) return;
    if (d > launch + 4) {
      // far from the cluster: jump straight across the empty space
      a = Math.random() * 6.283;
      i += Math.round((d - launch) * Math.cos(a)); j += Math.round((d - launch) * Math.sin(a));
      continue;
    }
    if (i > 0 && j > 0 && i < W - 1 && j < H - 1) {
      if (!grid[j * W + i] && touching(i, j) && Math.random() < cfg.stick) return stick(i, j);
    }
    const r = Math.random() * 4 | 0;
    const ni = i + (r === 0) - (r === 1), nj = j + (r === 2) - (r === 3);
    if (!grid[nj * W + ni]) { i = ni; j = nj; }
  }
}

Sim.loop(() => {
  const end = performance.now() + 12;
  for (let n = 0; n < cfg.speed && !done && performance.now() < end; n++) {
    walker();
    done = radius > Math.min(W, H) / 2 - 8;
  }
});
Sim.pointer(c, { down: p => { const i = p.x / CELL | 0, j = p.y / CELL | 0; if (i > 0 && j > 0 && i < W - 1 && j < H - 1) stick(i, j); } });

Sim.panel('Aggregation', [
  { type: 'range', label: 'Stickiness', min: 0.02, max: 1, step: 0.02, value: cfg.stick, on: v => cfg.stick = v },
  { type: 'range', label: 'Speed', min: 1, max: 100, value: cfg.speed, on: v => cfg.speed = v },
  { label: 'Reset', on: reset },
]);
