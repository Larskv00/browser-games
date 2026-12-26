/* Würfel-Baustein: Würfel-Grafik (Augen oder Symbole), Würfeln mit Animation. */
(function () {
  'use strict';
  const { el } = U;
  // Augenpositionen im 3x3-Raster (0..8)
  const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

  /** Würfel-Element. opts: { symbols: [...6], color, held, rolling } */
  function dieEl(value, opts) {
    const o = opts || {};
    const d = el('div.die' + (o.held ? '.held' : '') + (o.rolling ? '.rolling' : '') + (value ? '' : '.blank'));
    if (o.color) d.style.setProperty('--dc', o.color);
    if (!value) return d;
    if (o.symbols) {
      d.classList.add('sym');
      d.appendChild(el('span.die-sym', { rich: o.symbols[value - 1] }));
      return d;
    }
    const grid = el('div.die-pips');
    for (let i = 0; i < 9; i++) grid.appendChild(el('span' + (PIPS[value].includes(i) ? '.pip' : '')));
    d.appendChild(grid);
    return d;
  }

  const roll = (rng) => 1 + rng.int(6);

  window.Dice = { dieEl, roll, PIPS };
})();
