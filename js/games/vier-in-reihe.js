/* Vier in Reihe: Steine in Spalten fallen lassen, vier in einer Linie gewinnt. */
(function () {
  'use strict';
  // Gesicht der Kugeln
  const SMILE = 'url("' + Sym.enc('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#2a0f05"><ellipse cx="36" cy="40" rx="6" ry="10"/><ellipse cx="64" cy="40" rx="6" ry="10"/></g><g fill="#fff"><circle cx="34" cy="36" r="2.4"/><circle cx="62" cy="36" r="2.4"/></g><path d="M25 57Q50 88 75 57" fill="none" stroke="#2a0f05" stroke-width="6" stroke-linecap="round"/></svg>') + '")';
  const COLS = 7, ROWS = 6;

  function winLine(b, who) {
    const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (b[r][c] !== who) continue;
      for (const [dc, dr] of dirs) {
        const line = [[r, c]];
        for (let k = 1; k < 4; k++) {
          const rr = r + dr * k, cc = c + dc * k;
          if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS || b[rr][cc] !== who) break;
          line.push([rr, cc]);
        }
        if (line.length === 4) return line;
      }
    }
    return null;
  }

  function dropRow(b, c) {
    for (let r = ROWS - 1; r >= 0; r--) if (b[r][c] === -1) return r;
    return -1;
  }

  /* --- Computergegner: Minimax mit Alpha-Beta --- */
  function scoreWindow(cells, me) {
    let mine = 0, theirs = 0, empty = 0;
    for (const v of cells) { if (v === me) mine++; else if (v === -1) empty++; else theirs++; }
    if (mine === 4) return 1000;
    if (mine === 3 && empty === 1) return 6;
    if (mine === 2 && empty === 2) return 2;
    if (theirs === 3 && empty === 1) return -8;
    if (theirs === 2 && empty === 2) return -2;
    return 0;
  }
  function evaluate(b, me) {
    let s = 0;
    for (let r = 0; r < ROWS; r++) if (b[r][3] === me) s += 3;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (c + 3 < COLS) s += scoreWindow([b[r][c], b[r][c + 1], b[r][c + 2], b[r][c + 3]], me);
      if (r + 3 < ROWS) s += scoreWindow([b[r][c], b[r + 1][c], b[r + 2][c], b[r + 3][c]], me);
      if (r + 3 < ROWS && c + 3 < COLS) s += scoreWindow([b[r][c], b[r + 1][c + 1], b[r + 2][c + 2], b[r + 3][c + 3]], me);
      if (r - 3 >= 0 && c + 3 < COLS) s += scoreWindow([b[r][c], b[r - 1][c + 1], b[r - 2][c + 2], b[r - 3][c + 3]], me);
    }
    return s;
  }
  const ORDER = [3, 2, 4, 1, 5, 0, 6];
  function minimax(b, depth, alpha, beta, turn, me) {
    const other = 1 - me;
    if (winLine(b, me)) return 100000 + depth;
    if (winLine(b, other)) return -100000 - depth;
    const moves = ORDER.filter((c) => b[0][c] === -1);
    if (!moves.length) return 0;
    if (depth === 0) return evaluate(b, me);
    if (turn === me) {
      let best = -Infinity;
      for (const c of moves) {
        const r = dropRow(b, c); b[r][c] = me;
        best = Math.max(best, minimax(b, depth - 1, alpha, beta, other, me));
        b[r][c] = -1;
        alpha = Math.max(alpha, best); if (alpha >= beta) break;
      }
      return best;
    }
    let best = Infinity;
    for (const c of moves) {
      const r = dropRow(b, c); b[r][c] = other;
      best = Math.min(best, minimax(b, depth - 1, alpha, beta, me, me));
      b[r][c] = -1;
      beta = Math.min(beta, best); if (alpha >= beta) break;
    }
    return best;
  }
  function cpuMove(b, me, rand) {
    let best = -Infinity, choices = [];
    for (const c of ORDER) {
      if (b[0][c] !== -1) continue;
      const r = dropRow(b, c); b[r][c] = me;
      const v = minimax(b, 5, -Infinity, Infinity, 1 - me, me);
      b[r][c] = -1;
      if (v > best) { best = v; choices = [c]; } else if (v === best) choices.push(c);
    }
    return choices[Math.floor(rand() * choices.length)];
  }

  Table.register({
    id: 'vier-in-reihe',
    name: 'Vier in Reihe',
    category: 'Brett',
    accent: '#3da5ff',
    minPlayers: 2, maxPlayers: 2, cpu: true,
    layout: 'board',
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="14" width="84" height="72" rx="12" fill="#2448a8"/>' +
      [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => {
        const fill = (r === 3 && c < 3) || (r === 2 && c === 1) ? '#ff4f6d' : (r === 3 && c === 3) || (r === 2 && c === 2) || (r === 1 && c === 2) ? '#ffc83d' : '#0d1428';
        return '<circle cx="' + (23 + c * 18) + '" cy="' + (29 + r * 16) + '" r="7" fill="' + fill + '"/>';
      }).join('')).join('') + '</svg>',
    description: 'Lass abwechselnd Steine in die Spalten fallen.',
    rules: ['Tippe auf eine Spalte, dein Stein fällt nach unten.', 'Wer zuerst vier Steine in einer Reihe hat (waagerecht, senkrecht oder schräg), gewinnt.', 'Ist das Brett voll, endet es unentschieden.'],
    winLine, dropRow, cpuMove,

    start(ctx) {
      const { el } = ctx;
      const b = Array.from({ length: ROWS }, () => Array(COLS).fill(-1));
      let turn = ctx.starter();
      let busy = false;

      const board = el('div.c4-board');
      const cells = [];
      for (let c = 0; c < COLS; c++) {
        const col = el('div.c4-col', { 'data-col': c });
        cells[c] = [];
        for (let r = 0; r < ROWS; r++) {
          const hole = el('div.c4-hole');
          cells[c][r] = hole;
          col.appendChild(hole);
        }
        ctx.tap(col, () => { if (!busy && !ctx.players[turn].cpu) play(c); });
        board.appendChild(col);
      }
      ctx.center.appendChild(board);

      function updateTurn() {
        ctx.setActive(turn);
        ctx.players.forEach((p, i) => ctx.setStatus(i, i === turn ? (p.cpu ? 'denkt nach…' : 'Du bist dran') : ''));
        if (ctx.players[turn].cpu) {
          busy = true;
          ctx.after(450, () => { busy = false; play(cpuMove(b, turn, ctx.rng)); });
        }
      }

      function play(c) {
        const r = dropRow(b, c);
        if (r < 0) { ctx.sound('bad'); return; }
        b[r][c] = turn;
        const disc = el('div.c4-disc', { style: { '--pc': ctx.players[turn].color, '--drop': (r + 1), '--smile': SMILE } });
        cells[c][r].appendChild(disc);
        ctx.sound('drop');
        const line = winLine(b, turn);
        if (line) {
          line.forEach(([rr, cc], k) => { cells[cc][rr].classList.add('win'); setTimeout(() => ctx.fx.burst(cells[cc][rr], { n: 18, kind: 'star', colors: [ctx.players[turn].color, '#ffffff', '#ffd21c'], speed: 300, size: 8, glow: 50 }), 350 + k * 90); });
          ctx.setActive(null);
          ctx.finish({ winners: [turn] });
          return;
        }
        if (b[0].every((v) => v !== -1)) { ctx.setActive(null); ctx.finish({ winners: [] }); return; }
        turn = 1 - turn;
        updateTurn();
      }

      updateTurn();
    },
  });
})();
