/* Ringe-Duell: Tic-Tac-Toe mit Ringen in drei Größen, bis zu drei Ringe pro Feld. */
(function () {
  'use strict';
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const RADII = [14, 27, 40]; // Radien im 100er-SVG für klein, mittel, groß
  const SIZE_NAMES = ['klein', 'mittel', 'groß'];

  /** Gibt die Gewinn-Ringe zurück ([zelle, größe]...) oder null. */
  function findWin(cells, p) {
    for (let i = 0; i < 9; i++) if (cells[i].every((o) => o === p)) return [[i, 0], [i, 1], [i, 2]];
    for (const [a, b, c] of LINES) {
      for (let s = 0; s < 3; s++) if (cells[a][s] === p && cells[b][s] === p && cells[c][s] === p) return [[a, s], [b, s], [c, s]];
      if (cells[a][0] === p && cells[b][1] === p && cells[c][2] === p) return [[a, 0], [b, 1], [c, 2]];
      if (cells[a][2] === p && cells[b][1] === p && cells[c][0] === p) return [[a, 2], [b, 1], [c, 0]];
    }
    return null;
  }

  function legalMoves(cells, stock) {
    const moves = [];
    for (let s = 0; s < 3; s++) {
      if (stock[s] <= 0) continue;
      for (let i = 0; i < 9; i++) if (cells[i][s] === -1) moves.push([i, s]);
    }
    return moves;
  }

  function cpuChoose(cells, stocks, me, order, rand) {
    const mine = legalMoves(cells, stocks[me]);
    // 1. selbst gewinnen
    for (const [i, s] of mine) {
      cells[i][s] = me; const w = findWin(cells, me); cells[i][s] = -1;
      if (w) return [i, s];
    }
    // 2. Gewinnzug des nächsten Gegners blockieren
    for (const opp of order) {
      if (opp === me) continue;
      for (const [i, s] of legalMoves(cells, stocks[opp])) {
        if (cells[i][s] !== -1) continue;
        cells[i][s] = opp; const w = findWin(cells, opp); cells[i][s] = -1;
        if (w && stocks[me][s] > 0) return [i, s];
      }
    }
    // 3. Mitte bevorzugen, sonst zufällig
    const center = mine.filter(([i]) => i === 4);
    if (center.length && rand() < 0.6) return center[Math.floor(rand() * center.length)];
    return mine[Math.floor(rand() * mine.length)];
  }

  /** Plastischer Ring: Schatten, Rand, Farbe und Lichtkante. */
  function torus(color, size, win) {
    const r = RADII[size], c = (rr, w, col, more) => '<circle cx="50" cy="50" r="' + rr + '" stroke="' + col + '" stroke-width="' + w + '"' + (more || '') + '/>';
    return '<g class="rd-ring' + (win ? ' win' : '') + '"><circle cx="51" cy="53" r="' + r + '" stroke="#000" stroke-opacity=".5" stroke-width="11"/>' + c(r, 11, Art.darker(color, 0.55)) + c(r, 8.6, color) +
      c(r, 4.4, Art.lighter(color, 0.38)) + c(r + 1.2, 1.5, '#fff', ' stroke-opacity=".85" stroke-dasharray="' + (r * 1.5).toFixed(1) + ' ' + (r * 6).toFixed(1) + '" stroke-linecap="round" transform="rotate(195 50 50)"') + '</g>';
  }
  function ringSvg(color, sizes) {
    return '<svg viewBox="0 0 100 100">' + sizes.map((s) => torus(color, s)).join('') + '</svg>';
  }

  Table.register({
    id: 'ringe-duell',
    name: 'Ringe-Duell',
    category: 'Brett',
    accent: '#ff8a3d',
    minPlayers: 2, maxPlayers: 4, cpu: true,
    layout: 'board',
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="14" fill="#2a2140"/>' +
      '<path d="M36 14v72M64 14v72M14 36h72M14 64h72" stroke="#5b4a85" stroke-width="3"/>' +
      '<circle cx="50" cy="50" r="11" fill="none" stroke="#ff8a3d" stroke-width="4"/><circle cx="50" cy="50" r="5" fill="none" stroke="#ff8a3d" stroke-width="3"/>' +
      '<circle cx="25" cy="25" r="8" fill="none" stroke="#3da5ff" stroke-width="4"/><circle cx="75" cy="75" r="9" fill="none" stroke="#35d07f" stroke-width="4"/></svg>',
    description: 'Drei-in-einer-Reihe mit Ringen in drei Größen.',
    rules: [
      'Jeder hat 3 kleine, 3 mittlere und 3 große Ringe. Wähle in deiner Leiste eine Größe und tippe ein Feld an.',
      'In jedes Feld passt von jeder Größe ein Ring.',
      'Gewonnen hat, wer drei gleich große Ringe in einer Reihe hat, drei Ringe der Größe nach (klein, mittel, groß) in einer Reihe, oder alle drei Größen in einem Feld.',
      'Kann niemand mehr setzen, endet das Spiel unentschieden.',
    ],
    findWin, legalMoves,

    start(ctx) {
      const { el } = ctx;
      const n = ctx.players.length;
      const cells = Array.from({ length: 9 }, () => [-1, -1, -1]);
      const stocks = ctx.players.map(() => [3, 3, 3]);
      const selected = ctx.players.map(() => 2);
      let turn = ctx.starter();
      let busy = false;

      const board = el('div.rd-board');
      const cellEls = cells.map((_, i) => {
        const c = el('div.rd-cell', { 'data-cell': i });
        ctx.tap(c, () => { if (!busy && !ctx.players[turn].cpu) tryPlace(i, selected[turn]); });
        board.appendChild(c);
        return c;
      });
      ctx.center.appendChild(board);

      const pickers = ctx.players.map((p, pi) => {
        const btns = [0, 1, 2].map((s) => {
          const b = el('button.rd-pick', { 'data-size': s, title: SIZE_NAMES[s] }, el('span.rd-pick-ring', { html: ringSvg(p.color, [s]) }), el('span.rd-count'));
          ctx.tap(b, () => {
            if (stocks[pi][s] <= 0) { ctx.sound('bad'); return; }
            selected[pi] = s; ctx.sound('tap'); renderPickers();
          });
          ctx.bars[pi].controls.appendChild(b);
          return b;
        });
        return btns;
      });

      function renderPickers() {
        pickers.forEach((btns, pi) => btns.forEach((b, s) => {
          b.querySelector('.rd-count').textContent = '×' + stocks[pi][s];
          b.classList.toggle('on', selected[pi] === s);
          b.classList.toggle('empty', stocks[pi][s] <= 0);
        }));
      }

      function renderCell(i, win) {
        const parts = [];
        for (let s = 0; s < 3; s++) {
          const o = cells[i][s];
          if (o < 0) continue;
          const isWin = win && win.some(([wi, ws]) => wi === i && ws === s);
          parts.push(torus(ctx.players[o].color, s, isWin));
        }
        cellEls[i].innerHTML = '<svg viewBox="0 0 100 100">' + parts.join('') + '</svg>';
      }

      function tryPlace(i, s) {
        if (stocks[turn][s] <= 0) {
          // automatisch eine verfügbare Größe nehmen
          const alt = [2, 1, 0].find((x) => stocks[turn][x] > 0 && cells[i][x] === -1);
          if (alt == null) { ctx.sound('bad'); return; }
          s = alt;
        }
        if (cells[i][s] !== -1) { ctx.sound('bad'); cellEls[i].classList.add('shake'); ctx.after(300, () => cellEls[i].classList.remove('shake')); return; }
        cells[i][s] = turn;
        stocks[turn][s]--;
        if (stocks[turn][s] <= 0) {
          const alt = [2, 1, 0].find((x) => stocks[turn][x] > 0);
          if (alt != null) selected[turn] = alt;
        }
        ctx.sound('drop');
        const win = findWin(cells, turn);
        renderCell(i, null);
        ctx.fx.bump(cellEls[i]);
        renderPickers();
        if (win) {
          const who = turn;
          win.forEach(([wi], k) => { renderCell(wi, win); setTimeout(() => ctx.fx.burst(cellEls[wi], { n: 18, kind: 'star', colors: [ctx.players[who].color, '#ffffff', '#ffd21c'], speed: 300, size: 8, ring: 60 }), 150 + k * 110); });
          ctx.setActive(null);
          ctx.finish({ winners: [turn] });
          return;
        }
        nextTurn();
      }

      function nextTurn() {
        for (let k = 1; k <= n; k++) {
          const cand = (turn + k) % n;
          if (legalMoves(cells, stocks[cand]).length) { turn = cand; updateTurn(); return; }
        }
        ctx.setActive(null);
        ctx.finish({ winners: [], note: 'Keine Züge mehr möglich.' });
      }

      function updateTurn() {
        ctx.setActive(turn);
        ctx.players.forEach((p, i) => ctx.setStatus(i, i === turn ? (p.cpu ? 'denkt nach…' : 'Du bist dran') : ''));
        if (ctx.players[turn].cpu) {
          busy = true;
          ctx.after(550, () => {
            busy = false;
            const order = ctx.players.map((_, k) => (turn + 1 + k) % n);
            const [i, s] = cpuChoose(cells, stocks, turn, order, ctx.rng);
            tryPlace(i, s);
          });
        }
      }

      renderPickers();
      updateTurn();
    },
  });
})();
