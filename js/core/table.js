/*
 * Grundgerüst des Spieletischs:
 *  - Startmenü mit allen Spielen
 *  - Spielerwahl (1 bis 4, optional Computer-Gegner)
 *  - zwei Tisch-Layouts:
 *      'board' = gemeinsames Spielfeld in der Mitte, Spielerleisten an den Seiten (zum Spieler gedreht)
 *      'zones' = jeder Spieler hat einen eigenen Bereich, wie am Originaltisch: unten und oben in der Mitte,
 *                links und rechts um 90° gedreht; auf schmalen Bildschirmen übereinander
 *  - gemalte Kulisse, Material der Anzeigen und Logo je Spiel (js/art)
 *  - Punkte, Status, Ergebnis-Anzeige, Aufräumen von Timern und Listenern
 */
(function () {
  'use strict';
  const { el } = U;

  const COLORS = [
    { name: 'Rot', color: '#ec2f3f', dark: '#8f1020' },
    { name: 'Blau', color: '#2186f0', dark: '#0d4a9c' },
    { name: 'Grün', color: '#27b04b', dark: '#0f6a28' },
    { name: 'Gelb', color: '#ffc21a', dark: '#b37400' },
  ];

  // Sitzplätze für das Brett-Layout, im Uhrzeigersinn von unten
  const BOARD_SIDES = {
    1: ['bottom'],
    2: ['bottom', 'top'],
    3: ['bottom', 'left', 'top'],
    4: ['bottom', 'left', 'top', 'right'],
  };

  /**
   * Bereiche für das Zonen-Layout in Pixeln, rot = Drehung in Grad.
   * Breiter Tisch: Mitte unten und oben, dazu die Seiten. Freie Seiten werden zu Schmuckflächen (free).
   */
  function zoneRects(n, W, H, full) {
    const wide = W >= H * 1.4;
    const stack = [{ x: 0, y: H / 2, w: W, h: H / 2, rot: 0 }, { x: 0, y: 0, w: W, h: H / 2, rot: 180 }];
    if (n === 1) return { z: [{ x: 0, y: 0, w: W, h: H, rot: 0 }], free: [] };
    if (n === 2) {
      const cw = Math.round(Math.max(H * 1.15, W * 0.62)), sw = (W - cw) / 2;
      if (!wide || full || sw < 90) return { z: stack, free: [] };
      return { z: stack.map((r) => Object.assign(r, { x: sw, w: cw })), free: [{ x: 0, y: 0, w: sw, h: H, rot: 90 }, { x: W - sw, y: 0, w: sw, h: H, rot: -90 }] };
    }
    if (wide) {
      const sw = Math.round(Math.min(W * 0.29, H * 0.54)), cw = W - 2 * sw;
      const L = { x: 0, y: 0, w: sw, h: H, rot: 90 }, R = { x: W - sw, y: 0, w: sw, h: H, rot: -90 };
      const m = stack.map((r) => Object.assign(r, { x: sw, w: cw }));
      return n === 3 ? { z: [m[0], L, m[1]], free: [R] } : { z: [m[0], L, m[1], R], free: [] };
    }
    const w = W / 2, h = H / 2;
    if (n === 3) return { z: [{ x: 0, y: h, w, h, rot: 0 }, { x: w, y: h, w, h, rot: 0 }, { x: 0, y: 0, w: W, h, rot: 180 }], free: [] };
    return { z: [{ x: 0, y: h, w, h, rot: 0 }, { x: w, y: h, w, h, rot: 0 }, { x: w, y: 0, w, h, rot: 180 }, { x: 0, y: 0, w, h, rot: 180 }], free: [] };
  }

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
      el('p.menu-sub', { text: games.length + ' Spiele · bis zu 4 Spieler an einem Bildschirm' }),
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
    const stage = el('div.stage.lay-' + (game.layout || 'board') + (players.length === 1 ? '.solo' : ''), { 'data-game': game.id, style: { '--accent': game.accent || '#7c5cff' } });
    const sceneEl = el('canvas.scene');
    stage.appendChild(sceneEl);
    root.appendChild(stage);
    Themes.apply(stage, game.id);
    Sym.installSet(game.id);
    /** Kulisse neu malen; beim Ziehen am Fenster erst, wenn es ruht. */
    let sceneTimer = 0;
    const scene = (geo, now) => {
      clearTimeout(sceneTimer);
      const go = () => Scenes.paint(sceneEl, game.id, geo);
      if (now) go(); else sceneTimer = setTimeout(go, 160);
    };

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
      setScore(i, v) { const s = seats[i]; if (s) s.scoreEl.innerHTML = Sym.rich(v == null ? '' : v); },
      setStatus(i, text) { const s = seats[i]; if (s) s.statusEl.innerHTML = Sym.rich(text || ''); },
      setActive(i) {
        seats.forEach((s, k) => s.root.classList.toggle('active', k === i));
      },
      /** Zentrale Meldung, die für alle lesbar ist (kurz eingeblendet). */
      toast(text, ms, bild) {
        const html = (bild ? Sym.h(bild) + ' ' : '') + Sym.rich(text);
        const t = el('div.toast', el('div', { html }), seatsTop() ? el('div.flip', { html }) : null);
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
    if (layout === 'zones') seats = buildZones(stage, players, ctx, scene, game);
    else seats = buildBoard(stage, players, ctx, scene, game);

    function seatsTop() { return players.length > 1; }

    // Menü-Knopf
    const exitBtn = el('button.exit-btn' + (layout === 'zones' && players.length > 1 ? '.mid' : ''), { text: '✕', title: 'Spiel beenden', 'data-action': 'exit' });
    exitBtn.addEventListener('click', () => confirmExit(stage, game, players));
    stage.appendChild(exitBtn);

    current = {
      game, ctx,
      destroy() {
        over = true;
        clearTimeout(sceneTimer);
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

  function buildBoard(stage, players, ctx, scene, game) {
    const sides = BOARD_SIDES[players.length];
    const center = el('div.center');
    stage.appendChild(center);
    const marks = ['a', 'b'].map((k) => el('div.corner-logo.' + k, { html: Themes.logo(game.id) }));
    marks.forEach((m) => stage.insertBefore(m, center));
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

    function relayout(ev) {
      const W = stage.clientWidth;
      const H = stage.clientHeight;
      const B = Math.round(Math.min(104, Math.max(66, Math.min(W, H) * 0.12)));
      stage.style.setProperty('--bar', B + 'px');
      const has = { top: false, bottom: false, left: false, right: false };
      seats.forEach((s) => { has[s.side] = true; });
      // Auf breiten Tischen gehen die Seitenleisten über die volle Höhe, sonst die Leisten unten und oben über die volle Breite
      const tall = has.left && W > H * 1.2, L = tall ? B : 0, R = tall && has.right ? B : 0;
      center.style.top = (has.top ? B : 0) + 'px';
      center.style.bottom = (has.bottom ? B : 0) + 'px';
      center.style.left = (has.left ? B : 0) + 'px';
      center.style.right = (has.right ? B : 0) + 'px';
      seats.forEach((s) => {
        const r = s.root.style;
        const iw = (s.side === 'left' || s.side === 'right') ? H - (!tall && has.top ? B : 0) - (!tall && has.bottom ? B : 0) : W - L - R;
        s.inner.style.width = iw + 'px';
        s.inner.style.height = B + 'px';
        if (s.side === 'bottom') Object.assign(r, { left: L + 'px', right: R + 'px', bottom: '0px', height: B + 'px', top: '', width: '' });
        if (s.side === 'top') Object.assign(r, { left: L + 'px', right: R + 'px', top: '0px', height: B + 'px', bottom: '', width: '' });
        if (s.side === 'left' || s.side === 'right') {
          Object.assign(r, { top: (!tall && has.top ? B : 0) + 'px', height: iw + 'px', width: B + 'px', bottom: '' });
          r.left = s.side === 'left' ? '0px' : '';
          r.right = s.side === 'right' ? '0px' : '';
          s.inner.style.left = ((B - iw) / 2) + 'px';
          s.inner.style.top = ((iw - B) / 2) + 'px';
        }
      });
      stage.style.setProperty('--exx', (tall ? B + 8 : 8) + 'px');
      stage.style.setProperty('--exy', (tall ? B + 8 : 8) + 'px');
      const cw = W - (has.left ? B : 0) - (has.right ? B : 0), ch = H - (has.top ? B : 0) - (has.bottom ? B : 0);
      // Logos in den freien Ecken neben dem Spielfeld
      const room = (cw - Math.min(cw, ch)) / 2;
      marks.forEach((m, i) => {
        const w = Math.min(room * 0.72, H * 0.3);
        m.hidden = room < 110 || (i === 1 && players.length < 2);
        Object.assign(m.style, { width: w + 'px', left: '', right: '', top: '', bottom: '' });
        const off = room * 0.08 + (has.left ? B : 0), up = B + H * 0.02;
        if (i === 0) Object.assign(m.style, { left: off + 'px', bottom: up + 'px' }); else Object.assign(m.style, { right: off + 'px', top: up + 'px' });
      });
      scene({ W, H, panels: [{ x: 0, y: 0, w: W, h: H, rot: 0, seat: 0 }], board: { cx: (has.left ? B : 0) + cw / 2, cy: (has.top ? B : 0) + ch / 2, s: Math.min(cw, ch), w: cw, h: ch } }, !ev);
    }
    relayout();
    ctx.on(window, 'resize', relayout);
    ctx.center = center;
    ctx.bars = seats;
    return seats;
  }

  /* ---------------------------------------------------- Zonen-Layout (zones) */

  function buildZones(stage, players, ctx, scene, game) {
    const theme = Themes.get(game.id);
    const seats = players.map((p, i) => {
      const scoreEl = el('div.zone-score', { text: '' });
      const statusEl = el('div.zone-status');
      const body = el('div.zone-body');
      const head = el('div.zone-head', el('div.bar-name', el('span.seat-dot'), el('span', { text: p.name + (p.cpu ? ' 🤖' : '') })), statusEl, scoreEl);
      const inner = el('div.zone-inner', body, head);
      const rootEl = el('div.zone', { style: { '--pc': p.color, '--pcd': p.dark }, 'data-seat': i }, inner);
      stage.appendChild(rootEl);
      return { root: rootEl, inner, body, head, scoreEl, statusEl, rot: 0 };
    });
    const free = [];

    function relayout(ev) {
      const W = stage.clientWidth, H = stage.clientHeight;
      const g = zoneRects(players.length, W, H, theme.full);
      const put = (node, r) => Object.assign(node.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
      const turn = (node, r) => {
        const side = Math.abs(r.rot) === 90, w = side ? r.h : r.w, h = side ? r.w : r.h;
        Object.assign(node.style, { width: w + 'px', height: h + 'px', left: (r.w - w) / 2 + 'px', top: (r.h - h) / 2 + 'px', transform: r.rot ? 'rotate(' + r.rot + 'deg)' : '' });
        return [w, h];
      };
      seats.forEach((s, i) => {
        const r = g.z[i];
        s.rot = r.rot;
        put(s.root, r);
        const [w, h] = turn(s.inner, r);
        // Anzeige neben dem Spielfeld, wenn der Bereich breit genug ist, sonst als Leiste unten
        const hud = Math.round(Math.min(170, Math.max(92, h * 0.2 + 46)));
        const sym = !theme.full && w - 2 * hud >= h * 1.12, one = !theme.full && w - hud >= h * 1.05;
        s.root.classList.toggle('hud-side', sym || one);
        s.root.style.setProperty('--hud', hud + 'px');
        s.root.style.setProperty('--hudr', (sym ? hud : 0) + 'px');
        s.root.classList.toggle('small', h < 300 || w < 460);
      });
      free.splice(0).forEach((n) => n.remove());
      g.free.forEach((r) => {
        const inner = el('div.free-inner', el('div', { html: Themes.logo(game.id) }), el('p', el('b', { text: 'Platz frei' }), 'Beim nächsten Spiel mitmachen'));
        const n = el('div.free-panel', inner);
        put(n, r); turn(inner, r);
        stage.insertBefore(n, seats[0].root);
        free.push(n);
      });
      stage.style.setProperty('--tw', Math.min(520, g.z[0].w * 0.6) + 'px');
      scene({ W, H, panels: g.z.map((r, i) => Object.assign({ seat: i }, r)).concat(g.free.map((r) => Object.assign({ seat: null }, r))), board: { cx: W / 2, cy: H / 2, s: Math.min(W, H) } }, !ev);
    }
    relayout();
    ctx.on(window, 'resize', relayout);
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
