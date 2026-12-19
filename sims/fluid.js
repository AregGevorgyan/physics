// Incompressible Navier-Stokes on the GPU (Stam's stable fluids + vorticity confinement).
const cfg = { curl: 28, fade: 0.5, radius: 0.25, auto: true };
let vel, dye, prs, div, curl, V, D;
const { c, size } = Sim.canvas(() => setup());
const G = initGL(c);

const splatP = G.program(`uniform sampler2D src; uniform vec2 point; uniform vec3 color; uniform float radius, aspect;
  void main(){ vec2 d = uv - point; d.x *= aspect;
    o = vec4(texture(src, uv).xyz + color * exp(-dot(d,d)/radius), 1); }`);
const advect = G.program(`uniform sampler2D vel, src; uniform vec2 vpx; uniform float dt, decay;
  void main(){ vec2 from = uv - dt * texture(vel, uv).xy * vpx;
    o = vec4(texture(src, from).xyz / (1. + decay * dt), 1); }`);
const curlP = G.program(`uniform sampler2D vel;
  void main(){ o = vec4(.5*(texture(vel,r).y - texture(vel,l).y - texture(vel,t).x + texture(vel,b).x)); }`);
const vort = G.program(`uniform sampler2D vel, curl; uniform float k, dt;
  void main(){
    vec2 f = .5*vec2(abs(texture(curl,t).x) - abs(texture(curl,b).x), abs(texture(curl,r).x) - abs(texture(curl,l).x));
    f /= length(f) + 1e-4; f *= k * texture(curl,uv).x; f.y *= -1.;
    o = vec4(clamp(texture(vel,uv).xy + f*dt, -1000., 1000.), 0, 1); }`);
const divP = G.program(`uniform sampler2D vel;
  void main(){ vec2 C = texture(vel,uv).xy;
    float L = l.x < 0. ? -C.x : texture(vel,l).x, R = r.x > 1. ? -C.x : texture(vel,r).x;
    float T = t.y > 1. ? -C.y : texture(vel,t).y, B = b.y < 0. ? -C.y : texture(vel,b).y;
    o = vec4(.5*(R-L+T-B)); }`);
const jacobi = G.program(`uniform sampler2D prs, div;
  void main(){ o = vec4(.25*(texture(prs,l).x + texture(prs,r).x + texture(prs,t).x + texture(prs,b).x - texture(div,uv).x)); }`);
const grad = G.program(`uniform sampler2D prs, vel;
  void main(){ o = vec4(texture(vel,uv).xy - .5*vec2(texture(prs,r).x - texture(prs,l).x, texture(prs,t).x - texture(prs,b).x), 0, 1); }`);
const show = G.program(`uniform sampler2D src;
  void main(){ float d = texture(src,uv).r;
    o = vec4(vec3(1. - .95*(1. - exp(-d*2.2))), 1); }`);

function setup() {
  V = G.grid(160); D = G.grid(720);
  vel = G.double(...V); dye = G.double(...D); prs = G.double(...V);
  div = G.target(...V); curl = G.target(...V);
  for (let i = 0; i < 8; i++) burst();
}

const ink = a => [a, a, a];

function splat(x, y, dx, dy, color) {
  const u = { point: [x, y], radius: cfg.radius / 100, aspect: size.w / size.h };
  splatP(vel.write, { ...u, src: vel.read, color: [dx, dy, 0] }); vel.swap();
  splatP(dye.write, { ...u, src: dye.read, color }); dye.swap();
}
function burst() {
  const a = Math.random() * 6.283;
  splat(Math.random(), Math.random(), Math.cos(a) * 300, Math.sin(a) * 300, ink(0.8 + Math.random() * 1.4));
}

const ptr = Sim.pointer(c);
let next = 0;
ptr.x = -1;
Sim.loop((dt, t) => {
  if (ptr.down && (ptr.dx || ptr.dy)) {
    splat(ptr.x / size.w, 1 - ptr.y / size.h, ptr.dx * 12, -ptr.dy * 12, ink(0.5));
    ptr.dx = ptr.dy = 0;
  }
  if (cfg.auto && t > next) { burst(); next = t + 0.8; }
  const px = [1 / V[0], 1 / V[1]];
  curlP(curl, { px, vel: vel.read });
  vort(vel.write, { px, vel: vel.read, curl, k: cfg.curl, dt }); vel.swap();
  divP(div, { px, vel: vel.read });
  for (let i = 0; i < 24; i++) { jacobi(prs.write, { px, prs: prs.read, div }); prs.swap(); }
  grad(vel.write, { px, prs: prs.read, vel: vel.read }); vel.swap();
  advect(vel.write, { vel: vel.read, src: vel.read, vpx: px, dt, decay: 0.2 }); vel.swap();
  advect(dye.write, { vel: vel.read, src: dye.read, vpx: px, dt, decay: cfg.fade }); dye.swap();
}, () => dye && show(null, { px: [1 / D[0], 1 / D[1]], src: dye.read }));

Sim.panel('Ink', [
  { type: 'range', label: 'Swirliness', min: 0, max: 60, value: cfg.curl, on: v => cfg.curl = v },
  { type: 'range', label: 'Ink fade', min: 0, max: 3, step: 0.1, value: cfg.fade, on: v => cfg.fade = v },
  { type: 'range', label: 'Brush size', min: 0.05, max: 1, step: 0.05, value: cfg.radius, on: v => cfg.radius = v },
  { label: 'Splash', on: () => { for (let i = 0; i < 8; i++) burst(); } },
  { type: 'toggle', label: 'Auto', value: true, on: v => cfg.auto = v },
  { label: 'Clear', on: () => { dye = G.double(...D); vel = G.double(...V); } },
]);
