// Many random walkers: the cloud spreads as the square root of time.
const cfg = { n: 3000, step: 3, drift: 0 };
let p, t = 0, msd = [];
const { c, size } = Sim.canvas(() => reset());
const x = c.getContext('2d');
function reset() { p = new Float32Array(cfg.n * 2); t = 0; msd = [0]; }

Sim.loop(() => {
  t++;
  let sum = 0, mx = 0, my = 0;
  for (let i = 0; i < p.length; i += 2) {
    const a = Math.random() * 6.283;
    p[i] += cfg.step * Math.cos(a) + cfg.drift; p[i + 1] += cfg.step * Math.sin(a);
    mx += p[i]; my += p[i + 1];
  }
  mx /= cfg.n; my /= cfg.n;
  for (let i = 0; i < p.length; i += 2) sum += (p[i] - mx) ** 2 + (p[i + 1] - my) ** 2;
  if (t % 4 === 0) msd.push(sum / cfg.n);
  if (msd.length > 600) reset();
}, () => {
  const { w, h, dpr } = size;
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  let mx = 0, my = 0;
  x.fillStyle = 'rgba(0,0,0,.5)';
  for (let i = 0; i < p.length; i += 2) {
    x.fillRect(w / 2 + p[i] - 1, h / 2 + p[i + 1] - 1, 2, 2);
    mx += p[i]; my += p[i + 1];
  }
  // root-mean-square radius
  x.strokeStyle = '#000'; x.lineWidth = 2; x.setLineDash([6, 5]);
  x.beginPath(); x.arc(w / 2 + mx / cfg.n, h / 2 + my / cfg.n, cfg.step * Math.sqrt(t), 0, 7); x.stroke();
  x.setLineDash([]);
  // mean square displacement against time
  const bw = Math.min(260, w - 32), bh = 140, bx = w - bw - 16, by = h - bh - 16;
  x.fillStyle = 'rgba(255,255,255,.94)'; x.fillRect(bx, by, bw, bh);
  x.strokeStyle = '#e6e6e6'; x.strokeRect(bx, by, bw, bh);
  const span = Math.max(150, msd.length), top = span * 4 * cfg.step ** 2;
  x.strokeStyle = '#000'; x.lineWidth = 1.5; x.beginPath();
  msd.forEach((v, i) => x.lineTo(bx + i / span * bw, by + bh - Math.min(1, v / top) * bh));
  x.stroke();
  x.fillStyle = '#777'; x.font = '11px system-ui'; x.fillText('⟨r²⟩ vs t', bx + 8, by + 16);
});

Sim.panel('Random Walk', [
  { type: 'range', label: 'Walkers', min: 100, max: 10000, step: 100, value: cfg.n, on: v => { cfg.n = v; reset(); } },
  { type: 'range', label: 'Step length', min: 1, max: 10, step: 0.5, value: cfg.step, on: v => { cfg.step = v; reset(); } },
  { type: 'range', label: 'Drift', min: 0, max: 1, step: 0.05, value: cfg.drift, on: v => { cfg.drift = v; reset(); } },
  { label: 'Reset', on: reset },
]);
