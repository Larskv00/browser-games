/* Kästchen-Jagd: Linien ziehen, Kästchen schließen. Mit Bonus-Feldern und Bomben. */
(function () {
  'use strict';
  let C = 6, R = 5; // Größe des Feldes, wächst von Runde zu Runde
  const S = 100, PAD = 24;
  const SIZES = [[4, 3], [5, 4], [6, 5], [7, 5], [8, 6]];
  const NS = 'http://www.w3.org/2000/svg';

  // Kanten-IDs: 'h,r,c' = waagerecht über Kästchen (r,c), r in 0..R; 'v,r,c' = senkrecht links von Kästchen (r,c), c in 0..C
  function boxEdges(r, c) { return ['h,' + r + ',' + c, 'h,' + (r + 1) + ',' + c, 'v,' + r + ',' + c, 'v,' + r + ',' + (c + 1)]; }
  function edgeBoxes(id) {
    const [t, r, c] = id.split(',').map((x, i) => (i ? +x : x));
    const res = [];
    if (t === 'h') { if (r > 0) res.push([r - 1, c]); if (r < R) res.push([r, c]); }
    else { if (c > 0) res.push([r, c - 1]); if (c < C) res.push([r, c]); }
    return res;
  }
  function allEdges() {
    const e = [];
    for (let r = 0; r <= R; r++) for (let c = 0; c < C; c++) e.push('h,' + r + ',' + c);
    for (let r = 0; r < R; r++) for (let c = 0; c <= C; c++) e.push('v,' + r + ',' + c);
    return e;
  }
  const VALUE = { '': 1, x2: 2, x3: 3, bomb: -2 };

  function svgEl(tag, attrs) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  Table.register({
    id: 'kaestchen',
    name: 'Kästchen-Jagd',
    category: 'Brett',
    accent: '#35d07f',
    minPlayers: 2, maxPlayers: 4, cpu: true,
    layout: 'board',
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="14" fill="#173b2c"/>' +
      '<rect x="22" y="22" width="28" height="28" fill="#35d07f88"/><rect x="50" y="50" width="28" height="28" fill="#ff4f6d88"/>' +
      '<path d="M22 22h28v28H22zM50 50h28v28H50z M50 22h28" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      [22, 50, 78].map((x) => [22, 50, 78].map((y) => '<circle cx="' + x + '" cy="' + y + '" r="5" fill="#fff"/>').join('')).join('') +
      '<text x="64" y="41" font-size="15" text-anchor="middle" fill="#ffc83d" font-weight="900">×2</text></svg>',
    description: 'Verbinde Punkte und schließe Kästchen. Achtung vor Bomben!',
    rules: [
      'Tippe zwischen zwei Punkte, um eine Linie zu ziehen.',
      'Wer die vierte Seite eines Kästchens zieht, bekommt es und ist gleich nochmal dran.',
      'Kästchen mit ×2 oder ×3 zählen doppelt oder dreifach, eine Bombe kostet 2 Punkte.',
      'Sind alle Kästchen vergeben, endet die Runde. Spielt ihr mehrere Runden, fängt es klein an und das Feld wächst.',
    ],
    boxEdges, edgeBoxes, allEdges,

    start(ctx) {
      const n = ctx.players.length;
      [C, R] = ctx.rounds === 1 && ctx.round === 1 ? [6, 5] : SIZES[Math.min(SIZES.length, ctx.round) - 1];
      const drawn = new Map(); // edge -> player
      const owner = Array.from({ length: R }, () => Array(C).fill(-1));
      const special = Array.from({ length: R }, () => Array(C).fill(''));
      const scores = ctx.players.map(() => 0);
      let turn = (ctx.round - 1) % n;
      let busy = false;
      let lastLine = null;

      // Sonderfelder verteilen
      const spots = [];
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) spots.push([r, c]);
      ctx.rng.shuffle(spots);
      (C * R < 15 ? ['x2', 'x3', 'bomb'] : C * R < 35 ? ['x2', 'x2', 'x3', 'bomb', 'bomb'] : ['x2', 'x2', 'x2', 'x3', 'x3', 'bomb', 'bomb', 'bomb']).forEach((t, i) => { special[spots[i][0]][spots[i][1]] = t; });

      const W = C * S + PAD * 2, H = R * S + PAD * 2;
      const svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'db-board' });
      const gBoxes = svgEl('g', {}), gGuides = svgEl('g', {}), gLines = svgEl('g', {}), gDots = svgEl('g', {});
      svg.append(gBoxes, gGuides, gLines, gDots);
      const boxRects = [];
      for (let r = 0; r < R; r++) {
        boxRects[r] = [];
        for (let c = 0; c < C; c++) {
          const x = PAD + c * S, y = PAD + r * S;
          const rect = svgEl('rect', { x: x + 4, y: y + 4, width: S - 8, height: S - 8, rx: 10, class: 'db-box' });
          gBoxes.appendChild(rect);
          boxRects[r][c] = rect;
          if (special[r][c]) {
            if (special[r][c] === 'bomb') { gBoxes.appendChild(Kit.sym('bombe', x + S / 2, y + S / 2, S * 0.66)); continue; }
            const three = special[r][c] === 'x3', a = S * 0.62;
            gBoxes.appendChild(svgEl('rect', { x: x + (S - a) / 2, y: y + (S - a) / 2, width: a, height: a, rx: 9, fill: Kit.lin(svg, three ? ['#ffc08a', '#ff7a1c', '#b83c00'] : ['#fff3a0', '#ffd21c', '#c98a00']), stroke: '#fff', 'stroke-width': 2 }));
            const t = svgEl('text', { x: x + S / 2, y: y + S / 2 + 11, 'text-anchor': 'middle', class: 'db-special ' + special[r][c] });
            t.textContent = three ? '×3' : '×2';
            gBoxes.appendChild(t);
          }
        }
      }
      allEdges().forEach((id) => {
        const [x1, y1, x2, y2] = edgeCoords(id);
        gGuides.appendChild(svgEl('line', { x1, y1, x2, y2, class: 'db-guide' }));
      });
      for (let r = 0; r <= R; r++) for (let c = 0; c <= C; c++) gDots.appendChild(svgEl('circle', { cx: PAD + c * S, cy: PAD + r * S, r: 9, class: 'db-dot' }));
      ctx.center.appendChild(svg);

      function edgeCoords(id) {
        const [t, r, c] = id.split(',').map((x, i) => (i ? +x : x));
        const x = PAD + c * S, y = PAD + r * S;
        return t === 'h' ? [x, y, x + S, y] : [x, y, x, y + S];
      }

      ctx.tap(svg, (e) => {
        if (busy || ctx.players[turn].cpu) return;
        const pt = svg.createSVGPoint();
        pt.x = e.clientX; pt.y = e.clientY;
        const p = pt.matrixTransform(svg.getScreenCTM().inverse());
        // nächste freie Kante suchen
        let best = null, bestD = Infinity;
        for (const id of allEdges()) {
          if (drawn.has(id)) continue;
          const [x1, y1, x2, y2] = edgeCoords(id);
          const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
          // Abstand zur Strecke
          const dx = Math.max(Math.abs(p.x - mx) - Math.abs(x2 - x1) / 2, 0);
          const dy = Math.max(Math.abs(p.y - my) - Math.abs(y2 - y1) / 2, 0);
          const d = Math.hypot(dx, dy);
          if (d < bestD) { bestD = d; best = id; }
        }
        if (best && bestD < S * 0.45) play(best);
      });

      function completesBoxes(id) {
        return edgeBoxes(id).filter(([r, c]) => boxEdges(r, c).every((e) => e === id || drawn.has(e)));
      }

      function play(id) {
        drawn.set(id, turn);
        const [x1, y1, x2, y2] = edgeCoords(id);
        if (lastLine) lastLine.classList.remove('last');
        lastLine = svgEl('line', { x1, y1, x2, y2, class: 'db-line last' }); lastLine.style.stroke = ctx.players[turn].color;
        gLines.appendChild(lastLine);
        const done = edgeBoxes(id).filter(([r, c]) => owner[r][c] < 0 && boxEdges(r, c).every((e) => drawn.has(e)));
        if (done.length) {
          let bomb = false;
          done.forEach(([r, c]) => {
            owner[r][c] = turn;
            scores[turn] += VALUE[special[r][c]];
            if (special[r][c] === 'bomb') bomb = true;
            boxRects[r][c].style.fill = Kit.rad(svg, [Art.lighter(ctx.players[turn].color, 0.45), ctx.players[turn].color, Art.darker(ctx.players[turn].color, 0.4)], 0.4, 0.3, 0.9);
            boxRects[r][c].classList.add('owned');
            const v = VALUE[special[r][c]], col = ctx.players[turn].color;
            ctx.fx.burst(boxRects[r][c], { n: v < 0 ? 24 : 8 + v * 5, kind: v < 0 ? 'dot' : 'star', colors: v < 0 ? ['#ff8a2a', '#ffd21c', '#555'] : [col, '#fff', '#ffe14a'], size: 7, speed: 300 });
            ctx.fx.pop(boxRects[r][c], (v > 0 ? '+' : '−') + Math.abs(v), { rot: ctx.seatRot(turn), color: v < 0 ? '#ff8a8a' : '#fff', size: 34 });
          });
          ctx.setScore(turn, scores[turn]);
          ctx.sound(bomb ? 'boom' : 'good');
          if (owner.every((row) => row.every((o) => o >= 0))) {
            ctx.setActive(null);
            ctx.finish({ scores: scores.slice(), unit: 'Pkt.' });
            return;
          }
          updateTurn(); // gleicher Spieler nochmal
          return;
        }
        ctx.sound('tap');
        turn = (turn + 1) % n;
        updateTurn();
      }

      function cpuPick() {
        const free = allEdges().filter((e) => !drawn.has(e));
        const gain = (e) => completesBoxes(e).reduce((s, [r, c]) => s + VALUE[special[r][c]], 0);
        const completing = free.filter((e) => completesBoxes(e).length && gain(e) > 0);
        if (completing.length) return completing.sort((a, b) => gain(b) - gain(a))[0];
        // sichere Züge: erzeugen kein Kästchen mit 3 Seiten (außer Bomben-Kästchen, die schenken wir gerne her)
        const safe = free.filter((e) => !completesBoxes(e).length && edgeBoxes(e).every(([r, c]) => {
          const sides = boxEdges(r, c).filter((x) => drawn.has(x)).length;
          return sides < 2 || special[r][c] === 'bomb';
        }));
        if (safe.length) return ctx.rng.pick(safe);
        const noBomb = free.filter((e) => !completesBoxes(e).some(([r, c]) => special[r][c] === 'bomb'));
        return ctx.rng.pick(noBomb.length ? noBomb : free);
      }

      function updateTurn() {
        ctx.setActive(turn);
        ctx.players.forEach((p, i) => ctx.setStatus(i, i === turn ? (p.cpu ? 'denkt nach…' : 'Du bist dran') : ''));
        if (ctx.players[turn].cpu) {
          busy = true;
          ctx.after(500, () => { busy = false; play(cpuPick()); });
        }
      }

      ctx.players.forEach((_, i) => ctx.setScore(i, 0));
      updateTurn();
    },
  });
})();
