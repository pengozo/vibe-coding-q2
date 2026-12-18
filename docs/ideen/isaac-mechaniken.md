# Ideen aus „The Binding of Isaac“ – nur Mechaniken, eigene Schul-Namen

Hinweis: Fandom-Wikis lieferten HTTP 402; benutzt wurden wiki.gg (Aktiv-Liste), Suchtreffer und Spielkenntnis. Zahlen der Vorbilder bewusst weggelassen, alles wird neu abgestimmt.
Schon vorhanden (nicht doppelt): Heilen, Herz+, Tempo, Wurf-/Schlagschaden, Fächer, Lenken, Abprall, Durchschlag, Spur, Kleben, Magnet, Schutz+, Schockwelle, Blenden, Türen, Doppelwurf, Zeitlupe, Erstarren, Halbieren, Aufstieg, Geschosse löschen, Unverwundbar, Vollheilen.

| Rang | Isaac-Vorbild (Quelle) | Mechanik | Schul-Name | Art | Spaß | Aufwand | Koop/Determinismus |
|---|---|---|---|---|---|---|---|
| 1 | Holy Mantle / Blanket | Fängt den ersten Treffer je Raum ab, sichtbare Hülle um die Figur | Schutzumschlag | Schatz | 5 | S: Flag `huelle`, in Treffer-Funktion prüfen, bei Raumwechsel neu setzen | ja, rein zustandsbasiert |
| 2 | Sworn Protector / Orbitals | Ein Radiergummi kreist um die Figur, blockt gegnerische Geschosse, macht Kontaktschaden | Radiergummi-Kreis | Schatz | 5 | M: Winkel pro Tick (Ganzzahl-Tabelle), Kollision mit Geschossen/Gegnern | ja, Winkel = Funktion des Ticks |
| 3 | Lost Contact | Eigene Flieger zerstören gegnerische Geschosse bei Berührung | Abfangflieger | Schatz | 4 | S-M: Geschoss-gegen-Geschoss-Test, Feld `faengt` | ja |
| 4 | Soy Milk | Wurfrate mal 3, Schaden halb – Trade-off | Trinkpäckchen | Schatz | 4 | S: `abklingWurf`, `wurfSchaden` setzen (Schaden Bruch ggf. Mindestwert 1) | ja |
| 5 | Polyphemus | Wurf langsamer, aber doppelter Schaden, dicker Flieger | Dicker Wälzer | Schatz | 4 | S: zwei Felder; Größe = Zeichnen | ja |
| 6 | The Boomerang / Mom's Knife | Lineal wird geworfen, fliegt zurück, trifft auf Hin- und Rückweg | Lineal-Bumerang | aktiv | 5 | M: Geschoss mit Umkehr-Zeitpunkt (Tick) | ja |
| 7 | Monstro's Lung / Charge | Wurftaste halten lädt auf, Loslassen = starker Flieger | Aufgeladener Wurf | Schatz | 4 | M: Ladezähler in der Figur, Eingabe „gehalten“ | ja, wenn Eingabe pro Tick |
| 8 | Brother Bobby / Familiar | Kleiner Helfer folgt der Figur und wirft in dieselbe Richtung | Banknachbar | Fundstück | 5 | M: Position folgt mit Verzögerung (Positionspuffer), schießt mit Figur | ja, Puffer im Zustand |
| 9 | Dr. Fetus (nur Mechanik: Flächenwirkung) | Flieger platzt am Ziel mit kleinem Radius | Tintenklecks | Schatz | 4 | M: beim Treffer Radiusschaden, Farbfleck als Effekt | ja |
| 10 | Mom's Pad (Furcht) | Gegner rennen kurz weg | Strafarbeit | aktiv | 4 | M: neuer Gegner-Zustand „flieht“ (Richtung umkehren) | ja |
| 11 | Dad's Key-Reihe / Teleport! | Springt auf einen zufälligen freien Platz im Raum | Schleichweg | aktiv | 4 | S: Kern-Zufall, freie Kachel wählen | ja, nur Kern-Zufall |
| 12 | Razor Blade | Ein halbes Herz abgeben, Raum lang mehr Schaden | Nachsitzen | aktiv | 4 | S: Zeitgesteuerter Effekt wie `doppelwurf`, Kosten Herz | ja |
| 13 | Best Friend | Attrappe lockt Gegner an, verschwindet nach kurzer Zeit | Pappkamerad | aktiv | 4 | M: Gegner-Ziel = Attrappe statt Figur | ja |
| 14 | Lemon Mishap | Figur lässt eine Pfütze liegen, die Gegner verlangsamt/schadet | Wasserlache | aktiv | 4 | M: Bodenfläche mit Dauer, Tempo-Faktor wie Kaugummi | ja |
| 15 | The Candle | Wurf einer Flamme, Schaden über Zeit | Bunsenbrenner | aktiv | 3 | M: Brennen-Zähler am Gegner (Spur-Logik wiederverwendbar) | ja |
| 16 | Proptosis | Je näher der Gegner, desto mehr Schaden, je weiter, desto weniger | Nahwurf | Schatz | 3 | S: Schaden aus Strecke Start→Treffer | ja |
| 17 | Magic Mushroom / Stat-Pakete | Kleine Boni auf alles | Streber-Set | Schatz | 3 | S: nur Werte in `wirkung` | ja |
| 18 | Sigil of Baphomet (Trinket) | Nach jedem Besiegen kurz unverwundbar | Siegerpose | Fundstück | 4 | S: bei Kill `schutz` setzen | ja |
| 19 | 1-Up / Extra Life | Einmal ohne Herzen: wieder aufstehen mit 1 Herz | Entschuldigungsschreiben | Schatz/Kiosk | 5 | S-M: bei Tod prüfen, Feld `leben` | ja |
| 20 | D6 | Neue Kartenauswahl beim Aufstieg ziehen | Lostrommel | aktiv | 4 | S: Auswahl erneut mit Kern-Zufall ziehen | ja, aber Ablauf bei Koop: nur wer wählt |
| 21 | Mom's Bottle of Pills | Zufälliger kleiner Effekt aus vorhandenen Aktiv-/Fähigkeiten | Wundertüte | aktiv | 4 | M: Auswahl über Kern-Zufall, vorhandene Effekte auslösen | ja |
| 22 | Jar of Flies / Guppy's Head | Kills füllen ein Glas, Aktiv schickt Schwarm Mini-Flieger los | Büroklammer-Schwarm | aktiv | 4 | M: Zähler + mehrere lenkende Geschosse (Navi-Logik) | ja |
| 23 | Jacob's Ladder | Treffer springt als Blitz zum nächsten Gegner | Kabelsalat | Schatz | 4 | M: nach Treffer Nachbarsuche (wie Textmarker) | ja |
| 24 | Eye of the Occult | Flieger lenkt man selbst mit den Richtungstasten nach | Fernlenkung | Schatz | 3 | M: Eingabe wirkt auf Geschosse; im Koop pro Spieler zuordnen | ja, braucht Besitzer-Feld |
| 25 | Tiny Planet | Flieger kreisen kurz um die Figur, bevor sie fliegen | Kreisel-Flieger | Schatz | 3 | M: Bahn aus Winkel-Tabelle | ja |
| 26 | Compass / Treasure Map | Zeigt Raumarten auf der Karte schon vor Betreten | Lageplan | Fundstück | 3 | S-M: Karten-Anzeige | ja, reine Anzeige |
| 27 | Pageant/Piggy Bank | Münzen zählen mit Zinsen oder doppelt | Klassenkasse | Kiosk | 3 | S: Münzzähler-Multiplikator | ja |
| 28 | Lucky Foot | Seltene Drops (Aktive, Bosse) häufiger | Glücksfeder | Fundstück | 4 | S: Gewicht der Drop-Tabelle (Feld `glueck`) | ja, Kern-Zufall |
| 29 | Anti-Gravity | Flieger bleibt in der Luft stehen, solange die Taste gehalten wird | Schwebe-Flieger | Schatz | 3 | M-L: neuer Geschosszustand | ja |
| 30 | Friendly Ball / Charm | Ein Gegner kämpft kurz auf unserer Seite | Klassensprecher | aktiv | 5 | L: Teamzugehörigkeit bei Gegnern und Schüssen | ja, aber viel Prüfung |

