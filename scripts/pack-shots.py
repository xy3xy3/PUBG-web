"""Rebuild the single game audio sprite with Python 3 and ffmpeg (libmp3lame).

Run python3 scripts/pack-shots.py from the repo root. The source archive stays
local. Clips use [archive serial, onset in ms]. Cycle cues use an exact
[archive serial, start in ms, slot length in ms] after the paired shots.
"""
from array import array
import json
from pathlib import Path
import subprocess
from zipfile import ZipFile


src = Path("apps/client/src")
layout = json.loads((src / "shots.json").read_text())
samples_per_ms = 24
pcm = ["-f", "f32le", "-ac", "1", "-ar", "24000"]
ffmpeg = ["ffmpeg", "-v", "error", "-nostdin"]


def extract(data, onset, duration, cycle=False):
    raw = subprocess.check_output(ffmpeg + ["-i", "pipe:0", *pcm, "pipe:1"], input=data)
    audio = array("f", raw)
    slot = samples_per_ms * duration
    start = onset * samples_per_ms
    if not cycle:
        lo = (onset - 12) * samples_per_ms
        hi = (onset + 30) * samples_per_ms
        threshold = max(map(abs, audio[lo:hi])) * 0.09
        attack = next(i for i in range(lo, hi) if abs(audio[i]) > threshold)
        start = attack - 3 * samples_per_ms
    # A silent guard between slots accommodates MP3 decoder padding.
    length = slot - 60 * samples_per_ms
    clip = audio[start:start + length]
    if len(clip) != length:
        raise ValueError("Truncated clip")
    # Match the attack level independently of the length of the quiet tail.
    head = clip[:samples_per_ms * 140]
    rms = (sum(v * v for v in head) / len(head)) ** 0.5
    target = .048 if cycle else .235 if duration >= 660 else .148
    scale = min(target / rms, (0.42 if cycle else 0.9) / max(map(abs, clip)))
    fade_ms = min(120, duration / 5)
    for i, value in enumerate(clip):
        fade = min(1, i / samples_per_ms, (length - i) / (fade_ms * samples_per_ms))
        clip[i] = value * scale * fade
    return clip.tobytes() + bytes((slot - length) * 4)


sprite = bytearray()
with ZipFile("local/gun_sound_v2.zip") as archive:
    files = {int(f.filename[-8:-4]): f for f in archive.infolist() if f.filename.endswith(".mp3")}
    for key, pair in layout["clips"].items():
        if len(pair) != 2:
            raise ValueError("Each game item needs two takes")
        duration = layout["lengthMs"].get(key, layout["slotMs"])
        for serial, onset in pair:
            sprite.extend(extract(archive.read(files[serial]), onset, duration))
    for serial, onset, duration in layout["cycles"].values():
        sprite.extend(extract(archive.read(files[serial]), onset, duration, cycle=True))

output = src / "shots.mp3"
subprocess.run(ffmpeg + [*pcm, "-i", "pipe:0", "-c:a", "libmp3lame", "-b:a", "56k",
                         "-map_metadata", "-1", "-y", output], input=sprite, check=True)
print(f"{len(files)} MP3s ({sum(f.file_size for f in files.values()):,} bytes)"
      f" -> {output} ({output.stat().st_size:,} bytes)")
