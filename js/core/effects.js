/*
 * Effekte für alle Spiele: Funken, Konfetti, aufsteigende Punkte, Wackeln, Rundenansage.
 * Alles läuft auf einer einzigen Zeichenfläche über der Bühne, die nur arbeitet, solange Teilchen unterwegs sind.
 * Wer im System weniger Bewegung eingestellt hat, bekommt nur die ruhigen Hinweise.
 */
(function () {
  'use strict';
  const { el } = U;
  const calm = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const PARTY = ['#ff4a5a', '#2f9bff', '#3ad05a', '#ffd21c', '#c05aff', '#ff8a2a', '#ffffff'];

  /** Zeichenfläche einer Bühne holen oder anlegen. */
  function layer(stage) {
    if (stage._fx) return stage._fx;
    const cv = el('canvas.fx-layer');
    stage.appendChild(cv);
    const L = { cv, g: cv.getContext('2d'), list: [], on: false, last: 0, W: 0, H: 0 };
    stage._fx = L;
    return L;
  }
  function run(stage, L) {
    if (L.on) return;
    L.on = true; L.last = performance.now();
    const r = Math.min(1.5, window.devicePixelRatio || 1);
    L.W = stage.clientWidth; L.H = stage.clientHeight;
    L.cv.width = Math.round(L.W * r); L.cv.height = Math.round(L.H * r);
    const tick = (now) => {
      const g = L.g, dt = Math.min(0.05, (now - L.last) / 1000);
      L.last = now;
      g.setTransform(r, 0, 0, r, 0, 0);
      g.clearRect(0, 0, L.W, L.H);
      let k = 0;
      for (const p of L.list) {
        p.t += dt;
        if (p.t >= p.life) continue;
        L.list[k++] = p;
        if (p.t < 0) continue;
        p.vy += p.gy * dt; p.vx += p.gx * dt;
        const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d;
        p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
        draw(g, p, p.t / p.life);
      }
      L.list.length = k;
      if (k && stage.isConnected) requestAnimationFrame(tick);
      else { L.on = false; g.clearRect(0, 0, L.W, L.H); }
    };
    requestAnimationFrame(tick);
  }
  function draw(g, p, q) {
    g.globalAlpha = Math.min(1, (1 - q) * 1.8);
    if (p.kind === 'ring') {
      g.strokeStyle = p.c; g.lineWidth = Math.max(0.5, p.s * 0.22 * (1 - q));
      g.beginPath(); g.arc(p.x, p.y, p.s * (0.25 + q * 0.9), 0, 7); g.stroke(); return;
    }
    if (p.kind === 'glow') {
      const r = p.s * (0.5 + q), f = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      f.addColorStop(0, '#ffffff'); f.addColorStop(0.3, p.c); f.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = f; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill(); return;
    }
    g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c;
    const s = p.s * (p.kind === 'paper' ? 1 : 1 - q * 0.7);
    if (p.kind === 'paper') { g.scale(1, Math.cos(p.a * 2.3 + p.vx) * 0.9 + 0.1); g.fillRect(-s / 2, -s * 0.32, s, s * 0.64); }
    else if (p.kind === 'star') { g.beginPath(); for (let i = 0; i < 10; i++) { const R = i % 2 ? s * 0.42 : s, w = i * Math.PI / 5; g.lineTo(Math.sin(w) * R, -Math.cos(w) * R); } g.fill(); }
    else if (p.kind === 'shard') { g.beginPath(); g.moveTo(-s, s * 0.6); g.lineTo(s * 0.9, s * 0.3); g.lineTo(0, -s); g.fill(); g.fillStyle = '#ffffff66'; g.beginPath(); g.moveTo(-s * 0.5, 0); g.lineTo(s * 0.4, 0); g.lineTo(0, -s * 0.8); g.fill(); }
    else { g.beginPath(); g.arc(0, 0, s, 0, 7); g.fill(); g.fillStyle = '#ffffff90'; g.beginPath(); g.arc(-s * 0.3, -s * 0.3, s * 0.35, 0, 7); g.fill(); }
    g.restore();
  }

  /** Funkenstoß. o: { n, colors, kind: 'dot'|'star'|'shard'|'paper', size, speed, up, life, gravity: [x,y] } */
  function burst(stage, x, y, o) {
    if (!stage || calm()) return;
    const L = layer(stage), q = o || {}, n = q.n || 14, cols = q.colors || PARTY, [gx, gy] = q.gravity || [0, 520], sp = q.speed || 260;
    if (L.list.length > 700) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = sp * (0.35 + Math.random() * 0.65);
      L.list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (q.up || 0), gx, gy, drag: 1.6, a: a, va: (Math.random() - 0.5) * 14, s: (q.size || 6) * (0.6 + Math.random() * 0.8), c: cols[i % cols.length], kind: q.kind || 'dot', t: -(q.delay || 0), life: (q.life || 0.7) * (0.7 + Math.random() * 0.6) });
    }
    if (q.ring) L.list.push({ x, y, vx: 0, vy: 0, gx: 0, gy: 0, drag: 0, a: 0, va: 0, s: q.ring, c: cols[0], kind: 'ring', t: 0, life: 0.45 });
    if (q.glow) L.list.push({ x, y, vx: 0, vy: 0, gx: 0, gy: 0, drag: 0, a: 0, va: 0, s: q.glow, c: cols[0], kind: 'glow', t: 0, life: 0.3 });
    run(stage, L);
  }
  /** Kleiner Kreis unter dem Finger. */
  function ring(stage, x, y, color, size) {
    if (!stage || calm()) return;
    const L = layer(stage);
    L.list.push({ x, y, vx: 0, vy: 0, gx: 0, gy: 0, drag: 0, a: 0, va: 0, s: size || 34, c: color || '#ffffff', kind: 'ring', t: 0, life: 0.35 });
    run(stage, L);
  }
  /** Konfetti von beiden Rändern, für den Sieg. */
  function confetti(stage, colors) {
    if (!stage || calm()) return;
    const L = layer(stage), W = stage.clientWidth, H = stage.clientHeight, cols = (colors || []).concat(PARTY);
    for (let i = 0; i < 150; i++) {
      const left = i % 2, v = H * (0.7 + Math.random() * 0.9), a = (left ? -1 : -Math.PI + 1) + (Math.random() - 0.5) * 0.9;
      L.list.push({ x: left ? -10 : W + 10, y: H * (0.45 + Math.random() * 0.4), vx: Math.cos(a) * v * (W / H) * 0.75, vy: Math.sin(a) * v, gx: 0, gy: H * 0.55, drag: 1.1, a: Math.random() * 6, va: (Math.random() - 0.5) * 9, s: 9 + Math.random() * 9, c: cols[i % cols.length], kind: 'paper', t: -Math.random() * 0.5, life: 2.6 + Math.random() * 1.4 });
    }
    run(stage, L);
  }
  /** Mitte eines Elements in Bühnenkoordinaten. */
  function at(stage, node) {
    const a = node.getBoundingClientRect(), b = stage.getBoundingClientRect(), z = b.width / (stage.clientWidth || 1) || 1;
    return [(a.left + a.width / 2 - b.left) / z, (a.top + a.height / 2 - b.top) / z];
  }
  /** Aufsteigender Text, z. B. "+50". o: { rot, color, size, up } */
  function pop(stage, x, y, text, o) {
    const q = o || {}, r = q.rot || 0;
    const n = el('div.fx-pop', { style: { left: x + 'px', top: y + 'px', '--r': r + 'deg', '--fc': q.color || '#fff', fontSize: (q.size || 30) + 'px' } }, el('b', { rich: String(text) }));
    // Kommen mehrere Texte kurz nacheinander an dieselbe Stelle, rücken die älteren nach oben
    const up = r * Math.PI / 180, near = [...stage.querySelectorAll('.fx-pop')].filter((k) => Math.hypot(k.fxAt[0] - x, k.fxAt[1] - y) < 40);
    near.forEach((k) => { k.fxUp = (k.fxUp || 0) + (q.size || 30) * 1.15; k.style.translate = Math.sin(up) * k.fxUp + 'px ' + -Math.cos(up) * k.fxUp + 'px'; });
    n.fxAt = [x, y];
    stage.appendChild(n);
    setTimeout(() => n.remove(), q.ms || 1000);
    return n;
  }
  const kick = (node, cls, ms) => { if (!node) return; node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); setTimeout(() => node.classList.remove(cls), ms); };
  const shake = (node, big) => { if (!calm()) kick(node, big ? 'fx-shake2' : 'fx-shake', 420); };
  const bump = (node) => kick(node, 'fx-bump', 360);
  /** Große Ansage in der Mitte, für beide Tischseiten lesbar. */
  function banner(stage, text, sub, both, ms) {
    const one = (flip) => el('div.fx-banner' + (flip ? '.flip' : ''), el('b', { text }), sub ? el('span', { text: sub }) : null);
    const n = el('div.fx-banners' + (both ? '.both' : ''), both ? one(true) : null, one(false));
    stage.appendChild(n);
    setTimeout(() => n.remove(), ms || 1700);
  }
  /**
   * Verschiebungen weich zeigen: vorher Positionen aller [data-id] merken, neu zeichnen, dann von alt nach neu gleiten.
   * Neue Elemente erscheinen aus o.from (Element oder null).
   */
  function flip(box, draw_, o) {
    if (calm() || !box.isConnected || !box.animate) return draw_();
    const q = o || {}, key = q.sel || '[data-id]', get = (n) => n.dataset.id;
    const pos = (n) => ({ x: n.offsetLeft, y: n.offsetTop, w: n.offsetWidth, back: n.classList.contains('back') });
    const old = new Map();
    box.querySelectorAll(key).forEach((n) => old.set(get(n), Object.assign(pos(n), { node: n })));
    const res = draw_();
    if (!old.size) return res;
    let k = 0;
    const seen = new Set();
    box.querySelectorAll(key).forEach((n) => {
      const a = old.get(get(n));
      seen.add(get(n));
      if (!a) return;
      const b = pos(n), dx = a.x - b.x, dy = a.y - b.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) {
        n.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)', zIndex: 900 }, { transform: 'none', zIndex: 900 }], { duration: 190, delay: Math.min(120, k++ * 14), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
      } else if (a.back && !b.back) {
        n.animate([{ transform: 'perspective(600px) rotateY(88deg)', filter: 'brightness(1.6)' }, { transform: 'none', filter: 'none' }], { duration: 200, easing: 'ease-out' });
      }
    });
    // Abgeräumte Karten heben ab und lösen sich auf.
    if (q.gone) old.forEach((a, id) => {
      if (seen.has(id) || a.node.isConnected) return;
      const g = a.node;
      g.style.pointerEvents = 'none'; g.style.zIndex = 950; g.removeAttribute('data-loc'); g.removeAttribute('data-id');
      box.appendChild(g);
      const an = g.animate([{ transform: 'none', opacity: 1, filter: 'none' }, { transform: 'scale(1.16) rotate(3deg)', opacity: 1, filter: 'brightness(1.5)', offset: 0.35 }, { transform: 'translateY(-30%) scale(.5) rotate(14deg)', opacity: 0, filter: 'brightness(2)' }], { duration: 380, easing: 'ease-in' });
      an.onfinish = an.oncancel = () => g.remove();
    });
    return res;
  }

  /** Drehung eines Elements gegenüber der Bühne in Grad (Leisten am Rand sind gedreht). */
  function angle(stage, node) {
    let a = 0;
    for (let p = node; p && p !== stage; p = p.parentElement) {
      const c = getComputedStyle(p);
      if (c.rotate && c.rotate !== 'none') a += parseFloat(c.rotate);
      if (c.transform && c.transform !== 'none') { const m = new DOMMatrix(c.transform); a += Math.atan2(m.b, m.a) * 180 / Math.PI; }
    }
    return a;
  }
  /**
   * Karten fliegen lassen: umhüllt die Zeichenfunktion eines Kartenspiels. Vor und nach dem Zeichnen wird verglichen, wo jede
   * Karte liegt. Hat sie den Platz gewechselt, fliegt ein Abbild hinüber; neue Karten kommen vom Stapel (deck: Element oder Funktion).
   */
  function cards(stage, draw_, deck) {
    const flying = new Map();
    const find = (id) => stage.querySelector('.card[data-id="' + id + '"]:not(.fx-fly)');
    return (...args) => {
      if (calm() || !stage.isConnected || !stage.animate) return draw_(...args);
      const turned = new Map();
      const snap = (n) => {
        const [x, y] = at(stage, n), p = n.parentElement;
        if (!turned.has(p)) turned.set(p, angle(stage, p));
        return { x, y, w: n.offsetWidth, h: n.offsetHeight, a: turned.get(p), back: n.classList.contains('back'), n };
      };
      const old = new Map();
      stage.querySelectorAll('.card[data-id]').forEach((n) => { if (n.offsetWidth) old.set(n.dataset.id, snap(n)); });
      const res = draw_(...args);
      turned.clear();
      const pile = typeof deck === 'function' ? deck() : deck, home = pile && pile.isConnected ? at(stage, pile) : [stage.clientWidth / 2, stage.clientHeight / 2];
      let k = 0;
      stage.querySelectorAll('.card[data-id]').forEach((n) => {
        const id = n.dataset.id;
        if (!n.offsetWidth) return;
        if (flying.has(id)) { n.style.visibility = 'hidden'; return; }
        const now = snap(n), was = old.get(id);
        if (was && Math.hypot(was.x - now.x, was.y - now.y) < now.w * 0.9) {
          if (was.back && !now.back) n.animate([{ transform: 'perspective(600px) rotateY(88deg)', filter: 'brightness(1.6)' }, { transform: 'none', filter: 'none' }], { duration: 230, easing: 'ease-out' });
          return;
        }
        const src = was || { x: home[0], y: home[1], w: now.w * 0.8, a: 0 };
        // eine offene Karte, die jemand aufnimmt, bleibt bis zur Landung offen
        const g = (was && now.back && !was.back ? was.n : n).cloneNode(true), css = getComputedStyle(n);
        g.removeAttribute('data-id'); g.removeAttribute('data-i'); g.classList.add('fx-fly'); g.classList.remove('sel', 'hint', 'deal');
        Object.assign(g.style, { left: now.x - now.w / 2 + 'px', top: now.y - now.h / 2 + 'px', width: now.w + 'px', height: now.h + 'px', fontSize: css.fontSize });
        stage.appendChild(g);
        n.style.visibility = 'hidden';
        flying.set(id, g);
        const turn = ((now.a - src.a + 540) % 360) - 180, from = now.a - turn, s0 = src.w / now.w, dx = src.x - now.x, dy = src.y - now.y;
        const an = g.animate([
          { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + from + 'deg) scale(' + s0 + ')' },
          { transform: 'translate(' + dx * 0.4 + 'px,' + dy * 0.4 + 'px) rotate(' + (from + turn * 0.6 + 4) + 'deg) scale(' + (s0 + 1) * 0.56 + ')', offset: 0.55 },
          { transform: 'rotate(' + now.a + 'deg)' },
        ], { duration: 330, delay: Math.min(700, k++ * 60), easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'both' });
        an.onfinish = an.oncancel = () => { flying.delete(id); g.remove(); const m = find(id); if (m) m.style.visibility = ''; };
      });
      return res;
    };
  }
  /** Chips oder Münzen fliegen von a nach b. o: { n, color, sym } */
  function coins(stage, a, b, o) {
    if (calm() || !stage.animate) return;
    const q = o || {}, [x0, y0] = Array.isArray(a) ? a : at(stage, a), [x1, y1] = Array.isArray(b) ? b : at(stage, b), n = Math.max(1, Math.min(14, Math.round(q.n || 6)));
    for (let i = 0; i < n; i++) {
      const c = q.sym ? el('i.fx-coin.sym', { html: Sym.h(q.sym) }) : el('i.fx-coin', { style: { '--fc': q.color || '#e8323c' } }), j = () => (Math.random() - 0.5) * 34;
      c.style.left = x0 + 'px'; c.style.top = y0 + 'px';
      stage.appendChild(c);
      const dx = x1 - x0 + j(), dy = y1 - y0 + j();
      const an = c.animate([{ transform: 'translate(' + j() + 'px,' + j() + 'px) scale(.5)', opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: 'translate(' + dx * 0.55 + 'px,' + (dy * 0.55 - 26) + 'px) rotate(200deg) scale(1.15)', offset: 0.55 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(380deg)', opacity: 1, offset: 0.9 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(380deg) scale(.6)', opacity: 0 }], { duration: 620, delay: i * 38, easing: 'ease-in-out', fill: 'both' });
      an.onfinish = an.oncancel = () => c.remove();
    }
  }

  window.Fx = { burst, ring, confetti, pop, shake, bump, banner, at, flip, cards, coins, calm, PARTY };
})();
