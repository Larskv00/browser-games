/* Suchbild: fünf Unterschiede in gezeichneten Szenen finden. Fehler machen die Uhr schneller, Joker helfen. */
(function () {
  'use strict';
  const { el } = U;
  const { s } = Brett;
  const INK = '#2b1b2e', W = 120, H = 80;

  /* ---------- Zeichenhilfen (SVG als Text, alles in Bild-Einheiten) ---------- */
  const st = (w) => ' stroke="' + INK + '" stroke-width="' + (w || 0.5) + '" stroke-linejoin="round" stroke-linecap="round"';
  const p = (d, f, x) => '<path d="' + d + '" fill="' + f + '"' + (x == null ? st() : x) + '/>';
  const line = (d, c, w) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
  const box = (x, y, w, h, f, r, x2) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (r || 0) + '" fill="' + f + '"' + (x2 == null ? st() : x2) + '/>';
  const dot = (x, y, r, f, x2) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '"' + (x2 == null ? st() : x2) + '/>';
  const oval = (x, y, a, b, f, x2) => '<ellipse cx="' + x + '" cy="' + y + '" rx="' + a + '" ry="' + b + '" fill="' + f + '"' + (x2 == null ? st() : x2) + '/>';
  const at = (q, inner) => '<g transform="translate(' + q.x.toFixed(2) + ' ' + q.y.toFixed(2) + ') scale(' + (q.f ? -1 : 1) * (q.s || 1) + ' ' + (q.s || 1) + ')">' + inner + '</g>';
  const shadow = (a, y) => oval(0, y || 0, a, a * 0.16, 'rgba(0,0,0,.28)', '');
  const L = (c, a) => Art.lighter(c, a), D = (c, a) => Art.darker(c, a);
  const DEFS = '<defs><linearGradient id="sbV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>' +
    '<linearGradient id="sbQ" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></linearGradient>' +
    '<radialGradient id="sbK" cx=".35" cy=".28" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient>' +
    '<radialGradient id="sbG"><stop offset="0" stop-color="#fff3a0" stop-opacity=".95"/><stop offset="1" stop-color="#ffd84a" stop-opacity="0"/></radialGradient></defs>';
  const V = 'url(#sbV)', Q = 'url(#sbQ)', K = 'url(#sbK)', GL = 'url(#sbG)';
  const COLS = ['#e8402c', '#2f86e0', '#f4b81c', '#48b23c', '#a552d8', '#f07aa8', '#f0861c', '#22b8b0'];
  const other = (r, c, set) => { const a = (set || COLS).filter((q) => q !== c); return a[r.int(a.length)]; };

  /* ---------- Dinge: draw(q) malt, vars liefern je eine Änderung { set, at:[dx,dy], r } ---------- */
  const THINGS = {
    haus: {
      draw(q) {
        const w = q.w, h = q.h, n = q.win.length / 2, wx = (i) => -w / 2 + w * ((i % n) + 0.5) / n, wy = (i) => -h + h * (i < n ? 0.16 : 0.56);
        const roof = 'M' + (-w / 2 - 1.6) + ' ' + -h + 'L' + 0 + ' ' + (-h - w * 0.42) + 'L' + (w / 2 + 1.6) + ' ' + -h + 'Z';
        return at(q, oval(1, 0, w * 0.62, 1.5, 'rgba(0,0,0,.28)', '') + (q.chim ? box(w * 0.16, -h - w * 0.38, w * 0.13, w * 0.3, '#a8583c') + box(w * 0.14, -h - w * 0.4, w * 0.17, 1.1, '#c9785a') : '') +
          box(-w / 2, -h, w, h, q.c) + box(-w / 2, -h, w, h, Q, 0, '') + p(roof, q.rc) + p(roof, V, '') + (q.snow ? p('M' + (-w / 2 - 1.8) + ' ' + (-h + 0.6) + 'L0 ' + (-h - w * 0.45) + 'L' + (w / 2 + 1.8) + ' ' + (-h + 0.6) + 'q-1.4 1.2 -2.4 0' + 'L0 ' + (-h - w * 0.3) + 'L' + (-w / 2 + 0.8) + ' ' + (-h + 0.6) + 'q-1.4 1 -2.6 0Z', '#ffffff') : '') +
          q.win.map((on, i) => (i === n + Math.floor(n / 2) && n % 2 ? '' : box(wx(i) - 1.6, wy(i), 3.2, h * 0.24, on ? '#ffe36a' : '#3a4a66', 0.3) + line('M' + wx(i) + ' ' + wy(i) + 'v' + h * 0.24 + 'M' + (wx(i) - 1.6) + ' ' + (wy(i) + h * 0.12) + 'h3.2', INK, 0.35))).join('') +
          (n % 2 ? box(-1.9, -h * 0.4, 3.8, h * 0.4, q.dc, 0.5) + dot(1, -h * 0.18, 0.35, '#ffe14a', '') : ''));
      },
      vars: [
        (q, r) => { const n = q.win.length / 2, ok = q.win.map((_, i) => i).filter((i) => !(n % 2 && i === n + Math.floor(n / 2))), i = ok[r.int(ok.length)], win = q.win.slice(); win[i] = !win[i]; return { set: { win }, at: [-q.w / 2 + q.w * ((i % n) + 0.5) / n, -q.h + q.h * (i < n ? 0.28 : 0.68)], r: 5 }; },
        (q, r) => ({ set: { rc: other(r, q.rc, ['#c8402c', '#3a6ab8', '#5a9a3a', '#8a5ac0']) }, at: [0, -q.h - q.w * 0.16], r: q.w * 0.4 }),
        (q) => ({ set: { chim: !q.chim }, at: [q.w * 0.22, -q.h - q.w * 0.3], r: 5 }),
        (q, r) => (q.win.length / 2 % 2 ? { set: { dc: other(r, q.dc) }, at: [0, -q.h * 0.2], r: 5 } : null),
      ],
    },
    turm: { // Hochhaus
      draw(q) {
        const cols = Math.floor(q.w / 3.4), rows = Math.floor(q.h / 4.6), g = q.w / cols;
        let o = box(-q.w / 2, -q.h, q.w, q.h, q.c) + box(-q.w / 2, -q.h, q.w, q.h, Q, 0, '');
        for (let i = 0; i < cols * rows; i++) { const on = (q.lit >> (i % 30)) & 1 ^ (i === q.sw ? 1 : 0); o += box(-q.w / 2 + g * (i % cols) + g * 0.22, -q.h + 2 + Math.floor(i / cols) * 4.4, g * 0.56, 2.6, on ? '#ffe36a' : '#27375a', 0.2, ''); }
        if (q.top === 1) o += line('M0 ' + -q.h + 'v-7', INK, 0.8) + dot(0, -q.h - 7, 0.9, '#ff4a3c');
        if (q.top === 2) o += p('M' + -q.w * 0.28 + ' ' + -q.h + 'v-4h' + q.w * 0.56 + 'v4Z', D(q.c, 0.25)) + p('M' + -q.w * 0.34 + ' ' + (-q.h - 4) + 'h' + q.w * 0.68 + 'l' + -q.w * 0.34 + ' -4Z', '#c8402c');
        return at(q, o);
      },
      vars: [
        (q, r) => { const cols = Math.floor(q.w / 3.4), i = r.int(cols * 3), g = q.w / cols; return { set: { sw: i }, at: [-q.w / 2 + g * (i % cols + 0.5), -q.h + 3.3 + Math.floor(i / cols) * 4.4], r: 4.6 }; },
        (q) => ({ set: { top: q.top ? 0 : 1 }, at: [0, -q.h - 4], r: 6 }),
        (q, r) => ({ set: { c: other(r, q.c, ['#4a6a9a', '#7a4a8a', '#3a7a7a', '#8a5a4a']) }, at: [0, -q.h * 0.5], r: q.w * 0.6 }),
      ],
    },
    baum: {
      draw(q) {
        const f = q.obst;
        return at(q, shadow(7) + p('M-1.4 0L-.9 -8H.9L1.6 0Z', '#8a5a2c') + dot(-4, -10, 4.6, q.c) + dot(4, -10, 4.6, q.c) + dot(0, -14, 5.6, q.c) + dot(0, -11.5, 5.6, q.c, '') + dot(0, -13, 6.4, K, '') +
          [[-4, -9], [2.6, -14], [4.6, -9.4], [-1.6, -15]].slice(0, f).map(([x, y]) => dot(x, y, 1.2, q.fc)).join(''));
      },
      vars: [(q) => ({ set: { obst: q.obst ? q.obst - 1 : 3 }, at: q.obst ? [[-4, -9], [2.6, -14], [4.6, -9.4], [-1.6, -15]][q.obst - 1] : [0, -11], r: q.obst ? 5 : 7 }), (q, r) => ({ set: { fc: other(r, q.fc, ['#e8402c', '#f4b81c', '#a552d8']), obst: Math.max(3, q.obst) }, at: [0, -11], r: 7 }), (q) => ({ set: { s: (q.s || 1) * 1.32 }, at: [0, -11], r: 8 })],
    },
    tanne: {
      draw(q) {
        const t = (y, w, h) => 'M' + -w + ' ' + y + 'L0 ' + (y - h) + 'L' + w + ' ' + y + 'Q0 ' + (y + 1.6) + ' ' + -w + ' ' + y + 'Z';
        return at(q, shadow(6) + box(-1, -3, 2, 3, '#7a4a24') + [[-2.5, 6.4, 8], [-7, 5.2, 7.4], [-11.4, 3.8, 6.6]].map(([y, w, h]) => p(t(y, w, h), q.c) + p(t(y, w, h), Q, '') + (q.snow ? p('M' + -w * 0.42 + ' ' + (y - h * 0.58) + 'L0 ' + (y - h) + 'L' + w * 0.42 + ' ' + (y - h * 0.58) + 'q-' + w * 0.2 + ' 1 -' + w * 0.42 + ' 0t-' + w * 0.42 + ' 0Z', '#fff') : '')).join('') +
          (q.licht ? [[-3.4, -4], [1.8, -4.6], [-1.6, -8.6], [2.6, -8.4], [-0.6, -12.4]].map(([x, y], i) => dot(x, y, 0.8, COLS[(i + q.licht) % 5], ' stroke="#fff" stroke-width=".25"')).join('') : '') +
          (q.stern ? p('M0 -21L.9 -18.9L3 -18.7L1.4 -17.2L1.9 -15L0 -16.2L-1.9 -15L-1.4 -17.2L-3 -18.7L-.9 -18.9Z', '#ffe14a') : ''));
      },
      vars: [(q) => ({ set: { stern: !q.stern }, at: [0, -18], r: 5 }), (q) => ({ set: { licht: q.licht ? 0 : 1 }, at: [0, -8], r: 7 }), (q) => ({ set: { s: (q.s || 1) * 1.3 }, at: [0, -9], r: 8 })],
    },
    wolke: {
      draw: (q) => at(q, oval(0, 0, 8, 3.2, q.c || '#fff', '') + dot(-3.4, -2, 3.4, q.c || '#fff', '') + dot(1.6, -3.4, 4.6, q.c || '#fff', '') + dot(5, -1, 2.8, q.c || '#fff', '') + oval(0, 1.6, 7, 1.4, 'rgba(60,90,140,.18)', '')),
      vars: [(q) => ({ set: { weg: true }, at: [0, -1], r: 8 }), (q) => ({ set: { f: !q.f, s: (q.s || 1) * 1.35 }, at: [0, -1], r: 9 })],
    },
    sonne: {
      draw: (q) => at(q, dot(0, 0, 15, GL, '') + (q.str ? Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return line('M' + Math.cos(a) * 7.4 + ' ' + Math.sin(a) * 7.4 + 'L' + Math.cos(a) * 10 + ' ' + Math.sin(a) * 10, '#ffb01c', 1.1); }).join('') : '') + dot(0, 0, 6, '#ffd62e') + dot(0, 0, 6, K, '') + (q.ges ? dot(-2, -0.8, 0.7, INK, '') + dot(2, -0.8, 0.7, INK, '') + line('M-2.4 1.6Q0 4 2.4 1.6', INK, 0.6) : '')),
      vars: [(q) => ({ set: { str: !q.str }, at: [0, 0], r: 10 }), (q) => ({ set: { ges: !q.ges }, at: [0, 0], r: 8 })],
    },
    mond: {
      draw: (q) => at(q, dot(0, 0, 14, GL, ' opacity=".6"') + (q.voll ? dot(0, 0, 6, '#fff2b8') + dot(-2, -1, 1.2, '#e2cf86', '') + dot(2, 2, 1.6, '#e2cf86', '') + dot(1.6, -2.6, 0.8, '#e2cf86', '') : p('M2 -6A6.4 6.4 0 1 0 2 6A7 7 0 0 1 2 -6Z', '#fff2b8'))),
      vars: [(q) => ({ set: { voll: !q.voll }, at: [0, 0], r: 8 }), (q) => (q.voll ? null : { set: { f: !q.f }, at: [0, 0], r: 8 })],
    },
    auto: {
      draw: (q) => at(q, shadow(11, 0.4) + (q.last ? box(-5, -11.4, 7, 2.6, '#a86a2c', 0.5) + line('M-3 -11.4v2.6M0 -11.4v2.6', INK, 0.4) : '') + p('M-10 -2.4V-5.4Q-9.6 -6.4 -7.6 -6.4L-5.2 -9.6H2.8L6 -6.4Q9.8 -6 10 -4V-2.4Z', q.c) + p('M-10 -2.4V-5.4Q-9.6 -6.4 -7.6 -6.4L-5.2 -9.6H2.8L6 -6.4Q9.8 -6 10 -4V-2.4Z', V, '') +
        p('M-6 -6.2L-4.4 -8.7H-1.2V-6.2Z', '#cfeeff') + p('M-.2 -8.7H2.3L4.6 -6.2H-.2Z', '#cfeeff') + dot(9, -4.4, 0.8, '#fff6a0') + [-5.4, 5.4].map((x) => dot(x, -1.6, 2.2, '#26262c') + dot(x, -1.6, 0.9, q.felge || '#d8dce2')).join('')),
      vars: [(q, r) => ({ set: { c: other(r, q.c) }, at: [0, -5], r: 9 }), (q) => ({ set: { f: !q.f }, at: [0, -5], r: 9 }), (q) => ({ set: { last: !q.last }, at: [q.f ? 1.5 : -1.5, -10], r: 5.5 })],
    },
    lampe: {
      draw: (q) => at(q, shadow(3) + line('M0 0V-15', INK, 1.5) + line('M0 0V-15', '#5a6472', 0.9) + (q.an ? dot(0, -17.4, 7, GL, '') : '') + p('M-2 -15H2L2.6 -19.4H-2.6Z', q.an ? '#fff3a0' : '#54606e') + p('M-3 -19.4H3L0 -22Z', '#3a4450')),
      vars: [(q) => ({ set: { an: !q.an }, at: [0, -18], r: 5.5 })],
    },
    ballonfahrt: {
      draw: (q) => at(q, line('M-3.4 3.4L-1.8 9M3.4 3.4L1.8 9', INK, 0.4) + dot(0, -3, 8, q.a) + p('M-2.6 -10.6Q-4.4 -3 -2 4.6H2Q4.4 -3 2.6 -10.6Q0 -11.4 -2.6 -10.6Z', q.b, '') + p('M-7.7 -5Q-7 -3 -4 -2.6', 'none', '') + dot(0, -3, 8, K) + p('M-4.4 3.6H4.4L2.4 6H-2.4Z', q.b) + box(-2.2, 8.6, 4.4, 3.6, '#b07a3c', 0.6) + line('M-2.2 10.2H2.2', INK, 0.3)),
      vars: [(q, r) => ({ set: { a: other(r, q.a) }, at: [0, -3], r: 9 }), (q, r) => ({ set: { b: other(r, q.b, ['#ffffff', '#ffe14a', '#2b2b38']) }, at: [0, -2], r: 9 }), (q) => ({ set: { s: (q.s || 1) * 0.68 }, at: [0, 0], r: 9 })],
    },
    boot: {
      draw: (q) => at(q, line('M0 -2V-18', INK, 0.9) + p('M1 -17Q9 -11 8.6 -4.4H1Z', q.seg) + p('M1 -17Q9 -11 8.6 -4.4H1Z', Q, '') + p('M-1 -14.6Q-6.4 -9.6 -6.6 -4.4H-1Z', L(q.seg, 0.45)) + (q.fl ? p('M0 -18L-4 -19.6L0 -21Z', '#e8402c') : '') + p('M-10 -3H10.4Q9 2.6 5.6 2.6H-6.4Q-9.4 2 -10 -3Z', q.c) + p('M-10 -3H10.4Q9 2.6 5.6 2.6H-6.4Q-9.4 2 -10 -3Z', V, '') + line('M-9.6 -1.4H9.8', '#ffffff', 0.7) + line('M-12 3.2q2 -1.4 4 0t4 0t4 0t4 0t4 0t4 0', '#ffffff', 0.7)),
      vars: [(q, r) => ({ set: { seg: other(r, q.seg, ['#ffffff', '#ffd23c', '#ff8a7a', '#8ad4ff']) }, at: [2, -10], r: 8 }), (q, r) => ({ set: { c: other(r, q.c) }, at: [0, -0.5], r: 8 }), (q) => ({ set: { fl: !q.fl }, at: [q.f ? 2 : -2, -19.4], r: 5 }), (q) => ({ set: { f: !q.f }, at: [0, -9], r: 10 })],
    },
    leuchtturm: {
      draw: (q) => at(q, shadow(7) + (q.an ? dot(0, -30, 9, GL, '') + p('M0 -30L-10 -33.4V-26.6ZM0 -30L10 -33.4V-26.6Z', 'rgba(255,244,160,.6)', '') : '') + p('M-4.4 0L-3 -26H3L4.4 0Z', '#ffffff') + [0, 1, 2].map((i) => p('M' + (-4.2 + i * 0.48) + ' ' + (-3 - i * 8.4) + 'h' + (8.4 - i * 0.96) + 'l-.22 -4.2h-' + (7.96 - i * 0.96) + 'Z', i < q.n ? q.c : '#ffffff')).join('') + p('M-4.4 0L-3 -26H3L4.4 0Z', Q, '') + box(-3.8, -27.4, 7.6, 1.6, '#3a4450', 0.4) + box(-2.2, -32, 4.4, 4.6, q.an ? '#fff3a0' : '#7a8a98') + p('M-3.2 -32H3.2L0 -35.4Z', '#c8402c') + box(-1.3, -4, 2.6, 4, '#5a3a20', 0.6)),
      vars: [(q) => ({ set: { an: !q.an }, at: [0, -30], r: 6.5 }), (q) => ({ set: { n: q.n === 3 ? 2 : 3 }, at: [0, -21], r: 5.5 }), (q, r) => ({ set: { c: other(r, q.c) }, at: [0, -14], r: 9 })],
    },
    rad: { // Riesenrad
      draw(q) {
        let o = p('M-9 0L-1 -18H1L9 0H6.4L0 -14.6L-6.4 0Z', '#5a6a8a') + dot(0, -18, 14, 'none', ' stroke="' + INK + '" stroke-width="1.9"') + dot(0, -18, 14, 'none', ' stroke="#ffd23c" stroke-width="1.1"');
        q.g.forEach((_, i) => { const a = i * Math.PI / 4 + 0.2; o += line('M0 -18L' + Math.cos(a) * 14 + ' ' + (-18 + Math.sin(a) * 14), '#dfe6f2', 0.6); });
        q.g.forEach((c, i) => { if (!c) return; const a = i * Math.PI / 4 + 0.2, x = Math.cos(a) * 14, y = -18 + Math.sin(a) * 14; o += '<g transform="translate(' + x + ' ' + y + ')">' + line('M0 0V1.6', INK, 0.5) + p('M-2.6 3.4H2.6Q2.4 6.4 0 6.6Q-2.4 6.4 -2.6 3.4Z', c) + p('M-3 2.2Q0 -.6 3 2.2Z', D(c, 0.25)) + '</g>'; });
        return at(q, oval(0, 0.4, 12, 1.6, 'rgba(0,0,0,.28)', '') + o + dot(0, -18, 2.4, '#ff5a7a'));
      },
      vars: [
        (q, r) => { const i = r.int(8), g = q.g.slice(), a = i * Math.PI / 4 + 0.2; g[i] = null; return { set: { g }, at: [Math.cos(a) * 14, -14.5 + Math.sin(a) * 14], r: 5 }; },
        (q, r) => { const i = r.int(8), g = q.g.slice(), a = i * Math.PI / 4 + 0.2; g[i] = other(r, g[i]); return { set: { g }, at: [Math.cos(a) * 14, -14.5 + Math.sin(a) * 14], r: 5 }; },
      ],
    },
    zelt: {
      draw: (q) => at(q, shadow(12) + p('M-10 -9H10L11 0H-11Z', '#fff6e4') + [-8, -2.6, 2.8].map((x) => p('M' + x + ' -9H' + (x + 3) + 'L' + (x + 3.2 + x * 0.06) + ' 0H' + (x * 1.1 - 0.2) + 'Z', q.c, '')).join('') + p('M-2 0Q-1.6 -6 0 -7.4Q1.6 -6 2 0Z', '#4a2440') + p('M-12 -9Q-3 -12 0 -20Q3 -12 12 -9Z', q.c) + p('M-4.2 -9Q-1.4 -12.6 0 -20Q1.4 -12.6 4.2 -9Z', '#fff6e4', '') + p('M-12 -9Q-3 -12 0 -20Q3 -12 12 -9Z', V, '') + p('M-12 -9q1.5 2 3 0t3 0t3 0t3 0t3 0t3 0t3 0t3 0Z', q.c) + (q.fl ? line('M0 -20V-25', INK, 0.6) + p('M0 -25L4.6 -23.6L0 -22Z', q.fc) : '')),
      vars: [(q, r) => ({ set: { c: other(r, q.c) }, at: [0, -11], r: 10 }), (q) => ({ set: { fl: !q.fl }, at: [1.6, -23], r: 5 }), (q, r) => (q.fl ? { set: { fc: other(r, q.fc) }, at: [2, -23.6], r: 5 } : null)],
    },
    girlande: {
      draw(q) {
        const n = q.g.length, X = (t) => q.x + (q.x1 - q.x) * t, Y = (t) => q.y + (q.y1 - q.y) * t + Math.sin(t * Math.PI) * q.sag;
        let o = line('M' + Array.from({ length: 21 }, (_, i) => X(i / 20).toFixed(1) + ' ' + Y(i / 20).toFixed(1)).join('L'), INK, 0.45);
        q.g.forEach((c, i) => { if (!c) return; const t = (i + 0.5) / n; o += '<g transform="translate(' + X(t) + ' ' + Y(t) + ')">' + p('M-2.3 -.2H2.3L0 5Z', c) + '</g>'; });
        return o;
      },
      vars: [(q, r) => { const n = q.g.length, i = 1 + r.int(n - 2), g = q.g.slice(), t = (i + 0.5) / n; g[i] = r() < 0.5 ? null : other(r, g[i]); return { set: { g }, at: [(q.x1 - q.x) * t, (q.y1 - q.y) * t + Math.sin(t * Math.PI) * q.sag + 2.4], r: 4.8 }; }],
    },
    schneemann: {
      draw: (q) => at(q, shadow(6) + line('M-4 -8L-9 -11.4M-9 -11.4L-10.8 -11M-9 -11.4L-9.4 -13.2M4 -8L9 -10.4M9 -10.4L10.6 -9.6M9 -10.4L9.6 -12.2', '#6a4424', 0.8) + dot(0, -4, 5, '#fbfdff') + dot(0, -10.4, 3.9, '#fbfdff') + dot(0, -15.6, 3, '#fbfdff') + dot(0, -4, 5, K, '') + dot(0, -10.4, 3.9, K, '') + Array.from({ length: q.kn }, (_, i) => dot(0, -11.8 + i * 2.4, 0.6, INK, '')).join('') +
        p('M-3 -13.6Q0 -12 3 -13.6L3.2 -12.2Q0 -10.8 -3.2 -12.2Z', q.c) + p('M1.6 -12.4L3.6 -7.6L1.8 -7.2L.6 -11.8Z', q.c) + dot(-1.1, -16.4, 0.45, INK, '') + dot(1.1, -16.4, 0.45, INK, '') + p('M0 -15.8L4 -15L0 -14.7Z', '#f0861c') + (q.hut ? box(-3.4, -18.6, 6.8, 1.1, '#2b2b38', 0.4) + box(-2.2, -22.6, 4.4, 4.2, '#2b2b38', 0.4) + box(-2.2, -19.8, 4.4, 1, q.c, 0, '') : '')),
      vars: [(q) => ({ set: { hut: !q.hut }, at: [0, -19.6], r: 5.5 }), (q, r) => ({ set: { c: other(r, q.c) }, at: [0.6, -12], r: 5.5 }), (q) => ({ set: { kn: q.kn === 3 ? 1 : 3 }, at: [0, -9], r: 5 })],
    },
    paket: {
      draw: (q) => at(q, shadow(4.6) + box(-4, -6.4, 8, 6.4, q.c, 0.3) + box(-4, -6.4, 8, 6.4, Q, 0.3, '') + box(-4.6, -8, 9.2, 2.2, L(q.c, 0.18), 0.3) + box(-0.9, -8, 1.8, 8, q.b, 0, '') + p('M0 -8Q-4 -11.6 -3.4 -8.6Q-2 -7.6 0 -8Q4 -11.6 3.4 -8.6Q2 -7.6 0 -8Z', q.b)),
      vars: [(q, r) => ({ set: { c: other(r, q.c) }, at: [0, -4], r: 5.5 }), (q, r) => ({ set: { b: other(r, q.b, ['#ffffff', '#ffe14a', '#e8402c', '#2f86e0']) }, at: [0, -5], r: 5.5 }), () => ({ set: { weg: true }, at: [0, -4], r: 6 })],
    },
    buecher: {
      draw(q) { let x = 0; return at(q, q.g.map((c, i) => { const w = 1.9 + (i * 7 % 3) * 0.5, h = 7 + (i * 5 % 4) * 0.8, o = c ? box(x, -h, w, h, c, 0.2) + box(x, -h, w, h, Q, 0.2, '') + line('M' + (x + 0.4) + ' ' + (-h + 1.6) + 'h' + (w - 0.8), '#ffffffaa', 0.4) : ''; x += w; return o; }).join('')); },
      vars: [(q, r) => { const i = r.int(q.g.length), g = q.g.slice(); let x = 0; for (let k = 0; k < i; k++) x += 1.9 + (k * 7 % 3) * 0.5; g[i] = r() < 0.4 ? null : other(r, g[i]); return { set: { g }, at: [x + 1.2, -4], r: 4.8 }; }],
    },
    uhr: {
      draw: (q) => at(q, dot(0, 0, 6, q.c) + dot(0, 0, 4.7, '#fffdf4') + [0, 1, 2, 3].map((i) => dot(Math.sin(i * 1.5708) * 3.9, Math.cos(i * 1.5708) * 3.9, 0.4, INK, '')).join('') + line('M0 0L' + Math.sin(q.z * 0.5236) * 2.4 + ' ' + -Math.cos(q.z * 0.5236) * 2.4, INK, 0.9) + line('M0 0L0 -3.5', INK, 0.6) + dot(0, 0, 0.5, '#e8402c', '')),
      vars: [(q) => ({ set: { z: (q.z + 5) % 12 }, at: [0, 0], r: 6.5 }), (q, r) => ({ set: { c: other(r, q.c) }, at: [0, 0], r: 6.5 })],
    },
    bild: {
      draw: (q) => at(q, box(-9, -6.6, 18, 13.2, '#b8802c', 0.6) + box(-7.6, -5.2, 15.2, 10.4, '#a8e0ff') + p('M-7.6 5.2V1L-3 -3L1 1.4L3.4 -.6L7.6 3V5.2Z', q.berg, '') + (q.so ? dot(4.2, -2.6, 1.5, '#ffd62e', '') : '') + box(-9, -6.6, 18, 13.2, 'none', 0.6)),
      vars: [(q) => ({ set: { so: !q.so }, at: [q.f ? -4 : 4, -2.4], r: 5 }), (q, r) => ({ set: { berg: other(r, q.berg, ['#5aa84a', '#8a7ab8', '#c87a4a']) }, at: [0, 2], r: 7 })],
    },
    pflanze: {
      draw: (q) => at(q, shadow(3.6) + Array.from({ length: q.n }, (_, i) => { const a = (i - (q.n - 1) / 2) * 0.42, x = Math.sin(a) * 9, y = -6 - Math.cos(a) * 8; return p('M0 -6Q' + (x * 0.3 - 2) + ' ' + (y * 0.6 - 2) + ' ' + x + ' ' + y + 'Q' + (x * 0.6 + 2) + ' ' + (y * 0.6) + ' 0 -6Z', i % 2 ? '#3f9a3a' : '#5cc04a'); }).join('') + p('M-3.6 -6.4H3.6L2.6 0H-2.6Z', q.c) + box(-4, -7.2, 8, 1.6, L(q.c, 0.2), 0.3)),
      vars: [(q, r) => ({ set: { c: other(r, q.c) }, at: [0, -3.4], r: 5.5 }), (q) => ({ set: { n: q.n === 5 ? 3 : 5 }, at: [0, -11], r: 7 })],
    },
    stehlampe: {
      draw: (q) => at(q, shadow(4) + (q.an ? dot(0, -25, 13, GL, '') : '') + line('M0 0V-22', INK, 1.3) + line('M0 0V-22', '#c99a4a', 0.8) + oval(0, -0.3, 3.4, 0.9, '#c99a4a') + p('M-5.6 -21H5.6L3.4 -29H-3.4Z', q.c) + p('M-5.6 -21H5.6L3.4 -29H-3.4Z', q.an ? 'rgba(255,246,170,.5)' : 'rgba(0,0,0,.25)', '')),
      vars: [(q) => ({ set: { an: !q.an }, at: [0, -25], r: 7 }), (q, r) => ({ set: { c: other(r, q.c) }, at: [0, -25], r: 7 })],
    },
    sofa: {
      draw: (q) => at(q, shadow(18) + box(-15, -15, 30, 11, q.c, 3) + box(-15, -15, 30, 11, V, 3, '') + box(-14, -8, 28, 5.4, L(q.c, 0.16), 1.6) + line('M0 -8V-2.8', INK, 0.4) + box(-18, -11, 5, 9.6, q.c, 2.2) + box(13, -11, 5, 9.6, q.c, 2.2) + box(-14, -1.8, 2, 1.8, '#5a3a20') + box(12, -1.8, 2, 1.8, '#5a3a20') + (q.k1 ? '<g transform="rotate(-12 -8 -9)">' + box(-11, -12, 6, 5.6, q.k1, 1) + '</g>' : '') + (q.k2 ? '<g transform="rotate(10 8 -9)">' + box(5, -12, 6, 5.6, q.k2, 1) + '</g>' : '')),
      vars: [(q, r) => ({ set: { k1: other(r, q.k1) }, at: [-8, -9], r: 5.2 }), () => ({ set: { k2: null }, at: [8, -9], r: 5.2 })],
    },
    schirm: {
      draw: (q) => at(q, shadow(8) + line('M0 0V-18', INK, 1) + line('M0 0V-18', '#f2efe6', 0.6) + p('M-10 -12Q-8 -21 0 -21.6Q8 -21 10 -12Q7.5 -14 5 -12Q2.5 -14 0 -12Q-2.5 -14 -5 -12Q-7.5 -14 -10 -12Z', q.c) + p('M-5 -12Q-4.6 -19 0 -21.6Q-1 -16 0 -12Q-2.5 -14 -5 -12Z', q.b, '') + p('M5 -12Q5.4 -18.6 0 -21.6Q7.4 -20 10 -12Q7.5 -14 5 -12Z', q.b, '') + dot(0, -22, 0.8, '#ffe14a')),
      vars: [(q, r) => ({ set: { c: other(r, q.c) }, at: [0, -16], r: 9 }), (q, r) => ({ set: { b: other(r, q.b, ['#ffffff', '#ffe14a', '#8ad4ff']) }, at: [0, -16], r: 9 })],
    },
    vogel: {
      draw: (q) => at(q, line('M-4 -1.4Q-2 -4 0 0Q2 -4 4 -1.4', q.c || INK, 1)),
      vars: [() => ({ set: { weg: true }, at: [0, -1.4], r: 5 })],
    },
    figur: { // fertige Zeichnungen aus der eigenen Sammlung
      draw: (q) => at(q, shadow(3.6, 4.6) + '<image href="' + Sym.url(q.n).replace(/^url\("?|"?\)$/g, '') + '" x="-5" y="-5" width="10" height="10"/>'),
      vars: [() => ({ set: { weg: true }, at: [0, 0], r: 6 }), (q, r) => ({ set: { n: other(r, q.n, q.set) }, at: [0, 0], r: 6 }), (q) => ({ set: { f: !q.f, s: q.s * 1.4 }, at: [0, 0], r: 7 })],
    },
  };
  const paint = (q) => (q.weg ? '' : THINGS[q.k].draw(q));

  /* ---------- Szenen: bg malt den Hintergrund, things die veränderbaren Dinge ---------- */
  const sky = (a, b, c) => { const id = 'sk' + a.slice(1) + b.slice(1); return '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="' + (c || 1) + '" stop-color="' + b + '"/></linearGradient></defs>' + box(0, 0, W, H, 'url(#' + id + ')', 0, ''); };
  const hill = (y, a, c, k) => p('M0 ' + y + 'Q' + (18 + k * 7) + ' ' + (y - a) + ' ' + (42 + k * 5) + ' ' + y + 'T' + (84 + k * 3) + ' ' + (y - a * 0.3) + 'T120 ' + (y - a * 0.5) + 'V80H0Z', c, '') + line('M0 ' + y + 'Q' + (18 + k * 7) + ' ' + (y - a) + ' ' + (42 + k * 5) + ' ' + y + 'T' + (84 + k * 3) + ' ' + (y - a * 0.3) + 'T120 ' + (y - a * 0.5), 'rgba(255,255,255,.4)', 0.6);
  const stars = (r, n) => Array.from({ length: n }, () => dot((r() * W).toFixed(1), (r() * 34).toFixed(1), (0.2 + r() * 0.35).toFixed(2), '#fff', ' opacity=".8"')).join('');
  const C = (r) => COLS[r.int(COLS.length)];
  const wins = (r, n) => Array.from({ length: n * 2 }, () => r() < 0.6);
  const SCENES = {
    Winterdorf: (r) => ({
      bg: sky('#101c4a', '#5a6ab8') + stars(r, 40) + p('M0 40L14 22L26 36L44 14L62 38L80 20L98 38L110 26L120 36V80H0Z', '#7a8cc8', '') + p('M38.6 20.6L44 14L50 21.8L46.6 20.6L44 23L41.6 20.4Z', '#fff', '') + p('M75.6 24.4L80 20L85 25L81.6 24.2L79.6 26.2Z', '#fff', '') + hill(48, 6, '#c8d6f4', 1) + hill(58, 4, '#eaf1ff', 3) + p('M46 80Q58 66 50 58Q62 64 74 80Z', '#c4d0ea', '') + Array.from({ length: 46 }, () => dot((r() * W).toFixed(1), (r() * H).toFixed(1), (0.3 + r() * 0.5).toFixed(2), '#fff', ' opacity=".85"')).join(''),
      things: [{ k: 'mond', x: 100, y: 12, voll: r() < 0.5 }, { k: 'haus', x: 22, y: 60, w: 20, h: 13, c: '#e8b06a', rc: '#c8402c', dc: '#3a6ab8', win: wins(r, 3), chim: true, snow: true }, { k: 'haus', x: 52, y: 56, w: 15, h: 12, c: '#d87a6a', rc: '#3a6ab8', dc: '#f4b81c', win: wins(r, 3), chim: r() < 0.5, snow: true }, { k: 'haus', x: 96, y: 58, w: 22, h: 14, c: '#8ab8d8', rc: '#8a5ac0', dc: '#e8402c', win: wins(r, 3), chim: true, snow: true },
        { k: 'tanne', x: 75, y: 62, s: 1.15, c: '#1f7a3c', licht: 1, stern: true, snow: true }, { k: 'tanne', x: 7, y: 66, s: 0.9, c: '#2a8a4a', licht: 0, stern: false, snow: true }, { k: 'tanne', x: 113, y: 68, s: 0.95, c: '#1a6a3a', licht: 0, stern: false, snow: true }, { k: 'schneemann', x: 38, y: 74, s: 0.95, c: C(r), hut: true, kn: 3 }, { k: 'paket', x: 68, y: 72, s: 0.9, c: '#e8402c', b: '#ffe14a' }, { k: 'paket', x: 80, y: 75, s: 0.8, c: '#2f86e0', b: '#ffffff' }, { k: 'lampe', x: 60, y: 70, s: 0.85, an: true }, { k: 'figur', n: 'pinguin', set: ['pinguin', 'hase', 'fuchs', 'baer'], x: 94, y: 71, s: 1 }, { k: 'figur', n: 'fuchs', set: ['pinguin', 'hase', 'fuchs', 'katze'], x: 18, y: 73, s: 0.95 }],
    }),
    Jahrmarkt: (r) => ({
      bg: sky('#4a2a8a', '#ff9a6a', 0.75) + stars(r, 18) + hill(52, 5, '#5a3a7a', 0) + hill(60, 3, '#6aa84a', 2) + p('M0 80V70Q60 60 120 70V80Z', '#d8b078', '') + line('M0 70Q60 60 120 70', '#b88a50', 0.8),
      things: [{ k: 'rad', x: 88, y: 63, s: 1.12, g: Array.from({ length: 8 }, (_, i) => COLS[(i * 3) % 8]) }, { k: 'zelt', x: 22, y: 64, s: 1.15, c: '#e8402c', fl: true, fc: '#ffe14a' }, { k: 'zelt', x: 52, y: 62, s: 0.85, c: '#2f86e0', fl: r() < 0.5, fc: '#f07aa8' }, { k: 'girlande', x: 0, y: 8, x1: 62, y1: 6, sag: 9, g: Array.from({ length: 10 }, (_, i) => COLS[i % 8]) }, { k: 'girlande', x: 62, y: 6, x1: 120, y1: 10, sag: 7, g: Array.from({ length: 9 }, (_, i) => COLS[(i + 3) % 8]) },
        { k: 'ballonfahrt', x: 44, y: 26, s: 0.75, a: C(r), b: '#ffffff' }, { k: 'lampe', x: 38, y: 71, s: 0.8, an: true }, { k: 'lampe', x: 112, y: 70, s: 0.85, an: r() < 0.5 }, { k: 'figur', n: 'lolli', set: ['lolli', 'donut', 'cupcake', 'brezel'], x: 10, y: 73, s: 1 }, { k: 'figur', n: 'baer', set: ['baer', 'panda', 'affe', 'hase'], x: 49, y: 73, s: 1.05 }, { k: 'figur', n: 'geschenk', set: ['geschenk', 'ballon', 'pokal'], x: 64, y: 73, s: 0.9 }, { k: 'figur', n: 'hund', set: ['hund', 'katze', 'ente'], x: 100, y: 74, s: 1 }],
    }),
    Hafen: (r) => ({
      bg: sky('#3aa8f0', '#d8f4ff', 0.6) + p('M0 42Q14 34 30 41T62 39T94 40T120 37V52H0Z', '#7ab87a', '') + box(0, 44, W, 36, '#2f86c8', 0, '') + Array.from({ length: 26 }, () => { const x = r() * W, y = 47 + r() * 30; return line('M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'q1.6 -1.2 3.2 0t3.2 0', 'rgba(255,255,255,.45)', 0.5); }).join('') + p('M92 53Q94 47 101 47.6T112 47Q119 47.6 120 53Q110 56.6 92 53Z', '#8a8478') + line('M90 54q3 -1.6 6 0t6 0t6 0t6 0t6 0', '#ffffff', 0.7) + p('M0 80V66H30L36 80Z', '#b8926a') + line('M4 66V80M12 66V80M20 66V80M28 66V80M0 72H32', '#7a5a38', 0.6),
      things: [{ k: 'sonne', x: 60, y: 11, s: 0.9, str: true, ges: r() < 0.5 }, { k: 'wolke', x: 24, y: 12, s: 1.1 }, { k: 'wolke', x: 92, y: 20, s: 0.9 }, { k: 'haus', x: 34, y: 46, w: 12, h: 11, c: '#f4d28a', rc: '#c8402c', dc: '#3a6ab8', win: wins(r, 3), chim: true }, { k: 'haus', x: 49, y: 46, w: 13, h: 13, c: '#f0a08a', rc: '#5a9a3a', dc: '#ffffff', win: wins(r, 3), chim: false }, { k: 'haus', x: 64, y: 46, w: 12, h: 10, c: '#a8d8e8', rc: '#8a5ac0', dc: '#f4b81c', win: wins(r, 3), chim: true },
        { k: 'leuchtturm', x: 106, y: 50, s: 0.95, an: r() < 0.5, n: 3, c: '#e8402c' }, { k: 'boot', x: 50, y: 62, s: 0.95, c: '#e8402c', seg: '#ffffff', fl: true }, { k: 'boot', x: 84, y: 70, s: 1.1, c: '#48b23c', seg: '#ffd23c', fl: r() < 0.5, f: true }, { k: 'vogel', x: 40, y: 22, s: 0.9, c: '#ffffff' }, { k: 'vogel', x: 78, y: 12, s: 0.8, c: '#ffffff' }, { k: 'figur', n: 'anker', set: ['anker', 'fisch', 'krabbe'], x: 9, y: 69, s: 1.1 }, { k: 'figur', n: 'truhe', set: ['truhe', 'flasche', 'krabbe'], x: 22, y: 66, s: 1 }, { k: 'figur', n: 'fisch', set: ['fisch', 'krake', 'schildkroete'], x: 62, y: 74, s: 0.95 }],
    }),
    Wohnzimmer: (r) => ({
      bg: box(0, 0, W, 60, '#f4c88a', 0, '') + Array.from({ length: 13 }, (_, i) => box(i * 10 - 3, 0, 4, 60, 'rgba(255,255,255,.22)', 0, '')).join('') + box(0, 58, W, 3, '#fff4dc') + box(0, 61, W, 19, '#b8793c', 0, '') + Array.from({ length: 4 }, (_, i) => line('M0 ' + (65 + i * 4.4) + 'H120', 'rgba(70,30,0,.4)', 0.4)).join('') + oval(62, 72, 34, 6, '#c8507a') + oval(62, 72, 28, 4.4, '#f0a0b8', '') + oval(62, 72, 20, 2.8, '#c8507a', '') +
        box(4, 14, 32, 2, '#8a5228', 0.4) + box(4, 28, 32, 2, '#8a5228', 0.4) + box(82, 8, 26, 26, '#ffffff', 0.6) + box(84, 10, 22, 22, '#8ad4ff') + p('M84 32V24Q90 20 95 25T106 23V32Z', '#6ab84a', '') + line('M95 10V32M84 21H106', '#ffffff', 1.2),
      things: [{ k: 'buecher', x: 7, y: 14, s: 1, g: Array.from({ length: 6 }, () => C(r)) }, { k: 'buecher', x: 17, y: 28, s: 1, g: Array.from({ length: 7 }, () => C(r)) }, { k: 'figur', n: 'welt', set: ['welt', 'pokal', 'vase'], x: 28, y: 9.4, s: 0.95 }, { k: 'figur', n: 'wecker', set: ['wecker', 'kerze', 'vase'], x: 10, y: 23.6, s: 0.9 }, { k: 'uhr', x: 46, y: 12, s: 0.95, c: '#e8402c', z: 1 + r.int(11) }, { k: 'bild', x: 65, y: 21, s: 0.95, berg: '#5aa84a', so: true }, { k: 'sofa', x: 62, y: 66, s: 1, c: '#2f86c8', k1: '#f4b81c', k2: '#e8402c' },
        { k: 'stehlampe', x: 36, y: 67, s: 1.05, c: '#f07aa8', an: r() < 0.5 }, { k: 'pflanze', x: 92, y: 66, s: 1.1, c: '#e07a3a', n: 5 }, { k: 'figur', n: 'katze', set: ['katze', 'hund', 'hase'], x: 14, y: 69, s: 1.35 }, { k: 'figur', n: 'kugel', set: ['kugel', 'spielzeug', 'wuerfel'], x: 84, y: 74, s: 0.8 }, { k: 'vogel', x: 90, y: 16, s: 0.7 }, { k: 'pflanze', x: 111, y: 72, s: 0.9, c: '#3a8ac0', n: 3 }],
    }),
    Großstadt: (r) => ({
      bg: sky('#141a48', '#c85a8a', 0.8) + stars(r, 26) + [[4, 34], [18, 44], [34, 30], [52, 40], [70, 34], [86, 46], [104, 36]].map(([x, h]) => box(x, 62 - h, 15, h, '#2a2a5a', 0, ' opacity=".7"')).join('') + box(0, 62, W, 18, '#3a3d4a', 0, '') + box(0, 61, W, 2.4, '#9aa0b0') + Array.from({ length: 9 }, (_, i) => box(i * 14 + 2, 71, 7, 0.9, '#f4e8a0', 0.3, '')).join(''),
      things: [{ k: 'mond', x: 24, y: 11, voll: r() < 0.5 }, { k: 'turm', x: 14, y: 61, w: 17, h: 34, c: '#4a6a9a', lit: 715827882 ^ r.int(9999999), sw: -1, top: 1 }, { k: 'turm', x: 36, y: 61, w: 18, h: 25, c: '#8a5a4a', lit: 357913941 ^ r.int(9999999), sw: -1, top: 2 }, { k: 'turm', x: 60, y: 61, w: 17, h: 42, c: '#3a7a7a', lit: 613566756 ^ r.int(9999999), sw: -1, top: 0 }, { k: 'turm', x: 82, y: 61, w: 18, h: 30, c: '#7a4a8a', lit: 306783378 ^ r.int(9999999), sw: -1, top: 1 }, { k: 'turm', x: 106, y: 61, w: 19, h: 37, c: '#4a6a9a', lit: 920350134 ^ r.int(9999999), sw: -1, top: 2 },
        { k: 'auto', x: 20, y: 70, s: 0.95, c: '#e8402c', last: r() < 0.5 }, { k: 'auto', x: 58, y: 77, s: 1.05, c: '#f4b81c', last: true, f: true }, { k: 'auto', x: 94, y: 70, s: 0.95, c: '#2f86e0', last: false }, { k: 'lampe', x: 40, y: 64, s: 0.8, an: true }, { k: 'lampe', x: 76, y: 64, s: 0.8, an: r() < 0.5 }, { k: 'figur', n: 'flugzeug', set: ['flugzeug', 'rakete', 'eule'], x: 84, y: 12, s: 1.1 }, { k: 'ballonfahrt', x: 44, y: 15, s: 0.6, a: C(r), b: '#ffffff' }],
    }),
    Bergwiese: (r) => ({
      bg: sky('#4ab0f4', '#eaf8ff', 0.7) + p('M0 48L18 20L32 38L50 10L72 42L88 18L106 40L120 26V60H0Z', '#8a94b8', '') + p('M42 22.6L50 10L58.8 22.8L54 21L50.4 25L46.6 21Z', '#fff', '') + p('M82 26.6L88 18L95 26.6L91 25.4L87.4 28.4Z', '#fff', '') + p('M12.6 28.4L18 20L24.6 28.4L20.6 27L17.4 30Z', '#fff', '') + hill(48, 7, '#7ac04a', 2) + hill(60, 5, '#5aa83a', 0) + p('M56 80Q66 70 58 62Q52 56 60 50L63 50Q58 57 66 62Q78 70 72 80Z', '#e8d0a0', '') + Array.from({ length: 34 }, () => dot((r() * W).toFixed(1), (62 + r() * 17).toFixed(1), 0.6, ['#fff', '#ffe14a', '#ff8ac0'][r.int(3)], '')).join(''),
      things: [{ k: 'sonne', x: 106, y: 12, s: 0.95, str: r() < 0.5, ges: true }, { k: 'wolke', x: 72, y: 11, s: 0.95 }, { k: 'wolke', x: 12, y: 12, s: 0.8 }, { k: 'ballonfahrt', x: 32, y: 17, s: 1.05, a: '#e8402c', b: '#ffffff' }, { k: 'ballonfahrt', x: 90, y: 28, s: 0.7, a: '#a552d8', b: '#ffe14a' }, { k: 'haus', x: 82, y: 60, w: 19, h: 12, c: '#c88a4a', rc: '#c8402c', dc: '#48b23c', win: wins(r, 3), chim: true }, { k: 'baum', x: 14, y: 65, s: 1.1, c: '#4aa83c', obst: 3, fc: '#e8402c' }, { k: 'baum', x: 106, y: 66, s: 1, c: '#5cb84a', obst: 4, fc: '#f4b81c' }, { k: 'tanne', x: 45, y: 58, s: 0.85, c: '#1f7a3c', licht: 0, stern: false }, { k: 'tanne', x: 54, y: 55, s: 0.7, c: '#2a8a4a', licht: 0, stern: false },
        { k: 'figur', n: 'schaf', set: ['schaf', 'hase', 'fuchs'], x: 33, y: 67, s: 1.1 }, { k: 'figur', n: 'schaf', set: ['schaf', 'hund', 'huhn'], x: 45, y: 74, s: 1.15 }, { k: 'figur', n: 'sonnenblume', set: ['sonnenblume', 'blume', 'pilz'], x: 91, y: 73, s: 1.05 }, { k: 'schirm', x: 24, y: 78, s: 0.7, c: '#e8402c', b: '#ffffff' }, { k: 'vogel', x: 58, y: 24, s: 0.8 }],
    }),
  };

  /** Bildpaar mit fünf Unterschieden, die weit genug auseinanderliegen. */
  function makePair(name, r) {
    const sc = SCENES[name](r), a = sc.things, b = a.map((q) => ({ ...q })), diffs = [];
    const order = r.shuffle(a.map((_, i) => i));
    for (const i of order) {
      if (diffs.length === 5) break;
      const q = a[i], vs = r.shuffle(THINGS[q.k].vars.slice());
      for (const v of vs) {
        const d = v(q, r);
        if (!d) continue;
        const k = q.k === 'girlande' ? 1 : q.s || 1, x = q.x + d.at[0] * k * (q.f && q.k !== 'girlande' ? -1 : 1), y = q.y + d.at[1] * k, rad = Math.max(5, d.r * k);
        if (x < 3 || x > W - 3 || y < 3 || y > H - 2 || diffs.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + rad * 0.8)) continue;
        Object.assign(b[i], d.set);
        // ändert sich das ganze Ding, zählt auch jede Stelle darauf
        diffs.push({ x, y, r: rad, i, all: ['c', 'a', 'b', 'f', 's', 'weg', 'n', 'seg'].some((w) => w in d.set) });
        break;
      }
    }
    return { name, bg: sc.bg, a, b, diffs };
  }
  function draw(pair, things) {
    const svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'fs-img sb-img', preserveAspectRatio: 'xMidYMid meet' });
    svg.innerHTML = DEFS + pair.bg + things.map((q, i) => '<g data-i="' + i + '">' + paint(q) + '</g>').join('');
    const marks = s('g', { class: 'fs-marks' });
    svg.appendChild(marks);
    return { svg, marks };
  }

  Table.register({
    id: 'suchbild', name: 'Suchbild', category: 'Wissen', accent: '#ff5a8a',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, layout: 'zones',
    icon: '<svg viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" rx="16" fill="#ff5a8a"/><rect x="15" y="22" width="70" height="46" rx="5" fill="#8ad4ff" stroke="#fff" stroke-width="3"/><path d="M17 66V54l14-14 14 16 12-10 26 20z" fill="#5aa84a"/><circle cx="70" cy="35" r="7" fill="#ffd62e"/><circle cx="58" cy="62" r="17" fill="#ffffff55" stroke="#2b1b2e" stroke-width="6"/><path d="M70 75l14 14" stroke="#2b1b2e" stroke-width="9" stroke-linecap="round"/></svg>',
    description: 'Fünf Unterschiede in gezeichneten Szenen finden. Jeder Fehler macht deine Uhr schneller, drei Joker helfen.',
    rules: [
      'Alle bekommen dieselben zwei Bilder. Tippe die fünf Stellen an, an denen sie sich unterscheiden, egal in welchem der beiden Bilder.',
      'Jeder Unterschied bringt 100 Punkte. Hast du alle, zählt jede übrige Sekunde 5 Punkte. Wer zuerst fertig ist, bekommt 50 extra.',
      'Tippst du daneben, läuft deine Uhr bis zum Ende des Bildes schneller: erst doppelt, dann dreifach so schnell.',
      'Mit einem Joker zeigt dir das Bild einen Unterschied. Der bringt dann nur 50 Punkte. Du hast 3 Joker für das ganze Spiel.',
      'Es gibt 6 Bilder, und jedes Mal hast du etwas weniger Zeit.',
    ],
    makePair, draw, scenes: Object.keys(SCENES),
    start(ctx) {
      const SEC = [70, 65, 60, 55, 50, 45], names = U.rng(ctx.seed).shuffle(Object.keys(SCENES)), PICS = names.length;
      let pic = -1, pair = null, firstDone = false;
      const seats = ctx.zones.map((z, pi) => {
        const info = el('div.fs-info'), imgs = el('div.fs-imgs'), joker = el('button.zone-btn.sb-joker', { 'data-action': 'joker' });
        const wrap = el('div.fs.sb', info, imgs);
        z.body.appendChild(wrap);
        z.head.insertBefore(joker, z.scoreEl);
        const o = { pi, z, wrap, info, imgs, joker, jokers: 3, score: 0, left: 0, tempo: 1, found: [], done: false, views: [] };
        ctx.tap(joker, () => {
          if (o.done || !pair || !o.jokers) return;
          o.jokers--;
          hit(o, pair.diffs.findIndex((_, i) => !o.found[i]), true);
        });
        ctx.tap(imgs, (e) => {
          const v = e.target.closest('svg');
          if (o.done || !pair || !v) return;
          const t = new DOMPoint(e.clientX, e.clientY).matrixTransform(v.getScreenCTM().inverse());
          if (t.x < 0 || t.y < 0 || t.x > W || t.y > H) return;
          const inside = (d) => o.views.some((w) => { const g = w.svg.querySelector('[data-i="' + d.i + '"]'); if (!g || !g.firstChild) return false; const b = g.getBBox(); return t.x > b.x && t.x < b.x + b.width && t.y > b.y && t.y < b.y + b.height; });
          const near = (d) => Math.hypot(d.x - t.x, d.y - t.y) <= d.r || (d.all && inside(d));
          const k = pair.diffs.map((d, i) => [Math.hypot(d.x - t.x, d.y - t.y), i]).sort((a, b) => a[0] - b[0]).map((q) => q[1]).find((i) => !o.found[i] && near(pair.diffs[i])) ?? -1;
          if (k >= 0) { hit(o, k, false); return; }
          if (pair.diffs.some((d, i) => o.found[i] && near(d))) return; // schon gefunden zählt nicht als Fehler
          o.tempo = Math.min(3, o.tempo + 1);
          ctx.sound('bad');
          const x = s('path', { d: 'M-3 -3L3 3M3 -3L-3 3', transform: 'translate(' + t.x + ' ' + t.y + ')', class: 'sb-miss' });
          v.appendChild(x);
          ctx.after(900, () => x.remove());
          ctx.fx.shake(wrap);
          render();
        });
        return o;
      });
      function hit(o, k, joker) {
        o.found[k] = true;
        const pts = joker ? 50 : 100;
        o.score += pts;
        ctx.sound(joker ? 'flap' : 'good');
        o.views.forEach((v) => {
          const d = pair.diffs[k];
          v.marks.appendChild(s('circle', { cx: d.x, cy: d.y, r: d.r, class: 'fs-found' + (joker ? ' joker' : '') }));
          const m = v.svg.getScreenCTM(), q = new DOMPoint(d.x, d.y).matrixTransform(m), b = ctx.stage.getBoundingClientRect();
          ctx.fx.burst([q.x - b.left, q.y - b.top], { n: 14, kind: 'star', colors: ['#ffe14a', '#ffffff', ctx.players[o.pi].color], speed: 220, size: 7 });
        });
        if (o.found.every(Boolean)) {
          let bonus = Math.round(o.left) * 5;
          if (!firstDone && seats.length > 1) { firstDone = true; bonus += 50; }
          o.score += bonus;
          ctx.sound('win');
          ctx.fx.pop(o.wrap, 'Alle 5! +' + bonus, { rot: ctx.seatRot(o.pi), size: 44, color: '#ffe14a', ms: 1600 });
          close(o);
        }
        render();
      }
      function close(o) {
        if (o.done) return;
        o.done = true;
        // Lösung zeigen, falls die Zeit abgelaufen ist
        pair.diffs.forEach((d, i) => { if (!o.found[i]) o.views.forEach((v) => v.marks.appendChild(s('circle', { cx: d.x, cy: d.y, r: d.r, class: 'fs-found late' }))); });
        if (seats.every((x) => x.done)) ctx.after(2300, nextPic);
      }
      function nextPic() {
        pic++;
        if (pic >= PICS) { ctx.finish({ scores: seats.map((o) => o.score), unit: 'Punkte' }); return; }
        pair = makePair(names[pic], U.rng(ctx.seed + pic * 137));
        firstDone = false;
        seats.forEach((o) => {
          o.left = SEC[pic]; o.tempo = 1; o.found = pair.diffs.map(() => false); o.done = false;
          o.views = [draw(pair, pair.a), draw(pair, pair.b)];
          o.imgs.replaceChildren(...o.views.map((v) => v.svg));
        });
        ctx.toast('Bild ' + (pic + 1) + ' von ' + PICS + ': ' + pair.name, 1300);
        render();
      }
      let last = performance.now();
      ctx.every(200, () => {
        const now = performance.now(), dt = (now - last) / 1000; last = now;
        if (!pair) return;
        seats.forEach((o) => {
          if (o.done) return;
          o.left -= dt * o.tempo;
          if (o.left <= 0) { o.left = 0; ctx.sound('boom'); close(o); }
        });
        render();
      });
      function render() {
        seats.forEach((o) => {
          const cnt = o.found.filter(Boolean).length;
          o.info.replaceChildren(el('span', { text: 'Bild ' + (pic + 1) + '/' + PICS }), el('span.fs-found-n', { rich: '🔍 ' + cnt + '/5' }), el('span.sb-bar', el('i', { style: { width: Math.min(100, o.left / SEC[Math.min(pic, PICS - 1)] * 100) + '%' } })), el('span.fs-time' + (o.left < 10 || o.tempo > 1 ? '.low' : ''), { text: Math.ceil(o.left) + ' s' + (o.tempo > 1 ? ' ×' + o.tempo : '') }));
          o.wrap.classList.toggle('done', o.done);
          o.joker.replaceChildren(el('span', { html: Sym.h('fernrohr') }), el('span', { text: 'Joker ' + o.jokers }));
          o.joker.disabled = !o.jokers || o.done;
          ctx.setScore(o.pi, o.score);
          ctx.setStatus(o.pi, o.done ? (cnt === 5 ? 'Alle gefunden!' : 'Zeit um') : '');
        });
      }
      nextPic();
      return { get pair() { return pair; }, seats };
    },
  });
})();
