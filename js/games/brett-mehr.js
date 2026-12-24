/* Weitere Brettspiele: Geisterlabyrinth (Gänge schieben), Schafmarkt (verdeckt bieten), Kolonien (Gebiete mit Würfeln erobern). */
(function () {
  'use strict';
  const { el } = U;
  const { s } = Brett;
  const SIDE_SEAT = { bottom: 0, left: 1, top: 2, right: 3 };
  const svgBox = (bg, inner) => '<svg viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" rx="16" fill="' + bg + '"/>' + inner + '</svg>';

  /* ======================================================= Geisterlabyrinth */
  const NB = 1, EB = 2, SB = 4, WB = 8;
  const rotCW = (m) => ((m << 1) | (m >> 3)) & 15;
  const DIRS = [[NB, -1, 0, SB], [EB, 0, 1, WB], [SB, 1, 0, NB], [WB, 0, -1, EB]];
  const TREASURES = ['💎', '👑', '🗝️', '💰', '🕯️', '📜', '🧪', '🦇', '🕷️', '🎃', '💀', '🔮', '🍄', '🦉', '🪙', '🧿'];
  const VALUES = [50, 50, 20, 40, 10, 20, 20, 10, 10, 30, 30, 40, 10, 30, 40, 20]; // Punkte je Schatz
  const M = 7, TURNS = 10;
  function mazeSetup(rng) {
    const g = Array.from({ length: M }, () => Array(M).fill(null));
    const T = (m) => ({ m });
    g[0][0] = T(EB | SB); g[0][6] = T(SB | WB); g[6][0] = T(NB | EB); g[6][6] = T(NB | WB);
    [2, 4].forEach((k) => { g[0][k] = T(EB | SB | WB); g[6][k] = T(NB | EB | WB); g[k][0] = T(NB | EB | SB); g[k][6] = T(NB | SB | WB); });
    [[2, 2], [2, 4], [4, 2], [4, 4]].forEach(([r, c]) => { let m = NB | EB | WB; for (let k = rng.int(4); k > 0; k--) m = rotCW(m); g[r][c] = T(m); });
    const loose = [];
    for (let i = 0; i < 13; i++) loose.push(NB | SB);
    for (let i = 0; i < 15; i++) loose.push(NB | EB);
    for (let i = 0; i < 6; i++) loose.push(NB | EB | WB);
    rng.shuffle(loose);
    const tiles = loose.map((m) => { for (let k = rng.int(4); k > 0; k--) m = rotCW(m); return T(m); });
    for (let r = 0; r < M; r++) for (let c = 0; c < M; c++) if (!g[r][c]) g[r][c] = tiles.pop();
    const spare = tiles.pop();
    // Schätze verteilen (nicht auf Ecken)
    const spots = [];
    for (let r = 0; r < M; r++) for (let c = 0; c < M; c++) if (!((r === 0 || r === 6) && (c === 0 || c === 6))) spots.push([r, c]);
    rng.shuffle(spots);
    TREASURES.forEach((t, i) => { const [r, c] = spots[i]; g[r][c].t = i; });
    return { g, spare };
  }
  function mazeReach(g, from) {
    const seen = new Set([from[0] * M + from[1]]);
    const q = [from];
    while (q.length) {
      const [r, c] = q.shift();
      for (const [bit, dr, dc, opp] of DIRS) {
        const y = r + dr, x = c + dc;
        if (y < 0 || y >= M || x < 0 || x >= M) continue;
        if (!(g[r][c].m & bit) || !(g[y][x].m & opp)) continue;
        const k = y * M + x;
        if (!seen.has(k)) { seen.add(k); q.push([y, x]); }
      }
    }
    return seen;
  }
  /** Kürzester Weg durch die Gänge als Liste von Feldern. */
  function mazePath(g, from, to) {
    const prev = new Map([[from[0] * M + from[1], null]]), q = [from];
    while (q.length) {
      const [r, c] = q.shift();
      if (r === to[0] && c === to[1]) break;
      for (const [bit, dr, dc, opp] of DIRS) {
        const y = r + dr, x = c + dc, k = y * M + x;
        if (y < 0 || y >= M || x < 0 || x >= M || prev.has(k) || !(g[r][c].m & bit) || !(g[y][x].m & opp)) continue;
        prev.set(k, [r, c]); q.push([y, x]);
      }
    }
    const out = [];
    for (let p = to; p; p = prev.get(p[0] * M + p[1])) out.unshift(p);
    return out;
  }
  // Einschubplätze: {side, idx}; side 'top' schiebt Spalte idx nach unten usw.
  const SLOTS = [];
  [1, 3, 5].forEach((i) => { SLOTS.push({ side: 'top', i }, { side: 'bottom', i }, { side: 'left', i }, { side: 'right', i }); });
  const OPPOSITE = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
  function mazePush(state, slot) {
    const g = state.g.map((row) => row.slice());
    let spare = state.spare;
    const pos = state.pos.map((p) => p.slice());
    const { side, i } = slot;
    let line, set;
    if (side === 'top' || side === 'bottom') { line = g.map((row) => row[i]); set = (arr) => arr.forEach((t, r) => { g[r][i] = t; }); }
    else { line = g[i].slice(); set = (arr) => { g[i] = arr; }; }
    let out;
    if (side === 'top' || side === 'left') { out = line.pop(); line.unshift(spare); }
    else { out = line.shift(); line.push(spare); }
    set(line);
    spare = out;
    pos.forEach((p) => {
      if ((side === 'top' || side === 'bottom') && p[1] === i) p[0] = side === 'top' ? (p[0] + 1) % M : (p[0] + M - 1) % M;
      if ((side === 'left' || side === 'right') && p[0] === i) p[1] = side === 'left' ? (p[1] + 1) % M : (p[1] + M - 1) % M;
    });
    return { g, spare, pos };
  }
  function tileSvg(svg, m, t, extra) {
    const g = s('g', { class: 'lb-tile' + (extra || '') });
    // Mauerblock mit eingelassenem Gang
    g.appendChild(s('rect', { x: 0.01, y: 0.01, width: 0.98, height: 0.98, rx: 0.07, class: 'lb-wall', fill: Kit.tex(svg, 'rock', 2, 'rgba(70,96,150,.62)') }));
    g.appendChild(s('path', { d: 'M0.05 0.95V0.05H0.95', class: 'lb-edge hi' })); g.appendChild(s('path', { d: 'M0.05 0.95H0.95V0.05', class: 'lb-edge lo' }));
    const parts = [];
    if (m & NB) parts.push('M0.5 0.5V0'); if (m & SB) parts.push('M0.5 0.5V1'); if (m & EB) parts.push('M0.5 0.5H1'); if (m & WB) parts.push('M0.5 0.5H0');
    const d = parts.join('');
    g.appendChild(s('path', { d, class: 'lb-path rim' })); g.appendChild(s('circle', { cx: 0.5, cy: 0.5, r: 0.24, class: 'lb-hub rim' }));
    g.appendChild(s('path', { d, class: 'lb-path', stroke: Kit.tex(svg, 'cobble', 2.4, 'rgba(196,200,226,.34)') })); g.appendChild(s('circle', { cx: 0.5, cy: 0.5, r: 0.2, class: 'lb-hub', fill: Kit.tex(svg, 'cobble', 2.4, 'rgba(196,200,226,.34)') }));
    if (t != null) { g.appendChild(s('circle', { cx: 0.5, cy: 0.5, r: 0.27, class: 'lb-spot' })); g.appendChild(Kit.sym(TREASURES[t], 0.5, 0.5, 0.52, 'lb-tr')); g.appendChild(s('rect', { x: 0.6, y: 0.7, width: 0.34, height: 0.24, rx: 0.08, class: 'lb-vbox v' + VALUES[t] })); g.appendChild(s('text', { x: 0.77, y: 0.885, class: 'lb-val', text: String(VALUES[t]) })); }
    return g;
  }

  Table.register({
    id: 'geisterlabyrinth', name: 'Geisterlabyrinth', category: 'Brett', accent: '#9b5cff',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 2, cpu: true, layout: 'board',
    icon: svgBox('#24133f', '<path d="M20 30H50V50H80M35 30V80M50 50V80H80" stroke="#9b5cff" stroke-width="10" fill="none" stroke-linecap="round"/><text x="70" y="36" font-size="20" text-anchor="middle">👻</text><text x="26" y="80" font-size="14" text-anchor="middle">💎</text>'),
    description: 'Schiebe die Gänge des Spukschlosses und schnapp dir die wertvollsten Schätze.',
    rules: [
      'Du startest in deiner Ecke. Überall liegen Schätze, die 10 bis 50 Punkte wert sind. Jeder darf jeden Schatz holen.',
      'Wer dran ist, hat die freie Gangkarte. Tippe sie an, um sie zu drehen, dann einen gelben Pfeil am Rand: Die Karte wird hineingeschoben, am anderen Ende fällt eine heraus. Direkt zurückschieben ist verboten.',
      'Danach tippst du ein grün markiertes Feld an, das über die Gänge erreichbar ist (oder deine eigene Figur, um stehen zu bleiben).',
      'Liegt dort ein Schatz, gehört er dir. Sind alle Schätze weg oder war jeder ' + TURNS + '-mal dran, gewinnt die höchste Punktzahl.',
    ],
    mazeSetup, mazeReach, mazePush,
    start(ctx) {
      const n = ctx.players.length;
      const seat = ctx.players.map((_, pi) => SIDE_SEAT[ctx.bars[pi].side]);
      const CORNER = [[6, 0], [0, 0], [0, 6], [6, 6]];
      const setup = mazeSetup(ctx.rng);
      let state = { g: setup.g, spare: setup.spare, pos: ctx.players.map((_, pi) => CORNER[seat[pi]].slice()) };
      const loot = ctx.players.map(() => []), score = ctx.players.map(() => 0);
      let turn = (ctx.round - 1) % n, turnsLeft = TURNS * n, phase = 'push', busy = false, lastSlot = null, reach = new Set(), flash = null;

      const svg = Brett.svg('-1.1 -1.1 9.2 9.2', 'lb-board');
      svg.appendChild(s('rect', { x: -0.15, y: -0.15, width: 7.3, height: 7.3, rx: 0.3, class: 'lb-frame', fill: Kit.tex(svg, 'blocksnight', 4) }));
      const tileLayer = s('g'); const markLayer = s('g'); const arrowLayer = s('g'); const pawnLayer = s('g');
      svg.append(tileLayer, markLayer, arrowLayer, pawnLayer);
      ctx.center.appendChild(svg);

      const ui = ctx.players.map((p, pi) => {
        const goal = el('div.lb-goal');
        const spare = el('div.lb-spare');
        ctx.bars[pi].controls.append(goal, spare);
        ctx.tap(spare, () => { if (!p.cpu && !busy && turn === pi && phase === 'push') { state.spare = { ...state.spare, m: rotCW(state.spare.m) }; ctx.sound('tap'); render(); } });
        return { goal, spare };
      });
      ctx.tap(svg, (e) => {
        if (busy || ctx.players[turn].cpu) return;
        const a = e.target.closest('[data-slot]');
        if (a && phase === 'push') { push(SLOTS[+a.dataset.slot]); return; }
        const c = e.target.closest('[data-cell]');
        if (c && phase === 'move') { const k = +c.dataset.cell; if (reach.has(k)) moveTo(k); else ctx.sound('bad'); }
      });
      const forbidden = (slot) => lastSlot && slot.i === lastSlot.i && slot.side === OPPOSITE[lastSlot.side];
      const treasures = (g) => { const out = []; for (let r = 0; r < M; r++) for (let c = 0; c < M; c++) if (g[r][c].t != null) out.push([r, c, VALUES[g[r][c].t]]); return out; };

      function push(slot) {
        if (forbidden(slot)) { ctx.sound('bad'); ctx.toast('Direkt zurückschieben ist nicht erlaubt', 1200); return; }
        state = mazePush(state, slot);
        lastSlot = slot; flash = slot;
        ctx.sound('flap');
        phase = 'move';
        const p = state.pos[turn];
        reach = mazeReach(state.g, p);
        render();
        slide(slot);
        if (ctx.players[turn].cpu) cpuMove();
      }
      function moveTo(k) {
        const r = Math.floor(k / M), c = k % M, mover = turn, path = mazePath(state.g, state.pos[turn], [r, c]);
        state.pos[turn] = [r, c];
        ctx.sound('tap');
        phase = 'walk'; reach = new Set(); flash = null; busy = true;
        render();
        const ms = Brett.walk(pawnLayer.querySelector('[data-pi="' + mover + '"]'), path.map(([a, b]) => [b + 0.5, a + 0.5]), { ms: 130, hop: 0.12 });
        ctx.after(ms + 60, () => {
          busy = false;
          const t = state.g[r][c].t;
          if (t != null) {
            state.g[r][c] = { m: state.g[r][c].m };
            loot[mover].push(t); score[mover] += VALUES[t];
            ctx.sound('good');
            const node = tileLayer.querySelector('[data-cell="' + k + '"]');
            ctx.fx.pop(node, TREASURES[t] + ' +' + VALUES[t], { rot: ctx.seatRot(mover), color: '#ffe14a', size: 38 });
            ctx.fx.burst(node, { n: 22, kind: 'star', colors: ['#ffe14a', '#fff', ctx.players[mover].color], size: 8, speed: 340 });
          }
          turnsLeft--;
          if (turnsLeft <= 0 || (!treasures(state.g).length && state.spare.t == null)) {
            phase = 'over'; render(); ctx.setActive(null);
            ctx.finish({ scores: score.slice(), unit: 'Punkte', note: turnsLeft > 0 ? 'Alle Schätze sind gefunden.' : '' });
            return;
          }
          turn = (turn + 1) % n; phase = 'push';
          render();
          if (ctx.players[turn].cpu) cpuPush();
        });
      }
      /** Eingeschobene Reihe gleitet sichtbar weiter, Figuren darauf mit. */
      function slide(slot) {
        const { side, i } = slot, col = side === 'top' || side === 'bottom', d = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] }[side];
        for (let q = 0; q < M; q++) { const r = col ? q : i, c = col ? i : q; Brett.walk(tileLayer.querySelector('[data-cell="' + (r * M + c) + '"]'), [[c + d[0], r + d[1]], [c, r]], { ms: 300, hop: 0 }); }
        ctx.players.forEach((_, pi) => { const [r, c] = state.pos[pi]; if (col ? c === i : r === i) Brett.walk(pawnLayer.querySelector('[data-pi="' + pi + '"]'), [[c + 0.5 + d[0], r + 0.5 + d[1]], [c + 0.5, r + 0.5]], { ms: 300, hop: 0 }); });
      }
      let cpuPlan = null;
      function cpuPush() {
        busy = true;
        ctx.after(700, () => {
          let best = null, bv = -Infinity;
          for (let rot = 0; rot < 4; rot++) {
            let m = state.spare.m; for (let k = 0; k < rot; k++) m = rotCW(m);
            for (const slot of SLOTS) {
              if (forbidden(slot)) continue;
              const st2 = mazePush({ ...state, spare: { ...state.spare, m } }, slot);
              const rr = mazeReach(st2.g, st2.pos[turn]);
              const all = treasures(st2.g);
              let v = -Infinity, cell = st2.pos[turn][0] * M + st2.pos[turn][1];
              for (const [r, c, w] of all) if (rr.has(r * M + c) && 1000 + w > v) { v = 1000 + w; cell = r * M + c; }
              if (v < 0) for (const k of rr) {
                // nichts erreichbar: nahe an wertvolle Schätze heranrücken
                const d = Math.max(-99, ...all.map(([r, c, w]) => w / 12 - Brett.manhattan([Math.floor(k / M), k % M], [r, c]) * 2));
                if (d > v) { v = d; cell = k; }
              }
              v += ctx.rng() * 0.8;
              if (v > bv) { bv = v; best = { rot, slot, cell }; }
            }
          }
          for (let k = 0; k < best.rot; k++) state.spare = { ...state.spare, m: rotCW(state.spare.m) };
          render();
          cpuPlan = best;
          ctx.after(450, () => { busy = false; push(best.slot); });
        });
      }
      function cpuMove() {
        busy = true;
        ctx.after(650, () => { busy = false; moveTo(reach.has(cpuPlan.cell) ? cpuPlan.cell : state.pos[turn][0] * M + state.pos[turn][1]); });
      }

      function render() {
        tileLayer.replaceChildren(); markLayer.replaceChildren(); arrowLayer.replaceChildren(); pawnLayer.replaceChildren();
        for (let r = 0; r < M; r++) for (let c = 0; c < M; c++) {
          const t = state.g[r][c];
          const inFlash = flash && ((flash.side === 'top' || flash.side === 'bottom') ? c === flash.i : r === flash.i);
          const g = tileSvg(svg, t.m, t.t, (phase === 'move' && t.t != null && reach.has(r * M + c) ? ' goal' : '') + (inFlash ? ' shifted' : ''));
          g.setAttribute('transform', 'translate(' + c + ' ' + r + ')');
          g.setAttribute('data-cell', r * M + c);
          tileLayer.appendChild(g);
          if (phase === 'move' && reach.has(r * M + c) && !ctx.players[turn].cpu) markLayer.appendChild(s('rect', { x: c + 0.06, y: r + 0.06, width: 0.88, height: 0.88, rx: 0.1, class: 'lb-reach' }));
        }
        CORNER.forEach(([r, c], sIdx) => markLayer.appendChild(s('circle', { cx: c + 0.5, cy: r + 0.5, r: 0.32, class: 'lb-home', style: { stroke: Table.COLORS.map((q) => q.color)[sIdx] } })));
        if (phase === 'push') {
          SLOTS.forEach((slot, k) => {
            if (forbidden(slot)) return;
            const { side, i } = slot;
            const x = side === 'left' ? -0.55 : side === 'right' ? 7.55 : i + 0.5;
            const y = side === 'top' ? -0.55 : side === 'bottom' ? 7.55 : i + 0.5;
            const ang = { top: 180, bottom: 0, left: 90, right: 270 }[side];
            arrowLayer.appendChild(s('g', { class: 'lb-arrow' + (ctx.players[turn].cpu ? ' cpu' : ''), 'data-slot': k, transform: 'translate(' + x + ' ' + y + ') rotate(' + ang + ')' },
              s('circle', { r: 0.42, class: 'lb-arrow-hit' }), s('rect', { x: -0.33, y: -0.3, width: 0.66, height: 0.66, rx: 0.1, class: 'lb-arrow-tile', fill: Kit.lin(svg, ['#ff8a7a', '#d8202c', '#7a0a14']) }), s('path', { d: 'M0 -0.2L0.2 0.08H0.08V0.24H-0.08V0.08H-0.2Z', class: 'lb-arrow-tri' })));
          });
        }
        const at = {};
        ctx.players.forEach((p, pi) => {
          const [r, c] = state.pos[pi];
          const k = r * M + c;
          const idx = at[k] = (at[k] || 0) + 1;
          const off = [[0, 0], [0.18, 0.18], [-0.18, 0.18], [0.18, -0.18]][idx - 1];
          pawnLayer.appendChild(s('g', { class: 'lb-ghost' + (pi === turn ? ' turn' : ''), 'data-cell': k, 'data-pi': pi, transform: 'translate(' + (c + 0.5 + off[0]) + ' ' + (r + 0.5 + off[1]) + ')' },
            s('ellipse', { cx: 0.03, cy: 0.3, rx: 0.28, ry: 0.1, fill: 'rgba(0,0,0,.5)' }),
            s('path', { d: 'M-0.26 0.32V-0.08A0.26 0.28 0 0 1 0.26 -0.08V0.32L0.17 0.22L0.09 0.32L0 0.22L-0.09 0.32L-0.17 0.22Z', fill: Kit.rad(svg, [Art.lighter(p.color, 0.75), Art.lighter(p.color, 0.2), p.color, Art.darker(p.color, 0.35)], 0.4, 0.2, 0.95), class: 'lb-ghost-body' }),
            ...[-0.095, 0.095].flatMap((x) => [s('ellipse', { cx: x, cy: -0.07, rx: 0.075, ry: 0.095, fill: '#fff' }), s('circle', { cx: x + 0.015, cy: -0.055, r: 0.045, class: 'lb-eye' })]), s('ellipse', { cx: 0, cy: 0.1, rx: 0.05, ry: 0.04, class: 'lb-eye' })));
        });
        ctx.setActive(turn);
        ctx.players.forEach((p, pi) => {
          const u = ui[pi];
          u.goal.hidden = !loot[pi].length;
          u.goal.replaceChildren(...loot[pi].slice(-6).map((t) => el('span.lb-goal-t', { html: Sym.h(TREASURES[t]) })));
          if (pi === turn) {
            const sv = Brett.svg('0 0 1 1', 'lb-spare-svg');
            sv.appendChild(tileSvg(sv, state.spare.m, state.spare.t));
            u.spare.replaceChildren(sv, el('span.lb-rot', { text: '↻' }));
            u.spare.hidden = phase !== 'push';
          } else u.spare.hidden = true;
          ctx.setScore(pi, score[pi]);
          const mine = Math.ceil((turnsLeft - (pi - turn + n) % n) / n);
          ctx.setStatus(pi, pi === turn && phase !== 'over' ? (p.cpu ? 'ist dran…' : phase === 'push' ? 'Karte drehen und einschieben' : phase === 'move' ? 'Ziehe zu einem grünen Feld' : '') : mine > 0 ? 'noch ' + mine + (mine === 1 ? ' Zug' : ' Züge') : '');
        });
      }
      render();
      if (ctx.players[turn].cpu) cpuPush();
    },
  });

  /* ======================================================= Schafmarkt */
  const COINS = 15, HERD = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, -1, -2, -3, -4, -5];
  const PEEK_MS = 15000; // so lange bleiben offene Steine höchstens liegen
  Table.register({
    id: 'schafmarkt', name: 'Schafmarkt', category: 'Brett', accent: '#8fbf4a',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 3, cpu: true, layout: 'board',
    icon: svgBox('#2e4a1c', '<text x="38" y="60" font-size="34" text-anchor="middle">🐑</text><text x="70" y="78" font-size="22" text-anchor="middle">🦊</text><circle cx="74" cy="30" r="12" fill="#ffc83d"/><text x="74" y="35" font-size="13" font-weight="900" text-anchor="middle" fill="#7a5a00">7</text>'),
    description: 'Biete verdeckt mit deinen Steinen um Schafe. Die Füchse bekommt, wer am wenigsten bietet.',
    rules: [
      'Jeder hat die Steine 1 bis 15. Sie liegen verdeckt vor dir. Mit „Steine ansehen“ deckst du sie nur für deinen Zug auf.',
      'Im Gehege stehen Schafe (Pluspunkte) oder Füchse (Minuspunkte). Alle bieten gleichzeitig einen Stein, danach sind deine Steine wieder verdeckt.',
      'Schafe gehen an das höchste Gebot, Füchse an das niedrigste. Gleiche Gebote heben sich auf. Jeder Stein gilt nur einmal.',
      'Bekommt niemand die Tiere, warten sie auf den nächsten Zug und gehen dann mit. Nach 15 Zügen zählen die Punkte.',
    ],
    start(ctx) {
      const n = ctx.players.length;
      const deck = ctx.rng.shuffle(HERD.slice());
      const coins = ctx.players.map(() => Array.from({ length: COINS }, (_, i) => i + 1));
      const score = ctx.players.map(() => 0);
      const open = ctx.players.map(() => false), closeAt = ctx.players.map(() => 0);
      let pile = [], card = null, bids = ctx.players.map(() => 0), phase = 'bid', round = 0, result = '';

      const pen = el('div.sm-pen'), pileBox = el('div.sm-pile'), reveal = el('div.sm-reveal');
      const left = el('div.sm-left'), right = el('div.sm-left');
      ctx.center.appendChild(el('div.sm-table', pileBox, el('div.sm-mid', left, pen, right), reveal));

      const ui = ctx.players.map((p, pi) => {
        const row = el('div.sm-coins');
        ctx.bars[pi].controls.append(row);
        ctx.tap(row, (e) => {
          if (p.cpu || phase !== 'bid' || bids[pi]) return;
          if (e.target.closest('[data-peek]')) { show(pi, !open[pi]); return; }
          const t = e.target.closest('[data-c]');
          if (t && open[pi]) bid(pi, +t.dataset.c);
        });
        return { row };
      });
      function show(pi, on) { open[pi] = on; closeAt[pi] = performance.now() + PEEK_MS; ctx.sound('flap'); seat(pi); }
      ctx.every(500, () => open.forEach((o, pi) => { if (o && performance.now() > closeAt[pi]) { open[pi] = false; seat(pi); } }));
      const animal = (v) => (v > 0 ? '🐑' : '🦊');
      const sign = (v) => (v > 0 ? '+' : '−') + Math.abs(v);

      function nextCard() {
        if (!deck.length) {
          ctx.setActive(null);
          ctx.finish({ scores: score.slice(), unit: 'Punkte' });
          return;
        }
        card = deck.pop(); round++;
        bids = ctx.players.map(() => 0);
        open.fill(false);
        phase = 'bid';
        ctx.sound('flap');
        herd();
        render();
        ctx.players.forEach((p, pi) => { if (p.cpu) ctx.after(900 + ctx.rng.int(1500), () => bid(pi, cpuBid(pi))); });
      }
      function cpuBid(pi) {
        const have = coins[pi];
        const v = card + pile.reduce((a, x) => a + x, 0);
        const want = card > 0 ? Math.round(v * 1.35 + ctx.rng() * 3 - 1) : Math.round(-v * 1.6 + 1 + ctx.rng() * 3);
        return have.reduce((a, c) => (Math.abs(c - want) < Math.abs(a - want) ? c : a), have[0]);
      }
      function bid(pi, c) {
        if (phase !== 'bid' || bids[pi]) return;
        bids[pi] = c;
        open[pi] = false; // sofort wieder verdecken
        coins[pi] = coins[pi].filter((x) => x !== c);
        ctx.sound('drop');
        render();
        if (bids.every((b) => b)) { phase = 'reveal'; ctx.after(700, resolve); }
      }
      function resolve() {
        const uniq = bids.map((b, i) => (bids.filter((x) => x === b).length === 1 ? i : -1)).filter((i) => i >= 0);
        const winner = !uniq.length ? -1 : uniq.reduce((a, i) => ((card > 0 ? bids[i] > bids[a] : bids[i] < bids[a]) ? i : a));
        const all = pile.concat([card]), sum = all.reduce((a, v) => a + v, 0);
        result = winner < 0 ? 'Gleichstand! Die Tiere bleiben im Gehege.' : ctx.players[winner].name + (card > 0 ? ' kauft: ' : ' muss nehmen: ') + all.map((v) => sign(v)).join(' und ');
        ctx.sound('flap');
        render(winner, true);
        // erst die Steine umdrehen, dann das Ergebnis
        ctx.after(900, () => {
          if (winner >= 0) {
            score[winner] += sum; pile = [];
            ctx.sound(sum > 0 ? 'good' : 'bad');
            pen.classList.add('gone');
            ctx.fx.burst(pen, { n: 22, kind: 'star', colors: sum > 0 ? ['#ffffff', '#ffe14a', ctx.players[winner].color] : ['#ff8a2a', '#8a3a10', '#ffffff'], size: 8, speed: 380 });
            ctx.fx.pop(ctx.bars[winner].root, sign(sum) + ' ' + animal(sum), { size: 40, color: sum > 0 ? '#c8ff8a' : '#ff9a7a' });
          } else { pile = all; ctx.sound('bad'); ctx.fx.shake(pen); }
          render(winner);
          ctx.after(1700, nextCard);
        });
      }
      /** Tiere im Gehege verteilen. */
      function herd() {
        const k = Math.abs(card), pts = [];
        for (let i = 0; i < k; i++) {
          let best = null, bd = -1;
          for (let t = 0; t < 24; t++) { // möglichst weit auseinander
            const a = ctx.rng() * 6.283, r = Math.sqrt(ctx.rng()) * 33, x = 50 + Math.cos(a) * r, y = 47 + Math.sin(a) * r * 0.86;
            const d = Math.min(99, Math.hypot(x - 50, y - 80) * 1.1, ...pts.map((p) => Math.hypot(p[0] - x, p[1] - y)));
            if (d > bd) { bd = d; best = [x, y]; }
          }
          pts.push(best);
        }
        pts.sort((a, b) => a[1] - b[1]);
        pen.className = 'sm-pen ' + (card > 0 ? 'sheep' : 'fox');
        pen.replaceChildren(...pts.map(([x, y], i) => el('span.sm-animal', { html: Sym.h(animal(card)), style: { left: x + '%', top: y + '%', '--s': k > 6 ? 0.15 : k > 3 ? 0.19 : 0.27, '--d': i * 60 + 'ms', '--f': i % 2 ? -1 : 1 } })), el('b.sm-val', { text: sign(card) }));
      }
      function seat(pi) {
        const p = ctx.players[pi], u = ui[pi], turn = phase === 'bid' && !bids[pi];
        if (p.cpu) u.row.replaceChildren(el('span.sm-state', { text: turn ? 'überlegt …' : phase === 'bid' ? 'hat geboten' : '' }));
        else if (!turn) u.row.replaceChildren(...coins[pi].map(() => el('i.sm-back')));
        else if (open[pi]) u.row.replaceChildren(...coins[pi].map((c) => el('button.sm-coin', { 'data-c': c, text: String(c) })), el('button.sm-coin.sm-hide', { 'data-peek': '', title: 'Verdecken', html: Sym.h('auge') }));
        else u.row.replaceChildren(el('button.bar-btn.go.sm-peek', { 'data-peek': '' }, el('span', { html: Sym.h('auge') }), el('span', { text: 'Steine ansehen' })), ...coins[pi].map(() => el('i.sm-back')));
        u.row.classList.toggle('open', turn && open[pi]);
        ctx.setScore(pi, score[pi]);
        ctx.bars[pi].root.classList.toggle('active', turn && !p.cpu);
      }
      function render(winner, turning) {
        pileBox.replaceChildren(...(pile.length ? [el('span', { text: 'Warten noch im Gehege:' }), ...pile.map((x) => el('span.sm-mini', { html: Sym.h(animal(x)) + ' ' + sign(x) }))] : []));
        const mini = (v) => el('span.sm-rest' + (deck.includes(v) ? '' : v === card && phase === 'bid' ? '.now' : '.used'), { html: Sym.h(animal(v)), 'data-v': sign(v) });
        left.replaceChildren(...HERD.filter((v) => v > 0).map(mini));
        right.replaceChildren(...HERD.filter((v) => v < 0).map(mini));
        const back = phase === 'bid';
        reveal.replaceChildren(...ctx.players.map((p, pi) => el('div.sm-bid' + (back ? (bids[pi] ? '.back.in' : '.wait') : turning ? '.turn' : '') + (!turning && !back && winner === pi ? '.win' : ''), { style: { '--pc': p.color, '--pcd': p.dark, '--d': pi * 130 + 'ms' } }, el('b', { text: back ? (bids[pi] ? '✓' : '') : String(bids[pi]) }))),
          el('div.sm-result', { text: back ? 'Zug ' + round + ' von ' + HERD.length + ', ' + bids.filter(Boolean).length + ' von ' + n + ' haben geboten' : turning ? 'Aufdecken!' : result }));
        ctx.players.forEach((p, pi) => seat(pi));
      }
      nextCard();
    },
  });

  /* ======================================================= Kolonien */
  const HC = 18, HR = 12, SQ3 = Math.sqrt(3);
  const hcx = (r, c) => SQ3 * (c + 0.5 * (r & 1)) + SQ3 / 2;
  const hcy = (r) => 1.5 * r + 1;
  const hNeighbors = (r, c) => {
    const odd = r & 1;
    const d = odd ? [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]] : [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]];
    return d.map(([dr, dc]) => [r + dr, c + dc]).filter(([y, x]) => y >= 0 && y < HR && x >= 0 && x < HC);
  };
  function colonyMap(rng, count) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const own = Array.from({ length: HR }, () => Array(HC).fill(-1));
      const terr = [];
      const frontier = () => {
        const f = [];
        for (let r = 0; r < HR; r++) for (let c = 0; c < HC; c++) if (own[r][c] === -1 && (terr.length === 0 ? (r === 6 && c === 9) : hNeighbors(r, c).some(([y, x]) => own[y][x] >= 0))) f.push([r, c]);
        return f;
      };
      let guard = 0;
      while (terr.length < count && guard++ < 400) {
        const f = frontier();
        if (!f.length) break;
        const seed = f[rng.int(f.length)];
        const id = terr.length;
        const cells = [seed];
        own[seed[0]][seed[1]] = id;
        const size = 5 + rng.int(4);
        while (cells.length < size) {
          const cand = [];
          cells.forEach(([r, c]) => hNeighbors(r, c).forEach(([y, x]) => { if (own[y][x] === -1) cand.push([y, x]); }));
          if (!cand.length) break;
          const [y, x] = cand[rng.int(cand.length)];
          own[y][x] = id; cells.push([y, x]);
        }
        if (cells.length < 4) { cells.forEach(([r, c]) => { own[r][c] = -2; }); continue; }
        terr.push({ id, cells });
      }
      if (terr.length < count) continue;
      for (let r = 0; r < HR; r++) for (let c = 0; c < HC; c++) if (own[r][c] === -2) own[r][c] = -1;
      terr.forEach((t) => {
        t.adj = new Set();
        t.cells.forEach(([r, c]) => hNeighbors(r, c).forEach(([y, x]) => { const o = own[y][x]; if (o >= 0 && o !== t.id) t.adj.add(o); }));
        // Mittelpunkt-Zelle für die Würfelanzeige
        const mx = t.cells.reduce((a, [r, c]) => a + hcx(r, c), 0) / t.cells.length, my = t.cells.reduce((a, [r]) => a + hcy(r), 0) / t.cells.length;
        t.anchor = t.cells.reduce((a, rc) => (Math.hypot(hcx(rc[0], rc[1]) - mx, hcy(rc[0]) - my) < Math.hypot(hcx(a[0], a[1]) - mx, hcy(a[0]) - my) ? rc : a), t.cells[0]);
      });
      return { own, terr };
    }
    throw new Error('Karte konnte nicht erzeugt werden');
  }

  Table.register({
    id: 'kolonien', name: 'Kolonien', category: 'Brett', accent: '#e07a3a',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 4, cpu: true, layout: 'board',
    icon: svgBox('#1e2a44', '<path d="M18 30L38 20L52 32L44 52L22 50Z" fill="#ff4f6d"/><path d="M52 32L76 24L84 46L62 56L44 52Z" fill="#3da5ff"/><path d="M22 50L44 52L62 56L58 80L28 78Z" fill="#35d07f"/>' +
      '<rect x="26" y="30" width="12" height="12" rx="3" fill="#fbfaf6"/><text x="32" y="40" font-size="9" font-weight="900" text-anchor="middle">5</text><rect x="62" y="34" width="12" height="12" rx="3" fill="#fbfaf6"/><text x="68" y="44" font-size="9" font-weight="900" text-anchor="middle">3</text>'),
    description: 'Erobere mit deinen Würfelarmeen die ganze Karte. Nachschub gibt es für dein größtes zusammenhängendes Gebiet.',
    rules: [
      'Tippe ein eigenes Gebiet mit mindestens 2 Würfeln an, dann ein angrenzendes fremdes Gebiet. Beide Seiten würfeln mit allen Würfeln ihres Gebiets.',
      'Ist deine Summe höher, eroberst du das Gebiet und ziehst alle Würfel bis auf einen hinein. Sonst bleibt dir nur ein Würfel.',
      'Mit „Fertig“ endet dein Zug. Du bekommst so viele neue Würfel, wie dein größtes zusammenhängendes Gebiet Länder hat (höchstens 8 pro Land).',
      'Wer alle Länder besitzt, gewinnt. Nach 40 Runden gewinnt, wer die meisten Länder hat.',
    ],
    colonyMap,
    start(ctx) {
      const n = ctx.players.length;
      const COUNT = 24;
      const map = colonyMap(ctx.rng, COUNT);
      const T = map.terr;
      const owner = Array(COUNT).fill(-1);
      const dice = Array(COUNT).fill(1);
      const order = ctx.rng.shuffle(T.map((t) => t.id));
      order.forEach((id, i) => { owner[id] = i % n; });
      const stock = ctx.players.map(() => 0);
      // Startwürfel verteilen
      ctx.players.forEach((_, pi) => {
        const mine = T.filter((t) => owner[t.id] === pi).map((t) => t.id);
        let extra = mine.length * 2;
        while (extra > 0) { const id = mine[ctx.rng.int(mine.length)]; if (dice[id] < 8) { dice[id]++; extra--; } if (mine.every((x) => dice[x] >= 8)) break; }
      });
      let turn = ctx.starter(), sel = -1, busy = false, rounds = 0, lastFight = null;
      const alive = () => ctx.players.map((_, pi) => owner.includes(pi));

      const W = SQ3 * HC + SQ3, H = 1.5 * HR + 1;
      const svg = Brett.svg('0 0 ' + W.toFixed(2) + ' ' + H.toFixed(2), 'ko-board');
      const cellLayer = s('g'); const borderLayer = s('g'); const diceLayer = s('g');
      svg.append(cellLayer, borderLayer, diceLayer);
      ctx.center.appendChild(svg);
      const hexPts = (x, y) => Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 180 * (60 * k - 30); return (x + Math.cos(a)).toFixed(3) + ',' + (y + Math.sin(a)).toFixed(3); }).join(' ');
      const cellEls = [];
      for (let r = 0; r < HR; r++) for (let c = 0; c < HC; c++) {
        const id = map.own[r][c];
        if (id < 0) continue;
        const p = s('polygon', { points: hexPts(hcx(r, c), hcy(r)), class: 'ko-cell', 'data-t': id });
        cellLayer.appendChild(p); cellEls.push(p);
        // Grenzen
        hNeighbors(r, c).forEach(([y, x]) => {
          if (map.own[y][x] === id) return;
          const ang = Math.atan2(hcy(y) - hcy(r), hcx(y, x) - hcx(r, c));
          const a1 = ang - Math.PI / 6, a2 = ang + Math.PI / 6;
          const R1 = 1;
          borderLayer.appendChild(s('line', { x1: hcx(r, c) + Math.cos(a1) * R1, y1: hcy(r) + Math.sin(a1) * R1, x2: hcx(r, c) + Math.cos(a2) * R1, y2: hcy(r) + Math.sin(a2) * R1, class: 'ko-border' }));
        });
        // Rand der Karte
        const odd = r & 1;
        const all = odd ? [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]] : [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]];
        all.forEach(([dr, dc]) => {
          const y = r + dr, x = c + dc;
          if (y >= 0 && y < HR && x >= 0 && x < HC && map.own[y][x] >= 0) return;
          const cx2 = SQ3 * (x + 0.5 * (y & 1)) + SQ3 / 2, cy2 = 1.5 * y + 1;
          const ang = Math.atan2(cy2 - hcy(r), cx2 - hcx(r, c));
          const a1 = ang - Math.PI / 6, a2 = ang + Math.PI / 6;
          borderLayer.appendChild(s('line', { x1: hcx(r, c) + Math.cos(a1), y1: hcy(r) + Math.sin(a1), x2: hcx(r, c) + Math.cos(a2), y2: hcy(r) + Math.sin(a2), class: 'ko-border coast' }));
        });
      }
      ctx.tap(svg, (e) => {
        if (busy || ctx.players[turn].cpu) return;
        const t = e.target.closest('[data-t]');
        if (!t) { sel = -1; render(); return; }
        tapTerr(+t.dataset.t);
      });
      const ui = ctx.players.map((p, pi) => {
        const end = el('button.bar-btn.go', { text: 'Fertig' });
        const info = el('div.ko-info');
        ctx.bars[pi].controls.append(info, end);
        ctx.tap(end, () => { if (!p.cpu && !busy && turn === pi) endTurn(); });
        return { end, info };
      });

      function tapTerr(id) {
        if (owner[id] === turn) {
          if (dice[id] < 2) { ctx.sound('bad'); return; }
          sel = sel === id ? -1 : id; ctx.sound('tap'); render(); return;
        }
        if (sel >= 0 && T[sel].adj.has(id)) { attack(sel, id); return; }
        ctx.sound('bad');
      }
      function rollSum(k) { const r = []; for (let i = 0; i < k; i++) r.push(Dice.roll(ctx.rng)); return r; }
      function attack(a, d) {
        const ra = rollSum(dice[a]), rd = rollSum(dice[d]);
        const sa = ra.reduce((x, y) => x + y, 0), sd = rd.reduce((x, y) => x + y, 0);
        const def = owner[d];
        lastFight = { a, d, sa, sd, win: sa > sd };
        ctx.toast(ctx.players[turn].name + ' 🎲 ' + sa + ' : ' + sd + ' ' + ctx.players[def].name, 1300);
        if (sa > sd) {
          owner[d] = turn; dice[d] = dice[a] - 1; dice[a] = 1;
          ctx.sound('boom');
          if (!owner.includes(def)) ctx.toast(ctx.players[def].name + ' ist ausgeschieden', 1600);
        } else { dice[a] = 1; ctx.sound('bad'); }
        sel = -1;
        render();
        const A = diceLayer.children[a], B = diceLayer.children[d], me = ctx.players[turn];
        if (sa > sd) { ctx.fx.burst(B, { n: 22, colors: [me.color, '#ffe14a', '#fff'], speed: 300, size: 7, glow: 60 }); Brett.walk(B, [[T[a], 0], [T[d], 0]].map(([t]) => [hcx(...t.anchor), hcy(t.anchor[0])]), { ms: 260, hop: 1.2 }); } else ctx.fx.burst(A, { n: 14, colors: ['#8a8f9a', '#ffffff', me.color], speed: 220, size: 7 });
        ctx.fx.pop(A, String(sa), { rot: ctx.seatRot(turn), size: 30, color: Art.lighter(me.color, 0.45) });
        ctx.fx.pop(B, String(sd), { rot: ctx.seatRot(turn), size: 30, color: Art.lighter(ctx.players[def].color, 0.45) });
        if (owner.every((o) => o === turn)) { ctx.setActive(null); ctx.finish({ winners: [turn], scores: ctx.players.map((_, pi) => owner.filter((o) => o === pi).length), unit: 'Länder' }); return true; }
        return false;
      }
      function largestGroup(pi) {
        const seen = new Set();
        let best = 0;
        T.forEach((t) => {
          if (owner[t.id] !== pi || seen.has(t.id)) return;
          let size = 0;
          const st = [t.id]; seen.add(t.id);
          while (st.length) { const x = st.pop(); size++; T[x].adj.forEach((y) => { if (owner[y] === pi && !seen.has(y)) { seen.add(y); st.push(y); } }); }
          best = Math.max(best, size);
        });
        return best;
      }
      function endTurn() {
        sel = -1;
        const add = largestGroup(turn) + stock[turn];
        let left = add;
        const mine = T.filter((t) => owner[t.id] === turn).map((t) => t.id), grown = new Set(), from = turn;
        while (left > 0) {
          const open = mine.filter((id) => dice[id] < 8);
          if (!open.length) break;
          const to = open[ctx.rng.int(open.length)];
          dice[to]++; left--; grown.add(to);
        }
        stock[turn] = Math.min(32, left);
        if (add) ctx.toast(ctx.players[turn].name + ' bekommt ' + (add - left) + ' Würfel Nachschub', 1100);
        ctx.sound('drop');
        const al = alive();
        do { turn = (turn + 1) % n; if (turn === 0) rounds++; } while (!al[turn]);
        if (rounds >= 40) {
          ctx.setActive(null);
          const sc = ctx.players.map((_, pi) => owner.filter((o) => o === pi).length);
          const best = Math.max(...sc);
          ctx.finish({ scores: sc, winners: sc.map((v, i) => (v === best ? i : -1)).filter((i) => i >= 0), unit: 'Länder', note: 'Rundenlimit erreicht' });
          return;
        }
        lastFight = null;
        render();
        grown.forEach((id) => ctx.fx.burst(diceLayer.children[id], { n: 5, kind: 'star', colors: [ctx.players[from].color, '#fff'], speed: 120, size: 5 }));
        if (ctx.players[turn].cpu) cpuTurn();
      }
      function cpuTurn() {
        busy = true;
        ctx.after(450, () => {
          let best = null, bv = -Infinity;
          T.forEach((t) => {
            if (owner[t.id] !== turn || dice[t.id] < 2) return;
            t.adj.forEach((d) => {
              if (owner[d] === turn) return;
              const diff = dice[t.id] - dice[d];
              if (diff < 0 || (diff === 0 && dice[t.id] < 8)) return;
              const v = diff * 2 + (dice[t.id] === 8 ? 2 : 0) + ctx.rng();
              if (v > bv) { bv = v; best = [t.id, d]; }
            });
          });
          if (!best) { busy = false; endTurn(); return; }
          sel = best[0]; render();
          ctx.after(330, () => {
            const over = attack(best[0], best[1]);
            busy = false;
            if (!over) cpuTurn();
          });
        });
      }
      function render() {
        const targets = new Set(sel >= 0 ? [...T[sel].adj].filter((d) => owner[d] !== turn) : []);
        cellEls.forEach((p) => {
          const id = +p.dataset.t;
          const o = owner[id];
          p.setAttribute('fill', Kit.tex(svg, 'rock', 9, Art.css(ctx.players[o].color, 0.62)));
          p.dataset.o = o;
          p.classList.toggle('sel', id === sel);
          p.classList.toggle('tgt', targets.has(id));
          p.classList.toggle('dim', o === turn && dice[id] < 2 && !ctx.players[turn].cpu);
          p.classList.toggle('fight', !!lastFight && (id === lastFight.a || id === lastFight.d));
        });
        diceLayer.replaceChildren();
        T.forEach((t) => {
          const [r, c] = t.anchor;
          const x = hcx(r, c), y = hcy(r);
          diceLayer.appendChild(s('g', { class: 'ko-dice', transform: 'translate(' + x + ' ' + y + ')' },
            s('rect', { x: -0.56, y: -0.5, width: 1.34, height: 1.34, rx: 0.22, fill: 'rgba(0,0,0,.45)' }), s('path', { d: 'M-0.62 -0.5L-0.36 -0.78H0.86L0.6 -0.5ZM0.62 0.6L0.88 0.32V-0.76L0.62 -0.5Z', fill: '#a9a294' }),
            s('rect', { x: -0.64, y: -0.52, width: 1.28, height: 1.16, rx: 0.14, fill: Kit.lin(svg, ['#ffffff', '#f4eedd', '#cfc5ac'], 0.6, 1) }),
            s('text', { y: 0.45, text: String(dice[t.id]) })));
        });
        ctx.setActive(turn);
        ctx.players.forEach((p, pi) => {
          const u = ui[pi];
          const lands = owner.filter((o) => o === pi).length;
          u.end.hidden = !(pi === turn && !p.cpu);
          u.info.textContent = lands ? '+' + largestGroup(pi) + (stock[pi] ? ' (+' + stock[pi] + ')' : '') : '';
          ctx.setScore(pi, lands + ' Länder');
          ctx.setStatus(pi, !lands ? 'ausgeschieden' : pi === turn ? (p.cpu ? 'greift an…' : sel >= 0 ? 'Ziel wählen' : 'Angreifer wählen') : '');
        });
      }
      render();
      if (ctx.players[turn].cpu) cpuTurn();
    },
  });
})();
