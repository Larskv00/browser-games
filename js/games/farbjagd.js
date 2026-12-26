/* Farbjagd: gemeinsames Feld, überall wachsen Steine in den Farben der Spieler. Wer seine Farbe früh antippt, bekommt mehr. */
(function () {
  'use strict';
  const SECONDS = 40, GRAY = 4;
  const FACE = ['▲', '●', '■', '◆', '✖']; // Zeichen je Farbe, damit die Farben auch ohne Farbsehen unterscheidbar sind

  Table.register({
    id: 'farbjagd',
    name: 'Farbjagd',
    category: 'Geschick',
    accent: '#ffc83d',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, cpu: true,
    layout: 'board',
    icon: '<svg viewBox="0 0 100 100">' + Array.from({ length: 9 }, (_, i) => {
      const r = Math.floor(i / 3), c = i % 3;
      const col = i === 4 ? '#ffc83d' : i === 0 ? '#3da5ff' : i === 7 ? '#ffc83d' : '#26304f';
      return '<rect x="' + (12 + c * 26) + '" y="' + (12 + r * 26) + '" width="23" height="23" rx="6" fill="' + col + '"/>';
    }).join('') + '<circle cx="62" cy="62" r="8" fill="none" stroke="#fff" stroke-width="3"/></svg>',
    description: 'Auf dem gemeinsamen Feld wachsen Steine in allen Farben. Tippe blitzschnell nur auf deine.',
    rules: [
      'Alle spielen gleichzeitig am selben Feld. Jeder jagt nur Steine in seiner eigenen Farbe.',
      'Ein frisch gewachsener Stein bringt 3 Punkte, ein größerer 2, ein ausgewachsener 1. Danach verschwindet er.',
      'Tippst du auf eine fremde Farbe, bekommt der andere die Punkte. Graue Steine mit ✖ kosten jeden, der gerade führt, 2 Punkte.',
      'Eine Runde dauert ' + SECONDS + ' Sekunden und wird immer schneller.',
    ],

    start(ctx) {
      const { el, rng } = ctx, n = ctx.players.length;
      const scores = ctx.players.map(() => 0);
      const grid = el('div.fj-grid');
      ctx.center.appendChild(grid);
      const cells = Array.from({ length: 28 }, (_, i) => {
        const node = el('div.fj-cell', { 'data-i': i });
        const c = { el: node, who: -1, t: 0, life: 1, tile: null };
        ctx.tap(node, () => hit(c, -1));
        grid.appendChild(node);
        return c;
      });
      const fit = () => {
        const w = ctx.center.clientWidth, h = ctx.center.clientHeight, cols = w > h * 1.1 ? 7 : w < h * 0.9 ? 4 : 5;
        grid.style.setProperty('--cols', cols);
        const rows = Math.ceil(28 / cols);
        grid.style.setProperty('--fs', Math.min(w * 0.96 / cols, h * 0.94 / rows) + 'px');
      };
      fit();
      const ro = new ResizeObserver(fit);
      ro.observe(ctx.center);

      const start = performance.now();
      const age = (c) => (performance.now() - c.t) / c.life;
      const worth = (c) => (age(c) < 0.38 ? 3 : age(c) < 0.72 ? 2 : 1);

      function hit(c, by) {
        if (c.who < 0) return;
        const who = c.who;
        if (who === GRAY) {
          const top = Math.max(...scores);
          ctx.sound('boom');
          ctx.fx.burst(c.el, { n: 16, colors: ['#8a90a0', '#454a58', '#fff'], kind: 'shard', size: 9, speed: 330 });
          scores.forEach((s, i) => { if (s === top && s > 0) add(i, -2); });
        } else {
          const v = worth(c);
          add(who, v);
          if (by < 0) ctx.sound(v === 3 ? 'good' : 'tap');
          ctx.fx.burst(c.el, { n: 6 + v * 4, colors: [ctx.players[who].color, '#fff', Art.lighter(ctx.players[who].color, 0.5)], kind: 'shard', size: 9, speed: 260 + v * 50 });
          ctx.fx.pop(c.el, '+' + v, { rot: ctx.seatRot(who), color: '#fff', size: 26 + v * 6 });
        }
        clear(c);
      }
      function add(i, v) { scores[i] = Math.max(0, scores[i] + v); ctx.setScore(i, scores[i]); }
      function clear(c) { c.who = -1; if (c.tile) c.tile.remove(); c.tile = null; }

      // Alle Farben kommen gleich oft: Beutel mit je zwei Steinen pro Spieler, dazu ab und zu ein grauer
      let bag = [];
      function next() {
        if (!bag.length) {
          ctx.players.forEach((_, i) => bag.push(i, i));
          bag.push(GRAY);
          if (n === 1) bag.push(GRAY, GRAY);
          rng.shuffle(bag);
        }
        return bag.pop();
      }
      function spawn(life) {
        const free = cells.filter((c) => c.who < 0);
        if (free.length < 5) return;
        const c = rng.pick(free), who = next(), p = ctx.players[who];
        c.who = who; c.t = performance.now(); c.life = life;
        c.tile = el('div.fj-tile' + (who === GRAY ? '.gray' : ''), { text: FACE[who], 'data-who': who, style: { '--life': life + 'ms', '--tc': p ? p.color : '#7a8090', '--td': p ? p.dark : '#2c303c' } });
        c.el.appendChild(c.tile);
        if (p && p.cpu && rng() < 0.8) {
          const mark = c.t;
          ctx.after(life * (0.3 + rng() * 0.6), () => { if (c.who === who && c.t === mark) hit(c, who); });
        }
      }

      let acc = 0.6;
      ctx.loop((dt) => {
        const q = Math.min(1, (performance.now() - start) / 1000 / SECONDS);
        acc += dt * (0.9 + n * 0.55) * (1 + q * 1.1);
        while (acc >= 1) { acc -= 1; spawn(2300 - q * 1000); }
        cells.forEach((c) => { if (c.who >= 0 && age(c) >= 1) clear(c); });
      });

      ctx.players.forEach((p, i) => { ctx.setScore(i, 0); ctx.setStatus(i, 'Jage ' + p.name + ' ' + FACE[i]); });
      ctx.timerBar(SECONDS, () => ctx.finish({ scores: scores.slice(), unit: 'Punkte' }));
      return { destroy() { ro.disconnect(); } };
    },
  });
})();
