#!/usr/bin/env python3
"""Berechnet Töne, die der Generator nicht trifft (#112), und schneidet Musik im Takt zur Schleife. Braucht numpy und ffmpeg.

  python3 werkzeuge/toene_rechnen.py                       # Feueralarm, Stromausfall, Durchsage nach ton/
  python3 werkzeuge/toene_rechnen.py --schleife NAME VON BIS  # ton/musik/NAME.mp3: bestes Schleifenende zwischen VON und BIS Sekunden
"""
import subprocess
import sys
from pathlib import Path

import numpy as np

TON = Path(__file__).resolve().parent.parent / "ton"
R = 44100


def zeit(s): return np.arange(int(s * R)) / R


def rechteck(phase, obertoene=9):  # weiches Rechteck (8-Bit-Klang ohne Zirpen)
    return sum(np.sin((2 * k + 1) * phase) / (2 * k + 1) * np.cos(np.pi / 2 * k / obertoene) for k in range(obertoene))


def rand(y, an=0.004, aus=0.03):
    n, m = int(an * R), int(aus * R); y = y.copy(); y[:n] *= np.linspace(0, 1, n); y[-m:] *= np.linspace(1, 0, m); return y


def tief(y, f):  # einfacher Tiefpass über das Spektrum
    s = np.fft.rfft(y); q = np.fft.rfftfreq(len(y), 1 / R); return np.fft.irfft(s / (1 + (q / f) ** 4), len(y))


def feueralarm():  # Zweiklang-Sirene: hoch, tief, hoch, tief ... je 0,2 s
    t = zeit(1.5); f = np.where((t / 0.2).astype(int) % 2 == 0, 880.0, 660.0)
    y = rechteck(2 * np.pi * np.cumsum(f) / R, 5) * (0.75 + 0.25 * np.cos(2 * np.pi * 28 * t)); takt = (t % 0.2) / 0.2
    return rand(tief(y * np.minimum(1, np.minimum(takt / 0.03, (1 - takt) / 0.06)), 4200), aus=0.12), -15


def stromausfall():  # Netzbrummen sackt ab, dann fällt das Relais
    t = zeit(1.0); f = 240 * np.exp(-3.6 * t) + 26
    y = rechteck(2 * np.pi * np.cumsum(f) / R, 9) * np.clip(1.15 - 1.45 * t, 0, 1)
    z = np.random.default_rng(3)
    for start, laut in ((0.0, 0.9), (0.8, 1.3), (0.845, 0.7)):
        k = zeit(0.05); n = int(start * R); y[n:n + len(k)] += laut * np.exp(-k * 130) * (z.uniform(-1, 1, len(k)) * 0.6 + np.sin(2 * np.pi * 1900 * k) + np.sin(2 * np.pi * 310 * k))
    return rand(tief(y, 5200)), -16


def vertretung():  # Durchsage-Gong: drei Töne abwärts, jeder klingt nach
    y = np.zeros(int(1.5 * R))
    for start, f in ((0.0, 784.0), (0.27, 659.3), (0.54, 523.3)):
        k = zeit(1.5 - start); n = int(start * R)
        y[n:n + len(k)] += np.exp(-4.2 * k) * (np.sin(2 * np.pi * f * k) + 0.35 * np.sin(4 * np.pi * f * k) * np.exp(-6 * k) + 0.2 * np.sin(2 * np.pi * 3.99 * f * k) * np.exp(-14 * k))
    return rand(y, aus=0.1), -17


def schreibe(ziel, y, rate="128k"):
    y = np.atleast_2d(y.T).T.astype("<f4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(R), "-ac", str(y.shape[1]), "-i", "-", "-b:a", rate, str(ziel)], input=y.tobytes(), check=True)


def pegel(y, db):  # mittlere Lautstärke in dB, Spitzen höchstens 0,89
    y = y * 10 ** (db / 20) / np.sqrt(np.mean(y ** 2)); return y * min(1, 0.89 / np.abs(y).max())


def schleife(name, von, bis):
    datei = TON / "musik" / (name + ".mp3")
    roh = subprocess.run(["ffmpeg", "-v", "error", "-i", str(datei), "-f", "f32le", "-ac", "2", "-ar", str(R), "-"], capture_output=True, check=True).stdout
    y = np.frombuffer(roh, "<f4").reshape(-1, 2); B = 441
    h = np.abs(y.mean(1)[:len(y) // B * B]).reshape(-1, B).mean(1); a = np.maximum(0, np.diff(np.log(h + 1e-3)))  # Anschläge, 100 je Sekunde
    L = 400  # vier Sekunden vergleichen: der Takt nach dem Ende muss auf den Takt am Anfang passen
    def passt(e): p, q = a[:L], a[e:e + L]; n = min(len(p), len(q)); return np.corrcoef(p[:n], q[:n])[0, 1] if n > 150 else -1
    bestes = max(range(int(von * 100), int(bis * 100)), key=passt); n = bestes * B
    u = int(0.03 * R); aus = y[:n].copy(); rampe = np.linspace(0, 1, u)[:, None]
    if n + u <= len(y): aus[:u] = y[:u] * rampe + y[n:n + u] * (1 - rampe)  # der Anfang übernimmt weich vom Ende
    schreibe(datei, aus, "96k"); print("%s: Schleife %.2f s, Takt passt zu %.2f" % (name, n / R, passt(bestes)))


if __name__ == "__main__":
    if sys.argv[1:2] == ["--schleife"]: schleife(sys.argv[2], float(sys.argv[3]), float(sys.argv[4]))
    else:
        for f in (feueralarm, stromausfall, vertretung): schreibe(TON / ("ereignis_" + f.__name__ + ".mp3"), pegel(*f())); print("ereignis_" + f.__name__)
