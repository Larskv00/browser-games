/* Pharaonenschatz: gemeinsames 8×8-Feld, reihum einen Stein vom Rand einschieben, Dreierlinien räumen ab. */
(function () {
  'use strict';
  const G = Grid, N = 8;
  const SYM = ['🏺', '🪲', '👁️', '🐍', '🔱', '☀️'], VAL = [10, 15, 20, 25, 30, 40];
  const TINT = ['#d2691e', '#2aa36b', '#2f7fd6', '#8bbf2a', '#c0392b', '#f0a500'];
  const TURNS = 10, SECONDS = 20;
  const DIR = { down: [1, 0], up: [-1, 0], right: [0, 1], left: [0, -1] };

  /** Schiebt t am Rand ein, gibt den herausgefallenen Stein zurück. edge: down = von oben nach unten. */
  function push(g, edge, i, t) {
    let out;
    if (edge === 'down') { out = g[N - 1][i]; for (let r = N - 1; r > 0; r--) g[r][i] = g[r - 1][i]; g[0][i] = t; }
    if (edge === 'up') { out = g[0][i]; for (let r = 0; r < N - 1; r++) g[r][i] = g[r + 1][i]; g[N - 1][i] = t; }
    if (edge === 'right') { out = g[i].pop(); g[i].unshift(t); }
    if (edge === 'left') { out = g[i].shift(); g[i].push(t); }
    return out;
  }
  /** Punkte einer Linie: Wert je Stein, längere Linien zählen doppelt und dreifach. */
  const worth = (k, len) => VAL[k] * len * (len >= 5 ? 3 : len === 4 ? 2 : 1);

  Table.register({
    id: 'pharaonenschatz', name: 'Pharaonenschatz', category: 'Puzzle', accent: '#d9a441',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, cpu: true, layout: 'board',
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="16" fill="#d9a44133"/><path d="M50 16L84 80H16z" fill="#d9a441"/><path d="M50 16L84 80H50z" fill="#b8862b"/><text x="50" y="72" font-size="22" text-anchor="middle">👁️</text></svg>',
    description: 'Schiebt reihum Steintafeln ins gemeinsame Feld und bringt drei gleiche Zeichen in eine Linie.',
    rules: [
      'Alle spielen auf einem Feld. Wer dran ist, hat eine Steintafel in der Hand und schiebt sie an einem der Pfeile am Rand hinein.',
      'Die ganze Reihe rückt ein Feld weiter, am anderen Ende fällt eine Tafel heraus.',
      'Drei gleiche Zeichen in einer Linie verschwinden und bringen Punkte: ' + SYM.map((s, i) => s + ' ' + VAL[i]).join(', ') + ' je Tafel.',
      'Vier in einer Linie zählen doppelt, fünf dreifach. Von oben rutschen neue Tafeln nach, Kettenreaktionen zählen jedes Mal mehr.',
      'Jeder ist ' + TURNS + '-mal dran und hat dafür je ' + SECONDS + ' Sekunden.',
    ],
    start(ctx) {
      const { el, rng } = ctx, n = ctx.players.length;
      const make = () => ({ id: G.id(), k: rng.int(SYM.length) });
      let g;
      do g = Array.from({ length: N }, () => Array.from({ length: N }, make)); while (G.lines(g).length);
      const scores = ctx.players.map(() => 0), hand = ctx.players.map(make), best = ctx.players.map(() => 0);
      let turn = (ctx.round - 1) % n, left = TURNS * n, busy = true, from = new Map();

      const box = el('div.ph-box'), field = el('div.ph-field');
      box.appendChild(field);
      ctx.center.appendChild(box);
      const v = G.view(field);
      const arrows = [];
      Object.keys(DIR).forEach((edge) => {
        for (let i = 0; i < N; i++) {
          const b = el('button.ph-arrow.' + edge, { 'data-edge': edge, 'data-i': i, 'aria-label': 'Hier einschieben' }, el('i'));
          ctx.tap(b, () => { if (!ctx.players[turn].cpu) play(edge, i); });
          ctx.on(b, 'pointerenter', () => mark(edge, i));
          ctx.on(b, 'pointerleave', () => mark(null));
          box.appendChild(b);
          arrows.push({ b, edge, i });
        }
      });
      const lane = el('div.ph-lane');
      field.appendChild(lane);
      function mark(edge, i) {
        lane.classList.toggle('on', !!edge && !busy);
        if (!edge) return;
        const row = DIR[edge][0] === 0, cs = v.cs;
        Object.assign(lane.style, { left: (row ? 0 : i * cs) + 'px', top: (row ? i * cs : 0) + 'px', width: (row ? N : 1) * cs + 'px', height: (row ? 1 : N) * cs + 'px' });
      }
      const hands = ctx.bars.map((bar) => { const h = el('div.ph-hand', el('span.ph-count'), el('div.ph-tile')); bar.controls.appendChild(h); return h; });
      const face = (k) => '<span class="sym-tile" style="--g:' + TINT[k] + '">' + Sym.h(SYM[k]) + '</span>';

      function render() {
        const W = ctx.center.clientWidth, H = ctx.center.clientHeight, s = Math.floor(Math.min(W, H) * 0.97 / (N + 1.7));
        if (!s) return;
        const edgeW = s * 0.85;
        Object.assign(box.style, { width: N * s + edgeW * 2 + 'px', height: N * s + edgeW * 2 + 'px' });
        Object.assign(field.style, { left: edgeW + 'px', top: edgeW + 'px', width: N * s + 'px', height: N * s + 'px' });
        v.layout(N, N, N * s, N * s, 0);
        arrows.forEach(({ b, edge, i }) => {
          const o = edgeW + i * s, far = edgeW + N * s + edgeW * 0.12, near = edgeW * 0.02, t = edgeW * 0.86;
          const p = edge === 'down' ? [o, near, s, t] : edge === 'up' ? [o, far, s, t] : edge === 'right' ? [near, o, t, s] : [far, o, t, s];
          Object.assign(b.style, { left: p[0] + 'px', top: p[1] + 'px', width: p[2] + 'px', height: p[3] + 'px' });
        });
        const items = [];
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const t = g[r][c]; if (t) items.push({ id: t.id, r, c, html: face(t.k), cls: t.hit ? 'ph-hit' : '', from: from.get(t.id) || null }); }
        from = new Map();
        v.sync(items);
        hands.forEach((h, i) => {
          const mine = i === turn && !ctx.over;
          h.lastChild.innerHTML = hand[i] ? face(hand[i].k) : '';
          h.classList.toggle('on', mine);
          h.firstChild.textContent = 'noch ' + Math.ceil(Math.max(0, left - ((i - turn + n) % n)) / n);
        });
      }

      /** Räumt alle Linien ab und lässt nachrutschen, bis nichts mehr passt. */
      function resolve(chain, sum) {
        const ls = G.lines(g);
        if (!ls.length) { best[turn] = Math.max(best[turn], sum); next(); return; }
        let pts = 0;
        const cells = new Set();
        ls.forEach((line) => { pts += worth(g[line[0][0]][line[0][1]].k, line.length); line.forEach(([r, c]) => cells.add(r + ',' + c)); });
        pts *= chain;
        ls.forEach((line) => line.forEach(([r, c]) => { g[r][c].hit = true; }));
        render();
        ctx.sound(chain > 1 || pts >= 150 ? 'boom' : 'good');
        const mid = ls[0][Math.floor(ls[0].length / 2)];
        const at = field.querySelector('.gtile[data-r="' + mid[0] + '"][data-c="' + mid[1] + '"]') || field;
        ctx.fx.pop(at, '+' + pts + (chain > 1 ? '  Kette ×' + chain : ''), { rot: ctx.seatRot(turn), color: '#ffe14a', size: 34 + Math.min(26, pts / 12) });
        cells.forEach((s) => {
          const [r, c] = s.split(',').map(Number), node = field.querySelector('.gtile[data-r="' + r + '"][data-c="' + c + '"]');
          if (node) ctx.fx.burst(node, { n: 8, kind: 'shard', colors: [TINT[g[r][c].k], '#ecd6a0', '#fff3c0'], size: 6, speed: 240, delay: 0.18 });
        });
        scores[turn] += pts;
        ctx.setScore(turn, scores[turn]);
        ctx.after(330, () => {
          cells.forEach((s) => { const [r, c] = s.split(',').map(Number); g[r][c] = null; });
          const fill = Array(N).fill(0);
          G.gravity(g, (r, c) => { const t = make(); fill[c]++; from.set(t.id, { r: -1 - (N - r) % 3, c }); return t; });
          render();
          ctx.after(300, () => resolve(chain + 1, sum + pts));
        });
      }

      function play(edge, i) {
        if (busy || ctx.over) return;
        busy = true;
        ctx.turnTimer(null);
        mark(null);
        const t = hand[turn];
        const [dr, dc] = DIR[edge];
        from.set(t.id, { r: dr > 0 ? -1 : dr < 0 ? N : i, c: dc > 0 ? -1 : dc < 0 ? N : i });
        push(g, edge, i, t);
        hand[turn] = null;
        ctx.sound('drop');
        render();
        ctx.after(300, () => resolve(1, 0));
      }
      function next() {
        hand[turn] = make();
        left--;
        turn = (turn + 1) % n;
        if (left <= 0) {
          ctx.setActive(null);
          render();
          ctx.finish({ scores: scores.slice(), unit: 'Punkte', note: 'Bester Zug: ' + Math.max.apply(null, best) + ' Punkte.' });
          return;
        }
        begin();
      }
      /** Wert eines Einschubs für den Computer: erste Welle zählt, dazu vorbereitete Paare ein wenig. */
      function rate(edge, i, t) {
        const h = g.map((row) => row.slice());
        push(h, edge, i, t);
        return G.lines(h).reduce((a, l) => a + worth(h[l[0][0]][l[0][1]].k, l.length), 0);
      }
      function cpuMove() {
        const all = arrows.map((a) => ({ a, v: rate(a.edge, a.i, hand[turn]) + rng() * 12 })).sort((x, y) => y.v - x.v);
        const pick = rng() < 0.75 ? all[0] : all[rng.int(4)];
        mark(pick.a.edge, pick.a.i);
        lane.classList.add('on');
        ctx.after(450, () => play(pick.a.edge, pick.a.i));
      }
      function begin() {
        busy = false;
        ctx.setActive(turn);
        const p = ctx.players[turn];
        ctx.players.forEach((q, i) => ctx.setStatus(i, i !== turn ? '' : q.cpu ? 'überlegt …' : 'Schiebe deine Tafel an einem Pfeil hinein'));
        box.style.setProperty('--turn', p.color);
        render();
        if (p.cpu) { ctx.after(700, cpuMove); return; }
        ctx.turnTimer(turn, SECONDS, () => { const a = rng.pick(arrows); play(a.edge, a.i); });
      }
      ctx.players.forEach((_, i) => ctx.setScore(i, 0));
      const ro = new ResizeObserver(render);
      ro.observe(ctx.center);
      render();
      ctx.after(500, begin);
      return { grid: () => g, hand, destroy() { ro.disconnect(); } };
    },
  });
})();
