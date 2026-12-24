// Malt die Titelbilder der Spielauswahl: node tools/covers.js [id,id…]
// Ein Titelbild besteht aus der gemalten Kulisse des Spiels, ein paar großen Figuren und dem Logo.
// Alles stammt aus den eigenen Zeichnungen in js/art; Brettspiele zeigen zusätzlich ihr echtes Brett.
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..'), OUT = path.join(root, 'img', 'covers');
const only = process.argv[2] ? process.argv[2].split(',') : null;
const URL0 = 'file://' + path.join(root, 'index.html');

// Bausteine: s Figur, c Karte, d Würfel, b Kugel, p gemalte Figur, k Farbstein, m Mahjong-Stein, t Text, brett = echtes Spielbrett.
// Lage und Größe in Prozent des Bildes: (…, Größe, x, y, Drehung)
const s = (n, z, x, y, r) => ['s', n, z, x, y, r], c = (n, z, x, y, r) => ['c', n, z, x, y, r];
const d = (v, z, x, y, r, col, pip) => ['d', v, z, x, y, r, col, pip], b = (col, z, x, y, l) => ['b', col, z, x, y, 0, l];
const p = (fn, args, z, x, y, r) => ['p', fn, z, x, y, r, args], m = (n, z, x, y, r) => ['m', n, z, x, y, r];
const k = (html, z, x, y, r) => ['k', html, z, x, y, r], fan = (cards, z, x, y, step, dx) => cards.map((n, i) => { const o = i - (cards.length - 1) / 2; return c(n, z, x + o * dx, y + o * o * 1.4, o * step); });
const brett = (z, x, y, o) => ['brett', o || {}, z, x, y];
const tile = (v, col, z, x, y, r) => k('<b class="nt" style="--tc:' + col + '">' + v + '</b>', z, x, y, r);
const chip = (col, z, x, y) => k('<i class="chipx" style="--tc:' + col + '"></i>', z, x, y);
const chips = (x, y, z, cols) => cols.map((q, i) => chip(q, z, x, y - i * z * 0.13));
const disc = (col, z, x, y, hole) => k('<i class="discx' + (hole ? ' hole' : '') + '" style="--tc:' + col + '"></i>', z, x, y);
const grid = (set, z, x, y, n, step, order) => order.map((q, i) => s(set + '.' + q, z, x + (i % n - (n - 1) / 2) * step, y + (Math.floor(i / n) - (Math.ceil(order.length / n) - 1) / 2) * step));
const R = '#e8323c', B = '#2f7fe8', G = '#2fae4a', Y = '#f4b81c';

