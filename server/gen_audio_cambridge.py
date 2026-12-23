#!/usr/bin/env python3
"""
Genera los audios de Listening de los exámenes de formato Cambridge (site/cambridge) con las mismas voces y el
mismo tratamiento que server/gen_audio.py. Idempotente: no regenera clips que ya existen.

Uso: server/.venv/bin/python server/gen_audio_cambridge.py [--force] [b1-1 b2-1 ...]

@author Ismael Sallami Moreno
"""

from __future__ import annotations

import json
import sys

import numpy as np

from gen_audio import ROOT, SR, _render, pick_voices, to_mp3

SITE = ROOT / "site/cambridge"
WPM = {"B1": 140, "B2": 160}      # palabras por minuto, pausas incluidas
START = {"B1": 0.68, "B2": 0.72}  # velocidad de Kokoro que suele dar ese ritmo


def render(script: list[dict], voices: dict[str, str], level: str) -> np.ndarray:
    """Una pasada y, si el ritmo se aparta más de un 8 % del objetivo, una segunda corregida con la duración real."""
    speed = START[level]
    audio, pause = _render(script, voices, speed)
    target = sum(len(l["text"].split()) for l in script) / WPM[level] * 60
    if abs(len(audio) / SR / target - 1) > 0.08:
        speed = max(0.62, min(1.0, speed * (len(audio) / SR - pause) / (target - pause)))
        audio, _ = _render(script, voices, speed)
    return audio


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    force = "--force" in sys.argv
    for f in sorted((SITE / "data").glob("b?-*.json")):
        exam = json.loads(f.read_text())
        if args and exam["id"] not in args:
            continue
        for pi, part in enumerate(exam["listening"]["parts"], 1):
            jobs = [(f"p{pi}", part)] if part.get("audio") else [(f"p{pi}-{i}", q) for i, q in enumerate(part["questions"], 1)]
            for key, item in jobs:
                dest = SITE / "audio" / exam["id"] / f"{key}.mp3"
                if dest.exists() and not force:
                    continue
                print(f"[tts] {exam['id']}/{key}.mp3", flush=True)
                voices = pick_voices(item["speakers"], f"{exam['id']}-{key}")
                audio = render(item["script"], voices, exam["level"])
                to_mp3(np.concatenate([np.zeros(int(SR * 0.5), dtype=np.float32), audio]), dest)
    print("OK")


if __name__ == "__main__":
    main()
