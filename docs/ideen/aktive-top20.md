# Top 20 aktive Gegenstände (Mechanik-Ideen, Schul-Namen)

Nicht erneut vorgeschlagen (schon geplant bzw. vorhanden): Konfetti-Ring, Schleichweg, Strafarbeit, Wundertüte, Notfallknopf, Büroklammer-Schwarm, Trillerpfeife, Overheadprojektor, Hausmeisterschlüssel, Klassenfoto, Stoppuhr.
Hinweis: Fast alle Ideen setzen nur schon vorhandene Kern-Felder (herzen, tempo, unverwundbar, magnet, lenkt, geblendet, klebt, rueckstoss, Geschosse vx/vy) oder je ein kleines neues Zählerfeld voraus. Alles ist deterministisch (Tick-Zähler, kein Echtzufall).

| Rang | Schul-Name | id | Wirkung | Ladung (Räume) | Endgegner-Regel | Typ | Spaß | Aufwand | Vorbild (Quelle) |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Tintenstrahl | tintenstrahl | Gerader Strahl in Blickrichtung, 0,7 s lang, durchdringt alle Gegner, 12 Schaden gesamt, Raumlänge | 3 | wirkt | Angriff | 5 | M: neuer Effekt in aktivSchritt, Linien-Treffertest (Strecke gegen Gegnerkreis), Strahl als kurzlebiges Bild | Isaac: Shoop da Whoop |
| 2 | Pausenbrot teilen | pausenbrot | Heilt 1 Herz; im Koop bekommen beide Figuren je 1 Herz | 5 | wirkt | Abwehr/Nutzen | 4 | S: herzen +1 (max. herzenMax), im Koop alle Lebenden | Isaac: Yum Heart |
| 3 | Durchsage | durchsage | Markiert 5 Kacheln vor der Figur eine Stelle, nach 1,5 s Einschlag, Radius 2,5, 15 Schaden | 4 | wirkt (Endgegner nimmt 15, Helfer sterben) | Angriff | 5 | M: Zielmarke mit Verzögerungszähler im Raumzustand, Flächen-Treffertest, Zeichnung Kreis | Isaac: Doctor's Remote; RoR2: Orbitalschlag |
| 4 | Tafelmagnet | tafelmagnet | Zieht 2 s lang alle Gegner im Radius 6 zu einem Punkt 3 Kacheln vor der Figur (dann Wurf/Schwamm-Ziel) | 3 | nicht (Helfer ja) | Kontrolle | 5 | M: Gegner-Bewegung zum Punkt für `magnetGegner`-Zähler, ähnlich rueckstoss umgekehrt | Dead Cells: Magnetgranate; RoR2: Primordial Cube |
| 5 | Kühlakku | kuehlakku | Friert Gegner im Radius 3 für 2,5 s ein; eingefrorene nehmen doppelten Schaden | 3 | abgeschwächt (Endgegner 1 s, Schaden x1,5) | Kontrolle/Angriff | 4 | M: Feld `gefroren` wie geblendet, Schaden-Multiplikator im Treffer | Dead Cells: Eisgranate |
| 6 | Gong | gong | 4 s lang unverwundbar und doppelter Wurfschaden | 6 | wirkt | Risiko-Reserve/Angriff | 4 | S: setzt unverwundbar und Zähler `doppelSchaden` (analog Doppelwurf) | Hades: Call (Ruf) |
| 7 | Flurrennen | flurrennen | 1 s Sprint mit dreifachem Tempo in Blickrichtung, rempelt Gegner weg (rueckstoss, 2 Schaden) | 2 | wirkt (Endgegner nur Schaden, kein Rückstoß) | Bewegung | 4 | M: Bewegungsüberschreibung für Ticks, Kontakt-Test; Rolle ist Vorbild | Isaac: A Pony; Dead Cells: Ansturm |
| 8 | Pappkarton | pappkarton | 4 s lang verlieren Gegner das Ziel (laufen wirr), Figur nur 60 % Tempo; Wurf beendet die Tarnung | 3 | gesperrt | Abwehr/Kontrolle | 4 | M: Gegner-KI: Ziel ignorieren solange Zähler läuft, Fallback Zufallsrichtung mit Kern-Zufall | Gungeon: Box |
| 9 | Abschreiben | abschreiben | Rest des Raums +50 % Wurfschaden (Flieger und Lineal) | 3 | wirkt | Angriff | 3 | S: Zähler bis Raumende, Schaden mal 1,5 | Isaac: Book of Belial |
| 10 | Zirkelfalle | zirkelfalle | Legt unter der Figur einen Kreis (Radius 2) 5 s lang: Gegner darin stehen fest und nehmen 1 Schaden je Sekunde | 3 | nicht | Kontrolle | 4 | M: Bodenfläche im Raumzustand (Position, Restzeit), pro Tick Gegner im Kreis anhalten | Hades: Cast; Nuclear Throne: Plant (Snare) |
| 11 | Kreidestaub | kreidestaub | Wolke (Radius 2,5) folgt der Figur 4 s: Gegner darin sind langsam (klebt) und sehen schlecht (verfehlen Schüsse) | 3 | wirkt (nur Verlangsamung) | Abwehr/Kontrolle | 3 | S-M: klebt vorhanden, Wolke = Radiusprüfung um Figur, Bild Partikel | Isaac: Spider Butt; Gungeon: Chaff Grenade |
| 12 | Taschengeld-Blitz | taschengeld | Kostet 3 Münzen, trifft alle Gegner im Raum mit 8 Schaden | 2 | wirkt (Endgegner 8) | Wirtschaft/Angriff | 4 | S: Münzen abziehen, nicht auslösbar bei zu wenig; Gegner leben -8 | Isaac: Magic Fingers |
| 13 | Fundbüro | fundbuero | Alle Münzen und Gegenstände im Raum fliegen sofort zur Figur (auch Beute von Endgegner) | 2 | wirkt | Nutzen | 3 | S: magnet-Wirkung als einmaliger Impuls auf Raum-Gegenstände | Isaac: Telekinesis/Magnet; Gungeon: Magnet-Effekte |
| 14 | Tischtennis-Automat | tischtennis | Stellt 8 s lang einen Automaten auf, der alle 0,5 s einen Ball auf den nächsten Gegner schießt (2 Schaden) | 4 | wirkt | Angriff | 5 | L: neues Raum-Objekt mit Ziel-KI und Geschossen von der Figurseite | Dead Cells: Turret; Gungeon: Portable Turret |
| 15 | Snackautomat | snackautomat | Kostet 1 Münze: wirft zufällig (Kern-Zufall) halbes Herz, 2 Münzen oder nichts aus | 1 | gesperrt | Wirtschaft/Risiko | 3 | M: Drop-Tabelle nutzen (vorhanden bei Boss-Drops), Münzabzug | Isaac: Portable Slot, Wooden Nickel |
| 16 | Energydrink | energydrink | 6 s lang Wurfabklingzeit halbiert und +20 % Tempo, danach 3 s Wurf gesperrt (Crash) | 3 | wirkt | Risiko | 4 | S: abklingWurf-Faktor über Zähler, Sperr-Zähler nach Ablauf | RoR2: Gesture-Prinzip; Brotato: Tempo-Risiko-Items |
| 17 | Spickzettel | spickzettel | 8 s lang lenken die Flieger zum nächsten Gegner (nutzt `lenkt`) | 3 | wirkt | Angriff | 3 | S: `lenkt` temporär auf 1 setzen | Isaac: Telepathy For Dummies |
| 18 | Radiergummi-Kreisel | kreisel | 6 s lang kreisen 2 Radiergummis um die Figur, löschen Gegner-Geschosse und stoßen Gegner (1 Schaden) | 3 | wirkt | Abwehr | 4 | M: kreisende Hitboxen aus Tickzähler (Sinus-Tabelle), Geschoss-Löschung | Isaac: Orbitals (Sworn Protector) aktiv; Gungeon: Orbital Bullets |
| 19 | Stinkbombe | stinkbombe | Wirft eine Bombe 4 Kacheln vor, nach 2 s Explosion Radius 2,5, 10 Schaden und Rückstoß | 2 | wirkt (Endgegner 10, kein Rückstoß) | Angriff | 4 | M: Zeitzünder-Objekt, Flächentreffer wie Durchsage (gemeinsame Hilfsfunktion) | Isaac: Mr. Boom; Gungeon: Bomb |
| 20 | Zettelpost | zettelpost | Koop: gibt dem Partner sofort +1 Ladung (und sich selbst 3 s Unverwundbarkeit); solo: lädt halbe Ladung des eigenen Items | 4 | wirkt | Koop-Nutzen | 3 | S-M: Zugriff auf Ladung des Partners im Gleichschritt, Eigenentwurf | Eigenentwurf, angelehnt an Koop-Aktivitems in Isaac |

