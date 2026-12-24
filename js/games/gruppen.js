/* Gruppen-Puzzles: Fruchtgruppen und Wollknäuel. */
(function () {
  'use strict';
  const { el } = U;
  const G = Grid;
  const box = (accent, inner) => '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="16" fill="' + accent + '33"/>' + inner + '</svg>';
  const dot = (x, y, r, f) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '"/>';
  const C = G.GEM_COLORS;

  /** Bild eines Sondersteins. */
  function spHtml(t) {
    if (t.sp === 'farbe') return G.gemHtml(t.k) + '<span class="special">' + Sym.h('🌈') + '</span>';
    if (t.sp === 'bombe') return '<span class="gem bomb"></span><span class="special">' + Sym.h('💣') + '</span>';
    return '<span class="gem bomb"></span><span class="gr-rakete ' + t.sp + '"><svg viewBox="0 0 100 100"><path d="M8 50L30 28V41H70V28L92 50L70 72V59H30V72Z" fill="#ffd21c" stroke="#5a1c00" stroke-width="5" stroke-linejoin="round"/><path d="M20 47L28 38V45H72V38" fill="none" stroke="#fff6c0" stroke-width="4" stroke-linecap="round"/></svg></span>';
  }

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
    const same = (a, b) => a && b && !a.sp && !b.sp && a.k === b.k;
    const hasGroup = () => g.some((row, r) => row.some((t, c) => t && (t.sp || G.group(g, r, c, same).length >= 2)));
    /** Felder, die ein Sonderstein abräumt. h/v: Reihe oder Spalte, bombe: 3 × 3, farbe: alle einer Farbe. */
    function area(t, r, c) {
      const out = [];
      for (let a = 0; a < R; a++) for (let b = 0; b < Cn; b++) {
        const x = g[a][b];
        if (x && (t.sp === 'h' ? a === r : t.sp === 'v' ? b === c : t.sp === 'bombe' ? Math.abs(a - r) <= 1 && Math.abs(b - c) <= 1 : x.k === t.k && !x.sp || (a === r && b === c))) out.push([a, b]);
      }
      return out;
    }
    /** Lichtstrahl einer Rakete über Reihe oder Spalte. */
    function beam(t, r, c) {
      if (t.sp !== 'h' && t.sp !== 'v') return;
      const n = el('div.gr-beam.' + t.sp, { style: t.sp === 'h' ? { top: (r + 0.5) / R * 100 + '%' } : { left: (c + 0.5) / Cn * 100 + '%' } });
      v.board.appendChild(n);
      st.ctx.after(420, () => n.remove());
    }
    G.input(st, v.board, {
      tap(r, c) {
        const t = g[r][c];
        if (!t) return;
        let cells;
        if (t.sp) {
          // Sondersteine zünden sich gegenseitig
          const seen = new Set([r + ',' + c]);
          cells = [[r, c]];
          for (let i = 0; i < cells.length; i++) {
            const [a, b] = cells[i], x = g[a][b];
            if (!x.sp) continue;
            beam(x, a, b);
            area(x, a, b).forEach(([p, q]) => { const k = p + ',' + q; if (!seen.has(k)) { seen.add(k); cells.push([p, q]); } });
          }
          st.ctx.sound('boom');
        } else {
          cells = G.group(g, r, c, same);
          if (cells.length < 2) { st.ctx.sound('bad'); return; }
          st.ctx.sound('good');
        }
        const removed = cells.map(([a, b]) => g[a][b]);
        cells.forEach(([a, b]) => { g[a][b] = null; });
        if (!t.sp && o.specials && cells.length >= 5) {
          const sp = cells.length >= 9 ? 'farbe' : cells.length >= 7 ? 'bombe' : st.rng() < 0.5 ? 'h' : 'v';
          g[r][c] = { id: G.id(), sp, k: sp === 'farbe' ? t.k : -1 };
        }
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
        if (t) items.push({ id: t.id, r, c, html: t.sp ? spHtml(t) : G.gemHtml(t.k), from: newIds.has(t.id) ? { r: -1, c } : null });
      }
      newIds = new Set();
      v.sync(items);
    }
    state.render = render;
    return state;
  }

  /* Fruchtgruppen: nichts fällt nach, das Glas füllt sich, wer schnell ist, bekommt den hohen Faktor */
  const ITEMS = [{ k: 'bombe', sy: '💣', at: 16, tip: '3 × 3 Felder' }, { k: 'blitz', sy: '⚡', at: 36, tip: 'Reihe und Spalte' }, { k: 'farbe', sy: '🌈', at: 60, tip: 'eine ganze Sorte' }];
  Table.registerSolo({
    id: 'fruchtgruppen', name: 'Fruchtgruppen', category: 'Puzzle', accent: '#ff6f91', seconds: 180,
    icon: box('#ff6f91', dot(30, 34, 11, C[0]) + dot(52, 34, 11, C[0]) + dot(52, 56, 11, C[0]) + dot(30, 56, 11, C[1]) + dot(74, 56, 11, C[3]) + dot(74, 34, 11, C[2]) + dot(41, 78, 9, C[3]) + dot(63, 78, 9, C[2])),
    description: 'Räume Fruchtgruppen ab, bis das Feld leer ist, und mixe dabei die Früchte vom Rezept.',
    rules: [
      'Tippe eine Gruppe aus mindestens 2 gleichen Früchten an, die sich berühren. Sie verschwindet, der Rest rutscht zusammen. Es kommen keine neuen nach.',
      'Große Gruppen bringen viel mehr Punkte. Alles wird mit dem Faktor malgenommen: Er beginnt bei ×5 und sinkt mit der Zeit, bis das nächste Feld kommt.',
      'Das Rezept zeigt, welche Früchte du sammeln sollst. Schaffst du es, gibt es einen Bonus.',
      'Jede Frucht füllt das Glas. Bei den drei Marken bekommst du 💣, ⚡ und 🌈. Tippe den Helfer an und dann ein Feld.',
      'Geht nichts mehr, kommt ein neues Feld. Je weniger Früchte übrig sind, desto höher der Bonus. Nach 3 Minuten zählen die Punkte.',
    ],
    setup(st) {
      const R = 8, Cn = 9, BOARD_T = 45, FULL = 60;
      const fx = st.ctx.fx, rot = () => st.zone.rot;
      let g, level = 0, recipe = [], start = 0, fill = 0, armed = -1, lock = false;
      const have = [false, false, false];
      const hud = el('div.solo-hud.fg-hud');
      st.body.appendChild(hud);
      const v = G.view(st.body, { fx });
      const same = (a, b) => a && b && a.k === b.k;
      const factor = () => Math.max(1, 5 - Math.floor((performance.now() - start) / 1000 / (BOARD_T / 5)));
      const hasGroup = () => g.some((row, r) => row.some((t, c) => t && G.group(g, r, c, same).length >= 2));

      function board() {
        level++;
        const n = Math.min(6, 3 + Math.ceil(level / 2));
        g = Array.from({ length: R }, () => Array(Cn).fill(null));
        // Nachbarn stecken an, so entstehen auch große Gruppen
        for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) {
          const near = [r && g[r - 1][c], c && g[r][c - 1]].filter(Boolean);
          g[r][c] = { id: G.id(), k: near.length && st.rng() < 0.38 ? near[st.rng.int(near.length)].k : st.rng.int(n) };
        }
        if (!hasGroup()) { level--; board(); return; }
        const count = (k) => g.flat().filter((t) => t.k === k).length;
        recipe = st.rng.shuffle(Array.from({ length: n }, (_, k) => k)).slice(0, 2).map((k) => ({ k, n: Math.max(4, Math.round(count(k) * 0.75)) }));
        start = performance.now();
        fresh = true;
      }
      let fresh = true;
      board();

      function clear(cells, base, at) {
        const f = factor(), pts = base * f;
        let hit = false;
        cells.forEach(([r, c]) => {
          const x = recipe.find((q) => q.k === g[r][c].k);
          if (x && x.n > 0) { x.n--; hit = true; }
          g[r][c] = null;
        });
        st.add(pts);
        if (pts >= 60) fx.pop(v.board, '+' + pts, { rot: rot(), size: Math.min(72, 26 + cells.length * 3), color: '#ffe14a' });
        if (hit && recipe.every((q) => q.n <= 0)) {
          const b = 150 + 100 * level;
          st.add(b);
          st.ctx.sound('win');
          fx.pop(v.board, 'Rezept fertig! +' + b, { rot: rot(), size: 40, color: '#8aff6a', ms: 1700, delay: 350 });
        }
        G.gravity(g);
        // leere Spalten schließen
        const cols = Array.from({ length: Cn }, (_, c) => g.map((row) => row[c])).filter((col) => col.some(Boolean));
        for (let c = 0; c < Cn; c++) for (let r = 0; r < R; r++) g[r][c] = cols[c] ? cols[c][r] : null;
        void at;
        render();
        if (!hasGroup()) finishBoard();
      }
      function finishBoard() {
        lock = true;
        const left = g.flat().filter(Boolean).length, b = Math.max(0, 300 - left * 20) + (left ? 0 : 300);
        st.ctx.after(500, () => {
          if (st.finished) return;
          if (b) { st.add(b); st.ctx.sound('win'); }
          fx.pop(v.board, left ? 'Noch ' + left + ' übrig · +' + b : 'Alles leer! +' + b, { rot: rot(), size: 34, color: '#ffe14a', ms: 1500 });
          if (!left) fx.burst(v.board, { n: 50, kind: 'star', speed: 480, size: 10, life: 1 });
          st.ctx.after(900, () => { if (st.finished) return; board(); lock = false; render(); });
        });
      }
      function grow(n) {
        const was = fill;
        fill += n;
        ITEMS.forEach((it, i) => {
          if (was < it.at && fill >= it.at) {
            if (have[i]) st.add(100); else { have[i] = true; fx.burst(hud, { n: 18, kind: 'star', speed: 200, size: 7, life: 0.7 }); st.ctx.sound('win'); }
          }
        });
        if (fill >= FULL) fill -= FULL;
      }
      st.tap(hud, (e) => {
        const b = e.target.closest('[data-item]');
        if (!b || lock) return;
        const i = +b.dataset.item;
        if (!have[i]) { st.ctx.sound('bad'); return; }
        armed = armed === i ? -1 : i;
        st.ctx.sound('tap');
        render();
      });
      G.input(st, v.board, {
        tap(r, c) {
          if (lock || !g[r][c]) return;
          if (armed >= 0) {
            const kind = ITEMS[armed].k, k = g[r][c].k, cells = [];
            for (let a = 0; a < R; a++) for (let b = 0; b < Cn; b++) if (g[a][b] && (kind === 'bombe' ? Math.abs(a - r) <= 1 && Math.abs(b - c) <= 1 : kind === 'blitz' ? a === r || b === c : g[a][b].k === k)) cells.push([a, b]);
            have[armed] = false; armed = -1;
            st.ctx.sound('boom');
            clear(cells, cells.length * 10);
            return;
          }
          const cells = G.group(g, r, c, same);
          if (cells.length < 2) { st.ctx.sound('bad'); return; }
          st.ctx.sound('good');
          grow(cells.length);
          clear(cells, cells.length * (cells.length - 1));
        },
      });
      let shown = '';
      function paintHud(force) {
        const f = factor(), q = 1 - Math.min(1, (performance.now() - start) / 1000 / BOARD_T);
        const key = f + '|' + level + '|' + armed + '|' + have + '|' + fill + '|' + recipe.map((x) => x.n);
        if (force || key !== shown) {
          shown = key;
          hud.innerHTML = '<span class="fg-mult f' + f + '">×' + f + '</span><span class="hud-bar fg-time"><i></i></span>' +
            '<span class="fg-rez">Rezept ' + recipe.map((x) => '<span class="goal">' + G.gemHtml(x.k) + (x.n > 0 ? x.n : '✓') + '</span>').join('') + '</span>' +
            '<span class="fg-glas"><i style="width:' + fill / FULL * 100 + '%"></i>' + ITEMS.map((it, i) => '<button data-item="' + i + '" class="' + (have[i] ? 'on' : '') + (armed === i ? ' armed' : '') + '" style="left:' + it.at / FULL * 100 + '%">' + Sym.h(it.sy) + '</button>').join('') + '</span>';
        }
        const bar = hud.querySelector('.fg-time i');
        if (bar) bar.style.width = q * 100 + '%';
      }
      st.ctx.every(250, () => { if (!st.finished) paintHud(); });
      function render(W, H) {
        W = W || st.body.clientWidth; H = H || st.body.clientHeight;
        if (!W || !H) return;
        const top = G.headroom(st, H, 0.17, H * Cn / R);
        v.layout(R, Cn, W, H - top, 0.03);
        v.board.style.top = (top + parseFloat(v.board.style.top)) + 'px';
        hud.style.fontSize = Math.max(12, Math.min(top * 0.3, 22)) + 'px';
        v.board.classList.toggle('fg-aim', armed >= 0);
        paintHud(true);
        const items = [];
        for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) { const t = g[r][c]; if (t) items.push({ id: t.id, r, c, html: G.gemHtml(t.k), from: fresh ? { r: r - R, c } : null }); }
        fresh = false;
        v.sync(items);
      }
      return { render };
    },
  });

  Table.registerSolo({
    id: 'wollknaeuel', name: 'Wollknäuel', category: 'Puzzle', accent: '#c77dff', seconds: 300,
    icon: box('#c77dff', dot(36, 44, 18, '#c77dff') + '<path d="M22 38q14 10 28-6M24 52q18 4 28-14M30 60q14-2 22-24" stroke="#fff8" stroke-width="2.5" fill="none"/>' + dot(70, 64, 13, C[3]) + '<text x="70" y="70" font-size="14" text-anchor="middle">💥</text>'),
    description: 'Erfülle die Level-Ziele mit begrenzten Zügen. Große Gruppen werden zu Raketen und Bomben.',
    rules: [
      'Tippe Gruppen aus mindestens 2 gleichen Knäueln an.',
      'Oben steht dein Ziel: so viele Knäuel einer Farbe sammeln, mit begrenzten Zügen.',
      'Große Gruppen hinterlassen Helfer: ab 5 eine Rakete (räumt eine Reihe oder Spalte), ab 7 eine Bombe, ab 9 einen Regenbogen (räumt alle Knäuel dieser Farbe).',
      'Tippe einen Helfer an, um ihn zu zünden. Trifft er andere Helfer, zünden die gleich mit.',
      'Ziel erreicht: Bonus für übrige Züge und das nächste Level. Züge alle: Spiel vorbei.',
    ],
    setup(st) {
      let level = 1, goals, movesLeft;
      const newLevel = () => {
        const ks = st.rng.shuffle([0, 1, 2, 3, 4]).slice(0, Math.min(4, 1 + Math.ceil(level / 2)));
        goals = ks.map((k) => ({ k, n: 18 + level * 5 + st.rng.int(6) }));
        movesLeft = 16 + ks.length * 5;
      };
      newLevel();
      const s = tapGroups(st, {
        rows: 9, cols: 8, colors: 5, specials: true,
        onClear(removed, n) {
          st.add(n * 5);
          removed.forEach((t) => { if (t && !t.sp) { const gl = goals.find((x) => x.k === t.k); if (gl && gl.n > 0) gl.n--; } });
          movesLeft--;
        },
        after() {
          if (goals.every((x) => x.n <= 0)) {
            st.add(movesLeft * 25 + level * 50);
            st.ctx.sound('win');
            st.ctx.fx.pop(st.body, 'Level geschafft +' + (movesLeft * 25 + level * 50), { size: 34, color: '#ffe14a', ms: 1500 });
            st.ctx.fx.burst(st.body, { n: 40, kind: 'star', speed: 420, size: 9, life: 1 });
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
