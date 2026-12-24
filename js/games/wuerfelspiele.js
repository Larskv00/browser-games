/* Würfelflitzer, Bluff-Würfel, Gipfelsturm und Kippwürfel. */
(function () {
  'use strict';
  const { el } = U;
  const D = Dice;
  const svgBox = (accent, inner) => '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="16" fill="' + accent + '33"/>' + inner + '</svg>';
  const pipDie = (x, y, s, n, fill) => {
    const pos = { 1: [[.5, .5]], 2: [[.25, .25], [.75, .75]], 3: [[.25, .25], [.5, .5], [.75, .75]], 4: [[.25, .25], [.75, .25], [.25, .75], [.75, .75]], 5: [[.25, .25], [.75, .25], [.5, .5], [.25, .75], [.75, .75]], 6: [[.25, .25], [.75, .25], [.25, .5], [.75, .5], [.25, .75], [.75, .75]] }[n];
    return '<rect x="' + x + '" y="' + y + '" width="' + s + '" height="' + s + '" rx="' + s * .18 + '" fill="' + (fill || '#fbfaf6') + '"/>' +
      pos.map(([a, b]) => '<circle cx="' + (x + a * s) + '" cy="' + (y + b * s) + '" r="' + s * .08 + '" fill="#1b2033"/>').join('');
  };

  /* ------------------------------------------------------------ Würfelflitzer */
  const ROLLS = 15, BOARD_BONUS = 50;
  Table.register({
    id: 'wuerfelflitzer', name: 'Würfelflitzer', category: 'Würfel', accent: '#ff7a3d',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, cpu: true, layout: 'zones',
    icon: svgBox('#ff7a3d', pipDie(14, 16, 30, 3) + pipDie(56, 16, 30, 5) +
      '<rect x="14" y="56" width="20" height="26" rx="4" fill="#ff7a3d"/><rect x="40" y="56" width="20" height="26" rx="4" fill="#fbfaf6"/><text x="50" y="75" font-size="16" text-anchor="middle" font-weight="900" fill="#1b2033">8</text><rect x="66" y="56" width="20" height="26" rx="4" fill="#ff7a3d"/><text x="76" y="75" font-size="15" text-anchor="middle" fill="#fff">★</text>'),
    description: 'Klappe schnell die Zahlen um, die zu den Würfeln passen: jeden Würfel einzeln oder beide zusammen.',
    rules: [
      'Vor dir liegen die Zahlen 1 bis 9 und ein Stern. Alle paar Sekunden fallen zwei Würfel, für alle die gleichen.',
      'Klappe für jeden Würfel die passende Zahl um, oder für beide zusammen ihre Summe. Bei 3 und 5 also 3 und 5, oder die 8.',
      'Jede Zahl bringt so viele Punkte, wie draufsteht. Der Stern passt immer und bringt 10.',
      'Hast du alle zehn umgeklappt, bekommst du ' + BOARD_BONUS + ' Punkte extra und ein frisches Feld.',
      'Eine falsche Zahl kostet 5 Punkte. Nach ' + ROLLS + ' Würfen ist Schluss.',
    ],
    start(ctx) {
      const VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]; // 0 = Stern
      let dice = [0, 0], roll = 0, nextAt = performance.now() + 1700, gap = 6000, over = false;
      const states = ctx.zones.map((z, pi) => {
        const wrap = el('div.wf'), diceRow = el('div.wf-dice'), tiles = el('div.wf-tiles'), info = el('div.wf-info'), bar = el('div.wf-time', el('i'));
        wrap.append(el('div.wf-top', info, diceRow, bar), tiles);
        z.body.appendChild(wrap);
        const nodes = VALUES.map((v, i) => { const n = el('div.wf-tile' + (v === 0 ? '.star' : ''), { 'data-t': i }, el('b.wf-face', { rich: v === 0 ? '⭐' : String(v) }), el('b.wf-back', { text: '✔' })); tiles.appendChild(n); return n; });
        const st = { pi, wrap, diceRow, tiles, info, bar: bar.firstChild, nodes, score: 0, boards: 0, flipped: VALUES.map(() => false), used: [true, true] };
        const fit = () => {
          const w = z.body.clientWidth, h = z.body.clientHeight, cols = w > h * 0.9 ? 5 : 3, rows = Math.ceil(10 / cols);
          const dieH = Math.min(h * 0.24, w * 0.16);
          const ts = Math.max(20, Math.min((w * 0.94) / cols - 10, (h - dieH * 1.5 - 24) / rows - 10));
          tiles.style.setProperty('--cols', cols);
          tiles.style.setProperty('--ts', ts + 'px');
          wrap.style.fontSize = (ts / 4) + 'px';
          diceRow.style.fontSize = dieH + 'px';
        };
        fit();
        st.ro = new ResizeObserver(fit); st.ro.observe(z.body);
        ctx.tap(tiles, (e) => {
          const t = e.target.closest('[data-t]');
          if (t && !ctx.players[pi].cpu) tapTile(st, +t.dataset.t);
        });
        return st;
      });

      /** Welche Würfel verbraucht diese Zahl? null = passt nicht. */
      function cost(st, i) {
        const v = VALUES[i], free = [0, 1].filter((d) => !st.used[d]);
        if (st.flipped[i] || !free.length) return null;
        if (v === 0) return [free[0]];
        const one = free.find((d) => dice[d] === v);
        if (one != null) return [one];
        return free.length === 2 && dice[0] + dice[1] === v ? [0, 1] : null;
      }
      function tapTile(st, i) {
        if (over || st.flipped[i]) return;
        const c = cost(st, i), node = st.nodes[i];
        if (!c) {
          ctx.sound('bad');
          if (roll) { st.score = Math.max(0, st.score - 5); ctx.setScore(st.pi, st.score); }
          st.wrap.classList.remove('oops'); void st.wrap.offsetWidth; st.wrap.classList.add('oops');
          return;
        }
        c.forEach((d) => { st.used[d] = true; });
        st.flipped[i] = true;
        const pts = VALUES[i] || 10;
        st.score += pts;
        ctx.sound('good');
        ctx.fx.pop(node, '+' + pts, { color: '#ffe14a', size: 26 });
        if (st.flipped.every(Boolean)) {
          st.score += BOARD_BONUS; st.boards++;
          ctx.sound('win');
          ctx.fx.pop(st.tiles, 'Alles umgeklappt! +' + BOARD_BONUS, { color: '#7dff9a', size: 34, ms: 1400 });
          st.nodes.forEach((n, k) => ctx.after(k * 40, () => ctx.fx.burst(n, { n: 8, kind: 'star', colors: ['#ffe14a', '#fff', ctx.players[st.pi].color], size: 7, speed: 260 })));
          ctx.after(650, () => { st.flipped.fill(false); render(st); });
        }
        ctx.setScore(st.pi, st.score);
        render(st);
      }
      function render(st, fresh) {
        st.diceRow.replaceChildren(...dice.map((v, d) => { const n = D.dieEl(v || 1, { rolling: fresh }); if (!v) n.classList.add('wait'); if (st.used[d] && v) n.classList.add('spent'); return n; }));
        st.nodes.forEach((n, i) => n.classList.toggle('done', st.flipped[i]));
        st.info.textContent = roll ? 'Wurf ' + roll + '/' + ROLLS : 'Gleich geht es los';
      }
      function cpuPlay(st) {
        const step = () => {
          if (over || st.used.every(Boolean)) return;
          const can = VALUES.map((_, i) => i).filter((i) => cost(st, i));
          // lieber zwei einzelne Zahlen als eine Summe, den Stern nur wenn sonst nichts geht
          const pick = can.filter((i) => VALUES[i]).sort((a, b) => cost(st, a).length - cost(st, b).length || VALUES[b] - VALUES[a])[0];
          const go = pick != null ? pick : can[0];
          if (go == null) return;
          tapTile(st, go);
          ctx.after(700 + ctx.rng.int(900), step);
        };
        ctx.after(900 + ctx.rng.int(1600), step);
      }

      ctx.loop(() => {
        const now = performance.now();
        if (over) return;
        states.forEach((s) => { s.bar.style.transform = 'scaleX(' + (roll ? Math.max(0, Math.min(1, (nextAt - now) / gap)) : 1) + ')'; });
        if (now < nextAt) return;
        if (roll >= ROLLS) {
          over = true;
          ctx.finish({ scores: states.map((s) => s.score), unit: 'Punkte' });
          return;
        }
        roll++;
        dice = [D.roll(ctx.rng), D.roll(ctx.rng)];
        states.forEach((s) => { s.used = [false, false]; render(s, true); if (ctx.players[s.pi].cpu) cpuPlay(s); });
        ctx.sound('drop');
        gap = Math.max(4000, 6200 - roll * 150);
        nextAt = now + gap;
      });
      states.forEach((s) => { ctx.setScore(s.pi, 0); render(s); });
      return { dice: () => dice, states, cost, VALUES, destroy() { states.forEach((s) => s.ro.disconnect()); } };
    },
  });

  /* ------------------------------------------------------------ Bluff-Würfel */
  Table.register({
    id: 'bluffwuerfel', name: 'Bluff-Würfel', category: 'Würfel', accent: '#8f5cd6',
    minPlayers: 2, maxPlayers: 4, cpu: true, layout: 'board',
    icon: svgBox('#8f5cd6', '<path d="M22 70l8-40h40l8 40z" fill="#5b3a8f"/><ellipse cx="50" cy="30" rx="20" ry="5" fill="#7a52b8"/>' + pipDie(56, 56, 26, 6) + '<text x="34" y="62" font-size="22" text-anchor="middle" fill="#fff" font-weight="900">?</text>'),
    description: 'Verdeckte Würfel, steigende Gebote. Wer bluffen kann, gewinnt.',
    rules: [
      'Jeder hat 5 verdeckte Würfel. Halte das Auge 👁 in deiner Leiste gedrückt, um deine eigenen zu sehen.',
      'Reihum wird geboten, wie viele Würfel einer Zahl insgesamt auf dem Tisch liegen, z. B. „4 × Fünf“. Einsen zählen als Joker für jede Zahl.',
      'Ein neues Gebot muss höher sein: mehr Würfel, oder gleich viele mit höherer Zahl. Oder du zweifelst das letzte Gebot an.',
      'Beim Zweifeln wird aufgedeckt. Stimmt das Gebot, verliert der Zweifler einen Würfel, sonst der Bieter. Wer keine Würfel mehr hat, scheidet aus.',
    ],
    start(ctx) {
      const n = ctx.players.length;
      const count = ctx.players.map(() => 5);
      let dice = [], turn = ctx.starter(), bid = null, bidder = -1, reveal = false, busy = false;
      const draft = ctx.players.map(() => ({ q: 1, f: 2 }));
      const peeking = ctx.players.map(() => false);
      const alive = (i) => count[i] > 0;
      const total = () => count.reduce((a, b) => a + b, 0);

      const bidEl = el('div.bl-bid');
      const infoEl = el('div.bl-info');
      const revealEl = el('div.bl-reveal');
      ctx.center.appendChild(el('div.bl-area', bidEl, infoEl, revealEl));

      const ui = ctx.players.map((p, pi) => {
        const hand = el('div.bl-hand');
        const peek = el('button.bar-btn', { html: Sym.h('auge'), title: 'Gedrückt halten zum Ansehen' });
        const qm = el('button.bar-btn', { text: '−' }), qp = el('button.bar-btn', { text: '+' }), qv = el('b.bl-q');
        const fm = el('button.bar-btn', { text: '−' }), fp = el('button.bar-btn', { text: '+' }), fv = el('span.bl-f');
        const go = el('button.bar-btn.go', { text: 'Bieten' });
        const doubt = el('button.bar-btn', { text: 'Zweifel!' });
        ctx.bars[pi].controls.append(hand, peek, el('span.bl-pick', qm, qv, qp), el('span.bl-pick', fm, fv, fp), go, doubt);
        const show = (on) => { peeking[pi] = on; render(); };
        ctx.on(peek, 'pointerdown', (e) => { e.preventDefault(); show(true); });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => ctx.on(peek, t, () => { if (peeking[pi]) show(false); }));
        const mine = () => turn === pi && !p.cpu && !reveal && !busy;
        const adj = (dq, df) => { if (!mine()) return; const d = draft[pi]; d.q = Math.max(1, Math.min(total(), d.q + dq)); d.f = Math.max(1, Math.min(6, d.f + df)); ctx.sound('tap'); render(); };
        ctx.tap(qm, () => adj(-1, 0)); ctx.tap(qp, () => adj(1, 0)); ctx.tap(fm, () => adj(0, -1)); ctx.tap(fp, () => adj(0, 1));
        ctx.tap(go, () => { if (mine() && valid(draft[pi])) placeBid(pi, { ...draft[pi] }); else if (mine()) ctx.sound('bad'); });
        ctx.tap(doubt, () => { if (mine() && bid) challenge(pi); });
        return { hand, peek, qv, fv, go, doubt, qm, qp, fm, fp };
      });

      const valid = (b) => !bid || b.q > bid.q || (b.q === bid.q && b.f > bid.f);
      const matches = (f) => dice.reduce((a, d, i) => a + (alive(i) ? d.filter((v) => v === f || (f !== 1 && v === 1)).length : 0), 0);

      function newRound() {
        dice = ctx.players.map((_, i) => Array.from({ length: count[i] }, () => D.roll(ctx.rng)));
        bid = null; bidder = -1; reveal = false;
        if (!alive(turn)) turn = nextAlive(turn);
        draft.forEach((d) => { d.q = 1; d.f = 2; });
        ctx.sound('drop');
        startTurn();
      }
      function nextAlive(i) { let k = i; do { k = (k + 1) % n; } while (!alive(k)); return k; }
      function placeBid(pi, b) {
        bid = b; bidder = pi;
        ctx.sound('tap');
        turn = nextAlive(pi);
        const d = draft[turn];
        d.q = b.q; d.f = b.f; if (d.f < 6) d.f++; else d.q++;
        startTurn();
      }
      function challenge(pi) {
        reveal = true;
        const have = matches(bid.f);
        const loser = have >= bid.q ? pi : bidder;
        count[loser]--;
        render(have);
        ctx.toast((have >= bid.q ? 'Stimmt! ' : 'Geblufft! ') + ctx.players[loser].name + ' verliert einen Würfel', 2200);
        ctx.sound(have >= bid.q ? 'bad' : 'good');
        // Treffer nacheinander zählen, dann den Verlierer zeigen
        revealEl.querySelectorAll('.hit').forEach((d, i) => { d.style.animationDelay = i * 130 + 'ms'; ctx.after(i * 130, () => { ctx.fx.burst(d, { n: 6, kind: 'star', colors: ['#ffe14a', '#fff'], speed: 170, size: 6 }); ctx.sound('tap'); }); });
        ctx.after(1300, () => { ctx.fx.shake(ctx.bars[loser].inner); ctx.fx.pop(ctx.bars[loser].root, '−1 🎲', { size: 38, color: '#ff8a9a', ms: 1500 }); ctx.sound('boom'); });
        ctx.after(3600, () => {
          const left = ctx.players.map((_, i) => i).filter(alive);
          if (left.length <= 1) { ctx.finish({ winners: left, scores: count.slice(), unit: 'Würfel' }); return; }
          turn = alive(loser) ? loser : nextAlive(loser);
          newRound();
        });
      }
      function startTurn() {
        render();
        if (ctx.players[turn].cpu) {
          busy = true;
          ctx.after(1100, () => { busy = false; cpu(turn); });
        }
      }
      function cpu(pi) {
        const mine = dice[pi];
        const others = total() - mine.length;
        const expect = (f) => mine.filter((v) => v === f || (f !== 1 && v === 1)).length + others * (f === 1 ? 1 / 6 : 1 / 3);
        if (bid && bid.q > expect(bid.f) + 0.6) { challenge(pi); return; }
        let best = null;
        for (let f = 1; f <= 6; f++) {
          let q = bid ? (f > bid.f ? bid.q : bid.q + 1) : 1;
          q = Math.max(q, Math.floor(expect(f) * (bid ? 0 : 0.7)));
          const margin = expect(f) - q;
          if (!best || margin > best.m) best = { q, f, m: margin };
        }
        if (bid && best.m < -0.6) { challenge(pi); return; }
        placeBid(pi, { q: Math.max(1, best.q), f: best.f });
      }

      function render(have) {
        bidEl.replaceChildren(...(bid ? [el('span', { text: bid.q + ' ×' }), D.dieEl(bid.f)] : [el('span', { text: 'Noch kein Gebot' })]));
        infoEl.textContent = (bid ? 'von ' + ctx.players[bidder].name + ' · ' : '') + total() + ' Würfel im Spiel' + (have != null ? ' · es sind ' + have : '');
        revealEl.replaceChildren(...(reveal ? ctx.players.map((p, i) => (alive(i) || count[i] === 0) && dice[i].length ? el('div.bl-row', { style: { '--pc': p.color } }, el('span.seat-dot'), ...dice[i].map((v) => {
          const d = D.dieEl(v, { color: p.color });
          if (v === bid.f || (bid.f !== 1 && v === 1)) d.classList.add('hit');
          return d;
        })) : null).filter(Boolean) : []));
        ctx.setActive(reveal ? null : turn);
        ctx.players.forEach((p, i) => {
          const u = ui[i];
          const showDice = peeking[i] || reveal;
          u.hand.replaceChildren(...(alive(i) ? (showDice ? dice[i].map((v) => D.dieEl(v, { color: p.color })) : [el('span.chips', { rich: count[i] + ' 🎲' })]) : [el('span.chips', { text: 'raus' })]));
          const mine = turn === i && !p.cpu && !reveal;
          [u.qm, u.qp, u.fm, u.fp, u.go].forEach((b) => { b.disabled = !mine; });
          u.doubt.disabled = !mine || !bid;
          u.peek.disabled = !alive(i) || p.cpu;
          u.qv.textContent = draft[i].q + '×';
          u.fv.replaceChildren(D.dieEl(draft[i].f));
          u.go.classList.toggle('bad', mine && !valid(draft[i]));
          ctx.setScore(i, count[i]);
          ctx.setStatus(i, !alive(i) ? 'ausgeschieden' : turn === i && !reveal ? (p.cpu ? 'denkt nach…' : 'Du bist dran') : '');
        });
      }

      newRound();
    },
  });

  /* ------------------------------------------------------------ Gipfelsturm */
  const HEIGHTS = { 2: 3, 3: 5, 4: 7, 5: 9, 6: 11, 7: 13, 8: 11, 9: 9, 10: 7, 11: 5, 12: 3 };
  function pairOptions(d, canCol, tempKeys) {
    const pairs = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];
    const out = new Map();
    pairs.forEach(([a, b]) => {
      const s1 = d[a[0]] + d[a[1]], s2 = d[b[0]] + d[b[1]];
      const need = new Set([s1, s2].filter((s) => !tempKeys.includes(s))).size;
      const both = canCol(s1) && canCol(s2) && need <= 3 - tempKeys.length && (s1 !== s2 || canCol(s1, 2));
      if (both) out.set([s1, s2].sort((x, y) => x - y).join('+'), [s1, s2]);
      else {
        [s1, s2].forEach((s) => { if (canCol(s) && (tempKeys.includes(s) || tempKeys.length < 3)) out.set(String(s), [s]); });
      }
    });
    return [...out.values()];
  }

  Table.register({
    id: 'gipfelsturm', name: 'Gipfelsturm', category: 'Würfel', accent: '#3aa66a',
    minPlayers: 2, maxPlayers: 4, cpu: true, layout: 'board',
    pairOptions,
    icon: svgBox('#3aa66a', [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((s, i) => '<rect x="' + (14 + i * 6.6) + '" y="' + (80 - HEIGHTS[s] * 4.6) + '" width="5" height="' + HEIGHTS[s] * 4.6 + '" rx="2" fill="#3aa66a"/>').join('') +
      '<circle cx="47" cy="30" r="5" fill="#ff4f6d"/><circle cx="60" cy="48" r="5" fill="#3da5ff"/><path d="M40 20l7-8 7 8" stroke="#ffd84d" stroke-width="3" fill="none"/>'),
    description: 'Wie weit traust du dich? Würfle, steig auf und hör rechtzeitig auf.',
    rules: [
      'Würfle 4 Würfel und teile sie in zwei Paare. Deren Summen (2 bis 12) bringen dich in diesen Spalten einen Schritt nach oben.',
      'In einem Zug kannst du höchstens 3 verschiedene Spalten nutzen (weiße Kletterer).',
      'Danach entscheidest du: weiterwürfeln oder stoppen und den Fortschritt sichern. Passt kein Paar mehr, ist der ganze Zug verloren.',
      'Wer oben ankommt, erobert die Spalte. Wer zuerst 3 Spalten hat, gewinnt.',
    ],
    start(ctx) {
      const n = ctx.players.length;
      const pos = ctx.players.map(() => ({}));
      const owner = {};
      let turn = ctx.starter(), temp = {}, dice = [], options = [], phase = 'roll', busy = false, rolls = 0;

      const board = el('div.gs-board');
      ctx.center.appendChild(board);
      const cols = {};
      for (let s = 2; s <= 12; s++) {
        const col = el('div.gs-col', { 'data-col': s });
        const cells = [];
        for (let k = HEIGHTS[s]; k >= 1; k--) { const c = el('div.gs-cell'); cells[k] = c; col.appendChild(c); }
        col.appendChild(el('div.gs-num', { text: String(s) }));
        board.appendChild(col);
        cols[s] = { col, cells };
      }

      const ui = ctx.players.map((p, pi) => {
        const diceBox = el('div.gs-dice');
        const opts = el('div.gs-opts');
        const rollB = el('button.bar-btn.go', { text: 'Würfeln' });
        const stopB = el('button.bar-btn', { text: 'Stopp' });
        ctx.bars[pi].controls.append(diceBox, opts, rollB, stopB);
        const mine = () => turn === pi && !p.cpu && !busy;
        ctx.tap(rollB, () => { if (mine() && phase !== 'choose') doRoll(); });
        ctx.tap(stopB, () => { if (mine() && phase === 'decide') doStop(); });
        ctx.tap(opts, (e) => { const t = e.target.closest('[data-o]'); if (t && mine() && phase === 'choose') choose(options[+t.dataset.o]); });
        return { diceBox, opts, rollB, stopB };
      });

      const cur = (s) => (temp[s] != null ? temp[s] : pos[turn][s] || 0);
      const canCol = (s, steps) => owner[s] == null && cur(s) + (steps || 1) <= HEIGHTS[s] + (steps ? 1 : 0) && cur(s) < HEIGHTS[s];
      const claimed = (pi) => Object.values(owner).filter((o) => o === pi).length;

      function doRoll() {
        dice = [D.roll(ctx.rng), D.roll(ctx.rng), D.roll(ctx.rng), D.roll(ctx.rng)];
        rolls++;
        options = pairOptions(dice, canCol, Object.keys(temp).map(Number));
        ctx.sound('drop');
        if (!options.length) {
          phase = 'bust';
          render(true);
          ctx.toast('Pech! ' + ctx.players[turn].name + ' verliert den Zug', 1600);
          ctx.sound('bad');
          ctx.fx.shake(board, true);
          Object.entries(temp).forEach(([s, v]) => ctx.fx.burst(cols[s].cells[v], { n: 10, colors: ['#ffffff', ctx.players[turn].color, '#8a8f9a'], speed: 220, size: 6 }));
          busy = true;
          ctx.after(1900, () => { busy = false; endTurn(); });
          return;
        }
        phase = 'choose';
        render(true);
        if (ctx.players[turn].cpu) ctx.after(900, () => choose(cpuOption()));
      }
      function choose(opt) {
        opt.forEach((s) => { temp[s] = Math.min(HEIGHTS[s], cur(s) + 1); });
        phase = 'decide';
        ctx.sound('tap');
        render();
        if (ctx.players[turn].cpu) ctx.after(800, () => (cpuStop() ? doStop() : doRoll()));
      }
      function doStop() {
        if (Object.values(temp).length) ctx.sound('drop');
        Object.entries(temp).forEach(([s, v]) => {
          pos[turn][s] = v;
          if (v >= HEIGHTS[s]) {
            owner[s] = turn;
            ctx.players.forEach((_, i) => { if (i !== turn) delete pos[i][s]; });
            ctx.sound('win');
            const who = turn;
            ctx.after(120, () => { ctx.fx.burst(cols[s].cells[HEIGHTS[s]], { n: 36, kind: 'star', colors: [ctx.players[who].color, '#ffe14a', '#fff'], speed: 380, size: 9 }); ctx.fx.pop(cols[s].col, 'Gipfel ' + s + '!', { rot: ctx.seatRot(who), size: 34, color: '#ffe14a', ms: 1500 }); });
          }
        });
        if (claimed(turn) >= 3) { temp = {}; render(); ctx.finish({ winners: [turn], scores: ctx.players.map((_, i) => claimed(i)), unit: 'Spalten' }); return; }
        endTurn();
      }
      function endTurn() {
        temp = {}; dice = []; options = []; phase = 'roll'; rolls = 0;
        turn = (turn + 1) % n;
        render();
        if (ctx.players[turn].cpu) ctx.after(900, doRoll);
      }
      function cpuOption() {
        const val = (o) => o.reduce((a, s) => a + (temp[s] != null ? 3 : 1) + (8 - Math.abs(7 - s)) * 0.1 + (cur(s) + 1 >= HEIGHTS[s] ? 5 : 0), 0) + o.length * 2;
        return options.reduce((a, o) => (val(o) > val(a) ? o : a), options[0]);
      }
      function cpuStop() {
        const keys = Object.keys(temp).map(Number);
        if (keys.some((s) => temp[s] >= HEIGHTS[s] && owner[s] == null)) return true;
        const gained = keys.reduce((a, s) => a + temp[s] - (pos[turn][s] || 0), 0);
        return keys.length === 3 && (gained >= 4 || rolls >= 4);
      }

      // Kletterer gleiten von Feld zu Feld
      const render = (fresh) => ctx.fx.flip(board, () => paint(fresh), { sel: '.gs-peg' });
      function paint(fresh) {
        for (let s = 2; s <= 12; s++) {
          const { col, cells } = cols[s];
          col.classList.toggle('owned', owner[s] != null);
          col.style.setProperty('--oc', owner[s] != null ? ctx.players[owner[s]].color : 'transparent');
          for (let k = 1; k <= HEIGHTS[s]; k++) {
            const c = cells[k];
            const marks = [];
            ctx.players.forEach((p, i) => { if (pos[i][s] === k) marks.push(el('span.gs-peg', { 'data-id': i + '-' + s, style: { background: p.color } })); });
            if (temp[s] === k) marks.push(el('span.gs-peg.temp', { 'data-id': 't' + s, style: { borderColor: ctx.players[turn].color } }));
            c.replaceChildren(...marks);
          }
        }
        ctx.setActive(turn);
        ctx.players.forEach((p, i) => {
          const u = ui[i];
          const mine = i === turn && !p.cpu;
          u.diceBox.replaceChildren(...(i === turn ? dice.map((v) => D.dieEl(v, { rolling: fresh })) : []));
          u.opts.replaceChildren(...(i === turn && phase === 'choose' ? options.map((o, k) => el('button.bar-btn.go', { 'data-o': k, text: o.join(' + ') })) : []));
          u.rollB.hidden = !mine || phase === 'choose' || phase === 'bust';
          u.rollB.textContent = phase === 'decide' ? 'Weiter' : 'Würfeln';
          u.stopB.hidden = !mine || phase !== 'decide';
          ctx.setScore(i, claimed(i) + ' ⛰');
          ctx.setStatus(i, i !== turn ? '' : p.cpu ? 'würfelt…' : phase === 'choose' ? 'Wähle ein Paar' : phase === 'decide' ? 'Weiter oder Stopp?' : phase === 'bust' ? 'Pech!' : 'Du bist dran');
        });
      }
      render();
      if (ctx.players[turn].cpu) ctx.after(900, doRoll);
    },
  });

  /* ------------------------------------------------------------ Kippwürfel */
  const N = 7;
  function tip(d, dr, dc) {
    const t = { ...d };
    if (dr === -1) { t.top = 7 - d.north; t.north = d.top; }
    if (dr === 1) { t.top = d.north; t.north = 7 - d.top; }
    if (dc === 1) { t.top = 7 - d.east; t.east = d.top; }
    if (dc === -1) { t.top = d.east; t.east = 7 - d.top; }
    return t;
  }
  Table.register({
    id: 'kippwuerfel', name: 'Kippwürfel', category: 'Würfel', accent: '#d6a23d',
    minPlayers: 2, maxPlayers: 2, cpu: true, layout: 'board',
    tip,
    icon: svgBox('#d6a23d', Array.from({ length: 16 }, (_, i) => '<rect x="' + (14 + (i % 4) * 18) + '" y="' + (14 + Math.floor(i / 4) * 18) + '" width="17" height="17" fill="' + ((i + Math.floor(i / 4)) % 2 ? '#6b4a2a' : '#8a6338') + '"/>').join('') +
      pipDie(17, 17, 12, 6, '#3da5ff') + pipDie(53, 71, 12, 4, '#ff4f6d') + pipDie(35, 53, 12, 2, '#ff4f6d')),
    description: 'Kippe deine Würfel über das Brett. Wer zuerst die andere Seite erreicht, gewinnt.',
    rules: [
      'Jeder hat 7 Würfel auf seiner Grundlinie. Tippe einen eigenen Würfel an, dann ein grün markiertes Feld.',
      'Würfel kippen nach vorne oder zur Seite (nie zurück), dabei ändert sich die Zahl oben. Über einen eigenen Würfel kannst du springen, ohne zu kippen.',
      'Stehen danach Würfel beider Farben nebeneinander, kämpfen sie: Zahl oben plus die Zahlen eigener Nachbarn. Der schwächere fliegt raus.',
      'Wer zuerst einen Würfel auf die gegnerische Grundlinie bringt oder alle gegnerischen Würfel schlägt, gewinnt.',
    ],
    start(ctx) {
      const grid = Array.from({ length: N }, () => Array(N).fill(null));
      for (let c = 0; c < N; c++) {
        grid[N - 1][c] = { p: 0, top: 6, north: 2, east: 3, id: 'a' + c };
        grid[0][c] = { p: 1, top: 6, north: 5, east: 4, id: 'b' + c };
      }
      let turn = ctx.starter() % 2, sel = null, busy = false, lastMove = null, tipDir = null;
      const fwd = (p) => (p === 0 ? -1 : 1);
      const goalRow = (p) => (p === 0 ? 0 : N - 1);
      const inB = (r, c) => r >= 0 && r < N && c >= 0 && c < N;

      const board = el('div.kw-board');
      const cells = [];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const cell = el('div.kw-cell' + ((r + c) % 2 ? '.dark' : ''), { 'data-r': r, 'data-c': c });
        if (r === 0) cell.classList.add('goal1');
        if (r === N - 1) cell.classList.add('goal0');
        cells.push(cell);
        board.appendChild(cell);
      }
      ctx.center.appendChild(board);

      function movesFor(r, c) {
        const d = grid[r][c];
        const out = [];
        for (const [dr, dc] of [[fwd(d.p), 0], [0, 1], [0, -1]]) {
          const r1 = r + dr, c1 = c + dc;
          if (!inB(r1, c1)) continue;
          if (!grid[r1][c1]) out.push({ r, c, r1, c1, dr, dc, jump: false });
          else if (grid[r1][c1].p === d.p) {
            const r2 = r1 + dr, c2 = c1 + dc;
            if (inB(r2, c2) && !grid[r2][c2]) out.push({ r, c, r1: r2, c1: c2, dr, dc, jump: true });
          }
        }
        return out;
      }
      const allMoves = (p) => {
        const m = [];
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (grid[r][c] && grid[r][c].p === p) m.push(...movesFor(r, c));
        return m;
      };
      const nb = (r, c) => [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => inB(a, b));
      function strength(g, r, c, exclude) {
        const d = g[r][c];
        return d.top + nb(r, c).reduce((a, [a1, b1]) => a + (g[a1][b1] && g[a1][b1].p === d.p && !(a1 === exclude[0] && b1 === exclude[1]) ? g[a1][b1].top : 0), 0);
      }
      /** Führt einen Zug auf einem Gitter aus, gibt geschlagene Würfel zurück. */
      function apply(g, m) {
        const d = g[m.r][m.c];
        g[m.r][m.c] = null;
        g[m.r1][m.c1] = m.jump ? d : Object.assign(tip(d, m.dr, m.dc), { p: d.p });
        const lost = [];
        nb(m.r1, m.c1).forEach(([r, c]) => {
          const e = g[r][c];
          if (!e || e.p === d.p) return;
          const a = strength(g, m.r1, m.c1, [r, c]), b = strength(g, r, c, [m.r1, m.c1]);
          if (a > b) lost.push([r, c]); else if (b > a) lost.push([m.r1, m.c1]);
        });
        lost.forEach(([r, c]) => { g[r][c] = null; });
        return lost;
      }
      const countDice = (g, p) => g.flat().filter((d) => d && d.p === p).length;

      ctx.tap(board, (e) => {
        const t = e.target.closest('.kw-cell');
        if (!t || busy || ctx.players[turn].cpu) return;
        const r = +t.dataset.r, c = +t.dataset.c;
        if (sel) {
          const m = movesFor(sel[0], sel[1]).find((x) => x.r1 === r && x.c1 === c);
          if (m) { play(m); return; }
        }
        sel = grid[r][c] && grid[r][c].p === turn && movesFor(r, c).length ? [r, c] : null;
        if (sel) ctx.sound('tap');
        render();
      });

      function play(m) {
        const me = grid[m.r][m.c], lost = apply(grid, m);
        const hits = lost.map(([r, c]) => [cells[r * N + c], ctx.players[r === m.r1 && c === m.c1 ? me.p : 1 - me.p].color]);
        ctx.after(210, () => hits.forEach(([cell, col]) => { ctx.fx.burst(cell, { n: 26, kind: 'shard', colors: [col, '#fff', Art.darker(col, 0.3)], speed: 340, size: 9 }); ctx.fx.shake(board); }));
        tipDir = m.jump ? null : [m.dr, m.dc];
        lastMove = [m.r1, m.c1];
        sel = null;
        ctx.sound(lost.length ? 'boom' : 'drop');
        const mover = turn;
        const won = (grid[m.r1][m.c1] && grid[m.r1][m.c1].p === mover && m.r1 === goalRow(mover)) || countDice(grid, 1 - mover) === 0;
        if (won) { render(); ctx.finish({ winners: [mover], scores: [countDice(grid, 0), countDice(grid, 1)], unit: 'Würfel' }); return; }
        turn = 1 - turn;
        if (!allMoves(turn).length) {
          turn = 1 - turn;
          if (!allMoves(turn).length) { render(); ctx.finish({ scores: [countDice(grid, 0), countDice(grid, 1)], unit: 'Würfel' }); return; }
          ctx.toast(ctx.players[1 - turn].name + ' kann nicht ziehen');
        }
        startTurn();
      }
      function cpuMove() {
        const ms = allMoves(turn);
        let best = null, bestV = -Infinity;
        ms.forEach((m) => {
          const g = grid.map((row) => row.map((d) => (d ? { ...d } : null)));
          const before = countDice(g, 1 - turn), mineBefore = countDice(g, turn);
          apply(g, m);
          let v = (before - countDice(g, 1 - turn)) * 60 - (mineBefore - countDice(g, turn)) * 70;
          const landed = g[m.r1][m.c1];
          if (landed && landed.p === turn && m.r1 === goalRow(turn)) v += 10000;
          v += (m.r1 - m.r) * fwd(turn) * 12 + (landed ? landed.top : 0) * 1.5 + ctx.rng() * 6;
          // Gefahr: Gegner direkt daneben stärker?
          if (landed) nb(m.r1, m.c1).forEach(([r, c]) => { if (g[r][c] && g[r][c].p !== turn && g[r][c].top > landed.top) v -= 20; });
          if (v > bestV) { bestV = v; best = m; }
        });
        return best;
      }
      function startTurn() {
        render();
        if (ctx.players[turn].cpu) { busy = true; ctx.after(700, () => { busy = false; play(cpuMove()); }); }
      }
      function render() {
        const targets = sel ? movesFor(sel[0], sel[1]) : [];
        cells.forEach((cell) => {
          const r = +cell.dataset.r, c = +cell.dataset.c;
          const d = grid[r][c];
          cell.classList.toggle('target', targets.some((m) => m.r1 === r && m.c1 === c));
          cell.classList.toggle('sel', !!sel && sel[0] === r && sel[1] === c);
          cell.classList.toggle('last', !!lastMove && lastMove[0] === r && lastMove[1] === c);
          const die = d && D.dieEl(d.top, { color: ctx.players[d.p].color });
          if (die && tipDir && lastMove[0] === r && lastMove[1] === c && die.animate && !Fx.calm()) {
            // über die Kante kippen
            const [dr, dc] = tipDir, ax = dr ? 'rotateX(' + dr * 90 + 'deg)' : 'rotateY(' + -dc * 90 + 'deg)';
            die.animate([{ transform: 'translate(' + -dc * 100 + '%,' + -dr * 100 + '%) perspective(300px) ' + ax }, { transform: 'translate(' + -dc * 40 + '%,' + -dr * 40 + '%) perspective(300px) scale(1.15) ' + ax.replace(/90/, '35'), offset: 0.6 }, { transform: 'none' }], { duration: 230, easing: 'ease-in' });
          }
          cell.replaceChildren(...(die ? [die] : []));
        });
        tipDir = null;
        ctx.setActive(turn);
        ctx.players.forEach((p, i) => {
          ctx.setScore(i, countDice(grid, i) + ' 🎲');
          ctx.setStatus(i, i === turn ? (p.cpu ? 'denkt nach…' : sel ? 'Wähle ein Zielfeld' : 'Tippe einen Würfel an') : '');
        });
      }
      startTurn();
    },
  });
})();
