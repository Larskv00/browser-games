# Spieletisch

Browser-Nachbau eines Kneipen-Spieletischs für den privaten Gebrauch: 80 kleine Spiele für bis zu 4 Personen an **einem** Bildschirm (Touch-Tisch, Tablet oder PC mit Maus). Eigene Namen und eigene Grafik, keine Original-Assets.

## Starten

- **Ohne alles:** `index.html` im Browser öffnen (funktioniert auch offline, kein Build nötig).
- **Mit lokalem Server:** `python3 -m http.server 8765` und dann <http://localhost:8765> öffnen.
- **Eine Datei zum Weitergeben:** `python3 tools/bundle.py` erzeugt `dist/spieletisch.html` mit allem drin.

Im Menü oben rechts gibt es Vollbild und Ton an/aus, unten lassen sich die Spiele nach Kategorie, Spielerzahl und Name ordnen. Ein Spiel lässt sich direkt über die Adresse öffnen, z. B. `index.html#farbflut`.

## Runden, Bestenliste und Effekte

- **Mehrere Runden:** Bei Spielen, in denen Punkte gesammelt werden, lässt sich vor dem Start die Rundenzahl wählen (zum Beispiel 5 bei den Fruchtwalzen). Zwischen den Runden erscheint der Zwischenstand, am Ende geht es auf Wunsch mit „Weiter“ in die nächste Runde. Brettspiele zählen stattdessen die Siege.
- **Bestenliste:** Jedes Punktespiel hat eine eigene Bestenliste. Nach dem Ergebnis trägt sich ein, wer möchte. Die Listen liegen nur im Browser (`localStorage`), getrennt nach Rundenzahl.
- **Effekte:** Karten fliegen vom Stapel in die Hand, Chips in den Topf, Figuren laufen Feld für Feld, Treffer sprühen Funken. Wer im System „weniger Bewegung“ eingestellt hat, sieht alles ohne Animation.

## Spiele (Phase 1: Grundgerüst und schnelle Spiele)

| Spiel | Vorbild-Mechanik | Spieler | Layout |
|---|---|---|---|
| Vier in Reihe | Get4 / Vier gewinnt | 2, auch gegen Computer | gemeinsames Brett |
| Ringe-Duell | Tic Tac Four (Ringe in 3 Größen) | 2–4, Computer möglich | gemeinsames Brett |
| Kästchen-Jagd | Dots & Boxes mit ×2, ×3 und Bomben | 2–4, Computer möglich | gemeinsames Brett |
| Memory-Rennen | Memory, alle suchen gleichzeitig am selben Kartenfeld, jede Runde wird das Feld größer | 1–4, Computer möglich | gemeinsames Brett |
| Farbflut | Indian Colour (Farbe wählen, Gebiet erobern) | 2–4, Computer möglich | gemeinsames Brett |
| Farbjagd | Cubex: auf dem gemeinsamen Feld wachsen Steine, nur die eigene Farbe antippen | 1–4, Computer möglich | gemeinsames Brett |
| Flatterflug | Jumpybird: 60 s durch die Lücken fliegen, Münzen sammeln, nach einem Absturz geht es weiter | 1–4, Computer möglich | eigene Bereiche |

## Spiele (Phase 2: Karten)

Patiencen spielen alle gleichzeitig mit demselben Blatt, jeder im eigenen Bereich. Wer fertig ist, tippt auf „Fertig“.

| Spiel | Vorbild-Mechanik | Spieler | Layout |
|---|---|---|---|
| Solitär | Solitaire (Klondike, Karte und dann Ziel antippen) | 1–4 | eigene Bereiche |
| Solitär Tipp | Solitaire Fun (Karte springt selbst) | 1–4 | eigene Bereiche |
| Teppich | Carpet | 1–4 | eigene Bereiche |
| Golf-Patience | Golf Solitaire, Space Towers | 1–4 | eigene Bereiche |
| Drei Türme | Magic Towers (Türme, Serien- und Tempo-Bonus) | 1–4 | eigene Bereiche |
| Paare | Two of a kind | 1–4 | eigene Bereiche |
| Elf | Eleven | 1–4 | eigene Bereiche |
| Kartenkrieg | Card War | 2–4, Computer möglich | gemeinsamer Tisch |
| Kartenpiraten | Card Pirates (Echtzeit, eins höher oder tiefer) | 2–4, Computer möglich | gemeinsamer Tisch |
| 31 | Swimming / Schwimmen | 2–4, Computer möglich | gemeinsamer Tisch |
| Hawaii-31 | Swimming Hawaii (drei Asse beenden die Runde) | 2–4, Computer möglich | gemeinsamer Tisch |
| Black Jack | Black Jack gegen die Bank | 1–4, Computer möglich | gemeinsamer Tisch |
| Black-Jack-Duell | Black Jack (Battle) mit Setzrunde und gemeinsamem Topf | 2–4, Computer möglich | gemeinsamer Tisch |

