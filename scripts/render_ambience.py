"""Render original short, stylized wildlife and water cues for the five scenes."""
from pathlib import Path
import subprocess

import numpy as np
from scipy.signal import butter, sosfilt


RATE = 24000
TAU = np.pi * 2
OUT = Path(__file__).resolve().parents[1] / 'public/assets/audio/lakes'

# Each pond has its own bird call, croak, insect pulse rate and water texture.
SCENES = [
    ('loc_01', [(0, 2160, 3500, .13), (.23, 2860, 2190, .18), (.48, 2570, 3190, .13)], 147, 5100, 680, 3),
    ('loc_02', [(0, 1120, 870, .30), (.42, 1410, 1040, .23)], 108, 4720, 540, 2),
    ('loc_03', [(0, 3360, 2680, .10), (.14, 3170, 2860, .11), (.31, 2200, 3490, .22)], 171, 6100, 970, 6),
    ('loc_04', [(0, 1920, 1630, .25), (.32, 1800, 2100, .17), (.67, 1750, 1410, .26)], 93, 5480, 760, 4),
    ('loc_05', [(0, 2400, 3900, .15), (.18, 2200, 3770, .16), (.47, 3430, 2290, .19)], 185, 6860, 1180, 7),
]


def seconds(duration):
    return np.arange(round(duration * RATE)) / RATE


def window(t, attack=.018, release=.10):
    return np.clip(t / attack, 0, 1) * np.clip((t[-1] - t) / release, 0, 1)


def noise(rng, length, low, high):
    sos = butter(2, [low, high], btype='bandpass', fs=RATE, output='sos')
    return sosfilt(sos, rng.normal(size=length))


def place(dst, when, sample):
    start = round(when * RATE)
    dst[start:start + sample.size] += sample


def birds(score, rng, index):
    result = np.zeros(round(1.48 * RATE))
    for onset, lo, hi, duration in score:
        t = seconds(duration)
        phase = np.cumsum(lo + (hi - lo) * t / duration + 100 * np.sin(TAU * (7 + index) * t)) * TAU / RATE
        vibrato = .72 + .28 * np.sin(TAU * (22 + index * 3) * t)
        song = (np.sin(phase) + .21 * np.sin(2 * phase)) * vibrato
        place(result, onset, (song + .14 * noise(rng, t.size, 1700, 6500)) * window(t, .018, .075))
    return result


def frogs(base, rng, index):
    result = np.zeros(round(2.6 * RATE))
    for i, start in enumerate([0, .46, .95] if index % 2 == 0 else [0, .68, 1.05, 1.68]):
        t = seconds(.38 + index * .034)
        hz = base * (1 + .055 * i) * (1.1 - .27 * t)
        phase = TAU * np.cumsum(hz) / RATE
        buzz = np.sin(phase) + .37 * np.sin(phase * 2) + .27 * np.sin(phase * 3)
        pulse = np.clip(.46 + .65 * np.sin(TAU * (29 + 4 * index) * t), 0, 1)
        place(result, start, (buzz * pulse + .45 * noise(rng, t.size, 200, 1900)) * window(t, .055, .15))
    return result


def insects(base, rng, index):
    result = np.zeros(round(2.9 * RATE))
    for group in range(3 + index % 2):
        for i in range(3 + index):
            t = seconds(.037 + index * .003)
            phase = TAU * base * t
            song = np.sin(phase + .27 * np.sin(TAU * 114 * t))
            song = .65 * song + .32 * noise(rng, t.size, base - 600, base + 900)
            place(result, group * (.54 + index * .018) + i * .064, song * window(t, .008, .015))
    return result


def waves(freq, ripples, rng):
    t = seconds(4.0)
    result = np.zeros(t.size)
    for i in range(ripples):
        onset = rng.uniform(.03, 2.7)
        clip = seconds(.72 + rng.uniform(0, .38))
        body = noise(rng, clip.size, 90 + freq * .13, freq)
        fizz = noise(rng, clip.size, 420, freq * 2.15)
        envelope = window(clip, .10 + .05 * (i % 3), .54) * np.exp(-clip * 1.4)
        place(result, onset, (body + .32 * fizz) * envelope * rng.uniform(.38, 1))
    return result


def export(path, data):
    data = .67 * data / max(.01, np.max(np.abs(data)))
    subprocess.run([
        'ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-f', 'f32le',
        '-ar', str(RATE), '-ac', '1', '-i', 'pipe:0', '-c:a', 'libmp3lame',
        '-b:a', '48k', str(path),
    ], input=data.astype('<f4').tobytes(), check=True)


if __name__ == '__main__':
    for index, (lake, score, croak, chirp, surf, ripples) in enumerate(SCENES):
        rng = np.random.default_rng(8091 + index)
        folder = OUT / lake
        folder.mkdir(parents=True, exist_ok=True)
        for label, clip in {
            'bird': birds(score, rng, index), 'frog': frogs(croak, rng, index),
            'insect': insects(chirp, rng, index), 'water': waves(surf, ripples, rng),
        }.items():
            export(folder / (label + '.mp3'), clip)
