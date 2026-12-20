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

  window.Brett = { s, svg, diceRow, manhattan };
})();