## Spiele (Phase 3: Würfel)

| Spiel | Vorbild-Mechanik | Spieler | Layout |
|---|---|---|---|
| Würfelblock | Kniffel (5 Würfel, 13 Felder) | 1–4, alle gleichzeitig | eigene Bereiche |
| Würfelblock Turbo | Knuffel (25 s pro Zug) | 1–4, alle gleichzeitig | eigene Bereiche |
| Symbolwalzen | Pick Up (5 Walzen mit Symbolen und Nieten, höchstens 2 halten, Zeitbonus) | 1–4, alle gleichzeitig | eigene Bereiche |
| Würfelflitzer | Crazy Dice (schnell die Zahlen umklappen, die zu den Würfeln passen, einzeln oder zusammen) | 1–4, Computer möglich | eigene Bereiche |
| Bluff-Würfel | Liars Dice (verdeckt bieten oder anzweifeln, Einsen sind Joker) | 2–4, Computer möglich | gemeinsamer Tisch |
| Gipfelsturm | Cant Stop (Push-your-luck, Spalten 2–12) | 2–4, Computer möglich | gemeinsamer Tisch |
| Kippwürfel | Cublino (Würfel kippen, Kämpfe, gegnerische Grundlinie erreichen) | 2, Computer möglich | gemeinsamer Tisch |

Der Würfel-Baustein liegt in `js/core/dice.js`, der Karten-Baustein in `js/core/cards.js` (Deck, Kartengrafik in HTML/CSS, `Cards.registerSolo` für Patiencen).

## Spiele (Phase 4: Raster-Puzzle)

Alle Puzzles außer dem Pharaonenschatz laufen für 1–4 Spieler gleichzeitig in eigenen Bereichen, mit gleichem Startbrett. Bedienung per Tippen, Wischen oder Ziehen, Spieler unten zusätzlich mit Pfeiltasten.

| Spiel | Mechanik |
|---|---|
| Verdoppler | Zahlen schieben und verdoppeln |
| Würfelfusion | Würfel legen, drei gleiche verschmelzen |
| Schiebebild | Steine schieben, bis die Mitte der Vorlage gleicht |
| Blockraster | Formen legen, volle Reihen und Spalten räumen |
| Symbolreihen | Symbolstreifen in vier Kästen legen, drei gleiche in einer Linie verschwinden |
| Fruchtgruppen | Gruppen vom Rezept abräumen, Saftglas füllt Bombe, Blitz und Regenbogen, leeres Feld gibt Bonus |
| Wollknäuel | Gruppen mit Levelzielen, große Gruppen werden Raketen und Bomben |
| Kristallkette | Gleiche Kristalle verbinden, sie verschmelzen, platzen und lassen Nachbarn wachsen |
| Murmelfall | Murmeln in fünf Rinnen, drei gleiche Farben oder Zahlen in einer Linie verschwinden |
| Bonbongarten | Klassisches Match 3 |
| Dreierkette | Match 3 mit Bombe und Stern |
| Auftragsmatch | Match 3 mit Aufträgen |
| Pharaonenschatz | Reihum Steintafeln ins gemeinsame Feld schieben, drei gleiche Zeichen in einer Linie |
| Schatzsuche | Steine und Felsen wegräumen, damit die Schätze nach unten fallen |
| Reihenschieber | Ganze Reihen und Spalten verschieben |
| Steigflut | Reihen steigen von unten, waagerecht tauschen |
| Tempelblöcke | Blöcke seitlich schieben, Reihen füllen |
| Picknickkorb | Drei gleiche sammeln, Korb mit 7 Plätzen |
| Mahjong-Solitär | Mahjong-Solitär, lösbar gemischt |

