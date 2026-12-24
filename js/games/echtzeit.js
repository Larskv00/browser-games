/* Echtzeit-Spiele: Schlangenduell, Reaktor, Doppelblick. */
(function () {
  'use strict';
  const { el } = U;

  /* ================================================================ Schlangenduell */
  const SW = 160, SH = 100, CELL = 0.5, GW = SW / CELL, GH = SH / CELL;
  const POWERS = [
    { k: 'fast', icon: '⚡', text: 'Turbo' },
    { k: 'slow', icon: '🐢', text: 'Bremse für alle anderen' },
    { k: 'ghost', icon: '👻', text: 'Geist' },
    { k: 'clear', icon: '🧹', text: 'Alles gelöscht' },
  ];

  Table.register({
    id: 'schlangen',
    name: 'Schlangenduell',
    category: 'Geschick',
    accent: '#35d07f',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 2, cpu: true,
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="14" fill="#0e1830"/>' +
      '<path d="M18 78C30 40 50 80 62 50S80 22 84 30" fill="none" stroke="#ff4f6d" stroke-width="6" stroke-linecap="round"/>' +
      '<path d="M18 26C40 30 34 60 52 64" fill="none" stroke="#3da5ff" stroke-width="6" stroke-linecap="round"/>' +
      '<circle cx="84" cy="30" r="5" fill="#fff"/><circle cx="52" cy="64" r="5" fill="#fff"/></svg>',
    description: 'Lenke deine Schlange, die eine Spur hinter sich zieht. Wer zuletzt übrig bleibt, punktet.',
    rules: [
      'Halte ◀ oder ▶ in deiner Leiste, um nach links oder rechts zu lenken.',
      'Berühre weder den Rand noch eine Spur. Ab und zu hat die Spur eine Lücke.',
      'Für jede Schlange, die vor dir ausscheidet, bekommst du einen Punkt.',
      'Extras: ⚡ schneller, 🐢 alle anderen langsamer, 👻 durch alles hindurch, 🧹 alle Spuren weg.',
      'Nach 5 Runden gewinnt, wer die meisten Punkte hat.',
    ],

    start(ctx) {
      const n = ctx.players.length;
      const ar = Arena.canvas(ctx.center, ctx, SH, SW);
      const keys = Arena.keys(ctx);
      const KEYMAP = [['ArrowLeft', 'ArrowRight'], ['KeyA', 'KeyD'], ['KeyJ', 'KeyL'], ['Numpad4', 'Numpad6']];
      const trail = document.createElement('canvas');
      const TS = 8;
      trail.width = SW * TS; trail.height = SH * TS;
      const tg = trail.getContext('2d');
      tg.scale(TS, TS); tg.lineCap = 'round';
      const grid = new Int8Array(GW * GH);
      const gtime = new Float32Array(GW * GH);
      const score = ctx.players.map(() => 0);
      let round = 0, time = 0, phase = 'wait', waitT = 0, powers = [], nextPow = 4;

      const snakes = ctx.players.map((p, pi) => ({
        pi, color: p.color, cpu: p.cpu,
        L: Arena.barBtn(ctx, pi, '◀', 'turn'), R: Arena.barBtn(ctx, pi, '▶', 'turn'),
        x: 0, y: 0, a: 0, alive: true, gap: 0, nextGap: 2, fx: {}, cpuDir: 0, cpuT: 0,
      }));
      if (snakes.every((s) => s.cpu)) snakes.forEach((s) => { s.L.el.disabled = s.R.el.disabled = true; });

      /** Glied der Schlangenkette, abwechselnd flach und hochkant. */
      const linkSprite = (color, flat) => Paint.sprite('glied' + color + flat, 1.5, (q) => {
        q.fillStyle = 'rgba(0,0,0,.6)'; q.beginPath(); q.ellipse(0, 0.1, 1.12, flat ? 1.08 : 0.72, 0, 0, Math.PI * 2); q.fill();
        q.fillStyle = Paint.lin(q, 0, -1, 0, 1, [Art.lighter(color, 0.65), color, Art.darker(color, 0.5)]); q.beginPath(); q.ellipse(0, 0, 1, flat ? 0.96 : 0.6, 0, 0, Math.PI * 2); q.fill();
        q.fillStyle = flat ? Art.darker(color, 0.62) : Art.lighter(color, 0.35); q.beginPath(); q.ellipse(0, 0, 0.42, flat ? 0.36 : 0.16, 0, 0, Math.PI * 2); q.fill();
      }, 64);
      const headSprite = (color) => Paint.sprite('kopf' + color, 1.8, (q) => {
        q.fillStyle = Paint.rad(q, 0, 0, 0.6, 0, 0, 1.8, [[0, Paint.alpha(color, 0.8)], [1, Paint.alpha(color, 0)]]); Paint.circle(q, 0, 0, 1.8); q.fill();
        q.strokeStyle = '#fff'; q.lineWidth = 0.12; q.fillStyle = Paint.lin(q, 0, -0.8, 0, 0.8, [Art.lighter(color, 0.5), color, Art.darker(color, 0.4)]);
        q.beginPath(); q.moveTo(-0.9, -0.55); q.quadraticCurveTo(0, -1.05, 0.75, -0.6); q.quadraticCurveTo(1.35, 0, 0.75, 0.6); q.quadraticCurveTo(0, 1.05, -0.9, 0.55); q.closePath(); q.fill(); q.stroke();
        [-0.42, 0.42].forEach((y) => { q.fillStyle = '#fff'; Paint.circle(q, 0.42, y, 0.3); q.fill(); q.fillStyle = '#101018'; Paint.circle(q, 0.53, y, 0.15); q.fill(); });
      });
      const bg = Paint.layer(ar, (g) => {
        g.fillStyle = 'rgba(8,8,16,.86)'; g.fillRect(0, 0, SW, SH);
        g.strokeStyle = 'rgba(255,150,50,.1)'; g.lineWidth = 0.2;
        for (let x = 5; x < SW; x += 5) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, SH); g.stroke(); }
        for (let y = 5; y < SH; y += 5) { g.beginPath(); g.moveTo(0, y); g.lineTo(SW, y); g.stroke(); }
        Paint.neon(g, '#ff8a1c', 1, (q) => q.rect(0.6, 0.6, SW - 1.2, SH - 1.2));
      });

      function stamp(x, y, owner, r) {
        const c0 = Math.floor((x - r) / CELL), c1 = Math.floor((x + r) / CELL);
        const r0 = Math.floor((y - r) / CELL), r1 = Math.floor((y + r) / CELL);
        for (let gy = r0; gy <= r1; gy++) for (let gx = c0; gx <= c1; gx++) {
          if (gx < 0 || gy < 0 || gx >= GW || gy >= GH) continue;
          const cx = (gx + 0.5) * CELL - x, cy = (gy + 0.5) * CELL - y;
          if (cx * cx + cy * cy > r * r) continue;
          const k = gy * GW + gx;
          if (!grid[k]) { grid[k] = owner + 1; gtime[k] = time; }
        }
      }
      function blocked(x, y, pi) {
        if (x < 0 || y < 0 || x >= SW || y >= SH) return true;
        const k = Math.floor(y / CELL) * GW + Math.floor(x / CELL);
        if (!grid[k]) return false;
        return !(grid[k] === pi + 1 && time - gtime[k] < 0.35);
      }
      function clearAll() { grid.fill(0); tg.clearRect(0, 0, SW, SH); }

      function newRound() {
        round++;
        clearAll();
        powers = []; nextPow = 3 + ctx.rng() * 3;
        const spots = [];
        snakes.forEach((s) => {
          let x, y, tries = 0;
          do { x = 25 + ctx.rng() * (SW - 50); y = 20 + ctx.rng() * (SH - 40); tries++; }
          while (tries < 50 && spots.some(([a, b]) => Math.hypot(a - x, b - y) < 30));
          spots.push([x, y]);
          Object.assign(s, { x, y, a: Math.atan2(SH / 2 - y, SW / 2 - x) + (ctx.rng() - 0.5) * 1.2, alive: true, gap: 0, nextGap: 1.5 + ctx.rng() * 2, fx: {} });
          ctx.setStatus(s.pi, 'Runde ' + round + ' von 5');
        });
        phase = 'wait'; waitT = 1.6;
        ctx.toast('Runde ' + round, 1200);
      }

      function speedOf(s) {
        let v = 21;
        if (s.fx.fast > 0) v *= 1.6;
        if (s.fx.slow > 0) v *= 0.6;
        return v;
      }

      function rayFree(s, ang, max) {
        for (let d = 2; d < max; d += 1) {
          if (blocked(s.x + Math.cos(ang) * d, s.y + Math.sin(ang) * d, s.pi)) return d;
        }
        return max;
      }

      function steerOf(s, dt) {
        if (s.cpu) {
          s.cpuT -= dt;
          if (s.cpuT <= 0) {
            s.cpuT = 0.08 + ctx.rng() * 0.08;
            const opts = [-1, 0, 1].map((d) => {
              let v = rayFree(s, s.a + d * 0.55, 45) + rayFree(s, s.a + d * 1.1, 30) * 0.5;
              if (d === s.cpuDir) v += 3;
              return [v + ctx.rng() * 2, d];
            });
            opts.sort((p, q) => q[0] - p[0]);
            s.cpuDir = opts[0][1];
          }
          return s.cpuDir;
        }
        const km = KEYMAP[s.pi] || [];
        return ((s.R.down || keys.has(km[1])) ? 1 : 0) - ((s.L.down || keys.has(km[0])) ? 1 : 0);
      }

      function kill(s) {
        s.alive = false;
        ctx.sound('boom');
        ar.spark(s.x, s.y, { n: 46, colors: [s.color, '#ffffff', '#ffe14a'], speed: 460, size: 8, life: 0.8, glow: 80, ring: 90 });
        ctx.fx.shake(ar.cv || ctx.center);
        snakes.forEach((o) => { if (o.alive) { score[o.pi]++; ctx.setScore(o.pi, score[o.pi]); } });
        ctx.setStatus(s.pi, 'Ausgeschieden');
        const alive = snakes.filter((o) => o.alive);
        if (alive.length <= 1) {
          if (alive[0]) ctx.setStatus(alive[0].pi, 'Rundensieg!');
          phase = 'end'; waitT = 1.8;
        }
      }

      function step(s, dt) {
        const dir = steerOf(s, dt);
        s.a += dir * 3.1 * dt;
        Object.keys(s.fx).forEach((k) => { s.fx[k] -= dt; });
        const v = speedOf(s);
        const nx = s.x + Math.cos(s.a) * v * dt, ny = s.y + Math.sin(s.a) * v * dt;
        const ghost = s.fx.ghost > 0;
        s.nextGap -= dt;
        if (s.nextGap <= 0) { s.gap = 0.22; s.nextGap = 1.8 + ctx.rng() * 2.2; }
        s.gap -= dt;
        const draws = s.gap <= 0 && !ghost;
        const hx = nx + Math.cos(s.a) * 0.9, hy = ny + Math.sin(s.a) * 0.9;
        if (ghost) {
          s.x = (nx + SW) % SW; s.y = (ny + SH) % SH;
          return;
        }
        if (blocked(hx, hy, s.pi)) { s.x = nx; s.y = ny; kill(s); return; }
        if (draws) {
          tg.strokeStyle = Art.darker(s.color, 0.35); tg.lineWidth = 1.3;
          tg.beginPath(); tg.moveTo(s.x, s.y); tg.lineTo(nx, ny); tg.stroke();
          s.link = (s.link || 0) + Math.hypot(nx - s.x, ny - s.y);
          if (s.link > 1.35) { s.link = 0; s.flat = !s.flat; Paint.stamp(tg, linkSprite(s.color, s.flat), s.x, s.y, 1.5, s.a); }
          const steps = Math.max(1, Math.ceil(Math.hypot(nx - s.x, ny - s.y) / 0.3));
          for (let i = 1; i <= steps; i++) stamp(s.x + (nx - s.x) * i / steps, s.y + (ny - s.y) * i / steps, s.pi, 0.9);
        }
        s.x = nx; s.y = ny;
        for (let i = powers.length - 1; i >= 0; i--) {
          const p = powers[i];
          if (Math.hypot(p.x - s.x, p.y - s.y) < 4) {
            powers.splice(i, 1);
            ctx.sound('good');
            ar.spark(p.x, p.y, { n: 18, kind: 'star', colors: ['#ffe14a', '#fff', s.color], speed: 260, size: 7, ring: 50 });
            ar.pop(p.x, p.y, p.text, { rot: ctx.seatRot(s.pi), size: 24, color: '#ffe14a' });
            if (p.k === 'fast') s.fx.fast = 4;
            if (p.k === 'ghost') s.fx.ghost = 3.5;
            if (p.k === 'slow') snakes.forEach((o) => { if (o !== s) o.fx.slow = 4; });
            if (p.k === 'clear') clearAll();
            ctx.setStatus(s.pi, p.icon + ' ' + p.text);
          }
        }
      }

      function draw() {
        const g = ar.g;
        ar.begin();
        bg();
        g.drawImage(trail, 0, 0, SW, SH);
        const beat = 1 + Math.sin(performance.now() / 180) * 0.05;
        powers.forEach((p) => {
          g.fillStyle = 'rgba(20,14,40,.9)'; Paint.circle(g, p.x, p.y, 3.9 * beat); g.fill();
          g.strokeStyle = '#ffd21c'; g.lineWidth = 0.5; g.stroke(); g.strokeStyle = 'rgba(255,210,28,.3)'; g.lineWidth = 1.6; g.stroke();
          Paint.sym(g, p.icon, p.x, p.y, 5.2 * beat);
        });
        snakes.forEach((s) => {
          g.globalAlpha = s.alive ? (s.fx.ghost > 0 ? 0.45 : 1) : 0.4;
          if (phase === 'wait') {
            g.fillStyle = s.color; g.strokeStyle = '#fff'; g.lineWidth = 0.3;
            g.save(); g.translate(s.x, s.y); g.rotate(s.a); g.beginPath(); g.moveTo(3, -0.5); g.lineTo(6.4, -0.5); g.lineTo(6.4, -1.6); g.lineTo(9, 0); g.lineTo(6.4, 1.6); g.lineTo(6.4, 0.5); g.lineTo(3, 0.5); g.closePath(); g.fill(); g.stroke(); g.restore();
          }
          Paint.stamp(g, headSprite(s.color), s.x, s.y, 3, s.a);
          if (!s.alive) Paint.sym(g, 'knall', s.x, s.y, 6);
          g.globalAlpha = 1;
        });
      }

      ctx.players.forEach((_, i) => ctx.setScore(i, 0));
      newRound();
      ctx.loop((dt) => {
        if (phase === 'wait') {
          waitT -= dt;
          if (waitT <= 0) phase = 'run';
        } else if (phase === 'run') {
          time += dt;
          nextPow -= dt;
          if (nextPow <= 0 && powers.length < 3) {
            const p = U.rng(ctx.seed + Math.floor(time * 1000))();
            powers.push(Object.assign({ x: 10 + ctx.rng() * (SW - 20), y: 10 + ctx.rng() * (SH - 20) }, POWERS[Math.floor(p * POWERS.length)]));
            nextPow = 4 + ctx.rng() * 4;
          }
          const sub = dt > 0.025 ? 2 : 1;
          for (let k = 0; k < sub; k++) snakes.forEach((s) => { if (s.alive && phase === 'run') step(s, dt / sub); });
        } else if (phase === 'end') {
          waitT -= dt;
          if (waitT <= 0) {
            if (round >= 5) {
              phase = 'over';
              const best = Math.max(...score);
              ctx.finish({ scores: score, winners: score.map((v, i) => v === best ? i : -1).filter((i) => i >= 0), unit: 'Punkte' });
            } else newRound();
          }
        }
        draw();
      });
    },
  });

  /* ================================================================ Reaktor */
  const RCOL = [['Rot', '#ff3a48'], ['Blau', '#2f9aff'], ['Grün', '#2fd45a'], ['Gelb', '#ffd21c']];
  const ATOMS = ['🔩', '⚙️', '🔋', '💡', '🧪', '🔧', '🧲', '📡', '🛰️', '🔭'];
  const RULES = [
    {
      text: 'Zwei gleiche Farben nebeneinander',
      make(r, hit) {
        const c = [];
        for (let i = 0; i < 5; i++) {
          let k;
          do { k = Math.floor(r() * 4); } while (!hit && i > 0 && k === c[i - 1]);
          c.push(k);
        }
        if (hit && !c.some((k, i) => i && k === c[i - 1])) { const i = 1 + Math.floor(r() * 4); c[i] = c[i - 1]; }
        return el('div.rx-dots', ...c.map((k) => el('span', { style: { background: RCOL[k][1] } })));
      },
    },
    {
      text: 'Die Zahl ist durch 3 teilbar',
      make(r, hit) {
        let v;
        do { v = 10 + Math.floor(r() * 90); } while ((v % 3 === 0) !== hit);
        return el('div.rx-big', { text: String(v) });
      },
    },
    {
      text: 'Wort und Farbe passen zusammen',
      make(r, hit) {
        const w = Math.floor(r() * 4);
        let c = w;
        if (!hit) do { c = Math.floor(r() * 4); } while (c === w);
        return el('div.rx-big.word', { text: RCOL[w][0].toUpperCase(), style: { color: RCOL[c][1] } });
      },
    },
    {
      text: 'Der Atomkern ☢️ ist dabei',
      make(r, hit) {
        const s = [];
        for (let i = 0; i < 9; i++) s.push(ATOMS[Math.floor(r() * ATOMS.length)]);
        if (hit) s[Math.floor(r() * 9)] = '☢️';
        return el('div.rx-grid', ...s.map((t) => el('span', { rich: t })));
      },
    },
    {
      text: 'Beide Zahlen ergeben zusammen 10',
      make(r, hit) {
        const a = 1 + Math.floor(r() * 9);
        let b = 10 - a;
        if (!hit || b < 1) do { b = 1 + Math.floor(r() * 9); } while (a + b === 10);
        return el('div.rx-big', { text: a + ' + ' + b });
      },
    },
  ];

  Table.register({
    id: 'reaktor',
    name: 'Reaktor',
    category: 'Reaktion',
    accent: '#ffc83d',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 2, cpu: true,
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="14" fill="#1b1430"/>' +
      '<circle cx="50" cy="50" r="30" fill="#ffc83d"/><circle cx="50" cy="50" r="7" fill="#1b1430"/>' +
      '<path d="M50 43L38 22a30 30 0 0 1 24 0zM56 54l21 12a30 30 0 0 1-12 21zM44 54L23 66a30 30 0 0 0 12 21z" fill="#1b1430"/></svg>',
    description: 'Jede Runde gilt eine Regel. Wer zuerst drückt, wenn sie zutrifft, punktet.',
    rules: [
      'In der Mitte steht die Regel der Runde, zum Beispiel „Die Zahl ist durch 3 teilbar“.',
      'Dann erscheint ein Bild nach dem anderen.',
      'Trifft die Regel zu, drücke so schnell wie möglich auf deinen Knopf: +1 Punkt.',
      'Drückst du, obwohl sie nicht zutrifft: −1 Punkt und du bist kurz gesperrt.',
      'Wer zuerst 7 Punkte hat, gewinnt.',
    ],

    start(ctx) {
      const n = ctx.players.length;
      const score = ctx.players.map(() => 0);
      const lock = ctx.players.map(() => 0);
      const ruleEls = [el('div.rx-rule'), n > 1 ? el('div.rx-rule.flip') : null];
      const stage = el('div.rx-stage');
      const box = el('div.rx', ruleEls[1], stage, ruleEls[0]);
      ctx.center.appendChild(box);
      let rule = null, hit = false, claimed = true, item = 0, ruleNo = 0, matches = 0, timer = 0, done = false;
      const order = U.rng(ctx.seed).shuffle(RULES.slice());

      const btns = ctx.players.map((p, pi) => {
        const b = el('button.rx-btn', { text: 'DRÜCKEN' });
        ctx.bars[pi].controls.appendChild(b);
        if (!p.cpu) ctx.tap(b, () => press(pi));
        else b.disabled = true;
        return b;
      });

      function press(pi) {
        if (done || lock[pi] > performance.now() || !rule) return;
        if (hit && !claimed) {
          claimed = true;
          score[pi]++;
          ctx.sound('good');
          stage.classList.add('won');
          stage.style.setProperty('--pc', ctx.players[pi].color);
          ctx.fx.burst(stage, { n: 30, kind: 'star', colors: [ctx.players[pi].color, '#ffe14a', '#fff'], speed: 420, size: 9, ring: 90 });
          ctx.fx.pop(btns[pi], '+1', { size: 38, color: '#b8ff9a' });
          ctx.setStatus(pi, 'Erster! +1');
          btns[pi].classList.add('ok');
          ctx.after(500, () => btns[pi].classList.remove('ok'));
        } else if (hit) {
          ctx.setStatus(pi, 'Zu spät!');
          return;
        } else {
          score[pi]--;
          ctx.fx.shake(ctx.bars[pi].inner); ctx.fx.pop(btns[pi], '−1', { size: 38, color: '#ff9a9a' });
          lock[pi] = performance.now() + 1500;
          ctx.sound('bad');
          ctx.setStatus(pi, 'Falsch! −1');
          btns[pi].classList.add('locked');
          ctx.after(1500, () => btns[pi].classList.remove('locked'));
        }
        ctx.setScore(pi, score[pi]);
        if (score[pi] >= 7) {
          done = true;
          ctx.finish({ scores: score, winners: [pi], unit: 'Punkte' });
        }
      }

      function nextRule() {
        rule = order[ruleNo % order.length];
        ruleNo++;
        item = 0; matches = 0;
        ruleEls.forEach((e) => { if (e) e.innerHTML = '<span>' + Sym.rich(rule.text) + '</span>'; });
        stage.innerHTML = '';
        stage.appendChild(el('div.rx-new', { text: 'Neue Regel!' }));
        hit = false; claimed = true;
        timer = ctx.after(2200, nextItem);
      }

      function nextItem() {
        if (done) return;
        if (matches >= 3 || item >= 14) { nextRule(); return; }
        item++;
        hit = ctx.rng() < 0.36 || (item > 7 && matches === 0 && ctx.rng() < 0.6);
        if (hit) matches++;
        claimed = false;
        stage.classList.remove('won');
        stage.innerHTML = '';
        const r = U.rng(ctx.seed + ruleNo * 997 + item * 31);
        const view = rule.make(r, hit);
        stage.appendChild(view);
        if (n > 1 && (view.classList.contains('rx-big'))) {
          const copy = view.cloneNode(true);
          copy.classList.add('flip');
          stage.insertBefore(copy, view);
        }
        ctx.players.forEach((p, pi) => {
          if (!p.cpu) return;
          if (hit && ctx.rng() < 0.85) ctx.after(480 + ctx.rng() * 700, () => press(pi));
          else if (!hit && ctx.rng() < 0.04) ctx.after(300 + ctx.rng() * 600, () => press(pi));
        });
        timer = ctx.after(1500 + ctx.rng() * 500, nextItem);
      }

      ctx.players.forEach((_, i) => { ctx.setScore(i, 0); ctx.setStatus(i, 'Bereit?'); });
      // Tastatur für Spieler 1/2
      ctx.on(window, 'keydown', (e) => {
        const map = { Space: 0, Enter: 1, KeyQ: 0, KeyP: 1 };
        const pi = map[e.code];
        if (pi !== undefined && pi < n && !ctx.players[pi].cpu) press(pi);
      });
      ctx.after(400, nextRule);
      ctx.timerBar(180, () => {
        if (done) return;
        done = true;
        const best = Math.max(...score);
        ctx.finish({ scores: score, winners: score.map((v, i) => v === best ? i : -1).filter((i) => i >= 0), unit: 'Punkte', note: 'Die Zeit ist um.' });
      });
      return { destroy() { clearTimeout(timer); } };
    },
  });

  /* ================================================================ Doppelblick */
  const SYMS = ['🍎', '🍌', '🍇', '🍓', '🍒', '🍍', '🥕', '🌽', '🍄', '🌵', '🌲', '🌻', '🌙', '⭐', '🌞', '⚡', '🔥', '💧', '❄️', '🌈',
    '🎈', '🎁', '🎵', '🔔', '🔑', '🔒', '💡', '📌', '✂️', '⚓', '🚀', '🚗', '🚲', '⛵', '✈️', '🏠', '🧲', '🎲', '🧩', '🎯',
    '🏆', '👑', '💎', '🐶', '🐱', '🐭', '🐰', '🦊', '🐻', '🐼', '🐸', '🐵', '🐔', '🐧', '🐢', '🐙', '🦋'];

  /** 57 Karten mit je 8 Symbolen, je zwei Karten teilen genau ein Symbol (endliche projektive Ebene, Ordnung 7). */
  function dobbleDeck() {
    const q = 7, cards = [];
    for (let m = 0; m < q; m++) for (let b = 0; b < q; b++) {
      const c = [];
      for (let x = 0; x < q; x++) c.push(x * q + ((m * x + b) % q));
      c.push(q * q + m);
      cards.push(c);
    }
    for (let x = 0; x < q; x++) {
      const c = [];
      for (let y = 0; y < q; y++) c.push(x * q + y);
      c.push(q * q + q);
      cards.push(c);
    }
    const inf = [];
    for (let k = 0; k <= q; k++) inf.push(q * q + k);
    cards.push(inf);
    return cards;
  }

  Table.register({
    id: 'doppelblick',
    name: 'Doppelblick',
    category: 'Reaktion',
    accent: '#ff5fa2',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, cpu: true, layout: 'zones',
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="14" fill="#2a1430"/>' +
      '<circle cx="36" cy="52" r="24" fill="#fff"/><circle cx="66" cy="44" r="24" fill="#ffe3f0"/>' +
      '<text x="36" y="60" font-size="20" text-anchor="middle">🍎</text><text x="66" y="52" font-size="20" text-anchor="middle">🍎</text></svg>',
    description: 'Finde das eine Symbol, das deine Karte und die Karte in der Mitte gemeinsam haben.',
    rules: [
      'Links siehst du die Karte der Mitte, rechts deine eigene Karte.',
      'Beide Karten haben genau ein gleiches Symbol. Tippe es an!',
      'Wer es zuerst findet, holt sich die Mittelkarte. Sie wird seine neue Karte. Das bringt bis zu 150 Punkte, je schneller desto mehr.',
      'Ein falsches Symbol kostet 25 Punkte und sperrt dich für 1,5 Sekunden.',
      'Die letzten 6 Karten zählen doppelt. Sind alle verteilt, gewinnt die höchste Punktzahl.',
    ],

    start(ctx) {
      const n = ctx.players.length;
      const r = U.rng(ctx.seed);
      const all = r.shuffle(dobbleDeck());
      const total = n === 1 ? 20 : 24;
      const deck = all.slice(0, total + n);
      const mine = ctx.players.map(() => deck.pop());
      let center = deck.pop();
      const got = ctx.players.map(() => 0), pts = ctx.players.map(() => 0);
      const lock = ctx.players.map(() => 0);
      let shownT = performance.now();
      let done = false, startT = performance.now(), cpuTimers = [];

      function layoutCard(card, seed) {
        const rr = U.rng(seed);
        const order = rr.shuffle(card.slice());
        const pos = [[50, 50]];
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2 + rr() * 0.3;
          pos.push([50 + Math.cos(a) * 31, 50 + Math.sin(a) * 31]);
        }
        return order.map((s, i) => ({ s, x: pos[i][0], y: pos[i][1], size: 17 + rr() * 8 + (i === 0 ? 3 : 0), rot: Math.floor(rr() * 360) }));
      }

      const ui = ctx.zones.map((z, pi) => {
        const cWrap = el('div.db-card.mid');
        const mWrap = el('div.db-card.own');
        const box = el('div.db', el('div.db-col', el('div.db-lbl', { text: 'Mitte' }), cWrap), el('div.db-col', el('div.db-lbl', { text: 'Deine Karte' }), mWrap));
        z.body.appendChild(box);
        return { cWrap, mWrap, box };
      });

      function fill(wrap, card, seed, pi) {
        wrap.innerHTML = '';
        layoutCard(card, seed).forEach((it) => {
          const sp = el('button.db-sym', { rich: SYMS[it.s], style: { left: it.x + '%', top: it.y + '%', fontSize: it.size + 'cqw', transform: 'translate(-50%,-50%) rotate(' + it.rot + 'deg)' } });
          if (!ctx.players[pi].cpu) ctx.tap(sp, () => pick(pi, it.s, sp));
          wrap.appendChild(sp);
        });
      }

      function common(a, b) { return a.find((s) => b.includes(s)); }

      function render() {
        ui.forEach((u, pi) => {
          fill(u.cWrap, center, ctx.seed + deck.length * 13, pi);
          fill(u.mWrap, mine[pi], ctx.seed + pi * 7 + got[pi] * 101, pi);
          ctx.setScore(pi, pts[pi]);
          ctx.setStatus(pi, left());
        });
        shownT = performance.now();
        scheduleCpu();
      }

      const left = () => deck.length + 1 + (deck.length ? ' Karten übrig' : ' Karte übrig') + (deck.length < 6 ? ' · zählt doppelt' : '');
      function scheduleCpu() {
        cpuTimers.forEach(clearTimeout);
        cpuTimers = [];
        ctx.players.forEach((p, pi) => {
          if (!p.cpu) return;
          cpuTimers.push(ctx.after(1800 + ctx.rng() * 3200, () => pick(pi, common(center, mine[pi]))));
        });
      }

      function pick(pi, s, sp) {
        if (done || lock[pi] > performance.now()) return;
        if (s === common(center, mine[pi])) {
          ctx.sound('good');
          got[pi]++;
          const p = Math.round((50 + 100 * Math.exp(-(performance.now() - shownT) / 7000)) * (deck.length < 6 ? 2 : 1));
          pts[pi] += p;
          ctx.fx.pop(ui[pi].cWrap, '+' + p, { color: '#ffe14a', size: 40 });
          ctx.fx.burst(ui[pi].mWrap, { n: 16, kind: 'star', colors: ['#ffe14a', '#fff', ctx.players[pi].color], size: 8, speed: 340 });
          mine[pi] = center;
          ui[pi].box.classList.remove('hit'); void ui[pi].box.offsetWidth; ui[pi].box.classList.add('hit');
          if (!deck.length) {
            done = true;
            ctx.setScore(pi, pts[pi]);
            const secs = Math.round((performance.now() - startT) / 1000);
            ctx.finish({ scores: pts.slice(), unit: 'Punkte', note: n === 1 ? 'Zeit: ' + secs + ' Sekunden' : 'Karten: ' + ctx.players.map((q, i) => q.name + ' ' + got[i]).join(', ') });
            return;
          }
          center = deck.pop();
          render();
        } else {
          ctx.sound('bad');
          lock[pi] = performance.now() + 1500;
          pts[pi] = Math.max(0, pts[pi] - 25); ctx.setScore(pi, pts[pi]);
          if (sp) { sp.classList.add('wrong'); }
          ui[pi].box.classList.add('locked');
          ctx.setStatus(pi, 'Falsch! Kurz gesperrt');
          ctx.after(1500, () => { ui[pi].box.classList.remove('locked'); ctx.setStatus(pi, left()); });
        }
      }

      render();
      return { destroy() { cpuTimers.forEach(clearTimeout); } };
    },
  });
})();
