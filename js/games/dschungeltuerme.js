/* Dschungeltürme: drei Pyramiden je Spieler abbauen, eins höher oder tiefer. Nach jeder Stufe scheidet der Schwächste aus. */
(function () {
  'use strict';
  const { el } = U;
  const { s } = Brett;
  const C = Cards;
  const top = (a) => a[a.length - 1];
  const LEVELS = [{ rows: [3, 3, 3], stock: 14, sec: 100 }, { rows: [3, 4, 3], stock: 15, sec: 110 }, { rows: [4, 3, 4], stock: 16, sec: 120 }];
  const GAP = 0.35, STEP = 1.04, DY = 0.5; // Maße in Kartenbreiten und Kartenhöhen
  const near = (a, b) => { const d = Math.abs(a.r - b.r); return d === 1 || d === 12; };

  Table.register({
    id: 'dschungeltuerme', name: 'Dschungeltürme', category: 'Karten', accent: '#4caf2a',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, cpu: true, layout: 'zones',
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="16" fill="#1f4a1c"/><path d="M14 78h72l-8-14H70l-6-14h-8l-6-16-6 16h-8l-6 14h-8z" fill="#8d8a78" stroke="#4caf2a" stroke-width="3"/>' +
      [[41, 26], [30, 46], [52, 46]].map(([x, y]) => '<rect x="' + x + '" y="' + y + '" width="17" height="24" rx="3" fill="#fbfaf0" stroke="#4caf2a" stroke-width="2.5"/>').join('') + '</svg>',
    description: 'Drei Tempeltürme voller Karten: eins höher oder tiefer legen. Nach jeder Stufe holt der Totenkopf den Letzten.',
    rules: [
      'Tippe eine freie Karte an, die eins höher oder tiefer ist als die offene Karte. Auf König folgt auch Ass, und umgekehrt.',
      'Jede Karte in Folge zählt mehr: 10, 20, 30 und so weiter. Eine neue Karte vom Stapel beendet die Folge.',
      'Nach 3 Karten in Folge erscheint ein goldener Bonusstapel. Auch dort darfst du anlegen, für 20 Punkte extra. Ziehst du eine neue Karte, verschwindet er.',
      'Ein abgeräumter Turm bringt 100 Punkte. Sind alle drei weg, zählen auch Restzeit und übrige Stapelkarten.',
      'Es gibt 3 Stufen. Ab 3 Spielern scheidet nach jeder Stufe aus, wer die wenigsten Punkte hat.',
    ],
    start(ctx) {
      const n = ctx.players.length;
      let level = -1, running = false;

      const seats = ctx.zones.map((z, pi) => {
        const info = el('div.dt-info'), bg = el('div.dt-bg'), board = el('div.dt-cards');
        const wrap = el('div.dt', bg, board, info);
        z.body.appendChild(wrap);
        const o = { pi, z, wrap, info, bg, board, score: 0, out: false, done: false, cards: [], stock: [], waste: [], bonus: [], streak: 0, flash: null, towers: [] };
        ctx.tap(board, (e) => {
          const t = e.target.closest('[data-loc]');
          if (t && !ctx.players[pi].cpu) act(o, t.dataset.loc);
        });
        const ro = new ResizeObserver(() => { o.bgKey = ''; render(o, true); });
        ro.observe(wrap);
        o.ro = ro;
        return o;
      });

      /** Karten einer Stufe: für alle gleich gemischt. */
      function deal(o) {
        const L = LEVELS[level], d = C.deck(U.rng(ctx.seed + 991 * (level + 1)));
        o.cards = []; o.towers = [];
        const max = Math.max(...L.rows);
        o.max = max;
        let x0 = 0;
        L.rows.forEach((rows, t) => {
          const w = 1 + (rows - 1) * STEP, base = o.cards.length;
          const at = (r, k) => base + r * (r + 1) / 2 + k;
          for (let r = 0; r < rows; r++) for (let k = 0; k <= r; k++) {
            o.cards.push({ card: d.pop(), t, x: x0 + (w - 1) / 2 + (k - r / 2) * STEP, y: (max - rows + r) * DY, below: r < rows - 1 ? [at(r + 1, k), at(r + 1, k + 1)] : [] });
          }
          o.towers.push({ x: x0, w, rows, clear: false });
          x0 += w + GAP;
        });
        o.width = x0 - GAP;
        o.waste = [d.pop()];
        o.stock = d.slice(0, L.stock);
        o.bonus = []; o.streak = 0; o.done = false; o.bgKey = '';
      }
      const free = (o, c) => !c.gone && c.below.every((i) => o.cards[i].gone);
      const moves = (o) => o.cards.filter((c) => free(o, c) && (near(c.card, top(o.waste)) || (o.bonus.length && near(c.card, top(o.bonus)))));

      function act(o, loc) {
        if (!running || o.out || o.done) return;
        const quiet = ctx.players[o.pi].cpu && n > 1;
        if (loc === 'stock') {
          if (!o.stock.length) return;
          o.waste.push(o.stock.pop());
          o.streak = 0;
          o.bonus = [];
          if (!quiet) ctx.sound('tap');
          render(o); check(o);
          return;
        }
        if (!loc.startsWith('l:')) return;
        const c = o.cards[+loc.slice(2)];
        if (!free(o, c)) return;
        const main = near(c.card, top(o.waste)), extra = o.bonus.length > 0 && near(c.card, top(o.bonus));
        if (!main && !extra) { o.flash = loc; if (!quiet) ctx.sound('bad'); render(o); return; }
        c.gone = true;
        // passen beide Stapel, nimm den, der mehr Anschlüsse offen lässt
        let onBonus = extra;
        if (main && extra) {
          const follow = (a, b) => o.cards.filter((q) => free(o, q) && (near(q.card, a) || near(q.card, b))).length;
          onBonus = follow(top(o.waste), c.card) >= follow(c.card, top(o.bonus));
        }
        (onBonus ? o.bonus : o.waste).push(c.card);
        o.streak++;
        let pts = 10 * o.streak + (onBonus ? 20 : 0);
        const pile = o.streak === 3 && !o.bonus.length;
        if (pile) o.bonus = [bonusCard(o)];
        if (!quiet) ctx.sound(o.streak >= 3 ? 'good' : 'drop');
        const tw = o.towers[c.t];
        const cleared = o.cards.every((q) => q.t !== c.t || q.gone) && !tw.clear;
        if (cleared) { tw.clear = true; pts += 100; }
        add(o, pts);
        render(o);
        const size = Math.min(46, 20 + o.streak * 3);
        if (o.streak > 1 || cleared) ctx.fx.pop(o.board, (cleared ? 'Turm geräumt! ' : '') + '+' + pts, { rot: ctx.seatRot(o.pi), size: cleared ? 38 : size, color: onBonus ? '#ffe14a' : '#d8ff9a' });
        if (cleared) {
          ctx.sound('win');
          ctx.fx.burst(o.bg.querySelector('[data-t="' + c.t + '"]') || o.board, { n: 34, kind: 'star', colors: ['#ffe14a', '#8adf4a', '#ffffff'], speed: 380, size: 9, life: 0.9 });
        }
        check(o);
      }
      /** Offene Karte für den Bonusstapel: möglichst eine, die gerade passt. */
      function bonusCard(o) {
        const r = U.rng(ctx.seed + level * 77 + o.cards.filter((c) => c.gone).length * 13);
        const f = o.cards.filter((c) => free(o, c)), t = f.length ? f[r.int(f.length)].card : top(o.waste);
        const rank = ((t.r - 1 + (r() < 0.5 ? 1 : 12)) % 13) + 1;
        return { r: rank, s: r.int(4), id: 'b' + level + '-' + o.pi + '-' + o.cards.filter((c) => c.gone).length };
      }
      function add(o, p) { o.score += p; ctx.setScore(o.pi, o.score); }
      function check(o) {
        if (o.done) return;
        if (o.cards.every((c) => c.gone)) {
          const left = Math.ceil(timeLeft()), b = 200 + left * 2 + o.stock.length * 10;
          add(o, b);
          ctx.sound('win');
          ctx.fx.pop(o.board, 'Alle Türme! +' + b, { rot: ctx.seatRot(o.pi), size: 44, color: '#ffe14a', ms: 1800 });
          stop(o, 'Alle Türme geräumt!');
        } else if (!o.stock.length && !moves(o).length) stop(o, 'Keine Züge mehr');
      }
      function stop(o, text) {
        o.done = true;
        ctx.setStatus(o.pi, text);
        render(o);
        if (seats.every((x) => x.out || x.done)) ctx.after(900, endLevel);
      }

      let t0 = 0;
      const timeLeft = () => Math.max(0, LEVELS[level].sec - (performance.now() - t0) / 1000);
      function nextLevel() {
        level++;
        t0 = performance.now(); running = true;
        ctx.stage.querySelectorAll('.timer-bar').forEach((b) => b.remove());
        const mine = level;
        ctx.timerBar(LEVELS[level].sec, () => { if (mine === level && running) endLevel(); });
        seats.forEach((o) => { if (!o.out) { deal(o); ctx.setStatus(o.pi, 'Stufe ' + (level + 1) + ' von ' + LEVELS.length); } render(o); });
        ctx.toast('Stufe ' + (level + 1), 1100);
        seats.forEach((o) => { if (ctx.players[o.pi].cpu && !o.out) think(o); });
      }
      /** Computer: legt an, übersieht aber ab und zu etwas. */
      function think(o) {
        const mine = level;
        ctx.after(1000 + ctx.rng.int(1300), () => {
          if (!running || o.done || o.out || mine !== level) return;
          const m = moves(o);
          if (m.length && ctx.rng() > 0.1) {
            const look = (c) => o.cards.filter((q) => free(o, q) && q !== c && near(q.card, c.card)).length + ctx.rng();
            const best = m.reduce((a, c) => (look(c) > look(a) ? c : a));
            act(o, 'l:' + o.cards.indexOf(best));
          } else act(o, 'stock');
          think(o);
        });
      }
      function endLevel() {
        if (!running) return;
        running = false;
        ctx.stage.querySelectorAll('.timer-bar').forEach((b) => b.remove());
        const alive = seats.filter((o) => !o.out);
        alive.forEach((o) => { o.done = true; render(o); });
        if (level === LEVELS.length - 1) { ctx.after(700, finish); return; }
        if (alive.length > 2) {
          const low = alive.reduce((a, o) => (o.score < a.score ? o : a));
          low.out = true;
          ctx.sound('boom');
          ctx.fx.shake(low.z.root);
          ctx.setStatus(low.pi, 'Ausgeschieden');
          ctx.fx.burst(low.z.root, { n: 30, colors: ['#3a3a40', '#8a8a92', '#ffffff'], speed: 300, size: 10 });
          ctx.toast(ctx.players[low.pi].name + ' scheidet aus', 1900, '💀');
          render(low);
        }
        ctx.after(2300, nextLevel);
      }
      function finish() {
        ctx.finish({ scores: seats.map((o) => o.score), unit: 'Punkte' });
      }

      /** Tempel hinter den Karten: Stufen aus Stein mit Moos und Ranken. */
      function temple(o, cw, ox, oy) {
        const key = [level, cw, ox, oy, o.towers.map((t) => +t.clear)].join();
        if (key === o.bgKey) return;
        o.bgKey = key;
        const W = o.wrap.clientWidth, H = o.wrap.clientHeight, ch = cw * 1.4;
        const svg = Brett.svg('0 0 ' + W + ' ' + H, 'dt-svg');
        o.towers.forEach((t, i) => {
          const cx = ox + (t.x + t.w / 2) * cw, g = s('g', { 'data-t': i, class: t.clear ? 'clear' : '' });
          const y = (r) => oy + (o.max - t.rows + r) * DY * ch, foot = y(t.rows - 1) + ch * 1.1;
          for (let r = t.rows - 1; r >= 0; r--) {
            const w = (1 + r * STEP) * cw + cw * 0.34, y0 = y(r) - ch * 0.07, h = (r === t.rows - 1 ? foot : y(r + 1)) - y0 + 2;
            g.append(s('rect', { x: cx - w / 2, y: y0, width: w, height: h, rx: cw * 0.06, fill: Kit.tex(svg, 'rock', cw * 2.4) }),
              s('rect', { x: cx - w / 2, y: y0, width: w, height: h, rx: cw * 0.06, fill: Kit.lin(svg, ['rgba(255,255,220,.3)', 'rgba(20,40,10,.1)', 'rgba(6,20,4,.55)']), stroke: '#101c0a', 'stroke-width': 2 }));
            // Moos auf der Kante, Ranken hängen herunter
            let d = 'M' + (cx - w / 2 - 2) + ' ' + (y0 + 1);
            const m = Math.max(4, Math.round(w / (cw * 0.24)));
            for (let k = 0; k < m; k++) d += 'q' + w / m / 2 + ' ' + cw * (0.1 + 0.13 * ((k * 7 + r * 3 + i) % 4) / 3) + ' ' + w / m + ' 0';
            g.append(s('path', { d: d + 'v-' + cw * 0.07 + 'H' + (cx - w / 2 - 2) + 'Z', fill: Kit.lin(svg, ['#9be04a', '#3f8f1a', '#1f5a0c']), stroke: '#17400a', 'stroke-width': 1 }));
          }
          // Tor mit Sonnengesicht
          const dw = cw * 0.78, dy = foot - ch * 0.78;
          g.append(s('path', { d: 'M' + (cx - dw / 2) + ' ' + foot + 'V' + (dy + dw / 2) + 'a' + dw / 2 + ' ' + dw / 2 + ' 0 0 1 ' + dw + ' 0V' + foot + 'Z', fill: t.clear ? Kit.rad(svg, ['#fff6b0', '#ffb01c', '#a04a00'], 0.5, 0.6, 0.7) : Kit.rad(svg, ['#2a3a20', '#050a04'], 0.5, 0.6, 0.7), stroke: '#c9b46a', 'stroke-width': cw * 0.05 }),
            Kit.sym(t.clear ? 'truhe' : 'amulett', cx, dy + dw * 0.62, dw * 0.72));
          svg.appendChild(g);
        });
        o.bg.replaceChildren(svg);
      }
      function render(o, now) {
        const W = o.wrap.clientWidth, H = o.wrap.clientHeight;
        if (!W || !H || level < 0) return;
        o.wrap.classList.toggle('out', o.out);
        o.wrap.classList.toggle('done', o.done && !o.out);
        const cw = Math.min(W / (o.width + 0.7), H / (1.4 * ((o.max - 1) * DY + 1 + 1.45))), ch = cw * 1.4;
        const ox = (W - o.width * cw) / 2, by = H - ch - cw * 0.1, high = ((o.max - 1) * DY + 1.1) * ch;
        const oy = Math.max(cw * 0.22, Math.min((by - high) / 2, ch));
        temple(o, cw, ox, oy);
        const nodes = [];
        o.cards.forEach((c, i) => {
          if (c.gone) return;
          const f = free(o, c), nd = C.cardEl(c.card, true);
          nd.dataset.loc = 'l:' + i;
          nd.classList.add(f ? 'open' : 'dim');
          if (o.flash === 'l:' + i) nd.classList.add('shake');
          nodes.push(C.place(nd, ox + c.x * cw, oy + c.y * ch, cw, Math.round(c.y * 10) + 1));
        });
        const mid = W / 2;
        const sn = o.stock.length ? C.cardEl(top(o.stock), false) : C.slotEl('✕');
        sn.dataset.loc = 'stock';
        if (o.stock.length) sn.appendChild(el('span.badge', { text: o.stock.length }));
        nodes.push(C.place(sn, mid - cw * 1.7, by, cw));
        if (o.waste.length > 1) nodes.push(C.place(C.cardEl(o.waste[o.waste.length - 2], true), mid - cw * 0.5, by, cw));
        const w = C.cardEl(top(o.waste), true); w.classList.add('dt-top');
        nodes.push(C.place(w, mid - cw * 0.5, by, cw, 1));
        if (o.bonus.length) {
          if (o.bonus.length > 1) nodes.push(C.place(C.cardEl(o.bonus[o.bonus.length - 2], true), mid + cw * 0.7, by, cw));
          const b = C.cardEl(top(o.bonus), true); b.classList.add('dt-bonus');
          nodes.push(C.place(b, mid + cw * 0.7, by, cw, 2));
        } else {
          const b = C.slotEl('');
          b.classList.add('dt-wait');
          b.append(...[0, 1, 2].map((k) => el('i' + (k < Math.min(3, o.streak) ? '.on' : ''))));
          nodes.push(C.place(b, mid + cw * 0.7, by, cw));
        }
        o.flash = null;
        const draw = () => o.board.replaceChildren(...nodes);
        if (now) draw(); else ctx.fx.flip(o.board, draw, { gone: true });
        o.info.style.fontSize = cw * 0.3 + 'px';
        o.info.style.left = mid + cw * 1.95 + 'px';
        o.info.style.top = by + ch * 0.12 + 'px';
        o.info.replaceChildren(...(o.out ? [] : [el('b', { text: 'Stufe ' + (level + 1) + '/' + LEVELS.length }), el('span', { text: o.streak > 1 ? 'Folge ' + o.streak : '' })]));
        if (o.out && !o.wrap.querySelector('.dt-skull')) o.wrap.appendChild(el('div.dt-skull', { html: Sym.h('schaedel') }, el('b', { text: 'Ausgeschieden' })));
      }
      seats.forEach((o) => ctx.setScore(o.pi, 0));
      nextLevel();
      return { seats, act, destroy() { seats.forEach((o) => o.ro.disconnect()); } };
    },
  });
})();
