/*
 * Mahjong: 16 Steinbilder nach den klassischen Farben (Kreise, Bambus, Zeichen, Drachen, Blume), alle selbst gezeichnet.
 */
(function () {
  'use strict';
  const BLUE = '#1d4fa8', GREEN = '#17803a', RED = '#c81f2c';
  const line = (d, c, w) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
  /** Kreis-Stein: Ring mit Blütenmuster. */
  function dot(x, y, r, c) {
    let p = '';
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; p += '<circle cx="' + (x + Math.cos(a) * r * 0.5).toFixed(1) + '" cy="' + (y + Math.sin(a) * r * 0.5).toFixed(1) + '" r="' + (r * 0.16).toFixed(1) + '" fill="' + c + '"/>'; }
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/><circle cx="' + x + '" cy="' + y + '" r="' + r * 0.8 + '" fill="#fffdf2"/>' + p + '<circle cx="' + x + '" cy="' + y + '" r="' + r * 0.24 + '" fill="' + c + '"/>';
  }
  /** Bambus-Stab mit Knoten. */
  function stick(x, y, h, c) {
    const w = 4.6, t = y - h / 2;
    const seg = (a, b) => '<rect x="' + (x - w / 2) + '" y="' + a + '" width="' + w + '" height="' + (b - a) + '" rx="2" fill="' + c + '"/><path d="M' + (x - 0.7) + ' ' + (a + 2) + 'V' + (b - 2) + '" stroke="#ffffffa0" stroke-width="1"/>';
    return seg(t, t + h / 2 - 0.6) + seg(t + h / 2 + 0.6, t + h) + '<rect x="' + (x - w * 0.72) + '" y="' + (y - 1.3) + '" width="' + w * 1.44 + '" height="2.6" rx="1.3" fill="' + c + '"/>';
  }
  const dots = (l) => l.map(([x, y, r, c]) => dot(x, y, r, c)).join('');
  const sticks = (l) => l.map(([x, y, h, c]) => stick(x, y, h, c)).join('');
  /** Zahl oben, darunter das Zeichen für zehntausend. */
  const TEN = line('M16 41H44M24 37V45M36 37V45', RED, 3) + line('M20 49H40V60H20ZM20 54.5H40M30 49V66', RED, 2.6) + line('M15 71V64H45V70Q45 73 41 72M24 71Q31 69.5 36 71', RED, 2.6);
  const num = (k) => line([['M14 20Q30 17 46 20'], ['M18 13Q30 11 42 13', 'M13 26Q30 23 47 26'], ['M17 9Q30 7 43 9', 'M20 18Q30 16 40 18', 'M13 28Q30 25 47 28']][k].join(''), '#16284e', 4) + TEN;
  const FACES = [
    dots([[30, 39, 22, RED]]) + '<circle cx="30" cy="39" r="9" fill="' + GREEN + '"/><circle cx="30" cy="39" r="4" fill="#fffdf2"/>',
    dots([[30, 21, 12, GREEN], [30, 57, 12, BLUE]]),
    dots([[15, 17, 9.5, BLUE], [30, 39, 9.5, RED], [45, 61, 9.5, GREEN]]),
    dots([[16, 17, 9, BLUE], [44, 17, 9, GREEN], [30, 39, 9, RED], [16, 61, 9, GREEN], [44, 61, 9, BLUE]]),
    dots([13, 30.5, 48, 65.5].flatMap((y) => [[18, y, 7.6, BLUE], [42, y, 7.6, BLUE]])),
    sticks([[30, 21, 28, GREEN], [30, 57, 28, BLUE]]),
    sticks([[30, 21, 28, RED], [18, 57, 28, GREEN], [42, 57, 28, GREEN]]),
    sticks([[14, 21, 28, GREEN], [46, 21, 28, BLUE], [30, 39, 28, RED], [14, 57, 28, BLUE], [46, 57, 28, GREEN]]),
    sticks([[12, 21, 28, GREEN], [24, 21, 28, GREEN], [36, 21, 28, GREEN], [48, 21, 28, GREEN], [12, 57, 28, BLUE], [24, 57, 28, BLUE], [36, 57, 28, BLUE], [48, 57, 28, BLUE]]),
    num(0), num(1), num(2),
    line('M13 26H47V48H13ZM30 10V70', RED, 6),
    '<svg x="3" y="12" width="54" height="54" viewBox="0 0 100 100">' + '@drache' + '</svg>',
    '<rect x="9" y="10" width="42" height="58" rx="5" fill="none" stroke="' + BLUE + '" stroke-width="4"/><rect x="16" y="17" width="28" height="44" rx="3" fill="none" stroke="' + BLUE + '" stroke-width="2"/>' + line('M9 24H16M9 54H16M44 24H51M44 54H51M23 10V17M37 10V17M23 61V68M37 61V68', BLUE, 3),
    '<svg x="4" y="8" width="52" height="52" viewBox="0 0 100 100">' + '@blume' + '</svg>' + line('M30 58Q30 68 22 72M30 64Q38 64 42 58', GREEN, 3),
  ];
  const cache = [];
  function url(k) {
    if (!cache[k]) cache[k] = 'url("' + Sym.enc('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 78" width="120" height="156">' + FACES[k].replace(/@(\w+)/, (m, n) => Sym.raw(n)) + '</svg>') + '")';
    return cache[k];
  }
  window.Mahjong = { count: FACES.length, url, h: (k) => '<i class="mj-face" style=\'background-image:' + url(k) + '\'></i>' };
})();
