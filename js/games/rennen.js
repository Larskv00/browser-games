/* Küstenrennen: Autorennen von oben auf 3 Strecken, 3 Runden, bis zu 4 Autos an einem Bildschirm. */
(function () {
  'use strict';
  const { el } = U;
  const { V } = Arena;
  const W = 160, H = 100, TW = 13, LAPS = 3;

  const TRACKS = [
    { name: 'Küstenstraße', grass: '#2f7a4a', sand: '#d9c08a', pts: [[22, 50], [28, 22], [62, 14], [100, 22], [136, 16], [148, 46], [132, 80], [96, 84], [70, 70], [40, 86]] },
    { name: 'Wüstenpass', grass: '#c9a05a', sand: '#e7cf9a', pts: [[18, 28], [50, 12], [84, 26], [120, 12], [146, 30], [140, 58], [114, 62], [140, 86], [74, 88], [58, 62], [24, 80]] },
    { name: 'Stadtkurs', grass: '#4b5566', sand: '#8a94a6', pts: [[16, 16], [80, 14], [144, 16], [146, 46], [100, 48], [98, 84], [52, 86], [16, 84], [14, 50]] },
  ];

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
      'Neben der Straße wirst du langsamer. Autos schubsen sich gegenseitig.',
      'Nach 3 Runden zählt die Reihenfolge im Ziel.',
      'Allein fährst du gegen die Uhr.',
    ],

    start(ctx) {
      const n = ctx.players.length;
      const ar = Arena.canvas(ctx.center, ctx, H, W);
      const keys = Arena.keys(ctx);
      const KEYS = [['ArrowLeft', 'ArrowRight', 'ArrowDown'], ['KeyA', 'KeyD', 'KeyS']];
      let track = null, line = null, N = 0, phase = 'pick', count = 3, time = 0, finishT = null, done = false;
      const finished = [];

      const cars = ctx.players.map((p, pi) => {
        const L = Arena.barBtn(ctx, pi, '◀', 'turn'), B = Arena.barBtn(ctx, pi, '🛑', 'turn'), R = Arena.barBtn(ctx, pi, '▶', 'turn');
        if (p.cpu) [L, B, R].forEach((b) => { b.el.disabled = true; });
        return { pi, L, B, R, cpu: p.cpu, color: p.color, x: 0, y: 0, a: 0, v: 0, idx: 0, lap: 0, prog: 0, half: false, done: false, t: 0, skill: 0.9 + ctx.rng() * 0.1 };
      });

      // Streckenwahl
      const pick = el('div.rn-pick', el('div.rn-title', { text: 'Strecke wählen' }),
        el('div.rn-cards', ...TRACKS.map((t, i) => {
          const b = el('button.rn-card', { 'data-track': i }, previewSvg(t), el('div', { text: t.name }));
          ctx.tap(b, () => choose(i));
          return b;
        })));
      ctx.center.appendChild(pick);
      if (cars.every((c) => c.cpu)) ctx.after(800, () => choose(Math.floor(ctx.rng() * 3)));

      function previewSvg(t) {
        const pts = centerline(t.pts);
        const d = 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
        const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        sv.setAttribute('viewBox', '0 0 160 100');
        sv.innerHTML = '<rect width="160" height="100" rx="8" fill="' + t.grass + '"/><path d="' + d + '" fill="none" stroke="#444" stroke-width="' + TW + '" stroke-linejoin="round"/>' +
          '<path d="' + d + '" fill="none" stroke="#fff6" stroke-width="1" stroke-dasharray="3 3"/>';
        return sv;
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
        phase = 'count'; count = 3;
        ctx.players.forEach((_, k) => { ctx.setScore(k, '0/' + LAPS); ctx.setStatus(k, track.name); });
        drawBg();
      }

      // Hintergrund einmal vorzeichnen
      const bg = document.createElement('canvas');
      bg.width = W * 8; bg.height = H * 8;
      function drawBg() {
        const g = bg.getContext('2d');
        g.setTransform(8, 0, 0, 8, 0, 0);
        g.fillStyle = track.grass; g.fillRect(0, 0, W, H);
        g.fillStyle = '#0000000d';
        for (let i = 0; i < 70; i++) { g.beginPath(); g.arc((i * 37.3) % W, (i * 61.7) % H, 1 + (i % 4), 0, Math.PI * 2); g.fill(); }
        const path = () => { g.beginPath(); line.forEach((p, k) => (k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
        g.lineJoin = 'round';
        path(); g.strokeStyle = track.sand; g.lineWidth = TW + 4; g.stroke();
        path(); g.strokeStyle = '#d33'; g.lineWidth = TW + 1.4; g.setLineDash([2, 2]); g.stroke();
        path(); g.strokeStyle = '#fff'; g.lineDashOffset = 2; g.stroke(); g.setLineDash([]); g.lineDashOffset = 0;
        path(); g.strokeStyle = '#4a4d55'; g.lineWidth = TW; g.stroke();
        path(); g.strokeStyle = '#ffffff55'; g.lineWidth = 0.4; g.setLineDash([3, 3]); g.stroke(); g.setLineDash([]);
        // Ziellinie
        const p0 = line[0], p1 = line[1], a = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
        g.save(); g.translate(p0[0], p0[1]); g.rotate(a);
        for (let k = 0; k < 6; k++) for (let j = 0; j < 2; j++) { g.fillStyle = (k + j) % 2 ? '#111' : '#fff'; g.fillRect(j * 1.1 - 1.1, -TW / 2 + k * TW / 6, 1.1, TW / 6); }
        g.restore();
      }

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
            ctx.setStatus(c.pi, 'Ziel! Platz ' + finished.length + ' · ' + time.toFixed(1) + ' s');
            if (finishT == null) finishT = time;
            return;
          }
          ctx.sound('good');
          ctx.setStatus(c.pi, 'Runde ' + (c.lap + 1));
        }
        const onRoad = off < TW / 2;
        const ctl = control(c);
        const vmax = (onRoad ? 46 : 17) * (c.cpu ? c.skill : 1);
        if (ctl.brake) c.v -= 60 * dt;
        else if (c.v < vmax) c.v += 26 * dt;
        if (c.v > vmax) c.v -= (onRoad ? 30 : 70) * dt;
        c.v = Math.max(0, c.v);
        const grip = V.clamp(c.v / 12, 0, 1);
        c.a += ctl.turn * 2.5 * grip * dt;
        c.x += Math.cos(c.a) * c.v * dt; c.y += Math.sin(c.a) * c.v * dt;
        c.x = V.clamp(c.x, 2, W - 2); c.y = V.clamp(c.y, 2, H - 2);
      }

      function draw() {
        const g = ar.g;
        ar.begin();
        if (!track) { g.fillStyle = '#10162a'; g.fillRect(0, 0, W, H); return; }
        g.drawImage(bg, 0, 0, W, H);
        cars.forEach((c) => {
          g.save(); g.translate(c.x, c.y); g.rotate(c.a);
          g.fillStyle = '#0006'; g.fillRect(-2.2, -1.1, 4.8, 2.6);
          g.fillStyle = c.color; g.beginPath(); g.roundRect(-2.4, -1.3, 4.8, 2.6, 0.7); g.fill();
          g.fillStyle = '#10162acc'; g.fillRect(0.2, -1, 1.2, 2);
          g.fillStyle = '#fff'; g.fillRect(2, -1.1, 0.4, 0.5); g.fillRect(2, 0.6, 0.4, 0.5);
          g.restore();
        });
        g.textAlign = 'center'; g.textBaseline = 'middle';
        if (phase === 'count') {
          g.fillStyle = '#000a'; g.beginPath(); g.arc(W / 2, H / 2, 12, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#fff'; g.font = '900 14px system-ui, sans-serif';
          g.fillText(String(Math.ceil(count)), W / 2, H / 2 + 1);
        }
        g.fillStyle = '#fffd'; g.font = '700 3.6px system-ui, sans-serif';
        g.fillText(time.toFixed(1) + ' s', W / 2, 3.5);
      }

      function end() {
        if (done) return;
        done = true;
        const order = finished.slice();
        cars.filter((c) => !c.done).sort((a, b) => b.prog - a.prog).forEach((c) => order.push(c.pi));
        const sc = ctx.players.map((_, pi) => n - order.indexOf(pi));
        const note = n === 1 ? 'Deine Zeit: ' + (cars[0].done ? cars[0].t.toFixed(1) + ' Sekunden' : '—') + ' auf ' + track.name
          : 'Zieleinlauf: ' + order.map((pi, k) => (k + 1) + '. ' + ctx.players[pi].name).join(', ');
        ctx.finish({ scores: n === 1 ? [cars[0].done ? Math.round(cars[0].t * 10) / 10 : 0] : sc, winners: [order[0]], unit: n === 1 ? 'Sekunden' : 'Punkte', note });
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
