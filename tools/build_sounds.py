"""Downloads single notes of the FluidR3 GM soundfont (by Frank Wen, CC BY 3.0,
rendered by the midi-js-soundfonts project) and packs one file per instrument:
assets/sounds/<name>.bin + index.json {name: [[midi, start, length], ...]}.

    python tools/build_sounds.py
"""
import json
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "assets/sounds"
URL = "https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/{}-mp3/{}.mp3"
NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"]
SET = {  # our name: (soundfont name, lowest, highest, step in semitones)
    "piano": ("acoustic_grand_piano", 36, 93, 3), "harp": ("orchestral_harp", 43, 95, 4),
    "guitar": ("acoustic_guitar_nylon", 40, 84, 4), "flute": ("flute", 60, 92, 4),
    "ocarina": ("ocarina", 64, 92, 4), "clarinet": ("clarinet", 52, 88, 4), "oboe": ("oboe", 60, 88, 4),
    "violin": ("violin", 57, 93, 4), "cello": ("cello", 36, 68, 4), "strings": ("string_ensemble_1", 43, 83, 4),
    "box": ("music_box", 64, 100, 4), "pizz": ("pizzicato_strings", 48, 84, 4), "bass": ("acoustic_bass", 28, 56, 4),
}


def get(job):
    inst, m = job
    with urllib.request.urlopen(URL.format(inst, NAMES[m % 12] + str(m // 12 - 1)), timeout=30) as r:
        return r.read()


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    index = {}
    with ThreadPoolExecutor(12) as ex:
        for name, (inst, lo, hi, step) in SET.items():
            notes = list(range(lo, hi + 1, step)); at = 0; index[name] = []; blob = b""
            for m, d in zip(notes, ex.map(get, [(inst, m) for m in notes])):
                index[name].append([m, at, len(d)]); blob += d; at += len(d)
            (OUT / f"{name}.bin").write_bytes(blob)
    (OUT / "index.json").write_text(json.dumps(index))


if __name__ == "__main__":
    main()
