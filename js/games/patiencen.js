/* Weitere Patiencen: Teppich, Golf, Drei Türme, Paare, Elf. Alle gleichzeitig, gleiches Blatt. */
(function () {
  'use strict';
  const { el } = U;
  const C = Cards;
  const top = (a) => a[a.length - 1];
  const timeBonus = (st) => Math.round(st.ctx.timeLeft ? st.ctx.timeLeft() : 0);

  function cardIcon(a, b, accent) {
    return '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="16" fill="' + accent + '33"/>' +
      '<rect x="18" y="24" width="34" height="48" rx="5" fill="#fbfaf6"/><text x="35" y="57" font-size="22" text-anchor="middle" fill="#1b2033" font-weight="800">' + a + '</text>' +
      '<rect x="48" y="30" width="34" height="48" rx="5" fill="#fbfaf6" stroke="' + accent + '" stroke-width="3"/><text x="65" y="63" font-size="22" text-anchor="middle" fill="#d3263f" font-weight="800">' + b + '</text></svg>';
  }
  function locOf(e) {
    const t = e.target.closest('[data-loc]');
    return t ? t.dataset.loc : null;
  }

  /* ------------------------------------------------------------ Teppich */
  C.registerSolo({
    id: 'teppich', name: 'Teppich', accent: '#c0703a', seconds: 300,
    icon: cardIcon('A', '2', '#c0703a'),
    description: 'Die Asse liegen schon aus. Räume den Teppich aus 20 Karten ab.',
    rules: [
      'Baue auf den vier Assen jede Farbe bis zum König auf.',
      'Tippe eine Karte aus dem Teppich oder vom Ablagestapel an, sie springt auf die passende Ablage.',
      'Lücken im Teppich füllen sich vom Ablagestapel oder vom Stapel.',
      'Der Stapel wird nur einmal durchgespielt. Jede abgelegte Karte bringt 10 Punkte.',
    ],
    setup(st) {
      const d = C.deck(st.rng);
      const found = [0, 1, 2, 3].map((s) => { const i = d.findIndex((c) => c.r === 1 && c.s === s); const a = d.splice(i, 1)[0]; a.up = true; return [a]; });
      const carpet = d.splice(0, 20).map((c) => { c.up = true; return c; });
      const stock = d;
      const waste = [];
      let flash = null;

      const fits = (c) => { const f = found[c.s]; return top(f).r === c.r - 1; };
      function refill() {
        for (let i = 0; i < 20; i++) {
          if (carpet[i]) continue;
          if (waste.length) carpet[i] = waste.pop();
          else if (stock.length) { const c = stock.pop(); c.up = true; carpet[i] = c; }
        }
      }
      function anyMove() {
        return carpet.some((c) => c && fits(c)) || (waste.length && fits(top(waste)));
      }
      function check() {
        if (found.every((f) => f.length === 13)) { st.add(timeBonus(st)); st.ctx.sound('win'); st.done('Geschafft!'); return; }
        if (!stock.length && !anyMove()) st.done('Keine Züge mehr');
      }
      st.tap(st.body, (e) => {
        const loc = locOf(e);
        if (!loc) return;
        if (loc === 'stock') {
          if (!stock.length) return;
          const c = stock.pop(); c.up = true; waste.push(c);
          st.ctx.sound('tap');
        } else if (loc === 'waste' || loc.startsWith('carpet:')) {
          const i = loc === 'waste' ? -1 : +loc.split(':')[1];
          const c = i < 0 ? top(waste) : carpet[i];
          if (c && fits(c)) {
            if (i < 0) waste.pop(); else carpet[i] = null;
            found[c.s].push(c);
            st.add(10);
            st.ctx.sound('drop');
            refill();
          } else { flash = loc; st.ctx.sound('bad'); }
        }
        render();
        check();
      });
      function render(W, H) {
        W = W || st.body.clientWidth; H = H || st.body.clientHeight;
        if (!W || !H) return;
        const cw = Math.min(W / 7.96, H / (1.4 * 5 + 6 * 0.14));
        const ch = cw * 1.4, g = cw * 0.12;
        const ox = (W - (7 * cw + 6 * g)) / 2;
        const x = (i) => ox + i * (cw + g);
        const nodes = [];
        const sn = stock.length ? C.cardEl(stock[0], false) : C.slotEl('✕');
        sn.dataset.loc = 'stock';
        if (stock.length) sn.appendChild(el('span.badge', { text: stock.length }));
        nodes.push(C.place(sn, x(0), g, cw));
        if (waste.length > 1) nodes.push(C.place(C.cardEl(waste[waste.length - 2]), x(1), g, cw));
        if (waste.length) { const w = C.cardEl(top(waste)); w.dataset.loc = 'waste'; nodes.push(C.place(w, x(1), g, cw)); }
        found.forEach((f, k) => {
          if (f.length > 1) nodes.push(C.place(C.cardEl(f[f.length - 2]), x(3 + k), g, cw));
          nodes.push(C.place(C.cardEl(top(f)), x(3 + k), g, cw, 1));
        });
        const cx = (W - (5 * cw + 4 * g)) / 2;
        carpet.forEach((c, i) => {
          const n = c ? C.cardEl(c) : C.slotEl();
          n.dataset.loc = 'carpet:' + i;
          if (c && fits(c)) n.classList.add('free');
          nodes.push(C.place(n, cx + (i % 5) * (cw + g), g * 2 + ch + Math.floor(i / 5) * (ch + g), cw));
        });
        if (flash) nodes.find((n) => n.dataset.loc === flash)?.classList.add('shake');
        flash = null;
        st.paint(nodes);
      }
      return { render };
    },
  });

  /* ------------------------------------------------- Golf und Drei Türme */
  function chainGame(st, opts) {
    // Gemeinsame Logik: Karten eins höher oder tiefer auf den Ablagestapel legen.
    const d = C.deck(st.rng);
    const layout = opts.deal(d); // [{card, x, y, covers:[indices]}]
    const stock = d;
    const waste = [stock.pop()];
    waste[0].up = true;
    let streak = 0, lastT = 0, flash = null, msg = '';

    const gone = (i) => layout[i].gone;
    const isFree = (i) => !gone(i) && layout.every((o, j) => j === i || o.gone || !o.covers.includes(i));
    const near = (a, b) => {
      const dd = Math.abs(a.r - b.r);
      return dd === 1 || (opts.wrap && dd === 12);
    };
    function anyMove() { return layout.some((o, i) => isFree(i) && near(o.card, top(waste))); }
    function check() {
      if (layout.every((o) => o.gone)) { st.add(timeBonus(st) + stock.length * 20); st.ctx.sound('win'); st.done('Geschafft!'); return; }
      if (!stock.length && !anyMove()) st.done('Keine Züge mehr');
    }
    st.tap(st.body, (e) => {
      const loc = locOf(e);
      if (!loc) return;
      if (loc === 'stock') {
        if (!stock.length) return;
        const c = stock.pop(); c.up = true; waste.push(c);
        streak = 0; msg = '';
        st.ctx.sound('tap');
      } else if (loc.startsWith('l:')) {
        const i = +loc.slice(2);
        if (!isFree(i)) return;
        const c = layout[i].card;
        if (near(c, top(waste))) {
          layout[i].gone = true;
          waste.push(c);
          streak++;
          const now = performance.now();
          const pts = opts.score(streak, now - lastT);
          lastT = now;
          st.add(pts.points);
          msg = pts.text || '';
          if (streak > 2) st.ctx.fx.pop(st.body, '+' + pts.points, { rot: st.zone.rot, size: Math.min(46, 20 + streak * 3), color: '#ffe14a' });
          st.ctx.sound(streak >= 3 ? 'good' : 'drop');
        } else { flash = loc; st.ctx.sound('bad'); }
      }
      render();
      check();
    });
    function render(W, H) {
      W = W || st.body.clientWidth; H = H || st.body.clientHeight;
      if (!W || !H) return;
      const g = opts.grid; // { w, h } in Kartenbreiten
      const cw = Math.min(W / (g.w + 0.6), H / (1.4 * (g.h + 1.35)));
      const ch = cw * 1.4;
      const ox = (W - g.w * cw) / 2, oy = cw * 0.15;
      const nodes = [];
      layout.forEach((o, i) => {
        if (o.gone) return;
        const free = isFree(i);
        const n = C.cardEl(o.card, free || opts.allUp);
        n.dataset.loc = 'l:' + i;
        if (free) n.classList.add(near(o.card, top(waste)) ? 'free' : 'x');
        else n.classList.add('dim');
        nodes.push(C.place(n, ox + o.x * cw, oy + o.y * ch, cw, Math.round(o.y * 10) + 1));
      });
      const by = H - ch - cw * 0.12;
      const sn = stock.length ? C.cardEl(stock[0], false) : C.slotEl('✕');
      sn.dataset.loc = 'stock';
      if (stock.length) sn.appendChild(el('span.badge', { text: stock.length }));
      nodes.push(C.place(sn, W / 2 - cw * 1.15, by, cw));
      if (waste.length > 1) nodes.push(C.place(C.cardEl(waste[waste.length - 2]), W / 2 + cw * 0.15, by, cw));
      nodes.push(C.place(C.cardEl(top(waste)), W / 2 + cw * 0.15, by, cw, 1));
      if (streak >= 2 || msg) {
        const lab = el('div.solo-label', { text: msg || ('Serie ' + streak) });
        lab.style.left = (W / 2 + cw * 1.6 + cw * 0.9) + 'px';
        lab.style.top = (by + ch * 0.35) + 'px';
        lab.style.fontSize = (cw * 0.24) + 'px';
        nodes.push(lab);
      }
      if (flash) nodes.find((n) => n.dataset.loc === flash)?.classList.add('shake');
      flash = null;
      st.paint(nodes);
    }
    return { render };
  }

  C.registerSolo({
    id: 'golf', name: 'Golf-Patience', accent: '#5aa02c', seconds: 240,
    icon: cardIcon('7', '8', '#5aa02c'),
    description: 'Lege Karten eins höher oder tiefer ab und räume alle sieben Reihen.',
    rules: [
      'Tippe die unterste Karte einer Spalte an, wenn sie eins höher oder tiefer ist als die Karte auf dem Ablagestapel.',
      'Geht nichts mehr, deckst du vom Stapel eine neue Karte auf.',
      'Jede Karte bringt 10 Punkte. Ab 3 Karten in Folge gibt es Bonuspunkte.',
      'Alles abgeräumt: Restzeit und übrige Stapelkarten zählen extra.',
    ],
    setup(st) {
      return chainGame(st, {
        wrap: false, allUp: true, grid: { w: 7.84, h: 2.2 },
        deal(d) {
          const out = [];
          for (let col = 0; col < 7; col++) for (let k = 0; k < 5; k++) {
            const c = d.pop(); c.up = true;
            out.push({ card: c, x: col * 1.14, y: k * 0.3, covers: k > 0 ? [col * 5 + k - 1] : [] });
          }
          return out;
        },
        score(streak) {
          const bonus = streak >= 3 ? (streak - 2) * 5 : 0;
          return { points: 10 + bonus, text: bonus ? 'Serie ' + streak + ' · +' + bonus : '' };
        },
      });
    },
  });

  C.registerSolo({
    id: 'drei-tuerme', name: 'Drei Türme', accent: '#7c5cff', seconds: 240,
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="16" fill="#7c5cff33"/>' +
      [[18, 30], [42, 30], [66, 30], [30, 50], [54, 50], [6, 50], [78, 50]].map(([x, y]) => '<rect x="' + x + '" y="' + y + '" width="18" height="26" rx="3" fill="#fbfaf6" stroke="#7c5cff" stroke-width="2"/>').join('') + '</svg>',
    description: 'Drei Kartentürme abbauen. Je länger die Serie und je schneller du bist, desto mehr Punkte.',
    rules: [
      'Tippe eine freie Karte an, die eins höher oder tiefer ist als die Karte auf dem Ablagestapel. Auf König folgt auch Ass.',
      'Verdeckte Karten drehen sich um, sobald sie frei liegen.',
      'Jede Karte in Folge zählt mehr: 10, 20, 30 … Wer schnell legt (unter 2 Sekunden), bekommt zusätzlich 5 Punkte.',
      'Eine Karte vom Stapel beendet die Serie.',
    ],
    setup(st) {
      return chainGame(st, {
        wrap: true, allUp: false, grid: { w: 10, h: 2.5 },
        deal(d) {
          const pos = [];
          for (let p = 0; p < 3; p++) pos.push([1.5 + 3 * p, 0]);
          for (let p = 0; p < 3; p++) pos.push([1 + 3 * p, 0.5], [2 + 3 * p, 0.5]);
          for (let i = 0; i < 9; i++) pos.push([0.5 + i, 1]);
          for (let i = 0; i < 10; i++) pos.push([i, 1.5]);
          const out = pos.map(([x, y]) => ({ card: d.pop(), x, y, covers: [] }));
          // wer liegt auf wem: Karte eine Reihe tiefer, horizontal überlappend
          out.forEach((o) => {
            out.forEach((u, j) => { if (u.y === o.y - 0.5 && Math.abs(u.x - o.x) <= 0.5) o.covers.push(j); });
          });
          return out;
        },
        score(streak, dt) {
          const fast = dt < 2000 && streak > 1 ? 5 : 0;
          return { points: 10 * streak + fast, text: streak > 1 ? '×' + streak + (fast ? ' · schnell +5' : '') : '' };
        },
      });
    },
  });

  /* -------------------------------------------------------------- Paare */
  C.registerSolo({
    id: 'paare', name: 'Paare', accent: '#e0559a', seconds: 180,
    icon: cardIcon('D', 'D', '#e0559a'),
    description: 'Räume Kartenpaare mit gleichem Wert ab, so schnell du kannst.',
    rules: [
      'Tippe zwei oben liegende Karten mit gleichem Wert an (z. B. zwei Damen). Sie verschwinden.',
      'Jedes Paar bringt 10 Punkte, schnelle Paare hintereinander geben Bonus.',
      'Gibt es kein Paar mehr, wird neu gemischt (−20 Punkte).',
      'Alles abgeräumt: Die Restzeit zählt als Bonus.',
    ],
    setup(st) {
      const d = C.deck(st.rng);
      let piles = [];
      function deal(cards) {
        piles = Array.from({ length: 8 }, () => []);
        cards.forEach((c, i) => { c.up = false; piles[i % 8].push(c); });
        piles.forEach((p) => { if (p.length) top(p).up = true; });
      }
      deal(d);
      let sel = null, lastT = 0, flash = null;
      const tops = () => piles.map((p, i) => (p.length ? i : -1)).filter((i) => i >= 0);
      function hasPair() {
        const rs = tops().map((i) => top(piles[i]).r);
        return rs.some((r, k) => rs.indexOf(r) !== k);
      }
      function check() {
        if (piles.every((p) => !p.length)) { st.add(timeBonus(st)); st.ctx.sound('win'); st.done('Geschafft!'); return; }
        if (!hasPair()) {
          const rest = st.rng.shuffle(piles.flat());
          deal(rest);
          st.add(-20);
          if (!hasPair()) check();
        }
      }
      st.tap(st.body, (e) => {
        const loc = locOf(e);
        if (!loc) { sel = null; render(); return; }
        const i = +loc.slice(2);
        if (!piles[i].length) return;
        if (sel === null || sel === i) { sel = sel === i ? null : i; st.ctx.sound('tap'); render(); return; }
        const a = top(piles[sel]), b = top(piles[i]);
        if (a.r === b.r) {
          piles[sel].pop(); piles[i].pop();
          [sel, i].forEach((k) => { if (piles[k].length) top(piles[k]).up = true; });
          const now = performance.now();
          st.add(10 + (now - lastT < 2500 ? 5 : 0));
          lastT = now;
          st.ctx.sound('good');
          sel = null;
          check();
        } else { flash = i; sel = null; st.ctx.sound('bad'); }
        render();
      });
      function render(W, H) {
        W = W || st.body.clientWidth; H = H || st.body.clientHeight;
        if (!W || !H) return;
        const cw = Math.min(W / 4.7, H / (2 * 1.4 * 1.45));
        const ch = cw * 1.4, gx = cw * 0.15;
        const ox = (W - (4 * cw + 3 * gx)) / 2, rowH = (H - 2 * ch * 1.25) / 3;
        const nodes = [];
        piles.forEach((p, i) => {
          const px = ox + (i % 4) * (cw + gx);
          const py = rowH + Math.floor(i / 4) * (ch * 1.25 + rowH);
          if (!p.length) { nodes.push(C.place(C.slotEl(), px, py, cw)); return; }
          p.forEach((c, k) => {
            const n = C.cardEl(c);
            if (k === p.length - 1) { n.dataset.loc = 'p:' + i; if (sel === i) n.classList.add('sel'); if (flash === i) n.classList.add('shake'); }
            nodes.push(C.place(n, px, py + k * ch * 0.04, cw, k + 1));
          });
        });
        flash = null;
        st.paint(nodes, { gone: true });
      }
      return { render };
    },
  });

  /* --------------------------------------------------------------- Elf */
  C.registerSolo({
    id: 'elf', name: 'Elf', accent: '#2f8fd6', seconds: 240,
    icon: cardIcon('5', '6', '#2f8fd6'),
    description: 'Finde Karten, die zusammen 11 ergeben, oder Bube, Dame und König.',
    rules: [
      'Tippe zwei Karten an, die zusammen 11 ergeben (Ass zählt 1), oder Bube, Dame und König zusammen.',
      'Die Karten verschwinden und werden vom Stapel ersetzt.',
      'Jede abgeräumte Karte bringt 10 Punkte.',
      'Geht der Stapel komplett auf, gibt es die Restzeit als Bonus.',
    ],
    setup(st) {
      const stock = C.deck(st.rng);
      const grid = Array.from({ length: 9 }, () => { const c = stock.pop(); c.up = true; return c; });
      let sel = [], flash = false;
      const val = (c) => c.r;
      function setOk(cards) {
        if (cards.length === 2) return cards.every((c) => c.r <= 10) && val(cards[0]) + val(cards[1]) === 11;
        if (cards.length === 3) { const rs = cards.map((c) => c.r).sort(); return rs.join() === '11,12,13'; }
        return false;
      }
      function possible(cards) {
        const faces = cards.filter((c) => c.r > 10);
        if (faces.length && faces.length !== cards.length) return false;
        if (faces.length) return new Set(faces.map((c) => c.r)).size === faces.length;
        return cards.length < 2 || setOk(cards);
      }
      function anySet() {
        const cs = grid.filter(Boolean);
        for (let a = 0; a < cs.length; a++) for (let b = a + 1; b < cs.length; b++) {
          if (setOk([cs[a], cs[b]])) return true;
          for (let c = b + 1; c < cs.length; c++) if (setOk([cs[a], cs[b], cs[c]])) return true;
        }
        return false;
      }
      function check() {
        if (grid.every((c) => !c)) { st.add(timeBonus(st)); st.ctx.sound('win'); st.done('Geschafft!'); return; }
        if (!anySet()) st.done('Keine Züge mehr');
      }
      st.tap(st.body, (e) => {
        const loc = locOf(e);
        if (!loc) { sel = []; render(); return; }
        const i = +loc.slice(2);
        if (!grid[i]) return;
        if (sel.includes(i)) { sel = sel.filter((k) => k !== i); render(); return; }
        const next = sel.concat(i);
        const cards = next.map((k) => grid[k]);
        if (setOk(cards)) {
          next.forEach((k) => { const c = stock.pop(); if (c) c.up = true; grid[k] = c || null; });
          st.add(10 * next.length);
          st.ctx.sound('good');
          sel = [];
          render();
          check();
          return;
        }
        if (!possible(cards)) { sel = []; flash = true; st.ctx.sound('bad'); render(); return; }
        sel = next;
        st.ctx.sound('tap');
        render();
      });
      function render(W, H) {
        W = W || st.body.clientWidth; H = H || st.body.clientHeight;
        if (!W || !H) return;
        const cw = Math.min(W / 5, H / (1.4 * 3.45));
        const ch = cw * 1.4, g = cw * 0.12;
        const total = 4 * cw + 3 * g + cw * 0.3;
        const ox = (W - total) / 2, oy = (H - (3 * ch + 2 * g)) / 2;
        const nodes = [];
        grid.forEach((c, i) => {
          const n = c ? C.cardEl(c) : C.slotEl();
          n.dataset.loc = 'g:' + i;
          if (sel.includes(i)) n.classList.add('sel');
          if (flash) n.classList.add('shake');
          nodes.push(C.place(n, ox + (i % 3) * (cw + g), oy + Math.floor(i / 3) * (ch + g), cw));
        });
        const sn = stock.length ? C.cardEl(stock[0], false) : C.slotEl('✕');
        if (stock.length) sn.appendChild(el('span.badge', { text: stock.length }));
        nodes.push(C.place(sn, ox + 3 * (cw + g) + cw * 0.3, oy + ch + g, cw));
        flash = false;
        st.paint(nodes, { gone: true });
      }
      return { render };
    },
  });
})();
