#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["numpy", "scipy", "soundfile"]
# ///
"""Write the score of the film: score.wav, stereo, 48 kHz. Every sound is made here from sines and noise.

The score is in D major at 120 beats per minute, so a beat is 0.5 seconds and a bar is 2 seconds. Each
section starts at a moment of the narration, which this script reads from timing.json. align.py puts those
moments on the beat. `mix.music` in film.json puts the score under the voice.

Usage: score.py [--stems]"""
import json
import re
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.ndimage import uniform_filter1d
from scipy.signal import butter, fftconvolve, sosfilt, sosfiltfilt

ROOT = Path(__file__).parent
RATE, BEAT, BAR = 48000, 0.5, 2.0
rng = np.random.default_rng(1903)
timing = json.loads((ROOT / "timing.json").read_text())

# ── The moments of the film ─────────────────────────────────────────────────

plain = lambda word: re.sub(r"[^\w]", "", word).lower()
starts, now = {}, timing["lead"]
beats = {}
for scene in timing["scenes"]:
    starts[scene["id"]] = now
    for index, beat in enumerate(scene["beats"]):
        beats[scene["id"], index] = (now, beat)
        now += beat["duration"] + beat["hold"]
    now += timing["gap"]
TOTAL = now + timing["tail"]


def at(scene, beat, word=None, nth=0, edge="start"):
    start, take = beats[scene, beat]
    if word is None:
        return start + (take["duration"] if edge == "end" else 0)
    found = [w for w in take["words"] if plain(w["text"]) == plain(word)]
    return start + found[nth][edge]


snap = lambda t: round(t / BEAT) * BEAT

# Where the voice speaks. A player leaves the middle of the keyboard to the singer, and answers in the gaps: the
# parts below ask `talking` before they play, so the mix does not have to push them down.
SPEECH = sorted((start + w["start"], start + w["end"]) for start, take in beats.values() for w in take["words"])
PHRASES = []
for a, b in SPEECH:
    if PHRASES and a - PHRASES[-1][1] < 0.45: PHRASES[-1][1] = max(b, PHRASES[-1][1])
    else: PHRASES.append([a, b])


def talking(t, dur=0.0):
    """How much of a note is under the voice, from 0 to 1."""
    dur = max(dur, 0.05)
    return min(1.0, sum(max(0.0, min(t + dur, b + 0.1) - max(t, a - 0.1)) for a, b in PHRASES) / dur)

# ── Tracks ──────────────────────────────────────────────────────────────────

N = int(TOTAL * RATE) + RATE
TRACKS = {name: np.zeros((N, 2), dtype=np.float32) for name in ("pad", "pluck", "bass", "drum", "lead", "keys", "fx", "strings")}
SEND = np.zeros((N, 2), dtype=np.float32)   # What goes to the hall.
ECHO = np.zeros((N, 2), dtype=np.float32)   # What goes to the echo.
KICKS = []


def put(track, t, mono, gain=1.0, pan=0.0, hall=0.0, echo=0.0):
    """Add a sound at a time. `pan` is from -1 to 1."""
    a = int(round(t * RATE))
    if a < 0: mono, a = mono[-a:], 0
    length = min(len(mono), N - a)
    if length <= 0: return
    angle = (pan + 1) * np.pi / 4
    stereo = np.stack([mono[:length] * np.cos(angle), mono[:length] * np.sin(angle)], axis=1).astype(np.float32) * gain * 1.414
    TRACKS[track][a:a + length] += stereo
    if hall: SEND[a:a + length] += stereo * hall
    if echo: ECHO[a:a + length] += stereo * echo


STEP = {"C": 0, "C#": 1, "D": 2, "E": 4, "F#": 6, "G": 7, "G#": 8, "A": 9, "B": 11, "F": 5, "A#": 10, "D#": 3}
def hz(note):
    name, octave = re.match(r"([A-G]#?)(-?\d)", note).groups()
    return 440.0 * 2 ** ((STEP[name] + 12 * (int(octave) + 1) - 69) / 12)


CHORDS = {
    "D": ("D2", ["D3", "A3", "D4", "F#4", "A4"]), "A": ("A1", ["E3", "A3", "C#4", "E4", "A4"]), "Bm": ("B1", ["F#3", "B3", "D4", "F#4", "B4"]),
    "G": ("G1", ["D3", "G3", "B3", "D4", "G4"]), "Em": ("E2", ["E3", "B3", "E4", "G4", "B4"]), "F#m": ("F#1", ["F#3", "A3", "C#4", "F#4", "A4"]),
    "Dadd9": ("D2", ["D3", "A3", "E4", "F#4", "A4"]), "Gmaj7": ("G1", ["D3", "G3", "B3", "F#4", "A4"]), "Asus": ("A1", ["E3", "A3", "D4", "E4", "A4"]), "Bm7": ("B1", ["F#3", "A3", "D4", "F#4", "B4"]),
}
ANTHEM = ["D", "A", "Bm", "G"]

# ── Instruments ─────────────────────────────────────────────────────────────

