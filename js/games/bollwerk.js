/* Bollwerk: Echtzeit-Strategie. Gold sammeln, Krieger und Schützen schicken, Türme bauen, gemeinsam gegen den Endboss. */
(function () {
  'use strict';
  const { el } = U;
  const W = 160, H = 100;
  const BASES = { bottom: [80, 89], top: [80, 11], left: [13, 50], right: [147, 50] };
  const SIDES = { 2: ['bottom', 'top'], 3: ['bottom', 'left', 'top'], 4: ['bottom', 'left', 'top', 'right'] };
  const UNITS = {
    krieger: { name: 'Krieger', icon: '⚔️', cost: 30, hp: 46, dmg: 9, range: 3.2, speed: 8, r: 1.6 },
    schuetze: { name: 'Schütze', icon: '🏹', cost: 40, hp: 26, dmg: 7, range: 15, speed: 7, r: 1.4 },
  };
  const TOWER = { cost: 60, hp: 140, dmg: 11, range: 20 };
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
      let time = 0, done = false, boss = null, bossWarned = false;
      const units = [], towers = [], shots = [];

      const pl = ctx.players.map((p, pi) => {
        const [x, y] = BASES[sides[pi]];
        const base = { kind: 'base', owner: pi, x, y, hp: 600, max: 600, r: 5 };
        const s = { pi, base, gold: 70, lvl: 1, target: (pi + 1) % n, cpu: p.cpu, color: p.color, alive: true, bossDmg: 0, cpuT: 1 + pi * 0.3, btn: {} };
        const mk = (key, text, fn) => {
          const b = el('button.bw-btn', { html: text });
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
          s.btn.lvl.innerHTML = s.lvl >= 3 ? '⬆️<small>max</small>' : '⬆️<small>' + 80 * s.lvl + '</small>';
          s.btn.ziel.style.setProperty('--tc', ctx.players[s.target].color);
        });
      }

      function cpuThink(s) {
        const threat = units.some((u) => u.owner !== s.pi && Math.hypot(u.x - s.base.x, u.y - s.base.y) < 30) || (boss && Math.hypot(boss.x - s.base.x, boss.y - s.base.y) < 35);
        const nTow = towers.filter((t) => t.owner === s.pi).length;
        const weakest = enemiesOf(s.pi).sort((a, b) => a.base.hp - b.base.hp)[0];
        if (weakest) s.target = weakest.pi;
        if (threat && nTow < 4 && s.gold >= 60 && ctx.rng() < 0.6) return buyTower(s);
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
        b.hp -= amount;
        if (b.kind === 'boss' && from != null && from >= 0) pl[from].bossDmg += amount;
        if (b.kind === 'base' && b.hp <= 0) fall(b.owner);
      }

      function fall(pi) {
        const s = pl[pi];
        if (!s.alive) return;
        s.alive = false; s.base.hp = 0;
        ctx.sound('boom');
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
          u.x += Math.cos(a) * u.speed * dt; u.y += Math.sin(a) * u.speed * dt;
        } else if (u.cool <= 0) {
          u.cool = 1;
          if (u.type === 'schuetze') shots.push({ x: u.x, y: u.y, tx: foe.x, ty: foe.y, t: 0.25, c: pl[u.owner].color });
          damage(foe, u.dmg, u.owner);
        }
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
        if (bd > 5) {
          const a = Math.atan2(foe.y - boss.y, foe.x - boss.x);
          boss.x += Math.cos(a) * 4.5 * dt; boss.y += Math.sin(a) * 4.5 * dt;
        } else if (boss.cool <= 0) {
          boss.cool = 1;
          // Flächenschaden
          allTargets().forEach((b) => { if (b !== boss && b.hp > 0 && Math.hypot(b.x - boss.x, b.y - boss.y) - (b.r || 0) < 8) damage(b, 30, -1); });
          ctx.sound('boom');
        }
      }

      function bar(g, x, y, w, frac, col) {
        g.fillStyle = '#0008'; g.fillRect(x - w / 2, y, w, 0.9);
        g.fillStyle = col; g.fillRect(x - w / 2, y, w * Math.max(0, frac), 0.9);
      }

      function draw() {
        const g = ar.g;
        ar.begin();
        g.fillStyle = '#3c5a2a'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#4a6b34';
        for (let i = 0; i < 40; i++) { const x = (i * 37) % W, y = (i * 53) % H; g.beginPath(); g.arc(x, y, 3 + (i % 3), 0, Math.PI * 2); g.fill(); }
        g.strokeStyle = '#a88d5a55'; g.lineWidth = 5;
        pl.forEach((s) => { g.beginPath(); g.moveTo(s.base.x, s.base.y); g.lineTo(W / 2, H / 2); g.stroke(); });
        pl.forEach((s) => {
          const b = s.base;
          g.globalAlpha = s.alive ? 1 : 0.35;
          g.fillStyle = '#c9a86a'; g.fillRect(b.x - 5, b.y - 4, 10, 8);
          g.fillStyle = s.color; g.fillRect(b.x - 5, b.y - 5.5, 2.2, 2); g.fillRect(b.x - 1.1, b.y - 5.5, 2.2, 2); g.fillRect(b.x + 2.8, b.y - 5.5, 2.2, 2);
          g.fillStyle = '#2b3a1f'; g.fillRect(b.x - 1.4, b.y, 2.8, 4);
          g.globalAlpha = 1;
          if (s.alive) bar(g, b.x, b.y + 5, 12, b.hp / b.max, s.color);
        });
        towers.forEach((t) => {
          if (t.hp <= 0) return;
          g.fillStyle = '#8d8d8d'; g.fillRect(t.x - 1.6, t.y - 2.6, 3.2, 5.2);
          g.fillStyle = pl[t.owner].color; g.fillRect(t.x - 1.9, t.y - 3.4, 3.8, 1.2);
          bar(g, t.x, t.y + 3, 4, t.hp / t.max, pl[t.owner].color);
        });
        units.forEach((u) => {
          g.fillStyle = pl[u.owner].color;
          if (u.type === 'krieger') { g.beginPath(); g.arc(u.x, u.y, u.r, 0, Math.PI * 2); g.fill(); }
          else { g.beginPath(); g.moveTo(u.x, u.y - 1.7); g.lineTo(u.x + 1.5, u.y + 1.2); g.lineTo(u.x - 1.5, u.y + 1.2); g.closePath(); g.fill(); }
          g.strokeStyle = '#0008'; g.lineWidth = 0.3; g.stroke();
          if (u.hp < u.max) bar(g, u.x, u.y + 2, 3, u.hp / u.max, '#fff');
        });
        g.lineWidth = 0.4;
        shots.forEach((s) => { g.strokeStyle = s.c; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.tx, s.ty); g.stroke(); });
        if (boss) {
          g.fillStyle = '#5b1d6e'; g.beginPath(); g.arc(boss.x, boss.y, boss.r, 0, Math.PI * 2); g.fill();
          g.font = '7px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText('👹', boss.x, boss.y + 0.4);
          bar(g, boss.x, boss.y + boss.r + 1, 16, boss.hp / boss.max, '#c86bff');
        }
        const left = Math.max(0, (boss ? END_AT : BOSS_AT) - time);
        g.fillStyle = '#fffd'; g.font = '700 4px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText((boss ? '🏁 ' : '👹 ') + Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0'), W / 2, H / 2 - (boss ? 12 : 0));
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
        units.forEach((u) => { if (u.hp > 0) stepUnit(u, dt); });
        towers.forEach((t) => { if (t.hp > 0) stepTower(t, dt); });
        if (boss && boss.hp > 0) stepBoss(dt);
        if (boss && boss.hp <= 0 && !boss.dead) {
          boss.dead = true;
          const best = pl.slice().sort((a, b) => b.bossDmg - a.bossDmg)[0];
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
