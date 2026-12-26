/*
 * Runden: legt je Spiel fest, ob Punkte über mehrere Runden gesammelt werden (mit Bestenliste)
 * oder ob Siege gezählt werden (Brettspiele ohne Punktesammeln).
 */
(function () {
  'use strict';
  /** Punktespiel: def = übliche Rundenzahl */
  const S = (def, opts, best) => ({ kind: 'sum', def, opts: opts || [1, 3, 5, 10], best: best !== false });
  const W = { kind: 'wins', def: 1, opts: [1, 3, 5], best: false };
  const CFG = {
    // kurze Punktespiele
    fruchtwalzen: S(5), farbjagd: S(5), flatterflug: S(3), 'memory-rennen': S(3), farbflut: S(3), kaestchen: S(3), bingo: S(4, [1, 2, 4, 6]),
    symbolwuerfel: S(5), klopfpoker: S(5), reaktor: S(3), doppelblick: S(3), schlangen: S(1, [1, 2, 3]), rennen: S(3), wuerfelflitzer: S(1, [1, 2, 3]),
    // Puzzles im eigenen Bereich
    solitaer: S(2, [1, 2, 3, 5]), 'solitaer-tipp': S(2, [1, 2, 3, 5]), teppich: S(3), golf: S(5), 'drei-tuerme': S(5), 'dschungeltuerme': S(1, [1, 2, 3]), paare: S(5), elf: S(5),
    verdoppler: S(1, [1, 2, 3, 5]), wuerfelfusion: S(3), schiebebild: S(3), blockraster: S(3), symbolreihen: S(1, [1, 2, 3]), fruchtgruppen: S(3), wollknaeuel: S(3), kristallkette: S(3), murmelfall: S(3),
    bonbongarten: S(3), dreierkette: S(3), auftragsmatch: S(3), pharaonenschatz: S(1, [1, 2, 3]), schatzsuche: S(5), reihenschieber: S(3), steigflut: S(3),
    tempelbloecke: S(3), picknickkorb: S(3), mahjong: S(1, [1, 2, 3, 5]), sphero: S(3), blasen2048: S(3),
    // lange Partien mit eigener Zählung
    wuerfelblock: S(1, [1, 3, 5]), 'wuerfelblock-turbo': S(1, [1, 3, 5]), blackjack: S(1, [1, 2, 3]), 'blackjack-duell': S(1, [1, 2, 3]), holdem: S(1, [1, 2, 3]), omaha: S(1, [1, 2, 3]),
    kartenkrieg: S(1, [1, 3, 5]), schafmarkt: S(3, [1, 3, 5]), geisterlabyrinth: S(1, [1, 2, 3]), quiz: S(1, [1, 2, 3]), fehlersuche: S(1, [1, 2, 3]), suchbild: S(1, [1, 2, 3]), einmaleins: S(1, [1, 2, 3]), bollwerk: S(1, [1, 3, 5]), kanonenboote: S(3), inkapfad: S(3, [1, 3, 5]),
    backgammon: S(1, [1, 3, 5, 7], false),
  };
  const get = (id) => CFG[id] || W;
  const word = (n) => n + (n === 1 ? ' Runde' : ' Runden');

  /** Neue Serie über n Runden. */
  function create(game, players, n) {
    const c = get(game.id);
    return { cfg: c, n: n || c.def, step: n || c.def, round: 1, totals: players.map(() => 0), wins: players.map(() => 0), last: null };
  }
  /** Ergebnis einer Runde verbuchen. */
  function book(s, scores, winners) {
    s.last = scores;
    s.totals = s.totals.map((t, i) => t + (scores ? Math.round((scores[i] || 0) * 10) / 10 : 0));
    winners.forEach((i) => { s.wins[i]++; });
  }
  window.Rounds = { get, create, book, word };
})();
