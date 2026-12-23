# Schulschluss! zu zweit bis zu viert (Online-Koop)

Zusatz zum Offline-Spiel. Das Offline-Spiel (`index.html`, Einzeldatei für die Lernplattform) enthält diesen Teil **nicht** und läuft weiter ohne Server.
Lobby, Zurückspulen und Menü stammen aus dem Schüler-Beitrag PR #51; Absicherung, Prüfsummen und die Anbindung an die Figuren des Kerns sind ergänzt.

Wählt jeweils eine der sechs Figuren (dieselben wie im Offline-Spiel, mit ihren Startwerten aus `Kern.CHARAKTERE`; der Nerd ist gesperrt, bis „Schaffe Schule 3“ erspielt ist). Eine Person (der Host) erstellt die Lobby und teilt den Einladungslink oder den sechsstelligen Code. Bis zu drei weitere treten bei; alle sehen im Warteraum, wer mit welcher Figur da ist. Der Host kann ab zwei Personen starten, danach kommt niemand mehr dazu. Alle brauchen dieselbe Spielversion: Beim Verbinden meldet jeder seine Build-Kennung; passt sie nicht, steht bei allen eine klare Meldung („Seite neu laden“), und der Host kann nicht starten.

**Dark Mode (#113):** Startet wie der Boss Rush für alle im selben Schritt (Knopf im Bild oder `N`, Eingabe `wahl: 1`). Auf Ausgestiegene wartet niemand.

**Boss Rush (#96):** Nach einem gewonnenen Run startet ihn, wer zuerst drückt (Knopf im Bild oder `B`), für alle im selben Schritt. Auf Ausgestiegene wartet dabei niemand. Die Bestzeit steht auf jedem Rechner für sich, getrennt nach Easy Mode und Personenzahl bei Beginn; auf der Lernplattform gilt sie nur, bis die Seite neu lädt.

**Jemand steigt aus:** Die anderen spielen weiter, auch wenn der Host geht und auch, wenn nur einer übrig bleibt. Die Figur verschwindet. Neue Räume, Beute, Helfer und Angriffe der Endgegner richten sich nach den Übrigen; Gegner, die schon da sind, behalten ihre Leben. Wer weg ist (Seite zu, Absturz, Fenster länger als etwa 9 Sekunden im Hintergrund), kann in diesen Run nicht zurück. Warum das so gelöst ist: [docs/adr/0001-koop-jeder-mit-jedem.md](../docs/adr/0001-koop-jeder-mit-jedem.md).

**Freischaltungen:** Jeder meldet beim Beitreten seine freigeschalteten Gegenstände und Fähigkeiten. Im gemeinsamen Run gilt die Vereinigung (erst die Liste des Hosts, dann was bei den Gästen dazukommt, `Kern.vereinigt`); alle Rechner bilden sie aus denselben Angaben. Im Browser der Gäste wird davon nichts gespeichert, außer was im Run neu erspielt wird.

**Koop-Regeln (#90, #95, Werte in `Kern.KOOP`):** Für 1 bis 4 Figuren. Es zählt, wer noch dabei ist.

- Gegner: je Figur einmal so viele wie allein, jeder mit 1,25-fachem Leben – zusammen 2,5 / 3,75 / 5-mal so zäh bei 2 / 3 / 4 Figuren. Höchstens 24 Gegner je Raum (großer Raum: 36), der Rest geht in ihre Leben. Endgegner bleiben einer und haben 2,5 / 3,75 / 5-mal so viele Leben.
- Schatzraum: je Figur ein Podest, jede Figur darf einen Schatz nehmen. Andere Gegenstandsräume: je Figur ein Gegenstand. Der Kiosk ist zu zweit wie allein; zu dritt und zu viert hat er bis zu 1,5- und 2-mal so viele Waren (so viel je Kopf wie zu zweit), soweit sie in den Raum passen.
- Erfahrung, Münzen und Äpfel: je Figur etwa so viel wie allein.

## Lokal testen

Im Projektordner mit Node.js 24 oder neuer. Keine npm-Pakete.

```sh
node online/server.mjs        # baut online/dist/ und startet auf http://127.0.0.1:8787/
```

Die Seite in zwei Browserfenstern öffnen. Der Server lauscht nur auf dem eigenen Gerät (`HOST=0.0.0.0` öffnet ihn fürs Netz, `PORT=…` ändert den Port). Die Datenbank liegt im Arbeitsspeicher und wird beim Beenden verworfen. Nach Änderungen den Server neu starten und alle Fenster neu laden.

Die Tests laufen mit allen anderen: `node --test` (Datei `test/online.test.mjs`).

## Was im Paket steckt

`node online/build.mjs` schreibt `online/dist/` (gehört nicht in Git): ein **Ordner**, keine Einzeldatei.

- `spiel.js`: Kern, Zeichnen, Eingabe, Ton, Musik aus `../js/`, dazu `synchron.js` und `online.js` – eine Datei, damit der Browser nie alte und neue Skripte mischt.
- `grafik/`: die Platzhalterbilder, überschrieben von selbst gezeichneten Bildern des Kurses.
- `ton/`: Töne und Musik als eigene Dateien (M: Ton aus, `,` und `.`: Musik leiser/lauter).

## Im Netz betreiben

GitHub Pages liefert nur Dateien aus. Die Lobby braucht zusätzlich einen Dienst, der POST-Anfragen unter `api/lobby` beantwortet. Zwei Wege:

- **Eigener Rechner oder Schulserver:** `HOST=0.0.0.0 node online/server.mjs` hinter einem Webserver mit HTTPS. Läuft auch in einem Unterordner (alle Adressen sind relativ).
- **Cloudflare Worker:** `node online/build.mjs`, eine D1-Datenbank anlegen und `schema.sql` darauf anwenden, `wrangler.example.jsonc` als `wrangler.jsonc` kopieren (Datenbankname und ID eintragen, Binding `DB`), dann `wrangler deploy` aus diesem Ordner.

## Auf der Lernplattform (Einzeldatei, #84)

Der Koop läuft auch auf der Selbstlernseite der Lernplattform, neben dem Offline-Spiel:

```sh
node online/build.mjs --einzeldatei     # build/schulschluss-online.html (unter 5 MB), auf der Plattform: content/simulationen/sim-schulschluss-online.html
```

- **Eine Datei:** Menü, Stil und `spiel.js` inline, Bilder und Töne als `data:` in `window.EINGEBETTET` (wie `werkzeuge/einzeldatei.py`), Töne mit ffmpeg verkleinert. Musik und Zusatzpakete lädt `js/nachladen.js` bei Bedarf vom Spielserver (#114, `window.NACHLADBAR`).
- **Gleiche Build-Kennung:** `spiel.js` steht unverändert drin (Kommentare werden nicht gekürzt), darum passt die Kennung zur Fassung unter `/schulschluss/`. Eine Person auf der Plattform und eine auf `/schulschluss/` können zusammen spielen, wenn beide aus demselben Stand gebaut sind (nach jedem Update also beides erneuern: Server und Plattform-Datei).
- **Lobby-Adresse:** in der Einzeldatei absolut `https://informatik.elsa-oberhausen.de/schulschluss/api/lobby` (`window.LOBBY_ADRESSE`), im Ordner-Build relativ `api/lobby`. Für Prüfungen: `--lobby http://127.0.0.1:8787/api/lobby`.
- **Sandbox der Plattform:** iframe ohne `allow-same-origin`, also Ursprung `null`, kein localStorage, kein Formular-Absenden. Freischaltungen gelten nur, bis der Rahmen neu lädt (auch beim Verlassen einer laufenden Partie). Statt Einladungslink nur der Code.
- **CORS (`cors.mjs`):** Die Lobby beantwortet die Vorabfrage (OPTIONS) und gibt genau den Ursprung `null` frei, ohne Cookies. Nicht `*`: Die Lobby hat keine Anmeldung, CORS schützt hier nichts Geheimes; die enge Freigabe hält nur fremde Webseiten davon ab, die Lobby der Schule mitzubenutzen. `/schulschluss/` und die Plattform liegen auf demselben Server und brauchen keine Freigabe.
- **Plattform:** Die CSP dieser einen Datei erlaubt zusätzlich `connect-src https://informatik.elsa-oberhausen.de/schulschluss/` (Plattform-Repo, Issue #184). In der Offline-Datei der Seite bleibt das Netz zu; dort geht nur „Alleine spielen“.
- **Vorabfrage:** Firefox merkt sie sich 10 Minuten, solange die Anfrage kein `cache: "no-store"` trägt (damit kam jede Anfrage doppelt, als OPTIONS und POST). Das Abmelden beim Schließen geht als `sendBeacon` (text/plain) ohne Vorabfrage; nur diese eine Aktion nimmt die Lobby in dieser Form an.

## Betrieb im Kurs: Informatik-Server

Seit dem 18.12.2026 läuft das Online-Koop unter **https://informatik.elsa-oberhausen.de/schulschluss/** (Lobby und Spieldateien vom selben Server).

- Code: `/opt/schulschluss` (Klon dieses Repos), Container `schulschluss-lobby` (Image `node:24-alpine`, `--restart unless-stopped`, 256 MB), lauscht nur auf `127.0.0.1:8793`, mit `TRUST_PROXY=1` (Rate-Limit nach `X-Real-IP` von nginx).
- nginx (Seite `informatik`, Server-Block 443): `location /schulschluss/ { proxy_pass http://127.0.0.1:8793/; … }`, Zugriffsprotokoll im datensparsamen Format der Plattform.
- Aktualisieren nach einem Push (alle Spieler brauchen denselben Stand):

```sh
ssh <server> 'cd /opt/schulschluss && git pull -q && docker restart schulschluss-lobby'
```

Der Container baut `online/dist/` beim Start neu; laufende Lobbys gehen dabei verloren (sie liegen nur im Arbeitsspeicher).

## Netzcode: ein Weg

Alle Browser rechnen denselben Spielkern mit 60 Schritten pro Sekunde und tauschen nur Eingaben (vier ganze Zahlen je Schritt, `js/gleichschritt.js`).
`synchron.js` setzt die letzte Bewegung der anderen fort, bis ihre Eingaben da sind, und rechnet bei einer Abweichung ab dem betroffenen Schritt neu (Reihenfolge: Platz 1 bis 4). Jeder ist mit jedem direkt verbunden (WebRTC, ohne fremde STUN- oder TURN-Server); wo das nicht geht, laufen nur die Eingaben dieses Paars über die Lobby. Oben im Spiel steht „Direkt“, „Direkt 2 von 3“ oder „Koop“ (alles über die Lobby). Ein Browser darf höchstens 48 Schritte vorauslaufen. Nur die Anzeige glättet Positionswechsel.

Der frühere reine Gleichschritt mit fester Eingabeverzögerung ist entfernt: Er hält an, sobald eine Eingabe fehlt. Über die Lobby als Ersatzweg (ein Paket etwa alle 80 ms) wäre das nicht spielbar. Mit Vorhersage bleibt die eigene Figur sofort steuerbar, und beide Wege (direkt, Lobby) nutzen denselben Code.

**Prüfsumme (#21):** Alle 60 bestätigten Schritte vergleicht jeder die Prüfsumme des bestätigten Zustands mit denen der Mitspieler. Bei einer Abweichung endet der Run auf allen Rechnern mit der Meldung „Spiele laufen auseinander“ und dem Angebot, eine neue Lobby zu starten. Kommt von jemandem nichts mehr, nimmt ihn die Lobby nach 8 bis 15 Sekunden für alle im selben Schritt heraus. Nur wenn auch die Lobby nicht mehr hilft, endet der Run nach 30 Sekunden mit „Verbindung verloren“.

**Rechenzeit:** Bei 4 Figuren und 36 Gegnern dauert ein Bild samt Nachrechnen im Schnitt unter 2 ms, im schlimmsten Fall etwa 4 ms (direkt) und 5 ms (über die Lobby), gemessen in Node auf dem Entwicklungsrechner, ohne Zeichnen.

## Absicherung der Lobby

- Höchstens 200 offene Räume gleichzeitig; ein Raum ohne Lebenszeichen verfällt nach 35 Sekunden und wird bei der nächsten Anfrage entfernt (auch beim Abgleich, höchstens alle 10 Sekunden).
- Rate-Limit je Quelle: 30 neue Lobbys und 120 Beitritte pro Minute, 6000 Anfragen in 10 Sekunden. Die Grenzen sind großzügig, weil eine ganze Klasse hinter einer Adresse sitzen kann. Gerechnet: Beim Ersatzweg stellt jede Person höchstens 13 Anfragen je Sekunde, egal wie viele in ihrer Gruppe sind. 28 Personen (sieben Gruppen zu viert) kommen so auf rund 3600 Anfragen in 10 Sekunden, 32 auf rund 4100; Platz ist für etwa 45. Mit Direktverbindung ist es eine Anfrage alle 2 Sekunden.
- Pakete: nur ganze Zahlen in festen Grenzen. Die Verbindungsaushandlung (SDP) wird zeilenweise geprüft: nur ein Datenkanal, kein Ton, kein Bild, kein freier Text.

## Datenschutz: was übertragen und gespeichert wird

- **Keine Namen, keine Konten.** Die Lobby kennt je Raum nur: Code, bis zu vier zufällige Platz-Geheimnisse, Nummern der Figuren, Startwert, Zeit der letzten Aktivität, je Platz die Build-Kennung (acht Hexzeichen, aus dem Spielcode) und die Liste der Freischaltungen (Typ-Namen wie `zirkel`, höchstens 40), das letzte Eingabepaket je Platz, wer ausgestiegen ist und ab welchem Schritt, und – kurz beim Verbindungsaufbau – die Verbindungsaushandlung.
- **Die Verbindungsaushandlung (SDP) enthält Netzwerkadressen** des eigenen Geräts (im Schulnetz die lokale Adresse, oft als `….local`-Name verschleiert). Sie liegt nur in den ersten Sekunden im Raum und geht an die Mitspieler. Bei „Direkt“ sehen sich die Geräte gegenseitig mit ihrer Adresse.
- **Die Lobby speichert keine IP-Adressen.** Fürs Rate-Limit zählt sie Anfragen je Adresse nur im Arbeitsspeicher, höchstens eine Minute lang, nicht in der Datenbank und nicht in einer Protokolldatei.
- **Anonym mitzählen (#105):** Am Ende eines Laufs meldet die Seite (im Koop nur der Host), wo er endet, mit welchem Ergebnis, wie lange er dauerte, die Stufe, die Zahl der Personen, den Modus und allein die Nummer der Figur. Der Server speichert daraus nur Summen je Kalenderwoche in `online/daten/schwierigkeit.sqlite` (`zaehler.mjs`), keine Zeile je Lauf und weder Adresse, Namen, Lobby-Code, Seed noch Tag oder Uhrzeit. Es gibt keine Abfrage über das Netz. Jede Person kann es unter „Einstellungen“ abschalten. Auswerten: `ssh <server> 'docker exec schulschluss-lobby node werkzeuge/schwierigkeit.mjs'`. Löschen: die Datei entfernen und den Server neu starten. Im Cloudflare-Worker und in der Offline-Fassung wird nichts gezählt.
- **Cloudflare:** Läuft die Lobby als Worker, verarbeitet Cloudflare als Betreiber die Adressen aller Anfragen und kann sie in eigenen Protokollen führen. Das liegt außerhalb dieses Codes. Für den Unterricht ist der eigene Schulserver die datensparsamere Wahl.
- Räume verfallen 35 Sekunden nach dem letzten Kontakt; verlässt die letzte Person eine laufende Partie, wird der Raum sofort gelöscht. Es werden keine Kamera- oder Mikrofondaten angefordert.
- Gebt den Code nur an die Mitspielenden: Wer ihn kennt, kann einen freien Platz belegen.
- Fortschritte (Freischaltungen) bleiben im Browser des jeweiligen Geräts; nur die Typ-Namen der Freischaltungen gehen für die Dauer der Lobby an die Mitspieler und an den Server (Räume verfallen nach 35 Sekunden, siehe oben).
- **Datenbank aktualisieren (#98):** Seit den vier Plätzen gibt es die Tabellen `rooms` und `plaetze` (`schema.sql`). Der Server aus `server.mjs` legt sie bei jedem Start neu im Arbeitsspeicher an, dort ist nichts zu tun. Auf einer bestehenden D1-Datenbank einmal `DROP TABLE rooms;` ausführen und `schema.sql` neu anwenden (es gehen nur gerade offene Lobbys verloren).
