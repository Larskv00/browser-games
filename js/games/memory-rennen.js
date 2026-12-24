/* Memory-Rennen: gemeinsames Kartenfeld, reihum zwei Karten aufdecken. Jede Runde liegt ein größeres Feld aus. */
(function () {
  'use strict';
  const SYMBOLS = ['🍋', '🍉', '🍇', '🍒', '🥝', '🍍', '🥥', '🍑', '🌶️', '🍄', '🥕', '🌽', '🍓', '🫐', '🥨', '🍩', '🧁', '🍭', '🌵', '🌻', '🐼', '🦊', '🐸', '🐧', '🦉'];
  const LEVELS = [5, 8, 10, 12, 15, 18, 20, 24]; // Paare je Runde
  const TURN = 12, PAIR = 10, STREAK = 5;

  Table.register({
    id: 'memory-rennen',
    name: 'Memory-Rennen',
    category: 'Puzzle',
    accent: '#f15bb5',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, cpu: true,
    layout: 'board',
    icon: '<svg viewBox="0 0 100 100"><rect x="10" y="14" width="36" height="46" rx="8" fill="#f15bb5" transform="rotate(-10 28 37)"/>' +
      '<rect x="40" y="30" width="36" height="46" rx="8" fill="#fff"/><text x="58" y="62" font-size="24" text-anchor="middle">🍒</text>' +
      '<path d="M22 30l8 6-8 6" stroke="#fff" stroke-width="4" fill="none" transform="rotate(-10 28 37)"/></svg>',
    description: 'Alle suchen am selben Kartenfeld nach Paaren. Mit jeder Runde wird das Feld größer.',
    rules: [
      'Wer dran ist, deckt zwei Karten auf. Dafür hast du ' + TURN + ' Sekunden.',
      'Ein Paar bringt ' + PAIR + ' Punkte und du bist gleich nochmal dran. Jedes weitere Paar am Stück bringt ' + STREAK + ' Punkte mehr.',
      'Passen die Karten nicht zusammen, werden sie wieder verdeckt und der Nächste ist dran.',
      'Sind alle Paare weg, endet die Runde. Runde 1 beginnt mit 10 Karten, danach liegen immer mehr aus.',
    ],

    start(ctx) {
      const { el, rng } = ctx, n = ctx.players.length;
      const pairs = ctx.rounds === 1 && ctx.round === 1 ? 12 : LEVELS[Math.min(LEVELS.length, ctx.round) - 1];
      const scores = ctx.players.map(() => 0);
      const syms = rng.shuffle(SYMBOLS.slice()).slice(0, pairs);
      const grid = el('div.mem-grid.shared');
      ctx.center.appendChild(grid);
      const cards = rng.shuffle(syms.concat(syms)).map((sym, idx) => {
        const node = el('div.mem-card.deal', { 'data-idx': idx, style: { '--i': idx } }, el('div.mem-face.back'), el('div.mem-face.front', { rich: sym }));
        const c = { sym, idx, el: node, done: false, up: false };
        ctx.tap(node, () => { if (!ctx.players[turn].cpu) flip(c); });
        grid.appendChild(node);
        return c;
      });
      ctx.after(1200, () => cards.forEach((c) => c.el.classList.remove('deal')));

      let turn = (ctx.round - 1) % n, open = [], busy = false, streak = 0;
      const seen = new Map(); // was der Computer sich gemerkt hat: Kartenplatz -> Symbol

      const fit = () => {
        const w = ctx.center.clientWidth * 0.96, h = ctx.center.clientHeight * 0.96, N = cards.length, gap = 0.1;
        let best = { s: 0 };
        for (let cols = 2; cols <= N; cols++) {
          const rows = Math.ceil(N / cols);
          const s = Math.min(w / (cols + gap * (cols - 1)), h / (rows + gap * (rows - 1)));
          // möglichst volle Reihen bevorzugen
          const q = s * (N % cols ? 0.93 : 1);
          if (q > best.s) best = { s: q, size: s, cols, rows };
        }
        const s = Math.min(best.size, h * 0.34);
        Object.assign(grid.style, { gridTemplateColumns: 'repeat(' + best.cols + ',' + s + 'px)', gridAutoRows: s + 'px', gap: s * gap + 'px', fontSize: s * 0.5 + 'px' });
      };
      fit();
      const ro = new ResizeObserver(fit);
      ro.observe(ctx.center);

      function flip(c, auto) {
        if (busy || c.done || c.up || ctx.over) return;
        c.up = true; c.el.classList.add('up');
        open.push(c);
        if (rng() < 0.82) seen.set(c.idx, c.sym);
        ctx.sound('tap');
        if (open.length < 2) return;
        busy = true;
        ctx.turnTimer(null);
        const [a, b] = open;
        ctx.after(auto ? 700 : 480, () => (a.sym === b.sym ? hit(a, b) : miss(a, b)));
      }
      function hit(a, b) {
        const pts = PAIR + STREAK * streak++;
        scores[turn] += pts;
        a.done = b.done = true;
        ctx.sound('good');
        const [tx, ty] = Fx.at(ctx.stage, ctx.bars[turn].root);
        [a, b].forEach((c) => {
          seen.delete(c.idx);
          ctx.fx.burst(c.el, { n: 14, kind: 'star', colors: ['#fff', '#ffe14a', ctx.players[turn].color], size: 7, speed: 300 });
          // Karte fliegt zum Platz des Finders
          const [x, y] = Fx.at(ctx.stage, c.el);
          c.el.style.setProperty('--dx', tx - x + 'px'); c.el.style.setProperty('--dy', ty - y + 'px');
          c.el.classList.add('gone');
        });
        ctx.setScore(turn, scores[turn]);
        open = [];
        ctx.after(420, () => {
          busy = false;
          if (cards.every((c) => c.done)) { ctx.setActive(null); ctx.finish({ scores: scores.slice(), unit: 'Punkte' }); return; }
          begin();
        });
      }
      function miss(a, b) {
        ctx.sound('bad');
        ctx.after(520, () => {
          [a, b].forEach((c) => { c.up = false; c.el.classList.remove('up'); });
          open = []; busy = false; streak = 0;
          turn = (turn + 1) % n;
          begin();
        });
      }
      function timeout() {
        if (busy) return;
        ctx.sound('bad');
        ctx.toast('Zeit um!', 900);
        open.forEach((c) => { c.up = false; c.el.classList.remove('up'); });
        open = []; streak = 0;
        turn = (turn + 1) % n;
        begin();
      }
      function begin() {
        ctx.setActive(turn);
        ctx.players.forEach((p, i) => ctx.setStatus(i, i !== turn ? '' : streak ? 'Paar! Gleich nochmal' : p.cpu ? 'ist dran …' : 'Decke zwei Karten auf'));
        grid.style.setProperty('--turn', ctx.players[turn].color);
        if (ctx.players[turn].cpu) { ctx.after(750, cpu1); return; }
        ctx.turnTimer(turn, TURN, timeout);
      }
      const free = () => cards.filter((c) => !c.done && !c.up);
      const known = (c) => seen.has(c.idx);
      function cpu1() {
        const f = free();
        const pair = f.find((c) => known(c) && f.some((d) => d !== c && known(d) && d.sym === c.sym));
        const fresh = f.filter((c) => !known(c));
        flip(pair || rng.pick(fresh.length ? fresh : f), true);
        ctx.after(800, cpu2);
      }
      function cpu2() {
        const a = open[0];
        if (!a || open.length > 1) return;
        const f = free(), mate = f.find((c) => known(c) && c.sym === a.sym), fresh = f.filter((c) => !known(c));
        flip(mate || rng.pick(fresh.length ? fresh : f), true);
      }

      ctx.players.forEach((_, i) => ctx.setScore(i, 0));
      ctx.after(700, begin);
      return { destroy() { ro.disconnect(); } };
    },
  });
})();
