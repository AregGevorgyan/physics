// Restricted N-body: massive cores attract each other and thousands of test stars (Toomre & Toomre).
const cfg = { stars: 6000, speed: 1, trail: 0.28 };
const Gm = 1, SOFT = 12;
let cores = [], stars = [], zoom = 1;
const { c, size } = Sim.canvas(s => { zoom = Math.min(s.w, s.h) / 900; clear(); });
const x = c.getContext('2d');
function clear() { x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#03040a'; x.fillRect(0, 0, c.width, c.height); }

const palettes = [['#8fc6ff', '#5f7dff', '#d8ecff'], ['#ffc27a', '#ff6f91', '#fff0d0'], ['#9dffcf', '#3fd0c9', '#eafff6']];
let made = 0;
function galaxy(px, py, vx, vy, mass, spin, count = cfg.stars) {
  const core = { x: px, y: py, vx, vy, m: mass };
  cores.push(core);
  const colors = palettes[made++ % palettes.length];
  const tilt = 0.55 + Math.random() * 0.45;
  const g = colors.map(color => ({ color, p: [] }));
  for (let i = 0; i < count; i++) {
    const r = 14 + Math.pow(Math.random(), 1.3) * 150 * Math.sqrt(mass / 4000);
    const a = Math.random() * 6.283;
    const v = Math.sqrt(Gm * mass * r * r / Math.pow(r * r + SOFT * SOFT, 1.5)) * spin;
    g[i % 3].p.push(px + r * Math.cos(a), py + r * Math.sin(a) * tilt,
      vx - v * Math.sin(a), vy + v * Math.cos(a) * tilt);
  }
  g.forEach(s => stars.push({ color: s.color, p: Float32Array.from(s.p) }));
  while (cores.length > 5) { cores.shift(); stars.splice(0, 3); }
}
function reset() {
  cores = []; stars = []; made = 0; clear();
  galaxy(-230, -90, 2.0, 0.1, 4500, 1);
  galaxy(230, 90, -2.0, -0.1, 3000, -1, Math.round(cfg.stars * 0.7));
}

function step(h) {
  for (const a of cores) for (const b of cores) {
    if (a === b) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy + 900;
    const f = Gm * b.m / (d2 * Math.sqrt(d2));
    a.vx += dx * f * h; a.vy += dy * f * h;
    // crude dynamical friction so overlapping galaxies eventually merge
    const drag = 0.012 * h * Math.exp(-d2 / 12000) * b.m / (a.m + b.m);
    a.vx += (b.vx - a.vx) * drag; a.vy += (b.vy - a.vy) * drag;
  }
  for (const a of cores) { a.x += a.vx * h; a.y += a.vy * h; }
  for (const { p } of stars) for (let i = 0; i < p.length; i += 4) {
    let ax = 0, ay = 0;
    for (const k of cores) {
      const dx = k.x - p[i], dy = k.y - p[i + 1], d2 = dx * dx + dy * dy + SOFT * SOFT;
      const f = Gm * k.m / (d2 * Math.sqrt(d2));
      ax += dx * f; ay += dy * f;
    }
    p[i + 2] += ax * h; p[i + 3] += ay * h;
    p[i] += p[i + 2] * h; p[i + 1] += p[i + 3] * h;
  }
}

let drag = null;
const world = p => [(p.x - size.w / 2) / zoom, (p.y - size.h / 2) / zoom];
const ptr = Sim.pointer(c, {
  down: p => drag = world(p),
  up: p => {
    const [ex, ey] = world(p);
    galaxy(drag[0], drag[1], (ex - drag[0]) / 50, (ey - drag[1]) / 50, 2500, Math.random() < 0.5 ? 1 : -1, Math.round(cfg.stars / 2));
    drag = null;
  },
});

reset();
Sim.loop(dt => {
  const h = dt * 60 * cfg.speed * 0.12;
  step(h); step(h);
  const k = size.dpr;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'source-over';
  x.fillStyle = `rgba(3,4,10,${cfg.trail})`;
  x.fillRect(0, 0, c.width, c.height);
  x.setTransform(k * zoom, 0, 0, k * zoom, c.width / 2, c.height / 2);
  x.globalCompositeOperation = 'lighter';
  const s = 1.3 / zoom;
  x.globalAlpha = 0.75;
  for (const { color, p } of stars) {
    x.fillStyle = color;
    for (let i = 0; i < p.length; i += 4) x.fillRect(p[i], p[i + 1], s, s);
  }
  x.globalAlpha = 1;
  for (const a of cores) {
    const g = x.createRadialGradient(a.x, a.y, 0, a.x, a.y, 34);
    g.addColorStop(0, 'rgba(255,245,220,.9)'); g.addColorStop(0.2, 'rgba(255,200,140,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(a.x - 34, a.y - 34, 68, 68);
  }
  if (drag && ptr.down) {
    x.strokeStyle = '#7cc4ff'; x.lineWidth = 2 / zoom;
    x.beginPath(); x.moveTo(...drag); x.lineTo(...world(ptr)); x.stroke();
  }
});

Sim.panel('Galaxy Collision', 'Two disc galaxies pass through each other, flinging out tidal tails.', [
  { type: 'range', label: 'Speed', min: 0.2, max: 3, step: 0.1, value: cfg.speed, on: v => cfg.speed = v },
  { type: 'range', label: 'Trail fade', min: 0.08, max: 1, step: 0.02, value: cfg.trail, on: v => cfg.trail = v },
  { type: 'range', label: 'Stars per galaxy', min: 1000, max: 12000, step: 500, value: cfg.stars, on: v => { cfg.stars = v; reset(); } },
  { label: 'Restart', on: reset },
], 'Drag to launch a new galaxy.');
