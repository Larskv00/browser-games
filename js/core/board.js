/* Brett-Baustein: SVG-Helfer und Würfelanzeige für rundenbasierte Brettspiele. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';

  /** SVG-Element: s('circle', {cx, cy, r, class}, kinder...) */
  function s(tag, attrs, ...children) {
    const node = document.createElementNS(NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'text') node.textContent = v;
        else if (k === 'style' && typeof v === 'object') Object.entries(v).forEach(([sk, sv]) => node.style.setProperty(sk, sv));
        else node.setAttribute(k, v);
      }
    }
    for (const c of children.flat()) if (c != null && c !== false) node.appendChild(c);
    return node;
  }

  /** Großes SVG, das die Mitte füllt. */
  function svg(viewBox, cls) {
    return s('svg', { viewBox, class: 'bsvg' + (cls ? ' ' + cls : ''), preserveAspectRatio: 'xMidYMid meet' });
  }

  /** Würfelreihe für eine Spielerleiste. */
  function diceRow(values, opts) {
    const o = opts || {};
    return U.el('div.b-dice', values.map((v, i) => {
      const d = Dice.dieEl(v, { rolling: o.rolling, color: o.color });
      if (o.used && o.used[i]) d.classList.add('used');
      return d;
    }));
  }

  /** Abstand in Feldern zwischen zwei Punkten im Raster. */
  const manhattan = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);

  /**
   * Figur läuft sichtbar: node steht schon am Ziel (transform-Attribut), pts sind die Stationen [x, y] in Brett-Einheiten.
   * o: { ms je Schritt, hop: Sprunghöhe, tail: Zusatz im transform, z. B. ' rotate(90deg)' }
   */
  function walk(node, pts, o) {
    if (!node || !node.animate || pts.length < 2 || Fx.calm()) return 0;
    const q = o || {}, step = q.ms || 110, hop = q.hop == null ? 0.35 : q.hop, tail = q.tail || '', T = Math.min(1400, step * (pts.length - 1));
    const at = (x, y) => 'translate(' + x + 'px,' + y + 'px)' + tail;
    const kf = [];
    pts.forEach((p, i) => {
      kf.push({ transform: at(p[0], p[1]), offset: i / (pts.length - 1), easing: 'ease-out' });
      if (hop && i < pts.length - 1) kf.push({ transform: at((p[0] + pts[i + 1][0]) / 2, (p[1] + pts[i + 1][1]) / 2 - hop), offset: (i + 0.5) / (pts.length - 1), easing: 'ease-in' });
    });
    if (node.parentNode) node.parentNode.appendChild(node);
    node.animate(kf, { duration: T });
    return T;
  }

  window.Brett = { walk, s, svg, diceRow, manhattan };
})();