const COVERS = {
  solitaer: { a: [...fan(['TS', 'JH', 'QS', 'KH', 'AS'], 34, 50, 40, 13, 13)] },
  'solitaer-tipp': { a: [c('9S', 30, 24, 34, -14), c('8H', 30, 42, 36, -4), c('7C', 30, 60, 37, 6), s('birneL', 34, 78, 30, 12)] },
  teppich: { a: [c('AH', 26, 22, 28, -8), c('2H', 26, 40, 34, -3), c('3H', 26, 58, 40, 3), c('4H', 26, 76, 46, 8)] },
  golf: { a: [c('6C', 32, 34, 36, -12), c('7D', 32, 52, 34, 5), s('fahne', 40, 78, 32), k('<i class="golfb"></i>', 15, 78, 58)] },
  'drei-tuerme': { a: [c('KS', 21, 20, 24), c('KD', 21, 50, 18), c('KC', 21, 80, 24), c('QH', 21, 35, 38), c('JS', 21, 65, 38), c('9D', 21, 20, 50), c('TC', 21, 50, 52), c('8H', 21, 80, 50)] },
  dschungeltuerme: { a: [s('pyramide', 74, 50, 36), c('9S', 25, 24, 40, -14), c('TH', 27, 50, 50, 0), c('JC', 25, 76, 40, 14)] },
  paare: { a: [c('QH', 36, 34, 38, -10), c('QS', 36, 62, 40, 9), s('herz', 26, 48, 16)] },
  elf: { a: [c('5H', 34, 32, 36, -12), c('6S', 34, 64, 36, 12), t('+', 28, 48, 38), t('=11', 24, 84, 14, 8)] },
  kartenkrieg: { a: [c('KC', 34, 26, 34, -16), c('KD', 34, 74, 34, 16), s('schwert', 52, 50, 40, -10), s('schild', 26, 50, 64)] },
  kartenpiraten: { a: [...fan(['JS', 'QH', 'KS'], 32, 50, 36, 15, 17), s('schaedel', 30, 50, 26), s('truhe', 34, 80, 66)] },
  einunddreissig: { a: [...fan(['AS', 'KS', 'TS'], 36, 50, 38, 14, 20)] },
  'hawaii-31': { a: [...fan(['AH', 'QH', 'TH'], 32, 48, 44, 15, 18), s('hibiskus', 36, 18, 26, -10), s('hibiskus', 30, 82, 62, 20), s('kokos', 26, 84, 26)] },
  blackjack: { a: [c('AS', 40, 34, 38, -12), c('JH', 40, 60, 38, 8), ...chips(82, 74, 26, [R, '#1b1b22', R, Y])] },
  'blackjack-duell': { a: [c('AD', 32, 24, 32, -10), c('KD', 32, 38, 34, 2), c('AC', 32, 64, 34, -2), c('JC', 32, 78, 32, 10), s('blitz', 34, 51, 48)] },
  wuerfelblock: { a: [d([6, 5, 4], 40, 32, 34, -8), d([5, 3, 1], 40, 66, 40, 10), s('schrift', 30, 84, 18)] },
  'wuerfelblock-turbo': { a: [s('flammeX', 0, 0, 0), d([6, 6, 6], 42, 36, 38, -14, '#ff7a1a', '#fff'), d([5, 4, 2], 38, 68, 34, 12, '#ffd23a', '#40210a'), s('blitz', 38, 82, 62, 12)] },
  symbolwuerfel: { a: [k('<b class="sd">' + '@herz' + '</b>', 34, 24, 34, -12), k('<b class="sd">@stern</b>', 34, 56, 26, 8), k('<b class="sd">@klee</b>', 34, 80, 48, 14), k('<b class="sd">@glocke</b>', 30, 44, 58, -6)] },
  wuerfelflitzer: { a: [d([3, 2, 1], 40, 30, 36, -16, R, '#fff'), s('uhr', 46, 66, 36, 8), s('blitz', 26, 46, 60)] },
  bluffwuerfel: { a: [k('<i class="cup"></i>', 58, 40, 34, -12), d([5, 6, 1], 28, 76, 34, 14), d([1, 3, 5], 24, 62, 58, -8), s('auge', 28, 82, 60)] },
  gipfelsturm: { a: [s('berg', 72, 50, 38), s('fahne', 24, 56, 12), d([4, 3, 6], 24, 20, 62, -10), d([2, 1, 4], 24, 80, 62, 12, R, '#fff')] },
  kippwuerfel: { a: [d([1, 5, 3], 34, 22, 30, -16, B, '#fff'), d([4, 6, 2], 34, 50, 40, 2, R, '#fff'), d([6, 2, 3], 34, 79, 30, 16, Y, '#40210a')] },
  verdoppler: { a: [tile(2, '#ffd35a', 32, 24, 26, -8), tile(4, '#ff9b3d', 34, 52, 24, 4), tile(8, '#f2603c', 34, 80, 34, 10), tile(16, '#c23bd0', 40, 42, 52, -4)] },
  wuerfelfusion: { a: [d([3, 3, 3], 28, 20, 28, -10, G, '#fff'), d([3, 3, 3], 28, 48, 20, 6, G, '#fff'), d([3, 3, 3], 28, 78, 28, 10, G, '#fff'), d([4, 4, 4], 40, 50, 50, 0, Y, '#40210a')] },
  schiebebild: { a: [1, 2, 3, 4, 5, 6, 7].map((v, i) => k('<b class="wt">' + v + '</b>', 23, 26 + (i % 3) * 24 + (i === 6 ? 14 : 0), 16 + Math.floor(i / 3) * 24, i === 6 ? 8 : 0)) },
  blockraster: { a: [...[[0, 0], [1, 0], [2, 0], [1, 1]].map(([x, y]) => s('block.4', 19, 14 + x * 17, 18 + y * 17)), ...[[0, 0], [0, 1], [1, 1], [2, 1]].map(([x, y]) => s('block.1', 19, 54 + x * 17, 34 + y * 17)), ...[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => s('block.2', 19, 72 + x * 17, 6 + y * 17 - 2)).slice(0, 2)] },
  symbolreihen: { a: ['herz', 'stern', 'klee', 'mond', 'diamant', 'tropfen', 'sonne', 'blitz', 'herz'].map((n, i) => k('<b class="pt">@' + n + '</b>', 25, 25 + (i % 3) * 25, 17 + Math.floor(i / 3) * 25)) },
  fruchtgruppen: { a: [s('ananas', 44, 26, 32, -10), s('erdbeere', 40, 72, 28, 12), s('orange', 34, 50, 50), s('traube', 36, 82, 58, 8), s('kirsche', 32, 20, 62, -8)] },
  wollknaeuel: { a: [p('yarn', ['#e8404f'], 46, 28, 34), p('yarn', ['#3b8fe8'], 40, 68, 26), p('yarn', ['#f7c52c'], 38, 50, 54), s('katze', 36, 80, 54)] },
  kristallkette: { a: [s('kristall.0', 40, 24, 32, -8), s('kristall.1', 44, 52, 24), s('kristall.2', 40, 79, 34, 8), s('kristall.3', 34, 40, 56), s('kristall.4', 32, 66, 58)] },
  murmelfall: { a: [b('#e8323c', 38, 26, 28), b('#2f7fe8', 38, 62, 22), b('#f4b81c', 38, 44, 50), b('#2fae4a', 34, 80, 50), b('#a24be0', 26, 16, 62)] },
  bonbongarten: { a: [s('bonbon.0', 42, 24, 30, -12), s('bonbon.1', 42, 56, 22, 8), s('bonbon.2', 40, 82, 42, 12), s('bonbon.3', 38, 44, 54, -8), s('lolli', 34, 14, 60, -14)] },
  dreierkette: { a: [s('juwel.0', 38, 22, 36), s('juwel.0', 38, 50, 28), s('juwel.0', 38, 78, 36), s('juwel.1', 30, 34, 60), s('juwel.2', 30, 66, 60)] },
  auftragsmatch: { a: [s('spielzeug.0', 40, 24, 30, -8), s('spielzeug.1', 40, 58, 24, 6), s('spielzeug.2', 38, 80, 48, 10), s('spielzeug.3', 36, 42, 56, -6), s('haken', 24, 16, 62)] },
  pharaonenschatz: { a: [s('pyramide', 60, 50, 32), s('skarabaeus', 34, 20, 54, -10), s('horus', 34, 80, 56, 8), s('ankh', 26, 50, 54)] },
  schatzsuche: { a: [s('truhe', 58, 50, 38), s('diamant', 28, 22, 24, -14), s('krone', 30, 76, 20, 12), s('muenze', 22, 22, 60), s('muenze', 20, 82, 62)] },
  reihenschieber: { a: [...[0, 1, 2, 3].map((q, i) => s('monster.' + q, 28, 14 + i * 24, 26)), s('monster.4', 40, 32, 54), s('monster.1', 40, 68, 54)] },
  steigflut: { a: [s('ente', 48, 36, 34, -8), s('fisch', 40, 74, 30, 8), s('welt', 0, 0, 0), s('tropfen', 26, 84, 58), s('anker', 34, 18, 60, -10)] },
  tempelbloecke: { a: [s('stein.0', 34, 26, 26), s('stein.1', 34, 56, 26), s('stein.2', 34, 41, 52), s('stein.3', 34, 72, 52), s('schlange', 32, 82, 20, 10)] },
  picknickkorb: { a: [s('burger', 46, 30, 34, -8), s('melone', 42, 72, 30, 10), s('brezel', 32, 52, 56), s('donut', 32, 82, 60), s('kaese', 30, 18, 62, -8)] },
  mahjong: { a: [m(0, 32, 22, 32, -8), m(4, 32, 46, 26, 2), m(9, 32, 71, 32, 9), m(12, 30, 36, 60, -4), m(14, 30, 62, 60, 6)] },
  muehle: { a: [brett(78, 50, 38), disc('#f2ead8', 24, 26, 60), disc('#2b2320', 24, 72, 62)] },
  backgammon: { a: [brett(112, 50, 34, { wide: 1 }), d([6, 5, 3], 28, 74, 52, 12, '#f8f2e4', '#7a1010')] },
  weltreise: { a: [brett(92, 50, 40), s('flugzeug', 44, 72, 26, 10), s('schiff', 34, 22, 54)] },
  parchis: { a: [brett(88, 50, 40), d([6, 5, 4], 30, 76, 54, 10)] },
  sternenreise: { a: [brett(74, 50, 38), s('rakete', 46, 30, 34, 10), s('stern', 24, 82, 20)] },
  burgsturm: { a: [brett(80, 50, 40), s('burg', 52, 50, 28), s('schwert', 34, 20, 56, -14), s('schild', 30, 82, 56, 8)] },
  seeschlacht: { a: [brett(96, 50, 34, { wide: 1 }), p('ship', ['#c8ccd6'], 60, 46, 34, -50), s('knall', 36, 80, 30), s('ziel', 30, 18, 60)] },
  umdreher: { a: [brett(86, 50, 38), disc('#f4f4f0', 34, 36, 40), disc('#1c1c22', 34, 66, 40)] },
  drehfuenf: { a: [brett(76, 50, 36), s('wirbel', 34, 80, 60)] },
  kugelstoss: { a: [brett(80, 50, 36), b(R, 28, 24, 58), b(G, 28, 78, 54)] },
  geisterlabyrinth: { a: [brett(88, 50, 40), s('geist', 50, 50, 36, -4), s('fledermaus', 30, 80, 18, 10), s('kerze', 24, 18, 58)] },
  inkapfad: { a: [brett(116, 50, 36)] },
  schafmarkt: { a: [s('baum', 40, 82, 26), s('schaf', 56, 42, 36), s('schaf', 32, 80, 58), s('geldsack', 28, 16, 60)] },
  kolonien: { a: [brett(92, 50, 40), s('schiff', 36, 80, 24), s('haus', 28, 20, 56)] },
  holdem: { a: [c('AS', 36, 32, 36, -14), c('AH', 36, 54, 34, 4), ...chips(80, 66, 28, [R, B, '#1b1b22', R]), ...chips(18, 70, 24, [G, Y])] },
  omaha: { a: [...fan(['AD', 'KD', 'QS', 'JS'], 31, 50, 36, 13, 16), ...chips(82, 74, 24, [B, Y, B])] },
  klopfpoker: { a: [...fan(['7C', '7D', '7H'], 32, 46, 36, 14, 17), s('faust', 38, 78, 58, 10)] },
  quiz: { a: [t('?', 74, 50, 38), k('<b class="qb" style="--tc:' + R + '">A</b>', 26, 18, 28), k('<b class="qb" style="--tc:' + B + '">B</b>', 26, 82, 28), k('<b class="qb" style="--tc:' + G + '">C</b>', 26, 18, 60), k('<b class="qb" style="--tc:' + Y + '">D</b>', 26, 82, 60)] },
  suchbild: { a: [['szene', 'Bergwiese', 92, 50, 35, -4], s('lupe', 52, 72, 52)] },
  fehlersuche: { a: [s('blume', 34, 24, 26), s('blume', 34, 52, 26), s('sonnenblume', 34, 80, 26), s('lupe', 58, 72, 44)] },
  einmaleins: { a: [s('eule', 62, 50, 34), t('7×8', 24, 20, 22, -12), t('=56', 22, 82, 60, 8), s('brille', 0, 0, 0)] },
  bingo: { a: [b(B, 34, 20, 30, 'B'), b(R, 34, 50, 22, '7'), b(Y, 34, 80, 30, '42'), b(G, 30, 34, 56, '19'), b('#a24be0', 30, 66, 56, '75')] },
  fruchtwalzen: { a: [k('<b class="reel">@kirsche</b>', 32, 19, 36), k('<b class="reel">@sieben</b>', 32, 50, 36), k('<b class="reel">@kirsche</b>', 32, 81, 36)] },
  'vier-in-reihe': { a: [brett(92, 50, 36, { wide: 1 }), disc(R, 30, 24, 20), disc(Y, 30, 78, 24)] },
  'ringe-duell': { a: [brett(80, 50, 40), disc(B, 40, 28, 34, 1), disc(R, 40, 72, 34, 1), disc(Y, 28, 50, 56, 1)] },
  kaestchen: { a: [brett(88, 50, 40), k('<i class="pencil"></i>', 54, 70, 34, 24)] },
  'memory-rennen': { a: [k('<b class="pt">@panda</b>', 36, 26, 30, -8), k('<b class="pt">@panda</b>', 36, 72, 30, 8), k('<b class="pt back">?</b>', 32, 49, 54)] },
  farbflut: { a: [brett(80, 50, 38), b(R, 28, 20, 60), b(B, 28, 80, 60)] },
  farbjagd: { a: [disc(R, 38, 26, 28), disc(B, 38, 62, 22), disc(G, 34, 82, 50), disc(Y, 36, 44, 54), t('Rot', 20, 26, 28, -8)] },
  flatterflug: { a: [k('<i class="pipe"></i>', 26, 80, 14), k('<i class="pipe up"></i>', 26, 80, 70), p('bird', ['#ffcf2e', 0.2, -0.25], 64, 38, 36, 0)] },
  schlangen: { a: [p('snake', ['#36ff6a', [[-30, 24], [-30, 0], [0, 0], [0, -24], [16, -24]]], 100, 50, 38), p('snake', ['#ff3aa0', [[34, 26], [34, 12], [8, 12], [8, 26], [-14, 26]]], 100, 50, 38), s('apfel', 24, 84, 16)] },
  reaktor: { a: [brett(80, 50, 38), s('atom', 60, 50, 36), s('blitz', 26, 82, 58)] },
  doppelblick: { a: [k('<b class="dc">@katze@stern@anker</b>', 52, 30, 32, -10), k('<b class="dc">@sonne@katze@kirsche</b>', 52, 70, 44, 12)] },
  laserhockey: { a: [brett(110, 50, 34, { wide: 1 }), k('<i class="mallet" style="--tc:' + R + '"></i>', 36, 24, 48), k('<i class="mallet" style="--tc:' + B + '"></i>', 36, 78, 28), k('<i class="puck"></i>', 18, 52, 40)] },
  billard: { a: [b('#f7c21c', 34, 24, 30, '1'), b('#d42626', 34, 54, 24, '3'), b('#17171c', 38, 74, 48, '8'), b('#f8f6ee', 32, 38, 56)] },
  kanonenboote: { a: [p('ship', ['#e8323c'], 60, 32, 34, 25), p('ship', ['#2f7fe8'], 56, 74, 38, 205), s('knall', 30, 54, 24), k('<i class="iron"></i>', 11, 56, 50)] },
  bollwerk: { a: [p('castle', ['#2f7fe8'], 74, 50, 34, 0), s('bombe', 26, 82, 58), s('bogen', 30, 18, 58, -10), s('boss', 30, 82, 18)] },
  rennen: { a: [p('car', ['#f4b81c'], 60, 66, 24, -0.5), p('car', ['#e8323c'], 80, 40, 48, -0.5)] },
  blasen2048: { a: [b('#36b3ff', 48, 34, 32, '512'), b('#ff5fa8', 38, 74, 26, '64'), b('#ffb21c', 32, 62, 56, '8'), b('#6cd84a', 24, 20, 62, '2')] },
  sphero: { a: [b(R, 32, 22, 24), b(B, 32, 50, 18), b(R, 32, 78, 24), b(Y, 32, 36, 42), b(G, 32, 64, 42), s('pfeilhoch', 28, 50, 60)] },
};
function t(x, z, X, Y0, r) { return ['t', x, z, X, Y0, r]; }

