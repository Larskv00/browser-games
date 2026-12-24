/* Bollwerk: Echtzeit-Strategie. Gold sammeln, Krieger und Schützen schicken, Türme bauen, gemeinsam gegen den Endboss. */
(function () {
  'use strict';
  const { el } = U;
  const { V } = Arena;
  const W = 160, H = 100;
  const BASES = { bottom: [80, 89], top: [80, 11], left: [13, 50], right: [147, 50] };
  const SIDES = { 2: ['bottom', 'top'], 3: ['bottom', 'left', 'top'], 4: ['bottom', 'left', 'top', 'right'] };
  const UNITS = {
    krieger: { name: 'Krieger', icon: '⚔️', cost: 30, hp: 46, dmg: 9, range: 3.2, speed: 8, r: 1.6 },
    schuetze: { name: 'Schütze', icon: '🏹', cost: 40, hp: 26, dmg: 7, range: 15, speed: 7, r: 1.4 },
  };
  const TOWER = { cost: 60, hp: 140, dmg: 11, range: 20 };
  const WALL = 0.3; // so viel Schaden kommt durch die Burgmauer
  const KEEP = { dmg: 9, range: 14 }; // die Burg wehrt sich selbst
  const BOSS_AT = 300, END_AT = 540;

  Table.register({
    id: 'bollwerk',
    name: 'Bollwerk',
    category: 'Strategie',
    accent: '#c9a86a',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 2, cpu: true,
    icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="14" fill="#2b3a1f"/>' +
      '<path d="M30 80V44h8v-8h8v8h8v-8h8v8h8v36z" fill="#c9a86a"/><rect x="45" y="62" width="10" height="18" rx="5" fill="#2b3a1f"/>' +
      '<circle cx="24" cy="30" r="5" fill="#ff4f6d"/><circle cx="76" cy="26" r="5" fill="#3da5ff"/></svg>',
    description: 'Echtzeit-Strategie: Schick Truppen los, bau Türme und halte deine Burg. Nach 5 Minuten kommt der Endboss.',
    rules: [
      'Du bekommst laufend Gold. Kauf damit in deiner Leiste Krieger ⚔️, Schützen 🏹, Türme 🗼 oder bau deine Kaserne aus ⬆️ (stärkere Truppen, mehr Gold).',
      'Truppen laufen von selbst zur Burg, die du mit 🎯 auswählst, und kämpfen mit allem, was ihnen begegnet.',
      'Türme stehen vor deiner Burg und schießen auf Gegner in der Nähe.',
      'Nach 5 Minuten erscheint in der Mitte der Endboss und greift alle an. Wer ihm den meisten Schaden macht, bekommt 150 Bonuspunkte.',
      'Fällt eine Burg, ist der Spieler raus. Wer zuletzt steht, gewinnt. Nach 9 Minuten zählen Burg-Lebenspunkte plus Bonus.',
    ],

    start(ctx) {
      const n = ctx.players.length;
      const ar = Arena.canvas(ctx.center, ctx, H, W);
      const sides = SIDES[n];
      let time = 0, done = false, flip = false, boss = null, bossWarned = false;
      const units = [], towers = [], shots = [];

      const pl = ctx.players.map((p, pi) => {
        const [x, y] = BASES[sides[pi]];
        const base = { kind: 'base', owner: pi, x, y, hp: 600, max: 600, r: 5 };
        const s = { pi, base, gold: 70, lvl: 1, target: (pi + 1) % n, cpu: p.cpu, color: p.color, alive: true, bossDmg: 0, cpuT: 1 + ctx.rng() * 1.5, btn: {} };
        const mk = (key, text, fn) => {
          const b = el('button.bw-btn', { html: Sym.rich(text).replace(/&lt;(\/?small)>/g, '<$1>') });
          ctx.bars[pi].controls.appendChild(b);
          if (!p.cpu) ctx.tap(b, fn); else b.disabled = true;
          s.btn[key] = b;
        };
        mk('krieger', '⚔️<small>30</small>', () => buy(s, 'krieger'));
        mk('schuetze', '🏹<small>40</small>', () => buy(s, 'schuetze'));
        mk('turm', '🗼<small>60</small>', () => buyTower(s));
        mk('lvl', '⬆️<small>80</small>', () => upgrade(s));
        mk('ziel', '🎯', () => nextTarget(s));
        return s;
      });
      const enemiesOf = (pi) => pl.filter((o) => o.pi !== pi && o.alive);

      function nextTarget(s) {
        const alive = enemiesOf(s.pi);
        if (!alive.length) return;
        let t = s.target;
        for (let k = 0; k < n; k++) { t = (t + 1) % n; if (t !== s.pi && pl[t].alive) break; }
        s.target = t;
        updateUi();
      }
      function buy(s, type) {
        const u = UNITS[type];
        if (!s.alive || s.gold < u.cost || done) return;
        s.gold -= u.cost;
        const k = 1 + (s.lvl - 1) * 0.3;
        const ang = Math.atan2(H / 2 - s.base.y, W / 2 - s.base.x) + (ctx.rng() - 0.5) * 1.2;
        units.push({ kind: 'unit', type, owner: s.pi, x: s.base.x + Math.cos(ang) * 7, y: s.base.y + Math.sin(ang) * 7, hp: u.hp * k, max: u.hp * k, dmg: u.dmg * k, range: u.range, speed: u.speed, r: u.r, cool: 0, target: s.target });
        ctx.sound('tap');
        updateUi();
      }
      function buyTower(s) {
        if (!s.alive || s.gold < TOWER.cost || done) return;
        const mine = towers.filter((t) => t.owner === s.pi);
        if (mine.length >= 4) { ctx.setStatus(s.pi, 'Höchstens 4 Türme'); return; }
        s.gold -= TOWER.cost;
        const slot = [0, 1, 2, 3].find((k) => !mine.some((t) => t.slot === k));
        const base = Math.atan2(H / 2 - s.base.y, W / 2 - s.base.x);
        const a = base + [-0.9, 0.9, -0.35, 0.35][slot];
        const d = [11, 11, 15, 15][slot];
        towers.push({ kind: 'tower', owner: s.pi, slot, x: s.base.x + Math.cos(a) * d, y: s.base.y + Math.sin(a) * d, hp: TOWER.hp, max: TOWER.hp, r: 2.4, cool: 0 });
        ctx.sound('drop');
        updateUi();
      }
      function upgrade(s) {
        const cost = 80 * s.lvl;
        if (!s.alive || s.lvl >= 3 || s.gold < cost || done) return;
        s.gold -= cost; s.lvl++;
        ctx.sound('good');
        updateUi();
      }

      function updateUi() {
        pl.forEach((s) => {
          ctx.setScore(s.pi, Math.max(0, Math.ceil(s.base.hp)));
          if (!s.alive) { ctx.setStatus(s.pi, 'Burg gefallen'); return; }
          ctx.setStatus(s.pi, '💰 ' + Math.floor(s.gold) + ' · Stufe ' + s.lvl);
          if (s.cpu) return;
          s.btn.krieger.disabled = s.gold < 30;
          s.btn.schuetze.disabled = s.gold < 40;
          s.btn.turm.disabled = s.gold < 60 || towers.filter((t) => t.owner === s.pi).length >= 4;
          s.btn.lvl.disabled = s.lvl >= 3 || s.gold < 80 * s.lvl;
          s.btn.lvl.querySelector('small').textContent = s.lvl >= 3 ? 'max' : 80 * s.lvl;
          s.btn.ziel.style.setProperty('--tc', ctx.players[s.target].color);
        });
      }

      function cpuThink(s) {
        const threat = units.some((u) => u.owner !== s.pi && Math.hypot(u.x - s.base.x, u.y - s.base.y) < 30) || (boss && Math.hypot(boss.x - s.base.x, boss.y - s.base.y) < 35);
        const nTow = towers.filter((t) => t.owner === s.pi).length;
        // Ziel nur ab und zu wechseln: angeschlagene Burgen locken, aber niemand soll von allen zugleich angegriffen werden
        if (time > (s.nextAim || 0) || !pl[s.target].alive) {
          s.nextAim = time + 18 + ctx.rng() * 14;
          const rate = (o) => o.base.hp / 600 + 0.55 * pl.filter((q) => q !== s && q.alive && q.target === o.pi).length + ctx.rng() * 0.35;
          const pick = enemiesOf(s.pi).map((o) => [rate(o), o.pi]).sort((a, b) => a[0] - b[0])[0];
          if (pick) s.target = pick[1];
        }
        if (nTow < (threat ? 4 : time > 60 ? 2 : 1) && s.gold >= 60 && ctx.rng() < 0.6) return buyTower(s);
        if (s.lvl < 3 && time > 50 * s.lvl && s.gold >= 80 * s.lvl) return upgrade(s);
        if (s.gold >= 40 && ctx.rng() < 0.6) buy(s, ctx.rng() < 0.55 ? 'krieger' : 'schuetze');
      }

      const allTargets = () => [...units, ...towers, ...pl.filter((s) => s.alive).map((s) => s.base), ...(boss ? [boss] : [])];
      const hostile = (a, b) => b !== a && b.hp > 0 && (a.owner !== b.owner);

      function nearestFoe(a, radius) {
        let best = null, bd = radius;
        for (const b of allTargets()) {
          if (!hostile(a, b)) continue;
          const d = Math.hypot(b.x - a.x, b.y - a.y) - (b.r || 0);
          if (d < bd) { bd = d; best = b; }
        }
        return best;
      }

      function damage(b, amount, from) {
        const lived = b.hp > 0;
        if (b.kind === 'base' && from >= 0) amount *= WALL;
        b.hp -= amount;
        const col = b.owner >= 0 ? pl[b.owner].color : '#c03cff';
        if (lived && b.hp <= 0 && b.kind !== 'base' && b.kind !== 'boss') ar.spark(b.x, b.y, { n: b.kind === 'tower' ? 22 : 9, colors: [col, '#ffffff', '#8a8478'], speed: b.kind === 'tower' ? 300 : 170, size: 6 });
        else if (b.kind === 'base' && lived && time - (b.hit || 0) > 0.35) { b.hit = time; ar.spark(b.x, b.y, { n: 6, colors: ['#ffb01c', '#fff', '#8a8478'], speed: 180, size: 6 }); }
        if (b.kind === 'boss' && from != null && from >= 0) pl[from].bossDmg += amount;
        if (b.kind === 'base' && b.hp <= 0) fall(b.owner);
      }

      function fall(pi) {
        const s = pl[pi];
        if (!s.alive) return;
        s.alive = false; s.base.hp = 0;
        ctx.sound('boom');
        ar.spark(s.base.x, s.base.y, { n: 70, kind: 'shard', colors: [s.color, '#b8b0a0', '#ffb01c', '#fff'], speed: 480, size: 11, life: 1.1, glow: 130, ring: 120 });
        ctx.fx.shake(ar.cv || ctx.center, true);
        ctx.toast('Die Burg von ' + ctx.players[pi].name + ' ist gefallen!', 1600);
        units.forEach((u) => { if (u.owner === pi) u.hp = 0; });
        towers.forEach((t) => { if (t.owner === pi) t.hp = 0; });
        pl.forEach((o) => { if (o.target === pi) nextTarget(o); });
        const alive = pl.filter((o) => o.alive);
        if (alive.length <= 1) end(alive[0] ? alive[0].pi : null);
      }

      function end(winner) {
        if (done) return;
        done = true;
        const best = Math.max(...pl.map((s) => s.bossDmg));
        const sc = pl.map((s) => Math.max(0, Math.ceil(s.base.hp)) + (best > 0 && s.bossDmg === best ? 150 : 0));
        const winners = winner != null ? [winner] : sc.map((v, i) => v === Math.max(...sc) ? i : -1).filter((i) => i >= 0);
        ctx.finish({ scores: sc, winners, unit: 'Punkte', note: winner != null ? ctx.players[winner].name + ' hält als Letzte Burg stand.' : 'Zeit um: Burg-Lebenspunkte plus Boss-Bonus.' });
      }

      function stepUnit(u, dt) {
        u.cool -= dt;
        let foe = nearestFoe(u, u.type === 'schuetze' ? 18 : 12);
        if (!foe) {
          const tgt = pl[u.target] && pl[u.target].alive ? pl[u.target] : enemiesOf(u.owner)[0];
          if (!tgt) return;
          u.target = tgt.pi;
          foe = tgt.base;
        }
        const d = Math.hypot(foe.x - u.x, foe.y - u.y) - (foe.r || 0);
        if (d > u.range) {
          const a = Math.atan2(foe.y - u.y, foe.x - u.x);
          // Wege sind verschieden lang; das Tempo gleicht das aus, damit kein Platz am Tisch besser liegt
          const own = pl[u.owner].base, aim = pl[u.target].base, v = u.speed * V.clamp(Math.hypot(own.x - aim.x, own.y - aim.y) / 84, 0.8, 1.6);
          u.x += Math.cos(a) * v * dt; u.y += Math.sin(a) * v * dt;
        } else if (u.cool <= 0) {
          u.cool = 1;
          if (u.type === 'schuetze') shots.push({ x: u.x, y: u.y, tx: foe.x, ty: foe.y, t: 0.25, c: pl[u.owner].color });
          damage(foe, u.dmg, u.owner);
        }
      }

      function stepKeep(b, dt) {
        b.cool = (b.cool || 0) - dt;
        if (b.cool > 0) return;
        const foe = nearestFoe(b, KEEP.range);
        if (!foe || foe.kind === 'base') return;
        b.cool = 1;
        shots.push({ x: b.x, y: b.y - 3, tx: foe.x, ty: foe.y, t: 0.25, c: '#ffe9b0' });
        damage(foe, KEEP.dmg, b.owner);
      }

      function stepTower(t, dt) {
        t.cool -= dt;
        if (t.cool > 0) return;
        const foe = nearestFoe(t, TOWER.range);
        if (!foe || foe.kind === 'base') return;
        t.cool = 1;
        shots.push({ x: t.x, y: t.y, tx: foe.x, ty: foe.y, t: 0.25, c: '#fff' });
        damage(foe, TOWER.dmg, t.owner);
      }

      function stepBoss(dt) {
        boss.cool -= dt;
        let foe = null, bd = 1e9;
        for (const b of allTargets()) {
          if (b === boss || b.hp <= 0) continue;
          const d = Math.hypot(b.x - boss.x, b.y - boss.y) - (b.r || 0);
          if (d < bd) { bd = d; foe = b; }
        }
        if (!foe) return;
        // die Burg, auf die er zuläuft, wird ausgelost und wechselt, damit kein Platz im Vorteil ist
        const alive = pl.filter((s) => s.alive);
        if (boss.goal == null || !pl[boss.goal].alive || time > boss.until) {
          const other = alive.filter((s) => s.pi !== boss.goal);
          boss.goal = ctx.rng.pick(other.length ? other : alive).pi; boss.until = time + 26;
        }
        if (bd > 5) {
          const goal = pl[boss.goal].base, a = Math.atan2(goal.y - boss.y, goal.x - boss.x);
          const v = 4.5 * Math.hypot(goal.x - W / 2, goal.y - H / 2) / 50;
          boss.x += Math.cos(a) * v * dt; boss.y += Math.sin(a) * v * dt;
        } else if (boss.cool <= 0) {
          boss.cool = 1;
          // Flächenschaden
          ar.spark(boss.x, boss.y, { n: 24, colors: ['#c03cff', '#ff5aa0', '#fff'], speed: 320, size: 8, ring: 90 });
          allTargets().forEach((b) => { if (b !== boss && b.hp > 0 && Math.hypot(b.x - boss.x, b.y - boss.y) - (b.r || 0) < 8) damage(b, 30, -1); });
          ctx.sound('boom');
        }
      }

      function bar(g, x, y, w, frac, col) {
        g.fillStyle = '#0b0d12'; g.beginPath(); g.roundRect(x - w / 2 - 0.25, y - 0.25, w + 0.5, 1.5, 0.6); g.fill();
        if (frac <= 0) return;
        g.fillStyle = Paint.lin(g, 0, y, 0, y + 1, [Art.lighter(col, 0.5), col]); g.beginPath(); g.roundRect(x - w / 2, y, w * Math.min(1, frac), 1, 0.4); g.fill();
      }

      // Schlucht mit Schienenwegen zu jeder Burg
      const bg = Paint.layer(ar, (g, v) => {
        const r = U.rng(ctx.seed + 9), vw = v.x1 - v.x0, vh = v.y1 - v.y0;
        Paint.tex(g, 'dirt', v.x0, v.y0, vw, vh, 50);
        g.fillStyle = Paint.rad(g, W / 2, H / 2, 10, W / 2, H / 2, 95, [[0, 'rgba(255,190,110,.28)'], [0.6, 'rgba(90,40,10,.12)'], [1, 'rgba(30,10,0,.6)']]); g.fillRect(v.x0, v.y0, vw, vh);
        const ends = pl.map((s) => [s.base.x, s.base.y]);
        ends.forEach(([x, y]) => {
          const a = Math.atan2(y - H / 2, x - W / 2), l = Math.hypot(x - W / 2, y - H / 2);
          g.save(); g.translate(W / 2, H / 2); g.rotate(a);
          g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, -4.6, l, 9.2); Paint.tex(g, 'pebbles', 0, -4, l, 8, 22);
          for (let k = 1.5; k < l; k += 2.6) { g.fillStyle = '#2e1a0c'; g.fillRect(k, -2.7, 1.1, 5.6); g.fillStyle = '#7a4c24'; g.fillRect(k, -2.8, 1.1, 5.2); }
          [-1.7, 1.7].forEach((q) => { g.fillStyle = '#2a2e34'; g.fillRect(0, q - 0.35, l, 0.8); g.fillStyle = '#d4dbe2'; g.fillRect(0, q - 0.35, l, 0.3); });
          g.restore();
        });
        // Drehscheibe in der Mitte
        g.fillStyle = 'rgba(0,0,0,.35)'; Paint.circle(g, W / 2 + 0.6, H / 2 + 0.9, 9.6); g.fill();
        g.save(); Paint.circle(g, W / 2, H / 2, 9); g.clip(); Paint.tex(g, 'metaldark', W / 2 - 9, H / 2 - 9, 18, 18, 20); g.restore();
        g.strokeStyle = '#c9982f'; g.lineWidth = 0.8; Paint.circle(g, W / 2, H / 2, 9); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 0.3; Paint.circle(g, W / 2, H / 2, 6.6); g.stroke();
        for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; Paint.ball(g, W / 2 + Math.cos(a) * 7.8, H / 2 + Math.sin(a) * 7.8, 0.5, '#a8b2bc'); }
        // Felsen und Bäume abseits der Wege
        const road = (x, y) => ends.some(([ex, ey]) => { const dx = ex - W / 2, dy = ey - H / 2, L2 = dx * dx + dy * dy, t = V.clamp(((x - W / 2) * dx + (y - H / 2) * dy) / L2, 0, 1); return Math.hypot(x - W / 2 - dx * t, y - H / 2 - dy * t) < 13; });
        const put = [];
        for (let k = 0; k < 500 && put.length < 34; k++) {
          const x = v.x0 + r() * vw, y = v.y0 + r() * vh, s = 2 + r() * 4.5;
          if (road(x, y) || ends.some(([ex, ey]) => Math.hypot(ex - x, ey - y) < 20 + s) || put.some(([a, b, c]) => Math.hypot(a - x, b - y) < (c + s) * 1.25)) continue;
          put.push([x, y, s]);
          if (r() < 0.62) Deco.rockPile(g, x, y, s, r, 'rockred'); else Deco.treeTop(g, x, y, s * 0.8, r, '#6f8f2c');
        }
        ends.forEach(([x, y], i) => { g.fillStyle = Paint.rad(g, x, y, 3, x, y, 15, [[0, Paint.alpha(pl[i].color, 0.6)], [1, Paint.alpha(pl[i].color, 0)]]); Paint.circle(g, x, y, 15); g.fill(); });
      });

      function draw() {
        const g = ar.g;
        ar.begin();
        bg();
        pl.forEach((s) => {
          const b = s.base;
          Paint.castle(g, b.x, b.y - 0.5, 7.4, s.color, !s.alive);
          if (s.alive) bar(g, b.x, b.y + 7.6, 13, b.hp / b.max, s.color);
        });
        towers.forEach((t) => {
          if (t.hp <= 0) return;
          Paint.tower(g, t.x, t.y, 3.4, pl[t.owner].color);
          bar(g, t.x, t.y + 3.8, 4.6, t.hp / t.max, pl[t.owner].color);
        });
        units.slice().sort((a, b) => a.y - b.y).forEach((u) => {
          const bob = Math.abs(Math.sin(performance.now() / 130 + u.x * 2)) * 0.35;
          Paint.soldier(g, u.x, u.y - bob, u.r * 1.45, pl[u.owner].color, u.type !== 'krieger');
          if (u.hp < u.max) bar(g, u.x, u.y + 2.6, 3.4, u.hp / u.max, '#4ae04a');
        });
        shots.forEach((s) => {
          const q = 1 - s.t / 0.25, x = s.x + (s.tx - s.x) * q, y = s.y + (s.ty - s.y) * q, a = Math.atan2(s.ty - s.y, s.tx - s.x);
          g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = '#3a2208'; g.lineWidth = 0.35; g.beginPath(); g.moveTo(-1.8, 0); g.lineTo(1.2, 0); g.stroke();
          g.fillStyle = '#e8eef4'; g.beginPath(); g.moveTo(2, 0); g.lineTo(1, -0.55); g.lineTo(1, 0.55); g.fill(); g.fillStyle = s.c; g.fillRect(-2, -0.45, 0.9, 0.9); g.restore();
        });
        if (boss && !boss.dead) {
          g.fillStyle = Paint.rad(g, boss.x, boss.y, 2, boss.x, boss.y, 11, [[0, 'rgba(190,40,255,.75)'], [1, 'rgba(190,40,255,0)']]); Paint.circle(g, boss.x, boss.y, 11); g.fill();
          Paint.sym(g, 'boss', boss.x, boss.y, 12 + Math.sin(performance.now() / 160) * 0.6);
          bar(g, boss.x, boss.y + 7, 16, boss.hp / boss.max, '#c03cff');
        }
        const left = Math.max(0, (boss ? END_AT : BOSS_AT) - time), y = boss ? 5 : H / 2;
        Paint.sym(g, boss ? 'fahne' : 'boss', W / 2 - (boss ? 9 : 0), y - (boss ? 0 : 2.4), 6);
        Paint.text(g, Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0'), W / 2 + (boss ? 1 : 0), y + (boss ? 0 : 3.2), 5, { fill: '#ffe14a' });
      }

      let uiT = 0;
      updateUi();
      ctx.loop((dt) => {
        if (done) return;
        time += dt;
        pl.forEach((s) => {
          if (!s.alive) return;
          s.gold += (5 + s.lvl * 1.5) * dt;
          if (s.cpu) { s.cpuT -= dt; if (s.cpuT <= 0) { s.cpuT = 0.8 + ctx.rng() * 0.8; cpuThink(s); } }
        });
        if (!bossWarned && time > BOSS_AT - 10) { bossWarned = true; ctx.toast('Der Endboss kommt in 10 Sekunden!', 1800); }
        if (!boss && time >= BOSS_AT) {
          boss = { kind: 'boss', owner: -1, x: W / 2, y: H / 2, hp: 1600 + 400 * n, max: 1600 + 400 * n, r: 4.5, cool: 0 };
          ctx.toast('👹 Der Endboss ist da!', 1600);
          ctx.sound('boom');
        }
        // Reihenfolge abwechseln, sonst schlägt immer derselbe zuerst zu
        flip = !flip;
        for (let i = 0; i < units.length; i++) { const u = units[flip ? i : units.length - 1 - i]; if (u.hp > 0) stepUnit(u, dt); }
        towers.forEach((t) => { if (t.hp > 0) stepTower(t, dt); });
        pl.forEach((s) => { if (s.alive) stepKeep(s.base, dt); });
        if (boss && boss.hp > 0) stepBoss(dt);
        if (boss && boss.hp <= 0 && !boss.dead) {
          boss.dead = true;
          const best = pl.slice().sort((a, b) => b.bossDmg - a.bossDmg)[0];
          ar.spark(boss.x, boss.y, { n: 90, kind: 'star', colors: ['#c03cff', '#ffe14a', '#fff', ctx.players[best.pi].color], speed: 560, size: 12, life: 1.3, glow: 150, ring: 150 });
          ctx.fx.shake(ar.cv || ctx.center, true);
          ctx.toast('Der Endboss ist besiegt! Bonus für ' + ctx.players[best.pi].name, 2000);
          ctx.sound('win');
        }
        if (boss && boss.dead) boss = Object.assign(boss, { x: -50, y: -50 });
        for (let i = units.length - 1; i >= 0; i--) if (units[i].hp <= 0) units.splice(i, 1);
        for (let i = towers.length - 1; i >= 0; i--) if (towers[i].hp <= 0) towers.splice(i, 1);
        for (let i = shots.length - 1; i >= 0; i--) { shots[i].t -= dt; if (shots[i].t <= 0) shots.splice(i, 1); }
        // Einheiten auseinanderschieben
        for (let i = 0; i < units.length; i++) for (let j = i + 1; j < units.length; j++) {
          const a = units[i], b = units[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r;
          if (d < m && d > 0) { const p = (m - d) / 2; a.x -= dx / d * p; a.y -= dy / d * p; b.x += dx / d * p; b.y += dy / d * p; }
        }
        uiT -= dt;
        if (uiT <= 0) { uiT = 0.25; updateUi(); }
        if (time >= END_AT) end(null);
        draw();
      });
    },
  });
})();
