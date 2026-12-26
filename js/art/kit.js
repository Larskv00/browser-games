/*
 * Kit: gezeichnete Spielsteine und Oberflächen für die SVG-Bretter.
 * Verläufe und Texturen werden einmal je SVG in <defs> angelegt und dann wiederverwendet.
 */
(function () {
  'use strict';
  const { s } = Brett;
  let uid = 0;
  const strip = (u) => u.replace(/^url\("?/, '').replace(/"?\)$/, '');

  function def(svg, key, make) {
    if (!svg._kit) { svg._kit = {}; svg._defs = s('defs'); svg.insertBefore(svg._defs, svg.firstChild); }
    if (!svg._kit[key]) { const id = 'kit' + (++uid); const n = make(); n.setAttribute('id', id); svg._defs.appendChild(n); svg._kit[key] = 'url(#' + id + ')'; }
    return svg._kit[key];
  }
  const stops = (cs) => cs.map((c, i) => { const [col, at] = Array.isArray(c) ? c : [c, cs.length > 1 ? i / (cs.length - 1) : 0]; return s('stop', { offset: at, 'stop-color': col }); });
  /** Textur als Füllung: size = Kantenlänge einer Kachel in Brett-Einheiten, tint = Farbschleier darüber. */
  const tex = (svg, name, size, tint) => def(svg, 't' + name + size + (tint || ''), () => s('pattern', { patternUnits: 'userSpaceOnUse', width: size, height: size },
    s('image', { href: strip(Art.url(name)), width: size, height: size, preserveAspectRatio: 'none' }), tint ? s('rect', { width: size, height: size, fill: tint }) : null));
  const lin = (svg, cs, x2, y2) => def(svg, 'l' + JSON.stringify(cs) + x2 + y2, () => s('linearGradient', { x1: 0, y1: 0, x2: x2 == null ? 0 : x2, y2: y2 == null ? 1 : y2 }, ...stops(cs)));
  const rad = (svg, cs, cx, cy, r) => def(svg, 'r' + JSON.stringify(cs) + cx + cy + r, () => s('radialGradient', { cx: cx == null ? 0.36 : cx, cy: cy == null ? 0.28 : cy, r: r || 0.8 }, ...stops(cs)));
  const L = (c, a) => Art.lighter(c, a), D = (c, a) => Art.darker(c, a);
  const shine = (svg) => rad(svg, [['rgba(255,255,255,.95)', 0], ['rgba(255,255,255,0)', 1]], 0.5, 0.5, 0.5);
  const shade = (svg) => rad(svg, [['rgba(0,0,0,.55)', 0], ['rgba(0,0,0,.4)', 0.55], ['rgba(0,0,0,0)', 1]], 0.5, 0.5, 0.5);
  const shadow = (svg, r, dy) => s('ellipse', { cx: r * 0.1, cy: r * (dy == null ? 0.22 : dy), rx: r * 1.22, ry: r * 1.18, fill: shade(svg) });

  /** Glänzende Kugel. */
  function ball(svg, r, c, cls) {
    return [shadow(svg, r), s('circle', { r, class: cls, fill: rad(svg, [[L(c, 0.62), 0], [L(c, 0.18), 0.28], [c, 0.55], [D(c, 0.62), 1]]) }),
      s('ellipse', { cx: -r * 0.34, cy: -r * 0.42, rx: r * 0.32, ry: r * 0.22, fill: shine(svg), transform: 'rotate(-35 ' + -r * 0.34 + ' ' + -r * 0.42 + ')' }),
      s('ellipse', { cx: r * 0.2, cy: r * 0.58, rx: r * 0.42, ry: r * 0.2, fill: L(c, 0.5), opacity: 0.28 })];
  }
  /** Gedrechselter Brettstein mit Rillen. */
  function checker(svg, r, c, cls) {
    const st = { r: 0, fill: 'none', 'stroke-width': r * 0.05 };
    return [shadow(svg, r, 0.16), s('circle', { r, class: cls, fill: lin(svg, [L(c, 0.42), c, D(c, 0.5)], 0.6, 1) }),
      s('circle', { r: r * 0.84, fill: lin(svg, [D(c, 0.42), c, L(c, 0.3)], 0.6, 1) }), s('circle', { r: r * 0.74, fill: lin(svg, [L(c, 0.28), c, D(c, 0.25)], 0.6, 1) }),
      s('circle', { ...st, r: r * 0.5, stroke: D(c, 0.45), opacity: 0.8 }), s('circle', { ...st, r: r * 0.45, stroke: L(c, 0.5), opacity: 0.7 }),
      s('path', { d: Art0.star(8, r * 0.36, r * 0.17), fill: L(c, 0.55), opacity: 0.85 })];
  }
  const Art0 = {
    star(n, a, b) { let d = ''; for (let i = 0; i < n * 2; i++) { const q = i * Math.PI / n - Math.PI / 2, rr = i % 2 ? b : a; d += (i ? 'L' : 'M') + (Math.cos(q) * rr).toFixed(3) + ' ' + (Math.sin(q) * rr).toFixed(3); } return d + 'Z'; },
  };
  /** Metallscheibe mit farbiger Emaille. */
  function enamel(svg, r, c, cls) {
    return [shadow(svg, r, 0.16), s('circle', { r, class: cls, fill: lin(svg, ['#ffffff', '#8f9aa6', '#e8edf2', '#4d5761'], 0.7, 1) }), s('circle', { r: r * 0.78, fill: '#20262c' }),
      s('circle', { r: r * 0.72, fill: rad(svg, [[L(c, 0.5), 0], [c, 0.5], [D(c, 0.55), 1]]) }), s('path', { d: 'M' + -r * 0.56 + ' ' + -r * 0.1 + 'A' + r * 0.58 + ' ' + r * 0.58 + ' 0 0 1 ' + r * 0.42 + ' ' + -r * 0.4 + 'A' + r * 0.8 + ' ' + r * 0.8 + ' 0 0 0 ' + -r * 0.56 + ' ' + -r * 0.1 + 'Z', fill: '#fff', opacity: 0.5 })];
  }
  /** Spielfigur, schräg von oben gesehen. */
  function pawn(svg, r, c, cls) {
    const body = lin(svg, [L(c, 0.55), c, D(c, 0.5)], 1, 0.15);
    return [s('ellipse', { cx: r * 0.25, cy: r * 0.72, rx: r * 1.15, ry: r * 0.62, fill: shade(svg) }),
      s('path', { class: cls, d: `M${-r * 0.86} ${r * 0.6}C${-r * 0.86} ${r * 0.25} ${-r * 0.36} ${r * 0.2} ${-r * 0.24} ${-r * 0.4}H${r * 0.24}C${r * 0.36} ${r * 0.2} ${r * 0.86} ${r * 0.25} ${r * 0.86} ${r * 0.6}A${r * 0.86} ${r * 0.34} 0 0 1 ${-r * 0.86} ${r * 0.6}Z`, fill: body }),
      s('ellipse', { cy: -r * 0.36, rx: r * 0.42, ry: r * 0.16, fill: D(c, 0.25) }),
      s('circle', { cy: -r * 0.76, r: r * 0.48, fill: rad(svg, [[L(c, 0.8), 0], [L(c, 0.15), 0.35], [c, 0.6], [D(c, 0.55), 1]]) }), s('ellipse', { cx: -r * 0.16, cy: -r * 0.96, rx: r * 0.15, ry: r * 0.1, fill: '#fff', opacity: 0.85 })];
  }
  /** Rundschild mit Kreuz für die Ritter. */
  function shield(svg, r, c, cls) {
    return [shadow(svg, r, 0.2), s('circle', { r, class: cls, fill: lin(svg, ['#f2f4f6', '#8b939c', '#555c64'], 0.6, 1) }), s('circle', { r: r * 0.82, fill: rad(svg, [[L(c, 0.35), 0], [c, 0.5], [D(c, 0.45), 1]]) }),
      s('path', { d: `M${-r * 0.13} ${-r * 0.8}H${r * 0.13}V${-r * 0.13}H${r * 0.8}V${r * 0.13}H${r * 0.13}V${r * 0.8}H${-r * 0.13}V${r * 0.13}H${-r * 0.8}V${-r * 0.13}H${-r * 0.13}Z`, fill: '#f6efe0', stroke: D(c, 0.6), 'stroke-width': r * 0.05 }),
      s('circle', { r: r * 0.27, fill: rad(svg, ['#ffffff', '#c9a24a', '#5c3f10']), stroke: '#3a2808', 'stroke-width': r * 0.05 })];
  }
  function rocket(svg, r, c, cls) {
    return [shadow(svg, r, 0.3), s('path', { d: `M${-r * 0.3} ${r * 0.62}L0 ${r * 1.25}L${r * 0.3} ${r * 0.62}Z`, fill: lin(svg, ['#fff6a0', '#ff8a1c', '#e02a0c']) }),
      s('path', { d: `M${-r * 0.42} ${r * 0.1}L${-r * 0.95} ${r * 0.78}L${-r * 0.3} ${r * 0.62}ZM${r * 0.42} ${r * 0.1}L${r * 0.95} ${r * 0.78}L${r * 0.3} ${r * 0.62}Z`, fill: lin(svg, [c, D(c, 0.45)]) }),
      s('path', { class: cls, d: `M0 ${-r * 1.2}C${r * 0.62} ${-r * 0.6} ${r * 0.56} ${r * 0.2} ${r * 0.34} ${r * 0.7}H${-r * 0.34}C${-r * 0.56} ${r * 0.2} ${-r * 0.62} ${-r * 0.6} 0 ${-r * 1.2}Z`, fill: lin(svg, ['#ffffff', '#e2e8f0', '#8a97a8'], 1, 0) }),
      s('path', { d: `M0 ${-r * 1.2}C${r * 0.34} ${-r * 0.88} ${r * 0.46} ${-r * 0.6} ${r * 0.5} ${-r * 0.42}H${-r * 0.5}C${-r * 0.46} ${-r * 0.6} ${-r * 0.34} ${-r * 0.88} 0 ${-r * 1.2}Z`, fill: lin(svg, [L(c, 0.4), c, D(c, 0.35)], 1, 0) })];
  }
  /** Gezeichnete Figur aus js/art/symbols.js, mittig auf x, y. */
  const sym = (name, x, y, size, cls) => s('image', { href: strip(Sym.url(Sym.nameOf(name))), x: x - size / 2, y: y - size / 2, width: size, height: size, class: cls });
  /** Würfel von oben. */
  function die(svg, v, a, c, pip) {
    return [s('rect', { x: -a / 2 + a * 0.06, y: -a / 2 + a * 0.1, width: a, height: a, rx: a * 0.2, fill: 'rgba(0,0,0,.45)' }), s('rect', { x: -a / 2, y: -a / 2, width: a, height: a, rx: a * 0.2, fill: lin(svg, [L(c, 0.55), c, D(c, 0.35)], 0.5, 1), stroke: D(c, 0.5), 'stroke-width': a * 0.02 }),
      s('rect', { x: -a * 0.42, y: -a * 0.42, width: a * 0.84, height: a * 0.84, rx: a * 0.3, fill: c, opacity: 0.55 }),
      ...Dice.PIPS[v].map((p) => s('circle', { cx: ((p % 3) - 1) * a * 0.27, cy: (Math.floor(p / 3) - 1) * a * 0.27, r: a * 0.098, fill: pip || '#fff', class: 'pip' }))];
  }

  window.Kit = { def, tex, lin, rad, ball, checker, enamel, pawn, shield, rocket, sym, die, shadow, star: Art0.star, strip };
})();
