/* Arena-Baustein für Echtzeitspiele: Canvas mit Weltkoordinaten, Halteknöpfe für Multi-Touch, kleine Vektor-Helfer. */
(function () {
  'use strict';
  const { el } = U;

  /**
   * Canvas, das einen Container füllt. Weltkoordinaten: Höhe = worldH, Breite passt sich an (oder fest mit worldW).
   * Liefert { canvas, g, W, H, scale, begin(), toWorld(clientX, clientY) }.
   */
  function canvas(container, ctx, worldH, worldW) {
    const cv = el('canvas.arena-canvas');
    container.appendChild(cv);
    const a = { canvas: cv, g: cv.getContext('2d'), W: worldW || worldH, H: worldH, scale: 1, ox: 0, oy: 0 };
    const fit = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      if (worldW) {
        a.scale = Math.min(w / worldW, h / worldH) * dpr;
        a.ox = (cv.width - worldW * a.scale) / 2; a.oy = (cv.height - worldH * a.scale) / 2;
      } else {
        a.scale = h * dpr / worldH; a.W = worldH * w / h; a.ox = 0; a.oy = 0;
      }
      if (a.onResize) a.onResize();
    };
    a.fit = fit;
    fit();
    ctx.on(window, 'resize', fit);
    a.begin = () => { a.g.setTransform(1, 0, 0, 1, 0, 0); a.g.clearRect(0, 0, cv.width, cv.height); a.g.setTransform(a.scale, 0, 0, a.scale, a.ox, a.oy); };
    a.toWorld = (cx, cy) => {
      const r = cv.getBoundingClientRect();
      const dpr = cv.width / cv.offsetWidth;
      // vom Mittelpunkt aus rechnen, damit auch gedrehte Bereiche stimmen
      const [dx, dy] = U.unrotate(cx - r.left - r.width / 2, cy - r.top - r.height / 2, a.zone ? a.zone.rot : 0);
      const px = cv.width / 2 + dx * dpr, py = cv.height / 2 + dy * dpr;
      return [(px - a.ox) / a.scale, (py - a.oy) / a.scale];
    };
    /** Weltpunkt in Bühnenkoordinaten, dazu Funken und aufsteigender Text an einer Stelle der Spielwelt. */
    a.toStage = (x, y) => {
      const r = cv.getBoundingClientRect(), b = ctx.stage.getBoundingClientRect(), z = b.width / (ctx.stage.clientWidth || 1) || 1, dpr = cv.width / (cv.offsetWidth || 1);
      const dx = (x * a.scale + a.ox - cv.width / 2) / dpr, dy = (y * a.scale + a.oy - cv.height / 2) / dpr, t = (a.zone ? a.zone.rot : 0) * Math.PI / 180;
      return [(r.left + r.width / 2 - b.left) / z + dx * Math.cos(t) - dy * Math.sin(t), (r.top + r.height / 2 - b.top) / z + dx * Math.sin(t) + dy * Math.cos(t)];
    };
    a.spark = (x, y, o) => { if (ctx.fx) ctx.fx.burst(a.toStage(x, y), o); };
    a.pop = (x, y, text, o) => { if (ctx.fx) ctx.fx.pop(a.toStage(x, y), text, Object.assign({ rot: a.zone ? a.zone.rot : 0 }, o)); };
    return a;
  }

  /** Halteknopf: liefert ein Objekt mit .down (true, solange mindestens ein Finger drauf ist). */
  function hold(ctx, btn) {
    const st = { down: false, ids: new Set() };
    const up = (e) => { st.ids.delete(e.pointerId); st.down = st.ids.size > 0; btn.classList.toggle('on', st.down); };
    ctx.on(btn, 'pointerdown', (e) => { e.preventDefault(); st.ids.add(e.pointerId); st.down = true; btn.classList.add('on'); try { btn.setPointerCapture(e.pointerId); } catch (_) { /* egal */ } });
    ctx.on(btn, 'pointerup', up); ctx.on(btn, 'pointercancel', up); ctx.on(btn, 'lostpointercapture', up);
    return st;
  }

  /** Knopf in der Leiste eines Spielers, der gehalten werden kann. */
  function barBtn(ctx, pi, text, cls) {
    const b = el('button.ar-btn' + (cls ? '.' + cls : ''), { rich: text });
    ctx.bars[pi].controls.appendChild(b);
    const st = hold(ctx, b);
    st.el = b;
    return st;
  }

  /** Gedrückte Tasten (KeyboardEvent.code). */
  function keys(ctx) {
    const set = new Set();
    ctx.on(window, 'keydown', (e) => { set.add(e.code); if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); });
    ctx.on(window, 'keyup', (e) => set.delete(e.code));
    ctx.on(window, 'blur', () => set.clear());
    return set;
  }

  const V = {
    len: (x, y) => Math.hypot(x, y),
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    angDiff: (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; },
  };

  window.Arena = { canvas, hold, barBtn, keys, V };
})();
