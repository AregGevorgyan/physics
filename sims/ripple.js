// 2D wave equation with reflecting walls and absorbing edges.
const cfg = { freq: 14, damp: 0.0008, scene: 'Double slit' };
let state, W, H, wallTex, sources = [], drops = [];
const wall = document.createElement('canvas'), wx = wall.getContext('2d');
const { c, size } = Sim.canvas(() => setup());
const G = initGL(c);

const stepP = G.program(`uniform sampler2D s, wall; uniform float damp;
  uniform vec4 src0, src1; uniform vec3 drop; uniform vec2 res;
  void main(){
    vec2 c = texture(s,uv).xy;
    if (texture(wall,uv).r > .5) { o = vec4(0); return; }
    float lap = texture(s,l).x + texture(s,r).x + texture(s,t).x + texture(s,b).x - 4.*c.x;
    vec2 e = min(uv, 1.-uv) * res;
    float sponge = pow(max(0., 1. - min(e.x,e.y)/30.), 2.) * .12;
    float u = c.x + (c.x - c.y)*(1. - damp - sponge) + .24*lap;
    vec2 p = uv*res;
    for (int i = 0; i < 2; i++) { vec4 q = i == 0 ? src0 : src1;
      if (q.w > 0. && abs(p.x-q.x) < 2. && abs(p.y-q.y) < q.w) u = q.z; }
    u += drop.z * exp(-dot(p-drop.xy, p-drop.xy)/12.);
    o = vec4(u, c.x, 0, 1); }`);
const show = G.program(`uniform sampler2D s, wall;
  void main(){
    float u = texture(s,uv).x;
    vec2 n = vec2(texture(s,r).x - texture(s,l).x, texture(s,t).x - texture(s,b).x);
    float a = clamp(abs(u)*2.2, 0., 1.);
    vec3 col = mix(vec3(.015,.03,.08), u > 0. ? vec3(.2,.85,1.) : vec3(.55,.2,.95), a);
    col += pow(max(0., dot(normalize(vec3(-n*6.,1.)), normalize(vec3(-.5,.6,.6)))), 24.) * .35 * min(1., length(n)*12.);
    if (texture(wall,uv).r > .5) col = vec3(.85,.78,.62);
    o = vec4(col,1); }`);

function uploadWall() {
  const gl = G.gl;
  gl.bindTexture(gl.TEXTURE_2D, wallTex.tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, wall);
}

// Scene coordinates are in grid cells, y down.
function build() {
  wx.fillStyle = '#000'; wx.fillRect(0, 0, W, H);
  wx.fillStyle = wx.strokeStyle = '#fff'; wx.lineWidth = 3;
  state = G.double(W, H);
  const x = Math.round(W * 0.3), mid = H / 2;
  sources = [];
  if (cfg.scene === 'Double slit') {
    const gap = H * 0.09, slit = Math.max(8, H * 0.035);
    wx.fillRect(x + W * 0.08, 0, 4, mid - gap - slit / 2);
    wx.fillRect(x + W * 0.08, mid - gap + slit / 2, 4, 2 * gap - slit);
    wx.fillRect(x + W * 0.08, mid + gap + slit / 2, 4, H);
    sources = [[x * 0.6, mid, H]];
  } else if (cfg.scene === 'Two sources') {
    sources = [[W / 2, mid - H * 0.12, 2], [W / 2, mid + H * 0.12, 2]];
  } else if (cfg.scene === 'Parabolic mirror') {
    const f = H * 0.28, vx = W * 0.82;
    wx.beginPath();
    for (let y = -H * 0.42; y <= H * 0.42; y++) wx.lineTo(vx - y * y / (4 * f), mid + y);
    wx.stroke();
    sources = [[vx - f, mid, 2]];
  }
  uploadWall();
}

function setup() {
  [W, H] = G.grid(320);
  wall.width = W; wall.height = H;
  wallTex = { tex: G.texture(W, H, G.gl.NEAREST) };
  build();
}

const cell = p => [p.x / size.w * W, p.y / size.h * H];
let last;
const paint = p => {
  const at = cell(p);
  wx.strokeStyle = '#fff'; wx.lineWidth = 4; wx.lineCap = 'round';
  wx.beginPath(); wx.moveTo(...(last || at)); wx.lineTo(...at); wx.stroke();
  last = at; uploadWall();
};
const poke = p => { const [x, y] = cell(p); drops.push([x, H - y, 0.6]); };
const isWall = p => p.shift || p.button === 2;
let travelled = 0;
Sim.pointer(c, {
  down: p => { last = null; travelled = 0; isWall(p) ? paint(p) : poke(p); },
  move: p => {
    if (!p.down) return;
    if (isWall(p)) paint(p);
    else if ((travelled += Math.hypot(p.dx, p.dy)) > 40) { travelled = 0; poke(p); }
  },
});

let phase = 0;
Sim.loop(() => {
  const res = [W, H], px = [1 / W, 1 / H];
  for (let i = 0; i < 5; i++) {
    phase += cfg.freq * 0.0125;
    const v = Math.sin(phase) * 0.5;
    const s = [0, 1].map(k => sources[k] ? [sources[k][0], H - sources[k][1], v, sources[k][2]] : [0, 0, 0, 0]);
    stepP(state.write, { px, res, s: state.read, wall: wallTex, damp: cfg.damp, src0: s[0], src1: s[1], drop: drops.pop() || [0, 0, 0] });
    state.swap();
  }
}, () => state && show(null, { px: [1 / W, 1 / H], s: state.read, wall: wallTex }));

Sim.panel('Ripple Tank', 'The 2D wave equation: interference, diffraction and focusing.', [
  { type: 'select', label: 'Scene', options: ['Double slit', 'Two sources', 'Parabolic mirror', 'Empty pool'], on: v => { cfg.scene = v; build(); } },
  { type: 'range', label: 'Frequency', min: 4, max: 24, value: cfg.freq, on: v => cfg.freq = v },
  { type: 'range', label: 'Damping', min: 0, max: 0.01, step: 0.0002, value: cfg.damp, on: v => cfg.damp = v },
  { label: 'Reset', on: build },
], 'Click to drop pebbles. Shift-drag or right-drag to draw walls.');
