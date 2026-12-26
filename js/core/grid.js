/*
 * Raster-Baustein für Puzzles:
 *  - Grid.view: zeichnet Steine in ein Gitter, bewegte Steine gleiten (Elemente werden per id wiederverwendet)
 *  - Grid.input: Tippen und Wischen, funktioniert auch in gedrehten Bereichen (Treffer über elementFromPoint)
 *  - Grid.gem: eigene Steine-Grafik in 7 Farben und Formen
 *  - Hilfen: Nachbarn, zusammenhängende Gruppen, Dreier-Reihen, Nachrutschen
 */
(function () {
  'use strict';
  const { el } = U;

  const GEM_COLORS = ['#ff4f6d', '#3da5ff', '#35d07f', '#ffc83d', '#b06bff', '#ff8a3d', '#22d3d3'];

  /** Ein Spielstein: farbige Form (k = 0..6), optional Text/Zusatzklasse. */
  function gemHtml(k, extra) {
    return '<span class="gem k' + k + '"' + (extra ? ' ' + extra : '') + '></span>';
  }

  function view(container, opts) {
    const o = opts || {};
    const board = el('div.gview');
    container.appendChild(board);
    const bg = el('div.gview-bg');
    board.appendChild(bg);
    const nodes = new Map();
    let rows = 0, cols = 0, cs = 0;

    function layout(R, C, W, H, pad) {
      const p = pad == null ? 0.04 : pad;
      cs = Math.floor(Math.min((W * (1 - p * 2)) / C, (H * (1 - p * 2)) / R));
      board.style.width = cs * C + 'px';
      board.style.height = cs * R + 'px';
      board.style.left = Math.round((W - cs * C) / 2 + (o.offsetX || 0)) + 'px';
      board.style.top = Math.round((H - cs * R) / 2 + (o.offsetY || 0)) + 'px';
      board.style.fontSize = cs * 0.42 + 'px';
      board.style.setProperty('--cs', cs + 'px');
      if (R !== rows || C !== cols) {
        rows = R; cols = C;
        if (o.bare) return cs;
        bg.replaceChildren();
        for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
          bg.appendChild(el('div.gcell', { 'data-r': r, 'data-c': c, style: { left: (c / C) * 100 + '%', top: (r / R) * 100 + '%', width: 100 / C + '%', height: 100 / R + '%' } }));
        }
      }
      return cs;
    }

    /** Abgeräumte Steine zersplittern in ihrer Farbe (nur mit opts.fx = ctx.fx). */
    function sparks(n) {
      const m = /gem k(\d)/.exec(n._key), c = m ? GEM_COLORS[+m[1]] : (/--g:([^";]+)/.exec(n._key) || [])[1] || '#fff';
      o.fx.burst(n, { n: 7, kind: 'shard', colors: [c, '#ffffff', c], size: Math.max(3, cs * 0.1), speed: cs * 5, gravity: [0, cs * 9], life: 0.5 });
    }

    /** items: [{ id, r, c, w?, h?, html?, text?, cls?, style? }] */
    function sync(items) {
      const seen = new Set();
      items.forEach((it) => {
        seen.add(it.id);
        let n = nodes.get(it.id);
        const fresh = !n;
        if (fresh) {
          n = el('div.gtile', { 'data-tid': it.id });
          nodes.set(it.id, n);
          board.appendChild(n);
          if (it.from) { n.style.left = it.from.c * cs + 'px'; n.style.top = it.from.r * cs + 'px'; }
          n.classList.add('enter');
        }
        n.dataset.r = it.r; n.dataset.c = it.c;
        const key = (it.html || '') + '|' + (it.text == null ? '' : it.text);
        if (n._key !== key) { n._key = key; if (it.html != null) n.innerHTML = it.html; else n.textContent = it.text == null ? '' : it.text; }
        n.className = 'gtile' + (it.cls ? ' ' + it.cls : '') + (fresh ? ' enter' : '');
        const place = () => {
          n.style.left = it.c * cs + 'px';
          n.style.top = it.r * cs + 'px';
          n.style.width = (it.w || 1) * cs + 'px';
          n.style.height = (it.h || 1) * cs + 'px';
        };
        if (fresh && it.from) requestAnimationFrame(() => requestAnimationFrame(place)); else place();
        if (it.style) for (const k in it.style) n.style.setProperty(k, it.style[k]);
      });
      for (const [id, n] of nodes) {
        if (seen.has(id)) continue;
        nodes.delete(id);
        if (o.fx && n._key) sparks(n);
        n.classList.add('leave');
        n.removeAttribute('data-r');
        setTimeout(() => n.remove(), 260);
      }
    }

    /** Verschmelzen: diese Steine gleiten nach (r, c) und verschwinden dort. Vor sync aufrufen. */
    function merge(ids, r, c) {
      ids.forEach((id) => {
        const n = nodes.get(id);
        if (!n) return;
        nodes.delete(id);
        n.classList.add('merge'); n.removeAttribute('data-r');
        n.style.left = c * cs + 'px'; n.style.top = r * cs + 'px';
        setTimeout(() => n.remove(), 170);
      });
    }

    return { board, bg, layout, sync, merge, get cs() { return cs; } };
  }

  /**
   * Tippen und Wischen. handlers: { tap(r, c, e), swipe(r, c, r2, c2) }.
   * Wischen meldet die Nachbarzelle, über die der Finger gezogen wurde.
   */
  function input(st, board, handlers) {
    const active = new Map();
    const cellOf = (x, y) => {
      const t = document.elementFromPoint(x, y);
      const c = t && t.closest('[data-r]');
      if (!c || !board.contains(c)) return null;
      return [+c.dataset.r, +c.dataset.c];
    };
    st.tap(board, (e) => {
      const cell = cellOf(e.clientX, e.clientY);
      if (!cell) return;
      active.set(e.pointerId, { cell, moved: false, x: e.clientX, y: e.clientY });
      if (handlers.down) handlers.down(cell[0], cell[1], e);
    });
    st.ctx.on(board, 'pointermove', (e) => {
      const a = active.get(e.pointerId);
      if (!a || a.moved || !handlers.swipe) return;
      if (Math.hypot(e.clientX - a.x, e.clientY - a.y) < 12) return;
      const cell = cellOf(e.clientX, e.clientY);
      if (!cell || (cell[0] === a.cell[0] && cell[1] === a.cell[1])) return;
      if (Math.abs(cell[0] - a.cell[0]) + Math.abs(cell[1] - a.cell[1]) !== 1) return;
      a.moved = true;
      if (!st.finished) handlers.swipe(a.cell[0], a.cell[1], cell[0], cell[1]);
    });
    const up = (e) => {
      const a = active.get(e.pointerId);
      if (!a) return;
      active.delete(e.pointerId);
      if (!a.moved && handlers.tap && !st.finished) handlers.tap(a.cell[0], a.cell[1], e);
    };
    st.ctx.on(board, 'pointerup', up);
    st.ctx.on(board, 'pointercancel', (e) => active.delete(e.pointerId));
  }

  /**
   * Wischrichtung über den ganzen Bereich (auch in gedrehten Bereichen richtig).
   * fn('up' | 'down' | 'left' | 'right'). Pfeiltasten funktionieren für den ersten Spieler.
   */
  function swipe(st, area, fn) {
    const starts = new Map();
    st.tap(area, (e) => { starts.set(e.pointerId, [e.clientX, e.clientY]); });
    const end = (e) => {
      const s0 = starts.get(e.pointerId);
      if (!s0) return;
      starts.delete(e.pointerId);
      const [dx, dy] = U.unrotate(e.clientX - s0[0], e.clientY - s0[1], st.zone ? st.zone.rot : 0);
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24 || st.finished) return;
      fn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    };
    st.ctx.on(area, 'pointerup', end);
    st.ctx.on(area, 'pointercancel', (e) => starts.delete(e.pointerId));
    if (st.pi === 0) {
      st.ctx.on(window, 'keydown', (e) => {
        const k = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
        if (k && !st.finished) { e.preventDefault(); fn(k); }
      });
    }
  }

  /** Platz über dem Feld für die Anzeige: keiner, wenn sie neben ein Feld der Breite bw passt. */
  function headroom(st, H, share, bw) {
    const root = st.zone.root, r = parseFloat(root.style.getPropertyValue('--hudr')) || 0;
    const beside = root.classList.contains('hud-side') && r && (st.body.clientWidth - bw) / 2 + r > 180;
    st.body.classList.toggle('hud-beside', !!beside);
    return beside ? 0 : H * share;
  }

  const N4 = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  function inside(g, r, c) { return r >= 0 && c >= 0 && r < g.length && c < g[0].length; }
  /** Zusammenhängende Gruppe gleicher Werte (same(a,b) vergleicht). */
  function group(g, r, c, same) {
    const eq = same || ((a, b) => a && b && a.k === b.k);
    const start = g[r][c];
    if (!start) return [];
    const seen = new Set([r + ',' + c]);
    const out = [[r, c]];
    for (let i = 0; i < out.length; i++) {
      const [a, b] = out[i];
      for (const [dr, dc] of N4) {
        const r2 = a + dr, c2 = b + dc;
        if (!inside(g, r2, c2) || seen.has(r2 + ',' + c2)) continue;
        if (eq(start, g[r2][c2])) { seen.add(r2 + ',' + c2); out.push([r2, c2]); }
      }
    }
    return out;
  }
  /** Alle waagerechten und senkrechten Reihen ab 3 gleichen. Gibt Liste von Reihen zurück. */
  function lines(g, min) {
    const m = min || 3;
    const R = g.length, C = g[0].length;
    const out = [];
    const same = (a, b) => a && b && a.k != null && a.k === b.k && !a.block && !b.block;
    for (let r = 0; r < R; r++) {
      let s = 0;
      for (let c = 1; c <= C; c++) {
        if (c < C && same(g[r][c], g[r][s])) continue;
        if (c - s >= m) out.push(Array.from({ length: c - s }, (_, i) => [r, s + i]));
        s = c;
      }
    }
    for (let c = 0; c < C; c++) {
      let s = 0;
      for (let r = 1; r <= R; r++) {
        if (r < R && same(g[r][c], g[s][c])) continue;
        if (r - s >= m) out.push(Array.from({ length: r - s }, (_, i) => [s + i, c]));
        s = r;
      }
    }
    return out;
  }
  /**
   * Lässt Steine nach unten rutschen. fixed(t) = Stein bleibt stehen und trennt die Spalte.
   * make(r, c) füllt leere Felder neu auf (optional).
   */
  function gravity(g, make, fixed) {
    const R = g.length, C = g[0].length;
    for (let c = 0; c < C; c++) {
      let bottom = R - 1;
      for (let r = R - 1; r >= -1; r--) {
        if (r === -1 || (g[r][c] && fixed && fixed(g[r][c]))) {
          // Abschnitt r+1 .. bottom zusammenschieben
          const items = [];
          for (let k = bottom; k > r; k--) if (g[k][c]) items.push(g[k][c]);
          for (let k = bottom, i = 0; k > r; k--, i++) g[k][c] = items[i] || null;
          if (make) for (let k = r + 1; k <= bottom; k++) if (!g[k][c]) g[k][c] = make(k, c);
          bottom = r - 1;
        }
      }
    }
  }

  let uid = 1;
  const id = () => uid++;

  window.Grid = { view, headroom, input, swipe, gemHtml, group, lines, gravity, inside, N4, id, GEM_COLORS };
})();
