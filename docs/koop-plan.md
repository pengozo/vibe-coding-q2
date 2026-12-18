# Umsetzungsplan Online-Koop (#18–#21) mit Risikoanalyse

Stand: Commit `fe482b6` (nach #17 Freischaltungen und #26 Endgegner). Alle Zeilenangaben beziehen sich darauf.
Im Repo wurde nichts geändert. Sonden und Messwerte liegen in dem lokalen Arbeitsordner (nicht im Repo) (Liste am Ende).

## 0. Die drei wichtigsten Befunde vorab

| # | Befund | Beleg | Folge |
|---|---|---|---|
| A | **Der Kern läuft heute schon zwischen Node und Firefox auf demselben Rechner auseinander** – nach 50–100 Ticks. | Sonde: 10 Läufe, 10× verschieden. Ursache gemessen: `Math.hypot`, `Math.sin`, `Math.cos` liefern in V8 und Firefox verschiedene letzte Bits. | Ohne Härtung ist Lockstep unmöglich. Mit Härtung (nur `+ − * /` und `Math.sqrt`): 10× gleich, alle Tests bestehen. |
| B | **Der Antwortcode muss in Firefox binnen ca. 5 s übernommen sein**, sonst scheitert die Verbindung endgültig. Der Ablauf aus `pruef.js` ist für Menschen zu langsam. | ICE-Sonde (Firefox 162): Übernahme nach 2 s und 4 s klappt, nach 8/20/45/90/150 s nie. | Verbindungsablauf muss anders gebaut werden. Zwei geprüfte Auswege, siehe 2.1. |
| C | **Der Neustart nach „Run vorbei“ wirft Spieler 2 hinaus.** | `kern.js:1595` ruft `neuesSpiel` ohne Spieler auf; Messung: 2 Figuren → nach Neustart 1. | Gehört in #19 (Spielerzahl im Zustand merken). |

Befund A und B wären ohne Sonde erst beim ersten echten Koop-Versuch aufgefallen – als „geht manchmal nicht“.

## 1. Determinismus über Rechner hinweg

### 1.1 Was gemessen wurde

Sonde `sonde/sonde.js`: 200 000 Zufallswerte je Mathe-Funktion, dazu 6 Läufe à 20 000 Ticks (zufälliges Stockwerk, Bot mit zwei Figuren, 333–755 Raumwechsel) und 4 Läufe à 6 000 Ticks im Endgegner-Raum. Prüfsumme des ganzen Zustands alle 50 Ticks. Node 24 (V8) gegen Firefox 162 (headless), beide x86-64 auf diesem Rechner.

| Funktion | Node = Firefox? |
|---|---|
| `Math.hypot` | **nein** (Beispiel: `402e3ab20b8a2399` gegen `…239a`) |
| `Math.sin`, `Math.cos` | **nein** |
| `Math.atan2` | in dieser Stichprobe gleich, aber nicht garantiert |
| `Math.sqrt(a*a + b*b)`, `+ − * /` | gleich |
| Kern heute, 10 Läufe | **10× verschieden**, erste Abweichung bei Tick 50–100 |
| Kern gehärtet (`sonde/kern2-hart.js`), 10 Läufe | **10× gleich** |
| Tests gegen den gehärteten Kern | alle bestehen (450 von 450) |

### 1.2 Fundstellen und Lösung

| Stelle (`js/kern.js`) | Problem | Lösung |
|---|---|---|
| 25× `Math.hypot`: 293, 367, 386, 413, 630, 696, 711, 717, 722, 732, 745, 770, 815, 826, 827, 887, 898, 899, 917, 922, 968, 990, 1407 | je nach Browser anderes letztes Bit | eine Hilfsfunktion `laenge(x, y) = Math.sqrt(x * x + y * y)`, überall einsetzen |
| 852 `Math.cos` / `Math.sin` in `schuss` (Ring, Spirale, Schutzring der Glocke) | wie oben | eigene `sinus`/`kosinus`: Winkel falten, Taylor-Reihe bis x¹⁹ nach Horner. Nur `+ − * /`. Gemessener Fehler gegen `Math.sin` < 3·10⁻¹⁵ |
| 929 `Math.atan2` (Fächer auf die Figur) | nicht garantiert gleich | Winkel vermeiden: Einheitsvektor zur Figur mit `kosinus`/`sinus` des Fächerwinkels drehen |
| 1407/1408 Sortierung der Treppen-Kacheln nach `Math.hypot` | gleiche wahre Entfernung, verschiedenes `hypot`: in V8 28 solche Paare gefunden (z. B. (0,5; 10,5) und (4,5; 9,5)). Die Treppe kann je Browser woanders liegen. | erledigt sich mit `laenge`; dann entscheidet der vorhandene Gleichstand-Vergleich `a.j - b.j \|\| a.i - b.i` |
| `Object.keys` 199, 326, 601, 1191, 1458; `Object.values` 1332; `for … in` 558 | Reihenfolge = Einfügereihenfolge, in allen Browsern gleich. Ausnahme: Schlüssel, die wie ganze Zahlen aussehen (`"1"`), wandern nach vorn – aber überall gleich. | kein Umbau. Voraussetzung: beide Rechner haben **denselben Code** → Versionsprüfung beim Verbinden (2.2) |
| `.sort` 1408 | vollständiger Vergleich, Sortierung seit ES2019 stabil | nach `laenge` unkritisch |
| `toFixed`, `Math.round`, `Math.pow`, `Math.exp`, `Math.random`, `Date` | kommen im Kern nicht vor | Wächter-Test (unten) hält das fest |
| Fließkomma-Summen (Positionen, `tempo: 0.01`) | gleiche Rechenschritte in gleicher Reihenfolge → gleiche Bits (IEEE 754, JavaScript rechnet immer mit 64 Bit) | kein Festkomma nötig |
| `Map`/`Set` 659, 1087, 1327, 1445 | nur Nachschlagen, keine Schleife darüber | unkritisch |

Zusätzlich ein **Wächter-Test**: liest `js/kern.js` als Text und schlägt fehl, wenn `Math.hypot|sin|cos|tan|atan|atan2|pow|exp|log|random` oder `Date` vorkommt. Sonst baut das nächste Ticket (wie #26 mit der Spirale) die Abweichung unbemerkt wieder ein.

### 1.3 Was garantiert ist und was nicht

- **Garantiert (Sprachstandard):** `+ − * /`, Vergleiche, `Math.floor/ceil/abs/min/max/sign/imul`, Bit-Operationen, Reihenfolge der Schlüssel, Zahl → Text in `JSON.stringify`.
- **Praktisch sicher, formal nicht:** `Math.sqrt`. Der Standard nennt es „angenähert“; alle Browser nutzen den Prozessorbefehl, der nach IEEE 754 exakt rundet.
- **Nur gemessen:** V8 gegen Firefox auf x86-64. **Nicht gemessen:** Safari auf dem iPad (ARM), Firefox unter Windows. Nach der Härtung bleiben nur garantierte Rechenarten übrig, ein Unterschied wäre überraschend – beweisen kann das nur ein Test auf den Geräten.
- **Billiger Gerätetest ohne Netz:** die Sonde als Seite `werkzeuge/gleichlauf.html` ins Repo. Sie zeigt nach ca. 2 s einen 8-stelligen Code. Auf Fedora, iPad und Windows öffnen, Codes vergleichen.

## 2. Verbindung und Lockstep-Protokoll

> **Stand nach PR #51 (Entscheidung):** Umgesetzt ist ein anderer Weg als hier geplant. Verbindung: eine kleine Lobby (`online/lobby.mjs`) vermittelt
> Code, Start und die WebRTC-Aushandlung und dient als Ersatzweg für die Eingaben; kein Code-Tausch von Hand. Ablauf: Vorhersage und Zurückspulen
> (`online/synchron.js`) statt Gleichschritt mit Eingabeverzögerung. Grund: Der Gleichschritt hält an, sobald eine Eingabe fehlt; über den Ersatzweg
> (ein Paket alle ca. 80 ms) wäre er nicht spielbar. Es gibt nur noch diesen einen Netzcode-Weg; `js/gleichschritt.js` enthält nur das Leitungsformat
> (kodiere, dekodiere, zugGueltig, pruefsumme). Die Abschnitte 2.1, 2.2 und 2.4 beschreiben den verworfenen Plan; 2.3 (Format) und die Falle am Ende
> von 2.5 (Eingabe nur abholen, wenn ein Schritt läuft) gelten weiter. Offen aus 2.2: Tausch von Gleichlauf-Code und Freischaltungen beim Verbinden.

### 2.1 Verbindungsaufbau (Befund B)

Gemessen (`ice/sonde.html`, `sonde2.html`, `sonde3.html`, zwei Verbindungen in einer Seite, Firefox 162):

| Ablauf | Antwort übernommen nach | Ergebnis |
|---|---|---|
| wie `pruef.js` | 2 s, 4 s | offen |
| wie `pruef.js` | 8, 20, 45, 90, 150 s | **gescheitert**: Antwortender meldet nach 5 s `failed` und erholt sich nicht |
| Angebot ohne Kandidaten; Kandidaten alle 3 s nachreichen | 20–150 s | gescheitert |
| **Knopf**: Antwortcode schon nach `createAnswer` zeigen, `setLocalDescription` erst auf Knopfdruck | 30 s, 90 s; Knopf bis 3 s versetzt | offen (bei 8 s Versatz gescheitert) |
| **Wiederholen**: Gast baut alle 4 s eine neue Verbindung mit festem Zertifikat und denselben `ufrag`/`pwd` | 30 s | offen, 2 s nach Übernahme, ohne Zutun |

Empfehlung: **„Wiederholen“** als Standard (kein Zeitdruck, kein Knopf), **„Knopf“** als Rückfall. Der Antwortcode enthält dabei keine Kandidaten mehr und wird kürzer (ufrag, pwd, Fingerprint).

Einschränkungen: gemessen auf einem Rechner in einer Seite. Ob Safari das Ersetzen von `ufrag`/`pwd` erlaubt, ist offen. Der Eröffnende braucht keinen Trick (er wartet nachweislich 150 s ohne Schaden) – also Regel: **das iPad eröffnet, Firefox tritt bei.**

### 2.2 Start-Handshake

Der Eröffnende ist Spieler 1 (Index 0), der Beitretende Spieler 2 (Index 1).

1. Beide senden `hallo`: Gleichlauf-Code (2 000 Ticks Bot-Lauf aus festem Seed, ca. 20–30 ms) und eigene Freischaltungen.
2. Codes verschieden → Meldung „Verschiedene Spielversionen oder Browser rechnen verschieden“, kein Start. Das prüft Codeversion und Mathe in einem Schritt.
3. Eröffnender misst 10 Pings, wählt die Verzögerung `d` und sendet `start`: Seed, `d`, Freischaltungen (Vereinigung beider Listen, sortiert).
4. Gast antwortet `bereit`; beide erzeugen `Kern.neuesSpiel(seed, { phase: "spiel", spielerAnzahl: 2, freigeschaltet })` und beginnen bei Schritt 0.

### 2.3 Was pro Schritt übertragen wird

Eine Nachricht je Schritt, nur ganze Zahlen, als JSON-Text (ca. 27 Zeichen, 60/s ≈ 1,6 kB/s):

`["e", schritt, bits, wahl, zielX, zielY]`

- `bits`: oben, unten, links, rechts, werfen, schlagen, bestaetigen, „Ziel vorhanden“.
- `wahl`: 0 = keine, 1–3 = Karte.
- `zielX`, `zielY`: Zielpunkt in Spielkoordinaten × 256, gerundet (1/256 Kachel, exakte Binärbrüche).
- `pause` wird im Koop nicht übertragen (Spezifikation: Pause nur im Einzelspieler).
- **Auch der eigene Rechner spielt mit der gerasterten Eingabe** (erst kodieren, dann dekodieren). Sonst zielen beide um Bruchteile verschieden.

### 2.4 Eingabeverzögerung und fehlende Eingaben

Schritt `n` läuft erst, wenn die Eingaben beider Spieler für `n` da sind. Die eigene Eingabe wird beim Ausführen von Schritt `n` abgeholt und gilt für `n + d`; Schritte `0 … d−1` laufen ohne Eingabe.

Simulation `skizze/puffer-messung.js` (10 min je Zeile; Modell, keine Messung im Schulnetz):

| Netz (einfache Laufzeit) | kleinstes `d` ohne Hänger | spürbare Verzögerung |
|---|---|---|
| LAN 1–3 ms | 1–2 | 17–33 ms |
| WLAN gut, 5–20 ms | 2 | 33 ms |
| WLAN mittel, 20–50 ms | 4 | 67 ms |
| WLAN schlecht, 20–100 ms mit Aussetzern | 8 reicht nicht ganz (93 % Tempo, Hänger bis 0,3 s) | 134 ms |

- Zu kleines `d` ruckelt nicht nur, es **bremst** das Spiel (d = 2 im mittleren WLAN: 62 % Tempo).
- Vorschlag: `d = 3` (50 ms) als Untergrenze, aus dem Ping berechnet `d = 2 + aufgerundet(größter Ping / 2 / 16,7 ms)`, höchstens 8. Fest für den ganzen Run.
- Fehlt eine Eingabe: **anhalten**, nichts raten. Nach 0,5 s Einblendung „Warte auf Mitspieler …“. Wer zurückliegt, holt mit bis zu 5 Schritten pro Bild auf (wie heute `MAX_TICKS_PRO_FRAME`, `spiel.js:8`).
- Datenkanal bleibt in der Voreinstellung **zuverlässig und geordnet**. Verlust zeigt sich dann nur als Verspätung. Die Skizze verträgt trotzdem Umordnung und Doppelte, weil sie nach Schrittnummer puffert.
- Kein Zurückspulen, keine Vorhersage. Das wäre mit dem reinen Kern möglich, ist aber ein eigenes Projekt.

### 2.5 Einbettung ohne Kernumbau

`tick(zustand, eingaben[])` bleibt unverändert; die Skizze spielt mit dem heutigen Kern. Nötig sind nur kleine Kern-Ergänzungen:

| Stelle | Heute | Nötig (Ticket) |
|---|---|---|
| `neuesSpiel`, `kern.js:1521` | immer eine Figur; zwei nur über `optionen.spieler` | `optionen.spielerAnzahl` (1 oder 2) – #19 |
| Neustart, `kern.js:1595` | `neuesSpiel` ohne Spieler → Spieler 2 weg | Spielerzahl im Zustand merken und weitergeben – #19 |
| `pausenSchritt`, `kern.js:347` | Esc von irgendwem pausiert (gemessen: Spieler 2 pausiert) | bei 2 Figuren wirkungslos – #19 |
| `zustand.tick` | steht in Pause, Wahl, Titel, „vorbei“ | Lockstep zählt **eigene Schritte**, nicht `zustand.tick` |
| `eingabe.js:140` | Blickrichtung von `spieler[0]` | eigene Figur (Index als Parameter) – #19 |
| `zeichnen.js:115–116` | Herzen und Erfahrung von `spieler[0]` | eigene Figur, kleine Anzeige für den Mitspieler – #19 |
| `spiel.js:43` | speichert `freigeschaltet + neuFreigeschaltet` | im Koop wäre das die Vereinigung → der Mitspieler „verschenkt“ Freischaltungen. Entscheidung nötig; Vorschlag: eigene Liste + neu Erspieltes – #20 |

Pause, Wahl, Bestätigen und Neustart laufen als ganz normale Eingaben durch den Lockstep:

- **Level-up:** `wahl` kommt wie jede Eingabe an. Der Klick auf eine Karte wird lokal in die Kartennummer umgerechnet (`eingabe.js:128`), übertragen wird nur die Zahl.
- **Bestätigen/Neustart:** der Kern startet deterministisch neu (`naechsterZufall`), kein neuer Handshake. Die Sperre nach „vorbei“ schützt vor Eingaben, die noch im Puffer stecken.
- **Tab im Hintergrund:** der Browser hält die Schleife an → der andere sieht „Warte auf Mitspieler“.

**Falle:** Ein-Tick-Impulse (`werfen` per Klick, `wahl`, `bestaetigen`) werden beim Abholen gelöscht (`eingabe.js:144–151`). Die Hülle darf die Eingabe deshalb **nur abholen, wenn wirklich ein Schritt läuft** – sonst gehen Klicks beim Warten verloren (derselbe Fehlertyp wie Fehlerbuch Nr. 3 und 13).

## 3. Testnaht

**Rein und mit `node --test` prüfbar – neue Datei `js/gleichschritt.js`:**

- `kodiere(eingabe)` / `dekodiere(zahlen)`
- `neu({ ich, verzoegerung, zustand })` → Lockstep-Zustand (reine Daten)
- `bereit(gs)` – sind beide Eingaben für den nächsten Schritt da?
- `takt(gs, lokaleEingabe, Kern.tick)` → `{ gs, senden }`
- `empfange(gs, nachricht)` → `gs`
- `pruefsumme(zustand)`
- `zeit(gs, ms)` → Status „wartet“ / „getrennt“ (#21)
- Verbindungscode: `kuerzen` / `entkuerzen` aus `pruef.js` sind reine Textfunktionen → mit aufgezeichneten SDP-Texten aus Firefox und Safari testen.

**Hülle, nur im Browser prüfbar – `js/netz.js` und `spiel.js`:** `RTCPeerConnection`, Datenkanal, Wiederholschleife, Ping, Eingabefelder für die Codes, Einblendungen.

**Test ohne Netz** (läuft als Skizze: `skizze/gleichschritt.test.js`, 6 Tests grün, gegen den echten Kern):

- Zwei Lockstep-Zustände, dazwischen eine Liste als „Leitung“ mit zufälliger Verzögerung aus festem Seed, wahlweise Umordnung, Doppelte, Verlust, ein Rechner lässt 30 % der Bilder aus.
- Die k-te abgeholte Eingabe jedes Spielers steht fest (mit Ein-Tick-Impulsen).
- Geprüft wird gegen einen **Vergleichslauf ganz ohne Netz**: `Kern.tick` direkt, Schritt `n` bekommt Eingabe `n − d`. Stimmt die Prüfsumme, ist weder etwas verloren gegangen noch vertauscht.
- Ergebnis: LAN 6000 von 6000 Schritten; schwankendes WLAN mit d = 3 nur ca. 3650 von 6000, aber gleich; Verlust → Stillstand statt Auseinanderlaufen; Abweichung von 10⁻¹² in einer Position → beide melden sie 20 Schritte später.

## 4. Prüfsumme und Abbruch (#21)

- **Welche Felder:** alle. FNV-1a (32 Bit, `Math.imul`) über `JSON.stringify(zustand)`. Gemessen: Zustand ca. 4 200 Zeichen, **15 µs** je Prüfsumme (ein Tick: 3 µs). Eine Feldauswahl lohnt nicht und würde Abweichungen übersehen.
- **Wie oft:** alle 30 Schritte (0,5 s), Nachricht `["p", schritt, summe]`. Verglichen wird je Schrittnummer, sobald beide Werte da sind.
- **Bei Abweichung:** Status „abweichung“ auf beiden Rechnern, Schleife hält an, Einblendung „Die Spielstände passen nicht mehr zusammen – der Run ist beendet“, zurück zum Titel. Knopf „Protokoll kopieren“: Seed, Freischaltungen, `d`, alle Eingaben, eigene Prüfsummen.
- **Fehlersuche:** `werkzeuge/nachspielen.js` spielt das Protokoll in Node nach und nennt den ersten Abschnitt, in dem die Prüfsummen eines Rechners von Node abweichen (User Story 86). 10 Minuten Koop sind ca. 1 MB Protokoll.
- **Verbindungsabbruch:** im Spiel kommen 60 Nachrichten/s. Kommt 3 s lang nichts → „Mitspieler antwortet nicht …“; nach 10 s oder bei `onclose` → „Verbindung verloren – der Run ist beendet“. Nicht auf `iceConnectionState` warten: der meldet erst nach 5–30 s.
- Neu Freigeschaltetes wird bei jedem Abbruch gespeichert.

## 5. Koop-Regeln (#20) gegen den heutigen Kern

| Regel | Stand | Beleg / Lücke |
|---|---|---|
| Geist kann nicht treffen und nicht getroffen werden | **da** | `lebt` `kern.js:407`; keine Bewegung, kein Wurf, kein Schlag (1604–1609); Berührung 627; Geschosse überspringen Tote (422 ff.) |
| Geist sichtbar als Geist | **fehlt** | `zeichnen.js` unterscheidet lebend/tot nicht |
| Verloren erst, wenn beide am Boden | **da** | `kern.js:1636` |
| Raumwechsel gemeinsam | **da** | `kern.js:1143`, Test „zwei Figuren … Ankunftsstelle“ |
| Wiederaufstehen im nächsten Raum mit halben Herzen | **fehlt** | 1143 setzt nur Position. Ergänzen: Tote bekommen `aufgerundet(herzenMax / 2)`. Auch beim Stockwerkwechsel (1495)? Vorschlag: ja |
| Gemeinsame Erfahrung | **halb** | `erfahrungVerteilen` (588) gibt nur Lebenden → nach einem Tod laufen die Stufen auseinander. Vorschlag: auch Geister bekommen sie |
| Level-up: beide wählen gleichzeitig, eigene drei Karten | **fehlt** | heute nacheinander: `aufstieg` (596) nimmt die erste Figur, `wahlSpieler` ist eine Zahl, `auswahl` eine Liste (614) |
| „Mitspieler wählt noch“ | **fehlt** | Anzeige plus Kernfeld „wer hat schon gewählt“ |
| Figuren unterscheidbar | **da** | `zeichnen.js:318` (`spieler-1`, `spieler-2`) |
| Freischaltungen je Rechner | **halb** | siehe 2.5, `spiel.js:43` |

Vorschlag Level-up: `zustand.auswahl` wird im Koop eine Liste je Figur (`[[a, b, c], [d, e, f]]`), dazu `gewaehlt: [null, null]`. Karten werden nacheinander aus `zustand.zufall` gezogen (erst Figur 0, dann 1). Weiter geht es, wenn alle gewählt haben. Im Einzelspieler bleibt die Form wie heute – 34 Teststellen nutzen `auswahl`/`wahlSpieler`.

**Entscheidungen für die Lehrkraft:**

1. Wählt beim Level-up auch der Geist? Spezifikation: „jeder lebende Spieler“. Empfehlung: ja, alle – sonst fällt der Geist dauerhaft zurück.
2. Steht der Geist auch auf, wenn es per Treppe ins nächste Stockwerk geht? Empfehlung: ja.
3. Speichert jeder nur eigene plus neu erspielte Freischaltungen? Empfehlung: ja.

## 6. Schnitt in Tickets

#19 ist zu groß und mischt drei Risiken (Mathe, Protokoll, WebRTC). Vorschlag: zwei neue Tickets davor, #18 erweitern. Vier davon sind ganz ohne zweiten Rechner prüfbar.

| Reihenfolge | Ticket | Inhalt | hängt ab von |
|---|---|---|---|
| 1 | **neu K1: Kern rechnet überall gleich** | `laenge`, `sinus`, `kosinus`, kein `atan2`; Wächter-Test; `werkzeuge/gleichlauf.html` | – |
| 1 (parallel) | **#18 erweitern** | Prototyp mit „Wiederholen“ und „Knopf“; Test auf zwei Rechnern und mit iPad | – |
| 2 | **neu K2: Gleichschritt ohne Netz** | `js/gleichschritt.js` mit Netz-Simulation; `spielerAnzahl`; Neustart behält beide; keine Pause im Koop | K1 |
| 3 | **#19 (verkleinert)** | `js/netz.js`, Codes, Handshake, Schleife in `spiel.js`, Anzeige eigene Figur, „Warte auf Mitspieler“ | K2, #18 |
| 4 | **#21** | Prüfsummenvergleich im Spiel, Meldungen, Protokoll, `nachspielen.js`, Abbruch | #19 |
| 4 (parallel) | **#20** | Regeln aus Abschnitt 5; reine Kernarbeit | K2 |

Empfehlung: #21 vor dem ersten Spielen im Kurs, #20 danach.

### Akzeptanzkriterien

**K1**
- Wenn `js/kern.js` eine der Funktionen `Math.hypot/sin/cos/tan/atan/atan2/pow/exp/log/random` oder `Date` enthält, dann schlägt ein Test fehl.
- Wenn die Glocke einen Ring mit 8 Geschossen wirft, dann haben alle das Tempo aus dem Datensatz (auf 10⁻⁹ genau) und zeigen in 8 gleichmäßig verteilte Richtungen.
- Wenn die Glocke einen Fächer wirft, dann zeigt das mittlere Geschoss auf die Figur.
- Wenn `werkzeuge/gleichlauf.html` in Firefox geöffnet wird, dann zeigt sie denselben Code wie `node werkzeuge/gleichlauf.js`.
- Wenn die Seite auf iPad und Windows-Rechner geöffnet wird, dann steht das Ergebnis im Ticket (von Hand).

**#18 (Ergänzung)**
- Wenn der Antwortcode erst nach 60 s eingefügt wird, dann öffnet sich der Kanal trotzdem.
- Wenn ein iPad eröffnet und Firefox beitritt (und umgekehrt), dann steht im Ticket, ob es klappt.
- Wenn im Schul-WLAN gemessen wurde, dann stehen Median und Maximum des Pings im Ticket.

**K2**
- Wenn `neuesSpiel` mit `spielerAnzahl: 2` aufgerufen wird, dann gibt es zwei Figuren.
- Wenn beide Figuren am Boden sind und jemand bestätigt, dann hat der neue Run wieder zwei Figuren.
- Wenn im Spiel mit zwei Figuren jemand Esc drückt, dann bleibt die Phase „spiel“.
- Wenn zwei Teilnehmer über eine simulierte Leitung mit Verzögerung, Umordnung und Doppelten spielen, dann sind ihre Zustände nach jedem gemeinsamen Schritt gleich dem Lauf ohne Netz.
- Wenn die Eingabe des Mitspielers für den nächsten Schritt fehlt, dann läuft kein Schritt und keine lokale Eingabe wird verbraucht.
- Wenn ein Spieler genau einen Tick lang klickt, während gewartet wird, dann kommt der Wurf nach dem Warten trotzdem an.
- Wenn eine Eingabe kodiert und dekodiert wird, dann kommt dieselbe gerasterte Eingabe heraus.

**#19 (verkleinert)**
- Wenn zwei Rechner im selben Netz die Codes austauschen, dann sehen beide dasselbe Stockwerk und beide Figuren.
- Wenn ein Spieler auf seinem Rechner läuft, dann bewegt sich seine Figur auf beiden Rechnern gleich.
- Wenn ein Spieler durch eine offene Tür geht, dann wechseln beide gemeinsam in den Nachbarraum.
- Wenn die Gleichlauf-Codes beim Verbinden verschieden sind, dann startet kein Spiel und beide sehen eine Meldung.
- Wenn 0,5 s lang keine Eingabe des Mitspielers kommt, dann steht „Warte auf Mitspieler …“ im Bild.
- Wenn ich Spieler 2 bin, dann zeigen Herzen und Erfahrungsleiste meine Figur.

**#21**: die vier vorhandenen Kriterien, dazu:
- Wenn 3 s lang keine Nachricht kommt, dann steht „Mitspieler antwortet nicht“ im Bild; nach 10 s endet der Run.
- Wenn ein Run wegen Abweichung endet, dann lässt sich ein Protokoll kopieren, das in Node zum selben Zustand führt.

**#20**: die sechs vorhandenen Kriterien, dazu:
- Wenn ein Geist dabei ist und ein Gegner besiegt wird, dann steigt die Erfahrung beider Figuren.
- Wenn ein Koop-Run endet, dann speichert jeder Rechner nur seine eigenen und die neu erspielten Freischaltungen.

## 7. Risiken

| Schwere | Risiko | Gegenmaßnahme |
|---|---|---|
| **kritisch** | Schul-WLAN trennt die Geräte voneinander (Client-Isolation): keine direkte Verbindung, kein Ausweg ohne Server | **vor allem anderen prüfen** (unten). Ausweichen: Rechner am Kabel, eigener Router oder Hotspot |
| **kritisch** | Kern rechnet je Browser verschieden (Befund A, gemessen) | K1 zuerst; Wächter-Test; Gleichlauf-Code im Handshake |
| **hoch** | Antwortcode zu spät → Verbindung tot (Befund B, gemessen) | „Wiederholen“, Rückfall „Knopf“; in #18 auf zwei Rechnern bestätigen |
| **hoch** | mDNS im Schulnetz gesperrt | `about:config` → `media.peerconnection.ice.obfuscate_host_addresses = false` (in #18 lokal geprüft). Am iPad gibt es diesen Schalter nicht |
| **hoch** | iPad/Safari: gibt ohne Kamera-Freigabe evtl. keine lokalen Adressen heraus; versteht den gekürzten Code evtl. nicht; unterbricht die Seite beim Wechsel in die Chat-App | iPad eröffnet, Firefox tritt bei; voller Code als Rückfall; Split View. Nur am Gerät zu klären |
| mittel | Verschiedene Code-Stände (entpackte Datei gegen GitHub Pages) | Gleichlauf-Code im Handshake |
| mittel | 50–130 ms Eingabeverzögerung stören | `d` aus dem Ping; im LAN reicht d = 2–3 |
| mittel | Code von ca. 100–350 Zeichen muss zum Mitspieler | braucht einen Chat-Weg (z. B. Schul-Messenger). Abtippen ist unrealistisch |
| mittel | Ein Spieler wählt beim Level-up nicht → beide stehen | Anzeige „Mitspieler wählt noch“; evtl. Zeitlimit als späteres Ticket |
| niedrig | Ein-Tick-Klicks gehen beim Warten verloren | Test in K2 |
| niedrig | Firewall am Fedora-Rechner | Fedora Workstation lässt mDNS und hohe UDP-Ports standardmäßig zu; bei Schul-Images prüfen |
| niedrig | Schüler legen Datensätze mit Zahl-Schlüsseln an | überall gleiche Reihenfolge; Hinweis in der Doku |

### Vorab im Schul-WLAN prüfen (#18), in dieser Reihenfolge

1. Zwei Firefox-Rechner im Schul-WLAN, `prototypen/webrtc/pruef.html`, **Codes zügig tauschen** (Schritt 4 binnen 5 s nach Schritt 2 – am besten zwei Personen nebeneinander). Offen? Ping (Median, Maximum) notieren.
2. Klappt es nicht: auf beiden `obfuscate_host_addresses = false`, neu laden, wiederholen. Klappt es jetzt → mDNS gesperrt. Klappt es immer noch nicht → Client-Isolation: Koop im WLAN nicht möglich.
3. Dasselbe am Kabelnetz oder mit einem Hotspot als Gegenprobe.
4. Schritt 4 absichtlich erst nach 30 s: scheitert es wie in der Sonde? (bestätigt Befund B auf echten Rechnern)
5. iPad eröffnet, Firefox tritt bei – und umgekehrt. Dabei am iPad in die Chat-App wechseln und zurück.
6. Sobald K1 fertig ist: `werkzeuge/gleichlauf.html` auf Fedora, iPad und Windows öffnen, Codes vergleichen.

## Sonden (alle unter dem lokalen Arbeitsordner (nicht im Repo))

| Datei | Zweck |
|---|---|
| `sonde/sonde.js`, `sonde/sonde.html`, `sonde/node-lauf.js`, `sonde/firefox-lauf.sh` | Mathe- und Kernvergleich Node gegen Firefox |
| `sonde/e2-node.json`, `sonde/e2-firefox.json`, `sonde/e2-node-hart.json`, `sonde/e2-firefox-hart.json` | Ergebnisse für `fe482b6`, heute und gehärtet |
| `sonde/kern2-hart.js` | gehärtete Kopie des Kerns (Vorlage für K1) |
| `skizze/gleichschritt.js`, `skizze/gleichschritt.test.js`, `skizze/puffer-messung.js` | Lockstep-Skizze, Netz-Simulation, Messung zu `d` |
| `ice/sonde.html`, `ice/sonde2.html`, `ice/sonde3.html`, `ice/ergebnis.json`, `ice/ergebnis2.json`, `ice/ergebnis3.json` | Zeitfenster beim Verbindungsaufbau |

## Zusammenfassung in 10 Zeilen

1. Der Kern läuft heute zwischen Node und Firefox nach 50–100 Ticks auseinander (gemessen); Ursache sind `Math.hypot`, `Math.sin`, `Math.cos`.
2. Mit `Math.sqrt(x*x + y*y)`, eigener Sinus-Reihe und ohne `atan2` sind 10 von 10 Läufen gleich, alle Tests bestehen.
3. Safari/iPad und Windows sind nicht gemessen; eine Gleichlauf-Seite mit 8-stelligem Code klärt das ohne Netz.
4. Firefox gibt nach 5 s auf, wenn der Antwortcode nicht übernommen ist; der Prototyp-Ablauf taugt nur für Automaten.
5. Zwei Auswege sind geprüft: automatisches Wiederholen mit denselben Zugangsdaten (empfohlen) oder ein Knopf auf beiden Seiten.
6. Lockstep passt ohne Kernumbau um `tick`; pro Schritt eine Nachricht mit ganzen Zahlen, Ziel auf 1/256 Kachel gerastert.
7. Verzögerung `d = 3` Schritte als Untergrenze, aus dem Ping berechnet; bei fehlender Eingabe anhalten statt raten.
8. Eine reine Datei `js/gleichschritt.js` ist mit simuliertem Netz in `node --test` prüfbar; die Skizze läuft schon gegen den echten Kern.
9. Prüfsumme über den ganzen Zustand kostet 15 µs; alle 30 Schritte vergleichen, bei Abweichung Meldung, Ende und kopierbares Protokoll.
10. Schnitt: erst K1 (gleich rechnen) und #18 erweitern, dann K2 (Gleichschritt ohne Netz), dann #19, dann #21 und #20; größtes offenes Risiko ist das Schul-WLAN.