const CSS = `
#cv{position:fixed;inset:0;width:600px;height:600px;overflow:hidden;background:#111}
#cv canvas.sc{position:absolute;inset:0;width:600px;height:600px}
#cv .lit{position:absolute;inset:0;background:radial-gradient(circle at 50% 34%,rgba(255,255,255,.34),transparent 52%),radial-gradient(circle at 50% 40%,transparent 45%,rgba(0,0,0,.62))}
#cv .foot{position:absolute;inset:auto 0 0;height:46%;background:linear-gradient(transparent,rgba(0,0,0,.55))}
#cv .it{position:absolute;display:block;filter:drop-shadow(0 9px 9px rgba(0,0,0,.6))}
#cv .it.fig{background:center/contain no-repeat;filter:drop-shadow(0 0 3px rgba(255,255,255,.75)) drop-shadow(0 9px 9px rgba(0,0,0,.6))}
#cv .it.karte{border-radius:7%/5%;background-size:100% 100%;box-shadow:0 0 0 2px #0006,0 12px 22px #000a;filter:none}
#cv .logo2{position:absolute;left:3%;width:94%;bottom:3%;display:flex;justify-content:center;filter:drop-shadow(0 8px 8px rgba(0,0,0,.75))}
#cv .logo2 svg{display:block;width:100%;height:auto;max-height:210px}
#cv .big{position:absolute;font:400 100px/1 'Lilita One';color:#ffe14a;-webkit-text-stroke:14px #4a1c00;paint-order:stroke fill;transform-origin:50% 50%;filter:drop-shadow(0 8px 6px #000a)}
#cv .kk{container-type:size}
#cv .kk>*{position:absolute;inset:0;display:grid;place-items:center;font-family:'Lilita One';font-style:normal;font-weight:400}
#cv .nt{border-radius:16%;color:#fff;font-size:62cqh;text-shadow:0 .06em 0 #0007;background:radial-gradient(90% 60% at 50% 6%,#ffffffb0,#0000 70%),linear-gradient(#fff4,#0000 45%,#0005),var(--tc);box-shadow:inset 0 0 0 4px #0006,inset 0 8px 6px #fff9,inset 0 -12px 10px #0005}
#cv .wt{border-radius:12%;color:#3a1c06;font-size:64cqh;text-shadow:0 2px 0 #ffe2ae;background:linear-gradient(150deg,#ffffff70,#0000 45%,#0005),#c98b48;box-shadow:inset 0 0 0 4px #4a2408,inset 0 8px 5px #fff7,inset 0 -9px 8px #0005}
#cv .chipx{border-radius:50%;transform:scaleY(.52);background:radial-gradient(circle,transparent 40%,#0004 41% 43%,transparent 44%),repeating-conic-gradient(from -10deg,#fff 0 20deg,var(--tc) 20deg 60deg);box-shadow:0 14px 0 color-mix(in srgb,var(--tc) 55%,#000),0 0 0 3px #0008,inset 0 0 0 4px #0003}
#cv .chipx::before{content:'';position:absolute;inset:22%;border-radius:50%;background:radial-gradient(circle at 40% 30%,#fff9,transparent 60%),var(--tc);box-shadow:0 0 0 4px #fff}
#cv .discx{border-radius:50%;background:radial-gradient(circle at 36% 26%,#ffffffc0,transparent 38%),radial-gradient(circle,color-mix(in srgb,var(--tc) 82%,#000) 0 54%,color-mix(in srgb,var(--tc) 60%,#fff) 56% 62%,var(--tc) 64%);box-shadow:inset 0 0 0 4px #0007,inset 0 -12px 16px #0007,inset 0 7px 9px #fff8}
#cv .discx.hole{-webkit-mask:radial-gradient(circle,transparent 38%,#000 39%);mask:radial-gradient(circle,transparent 38%,#000 39%)}
#cv .golfb{border-radius:50%;background:radial-gradient(circle at 36% 28%,#fff,#d8dde2 60%,#8d969e)}
#cv .qb{border-radius:50%;color:#fff;font-size:64cqh;text-shadow:0 3px 0 #0007;background:radial-gradient(circle at 36% 24%,#fffc,transparent 42%),var(--tc);box-shadow:inset 0 0 0 5px #fff,inset 0 -12px 18px #0007}
#cv .sd,#cv .pt{border-radius:17%;background:linear-gradient(150deg,#fff,#efe9da 60%,#c4b99c);box-shadow:inset 0 0 0 3px #0005,inset 0 -9px 9px #0003}
#cv .pt.back{background:repeating-linear-gradient(45deg,#fff2 0 12px,transparent 12px 24px),linear-gradient(#7a4be0,#3a1c96);color:#fff;font-size:70cqh;box-shadow:inset 0 0 0 9px #fff}
#cv .reel{border-radius:14%;background:linear-gradient(#0009,#0000 26% 74%,#0009),linear-gradient(#fff,#f0ead6);box-shadow:inset 0 0 0 4px #3a2200,0 0 0 8px #d9a52a,0 0 0 11px #5a3a00}
#cv .dc{border-radius:50%;background:radial-gradient(circle,#fff 60%,#e4e6ea);box-shadow:inset 0 0 0 7px #f4b81c,inset 0 0 0 10px #0005}
#cv .yy{width:78%;height:78%;background:center/contain no-repeat}
#cv .dc .yy{position:absolute;width:44%;height:44%}#cv .dc .yy:nth-child(1){left:28%;top:8%}#cv .dc .yy:nth-child(2){left:8%;top:46%}#cv .dc .yy:nth-child(3){left:50%;top:48%}
#cv .cup{border-radius:44% 44% 20% 20%/16% 16% 12% 12%;clip-path:polygon(16% 0,84% 0,100% 100%,0 100%);background:linear-gradient(90deg,#0009,#fff3 28%,#0000 52%,#0009),repeating-linear-gradient(#0000 0 84px,#e8b84a 84px 96px),#7a2a16}
#cv .pencil{inset:auto 0;height:16cqh;top:42cqh;clip-path:polygon(0 50%,18% 0,100% 0,100% 100%,18% 100%);background:linear-gradient(90deg,#2a2a2a 0 6%,#f0cf9c 6% 18%,transparent 18% 86%,#c9ccd2 86% 91%,#f08a9a 91%),linear-gradient(#ffe27a,#f4b81c 45%,#b97c0a)}
#cv .pipe{inset:-160% 8% 0;background:linear-gradient(90deg,#1c5a12,#8be25a 30%,#4fb02c 55%,#1f5c12);box-shadow:inset 0 0 0 4px #123c0a}
#cv .pipe::after{content:'';position:absolute;left:-9%;right:-9%;bottom:0;height:52px;background:linear-gradient(90deg,#1c5a12,#9df06a 30%,#58bd32 55%,#1f5c12);box-shadow:inset 0 0 0 4px #123c0a}
#cv .pipe.up{inset:0 8% -160%}#cv .pipe.up::after{bottom:auto;top:0}
#cv .mallet{border-radius:50%;background:radial-gradient(circle at 40% 32%,#fffb,transparent 26%),radial-gradient(circle,var(--tc) 0 34%,#0007 36% 40%,color-mix(in srgb,var(--tc) 70%,#fff) 42% 58%,var(--tc) 62%);box-shadow:0 0 0 4px #fff,0 0 34px 6px var(--tc),inset 0 -8px 14px #0008}
#cv .puck{border-radius:50%;background:radial-gradient(circle at 38% 30%,#fff,#b8f7ff 40%,#22c3e6);box-shadow:0 0 0 4px #fff,0 0 30px 8px #38dcff}
#cv .mjx{border-radius:12%/9%;background:linear-gradient(150deg,#fffef6,#f1e8d0 70%,#dccfae);box-shadow:inset 0 0 0 3px #fff,5px 5px 0 #d8caa4,10px 10px 0 #17803f,14px 14px 0 #0c4a22}
#cv .mjx .mj-face{position:absolute;inset:6% 8%;width:84%!important;height:88%!important;background:center/contain no-repeat}
#cv .iron{border-radius:50%;background:radial-gradient(circle at 34% 28%,#9aa2ae,#2a2d34 55%,#0b0c0f)}
#cv .brettx{position:absolute;transform-origin:50% 50%;border-radius:14px;box-shadow:0 0 0 5px #0007,0 26px 44px #000d}
`;

