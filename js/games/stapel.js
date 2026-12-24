/* Stapel-Puzzles: Tempelblöcke, Picknickkorb, Mahjong-Solitär. */
(function () {
  'use strict';
  const { el } = U;
  const G = Grid;
  const box = (accent, inner) => '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="16" fill="' + accent + '33"/>' + inner + '</svg>';
  const C = G.GEM_COLORS;

  /* ------------------------------------------------------------ Tempelblöcke */
  Table.registerSolo({
    id: 'tempelbloecke', name: 'Tempelblöcke', category: 'Puzzle', accent: '#c9843a', seconds: 300,
    icon: box('#c9843a', '<rect x="16" y="64" width="68" height="14" rx="3" fill="#ffd84d"/><rect x="16" y="46" width="30" height="14" rx="3" fill="#c9843a"/><rect x="54" y="46" width="14" height="14" rx="3" fill="#35d07f"/><rect x="30" y="28" width="44" height="14" rx="3" fill="#3da5ff"/><path d="M76 35h8M80 31l4 4-4 4" stroke="#fff" stroke-width="3" fill="none"/>'),
    description: 'Schiebe Steinblöcke seitlich, damit Reihen voll werden und zerbrechen.',
    rules: [
      'Ziehe einen Block mit dem Finger nach links oder rechts. Er rutscht nur über freie Felder.',
      'Danach fällt alles nach unten. Volle Reihen zerbrechen und bringen Punkte, Ketten zählen mehr.',
      'Nach jedem Zug schiebt sich von unten eine neue Reihe hoch.',
      'Stößt ein Block oben an, ist dein Spiel vorbei.',
    ],
    setup(st) {
      const R = 10, Cn = 8;
      let blocks = [];
      const v = G.view(st.body, { fx: st.ctx.fx });
      const occ = () => {
        const o = Array.from({ length: R }, () => Array(Cn).fill(null));
        blocks.forEach((b) => { for (let i = 0; i < b.len; i++) o[b.r][b.c + i] = b; });
        return o;
      };
      const newRow = (r) => {
        const row = [];
        let c = 0, holes = 0;
        while (c < Cn) {
          if (st.rng() < 0.28 || (c === Cn - 1 && !holes)) { c++; holes++; continue; }
          const len = Math.min(Cn - c, 1 + st.rng.int(4));
          row.push({ id: G.id(), r, c, len, k: (len + st.rng.int(2)) % 6 });
          c += len;
        }
        if (!holes) row.pop();
        return row;
      };
      for (let r = R - 3; r < R; r++) blocks.push(...newRow(r));
      settle();

      function fall() {
        let moved = true, any = false;
        while (moved) {
          moved = false;
          const o = occ();
          blocks.sort((a, b) => b.r - a.r).forEach((b) => {
            if (b.r >= R - 1) return;
            let free = true;
            for (let i = 0; i < b.len; i++) if (o[b.r + 1][b.c + i]) free = false;
            if (free) { for (let i = 0; i < b.len; i++) { o[b.r][b.c + i] = null; o[b.r + 1][b.c + i] = b; } b.r++; moved = true; any = true; }
          });
        }
        return any;
      }
      function clearRows() {
        const o = occ();
        const full = [];
        for (let r = 0; r < R; r++) if (o[r].every(Boolean)) full.push(r);
        if (full.length) blocks = blocks.filter((b) => !full.includes(b.r));
        return full.length;
      }
      function settle() { fall(); while (clearRows()) fall(); }

      let drag = null, busy = false;
      const cellAt = (x, y) => {
        const e = document.elementsFromPoint(x, y).find((n) => n.classList && n.classList.contains('gcell') && v.board.contains(n));
        return e ? [+e.dataset.r, +e.dataset.c] : null;
      };
      st.tap(v.board, (e) => {
        if (busy || drag) return;
        const cell = cellAt(e.clientX, e.clientY);
        if (!cell) return;
        const b = blocks.find((x) => x.r === cell[0] && cell[1] >= x.c && cell[1] < x.c + x.len);
        if (!b) return;
        drag = { b, pid: e.pointerId, grab: cell[1] - b.c, start: b.c };
        render();
      });
      st.ctx.on(v.board, 'pointermove', (e) => {
        if (!drag || e.pointerId !== drag.pid) return;
        const cell = cellAt(e.clientX, e.clientY);
        if (!cell) return;
        const want = Math.max(0, Math.min(Cn - drag.b.len, cell[1] - drag.grab));
        const o = occ();
        const b = drag.b;
        const step = want > b.c ? 1 : -1;
        while (b.c !== want) {
          const nc = b.c + step;
          const edge = step > 0 ? nc + b.len - 1 : nc;
          if (o[b.r][edge] && o[b.r][edge] !== b) break;
          b.c = nc;
        }
        render();
      });
      const drop = (e) => {
        if (!drag || e.pointerId !== drag.pid) return;
        const moved = drag.b.c !== drag.start;
        drag = null;
        if (!moved) { render(); return; }
        busy = true;
        st.ctx.sound('drop');
        let chain = 0;
        // fallen lassen und volle Reihen räumen, bis nichts mehr zerbricht
        const rest = (then) => {
          fall(); render();
          st.ctx.after(200, () => {
            const n = clearRows();
            if (!n) { then(); return; }
            chain++;
            st.add(n * 40 * chain);
            st.ctx.sound(chain > 1 ? 'boom' : 'good');
            if (chain > 1) st.ctx.fx.pop(v.board, 'Kette ×' + chain, { rot: st.zone.rot, size: 36, color: '#ffe14a' });
            render();
            st.ctx.after(240, () => rest(then));
          });
        };
        rest(() => {
          if (blocks.some((b) => b.r === 0)) { busy = false; st.done('Oben angestoßen'); return; }
          // neue Reihe von unten
          blocks.forEach((b) => { b.r--; });
          blocks.push(...newRow(R - 1));
          render();
          st.ctx.after(200, () => rest(() => { busy = false; }));
        });
      };
      st.ctx.on(v.board, 'pointerup', drop);
      st.ctx.on(v.board, 'pointercancel', drop);

      function render(W, H) {
        W = W || st.body.clientWidth; H = H || st.body.clientHeight;
        if (!W || !H) return;
        v.layout(R, Cn, W, H, 0.03);
        v.sync(blocks.map((b) => ({ id: b.id, r: b.r, c: b.c, w: b.len, html: '<span class="tblock" style="--g:' + C[b.k] + '"></span>', cls: drag && drag.b === b ? 'sel' : '' })));
      }
      return { render };
    },
  });

  /* ------------------------------------------------------------ Picknickkorb */
  const FOOD = ['🍎', '🍞', '🧀', '🍇', '🥕', '🍓', '🥐', '🍉', '🌭', '🍩'];
  Table.registerSolo({
    id: 'picknickkorb', name: 'Picknickkorb', category: 'Puzzle', accent: '#e86a5a', seconds: 300,
    icon: box('#e86a5a', '<rect x="14" y="62" width="72" height="20" rx="6" fill="#8a5a2b"/>' + ['🍎', '🍎', '🧀'].map((f, i) => '<text x="' + (28 + i * 22) + '" y="78" font-size="16" text-anchor="middle">' + f + '</text>').join('') +
      '<rect x="22" y="16" width="26" height="30" rx="5" fill="#fbfaf6"/><text x="35" y="38" font-size="18" text-anchor="middle">🍎</text><rect x="52" y="22" width="26" height="30" rx="5" fill="#fbfaf6"/><text x="65" y="44" font-size="18" text-anchor="middle">🍇</text>'),
    description: 'Sammle Picknick-Plättchen im Korb. Drei gleiche verschwinden, aber der Korb fasst nur 7.',
    rules: [
      'Tippe ein freies Plättchen an (nicht von einem anderen verdeckt). Es kommt in deinen Korb unten.',
      'Liegen drei gleiche im Korb, verschwinden sie und bringen Punkte.',
      'Der Korb fasst nur 7 Plättchen. Ist er voll, ist dein Spiel vorbei.',
      'Hast du alles abgeräumt, gibt es einen Bonus und ein neues Picknick.',
    ],
    setup(st) {
      let tiles = [], tray = [], level = 0, fresh = -1;
      const area = el('div.pk-area');
      const trayEl = el('div.pk-tray');
      st.body.append(area, trayEl);
      function deal() {
        level++;
        const pos = [];
        const L = [[6, 5, 0], [5, 4, 0.5], [4, 3, 1]];
        L.forEach(([w, h, off], layer) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) pos.push({ x: x + off, y: y + off, layer }); });
        st.rng.shuffle(pos);
        const n = Math.min(pos.length, 45 + level * 6) - (Math.min(pos.length, 45 + level * 6) % 3);
        const types = Math.min(FOOD.length, 6 + level);
        const kinds = [];
        for (let i = 0; i < n / 3; i++) { const k = i % types; kinds.push(k, k, k); }
        st.rng.shuffle(kinds);
        tiles = pos.slice(0, n).map((p, i) => ({ ...p, k: kinds[i], id: G.id() }));
      }
      deal();
      const covered = (t) => tiles.some((o) => o !== t && o.layer > t.layer && Math.abs(o.x - t.x) < 1 && Math.abs(o.y - t.y) < 1);
      st.tap(area, (e) => {
        const n = e.target.closest('[data-t]');
        if (!n) return;
        const t = tiles.find((x) => x.id === +n.dataset.t);
        if (!t || covered(t)) { st.ctx.sound('bad'); return; }
        tiles = tiles.filter((x) => x !== t);
        // gleiche nebeneinander einsortieren
        const at = tray.map((x) => x.k).lastIndexOf(t.k);
        tray.splice(at >= 0 ? at + 1 : tray.length, 0, t);
        st.ctx.sound('tap');
        const same = tray.filter((x) => x.k === t.k);
        const three = same.length >= 3, spot = tray.indexOf(same[0]);
        if (three) {
          tray = tray.filter((x) => x.k !== t.k);
          st.add(30);
          st.ctx.sound('good');
        }
        fresh = three ? -1 : tray.indexOf(t);
        render();
        if (three) [0, 1, 2].forEach((i) => { const s = trayEl.children[spot + i]; if (s) st.ctx.fx.burst(s, { n: 12, kind: 'star', colors: ['#ffe14a', '#ffffff', '#ff8a5a'], speed: 280, up: 140, size: 7 }); });
        if (tray.length >= 7) { st.done('Korb voll'); return; }
        if (!tiles.length) { st.add(200 + Math.round((st.ctx.timeLeft ? st.ctx.timeLeft() : 0))); st.ctx.sound('win'); tray = []; deal(); render(); }
      });
      function render(W, H) {
        W = W || st.body.clientWidth; H = H || st.body.clientHeight;
        if (!W || !H) return;
        const trayH = Math.min(H * 0.2, W / 7 * 1.1);
        const ts = Math.min(W / 6.6, (H - trayH - 10) / (5.2 * 1.15));
        const th = ts * 1.15;
        const ox = (W - 6 * ts) / 2, oy = (H - trayH - 5 * th) / 2;
        area.replaceChildren(...tiles.slice().sort((a, b) => a.layer - b.layer).map((t) => {
          const n = el('div.pk-tile' + (covered(t) ? '.dim' : ''), { 'data-t': t.id, rich: FOOD[t.k] });
          n.style.cssText = 'left:' + (ox + t.x * ts - t.layer * 3) + 'px;top:' + (oy + t.y * th - t.layer * 3) + 'px;width:' + ts * 0.96 + 'px;height:' + th * 0.96 + 'px;font-size:' + ts * 0.55 + 'px;z-index:' + (t.layer * 10 + 1);
          return n;
        }));
        trayEl.style.height = trayH + 'px';
        trayEl.style.fontSize = trayH * 0.45 + 'px';
        trayEl.replaceChildren(...Array.from({ length: 7 }, (_, i) => el('span' + (tray[i] ? '.full' : '') + (i === fresh ? '.fresh' : ''), { rich: tray[i] ? FOOD[tray[i].k] : '' })));
      }
      return { render };
    },
  });

  /* ------------------------------------------------------------ Mahjong-Solitär */
  function mjLayout() {
    const pos = [];
    for (let y = 0; y < 5; y++) for (let x = 0; x < 8; x++) pos.push({ x: x + 1, y, layer: 0 });
    pos.push({ x: 0, y: 2, layer: 0 }, { x: 9, y: 2, layer: 0 });
    for (let y = 1; y < 4; y++) for (let x = 2; x < 8; x++) pos.push({ x, y, layer: 1 });
    for (let y = 1; y < 4; y++) for (let x = 3; x < 7; x++) if (y === 2 || x === 4 || x === 5) pos.push({ x, y, layer: 2 });
    pos.push({ x: 4.5, y: 2, layer: 3 });
    return pos; // 40 + 2 + 18 + 8 + 1 = 69 → wir nehmen 68
  }
  Table.registerSolo({
    id: 'mahjong', name: 'Mahjong-Solitär', category: 'Puzzle', accent: '#3aa67a', seconds: 360,
    icon: box('#3aa67a', '<rect x="20" y="30" width="26" height="34" rx="4" fill="#e8e2cf"/><rect x="18" y="28" width="26" height="34" rx="4" fill="#fbfaf6"/><text x="31" y="52" font-size="16" text-anchor="middle">🐉</text>' +
      '<rect x="54" y="36" width="26" height="34" rx="4" fill="#e8e2cf"/><rect x="52" y="34" width="26" height="34" rx="4" fill="#fbfaf6"/><text x="65" y="58" font-size="16" text-anchor="middle">🐉</text>'),
    description: 'Räume freie Paare gleicher Steine vom Stapel.',
    rules: [
      'Ein Stein ist frei, wenn nichts auf ihm liegt und links oder rechts neben ihm Platz ist.',
      'Tippe zwei freie, gleiche Steine an. Sie verschwinden und bringen 10 Punkte.',
      'Geht nichts mehr, werden die übrigen Steine neu gemischt (−30 Punkte).',
      'Alles abgeräumt: Restzeit als Bonus und ein neuer Stapel. Jeder Stapel ist lösbar.',
    ],
    setup(st) {
      let tiles = [], sel = null;
      const area = el('div.mj-area');
      st.body.appendChild(area);
      const over = (a, b) => b.layer > a.layer && Math.abs(b.x - a.x) < 1 && Math.abs(b.y - a.y) < 1;
      const freeIn = (list, t) => !list.some((o) => o !== t && over(t, o)) &&
        (!list.some((o) => o !== t && o.layer === t.layer && Math.abs(o.y - t.y) < 1 && o.x - t.x >= 0.5 && o.x - t.x <= 1) ||
         !list.some((o) => o !== t && o.layer === t.layer && Math.abs(o.y - t.y) < 1 && t.x - o.x >= 0.5 && t.x - o.x <= 1));
      function deal() {
        for (let tries = 0; tries < 50; tries++) {
          const pos = mjLayout().slice(0, 68).map((p) => ({ ...p, id: G.id() }));
          let left = pos.slice();
          let kind = 0;
          const order = st.rng.shuffle(Array.from({ length: 34 }, (_, i) => Math.floor(i / 2) % Mahjong.count));
          let ok = true;
          while (left.length) {
            const free = left.filter((t) => freeIn(left, t));
            if (free.length < 2) { ok = false; break; }
            st.rng.shuffle(free);
            const [a, b] = free;
            a.k = b.k = order[kind++];
            left = left.filter((t) => t !== a && t !== b);
          }
          if (ok) { tiles = pos; return; }
        }
      }
      deal();
      const free = (t) => freeIn(tiles, t);
      const anyPair = () => { const f = tiles.filter(free); return f.some((a, i) => f.some((b, j) => j > i && a.k === b.k)); };
      st.tap(area, (e) => {
        const n = e.target.closest('[data-t]');
        if (!n) { sel = null; render(); return; }
        const t = tiles.find((x) => x.id === +n.dataset.t);
        if (!t || !free(t)) { st.ctx.sound('bad'); return; }
        if (!sel || sel === t) { sel = sel === t ? null : t; st.ctx.sound('tap'); render(); return; }
        if (sel.k === t.k) {
          [sel, t].forEach((x) => { const q = area.querySelector('[data-t="' + x.id + '"]'); if (q) st.ctx.fx.burst(q, { n: 12, kind: 'shard', colors: ['#fff8e4', '#ffe14a', '#4fd08a'], speed: 260, size: 7, ring: 40 }); });
          tiles = tiles.filter((x) => x !== t && x !== sel);
          sel = null;
          st.add(10);
          st.ctx.sound('good');
          if (!tiles.length) { st.add(Math.round(st.ctx.timeLeft ? st.ctx.timeLeft() : 0) + 100); st.ctx.sound('win'); deal(); }
          else if (!anyPair()) {
            // mischen, bis wieder ein Paar frei liegt; geht das nicht mehr, kommt ein neuer Stapel
            let ok = false;
            for (let q = 0; q < 40 && !ok; q++) { const ks = st.rng.shuffle(tiles.map((x) => x.k)); tiles.forEach((x, i) => { x.k = ks[i]; }); ok = anyPair(); }
            st.add(-30);
            st.ctx.fx.pop(area, ok ? 'Neu gemischt' : 'Neuer Stapel', { rot: st.zone.rot, size: 32, color: '#ffe14a', ms: 1300 });
            if (!ok) deal();
          }
        } else { sel = t; st.ctx.sound('tap'); }
        render();
      });
      function render(W, H) {
        W = W || st.body.clientWidth; H = H || st.body.clientHeight;
        if (!W || !H) return;
        const tw = Math.min(W / 10.8, H / (5.4 * 1.3));
        const th = tw * 1.3, lift = tw * 0.09;
        const ox = (W - 10 * tw) / 2 + lift * 1.5, oy = (H - 5 * th) / 2 + lift * 1.5;
        area.replaceChildren(...tiles.slice().sort((a, b) => a.layer - b.layer || a.x - b.x).map((t) => {
          const isFree = free(t);
          const n = el('div.mj-tile' + (isFree ? '' : '.blocked') + (sel === t ? '.sel' : ''), { 'data-t': t.id, html: Mahjong.h(t.k) });
          n.style.cssText = 'left:' + (ox + t.x * tw - t.layer * lift) + 'px;top:' + (oy + t.y * th - t.layer * lift) + 'px;width:' + tw * 0.96 + 'px;height:' + th * 0.96 + 'px;font-size:' + tw * 0.55 + 'px;z-index:' + (t.layer * 100 + Math.round(t.x * 2));
          return n;
        }));
      }
      return { render };
    },
  });
})();
