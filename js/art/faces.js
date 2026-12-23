/* Faces: Kartenbilder als SVG (Augenkarten, gezeichnete Bilder für B, D, K und Kartenrücken). */
(function () {
  'use strict';
  const SUIT = [
    'M50 6C62 26 88 38 88 60C88 76 76 82 66 80C60 79 56 74 54 69C55 80 60 88 68 94H32C40 88 45 80 46 69C44 74 40 79 34 80C24 82 12 76 12 60C12 38 38 26 50 6Z',
    'M50 92C20 66 8 48 8 31C8 17 19 9 30 9C40 9 47 16 50 25C53 16 60 9 70 9C81 9 92 17 92 31C92 48 80 66 50 92Z',
    'M50 4C58 22 70 36 84 50C70 64 58 78 50 96C42 78 30 64 16 50C30 36 42 22 50 4Z',
    'M50 6C62 6 71 15 71 26C71 32 68 37 64 41C68 39 72 38 76 38C87 38 95 47 95 58C95 69 87 78 76 78C67 78 58 72 54 64C54 77 59 87 68 94H32C41 87 46 77 46 64C42 72 33 78 24 78C13 78 5 69 5 58C5 47 13 38 24 38C28 38 32 39 36 41C32 37 29 32 29 26C29 15 38 6 50 6Z',
  ];
  const INK = ['#16181f', '#d0142c', '#d0142c', '#16181f'];
  const LABEL = [null, 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'D', 'K'];
  const pip = (s, x, y, z, flip) => '<path d="' + SUIT[s] + '" fill="' + INK[s] + '" transform="translate(' + x + ' ' + y + ')' + (flip ? ' rotate(180)' : '') + ' scale(' + (z / 100) + ') translate(-50 -50)"/>';
  const L = 33, M = 50, R = 67, t = 40, b = 100, m = 70;
  const LAY = {
    2: [[M, t], [M, b]], 3: [[M, t], [M, m], [M, b]], 4: [[L, t], [R, t], [L, b], [R, b]], 5: [[L, t], [R, t], [M, m], [L, b], [R, b]],
    6: [[L, t], [R, t], [L, m], [R, m], [L, b], [R, b]], 7: [[L, t], [R, t], [M, 55], [L, m], [R, m], [L, b], [R, b]], 8: [[L, t], [R, t], [M, 55], [L, m], [R, m], [M, 85], [L, b], [R, b]],
    9: [[L, 38], [R, 38], [L, 59.5], [R, 59.5], [M, m], [L, 80.5], [R, 80.5], [L, 102], [R, 102]], 10: [[L, 38], [R, 38], [M, 48.5], [L, 59.5], [R, 59.5], [L, 80.5], [R, 80.5], [M, 91.5], [L, 102], [R, 102]],
  };
  const corner = (r, s) => '<text x="' + (r === 10 ? 4 : 6) + '" y="27" font-family="Georgia,Times,serif" font-weight="700" font-size="31" fill="' + INK[s] + '"' + (r === 10 ? ' textLength="29" lengthAdjust="spacingAndGlyphs"' : '') + '>' + LABEL[r] + '</text>' + pip(s, r === 10 ? 44 : r === 13 || r === 12 ? 43 : 39, 17, 20);

  /** Halbe Bildfigur (oberer Teil, wird unten gespiegelt). */
  function half(r, s) {
    const red = s === 1 || s === 2, A = red ? '#d3202f' : '#22489c', B = red ? '#f0b52a' : '#e4a81f', C = red ? '#22489c' : '#c8202f', D = '#1b1420';
    const skin = '#f7d3ac', hair = r === 13 ? (red ? '#8a5a2e' : '#5c4a3a') : r === 12 ? (red ? '#e0a53a' : '#7a3f1c') : (red ? '#c07a2a' : '#4a2f1c');
    let o = '';
    // Gewand mit Kragen und Muster
    o += '<path d="M20 74C20 60 32 54 42 53H58C68 54 80 60 80 74Z" fill="' + A + '" stroke="' + D + '" stroke-width="1.2"/>';
    o += '<path d="M40 53L50 72L60 53L56 50H44Z" fill="#fff" stroke="' + D + '" stroke-width="1"/><path d="M50 58V74" stroke="' + C + '" stroke-width="3"/>';
    o += '<path d="M24 74C24 64 32 58 40 56L46 74ZM76 74C76 64 68 58 60 56L54 74Z" fill="' + B + '" opacity=".95" stroke="' + D + '" stroke-width=".8"/>';
    for (let i = 0; i < 4; i++) o += '<circle cx="' + (29 + i * 4) + '" cy="' + (70 - i * 3.4) + '" r="1.5" fill="' + C + '"/><circle cx="' + (71 - i * 4) + '" cy="' + (70 - i * 3.4) + '" r="1.5" fill="' + C + '"/>';
    // Haare und Kopf
    if (r === 12) o += '<path d="M37 40C35 28 65 28 63 40C66 50 66 56 61 58C58 52 60 46 58 42H42C40 46 42 52 39 58C34 56 34 50 37 40Z" fill="' + hair + '" stroke="' + D + '" stroke-width="1"/>';
    if (r === 11) o += '<path d="M38 41C37 32 63 32 62 41C63 46 62 50 60 52L58 42H42L40 52C38 50 37 46 38 41Z" fill="' + hair + '" stroke="' + D + '" stroke-width="1"/>';
    if (r === 13) o += '<path d="M38 41C37 34 63 34 62 41L61 48H39Z" fill="' + hair + '" stroke="' + D + '" stroke-width="1"/>';
    o += '<path d="M41 40C41 35 59 35 59 40V46C59 52 54 56 50 56C46 56 41 52 41 46Z" fill="' + skin + '" stroke="' + D + '" stroke-width="1"/>';
    if (r === 13) o += '<path d="M41 45C44 48 46 47 50 47C54 47 56 48 59 45C61 54 56 63 50 65C44 63 39 54 41 45Z" fill="' + hair + '" stroke="' + D + '" stroke-width="1"/><path d="M46 50Q50 53 54 50" stroke="#b52a2a" stroke-width="1.6" fill="none"/>';
    else o += '<path d="M47 51Q50 53.5 53 51" stroke="#c0282f" stroke-width="1.8" fill="none" stroke-linecap="round"/>';
    o += '<circle cx="46" cy="42.5" r="1.4" fill="' + D + '"/><circle cx="54" cy="42.5" r="1.4" fill="' + D + '"/><path d="M43.5 39.6h4.4M52.1 39.6h4.4M50 43v4l-1.4.8" stroke="' + D + '" stroke-width=".9" fill="none"/>';
    // Kopfbedeckung
    if (r === 13) o += '<path d="M36 36L34 22L42 29L50 18L58 29L66 22L64 36Z" fill="' + B + '" stroke="' + D + '" stroke-width="1.2" stroke-linejoin="round"/><path d="M36.5 34.5H63.5" stroke="' + C + '" stroke-width="2.4"/><circle cx="50" cy="29.5" r="2" fill="' + A + '"/><circle cx="34" cy="22" r="1.8" fill="#fff" stroke="' + D + '" stroke-width=".6"/><circle cx="50" cy="18" r="1.8" fill="#fff" stroke="' + D + '" stroke-width=".6"/><circle cx="66" cy="22" r="1.8" fill="#fff" stroke="' + D + '" stroke-width=".6"/><path d="M72 28V74M67 36H77" stroke="' + D + '" stroke-width="3.6"/><path d="M72 28V74M67 36H77" stroke="#cfd8e2" stroke-width="2"/>';
    if (r === 12) o += '<path d="M38 36C40 26 60 26 62 36L58 34L55 28L50 33L45 28L42 34Z" fill="' + B + '" stroke="' + D + '" stroke-width="1.1" stroke-linejoin="round"/><circle cx="50" cy="29" r="1.8" fill="' + C + '"/><g transform="translate(27 47)">' + [0, 72, 144, 216, 288].map((a) => '<ellipse rx="2.6" ry="4.4" cy="-3.6" transform="rotate(' + a + ')" fill="' + C + '" stroke="' + D + '" stroke-width=".5"/>').join('') + '<circle r="2" fill="' + B + '"/></g><path d="M27 52V70" stroke="#2f7a2c" stroke-width="1.8"/>';
    if (r === 11) o += '<path d="M36 37C34 27 44 24 54 25C62 26 66 30 64 37C56 33 44 33 36 37Z" fill="' + C + '" stroke="' + D + '" stroke-width="1.2"/><path d="M62 30C70 26 72 20 70 16C64 18 60 24 60 29Z" fill="#fff" stroke="' + D + '" stroke-width=".9"/><path d="M36.5 36.5C44 32.6 56 32.6 63.5 36.5" stroke="' + B + '" stroke-width="2.4" fill="none"/><path d="M28 26V74" stroke="#7a4a22" stroke-width="2.6"/><path d="M28 20L24 30H32ZM28 32C22 32 21 40 24 42L28 38Z" fill="#cfd8e2" stroke="' + D + '" stroke-width=".9"/>';
    return o;
  }
  const cache = {};
  function svg(r, s) {
    let body = '';
    if (r === 1) body = pip(s, 50, 72, 58) + '<circle cx="50" cy="72" r="0" fill="none"/>';
    else if (r <= 10) body = LAY[r].map(([x, y]) => pip(s, x, y, r > 8 ? 17.5 : 19, y > m)).join('');
    else body = '<rect x="19" y="31" width="62" height="78" rx="3" fill="#fff8e6" stroke="' + INK[s] + '" stroke-width="1"/><clipPath id="c"><rect x="19.5" y="14" width="61" height="56"/></clipPath><clipPath id="d"><rect x="20" y="31.5" width="60" height="77" rx="3"/></clipPath><g clip-path="url(#d)"><g clip-path="url(#c)" id="h">' + '<g transform="translate(7 14.5) scale(.86 .82)">' + half(r, s) + '</g></g><g clip-path="url(#c)" transform="rotate(180 50 70)"><g transform="translate(7 14.5) scale(.86 .82)">' + half(r, s) + '</g></g><path d="M19 70H81" stroke="#1b1420" stroke-width="1"/></g>';
    const c = corner(r, s);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140" width="200" height="280"><rect width="100" height="140" fill="#fdfcf8"/>' + body + c + '<g transform="rotate(180 50 70)">' + c + '</g></svg>';
  }
  const url = (r, s) => cache[r * 4 + s] || (cache[r * 4 + s] = 'url("' + Sym.enc(svg(r, s)) + '")');

  /** Kartenrücken. */
  function back(c1, c2, pat) {
    const D = Art.darker(c1, 0.28);
    let p = '';
    if (pat === 'strahlen') for (let i = 0; i < 20; i++) p += '<path d="M50 70L' + (50 + Math.cos(i / 10 * Math.PI - 0.08) * 120).toFixed(1) + ' ' + (70 + Math.sin(i / 10 * Math.PI - 0.08) * 120).toFixed(1) + 'L' + (50 + Math.cos(i / 10 * Math.PI + 0.08) * 120).toFixed(1) + ' ' + (70 + Math.sin(i / 10 * Math.PI + 0.08) * 120).toFixed(1) + 'Z" fill="' + c2 + '" opacity=".75"/>';
    else if (pat === 'welle') for (let y = 6; y < 140; y += 11) p += '<path d="M0 ' + y + 'q8.3 -9 16.6 0t16.6 0t16.6 0t16.6 0t16.6 0t17 0" fill="none" stroke="' + c2 + '" stroke-width="2.4" opacity=".7"/>';
    else for (let i = -14; i < 24; i++) p += '<path d="M' + i * 9 + ' 0l140 140M' + i * 9 + ' 0l-140 140" stroke="' + c2 + '" stroke-width="1.7" opacity=".6"/>';
    let mid = '<path d="' + SUIT[2] + '" transform="translate(50 70) scale(.34 .42) translate(-50 -50)" fill="' + D + '" stroke="' + c2 + '" stroke-width="6"/>';
    if (pat === 'stern') mid = '<circle cx="50" cy="70" r="22" fill="' + D + '" stroke="' + c2 + '" stroke-width="2.4"/><path d="M50 52L55 64L68 65L58 73L61 86L50 79L39 86L42 73L32 65L45 64Z" fill="' + c2 + '"/>';
    if (pat === 'wappen') mid = '<path d="M50 42L74 48V74C74 90 60 98 50 102C40 98 26 90 26 74V48Z" fill="' + D + '" stroke="' + c2 + '" stroke-width="3"/><path d="M36 58L64 88M64 58L36 88" stroke="' + c2 + '" stroke-width="4" stroke-linecap="round"/>';
    if (pat === 'anker') mid = '<circle cx="50" cy="70" r="25" fill="' + D + '" stroke="' + c2 + '" stroke-width="2.4"/><path d="M50 58V88M40 63H60M33 76Q36 88 50 88Q64 88 67 76" fill="none" stroke="' + c2 + '" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="54" r="4" fill="none" stroke="' + c2 + '" stroke-width="3"/>';
    if (pat === 'blume') mid = '<g transform="translate(50 70)">' + [0, 60, 120, 180, 240, 300].map((a) => '<ellipse rx="8" ry="14" cy="-13" transform="rotate(' + a + ')" fill="' + c2 + '" stroke="' + D + '" stroke-width="1.6"/>').join('') + '<circle r="6" fill="' + D + '"/></g>';
    return 'url("' + Sym.enc('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140" width="200" height="280"><rect width="100" height="140" fill="#fdfcf8"/><clipPath id="k"><rect x="6" y="6" width="88" height="128" rx="5"/></clipPath><g clip-path="url(#k)"><rect width="100" height="140" fill="' + c1 + '"/>' + p + '</g><rect x="11" y="11" width="78" height="118" rx="3" fill="none" stroke="' + c2 + '" stroke-width="1.6"/>' + mid + '</svg>') + '")';
  }
  window.Faces = { url, svg, back, SUIT, INK };
})();