Der Raster-Baustein liegt in `js/core/grid.js` (Rasteransicht mit Animation, drehungssichere Eingabe, Wischen, Gruppen, Schwerkraft).

## Spiele (Phase 5: Brettspiele)

| Spiel | Mechanik | Spieler |
|---|---|---|
| Mühle | Setzen, ziehen, springen, Mühlen schlagen | 2, Computer möglich |
| Backgammon | Mit Verdopplungswürfel, Gammon und Backgammon | 2, Computer möglich |
| Parchís | Zwei Würfel, mit 5 raus, Sperren bauen, Schlagen gibt 20 Felder extra | 2–4, Computer möglich |
| Weltreise | Mit 6 raus, schlagen, vier Figuren heimbringen | 2–4, Computer möglich |
| Sternenreise | Eine Runde ums Brett mit Ereignisfeldern, zwei Raketen | 2–4, Computer möglich |
| Burgsturm | Zur Burg in der Mitte laufen, Blocker versetzen, schlagen | 2–4, Computer möglich |
| Seeschlacht | Schiffe versenken mit mehreren Flotten | 2–4, Computer möglich (eigene Bereiche) |
| Umdreher | Reversi für 2–4 Spieler | 2–4, Computer möglich |
| Drehfünf | Kugel setzen, Teilbrett drehen, fünf in einer Reihe | 2–4, Computer möglich |
| Kugelstoß | 1–3 Kugeln schieben, 3 gegnerische vom Brett stoßen | 2–3, Computer möglich |
| Geisterlabyrinth | Gänge des Spukschlosses verschieben und die wertvollsten Schätze holen | 2–4, Computer möglich |
| Schafmarkt | Verdeckt mit den Steinen 0 bis 15 bieten, nach jedem Zug sind alle Steine wieder verdeckt | 2–4, Computer möglich |
| Kolonien | Länder mit Würfeln angreifen, Nachschub je verbundenem Gebiet | 2–4, Computer möglich |

Der Brett-Baustein liegt in `js/core/board.js` (SVG-Helfer, Würfelreihe).

## Spiele (Phase 6: Poker und Inhaltsspiele)

| Spiel | Mechanik | Spieler |
|---|---|---|
| Texas Hold'em | No Limit, 30 s pro Zug, Nebentöpfe, steigende Blinds, 15 Hände | 2–4, Computer möglich |
| Omaha | Wie Hold'em, 4 Karten, genau 2 davon nutzen | 2–4, Computer möglich |
| Klopf-Poker | Fünf offene Pokerblätter mit Handkarten verbessern und den anderen abnehmen | 2–4, Computer möglich |
| Quiz | 18 Fragen in 3 Stufen, ab Stufe 2 wählt der Letzte die Kategorie, Stufe 3 zählt doppelt | 1–4, Computer möglich |
| Fehlersuche | 5 Unterschiede in selbst erzeugten Bildpaaren, Fehler kosten Zeit | 1–4 |
| Professor Eule | Einmaleins, 10 Runden mit je 3 Aufgaben | 1–4, Computer möglich |
| Bingo | Zwei Karten im Blick, gezogene Zahlen schnell markieren, Bingo rufen | 1–4, Computer möglich |
| Fruchtwalzen | 5 Walzen drehen und halten, Kombinationen eintragen (Full House nur mit Drilling und Paar), 🔥 als Joker, 5 Runden | 1–4, Computer möglich |

Der Poker-Baustein liegt in `js/core/poker.js` (Handbewertung, Omaha-Regel, Nebentöpfe, Gewinnchance per Simulation). Die Quizfragen stehen in `js/games/quiz-fragen.js` und lassen sich dort erweitern.

## Spiele (Phase 7: Echtzeit und Physik)

