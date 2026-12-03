'use strict';
/* Eröffnungen: Kurse (zum Lernen und Üben) + Namensliste (für „Buchzug“ und Eröffnungsnamen).
   Züge in SAN, Kommentare in {geschweiften Klammern} gehören zum Zug davor. */
(function (G) {
  const COURSES = [
    {
      id: 'italienisch', name: 'Italienisch', side: 'w', icon: '♗', level: 'ab 500',
      desc: 'Dein Repertoire mit 1.e4: schnelle Entwicklung, Läufer auf c4 zielt auf f7. Dazu Antworten auf die häufigsten Verteidigungen.',
      lines: [
        { id: 'it-giuoco', name: 'Giuoco Piano – der ruhige Aufbau', pgn: `1.e4 {Besetzt das Zentrum und öffnet Dame und Läufer.} e5 2.Nf3 {Entwickelt den Springer und greift sofort e5 an.} Nc6 {Schwarz deckt e5.} 3.Bc4 {Der Läufer zielt auf f7 – den schwächsten Punkt, nur vom König gedeckt.} Bc5 4.c3 {Bereitet d4 vor und schafft dem Läufer ein Rückzugsfeld.} Nf6 5.d3 {Ruhig: deckt e4. Erst entwickeln, dann angreifen.} d6 6.O-O {König in Sicherheit – rochiere früh.} O-O 7.Re1 {Turm hinter den e-Bauern, e4 ist jetzt doppelt gedeckt.} a6 {Schwarz plant ...Na5 oder ...b5 gegen deinen Läufer.} 8.Bb3 {Läufer weicht schon jetzt aus – kein Tempoverlust später.} Ba7 9.Nbd2 {Der Springer wandert über d2–f1 nach g3: ein typisches Manöver.}` },
        { id: 'it-zweispringer', name: 'Zweispringerspiel mit 4.d3', pgn: `1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 {Schwarz greift e4 an.} 4.d3 {Deckt e4 – solide und ohne Risiko.} Be7 5.O-O O-O 6.Re1 d6 7.c3 {Der Läufer bekommt Luft auf c2.} Na5 {Greift deinen Läufer an.} 8.Bb5 {Zwischenstation, damit der Läufer nicht getauscht wird.} a6 9.Ba4 b5 10.Bc2 {Der Läufer steht sicher und zielt später auf den Königsflügel.} c5 11.Nbd2 {Springer folgt über f1 nach g3 oder e3.}` },
        { id: 'it-philidor', name: 'Gegen Philidor (2...d6)', pgn: `1.e4 e5 2.Nf3 d6 {Philidor: solide, aber etwas passiv.} 3.d4 {Sofort ins Zentrum – du hast mehr Raum.} exd4 4.Nxd4 {Zentraler Springer, freie Linien.} Nf6 5.Nc3 Be7 6.Bc4 {Läufer auf die aktivste Diagonale.} O-O 7.O-O {Beide Könige sicher – du hast das freiere Spiel.}` },
        { id: 'it-petrow', name: 'Gegen Russisch (2...Nf6)', pgn: `1.e4 e5 2.Nf3 Nf6 {Schwarz greift lieber selbst an.} 3.Nxe5 {Nimm den Bauern!} d6 {Wichtig für Schwarz. Nach 3...Nxe4? gewinnt 4.Qe2 Material.} 4.Nf3 {Springer zieht sich zurück.} Nxe4 5.d4 d5 6.Bd3 {Läufer gegen den Springer auf e4, danach O-O und Re1.}` },
        { id: 'it-alapin', name: 'Gegen Sizilianisch: 2.c3', pgn: `1.e4 c5 {Sizilianisch – die häufigste Antwort.} 2.c3 {Alapin: bereitet d4 vor und vermeidet viel Theorie.} d5 3.exd5 Qxd5 4.d4 {Jetzt steht das Zentrum.} Nf6 5.Nf3 e6 6.Be2 {Ruhig entwickeln, dann O-O.} Nc6 7.O-O {König sicher, Plan: Be3, Nbd2/Na3, c4.}` },
        { id: 'it-alapin2', name: 'Gegen Sizilianisch: 2.c3 Nf6', pgn: `1.e4 c5 2.c3 Nf6 {Schwarz greift e4 an.} 3.e5 {Vertreibt den Springer.} Nd5 4.d4 cxd4 5.Nf3 {Erst entwickeln – den Bauern holst du gleich.} Nc6 6.cxd4 d6 7.Bc4 {Greift den Springer d5 an.} Nb6 8.Bb5 {Fesselt den Springer c6.}` },
        { id: 'it-franz', name: 'Gegen Französisch: Vorstoß', pgn: `1.e4 e6 {Französisch.} 2.d4 d5 3.e5 {Vorstoß: du gewinnst Raum am Königsflügel.} c5 {Schwarz greift die Bauernkette an der Basis an.} 4.c3 {Stützt d4.} Nc6 5.Nf3 Qb6 {Drei Angreifer gegen d4.} 6.Be2 cxd4 7.cxd4 Nge7 8.Na3 {Der Springer will nach c2 und deckt d4.}` },
        { id: 'it-caro', name: 'Gegen Caro-Kann: Vorstoß', pgn: `1.e4 c6 {Caro-Kann.} 2.d4 d5 3.e5 {Vorstoß: Raumvorteil.} Bf5 {Der Läufer kommt vor die Bauernkette.} 4.Nf3 e6 5.Be2 {Einfach entwickeln.} c5 6.Be3 {Deckt d4.} Nd7 7.O-O {König sicher, danach c3 oder c4.}` },
        { id: 'it-skandi', name: 'Gegen Skandinavisch', pgn: `1.e4 d5 {Skandinavisch: Schwarz greift sofort an.} 2.exd5 Qxd5 3.Nc3 {Entwicklung mit Tempo – die Dame muss weg.} Qa5 4.d4 Nf6 5.Nf3 c6 6.Bc4 Bf5 7.Bd2 {Hebt die Fesselung des Springers auf.} e6 8.O-O {Du bist besser entwickelt.}` },
        { id: 'it-pirc', name: 'Gegen Pirc (1...d6)', pgn: `1.e4 d6 2.d4 {Nimm das Zentrum, wenn Schwarz es dir lässt.} Nf6 3.Nc3 {Deckt e4.} g6 4.Nf3 Bg7 5.Be2 O-O 6.O-O {Klassischer Aufbau: großes Zentrum, sichere Figuren.}` }
      ]
    },
    {
      id: 'london', name: 'Londoner System', side: 'w', icon: '♖', level: 'ab 500',
      desc: 'Ein Aufbau für (fast) alles: d4, Bf4, e3, Nf3, Bd3, c3, Nbd2. Wenig Theorie, klare Pläne.',
      lines: [
        { id: 'ld-klassisch', name: 'Grundaufbau gegen ...d5 und ...e6', pgn: `1.d4 {Besetzt das Zentrum, d4 ist von der Dame gedeckt.} d5 2.Bf4 {Der Läufer kommt VOR e3 heraus – sonst wäre er eingesperrt.} Nf6 3.e3 {Stützt d4 und öffnet den zweiten Läufer.} e6 4.Nf3 Bd6 {Schwarz will deinen guten Läufer tauschen.} 5.Bg3 {Weicht aus. Nach ...Bxg3 hxg3 bekommst du die offene h-Linie.} O-O 6.Bd3 c5 7.c3 {Das „Haus“: d4 steht felsenfest.} Nc6 8.Nbd2 b6 9.Ne5 {Plan: f4, Qf3 und Angriff am Königsflügel.}` },
        { id: 'ld-qb6', name: 'Gegen ...c5 und ...Qb6', pgn: `1.d4 d5 2.Bf4 c5 {Schwarz greift d4 sofort an.} 3.e3 Nc6 4.c3 {Stützt d4.} Qb6 {Greift b2 an – die typische Falle für Londoner.} 5.Qb3 {Die beste Antwort: Damentausch oder Schwarz muss sich festlegen.} c4 6.Qc2 {Die Dame steht gut, b2 ist gedeckt.} Nf6 7.Nd2 {Springer nach f3, dann e4 als Plan.}` },
        { id: 'ld-kid', name: 'Gegen den Königsinder-Aufbau', pgn: `1.d4 Nf6 2.Bf4 g6 3.Nf3 Bg7 4.e3 O-O 5.Be2 {Gegen ...g6 steht der Läufer auf e2 sicherer.} d6 6.h3 {Rückzugsfeld h2 für den Läufer, falls ...Nh5 kommt.} Nbd7 7.O-O c5 8.c3 {Wieder das stabile Zentrum.}` },
        { id: 'ld-nf6', name: 'Mit 1...Nf6 2...e6', pgn: `1.d4 Nf6 2.Bf4 e6 3.e3 d5 4.Nf3 c5 5.c3 Nc6 6.Nbd2 Bd6 7.Bg3 {Wie im Grundaufbau.} O-O 8.Bd3 {Alle Figuren auf ihren Stammfeldern.}` },
        { id: 'ld-hollaend', name: 'Gegen Holländisch (1...f5)', pgn: `1.d4 f5 {Holländisch: Schwarz kontrolliert e4.} 2.Bf4 Nf6 3.e3 e6 4.Nf3 Be7 5.Bd3 {Der Läufer zielt auf die geschwächte Diagonale.} O-O 6.Nbd2 d6 7.h3 {Sichert den Läufer und bereitet g4 vor.}` }
      ]
    },
    {
      id: 'schwarz-e5', name: 'Schwarz gegen 1.e4: 1...e5', side: 'b', icon: '♞', level: 'ab 500',
      desc: 'Klassisch und gesund: Zentrum besetzen, Springer raus, Läufer raus, rochieren. Mit Abwehr gegen Schäfermatt und „Fried Liver“.',
      lines: [
        { id: 'se-italienisch', name: 'Gegen Italienisch: 3...Bc5', pgn: `1.e4 e5 {Du hältst im Zentrum dagegen.} 2.Nf3 Nc6 {Deckt e5 und entwickelt.} 3.Bc4 Bc5 {Spiegelbildlich: dein Läufer zielt auf f2.} 4.c3 Nf6 {Greift e4 an.} 5.d3 d6 6.O-O O-O 7.Re1 a6 {Rückzugsfeld a7 für den Läufer, falls d4 oder b4 kommt.} 8.Bb3 Ba7 {Läufer sicher, gleiches Spiel.}` },
        { id: 'se-fried', name: 'Gegen 4.Ng5: die richtige Abwehr', pgn: `1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.Ng5 {Weiß greift f7 doppelt an.} d5 {Der einzige gute Zug: Linie schließen.} 5.exd5 Na5 {Nicht 5...Nxd5? wegen 6.Nxf7! („Fried Liver“). Der Springer greift den Läufer an.} 6.Bb5+ c6 7.dxc6 bxc6 8.Be2 h6 {Vertreibt den Springer – du hast einen Bauern weniger, aber viel Entwicklung.} 9.Nf3 e4 10.Ne5 Bd6 {Starke Initiative für Schwarz.}` },
        { id: 'se-spanisch', name: 'Gegen Spanisch', pgn: `1.e4 e5 2.Nf3 Nc6 3.Bb5 {Spanisch: Druck auf den Verteidiger von e5.} a6 {Stell die Frage an den Läufer.} 4.Ba4 {Nach 4.Bxc6 dxc6 5.Nxe5 holst du den Bauern mit 5...Qd4 zurück.} Nf6 5.O-O Be7 6.Re1 b5 {Jetzt muss der Läufer weichen.} 7.Bb3 d6 8.c3 O-O 9.h3 {Geschlossenes Spanisch – ruhiger Aufbau.}` },
        { id: 'se-schottisch', name: 'Gegen Schottisch', pgn: `1.e4 e5 2.Nf3 Nc6 3.d4 {Schottisch: Weiß öffnet sofort.} exd4 4.Nxd4 Bc5 {Greift den Springer d4 an.} 5.Be3 Qf6 {Dritter Angreifer auf d4.} 6.c3 Nge7 {Der Springer geht nach e7, damit die Dame f6 behält.} 7.Bc4 O-O 8.O-O {Gesunde Stellung für Schwarz.}` },
        { id: 'se-schaefer', name: 'Gegen den Damenausflug (Schäfermatt-Versuch)', pgn: `1.e4 e5 2.Qh5 {Die Dame greift e5 und f7 an.} Nc6 {Deckt e5.} 3.Bc4 {Jetzt droht Qxf7 matt!} g6 {Vertreibt die Dame. Nicht 3...Nf6?? 4.Qxf7#.} 4.Qf3 {Wieder Drohung auf f7.} Nf6 {Der Springer stellt sich zwischen Dame und f7.} 5.Ne2 Bg7 6.Nbc3 d6 7.d3 Bg4 {Entwicklung mit Angriff auf die Dame – Schwarz steht schon besser.}` },
        { id: 'se-laeufer', name: 'Gegen das Läuferspiel und Königsgambit', pgn: `1.e4 e5 2.f4 {Königsgambit: Weiß opfert einen Bauern.} d5 {Gegenschlag im Zentrum – einfach und gut.} 3.exd5 exf4 4.Nf3 Nf6 {Entwickeln, dann ...Bd6 und ...O-O.} 5.Bc4 Nxd5 6.O-O Be7 {Du hast den Mehrbauern und eine sichere Stellung.}` }
      ]
    },
    {
      id: 'schwarz-d5', name: 'Schwarz gegen 1.d4: 1...d5', side: 'b', icon: '♜', level: 'ab 800',
      desc: 'Damengambit abgelehnt und Antworten auf London, Colle und Englisch: solide Bauern, klare Entwicklung.',
      lines: [
        { id: 'sd-dga', name: 'Damengambit abgelehnt', pgn: `1.d4 d5 2.c4 {Damengambit: Weiß bietet c4 an.} e6 {Abgelehnt: du hältst d5 mit einem Bauern.} 3.Nc3 Nf6 4.Bg5 {Fesselt den Springer.} Be7 {Hebt die Fesselung auf.} 5.e3 O-O 6.Nf3 h6 7.Bh4 b6 {Der Läufer c8 soll nach b7.} 8.cxd5 Nxd5 {Tausch entlastet deine Stellung.}` },
        { id: 'sd-abtausch', name: 'Abtauschvariante', pgn: `1.d4 d5 2.c4 e6 3.Nc3 Nf6 4.cxd5 exd5 {Der Läufer c8 ist jetzt frei.} 5.Bg5 Be7 6.e3 c6 {Stabiles Zentrum.} 7.Bd3 O-O 8.Qc2 Nbd7 {Plan: ...Re8, ...Nf8 und ...Ne6/Ng6.}` },
        { id: 'sd-london', name: 'Gegen das Londoner System', pgn: `1.d4 d5 2.Bf4 Nf6 3.e3 c5 {Greif d4 sofort an.} 4.c3 Nc6 5.Nd2 e6 6.Ngf3 Bd6 {Biete den Tausch des starken Läufers an.} 7.Bg3 O-O 8.Bd3 {Gleiches Spiel, du hast keine Probleme.}` },
        { id: 'sd-colle', name: 'Gegen Colle (2.Nf3 3.e3)', pgn: `1.d4 d5 2.Nf3 Nf6 3.e3 e6 4.Bd3 c5 {Wieder Druck auf d4.} 5.c3 Nc6 6.Nbd2 Bd6 7.O-O O-O {Ruhige Entwicklung auf beiden Seiten.}` },
        { id: 'sd-englisch', name: 'Gegen Englisch (1.c4)', pgn: `1.c4 e5 {Umgekehrter Sizilianer.} 2.Nc3 Nf6 3.g3 d5 {Großes Zentrum.} 4.cxd5 Nxd5 5.Bg2 Nb6 {Der Springer weicht dem Läufer aus.} 6.Nf3 Nc6 7.O-O Be7 {Gesunde Entwicklung, danach ...O-O.}` }
      ]
    },
    {
      id: 'fallen', name: 'Fallen, die du kennen musst', side: 'x', icon: '⚠', level: 'ab 500',
      desc: 'Kurze Eröffnungsfallen, die bis 1200 ständig vorkommen. Lerne sie zu stellen – und vor allem, nicht hineinzutappen.',
      lines: [
        { id: 'tr-schaefer', side: 'w', name: 'Schäfermatt (und warum es gegen gute Gegner scheitert)', pgn: `1.e4 e5 2.Bc4 Nc6 3.Qh5 {Doppelangriff auf f7.} Nf6 {Ein schwerer Fehler: f7 ist nicht gedeckt. Richtig war 3...g6 oder 3...Qe7.} 4.Qxf7# {Schäfermatt. Gegen 3...g6 steht deine Dame aber nur im Weg.}` },
        { id: 'tr-narren', side: 'b', name: 'Narrenmatt', pgn: `1.f3 {Schwächt die Diagonale e1–h4.} e5 2.g4 {Noch eine Schwächung.} Qh4# {Schnellstes Matt überhaupt. Lehre: ziehe nicht ohne Grund die Bauern vor deinem König.}` },
        { id: 'tr-seekadett', side: 'w', name: 'Seekadettenmatt', pgn: `1.e4 e5 2.Nf3 d6 3.Bc4 Bg4 {Fesselt den Springer an die Dame.} 4.Nc3 g6 5.Nxe5 {Scheinbar ein Fehler – die Dame hängt.} Bxd1 {Gierig. Mit 5...dxe5 6.Qxg4 hätte Schwarz nur einen Bauern verloren.} 6.Bxf7+ Ke7 7.Nd5# {Drei Leichtfiguren setzen matt.}` },
        { id: 'tr-fried', side: 'w', name: '„Fried Liver“: Springeropfer auf f7', pgn: `1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.Ng5 d5 5.exd5 Nxd5 {Natürlich, aber ungenau – richtig ist 5...Na5.} 6.Nxf7 {Springeropfer!} Kxf7 7.Qf3+ {Der König muss nach vorn, um den Springer d5 zu decken.} Ke6 8.Nc3 {Fesselt und greift d5 dreifach an – sehr gefährlicher Angriff.}` },
        { id: 'tr-blackburne', side: 'b', name: 'Blackburne-Falle', pgn: `1.e4 e5 2.Nf3 Nc6 3.Bc4 Nd4 {Ein Köder: der Bauer e5 ist ungedeckt.} 4.Nxe5 {Gierig!} Qg5 {Greift den Springer und g2 an.} 5.Nxf7 Qxg2 6.Rf1 Qxe4+ 7.Be2 Nf3# {Ersticktes Matt mitten auf dem Brett.}` },
        { id: 'tr-englund', side: 'b', name: 'Englund-Gambit-Falle', pgn: `1.d4 e5 {Englund-Gambit: ein Bauernopfer.} 2.dxe5 Nc6 3.Nf3 Qe7 4.Bf4 {Weiß deckt e5 – aber b2 wird schwach.} Qb4+ {Doppelangriff auf König und b2.} 5.Bd2 Qxb2 6.Bc3 {Scheint die Dame zu fangen.} Bb4 {Fesselt den Läufer.} 7.Qd2 Bxc3 8.Qxc3 Qc1# {Matt auf der Grundreihe.}` },
        { id: 'tr-elefant', side: 'b', name: 'Elefantenfalle im Damengambit', pgn: `1.d4 d5 2.c4 e6 3.Nc3 Nf6 4.Bg5 Nbd7 {Sieht aus, als hinge d5.} 5.cxd5 exd5 6.Nxd5 {Weiß greift zu, weil Nf6 gefesselt scheint.} Nxd5 {Die Fesselung ist nur relativ!} 7.Bxd8 Bb4+ {Zwischenschach.} 8.Qd2 Bxd2+ 9.Kxd2 Kxd8 {Schwarz hat eine Figur gewonnen.}` }
      ]
    }
  ];

  // Namensliste für Erkennung (Züge ab Grundstellung)
  const NAMES = [
    ['Königsbauernspiel', 'e4'], ['Damenbauernspiel', 'd4'], ['Englische Eröffnung', 'c4'], ['Réti-Eröffnung', 'Nf3'], ['Bird-Eröffnung', 'f4'],
    ['Larsen-Eröffnung', 'b3'], ['Grob-Angriff', 'g4'], ['Königsfianchetto', 'g3'], ['Van’t-Kruijs-Eröffnung', 'e3'], ['Mieses-Eröffnung', 'd3'],
    ['Sokolsky-Eröffnung', 'b4'], ['Saragossa-Eröffnung', 'c3'], ['Barnes-Eröffnung', 'f3'], ['Dunst-Eröffnung', 'Nc3'], ['Anderssen-Eröffnung', 'a3'],
    ['Offene Spiele', 'e4 e5'], ['Königsspringerspiel', 'e4 e5 Nf3'], ['Italienische Partie', 'e4 e5 Nf3 Nc6 Bc4'], ['Giuoco Piano', 'e4 e5 Nf3 Nc6 Bc4 Bc5'],
    ['Giuoco Piano: c3', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3'], ['Evans-Gambit', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4'], ['Zweispringerspiel im Nachzug', 'e4 e5 Nf3 Nc6 Bc4 Nf6'],
    ['Zweispringerspiel: 4.Ng5', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5'], ['Zweispringerspiel: 4.d3', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3'], ['Ungarische Verteidigung', 'e4 e5 Nf3 Nc6 Bc4 Be7'],
    ['Blackburne-Shilling-Gambit', 'e4 e5 Nf3 Nc6 Bc4 Nd4'], ['Spanische Partie', 'e4 e5 Nf3 Nc6 Bb5'], ['Spanisch: Morphy-Verteidigung', 'e4 e5 Nf3 Nc6 Bb5 a6'],
    ['Spanisch: Abtauschvariante', 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6'], ['Spanisch: Berliner Verteidigung', 'e4 e5 Nf3 Nc6 Bb5 Nf6'], ['Schottische Partie', 'e4 e5 Nf3 Nc6 d4'],
    ['Schottisch: Hauptvariante', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4'], ['Dreispringerspiel', 'e4 e5 Nf3 Nc6 Nc3'], ['Vierspringerspiel', 'e4 e5 Nf3 Nc6 Nc3 Nf6'],
    ['Ponziani-Eröffnung', 'e4 e5 Nf3 Nc6 c3'], ['Philidor-Verteidigung', 'e4 e5 Nf3 d6'], ['Russische Verteidigung (Petrow)', 'e4 e5 Nf3 Nf6'],
    ['Damiano-Verteidigung', 'e4 e5 Nf3 f6'], ['Lettisches Gambit', 'e4 e5 Nf3 f5'], ['Elefantengambit', 'e4 e5 Nf3 d5'], ['Königsgambit', 'e4 e5 f4'],
    ['Königsgambit angenommen', 'e4 e5 f4 exf4'], ['Falkbeer-Gegengambit', 'e4 e5 f4 d5'], ['Wiener Partie', 'e4 e5 Nc3'], ['Läuferspiel', 'e4 e5 Bc4'],
    ['Mittelgambit', 'e4 e5 d4 exd4 Qxd4'], ['Nordisches Gambit', 'e4 e5 d4 exd4 c3'], ['Damenausflug (Parham-Angriff)', 'e4 e5 Qh5'], ['Damenausflug (Parham-Angriff)', 'e4 e5 Qf3'],
    ['Portugiesische Eröffnung', 'e4 e5 Bb5'], ['Alapin-Eröffnung', 'e4 e5 Ne2'],
    ['Sizilianische Verteidigung', 'e4 c5'], ['Sizilianisch: Alapin', 'e4 c5 c3'], ['Sizilianisch: Smith-Morra-Gambit', 'e4 c5 d4 cxd4 c3'], ['Sizilianisch: Geschlossen', 'e4 c5 Nc3'],
    ['Sizilianisch: Grand-Prix-Angriff', 'e4 c5 Nc3 Nc6 f4'], ['Sizilianisch: Grand-Prix-Angriff', 'e4 c5 f4'], ['Sizilianisch', 'e4 c5 Nf3'], ['Offener Sizilianer', 'e4 c5 Nf3 d6 d4'],
    ['Sizilianisch: Najdorf', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'], ['Sizilianisch: Drachen', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6'], ['Sizilianisch: Rossolimo', 'e4 c5 Nf3 Nc6 Bb5'],
    ['Sizilianisch: Moskauer Variante', 'e4 c5 Nf3 d6 Bb5+'], ['Offener Sizilianer', 'e4 c5 Nf3 Nc6 d4'], ['Offener Sizilianer', 'e4 c5 Nf3 e6 d4'],
    ['Französische Verteidigung', 'e4 e6'], ['Französisch', 'e4 e6 d4 d5'], ['Französisch: Vorstoßvariante', 'e4 e6 d4 d5 e5'], ['Französisch: Abtauschvariante', 'e4 e6 d4 d5 exd5'],
    ['Französisch: Winawer', 'e4 e6 d4 d5 Nc3 Bb4'], ['Französisch: Klassisch', 'e4 e6 d4 d5 Nc3 Nf6'], ['Französisch: Tarrasch', 'e4 e6 d4 d5 Nd2'],
    ['Caro-Kann-Verteidigung', 'e4 c6'], ['Caro-Kann', 'e4 c6 d4 d5'], ['Caro-Kann: Vorstoßvariante', 'e4 c6 d4 d5 e5'], ['Caro-Kann: Abtauschvariante', 'e4 c6 d4 d5 exd5 cxd5'],
    ['Caro-Kann: Klassisch', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5'], ['Caro-Kann: Zwei Springer', 'e4 c6 Nc3 d5 Nf3'],
    ['Skandinavische Verteidigung', 'e4 d5'], ['Skandinavisch: Hauptvariante', 'e4 d5 exd5 Qxd5 Nc3 Qa5'], ['Skandinavisch: Qd6', 'e4 d5 exd5 Qxd5 Nc3 Qd6'], ['Skandinavisch: 2...Nf6', 'e4 d5 exd5 Nf6'],
    ['Pirc-Verteidigung', 'e4 d6 d4 Nf6 Nc3 g6'], ['Pirc-Verteidigung', 'e4 d6'], ['Moderne Verteidigung', 'e4 g6'], ['Aljechin-Verteidigung', 'e4 Nf6'],
    ['Nimzowitsch-Verteidigung', 'e4 Nc6'], ['Owen-Verteidigung', 'e4 b6'], ['St.-Georgs-Verteidigung', 'e4 a6'],
    ['Damengambit', 'd4 d5 c4'], ['Damengambit angenommen', 'd4 d5 c4 dxc4'], ['Damengambit abgelehnt', 'd4 d5 c4 e6'], ['Damengambit abgelehnt', 'd4 d5 c4 e6 Nc3 Nf6 Bg5'],
    ['Slawische Verteidigung', 'd4 d5 c4 c6'], ['Albins Gegengambit', 'd4 d5 c4 e5'], ['Tschigorin-Verteidigung', 'd4 d5 c4 Nc6'], ['Baltische Verteidigung', 'd4 d5 c4 Bf5'],
    ['Londoner System', 'd4 d5 Bf4'], ['Londoner System', 'd4 Nf6 Bf4'], ['Londoner System', 'd4 d5 Nf3 Nf6 Bf4'], ['Londoner System', 'd4 Nf6 Nf3 e6 Bf4'],
    ['Colle-System', 'd4 d5 Nf3 Nf6 e3'], ['Jobava-London', 'd4 d5 Nc3 Nf6 Bf4'], ['Blackmar-Diemer-Gambit', 'd4 d5 e4'], ['Trompowsky-Angriff', 'd4 Nf6 Bg5'],
    ['Indische Verteidigung', 'd4 Nf6'], ['Indisch', 'd4 Nf6 c4'], ['Königsindische Verteidigung', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6'], ['Grünfeld-Verteidigung', 'd4 Nf6 c4 g6 Nc3 d5'],
    ['Nimzo-Indische Verteidigung', 'd4 Nf6 c4 e6 Nc3 Bb4'], ['Damenindische Verteidigung', 'd4 Nf6 c4 e6 Nf3 b6'], ['Katalanische Eröffnung', 'd4 Nf6 c4 e6 g3'],
    ['Benoni-Verteidigung', 'd4 Nf6 c4 c5 d5'], ['Budapester Gambit', 'd4 Nf6 c4 e5'], ['Holländische Verteidigung', 'd4 f5'], ['Englund-Gambit', 'd4 e5'],
    ['Englisch: Umgekehrter Sizilianer', 'c4 e5'], ['Englisch: Symmetrievariante', 'c4 c5'], ['Englisch', 'c4 Nf6'], ['Réti-Eröffnung', 'Nf3 d5 c4'], ['Zukertort-Eröffnung', 'Nf3 d5'],
    ['Schäfermatt', 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#'], ['Schäfermatt', 'e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#']
  ];

  // Kommentar-PGN zerlegen
  function parseLine(pgn) {
    const out = []; // {san, comment}
    const re = /\{([^}]*)\}|(\S+)/g; let m;
    while ((m = re.exec(pgn))) {
      if (m[1] !== undefined) { if (out.length) out[out.length - 1].comment = m[1].trim(); continue; }
      let t = m[2].replace(/^\d+\.(\.\.)?/, '');
      if (!t || /^\d+\.+$/.test(t)) continue;
      out.push({ san: t, comment: '' });
    }
    return out;
  }

  // Buch aufbauen: Stellungsschlüssel → Name (tiefster Treffer zählt)
  let BOOK = null;
  function buildBook(C) {
    if (BOOK) return BOOK;
    BOOK = new Map();
    const add = (sans, name) => {
      const p = new C.Position();
      for (let i = 0; i < sans.length; i++) {
        const mv = p.fromSan(sans[i]); if (!mv) { console.warn('Buchfehler', name, sans[i]); return; }
        p.make(mv);
        const k = p.key();
        const prev = BOOK.get(k);
        if (!prev || prev.depth < i + 1 || (prev.depth === i + 1 && i === sans.length - 1)) BOOK.set(k, { name: name, depth: i + 1, exact: i === sans.length - 1 });
      }
    };
    for (const [name, line] of NAMES) add(line.split(' '), name);
    for (const c of COURSES) for (const l of c.lines) {
      if (c.id === 'fallen') continue; // Fallen enthalten absichtliche Fehler
      const sans = parseLine(l.pgn).map(x => x.san);
      add(sans, null);
    }
    // Namen für Kursstellungen nachtragen, wo nur null steht: Namen des tiefsten bekannten Vorgängers
    return BOOK;
  }
  // Eröffnung einer Partie bestimmen: liefert {name, bookPlies}
  function identify(C, sans, startFen) {
    const book = buildBook(C);
    if (startFen && startFen.split(' ')[0] !== C.START_FEN.split(' ')[0]) return { name: '', bookPlies: 0 };
    const p = new C.Position(); let name = '', bookPlies = 0;
    for (let i = 0; i < sans.length && i < 30; i++) {
      const m = p.fromSan(sans[i]); if (!m) break; p.make(m);
      const e = book.get(p.key());
      if (!e) break;
      bookPlies = i + 1;
      if (e.name) name = e.name;
    }
    return { name, bookPlies };
  }

  const api = { COURSES, NAMES, parseLine, buildBook, identify };
  G.Openings = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
