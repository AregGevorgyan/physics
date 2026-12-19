// Verlet particles + distance constraints; links snap when overstretched.
const cfg = { gravity: 900, wind: 250, tear: 3, cut: false };
let pts = [], links = [], rest = 10;
const { c, size } = Sim.canvas(() => reset());
const x = c.getContext('2d');

function reset() {
  const cols = size.w < 640 ? 34 : 62, rows = 38;
  rest = Math.min(size.w * 0.8 / (cols - 1), size.h * 0.68 / (rows - 1));
  const x0 = (size.w - rest * (cols - 1)) / 2, y0 = size.h * 0.09;
  pts = []; links = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const px = x0 + i * rest, py = y0 + j * rest;
    const pin = j === 0 && (i % 6 === 0 || i === cols - 1);
    const p = { x: px, y: py, px, py, pin };
    if (i) links.push([pts[pts.length - 1], p]);
    if (j) links.push([pts[pts.length - cols], p]);
    pts.push(p);
  }
}

let held = null;
const nearest = p => {
  let best = null, d = 900;
  for (const q of pts) {
    const e = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
    if (e < d) { d = e; best = q; }
  }
  return best;
};
const cutting = p => cfg.cut || p.shift || p.button === 2;
const ptr = Sim.pointer(c, {
  down: p => { held = cutting(p) ? null : nearest(p); },
  up: () => held = null,
});

function step(h, t) {
  for (const p of pts) {
    if (p.pin || p === held) continue;
    const gust = cfg.wind * (0.6 + 0.6 * Math.sin(t * 1.3 + p.y * 0.012) * Math.sin(t * 0.7 + p.x * 0.008));
    const vx = (p.x - p.px) * 0.995, vy = (p.y - p.py) * 0.995;
    p.px = p.x; p.py = p.y;
    p.x += vx + gust * h * h; p.y += vy + cfg.gravity * h * h;
  }
  if (held) { held.x = held.px = ptr.x; held.y = held.py = ptr.y; }
  for (let k = 0; k < 5; k++) {
    for (let n = links.length - 1; n >= 0; n--) {
      const [a, b] = links[n];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d <= rest) continue; // cloth resists stretch only
      if (d > rest * cfg.tear && k === 0) { links.splice(n, 1); continue; }
      const wa = a.pin || a === held ? 0 : 1, wb = b.pin || b === held ? 0 : 1;
      if (!(wa + wb)) continue;
      const s = (d - rest) / d / (wa + wb);
      a.x += dx * s * wa; a.y += dy * s * wa;
      b.x -= dx * s * wb; b.y -= dy * s * wb;
    }
  }
}

let t = 0;
Sim.loop(dt => {
  if (ptr.down && cutting(ptr))
    links = links.filter(([a, b]) => Math.hypot((a.x + b.x) / 2 - ptr.x, (a.y + b.y) / 2 - ptr.y) > 12);
  for (let i = 0; i < 2; i++) step(dt / 2, t += dt / 2);
}, () => {
  x.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
  x.fillStyle = '#05060d'; x.fillRect(0, 0, size.w, size.h);
  const paths = Array.from({ length: 12 }, () => new Path2D());
  for (const [a, b] of links) {
    const strain = Math.hypot(b.x - a.x, b.y - a.y) / rest - 1;
    const p = paths[Math.max(0, Math.min(11, strain * 30 | 0))];
    p.moveTo(a.x, a.y); p.lineTo(b.x, b.y);
  }
  x.lineWidth = 1.2;
  paths.forEach((p, i) => { x.strokeStyle = `hsl(${(215 + i * 14) % 360},90%,${62 + i}%)`; x.stroke(p); });
  x.fillStyle = '#ffd27a';
  for (const p of pts) if (p.pin) { x.beginPath(); x.arc(p.x, p.y, 3.5, 0, 7); x.fill(); }
});

Sim.panel('Tearable Cloth', 'Verlet integration with breakable springs. Colour shows strain.', [
  { type: 'range', label: 'Gravity', min: 0, max: 2500, step: 50, value: cfg.gravity, on: v => cfg.gravity = v },
  { type: 'range', label: 'Wind', min: -1500, max: 1500, step: 50, value: cfg.wind, on: v => cfg.wind = v },
  { type: 'range', label: 'Tear threshold', min: 1.4, max: 8, step: 0.2, value: cfg.tear, on: v => cfg.tear = v },
  { label: 'Scissors: off', on: b => { cfg.cut = !cfg.cut; b.textContent = 'Scissors: ' + (cfg.cut ? 'on' : 'off'); } },
  { label: 'New cloth', on: reset },
], 'Drag to pull. Shift-drag or right-drag to cut.');
