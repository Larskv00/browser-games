/* Memory-Rennen: alle spielen gleichzeitig auf eigenen Feldern, wer in der Zeit die meisten Paare findet, gewinnt. */
(function () {
  'use strict';
  const SYMBOLS = ['🍋', '🍉', '🍇', '🍒', '🥝', '🍍', '🥥', '🍑', '🌶️', '🍄', '🥕', '🌽', '🍓', '🫐', '🥨', '🍩', '🧁', '🍭', '🌵', '🌻'];
  const PAIRS = 8;
  const SECONDS = 90;

  Table.register({
    id: 'memory-rennen',
    name: 'Memory-Rennen',
    category: 'Puzzle',
    accent: '#f15bb5',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2,
    layout: 'zones',
    icon: '<svg viewBox="0 0 100 100"><rect x="10" y="14" width="36" height="46" rx="8" fill="#f15bb5" transform="rotate(-10 28 37)"/>' +
      '<rect x="40" y="30" width="36" height="46" rx="8" fill="#fff"/><text x="58" y="62" font-size="24" text-anchor="middle">🍒</text>' +
      '<path d="M22 30l8 6-8 6" stroke="#fff" stroke-width="4" fill="none" transform="rotate(-10 28 37)"/></svg>',
    description: 'Alle decken gleichzeitig auf ihrem eigenen Feld Paare auf.',
    rules: [
      'Jeder hat sein eigenes Kartenfeld mit 8 Paaren, alle Felder sind gleich gemischt.',
      'Decke zwei Karten auf. Sind sie gleich, bekommst du einen Punkt.',
      'Hast du alle Paare gefunden, kommt sofort ein neues Feld.',
      'Nach ' + SECONDS + ' Sekunden gewinnt, wer die meisten Paare hat.',
    ],

    start(ctx) {
      const { el } = ctx;
      const scores = ctx.players.map(() => 0);

      function deal(round) {
        const r = U.rng(ctx.seed + round * 7919);
        const syms = r.shuffle(SYMBOLS.slice()).slice(0, PAIRS);
        return r.shuffle(syms.concat(syms));
      }

      const boards = ctx.zones.map((z, pi) => {
        const grid = el('div.mem-grid');
        z.body.appendChild(grid);
        const st = { pi, grid, round: 0, cards: [], open: [], found: 0, lock: null };
        const fit = () => {
          const w = z.body.clientWidth, h = z.body.clientHeight;
          const ratio = w / Math.max(1, h);
          const cols = ratio > 2.6 ? 8 : ratio < 0.7 ? 2 : 4;
          const rows = 16 / cols;
          const cw = Math.min(w, h * cols / (rows * 1.2));
          grid.style.setProperty('--cols', cols);
          grid.style.setProperty('--rows', rows);
          grid.style.width = cw + 'px';
          grid.style.height = (cw * rows * 1.2 / cols) + 'px';
          grid.style.fontSize = (cw / cols * 0.5) + 'px';
        };
        fit();
        const ro = new ResizeObserver(fit);
        ro.observe(z.body);
        st.ro = ro;
        newBoard(st);
        return st;
      });

      function newBoard(st) {
        st.grid.innerHTML = '';
        st.open = [];
        st.found = 0;
        st.cards = deal(st.round).map((sym, idx) => {
          const card = el('div.mem-card', { 'data-idx': idx }, el('div.mem-face.back'), el('div.mem-face.front', { rich: sym }));
          const c = { sym, el: card, done: false, up: false };
          ctx.tap(card, () => flip(st, c));
          st.grid.appendChild(card);
          return c;
        });
      }

      function resolve(st) {
        if (st.lock) { clearTimeout(st.lock); st.lock = null; }
        const [a, b] = st.open;
        if (!a || !b) return;
        if (a.sym !== b.sym) { a.up = b.up = false; a.el.classList.remove('up'); b.el.classList.remove('up'); }
        st.open = [];
      }

      function flip(st, c) {
        if (c.done || c.up) return;
        if (st.open.length === 2) resolve(st);
        c.up = true;
        c.el.classList.add('up');
        st.open.push(c);
        ctx.sound('tap');
        if (st.open.length < 2) return;
        const [a, b] = st.open;
        if (a.sym === b.sym) {
          a.done = b.done = true;
          st.open = [];
          ctx.after(250, () => { a.el.classList.add('done'); b.el.classList.add('done'); });
          scores[st.pi]++;
          ctx.setScore(st.pi, scores[st.pi]);
          ctx.sound('good');
          st.found++;
          if (st.found === PAIRS) {
            st.round++;
            ctx.setStatus(st.pi, 'Neues Feld!');
            ctx.after(600, () => { newBoard(st); ctx.setStatus(st.pi, ''); });
          }
        } else {
          st.lock = setTimeout(() => resolve(st), 800);
        }
      }

      ctx.players.forEach((_, i) => ctx.setScore(i, 0));
      ctx.timerBar(SECONDS, () => ctx.finish({ scores: scores.slice(), unit: 'Paare' }));

      return { destroy() { boards.forEach((b) => { if (b.lock) clearTimeout(b.lock); b.ro.disconnect(); }); } };
    },
  });
})();
