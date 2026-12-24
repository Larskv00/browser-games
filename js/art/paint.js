/*
 * Paint: Zeichenhilfen für die Echtzeitspiele auf Canvas.
 * Plastische Kugeln, Schiffe, Autos und Vögel werden einmal als kleines Bild gezeichnet und danach nur noch gestempelt,
 * feste Hintergründe liegen in einer eigenen Ebene, die nur bei Größenänderung neu entsteht.
 */
(function () {
  'use strict';
  const L = (c, a) => Art.lighter(c, a), D = (c, a) => Art.darker(c, a);
  const TAU = Math.PI * 2;
  let version = 0;
  const seen = new Set();

  const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  /** Farbe mit Deckkraft. */
  const alpha = (hex, a) => { const n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; };

  /** Figur aus js/art/symbols.js. Ist das Bild noch nicht geladen, wird die Ebene später neu gezeichnet. */
  function sym(g, name, x, y, size, rot) {
    const im = Sym.img(name);
    if (!im.complete || !im.naturalWidth) {
      if (!seen.has(im)) { seen.add(im); im.addEventListener('load', () => { version++; }); }
      return false;
    }
    if (rot) { g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(im, -size / 2, -size / 2, size, size); g.restore(); } else g.drawImage(im, x - size / 2, y - size / 2, size, size);
    return true;
  }

  /** Feste Ebene in den Weltkoordinaten einer Arena: draw(g) malt einmal, der Rückgabewert stempelt sie. */
  function layer(ar, draw) {
    let c = null, key = '';
    return () => {
      const k = ar.canvas.width + 'x' + ar.canvas.height + 'x' + ar.scale + 'v' + version;
      if (k !== key) {
        key = k;
        c = make(ar.canvas.width, ar.canvas.height);
        const g = c.getContext('2d');
        g.setTransform(ar.scale, 0, 0, ar.scale, ar.ox, ar.oy);
        draw(g, { x0: -ar.ox / ar.scale, y0: -ar.oy / ar.scale, x1: (c.width - ar.ox) / ar.scale, y1: (c.height - ar.oy) / ar.scale });
        key = ar.canvas.width + 'x' + ar.canvas.height + 'x' + ar.scale + 'v' + version;
      }
      ar.g.save(); ar.g.setTransform(1, 0, 0, 1, 0, 0); ar.g.drawImage(c, 0, 0); ar.g.restore();
    };
  }

  /** Einmal gezeichnetes Bild: key, halbe Größe in Einheiten, draw(g) um den Mittelpunkt. */
  const cache = new Map();
  function sprite(key, half, draw, px) {
    let c = cache.get(key);
    if (!c) {
      const s = px || 160;
      c = make(s, s);
      const g = c.getContext('2d');
      g.setTransform(s / 2 / half, 0, 0, s / 2 / half, s / 2, s / 2);
      draw(g);
      cache.set(key, c);
    }
    return c;
  }
  const stamp = (g, c, x, y, half, rot) => { if (rot) { g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(c, -half, -half, half * 2, half * 2); g.restore(); } else g.drawImage(c, x - half, y - half, half * 2, half * 2); };

  function rad(g, x, y, r0, x1, y1, r1, stops) { const q = g.createRadialGradient(x, y, r0, x1, y1, r1); stops.forEach(([o, c]) => q.addColorStop(o, c)); return q; }
  function lin(g, x0, y0, x1, y1, stops) { const q = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => q.addColorStop(Array.isArray(c) ? c[0] : i / (stops.length - 1), Array.isArray(c) ? c[1] : c)); return q; }
  const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
  /** Textur mit einer Kachelbreite in Welteinheiten. */
  function tex(g, name, x, y, w, h, tile, rot) { Art.fill(g, name, x, y, w, h, tile / Art.tex(name).width, rot); }

  /** Schrift mit Kontur. */
  function text(g, str, x, y, size, o) {
    const q = o || {};
    g.save();
    g.font = '400 ' + size + 'px "' + (q.font || 'Lilita One') + '", system-ui, sans-serif';
    g.textAlign = q.align || 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (q.edge !== null) { g.strokeStyle = q.edge || '#0b1020'; g.lineWidth = q.w || size * 0.2; g.strokeText(str, x, y); }
    g.fillStyle = q.fill || '#fff'; g.fillText(str, x, y);
    g.restore();
  }

  /** Glänzende Kugel, auf Wunsch mit Zahl. */
  function ballSprite(color, label) {
    return sprite('ball' + color + (label || ''), 1.3, (g) => {
      g.fillStyle = rad(g, 0.1, 0.22, 0.4, 0.1, 0.22, 1.22, [[0, 'rgba(0,0,0,.55)'], [0.7, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,0)']]); circle(g, 0.1, 0.2, 1.2); g.fill();
      g.fillStyle = rad(g, -0.35, -0.42, 0.05, 0, 0, 1, [[0, L(color, 0.7)], [0.35, L(color, 0.18)], [0.68, color], [1, D(color, 0.6)]]); circle(g, 0, 0, 1); g.fill();
      g.strokeStyle = D(color, 0.65); g.lineWidth = 0.05; g.stroke();
      if (label) text(g, label, 0, 0.06, [1.25, 1.15, 0.85, 0.66][Math.min(3, label.length - 1)], { edge: D(color, 0.72), w: 0.24 });
      g.save(); g.translate(-0.3, -0.52); g.rotate(-0.5);
      g.fillStyle = rad(g, 0, 0, 0, 0, 0, 0.45, [[0, 'rgba(255,255,255,.95)'], [1, 'rgba(255,255,255,0)']]); g.scale(1, 0.6); circle(g, 0, 0, 0.45); g.fill(); g.restore();
      g.fillStyle = rad(g, 0.15, 0.68, 0, 0.15, 0.68, 0.5, [[0, 'rgba(255,255,255,.32)'], [1, 'rgba(255,255,255,0)']]); circle(g, 0.15, 0.62, 0.36); g.fill();
    });
  }
  function ball(g, x, y, r, color, label, a) {
    if (a != null) g.globalAlpha = a;
    stamp(g, ballSprite(color, label), x, y, r * 1.3);
    g.globalAlpha = 1;
  }

  /** Neonlinie: heller Kern mit farbigem Schein. path(g) baut den Pfad. */
  function neon(g, color, width, path) {
    g.save(); g.lineJoin = g.lineCap = 'round';
    [[4.2, 0.13], [2.6, 0.25], [1.6, 0.6]].forEach(([k, a]) => { g.strokeStyle = alpha(color, a); g.lineWidth = width * k; g.beginPath(); path(g); g.stroke(); });
    g.strokeStyle = L(color, 0.65); g.lineWidth = width * 0.75; g.beginPath(); path(g); g.stroke();
    g.restore();
  }

  /** Weiche Wolke aus Kreisen. */
  function cloud(g, x, y, s) {
    const parts = [[-1.5, 0.2, 0.7], [-0.7, -0.25, 0.95], [0.35, -0.45, 1.1], [1.25, 0, 0.8], [0, 0.25, 0.9]];
    g.fillStyle = 'rgba(120,170,215,.55)'; parts.forEach(([a, b, r]) => { circle(g, x + a * s, y + (b + 0.16) * s, r * s); g.fill(); });
    g.fillStyle = '#ffffff'; parts.forEach(([a, b, r]) => { circle(g, x + a * s, y + b * s, r * s * 0.96); g.fill(); });
  }

  /** Eckiger Comicvogel, Blick nach rechts. wing: 0 bis 1. */
  function bird(g, x, y, r, color, wing, rot, dead) {
    const w = Math.round(wing * 3) / 3;
    const c = sprite('bird' + color + w + (dead ? 'x' : ''), 2, (q) => {
      q.lineJoin = 'round'; q.lineWidth = 0.14; q.strokeStyle = D(color, 0.7);
      const b = (fill, fn) => { q.beginPath(); fn(); q.fillStyle = fill; q.fill(); q.stroke(); };
      b(D(color, 0.25), () => { q.moveTo(-0.9, -0.1); q.lineTo(-1.75, -0.55); q.lineTo(-1.5, 0); q.lineTo(-1.8, 0.4); q.lineTo(-0.9, 0.35); q.closePath(); });
      b(L(color, 0.2), () => { q.moveTo(-0.25, -0.9); q.quadraticCurveTo(-0.5, -1.55, -0.05, -1.5); q.quadraticCurveTo(0.1, -1.75, 0.3, -1.4); q.lineTo(0.25, -0.9); q.closePath(); });
      b(lin(q, 0, -1, 0, 1, [L(color, 0.45), color, D(color, 0.25)]), () => q.roundRect(-1.08, -1, 2.1, 1.98, 0.52));
      q.save(); q.beginPath(); q.roundRect(-1.08, -1, 2.1, 1.98, 0.52); q.clip(); q.fillStyle = 'rgba(255,255,255,.82)'; q.beginPath(); q.ellipse(0.45, 1.05, 1, 0.72, 0, 0, TAU); q.fill(); q.restore();
      b('#ffc21c', () => { q.moveTo(0.78, 0.02); q.lineTo(1.82, 0.26); q.lineTo(0.78, 0.58); q.closePath(); });
      q.lineWidth = 0.08; q.beginPath(); q.moveTo(0.8, 0.3); q.lineTo(1.6, 0.28); q.stroke(); q.lineWidth = 0.1;
      [[0.18, -0.3, 0.4], [0.82, -0.33, 0.34]].forEach(([ex, ey, er]) => { b('#fff', () => q.arc(ex, ey, er, 0, TAU)); if (dead) { q.save(); q.strokeStyle = '#14182c'; q.beginPath(); [[-1, -1], [1, 1], [NaN, 0], [1, -1], [-1, 1]].reduce((p, [a, d], i) => { if (i === 0 || i === 3) q.moveTo(ex + a * er * 0.4, ey + d * er * 0.4); else if (i !== 2) q.lineTo(ex + a * er * 0.4, ey + d * er * 0.4); return p; }, 0); q.stroke(); q.restore(); } else { q.fillStyle = '#14182c'; circle(q, ex + er * 0.3, ey + 0.03, er * 0.48); q.fill(); q.fillStyle = '#fff'; circle(q, ex + er * 0.42, ey - er * 0.18, er * 0.16); q.fill(); } });
      q.save(); q.translate(-0.45, 0.18); q.rotate(0.5 - w * 1.5); q.lineWidth = 0.12;
      b(lin(q, 0, -0.4, 0, 0.5, [L(color, 0.55), D(color, 0.12)]), () => { q.moveTo(0.35, -0.2); q.quadraticCurveTo(-0.5, -0.6, -1.15, -0.05); q.lineTo(-0.85, 0.14); q.lineTo(-0.98, 0.38); q.lineTo(-0.6, 0.38); q.lineTo(-0.55, 0.6); q.quadraticCurveTo(0.35, 0.6, 0.35, -0.2); q.closePath(); });
      q.restore();
    }, 256);
    stamp(g, c, x, y, r * 2, rot);
  }

  /** Rennwagen von oben, Front nach rechts. */
  function car(g, x, y, len, color, rot) {
    const c = sprite('car' + color, 1.2, (q) => {
      q.lineJoin = 'round';
      q.fillStyle = 'rgba(0,0,0,.45)'; q.beginPath(); q.roundRect(-0.98, -0.42, 2.06, 1.06, 0.25); q.fill();
      q.fillStyle = '#111317'; [[-0.74, -0.56], [-0.74, 0.36], [0.44, -0.54], [0.44, 0.34]].forEach(([a, b]) => { q.beginPath(); q.roundRect(a, b, 0.4, 0.2, 0.05); q.fill(); });
      q.fillStyle = lin(q, 0, -0.5, 0, 0.5, [L(color, 0.5), color, D(color, 0.42)]); q.strokeStyle = D(color, 0.7); q.lineWidth = 0.045;
      q.beginPath(); q.moveTo(-0.96, -0.36); q.quadraticCurveTo(-0.5, -0.47, 0.1, -0.42); q.quadraticCurveTo(0.92, -0.38, 1.02, -0.12); q.quadraticCurveTo(1.06, 0, 1.02, 0.12); q.quadraticCurveTo(0.92, 0.38, 0.1, 0.42); q.quadraticCurveTo(-0.5, 0.47, -0.96, 0.36); q.closePath(); q.fill(); q.stroke();
      q.fillStyle = 'rgba(255,255,255,.92)'; q.fillRect(-0.94, -0.13, 1.94, 0.09); q.fillRect(-0.94, 0.04, 1.94, 0.09);
      q.fillStyle = lin(q, 0, -0.3, 0, 0.3, ['#9fd4f2', '#16222e', '#0c1218']); q.beginPath(); q.moveTo(0.42, -0.27); q.quadraticCurveTo(0.56, 0, 0.42, 0.27); q.lineTo(0.12, 0.23); q.lineTo(0.12, -0.23); q.closePath(); q.fill();
      q.beginPath(); q.moveTo(-0.56, -0.24); q.lineTo(-0.34, -0.2); q.lineTo(-0.34, 0.2); q.lineTo(-0.56, 0.24); q.closePath(); q.fill();
      q.fillStyle = L(color, 0.25); q.beginPath(); q.roundRect(-0.32, -0.23, 0.42, 0.46, 0.08); q.fill();
      q.fillStyle = D(color, 0.35); q.fillRect(-1.06, -0.44, 0.17, 0.88);
      q.fillStyle = '#fff8c8'; [-0.34, 0.2].forEach((b) => { q.beginPath(); q.roundRect(0.84, b, 0.14, 0.14, 0.04); q.fill(); });
      q.fillStyle = '#ff3a2a'; q.fillRect(-0.94, -0.36, 0.06, 0.14); q.fillRect(-0.94, 0.22, 0.06, 0.14);
    }, 200);
    stamp(g, c, x, y, len * 0.6, rot);
  }

  /** Kanonenboot von oben, Bug nach rechts. */
  function ship(g, x, y, r, color, rot) {
    const c = sprite('ship' + color, 1.35, (q) => {
      q.lineJoin = 'round';
      const hull = (k) => { q.beginPath(); q.moveTo(1.2 * k, 0); q.quadraticCurveTo(0.75 * k, -0.5 * k, 0.1 * k, -0.52 * k); q.lineTo(-0.95 * k, -0.42 * k); q.quadraticCurveTo(-1.12 * k, 0, -0.95 * k, 0.42 * k); q.lineTo(0.1 * k, 0.52 * k); q.quadraticCurveTo(0.75 * k, 0.5 * k, 1.2 * k, 0); q.closePath(); };
      q.save(); q.translate(0.06, 0.12); hull(1.02); q.fillStyle = 'rgba(0,10,30,.45)'; q.fill(); q.restore();
      hull(1); q.fillStyle = lin(q, 0, -0.5, 0, 0.5, [L(color, 0.4), color, D(color, 0.45)]); q.fill(); q.strokeStyle = D(color, 0.75); q.lineWidth = 0.06; q.stroke();
      hull(0.74); q.fillStyle = lin(q, 0, -0.4, 0, 0.4, ['#e2b476', '#a87238']); q.fill(); q.strokeStyle = '#5a3412'; q.lineWidth = 0.04; q.stroke();
      q.save(); hull(0.72); q.clip(); q.strokeStyle = 'rgba(70,36,8,.55)'; q.lineWidth = 0.025; for (let k = -0.3; k < 0.4; k += 0.12) { q.beginPath(); q.moveTo(-1, k); q.lineTo(1, k); q.stroke(); } q.restore();
      q.fillStyle = lin(q, 0, -0.1, 0, 0.1, ['#7a828c', '#14181e']); q.beginPath(); q.roundRect(0.18, -0.1, 0.78, 0.2, 0.06); q.fill(); q.fillStyle = '#0c0f14'; q.fillRect(0.9, -0.12, 0.1, 0.24);
      q.fillStyle = lin(q, -0.5, 0, 0.1, 0, ['#d8d2c0', '#ffffff', '#e6e0d0']); q.strokeStyle = '#6a5a40'; q.lineWidth = 0.04;
      q.beginPath(); q.moveTo(-0.32, -0.78); q.quadraticCurveTo(0.2, 0, -0.32, 0.78); q.quadraticCurveTo(-0.12, 0, -0.32, -0.78); q.closePath(); q.fill(); q.stroke();
      q.fillStyle = color; q.beginPath(); q.moveTo(-0.02, -0.17); q.quadraticCurveTo(0.03, 0, -0.02, 0.17); q.lineTo(-0.17, 0.17); q.quadraticCurveTo(-0.12, 0, -0.17, -0.17); q.closePath(); q.fill();
      q.fillStyle = '#5a3412'; circle(q, -0.24, 0, 0.09); q.fill();
    }, 200);
    stamp(g, c, x, y, r * 1.35, rot);
  }

  /** Burg von vorn in der Farbe des Spielers. */
  function castle(g, x, y, r, color, gone) {
    const c = sprite('castle' + color + (gone ? 'x' : ''), 1.4, (q) => {
      q.lineJoin = 'round'; q.strokeStyle = '#2c241a'; q.lineWidth = 0.05;
      const wall = gone ? ['#5a544c', '#3a352f'] : ['#f0e4c8', '#c2a878', '#8c7248'];
      q.fillStyle = 'rgba(0,0,0,.4)'; q.beginPath(); q.ellipse(0.08, 1.02, 1.25, 0.26, 0, 0, TAU); q.fill();
      const block = (a, b, w, h) => { q.fillStyle = lin(q, a, 0, a + w, 0, wall); q.beginPath(); q.rect(a, b, w, h); q.fill(); q.stroke(); };
      const teeth = (a, b, w, k) => { for (let i = 0; i < k; i++) block(a + i * w / (k - 0.5) * 1, b - 0.16, w / (k - 0.5) * 0.5, 0.18); };
      block(-0.72, -0.1, 1.44, 1.1); teeth(-0.72, -0.1, 1.44, 5);
      if (!gone) {
        block(-1.12, -0.45, 0.5, 1.45); block(0.62, -0.45, 0.5, 1.45); block(-0.32, -0.72, 0.64, 1.1);
        const roof = (a, b, w, h) => { q.fillStyle = lin(q, a, 0, a + w, 0, [L(color, 0.4), color, D(color, 0.4)]); q.beginPath(); q.moveTo(a - 0.08, b); q.lineTo(a + w / 2, b - h); q.lineTo(a + w + 0.08, b); q.closePath(); q.fill(); q.stroke(); };
        roof(-1.12, -0.45, 0.5, 0.6); roof(0.62, -0.45, 0.5, 0.6); roof(-0.32, -0.72, 0.64, 0.58);
        q.fillStyle = '#2c241a'; [[-0.92, 0], [0.82, 0], [-0.05, -0.45]].forEach(([a, b]) => { q.beginPath(); q.roundRect(a, b, 0.11, 0.26, 0.05); q.fill(); });
      } else { teeth(-0.5, 0.1, 0.9, 3); }
      q.fillStyle = '#4a2c12'; q.beginPath(); q.moveTo(-0.24, 1); q.lineTo(-0.24, 0.6); q.arc(0, 0.6, 0.24, Math.PI, 0); q.lineTo(0.24, 1); q.closePath(); q.fill(); q.stroke();
      q.strokeStyle = 'rgba(0,0,0,.18)'; q.lineWidth = 0.03; for (let k = 0.1; k < 1; k += 0.18) { q.beginPath(); q.moveTo(-0.7, k); q.lineTo(0.7, k); q.stroke(); }
    }, 220);
    stamp(g, c, x, y, r * 1.4);
  }

  /** Wachturm mit Zinnen und Fahne. */
  function tower(g, x, y, r, color) {
    const c = sprite('tower' + color, 1.5, (q) => {
      q.lineJoin = 'round'; q.strokeStyle = '#1e2226'; q.lineWidth = 0.07;
      q.fillStyle = 'rgba(0,0,0,.4)'; q.beginPath(); q.ellipse(0.1, 1.05, 0.85, 0.22, 0, 0, TAU); q.fill();
      q.fillStyle = lin(q, -0.6, 0, 0.6, 0, ['#e4e8ea', '#a4acb2', '#5c646c']); q.beginPath(); q.moveTo(-0.52, 1.05); q.lineTo(-0.42, -0.2); q.lineTo(0.42, -0.2); q.lineTo(0.52, 1.05); q.closePath(); q.fill(); q.stroke();
      q.fillStyle = lin(q, -0.7, 0, 0.7, 0, ['#f2f4f5', '#b4bcc2', '#666e76']); q.beginPath(); q.moveTo(-0.62, -0.15); q.lineTo(-0.62, -0.7); [-0.62, -0.36, -0.36, -0.13, -0.13, 0.13, 0.13, 0.36, 0.36, 0.62].forEach((a, i) => q.lineTo(a, i % 4 < 2 ? -0.7 : -0.5)); q.lineTo(0.62, -0.15); q.closePath(); q.fill(); q.stroke();
      q.fillStyle = '#1e2226'; q.beginPath(); q.roundRect(-0.1, 0.12, 0.2, 0.42, 0.08); q.fill();
      q.beginPath(); q.moveTo(0, -0.55); q.lineTo(0, -1.4); q.stroke(); q.fillStyle = color; q.beginPath(); q.moveTo(0, -1.4); q.lineTo(0.72, -1.16); q.lineTo(0, -0.92); q.closePath(); q.fill(); q.stroke();
    });
    stamp(g, c, x, y, r * 1.5);
  }

  /** Krieger mit Schild und Schwert oder Schütze mit Bogen. */
  function soldier(g, x, y, r, color, archer) {
    const c = sprite('sol' + color + (archer ? 'a' : 'k'), 1.7, (q) => {
      q.lineJoin = q.lineCap = 'round'; q.strokeStyle = '#1a1612'; q.lineWidth = 0.09;
      const b = (fill, fn) => { q.beginPath(); fn(); q.fillStyle = fill; q.fill(); q.stroke(); };
      q.fillStyle = 'rgba(0,0,0,.4)'; q.beginPath(); q.ellipse(0, 1.18, 0.85, 0.22, 0, 0, TAU); q.fill();
      b('#4a3420', () => { q.rect(-0.42, 0.75, 0.3, 0.42); q.rect(0.12, 0.75, 0.3, 0.42); });
      b(lin(q, 0, -0.1, 0, 0.9, [L(color, 0.3), color, D(color, 0.35)]), () => q.roundRect(-0.56, -0.1, 1.12, 1, 0.25));
      b('#f2c9a0', () => q.arc(0, -0.55, 0.48, 0, TAU));
      if (archer) {
        b(lin(q, 0, -1.2, 0, -0.4, [L(color, 0.2), D(color, 0.4)]), () => { q.moveTo(-0.6, -0.42); q.quadraticCurveTo(-0.6, -1.3, 0.25, -1.28); q.quadraticCurveTo(0.6, -0.9, 0.58, -0.5); q.quadraticCurveTo(0, -0.85, -0.6, -0.42); q.closePath(); });
        q.strokeStyle = '#7a4614'; q.lineWidth = 0.15; q.beginPath(); q.arc(0.55, 0.3, 0.82, -1.15, 1.15); q.stroke(); q.strokeStyle = '#fff'; q.lineWidth = 0.04; q.beginPath(); q.moveTo(0.88, -0.45); q.lineTo(0.88, 1.05); q.stroke();
      } else {
        b(lin(q, -0.5, 0, 0.5, 0, ['#f6f8fa', '#aab2ba', '#5f6870']), () => { q.moveTo(-0.55, -0.42); q.arc(0, -0.6, 0.57, Math.PI, 0); q.lineTo(0.55, -0.42); q.closePath(); });
        b(color, () => { q.moveTo(-0.06, -1.15); q.quadraticCurveTo(-0.5, -1.6, -0.75, -1.05); q.quadraticCurveTo(-0.4, -1.15, -0.06, -1.05); q.closePath(); });
        b('#e6ecf2', () => { q.moveTo(0.82, 0.4); q.lineTo(1.0, -0.95); q.lineTo(1.18, 0.4); q.closePath(); }); b('#c9962c', () => q.rect(0.7, 0.4, 0.6, 0.14));
        b(lin(q, -0.9, 0, 0, 0, ['#fff', L(color, 0.25), D(color, 0.3)]), () => { q.moveTo(-1.02, 0); q.lineTo(-0.2, 0); q.lineTo(-0.2, 0.5); q.quadraticCurveTo(-0.3, 0.9, -0.61, 1.05); q.quadraticCurveTo(-0.92, 0.9, -1.02, 0.5); q.closePath(); });
      }
    });
    stamp(g, c, x, y, r * 1.7);
  }

  window.Paint = { make, alpha, sym, layer, sprite, stamp, rad, lin, circle, tex, text, ball, ballSprite, neon, cloud, bird, car, ship, castle, tower, soldier };
})();
