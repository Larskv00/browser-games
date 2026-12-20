/* Farbjagd: Felder in der eigenen Farbe blitzen auf, schnell antippen. Falsche Farben kosten Punkte. */
(function () {
  'use strict';
  const SECONDS = 60;
  const DECOYS = ['#ff4f6d', '#3da5ff', '#35d07f', '#ffc83d', '#b06bff'];

  Table.register({
    id: 'farbjagd',
    name: 'Farbjagd',
    category: 'Geschick',
    accent: '#ffc83d',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2,
    layout: 'zones',
    icon: '<svg viewBox="0 0 100 100">' + Array.from({ length: 9 }, (_, i) => {
      const r = Math.floor(i / 3), c = i % 3;
      const col = i === 4 ? '#ffc83d' : i === 0 ? '#3da5ff' : i === 7 ? '#ffc83d' : '#26304f';
      return '<rect x="' + (12 + c * 26) + '" y="' + (12 + r * 26) + '" width="23" height="23" rx="6" fill="' + col + '"/>';
    }).join('') + '<circle cx="62" cy="62" r="8" fill="none" stroke="#fff" stroke-width="3"/></svg>',
    description: 'Tippe so schnell du kannst auf die Felder in deiner Farbe.',
    rules: [
      'In deinem Bereich leuchten Felder in verschiedenen Farben auf.',
      'Tippe nur die Felder in deiner Farbe an: +1 Punkt.',
      'Eine falsche Farbe kostet einen Punkt.',
      'Es wird immer schneller. Nach ' + SECONDS + ' Sekunden gewinnt die höchste Punktzahl.',
    ],

    start(ctx) {
      const { el } = ctx;
      const scores = ctx.players.map(() => 0);
      const startT = performance.now();

      const zones = ctx.zones.map((z, pi) => {
        const grid = el('div.fj-grid');
        z.body.appendChild(grid);
        const st = { pi, grid, cells: [], cols: 4, rows: 4 };
        const myColor = ctx.players[pi].color;
        const decoys = DECOYS.filter((c) => c !== myColor);

        function build() {
          const w = z.body.clientWidth, h = z.body.clientHeight;
          const ratio = w / Math.max(1, h);
          const cols = ratio > 2.2 ? 7 : ratio > 1.4 ? 5 : ratio < 0.7 ? 3 : 4;
          const rows = ratio > 2.2 ? 3 : ratio < 0.7 ? 5 : ratio > 1.4 ? 3 : 4;
          if (st.cells.length && cols === st.cols && rows === st.rows) return;
          st.cols = cols; st.rows = rows;
          grid.style.setProperty('--cols', cols);
          grid.style.setProperty('--rows', rows);
          grid.innerHTML = '';
          st.cells = [];
          for (let i = 0; i < cols * rows; i++) {
            const cell = el('div.fj-cell', { 'data-i': i });
            const c = { el: cell, color: null, until: 0 };
            ctx.tap(cell, () => hit(st, c));
            grid.appendChild(cell);
            st.cells.push(c);
          }
        }
        build();
        const ro = new ResizeObserver(build);
        ro.observe(z.body);
        st.ro = ro;
        st.myColor = myColor;
        st.decoys = decoys;
        return st;
      });

      function hit(st, c) {
        if (!c.color) return;
        if (c.color === st.myColor) {
          scores[st.pi]++;
          ctx.sound('good');
          c.el.classList.add('hit');
        } else {
          scores[st.pi] = Math.max(0, scores[st.pi] - 1);
          ctx.sound('bad');
          c.el.classList.add('miss');
        }
        ctx.setScore(st.pi, scores[st.pi]);
        c.color = null;
        c.el.style.background = '';
        const node = c.el;
        ctx.after(220, () => node.classList.remove('hit', 'miss'));
      }

      let spawnAcc = 0;
      ctx.loop((dt) => {
        const t = (performance.now() - startT) / 1000;
        const progress = Math.min(1, t / SECONDS);
        const life = 1.4 - progress * 0.75; // Sekunden sichtbar
        const rate = 1.6 + progress * 3.2; // Felder pro Sekunde
        const now = performance.now();
        spawnAcc += dt * rate;
        const spawns = Math.floor(spawnAcc);
        spawnAcc -= spawns;
        // gemeinsame Zufallsentscheidung, damit alle das gleiche Verhältnis bekommen
        const plans = [];
        for (let k = 0; k < spawns; k++) plans.push({ mine: ctx.rng() < 0.55, pick: ctx.rng(), slot: ctx.rng() });
        zones.forEach((st) => {
          st.cells.forEach((c) => {
            if (c.color && now > c.until) { c.color = null; c.el.style.background = ''; }
          });
          plans.forEach((p) => {
            const free = st.cells.filter((c) => !c.color);
            if (!free.length) return;
            const c = free[Math.floor(p.slot * free.length)];
            c.color = p.mine ? st.myColor : st.decoys[Math.floor(p.pick * st.decoys.length)];
            c.until = now + life * 1000;
            c.el.style.background = c.color;
            c.el.classList.remove('pop'); void c.el.offsetWidth; c.el.classList.add('pop');
          });
        });
      });

      ctx.players.forEach((p, i) => { ctx.setScore(i, 0); ctx.setStatus(i, 'Deine Farbe: ' + p.name); });
      ctx.timerBar(SECONDS, () => ctx.finish({ scores: scores.slice(), unit: 'Pkt.' }));
      return { destroy() { zones.forEach((z) => z.ro.disconnect()); } };
    },
  });
})();
