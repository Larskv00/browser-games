/* Wissen und Suchen: Quiz (3 Stufen, ab Stufe 2 Kategorien wählen), Fehlersuche (5 Unterschiede), Professor Eule (Einmaleins). */
(function () {
  'use strict';
  const { el } = U;
  const { s } = Brett;
  const svgBox = (bg, inner) => '<svg viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" rx="16" fill="' + bg + '"/>' + inner + '</svg>';

  /* ======================================================= Quiz */
  Table.register({
    id: 'quiz', name: 'Quiz', category: 'Wissen', accent: '#e0496b',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, cpu: true, layout: 'zones',
    icon: svgBox('#5a1730', '<text x="50" y="62" font-size="46" font-weight="900" text-anchor="middle" fill="#ffd84d">?</text><rect x="14" y="70" width="32" height="12" rx="6" fill="#35d07f"/><rect x="54" y="70" width="32" height="12" rx="6" fill="#ff4f6d"/>'),
    description: '18 Fragen in 3 Stufen. Ab Stufe 2 wählt der Letzte die Kategorie, Stufe 3 zählt doppelt.',
    rules: [
      'Alle sehen dieselbe Frage im eigenen Bereich und tippen eine der vier Antworten an. Wer schneller richtig antwortet, bekommt mehr Punkte.',
      'Eine falsche Antwort kostet 25 Punkte. Wartest du ab, verschwinden nach 7 und nach 11 Sekunden falsche Antworten.',
      'Stufe 1: 6 leichte Fragen aus allen Bereichen.',
      'Stufe 2 und 3: Vor jeder Frage wählt der Spieler mit den wenigsten Punkten eine von drei Kategorien. Stufe 3 ist schwer und zählt doppelt.',
      'Für jede Frage gibt es 15 Sekunden. Nach 18 Fragen gewinnt, wer die meisten Punkte hat.',
    ],
    start(ctx) {
      const n = ctx.players.length;
      const DB = window.QUIZ_FRAGEN;
      const cats = Object.keys(DB);
      const pool = {};
      cats.forEach((c) => [1, 2, 3].forEach((lv) => { pool[c + lv] = ctx.rng.shuffle(DB[c][lv].slice()); }));
      const scores = ctx.players.map(() => 0);
      const SEC = 15, PER = 6;
      let gone = []; // schon verschwundene falsche Antworten
      let qi = -1, stage = 1, q = null, answers = [], picks = [], times = [], phase = 'idle', tStart = 0, chooser = -1, offer = [];

      const ui = ctx.zones.map((z, pi) => {
        const head = el('div.qz-head');
        const question = el('div.qz-q');
        const grid = el('div.qz-answers');
        const btns = [0, 1, 2, 3].map((k) => { const b = el('button.qz-a', { 'data-k': k, 'data-l': 'ABCD'[k] }); grid.appendChild(b); return b; });
        const wrap = el('div.qz', head, question, grid);
        z.body.appendChild(wrap);
        ctx.tap(grid, (e) => {
          const b = e.target.closest('[data-k]');
          if (!b || ctx.players[pi].cpu) return;
          if (phase === 'choose' && chooser === pi) { choose(offer[+b.dataset.k]); return; }
          if (phase === 'ask' && picks[pi] == null && !gone.includes(+b.dataset.k)) pick(pi, +b.dataset.k);
        });
        return { head, question, btns };
      });

      function nextQuestion() {
        qi++;
        if (qi >= PER * 3) {
          phase = 'over';
          const best = Math.max(...scores);
          ctx.finish({ scores: scores.slice(), winners: scores.map((v, i) => (v === best ? i : -1)).filter((i) => i >= 0), unit: 'Punkte' });
          return;
        }
        stage = 1 + Math.floor(qi / PER);
        if (qi % PER === 0) ctx.toast('Stufe ' + stage + (stage === 1 ? ': gemischte Fragen' : stage === 2 ? ': Kategorien wählen' : ': schwer, doppelte Punkte'), 1600);
        if (stage === 1) { const avail = cats.filter((c) => pool[c + 1].length); ask(avail[ctx.rng.int(avail.length)]); return; }
        // Kategorie wählen: wer am wenigsten Punkte hat
        const low = Math.min(...scores);
        const cands = scores.map((v, i) => (v === low ? i : -1)).filter((i) => i >= 0);
        chooser = cands[qi % cands.length];
        offer = ctx.rng.shuffle(cats.filter((c) => pool[c + stage].length)).slice(0, 3);
        phase = 'choose';
        render();
        if (ctx.players[chooser].cpu) ctx.after(1300, () => choose(offer[ctx.rng.int(offer.length)]));
      }
      function choose(cat) {
        if (phase !== 'choose' || !cat) return;
        ctx.sound('tap');
        ask(cat);
      }
      function ask(cat) {
        const raw = pool[cat + stage].pop();
        q = { cat, text: raw[0], right: raw[1] };
        answers = ctx.rng.shuffle(raw.slice(1));
        picks = ctx.players.map(() => null);
        times = ctx.players.map(() => 0);
        phase = 'ask'; gone = [];
        tStart = performance.now();
        ctx.sound('flap');
        render();
        ctx.players.forEach((p, pi) => {
          if (!p.cpu) return;
          const acc = [0, 0.85, 0.7, 0.55][stage];
          ctx.after(2500 + ctx.rng.int(7000), () => {
            if (phase !== 'ask' || picks[pi] != null) return;
            const right = answers.indexOf(q.right);
            pick(pi, ctx.rng() < acc ? right : [0, 1, 2, 3].filter((k) => k !== right)[ctx.rng.int(3)]);
          });
        });
      }
      function pick(pi, k) {
        picks[pi] = k;
        times[pi] = (performance.now() - tStart) / 1000;
        ctx.sound('tap');
        render();
        if (picks.every((x) => x != null)) reveal();
      }
      function reveal() {
        if (phase !== 'ask') return;
        phase = 'reveal';
        const right = answers.indexOf(q.right);
        picks.forEach((k, pi) => {
          const b = ui[pi].btns[right], rot = ctx.seatRot(pi);
          if (k === right) {
            const p = Math.round((20 + 80 * Math.max(0, SEC - times[pi]) / SEC) * (stage === 3 ? 2 : 1));
            scores[pi] += p;
            ctx.after(60, () => { ctx.fx.burst(b, { n: 24, kind: 'star', colors: ['#7dff8a', '#ffe14a', '#fff'], speed: 320, size: 8 }); ctx.fx.pop(b, '+' + p, { rot, size: 36, color: '#b8ff9a', ms: 1400 }); });
          } else if (k != null) {
            scores[pi] = Math.max(0, scores[pi] - 25 * (stage === 3 ? 2 : 1));
            ctx.after(60, () => { ctx.fx.shake(ui[pi].btns[k]); ctx.fx.pop(ui[pi].btns[k], '−' + 25 * (stage === 3 ? 2 : 1), { rot, size: 30, color: '#ff9a9a', ms: 1300 }); });
          }
        });
        ctx.sound(picks.some((k) => k === right) ? 'good' : 'bad');
        render();
        ctx.after(2600, nextQuestion);
      }
      ctx.every(200, () => {
        if (phase !== 'ask') return;
        const left = SEC - (performance.now() - tStart) / 1000;
        ui.forEach((u) => { const t = u.head.querySelector('.qz-time'); if (t) t.textContent = Math.max(0, Math.ceil(left)) + ' s'; });
        if (gone.length < (left <= 4 ? 2 : left <= 8 ? 1 : 0)) {
          const right = answers.indexOf(q.right), wrong = [0, 1, 2, 3].filter((k) => k !== right && !gone.includes(k));
          gone.push(wrong.find((k) => !picks.includes(k)) ?? wrong[0]);
          ctx.sound('flap'); render();
        }
        if (left <= 0) reveal();
      });

      function render() {
        const right = q ? answers.indexOf(q.right) : -1;
        ctx.players.forEach((p, pi) => {
          const u = ui[pi];
          if (phase === 'choose') {
            const mine = chooser === pi;
            u.head.replaceChildren(el('span', { text: 'Stufe ' + stage + ' · Frage ' + (qi + 1) + '/18' }));
            u.question.textContent = mine ? (p.cpu ? 'wählt…' : 'Wähle eine Kategorie') : ctx.players[chooser].name + ' wählt eine Kategorie…';
            u.btns.forEach((b, k) => { b.hidden = !mine || k >= offer.length; b.textContent = offer[k] || ''; b.className = 'qz-a cat'; });
          } else if (q) {
            u.head.replaceChildren(el('span', { text: 'Stufe ' + stage + ' · ' + q.cat }), el('span.qz-time', { text: '' }), el('span', { text: (qi + 1) + '/18' }));
            u.question.textContent = q.text;
            u.btns.forEach((b, k) => {
              b.hidden = false;
              b.textContent = answers[k];
              let cls = 'qz-a';
              if (picks[pi] === k) cls += ' picked';
              else if (gone.includes(k)) cls += ' gone';
              if (phase === 'reveal') { if (k === right) cls += ' right'; else if (picks[pi] === k) cls += ' wrong'; }
              b.className = cls;
            });
          }
          ctx.setScore(pi, scores[pi]);
          ctx.setStatus(pi, phase === 'ask' ? (picks[pi] != null ? '✓ geantwortet' : p.cpu ? 'überlegt…' : '') : phase === 'reveal' ? (picks[pi] === right ? 'Richtig!' : picks[pi] == null ? 'Zu spät' : 'Falsch') : '');
        });
      }
      nextQuestion();
    },
  });

  /* ======================================================= Fehlersuche */
  // Orte mit Malgrund und den gezeichneten Figuren, die dort vorkommen
  const THEMES = [
    { name: 'Garten', sky: ['#5fc0ff', '#e2f6ff'], back: 'grasslight', front: 'grass', items: ['baum', 'sonnenblume', 'blume', 'hibiskus', 'schmetterling', 'pilz', 'haus', 'katze', 'apfel', 'klee', 'skarabaeus', 'hase', 'hund', 'erdbeere', 'ente', 'schaf', 'spinne', 'kuerbis'] },
    { name: 'Strand', sky: ['#38b6f5', '#fff0c0'], back: 'lagoon', front: 'sand', items: ['krabbe', 'muschel', 'seestern', 'fisch', 'schiff', 'schildkroete', 'melone', 'krake', 'ananas', 'kokos', 'anker', 'ente', 'truhe', 'pinguin', 'ballon', 'melone'] },
    { name: 'Weltraum', sky: ['#0b0830', '#33206e'], back: 'nebula', front: 'rockblack', items: ['rakete', 'mond', 'stern', 'komet', 'satellit', 'welt', 'robo', 'antenne', 'fernrohr', 'atom', 'blitz', 'flugzeug', 'batterie', 'bombe'] },
    { name: 'Küche', sky: ['#ffe2b8', '#fff8ea'], back: 'check', front: 'grain', items: ['karotte', 'kaese', 'brot', 'tomate', 'cupcake', 'zitrone', 'brokkoli', 'keks', 'paprika', 'traube', 'brezel', 'erdbeere', 'aubergine', 'mais', 'croissant', 'flasche', 'donut', 'birne'] },
    { name: 'Unterwasser', sky: ['#28a8dc', '#07304f'], back: 'sea', front: 'sand', items: ['fisch', 'krake', 'krabbe', 'muschel', 'seestern', 'schildkroete', 'anker', 'truhe', 'diamant', 'flasche', 'schluessel', 'schwert', 'krone', 'vase', 'amulett'] },
  ].map((t) => ({ ...t, items: [...new Set(t.items)].filter((n) => Sym.has(n)) }));
  function makeScene(rng) {
    const th = THEMES[rng.int(THEMES.length)];
    const objs = [];
    const cols = 6, rows = 3;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      objs.push({ x: 8 + c * 16.8 + (rng() - 0.5) * 7, y: 14 + r * 21 + (rng() - 0.5) * 8, size: 8 + rng() * 6, e: th.items[rng.int(th.items.length)], flip: false, hue: 0 });
    }
    const b = objs.map((o) => ({ ...o }));
    const idx = rng.shuffle(objs.map((_, i) => i)).slice(0, 5);
    const kinds = rng.shuffle(['remove', 'swap', 'flip', 'size', 'hue', 'swap', 'remove']).slice(0, 5);
    const diffs = idx.map((i, k) => {
      const kind = kinds[k];
      const o = b[i];
      if (kind === 'remove') o.hidden = true;
      if (kind === 'swap') { let e = o.e; while (e === o.e) e = th.items[rng.int(th.items.length)]; o.e = e; }
      if (kind === 'flip') { o.flip = true; o.size *= 1.0; o.rot = 30; }
      if (kind === 'size') o.size *= 1.55;
      if (kind === 'hue') o.hue = 140 + rng.int(120);
      return { x: objs[i].x, y: objs[i].y, r: Math.max(7, objs[i].size * 0.75), found: false };
    });
    return { th, a: objs, b, diffs };
  }
  function drawScene(scene, objs) {
    const svg = s('svg', { viewBox: '0 0 100 70', class: 'fs-img', preserveAspectRatio: 'xMidYMid meet' });
    const gid = 'g' + Math.random().toString(36).slice(2);
    svg.appendChild(s('defs', null, s('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, s('stop', { offset: 0, 'stop-color': scene.th.sky[0] }), s('stop', { offset: 1, 'stop-color': scene.th.sky[1] }))));
    svg.appendChild(s('rect', { x: 0, y: 0, width: 100, height: 70, fill: 'url(#' + gid + ')' }));
    svg.appendChild(s('path', { d: 'M0 30Q18 20 38 29T74 26T100 31V70H0Z', fill: Kit.tex(svg, scene.th.back, 34), opacity: 0.85 }));
    svg.appendChild(s('path', { d: 'M0 50Q25 43 50 49T100 46V70H0Z', fill: Kit.tex(svg, scene.th.front, 30) }));
    svg.appendChild(s('path', { d: 'M0 50Q25 43 50 49T100 46', fill: 'none', stroke: 'rgba(255,255,255,.5)', 'stroke-width': 0.7 }));
    objs.forEach((o) => {
      if (o.hidden) return;
      const a = o.size * 1.25;
      svg.appendChild(s('g', { class: 'fs-obj', transform: 'translate(' + o.x.toFixed(2) + ' ' + o.y.toFixed(2) + ')' + (o.rot ? ' rotate(' + o.rot + ')' : ''), style: o.hue ? { filter: 'sepia(.85) saturate(5) hue-rotate(' + o.hue + 'deg)' } : null },
        s('ellipse', { cy: a * 0.44, rx: a * 0.4, ry: a * 0.1, fill: 'rgba(0,0,0,.28)' }), Kit.sym(o.e, 0, 0, a)));
    });
    const marks = s('g', { class: 'fs-marks' });
    svg.appendChild(marks);
    return { svg, marks };
  }

  Table.register({
    id: 'fehlersuche', name: 'Fehlersuche', category: 'Wissen', accent: '#ff9f1c',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, layout: 'zones',
    icon: svgBox('#5a3410', '<rect x="12" y="24" width="36" height="52" rx="6" fill="#9fd8ff"/><rect x="52" y="24" width="36" height="52" rx="6" fill="#9fd8ff"/><text x="30" y="58" font-size="20" text-anchor="middle">🌻</text><text x="70" y="58" font-size="20" text-anchor="middle">🌷</text><circle cx="70" cy="51" r="14" fill="none" stroke="#ff4f6d" stroke-width="4"/>'),
    description: 'Finde die 5 Unterschiede zwischen zwei Bildern. Falsche Tipps lassen deine Uhr schneller ablaufen.',
    rules: [
      'Alle bekommen dieselben zwei Bilder im eigenen Bereich. Tippe auf eine Stelle, an der sich die Bilder unterscheiden (in einem der beiden Bilder).',
      'Jeder gefundene Unterschied bringt 100 Punkte, übrige Sekunden geben Bonus.',
      'Ein falscher Tipp kostet 4 Sekunden deiner Zeit.',
      'Es gibt 5 Bilder mit je 60 Sekunden. Wer am Ende die meisten Punkte hat, gewinnt.',
    ],
    makeScene,
    start(ctx) {
      const PICS = 5, SEC = 60;
      let pic = -1, scene = null;
      const st = ctx.zones.map((z, pi) => {
        const wrap = el('div.fs');
        const info = el('div.fs-info');
        const imgs = el('div.fs-imgs');
        wrap.append(info, imgs);
        z.body.appendChild(wrap);
        const o = { pi, wrap, info, imgs, score: 0, left: SEC, found: [], done: false, views: [] };
        ctx.tap(imgs, (e) => {
          if (o.done || !scene) return;
          const svgEl = e.target.closest('svg');
          if (!svgEl) return;
          const pt = svgEl.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
          const p = pt.matrixTransform(svgEl.getScreenCTM().inverse());
          const k = scene.diffs.findIndex((d, i) => !o.found[i] && Math.hypot(d.x - p.x, d.y - p.y) <= d.r);
          if (k < 0) {
            o.left = Math.max(0, o.left - 4);
            ctx.sound('bad');
            o.views.forEach((v) => v.svg.classList.remove('miss'));
            void svgEl.getBoundingClientRect();
            svgEl.classList.add('miss');
            return;
          }
          o.found[k] = true;
          o.score += 100;
          ctx.sound('good');
          o.views.forEach((v) => { const c = s('circle', { cx: scene.diffs[k].x, cy: scene.diffs[k].y, r: scene.diffs[k].r, class: 'fs-found' }); v.marks.appendChild(c); ctx.fx.burst(c, { n: 14, kind: 'star', colors: ['#ffe14a', '#ffffff', ctx.players[o.pi].color], speed: 220, size: 7 }); });
          if (o.found.every(Boolean)) finishPic(o);
          render();
        });
        return o;
      });
      function finishPic(o) {
        if (o.done) return;
        o.done = true;
        o.score += Math.round(o.left) * 5;
        if (o.left > 0) { ctx.sound('win'); ctx.fx.pop(o.wrap, 'Alle 5! +' + Math.round(o.left) * 5, { rot: ctx.seatRot(o.pi), size: 42, color: '#ffe14a', ms: 1500 }); }
        if (st.every((x) => x.done)) ctx.after(1600, nextPic);
      }
      function nextPic() {
        pic++;
        if (pic >= PICS) {
          const sc = st.map((o) => o.score);
          const best = Math.max(...sc);
          ctx.finish({ scores: sc, winners: sc.map((v, i) => (v === best ? i : -1)).filter((i) => i >= 0), unit: 'Punkte' });
          return;
        }
        scene = makeScene(U.rng(ctx.seed + pic * 101));
        st.forEach((o) => {
          o.left = SEC; o.found = scene.diffs.map(() => false); o.done = false;
          o.views = [drawScene(scene, scene.a), drawScene(scene, scene.b)];
          o.imgs.replaceChildren(...o.views.map((v) => v.svg));
        });
        ctx.toast('Bild ' + (pic + 1) + ' von ' + PICS + ': ' + scene.th.name, 1300);
        render();
      }
      let last = performance.now();
      ctx.every(200, () => {
        const now = performance.now(), dt = (now - last) / 1000; last = now;
        if (!scene) return;
        st.forEach((o) => {
          if (o.done) return;
          o.left -= dt;
          if (o.left <= 0) { o.left = 0; finishPic(o); }
        });
        render();
      });
      function render() {
        st.forEach((o) => {
          const cnt = o.found.filter(Boolean).length;
          o.info.replaceChildren(el('span', { text: 'Bild ' + (pic + 1) + '/' + PICS }), el('span.fs-found-n', { rich: '🔍 ' + cnt + '/5' }), el('span.fs-time' + (o.left < 10 ? '.low' : ''), { text: Math.ceil(o.left) + ' s' }));
          o.wrap.classList.toggle('done', o.done);
          ctx.setScore(o.pi, o.score);
          ctx.setStatus(o.pi, o.done ? (cnt === 5 ? 'Alle gefunden!' : 'Zeit um') : '');
        });
      }
      nextPic();
    },
  });

  /* ======================================================= Professor Eule: Einmaleins */
  Table.register({
    id: 'einmaleins', name: 'Professor Eule', category: 'Wissen', accent: '#7a5cff',
    minPlayers: 1, maxPlayers: 4, defaultPlayers: 2, cpu: true, layout: 'zones',
    icon: svgBox('#2b1f66', '<text x="34" y="60" font-size="34" text-anchor="middle">🦉</text><text x="68" y="44" font-size="15" font-weight="900" text-anchor="middle" fill="#ffd84d">7×8</text><text x="68" y="68" font-size="15" font-weight="900" text-anchor="middle" fill="#35d07f">=56</text>'),
    description: 'Einmaleins im Wettrennen: 10 Runden mit je 3 Aufgaben. Wer zuerst fertig ist, bekommt einen Bonus.',
    rules: [
      'Jede Runde bekommen alle dieselben 3 Aufgaben aus dem kleinen Einmaleins.',
      'Tippe die Lösung auf deinem Zahlenfeld ein. Stimmt die Zahl, geht es zur nächsten Aufgabe; falsch löscht die Eingabe.',
      'Jede richtige Aufgabe bringt 10 Punkte. Wer seine 3 Aufgaben zuerst löst, bekommt 10 Bonuspunkte, der Zweite 5.',
      'Nach 10 Runden gewinnt, wer die meisten Punkte hat. Eine Runde dauert höchstens 30 Sekunden.',
    ],
    start(ctx) {
      const ROUNDS = 10, SEC = 30;
      let round = 0, tasks = [], tStart = 0, finishedOrder = [], active = false;
      const st = ctx.zones.map((z, pi) => {
        const wrap = el('div.ee');
        const head = el('div.ee-head');
        const list = el('div.ee-tasks');
        const input = el('div.ee-input');
        const pad = el('div.ee-pad');
        [1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0].forEach((k) => pad.appendChild(el('button.ee-key' + (k === '⌫' ? '.del' : ''), { 'data-k': k, text: String(k) })));
        wrap.append(head, list, input, pad);
        z.body.appendChild(wrap);
        const o = { pi, head, list, input, pad, idx: 0, typed: '', score: 0, wrongFlash: false };
        ctx.tap(pad, (e) => {
          const b = e.target.closest('[data-k]');
          if (!b || ctx.players[pi].cpu || !active || o.idx >= 3) return;
          const k = b.dataset.k;
          if (k === '⌫') o.typed = o.typed.slice(0, -1);
          else if (o.typed.length < 3) o.typed += k;
          ctx.sound('tap');
          checkInput(o);
          render();
        });
        if (pi === 0) ctx.on(window, 'keydown', (e) => {
          if (!active || o.idx >= 3 || ctx.players[0].cpu) return;
          if (/^[0-9]$/.test(e.key) && o.typed.length < 3) { o.typed += e.key; checkInput(o); render(); }
          if (e.key === 'Backspace') { o.typed = o.typed.slice(0, -1); render(); }
        });
        return o;
      });
      function checkInput(o) {
        const ans = String(tasks[o.idx][0] * tasks[o.idx][1]);
        if (o.typed.length < ans.length) return;
        if (o.typed === ans) {
          const row = o.list.children[o.idx];
          if (row) { ctx.fx.burst(row, { n: 12, kind: 'star', colors: ['#7dff8a', '#ffe14a', '#fff'], speed: 220, size: 7 }); ctx.fx.pop(row, '+10', { rot: ctx.seatRot(o.pi), size: 28, color: '#b8ff9a' }); }
          o.score += 10; o.idx++; o.typed = '';
          ctx.sound('good');
          if (o.idx >= 3) {
            finishedOrder.push(o.pi);
            const bonus = finishedOrder.length === 1 ? 10 : finishedOrder.length === 2 ? 5 : 0;
            o.score += bonus;
            if (bonus) { ctx.toast(ctx.players[o.pi].name + ' ist fertig (+' + bonus + ')', 900); ctx.fx.burst(o.input, { n: 28, kind: 'star', colors: [ctx.players[o.pi].color, '#ffe14a', '#fff'], speed: 340, size: 8 }); }
            if (st.every((x) => x.idx >= 3)) endRound();
          }
        } else {
          o.typed = ''; ctx.sound('bad');
          o.input.classList.remove('shake'); void o.input.offsetWidth; o.input.classList.add('shake');
        }
      }
      function newRound() {
        round++;
        if (round > ROUNDS) {
          const sc = st.map((o) => o.score);
          const best = Math.max(...sc);
          ctx.finish({ scores: sc, winners: sc.map((v, i) => (v === best ? i : -1)).filter((i) => i >= 0), unit: 'Punkte' });
          return;
        }
        const r = U.rng(ctx.seed + round * 31);
        tasks = [0, 1, 2].map(() => [2 + r.int(9), 2 + r.int(9)]);
        finishedOrder = [];
        st.forEach((o) => { o.idx = 0; o.typed = ''; });
        tStart = performance.now();
        active = true;
        ctx.sound('flap');
        render();
        ctx.players.forEach((p, pi) => { if (p.cpu) cpuSolve(st[pi], round); });
      }
      function cpuSolve(o, rnd) {
        ctx.after(1600 + ctx.rng.int(2600), () => {
          if (!active || round !== rnd || o.idx >= 3) return;
          const ans = tasks[o.idx][0] * tasks[o.idx][1];
          o.typed = String(ctx.rng() < 0.9 ? ans : ans + 1 + ctx.rng.int(3));
          checkInput(o);
          render();
          if (o.idx < 3) cpuSolve(o, rnd);
        });
      }
      function endRound() {
        if (!active) return;
        active = false;
        render();
        ctx.after(1500, newRound);
      }
      ctx.every(250, () => {
        if (!active) return;
        const left = SEC - (performance.now() - tStart) / 1000;
        st.forEach((o) => { const t = o.head.querySelector('.ee-time'); if (t) t.textContent = Math.max(0, Math.ceil(left)) + ' s'; });
        if (left <= 0) endRound();
      });
      function render() {
        st.forEach((o) => {
          o.head.replaceChildren(el('span', { rich: '🦉 Runde ' + round + '/' + ROUNDS }), el('span.ee-time', { text: '' }));
          o.list.replaceChildren(...tasks.map(([a, b], k) => el('div.ee-task' + (k < o.idx ? '.ok' : k === o.idx && active ? '.cur' : ''), { text: a + ' × ' + b + (k < o.idx ? ' = ' + a * b : '') })));
          o.input.textContent = o.idx >= 3 ? 'fertig!' : (o.typed || '?');
          o.input.classList.toggle('empty', o.idx < 3 && !o.typed);
          ctx.setScore(o.pi, o.score);
          ctx.setStatus(o.pi, o.idx >= 3 ? 'fertig' : ctx.players[o.pi].cpu ? 'rechnet…' : '');
        });
      }
      newRound();
    },
  });
})();
