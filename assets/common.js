// Shared UI + loop helpers for every simulation.
const Sim = (() => {
  let paused = false;
  const el = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  };

  function canvas(onResize, maxDpr = 2) {
    const c = el('canvas', { className: 'stage' });
    document.body.prepend(c);
    const size = { w: 0, h: 0, dpr: 1 };
    const fit = () => {
      size.dpr = Math.min(devicePixelRatio || 1, maxDpr);
      size.w = innerWidth; size.h = innerHeight;
      c.width = Math.round(size.w * size.dpr);
      c.height = Math.round(size.h * size.dpr);
      onResize && onResize(size, c);
    };
    addEventListener('resize', fit);
    queueMicrotask(fit);
    return { c, size };
  }

  function panel(title, controls) {
    const body = el('div', { className: 'body' });
    const toggle = el('button', { textContent: '–', title: 'Hide panel (H)' });
    const root = el('aside', { className: 'panel' },
      el('header', {}, el('a', { href: '../', textContent: '← All' }), toggle),
      body);
    body.prepend(el('h1', { textContent: title }));
    const flip = () => { toggle.textContent = root.classList.toggle('closed') ? '+' : '–'; };
    toggle.onclick = flip;
    let btns;
    const api = {};
    for (const c of controls) {
      if (c.type === 'range') {
        const out = el('b');
        const input = el('input', { type: 'range', min: c.min, max: c.max, step: c.step ?? 1 });
        input.value = c.value;
        const show = () => { out.textContent = +input.value; };
        input.oninput = () => { show(); c.on(+input.value); };
        show();
        body.append(el('label', { className: 'ctl' }, el('span', {}, c.label, out), input));
        api[c.label] = v => { input.value = v; show(); c.on(+input.value); };
        btns = null;
      } else if (c.type === 'select') {
        const s = el('select', {}, ...c.options.map(o => el('option', { textContent: o })));
        s.onchange = () => c.on(s.value);
        body.append(el('label', { className: 'ctl' }, c.label, s));
        btns = null;
      } else {
        if (!btns) body.append(btns = el('div', { className: 'btns' }));
        const b = el('button', { textContent: c.label });
        if (c.type === 'toggle') {
          b.setAttribute('aria-pressed', !!c.value);
          b.onclick = () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', v); c.on(v); };
        } else b.onclick = () => c.on(b);
        btns.append(b);
      }
    }
    if (!btns) body.append(btns = el('div', { className: 'btns' }));
    const pause = el('button', { textContent: 'Pause' });
    const setPause = () => { paused = !paused; pause.textContent = paused ? 'Play' : 'Pause'; };
    pause.onclick = setPause;
    btns.append(pause);
    document.body.append(root);
    if (innerWidth < 640) flip();
    addEventListener('keydown', e => {
      if (e.code === 'Space') { e.preventDefault(); document.activeElement?.blur(); setPause(); }
      if (e.key === 'h') flip();
    });
    return api;
  }

  // Frame loop: step(dt, t) is skipped while paused, draw() always runs.
  function loop(step, draw) {
    let last = performance.now(), t = 0;
    const frame = now => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      if (!paused && dt > 0) { t += dt; step(dt, t); }
      draw && draw();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  function pointer(c, { down, move, up } = {}) {
    const p = { x: 0, y: 0, dx: 0, dy: 0, down: false, button: 0, shift: false };
    const at = e => {
      p.dx = e.clientX - p.x; p.dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY; p.shift = e.shiftKey;
    };
    c.addEventListener('pointerdown', e => {
      at(e); p.dx = p.dy = 0; p.down = true; p.button = e.button;
      c.setPointerCapture(e.pointerId); down && down(p);
    });
    c.addEventListener('pointermove', e => { at(e); move && move(p); });
    const end = e => { if (!p.down) return; at(e); p.down = false; up && up(p); };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('contextmenu', e => e.preventDefault());
    return p;
  }

  return { canvas, panel, loop, pointer };
})();
