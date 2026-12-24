/*
 * Match-3-Familie mit gemeinsamer Engine: Steine tauschen (oder Reihen schieben), 3 gleiche in einer Linie verschwinden.
 * Varianten: Bonbongarten, Dreierkette, Auftragsmatch, Schatzsuche, Reihenschieber, Steigflut.
 */
(function () {
  'use strict';
  const { el } = U;
  const G = Grid;
  const box = (accent, inner) => '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="16" fill="' + accent + '33"/>' + inner + '</svg>';
  const C = G.GEM_COLORS;
  const gemSvg = (x, y, k, s) => '<circle cx="' + x + '" cy="' + y + '" r="' + (s || 9) + '" fill="' + C[k] + '"/>';

  function engine(st, o) {
    const R = o.rows || 8, Cn = o.cols || 8, K = o.colors || 6;
    const make = () => ({ id: G.id(), k: st.rng.int(K) });
    const isBlock = (t) => t && t.block, isCoin = (t) => !!(t && t.coin), solid = (t) => t && !t.block && !t.coin;
    let g;
    // Startfeld ohne fertige Dreier
    do {
      g = Array.from({ length: R }, () => Array.from({ length: Cn }, make));
    } while (G.lines(g).length);
    if (o.rising) for (let r = 0; r < Math.floor(R / 2); r++) g[r].fill(null);
    const hud = el('div.solo-hud');
    st.body.appendChild(hud);
    const v = G.view(st.body, { fx: st.ctx.fx });
    let sel = null, busy = false, newIds = new Set(), chain = 0;
    const S = { g, hud, v, R, Cn, render: null, level: 1 };

    function placeBlocks(n) {
      const spots = [];
      for (let r = Math.floor(R / 3); r < R; r++) for (let c = 0; c < Cn; c++) if (!isBlock(g[r][c])) spots.push([r, c]);
      st.rng.shuffle(spots).slice(0, n).forEach(([r, c]) => { g[r][c] = { id: G.id(), block: 2 }; });
    }
    /** Schätze liegen ganz oben und müssen bis zur untersten Reihe fallen. */
    function placeCoins(n) {
      const cs = st.rng.shuffle(Array.from({ length: Cn }, (_, c) => c).filter((c) => !isBlock(g[0][c]) && !isCoin(g[0][c]))).slice(0, n);
      cs.forEach((c, i) => { g[0][c] = { id: G.id(), coin: o.coins[(i + S.level) % o.coins.length] }; newIds.add(g[0][c].id); });
    }
    if (o.blocks) placeBlocks(o.blocks);
    S.placeBlocks = placeBlocks;
    S.placeCoins = placeCoins;
    /** Schätze in der untersten Reihe einsammeln. */
    function collect() {
      let n = 0;
      for (let c = 0; c < Cn; c++) if (isCoin(g[R - 1][c])) {
        const node = v.board.querySelector('.gtile[data-tid="' + g[R - 1][c].id + '"]');
        if (node) { st.ctx.fx.burst(node, { n: 26, kind: 'star', colors: ['#ffe14a', '#fff6b0', '#ffb01c'], size: 8, speed: 380 }); st.ctx.fx.pop(node, '+' + o.coinValue, { color: '#ffe14a', size: 34 }); }
        g[R - 1][c] = null; n++; st.add(o.coinValue);
      }
      if (n) st.ctx.sound('win');
      return n;
    }

    const swap = (a, b) => { const t = g[a[0]][a[1]]; g[a[0]][a[1]] = g[b[0]][b[1]]; g[b[0]][b[1]] = t; };
    function shiftLine(r, c, dir, back) {
      const d = back ? -dir[1] - dir[0] : dir[1] + dir[0];
      if (dir[0] === 0) { const row = g[r]; if (d > 0) row.unshift(row.pop()); else row.push(row.shift()); }
      else { const col = g.map((row) => row[c]); if (d > 0) col.unshift(col.pop()); else col.push(col.shift()); col.forEach((t, i) => { g[i][c] = t; }); }
    }
    function anyMove() {
      if (o.shift || o.rising) return true;
      for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) {
        for (const [dr, dc] of [[0, 1], [1, 0]]) {
          const r2 = r + dr, c2 = c + dc;
          if (!G.inside(g, r2, c2) || !g[r][c] || !g[r2][c2] || isBlock(g[r][c]) || isBlock(g[r2][c2])) continue;
          if (g[r][c].special || g[r2][c2].special) return true;
          swap([r, c], [r2, c2]);
          const ok = G.lines(g).length > 0;
          swap([r, c], [r2, c2]);
          if (ok) return true;
        }
      }
      return false;
    }

    function trigger(set, r, c, t, otherK) {
      const add = (a, b) => { if (G.inside(g, a, b) && solid(g[a][b])) set.add(a + ',' + b); };
      if (t.special === 'bomb') for (let a = r - 1; a <= r + 1; a++) for (let b = c - 1; b <= c + 1; b++) add(a, b);
      if (t.special === 'line') { for (let k = 0; k < Cn; k++) add(r, k); for (let k = 0; k < R; k++) add(k, c); }
      if (t.special === 'star') { const kk = otherK != null ? otherK : t.k; for (let a = 0; a < R; a++) for (let b = 0; b < Cn; b++) if (g[a][b] && g[a][b].k === kk) add(a, b); }
    }

    /** Räumt ab, was passt. swapped = die zwei getauschten Felder (für Sondersteine). Gibt Anzahl zurück. */
    function clearStep(swapped, forced) {
      const ls = G.lines(g);
      const set = new Set(forced || []);
      ls.forEach((line) => line.forEach(([r, c]) => set.add(r + ',' + c)));
      if (!set.size) return 0;
      // Sondersteine entstehen aus 4er- und 5er-Reihen
      const born = [];
      if (o.specials) ls.forEach((line) => {
        if (line.length < 4) return;
        const at = (swapped && line.find(([r, c]) => swapped.some(([a, b]) => a === r && b === c))) || line[Math.floor(line.length / 2)];
        const k = g[at[0]][at[1]].k;
        born.push({ at, t: { id: G.id(), k, special: line.length >= 5 ? 'star' : o.specials === 'lines' && line.length === 4 ? (st.rng() < 0.5 ? 'line' : 'bomb') : 'bomb' } });
      });
      // Sondersteine in der Abräum-Menge zünden (auch in Ketten)
      const seen = new Set();
      let grew = true;
      while (grew) {
        grew = false;
        [...set].forEach((s) => {
          if (seen.has(s)) return;
          seen.add(s);
          const [r, c] = s.split(',').map(Number);
          const t = g[r][c];
          if (t && t.special) { const before = set.size; trigger(set, r, c, t); if (set.size > before) grew = true; }
        });
      }
      let pts = 0;
      const cleared = [];
      set.forEach((s) => {
        const [r, c] = s.split(',').map(Number);
        const t = g[r][c];
        if (!solid(t)) return;
        cleared.push(t);
        pts += o.value ? o.value(t.k) : 10;
        g[r][c] = null;
        // Hindernisse daneben werden beschädigt
        G.N4.forEach(([dr, dc]) => { const b = G.inside(g, r + dr, c + dc) && g[r + dr][c + dc]; if (isBlock(b) && !b.hit) { b.hit = true; b.block--; b.id = G.id(); } });
      });
      for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) { const b = g[r][c]; if (isBlock(b)) { b.hit = false; if (b.block <= 0) { g[r][c] = null; pts += 30; if (o.onBlock) o.onBlock(S); } } }
      born.forEach(({ at, t }) => { g[at[0]][at[1]] = t; });
      chain++;
      st.add(pts * chain);
      if (o.onClear) o.onClear(cleared, S);
      st.ctx.sound(set.size > 5 || chain > 1 ? 'boom' : 'good');
      return set.size;
    }

    function cascade(swapped, forced) {
      chain = 0;
      busy = true;
      const step = (sw, fz) => {
        const n = clearStep(sw, fz);
        render();
        if (!n) {
          busy = false;
          if (!anyMove()) shuffle();
          if (o.after) o.after(S);
          return;
        }
        st.ctx.after(230, () => {
          if (o.rising) G.gravity(g, null, isBlock);
          else G.gravity(g, (r, c) => { const t = make(); newIds.add(t.id); return t; }, isBlock);
          render();
          st.ctx.after(230, () => {
            if (o.coins && collect()) { G.gravity(g, (r, c) => { const t = make(); newIds.add(t.id); return t; }, isBlock); render(); st.ctx.after(230, () => step(null, null)); return; }
            step(null, null);
          });
        });
      };
      step(swapped, forced);
    }

    /** Kein Zug mehr möglich: Steine neu mischen, bis wieder einer geht und keine fertige Linie liegt. */
    function shuffle() {
      const all = g.flat().filter(solid);
      for (let k = 0; k < 40; k++) {
        st.rng.shuffle(all);
        let i = 0;
        for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) if (solid(g[r][c])) g[r][c] = all[i++];
        if (!G.lines(g).length && anyMove()) break;
      }
      st.ctx.fx.pop(v.board, 'Neu gemischt', { rot: st.zone.rot, size: 28 });
      render();
    }

    function attempt(a, b) {
      if (busy) return;
      const ta = g[a[0]][a[1]], tb = g[b[0]][b[1]];
      if (isBlock(ta) || isBlock(tb) || (!ta && !tb) || (!o.rising && (!ta || !tb))) { st.ctx.sound('bad'); return; }
      swap(a, b);
      sel = null;
      render();
      // Stern getauscht: räumt die Farbe des Partners ab
      if (ta && tb && (ta.special === 'star' || tb.special === 'star')) {
        const star = ta.special === 'star' ? b : a;
        const other = ta.special === 'star' ? tb : ta;
        const set = new Set([star[0] + ',' + star[1]]);
        for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) if (g[r][c] && g[r][c].k === other.k) set.add(r + ',' + c);
        g[star[0]][star[1]].special = null;
        st.ctx.after(180, () => cascade(null, [...set]));
        return;
      }
      if (o.rising) { st.ctx.after(160, () => { G.gravity(g, null, isBlock); render(); st.ctx.after(160, () => cascade(null)); }); return; }
      if (!G.lines(g).length) {
        busy = true;
        st.ctx.sound('bad');
        st.ctx.after(220, () => { swap(a, b); busy = false; render(); });
        return;
      }
      st.ctx.after(180, () => cascade([a, b]));
    }

    G.input(st, v.board, {
      tap(r, c) {
        if (busy || o.shift) return;
        if (!sel) { if (g[r][c] && !isBlock(g[r][c]) || o.rising) { sel = [r, c]; st.ctx.sound('tap'); render(); } return; }
        if (sel[0] === r && sel[1] === c) { sel = null; render(); return; }
        if (Math.abs(sel[0] - r) + Math.abs(sel[1] - c) === 1 && !(o.rising && sel[0] !== r)) { attempt(sel, [r, c]); return; }
        sel = g[r][c] ? [r, c] : null;
        render();
      },
      swipe(r, c, r2, c2) {
        if (busy) return;
        if (o.shift) {
          const dir = [r2 - r, c2 - c];
          shiftLine(r, c, dir, false);
          render();
          busy = true;
          st.ctx.after(200, () => {
            if (G.lines(g).length) { busy = false; cascade(null); } else { st.ctx.sound('bad'); shiftLine(r, c, dir, true); busy = false; render(); }
          });
          return;
        }
        if (o.rising && r !== r2) return;
        attempt([r, c], [r2, c2]);
      },
    });

    if (o.rising) {
      // Von unten schiebt sich eine neue Reihe hoch
      let acc = 0;
      st.ctx.loop((dt) => {
        if (st.finished || busy) return;
        acc += dt;
        const every = Math.max(4, (o.riseEvery || 9) - S.level * 0.5);
        S.riseIn = Math.max(0, every - acc);
        if (acc < every) return;
        acc = 0;
        if (g[0].some(Boolean)) { st.add(-50); g[0] = g[0].map(() => null); st.ctx.sound('bad'); S.ceiling = (S.ceiling || 0) + 1; }
        for (let r = 0; r < R - 1; r++) g[r] = g[r + 1];
        let row;
        do { row = Array.from({ length: Cn }, make); } while (row.some((t, i) => i > 1 && t.k === row[i - 1].k && t.k === row[i - 2].k));
        g[R - 1] = row;
        sel = null;
        newIds = new Set(row.map((t) => t.id));
        render();
        if (G.lines(g).length) cascade(null);
      });
    }

    function render(W, H) {
      W = W || st.body.clientWidth; H = H || st.body.clientHeight;
      if (!W || !H) return;
      const top = o.hud ? G.headroom(st, H, 0.12, H * Cn / R) : 0;
      v.layout(R, Cn, W, H - top, 0.03);
      v.board.style.top = (top + parseFloat(v.board.style.top)) + 'px';
      if (o.hud) { hud.style.fontSize = Math.max(12, Math.min(top * 0.42, 22)) + 'px'; hud.innerHTML = o.hud(S); }
      const items = [];
      for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) {
        const t = g[r][c];
        if (!t) continue;
        let html;
        if (t.coin) html = '<span class="m3-coin">' + Sym.h(t.coin) + '</span>';
        else if (t.block) html = '<span class="stone' + (t.block === 1 ? ' cracked' : '') + '"></span>';
        else if (o.symbols) html = '<span class="sym-tile" style="--g:' + C[t.k] + '">' + Sym.h(o.symbols[t.k]) + '</span>';
        else html = G.gemHtml(t.k);
        if (t.special) html += '<span class="special">' + Sym.h(t.special === 'bomb' ? '💣' : t.special === 'line' ? '⚡' : '🌟') + '</span>';
        items.push({ id: t.id, r, c, html, cls: (sel && sel[0] === r && sel[1] === c ? 'sel' : '') + (o.rising && r === 0 ? ' danger' : ''), from: newIds.has(t.id) ? (o.rising ? { r: R, c } : { r: -1, c }) : null });
      }
      newIds = new Set();
      v.sync(items);
    }
    S.render = render;
    return S;
  }

  const common = { category: 'Puzzle', seconds: 180 };

  Table.registerSolo(Object.assign({}, common, {
    id: 'bonbongarten', name: 'Bonbongarten', accent: '#ff6fae',
    icon: box('#ff6fae', gemSvg(30, 50, 0) + gemSvg(50, 50, 0) + gemSvg(70, 30, 0) + gemSvg(70, 50, 2) + gemSvg(30, 72, 1) + gemSvg(50, 72, 3) + '<path d="M70 38v8" stroke="#fff" stroke-width="3"/>'),
    description: 'Klassisches Tauschen: drei gleiche Bonbons in einer Linie verschwinden.',
    rules: ['Tausche zwei benachbarte Steine (wischen oder nacheinander antippen).', 'Entsteht eine Linie aus 3 oder mehr gleichen, verschwindet sie und neue fallen nach.', 'Kettenreaktionen zählen mehrfach. Nach 3 Minuten zählen die Punkte.'],
    setup(st) { return { render: engine(st, { colors: 6 }).render }; },
  }));

  Table.registerSolo(Object.assign({}, common, {
    id: 'dreierkette', name: 'Dreierkette', accent: '#7c5cff',
    icon: box('#7c5cff', gemSvg(26, 50, 1) + gemSvg(42, 50, 1) + gemSvg(58, 50, 1) + gemSvg(74, 50, 1) + '<text x="50" y="82" font-size="20" text-anchor="middle">💣</text>'),
    description: 'Match-3 mit Sondersteinen: 4 in einer Reihe ergeben eine Bombe, 5 einen Stern.',
    rules: ['Tausche benachbarte Steine, damit 3 gleiche in einer Linie stehen.', '4 in einer Reihe ergeben eine Bombe 💣, die beim Abräumen alles rundherum mitnimmt.', '5 in einer Reihe ergeben einen Stern 🌟. Tausche ihn mit einem Stein, dann verschwindet diese Farbe überall.', 'Nach 3 Minuten zählen die Punkte.'],
    setup(st) { return { render: engine(st, { colors: 6, specials: 'bomb' }).render }; },
  }));

  Table.registerSolo(Object.assign({}, common, {
    id: 'auftragsmatch', name: 'Auftragsmatch', accent: '#2fb3a0',
    icon: box('#2fb3a0', '<rect x="18" y="18" width="40" height="52" rx="5" fill="#fbfaf6"/><path d="M24 30h28M24 42h28M24 54h20" stroke="#2fb3a0" stroke-width="4"/>' + gemSvg(68, 64, 2, 12) + '<path d="M62 64l5 5 9-10" stroke="#fff" stroke-width="3" fill="none"/>'),
    description: 'Match-3 mit Aufträgen: sammle die geforderten Steine, so schnell du kannst.',
    rules: ['Tausche benachbarte Steine, damit 3 gleiche in einer Linie stehen.', 'Oben steht dein Auftrag, z. B. 12 rote und 8 blaue Steine sammeln.', 'Jeder erledigte Auftrag bringt einen großen Bonus, dann kommt der nächste. Nach 3 Minuten zählen die Punkte.'],
    setup(st) {
      let tasks = [], done = 0;
      const newTask = () => { tasks = st.rng.shuffle([0, 1, 2, 3, 4, 5]).slice(0, 2 + (done > 2 ? 1 : 0)).map((k) => ({ k, n: 8 + st.rng.int(6) + done * 2 })); };
      newTask();
      const s = engine(st, {
        colors: 6,
        hud: () => 'Auftrag ' + (done + 1) + ': ' + tasks.map((t) => '<span class="goal">' + G.gemHtml(t.k) + (t.n > 0 ? t.n : '✓') + '</span>').join(''),
        onClear(cleared) { cleared.forEach((t) => { const x = tasks.find((y) => y.k === t.k); if (x && x.n > 0) x.n--; }); },
        after(S) { if (tasks.every((t) => t.n <= 0)) { st.add(250 + done * 50); done++; st.ctx.sound('win'); newTask(); S.render(); } else S.render(); },
      });
      return { render: s.render };
    },
  }));

  Table.registerSolo(Object.assign({}, common, {
    id: 'schatzsuche', name: 'Schatzsuche', accent: '#c4823a', seconds: 180,
    icon: box('#c4823a', '<rect x="18" y="40" width="64" height="40" rx="6" fill="#8a5a2b"/><rect x="18" y="32" width="64" height="16" rx="6" fill="#a8703a"/><rect x="44" y="44" width="12" height="12" rx="2" fill="#ffd84d"/>' + gemSvg(30, 24, 5, 7) + gemSvg(70, 24, 1, 7)),
    description: 'Räume Steine und Felsen aus dem Weg, damit die Schätze bis ganz nach unten fallen.',
    rules: ['Tausche benachbarte Steine, damit 3 gleiche in einer Linie stehen. Sie verschwinden und alles darüber rutscht nach.', 'Oben liegen Schätze. Räume unter ihnen ab, bis sie in der untersten Reihe ankommen. Jeder Schatz bringt 250 Punkte.', 'Graue Felsen halten die Schätze auf. Räumst du zweimal direkt daneben ab, zerbrechen sie.', '4er-Reihen ergeben Bomben 💣 oder Blitze ⚡, 5er einen Stern 🌟.', 'Sind alle Schätze geborgen, kommt das nächste Level mit mehr Schätzen und Felsen. Nach 3 Minuten zählen die Punkte.'],
    setup(st) {
      const count = (lv) => Math.min(6, 1 + lv);
      let left = count(1);
      const s = engine(st, {
        rows: 9, cols: 9, colors: 6, specials: 'lines', blocks: 5, coins: ['💰', '👑', '🏆', '💎'], coinValue: 250,
        hud: (S) => 'Level ' + S.level + ' <span class="goal">' + S.g.flat().filter((t) => t && t.coin).map((t) => Sym.h(t.coin)).join('') + '</span>',
        after(S) {
          left = S.g.flat().filter((t) => t && t.coin).length;
          if (!left) {
            st.add(200 * S.level);
            st.ctx.sound('win');
            st.ctx.fx.pop(S.v.board, 'Level ' + S.level + ' geschafft! +' + 200 * S.level, { rot: st.zone.rot, color: '#ffe14a', size: 34, ms: 1500 });
            S.level++;
            S.placeBlocks(4 + S.level);
            S.placeCoins(count(S.level));
          }
          S.render();
        },
      });
      s.v.board.classList.add('m3-chest');
      s.placeCoins(count(1));
      return { render: s.render, S: s };
    },
  }));

  Table.registerSolo(Object.assign({}, common, {
    id: 'reihenschieber', name: 'Reihenschieber', accent: '#4f9bd6',
    icon: box('#4f9bd6', gemSvg(22, 50, 3) + gemSvg(40, 50, 0) + gemSvg(58, 50, 3) + gemSvg(76, 50, 3) + '<path d="M20 30h60M70 24l10 6-10 6" stroke="#fff" stroke-width="3" fill="none"/>'),
    description: 'Verschiebe ganze Reihen und Spalten, bis drei gleiche in einer Linie stehen.',
    rules: ['Wische über einen Stein nach links oder rechts: seine ganze Reihe rutscht ein Feld weiter (was rausfällt, kommt auf der anderen Seite wieder rein).', 'Wischst du nach oben oder unten, rutscht die ganze Spalte.', 'Entsteht keine Dreierlinie, rutscht sie zurück. Nach 3 Minuten zählen die Punkte.'],
    setup(st) { return { render: engine(st, { rows: 7, cols: 7, colors: 5, shift: true }).render }; },
  }));

  Table.registerSolo(Object.assign({}, common, {
    id: 'steigflut', name: 'Steigflut', accent: '#3dbad6',
    icon: box('#3dbad6', '<rect x="18" y="16" width="64" height="6" fill="#ff4f6d"/>' + gemSvg(30, 76, 1) + gemSvg(50, 76, 2) + gemSvg(70, 76, 1) + gemSvg(30, 56, 3) + gemSvg(70, 56, 2) + '<path d="M50 50V34M44 40l6-6 6 6" stroke="#fff" stroke-width="3" fill="none"/>'),
    description: 'Von unten drücken immer neue Reihen hoch. Tausche Steine waagerecht und halte die Decke frei.',
    rules: ['Tausche zwei Steine in einer Reihe (waagerecht), auch mit einer Lücke. Steine ohne Halt fallen runter.', '3 oder mehr gleiche in einer Linie verschwinden.', 'Alle paar Sekunden schiebt sich von unten eine neue Reihe hoch, mit der Zeit immer schneller.', 'Berühren Steine die Decke, kostet das 50 Punkte. Nach 3 Minuten zählen die Punkte.'],
    setup(st) {
      const s = engine(st, {
        rows: 10, cols: 6, colors: 5, rising: true, riseEvery: 8,
        hud: (S) => 'Neue Reihe in ' + Math.ceil(S.riseIn || 0) + ' s' + (S.ceiling ? ' · Decke berührt: ' + S.ceiling + '×' : ''),
        after(S) { S.render(); },
      });
      st.ctx.every(1000, () => s.render());
      return { render: s.render };
    },
  }));
})();
