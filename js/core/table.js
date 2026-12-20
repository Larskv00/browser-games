/*
 * Grundgerüst des Spieletischs:
 *  - Startmenü mit allen Spielen
 *  - Spielerwahl (1 bis 4, optional Computer-Gegner)
 *  - zwei Tisch-Layouts:
 *      'board' = gemeinsames Spielfeld in der Mitte, Spielerleisten an den Seiten (zum Spieler gedreht)
 *      'zones' = jeder Spieler hat einen eigenen Bereich (obere Bereiche um 180° gedreht)
 *  - Punkte, Status, Ergebnis-Anzeige, Aufräumen von Timern und Listenern
 */
(function () {
  'use strict';
  const { el } = U;

  const COLORS = [
    { name: 'Rot', color: '#ff4f6d', dark: '#b3203f' },
    { name: 'Blau', color: '#3da5ff', dark: '#1b5fa8' },
    { name: 'Grün', color: '#35d07f', dark: '#16834a' },
    { name: 'Gelb', color: '#ffc83d', dark: '#b98400' },
  ];

  // Sitzplätze für das Brett-Layout, im Uhrzeigersinn von unten
  const BOARD_SIDES = {
    1: ['bottom'],
    2: ['bottom', 'top'],
    3: ['bottom', 'left', 'top'],
    4: ['bottom', 'left', 'top', 'right'],
  };

  // Bereiche für das Zonen-Layout (Anteile vom Bildschirm), rot = Drehung in Grad
  const ZONES = {
    1: [{ x: 0, y: 0, w: 1, h: 1, rot: 0 }],
    2: [{ x: 0, y: 0.5, w: 1, h: 0.5, rot: 0 }, { x: 0, y: 0, w: 1, h: 0.5, rot: 180 }],
    3: [{ x: 0, y: 0.5, w: 0.5, h: 0.5, rot: 0 }, { x: 0.5, y: 0.5, w: 0.5, h: 0.5, rot: 0 }, { x: 0, y: 0, w: 1, h: 0.5, rot: 180 }],
    4: [{ x: 0, y: 0.5, w: 0.5, h: 0.5, rot: 0 }, { x: 0.5, y: 0.5, w: 0.5, h: 0.5, rot: 0 }, { x: 0.5, y: 0, w: 0.5, h: 0.5, rot: 180 }, { x: 0, y: 0, w: 0.5, h: 0.5, rot: 180 }],
  };

  const games = [];
  let root = null;
  let current = null;
  const setupMemory = {}; // letzte Auswahl pro Spiel

  function register(game) { games.push(game); }

  function boot(rootEl) {
    root = rootEl;
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    const hash = decodeURIComponent(location.hash.slice(1));
    const g = games.find((x) => x.id === hash);
    if (g) showSetup(g); else showMenu();
  }

  /* ------------------------------------------------------------------ Menü */

  function showMenu() {
    stopCurrent();
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    root.innerHTML = '';
    const soundBtn = el('button.icon-btn', { title: 'Ton an/aus' });
    const updSound = () => { soundBtn.textContent = U.isMuted() ? '🔇' : '🔊'; };
    updSound();
    soundBtn.addEventListener('click', () => { U.setMuted(!U.isMuted()); updSound(); U.sound('tap'); });

    const fsBtn = el('button.icon-btn', { title: 'Vollbild', text: '⛶' });
    fsBtn.addEventListener('click', toggleFullscreen);

    const grid = el('div.menu-grid');
    games.forEach((g) => {
      const tile = el('button.tile', { 'data-game': g.id, style: { '--accent': g.accent || '#7c5cff' } },
        el('div.tile-icon', { html: g.icon }),
        el('div.tile-name', { text: g.name }),
        el('div.tile-meta', { text: playerRange(g) + ' · ' + g.category }));
      tile.addEventListener('click', () => { U.sound('tap'); showSetup(g); });
      grid.appendChild(tile);
    });

    root.appendChild(el('div.menu',
      el('header.menu-head',
        el('div.logo', el('span.logo-dot'), el('span', { text: 'Spieletisch' })),
        el('div.menu-actions', soundBtn, fsBtn)),
      el('p.menu-sub', { text: 'Phase 1 · ' + games.length + ' Spiele · bis zu 4 Spieler an einem Bildschirm' }),
      grid));
  }

  function playerRange(g) {
    const txt = g.minPlayers === g.maxPlayers ? g.minPlayers + ' Spieler' : g.minPlayers + '–' + g.maxPlayers + ' Spieler';
    return g.cpu ? txt + ' 🤖' : txt;
  }

  function toggleFullscreen() {
    const d = document;
    if (!d.fullscreenElement && !d.webkitFullscreenElement) {
      const r = d.documentElement;
      try { Promise.resolve((r.requestFullscreen || r.webkitRequestFullscreen || (() => {})).call(r)).catch(() => {}); } catch (e) { /* nicht erlaubt */ }
    } else {
      try { Promise.resolve((d.exitFullscreen || d.webkitExitFullscreen || (() => {})).call(d)).catch(() => {}); } catch (e) { /* nicht erlaubt */ }
    }
  }

  /* ------------------------------------------------------------ Spielerwahl */

  function showSetup(game) {
    stopCurrent();
    history.replaceState(null, '', '#' + game.id);
    root.innerHTML = '';
    const mem = setupMemory[game.id] || {
      count: Math.max(game.minPlayers, Math.min(game.defaultPlayers || 2, game.maxPlayers)),
      cpu: [false, false, false, false],
    };
    setupMemory[game.id] = mem;

    const countRow = el('div.count-row');
    const seatRow = el('div.seat-row');
    const startBtn = el('button.btn.primary.big', { text: 'Los geht’s', 'data-action': 'start' });

    function render() {
      countRow.innerHTML = '';
      seatRow.innerHTML = '';
      for (let n = game.minPlayers; n <= game.maxPlayers; n++) {
        const b = el('button.count-btn' + (mem.count === n ? '.on' : ''), { text: String(n), 'data-count': n });
        b.addEventListener('click', () => { mem.count = n; U.sound('tap'); render(); });
        countRow.appendChild(b);
      }
      for (let i = 0; i < mem.count; i++) {
        const c = COLORS[i];
        const seat = el('button.seat-chip' + (mem.cpu[i] ? '.cpu' : ''), { style: { '--pc': c.color }, 'data-seat': i },
          el('span.seat-dot'),
          el('span', { text: c.name }),
          game.cpu ? el('span.seat-kind', { text: mem.cpu[i] ? '🤖 Computer' : '🙂 Mensch' }) : null);
        if (game.cpu) seat.addEventListener('click', () => { mem.cpu[i] = !mem.cpu[i]; U.sound('tap'); render(); });
        seatRow.appendChild(seat);
      }
    }
    render();

    startBtn.addEventListener('click', () => {
      U.sound('tap');
      const players = [];
      for (let i = 0; i < mem.count; i++) {
        players.push({ index: i, name: COLORS[i].name, color: COLORS[i].color, dark: COLORS[i].dark, cpu: !!(game.cpu && mem.cpu[i]) });
      }
      startGame(game, players);
    });

    const back = el('button.btn', { text: '← Zurück' });
    back.addEventListener('click', () => { U.sound('tap'); showMenu(); });

    root.appendChild(el('div.setup', { style: { '--accent': game.accent || '#7c5cff' } },
      el('div.setup-card',
        el('div.setup-icon', { html: game.icon }),
        el('h1', { text: game.name }),
        el('p.setup-desc', { text: game.description }),
        el('ul.rules', game.rules.map((r) => el('li', { text: r }))),
        el('h2', { text: 'Wie viele spielen mit?' }),
        countRow,
        game.cpu ? el('p.hint', { text: 'Tippe auf einen Spieler, um ihn zum Computer zu machen.' }) : null,
        seatRow,
        el('div.setup-actions', back, startBtn))));
  }

  /* ------------------------------------------------------------- Spielstart */

  function startGame(game, players) {
    stopCurrent();
    root.innerHTML = '';
    const stage = el('div.stage' + (players.length === 1 ? '.solo' : ''), { 'data-game': game.id, style: { '--accent': game.accent || '#7c5cff' } });
    root.appendChild(stage);

    const cleanups = [];
    let over = false;
    const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;

    const ctx = {
      game, players, stage, seed,
      rng: U.rng(seed),
      sound: U.sound,
      el,
      get over() { return over; },
      on(target, type, fn, opts) {
        target.addEventListener(type, fn, opts);
        cleanups.push(() => target.removeEventListener(type, fn, opts));
      },
      /** Sofort reagierender Tipp (Pointer Events, mehrere Finger gleichzeitig möglich). */
      tap(target, fn) {
        ctx.on(target, 'pointerdown', (e) => {
          if (over || e.button > 0) return;
          e.preventDefault();
          fn(e);
        });
      },
      after(ms, fn) {
        const id = setTimeout(() => { if (!over || fn.allowAfterOver) fn(); }, ms);
        cleanups.push(() => clearTimeout(id));
        return id;
      },
      every(ms, fn) {
        const id = setInterval(() => { if (!over) fn(); }, ms);
        cleanups.push(() => clearInterval(id));
        return id;
      },
      /** Animationsschleife, fn(dt in Sekunden). */
      loop(fn) {
        let last = performance.now();
        let id = 0;
        let alive = true;
        const tick = (now) => {
          if (!alive) return;
          const dt = Math.min(0.05, (now - last) / 1000);
          last = now;
          if (!over) fn(dt);
          id = requestAnimationFrame(tick);
        };
        id = requestAnimationFrame(tick);
        cleanups.push(() => { alive = false; cancelAnimationFrame(id); });
      },
      setScore(i, v) { const s = seats[i]; if (s) s.scoreEl.textContent = v; },
      setStatus(i, text) { const s = seats[i]; if (s) s.statusEl.textContent = text || ''; },
      setActive(i) {
        seats.forEach((s, k) => s.root.classList.toggle('active', k === i));
      },
      /** Zentrale Meldung, die für alle lesbar ist (kurz eingeblendet). */
      toast(text, ms) {
        const t = el('div.toast', el('div', { text }), seatsTop() ? el('div.flip', { text }) : null);
        stage.appendChild(t);
        setTimeout(() => t.remove(), ms || 1400);
      },
      /**
       * Spiel beenden. result: { scores?: number[], winners?: number[], note?: string, unit?: string }
       */
      finish(result) {
        if (over) return;
        over = true;
        setTimeout(() => showResult(game, players, result || {}, stage), 650);
      },
      /** Countdown-Anzeige im Stage-Zentrum, ruft fn nach Ablauf. */
      timerBar(seconds, onEnd) {
        const bar = el('div.timer-bar', el('div.timer-fill'));
        stage.appendChild(bar);
        const fill = bar.firstChild;
        const start = performance.now();
        let done = false;
        ctx.loop(() => {
          if (done) return;
          const left = Math.max(0, seconds - (performance.now() - start) / 1000);
          fill.style.transform = 'scaleX(' + (left / seconds) + ')';
          bar.classList.toggle('low', left < 10);
          if (left <= 0) { done = true; onEnd(); }
        });
        return { left: () => Math.max(0, seconds - (performance.now() - start) / 1000) };
      },
    };

    let seats = [];
    const layout = game.layout || 'board';
    if (layout === 'zones') seats = buildZones(stage, players, ctx);
    else seats = buildBoard(stage, players, ctx);

    function seatsTop() { return players.length > 1; }

    // Menü-Knopf
    const exitBtn = el('button.exit-btn' + (layout === 'zones' && players.length > 1 ? '.mid' : ''), { text: '✕', title: 'Spiel beenden', 'data-action': 'exit' });
    exitBtn.addEventListener('click', () => confirmExit(stage, game, players));
    stage.appendChild(exitBtn);

    current = {
      game, ctx,
      destroy() {
        over = true;
        cleanups.splice(0).forEach((f) => { try { f(); } catch (e) { console.error(e); } });
        if (instance && instance.destroy) instance.destroy();
      },
    };
    let instance = null;
    instance = game.start(ctx) || null;
  }

  function stopCurrent() {
    if (current) { current.destroy(); current = null; }
  }

  /* ---------------------------------------------------- Brett-Layout (board) */

  function buildBoard(stage, players, ctx) {
    const sides = BOARD_SIDES[players.length];
    const center = el('div.center');
    stage.appendChild(center);
    const seats = players.map((p, i) => {
      const side = sides[i];
      const scoreEl = el('div.bar-score', { text: '' });
      const statusEl = el('div.bar-status');
      const controls = el('div.bar-controls');
      const inner = el('div.bar-inner',
        el('div.bar-name', el('span.seat-dot'), el('span', { text: p.name + (p.cpu ? ' 🤖' : '') })),
        statusEl, controls, scoreEl);
      const rootEl = el('div.bar.side-' + side, { style: { '--pc': p.color, '--pcd': p.dark }, 'data-seat': i }, inner);
      stage.appendChild(rootEl);
      return { root: rootEl, inner, side, scoreEl, statusEl, controls };
    });

    function relayout() {
      const W = stage.clientWidth;
      const H = stage.clientHeight;
      const B = Math.round(Math.min(104, Math.max(66, Math.min(W, H) * 0.12)));
      stage.style.setProperty('--bar', B + 'px');
      const has = { top: false, bottom: false, left: false, right: false };
      seats.forEach((s) => { has[s.side] = true; });
      center.style.top = (has.top ? B : 0) + 'px';
      center.style.bottom = (has.bottom ? B : 0) + 'px';
      center.style.left = (has.left ? B : 0) + 'px';
      center.style.right = (has.right ? B : 0) + 'px';
      seats.forEach((s) => {
        const r = s.root.style;
        const iw = (s.side === 'left' || s.side === 'right') ? H - (has.top ? B : 0) - (has.bottom ? B : 0) : W;
        s.inner.style.width = iw + 'px';
        s.inner.style.height = B + 'px';
        if (s.side === 'bottom') Object.assign(r, { left: '0px', right: '0px', bottom: '0px', height: B + 'px', top: '', width: '' });
        if (s.side === 'top') Object.assign(r, { left: '0px', right: '0px', top: '0px', height: B + 'px', bottom: '', width: '' });
        if (s.side === 'left' || s.side === 'right') {
          Object.assign(r, { top: (has.top ? B : 0) + 'px', height: iw + 'px', width: B + 'px', bottom: '' });
          r.left = s.side === 'left' ? '0px' : '';
          r.right = s.side === 'right' ? '0px' : '';
          s.inner.style.left = ((B - iw) / 2) + 'px';
          s.inner.style.top = ((iw - B) / 2) + 'px';
        }
      });
    }
    relayout();
    ctx.on(window, 'resize', relayout);
    ctx.center = center;
    ctx.bars = seats;
    return seats;
  }

  /* ---------------------------------------------------- Zonen-Layout (zones) */

  function buildZones(stage, players, ctx) {
    const defs = ZONES[players.length];
    const seats = players.map((p, i) => {
      const d = defs[i];
      const scoreEl = el('div.zone-score', { text: '' });
      const statusEl = el('div.zone-status');
      const body = el('div.zone-body');
      const head = el('div.zone-head', el('div.bar-name', el('span.seat-dot'), el('span', { text: p.name + (p.cpu ? ' 🤖' : '') })), statusEl, scoreEl);
      const inner = el('div.zone-inner' + (d.rot ? '.rot' : ''), body, head);
      const rootEl = el('div.zone', {
        style: { left: d.x * 100 + '%', top: d.y * 100 + '%', width: d.w * 100 + '%', height: d.h * 100 + '%', '--pc': p.color, '--pcd': p.dark },
        'data-seat': i,
      }, inner);
      stage.appendChild(rootEl);
      return { root: rootEl, inner, body, head, scoreEl, statusEl, rot: d.rot };
    });
    ctx.zones = seats;
    return seats;
  }

  /* -------------------------------------------------------------- Ergebnis */

  function showResult(game, players, result, stage) {
    if (!current || current.ctx.stage !== stage) return;
    const scores = result.scores || players.map(() => 0);
    let winners = result.winners;
    if (!winners) {
      const max = Math.max(...scores);
      winners = scores.map((s, i) => (s === max ? i : -1)).filter((i) => i >= 0);
    }
    const order = players.map((p, i) => i).sort((a, b) => {
      const wa = winners.includes(a) ? 1 : 0;
      const wb = winners.includes(b) ? 1 : 0;
      if (wa !== wb) return wb - wa;
      return scores[b] - scores[a];
    });
    const title = winners.length === 0 ? 'Unentschieden!'
      : winners.length === 1 ? players[winners[0]].name + ' gewinnt!'
        : (winners.length === players.length ? 'Unentschieden!' : winners.map((i) => players[i].name).join(' & ') + ' gewinnen!');
    U.sound('win');

    function panel(flip) {
      const again = el('button.btn.primary', { text: 'Nochmal', 'data-action': 'again' });
      again.addEventListener('click', () => { U.sound('tap'); startGame(game, players); });
      const menu = el('button.btn', { text: 'Menü', 'data-action': 'menu' });
      menu.addEventListener('click', () => { U.sound('tap'); showMenu(); });
      const change = el('button.btn', { text: 'Spieler ändern' });
      change.addEventListener('click', () => { U.sound('tap'); showSetup(game); });
      return el('div.result-panel' + (flip ? '.flip' : ''),
        el('div.result-title', { text: title }),
        result.note ? el('div.result-note', { text: result.note }) : null,
        players.length > 1 || result.scores ? el('ol.result-list', order.map((i) => el('li' + (winners.includes(i) ? '.win' : ''), { style: { '--pc': players[i].color } },
          el('span.seat-dot'), el('span.rn', { text: players[i].name + (players[i].cpu ? ' 🤖' : '') }),
          result.scores ? el('span.rs', { text: scores[i] + (result.unit ? ' ' + result.unit : '') }) : null))) : null,
        el('div.result-actions', again, change, menu));
    }
    const ov = el('div.overlay.result', { 'data-overlay': 'result' },
      players.length > 1 ? panel(true) : null,
      panel(false));
    stage.appendChild(ov);
  }

  function confirmExit(stage) {
    if (stage.querySelector('.overlay.confirm')) return;
    const keep = el('button.btn.primary', { text: 'Weiterspielen' });
    const leave = el('button.btn', { text: 'Zum Menü', 'data-action': 'leave' });
    const ov = el('div.overlay.confirm', el('div.result-panel', el('div.result-title', { text: 'Spiel beenden?' }), el('div.result-actions', keep, leave)));
    keep.addEventListener('click', () => ov.remove());
    leave.addEventListener('click', () => showMenu());
    stage.appendChild(ov);
  }

  window.Table = { register, boot, games, COLORS, showMenu };
})();
