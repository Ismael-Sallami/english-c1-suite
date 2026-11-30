#!/usr/bin/env python3
"""
Genera los audios del simulador ISE Digital con Kokoro (TTS local, gratis) y escribe
site/ise-digital/audio/manifest.json. Idempotente: no regenera clips que ya existen.

Uso: server/.venv/bin/python server/gen_audio.py [--force] [exam-1 exam-2 ...]

@author Ismael Sallami Moreno
"""

from __future__ import annotations

import hashlib
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import os

# Límite de recursos: el portátil se congela si torch usa todos los núcleos.
os.environ.setdefault("OMP_NUM_THREADS", "2")
os.environ.setdefault("MKL_NUM_THREADS", "2")
os.environ.setdefault("CUDA_VISIBLE_DEVICES", "")  # GPU de 4 GB compartida con el escritorio: CPU por defecto

import numpy as np
import soundfile as sf
import torch
from kokoro import KPipeline

torch.set_num_threads(int(os.environ.get("ISE_THREADS", "2")))

ROOT = Path(__file__).resolve().parent.parent
EXAMS = ROOT / "site/ise-digital/data/exams"
OUT = ROOT / "site/ise-digital/audio"
SR = 24000

# Voces Kokoro: prefijo b = británico, a = americano. Mezcla de acentos como en el examen.
FEMALE = ["bf_emma", "af_heart", "bf_isabella", "af_bella", "bf_alice", "af_nicole", "bf_lily", "af_sarah"]
MALE = ["bm_george", "am_michael", "bm_lewis", "am_adam", "bm_daniel", "am_fenrir", "bm_fable", "am_puck"]
LEXIS = "bf_emma"
PARTNER = "bm_lewis"

_pipes: dict[str, KPipeline] = {}


def pipe(voice: str) -> KPipeline:
    code = voice[0]
    if code not in _pipes:
        _pipes[code] = KPipeline(lang_code=code, repo_id="hexgrad/Kokoro-82M")
    return _pipes[code]


def synth(text: str, voice: str, speed: float = 1.0) -> np.ndarray:
    chunks = [r.audio.numpy() if hasattr(r.audio, "numpy") else np.asarray(r.audio)
              for r in pipe(voice)(text, voice=voice, speed=speed) if r.audio is not None]
    return np.concatenate(chunks) if chunks else np.zeros(1, dtype=np.float32)


def pick_voices(speakers: list[dict], seed: str) -> dict[str, str]:
    """Voz estable por hablante (mismo examen → mismas voces), sin repetir dentro del clip."""
    off = int(hashlib.md5(seed.encode()).hexdigest(), 16)
    used: set[str] = set()
    out = {}
    for i, s in enumerate(speakers):
        pool = FEMALE if s.get("voice") == "female" else MALE
        k = (off + i * 3) % len(pool)
        while pool[k] in used:
            k = (k + 1) % len(pool)
        used.add(pool[k])
        out[s["name"]] = pool[k]
    return out


TARGET_WPM = float(os.environ.get("ISE_WPM", "140"))  # el ejemplo oficial C1-C2 va a ~132 ppm; 140 = algo más exigente


def _words(lines: list[dict]) -> int:
    return sum(len(l["text"].split()) for l in lines)


def _render(lines: list[dict], voices: dict[str, str], speed: float) -> tuple[np.ndarray, float]:
    """Devuelve (audio, segundos de pausa) para poder ajustar solo la parte hablada."""
    gap_s = 0.55
    gap = np.zeros(int(SR * gap_s), dtype=np.float32)
    parts = []
    for line in lines:
        parts += [synth(line["text"], voices.get(line["speaker"]) or FEMALE[0], speed), gap]
    return np.concatenate(parts), gap_s * len(lines)


def at_wpm(lines: list[dict], voices: dict[str, str]) -> np.ndarray:
    """Genera a TARGET_WPM (pausas incluidas). La voz escala con 1/velocidad y las pausas no,
    así que con una primera pasada se calcula la velocidad exacta y basta una segunda como mucho."""
    speed = 0.82
    audio, pause = _render(lines, voices, speed)
    words = _words(lines)
    for _ in range(2):
        wpm = words / (len(audio) / SR / 60)
        print(f"    {wpm:.0f} ppm a velocidad {speed:.2f}", flush=True)
        if abs(wpm - TARGET_WPM) <= 6:
            break
        speech = len(audio) / SR - pause                  # segundos de voz a esta velocidad
        target_total = words / TARGET_WPM * 60
        speed = max(0.65, min(1.2, speed * speech / max(5.0, target_total - pause)))
        audio, pause = _render(lines, voices, speed)
    return audio


