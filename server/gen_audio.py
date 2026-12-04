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

# Voces Kokoro: solo acento británico (prefijo b), como el examen oficial.
FEMALE = ["bf_emma", "bf_isabella", "bf_alice", "bf_lily"]
MALE = ["bm_george", "bm_lewis", "bm_daniel", "bm_fable"]
LEXIS = "bf_emma"
PARTNER = "bm_lewis"

_pipes: dict[str, KPipeline] = {}


def pipe(voice: str) -> KPipeline:
    code = voice[0]
    if code not in _pipes:
        _pipes[code] = KPipeline(lang_code=code, repo_id="hexgrad/Kokoro-82M")
    return _pipes[code]


def trim_silence(a: np.ndarray, thr: float = 0.01) -> np.ndarray:
    """Recorta el silencio inicial y final de un clip (umbral relativo al pico) para controlar las pausas entre turnos."""
    if a.size < 2:
        return a
    peak = float(np.max(np.abs(a)))
    if peak <= 0:
        return a
    idx = np.where(np.abs(a) > peak * thr)[0]
    if idx.size == 0:
        return a
    pad = int(SR * 0.03)  # 30 ms para no cortar consonantes
    return a[max(0, idx[0] - pad): min(a.size, idx[-1] + 1 + pad)]


def synth(text: str, voice: str, speed: float = 1.0) -> np.ndarray:
    chunks = [r.audio.numpy() if hasattr(r.audio, "numpy") else np.asarray(r.audio)
              for r in pipe(voice)(text, voice=voice, speed=speed) if r.audio is not None]
    return trim_silence(np.concatenate(chunks)) if chunks else np.zeros(1, dtype=np.float32)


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


# Objetivo de ritmo (palabras por minuto, medidas con la duración real renderizada, pausas incluidas).
WPM_DIALOGUE = float(os.environ.get("ISE_WPM_DIALOGUE", "130"))  # conversation / discussion
WPM_TALK = float(os.environ.get("ISE_WPM_TALK", "140"))          # talks
TURN_GAP_S = 0.3  # pausa entre turnos


def _words(lines: list[dict]) -> int:
    return sum(len(l["text"].split()) for l in lines)


def _render(lines: list[dict], voices: dict[str, str], speed: float) -> tuple[np.ndarray, float]:
    """Devuelve (audio, segundos de pausa) para poder ajustar solo la parte hablada."""
    gap = np.zeros(int(SR * TURN_GAP_S), dtype=np.float32)
    parts = []
    for line in lines:
        parts += [synth(line["text"], voices.get(line["speaker"]) or FEMALE[0], speed), gap]
    return np.concatenate(parts), TURN_GAP_S * len(lines)


def at_wpm(lines: list[dict], voices: dict[str, str], target: float) -> tuple[np.ndarray, float]:
    """Genera a `target` ppm. Devuelve (audio, velocidad final de Kokoro). La velocidad se corrige con la duración
    real de cada pasada (la voz escala con 1/velocidad y las pausas no) hasta quedar a +-4 ppm."""
    speed = 0.9
    audio, pause = _render(lines, voices, speed)
    words = _words(lines)
    for _ in range(4):
        wpm = words / (len(audio) / SR / 60)
        print(f"    {wpm:.0f} ppm a velocidad {speed:.2f}", flush=True)
        if abs(wpm - target) <= 4:
            break
        speech = len(audio) / SR - pause                  # segundos de voz a esta velocidad
        target_total = words / target * 60
        speed = max(0.65, min(1.25, speed * speech / max(5.0, target_total - pause)))
        audio, pause = _render(lines, voices, speed)
    return audio, speed


def dialogue(script: list[dict], speakers: list[dict], seed: str, talk: bool = False) -> np.ndarray:
    """Conversación/discusión a ~130 ppm, talk a ~140 ppm. En las talks, el locutor anuncia el resumen entre la
    charla y el resumen, a la misma velocidad que el contenido."""
    voices = pick_voices(speakers, seed)
    lead = np.zeros(int(SR * 0.6), dtype=np.float32)
    target = WPM_TALK if talk else WPM_DIALOGUE
    if not talk:
        return np.concatenate([lead, at_wpm(script, voices, target)[0]])
    first = script[0]["speaker"]
    k = next((i for i, l in enumerate(script) if l["speaker"] != first), len(script))
    a1, speed = at_wpm(script[:k], voices, target)
    parts = [lead, a1]
    if k < len(script):
        parts += [single("Now listen to another person summarising the talk.", LEXIS, speed), np.zeros(int(SR * 0.8), dtype=np.float32),
                  at_wpm(script[k:], voices, target)[0]]
    return np.concatenate(parts)


def single(text: str, voice: str, speed: float = 1.0) -> np.ndarray:
    return np.concatenate([np.zeros(int(SR * 0.3), dtype=np.float32), synth(text, voice, speed), np.zeros(int(SR * 0.3), dtype=np.float32)])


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
    for i, l in enumerate(sp["t1"].get("leads") or [], 1):  # frase del examinador antes de cada pregunta (opcional)
        yield f"s1-l{i}", lambda l=l: single(l, LEXIS)
    for i, q in enumerate(sp["t2"]["followups"], 1):
        yield f"s2-f{i}", lambda q=q: single(q, LEXIS)
    yield "s3-partner", lambda: single(sp["t3"]["partnerLine"], PARTNER)
    yield "s3-new", lambda: single(sp["t3"]["newInfo"], PARTNER)
    if sp["t4"].get("lead"):  # contexto del narrador antes del audio (opcional)
        yield "s4-lead", lambda: single(sp["t4"]["lead"], LEXIS)
    yield "s4", lambda: dialogue(sp["t4"]["script"], sp["t4"]["speakers"], f"{eid}-S4")
    yield "s4-f", lambda: single(sp["t4"]["followup"], LEXIS)


COMMON = {
    "inst-conversation": "You will hear a conversation. Answer the questions while you listen. You will hear the conversation twice. You now have 25 seconds to read the questions. The recording will begin after the tone.",
    "inst-discussion": "You will hear a discussion. Answer the questions while you listen. You will hear the discussion twice. You now have 30 seconds to read the questions. The recording will begin after the tone.",
    "inst-talk": "You will hear a talk. Then you will hear another person summarise the talk. Answer the questions while you listen. You will hear each person only once. You now have 30 seconds to read the questions. The recording will begin after the tone.",
    "listen-again": "Now listen again.",
    # Speaking: intros narradas y frases fijas (deben coincidir con SPEAK_TEXT de site/ise-digital/js/exam.js)
    "intro-t1": "Task 1. You will hear three questions. The third question follows up the second one. You have 30 seconds to answer each question.",
    "intro-t2": "Task 2. Now you will give your prepared talk on your topic. You have 2 minutes. Then you will answer one follow-up question. You have 30 seconds.",
    "intro-t3": "Task 3. You will see a situation on the screen. You have 15 seconds to think about it. Then you will hear your partner, and you have 1 minute to respond. After that you will hear some new information, and you have 30 seconds to respond.",
    "intro-t4": "Task 4. You will hear a talk or a conversation. You can take notes. Then you will have 30 seconds to think, and 1 minute to tell your friend what you heard. Finally, you will answer a follow-up question for 1 minute.",
    "t3-think": "Your 15 seconds starts now.",
    "t4-think": "Now you have 30 seconds to think. Remember to use the questions for your summary.",
    "t4-summary": "Now you have one minute to tell your friend what the speaker said, and to answer the questions.",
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
