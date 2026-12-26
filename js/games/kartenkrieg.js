/* Kartenkrieg und Kartenpiraten: schnelle Kartenspiele gegeneinander am gemeinsamen Tisch. */
(function () {
  'use strict';
  const { el } = U;
  const C = Cards;
  const top = (a) => a[a.length - 1];

  /** Zeichnet Karten in einen Container (Leiste oder Mitte). */
  function showCards(box, cards, opts) {
    const o = opts || {};
    box.classList.toggle('many', cards.length > 3 && box.classList.contains('hand') && cards.length > (o.manyAt || 4));
    box.replaceChildren(...cards.map((c, i) => {
      if (!c) return el('div.card.slot');
      const n = C.cardEl(c, o.faceUp == null ? c.up : o.faceUp);
      n.dataset.i = i;
      if (o.sel === i) n.classList.add('sel');
      if (o.cls) o.cls(n, c, i);
      return n;
    }));
  }

  /* ---------------------------------------------------------- Kartenkrieg */
  Table.register({
    id: 'kartenkrieg', name: 'Kartenkrieg', category: 'Karten', accent: '#d64545',
    minPlayers: 2, maxPlayers: 4, cpu: true, layout: 'board',
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="16" fill="#d6454533"/>' +
      '<rect x="14" y="26" width="34" height="48" rx="5" fill="#fbfaf6" transform="rotate(-10 31 50)"/><text x="31" y="58" font-size="22" text-anchor="middle" font-weight="800" fill="#1b2033" transform="rotate(-10 31 50)">K</text>' +
      '<rect x="52" y="26" width="34" height="48" rx="5" fill="#fbfaf6" transform="rotate(10 69 50)"/><text x="69" y="58" font-size="22" text-anchor="middle" font-weight="800" fill="#d3263f" transform="rotate(10 69 50)">9</text>' +
      '<path d="M50 14l4 10h-8z" fill="#ffc83d"/></svg>',
    description: 'Jede Runde legen alle verdeckt eine von zwei Karten. Die höchste gewinnt alles.',
    rules: [
      'Du hast immer zwei verdeckte Karten in deiner Leiste. Tippe sie an, um sie anzusehen, und tippe dann die an, die du legen willst.',
      'Haben alle gelegt, werden die Karten aufgedeckt. Die höchste Karte (Ass ist am höchsten) gewinnt alle Karten der Runde.',
      'Bei Gleichstand an der Spitze bleiben die Karten liegen und gehen an den nächsten Rundensieger.',
      'Sind die Karten aufgebraucht, gewinnt, wer die meisten Karten erbeutet hat.',
    ],
    start(ctx) {
      const n = ctx.players.length;
      const d = C.deck(ctx.rng);
      const per = Math.floor(d.length / n);
      const piles = ctx.players.map((_, i) => d.slice(i * per, (i + 1) * per));
      const hands = piles.map((p) => [p.pop(), p.pop()].map((c) => { c.up = true; return c; }));
      const played = ctx.players.map(() => null);
      const won = ctx.players.map(() => 0);
      const open = ctx.players.map(() => false); // wer sich gerade seine Karten ansieht
      let pot = [];
      let reveal = false;
      const power = (c) => (c.r === 1 ? 14 : c.r);

      const area = el('div.kk-area');
      const slots = ctx.players.map((p) => el('div.kk-slot', { style: { '--pc': p.color } }, el('div.kk-card'), el('div.kk-name', { text: p.name })));
      const potEl = el('div.kk-pot');
      area.append(...slots, potEl);
      ctx.center.appendChild(area);

      const handBoxes = ctx.players.map((p, pi) => {
        const box = el('div.hand.peek');
        ctx.bars[pi].controls.appendChild(box);
        ctx.tap(box, (e) => {
          const t = e.target.closest('.card[data-i]');
          if (!t || reveal || p.cpu) return;
          if (!open[pi] || played[pi]) { open[pi] = !open[pi]; ctx.sound('flap'); render(); return; }
          play(pi, +t.dataset.i);
        });
        return box;
      });

      const render = ctx.fx.cards(paint, (pi) => potEl);
      function paint() {
        hands.forEach((h, pi) => showCards(handBoxes[pi], h, { faceUp: open[pi] }));
        slots.forEach((s, pi) => {
          const c = played[pi];
          const box = s.firstChild;
          box.replaceChildren(c ? C.cardEl(c, reveal) : el('div.card.slot', { text: '?' }));
        });
        potEl.textContent = pot.length ? pot.length + ' Karten im Topf' : '';
        ctx.players.forEach((_, i) => { ctx.setScore(i, won[i]); ctx.setStatus(i, reveal || ctx.players[i].cpu ? '' : played[i] ? 'gelegt' : open[i] ? 'Lege eine Karte' : 'Karten antippen zum Ansehen'); });
      }

      function play(pi, idx) {
        if (played[pi] || !hands[pi][idx]) return;
        played[pi] = hands[pi].splice(idx, 1)[0];
        open[pi] = false;
        ctx.sound('tap');
        render();
        if (played.every(Boolean)) ctx.after(450, resolve);
      }

      /** Der Computer spielt meist die hohe Karte, vor allem wenn viel im Topf liegt. */
      function cpuPick(i) {
        const h = hands[i], hi = h.length > 1 && power(h[1]) > power(h[0]) ? 1 : 0;
        return h.length > 1 && ctx.rng() < (pot.length ? 0.15 : power(h[hi]) > 11 ? 0.25 : 0.55) ? 1 - hi : hi;
      }

      function resolve() {
        reveal = true;
        render();
        const max = Math.max(...played.map(power));
        const best = played.map((c, i) => (power(c) === max ? i : -1)).filter((i) => i >= 0);
        pot.push(...played);
        if (best.length === 1) {
          won[best[0]] += pot.length;
          ctx.fx.pop(slots[best[0]], '+' + pot.length, { rot: ctx.seatRot(best[0]), size: 34, color: '#ffe14a' });
          ctx.fx.burst(slots[best[0]], { n: 20, kind: 'star', colors: [ctx.players[best[0]].color, '#fff', '#ffe14a'], size: 8, speed: 320 });
          slots[best[0]].classList.add('win');
          ctx.sound('good');
          pot = [];
        } else {
          ctx.toast('Gleichstand! Die Karten bleiben im Topf.');
          ctx.sound('bad');
        }
        ctx.after(1500, nextRound);
      }

      function nextRound() {
        reveal = false;
        slots.forEach((s) => s.classList.remove('win'));
        played.fill(null);
        piles.forEach((p, i) => { if (p.length) { const c = p.pop(); c.up = true; hands[i].push(c); } });
        if (hands.some((h) => !h.length)) {
          render();
          ctx.finish({ scores: won.slice(), unit: 'Karten', note: pot.length ? pot.length + ' Karten blieben im Topf.' : null });
          return;
        }
        render();
        ctx.players.forEach((p, i) => {
          if (p.cpu) ctx.after(400 + ctx.rng() * 700, () => play(i, cpuPick(i)));
        });
      }

      render();
      ctx.players.forEach((p, i) => { if (p.cpu) ctx.after(500 + ctx.rng() * 600, () => play(i, cpuPick(i))); });
    },
  });

  /* -------------------------------------------------------- Kartenpiraten */
  Table.register({
    id: 'kartenpiraten', name: 'Kartenpiraten', category: 'Karten', accent: '#1aa3a3',
    minPlayers: 2, maxPlayers: 4, cpu: true, layout: 'board',
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="16" fill="#1aa3a333"/>' +
      '<rect x="20" y="28" width="28" height="40" rx="4" fill="#fbfaf6"/><text x="34" y="55" font-size="18" text-anchor="middle" font-weight="800" fill="#1b2033">7</text>' +
      '<rect x="52" y="28" width="28" height="40" rx="4" fill="#fbfaf6"/><text x="66" y="55" font-size="18" text-anchor="middle" font-weight="800" fill="#d3263f">8</text>' +
      '<path d="M30 80q20 10 40 0" stroke="#1aa3a3" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M66 78l6 2-3 5" stroke="#1aa3a3" stroke-width="4" fill="none"/></svg>',
    description: 'Alle gleichzeitig! Lege Karten eins höher oder tiefer auf die Stapel in der Mitte.',
    rules: [
      'Alle spielen gleichzeitig, niemand wartet.',
      'Tippe eine Karte aus deiner Leiste an. Ist sie eins höher oder tiefer als einer der beiden Mittelstapel (König und Ass passen auch), wird sie gelegt.',
      'Deine Hand füllt sich aus deinem eigenen Stapel auf.',
      'Kann eine Weile niemand legen, kommen neue Karten in die Mitte. Wer zuerst alle Karten los ist, gewinnt.',
    ],
    start(ctx) {
      const n = ctx.players.length;
      const d = C.deck(ctx.rng);
      d.forEach((c) => { c.up = true; });
      const reserve = d.splice(0, 10);
      const per = Math.floor(d.length / n);
      const piles = ctx.players.map((_, i) => d.slice(i * per, (i + 1) * per));
      const hands = piles.map((p) => [p.pop(), p.pop(), p.pop(), p.pop()]);
      const center = [[reserve.pop()], [reserve.pop()]];
      const played = ctx.players.map(() => 0);
      let lastPlay = performance.now();

      const area = el('div.kp-area');
      const centerEls = center.map(() => el('div.kp-pile'));
      const info = el('div.kp-info');
      area.append(centerEls[0], info, centerEls[1]);
      ctx.center.appendChild(area);

      const fits = (a, b) => { const dd = Math.abs(a.r - b.r); return dd === 1 || dd === 12; };
      const left = (i) => piles[i].length + hands[i].filter(Boolean).length;

      const handBoxes = ctx.players.map((p, pi) => {
        const box = el('div.hand');
        ctx.bars[pi].controls.appendChild(box);
        ctx.tap(box, (e) => {
          const t = e.target.closest('.card[data-i]');
          if (!t || p.cpu) return;
          play(pi, +t.dataset.i, t);
        });
        return box;
      });

      const render = ctx.fx.cards(paint, () => info);
      function paint() {
        hands.forEach((h, pi) => showCards(handBoxes[pi], h, {
          cls: (node, c) => { if (center.some((s) => fits(c, top(s)))) node.classList.add('hint'); },
        }));
        // die Karte darunter bleibt liegen, bis die neue gelandet ist
        centerEls.forEach((e, k) => e.replaceChildren(...center[k].slice(-2).map((c) => C.cardEl(c))));
        info.textContent = '';
        ctx.players.forEach((_, i) => { ctx.setScore(i, left(i)); ctx.setStatus(i, 'noch ' + left(i) + ' Karten'); });
      }

      function play(pi, idx, node) {
        const c = hands[pi][idx];
        if (!c) return;
        const k = [0, 1].find((s) => fits(c, top(center[s])));
        if (k == null) { ctx.sound('bad'); if (node) { node.classList.add('shake'); } return; }
        center[k].push(c);
        hands[pi][idx] = piles[pi].length ? piles[pi].pop() : null;
        played[pi]++;
        lastPlay = performance.now();
        ctx.sound('drop');
        render();
        ctx.after(300, () => ctx.fx.burst(centerEls[k], { n: 9, colors: [ctx.players[pi].color, '#ffffff'], speed: 230, size: 6 }));
        if (left(pi) === 0) {
          ctx.finish({ winners: [pi], scores: ctx.players.map((_, i) => played[i]), unit: 'gelegt' });
        }
      }

      function anyPlayable() {
        return hands.some((h) => h.some((c) => c && center.some((s) => fits(c, top(s)))));
      }

      // Stillstand auflösen und Computer spielen lassen
      ctx.every(250, () => {
        if (!anyPlayable() && performance.now() - lastPlay > 1800) {
          if (reserve.length < 2) {
            const back = center.flatMap((s) => s.splice(0, s.length - 1));
            reserve.push(...ctx.rng.shuffle(back));
          }
          center.forEach((s) => s.push(reserve.pop()));
          lastPlay = performance.now();
          ctx.toast('Neue Karten in der Mitte!', 1000);
          ctx.sound('tap');
          render();
        }
      });
      ctx.players.forEach((p, pi) => {
        if (!p.cpu) return;
        const think = () => {
          const idx = hands[pi].findIndex((c) => c && center.some((s) => fits(c, top(s))));
          if (idx >= 0) play(pi, idx);
          ctx.after(900 + ctx.rng() * 900, think);
        };
        ctx.after(1200 + ctx.rng() * 800, think);
      });
      render();
    },
  });

  window.CardTable = { showCards };
})();
