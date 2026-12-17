"""Zählt die Token aller Claude-Code-Sitzungen dieses Projekts (Hauptsitzung und Agenten).

Aufruf im Projektordner:  python3 werkzeuge/token_zaehlen.py           -> Tabelle
                          python3 werkzeuge/token_zaehlen.py --merken  -> zusätzlich eine Zeile in token-protokoll.csv

Claude Code speichert jede Sitzung als JSONL-Datei unter ~/.claude/projects/<Projektpfad>/.
Jede Antwort des Modells enthält dort ihren Verbrauch ("usage"). Hier wird alles aufsummiert.
Achtung: Claude Code löscht alte Sitzungen nach einiger Zeit – deshalb mit --merken regelmäßig festhalten.
"""
import collections, datetime, glob, json, os, re, sys

ordner = os.path.expanduser("~/.claude/projects/" + re.sub(r"[^A-Za-z0-9]", "-", os.getcwd()) + "/")
ARTEN = ("input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens", "output_tokens")

summe = collections.defaultdict(collections.Counter)
gesehen = set()  # eine Antwort steht oft in mehreren Zeilen; nur einmal zählen
for datei in glob.glob(ordner + "**/*.jsonl", recursive=True):
    teil = "Agenten" if "/subagents/" in datei else "Hauptsitzung"
    for zeile in open(datei, errors="ignore"):
        try:
            eintrag = json.loads(zeile)
        except ValueError:
            continue
        nachricht = eintrag.get("message") or {}
        verbrauch = nachricht.get("usage")
        if eintrag.get("type") != "assistant" or not verbrauch:
            continue
        schluessel = (nachricht.get("id"), eintrag.get("requestId"))
        if schluessel in gesehen:
            continue
        gesehen.add(schluessel)
        zaehler = summe[(teil, nachricht.get("model", "?"))]
        zaehler["anfragen"] += 1
        for art in ARTEN:
            zaehler[art] += verbrauch.get(art) or 0

gesamt = collections.Counter()
print(f"{'Teil':13} {'Modell':20} {'Anfragen':>8} {'gelesen (neu)':>14} {'gelesen (Cache)':>16} {'geschrieben':>12}")
for (teil, modell), z in sorted(summe.items()):
    if not z["anfragen"] or modell.startswith("<"):
        continue
    neu = z["input_tokens"] + z["cache_creation_input_tokens"]
    print(f"{teil:13} {modell:20} {z['anfragen']:8} {neu:14,} {z['cache_read_input_tokens']:16,} {z['output_tokens']:12,}")
    gesamt.update(z)
neu = gesamt["input_tokens"] + gesamt["cache_creation_input_tokens"]
alles = neu + gesamt["cache_read_input_tokens"] + gesamt["output_tokens"]
print(f"{'GESAMT':34} {gesamt['anfragen']:8} {neu:14,} {gesamt['cache_read_input_tokens']:16,} {gesamt['output_tokens']:12,}")
print(f"Alles zusammen: {alles:,} Token")

if "--merken" in sys.argv:
    protokoll = os.path.join(os.path.dirname(os.path.abspath(__file__)), "token-protokoll.csv")
    neu_anlegen = not os.path.exists(protokoll)
    with open(protokoll, "a") as f:
        if neu_anlegen:
            f.write("datum,anfragen,gelesen_neu,gelesen_cache,geschrieben,alles\n")
        f.write(f"{datetime.date.today()},{gesamt['anfragen']},{neu},{gesamt['cache_read_input_tokens']},{gesamt['output_tokens']},{alles}\n")
    print("Festgehalten in", protokoll)
