// Site and bond percolation: the largest cluster (black) takes over near the critical probability.
const cfg = { p: 0.593, bond: false, sweep: false };
const PC = { site: 0.5927, bond: 0.5 };
let W, H, cell, ox, oy, site, right, down, parent, sizes, curve = [], api;
const { c, size } = Sim.canvas(() => reset());
const x = c.getContext('2d');

function reset() {
  cell = cfg.bond ? 7 : 5;
  W = Math.floor(size.w / cell); H = Math.floor(size.h / cell);
  ox = (size.w - W * cell) / 2; oy = (size.h - H * cell) / 2;
  const rand = () => Float32Array.from({ length: W * H }, Math.random);
  site = rand(); right = rand(); down = rand();
  parent = new Int32Array(W * H); sizes = new Int32Array(W * H);
  curve = Array.from({ length: 101 }, (_, i) => cluster(i / 100).frac);
  draw();
}
const find = i => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
function union(a, b) {
  a = find(a); b = find(b);
  if (a === b) return;
  if (sizes[a] < sizes[b]) [a, b] = [b, a];
  parent[b] = a; sizes[a] += sizes[b];
}
const open = (i, p) => cfg.bond || site[i] < p;
function cluster(p) {
  for (let i = 0; i < W * H; i++) { parent[i] = i; sizes[i] = 1; }
  for (let i = 0; i < W * H; i++) {
    if (!open(i, p)) continue;
    if (i % W < W - 1 && open(i + 1, p) && (!cfg.bond || right[i] < p)) union(i, i + 1);
    if (i + W < W * H && open(i + W, p) && (!cfg.bond || down[i] < p)) union(i, i + W);
  }
  let big = -1, best = 0;
  for (let i = 0; i < W * H; i++) if (open(i, p) && parent[i] === i && sizes[i] > best) { best = sizes[i]; big = i; }
  return { big, frac: best / (W * H) };
}

function draw() {
  const p = cfg.p, { big } = cluster(p);
  x.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
  x.fillStyle = '#fff'; x.fillRect(0, 0, size.w, size.h);
  const others = new Path2D(), main = new Path2D();
  for (let i = 0; i < W * H; i++) {
    if (!open(i, p)) continue;
    const root = find(i), path = root === big ? main : others;
    const px = ox + (i % W) * cell, py = oy + (i / W | 0) * cell;
    if (cfg.bond) {
      const mx = px + cell / 2, my = py + cell / 2;
      if (i % W < W - 1 && right[i] < p) { path.moveTo(mx, my); path.lineTo(mx + cell, my); }
      if (i + W < W * H && down[i] < p) { path.moveTo(mx, my); path.lineTo(mx, my + cell); }
    } else path.rect(px, py, cell, cell);
  }
  if (cfg.bond) {
    x.lineWidth = 1.5; x.lineCap = 'square';
    x.strokeStyle = '#c8c8c8'; x.stroke(others);
    x.strokeStyle = '#000'; x.stroke(main);
  } else {
    x.fillStyle = '#d4d4d4'; x.fill(others);
    x.fillStyle = '#000'; x.fill(main);
  }
  // largest cluster fraction against p, with the critical point dashed
  const bw = Math.min(260, size.w - 32), bh = 140, bx = size.w - bw - 16, by = size.h - bh - 16;
  x.fillStyle = 'rgba(255,255,255,.95)'; x.fillRect(bx, by, bw, bh);
  x.lineWidth = 1; x.strokeStyle = '#e6e6e6'; x.strokeRect(bx, by, bw, bh);
  const X = v => bx + 8 + v * (bw - 16), Y = v => by + bh - 8 - v * (bh - 30);
  const pc = PC[cfg.bond ? 'bond' : 'site'];
  x.setLineDash([3, 3]); x.strokeStyle = '#999'; x.beginPath(); x.moveTo(X(pc), Y(0)); x.lineTo(X(pc), Y(1)); x.stroke(); x.setLineDash([]);
  x.strokeStyle = '#000'; x.lineWidth = 1.5; x.beginPath();
  curve.forEach((v, i) => x.lineTo(X(i / 100), Y(v)));
  x.stroke();
  const f = curve[Math.round(p * 100)];
  x.fillStyle = '#000'; x.beginPath(); x.arc(X(p), Y(f), 3.5, 0, 7); x.fill();
  x.fillStyle = '#777'; x.font = '11px system-ui'; x.fillText('largest cluster vs p', bx + 8, by + 16);
}

let dir = 1;
Sim.loop(dt => {
  if (!cfg.sweep) return;
  let v = cfg.p + dir * dt * 0.05;
  const pc = PC[cfg.bond ? 'bond' : 'site'];
  if (v > pc + 0.15) dir = -1; else if (v < pc - 0.15) dir = 1;
  api.p(+v.toFixed(4));
});

api = Sim.panel('Percolation', [
  { type: 'select', label: 'Lattice', options: ['Site', 'Bond'], on: v => { cfg.bond = v === 'Bond'; reset(); api.p(PC[v.toLowerCase()]); } },
  { type: 'range', label: 'p', min: 0, max: 1, step: 0.001, value: cfg.p, on: v => { cfg.p = v; site && draw(); } },
  { type: 'toggle', label: 'Sweep', on: v => cfg.sweep = v },
  { label: 'Reshuffle', on: reset },
]);
