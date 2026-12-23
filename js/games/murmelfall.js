/* Murmelfall: fünf Rinnen, Murmeln mit Farbe und Zahl. Drei gleiche Farben oder drei gleiche Zahlen in einer Linie verschwinden. */
(function () {
  'use strict';
  const { el } = U, G = Grid;
  const R = 8, Cn = 5, LINE = 3, STOCK = 44, COLORS = 4, NUMBERS = 5;
  const COL = ['#e8323c', '#2f7fe8', '#f4b81c', '#2fae4a'];
  const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

  /** Alle Murmeln, die zu einer Dreierlinie gleicher Farbe oder gleicher Zahl gehören. */
  function hits(g) {
    const kill = new Set();
    for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) for (const [dr, dc] of DIRS) {
      const r2 = r + 2 * dr, c2 = c + 2 * dc;
      if (r2 < 0 || r2 >= R || c2 < 0 || c2 >= Cn) continue;
      const t = [g[r][c], g[r + dr][c + dc], g[r2][c2]];
      if (!t.every(Boolean)) continue;
      if (t.every((x) => x.k === t[0].k) || t.every((x) => x.n === t[0].n)) { kill.add(r + ',' + c); kill.add((r + dr) + ',' + (c + dc)); kill.add(r2 + ',' + c2); }
    }
    return [...kill].map((s) => s.split(',').map(Number));
  }

  Table.registerSolo({
    id: 'murmelfall', name: 'Murmelfall', category: 'Puzzle', accent: '#ff9f43', seconds: 300,
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="16" fill="#ff9f4333"/>' + [[30, 74, 0, 3], [50, 74, 1, 3], [70, 74, 3, 3], [50, 54, 2, 1], [70, 54, 2, 5], [50, 26, 2, 2]].map(([x, y, k, n]) => '<circle cx="' + x + '" cy="' + y + '" r="9.5" fill="' + COL[k] + '"/><text x="' + x + '" y="' + (y + 5) + '" font-size="13" text-anchor="middle" font-weight="900" fill="#fff">' + n + '</text>').join('') + '<path d="M16 64h68" stroke="#3fe06a" stroke-width="3"/></svg>',
    description: 'Lass Murmeln in fünf Rinnen fallen. Drei gleiche Farben oder drei gleiche Zahlen in einer Linie verschwinden.',
    rules: [
      'Du hast ' + STOCK + ' Murmeln. Tippe eine Rinne an, die nächste Murmel fällt hinein. Die folgenden siehst du oben schon.',
      'Drei gleiche Farben oder drei gleiche Zahlen in einer Linie verschwinden, waagerecht, senkrecht oder schräg.',
      'Rutschen dadurch neue Linien zusammen, gibt es eine Kettenreaktion mit immer mehr Punkten.',
      'Liegt über der grünen Linie nichts mehr, bekommst du 5 Bonusmurmeln, dein Multiplikator steigt und von unten kommen neue Reihen.',
      'Schluss ist, wenn die Murmeln alle sind oder eine Rinne überläuft.',
    ],
    setup(st) {
      const g = Array.from({ length: R }, () => Array(Cn).fill(null));
      const mk = () => ({ id: G.id(), k: st.rng.int(COLORS), n: 1 + st.rng.int(NUMBERS) });
      let queue = [mk(), mk(), mk()], stock = STOCK, mult = 1, busy = false, from = new Map(), aim = -1;
      const top = () => g.findIndex((row) => row.some(Boolean));
      /** Schiebt n Reihen von unten nach, die für sich noch keine Linie bilden. */
      function rise(n) {
        for (let i = 0; i < n; i++) {
          for (let r = 0; r < R - 1; r++) g[r] = g[r + 1];
          let tries = 0;
          do g[R - 1] = Array.from({ length: Cn }, mk); while (hits(g).length && tries++ < 60);
          g[R - 1].forEach((t, c) => from.set(t.id, { r: R + i, c }));
        }
      }
      rise(5);
      from = new Map();

      const hud = el('div.solo-hud.mf-hud');
      st.body.appendChild(hud);
      const v = G.view(st.body, { fx: st.ctx.fx });
      v.board.classList.add('mf-board');
      const line = el('div.mf-line');
      const lanes = Array.from({ length: Cn }, () => el('div.mf-lane'));
      v.board.append(line, ...lanes);

      function resolve(chain) {
        const kill = hits(g);
        if (!kill.length) { settle(); return; }
        const pts = kill.length * 10 * chain * mult;
        const mid = kill[Math.floor(kill.length / 2)];
        kill.forEach(([r, c]) => { g[r][c].hit = true; });
        render();
        const node = v.board.querySelector('.gtile[data-r="' + mid[0] + '"][data-c="' + mid[1] + '"]');
        if (node) st.ctx.fx.pop(node, '+' + pts + (chain > 1 ? '  ×' + chain : ''), { color: '#ffe14a', size: 24 + Math.min(22, chain * 6) });
        st.add(pts);
        st.ctx.sound(chain > 1 ? 'boom' : 'good');
        st.ctx.after(300, () => {
          kill.forEach(([r, c]) => { g[r][c] = null; });
          G.gravity(g);
          render();
          st.ctx.after(240, () => resolve(chain + 1));
        });
      }
      /** Nichts passt mehr: Linie frei? Vorrat leer? Übergelaufen? */
      function settle() {
        const t = top();
        if (t < 0 || t >= R - LINE) {
          stock += 5; mult++;
          st.add(100 * mult);
          st.ctx.sound('win');
          const [x, y] = Fx.at(st.ctx.stage, line);
          st.ctx.fx.pop([x, y], 'Linie frei! ×' + mult, { rot: st.zone.rot, color: '#7dff9a', size: 34 });
          st.ctx.fx.burst([x, y], { n: 26, kind: 'star', colors: ['#7dff9a', '#ffffff', '#ffe14a'], size: 8, speed: 380 });
          rise(t < 0 ? 5 : 3);
          render();
          st.ctx.after(420, () => resolve(1));
          return;
        }
        busy = false;
        render();
        if (stock <= 0) st.done('Alle Murmeln verbraucht');
        else if (g[0].every(Boolean)) st.done('Übergelaufen');
      }
      G.input(st, v.board, {
        down(r, c) { aim = c; lanes.forEach((l, i) => l.classList.toggle('on', i === c)); },
        tap(r, c) {
          lanes.forEach((l) => l.classList.remove('on'));
          if (busy || stock <= 0) return;
          let row = -1;
          for (let k = R - 1; k >= 0; k--) if (!g[k][c]) { row = k; break; }
          if (row < 0) { st.ctx.sound('bad'); return; }
          const t = queue.shift();
          queue.push(mk());
          stock--;
          g[row][c] = t;
          from.set(t.id, { r: -1, c });
          busy = true;
          st.ctx.sound('drop');
          render();
          st.ctx.after(230, () => resolve(1));
        },
      });
      const ball = (t) => '<span class="marble" style="--g:' + COL[t.k] + '">' + t.n + '</span>';
      function render(W, H) {
        W = W || st.body.clientWidth; H = H || st.body.clientHeight;
        if (!W || !H) return;
        const head = G.headroom(st, H, 0.13, H * Cn / R);
        const cs = v.layout(R, Cn, W, H - head, 0.02);
        v.board.style.top = (head + parseFloat(v.board.style.top)) + 'px';
        line.style.top = (R - LINE) * cs + 'px';
        lanes.forEach((l, i) => Object.assign(l.style, { left: i * cs + 'px', width: cs + 'px' }));
        hud.style.fontSize = (head ? Math.min(cs * 0.5, head * 0.42) : Math.min(24, H * 0.05)) + 'px';
        hud.innerHTML = '<span class="mf-queue">' + queue.map((t, i) => '<span class="next-marble q' + i + '">' + (i < stock ? ball(t) : '') + '</span>').join('') + '</span><span class="next-label">noch <b>' + stock + '</b></span><span class="next-label mf-mult">×' + mult + '</span>';
        const items = [];
        for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) { const t = g[r][c]; if (t) items.push({ id: t.id, r, c, html: ball(t), cls: 'mf-ball' + (t.hit ? ' mf-hit' : ''), from: from.get(t.id) || null }); }
        from = new Map();
        v.sync(items);
      }
      return { render, grid: g, get stock() { return stock; }, get busy() { return busy; } };
    },
  });
})();
