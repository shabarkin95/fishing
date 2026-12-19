"""Render five original instrumental tracks for the in-game radio.

Requires NumPy and FFmpeg. Each score is in scale degrees. Chord voicings
are intentionally close, with the bass playing the root in a lower octave.
"""
from pathlib import Path
import sys
import subprocess

import numpy as np


RATE = 32_000
TAU = np.pi * 2
OUT = Path(__file__).resolve().parents[1] / "public/assets/audio/radio"
MINOR = [0, 2, 3, 5, 7, 8, 10]
MAJOR = [0, 2, 4, 5, 7, 9, 11]

# Phrases span four bars. Each event contains the onset, degree and duration.
RIVER = [
    (0.5, 4, 1.5), (2, 6, 0.75), (3, 7, 1.75), (5, 6, 0.75),
    (6, 4, 1.5), (8.5, 2, 0.75), (9.5, 4, 1), (11, 6, 2),
    (13.5, 4, 0.5), (14.5, 3, 1.5),
]
WINDOW = [
    (0, 2, 1.2), (1.5, 4, 0.5), (2.5, 5, 1), (4.5, 4, 1.5),
    (6.5, 2, 1), (8, 0, 1.2), (9.5, 1, 0.5), (10.5, 2, 1),
    (12, 4, 1.2), (13.5, 3, 0.5), (14.5, 1, 1.4),
]
LIGHT = [
    (1, 7, 1), (2.5, 9, 0.75), (3.5, 11, 1.75), (6, 9, 0.5),
    (7, 7, 1.5), (9, 6, 0.75), (10, 7, 1.5), (12, 4, 1.8),
    (14.5, 2, 1.5),
]
REEDS = [
    (0, 4, 1.65), (2, 2, 0.6), (3, 4, 1.2), (5, 6, 0.55), (6.1, 7, 1.65),
    (8.5, 9, 0.65), (9.5, 6, 1.2), (11.4, 5, 1.25), (13.5, 4, 0.8), (14.6, 2, 1.18),
]
WHARF = [
    (0.75, 0, 1.1), (2.1, 2, 0.5), (3.15, 5, 1.25), (5, 6, 1.4),
    (7.2, 5, 0.5), (8, 3, 1.2), (9.6, 2, 0.8), (11, 0, 1.15), (13.3, -1, 0.5),
    (14, 0, 1.85),
]
SCORES = [
    ("river", 83, 62, MINOR, [0, 5, 2, 6, 0, 3, 5, 4], RIVER, 0),
    ("window", 92, 63, MAJOR, [0, 4, 5, 3, 1, 3, 0, 4], WINDOW, 1),
    ("light", 76, 59, MINOR, [0, 2, 3, 5, 0, 6, 5, 4], LIGHT, 2),
    ("reeds", 87, 60, MAJOR, [0, 2, 5, 4, 2, 3, 1, 4], REEDS, 3),
    ("wharf", 82, 61, MINOR, [0, 3, 5, 6, 2, 5, 3, 4], WHARF, 4),
]


