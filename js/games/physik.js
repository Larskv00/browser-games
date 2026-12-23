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
        const [hx, hy] = home(m.side);
        const [cx, cy] = clampTo(m, puck.x, puck.y);
        const inZone = Math.hypot(cx - puck.x, cy - puck.y) < RP;
        if (inZone) {
          if (m.aimAt == null || m.aimAt === m.pi || ctx.rng() < 0.01) m.aimAt = mallets[(m.pi + 1 + Math.floor(ctx.rng() * (n - 1))) % n].pi;
          const [gx, gy] = home(sides[m.aimAt]);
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
          const err = (ctx.rng() - 0.5) * 14;
          [m.tx, m.ty] = clampTo(m, hx + dx / l * 8 - dy / l * err, hy + dy / l * 8 + dx / l * err);
        }
      }

      function moveMallet(m, dt) {
        if (m.cpu) cpuThink(m, dt);
        const max = m.cpu ? 80 : 400;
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
        if (rv < 0) { puck.vx -= 1.9 * rv * nx; puck.vy -= 1.9 * rv * ny; ctx.sound('tap'); }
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

      function draw() {
        const g = ar.g, W = ar.W, H = 100;
        ar.begin();
        g.fillStyle = '#0a1a33'; g.fillRect(0, 0, W, H);
        g.strokeStyle = '#3da5ff33'; g.lineWidth = 0.6;
        g.beginPath(); g.arc(W / 2, H / 2, 14, 0, Math.PI * 2); g.stroke();
        if (n === 2) { g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke(); }
        mallets.forEach((m) => {
          g.fillStyle = m.color + '14';
          const d = depth();
          if (m.side === 'bottom') g.fillRect(0, H - d, W, d);
          if (m.side === 'top') g.fillRect(0, 0, W, d);
          if (m.side === 'left') g.fillRect(0, 0, d, H);
          if (m.side === 'right') g.fillRect(W - d, 0, d, H);
        });
        g.lineWidth = 1.2; g.strokeStyle = '#3da5ff';
        g.beginPath(); g.moveTo(CH, 0.6); g.lineTo(W - CH, 0.6); g.lineTo(W - 0.6, CH); g.lineTo(W - 0.6, H - CH); g.lineTo(W - CH, H - 0.6);
        g.lineTo(CH, H - 0.6); g.lineTo(0.6, H - CH); g.lineTo(0.6, CH); g.closePath(); g.stroke();
        mallets.forEach((m) => {
          g.fillStyle = m.color; g.shadowColor = m.color; g.shadowBlur = 4;
          if (m.side === 'bottom') g.fillRect(W / 2 - GOAL / 2, H - 1.6, GOAL, 1.6);
          if (m.side === 'top') g.fillRect(W / 2 - GOAL / 2, 0, GOAL, 1.6);
          if (m.side === 'left') g.fillRect(0, H / 2 - GOAL / 2, 1.6, GOAL);
          if (m.side === 'right') g.fillRect(W - 1.6, H / 2 - GOAL / 2, 1.6, GOAL);
          g.beginPath(); g.arc(m.x, m.y, RM, 0, Math.PI * 2); g.fill();
          g.shadowBlur = 0;
          g.fillStyle = '#ffffff55'; g.beginPath(); g.arc(m.x, m.y, RM * 0.45, 0, Math.PI * 2); g.fill();
        });
        g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 6;
        g.beginPath(); g.arc(puck.x, puck.y, RP, 0, Math.PI * 2); g.fill();
        g.shadowBlur = 0;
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
  const BALLCOL = ['#fff', '#ffc83d', '#3d6bff', '#ff4f4f', '#9b4dff', '#ff8a3d', '#2bb673', '#8b1e2d', '#111'];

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
      'Foul (Weiße versenkt, nichts oder zuerst eine fremde Kugel getroffen): der Gegner ist dran.',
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
      let turn = 0, group = [null, null], moving = false, aim = null, shot = null, done = false;
      const potted = [[], []];

      const groupOf = (num) => num === 0 ? 'cue' : num === 8 ? 'eight' : num < 8 ? 'solid' : 'stripe';
      const left = (pi) => group[pi] ? balls.filter((b) => !b.in && groupOf(b.num) === group[pi]).length : 7;
      const GNAME = { solid: 'Volle', stripe: 'Halbe' };

      function status() {
        ctx.setActive(turn);
        ctx.players.forEach((p, pi) => {
          ctx.setScore(pi, potted[pi].length);
          const g = group[pi] ? GNAME[group[pi]] + ' · noch ' + left(pi) : 'offen';
          ctx.setStatus(pi, (pi === turn ? '▶ Am Stoß · ' : '') + g);
        });
      }

      function shoot(dx, dy) {
        if (moving || done) return;
        cue.vx = dx; cue.vy = dy;
        moving = true;
        shot = { first: null, pots: [], foul: false };
        ctx.sound('tap');
      }

      dragger(ctx, ar, () => (moving || done || ctx.players[turn].cpu ? -1 : turn), (pi, x, y, start) => {
        x -= OX; y -= OY;
        if (start) aim = { sx: x, sy: y, x, y };
        else if (aim) { aim.x = x; aim.y = y; }
      }, () => {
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
              if (Math.hypot(b.x - px, b.y - py) < PR) { b.in = true; b.vx = b.vy = 0; if (shot) shot.pots.push(b.num); ctx.sound('drop'); return; }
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
        if (foul) { ctx.toast('Foul!', 900); ctx.sound('bad'); turn = other; }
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

      function drawBall(g, b) {
        const x = b.x + OX, y = b.y + OY;
        const col = b.num === 0 ? '#f4f4f4' : BALLCOL[b.num > 8 ? b.num - 8 : b.num];
        g.fillStyle = b.num > 8 ? '#f4f4f4' : col;
        g.beginPath(); g.arc(x, y, BR, 0, Math.PI * 2); g.fill();
        if (b.num > 8) {
          g.save(); g.beginPath(); g.arc(x, y, BR, 0, Math.PI * 2); g.clip();
          g.fillStyle = col; g.fillRect(x - BR, y - BR * 0.55, BR * 2, BR * 1.1); g.restore();
        }
        if (b.num) {
          g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, BR * 0.48, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#111'; g.font = '700 1.9px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(String(b.num), x, y + 0.1);
        }
        g.fillStyle = '#ffffff55'; g.beginPath(); g.arc(x - BR * 0.35, y - BR * 0.4, BR * 0.3, 0, Math.PI * 2); g.fill();
      }

      function draw() {
        const g = ar.g;
        ar.begin();
        g.fillStyle = '#5a3218'; g.beginPath(); g.roundRect(0, 0, BW + 16, BH + 16, 5); g.fill();
        g.fillStyle = '#1f8a4c'; g.fillRect(OX, OY, BW, BH);
        g.strokeStyle = '#ffffff22'; g.lineWidth = 0.3;
        g.beginPath(); g.moveTo(OX + 50, OY); g.lineTo(OX + 50, OY + BH); g.stroke();
        g.fillStyle = '#060a10';
        POCKETS.forEach(([px, py]) => { g.beginPath(); g.arc(px + OX, py + OY, PR - 0.9, 0, Math.PI * 2); g.fill(); });
        balls.forEach((b) => { if (!b.in) drawBall(g, b); });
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
          g.strokeStyle = '#d9a25b'; g.lineWidth = 1.2; g.lineCap = 'round';
          g.beginPath(); g.moveTo(cue.x + OX - p.ux * back, cue.y + OY - p.uy * back); g.lineTo(cue.x + OX - p.ux * (back + 55), cue.y + OY - p.uy * (back + 55)); g.stroke();
          g.fillStyle = p.pow > 0.85 ? '#ff4f6d' : '#ffc83d';
          g.fillRect(OX + 4, OY + BH + 2.5, (BW - 8) * p.pow, 2.5);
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
      'Jeder Treffer kostet das getroffene Boot ein Leben. Jedes Boot hat 3 Leben.',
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
        return { pi, x, y, a, lives: 3, hits: 0, inv: 1.5, cool: 0, L, F, R, cpu: p.cpu, color: p.color, ct: 0, cd: 0, cf: false };
      });
      const shots = [];
      const fx = [];
      let done = false;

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
        const ang = Math.atan2(dy + Math.sin(t.a) * 16 * lead, dx + Math.cos(t.a) * 16 * lead);
        let diff = V.angDiff(s.a, ang);
        // Inseln ausweichen
        const ahead = islands.find((is) => Math.hypot(s.x + Math.cos(s.a) * 10 - is.x, s.y + Math.sin(s.a) * 10 - is.y) < is.r + 4);
        if (ahead) diff = V.angDiff(s.a, Math.atan2(s.y - ahead.y, s.x - ahead.x)) > 0 ? 1 : -1;
        s.cd = Math.abs(diff) < 0.08 ? 0 : Math.sign(diff);
        s.cf = Math.abs(diff) < 0.18 && d < 70 && ctx.rng() < 0.5;
      }

      function hit(s, by) {
        if (s.inv > 0 || s.lives <= 0) return;
        s.lives--; s.inv = 1.6;
        fx.push({ x: s.x, y: s.y, t: 0.6 });
        ctx.sound('boom');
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
        g.fillStyle = '#0e3a5c'; g.fillRect(0, 0, W, H);
        g.strokeStyle = '#ffffff10'; g.lineWidth = 0.4;
        for (let y = 6; y < H; y += 8) { g.beginPath(); for (let x = 0; x <= W; x += 4) g.lineTo(x, y + Math.sin((x + y) * 0.3 + performance.now() / 600) * 0.6); g.stroke(); }
        islands.forEach((is) => {
          g.fillStyle = '#e6cf91'; g.beginPath(); g.arc(is.x, is.y, is.r + 1.2, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#4c9a4a'; g.beginPath(); g.arc(is.x, is.y, is.r * 0.75, 0, Math.PI * 2); g.fill();
        });
        g.fillStyle = '#ffe9a8';
        shots.forEach((b) => { g.beginPath(); g.arc(b.x, b.y, 0.9, 0, Math.PI * 2); g.fill(); });
        ships.forEach((s) => {
          if (s.lives <= 0) return;
          if (s.inv > 0 && Math.floor(s.inv * 10) % 2) return;
          g.save(); g.translate(s.x, s.y); g.rotate(s.a);
          g.fillStyle = s.color;
          g.beginPath(); g.moveTo(5, 0); g.lineTo(1, -2.6); g.lineTo(-4, -2.4); g.lineTo(-4, 2.4); g.lineTo(1, 2.6); g.closePath(); g.fill();
          g.fillStyle = '#10162a'; g.fillRect(-1.5, -0.6, 5, 1.2);
          g.restore();
        });
        fx.forEach((f) => { g.fillStyle = 'rgba(255,160,60,' + f.t + ')'; g.beginPath(); g.arc(f.x, f.y, 8 * (1 - f.t) + 2, 0, Math.PI * 2); g.fill(); });
      }

      ships.forEach((s) => { ctx.setScore(s.pi, '❤❤❤'); ctx.setStatus(s.pi, 'Leinen los!'); });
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
          if (gone) shots.splice(i, 1);
        }
        for (let i = fx.length - 1; i >= 0; i--) { fx[i].t -= dt; if (fx[i].t <= 0) fx.splice(i, 1); }
        draw();
      });
    },
  });
})();
