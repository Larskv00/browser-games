/* Physik-Spiele: Laserhockey, Billard (8 Ball), Kanonenboote. */
(function () {
  'use strict';
  const { el } = U;
  const { V } = Arena;

  /** Ordnet Pointer auf einem Canvas Spielern zu (für Ziehen mit mehreren Fingern). */
  function dragger(ctx, ar, pickPlayer, onMove, onUp) {
    const map = new Map();
    ctx.on(ar.canvas, 'pointerdown', (e) => {
      if (ctx.over) return;
      e.preventDefault();
      const [x, y] = ar.toWorld(e.clientX, e.clientY);
      const pi = pickPlayer(x, y, e);
      if (pi == null || pi < 0) return;
      map.set(e.pointerId, pi);
      try { ar.canvas.setPointerCapture(e.pointerId); } catch (_) { /* egal */ }
      onMove(pi, x, y, true);
    });
    ctx.on(ar.canvas, 'pointermove', (e) => {
      if (!map.has(e.pointerId)) return;
      const [x, y] = ar.toWorld(e.clientX, e.clientY);
      onMove(map.get(e.pointerId), x, y, false);
    });
    const up = (e) => {
      if (!map.has(e.pointerId)) return;
      const pi = map.get(e.pointerId);
      map.delete(e.pointerId);
      const [x, y] = ar.toWorld(e.clientX, e.clientY);
      if (onUp) onUp(pi, x, y);
    };
    ctx.on(ar.canvas, 'pointerup', up);
    ctx.on(ar.canvas, 'pointercancel', up);
  }

  function winnersOf(arr) { const b = Math.max(...arr); return arr.map((v, i) => v === b ? i : -1).filter((i) => i >= 0); }

  /* ================================================================ Laserhockey */
  const SIDES = { 2: ['bottom', 'top'], 3: ['bottom', 'left', 'top'], 4: ['bottom', 'left', 'top', 'right'] };

  Table.register({
    id: 'laserhockey',
    name: 'Laserhockey',
    category: 'Geschick',
    accent: '#3da5ff',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 2, cpu: true,
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="14" fill="#0b1f3a"/>' +
      '<rect x="14" y="14" width="72" height="72" rx="8" fill="none" stroke="#3da5ff" stroke-width="3"/>' +
      '<line x1="14" y1="50" x2="86" y2="50" stroke="#3da5ff55" stroke-width="2"/><rect x="36" y="11" width="28" height="6" fill="#ff4f6d"/><rect x="36" y="83" width="28" height="6" fill="#35d07f"/>' +
      '<circle cx="50" cy="66" r="9" fill="#35d07f"/><circle cx="56" cy="44" r="5" fill="#fff"/></svg>',
    description: 'Air-Hockey für 2 bis 4: Schieß den Puck ins Tor der anderen.',
    rules: [
      'Zieh deinen Schläger mit dem Finger oder der Maus. Er bleibt in deinem Bereich vor deinem Tor.',
      'Triff den Puck und schieß ihn in ein fremdes Tor.',
      'Wer den Puck zuletzt berührt hat, bekommt den Punkt. Eigentore zählen für niemanden.',
      'Wer zuerst 7 Tore hat, gewinnt. Nach 4 Minuten gewinnt, wer vorne liegt.',
    ],

    start(ctx) {
      const n = ctx.players.length;
      const ar = Arena.canvas(ctx.center, ctx, 100, n === 2 ? 140 : 124);
      const sides = SIDES[n];
      const GOAL = 36, CH = 12, RP = 3.2, RM = 5.5;
      const score = ctx.players.map(() => 0);
      const puck = { x: 0, y: 0, vx: 0, vy: 0, last: -1 };
      let pause = 1.2, done = false, slowT = 0, lastPos = [0, 0];
      const depth = () => (n === 2 ? 50 : Math.min(ar.W, 100) * 0.34);

      function home(side) {
        const W = ar.W, H = 100;
        return { bottom: [W / 2, H - 12], top: [W / 2, 12], left: [12, H / 2], right: [W - 12, H / 2] }[side];
      }
      function clampTo(m, x, y) {
        const W = ar.W, H = 100, d = depth();
        let x0 = RM, x1 = W - RM, y0 = RM, y1 = H - RM;
        if (m.side === 'bottom') y0 = H - d + RM * 0.3;
        if (m.side === 'top') y1 = d - RM * 0.3;
        if (m.side === 'left') x1 = d - RM * 0.3;
        if (m.side === 'right') x0 = W - d + RM * 0.3;
        return [V.clamp(x, x0, x1), V.clamp(y, y0, y1)];
      }
      const mallets = ctx.players.map((p, pi) => {
        const [x, y] = home(sides[pi]);
        return { pi, side: sides[pi], x, y, tx: x, ty: y, vx: 0, vy: 0, cpu: p.cpu, color: p.color };
      });
      ar.onResize = () => mallets.forEach((m) => { [m.x, m.y] = clampTo(m, m.x, m.y); [m.tx, m.ty] = [m.x, m.y]; });

      dragger(ctx, ar, (x, y) => {
        let best = -1, bd = 1e9;
        mallets.forEach((m) => {
          if (m.cpu) return;
          const [cx, cy] = clampTo(m, x, y);
          const d = Math.hypot(cx - x, cy - y) * 3 + Math.hypot(m.x - x, m.y - y);
          if (d < bd) { bd = d; best = m.pi; }
        });
        return best;
      }, (pi, x, y) => { const m = mallets[pi]; [m.tx, m.ty] = clampTo(m, x, y); });

      function resetPuck(toward) {
        puck.x = ar.W / 2; puck.y = 50; puck.last = -1;
        const a = toward != null ? Math.atan2(home(sides[toward])[1] - 50, home(sides[toward])[0] - ar.W / 2) : ctx.rng() * Math.PI * 2;
        puck.vx = Math.cos(a) * 10; puck.vy = Math.sin(a) * 10;
        pause = 1.2;
      }

      function goalAt(side) {
        return sides.indexOf(side);
      }

      function scoreGoal(conceder) {
        ctx.sound('boom');
        ar.spark(puck.x, puck.y, { n: 34, colors: [mallets[conceder].color, '#ffffff', '#ffe95a'], speed: 520, size: 8, glow: 120, ring: 90, gravity: [0, 0], life: 0.8 });
        const s = puck.last;
        if (s >= 0 && s !== conceder) {
          score[s]++;
          ctx.setScore(s, score[s]);
          ctx.toast('Tor für ' + ctx.players[s].name + '!', 1100);
          ctx.setStatus(s, 'Tor!');
          if (score[s] >= 7) { done = true; ctx.finish({ scores: score, winners: [s], unit: 'Tore' }); return; }
        } else ctx.toast(s === conceder ? 'Eigentor!' : 'Tor!', 1000);
        resetPuck(conceder);
      }

      function cpuThink(m, dt) {
        m.think = (m.think || 0) - dt;
        if (m.think > 0) return;
        m.think = 0.12 + ctx.rng() * 0.12;
        // gezielt wird auf eine Ecke des Tors, nicht immer auf die Mitte
        if (m.corner == null || ctx.rng() < 0.06) m.corner = (ctx.rng() - 0.5) * GOAL * 0.8;
        const [hx, hy] = home(m.side);
        const [cx, cy] = clampTo(m, puck.x, puck.y);
        const inZone = Math.hypot(cx - puck.x, cy - puck.y) < RP;
        if (inZone) {
          if (m.aimAt == null || m.aimAt === m.pi || ctx.rng() < 0.01) m.aimAt = mallets[(m.pi + 1 + Math.floor(ctx.rng() * (n - 1))) % n].pi;
          const ts = sides[m.aimAt], flat = ts === 'bottom' || ts === 'top';
          let [gx, gy] = home(ts); if (flat) gx += m.corner; else gy += m.corner;
          const dx = gx - puck.x, dy = gy - puck.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
          const behind = (m.x - puck.x) * ux + (m.y - puck.y) * uy;
          if (behind > -RM * 0.5) {
            // erst hinter den Puck kommen, seitlich ausweichen
            const side = ((m.x - puck.x) * -uy + (m.y - puck.y) * ux) >= 0 ? 1 : -1;
            [m.tx, m.ty] = clampTo(m, puck.x - ux * (RP + RM + 3) - uy * side * (RP + RM + 2), puck.y - uy * (RP + RM + 3) + ux * side * (RP + RM + 2));
          } else {
            [m.tx, m.ty] = clampTo(m, puck.x + ux * 4, puck.y + uy * 4);
          }
        } else {
          const dx = puck.x - hx, dy = puck.y - hy, l = Math.hypot(dx, dy) || 1;
          const err = (ctx.rng() - 0.5) * 20;
          [m.tx, m.ty] = clampTo(m, hx + dx / l * 8 - dy / l * err, hy + dy / l * 8 + dx / l * err);
        }
      }

      function moveMallet(m, dt) {
        if (m.cpu) cpuThink(m, dt);
        const max = m.cpu ? 92 : 400;
        let dx = m.tx - m.x, dy = m.ty - m.y;
        const d = Math.hypot(dx, dy), step = max * dt;
        if (d > step) { dx *= step / d; dy *= step / d; }
        m.vx = dx / dt; m.vy = dy / dt;
        m.x += dx; m.y += dy;
      }

      function hitMallet(m) {
        const dx = puck.x - m.x, dy = puck.y - m.y, d = Math.hypot(dx, dy);
        if (d >= RP + RM || d === 0) return;
        const nx = dx / d, ny = dy / d;
        puck.x = m.x + nx * (RP + RM); puck.y = m.y + ny * (RP + RM);
        const rv = (puck.vx - m.vx) * nx + (puck.vy - m.vy) * ny;
        if (rv < 0) {
          puck.vx -= 1.92 * rv * nx; puck.vy -= 1.92 * rv * ny; ctx.sound('tap');
          if (rv < -60) ar.spark(puck.x, puck.y, { n: 8, colors: [m.color, '#ffffff'], speed: 260, size: 4, gravity: [0, 0], life: 0.35 });
        }
        puck.last = m.pi;
        const sp = Math.hypot(puck.vx, puck.vy);
        if (sp > 170) { puck.vx *= 170 / sp; puck.vy *= 170 / sp; }
      }

      function walls() {
        const W = ar.W, H = 100;
        // abgeschrägte Ecken
        const k = Math.SQRT1_2;
        [[k, k, 0, 0], [-k, k, W, 0], [k, -k, 0, H], [-k, -k, W, H]].forEach(([nx, ny, cx, cy]) => {
          const d = (puck.x - cx) * nx + (puck.y - cy) * ny - CH * k;
          if (d < RP) {
            puck.x += nx * (RP - d); puck.y += ny * (RP - d);
            const vn = puck.vx * nx + puck.vy * ny;
            if (vn < 0) { puck.vx -= 1.9 * vn * nx; puck.vy -= 1.9 * vn * ny; }
          }
        });
        const inGoalX = Math.abs(puck.x - W / 2) < GOAL / 2, inGoalY = Math.abs(puck.y - H / 2) < GOAL / 2;
        if (puck.y > H - RP) {
          const g = goalAt('bottom');
          if (g >= 0 && inGoalX) { if (puck.y > H + RP) scoreGoal(g); return; }
          puck.y = H - RP; puck.vy = -Math.abs(puck.vy) * 0.9;
        }
        if (puck.y < RP) {
          const g = goalAt('top');
          if (g >= 0 && inGoalX) { if (puck.y < -RP) scoreGoal(g); return; }
          puck.y = RP; puck.vy = Math.abs(puck.vy) * 0.9;
        }
        if (puck.x < RP) {
          const g = goalAt('left');
          if (g >= 0 && inGoalY) { if (puck.x < -RP) scoreGoal(g); return; }
          puck.x = RP; puck.vx = Math.abs(puck.vx) * 0.9;
        }
        if (puck.x > W - RP) {
          const g = goalAt('right');
          if (g >= 0 && inGoalY) { if (puck.x > W + RP) scoreGoal(g); return; }
          puck.x = W - RP; puck.vx = -Math.abs(puck.vx) * 0.9;
        }
      }

      const rink = (q, W, H, d) => { q.moveTo(CH, d); q.lineTo(W - CH, d); q.lineTo(W - d, CH); q.lineTo(W - d, H - CH); q.lineTo(W - CH, H - d); q.lineTo(CH, H - d); q.lineTo(d, H - CH); q.lineTo(d, CH); q.closePath(); };
      const bg = Paint.layer(ar, (g) => {
        const W = ar.W, H = 100;
        g.save(); g.beginPath(); rink(g, W, H, 0.4);
        g.fillStyle = Paint.rad(g, W / 2, H / 2, 4, W / 2, H / 2, W * 0.62, [[0, '#3aa4ff'], [0.45, '#0f5fe0'], [1, '#062a8c']]); g.fill(); g.clip();
        // Lichtraster und Luftlöcher
        g.strokeStyle = 'rgba(160,220,255,.16)'; g.lineWidth = 0.25;
        for (let x = W / 2 % 6; x < W; x += 6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
        for (let y = 2; y < H; y += 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
        g.fillStyle = 'rgba(2,14,60,.45)'; for (let x = W / 2 % 6 + 3; x < W; x += 6) for (let y = 5; y < H; y += 6) { Paint.circle(g, x, y, 0.36); g.fill(); }
        // Torräume in der Farbe der Spieler
        mallets.forEach((m) => {
          const [x, y] = { bottom: [W / 2, H], top: [W / 2, 0], left: [0, H / 2], right: [W, H / 2] }[m.side];
          g.fillStyle = Paint.rad(g, x, y, 0, x, y, 26, [[0, Paint.alpha(m.color, 0.75)], [1, Paint.alpha(m.color, 0.08)]]); Paint.circle(g, x, y, 24); g.fill();
          Paint.neon(g, m.color, 0.8, (q) => q.arc(x, y, 24, 0, Math.PI * 2));
        });
        Paint.neon(g, '#7fe0ff', 0.7, (q) => q.arc(W / 2, H / 2, 14, 0, Math.PI * 2));
        Paint.neon(g, '#7fe0ff', 0.5, (q) => q.arc(W / 2, H / 2, 2, 0, Math.PI * 2));
        if (n === 2) Paint.neon(g, '#7fe0ff', 0.6, (q) => { q.moveTo(0, H / 2); q.lineTo(W, H / 2); });
        g.restore();
        Paint.neon(g, '#4ad0ff', 1.5, (q) => rink(q, W, H, 1));
        mallets.forEach((m) => {
          const t = 1.1;
          Paint.neon(g, m.color, 2, (q) => { if (m.side === 'bottom' || m.side === 'top') { const y = m.side === 'top' ? t : H - t; q.moveTo(W / 2 - GOAL / 2, y); q.lineTo(W / 2 + GOAL / 2, y); } else { const x = m.side === 'left' ? t : W - t; q.moveTo(x, H / 2 - GOAL / 2); q.lineTo(x, H / 2 + GOAL / 2); } });
        });
      });
      /** Schläger: dunkler Griff in einem leuchtenden Ring. */
      const malletSprite = (color) => Paint.sprite('mallet' + color, 1.5, (q) => {
        q.fillStyle = Paint.rad(q, 0, 0, 0.7, 0, 0, 1.5, [[0, Paint.alpha(color, 0.9)], [1, Paint.alpha(color, 0)]]); Paint.circle(q, 0, 0, 1.5); q.fill();
        q.fillStyle = Paint.lin(q, 0, -1, 0, 1, ['#2a3a5c', '#0a1024']); Paint.circle(q, 0, 0, 0.98); q.fill();
        q.strokeStyle = color; q.lineWidth = 0.2; Paint.circle(q, 0, 0, 0.86); q.stroke();
        q.strokeStyle = '#ffffff'; q.lineWidth = 0.07; q.stroke();
        q.fillStyle = Paint.rad(q, -0.15, -0.18, 0.02, 0, 0, 0.46, [[0, '#ffffff'], [0.4, Art.lighter(color, 0.35)], [1, Art.darker(color, 0.35)]]); Paint.circle(q, 0, 0, 0.44); q.fill();
      }, 220);
      const puckSprite = Paint.sprite('puck', 1.8, (q) => {
        q.fillStyle = Paint.rad(q, 0, 0, 0.6, 0, 0, 1.8, [[0, 'rgba(255,255,255,.9)'], [0.5, 'rgba(255,240,120,.4)'], [1, 'rgba(255,240,120,0)']]); Paint.circle(q, 0, 0, 1.8); q.fill();
        q.fillStyle = Paint.lin(q, 0, -1, 0, 1, ['#ffffff', '#ffe95a', '#f09a0c']); Paint.circle(q, 0, 0, 1); q.fill(); q.strokeStyle = '#7a4a00'; q.lineWidth = 0.1; q.stroke();
        q.strokeStyle = '#ffffff'; q.lineWidth = 0.1; Paint.circle(q, 0, 0, 0.62); q.stroke();
      });
      const tail = [];
      function draw() {
        const g = ar.g;
        ar.begin();
        bg();
        tail.push([puck.x, puck.y]); if (tail.length > 9) tail.shift();
        tail.forEach(([x, y], i) => { g.fillStyle = 'rgba(255,240,150,' + (i / tail.length * 0.35).toFixed(3) + ')'; Paint.circle(g, x, y, RP * (0.35 + 0.6 * i / tail.length)); g.fill(); });
        Paint.stamp(g, puckSprite, puck.x, puck.y, RP * 1.8);
        mallets.forEach((m) => Paint.stamp(g, malletSprite(m.color), m.x, m.y, RM * 1.5));
      }

      ctx.players.forEach((_, i) => { ctx.setScore(i, 0); ctx.setStatus(i, 'Zieh deinen Schläger'); });
      resetPuck(null);
      ctx.timerBar(240, () => { if (!done) { done = true; ctx.finish({ scores: score, winners: winnersOf(score), unit: 'Tore', note: 'Die Zeit ist um.' }); } });
      ctx.loop((dt) => {
        if (pause > 0) { pause -= dt; mallets.forEach((m) => moveMallet(m, dt)); draw(); return; }
        const sub = 4;
        for (let k = 0; k < sub && !done; k++) {
          const h = dt / sub;
          mallets.forEach((m) => moveMallet(m, h));
          puck.x += puck.vx * h; puck.y += puck.vy * h;
          mallets.forEach(hitMallet);
          walls();
          if (pause > 0) break;
          const f = Math.exp(-0.2 * h);
          puck.vx *= f; puck.vy *= f;
        }
        // festhängender Puck: zurück in die Mitte
        slowT += dt;
        if (slowT > 3) {
          if (Math.hypot(puck.x - lastPos[0], puck.y - lastPos[1]) < 5) resetPuck(null);
          slowT = 0; lastPos = [puck.x, puck.y];
        }
        // stillstehender Puck außerhalb jeder Reichweite: anschubsen
        if (Math.hypot(puck.vx, puck.vy) < 2 && !mallets.some((m) => { const [cx, cy] = clampTo(m, puck.x, puck.y); return Math.hypot(cx - puck.x, cy - puck.y) < RM; })) {
          puck.vx += (ar.W / 2 - puck.x) * 0.02; puck.vy += (50 - puck.y) * 0.02;
        }
        draw();
      });
    },
  });

  /* ================================================================ Billard */
  const BW = 200, BH = 100, BR = 2.7, PR = 5.2;
  const BALLCOL = ['#f7f3e8', '#f7b90c', '#1540c0', '#d8141c', '#5c1f9c', '#f0660c', '#0f7a3a', '#7a1018', '#16171b'];

  Table.register({
    id: 'billard',
    name: 'Billard',
    category: 'Geschick',
    accent: '#2bb673',
    minPlayers: 2, maxPlayers: 2, defaultPlayers: 2, cpu: true,
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="20" width="84" height="60" rx="10" fill="#6b3d1f"/><rect x="14" y="26" width="72" height="48" rx="4" fill="#1f8a4c"/>' +
      '<circle cx="62" cy="50" r="6" fill="#111"/><circle cx="70" cy="44" r="6" fill="#ffc83d"/><circle cx="70" cy="56" r="6" fill="#3d6bff"/><circle cx="32" cy="50" r="6" fill="#fff"/>' +
      '<circle cx="15" cy="27" r="4" fill="#000"/><circle cx="85" cy="73" r="4" fill="#000"/></svg>',
    description: '8 Ball mit echter Kugelphysik: Volle gegen Halbe, die Schwarze zum Schluss.',
    rules: [
      'Drück auf den Tisch und zieh vom weißen Ball weg, wie bei einer Schleuder. Je weiter, desto fester. Loslassen stößt.',
      'Die erste versenkte Kugel legt fest, wer Volle (1–7) und wer Halbe (9–15) spielt.',
      'Versenkst du eine eigene Kugel, bist du nochmal dran.',
      'Foul (Weiße versenkt, nichts oder zuerst eine fremde Kugel getroffen): der Gegner ist dran und darf die Weiße vorher mit dem Finger verschieben.',
      'Sind alle deine Kugeln weg, versenke die Schwarze 8 und du gewinnst. Fällt sie zu früh, verlierst du.',
    ],

    start(ctx) {
      const ar = Arena.canvas(ctx.center, ctx, BH + 16, BW + 16);
      const OX = 8, OY = 8;
      const balls = [];
      const add = (num, x, y) => balls.push({ num, x, y, vx: 0, vy: 0, in: false });
      add(0, 50, BH / 2);
      const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];
      // 8 in die Mitte, sonst gemischt
      const rest = U.rng(ctx.seed).shuffle(order.filter((k) => k !== 8));
      let k = 0;
      for (let col = 0; col < 5; col++) for (let row = 0; row <= col; row++) {
        const num = (col === 2 && row === 1) ? 8 : rest[k++];
        add(num, 140 + col * BR * 1.75, BH / 2 + (row - col / 2) * BR * 2.02);
      }
      const cue = balls[0];
      const POCKETS = [[0, 0], [BW / 2, -1], [BW, 0], [0, BH], [BW / 2, BH + 1], [BW, BH]];
      let turn = ctx.starter(), group = [null, null], moving = false, aim = null, shot = null, done = false;
      let opening = true, inHand = false, carry = false; // Anstoß, Lageverbesserung nach Foul
      const potted = [[], []];

      const groupOf = (num) => num === 0 ? 'cue' : num === 8 ? 'eight' : num < 8 ? 'solid' : 'stripe';
      const left = (pi) => group[pi] ? balls.filter((b) => !b.in && groupOf(b.num) === group[pi]).length : 7;
      const GNAME = { solid: 'Volle', stripe: 'Halbe' };

      function status() {
        ctx.setActive(turn);
        ctx.players.forEach((p, pi) => {
          ctx.setScore(pi, potted[pi].length);
          const g = group[pi] ? GNAME[group[pi]] + ' · noch ' + left(pi) : 'offen';
          ctx.setStatus(pi, (pi === turn ? inHand ? '▶ Weiße verschiebbar · ' : '▶ Am Stoß · ' : '') + g);
        });
      }

      function shoot(dx, dy) {
        if (moving || done) return;
        cue.vx = dx; cue.vy = dy;
        moving = true; inHand = false;
        shot = { first: null, pots: [], foul: false };
        ctx.sound('tap');
      }

      dragger(ctx, ar, () => (moving || done || ctx.players[turn].cpu ? -1 : turn), (pi, x, y, start) => {
        x -= OX; y -= OY;
        if (start) carry = inHand && Math.hypot(x - cue.x, y - cue.y) < BR * 2.4;
        if (carry) {
          const nx = V.clamp(x, BR, BW - BR), ny = V.clamp(y, BR, BH - BR);
          if (!balls.some((b) => b !== cue && !b.in && Math.hypot(b.x - nx, b.y - ny) < BR * 2.05) && !POCKETS.some(([px, py]) => Math.hypot(px - nx, py - ny) < PR + BR)) { cue.x = nx; cue.y = ny; }
          return;
        }
        if (start) aim = { sx: x, sy: y, x, y };
        else if (aim) { aim.x = x; aim.y = y; }
      }, () => {
        carry = false;
        if (!aim) return;
        const p = aimVec();
        aim = null;
        if (p.pow > 0.04) shoot(p.ux * p.pow * 200, p.uy * p.pow * 200);
      });

      function aimVec() {
        // Richtung: vom Finger zur Weißen; Stärke: Abstand vom Startpunkt
        let dx = cue.x - aim.x, dy = cue.y - aim.y;
        const l = Math.hypot(dx, dy) || 1;
        const pull = Math.hypot(aim.x - aim.sx, aim.y - aim.sy);
        return { ux: dx / l, uy: dy / l, pow: Math.min(1, pull / 45) };
      }

      let clack = 0;
      function physics(dt) {
        const sub = 8, h = dt / sub;
        for (let s = 0; s < sub; s++) {
          balls.forEach((b) => {
            if (b.in) return;
            b.x += b.vx * h; b.y += b.vy * h;
            const sp = Math.hypot(b.vx, b.vy);
            if (sp > 0) {
              const ns = Math.max(0, sp - (18 + sp * 0.6) * h);
              b.vx *= ns / sp; b.vy *= ns / sp;
            }
            for (const [px, py] of POCKETS) {
              if (Math.hypot(b.x - px, b.y - py) < PR) {
                b.in = true; b.vx = b.vy = 0; if (shot) shot.pots.push(b.num); ctx.sound('drop');
                ar.spark(px + OX, py + OY, { n: 14, colors: [BALLCOL[b.num > 8 ? b.num - 8 : b.num], '#ffe9a8'], speed: 240, size: 5, glow: 34, life: 0.5 });
                return;
              }
            }
            if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx) * 0.8; }
            if (b.x > BW - BR) { b.x = BW - BR; b.vx = -Math.abs(b.vx) * 0.8; }
            if (b.y < BR) { b.y = BR; b.vy = Math.abs(b.vy) * 0.8; }
            if (b.y > BH - BR) { b.y = BH - BR; b.vy = -Math.abs(b.vy) * 0.8; }
          });
          for (let i = 0; i < balls.length; i++) {
            const a = balls[i];
            if (a.in) continue;
            for (let j = i + 1; j < balls.length; j++) {
              const b = balls[j];
              if (b.in) continue;
              const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
              if (d >= BR * 2 || d === 0) continue;
              const nx = dx / d, ny = dy / d, ov = BR * 2 - d;
              a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2;
              const rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
              if (rv > 0) {
                if (rv > 25 && performance.now() - clack > 70) { clack = performance.now(); ctx.sound('tap'); }
                const imp = rv * 0.97;
                a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
                if (shot && shot.first == null && (a === cue || b === cue)) shot.first = (a === cue ? b : a).num;
              }
            }
          }
        }
        if (balls.every((b) => b.in || Math.hypot(b.vx, b.vy) < 0.4)) {
          balls.forEach((b) => { b.vx = b.vy = 0; });
          moving = false;
          resolve();
        }
      }

      function placeCue() {
        cue.in = false; cue.vx = cue.vy = 0;
        let x = 50, y = BH / 2;
        for (let t = 0; t < 40 && balls.some((b) => b !== cue && !b.in && Math.hypot(b.x - x, b.y - y) < BR * 2.2); t++) { y = BH / 2 + ((t % 2) ? 1 : -1) * Math.ceil(t / 2) * 5; }
        cue.x = x; cue.y = y;
      }

      function end(winner, note) {
        done = true;
        ctx.finish({ scores: potted.map((p) => p.length), winners: [winner], unit: 'Kugeln', note });
      }

      function resolve() {
        const s = shot; shot = null;
        if (!s) return;
        const me = turn, other = 1 - turn;
        const pots = s.pots.filter((x) => x !== 0);
        let foul = s.pots.includes(0) || s.first == null;
        if (!foul && group[me]) {
          const fg = groupOf(s.first);
          if (left(me) + (pots.filter((x) => groupOf(x) === group[me]).length) > 0 ? fg !== group[me] : fg !== 'eight') foul = true;
        }
        pots.forEach((x) => { if (x !== 8) { const owner = group[0] ? (groupOf(x) === group[0] ? 0 : 1) : me; potted[owner].push(x); } });
        const first = opening; opening = false;
        if (first && pots.includes(8)) {
          // Schwarze beim Anstoß: kommt zurück auf den Fußpunkt
          const b8 = balls.find((b) => b.num === 8);
          b8.in = false; b8.x = 150; b8.y = BH / 2; b8.vx = b8.vy = 0;
          while (balls.some((b) => b !== b8 && !b.in && Math.hypot(b.x - b8.x, b.y - b8.y) < BR * 2.05) && b8.x < BW - BR) b8.x += 1;
          pots.splice(pots.indexOf(8), 1);
          ctx.toast('Die Schwarze kommt zurück auf den Tisch', 1500);
        }
        if (pots.includes(8)) {
          const cleared = group[me] && balls.filter((b) => !b.in && groupOf(b.num) === group[me]).length === 0;
          if (cleared && !foul) end(me, ctx.players[me].name + ' versenkt die Schwarze!');
          else end(other, 'Die Schwarze fiel zu früh oder mit Foul.');
          return;
        }
        if (!group[me] && pots.length && !foul) {
          const g = groupOf(pots[0]);
          group[me] = g; group[other] = g === 'solid' ? 'stripe' : 'solid';
          ctx.toast(ctx.players[me].name + ' spielt ' + GNAME[g], 1400);
        }
        if (s.pots.includes(0)) placeCue();
        const own = pots.some((x) => !group[me] || groupOf(x) === group[me]);
        if (foul) { ctx.toast('Foul! ' + ctx.players[other].name + ' darf die Weiße verschieben.', 1600); ctx.sound('bad'); turn = other; inHand = true; }
        else if (!own) turn = other;
        status();
        maybeCpu();
      }

      function pathClear(x0, y0, x1, y1, skip) {
        const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1;
        return !balls.some((b) => {
          if (b.in || skip.includes(b)) return false;
          const t = V.clamp(((b.x - x0) * dx + (b.y - y0) * dy) / L2, 0, 1);
          return Math.hypot(x0 + dx * t - b.x, y0 + dy * t - b.y) < BR * 2.05;
        });
      }

      function maybeCpu() {
        if (done || !ctx.players[turn].cpu) return;
        ctx.after(900, () => {
          if (moving || done) return;
          const me = turn;
          const targets = balls.filter((b) => !b.in && b !== cue && (group[me] ? (left(me) ? groupOf(b.num) === group[me] : b.num === 8) : b.num !== 8));
          let best = null;
          targets.forEach((b) => POCKETS.forEach(([px, py]) => {
            const tx = px - b.x, ty = py - b.y, tl = Math.hypot(tx, ty);
            const gx = b.x - tx / tl * BR * 2, gy = b.y - ty / tl * BR * 2;
            const cx = gx - cue.x, cy = gy - cue.y, cl = Math.hypot(cx, cy);
            const cut = Math.acos(V.clamp((cx * tx + cy * ty) / (cl * tl), -1, 1));
            if (cut > 1.25) return;
            if (!pathClear(cue.x, cue.y, gx, gy, [cue, b]) || !pathClear(b.x, b.y, px, py, [b])) return;
            const val = -cut * 40 - tl * 0.3 - cl * 0.15;
            if (!best || val > best.val) best = { val, gx, gy, dist: cl + tl / Math.max(0.3, Math.cos(cut)) };
          }));
          let ang, pow;
          if (best) { ang = Math.atan2(best.gy - cue.y, best.gx - cue.x); pow = V.clamp(45 + best.dist * 0.75, 55, 190); }
          else {
            const t = targets.sort((p, q) => Math.hypot(p.x - cue.x, p.y - cue.y) - Math.hypot(q.x - cue.x, q.y - cue.y))[0];
            ang = Math.atan2(t.y - cue.y, t.x - cue.x); pow = 120;
          }
          ang += (ctx.rng() - 0.5) * 0.035;
          shoot(Math.cos(ang) * pow, Math.sin(ang) * pow);
        });
      }

      const ballSprite = (num) => Paint.sprite('pool' + num, 1.35, (q) => {
        const col = BALLCOL[num > 8 ? num - 8 : num], D = Art.darker, L = Art.lighter;
        q.fillStyle = Paint.rad(q, 0.16, 0.24, 0.3, 0.16, 0.24, 1.18, [[0, 'rgba(0,0,0,.6)'], [0.65, 'rgba(0,0,0,.4)'], [1, 'rgba(0,0,0,0)']]); Paint.circle(q, 0.16, 0.24, 1.18); q.fill();
        const main = num > 8 ? '#f7f3e8' : col;
        q.save(); Paint.circle(q, 0, 0, 1); q.clip();
        q.fillStyle = main; q.fillRect(-1, -1, 2, 2);
        if (num > 8) { q.fillStyle = col; q.beginPath(); q.moveTo(-1, -0.52); q.quadraticCurveTo(0, -0.7, 1, -0.52); q.lineTo(1, 0.52); q.quadraticCurveTo(0, 0.7, -1, 0.52); q.closePath(); q.fill(); }
        if (num) { q.fillStyle = '#fffdf4'; Paint.circle(q, 0, 0, 0.46); q.fill(); q.fillStyle = '#111'; q.font = '800 ' + (num > 9 ? 0.56 : 0.68) + 'px system-ui, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(String(num), 0, 0.04); }
        q.fillStyle = Paint.rad(q, -0.3, -0.35, 0.3, 0, 0, 1, [[0, 'rgba(0,0,0,0)'], [0.6, 'rgba(0,0,0,.08)'], [1, 'rgba(0,0,0,.62)']]); q.fillRect(-1, -1, 2, 2);
        q.restore();
        q.fillStyle = Paint.rad(q, -0.36, -0.46, 0, -0.36, -0.46, 0.4, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,.75)'], [1, 'rgba(255,255,255,0)']]); Paint.circle(q, -0.36, -0.46, 0.4); q.fill();
        void D; void L;
      }, 180);
      const drawBall = (g, b) => Paint.stamp(g, ballSprite(b.num), b.x + OX, b.y + OY, BR * 1.35);

      const bg = Paint.layer(ar, (g) => {
        const W = BW + 16, H = BH + 16;
        g.save(); g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 40; g.shadowOffsetY = 12; g.fillStyle = '#2a1206'; g.beginPath(); g.roundRect(0, 0, W, H, 6); g.fill(); g.restore();
        g.save(); g.beginPath(); g.roundRect(0, 0, W, H, 6); g.clip();
        Paint.tex(g, 'grainred', 0, 0, W, H, 60);
        g.fillStyle = Paint.lin(g, 0, 0, 0, H, ['rgba(255,220,170,.35)', 'rgba(0,0,0,0)', 'rgba(0,0,0,.45)']); g.fillRect(0, 0, W, H); g.restore();
        g.strokeStyle = '#e8b468'; g.lineWidth = 0.5; g.beginPath(); g.roundRect(0.6, 0.6, W - 1.2, H - 1.2, 5.4); g.stroke();
        // Tuch mit Licht aus der Mitte
        const cx = OX + BW / 2, cy = OY + BH / 2;
        Paint.tex(g, 'felt', OX - 1.5, OY - 1.5, BW + 3, BH + 3, 40);
        g.fillStyle = Paint.rad(g, cx, cy, 10, cx, cy, BW * 0.62, [[0, 'rgba(120,255,170,.16)'], [0.5, 'rgba(0,30,10,.08)'], [1, 'rgba(0,14,4,.62)']]); g.fillRect(OX - 1.5, OY - 1.5, BW + 3, BH + 3);
        // Banden
        const G1 = 7.4, band = (pts, light) => { g.fillStyle = light; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 0.35; g.stroke(); };
        const X = OX, Y = OY, W2 = BW, H2 = BH, m = BW / 2;
        [[X + G1, X + m - 5.4], [X + m + 5.4, X + W2 - G1]].forEach(([a, b]) => {
          band([[a - 3.4, Y - 3.6], [b + 1.4, Y - 3.6], [b, Y - 0.1], [a, Y - 0.1]], '#0c6a34'); band([[a - 3.4, Y + H2 + 3.6], [b + 1.4, Y + H2 + 3.6], [b, Y + H2 + 0.1], [a, Y + H2 + 0.1]], '#18954c');
        });
        band([[X - 3.6, Y + G1 - 3.4], [X - 3.6, Y + H2 - G1 + 3.4], [X - 0.1, Y + H2 - G1], [X - 0.1, Y + G1]], '#0f7a3c'); band([[X + W2 + 3.6, Y + G1 - 3.4], [X + W2 + 3.6, Y + H2 - G1 + 3.4], [X + W2 + 0.1, Y + H2 - G1], [X + W2 + 0.1, Y + G1]], '#0f7a3c');
        // Kopflinie, Punkte, Rauten
        g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 0.3; g.beginPath(); g.moveTo(X + 50, Y); g.lineTo(X + 50, Y + H2); g.stroke(); g.beginPath(); g.arc(X + 50, Y + H2 / 2, 14, Math.PI / 2, Math.PI * 1.5); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.7)'; [[50, 50], [100, 50], [150, 50]].forEach(([a, b]) => { Paint.circle(g, X + a, Y + b, 0.55); g.fill(); });
        const dia = (x, y) => { g.fillStyle = '#fff3d0'; g.strokeStyle = '#6a4a18'; g.lineWidth = 0.15; g.beginPath(); g.moveTo(x, y - 1.1); g.lineTo(x + 0.75, y); g.lineTo(x, y + 1.1); g.lineTo(x - 0.75, y); g.closePath(); g.fill(); g.stroke(); };
        [25, 50, 75, 125, 150, 175].forEach((a) => { dia(X + a, 2.3); dia(X + a, H - 2.3); }); [25, 50, 75].forEach((a) => { dia(2.3, Y + a); dia(W - 2.3, Y + a); });
        // Taschen mit Messingring
        POCKETS.forEach(([px, py]) => {
          const x = px + X, y = py + Y;
          g.fillStyle = Paint.lin(g, x - 6, y - 6, x + 6, y + 6, ['#fff0b8', '#b9821c', '#5a3a08', '#e8b84a']); Paint.circle(g, x, y, PR + 0.9); g.fill();
          g.fillStyle = Paint.rad(g, x, y + 1, 1, x, y, PR - 0.3, [[0, '#000'], [0.75, '#07080a'], [1, '#2c2a26']]); Paint.circle(g, x, y, PR - 0.3); g.fill();
        });
      });

      function draw() {
        const g = ar.g;
        ar.begin();
        bg();
        balls.forEach((b) => { if (!b.in) drawBall(g, b); });
        if (inHand && !moving && !done) {
          const q = (performance.now() / 700) % 1;
          g.strokeStyle = 'rgba(255,255,255,' + (0.9 - q * 0.8).toFixed(2) + ')'; g.lineWidth = 0.6; Paint.circle(g, cue.x + OX, cue.y + OY, BR * (1.3 + q * 1.4)); g.stroke();
        }
        if (aim && !moving) {
          const p = aimVec();
          // Hilfslinie bis zum ersten Treffer
          let hit = null, tmin = 400;
          balls.forEach((b) => {
            if (b.in || b === cue) return;
            const rx = b.x - cue.x, ry = b.y - cue.y, proj = rx * p.ux + ry * p.uy;
            if (proj <= 0) return;
            const perp = Math.abs(rx * p.uy - ry * p.ux);
            if (perp > BR * 2) return;
            const t = proj - Math.sqrt(BR * BR * 4 - perp * perp);
            if (t < tmin) { tmin = t; hit = b; }
          });
          const ex = cue.x + p.ux * tmin, ey = cue.y + p.uy * tmin;
          g.strokeStyle = '#ffffffaa'; g.lineWidth = 0.35; g.setLineDash([1.5, 1.2]);
          g.beginPath(); g.moveTo(cue.x + OX, cue.y + OY); g.lineTo(ex + OX, ey + OY); g.stroke();
          g.setLineDash([]);
          if (hit) {
            g.beginPath(); g.arc(ex + OX, ey + OY, BR, 0, Math.PI * 2); g.stroke();
            const nx = hit.x - ex, ny = hit.y - ey, nl = Math.hypot(nx, ny) || 1;
            g.beginPath(); g.moveTo(hit.x + OX, hit.y + OY); g.lineTo(hit.x + OX + nx / nl * 14, hit.y + OY + ny / nl * 14); g.stroke();
          }
          // Queue
          const back = 4 + p.pow * 14;
          g.save(); g.translate(cue.x + OX, cue.y + OY); g.rotate(Math.atan2(-p.uy, -p.ux));
          const taper = (x0, x1, w0, w1, c) => { g.fillStyle = Paint.lin(g, 0, -w1, 0, w1, c); g.beginPath(); g.moveTo(x0, -w0); g.lineTo(x1, -w1); g.lineTo(x1, w1); g.lineTo(x0, w0); g.closePath(); g.fill(); };
          g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(back + 1, 1.2, 70, 1.4);
          taper(back, back + 0.8, 0.5, 0.52, ['#9ad0ff', '#2a6ab8']); taper(back + 0.8, back + 2.6, 0.52, 0.56, ['#fff', '#d8d2c0']);
          taper(back + 2.6, back + 42, 0.56, 1, ['#fff0c8', '#e0b068', '#9a6a2c']); taper(back + 42, back + 44, 1, 1.02, ['#fff0b8', '#b9821c']); taper(back + 44, back + 72, 1.02, 1.35, ['#6a5a50', '#1c1410', '#000']);
          g.restore();
          const y = OY + BH + 4.2, w = BW * 0.4, x = OX + BW * 0.05;
          g.fillStyle = '#0c0d10'; g.beginPath(); g.roundRect(x - 0.6, y - 0.6, w + 1.2, 3, 1.5); g.fill();
          g.fillStyle = Paint.lin(g, x, 0, x + w, 0, ['#4ad03a', '#ffd21c', '#ff3a2a']); g.beginPath(); g.roundRect(x, y, Math.max(1.8, w * p.pow), 1.8, 0.9); g.fill();
        }
      }

      status();
      ctx.loop((dt) => { if (moving) physics(dt); draw(); });
      maybeCpu();
    },
  });

  /* ================================================================ Kanonenboote */
  Table.register({
    id: 'kanonenboote',
    name: 'Kanonenboote',
    category: 'Geschick',
    accent: '#ff8a3d',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 2, cpu: true,
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="14" fill="#0e3a5c"/>' +
      '<path d="M22 70l14-8 4 8z" fill="#ff4f6d"/><path d="M62 30l14 4-6 10z" fill="#3da5ff"/><circle cx="50" cy="52" r="10" fill="#c9a86a"/>' +
      '<circle cx="44" cy="62" r="2.4" fill="#ffc83d"/><circle cx="52" cy="40" r="2.4" fill="#ffc83d"/></svg>',
    description: 'Steuere dein Boot um die Inseln und versenke die anderen.',
    rules: [
      'Dein Boot fährt von selbst. Halte ◀ oder ▶ zum Lenken, 🔥 feuert.',
      'Jeder Treffer kostet das getroffene Boot ein Leben. Jedes Boot hat 5 Leben.',
      'Inseln halten Kugeln auf. Am Rand kommst du auf der anderen Seite wieder heraus.',
      'Wer als letztes Boot übrig bleibt, gewinnt. Nach 3 Minuten zählen Leben und Treffer.',
    ],

    start(ctx) {
      const n = ctx.players.length;
      const ar = Arena.canvas(ctx.center, ctx, 100, 170);
      const W = 170, H = 100;
      const keys = Arena.keys(ctx);
      const KEYS = [['ArrowLeft', 'ArrowRight', 'ArrowUp'], ['KeyA', 'KeyD', 'KeyW']];
      const r = U.rng(ctx.seed);
      const islands = [];
      for (let t = 0; t < 200 && islands.length < 4; t++) {
        const is = { x: 25 + r() * (W - 50), y: 18 + r() * (H - 36), r: 6 + r() * 6 };
        if (islands.every((o) => Math.hypot(o.x - is.x, o.y - is.y) > o.r + is.r + 14) && Math.hypot(is.x - W / 2, is.y - H / 2) > 4) islands.push(is);
      }
      const starts = [[W / 2, H - 10, -Math.PI / 2], [W / 2, 10, Math.PI / 2], [12, H / 2, 0], [W - 12, H / 2, Math.PI]];
      const order = n === 3 ? [0, 2, 1] : n === 4 ? [0, 2, 1, 3] : [0, 1];
      const ships = ctx.players.map((p, pi) => {
        const [x, y, a] = starts[order[pi]];
        const L = Arena.barBtn(ctx, pi, '◀', 'turn'), F = Arena.barBtn(ctx, pi, '🔥', 'turn'), R = Arena.barBtn(ctx, pi, '▶', 'turn');
        if (p.cpu) [L, F, R].forEach((b) => { b.el.disabled = true; });
        return { pi, x, y, a, lives: 5, hits: 0, inv: 1.5, cool: 0, L, F, R, cpu: p.cpu, color: p.color, ct: 0, cd: 0, cf: false };
      });
      const shots = [];
      const fx = [], splash = []; // Treffer, Wasserfontänen
      let done = false;

      const bg = Paint.layer(ar, (g, v) => {
        Paint.tex(g, 'sea', v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0, 60);
        g.fillStyle = Paint.rad(g, W / 2, H / 2, 20, W / 2, H / 2, W * 0.62, [[0, 'rgba(70,220,240,.28)'], [0.6, 'rgba(0,60,120,.05)'], [1, 'rgba(0,14,48,.6)']]); g.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
        // Bojenkette am Rand
        for (let k = 0; k < 2 * (W + H); k += 6.05) { const [x, y] = k < W ? [k, 0] : k < W + H ? [W, k - W] : k < 2 * W + H ? [2 * W + H - k, H] : [0, 2 * (W + H) - k]; Paint.ball(g, x, y, 0.85, Math.round(k / 6.05) % 2 ? '#f4f6f8' : '#e02a30'); }
        const blob = (is, k, seed) => { g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, q = is.r * k * (1 + 0.07 * Math.sin(a * 3 + seed) + 0.05 * Math.sin(a * 5 + seed * 2)); g.lineTo(is.x + Math.cos(a) * q, is.y + Math.sin(a) * q); } g.closePath(); };
        islands.forEach((is, i) => {
          [[1.5, 'rgba(120,240,240,.22)'], [1.32, 'rgba(170,250,240,.35)'], [1.2, 'rgba(255,255,255,.7)']].forEach(([k, c]) => { blob(is, k, i * 2); g.fillStyle = c; g.fill(); });
          g.save(); blob(is, 1.13, i * 2); g.clip(); Paint.tex(g, 'sand', is.x - is.r * 1.4, is.y - is.r * 1.4, is.r * 2.8, is.r * 2.8, 24); g.restore();
          g.save(); blob(is, 0.78, i * 2 + 1); g.clip(); Paint.tex(g, 'grass', is.x - is.r, is.y - is.r, is.r * 2, is.r * 2, 20); g.restore();
          blob(is, 0.78, i * 2 + 1); g.strokeStyle = 'rgba(30,80,20,.7)'; g.lineWidth = 0.5; g.stroke();
          palm(g, is.x - is.r * 0.2, is.y, is.r * 0.62); if (is.r > 8) palm(g, is.x + is.r * 0.38, is.y + is.r * 0.3, is.r * 0.42);
          g.fillStyle = '#8a8f94'; g.strokeStyle = '#3a3f44'; g.lineWidth = 0.25; g.beginPath(); g.ellipse(is.x + is.r * 0.75, is.y - is.r * 0.45, 1.5, 1.1, 0.4, 0, Math.PI * 2); g.fill(); g.stroke();
        });
      });
      /** Palme von oben mit Schatten. */
      function palm(g, x, y, r) {
        const leaf = (ox, oy, c1, c2) => { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.3; g.save(); g.translate(x + ox, y + oy); g.rotate(a); g.fillStyle = k % 2 ? c1 : c2; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * 0.5, -r * 0.34, r, 0); g.quadraticCurveTo(r * 0.5, r * 0.2, 0, 0); g.fill(); if (c1[0] === '#') { g.strokeStyle = '#123f12'; g.lineWidth = 0.14; g.stroke(); } g.restore(); } };
        leaf(0.9, 1.1, 'rgba(0,0,0,.28)', 'rgba(0,0,0,.28)'); leaf(0, 0, '#3cae34', '#25821f');
        [[0.3, 0.2], [-0.3, 0.1], [0, -0.35]].forEach(([a, b]) => { g.fillStyle = '#6a3e14'; Paint.circle(g, x + a, y + b, 0.34); g.fill(); });
      }

      const wrap = (o) => { o.x = (o.x + W) % W; o.y = (o.y + H) % H; };
      const wdx = (a, b) => { let d = b - a; if (d > W / 2) d -= W; if (d < -W / 2) d += W; return d; };
      const wdy = (a, b) => { let d = b - a; if (d > H / 2) d -= H; if (d < -H / 2) d += H; return d; };

      function fire(s) {
        if (s.cool > 0) return;
        s.cool = 0.55;
        shots.push({ x: s.x + Math.cos(s.a) * 4, y: s.y + Math.sin(s.a) * 4, vx: Math.cos(s.a) * 62, vy: Math.sin(s.a) * 62, life: 1.5, owner: s.pi });
        ctx.sound('tap');
      }

      function cpu(s, dt) {
        s.ct -= dt;
        if (s.ct > 0) return;
        s.ct = 0.1;
        const foes = ships.filter((o) => o !== s && o.lives > 0);
        if (!foes.length) return;
        const t = foes.sort((p, q) => Math.hypot(wdx(s.x, p.x), wdy(s.y, p.y)) - Math.hypot(wdx(s.x, q.x), wdy(s.y, q.y)))[0];
        const dx = wdx(s.x, t.x), dy = wdy(s.y, t.y), d = Math.hypot(dx, dy);
        const lead = d / 62;
        let ang = Math.atan2(dy + Math.sin(t.a) * 16 * lead, dx + Math.cos(t.a) * 16 * lead);
        // zu nah dran: erst abdrehen und Abstand holen, sonst drehen sich beide nur im Kreis
        if (d < 15 && !(s.flee > 0)) { s.flee = 1.2 + ctx.rng() * 0.8; s.side = V.angDiff(ang, s.a) >= 0 ? 1 : -1; }
        s.flee = (s.flee || 0) - 0.1;
        const away = s.flee > 0;
        if (away) ang += s.side * 2.3;
        let diff = V.angDiff(s.a, ang);
        // Inseln ausweichen
        const ahead = islands.find((is) => Math.hypot(s.x + Math.cos(s.a) * 10 - is.x, s.y + Math.sin(s.a) * 10 - is.y) < is.r + 4);
        if (ahead) diff = V.angDiff(s.a, Math.atan2(s.y - ahead.y, s.x - ahead.x)) > 0 ? 1 : -1;
        if (s.aimErr == null || ctx.rng() < 0.08) s.aimErr = (ctx.rng() - 0.5) * 0.8;
        diff += ahead ? 0 : s.aimErr;
        s.cd = V.clamp(diff / 0.26, -1, 1);
        s.cf = !away && Math.abs(diff) < 0.14 && d < 62 && ctx.rng() < 0.1;
      }

      function hit(s, by) {
        if (s.inv > 0 || s.lives <= 0) return;
        s.lives--; s.inv = 1.6;
        fx.push({ x: s.x, y: s.y, t: 0.6 });
        ctx.sound('boom');
        ar.spark(s.x, s.y, { n: s.lives ? 22 : 46, colors: ['#ffe14a', '#ff8a2a', '#ff4a2a', '#5a5a66', s.color], kind: 'shard', speed: s.lives ? 320 : 520, size: s.lives ? 7 : 11, glow: s.lives ? 60 : 130, life: 0.8 });
        if (by != null) { ships[by].hits++; ctx.setStatus(by, 'Treffer!'); }
        ctx.setScore(s.pi, '❤'.repeat(Math.max(0, s.lives)) || '✖');
        ctx.setStatus(s.pi, s.lives ? 'Getroffen!' : 'Versenkt');
        const alive = ships.filter((o) => o.lives > 0);
        if (alive.length <= 1 && !done) {
          done = true;
          ctx.finish({ scores: ships.map((o) => o.lives * 10 + o.hits), winners: alive.length ? [alive[0].pi] : [], unit: 'Punkte', note: alive.length ? ctx.players[alive[0].pi].name + ' beherrscht das Meer.' : '' });
        }
      }

      function draw() {
        const g = ar.g;
        ar.begin();
        bg();
        const now = performance.now() / 1000;
        g.strokeStyle = 'rgba(210,245,255,.3)'; g.lineWidth = 0.35;
        for (let i = 0; i < 26; i++) { const x = (i * 47.3 + now * 2.2) % (W + 12) - 6, y = (i * 31.7) % H, a = 1.6 + Math.sin(now * 1.4 + i) * 0.7; g.beginPath(); g.arc(x, y, a, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); g.beginPath(); g.arc(x + a * 1.6, y + 0.2, a * 0.8, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
        ships.forEach((s) => {
          if (s.lives <= 0) return;
          (s.wake = s.wake || []).push([s.x, s.y]); if (s.wake.length > 34) s.wake.shift();
          s.wake.forEach(([x, y], i) => { if (i % 3) return; const q = i / s.wake.length; g.fillStyle = 'rgba(235,250,255,' + (q * 0.3).toFixed(3) + ')'; Paint.circle(g, x, y, 2.6 - q * 1.2); g.fill(); });
        });
        splash.forEach((p) => { g.strokeStyle = 'rgba(235,252,255,' + (1 - p.t / 0.5).toFixed(2) + ')'; g.lineWidth = 0.7 * (1 - p.t / 0.5) + 0.1; Paint.circle(g, p.x, p.y, 0.8 + p.t * 7); g.stroke(); Paint.circle(g, p.x, p.y, 0.3 + p.t * 3.5); g.stroke(); });
        shots.forEach((b) => { g.fillStyle = 'rgba(255,255,255,.25)'; Paint.circle(g, b.x - b.vx * 0.025, b.y - b.vy * 0.025, 1.1); g.fill(); Paint.ball(g, b.x, b.y, 1.25, '#2c3036'); });
        ships.forEach((s) => {
          if (s.lives <= 0) return;
          if (s.inv > 0 && Math.floor(s.inv * 10) % 2) return;
          Paint.ship(g, s.x, s.y, 5.6, s.color, s.a);
        });
        fx.forEach((f) => { g.globalAlpha = Math.min(1, f.t * 2.4); Paint.sym(g, 'knall', f.x, f.y, 8 + 14 * (0.6 - f.t)); g.globalAlpha = 1; });
      }

      ships.forEach((s) => { ctx.setScore(s.pi, '❤'.repeat(s.lives)); ctx.setStatus(s.pi, 'Leinen los!'); });
      ctx.timerBar(180, () => {
        if (done) return;
        done = true;
        const sc = ships.map((o) => o.lives * 10 + o.hits);
        ctx.finish({ scores: sc, winners: winnersOf(sc), unit: 'Punkte', note: 'Zeit um: 10 pro Leben, 1 pro Treffer.' });
      });
      ctx.loop((dt) => {
        ships.forEach((s) => {
          if (s.lives <= 0) return;
          s.inv -= dt; s.cool -= dt;
          let turn, shoot;
          if (s.cpu) { cpu(s, dt); turn = s.cd; shoot = s.cf; }
          else {
            const km = KEYS[s.pi] || [];
            turn = ((s.R.down || keys.has(km[1])) ? 1 : 0) - ((s.L.down || keys.has(km[0])) ? 1 : 0);
            shoot = s.F.down || keys.has(km[2]);
          }
          s.a += turn * 2.6 * dt;
          if (shoot) fire(s);
          s.x += Math.cos(s.a) * 17 * dt; s.y += Math.sin(s.a) * 17 * dt;
          wrap(s);
          islands.forEach((is) => {
            const dx = s.x - is.x, dy = s.y - is.y, d = Math.hypot(dx, dy), m = is.r + 3.5;
            if (d < m) { s.x = is.x + dx / d * m; s.y = is.y + dy / d * m; s.a = Math.atan2(dy, dx) + V.angDiff(Math.atan2(dy, dx), s.a) * 0.3; }
          });
        });
        for (let i = 0; i < ships.length; i++) for (let j = i + 1; j < ships.length; j++) {
          const a = ships[i], b = ships[j];
          const dx = wdx(a.x, b.x), dy = wdy(a.y, b.y), d = Math.hypot(dx, dy) || 1;
          if (a.lives > 0 && b.lives > 0 && d < 6) {
            const push = (6 - d) / 2;
            a.x -= dx / d * push; a.y -= dy / d * push; b.x += dx / d * push; b.y += dy / d * push;
            a.a += 0.04; b.a += 0.04;
          }
        }
        for (let i = shots.length - 1; i >= 0; i--) {
          const b = shots[i];
          b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; wrap(b);
          let gone = b.life <= 0 || islands.some((is) => Math.hypot(b.x - is.x, b.y - is.y) < is.r + 1);
          if (!gone) {
            const t = ships.find((s) => s.pi !== b.owner && s.lives > 0 && Math.hypot(s.x - b.x, s.y - b.y) < 3.6);
            if (t) { hit(t, b.owner); gone = true; }
          }
          if (gone) { shots.splice(i, 1); if (b.life <= 0) splash.push({ x: b.x, y: b.y, t: 0 }); }
        }
        for (let i = splash.length - 1; i >= 0; i--) { splash[i].t += dt; if (splash[i].t > 0.48) splash.splice(i, 1); }
        for (let i = fx.length - 1; i >= 0; i--) { fx[i].t -= dt; if (fx[i].t <= 0) fx.splice(i, 1); }
        draw();
      });
    },
  });
})();