| Spiel | Mechanik | Spieler |
|---|---|---|
| Schlangenduell | Schlangen mit Spur lenken, Lücken, Extras ⚡ 🐢 👻 🧹, 5 Runden | 2–4, Computer möglich |
| Reaktor | Regel der Runde erkennen und als Erster drücken, Fehldruck kostet | 2–4, Computer möglich |
| Doppelblick | Gemeinsames Symbol der eigenen Karte und der Karte in der Mitte finden (57 Karten, je 8 Symbole) | 1–4, Computer möglich |
| Laserhockey | Air-Hockey mit Ziehen, ein Tor pro Spielerseite, bis 7 Tore | 2–4, Computer möglich |
| Billard | 8 Ball mit Kugelphysik (Reibung, Banden, Taschen), Zielen per Schleuder-Ziehen, Fouls | 2, Computer möglich |
| Kanonenboote | Boote lenken und schießen, Inseln, 3 Leben | 2–4, Computer möglich |
| Sphero | Zahlenkugeln an kreisende Masse schießen, 3 gleiche verschmelzen | 1–4, Computer möglich |
| Blasen 2048 | Bubble Shooter mit Zahlen, gleiche verschmelzen bis 2048 | 1–4, Computer möglich |
| Bollwerk | Echtzeit-Strategie: Truppen, Türme und Ausbau, die Burg wehrt sich, Endboss nach 5 Minuten | 2–4, Computer möglich |
| Küstenrennen | Autorennen von oben auf 3 Strecken mit Turbofeldern, 3 Runden | 1–4, Computer möglich |

## Spiele (Phase 8: die letzten drei)

| Spiel | Mechanik | Spieler |
|---|---|---|
| Dschungeltürme | Karten eins höher oder tiefer legen, drei Stufen mit immer mehr Tempeltürmen, nach jeder Stufe scheidet der Letzte aus | 1–4, Computer möglich |
| Inka-Pfad | Farbige Steine spielen und mit zwei Masken über Steinkugeln in den Tempel laufen, Stacheln und Goldfiguren. Eigene Regeln, weil es zum Vorbild keine Beschreibung gibt | 2–4, Computer möglich |
| Suchbild | Fünf Unterschiede in sechs gezeichneten Szenen, jeder Fehler beschleunigt die Uhr, drei Joker | 1–4 |

Der Arena-Baustein in `js/core/arena.js` stellt ein Canvas mit festen Weltkoordinaten, Halteknöpfe für mehrere Finger gleichzeitig und Tastatur-Abfrage bereit. Tastatur am Rechner: Spieler 1 lenkt mit den Pfeiltasten, Spieler 2 mit A/D (und W/S).

## Aufbau

```
index.html            lädt alles (klassische Skripte, kein Build)
css/style.css         Grundgestaltung für Tisch und Spiele
css/look.css          Materialien, Bretter, Karten, Steine (Aussehen nach dem Vorbild des Originaltischs)
css/menu.css          Spielauswahl und Spielerwahl
css/fonts.css         neun eingebettete freie Schriften für Logos und Zahlen
js/core/util.js       Helfer: DOM, Zufall mit Startwert, Töne (WebAudio)
js/core/menu.js       Spielauswahl (Titelbilder, Tipps, Kategorien) und Spielerwahl
js/core/table.js      Grundgerüst: Tisch-Layouts, Punkte, Ergebnis
js/core/rounds.js     legt je Spiel fest, ob Punkte über mehrere Runden oder Siege zählen
js/core/best.js       Bestenlisten im Browser-Speicher
js/core/effects.js    Funken, aufsteigende Punkte, fliegende Karten und Chips, Wackeln, Banner
css/effects.css       Animationen, Rundenanzeige und Bestenliste
js/core/cards.js      Karten-Baustein: Deck, Kartengrafik, Rahmen für Patiencen
js/core/dice.js       Würfel-Baustein: Würfelgrafik mit Augen oder Symbolen
js/core/reels.js      Walzen-Baustein: drehende Walzen für Fruchtwalzen und Symbolwalzen
js/core/grid.js       Raster-Baustein für Puzzles und Match 3
js/core/board.js      Brett-Baustein: SVG-Helfer für Brettspiele
js/core/poker.js      Poker-Baustein: Handbewertung und Töpfe
js/core/arena.js      Arena-Baustein: Canvas, Halteknöpfe, Tastatur
js/art/*.js           alle Zeichnungen, siehe unten
js/games/*.js         die Spiele, jedes meldet sich mit Table.register({...}) an
img/covers/*.webp     Titelbilder, gemalt mit tools/covers.js
assets/fonts/         Schriftdateien mit ihren Lizenzen
tests/smoke.js        Browser-Test mit Playwright
tools/bundle.py       packt alles in eine HTML-Datei
tools/covers.js       malt die Titelbilder neu (braucht Playwright)
```

