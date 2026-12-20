/* Zahlenkugel-Spiele: Sphero (kreisende Masse) und Blasen 2048 (Bubble Shooter). Jeder spielt auf eigenem Feld. */
(function () {
  'use strict';
  const { V } = Arena;

  const VCOL = ['#3da5ff', '#35d07f', '#ffc83d', '#ff8a3d', '#ff4f6d', '#c86bff', '#36d6d6', '#ff5fa2', '#9ad94a', '#e0b050', '#ffffff'];
  const colOf = (v) => VCOL[Math.min(VCOL.length - 1, Math.round(Math.log2(v)) - 1)];
  const label = (v) => v >= 1024 ? (v / 1024) + 'k' : String(v);

  function drawBall(g, x, y, r, v, alpha) {
    g.globalAlpha = alpha == null ? 1 : alpha;
    g.fillStyle = colOf(v);
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff40'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.35, 0, Math.PI * 2); g.fill();
    g.fillStyle = v >= 2048 ? '#10162a' : '#10162a';
    g.font = '900 ' + (r * (v >= 100 ? 0.8 : 1)) + 'px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(label(v), x, y + r * 0.06);
    g.globalAlpha = 1;
  }

  /** Feld je Spieler: Canvas + Zielen per Ziehen, Schuss beim Loslassen. */
  function fields(ctx, W, H, onShoot) {
    return ctx.zones.map((z, pi) => {
      const ar = Arena.canvas(z.body, ctx, H, W);
      ar.flip = !!z.rot;
      const f = { pi, ar, aim: null, cpu: ctx.players[pi].cpu };
      if (!f.cpu) {
        let id = null;
        ctx.on(ar.canvas, 'pointerdown', (e) => { if (ctx.over) return; e.preventDefault(); id = e.pointerId; f.aim = ar.toWorld(e.clientX, e.clientY); try { ar.canvas.setPointerCapture(id); } catch (_) { /* egal */ } });
        ctx.on(ar.canvas, 'pointermove', (e) => { if (e.pointerId === id) f.aim = ar.toWorld(e.clientX, e.clientY); });
        const up = (e) => { if (e.pointerId !== id) return; id = null; const a = f.aim; f.aim = null; if (a) onShoot(f, a[0], a[1]); };
        ctx.on(ar.canvas, 'pointerup', up); ctx.on(ar.canvas, 'pointercancel', () => { id = null; f.aim = null; });
      }
      return f;
    });
  }

  function nextValue(rng, maxOnBoard) {
    const cap = Math.max(2, Math.min(64, maxOnBoard));
    const opts = [];
    for (let v = 2; v <= cap; v *= 2) opts.push(v);
    const w = opts.map((_, i) => Math.pow(0.55, i));
    let t = rng() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < opts.length; i++) { t -= w[i]; if (t <= 0) return opts[i]; }
    return 2;
  }

  function endAll(ctx, st, note) {
    const sc = st.map((s) => s.score);
    const best = Math.max(...sc);
    ctx.finish({ scores: sc, winners: sc.map((v, i) => v === best ? i : -1).filter((i) => i >= 0), unit: 'Punkte', note });
  }

  /* ================================================================ Blasen 2048 */
  const BR = 5, COLS = 8, ROWS = 13, RH = BR * Math.sqrt(3);
  const BWD = COLS * 2 * BR + BR, BHT = ROWS * RH + 26;

  Table.register({
    id: 'blasen2048',
    name: 'Blasen 2048',
    category: 'Puzzle',
    accent: '#ff8a3d',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, cpu: true, layout: 'zones',
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="14" fill="#1a1d3a"/>' +
      '<circle cx="26" cy="22" r="9" fill="#3da5ff"/><circle cx="44" cy="22" r="9" fill="#35d07f"/><circle cx="62" cy="22" r="9" fill="#3da5ff"/><circle cx="35" cy="37" r="9" fill="#ffc83d"/><circle cx="53" cy="37" r="9" fill="#ffc83d"/>' +
      '<circle cx="50" cy="80" r="9" fill="#ffc83d"/><path d="M50 70L44 46" stroke="#fff" stroke-width="2" stroke-dasharray="3 3"/></svg>',
    description: 'Schieß Zahlenblasen an gleiche Zahlen. Sie verschmelzen bis 2048.',
    rules: [
      'Zieh in deinem Feld, um zu zielen, und lass los, um die Blase abzuschießen. Sie prallt an den Seiten ab.',
      'Trifft sie eine gleiche Zahl, verschmelzen die gleichen zu einer Blase mit doppeltem Wert. Ketten sind möglich.',
      'Blasen, die nicht mehr oben hängen, fallen herunter und bringen Punkte.',
      'Alle 5 Schüsse rückt eine neue Reihe nach. Erreicht eine Blase die Linie unten, ist dein Spiel vorbei.',
      'Eine 2048 platzt mit ihren Nachbarn. Nach 4 Minuten gewinnt die höchste Punktzahl.',
    ],

    start(ctx) {
      const r = U.rng(ctx.seed);
      const n = ctx.players.length;
      const st = ctx.players.map((p, pi) => ({
        pi, grid: [], shift: 0, shots: 0, score: 0, cur: 2, next: 4, ball: null, alive: true, pop: [], cpuT: 2 + pi * 0.3,
        rng: U.rng(ctx.seed + 1),
      }));
      const offset = (s, row) => ((row + s.shift) % 2) ? BR : 0;
      const cellsIn = (s, row) => offset(s, row) ? COLS - 1 : COLS;
      const pos = (s, row, c) => [BR + offset(s, row) + c * 2 * BR, BR + row * RH];

      const maxVal = (s) => Math.max(2, ...s.grid.flat());

      function newRow(s) {
        const row = [];
        s.shift++;
        for (let c = 0; c < COLS; c++) row.push(nextValue(s.rng, Math.min(64, Math.max(16, maxVal(s) / 8))));
        s.grid.unshift(row);
        if (offset(s, 0)) row[COLS - 1] = 0;
        s.grid.forEach((rw, ri) => { if (offset(s, ri)) rw[COLS - 1] = 0; });
      }
      st.forEach((s) => {
        for (let i = 0; i < 5; i++) newRow(s);
        s.cur = nextValue(s.rng, 8); s.next = nextValue(s.rng, 8);
      });

      function neighbors(s, row, c) {
        const odd = offset(s, row) > 0;
        const d = odd ? [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]] : [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]];
        return d.map(([dr, dc]) => [row + dr, c + dc]).filter(([rr, cc]) => rr >= 0 && cc >= 0 && cc < cellsIn(s, rr));
      }
      const val = (s, row, c) => (s.grid[row] && s.grid[row][c]) || 0;

      function snap(s, x, y) {
        let best = null, bd = 1e9;
        const r0 = Math.max(0, Math.floor(y / RH) - 1);
        for (let row = r0; row <= r0 + 2; row++) {
          for (let c = 0; c < cellsIn(s, row); c++) {
            if (val(s, row, c)) continue;
            if (row > 0 && !neighbors(s, row, c).some(([rr, cc]) => val(s, rr, cc))) continue;
            const [px, py] = pos(s, row, c);
            const d = Math.hypot(px - x, py - y);
            if (d < bd) { bd = d; best = [row, c]; }
          }
        }
        return best;
      }

      function cluster(s, row, c) {
        const v = val(s, row, c), seen = new Set([row + ',' + c]), out = [[row, c]];
        for (let i = 0; i < out.length; i++) {
          neighbors(s, out[i][0], out[i][1]).forEach(([rr, cc]) => {
            const k = rr + ',' + cc;
            if (!seen.has(k) && val(s, rr, cc) === v) { seen.add(k); out.push([rr, cc]); }
          });
        }
        return out;
      }

      function dropFloating(s) {
        const seen = new Set(), q = [];
        (s.grid[0] || []).forEach((v, c) => { if (v) { seen.add('0,' + c); q.push([0, c]); } });
        for (let i = 0; i < q.length; i++) neighbors(s, q[i][0], q[i][1]).forEach(([rr, cc]) => {
          const k = rr + ',' + cc;
          if (!seen.has(k) && val(s, rr, cc)) { seen.add(k); q.push([rr, cc]); }
        });
        s.grid.forEach((rw, ri) => rw.forEach((v, c) => {
          if (v && !seen.has(ri + ',' + c)) {
            const [x, y] = pos(s, ri, c);
            s.pop.push({ x, y, v, t: 0.6, fall: true });
            s.score += v; rw[c] = 0;
          }
        }));
      }

      function place(s, row, c, v) {
        while (s.grid.length <= row) s.grid.push(new Array(COLS).fill(0));
        s.grid[row][c] = v;
        // Verschmelzen mit Kette
        for (let guard = 0; guard < 12; guard++) {
          const cl = cluster(s, row, c);
          if (cl.length < 2) break;
          const nv = val(s, row, c) * 2;
          cl.forEach(([rr, cc]) => { const [x, y] = pos(s, rr, cc); s.pop.push({ x, y, v: s.grid[rr][cc], t: 0.3 }); s.grid[rr][cc] = 0; });
          s.score += nv;
          ctx.sound('good');
          if (nv >= 2048) {
            neighbors(s, row, c).forEach(([rr, cc]) => { if (val(s, rr, cc)) { s.score += val(s, rr, cc); s.grid[rr][cc] = 0; } });
            ctx.toast('2048! 💥', 1200);
            break;
          }
          s.grid[row][c] = nv;
        }
        dropFloating(s);
        while (s.grid.length && s.grid[s.grid.length - 1].every((x) => !x)) s.grid.pop();
        s.shots++;
        if (s.shots % 5 === 0) newRow(s);
        if (s.grid.length > ROWS - 1) {
          s.alive = false;
          ctx.sound('bad');
          ctx.setStatus(s.pi, 'Vorbei! Die Linie ist erreicht.');
          if (st.every((o) => !o.alive)) endAll(ctx, st, 'Alle Felder sind voll.');
        }
        ctx.setScore(s.pi, s.score);
      }

      function shoot(s, tx, ty) {
        if (!s.alive || s.ball || ctx.over) return;
        const sx = BWD / 2, sy = BHT - 8;
        let ang = Math.atan2(ty - sy, tx - sx);
        ang = V.clamp(ang, -Math.PI + 0.12, -0.12);
        s.ball = { x: sx, y: sy, vx: Math.cos(ang) * 190, vy: Math.sin(ang) * 190, v: s.cur };
        s.cur = s.next; s.next = nextValue(s.rng, maxVal(s));
        ctx.sound('tap');
      }

      /** Flug simulieren; liefert [row, c] am Ende (auch für die KI). */
      function fly(s, b, dt) {
        const sub = 6;
        for (let k = 0; k < sub; k++) {
          b.x += b.vx * dt / sub; b.y += b.vy * dt / sub;
          if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx); }
          if (b.x > BWD - BR) { b.x = BWD - BR; b.vx = -Math.abs(b.vx); }
          if (b.y < BR) return snap(s, b.x, b.y);
          const r0 = Math.max(0, Math.floor(b.y / RH) - 1);
          for (let row = r0; row < Math.min(s.grid.length, r0 + 3); row++) {
            for (let c = 0; c < cellsIn(s, row); c++) {
              if (!val(s, row, c)) continue;
              const [px, py] = pos(s, row, c);
              if (Math.hypot(px - b.x, py - b.y) < BR * 1.7) return snap(s, b.x, b.y);
            }
          }
        }
        return null;
      }

      const fs = fields(ctx, BWD, BHT, (f, x, y) => shoot(st[f.pi], x, y));

      function cpu(s, dt) {
        s.cpuT -= dt;
        if (s.cpuT > 0 || s.ball) return;
        s.cpuT = 1.3 + ctx.rng() * 1.4;
        let best = null;
        for (let k = 0; k < 44; k++) {
          const ang = -Math.PI + 0.15 + k * (Math.PI - 0.3) / 43;
          const b = { x: BWD / 2, y: BHT - 8, vx: Math.cos(ang) * 190, vy: Math.sin(ang) * 190 };
          let cell = null;
          for (let t = 0; t < 200 && !cell; t++) cell = fly(s, b, 1 / 60);
          if (!cell) continue;
          const eq = neighbors(s, cell[0], cell[1]).filter(([rr, cc]) => val(s, rr, cc) === s.cur).length;
          const sc = eq * 10 - cell[0] * 0.8 + ctx.rng() * 3;
          if (!best || sc > best.sc) best = { sc, ang };
        }
        if (best) shoot(s, BWD / 2 + Math.cos(best.ang) * 20, BHT - 8 + Math.sin(best.ang) * 20);
      }

      function draw(s, f) {
        const g = f.ar.g;
        f.ar.begin();
        g.fillStyle = '#141a33'; g.fillRect(0, 0, BWD, BHT);
        g.strokeStyle = '#ff4f6d88'; g.lineWidth = 0.5; g.setLineDash([2, 2]);
        g.beginPath(); g.moveTo(0, (ROWS - 1) * RH + BR * 0.2); g.lineTo(BWD, (ROWS - 1) * RH + BR * 0.2); g.stroke(); g.setLineDash([]);
        s.grid.forEach((rw, ri) => rw.forEach((v, c) => { if (v) { const [x, y] = pos(s, ri, c); drawBall(g, x, y, BR * 0.96, v); } }));
        s.pop.forEach((p) => drawBall(g, p.x, p.y, BR * (p.fall ? 0.9 : 1 + (0.3 - p.t)), p.v, Math.max(0, p.t / (p.fall ? 0.6 : 0.3))));
        const sx = BWD / 2, sy = BHT - 8;
        if (f.aim && s.alive) {
          const ang = V.clamp(Math.atan2(f.aim[1] - sy, f.aim[0] - sx), -Math.PI + 0.12, -0.12);
          g.strokeStyle = '#ffffff88'; g.lineWidth = 0.6; g.setLineDash([1.5, 2]);
          const b = { x: sx, y: sy, vx: Math.cos(ang), vy: Math.sin(ang) };
          g.beginPath(); g.moveTo(sx, sy);
          for (let t = 0; t < 160; t++) {
            b.x += b.vx; b.y += b.vy;
            if (b.x < BR || b.x > BWD - BR) { b.vx = -b.vx; g.lineTo(b.x, b.y); }
            if (b.y < BR + s.grid.length * RH * 0.9) break;
          }
          g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]);
        }
        if (s.ball) drawBall(g, s.ball.x, s.ball.y, BR * 0.96, s.ball.v);
        else if (s.alive) drawBall(g, sx, sy, BR, s.cur);
        drawBall(g, sx + 14, sy + 3, BR * 0.6, s.next, 0.7);
        if (!s.alive) {
          g.fillStyle = '#000a'; g.fillRect(0, 0, BWD, BHT);
          g.fillStyle = '#fff'; g.font = '900 9px system-ui, sans-serif'; g.textAlign = 'center';
          g.fillText('Vorbei', BWD / 2, BHT / 2);
        }
      }

      st.forEach((s) => { ctx.setScore(s.pi, 0); ctx.setStatus(s.pi, 'Ziehen zum Zielen'); });
      ctx.timerBar(240, () => endAll(ctx, st, 'Die Zeit ist um.'));
      ctx.loop((dt) => {
        st.forEach((s, i) => {
          if (s.alive) {
            if (fs[i].cpu) cpu(s, dt);
            if (s.ball) {
              const cell = fly(s, s.ball, dt);
              if (cell) { const v = s.ball.v; s.ball = null; place(s, cell[0], cell[1], v); }
              else if (s.ball.y > BHT + 10) s.ball = null;
            }
          }
          s.pop = s.pop.filter((p) => { p.t -= dt; if (p.fall) p.y += 60 * dt; return p.t > 0; });
          draw(s, fs[i]);
        });
        if (n === 1 && !st[0].alive) return;
      });
    },
  });

  /* ================================================================ Sphero */
  const SW = 160, SH = 100, CX = 80, CY = 43, CORE = 5.5, R = 3.2, LIMIT = 37;

  Table.register({
    id: 'sphero',
    name: 'Sphero',
    category: 'Puzzle',
    accent: '#c86bff',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, cpu: true, layout: 'zones',
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="14" fill="#1b1236"/>' +
      '<circle cx="50" cy="40" r="22" fill="none" stroke="#c86bff55" stroke-width="2" stroke-dasharray="4 4"/><circle cx="50" cy="40" r="7" fill="#c86bff"/>' +
      '<circle cx="50" cy="26" r="7" fill="#3da5ff"/><circle cx="63" cy="44" r="7" fill="#35d07f"/><circle cx="38" cy="48" r="7" fill="#3da5ff"/>' +
      '<circle cx="50" cy="82" r="7" fill="#ffc83d"/></svg>',
    description: 'Schieß Zahlenkugeln auf eine kreisende Masse. Drei gleiche verschmelzen.',
    rules: [
      'In der Mitte dreht sich ein Kern, an dem Zahlenkugeln kleben.',
      'Zieh in deinem Feld, um zu zielen, und lass los: deine Kugel bleibt dort kleben, wo sie trifft.',
      'Berühren sich 3 oder mehr gleiche Zahlen, verschmelzen sie zu einer doppelten Zahl. Ketten sind möglich.',
      'Kugeln ohne Verbindung zum Kern fliegen weg und bringen Punkte.',
      'Ragt die Masse über den gestrichelten Kreis, ist dein Spiel vorbei. Nach 4 Minuten gewinnt die höchste Punktzahl.',
    ],

    start(ctx) {
      const n = ctx.players.length;
      const st = ctx.players.map((p, pi) => {
        const s = { pi, balls: [], rot: 0, spin: 0.35, score: 0, cur: 2, next: 2, ball: null, alive: true, pop: [], cpuT: 2 + pi * 0.4, rng: U.rng(ctx.seed + 5), shots: 0 };
        // Startmasse
        for (let k = 0; k < 8; k++) {
          const a = k / 8 * Math.PI * 2;
          s.balls.push({ a, d: CORE + R, v: nextValue(s.rng, 8) });
        }
        for (let k = 0; k < 5; k++) s.balls.push({ a: k / 5 * Math.PI * 2 + 0.3, d: CORE + R * 2.8, v: nextValue(s.rng, 8) });
        s.cur = nextValue(s.rng, 8); s.next = nextValue(s.rng, 8);
        return s;
      });
      const xy = (s, b) => [CX + Math.cos(b.a + s.rot) * b.d, CY + Math.sin(b.a + s.rot) * b.d];
      const maxV = (s) => Math.max(2, ...s.balls.map((b) => b.v));

      function touching(s, b) {
        const [x, y] = xy(s, b);
        return s.balls.filter((o) => o !== b && (() => { const [ox, oy] = xy(s, o); return Math.hypot(ox - x, oy - y) < R * 2.25; })());
      }

      function attachedToCore(s) {
        const ok = new Set(s.balls.filter((b) => b.d < CORE + R * 1.3));
        const q = [...ok];
        for (let i = 0; i < q.length; i++) touching(s, q[i]).forEach((o) => { if (!ok.has(o)) { ok.add(o); q.push(o); } });
        return ok;
      }

      function resolve(s, nb) {
        for (let guard = 0; guard < 12; guard++) {
          const grp = [nb], seen = new Set([nb]);
          for (let i = 0; i < grp.length; i++) touching(s, grp[i]).forEach((o) => { if (!seen.has(o) && o.v === nb.v) { seen.add(o); grp.push(o); } });
          if (grp.length < 3) break;
          const nv = nb.v * 2;
          grp.forEach((o) => { if (o !== nb) { const [x, y] = xy(s, o); s.pop.push({ x, y, v: o.v, t: 0.3 }); } });
          s.balls = s.balls.filter((o) => o === nb || !seen.has(o));
          nb.v = nv;
          s.score += nv;
          ctx.sound('good');
          if (nv >= 2048) {
            touching(s, nb).forEach((o) => { s.score += o.v; });
            const gone = new Set([nb, ...touching(s, nb)]);
            s.balls = s.balls.filter((o) => !gone.has(o));
            ctx.toast('2048! 💥', 1200);
            break;
          }
        }
        const ok = attachedToCore(s);
        s.balls = s.balls.filter((o) => {
          if (ok.has(o)) return true;
          const [x, y] = xy(s, o);
          s.pop.push({ x, y, v: o.v, t: 0.7, vx: (x - CX) * 2, vy: (y - CY) * 2 });
          s.score += o.v;
          return false;
        });
        s.shots++;
        if (s.shots % 5 === 0) s.spin = (0.3 + Math.min(0.5, s.shots * 0.006)) * (s.rng() < 0.5 ? -1 : 1);
        if (s.balls.some((o) => o.d > LIMIT - R)) {
          s.alive = false;
          ctx.sound('bad');
          ctx.setStatus(s.pi, 'Vorbei! Die Masse ist zu groß.');
          if (st.every((o) => !o.alive)) endAll(ctx, st, 'Alle Kerne sind übergelaufen.');
        }
        ctx.setScore(s.pi, s.score);
      }

      function shoot(s, tx, ty) {
        if (!s.alive || s.ball || ctx.over) return;
        const sx = SW / 2, sy = SH - 6;
        const ang = V.clamp(Math.atan2(ty - sy, tx - sx), -Math.PI + 0.25, -0.25);
        s.ball = { x: sx, y: sy, vx: Math.cos(ang) * 150, vy: Math.sin(ang) * 150, v: s.cur };
        s.cur = s.next; s.next = s.balls.length && s.rng() < 0.75 ? s.balls[Math.floor(s.rng() * s.balls.length)].v : nextValue(s.rng, Math.min(8, maxV(s)));
        ctx.sound('tap');
      }

      function fly(s, b, dt) {
        const sub = 5;
        for (let k = 0; k < sub; k++) {
          b.x += b.vx * dt / sub; b.y += b.vy * dt / sub;
          const dc = Math.hypot(b.x - CX, b.y - CY);
          let hit = dc < CORE + R;
          if (!hit) hit = s.balls.some((o) => { const [ox, oy] = xy(s, o); return Math.hypot(ox - b.x, oy - b.y) < R * 2; });
          if (hit) return { a: Math.atan2(b.y - CY, b.x - CX) - s.rot, d: Math.max(CORE + R, dc) };
          if (b.x < -10 || b.x > SW + 10 || b.y < -10) return 'out';
        }
        return null;
      }

      const fs = fields(ctx, SW, SH, (f, x, y) => shoot(st[f.pi], x, y));

      function cpu(s, dt) {
        s.cpuT -= dt;
        if (s.cpuT > 0 || s.ball) return;
        s.cpuT = 1.2 + ctx.rng() * 1.2;
        const sx = SW / 2, sy = SH - 6;
        let best = null;
        for (let k = 0; k < 48; k++) {
          const ang = -Math.PI + 0.3 + k * (Math.PI - 0.6) / 47 + (ctx.rng() - 0.5) * 0.02;
          const sim = { balls: s.balls, rot: s.rot };
          const b = { x: sx, y: sy, vx: Math.cos(ang) * 150, vy: Math.sin(ang) * 150 };
          let res = null;
          for (let t = 0; t < 120 && !res; t++) { res = fly(sim, b, 1 / 60); sim.rot += s.spin / 60; }
          if (!res || res === 'out') continue;
          const px = CX + Math.cos(res.a + sim.rot) * res.d, py = CY + Math.sin(res.a + sim.rot) * res.d;
          const same = s.balls.filter((o) => { if (o.v !== s.cur) return false; const [ox, oy] = xy(sim, o); return Math.hypot(ox - px, oy - py) < R * 2.3; }).length;
          const sc = (same >= 2 ? 30 : same * 8) - res.d * 0.6 + ctx.rng() * 2;
          if (!best || sc > best.sc) best = { sc, ang };
        }
        if (best) shoot(s, sx + Math.cos(best.ang) * 20, sy + Math.sin(best.ang) * 20);
        else shoot(s, CX, CY);
      }

      function draw(s, f) {
        const g = f.ar.g;
        f.ar.begin();
        g.fillStyle = '#150f2b'; g.fillRect(0, 0, SW, SH);
        g.strokeStyle = '#ff4f6d88'; g.lineWidth = 0.5; g.setLineDash([2, 2]);
        g.beginPath(); g.arc(CX, CY, LIMIT, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
        g.save(); g.translate(CX, CY); g.rotate(s.rot);
        g.fillStyle = '#c86bff'; g.beginPath(); g.arc(0, 0, CORE, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#ffffff66'; g.lineWidth = 0.8; g.beginPath(); g.arc(0, 0, CORE * 0.6, 0, 4); g.stroke();
        g.restore();
        s.balls.forEach((b) => { const [x, y] = xy(s, b); drawBall(g, x, y, R, b.v); });
        s.pop.forEach((p) => drawBall(g, p.x, p.y, R, p.v, Math.max(0, p.t / 0.7)));
        const sx = SW / 2, sy = SH - 6;
        if (f.aim && s.alive) {
          const ang = V.clamp(Math.atan2(f.aim[1] - sy, f.aim[0] - sx), -Math.PI + 0.25, -0.25);
          g.strokeStyle = '#ffffff88'; g.lineWidth = 0.6; g.setLineDash([1.5, 2]);
          g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(ang) * 130, sy + Math.sin(ang) * 130); g.stroke(); g.setLineDash([]);
        }
        if (s.ball) drawBall(g, s.ball.x, s.ball.y, R, s.ball.v);
        else if (s.alive) drawBall(g, sx, sy, R * 1.1, s.cur);
        drawBall(g, sx + 14, sy + 3, R * 0.65, s.next, 0.7);
        if (!s.alive) {
          g.fillStyle = '#000a'; g.fillRect(0, 0, SW, SH);
          g.fillStyle = '#fff'; g.font = '900 10px system-ui, sans-serif'; g.textAlign = 'center';
          g.fillText('Vorbei', SW / 2, SH / 2);
        }
      }

      st.forEach((s) => { ctx.setScore(s.pi, 0); ctx.setStatus(s.pi, 'Ziehen zum Zielen'); });
      ctx.timerBar(240, () => endAll(ctx, st, 'Die Zeit ist um.'));
      ctx.loop((dt) => {
        st.forEach((s, i) => {
          if (s.alive) {
            s.rot += s.spin * dt;
            if (fs[i].cpu) cpu(s, dt);
            if (s.ball) {
              const res = fly(s, s.ball, dt);
              if (res === 'out') s.ball = null;
              else if (res) {
                const nb = { a: res.a, d: res.d, v: s.ball.v };
                s.ball = null;
                s.balls.push(nb);
                resolve(s, nb);
              }
            }
          }
          s.pop = s.pop.filter((p) => { p.t -= dt; if (p.vx) { p.x += p.vx * dt; p.y += p.vy * dt; } return p.t > 0; });
          draw(s, fs[i]);
        });
      });
      void n;
    },
  });
})();
