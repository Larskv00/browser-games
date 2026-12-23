/*
 * Letters: Schriftzüge für die Spiel-Logos.
 * Mit { font: 'lilita' } wird eine eingebettete freie Schrift gesetzt, sonst eigene Buchstaben aus Strichen:
 * Jeder Buchstabe ist ein Pfad auf einem 100er-Raster. Aus demselben Gerüst entstehen
 * je nach Stil runde Comic-Buchstaben, Neonröhren, Steinblöcke, Holzbretter und so weiter.
 *   Letters.mark('Farbflut', { style: 'comic', fill: ['#ffe14a', '#ff8a00'] }) liefert { svg, w, h }
 */
(function () {
  'use strict';
  const O = 'M33 0C12 0 0 20 0 50C0 80 12 100 33 100C54 100 66 80 66 50C66 20 54 0 33 0Z';
  const G = {
    A: [60, 'M0 100L30 0L60 100M12 66H48'],
    B: [56, 'M0 0V100H28C46 100 56 90 56 74C56 58 46 49 28 49H0M0 0H25C42 0 51 9 51 24C51 40 42 49 25 49'],
    C: [60, 'M60 22C54 7 44 0 32 0C12 0 0 20 0 50C0 80 12 100 32 100C44 100 54 93 60 78'],
    D: [60, 'M0 0V100H22C47 100 60 80 60 50C60 20 47 0 22 0Z'],
    E: [48, 'M48 0H0V100H48M0 49H40'],
    F: [46, 'M46 0H0V100M0 49H38'],
    G: [62, 'M60 22C54 7 44 0 32 0C12 0 0 20 0 50C0 80 12 100 32 100C50 100 62 88 62 56H36'],
    H: [58, 'M0 0V100M58 0V100M0 49H58'],
    I: [0, 'M0 0V100'],
    J: [40, 'M40 0V68C40 90 33 100 20 100C8 100 0 92 0 76'],
    K: [56, 'M0 0V100M54 0L0 58M18 40L56 100'],
    L: [46, 'M0 0V100H46'],
    M: [70, 'M0 100V0L35 58L70 0V100'],
    N: [58, 'M0 100V0L58 100V0'],
    O: [66, O],
    P: [54, 'M0 100V0H28C46 0 54 12 54 29C54 46 46 58 28 58H0'],
    Q: [66, O + 'M42 70L68 104'],
    R: [56, 'M0 100V0H28C45 0 53 11 53 27C53 43 45 54 28 54H0M27 54L56 100'],
    S: [55, 'M52 18C46 5 38 0 27 0C11 0 2 10 2 25C2 42 14 46 28 50C44 55 55 60 55 76C55 91 44 100 28 100C14 100 5 94 0 80'],
    T: [58, 'M0 0H58M29 0V100'],
    U: [58, 'M0 0V64C0 88 12 100 29 100C46 100 58 88 58 64V0'],
    V: [60, 'M0 0L30 100L60 0'],
    W: [84, 'M0 0L20 100L42 26L64 100L84 0'],
    X: [58, 'M0 0L58 100M58 0L0 100'],
    Y: [58, 'M0 0L29 50L58 0M29 50V100'],
    Z: [54, 'M0 0H54L0 100H54'],
    'ß': [54, 'M0 100V26C0 8 11 0 25 0C41 0 49 10 49 23C49 40 29 38 29 50C29 60 54 58 54 78C54 92 45 100 33 100C27 100 23 98 19 95'],
    0: [56, 'M28 0C10 0 0 20 0 50C0 80 10 100 28 100C46 100 56 80 56 50C56 20 46 0 28 0Z'],
    1: [24, 'M0 22L24 0V100'],
    2: [56, 'M2 26C4 8 14 0 28 0C44 0 54 10 54 26C54 48 30 62 0 100H56'],
    3: [55, 'M2 14C8 4 16 0 27 0C42 0 52 9 52 24C52 40 40 47 24 47C42 47 55 56 55 73C55 90 43 100 27 100C14 100 5 95 0 84'],
    4: [58, 'M42 100V0L0 68H58'],
    5: [56, 'M50 0H8L4 46C12 40 20 38 28 38C46 38 56 50 56 68C56 88 44 100 27 100C14 100 5 95 0 84'],
    6: [57, 'M50 14C44 4 38 0 30 0C10 0 0 24 0 56C0 84 10 100 29 100C46 100 57 88 57 70C57 52 46 42 30 42C14 42 2 52 0 66'],
    7: [54, 'M0 0H54L18 100'],
    8: [56, 'M28 47C13 47 4 38 4 24C4 9 13 0 28 0C43 0 52 9 52 24C52 38 43 47 28 47C11 47 0 57 0 73C0 90 11 100 28 100C45 100 56 90 56 73C56 57 45 47 28 47Z'],
    9: [57, 'M7 86C13 96 19 100 27 100C47 100 57 76 57 44C57 16 47 0 28 0C11 0 0 12 0 30C0 48 11 58 27 58C43 58 55 48 57 34'],
    '.': [0, 'M0 97V100'],
    '-': [26, 'M0 52H26'],
    '!': [0, 'M0 0V66M0 97V100'],
    '×': [40, 'M0 34L40 78M40 34L0 78'],
    '&': [60, 'M60 100L12 30C6 18 12 0 26 0C40 0 46 16 36 28C20 44 0 50 0 74C0 90 10 100 24 100C44 100 54 80 56 58'],
  };
  const DOTS = { 'Ä': 'A', 'Ö': 'O', 'Ü': 'U' };

  const STYLES = {
    // Comic: runde, dicke Buchstaben mit Rand und Glanz, leicht verdreht
    comic: { sw: 30, cap: 'round', gap: 20, wob: 7, bob: 5, rim: 10, edge: 12, gloss: 1 },
    bubble: { sw: 34, cap: 'round', gap: 22, wob: 0, bob: 3, rim: 8, edge: 10, gloss: 1 },
    block: { sw: 28, cap: 'butt', join: 'miter', gap: 20, wob: 0, bob: 0, rim: 0, edge: 12, depth: 12 },
    slant: { sw: 26, cap: 'butt', join: 'miter', gap: 18, wob: 0, bob: 0, rim: 7, edge: 10, skew: -14, depth: 6 },
    stone: { sw: 30, cap: 'square', join: 'bevel', gap: 26, wob: 3, bob: 3, rim: 0, edge: 12, depth: 14, bevel: 1 },
    plank: { sw: 26, cap: 'butt', join: 'bevel', gap: 20, wob: 5, bob: 4, rim: 5, edge: 10, bevel: 1 },
    neon: { sw: 9, cap: 'round', gap: 24, wob: 0, bob: 0, neon: 1 },
    thin: { sw: 9, cap: 'round', gap: 26, wob: 0, bob: 0, rim: 0, edge: 6 },
    chrome: { sw: 24, cap: 'round', gap: 17, wob: 0, bob: 0, rim: 5, edge: 11, skew: -10, gloss: 1 },
    balls: { sw: 17, cap: 'round', gap: 46, wob: 6, bob: 5, ball: 1 },
    tiles: { sw: 15, cap: 'round', gap: 44, wob: 4, bob: 3, tile: 1 },
  };

  // Eingebettete freie Schriften (css/fonts.css): Familie, Stärke, Versalhöhe, Breite je Zeichen aus CHARS in % der Schriftgröße
  const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜabcdefghijklmnopqrstuvwxyzäöüß0123456789-!.&× ';
  const FONTS = {
    'lilita': ['Lilita One', 400, 0.704, [66,59,56,62,49,47,62,64,43,46,62,44,91,65,70,57,71,59,53,50,63,66,95,68,62,56,66,70,63,52,52,42,56,49,38,52,50,27,27,53,27,79,55,51,56,51,40,45,37,54,52,75,56,54,45,52,51,54,67,64,41,52,53,60,52,57,50,57,56,52,29,23,67,61,19]],
    'bangers': ['Bangers', 400, 0.721, [43,43,41,44,34,34,50,44,20,28,46,30,62,45,49,38,52,44,43,36,42,38,60,41,38,43,43,49,42,43,43,41,44,34,34,50,44,20,28,46,30,62,45,49,38,52,44,43,36,42,38,60,41,38,43,43,49,42,44,47,32,47,46,46,45,48,34,52,49,36,26,21,54,48,20]],
    'black': ['Black Ops One', 400, 0.648, [73,73,70,73,69,65,73,74,44,67,67,62,90,74,71,71,71,73,72,61,73,67,94,66,63,62,73,71,73,65,66,65,67,65,44,65,66,32,32,64,37,99,66,68,66,66,62,64,45,66,58,90,56,60,57,65,68,66,70,73,57,71,73,68,73,73,63,75,73,61,37,36,81,65,26]],
    'orbitron': ['Orbitron', 900, 0.72, [84,83,82,83,77,72,83,85,21,78,80,78,93,83,83,79,88,82,83,76,83,100,118,81,81,82,84,83,83,69,67,70,67,69,44,68,67,23,24,65,34,98,70,69,66,66,53,69,45,70,79,105,69,68,70,69,69,70,83,83,39,83,83,73,83,82,66,83,83,52,22,23,94,55,32]],
    'pirata': ['Pirata One', 400, 0.72, [43,42,40,43,40,35,42,43,22,22,43,37,64,43,43,42,43,43,42,36,43,43,64,46,40,37,43,43,43,41,43,40,43,42,32,43,43,22,22,43,22,64,43,43,43,43,38,40,22,43,43,64,44,43,37,41,43,43,41,43,24,39,41,40,43,43,37,43,43,38,22,22,43,42,19]],
    'cinzel': ['Cinzel Decorative', 900, 0.7, [70,76,83,88,71,71,87,89,50,42,82,44,99,88,93,76,93,78,67,75,85,72,96,77,70,66,70,93,85,72,73,79,84,67,63,86,89,42,42,82,65,97,88,90,71,91,79,64,70,84,72,96,77,73,67,72,90,84,129,70,41,66,60,64,59,68,57,64,68,38,30,25,92,41,25]],
    'creepster': ['Creepster', 400, 0.733, [45,47,43,45,42,42,46,46,31,37,49,36,66,52,46,44,48,46,41,41,49,43,58,45,40,38,45,46,49,43,45,43,43,40,40,43,49,33,37,45,32,66,51,47,46,48,46,40,45,49,45,63,46,43,39,43,47,49,82,46,31,44,43,42,43,41,40,43,44,39,20,17,46,36,24]],
    'rye': ['Rye', 400, 0.76, [71,74,64,78,70,66,72,84,44,60,75,66,102,81,77,70,77,76,61,74,76,69,106,67,66,70,71,77,76,63,68,54,67,60,42,60,68,35,36,67,36,100,68,67,68,65,54,52,44,68,60,90,60,59,59,63,67,68,68,71,45,63,61,70,63,71,61,69,71,42,41,33,83,50,24]],
    'uncial': ['Uncial Antiqua', 400, 0.74, [79,78,74,89,74,67,84,89,40,39,81,61,128,82,86,84,84,77,70,72,90,80,111,76,73,70,79,86,90,70,69,59,72,65,52,62,69,33,32,69,32,97,74,69,67,67,64,55,63,72,63,97,63,69,55,70,69,72,82,80,40,70,73,67,71,75,58,76,73,61,29,26,77,55,25]],
  };

  let uid = 0;
  /** Logo als SVG-Fragment. opt: style, fill [oben, unten] oder Liste je Buchstabe, rim, edge, arc (Bogen), tight */
  function mark(text, opt) {
    opt = opt || {};
    if (opt.font) return typed(text, opt);
    const s = Object.assign({}, STYLES[opt.style || 'comic'], opt.tune || {});
    const id = 'lt' + (++uid);
    const lines = String(text).toUpperCase().split('\n');
    const multi = Array.isArray(opt.colors);
    const fill = opt.fill || ['#ffe95a', '#ff9d00'];
    const edgeC = opt.edge || '#23103a', rimC = opt.rim || '#ffffff';
    const seed = U.rng(text.length * 97 + text.charCodeAt(0));
    const LH = 100 + s.sw + (opt.lead == null ? 34 : opt.lead);
    const laid = lines.map((ln) => {
      let x = 0; const gl = [];
      [...ln].forEach((ch) => {
        if (ch === ' ') { x += 42; return; }
        const base = DOTS[ch] || ch, g = G[base];
        if (!g) return;
        let d = g[1];
        if (DOTS[ch]) d += s.cap === 'round' ? 'M' + (g[0] / 2 - 18) + ' -27v.1M' + (g[0] / 2 + 18) + ' -27v.1' : 'M' + (g[0] / 2 - 20) + ' -34v14M' + (g[0] / 2 + 20) + ' -34v14';
        if (s.ball || s.tile) { gl.push({ ch, x: x + 61 - g[0] / 2, w: g[0], d, dot: false }); x += s.tile ? 126 : 118; return; }
        gl.push({ ch, x, w: g[0], d, dot: !!DOTS[ch] });
        x += g[0] + s.sw + s.gap - 14;
      });
      return { gl, w: Math.max(1, s.ball || s.tile ? x - 4 : x - s.sw - s.gap + 14) };
    });
    const W = Math.max(...laid.map((l) => l.w));
    const pad = s.sw / 2 + (s.edge || 0) + (s.rim || 0) + (s.neon ? 24 : 0) + (s.ball || s.tile ? 12 : 0) + 6;
    const H = lines.length * LH - LH + 100;
    let k = 0;
    const layers = { back: '', depth: '', rim: '', fill: '', bevel: '', gloss: '' };
    const defs = [];
    const col = (i) => multi ? opt.colors[i % opt.colors.length] : null;
    laid.forEach((l, li) => {
      const ox = (W - l.w) / 2, oy = li * LH;
      l.gl.forEach((c) => {
        const i = k++;
        const t = l.w > 1 ? (c.x + c.w / 2) / l.w - 0.5 : 0;
        const arc = opt.arc ? opt.arc * (4 * t * t) : 0;
        const rot = (s.wob ? (seed() - 0.5) * 2 * s.wob : 0) + (opt.arc ? t * opt.arc * 0.55 : 0);
        const dy = (s.bob ? (i % 2 ? s.bob : -s.bob) : 0) + arc;
        const tf = 'transform="translate(' + (ox + c.x).toFixed(1) + ' ' + (oy + dy).toFixed(1) + ') rotate(' + rot.toFixed(1) + ' ' + c.w / 2 + ' 50)"';
        const P = (stroke, w, extra) => '<path d="' + c.d + '" fill="none" stroke="' + stroke + '" stroke-width="' + w + '" stroke-linecap="' + s.cap + '" stroke-linejoin="' + (s.join || 'round') + '" stroke-miterlimit="1.9" ' + (extra || '') + '/>';
        const wrap = (x) => '<g ' + tf + '>' + x + '</g>';
        let f = 'url(#' + id + ')';
        const cc = col(i);
        if (cc) {
          f = 'url(#' + id + '_' + i + ')';
          defs.push('<linearGradient id="' + id + '_' + i + '" gradientUnits="userSpaceOnUse" x1="0" y1="-10" x2="0" y2="110"><stop offset="0" stop-color="' + Art.lighter(cc, 0.4) + '"/><stop offset=".55" stop-color="' + cc + '"/><stop offset="1" stop-color="' + Art.darker(cc, 0.3) + '"/></linearGradient>');
        }
        if (s.neon) {
          const n = cc || fill[0];
          layers.back += wrap(P(n, s.sw * 4.2, 'opacity=".13"') + P(n, s.sw * 2.6, 'opacity=".25"'));
          layers.fill += wrap(P(n, s.sw * 1.35) + P('#ffffff', s.sw * 0.5, 'opacity=".92"'));
          return;
        }
        if (s.ball || s.tile) {
          const cx = c.w / 2, bg = cc || fill[0], sc = 0.78;
          const gid = id + 'b' + i;
          defs.push('<radialGradient id="' + gid + '" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="' + Art.lighter(bg, 0.25) + '"/><stop offset="1" stop-color="' + Art.darker(bg, 0.42) + '"/></radialGradient>');
          layers.back += wrap(s.ball ? '<circle cx="' + (cx + 3) + '" cy="58" r="66" fill="#000" opacity=".35"/><circle cx="' + cx + '" cy="50" r="65" fill="url(#' + gid + ')" stroke="' + edgeC + '" stroke-width="5"/>'
            : '<rect x="' + (cx - 58) + '" y="-12" width="122" height="132" rx="18" fill="#000" opacity=".35"/><rect x="' + (cx - 61) + '" y="-15" width="122" height="130" rx="18" fill="url(#' + gid + ')" stroke="' + edgeC + '" stroke-width="6"/>');
          layers.fill += '<g ' + tf + '><g transform="translate(' + cx + ' 50) scale(' + sc * 0.9 + ') translate(' + -cx + ' -50)">' + P(opt.ink || edgeC, s.sw) + '</g></g>';
          return;
        }
        if (s.depth) for (let q = s.depth; q > 0; q -= 2) layers.depth += '<g transform="translate(0 ' + q + ')">' + wrap(P(edgeC, s.sw + (s.edge || 0) * 1.6)) + '</g>';
        layers.back += wrap(P(edgeC, s.sw + ((s.rim || 0) + (s.edge || 0)) * 1.7));
        if (s.rim) layers.rim += wrap(P(rimC, s.sw + s.rim * 1.6));
        layers.fill += wrap(P(f, s.sw));
        if (s.bevel) layers.bevel += '<g transform="translate(-3 -4)">' + wrap(P('#fff', s.sw * 0.42, 'opacity=".28"')) + '</g>';
        if (s.gloss) layers.gloss += '<g transform="translate(-' + (s.sw * 0.13).toFixed(1) + ' -' + (s.sw * 0.2).toFixed(1) + ')">' + wrap(P('#fff', s.sw * 0.2, 'opacity=".6" stroke-dasharray="46 9 200 400"')) + '</g>';
      });
    });
    defs.push('<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="0" y1="-10" x2="0" y2="110">' + fill.map((c, i) => '<stop offset="' + (fill.length > 1 ? (i / (fill.length - 1)).toFixed(2) : 0) + '" stop-color="' + c + '"/>').join('') + '</linearGradient>');
    const top = laid[0].gl.some((c) => c.dot) ? 34 : 0;
    const arcH = Math.max(0, opt.arc || 0), arcT = Math.max(0, -(opt.arc || 0));
    const sk = s.skew ? Math.tan(-s.skew * Math.PI / 180) * 100 : 0;
    const w = W + pad * 2 + sk, h = H + pad * 2 + top + (s.depth || 0) + arcH + arcT;
    const svg = '<g transform="translate(' + (pad + sk).toFixed(1) + ' ' + (pad + top + arcT) + ')' + (s.skew ? ' skewX(' + s.skew + ')' : '') + '"><defs>' + defs.join('') + '</defs>' + layers.depth + layers.back + layers.rim + layers.fill + layers.bevel + layers.gloss + '</g>';
    return { svg, w, h };
  }
  const CUT = {
    // Behandlung der Schrift: rim heller Innenrand, edge dunkler Außenrand, depth Tiefe nach unten
    lilita: { edge: 9, rim: 6, depth: 10, wob: 4, bob: 3, gap: 7, gloss: 1 },
    bangers: { edge: 9, rim: 5, depth: 8, wob: 3, bob: 2, gap: 6, gloss: 1 },
    black: { edge: 8, rim: 0, depth: 12, gap: 6, gloss: 1 },
    orbitron: { edge: 6, rim: 3, depth: 7, gap: 6, skew: -10, gloss: 1 },
    pirata: { edge: 8, rim: 0, depth: 8, gap: 5, wob: 2 },
    cinzel: { edge: 7, rim: 0, depth: 9, gap: 5 },
    creepster: { edge: 8, rim: 0, depth: 8, wob: 4, bob: 3, gap: 6 },
    rye: { edge: 7, rim: 0, depth: 10, gap: 5 },
    uncial: { edge: 8, rim: 0, depth: 9, gap: 4 },
  };
  /** Logo aus einer eingebetteten Schrift, Buchstabe für Buchstabe gesetzt. */
  function typed(text, opt) {
    const F = FONTS[opt.font], s = Object.assign({ wob: 0, bob: 0 }, CUT[opt.font], opt.tune || {}), id = 'lt' + (++uid);
    const fs = 100 / F[2], lines = String(text).split('\n'), multi = Array.isArray(opt.colors);
    const fill = opt.fill || ['#ffe95a', '#ff9d00'], edgeC = opt.edge || '#23103a', rimC = opt.rim || '#ffffff';
    const seed = U.rng(text.length * 97 + text.charCodeAt(0)), adv = (c) => { const i = CHARS.indexOf(c); return (i < 0 ? 50 : F[3][i]) * fs / 100; };
    const laid = lines.map((ln) => { let x = 0; const gl = []; [...ln].forEach((ch) => { const w = adv(ch); if (ch !== ' ') gl.push({ ch, x, w }); x += w + s.gap; }); return { gl, w: x - s.gap }; });
    const W = Math.max(...laid.map((l) => l.w)), LH = 122 + (opt.lead || 0), pad = s.edge + s.rim + 8, desc = /[gjpqy]/.test(lines[lines.length - 1]) ? 28 : 6;
    const top = /[ÄÖÜ]/.test(opt.font === 'bangers' || opt.font === 'creepster' ? lines[0].toUpperCase() : lines[0]) ? 36 : 6, H = (lines.length - 1) * LH + 100 + desc;
    const grad = (gid, cs) => '<linearGradient id="' + gid + '" gradientUnits="userSpaceOnUse" x1="0" y1="-4" x2="0" y2="112">' + cs.map((c, i) => '<stop offset="' + (cs.length > 1 ? (i / (cs.length - 1)).toFixed(2) : 0) + '" stop-color="' + c + '"/>').join('') + '</linearGradient>';
    let defs = grad(id, fill), k = 0;
    const lay = { depth: '', back: '', rim: '', fill: '', gloss: '' };
    laid.forEach((l, li) => {
      const ox = (W - l.w) / 2, oy = li * LH;
      l.gl.forEach((c) => {
        const i = k++, t = (c.x + c.w / 2) / l.w - 0.5, dy = (i % 2 ? s.bob : -s.bob) + (opt.arc ? opt.arc * 4 * t * t : 0), rot = (seed() - 0.5) * 2 * s.wob + (opt.arc ? t * opt.arc * 0.55 : 0);
        const T = (a) => '<g transform="translate(' + (ox + c.x).toFixed(1) + ' ' + (oy + dy).toFixed(1) + ') rotate(' + rot.toFixed(1) + ' ' + (c.w / 2).toFixed(1) + ' 50)"><text y="100" ' + a + '>' + (c.ch === '&' ? '&amp;' : c.ch) + '</text></g>';
        const O = (col, w) => T('fill="' + col + '" stroke="' + col + '" stroke-width="' + w + '"');
        let f = 'url(#' + id + ')';
        if (multi) { const cc = opt.colors[i % opt.colors.length]; f = 'url(#' + id + '_' + i + ')'; defs += grad(id + '_' + i, [Art.lighter(cc, 0.45), cc, Art.darker(cc, 0.28)]); }
        if (s.depth) for (let q = s.depth; q > 0; q -= 3) lay.depth += '<g transform="translate(0 ' + q + ')">' + O(edgeC, (s.edge + s.rim) * 2) + '</g>';
        lay.back += O(edgeC, (s.edge + s.rim) * 2);
        if (s.rim) lay.rim += O(rimC, s.rim * 2);
        lay.fill += T('fill="' + f + '"');
        if (s.gloss) lay.gloss += T('fill="url(#' + id + 'g)"');
      });
    });
    defs += '<linearGradient id="' + id + 'g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".46" stop-color="#fff" stop-opacity=".14"/><stop offset=".47" stop-color="#fff" stop-opacity="0"/></linearGradient>';
    const sk = s.skew ? Math.tan(-s.skew * Math.PI / 180) * H : 0, arc = Math.max(0, opt.arc || 0);
    const w = W + pad * 2 + sk, h = H + pad * 2 + top + (s.depth || 0) + arc;
    return { w, h, svg: '<g font-family="' + F[0] + '" font-weight="' + F[1] + '" font-size="' + fs.toFixed(1) + '" stroke-linejoin="round" transform="translate(' + (pad + sk).toFixed(1) + ' ' + (pad + top) + ')' + (s.skew ? ' skewX(' + s.skew + ')' : '') + '"><defs>' + defs + '</defs>' + lay.depth + lay.back + lay.rim + lay.fill + lay.gloss + '</g>' };
  }
  /** Eigenständiges SVG-Dokument des Logos. */
  function svg(text, opt, cls) {
    const m = mark(text, opt);
    return '<svg xmlns="http://www.w3.org/2000/svg" class="' + (cls || 'wordmark') + '" viewBox="0 0 ' + m.w.toFixed(0) + ' ' + m.h.toFixed(0) + '">' + m.svg + '</svg>';
  }
  /** Logo in ein Rechteck einpassen (für Cover). */
  function fit(text, opt, x, y, w, h) {
    const m = mark(text, opt), k = Math.min(w / m.w, h / m.h);
    return '<g transform="translate(' + (x + (w - m.w * k) / 2).toFixed(2) + ' ' + (y + (h - m.h * k) / 2).toFixed(2) + ') scale(' + k.toFixed(4) + ')">' + m.svg + '</g>';
  }
  window.Letters = { mark, svg, fit, STYLES };
})();
