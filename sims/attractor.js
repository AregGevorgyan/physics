// Thousands of tracers flowing through 3D chaotic systems.
const systems = {
  Lorenz: { f: (x, y, z) => [10 * (y - x), x * (28 - z) - y, x * y - 8 / 3 * z], dt: 0.005, scale: 0.017, c: [0, 0, 25], seed: 20 },
  Aizawa: { f: (x, y, z) => [(z - 0.7) * x - 3.5 * y, 3.5 * x + (z - 0.7) * y, 0.6 + 0.95 * z - z ** 3 / 3 - (x * x + y * y) * (1 + 0.25 * z) + 0.1 * z * x ** 3], dt: 0.01, scale: 0.3, c: [0, 0, 0.6], seed: 0.5 },
  Thomas: { f: (x, y, z) => [Math.sin(y) - 0.208186 * x, Math.sin(z) - 0.208186 * y, Math.sin(x) - 0.208186 * z], dt: 0.06, scale: 0.11, c: [0, 0, 0], seed: 3 },
  Halvorsen: { f: (x, y, z) => [-1.89 * x - 4 * y - 4 * z - y * y, -1.89 * y - 4 * z - 4 * x - z * z, -1.89 * z - 4 * x - 4 * y - x * x], dt: 0.004, scale: 0.043, c: [-3, -3, -3], seed: 2 },
};
const cfg = { n: 2500, speed: 1, spin: 0.15, name: 'Lorenz' };
let P = [], yaw = 0.6, pitch = 0.25, zoom = 1;
const { c, size } = Sim.canvas(() => {});
const x = c.getContext('2d');

function reset() {
  const s = systems[cfg.name];
  P = Array.from({ length: cfg.n }, () => {
    let p = [0, 1, 2].map(i => s.c[i] * (cfg.name === 'Lorenz') + (Math.random() - 0.5) * s.seed);
    // settle onto the attractor
    for (let k = 0, m = 100 + Math.random() * 600; k < m; k++) p = advance(s, p, s.dt);
    return p;
  });
}
function advance(s, p, h) {
  const a = s.f(...p);
  const m = s.f(p[0] + a[0] * h / 2, p[1] + a[1] * h / 2, p[2] + a[2] * h / 2);
  const n = [p[0] + m[0] * h, p[1] + m[1] * h, p[2] + m[2] * h];
  return n.every(v => Math.abs(v) < 500) ? n : [1, 1, 1];
}

Sim.pointer(c, { move: p => { if (p.down) { yaw += p.dx * 0.006; pitch = Math.max(-1.5, Math.min(1.5, pitch + p.dy * 0.006)); } } });
c.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.max(0.3, Math.min(4, zoom * Math.exp(-e.deltaY * 0.001))); }, { passive: false });

const project = (s, p) => {
  const X = (p[0] - s.c[0]) * s.scale, Y = (p[1] - s.c[1]) * s.scale, Z = (p[2] - s.c[2]) * s.scale;
  const u = X * Math.cos(yaw) - Y * Math.sin(yaw), v = X * Math.sin(yaw) + Y * Math.cos(yaw);
  const depth = v * Math.cos(pitch) - Z * Math.sin(pitch), up = v * Math.sin(pitch) + Z * Math.cos(pitch);
  const k = Math.min(size.w, size.h) * zoom * 1.05 / (1 + depth * 0.25) * 0.95;
  return [size.w / 2 + u * k, size.h / 2 - up * k];
};

reset();
Sim.loop(dt => {
  const s = systems[cfg.name];
  yaw += cfg.spin * dt;
  x.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
  x.globalCompositeOperation = 'source-over';
  x.fillStyle = 'rgba(4,5,11,.14)'; x.fillRect(0, 0, size.w, size.h);
  x.globalCompositeOperation = 'lighter';
  x.lineWidth = 1;
  const paths = Array.from({ length: 6 }, () => new Path2D());
  for (let i = 0; i < P.length; i++) {
    const a = P[i];
    let b = a;
    for (let k = 0; k < 2; k++) b = advance(s, b, s.dt * cfg.speed);
    P[i] = b;
    const path = paths[i % 6];
    path.moveTo(...project(s, a)); path.lineTo(...project(s, b));
  }
  paths.forEach((p, i) => { x.strokeStyle = `hsla(${185 + i * 32},95%,65%,.55)`; x.stroke(p); });
});

Sim.panel('Strange Attractors', 'Deterministic but never repeating: tracers reveal the shape of chaos.', [
  { type: 'select', label: 'System', options: Object.keys(systems), on: v => { cfg.name = v; reset(); } },
  { type: 'range', label: 'Tracers', min: 500, max: 6000, step: 500, value: cfg.n, on: v => { cfg.n = v; reset(); } },
  { type: 'range', label: 'Speed', min: 0.2, max: 2, step: 0.1, value: cfg.speed, on: v => cfg.speed = v },
  { type: 'range', label: 'Auto-rotate', min: 0, max: 1, step: 0.05, value: cfg.spin, on: v => cfg.spin = v },
], 'Drag to rotate, scroll to zoom.');
