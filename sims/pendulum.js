// Many double pendulums with almost identical initial conditions, integrated with RK4.
const cfg = { n: 60, spread: 1e-4, g: 9.81, trail: 0.06 };
let P = [], theta = [2.2, 2.6], L = 100, ox = 0, oy = 0;
const trails = document.createElement('canvas'), tx = trails.getContext('2d');
const { c, size } = Sim.canvas(s => {
  trails.width = c.width; trails.height = c.height;
  L = Math.min(s.w, s.h) * 0.22; ox = s.w / 2; oy = s.h * 0.47;
});
const x = c.getContext('2d');

function reset() {
  P = Array.from({ length: cfg.n }, (_, i) => ({ s: [theta[0] + i * cfg.spread / cfg.n, theta[1], 0, 0], last: null }));
  tx.setTransform(1, 0, 0, 1, 0, 0); tx.clearRect(0, 0, trails.width, trails.height);
}
// equal unit masses and lengths
function f([a, b, p, q]) {
  const d = a - b, den = 3 - Math.cos(2 * d), g = cfg.g;
  return [p, q,
    (-3 * g * Math.sin(a) - g * Math.sin(a - 2 * b) - 2 * Math.sin(d) * (q * q + p * p * Math.cos(d))) / den,
    (2 * Math.sin(d) * (2 * p * p + 2 * g * Math.cos(a) + q * q * Math.cos(d))) / den];
}
function rk4(s, h) {
  const add = (k, m) => s.map((v, i) => v + k[i] * m);
  const k1 = f(s), k2 = f(add(k1, h / 2)), k3 = f(add(k2, h / 2)), k4 = f(add(k3, h));
  return s.map((v, i) => v + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
}
const joints = ([a, b]) => {
  const x1 = ox + L * Math.sin(a), y1 = oy + L * Math.cos(a);
  return [x1, y1, x1 + L * Math.sin(b), y1 + L * Math.cos(b)];
};

let aiming = false;
const aim = p => {
  // first arm points toward the cursor, second continues straight
  const a = Math.atan2(p.x - ox, p.y - oy);
  theta = [a, a + 0.3]; reset();
};
Sim.pointer(c, {
  down: p => { aiming = true; aim(p); },
  move: p => aiming && aim(p),
  up: () => aiming = false,
});

Sim.loop(dt => {
  if (aiming) return;
  for (let k = 0; k < 6; k++) {
    for (const p of P) p.s = rk4(p.s, dt / 6 * 1.6);
    tx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    tx.globalCompositeOperation = 'lighter';
    tx.lineWidth = 1.2;
    P.forEach((p, i) => {
      const [, , px, py] = joints(p.s);
      if (p.last) {
        tx.strokeStyle = `hsla(${190 + 170 * i / P.length},95%,62%,.35)`;
        tx.beginPath(); tx.moveTo(...p.last); tx.lineTo(px, py); tx.stroke();
      }
      p.last = [px, py];
    });
  }
  tx.setTransform(1, 0, 0, 1, 0, 0);
  tx.globalCompositeOperation = 'destination-out';
  tx.fillStyle = `rgba(0,0,0,${cfg.trail})`;
  tx.fillRect(0, 0, trails.width, trails.height);
}, () => {
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.fillStyle = '#05060d'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(trails, 0, 0);
  x.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
  x.lineWidth = 1.5;
  P.forEach((p, i) => {
    const [x1, y1, x2, y2] = joints(p.s);
    const col = `hsla(${190 + 170 * i / P.length},95%,70%,.55)`;
    x.strokeStyle = x.fillStyle = col;
    x.beginPath(); x.moveTo(ox, oy); x.lineTo(x1, y1); x.lineTo(x2, y2); x.stroke();
    x.beginPath(); x.arc(x2, y2, 4, 0, 7); x.fill();
  });
});
queueMicrotask(reset);

Sim.panel('Chaotic Pendulums', 'Dozens of double pendulums start almost identically, then chaos tears them apart.', [
  { type: 'range', label: 'Pendulums', min: 1, max: 150, value: cfg.n, on: v => { cfg.n = v; reset(); } },
  { type: 'range', label: 'Initial spread (rad)', min: 0, max: 0.01, step: 0.0001, value: cfg.spread, on: v => { cfg.spread = v; reset(); } },
  { type: 'range', label: 'Gravity', min: 1, max: 25, step: 0.1, value: 9.8, on: v => cfg.g = v },
  { type: 'range', label: 'Trail fade', min: 0.01, max: 0.3, step: 0.01, value: cfg.trail, on: v => cfg.trail = v },
  { label: 'Restart', on: reset },
], 'Drag anywhere to aim, release to drop.');
