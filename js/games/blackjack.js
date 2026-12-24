/* Black Jack gegen die Bank und Black-Jack-Duell gegeneinander. */
(function () {
  'use strict';
  const { el } = U;
  const C = Cards;

  function total(h) {
    let t = 0, aces = 0;
    h.forEach((c) => { if (c.r === 1) { aces++; t += 11; } else t += Math.min(10, c.r); });
    while (t > 21 && aces) { t -= 10; aces--; }
    return t;
  }
  const isBJ = (h) => h.length === 2 && total(h) === 21;

  const icon = (accent, extra) => '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="16" fill="' + accent + '33"/>' +
    '<rect x="16" y="22" width="34" height="48" rx="5" fill="#fbfaf6" transform="rotate(-8 33 46)"/><text x="33" y="54" font-size="20" text-anchor="middle" font-weight="800" fill="#1b2033" transform="rotate(-8 33 46)">A</text>' +
    '<rect x="46" y="24" width="34" height="48" rx="5" fill="#fbfaf6" transform="rotate(8 63 48)"/><text x="63" y="56" font-size="20" text-anchor="middle" font-weight="800" fill="#d3263f" transform="rotate(8 63 48)">B</text>' +
    '<circle cx="74" cy="76" r="11" fill="#ffd84d" stroke="#b98400" stroke-width="3"/>' + (extra || '') + '</svg>';

  /* ------------------------------------------------------------ gegen die Bank */
  Table.register({
    id: 'blackjack', name: 'Black Jack', category: 'Karten', accent: '#1f9a5a',
    minPlayers: 1, maxPlayers: 4, cpu: true, layout: 'board', defaultPlayers: 1,
    icon: icon('#1f9a5a'),
    description: 'Komm näher an 21 als die Bank, ohne darüber zu gehen.',
    rules: [
      'Alle starten mit 500 Chips. Wähle deinen Einsatz und tippe auf „Bereit“.',
      'Alle spielen gleichzeitig: „Karte“ zieht, „Stopp“ bleibt stehen, „Doppelt“ verdoppelt den Einsatz für genau eine Karte.',
      'Die Bank zieht bis 17. Gewinn zahlt 1:1, Black Jack (Ass + Zehnerkarte) 3:2.',
      'Nach 8 Runden gewinnt, wer die meisten Chips hat.',
    ],
    total,
    start(ctx) {
      const ROUNDS = 8;
      const n = ctx.players.length;
      const chips = ctx.players.map(() => 500);
      const bet = ctx.players.map(() => 50);
      const stake = ctx.players.map(() => 50); // gewählter Einsatz, Verdoppeln gilt nur für eine Runde
      let round = 0, phase = 'bet', deck, dealer = [], hands = [], state = [];

      const dealerBox = el('div.bj-dealer');
      const info = el('div.bj-info');
      ctx.center.appendChild(el('div.bj-area', el('div.bj-label', { text: 'Bank' }), dealerBox, info));

      const ui = ctx.players.map((p, pi) => {
        const box = el('div.hand');
        const betBtns = [10, 50, 100].map((v) => {
          const b = el('button.bar-btn', { text: String(v) });
          ctx.tap(b, () => { if (phase === 'bet' && state[pi] !== 'ready' && chips[pi] >= v) { bet[pi] = stake[pi] = v; ctx.sound('tap'); render(); } });
          return b;
        });
        const ready = el('button.bar-btn.go', { text: 'Bereit' });
        const hit = el('button.bar-btn.go', { text: 'Karte' });
        const stand = el('button.bar-btn', { text: 'Stopp' });
        const dbl = el('button.bar-btn', { text: 'Doppelt' });
        ctx.tap(ready, () => { if (phase === 'bet' && !p.cpu) setReady(pi); });
        ctx.tap(hit, () => { if (phase === 'play' && state[pi] === 'play' && !p.cpu) doHit(pi); });
        ctx.tap(stand, () => { if (phase === 'play' && state[pi] === 'play' && !p.cpu) doStand(pi); });
        ctx.tap(dbl, () => { if (phase === 'play' && state[pi] === 'play' && !p.cpu) doDouble(pi); });
        ctx.bars[pi].controls.append(box, ...betBtns, ready, hit, stand, dbl);
        return { box, betBtns, ready, hit, stand, dbl };
      });

      function draw() { if (deck.length < 10) deck = C.deck(ctx.rng, { decks: 2 }); const c = deck.pop(); c.up = true; return c; }

      function startBetting() {
        round++;
        phase = 'bet';
        dealer = [];
        hands = ctx.players.map(() => []);
        state = ctx.players.map((_, i) => (chips[i] > 0 ? 'bet' : 'out'));
        bet.forEach((_, i) => { bet[i] = Math.min(stake[i], chips[i]); if (bet[i] < 10) bet[i] = Math.min(10, chips[i]); });
        render();
        ctx.players.forEach((p, i) => { if (p.cpu && state[i] === 'bet') ctx.after(500 + ctx.rng() * 600, () => { bet[i] = stake[i] = Math.min(chips[i], ctx.rng.pick([10, 50, 50, 100])); setReady(i); }); });
        if (state.every((s) => s === 'out')) ctx.finish({ scores: chips.slice(), unit: 'Chips' });
      }
      function setReady(i) {
        if (state[i] !== 'bet') return;
        state[i] = 'ready';
        ctx.sound('tap');
        render();
        if (state.every((s) => s === 'ready' || s === 'out')) deal();
      }
      function deal() {
        phase = 'play';
        if (!deck) deck = C.deck(ctx.rng, { decks: 2 });
        dealer = [draw(), Object.assign(draw(), { up: false })];
        ctx.players.forEach((_, i) => {
          if (state[i] === 'out') return;
          chips[i] -= bet[i];
          ctx.fx.coins(ctx.bars[i].root, info, { n: 2 + bet[i] / 25, color: ctx.players[i].color });
          hands[i] = [draw(), draw()];
          state[i] = isBJ(hands[i]) ? 'done' : 'play';
        });
        ctx.sound('drop');
        render();
        cpuTurns();
        checkAllDone();
      }
      function doHit(i) {
        hands[i].push(draw());
        ctx.sound('drop');
        const t = total(hands[i]);
        if (t > 21) { state[i] = 'bust'; ctx.sound('bad'); } else if (t === 21) state[i] = 'done';
        render(); checkAllDone();
      }
      function doStand(i) { state[i] = 'done'; ctx.sound('tap'); render(); checkAllDone(); }
      function doDouble(i) {
        if (hands[i].length !== 2 || chips[i] < bet[i]) return;
        chips[i] -= bet[i]; bet[i] *= 2;
        ctx.fx.coins(ctx.bars[i].root, info, { n: 4, color: ctx.players[i].color });
        hands[i].push(draw());
        state[i] = total(hands[i]) > 21 ? 'bust' : 'done';
        ctx.sound('drop');
        render(); checkAllDone();
      }
      function cpuTurns() {
        ctx.players.forEach((p, i) => {
          if (!p.cpu) return;
          const step = () => {
            if (phase !== 'play' || state[i] !== 'play') return;
            const t = total(hands[i]);
            if (t <= 11 && hands[i].length === 2 && chips[i] >= bet[i] && t >= 10) doDouble(i);
            else if (t < 17) { doHit(i); ctx.after(700, step); } else doStand(i);
          };
          ctx.after(800 + ctx.rng() * 500, step);
        });
      }
      function checkAllDone() {
        if (phase === 'play' && state.every((s) => s !== 'play')) { phase = 'dealer'; ctx.after(600, dealerPlay); }
      }
      function dealerPlay() {
        dealer[1].up = true;
        render();
        const anyAlive = state.some((s) => s === 'done');
        const step = () => {
          if (anyAlive && total(dealer) < 17) { dealer.push(draw()); ctx.sound('drop'); render(); ctx.after(650, step); } else settle();
        };
        ctx.after(650, step);
      }
      function settle() {
        phase = 'settle';
        const d = total(dealer), dBJ = isBJ(dealer);
        const res = ctx.players.map((_, i) => {
          if (state[i] === 'out') return '';
          const t = total(hands[i]);
          if (state[i] === 'bust') return 'überkauft';
          if (isBJ(hands[i]) && !dBJ) { chips[i] += Math.round(bet[i] * 2.5); return 'Black Jack! +' + Math.round(bet[i] * 1.5); }
          if (d > 21 || t > d) { chips[i] += bet[i] * 2; return 'gewonnen +' + bet[i]; }
          if (t === d && !(dBJ && !isBJ(hands[i]))) { chips[i] += bet[i]; return 'unentschieden'; }
          return 'verloren −' + bet[i];
        });
        render(res);
        const lucky = res.map((r, i) => (/^(gewonnen|Black)/.test(r) ? i : -1)).filter((i) => i >= 0);
        lucky.forEach((i) => {
          ctx.fx.coins(info, ctx.bars[i].root, { n: 4 + bet[i] / 20, color: '#ffc81c' });
          ctx.after(500, () => { ctx.fx.pop(ui[i].box, res[i].replace('gewonnen ', ''), { size: 34, color: '#ffe14a', ms: 1500 }); if (isBJ(hands[i])) ctx.fx.burst(ui[i].box, { n: 34, kind: 'star', colors: ['#ffe14a', '#fff', ctx.players[i].color], speed: 400, size: 9 }); });
        });
        ctx.sound(lucky.length ? 'good' : 'bad');
        ctx.after(2800, () => {
          if (round >= ROUNDS || chips.every((c) => c <= 0)) ctx.finish({ scores: chips.slice(), unit: 'Chips' });
          else startBetting();
        });
      }

      const render = ctx.fx.cards(paint, () => dealerBox);
      function paint(results) {
        CardTable.showCards(dealerBox, dealer);
        info.textContent = 'Runde ' + round + ' von ' + ROUNDS + (dealer.length && dealer.every((c) => c.up) ? ' · Bank: ' + total(dealer) : '');
        ctx.setActive(null);
        ctx.players.forEach((p, i) => {
          const u = ui[i];
          CardTable.showCards(u.box, hands[i] || []);
                    const betting = phase === 'bet' && state[i] === 'bet' && !p.cpu;
          u.betBtns.forEach((b, k) => { b.hidden = phase !== 'bet'; b.disabled = !betting || chips[i] < [10, 50, 100][k]; b.classList.toggle('go', bet[i] === [10, 50, 100][k]); });
          u.ready.hidden = phase !== 'bet'; u.ready.disabled = !betting;
          const playing = phase === 'play' && state[i] === 'play' && !p.cpu;
          [u.hit, u.stand, u.dbl].forEach((b) => { b.hidden = phase === 'bet'; b.disabled = !playing; });
          if (playing && (hands[i].length !== 2 || chips[i] < bet[i])) u.dbl.disabled = true;
          ctx.setScore(i, chips[i]);
          let s = '';
          if (state[i] === 'out') s = 'pleite';
          else if (results) s = results[i];
          else if (phase === 'bet') s = (state[i] === 'ready' ? 'bereit · ' : 'Einsatz ') + bet[i];
          else if (hands[i] && hands[i].length) s = total(hands[i]) + (state[i] === 'bust' ? ' · überkauft' : state[i] === 'play' ? '' : ' · fertig') + ' · Einsatz ' + bet[i];
          ctx.setStatus(i, s);
          ctx.bars[i].root.classList.toggle('active', playing || betting);
        });
      }

      startBetting();
    },
  });

  /* ------------------------------------------------------------ Duell */
  Table.register({
    id: 'blackjack-duell', name: 'Black-Jack-Duell', category: 'Karten', accent: '#b8862b',
    minPlayers: 2, maxPlayers: 4, cpu: true, layout: 'board',
    icon: icon('#b8862b', '<path d="M18 80l14-14M32 80L18 66" stroke="#fff" stroke-width="4" stroke-linecap="round"/>'),
    description: 'Black Jack gegeneinander mit Setzrunde. Wer pleite ist, scheidet aus.',
    rules: [
      'Alle starten mit 300 Chips und zahlen pro Runde 20 in den Topf.',
      'Erst wird reihum gesetzt: mitgehen, um 20 erhöhen oder aussteigen.',
      'Deine Karten liegen verdeckt. Tippe deine Hand an, um sie anzusehen, und noch einmal, um sie zu verdecken.',
      'Dann ziehen alle gleichzeitig Karten. Wer am nächsten an 21 ist, ohne darüber zu gehen, gewinnt den Topf.',
      'Wer keine Chips mehr hat, scheidet aus. Nach 10 Runden oder wenn nur noch einer übrig ist, ist Schluss.',
    ],
    start(ctx) {
      const ROUNDS = 10, ANTE = 20, RAISE = 20;
      const n = ctx.players.length;
      const chips = ctx.players.map(() => 300);
      let round = 0, pot = 0, deck, hands = [], state = [], paid = [], need = 0, turn = 0, raises = [], acted = [], phase = 'bet';

      // Eigene Karten liegen verdeckt, bis man die Hand antippt. Allein gegen Computer sind sie immer offen.
      const open = ctx.players.map(() => false), alone = ctx.players.filter((p) => !p.cpu).length === 1;

      const potEl = el('div.bj-pot');
      const info = el('div.bj-info');
      ctx.center.appendChild(el('div.bj-area', potEl, info));

      const ui = ctx.players.map((p, pi) => {
        const box = el('div.hand.peek');
        ctx.tap(box, () => { if (!p.cpu && !alone && phase !== 'show') { open[pi] = !open[pi]; ctx.sound('flap'); render(); } });
        const call = el('button.bar-btn.go', { text: 'Mitgehen' });
        const raise = el('button.bar-btn', { text: '+20' });
        const fold = el('button.bar-btn', { text: 'Aussteigen' });
        const hit = el('button.bar-btn.go', { text: 'Karte' });
        const stand = el('button.bar-btn', { text: 'Stopp' });
        const mine = () => !p.cpu;
        ctx.tap(call, () => { if (phase === 'bet' && turn === pi && mine()) betAct(pi, 'call'); });
        ctx.tap(raise, () => { if (phase === 'bet' && turn === pi && mine()) betAct(pi, 'raise'); });
        ctx.tap(fold, () => { if (phase === 'bet' && turn === pi && mine()) betAct(pi, 'fold'); });
        ctx.tap(hit, () => { if (phase === 'draw' && state[pi] === 'play' && mine()) doHit(pi); });
        ctx.tap(stand, () => { if (phase === 'draw' && state[pi] === 'play' && mine()) { state[pi] = 'done'; open[pi] = false; render(); check(); } });
        ctx.bars[pi].controls.append(box, call, raise, fold, hit, stand);
        return { box, call, raise, fold, hit, stand };
      });

      function draw() { if (deck.length < 6) deck = C.deck(ctx.rng); const c = deck.pop(); c.up = true; return c; }
      const inGame = (i) => state[i] !== 'out' && state[i] !== 'fold';

      function startRound() {
        round++;
        open.fill(false);
        deck = C.deck(ctx.rng);
        state = ctx.players.map((_, i) => (chips[i] > 0 ? 'bet' : 'out'));
        hands = ctx.players.map((_, i) => (state[i] === 'out' ? [] : [draw(), draw()]));
        paid = ctx.players.map(() => 0);
        raises = ctx.players.map(() => 0);
        acted = ctx.players.map(() => false);
        need = ANTE;
        ctx.players.forEach((_, i) => { if (state[i] !== 'out') pay(i, ANTE); });
        phase = 'bet';
        turn = ctx.players.findIndex((_, i) => state[i] !== 'out');
        render();
        nextBetter(true);
      }
      function pay(i, amt) { const a = Math.min(amt, chips[i]); chips[i] -= a; paid[i] += a; pot += a; if (a) ctx.fx.coins(ctx.bars[i].root, potEl, { n: 1 + a / 10, color: ctx.players[i].color }); }
      function betAct(i, a) {
        if (a === 'fold') { state[i] = 'fold'; ctx.sound('bad'); }
        if (a === 'call') { pay(i, need - paid[i]); ctx.sound('tap'); }
        if (a === 'raise') { need += RAISE; raises[i]++; pay(i, need - paid[i]); ctx.sound('good'); acted = acted.map(() => false); }
        acted[i] = true;
        open[i] = false;
        nextBetter(false);
      }
      function nextBetter(first) {
        const active = ctx.players.map((_, i) => i).filter(inGame);
        if (active.length <= 1) { showdown(); return; }
        const open = active.filter((i) => (!acted[i] || paid[i] < need) && chips[i] > 0);
        if (!open.length) { startDraw(); return; }
        let k = first ? turn : (turn + 1) % n;
        for (let s = 0; s < n; s++) { const c = (k + s) % n; if (open.includes(c)) { turn = c; break; } }
        render();
        if (ctx.players[turn].cpu) ctx.after(800, () => {
          const t = total(hands[turn]);
          const toCall = need - paid[turn];
          if (t >= 18 && raises[turn] < 1 && chips[turn] > toCall + RAISE) betAct(turn, 'raise');
          else if (t < 12 && toCall > 40) betAct(turn, 'fold');
          else betAct(turn, 'call');
        });
      }
      function startDraw() {
        phase = 'draw';
        ctx.players.forEach((_, i) => { if (inGame(i)) state[i] = 'play'; });
        render();
        ctx.players.forEach((p, i) => {
          if (!p.cpu) return;
          const step = () => { if (state[i] !== 'play') return; if (total(hands[i]) < 17) { doHit(i); ctx.after(700, step); } else { state[i] = 'done'; render(); check(); } };
          ctx.after(700 + ctx.rng() * 500, step);
        });
      }
      function doHit(i) {
        hands[i].push(draw());
        ctx.sound('drop');
        if (total(hands[i]) > 21) { state[i] = 'bust'; ctx.sound('bad'); } else if (total(hands[i]) === 21) state[i] = 'done';
        render(); check();
      }
      function check() { if (phase === 'draw' && !state.some((s) => s === 'play')) showdown(); }
      function showdown() {
        phase = 'show';
        const cands = ctx.players.map((_, i) => i).filter((i) => (state[i] === 'done' || state[i] === 'play' || state[i] === 'bet') && total(hands[i]) <= 21);
        let res = '';
        if (cands.length) {
          const best = Math.max(...cands.map((i) => total(hands[i])));
          const win = cands.filter((i) => total(hands[i]) === best);
          const share = Math.floor(pot / win.length);
          win.forEach((i) => { chips[i] += share; ctx.fx.coins(potEl, ctx.bars[i].root, { n: 10, color: '#ffc81c' }); ctx.after(560, () => { ctx.fx.pop(ui[i].box, '+' + share, { size: 36, color: '#ffe14a', ms: 1400 }); ctx.fx.burst(ui[i].box, { n: 20, kind: 'star', colors: ['#ffe14a', '#fff', ctx.players[i].color], speed: 340, size: 8 }); }); });
          res = win.map((i) => ctx.players[i].name).join(' & ') + ' gewinnt ' + pot + ' Chips';
          pot -= share * win.length;
          ctx.sound('good');
        } else res = 'Alle überkauft: der Topf bleibt liegen';
        render(true);
        ctx.toast(res, 2200);
        ctx.after(2800, () => {
          const left = ctx.players.map((_, i) => i).filter((i) => chips[i] > 0);
          if (left.length <= 1 || round >= ROUNDS) ctx.finish({ scores: chips.slice(), unit: 'Chips' });
          else startRound();
        });
      }

      const render = ctx.fx.cards(paint, () => potEl);
      function paint(reveal) {
        potEl.textContent = 'Topf: ' + pot;
        info.textContent = 'Runde ' + round + ' von ' + ROUNDS + (phase === 'bet' ? ' · Einsatz ' + need : '');
        ctx.setActive(phase === 'bet' ? turn : null);
        ctx.players.forEach((p, i) => {
          const u = ui[i];
          const showUp = reveal || (!p.cpu && (alone || open[i]));
          CardTable.showCards(u.box, hands[i] || [], { faceUp: showUp });
                    const betMine = phase === 'bet' && turn === i && !p.cpu;
          [u.call, u.raise, u.fold].forEach((b) => { b.hidden = phase !== 'bet'; b.disabled = !betMine; });
          if (betMine && (raises[i] >= 1 || chips[i] < need - paid[i] + RAISE)) u.raise.disabled = true;
          u.call.textContent = need - paid[i] > 0 ? 'Mitgehen ' + (need - paid[i]) : 'Schieben';
          const drawMine = phase === 'draw' && state[i] === 'play' && !p.cpu;
          [u.hit, u.stand].forEach((b) => { b.hidden = phase !== 'draw'; b.disabled = !drawMine; });
          ctx.setScore(i, chips[i]);
          const t = hands[i] && hands[i].length ? total(hands[i]) : 0;
          const s = state[i] === 'out' ? 'ausgeschieden' : state[i] === 'fold' ? 'ausgestiegen'
            : state[i] === 'bust' ? t + ' · überkauft' : (showUp && t ? String(t) : '') + (phase === 'bet' && turn === i ? (p.cpu ? ' · denkt nach…' : ' · du setzt') : state[i] === 'done' ? ' · fertig' : '');
          ctx.setStatus(i, s);
          if (phase === 'draw') ctx.bars[i].root.classList.toggle('active', state[i] === 'play');
        });
      }

      startRound();
    },
  });
})();
