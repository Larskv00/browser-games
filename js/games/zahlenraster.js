/* Raster-Puzzles: Verdoppler (2048), Würfelfusion, Schiebebild, Blockraster, Symbolreihen. */
(function () {
  'use strict';
  const { el } = U;
  const G = Grid;
  const box = (accent, inner) => '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="16" fill="' + accent + '33"/>' + inner + '</svg>';
  const sq = (x, y, s, fill, txt, tc) => '<rect x="' + x + '" y="' + y + '" width="' + s + '" height="' + s + '" rx="' + s * 0.16 + '" fill="' + fill + '"/>' +
    (txt ? '<text x="' + (x + s / 2) + '" y="' + (y + s * 0.66) + '" font-size="' + s * 0.45 + '" text-anchor="middle" font-weight="900" fill="' + (tc || '#1b2033') + '">' + txt + '</text>' : '');

  /* ------------------------------------------------------------ Verdoppler */
  const tileColor = (v) => {
    const k = Math.log2(v);
    return 'hsl(' + ((k * 31 + 20) % 360) + ' 85% ' + (k > 6 ? 55 : 68) + '%)';
  };
  Table.registerSolo({
    id: 'verdoppler', name: 'Verdoppler', category: 'Puzzle', accent: '#f0a03d', seconds: 300,
    icon: box('#f0a03d', sq(16, 16, 32, tileColor(2), '2') + sq(52, 16, 32, tileColor(4), '4') + sq(16, 52, 32, tileColor(8), '8') + sq(52, 52, 32, tileColor(16), '16')),
    description: 'Schiebe alle Zahlen gleichzeitig. Gleiche Zahlen verschmelzen und verdoppeln sich.',
    rules: [
      'Wische in deinem Bereich nach oben, unten, links oder rechts. Alle Steine rutschen in diese Richtung.',
      'Treffen zwei gleiche Zahlen aufeinander, verschmelzen sie zur doppelten Zahl. Das bringt so viele Punkte.',
      'Nach jedem Zug kommt eine neue 2 oder 4 dazu. Geht nichts mehr, ist dein Spiel vorbei.',
      'Alle spielen dasselbe Spiel gleichzeitig. Nach 5 Minuten zählen die Punkte.',
    ],
    setup(st) {
      const N = 4;
      const g = Array.from({ length: N }, () => Array(N).fill(null));
      const v = G.view(st.body);
      let fresh = new Set();
      const hot = []; // große Verschmelzungen, die Funken sprühen
      const spawn = () => {
        const free = [];
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!g[r][c]) free.push([r, c]);
        if (!free.length) return;
        const [r, c] = free[st.rng.int(free.length)];
        g[r][c] = { id: G.id(), v: st.rng() < 0.9 ? 2 : 4 };
        fresh.add(g[r][c].id);
      };
      spawn(); spawn();
      function slide(dir) {
        const vert = dir === 'up' || dir === 'down';
        const rev = dir === 'down' || dir === 'right';
        let moved = false, gained = 0;
        const merged = [];
        for (let i = 0; i < N; i++) {
          const line = [];
          for (let k = 0; k < N; k++) { const kk = rev ? N - 1 - k : k; line.push(vert ? g[kk][i] : g[i][kk]); }
          const tiles = line.filter(Boolean);
          const out = [];
          for (let k = 0; k < tiles.length; k++) {
            if (k + 1 < tiles.length && tiles[k].v === tiles[k + 1].v) {
              const t = { id: G.id(), v: tiles[k].v * 2, pop: true };
              merged.push([tiles[k], tiles[k + 1], t]);
              gained += t.v; out.push(t); k++;
            } else out.push(tiles[k]);
          }
          for (let k = 0; k < N; k++) {
            const kk = rev ? N - 1 - k : k;
            const t = out[k] || null;
            if ((vert ? g[kk][i] : g[i][kk]) !== t) moved = true;
            if (vert) g[kk][i] = t; else g[i][kk] = t;
          }
        }
        if (!moved) return;
        st.add(gained);
        st.ctx.sound(gained ? 'good' : 'tap');
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          const m = merged.find((x) => x[2] === g[r][c]);
          if (!m) continue;
          v.merge([m[0].id, m[1].id], r, c);
          if (m[2].v >= 64) hot.push([r, c, m[2].v]);
        }
        fresh = new Set();
        spawn();
        render();
        hot.splice(0).forEach(([r, c, val]) => {
          const n = v.board.querySelector('.gtile[data-r="' + r + '"][data-c="' + c + '"]');
          if (n) st.ctx.fx.burst(n, { n: val >= 512 ? 40 : 16, kind: 'star', colors: [tileColor(val), '#ffffff'], speed: 200 + Math.log2(val) * 22, size: 7, ring: v.cs });
        });
        if (!canMove()) st.done('Keine Züge mehr');
      }
      function canMove() {
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          if (!g[r][c]) return true;
          if (c + 1 < N && g[r][c + 1] && g[r][c + 1].v === g[r][c].v) return true;
          if (r + 1 < N && g[r + 1][c] && g[r + 1][c].v === g[r][c].v) return true;
        }
        return false;
      }
      G.swipe(st, st.body, slide);
      function render(W, H) {
        W = W || st.body.clientWidth; H = H || st.body.clientHeight;
        if (!W || !H) return;
        v.layout(N, N, W, H, 0.05);
        const items = [];
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          const t = g[r][c];
          if (t) items.push({ id: t.id, r, c, cls: 'num' + (t.pop ? ' pop' : ''), text: t.v, style: { '--tc': tileColor(t.v), 'font-size': (t.v >= 1000 ? 0.7 : t.v >= 100 ? 0.85 : 1) + 'em' } });
        }
        v.sync(items);
        items.forEach(() => {});
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (g[r][c]) g[r][c].pop = false;
      }
      return { render };
    },
  });

  /* ------------------------------------------------------------ Würfelfusion */
  const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const dieHtml = (n) => n === 7 ? '<span class="gem k3"></span>' : '<span class="mini-die">' + Array.from({ length: 9 }, (_, i) => '<i' + (PIPS[n].includes(i) ? ' class="p"' : '') + '></i>').join('') + '</span>';
  Table.registerSolo({
    id: 'wuerfelfusion', name: 'Würfelfusion', category: 'Puzzle', accent: '#4fb0e0', seconds: 300,
    icon: box('#4fb0e0', sq(14, 30, 22, '#fbfaf6') + sq(39, 30, 22, '#fbfaf6') + sq(64, 30, 22, '#fbfaf6') + '<g fill="#1b2033"><circle cx="25" cy="41" r="3"/><circle cx="50" cy="41" r="3"/><circle cx="75" cy="41" r="3"/></g>' +
      '<path d="M50 58v10" stroke="#fff" stroke-width="4"/><path d="M44 66l6 6 6-6" stroke="#fff" stroke-width="4" fill="none"/>' + sq(39, 74, 18, '#fbfaf6') + '<g fill="#1b2033"><circle cx="44" cy="79" r="2.4"/><circle cx="52" cy="87" r="2.4"/></g>'),
    description: 'Lege Würfel ins Feld. Drei gleiche nebeneinander verschmelzen zum nächsthöheren.',
    rules: [
      'Oben siehst du den nächsten Würfel. Tippe ein freies Feld an, um ihn zu legen.',
      'Berühren sich danach 3 oder mehr gleiche Würfel, verschmelzen sie auf dem gelegten Feld zu einem Würfel mit einem Auge mehr.',
      'Drei Sechsen werden zu einem Juwel, drei Juwelen räumen alles rundherum ab. Ketten bringen Extrapunkte.',
      'Ist das Feld voll, ist dein Spiel vorbei.',
    ],
    setup(st) {
      const N = 5;
      const g = Array.from({ length: N }, () => Array(N).fill(null));
      const v = G.view(st.body, { offsetY: 0 });
      const nextBox = el('div.solo-hud');
      st.body.appendChild(nextBox);
      const draw = () => 1 + Math.min(st.rng.int(6), st.rng.int(6), st.rng.int(4) + 1);
      let next = draw();
      // ein paar Startwürfel
      for (let k = 0; k < 4; k++) { const r = st.rng.int(N), c = st.rng.int(N); if (!g[r][c]) g[r][c] = { id: G.id(), k: draw() }; }
      G.input(st, v.board, {
        tap(r, c) {
          if (g[r][c]) { st.ctx.sound('bad'); return; }
          g[r][c] = { id: G.id(), k: next };
          next = draw();
          let chain = 0;
          for (;;) {
            const grp = G.group(g, r, c);
            if (grp.length < 3) break;
            chain++;
            const val = g[r][c].k;
            v.merge(grp.filter(([a, b]) => a !== r || b !== c).map(([a, b]) => g[a][b].id), r, c);
            grp.forEach(([a, b]) => { if (a !== r || b !== c) g[a][b] = null; });
            st.add(grp.length * val * 10 * chain);
            if (val === 7) {
              for (let a = r - 1; a <= r + 1; a++) for (let b = c - 1; b <= c + 1; b++) if (G.inside(g, a, b)) { if (g[a][b]) st.add(20); g[a][b] = null; }
              st.ctx.sound('boom');
              break;
            }
            g[r][c] = { id: G.id(), k: val + 1 };
            st.ctx.sound('good');
          }
          if (!chain) st.ctx.sound('drop');
          render();
          if (chain) {
            const n = v.board.querySelector('.gtile[data-r="' + r + '"][data-c="' + c + '"]') || v.board;
            st.ctx.fx.burst(n, { n: 10 + chain * 10, kind: 'star', colors: ['#ffe14a', '#ffffff', '#4fd0ff'], speed: 240 + chain * 60, size: 7, ring: v.cs });
            if (chain > 1) st.ctx.fx.pop(n, 'Kette ×' + chain, { rot: st.zone.rot, size: 34, color: '#ffe14a' });
          }
          if (g.every((row) => row.every(Boolean))) st.done('Feld voll');
        },
      });
      function render(W, H) {
        W = W || st.body.clientWidth; H = H || st.body.clientHeight;
        if (!W || !H) return;
        const cs = v.layout(N, N, W, H - 0, 0.12);
        v.board.style.top = (parseFloat(v.board.style.top) + cs * 0.35) + 'px';
        nextBox.innerHTML = '<span class="next-label">Nächster:</span> <span class="next-die" style="font-size:' + cs * 0.5 + 'px">' + dieHtml(next) + '</span>';
        const items = [];
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (g[r][c]) items.push({ id: g[r][c].id, r, c, html: dieHtml(g[r][c].k), cls: 'die-tile' });
        v.sync(items);
      }
      return { render };
    },
  });

  /* ------------------------------------------------------------ Schiebebild */
  Table.registerSolo({
    id: 'schiebebild', name: 'Schiebebild', category: 'Puzzle', accent: '#e05ab0', seconds: 240,
    icon: box('#e05ab0', [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => sq(16 + (i % 3) * 23, 16 + Math.floor(i / 3) * 23, 21, i === 8 ? '#0000' : Grid.GEM_COLORS[(i * 5) % 6])).join('')),
    description: 'Schiebe die Steine, bis die Mitte genau wie die Vorlage aussieht.',
    rules: [
      'In deinem 5×5-Feld fehlt ein Stein. Tippe einen Stein in derselben Reihe oder Spalte wie die Lücke an, die Reihe rutscht nach.',
      'Bringe die mittleren 3×3 Felder in das Muster der Vorlage (oben in deinem Bereich).',
      'Jedes gelöste Muster bringt 100 Punkte plus Tempobonus, dann kommt eine neue Vorlage.',
    ],
    setup(st) {
      const N = 5;
      const colors = [];
      for (let k = 0; k < 6; k++) for (let i = 0; i < 4; i++) colors.push(k);
      st.rng.shuffle(colors);
      const g = Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => (r * N + c < 24 ? { id: G.id(), k: colors[r * N + c] } : null)));
      let gap = [N - 1, N - 1];
      let target = [], tStart = performance.now(), solved = 0;
      const tgt = el('div.sb-target');
      st.body.appendChild(tgt);
      const v = G.view(st.body);
      function newTarget() {
        const pool = st.rng.shuffle(colors.slice());
        target = pool.slice(0, 9);
        tStart = performance.now();
      }
      newTarget();
      const check = () => {
        for (let i = 0; i < 9; i++) { const t = g[1 + Math.floor(i / 3)][1 + (i % 3)]; if (!t || t.k !== target[i]) return false; }
        return true;
      };
      G.input(st, v.board, {
        tap(r, c) {
          if (r === gap[0] && c === gap[1]) return;
          if (r !== gap[0] && c !== gap[1]) { st.ctx.sound('bad'); return; }
          if (r === gap[0]) { const d = c < gap[1] ? -1 : 1; for (let x = gap[1]; x !== c; x += d) g[r][x] = g[r][x + d]; }
          else { const d = r < gap[0] ? -1 : 1; for (let y = gap[0]; y !== r; y += d) g[y][c] = g[y + d][c]; }
          g[r][c] = null; gap = [r, c];
          st.ctx.sound('tap');
          if (check()) {
            solved++;
            st.add(100 + Math.max(0, 60 - Math.round((performance.now() - tStart) / 1000)) * 2);
            st.ctx.sound('win');
            st.ctx.fx.burst(v.board, { n: 36, kind: 'star', speed: 420, size: 9, life: 0.9 });
            newTarget();
          }
          render();
        },
      });
      function render(W, H) {
        W = W || st.body.clientWidth; H = H || st.body.clientHeight;
        if (!W || !H) return;
        const wide = W > H * 1.25;
        const area = wide ? W * 0.7 : W;
        const cs = v.layout(N, N, area, wide ? H : H * 0.74, 0.05);
        if (wide) { v.board.style.left = (W * 0.3 + parseFloat(v.board.style.left)) + 'px'; }
        else v.board.style.top = (H * 0.26 + parseFloat(v.board.style.top)) + 'px';
        const ts = wide ? Math.min(W * 0.26, H * 0.8) / 3 : Math.min(H * 0.22, W * 0.5) / 3;
        tgt.style.cssText = 'left:' + (wide ? W * 0.15 - ts * 1.5 : W / 2 - ts * 1.5) + 'px;top:' + (wide ? H / 2 - ts * 1.5 : H * 0.12 - ts * 1.5 + 4) + 'px;--ts:' + ts + 'px';
        tgt.innerHTML = target.map((k) => '<span>' + G.gemHtml(k) + '</span>').join('') + '<em>Vorlage · ' + solved + ' gelöst</em>';
        const items = [];
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (g[r][c]) items.push({ id: g[r][c].id, r, c, html: G.gemHtml(g[r][c].k), cls: 'sb-tile' + (r >= 1 && r <= 3 && c >= 1 && c <= 3 ? ' mid' : '') });
        v.sync(items);
        v.board.classList.add('sb-board');
        void cs;
      }
      return { render };
    },
  });

  /* ------------------------------------------------------------ Blockraster */
  const SHAPES = [
    [[0, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [2, 0]],
    [[0, 0], [0, 1], [1, 0], [1, 1]], [[0, 0], [1, 0], [1, 1]], [[0, 1], [1, 0], [1, 1]], [[0, 0], [0, 1], [1, 1]],
    [[0, 0], [0, 1], [0, 2], [0, 3]], [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [1, 0], [2, 0], [2, 1]], [[0, 0], [0, 1], [0, 2], [1, 1]],
    [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]], [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]],
  ];
  Table.registerSolo({
    id: 'blockraster', name: 'Blockraster', category: 'Puzzle', accent: '#5b8cff', seconds: 300,
    icon: box('#5b8cff', [[0, 0], [0, 1], [1, 1], [2, 1], [2, 2], [3, 0], [3, 1], [3, 2], [3, 3]].map(([r, c]) => sq(16 + c * 17, 16 + r * 17, 15, Grid.GEM_COLORS[(r + c) % 5])).join('')),
    description: 'Lege Formen ins Raster und räume volle Reihen und Spalten ab.',
    rules: [
      'Drei Formen liegen bereit. Zieh eine mit dem Finger ins Raster und lass los. Du kannst sie auch antippen und dann das Feld antippen, auf dem ihr linker oberer Stein landen soll.',
      'Volle Reihen und Spalten verschwinden. Mehrere auf einmal geben Kombi-Punkte.',
      'Sind alle drei Formen gelegt, kommen drei neue. Passt keine mehr, ist dein Spiel vorbei.',
    ],
    setup(st) {
      const N = 8;
      const g = Array.from({ length: N }, () => Array(N).fill(null));
      let tray = [], sel = -1;
      const trayEl = el('div.br-tray');
      st.body.appendChild(trayEl);
      const v = G.view(st.body, { fx: st.ctx.fx });
      const deal = () => { tray = [0, 1, 2].map(() => ({ s: SHAPES[st.rng.int(SHAPES.length)], k: st.rng.int(6) })); sel = 0; };
      deal();
      const fits = (s, r, c) => s.every(([a, b]) => G.inside(g, r + a, c + b) && !g[r + a][c + b]);
      const anyFit = () => tray.some((t) => t && g.some((row, r) => row.some((_, c) => fits(t.s, r, c))));
      st.tap(trayEl, (e) => {
        const t = e.target.closest('[data-p]');
        if (!t) return;
        if (!tray[+t.dataset.p]) return;
        sel = +t.dataset.p;
        st.ctx.sound('tap');
        render();
        // Ziehen: die Form folgt dem Finger, das Raster zeigt, wo sie landet
        const s = tray[sel].s, h = Math.max(...s.map(([a]) => a)) + 1, w = Math.max(...s.map(([, b]) => b)) + 1;
        const ghost = el('div.br-ghost', { style: { width: w * v.cs + 'px', height: h * v.cs + 'px', '--u': v.cs + 'px' } }, ...s.map(([a, b]) => el('span', { style: { left: b * v.cs + 'px', top: a * v.cs + 'px' }, html: G.gemHtml(tray[sel].k) })));
        drag = { pid: e.pointerId, x: e.clientX, y: e.clientY, h, w, ghost, at: null, on: false };
      });
      let drag = null;
      const mark = (at) => {
        const s = at && tray[sel] && fits(tray[sel].s, at[0], at[1]) ? tray[sel].s.map(([a, b]) => (at[0] + a) + ',' + (at[1] + b)) : [];
        v.bg.childNodes.forEach((n) => n.classList.toggle('prev', s.includes(n.dataset.r + ',' + n.dataset.c)));
      };
      const endDrag = () => { if (!drag) return; drag.ghost.remove(); trayEl.classList.remove('lifted'); mark(null); drag = null; };
      st.ctx.on(window, 'pointermove', (e) => {
        if (!drag || e.pointerId !== drag.pid) return;
        if (st.finished) { endDrag(); return; }
        if (!drag.on) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10) return; drag.on = true; st.body.appendChild(drag.ghost); trayEl.classList.add('lifted'); }
        const b = st.body.getBoundingClientRect(), [dx, dy] = U.unrotate(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2, st.zone.rot);
        const x = dx + st.body.clientWidth / 2 - drag.w * v.cs / 2, y = dy + st.body.clientHeight / 2 - (drag.h + 0.7) * v.cs;
        drag.ghost.style.left = x + 'px'; drag.ghost.style.top = y + 'px';
        const r = Math.round((y - v.board.offsetTop) / v.cs), c = Math.round((x - v.board.offsetLeft) / v.cs);
        drag.at = [r, c];
        mark(drag.at);
      });
      st.ctx.on(window, 'pointerup', (e) => {
        if (!drag || e.pointerId !== drag.pid) return;
        const { on, at } = drag;
        endDrag();
        if (on && at) place(at[0], at[1]);
      });
      st.ctx.on(window, 'pointercancel', (e) => { if (drag && e.pointerId === drag.pid) endDrag(); });
      G.input(st, v.board, { tap(r, c) { place(r, c); } });
      function place(r, c) {
          const t = tray[sel];
          if (!t || st.finished) return;
          if (!fits(t.s, r, c)) { st.ctx.sound('bad'); return; }
          t.s.forEach(([a, b]) => { g[r + a][c + b] = { id: G.id(), k: t.k }; });
          st.add(t.s.length);
          tray[sel] = null;
          const fullR = [], fullC = [];
          for (let i = 0; i < N; i++) { if (g[i].every(Boolean)) fullR.push(i); if (g.every((row) => row[i])) fullC.push(i); }
          fullR.forEach((i) => g[i].fill(null));
          fullC.forEach((i) => g.forEach((row) => { row[i] = null; }));
          const lines = fullR.length + fullC.length;
          if (lines) {
            st.add(lines * 10 * lines); st.ctx.sound('good');
            if (lines > 1) st.ctx.fx.pop(v.board, lines + ' Reihen auf einmal!', { rot: st.zone.rot, size: 32, color: '#ffe14a', ms: 1300 });
          } else st.ctx.sound('drop');
          if (tray.every((x) => !x)) deal(); else sel = tray.findIndex(Boolean);
          render();
          if (!anyFit()) st.done('Kein Platz mehr');
      }
      function render(W, H) {
        W = W || st.body.clientWidth; H = H || st.body.clientHeight;
        if (!W || !H) return;
        const wide = W > H * 1.2;
        v.layout(N, N, wide ? W * 0.68 : W, wide ? H : H * 0.76, 0.04);
        if (!wide) v.board.style.top = parseFloat(v.board.style.top) + 'px';
        trayEl.className = 'br-tray' + (wide ? ' side' : '');
        const unit = Math.max(8, Math.min(wide ? W * 0.3 / 5 : W / 3 / 5.4, wide ? H / 3 / 5 : H * 0.22 / 4.5));
        trayEl.style.setProperty('--u', unit + 'px');
        trayEl.replaceChildren(...tray.map((t, i) => {
          const p = el('div.br-piece' + (i === sel ? '.on' : ''), { 'data-p': i });
          if (t) {
            const h = Math.max(...t.s.map(([a]) => a)) + 1, w = Math.max(...t.s.map(([, b]) => b)) + 1;
            const inner = el('div.br-shape', { style: { width: w * unit + 'px', height: h * unit + 'px' } });
            t.s.forEach(([a, b]) => inner.appendChild(el('span', { style: { left: b * unit + 'px', top: a * unit + 'px' }, html: G.gemHtml(t.k) })));
            p.appendChild(inner);
          }
          return p;
        }));
        const items = [];
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (g[r][c]) items.push({ id: g[r][c].id, r, c, html: G.gemHtml(g[r][c].k), cls: 'block' });
        v.sync(items);
      }
      return { render };
    },
  });
})();
