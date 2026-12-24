/*
 * Karten-Baustein: Deck, Kartengrafik (Bilder aus js/art/faces.js, der Text bleibt für Vorleser und Tests im Dokument) und ein Rahmen für
 * Patiencen, bei denen alle gleichzeitig im eigenen Bereich dasselbe Blatt spielen.
 */
(function () {
  'use strict';
  const { el } = U;
  const SUITS = ['♠', '♥', '♦', '♣'];
  const LABEL = [null, 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'D', 'K'];

  let nextId = 1;
  /** Neues gemischtes Deck. opts: { decks: 1, ranks: [1..13] } */
  function deck(rng, opts) {
    const o = opts || {};
    const ranks = o.ranks || [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
    const cards = [];
    for (let d = 0; d < (o.decks || 1); d++) for (let s = 0; s < 4; s++) for (const r of ranks) cards.push({ r, s, id: nextId++, up: false });
    return rng.shuffle(cards);
  }
  const red = (c) => c.s === 1 || c.s === 2;
  const label = (c) => LABEL[c.r];
  const name = (c) => SUITS[c.s] + LABEL[c.r];

  /** Erzeugt ein Karten-Element. faceUp überschreibt card.up. */
  function cardEl(card, faceUp) {
    const up = faceUp == null ? card.up : faceUp;
    if (!up) return el('div.card.back', { 'data-id': card.id });
    return el('div.card.up' + (red(card) ? '.red' : ''), { 'data-id': card.id, style: { backgroundImage: Faces.url(card.r, card.s) } },
      el('span.ci', el('b', { text: LABEL[card.r] }), el('i', { text: SUITS[card.s] })),
      el('span.cc', { text: card.r > 10 ? LABEL[card.r] : SUITS[card.s] }),
      el('span.ci.br', el('b', { text: LABEL[card.r] }), el('i', { text: SUITS[card.s] })));
  }

  /** Leerer Platz (Ablage, leere Spalte). */
  function slotEl(text) { return el('div.card.slot', { text: text || '' }); }

  /** Positioniert ein Element absolut (Einheiten in px). */
  function place(node, x, y, cw, z) {
    node.style.left = x + 'px';
    node.style.top = y + 'px';
    node.style.width = cw + 'px';
    node.style.height = (cw * 1.4) + 'px';
    node.style.fontSize = (cw * 0.26) + 'px';
    if (z != null) node.style.zIndex = z;
    return node;
  }

  /**
   * Patience-Rahmen: registriert ein Spiel, bei dem alle gleichzeitig mit demselben Blatt spielen.
   * def.setup(st) bekommt pro Spieler: st.body, st.rng (gleiches Blatt für alle), st.add(punkte),
   * st.done(text) (Spieler fertig), st.tap(node, fn), st.rerender(); muss { render(w, h) } liefern.
   */
  function registerSolo(def) {
    Table.register(Object.assign({
      category: 'Karten', minPlayers: 1, maxPlayers: 4, defaultPlayers: 1, layout: 'zones',
    }, def, {
      start(ctx) {
        const seconds = def.seconds || 300;
        const states = ctx.zones.map((z, pi) => {
          const board = el('div.solo-board');
          z.body.appendChild(board);
          const st = {
            pi, ctx, body: board, zone: z, score: 0, finished: false,
            rng: U.rng(ctx.seed),
            add(n) { st.score = Math.max(0, st.score + n); ctx.setScore(pi, st.score); },
            done(text) {
              if (st.finished) return;
              st.finished = true;
              ctx.setStatus(pi, text || 'Fertig');
              doneBtn.remove();
              z.root.classList.add('finished');
              checkEnd();
            },
            tap(node, fn) { ctx.tap(node, (e) => { if (!st.finished) fn(e); }); },
            // Neu zeichnen mit gleitenden Karten; o.gone lässt entfernte Karten abheben.
            paint(nodes, o) { const go = () => board.replaceChildren(...nodes); if (window.Fx) Fx.flip(board, go, o); else go(); },
            rerender() { const w = board.clientWidth, h = board.clientHeight; if (w && h) st.game.render(w, h); },
          };
          const doneBtn = el('button.zone-btn', { text: def.doneLabel || 'Fertig', 'data-action': 'done' });
          ctx.tap(doneBtn, () => st.done('Fertig'));
          z.head.insertBefore(doneBtn, z.scoreEl);
          st.game = def.setup(st);
          const ro = new ResizeObserver(() => st.rerender());
          ro.observe(board);
          st.ro = ro;
          ctx.setScore(pi, 0);
          return st;
        });

        let timer = null;
        function checkEnd() {
          if (states.every((s) => s.finished)) end();
        }
        function end() {
          const left = timer ? Math.round(timer.left()) : 0;
          ctx.finish({ scores: states.map((s) => s.score), unit: 'Pkt.', note: def.endNote ? def.endNote(left) : null });
        }
        timer = ctx.timerBar(seconds, () => {
          states.forEach((s) => { if (!s.finished) { s.finished = true; ctx.setStatus(s.pi, 'Zeit um'); } });
          end();
        });
        ctx.timeLeft = () => timer.left();
        return { states, destroy() { states.forEach((s) => s.ro.disconnect()); } };
      },
    }));
  }

  window.Cards = { SUITS, LABEL, deck, red, label, name, cardEl, slotEl, place, registerSolo };
  // Der Rahmen ist nicht kartenspezifisch: auch Puzzles nutzen ihn.
  Table.registerSolo = registerSolo;
})();
