/* Gruppen-Puzzles: Fruchtgruppen, Wollknäuel, Kristallkette, Murmelfall. */
(function () {
  'use strict';
  const { el } = U;
  const G = Grid;
  const box = (accent, inner) => '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="16" fill="' + accent + '33"/>' + inner + '</svg>';
  const dot = (x, y, r, f) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '"/>';
  const C = G.GEM_COLORS;

  /* Gemeinsamer Ablauf: Gruppen antippen */
  function tapGroups(st, o) {
    const R = o.rows, Cn = o.cols;
    const make = () => ({ id: G.id(), k: st.rng.int(o.colors) });
    const g = Array.from({ length: R }, () => Array.from({ length: Cn }, make));
    const hud = el('div.solo-hud');
    st.body.appendChild(hud);
    const v = G.view(st.body);
    const state = { g, hud, v, moves: 0 };
    let newIds = new Set();
    const hasGroup = () => g.some((row, r) => row.some((t, c) => t && !t.bomb && G.group(g, r, c, (a, b) => a && b && !a.bomb && !b.bomb && a.k === b.k).length >= 2) || row.some((t) => t && t.bomb));
    const same = (a, b) => a && b && !a.bomb && !b.bomb && a.k === b.k;
    G.input(st, v.board, {
      tap(r, c) {
        const t = g[r][c];
        if (!t) return;
        let cells;
        if (t.bomb) {
          cells = [];
          for (let a = r - 1; a <= r + 1; a++) for (let b = c - 1; b <= c + 1; b++) if (G.inside(g, a, b) && g[a][b]) cells.push([a, b]);
          st.ctx.sound('boom');
        } else {
          cells = G.group(g, r, c, same);
          if (cells.length < 2) { st.ctx.sound('bad'); return; }
          st.ctx.sound('good');
        }
        const removed = cells.map(([a, b]) => g[a][b]);
        cells.forEach(([a, b]) => { g[a][b] = null; });
        if (!t.bomb && o.bombAt && cells.length >= o.bombAt) g[r][c] = { id: G.id(), bomb: true };
        state.moves++;
        o.onClear(removed, cells.length, state);
        G.gravity(g, (rr, cc) => { const n = make(); newIds.add(n.id); return n; });
        if (!hasGroup()) { // neu mischen
          const all = g.flat();
          st.rng.shuffle(all);
          all.forEach((x, i) => { g[Math.floor(i / Cn)][i % Cn] = x; });
        }
        render();
        if (o.after) o.after(state);
      },
    });
    function render(W, H) {
      W = W || st.body.clientWidth; H = H || st.body.clientHeight;
      if (!W || !H) return;
      const top = H * 0.12;
      v.layout(R, Cn, W, H - top, 0.03);
      v.board.style.top = (top + parseFloat(v.board.style.top)) + 'px';
      hud.style.fontSize = Math.max(12, Math.min(top * 0.42, 22)) + 'px';
      hud.innerHTML = o.hud(state);
      const items = [];
      for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) {
        const t = g[r][c];
        if (t) items.push({ id: t.id, r, c, html: t.bomb ? '<span class="gem bomb"></span><span class="special">' + Sym.h('💣') + '</span>' : G.gemHtml(t.k), from: newIds.has(t.id) ? { r: -1, c } : null });
      }
      newIds = new Set();
      v.sync(items);
    }
    state.render = render;
    return state;
  }

  Table.registerSolo({
    id: 'fruchtgruppen', name: 'Fruchtgruppen', category: 'Puzzle', accent: '#ff6f91', seconds: 180,
    icon: box('#ff6f91', dot(30, 34, 11, C[0]) + dot(52, 34, 11, C[0]) + dot(52, 56, 11, C[0]) + dot(30, 56, 11, C[1]) + dot(74, 56, 11, C[3]) + dot(74, 34, 11, C[2]) + dot(41, 78, 9, C[3]) + dot(63, 78, 9, C[1])),
    description: 'Tippe Gruppen gleicher Steine an. Große Gruppen füllen die Bonusleiste.',
    rules: [
      'Tippe eine Gruppe aus mindestens 2 gleichen Steinen an, die sich berühren. Sie verschwindet, neue fallen nach.',
      'Große Gruppen bringen viel mehr Punkte (Anzahl × Anzahl).',
      'Jeder Stein füllt die Bonusleiste. Ist sie voll, steigt dein Multiplikator.',
      'Nach 3 Minuten zählen die Punkte.',
    ],
    setup(st) {
      let mult = 1, bar = 0;
      const s = tapGroups(st, {
        rows: 8, cols: 9, colors: 5,
        onClear(removed, n) {
          st.add(n * n * mult);
          bar += n;
          if (bar >= 40) { bar -= 40; mult++; st.ctx.sound('win'); }
        },
        hud: () => '×' + mult + ' <span class="hud-bar"><i style="width:' + (bar / 40) * 100 + '%"></i></span>',
      });
      return { render: s.render };
    },
  });

  Table.registerSolo({
    id: 'wollknaeuel', name: 'Wollknäuel', category: 'Puzzle', accent: '#c77dff', seconds: 300,
    icon: box('#c77dff', dot(36, 44, 18, '#c77dff') + '<path d="M22 38q14 10 28-6M24 52q18 4 28-14M30 60q14-2 22-24" stroke="#fff8" stroke-width="2.5" fill="none"/>' + dot(70, 64, 13, C[3]) + '<text x="70" y="70" font-size="14" text-anchor="middle">💥</text>'),
    description: 'Erfülle die Level-Ziele mit wenigen Zügen. Große Gruppen werden zu Bomben.',
    rules: [
      'Tippe Gruppen aus mindestens 2 gleichen Knäueln an.',
      'Oben steht dein Ziel: so viele Knäuel einer Farbe sammeln, mit begrenzten Zügen.',
      'Eine Gruppe aus 6 oder mehr hinterlässt eine Bombe. Tippe sie an, sie räumt alles rundherum ab.',
      'Ziel erreicht: Bonus für übrige Züge und das nächste Level. Züge alle: Spiel vorbei.',
    ],
    setup(st) {
      let level = 1, goals, movesLeft;
      const newLevel = () => {
        const ks = st.rng.shuffle([0, 1, 2, 3, 4]).slice(0, Math.min(3, 1 + Math.ceil(level / 2)));
        goals = ks.map((k) => ({ k, n: 10 + level * 4 + st.rng.int(6) }));
        movesLeft = 14 + ks.length * 3;
      };
      newLevel();
      const s = tapGroups(st, {
        rows: 8, cols: 8, colors: 5, bombAt: 6,
        onClear(removed, n) {
          st.add(n * 5);
          removed.forEach((t) => { if (t && !t.bomb) { const gl = goals.find((x) => x.k === t.k); if (gl && gl.n > 0) gl.n--; } });
          movesLeft--;
        },
        after() {
          if (goals.every((x) => x.n <= 0)) {
            st.add(movesLeft * 25 + level * 50);
            st.ctx.sound('win');
            level++;
            newLevel();
            s.render();
          } else if (movesLeft <= 0) st.done('Keine Züge mehr');
        },
        hud: () => 'Level ' + level + ' · ' + movesLeft + ' Züge · ' + goals.map((x) => '<span class="goal">' + G.gemHtml(x.k) + (x.n > 0 ? x.n : '✓') + '</span>').join(''),
      });
      return { render: s.render };
    },
  });

  /* ------------------------------------------------------------ Kristallkette */
  Table.registerSolo({
    id: 'kristallkette', name: 'Kristallkette', category: 'Puzzle', accent: '#3dd6c8', seconds: 180,
    icon: box('#3dd6c8', '<path d="M26 30L50 50L74 34L74 70" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' + dot(26, 30, 9, C[6]) + dot(50, 50, 9, C[6]) + dot(74, 34, 9, C[6]) + dot(74, 70, 9, C[6]) + dot(30, 72, 8, C[0])),
    description: 'Verbinde gleiche Kristalle mit dem Finger. Lange Ketten bauen Sprengkristalle.',
    rules: [
      'Ziehe den Finger über mindestens 3 gleiche Kristalle, die sich berühren (auch schräg). Loslassen räumt sie ab.',
      'Ein Schritt zurück nimmt den letzten Kristall wieder aus der Kette.',
      'Ketten ab 6 hinterlassen einen Sprengkristall. Gehört er zu einer Kette, explodiert er und reißt seine Nachbarn mit, auch in Ketten.',
      'Nach 3 Minuten zählen die Punkte.',
    ],
    setup(st) {
      const R = 7, Cn = 7;
      const make = () => ({ id: G.id(), k: st.rng.int(5) });
      const g = Array.from({ length: R }, () => Array.from({ length: Cn }, make));
      const v = G.view(st.body);
      let path = [];
      let pid = null;
      let newIds = new Set();
      const cellOf = (x, y) => { const t = document.elementFromPoint(x, y); const c = t && t.closest('[data-r]'); return c && v.board.contains(c) ? [+c.dataset.r, +c.dataset.c] : null; };
      st.tap(v.board, (e) => {
        if (pid != null) return;
        const cell = cellOf(e.clientX, e.clientY);
        if (!cell) return;
        pid = e.pointerId;
        path = [cell];
        st.ctx.sound('tap');
        render();
      });
      st.ctx.on(v.board, 'pointermove', (e) => {
        if (e.pointerId !== pid) return;
        const cell = cellOf(e.clientX, e.clientY);
        if (!cell) return;
        const last = path[path.length - 1];
        if (cell[0] === last[0] && cell[1] === last[1]) return;
        const prev = path[path.length - 2];
        if (prev && prev[0] === cell[0] && prev[1] === cell[1]) { path.pop(); render(); return; }
        if (Math.max(Math.abs(cell[0] - last[0]), Math.abs(cell[1] - last[1])) !== 1) return;
        if (path.some(([a, b]) => a === cell[0] && b === cell[1])) return;
        const a = g[path[0][0]][path[0][1]], b = g[cell[0]][cell[1]];
        if (!a || !b || a.k !== b.k) return;
        path.push(cell);
        st.ctx.sound('tap');
        render();
      });
      const finish = (e) => {
        if (e.pointerId !== pid) return;
        pid = null;
        if (path.length >= 3 && !st.finished) {
          const kill = new Set(path.map(([a, b]) => a + ',' + b));
          // Sprengkristalle in der Kette (und Ketten von Explosionen)
          const queue = path.filter(([a, b]) => g[a][b].bomb);
          while (queue.length) {
            const [a, b] = queue.pop();
            for (let x = a - 1; x <= a + 1; x++) for (let y = b - 1; y <= b + 1; y++) {
              if (!G.inside(g, x, y) || kill.has(x + ',' + y)) continue;
              kill.add(x + ',' + y);
              if (g[x][y] && g[x][y].bomb) queue.push([x, y]);
            }
          }
          const n = kill.size;
          const k = g[path[0][0]][path[0][1]].k;
          const end = path[path.length - 1];
          kill.forEach((s) => { const [a, b] = s.split(',').map(Number); g[a][b] = null; });
          st.add(n * n * 2);
          st.ctx.sound(n > path.length ? 'boom' : 'good');
          if (path.length >= 6) g[end[0]][end[1]] = { id: G.id(), k, bomb: true };
          G.gravity(g, (r, c) => { const t = make(); newIds.add(t.id); return t; });
        }
        path = [];
        render();
      };
      st.ctx.on(v.board, 'pointerup', finish);
      st.ctx.on(v.board, 'pointercancel', finish);
      function render(W, H) {
        W = W || st.body.clientWidth; H = H || st.body.clientHeight;
        if (!W || !H) return;
        v.layout(R, Cn, W, H, 0.04);
        const inPath = new Set(path.map(([a, b]) => a + ',' + b));
        const items = [];
        for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) {
          const t = g[r][c];
          if (t) items.push({ id: t.id, r, c, html: G.gemHtml(t.k) + (t.bomb ? '<span class="special">' + Sym.h('💣') + '</span>' : ''), cls: inPath.has(r + ',' + c) ? 'sel' : '', from: newIds.has(t.id) ? { r: -1, c } : null });
        }
        newIds = new Set();
        v.sync(items);
      }
      return { render };
    },
  });

  /* ------------------------------------------------------------ Murmelfall */
  Table.registerSolo({
    id: 'murmelfall', name: 'Murmelfall', category: 'Puzzle', accent: '#ff9f43', seconds: 300,
    icon: box('#ff9f43', [[30, 74, 3], [50, 74, 2], [70, 74, 3], [50, 54, 1], [70, 54, 7]].map(([x, y, n]) => dot(x, y, 9, C[n % 7]) + '<text x="' + x + '" y="' + (y + 5) + '" font-size="12" text-anchor="middle" font-weight="900" fill="#fff">' + n + '</text>').join('') + dot(50, 24, 9, '#888') + '<path d="M50 36v8" stroke="#fff" stroke-width="3"/>'),
    description: 'Lass nummerierte Murmeln fallen. Passt die Zahl zur Länge ihrer Reihe oder Spalte, platzt sie.',
    rules: [
      'Tippe eine Spalte an, die nächste Murmel (oben) fällt hinein.',
      'Eine Murmel platzt, wenn ihre Zahl genau so groß ist wie die Anzahl Murmeln in ihrer zusammenhängenden Reihe oder in ihrer Spalte.',
      'Graue Murmeln brechen auf, wenn daneben zweimal etwas platzt. Platzen löst Kettenreaktionen aus, die immer mehr Punkte bringen.',
      'Alle 12 Würfe schiebt sich von unten eine graue Reihe hoch. Läuft eine Spalte über, ist dein Spiel vorbei.',
    ],
    setup(st) {
      const N = 7;
      const g = Array.from({ length: N }, () => Array(N).fill(null));
      const mk = (gray) => ({ id: G.id(), n: 1 + st.rng.int(N), gray: gray || 0 });
      const nextOf = () => (st.rng() < 0.15 ? mk(2) : mk(0));
      let next = nextOf(), drops = 0, busy = false;
      for (let c = 0; c < N; c++) if (st.rng() < 0.6) g[N - 1][c] = mk(st.rng() < 0.3 ? 2 : 0);
      G.gravity(g);
      const hud = el('div.solo-hud');
      st.body.appendChild(hud);
      const v = G.view(st.body);

      function runs() {
        const pop = [];
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          const t = g[r][c];
          if (!t || t.gray) continue;
          let a = c, b = c;
          while (a > 0 && g[r][a - 1]) a--;
          while (b < N - 1 && g[r][b + 1]) b++;
          let h = 0;
          for (let k = 0; k < N; k++) if (g[k][c]) h++;
          if (t.n === b - a + 1 || t.n === h) pop.push([r, c]);
        }
        return pop;
      }
      function resolve(chain, then) {
        const pop = runs();
        if (!pop.length) { busy = false; (then || afterDrop)(); return; }
        pop.forEach(([r, c]) => {
          G.N4.forEach(([dr, dc]) => {
            const t = G.inside(g, r + dr, c + dc) && g[r + dr][c + dc];
            if (t && t.gray && !pop.some(([a, b]) => a === r + dr && b === c + dc)) { t.gray--; t.id = G.id(); }
          });
        });
        pop.forEach(([r, c]) => { g[r][c] = null; });
        st.add(pop.length * 7 * chain * chain);
        st.ctx.sound(chain > 1 ? 'boom' : 'good');
        render();
        st.ctx.after(260, () => { G.gravity(g); render(); st.ctx.after(220, () => resolve(chain + 1, then)); });
      }
      function afterDrop() {
        drops++;
        if (drops % 12 === 0) {
          if (g[0].some(Boolean)) { st.done('Übergelaufen'); return; }
          for (let r = 0; r < N - 1; r++) g[r] = g[r + 1];
          g[N - 1] = Array.from({ length: N }, () => mk(2));
          st.add(17);
          render();
          busy = true;
          st.ctx.after(250, () => resolve(1, () => render()));
          return;
        }
        render();
      }
      G.input(st, v.board, {
        tap(r, c) {
          if (busy) return;
          let row = -1;
          for (let k = N - 1; k >= 0; k--) if (!g[k][c]) { row = k; break; }
          if (row < 0) { st.ctx.sound('bad'); return; }
          g[row][c] = next;
          next = nextOf();
          busy = true;
          st.ctx.sound('drop');
          render();
          st.ctx.after(240, () => resolve(1));
          if (g.every((rr) => rr.every(Boolean))) st.done('Übergelaufen');
        },
      });
      function render(W, H) {
        W = W || st.body.clientWidth; H = H || st.body.clientHeight;
        if (!W || !H) return;
        const top = H * 0.14;
        const cs = v.layout(N, N, W, H - top, 0.03);
        v.board.style.top = (top + parseFloat(v.board.style.top)) + 'px';
        const ball = (t) => t.gray ? '<span class="marble gray' + (t.gray === 1 ? ' cracked' : '') + '"></span>' : '<span class="marble" style="--g:' + C[t.n % 7] + '">' + t.n + '</span>';
        hud.style.fontSize = Math.min(cs * 0.45, top * 0.5) + 'px';
        hud.innerHTML = '<span class="next-label">Nächste:</span> <span class="next-marble">' + ball(next) + '</span> <span class="next-label">· graue Reihe in ' + (12 - (drops % 12)) + '</span>';
        const items = [];
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const t = g[r][c]; if (t) items.push({ id: t.id, r, c, html: ball(t) }); }
        v.sync(items);
      }
      return { render };
    },
  });
})();
