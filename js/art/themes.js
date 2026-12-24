/*
 * Themes: Aussehen je Spiel. Verbindet Kulisse, Leisten-Material, Logo, Kartenrücken und Menü-Kategorien.
 *  skin   Material der Anzeigen (Holz, Stein, Metall, Neon ...)
 *  logo   [Text, { font: eingebettete Schrift } oder { style: eigene Buchstaben }]
 *  full   Bereiche nutzen die ganze Breite (für Spiele mit breiten Tafeln)
 *  frame  Rahmen-Textur und Grund für Raster-Spiele
 *  back   Kartenrücken [Farbe, Musterfarbe, Muster]
 *  tex    Oberflächen, die css/look.css für dieses Spiel braucht
 *  cats   Kategorien im Hauptmenü wie am Originaltisch
 */
(function () {
  'use strict';

  const SKINS = {
    wood: { tex: 'grain', ink: '#fff6e2', edge: '#3c1f0b', hi: '#ffd9a0', btn: ['#ffd58a', '#c07f34'], btnInk: '#3a1c06', shade: 'rgba(60,24,4,.28)' },
    wooddark: { tex: 'graindark', ink: '#ffecc8', edge: '#180a03', hi: '#c98f4a', btn: ['#e8b56a', '#8a5222'], btnInk: '#2a1204', shade: 'rgba(0,0,0,.18)' },
    woodred: { tex: 'grainred', ink: '#ffeccc', edge: '#250806', hi: '#e89a6a', btn: ['#ffd58a', '#b8702a'], btnInk: '#3a1206', shade: 'rgba(0,0,0,.2)' },
    stone: { tex: 'rock', ink: '#ffffff', edge: '#191a1e', hi: '#d5d8e0', btn: ['#f1efe8', '#a8a395'], btnInk: '#23221f', shade: 'rgba(20,20,26,.35)' },
    sand: { tex: 'paper', ink: '#4a2a0c', edge: '#5d3713', hi: '#fff6d8', btn: ['#ffd873', '#c98a1c'], btnInk: '#3a2204', shade: 'rgba(200,140,60,.18)', flat: 1 },
    metal: { tex: 'metal', ink: '#10161d', edge: '#262d35', hi: '#ffffff', btn: ['#4f5b68', '#262e37'], btnInk: '#ffffff', shade: 'rgba(255,255,255,.08)', flat: 1 },
    steel: { tex: 'metaldark', ink: '#f0f5fa', edge: '#07090b', hi: '#9fb0c0', btn: ['#dfe6ee', '#8d9aa8'], btnInk: '#12171d', shade: 'rgba(0,0,0,.1)' },
    navy: { tex: 'metalblue', ink: '#f2f8ff', edge: '#0a121c', hi: '#b8d4ee', btn: ['#ffce5a', '#c27a14'], btnInk: '#2a1800', shade: 'rgba(0,10,30,.25)' },
    neon: { ink: '#eaffff', edge: 'var(--neon,#2fe0ff)', hi: 'transparent', btn: ['#10333c', '#061a20'], btnInk: '#eaffff', bg: 'rgba(2,6,12,.86)', glow: 1 },
    glass: { ink: '#ffffff', edge: 'rgba(255,255,255,.55)', hi: 'rgba(255,255,255,.5)', btn: ['#ffffff', '#cfe0ea'], btnInk: '#12303c', bg: 'linear-gradient(180deg,rgba(255,255,255,.26),rgba(255,255,255,.06) 48%,rgba(0,0,0,.18) 52%,rgba(0,0,0,.08)),rgba(10,30,40,.42)' },
    leather: { tex: 'leather', ink: '#fff0d4', edge: '#150803', hi: '#e0b878', btn: ['#ffd873', '#b9791c'], btnInk: '#2e1a02', shade: 'rgba(0,0,0,.2)' },
    casino: { tex: 'leatherblack', ink: '#ffe9ac', edge: '#c9982f', hi: '#5b5f66', btn: ['#f7d777', '#a8741a'], btnInk: '#2a1a00', shade: 'rgba(0,0,0,.1)' },
    candy: { ink: '#ffffff', edge: '#ffffff', hi: '#ffffff', btn: ['#fff36a', '#ffa51c'], btnInk: '#7a2a00', bg: 'linear-gradient(180deg,#ff9ad4,#f0509e 55%,#d02a80)', inkEdge: '#a01558' },
    lime: { ink: '#ffffff', edge: '#e9ffb0', hi: '#ffffff', btn: ['#ffffff', '#cfeaa0'], btnInk: '#245208', bg: 'linear-gradient(180deg,rgba(60,130,20,.82),rgba(28,84,8,.86))' },
    juice: { ink: '#ffffff', edge: '#fff2c0', hi: '#ffffff', btn: ['#fff36a', '#ffb01c'], btnInk: '#7a2a00', bg: 'linear-gradient(180deg,#ff7a2a,#d8380e)' },
    blue: { ink: '#ffffff', edge: '#a8d8ff', hi: '#ffffff', btn: ['#ffe25a', '#f2a10c'], btnInk: '#4a2a00', bg: 'linear-gradient(180deg,#2f86ea,#0f48a8 60%,#0b3a8c)' },
    cloth: { tex: 'check', ink: '#153a72', edge: '#ffffff', hi: '#ffffff', btn: ['#ffd873', '#e09a1c'], btnInk: '#4a2a00', shade: 'rgba(255,255,255,.62)', flat: 1 },
    felt: { tex: 'feltdark', ink: '#eaffef', edge: '#052213', hi: '#7fcf9a', btn: ['#f7d777', '#b9821c'], btnInk: '#2a1a00', shade: 'rgba(0,0,0,.1)' },
    black: { ink: '#ffffff', edge: '#6a6f7a', hi: '#8a90a0', btn: ['#ffffff', '#c2c8d2'], btnInk: '#111318', bg: 'linear-gradient(180deg,#2a2c33,#0c0d10)' },
    purple: { ink: '#ffffff', edge: '#e9b0ff', hi: '#ffffff', btn: ['#ffe25a', '#ff9a1c'], btnInk: '#4a1a00', bg: 'linear-gradient(180deg,#9a3fe0,#5a1590 60%,#43107a)' },
    beige: { ink: '#5a4638', edge: '#fff4e4', hi: '#ffffff', btn: ['#f08a5a', '#c85a30'], btnInk: '#ffffff', bg: 'linear-gradient(180deg,#fbe6cc,#e6bf98)', flat: 1 },
    bamboo: { tex: 'paper', ink: '#4a3208', edge: '#7a6a1c', hi: '#ffffff', btn: ['#d9e070', '#7f9a24'], btnInk: '#26300a', shade: 'rgba(255,255,255,.1)', flat: 1 },
    ship: { tex: 'wood', ink: '#fff0cc', edge: '#1e0f05', hi: '#ffcf7a', btn: ['#ffd873', '#b9791c'], btnInk: '#2e1a02', shade: 'rgba(30,10,0,.3)' },
  };

  const G = ['#ffe95a', '#ff9d00'];
  const T = {
    solitaer: { skin: 'lime', logo: ['Solitär', { font: 'lilita', fill: ['#ffffff', '#ffe08a', '#d99a1c'], edge: '#5a1408', rim: '#c8202a' }], back: ['#d9b88a', '#f7e8cc', 'raute'], cats: ['Karten', 'Top20', 'Klassiker'] },
    'solitaer-tipp': { skin: 'blue', logo: ['Solitär\nTipp', { font: 'lilita', colors: ['#ff7a1c', '#ffffff', '#ffd23c', '#b05af0'], edge: '#0f2f70' }], back: ['#d8303a', '#ffffff', 'strahlen'], cats: ['Karten'] },
    teppich: { skin: 'glass', logo: ['Teppich', { font: 'uncial', fill: ['#ffffff', '#cfeee8'], edge: '#0a2a33' }], back: ['#12454f', '#9fd8cc', 'welle'], cats: ['Karten'] },
    golf: { skin: 'wood', logo: ['Golf\nPatience', { font: 'lilita', fill: ['#ffffff', '#b8f07a', '#4aae2c'], edge: '#0d4a1c' }], back: ['#d8303a', '#ffd0c0', 'raute'], cats: ['Karten'] },
    'drei-tuerme': { skin: 'purple', logo: ['Drei\nTürme', { font: 'cinzel', fill: ['#e6c8ff', '#8a4ce0'], edge: '#1c0638' }], back: ['#4a1c8a', '#c9a0ff', 'stern'], cats: ['Karten', 'Top20'] },
    dschungeltuerme: { tex: ['rock'], skin: 'stone', logo: ['Dschungel\ntürme', { font: 'rye', fill: ['#f4ffd0', '#9be04a', '#3f8f1a'], edge: '#0c2406', rim: '#d9c06a' }], back: ['#2f5a1c', '#b8e07a', 'wappen'], cats: ['Karten'] },
    paare: { skin: 'stone', logo: ['Paare', { font: 'lilita', fill: G, edge: '#0d2458' }], back: ['#1c4fae', '#a8ccff', 'raute'], cats: ['Karten'] },
    elf: { skin: 'wood', logo: ['Elf', { font: 'rye', fill: ['#ffd58a', '#b8702a'], edge: '#2e1405', rim: '#fff0cc' }], back: ['#8a3a1c', '#ffcf9a', 'raute'], cats: ['Karten'] },
    kartenkrieg: { skin: 'felt', logo: ['Karten\nkrieg', { font: 'uncial', fill: ['#fff2a8', '#d99a1c'], edge: '#3a0d08' }], back: ['#6b1f14', '#e0a24a', 'wappen'], cats: ['Karten'] },
    kartenpiraten: { skin: 'ship', logo: ['Karten\npiraten', { font: 'pirata', fill: ['#ffe9b0', '#c98a3c'], edge: '#1c0d04', rim: '#5a2c10' }], back: ['#1f2a3a', '#d9b25a', 'anker'], cats: ['Karten'] },
    einunddreissig: { skin: 'wood', logo: ['31', { font: 'lilita', fill: ['#ffffff', '#8ad4ff', '#1f7ad0'], edge: '#0a2f5c' }], back: ['#2a72c0', '#ffffff', 'welle'], cats: ['Karten', 'Top20', 'Klassiker'] },
    'hawaii-31': { skin: 'woodred', logo: ['Hawaii\n31', { font: 'bangers', fill: ['#fff27a', '#ff7a2a', '#e0246a'], edge: '#4a0d1c' }], back: ['#c98a1c', '#fff0b0', 'blume'], cats: ['Karten'] },
    blackjack: { skin: 'casino', logo: ['Black\nJack', { font: 'rye', fill: ['#ff6a5a', '#c8101c'], edge: '#1c0406' }], back: ['#a51f2c', '#ffc9c0', 'raute'], cats: ['Karten', 'Klassiker'] },
    'blackjack-duell': { skin: 'casino', logo: ['Black Jack\nDuell', { font: 'rye', fill: ['#fff2a8', '#e09a1c'], edge: '#1c0406' }], back: ['#1f2a5a', '#b8c4ff', 'raute'], cats: ['Karten'] },
    holdem: { tex: ['felt', 'leatherblack'], skin: 'casino', logo: ['Texas\nHold’em'.replace('’', ''), { font: 'rye', fill: ['#ffd23c', '#ff5a1c', '#c81414'], edge: '#1c0a04' }], back: ['#0f4a2c', '#d9c06a', 'raute'], cats: ['Karten', 'Top20'] },
    omaha: { tex: ['feltblue', 'leatherblack'], skin: 'casino', logo: ['Omaha', { font: 'rye', fill: ['#ffd23c', '#ff5a1c', '#c81414'], edge: '#1c0a04' }], back: ['#123f52', '#d9c06a', 'raute'], cats: ['Karten'] },
    klopfpoker: { tex: ['feltred', 'leatherblack'], skin: 'casino', ratio: 9, logo: ['Klopf\nPoker', { font: 'bangers', fill: ['#ffffff', '#ff8a8a', '#e01c2c'], edge: '#1c0406' }], back: ['#8a1622', '#ffb0a0', 'raute'], cats: ['Karten'] },

    wuerfelblock: { tex: ['paper', 'grainred'], skin: 'wooddark', full: 1, logo: ['Würfel\nblock', { font: 'rye', fill: ['#ffe9b0', '#d08a3a'], edge: '#2a0f05' }], cats: ['Würfel', 'Top20', 'Klassiker'] },
    'wuerfelblock-turbo': { tex: ['paper'], skin: 'stone', full: 1, logo: ['Würfelblock\nTurbo', { font: 'black', fill: ['#f4f2ea', '#9a968a'], edge: '#1c1c18' }], cats: ['Würfel'] },
    symbolwuerfel: { skin: 'purple', full: 1, logo: ['Symbol\nwalzen', { style: 'neon', fill: ['#ff4fd0'] }], cats: ['Würfel', 'Klassiker'] },
    wuerfelflitzer: { tex: ['leather', 'metal'], skin: 'leather', full: 1, logo: ['Würfel\nflitzer', { font: 'bangers', fill: ['#ffffff', '#9ac8ff', '#2f6fe0'], edge: '#050f33' }], cats: ['Würfel', 'Action'] },
    bluffwuerfel: { tex: ['feltdark'], skin: 'black', logo: ['Bluff\nWürfel', { font: 'bangers', fill: ['#ffb52e', '#ff5a14'], edge: '#120804' }], cats: ['Würfel', 'Klassiker'] },
    gipfelsturm: { skin: 'purple', logo: ['Gipfel\nsturm', { font: 'bangers', colors: ['#ff4f8a', '#ffd23c', '#5cd06a', '#4aa8ff', '#ff8a2a'], edge: '#1c0538' }], cats: ['Würfel'] },
    kippwuerfel: { tex: ['rock', 'rockblack'], skin: 'stone', logo: ['Kipp\nwürfel', { font: 'black', fill: ['#ff8a7a', '#c81c2c'], edge: '#1e0830' }], cats: ['Würfel', 'Strategie'] },

    verdoppler: { tex: ['sandstone'], skin: 'beige', frame: ['#bba08a', '#8a7668', 14], logo: ['Verdoppler', { font: 'lilita', fill: ['#fff2a0', '#f0b81c'], edge: '#7a4a14' }], cats: ['Match3', 'Top20'] },
    wuerfelfusion: { skin: 'purple', frame: ['#f0e4ff', 'rgba(30,4,56,.88)', 16], logo: ['Würfel\nfusion', { font: 'orbitron', fill: ['#7af0ff', '#ff6ad0'], edge: '#1c0538' }], cats: ['Würfel', 'Match3'] },
    schiebebild: { skin: 'candy', frame: ['#ffffff', 'rgba(190,80,150,.55)', 16], logo: ['Schiebe\nbild', { font: 'lilita', fill: ['#ffffff', '#ffc4e4'], edge: '#c01c6a', rim: '#ff5aa8' }], cats: ['Match3'] },
    blockraster: { skin: 'blue', frame: ['#3a6ae0', 'rgba(2,8,36,.85)', 10], logo: ['Block\nraster', { font: 'orbitron', fill: ['#c8ecff', '#3a9aff'], edge: '#041040' }], cats: ['Match3'] },
    symbolreihen: { skin: 'juice', frame: ['#ff8a1c', 'rgba(255,248,226,.9)', 12], logo: ['Symbol\nreihen', { font: 'bangers', fill: ['#fff27a', '#ff9d00'], edge: '#7a0d14' }], cats: ['Match3'] },
    fruchtgruppen: { skin: 'juice', frame: ['#fff2c8', 'rgba(40,14,4,.78)', 14], logo: ['Frucht\ngruppen', { font: 'lilita', colors: ['#ff4f5a', '#ffb01c', '#58c83a', '#ff7ab0', '#3aa8f0'], edge: '#5a1a04' }], cats: ['Match3', 'Top20'] },
    wollknaeuel: { skin: 'wood', frame: ['tex:grain', 'rgba(30,40,70,.62)', 14], logo: ['Woll\nknäuel', { font: 'lilita', colors: ['#e8404f', '#5cba3e', '#3b8fe8', '#f7c52c', '#9a55d6'], edge: '#1c2a4a' }], cats: ['Match3'] },
    kristallkette: { skin: 'wood', frame: ['tex:wood', 'rgba(20,70,84,.72)', 8], logo: ['Kristall\nkette', { font: 'uncial', fill: ['#fff27a', '#8ad03a', '#2f8a2c'], edge: '#2a1a05' }], cats: ['Match3'] },
    murmelfall: { skin: 'glass', frame: ['#dff4ff', 'rgba(16,60,110,.55)', 20], logo: ['Murmel\nfall', { style: 'balls', fill: ['#fdfdfd'], edge: '#1c3a5c' }], cats: ['Match3'] },
    bonbongarten: { skin: 'wood', frame: ['#ffd2ee', 'rgba(8,60,80,.62)', 18], logo: ['Bonbon\ngarten', { font: 'lilita', fill: ['#fff27a', '#ff9d1c'], edge: '#8a1c5a' }], cats: ['Match3', 'Top20'] },
    dreierkette: { skin: 'purple', frame: ['#7a3fd0', 'rgba(12,2,28,.82)', 10], logo: ['Dreier\nkette', { font: 'orbitron', fill: ['#ffffff', '#a8c8ff', '#7a4af0'], edge: '#12052e' }], cats: ['Match3', 'Top20', 'Klassiker'] },
    auftragsmatch: { skin: 'blue', frame: ['#3f8df0', 'rgba(3,14,50,.8)', 14], logo: ['Auftrags\nmatch', { font: 'bangers', colors: ['#ffd23c', '#4ae0f0'], edge: '#071a4a' }], cats: ['Match3'] },
    pharaonenschatz: { ratio: 9, skin: 'sand', frame: ['tex:sandstone', 'rgba(50,26,6,.78)', 4], logo: ['Pharaonen\nschatz', { font: 'cinzel', fill: ['#fff0a8', '#e0a02a'], edge: '#3a1c04' }], cats: ['Match3'] },
    schatzsuche: { skin: 'wood', frame: ['tex:wood', 'rgba(70,40,10,.7)', 6], logo: ['Schatz\nsuche', { font: 'pirata', fill: ['#ffe27a', '#e8921c'], edge: '#3a1a04' }], cats: ['Match3'] },
    reihenschieber: { skin: 'purple', frame: ['tex:hazard', 'rgba(22,6,44,.88)', 4], logo: ['Reihen\nschieber', { font: 'bangers', fill: ['#c8f0ff', '#2f9af0'], edge: '#1c0540' }], cats: ['Match3'] },
    steigflut: { tex: ['blocksnight'], skin: 'wooddark', frame: ['tex:hazard', 'rgba(20,10,4,.72)', 4], logo: ['Steig\nflut', { font: 'bangers', colors: ['#b05af0', '#e8303a'], edge: '#140a1c' }], cats: ['Match3', 'Action'] },
    tempelbloecke: { skin: 'wood', frame: ['tex:rock', 'rgba(26,30,34,.88)', 6], logo: ['Tempel\nblöcke', { font: 'creepster', fill: ['#fff27a', '#ff7a1c', '#e02a2a'], edge: '#2a1004' }], cats: ['Match3'] },
    picknickkorb: { tex: ['graindark'], skin: 'cloth', logo: ['Picknick\nkorb', { font: 'lilita', fill: ['#fffbe0', '#ffd23c'], edge: '#2a5a14' }], cats: ['Match3'] },
    mahjong: { skin: 'bamboo', logo: ['Mahjong', { font: 'bangers', fill: ['#ffd23c', '#ff7a1c'], edge: '#2a3a08' }], cats: ['Klassiker', 'Top20', 'Match3'] },
    sphero: { skin: 'neon', neon: '#ff5ad0', logo: ['Sphero', { font: 'orbitron', fill: ['#ff8ae2', '#7ad8ff'], edge: '#14042e' }], cats: ['Match3', 'Action'] },
    blasen2048: { skin: 'blue', logo: ['Blasen\n2048', { font: 'lilita', fill: ['#b0f4ff', '#ffe14a'], edge: '#04104a' }], cats: ['Match3', 'Action'] },

    'vier-in-reihe': { skin: 'blue', logo: ['Vier in\nReihe', { font: 'lilita', colors: ['#ff4a4a', '#ffd21c'], edge: '#0d2458' }], cats: ['Brett', 'Klassiker', 'Top20'] },
    'ringe-duell': { skin: 'neon', neon: '#1fe0d0', logo: ['Ringe\nDuell', { style: 'neon', fill: ['#1fe0d0'] }], cats: ['Brett', 'Strategie'] },
    kaestchen: { skin: 'neon', neon: '#2fd4e0', logo: ['Kästchen\nJagd', { style: 'tiles', colors: ['#2fd4e0', '#ffd23c', '#ff5aa8', '#5cd06a'], ink: '#06242a' }], cats: ['Brett', 'Strategie'] },
    'memory-rennen': { tex: ['paper'], skin: 'wood', ratio: 9, logo: ['Memory\nRennen', { font: 'lilita', colors: ['#ff5a5a', '#ffb01c', '#58c83a', '#3aa8f0'], edge: '#3a1c06' }], cats: ['Klassiker', 'Action'] },
    farbflut: { skin: 'wood', logo: ['Farb\nflut', { font: 'lilita', fill: ['#fff6c0', '#ffb52a', '#e0552a'], edge: '#0d1440' }], cats: ['Brett', 'Strategie'] },
    farbjagd: { skin: 'black', ratio: 9, logo: ['Farb\njagd', { style: 'tiles', colors: ['#2fc04a', '#ffb01c', '#e82a34', '#2a7cf0'], ink: '#0a0a0c' }], cats: ['Action'] },
    flatterflug: { skin: 'blue', full: 1, logo: ['Flatter\nflug', { font: 'lilita', fill: ['#ffffff', '#ffe14a'], edge: '#1c4a8a' }], cats: ['Action', 'Top20'] },
    muehle: { skin: 'steel', logo: ['Mühle', { font: 'cinzel', fill: ['#ffffff', '#8a98a8'], edge: '#0c1014' }], cats: ['Brett', 'Klassiker', 'Strategie'] },
    backgammon: { skin: 'wooddark', logo: ['Back\ngammon', { font: 'rye', fill: ['#ffe9b0', '#c07f34'], edge: '#1c0c03' }], cats: ['Brett', 'Klassiker', 'Top20'] },
    parchis: { skin: 'stone', logo: ['Parchís'.replace('í', 'i'), { font: 'bangers', colors: ['#e8303a', '#2f7be0', '#2fae4a', '#ffc41c'], edge: '#3a2408' }], cats: ['Brett', 'Klassiker', 'Top20'] },
    weltreise: { skin: 'wood', logo: ['Welt\nreise', { font: 'lilita', fill: ['#ffffff', '#ffe27a', '#f0a01c'], edge: '#1c3a08' }], cats: ['Brett', 'Top20', 'Klassiker'] },
    sternenreise: { ratio: 1.35, skin: 'navy', logo: ['Sternen\nreise', { font: 'orbitron', fill: ['#ffffff', '#ffcf7a', '#e0702a'], edge: '#140612' }], cats: ['Brett'] },
    burgsturm: { skin: 'stone', logo: ['Burg\nsturm', { font: 'uncial', fill: ['#fff2c0', '#d08a2a'], edge: '#2a1406' }], cats: ['Brett', 'Strategie'] },
    seeschlacht: { tex: ['metaldark', 'metalblue'], skin: 'navy', frame: null, logo: ['See\nschlacht', { font: 'black', fill: ['#f0f6fa', '#7a90a4'], edge: '#08121c' }], cats: ['Strategie', 'Klassiker'] },
    umdreher: { tex: ['metallight'], skin: 'woodred', logo: ['Um\ndreher', { font: 'lilita', colors: ['#2f7be0', '#35c06a'], edge: '#1c0806' }], cats: ['Brett', 'Strategie'] },
    drehfuenf: { tex: ['grainred', 'graindark'], skin: 'woodred', logo: ['Dreh\nfünf', { style: 'balls', colors: ['#ffd23c', '#4a9af0', '#4ac86a', '#ff5a5a'], edge: '#2a0a04' }], cats: ['Brett', 'Strategie'] },
    kugelstoss: { skin: 'neon', neon: '#3aff6a', logo: ['Kugel\nstoß', { font: 'orbitron', fill: ['#e0ffd0', '#3ad05a'], edge: '#04160a' }], cats: ['Brett', 'Strategie'] },
    geisterlabyrinth: { skin: 'stone', logo: ['Geister\nlabyrinth', { font: 'creepster', fill: ['#c8f4ff', '#3a9af0'], edge: '#070a24' }], cats: ['Brett', 'Strategie'] },
    inkapfad: { skin: 'stone', ratio: 9, logo: ['Inka\nPfad', { font: 'rye', fill: ['#fff2a8', '#e8a21c', '#a85a08'], edge: '#2a1404', rim: '#6ab83a' }], cats: ['Brett'] },
    schafmarkt: { tex: ['grain'], skin: 'wood', logo: ['Schaf\nmarkt', { font: 'lilita', fill: ['#ffffff', '#e8e0cc'], edge: '#2a5a14' }], cats: ['Brett'] },
    kolonien: { skin: 'sand', logo: ['Kolonien', { font: 'cinzel', fill: ['#fff0c0', '#c88a3a'], edge: '#2a1406' }], cats: ['Strategie', 'Würfel', 'Top20'] },

    quiz: { tex: ['satinblue'], skin: 'black', full: 1, logo: ['Quiz', { style: 'tiles', colors: ['#ff4f6d', '#ffb300', '#39c24a', '#2a9dff'] }], cats: ['Klassiker', 'Top20'] },
    suchbild: { skin: 'purple', full: 1, logo: ['Such\nbild', { font: 'bangers', colors: ['#ffffff', '#ffe14a', '#8ad4ff', '#ff8ac0'], edge: '#4a1050', rim: '#ff5a8a' }], cats: ['Klassiker', 'Action'] },
    fehlersuche: { skin: 'wood', full: 1, logo: ['Fehler\nsuche', { font: 'bangers', fill: ['#ffffff', '#ffd23c'], edge: '#5a2a08' }], cats: ['Klassiker', 'Action'] },
    einmaleins: { skin: 'blue', full: 1, logo: ['Professor\nEule', { font: 'lilita', colors: ['#ffd23c', '#7ad04a'], edge: '#12407a' }], cats: ['Klassiker'] },
    bingo: { tex: ['paper'], skin: 'leather', full: 1, logo: ['Bingo', { style: 'balls', colors: ['#ff5a5a', '#ffb01c', '#58c83a', '#3aa8f0', '#b05af0'], edge: '#1c0c05' }], cats: ['Klassiker'] },
    fruchtwalzen: { tex: ['leatherblack', 'metal'], skin: 'juice', full: 1, logo: ['Frucht\nwalzen', { font: 'bangers', fill: ['#fff6a0', '#ffb01c', '#f0401c'], edge: '#4a0404' }], cats: ['Würfel', 'Klassiker'] },

    schlangen: { skin: 'neon', neon: '#ff8a1c', logo: ['Schlangen', { style: 'neon', fill: ['#ff8a1c'] }], cats: ['Action', 'Top20'] },
    reaktor: { tex: ['mesh', 'metaldark'], skin: 'metal', logo: ['Reaktor', { font: 'black', fill: ['#ffffff', '#8ac8ff', '#1f7ae0'], edge: '#0a1c33' }], cats: ['Action'] },
    doppelblick: { skin: 'felt', full: 1, logo: ['Doppel\nblick', { font: 'bangers', fill: ['#fff27a', '#ffc01c'], edge: '#0a3a1c' }], cats: ['Action', 'Top20'] },
    laserhockey: { skin: 'neon', neon: '#2f8aff', logo: ['Laser\nhockey', { style: 'neon', fill: ['#35b8ff'] }], cats: ['Action', 'Top20'] },
    billard: { skin: 'wooddark', logo: ['Billard', { font: 'rye', fill: ['#ffffff', '#c8e8d0', '#4aae6a'], edge: '#04190c' }], cats: ['Action', 'Klassiker'] },
    kanonenboote: { skin: 'navy', logo: ['Kanonen\nboote', { font: 'black', fill: ['#ffffff', '#a8d0f0'], edge: '#04224a' }], cats: ['Action'] },
    bollwerk: { skin: 'steel', logo: ['Bollwerk', { font: 'black', fill: ['#ffe9b0', '#c0702a'], edge: '#1c0a04' }], cats: ['Strategie', 'Action'] },
    rennen: { tex: ['asphalt', 'metaldark'], skin: 'steel', logo: ['Küsten\nrennen', { font: 'black', fill: ['#ffe23c', '#ff5a14'], edge: '#1c0a04' }], cats: ['Action', 'Top20'] },
  };
  const DEF = { skin: 'blue', cats: [] };

  const get = (id) => T[id] || DEF;
  /** Material und Farben als CSS-Variablen auf die Bühne legen. */
  function apply(stage, id) {
    const t = get(id), k = SKINS[t.skin] || SKINS.blue, s = stage.style;
    stage.dataset.skin = t.skin;
    if (k.tex) Art.use(k.tex);
    s.setProperty('--plate', k.tex ? 'linear-gradient(' + k.shade + ',' + k.shade + '),var(--tex-' + k.tex + ')' : k.bg);
    s.setProperty('--ink', k.ink); s.setProperty('--edge', k.edge); s.setProperty('--hi', k.hi);
    s.setProperty('--ink-sh', k.flat ? '0 1px 0 rgba(255,255,255,.55)' : '0 1px 2px rgba(0,0,0,.75)');
    s.setProperty('--btn1', k.btn[0]); s.setProperty('--btn2', k.btn[1]); s.setProperty('--btnink', k.btnInk);
    if (t.neon) s.setProperty('--neon', t.neon);
    stage.classList.toggle('glowskin', !!k.glow);
    if (t.frame) {
      const [f, b, r] = t.frame;
      if (f.startsWith('tex:')) { Art.use(f.slice(4)); s.setProperty('--frame', 'var(--tex-' + f.slice(4) + ')'); } else s.setProperty('--frame', 'linear-gradient(160deg,' + Art.lighter(f, 0.35) + ',' + f + ' 45%,' + Art.darker(f, 0.3) + ')');
      s.setProperty('--ground', b); s.setProperty('--fr', r + 'px'); stage.classList.add('framed');
    }
    if (t.tex) Art.use(...t.tex);
    if (t.back) { s.setProperty('--cb', Faces.back(...t.back)); }
  }
  /** Logo eines Spiels als SVG-Text. */
  const logo = (id, cls) => { const t = get(id); return t.logo ? Letters.svg(t.logo[0], t.logo[1], cls) : ''; };

  window.Themes = { get, apply, logo, SKINS, all: T };
})();
