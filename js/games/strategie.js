/* Strategie-Brettspiele: Seeschlacht, Umdreher (Reversi für bis zu 4), Drehfünf (setzen und drehen), Kugelstoß (Kugeln schieben). */
(function () {
  'use strict';
  const { el } = U;
  const { s } = Brett;
  const svgBox = (bg, inner) => '<svg viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" rx="16" fill="' + bg + '"/>' + inner + '</svg>';

  /* ======================================================= Seeschlacht */
  const SEA = 8, FLEET = [4, 3, 3, 2, 2];
  function placeFleet(rng) {
    for (let tries = 0; tries < 500; tries++) {
      const occ = Array.from({ length: SEA }, () => Array(SEA).fill(-1));
      const ships = [];
      let ok = true;
      for (let i = 0; i < FLEET.length && ok; i++) {
        const len = FLEET[i];
        let placed = false;
        for (let t = 0; t < 200 && !placed; t++) {
          const hor = rng() < 0.5;
          const r = rng.int(hor ? SEA : SEA - len + 1), c = rng.int(hor ? SEA - len + 1 : SEA);
          const cells = Array.from({ length: len }, (_, k) => (hor ? [r, c + k] : [r + k, c]));
          // Schiffe berühren sich nicht
          const free = cells.every(([rr, cc]) => {
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
              const y = rr + dr, x = cc + dc;
              if (y >= 0 && y < SEA && x >= 0 && x < SEA && occ[y][x] >= 0) return false;
            }
            return true;
          });
          if (!free) continue;
          cells.forEach(([rr, cc]) => { occ[rr][cc] = i; });
          ships.push({ cells, hits: 0, len });
          placed = true;
        }
        ok = placed;
      }
      if (ok) return { occ, ships };
    }
    throw new Error('Flotte passt nicht');
  }

  Table.register({
    id: 'seeschlacht', name: 'Seeschlacht', category: 'Brett', accent: '#2f7fd1',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 2, cpu: true, layout: 'zones',
    icon: svgBox('#123a66', Array.from({ length: 16 }, (_, i) => '<rect x="' + (16 + (i % 4) * 17) + '" y="' + (16 + Math.floor(i / 4) * 17) + '" width="15" height="15" rx="3" fill="#1f5a99"/>').join('') +
      '<rect x="16" y="33" width="49" height="15" rx="7" fill="#9aa7bd"/><text x="75" y="80" font-size="14" text-anchor="middle">💥</text><text x="41" y="80" font-size="12" text-anchor="middle">💧</text>'),
    description: 'Jeder hat eine versteckte Flotte. Schieße reihum auf die Meere der anderen.',
    rules: [
      'Jede Flotte (4er, zwei 3er, zwei 2er) liegt verdeckt im eigenen Meer. Halte 👁 gedrückt, um deine Schiffe zu sehen.',
      'Wer dran ist, tippt ein Feld im Meer eines Gegners an. Treffer 💥 = nochmal schießen, Wasser 💧 = der Nächste ist dran.',
      'Ist ein Schiff ganz getroffen, wird es aufgedeckt. Wer keine Schiffe mehr hat, scheidet aus.',
      'Wer als Letzter noch Schiffe hat, gewinnt.',
    ],
    placeFleet,
    start(ctx) {
      const n = ctx.players.length;
      const fleets = ctx.players.map(() => placeFleet(ctx.rng));
      const shots = ctx.players.map(() => Array.from({ length: SEA }, () => Array(SEA).fill(0))); // 0 offen, 1 Wasser, 2 Treffer
      const alive = ctx.players.map(() => true);
      let turn = ctx.starter(), busy = false, lastShot = null;
      const peek = ctx.players.map(() => false);

      const ui = ctx.zones.map((z, pi) => {
        const grid = el('div.ss-grid', { style: { '--boom': Sym.url('knall') } });
        const cells = [];
        for (let r = 0; r < SEA; r++) for (let c = 0; c < SEA; c++) {
          const cell = el('div.ss-cell', { 'data-r': r, 'data-c': c });
          grid.appendChild(cell); cells.push(cell);
        }
        const eye = el('button.zone-btn.ss-eye', { html: Sym.h('auge') });
        const wrap = el('div.ss-wrap', grid, eye);
        z.body.appendChild(wrap);
        ctx.tap(grid, (e) => {
          const t = e.target.closest('.ss-cell');
          if (!t || busy || ctx.players[turn].cpu || pi === turn || !alive[pi]) return;
          fire(pi, +t.dataset.r, +t.dataset.c);
        });
        if (ctx.players[pi].cpu) eye.hidden = true;
        ctx.on(eye, 'pointerdown', (e) => { e.preventDefault(); peek[pi] = true; render(); });
        const up = () => { if (peek[pi]) { peek[pi] = false; render(); } };
        ctx.on(eye, 'pointerup', up); ctx.on(eye, 'pointerleave', up); ctx.on(eye, 'pointercancel', up);
        return { grid, cells };
      });

      const shipsLeft = (pi) => fleets[pi].ships.filter((sh) => sh.hits < sh.len).length;
      function fire(target, r, c) {
        if (shots[target][r][c]) { ctx.sound('bad'); return; }
        const idx = fleets[target].occ[r][c];
        lastShot = { target, r, c };
        const cellEl = ui[target].cells[r * SEA + c];
        if (idx < 0) ctx.fx.burst(cellEl, { n: 14, colors: ['#dff6ff', '#8fd8ff', '#ffffff'], speed: 220, up: 160, size: 5, ring: 40, life: 0.6 });
        else ctx.fx.burst(cellEl, { n: 26, kind: 'shard', colors: ['#ffe14a', '#ff8a2a', '#ff4a2a', '#5a5a66'], speed: 380, size: 8, glow: 90, life: 0.7 });
        if (idx < 0) {
          shots[target][r][c] = 1;
          ctx.sound('drop');
          render();
          busy = true;
          ctx.after(650, () => { busy = false; nextTurn(); });
          return;
        }
        shots[target][r][c] = 2;
        const ship = fleets[target].ships[idx];
        ship.hits++;
        ctx.sound('boom');
        if (ship.hits === ship.len) {
          ctx.toast(ctx.players[turn].name + ' versenkt ein ' + ship.len + 'er-Schiff von ' + ctx.players[target].name + '!', 1500);
          ctx.sound('good');
          // Felder rund um ein versenktes Schiff sind sicher Wasser
          ship.cells.forEach(([rr, cc]) => { for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const y = rr + dr, x = cc + dc; if (y >= 0 && y < SEA && x >= 0 && x < SEA && !shots[target][y][x]) shots[target][y][x] = 1; } });
          if (!shipsLeft(target)) {
            alive[target] = false;
            ctx.toast(ctx.players[target].name + ' ist versenkt!', 1600);
            ctx.zones[target].root.classList.add('finished');
            if (alive.filter(Boolean).length === 1) { render(); ctx.setActive(null); ctx.finish({ winners: [turn], scores: ctx.players.map((_, i) => shipsLeft(i)), unit: 'Schiffe' }); return; }
          }
        }
        render();
        if (ctx.players[turn].cpu) cpuShot();
      }
      function nextTurn() {
        do { turn = (turn + 1) % n; } while (!alive[turn]);
        render();
        if (ctx.players[turn].cpu) cpuShot();
      }
      function cpuShot() {
        busy = true;
        ctx.after(750, () => {
          busy = false;
          const opps = ctx.players.map((_, i) => i).filter((i) => i !== turn && alive[i]);
          // Offene Treffer zuerst weiterverfolgen
          for (const o of opps) {
            const open = [];
            fleets[o].ships.forEach((sh) => { if (sh.hits && sh.hits < sh.len) sh.cells.forEach(([r, c]) => { if (shots[o][r][c] === 2) open.push([r, c]); }); });
            if (!open.length) continue;
            const cand = [];
            const line = open.length > 1 ? (open[0][0] === open[1][0] ? 'h' : 'v') : null;
            open.forEach(([r, c]) => [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dr, dc]) => {
              if (line === 'h' && dr) return; if (line === 'v' && dc) return;
              const y = r + dr, x = c + dc;
              if (y >= 0 && y < SEA && x >= 0 && x < SEA && !shots[o][y][x]) cand.push([y, x]);
            }));
            if (cand.length) { const [y, x] = cand[ctx.rng.int(cand.length)]; fire(o, y, x); return; }
          }
          const o = opps[ctx.rng.int(opps.length)];
          const free = [];
          for (let r = 0; r < SEA; r++) for (let c = 0; c < SEA; c++) if (!shots[o][r][c] && (r + c) % 2 === 0) free.push([r, c]);
          if (!free.length) for (let r = 0; r < SEA; r++) for (let c = 0; c < SEA; c++) if (!shots[o][r][c]) free.push([r, c]);
          const [y, x] = free[ctx.rng.int(free.length)];
          fire(o, y, x);
        });
      }
      function render() {
        ctx.setActive(turn);
        ctx.players.forEach((p, pi) => {
          const { cells, grid } = ui[pi];
          grid.classList.toggle('target', pi !== turn && alive[pi] && !ctx.players[turn].cpu);
          cells.forEach((cell, i) => {
            const r = Math.floor(i / SEA), c = i % SEA;
            const v = shots[pi][r][c];
            const idx = fleets[pi].occ[r][c];
            const sunk = idx >= 0 && fleets[pi].ships[idx].hits === fleets[pi].ships[idx].len;
            cell.className = 'ss-cell' + (v === 1 ? ' miss' : v === 2 ? ' hit' : '') + (sunk ? ' sunk' : '') + (idx >= 0 && (peek[pi] || !alive[pi] || ctx.over) ? ' ship' : '') +
              (lastShot && lastShot.target === pi && lastShot.r === r && lastShot.c === c ? ' last' : '');
          });
          ctx.setScore(pi, shipsLeft(pi) + ' Schiffe');
          ctx.setStatus(pi, !alive[pi] ? 'versenkt' : pi === turn ? (p.cpu ? 'zielt…' : 'Schieße auf ein fremdes Meer') : '');
        });
      }
      render();
      if (ctx.players[turn].cpu) cpuShot();
    },
  });

  /* ======================================================= Umdreher */
  const DIR8 = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  function revSetup(n) {
    const N = n === 2 ? 8 : n === 3 ? 9 : 10;
    const b = Array.from({ length: N }, () => Array(N).fill(-1));
    if (n === 2) { b[3][3] = b[4][4] = 1; b[3][4] = b[4][3] = 0; }
    else if (n === 3) { for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) b[3 + r][3 + c] = (r + c) % 3; }
    else { for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) b[3 + r][3 + c] = (r + c) % 4; }
    return b;
  }
  function revFlips(b, p, r, c) {
    const N = b.length;
    if (b[r][c] !== -1) return [];
    const out = [];
    for (const [dr, dc] of DIR8) {
      const run = [];
      let y = r + dr, x = c + dc;
      while (y >= 0 && y < N && x >= 0 && x < N && b[y][x] !== -1 && b[y][x] !== p) { run.push([y, x]); y += dr; x += dc; }
      if (run.length && y >= 0 && y < N && x >= 0 && x < N && b[y][x] === p) out.push(...run);
    }
    return out;
  }
  function revMoves(b, p) {
    const out = [];
    for (let r = 0; r < b.length; r++) for (let c = 0; c < b.length; c++) { const f = revFlips(b, p, r, c); if (f.length) out.push({ r, c, f }); }
    return out;
  }

  Table.register({
    id: 'umdreher', name: 'Umdreher', category: 'Brett', accent: '#2fae6b',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 2, cpu: true, layout: 'board',
    icon: svgBox('#1f6e48', Array.from({ length: 16 }, (_, i) => '<rect x="' + (16 + (i % 4) * 17) + '" y="' + (16 + Math.floor(i / 4) * 17) + '" width="16" height="16" fill="#2fae6b" stroke="#1f6e48"/>').join('') +
      '<circle cx="41" cy="41" r="6" fill="#ff4f6d"/><circle cx="58" cy="58" r="6" fill="#ff4f6d"/><circle cx="58" cy="41" r="6" fill="#3da5ff"/><circle cx="41" cy="58" r="6" fill="#ffc83d"/><circle cx="75" cy="41" r="6" fill="#35d07f"/>'),
    description: 'Kessle gegnerische Steine ein und dreh sie in deine Farbe. Für 2 bis 4 Spieler.',
    rules: [
      'Setze einen Stein so, dass zwischen ihm und einem deiner Steine in einer Linie (auch schräg) nur fremde Steine liegen.',
      'Alle eingeschlossenen Steine wechseln in deine Farbe, egal wem sie vorher gehörten.',
      'Kannst du nicht setzen, setzt du aus. Mit 3 oder 4 Spielern ist das Brett größer.',
      'Kann niemand mehr setzen, gewinnt, wer die meisten Steine hat.',
    ],
    revSetup, revMoves,
    start(ctx) {
      const n = ctx.players.length;
      const b = revSetup(n);
      const N = b.length;
      let turn = ctx.starter(), busy = false, last = null, passes = 0;
      const board = el('div.rv-board', { style: { '--n': N } });
      const cells = [];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const cell = el('div.rv-cell', { 'data-r': r, 'data-c': c }); board.appendChild(cell); cells.push(cell); }
      ctx.center.appendChild(board);
      ctx.tap(board, (e) => {
        const t = e.target.closest('.rv-cell');
        if (!t || busy || ctx.players[turn].cpu) return;
        play(+t.dataset.r, +t.dataset.c);
      });
      const count = (p) => b.flat().filter((v) => v === p).length;
      function play(r, c) {
        const f = revFlips(b, turn, r, c);
        if (!f.length) { ctx.sound('bad'); return; }
        b[r][c] = turn;
        f.forEach(([y, x]) => { b[y][x] = turn; });
        last = { r, c, f };
        ctx.sound(f.length >= 5 ? 'good' : 'drop');
        if (f.length >= 4) ctx.fx.pop(cells[r * N + c], '+' + f.length, { size: Math.min(70, 30 + f.length * 3), color: '#ffe14a', rot: ctx.seatRot(turn) });
        passes = 0;
        advance();
      }
      function advance() {
        for (let k = 0; k < n; k++) {
          turn = (turn + 1) % n;
          if (revMoves(b, turn).length) { render(); if (ctx.players[turn].cpu) cpu(); return; }
          if (k < n - 1) ctx.toast(ctx.players[turn].name + ' muss aussetzen', 1100);
        }
        render();
        ctx.setActive(null);
        const sc = ctx.players.map((_, i) => count(i));
        const best = Math.max(...sc);
        ctx.finish({ scores: sc, winners: sc.map((v, i) => (v === best ? i : -1)).filter((i) => i >= 0), unit: 'Steine' });
      }
      function weight(r, c) {
        const e = N - 1;
        const corner = (r === 0 || r === e) && (c === 0 || c === e);
        if (corner) return 30;
        const nearCorner = (r <= 1 || r >= e - 1) && (c <= 1 || c >= e - 1);
        if (nearCorner) return -10;
        if (r === 0 || c === 0 || r === e || c === e) return 5;
        return 0;
      }
      function cpu() {
        busy = true;
        ctx.after(650, () => {
          busy = false;
          const ms = revMoves(b, turn);
          let best = ms[0], bv = -Infinity;
          for (const m of ms) {
            let v = m.f.length + weight(m.r, m.c) + ctx.rng() * 0.5;
            // Gegnern keine Ecke schenken
            const nb = b.map((row) => row.slice());
            nb[m.r][m.c] = turn; m.f.forEach(([y, x]) => { nb[y][x] = turn; });
            const nx = (turn + 1) % n;
            if (revMoves(nb, nx).some((o) => weight(o.r, o.c) === 30)) v -= 20;
            if (v > bv) { bv = v; best = m; }
          }
          play(best.r, best.c);
        });
      }
      function render() {
        const ms = ctx.players[turn].cpu ? [] : revMoves(b, turn);
        const hint = new Set(ms.map((m) => m.r * N + m.c));
        const flipped = new Set(last ? last.f.map(([y, x]) => y * N + x) : []);
        cells.forEach((cell, i) => {
          const r = Math.floor(i / N), c = i % N;
          const v = b[r][c];
          cell.classList.toggle('hint', hint.has(i));
          cell.classList.toggle('last', !!last && last.r === r && last.c === c);
          let disc = cell.firstChild;
          if (v < 0) { if (disc) disc.remove(); return; }
          if (!disc) { disc = el('div.rv-disc'); cell.appendChild(disc); }
          if (disc.dataset.p !== String(v)) {
            disc.dataset.p = v;
            const paint = () => disc.style.setProperty('--pc', ctx.players[v].color);
            if (flipped.has(i)) {
              // Steine drehen sich nacheinander um, vom gesetzten Stein aus
              const wait = Math.max(Math.abs(r - last.r), Math.abs(c - last.c)) * 80;
              disc.classList.remove('flip'); void disc.offsetWidth; disc.style.animationDelay = wait + 'ms'; disc.classList.add('flip');
              setTimeout(paint, wait + 170);
            } else paint();
          }
        });
        ctx.setActive(turn);
        ctx.players.forEach((p, pi) => {
          ctx.setScore(pi, count(pi));
          ctx.setStatus(pi, pi === turn ? (p.cpu ? 'denkt nach…' : 'Setze einen Stein') : '');
        });
      }
      render();
      if (ctx.players[turn].cpu) cpu();
    },
  });

  /* ======================================================= Drehfünf */
  function pgLines(N) {
    const L = [];
    const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const [dr, dc] of dirs) {
      const er = r + dr * 4, ec = c + dc * 4;
      if (er < 0 || er >= N || ec < 0 || ec >= N) continue;
      L.push(Array.from({ length: 5 }, (_, k) => (r + dr * k) * N + (c + dc * k)));
    }
    return L;
  }
  function pgRotate(b, N, q, cw) {
    const Q = N / 3 === 3 ? 3 : 2; // Quadranten pro Seite
    const qr = Math.floor(q / Q) * 3, qc = (q % Q) * 3;
    const nb = b.slice();
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const src = (qr + r) * N + qc + c;
      const [tr, tc] = cw ? [c, 2 - r] : [2 - c, r];
      nb[(qr + tr) * N + qc + tc] = b[src];
    }
    return nb;
  }
  const pgWinners = (b, lines) => { const w = new Set(); for (const l of lines) { const v = b[l[0]]; if (v >= 0 && l.every((i) => b[i] === v)) w.add(v); } return [...w]; };

  Table.register({
    id: 'drehfuenf', name: 'Drehfünf', category: 'Brett', accent: '#d64f8f',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 2, cpu: true, layout: 'board',
    icon: svgBox('#5a1f3d', [0, 1, 2, 3].map((q) => '<rect x="' + (14 + (q % 2) * 37) + '" y="' + (14 + Math.floor(q / 2) * 37) + '" width="35" height="35" rx="6" fill="#d64f8f"/>').join('') +
      '<circle cx="26" cy="26" r="5" fill="#fff"/><circle cx="38" cy="38" r="5" fill="#fff"/><circle cx="62" cy="62" r="5" fill="#fff"/><circle cx="74" cy="74" r="5" fill="#fff"/><circle cx="62" cy="26" r="5" fill="#1b2033"/><path d="M80 40a14 14 0 0 0-14-14" stroke="#ffd84d" stroke-width="4" fill="none"/>'),
    description: 'Setze eine Kugel und drehe dann ein Viertel des Bretts. Fünf in einer Reihe gewinnt.',
    rules: [
      'Tippe ein freies Feld an, um eine Kugel zu setzen.',
      'Drehe danach ein Teilbrett um 90 Grad mit einem der Pfeile. Das Drehen ist Pflicht.',
      'Wer fünf eigene Kugeln in einer Linie hat (auch schräg), gewinnt. Entstehen beim Drehen für mehrere gleichzeitig fünf, gewinnen alle diese.',
      'Mit 3 oder 4 Spielern ist das Brett 9 × 9 groß und hat neun Teilbretter.',
    ],
    pgRotate, pgLines,
    start(ctx) {
      const n = ctx.players.length;
      const N = n === 2 ? 6 : 9;
      const Q = N / 3;
      const lines = pgLines(N);
      let b = Array(N * N).fill(-1);
      let turn = ctx.starter(), phase = 'place', busy = false, lastCell = -1, lastQ = -1;

      const board = el('div.pg-board', { style: { '--q': Q } });
      const quads = [];
      for (let q = 0; q < Q * Q; q++) {
        const qd = el('div.pg-quad', { 'data-q': q });
        for (let k = 0; k < 9; k++) qd.appendChild(el('div.pg-cell', { 'data-i': (Math.floor(q / Q) * 3 + Math.floor(k / 3)) * N + (q % Q) * 3 + (k % 3) }));
        const ccw = el('button.pg-rot.ccw', { 'data-q': q, 'data-cw': 0, text: '↺' });
        const cw = el('button.pg-rot.cw', { 'data-q': q, 'data-cw': 1, text: '↻' });
        qd.append(ccw, cw);
        board.appendChild(qd);
        quads.push(qd);
      }
      ctx.center.appendChild(board);
      ctx.tap(board, (e) => {
        if (busy || ctx.players[turn].cpu) return;
        const rb = e.target.closest('.pg-rot');
        if (rb && phase === 'rotate') { rotate(+rb.dataset.q, rb.dataset.cw === '1'); return; }
        const cell = e.target.closest('.pg-cell');
        if (cell && phase === 'place') place(+cell.dataset.i);
      });

      function place(i) {
        if (b[i] !== -1) { ctx.sound('bad'); return; }
        b[i] = turn; lastCell = i; ctx.sound('drop');
        const w = pgWinners(b, lines);
        if (w.includes(turn)) { render(); return over([turn]); }
        phase = 'rotate';
        render();
      }
      function rotate(q, cw) {
        busy = true;
        const qd = quads[q];
        qd.classList.add(cw ? 'spin-cw' : 'spin-ccw');
        ctx.sound('flap');
        ctx.after(380, () => {
          qd.classList.remove('spin-cw', 'spin-ccw');
          b = pgRotate(b, N, q, cw);
          // zuletzt gesetzte Kugel mitdrehen
          if (lastCell >= 0) {
            const qr = Math.floor(q / Q) * 3, qc = (q % Q) * 3, r = Math.floor(lastCell / N) - qr, c = lastCell % N - qc;
            if (r >= 0 && r < 3 && c >= 0 && c < 3) { const [tr, tc] = cw ? [c, 2 - r] : [2 - c, r]; lastCell = (qr + tr) * N + qc + tc; }
          }
          lastQ = q;
          busy = false;
          const w = pgWinners(b, lines);
          if (w.length) { render(); over(w); return; }
          if (b.every((v) => v !== -1)) { render(); over([]); return; }
          turn = (turn + 1) % n; phase = 'place';
          render();
          if (ctx.players[turn].cpu) cpu();
        });
      }
      function over(w) {
        ctx.setActive(null); phase = 'over';
        const hit = new Set(lines.filter((l) => b[l[0]] >= 0 && l.every((i) => b[i] === b[l[0]])).flat());
        board.querySelectorAll('.pg-cell').forEach((cell) => { if (hit.has(+cell.dataset.i)) { cell.classList.add('five'); ctx.fx.burst(cell, { n: 14, kind: 'star', colors: [ctx.players[b[+cell.dataset.i]].color, '#ffffff', '#ffe14a'], speed: 280, size: 7, ring: 50 }); } });
        ctx.finish({ winners: w, note: w.length > 1 ? 'Gleichzeitig fünf in einer Reihe' : w.length ? '' : 'Brett voll' });
      }
      function evalBoard(bb, me) {
        let v = 0;
        for (const l of lines) {
          const cnt = new Array(n).fill(0);
          let empty = 0;
          for (const i of l) { if (bb[i] === -1) empty++; else cnt[bb[i]]++; }
          const owners = cnt.filter((x) => x > 0).length;
          if (owners !== 1) continue;
          const p = cnt.findIndex((x) => x > 0), k = cnt[p];
          const w = k === 5 ? 1e5 : k === 4 ? 400 : k === 3 ? 40 : k === 2 ? 6 : 1;
          v += p === me ? w : -w * (p === (me + 1) % n ? 1.4 : 1.1);
        }
        return v;
      }
      function options(bb, p) {
        const out = [];
        for (let i = 0; i < N * N; i++) {
          if (bb[i] !== -1) continue;
          const pb = bb.slice(); pb[i] = p;
          for (let q = 0; q < Q * Q; q++) for (const cw of [true, false]) out.push({ i, q, cw, b: pgRotate(pb, N, q, cw), placed: pb });
        }
        return out;
      }
      function cpu() {
        busy = true;
        ctx.after(500, () => {
          const opts = options(b, turn);
          let best = opts[0], bv = -Infinity;
          for (const o of opts) {
            const wPlaced = pgWinners(o.placed, lines);
            if (wPlaced.includes(turn)) { best = o; bv = Infinity; break; }
            const w = pgWinners(o.b, lines);
            let v;
            if (w.includes(turn) && w.length === 1) v = 1e7;
            else if (w.length) v = -1e7;
            else v = evalBoard(o.b, turn);
            v += ctx.rng() * 2;
            if (v > bv) { bv = v; best = o; }
          }
          // Auf dem kleinen Brett: Züge vermeiden, nach denen der Gegner sofort gewinnt
          if (N === 6 && bv < 1e6) {
            const ranked = opts.map((o) => ({ o, v: pgWinners(o.b, lines).length ? -1e9 : evalBoard(o.b, turn) + ctx.rng() * 2 })).sort((a, z) => z.v - a.v).slice(0, 24);
            for (const { o } of ranked) {
              const nx = (turn + 1) % n;
              const lose = options(o.b, nx).some((x) => pgWinners(x.placed, lines).includes(nx) || (pgWinners(x.b, lines).includes(nx)));
              if (!lose) { best = o; break; }
            }
          }
          busy = false;
          place(best.i);
          if (phase !== 'rotate') return;
          busy = true;
          ctx.after(500, () => { busy = false; rotate(best.q, best.cw); });
        });
      }
      function render() {
        const cells = board.querySelectorAll('.pg-cell');
        cells.forEach((cell) => {
          const i = +cell.dataset.i;
          const v = b[i];
          cell.classList.toggle('last', i === lastCell);
          let ball = cell.firstChild;
          if (v < 0) { if (ball) ball.remove(); return; }
          if (!ball) { ball = el('div.pg-ball.kugel'); cell.appendChild(ball); }
          ball.style.backgroundColor = ctx.players[v].color;
        });
        board.classList.toggle('rotating', phase === 'rotate' && !ctx.players[turn].cpu);
        quads.forEach((qd, q) => qd.classList.toggle('lastq', q === lastQ));
        ctx.setActive(turn);
        ctx.players.forEach((p, pi) => {
          ctx.setScore(pi, '');
          ctx.setStatus(pi, pi === turn ? (p.cpu ? 'denkt nach…' : phase === 'place' ? 'Setze eine Kugel' : 'Drehe ein Teilbrett') : '');
        });
      }
      render();
      if (ctx.players[turn].cpu) cpu();
    },
  });

  /* ======================================================= Kugelstoß */
  const HEX = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  const R = 4;
  const onBoard = (q, r) => Math.abs(q) <= R && Math.abs(r) <= R && Math.abs(q + r) <= R;
  const hk = (q, r) => q + ',' + r;
  const px = (q, r) => [(q + r / 2) * 1, r * 0.866];
  function abSetup(n) {
    const b = new Map();
    for (let q = -R; q <= R; q++) for (let r = -R; r <= R; r++) if (onBoard(q, r)) b.set(hk(q, r), -1);
    const put = (p, test) => { for (const k of b.keys()) { const [q, r] = k.split(',').map(Number); if (test(q, r)) b.set(k, p); } };
    if (n === 2) {
      put(0, (q, r) => r >= 3 || (r === 2 && q >= -2 && q <= 0));
      put(1, (q, r) => r <= -3 || (r === -2 && q >= 0 && q <= 2));
    } else {
      put(0, (q, r) => r >= 3);
      put(1, (q, r) => q + r <= -3);
      put(2, (q, r) => q >= 3);
    }
    return b;
  }
  /** Alle Züge: { balls: [keys], dir, push: [keys], off: key|null } */
  function abMoves(b, p) {
    const out = [];
    const mine = [...b.keys()].filter((k) => b.get(k) === p);
    const groups = [];
    for (const k of mine) {
      groups.push([k]);
      const [q, r] = k.split(',').map(Number);
      for (const [dq, dr] of HEX.slice(0, 3)) {
        const g = [k];
        for (let s2 = 1; s2 < 3; s2++) {
          const nk = hk(q + dq * s2, r + dr * s2);
          if (b.get(nk) !== p) break;
          g.push(nk);
          groups.push(g.slice());
        }
      }
    }
    for (const g of groups) {
      const pts = g.map((k) => k.split(',').map(Number));
      const axis = g.length > 1 ? [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]] : null;
      HEX.forEach(([dq, dr], di) => {
        const inline = !axis || (axis[0] === dq && axis[1] === dr) || (axis[0] === -dq && axis[1] === -dr);
        if (inline) {
          // führende Kugel: ihr Nachbar in Richtung d gehört nicht zur Gruppe
          const lead = pts.find((pt) => !g.includes(hk(pt[0] + dq, pt[1] + dr)));
          let q = lead[0] + dq, r = lead[1] + dr;
          const push = [];
          while (onBoard(q, r) && b.get(hk(q, r)) !== -1 && b.get(hk(q, r)) !== p) { push.push(hk(q, r)); q += dq; r += dr; }
          if (onBoard(q, r) && b.get(hk(q, r)) === p) return;
          if (!push.length) { if (!onBoard(q, r)) return; out.push({ balls: g, dir: di, push: [], off: null }); return; }
          if (push.length >= g.length) return;
          out.push({ balls: g, dir: di, push, off: onBoard(q, r) ? null : push[push.length - 1] });
        } else {
          if (pts.every(([q, r]) => onBoard(q + dq, r + dr) && b.get(hk(q + dq, r + dr)) === -1)) out.push({ balls: g, dir: di, push: [], off: null });
        }
      });
    }
    return out;
  }
  function abApply(b, m) {
    const nb = new Map(b);
    const [dq, dr] = HEX[m.dir];
    const moved = [...m.push, ...m.balls];
    moved.forEach((k) => nb.set(k, -1));
    moved.forEach((k) => { const [q, r] = k.split(',').map(Number); if (onBoard(q + dq, r + dr)) nb.set(hk(q + dq, r + dr), b.get(k)); });
    return nb;
  }

  Table.register({
    id: 'kugelstoss', name: 'Kugelstoß', category: 'Brett', accent: '#5f7dff',
    minPlayers: 2, maxPlayers: 3, defaultPlayers: 2, cpu: true, layout: 'board',
    icon: svgBox('#1a2050', '<polygon points="50,10 85,30 85,70 50,90 15,70 15,30" fill="#2b3577"/>' +
      [[38, 30], [50, 30], [62, 30], [44, 40], [56, 40]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="5.5" fill="#3da5ff"/>').join('') +
      [[38, 70], [50, 70], [62, 70], [44, 60], [56, 60]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="5.5" fill="#ff4f6d"/>').join('')),
    description: 'Schiebe 1 bis 3 Kugeln. Wer zuerst 3 gegnerische Kugeln vom Brett stößt, gewinnt.',
    rules: [
      'Tippe 1 bis 3 eigene Kugeln an, die in einer Reihe nebeneinander liegen. Grüne Punkte zeigen, wohin die Gruppe ziehen kann. Tippe einen davon an.',
      'Die Gruppe zieht ein Feld weit, in Längsrichtung oder seitlich auf freie Felder.',
      'In Längsrichtung kannst du gegnerische Kugeln schieben, wenn du in der Überzahl bist (2 gegen 1, 3 gegen 1, 3 gegen 2) und dahinter frei oder der Rand ist.',
      'Wer zuerst 3 gegnerische Kugeln vom Brett stößt, gewinnt. Für 2 oder 3 Spieler.',
    ],
    abSetup, abMoves, abApply,
    start(ctx) {
      const n = ctx.players.length;
      let b = abSetup(n);
      const kills = ctx.players.map(() => 0);
      let turn = ctx.starter(), sel = [], busy = false, plies = 0, lastBalls = new Set(), moving = null, shift = [0, 0];
      const svg = Brett.svg('-5.4 -4.4 10.8 8.8', 'ab-board');
      svg.appendChild(s('polygon', { points: [[0, -1], [0.866, -0.5], [0.866, 0.5], [0, 1], [-0.866, 0.5], [-0.866, -0.5]].map(([x, y]) => (x * 5.1 * 1.0) + ',' + (y * 5.1)).join(' '), class: 'ab-frame', fill: Kit.tex(svg, 'metalbronze', 5), transform: 'rotate(30)' }));
      for (const k of b.keys()) { const [q, r] = k.split(',').map(Number); const [x, y] = px(q, r); svg.appendChild(s('circle', { cx: x, cy: y, r: 0.45, fill: Kit.lin(svg, ['#1c120a', '#c79a6a']) })); svg.appendChild(s('circle', { cx: x, cy: y, r: 0.4, fill: Kit.rad(svg, ['#0c0805', '#2e1f14', '#6b4a30'], 0.5, 0.35, 0.75), class: 'ab-hole' })); }
      const layer = s('g');
      svg.appendChild(layer);
      ctx.center.appendChild(svg);
      let targetMap = new Map();
      ctx.tap(svg, (e) => {
        if (busy || ctx.players[turn].cpu) return;
        const t = e.target.closest('[data-k]');
        if (!t) { sel = []; render(); return; }
        const k = t.dataset.k;
        if (targetMap.has(k)) { play(targetMap.get(k)); return; }
        if (b.get(k) === turn) { toggle(k); return; }
        ctx.sound('bad');
      });
      const ui = ctx.players.map(() => null);
      void ui;
      function validGroup(g) {
        if (g.length > 3) return false;
        const all = abMoves(b, turn);
        return all.some((m) => m.balls.length === g.length && g.every((k) => m.balls.includes(k)));
      }
      function toggle(k) {
        let ng = sel.includes(k) ? sel.filter((x) => x !== k) : sel.concat([k]);
        if (ng.length && !validGroup(ng)) ng = [k];
        sel = ng; ctx.sound('tap'); render();
      }
      function movesForSel() {
        if (!sel.length) return [];
        return abMoves(b, turn).filter((m) => m.balls.length === sel.length && sel.every((k) => m.balls.includes(k)));
      }
      function play(m) {
        const old = b;
        b = abApply(b, m);
        plies++;
        const [dq, dr] = HEX[m.dir], [sx, sy] = px(dq, dr), who = turn;
        moving = new Set([...m.balls, ...m.push].filter((k) => k !== m.off).map((k) => { const [q, r] = k.split(',').map(Number); return hk(q + dq, r + dr); }));
        shift = [sx, sy];
        lastBalls = new Set(m.balls.map((k) => { const [q, r] = k.split(',').map(Number); return hk(q + dq, r + dr); }));
        sel = [];
        if (m.off) {
          kills[turn]++;
          ctx.sound('boom');
          { // die gestoßene Kugel rollt über den Rand
            const [q, r] = m.off.split(',').map(Number), [x, y] = px(q, r), c = ctx.players[old.get(m.off)].color;
            const g = s('g', { class: 'ab-ball' }, Kit.ball(svg, 0.44, c, 'ab-body'));
            svg.appendChild(g);
            if (Fx.calm()) g.remove();
            else g.animate([{ transform: 'translate(' + x + 'px,' + y + 'px)' }, { transform: 'translate(' + (x + sx * 1.1) + 'px,' + (y + sy * 1.1) + 'px)', offset: 0.35 }, { transform: 'translate(' + (x + sx * 1.9) + 'px,' + (y + sy * 1.9) + 'px) scale(.2)', opacity: 0 }], { duration: 620, easing: 'ease-in' }).onfinish = () => g.remove();
            ctx.after(330, () => ctx.fx.burst(g, { n: 24, kind: 'shard', colors: [c, '#ffffff', ctx.players[who].color], speed: 360, size: 8 }));
          }
          ctx.toast(ctx.players[turn].name + ' stößt eine Kugel vom Brett! (' + kills[turn] + '/3)', 1400);
          if (kills[turn] >= 3) { render(); ctx.setActive(null); ctx.finish({ winners: [turn], scores: kills.slice(), unit: 'gestoßen' }); return; }
        } else ctx.sound(m.push.length ? 'flap' : 'drop');
        if (plies >= 300) { render(); ctx.setActive(null); const best = Math.max(...kills); ctx.finish({ scores: kills.slice(), winners: kills.map((v, i) => (v === best ? i : -1)).filter((i) => i >= 0), unit: 'gestoßen', note: 'Zuglimit erreicht' }); return; }
        turn = (turn + 1) % n;
        render();
        if (ctx.players[turn].cpu) cpu();
      }
      const centerDist = (k) => { const [q, r] = k.split(',').map(Number); return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)); };
      function evalB(bb, me) {
        let v = 0;
        for (const [k, p] of bb) {
          if (p < 0) continue;
          const d = centerDist(k);
          const w = (4 - d) * 1.2 + (d === 4 ? -2 : 0);
          v += p === me ? w : -w / (n - 1);
        }
        return v;
      }
      function cpu() {
        busy = true;
        ctx.after(600, () => {
          const ms = abMoves(b, turn);
          let best = ms[0], bv = -Infinity;
          for (const m of ms) {
            const nb = abApply(b, m);
            let v = (m.off ? 200 : 0) + m.push.length * 3 + evalB(nb, turn);
            // Gefahr: kann ein Gegner danach eine unserer Kugeln vom Brett stoßen?
            for (let o = 0; o < n; o++) {
              if (o === turn) continue;
              const threats = abMoves(nb, o).filter((x) => x.off && nb.get(x.off) === turn).length;
              v -= threats ? 60 + threats * 5 : 0;
            }
            v += ctx.rng() * 1.5;
            if (v > bv) { bv = v; best = m; }
          }
          sel = best.balls.slice(); render();
          ctx.after(450, () => { busy = false; play(best); });
        });
      }
      function render() {
        layer.replaceChildren();
        targetMap = new Map();
        const ms = ctx.players[turn].cpu ? [] : movesForSel();
        for (const m of ms) {
          const [dq, dr] = HEX[m.dir];
          const ppx = (k) => { const [q, r] = k.split(',').map(Number); const [x, y] = px(q, r); return x * px(dq, dr)[0] + y * px(dq, dr)[1]; };
          const lead = m.balls.reduce((a, k) => (ppx(k) > ppx(a) ? k : a), m.balls[0]);
          const [q, r] = lead.split(',').map(Number);
          const t = hk(q + dq, r + dr);
          if (!targetMap.has(t)) targetMap.set(t, m);
        }
        const movable = new Set();
        for (const [k, p] of b) {
          const [q, r] = k.split(',').map(Number);
          const [x, y] = px(q, r);
          if (p >= 0) {
            const g = layer.appendChild(s('g', { class: 'ab-ball' + (sel.includes(k) ? ' sel' : '') + (lastBalls.has(k) ? ' last' : ''), 'data-k': k, transform: 'translate(' + x + ' ' + y + ')' },
              Kit.ball(svg, 0.44, ctx.players[p].color, 'ab-body')));
            if (moving && moving.has(k) && !Fx.calm()) g.animate([{ transform: 'translate(' + (x - shift[0]) + 'px,' + (y - shift[1]) + 'px)' }, { transform: 'translate(' + (x + shift[0] * 0.07) + 'px,' + (y + shift[1] * 0.07) + 'px)', offset: 0.8 }, { transform: 'translate(' + x + 'px,' + y + 'px)' }], { duration: 300, easing: 'ease-out' });
          } else layer.appendChild(s('circle', { cx: x, cy: y, r: 0.46, class: 'ab-free', 'data-k': k }));
          void movable;
        }
        for (const [t] of targetMap) {
          const [q, r] = t.split(',').map(Number);
          const [x, y] = px(q, r);
          const g = s('g', { class: 'ab-tgt', 'data-k': t, transform: 'translate(' + x + ' ' + y + ')' }, s('circle', { r: 0.46, class: 'ab-tgt-hit' }), s('circle', { r: 0.2, class: 'ab-tgt-dot' }));
          layer.appendChild(g);
        }
        moving = null;
        ctx.setActive(turn);
        ctx.players.forEach((p, pi) => {
          ctx.setScore(pi, kills[pi] + '/3');
          ctx.setStatus(pi, pi === turn ? (p.cpu ? 'denkt nach…' : sel.length ? 'Ziel antippen' : 'Kugeln wählen') : '');
        });
      }
      render();
      if (ctx.players[turn].cpu) cpu();
    },
  });
})();
