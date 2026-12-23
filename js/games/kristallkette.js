/* Kristallkette: gleiche Kristalle auf dem Sechseckfeld verbinden, sie verschmelzen zu einem größeren, bis er platzt. */
(function () {
  'use strict';
  const { el } = U, G = Grid;
  const RAD = 3, COLS = RAD * 2 + 1, W6 = 0.87, KINDS = 5, BOOM = 4, MOVES = 14, LEVELS = 10;
  const len = (q) => COLS - Math.abs(q - RAD), off = (q) => Math.abs(q - RAD) / 2;
  const goalOf = (lv) => 4000 + (lv - 1) * 1500;
  const near = (q, i) => {
    const out = [], y = i + off(q);
    if (i > 0) out.push([q, i - 1]);
    if (i < len(q) - 1) out.push([q, i + 1]);
    [-1, 1].forEach((d) => { const q2 = q + d; if (q2 < 0 || q2 >= COLS) return; [-0.5, 0.5].forEach((h) => { const j = y + h - off(q2); if (j >= 0 && j < len(q2)) out.push([q2, j]); }); });
    return out;
  };

  Table.registerSolo({
    id: 'kristallkette', name: 'Kristallkette', category: 'Puzzle', accent: '#3dd6c8', seconds: 240,
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="16" fill="#3dd6c833"/><path d="M28 34L50 46L50 70L72 58" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' + [[28, 34, 9, 6], [50, 46, 9, 6], [50, 70, 9, 6], [72, 58, 14, 6], [28, 60, 7, 0], [72, 30, 8, 3]].map(([x, y, r, k]) => '<path d="M' + [0, 1, 2, 3, 4, 5].map((i) => (x + r * Math.cos(i * Math.PI / 3)).toFixed(1) + ' ' + (y + r * Math.sin(i * Math.PI / 3)).toFixed(1)).join('L') + 'z" fill="' + G.GEM_COLORS[k] + '"/>').join('') + '</svg>',
    description: 'Verbinde gleiche Kristalle. Sie verschmelzen zu einem größeren, bis er platzt und seine Nachbarn wachsen lässt.',
    rules: [
      'Ziehe den Finger über mindestens 3 gleiche Kristalle, die sich berühren. Zurückziehen nimmt den letzten wieder heraus.',
      'Beim Loslassen verschmelzen alle am letzten Feld zu einem größeren Kristall. Große Kristalle dürfen in der Kette mitmachen, dann wächst der größte weiter.',
      'Wird ein Kristall zu groß, platzt er: Alle Nachbarn wachsen eine Stufe und können selbst platzen. So entstehen Kettenreaktionen.',
      'In jedem Level hast du ' + MOVES + ' Züge, um das Punkteziel zu schaffen. Übrige Züge bringen je 200 Punkte extra.',
      'Reichen die Züge nicht, ist dein Spiel vorbei. Es gibt ' + LEVELS + ' Level.',
    ],
    setup(st) {
      const mk = () => ({ id: G.id(), k: st.rng.int(KINDS), s: st.rng() < 0.08 ? 2 : 1 });
      const g = Array.from({ length: COLS }, (_, q) => Array.from({ length: len(q) }, mk));
      let level = 1, moves = MOVES, got = 0, path = [], pid = null, busy = false, from = new Map();
      const hud = el('div.solo-hud');
      st.body.appendChild(hud);
      const v = G.view(st.body, { fx: st.ctx.fx, bare: true });
      v.board.classList.add('kk-board');
      v.bg.innerHTML = '<svg viewBox="0 0 ' + (COLS * W6 + 0.25) + ' ' + COLS + '">' + g.map((col, q) => col.map((_, i) => { const x = q * W6 + 0.56, y = i + off(q) + 0.5; return '<path d="M' + [0, 1, 2, 3, 4, 5].map((n) => (x + 0.565 * Math.cos(n * Math.PI / 3)).toFixed(3) + ' ' + (y + 0.565 * Math.sin(n * Math.PI / 3)).toFixed(3)).join('L') + 'z"/>'; }).join('')).join('') + '</svg>';
      const wire = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      wire.setAttribute('class', 'kk-wire');
      wire.setAttribute('viewBox', '0 0 ' + (COLS * W6 + 0.25) + ' ' + COLS);
      wire.innerHTML = '<polyline/>';
      v.board.appendChild(wire);

      const find = (id) => { for (let q = 0; q < COLS; q++) for (let i = 0; i < len(q); i++) if (g[q][i] && g[q][i].id === id) return [q, i]; return null; };
      const cellOf = (x, y) => { const t = document.elementFromPoint(x, y), c = t && t.closest('.gtile'); return c && v.board.contains(c) ? find(+c.dataset.tid) : null; };
      const eq = (a, b) => a[0] === b[0] && a[1] === b[1];
      const touch = (a, b) => near(a[0], a[1]).some((n) => eq(n, b));
      const node = (q, i) => g[q][i] && v.board.querySelector('.gtile[data-tid="' + g[q][i].id + '"]');
      const give = (n) => { got += n; st.add(n); };

      st.tap(v.board, (e) => {
        if (pid != null || busy) return;
        const cell = cellOf(e.clientX, e.clientY);
        if (!cell) return;
        pid = e.pointerId; path = [cell];
        st.ctx.sound('tap'); render();
      });
      st.ctx.on(v.board, 'pointermove', (e) => {
        if (e.pointerId !== pid) return;
        const cell = cellOf(e.clientX, e.clientY);
        if (!cell) return;
        const last = path[path.length - 1], prev = path[path.length - 2];
        if (eq(cell, last)) return;
        if (prev && eq(prev, cell)) { path.pop(); render(); return; }
        if (!touch(last, cell) || path.some((p) => eq(p, cell)) || g[cell[0]][cell[1]].k !== g[last[0]][last[1]].k) return;
        path.push(cell);
        st.ctx.sound('tap'); render();
      });
      const release = (e) => {
        if (e.pointerId !== pid) return;
        pid = null;
        const p = path; path = [];
        if (p.length < 3 || st.finished || busy) { if (p.length === 2) st.ctx.sound('bad'); render(); return; }
        merge(p);
      };
      st.ctx.on(v.board, 'pointerup', release);
      st.ctx.on(v.board, 'pointercancel', release);

      function merge(p) {
        busy = true; moves--;
        const n = p.length, end = p[n - 1], size = Math.max(...p.map(([q, i]) => g[q][i].s)) + 1 + (n >= 6 ? 1 : 0);
        const keep = g[end[0]][end[1]], pts = n * 60 + Math.max(0, n - 3) * n * 20;
        p.slice(0, -1).forEach(([q, i]) => { g[q][i] = null; });
        keep.s = Math.min(BOOM, size); keep.id = G.id();
        render();
        st.ctx.fx.pop(node(end[0], end[1]), '+' + pts, { color: '#ffe14a', size: 22 + Math.min(24, n * 3) });
        give(pts);
        st.ctx.sound('good');
        st.ctx.after(240, () => blow(keep.s >= BOOM ? [end] : [], 1));
      }
      /** Platzt eine Welle zu großer Kristalle: Nachbarn wachsen, wer dabei zu groß wird, platzt in der nächsten Welle. */
      function blow(wave, depth) {
        if (!wave.length) { fall(); return; }
        const grow = new Map();
        const pts = 200 * Math.min(6, depth) * wave.length;
        wave.forEach(([q, i]) => {
          const x = node(q, i);
          if (x) { st.ctx.fx.burst(x, { n: 22, kind: 'shard', colors: [G.GEM_COLORS[g[q][i].k], '#fff'], size: 9, speed: 380, ring: v.cs * 1.7, glow: v.cs }); if (q === wave[0][0]) st.ctx.fx.pop(x, '+' + 200 * Math.min(6, depth), { color: '#fff', size: 26 + depth * 5 }); }
        });
        wave.forEach(([q, i]) => near(q, i).forEach(([a, b]) => { if (g[a][b] && !wave.some((w) => eq(w, [a, b]))) grow.set(a + ',' + b, [a, b]); }));
        wave.forEach(([q, i]) => { g[q][i] = null; });
        st.ctx.sound('boom');
        give(pts);
        const next = [];
        grow.forEach(([a, b]) => { const t = g[a][b]; t.s = Math.min(BOOM, t.s + 1); if (t.s >= BOOM) next.push([a, b]); });
        render();
        st.ctx.after(330, () => blow(next, depth + 1));
      }
      function fall() {
        for (let q = 0; q < COLS; q++) {
          const rest = g[q].filter(Boolean), miss = len(q) - rest.length;
          g[q] = Array.from({ length: miss }, (_, i) => { const t = mk(); from.set(t.id, { r: off(q) - (miss - i), c: q * W6 }); return t; }).concat(rest);
        }
        if (!anyChain()) { const all = g.flat(); do { st.rng.shuffle(all); let n = 0; for (let q = 0; q < COLS; q++) for (let i = 0; i < len(q); i++) g[q][i] = all[n++]; } while (!anyChain()); st.ctx.toast('Neu gemischt', 900); }
        render();
        st.ctx.after(260, () => {
          busy = false;
          if (got >= goalOf(level)) return up();
          if (moves <= 0) st.done('Keine Züge mehr');
          render();
        });
      }
      function up() {
        const extra = moves * 200;
        if (extra) st.add(extra);
        st.ctx.sound('win');
        const at = Fx.at(st.ctx.stage, v.board);
        st.ctx.fx.pop(at, 'Level ' + level + ' geschafft!', { rot: st.zone.rot, color: '#ffe14a', size: 36, ms: 1500 });
        st.ctx.fx.burst(at, { n: 40, kind: 'star', size: 9, speed: 480 });
        if (level >= LEVELS) { st.done('Alle Level geschafft'); return; }
        level++; moves = MOVES; got = 0;
        render();
      }
      function anyChain() {
        for (let q = 0; q < COLS; q++) for (let i = 0; i < len(q); i++) {
          const t = g[q][i];
          if (near(q, i).filter(([a, b]) => g[a][b].k === t.k).length >= 2) return true;
        }
        return false;
      }
      function render(W, H) {
        W = W || st.body.clientWidth; H = H || st.body.clientHeight;
        if (!W || !H) return;
        const top = G.headroom(st, H, 0.12, H * 0.95);
        v.layout(COLS, COLS * W6 + 0.25, W, H - top, 0.02);
        v.board.style.top = (top + parseFloat(v.board.style.top)) + 'px';
        hud.style.fontSize = Math.max(12, Math.min(top * 0.42, 22)) + 'px';
        const goal = goalOf(level);
        hud.innerHTML = 'Level ' + level + '/' + LEVELS + ' <span class="hud-bar"><i style="width:' + Math.min(100, got / goal * 100) + '%"></i></span> ' + Best.num(Math.min(got, goal)) + '/' + Best.num(goal) + ' <span class="kk-moves">' + moves + (moves === 1 ? ' Zug' : ' Züge') + '</span>';
        const on = new Set(path.map((p) => p.join()));
        const items = [];
        for (let q = 0; q < COLS; q++) for (let i = 0; i < len(q); i++) {
          const t = g[q][i];
          if (t) items.push({ id: t.id, r: i + off(q), c: q * W6 + 0.06, html: G.gemHtml(t.k), cls: 'kk-s' + t.s + (on.has(q + ',' + i) ? ' sel' : ''), from: from.get(t.id) || null });
        }
        from = new Map();
        v.sync(items);
        wire.firstChild.setAttribute('points', path.map(([q, i]) => (q * W6 + 0.56) + ',' + (i + off(q) + 0.5)).join(' '));
        wire.style.setProperty('--w', path.length ? G.GEM_COLORS[g[path[0][0]][path[0][1]].k] : '#fff');
      }
      return { render, grid: g, near, node, get busy() { return busy; }, get level() { return level; }, get moves() { return moves; } };
    },
  });
})();
