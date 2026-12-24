/*
 * Spielauswahl und Spielerwahl, aufgebaut wie am Originaltisch:
 * oben viele kleine Titelbilder zum Blättern, darunter eine Reihe großer Tipps, ganz unten Kategorien.
 * Die Titelbilder liegen in img/covers (gemalt mit tools/covers.js); die gebündelte Datei bringt sie in CoverData mit.
 */
(function () {
  'use strict';
  const { el } = U;
  const CATS = ['Alle', 'Top20', 'Karten', 'Match3', 'Action', 'Würfel', 'Strategie', 'Klassiker', 'Brett'];
  const SORTS = ['Keine', 'Name', 'Spielerzahl'];
  // Auswahl bleibt erhalten, solange die Seite offen ist
  const state = { cat: 'Alle', players: 0, sort: 0, page: 0, tips: null };

  const svg = (body) => '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
  const SPEAKER = '<path d="M7 18h8l11-9v30l-11-9H7z" fill="currentColor"/>';
  const ICON = {
    laut: svg(SPEAKER + '<path d="M32 17q5 7 0 14M37 12q9 12 0 24"/>'),
    stumm: svg(SPEAKER + '<path d="M32 18l11 12M43 18L32 30"/>'),
    voll: svg('<path d="M7 17V7h10M31 7h10v10M41 31v10H31M17 41H7V31"/>'),
    pokal: svg('<path d="M15 7h18v12a9 9 0 0 1-18 0zM15 11H7c0 8 3 11 9 12M33 11h8c0 8-3 11-9 12M24 28v7M15 41h18M19 41c0-4 2-6 5-6s5 2 5 6"/>'),
    links: svg('<path d="M30 8L14 24l16 16" stroke-width="7"/>'),
    rechts: svg('<path d="M18 8l16 16-16 16" stroke-width="7"/>'),
    figur: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="7" r="5"/><path d="M3 23c0-7 4-10 9-10s9 3 9 10z"/></svg>',
  };
  const range = (g) => (g.minPlayers === g.maxPlayers ? '' + g.minPlayers : g.minPlayers + '–' + g.maxPlayers);
  const rangeText = (g) => range(g) + (g.maxPlayers === 1 ? ' Spieler' : ' Spieler') + (g.cpu ? ', auch gegen den Computer' : '');
  const cats = (g) => Themes.get(g.id).cats || [];

  /** Titelbild; fehlt die Datei, erscheint das kleine gezeichnete Spielsymbol. */
  function cover(g, cls) {
    const box = el('span.cover' + (cls ? '.' + cls : ''));
    const img = el('img', { src: (window.CoverData && window.CoverData[g.id]) || 'img/covers/' + g.id + '.webp', alt: g.name, draggable: 'false', decoding: 'async' });
    img.addEventListener('error', () => { box.innerHTML = g.icon || ''; box.appendChild(el('b', { text: g.name })); });
    box.appendChild(img);
    return box;
  }

  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /** Spielauswahl aufbauen. Gibt eine Funktion zum Aufräumen zurück. */
  function menu(root, games, open, fullscreen) {
    const pick = (g) => { U.sound('tap'); open(g); };
    const iconBtn = (name, title, fn) => { const b = el('button.menu-icon', { title, 'aria-label': title, html: ICON[name] }); b.addEventListener('click', fn); return b; };
    const soundBtn = iconBtn('laut', 'Ton an oder aus', () => { U.setMuted(!U.isMuted()); upd(); U.sound('tap'); });
    const upd = () => { soundBtn.innerHTML = ICON[U.isMuted() ? 'stumm' : 'laut']; };
    upd();

    const strip = el('div.menu-grid');
    const count = el('div.menu-count');
    const prev = el('button.menu-arrow', { title: 'Zurückblättern', 'aria-label': 'Zurückblättern', html: ICON.links });
    const next = el('button.menu-arrow', { title: 'Weiterblättern', 'aria-label': 'Weiterblättern', html: ICON.rechts });
    const dots = el('div.menu-dots');
    const main = el('div.menu-main', prev, strip, next);
    const tiles = games.map((g) => {
      const t = el('button.tile', { 'data-game': g.id, title: g.name + ' · ' + rangeText(g) }, cover(g));
      t.addEventListener('click', () => pick(g));
      return { g, t };
    });

    if (!state.tips) state.tips = shuffle(games.filter((g) => cats(g).includes('Top20'))).map((g) => g.id);
    const feat = el('div.menu-feat', state.tips.slice(0, 7).map((id) => {
      const g = games.find((x) => x.id === id);
      const b = el('button.feat', { 'data-feat': g.id, title: g.name }, cover(g), el('span.ribbon', { text: 'TIPP' }),
        el('span.feat-cap', el('span', { text: cats(g).find((c) => c !== 'Top20') || 'Top20' }), el('span.feat-n', { html: ICON.figur }, el('span', { text: range(g) }))));
      b.addEventListener('click', () => pick(g));
      return b;
    }));

    const tab = (text, on, fn, cls) => { const b = el('button.menu-tab' + (cls || '') + (on ? '.on' : ''), { text, 'aria-pressed': on ? 'true' : 'false' }); b.addEventListener('click', () => { U.sound('tap'); state.page = 0; fn(); foot(); fill(); }); return b; };
    const players = el('div.menu-set'), nav = el('div.menu-set.menu-cats'), sort = el('div.menu-set');
    function foot() {
      players.replaceChildren(el('span.menu-lab', { text: 'Spieler:' }), ...[0, 1, 2, 3, 4].map((n) => tab(n ? String(n) : 'Beliebig', state.players === n, () => { state.players = n; })));
      nav.replaceChildren(el('span.menu-lab', { text: 'Kategorie:' }), ...CATS.map((c) => tab(c, state.cat === c, () => { state.cat = c; })));
      sort.replaceChildren(el('span.menu-lab', { text: 'Sortierung:' }), tab(SORTS[state.sort], state.sort > 0, () => { state.sort = (state.sort + 1) % SORTS.length; }));
    }

    /** Titelbilder auf Seiten verteilen: Reihen und Spalten richten sich nach dem freien Platz. */
    let pages = 1, last = '';
    function fill(ev) {
      const W = strip.clientWidth, H = strip.clientHeight, VW = root.clientWidth, VH = root.clientHeight;
      if (!W || !H) return;
      const list = tiles.filter(({ g }) => (state.cat === 'Alle' || cats(g).includes(state.cat)) && (!state.players || (g.minPlayers <= state.players && g.maxPlayers >= state.players)));
      if (state.sort === 1) list.sort((a, b) => a.g.name.localeCompare(b.g.name, 'de'));
      if (state.sort === 2) list.sort((a, b) => a.g.maxPlayers - b.g.maxPlayers || a.g.minPlayers - b.g.minPlayers || a.g.name.localeCompare(b.g.name, 'de'));
      const want = Math.max(72, Math.min(VW > VH ? Math.min(VW / 12.8, VH / 7.1) : VW / 5, 220));
      const colsFor = (r) => Math.max(2, Math.floor(W / (H / r)));
      let rows = Math.max(1, Math.round(H / want));
      // Kleine Auswahl: größere Bilder, solange alle auf eine Seite passen
      while (rows > 2 && colsFor(rows - 1) * (rows - 1) >= list.length) rows--;
      const cols = colsFor(rows);
      const size = Math.min(H / rows, W / cols), per = rows * cols;
      const key = [rows, cols, Math.round(size), list.map((x) => x.g.id)].join();
      if (ev && key === last) return;
      last = key;
      pages = Math.max(1, Math.ceil(list.length / per));
      state.page = Math.min(state.page, pages - 1);
      const boxes = Array.from({ length: pages }, () => el('div.menu-page', { style: { '--cv': size + 'px', gridTemplateColumns: 'repeat(' + cols + ',' + size + 'px)', gridAutoRows: size + 'px' } }));
      list.forEach(({ t }, i) => { t.hidden = false; boxes[Math.floor(i / per)].appendChild(t); });
      const rest = el('div.menu-rest', { hidden: true });
      tiles.forEach((x) => { if (!list.includes(x)) { x.t.hidden = true; rest.appendChild(x.t); } });
      if (!list.length) boxes[0].appendChild(el('p.menu-none', { text: 'Für diese Auswahl gibt es kein Spiel. Wähle unten eine andere Kategorie oder Spielerzahl.' }));
      strip.replaceChildren(...boxes, rest);
      dots.replaceChildren(...boxes.map(() => el('i')));
      count.textContent = list.length === 1 ? '1 Spiel' : list.length + ' Spiele';
      strip.scrollLeft = state.page * strip.clientWidth;
      mark();
    }
    function mark() {
      prev.disabled = state.page <= 0; next.disabled = state.page >= pages - 1;
      [...dots.children].forEach((d, i) => d.classList.toggle('on', i === state.page));
      dots.hidden = pages < 2;
    }
    const turn = (d) => { state.page = Math.max(0, Math.min(pages - 1, state.page + d)); U.sound('tap'); strip.scrollTo({ left: state.page * strip.clientWidth, behavior: 'smooth' }); mark(); };
    prev.addEventListener('click', () => turn(-1));
    next.addEventListener('click', () => turn(1));
    strip.addEventListener('scroll', () => { if (!strip.clientWidth) return; const p = Math.round(strip.scrollLeft / strip.clientWidth); if (p !== state.page && Math.abs(strip.scrollLeft / strip.clientWidth - p) < 0.1) { state.page = p; mark(); } });

    foot();
    root.appendChild(el('div.menu',
      el('header.menu-head', count,
        el('h1.menu-logo', { 'aria-label': 'Spieletisch', html: Letters.svg('Spieletisch', { font: 'lilita', colors: ['#ff5a5a', '#ffd21c', '#5ad24a', '#4ab4ff'], edge: '#0b1650' }) }),
        el('div.menu-actions', iconBtn('pokal', 'Bestenlisten', () => { U.sound('tap'); Best.overview(root, games); }), soundBtn, iconBtn('voll', 'Vollbild', fullscreen))),
      main, dots, feat,
      el('footer.menu-foot', players, nav, sort)));
    const ro = new ResizeObserver(() => fill(true));
    ro.observe(strip);
    fill();
    return () => ro.disconnect();
  }

  /* ------------------------------------------------------------ Spielerwahl */

  /** Plätze rund um den Tisch in Prozent, in derselben Reihenfolge wie im Spiel. */
  function spots(game, n) {
    const wide = innerWidth >= innerHeight * 1.4, B = [50, 100], T = [50, 0], L = [0, 50], R = [100, 50];
    if (game.layout === 'zones' && !wide && n > 2) return n === 3 ? [[25, 100], [75, 100], T] : [[25, 100], [75, 100], [75, 0], [25, 0]];
    return [B, ...(n === 2 ? [T] : [L, T, R])].slice(0, n);
  }

  /** Spielerwahl aufbauen. mem = { count, cpu[] } wird verändert, start() beginnt das Spiel. */
  function setup(root, game, mem, colors, start, back) {
    const scene = el('canvas.scene');
    const counts = el('div.count-row'), table = el('div.seat-table'), rounds = el('div.round-row'), best = el('div.setup-best');
    const cfg = Rounds.get(game.id);
    const wrap = el('div.setup', { style: { '--accent': game.accent || '#7c5cff' } }, scene, el('div.setup-dim'));
    Themes.apply(wrap, game.id);

    function render() {
      counts.replaceChildren();
      for (let n = game.minPlayers; n <= game.maxPlayers; n++) {
        const b = el('button.count-btn' + (mem.count === n ? '.on' : ''), { 'data-count': n, title: n === 1 ? '1 Spieler' : n + ' Spieler', 'aria-pressed': mem.count === n ? 'true' : 'false' },
          el('b', { text: String(n) }), el('span.count-pawns', { html: ICON.figur.repeat(n) }));
        b.addEventListener('click', () => { mem.count = n; U.sound('tap'); render(); });
        counts.appendChild(b);
      }
      const at = spots(game, mem.count);
      table.replaceChildren(el('div.seat-felt', cover(game)));
      for (let i = 0; i < mem.count; i++) {
        const c = colors[i], cpu = game.cpu && mem.cpu[i];
        const seat = el(game.cpu ? 'button.seat-chip' : 'div.seat-chip', { style: { '--pc': c.color, '--pcd': c.dark, left: at[i][0] + '%', top: at[i][1] + '%' }, 'data-seat': i },
          el('span.seat-face', { html: Sym.h(cpu ? 'robo' : 'mensch') }),
          el('span.seat-text', el('b', { text: c.name }), game.cpu ? el('span.seat-kind', { text: cpu ? 'Computer' : 'Mensch' }) : null));
        if (cpu) seat.classList.add('cpu');
        if (game.cpu) seat.addEventListener('click', () => { mem.cpu[i] = !mem.cpu[i]; U.sound('tap'); render(); });
        table.appendChild(seat);
      }
      rounds.replaceChildren(...cfg.opts.map((n) => {
        const b = el('button.round-btn' + (mem.rounds === n ? '.on' : ''), { text: String(n), 'data-rounds': n, title: Rounds.word(n), 'aria-pressed': mem.rounds === n ? 'true' : 'false' });
        b.addEventListener('click', () => { mem.rounds = n; U.sound('tap'); render(); });
        return b;
      }));
      if (cfg.best) {
        const top = Best.list(game.id, mem.rounds)[0];
        const b = el('button.btn', { text: 'Bestenliste', 'data-action': 'best' });
        b.addEventListener('click', () => { U.sound('tap'); Best.open(root, game, { rounds: mem.rounds, closed: render }); });
        best.replaceChildren(el('span', { text: top ? 'Rekord über ' + Rounds.word(mem.rounds) + ': ' + top.n + ' mit ' + Best.num(top.s) : 'Über ' + Rounds.word(mem.rounds) + ' steht noch niemand auf der Liste.' }), b);
      }
    }
    render();

    const startBtn = el('button.btn.primary.big', { text: 'Los geht’s', 'data-action': 'start' });
    startBtn.addEventListener('click', () => { U.sound('tap'); start(); });
    const backBtn = el('button.btn.big', { text: 'Zurück' });
    backBtn.addEventListener('click', () => { U.sound('tap'); back(); });

    wrap.appendChild(el('div.setup-card',
      el('div.setup-game',
        cover(game, 'big'),
        el('div.setup-info', el('h1', { text: game.name }), el('p.setup-desc', { text: game.description }), el('ul.rules', game.rules.map((r) => el('li', { rich: r }))))),
      el('div.setup-seats',
        el('h2', { text: 'Wie viele spielen mit?' }), counts, table,
        game.cpu ? el('p.hint', { text: 'Tippe auf einen Platz, damit dort der Computer spielt.' }) : null,
        el('h2', { text: 'Wie viele Runden?' }), rounds, cfg.best ? best : null,
        el('div.setup-actions', backBtn, startBtn))));
    root.appendChild(wrap);

    let timer = 0;
    const paint = () => { const W = wrap.clientWidth, H = wrap.clientHeight; if (W && H) Scenes.paint(scene, game.id, { W, H, board: { cx: W / 2, cy: H / 2, s: Math.min(W, H), w: W, h: H }, panels: [{ x: 0, y: 0, w: W, h: H, rot: 0, seat: 0 }] }); };
    const onSize = () => { clearTimeout(timer); timer = setTimeout(() => { paint(); render(); }, 160); };
    window.addEventListener('resize', onSize);
    paint();
    return () => { clearTimeout(timer); window.removeEventListener('resize', onSize); };
  }

  window.Menu = { menu, setup, cover };
})();