def pitch(scale, degree):
    return scale[degree % 7] + 12 * (degree // 7)


class Arrangement:
    def __init__(self, bpm, seed):
        self.beat = 60 / bpm
        self.rng = np.random.default_rng(seed)
        self.wav = np.zeros((int((128 * self.beat + 2.5) * RATE), 2), dtype=np.float32)

    def mix(self, sound, beat, volume, pan):
        i = int(beat * self.beat * RATE)
        j = min(len(self.wav), i + len(sound))
        level = volume * np.sqrt([(1 - pan) / 2, (1 + pan) / 2])
        self.wav[i:j] += sound[:j - i, None] * level

    def note(self, kind, midi, start, beats, volume, pan=0):
        hz = 440 * 2 ** ((midi - 69) / 12)
        length = beats * self.beat
        tail = 0.64 if kind in ("keys", "pad") else 0.24
        t = np.arange(int((length + tail) * RATE)) / RATE
        phase = TAU * hz * t
        release = np.maximum(0, t - length) / tail
        fade = np.maximum(0, 1 - release) ** 2

        if kind == "pad":
            pulse = np.sin(phase + 0.5 * np.sin(TAU * 0.62 * t))
            pulse += 0.36 * np.sin(2 * phase + 1.4) + 0.16 * np.sin(3 * phase)
            wave = pulse * np.minimum(1, t / 0.55) * fade
        elif kind == "keys":
            body = np.sin(phase + 1.75 * np.exp(-5 * t) * np.sin(2.007 * phase))
            wave = (body + 0.18 * np.sin(phase * 2)) * np.exp(-t * 1.35) * fade
        elif kind == "lead":
            phase += 0.27 * np.sin(TAU * 4.6 * t) * np.minimum(1, t / 0.4)
            wave = (np.sin(phase) + 0.22 * np.sin(2 * phase) + 0.10 * np.sin(3 * phase)) * fade
            wave *= np.minimum(1, t / 0.09) * (0.91 + 0.09 * np.cos(TAU * 0.54 * t))
        else:
            wave = (np.sin(phase) + 0.37 * np.sin(2 * phase) + 0.12 * np.sin(3 * phase)) * fade
            wave *= 0.65 + 0.35 * np.exp(-t * 7)
        self.mix(wave * np.minimum(1, t / 0.012), start, volume, pan)

    def drum(self, kind, beat, volume, pan=0):
        t = np.arange(int(0.35 * RATE)) / RATE
        if kind == "kick":
            phase = TAU * (45 * t + 3.2 * (1 - np.exp(-28 * t)))
            wave = np.sin(phase) * np.exp(-14 * t)
        else:
            noise = self.rng.uniform(-1, 1, len(t))
            hiss = noise - np.r_[0, noise[:-1]]
            if kind == "rim":
                wave = 0.46 * np.sin(TAU * 181 * t) * np.exp(-34 * t) + hiss * np.exp(-28 * t) * 0.51
            else:
                wave = hiss * np.exp(-54 * t)
        self.mix(wave * np.minimum(1, t / 0.003), beat, volume, pan)

    def export(self, filename):
        dry = self.wav.copy()
        for seconds, level in [(0.081, 0.13), (0.157, 0.11), (0.237, 0.07), (0.381, 0.05)]:
            k = int(seconds * RATE)
            self.wav[k:] += dry[:-k, ::-1] * level
        self.wav *= 0.77 / np.max(np.abs(self.wav))
        # Fade out the final release and room tail.
        tail = int(1.7 * RATE)
        self.wav[-tail:] *= np.linspace(1, 0, tail)[:, None]
        subprocess.run(
            [
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-f", "f32le",
                "-ar", str(RATE), "-ac", "2", "-i", "pipe:0",
                "-c:a", "libmp3lame", "-b:a", "96k", str(OUT / filename),
            ],
            input=self.wav.astype("<f4").tobytes(),
            check=True,
        )


def render(name, bpm, root, scale, progression, phrase, variant):
    song = Arrangement(bpm, 320 + variant)
    for bar in range(32):
        beat = bar * 4
        deg = progression[bar % 8] if bar < 31 else 0
        bass = root - 24 + pitch(scale, deg)
        voicing = [root - 12 + pitch(scale, deg + step) for step in (0, 2, 4, 6)]
        voicing = [tone - 12 if tone > root else tone for tone in voicing]
        intro = bar < 4
        outro = bar >= 28
        for offset, (tone, pan) in enumerate(zip(voicing, (-0.62, 0.50, -0.28, 0.32))):
            song.note("pad", tone + 12, beat + 0.045 * offset, 3.85, 0.037, pan)
            if variant in (1, 3):
                for hit in [0, 1.5, 2.75]:
                    song.note("keys", tone, beat + hit + offset * 0.026, 0.75, 0.070, pan)
            else:
                song.note("keys", tone, beat + offset * 0.14, 2.6, 0.075, pan)
                if not intro and not outro:
                    song.note("keys", tone + 12, beat + 2.6 + offset * 0.13, 0.75, 0.032, -pan)
        song.note("bass", bass, beat, 1.83 if not outro else 3.3, 0.18)
        if not intro and not outro:
            song.note("bass", bass + (12 if bar % 2 else 7), beat + 2.5, 0.84, 0.12)
            song.drum("kick", beat, 0.17)
            song.drum("kick", beat + (2 if variant == 1 else 2.5), 0.12)
            for hit in (1, 3):
                song.drum("rim", beat + hit, 0.056, 0.12)
            for h in range(8):
                song.drum("hat", beat + h * 0.5 + (0.025 if h % 2 else 0), 0.013 + 0.006 * (h % 2), -0.35)
    for section in range(1, 7):
        for start, degree, beats in phrase:
            if section in (3, 4):
                degree += 2 if start < 8 else -2
            if section == 6 and start > 10:
                continue
            song.note("lead", root + pitch(scale, degree), section * 16 + start, beats, 0.12, -0.10)
            if section in (2, 5):
                song.note("keys", root + pitch(scale, degree - 2), section * 16 + start + 0.23, beats * 0.55, 0.044, 0.52)
    song.note("lead", root, 124, 3.4, 0.10)
    song.export(name + ".mp3")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for score in SCORES:
        if len(sys.argv) == 1 or score[0] in sys.argv[1:]:
            render(*score)
