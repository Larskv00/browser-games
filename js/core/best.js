/*
 * Bestenliste je Spiel und Rundenzahl. Die Einträge liegen im Browser (localStorage) und bleiben auf diesem Gerät.
 * Namen werden am Tisch über eine Bildschirmtastatur eingegeben, eine echte Tastatur geht auch.
 */
(function () {
  'use strict';
  const { el } = U;
  const KEY = 'spieletisch.bestenliste', NAMES = 'spieletisch.namen', MAX = 10;
  const store = {};
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); if (v && typeof v === 'object') return v; } catch (e) { /* leer oder gesperrt */ } return store[k] || d; };
  const write = (k, v) => { store[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* bleibt bis zum Neuladen im Speicher */ } };

  const all = () => read(KEY, {});
  const list = (id, n) => { const g = all()[id]; return (g && Array.isArray(g[n]) ? g[n] : []).slice(); };
  /** Welchen Platz (1 bis 10) erreichen diese Punkte? 0 = nicht auf der Liste. */
  function place(id, n, score) {
    if (!(score > 0)) return 0;
    const p = list(id, n).filter((e) => e.s >= score).length + 1;
    return p <= MAX ? p : 0;
  }
  function add(id, n, name, score) {
    const a = all(), g = a[id] || (a[id] = {}), l = Array.isArray(g[n]) ? g[n] : (g[n] = []);
    const e = { n: name, s: score, t: Date.now() };
    const p = l.filter((x) => x.s >= score).length;
    l.splice(p, 0, e); l.length = Math.min(l.length, MAX);
    write(KEY, a);
    const names = read(NAMES, []);
    write(NAMES, [name].concat((Array.isArray(names) ? names : []).filter((x) => x !== name)).slice(0, 10));
    return e;
  }
  function clear(id, n) { const a = all(); if (a[id]) { delete a[id][n]; if (!Object.keys(a[id]).length) delete a[id]; write(KEY, a); } }
  const num = (v) => Number(v).toLocaleString('de-DE');
  const day = (t) => new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });

  /** Liste als Element. o: { rounds, mark: Eintrag, tabs: Rundenzahlen } */
  function view(game, o) {
    const box = el('div.best');
    let cur = o.rounds;
    const cfg = Rounds.get(game.id);
    function draw() {
      const g = all()[game.id] || {};
      const tabs = [...new Set(cfg.opts.concat(Object.keys(g).map(Number), [o.rounds]))].filter((n) => n > 0).sort((a, b) => a - b);
      const l = list(game.id, cur);
      box.replaceChildren(
        el('div.best-tabs', tabs.map((n) => { const b = el('button.best-tab' + (n === cur ? '.on' : ''), { text: Rounds.word(n), 'data-n': n }); b.addEventListener('click', () => { cur = n; U.sound('tap'); draw(); }); return b; })),
        l.length ? el('ol.best-list', l.map((e, i) => el('li' + (o.mark && o.mark.t === e.t && o.mark.n === e.n ? '.new' : '') + (i < 3 ? '.top' + (i + 1) : ''), el('i', { text: String(i + 1) }), el('span', { text: e.n }), el('small', { text: day(e.t) }), el('b', { text: num(e.s) }))))
          : el('p.best-none', { text: 'Hier steht noch niemand. Spiele ' + Rounds.word(cur) + ' und trage dich ein.' }));
      if (l.length && !o.fixed) {
        const wipe = el('button.best-wipe', { text: 'Liste leeren' });
        let sure = false;
        wipe.addEventListener('click', () => { if (!sure) { sure = true; wipe.textContent = 'Wirklich leeren? Nochmal tippen'; wipe.classList.add('sure'); return; } clear(game.id, cur); U.sound('drop'); draw(); });
        box.appendChild(wipe);
      }
    }
    draw();
    return box;
  }

  const frame = (host, flip, ...kids) => { const ov = el('div.best-ov' + (flip ? '.flip' : ''), el('div.best-card', kids)); host.appendChild(ov); return ov; };
  const button = (cls, text, fn, data) => { const b = el('button.btn' + cls, Object.assign({ text }, data)); b.addEventListener('click', () => { U.sound('tap'); fn(); }); return b; };

  /** Bestenliste eines Spiels über der aktuellen Ansicht öffnen. */
  function open(host, game, o) {
    const ov = frame(host, o.flip, el('div.result-title', { text: 'Bestenliste' }), el('div.best-sub', { text: game.name }), view(game, o),
      el('div.result-actions', button('.primary', 'Schließen', () => { ov.remove(); if (o.closed) o.closed(); }, { 'data-action': 'best-close' })));
    return ov;
  }

  const ROWS = ['QWERTZUIOPÜ', 'ASDFGHJKLÖÄ', 'YXCVBNMß-'];
  /** Namen eingeben. o: { player, score, unit, rounds, flip, done(Eintrag) } */
  function entry(host, game, o) {
    let text = '';
    const field = el('div.kb-field'), p = place(game.id, o.rounds, o.score);
    const show = () => { field.replaceChildren(el('span', { text }), el('i')); field.classList.toggle('empty', !text); ok.disabled = !text.trim(); };
    const type = (c) => { if (text.length >= 14) return; const start = !text || /[\s-]$/.test(text); text += start ? c.toUpperCase().replace('SS', 'ß') : c.toLowerCase(); U.sound('tap'); show(); };
    const back = () => { text = text.slice(0, -1); U.sound('tap'); show(); };
    const save = () => {
      const name = text.trim();
      if (!name) return;
      const e = add(game.id, o.rounds, name, o.score);
      U.sound('good'); close();
      if (o.done) o.done(e);
    };
    const ok = button('.primary', 'Eintragen', save, { 'data-action': 'best-save' });
    const names = read(NAMES, []);
    const ov = frame(host, o.flip, el('div.result-title', { text: p + '. Platz' }),
      el('div.best-sub', { text: num(o.score) + ' ' + (o.unit || 'Punkte') + ' in ' + Rounds.word(o.rounds) + ', ' + game.name }), field,
      Array.isArray(names) && names.length ? el('div.kb-names', names.slice(0, 6).map((n) => { const b = el('button.kb-name', { text: String(n) }); b.addEventListener('click', () => { text = String(n); U.sound('tap'); show(); }); return b; })) : null,
      el('div.kb', ROWS.map((r, k) => el('div.kb-row', [...r].map((c) => el('button.kb-key', { text: c, 'data-key': c })), k === 2 ? el('button.kb-key.wide', { text: '⌫', 'data-key': 'back', title: 'Löschen' }) : null)),
        el('div.kb-row', el('button.kb-key.space', { text: 'Leerzeichen', 'data-key': ' ' }))),
      el('div.result-actions', button('', 'Abbrechen', () => close()), ok));
    ov.classList.add('kb-ov');
    ov.style.setProperty('--pc', o.player ? o.player.color : '#ffd21c');
    ov.addEventListener('pointerdown', (e) => {
      const k = e.target.closest('[data-key]');
      if (!k) return;
      e.preventDefault();
      if (k.dataset.key === 'back') back(); else type(k.dataset.key);
    });
    const key = (e) => {
      if (!ov.isConnected) { document.removeEventListener('keydown', key); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter') { e.preventDefault(); save(); } else if (e.key === 'Escape') close(); else if (e.key === 'Backspace') { e.preventDefault(); back(); }
      else if (e.key.length === 1 && /[\p{L}\p{N} .\-]/u.test(e.key)) { e.preventDefault(); type(e.key); }
    };
    document.addEventListener('keydown', key);
    function close() { document.removeEventListener('keydown', key); ov.remove(); }
    show();
    return ov;
  }

  /** Übersicht aller Spiele mit Einträgen, für das Hauptmenü. */
  function overview(host, games) {
    const a = all();
    const rows = games.filter((g) => Rounds.get(g.id).best).map((g) => {
      const e = Object.entries(a[g.id] || {}).filter(([, l]) => Array.isArray(l) && l.length).map(([n, l]) => ({ n: +n, e: l[0] }));
      return { g, e };
    });
    const has = rows.filter((r) => r.e.length), none = rows.length - has.length;
    const box = el('div.best-all', has.map(({ g, e }) => {
      const b = el('button.best-game', Menu.cover(g), el('span', el('b', { text: g.name }), ...e.slice(0, 2).map((x) => el('small', { text: x.e.n + ', ' + num(x.e.s) + ' (' + Rounds.word(x.n) + ')' }))));
      b.addEventListener('click', () => { U.sound('tap'); open(host, g, { rounds: e[0].n }); });
      return b;
    }));
    const ov = frame(host, false, el('div.result-title', { text: 'Bestenlisten' }),
      el('div.best-sub', { text: has.length ? 'Tippe auf ein Spiel für die ganze Liste. In ' + none + ' weiteren Spielen ist noch alles frei.' : 'Noch keine Einträge. Nach einem Punktespiel kannst du deinen Namen eintragen.' }), box,
      el('div.result-actions', button('.primary', 'Schließen', () => ov.remove(), { 'data-action': 'best-close' })));
    ov.classList.add('wide');
    return ov;
  }

  window.Best = { place, add, list, view, open, entry, overview, num, MAX };
})();
