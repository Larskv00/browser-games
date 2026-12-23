/* Glück: Bingo (Zahlen markieren) und Fruchtwalzen (Walzen drehen, halten, Kombinationen sammeln). */
(function () {
  'use strict';
  const { el } = U;
  const svgBox = (bg, inner) => '<svg viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" rx="16" fill="' + bg + '"/>' + inner + '</svg>';

  /* ======================================================= Bingo */
  const LETTERS = ['B', 'I', 'N', 'G', 'O'];
  const BCOL = ['#1f86f0', '#e8283c', '#f2a10c', '#2fae3e', '#a03ce0'];
  function bingoCard(rng) {
    const cols = LETTERS.map((_, c) => rng.shuffle(Array.from({ length: 15 }, (__, k) => c * 15 + k + 1)).slice(0, 5));
    const card = [];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) card.push(r === 2 && c === 2 ? 0 : cols[c][r]);
    return card;
  }
  const LINES = (() => {
    const L = [];
    for (let i = 0; i < 5; i++) { L.push([0, 1, 2, 3, 4].map((k) => i * 5 + k)); L.push([0, 1, 2, 3, 4].map((k) => k * 5 + i)); }
    L.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
    return L;
  })();
  const hasLine = (marked) => LINES.some((l) => l.every((i) => marked[i]));

  Table.register({
    id: 'bingo', name: 'Bingo', category: 'Glück', accent: '#ff5fa2',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, cpu: true, layout: 'zones',
    icon: svgBox('#5a1a3a', Array.from({ length: 9 }, (_, i) => '<rect x="' + (18 + (i % 3) * 22) + '" y="' + (18 + Math.floor(i / 3) * 22) + '" width="20" height="20" rx="4" fill="' + ([0, 4, 8].includes(i) ? '#ff5fa2' : '#fbfaf6') + '"/>').join('') + '<text x="50" y="58" font-size="11" font-weight="900" text-anchor="middle" fill="#fff">42</text>'),
    description: 'Markiere die gezogenen Zahlen auf deiner Karte. Wer zuerst eine Reihe hat und Bingo ruft, gewinnt.',
    rules: [
      'Jeder hat eine eigene Karte mit 24 Zahlen und einem freien Feld in der Mitte.',
      'Alle paar Sekunden wird eine Zahl gezogen. Tippe sie auf deiner Karte an, um sie zu markieren.',
      'Hast du eine volle Reihe (waagerecht, senkrecht oder schräg), tippe schnell auf BINGO!',
      'Ein falsches Bingo sperrt den Knopf für 8 Sekunden. Wer zuerst richtig Bingo ruft, gewinnt.',
    ],
    start(ctx) {
      const DRAW_MS = 3500;
      const bag = ctx.rng.shuffle(Array.from({ length: 75 }, (_, i) => i + 1));
      const called = new Set();
      const history = [];
      let over = false;
      const st = ctx.zones.map((z, pi) => {
        const card = bingoCard(ctx.rng);
        const marked = card.map((v) => v === 0);
        const wrap = el('div.bn');
        const top = el('div.bn-top');
        const grid = el('div.bn-grid');
        LETTERS.forEach((l, k) => grid.appendChild(el('div.bn-l.kugel', { text: l, style: { '--bc': BCOL[k] } })));
        const cells = card.map((v, i) => { const c = el('div.bn-cell' + (v === 0 ? '.free' : ''), { 'data-i': i, text: v === 0 ? '★' : String(v) }); grid.appendChild(c); return c; });
        const btn = el('button.bn-btn', { text: 'BINGO!' });
        wrap.append(top, grid, btn);
        z.body.appendChild(wrap);
        const o = { pi, card, marked, cells, top, btn, lockUntil: 0 };
        ctx.tap(grid, (e) => {
          const c = e.target.closest('[data-i]');
          if (!c || over || ctx.players[pi].cpu) return;
          mark(o, +c.dataset.i);
        });
        ctx.tap(btn, () => { if (!ctx.players[pi].cpu) callBingo(o); });
        return o;
      });
      function mark(o, i) {
        const v = o.card[i];
        if (v === 0 || o.marked[i]) return;
        if (!called.has(v)) { ctx.sound('bad'); o.cells[i].classList.remove('shake'); void o.cells[i].offsetWidth; o.cells[i].classList.add('shake'); return; }
        o.marked[i] = true; ctx.sound('tap'); render();
      }
      function callBingo(o) {
        if (over) return;
        if (performance.now() < o.lockUntil) { ctx.sound('bad'); return; }
        if (hasLine(o.marked)) {
          over = true;
          ctx.sound('win');
          render();
          ctx.finish({ winners: [o.pi], scores: st.map((x) => x.marked.filter(Boolean).length - 1), unit: 'markiert', note: 'Nach ' + history.length + ' Zahlen' });
          return;
        }
        o.lockUntil = performance.now() + 8000;
        ctx.sound('bad');
        ctx.toast(ctx.players[o.pi].name + ': falscher Alarm!', 1200);
        render();
      }
      function draw() {
        if (over) return;
        if (!bag.length) { over = true; ctx.finish({ winners: [], note: 'Alle Zahlen gezogen' }); return; }
        const v = bag.pop();
        called.add(v); history.push(v);
        ctx.sound('flap');
        render(true);
        st.forEach((o) => {
          if (!ctx.players[o.pi].cpu) return;
          const i = o.card.indexOf(v);
          if (i < 0) return;
          ctx.after(700 + ctx.rng.int(1800), () => {
            if (over) return;
            mark(o, i);
            if (hasLine(o.marked)) ctx.after(500 + ctx.rng.int(1500), () => callBingo(o));
          });
        });
      }
      ctx.every(DRAW_MS, draw);
      ctx.every(500, () => render());
      function render(fresh) {
        const last = history[history.length - 1];
        st.forEach((o) => {
          const letter = last ? LETTERS[Math.floor((last - 1) / 15)] : '';
          o.top.replaceChildren(
            el('div.bn-ball.kugel' + (fresh ? '.fresh' : ''), { style: { '--bc': last ? BCOL[Math.floor((last - 1) / 15)] : '#8b94a6' } }, el('span', { text: last ? letter + ' ' : '' }), el('b', { text: last ? String(last) : '…' })),
            el('div.bn-hist', history.slice(-6, -1).reverse().map((h) => el('span.kugel', { text: String(h), style: { '--bc': BCOL[Math.floor((h - 1) / 15)] } }))));
          o.cells.forEach((c, i) => c.classList.toggle('on', o.marked[i]));
          const locked = performance.now() < o.lockUntil;
          o.btn.disabled = locked;
          o.btn.classList.toggle('ready', hasLine(o.marked));
          o.btn.textContent = locked ? 'gesperrt ' + Math.ceil((o.lockUntil - performance.now()) / 1000) + ' s' : 'BINGO!';
          ctx.setScore(o.pi, o.marked.filter(Boolean).length - 1);
          ctx.setStatus(o.pi, ctx.players[o.pi].cpu ? 'markiert…' : '');
        });
      }
      render();
      ctx.after(1200, draw);
    },
  });

  /* ======================================================= Fruchtwalzen */
  const FRUITS = ['🍒', '🍋', '🍊', '🍇', '🍉', '🔔'];
  const WILD = 6; // 🔥
  const SYM = FRUITS.concat(['🔥']);
  const VALUE = [1, 2, 3, 4, 5, 6];
  const ROWS = [
    { id: 'three', name: '3 gleiche', calc: (c) => (Math.max(...c) >= 3 ? 30 : 0) },
    { id: 'four', name: '4 gleiche', calc: (c) => (Math.max(...c) >= 4 ? 60 : 0) },
    { id: 'five', name: '5 gleiche 🔥', calc: (c) => (Math.max(...c) >= 5 ? 150 : 0) },
    { id: 'full', name: 'Full House', calc: (c) => { const s = c.filter((x) => x).sort((a, b) => b - a); return s[0] === 3 && s[1] === 2 ? 50 : 0; } },
    { id: 'pairs', name: 'Zwei Paare', calc: (c) => (c.filter((x) => x >= 2).length >= 2 || Math.max(...c) >= 4 ? 25 : 0) },
    { id: 'diff', name: 'Alle verschieden', calc: (c) => (c.every((x) => x <= 1) ? 40 : 0) },
    { id: 'cherry', name: '🍒 je 10', calc: (c) => c[0] * 10 },
    { id: 'bell', name: '🔔 je 15', calc: (c) => c[5] * 15 },
    { id: 'chance', name: 'Fruchtkorb', calc: (c) => c.reduce((a, x, i) => a + x * VALUE[i], 0) * 2 },
  ];
  /** Bestwert einer Reihe; Joker 🔥 werden bestmöglich verteilt. */
  function rowValue(row, reels) {
    const base = [0, 0, 0, 0, 0, 0];
    let wild = 0;
    reels.forEach((r) => { if (r === WILD) wild++; else base[r]++; });
    let best = 0;
    const go = (k, c) => {
      if (k === wild) { best = Math.max(best, row.calc(c)); return; }
      for (let f = 0; f < 6; f++) { c[f]++; go(k + 1, c); c[f]--; }
    };
    go(0, base.slice());
    return best;
  }
  const spinSym = (rng) => (rng() < 1 / 13 ? WILD : rng.int(6));

  Table.register({
    id: 'fruchtwalzen', name: 'Fruchtwalzen', category: 'Glück', accent: '#ff6a2b',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, cpu: true, layout: 'zones',
    icon: svgBox('#5a1f0c', [0, 1, 2].map((k) => '<rect x="' + (14 + k * 25) + '" y="24" width="22" height="52" rx="5" fill="#fbfaf6"/>').join('') + '<text x="25" y="58" font-size="15" text-anchor="middle">🍒</text><text x="50" y="58" font-size="15" text-anchor="middle">🔥</text><text x="75" y="58" font-size="15" text-anchor="middle">🍒</text>'),
    description: 'Drehe 5 Walzen bis zu dreimal, halte gute Früchte und trage Kombinationen in deinen Zettel ein. 🔥 ist ein Joker.',
    rules: [
      'Alle spielen gleichzeitig im eigenen Bereich. Tippe „Drehen“, die Walzen zeigen neue Früchte.',
      'Tippe Walzen an, um sie festzuhalten, und drehe die anderen nochmal (höchstens 3 Drehungen pro Zug).',
      'Trage das Ergebnis dann in eine freie Zeile deines Zettels ein. Die Vorschau zeigt, wie viele Punkte es gibt. 🔥 zählt als beliebige Frucht.',
      'Nach 9 Zügen ist der Zettel voll. Wer die meisten Punkte hat, gewinnt.',
    ],
    rowValue, ROWS,
    start(ctx) {
      const st = ctx.zones.map((z, pi) => {
        const wrap = el('div.fw');
        const reelsBox = el('div.fw-reels');
        const reels = [0, 1, 2, 3, 4].map((k) => { const r = el('div.fw-reel', { 'data-k': k }); reelsBox.appendChild(r); return r; });
        const spin = el('button.zone-btn.fw-spin', { text: 'Drehen' });
        const sheet = el('div.fw-sheet');
        const rowEls = ROWS.map((row, k) => { const r = el('button.fw-row', { 'data-r': k }, el('span', { rich: row.name }), el('b')); sheet.appendChild(r); return r; });
        wrap.append(reelsBox, spin, sheet);
        z.body.appendChild(wrap);
        const o = { pi, reels, reelsBox, spin, rowEls, vals: [null, null, null, null, null], held: [false, false, false, false, false], spins: 0, used: ROWS.map(() => null), score: 0, done: false, anim: false };
        ctx.tap(reelsBox, (e) => {
          const r = e.target.closest('[data-k]');
          if (!r || ctx.players[pi].cpu || o.done || o.spins === 0 || o.spins >= 3 || o.anim) return;
          o.held[+r.dataset.k] = !o.held[+r.dataset.k]; ctx.sound('tap'); render(o);
        });
        ctx.tap(spin, () => { if (!ctx.players[pi].cpu) doSpin(o); });
        ctx.tap(sheet, (e) => {
          const r = e.target.closest('[data-r]');
          if (!r || ctx.players[pi].cpu) return;
          take(o, +r.dataset.r);
        });
        return o;
      });
      function doSpin(o) {
        if (o.done || o.spins >= 3 || o.anim) return;
        o.spins++;
        o.anim = true;
        const rng = ctx.rng;
        o.vals = o.vals.map((v, k) => (o.held[k] && v != null ? v : spinSym(rng)));
        ctx.sound('flap');
        render(o, true);
        ctx.after(650, () => { o.anim = false; render(o); if (ctx.players[o.pi].cpu) cpuStep(o); });
      }
      function take(o, k) {
        if (o.done || o.spins === 0 || o.anim || o.used[k] != null) { ctx.sound('bad'); return; }
        const v = rowValue(ROWS[k], o.vals);
        o.used[k] = v; o.score += v;
        ctx.sound(v ? 'good' : 'drop');
        o.vals = [null, null, null, null, null]; o.held = o.held.map(() => false); o.spins = 0;
        if (o.used.every((x) => x != null)) {
          o.done = true;
          ctx.zones[o.pi].root.classList.add('finished');
          if (st.every((x) => x.done)) {
            const sc = st.map((x) => x.score);
            const best = Math.max(...sc);
            ctx.finish({ scores: sc, winners: sc.map((x, i) => (x === best ? i : -1)).filter((i) => i >= 0), unit: 'Punkte' });
          }
        }
        render(o);
        if (ctx.players[o.pi].cpu && !o.done) ctx.after(700, () => doSpin(o));
      }
      function cpuStep(o) {
        ctx.after(600, () => {
          if (o.done) return;
          const free = ROWS.map((_, k) => k).filter((k) => o.used[k] == null);
          const bestRow = free.reduce((a, k) => (rowValue(ROWS[k], o.vals) - k * 0.5 > rowValue(ROWS[a], o.vals) - a * 0.5 ? k : a), free[0]);
          const bv = rowValue(ROWS[bestRow], o.vals);
          if (o.spins >= 3 || bv >= 50) { take(o, bestRow); return; }
          // häufigste Frucht (und Joker) halten
          const cnt = [0, 0, 0, 0, 0, 0];
          o.vals.forEach((v) => { if (v < 6) cnt[v]++; });
          const top = cnt.indexOf(Math.max(...cnt));
          o.held = o.vals.map((v) => v === top || v === WILD);
          render(o);
          ctx.after(400, () => doSpin(o));
        });
      }
      function render(o, spinning) {
        o.reels.forEach((r, k) => {
          const v = o.vals[k];
          r.innerHTML = v == null ? '<span class="fw-q">?</span>' : Sym.h(SYM[v]);
          r.classList.toggle('held', o.held[k]);
          r.classList.toggle('spin', !!spinning && !o.held[k]);
        });
        o.spin.textContent = o.done ? 'Fertig' : o.spins >= 3 ? 'Eintragen!' : 'Drehen (' + (3 - o.spins) + ')';
        o.spin.disabled = o.done || o.spins >= 3;
        o.rowEls.forEach((r, k) => {
          const used = o.used[k] != null;
          const prev = !used && o.spins > 0 && !o.anim ? rowValue(ROWS[k], o.vals) : null;
          r.classList.toggle('used', used);
          r.classList.toggle('zero', prev === 0);
          r.lastChild.textContent = used ? String(o.used[k]) : prev != null ? '+' + prev : '';
        });
        ctx.setScore(o.pi, o.score);
        ctx.setStatus(o.pi, o.done ? 'fertig' : o.spins === 0 ? 'Drehen!' : o.spins < 3 ? 'Halten oder eintragen' : 'Zeile wählen');
      }
      st.forEach((o) => { render(o); if (ctx.players[o.pi].cpu) ctx.after(800 + ctx.rng.int(500), () => doSpin(o)); });
    },
  });
})();
