/* Poker: Texas Hold'em und Omaha (No Limit, mit Zeitlimit pro Zug) sowie Klopf-Poker (beste Hand am Ende, Schwächster verliert ein Leben). */
(function () {
  'use strict';
  const { el } = U;
  const C = Cards;
  const P = Poker;
  const svgBox = (bg, inner) => '<svg viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" rx="16" fill="' + bg + '"/>' + inner + '</svg>';
  const miniCard = (x, y, t, red, rot) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + (rot || 0) + ')"><rect x="-11" y="-15" width="22" height="30" rx="3" fill="#fbfaf6" stroke="#0004"/><text y="5" font-size="13" font-weight="900" text-anchor="middle" fill="' + (red ? '#d4314b' : '#1b2033') + '">' + t + '</text></g>';

  function showHand(box, cards, faceUp, hl) {
    box.replaceChildren(...cards.map((c, i) => {
      const n = C.cardEl(c, faceUp);
      n.dataset.i = i;
      if (hl && hl.has(c)) n.classList.add('win');
      return n;
    }));
  }

  /* ======================================================= Hold'em / Omaha */
  function holdem(cfg) {
    return function start(ctx) {
      const n = ctx.players.length;
      const HOLE = cfg.omaha ? 4 : 2;
      const MAX_HANDS = 15, TURN_SEC = 30;
      const stacks = ctx.players.map(() => 1000);
      let blinds = [10, 20], handNo = 0, dealer = ctx.rng.int(n);
      let deck, hole, board, folded, allin, bet, contrib, cur, minRaise, toAct, acted, street, phase = 'wait', busy = false, turnStart = 0, raiseTo = 0, result = null;
      const eyes = ctx.players.map(() => false);

      // Mitte
      const mid = el('div.pk-mid');
      const boardBox = el('div.pk-board');
      const potBox = el('div.pk-pot');
      const info = el('div.pk-info');
      mid.append(info, boardBox, potBox);
      ctx.center.appendChild(mid);

      const ui = ctx.players.map((p, pi) => {
        const hand = el('div.hand.pk-hand');
        const eye = el('button.bar-btn.pk-eye', { html: Sym.h('auge') });
        const fold = el('button.bar-btn', { text: 'Passen' });
        const call = el('button.bar-btn.go', { text: 'Schieben' });
        const minus = el('button.bar-btn', { text: '−' }), plus = el('button.bar-btn', { text: '+' }), amt = el('b.pk-amt');
        const raise = el('button.bar-btn', { text: 'Setzen' });
        const all = el('button.bar-btn', { text: 'All-in' });
        const pick = el('span.bl-pick', minus, amt, plus);
        const acts = el('div.pk-acts', fold, call, pick, raise, all);
        ctx.bars[pi].controls.append(hand, eye, acts);
        const mine = () => !p.cpu && !busy && phase === 'bet' && toAct === pi;
        ctx.tap(eye, () => { if (!p.cpu) { eyes[pi] = !eyes[pi]; render(); } });
        ctx.tap(fold, () => { if (mine()) act(pi, 'fold'); });
        ctx.tap(call, () => { if (mine()) act(pi, 'call'); });
        ctx.tap(minus, () => { if (mine()) { raiseTo = Math.max(minRaiseTo(pi), raiseTo - blinds[1]); render(); } });
        ctx.tap(plus, () => { if (mine()) { raiseTo = Math.min(bet[pi] + stacks[pi], raiseTo + blinds[1]); render(); } });
        ctx.tap(raise, () => { if (mine()) act(pi, 'raise', raiseTo); });
        ctx.tap(all, () => { if (mine()) act(pi, 'raise', bet[pi] + stacks[pi]); });
        return { hand, eye, fold, call, pick, amt, raise, all };
      });

      const alive = (i) => stacks[i] > 0 || (contrib && contrib[i] > 0 && !folded[i]);
      const inHand = (i) => hole && hole[i] && hole[i].length && !folded[i];
      const actionable = (i) => inHand(i) && !allin[i];
      const nextFrom = (i, test) => { for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (test(j)) return j; } return -1; };
      const potTotal = () => contrib.reduce((a, b) => a + b, 0);
      const minRaiseTo = (i) => Math.min(bet[i] + stacks[i], cur + Math.max(minRaise, blinds[1]));

      function pay(i, amount) {
        const a = Math.min(amount, stacks[i]);
        stacks[i] -= a; bet[i] += a; contrib[i] += a;
        if (stacks[i] === 0) allin[i] = true;
      }
      function newHand() {
        const players = ctx.players.map((_, i) => i).filter((i) => stacks[i] > 0);
        if (players.length <= 1 || handNo >= MAX_HANDS) return endGame();
        handNo++;
        if (handNo > 1 && (handNo - 1) % 4 === 0) { blinds = [Math.round(blinds[0] * 1.5 / 5) * 5, Math.round(blinds[1] * 1.5 / 10) * 10]; ctx.toast('Blinds steigen auf ' + blinds[0] + '/' + blinds[1], 1400); }
        deck = C.deck(ctx.rng);
        hole = ctx.players.map((_, i) => (stacks[i] > 0 ? [] : null));
        board = []; folded = ctx.players.map((_, i) => stacks[i] <= 0); allin = ctx.players.map(() => false);
        bet = ctx.players.map(() => 0); contrib = ctx.players.map(() => 0);
        result = null;
        dealer = nextFrom(dealer, (j) => stacks[j] > 0);
        const heads = players.length === 2;
        const sb = heads ? dealer : nextFrom(dealer, (j) => stacks[j] > 0);
        const bb = nextFrom(sb, (j) => stacks[j] > 0);
        for (let k = 0; k < HOLE; k++) players.forEach((i) => hole[i].push(deck.pop()));
        pay(sb, blinds[0]); pay(bb, blinds[1]);
        cur = blinds[1]; minRaise = blinds[1];
        street = 0; acted = new Set();
        toAct = nextFrom(bb, actionable);
        eyes.fill(false);
        ctx.sound('flap');
        phase = 'bet';
        proceed();
      }
      function streetDone() {
        return ctx.players.every((_, i) => !actionable(i) || (acted.has(i) && bet[i] === cur));
      }
      function proceed() {
        const live = ctx.players.map((_, i) => i).filter(inHand);
        if (live.length === 1) return awardFold(live[0]);
        const act = ctx.players.map((_, i) => i).filter(actionable);
        if (streetDone() || (act.length <= 1 && act.every((i) => bet[i] >= cur))) {
          if (act.length <= 1) return runout();
          return nextStreet();
        }
        if (!actionable(toAct)) toAct = nextFrom(toAct, actionable);
        turnStart = performance.now();
        raiseTo = minRaiseTo(toAct);
        render();
        if (ctx.players[toAct].cpu) cpuAct();
      }
      function act(i, type, amount) {
        if (type === 'fold') { folded[i] = true; ctx.sound('bad'); }
        else if (type === 'call') { pay(i, cur - bet[i]); ctx.sound('tap'); }
        else {
          const target = Math.min(amount, bet[i] + stacks[i]);
          if (target <= cur) { pay(i, cur - bet[i]); }
          else {
            const inc = target - cur;
            pay(i, target - bet[i]);
            if (inc >= minRaise) { minRaise = inc; acted = new Set(); }
            cur = Math.max(cur, bet[i]);
            ctx.sound('drop');
          }
        }
        acted.add(i);
        const label = type === 'fold' ? 'passt' : type === 'call' ? (bet[i] === 0 || (cur === bet[i] && contrib[i] === bet[i] && cur === 0) ? 'schiebt' : allin[i] ? 'All-in' : 'geht mit') : allin[i] ? 'All-in ' + bet[i] : 'erhöht auf ' + bet[i];
        lastAction[i] = label;
        toAct = nextFrom(i, actionable);
        proceed();
      }
      const lastAction = ctx.players.map(() => '');
      function nextStreet() {
        if (street === 3) return showdown();
        street++;
        bet.fill(0); cur = 0; minRaise = blinds[1]; acted = new Set();
        lastAction.fill('');
        deck.pop();
        if (street === 1) board.push(deck.pop(), deck.pop(), deck.pop()); else board.push(deck.pop());
        ctx.sound('flap');
        toAct = nextFrom(dealer, actionable);
        busy = true; render();
        ctx.after(600, () => { busy = false; proceed(); });
      }
      function runout() {
        phase = 'runout'; busy = true; eyes.fill(true);
        render();
        const step = () => {
          if (board.length >= 5) { busy = false; showdown(); return; }
          deck.pop();
          if (board.length === 0) board.push(deck.pop(), deck.pop(), deck.pop()); else board.push(deck.pop());
          ctx.sound('flap'); render();
          ctx.after(900, step);
        };
        ctx.after(700, step);
      }
      const evalHand = (i) => (cfg.omaha ? P.bestOmaha(hole[i], board) : P.best(hole[i].concat(board)));
      function showdown() {
        phase = 'show';
        const live = ctx.players.map((_, i) => i).filter(inHand);
        const ev = {};
        live.forEach((i) => { ev[i] = evalHand(i); });
        const pots = P.pots(contrib, ctx.players.map((_, i) => inHand(i)));
        const won = ctx.players.map(() => 0);
        pots.forEach((pt) => {
          const best = Math.max(...pt.who.map((i) => ev[i].score));
          const ws = pt.who.filter((i) => ev[i].score === best);
          const share = Math.floor(pt.amount / ws.length);
          ws.forEach((w) => { won[w] += share; });
          won[ws[0]] += pt.amount - share * ws.length;
        });
        won.forEach((w, i) => { stacks[i] += w; });
        const winners = won.map((w, i) => (w > 0 ? i : -1)).filter((i) => i >= 0);
        result = { ev, won, winners };
        ctx.sound('win');
        ctx.toast(winners.map((w) => ctx.players[w].name + ' +' + won[w] + ' (' + ev[w].name + ')').join(', '), 2600);
        render();
        busy = true;
        ctx.after(4200, () => { busy = false; newHand(); });
      }
      function awardFold(w) {
        phase = 'show';
        const total = potTotal();
        stacks[w] += total;
        result = { won: ctx.players.map((_, i) => (i === w ? total : 0)), winners: [w] };
        ctx.toast(ctx.players[w].name + ' gewinnt ' + total, 1500);
        ctx.sound('good');
        render();
        busy = true;
        ctx.after(2000, () => { busy = false; newHand(); });
      }
      function endGame() {
        phase = 'over'; render(); ctx.setActive(null);
        const best = Math.max(...stacks);
        ctx.finish({ scores: stacks.slice(), winners: stacks.map((v, i) => (v === best ? i : -1)).filter((i) => i >= 0), unit: 'Chips', note: handNo >= MAX_HANDS ? 'Nach ' + MAX_HANDS + ' Händen' : '' });
      }

      // Zeitlimit
      ctx.every(250, () => {
        if (phase !== 'bet' || busy || toAct < 0 || ctx.players[toAct].cpu) return;
        const left = TURN_SEC - (performance.now() - turnStart) / 1000;
        ctx.setStatus(toAct, 'Du bist dran · ' + Math.max(0, Math.ceil(left)) + ' s');
        if (left <= 0) act(toAct, cur > bet[toAct] ? 'fold' : 'call');
      });

      function cpuAct() {
        busy = true;
        const i = toAct;
        ctx.after(700 + ctx.rng.int(500), () => {
          busy = false;
          if (phase !== 'bet' || toAct !== i) return;
          const opp = ctx.players.filter((_, j) => j !== i && inHand(j)).length;
          const eq = P.equity(hole[i], board, Math.min(3, opp), ctx.rng, cfg.omaha ? 60 : 150, cfg.omaha);
          const toCall = cur - bet[i];
          const pot = potTotal();
          const odds = toCall / (pot + toCall || 1);
          const strong = eq > (opp > 1 ? 0.5 : 0.68);
          if ((strong && ctx.rng() < 0.75) || (eq > 0.4 && toCall === 0 && ctx.rng() < 0.12)) {
            const size = Math.max(minRaiseTo(i), cur + Math.round(pot * (0.5 + ctx.rng() * 0.5) / blinds[1]) * blinds[1]);
            act(i, 'raise', eq > 0.85 && ctx.rng() < 0.3 ? bet[i] + stacks[i] : size);
          } else if (toCall === 0) act(i, 'call');
          else if (eq >= odds + 0.04 || (toCall <= blinds[1] && eq > 0.25)) act(i, 'call');
          else act(i, 'fold');
        });
      }

      function render() {
        // Mitte
        boardBox.replaceChildren(...Array.from({ length: 5 }, (_, k) => {
          const c = board && board[k];
          if (!c) return el('div.card.slot');
          const node = C.cardEl(c, true);
          if (result && result.ev && result.winners.some((w) => result.ev[w].cards.includes(c))) node.classList.add('win');
          return node;
        }));
        potBox.textContent = contrib ? 'Pot ' + potTotal() : '';
        info.textContent = 'Hand ' + handNo + ' von ' + MAX_HANDS + ' · Blinds ' + blinds[0] + '/' + blinds[1];
        ctx.setActive(phase === 'bet' ? toAct : null);
        ctx.players.forEach((p, pi) => {
          const u = ui[pi];
          const h = hole && hole[pi] ? hole[pi] : [];
          const reveal = (phase === 'show' && inHand(pi) && result && result.ev) || (phase === 'runout' && inHand(pi));
          const showOwn = !p.cpu && eyes[pi];
          showHand(u.hand, h, reveal || showOwn, result && result.ev && result.ev[pi] && result.winners.includes(pi) ? new Set(result.ev[pi].cards) : null);
          u.hand.classList.toggle('folded', !!(folded && folded[pi] && h.length));
          u.eye.hidden = p.cpu || !h.length || folded[pi];
          u.eye.classList.toggle('on', eyes[pi]);
          const my = phase === 'bet' && toAct === pi && !p.cpu && !busy;
          [u.fold, u.call, u.pick, u.raise, u.all].forEach((b) => { b.hidden = !my; });
          if (my) {
            const toCall = cur - bet[pi];
            u.call.textContent = toCall === 0 ? 'Schieben' : toCall >= stacks[pi] ? 'All-in ' + (bet[pi] + stacks[pi]) : 'Mitgehen ' + toCall;
            u.fold.hidden = toCall === 0;
            const canRaise = stacks[pi] > toCall;
            u.pick.hidden = u.raise.hidden = !canRaise || raiseTo >= bet[pi] + stacks[pi];
            u.amt.textContent = raiseTo;
            u.raise.textContent = (cur === 0 ? 'Setzen ' : 'Erhöhen auf ') + raiseTo;
            u.all.hidden = !canRaise;
          }
          ctx.setScore(pi, stacks[pi] + ' 💰');
          let msg = '';
          if (stacks[pi] <= 0 && !(contrib && contrib[pi] > 0)) msg = 'pleite';
          else if (phase === 'show' && result && result.won[pi]) msg = 'gewinnt ' + result.won[pi] + (result.ev && result.ev[pi] ? ' · ' + result.ev[pi].name : '');
          else if (phase === 'show' && result && result.ev && result.ev[pi]) msg = result.ev[pi].name;
          else if (folded && folded[pi] && h.length) msg = 'ausgestiegen';
          else if (phase === 'bet' && toAct === pi) msg = p.cpu ? 'überlegt…' : 'Du bist dran';
          else if (bet && bet[pi]) msg = (lastAction[pi] || 'Einsatz') + ' · ' + bet[pi];
          else msg = lastAction[pi];
          if (pi === dealer && phase !== 'over') msg = 'Ⓓ ' + msg;
          ctx.setStatus(pi, msg);
        });
      }
      newHand();
    };
  }

  Table.register({
    id: 'holdem', name: "Texas Hold'em", category: 'Karten', accent: '#1f8a5b',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 4, cpu: true, layout: 'board',
    icon: svgBox('#145c3c', miniCard(34, 52, 'A', false, -12) + miniCard(52, 50, 'A', true, 8) + '<circle cx="74" cy="74" r="10" fill="#ffc83d" stroke="#b98400" stroke-width="3"/><circle cx="70" cy="28" r="8" fill="#ff4f6d" stroke="#fff" stroke-width="2" stroke-dasharray="3 2"/>'),
    description: 'No-Limit-Poker mit zwei eigenen Karten und fünf Gemeinschaftskarten. 30 Sekunden pro Zug.',
    rules: [
      'Jeder bekommt 2 verdeckte Karten. Tippe 👁, um sie zu sehen oder wieder zu verdecken.',
      'In vier Setzrunden (vor dem Flop, Flop, Turn, River) kannst du passen, schieben, mitgehen, setzen oder erhöhen. Es gibt kein Limit, All-in ist jederzeit möglich.',
      'Die beste Fünf-Karten-Hand aus deinen 2 Karten und den 5 offenen Karten gewinnt den Pot. Nebentöpfe werden automatisch verteilt.',
      'Du hast 30 Sekunden pro Zug, danach wird geschoben oder gepasst. Die Blinds steigen alle 4 Hände. Nach 15 Händen gewinnt, wer die meisten Chips hat.',
    ],
    start: holdem({ omaha: false }),
  });
  Table.register({
    id: 'omaha', name: 'Omaha', category: 'Karten', accent: '#2a7bb5',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 4, cpu: true, layout: 'board',
    icon: svgBox('#1b4f78', miniCard(26, 52, 'K', false, -16) + miniCard(40, 48, 'Q', true, -5) + miniCard(54, 48, 'J', false, 5) + miniCard(68, 52, '10', true, 16)),
    description: 'Poker mit 4 eigenen Karten. Du musst genau 2 davon und 3 vom Tisch nutzen.',
    rules: [
      'Wie Texas Hold\'em, aber jeder bekommt 4 verdeckte Karten (👁 zum Ansehen).',
      'Deine Hand besteht immer aus genau 2 deiner Karten und genau 3 der 5 Gemeinschaftskarten.',
      'No Limit, 30 Sekunden pro Zug, Blinds steigen alle 4 Hände. Nach 15 Händen gewinnt, wer die meisten Chips hat.',
    ],
    start: holdem({ omaha: true }),
  });

  /* ======================================================= Klopf-Poker */
  Table.register({
    id: 'klopfpoker', name: 'Klopf-Poker', category: 'Karten', accent: '#b5562a',
    minPlayers: 2, maxPlayers: 4, defaultPlayers: 3, cpu: true, layout: 'board',
    icon: svgBox('#5a2a14', miniCard(30, 54, '9', true, -14) + miniCard(46, 50, '9', false, -4) + miniCard(62, 50, '9', true, 6) + '<text x="74" y="34" font-size="22" text-anchor="middle">✊</text>'),
    description: 'Tausche Karten, bis du eine starke Pokerhand hast, und klopfe. Die schwächste Hand verliert ein Leben.',
    rules: [
      'Jeder hat 5 Karten. Wer dran ist, sieht seine Karten offen (sonst 👁 zum Ansehen).',
      'Nimm die oberste Karte vom Stapel oder vom Ablagestapel und lege dann eine Karte aus deiner Hand ab.',
      'Statt zu ziehen kannst du klopfen. Dann sind alle anderen noch einmal dran, danach werden die Pokerhände verglichen.',
      'Die schwächste Hand verliert ein Leben (hat der Klopfer die schwächste, verliert er zwei). Wer keine Leben mehr hat, scheidet aus. Der Letzte gewinnt.',
    ],
    start(ctx) {
      const n = ctx.players.length;
      const lives = ctx.players.map(() => 3);
      let deck, discard, hands, turn = ctx.rng.int(n), phase = 'draw', knocker = -1, lastTurns = 0, busy = false, round = 0, turnsInRound = 0, result = null;
      const eyes = ctx.players.map(() => false);
      const alive = (i) => lives[i] > 0;

      const mid = el('div.kp-mid');
      const stock = el('div.kp-stack', { 'data-src': 'deck' });
      const pile = el('div.kp-stack', { 'data-src': 'discard' });
      const label = el('div.pk-info');
      mid.append(label, el('div.kp-row', stock, pile));
      ctx.center.appendChild(mid);
      ctx.tap(mid, (e) => {
        const t = e.target.closest('[data-src]');
        if (!t || busy || phase !== 'draw' || ctx.players[turn].cpu) return;
        draw(t.dataset.src);
      });
      const ui = ctx.players.map((p, pi) => {
        const hand = el('div.hand.pk-hand');
        const eye = el('button.bar-btn.pk-eye', { html: Sym.h('auge') });
        const knock = el('button.bar-btn.go', { rich: 'Klopfen ✊' });
        ctx.bars[pi].controls.append(hand, eye, knock);
        ctx.tap(eye, () => { if (!p.cpu) { eyes[pi] = !eyes[pi]; render(); } });
        ctx.tap(knock, () => { if (!p.cpu && !busy && turn === pi && phase === 'draw' && canKnock()) doKnock(); });
        ctx.tap(hand, (e) => {
          const c = e.target.closest('.card');
          if (!c || p.cpu || busy || turn !== pi || phase !== 'discard') return;
          doDiscard(+c.dataset.i);
        });
        return { hand, eye, knock };
      });
      const canKnock = () => knocker < 0 && turnsInRound >= n;

      function newRound() {
        const al = ctx.players.map((_, i) => i).filter(alive);
        if (al.length <= 1) { ctx.setActive(null); ctx.finish({ winners: al, scores: lives.slice(), unit: 'Leben' }); return; }
        round++;
        deck = C.deck(ctx.rng);
        hands = ctx.players.map((_, i) => (alive(i) ? [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()] : []));
        discard = [deck.pop()];
        knocker = -1; lastTurns = 0; turnsInRound = 0; result = null; phase = 'draw';
        if (!alive(turn)) turn = next(turn);
        eyes.fill(false);
        ctx.sound('flap');
        render();
        if (ctx.players[turn].cpu) cpuTurn();
      }
      const next = (i) => { for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (alive(j)) return j; } return i; };
      function draw(src) {
        if (src === 'deck') { if (!deck.length) { const top = discard.pop(); deck = ctx.rng.shuffle(discard); discard = [top]; } hands[turn].push(deck.pop()); }
        else hands[turn].push(discard.pop());
        ctx.sound('tap');
        phase = 'discard';
        render();
      }
      function doDiscard(i) {
        const c = hands[turn].splice(i, 1)[0];
        discard.push(c);
        ctx.sound('drop');
        endTurn();
      }
      function doKnock() {
        knocker = turn;
        ctx.toast(ctx.players[turn].name + ' klopft!', 1300);
        ctx.sound('boom');
        endTurn();
      }
      function endTurn() {
        turnsInRound++;
        if (knocker >= 0) {
          if (turn !== knocker) lastTurns++;
          const others = ctx.players.filter((_, i) => i !== knocker && alive(i)).length;
          if (lastTurns >= others) return showdown();
        }
        turn = next(turn);
        phase = 'draw';
        render();
        if (ctx.players[turn].cpu) cpuTurn();
      }
      function showdown() {
        phase = 'show';
        const al = ctx.players.map((_, i) => i).filter(alive);
        const ev = {};
        al.forEach((i) => { ev[i] = P.best(hands[i]); });
        const worst = Math.min(...al.map((i) => ev[i].score));
        const losers = al.filter((i) => ev[i].score === worst);
        losers.forEach((i) => { lives[i] = Math.max(0, lives[i] - (i === knocker ? 2 : 1)); });
        result = { ev, losers };
        ctx.sound('bad');
        ctx.toast(losers.map((i) => ctx.players[i].name).join(', ') + ' verliert' + (losers.some((i) => i === knocker) ? ' (Klopfer: 2 Leben)' : ' ein Leben'), 2200);
        render();
        busy = true;
        ctx.after(3800, () => { busy = false; turn = next(knocker); newRound(); });
      }
      function cpuTurn() {
        busy = true;
        ctx.after(800, () => {
          const h = hands[turn];
          const now = P.best(h).score;
          const cat = P.category(now);
          if (canKnock() && (cat >= 2 || (cat >= 1 && turnsInRound > n * 3) || (turnsInRound > n * 5))) { busy = false; doKnock(); return; }
          // Ablagekarte nehmen, wenn sie hilft
          const top = discard[discard.length - 1];
          const bestWith = (cards) => Math.max(...cards.map((_, k) => P.best(cards.filter((__, j) => j !== k)).score));
          const src = top && bestWith(h.concat([top])) > now ? 'discard' : 'deck';
          draw(src);
          ctx.after(650, () => {
            const hh = hands[turn];
            let bi = 0, bv = -1;
            hh.forEach((_, k) => { const v = P.best(hh.filter((__, j) => j !== k)).score + (hh[k].r === 1 ? 0 : 0); if (v > bv || (v === bv && P.val(hh[k]) < P.val(hh[bi]))) { bv = v; bi = k; } });
            busy = false;
            doDiscard(bi);
          });
        });
      }
      function render() {
        stock.replaceChildren(deck.length ? C.cardEl(deck[deck.length - 1], false) : C.slotEl(''));
        pile.replaceChildren(discard.length ? C.cardEl(discard[discard.length - 1], true) : C.slotEl(''));
        const human = !ctx.players[turn].cpu && phase === 'draw' && !busy;
        stock.classList.toggle('pick', human); pile.classList.toggle('pick', human && discard.length > 0);
        label.textContent = 'Runde ' + round + (knocker >= 0 ? ' · ' + ctx.players[knocker].name + ' hat geklopft' : '');
        ctx.setActive(phase === 'show' ? null : turn);
        ctx.players.forEach((p, pi) => {
          const u = ui[pi];
          const h = hands[pi] || [];
          const open = phase === 'show' || (!p.cpu && (eyes[pi] || (turn === pi && phase !== 'show')));
          showHand(u.hand, h, open, result && result.ev[pi] ? new Set(result.ev[pi].cards) : null);
          u.hand.classList.toggle('discarding', turn === pi && phase === 'discard' && !p.cpu);
          u.eye.hidden = p.cpu || !h.length;
          u.knock.hidden = !(turn === pi && !p.cpu && phase === 'draw' && canKnock());
          ctx.setScore(pi, '♥'.repeat(lives[pi]) || '✕');
          let msg = '';
          if (!alive(pi)) msg = 'ausgeschieden';
          else if (phase === 'show' && result) msg = result.ev[pi].name + (result.losers.includes(pi) ? ' · verliert' : '');
          else if (turn === pi) msg = p.cpu ? 'ist dran…' : phase === 'draw' ? 'Karte ziehen oder klopfen' : 'Karte ablegen';
          else if (pi === knocker) msg = 'hat geklopft';
          ctx.setStatus(pi, msg);
        });
      }
      newRound();
    },
  });
})();