## Synergien mit Vorhandenem

1. Tafelmagnet + Tafelschwamm (durchschlag 2): Gegner stapeln sich am Punkt, ein Flieger trifft viele.
2. Tafelmagnet + Durchsage oder Stinkbombe: erst zusammenziehen, dann Flächenschaden.
3. Kühlakku + Textmarker (spur) und Kaugummi (klebt): markierte, eingefrorene Gegner nehmen Dauer- und Doppelschaden.
4. Spickzettel/Navi-Flieger + Dreifachlocher (faecher): ein gelenkter Fächer trifft fast immer; Gong verdoppelt das.
5. Overheadprojektor (blenden) + Tintenstrahl: geblendete Gegner bleiben stehen und liegen sicher in der Linie; Pausenbrot + Gummischleuder/Brotdose für die Dauer im Koop.

## Bewusst nicht passend

1. Zeit-Zurückspulen (Raumzustand zurückdrehen, Isaac Glowing Hourglass): im Gleichschritt-Koop und mit deterministischem Kern zu riskant, großer Speicherbedarf pro Tick.
2. Zufälliger Raumwechsel/Teleport durch die Karte (Teleport!, Teleport 2.0): Kartenzustand und Gegner-Zusammenhänge zu verzweigt; Schleichweg ist die kleine Variante und schon geplant.
3. Verwandeln der Gegner (Flush!/Transform in eine andere Art) oder Freundlich-Machen aller Gegner: Gegnertabellen und Zielregeln würden sich vervielfachen, Endgegner-Regel unklar; Klassensprecher ist die kleine Variante.

## Quellen (tatsächlich gelesen bzw. gefunden)

- https://bindingofisaacrebirth.wiki.gg/wiki/Items (gelesen: Aktivliste mit Ladungen)
- https://enterthegungeon.wiki.gg/wiki/Item (nur in Suchtreffern, Seite nicht abrufbar)
- https://riskofrain.wiki.gg/wiki/Equipment (nur in Suchtreffern, Seite nicht abrufbar)
- https://www.ludo.guide/guide/enter-the-gungeon/items-equipment/active-items (nur Suchtreffer)
- Zu Hades (Casts/Calls), Dead Cells und Nuclear Throne gab es keinen erfolgreichen Abruf; diese Vorbilder und die Zahlenvorschläge stammen aus allgemeinem Wissen, nicht aus Seiten.