def fade(x, a, r):
    n = len(x); a, r = int(a * RATE), int(r * RATE)
    if a: x[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if r: x[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return x


def pad(chord, t, dur, gain, cut=1400.0, attack=0.5, release=0.9, octave=0):
    """A warm chord: each note is a few detuned saws, made of sines, so that nothing aliases."""
    dur += release
    n = int(dur * RATE); s = np.arange(n) / RATE
    for k, note in enumerate(CHORDS[chord][1]):
        f = hz(note) * 2 ** octave
        for side, cents in ((-0.75, -6.5), (0.75, 6.5), (0.0, 0.8)):
            g = f * 2 ** (cents / 1200); wave = np.zeros(n)
            for h in range(1, 18):
                if g * h > 9000: break
                amp = h ** -1.05 / (1 + (g * h / cut) ** 3)
                if amp < 0.004: continue
                wave += amp * np.sin(2 * np.pi * g * h * s + rng.uniform(0, 6.28) + 0.0)
            wave *= 1 + 0.12 * np.sin(2 * np.pi * (0.11 + 0.03 * k) * s + k)
            put("pad", t, fade(wave, attack, release), gain * 0.05, side, hall=0.5)


PLUCKS = {}
def pluck(note, t, gain, bright=1.0, pan=0.0, long=0.55, hall=0.28, echo=0.32):
    key = (note, round(bright, 1), long)
    if key not in PLUCKS:
        f = hz(note); n = int(RATE * long * 2.4); s = np.arange(n) / RATE; wave = np.zeros(n)
        for h in range(1, 14):
            if f * h > 10000: break
            wave += h ** (-1.25 + 0.25 * bright) * np.exp(-s * (2.2 / long + h * 2.6 / long / (0.6 + bright))) * np.sin(2 * np.pi * f * h * (1 + 0.00012 * h * h) * s)
        wave[:96] *= np.linspace(0, 1, 96)
        PLUCKS[key] = fade(wave, 0.0, 0.05)
    put("pluck", t + late(), PLUCKS[key], gain * 0.16 * soft(), pan, hall, echo)


KEYS = {}
def key(note, t, gain, pan=0.0, hall=0.5):
    """A soft piano: stretched partials, a little wood at the start, a long decay."""
    if note not in KEYS:
        f = hz(note); n = int(RATE * 4.2); s = np.arange(n) / RATE; wave = np.zeros(n)
        for h in range(1, 11):
            g = f * h * np.sqrt(1 + 0.0004 * h * h)
            if g > 7000: break
            wave += h ** -1.55 * (0.7 * np.exp(-s * (1.5 + 0.75 * h)) + 0.3 * np.exp(-s * (0.45 + 0.22 * h))) * np.sin(2 * np.pi * g * s + h)
        thump = sosfilt(butter(2, 500, "low", fs=RATE, output="sos"), rng.normal(size=int(0.05 * RATE))) * np.exp(-np.arange(int(0.05 * RATE)) / RATE * 90)
        wave[:len(thump)] += thump * 0.25
        wave[:160] *= np.linspace(0, 1, 160)
        KEYS[note] = fade(wave, 0, 0.3)
    put("keys", t + late() * 2, KEYS[note], gain * 0.3 * soft(), pan, hall, 0.12)


def bass(note, t, dur, gain, drive=1.6):
    f = hz(note); n = int((dur + 0.06) * RATE); s = np.arange(n) / RATE
    wave = np.sin(2 * np.pi * f * s) + 0.35 * np.sin(4 * np.pi * f * s) + 0.14 * np.sin(6 * np.pi * f * s)
    wave = np.tanh(wave * drive) / drive * np.exp(-s * 0.5)
    put("bass", t, fade(wave, 0.008, 0.06), gain * 0.42)


def lead(note, t, dur, gain, pan=0.0):
    """A bright line that answers the voice. Under the voice, a cello takes the note, an octave lower."""
    busy = talking(t, dur)
    if busy > 0.35:
        cello(note[:-1] + str(int(note[-1]) - 1), t, dur, gain * 0.75)
        return
    f = hz(note); n = int((dur + 0.3) * RATE); s = np.arange(n) / RATE
    for cents, side, g in ((-7, -0.55, 0.7), (6, 0.55, 0.7), (0, 0.0, 1.0)):
        vib = 1 + 0.0035 * np.sin(2 * np.pi * 5.2 * s + cents) * np.clip((s - 0.2) / 0.3, 0, 1)
        phase = 2 * np.pi * f * 2 ** (cents / 1200) * np.cumsum(vib) / RATE
        bright = np.clip(0.55 + 0.45 * np.exp(-s * 3), 0, 1)
        wave = sum(h ** -1.35 * (bright if h > 3 else 1) * np.sin(h * phase + h * cents) for h in range(1, 10) if f * h < 11000)
        put("lead", t, fade(wave, 0.02, 0.3), gain * 0.085 * g, pan + side, hall=0.5, echo=0.4)


def cello(note, t, dur, gain, pan=-0.12):
    """A bowed string: a slow start, a low filter, and a vibrato that comes late."""
    f = hz(note); n = int((dur + 0.5) * RATE); s = np.arange(n) / RATE
    vib = 1 + 0.004 * np.sin(2 * np.pi * 4.9 * s) * np.clip((s - 0.35) / 0.5, 0, 1)
    phase = 2 * np.pi * f * np.cumsum(vib) / RATE
    wave = sum(h ** -1.15 / (1 + (f * h / 1300) ** 2.4) * np.sin(h * phase + h * 1.7) for h in range(1, 14) if f * h < 6000)
    wave += 0.02 * noise_band(n, 1500, 4000) * np.clip(s / 0.1, 0, 1) * np.exp(-s * 2)
    for side, d in ((-0.35, 0), (0.35, 520)): put("strings", t, fade(np.roll(wave, d), 0.13, 0.5), gain * 0.16, pan + side, hall=0.5)


def choir(chord, t, dur, gain):
    """Many voices on "ah": saws through the resonances of a mouth."""
    n = int((dur + 1.2) * RATE); s = np.arange(n) / RATE; raw = [np.zeros(n), np.zeros(n)]
    for k, note in enumerate(CHORDS[chord][1]):
        for v in range(3):
            f = hz(note) * 2 ** (rng.uniform(-9, 9) / 1200) * (2 if k < 2 else 1)
            vib = 1 + 0.005 * np.sin(2 * np.pi * rng.uniform(4.4, 5.6) * s + rng.uniform(0, 6))
            phase = 2 * np.pi * f * np.cumsum(vib) / RATE
            raw[v % 2] += sum(h ** -1.0 * np.sin(h * phase + rng.uniform(0, 6)) for h in range(1, 16) if f * h < 8000)
    for side, x in zip((-0.6, 0.6), raw):
        ah = sum(g * sosfilt(butter(2, [c / 1.18, c * 1.18], "band", fs=RATE, output="sos"), x) for c, g in ((760, 1.0), (1180, 0.6), (2650, 0.25), (3400, 0.12)))
        put("pad", t, fade(ah, 0.35, 1.2), gain * 0.07, side, hall=0.9)


def stab(chord, t, gain, dur=0.16, cut=2400):
    gain *= 1 - 0.45 * talking(t, dur)
    n = int((dur + 0.12) * RATE); s = np.arange(n) / RATE
    for k, note in enumerate(CHORDS[chord][1][:4]):
        f = hz(note); wave = np.zeros(n)
        for h in range(1, 12):
            if f * h > 8000: break
            wave += h ** -1.0 / (1 + (f * h / cut) ** 2) * np.sin(2 * np.pi * f * h * s + h * k)
        put("strings", t, fade(wave * np.exp(-s * 7), 0.006, 0.1), gain * 0.11, -0.5 + k * 0.33, hall=0.4)


def noise_band(n, low, high):
    x = rng.normal(size=n)
    return sosfilt(butter(2, [low, min(high, 22000)], "band", fs=RATE, output="sos"), x)


_s = np.arange(int(0.5 * RATE)) / RATE
KICK = np.tanh(2.0 * np.sin(2 * np.pi * np.cumsum(44 + 150 * np.exp(-_s * 42)) / RATE) * np.exp(-_s * 7.2)) * 0.8 + 0.16 * noise_band(len(_s), 2500, 9000) * np.exp(-_s * 330) + 0.12 * np.sin(2 * np.pi * 180 * _s) * np.exp(-_s * 60)
_s = np.arange(int(0.5 * RATE)) / RATE
CLAP = noise_band(len(_s), 1100, 8500) * (0.8 * np.exp(-_s * 15) + sum(0.7 * np.exp(-np.abs(_s - d) * 340) for d in (0.0, 0.011, 0.023))) + 0.8 * (np.sin(2 * np.pi * 196 * _s) + 0.6 * np.sin(2 * np.pi * 331 * _s)) * np.exp(-_s * 27)
_s = np.arange(int(0.08 * RATE)) / RATE
HAT = noise_band(len(_s), 8200, 17000) * np.exp(-_s * 70)
_s = np.arange(int(0.34 * RATE)) / RATE
OPEN = noise_band(len(_s), 7000, 16000) * np.exp(-_s * 12)
_s = np.arange(int(0.11 * RATE)) / RATE
SHAKE = noise_band(len(_s), 5200, 12500) * np.sin(np.pi * np.clip(_s / 0.1, 0, 1)) ** 2
_s = np.arange(int(1.4 * RATE)) / RATE
TOM = np.tanh(1.3 * np.sin(2 * np.pi * np.cumsum(54 + 60 * np.exp(-_s * 20)) / RATE) * np.exp(-_s * 3.6)) + 0.22 * noise_band(len(_s), 160, 2200) * np.exp(-_s * 30)
_s = np.arange(int(0.05 * RATE)) / RATE
TICK = np.sin(2 * np.pi * 2350 * _s) * np.exp(-_s * 190) + 0.5 * noise_band(len(_s), 3000, 9000) * np.exp(-_s * 330)

late = lambda: rng.normal(0, 0.0028)          # A player is never on the grid to the sample.
soft = lambda: rng.uniform(0.86, 1.06)
def kick(t, g=1.0): KICKS.append((t, g)); put("drum", t, KICK, 0.52 * g)
def clap(t, g=1.0): put("drum", t + late(), CLAP, 0.15 * g * soft(), hall=0.4)
def hat(t, g=1.0, pan=0.25): put("drum", t + late(), HAT, 0.12 * g * soft(), pan)
def ohat(t, g=1.0): put("drum", t + late(), OPEN, 0.085 * g, -0.2)
def shake(t, g=1.0): put("drum", t - 0.04 + late(), SHAKE, 0.075 * g * soft(), -0.4)
def tom(t, g=1.0, pan=0.0): put("drum", t + late() * 0.5, TOM, 0.46 * g, pan, hall=0.55)
def tick(t, g=1.0, pan=0.0): put("fx", t, TICK, 0.1 * g, pan, hall=0.35)


def impact(t, g=1.0):
    """A blow: a low drop, a burst, and the hall that answers it."""
    n = int(3.2 * RATE); s = np.arange(n) / RATE
    low = np.tanh(1.8 * np.sin(2 * np.pi * np.cumsum(30 + 46 * np.exp(-s * 3.2)) / RATE)) * np.exp(-s * 1.25)
    burst = noise_band(n, 120, 2600) * np.exp(-s * 6.5) + 0.5 * noise_band(n, 2000, 9000) * np.exp(-s * 10)
    put("fx", t, low, 0.5 * g)
    put("fx", t, burst, 0.2 * g, -0.3, hall=0.9)
    put("fx", t, np.roll(burst, 400), 0.2 * g, 0.3, hall=0.9)
    cymbal = noise_band(n, 4500, 15000) * np.exp(-s * 1.7)
    put("fx", t, cymbal, 0.055 * g, 0.4, hall=0.5)
    put("fx", t, np.roll(cymbal, 900), 0.055 * g, -0.4, hall=0.5)


def riser(t, dur, g=1.0):
    """Air that rises to the moment `t`, and stops there: bands of noise that hand over to each other."""
    n = int(dur * RATE); u = np.linspace(0, 1, n)
    for side in (-0.5, 0.5):
        out = np.zeros(n)
        for k in range(10):
            c = 260 * 1.52 ** k
            out += noise_band(n, c * 0.75, c * 1.35) * np.exp(-((u - (k + 0.6) / 10) / 0.16) ** 2)
        out[-int(0.012 * RATE):] *= np.linspace(1, 0, int(0.012 * RATE))
        put("fx", t - dur, out * u ** 1.8, 0.2 * g, side, hall=0.35)
    tone = sum(np.sin(2 * np.pi * np.cumsum(hz(note) * 2 ** (u * 1.0)) / RATE) for note in ("A3", "D4", "A4")) * u ** 3
    tone[-int(0.012 * RATE):] *= np.linspace(1, 0, int(0.012 * RATE))
    put("fx", t - dur, tone, 0.018 * g, 0, hall=0.6)


def reverse(t, dur, g=1.0):
    n = int(dur * RATE); s = np.arange(n) / RATE
    put("fx", t - dur, (noise_band(n, 2500, 12000) * np.exp(-s * 2.6))[::-1], 0.12 * g, 0, hall=0.3)


def bell(note, t, g=1.0, pan=0.0):
    n = int(3 * RATE); s = np.arange(n) / RATE; f = hz(note)
    wave = sum(a * np.sin(2 * np.pi * f * r * s) * np.exp(-s * d) for r, a, d in ((1, 1, 1.3), (2.0, 0.5, 1.9), (2.76, 0.26, 3.2), (5.4, 0.12, 5.5)))
    wave[:120] *= np.linspace(0, 1, 120)
    put("fx", t, wave, 0.1 * g, pan, hall=0.7, echo=0.2)


def ring(t, dur, g=1.0):
    """The bell of an old phone: two gongs, and a hammer that goes between them twenty times in one second."""
    n = int((dur + 0.9) * RATE); s = np.arange(n) / RATE; out = np.zeros(n)
    for k, strike in enumerate(np.arange(0, dur, 1 / 22)):
        a = int(strike * RATE); q = s[:n - a]; f = 1180 if k % 2 else 1410
        out[a:] += sum(m * np.sin(2 * np.pi * f * r * q + k) * np.exp(-q * d) for r, m, d in ((1, 1, 9), (2.41, 0.5, 14), (3.9, 0.22, 22)))
    put("fx", t, out / np.abs(out).max(), 0.22 * g, 0.05, hall=0.5)


def ringing(t, dur, g):  # A low drone that holds a dark place.
    n = int(dur * RATE); s = np.arange(n) / RATE
    for f, side in ((hz("B1"), -0.4), (hz("B1") * 1.004, 0.4), (hz("F#2"), 0.0)):
        wave = sum(h ** -1.4 * np.sin(2 * np.pi * f * h * s + h) for h in range(1, 6)) * (1 + 0.25 * np.sin(2 * np.pi * 0.17 * s + f))
        put("pad", t, fade(wave, 1.2, 1.4), g * 0.09, side, hall=0.4)


# ── Parts ───────────────────────────────────────────────────────────────────

def chords_of(t0, t1, names, length=BAR):
    out, t, k = [], t0, 0
    while t < t1 - 0.05:
        out.append((t, min(length, t1 - t), names[k % len(names)])); t += length; k += 1
    return out


def pads(t0, t1, names, gain, **how):
    for t, d, name in chords_of(t0, t1, names): pad(name, t, d, gain, **how)


def arps(t0, t1, names, gain, bright=1.0, rate=0.25, pattern=(0, 2, 1, 3, 2, 4, 3, 2), octave=1, grow=0.0, echo=0.32):
    for t, d, name in chords_of(t0, t1, names):
        notes = CHORDS[name][1]
        for k in range(int(round(d / rate))):
            q = t + k * rate; note = notes[pattern[k % len(pattern)] % 5]; note = note[:-1] + str(int(note[-1]) + octave)
            lift = 1 + grow * (q - t0) / max(0.1, t1 - t0)
            quiet = 1 - talking(q, 0.2)
            pluck(note, q, gain * lift * (1.0 if k % 4 == 0 else 0.72) * (0.72 + 0.28 * quiet), bright * (0.7 + 0.3 * quiet), pan=0.55 * np.sin(k * 1.3), echo=echo)


def basses(t0, t1, names, gain, rate=0.5, pattern=None):
    for t, d, name in chords_of(t0, t1, names):
        steps = int(round(d / rate))
        for k in range(steps):
            if pattern and not pattern[k % len(pattern)]: continue
            bass(CHORDS[name][0], t + k * rate, rate * 0.9, gain)


def beat_full(t0, t1, g=1.0, hats=True, half=False):
    n = int(round((t1 - t0) / BEAT))
    for k in range(n):
        t = t0 + k * BEAT
        if half:
            if k % 4 == 0: kick(t, g)
            if k % 4 == 2: clap(t, g)
        else:
            kick(t, g)
            if k % 2 == 1: clap(t, g)
        if hats:
            hat(t + 0.25, 0.9 * g); hat(t + 0.125, 0.4 * g, -0.3); hat(t + 0.375, 0.5 * g, -0.3)
            for q in (0, 0.125, 0.25, 0.375): shake(t + q, g * (1.0 if q == 0.25 else 0.6))
            if k % 8 == 7: ohat(t + 0.25, g)


def toms(t0, t1, g=1.0, pattern=(1, 0, 0, 0.6, 0, 0, 0.8, 0)):
    n = int(round((t1 - t0) / 0.25))
    for k in range(n):
        v = pattern[k % len(pattern)]
        if v: tom(t0 + k * 0.25, v * g, 0.4 * np.sin(k))


def fill(t, g=1.0):
    """Toms in the last beat before a moment."""
    for k, q in enumerate((0.5, 0.375, 0.25, 0.125)): tom(t - q, (0.5 + 0.15 * k) * g, -0.5 + 0.33 * k)


MELODY = [  # (bar, beat, beats, note) over D A Bm G D A G A
    (0, 0, 1.5, "F#5"), (0, 1.5, 0.5, "A5"), (0, 2, 1, "B5"), (0, 3, 1, "A5"), (1, 0, 1.5, "E5"), (1, 1.5, 0.5, "F#5"), (1, 2, 2, "E5"),
    (2, 0, 1.5, "D5"), (2, 1.5, 0.5, "F#5"), (2, 2, 1, "B5"), (2, 3, 1, "A5"), (3, 0, 1, "G5"), (3, 1, 1, "F#5"), (3, 2, 1, "D5"), (3, 3, 1, "E5"),
    (4, 0, 1.5, "F#5"), (4, 1.5, 0.5, "A5"), (4, 2, 1, "D6"), (4, 3, 1, "C#6"), (5, 0, 1.5, "A5"), (5, 1.5, 0.5, "B5"), (5, 2, 2, "A5"),
    (6, 0, 1.5, "B5"), (6, 1.5, 0.5, "A5"), (6, 2, 1, "G5"), (6, 3, 1, "B5"), (7, 0, 2, "A5"), (7, 2, 1, "F#5"), (7, 3, 1, "E5"),
]
TUNE = ["D", "A", "Bm", "G", "D", "A", "G", "A"]


def melody(t0, t1, gain, octave=0, voice=lead):
    for bar, b, d, note in MELODY * 1:
        t = t0 + bar * BAR + b * BEAT
        if t < t1 - 0.2: voice(note[:-1] + str(int(note[-1]) + octave), t, min(d * BEAT, t1 - t), gain) if voice is lead else voice(note[:-1] + str(int(note[-1]) + octave), t, gain)


def anthem(t0, t1, g=1.0, names=TUNE, tune=True, drums=True):
    pads(t0, t1, names, 1.0 * g, cut=2600, attack=0.05, release=0.5)
    arps(t0, t1, names, 0.8 * g, bright=1.5, rate=0.125, pattern=(0, 2, 4, 2, 3, 2, 4, 1), octave=1)
    basses(t0, t1, names, 1.0 * g, rate=0.25)
    if drums: beat_full(t0, t1, g)
    if tune: melody(t0, t1, 0.95 * g)
    for t, d, name in chords_of(t0, t1, names):
        choir(name, t, d, 0.5 * g)
        cello(CHORDS[name][0][:-1] + str(int(CHORDS[name][0][-1]) + 1), t, d, 0.9 * g)
    for t, _, name in chords_of(t0, t1, names): stab(name, t, 0.9 * g, 0.5); stab(name, t + 0.75, 0.6 * g, 0.2); stab(name, t + 1.5, 0.5 * g, 0.2)


# ── The film ────────────────────────────────────────────────────────────────

# 1. One phone call.
high, who, sky = at("call", 3, "High"), at("call", 1, "Who"), at("call", 2)
high = snap(high)
ringing(0.0, who + 1.2, 1.0)
for k in range(int(who / 1.0)): tom(0.8 + k * 1.0, 0.26 + 0.016 * k) if k % 2 == 0 else tom(0.8 + k - 0.72, 0.16)
for word, g in (("lawyer", 0.5), ("money", 0.6), ("charge", 0.7)): stab("Bm", snap(at("call", 0, word)), 0.8 * g, 0.5, 900)
tick_at = snap(at("call", 1, "One", 1))
for k in range(16):
    t = tick_at + k * 0.5
    if t < sky + 0.2: tick(t, 0.5 + 0.05 * k, 0.3 * (-1) ** k)
bell("B5", at("call", 1, "phone"), 0.5); bell("F#5", tick_at, 0.8)
reverse(who + 1.6, 1.6, 0.7)
t0 = snap(sky)
pads(t0, high, ["Gmaj7", "Bm7", "Dadd9", "Asus"], 0.42, cut=900, attack=1.0)
arps(t0 + 1, high - 1, ["Gmaj7", "Bm7", "Dadd9", "Asus"], 0.34, bright=0.7, rate=0.5, pattern=(0, 2, 4, 3), octave=1, grow=0.8)
for word in ("smartest", "richest"): bell("D5", at("call", 2, word), 0.35)
bell("F#5", at("call", 2, "picked"), 0.5); bell("A5", at("call", 2, "way"), 0.8)
riser(high, 1.6, 0.55)
impact(high, 0.35); impact(at("call", 3, "agency", 0, "end"), 0.8)
end1 = snap(starts["current"] - 0.5)
pads(high, end1, ["D", "G", "Bm", "A"], 0.95, cut=2400, attack=0.04)
arps(high + 0.5, end1, ["D", "G", "Bm", "A"], 0.5, bright=1.2, rate=0.25)
melody(high, high + 4, 0.55)
basses(high, end1, ["D", "G", "Bm", "A"], 0.7, rate=1.0)
toms(high + 2, end1, 0.4)

# 2. The current.
c0, turn, glass, tap, l0 = snap(starts["current"]), snap(at("current", 1, "nothing")), snap(at("current", 2)), snap(at("current", 2, "tap")), snap(starts["lift"])
W = ["Bm7", "G", "D", "Asus"]
pads(c0, turn, W, 0.5, cut=1000, attack=0.8)
arps(c0, turn, W, 0.5, bright=0.6, rate=0.25, pattern=(0, 1, 2, 3, 4, 3, 2, 1), octave=0, grow=0.4)
basses(c0, turn, W, 0.42, rate=2.0)
riser(turn, 1.0, 0.45)
impact(turn, 0.55)
beat_full(turn, glass, 0.75, half=True)
arps(turn, glass, ["D", "A"], 0.65, bright=1.2, rate=0.125, octave=1); basses(turn, glass, ["D", "A"], 0.9, rate=0.5); pads(turn, glass, ["D", "A"], 0.7, cut=2000, attack=0.05)
pads(glass, tap, ["G", "Bm7", "G", "A"], 0.5, cut=1100); arps(glass, tap, ["G", "Bm7", "G", "A"], 0.38, bright=0.8, rate=0.5, pattern=(0, 2, 4, 2), octave=1)
for word, note in (("full", "B4"), ("empty", "F#4")): bell(note, at("current", 2, word), 0.5)
riser(tap, 2.0, 0.9); fill(tap, 0.8)
impact(tap, 1.0)
anthem(tap, l0, 0.85, ["D", "A"], tune=False)
melody(tap, l0, 0.6)

# 3. Three blades: one layer for each.
clear, bias, nerve, lose, allthree, fly, w0 = (snap(at("lift", 1)), snap(at("lift", 2, "bias")), snap(at("lift", 3, "nerve")), snap(at("lift", 4, "Lose")), snap(at("lift", 5)), snap(at("lift", 5, "fly")), snap(starts["wall"]))
V = ["Bm7", "G", "D", "A"]
pads(l0, lose, V, 0.42, cut=1200, attack=0.4)
arps(l0 + 2, clear, V, 0.28, bright=0.7, rate=0.5, octave=1)
arps(clear, lose, V, 0.5, bright=1.0, rate=0.25, octave=1, grow=0.3); bell("F#5", clear, 0.5)
basses(bias, lose, V, 0.75, rate=0.5); bell("A5", bias, 0.5)
for k in range(int((lose - bias) / BEAT)): hat(bias + k * BEAT + 0.25, 0.6); kick(bias + k * BEAT, 0.55) if k % 2 == 0 else None
beat_full(nerve, lose, 0.7); bell("D6", nerve, 0.5)
# One is gone: the beat limps, and the chord sours.
impact(lose, 0.5)
ringing(lose, allthree - lose + 0.8, 0.8)
for k, q in enumerate(np.arange(0, allthree - lose - 0.3, 0.375)): tom(lose + q, 0.42 + 0.02 * k, 0.5 * (-1) ** k); (kick(lose + q, 0.4) if k % 3 else None)
for q in (0.0, 1.0, 1.75, 2.5): stab("F#m", lose + q, 0.6, 0.3, 1300)
riser(fly, fly - allthree - 0.5, 1.0)
for k in range(int((fly - allthree) / 0.125)): tom(allthree + k * 0.125, 0.06 + 0.034 * k, 0.4 * np.sin(k))
impact(fly, 1.1)
anthem(fly, w0 - 0.5, 1.0, ["D", "A", "G", "A"])

# 4. The wall.
imp, does, exc, boom, year, win, e0 = (snap(at("wall", 0, "Impossible")), snap(at("wall", 1, "Does")), snap(at("wall", 2)), snap(at("wall", 2, "physics", 0, "end")), snap(at("wall", 3)), snap(at("wall", 4, "forty-four")), snap(starts["letter"]))
ringing(w0 - 0.3, imp - w0 + 1, 0.7)
impact(imp, 0.85); stab("Bm", imp, 1.0, 1.2, 900); tom(imp + 0.5, 0.5); tom(imp + 1.0, 0.6)
D = ["Bm", "Bm", "G", "F#m"]
for t in np.arange(imp + 1.5, does, 0.25): stab("Bm", t, 0.28 if round((t - imp) * 4) % 4 else 0.5, 0.1, 1500)
pads(does, exc, ["Gmaj7", "Asus"], 0.4, cut=1000)
for k, t in enumerate(np.arange(exc, boom - 0.3, 0.25)):
    name = D[int((t - exc) // BAR) % 4]; u = (t - exc) / (boom - exc)
    stab(name, t, (0.5 if k % 4 == 0 else 0.3) * (0.7 + 0.8 * u), 0.1, 1200 + 2200 * u)
for w in ("Nobody", "late", "type", "no"): tom(snap(at("wall", 2, w)), 0.8); kick(snap(at("wall", 2, w)), 0.5)
basses(exc, boom - 0.5, D, 0.6, rate=0.5)
look = snap(at("wall", 2, "Look"))
for k in range(int((boom - look) / 0.25)): tom(look + k * 0.25, 0.2 + 0.035 * k, 0.4 * np.sin(k * 1.7))
riser(boom, 3.0, 1.0)
impact(boom, 1.25)
pads(boom, year, ["D"], 1.0, cut=3000, attack=0.03); melody(boom, boom + 1.5, 0.6)
# The casino: plucked bass, brushes, and a wheel that slows down.
J = ["Em", "A", "D", "Bm"]
for t, d, name in chords_of(year, win - 0.3, J):
    root = CHORDS[name][0]; up = root[:-1] + str(int(root[-1]) + 1)
    for q, n in ((0, root), (0.5, up), (0.75, root), (1.25, up), (1.5, root), (1.75, up)):
        if t + q < win - 0.3: bass(n, t + q, 0.2, 0.62)
    for q in (0.25, 0.75, 1.0, 1.625):
        if t + q < win - 0.3: stab(name, t + q, 0.34, 0.12, 2000)
for k in range(int((win - year) / BEAT)):
    t = year + k * BEAT; hat(t, 0.5); hat(t + 0.33, 0.5, -0.3)
    if k % 2: put("drum", t, CLAP, 0.06, 0.2)
    if k % 4 == 0: kick(t, 0.5)
speed, ang, last = 9.2, 0.0, 0
for t in np.arange(year, win, 0.004):
    ang += speed * np.exp(-0.12 * (t - year)) * 0.004
    if int(ang / (6.2832 / 5)) != last: last = int(ang / (6.2832 / 5)); tick(t, 0.28, 0.6 * np.sin(ang))
riser(win, 1.6, 0.6); impact(win, 0.75)
pads(win, e0 - 0.4, ["D", "A"], 0.8, cut=2400, attack=0.04); arps(win, e0 - 0.4, ["D"], 0.7, bright=1.5, rate=0.125)
for k, note in enumerate(("D5", "F#5", "A5", "D6")): bell(note, win + k * 0.125, 0.6, -0.3 + 0.2 * k)

# 5. Wilbur.
hit, home, later, lett, kite, bad, sand, quote, then, f0 = (snap(at("letter", 0, "smashes")), at("letter", 1), snap(at("letter", 2)), snap(at("letter", 3)), snap(at("letter", 4)), snap(at("letter", 5)), snap(at("letter", 5, "sand")), at("letter", 5, "not"), snap(at("letter", 6)), snap(starts["flight"]))
for k, (q, note) in enumerate(zip(np.arange(e0, hit - 0.3, 0.5), ["D5", "F#5", "A5", "F#5", "E5", "G5", "B5", "G5", "D5", "F#5"])): key(note, q, 0.4, 0.2 * (-1) ** k)
impact(hit, 0.8); stab("F#m", hit, 1.0, 0.8, 1400)
for k, (q, chord) in enumerate(((1.6, "Bm7"), (3.6, "G"), (5.6, "Em"), (7.6, "Bm7"))):
    if hit + q < later - 0.5:
        for j, note in enumerate(CHORDS[chord][1][1:4]): key(note, hit + q + j * 0.06, 0.42, -0.2 + 0.2 * j)
        key(CHORDS[chord][1][4], hit + q + 1.0, 0.3)
ringing(home, later - home, 0.45)
mother = at("letter", 1, "mother")
bell("B4", mother + 0.9, 0.5)
pads(later, lett, ["G", "D", "A", "Bm7", "G"], 0.45, cut=1100, attack=1.2)
birds = snap(at("letter", 2, "Birds"))
arps(birds, lett, ["D", "A", "Bm7", "G"], 0.42, bright=1.0, rate=0.25, octave=1, grow=0.8)
for k, (q, note) in enumerate(((0, "F#5"), (1.0, "A5"), (2.0, "B5"), (3.0, "A5"), (4.0, "D6"), (5.0, "C#6"))): key(note, birds + q, 0.4)
reverse(lett, 1.2, 0.5)
# The letter: a pen that runs, a small clear tune.
for t, d, name in chords_of(lett, kite, ["D", "Asus", "Bm7", "G"]):
    key(CHORDS[name][0][:-1] + "3", t, 0.4, -0.3)
    for k, idx in enumerate((2, 3, 4, 3)): key(CHORDS[name][1][idx], t + k * 0.5, 0.3, 0.2)
arps(snap(at("letter", 3, "letter")), kite, ["D", "Asus", "Bm7", "G"], 0.22, bright=0.6, rate=0.125, pattern=(0, 2, 1, 3, 2, 4, 3, 1), octave=1)
bell("A5", snap(at("letter", 3, "letter")), 0.6)
# Kite, glider, beach: a layer for each level.
K = ["D", "A", "Bm", "G"]
gl, be = snap(at("letter", 4, "glider")), snap(at("letter", 4, "beach"))
pads(kite, bad, K, 0.5, cut=1500, attack=0.2); arps(kite, bad, K, 0.45, bright=1.1, rate=0.25, octave=1, grow=0.5)
for t, note in ((snap(at("letter", 4, "kite")), "D5"), (gl, "F#5"), (be, "A5")): bell(note, t, 0.8)
basses(gl, bad, K, 0.7, rate=0.5); beat_full(be, bad, 0.65, half=True)
# The fall.
pads(bad, sand, ["Em", "F#m", "Em"], 0.5, cut=900, attack=0.1)
for k, t in enumerate(np.arange(bad, sand, 0.5)): tom(t, 0.4 + 0.03 * k)
for k, note in enumerate(("B5", "A5", "F#5", "E5", "D5", "B4", "A4", "F#4")): lead(note, sand - 1.0 + k * 0.125, 0.14, 0.35)
impact(sand, 1.0)
ringing(sand + 0.6, then - sand - 0.6, 0.5)
key("B3", quote, 0.5); key("F#4", quote + 1.6, 0.4); key("D4", quote + 2.4, 0.35)
# And then? The pulse comes back.
bell("D5", then, 0.7)
for k in range(int((f0 - then) / 0.5)): kick(then + k * 0.5, 0.3 + 0.03 * k)
P = ["Bm", "G", "D", "A"]
arps(then + 1.5, f0, P, 0.4, bright=0.9, rate=0.125, octave=0, grow=1.0); basses(then + 1.5, f0, P, 0.6, rate=0.5); pads(then + 1.5, f0, P, 0.4, cut=1400)
for k in range(int((f0 - then - 2) / 0.25)): hat(then + 2 + k * 0.25, 0.3 + 0.02 * k)

# 6. Sixty-nine days.
took, days, rise_, twelve, two, later6, moon, b0 = at("flight", 1), snap(at("flight", 1, "sixty-nine")), snap(at("flight", 1, "days", 0, "end") + 0.3), snap(at("flight", 2)), snap(at("flight", 3)), snap(at("flight", 4)), snap(at("flight", 4, "moon")), snap(starts["bars"])
ringing(f0, took - f0, 0.6)
for k in range(int((took - f0) / 0.5)): tick(f0 + k * 0.5, 0.45, 0.3 * (-1) ** k)
for t in (at("flight", 0, "million", 0), at("flight", 0, "million", 1)): stab("F#m", snap(t), 0.8, 0.8, 1000); tom(snap(t), 0.8)
riser(days, 1.4, 0.8)
impact(days, 1.3)
pads(days, rise_, ["G"], 0.7, cut=2200, attack=0.03)
for k in range(int((rise_ - days) / 0.125)): tom(days + 0.25 + k * 0.125, 0.12 + 0.05 * k, 0.4 * np.sin(k)) if days + 0.25 + k * 0.125 < rise_ else None
impact(rise_, 0.9)
anthem(rise_, later6, 1.15)
lift = rise_ + 8 * BAR
if lift < later6: melody(lift, later6, 0.9)
impact(later6, 0.6)
pads(later6, moon, ["Gmaj7", "Asus"], 0.6, cut=1200, attack=0.2)
arps(later6, moon, ["Gmaj7", "Asus"], 0.3, bright=0.9, rate=0.5, octave=2, pattern=(0, 2, 4, 3))
reverse(moon, 1.6, 0.7)
impact(moon, 0.65)
pads(moon, b0 - 0.5, ["Dadd9", "Gmaj7"], 0.85, cut=1800, attack=0.1)
for k, note in enumerate(("D5", "A5", "F#5", "D6", "A5", "E6")): bell(note, moon + k * 0.5, 0.55, 0.5 * np.sin(k))

# 7. The bars: each one that goes gives the beat one more layer.
done = [snap(at("bars", k + 1, edge="end")) for k in range(5)]
pris, never, n0 = snap(at("bars", 6)), snap(at("bars", 6, "never")), snap(starts["now"])
ringing(b0 - 0.3, done[0] - b0, 0.6)
for k in range(int((snap(at("bars", 1)) - b0) / 1.0)): tom(b0 + k, 0.5); tom(b0 + k + 0.28, 0.24)
five = snap(at("bars", 0, "Five"))
for k in range(5): stab("Bm", five + k * 0.25, 0.5 + 0.06 * k, 0.12, 1600); tom(five + k * 0.25, 0.5)
Q = ["Bm", "G", "D", "A"]
first = snap(at("bars", 1))
pads(first, pris, Q, 0.45, cut=1300, attack=0.1)
for k in range(int((pris - first) / BEAT)): kick(first + k * BEAT, 0.55) if k % 2 == 0 or first + k * BEAT > done[1] else None
arps(done[0], pris, Q, 0.42, bright=1.0, rate=0.25, octave=1, grow=0.5)
basses(done[0], pris, Q, 0.7, rate=0.5)
for k in range(int((pris - done[1]) / 0.25)): hat(done[1] + k * 0.25, 0.55)
for k in range(int((pris - done[2]) / BEAT)): clap(done[2] + k * BEAT, 0.6) if k % 2 else None
arps(done[3], pris, Q, 0.4, bright=1.5, rate=0.125, octave=1)
for k, t in enumerate(done): impact(t, 0.45 + 0.07 * k); bell(("D5", "E5", "F#5", "A5", "D6")[k], t, 0.8)
pads(pris, never, ["Gmaj7", "Bm7", "Asus"], 0.5, cut=1100)
for k, (q, note) in enumerate(((0, "B4"), (1, "D5"), (2, "F#5"), (3, "A5"))):
    if pris + q < never: key(note, pris + q, 0.45)
riser(never, 2.0, 0.8)
impact(never, 1.1)
pads(never, n0 - 0.4, ["D", "A", "G"], 1.1, cut=2800, attack=0.04); melody(never, n0 - 0.4, 0.7); basses(never, n0 - 0.4, ["D", "A", "G"], 0.8, rate=1.0); arps(never, n0 - 0.4, ["D", "A", "G"], 0.5, bright=1.2, rate=0.125)

# 8. This one.
one, pick, send, again, because, ring0, be8, call8 = snap(at("now", 0, "This")), snap(at("now", 1)), snap(at("now", 1, "Send")), snap(at("now", 1, "Then")), snap(at("now", 2)), at("now", 2, "call", 0, "end") + 0.1, snap(at("now", 3)), snap(at("now", 3, "call"))
for k in range(int((one - n0) / 0.5)): tick(n0 + k * 0.5, 0.3, 0.25 * (-1) ** k)
for t, d, name in chords_of(n0, one, ["Bm7", "G", "D", "Asus"]):
    for j, note in enumerate(CHORDS[name][1][1:5]): key(note, t + j * 0.5, 0.34, -0.3 + 0.2 * j)
    key(CHORDS[name][0][:-1] + "2", t, 0.4)
riser(one, 1.0, 0.35); impact(one, 0.4)
pads(one, pick, ["D", "A"], 0.6, cut=1600, attack=0.1); arps(one, pick, ["D", "A"], 0.4, bright=1.0, rate=0.25)
B2 = ["Bm", "G", "D", "A"]
pads(pick, again, B2, 0.5, cut=1500, attack=0.2); arps(pick, again, B2, 0.45, bright=1.0, rate=0.25, octave=1, grow=0.6)
basses(send, again, B2, 0.75, rate=0.5)
steps = [snap(at("now", 1, *w)) for w in (("Send",), ("Open",), ("Write",), ("small",), ("real",), ("today",))]
for k, t in enumerate(steps): tom(t, 0.9); bell(("D5", "F#5", "A5", "B5", "D6", "F#6")[k], t, 0.75)
beat_full(steps[0], steps[2], 0.6, half=True); beat_full(steps[2], again, 0.75)
arps(steps[3], again, B2, 0.45, bright=1.5, rate=0.125, octave=1)
riser(again, 2.0, 0.8); fill(again, 0.8)
impact(again, 1.0)
anthem(again, because, 1.1, ["D", "A", "G", "A"])
pads(because, be8, ["Gmaj7", "Bm7", "Asus"], 0.42, cut=900, attack=0.8)
for k, (q, note) in enumerate(((0, "B4"), (1.0, "D5"), (2.0, "F#5"))): key(note, because + q, 0.4)
for t in (ring0, ring0 + 1.0): ring(t, 0.62, 1.0)
riser(call8, 1.4, 0.8)
impact(call8, 1.3)
anthem(call8, TOTAL - 3.0, 1.15, ["D", "A", "G", "D"])
pads(TOTAL - 3.0, TOTAL - 1.4, ["D"], 1.0, cut=2000, attack=0.05, release=1.3)
for k, note in enumerate(("D5", "F#5", "A5", "D6")): bell(note, TOTAL - 3.0 + k * 0.25, 0.8, -0.3 + 0.2 * k)

# ── The desk ────────────────────────────────────────────────────────────────

# The chords move back a little for each kick, so the kick has its place. It is a breath, and not an effect.
pump = np.ones(N, dtype=np.float32)
curve = 1 - 0.3 * np.exp(-np.arange(int(0.3 * RATE)) / RATE * 10)
for t, g in KICKS:
    a = int(t * RATE); b = min(N, a + len(curve))
    if a < N: pump[a:b] = np.minimum(pump[a:b], 1 - (1 - curve[:b - a]) * min(1, g * 1.1))
for name in ("pad", "pluck", "bass", "strings", "lead"): TRACKS[name] *= (pump if name in ("pad", "bass") else 0.5 + 0.5 * pump)[:, None]
# The echo: three eighths of a bar, from side to side.
delay = int(0.375 * RATE); echo = np.zeros_like(ECHO); feed = ECHO.copy()
for k in range(5):
    feed = np.concatenate([np.zeros((delay, 2), dtype=np.float32), feed[:-delay]])[:, ::-1] * 0.5
    echo += feed
echo = sosfilt(butter(1, [300, 5200], "band", fs=RATE, output="sos"), echo, axis=0).astype(np.float32)
SEND += echo * 0.35
# The hall: first some single echoes, then noise that dies away and is darker as it dies.
n = int(3.4 * RATE); s = np.arange(n) / RATE
hall = np.zeros((N, 2), dtype=np.float32)
for side in range(2):
    ir = rng.normal(size=n) * np.exp(-s * 1.9) * np.clip(s / 0.03, 0, 1)
    ir = 0.5 * sosfilt(butter(2, [200, 2400], "band", fs=RATE, output="sos"), ir) + 0.5 * sosfilt(butter(1, [350, 7000], "band", fs=RATE, output="sos"), ir) * np.exp(-s * 2.2)
    for d, g in ((0.017, 0.9), (0.029, 0.7), (0.041, 0.6), (0.058, 0.5), (0.073, 0.4)): ir[int((d + 0.004 * side) * RATE)] += g * 9 * (-1) ** side
    hall[:, side] = fftconvolve(SEND[:, side], ir / np.sqrt(np.sum(ir ** 2)), mode="full")[:N]


def squeeze(x, ratio, percentile, fast=0.012, slow=0.16):
    """A compressor: what is over a level is louder by a part only. Both sides move together, so the image stays."""
    level = np.sqrt(np.maximum(0, uniform_filter1d(np.mean(np.square(x, dtype=np.float64), axis=1), int(fast * RATE)))) + 1e-9
    threshold = np.percentile(level[level > 1e-4], percentile)
    gain = uniform_filter1d(np.minimum(1.0, (threshold / level) ** (1 - 1 / ratio)), int(slow * RATE))
    return x * gain[:, None]


def wide(x, amount):
    middle, side = x.mean(axis=1), (x[:, 0] - x[:, 1]) / 2
    return np.stack([middle + side * amount, middle - side * amount], axis=1)


# The drums: the room of the kit, pressed hard and put back under the kit.
TRACKS["drum"] = TRACKS["drum"] + 0.35 * squeeze(TRACKS["drum"], 8, 60, 0.004, 0.05)
TRACKS["pad"] = wide(TRACKS["pad"], 1.35)
LEVEL = {"pad": 0.6, "pluck": 1.9, "bass": 0.82, "drum": 0.95, "lead": 1.15, "keys": 1.6, "fx": 0.9, "strings": 1.15}
mix = sum(TRACKS[name] * LEVEL[name] for name in TRACKS) + 0.4 * wide(hall, 1.2) + 0.45 * echo
# The bass is in the middle, as on a record: under 120 hertz there are no sides.
low = sosfiltfilt(butter(2, 120, "low", fs=RATE, output="sos"), mix, axis=0)
mix = mix - low + low.mean(axis=1)[:, None]
mix = sosfilt(butter(2, 27, "high", fs=RATE, output="sos"), mix, axis=0)
# The rides. A producer takes the fader up where the picture speaks and the voice does not, and brings it back
# slowly, before anyone speaks again.
ride = np.zeros(N)
for start_, stop, gain, rise, fall in (
    (at("call", 3, "agency", 0, "end"), high + 2.1, 5.5, 0.25, 1.6), (tap, l0 - 0.3, 5.5, 0.04, 1.4), (fly, w0 - 0.7, 5.5, 0.04, 1.4), (boom, year - 0.2, 5.5, 0.04, 1.3),
    (hit, hit + 0.6, 2.0, 0.04, 1.2), (days, twelve - 0.3, 6.5, 0.04, 2.0), (moon, b0 - 0.8, 4.5, 0.2, 1.6), (never, n0 - 0.6, 5.5, 0.04, 1.4),
    (one + 0.75, one + 1.0, 3.0, 0.2, 1.2), (again, again + 0.4, 2.5, 0.05, 1.5), (call8, TOTAL, 7.0, 0.04, 1.0),
):
    t_ = np.arange(N) / RATE
    up = np.clip((t_ - start_) / rise, 0, 1); down = np.clip((stop + fall - t_) / fall, 0, 1)
    ride = np.maximum(ride, gain * np.minimum(up, down) ** 1.5 * ((t_ >= start_) & (t_ <= stop + fall)))
mix = mix * 10 ** (ride / 20)[:, None]
# The bus: some glue, a little tape, and air.
mix = squeeze(mix, 1.5, 88, 0.03, 0.3)
level = np.percentile(np.abs(mix), 99.9)
mix = np.tanh(mix / level * 0.8) / np.tanh(0.8)
air = sosfilt(butter(1, 7500, "high", fs=RATE, output="sos"), mix, axis=0)
mix = (mix + 0.5 * air) * 0.7
mix = mix[: int(TOTAL * RATE)]
end = int(1.2 * RATE); mix[-end:] *= np.cos(np.linspace(0, np.pi / 2, end))[:, None] ** 2
mix *= 0.89 / max(0.89, np.abs(mix).max())
sf.write(ROOT / "assets" / "score.wav", mix.astype(np.float32), RATE, subtype="PCM_24")
db = lambda x: 20 * np.log10(np.sqrt(np.mean(np.square(x))) + 1e-9)
print(f"score.wav: {TOTAL:.2f} s, peak {np.abs(mix).max():.3f}, RMS {db(mix):.1f} dB, {len(KICKS)} kicks")
for name in timing["scenes"]:
    a = int(starts[name["id"]] * RATE); later_ = [starts[q] for q in starts if starts[q] > starts[name["id"]] + 1]; b = int((min(later_) if later_ else TOTAL) * RATE)
    print(f'  {name["id"]:8s} {starts[name["id"]]:6.1f} s  RMS {db(mix[a:b]):6.1f} dB  ' + " ".join(f"{k} {db(TRACKS[k][a:b]):.0f}" for k in TRACKS))
if "--stems" in sys.argv:
    for name, track in TRACKS.items(): sf.write(ROOT / "stills" / f"stem-{name}.wav", track[: len(mix)], RATE)
