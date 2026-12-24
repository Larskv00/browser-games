/* 31 (Schwimmen) und Hawaii-31: Karten tauschen, möglichst nah an 31 in einer Farbe. */
(function () {
  'use strict';
  const { el } = U;
  const C = Cards;
  const RANKS32 = [1, 7, 8, 9, 10, 11, 12, 13];
  const cardVal = (c) => (c.r === 1 ? 11 : c.r > 10 ? 10 : c.r);

  /** Wert einer Hand: höchste Summe einer Farbe, drei Gleiche = 30,5. */
  function handValue(h) {
    if (h[0].r === h[1].r && h[1].r === h[2].r) return h[0].r === 1 ? 33 : 30.5;
    let best = 0;
    for (let s = 0; s < 4; s++) best = Math.max(best, h.filter((c) => c.s === s).reduce((a, c) => a + cardVal(c), 0));
    return best;
  }
  const fmt = (v) => (v === 30.5 ? '30½' : String(v));

  function register(id, name, hawaii, accent) {
    Table.register({
      id, name, category: 'Karten', accent,
      minPlayers: 2, maxPlayers: 4, cpu: true, layout: 'board',
      icon: '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="16" fill="' + accent + '33"/>' +
        [0, 1, 2].map((i) => '<rect x="' + (16 + i * 24) + '" y="' + (26 + (i === 1 ? -4 : 0)) + '" width="30" height="42" rx="4" fill="#fbfaf6" stroke="' + accent + '" stroke-width="2"/>' +
          '<text x="' + (31 + i * 24) + '" y="' + (54 + (i === 1 ? -4 : 0)) + '" font-size="17" text-anchor="middle" font-weight="800" fill="#d3263f">' + ['A', 'K', '10'][i] + '</text>').join('') +
        '<text x="50" y="88" font-size="14" text-anchor="middle" font-weight="900" fill="#fff">' + (hawaii ? '🌺 31' : '31') + '</text></svg>',
      description: hawaii ? '31 mit Leben. Wer drei Asse hat, beendet die Runde sofort.' : 'Tausche Karten mit der Mitte und komm möglichst nah an 31.',
      rules: [
        'Jeder hat 3 verdeckte Karten, 3 liegen offen in der Mitte. Gezählt wird die beste Farbe: Ass 11, Bilder 10, sonst der Augenwert. Drei gleiche Karten zählen 30½, drei Asse 33.',
        'Tippe auf deine Karten, um sie anzusehen. Nach deinem Zug werden sie wieder verdeckt.',
        'Wer dran ist: eine Mittelkarte und dann eine eigene Karte antippen zum Tauschen, alle drei tauschen, schieben oder klopfen.',
        'Nach dem Klopfen sind alle anderen noch einmal dran. Wer genau 31 hat, deckt sofort auf.',
        'Der niedrigste Wert verliert ein Leben. Wer keine Leben mehr hat, scheidet aus. Wer übrig bleibt, gewinnt.',
      ].concat(hawaii ? ['Hawaii: Drei Asse beenden die Runde sofort, alle anderen verlieren ein Leben.'] : []),
      handValue,
      start(ctx) {
        const n = ctx.players.length;
        const lives = ctx.players.map(() => 3);
        let deck, hands, middle, turn = ctx.starter(), knocker = -1, passes = 0, lastTurns = 0;
        let selMid = null, selHand = null, roundOver = false, busy = false;
        const alive = (i) => lives[i] > 0;
        const open = ctx.players.map(() => false); // wer sich gerade seine Karten ansieht

        const mid = el('div.td-mid');
        const midInfo = el('div.td-info');
        ctx.center.appendChild(el('div.td-area', mid, midInfo));
        ctx.tap(mid, (e) => {
          const t = e.target.closest('.card[data-i]');
          if (!t || !canAct()) return;
          selMid = selMid === +t.dataset.i ? null : +t.dataset.i;
          trySwap();
          render();
        });

        const ui = ctx.players.map((p, pi) => {
          const box = el('div.hand.peek');
          const eye = el('button.bar-btn.pk-eye', { html: Sym.h('auge'), title: 'Karten ansehen' });
          ctx.tap(eye, () => { if (!p.cpu && !roundOver) { open[pi] = !open[pi]; if (!open[pi] && turn === pi) selHand = null; ctx.sound('flap'); render(); } });
          const bSwapAll = el('button.bar-btn', { text: 'Alle 3' });
          const bPass = el('button.bar-btn', { text: 'Schieben' });
          const bKnock = el('button.bar-btn.go', { text: 'Klopfen' });
          ctx.bars[pi].controls.append(box, eye, bSwapAll, bPass, bKnock);
          ctx.tap(box, (e) => {
            const t = e.target.closest('.card[data-i]');
            if (!t || p.cpu || roundOver) return;
            if (!open[pi]) { open[pi] = true; ctx.sound('flap'); render(); return; }
            if (turn !== pi || !canAct()) { open[pi] = false; render(); return; }
            selHand = selHand === +t.dataset.i ? null : +t.dataset.i;
            trySwap();
            render();
          });
          ctx.tap(bSwapAll, () => { if (turn === pi && canAct()) act({ type: 'all' }); });
          ctx.tap(bPass, () => { if (turn === pi && canAct()) act({ type: 'pass' }); });
          ctx.tap(bKnock, () => { if (turn === pi && canAct() && knocker < 0) act({ type: 'knock' }); });
          return { box, eye, bSwapAll, bPass, bKnock };
        });
        const canAct = () => !roundOver && !busy && !ctx.players[turn].cpu;

        function trySwap() {
          if (selMid != null && selHand != null) { act({ type: 'swap', m: selMid, h: selHand }); }
        }

        function newRound() {
          deck = C.deck(ctx.rng, { ranks: RANKS32 });
          deck.forEach((c) => { c.up = true; });
          hands = ctx.players.map((_, i) => (alive(i) ? [deck.pop(), deck.pop(), deck.pop()] : null));
          middle = [deck.pop(), deck.pop(), deck.pop()];
          knocker = -1; passes = 0; roundOver = false; busy = false; selMid = selHand = null;
          open.fill(false);
          if (!alive(turn)) turn = nextAlive(turn);
          // 31 oder (Hawaii) drei Asse schon beim Geben
          const instant = hands.findIndex((h) => h && (handValue(h) === 31 || (hawaii && handValue(h) === 33)));
          render();
          if (instant >= 0) { ctx.after(800, () => showdown(instant)); return; }
          startTurn();
        }
        function nextAlive(i) { let k = i; do { k = (k + 1) % n; } while (!alive(k)); return k; }

        function act(a) {
          const h = hands[turn];
          open[turn] = false;
          if (a.type === 'swap') { const t = h[a.h]; h[a.h] = middle[a.m]; middle[a.m] = t; passes = 0; ctx.sound('drop'); }
          if (a.type === 'all') { const t = hands[turn]; hands[turn] = middle; middle = t; passes = 0; ctx.sound('drop'); }
          if (a.type === 'pass') {
            passes++;
            ctx.sound('tap');
            if (passes >= ctx.players.filter((_, i) => alive(i)).length) {
              if (deck.length >= 3) { middle = [deck.pop(), deck.pop(), deck.pop()]; ctx.toast('Alle haben geschoben: neue Mitte'); }
              passes = 0;
            }
          }
          if (a.type === 'knock') { knocker = turn; lastTurns = ctx.players.filter((_, i) => alive(i)).length - 1; ctx.sound('good'); ctx.toast(ctx.players[turn].name + ' klopft!'); }
          else if (knocker >= 0) lastTurns--;
          selMid = selHand = null;
          const v = handValue(hands[turn]);
          if (v === 31 || (hawaii && v === 33)) { busy = true; render(); ctx.after(600, () => showdown(turn)); return; }
          if (knocker >= 0 && lastTurns <= 0 && a.type !== 'knock') { busy = true; render(); ctx.after(600, () => showdown(-1)); return; }
          turn = nextAlive(turn);
          if (knocker >= 0 && turn === knocker) { busy = true; render(); ctx.after(600, () => showdown(-1)); return; }
          startTurn();
        }

        function startTurn() {
          render();
          if (ctx.players[turn].cpu) {
            busy = true;
            ctx.after(900, () => { busy = false; act(cpuChoice()); });
          }
        }

        function cpuChoice() {
          const h = hands[turn];
          const cur = handValue(h);
          let best = { v: cur, a: { type: 'pass' } };
          for (let i = 0; i < 3; i++) for (let m = 0; m < 3; m++) {
            const t = h.slice(); t[i] = middle[m];
            const v = handValue(t);
            if (v > best.v) best = { v, a: { type: 'swap', m, h: i } };
          }
          const all = handValue(middle);
          if (all > best.v) best = { v: all, a: { type: 'all' } };
          if (knocker < 0 && cur >= 26 && best.v - cur < 3) return { type: 'knock' };
          return best.a;
        }

        function showdown(special) {
          if (roundOver) return;
          roundOver = true;
          const vals = hands.map((h) => (h ? handValue(h) : Infinity));
          let losers;
          if (hawaii && special >= 0 && vals[special] === 33) {
            losers = ctx.players.map((_, i) => i).filter((i) => alive(i) && i !== special);
          } else {
            const min = Math.min(...vals.filter((v) => v !== Infinity));
            losers = vals.map((v, i) => (v === min ? i : -1)).filter((i) => i >= 0);
          }
          losers.forEach((i) => { lives[i]--; });
          render(true, losers);
          losers.forEach((i) => ctx.after(500, () => { ctx.fx.shake(ctx.bars[i].inner); ctx.fx.pop(ui[i].box, '−1 ♥', { size: 38, color: '#ff8a9a', ms: 1600 }); }));
          vals.forEach((v, i) => { if (v === 31 || v === 33) ctx.after(400, () => ctx.fx.burst(ui[i].box, { n: 36, kind: 'star', colors: ['#ffe14a', '#fff', ctx.players[i].color], speed: 420, size: 9 })); });
          ctx.sound('bad');
          ctx.toast(losers.map((i) => ctx.players[i].name).join(', ') + ' verliert ein Leben');
          ctx.after(2600, () => {
            const left = ctx.players.map((_, i) => i).filter(alive);
            if (left.length <= 1) {
              ctx.finish({ winners: left, scores: lives.slice(), unit: 'Leben' });
              return;
            }
            turn = nextAlive(turn);
            newRound();
          });
        }

        const render = ctx.fx.cards(paint, () => mid);
        function paint(reveal, losers) {
          const showMid = middle.map((c) => c);
          CardTable.showCards(mid, showMid, { faceUp: true, sel: selMid });
          midInfo.textContent = knocker >= 0 ? ctx.players[knocker].name + ' hat geklopft' : 'Mitte';
          ctx.setActive(roundOver ? null : turn);
          ctx.players.forEach((p, i) => {
            const u = ui[i];
            const mine = !roundOver && !busy && i === turn && !p.cpu;
            const h = hands[i];
            if (h) CardTable.showCards(u.box, h, { faceUp: reveal || open[i], sel: i === turn ? selHand : null });
            else u.box.replaceChildren(el('span.chips', { text: 'ausgeschieden' }));
            [u.bSwapAll, u.bPass].forEach((b) => { b.disabled = !mine; });
            u.bKnock.disabled = !mine || knocker >= 0;
            u.eye.hidden = p.cpu || !h; u.eye.classList.toggle('on', open[i]);
            ctx.setScore(i, Math.max(0, lives[i]) + ' ♥');
            let s = '';
            if (reveal && h) s = fmt(handValue(h)) + (losers && losers.includes(i) ? ' · −1 Leben' : '');
            else if (mine) s = open[i] ? 'Wert: ' + fmt(handValue(h)) : 'Du bist dran. Karten antippen zum Ansehen';
            else if (i === turn && !roundOver) s = p.cpu ? 'denkt nach…' : 'ist dran';
            ctx.setStatus(i, s);
          });
        }

        newRound();
      },
    });
  }

  register('einunddreissig', '31', false, '#3f7bd9');
  register('hawaii-31', 'Hawaii-31', true, '#e0559a');
})();
