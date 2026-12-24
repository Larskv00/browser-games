/* Inka-Pfad: mit farbigen Steinen über die Kugeln zum Tempel laufen, Gold sammeln und den Stacheln ausweichen. */
(function () {
  'use strict';
  const { el } = U;
  const { s } = Brett;
  const COL = ['#2f8fe8', '#f0861c', '#46b53a', '#a55ae0'];
  const NAMES = ['Blau', 'Orange', 'Grün', 'Violett'];
  const N = 36, HAND = 3, FIG = 2;
  const PRIZE = [50, 40, 35, 30, 25, 20, 15, 10];
  const GOLD = 10, HURT = 5;
  const TRAIL = 'M14 88H146A12 12 0 0 0 158 76V24A12 12 0 0 0 146 12H26A12 12 0 0 0 14 24V54A12 12 0 0 0 26 66H126A10 10 0 0 0 136 56V48A10 10 0 0 0 126 38H114';
  // Zeichen auf den Kugeln: Spirale, Sonne, Stufenkreuz, Schlange
  const GLYPH = [
    'M0 0a.9 .9 0 0 1 1.7 .5a2 2 0 0 1 -3.8 -.3a3 3 0 0 1 5.8 -.9a3.4 3.4 0 0 1 -3 4',
    'M1.5 0a1.5 1.5 0 1 0 -3 0a1.5 1.5 0 1 0 3 0M2.3 0H3.8M-2.3 0H-3.8M0 2.3V3.8M0 -2.3V-3.8M1.65 1.65L2.7 2.7M-1.65 -1.65L-2.7 -2.7M1.65 -1.65L2.7 -2.7M-1.65 1.65L-2.7 2.7',
    'M-1.2 -3.6H1.2V-2.4H2.4V-1.2H3.6V1.2H2.4V2.4H1.2V3.6H-1.2V2.4H-2.4V1.2H-3.6V-1.2H-2.4V-2.4H-1.2ZM-.8 -.8H.8V.8H-.8Z',
    'M-3.6 1.4L-2 -1.6L0 1.4L2 -1.6L3.6 1.4M-3.4 3L-2 .6L0 3L2 .6L3.4 3M-1 -3.2H1',
  ];
  function stone(svg, r, k) {
    const c = COL[k], L = Art.lighter, D = Art.darker, q = r / 6;
    return s('g', { class: 'ip-stone' },
      s('circle', { r, fill: D(c, 0.7) }),
      s('circle', { r: r * 0.94, fill: Kit.rad(svg, [L(c, 0.55), c, D(c, 0.5)]) }),
      s('circle', { r: r * 0.94, fill: Kit.tex(svg, 'rock', 9), opacity: 0.3, style: { mixBlendMode: 'overlay' } }),
      s('circle', { r: r * 0.77, fill: 'none', stroke: D(c, 0.55), 'stroke-width': 0.5 * q }),
      s('circle', { r: r * 0.77, cy: 0.35 * q, fill: 'none', stroke: L(c, 0.5), 'stroke-width': 0.25 * q, opacity: 0.8 }),
      s('g', { transform: 'scale(' + q * 0.95 + ')', fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
        s('path', { d: GLYPH[k], transform: 'translate(0 .45)', stroke: L(c, 0.65), 'stroke-width': 0.9 }),
        s('path', { d: GLYPH[k], stroke: D(c, 0.72), 'stroke-width': 0.95 })),
      s('ellipse', { cx: -r * 0.3, cy: -r * 0.48, rx: r * 0.36, ry: r * 0.2, transform: 'rotate(-32 ' + -r * 0.3 + ' ' + -r * 0.48 + ')', fill: 'rgba(255,255,255,.55)' }));
  }
  /** Inka-Maske als Spielfigur. */
  function mask(svg, c, k) {
    const L = Art.lighter, D = Art.darker, gold = Kit.lin(svg, ['#fff2a0', '#f2b21c', '#a86400']);
    return s('g', { class: 'ip-mask' },
      s('ellipse', { cx: 0.8, cy: 4.6, rx: 4.6, ry: 1.7, fill: 'rgba(0,0,0,.5)' }),
      ...[-3.6, -1.9, 0, 1.9, 3.6].map((x, i) => s('path', { d: 'M' + x * 0.7 + ' -4.4L' + (x * 1.35 - 0.8) + ' ' + (-8.6 + Math.abs(x) * 0.5) + 'Q' + x * 1.45 + ' ' + (-10.4 + Math.abs(x) * 0.5) + ' ' + (x * 1.35 + 0.8) + ' ' + (-8.6 + Math.abs(x) * 0.5) + 'Z', fill: [L(c, 0.35), '#ffffff', L(c, 0.15), '#ffffff', L(c, 0.35)][i], stroke: D(c, 0.7), 'stroke-width': 0.3 })),
      s('path', { d: 'M-4.6 -4.8H4.6L4.2 1.6Q3.4 5 0 5.2Q-3.4 5 -4.2 1.6Z', fill: Kit.lin(svg, [L(c, 0.45), c, D(c, 0.45)], 0.4, 1), stroke: D(c, 0.75), 'stroke-width': 0.55, class: 'ip-face' }),
      s('path', { d: 'M-5 -5.6H5V-3.6H-5Z', fill: gold, stroke: '#5a3000', 'stroke-width': 0.35 }),
      s('circle', { cy: -4.6, r: 0.8, fill: c, stroke: '#5a3000', 'stroke-width': 0.25 }),
      ...[-1, 1].map((d) => s('g', null, s('rect', { x: d * 2.1 - 1.25, y: -2.6, width: 2.5, height: 1.9, rx: 0.5, fill: '#fffbe8', stroke: D(c, 0.75), 'stroke-width': 0.35 }), s('rect', { x: d * 2.1 - 0.45, y: -2.3, width: 0.9, height: 1.3, rx: 0.3, fill: '#15100a' }), s('circle', { cx: d * 5, cy: -0.6, r: 1.05, fill: gold, stroke: '#5a3000', 'stroke-width': 0.3 }))),
      s('path', { d: 'M-.7 -2.4H.7L1.1 .5H-1.1Z', fill: gold, stroke: '#5a3000', 'stroke-width': 0.28 }),
      s('rect', { x: -2.4, y: 1.5, width: 4.8, height: 1.9, rx: 0.6, fill: '#3a0d08', stroke: D(c, 0.75), 'stroke-width': 0.3 }),
      s('path', { d: 'M-1.6 1.6V3.3M-.8 1.6V3.3M0 1.6V3.3M.8 1.6V3.3M1.6 1.6V3.3M-2.4 2.45H2.4', stroke: '#fff6dc', 'stroke-width': 0.55 }),
      s('text', { y: 7.9, class: 'ip-k', text: String(k + 1) }));
  }

  /** Goldfigur, die auf manchen Kugeln steht. */
  function idol(svg) {
    const f = Kit.lin(svg, ['#fffbd0', '#ffcf3a', '#b06a00'], 0.5, 1), o = { fill: f, stroke: '#5a3000', 'stroke-width': 0.35, 'stroke-linejoin': 'round' };
    return s('g', null, s('path', { d: 'M-3.4 -2.6L-2.6 -5.2L-1.2 -3.8L0 -6L1.2 -3.8L2.6 -5.2L3.4 -2.6Z', ...o }), s('path', { d: 'M-1.7 1.2H1.7L2.6 4.6H-2.6Z', ...o }), s('path', { d: 'M-2.4 1.6L-4 3.4M2.4 1.6L4 3.4', stroke: '#c98414', 'stroke-width': 1.1, 'stroke-linecap': 'round' }),
      s('rect', { x: -2.8, y: -2.8, width: 5.6, height: 4.4, rx: 1.3, ...o }), s('path', { d: 'M-1.9 -1.2H-.7M.7 -1.2H1.9M-1.2 .5H1.2M0 -1.4V-.3', stroke: '#5a3000', 'stroke-width': 0.6, 'stroke-linecap': 'round' }));
  }

  Table.register({
    id: 'inkapfad', name: 'Inka-Pfad', category: 'Brett', accent: '#d99a2b',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 2, cpu: true, layout: 'board',
    icon: '<svg viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" rx="16" fill="#3a5a24"/><path d="M20 64h60v-9H70v-9H60v-9H40v9H30v9H20z" fill="#d9b46a" stroke="#5a3a10" stroke-width="2.5"/>' +
      [['#2f8fe8', 20], ['#f0861c', 40], ['#46b53a', 60], ['#a55ae0', 80]].map(([c, x]) => '<circle cx="' + x + '" cy="78" r="9" fill="' + c + '" stroke="#fff" stroke-width="2"/>').join('') + '</svg>',
    description: 'Spiele farbige Steine und lauf mit deinen zwei Masken über die Kugeln in den Tempel. Vorsicht, Stacheln!',
    rules: [
      'Du hast immer 3 Steine. Spielst du einen, läuft eine deiner Masken bis zur nächsten freien Kugel in dieser Farbe. Tippe dazu die leuchtende Kugel an.',
      'Besetzte Kugeln und ausgefahrene Stacheln werden übersprungen. Steht viel im Weg, wird der Sprung also weiter.',
      'Goldfiguren bringen 10 Punkte für die erste Maske, die dort landet.',
      'Die Stacheln wechseln nach jeder Runde. Sind schon die Spitzen zu sehen, kommen sie als Nächstes heraus. Wer dann dort steht, fällt eine freie Kugel zurück und verliert 5 Punkte.',
      'Kommt keine Kugel der Farbe mehr, läuft die Maske in den Tempel: 50 Punkte für die erste, dann 40, 35, 30 und so weiter. Hat jemand beide Masken im Tempel, ist die Runde zu Ende.',
    ],
    start(ctx) {
      const n = ctx.players.length, rng = ctx.rng;
      // Kugeln: nie zwei gleiche nebeneinander, jede Farbe gleich oft
      const kinds = [];
      while (kinds.length < N) { const b = rng.shuffle([0, 1, 2, 3]); if (kinds.length && b[0] === kinds[kinds.length - 1]) b.push(b.shift()); kinds.push(...b); }
      const slots = rng.shuffle(Array.from({ length: N - 5 }, (_, i) => i + 3));
      const trap = {}, gold = new Set();
      slots.forEach((i) => { if (Object.keys(trap).length < 6 && !trap[i - 1] && !trap[i + 1] && !trap[i - 2] && !trap[i + 2]) trap[i] = 1 + (Object.keys(trap).length % 3); });
      slots.forEach((i) => { if (gold.size < 7 && !trap[i] && !gold.has(i - 1) && !gold.has(i + 1)) gold.add(i); });
      const pos = ctx.players.map(() => Array(FIG).fill(-1)); // -1 Start, N im Tempel
      const hand = ctx.players.map(() => Array.from({ length: HAND }, () => rng.int(4)));
      const score = ctx.players.map(() => 0);
      let turn = ctx.starter(), first = turn, cycle = 0, sel = -1, busy = false, inTemple = 0, over = false;

      /** 0 = Stacheln draußen, 1 = eben eingefahren, 2 = kommen als Nächstes. */
      const spikes = (i, c) => (trap[i] ? (trap[i] + (c == null ? cycle : c)) % 3 : -1);
      const taken = (i) => pos.some((p) => p.includes(i));
      function target(pi, k, col) {
        if (pos[pi][k] >= N) return null;
        for (let i = pos[pi][k] + 1; i < N; i++) if (kinds[i] === col && !taken(i) && spikes(i) !== 0) return i;
        return N;
      }
      /** Alle Züge: je Ziel nur die Maske, die weiter hinten steht. */
      function options(pi) {
        const out = [];
        for (let h = 0; h < HAND; h++) {
          if (sel >= 0 && h !== sel && pi === turn && !ctx.players[pi].cpu) continue;
          for (let k = 0; k < FIG; k++) {
            const t = target(pi, k, hand[pi][h]);
            if (t == null) continue;
            const o = { h, k, t, from: pos[pi][k] }, same = out.find((x) => x.t === t && t < N && hand[pi][x.h] === hand[pi][h]);
            if (!same) out.push(o); else if (o.from < same.from) Object.assign(same, o);
          }
        }
        return out;
      }

      /* ---------- Brett ---------- */
      const svg = Brett.svg('0 0 172 100', 'ip-board');
      const path = s('path', { d: TRAIL });
      const len = path.getTotalLength(), P = Array.from({ length: N }, (_, i) => { const p = path.getPointAtLength(len * (i + 1.7) / (N + 1.1)); return [p.x, p.y]; });
      svg.append(
        s('rect', { x: 2, y: 2, width: 168, height: 97, rx: 9, fill: 'rgba(0,0,0,.45)' }),
        s('rect', { x: 1, y: 0.5, width: 168, height: 97, rx: 9, fill: Kit.tex(svg, 'rockbrown', 60), stroke: '#1c1006', 'stroke-width': 1.4 }),
        s('rect', { x: 4, y: 3.5, width: 162, height: 91, rx: 7, fill: Kit.tex(svg, 'grassdark', 40), stroke: '#d9b46a', 'stroke-width': 0.5 }),
        s('path', { d: TRAIL, fill: 'none', stroke: 'rgba(8,16,2,.65)', 'stroke-width': 17, 'stroke-linecap': 'round' }),
        s('path', { d: TRAIL, fill: 'none', stroke: Kit.tex(svg, 'sandstone', 26), 'stroke-width': 15, 'stroke-linecap': 'round' }),
        s('path', { d: TRAIL, fill: 'none', stroke: 'rgba(60,30,5,.35)', 'stroke-width': 15, 'stroke-linecap': 'round' }),
        s('path', { d: TRAIL, fill: 'none', stroke: 'rgba(20,8,0,.55)', 'stroke-width': 4, 'stroke-dasharray': '.1 5', 'stroke-linecap': 'round' }));
      [[33, 27], [31, 50], [122, 21], [149, 34], [148, 62], [80, 77], [40, 77], [118, 77]].forEach(([x, y], i) => svg.append(Kit.sym(i % 3 ? 'kaktus' : 'blume', x, y, i % 3 ? 7 : 5)));
      // Tempel
      const T = { x: 74, y: 54 }, temple = s('g', { class: 'ip-temple' });
      temple.append(s('ellipse', { cx: T.x + 2, cy: T.y + 1, rx: 41, ry: 5, fill: 'rgba(0,0,0,.45)' }));
      [[74, 9], [60, 8], [46, 8], [32, 9]].reduce((y, [w, h], i) => {
        const y0 = y - h;
        temple.append(s('rect', { x: T.x - w / 2, y: y0, width: w, height: h, fill: Kit.tex(svg, 'sandstone', 22), stroke: '#3a220a', 'stroke-width': 0.7 }),
          s('rect', { x: T.x - w / 2, y: y0, width: w, height: h, fill: Kit.lin(svg, ['rgba(255,250,210,.35)', 'rgba(60,30,0,.45)']) }),
          s('rect', { x: T.x - w / 2 - 1, y: y0 - 0.9, width: w + 2, height: 1.7, rx: 0.5, fill: i % 2 ? '#a8481c' : '#5aa838', stroke: '#2a1804', 'stroke-width': 0.35 }));
        return y0;
      }, T.y);
      temple.append(s('path', { d: 'M' + (T.x - 7) + ' ' + T.y + 'L' + (T.x - 5.4) + ' ' + (T.y - 26) + 'H' + (T.x + 5.4) + 'L' + (T.x + 7) + ' ' + T.y + 'Z', fill: Kit.lin(svg, ['#f0d69c', '#a87d43']), stroke: '#3a220a', 'stroke-width': 0.6 }));
      for (let i = 1; i < 11; i++) { const w = 5.5 + i * 0.14; temple.append(s('path', { d: 'M' + (T.x - w) + ' ' + (T.y - 26 + i * 2.4) + 'h' + 2 * w, stroke: '#5a3a14', 'stroke-width': 0.5 })); }
      temple.append(s('path', { d: 'M' + (T.x - 5) + ' ' + (T.y - 25.5) + 'v-4.5a5 5 0 0 1 10 0v4.5Z', fill: Kit.rad(svg, ['#fff6b0', '#ffae1c', '#8a3a00'], 0.5, 0.75, 0.8), stroke: '#3a220a', 'stroke-width': 0.8, class: 'ip-door' }));
      svg.append(temple);
      // Schriftzug aus Steinen
      const word = (txt, x, y, fill, edge, ink) => [...txt].forEach((ch, i) => svg.append(
        s('rect', { x: x + i * 6.2, y, width: 5.8, height: 6.4, rx: 0.8, fill: Kit.tex(svg, 'rock', 14), stroke: edge, 'stroke-width': 0.7 }),
        s('rect', { x: x + i * 6.2, y, width: 5.8, height: 6.4, rx: 0.8, fill, opacity: 0.5 }),
        s('text', { x: x + i * 6.2 + 2.9, y: y + 5.1, class: 'ip-word', fill: ink, text: ch })));
      word('INKA', 24, 21.5, '#9aa0a8', '#c8281c', '#ffffff');
      word('PFAD', 100, 21.5, '#3f9a2a', '#14400a', '#eaffc8');

      const balls = s('g'), marks = s('g'), figs = s('g');
      svg.append(balls, marks, figs);
      ctx.center.appendChild(svg);
      const node = kinds.map((k, i) => {
        const g = s('g', { transform: 'translate(' + P[i][0].toFixed(2) + ' ' + P[i][1].toFixed(2) + ')', 'data-ball': i }, s('ellipse', { cx: 0.8, cy: 1.6, rx: 6.4, ry: 6, fill: 'rgba(0,0,0,.45)' }), stone(svg, 6, k));
        if (trap[i]) {
          g.append(s('g', { class: 'ip-trap' }, ...[[-3, 1.6], [0, 3.2], [3, 1.6], [-1.7, -1.4], [1.7, -1.4]].map(([x, y]) => s('g', { transform: 'translate(' + x + ' ' + y + ')' },
            s('ellipse', { rx: 1.15, ry: 0.6, fill: '#0c0906' }),
            s('path', { class: 'ip-spike', d: 'M-.95 0L0 -6.4L.95 0Q0 .6 -.95 0Z', fill: Kit.lin(svg, ['#ffffff', '#aeb6c0', '#4a525c'], 1, 0.4), stroke: '#1a1d22', 'stroke-width': 0.25 })))));
        }
        if (gold.has(i)) g.append(s('g', { class: 'ip-gold' }, s('circle', { r: 4.4, fill: Kit.rad(svg, [['rgba(255,240,140,.95)', 0], ['rgba(255,200,40,0)', 1]], 0.5, 0.5, 0.5) }), idol(svg)));
        balls.appendChild(g);
        return g;
      });
      ctx.tap(svg, (e) => {
        if (busy || over || ctx.players[turn].cpu) return;
        const g = e.target.closest('[data-goal]');
        if (!g) { if (sel >= 0) { sel = -1; render(); } return; }
        const o = options(turn).find((x) => x.h + ':' + x.k === g.dataset.goal);
        if (o) play(o);
      });

      const ui = ctx.players.map((p, pi) => {
        const row = el('div.ip-hand');
        ctx.bars[pi].controls.append(row);
        ctx.tap(row, (e) => {
          const b = e.target.closest('[data-h]');
          if (!b || p.cpu || busy || over || turn !== pi) return;
          sel = sel === +b.dataset.h ? -1 : +b.dataset.h;
          ctx.sound('tap');
          render();
        });
        return { row };
      });
      function handStone(k, h, on, mine) {
        const v = Brett.svg('-6.6 -6.6 13.2 13.2', 'ip-hs');
        v.appendChild(stone(v, 6, k));
        return el('button.ip-h' + (on ? '.on' : '') + (mine ? '.mine' : ''), { 'data-h': h, title: NAMES[k] }, v);
      }
      /** Platz einer Maske: Startlager unten links, Kugel oder Tempel. */
      function place(pi, k) {
        const i = pos[pi][k];
        if (i < 0) return [11 + (pi % 2) * 7 + (k ? 1.5 : 0), 81.5 + Math.floor(pi / 2) * 5.5 + k * 3.2 - (n < 3 ? -2 : 0)];
        if (i >= N) { const j = pi * FIG + k; return [T.x - 27 + (j % 4) * 7.4 + (j % 4 > 1 ? 32 - 7.4 * 0.4 : 0) - 1, T.y - 1.5 - Math.floor(j / 4) * 9]; }
        return [P[i][0], P[i][1] - 3.2];
      }
      const figNode = ctx.players.map((p) => Array.from({ length: FIG }, (_, k) => { const g = mask(svg, p.color, k); figs.appendChild(g); return g; }));
      function putFig(pi, k) {
        const [x, y] = place(pi, k);
        figNode[pi][k].setAttribute('transform', 'translate(' + x + ' ' + y + ')');
        figNode[pi][k].classList.toggle('home', pos[pi][k] >= N);
      }
      function render() {
        const me = ctx.players[turn], human = !me.cpu && !busy && !over;
        node.forEach((g, i) => {
          const t = g.querySelector('.ip-trap');
          if (t) t.setAttribute('class', 'ip-trap s' + spikes(i));
          const q = g.querySelector('.ip-gold');
          if (q) q.classList.toggle('taken', !gold.has(i));
        });
        marks.replaceChildren();
        if (human) options(turn).forEach((o) => {
          const [x, y] = o.t >= N ? [T.x, T.y - 28.5] : P[o.t];
          marks.append(s('g', { class: 'ip-goal', 'data-goal': o.h + ':' + o.k, transform: 'translate(' + x + ' ' + y + ')' },
            s('circle', { r: 9, fill: 'transparent' }), s('circle', { r: 7, class: 'ip-ring', stroke: me.color }), s('circle', { r: 7, class: 'ip-ring2' }),
            s('g', { transform: 'translate(5.4 -5.4)' }, s('circle', { r: 2.3, fill: me.color, stroke: '#fff', 'stroke-width': 0.5 }), s('text', { y: 1.15, class: 'ip-n', text: String(o.k + 1) }))));
        });
        figs.classList.toggle('see', human);
        ctx.players.forEach((p, pi) => {
          for (let k = 0; k < FIG; k++) figNode[pi][k].classList.toggle('mine', pi === turn && !over);
          ui[pi].row.replaceChildren(...hand[pi].map((c, h) => handStone(c, h, pi === turn && sel === h, pi === turn && human)));
          ctx.setScore(pi, score[pi]);
          const home = pos[pi].filter((x) => x >= N).length;
          ctx.setStatus(pi, over ? '' : pi === turn ? (p.cpu ? 'überlegt …' : 'Kugel antippen') : home ? home + ' im Tempel' : '');
        });
        ctx.setActive(over ? null : turn);
      }
      function play(o) {
        busy = true;
        const pi = turn, from = pos[pi][o.k];
        const start = place(pi, o.k);
        hand[pi][o.h] = rng.int(4);
        sel = -1;
        const way = [start];
        for (let i = from + 1; i < Math.min(o.t, N); i++) way.push([P[i][0], P[i][1] - 3.2]);
        if (o.t >= N) way.push([T.x + 26, T.y - 6], [T.x + 7, T.y - 14], [T.x, T.y - 27]);
        pos[pi][o.k] = o.t;
        putFig(pi, o.k);
        way.push(place(pi, o.k));
        render();
        const T0 = Brett.walk(figNode[pi][o.k], way, { ms: 130, hop: 3.4 });
        const steps = way.length - 1;
        for (let i = 0; i < Math.min(steps, 8); i++) ctx.after(i * T0 / Math.max(1, steps), () => ctx.sound('tap'));
        ctx.after(T0 + 60, () => land(pi, o));
      }
      const spot = (x, y) => { const m = svg.getScreenCTM(), p = new DOMPoint(x, y).matrixTransform(m), b = ctx.stage.getBoundingClientRect(); return [p.x - b.left, p.y - b.top]; };
      function land(pi, o) {
        const rot = ctx.seatRot(pi);
        if (o.t >= N) {
          const pts = PRIZE[inTemple++] || 5;
          score[pi] += pts;
          ctx.sound('win');
          const q = spot(T.x, T.y - 26);
          ctx.fx.burst(q, { n: 46, kind: 'star', colors: ['#ffe14a', '#ffffff', ctx.players[pi].color], speed: 460, size: 10, life: 1 });
          ctx.fx.pop(q, 'Im Tempel! +' + pts, { rot, size: 38, color: '#ffe14a', ms: 1500 });
        } else {
          node[o.t].classList.remove('hit'); void node[o.t].getBoundingClientRect(); node[o.t].classList.add('hit');
          ctx.sound('drop');
          if (gold.has(o.t)) {
            gold.delete(o.t);
            score[pi] += GOLD;
            ctx.sound('good');
            const q = spot(...P[o.t]);
            ctx.fx.burst(q, { n: 22, colors: ['#ffe14a', '#ffb01c', '#fff6c0'], speed: 300, size: 7 });
            ctx.fx.pop(q, '+' + GOLD, { rot, size: 34, color: '#ffe14a' });
          }
        }
        if (pos[pi].every((x) => x >= N)) { finish(pi); return; }
        const next = (turn + 1) % n;
        render();
        if (next === first) ctx.after(500, shift); else ctx.after(260, () => pass(next));
      }
      /** Ende einer Runde: die Stacheln wechseln. */
      function shift() {
        cycle++;
        render();
        ctx.sound('flap');
        const hits = [];
        pos.forEach((p, pi) => p.forEach((i, k) => { if (i >= 0 && i < N && spikes(i) === 0) hits.push([pi, k, i]); }));
        ctx.after(350, () => {
          hits.forEach(([pi, k, i]) => {
            const a = place(pi, k);
            let j = i - 1;
            while (j >= 0 && (taken(j) || spikes(j) === 0)) j--;
            pos[pi][k] = j;
            score[pi] = Math.max(0, score[pi] - HURT);
            putFig(pi, k);
            Brett.walk(figNode[pi][k], [a, place(pi, k)], { ms: 420, hop: 12 });
            const q = spot(...P[i]);
            ctx.fx.burst(q, { n: 18, colors: ['#ffffff', ctx.players[pi].color, '#c8ced6'], speed: 320, size: 7 });
            ctx.fx.pop(q, 'Autsch! −' + HURT, { rot: ctx.seatRot(pi), size: 30, color: '#ff8a7a' });
          });
          if (hits.length) ctx.sound('boom');
          render();
          ctx.after(hits.length ? 800 : 200, () => pass(first));
        });
      }
      function pass(to) {
        turn = to; busy = false; sel = -1;
        render();
        if (ctx.players[turn].cpu) { busy = true; render(); ctx.after(750 + rng.int(500), () => play(think())); }
      }
      function think() {
        let best = null, bv = -1e9;
        options(turn).forEach((o) => {
          let v = (o.t - o.from) * 1.6 + rng() * 2;
          if (o.t >= N) v += 14 + (pos[turn].filter((x) => x >= N).length ? 30 : 0);
          else {
            if (gold.has(o.t)) v += 9;
            if (trap[o.t]) v += spikes(o.t) === 2 ? -14 : -1;
          }
          // steht eine Maske auf einer Kugel, deren Stacheln gleich kommen, lieber weglaufen
          if (o.from >= 0 && spikes(o.from) === 2) v += 10;
          // Farben behalten, die weit springen
          v -= hand[turn].filter((c) => c === hand[turn][o.h]).length > 1 ? 0 : 0.6;
          if (v > bv) { bv = v; best = o; }
        });
        return best;
      }
      function finish(pi) {
        over = true;
        render();
        ctx.toast(ctx.players[pi].name + ' hat beide Masken im Tempel', 1500);
        ctx.after(1500, () => ctx.finish({ scores: score.slice(), unit: 'Punkte' }));
      }
      ctx.players.forEach((_, pi) => { for (let k = 0; k < FIG; k++) putFig(pi, k); });
      pass(turn);
      return { pos, hand };
    },
  });
})();
