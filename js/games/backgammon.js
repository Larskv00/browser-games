/* Backgammon mit Verdopplungswürfel. Spieler 0 (unten) zieht von Punkt 24 nach 1, Spieler 1 umgekehrt. */
(function () {
  'use strict';
  const { el } = U;
  const { s } = Brett;

  /* ---------- Regeln in der Sicht des Spielers p: Punkt q = 1..24, Heimfeld 1..6, 25 = Bar, 0 = ab ---------- */
  const own = (p, q) => (p === 0 ? q : 25 - q);
  const cnt = (st, p, q) => { const v = st.pts[own(p, q)]; return p === 0 ? Math.max(0, v) : Math.max(0, -v); };
  const oppCnt = (st, p, q) => cnt(st, 1 - p, 25 - q);
  const sign = (p) => (p === 0 ? 1 : -1);

  function initial() {
    const pts = Array(26).fill(0);
    // je Spieler: 2 auf 24, 5 auf 13, 3 auf 8, 5 auf 6 (eigene Sicht)
    [[24, 2], [13, 5], [8, 3], [6, 5]].forEach(([q, n]) => { pts[own(0, q)] += n; pts[own(1, q)] -= n; });
    return { pts, bar: [0, 0], off: [0, 0] };
  }
  const clone = (st) => ({ pts: st.pts.slice(), bar: st.bar.slice(), off: st.off.slice() });

  function allHome(st, p) {
    if (st.bar[p]) return false;
    for (let q = 7; q <= 24; q++) if (cnt(st, p, q)) return false;
    return true;
  }

  function steps(st, p, die) {
    const out = [];
    if (st.bar[p] > 0) {
      const t = 25 - die;
      if (oppCnt(st, p, t) < 2) out.push({ from: 25, to: t, die });
      return out;
    }
    const home = allHome(st, p);
    for (let q = 1; q <= 24; q++) {
      if (!cnt(st, p, q)) continue;
      const t = q - die;
      if (t >= 1) { if (oppCnt(st, p, t) < 2) out.push({ from: q, to: t, die }); continue; }
      if (!home) continue;
      if (t === 0) { out.push({ from: q, to: 0, die }); continue; }
      let higher = false;
      for (let k = q + 1; k <= 6; k++) if (cnt(st, p, k)) { higher = true; break; }
      if (!higher) out.push({ from: q, to: 0, die });
    }
    return out;
  }

  function applyStep(st, p, m) {
    const n = clone(st);
    if (m.from === 25) n.bar[p]--; else n.pts[own(p, m.from)] -= sign(p);
    if (m.to === 0) { n.off[p]++; return n; }
    const a = own(p, m.to);
    if (oppCnt(n, p, m.to) === 1) { n.pts[a] = 0; n.bar[1 - p]++; m.hit = true; }
    n.pts[a] += sign(p);
    return n;
  }

  const key = (st) => st.pts.join(',') + '|' + st.bar.join(',') + '|' + st.off.join(',');

  /** Alle vollständigen Zugfolgen (Ende-Zustände dedupliziert). */
  function sequences(st, p, dice) {
    const out = [];
    const seen = new Set();
    let maxLen = 0;
    (function dfs(cur, rest, path) {
      let any = false;
      const tried = new Set();
      for (let i = 0; i < rest.length; i++) {
        if (tried.has(rest[i])) continue;
        tried.add(rest[i]);
        const r2 = rest.slice(0, i).concat(rest.slice(i + 1));
        for (const m of steps(cur, p, rest[i])) {
          any = true;
          const mm = { from: m.from, to: m.to, die: m.die };
          const nst = applyStep(cur, p, mm);
          dfs(nst, r2, path.concat([mm]));
        }
      }
      if (!any) {
        if (path.length < maxLen) return;
        const k = key(cur) + '#' + path.length;
        if (seen.has(k)) return;
        seen.add(k);
        if (path.length > maxLen) { maxLen = path.length; out.length = 0; }
        out.push({ path, st: cur });
      }
    })(st, dice, []);
    let res = out.filter((x) => x.path.length === maxLen);
    if (maxLen === 1 && dice.length === 2 && dice[0] !== dice[1]) {
      const hi = Math.max(dice[0], dice[1]);
      if (res.some((x) => x.path[0].die === hi)) res = res.filter((x) => x.path[0].die === hi);
    }
    return { list: res, maxLen };
  }

  function firstSteps(st, p, dice) {
    const { list } = sequences(st, p, dice);
    const out = [];
    const seen = new Set();
    for (const x of list) {
      const m = x.path[0];
      if (!m) continue;
      const k = m.from + '>' + m.to + ':' + m.die;
      if (!seen.has(k)) { seen.add(k); out.push(m); }
    }
    return out;
  }

  const pip = (st, p) => { let v = st.bar[p] * 25; for (let q = 1; q <= 24; q++) v += cnt(st, p, q) * q; return v; };

  /* ---------- Computer ---------- */
  function evaluate(st, p) {
    const o = 1 - p;
    if (st.off[p] === 15) return 1e6;
    let v = (pip(st, o) - pip(st, p)) * 1.0 + st.off[p] * 4 + st.bar[o] * 7;
    const shooters = [];
    for (let q = 1; q <= 24; q++) if (oppCnt(st, p, q)) shooters.push(q);
    if (st.bar[o]) shooters.push(0);
    const contact = shooters.some((x) => x < 24) && pip(st, o) + pip(st, p) > 0 && !(allHome(st, p) && shooters.every((x) => x <= 6 - 0 && false));
    for (let q = 1; q <= 24; q++) {
      const c = cnt(st, p, q);
      if (c >= 2) v += q <= 6 ? 4 : q <= 9 ? 2.5 : 1.2;
      if (c === 1 && contact) {
        let threat = 0;
        for (const x of shooters) { const d = q - x; if (d >= 1 && d <= 6) threat += 3; else if (d > 6 && d <= 12) threat += 1; }
        if (threat) v -= Math.min(10, 2 + threat) * (0.6 + (25 - q) / 30);
      }
    }
    return v;
  }
  function cpuPlan(st, p, dice) {
    const { list } = sequences(st, p, dice);
    let best = -Infinity, pick = null;
    for (const x of list) {
      const v = evaluate(x.st, p);
      if (v > best) { best = v; pick = x.path; }
    }
    return pick || [];
  }
  function cpuWantsDouble(st, p) {
    const me = pip(st, p), op = pip(st, 1 - p);
    return me > 20 && (op - me) / me > 0.14;
  }
  function cpuAccepts(st, p) {
    const me = pip(st, p), op = pip(st, 1 - p);
    return (me - op) / Math.max(1, op) < 0.22;
  }

  /* ---------- Geometrie ---------- */
  const COLX = (col) => 1 + col * 2 + (col >= 6 ? 2 : 0) + 1;
  // tatsächlicher Punkt a (1..24) -> Spalte und oben/unten
  const place = (a) => (a >= 13 ? { col: a - 13, top: true } : { col: 12 - a, top: false });
  const BARX = 14, TRAYX = 29.6, W = 31.4, H = 24;

  const icon = (() => {
    let h = '<svg viewBox="0 0 100 100"><rect x="4" y="10" width="92" height="80" rx="10" fill="#6b3f22"/>';
    for (let i = 0; i < 6; i++) {
      const x = 10 + i * 14;
      h += '<polygon points="' + x + ',14 ' + (x + 12) + ',14 ' + (x + 6) + ',46" fill="' + (i % 2 ? '#e9d6b0' : '#a33a2c') + '"/>';
      h += '<polygon points="' + x + ',86 ' + (x + 12) + ',86 ' + (x + 6) + ',54" fill="' + (i % 2 ? '#a33a2c' : '#e9d6b0') + '"/>';
    }
    h += '<circle cx="16" cy="80" r="6" fill="#ff4f6d"/><circle cx="16" cy="68" r="6" fill="#ff4f6d"/><circle cx="72" cy="20" r="6" fill="#3da5ff"/><circle cx="72" cy="32" r="6" fill="#3da5ff"/>';
    h += '<rect x="42" y="40" width="18" height="18" rx="4" fill="#fbfaf6"/><text x="51" y="54" font-size="12" text-anchor="middle" font-weight="900" fill="#1b2033">2</text>';
    return h + '</svg>';
  })();

  Table.register({
    id: 'backgammon', name: 'Backgammon', category: 'Brett', accent: '#b5563f',
    minPlayers: 2, maxPlayers: 2, cpu: true, layout: 'board',
    icon,
    description: 'Der Klassiker mit Verdopplungswürfel: Bring alle 15 Steine nach Hause und würfle sie heraus.',
    rules: [
      'Würfle und ziehe deine Steine um die Augenzahlen weiter, unten zieht nach rechts ins Heimfeld unten rechts, oben umgekehrt. Ein Pasch zählt viermal.',
      'Tippe einen eigenen Stein an, dann einen grün markierten Punkt. Punkte mit 2 oder mehr gegnerischen Steinen sind gesperrt.',
      'Ein einzelner gegnerischer Stein wird geschlagen und muss von der Bar neu einsteigen. Solange du einen Stein auf der Bar hast, musst du ihn zuerst einsetzen.',
      'Sind alle deine Steine im Heimfeld, würfelst du sie heraus (Ablage rechts). Wer zuerst alle 15 draußen hat, gewinnt.',
      'Vor dem Würfeln darfst du verdoppeln. Der Gegner nimmt an (Einsatz ×2, der Würfel gehört dann ihm) oder gibt auf. Gammon zählt doppelt, Backgammon dreifach.',
    ],
    sequences, firstSteps, steps, applyStep, initial, cpuPlan,

    start(ctx) {
      let st = initial();
      let turn = ctx.starter();
      let phase = 'start'; // start | offer | move | confirm | wait
      let dice = [], rest = [], used = [], snapshot = null, sel = null, firsts = [];
      let cube = 1, cubeOwner = -1, busy = false;
      const lastMoved = new Set();

      const svg = Brett.svg('-0.4 -0.4 ' + (W + 0.8) + ' ' + (H + 0.8), 'bg-board');
      svg.appendChild(s('rect', { x: 0, y: 0, width: 28, height: H, rx: 0.6, class: 'bg-frame', fill: Kit.tex(svg, 'graindark', 14) }));
      svg.appendChild(s('rect', { x: 1, y: 1, width: 12, height: H - 2, class: 'bg-felt', fill: Kit.tex(svg, 'grain', 12, 'rgba(255,190,110,.34)') }));
      svg.appendChild(s('rect', { x: 15, y: 1, width: 12, height: H - 2, class: 'bg-felt', fill: Kit.tex(svg, 'grain', 12, 'rgba(255,190,110,.34)') }));
      svg.appendChild(s('rect', { x: 28.2, y: 0, width: 3.2, height: H, rx: 0.6, class: 'bg-frame', fill: Kit.tex(svg, 'graindark', 14) }));
      const tray = s('rect', { x: 28.5, y: 0.4, width: 2.6, height: H - 0.8, rx: 0.4, class: 'bg-tray', 'data-off': 1 });
      svg.appendChild(tray);
      const pointG = [];
      for (let a = 1; a <= 24; a++) {
        const { col, top } = place(a);
        const x = COLX(col);
        const tip = top ? 10.4 : H - 10.4;
        const base = top ? 1 : H - 1;
        const g = s('g', { class: 'bg-point', 'data-a': a });
        g.appendChild(s('rect', { x: x - 1, y: top ? 1 : H / 2, width: 2, height: H / 2 - 1, class: 'bg-hit' }));
        g.appendChild(s('polygon', { points: (x - 0.95) + ',' + base + ' ' + (x + 0.95) + ',' + base + ' ' + x + ',' + tip, class: 'bg-tri', fill: (col + (top ? 0 : 1)) % 2 ? Kit.lin(svg, ['#fffaf0', '#e2d3b4']) : Kit.lin(svg, ['#5a2f16', '#34180a']) }));
        g.appendChild(s('text', { x, y: top ? 0.72 : H - 0.22, class: 'bg-num', text: String(a) }));
        svg.appendChild(g);
        pointG[a] = g;
      }
      const barG = s('g', { class: 'bg-bar' }, s('rect', { x: 13, y: 0, width: 2, height: H, class: 'bg-barwood', fill: Kit.tex(svg, 'graindark', 14, 'rgba(255,170,80,.12)') }),
        ...[5.2, 8.1, H - 8.1, H - 5.2].map((y) => s('path', { d: 'M14 ' + (y - 0.9) + 'l0.62 0.9l-0.62 0.9l-0.62 -0.9Z', class: 'bg-inlay' })));
      svg.appendChild(barG);
      const layer = s('g', { class: 'bg-layer' });
      svg.appendChild(layer);
      ctx.center.appendChild(svg);

      ctx.tap(svg, (e) => {
        if (busy || ctx.players[turn].cpu || phase !== 'move') return;
        const t = e.target;
        if (t.closest('[data-off]')) { pickTarget(0); return; }
        if (t.closest('.bg-barhit')) { pickSource(25); return; }
        const g = t.closest('.bg-point');
        if (!g) return;
        const q = own(turn, +g.dataset.a);
        if (sel != null && firsts.some((m) => m.from === sel && m.to === q)) { pickTarget(q); return; }
        pickSource(q);
      });

      const ui = ctx.players.map((p, pi) => {
        const diceBox = el('div.bg-dice');
        const b = (text, cls) => el('button.bar-btn' + (cls || ''), { text });
        const roll = b('Würfeln', '.go'), dbl = b('Verdoppeln'), undo = b('↶'), done = b('Fertig', '.go'), take = b('Annehmen', '.go'), drop = b('Aufgeben');
        ctx.bars[pi].controls.append(diceBox, roll, dbl, undo, done, take, drop);
        const mine = () => !p.cpu && !busy;
        ctx.tap(roll, () => { if (mine() && turn === pi && phase === 'start') doRoll(); });
        ctx.tap(dbl, () => { if (mine() && turn === pi && phase === 'start' && canDouble(pi)) offerDouble(); });
        ctx.tap(undo, () => { if (mine() && turn === pi && (phase === 'move' || phase === 'confirm') && snapshot) undoTurn(); });
        ctx.tap(done, () => { if (mine() && turn === pi && phase === 'confirm') endTurn(); });
        ctx.tap(take, () => { if (mine() && turn !== pi && phase === 'offer') answer(true); });
        ctx.tap(drop, () => { if (mine() && turn !== pi && phase === 'offer') answer(false); });
        return { diceBox, roll, dbl, undo, done, take, drop };
      });

      const canDouble = (pi) => cube < 64 && (cubeOwner === -1 || cubeOwner === pi);

      function doRoll() {
        const a = Dice.roll(ctx.rng), b = Dice.roll(ctx.rng);
        dice = [a, b];
        rest = a === b ? [a, a, a, a] : [a, b];
        used = rest.map(() => false);
        snapshot = { st: clone(st), rest: rest.slice() };
        lastMoved.clear();
        ctx.sound('drop');
        phase = 'move';
        sel = null;
        refresh(true);
      }
      function refresh(fresh) {
        firsts = rest.length ? firstSteps(st, turn, rest) : [];
        if (!firsts.length) {
          if (st.off[turn] === 15) return;
          if (snapshot && key(snapshot.st) === key(st) && rest.length) ctx.toast(ctx.players[turn].name + ': kein Zug möglich', 1500);
          phase = ctx.players[turn].cpu ? 'wait' : 'confirm';
          render(fresh);
          if (ctx.players[turn].cpu || (snapshot && key(snapshot.st) === key(st))) {
            busy = true;
            ctx.after(1300, () => { busy = false; endTurn(); });
          }
          return;
        }
        // Nur ein möglicher Ausgangspunkt? Dann direkt auswählen.
        const froms = [...new Set(firsts.map((m) => m.from))];
        if (froms.length === 1) sel = froms[0];
        render(fresh);
        if (ctx.players[turn].cpu) cpuRun();
      }
      function pickSource(q) {
        if (!firsts.some((m) => m.from === q)) { ctx.sound('bad'); return; }
        sel = q; ctx.sound('tap'); render();
      }
      function pickTarget(q) {
        if (sel == null) { ctx.sound('bad'); return; }
        const opts = firsts.filter((m) => m.from === sel && m.to === q).sort((x, y) => x.die - y.die);
        if (!opts.length) { ctx.sound('bad'); return; }
        play(opts[0]);
      }
      /** Lage des obersten Steins von p auf Punkt q (eigene Sicht), 25 = Bar, 0 = Ablage. */
      function topPos(state, p, q) {
        if (q === 25) { const k = Math.max(0, state.bar[p] - 1); return [BARX, p === 0 ? 8.5 - k * 1.2 : H - 8.5 + k * 1.2]; }
        if (q === 0) { const k = Math.max(0, state.off[p] - 1); return [29.8, p === 0 ? H - 1 - k * 0.68 : 1 + k * 0.68]; }
        const a = own(p, q), n = Math.max(1, Math.abs(state.pts[a])), { col, top } = place(a), step = n > 5 ? 8.6 / (n - 1) : 1.86;
        return [COLX(col), top ? 1.95 + (n - 1) * step : H - 1.95 - (n - 1) * step];
      }
      let glide = []; // laufende Bewegungen, damit ein erneutes Zeichnen sie nicht abbricht
      function play(m) {
        const mm = { from: m.from, to: m.to, die: m.die };
        const before = st, who = turn;
        st = applyStep(st, turn, mm);
        const now = performance.now();
        glide = [{ key: who + ':' + m.to, a: topPos(before, who, m.from), b: topPos(st, who, m.to), t: now, d: 300 }];
        if (mm.hit) {
          const hitAt = topPos(before, 1 - who, 25 - m.to);
          glide.push({ key: (1 - who) + ':25', a: hitAt, b: topPos(st, 1 - who, 25), t: now + 180, d: 420 });
          ctx.after(200, () => ctx.fx.burst(pointG[own(who, m.to)], { n: 20, kind: 'shard', colors: [ctx.players[1 - who].color, '#ffffff'], speed: 300, size: 7 }));
        }
        const i = rest.indexOf(m.die);
        rest.splice(i, 1);
        lastMoved.add(m.to);
        ctx.sound(mm.hit ? 'boom' : 'tap');
        sel = null;
        if (st.off[turn] === 15) { render(); win(turn); return; }
        refresh();
      }
      function undoTurn() {
        st = clone(snapshot.st); rest = snapshot.rest.slice(); sel = null; lastMoved.clear();
        phase = 'move'; ctx.sound('tap');
        refresh();
      }
      function endTurn() {
        turn = 1 - turn;
        phase = 'start'; dice = []; rest = []; sel = null; snapshot = null; firsts = [];
        render();
        if (ctx.players[turn].cpu) cpuStart();
      }
      function offerDouble() {
        phase = 'offer'; ctx.sound('flap');
        ctx.toast(ctx.players[turn].name + ' verdoppelt auf ' + cube * 2, 1600);
        render();
        if (ctx.players[1 - turn].cpu) {
          busy = true;
          ctx.after(1200, () => { busy = false; answer(cpuAccepts(st, 1 - turn)); });
        }
      }
      function answer(ok) {
        if (!ok) {
          ctx.toast(ctx.players[1 - turn].name + ' gibt auf', 1600);
          end(turn, cube, 'Verdopplung abgelehnt');
          return;
        }
        cube *= 2; cubeOwner = 1 - turn; phase = 'start';
        ctx.sound('good');
        render();
        if (ctx.players[turn].cpu) { busy = true; ctx.after(700, () => { busy = false; doRoll(); }); }
      }
      function win(p) {
        const o = 1 - p;
        let mult = 1, note = '';
        if (st.off[o] === 0) {
          mult = 2; note = 'Gammon';
          let deep = st.bar[o] > 0;
          for (let q = 19; q <= 24; q++) if (cnt(st, o, q)) deep = true;
          if (deep) { mult = 3; note = 'Backgammon'; }
        }
        end(p, cube * mult, note);
      }
      function end(p, pts, note) {
        phase = 'over';
        ctx.setActive(null);
        render();
        const scores = [0, 0]; scores[p] = pts;
        ctx.finish({ winners: [p], scores, unit: 'Punkte', note: (note ? note + ', ' : '') + 'Würfel ' + cube });
      }

      function cpuStart() {
        busy = true;
        ctx.after(700, () => {
          busy = false;
          if (phase !== 'start') return;
          if (canDouble(turn) && cubeOwner !== -2 && cpuWantsDouble(st, turn) && cube < 8) offerDouble();
          else doRoll();
        });
      }
      let cpuQueue = null;
      function cpuRun() {
        if (busy) return;
        if (!cpuQueue || !cpuQueue.length) cpuQueue = cpuPlan(st, turn, rest);
        const m = cpuQueue.shift();
        if (!m) return;
        sel = m.from; render();
        busy = true;
        ctx.after(520, () => {
          busy = false;
          const ok = firsts.find((x) => x.from === m.from && x.to === m.to && x.die === m.die);
          if (!ok) { cpuQueue = null; play(firsts[0]); return; }
          if (!cpuQueue.length) cpuQueue = null;
          play(ok);
        });
      }

      /* ---------- Zeichnen ---------- */
      function checker(x, y, p, extra) {
        const c = ctx.players[p].color;
        return s('g', { class: 'bg-ch' + (extra || ''), transform: 'translate(' + x + ' ' + y + ')' },
          Kit.checker(svg, 0.92, c, 'bg-ch-body'));
      }
      function render(fresh) {
        layer.replaceChildren();
        const tops = {};
        const mineHuman = !ctx.players[turn].cpu && phase === 'move';
        const srcSet = new Set(mineHuman ? firsts.map((m) => m.from) : []);
        const tgtSet = new Set(sel != null && (mineHuman || ctx.players[turn].cpu) ? firsts.filter((m) => m.from === sel).map((m) => m.to) : []);
        for (let a = 1; a <= 24; a++) {
          const v = st.pts[a];
          const p = v > 0 ? 0 : 1;
          const n = Math.abs(v);
          const { col, top } = place(a);
          const x = COLX(col);
          const qTurn = own(turn, a);
          pointG[a].classList.toggle('src', srcSet.has(qTurn) && phase === 'move');
          pointG[a].classList.toggle('tgt', tgtSet.has(qTurn));
          pointG[a].classList.toggle('sel', sel === qTurn && phase === 'move');
          const step = n > 5 ? 8.6 / (n - 1) : 1.86;
          for (let k = 0; k < n; k++) {
            const y = top ? 1.95 + k * step : H - 1.95 - k * step;
            const isTop = k === n - 1;
            const node = layer.appendChild(checker(x, y, p, isTop && lastMoved.has(own(p, a)) && p === turn ? ' moved' : ''));
            if (isTop) tops[p + ':' + own(p, a)] = node;
          }
        }
        // Bar
        for (let p = 0; p < 2; p++) {
          for (let k = 0; k < st.bar[p]; k++) {
            const y = p === 0 ? 8.5 - k * 1.2 : H - 8.5 + k * 1.2;
            tops[p + ':25'] = layer.appendChild(checker(BARX, y, p));
          }
        }
        const barHit = s('rect', { x: 13, y: 0, width: 2, height: H, class: 'bg-barhit' + (srcSet.has(25) ? ' src' : '') + (sel === 25 && phase === 'move' ? ' sel' : '') });
        layer.appendChild(barHit);
        // Ablage
        for (let p = 0; p < 2; p++) {
          for (let k = 0; k < st.off[p]; k++) {
            const y = p === 0 ? H - 1 - k * 0.68 : 1 + k * 0.68;
            layer.appendChild(s('rect', { x: 28.85, y: y - 0.28, width: 1.9, height: 0.56, rx: 0.18, fill: Kit.lin(svg, [Art.lighter(ctx.players[p].color, 0.4), ctx.players[p].color, Art.darker(ctx.players[p].color, 0.4)]), class: 'bg-offch' }));
          }
        }
        tray.classList.toggle('tgt', tgtSet.has(0));
        const nowT = performance.now();
        if (!Fx.calm()) glide.filter((g) => nowT < g.t + g.d).forEach((g) => {
          const [x0, y0] = g.a, [x1, y1] = g.b, at = (x, y, k) => 'translate(' + x + 'px,' + y + 'px) scale(' + k + ')';
          let node = tops[g.key];
          if (!node && g.key.endsWith(':0')) { node = checker(x1, y1, +g.key[0]); layer.appendChild(node); node.animate([{ opacity: 1 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }], { duration: g.d, fill: 'forwards' }); }
          if (!node) return;
          layer.appendChild(node);
          const an = node.animate([{ transform: at(x0, y0, 1) }, { transform: at((x0 + x1) / 2, (y0 + y1) / 2, 1.22), offset: 0.5 }, { transform: at(x1, y1, 1) }], { duration: g.d, easing: 'ease-in-out', delay: Math.max(0, g.t - nowT), fill: 'backwards' });
          if (nowT > g.t) an.currentTime = nowT - g.t;
        });
        // Verdopplungswürfel
        const cy = cubeOwner === 0 ? H - 3 : cubeOwner === 1 ? 3 : H / 2;
        layer.appendChild(s('g', { class: 'bg-cube', transform: 'translate(' + BARX + ' ' + cy + ')' },
          s('rect', { x: -0.85, y: -0.85, width: 1.7, height: 1.7, rx: 0.3, fill: Kit.lin(svg, ['#ffffff', '#f3ead6', '#c8b896']) }),
          s('text', { y: 0.4, text: String(cube === 1 ? 64 : cube) })));
        // Würfel auf dem Brett (für alle sichtbar)
        if (dice.length) {
          const cx = turn === 0 ? 21 : 7;
          const show = dice[0] === dice[1] ? [dice[0], dice[0], dice[0], dice[0]] : dice;
          const remaining = rest.slice();
          show.forEach((d, i) => {
            const k = remaining.indexOf(d);
            const usedD = k < 0;
            if (k >= 0) remaining.splice(k, 1);
            const off = (i - (show.length - 1) / 2) * 2.1;
            layer.appendChild(s('g', { class: 'bg-die' + (usedD ? ' used' : '') + (fresh ? ' roll' : ''), transform: 'translate(' + (cx + off) + ' ' + H / 2 + ')' },
              Kit.die(svg, d, 1.8, ctx.players[turn].color)));
          });
        }
        ctx.setActive(phase === 'offer' ? 1 - turn : phase === 'over' ? null : turn);
        ctx.players.forEach((p, pi) => {
          const u = ui[pi];
          const me = pi === turn && !p.cpu;
          u.diceBox.replaceChildren(...(pi === turn && dice.length ? [Brett.diceRow(dice, { rolling: fresh })] : []));
          u.roll.hidden = !(me && phase === 'start');
          u.dbl.hidden = !(me && phase === 'start' && canDouble(pi));
          u.dbl.textContent = '×' + cube * 2;
          u.undo.hidden = !(me && (phase === 'move' || phase === 'confirm') && snapshot && key(snapshot.st) !== key(st));
          u.done.hidden = !(me && phase === 'confirm');
          u.take.hidden = u.drop.hidden = !(phase === 'offer' && pi !== turn && !p.cpu);
          ctx.setScore(pi, st.off[pi] + '/15');
          let msg = '';
          if (phase === 'offer') msg = pi === turn ? 'wartet auf Antwort' : p.cpu ? 'überlegt…' : 'Verdopplung annehmen?';
          else if (pi === turn && phase !== 'over') {
            if (p.cpu) msg = 'ist dran…';
            else if (phase === 'start') msg = 'Würfeln oder verdoppeln';
            else if (phase === 'move') msg = st.bar[pi] ? 'Erst von der Bar einsetzen' : sel != null ? 'Wohin?' : 'Wähle einen Stein';
            else if (phase === 'confirm') msg = 'Zug fertig?';
          }
          ctx.setStatus(pi, msg);
        });
      }
      render();
      if (ctx.players[turn].cpu) cpuStart();
    },
  });
})();
