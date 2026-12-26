/* Symbolreihen: vier 3×3-Kästen, die man Spalte für Spalte mit vorgegebenen Symbolstreifen füllt. Dreierlinien zählen. */
(function () {
  'use strict';
  const { el } = U;
  const SYM = ['💎', '⭐', '🔔', '🍋', '🍒'], VAL = [300, 120, 80, 40, 20], WEIGHT = [2, 3, 4, 5, 6];
  const TURNS = 6, SKIPS = 3, EXTRA = 240, BOXES = 4;
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 4, 8], [6, 4, 2]];

  Table.registerSolo({
    id: 'symbolreihen', name: 'Symbolreihen', category: 'Puzzle', accent: '#e0b23d', seconds: 300,
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="16" fill="#e0b23d33"/><text x="30" y="40" font-size="20" text-anchor="middle">🍒</text><text x="50" y="40" font-size="20" text-anchor="middle">🍒</text><text x="70" y="40" font-size="20" text-anchor="middle">🍒</text><text x="30" y="70" font-size="20" text-anchor="middle">⭐</text><text x="70" y="70" font-size="20" text-anchor="middle">🔔</text><path d="M20 33h60" stroke="#ffd84d" stroke-width="3"/></svg>',
    description: 'Fülle vier Kästen mit Symbolstreifen, bis drei gleiche in einer Linie stehen.',
    rules: [
      'Du bekommst einen Streifen mit drei Symbolen. Tippe einen der vier Kästen an, dann wird der Streifen dort zur nächsten Spalte.',
      'Drei gleiche in einer Reihe oder Diagonale zählen: ' + SYM.map((s, i) => s + ' ' + VAL[i]).join(', ') + '.',
      'Passt ein Streifen nicht, kannst du ihn überspringen, aber nur ' + SKIPS + '-mal je Durchgang.',
      'Treffer in drei Kästen verdoppeln den Durchgang, Treffer in allen vier Kästen verdreifachen ihn. Drei Linien mit demselben Symbol bringen 100 Punkte extra.',
      'Es gibt ' + TURNS + ' Durchgänge. Schaffst du im letzten mindestens ' + EXTRA + ' Punkte, bekommst du noch einen dazu.',
    ],
    setup(st) {
      const total = WEIGHT.reduce((a, b) => a + b, 0);
      const draw = () => { let x = st.rng.int(total); for (let i = 0; i < SYM.length; i++) { x -= WEIGHT[i]; if (x < 0) return i; } return 4; };
      const strip = () => [draw(), draw(), draw()];
      let turn = 1, last = TURNS, skips = SKIPS, next = [strip(), strip()], boxes, busy = false, sum = 0;
      const wrap = el('div.sr');
      const tray = el('div.sr-tray'), grid = el('div.sr-grid');
      const info = el('div.sr-info'), cur = el('div.sr-strip.cur'), after = el('div.sr-strip.after'), skip = el('button.sr-skip', { 'data-action': 'skip' });
      tray.append(info, cur, after, skip);
      const views = Array.from({ length: BOXES }, (_, b) => {
        const cells = Array.from({ length: 9 }, () => el('span.sr-cell'));
        const box = el('div.sr-box', { 'data-b': b }, cells, el('b.sr-sum'));
        st.tap(box, () => put(b));
        grid.appendChild(box);
        return { box, cells, sum: box.lastChild };
      });
      wrap.append(tray, grid);
      st.body.appendChild(wrap);
      const clear = () => { boxes = views.map(() => ({ g: Array(9).fill(null), n: 0, pts: 0, hits: [] })); };
      clear();

      function put(b) {
        const x = boxes[b];
        if (busy || x.n >= 3) { if (!busy) st.ctx.sound('bad'); return; }
        const s = next.shift(), c = x.n++;
        next.push(strip());
        s.forEach((k, r) => { x.g[r * 3 + c] = k; });
        st.ctx.sound('drop');
        draw_();
        [0, 1, 2].forEach((r) => { const n = views[b].cells[r * 3 + c]; n.classList.remove('in'); void n.offsetWidth; n.classList.add('in'); });
        if (x.n === 3) score(b);
        if (boxes.every((y) => y.n === 3)) { busy = true; st.ctx.after(700, finishTurn); }
      }
      function score(b) {
        const x = boxes[b];
        x.hits = LINES.filter((l) => x.g[l[0]] != null && l.every((i) => x.g[i] === x.g[l[0]]));
        x.pts = x.hits.reduce((a, l) => a + VAL[x.g[l[0]]], 0);
        if (!x.pts) return;
        x.hits.forEach((l) => l.forEach((i) => views[b].cells[i].classList.add('hit')));
        st.add(x.pts); sum += x.pts;
        st.ctx.sound(x.pts >= 120 ? 'boom' : 'good');
        st.ctx.fx.pop(views[b].box, '+' + x.pts, { color: '#ffe14a', size: 28 + Math.min(24, x.pts / 12) });
        st.ctx.fx.burst(views[b].box, { n: 10 + Math.min(30, x.pts / 8), kind: 'star', colors: ['#ffe14a', '#fff', '#ff8a1c'], size: 7, speed: 340 });
        draw_();
      }
      /** Boni für Treffer in mehreren Kästen, dann der nächste Durchgang. */
      function finishTurn() {
        const good = boxes.filter((x) => x.pts).length, mult = good === 4 ? 3 : good === 3 ? 2 : 1;
        const same = SYM.map((_, k) => boxes.reduce((a, x) => a + x.hits.filter((l) => x.g[l[0]] === k).length, 0));
        const extra = sum * (mult - 1) + same.filter((n) => n >= 3).length * 100;
        if (extra) {
          st.add(extra); sum += extra;
          st.ctx.sound('win');
          st.ctx.fx.pop(grid, (mult > 1 ? good + ' Kästen ×' + mult + '  ' : '') + '+' + extra, { rot: st.zone.rot, color: '#fff27a', size: 40, ms: 1500 });
        }
        if (turn >= last && sum >= EXTRA && last < TURNS + 6) { last++; st.ctx.fx.pop(tray, 'Extrarunde!', { rot: st.zone.rot, color: '#7dff9a', size: 34, ms: 1500 }); }
        st.ctx.after(extra ? 1200 : 700, () => {
          if (turn >= last) { st.done('Alle Durchgänge gespielt'); return; }
          turn++; sum = 0; skips = SKIPS; busy = false;
          clear();
          views.forEach((v) => v.cells.forEach((c) => c.classList.remove('hit', 'in')));
          draw_();
        });
      }
      st.tap(skip, () => {
        if (busy) return;
        if (!skips) { st.ctx.sound('bad'); return; }
        skips--; next.shift(); next.push(strip());
        st.ctx.sound('flap');
        draw_();
      });
      /** Welche Zellen würden mit dem Streifen eine Linie schließen? */
      function draw_() {
        info.innerHTML = 'Durchgang <b>' + turn + '/' + last + '</b><em>' + Best.num(sum) + ' Punkte</em>';
        cur.innerHTML = next[0].map((k) => '<span class="sr-cell">' + Sym.h(SYM[k]) + '</span>').join('');
        after.innerHTML = next[1].map((k) => '<span class="sr-cell">' + Sym.h(SYM[k]) + '</span>').join('');
        skip.innerHTML = 'Überspringen<b>' + skips + '</b>';
        skip.disabled = !skips || busy;
        views.forEach((v, b) => {
          const x = boxes[b];
          v.cells.forEach((c, i) => { const h = x.g[i] == null ? '' : Sym.h(SYM[x.g[i]]); if (c._h !== h) { c._h = h; c.innerHTML = h; } c.classList.toggle('next', i % 3 === x.n); });
          v.box.classList.toggle('full', x.n === 3);
          v.sum.textContent = x.n === 3 ? (x.pts ? '+' + x.pts : '0') : '';
        });
      }
      draw_();
      return { render() {} , boxes: () => boxes };
    },
  });
})();
