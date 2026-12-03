'use strict';
/* Lernpfad: drei Stufen von 500 bis 1500. Aufgaben sind mit der Engine geprüft (werkstatt/lektionen-pruefen.js).
   task.solution: Züge abwechselnd du / Gegner (SAN). task.alt: weitere richtige erste Züge.
   task.play: Stellung gegen die Engine ausspielen, goal: 'matt' | 'umwandeln' */
(function (G) {
  const STAGES = [
    { n: 1, name: 'Fundament', range: '500 → 800', desc: 'Keine Figuren mehr einstellen, einfache Matts, erste Taktiken.' },
    { n: 2, name: 'Taktik', range: '800 → 1200', desc: 'Die wichtigsten Motive sicher erkennen und Endspiele gewinnen.' },
    { n: 3, name: 'Verständnis', range: '1200 → 1500', desc: 'Rechnen, Angriff, Turmendspiele und Opfer.' }
  ];
  const LESSONS = [
    {
      id: 'blundercheck', stage: 1, icon: '🛡️', title: 'Der Blunder-Check', theme: 'hangingPiece',
      text: `<p>Bis 1000 entscheidet fast immer eins: <b>Wer stellt zuerst eine Figur ein?</b> Gewöhne dir vor <i>jedem</i> Zug drei Fragen an:</p>
<ol><li><b>Was will mein Gegner?</b> Was greift sein letzter Zug an?</li><li><b>Schach – Schlagen – Drohung:</b> Gibt es für mich oder für ihn ein Schach, einen Schlagzug, eine Drohung?</li><li><b>Ist mein Zug sicher?</b> Steht die gezogene Figur auf dem neuen Feld gedeckt – und lasse ich etwas anderes ungedeckt zurück?</li></ol>
<p class="tip">Zähle Angreifer und Verteidiger. Wird eine Figur öfter angegriffen als gedeckt, ist sie in Gefahr.</p>`,
      tasks: [
        { fen: 'r1bq1rk1/pppp1ppp/2n5/2b1p3/2B1P1n1/2NP1N1P/PPP2PP1/R1BQ1RK1 w - - 1 7', prompt: 'Schwarz hat gerade einen Springer ungedeckt stehen lassen. Gewinne ihn!', solution: ['hxg4'] },
        { fen: 'r1bqkbnr/pppp1ppp/2n5/8/3QP3/5N2/PPP2PPP/RNB1KB1R b KQkq - 2 4', prompt: 'Weiß hat übersehen, dass die Dame angegriffen ist. Was spielst du?', solution: ['Nxd4'], alt: ['Bb4+'] }
      ]
    },
    {
      id: 'figurenwerte', stage: 1, icon: '⚖️', title: 'Figurenwerte und Abtausch', theme: 'hangingPiece',
      text: `<p>Die Faustregel: <b>Bauer 1 · Springer 3 · Läufer 3 · Turm 5 · Dame 9</b>. Der König ist unbezahlbar.</p>
<ul><li>Schlage nur, wenn du mindestens gleich viel zurückbekommst.</li><li>Schlage zuerst mit der <b>billigsten</b> Figur.</li><li>Wenn du vorne liegst: Figuren tauschen (nicht Bauern). Wenn du hinten liegst: Tausch vermeiden.</li></ul>
<p class="tip">Ein Turm gegen eine Leichtfigur heißt „die Qualität“ – das sind etwa 2 Bauern Unterschied.</p>`,
      tasks: [
        { fen: '6k1/5ppp/4p3/3p4/r7/2N5/PP3PPP/3R2K1 w - - 0 1', prompt: 'Zwei Schlagzüge sind möglich. Welcher gewinnt Material, welcher verliert?', solution: ['Nxa4'] },
        { fen: 'r1bqkb1r/ppp2ppp/3p1n2/4n3/3PP3/5N2/PPP2PPP/RNBQKB1R w KQkq - 0 5', prompt: 'Der Springer e5 ist zweimal angegriffen und nur einmal gedeckt. Schlage ihn – mit der billigsten Figur.', solution: ['dxe5'] }
      ]
    },
    {
      id: 'matt1', stage: 1, icon: '♚', title: 'Matt in 1 und Grundreihenmatt', theme: 'mateIn1',
      text: `<p>Matt heißt: Der König steht im Schach und kann sich <b>nicht</b> retten – nicht wegziehen, nichts dazwischenstellen, den Angreifer nicht schlagen.</p>
<ul><li><b>Grundreihenmatt:</b> Der rochierte König ist von seinen eigenen Bauern eingesperrt. Ein Turm oder die Dame auf der Grundreihe setzt matt.</li><li>Schutz: Gib deinem König ein „Luftloch“ (z. B. h3 oder h6), sobald es ruhig ist.</li><li><b>f7 / f2</b> ist am Anfang der schwächste Punkt – dort passieren die schnellsten Matts.</li></ul>`,
      tasks: [
        { fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', prompt: 'Setze in einem Zug matt.', solution: ['Qxf7#'] },
        { fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', prompt: 'Der schwarze König hat kein Luftloch.', solution: ['Rd8#'] },
        { fen: 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2', prompt: 'Weiß hat seinen König geschwächt. Matt in 1!', solution: ['Qh4#'] }
      ]
    },
    {
      id: 'gabel', stage: 1, icon: '🍴', title: 'Die Gabel', theme: 'fork',
      text: `<p>Eine <b>Gabel</b> greift zwei Figuren gleichzeitig an. Der Gegner kann nur eine retten.</p>
<ul><li>Der <b>Springer</b> ist der Gabel-König: Er springt über alles und lässt sich von den angegriffenen Figuren nicht zurückschlagen.</li><li>Besonders stark ist eine Gabel <b>mit Schach</b> – dann muss der König zuerst ziehen.</li><li>Auch Bauern gabeln gern: Ein Bauernvorstoß, der zwei Figuren angreift, gewinnt oft eine davon.</li></ul>
<p class="tip">Suche nach Figuren, die auf derselben Springer-„Kreuzung“ stehen: König + Dame, König + Turm.</p>`,
      tasks: [
        { fen: '2q3k1/5ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1', prompt: 'König und Dame stehen ungünstig. Finde die Gabel.', solution: ['Ne7+'] },
        { fen: 'r3k3/pp6/8/3N4/8/8/PP6/4K3 w - - 0 1', prompt: 'Gewinne den Turm.', solution: ['Nc7+'] },
        { fen: 'rnbqk2r/ppp2ppp/3b1n2/8/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 5', prompt: 'Ein Bauer kann zwei Figuren gleichzeitig angreifen.', solution: ['e5'] }
      ]
    },
    {
      id: 'eroeffnung', stage: 1, icon: '🚀', title: 'Eröffnungsprinzipien', theme: 'opening',
      text: `<p>In den ersten 10 Zügen helfen dir vier Regeln mehr als jede Theorie:</p>
<ol><li><b>Zentrum:</b> Ein oder zwei Bauern in die Mitte (e4/d4 bzw. e5/d5).</li><li><b>Entwicklung:</b> Springer und Läufer raus – jede Figur möglichst nur einmal ziehen.</li><li><b>Rochade:</b> Bring den König früh in Sicherheit (meist kurz).</li><li><b>Dame nicht zu früh:</b> Sie wird sonst mit Tempo gejagt.</li></ol>
<p>Typische Fehler bis 1000: Randbauern ziehen (a3, h3) ohne Grund, die Dame auf h5 bringen und dann nicht mehr wissen wohin, und den König in der Mitte lassen.</p>
<p class="tip">Übe dein Repertoire im Bereich <b>Eröffnungen</b> – dort lernst du zu jedem Zug, <i>warum</i> er gespielt wird.</p>`,
      tasks: []
    },
    {
      id: 'mattsetzen', stage: 1, icon: '👑', title: 'Mattsetzen mit Dame und Turm', theme: 'mate',
      text: `<p>Mit großem Material-Vorteil musst du <b>sicher</b> mattsetzen können. Das Prinzip ist immer gleich:</p>
<ul><li><b>Zwei Türme („Treppenmatt“):</b> Die Türme schieben den König Reihe für Reihe an den Rand – abwechselnd Schach geben und absperren.</li><li><b>Dame + König:</b> Die Dame sperrt den König in eine immer kleinere „Box“ – einen Springerzug entfernt. Dann kommt der eigene König dazu.</li><li><b>Turm + König:</b> Der Turm sperrt ab, der König steht in <b>Opposition</b> (direkt gegenüber), dann gibt der Turm Schach.</li></ul>
<p class="tip">Achtung Patt! Wenn der gegnerische König nicht mehr ziehen kann und <i>nicht</i> im Schach steht, ist es Remis. Lass ihm immer ein Feld, bis du mattsetzt.</p>`,
      tasks: [
        { fen: '8/8/8/3k4/8/8/8/R3K2R w - - 0 1', prompt: 'Setze mit zwei Türmen matt (Treppenmatt).', play: true, goal: 'matt' },
        { fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', prompt: 'Setze mit Dame und König matt.', play: true, goal: 'matt' },
        { fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', prompt: 'Setze mit Turm und König matt.', play: true, goal: 'matt' }
      ]
    },
    {
      id: 'fesselung', stage: 2, icon: '📌', title: 'Die Fesselung', theme: 'pin',
      text: `<p>Eine Figur ist <b>gefesselt</b>, wenn sie nicht ziehen kann (oder sollte), weil sonst eine wertvollere Figur dahinter geschlagen wird.</p>
<ul><li><b>Absolute Fesselung:</b> Dahinter steht der König – die Figur darf gar nicht ziehen.</li><li><b>Relative Fesselung:</b> Dahinter steht z. B. die Dame – Ziehen ist erlaubt, aber teuer.</li><li>Eine gefesselte Figur <b>greifst du noch einmal an</b> – am besten mit einem Bauern.</li></ul>`,
      tasks: [
        { fen: '4k3/pp3ppp/3p4/4n3/8/8/PP3PPP/4R1K1 w - - 0 1', prompt: 'Der Springer kann nicht weg. Nutze das aus!', solution: ['f4'] },
        { fen: '5bk1/1p3ppp/8/p7/8/8/PP1Q1PPP/4K2R b K - 0 1', prompt: 'Fessle die weiße Dame an ihren König.', solution: ['Bb4'] }
      ]
    },
    {
      id: 'spiess', stage: 2, icon: '🗡️', title: 'Der Spieß', theme: 'skewer',
      text: `<p>Der <b>Spieß</b> ist die umgedrehte Fesselung: Du greifst eine wertvolle Figur an, sie muss weichen – und die Figur <b>dahinter</b> fällt.</p>
<ul><li>Am häufigsten: Schach dem König, dahinter steht Dame oder Turm.</li><li>Nur Läufer, Türme und Damen können spießen (sie wirken auf Linien).</li></ul>`,
      tasks: [
        { fen: '6r1/pp5p/6p1/3k4/8/1P6/P4PPP/5BK1 w - - 0 1', prompt: 'König und Turm stehen auf einer Diagonalen.', solution: ['Bc4+'] },
        { fen: 'r5k1/5ppp/8/8/8/3K3Q/8/8 b - - 0 1', prompt: 'Gewinne die weiße Dame.', solution: ['Ra3+'] }
      ]
    },
    {
      id: 'abzug', stage: 2, icon: '💥', title: 'Abzug und Doppelschach', theme: 'discoveredAttack',
      text: `<p>Beim <b>Abzugsangriff</b> zieht eine Figur weg und gibt dadurch die Linie einer anderen Figur frei. Plötzlich gibt es <b>zwei</b> Angriffe.</p>
<ul><li>Ist der freigegebene Angriff ein Schach, heißt das <b>Abzugsschach</b>: Die wegziehende Figur darf dann fast alles schlagen.</li><li><b>Doppelschach:</b> Beide Figuren geben Schach. Dann hilft nur noch ein Königszug!</li></ul>`,
      tasks: [
        { fen: '4k2r/pq3ppp/8/8/4N3/8/PP3PPP/4R1K1 w k - 0 1', prompt: 'Der Springer steht vor deinem Turm. Wohin mit ihm?', solution: ['Nd6+'] },
        { fen: '5r2/pp3ppk/7p/2q5/4N3/3B4/PP3PPP/6K1 w - - 0 1', prompt: 'Läufer und Springer stehen auf einer Linie mit dem König.', solution: ['Nxc5+'] }
      ]
    },
    {
      id: 'matt2', stage: 2, icon: '🎯', title: 'Matt in 2 und Ersticktes Matt', theme: 'mateIn2',
      text: `<p>Bei Matt in 2 brauchst du einen <b>vorbereitenden Zug</b>, der den Gegner zwingt. Prüfe zuerst alle Schachs, dann alle Schlagzüge, dann stille Drohungen.</p>
<ul><li><b>Ersticktes Matt:</b> Der König ist von eigenen Figuren eingeschlossen – ein einziger Springer setzt matt.</li><li>Ein <b>Damenopfer</b> ist erlaubt, wenn danach zwingend Matt folgt.</li></ul>`,
      tasks: [
        { fen: '5r1k/6pp/7N/3Q4/8/8/5PPP/6K1 w - - 0 1', prompt: 'Matt in 2 – mit einem Damenopfer.', solution: ['Qg8+', 'Rxg8', 'Nf7#'] },
        { fen: '2r3k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1', prompt: 'Matt in 2 auf der Grundreihe.', solution: ['Qd8+', 'Rxd8', 'Rxd8#'], alt: ['Rd8+'] }
      ]
    },
    {
      id: 'bauernendspiel', stage: 2, icon: '♙', title: 'Bauernendspiele: Opposition', theme: 'pawnEndgame',
      text: `<p>Im Bauernendspiel ist der <b>König eine Angriffsfigur</b>. Zwei Ideen musst du kennen:</p>
<ul><li><b>Quadratregel:</b> Zeichne vom Bauern ein Quadrat bis zur Umwandlungsreihe. Kommt der gegnerische König hinein, holt er den Bauern ein.</li><li><b>Opposition:</b> Stehen sich die Könige mit einem Feld Abstand gegenüber, muss der Spieler am Zug ausweichen. Wer die Opposition hat, gewinnt das Duell.</li><li>Steht dein König <b>vor</b> dem Bauern auf der 6. Reihe, gewinnst du immer (außer beim Randbauern).</li></ul>`,
      tasks: [
        { fen: '4k3/8/4K3/8/4P3/8/8/8 w - - 0 1', prompt: 'Wandle den Bauern um (die Engine verteidigt).', play: true, goal: 'umwandeln' }
      ]
    },
    {
      id: 'ablenkung', stage: 2, icon: '🧲', title: 'Ablenkung und Hinlenkung', theme: 'deflection',
      text: `<p>Manche Figuren haben eine <b>wichtige Aufgabe</b>: Sie decken etwas. Lenkst du sie ab, bricht die Verteidigung zusammen.</p>
<ul><li><b>Ablenkung:</b> Ein Schach oder Opfer zwingt den Verteidiger weg.</li><li><b>Hinlenkung:</b> Du zwingst eine gegnerische Figur (oft den König) auf ein schlechtes Feld.</li></ul>`,
      tasks: [
        { fen: '3r2k1/pp3ppp/8/3q4/8/5Q2/PP3PPP/4R1K1 w - - 0 1', prompt: 'Der Turm d8 hat zwei Aufgaben: die Dame decken und die Grundreihe schützen. Nutze das aus!', solution: ['Qxd5'] }
      ]
    },
    {
      id: 'zwischenzug', stage: 3, icon: '⏸️', title: 'Überlastung und Zwischenzug', theme: 'intermezzo',
      text: `<p><b>Überlastung:</b> Eine Figur muss zwei Dinge gleichzeitig decken – greif eins davon an.</p>
<p><b>Zwischenzug:</b> Bevor du das „Selbstverständliche“ spielst (z. B. zurückschlagen), prüfe, ob es einen noch stärkeren Zug gibt – meist ein Schach oder eine Drohung, auf die der Gegner reagieren muss.</p>
<p class="tip">Ab 1200 verlierst du Partien nicht mehr durch eingestellte Figuren, sondern durch übersehene Zwischenzüge.</p>`,
      tasks: []
    },
    {
      id: 'turmendspiel', stage: 3, icon: '🏰', title: 'Turmendspiele: Lucena und Philidor', theme: 'rookEndgame',
      text: `<p>Die Hälfte aller Endspiele sind Turmendspiele. Zwei Stellungen musst du auswendig können:</p>
<ul><li><b>Lucena (gewinnen):</b> Dein Bauer steht auf der 7. Reihe, dein König davor. Du baust eine <b>Brücke</b>: Turm auf die 4. Reihe, König tritt heraus, der Turm blockt die Schachs.</li><li><b>Philidor (Remis halten):</b> Der Verteidiger stellt seinen Turm auf die <b>3. Reihe</b> (von ihm aus gesehen der 6.), bis der Bauer vorrückt – dann gibt er von hinten Schach.</li><li>Türme gehören <b>hinter</b> Freibauern – eigene wie gegnerische.</li></ul>`,
      tasks: [
        { fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', prompt: 'Lucena-Stellung: Wandle den Bauern um. Tipp: Rd1+ und dann die Brücke auf der 4. Reihe.', play: true, goal: 'umwandeln' }
      ]
    },
    {
      id: 'koenigsangriff', stage: 3, icon: '⚔️', title: 'Angriff auf den König', theme: 'kingsideAttack',
      text: `<p>Ein Angriff lohnt sich, wenn <b>mehr deiner Figuren</b> am Königsflügel stehen als Verteidiger.</p>
<ul><li><b>Läuferopfer auf h7 („griechisches Geschenk“):</b> Bxh7+ Kxh7, Ng5+ und Qh5 – funktioniert, wenn kein Springer auf f6 verteidigt.</li><li>Öffne Linien gegen den König: Bauernsturm (g4–g5) oder Opfer.</li><li>Tausche keine Angreifer, tausche Verteidiger.</li></ul>`,
      tasks: []
    },
    {
      id: 'rechnen', stage: 3, icon: '🧠', title: 'Kandidatenzüge und Rechnen', theme: 'long',
      text: `<p>Starke Spieler rechnen nicht mehr, sondern <b>geordneter</b>:</p>
<ol><li>Liste <b>Kandidatenzüge</b>: alle Schachs, alle Schlagzüge, alle Drohungen – für dich <i>und</i> den Gegner.</li><li>Rechne jeden Kandidaten bis zu einer <b>ruhigen Stellung</b> und bewerte sie (Material, Königssicherheit).</li><li>Vergleiche erst dann. Nimm nicht den ersten guten Zug, sondern suche einen besseren.</li></ol>
<p class="tip">Übung: Bei längeren Rätseln die ganze Folge im Kopf rechnen, bevor du den ersten Zug machst.</p>`,
      tasks: []
    },
    {
      id: 'opfer', stage: 3, icon: '✨', title: 'Opfer und brillante Züge', theme: 'sacrifice',
      text: `<p>Ein <b>brillanter Zug</b> (!!) ist ein guter Zug, bei dem du <b>Material opferst</b> – also eine Figur hergibst, ohne sie sofort zurückzubekommen – und trotzdem besser stehst.</p>
<ul><li>Opfer lohnen sich für: Matt, Rückgewinn mit Zinsen, Öffnen des Königs oder einen unaufhaltsamen Freibauern.</li><li>Bevor du opferst: Rechne die zwingenden Antworten (Schachs und Schlagzüge) des Gegners durch.</li></ul>
<p class="tip">In der Partieanalyse markiert der Coach deine Opfer, die die Engine als besten Zug bestätigt, mit !!.</p>`,
      tasks: []
    }
  ];
  const api = { STAGES, LESSONS };
  G.Lessons = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
