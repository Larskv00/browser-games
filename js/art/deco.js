/*
 * Deco: gemalte Bauteile für die Kulissen (Canvas). Alles wird mit Zufall aus einem festen Startwert
 * gezeichnet, damit eine Kulisse bei jeder Größe gleich aussieht.
 */
(function () {
  'use strict';
  const { css, lighter: L, darker: K } = Art;
  const TAU = Math.PI * 2;

  function box(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, Math.max(0, Math.min(r || 0, w / 2, h / 2))); }
  function lin(g, x0, y0, x1, y1, cols) { const q = g.createLinearGradient(x0, y0, x1, y1); cols.forEach((c, i) => q.addColorStop(cols.length > 1 ? i / (cols.length - 1) : 0, c)); return q; }
  function rad(g, x, y, r, cols, fx, fy) { const q = g.createRadialGradient(fx == null ? x : fx, fy == null ? y : fy, 0, x, y, r); cols.forEach((c, i) => q.addColorStop(cols.length > 1 ? i / (cols.length - 1) : 0, c)); return q; }
  function sky(g, w, h, cols) { g.fillStyle = lin(g, 0, 0, 0, h, cols); g.fillRect(0, 0, w, h); }
  function glow(g, x, y, r, c, a) { g.fillStyle = rad(g, x, y, r, [css(c, a == null ? 0.8 : a), css(c, 0)]); g.fillRect(x - r, y - r, r * 2, r * 2); }
  function vignette(g, w, h, a, c) { const q = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.56); q.addColorStop(0, css(c || '#000', 0)); q.addColorStop(1, css(c || '#000', a)); g.fillStyle = q; g.fillRect(0, 0, w, h); }
  function at(g, x, y, rot, s, fn) { g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (s && s !== 1) g.scale(s, s); fn(g); g.restore(); }
  function shadow(g, c, b, x, y) { g.shadowColor = c; g.shadowBlur = b; g.shadowOffsetX = x || 0; g.shadowOffsetY = y || 0; }
  const noShadow = (g) => shadow(g, 'transparent', 0);

  /** Weiche geschlossene Form (Insel, See, Wiese). */
  function blob(g, cx, cy, rx, ry, wob, n, r) {
    const p = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU, q = 1 + (r() - 0.5) * 2 * wob; p.push([cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q]); }
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % n];
      if (!i) g.moveTo((p[n - 1][0] + a[0]) / 2, (p[n - 1][1] + a[1]) / 2);
      g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
    g.closePath();
  }
  function tex(g, name, scale, rot) { g.fillStyle = Art.pattern(g, name, scale, rot); g.fill(); }

  /** Fläche mit Textur, Rand und Schatten. */
  function slab(g, x, y, w, h, r, t, o) {
    o = o || {};
    g.save();
    if (o.shadow !== 0) shadow(g, 'rgba(0,0,0,' + (o.shadow || 0.55) + ')', o.blur || 14, 0, o.dy == null ? 5 : o.dy);
    box(g, x, y, w, h, r); g.fillStyle = '#000'; g.fill(); noShadow(g);
    box(g, x, y, w, h, r); g.save(); g.clip();
    if (t[0] === '#' || t.startsWith('rgb')) { g.fillStyle = t; g.fillRect(x, y, w, h); } else Art.fill(g, t, x, y, w, h, o.scale || 0.5, o.rot);
    if (o.tint) { g.fillStyle = o.tint; g.fillRect(x, y, w, h); }
    g.lineWidth = (o.bevel == null ? 6 : o.bevel);
    if (g.lineWidth) {
      g.strokeStyle = 'rgba(255,255,255,.28)'; box(g, x, y + 1, w, h + 8, r); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,.42)'; box(g, x, y - 8, w, h + 8, r); g.stroke();
    }
    g.restore();
    if (o.edge) { g.strokeStyle = o.edge; g.lineWidth = o.edgeW || 2; box(g, x, y, w, h, r); g.stroke(); }
    g.restore();
  }
  /** Rahmen aus einer Textur um ein Rechteck. */
  function frame(g, x, y, w, h, t, name, o) {
    o = o || {};
    const r = o.r || 0;
    g.save();
    const ring = () => { g.beginPath(); g.roundRect(x - t, y - t, w + 2 * t, h + 2 * t, r + t); g.roundRect(x, y, w, h, r); };
    shadow(g, 'rgba(0,0,0,.6)', 14, 0, 5); ring(); g.fillStyle = '#000'; g.fill('evenodd'); noShadow(g);
    ring(); g.clip('evenodd');
    if (name[0] === '#') { g.fillStyle = name; g.fillRect(x - t, y - t, w + 2 * t, h + 2 * t); }
    else {
      Art.fill(g, name, x - t, y - t, w + 2 * t, h + 2 * t, o.scale || 0.45);
      if (!o.plain) { // senkrechte Seiten mit gedrehter Maserung, Gehrung an den Ecken
        for (const s of [0, 1]) { g.save(); g.beginPath(); const X = s ? x + w : x, d = s ? 1 : -1; g.moveTo(X + d * t, y - t); g.lineTo(X, y); g.lineTo(X, y + h); g.lineTo(X + d * t, y + h + t); g.closePath(); g.clip(); Art.fill(g, name, x - t, y - t, w + 2 * t, h + 2 * t, o.scale || 0.45, 90); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2; g.stroke(); g.restore(); }
      }
    }
    g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 3; g.beginPath(); g.roundRect(x - t, y - t + 1, w + 2 * t, h + 2 * t, r + t); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 5; g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke();
    g.restore();
    if (o.nails) for (const [nx, ny] of [[x - t / 2, y - t / 2], [x + w + t / 2, y - t / 2], [x - t / 2, y + h + t / 2], [x + w + t / 2, y + h + t / 2]]) screw(g, nx, ny, t * 0.22, o.nails);
  }
  function screw(g, x, y, r, c) {
    g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.arc(x + r * 0.15, y + r * 0.25, r * 1.1, 0, TAU); g.fill();
    g.fillStyle = rad(g, x, y, r * 1.3, [L(c, 0.6), c, K(c, 0.5)], x - r * 0.3, y - r * 0.4); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }

  /* ------------------------------------------------------------ Pflanzen */
  function leaf(g, x, y, len, wid, ang, c, rib) {
    at(g, x, y, ang, 1, () => {
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(len * 0.25, -wid, len * 0.75, -wid * 0.8, len, 0); g.bezierCurveTo(len * 0.75, wid * 0.8, len * 0.25, wid, 0, 0);
      g.fillStyle = lin(g, 0, -wid, 0, wid, [L(c, 0.22), c, K(c, 0.38)]); g.fill();
      g.strokeStyle = K(c, 0.5); g.lineWidth = Math.max(0.6, len * 0.012); g.stroke();
      if (rib !== 0) { g.strokeStyle = css(L(c, 0.45), 0.6); g.lineWidth = Math.max(0.6, len * 0.018); g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.95, 0); for (let k = 1; k < 6; k++) { const t = k / 6; g.moveTo(len * t, 0); g.lineTo(len * (t + 0.12), -wid * 0.55 * Math.sin(t * 3)); g.moveTo(len * t, 0); g.lineTo(len * (t + 0.12), wid * 0.55 * Math.sin(t * 3)); } g.stroke(); }
    });
  }
  /** Blätterrahmen rund um eine Fläche; in der Mitte bleibt Platz. */
  function foliage(g, w, h, r, o) {
    o = o || {};
    const cols = o.cols || ['#1f6b2a', '#2f8a35', '#4aa83f', '#18552a'];
    const u = o.size || Math.min(w, h) * 0.2;
    const sides = o.sides || 'tblr';
    const n = o.n || 16;
    for (let pass = 0; pass < 2; pass++) for (const s of sides) for (let i = 0; i < n; i++) {
      const t = (i + r()) / n;
      const len = u * (0.7 + r() * 0.8) * (pass ? 0.8 : 1.15), a = (r() - 0.5) * 1.5;
      const c = cols[r.int(cols.length)];
      const col = pass ? c : K(c, 0.35);
      if (s === 't') leaf(g, t * w, -u * 0.12, len, len * 0.2, Math.PI / 2 + a, col);
      if (s === 'b') leaf(g, t * w, h + u * 0.12, len, len * 0.2, -Math.PI / 2 + a, col);
      if (s === 'l') leaf(g, -u * 0.12, t * h, len, len * 0.2, a, col);
      if (s === 'r') leaf(g, w + u * 0.12, t * h, len, len * 0.2, Math.PI + a, col);
    }
  }
  /** Palme von oben. */
  function palmTop(g, x, y, R, r) {
    at(g, x + R * 0.14, y + R * 0.18, 0, 1, () => { g.globalAlpha = 0.3; frond(g, R, r, 9, () => '#000'); g.globalAlpha = 1; });
    at(g, x, y, r() * 6, 1, () => { frond(g, R, r, 10, () => ['#2f7f2c', '#3f9a35', '#58b545', '#26702a'][r.int(4)]); g.fillStyle = '#6b4a22'; g.beginPath(); g.arc(0, 0, R * 0.09, 0, TAU); g.fill(); for (let k = 0; k < 3; k++) { g.fillStyle = rad(g, 0, 0, R * 0.2, ['#c98f4a', '#6b3f16']); g.beginPath(); g.arc(Math.cos(k * 2.1) * R * 0.1, Math.sin(k * 2.1) * R * 0.1, R * 0.07, 0, TAU); g.fill(); } });
  }
  function frond(g, R, r, n, col) {
    for (let i = 0; i < n; i++) {
      g.save(); g.rotate(i / n * TAU + (r() - 0.5) * 0.3);
      const len = R * (0.8 + r() * 0.3), c = col();
      g.beginPath(); g.moveTo(0, 0);
      const m = 11, bend = (r() - 0.5) * R * 0.25;
      for (let k = 1; k <= m; k++) { const t = k / m, w = R * 0.17 * Math.sin(Math.pow(t, 0.7) * 3.1) + 1; const yy = bend * t * t; g.lineTo(len * (t + 0.03), yy - w); g.lineTo(len * t, yy - w * 0.35); }
      g.lineTo(len * 1.03, bend);
      for (let k = m; k >= 1; k--) { const t = k / m, w = R * 0.17 * Math.sin(Math.pow(t, 0.7) * 3.1) + 1; const yy = bend * t * t; g.lineTo(len * t, yy + w * 0.35); g.lineTo(len * (t + 0.03), yy + w); }
      g.closePath(); g.fillStyle = c; g.fill();
      if (c !== '#000') { g.strokeStyle = css(L(c, 0.5), 0.7); g.lineWidth = R * 0.018; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, bend * 0.2, len, bend); g.stroke(); }
      g.restore();
    }
  }
  /** Laubbaum von oben. */
  function treeTop(g, x, y, R, r, c) {
    c = c || '#3f8f32';
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x + R * 0.2, y + R * 0.28, R, R * 0.95, 0, 0, TAU); g.fill();
    for (let p = 0; p < 3; p++) for (let i = 0; i < 9 - p * 2; i++) {
      const a = r() * TAU, d = R * (0.62 - p * 0.24) * (0.6 + r() * 0.5), q = R * (0.42 - p * 0.05), cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d - p * R * 0.05;
      const k = p === 0 ? K(c, 0.38) : p === 1 ? c : L(c, 0.16);
      g.fillStyle = rad(g, cx, cy, q, [L(k, 0.25), k, K(k, 0.25)], cx - q * 0.3, cy - q * 0.4); g.beginPath(); g.arc(cx, cy, q, 0, TAU); g.fill();
    }
    g.strokeStyle = 'rgba(210,255,160,.3)'; g.lineWidth = Math.max(1, R * 0.03);
    for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R * 0.85, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; g.beginPath(); g.arc(px, py, R * 0.06, 3.4, 5.4); g.stroke(); }
  }
  /** Tanne von der Seite. */
  function pine(g, x, y, h, c, flat) {
    c = c || '#2f7a35';
    const w = h * 0.5;
    if (!flat) { g.fillStyle = '#5b3a1c'; g.fillRect(x - h * 0.035, y - h * 0.14, h * 0.07, h * 0.14); }
    for (let k = 0; k < 4; k++) {
      const top = y - h + k * h * 0.19, bot = top + h * 0.36, q = w * (0.36 + k * 0.21) / 2;
      g.beginPath(); g.moveTo(x, top); g.lineTo(x + q, bot); g.quadraticCurveTo(x, bot - h * 0.05, x - q, bot); g.closePath();
      g.fillStyle = flat ? c : lin(g, x - q, 0, x + q, 0, [L(c, 0.22), c, K(c, 0.35)]); g.fill();
    }
  }
  function pineRow(g, w, y, h, c, r, n) { for (let i = 0; i < n; i++) pine(g, (i + r()) / n * w, y + r() * h * 0.12, h * (0.6 + r() * 0.6), c, true); g.fillStyle = c; g.fillRect(0, y, w, h * 2); }
  function flower(g, x, y, s, c, n) {
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(x + s * 0.12, y + s * 0.2, s * 0.8, 0, TAU); g.fill();
    n = n || 6;
    for (let i = 0; i < n; i++) { const a = i / n * TAU; g.fillStyle = i % 2 ? c : L(c, 0.25); g.beginPath(); g.ellipse(x + Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.55, s * 0.45, s * 0.27, a, 0, TAU); g.fill(); }
    g.fillStyle = rad(g, x, y, s * 0.3, ['#fff3a0', '#f2ab12']); g.beginPath(); g.arc(x, y, s * 0.28, 0, TAU); g.fill();
  }
  function tuft(g, x, y, s, r, c) { for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.24 + (r() - 0.5) * 0.2, l = s * (0.7 + r() * 0.5); g.strokeStyle = i % 2 ? (c || '#5fae35') : K(c || '#5fae35', 0.25); g.lineWidth = s * 0.09; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.4, y + Math.sin(a) * l * 0.8, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }
  function vine(g, x0, y0, x1, y1, r, s, c) {
    c = c || '#4c9a30';
    const mx = (x0 + x1) / 2 + (r() - 0.5) * s * 8, my = (y0 + y1) / 2 + (r() - 0.5) * s * 8;
    g.strokeStyle = K(c, 0.45); g.lineWidth = s * 0.28; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1); g.stroke();
    const n = Math.max(3, Math.hypot(x1 - x0, y1 - y0) / (s * 1.1) | 0);
    for (let i = 0; i <= n; i++) { const t = i / n, a = 1 - t; const x = a * a * x0 + 2 * a * t * mx + t * t * x1, y = a * a * y0 + 2 * a * t * my + t * t * y1; leaf(g, x, y, s * (1 + r() * 0.7), s * 0.45, r() * TAU, [c, L(c, 0.15), K(c, 0.2)][i % 3]); }
  }

  /* ------------------------------------------------------------ Landschaft */
  function hills(g, w, h, y, amp, cols, r, n) {
    n = n || 4; const p = [];
    for (let i = 0; i <= n; i++) p.push([i / n * w, y + (r() - 0.5) * 2 * amp]);
    g.beginPath(); g.moveTo(-5, h + 5); g.lineTo(-5, p[0][1]);
    for (let i = 0; i < n; i++) { const a = p[i], b = p[i + 1], m = (a[0] + b[0]) / 2; g.bezierCurveTo(m, a[1], m, b[1], b[0], b[1]); }
    g.lineTo(w + 5, h + 5); g.closePath();
    g.fillStyle = lin(g, 0, y - amp, 0, h, cols); g.fill();
    g.strokeStyle = css(L(cols[0], 0.4), 0.55); g.lineWidth = Math.max(1.5, h * 0.006); g.stroke();
  }
  function cloud(g, x, y, s, a, c) {
    g.save(); g.globalAlpha = a == null ? 0.95 : a;
    const p = [[0, 0, 0.5], [-0.5, 0.12, 0.36], [0.5, 0.1, 0.4], [-0.22, -0.2, 0.38], [0.24, -0.22, 0.42], [-0.86, 0.22, 0.24], [0.92, 0.2, 0.26]];
    g.fillStyle = css(K(c || '#ffffff', 0.18)); p.forEach(([dx, dy, q]) => { g.beginPath(); g.arc(x + dx * s, y + dy * s + s * 0.07, q * s, 0, TAU); g.fill(); });
    g.fillStyle = c || '#fff'; p.forEach(([dx, dy, q]) => { g.beginPath(); g.arc(x + dx * s, y + dy * s, q * s, 0, TAU); g.fill(); });
    g.restore();
  }
  function rays(g, x, y, R, n, c, a, rot) { g.fillStyle = css(c, a); for (let i = 0; i < n; i++) { const t = (rot || 0) + i / n * TAU, d = TAU / n / 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t - d) * R, y + Math.sin(t - d) * R); g.lineTo(x + Math.cos(t + d) * R, y + Math.sin(t + d) * R); g.fill(); } }
  function stars(g, w, h, n, r, c) { for (let i = 0; i < n; i++) { const s = r() * r() * 2.2 + 0.4; g.fillStyle = css(c || '#fff', 0.35 + r() * 0.65); g.beginPath(); g.arc(r() * w, r() * h, s, 0, TAU); g.fill(); if (s > 2) glow(g, r() * w, r() * h, s * 5, '#bcd4ff', 0.4); } }
  function rockPile(g, x, y, R, r, t, c) {
    for (let i = 0; i < 6; i++) {
      const a = r() * TAU, d = R * 0.55 * r(), q = R * (0.35 + r() * 0.35), cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d * 0.8;
      stone(g, cx, cy, q, r, t, c);
    }
  }
  function stone(g, x, y, R, r, t, c) {
    const n = 9, p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, q = R * (0.82 + r() * 0.3); p.push([x + Math.cos(a) * q, y + Math.sin(a) * q * 0.86]); }
    const path = () => { g.beginPath(); p.forEach((q, i) => { const b = p[(i + 1) % n], mx = (q[0] + b[0]) / 2, my = (q[1] + b[1]) / 2; if (!i) g.moveTo((p[n - 1][0] + q[0]) / 2, (p[n - 1][1] + q[1]) / 2); g.quadraticCurveTo(q[0], q[1], mx, my); }); g.closePath(); };
    g.save(); shadow(g, 'rgba(0,0,0,.55)', R * 0.3, R * 0.1, R * 0.18); path(); g.fillStyle = '#333'; g.fill(); noShadow(g); g.clip();
    Art.fill(g, t || 'rock', x - R * 1.3, y - R * 1.3, R * 2.6, R * 2.6, 0.35);
    if (c) { g.fillStyle = css(c, 0.4); g.fillRect(x - R * 1.3, y - R * 1.3, R * 2.6, R * 2.6); }
    g.fillStyle = rad(g, x, y, R * 1.3, ['rgba(255,255,255,.4)', 'rgba(255,255,255,0)', 'rgba(0,0,0,.6)'], x - R * 0.35, y - R * 0.45); g.fillRect(x - R * 1.3, y - R * 1.3, R * 2.6, R * 2.6);
    g.restore();
  }
  function crystal(g, x, y, h, ang, c) {
    at(g, x, y, ang, 1, () => {
      const w = h * 0.2;
      g.beginPath(); g.moveTo(-w, 0); g.lineTo(-w, -h * 0.72); g.lineTo(0, -h); g.lineTo(0, 0); g.fillStyle = lin(g, 0, -h, 0, 0, [L(c, 0.6), c]); g.fill();
      g.beginPath(); g.moveTo(w, 0); g.lineTo(w, -h * 0.66); g.lineTo(0, -h); g.lineTo(0, 0); g.fillStyle = lin(g, 0, -h, 0, 0, [c, K(c, 0.45)]); g.fill();
      g.strokeStyle = css(L(c, 0.8), 0.8); g.lineWidth = Math.max(1, h * 0.015); g.beginPath(); g.moveTo(-w, -h * 0.72); g.lineTo(0, -h); g.lineTo(w, -h * 0.66); g.moveTo(0, -h); g.lineTo(0, 0); g.stroke();
    });
  }
  function crystals(g, x, y, s, r, c, up) { glow(g, x, y, s * 1.5, c, 0.4); for (let i = 0; i < 6; i++) crystal(g, x + (r() - 0.5) * s * 0.7, y, s * (0.5 + r() * 0.7), (up || 0) + (i - 2.5) * 0.27 + (r() - 0.5) * 0.2, i % 2 ? c : L(c, 0.18)); }

  /* ------------------------------------------------------------ Gegenstände */
  function torch(g, x, y, s) {
    glow(g, x, y - s * 0.5, s * 2.6, '#ff9a2a', 0.6);
    g.fillStyle = lin(g, x - s * 0.1, 0, x + s * 0.1, 0, ['#8a5a2e', '#4a2a12']); g.beginPath(); g.moveTo(x - s * 0.14, y - s * 0.1); g.lineTo(x + s * 0.14, y - s * 0.1); g.lineTo(x + s * 0.05, y + s); g.lineTo(x - s * 0.05, y + s); g.fill();
    g.fillStyle = '#3a3a40'; g.fillRect(x - s * 0.17, y - s * 0.16, s * 0.34, s * 0.14);
    for (const [q, c] of [[1, '#ff6a14'], [0.7, '#ffb52a'], [0.4, '#fff3a8']]) { g.fillStyle = c; g.beginPath(); g.moveTo(x - s * 0.2 * q, y - s * 0.15); g.quadraticCurveTo(x - s * 0.3 * q, y - s * 0.55 * q, x, y - s * (0.2 + 0.75 * q)); g.quadraticCurveTo(x + s * 0.3 * q, y - s * 0.55 * q, x + s * 0.2 * q, y - s * 0.15); g.fill(); }
  }
  function fence(g, x, y, w, h, t) {
    const n = Math.max(3, Math.round(w / (h * 0.42))), pw = w / n;
    slab(g, x, y + h * 0.3, w, h * 0.13, 2, t || 'woodlight', { blur: 5, dy: 3, bevel: 3 }); slab(g, x, y + h * 0.66, w, h * 0.13, 2, t || 'woodlight', { blur: 5, dy: 3, bevel: 3 });
    for (let i = 0; i < n; i++) {
      const px = x + i * pw + pw * 0.16, q = pw * 0.68;
      g.save(); shadow(g, 'rgba(0,0,0,.45)', 6, 2, 3); g.beginPath(); g.moveTo(px, y + h); g.lineTo(px, y + h * 0.16); g.lineTo(px + q / 2, y); g.lineTo(px + q, y + h * 0.16); g.lineTo(px + q, y + h); g.closePath(); g.fillStyle = '#8a5a2e'; g.fill(); noShadow(g); g.clip(); Art.fill(g, t || 'woodlight', px, y, q, h, 0.3, 90); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.stroke(); g.restore();
      screw(g, px + q / 2, y + h * 0.365, h * 0.018 + 1, '#8a8f99'); screw(g, px + q / 2, y + h * 0.725, h * 0.018 + 1, '#8a8f99');
    }
  }
  function crate(g, x, y, s, rot) {
    at(g, x, y, rot || 0, 1, () => {
      slab(g, -s / 2, -s / 2, s, s, s * 0.04, 'wood', { scale: 0.28 });
      frame(g, -s / 2 + s * 0.12, -s / 2 + s * 0.12, s * 0.76, s * 0.76, s * 0.12, 'grain', { scale: 0.3, nails: '#9a9aa2' });
      g.save(); g.rotate(Math.PI / 4); slab(g, -s * 0.5, -s * 0.06, s, s * 0.12, 1, 'grain', { scale: 0.3, blur: 4, dy: 2, bevel: 2 }); g.restore();
    });
  }
  function barrel(g, x, y, R) {
    g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.arc(x + R * 0.12, y + R * 0.18, R, 0, TAU); g.fill();
    g.save(); g.beginPath(); g.arc(x, y, R, 0, TAU); g.clip(); Art.fill(g, 'wood', x - R, y - R, R * 2, R * 2, 0.3); g.restore();
    for (const [q, c, w] of [[0.96, '#3a3f47', 0.1], [0.84, '#6b3f1a', 0.06]]) { g.strokeStyle = c; g.lineWidth = R * w; g.beginPath(); g.arc(x, y, R * q, 0, TAU); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(x - R * 0.2, y - R * 0.25, R * 0.6, 0, TAU); g.fill();
  }
  function rope(g, pts, w, c) {
    const pa = () => { g.beginPath(); pts.forEach((p, i) => { if (!i) g.moveTo(p[0], p[1]); else if (p.length > 2) g.quadraticCurveTo(p[0], p[1], p[2], p[3]); else g.lineTo(p[0], p[1]); }); };
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = w * 1.4; pa(); g.stroke();
    g.strokeStyle = K(c || '#c9a25e', 0.35); g.lineWidth = w; pa(); g.stroke();
    g.strokeStyle = c || '#d8b574'; g.lineWidth = w * 0.72; g.setLineDash([w * 0.6, w * 0.45]); pa(); g.stroke(); g.setLineDash([]);
  }
  function neon(g, path, c, w, fill) {
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    if (fill) { path(); g.fillStyle = fill; g.fill(); }
    g.globalCompositeOperation = 'lighter';
    for (const [q, a] of [[7, 0.08], [4, 0.14], [2.2, 0.35]]) { g.strokeStyle = css(c, a); g.lineWidth = w * q; path(); g.stroke(); }
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = c; g.lineWidth = w; path(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = w * 0.35; path(); g.stroke();
    g.restore();
  }
  function bunting(g, x0, y0, x1, y1, sag, n, cols) {
    g.strokeStyle = '#6b4a22'; g.lineWidth = 2; const q = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag];
    g.beginPath(); for (let i = 0; i <= 20; i++) { const p = q(i / 20); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke();
    for (let i = 0; i < n; i++) { const a = q((i + 0.12) / n), b = q((i + 0.88) / n), m = q((i + 0.5) / n), l = Math.abs(b[0] - a[0]) * 1.15; g.fillStyle = cols[i % cols.length]; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(m[0], m[1] + l); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(m[0], (a[1] + b[1]) / 2); g.lineTo(m[0], m[1] + l); g.fill(); }
  }
  /** Schwungvolle Glanzbahnen. */
  function swoosh(g, w, h, cols, r, n) {
    for (let i = 0; i < (n || 7); i++) {
      const y0 = h * (r() * 1.2 - 0.1), y1 = h * (r() * 1.2 - 0.1), t = h * (0.12 + r() * 0.3), c = cols[i % cols.length];
      g.beginPath(); g.moveTo(-10, y0); g.bezierCurveTo(w * 0.3, y0 - h * (r() - 0.2), w * 0.65, y1 + h * (r() - 0.2), w + 10, y1);
      g.lineTo(w + 10, y1 + t * (0.4 + r())); g.bezierCurveTo(w * 0.65, y1 + t + h * (r() - 0.3) * 0.7, w * 0.3, y0 + t - h * (r() - 0.4) * 0.7, -10, y0 + t); g.closePath();
      g.fillStyle = lin(g, 0, Math.min(y0, y1), 0, Math.max(y0, y1) + t, [css(L(c, 0.35), 0.75), css(c, 0.35), css(K(c, 0.25), 0.6)]); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5; g.stroke();
    }
  }
  function chips(g, x, y, R, r, n) {
    const cs = ['#d8222f', '#1f6fd0', '#1f9a4a', '#17181c', '#e09a1c'];
    for (let i = 0; i < n; i++) { const a = r() * TAU, d = R * (n > 1 ? 1.6 : 0) * Math.sqrt(r()); chip(g, x + Math.cos(a) * d, y + Math.sin(a) * d, R, cs[r.int(5)], r() * 3); }
  }
  function chip(g, x, y, R, c, rot) {
    g.save(); shadow(g, 'rgba(0,0,0,.6)', R * 0.35, R * 0.08, R * 0.2); g.fillStyle = K(c, 0.35); g.beginPath(); g.arc(x, y + R * 0.08, R, 0, TAU); g.fill(); noShadow(g);
    g.fillStyle = c; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill();
    g.fillStyle = '#fff'; for (let k = 0; k < 6; k++) { const a = (rot || 0) + k / 6 * TAU; g.beginPath(); g.arc(x, y, R, a - 0.2, a + 0.2); g.arc(x, y, R * 0.74, a + 0.2, a - 0.2, true); g.fill(); }
    g.strokeStyle = '#fff'; g.lineWidth = R * 0.05; g.beginPath(); g.arc(x, y, R * 0.64, 0, TAU); g.stroke();
    g.fillStyle = rad(g, x, y, R * 0.6, [L(c, 0.25), c], x - R * 0.2, y - R * 0.2); g.beginPath(); g.arc(x, y, R * 0.56, 0, TAU); g.fill(); g.restore();
  }
  function cardBack(g, x, y, w, rot, c1, c2) {
    at(g, x, y, rot, 1, () => { const h = w * 1.4; g.save(); shadow(g, 'rgba(0,0,0,.5)', w * 0.14, 0, w * 0.06); box(g, -w / 2, -h / 2, w, h, w * 0.09); g.fillStyle = '#fff'; g.fill(); noShadow(g); box(g, -w * 0.43, -h / 2 + w * 0.07, w * 0.86, h - w * 0.14, w * 0.06); g.fillStyle = c1; g.fill(); g.clip(); g.strokeStyle = c2; g.lineWidth = w * 0.035; for (let i = -12; i < 14; i++) { g.beginPath(); g.moveTo(i * w * 0.13, -h); g.lineTo(i * w * 0.13 + h * 2, h); g.moveTo(i * w * 0.13, -h); g.lineTo(i * w * 0.13 - h * 2, h); g.stroke(); } g.restore(); });
  }
  function dreamcatcher(g, x, y, R, r) {
    rope(g, [[x, y - R * 2.2], [x, y - R]], R * 0.06);
    for (let k = -1; k <= 1; k++) { const fx = x + k * R * 0.62, fy = y + Math.sqrt(R * R - (k * R * 0.62) ** 2); rope(g, [[fx, fy], [fx, fy + R * (k ? 0.5 : 0.7)]], R * 0.045); feather(g, fx, fy + R * (k ? 0.5 : 0.7), R * 0.95, Math.PI / 2 + k * 0.14, ['#c9552a', '#2f8f9a', '#d8a13a'][k + 1]); for (const q of [0.15, 0.28]) { g.fillStyle = ['#ff7a3a', '#44d0d0', '#ffd04a'][k + 1]; g.beginPath(); g.arc(fx, fy + R * q, R * 0.05, 0, TAU); g.fill(); } }
    let ring = Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU; return [x + Math.cos(a) * R * 0.95, y + Math.sin(a) * R * 0.95]; });
    g.strokeStyle = 'rgba(240,228,200,.85)'; g.lineWidth = Math.max(1, R * 0.018);
    for (let q = 0; q < 5; q++) { const nx = ring.map((p, i) => { const b = ring[(i + 1) % 12]; return [(p[0] + b[0]) / 2 + (x - (p[0] + b[0]) / 2) * 0.16, (p[1] + b[1]) / 2 + (y - (p[1] + b[1]) / 2) * 0.16]; }); g.beginPath(); ring.forEach((p, i) => { g.moveTo(p[0], p[1]); g.lineTo(nx[i][0], nx[i][1]); const b = ring[(i + 1) % 12]; g.lineTo(b[0], b[1]); }); g.stroke(); ring = nx; }
    g.fillStyle = rad(g, x, y, R * 0.12, ['#a8fff4', '#18a0a0']); g.beginPath(); g.arc(x, y, R * 0.1, 0, TAU); g.fill();
    rope(g, Array.from({ length: 41 }, (_, i) => { const a = i / 40 * TAU; return [x + Math.cos(a) * R, y + Math.sin(a) * R]; }), R * 0.12, '#a5713a');
  }
  function feather(g, x, y, l, ang, c) {
    at(g, x, y, ang, 1, () => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.2, -l * 0.17, l * 0.8, -l * 0.15, l, 0); g.bezierCurveTo(l * 0.8, l * 0.15, l * 0.2, l * 0.17, 0, 0); g.fillStyle = lin(g, 0, 0, l, 0, [L(c, 0.35), c, K(c, 0.45)]); g.fill(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = l * 0.014; g.beginPath(); for (let k = 1; k < 9; k++) { const t = k / 9; g.moveTo(l * t, 0); g.lineTo(l * (t + 0.08), -l * 0.1); g.moveTo(l * t, 0); g.lineTo(l * (t + 0.08), l * 0.1); } g.moveTo(-l * 0.06, 0); g.lineTo(l, 0); g.stroke(); });
  }
  function lollyTree(g, x, y, h, c1, c2) {
    g.strokeStyle = '#fff'; g.lineWidth = h * 0.055; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h * 0.6); g.stroke(); g.strokeStyle = c1; g.setLineDash([h * 0.05, h * 0.07]); g.stroke(); g.setLineDash([]);
    const R = h * 0.27, cy = y - h * 0.72; g.fillStyle = K(c1, 0.3); g.beginPath(); g.arc(x, cy, R * 1.06, 0, TAU); g.fill();
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? c1 : c2; g.beginPath(); g.moveTo(x, cy); const a = i / 12 * TAU; g.quadraticCurveTo(x + Math.cos(a + 0.5) * R * 0.6, cy + Math.sin(a + 0.5) * R * 0.6, x + Math.cos(a) * R, cy + Math.sin(a) * R); g.arc(x, cy, R, a, a + TAU / 12); g.quadraticCurveTo(x + Math.cos(a + TAU / 12 + 0.5) * R * 0.6, cy + Math.sin(a + TAU / 12 + 0.5) * R * 0.6, x, cy); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(x - R * 0.35, cy - R * 0.45, R * 0.32, R * 0.18, -0.6, 0, TAU); g.fill();
  }
  function gumdrop(g, x, y, s, c) { g.fillStyle = lin(g, 0, y - s, 0, y, [L(c, 0.45), c, K(c, 0.25)]); g.beginPath(); g.moveTo(x - s * 0.55, y); g.bezierCurveTo(x - s * 0.5, y - s * 1.2, x + s * 0.5, y - s * 1.2, x + s * 0.55, y); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(x - s * 0.17, y - s * 0.6, s * 0.09, s * 0.2, 0.3, 0, TAU); g.fill(); }
  function rainbow(g, x, y, R, w) { ['#ff5a6a', '#ff9f3a', '#ffe04a', '#5ccf5a', '#4aa8ff', '#a26bff'].forEach((c, i) => { g.strokeStyle = css(c, 0.85); g.lineWidth = w; g.beginPath(); g.arc(x, y, R - i * w * 0.96, Math.PI, TAU); g.stroke(); }); }
  function poly(g, x, y, R, n, rot) { g.beginPath(); for (let i = 0; i < n; i++) { const a = (rot || 0) + i / n * TAU; const px = x + Math.cos(a) * R, py = y + Math.sin(a) * R; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); }
  /** Dreiecksmuster (Low-Poly). */
  function lowpoly(g, w, h, s, cols, r) {
    const nx = Math.ceil(w / s) + 1, ny = Math.ceil(h / s) + 1, p = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) p.push([(i - 0.2) * s + (r() - 0.5) * s * 0.7, (j - 0.2) * s + (r() - 0.5) * s * 0.7]);
    const q = (i, j) => p[j * (nx + 1) + i];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (const t of [[q(i, j), q(i + 1, j), q(i, j + 1)], [q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)]]) {
      g.beginPath(); t.forEach((v, k) => (k ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]))); g.closePath(); g.fillStyle = g.strokeStyle = css(Art.mix(cols[0], cols[1], r())); g.lineWidth = 1; g.fill(); g.stroke();
    }
  }
  function bulbs(g, x, y, w, h, r, step, c, on) {
    const P = []; const per = [[x + r, y, x + w - r, y], [x + w, y + r, x + w, y + h - r], [x + w - r, y + h, x + r, y + h], [x, y + h - r, x, y + r]];
    per.forEach(([a, b, d, e]) => { const l = Math.hypot(d - a, e - b), n = Math.max(1, Math.round(l / step)); for (let i = 0; i <= n; i++) P.push([a + (d - a) * i / n, b + (e - b) * i / n]); });
    P.forEach(([a, b], i) => { const lit = on === false ? i % 2 : 1; if (lit) glow(g, a, b, step * 0.6, c, 0.55); g.fillStyle = lit ? rad(g, a, b, step * 0.22, ['#ffffff', L(c, 0.4), c]) : K(c, 0.5); g.beginPath(); g.arc(a, b, step * 0.17, 0, TAU); g.fill(); });
  }

  window.Deco = { TAU, box, lin, rad, sky, glow, vignette, at, shadow, noShadow, blob, tex, slab, frame, screw, leaf, foliage, palmTop, treeTop, pine, pineRow, flower, tuft, vine, hills, cloud, rays, stars, rockPile, stone, crystal, crystals, torch, fence, crate, barrel, rope, neon, bunting, swoosh, chips, chip, cardBack, dreamcatcher, feather, lollyTree, gumdrop, rainbow, poly, lowpoly, bulbs };
})();