### Grafik

Alles ist selbst gezeichnet, es gibt keine Bilder oder Logos vom Original. Die Oberflächen (Holz, Filz, Stein, Leder, Metall, Sand, Wasser …) entstehen beim Laden aus Rauschen und Verläufen.

| Datei | Inhalt |
|---|---|
| `textures.js` | gemalte Oberflächen, als CSS-Variable `--tex-<name>` oder auf dem Canvas |
| `themes.js` | je Spiel: Material der Anzeigen, Rahmen, Logo, Kartenrücken, Kategorien |
| `scenes.js` | je Spiel die Kulisse hinter dem Spielfeld |
| `symbols.js` | rund 200 Figuren und Spielsteine als SVG, `Sym.h('anker')` |
| `letters.js` | Schriftzüge für die Logos |
| `faces.js`, `mahjong.js` | Kartenbilder und Mahjong-Steine |
| `kit.js`, `paint.js` | Bausteine für Brettspiele (SVG) und Echtzeitspiele (Canvas) |

Neues Spiel oder geändertes Logo: Eintrag in `themes.js` und `scenes.js`, Zeile in `tools/covers.js`, dann `node tools/covers.js mein-spiel`.

Die Schriften Lilita One, Bangers, Black Ops One, Orbitron, Pirata One, Cinzel Decorative, Creepster, Rye und Uncial Antiqua stehen unter der SIL Open Font License 1.1. Die Lizenztexte liegen in `assets/fonts/`.

### Tisch-Layouts

- `layout: 'board'` – ein gemeinsames Spielfeld in der Mitte (`ctx.center`), jede Person hat eine eigene Leiste an ihrer Tischseite (`ctx.bars[i]`), zu ihr gedreht. Reihenfolge der Sitze: unten, links, oben, rechts.
- `layout: 'zones'` – jede Person bekommt einen eigenen Bereich (`ctx.zones[i].body`), jeder zu seiner Tischseite gedreht. Auf breiten Bildschirmen sitzen zwei in der Mitte und je einer links und rechts. Gut für Spiele, bei denen alle gleichzeitig spielen.

Alle Eingaben laufen über Pointer Events (`ctx.tap`), so können mehrere Finger gleichzeitig tippen.

### Neues Spiel anlegen

```js
Table.register({
  id: 'mein-spiel', name: 'Mein Spiel', category: 'Brett', accent: '#ff8a3d',
  minPlayers: 2, maxPlayers: 4, cpu: false, layout: 'board',
  icon: '<svg viewBox="0 0 100 100">…</svg>',
  description: 'Ein Satz.', rules: ['Regel 1', 'Regel 2'],
  start(ctx) {
    // ctx.players, ctx.center / ctx.bars / ctx.zones, ctx.tap, ctx.after, ctx.every, ctx.loop,
    // ctx.setScore(i, v), ctx.setStatus(i, text), ctx.setActive(i), ctx.timerBar(sek, fn), ctx.finish({ scores }),
    // ctx.fx.burst / pop / shake / cards / coins für Effekte, ctx.starter() für den Startspieler
    return { destroy() {} };
  },
});
```

Dann die Datei in `index.html` eintragen.

## Testen

```
python3 -m http.server 8765 &
npm i -D playwright   # falls noch nicht vorhanden
node tests/smoke.js
```

Der Test spielt die Rundenspiele Computer gegen Computer bis zum Ende, prüft Eingaben in allen Spielen und meldet JavaScript-Fehler. Er arbeitet in mehreren Fenstern gleichzeitig. Nur bestimmte Spiele prüfen: `node tests/smoke.js http://localhost:8765/ quiz,billard`.
