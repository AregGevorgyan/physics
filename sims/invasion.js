// Invasion percolation: fluid always breaks into the weakest neighbouring pore.
const cfg = { speed: 60, centre: true };
const CELL = 4;
let W, H, strength, seen, heap, count, done;
const { c, size } = Sim.canvas(() => reset());
const x = c.getContext('2d');

function push(i) {
  if (seen[i]) return;
  seen[i] = 1;
  let n = heap.push(i) - 1;
  while (n) {
    const up = (n - 1) >> 1;
    if (strength[heap[up]] <= strength[i]) break;
    heap[n] = heap[up]; n = up;
  }
  heap[n] = i;
}
function pop() {
  const top = heap[0], last = heap.pop();
  if (heap.length) {
    let n = 0;
    for (;;) {
      let k = 2 * n + 1;
      if (k >= heap.length) break;
      if (k + 1 < heap.length && strength[heap[k + 1]] < strength[heap[k]]) k++;
      if (strength[heap[k]] >= strength[last]) break;
      heap[n] = heap[k]; n = k;
    }
    heap[n] = last;
  }
  return top;
}
function reset() {
  W = Math.ceil(size.w / CELL); H = Math.ceil(size.h / CELL);
  strength = Float32Array.from({ length: W * H }, Math.random);
  seen = new Uint8Array(W * H); heap = []; count = 0; done = false;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  if (cfg.centre) push((H >> 1) * W + (W >> 1));
  else for (let j = 0; j < H; j++) push(j * W);
}
function invade() {
  const i = pop(), a = i % W, b = i / W | 0, k = CELL * size.dpr;
  const shade = Math.round(170 * (1 - Math.exp(-count++ / (W * H * 0.12))));
  x.fillStyle = `rgb(${shade},${shade},${shade})`;
  x.fillRect(a * k, b * k, Math.ceil(k), Math.ceil(k));
  if (a === W - 1 || (cfg.centre && (a === 0 || b === 0 || b === H - 1))) { done = true; return; }
  if (a > 0) push(i - 1);
  if (a < W - 1) push(i + 1);
  if (b > 0) push(i - W);
  if (b < H - 1) push(i + W);
}
Sim.loop(() => { for (let n = 0; n < cfg.speed && !done && heap.length; n++) invade(); });

Sim.panel('Invasion', [
  { type: 'range', label: 'Speed', min: 1, max: 400, value: cfg.speed, on: v => cfg.speed = v },
  { type: 'select', label: 'Source', options: ['Centre', 'Left edge'], on: v => { cfg.centre = v === 'Centre'; reset(); } },
  { label: 'Reset', on: reset },
]);
