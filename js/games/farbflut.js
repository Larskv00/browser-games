/* Farbflut: Farbe wählen und alle angrenzenden Felder dieser Farbe erobern. */
(function () {
  'use strict';
  const COLS = 16, ROWS = 11;
  const PALETTE = ['#9b5de5', '#f15bb5', '#fee440', '#00bbf9', '#00f5d4', '#ff8c42'];
  // Startecke je Sitzplatz (bottom, left, top, right)
  const CORNER = { bottom: [ROWS - 1, 0], left: [0, 0], top: [0, COLS - 1], right: [ROWS - 1, COLS - 1] };

  function neighbors(r, c) {
    const n = [];
    if (r > 0) n.push([r - 1, c]); if (r < ROWS - 1) n.push([r + 1, c]);
    if (c > 0) n.push([r, c - 1]); if (c < COLS - 1) n.push([r, c + 1]);
    return n;
  }

  /** Liefert die Felder, die Spieler p mit Farbe col erobern würde. */
  function captureSet(color, owner, p, col) {
    const seen = new Set();
    const stack = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (owner[r][c] === p) stack.push([r, c]);
    const res = [];
    while (stack.length) {
      const [r, c] = stack.pop();
      for (const [nr, nc] of neighbors(r, c)) {
        const k = nr * COLS + nc;
        if (seen.has(k) || owner[nr][nc] !== -1 || color[nr][nc] !== col) continue;
        seen.add(k);
        res.push([nr, nc]);
        stack.push([nr, nc]);
      }
    }
    return res;
  }

  Table.register({
    id: 'farbflut',
    name: 'Farbflut',
    category: 'Brett',
    accent: '#00bbf9',
    minPlayers: 2, maxPlayers: 4, cpu: true,
    layout: 'board',
    icon: '<svg viewBox="0 0 100 100">' + Array.from({ length: 25 }, (_, i) => {
      const r = Math.floor(i / 5), c = i % 5;
      const cols = ['#9b5de5', '#f15bb5', '#fee440', '#00bbf9', '#00f5d4', '#ff8c42'];
      const col = r + c < 3 ? '#00bbf9' : r - c > 2 ? '#f15bb5' : cols[(r * 7 + c * 3) % 6];
      return '<rect x="' + (10 + c * 16) + '" y="' + (10 + r * 16) + '" width="15" height="15" rx="3" fill="' + col + '"/>';
    }).join('') + '</svg>',
    description: 'Wähle Farben und breite dich von deiner Ecke aus.',
    rules: [
      'Jeder startet in einer Ecke. Wer dran ist, wählt in seiner Leiste eine Farbe.',
      'Dein Gebiet nimmt die Farbe an und schluckt alle angrenzenden Felder dieser Farbe.',
      'Die aktuellen Farben der Gegner sind gesperrt.',
      'Sind alle Felder verteilt (oder geht nichts mehr), gewinnt das größte Gebiet.',
    ],
    captureSet, COLS, ROWS,

    start(ctx) {
      const { el } = ctx;
      const n = ctx.players.length;
      const color = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => ctx.rng.int(PALETTE.length)));
      const owner = Array.from({ length: ROWS }, () => Array(COLS).fill(-1));
      const current = [];
      const scores = ctx.players.map(() => 1);
      let turn = ctx.rng.int(n);
      let busy = false;
      let idleTurns = 0;

      // Startecken setzen, Startfarben verschieden machen
      ctx.bars.forEach((bar, i) => {
        const [r, c] = CORNER[bar.side];
        owner[r][c] = i;
        while (current.includes(color[r][c])) color[r][c] = (color[r][c] + 1) % PALETTE.length;
        current[i] = color[r][c];
      });
      // Startgebiete gleich ausdehnen
      ctx.players.forEach((_, i) => {
        captureSet(color, owner, i, current[i]).forEach(([r, c]) => { owner[r][c] = i; });
      });

      const board = el('div.ff-board', { style: { '--cols': COLS, '--rows': ROWS } });
      const cells = [];
      for (let r = 0; r < ROWS; r++) {
        cells[r] = [];
        for (let c = 0; c < COLS; c++) {
          const cell = el('div.ff-cell');
          cells[r][c] = cell;
          board.appendChild(cell);
        }
      }
      ctx.center.appendChild(board);

      const buttons = ctx.players.map((p, pi) => PALETTE.map((col, ci) => {
        const b = el('button.ff-pick', { style: { background: col }, 'data-color': ci });
        ctx.tap(b, () => {
          if (busy || turn !== pi || ctx.players[pi].cpu) return;
          if (current.includes(ci)) { ctx.sound('bad'); return; }
          choose(ci);
        });
        ctx.bars[pi].controls.appendChild(b);
        return b;
      }));

      function render(fresh) {
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
          const o = owner[r][c];
          const cell = cells[r][c];
          cell.style.background = PALETTE[o >= 0 ? current[o] : color[r][c]];
          cell.style.setProperty('--pc', o >= 0 ? ctx.players[o].color : 'transparent');
          cell.classList.toggle('owned', o >= 0);
          if (fresh && fresh.has(r * COLS + c)) {
            cell.classList.remove('fresh'); void cell.offsetWidth; cell.classList.add('fresh');
          }
        }
        ctx.players.forEach((_, i) => {
          let s = 0;
          for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (owner[r][c] === i) s++;
          scores[i] = s;
          ctx.setScore(i, s);
        });
        buttons.forEach((btns, pi) => btns.forEach((b, ci) => {
          b.classList.toggle('blocked', current.includes(ci));
          b.classList.toggle('mine', current[pi] === ci);
          b.disabled = turn !== pi;
        }));
      }

      function choose(ci) {
        current[turn] = ci;
        const got = captureSet(color, owner, turn, ci);
        got.forEach(([r, c]) => { owner[r][c] = turn; });
        ctx.sound(got.length ? 'good' : 'tap');
        idleTurns = got.length ? 0 : idleTurns + 1;
        render(new Set(got.map(([r, c]) => r * COLS + c)));
        const free = owner.flat().filter((o) => o === -1).length;
        const total = ROWS * COLS;
        const leader = Math.max(...scores);
        const second = scores.slice().sort((a, b) => b - a)[1] || 0;
        const reachable = ctx.players.some((_, i) => PALETTE.some((__, k) => !current.some((cc, j) => j !== i && cc === k) && captureSet(color, owner, i, k).length));
        if (free === 0 || !reachable || idleTurns >= n * 3 || (n === 2 && leader > total / 2) || leader - second > free) {
          ctx.setActive(null);
          ctx.finish({ scores: scores.slice(), unit: 'Felder' });
          return;
        }
        turn = (turn + 1) % n;
        updateTurn();
      }

      function cpuPick() {
        let best = -1, bestCols = [];
        PALETTE.forEach((_, k) => {
          if (current.includes(k)) return;
          const g = captureSet(color, owner, turn, k).length;
          if (g > best) { best = g; bestCols = [k]; } else if (g === best) bestCols.push(k);
        });
        return ctx.rng.pick(bestCols);
      }

      function updateTurn() {
        ctx.setActive(turn);
        ctx.players.forEach((p, i) => ctx.setStatus(i, i === turn ? (p.cpu ? 'denkt nach…' : 'Wähle eine Farbe') : ''));
        render();
        if (ctx.players[turn].cpu) {
          busy = true;
          ctx.after(600, () => { busy = false; choose(cpuPick()); });
        }
      }

      updateTurn();
    },
  });
})();
