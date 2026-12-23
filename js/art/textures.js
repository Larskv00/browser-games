/*
 * Art: gemalte Oberflächen für den Tisch (Holz, Filz, Stein, Sand, Wasser, Leder, Metall ...).
 * Alles entsteht im Browser aus Rauschen und Zeichenbefehlen, es gibt keine Bilddateien.
 *  - Art.tex(name)      kachelbare Canvas-Textur (wird einmal erzeugt und gemerkt)
 *  - Art.use(names...)  legt die Texturen als CSS-Variablen --tex-<name> ab
 *  - Art.fill(g, name, x, y, w, h, scale)  füllt eine Fläche mit einer Textur
 */
(function () {
  'use strict';
  const N = 512;

  /* ------------------------------------------------------------- Farben */
  function hex(c) {
    if (Array.isArray(c)) return c;
    const s = c.replace('#', '');
    const v = parseInt(s.length === 3 ? s.replace(/./g, '$&$&') : s, 16);
    return [v >> 16 & 255, v >> 8 & 255, v & 255];
  }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => { a = hex(a); b = hex(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  const css = (c, a) => { c = hex(c); return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : a) + ')'; };
  const light = (c, t) => css(mix(c, '#ffffff', t));
  const dark = (c, t) => css(mix(c, '#000000', t));
  const toHex = (c) => '#' + hex(c).map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  const lighter = (c, t) => toHex(mix(c, '#ffffff', t));
  const darker = (c, t) => toHex(mix(c, '#000000', t));

  /* ------------------------------------------------------------ Rauschen */
  /** Kachelbares Wertrauschen mit cx * cy Zellen. */
  function noise(cx, cy, seed) {
    const r = U.rng(seed);
    const lat = new Float32Array(cx * cy);
    for (let i = 0; i < lat.length; i++) lat[i] = r();
    const out = new Float32Array(N * N);
    const x0 = new Int32Array(N), x1 = new Int32Array(N), fx = new Float32Array(N);
    for (let x = 0; x < N; x++) {
      const u = x / N * cx, i = Math.floor(u), f = u - i;
      x0[x] = i % cx; x1[x] = (i + 1) % cx; fx[x] = f * f * (3 - 2 * f);
    }
    for (let y = 0; y < N; y++) {
      const v = y / N * cy, j = Math.floor(v), f = v - j, fy = f * f * (3 - 2 * f);
      const a = (j % cy) * cx, b = ((j + 1) % cy) * cx;
      for (let x = 0; x < N; x++) {
        const t = fx[x];
        const p = lat[a + x0[x]] + (lat[a + x1[x]] - lat[a + x0[x]]) * t;
        const q = lat[b + x0[x]] + (lat[b + x1[x]] - lat[b + x0[x]]) * t;
        out[y * N + x] = p + (q - p) * fy;
      }
    }
    return out;
  }
  function fbm(cx, cy, oct, seed, gain) {
    gain = gain || 0.5;
    const out = new Float32Array(N * N);
    let amp = 1, sum = 0;
    for (let o = 0; o < oct; o++) {
      if (cx > N / 2 && cy > N / 2) break;
      const n = noise(Math.min(cx, N), Math.min(cy, N), seed + o * 17);
      for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
      sum += amp; amp *= gain; cx *= 2; cy *= 2;
    }
    for (let i = 0; i < out.length; i++) out[i] /= sum;
    return out;
  }
  /** Zellrauschen: { f1, f2, id } für c * c Zellen, kachelbar. */
  function worley(c, seed, jitter) {
    const r = U.rng(seed);
    const j = jitter == null ? 1 : jitter;
    const px = new Float32Array(c * c), py = new Float32Array(c * c);
    for (let i = 0; i < c * c; i++) { px[i] = 0.5 + (r() - 0.5) * j; py[i] = 0.5 + (r() - 0.5) * j; }
    const f1 = new Float32Array(N * N), f2 = new Float32Array(N * N), id = new Uint16Array(N * N);
    const s = c / N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x * s, v = y * s, cu = Math.floor(u), cv = Math.floor(v);
      let a = 9, b = 9, k = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const gx = cu + dx, gy = cv + dy;
        const q = ((gy + c) % c) * c + (gx + c) % c;
        const ex = gx + px[q] - u, ey = gy + py[q] - v;
        const d = ex * ex + ey * ey;
        if (d < a) { b = a; a = d; k = q; } else if (d < b) b = d;
      }
      const i = y * N + x;
      f1[i] = Math.sqrt(a); f2[i] = Math.sqrt(b); id[i] = k;
    }
    return { f1, f2, id };
  }

  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  /** Bild aus einer Pixelfunktion fn(i, x, y, out). */
  function paint(fn) {
    const c = canvas(N, N), g = c.getContext('2d');
    const im = g.createImageData(N, N), d = im.data;
    const o = [0, 0, 0];
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
      fn(i, x, y, o);
      const k = i * 4;
      d[k] = o[0]; d[k + 1] = o[1]; d[k + 2] = o[2]; d[k + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return c;
  }
  /** Farbverlauf aus Stützstellen [[t, farbe], ...] als Tabelle. */
  function ramp(stops) {
    const t = new Float32Array(256 * 3);
    const s = stops.map(([p, c]) => [p, hex(c)]);
    for (let i = 0; i < 256; i++) {
      const v = i / 255;
      let k = 0;
      while (k < s.length - 2 && v > s[k + 1][0]) k++;
      const a = s[k], b = s[Math.min(k + 1, s.length - 1)];
      const f = clamp((v - a[0]) / Math.max(1e-6, b[0] - a[0]), 0, 1);
      for (let q = 0; q < 3; q++) t[i * 3 + q] = a[1][q] + (b[1][q] - a[1][q]) * f;
    }
    return t;
  }
  /** Höhenfeld als beleuchtetes Relief. */
  function relief(h, stops, depth, shadeFn) {
    const R = ramp(stops);
    return paint((i, x, y, o) => {
      const l = h[y * N + (x + N - 1) % N], r = h[y * N + (x + 1) % N];
      const u = h[((y + N - 1) % N) * N + x], d = h[((y + 1) % N) * N + x];
      const s = 1 + clamp(((l - r) + (u - d)) * -depth, -0.75, 0.75);
      const k = (clamp(h[i], 0, 1) * 255 | 0) * 3;
      const m = shadeFn ? shadeFn(i, x, y) : 1;
      o[0] = R[k] * s * m; o[1] = R[k + 1] * s * m; o[2] = R[k + 2] * s * m;
    });
  }

  /* ------------------------------------------------------------ Texturen */
  function wood(cols, seed, planks, gap) {
    // Maserung: stark gestrecktes Rauschen, dazu Jahresringe
    const a = fbm(3, 90, 3, seed), b = fbm(2, 9, 3, seed + 5), fine = noise(20, 256, seed + 9);
    const R = ramp(cols);
    const r = U.rng(seed + 3);
    const P = planks || 0;
    const tone = Array.from({ length: Math.max(1, P) }, () => r() * 0.3 - 0.15);
    const off = Array.from({ length: Math.max(1, P) }, () => r.int(N));
    const cut = Array.from({ length: Math.max(1, P) }, () => r.int(N));
    return paint((i, x, y, o) => {
      const p = P ? Math.floor(y / N * P) : 0;
      const k = y * N + (x + off[p]) % N;
      const ring = 0.5 + 0.5 * Math.sin((y / N * 26 + b[k] * 11) * 2.2);
      const v = clamp(a[k] * 0.62 + ring * 0.2 + fine[k] * 0.2 + tone[p], 0, 1);
      const q = (v * 255 | 0) * 3;
      let s = 1;
      if (P) {
        const ph = N / P, yy = y - p * ph, g = gap || 3;
        if (yy < g) s = 0.28; else if (yy < g + 2) s = 1.25; else if (yy > ph - 3) s = 0.66;
        const cx = Math.abs(x - cut[p]);
        if (cx < 1.5) s = 0.35;
        const nail = Math.min(Math.hypot(cx - 9, yy - 11), Math.hypot(cx - 9, yy - ph + 9));
        if (nail < 2.6) s = 0.4;
      }
      o[0] = R[q] * s; o[1] = R[q + 1] * s; o[2] = R[q + 2] * s;
    });
  }
  function felt(color, seed) {
    const a = noise(256, 256, seed), b = noise(128, 256, seed + 1), c = fbm(4, 4, 3, seed + 2);
    const C = hex(color);
    return paint((i, x, y, o) => {
      const s = 0.86 + (a[i] - 0.5) * 0.22 + (b[i] - 0.5) * 0.16 + (c[i] - 0.5) * 0.18 + 0.14;
      o[0] = C[0] * s; o[1] = C[1] * s; o[2] = C[2] * s;
    });
  }
  function grass(base, blades, seed, count) {
    const f = fbm(7, 7, 5, seed, 0.75);
    const R = ramp([[0, darker(base, 0.3)], [0.5, base], [1, lighter(base, 0.16)]]);
    const c = paint((i, x, y, o) => { const k = (clamp((f[i] - 0.5) * 1.25 + 0.5, 0, 1) * 255 | 0) * 3; o[0] = R[k]; o[1] = R[k + 1]; o[2] = R[k + 2]; });
    const g = c.getContext('2d'), r = U.rng(seed + 4);
    g.lineCap = 'round';
    for (let k = 0; k < (count || 5200); k++) {
      const x = r() * N, y = r() * N, l = 5 + r() * 9, dx = (r() - 0.5) * 8;
      g.strokeStyle = css(blades[r.int(blades.length)], 0.28 + r() * 0.5);
      g.lineWidth = 0.8 + r() * 1.3;
      for (const ox of x < 12 ? [0, N] : x > N - 12 ? [0, -N] : [0]) for (const oy of y < 16 ? [0, N] : [0]) {
        g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + dx * 0.3, y + oy - l * 0.6, x + ox + dx, y + oy - l); g.stroke();
      }
    }
    return c;
  }
  function sand(stops, seed) {
    const a = fbm(4, 6, 4, seed), b = noise(256, 256, seed + 1), d = fbm(3, 22, 2, seed + 7);
    const h = new Float32Array(N * N);
    for (let i = 0; i < h.length; i++) h[i] = a[i] * 0.5 + d[i] * 0.32 + b[i] * 0.18;
    return relief(h, stops, 2.4);
  }
  function rock(stops, seed, depth) {
    const h = fbm(6, 6, 6, seed, 0.72);
    for (let i = 0; i < h.length; i++) h[i] = clamp((h[i] - 0.5) * 1.9 + 0.5, 0, 1);
    return relief(h, stops, depth || 5);
  }
  /** Pflaster oder Kiesel aus Zellrauschen. */
  function cobble(stops, c, seed, gap, jitter) {
    const w = worley(c, seed, jitter == null ? 0.75 : jitter), n = fbm(8, 8, 4, seed + 3);
    const r = U.rng(seed + 8);
    const tone = Array.from({ length: c * c }, () => 0.82 + r() * 0.36);
    const h = new Float32Array(N * N);
    for (let i = 0; i < h.length; i++) {
      const e = clamp((w.f2[i] - w.f1[i] - (gap || 0.08)) * 3.2, 0, 1);
      h[i] = e === 0 ? n[i] * 0.12 : 0.2 + Math.sqrt(e) * 0.5 + n[i] * 0.3;
    }
    return relief(h, stops, 3.2, (i) => tone[w.id[i]]);
  }
  function cracked(stops, c, seed) {
    const w = worley(c, seed, 1), n = fbm(6, 6, 4, seed + 3);
    const h = new Float32Array(N * N);
    for (let i = 0; i < h.length; i++) { const e = clamp((w.f2[i] - w.f1[i] - 0.03) * 7, 0, 1); h[i] = e * (0.55 + n[i] * 0.45); }
    return relief(h, stops, 2.2);
  }
  function water(stops, c, seed) {
    const w = worley(c, seed, 1), w2 = worley(Math.round(c * 1.7), seed + 5, 1), n = fbm(3, 3, 3, seed + 2);
    const R = ramp(stops);
    return paint((i, x, y, o) => {
      const e = Math.pow(1 - clamp((w.f2[i] - w.f1[i]) * 2.2, 0, 1), 3) * 0.75 + Math.pow(1 - clamp((w2.f2[i] - w2.f1[i]) * 2, 0, 1), 3) * 0.35;
      const k = (clamp(n[i] * 0.55 + e * 0.5, 0, 1) * 255 | 0) * 3;
      o[0] = R[k]; o[1] = R[k + 1]; o[2] = R[k + 2];
    });
  }
  function leather(stops, seed) {
    const w = worley(46, seed, 1), n = fbm(5, 5, 4, seed + 2);
    const h = new Float32Array(N * N);
    for (let i = 0; i < h.length; i++) h[i] = clamp((w.f2[i] - w.f1[i]) * 0.9, 0, 0.55) + n[i] * 0.45;
    return relief(h, stops, 1.9);
  }
  function metal(stops, seed, plain) {
    const a = noise(4, 512, seed), b = fbm(3, 3, 3, seed + 2), c = noise(2, 256, seed + 3);
    const R = ramp(stops);
    return paint((i, x, y, o) => {
      const v = plain ? 0.5 + (b[i] - 0.5) * 0.7 + (a[i] - 0.5) * 0.12 : 0.5 + (a[i] - 0.5) * 0.45 + (c[i] - 0.5) * 0.3 + (b[i] - 0.5) * 0.5;
      const k = (clamp(v, 0, 1) * 255 | 0) * 3;
      o[0] = R[k]; o[1] = R[k + 1]; o[2] = R[k + 2];
    });
  }
  function soft(stops, cells, oct, seed, contrast) {
    const f = fbm(cells, cells, oct, seed, 0.55), R = ramp(stops);
    return paint((i, x, y, o) => { const k = (clamp((f[i] - 0.5) * (contrast || 2) + 0.5, 0, 1) * 255 | 0) * 3; o[0] = R[k]; o[1] = R[k + 1]; o[2] = R[k + 2]; });
  }
  function satin(stops, seed) {
    const f = fbm(3, 3, 2, seed), R = ramp(stops);
    return paint((i, x, y, o) => {
      const v = 0.5 + 0.5 * Math.sin((f[i] * 16 + (x + y) / N * Math.PI * 4));
      const k = (Math.pow(v, 1.6) * 255 | 0) * 3; o[0] = R[k]; o[1] = R[k + 1]; o[2] = R[k + 2];
    });
  }
  /** Mauerwerk aus versetzten Quadern. */
  function blocks(stops, rows, cols, seed, bevel) {
    const n = fbm(6, 6, 5, seed), r = U.rng(seed);
    const tone = Array.from({ length: rows * (cols + 1) }, () => 0.8 + r() * 0.4);
    const bh = N / rows, bw = N / cols, h = new Float32Array(N * N), id = new Uint16Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const row = Math.floor(y / bh), sx = (x + (row % 2 ? bw / 2 : 0)) % N, col = Math.floor(sx / bw);
      const i = y * N + x;
      const ex = Math.min(sx - col * bw, (col + 1) * bw - sx), ey = Math.min(y - row * bh, (row + 1) * bh - y);
      const wob = (n[i] - 0.5) * 7;
      const e = clamp((Math.min(ex, ey) + wob - 2) / (bevel || 6), 0, 1);
      h[i] = e * 0.55 + n[i] * 0.4; id[i] = row * (cols + 1) + col;
    }
    return relief(h, stops, 2.6, (i) => tone[id[i]]);
  }
  function drawn(bg, fn) {
    const c = canvas(N, N), g = c.getContext('2d');
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, N, N); }
    fn(g, U.rng(77));
    return c;
  }

  const T = {
    /* Holz */
    wood: () => wood([[0, '#4a2510'], [0.5, '#8a5024'], [1, '#c08146']], 11, 5),
    woodred: () => wood([[0, '#35100a'], [0.5, '#7a2d18'], [1, '#b35a34']], 12, 5),
    wooddark: () => wood([[0, '#1d0f08'], [0.5, '#40240f'], [1, '#6b4322']], 13, 5),
    woodlight: () => wood([[0, '#a06a30'], [0.5, '#cf9a55'], [1, '#efc98a']], 14, 5),
    woodgray: () => wood([[0, '#5a4c3e'], [0.5, '#93836f'], [1, '#c3b69f']], 15, 6),
    grain: () => wood([[0, '#7d4519'], [0.5, '#b87635'], [1, '#e0a862']], 16, 0),
    graindark: () => wood([[0, '#2a1409'], [0.5, '#54290f'], [1, '#7f461f']], 17, 0),
    grainred: () => wood([[0, '#3e0f0a'], [0.5, '#7e2414'], [1, '#ad4a2a']], 18, 0),
    bamboo: () => drawn('#5d6b1f', (g) => {
      const n = 10, w = N / n;
      for (let i = 0; i < n; i++) {
        const gr = g.createLinearGradient(i * w, 0, (i + 1) * w, 0);
        gr.addColorStop(0, '#4c4a12'); gr.addColorStop(0.3, '#d9c96a'); gr.addColorStop(0.55, '#b9a344'); gr.addColorStop(1, '#4a3f10');
        g.fillStyle = gr; g.fillRect(i * w, 0, w, N);
        for (let k = 0; k < 3; k++) { const y = ((k + (i % 3) / 3) * N / 3) % N; g.fillStyle = 'rgba(50,40,5,.65)'; g.fillRect(i * w, y, w, 3); g.fillStyle = 'rgba(255,250,190,.5)'; g.fillRect(i * w + 2, y + 3, w - 4, 3); }
      }
    }),
    /* Stoff */
    felt: () => felt('#1d7a3f', 21),
    feltlight: () => felt('#3f9a4b', 22),
    feltdark: () => felt('#0f4a2c', 23),
    feltblue: () => felt('#1c4f8f', 24),
    feltred: () => felt('#8e1f2d', 25),
    feltteal: () => felt('#17484a', 26),
    satinblue: () => satin([[0, '#050f33'], [0.5, '#0d2468'], [1, '#2c55b5']], 27),
    check: () => drawn('#ffffff', (g) => {
      const s = N / 8;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        g.fillStyle = (x % 2 && y % 2) ? '#2f6fc4' : (x % 2 || y % 2) ? '#9dc3ee' : '#fdfefe';
        g.fillRect(x * s, y * s, s, s);
      }
      weave(g, 0.1);
    }),
    checkyellow: () => drawn('#ffffff', (g) => {
      const s = N / 8;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        g.fillStyle = (x % 2 && y % 2) ? '#eeb21c' : (x % 2 || y % 2) ? '#f8dc83' : '#fffdf4';
        g.fillRect(x * s, y * s, s, s);
      }
      weave(g, 0.1);
    }),
    /* Boden */
    grass: () => grass('#4c8f2f', ['#2f6b1d', '#6fb63d', '#8fd14f', '#3b7a22', '#a5dd62'], 31),
    grassdark: () => grass('#27541f', ['#173b12', '#3c7a2a', '#4f9235', '#1f4a17'], 32),
    grasslight: () => grass('#7cc13a', ['#5da426', '#9bdc52', '#b7ec6f', '#6bb42e'], 33),
    sand: () => sand([[0, '#c79a58'], [0.5, '#ecc988'], [1, '#fdeabb']], 34),
    sandstone: () => blocks([[0, '#4a2f14'], [0.35, '#a87d43'], [0.7, '#d5ac69'], [1, '#f0d69c']], 5, 4, 35),
    dirt: () => rock([[0, '#2c1a0d'], [0.5, '#5d3d20'], [1, '#8f6a3d']], 36, 4),
    rock: () => rock([[0, '#26262b'], [0.5, '#60606a'], [1, '#9b9ba6']], 37, 5),
    rockbrown: () => rock([[0, '#2d1e14'], [0.5, '#6b4b33'], [1, '#a78360']], 38, 5),
    rockblack: () => rock([[0, '#070709'], [0.5, '#1d1c22'], [1, '#403d49']], 39, 5),
    rockred: () => rock([[0, '#4a1c0c'], [0.5, '#a1522a'], [1, '#dd9155']], 40, 5),
    cobble: () => cobble([[0, '#202022'], [0.3, '#54545a'], [0.7, '#8c8c94'], [1, '#c4c4ca']], 9, 41),
    pebbles: () => cobble([[0, '#2b2a24'], [0.3, '#716c5d'], [0.7, '#a9a28e'], [1, '#d8d2be']], 16, 42, 0.12),
    cracked: () => cracked([[0, '#5a3b22'], [0.4, '#a8764a'], [1, '#e2b984']], 7, 43),
    asphalt: () => sand([[0, '#1b1c1f'], [0.5, '#34363b'], [1, '#565961']], 44),
    blocksgray: () => blocks([[0, '#1a1b20'], [0.35, '#565963'], [0.7, '#868a96'], [1, '#b9bdc8']], 4, 3, 45, 10),
    blocksnight: () => blocks([[0, '#0a0f1f'], [0.35, '#28324f'], [0.7, '#465276'], [1, '#6f7ca3']], 4, 4, 46, 8),
    paving: () => blocks([[0, '#4c4a45'], [0.35, '#8d8a82'], [0.7, '#b5b2a8'], [1, '#d6d3c8']], 4, 4, 47, 7),
    lava: () => cracked([[0, '#ffdc4a'], [0.12, '#ff7a18'], [0.3, '#8c1d08'], [0.6, '#2b0d08'], [1, '#3a1a12']], 6, 48),
    ice: () => cracked([[0, '#e8fbff'], [0.2, '#a9e2f7'], [0.6, '#6fbfe6'], [1, '#cdf0fb']], 6, 49),
    /* Wasser */
    water: () => water([[0, '#0a4f86'], [0.4, '#1481bd'], [0.7, '#35b1dd'], [1, '#d3f5fd']], 8, 51),
    lagoon: () => water([[0, '#0f8fa8'], [0.4, '#22b8c4'], [0.7, '#5fdcd8'], [1, '#f0fffa']], 8, 52),
    sea: () => water([[0, '#04203b'], [0.4, '#0a3c63'], [0.7, '#14608c'], [1, '#7fc3dc']], 7, 53),
    seagray: () => water([[0, '#0c1c26'], [0.4, '#1c3a49'], [0.7, '#35596a'], [1, '#a9c4cd']], 7, 54),
    /* Leder, Papier, Metall */
    leather: () => leather([[0, '#1c0d06'], [0.4, '#4b2712'], [0.8, '#7b4825'], [1, '#a06a3d']], 61),
    leatherblack: () => leather([[0, '#050506'], [0.4, '#17181b'], [0.8, '#2f3136'], [1, '#4d5058']], 62),
    leatherblue: () => leather([[0, '#0d1420'], [0.4, '#26364c'], [0.8, '#40536e'], [1, '#6b7f9b']], 63),
    paper: () => soft([[0, '#c9a56a'], [0.35, '#e8cf9b'], [0.7, '#f6e6bf'], [1, '#fdf3d8']], 4, 6, 64, 1.7),
    metal: () => metal([[0, '#5d646d'], [0.5, '#9aa2ab'], [1, '#d8dde2']], 65),
    metaldark: () => metal([[0, '#14171b'], [0.5, '#2f353c'], [1, '#59626c']], 66),
    metalblue: () => metal([[0, '#1a2636'], [0.5, '#3b4f66'], [1, '#7f97b0']], 67),
    metalbronze: () => metal([[0, '#2d1a0c'], [0.5, '#6d451f'], [1, '#b98647']], 68),
    metallight: () => metal([[0, '#8b9198'], [0.5, '#c3c8cd'], [1, '#f1f4f6']], 69, true),
    chalk: () => soft([[0, '#142b22'], [0.5, '#1c3b2e'], [1, '#2b5140']], 5, 6, 70, 1.4),
    /* Himmel und Licht */
    nebula: () => soft([[0, '#05020b'], [0.35, '#1a0d26'], [0.6, '#4a2440'], [0.8, '#8c4a3e'], [1, '#e0a06a']], 3, 6, 81, 1.7),
    galaxy: () => soft([[0, '#020308'], [0.4, '#07102a'], [0.65, '#1b2563'], [0.85, '#5a3a94'], [1, '#c26fc0']], 3, 6, 82, 1.7),
    plasma: () => soft([[0, '#14022b'], [0.4, '#4b0f6b'], [0.65, '#a4238f'], [0.85, '#ff5db0'], [1, '#ffd0ee']], 3, 3, 83, 1.8),
    fire: () => soft([[0, '#3a0202'], [0.35, '#a01205'], [0.6, '#f0500b'], [0.8, '#ffb020'], [1, '#fff2a0']], 3, 5, 84, 1.9),
    /* Gezeichnete Muster */
    circuit: () => drawn('#062a33', (g, r) => {
      const s = 32;
      for (let k = 0; k < 90; k++) {
        let x = r.int(16) * s, y = r.int(16) * s;
        g.strokeStyle = r() < 0.25 ? 'rgba(60,220,210,.5)' : 'rgba(26,120,124,.75)'; g.lineWidth = r() < 0.3 ? 5 : 2.5;
        g.beginPath(); g.moveTo(x, y);
        for (let q = 0; q < 4; q++) { const d = r.int(4); x += [s, -s, 0, s][d]; y += [0, 0, s, s][d]; g.lineTo(x, y); }
        g.stroke();
        g.fillStyle = '#2aa3a0'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.fillStyle = '#04181d'; g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill();
      }
      for (let k = 0; k < 7; k++) { const x = r.int(13) * s, y = r.int(13) * s, w = s * (1 + r.int(2)); g.fillStyle = '#041a20'; g.fillRect(x, y, w, s * 1.4); g.strokeStyle = '#0f4c50'; g.lineWidth = 2; g.strokeRect(x, y, w, s * 1.4); }
    }),
    mesh: () => drawn('#0b0c0e', (g) => {
      const s = 16;
      for (let y = 0; y < 32; y++) for (let x = 0; x < 33; x++) { g.fillStyle = '#1b1d21'; g.beginPath(); g.arc(x * s + (y % 2 ? s / 2 : 0), y * s, 5.4, 0, 7); g.fill(); g.fillStyle = '#050506'; g.beginPath(); g.arc(x * s + (y % 2 ? s / 2 : 0), y * s + 1, 4.4, 0, 7); g.fill(); }
    }),
    hazard: () => drawn('#f6c515', (g) => {
      g.fillStyle = '#17171a';
      for (let k = -4; k < 8; k++) { g.beginPath(); const x = k * 128; g.moveTo(x, 0); g.lineTo(x + 64, 0); g.lineTo(x + 64 + N, N); g.lineTo(x + N, N); g.fill(); }
      const d = g; d.globalAlpha = 0.25; const r = U.rng(5); for (let k = 0; k < 500; k++) { d.fillStyle = r() < 0.5 ? '#000' : '#fff'; d.fillRect(r() * N, r() * N, r() * 14, 1.5); } d.globalAlpha = 1;
    }),
    graffiti: () => {
      const base = T.asphalt(), g = base.getContext('2d'), r = U.rng(9);
      const cols = ['#ff7a1a', '#e42b2b', '#ffb52e', '#7a1020'];
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (let k = 0; k < 9; k++) {
        g.globalAlpha = 0.55; g.strokeStyle = cols[k % 4]; g.lineWidth = 14 + r() * 20;
        const x = r() * N, y = r() * N;
        g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + (r() - 0.5) * 300, y + (r() - 0.5) * 300, x + (r() - 0.5) * 300, y + (r() - 0.5) * 300, x + (r() - 0.5) * 260, y + (r() - 0.5) * 260); g.stroke();
        g.globalAlpha = 0.18; for (let q = 0; q < 40; q++) { g.fillStyle = cols[k % 4]; g.beginPath(); g.arc(x + (r() - 0.5) * 160, y + (r() - 0.5) * 160, r() * 4, 0, 7); g.fill(); }
      }
      g.globalAlpha = 1;
      return base;
    },
    knit: () => drawn('#ffffff', (g) => {
      const w = 32, h = 24;
      for (let y = -1; y < N / h + 1; y++) for (let x = 0; x < N / w; x++) {
        for (const m of [0, 1]) {
          g.save(); g.translate(x * w + w / 2, y * h); if (m) g.scale(-1, 1);
          g.fillStyle = 'rgba(0,0,0,.20)'; g.beginPath(); g.ellipse(8, 14, 6.5, 14, 0.5, 0, 7); g.fill();
          g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(7, 12, 5, 12, 0.5, 0, 7); g.fill(); g.restore();
        }
      }
    }),
  };
  function weave(g, a) {
    g.fillStyle = 'rgba(0,0,0,' + a + ')';
    for (let y = 0; y < N; y += 4) g.fillRect(0, y, N, 1);
    for (let x = 0; x < N; x += 4) g.fillRect(x, 0, 1, N);
  }

  const cache = {}, urls = {};
  function tex(name) { if (!cache[name]) { if (!T[name]) throw new Error('Unbekannte Textur ' + name); cache[name] = T[name](); } return cache[name]; }
  function url(name) { return urls[name] || (urls[name] = 'url(' + tex(name).toDataURL('image/jpeg', 0.86) + ')'); }
  function use(...names) { names.forEach((n) => { if (n && !urls[n]) document.documentElement.style.setProperty('--tex-' + n, url(n)); }); }
  function pattern(g, name, scale, rot) {
    const p = g.createPattern(tex(name), 'repeat');
    const m = new DOMMatrix(); if (rot) m.rotateSelf(rot); m.scaleSelf(scale || 0.6);
    p.setTransform(m);
    return p;
  }
  function fill(g, name, x, y, w, h, scale, rot) { g.save(); g.fillStyle = pattern(g, name, scale, rot); g.fillRect(x, y, w, h); g.restore(); }

  window.Art = { tex, url, use, pattern, fill, canvas, hex, mix, css, light, dark, lighter, darker, clamp, names: Object.keys(T) };
})();
