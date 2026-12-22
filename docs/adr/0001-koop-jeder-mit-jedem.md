# Koop zu viert: jeder Rechner spricht mit jedem, die Lobby entscheidet über Ausstiege

Stand: Issue #98. Gilt für `online/` und die Eingabe `{ ausgestiegen: true }` im Kern.

## Entscheidung

1. **Jeder mit jedem.** Bei n Personen baut jeder Rechner n − 1 direkte Verbindungen auf (höchstens drei). Der niedrigere Platz bietet an, der höhere antwortet.
2. **Ersatzweg je Paar über die Lobby.** Kommt eine Verbindung nicht zustande, laufen nur die Eingaben dieses Paars über die Lobby. Jede Person stellt dabei *eine* Anfrage je Runde: Sie legt ihr Paket für alle ab und bekommt die Pakete aller anderen.
3. **Die Lobby legt fest, wer weg ist und ab welchem Schritt.** Alle, die noch da sind, nehmen ab sofort keine Eingaben dieser Person mehr an und melden, wie viele Schritte sie von ihr haben. Es gilt die kleinste Zahl.

## Warum nicht über den Host (Stern)?

- Fällt der Host aus, wäre das Spiel für alle zu Ende. So spielen die anderen weiter.
- Der Umweg über den Host verdoppelt die Verzögerung zwischen zwei Gästen; dann muss öfter nachgerechnet werden.
- Der Preis ist klein: 12 statt 6 Paketströme bei vier Personen, je wenige kB/s, im Schulnetz unkritisch.

## Warum entscheidet die Lobby, und warum die kleinste Zahl?

Eine Person verschwindet nicht für alle im selben Moment: Rechner A hat vielleicht noch 130 ihrer Schritte bekommen, Rechner C nur 127. Rechnen beide verschieden weiter, laufen die Spiele auseinander.

- Ein Abgleich untereinander müsste auch dann stimmen, wenn währenddessen noch jemand ausfällt. Die Lobby bearbeitet Anfragen der Reihe nach; was dort einmal steht, gilt.
- Bei der *größten* Zahl müsste jemand fehlende Schritte nachliefern – und könnte dabei selbst ausfallen. Die *kleinste* Zahl hat jeder schon.
- Wer weiter war, geht zurück. Das sind höchstens 48 Schritte: Niemand hat mehr Schritte bestätigt, als der Langsamste vorausgelaufen sein darf (`VORLAUF`). `synchron.js` behält die letzten 64.

## Wann gilt jemand als weg?

- Er klickt auf „Verlassen“ oder schließt die Seite: sofort (kommt die Abmeldung beim Schließen nicht mehr an, greift die übernächste Regel nach etwa 9 s).
- Die Lobby hört 15 s nichts von ihm (Absturz, Netz weg). Beurteilen darf das nur, wer selbst durchgehend da war: Nach einer Störung der Lobby fällt so nicht die ganze Gruppe heraus.
- Er meldet sich, spielt aber nicht (Fenster im Hintergrund): Nach 8 s Warten beschweren sich die anderen; die Lobby prüft selbst, dass seine Eingaben stillstehen.

Wer weg ist, kann nicht zurückkommen.

## Folgen

- Fällt die *Lobby* mitten im Spiel aus und stehen alle direkten Verbindungen, läuft das Spiel weiter. Steigt dann noch jemand aus, endet es mit einer Meldung: Es gibt niemanden, der den Schritt festlegt.
- Ohne STUN/TURN bleibt es dabei: Direkt geht es nur im selben Netz, sonst über die Lobby.
- Das Rate-Limit hängt an der Zahl der Personen, nicht an der Zahl der Verbindungen: höchstens etwa 13 Anfragen je Sekunde und Person. Eine Klasse mit 32 Personen, die *nur* über die Lobby spielt, kommt auf rund 4100 Anfragen in 10 s; die Grenze liegt bei 6000 je Adresse.
