# Schulschluss! zu zweit

Wählt jeweils eine der fünf Figuren. Eine Person erstellt die Lobby und teilt den Einladungslink oder den sechsstelligen Code. Die zweite tritt bei. Der Host startet die Runde. Beide brauchen dieselbe Spielversion und dieselbe Lobby-API.

## Lokal testen

Im Projektordner mit Node.js 24 oder neuer ausführen. Für die lokale Variante sind keine npm-Pakete nötig.

```sh
node online/server.mjs
```

[Lokales Spiel](http://127.0.0.1:8787/) in zwei Browserfenstern öffnen. Der Server lauscht auf dem eigenen Gerät. Die Datenbank liegt im Arbeitsspeicher und wird beim Beenden verworfen. Nach Änderungen den Server neu starten und beide Fenster neu laden.

Die Tests starten mit `node --test online/pruefung.mjs`. Sie prüfen Platzvergabe, Start, Ausstieg, Paketformat, die Begrenzung des Vorlaufs und den Abgleich beider Spielstände.

## Im Netz betreiben

GitHub Pages stellt statische Dateien bereit. Für die Lobby braucht ihr zusätzlich einen Dienst, der POST-Anfragen unter `/api/lobby` beantwortet. Die bestehende [ChatGPT Site](https://schulschluss-q2-koop.mitmeinemnamenabgespeichert.chatgpt.site/) läuft unabhängig von GitHub Pages. Für eine eigene Instanz enthält dieser Ordner einen Worker und die Datenbankdefinition.

1. Im Ordner `online/` mit `node build.mjs` die statischen Dateien in `dist/` erzeugen. Das Skript liest den gemeinsamen Spielkern aus `../js/` und die Bilder aus `../grafik/`. Eigene Kursgrafiken haben Vorrang. Die erzeugten Dateien gehören nicht in Git.
2. Für den Worker eine D1-Datenbank anlegen und `schema.sql` darauf anwenden. `wrangler.example.jsonc` als `wrangler.jsonc` kopieren. Datenbankname und ID der eigenen Instanz eintragen. Das Binding heißt `DB`.
3. Mit einer angemeldeten Wrangler-Installation aus diesem Ordner `wrangler deploy` ausführen. Worker und statische Dateien nutzen denselben Host. Bei einer Sites-Integration kann die POST-Route direkt `lobby(request, env)` aus `lobby.mjs` aufrufen.

## Was übertragen wird

Die Lobby weist jedem Platz ein eigenes zufälliges Geheimnis zu. Im Einladungslink steht nur der Code. Übertragt den Code nur an die mitspielende Person. Die Lobby merkt sich Figurenwahl, Startwert, letzte Aktivität, Verbindungsaushandlung und die letzten Eingabepakete. Nach 35 Sekunden ohne Kontakt verfällt ein Platz. Beim Verlassen einer laufenden Partie wird der Raum gelöscht. Veraltete Räume entfernt der Dienst beim nächsten Erstellen einer Lobby.

Bei „Direkt“ laufen die Eingaben über einen WebRTC-Datenkanal zwischen den Browsern, etwa im gleichen WLAN. Es werden keine Kamera- oder Mikrofondaten angefordert. Die Verbindung kann dem Gegenüber Netzwerkadressen mitteilen. Die Lobby bleibt für Lebenszeichen und als Ersatzweg aktiv. Bei „Koop“ vermittelt die Lobby die Eingaben.

Beide Browser führen denselben Spielkern mit 60 Schritten pro Sekunde aus. Jeder Schritt enthält die Eingaben in der Reihenfolge Host, Gast. Für bis zu 48 Schritte darf ein Browser vorlaufen. Bei korrigierten Eingaben berechnet er ab dem betroffenen Schritt neu. Nur die Anzeige glättet Positionswechsel. Fortschritte werden lokal aus dem bestätigten Spielstand gespeichert.

Die PNGs für die neuen Tickets sind separat unter `grafik/ki-platzhalter/` enthalten. Welche Gegenstände und Effekte bereits im Spiel auftauchen, bestimmen die Spieldaten und die Bildtabelle.
