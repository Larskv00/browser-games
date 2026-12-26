/* Laufspiele: Weltreise (mit 6 raus), Parchís (mit 5 raus, Sperren, Bonusfelder), Sternenreise (eine Runde mit Ereignisfeldern), Burgsturm (Blocker versetzen). */
(function () {
  'use strict';
  const { el } = U;
  const { s } = Brett;
  const SIDE_SEAT = { bottom: 0, left: 1, top: 2, right: 3 };
  const seatOf = (ctx, pi) => SIDE_SEAT[ctx.bars[pi].side];
  const svgBox = (bg, inner) => '<svg viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" rx="16" fill="' + bg + '"/>' + inner + '</svg>';

  /* ======================================================= Kreuzbrett (Weltreise, Parchís) */
  function crossBoard(L) {
    const N = 2 * L + 3;
    const rot = ([x, y]) => [N - 1 - y, x];
    const q0 = [];
    for (let k = 0; k <= L; k++) q0.push([L, N - 1 - k]);
    for (let k = 0; k < L; k++) q0.push([L - 1 - k, L + 2]);
    q0.push([0, L + 1]);
    const track = [];
    let q = q0;
    for (let sIdx = 0; sIdx < 4; sIdx++) { track.push(...q); q = q.map(rot); }
    const home = [], yard = [];
    let h = Array.from({ length: L }, (_, k) => [L + 1, N - 2 - k]);
    const cx = (L - 1) / 2, cy = (3 * L + 5) / 2;
    let y = [[cx - 0.62, cy - 0.62], [cx + 0.62, cy - 0.62], [cx - 0.62, cy + 0.62], [cx + 0.62, cy + 0.62]];
    for (let sIdx = 0; sIdx < 4; sIdx++) { home.push(h); yard.push(y); h = h.map(rot); y = y.map(rot); }
    const Q = 2 * L + 2;
    return { N, L, T: 4 * Q, Q, track, home, yard, start: (seat) => seat * Q, rot };
  }

  const SEAT_TINT = Table.COLORS.map((c) => c.color);

  /**
   * Gemeinsamer Ablauf für Weltreise und Parchís.
   * cfg: { L, dice, exitOn, sumExit, safe, blockades, captureBonus, homeBonus, goalInside, theme }
   */
  function raceGame(cfg) {
    return function start(ctx) {
      const B = crossBoard(cfg.L);
      const { T, L } = B;
      const n = ctx.players.length;
      const seat = ctx.players.map((_, pi) => seatOf(ctx, pi));
      const GOAL = cfg.goalInside ? T + L : T + L - 1; // höchster Fortschritt
      const pieces = ctx.players.map(() => [cfg.oneOut ? 0 : -1, -1, -1, -1]);
      const safeSet = new Set();
      if (cfg.safe) for (let sIdx = 0; sIdx < 4; sIdx++) { safeSet.add(B.start(sIdx)); safeSet.add((B.start(sIdx) + B.Q - 3 + T) % T); safeSet.add((B.start(sIdx) + 7) % T); }
      let walkers = [];
      let turn = ctx.starter(), values = [], vSel = 0, phase = 'roll', tries = 0, doublesRun = 0, busy = false, lastPiece = null, fresh = false;
      let shownDice = [];

      const glob = (pi, prog) => (prog >= 0 && prog < T ? (B.start(seat[pi]) + prog) % T : -1);
      const occupants = (g) => {
        const out = [];
        pieces.forEach((ps, pi) => ps.forEach((pr, k) => { if (glob(pi, pr) === g) out.push({ pi, k }); }));
        return out;
      };
      const isBlock = (g) => { const o = occupants(g); return cfg.blockades && o.length === 2 && o[0].pi === o[1].pi; };
      const done = (pi) => pieces[pi].every((pr) => (cfg.goalInside ? pr === GOAL : pr >= T));

      /** Zielposition oder null. value: Schrittzahl; exit: true bei Rauskommen. */
      function target(pi, k, value) {
        const pr = pieces[pi][k];
        if (pr === -1) {
          if (!(value.sum || (!value.bonus && value.n === cfg.exitOn))) return null;
          const g = B.start(seat[pi]);
          const occ = occupants(g);
          const own = occ.filter((o) => o.pi === pi).length;
          if (cfg.blockades ? own >= 2 : own > 0) return null;
          return { to: 0, capture: occ.filter((o) => o.pi !== pi) };
        }
        if (value.sum) return null;
        if (cfg.goalInside ? pr === GOAL : false) return null;
        const np = pr + value.n;
        if (np > GOAL) return null;
        if (cfg.blockades) {
          for (let st = pr + 1; st <= np; st++) if (st < T && isBlock(glob(pi, st))) return null;
        }
        if (np >= T) {
          if (np === GOAL && cfg.goalInside) return { to: np, capture: [] };
          if (pieces[pi].some((o, kk) => kk !== k && o === np)) return null;
          if (!cfg.goalInside) {
            // im Zielbereich nicht über eigene Figuren springen
            for (let st = Math.max(T, pr + 1); st < np; st++) if (pieces[pi].some((o, kk) => kk !== k && o === st)) return null;
          }
          return { to: np, capture: [] };
        }
        const g = glob(pi, np);
        const occ = occupants(g).filter((o) => !(o.pi === pi && o.k === k));
        const own = occ.filter((o) => o.pi === pi);
        const opp = occ.filter((o) => o.pi !== pi);
        if (cfg.blockades) {
          if (occ.length >= 2) return null;
          if (opp.length && safeSet.has(g)) return { to: np, capture: [] };
          return { to: np, capture: opp };
        }
        if (own.length) return null;
        return { to: np, capture: opp };
      }
      function legal(pi, value) {
        const out = [];
        pieces[pi].forEach((_, k) => { const t = target(pi, k, value); if (t) out.push({ k, value, ...t }); });
        return out;
      }
      const anyLegal = (pi) => values.some((v) => legal(pi, v).length);

      /* --- Brett zeichnen --- */
      const pad = 0.6;
      const svg = Brett.svg((-pad) + ' ' + (-pad) + ' ' + (B.N + 2 * pad) + ' ' + (B.N + 2 * pad), 'rc-board rc-' + cfg.theme);
      const stony = cfg.theme !== 'world';
      // Feld als behauener Stein (Parchís) oder als Kiesel (Weltreise)
      const tile = (x, y, fill, cls) => (stony
        ? [s('rect', { x: x + 0.03, y: y + 0.05, width: 0.96, height: 0.96, rx: 0.12, fill: 'rgba(0,0,0,.45)' }), s('rect', { x: x + 0.03, y: y + 0.03, width: 0.93, height: 0.92, rx: 0.12, fill: Kit.tex(svg, 'rock', 6, 'rgba(236,232,222,.5)') }),
          fill ? s('rect', { x: x + 0.03, y: y + 0.03, width: 0.93, height: 0.92, rx: 0.12, fill, opacity: 0.72, class: cls }) : null, s('path', { d: 'M' + (x + 0.08) + ' ' + (y + 0.9) + 'V' + (y + 0.14) + 'Q' + (x + 0.08) + ' ' + (y + 0.08) + ' ' + (x + 0.14) + ' ' + (y + 0.08) + 'H' + (x + 0.9), class: 'rc-bevel' })]
        : [s('circle', { cx: x + 0.54, cy: y + 0.58, r: 0.47, fill: 'rgba(0,0,0,.45)' }), s('circle', { cx: x + 0.5, cy: y + 0.5, r: 0.46, fill: Kit.lin(svg, ['#f4efe2', '#a39a86', '#6e6656'], 0.7, 1) }), s('circle', { cx: x + 0.5, cy: y + 0.5, r: 0.38, fill: fill || Kit.tex(svg, 'sandstone', 4, 'rgba(255,250,236,.45)'), class: cls }),
          s('ellipse', { cx: x + 0.42, cy: y + 0.34, rx: 0.2, ry: 0.1, fill: '#fff', opacity: 0.35 })]);
      const put = (nodes) => nodes.forEach((q) => q && svg.appendChild(q));
      const tint = (c) => Kit.rad(svg, [Art.lighter(c, 0.35), c, Art.darker(c, 0.3)], 0.4, 0.3, 0.9);
      for (let sIdx = 0; sIdx < 4; sIdx++) {
        const yc = B.yard[sIdx];
        const mx = (yc[0][0] + yc[3][0]) / 2, my = (yc[0][1] + yc[3][1]) / 2;
        const yx = mx - L / 2 + 0.35, yy = my - L / 2 + 0.35, yw = L - 0.7, col = SEAT_TINT[sIdx], rx = stony ? 0.35 : yw / 2;
        put([s('rect', { x: yx + 0.08, y: yy + 0.16, width: yw, height: yw, rx, fill: 'rgba(0,0,0,.45)' }), s('rect', { x: yx, y: yy, width: yw, height: yw, rx, fill: Kit.tex(svg, stony ? 'rock' : 'sandstone', 7, 'rgba(240,234,220,.35)') }), s('rect', { x: yx + 0.22, y: yy + 0.22, width: yw - 0.44, height: yw - 0.44, rx: stony ? 0.25 : (yw - 0.44) / 2, fill: tint(col), opacity: 0.86 }),
          s('rect', { x: yx + 0.22, y: yy + 0.22, width: yw - 0.44, height: yw - 0.44, rx: stony ? 0.25 : (yw - 0.44) / 2, class: 'rc-yardline' })]);
        yc.forEach(([x, y]) => put([s('circle', { cx: x + 0.5, cy: y + 0.5, r: 0.46, fill: Kit.lin(svg, [Art.darker(col, 0.55), col, Art.lighter(col, 0.4)]) }), s('circle', { cx: x + 0.5, cy: y + 0.5, r: 0.36, fill: Art.darker(col, 0.4) })]));
      }
      B.track.forEach(([x, y], g) => {
        const startSeat = [0, 1, 2, 3].find((sIdx) => B.start(sIdx) === g);
        put(tile(x, y, startSeat != null ? tint(SEAT_TINT[startSeat]) : null, 'rc-cell' + (startSeat != null ? ' start' : '')));
        if (safeSet.has(g)) svg.appendChild(s('path', { d: Kit.star(5, 0.3, 0.13), transform: 'translate(' + (x + 0.5) + ' ' + (y + 0.5) + ')', class: 'rc-star' }));
      });
      B.home.forEach((cells, sIdx) => cells.forEach(([x, y]) => put(tile(x, y, tint(SEAT_TINT[sIdx]), 'rc-cell home'))));
      const c = B.N / 2;
      if (stony) {
        // Pyramide als Ziel, jede Seite in der Farbe des Sitzplatzes
        const q = Math.max(0.5, (B.N - 2 * L) / 2 - 0.02), P = [[-q, q], [-q, -q], [q, -q], [q, q]].map(([a, b]) => (c + a) + ' ' + (c + b));
        put([s('rect', { x: c - q, y: c - q + 0.12, width: 2 * q, height: 2 * q, fill: 'rgba(0,0,0,.5)' })]);
        [[0, 3], [0, 1], [1, 2], [2, 3]].forEach(([a, b], i) => put([s('path', { d: 'M' + P[a] + 'L' + c + ' ' + c + 'L' + P[b] + 'Z', fill: Kit.tex(svg, 'rock', 6, 'rgba(236,232,222,.4)') }), s('path', { d: 'M' + P[a] + 'L' + c + ' ' + c + 'L' + P[b] + 'Z', fill: SEAT_TINT[i], opacity: 0.8, stroke: '#0006', 'stroke-width': 0.03 }), s('path', { d: 'M' + P[a] + 'L' + c + ' ' + c + 'L' + P[b] + 'Z', fill: ['rgba(0,0,0,.28)', 'rgba(255,255,255,.12)', 'rgba(255,255,255,.3)', 'rgba(0,0,0,.12)'][i] })]));
      } else put([s('circle', { cx: c, cy: c, r: 0.5, fill: 'rgba(0,0,0,.3)' }), Kit.sym('welt', c, c, 1)]);
      const layer = s('g', { class: 'rc-layer' });
      svg.appendChild(layer);
      ctx.center.appendChild(svg);
      ctx.tap(svg, (e) => {
        const g = e.target.closest('[data-piece]');
        if (!g || busy || phase !== 'move' || ctx.players[turn].cpu) return;
        const [pi, k] = g.dataset.piece.split(':').map(Number);
        if (pi !== turn) return;
        tapPiece(k);
      });

      const ui = ctx.players.map((p, pi) => {
        const diceBox = el('div.rc-vals');
        const roll = el('button.bar-btn.go', { text: 'Würfeln' });
        const home = el('div.rc-home');
        ctx.bars[pi].controls.append(home, diceBox, roll);
        ctx.tap(roll, () => { if (!p.cpu && !busy && turn === pi && phase === 'roll') doRoll(); });
        ctx.tap(diceBox, (e) => {
          const t = e.target.closest('[data-v]');
          if (!t || p.cpu || turn !== pi || phase !== 'move') return;
          vSel = +t.dataset.v; ctx.sound('tap'); render();
        });
        return { diceBox, roll, home };
      });

      function posOf(pi, k) {
        const pr = pieces[pi][k];
        const sIdx = seat[pi];
        if (pr === -1) return B.yard[sIdx][k];
        if (pr < T) return B.track[glob(pi, pr)];
        if (pr - T < L) return B.home[sIdx][pr - T];
        return [c - 0.5 + [-0.5, 0.5, 0, 0][sIdx] * 0.9, c - 0.5 + [0.9, 0, -0.9, 0][sIdx] * 0.9 + (sIdx % 2 ? (k - 1.5) * 0.35 : 0)];
      }
      /** Feld [x, y] des Bretts als Punkt der Bühne. */
      const mark = ([x, y]) => { const p = new DOMPoint(x + 0.5, y + 0.5).matrixTransform(svg.getScreenCTM()), b = ctx.stage.getBoundingClientRect(); return [p.x - b.left, p.y - b.top]; };
      function render() {
        layer.replaceChildren();
        const movable = new Set();
        if (phase === 'move' && values[vSel]) legal(turn, values[vSel]).forEach((m) => movable.add(m.k));
        const stacks = {};
        ctx.players.forEach((p, pi) => pieces[pi].forEach((_, k) => {
          const [x, y] = posOf(pi, k);
          const key = x.toFixed(2) + ',' + y.toFixed(2);
          const idx = stacks[key] = (stacks[key] || 0) + 1;
          const off = pieces[pi][k] === -1 ? 0 : (idx - 1) * 0.22;
          const mine = pi === turn && movable.has(k);
          layer.appendChild(s('g', { class: 'rc-pawn' + (mine ? ' movable' : '') + (lastPiece && lastPiece.pi === pi && lastPiece.k === k ? ' last' : ''), 'data-piece': pi + ':' + k, transform: 'translate(' + (x + 0.5 + off) + ' ' + (y + 0.5 - off) + ')' },
            s('circle', { r: 0.62, class: 'rc-hit' }),
            Kit.pawn(svg, 0.42, p.color, 'rc-body')));
        }));
        walkers.splice(0).forEach((w) => {
          const node = layer.querySelector('[data-piece="' + w.pi + ':' + w.k + '"]'), end = posOf(w.pi, w.k), mid = (p) => [p[0] + 0.5, p[1] + 0.5];
          if (w.late) Brett.walk(node, [w.pts[0], w.pts[0], w.pts[0], end].map(mid), { ms: 200, hop: 0 }); else Brett.walk(node, (w.pts.length > 1 ? w.pts : w.pts.concat([end])).map(mid), { ms: w.pts.length > 1 ? 90 : 450 });
        });
        ctx.setActive(turn);
        ctx.players.forEach((p, pi) => {
          const u = ui[pi];
          const fin = pieces[pi].filter((pr) => (cfg.goalInside ? pr === GOAL : pr >= T)).length;
          ctx.setScore(pi, fin + '/4');
          u.home.replaceChildren(...pieces[pi].map((pr) => el('span.rc-pip' + (pr === -1 ? '.yard' : ''), { style: { background: p.color } })));
          if (pi === turn) {
            u.diceBox.replaceChildren(...values.map((v, i) => {
              const d = v.bonus ? el('div.rc-bonus', { text: '+' + v.n }) : v.sum ? el('div.rc-bonus', { text: v.label + ' raus' }) : Dice.dieEl(v.n, { rolling: fresh });
              const w = el('div.rc-val' + (i === vSel && phase === 'move' ? '.sel' : ''), { 'data-v': i }, d);
              return w;
            }), ...(phase === 'roll' && shownDice.length ? shownDice.map((d) => el('div.rc-val.used', Dice.dieEl(d))) : []));
          } else u.diceBox.replaceChildren();
          u.roll.hidden = !(pi === turn && phase === 'roll' && !p.cpu);
          let msg = '';
          if (pi === turn) {
            if (p.cpu) msg = 'ist dran…';
            else if (phase === 'roll') msg = tries > 0 ? 'Nochmal würfeln (' + (3 - tries) + ')' : 'Würfeln!';
            else msg = 'Figur antippen';
          }
          ctx.setStatus(pi, msg);
        });
        fresh = false;
      }

      /* --- Ablauf --- */
      function allBlocked(pi) { return pieces[pi].every((pr) => pr === -1 || pr >= T); }
      function doRoll() {
        const d = Array.from({ length: cfg.dice }, () => Dice.roll(ctx.rng));
        shownDice = d.slice();
        fresh = true;
        ctx.sound('drop');
        values = d.map((x) => ({ n: x }));
        if (cfg.sumExit && d.length === 2 && d[0] + d[1] === cfg.exitOn) values.push({ n: 0, sum: true, label: d[0] + '+' + d[1] });
        vSel = 0;
        const again = cfg.dice === 1 ? d[0] === 6 : d[0] === d[1];
        if (cfg.triple) {
          doublesRun = again ? doublesRun + 1 : 0;
          if (doublesRun === 3) {
            doublesRun = 0;
            if (lastPiece && lastPiece.pi === turn && pieces[turn][lastPiece.k] >= 0 && pieces[turn][lastPiece.k] < T) {
              walkers.push({ pi: turn, k: lastPiece.k, pts: [posOf(turn, lastPiece.k)] });
              pieces[turn][lastPiece.k] = -1;
              ctx.toast('Dritte 6! Die Figur muss zurück ins Haus', 1600);
            } else ctx.toast('Dritte 6! Der Nächste ist dran', 1400);
            ctx.sound('bad');
            values = []; phase = 'roll'; render();
            busy = true; ctx.after(1400, () => { busy = false; nextTurn(false); });
            return;
          }
        }
        phase = 'move';
        rollAgain = again;
        if (!anyLegal(turn)) {
          values = [];
          // drei Versuche, wenn keine Figur auf der Strecke ist
          if (cfg.threeTries && allBlocked(turn) && !again && tries < 2) {
            tries++;
            phase = 'roll'; render();
            if (ctx.players[turn].cpu) cpuStep();
            return;
          }
          phase = 'roll';
          render();
          busy = true;
          ctx.after(900, () => { busy = false; nextTurn(again); });
          return;
        }
        pickDefault();
        render();
        if (ctx.players[turn].cpu) cpuStep();
      }
      let rollAgain = false;
      function pickDefault() {
        // Rauskommen zuerst anbieten, sonst erster nutzbarer Wert
        const iExit = values.findIndex((v) => legal(turn, v).some((m) => pieces[turn][m.k] === -1));
        if (iExit >= 0) { vSel = iExit; return; }
        const i = values.findIndex((v) => legal(turn, v).length);
        vSel = Math.max(0, i);
      }
      function tapPiece(k) {
        let opts = values[vSel] ? legal(turn, values[vSel]).filter((m) => m.k === k) : [];
        if (!opts.length) {
          for (let i = 0; i < values.length; i++) {
            const o = legal(turn, values[i]).filter((m) => m.k === k);
            if (o.length) { vSel = i; opts = o; break; }
          }
        }
        if (!opts.length) { ctx.sound('bad'); return; }
        play(opts[0]);
      }
      function consume(v) {
        // verbrauchten Wert (und dazugehörige Raus-Option / Würfel) entfernen
        values = values.filter((x) => (v.sum ? x.bonus : x !== v));
        // Summen-Option entfällt, wenn ein Würfel benutzt wurde
        if (!v.bonus && !v.sum) values = values.filter((x) => !x.sum);
      }
      function play(m) {
        const pi = turn, was = pieces[pi][m.k];
        const pts = [posOf(pi, m.k)];
        for (let q = Math.max(0, was + 1); q <= m.to; q++) { pieces[pi][m.k] = q; pts.push(posOf(pi, m.k)); }
        pieces[pi][m.k] = m.to;
        walkers.push({ pi, k: m.k, pts });
        lastPiece = { pi, k: m.k };
        consume(m.value);
        if (m.capture.length) {
          m.capture.forEach((o) => { walkers.push({ pi: o.pi, k: o.k, pts: [posOf(o.pi, o.k)], late: pts.length }); pieces[o.pi][o.k] = -1; });
          ctx.sound('boom');
          const spot = posOf(pi, m.k), col = ctx.players[m.capture[0].pi].color;
          ctx.after(Math.min(1400, pts.length * 90), () => { ctx.fx.burst(mark(spot), { n: 28, kind: 'shard', colors: [col, '#fff', '#ffe14a'], speed: 360, size: 8, glow: 60 }); ctx.fx.shake(svg); });
          ctx.toast(ctx.players[pi].name + ' schlägt ' + ctx.players[m.capture[0].pi].name + (cfg.captureBonus ? ' (+' + cfg.captureBonus + ')' : ''), 1300);
          if (cfg.captureBonus) values.push({ n: cfg.captureBonus, bonus: true });
        } else ctx.sound(m.to === 0 ? 'good' : 'tap');
        if (cfg.homeBonus && m.to === GOAL) { values.push({ n: cfg.homeBonus, bonus: true }); ctx.toast(ctx.players[pi].name + ': Figur im Ziel (+' + cfg.homeBonus + ')', 1200); ctx.sound('good'); }
        if (cfg.goalInside ? m.to === GOAL : m.to >= T && was < T) { const spot = posOf(pi, m.k); ctx.after(Math.min(1400, pts.length * 90), () => ctx.fx.burst(mark(spot), { n: 30, kind: 'star', colors: [ctx.players[pi].color, '#ffe14a', '#fff'], speed: 340, size: 8 })); }
        if (done(pi)) { phase = 'over'; render(); finish(pi); return; }
        if (!values.length || !anyLegal(pi)) {
          values = [];
          phase = 'roll';
          render();
          busy = true;
          ctx.after(ctx.players[pi].cpu ? 500 : 350, () => { busy = false; nextTurn(rollAgain); });
          return;
        }
        pickDefault();
        render();
        if (ctx.players[pi].cpu) cpuStep();
      }
      function nextTurn(again) {
        tries = 0;
        if (!again) { turn = (turn + 1) % n; doublesRun = 0; shownDice = []; }
        else ctx.toast(ctx.players[turn].name + ' würfelt nochmal', 900);
        phase = 'roll'; values = [];
        render();
        if (ctx.players[turn].cpu) cpuStep();
      }
      function finish(w) {
        ctx.setActive(null);
        const scores = ctx.players.map((_, pi) => pieces[pi].filter((pr) => (cfg.goalInside ? pr === GOAL : pr >= T)).length);
        ctx.finish({ winners: [w], scores, unit: 'im Ziel' });
      }

      /* --- Computer --- */
      function danger(pi, g) {
        // Wie viele gegnerische Figuren stehen 1..6 Felder dahinter?
        if (safeSet.has(g)) return 0;
        let d = 0;
        pieces.forEach((ps, o) => { if (o === pi) return; ps.forEach((pr) => { const og = glob(o, pr); if (og < 0) return; const dist = (g - og + T) % T; if (dist >= 1 && dist <= 6) d++; }); });
        return d;
      }
      function scoreMove(m) {
        const pi = turn;
        const from = pieces[pi][m.k];
        let v = m.capture.length ? 60 + m.capture.reduce((a, o) => a + Math.max(0, pieces[o.pi][o.k]), 0) * 0.5 : 0;
        if (from === -1) v += 40;
        if (m.to >= T) v += 35 + (m.to === GOAL ? 10 : 0);
        if (m.to < T) {
          const g = glob(pi, m.to);
          v -= danger(pi, g) * 14;
          if (safeSet.has(g)) v += 8;
        }
        if (from >= 0 && from < T) v += danger(pi, glob(pi, from)) * 10;
        v += (m.value.n || 0) * 0.6 + Math.max(0, from) * 0.05;
        return v + ctx.rng() * 0.5;
      }
      function cpuStep() {
        busy = true;
        ctx.after(phase === 'roll' ? 480 : 420, () => {
          busy = false;
          if (phase === 'roll') { doRoll(); return; }
          if (phase !== 'move') return;
          let best = null, bv = -Infinity;
          values.forEach((v) => legal(turn, v).forEach((m) => { const sc = scoreMove(m); if (sc > bv) { bv = sc; best = m; } }));
          if (!best) { values = []; phase = 'roll'; nextTurn(rollAgain); return; }
          play(best);
        });
      }

      render();
      if (ctx.players[turn].cpu) cpuStep();
    };
  }

  Table.register({
    id: 'weltreise', name: 'Weltreise', category: 'Brett', accent: '#2ba8c9',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 4, cpu: true, layout: 'board',
    icon: svgBox('#1d5f87', '<circle cx="50" cy="50" r="24" fill="#2ba8c9"/><path d="M38 40c6-6 14-2 12 4s8 6 10 2M36 58c6 2 10 8 18 4" stroke="#35d07f" stroke-width="6" fill="none" stroke-linecap="round"/>' +
      '<circle cx="20" cy="20" r="7" fill="#ff4f6d"/><circle cx="80" cy="20" r="7" fill="#35d07f"/><circle cx="20" cy="80" r="7" fill="#3da5ff"/><circle cx="80" cy="80" r="7" fill="#ffc83d"/>'),
    description: 'Reise mit deinen vier Figuren einmal um die Welt und bring sie heim.',
    rules: [
      'Mit einer 6 kommt eine Figur aus dem Startfeld. Nach einer 6 würfelst du nochmal.',
      'Tippe die Figur an, die ziehen soll. Landest du auf einer gegnerischen Figur, muss sie zurück an den Start.',
      'Hast du keine Figur auf der Strecke, darfst du bis zu dreimal würfeln.',
      'Wer zuerst alle vier Figuren in seinen Zielfeldern hat, gewinnt.',
    ],
    crossBoard,
    start: raceGame({ L: 4, dice: 1, exitOn: 6, threeTries: true, theme: 'world' }),
  });

  Table.register({
    id: 'parchis', name: 'Parchís', category: 'Brett', accent: '#e0a33a',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 4, cpu: true, layout: 'board',
    icon: svgBox('#f1e2c0', '<rect x="40" y="10" width="20" height="80" fill="#fff"/><rect x="10" y="40" width="80" height="20" fill="#fff"/><rect x="10" y="10" width="28" height="28" rx="6" fill="#ff4f6d"/><rect x="62" y="10" width="28" height="28" rx="6" fill="#35d07f"/><rect x="10" y="62" width="28" height="28" rx="6" fill="#3da5ff"/><rect x="62" y="62" width="28" height="28" rx="6" fill="#ffc83d"/><text x="50" y="56" font-size="16" text-anchor="middle" fill="#e0a33a">★</text>'),
    description: 'Spanisches Laufspiel: mit 5 raus, Sperren bauen, Schlagen bringt 20 Felder extra.',
    rules: [
      'Eine Figur steht schon auf dem Startfeld. Mit einer 5 kommt die nächste aus dem Haus.',
      'Würfle und tippe die Figur an, die ziehen soll. Steht keine Figur auf der Strecke, darfst du bis zu dreimal würfeln.',
      'Schlägst du eine Figur, ziehst du sofort 20 Felder mit einer beliebigen Figur. Kommt eine Figur ins Ziel, gibt es 10 Felder.',
      'Auf Sternfeldern und Startfeldern wird nicht geschlagen. Zwei Figuren derselben Farbe bilden eine Sperre, die niemand passieren kann.',
      'Bei einer 6 würfelst du nochmal. Bei der dritten 6 am Stück muss die zuletzt bewegte Figur zurück ins Haus. Wer alle vier ins Ziel bringt, gewinnt.',
    ],
    start: raceGame({ L: 7, dice: 1, exitOn: 5, oneOut: true, threeTries: true, triple: true, safe: true, blockades: true, captureBonus: 20, homeBonus: 10, goalInside: true, theme: 'parchis' }),
  });

  /* ======================================================= Sternenreise */
  const SP_EVENTS = {
    boost: { bild: 'stern', col: '#ffd23c', text: 'Rückenwind: 3 vor' }, hole: { bild: 'loch', col: '#9a5cff', text: 'Schwarzes Loch: 4 zurück' }, worm: { bild: 'wirbel', col: '#2fd4e0', text: 'Wurmloch: Sprung zum nächsten' },
    meteor: { bild: 'komet', col: '#ff6a2a', text: 'Meteor: einmal aussetzen' }, again: { bild: 'rakete', col: '#4ad05a', text: 'Turbo: nochmal würfeln' },
  };
  Table.register({
    id: 'sternenreise', name: 'Sternenreise', category: 'Brett', accent: '#8b6cff',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 4, cpu: true, layout: 'board',
    icon: svgBox('#1a1440', '<rect x="16" y="16" width="68" height="68" rx="10" fill="none" stroke="#8b6cff" stroke-width="8" stroke-dasharray="8 4"/><text x="50" y="60" font-size="28" text-anchor="middle">🚀</text><text x="22" y="28" font-size="12">⭐</text><text x="70" y="86" font-size="12">🌀</text>'),
    description: 'Fliege mit zwei Raketen einmal um die Galaxie. Ereignisfelder helfen oder bremsen.',
    rules: [
      'Würfle und tippe eine deiner zwei Raketen an. Sie fliegt im Uhrzeigersinn einmal ums Brett zurück zur Station.',
      'Ereignisfelder: ⭐ 3 vor, 🕳️ 4 zurück, 🌀 Sprung zum nächsten Wurmloch, ☄️ einmal aussetzen, 🚀 nochmal würfeln.',
      'Landest du auf einer fremden Rakete, wird sie 5 Felder zurückgeschoben.',
      'Wer zuerst beide Raketen in der Station hat, gewinnt.',
    ],
    start(ctx) {
      const W = 11, H = 9;
      const track = [];
      for (let x = 0; x < W; x++) track.push([x, H - 1]);
      for (let y = H - 2; y >= 0; y--) track.push([W - 1, y]);
      for (let x = W - 2; x >= 0; x--) track.push([x, 0]);
      for (let y = 1; y <= H - 2; y++) track.push([0, y]);
      // Start bei Mitte unten
      const shift = Math.floor(W / 2);
      const T0 = track.splice(0, shift);
      track.push(...T0);
      const T = track.length; // 36
      const ev = Array(T).fill(null);
      const r0 = U.rng(ctx.seed ^ 77);
      const plan = ['boost', 'boost', 'boost', 'hole', 'hole', 'hole', 'worm', 'worm', 'worm', 'meteor', 'meteor', 'again', 'again'];
      const freeIdx = r0.shuffle(Array.from({ length: T - 4 }, (_, i) => i + 2)).filter((i, k, arr) => true);
      const used = new Set();
      for (const e of plan) {
        const i = freeIdx.find((x) => !used.has(x) && !used.has(x - 1) && !used.has(x + 1));
        if (i == null) break;
        used.add(i); ev[i] = e;
      }
      const n = ctx.players.length;
      const pos = ctx.players.map(() => [0, 0]); // Fortschritt 0..T (T = Station)
      const skip = ctx.players.map(() => 0);
      let turn = ctx.starter(), die = 0, phase = 'roll', busy = false, fresh = false;

      const svg = Brett.svg('-0.6 -0.6 ' + (W + 1.2) + ' ' + (H + 1.2), 'sp-board');
      // Raumstation: Ring aus Metallplatten mit Lampen
      const ring = (o, i, fill, extra) => svg.appendChild(s('path', { d: 'M' + -o + ' ' + -o + 'H' + (W + o) + 'V' + (H + o) + 'H' + -o + 'ZM' + i + ' ' + i + 'V' + (H - i) + 'H' + (W - i) + 'V' + i + 'Z', 'fill-rule': 'evenodd', 'stroke-linejoin': 'round', fill, ...extra }));
      ring(0.2, 1.2, '#05070c', { stroke: '#05070c', 'stroke-width': 0.5, opacity: 0.6 });
      ring(0.2, 1.2, Kit.lin(svg, ['#e8eef4', '#7f8c9a', '#aeb9c4', '#4a5560'], 0.5, 1), { stroke: '#dfe6ee', 'stroke-width': 0.36 });
      ring(0.24, 1.24, Kit.tex(svg, 'metalblue', 5, 'rgba(150,170,195,.25)'), { stroke: '#1c2733', 'stroke-width': 0.05 });
      [[-0.18, -0.18], [W + 0.18, -0.18], [-0.18, H + 0.18], [W + 0.18, H + 0.18]].forEach(([x, y], i) => svg.appendChild(s('circle', { cx: x, cy: y, r: 0.13, fill: Kit.rad(svg, ['#ffffff', ['#ff5a5a', '#4ab0ff', '#4ae06a', '#ffd23c'][i], '#111111']) })));
      track.forEach(([x, y], i) => {
        const hex = (r) => [0, 1, 2, 3, 4, 5].map((k) => (x + 0.5 + Math.cos(k * Math.PI / 3) * r).toFixed(3) + ',' + (y + 0.5 + Math.sin(k * Math.PI / 3) * r).toFixed(3)).join(' ');
        const lamp = i === 0 ? '#ffd23c' : ev[i] ? SP_EVENTS[ev[i]].col : '#8fd0ff';
        svg.appendChild(s('polygon', { points: hex(0.52), fill: '#1a222c' }));
        svg.appendChild(s('polygon', { points: hex(0.47), fill: lamp }));
        svg.appendChild(s('polygon', { points: hex(0.4), class: 'sp-cell' + (i === 0 ? ' start' : ''), fill: ev[i] ? Kit.rad(svg, [Art.lighter(lamp, 0.75), Art.lighter(lamp, 0.35)], 0.5, 0.4, 0.7) : Kit.lin(svg, ['#ffffff', '#c3d0dc']) }));
        if (ev[i]) svg.appendChild(Kit.sym(SP_EVENTS[ev[i]].bild, x + 0.5, y + 0.5, 0.58));
        else if (i % 6 === 0 && i) svg.appendChild(s('text', { x: x + 0.5, y: y + 0.62, class: 'sp-num', text: String(i) }));
      });
      svg.appendChild(s('circle', { cx: W / 2, cy: H / 2, r: 2.3, fill: Kit.rad(svg, [['rgba(120,190,255,.45)', 0], ['rgba(120,190,255,0)', 1]], 0.5, 0.5, 0.5) }));
      svg.appendChild(Kit.sym('satellit', W / 2, H / 2 - 0.2, 2.6));
      svg.appendChild(s('text', { x: W / 2, y: H / 2 + 1.8, class: 'sp-label', text: 'Station' }));
      const layer = s('g');
      svg.appendChild(layer);
      ctx.center.appendChild(svg);
      ctx.tap(svg, (e) => {
        const g = e.target.closest('[data-piece]');
        if (!g || busy || phase !== 'move' || ctx.players[turn].cpu) return;
        const [pi, k] = g.dataset.piece.split(':').map(Number);
        if (pi === turn) move(k);
      });
      const ui = ctx.players.map((p, pi) => {
        const box = el('div.rc-vals');
        const roll = el('button.bar-btn.go', { text: 'Würfeln' });
        ctx.bars[pi].controls.append(box, roll);
        ctx.tap(roll, () => { if (!p.cpu && !busy && turn === pi && phase === 'roll') doRoll(); });
        return { box, roll };
      });
      const canMove = (pi, k) => pos[pi][k] < T;
      const flights = []; // Raketen, die nach dem Zeichnen noch fliegen: { pi, k, from }
      const xy = (pi, k, pr) => (pr >= T ? [W / 2 - 1.2 + pi * 0.8, H / 2 - 1.5 + k * 0.5] : [track[pr][0] + 0.5, track[pr][1] + 0.5]);

      function render() {
        layer.replaceChildren();
        const stacks = {}, crowd = {};
        pos.forEach((l) => l.forEach((pr) => { crowd[pr] = (crowd[pr] || 0) + 1; }));
        ctx.players.forEach((p, pi) => pos[pi].forEach((pr, k) => {
          let x, y;
          if (pr >= T) { x = W / 2 - 1.2 + pi * 0.8; y = H / 2 - 1.5 + k * 0.5; }
          else { [x, y] = track[pr]; x += 0.5; y += 0.5; }
          // mehrere Raketen auf einem Feld stehen kleiner im Kreis
          const idx = stacks[pr] = (stacks[pr] || 0) + 1, all = pr >= T ? 1 : crowd[pr], ang = (idx - 1) * 2 * Math.PI / all - Math.PI / 2;
          const ring = all < 2 ? 0 : 0.2 + Math.min(0.16, all * 0.03), size = all < 2 ? 1 : Math.max(0.5, 0.86 - all * 0.07);
          const ox = Math.cos(ang) * ring, oy = Math.sin(ang) * ring;
          const mov = phase === 'move' && pi === turn && canMove(pi, k) && !p.cpu;
          layer.appendChild(s('g', { class: 'sp-rocket' + (mov ? ' movable' : ''), 'data-piece': pi + ':' + k, transform: 'translate(' + (x + ox) + ' ' + (y + oy) + ')' },
            s('g', { transform: 'scale(' + size + ')' },
              s('circle', { r: 0.45, class: 'rc-hit' }),
              Kit.rocket(svg, 0.36, p.color, 'sp-body'),
              s('text', { y: 0.1, class: 'sp-k', text: String(k + 1) }))));
        }));
        flights.splice(0).forEach(({ pi, k, from }) => {
          const to = pos[pi][k], st = to >= from ? 1 : -1, pts = [];
          if (Math.abs(to - from) > 12) pts.push(xy(pi, k, from), xy(pi, k, to)); else for (let q = from; q !== to + st; q += st) pts.push(xy(pi, k, q));
          Brett.walk(layer.querySelector('[data-piece="' + pi + ':' + k + '"]'), pts, { ms: pts.length > 2 ? 110 : 480, hop: pts.length > 2 ? 0.12 : 0.9 });
        });
        ctx.setActive(turn);
        ctx.players.forEach((p, pi) => {
          ctx.setScore(pi, pos[pi].filter((x) => x >= T).length + '/2');
          ui[pi].box.replaceChildren(...(pi === turn && die ? [Dice.dieEl(die, { rolling: fresh })] : []));
          ui[pi].roll.hidden = !(pi === turn && phase === 'roll' && !p.cpu);
          ctx.setStatus(pi, pi === turn ? (p.cpu ? 'ist dran…' : phase === 'roll' ? 'Würfeln!' : 'Rakete antippen') : skip[pi] ? 'setzt aus' : '');
        });
        fresh = false;
      }
      function doRoll() {
        die = Dice.roll(ctx.rng); fresh = true; ctx.sound('drop');
        phase = 'move';
        const movable = [0, 1].filter((k) => canMove(turn, k));
        if (movable.length === 1 || (movable.length === 2 && pos[turn][0] === pos[turn][1])) { render(); busy = true; ctx.after(450, () => { busy = false; move(movable[0]); }); return; }
        render();
        if (ctx.players[turn].cpu) { busy = true; ctx.after(600, () => { busy = false; move(cpuPick()); }); }
      }
      function cpuPick() {
        let best = 0, bv = -Infinity;
        [0, 1].forEach((k) => {
          if (!canMove(turn, k)) return;
          const t = pos[turn][k] + die;
          let v = t >= T ? 50 : 0;
          const e = t < T ? ev[t] : null;
          if (e === 'boost' || e === 'again' || e === 'worm') v += 12;
          if (e === 'hole') v -= 14; if (e === 'meteor') v -= 8;
          if (t < T) ctx.players.forEach((_, o) => { if (o !== turn) pos[o].forEach((op) => { if (op === t) v += 10; }); });
          v -= pos[turn][k] * 0.1;
          v += ctx.rng() * 2;
          if (v > bv) { bv = v; best = k; }
        });
        return best;
      }
      function bump(at) {
        ctx.players.forEach((_, o) => { if (o === turn) return; pos[o].forEach((op, k) => { if (op === at && at > 0) { flights.push({ pi: o, k, from: op }); ctx.fx.burst(layer.querySelector('[data-piece="' + o + ':' + k + '"]') || svg, { n: 20, colors: [ctx.players[o].color, '#ffb01c', '#fff'], speed: 320, size: 7, glow: 50 }); pos[o][k] = Math.max(0, op - 5); ctx.toast(ctx.players[o].name + ' wird zurückgeschoben', 1100); ctx.sound('boom'); } }); });
      }
      function move(k) {
        if (!canMove(turn, k)) { ctx.sound('bad'); return; }
        phase = 'anim';
        const t0 = pos[turn][k];
        let t = Math.min(T, t0 + die);
        flights.push({ pi: turn, k, from: t0 });
        pos[turn][k] = t;
        ctx.sound('tap');
        let again = false;
        const resolve = () => {
          if (t < T && ev[t]) {
            const e = ev[t];
            ctx.toast(SP_EVENTS[e].text, 1200, SP_EVENTS[e].bild);
            const land = t;
            ctx.fx.burst(layer.querySelector('[data-piece="' + turn + ':' + k + '"]') || svg, { n: 16, kind: 'star', colors: [SP_EVENTS[e].col, '#fff'], speed: 260, size: 7 });
            if (e === 'boost') t = Math.min(T, t + 3);
            if (e === 'hole') t = Math.max(0, t - 4);
            if (e === 'worm') { let j = t + 1; while (j < T && ev[j] !== 'worm') j++; t = j < T ? j : t; }
            if (e === 'meteor') skip[turn] = 1;
            if (e === 'again') again = true;
            if (t !== land) flights.push({ pi: turn, k, from: land });
            pos[turn][k] = t;
            ctx.sound(e === 'hole' || e === 'meteor' ? 'bad' : 'good');
          }
          if (t < T) bump(t);
          render();
          if (pos[turn].every((x) => x >= T)) { phase = 'over'; ctx.setActive(null); ctx.finish({ winners: [turn], scores: ctx.players.map((_, i) => pos[i].reduce((a, x) => a + x, 0)), unit: 'Felder' }); return; }
          busy = true;
          ctx.after(ev[pos[turn][k]] && pos[turn][k] < T ? 700 : 450, () => { busy = false; next(again); });
        };
        render();
        busy = true;
        ctx.after(Math.min(900, 150 + (t - t0) * 110), () => { busy = false; resolve(); });
      }
      function next(again) {
        if (!again) {
          for (let k = 0; k < n; k++) {
            turn = (turn + 1) % n;
            if (pos[turn].every((x) => x >= T)) continue;
            if (skip[turn]) { skip[turn] = 0; ctx.toast(ctx.players[turn].name + ' setzt aus', 900); continue; }
            break;
          }
        }
        die = 0; phase = 'roll'; render();
        if (ctx.players[turn].cpu) { busy = true; ctx.after(600, () => { busy = false; doRoll(); }); }
      }
      render();
      if (ctx.players[turn].cpu) { busy = true; ctx.after(700, () => { busy = false; doRoll(); }); }
    },
  });

  /* ======================================================= Burgsturm */
  function siegeGraph() {
    const N = 13, C = 6;
    const nodes = new Map();
    const key = (x, y) => x + ',' + y;
    const add = (x, y) => { const k = key(x, y); if (!nodes.has(k)) nodes.set(k, { x, y, adj: new Set() }); return k; };
    const line = (x1, y1, x2, y2) => {
      const dx = Math.sign(x2 - x1), dy = Math.sign(y2 - y1);
      let x = x1, y = y1, prev = add(x, y);
      while (x !== x2 || y !== y2) { x += dx; y += dy; const k = add(x, y); nodes.get(prev).adj.add(k); nodes.get(k).adj.add(prev); prev = k; }
    };
    const rot = ([x, y]) => [N - 1 - y, x];
    const sq = (d) => { const a = C - d, b = C + d; line(a, a, b, a); line(b, a, b, b); line(b, b, a, b); line(a, b, a, a); };
    sq(6); sq(4); sq(2);
    let segs = [[[3, 12], [3, 10]], [[9, 12], [9, 10]], [[6, 10], [6, 8]], [[6, 8], [6, 6]]];
    for (let r = 0; r < 4; r++) { segs.forEach(([a, b]) => line(a[0], a[1], b[0], b[1])); segs = segs.map(([a, b]) => [rot(a), rot(b)]); }
    const castle = key(C, C);
    const entries = [key(6, 12), key(0, 6), key(6, 0), key(12, 6)];
    let bars = [[6, 7], [6, 9], [3, 11]];
    const barriers = new Set();
    for (let r = 0; r < 4; r++) { bars.forEach(([x, y]) => barriers.add(key(x, y))); bars = bars.map(rot); }
    // Ring außen ist Sperrzone für Blocker
    const outer = new Set([...nodes.keys()].filter((k) => { const { x, y } = nodes.get(k); return x === 0 || y === 0 || x === 12 || y === 12; }));
    return { nodes, castle, entries, barriers, outer, key, N };
  }

  Table.register({
    id: 'burgsturm', name: 'Burgsturm', category: 'Brett', accent: '#c7764a',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 4, cpu: true, layout: 'board',
    icon: svgBox('#3b2a1e', '<rect x="16" y="16" width="68" height="68" fill="none" stroke="#e8cf9e" stroke-width="4"/><rect x="30" y="30" width="40" height="40" fill="none" stroke="#e8cf9e" stroke-width="4"/><line x1="50" y1="70" x2="50" y2="84" stroke="#e8cf9e" stroke-width="4"/>' +
      '<text x="50" y="58" font-size="22" text-anchor="middle">🏰</text><rect x="44" y="72" width="12" height="9" rx="2" fill="#fbfaf6"/><circle cx="16" cy="50" r="6" fill="#3da5ff"/><circle cx="50" cy="16" r="6" fill="#35d07f"/>'),
    description: 'Stürme mit deinen Rittern die Burg in der Mitte. Wer auf einem Blocker landet, darf ihn neu setzen.',
    rules: [
      'Würfle und ziehe eine Figur genau so viele Felder weit, ohne ein Feld doppelt zu betreten. Aus dem Lager zählt das Eingangsfeld als erster Schritt.',
      'Weiße Blocker kann man nicht überspringen. Landest du genau auf einem, nimmst du ihn und setzt ihn auf ein freies Feld innerhalb des äußeren Rings.',
      'Landest du auf einer gegnerischen Figur, muss sie zurück ins Lager. Andere Figuren darfst du überspringen.',
      'Wer zuerst mit einer Figur genau in die Burg zieht, gewinnt.',
    ],
    siegeGraph,
    start(ctx) {
      const G = siegeGraph();
      const n = ctx.players.length;
      const seat = ctx.players.map((_, pi) => seatOf(ctx, pi));
      const PIECES = 3;
      const pieces = ctx.players.map(() => Array(PIECES).fill(null)); // null = Lager
      const barriers = new Set(G.barriers);
      let turn = ctx.starter(), die = 0, phase = 'roll', sel = -1, options = [], busy = false, fresh = false, lastTo = null;

      const occupant = (k) => { for (let pi = 0; pi < n; pi++) for (let j = 0; j < PIECES; j++) if (pieces[pi][j] === k) return { pi, j }; return null; };
      function reach(pi, j, d) {
        const out = new Set();
        const startK = pieces[pi][j];
        const go = (k, left, seen) => {
          if (left === 0) { const o = occupant(k); if (!(o && o.pi === pi)) out.add(k); return; }
          if (barriers.has(k)) return;
          if (k === G.castle) return;
          for (const nb of G.nodes.get(k).adj) { if (seen.has(nb)) continue; seen.add(nb); go(nb, left - 1, seen); seen.delete(nb); }
        };
        if (startK == null) { const e = G.entries[seat[pi]]; const s0 = new Set([e]); if (d === 1) { const o = occupant(e); if (!(o && o.pi === pi)) out.add(e); } else if (!barriers.has(e)) go(e, d - 1, s0); }
        else go(startK, d, new Set([startK]));
        return [...out];
      }
      /** Ein Weg mit genau d Schritten zum Feld k, als Punkte zum Laufen. */
      function way(pi, j, d, to) {
        let found = null;
        const go = (k, left, list) => {
          if (found) return;
          if (left === 0) { if (k === to) found = list; return; }
          if (barriers.has(k) || k === G.castle) return;
          for (const nb of G.nodes.get(k).adj) if (!list.includes(nb)) go(nb, left - 1, list.concat(nb));
        };
        const from = pieces[pi][j];
        if (from == null) { const e = G.entries[seat[pi]]; go(e, d - 1, [e]); } else go(from, d, [from]);
        const pts = (found || [to]).map((k) => [G.nodes.get(k).x, G.nodes.get(k).y]);
        if (from == null) pts.unshift(yardPos(seat[pi], j));
        return pts;
      }
      const runs = []; // Figuren, die nach dem Zeichnen noch laufen
      // Entfernung zur Burg (Blocker kosten extra)
      function dist(k) {
        const D = new Map([[G.castle, 0]]);
        const q = [G.castle];
        while (q.length) { const c = q.shift(); for (const nb of G.nodes.get(c).adj) if (!D.has(nb)) { D.set(nb, D.get(c) + 1 + (barriers.has(nb) ? 2 : 0)); q.push(nb); } }
        return D.get(k);
      }

      const pad = 0.8;
      const svg = Brett.svg((-pad) + ' ' + (-pad) + ' ' + (G.N - 1 + 2 * pad) + ' ' + (G.N - 1 + 2 * pad), 'sg-board');
      [['sg-path edge', null], ['sg-path', Kit.tex(svg, 'dirt', 7, 'rgba(255,214,150,.3)')]].forEach(([cls, stroke]) => {
        for (const [k, nd] of G.nodes) for (const nb of nd.adj) if (k < nb) { const m = G.nodes.get(nb); svg.appendChild(s('line', { x1: nd.x, y1: nd.y, x2: m.x + 0.001, y2: m.y + 0.001, class: cls, stroke })); }
      });
      const cellG = new Map();
      for (const [k, nd] of G.nodes) {
        const ent = G.entries.indexOf(k);
        const g = s('g', { class: 'sg-node' + (k === G.castle ? ' castle' : ''), 'data-k': k, transform: 'translate(' + nd.x + ' ' + nd.y + ')' },
          s('circle', { r: 0.46, class: 'sg-hit' }),
          s('circle', { r: 0.42, cx: 0.03, cy: 0.06, fill: 'rgba(0,0,0,.45)' }), s('circle', { r: 0.4, fill: Kit.tex(svg, 'rock', 3, 'rgba(230,226,214,.4)'), class: 'sg-ring' }),
          s('circle', { r: k === G.castle ? 0.5 : 0.27, class: 'sg-dot', fill: ent >= 0 ? SEAT_TINT[ent] : Kit.rad(svg, ['#f2ead2', '#cdbf9a'], 0.5, 0.6, 0.6) }));
        svg.appendChild(g); cellG.set(k, g);
      }
      // Lager
      const yardPos = (sIdx, j) => { const o = (j - 1) * 0.95; return [[3.4 + o, 13.05], [-1.05, 3.4 + o], [8.6 + o, -1.05], [13.05, 8.6 + o]][sIdx]; };
      const cs = G.nodes.get(G.castle);
      svg.appendChild(Kit.sym('burg', cs.x, cs.y - 0.35, 2.1, 'sg-castle'));
      const layer = s('g');
      svg.appendChild(layer);
      ctx.center.appendChild(svg);
      svg.setAttribute('viewBox', '-1.9 -1.9 ' + (G.N + 2.8) + ' ' + (G.N + 2.8));

      ctx.tap(svg, (e) => {
        if (busy || ctx.players[turn].cpu) return;
        const pc = e.target.closest('[data-piece]');
        const nd = e.target.closest('[data-k]');
        if (phase === 'move') {
          if (pc) { const [pi, j] = pc.dataset.piece.split(':').map(Number); if (pi === turn && options[j] && options[j].length) { sel = j; ctx.sound('tap'); render(); return; } }
          if (nd && sel >= 0 && options[sel].includes(nd.dataset.k)) { moveTo(sel, nd.dataset.k); return; }
          if (pc) { const o = pc.dataset.k; if (o && sel >= 0 && options[sel].includes(o)) { moveTo(sel, o); return; } }
          ctx.sound('bad');
        } else if (phase === 'place') {
          const k = nd ? nd.dataset.k : pc && pc.dataset.k;
          if (k && canPlace(k)) placeBarrier(k); else ctx.sound('bad');
        }
      });
      const canPlace = (k) => !G.outer.has(k) && k !== G.castle && !barriers.has(k) && !occupant(k);

      const ui = ctx.players.map((p, pi) => {
        const box = el('div.rc-vals');
        const roll = el('button.bar-btn.go', { text: 'Würfeln' });
        ctx.bars[pi].controls.append(box, roll);
        ctx.tap(roll, () => { if (!p.cpu && !busy && turn === pi && phase === 'roll') doRoll(); });
        return { box, roll };
      });

      function render() {
        layer.replaceChildren();
        const tg = new Set(phase === 'move' && sel >= 0 ? options[sel] : []);
        const placeMode = phase === 'place' && !ctx.players[turn].cpu;
        for (const [k, g] of cellG) {
          g.classList.toggle('tgt', tg.has(k));
          g.classList.toggle('place', placeMode && canPlace(k));
          g.classList.toggle('last', k === lastTo);
        }
        for (const k of barriers) { const nd = G.nodes.get(k); layer.appendChild(s('g', { class: 'sg-barrier' + (tg.has(k) ? ' tgt' : ''), transform: 'translate(' + nd.x + ' ' + nd.y + ')' }, s('rect', { x: -0.33, y: -0.28, width: 0.76, height: 0.76, rx: 0.08, fill: 'rgba(0,0,0,.45)' }), s('rect', { x: -0.36, y: -0.36, width: 0.72, height: 0.72, rx: 0.08, fill: Kit.tex(svg, 'rock', 2.4, 'rgba(255,255,255,.55)'), class: 'sg-block' }), s('path', { d: 'M-0.32 0.3V-0.32H0.32', class: 'sg-bev' }))); }
        ctx.players.forEach((p, pi) => pieces[pi].forEach((k, j) => {
          const [x, y] = k == null ? yardPos(seat[pi], j) : [G.nodes.get(k).x, G.nodes.get(k).y];
          const mov = phase === 'move' && pi === turn && !p.cpu && options[j] && options[j].length;
          layer.appendChild(s('g', { class: 'sg-knight' + (mov ? ' movable' : '') + (pi === turn && j === sel ? ' sel' : ''), 'data-piece': pi + ':' + j, 'data-k': k || null, transform: 'translate(' + x + ' ' + y + ')' },
            s('circle', { r: 0.48, class: 'rc-hit' }),
            Kit.shield(svg, 0.42, p.color, 'rc-body')));
        }));
        runs.splice(0).forEach((q) => Brett.walk(layer.querySelector('[data-piece="' + q.piece + '"]'), q.pts, { ms: q.ms || 120 }));
        ctx.setActive(turn);
        ctx.players.forEach((p, pi) => {
          const best = Math.min(...pieces[pi].map((k) => (k == null ? 99 : dist(k))));
          ctx.setScore(pi, best >= 99 ? '–' : best + ' Schritte');
          ui[pi].box.replaceChildren(...(pi === turn && die ? [Dice.dieEl(die, { rolling: fresh })] : []));
          ui[pi].roll.hidden = !(pi === turn && phase === 'roll' && !p.cpu);
          let msg = '';
          if (pi === turn) msg = p.cpu ? 'ist dran…' : phase === 'roll' ? 'Würfeln!' : phase === 'place' ? 'Blocker neu setzen' : sel >= 0 ? 'Zielfeld antippen' : 'Figur wählen';
          ctx.setStatus(pi, msg);
        });
        fresh = false;
      }
      function doRoll() {
        die = Dice.roll(ctx.rng); fresh = true; ctx.sound('drop');
        options = pieces[turn].map((_, j) => reach(turn, j, die));
        // Figuren im Lager sind gleich: nur eine davon anbieten
        let yardSeen = false;
        pieces[turn].forEach((k, j) => { if (k == null) { if (yardSeen) options[j] = []; yardSeen = true; } });
        sel = -1;
        if (!options.some((o) => o.length)) {
          phase = 'roll'; render();
          ctx.toast(ctx.players[turn].name + ': kein Zug möglich', 1100);
          busy = true; ctx.after(1100, () => { busy = false; next(); });
          return;
        }
        phase = 'move';
        const movable = options.map((o, j) => (o.length ? j : -1)).filter((j) => j >= 0);
        if (movable.length === 1) sel = movable[0];
        render();
        if (ctx.players[turn].cpu) cpuMove();
      }
      function moveTo(j, k) {
        const victim = occupant(k), pts = way(turn, j, die, k), T0 = Math.min(1400, 120 * pts.length), node = cellG.get(k);
        runs.push({ piece: turn + ':' + j, pts });
        pieces[turn][j] = k;
        lastTo = k;
        if (victim && victim.pi !== turn) { const spot = [G.nodes.get(k).x, G.nodes.get(k).y]; ctx.after(T0, () => { ctx.fx.burst(node, { n: 26, kind: 'shard', colors: [ctx.players[victim.pi].color, '#fff', '#ffe14a'], speed: 340, size: 8, glow: 50 }); ctx.fx.shake(svg); }); pieces[victim.pi][victim.j] = null; runs.push({ piece: victim.pi + ':' + victim.j, pts: [spot, spot, spot, yardPos(seat[victim.pi], victim.j)], ms: Math.max(200, T0 / 2) }); ctx.toast(ctx.players[turn].name + ' wirft ' + ctx.players[victim.pi].name + ' raus', 1200); ctx.sound('boom'); }
        else ctx.sound('tap');
        if (k === G.castle) { phase = 'over'; busy = true; render(); ctx.setActive(null); const w = turn; ctx.after(T0, () => { ctx.sound('boom'); ctx.fx.burst(node, { n: 60, kind: 'star', colors: [ctx.players[w].color, '#ffe14a', '#fff'], speed: 520, size: 11, life: 1.1, glow: 110 }); ctx.fx.shake(svg, true); }); ctx.after(T0 + 700, () => ctx.finish({ winners: [turn], note: ctx.players[turn].name + ' hat die Burg erobert.' })); return; }
        if (barriers.has(k)) {
          ctx.after(T0, () => ctx.fx.burst(node, { n: 16, colors: ['#ffffff', '#c8c4b8', '#8a8478'], speed: 240, size: 8 }));
          barriers.delete(k);
          phase = 'place'; sel = -1; ctx.sound('good');
          render();
          if (ctx.players[turn].cpu) { busy = true; ctx.after(T0 + 350, () => { busy = false; placeBarrier(cpuBarrier()); }); }
          return;
        }
        busy = true; render();
        ctx.after(T0 + 150, () => { busy = false; next(); });
      }
      function placeBarrier(k) {
        barriers.add(k); ctx.sound('drop'); lastTo = k;
        ctx.fx.burst(cellG.get(k), { n: 10, colors: ['#ffffff', '#c8c4b8'], speed: 160, size: 6 });
        busy = true; phase = 'wait'; render();
        ctx.after(400, () => { busy = false; next(); });
      }
      function next() {
        turn = (turn + 1) % n; die = 0; phase = 'roll'; sel = -1; options = [];
        render();
        if (ctx.players[turn].cpu) { busy = true; ctx.after(650, () => { busy = false; doRoll(); }); }
      }
      function cpuMove() {
        let best = null, bv = -Infinity;
        options.forEach((o, j) => o.forEach((k) => {
          let v = -dist(k) * 3;
          if (k === G.castle) v += 1000;
          const vic = occupant(k);
          if (vic && vic.pi !== turn) v += 12 + (30 - dist(k));
          if (barriers.has(k)) v += 4;
          if (pieces[turn][j] == null) v += 2;
          v += ctx.rng();
          if (v > bv) { bv = v; best = [j, k]; }
        }));
        sel = best[0]; render();
        busy = true;
        ctx.after(600, () => { busy = false; moveTo(best[0], best[1]); });
      }
      function cpuBarrier() {
        // Vor den gefährlichsten Gegner auf dessen Weg zur Burg legen
        let threat = null, td = Infinity;
        ctx.players.forEach((_, pi) => { if (pi === turn) return; pieces[pi].forEach((k) => { if (k != null) { const d = dist(k); if (d < td) { td = d; threat = k; } } }); });
        const cands = [...G.nodes.keys()].filter(canPlace);
        if (threat) {
          cands.sort((a, b) => (dist(a) - dist(b)));
          const onWay = cands.filter((k) => dist(k) < td);
          if (onWay.length) return onWay.sort((a, b) => Brett.manhattan([G.nodes.get(a).x, G.nodes.get(a).y], [G.nodes.get(threat).x, G.nodes.get(threat).y]) - Brett.manhattan([G.nodes.get(b).x, G.nodes.get(b).y], [G.nodes.get(threat).x, G.nodes.get(threat).y]))[0];
        }
        return cands[ctx.rng.int(cands.length)];
      }
      render();
      if (ctx.players[turn].cpu) { busy = true; ctx.after(700, () => { busy = false; doRoll(); }); }
    },
  });
})();