## 5 Synergie-Ideen mit vorhandenen Dingen
1. Schutzumschlag + Heftumschlag: Der Umschlag lädt sich nach 10 s wieder auf („Doppelter Umschlag“).
2. Radiergummi-Kreis + Magnet: Der kreisende Radiergummi zieht Münzen in Reichweite ein.
3. Tintenklecks + Textmarker: Der Klecks färbt alle Gegner im Radius an, die leiden mit.
4. Banknachbar + Dreifachlocher: Der Helfer wirft ebenfalls im Fächer.
5. Lineal-Bumerang + Abprall/Durchschlag: Er trifft auf dem Rückweg erneut, Abprall verlängert die Bahn.
(Auch gut: Wasserlache + Kaugummi = Klebepfütze; Abfangflieger + Navi = lenken auch auf Geschosse.)

## 3 Dinge, die bewusst NICHT passen
1. Bomben/Schlüssel als eigene Ressource mit Geheimräumen: braucht Ressourcenzähler, Kartenlogik, Wandzerstörung – großes neues System, dazu Gewaltassoziation bei „Bomben“.
2. Glowing Hourglass / Zeit zurückspulen: Gesamtzustand müsste gespeichert und im Koop synchron zurückgesetzt werden – sehr riskant für den Gleichschritt.
3. Fliegen über Hindernisse/Löcher (Flug-Items): unsere Räume haben kaum Hindernisse oder Lücken, der Effekt wäre unsichtbar; Bluttränen/Blutopfer-Items entfallen wegen Gewaltbezug.

## Quellen
- https://bindingofisaacrebirth.wiki.gg/wiki/Items (Aktiv-Liste)
- https://bindingofisaacrebirth.wiki.gg/wiki/Orbital_familiar
- https://bindingofisaacrebirth.wiki.gg/wiki/Sworn_Protector
- https://bindingofisaacrebirth.wiki.gg/wiki/Familiar
- https://gamerant.com/binding-isaac-broken-new-items-repentance/
- https://gameleap.com/articles/the-binding-of-isaac-repentance-top-20-best-items-to-pick
