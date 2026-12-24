/* Glück: Bingo (Zahlen markieren) und Fruchtwalzen (echte Walzen aus js/core/reels.js, Kombinationen in den Zettel eintragen). */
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
  const PRIZE = [500, 300, 200, 100], LAST = 5;
  const hasLine = (marked) => LINES.some((l) => l.every((i) => marked[i]));

  Table.register({
    id: 'bingo', name: 'Bingo', category: 'Glück', accent: '#ff5fa2',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, cpu: true, layout: 'zones',
    icon: svgBox('#5a1a3a', Array.from({ length: 9 }, (_, i) => '<rect x="' + (18 + (i % 3) * 22) + '" y="' + (18 + Math.floor(i / 3) * 22) + '" width="20" height="20" rx="4" fill="' + ([0, 4, 8].includes(i) ? '#ff5fa2' : '#fbfaf6') + '"/>').join('') + '<text x="50" y="58" font-size="11" font-weight="900" text-anchor="middle" fill="#fff">42</text>'),
    description: 'Zwei Karten im Blick behalten: Markiere gezogene Zahlen, so schnell du kannst, und rufe Bingo.',
    rules: [
      'Jeder hat zwei Karten mit je 24 Zahlen und einem freien Feld in der Mitte.',
      'Alle paar Sekunden wird eine Zahl gezogen. Tippe sie auf deinen Karten an: sofort 100 Punkte, etwas später 50, danach noch 20.',
      'Hast du auf einer Karte eine volle Reihe (waagerecht, senkrecht oder schräg), tippe unter dieser Karte auf BINGO!',
      'Das erste Bingo der Runde bringt ' + PRIZE[0] + ' Punkte, die nächsten ' + PRIZE.slice(1).join(', ') + '. Danach werden nur noch ' + LAST + ' Zahlen gezogen.',
      'Ein falsches Bingo kostet 50 Punkte und sperrt den Knopf für 6 Sekunden.',
    ],
    start(ctx) {
      const DRAW_MS = 3800;
      const bag = ctx.rng.shuffle(Array.from({ length: 75 }, (_, i) => i + 1));
      const calledAt = new Map(), history = [], prizes = PRIZE.slice();
      let over = false, rest = -1, count = 0;
      const st = ctx.zones.map((z, pi) => {
        const o = { pi, score: 0, cards: [] };
        const wrap = el('div.bn'), top = el('div.bn-top');
        wrap.appendChild(top);
        for (let k = 0; k < 2; k++) {
          const nums = bingoCard(ctx.rng);
          const grid = el('div.bn-grid');
          LETTERS.forEach((l, i) => grid.appendChild(el('div.bn-l.kugel', { text: l, style: { '--bc': BCOL[i] } })));
          const cells = nums.map((v, i) => { const c = el('div.bn-cell' + (v === 0 ? '.free' : ''), { 'data-i': i, text: v === 0 ? '★' : String(v) }); grid.appendChild(c); return c; });
          const btn = el('button.bn-btn', { text: 'BINGO!' });
          const card = { k, nums, cells, btn, grid, marked: nums.map((v) => v === 0), lockUntil: 0, won: 0 };
          ctx.tap(grid, (e) => { const c = e.target.closest('[data-i]'); if (c && !over && !ctx.players[pi].cpu) mark(o, card, +c.dataset.i); });
          ctx.tap(btn, () => { if (!ctx.players[pi].cpu) callBingo(o, card); });
          wrap.appendChild(el('div.bn-card', { 'data-k': k }, grid, btn));
          o.cards.push(card);
        }
        z.body.appendChild(wrap);
        return Object.assign(o, { top });
      });
      function add(o, n, node) {
        o.score = Math.max(0, o.score + n);
        ctx.setScore(o.pi, o.score);
        if (node) ctx.fx.pop(node, (n > 0 ? '+' : '−') + Math.abs(n), { color: n > 0 ? '#ffe14a' : '#ff8a8a', size: n >= 200 ? 44 : 22 });
      }
      function mark(o, card, i) {
        const v = card.nums[i];
        if (v === 0 || card.marked[i]) return;
        if (!calledAt.has(v)) { ctx.sound('bad'); card.cells[i].classList.remove('shake'); void card.cells[i].offsetWidth; card.cells[i].classList.add('shake'); return; }
        const t = performance.now() - calledAt.get(v);
        card.marked[i] = true; ctx.sound('tap');
        add(o, t < 2600 ? 100 : t < DRAW_MS * 1.6 ? 50 : 20, card.cells[i]);
        render();
      }
      function callBingo(o, card) {
        if (over || card.won) return;
        if (performance.now() < card.lockUntil) { ctx.sound('bad'); return; }
        const line = LINES.find((l) => l.every((i) => card.marked[i]));
        if (!line) {
          card.lockUntil = performance.now() + 6000;
          ctx.sound('bad');
          add(o, -50, card.btn);
          render();
          return;
        }
        card.won = prizes.length > 1 ? prizes.shift() : prizes[0];
        count++;
        add(o, card.won, card.grid);
        ctx.sound('win');
        line.forEach((i, k) => ctx.after(k * 90, () => { card.cells[i].classList.add('win'); ctx.fx.burst(card.cells[i], { n: 10, kind: 'star', colors: ['#ffe14a', '#fff', BCOL[i % 5]], size: 7, speed: 280 }); }));
        ctx.toast(ctx.players[o.pi].name + ': Bingo! +' + card.won, 1300);
        if (rest < 0) rest = LAST;
        render();
        if (count === st.length * 2) stop();
      }
      function stop() {
        if (over) return;
        over = true;
        ctx.finish({ scores: st.map((o) => o.score), unit: 'Punkte', note: 'Nach ' + history.length + ' Zahlen, ' + count + ' Bingo.' });
      }
      function draw() {
        if (over) return;
        if (!bag.length || rest === 0) { stop(); return; }
        if (rest > 0) rest--;
        const v = bag.pop();
        calledAt.set(v, performance.now()); history.push(v);
        ctx.sound('flap');
        render(true);
        st.forEach((o) => {
          if (!ctx.players[o.pi].cpu) return;
          o.cards.forEach((card, k) => {
            const i = card.nums.indexOf(v);
            if (i < 0) return;
            ctx.after(1000 + k * 600 + ctx.rng.int(2800), () => {
              if (over) return;
              mark(o, card, i);
              if (!card.won && hasLine(card.marked)) ctx.after(600 + ctx.rng.int(1800), () => callBingo(o, card));
            });
          });
        });
      }
      ctx.every(DRAW_MS, draw);
      ctx.every(500, () => render());
      function render(fresh) {
        const last = history[history.length - 1];
        const now = performance.now();
        st.forEach((o) => {
          if (fresh || !o.top.firstChild) {
            const letter = last ? LETTERS[Math.floor((last - 1) / 15)] : '';
            o.top.replaceChildren(
              el('div.bn-ball.kugel' + (fresh ? '.fresh' : ''), { style: { '--bc': last ? BCOL[Math.floor((last - 1) / 15)] : '#8b94a6' } }, el('span', { text: last ? letter + ' ' : '' }), el('b', { text: last ? String(last) : '…' })),
              el('div.bn-hist', history.slice(-6, -1).reverse().map((h) => el('span.kugel', { text: String(h), style: { '--bc': BCOL[Math.floor((h - 1) / 15)] } }))),
              el('div.bn-rest', { text: rest < 0 ? 'Zahl ' + history.length : rest === 0 ? 'Letzte Zahl!' : 'Noch ' + rest + (rest === 1 ? ' Zahl' : ' Zahlen') }));
          }
          o.cards.forEach((card) => {
            card.cells.forEach((c, i) => c.classList.toggle('on', card.marked[i]));
            const locked = now < card.lockUntil, ready = !card.won && hasLine(card.marked);
            card.btn.disabled = locked || !!card.won;
            card.btn.classList.toggle('ready', ready);
            card.btn.classList.toggle('won', !!card.won);
            card.btn.textContent = card.won ? 'Bingo! +' + card.won : locked ? 'gesperrt ' + Math.ceil((card.lockUntil - now) / 1000) + ' s' : 'BINGO!';
          });
          ctx.setStatus(o.pi, ctx.players[o.pi].cpu ? 'markiert…' : '');
        });
      }
      st.forEach((o) => ctx.setScore(o.pi, 0));
      render();
      ctx.after(1200, draw);
    },
  });

  /* ======================================================= Fruchtwalzen */
  const FRUITS = ['🍒', '🍋', '🍊', '🍇', '🍉', '🔔', '7️⃣'];
  const CHERRY = 0, BELL = 5, SEVEN = 6, JOKERS = 5;
  const sorted = (c) => c.filter((x) => x).sort((a, b) => b - a);
  /** Zeilen des Zettels: c = Anzahl je Symbol auf der Mittellinie. 0 = nicht erfüllt. */
  const ROWS = [
    { id: 'pairs', name: 'Zwei Paare', info: '20', par: 14, calc: (c) => (c.filter((x) => x >= 2).length === 2 ? 20 : 0) },
    { id: 'three', name: '3 gleiche', info: '30', par: 24, calc: (c) => (Math.max(...c) >= 3 ? 30 : 0) },
    { id: 'diff', name: '5 verschiedene', info: '40', par: 26, calc: (c) => (Math.max(...c) === 1 ? 40 : 0) },
    { id: 'full', name: 'Full House', info: '50', par: 22, calc: (c) => (sorted(c).join() === '3,2' ? 50 : 0) },
    { id: 'four', name: '4 gleiche', info: '70', par: 26, calc: (c) => (Math.max(...c) >= 4 ? 70 : 0) },
    { id: 'five', name: '5 gleiche', info: '150', par: 16, calc: (c) => (Math.max(...c) === 5 ? 150 : 0) },
    { id: 'cherry', name: '🍒 je 10', info: '', par: 21, calc: (c) => c[CHERRY] * 10 },
    { id: 'bell', name: '🔔 je 15', info: '', par: 30, calc: (c) => c[BELL] * 15 },
    { id: 'seven', name: '7️⃣ je 20', info: '', par: 40, calc: (c) => c[SEVEN] * 20 },
    { id: 'basket', name: 'Obstkorb', info: '', par: 19, calc: (c) => c.reduce((a, x, i) => a + x * (i + 1), 0) },
  ];
  /** Punkte einer Zeile für fünf Symbole, 0 wenn die Kombination nicht liegt. Nieten (blank) zählen nie mit. */
  const countOf = (vals, blank) => { const c = Array(7).fill(0); vals.forEach((v) => { if (v !== blank) c[v]++; }); return c; };
  const rowValue = (row, vals, blank) => row.calc(countOf(vals, blank));

  /* ---------- Symbolwalzen: Nieten, höchstens zwei halten, Zeitbonus ---------- */
  const SIGNS = ['⭐', '❤', '🌙', '👑', '🍀', '🔔', '✖'];
  const SIGN_ROWS = [0, 1, 2, 3, 4, 5].map((i) => ({ id: 's' + i, name: SIGNS[i] + ' je 10', info: '', par: 19, calc: (c) => c[i] * 10 })).concat([
    { id: 'three', name: 'Drilling', info: '30', par: 22, calc: (c) => (Math.max(...c) >= 3 ? 30 : 0) },
    { id: 'full', name: 'Full House', info: '50', par: 16, calc: (c) => (sorted(c).join() === '3,2' ? 50 : 0) },
    { id: 'four', name: 'Vierling', info: '70', par: 18, calc: (c) => (Math.max(...c) >= 4 ? 70 : 0) },
    { id: 'diff', name: '5 verschiedene', info: '40', par: 20, calc: (c) => (c.reduce((a, b) => a + b, 0) === 5 && Math.max(...c) === 1 ? 40 : 0) },
  ]);

  slotGame({
    symbols: FRUITS, rows: ROWS, jokers: JOKERS, maxHold: 4,
    id: 'fruchtwalzen', name: 'Fruchtwalzen', category: 'Glück', accent: '#ff6a2b',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, cpu: true, layout: 'zones',
    icon: svgBox('#5a1f0c', [0, 1, 2].map((k) => '<rect x="' + (14 + k * 25) + '" y="24" width="22" height="52" rx="5" fill="#fbfaf6"/>').join('') + '<text x="25" y="58" font-size="15" text-anchor="middle">🍒</text><text x="50" y="58" font-size="15" text-anchor="middle">🔔</text><text x="75" y="58" font-size="15" text-anchor="middle">🍒</text>'),
    description: 'Drehe fünf Walzen bis zu dreimal, halte gute Früchte und trage echte Kombinationen in deinen Zettel ein.',
    rules: [
      'Alle spielen gleichzeitig. Tippe auf „Drehen“. Es zählt nur die mittlere Reihe.',
      'Tippe in die Mitte einer Walze, um sie zu halten, und drehe die anderen noch bis zu zweimal.',
      'Tippe oben oder unten auf eine Walze, dann schiebt ein Joker sie eine Stufe weiter. Du hast 5 Joker je Runde.',
      'Eintragen kannst du nur, was wirklich liegt: Ein Full House braucht drei gleiche und ein Paar. Passt nichts, streichst du eine Zeile.',
      'Nach 10 Zügen ist der Zettel voll und die nächste Runde beginnt. Am Ende zählen die Punkte aller Runden.',
    ],
    rowValue, ROWS,
  });
  slotGame({
    symbols: SIGNS, rows: SIGN_ROWS, jokers: 0, maxHold: 2, blank: 6, seconds: 25,
    id: 'symbolwuerfel', name: 'Symbolwalzen', category: 'Glück', accent: '#c04bd6',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, cpu: true, layout: 'zones',
    icon: svgBox('#4a0f7a', [0, 1, 2].map((k) => '<rect x="' + (14 + k * 25) + '" y="24" width="22" height="52" rx="5" fill="#fbfaf6"/>').join('') + '<text x="25" y="58" font-size="15" text-anchor="middle">⭐</text><text x="50" y="58" font-size="15" text-anchor="middle">🌙</text><text x="75" y="58" font-size="15" text-anchor="middle">👑</text>'),
    description: 'Fünf Walzen mit Glückssymbolen und Nieten. Du darfst nur zwei halten, und wer schnell ist, bekommt Zeitbonus.',
    rules: [
      'Drehe die Walzen bis zu dreimal. Es zählt nur die mittlere Reihe, ein ✖ ist eine Niete.',
      'Tippe auf eine Walze, um sie zu halten. Mehr als zwei gleichzeitig gehen nicht.',
      'Trage eine Kombination ein, die wirklich liegt. Passt nichts, streichst du eine Zeile.',
      'Jeder Zug hat 25 Sekunden. Für je 5 übrige Sekunden gibt es 1 Punkt extra, wenn du etwas einträgst.',
      'Nach 10 Zügen ist der Zettel voll und die nächste Runde beginnt.',
    ],
  });

  /** Gemeinsamer Ablauf beider Walzenspiele. */
  function slotGame(cfg) {
    const ROWS = cfg.rows, count = (v) => countOf(v, cfg.blank), worth = (k, v) => rowValue(ROWS[k], v, cfg.blank);
    Table.register(Object.assign({}, cfg, { start }));
    function start(ctx) {
      const st = ctx.zones.map((z, pi) => {
        const set = Reels.make(ctx, { symbols: cfg.symbols });
        const spin = el('button.zone-btn.fw-spin', { 'data-action': 'spin' });
        const jokers = el('div.fw-jokers'), clock = el('div.fw-clock', el('i'), el('span'));
        const sheet = el('div.fw-sheet');
        const rowEls = ROWS.map((row, k) => { const r = el('button.fw-row', { 'data-r': k }, el('span', { rich: row.name }), el('i', { text: row.info }), el('b')); sheet.appendChild(r); return r; });
        const strike = el('button.fw-strike', { 'data-strike': '', text: 'Zeile streichen' });
        sheet.appendChild(strike);
        z.body.appendChild(el('div.fw', el('div.fw-machine', set.root, el('div.fw-foot', cfg.jokers ? jokers : clock, spin)), sheet));
        const o = { pi, cpu: ctx.players[pi].cpu, reels: set.reels, spin, jokers, rowEls, strike, held: Array(5).fill(false), moved: Array(5).fill(0), joker: cfg.jokers, spins: 0, clock, t0: performance.now(), used: ROWS.map(() => null), score: 0, done: false, anim: false, cross: false };
        ctx.tap(set.root, (e) => {
          const r = e.target.closest('[data-k]');
          if (!r || o.cpu || o.done || o.spins === 0 || o.anim) return;
          const b = r.getBoundingClientRect(), rot = ctx.seatRot(pi), [, dy] = U.unrotate(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2, rot);
          const h = rot % 180 ? b.width : b.height, k = +r.dataset.k;
          if (cfg.jokers && Math.abs(dy) > h / 6) push(o, k, dy > 0 ? 1 : -1); else hold(o, k);
        });
        ctx.tap(spin, () => { if (!o.cpu) doSpin(o); });
        ctx.tap(sheet, (e) => {
          if (o.cpu || o.done || o.anim) return;
          if (e.target.closest('[data-strike]')) { if (o.spins) { o.cross = !o.cross; ctx.sound('tap'); render(o); } return; }
          const r = e.target.closest('[data-r]');
          if (r) take(o, +r.dataset.r);
        });
        return o;
      });
      const vals = (o) => o.reels.map((r) => r.value());
      const free = (o) => ROWS.map((_, k) => k).filter((k) => o.used[k] == null);
      const fits = (o) => free(o).filter((k) => worth(k, vals(o)) > 0);

      function hold(o, k) {
        if (o.spins >= 3) return;
        if (!o.held[k] && o.held.filter(Boolean).length >= cfg.maxHold) { ctx.sound('bad'); ctx.fx.shake(o.reels[k].el); return; }
        o.held[k] = !o.held[k]; ctx.sound('tap'); render(o);
      }
      /** Joker: Walze eine Stufe schieben. Zurückschieben im selben Zug gibt den Joker zurück. */
      function push(o, k, d) {
        const cost = Math.abs(o.moved[k] + d) - Math.abs(o.moved[k]);
        if (o.joker < cost) { ctx.sound('bad'); ctx.fx.shake(o.jokers); return false; }
        o.joker -= cost; o.moved[k] += d; o.anim = true;
        ctx.sound('flap');
        render(o);
        o.reels[k].nudge(d, () => { o.anim = false; render(o); });
        return true;
      }
      function doSpin(o) {
        if (o.done || o.spins >= 3 || o.anim || o.held.every(Boolean)) return;
        o.spins++; o.anim = true; o.cross = false;
        o.moved.fill(0);
        ctx.sound('flap');
        render(o);
        const go = o.reels.filter((_, k) => !o.held[k]);
        let left = go.length;
        go.forEach((r, i) => r.spin(750 + i * 210, ctx.rng, () => {
          ctx.sound('tap');
          Fx.bump(r.el);
          if (--left) return;
          o.anim = false;
          render(o);
          const big = Math.max(...count(vals(o)));
          if (big >= 4) { ctx.sound('good'); ctx.fx.burst(r.el, { n: 26, kind: 'star', colors: ['#ffe14a', '#ff8a2a', '#fff'], size: 8, speed: 420 }); }
          if (o.cpu) ctx.after(650, () => cpuStep(o));
        }));
      }
      function take(o, k) {
        if (o.done || o.spins === 0 || o.anim || o.used[k] != null) { ctx.sound('bad'); return; }
        const v = worth(k, vals(o));
        if (!v && !o.cross) { ctx.sound('bad'); ctx.fx.shake(o.rowEls[k]); return; }
        const pts = o.cross ? 0 : v + (cfg.seconds ? Math.floor(timeLeft(o) / 5) : 0);
        o.used[k] = pts; o.score += pts;
        ctx.sound(pts ? 'good' : 'drop');
        if (pts) ctx.fx.pop(o.reels[2].el, '+' + pts, { size: pts >= 70 ? 60 : 42, color: '#ffe14a' });
        if (pts >= 50) ctx.fx.burst(o.rowEls[k], { n: 24, kind: 'star', colors: ['#ffe14a', '#ff8a2a', '#fff'], speed: 360 });
        o.held.fill(false); o.moved.fill(0); o.spins = 0; o.cross = false; o.t0 = performance.now();
        if (o.used.every((x) => x != null)) { o.done = true; ctx.zones[o.pi].root.classList.add('finished'); }
        render(o);
        if (st.every((x) => x.done)) { ctx.finish({ scores: st.map((x) => x.score), unit: 'Punkte' }); return; }
        if (o.cpu && !o.done) ctx.after(700, () => doSpin(o));
      }

      const timeLeft = (o) => Math.max(0, cfg.seconds - (performance.now() - o.t0) / 1000);
      if (cfg.seconds) ctx.every(200, () => st.forEach((o) => {
        const left = o.done ? 0 : timeLeft(o);
        o.clock.firstChild.style.transform = 'scaleX(' + left / cfg.seconds + ')';
        o.clock.lastChild.textContent = o.done ? '' : Math.ceil(left) + ' s';
        o.clock.classList.toggle('low', left < 6);
        if (left > 0 || o.done || o.anim) return;
        // Zeit um: beste Zeile nehmen oder die billigste streichen
        if (!o.spins) { doSpin(o); return; }
        const b = bestOf(o, vals(o)), row = b.k >= 0 ? b.k : cheap(o);
        o.cross = b.k < 0;
        take(o, row);
      }));

      /* ---------- Computer ---------- */
      const cheap = (o) => free(o).reduce((a, k) => (ROWS[k].par < ROWS[a].par ? k : a));
      const bestOf = (o, v) => free(o).reduce((a, k) => { const w = worth(k, v), g = w ? w - ROWS[k].par : -99; return g > a.g ? { k, g } : a; }, { k: -1, g: -99 });
      function cpuStep(o) {
        if (o.done || o.anim) return;
        const now = vals(o), b = bestOf(o, now);
        if (o.spins >= 3 || b.g >= 24) {
          // lohnt sich ein Joker?
          if (o.joker > 0) {
            let top = null;
            o.reels.forEach((r, k) => [-1, 1].forEach((d) => {
              const v = now.slice(); v[k] = r.near(d);
              const g = bestOf(o, v).g - b.g - 9;
              if (g > 0 && (!top || g > top.g)) top = { k, d, g };
            }));
            if (top && push(o, top.k, top.d)) { ctx.after(800, () => cpuStep(o)); return; }
          }
          if (b.k >= 0) { take(o, b.k); return; }
          o.cross = true;
          take(o, cheap(o));
          return;
        }
        // Halten: häufigstes Symbol, das noch etwas bringt; sonst Paare oder lauter verschiedene
        const c = count(now), want = free(o).map((k) => ROWS[k].id), pairs = c.map((x, i) => (x >= 2 ? i : -1)).filter((i) => i >= 0);
        const single = (i) => (cfg.blank == null ? { [CHERRY]: 'cherry', [BELL]: 'bell', [SEVEN]: 'seven' }[i] : 's' + i);
        const useful = c.map((x, i) => (x ? x * 10 + (want.includes(single(i)) ? 14 + x * 6 : 0) + (x >= 2 && (want.includes('three') || want.includes('four') || want.includes('five')) ? 12 : 0) : -1));
        const top = useful.indexOf(Math.max(...useful));
        let keep = (v) => v === top;
        if (pairs.length === 2 && cfg.maxHold > 3 && (want.includes('full') || want.includes('pairs'))) keep = (v) => pairs.includes(v);
        else if (want.includes('diff') && useful[top] < 34) { const seen = new Set([cfg.blank]); keep = (v) => !seen.has(v) && !!seen.add(v); }
        o.held = now.map((v) => !!keep(v));
        for (let k = 4; o.held.filter(Boolean).length > cfg.maxHold; k--) o.held[k] = false;
        render(o);
        ctx.after(500, () => doSpin(o));
      }

      function render(o) {
        const live = o.spins > 0 && !o.anim, now = live ? vals(o) : null, c = now ? count(now) : null, ok = live ? fits(o) : [];
        // Nach dem letzten Dreh ohne passende Zeile bleibt nur Streichen (oder ein Joker)
        const stuck = live && o.spins >= 3 && !ok.length;
        if (stuck && !o.cpu) o.cross = true;
        o.reels.forEach((r, k) => {
          r.el.classList.toggle('held', o.held[k]);
          r.el.classList.toggle('match', !!c && c[now[k]] >= 2);
          r.el.classList.toggle('arrows', live && !o.done && o.joker > 0 && !o.cpu);
        });
        o.jokers.replaceChildren(el('span', { text: 'Joker' }), ...Array.from({ length: cfg.jokers }, (_, i) => el('i' + (i < o.joker ? '' : '.off'), { html: Sym.h('⭐') })));
        o.spin.textContent = o.done ? 'Fertig' : o.spins >= 3 ? 'Eintragen' : o.spins ? 'Nochmal (' + (3 - o.spins) + ')' : 'Drehen';
        o.spin.disabled = o.done || o.spins >= 3 || o.anim || o.held.every(Boolean);
        o.rowEls.forEach((r, k) => {
          const used = o.used[k] != null, v = live && !used ? worth(k, now) : 0;
          r.classList.toggle('used', used);
          r.classList.toggle('can', v > 0 && !o.cross);
          r.classList.toggle('cross', !used && o.cross);
          r.lastChild.textContent = used ? (o.used[k] || '–') : o.cross ? '✕' : v ? '+' + v : '';
        });
        o.strike.classList.toggle('on', o.cross);
        o.strike.disabled = !live || o.done;
        o.strike.textContent = o.cross ? (stuck ? 'Streiche eine Zeile' : 'Doch nicht streichen') : 'Zeile streichen';
        ctx.setScore(o.pi, o.score);
        ctx.setStatus(o.pi, o.done ? 'Zettel voll' : 'Zug ' + Math.min(ROWS.length, o.used.filter((x) => x != null).length + 1) + ' von ' + ROWS.length);
      }
      st.forEach((o) => { render(o); if (o.cpu) ctx.after(900 + ctx.rng.int(500), () => doSpin(o)); });
    }
  }
})();
