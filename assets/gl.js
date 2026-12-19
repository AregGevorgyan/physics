// Minimal WebGL2 helpers for GPU grid simulations.
function initGL(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) {
    document.body.insertAdjacentHTML('beforeend', '<div class="error">This simulation needs WebGL2 with float render targets.<br>Try a recent Chrome, Firefox or Safari.</div>');
    throw new Error('WebGL2 unavailable');
  }
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, `#version 300 es
    uniform vec2 px; out vec2 uv, l, r, t, b;
    void main(){
      vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      uv = p; l = uv - vec2(px.x, 0); r = uv + vec2(px.x, 0);
      t = uv + vec2(0, px.y); b = uv - vec2(0, px.y);
      gl_Position = vec4(p * 2. - 1., 0, 1);
    }`);

  function program(fragment) {
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER,
      '#version 300 es\nprecision highp float; precision highp sampler2D;\nin vec2 uv, l, r, t, b; out vec4 o;\n' + fragment));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const locs = {};
    // run(target, uniforms): target null draws to screen.
    return (target, uniforms = {}) => {
      gl.useProgram(p);
      let unit = 0;
      for (const [name, v] of Object.entries(uniforms)) {
        const loc = locs[name] ??= gl.getUniformLocation(p, name);
        if (v && v.tex) {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, v.tex);
          gl.uniform1i(loc, unit++);
        } else if (Array.isArray(v)) gl['uniform' + v.length + 'fv'](loc, v);
        else gl.uniform1f(loc, v);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
      gl.viewport(0, 0, target ? target.w : gl.drawingBufferWidth, target ? target.h : gl.drawingBufferHeight);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  function texture(w, h, filter = gl.LINEAR) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [['MIN_FILTER', filter], ['MAG_FILTER', filter], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    return tex;
  }

  function target(w, h) {
    const tex = texture(w, h), fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, w, h };
  }

  // Ping-pong pair.
  function double(w, h) {
    let a = target(w, h), c = target(w, h);
    return { get read() { return a; }, get write() { return c; }, swap() { [a, c] = [c, a]; } };
  }

  // Grid size with `short` cells on the shorter screen side.
  function grid(short) {
    const a = innerWidth / innerHeight;
    return a > 1 ? [Math.round(short * a), short] : [short, Math.round(short / a)];
  }

  return { gl, program, texture, target, double, grid };
}
