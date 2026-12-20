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
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2,
    layout: 'zones',
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="14" fill="#1c6a8f"/>' +
      '<rect x="62" y="8" width="16" height="30" fill="#35d07f"/><rect x="62" y="64" width="16" height="28" fill="#35d07f"/>' +
      '<ellipse cx="36" cy="50" rx="13" ry="11" fill="#ffc83d"/><circle cx="41" cy="46" r="3" fill="#0d1428"/>' +
      '<path d="M48 50l8 3-8 3z" fill="#ff8a3d"/><path d="M26 50c-6-6-10 2-4 6" fill="#fff"/></svg>',
    description: 'Halte deinen Vogel in der Luft und flieg durch die Lücken.',
    rules: [
      'Tippe irgendwo in deinen Bereich, dann flattert dein Vogel nach oben.',
      'Flieg durch die Lücken und berühre weder Säulen noch Boden.',
      'Alle fliegen dieselbe Strecke, sie wird mit der Zeit schneller.',
      'Wer am weitesten kommt, gewinnt.',
    ],

    start(ctx) {
      const { el } = ctx;
      const gapY = (i) => 18 + U.rng(ctx.seed + i * 104729)() * 64;
      let countdown = 3;

      const birds = ctx.zones.map((z, pi) => {
        const canvas = el('canvas.ff-canvas');
        z.body.appendChild(canvas);
        const b = { pi, canvas, g: canvas.getContext('2d'), y: 50, vy: 0, alive: true, dist: 0, score: 0, wing: 0, W: 100, z };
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
        ctx.tap(z.body, () => {
          if (!b.alive || countdown > 0) return;
          b.vy = FLAP;
          b.wing = 1;
          ctx.sound('flap');
        });
        return b;
      });

      let dist = 0, speed = START_SPEED, elapsed = 0;
      const birdX = (b) => Math.min(30, b.W * 0.28);

      function draw(b) {
        const { g, canvas } = b;
        const s = canvas.height / 100;
        g.setTransform(s, 0, 0, s, 0, 0);
        // Himmel
        const sky = g.createLinearGradient(0, 0, 0, 100);
        sky.addColorStop(0, '#1b3d6e'); sky.addColorStop(1, '#3f8fb8');
        g.fillStyle = sky; g.fillRect(0, 0, b.W, 100);
        // Hügel im Hintergrund (Parallax)
        g.fillStyle = '#2c6f8f';
        for (let k = -1; k < b.W / 40 + 2; k++) {
          const x = k * 40 - (dist * 0.3) % 40;
          g.beginPath(); g.arc(x, 100, 26, Math.PI, 0); g.fill();
        }
        // Säulen
        const first = Math.max(0, Math.floor((dist - birdX(b) - PIPE_W) / SPACING) - 1);
        for (let i = first; i < first + Math.ceil(b.W / SPACING) + 3; i++) {
          const px = 60 + i * SPACING - dist + birdX(b);
          if (px > b.W + 2) break;
          const gy = gapY(i);
          g.fillStyle = '#35d07f';
          g.fillRect(px, 0, PIPE_W, gy - GAP / 2);
          g.fillRect(px, gy + GAP / 2, PIPE_W, 100 - (gy + GAP / 2));
          g.fillStyle = '#1f9a5a';
          g.fillRect(px - 1.2, gy - GAP / 2 - 4, PIPE_W + 2.4, 4);
          g.fillRect(px - 1.2, gy + GAP / 2, PIPE_W + 2.4, 4);
        }
        // Boden
        g.fillStyle = '#7a5a3a'; g.fillRect(0, 95, b.W, 5);
        g.fillStyle = '#4caf50'; g.fillRect(0, 94, b.W, 1.6);
        // Vogel
        const bx = birdX(b);
        g.save();
        g.translate(bx, b.y);
        g.rotate(Math.max(-0.5, Math.min(1.1, b.vy / 90)));
        g.globalAlpha = b.alive ? 1 : 0.55;
        g.fillStyle = ctx.players[b.pi].color;
        g.beginPath(); g.ellipse(0, 0, R * 1.25, R, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffffcc';
        g.beginPath(); g.ellipse(-1.2, 0.6 - b.wing * 1.6, 2.2, 1.3, -0.4, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(1.9, -1, 1.25, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#0d1428'; g.beginPath(); g.arc(2.3, -1, 0.6, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ff8a3d'; g.beginPath(); g.moveTo(4, -0.3); g.lineTo(6.4, 0.5); g.lineTo(4, 1.3); g.fill();
        g.restore();
        // Punkte groß im Bild
        g.fillStyle = '#ffffffd0';
        g.font = '900 12px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(String(b.score), b.W / 2, 16);
        if (countdown > 0) {
          g.font = '900 26px system-ui, sans-serif';
          g.fillText(String(Math.ceil(countdown)), b.W / 2, 58);
          g.font = '700 6px system-ui, sans-serif';
          g.fillText('Tippen zum Flattern', b.W / 2, 70);
        } else if (!b.alive) {
          g.font = '900 10px system-ui, sans-serif';
          g.fillText('Aus!', b.W / 2, 52);
        }
      }

      function collide(b) {
        if (b.y + R > 94 || b.y - R < 0) return true;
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

      ctx.players.forEach((_, i) => { ctx.setScore(i, 0); ctx.setStatus(i, 'Gleich geht’s los'); });

      ctx.loop((dt) => {
        if (countdown > 0) {
          countdown -= dt;
          birds.forEach((b) => { b.y = 50 + Math.sin(performance.now() / 200 + b.pi) * 2; });
          if (countdown <= 0) ctx.players.forEach((_, i) => ctx.setStatus(i, 'Flieg!'));
          birds.forEach(draw);
          return;
        }
        elapsed += dt;
        speed = Math.min(MAX_SPEED, START_SPEED + elapsed * 0.55);
        dist += speed * dt;
        birds.forEach((b) => {
          b.wing = Math.max(0, b.wing - dt * 5);
          if (!b.alive) {
            if (b.y < 94 - R) { b.vy += GRAV * dt; b.y = Math.min(94 - R, b.y + b.vy * dt); }
            return;
          }
          b.vy += GRAV * dt;
          b.y += b.vy * dt;
          const passed = Math.max(0, Math.floor((dist - 60 - PIPE_W) / SPACING) + 1);
          if (passed !== b.score) { b.score = passed; ctx.setScore(b.pi, passed); ctx.sound('tap'); }
          if (collide(b)) {
            b.alive = false;
            b.vy = Math.max(b.vy, 10);
            ctx.sound('boom');
            ctx.setStatus(b.pi, 'Aus! ' + b.score + ' Säulen');
          }
        });
        birds.forEach(draw);
        if (birds.every((b) => !b.alive)) {
          ctx.finish({ scores: birds.map((b) => b.score), unit: 'Säulen' });
        }
      });

      return { destroy() { birds.forEach((b) => b.ro.disconnect()); } };
    },
  });
})();
