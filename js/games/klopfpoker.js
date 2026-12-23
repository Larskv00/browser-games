/*
 * Klopf-Poker: In der Mitte liegen 3 mal 5 offene Karten. Drei Reihen und zwei Zickzack-Linien bilden fünf Pokerblätter.
 * Wer mit einer Handkarte ein Blatt verbessert, dem gehört es, bis es ihm jemand abnimmt.
 */
(function () {
  'use strict';
  const { el } = U, C = Cards, P = Poker;
  const COLS = 5;
  const LINES = [
    { id: 'r0', name: 'obere Reihe', cells: [0, 1, 2, 3, 4] },
    { id: 'r1', name: 'mittlere Reihe', cells: [5, 6, 7, 8, 9] },
    { id: 'r2', name: 'untere Reihe', cells: [10, 11, 12, 13, 14] },
    { id: 'v', name: 'Linie nach unten', cells: [0, 6, 12, 8, 4] },
    { id: 'a', name: 'Linie nach oben', cells: [10, 6, 2, 8, 14] },
  ];
  const PRIZE = [50, 30, 20, 10, 5]; // Punkte nach Rang des Blatts
  const TURNS = { 2: 8, 3: 7, 4: 6 }, TURN_SEC = 45;

  const mini = (l) => '<svg viewBox="0 0 50 30">' + Array.from({ length: 15 }, (_, i) => '<rect x="' + (1 + (i % COLS) * 10) + '" y="' + (1 + Math.floor(i / COLS) * 10) + '" width="8" height="8" rx="1.5" fill="' + (l.cells.includes(i) ? 'currentColor' : '#ffffff38') + '"/>').join('') + '</svg>';

  /** Rangliste der fünf Blätter: [{ line, score, name, rank }], rank 0 = bestes. */
  function rate(grid) {
    const v = LINES.map((l, i) => { const b = P.best(l.cells.map((c) => grid[c])); return { line: i, score: b.score, name: b.name }; });
    v.slice().sort((a, b) => b.score - a.score || a.line - b.line).forEach((x, k) => { x.rank = k; });
    return v;
  }
  /** Welche Linie gewinnt, wer Karte card auf Platz cell legt? -1, wenn keine besser wird. */
  function claim(grid, cell, card) {
    const before = rate(grid), next = grid.slice();
    next[cell] = card;
    const after = rate(next);
    let best = -1;
    LINES.forEach((l, i) => { if (l.cells.includes(cell) && after[i].score > before[i].score && (best < 0 || after[i].rank < after[best].rank)) best = i; });
    return { line: best, after, next };
  }

  Table.register({
    id: 'klopfpoker', name: 'Klopf-Poker', category: 'Karten', accent: '#b5562a',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 3, cpu: true, layout: 'board',
    icon: '<svg viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" rx="16" fill="#5a2a14"/><text x="50" y="66" font-size="44" text-anchor="middle">✊</text></svg>',
    description: 'Fünf offene Pokerblätter liegen aus. Verbessere sie mit deinen Handkarten und nimm sie den anderen ab.',
    rules: [
      'In der Mitte liegen 15 offene Karten. Die drei Reihen und die beiden Zickzack-Linien sind fünf Pokerblätter, die Ränge 1 bis 5 stehen daneben.',
      'Jeder hat drei verdeckte Karten. Sieh sie mit dem Auge an, wähle eine und tausche sie gegen eine Karte in der Mitte.',
      'Wird ein Blatt dadurch besser, gehört es dir und leuchtet in deiner Farbe. Andere können es dir wieder abnehmen.',
      'Statt zu tauschen kannst du klopfen. Dann ist jeder andere noch einmal dran, danach wird gewertet.',
      'Deine Blätter bringen je nach Rang 50, 30, 20, 10 oder 5 Punkte.',
    ],
    claim, rate, LINES,
    start(ctx) {
      const n = ctx.players.length, maxTurns = (TURNS[n] || 6) * n;
      const deck = C.deck(ctx.rng);
      const grid = Array.from({ length: 15 }, () => deck.pop());
      const hands = ctx.players.map(() => [deck.pop(), deck.pop(), deck.pop()]);
      const owner = Array(5).fill(-1), open = ctx.players.map(() => false);
      let turn = (ctx.round - 1) % n, plies = 0, knocker = -1, after = 0, pick = -1, busy = true, done = false, fresh = -1;

      const cards = el('div.kq-cards'), lines = el('div.kq-lines'), board = el('div.kq-board', lines, cards);
      const lists = [el('div.kq-list.flip'), el('div.kq-list')];
      ctx.center.appendChild(el('div.kq-mid', lists[0], board, lists[1]));
      ctx.tap(cards, (e) => {
        const c = e.target.closest('[data-cell]');
        if (!c || busy || ctx.players[turn].cpu) return;
        if (pick < 0) { ctx.sound('bad'); ctx.setStatus(turn, 'Wähle zuerst eine Handkarte'); return; }
        play(pick, +c.dataset.cell);
      });
      const ui = ctx.players.map((p, pi) => {
        const hand = el('div.hand'), eye = el('button.bar-btn.pk-eye', { html: Sym.h('auge'), title: 'Karten ansehen' }), knock = el('button.bar-btn.go', { rich: 'Klopfen ✊' });
        ctx.bars[pi].controls.append(hand, eye, knock);
        ctx.tap(eye, () => { if (!p.cpu) { open[pi] = !open[pi]; if (!open[pi] && turn === pi) pick = -1; ctx.sound('flap'); render(); } });
        ctx.tap(knock, () => { if (!p.cpu && !busy && turn === pi && canKnock()) doKnock(); });
        ctx.tap(hand, (e) => {
          const c = e.target.closest('.card');
          if (!c || p.cpu) return;
          if (!open[pi]) { open[pi] = true; ctx.sound('flap'); render(); return; }
          if (busy || turn !== pi) return;
          pick = pick === +c.dataset.i ? -1 : +c.dataset.i;
          ctx.sound('tap'); render();
        });
        return { hand, eye, knock };
      });

      const canKnock = () => knocker < 0 && plies >= n;
      function play(h, cell) {
        const card = hands[turn][h], r = claim(grid, cell, card), who = turn;
        const old = grid[cell];
        grid[cell] = card;
        hands[turn].splice(h, 1);
        if (deck.length) hands[turn].push(deck.pop());
        deck.unshift(old);
        pick = -1; open[turn] = false; busy = true; fresh = cell;
        ctx.turnTimer(null);
        const lost = r.line >= 0 ? owner[r.line] : -1;
        if (r.line >= 0) owner[r.line] = who;
        ctx.sound('drop');
        render();
        ctx.after(420, () => {
          fresh = -1;
          if (r.line >= 0) {
            ctx.sound('good');
            const p = ctx.players[who];
            LINES[r.line].cells.forEach((c, i) => ctx.after(i * 70, () => { const n_ = cards.children[c]; if (n_) { ctx.fx.bump(n_); ctx.fx.burst(n_, { n: 6, kind: 'star', colors: [p.color, '#fff', '#ffe14a'], speed: 190, size: 6 }); } }));
            ctx.toast(r.after[r.line].name + ' für ' + p.name + (lost >= 0 && lost !== who ? ', abgenommen von ' + ctx.players[lost].name : ''), 1400);
          }
          endTurn();
        });
      }
      function doKnock() {
        knocker = turn; pick = -1; open[turn] = false; busy = true;
        ctx.turnTimer(null);
        ctx.toast(ctx.players[turn].name + ' klopft! Alle anderen sind noch einmal dran.', 1700, '✊');
        ctx.sound('boom');
        endTurn();
      }
      function endTurn() {
        plies++;
        if (knocker >= 0 && turn !== knocker) after++;
        if (plies >= maxTurns || (knocker >= 0 && after >= n - 1)) { ctx.after(900, show); return; }
        turn = (turn + 1) % n;
        ctx.after(700, begin);
      }
      function begin() {
        busy = false;
        render();
        if (ctx.players[turn].cpu) { busy = true; ctx.after(1000, cpuTurn); return; }
        ctx.turnTimer(turn, TURN_SEC, () => { ctx.sound('bad'); pick = -1; open[turn] = false; busy = true; ctx.toast('Zeit um!', 900); endTurn(); });
      }
      function show() {
        done = true;
        ctx.setActive(null);
        const v = rate(grid), pts = ctx.players.map(() => 0);
        v.forEach((x) => { if (owner[x.line] >= 0) pts[owner[x.line]] += PRIZE[x.rank]; });
        render();
        v.slice().sort((a, b) => b.rank - a.rank).forEach((x, k) => ctx.after(300 + k * 520, () => {
          const o = owner[x.line];
          if (o < 0) return;
          const mid = cards.children[LINES[x.line].cells[2]];
          ctx.sound('good');
          LINES[x.line].cells.forEach((c) => ctx.fx.bump(cards.children[c]));
          ctx.fx.pop(mid, '+' + PRIZE[x.rank], { size: 34 + (4 - x.rank) * 7, color: Art.lighter(ctx.players[o].color, 0.45), rot: ctx.seatRot(o) });
        }));
        ctx.after(3200, () => { const top = v.find((x) => x.rank === 0); ctx.finish({ scores: pts, unit: 'Punkte', note: 'Bestes Blatt: ' + top.name + (owner[top.line] >= 0 ? ' (' + ctx.players[owner[top.line]].name + ')' : ' (gehört niemandem)') }); });
      }

      /* ---------- Computer: alle Tausche durchrechnen ---------- */
      function worth(v, own, me) {
        const pts = ctx.players.map(() => 0);
        v.forEach((x) => { if (own[x.line] >= 0) pts[own[x.line]] += PRIZE[x.rank]; });
        return pts[me] - Math.max(...pts.filter((_, i) => i !== me)) * 0.7;
      }
      function cpuTurn() {
        const me = turn, base = worth(rate(grid), owner, me);
        let best = null;
        hands[me].forEach((card, h) => {
          for (let cell = 0; cell < 15; cell++) {
            const r = claim(grid, cell, card), own = owner.slice();
            if (r.line >= 0) own[r.line] = me;
            // sichere Blätter (hohe Wertung) sind schwerer abzunehmen
            const q = worth(r.after, own, me) + (r.line >= 0 ? P.category(r.after[r.line].score) * 1.5 : 0) + ctx.rng() * 6;
            if (!best || q > best.q) best = { q, h, cell };
          }
        });
        if (canKnock() && base >= 40 && best.q < base + 12) { doKnock(); return; }
        play(best.h, best.cell);
      }

      function render() {
        const v = rate(grid), human = !busy && !done && !ctx.players[turn].cpu;
        cards.replaceChildren(...grid.map((c, i) => {
          const node = C.cardEl(c, true);
          node.dataset.cell = i;
          if (i === fresh) node.classList.add('swap');
          if (human && pick >= 0) {
            const r = claim(grid, i, hands[turn][pick]);
            node.classList.add('pick');
            if (r.line >= 0) node.appendChild(el('span.kq-tip', { text: String(r.after[r.line].rank + 1), 'data-r': r.after[r.line].rank }));
          }
          return node;
        }));
        const line = (l, i) => {
          const o = owner[i], p = ctx.players[o];
          return el('div.kq-line.' + l.id + (o >= 0 ? '.own' : ''), { style: p ? { '--lc': p.color, '--ld': p.dark } : null });
        };
        const zig = Brett.svg('0 0 500 300', 'kq-zig');
        [3, 4].forEach((i) => { const o = owner[i]; zig.appendChild(Brett.s('polyline', { points: LINES[i].cells.map((c) => (c % COLS * 100 + 50) + ',' + (Math.floor(c / COLS) * 100 + 50)).join(' '), class: 'kq-poly' + (o >= 0 ? ' own' : ''), style: { stroke: o >= 0 ? ctx.players[o].color : 'rgba(255,255,255,.35)' } })); });
        zig.setAttribute('preserveAspectRatio', 'none');
        lines.replaceChildren(...LINES.slice(0, 3).map(line), zig);
        const order = v.slice().sort((a, b) => a.rank - b.rank);
        lists.forEach((b) => b.replaceChildren(...order.map((x) => {
          const o = owner[x.line], p = ctx.players[o];
          return el('div.kq-row' + (p ? '.own' : ''), { style: p ? { '--lc': p.color, '--ld': p.dark } : null }, el('b', { text: String(x.rank + 1) }), el('span.kq-ic', { html: mini(LINES[x.line]) }), el('span.kq-name', el('span', { text: x.name }), el('small', { text: PRIZE[x.rank] + ' Punkte' })));
        })));
        ctx.setActive(done ? null : turn);
        const pts = ctx.players.map(() => 0);
        v.forEach((x) => { if (owner[x.line] >= 0) pts[owner[x.line]] += PRIZE[x.rank]; });
        ctx.players.forEach((p, pi) => {
          const u = ui[pi], face = open[pi] && !p.cpu;
          u.hand.replaceChildren(...hands[pi].map((c, i) => { const node = C.cardEl(c, face); node.dataset.i = i; if (turn === pi && pick === i) node.classList.add('sel'); return node; }));
          u.eye.hidden = p.cpu || done;
          u.eye.classList.toggle('on', open[pi]);
          u.knock.hidden = !(human && turn === pi && canKnock());
          ctx.setScore(pi, pts[pi]);
          ctx.setStatus(pi, done ? '' : pi === knocker ? 'hat geklopft' : turn !== pi ? '' : p.cpu ? 'überlegt …' : !open[pi] ? 'Sieh dir deine Karten an' : pick < 0 ? 'Wähle eine Karte' : 'Welche Karte tauschst du aus?');
        });
      }
      render();
      ctx.after(900, begin);
    },
  });
})();
