/* Kleine Helfer, die alle Spiele nutzen. */
(function () {
  'use strict';

  /** Erzeugt ein DOM-Element: el('div.klasse.andere', {attr}, kinder...) */
  function el(spec, attrs, ...children) {
    const parts = spec.split('.');
    const node = document.createElement(parts[0] || 'div');
    if (parts.length > 1) node.className = parts.slice(1).join(' ');
    if (attrs instanceof Node || typeof attrs === 'string' || Array.isArray(attrs)) {
      children.unshift(attrs);
      attrs = null;
    }
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'style' && typeof v === 'object') {
          for (const [sk, sv] of Object.entries(v)) {
            if (sk.startsWith('--')) node.style.setProperty(sk, sv); else node.style[sk] = sv;
          }
        }
        else if (k === 'text') node.textContent = v;
        else if (k === 'html') node.innerHTML = v;
        else if (k === 'rich') node.innerHTML = Sym.rich(v); // Zeichen im Text werden gezeichnete Figuren
        else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
        else if (k === 'dataset') Object.assign(node.dataset, v);
        else node.setAttribute(k, v === true ? '' : v);
      }
    }
    for (const c of children.flat()) {
      if (c == null || c === false) continue;
      node.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    }
    return node;
  }

  /** Zufallsgenerator mit Startwert (mulberry32), damit alle Spieler dieselbe Strecke bekommen können. */
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    const next = function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.int = (n) => Math.floor(next() * n);
    next.pick = (arr) => arr[Math.floor(next() * arr.length)];
    next.shuffle = (arr) => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    };
    return next;
  }

  /** Bildschirm-Vektor in die Richtung eines gedrehten Bereichs umrechnen (rot in Grad). */
  function unrotate(dx, dy, rot) {
    if (!rot) return [dx, dy];
    const a = -rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return [dx * c - dy * s, dx * s + dy * c];
  }

  /* ---------- Sound: kurze, selbst erzeugte Töne (keine Audiodateien) ---------- */
  let audioCtx = null;
  let muted = false;
  try { muted = localStorage.getItem('spieletisch.muted') === '1'; } catch (e) { /* privat */ }

  function tone(freq, dur, type, vol, delay) {
    if (muted) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const t0 = audioCtx.currentTime + (delay || 0);
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch (e) { /* kein Audio verfügbar */ }
  }

  const sounds = {
    tap: () => tone(520, 0.07, 'triangle', 0.08),
    drop: () => { tone(300, 0.08, 'triangle', 0.1); tone(200, 0.12, 'triangle', 0.08, 0.05); },
    good: () => { tone(660, 0.09, 'sine', 0.1); tone(880, 0.12, 'sine', 0.1, 0.08); },
    bad: () => tone(160, 0.2, 'sawtooth', 0.06),
    flap: () => tone(700, 0.05, 'square', 0.04),
    boom: () => { tone(120, 0.3, 'sawtooth', 0.1); tone(80, 0.35, 'square', 0.06, 0.05); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.1, i * 0.12)),
  };

  function sound(name) { const s = sounds[name]; if (s) s(); }
  function setMuted(m) {
    muted = !!m;
    try { localStorage.setItem('spieletisch.muted', muted ? '1' : '0'); } catch (e) { /* privat */ }
  }
  function isMuted() { return muted; }

  window.U = { el, rng, unrotate, sound, setMuted, isMuted };
})();
