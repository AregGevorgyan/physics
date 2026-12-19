// Gray-Scott reaction-diffusion.
const presets = { Coral: [0.0545, 0.062], Mitosis: [0.0367, 0.0649], Maze: [0.029, 0.057], Spots: [0.03, 0.062], Worms: [0.058, 0.065] };
const cfg = { f: 0.0545, k: 0.062, speed: 16 };
let state, W, H, brush = [0, 0, 0];
const { c, size } = Sim.canvas(() => setup());
const G = initGL(c);

const stepP = G.program(`uniform sampler2D s; uniform float f, k; uniform vec3 brush; uniform vec2 res;
  void main(){
    vec2 c = texture(s,uv).xy;
    vec2 lap = -c + .2*(texture(s,l).xy + texture(s,r).xy + texture(s,t).xy + texture(s,b).xy)
      + .05*(texture(s,l+t-uv).xy + texture(s,r+t-uv).xy + texture(s,l+b-uv).xy + texture(s,r+b-uv).xy);
    float x = c.x*c.y*c.y;
    vec2 n = c + vec2(lap.x - x + f*(1.-c.x), .5*lap.y + x - (k+f)*c.y);
    if (brush.z > 0. && distance(uv*res, brush.xy) < brush.z) n.y = .9;
    o = vec4(clamp(n,0.,1.), 0, 1); }`);
const show = G.program(`uniform sampler2D s;
  void main(){
    float v = texture(s,uv).y;
    float dx = texture(s,r).y - texture(s,l).y, dy = texture(s,t).y - texture(s,b).y;
    vec3 col = mix(vec3(.02,.02,.07), vec3(.16,.1,.45), smoothstep(0.,.12,v));
    col = mix(col, vec3(.95,.3,.5), smoothstep(.1,.25,v));
    col = mix(col, vec3(1.,.86,.55), smoothstep(.22,.38,v));
    col *= 1. + clamp((dy - dx)*3., -.35, .5);
    o = vec4(col,1); }`);

const seed = (x, y, z) => { brush = [x, y, z]; run(); brush = [0, 0, 0]; };
function run() {
  stepP(state.write, { px: [1 / W, 1 / H], res: [W, H], s: state.read, f: cfg.f, k: cfg.k, brush });
  state.swap();
}
function reset() {
  state = G.double(W, H);
  const gl = G.gl;
  for (const t of [state.read, state.write]) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.clearColor(1, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  for (let i = 0; i < 40; i++) seed(Math.random() * W, Math.random() * H, 3 + Math.random() * 4);
}
function setup() { [W, H] = G.grid(360); reset(); }

const ptr = Sim.pointer(c);
Sim.loop(() => {
  if (ptr.down) seed(ptr.x / size.w * W, H - ptr.y / size.h * H, 6);
  for (let i = 0; i < cfg.speed; i++) run();
}, () => state && show(null, { px: [1 / W, 1 / H], s: state.read }));

Sim.panel('Reaction Diffusion', 'Two chemicals feeding and killing each other grow living-looking Turing patterns.', [
  { type: 'select', label: 'Pattern', options: Object.keys(presets), on: v => { [cfg.f, cfg.k] = presets[v]; reset(); } },
  { type: 'range', label: 'Steps per frame', min: 1, max: 40, value: cfg.speed, on: v => cfg.speed = v },
  { label: 'Reseed', on: reset },
], 'Drag to seed new growth.');
