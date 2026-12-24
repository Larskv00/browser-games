/* Küstenrennen: Autorennen von oben auf 3 Strecken, 3 Runden, bis zu 4 Autos an einem Bildschirm. */
(function () {
  'use strict';
  const { el } = U;
  const { V } = Arena;
  const W = 160, H = 100, TW = 13, LAPS = 3;

  const TRACKS = [
    { name: 'Küstenstraße', ground: 'grass', verge: 'sand', tint: 'rgba(0,0,0,0)', pts: [[22, 50], [28, 22], [62, 14], [100, 22], [136, 16], [148, 46], [132, 80], [96, 84], [70, 70], [40, 86]] },
    { name: 'Wüstenpass', ground: 'sand', verge: 'dirt', tint: 'rgba(200,90,10,.24)', pts: [[18, 28], [50, 12], [84, 26], [120, 12], [146, 30], [140, 58], [114, 62], [140, 86], [74, 88], [58, 62], [24, 80]] },
    { name: 'Stadtkurs', ground: 'paving', verge: 'blocksgray', tint: 'rgba(10,20,50,.3)', pts: [[16, 16], [80, 14], [144, 16], [146, 46], [100, 48], [98, 84], [52, 86], [16, 84], [14, 50]] },
  ];

  /** Haus von oben: zwei Dachhälften mit First und Schatten. */
  function house(g, x, y, w, h, c) {
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x - w / 2 + 1.2, y - h / 2 + 1.6, w, h);
    g.fillStyle = Art.lighter(c, 0.2); g.fillRect(x - w / 2, y - h / 2, w, h / 2); g.fillStyle = Art.darker(c, 0.25); g.fillRect(x - w / 2, y, w, h / 2);
    g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 0.25; for (let k = 1; k < w; k += 1.1) { g.beginPath(); g.moveTo(x - w / 2 + k, y - h / 2); g.lineTo(x - w / 2 + k, y + h / 2); g.stroke(); }
    g.strokeStyle = Art.darker(c, 0.6); g.lineWidth = 0.35; g.strokeRect(x - w / 2, y - h / 2, w, h); g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y); g.stroke();
    g.fillStyle = '#8a8f98'; g.fillRect(x + w * 0.2, y - h * 0.34, 1.5, 1.5); g.strokeRect(x + w * 0.2, y - h * 0.34, 1.5, 1.5);
  }

  /** Strecke mit Umgebung malen. v ist der sichtbare Ausschnitt in Welteinheiten. */
  function paintTrack(g, t, line, v) {
    const vw = v.x1 - v.x0, vh = v.y1 - v.y0, r = U.rng(77 + t.name.length);
    Paint.tex(g, t.ground, v.x0, v.y0, vw, vh, 46);
    g.fillStyle = t.tint; g.fillRect(v.x0, v.y0, vw, vh);
    const path = () => { g.beginPath(); line.forEach((p, k) => (k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
    g.lineJoin = 'round';
    const texStroke = (name, w, tile) => { path(); g.strokeStyle = Art.pattern(g, name, tile / Art.tex(name).width); g.lineWidth = w; g.stroke(); };
    path(); g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = TW + 7.5; g.stroke();
    texStroke(t.verge, TW + 6, 30);
    // Randsteine, Asphalt, weiße Kanten
    path(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = TW + 2.6; g.stroke();
    path(); g.strokeStyle = '#d81f26'; g.lineWidth = TW + 1.9; g.setLineDash([2.4, 2.4]); g.stroke();
    path(); g.strokeStyle = '#f6f6f2'; g.lineDashOffset = 2.4; g.stroke(); g.setLineDash([]); g.lineDashOffset = 0;
    path(); g.strokeStyle = '#f6f6f2'; g.lineWidth = TW - 0.6; g.stroke();
    path(); g.strokeStyle = '#3a3d44'; g.lineWidth = TW - 1.5; g.stroke();
    g.globalAlpha = 0.85; texStroke('asphalt', TW - 1.5, 26); g.globalAlpha = 1;
    path(); g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 3.4; g.stroke();
    path(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 0.45; g.setLineDash([3, 3]); g.stroke(); g.setLineDash([]);
    // Ziellinie und Startplätze
    const p0 = line[0], p1 = line[1], a = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]), hw = (TW - 1.5) / 2;
    g.save(); g.translate(p0[0], p0[1]); g.rotate(a);
    for (let k = 0; k < 8; k++) for (let j = 0; j < 3; j++) { g.fillStyle = (k + j) % 2 ? '#14151a' : '#fff'; g.fillRect(j * 1.4 - 1.4, -hw + k * hw / 4, 1.42, hw / 4 + 0.02); }
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 0.35;
    for (let k = 0; k < 4; k++) { const x = -4 - Math.floor(k / 2) * 6, y = (k % 2 ? 1 : -1) * 3; g.beginPath(); g.moveTo(x - 1.5, y - 1.9); g.lineTo(x + 3.2, y - 1.9); g.lineTo(x + 3.2, y + 1.9); g.lineTo(x - 1.5, y + 1.9); g.stroke(); }
    g.restore();
    // Umgebung mit Abstand zur Straße
    const put = [];
    const far = (x, y, d) => line.every((p) => (p[0] - x) ** 2 + (p[1] - y) ** 2 > d * d) && put.every(([px, py, pd]) => Math.hypot(px - x, py - y) > (pd + d) * 0.52);
    for (let k = 0; k < 900 && put.length < 46; k++) {
      const x = v.x0 + r() * vw, y = v.y0 + r() * vh, big = r();
      const d = TW / 2 + 4 + big * 5;
      if (!far(x, y, d)) continue;
      put.push([x, y, big * 7 + 3]);
      if (t.ground === 'grass') { if (big > 0.45) Deco.palmTop(g, x, y, 3.4 + big * 3.4, r); else if (big > 0.2) Deco.treeTop(g, x, y, 3 + big * 5, r, '#3f9a2c'); else Deco.flower(g, x, y, 0.9, ['#fff', '#ffd84a', '#ff7ab0'][r.int(3)]); }
      else if (t.ground === 'sand') { if (big > 0.5) Deco.rockPile(g, x, y, 3 + big * 2.6, r, 'rockred'); else if (!Paint.sym(g, 'kaktus', x, y, 5 + big * 6)) continue; }
      else if (big > 0.4) house(g, x, y, 7 + big * 5, 6 + r() * 3, ['#b8452f', '#7a5a48', '#4a6a8a', '#8a8f98'][r.int(4)]); else Deco.treeTop(g, x, y, 2.6 + big * 4, r, '#4c9a34');
    }
  }

  /** Catmull-Rom-Spline durch die Punkte, gleichmäßig abgetastet. */
  function centerline(pts) {
    const raw = [], m = pts.length;
    for (let i = 0; i < m; i++) {
      const p0 = pts[(i - 1 + m) % m], p1 = pts[i], p2 = pts[(i + 1) % m], p3 = pts[(i + 2) % m];
      for (let t = 0; t < 1; t += 0.02) {
        const t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        raw.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    // gleichmäßige Abstände (~1 Einheit)
    const out = [raw[0]];
    let acc = 0;
    for (let i = 1; i <= raw.length; i++) {
      const a = raw[i - 1], b = raw[i % raw.length];
      acc += Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (acc >= 1) { out.push(b); acc = 0; }
    }
    return out;
  }

  Table.register({
    id: 'rennen',
    name: 'Küstenrennen',
    category: 'Geschick',
    accent: '#ff4f6d',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, cpu: true,
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="14" fill="#2f7a4a"/>' +
      '<path d="M24 50C24 22 76 22 76 40S46 54 60 70 24 80 24 50z" fill="none" stroke="#555" stroke-width="12"/>' +
      '<rect x="50" y="22" width="12" height="7" rx="2" fill="#ff4f6d"/><rect x="62" y="64" width="12" height="7" rx="2" fill="#3da5ff"/></svg>',
    description: 'Autorennen für bis zu 4 auf drei Strecken: Küste, Wüste und Stadt.',
    rules: [
      'Wählt eine Strecke. Nach dem Countdown fährt dein Auto von selbst Gas.',
      'Halte ◀ oder ▶ zum Lenken, 🛑 bremst für enge Kurven.',
      'Neben der Straße wirst du langsamer. Autos schubsen sich gegenseitig. Über die leuchtenden Pfeile bekommst du einen Turbo.',
      'Nach 3 Runden gibt es Punkte: 500 für den ersten Platz, 300, 200 und 100 für die nächsten. Dazu kommt ein Bonus für eine schnelle Zeit.',
      'Über mehrere Rennen werden die Punkte zusammengezählt. Allein fährst du gegen die Uhr.',
    ],

    start(ctx) {
      const n = ctx.players.length;
      const ar = Arena.canvas(ctx.center, ctx, H, W);
      const keys = Arena.keys(ctx);
      const KEYS = [['ArrowLeft', 'ArrowRight', 'ArrowDown'], ['KeyA', 'KeyD', 'KeyS']];
      let pads = [];
      const marks = []; // Reifenspuren
      let track = null, line = null, N = 0, phase = 'pick', count = 3, time = 0, finishT = null, done = false;
      const finished = [];

      const cars = ctx.players.map((p, pi) => {
        const L = Arena.barBtn(ctx, pi, '◀', 'turn'), B = Arena.barBtn(ctx, pi, '🛑', 'turn'), R = Arena.barBtn(ctx, pi, '▶', 'turn');
        if (p.cpu) [L, B, R].forEach((b) => { b.el.disabled = true; });
        return { pi, L, B, R, cpu: p.cpu, color: p.color, x: 0, y: 0, a: 0, v: 0, boost: 0, slip: 0, idx: 0, lap: 0, prog: 0, half: false, done: false, t: 0, skill: 0.9 + ctx.rng() * 0.1 };
      });

      // Streckenwahl
      const pick = el('div.rn-pick', el('div.rn-title', { text: 'Strecke wählen' }),
        el('div.rn-cards', ...TRACKS.map((t, i) => {
          const b = el('button.rn-card', { 'data-track': i }, preview(t), el('div', { text: t.name }));
          ctx.tap(b, () => choose(i));
          return b;
        })));
      ctx.center.appendChild(pick);
      if (cars.every((c) => c.cpu)) ctx.after(800, () => choose(Math.floor(ctx.rng() * 3)));

      function preview(t) {
        const c = el('canvas.rn-map'), k = 3;
        c.width = W * k; c.height = H * k;
        const paint = () => { const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); paintTrack(g, t, centerline(t.pts), { x0: 0, y0: 0, x1: W, y1: H }); };
        const cactus = Sym.img('kaktus');
        paint(); if (!cactus.complete) cactus.addEventListener('load', paint);
        return c;
      }

      function choose(i) {
        if (track) return;
        track = TRACKS[i];
        line = centerline(track.pts);
        N = line.length;
        pick.remove();
        // Startaufstellung hinter der Linie
        const p0 = line[0], p1 = line[3];
        const a = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
        cars.forEach((c, k) => {
          const back = 4 + Math.floor(k / 2) * 6, side = (k % 2 ? 1 : -1) * 3;
          c.x = p0[0] - Math.cos(a) * back - Math.sin(a) * side;
          c.y = p0[1] - Math.sin(a) * back + Math.cos(a) * side;
          c.a = a; c.idx = N - back; c.lap = 0; c.prog = -back;
        });
        // Turbofelder auf geraden Stücken
        pads = [];
        const bend = (i) => { const a0 = Math.atan2(line[(i + 4) % N][1] - line[i][1], line[(i + 4) % N][0] - line[i][0]), a1 = Math.atan2(line[(i + 26) % N][1] - line[(i + 20) % N][1], line[(i + 26) % N][0] - line[(i + 20) % N][0]); return Math.abs(V.angDiff(a0, a1)); };
        const straight = Array.from({ length: N }, (_, i) => i).filter((i) => i > 30 && i < N - 20).sort((x, y) => bend(x) - bend(y));
        straight.forEach((i) => { if (pads.length < 3 && pads.every((p) => Math.abs(p.i - i) > N / 5)) { const q = line[(i + 3) % N], p = line[i], w = Math.atan2(q[1] - p[1], q[0] - p[0]), side = (pads.length % 3 - 1) * 2.4; pads.push({ i, a: w, x: p[0] - Math.sin(w) * side, y: p[1] + Math.cos(w) * side }); } });
        marks.length = 0;
        phase = 'count'; count = 3;
        ctx.players.forEach((_, k) => { ctx.setScore(k, '0/' + LAPS); ctx.setStatus(k, track.name); });
      }

      const bg = Paint.layer(ar, (g, v) => { if (track) paintTrack(g, track, line, v); });

      function nearest(c) {
        let best = c.idx, bd = 1e9;
        for (let k = -6; k <= 14; k++) {
          const i = ((c.idx + k) % N + N) % N, p = line[i];
          const d = (p[0] - c.x) ** 2 + (p[1] - c.y) ** 2;
          if (d < bd) { bd = d; best = i; }
        }
        return [best, Math.sqrt(bd)];
      }

      function control(c) {
        if (c.cpu) {
          const look = Math.round(7 + c.v * 0.18);
          const p = line[(c.idx + look) % N];
          const want = Math.atan2(p[1] - c.y, p[0] - c.x);
          const diff = V.angDiff(c.a, want);
          const far = line[(c.idx + look + 10) % N], ahead = line[(c.idx + look) % N];
          const curve = Math.abs(V.angDiff(Math.atan2(ahead[1] - c.y, ahead[0] - c.x), Math.atan2(far[1] - ahead[1], far[0] - ahead[0])));
          return { turn: V.clamp(diff * 3, -1, 1), brake: curve > 0.7 && c.v > 30 };
        }
        const km = KEYS[c.pi] || [];
        return {
          turn: ((c.R.down || keys.has(km[1])) ? 1 : 0) - ((c.L.down || keys.has(km[0])) ? 1 : 0),
          brake: c.B.down || keys.has(km[2]),
        };
      }

      function step(c, dt) {
        const [i, off] = nearest(c);
        // Fortschritt
        let d = i - c.idx;
        if (d < -N / 2) d += N;
        if (d > N / 2) d -= N;
        c.prog += d;
        c.idx = i;
        if (c.prog >= (c.lap + 1) * N) {
          c.lap++;
          ctx.setScore(c.pi, Math.min(c.lap, LAPS) + '/' + LAPS);
          if (c.lap >= LAPS) {
            c.done = true; c.t = time;
            finished.push(c.pi);
            ctx.sound('win');
            ar.spark(c.x, c.y, { n: 30, kind: 'paper', colors: [c.color, '#ffffff', '#ffd21c'], speed: 420, size: 9, life: 1.1 });
            ctx.setStatus(c.pi, 'Ziel! Platz ' + finished.length + ' · ' + time.toFixed(1) + ' s');
            if (finishT == null) finishT = time;
            return;
          }
          ctx.sound('good');
          ctx.setStatus(c.pi, 'Runde ' + (c.lap + 1));
        }
        const onRoad = off < TW / 2;
        const ctl = control(c);
        c.boost = Math.max(0, c.boost - dt);
        if (pads.some((p) => Math.hypot(p.x - c.x, p.y - c.y) < 3.4) && c.boost < 0.8) {
          c.boost = 1.1; c.v = Math.max(c.v, 40) + 14; ctx.sound('good');
          ar.spark(c.x, c.y, { n: 14, colors: ['#5af0ff', '#ffffff', c.color], speed: 260, size: 5, gravity: [0, 0], life: 0.45 });
        }
        const vmax = (onRoad ? c.boost > 0 ? 62 : 46 : 17) * (c.cpu ? c.skill : 1);
        if (ctl.brake) c.v -= 60 * dt;
        else if (c.v < vmax) c.v += 26 * dt;
        if (c.v > vmax) c.v -= (onRoad ? 30 : 70) * dt;
        c.v = Math.max(0, c.v);
        const grip = V.clamp(c.v / 12, 0, 1);
        c.a += ctl.turn * 2.5 * grip * dt;
        // Fliehkraft: in schnellen Kurven rutscht das Auto etwas nach außen
        c.slip += (-ctl.turn * c.v * 0.13 - c.slip) * Math.min(1, dt * 5);
        c.x += (Math.cos(c.a) * c.v - Math.sin(c.a) * c.slip) * dt; c.y += (Math.sin(c.a) * c.v + Math.cos(c.a) * c.slip) * dt;
        if ((Math.abs(c.slip) > 3.6 || (ctl.brake && c.v > 12)) && onRoad) { marks.push([c.x, c.y, c.a]); if (marks.length > 500) marks.shift(); }
        c.x = V.clamp(c.x, 2, W - 2); c.y = V.clamp(c.y, 2, H - 2);
      }

      function draw() {
        const g = ar.g;
        ar.begin();
        if (!track) return;
        bg();
        const now = performance.now() / 1000;
        g.fillStyle = 'rgba(10,10,14,.32)';
        marks.forEach(([x, y, a]) => { const s = Math.sin(a), k = Math.cos(a); [-1, 1].forEach((q) => { g.save(); g.translate(x - k * 1.8 - s * q, y - s * 1.8 + k * q); g.rotate(a); g.fillRect(-0.6, -0.26, 1.2, 0.52); g.restore(); }); });
        pads.forEach((p) => {
          g.save(); g.translate(p.x, p.y); g.rotate(p.a);
          g.fillStyle = 'rgba(6,20,44,.75)'; g.beginPath(); g.roundRect(-4, -2.7, 8, 5.4, 0.9); g.fill();
          for (let k = 0; k < 3; k++) { const on = Math.floor(now * 6) % 3 === k; g.strokeStyle = on ? '#e8ffff' : '#22c4f0'; g.lineWidth = on ? 1 : 0.75; g.lineCap = 'round'; g.lineJoin = 'round'; const x = -2.6 + k * 2.4; g.beginPath(); g.moveTo(x, -1.7); g.lineTo(x + 1.5, 0); g.lineTo(x, 1.7); g.stroke(); }
          g.restore();
        });
        cars.forEach((c) => {
          const dust = c.v > 8 && nearest(c)[1] > TW / 2;
          if (dust) { g.fillStyle = 'rgba(200,170,120,.35)'; for (let k = 0; k < 4; k++) { Paint.circle(g, c.x - Math.cos(c.a) * (2.5 + k) + (Math.random() - 0.5) * 2, c.y - Math.sin(c.a) * (2.5 + k) + (Math.random() - 0.5) * 2, 0.8 + k * 0.3); g.fill(); } }
          Paint.car(g, c.x, c.y, 6.4, c.color, c.a);
        });
        if (phase === 'count') {
          // Startampel
          g.fillStyle = '#14161c'; g.strokeStyle = '#aab2bc'; g.lineWidth = 0.6; g.beginPath(); g.roundRect(W / 2 - 17, H / 2 - 6.5, 34, 13, 3); g.fill(); g.stroke();
          for (let k = 0; k < 3; k++) Paint.ball(g, W / 2 + (k - 1) * 10.5, H / 2, 4.4, 3 - Math.ceil(count) >= k ? '#ff2a1c' : '#3a1210');
        } else if (phase === 'race' && time < 0.9) Paint.text(g, 'Los!', W / 2, H / 2, 20, { fill: '#7aff5a', edge: '#0c3a0c' });
        Paint.text(g, time.toFixed(1) + ' s', W / 2, 4.2, 5);
      }

      function end() {
        if (done) return;
        done = true;
        const order = finished.slice();
        cars.filter((c) => !c.done).sort((a, b) => b.prog - a.prog).forEach((c) => order.push(c.pi));
        // Platzpunkte plus Zeitbonus: 10 Punkte je Sekunde unter der Richtzeit der Strecke
        const par = N * LAPS / 24;
        const bonus = (c) => (c.done ? Math.max(0, Math.round((par - c.t) * 10)) : 0);
        const sc = cars.map((c, pi) => (c.done ? [500, 300, 200, 100][order.indexOf(pi)] : 50) + bonus(c));
        const note = n === 1 ? (cars[0].done ? 'Deine Zeit: ' + cars[0].t.toFixed(1) + ' Sekunden auf ' + track.name + ', Zeitbonus ' + bonus(cars[0]) : 'Nicht im Ziel angekommen.')
          : 'Zieleinlauf: ' + order.map((pi, k) => (k + 1) + '. ' + ctx.players[pi].name + (cars[pi].done ? ' (' + cars[pi].t.toFixed(1) + ' s)' : '')).join(', ');
        ctx.finish({ scores: sc, winners: [order[0]], unit: 'Punkte', note });
      }

      ctx.loop((dt) => {
        if (phase === 'count') {
          count -= dt;
          if (count <= 0) { phase = 'race'; ctx.sound('good'); }
        } else if (phase === 'race') {
          time += dt;
          const sub = 2;
          for (let k = 0; k < sub; k++) cars.forEach((c) => { if (!c.done) step(c, dt / sub); });
          for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
            const a = cars[i], b = cars[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
            if (d < 3.4 && d > 0) {
              const p = (3.4 - d) / 2;
              a.x -= dx / d * p; a.y -= dy / d * p; b.x += dx / d * p; b.y += dy / d * p;
              a.v *= 0.97; b.v *= 0.97;
            }
          }
          if (cars.every((c) => c.done) || (finishT != null && time - finishT > 12) || time > 300) end();
        }
        draw();
      });
    },
  });
})();
