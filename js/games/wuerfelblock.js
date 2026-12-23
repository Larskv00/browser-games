/*
 * Würfelblock-Spiele (5 Würfel, 3 Würfe, Wertungsblock). Alle spielen gleichzeitig im eigenen Bereich.
 *  - Würfelblock (Kniffel-Mechanik)
 *  - Würfelblock Turbo (mit Zeitlimit pro Zug)
 *  - Symbolwürfel (Symbole statt Augen, höchstens 2 halten, Zeitbonus)
 */
(function () {
  'use strict';
  const { el } = U;

  const counts = (d) => { const c = [0, 0, 0, 0, 0, 0, 0]; d.forEach((v) => c[v]++); return c; };
  const sum = (d) => d.reduce((a, b) => a + b, 0);
  const maxSame = (d) => Math.max(...counts(d));
  const isFull = (d) => { const c = counts(d).filter((x) => x); return c.length === 2 && c.includes(3); };
  const straight = (d, n) => {
    const s = new Set(d);
    for (let a = 1; a + n - 1 <= 6; a++) { let ok = true; for (let k = 0; k < n; k++) if (!s.has(a + k)) ok = false; if (ok) return true; }
    return false;
  };

  const UPPER_NAMES = ['Einser', 'Zweier', 'Dreier', 'Vierer', 'Fünfer', 'Sechser'];
  const CLASSIC = UPPER_NAMES.map((n, i) => ({ id: 'u' + (i + 1), name: n, upper: true, score: (d) => counts(d)[i + 1] * (i + 1) })).concat([
    { id: 'p3', name: 'Dreierpasch', score: (d) => (maxSame(d) >= 3 ? sum(d) : 0) },
    { id: 'p4', name: 'Viererpasch', score: (d) => (maxSame(d) >= 4 ? sum(d) : 0) },
    { id: 'fh', name: 'Full House', score: (d) => (isFull(d) ? 25 : 0) },
    { id: 'ks', name: 'Kleine Straße', score: (d) => (straight(d, 4) ? 30 : 0) },
    { id: 'gs', name: 'Große Straße', score: (d) => (straight(d, 5) ? 40 : 0) },
    { id: 'f5', name: 'Fünfling', score: (d) => (maxSame(d) === 5 ? 50 : 0) },
    { id: 'ch', name: 'Chance', score: (d) => sum(d) },
  ]);

  const SYMBOLS = ['🍒', '🍋', '🔔', '⭐', '💎', '👑'];
  const SYMBOL_CATS = SYMBOLS.map((s, i) => ({ id: 's' + (i + 1), name: s + ' × ' + (i + 1), upper: true, score: (d) => counts(d)[i + 1] * (i + 1) })).concat([
    { id: 'p3', name: 'Drilling', score: (d) => (maxSame(d) >= 3 ? sum(d) : 0) },
    { id: 'p4', name: 'Vierling', score: (d) => (maxSame(d) >= 4 ? sum(d) : 0) },
    { id: 'fh', name: 'Full House', score: (d) => (isFull(d) ? 25 : 0) },
    { id: 'rb', name: 'Regenbogen', score: (d) => (new Set(d).size === 5 ? 35 : 0) },
    { id: 'f5', name: 'Fünf gleiche', score: (d) => (maxSame(d) === 5 ? 50 : 0) },
    { id: 'ch', name: 'Chance', score: (d) => sum(d) },
  ]);

  function register(cfg) {
    Table.register({
      id: cfg.id, name: cfg.name, category: 'Würfel', accent: cfg.accent,
      minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, layout: 'zones',
      icon: cfg.icon, description: cfg.description, rules: cfg.rules,
      cats: cfg.cats,
      start(ctx) {
        const cats = cfg.cats;
        const turnSec = cfg.turnSeconds || 0;
        const states = ctx.zones.map((z, pi) => {
          const st = {
            pi, dice: [0, 0, 0, 0, 0], held: [false, false, false, false, false], rollsLeft: 3,
            sheet: {}, total: 0, done: false, rolling: false, turnStart: 0, bonusPts: 0,
          };
          const wrap = el('div.wb');
          const left = el('div.wb-left');
          const diceRow = el('div.wb-dice');
          const rollBtn = el('button.wb-roll', { 'data-action': 'roll' });
          const tbar = el('div.wb-tbar', el('div.wb-tfill'));
          const sheet = el('div.wb-sheet');
          left.append(diceRow, rollBtn);
          if (turnSec) left.appendChild(tbar);
          wrap.append(left, sheet);
          z.body.appendChild(wrap);
          Object.assign(st, { wrap, diceRow, rollBtn, sheetEl: sheet, tfill: tbar.firstChild });
          const fit = () => {
            const w = z.body.clientWidth, h = z.body.clientHeight;
            wrap.classList.toggle('tall', h > w * 0.75);
            wrap.style.fontSize = Math.max(10, Math.min(w / 34, h / 18)) + 'px';
          };
          fit();
          st.ro = new ResizeObserver(fit);
          st.ro.observe(z.body);

          ctx.tap(rollBtn, () => doRoll(st));
          ctx.tap(diceRow, (e) => {
            const t = e.target.closest('.die[data-i]');
            if (!t || st.done || st.rollsLeft === 3 || st.rollsLeft === 0 || st.rolling) return;
            const i = +t.dataset.i;
            if (!st.held[i] && cfg.maxHold && st.held.filter(Boolean).length >= cfg.maxHold) { ctx.sound('bad'); return; }
            st.held[i] = !st.held[i];
            ctx.sound('tap');
            render(st);
          });
          ctx.tap(sheet, (e) => {
            const t = e.target.closest('[data-cat]');
            if (!t || st.done || st.rollsLeft === 3 || st.rolling) return;
            const c = cats.find((x) => x.id === t.dataset.cat);
            if (st.sheet[c.id] != null) return;
            score(st, c);
          });
          return st;
        });

        function doRoll(st, auto) {
          if (st.done || st.rollsLeft <= 0 || st.rolling) return;
          if (st.rollsLeft === 3) st.held = st.held.map(() => false);
          st.dice = st.dice.map((v, i) => (st.held[i] ? v : Dice.roll(ctx.rng)));
          st.rollsLeft--;
          st.rolling = true;
          ctx.sound('drop');
          render(st, true);
          ctx.after(auto ? 50 : 420, () => { st.rolling = false; render(st); });
        }

        function score(st, c) {
          let pts = c.score(st.dice);
          if (cfg.timeBonus && pts > 0 && turnSec) {
            const left = Math.max(0, turnSec - (performance.now() - st.turnStart) / 1000);
            st.bonusPts += Math.ceil(left / 4);
          }
          st.sheet[c.id] = pts;
          ctx.sound(pts > 0 ? 'good' : 'bad');
          st.rollsLeft = 3;
          st.held = st.held.map(() => false);
          st.dice = [0, 0, 0, 0, 0];
          st.turnStart = performance.now();
          if (cats.every((x) => st.sheet[x.id] != null)) {
            st.done = true;
            ctx.setStatus(st.pi, 'Fertig!');
          }
          render(st);
          if (states.every((s) => s.done)) ctx.finish({ scores: states.map((s) => s.total), unit: 'Pkt.' });
        }

        function totals(st) {
          const up = cats.filter((c) => c.upper).reduce((a, c) => a + (st.sheet[c.id] || 0), 0);
          const bonus = up >= (cfg.bonusAt || 63) ? 35 : 0;
          const low = cats.filter((c) => !c.upper).reduce((a, c) => a + (st.sheet[c.id] || 0), 0);
          return { up, bonus, low, total: up + bonus + low + st.bonusPts };
        }

        function render(st, rollingNow) {
          st.diceRow.replaceChildren(...st.dice.map((v, i) => {
            const d = Dice.dieEl(v, { held: st.held[i], rolling: rollingNow && !st.held[i], symbols: cfg.symbols, color: ctx.players[st.pi].color + '' });
            d.dataset.i = i;
            return d;
          }));
          st.rollBtn.textContent = st.done ? 'Fertig' : st.rollsLeft === 3 ? 'Würfeln' : st.rollsLeft ? 'Nochmal (' + st.rollsLeft + ')' : 'Wähle ein Feld';
          st.rollBtn.disabled = st.done || st.rollsLeft === 0;
          const t = totals(st);
          st.total = t.total;
          const row = (c) => {
            const used = st.sheet[c.id] != null;
            const can = !used && st.rollsLeft < 3 && !st.done;
            const v = used ? st.sheet[c.id] : can ? c.score(st.dice) : '';
            return el('div.wb-row' + (used ? '.used' : '') + (can ? '.can' : '') + (can && v === 0 ? '.zero' : ''), { 'data-cat': c.id },
              c.upper && !cfg.symbols ? Dice.dieEl(+c.id.slice(1)) : null, el('span', { rich: c.name }), el('b', { text: String(v) }));
          };
          const upCats = cats.filter((c) => c.upper), lowCats = cats.filter((c) => !c.upper);
          st.sheetEl.replaceChildren(
            el('div.wb-col', upCats.map(row), el('div.wb-row.sum', el('span', { text: 'Bonus' }), el('b', { text: t.bonus ? '+35' : t.up + '/' + (cfg.bonusAt || 63) }))),
            el('div.wb-col', lowCats.map(row), cfg.timeBonus ? el('div.wb-row.sum', el('span', { text: 'Zeitbonus' }), el('b', { text: '+' + st.bonusPts })) : null));
          ctx.setScore(st.pi, t.total);
          if (!st.done) ctx.setStatus(st.pi, 'Zug ' + (Object.keys(st.sheet).length + 1) + ' von ' + cats.length);
        }

        states.forEach((s) => { s.turnStart = performance.now(); render(s); });

        if (turnSec) {
          ctx.loop(() => {
            const now = performance.now();
            states.forEach((st) => {
              if (st.done) { st.tfill.style.transform = 'scaleX(0)'; return; }
              const left = Math.max(0, turnSec - (now - st.turnStart) / 1000);
              st.tfill.style.transform = 'scaleX(' + left / turnSec + ')';
              st.tfill.parentNode.classList.toggle('low', left < 6);
              if (left <= 0 && !st.rolling) {
                if (st.rollsLeft === 3) doRoll(st, true);
                // bestes freies Feld automatisch nehmen
                const free = cats.filter((c) => st.sheet[c.id] == null);
                const best = free.reduce((a, c) => (c.score(st.dice) > a.score(st.dice) ? c : a), free[free.length - 1]);
                st.rolling = false;
                score(st, best);
              }
            });
          });
        }
        return { destroy() { states.forEach((s) => s.ro.disconnect()); } };
      },
    });
  }

  const dieIcon = (accent, faces) => '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="16" fill="' + accent + '33"/>' +
    '<rect x="14" y="36" width="34" height="34" rx="7" fill="#fbfaf6" transform="rotate(-12 31 53)"/>' +
    '<rect x="52" y="30" width="34" height="34" rx="7" fill="#fbfaf6" transform="rotate(10 69 47)"/>' + faces + '</svg>';

  register({
    id: 'wuerfelblock', name: 'Würfelblock', accent: '#e8a33d', cats: CLASSIC,
    icon: dieIcon('#e8a33d', '<g fill="#1b2033"><circle cx="24" cy="46" r="3.5"/><circle cx="31" cy="53" r="3.5"/><circle cx="38" cy="60" r="3.5"/><circle cx="61" cy="38" r="3.5"/><circle cx="77" cy="41" r="3.5"/><circle cx="59" cy="54" r="3.5"/><circle cx="75" cy="57" r="3.5"/></g>'),
    description: 'Fünf Würfel, drei Würfe, ein Block mit 13 Feldern. Alle spielen gleichzeitig.',
    rules: [
      'Würfle bis zu dreimal. Tippe Würfel an, um sie zu halten.',
      'Trage das Ergebnis danach in ein freies Feld deines Blocks ein. Graue Zahlen zeigen, was es bringen würde.',
      'Oben zählen die Augen einer Sorte (ab 63 Punkten gibt es 35 Bonus). Unten: Pasch, Full House (25), Straßen (30/40), Fünfling (50), Chance.',
      'Wenn alle 13 Felder voll sind, gewinnt die höchste Summe.',
    ],
  });
  register({
    id: 'wuerfelblock-turbo', name: 'Würfelblock Turbo', accent: '#e85d3d', cats: CLASSIC, turnSeconds: 25,
    icon: dieIcon('#e85d3d', '<g fill="#1b2033"><circle cx="31" cy="53" r="3.5"/><circle cx="69" cy="47" r="3.5"/></g><path d="M80 14l-10 18h8l-6 16 16-22h-8z" fill="#ffd84d"/>'),
    description: 'Würfelblock mit Zeitdruck: 25 Sekunden pro Zug.',
    rules: [
      'Regeln wie beim Würfelblock, aber jeder Zug hat 25 Sekunden.',
      'Ist die Zeit um, wird automatisch das beste freie Feld eingetragen.',
      'Wenn alle 13 Felder voll sind, gewinnt die höchste Summe.',
    ],
  });
  register({
    id: 'symbolwuerfel', name: 'Symbolwürfel', accent: '#c04bd6', cats: SYMBOL_CATS, symbols: SYMBOLS, maxHold: 2, turnSeconds: 20, timeBonus: true, bonusAt: 50,
    icon: dieIcon('#c04bd6', '<text x="31" y="61" font-size="20" text-anchor="middle" transform="rotate(-12 31 53)">🍒</text><text x="69" y="55" font-size="20" text-anchor="middle" transform="rotate(10 69 47)">💎</text>'),
    description: 'Würfel mit Symbolen. Du darfst höchstens zwei halten, schnelle Züge bringen Bonus.',
    rules: [
      'Würfle bis zu dreimal, halte dabei höchstens zwei Würfel.',
      'Symbole zählen 1 (🍒) bis 6 (👑). Oben zählt eine Symbolsorte, unten Drilling, Vierling, Full House, Regenbogen (5 verschiedene, 35) und Fünf gleiche (50).',
      'Jeder Zug hat 20 Sekunden. Wer schnell einträgt, bekommt Zeitbonus. Oben gibt es ab 50 Punkten 35 Bonus.',
    ],
  });
})();
