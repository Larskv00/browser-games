/* Flatterflug: Tippen lässt den Vogel flattern, durch die Lücken fliegen. Alle fliegen dieselbe Strecke. */
(function () {
  'use strict';
  // Weltkoordinaten: Höhe 100 Einheiten, Breite je nach Bereich
  const GRAV = 190, FLAP = -64, R = 3.6;
  const PIPE_W = 11, GAP = 31, SPACING = 52;
  const START_SPEED = 34, MAX_SPEED = 58;

  Table.register({
    id: 'flatterflug',
    name: 'Flatterflug',
    category: 'Geschick',
    accent: '#35d07f',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, cpu: true,
    layout: 'zones',
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="14" fill="#1c6a8f"/>' +
      '<rect x="62" y="8" width="16" height="30" fill="#35d07f"/><rect x="62" y="64" width="16" height="28" fill="#35d07f"/>' +
      '<ellipse cx="36" cy="50" rx="13" ry="11" fill="#ffc83d"/><circle cx="41" cy="46" r="3" fill="#0d1428"/>' +
      '<path d="M48 50l8 3-8 3z" fill="#ff8a3d"/><path d="M26 50c-6-6-10 2-4 6" fill="#fff"/></svg>',
    description: 'Flieg durch die Lücken und sammle Münzen, 60 Sekunden lang.',
    rules: [
      'Tippe irgendwo in deinen Bereich, dann flattert dein Vogel nach oben.',
      'Jede Säule, die du schaffst, bringt 10 Punkte, jede Münze 5 Punkte.',
      'Stößt du an, geht es nach einem Moment vor derselben Säule weiter. Du verlierst nur Zeit und Tempo.',
      'Alle fliegen dieselbe Strecke. Je länger du ohne Absturz fliegst, desto schneller wird sie.',
      'Nach 60 Sekunden zählen die Punkte.',
    ],

    start(ctx) {
      const { el } = ctx;
      const gapY = (i) => 18 + U.rng(ctx.seed + i * 104729)() * 64;
      let countdown = 3;

      const birds = ctx.zones.map((z, pi) => {
        const canvas = el('canvas.ff-canvas');
        z.body.appendChild(canvas);
        const b = { pi, canvas, g: canvas.getContext('2d'), y: 50, vy: 0, alive: true, dist: 0, speed: START_SPEED, fly: 0, score: 0, best: 0, got: new Set(), wait: 0, inv: 0, hover: false, wing: 0, W: 100, z, cpu: ctx.players[pi].cpu, err: [] };
        const fit = () => {
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const w = z.body.clientWidth, h = z.body.clientHeight;
          canvas.width = Math.max(1, Math.round(w * dpr));
          canvas.height = Math.max(1, Math.round(h * dpr));
          b.W = 100 * w / Math.max(1, h);
        };
        fit();
        const ro = new ResizeObserver(fit);
        ro.observe(z.body);
        b.ro = ro;
        ctx.tap(z.body, () => { if (!b.cpu) flap(b); });
        return b;
      });

      function flap(b) {
        if (!b.alive || countdown > 0) return;
        b.hover = false;
        b.vy = FLAP;
        b.wing = 1;
        if (!b.cpu) ctx.sound('flap');
      }
      /** Münzen hinter Säule i, für alle gleich: [id, x, y] */
      const coinCache = [];
      function coins(i) {
        if (coinCache[i]) return coinCache[i];
        const r = U.rng(ctx.seed + 77 + i * 7919), y0 = gapY(i), y1 = gapY(i + 1), n = [0, 1, 3, 3, 5][Math.floor(r() * 5)], bow = (r() - 0.5) * 34;
        return (coinCache[i] = Array.from({ length: n }, (_, k) => {
          const f = n === 1 ? 0.5 : 0.18 + 0.64 * k / (n - 1);
          return [i + ':' + k, 60 + i * SPACING + PIPE_W + (SPACING - PIPE_W) * f, Math.max(9, Math.min(88, y0 + (y1 - y0) * f + Math.sin(f * Math.PI) * bow))];
        }));
      }
      const birdX = (b) => Math.min(30, b.W * 0.28);

      function draw(b) {
        const { g, canvas, dist } = b;
        const s = canvas.height / 100;
        g.setTransform(s, 0, 0, s, 0, 0);
        // Himmel mit Wolken, Hügel in zwei Tiefen
        g.fillStyle = Paint.lin(g, 0, 0, 0, 100, ['#1f9df0', '#7fd4ff', '#e4f8ff']); g.fillRect(0, 0, b.W, 100);
        for (let k = -1; k < b.W / 46 + 2; k++) {
          const i = k + Math.floor(dist * 0.12 / 46);
          Paint.cloud(g, i * 46 - dist * 0.12 + 10, 14 + (Math.abs(i * 37) % 34), 5 + (Math.abs(i * 13) % 4));
        }
        [[0.22, '#8fd0a0', 34, 24, 90], [0.45, '#4fae5c', 26, 17, 94]].forEach(([v, col, step, r, y]) => {
          g.fillStyle = col;
          for (let k = -1; k < b.W / step + 2; k++) { g.beginPath(); g.ellipse(k * step - (dist * v) % step, y, r, r * 0.8, 0, Math.PI, 0); g.fill(); }
        });
        // Säulen
        const first = Math.max(0, Math.floor((dist - birdX(b) - PIPE_W) / SPACING) - 1);
        for (let i = first; i < first + Math.ceil(b.W / SPACING) + 3; i++) {
          const px = 60 + i * SPACING - dist + birdX(b);
          if (px > b.W + 2) break;
          const gy = gapY(i);
          pillar(g, px, 0, gy - GAP / 2, true);
          pillar(g, px, gy + GAP / 2, 95 - (gy + GAP / 2), false);
        }
        // Münzen drehen sich
        for (let i = first; i < first + Math.ceil(b.W / SPACING) + 3; i++) coins(i).forEach(([id, x, y]) => {
          if (b.got.has(id)) return;
          const px = x - dist + birdX(b);
          if (px < -4 || px > b.W + 4) return;
          const w = Math.abs(Math.cos(performance.now() / 260 + x)) * 0.85 + 0.15;
          g.save(); g.translate(px, y); g.scale(w, 1); Paint.sym(g, 'muenze', 0, 0, 6.4); g.restore();
        });
        // Boden
        g.fillStyle = Paint.lin(g, 0, 94, 0, 100, ['#8a5a2c', '#5a3616']); g.fillRect(0, 95, b.W, 5);
        g.fillStyle = Paint.lin(g, 0, 92.6, 0, 96, ['#8ee04a', '#3c9a22']); g.fillRect(0, 93.4, b.W, 2.4);
        g.fillStyle = '#3c9a22'; g.beginPath(); for (let x = -(dist % 3); x < b.W + 3; x += 3) { g.moveTo(x, 95.6); g.lineTo(x + 1.5, 97.2); g.lineTo(x + 3, 95.6); } g.fill();
        // Vogel
        if (b.inv > 0 && b.alive) g.globalAlpha = Math.floor(b.inv * 9) % 2 ? 0.45 : 1;
        Paint.bird(g, birdX(b), b.y, R * 1.12, ctx.players[b.pi].color, b.wing, Math.max(-0.5, Math.min(1.1, b.vy / 90)), !b.alive);
        g.globalAlpha = 1;
        // Punkte groß im Bild
        Paint.text(g, String(b.score), b.W * 0.7, 13, 14, { edge: '#0c3a7a' });
        if (countdown > 0) {
          Paint.text(g, String(Math.ceil(countdown)), b.W / 2, 48, 30, { fill: '#ffe14a', edge: '#7a2a00' });
          Paint.text(g, 'Tippen zum Flattern', b.W / 2, 71, 7.5, { edge: '#0c3a7a' });
        } else if (!b.alive) Paint.text(g, 'Autsch!', b.W / 2, 48, 17, { fill: '#ff5a4a', edge: '#4a0408' });
        else if (b.hover) Paint.text(g, 'Tippen!', b.W / 2, 71, 10, { edge: '#0c3a7a' });
      }

      /** Holzpfahl mit Mooskappe, oben hängend oder unten stehend. */
      function pillar(g, x, y, h, hang) {
        if (h <= 0) return;
        g.save(); g.translate(x, y);
        g.fillStyle = Paint.lin(g, 0, 0, PIPE_W, 0, ['#5a3414', '#b87a3c', '#e0a864', '#a06228', '#4a290e']); g.fillRect(0, 0, PIPE_W, h);
        g.strokeStyle = 'rgba(60,30,8,.55)'; g.lineWidth = 0.45;
        for (let k = 6; k < h - 3; k += 9) { const q = hang ? h - k : k + 3; g.beginPath(); g.moveTo(0, q); g.quadraticCurveTo(PIPE_W / 2, q + 1.6, PIPE_W, q); g.stroke(); }
        g.strokeStyle = '#3a1f08'; g.lineWidth = 0.6; g.strokeRect(0, -1, PIPE_W, h + 2);
        const cy = hang ? h - 4.4 : 0;
        g.fillStyle = Paint.lin(g, -1.4, 0, PIPE_W + 1.4, 0, ['#2f7a16', '#9be84e', '#62c02c', '#23600e']); g.strokeStyle = '#1c4a0a'; g.lineWidth = 0.5;
        g.beginPath(); g.roundRect(-1.4, cy, PIPE_W + 2.8, 4.4, 1.6); g.fill(); g.stroke();
        g.restore();
      }

      function collide(b) {
        const dist = b.dist;
        if (b.y + R > 94) return true;
        if (b.inv > 0) return false;
        const bx = birdX(b);
        const i = Math.floor((dist - 60 + R + PIPE_W) / SPACING);
        for (const k of [i - 1, i, i + 1]) {
          if (k < 0) continue;
          const px = 60 + k * SPACING - dist + bx;
          if (bx + R * 0.9 > px && bx - R * 0.9 < px + PIPE_W) {
            const gy = gapY(k);
            if (b.y - R * 0.85 < gy - GAP / 2 || b.y + R * 0.85 > gy + GAP / 2) return true;
          }
        }
        return false;
      }

      /** Computer: hält sich knapp unter der Mitte der nächsten Lücke, manchmal verschätzt er sich. */
      function think(b) {
        const i = Math.max(0, Math.ceil((b.dist - 60 - PIPE_W - R) / SPACING)), near = 60 + i * SPACING - b.dist < SPACING * 0.75;
        if (b.err[i] == null) b.err[i] = ctx.rng() < 0.1 ? (ctx.rng() < 0.5 ? -1 : 1) * 17 : (ctx.rng() - 0.5) * 8;
        const want = (near || !i ? gapY(i) : (gapY(i) + gapY(i - 1)) / 2) + 6 + b.err[i];
        if (b.y > want && b.vy > -12) flap(b);
      }
      function crash(b) {
        b.alive = false; b.wait = 1.25; b.vy = Math.min(b.vy, -30); b.err = [];
        ctx.sound('boom');
        ctx.setStatus(b.pi, 'Autsch!');
        const s = b.canvas.clientHeight / 100, z = b.z.rot * Math.PI / 180, [cx, cy] = Fx.at(ctx.stage, b.canvas);
        const dx = (birdX(b) - b.W / 2) * s, dy = (b.y - 50) * s;
        ctx.fx.burst([cx + dx * Math.cos(z) - dy * Math.sin(z), cy + dx * Math.sin(z) + dy * Math.cos(z)], { n: 22, colors: [ctx.players[b.pi].color, '#ffffff', '#ffe14a'], speed: 300, size: 7, glow: 50 });
      }
      function respawn(b) {
        const i = Math.max(0, Math.floor((b.dist - 60 + R + PIPE_W) / SPACING));
        const px = 60 + i * SPACING - b.dist, k = px < -PIPE_W ? i + 1 : i;
        b.dist = Math.max(0, 60 + k * SPACING - 36);
        b.y = gapY(k); b.vy = 0; b.fly = 0; b.alive = true; b.hover = true; b.wait = 1.4; b.inv = 1.6;
        ctx.setStatus(b.pi, 'Weiter geht’s');
      }

      ctx.players.forEach((_, i) => { ctx.setScore(i, 0); ctx.setStatus(i, 'Gleich geht’s los'); });
      let started = false;

      ctx.loop((dt) => {
        if (countdown > 0) {
          countdown -= dt;
          birds.forEach((b) => { b.y = 50 + Math.sin(performance.now() / 200 + b.pi) * 2; });
          if (countdown <= 0) ctx.players.forEach((_, i) => ctx.setStatus(i, 'Flieg!'));
          birds.forEach(draw);
          return;
        }
        if (!started) {
          started = true;
          ctx.timerBar(60, () => ctx.finish({ scores: birds.map((b) => b.score), unit: 'Punkte', note: birds.map((b) => ctx.players[b.pi].name + ': ' + b.best + ' Säulen').join(', ') }));
        }
        birds.forEach((b) => {
          b.wing = Math.max(0, b.wing - dt * 5);
          b.inv = Math.max(0, b.inv - dt);
          if (!b.alive) {
            b.vy += GRAV * dt; b.y = Math.min(94 - R, b.y + b.vy * dt);
            b.wait -= dt;
            if (b.wait <= 0) respawn(b);
            return;
          }
          if (b.hover) { // nach dem Absturz kurz schweben, bis getippt wird
            b.wait -= dt; b.y += Math.sin(performance.now() / 160) * 0.06;
            if (b.wait <= 0 || (b.cpu && b.wait < 1)) flap(b);
            return;
          }
          b.fly += dt;
          b.speed = Math.min(MAX_SPEED, START_SPEED + b.fly * 0.75);
          b.dist += b.speed * dt;
          if (b.cpu) think(b);
          b.vy += GRAV * dt;
          b.y += b.vy * dt;
          if (b.y < R) { b.y = R; b.vy = Math.max(0, b.vy); }
          const passed = Math.max(0, Math.floor((b.dist - 60 - PIPE_W) / SPACING) + 1);
          if (passed > b.best) { b.score += (passed - b.best) * 10; b.best = passed; ctx.setScore(b.pi, b.score); if (!b.cpu) ctx.sound('tap'); }
          for (let i = Math.max(0, passed - 1); i <= passed + 1; i++) coins(i).forEach(([id, x, y]) => {
            if (b.got.has(id) || Math.hypot(x - b.dist, y - b.y) > R + 3.4) return;
            b.got.add(id); b.score += 5; ctx.setScore(b.pi, b.score);
            if (!b.cpu) ctx.sound('good');
          });
          if (collide(b)) crash(b);
        });
        birds.forEach(draw);
      });

      return { destroy() { birds.forEach((b) => b.ro.disconnect()); } };
    },
  });
})();
