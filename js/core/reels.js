/*
 * Walzen wie am Spielautomaten: ein Band mit Symbolen läuft hinter einem Fenster mit drei sichtbaren Reihen.
 * Gewertet wird die mittlere Reihe.
 */
(function () {
  'use strict';
  const { el } = U;

  /**
   * Walzensatz anlegen. o: { symbols: [Zeichen], n: Anzahl Walzen, copies: wie oft jedes Symbol auf dem Band liegt }
   * Rückgabe: { root, reels: [{ el, value(), near(d), spin(ms), nudge(d) }], busy() }
   */
  function make(ctx, o) {
    const n = o.n || 5, root = el('div.reels', { style: { '--n': n } });
    const reels = [];
    for (let k = 0; k < n; k++) {
      const band = [];
      for (let c = 0; c < (o.copies || 2); c++) band.push(...ctx.rng.shuffle(o.symbols.map((_, i) => i)));
      const L = band.length;
      const strip = el('div.reel-strip', { style: { height: (L + 3) / 3 * 100 + '%' } });
      for (let i = 0; i < L + 3; i++) strip.appendChild(el('div.reel-cell', { html: Sym.h(o.symbols[band[i % L]]) }));
      const box = el('div.reel', { 'data-k': k }, strip);
      root.appendChild(box);
      const mod = (x) => ((x % L) + L) % L;
      const r = {
        el: box, L, band, pos: ctx.rng.int(L), run: null,
        value: () => band[mod(Math.round(r.pos) + 1)],
        /** Symbol über (d = -1) oder unter (d = 1) der Mitte. */
        near: (d) => band[mod(Math.round(r.pos) + 1 + d)],
        put() { strip.style.transform = 'translateY(' + (-mod(r.pos) / (L + 3) * 100) + '%)'; },
        /** Drehen und nach ms auf einem zufälligen Platz halten. */
        spin(ms, rng, end) {
          const to = rng.int(L), dist = mod(r.pos - to) + L * Math.max(2, Math.round(ms / 330));
          r.run = { from: r.pos, dist: -dist, ms, t: 0, back: 0.55, end: () => { r.pos = to; if (end) end(); } };
          box.classList.add('fast');
        },
        /** Eine Stufe schieben: d = 1 holt das untere, d = -1 das obere Symbol in die Mitte. */
        nudge(d, end) { const to = mod(Math.round(r.pos) + d); r.run = { from: Math.round(r.pos), dist: d, ms: 240, t: 0, back: 1.4, end: () => { r.pos = to; if (end) end(); } }; },
      };
      r.put();
      reels.push(r);
    }
    ctx.loop((dt) => {
      reels.forEach((r) => {
        const a = r.run;
        if (!a) return;
        a.t = Math.min(1, a.t + dt * 1000 / a.ms);
        const u = a.t - 1, e = 1 + (a.back + 1) * u * u * u + a.back * u * u;
        r.pos = a.from + a.dist * e;
        if (a.t > 0.72) r.el.classList.remove('fast');
        if (a.t >= 1) { r.run = null; a.end(); r.el.classList.remove('fast'); }
        r.put();
      });
    });
    return { root, reels, busy: () => reels.some((r) => r.run) };
  }
  window.Reels = { make };
})();