// Nach dem Laden der Seite ausgeführt: baut ein Titelbild auf.
function build([id, def, css, board]) {
  document.getElementById('cvs') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'cvs', textContent: css }));
  const old = document.getElementById('cv'); if (old) old.remove();
  const W = 600, cv = document.createElement('div'); cv.id = 'cv'; document.body.appendChild(cv);
  Themes.apply(cv, id);
  const sc = document.createElement('canvas'); sc.className = 'sc'; cv.appendChild(sc);
  const S = Scenes.list[id] || {};
  Scenes.paint(sc, id, { W: 760, H: 760, board: { cx: 380, cy: 380, s: 560, x: 100, y: 100, w: 560, h: 560 }, panels: S.panel ? [{ x: 0, y: 0, w: 760, h: 760, rot: 0 }] : [] });
  cv.insertAdjacentHTML('beforeend', '<div class="lit"></div>');
  const fig = (n) => { if (!Sym.has(n)) throw new Error(id + ': Figur ' + n + ' fehlt'); return Sym.url(n).replace(/"/g, "'"); };
  const box = (cls, z, x, y, r, h) => { const e = document.createElement('div'); e.className = cls; const w = z * 6, hh = (h || 1) * w; Object.assign(e.style, { width: w + 'px', height: hh + 'px', left: x * 6 - w / 2 + 'px', top: y * 6 - hh / 2 + 'px', transform: 'rotate(' + (r || 0) + 'deg)' }); cv.appendChild(e); return e; };
  const PIP = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  // Würfel in der Schrägansicht: drei Seiten, jede als verzerrtes Quadrat.
  const cube = (v, col, pip) => {
    const f = [[[50, 4], [92, 26], [50, 48], [8, 26], 0.42], [[8, 26], [50, 48], [50, 97], [8, 74], 0], [[50, 48], [92, 26], [92, 74], [50, 97], -0.32]];
    let o = '';
    f.forEach(([a, bb, cc, dd, l], i) => {
      const c0 = l > 0 ? Art.lighter(col, l) : l < 0 ? Art.darker(col, -l) : col;
      const q = i === 0 ? [a, bb, dd] : i === 1 ? [a, bb, dd] : [a, bb, dd];
      const mx = [(q[1][0] - q[0][0]) / 100, (q[1][1] - q[0][1]) / 100, (q[2][0] - q[0][0]) / 100, (q[2][1] - q[0][1]) / 100, q[0][0], q[0][1]];
      o += '<g transform="matrix(' + mx.join(' ') + ')"><rect x="1" y="1" width="98" height="98" rx="13" fill="' + c0 + '" stroke="' + Art.darker(col, 0.55) + '" stroke-width="3"/><rect x="5" y="5" width="90" height="90" rx="10" fill="url(#gl)" opacity=".5"/>' +
        PIP[v[i]].map((n) => '<circle cx="' + (24 + (n % 3) * 26) + '" cy="' + (24 + Math.floor(n / 3) * 26) + '" r="' + (v[i] === 1 ? 15 : 10.5) + '" fill="' + pip + '"/>').join('') + '</g>';
    });
    return '<svg viewBox="0 0 100 100" width="100%" height="100%"><defs><linearGradient id="gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>' + o + '</svg>';
  };
  def.a.forEach(([kind, n, z, x, y, r, q, u]) => {
    if (!z) return;
    if (kind === 's') box('it fig', z, x, y, r).style.backgroundImage = fig(n);
    else if (kind === 'c') { const rk = '.A23456789TJQK'.indexOf(n[0]), su = 'SHDC'.indexOf(n[1]); box('it karte', z, x, y, r, 1.4).style.backgroundImage = Faces.url(rk, Cards.SUITS.indexOf('♠♥♦♣'[su])).replace(/"/g, "'"); }
    else if (kind === 'd') box('it', z, x, y, r).innerHTML = cube(n, q || '#f6f2e8', u || '#1c1a22');
    else if (kind === 'b') { const e = box('it', z, x, y, r), w = Math.round(z * 6), cx = Paint.make(w * 2, w * 2); cx.style.cssText = 'width:100%;height:100%'; Paint.ball(cx.getContext('2d'), w, w, w * 0.97, n, q); e.appendChild(cx); }
    else if (kind === 'p') { const e = box('it', z * 1.6, x, y, 0), w = Math.round(z * 1.6 * 6), cx = Paint.make(w * 2, w * 2), g = cx.getContext('2d'); cx.style.cssText = 'width:100%;height:100%'; const rad = n === 'car' ? z * 12 : z * 5;
      if (n === 'ship') Paint.ship(g, w, w, rad, q[0], r * Math.PI / 180); else if (n === 'yarn') Scenes.yarn(g, w, w, rad, q[0]); else if (n === 'snake') { const u = z * 12 / 100; Paint.neon(g, q[0], u * 9, (h) => q[1].forEach(([a, bb], i) => (i ? h.lineTo(w + a * u, w + bb * u) : h.moveTo(w + a * u, w + bb * u)))); const [ex, ey] = q[1][q[1].length - 1]; g.fillStyle = '#fff'; [[-2, -2.6], [-2, 2.6]].forEach(([a, bb]) => { Paint.circle(g, w + (ex + a) * u, w + (ey + bb) * u, u * 1.9); g.fill(); }); g.fillStyle = '#111'; [[-1.6, -2.6], [-1.6, 2.6]].forEach(([a, bb]) => { Paint.circle(g, w + (ex + a) * u, w + (ey + bb) * u, u * 0.9); g.fill(); }); } else if (n === 'car') Paint.car(g, w, w, rad, q[0], r); else Paint[n](g, w, w, rad * (n === 'castle' ? 0.95 : 0.8), ...q);
      e.appendChild(cx); }
    else if (kind === 'm') { const e = box('it', z, x, y, r, 1.32); e.innerHTML = Mahjong.h(n); const f = e.firstElementChild; if (f) f.style.cssText += ';width:100%;height:100%'; e.classList.add('mjx'); }
    else if (kind === 't') { const e = document.createElement('div'); e.className = 'big'; e.textContent = n; e.style.fontSize = z * 6 + 'px'; cv.appendChild(e); const w = e.offsetWidth, h = e.offsetHeight; e.style.left = x * 6 - w / 2 + 'px'; e.style.top = y * 6 - h / 2 + 'px'; e.style.transform = 'rotate(' + (r || 0) + 'deg)'; }
    else if (kind === 'k') { const e = box('it kk', z, x, y, r); e.innerHTML = n.replace(/@([a-z]+)/g, (_, w) => '<i class="yy" style="background-image:' + fig(w) + '"></i>'); }
    else if (kind === 'szene') { const G = Table.games.find((g) => g.id === 'suchbild'), pr = G.makePair(n, U.rng(5)), e = box('it', z, x, y, r, 2 / 3), v = G.draw(pr, pr.a).svg; v.style.cssText = 'width:100%;height:100%;display:block;border:10px solid #fff;border-radius:14px;rotate:0deg;box-shadow:none'; e.appendChild(v); }
    else if (kind === 'brett' && board) { const im = new Image(); im.src = board.src; im.className = 'brettx'; const w = z * 6, h = w * board.h / board.w; im.style.cssText = 'width:' + w + 'px;height:' + h + 'px;left:' + (x * 6 - w / 2) + 'px;top:' + (y * 6 - h / 2) + 'px;transform:perspective(900px) rotateX(38deg) rotateZ(' + (n.rot == null ? -14 : n.rot) + 'deg)'; cv.appendChild(im); }
  });
  cv.insertAdjacentHTML('beforeend', '<div class="foot"></div><div class="logo2">' + Themes.logo(id) + '</div>');
  return document.fonts.ready.then(() => Promise.all([...cv.querySelectorAll('img')].map((i) => i.decode()))).then(() => new Promise((ok) => setTimeout(ok, 250)));
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const br = await chromium.launch(), ids = Object.keys(COVERS).filter((id) => !only || only.includes(id)), q = ids.slice();
  async function worker() {
    const pg = await br.newPage({ viewport: { width: 600, height: 600 } }), gm = await br.newPage({ viewport: { width: 1280, height: 720 } });
    pg.on('pageerror', (e) => console.log('Fehler', e.message));
    await pg.goto(URL0); await gm.goto(URL0);
    await pg.waitForSelector('.tile');
    while (q.length) {
      const id = q.shift(), def = COVERS[id]; let board = null;
      if (def.a.some((e) => e[0] === 'brett')) {
        const n = await gm.evaluate((i) => { const g = Table.games.find((x) => x.id === i); Table.start(g, Array.from({ length: g.maxPlayers }, (_, j) => ({ index: j, name: Table.COLORS[j].name, color: Table.COLORS[j].color, dark: Table.COLORS[j].dark, cpu: !!g.cpu }))); return g.maxPlayers; }, id);
        await gm.waitForTimeout(3500);
        const r = await gm.evaluate(() => { const ct = document.querySelector('.center') || document.querySelector('.zone'); let best = null, a = 0; ct.querySelectorAll('*').forEach((e) => { if (e.closest('svg') && e.tagName !== 'svg') return; const q = e.getBoundingClientRect(), z = q.width * q.height; if (q.width >= 200 && q.height >= 200 && q.width < innerWidth - 60 && z > a) { a = z; best = q; } }); const q = best || ct.getBoundingClientRect(); return { x: q.x, y: q.y, width: q.width, height: q.height }; });
        await gm.addStyleTag({ content: '.exit-btn,.corner-logo,.toast{display:none!important}' });
        const buf = await gm.screenshot({ clip: r });
        board = { src: 'data:image/png;base64,' + buf.toString('base64'), w: r.width, h: r.height };
      }
      try {
        await pg.evaluate(build, [id, def, CSS, board]);
        const png = (await pg.screenshot({ clip: { x: 0, y: 0, width: 600, height: 600 } })).toString('base64');
        const webp = await pg.evaluate(async (src) => { const im = new Image(); im.src = 'data:image/png;base64,' + src; await im.decode(); const cx = document.createElement('canvas'); cx.width = cx.height = 320; const g = cx.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, 320, 320); return cx.toDataURL('image/webp', 0.82); }, png);
        fs.writeFileSync(path.join(OUT, id + '.webp'), Buffer.from(webp.split(',')[1], 'base64'));
      } catch (e) { console.log(id, e.message.split('\n')[0]); }
    }
  }
  await Promise.all([1, 2, 3, 4].map(worker));
  await br.close();
  console.log(ids.length + ' Titelbilder');
})();
