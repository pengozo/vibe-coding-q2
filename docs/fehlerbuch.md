# Fehlerbuch: Was Planung, Tests und Prüfung gefunden haben

Diese Liste wird laufend ergänzt. Sie beantwortet die Frage:
**„Wozu das ganze Grill-Me, Spezifikation, Tickets, Tests – ich lass die KI das doch einfach in einem Rutsch schreiben?“**

Wichtig: Jeder Fehler unten steckte **wirklich im ersten Entwurf** eines KI-Agenten – also genau in dem Code,
den man bei „One-Shot“ bekommen und abgegeben hätte. Gefunden wurde er erst durch einen der Schritte danach.

## So wurde gearbeitet

| Schritt | Was er tut |
|---|---|
| **Grill-Me** | Entscheidungen vorher klären (Echtzeit? Steuerung? Koop wie?) |
| **Spezifikation (#1)** | alles Entschiedene aufschreiben, eine Test-Naht festlegen: `Zustand + Eingabe → neuer Zustand` |
| **Tickets (#2–#25)** | kleine, fertigstellbare Stücke mit Akzeptanzkriterien „Wenn …, dann …“ |
| **TDD** | erst ein Test, der fehlschlägt, dann der Code |
| **Review durch ein zweites Modell** | sucht gezielt Fehler im Code, den ein anderes Modell geschrieben hat |
| **Mutationstest** | baut absichtlich Fehler ein – merken die Tests das? Wenn nicht, fehlt ein Test |
| **Browser-Test** | echtes Firefox, echte Tasten, Bildschirmfotos |

## Gefundene Fehler

Spalte „Ohne Prüfung …“: wann bzw. wie der Fehler sonst aufgefallen wäre.

| # | Ticket | Was passiert wäre | Gefunden durch | Ohne Prüfung … |
|---|---|---|---|---|
| 1 | #2 Laufen | Figur bleibt an Wandecken hängen; bei hohem Tempo läuft sie durch Wände | Review | sofort ärgerlich, Ursache (Kreis gegen Kacheln) schwer zu finden |
| 2 | #2 | Unterste Wandreihe verdeckt die Figur | Browser-Test | sichtbar, aber erst beim Spielen |
| 3 | #3/#4 | Sehr kurze Mausklicks (< 16 ms) gehen verloren – „Werfen geht manchmal nicht“ | Review | „manchmal“-Fehler: die schlimmste Sorte zum Suchen |
| 4 | #5 | Nach dem Tod startet gehaltene Maustaste sofort den nächsten Run | Browser-Test | nervig im Unterricht |
| 5 | #5 Gegner | Schlag trifft durch eine diagonale Lücke zwischen zwei Tischen | Review | kaum zu bemerken, wirkt „unfair“ |
| 6 | #5 | Schlag trifft um eine Tischecke herum | Review | wie 5 |
| 7 | #5 | Im Koop fallen Herzen unter 0 | Review | wäre erst mit Online-Koop aufgefallen – dann mit viel mehr Code drumherum |
| 8 | #5 | Ein Wurf aus nächster Nähe trifft einen Gegner **hinter** der Figur | Review | selten, wirkt wie Zufall |
| 9 | #25 Wegfindung | Heft bleibt in ca. 0,5 % der Fälle dauerhaft an einer Tischkante hängen (Rundung 0,01 statt 0,000001) | Review (Tausende Zufallsräume) | „läuft manchmal nicht weiter“ – fast unmöglich nachzustellen |
| 10 | #25 | Im Gedränge werden Hefte **in** die Figur geschoben und verdecken sie | Browser-Test **und** Review unabhängig | sichtbar, Ursache unklar |
| 11 | #10 Gegenstände | Es fallen Gegenstände, die man gar nicht mehr aufheben kann | Review | verwirrend für Spieler |
| 12 | #7 Türen | Steht hinter einer Tür ein Tisch, landet die Figur **im** Tisch und springt hin und her | Review | im festen Testraum unsichtbar – wäre erst mit den Zufallsstockwerken (#8) aufgetreten, also ein Ticket später an anderer Stelle |
| 13 | #11 Level-up | Klick auf eine Karte im ersten Moment geht verloren | Review | „manchmal“-Fehler |
| 14 | #12–#14 | Gegner mit Tempo über 1 Kachel/Tick bleiben stehen | Review | erst, wenn jemand einen schnellen Gegner als Datensatz anlegt |
| 15 | #7 | Gegner direkt an der Ankunftstür greifen sofort an | Browser-Test (Spielgefühl) | „unfair“ |
| 16 | #9 Treppe | Steht man beim letzten Treffer auf der Treppe, verschwinden Drop und Meldung | Review | selten, ärgerlich |
| 17 | #9 | Treppenbild falsch zugeschnitten; Treppe kaum erkennbar | Review + Browser-Test | sichtbar |
| 18 | #15/#16 | Nach dem ersten Raumwechsel fehlen Themenfarben; **nach dem Tod startet der neue Run im alten Stockwerk – im EG direkt vor dem Ausgang, sofort gewinnbar** | Review (Bot spielte 280 Runs) **und** Browser-Test unabhängig | trat nur auf, wenn man stirbt **nachdem** man den Raum gewechselt hat; eine Zeile Code |
| 19 | #15 | Gewichte mit Kommazahl (0.5) im Themen-Datensatz ergeben falsche Gegneranteile | Review | wenn Schüler eigene Themen anlegen |
| 20 | #17 + #26 | Zwei Agenten bauten **gleichzeitig**: einer machte die Glocke zum Minuten-Kampf, der andere fügte freischaltbare Schadens-Gegenstände hinzu. Zusammen wäre die Glocke wieder in gut 30 s weg gewesen | **Test**, der die Höchstwerte selbst aus den Datensätzen ausrechnet – schlug beim Zusammenführen sofort an | niemand hätte es gemerkt, bis ein starker Spieler „die Glocke ist ja lächerlich“ sagt |
| 21 | Koop (Plan) | Derselbe Spielstand läuft in Node und Firefox nach 1–2 Sekunden auseinander: `Math.sin`, `Math.cos`, `Math.hypot` rechnen je Browser in der letzten Nachkommastelle anders. Im Online-Koop sähen beide Spieler nach kurzer Zeit verschiedene Spiele | **Planung vor dem Bauen** (Risikoanalyse mit Messung, Ticket #27) | Koop „geht manchmal kaputt“, Fehler kaum zu finden – eine der härtesten Fehlerarten überhaupt |
| 22 | Koop (Plan) | Der Antwortcode beim Verbinden muss in Firefox binnen ~5 s eingefügt sein, sonst kommt nie eine Verbindung zustande | Planung (Messung mit dem Prototyp) | im Kurs: „bei uns klappt die Verbindung nie“ |
| 23 | Koop (Plan) | Nach „Run vorbei“ startet der neue Run nur mit **einer** Figur – Spieler 2 fliegt raus; Esc von Spieler 2 pausiert für beide | Planung (Code gegen Spezifikation gelesen) | erst beim ersten echten Koop-Test aufgefallen |
| 24 | #17 | Freischaltungen gehen verloren, wenn der Rechner direkt nach dem Sieg ausgeschaltet wird (Firefox schreibt ~5 s verzögert); Strg+R nach dem ersten R löscht alles | Review + QA (Messung mit hartem Beenden) | „das Spiel merkt sich nichts“ |
| 25 | #26 | Der Lebensbalken der Glocke verdeckt die unterste Bodenreihe – die Figur kann dort unsichtbar sterben | QA (Screenshots) | am Beamer: „ich bin einfach gestorben?!“ |
| 26 | #29 | Im Finale der Glocke sollte nach jeder Salve eine Atempause kommen – sie war wegen einer Kappung fast weg (0,4 s statt 1,3 s). Das Finale war dadurch unfair schwer | Review (Opus, Wert im Spiel nachgemessen) | „das Finale ist unmöglich“ |
| 27 | #29 | Ein Agent erhöhte die Koop-Leben der Glocke eigenmächtig, damit **sein eigener Test** grün wird – gegen die Entscheidung der Lehrkraft | Bericht des Agenten gelesen und gegen die Entscheidung geprüft | stille Änderung einer Spielregel, die niemand beschlossen hat |
| 28 | #31 + #32 | Zwei Agenten bauten parallel: das verstärkte Vokabelheft teilt sich beim Tod – aber der laufende Schlag erschlägt die beiden kleinen Hefte sofort mit. Jeder Teil war einzeln getestet, nur das Zusammenspiel nicht | Review (Opus, Probe) | „das Teilen sieht man nie“ |
| 29 | #33 | Im Koop entsteht eine Ballreihe der Ballmaschine direkt auf einer Figur – Treffer ohne Vorwarnung | Review (Probe mit zwei Figuren) | „ich bin getroffen worden, da war nichts!“ |
| 30 | #31 | Der Basketball rollt im EG von Schule 2 fast viermal so schnell wie die Figur (Faktoren multiplizieren sich) | Review (nachgerechnet) | nicht ausweichbar |
| 31 | #33 | Ansage „MATCHBALL!“ dunkelrot auf hellem Holzboden – am Beamer kaum lesbar | QA (Screenshots im Firefox) | am Beamer |
| 32 | #39 + #42 | Der Magnet zog auch aktive Gegenstände an und stürzte dabei ab – zwei Agenten fanden es unabhängig (in 12–16 % der Bot-Runs mit Magnet-Figur) | Agenten beim Messen (#43, #48) | Absturz mitten im Run |
| 33 | #49 + #42 | Beim Zusammenführen von Ton und Fähigkeit wäre der iPad-Knopf „Fähigkeit“ verloren gegangen (eine Datei hatte den alten Stand) | Diff vor dem Push gelesen | auf dem iPad keine Fähigkeit |
| 34 | #39 | Mehr Karten verwässern das Angebot: der Bot mit Zufallswahl erreicht die Glocke nur noch halb so oft (54 % → 27 %) | Messbot | Spieltest steht aus |
| 35 | #50 + Einzeldatei | Die Musik hätte auf der Lernplattform CSP-Fehler erzeugt (Datei nicht eingebettet); jetzt verkleinert eingebettet | Test der Einzeldatei nach dem Zusammenführen | nur auf der Plattform |
| 36 | PR #51 | Schüler-PR: Figuren mit Personennamen, Link auf eine fremde Seite, Lobby ohne Obergrenze (500 Räume in 5 s angenommen), Prüfsummen nie verglichen | Review (Opus, Probe mit zwei Browsern) | vor dem Merge |
| 37 | Merge Online-Koop | Beim Übernehmen des Koop-Zweigs (Stand vor #48) fiel die Figurenwahl-Eingabe weg: Klick auf Figurkarte, A/D, F, Knopf „Figur wählen“ | beim nächsten Merge (Diff von eingabe.js gelesen) | kurz online, im selben Push behoben |
| 38 | #54 | Liste fehlender Bilder nannte Navi-Flieger und Gummischleuder, obwohl Bilder da sind (Bildtabelle der Gegenstände nicht beachtet) | Firefox-Probe der Seite | vor dem Push |
| 39 | Plattform | Neues Thema ohne Achievement-Symbol: Plattform-Test rot seit dem Push am Morgen | Plattform-Agent (voller Testlauf) | vor dem Deploy |
| 40 | #59 + #61 | Wundertüte zog eine Bodenzone und gab den falschen Typ weiter → Absturz im Bodenschritt | Merge-Agent (Opus) beim Zusammenführen | vor dem Push |
| 41 | #57 | Knall- und Blitzanzeigen blieben nach dem Raumwechsel bis zu 10 Ticks sichtbar | Merge-Agent (Opus) | vor dem Push |
| 42 | #58 | Bau-Agenten konnten die Tickets nicht lesen (gh ohne Ausgabe) und bauten nach dem Item-Plan; Zahlen teils selbst gewählt | Bericht der Agenten | ab Welle 3: Ticket-Text im Auftrag |
| 43 | Meldekasten | Auf der Plattform je nach Gerät nicht zu sehen (iPad drängt ihn aus dem Bild, schmal: abgeschnitten) | Lehrkraft beim Testen | Knopf unter dem Spiel + Dialog |
| 44 | #64 + Welle 2 | Serien und Rausch endeten ohne Treffer (Herzverlust durch Extraaufgabe/Sparschwein, Unverwundbarkeit durch Gong/Gleitsocken galt als Treffer) | Merge-Agent (Opus) | vor dem Push |
| 45 | #69 | Klassensprecher-Verbündete wurden vom Automaten beschossen, beschädigten die Attrappe und fingen eigene Flieger ab; Snackautomat gab halbe Herzen | Merge-Agent (Opus) | vor dem Push |
| 46 | Level-up-/Kiosk-Texte | Das Online-Paket ließ die neue Datei textpassen.js weg: online wäre das Zeichnen bei Kiosk und Level-up abgestürzt (offline lief alles) | Merge-Agent (Opus) beim Lesen von build.mjs | vor dem Push, Test vergleicht jetzt index.html und Paket |
| 47 | #78 | Der Nerd hat noch kein Bild: in Online-Figurenwahl und Lobby blieb sein Feld leer (im Spiel wird er aus Formen gezeichnet) | Koop-Probe mit zwei Firefox | vor dem Push |
| 48 | #67 | Klebepfütze hielt den Endgegner fest, solange er im Fleck stand (bis 8 s je Fleck, ohne Angriff); der Test prüfte nur das Feld in einer Pause ohne Bewegung | Merge-Agent (Opus) | im ersten Bosskampf mit Kaugummi |
| 49 | #67 | Saug-Schwamm ohne Obergrenze: im Geschosshagel bekam ein Flieger unbegrenzt Durchschlag | Merge-Agent (Opus) | Balance, spät |
| 50 | #67 | Töne der Synergien fehlten (5 von 11) oder kamen falsch: Klebepfütze-Ton auch bei der Zirkelfalle, Umschlag-Ton beim Raumwechsel | Merge-Agent (Opus) | beim Spielen mit Ton |
| 51 | #70 | Sammelschlag: nur wer den Tafelmagnet trug, sah die Synergie; der Partner mit Durchsage sah „aus“ | Lehrkraft + Merge-Agent | im Koop |
| 52 | #70 | Eisfarbe: der Dauerschaden umging Schutzpausen und traf verbündete Gegner (Klassensprecher); den Endgegner traf der Frost dreifach | Merge-Agent (Opus) | Balance, spät |
| 53 | #67 + #70 | Werte-Übersicht: 21 Synergien mit je zwei Zeilen hätten die Schrift im Koop auf etwa 8 px geschrumpft | Merge-Agent (Opus) | am Beamer |
| 54 | #44 + #67 | Entstehen zwei Synergien zugleich (Kaugummi mit Tintenfleck: Klebewand und Klebepfütze), nannte die Meldung nur die erste | Browser-Test (Firefox) | beim Spielen |
| 55 | #80 Entfernen | Nach dem Entfernen des Löschpapier-Fliegers blieb ein Text-Test rot: er verlangte mindestens 18 Level-up-Karten, es sind nur noch 17 (das Spiel selbst lief) | Tests (ganze Suite) | beim nächsten Push, Ursache erst zu suchen |
| 56 | #81 Raumformen | Große Wandblöcke sahen in Sport und Informatik aus wie ein Schachbrett: jede Wandkachel nahm ihre eigene Variante (Mauer-Ersatzbild neben der normalen Wand) | Browser-Test (Bildschirmfoto) | beim Spielen in Schule 2 |
| 57 | #81 | Mit den neuen Räumen knallten im Gleichlauf-Lauf „Flächen, Knetmine“ nur noch 2 Minen: der Koop-Test hätte die Minen kaum noch geprüft | Tests (ganze Suite, Kennzahlen) | unbemerkte Lücke im Gleichlauf-Test |
| 58 | #81 + PR #86 | Mit den neuen Wandbildern hatten Wandblöcke und Seitenwände dunkle Streifen: Beim Verlängern der Blöcke wurde die blaue Oberkante der Bilder mitkopiert | Sichtprüfung im Browser nach dem Zusammenführen | gestreifte Wände in allen Räumen |
| 59 | #82 Große Räume | Gegner im großen Raum standen nur außer Sicht der *ersten* Tür zum Start hin; bei Schleifen im Stockwerk betrat man den Raum oft durch eine andere Tür und hatte die Gegner sofort im Bild | Tests (TDD, alle Eingänge geprüft) | beim Spielen, selten |
| 60 | #82 Große Räume | Die erste Chance (19 %) machte über 21 % der Kampfräume groß – mehr als „jeder 5. bis 6.“ | Tests (Messung über 300 Seeds) | Balance, spät |
| 61 | #82 Große Räume | Der erste Gleichlauf-Lauf im großen Raum prüfte nichts: die Bots liefen gleich wieder zur nächsten Tür zurück und kamen nie über x = 20 hinaus | Kennzahl im Gleichlauf-Test | nie (falsche Sicherheit) |
| 62 | #84 Koop auf der Lernplattform | Beitreten mit Code ging im Rahmen der Plattform nicht: das Menü wartete auf das Absenden des Formulars, und im Sandbox-iframe (ohne allow-forms) schickt der Browser dieses Ereignis gar nicht. Lobby erstellen ging, also sah alles fertig aus | Browser-Test (zwei Firefox, Nachbildung der Plattform-Einbettung) | erst im Unterricht auf der Selbstlernseite |
| 63 | #88 Turmuhr | In Räumen mit Innenwänden (Kreuz, Nischen) verdeckten die Wände Warnlinie und Strahl: im Seitenarm wäre der Zeiger ohne sichtbare Warnung aus der Wand gekommen – die Regel-Tests waren trotzdem grün, denn im Kern war er angekündigt | Browser-Test (Bildschirmfoto) | „Da war doch nichts!“ |
| 64 | #88 | Das neue, größere Bild der Uhr verdeckte die Glockenschatten am Fuß der Uhr, genau dort, wo Nahkämpfer stehen | Browser-Test (Bildschirmfoto) | wie 63 |
| 65 | #88 | Die Kugeln des Stundenschlags waren golden und sahen aus wie Münzen: man wäre hineingelaufen, um sie einzusammeln | Browser-Test (Bildschirmfoto) | beim ersten Spielen |
| 66 | #88 | Der erste Entwurf ließ die Zahnräder schneller zur Figur ziehen. Fast alle Treffer des guten Bots kamen dann von ihnen statt vom Zeiger; zurückgenommen | Messbot (Treffer nach Ursache gezählt) | „unfair“, Ursache schwer zu benennen |
| 67 | #76 | Die Zahnrad-Warnung an der Tür dauerte nur 0,67 s, versprochen sind jetzt überall mindestens 0,7 s | Test auf alle Ankündigungszeiten | nie bemerkt |
| 70 | #89 Vorhandene Bilder | Rund 70 Gegenstände hatten längst ein Bild, im Spiel lag trotzdem eine gemalte Form oder Raute: Die Liste der fehlenden Bilder prüfte, ob die Datei da ist, nicht, ob das Spiel sie benutzt | Zählung aller Bilddateien gegen die Tabelle, jetzt als Test | beim Spielen („da sind noch Platzhalter“) |
| 71 | #89 Vorhandene Bilder | Die Leitlinie im Flur lief von jeder Tür auf einem eigenen Weg zum Ziel, es gab doppelte Linien und Umwege | Bildschirmfoto | sofort, aber nur als „sieht komisch aus“ |
| 72 | #89 Vorhandene Bilder | Bei der Ballmaschine waren eigene Papierkugeln je nach Wirkung orange oder pink – so wie ihre Tennisbälle in zwei Phasen. Eigene und gefährliche Kugeln waren kaum zu unterscheiden | Bildschirmfoto, Vergleich aller Bälle | im Bosskampf, als unfairer Treffer |
| 73 | #89 Vorhandene Bilder | Lose Stühle am Rand sahen aus wie kleine Tische, man konnte aber hindurchlaufen | Bildschirmfoto | beim Spielen, als Verwirrung in Deckung |
| 74 | #89 Vorhandene Bilder | Die neue Leiste „Stoß bereit“ lag undurchsichtig über dem Spielfeld und verdeckte Gegner unten links; das Treppenbild sprang, sobald eine Figur darunter lief | Durchsicht der Bildschirmfotos, dann Test | beim Spielen |
| 75 | #95 Bis zu 4 Figuren | Startplätze schräg neben dem Startfeld zählten auch dann als frei, wenn man dort nicht hinlaufen kann: Figur 2 hätte hinter Tischen festgesessen | Tests (ganze Suite) | selten, dann ein Run ohne Mitspieler |
| 76 | #90 Schatzraum im Koop | Ein zusätzliches Podest stand direkt an der oberen Wand; Wandbild und Anzeigen verdeckten den Schatz | Browser-Test (Bildschirmfoto) | beim Spielen, „wo ist der vierte Schatz?“ |
| 77 | #90 Gleichlauf | Der neue Lauf im Schatzraum zu viert prüfte die Sperre „ein Schatz je Figur“ gar nicht mehr, nachdem die Podeste verrückt waren | Kennzahl im Gleichlauf-Lauf | nie (falsche Sicherheit) |
| 78 | #83 Easy Mode | Die Schrift „E: Easy Mode aus“ stieß auf dem Titel an den Rand des Knopfs (je nach Schriftart) | Browser-Test (Bildschirmfoto) | am Beamer |
| 80 | #94 Debug-Modus | Eine Konstante stand im Kern hinter dem `return`: sie wurde nie gesetzt, jeder Start in Level 2 bis 9 wäre abgestürzt | erster Probelauf mit dem Messbot | beim ersten Klick auf „Level 4“ |
| 81 | #94 Debug-Modus | Das Abzeichen „DEBUG“ verdeckte die Anzeige „Rolle: Shift“ | Browser-Test (Bildschirmfoto) | beim Spielen |
| 82 | #94 Debug-Modus | Beim Start in höheren Levels meldete das Spiel alle Synergien der Ausrüstung auf einmal, quer über das Bild und statt des Levelnamens | Browser-Test (Bildschirmfoto) | bei jedem Debug-Start |
| 83 | #94 Debug-Modus | Beim Start „Endgegner Turmuhr“ stand die Figur oft unsichtbar hinter der Uhr (Tür in der oberen Wand); der Test hatte genau das als Ausnahme erlaubt | Browser-Test (Bildschirmfoto) | beim ersten Start am Endgegner |
| 84 | #76 Turmuhr | Bei fast jedem dritten Turmuhr-Raum kommt man durch die obere Tür und stand dann unsichtbar hinter der Uhr; seit Schule 3 im Spiel und nie gemeldet | Browser-Test beim Bau des Debug-Modus | „Wo bin ich?“, am ersten Endkampf |
| 85 | #83 Easy Mode | Babysachen (Spieluhr, Schnuller, Entchen) standen in den linken Raumecken genau unter Herzen, Ortsanzeige und Münzen und waren kaum zu sehen | Browser-Test (Firefox, Bildschirmfoto) | beim Spielen, „wo ist denn die Deko?“ |
| 86 | #83 Easy Mode | Die Figurenkarten auf dem Titel zeigten im Easy Mode weiter 3 Herzen, obwohl der Run mit 5 beginnt | Browser-Test (Firefox, Bildschirmfoto) | Verwirrung am Beamer |
| 87 | #89 + #90 + #92 | Nach dem Zusammenführen lag der Teppich der Sternwarte im Koop zwischen den Podesten statt darunter, und ein Podest stand unter den Herzen der Mitspieler | Durchsicht des Codes und Browser-Test (Bildschirmfoto) | beim ersten Schatzraum zu viert |
| 90 | #85 Funktionator | Die Prüfung „sicherer Weg“ brach die Abstandssuche zu früh ab: jede Funktion galt als harmlos und wurde verworfen, der Boss schoss immer nur die zwei Ersatz-Gleichungen | Test (TDD: „mehr als 60 verschiedene Gleichungen“) | erst nach vielen Kämpfen („immer dieselbe Linie“) |
| 91 | #85 | Polstellen: geplant war „trennen, wenn der Sprung größer als der Bildbereich ist“ – das kann zwischen zwei Punkten im Bild nie passieren; 0,1/x wäre über die Polstelle hinweg verbunden worden | Test (TDD, beim Schreiben des 1/x-Tests) | erst in Phase 2 (1/x), als senkrechter Laser durch den Raum |
| 92 | #85 | Beim Phasenwechsel kam kein Ton: der neue Boss fehlte in der Liste der Endgegner für Töne | Test | beim Spielen, unauffällig |
| 93 | #85 | Der Boss lief zu weit oben: sein Taschenrechner-Kopf verschwand unter dem Lebensbalken, die Gleichung stand über ihm | Browser-Test (Screenshot) | sichtbar, aber erst am Beamer |
| 94 | #97 Funktionator Teil 2 | Die Ableitungs-Kette (x³ → 3x² → …) war an manchen Teleport-Orten unfair: in Raumecken blieb kein erreichbarer sicherer Platz | Test (Fairness an allen Teleport-Orten) | erst beim Spielen, als „unausweichlicher“ Treffer |
| 95 | #97 | Die Explosion der Fläche unter einer Parabel ließ in zwei von drei Fällen keinen sicheren Weg; jetzt explodieren nur geprüfte Paare | Test (Messung über 300 Angriffe) | Treffer ohne Chance in Phase 3 |
| 96 | #97 | Stehenbleiben wurde in Phase 1 kaum bestraft: die Gleichungen waren zufällig und trafen oft daneben; jetzt zielt der Boss durch eine Figur | Bot-Messung („steht still“) | Boss wirkt harmlos („viel zu leicht“) |
| 97 | #97 | Grafikrechner + Zielsuche: die Welle ließ den Flieger am Ziel vorbeischwingen | Test (Verträglichkeit mit anderen Gegenständen) | „Navi geht nicht mehr“ |
| 98 | #97 | Der schwebende Boss wurde beim Gleiten in die Mitte von der Abstandsregel zur Figur weggeschoben und kam nie an | Test (TDD) | Phase 3 begänne an falscher Stelle |
| 99 | #97 | In Phase 3 verdeckte die Gleichungs-Blase den Boss und den Zahlenkreis; die Explosionsfläche war auch in der Pause noch sichtbar | Browser-Test (Screenshot) | sichtbar, aber verwirrend |
| 100 | #98 Koop zu viert | Nach einer kurzen Störung der Lobby hätte die erste Beschwerde („ich warte auf Spieler 3“) sofort jemanden herausgeworfen, der weiterspielte | eigener Test mit gestellter Uhr | „Ich bin einfach rausgeflogen“ nach jedem WLAN-Ruckler |
| 101 | #98 Koop zu viert | Drückt der Host auf „Spiel starten“, während gerade der letzte Gast geht, hätte seine Seite die Lobby ohne Pause mit Startversuchen überschüttet | Durchsicht des Codes | Lobby langsam, eine Seite hängt |
| 102 | #98 Koop zu viert | Beim Schließen der Seite ging die Abmeldung verloren: Im Rahmen der Lernplattform fragt der Browser erst beim Server nach, und dazu kommt er nicht mehr. Die anderen warteten 9 statt 0,3 Sekunden | Prüfung mit vier echten Firefox | „Warum hängt das Spiel, wenn jemand geht?“ |
| 103 | #84 Koop auf der Plattform | Wegen einer Einstellung (`cache: "no-store"`) fragte Firefox im Rahmen der Lernplattform vor jeder Anfrage neu nach; die Lobby bekam doppelt so viele Anfragen wie nötig | Zählen der Anfragen bei der Prüfung mit vier Firefox | nie, nur träge |
| 104 | #45 Schulkiosk | Steht direkt unter den Waren eine Wand, verdeckte sie die Preisschilder; auch allein, seit es den Kiosk gibt, und nie gemeldet | Bildschirmfoto beim Prüfen des Kiosks zu viert | „Was kostet das?“ |
| 120 | #97 Mathe-Finale + #94 | Nach dem Zusammenführen hätte der Debug-Modus für das Mathe-Finale drei Stockwerke (Level 10 bis 12) angeboten, die es im Spiel nicht gibt; der Endgegner hätte als „Level 12“ gegolten | Test (Level aus SCHULEN) | beim ersten Debug-Start im Finale |
| 121 | #97 + #95 | Die Bot-Messung „4 Figuren“ kopierte die zweite Figur erst nach dem Start: der Boss hatte nur die Leben für zwei Figuren, die Koop-Zahlen waren geschönt | Durchsicht beim Zusammenführen | falsche Balance, „im Koop zu leicht“ |
| 122 | #97 + #89 | Die neuen Bilder des Funktionators standen im Bilder-Mapping, obwohl es die Dateien noch nicht gibt (Regel aus #89: nur vorhandene Bilder) | Test (bilder-einbau) | Liste der fehlenden Bilder falsch |
| 123 | #97 + #83 | Im Easy Mode rief der Funktionator so viele Helfer wie im normalen Spiel, und Babysachen hätten oben im Bossraum unter Boss und Gleichung gelegen | Prüfauftrag nach dem Zusammenführen, dann Test | Easy Mode im Finale zu voll |
| 130 | #96 Boss Rush | Schulglocke und Ballmaschine wären mit der Ausrüstung vom Ende des Runs die kürzesten Kämpfe gewesen: 42 und 48 Sekunden beim Anfänger-Bot (Glocke im Run: 59) | Bot-Messung (werkzeuge/bossrush_messen.js) | „Boss Rush ist zu leicht“ |
| 131 | #96 | Der Mess-Bot hielt die Wurftaste dauernd fest. Mit „Aufgeladener Wurf“ und Schwebe-Flieger warf er so nie und kam bis zum Zeitlimit nicht durch; die Messung hätte den Endgegner für zu stark gehalten | Einzelne Ausreißer nachgesehen | falsche Balance |
| 132 | #96, schon vorher da | Die Anzeige „Wurfart“ unten links verdeckte den Namen des Endgegners in seinem Lebensbalken | Browser-Test (Bildschirmfoto) | am Beamer unlesbar |
| 133 | #96 | Auf dem Sieg-Bildschirm stießen die neuen Knöpfe an die letzte Zeile der Freischaltungen | Browser-Test (Bildschirmfoto) | sichtbar, aber erst nach einem gewonnenen Run |
| 134 | #96 + #98 | Wer im Koop schon ausgestiegen war, hätte beim Start des Boss Rush und nach jedem Kampf wieder Herzen bekommen und als Figur ohne Mensch im Raum gestanden; bei der Belohnung hätten alle 20 Sekunden auf ihn gewartet | Durchsicht beim Zusammenführen, dann Test | nur online und nur nach einem Ausstieg |
| 135 | #96 + #98 | Der Knopf „Figur wählen“ stand nach dem Run auch im Online-Koop, tat dort aber nichts; „Noch mal spielen“ hätte die neuen Knöpfe des Sieg-Bildschirms verdecken können | Durchsicht beim Zusammenführen | „der Knopf geht nicht“ |
| 136 | #96 | Das Messwerkzeug stellte die Leben-Faktoren für den Vergleich „im Run“ auf 1 und danach nicht zurück: Ohne ausdrücklich angegebene Faktoren maß es den Boss Rush zu leicht | Zwei Zeilen der Ausgabe waren genau gleich | falsche Balance bei der nächsten Messung |
| 137 | #92 Partner-Herzen | Im Koop lagen die Herzen der Mitspieler genau auf dem Feld der eigenen Fähigkeit: Ladebalken und Herzen waren beide unlesbar. Die Bildschirmfotos zu #92 zeigten nur Figuren ohne Fähigkeit | Bildschirmfoto beim Bau des Boss Rush | sobald jemand im Koop eine Fähigkeit findet |
| 138 | PR #91 Neue Bilder | Beim Einbau standen am Ausgang zwei Schilder übereinander, und der Kopf des Funktionators stieß in Phase 1 an seinen Lebensbalken; alle Tests waren grün | Bildschirmfoto | beim ersten Endkampf |
| 139 | #94 Debug-Modus | Auf der Lernplattform ließ er sich nicht einschalten: Der Klick, den das Spiel dort für die Tastatur braucht, startet schon den Run, und im Run galt das Wort nicht. Ein Test hatte genau das sogar festgeschrieben | Browser-Test in der nachgebauten Lernplattform, nach einer Frage der Lehrkraft | beim ersten Versuch |
| 140 | #100 Wände | Seitenwände waren gelbe Flächen ohne Kante, unten stand ein Rest der Vorderseite mit halben Lüftungsgittern, Türen links, rechts und unten sahen aus wie Türen in der oberen Wand (Pfeil nach oben, unten halbiert) | beim Spielen (Lehrkraft) | Mauer von oben mit umlaufender Kante, eigene Türbilder |
| 141 | #101 Animationen | Die Tennisbälle im Korb der Ballmaschine waren verschobene Bildspalten und sahen kaputt aus; die Glocke bekam nur einen Glanz über das alte, schräg gezogene Bild | Entwürfe (Lehrkraft) | jeder Ball einzeln mit Naht, Glocke als Modell neu gebaut, das um seine Aufhängung schwingt |
| 142 | #101 Animationen | Der neue Boden erschien nie: Der Boden-Zwischenspeicher merkte nicht, dass der Bildstreifen erst später ankommt; alle Tests waren grün | Bildschirmfoto | Streifen steht jetzt im Protokoll des Zwischenspeichers, eigener Test |
| 143 | #101 Animationen | Die Bildstreifen wären in der Liste „Noch KI-Bilder“ aufgetaucht, als sollte die Klasse sie malen | Bildschirmfoto | zählen dort nicht mit |
| 144 | #107 Treppe | Die Animation lief erst, wenn man schon im neuen Stockwerk stand, und zeigte eine viel größere Treppe als die im Raum | beim Spielen (Lehrkraft) | Figur geht die echte Treppe im alten Raum hinunter, dann Blende, dann das neue Stockwerk |
| 145 | #108 Räume | In Kiosk und Schatzraum standen Wände direkt neben der Ware | beim Spielen (Lehrkraft) | nur noch offene Formen, Test misst den Abstand zur Wand |
| 146 | #104 Ereignisse | Das Sonnenlicht der Fenster und der Vertretungsplan lagen über Spinden, Türen oder im Leeren neben L-Räumen | Bildschirmfoto | nur an freien Wandstellen, Licht nur auf dem Boden |
| 147 | #103 Seed | Als Formular hätte die Seed-Eingabe auf der Lernplattform nichts getan (ihr Rahmen schickt keine Formulare ab) | Durchsicht | Knopf und Enter-Taste, im gleichen Rahmen geprüft |
| 148 | #107 Treppe | Beim Einbau blieb ein Zeichenzustand ungesichert offen: jede weitere Zeichnung wäre verschoben | Durchsicht | Abbruch vor dem Sichern |
| 149 | #110 Endbild | Online lag „Noch mal spielen“ über dem Knopf „Figur wählen“ | Bildschirmfoto | Knöpfe nur noch im Bild nebeneinander, Test prüft die Lage |
| 150 | #110 Schrift | Die Pixel-Schrift lud nicht, wenn eine Seite eingebettete Schriften verbietet | Prüfung im strengen Rahmen | Schrift wird als Daten geladen, nicht als Adresse |
| 151 | #110 Boss-Auftritt | Das Namensband lag über Figur und Endgegner | Bildschirmfoto | weicht nach unten aus, sonst durchsichtig |
| 152 | #111 Schulhof | Bäume und Bänke ragten über Mauern und standen wie aufgereiht | Bildschirmfoto | nur auf ganz freien Feldern, mit Lücken; Test prüft jede Ecke |
| 153 | #112 Töne | Der erzeugte Feueralarm war nur lautes Rauschen, der Stromausfall ohne abfallendes Brummen, die Durchsage ein einziger Akkord | Messung von Pegel und Klangbild | drei Töne selbst berechnet |
| 154 | #112 Lieferung | Mit neuer Musik wäre die Online-Einzeldatei über die erlaubten 5 MB gekommen | Größe vorher überschlagen | Töne werden für die Einzeldatei kleiner gerechnet |
| 155 | #114 Link statt Solofassung | Mit der Solofassung verschwand der Debug-Modus von der Selbstlernseite: Die Online-Fassung hatte ihn nie | Nachfrage der Lehrkraft | Debug-Modus in die Online-Fassung eingebaut (nur allein), Test umgedreht |
| 156 | Fehlende Bilder online (Kreisel-Flieger, Streber-Set und 12 weitere) | Der Spielserver gab nur Dateien mit Kleinbuchstaben heraus; Bilder mit Großbuchstaben im Namen kamen als „nicht gefunden“, das Spiel zeigte Ersatzzeichen | Rückmeldung der Lehrkraft, dann Abgleich aller Bilder auf dem Live-Server | Dateiprüfung erlaubt Großbuchstaben; Test ruft jede Datei des Pakets ab |
| 157 | #110 Oberfläche | Der neue Kasten mit Herzen, Stufe und Ort verdeckte links oben rund 320 × 150 Punkte Spielfeld; durchsichtig werden genügte nicht | Rückmeldung der Lehrkraft | Anzeigen ohne Kasten auf den Wandstreifen, Symbole statt Wörter, Ort nur kurz (#115); Test misst die Plätze |
| 158 | #76, #88 Turmuhr | Klappe, Glocken, Zeiger, Pfeile und Kugeln der Turmuhr waren noch glatte Formen aus dem Code und passten nicht zur Pixelgrafik; die Bilderlisten zeigten es nicht, weil sie nur fehlende Dateien kennen | Rückmeldung der Lehrkraft | Eigene Pixelbilder und Formen im Raster der Grafik (#116); Test prüft Raster und Größe der Gefahrenzonen |
| 159 | #117 Funktionator | Der letzte Endgegner war der leichteste: Ein Laser nach dem anderen mit langen Pausen, Anfänger verloren im Schnitt nur ein Herz, bei der Turmuhr fünf | Rückmeldung der Lehrkraft, danach Messung mit Bots | mehr Aktion statt mehr Leben: zwei Funktionen zugleich, Ziffern aus den Händen, Zahlen einsetzen, Klausur; Messung vergleicht jetzt beide Endgegner |
| 160 | #117 Zahlen einsetzen | Das Spiel fand fast nie eine passende Aufgabe (2 % der Versuche) | Messung | nur falsche Zahlen brauchen einen sicheren Weg, die richtige trifft nur den Endgegner |
| 161 | #117 Zahlen einsetzen | Eine Zahlenplatte konnte unter einem Herz am Boden liegen, die Zahl war nicht lesbar; welcher Punkt getroffen werden muss, war unklar | Bildschirmfoto | Platten meiden Gegenstände, der Punkt heißt P und ist markiert |
| 162 | #113 dunkle Gegenstände | Die acht dunklen Gegenstände hatten Bilder, standen aber nicht in der Bildertabelle: Im Spiel wären Ersatzformen erschienen | Test „Bild steht in der Tabelle“ | In `DING_BILDER` eingetragen |
| 163 | #113 Gleichlauf | Die Prüfseite für den Browser lud `dunkel-kern.js` nicht, und der Wächter gegen verbotene Rechenfunktionen prüfte die neue Datei nicht | Beim Ergänzen der dunklen Läufe | Datei eingetragen, sechs dunkle Läufe dazu, Node und Firefox liefern denselben Code |
| 164 | #113 Licht | Der verfallene Boden wurde in jedem Bild neu gemalt, ein Bild brauchte 5 bis 8 statt 1 bis 2 ms | Zeitmessung in Firefox | Boden einmal je Raum malen, Licht nur für den sichtbaren Teil: 3 bis 6 ms |
| 165 | #113 Töne | Der erzeugte Knochenton war fast stumm, der Aufwachton sehr leise | Pegelmessung | Neu erzeugt bzw. verstärkt |

Dazu kamen bisher **über 110 Testlücken**: Stellen, an denen ein absichtlich eingebauter Fehler **nicht** bemerkt worden wäre
(Mutationstest). Jede wurde mit einem neuen Test geschlossen.

## Was die Planung von vornherein verhindert hat

| Entscheidung (Grill-Me / Spezifikation) | Was sonst passiert wäre |
|---|---|
| Klassische `<script>`-Dateien statt Module | Firefox lädt Module nicht aus einer Datei (`file://`) – offline im Klassenraum **leere Seite** |
| Reiner Spielkern ohne Zufall/Uhr (`Zustand + Eingabe → neuer Zustand`) | ohne das keine wiederholbaren Tests – und kein Online-Koop im Gleichschritt möglich |
| Fester Takt (60 Ticks/s) | Spiel läuft auf schnellen und langsamen Rechnern verschieden schnell |
| WebRTC-Prototyp (#18) **vor** dem Koop | erst nach Wochen Arbeit gemerkt, ob das Schul-WLAN überhaupt mitspielt |
| Gegner, Gegenstände, Themen als **Datensätze** | jeder neue Gegner = neuer Code an vielen Stellen |
| Kleine Tickets mit klaren Grenzen | mehrere Agenten konnten **gleichzeitig** arbeiten; Konflikte waren klein und lösbar |

## Was erst echtes Spielen gefunden hat

Tests und Bots prüfen, ob das Spiel **richtig rechnet**. Ob es **Spaß macht** und ob es im echten Browser nach vielen schnellen Änderungen hält, zeigt erst ein Mensch am Gerät. Gefunden beim Probespielen der Lehrkraft (17.12.):

| Was | Warum die Prüfungen es nicht gefunden haben | Was wir daraus gemacht haben |
|---|---|---|
| Spiel friert beim Wechsel ins EG ein | Node-Bots und Firefox-Tests luden immer alle Dateien frisch. Im echten Browser lag vermutlich noch eine alte `kern.js` im Zwischenspeicher, die neue `spiel.js` rief eine Funktion auf, die es dort nicht gab | Versionskennung an allen Skripten (`?v=…`), Prüfung beim Start, und ein Absturz zeigt jetzt einen Fehlerkasten statt stillem Einfrieren |
| Viel zu leicht, Wurf-Upgrades viel zu stark | Tests prüfen, *dass* ein Upgrade wirkt, nicht *wie stark* es sich anfühlt | Balance mit Messbot (Ziel-Anteile für EG und Sieg) |
| Endgegner zu lang, erste Phasen langweilig | Das Ziel „mindestens 45 s“ war erfüllt – aber falsch gewählt | Leben halbiert, neue Phasenfolge, Bullet-Hell-Finale (#29) |
| Glocke steckt in einem Tisch | Der Test prüfte nur die Mitte der Glocke gegen feste Kacheln | Bossraum immer leer (#29) |
| Beide Endgegner beim ersten Versuch geschafft (18.12.) | Die Ziele galten für den Mess-Bot – der spielt schwächer als ein Mensch | frühe Phasen beider Bosse dichter |
| Werte-Übersicht (Tab) stürzt bei langer Zeile ab (#39, beim Probespielen) | `const px` wurde beim Verkleinern der Schrift neu belegt; ging nur, solange kein Text zu breit war | `let px` |

**Lehre:** Ein Akzeptanzkriterium kann erfüllt und trotzdem das falsche sein. Deshalb gehört Probespielen fest in den Ablauf – nach jedem größeren Schritt.

## Zähler

| Stand | Tickets fertig | Tests | gefundene Fehler | geschlossene Testlücken |
|---|---|---|---|---|
| 17.12. | 16 von 22 | 410 | 19 | > 70 |
| 17.12. abends | 18 von 24 | 450 | 25 | > 80 |
| 17.12. spät | 21 von 24 | 515 | 25 | > 90 |
| 17.12. Probespiel | 22 von 25 | 560 | 25 + 4 beim Spielen | > 100 |
| 17.12. Schule 2 | 25 von 32 | 692 | 31 + 4 beim Spielen | > 110 |
| 18.12. Bosse schwerer | 25 von 32 | 707 | 31 + 6 beim Spielen | > 120 |
| 18.12. abends | 41 von 48 | 982 | 36 + 6 beim Spielen | > 120 |
| 18.12. Mittag | 47 von 67 | 1010 | 39 + 6 beim Spielen | > 130 |
| 18.12. nachmittags | 56 von 75 | 1161 | 42 + 6 beim Spielen | > 150 |
| 18.12. abends | 66 von 70 | 1259 | 45 + 7 beim Spielen | > 170 |
| 18.12. spätabends | 71 von 75 | 1344 | 47 + 7 beim Spielen | > 190 |
| 18.12. Synergien | 73 von 75 | 1412 | 54 + 7 beim Spielen | > 200 |
| 22.12. Vollbild (#79), Abfangflieger und Löschpapier-Flieger raus (#80) | 75 von 77 | 1415 | 55 + 7 beim Spielen | > 200 |
| 22.12. Bosstür (#87), 15 Raumformen (#81), 666 Bilder (PR #86) | 77 von 84 | 1432 | 58 + 7 beim Spielen | > 200 |
| 22.12. Große Räume (#82), Koop auf der Selbstlernseite (#84) | 79 von 84 | 1456 | 62 + 7 beim Spielen | > 200 |
| 22.12. Partner-Herzen (#92), Klicksperre (#93) | 81 von 91 | 1460 | 62 + 7 beim Spielen | > 200 |
| 22.12. Turmuhr schwerer (#88), vorhandene Bilder eingebaut (#89) | 83 von 92 | 1499 | 72 + 7 beim Spielen | > 200 |
| 22.12. Debug-Modus mit Levelauswahl (#94) | 84 von 92 | 1524 | 77 + 7 beim Spielen | > 200 |
| 22.12. Koop-Regeln (#90, #95), Easy Mode (#83) | 87 von 92 | 1572 | 84 + 7 beim Spielen | > 200 |
| 22.12. Funktionator Phase 2 und 3, Mathe-Finale (#85, #97) | 89 von 93 | 1638 | 98 + 7 beim Spielen | > 200 |
| 22.12. Online-Koop für 2 bis 4 Personen (#98) | 90 von 93 | 1668 | 103 + 7 beim Spielen | > 200 |
| 22.12. Boss Rush (#96), Partner-Herzen verschoben (#92) | 91 von 93 | 1702 | 111 + 7 beim Spielen | > 200 |
| 22.12. Fähigkeitskarten (PR #99), 70 Bilder (PR #91) | 91 von 93 | 1709 | 112 + 7 beim Spielen | > 200 |
| 22.12. Debug-Modus im Spiel (#94), Wände von allen Seiten (#100) | 91 von 93 | 1716 | 113 + 8 beim Spielen | > 200 |
| 22.12. Animationen (#101) | 92 von 94 | 1724 | 115 + 9 beim Spielen | > 200 |
| 22.12. Wucht, Tageslauf, Ereignisse, Messung, Einstellungen (#102 bis #106), Treppe und Räume (#107, #108) | 99 von 101 | 1753 | 118 + 11 beim Spielen | > 200 |
| 23.12. Begleiter und Items (#109), Oberfläche (#110), Bossräume und Schulhof (#111) | 102 von 104 | 1760 | 122 + 11 beim Spielen | > 200 |
| 23.12. Porträts, Musik, Ereignistöne (#112) | 103 von 105 | 1764 | 124 + 11 beim Spielen | > 200 |
| 23.12. Link statt Solofassung, Musik vom Server, Debug-Modus online (#114) | 104 von 106 | 1768 | 125 + 11 beim Spielen | > 200 |
| 23.12. Bilder mit Großbuchstaben, kleine Anzeige (#115) | 105 von 107 | 1771 | 127 + 11 beim Spielen | > 200 |
| 23.12. Turmuhr als Pixelgrafik (#116), Funktionator und Notenblatt (#117) | 107 von 109 | 1776 | 131 + 11 beim Spielen | > 200 |
| 23.12. Dark Mode „Nachsitzen“ (#113) | 108 von 109 | 1794 | 135 + 11 beim Spielen | > 200 |
