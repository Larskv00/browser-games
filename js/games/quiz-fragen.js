/* Eigener Fragenkatalog für das Quiz: [Frage, richtige Antwort, falsch, falsch, falsch] je Kategorie und Stufe 1–3. */
(function () {
  'use strict';
  window.QUIZ_FRAGEN = {
    'Erdkunde': {
      1: [
        ['Was ist die Hauptstadt von Frankreich?', 'Paris', 'Lyon', 'Marseille', 'Nizza'],
        ['Welcher Fluss fließt durch Köln?', 'Rhein', 'Elbe', 'Donau', 'Main'],
        ['Auf welchem Kontinent liegt Ägypten?', 'Afrika', 'Asien', 'Europa', 'Südamerika'],
        ['Wie heißt der höchste Berg der Welt?', 'Mount Everest', 'K2', 'Kilimandscharo', 'Mont Blanc'],
        ['Was ist die Hauptstadt von Italien?', 'Rom', 'Mailand', 'Neapel', 'Venedig'],
      ],
      2: [
        ['Was ist die Hauptstadt von Australien?', 'Canberra', 'Sydney', 'Melbourne', 'Perth'],
        ['Welches ist der größte Ozean der Erde?', 'Pazifik', 'Atlantik', 'Indischer Ozean', 'Arktischer Ozean'],
        ['In welchem Land liegt die Inkastadt Machu Picchu?', 'Peru', 'Bolivien', 'Chile', 'Mexiko'],
        ['Welcher Fluss fließt durch Hamburg?', 'Elbe', 'Weser', 'Ems', 'Oder'],
        ['Wie heißt die größte heiße Wüste der Erde?', 'Sahara', 'Gobi', 'Kalahari', 'Atacama'],
      ],
      3: [
        ['Was ist die Hauptstadt von Kanada?', 'Ottawa', 'Toronto', 'Montreal', 'Vancouver'],
        ['Welches ist das flächenmäßig größte Land Afrikas?', 'Algerien', 'Sudan', 'Libyen', 'Kongo'],
        ['Wie heißt die tiefste bekannte Stelle der Weltmeere?', 'Marianengraben', 'Puerto-Rico-Graben', 'Tongagraben', 'Atacamagraben'],
        ['Welcher See ist der tiefste der Erde?', 'Baikalsee', 'Tanganjikasee', 'Kaspisches Meer', 'Oberer See'],
        ['Was ist die Hauptstadt der Mongolei?', 'Ulaanbaatar', 'Astana', 'Bischkek', 'Taschkent'],
      ],
    },
    'Geschichte': {
      1: [
        ['In welchem Jahr fiel die Berliner Mauer?', '1989', '1990', '1987', '1991'],
        ['Wer betrat als erster Mensch den Mond?', 'Neil Armstrong', 'Buzz Aldrin', 'Juri Gagarin', 'Michael Collins'],
        ['Wer baute die Pyramiden von Gizeh?', 'Die alten Ägypter', 'Die Römer', 'Die Griechen', 'Die Maya'],
        ['In welchem Jahr wurde Deutschland wiedervereinigt?', '1990', '1989', '1991', '1992'],
        ['Wer war der erste Bundeskanzler der Bundesrepublik?', 'Konrad Adenauer', 'Willy Brandt', 'Ludwig Erhard', 'Helmut Schmidt'],
      ],
      2: [
        ['Wer erreichte 1492 mit seinen Schiffen Amerika?', 'Christoph Kolumbus', 'Vasco da Gama', 'Ferdinand Magellan', 'Amerigo Vespucci'],
        ['Welche Stadt wurde 79 n. Chr. vom Vesuv verschüttet?', 'Pompeji', 'Rom', 'Neapel', 'Karthago'],
        ['Wer veröffentlichte 1517 die 95 Thesen?', 'Martin Luther', 'Johannes Calvin', 'Ulrich Zwingli', 'Erasmus von Rotterdam'],
        ['In welchem Jahr begann der Erste Weltkrieg?', '1914', '1912', '1916', '1918'],
        ['Wer war die erste Bundeskanzlerin Deutschlands?', 'Angela Merkel', 'Ursula von der Leyen', 'Andrea Nahles', 'Annegret Kramp-Karrenbauer'],
      ],
      3: [
        ['In welchem Jahr wurde die Bastille in Paris gestürmt?', '1789', '1776', '1799', '1815'],
        ['Wer war der erste römische Kaiser?', 'Augustus', 'Julius Caesar', 'Nero', 'Caligula'],
        ['In welchem Jahr endete der Dreißigjährige Krieg?', '1648', '1618', '1658', '1700'],
        ['Wie hieß die Hauptstadt des Aztekenreichs?', 'Tenochtitlan', 'Cusco', 'Chichén Itzá', 'Teotihuacán'],
        ['Welcher Pharao ist für sein 1922 entdecktes, fast unberührtes Grab berühmt?', 'Tutanchamun', 'Ramses II.', 'Cheops', 'Echnaton'],
      ],
    },
    'Natur': {
      1: [
        ['Wie viele Beine hat eine Spinne?', '8', '6', '10', '12'],
        ['Welches ist das größte Säugetier der Erde?', 'Blauwal', 'Afrikanischer Elefant', 'Giraffe', 'Pottwal'],
        ['Welches Gas nehmen Pflanzen für die Photosynthese auf?', 'Kohlendioxid', 'Sauerstoff', 'Stickstoff', 'Helium'],
        ['Welches ist das schnellste Landtier?', 'Gepard', 'Löwe', 'Pferd', 'Antilope'],
        ['Wie nennt man ein junges Pferd?', 'Fohlen', 'Kalb', 'Ferkel', 'Lamm'],
      ],
      2: [
        ['Wie viele Herzen hat ein Oktopus?', '3', '1', '2', '4'],
        ['Welcher Vogel kann rückwärts fliegen?', 'Kolibri', 'Spatz', 'Falke', 'Schwalbe'],
        ['Welches ist das größte Organ des Menschen?', 'Haut', 'Leber', 'Lunge', 'Gehirn'],
        ['Zu welcher Tiergruppe gehören Wale?', 'Säugetiere', 'Fische', 'Amphibien', 'Reptilien'],
        ['Wie viele Knochen hat ein erwachsener Mensch ungefähr?', '206', '150', '250', '300'],
      ],
      3: [
        ['Welches dieser Tiere hat bläuliches Blut?', 'Hummer', 'Hai', 'Frosch', 'Pinguin'],
        ['Was ist das härteste natürlich vorkommende Material?', 'Diamant', 'Quarz', 'Granit', 'Saphir'],
        ['Wie heißt die Wissenschaft von den Pilzen?', 'Mykologie', 'Ornithologie', 'Entomologie', 'Herpetologie'],
        ['Wie lange ist eine Elefantenkuh ungefähr trächtig?', '22 Monate', '9 Monate', '12 Monate', '30 Monate'],
        ['Welches Gas macht den größten Teil der Luft aus?', 'Stickstoff', 'Sauerstoff', 'Kohlendioxid', 'Argon'],
      ],
    },
    'Sport': {
      1: [
        ['Wie viele Spieler einer Fußballmannschaft stehen auf dem Feld?', '11', '10', '9', '12'],
        ['In welcher Sportart gibt es einen Touchdown?', 'American Football', 'Baseball', 'Basketball', 'Eishockey'],
        ['Wie viele Ringe hat das olympische Symbol?', '5', '4', '6', '7'],
        ['Welche Farbe hat das Trikot des Führenden der Tour de France?', 'Gelb', 'Grün', 'Rot', 'Weiß'],
        ['Wie viele Punkte zählt ein Freiwurf im Basketball?', '1', '2', '3', '0'],
      ],
      2: [
        ['Wie lang ist ein Marathon?', '42,195 km', '40 km', '42 km', '45,5 km'],
        ['In welchem Land fanden 1896 die ersten Olympischen Spiele der Neuzeit statt?', 'Griechenland', 'Frankreich', 'England', 'USA'],
        ['Wie viele Felder hat ein Schachbrett?', '64', '81', '100', '49'],
        ['Wie viele Spieler einer Volleyballmannschaft stehen auf dem Feld?', '6', '5', '7', '8'],
        ['Auf welchem Belag wird in Wimbledon gespielt?', 'Rasen', 'Sand', 'Hartplatz', 'Teppich'],
      ],
      3: [
        ['Wie viele Löcher hat ein normaler Golfplatz?', '18', '9', '12', '24'],
        ['In welcher Höhe hängt ein Basketballkorb?', '3,05 m', '2,80 m', '3,25 m', '3,50 m'],
        ['Wie hoch ist das höchste reguläre Break beim Snooker?', '147', '155', '140', '180'],
        ['Wie lange dauert ein Drittel im Eishockey?', '20 Minuten', '15 Minuten', '25 Minuten', '30 Minuten'],
        ['In welcher Stadt fanden die Olympischen Sommerspiele 1972 statt?', 'München', 'Berlin', 'Montreal', 'Moskau'],
      ],
    },
    'Kultur': {
      1: [
        ['Wer malte die Mona Lisa?', 'Leonardo da Vinci', 'Michelangelo', 'Raffael', 'Rembrandt'],
        ['Wie viele Saiten hat eine normale Gitarre?', '6', '4', '5', '8'],
        ['Wer schrieb „Romeo und Julia“?', 'William Shakespeare', 'Johann Wolfgang von Goethe', 'Friedrich Schiller', 'Charles Dickens'],
        ['Wie viele Zwerge leben bei Schneewittchen?', '7', '5', '6', '9'],
        ['Welches Instrument hat schwarze und weiße Tasten?', 'Klavier', 'Geige', 'Trompete', 'Harfe'],
      ],
      2: [
        ['Wer komponierte die „Mondscheinsonate“?', 'Ludwig van Beethoven', 'Wolfgang Amadeus Mozart', 'Johann Sebastian Bach', 'Frédéric Chopin'],
        ['Wie viele Tasten hat ein klassisches Klavier?', '88', '76', '92', '100'],
        ['Wer schrieb „Faust“?', 'Johann Wolfgang von Goethe', 'Friedrich Schiller', 'Gotthold Ephraim Lessing', 'Heinrich Heine'],
        ['Aus welchem Land stammt die Popgruppe ABBA?', 'Schweden', 'Norwegen', 'Dänemark', 'Finnland'],
        ['Wer malte „Die Sternennacht“?', 'Vincent van Gogh', 'Claude Monet', 'Pablo Picasso', 'Paul Cézanne'],
      ],
      3: [
        ['Wie viele Sinfonien hat Beethoven vollendet?', '9', '7', '10', '12'],
        ['In welcher Stadt steht das Opernhaus „Teatro alla Scala“?', 'Mailand', 'Rom', 'Venedig', 'Neapel'],
        ['Wer schrieb den Roman „Der Process“?', 'Franz Kafka', 'Thomas Mann', 'Hermann Hesse', 'Stefan Zweig'],
        ['Wer schuf die Skulptur „Der Denker“?', 'Auguste Rodin', 'Michelangelo', 'Donatello', 'Gian Lorenzo Bernini'],
        ['Aus welchem Land stammt der Tango ursprünglich?', 'Argentinien', 'Spanien', 'Brasilien', 'Kuba'],
      ],
    },
    'Wissenschaft': {
      1: [
        ['Was ist H₂O?', 'Wasser', 'Salz', 'Sauerstoff', 'Wasserstoffperoxid'],
        ['Wie viele Planeten hat unser Sonnensystem?', '8', '9', '7', '10'],
        ['Welcher Planet ist der Sonne am nächsten?', 'Merkur', 'Venus', 'Mars', 'Erde'],
        ['Bei wie viel Grad Celsius kocht Wasser auf Meereshöhe?', '100', '90', '80', '120'],
        ['Welcher Planet wird „der Rote Planet“ genannt?', 'Mars', 'Jupiter', 'Venus', 'Saturn'],
      ],
      2: [
        ['Was ist das chemische Zeichen für Gold?', 'Au', 'Ag', 'Go', 'Gd'],
        ['Wer entwickelte die Relativitätstheorie?', 'Albert Einstein', 'Isaac Newton', 'Max Planck', 'Niels Bohr'],
        ['Welches ist der größte Planet unseres Sonnensystems?', 'Jupiter', 'Saturn', 'Neptun', 'Uranus'],
        ['Wie schnell ist Licht im Vakuum ungefähr?', '300.000 km/s', '30.000 km/s', '3.000 km/s', '3 Millionen km/s'],
        ['Was misst ein Barometer?', 'Luftdruck', 'Temperatur', 'Luftfeuchtigkeit', 'Windgeschwindigkeit'],
      ],
      3: [
        ['Welches Element hat die Ordnungszahl 1?', 'Wasserstoff', 'Helium', 'Sauerstoff', 'Lithium'],
        ['Wer erfand in Europa den Buchdruck mit beweglichen Lettern?', 'Johannes Gutenberg', 'Martin Luther', 'Albrecht Dürer', 'Leonardo da Vinci'],
        ['Wie viele Bit hat ein Byte?', '8', '4', '16', '10'],
        ['Was ist das chemische Zeichen für Eisen?', 'Fe', 'Ei', 'Ir', 'F'],
        ['In welcher Einheit misst man elektrische Spannung?', 'Volt', 'Ampere', 'Ohm', 'Watt'],
      ],
    },
  };
})();
