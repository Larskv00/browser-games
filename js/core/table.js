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
 *  - mehrere Runden hintereinander (js/core/rounds.js), Bestenliste (js/core/best.js), Effekte (js/core/effects.js)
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
  let leaveScreen = null; // räumt Menü oder Spielerwahl auf
  const setupMemory = {}; // letzte Auswahl pro Spiel

  function register(game) { games.push(game); }

  function boot(rootEl) {
    root = rootEl;
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    const hash = decodeURIComponent(location.hash.slice(1));
    const g = games.find((x) => x.id === hash);
    if (g) showSetup(g); else showMenu();
  }

  /* ------------------------------------------------------ Menü und Spielerwahl */

  function showMenu() {
    stopCurrent();
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    root.innerHTML = '';
    leaveScreen = Menu.menu(root, games, showSetup, toggleFullscreen);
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

  function showSetup(game) {
    stopCurrent();
    history.replaceState(null, '', '#' + game.id);
    root.innerHTML = '';
    const mem = setupMemory[game.id] || {
      count: Math.max(game.minPlayers, Math.min(game.defaultPlayers || 2, game.maxPlayers)),
      cpu: [false, false, false, false],
      rounds: Rounds.get(game.id).def,
    };
    setupMemory[game.id] = mem;
    leaveScreen = Menu.setup(root, game, mem, COLORS, () => startGame(game, COLORS.slice(0, mem.count).map((c, i) => (
      { index: i, name: c.name, color: c.color, dark: c.dark, cpu: !!(game.cpu && mem.cpu[i]) })), null, mem.rounds), showMenu);
  }

  /* ------------------------------------------------------------- Spielstart */

  /** series = laufende Serie (nächste Runde) oder null für eine neue über `rounds` Runden. */
  function startGame(game, players, series, rounds) {
    stopCurrent();
    series = series || Rounds.create(game, players, rounds);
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
    // letzter Tipp: dort sprühen bei Erfolg die Funken
    const last = { x: 0, y: 0, t: -1e9 };
    const seatColor = (node) => { const s = node && node.closest && node.closest('[data-seat]'); return s && players[+s.dataset.seat] ? players[+s.dataset.seat].color : '#ffffff'; };
    const touch = (e) => {
      const b = stage.getBoundingClientRect();
      last.x = e.clientX - b.left; last.y = e.clientY - b.top; last.t = performance.now(); last.c = seatColor(e.target);
      Fx.ring(stage, last.x, last.y, last.c);
    };
    stage.addEventListener('pointerdown', touch, true);
    const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;

    const ctx = {
      game, players, stage, seed,
      rng: U.rng(seed),
      /** Runde (ab 1) und Rundenzahl dieser Serie, Punkte aus den Runden davor. */
      round: series.round, rounds: series.n, totals: series.totals.slice(),
      /** Wer beginnt: in der ersten Runde ausgelost, danach reihum. */
      starter() {
        if (series.first == null) series.first = Math.floor(Math.random() * players.length);
        return (series.first + series.round - 1) % players.length;
      },
      sound(name) {
        U.sound(name);
        if (over) return;
        const fresh = performance.now() - last.t < 220;
        if (name === 'good' && fresh) Fx.burst(stage, last.x, last.y, { n: 12, kind: 'star', colors: ['#fff6b0', '#ffd21c', last.c], size: 6, speed: 230, gravity: [0, 200], life: 0.55 });
        if (name === 'boom') { if (fresh) Fx.burst(stage, last.x, last.y, { n: 18, colors: ['#ffd21c', '#ff8a2a', '#ff4a2a', '#5a5a66'], size: 7, speed: 340, glow: 60 }); Fx.shake(ctx.shaker); }
      },
      /**
       * Effekte an einem Element oder an [x, y] der Bühne:
       * burst(wo, Optionen), pop(wo, Text, Optionen), shake(Element), banner(Text, Zusatz)
       */
      fx: {
        burst(w, o) { const [x, y] = Array.isArray(w) ? w : Fx.at(stage, w); Fx.burst(stage, x, y, o); },
        pop(w, text, o) {
          const [x, y] = Array.isArray(w) ? w : Fx.at(stage, w), s = !Array.isArray(w) && w.closest('[data-seat]');
          Fx.pop(stage, x, y, text, Object.assign({ rot: s ? seatRot(+s.dataset.seat) : 0 }, o));
        },
        shake: Fx.shake, bump: Fx.bump,
        banner(text, sub, ms) { Fx.banner(stage, text, sub, players.length > 1, ms); },
        flip: Fx.flip,
        /** Zeichenfunktion eines Kartenspiels umhüllen, damit Karten fliegen (siehe Fx.cards). */
        cards: (draw, deck) => Fx.cards(stage, draw, deck),
        coins: (a, b, o) => Fx.coins(stage, a, b, o),
      },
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
      setScore(i, v) {
        const s = seats[i];
        if (!s || s.shown === v) return;
        s.scoreEl.innerHTML = Sym.rich(v == null ? '' : v);
        const num = typeof v === 'number' ? v : /^\d+(?!.*Schritte)/.test(v || '') ? parseInt(v, 10) : null;
        if (num != null && s.num != null) gain(s, num - s.num);
        s.shown = v; s.num = num;
      },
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
        setTimeout(() => showResult(game, players, result || {}, stage, series), 650);
      },
      /** Zugzeit in der Leiste eines Platzes. Ein neuer Aufruf ersetzt den alten, turnTimer(null) hält an. */
      turnTimer(i, seconds, onEnd) {
        if (turn) { turn.dead = true; turn.bar.remove(); turn = null; }
        const s = i == null ? null : seats[i];
        if (!s) return;
        const t = turn = { bar: el('div.turn-bar', el('i')), end: performance.now() + seconds * 1000, dead: false };
        s.inner.appendChild(t.bar);
        const step = () => {
          if (t.dead || over || !t.bar.isConnected) return;
          const left = Math.max(0, t.end - performance.now());
          t.bar.firstChild.style.transform = 'scaleX(' + left / seconds / 1000 + ')';
          t.bar.classList.toggle('low', left < 4000);
          if (left > 0) { requestAnimationFrame(step); return; }
          t.bar.remove(); turn = null; onEnd();
        };
        step();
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

    let seats = [], turn = null;
    const layout = game.layout || 'board';
    if (layout === 'zones') seats = buildZones(stage, players, ctx, scene, game);
    else seats = buildBoard(stage, players, ctx, scene, game);

    function seatsTop() { return players.length > 1; }
    /** Blickrichtung eines Platzes in Grad. */
    function seatRot(i) { const s = seats[i]; return !s ? 0 : layout === 'zones' ? s.rot : { bottom: 0, top: 180, left: 90, right: -90 }[s.side]; }
    ctx.seatRot = seatRot;
    ctx.shaker = ctx.center || stage;
    /** Zugewinn neben der Punktzahl zeigen; schnelle Folgen werden zusammengezählt. */
    function gain(s, d) {
      if (!d) return;
      s.gain = (s.gain || 0) + d;
      if (s.gainTimer) return;
      s.gainTimer = setTimeout(() => {
        s.gainTimer = 0;
        const g = Math.round(s.gain * 10) / 10; s.gain = 0;
        if (!g || !stage.isConnected || Fx.calm()) return;
        Fx.bump(s.scoreEl);
        const n = el('span.gain' + (g < 0 ? '.minus' : ''), { text: (g > 0 ? '+' : '−') + Math.abs(g), style: { left: s.scoreEl.offsetLeft + s.scoreEl.offsetWidth / 2 + 'px', top: s.scoreEl.offsetTop + 'px' } });
        s.scoreEl.parentNode.appendChild(n);
        setTimeout(() => n.remove(), 1100);
      }, 90);
    }
    // Rundenzähler am Platz und Ansage
    const wins = series.cfg.kind === 'wins';
    if (series.n > 1 || series.round > 1) {
      seats.forEach((s, i) => s.scoreEl.before(el('div.seat-round', el('span', { text: series.n > 1 ? 'Runde ' + series.round + '/' + series.n : 'Siege' }),
        wins ? el('b', { rich: series.wins[i] + ' 🏆' }) : el('b', { text: Best.num(series.totals[i]) }))));
      Fx.banner(stage, 'Runde ' + series.round, series.n > 1 ? 'von ' + series.n : '', players.length > 1);
    }

    // Menü-Knopf
    const exitBtn = el('button.exit-btn' + (layout === 'zones' && players.length > 1 ? '.mid' : ''), { text: '✕', title: 'Spiel beenden', 'data-action': 'exit' });
    exitBtn.addEventListener('click', () => confirmExit(stage, game, players, series.step));
    stage.appendChild(exitBtn);

    current = {
      game, ctx,
      get instance() { return instance; },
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
    if (leaveScreen) { leaveScreen(); leaveScreen = null; }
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
        el('div.bar-name', el('span.seat-dot'), el('span', { rich: p.name + (p.cpu ? ' 🤖' : '') })),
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
      // Schmale Handys: Name und Punkte oben, Karten und Knöpfe darunter
      const slim = W < 620 && !has.left, Q = slim ? B + 34 : B;
      stage.classList.toggle('slim', slim);
      // Auf breiten Tischen gehen die Seitenleisten über die volle Höhe, sonst die Leisten unten und oben über die volle Breite
      const tall = has.left && W > H * 1.2, L = tall ? B : 0, R = tall && has.right ? B : 0;
      center.style.top = (has.top ? Q : 0) + 'px';
      center.style.bottom = (has.bottom ? Q : 0) + 'px';
      center.style.left = (has.left ? B : 0) + 'px';
      center.style.right = (has.right ? B : 0) + 'px';
      seats.forEach((s) => {
        const r = s.root.style;
        const iw = (s.side === 'left' || s.side === 'right') ? H - (!tall && has.top ? B : 0) - (!tall && has.bottom ? B : 0) : W - L - R;
        s.inner.style.width = iw + 'px';
        s.inner.style.height = (s.side === 'top' || s.side === 'bottom' ? Q : B) + 'px';
        if (s.side === 'bottom') Object.assign(r, { left: L + 'px', right: R + 'px', bottom: '0px', height: Q + 'px', top: '', width: '' });
        if (s.side === 'top') Object.assign(r, { left: L + 'px', right: R + 'px', top: '0px', height: Q + 'px', bottom: '', width: '' });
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
      const cw = W - (has.left ? B : 0) - (has.right ? B : 0), ch = H - (has.top ? Q : 0) - (has.bottom ? Q : 0);
      // Logos in den freien Ecken neben dem Spielfeld
      const room = (cw - Math.min(cw, ch * (Themes.get(game.id).ratio || 1))) / 2;
      marks.forEach((m, i) => {
        const w = Math.min(room * 0.72, H * 0.3);
        m.hidden = room < 110 || (i === 1 && players.length < 2);
        Object.assign(m.style, { width: w + 'px', left: '', right: '', top: '', bottom: '' });
        const off = room * 0.08 + (has.left ? B : 0), up = Q + H * 0.02;
        if (i === 0) Object.assign(m.style, { left: off + 'px', bottom: up + 'px' }); else Object.assign(m.style, { right: off + 'px', top: up + 'px' });
      });
      scene({ W, H, panels: [{ x: 0, y: 0, w: W, h: H, rot: 0, seat: 0 }], board: { cx: (has.left ? B : 0) + cw / 2, cy: (has.top ? Q : 0) + ch / 2, s: Math.min(cw, ch), w: cw, h: ch } }, !ev);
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
      const head = el('div.zone-head', el('div.bar-name', el('span.seat-dot'), el('span', { rich: p.name + (p.cpu ? ' 🤖' : '') })), statusEl, scoreEl);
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

  function showResult(game, players, result, stage, series) {
    if (!current || current.ctx.stage !== stage) return;
    const n = players.length, has = !!result.scores, scores = result.scores || players.map(() => 0);
    const best = (v) => { const m = Math.max(...v); return v.map((x, i) => (x === m ? i : -1)).filter((i) => i >= 0); };
    const roundWinners = result.winners || best(scores);
    Rounds.book(series, has ? scores : null, n > 1 || result.winners ? roundWinners : []);
    const sum = series.cfg.kind === 'sum', multi = series.n > 1, last = series.round >= series.n;
    // Wertung: einzelne Runde nach Spielregel, mehrere Runden nach Gesamtpunkten oder Siegen
    const value = !multi ? scores : sum ? series.totals : series.wins;
    const winners = !multi ? roundWinners : best(value);
    const order = players.map((p, i) => i).sort((a, b) => ((winners.includes(b) ? 1 : 0) - (winners.includes(a) ? 1 : 0)) || value[b] - value[a] || scores[b] - scores[a]);
    const who = (w) => (w.length === 0 || (w.length === n && n > 1) ? 'Unentschieden!' : w.length === 1 ? players[w[0]].name + ' gewinnt!' : w.map((i) => players[i].name).join(' & ') + ' gewinnen!');
    const title = !last ? 'Runde ' + series.round + ' von ' + series.n : n === 1 ? (multi ? 'Alle Runden geschafft' : 'Runde beendet') : who(winners);
    const sub = !last && n > 1 ? (roundWinners.length === 1 ? players[roundWinners[0]].name + ' holt die Runde.' : roundWinners.length ? 'Gleichstand in dieser Runde.' : 'Unentschieden in dieser Runde.') : '';
    U.sound('win');
    if (last) Fx.confetti(stage, winners.length && winners.length < n ? winners.map((i) => players[i].color) : []);

    const unit = result.unit ? ' ' + result.unit : '';
    const ov = el('div.overlay.result', { 'data-overlay': last ? 'result' : 'round' });
    const saved = {}; // Eintrag je Spieler
    const go = (fn) => () => { U.sound('tap'); fn(); };
    const btn = (cls, text, act, fn) => { const b = el('button.btn' + cls, { text, 'data-action': act }); b.addEventListener('click', go(fn)); return b; };
    const nextRound = (more) => { series.n += more; series.round++; startGame(game, players, series); };

    /** Knopf zum Eintragen in die Bestenliste, auf beiden Tischseiten gleich. */
    function enterBtn(i, flip) {
      if (!last || !series.cfg.best || players[i].cpu) return null;
      const pts = Math.round(value[i]), p = Best.place(game.id, series.n, pts);
      if (!saved[i] && !p) return null;
      const b = el('button.btn.enter' + (saved[i] ? '.done' : '.primary'), { text: saved[i] ? 'Eingetragen' : 'Eintragen', 'data-action': 'enter', 'data-p': i });
      b.addEventListener('click', go(() => {
        if (saved[i]) { Best.open(stage, game, { rounds: series.n, flip, mark: saved[i] }); return; }
        Best.entry(stage, game, { player: players[i], score: pts, unit: result.unit, rounds: series.n, flip, done(e) { saved[i] = e; draw(); Best.open(stage, game, { rounds: series.n, flip, mark: e }); } });
      }));
      return b;
    }
    function panel(flip) {
      const li = (i, k) => el('li' + (winners.includes(i) && (last || n > 1) ? '.win' : ''), { style: { '--pc': players[i].color, '--i': k } },
        el('span.seat-dot'), el('span.rn', { rich: players[i].name + (players[i].cpu ? ' 🤖' : '') }),
        multi && sum && has ? el('span.rp', { text: (scores[i] < 0 ? '−' : '+') + Best.num(Math.abs(scores[i])) }) : null,
        multi ? el('span.rs', { rich: sum ? Best.num(series.totals[i]) + unit : series.wins[i] + ' 🏆' })
          : has ? el('span.rs', { text: Best.num(scores[i]) + unit }) : null,
        !multi && !sum && series.round > 1 ? el('span.rp', { rich: series.wins[i] + ' 🏆' }) : null,
        enterBtn(i, flip));
      const acts = !last ? [btn('.primary', 'Nächste Runde', 'next', () => nextRound(0))] : [
        btn('.primary', 'Nochmal', 'again', () => { if (!multi && !sum) nextRound(1); else startGame(game, players, null, series.step); }),
        sum || multi ? btn('', 'Weiter: +' + Rounds.word(series.step), 'more', () => nextRound(series.step)) : null,
        series.cfg.best ? btn('', 'Bestenliste', 'best', () => Best.open(stage, game, { rounds: series.n, flip })) : null,
        btn('', 'Spieler ändern', 'players', () => showSetup(game))];
      acts.push(btn('', 'Menü', 'menu', showMenu));
      return el('div.result-panel' + (flip ? '.flip' : ''),
        el('div.result-title', { text: title }),
        sub || result.note ? el('div.result-note', { text: [sub, result.note].filter(Boolean).join(' ') }) : null,
        n > 1 || has ? el('ol.result-list' + (n > 2 ? '.many' : ''), order.map(li)) : null,
        el('div.result-actions', acts));
    }
    function draw() { ov.replaceChildren(...(n > 1 ? [panel(true)] : []), panel(false)); }
    draw();
    stage.appendChild(ov);
    // Spielt nur der Computer, geht es von allein weiter
    if (!last && players.every((p) => p.cpu)) setTimeout(() => { if (ov.isConnected) nextRound(0); }, 2500);
  }

  function confirmExit(stage, game, players, rounds) {
    if (stage.querySelector('.overlay.confirm')) return;
    const keep = el('button.btn.primary', { text: 'Weiterspielen' });
    const again = el('button.btn', { text: 'Neu anfangen', 'data-action': 'restart' });
    const leave = el('button.btn', { text: 'Zum Menü', 'data-action': 'leave' });
    const ov = el('div.overlay.confirm', el('div.result-panel', el('div.result-title', { text: 'Spiel beenden?' }), el('div.result-actions', keep, again, leave)));
    keep.addEventListener('click', () => ov.remove());
    again.addEventListener('click', () => startGame(game, players, null, rounds));
    leave.addEventListener('click', () => showMenu());
    stage.appendChild(ov);
  }

  window.Table = { register, boot, games, COLORS, showMenu, start: startGame, current: () => current };
})();