def dialogue(script: list[dict], speakers: list[dict], seed: str, talk: bool = False) -> np.ndarray:
    """Conversación o discusión a ~140 ppm. En las talks, el locutor anuncia el resumen entre la charla y el resumen."""
    voices = pick_voices(speakers, seed)
    lead = np.zeros(int(SR * 0.6), dtype=np.float32)
    if not talk:
        return np.concatenate([lead, at_wpm(script, voices)])
    first = script[0]["speaker"]
    k = next((i for i, l in enumerate(script) if l["speaker"] != first), len(script))
    parts = [lead, at_wpm(script[:k], voices)]
    if k < len(script):
        parts += [single("Now listen to another person summarising the talk.", LEXIS), np.zeros(int(SR * 0.8), dtype=np.float32),
                  at_wpm(script[k:], voices)]
    return np.concatenate(parts)


def single(text: str, voice: str) -> np.ndarray:
    return np.concatenate([np.zeros(int(SR * 0.3), dtype=np.float32), synth(text, voice), np.zeros(int(SR * 0.3), dtype=np.float32)])


def to_mp3(audio: np.ndarray, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
        sf.write(tmp.name, audio.astype(np.float32), SR)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-threads", "1", "-i", tmp.name,
                        "-af", "highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=5:release=80,loudnorm=I=-14:TP=-1:LRA=7",
                        "-ar", "24000", "-ac", "1", "-b:a", "64k", str(dest)], check=True)


def clips_for(exam: dict):
    eid = exam["id"]
    for i, t in enumerate(exam["listening"], 1):
        yield f"listening-{i}", lambda t=t, i=i: dialogue(t["script"], t["speakers"], f"{eid}-L{i}", talk=t.get("type") == "talk")
    sp = exam["speaking"]
    for i, q in enumerate(sp["t1"]["questions"], 1):
        yield f"s1-q{i}", lambda q=q: single(q, LEXIS)
    for i, q in enumerate(sp["t2"]["followups"], 1):
        yield f"s2-f{i}", lambda q=q: single(q, LEXIS)
    yield "s3-partner", lambda: single(sp["t3"]["partnerLine"], PARTNER)
    yield "s3-new", lambda: single(sp["t3"]["newInfo"], PARTNER)
    yield "s4", lambda: dialogue(sp["t4"]["script"], sp["t4"]["speakers"], f"{eid}-S4")
    yield "s4-f", lambda: single(sp["t4"]["followup"], LEXIS)


COMMON = {
    "inst-conversation": "You will hear a conversation. Answer the questions while you listen. You will hear the conversation twice. You now have 25 seconds to read the questions. The recording will begin after the tone.",
    "inst-discussion": "You will hear a discussion. Answer the questions while you listen. You will hear the discussion twice. You now have 30 seconds to read the questions. The recording will begin after the tone.",
    "inst-talk": "You will hear a talk. Then you will hear another person summarise the talk. Answer the questions while you listen. You will hear each person only once. You now have 30 seconds to read the questions. The recording will begin after the tone.",
    "listen-again": "Now listen again.",
}


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    force = "--force" in sys.argv
    # --only=listening,s4 : regenera (con --force) solo los clips cuyo nombre empieza así
    only = next((a.split("=", 1)[1].split(",") for a in sys.argv if a.startswith("--only=")), None)
    files = sorted(EXAMS.glob("exam-*.json"))
    if args:
        files = [f for f in files if f.stem in args]
    manifest_path = OUT / "manifest.json"
    manifest = json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
    for f in files:
        exam = json.loads(f.read_text())
        eid = exam["id"]
        for key, make in clips_for(exam):
            rel = f"{eid}/{key}.mp3"
            dest = OUT / rel
            fresh = dest.exists() and dest.stat().st_mtime > float(os.environ.get("ISE_SKIP_NEWER", "inf"))
            if dest.exists() and (fresh or not force or (only and not any(key.startswith(o) for o in only))):
                manifest[f"{eid}/{key}"] = rel
                continue
            print(f"[tts] {rel}", flush=True)
            to_mp3(make(), dest)
            manifest[f"{eid}/{key}"] = rel
            manifest_path.write_text(json.dumps(manifest, indent=1, sort_keys=True))
    for key, text in COMMON.items():
        rel = f"common/{key}.mp3"
        if not (OUT / rel).exists() or (force and only and "common" in only):
            print(f"[tts] {rel}", flush=True)
            to_mp3(single(text, LEXIS), OUT / rel)
        manifest[f"common/{key}"] = rel
    manifest_path.write_text(json.dumps(manifest, indent=1, sort_keys=True))
    print(f"OK · {len(manifest)} clips en {OUT}")


if __name__ == "__main__":
    main()
