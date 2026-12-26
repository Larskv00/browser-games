/* Solitär (Klondike) in zwei Varianten: Antippen und Ziel wählen, oder nur Antippen (Karte springt selbst). */
(function () {
  'use strict';
  const { el } = U;
  const C = Cards;

  function makeKlondike(auto) {
    return function setup(st) {
      const d = C.deck(st.rng);
      const tab = [];
      for (let i = 0; i < 7; i++) {
        tab[i] = d.splice(0, i + 1);
        tab[i][i].up = true;
      }
      const stock = d;
      const waste = [];
      const found = [[], [], [], []];
      let sel = null;
      let flash = null;
      let finishing = false;

      const top = (a) => a[a.length - 1];

      function canFound(card, f) {
        const t = top(found[f]);
        return t ? (t.s === card.s && card.r === t.r + 1) : card.r === 1;
      }
      function canTab(card, col) {
        const t = top(tab[col]);
        return t ? (t.up && C.red(t) !== C.red(card) && card.r === t.r - 1) : card.r === 13;
      }
      function runOf(loc) {
        if (loc.p === 'waste') return waste.length ? [top(waste)] : [];
        if (loc.p === 'found') return found[loc.i].length ? [top(found[loc.i])] : [];
        if (loc.p === 'tab') return tab[loc.i].slice(loc.k);
        return [];
      }
      function take(loc, n) {
        if (loc.p === 'waste') return waste.splice(waste.length - n, n);
        if (loc.p === 'found') return found[loc.i].splice(found[loc.i].length - n, n);
        const got = tab[loc.i].splice(tab[loc.i].length - n, n);
        const t = top(tab[loc.i]);
        if (t && !t.up) { t.up = true; st.add(5); }
        return got;
      }
      function selectable(loc) {
        const run = runOf(loc);
        if (!run.length || !run[0].up) return false;
        if (loc.p === 'tab') return true;
        return true;
      }
      function moveTo(loc, target) {
        const run = runOf(loc);
        if (!run.length) return false;
        if (target.p === 'found') {
          if (run.length !== 1) return false;
          let f = target.i;
          if (f == null || !canFound(run[0], f)) f = [0, 1, 2, 3].find((k) => canFound(run[0], k));
          if (f == null || (loc.p === 'found' && loc.i === f)) return false;
          found[f].push(...take(loc, 1));
          st.add(loc.p === 'found' ? 0 : 10);
          return true;
        }
        if (target.p === 'tab') {
          if (loc.p === 'tab' && loc.i === target.i) return false;
          if (!canTab(run[0], target.i)) return false;
          tab[target.i].push(...take(loc, run.length));
          if (loc.p === 'waste') st.add(5);
          if (loc.p === 'found') st.add(-15);
          return true;
        }
        return false;
      }
      function autoMove(loc) {
        const run = runOf(loc);
        if (run.length === 1 && loc.p !== 'found' && moveTo(loc, { p: 'found' })) return true;
        const order = [0, 1, 2, 3, 4, 5, 6].sort((a, b) => (tab[a].length ? 0 : 1) - (tab[b].length ? 0 : 1));
        for (const i of order) {
          if (!tab[i].length && loc.p === 'tab' && loc.k === 0) continue; // König nicht von leerer Spalte zu leerer Spalte
          if (moveTo(loc, { p: 'tab', i })) return true;
        }
        return false;
      }
      function draw() {
        if (stock.length) { const c = stock.pop(); c.up = true; waste.push(c); }
        else if (waste.length) { while (waste.length) { const c = waste.pop(); c.up = false; stock.push(c); } st.add(-20); }
        st.ctx.sound('tap');
      }
      function afterMove() {
        st.ctx.sound('drop');
        if (found.every((f) => f.length === 13)) {
          st.add(Math.round(st.ctx.timeLeft ? st.ctx.timeLeft() : 0));
          st.ctx.sound('win');
          st.done('Geschafft!');
          return;
        }
        // automatisch abräumen, wenn alles aufgedeckt ist
        if (!finishing && !stock.length && !waste.length && tab.every((c) => c.every((x) => x.up))) {
          finishing = true;
          const stepper = () => {
            for (let i = 0; i < 7; i++) {
              if (tab[i].length && moveTo({ p: 'tab', i, k: tab[i].length - 1 }, { p: 'found' })) { render(); st.ctx.after(90, stepper); return; }
            }
            afterMove();
          };
          st.ctx.after(200, stepper);
        }
      }

      function parse(s) {
        const [p, i, k] = s.split(':');
        return { p, i: i === '' || i == null ? null : +i, k: k == null ? null : +k };
      }
      const same = (a, b) => a && b && a.p === b.p && a.i === b.i && (a.p !== 'tab' || a.k === b.k);

      st.tap(st.body, (e) => {
        const t = e.target.closest('[data-loc]');
        if (!t) { sel = null; render(); return; }
        const loc = parse(t.dataset.loc);
        if (loc.p === 'stock') { sel = null; draw(); render(); return; }
        if (loc.p === 'tab' && loc.k != null) {
          const c = tab[loc.i][loc.k];
          if (c && !c.up) { sel = null; render(); return; }
        }
        if (auto) {
          if (selectable(loc) && loc.p !== 'found' && autoMove(loc)) { afterMove(); }
          else if (selectable(loc)) { flash = loc; st.ctx.sound('bad'); }
          render();
          return;
        }
        if (sel) {
          if (same(sel, loc)) {
            if (autoMove(sel)) afterMove();
            sel = null; render(); return;
          }
          const target = loc.p === 'tab' ? { p: 'tab', i: loc.i } : loc.p === 'found' ? { p: 'found', i: loc.i } : null;
          if (target && moveTo(sel, target)) { sel = null; afterMove(); render(); return; }
        }
        sel = selectable(loc) ? loc : null;
        if (sel) st.ctx.sound('tap');
        render();
      });

      function render(W, H) {
        W = W || st.body.clientWidth; H = H || st.body.clientHeight;
        if (!W || !H) return;
        const cw = Math.min(W / 7.96, H / (1.4 * 3.4));
        const ch = cw * 1.4, g = cw * 0.12;
        const ox = (W - (7 * cw + 6 * g)) / 2;
        const x = (i) => ox + i * (cw + g);
        const nodes = [];
        // Stapel
        const stockNode = stock.length ? C.cardEl(stock[0], false) : C.slotEl('↺');
        stockNode.dataset.loc = 'stock';
        nodes.push(C.place(stockNode, x(0), g, cw));
        if (stock.length > 1) stockNode.appendChild(el('span.badge', { text: stock.length }));
        if (waste.length > 1) nodes.push(C.place(C.cardEl(waste[waste.length - 2]), x(1), g, cw));
        if (waste.length) {
          const wn = C.cardEl(top(waste));
          wn.dataset.loc = 'waste';
          if (sel && sel.p === 'waste') wn.classList.add('sel');
          nodes.push(C.place(wn, x(1), g, cw));
        }
        for (let f = 0; f < 4; f++) {
          const t = top(found[f]), under = found[f][found[f].length - 2];
          if (under) nodes.push(C.place(C.cardEl(under), x(3 + f), g, cw));
          const n = t ? C.cardEl(t) : C.slotEl('A');
          n.dataset.loc = 'found:' + f;
          if (sel && sel.p === 'found' && sel.i === f) n.classList.add('sel');
          nodes.push(C.place(n, x(3 + f), g, cw));
        }
        const ty = g * 2 + ch;
        for (let i = 0; i < 7; i++) {
          const col = tab[i];
          const slot = C.slotEl(col.length ? '' : 'K');
          slot.dataset.loc = 'tab:' + i;
          nodes.push(C.place(slot, x(i), ty, cw));
          const downs = col.filter((c) => !c.up).length;
          const ups = col.length - downs;
          const avail = H - ty - ch - g;
          const fd = Math.min(ch * 0.1, avail / Math.max(1, col.length));
          const fu = ups > 1 ? Math.max(ch * 0.12, Math.min(ch * 0.28, (avail - downs * fd) / (ups - 1))) : 0;
          let y = ty;
          col.forEach((c, k) => {
            const n = C.cardEl(c);
            n.dataset.loc = 'tab:' + i + ':' + k;
            if (sel && sel.p === 'tab' && sel.i === i && k >= sel.k) n.classList.add('sel');
            if (flash && flash.p === 'tab' && flash.i === i && k >= flash.k) n.classList.add('shake');
            nodes.push(C.place(n, x(i), y, cw, k + 1));
            y += c.up ? fu : fd;
          });
        }
        if (flash && flash.p === 'waste') nodes.find((n) => n.dataset.loc === 'waste')?.classList.add('shake');
        flash = null;
        st.paint(nodes);
      }

      return { render };
    };
  }

  const common = {
    seconds: 420,
    rules: [
      'Baue auf den vier Ablagen jede Farbe von Ass bis König auf.',
      'In den Spalten legst du absteigend und abwechselnd rot und schwarz an. Auf leere Spalten passt nur ein König.',
      'Tippe auf den Stapel oben links, um eine neue Karte aufzudecken.',
      'Alle spielen gleichzeitig dasselbe Blatt. Punkte: Ablage +10, aufgedeckte Karte +5, gelöst gibt die Restzeit als Bonus.',
    ],
  };
  const icon = (accent) => '<svg viewBox="0 0 100 100"><rect x="14" y="20" width="40" height="56" rx="6" fill="#fbfaf6" transform="rotate(-12 34 48)"/>' +
    '<rect x="44" y="22" width="40" height="56" rx="6" fill="#fbfaf6" stroke="' + accent + '" stroke-width="3"/>' +
    '<text x="64" y="58" font-size="26" text-anchor="middle" fill="#d3263f">♥</text><text x="30" y="52" font-size="20" text-anchor="middle" fill="#1b2033" transform="rotate(-12 34 48)">♠</text></svg>';

  C.registerSolo(Object.assign({}, common, {
    id: 'solitaer', name: 'Solitär', accent: '#2fb37a', icon: icon('#2fb37a'),
    description: 'Die klassische Patience. Karte antippen, dann das Ziel antippen.',
    rules: common.rules.concat(['Tippe eine Karte zweimal, springt sie von selbst auf einen passenden Platz.']),
    setup: makeKlondike(false),
  }));
  C.registerSolo(Object.assign({}, common, {
    id: 'solitaer-tipp', name: 'Solitär Tipp', accent: '#18a0a0', icon: icon('#18a0a0'),
    description: 'Patience nur mit Antippen: die Karte springt selbst an den besten Platz.',
    setup: makeKlondike(true),
  }));
})();
