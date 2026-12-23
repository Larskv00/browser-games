/* Gruppen-Puzzles: Fruchtgruppen und Wollknäuel. */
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
    const v = G.view(st.body, { fx: st.ctx.fx });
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
      const top = G.headroom(st, H, 0.12, H * Cn / R);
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
        hud: () => 'Level ' + level + ' · ' + movesLeft + ' Züge ' + goals.map((x) => '<span class="goal">' + G.gemHtml(x.k) + (x.n > 0 ? x.n : '✓') + '</span>').join(''),
      });
      return { render: s.render };
    },
  });
})();
