// Light paths around a Schwarzschild black hole (units: event horizon radius = 1).
const cfg = { dist: 14, disk: true, grid: true, spin: 0.04 };
let yaw = 0, pitch = 0.14, time = 0;
const { c, size } = Sim.canvas(() => {}, 1);
const G = initGL(c);

const draw = G.program(`uniform vec2 res; uniform vec3 eye; uniform float time, disk, grid;
  float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
  float sky(vec3 d){
    float ink = 0.;
    vec2 a = vec2(atan(d.z,d.x), asin(clamp(d.y,-1.,1.))) * 12./3.14159265;
    vec2 g = abs(fract(a) - .5);
    ink = grid * .22 * smoothstep(.478, .5, max(g.x, g.y));
    vec3 q = d*60., cell = floor(q);
    if (hash(cell) > .93) ink = max(ink, .8*smoothstep(.3, .1, length(fract(q) - .5)));
    return ink;
  }
  void main(){
    vec3 f = normalize(-eye), side = normalize(cross(f, vec3(0,1,0))), up = cross(side, f);
    vec2 s = (uv - .5) * res / min(res.x, res.y);
    vec3 p = eye, v = normalize(f + 1.1*(s.x*side + s.y*up));
    vec3 hv = cross(p, v); float h2 = dot(hv, hv);
    float shade = 1., through = 1.;
    bool captured = true;
    for (int i = 0; i < 400; i++) {
      float d = length(p);
      if (d < 1.) break;
      if (d > 40. && dot(p, v) > 0.) { captured = false; break; }
      float h = clamp(.06*(d - .8), .015, 1.5);
      v += -1.5*h2*p / pow(d, 5.) * h;
      vec3 q = p + v*h;
      if (disk > .5 && p.y*q.y < 0.) {
        vec3 x = mix(p, q, p.y/(p.y - q.y));
        float rad = length(x.xz);
        if (rad > 2.6 && rad < 7.5) {
          float ang = atan(x.z, x.x) - time*3./pow(rad, 1.5);
          float bands = .65 + .2*sin(rad*9.) + .15*sin(rad*4.3 + 2.*sin(ang*3.));
          float beam = 1. + .6*dot(normalize(vec3(-x.z, 0, x.x)), -normalize(v));
          float alpha = clamp(bands*beam*smoothstep(2.6, 3., rad)*smoothstep(7.5, 4.5, rad), 0., .95);
          shade -= through*alpha*(1. - (.12 + .5*(rad - 2.6)/4.9));
          through *= 1. - alpha;
        }
      }
      p = q;
    }
    float behind = captured ? 0. : 1. - sky(normalize(v));
    shade -= through*(1. - behind);
    o = vec4(vec3(clamp(shade, 0., 1.)), 1); }`);

Sim.pointer(c, { move: p => { if (p.down) { yaw += p.dx * 0.005; pitch = Math.max(-1.3, Math.min(1.3, pitch + p.dy * 0.005)); } } });

Sim.loop(dt => { time += dt; yaw += cfg.spin * dt; }, () => {
  const d = cfg.dist;
  draw(null, {
    res: [c.width, c.height], time, disk: +cfg.disk, grid: +cfg.grid,
    eye: [d * Math.cos(pitch) * Math.sin(yaw), d * Math.sin(pitch), d * Math.cos(pitch) * Math.cos(yaw)],
  });
});

Sim.panel('Black Hole', [
  { type: 'range', label: 'Distance', min: 5, max: 30, step: 0.5, value: cfg.dist, on: v => cfg.dist = v },
  { type: 'range', label: 'Orbit', min: 0, max: 0.5, step: 0.01, value: cfg.spin, on: v => cfg.spin = v },
  { type: 'toggle', label: 'Disk', value: true, on: v => cfg.disk = v },
  { type: 'toggle', label: 'Grid', value: true, on: v => cfg.grid = v },
]);
