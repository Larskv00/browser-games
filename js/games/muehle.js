/* Mühle: 9 Steine setzen, ziehen, springen. Drei in einer Reihe = Mühle, dann einen Stein schlagen. */
(function () {
  'use strict';
  const { el } = U;
  const { s } = Brett;

  const UV = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1]];
  const POS = [];
  for (let k = 0; k < 3; k++) for (let j = 0; j < 8; j++) POS.push([k + UV[j][0] * (3 - k), k + UV[j][1] * (3 - k)]);
  const ADJ = POS.map(() => []);
  const link = (a, b) => { ADJ[a].push(b); ADJ[b].push(a); };
  for (let k = 0; k < 3; k++) for (let j = 0; j < 8; j++) link(k * 8 + j, k * 8 + (j + 1) % 8);
  for (let j = 1; j < 8; j += 2) { link(j, 8 + j); link(8 + j, 16 + j); }
  const MILLS = [];
  for (let k = 0; k < 3; k++) for (let j = 0; j < 8; j += 2) MILLS.push([k * 8 + j, k * 8 + j + 1, k * 8 + (j + 2) % 8]);
  for (let j = 1; j < 8; j += 2) MILLS.push([j, 8 + j, 16 + j]);
  const MILLS_AT = POS.map((_, i) => MILLS.filter((m) => m.includes(i)));

  const inMill = (b, i) => b[i] >= 0 && MILLS_AT[i].some((m) => m.every((x) => b[x] === b[i]));
  const count = (b, p) => b.reduce((a, v) => a + (v === p ? 1 : 0), 0);

  function removable(b, p) {
    const opp = 1 - p;
    const all = b.map((v, i) => (v === opp ? i : -1)).filter((i) => i >= 0);
    const free = all.filter((i) => !inMill(b, i));
    return free.length ? free : all;
  }

  /** Alle Züge als {from, to, remove}; from = -1 beim Setzen. */
  function moves(st, p) {
    const b = st.b;
    const out = [];
    const base = [];
    if (st.hand[p] > 0) {
      b.forEach((v, i) => { if (v === -1) base.push({ from: -1, to: i }); });
    } else {
      const fly = count(b, p) === 3;
      b.forEach((v, i) => {
        if (v !== p) return;
        const targets = fly ? b.map((w, k) => (w === -1 ? k : -1)).filter((k) => k >= 0) : ADJ[i].filter((k) => b[k] === -1);
        targets.forEach((t) => base.push({ from: i, to: t }));
      });
    }
    for (const m of base) {
      const nb = b.slice();
      if (m.from >= 0) nb[m.from] = -1;
      nb[m.to] = p;
      if (inMill(nb, m.to)) removable(nb, p).forEach((r) => out.push({ from: m.from, to: m.to, remove: r }));
      else out.push({ from: m.from, to: m.to, remove: -1 });
    }
    return out;
  }

  function apply(st, p, m) {
    const b = st.b.slice();
    const hand = st.hand.slice();
    if (m.from >= 0) b[m.from] = -1; else hand[p]--;
    b[m.to] = p;
    if (m.remove >= 0) b[m.remove] = -1;
    return { b, hand };
  }

  /** Verloren, wenn weniger als 3 Steine (nach dem Setzen) oder kein Zug möglich. */
  function lost(st, p) {
    if (st.hand[p] === 0 && count(st.b, p) + st.hand[p] < 3) return true;
    return moves(st, p).length === 0;
  }

  /* --- Computer: Alpha-Beta mit einfacher Bewertung --- */
  function evaluate(st, me) {
    const opp = 1 - me;
    const pieces = (p) => count(st.b, p) + st.hand[p];
    let v = (pieces(me) - pieces(opp)) * 30;
    for (const m of MILLS) {
      let a = 0, o = 0, e = 0;
      for (const x of m) { if (st.b[x] === me) a++; else if (st.b[x] === opp) o++; else e++; }
      if (a === 3) v += 6; if (o === 3) v -= 6;
      if (a === 2 && e === 1) v += 4; if (o === 2 && e === 1) v -= 5;
    }
    if (st.hand[me] === 0 && st.hand[opp] === 0) {
      v += (moves(st, me).length - moves(st, opp).length) * 0.6;
    }
    return v;
  }
  function search(st, depth, alpha, beta, p, me) {
    if (lost(st, p)) return p === me ? -10000 - depth : 10000 + depth;
    if (depth === 0) return evaluate(st, me);
    const ms = moves(st, p);
    ms.sort((a, b) => (b.remove >= 0) - (a.remove >= 0));
    if (p === me) {
      let best = -Infinity;
      for (const m of ms) {
        best = Math.max(best, search(apply(st, p, m), depth - 1, alpha, beta, 1 - p, me));
        alpha = Math.max(alpha, best); if (alpha >= beta) break;
      }
      return best;
    }
    let best = Infinity;
    for (const m of ms) {
      best = Math.min(best, search(apply(st, p, m), depth - 1, alpha, beta, 1 - p, me));
      beta = Math.min(beta, best); if (alpha >= beta) break;
    }
    return best;
  }
  function cpuMove(st, me, rand) {
    const ms = moves(st, me);
    const depth = ms.length > 40 ? 2 : 3;
    let best = -Infinity, pick = [];
    for (const m of ms) {
      const v = search(apply(st, me, m), depth - 1, -Infinity, Infinity, 1 - me, me);
      if (v > best + 0.01) { best = v; pick = [m]; } else if (Math.abs(v - best) <= 0.01) pick.push(m);
    }
    return pick[Math.floor(rand() * pick.length)];
  }

  const icon = (() => {
    const p = (x, y) => (8 + x * 14) + ',' + (8 + y * 14);
    let h = '<svg viewBox="0 0 100 100"><rect x="2" y="2" width="96" height="96" rx="16" fill="#c9a26b33"/>';
    for (let k = 0; k < 3; k++) {
      const a = k, z = 6 - k;
      h += '<polygon points="' + [p(a, a), p(z, a), p(z, z), p(a, z)].join(' ') + '" fill="none" stroke="#e8cf9e" stroke-width="3"/>';
    }
    h += '<line x1="50" y1="8" x2="50" y2="36" stroke="#e8cf9e" stroke-width="3"/><line x1="50" y1="64" x2="50" y2="92" stroke="#e8cf9e" stroke-width="3"/>';
    h += '<line x1="8" y1="50" x2="36" y2="50" stroke="#e8cf9e" stroke-width="3"/><line x1="64" y1="50" x2="92" y2="50" stroke="#e8cf9e" stroke-width="3"/>';
    [[0, 0, '#ff4f6d'], [3, 0, '#ff4f6d'], [6, 0, '#ff4f6d'], [4, 4, '#3da5ff'], [3, 5, '#3da5ff'], [6, 3, '#3da5ff']].forEach(([x, y, c]) => {
      h += '<circle cx="' + (8 + x * 14) + '" cy="' + (8 + y * 14) + '" r="7" fill="' + c + '"/>';
    });
    return h + '</svg>';
  })();

  Table.register({
    id: 'muehle', name: 'Mühle', category: 'Brett', accent: '#c9a26b',
    minPlayers: 2, maxPlayers: 2, cpu: true, layout: 'board',
    icon,
    description: 'Setze und ziehe deine Steine, bilde Mühlen und schlage gegnerische Steine.',
    rules: [
      'Jeder hat 9 Steine. Zuerst setzt ihr abwechselnd je einen Stein auf einen freien Punkt.',
      'Danach zieht ihr einen eigenen Stein entlang einer Linie auf einen freien Nachbarpunkt. Wer nur noch 3 Steine hat, darf springen.',
      'Drei eigene Steine in einer Linie sind eine Mühle: Du schlägst einen gegnerischen Stein, der möglichst nicht in einer Mühle steht.',
      'Wer nur noch 2 Steine hat oder nicht mehr ziehen kann, verliert.',
    ],
    moves, apply, lost, cpuMove, MILLS, ADJ,

    start(ctx) {
      let st = { b: Array(24).fill(-1), hand: [9, 9] };
      let turn = ctx.starter();
      let sel = -1, pendingRemove = null, busy = false, plies = 0, last = null, slide = null;

      const svg = Brett.svg('-0.7 -0.7 7.4 7.4', 'mu-board');
      const plate = (d, fill) => svg.appendChild(s('rect', { x: -d, y: -d, width: 6 + 2 * d, height: 6 + 2 * d, rx: 0.3, fill }));
      plate(0.66, Kit.lin(svg, ['#f4f7fa', '#6b7682', '#c4ccd4', '#39424b'], 0.7, 1));
      plate(0.58, Kit.tex(svg, 'metallight', 5));
      [[-0.4, -0.4], [6.4, -0.4], [-0.4, 6.4], [6.4, 6.4]].forEach(([x, y]) => svg.appendChild(s('g', { transform: 'translate(' + x + ' ' + y + ')' }, s('circle', { r: 0.11, fill: Kit.rad(svg, ['#ffffff', '#7d8894', '#2e353c']) }), s('path', { d: 'M-0.06 -0.03L0.06 0.03', stroke: '#22282e', 'stroke-width': 0.03 }))));
      ['mu-line hi', 'mu-line'].forEach((cls) => { for (let k = 0; k < 3; k++) svg.appendChild(s('rect', { x: k, y: k, width: 6 - 2 * k, height: 6 - 2 * k, class: cls })); });
      svg.appendChild(Kit.sym('zahnrad', 3, 3, 1.5, 'mu-gear'));
      [[3, 0, 3, 2], [3, 4, 3, 6], [0, 3, 2, 3], [4, 3, 6, 3]].forEach(([x1, y1, x2, y2]) => ['mu-line hi', 'mu-line'].forEach((cls) => svg.appendChild(s('line', { x1, y1, x2, y2, class: cls }))));
      const spots = POS.map(([x, y], i) => {
        const g = s('g', { class: 'mu-spot', 'data-i': i, transform: 'translate(' + x + ' ' + y + ')' },
          s('circle', { r: 0.42, class: 'mu-hit' }), s('circle', { r: 0.19, class: 'mu-node' }), s('circle', { r: 0.12, class: 'mu-dot' }));
        svg.appendChild(g);
        return g;
      });
      ctx.center.appendChild(svg);
      ctx.tap(svg, (e) => {
        const g = e.target.closest('.mu-spot');
        if (!g || busy || ctx.players[turn].cpu) return;
        onSpot(+g.dataset.i);
      });

      const handUi = ctx.players.map((p, pi) => {
        const box = el('div.mu-hand');
        ctx.bars[pi].controls.appendChild(box);
        return box;
      });

      function onSpot(i) {
        if (pendingRemove) {
          const opts = moves(st, turn).filter((m) => m.from === pendingRemove.from && m.to === pendingRemove.to);
          const m = opts.find((x) => x.remove === i);
          if (!m) { ctx.sound('bad'); return; }
          commit(m);
          return;
        }
        const all = moves(st, turn);
        if (st.hand[turn] > 0) {
          const ms = all.filter((m) => m.to === i);
          if (!ms.length) { ctx.sound('bad'); return; }
          choose(ms);
          return;
        }
        if (st.b[i] === turn) { sel = i; ctx.sound('tap'); render(); return; }
        if (sel >= 0) {
          const ms = all.filter((m) => m.from === sel && m.to === i);
          if (ms.length) { choose(ms); return; }
        }
        ctx.sound('bad');
      }
      function choose(ms) {
        if (ms[0].remove < 0) { commit(ms[0]); return; }
        // Mühle: Stein vorläufig setzen, dann Opfer wählen lassen
        pendingRemove = { from: ms[0].from, to: ms[0].to };
        ctx.sound('good');
        slide = ms[0];
        render();
        ctx.fx.burst(spots[ms[0].to], { n: 16, kind: 'star', colors: ['#ffe14a', '#ffffff', ctx.players[turn].color], speed: 260, size: 7, glow: 60 });
      }
      function commit(m) {
        if (!pendingRemove) slide = m;
        if (m.remove >= 0) ctx.fx.burst(spots[m.remove], { n: 26, kind: 'shard', colors: [ctx.players[1 - turn].color, '#ffffff', '#5a5a66'], speed: 380, size: 9, glow: 70 });
        st = apply(st, turn, m);
        last = m;
        sel = -1; pendingRemove = null;
        plies++;
        ctx.sound(m.remove >= 0 ? 'boom' : 'drop');
        if (m.remove >= 0) ctx.toast('Mühle! ' + ctx.players[turn].name + ' schlägt einen Stein');
        turn = 1 - turn;
        if (lost(st, turn)) { render(); end(1 - turn); return; }
        if (plies >= 200) { render(); end(-1); return; }
        render();
        next();
      }
      function end(w) {
        ctx.setActive(null);
        const pieces = [0, 1].map((p) => count(st.b, p) + st.hand[p]);
        ctx.finish({ winners: w >= 0 ? [w] : [], scores: pieces, unit: 'Steine', note: w < 0 ? 'Unentschieden nach 200 Zügen' : '' });
      }
      function next() {
        if (!ctx.players[turn].cpu) return;
        busy = true;
        ctx.after(500, () => {
          const m = cpuMove(st, turn, ctx.rng);
          busy = false;
          if (m.remove >= 0) {
            pendingRemove = { from: m.from, to: m.to };
            slide = m;
            render();
            busy = true;
            ctx.after(550, () => { busy = false; commit(m); });
          } else commit(m);
        });
      }

      function render() {
        const view = st.b.slice();
        if (pendingRemove) { if (pendingRemove.from >= 0) view[pendingRemove.from] = -1; view[pendingRemove.to] = turn; }
        const all = ctx.players[turn].cpu ? [] : moves(st, turn);
        const targets = new Set();
        const removeSet = new Set();
        if (pendingRemove) all.filter((m) => m.from === pendingRemove.from && m.to === pendingRemove.to).forEach((m) => removeSet.add(m.remove));
        else if (st.hand[turn] > 0) all.forEach((m) => targets.add(m.to));
        else if (sel >= 0) all.filter((m) => m.from === sel).forEach((m) => targets.add(m.to));
        const movable = new Set(st.hand[turn] === 0 && !pendingRemove ? all.map((m) => m.from) : []);
        spots.forEach((g, i) => {
          const old = g.querySelector('.mu-stone');
          const v = view[i];
          if (old && (v < 0 || +old.dataset.p !== v)) old.remove();
          if (v >= 0 && !g.querySelector('.mu-stone')) {
            const stone = g.appendChild(s('g', { class: 'mu-stone', 'data-p': v }, Kit.enamel(svg, 0.38, ctx.players[v].color, 'mu-body')));
            // gezogener Stein gleitet an seinen Platz, neuer Stein fällt aufs Brett
            if (slide && slide.to === i && !Fx.calm()) {
              svg.appendChild(g);
              if (slide.from >= 0) { const [x0, y0] = POS[slide.from], [x1, y1] = POS[i], far = !ADJ[slide.from].includes(i); Brett.walk(stone, [[x0 - x1, y0 - y1], [0, 0]], { ms: far ? 420 : 260, hop: far ? 0.9 : 0 }); }
              else stone.animate([{ transform: 'scale(1.9)', opacity: 0 }, { transform: 'scale(.92)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: 260, easing: 'ease-in' });
            }
          }
          g.classList.toggle('target', targets.has(i));
          g.classList.toggle('sel', i === sel);
          g.classList.toggle('victim', removeSet.has(i));
          g.classList.toggle('movable', movable.has(i) && i !== sel);
          g.classList.toggle('last', !!last && (last.to === i));
          g.classList.toggle('mill', v >= 0 && inMill(view, i));
        });
        slide = null;
        ctx.setActive(turn);
        ctx.players.forEach((p, pi) => {
          const n = count(st.b, pi);
          handUi[pi].replaceChildren(...Array.from({ length: st.hand[pi] }, () => el('span.mu-chip', { style: { background: p.color } })));
          ctx.setScore(pi, (n + st.hand[pi]) + ' ●');
          let msg = '';
          if (pi === turn) {
            if (p.cpu) msg = 'denkt nach…';
            else if (pendingRemove) msg = 'Mühle! Schlage einen Stein';
            else if (st.hand[pi] > 0) msg = 'Setze einen Stein';
            else if (n === 3) msg = 'Springen erlaubt';
            else msg = sel >= 0 ? 'Wohin ziehen?' : 'Wähle einen Stein';
          }
          ctx.setStatus(pi, msg);
        });
      }
      render();
      next();
    },
  });
})();
