#!/usr/bin/env python3
"""
Servidor local del simulador Trinity ISE Digital.

- Sirve la carpeta `site/` (la misma que se publica en GitHub Pages).
- POST /api/grade       -> lanza una corrección con Antigravity (agy, Gemini Hydrogen) y devuelve un jobId.
- GET  /api/job/<id>    -> estado y resultado de la corrección.
- POST /api/transcribe  -> transcribe audio de Speaking con faster-whisper (GPU si hay, si no CPU).
- GET/POST /api/history -> historial de intentos en server/data/history.jsonl.
- GET  /api/health      -> qué piezas locales están disponibles.

Uso: ./start.sh   (o: server/.venv/bin/python server/server.py --port 8765)

@author Ismael Sallami Moreno
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import uuid
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
SERVER_DIR = ROOT / "server"
RUBRICS = SERVER_DIR / "rubrics"
DATA_DIR = SERVER_DIR / "data"
HISTORY = DATA_DIR / "history.jsonl"
JOBS_DIR = DATA_DIR / "jobs"

MODEL = os.environ.get("ISE_GRADER_MODEL", "gemini-4-hydrogen-high")
AGY = os.environ.get("AGY_BIN") or shutil.which("agy") or str(Path.home() / ".local/bin/agy")
GRADE_TIMEOUT = int(os.environ.get("ISE_GRADE_TIMEOUT", "600"))
WHISPER_MODEL = os.environ.get("ISE_WHISPER_MODEL", "mobiuslabsgmbh/faster-whisper-large-v3-turbo")
WHISPER_CPU_MODEL = os.environ.get("ISE_WHISPER_CPU_MODEL", "medium.en")  # si la gráfica no está libre
WHISPER_DEVICE = os.environ.get("ISE_WHISPER_DEVICE", "auto")  # auto = gráfica si tiene >= 1,4 GB libres
AUDIO_DIR = DATA_DIR / "audio"
ISE_GRADER = os.environ.get("ISE_GRADER", "auto").strip().lower()
ISE_AGY_MIN_PCT = int(os.environ.get("ISE_AGY_MIN_PCT", "10"))
COPILOT = os.environ.get("COPILOT_BIN") or shutil.which("copilot") or "copilot"
CLAUDE = os.environ.get("CLAUDE_BIN") or shutil.which("claude") or "claude"

# Rúbrica oficial completa (single-column, Trinity 2025) por tarea.
TASK_RUBRIC = {
    "writing-t1": "Rating_scale_Written_online_communication.txt",
    "writing-t2": "Rating_scale_Writing_from_sources.txt",
    "speaking-t1": "Rating_scale_Speaking_Responding_Talk_Interacting.txt",
    "speaking-t2": "Rating_scale_Speaking_Responding_Talk_Interacting.txt",
    "speaking-t3": "Rating_scale_Speaking_Responding_Talk_Interacting.txt",
    "speaking-t4": "Rating_scale_Speaking_Summarising.txt",
}

TASK_NAMES = {
    "writing-t1": "Writing Task 1 — Written online communication",
    "writing-t2": "Writing Task 2 — Writing from sources",
    "speaking-t1": "Speaking Task 1 — Responding to questions",
    "speaking-t2": "Speaking Task 2 — Delivering a prepared talk",
    "speaking-t3": "Speaking Task 3 — Interacting",
    "speaking-t4": "Speaking Task 4 — Summarising a talk or conversation",
}

GRADE_SCHEMA = {
    "type": "object",
    "required": ["criteria", "overallCefr", "estimatedScore", "quickReason", "minimalC1Version", "summary",
                 "strengths", "improvements", "errors", "improvedVersion"],
    "properties": {
        "criteria": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["name", "band", "maxBand", "justification"],
                "properties": {
                    "name": {"type": "string"},
                    "band": {"type": "number"},
                    "maxBand": {"type": "number"},
                    "justification": {"type": "string"},
                },
            },
        },
        "overallCefr": {"type": "string"},
        "estimatedScore": {"type": "number"},
        "quickReason": {"type": "string"},
        "transcript": {"type": "string"},
        "minimalC1Version": {"type": "string"},
        "summary": {"type": "string"},
        "strengths": {"type": "array", "items": {"type": "string"}},
        "improvements": {"type": "array", "items": {"type": "string"}},
        "errors": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["original", "correction", "type", "explanation"],
                "properties": {
                    "original": {"type": "string"},
                    "correction": {"type": "string"},
                    "type": {"type": "string"},
                    "explanation": {"type": "string"},
                },
            },
        },
        "usefulExpressions": {"type": "array", "items": {"type": "string"}},
        "improvedVersion": {"type": "string"},
    },
}

JOBS: dict[str, dict] = {}
JOBS_LOCK = threading.Lock()
# Una corrección cada vez: dos agy en paralelo pasaban de 3 GB y el sistema mataba el servidor.
GRADE_SLOT = threading.Semaphore(int(os.environ.get("ISE_GRADE_PARALLEL", "1")))
AGY_MEM = os.environ.get("ISE_AGY_MEMORY", "2500M")
_WHISPER = None
_WHISPER_LOCK = threading.Lock()


# --------------------------------------------------------------------------- grading


def build_prompt(task: str, audio: bool = False) -> str:
    """Instrucciones para el examinador. Los datos van en ficheros del directorio de trabajo."""
    name = TASK_NAMES[task]
    speaking = task.startswith("speaking")
    medium = (
        "The candidate's answer is AUDIO: response.txt lists, for each timed recording, its label, duration and "
        "the name of an audio file in this folder. LISTEN to every audio file with your file viewing tool (never "
        "guess its content). Put in the field transcript a faithful verbatim transcript in the same format as "
        "response.txt ([label] (spoke Ns) then the words), keeping the candidate's real errors, fillers (um, er) "
        "and false starts: do NOT correct anything. Mark from what you HEAR: Delivery covers pronunciation, "
        "word and sentence stress, intonation, fluency and pace, so assess them and say so in its justification. "
        "In errors, quote from your transcript and include clear pronunciation errors (type 'pronunciation'). "
        "minimalC1Version is based on your transcript. Listen to each file directly with your file viewer, at most "
        "twice; do NOT run commands, convert, slow down or split the audio: finish the marking in a few minutes."
        if speaking and audio else
        "The candidate's answer is an automatic speech-to-text TRANSCRIPT of a timed recording "
        "(times and durations are in task.json). Ignore punctuation/capitalisation and obvious "
        "transcription artefacts. Spelling does not exist in speech: a non-word or misspelling that sounds like a "
        "correct word (e.g. 'greenier' for 'greener', 'their' for 'there') is a transcription artefact, NOT a "
        "candidate error: never list it in errors, never lower a band for it, and in minimalC1Version write the "
        "correct word silently. Only count it as an error if the transcript clearly shows a real grammar/word "
        "choice problem (e.g. 'more green' instead of 'greener'). You cannot hear pronunciation: assess the Delivery criterion only from "
        "fluency evidence in the transcript (fillers, false starts, length relative to the time allowed) "
        "and say so in its justification."
        if speaking else
        "The candidate typed the answer under exam conditions (time limit and word limits in task.json)."
    )
    return f"""You are a senior, trained and calibrated Trinity College London ISE Digital examiner.
Mark one candidate response for: {name}.

Files in the current directory (read ALL of them before marking):
- rubric.txt  : the OFFICIAL Trinity rating scale for this task (criteria, bands, FAQs). Apply it exactly,
                best-fit, analytic (one band per category), same band numbering as the rubric.
- task.json   : the task exactly as shown to the candidate (instructions, prompts, source texts, timings).
- response.txt: the candidate's response.

{medium}

Rules:
- Use exactly the categories of the official scale (e.g. Content / Language / Style, or Content and organisation /
  Use of sources / Language / Style, or Task fulfilment / Language / Delivery, or Task fulfilment / Mediation of source
  text / Delivery). maxBand = top band of that scale.
- Writing from sources (Task 2): text copied from the source texts does not count towards the word count or the
  marks (official Trinity rule). task.json may list the copied phrases found automatically in
  context.copiedFromSources: if there is significant copying, "Use of sources" gets a maximum of band 3.
- Mark exactly as a calibrated official Trinity examiner would: best fit to the band descriptors, neither lenient
  nor harsher than the rubric. Do not penalise beyond what the descriptors say; minor slips that do not impede
  communication are expected at C1. A C1 pass on the 0–150 module scale starts at 105 (C2 130, B2 80, B1 55).
  Map bands to the scale consistently: a response that best fits the C1-level descriptors of the rubric should
  get 105–129. estimatedScore = your best estimate of the candidate's 0–150 scaled score for this task's performance; overallCefr one of A2, B1, B2, C1, C2 (you may add +/-).
- errors: list EVERY language error you find (grammar, vocabulary, collocation, spelling, register, cohesion),
  quoting the exact original fragment, the correction, a short type label, and a brief explanation IN SPANISH.
- summary, strengths, improvements and justifications: write them IN SPANISH, concrete, referring to the rubric
  descriptors. improvements must be actionable for next time (what exactly to add/change).
- usefulExpressions: 5–8 C1-level English phrases the candidate could have used for this exact task.
- quickReason: IN SPANISH, at most 2 short sentences: why this score, and the one thing that most holds the
  response back from the next level. No band numbers, no lists.
- minimalC1Version: the candidate's OWN response (in English) with the MINIMUM edits needed to reach a solid C1
  (about 105-115): fix the errors that lower the mark, and add at most 1-3 short missing elements (e.g. a concrete
  example, a linking phrase, the missing part of the task). Keep their words, ideas, order and length (within
  about 15 %); do NOT rewrite sentences that are already acceptable, do not upgrade vocabulary just for style.
  If the response is already C1 or above, only fix the errors. Keep the same paragraph/section breaks and any
  bracketed section labels. For speaking, keep a natural spoken style (based on the transcript).
- improvedVersion: rewrite the candidate's response at solid C1/C2 level, in English, keeping their ideas and
  respecting the task's word limit (for speaking: what an excellent spoken answer of the same length would be).

Output ONLY the JSON object required by the schema. No markdown, no commentary."""


def extract_json(text: str):
    """Saca el primer objeto JSON de una cadena (agy puede envolverlo en texto o ```json)."""
    if not text:
        return None
    text = text.strip()
    try:
        return json.loads(text)
    except Exception:
        pass
    m = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text, re.S)
    if m:
        try:
            return json.loads(m.group(1))
        except Exception:
            pass
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end > start:
        try:
            return json.loads(text[start:end + 1])
        except Exception:
            return None


def extract_grade(text: str):
    """Como extract_json, pero tolera texto con llaves alrededor: devuelve el último objeto con 'criteria'."""
    result = extract_json(text)
    if isinstance(result, dict) and "criteria" in result:
        return result
    decoder = json.JSONDecoder()
    found = None
    for i, ch in enumerate(text or ""):
        if ch != "{":
            continue
        try:
            obj, _ = decoder.raw_decode(text, i)
        except ValueError:
            continue
        if isinstance(obj, dict) and "criteria" in obj:
            found = obj
    return found


def headless_env() -> dict:
    """Entorno sin pantalla ni navegador: si la sesión de agy caduca, no abre ventanas de inicio de sesión."""
    env = os.environ.copy()
    for var in ("DISPLAY", "WAYLAND_DISPLAY", "DBUS_SESSION_BUS_ADDRESS", "XDG_SESSION_TYPE", "XDG_CURRENT_DESKTOP"):
        env.pop(var, None)  # agy abre el navegador por X11 o por D-Bus: sin ellos no puede
    env["BROWSER"] = "true"
    return env


QUOTA_FILE = DATA_DIR / "agy_quota.json"


def agy_remaining_pct() -> float | None:
    """Cuota semanal restante de agy (%), o None si no se puede leer (p. ej. sesión caducada).

    Consultarla con la sesión caducada abre un inicio de sesión de Google (por la extensión de Chrome
    de agy), así que el resultado se guarda en disco: éxito 10 min, fallo 6 h (aunque se reinicie el
    servidor). Para volver a probar antes, borra server/data/agy_quota.json.
    """
    try:
        cached = json.loads(QUOTA_FILE.read_text())
        ttl = 600 if cached.get("v") is not None else 6 * 3600
        if time.time() - cached.get("t", 0) < ttl:
            return cached.get("v")
    except Exception:
        pass
    usage_script = Path.home() / ".claude-empresa" / "skills" / "orquestar-agentes" / "scripts" / "usage.sh"
    value = None
    try:
        proc = subprocess.run(["bash", str(usage_script), "--json"], capture_output=True, text=True,
                              timeout=90, check=False, stdin=subprocess.DEVNULL, env=headless_env())
        data = json.loads(proc.stdout)
        value = float(data["agy"]["gemini-weekly"]["remaining_pct"])
    except Exception:
        value = None
    remember_quota(value)
    return value


def remember_quota(value: float | None) -> None:
    try:
        QUOTA_FILE.write_text(json.dumps({"t": time.time(), "v": value}))
    except Exception:
        pass


def pick_grader() -> str:
    """Elige el corrector al empezar cada trabajo."""
    if ISE_GRADER in {"agy", "copilot", "haiku"}:
        return ISE_GRADER
    remaining = agy_remaining_pct()
    if remaining is not None and remaining >= ISE_AGY_MIN_PCT:
        return "agy"
    # Sin cuota o sin poder leerla (sesión de agy caducada): reserva, sin abrir inicios de sesión.
    if shutil.which(COPILOT):
        return "copilot"
    if shutil.which(CLAUDE):
        return "haiku"
    return "agy"


# Equivalencia Copilot -> agy, medida el 4-dic-2026 recorrigiendo con Copilot 10 tareas ya corregidas por agy.
# Copilot es más severo: writing ~7 puntos menos (desplazamiento; error medio restante ~6,5);
# speaking 12-25 menos, más cuanto más baja la nota (recta; error medio restante ~3,6).
# Se aplica a la nota bruta; después la web aplica la calibración de siempre (util.js) igual que con agy.
COPILOT_TO_AGY = {"writing": (1.0, 7.3), "speaking": (0.665, 47.4)}


def cefr_from_score(score: float) -> str:
    for limit, level in ((130, "C2"), (105, "C1"), (80, "B2"), (55, "B1"), (30, "A2")):
        if score >= limit:
            return level
    return "A1"


def check_result(result: dict) -> dict:
    """Rechaza correcciones mal formadas (p. ej. Copilot devolviendo el esquema en vez de los criterios)."""
    crit = result.get("criteria") if isinstance(result, dict) else None
    if not isinstance(crit, list) or not crit or not all(isinstance(c, dict) and isinstance(c.get("band"), (int, float)) for c in crit):
        raise RuntimeError("la corrección no trae las bandas de los criterios")
    for k in ("strengths", "improvements", "errors", "usefulExpressions"):
        if k in result and not isinstance(result[k], list):
            result[k] = []
    return result


def score_from_bands(result: dict) -> dict:
    """Si el corrector no da estimatedScore (Copilot a veces lo omite), se calcula con la media de bandas.

    Recta medida con las correcciones de agy del historial (5-dic-2026): 3/3/3 -> ~87, 4/4/4 -> ~113.
    """
    if isinstance(result.get("estimatedScore"), (int, float)):
        return result
    bands = [c.get("band") for c in result.get("criteria") or [] if isinstance(c, dict) and isinstance(c.get("band"), (int, float))]
    if not bands:
        return result
    score = round(min(150, max(0, 26.5 * sum(bands) / len(bands) + 7)))
    result["estimatedScore"] = score
    result["overallCefr"] = cefr_from_score(score)
    result["scoreFromBands"] = True
    return result


def align_to_agy(task: str, grader: str, result: dict) -> dict:
    """Pasa la nota del corrector de reserva a la escala de agy (solo Copilot está medido)."""
    family = "speaking" if task.startswith("speaking") else "writing"
    if not isinstance(result.get("estimatedScore"), (int, float)):
        return score_from_bands(result)  # ya en escala agy
    raw = result.get("estimatedScore")
    if grader != "copilot" or not isinstance(raw, (int, float)):
        return result
    a, b = COPILOT_TO_AGY[family]
    score = round(min(150, max(0, a * raw + b)))
    result["graderRawScore"] = raw
    result["graderRawCefr"] = result.get("overallCefr")
    result["estimatedScore"] = score
    result["overallCefr"] = cefr_from_score(score)
    return result


def reserve_prompt(task: str) -> str:
    prompt = build_prompt(task)
    return prompt + "\n\nReturn exactly this JSON object shape:\n" + json.dumps(GRADE_SCHEMA, ensure_ascii=False)


def scope_wrap(memory: str) -> list[str]:
    if shutil.which("systemd-run"):
        return ["systemd-run", "--user", "--scope", "--quiet", "-p", f"MemoryMax={memory}", "nice", "-n", "10"]
    return ["nice", "-n", "10"]


def run_copilot(prompt: str, job_dir: Path) -> dict:
    cmd = scope_wrap("1500M") + [
        COPILOT, "-p", prompt, "--model", "auto", "--no-ask-user", "--no-color",
        "--max-ai-credits", "30", "--allow-tool", "read",
    ]
    proc = subprocess.run(cmd, cwd=job_dir, capture_output=True, text=True, timeout=GRADE_TIMEOUT)
    (job_dir / "stderr.log").write_text(proc.stderr)
    (job_dir / "stdout.log").write_text(proc.stdout)
    if proc.returncode != 0:
        raise RuntimeError(f"copilot no pudo completar la corrección (rc={proc.returncode}). {proc.stderr.strip()[-600:]}")
    result = extract_grade(proc.stdout)
    if not isinstance(result, dict) or "criteria" not in result:
        raise RuntimeError("copilot no devolvió una corrección válida. " + proc.stdout.strip()[-600:])
    return result


def run_haiku(prompt: str, job_dir: Path) -> dict:
    cmd = scope_wrap("1500M") + [
        CLAUDE, "-p", prompt, "--model", "haiku", "--output-format", "json",
        "--permission-mode", "default", "--allowedTools", "Read",
    ]
    env = os.environ.copy()
    env["CLAUDE_CONFIG_DIR"] = str(Path.home() / ".claude-empresa")
    proc = subprocess.run(cmd, cwd=job_dir, capture_output=True, text=True, timeout=GRADE_TIMEOUT, env=env)
    (job_dir / "stderr.log").write_text(proc.stderr)
    if proc.returncode != 0:
        raise RuntimeError(f"claude con Haiku no pudo completar la corrección (rc={proc.returncode}). {proc.stderr.strip()[-600:]}")
    try:
        envelope = json.loads(proc.stdout)
    except Exception:
        raise RuntimeError("claude con Haiku no devolvió JSON válido. " + proc.stdout.strip()[-600:])
    result = extract_grade(envelope.get("result") or "")
    if not isinstance(result, dict) or "criteria" not in result:
        raise RuntimeError("claude con Haiku no devolvió una corrección válida.")
    return result


def run_reserve(job_id: str, task: str, job_dir: Path, t0: float, first: str = "copilot", only: bool = False) -> bool:
    prompt = reserve_prompt(task)
    if only:  # el usuario eligió este corrector: sin saltar a otro
        candidates = [first]
    elif first == "haiku" or ISE_GRADER == "haiku":
        candidates = ["haiku"]
    elif ISE_GRADER == "copilot":
        candidates = ["copilot"]
    elif first == "copilot" or ISE_GRADER == "auto":
        candidates = ["copilot", "haiku"]
    else:
        candidates = [first]

    errors = []
    for grader in candidates:
        try:
            append_log(job_id, f"Usando corrector de reserva: {grader}")
            update_job(job_id, grader=grader)
            result = run_copilot(prompt, job_dir) if grader == "copilot" else run_haiku(prompt, job_dir)
            try:
                result = check_result(result)
            except RuntimeError:
                if grader != "copilot":
                    raise
                append_log(job_id, "Copilot devolvió una corrección incompleta; repitiendo una vez")
                result = check_result(run_copilot(prompt, job_dir))
            result = align_to_agy(task, grader, result)
            elapsed = round(time.time() - t0, 1)
            model = "copilot:auto" if grader == "copilot" else "haiku"
            append_log(job_id, f"Corrección lista en {elapsed} s")
            update_job(job_id, status="done", result=result, elapsed=elapsed, model=model)
            return True
        except Exception as exc:
            errors.append(f"{grader}: {exc}")
            append_log(job_id, f"El corrector de reserva {grader} falló; probando el siguiente")
    update_job(job_id, status="error", error="; ".join(errors))
    return False


def run_grade(job_id: str, payload: dict) -> None:
    task = payload["task"]
    job_dir = JOBS_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)
    shutil.copy(RUBRICS / TASK_RUBRIC[task], job_dir / "rubric.txt")
    (job_dir / "task.json").write_text(json.dumps(payload.get("context", {}), ensure_ascii=False, indent=2))
    (job_dir / "response.txt").write_text(payload.get("response", ""))
    audio = [a for a in (payload.get("audio") or []) if isinstance(a, str) and re.fullmatch(r"[\w.-]+", a)
             and (AUDIO_DIR / a).is_file()]
    for a in audio:
        shutil.copy(AUDIO_DIR / a, job_dir / a)
    schema_path = job_dir / "schema.json"
    schema_path.write_text(json.dumps(GRADE_SCHEMA))

    forced = "agy" if audio else (payload.get("grader") if payload.get("grader") in {"agy", "copilot", "haiku"} else None)
    chosen = forced or pick_grader()
    if chosen != "agy":
        update_job(job_id, status="queued", log=[log_line("En cola: esperando a que termine la corrección anterior")])
        GRADE_SLOT.acquire()
        update_job(job_id, status="running", log=[log_line(f"Lanzando corrector de reserva ({chosen})")], live="", grader=chosen)
        t0 = time.time()
        try:
            run_reserve(job_id, task, job_dir, t0, first=chosen, only=bool(forced))
        finally:
            GRADE_SLOT.release()
        return

    # agy va en su propio scope de systemd (fuera del límite del servidor) y con prioridad baja.
    wrap = ["systemd-run", "--user", "--scope", "--quiet", "-p", f"MemoryMax={AGY_MEM}", "nice", "-n", "10"] \
        if shutil.which("systemd-run") else ["nice", "-n", "10"]
    # stream-json: cada evento de agy llega en vivo y se muestra en el panel de la web.
    cmd = wrap + [AGY, "--model", MODEL, "--output-format", "stream-json", "--json-schema", str(schema_path),
           "--print-timeout", f"{GRADE_TIMEOUT}s", "--sandbox", "--mode", "plan",
           "-p", build_prompt(task, audio=bool(audio))]
    update_job(job_id, status="queued", log=[log_line("En cola: esperando a que termine la corrección anterior")])
    GRADE_SLOT.acquire()
    update_job(job_id, status="running", log=[log_line("Lanzando Antigravity (" + MODEL + ")")], live="", grader="agy")
    t0 = time.time()
    proc = None
    retry = False
    try:
        proc = subprocess.Popen(cmd, cwd=job_dir, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, bufsize=1,
                                stdin=subprocess.DEVNULL, env=headless_env())
        killer = threading.Timer(GRADE_TIMEOUT + 60, proc.kill)
        killer.start()
        final_text, live, thinking = "", "", 0
        with (job_dir / "stream.jsonl").open("w") as raw:
            for line in proc.stdout:
                raw.write(line)
                try:
                    ev = json.loads(line)
                except Exception:
                    continue
                kind = ev.get("event")
                if kind == "result":
                    final_text = (ev.get("result") or {}).get("response") or ""
                    append_log(job_id, "Informe terminado")
                    continue
                st = ev.get("step_update") or {}
                if st.get("step_type") == "tool" and st.get("state") == "ACTIVE":
                    params = (st.get("tool_info") or {}).get("parameters") or {}
                    target = Path(str(params.get("Path") or params.get("path") or "")).name
                    what = {"rubric.txt": "la rating scale oficial", "task.json": "la tarea", "response.txt": "tu respuesta"}.get(target, target)
                    if re.search(r"\.(webm|ogg|wav|mp3)$", target): what = "tu grabación (escuchando)"
                    append_log(job_id, f"Leyendo {what}" if what else f"Usando {st.get('tool_name')}")
                elif st.get("step_type") == "agent_response":
                    if st.get("text_delta"):
                        live += st["text_delta"]
                        update_job(job_id, live=live[-4000:], chars=len(live))
                    usage = st.get("usage") or {}
                    if st.get("state") == "DONE" and usage.get("thinking_tokens"):
                        thinking += usage["thinking_tokens"]
                        append_log(job_id, f"Razonando sobre la rúbrica… ({thinking:,} tokens de razonamiento)".replace(",", "."))
        proc.wait()
        killer.cancel()
        err_txt = proc.stderr.read() if proc.stderr else ""
        (job_dir / "stderr.log").write_text(err_txt)
        result = extract_json(final_text) or extract_json(live)
        if not isinstance(result, dict) or "criteria" not in result:
            err = err_txt.strip()[-600:] or final_text.strip()[-600:]
            if "quota" in err.lower() or "RESOURCE_EXHAUSTED" in err:
                m = re.search(r"Resets in ([0-9hms ]+)", err)
                raise RuntimeError("Cuota de Antigravity agotada" + (f": se renueva en {m.group(1).strip()}." if m else ".")
                                   + " Tu respuesta está guardada: pulsa «Reintentar corrección» cuando se renueve.")
            if time.time() - t0 > GRADE_TIMEOUT + 50:
                raise RuntimeError(f"agy tardó más de {GRADE_TIMEOUT}s")
            raise RuntimeError(f"agy no devolvió una corrección válida (rc={proc.returncode}). {err}")
        result = score_from_bands(check_result(result))
        elapsed = round(time.time() - t0, 1)
        append_log(job_id, f"Corrección lista en {elapsed} s")
        update_job(job_id, status="done", result=result, elapsed=elapsed, model=f"agy:{MODEL}")
    except Exception as exc:  # noqa: BLE001
        if proc and proc.poll() is None:
            proc.kill()
        low = str(exc).lower()
        quota_error = "cuota de antigravity agotada" in low or "resource_exhausted" in low
        auth_error = "authentication" in low or "oauth" in low
        if auth_error:
            remember_quota(None)
        if (quota_error or auth_error) and ISE_GRADER != "agy" and not forced:
            append_log(job_id, "Antigravity sin cuota o con la sesión caducada: cambiando al corrector de reserva")
            run_reserve(job_id, task, job_dir, t0, first="copilot")
        # Una respuesta mal formada de agy suele ser puntual: se reintenta una vez sola.
        elif "no devolvió una corrección válida" in str(exc) and not payload.get("_retried"):
            retry = True
        else:
            update_job(job_id, status="error", error=str(exc))
    finally:
        GRADE_SLOT.release()
    if retry:
        payload["_retried"] = True
        append_log(job_id, "Antigravity devolvió una respuesta incompleta: reintentando una vez…")
        run_grade(job_id, payload)


def log_line(text: str) -> dict:
    return {"t": time.strftime("%H:%M:%S"), "text": text}


def append_log(job_id: str, text: str) -> None:
    with JOBS_LOCK:
        log = JOBS[job_id].setdefault("log", [])
        log.append(log_line(text))
        del log[:-40]
    update_job(job_id)


def update_job(job_id: str, **fields) -> None:
    with JOBS_LOCK:
        JOBS[job_id].update(fields)
        JOBS[job_id]["updated"] = time.time()
    (JOBS_DIR / job_id / "job.json").write_text(json.dumps(JOBS[job_id], ensure_ascii=False, indent=2))


# --------------------------------------------------------------------------- whisper


def gpu_free_mb() -> int:
    try:
        out = subprocess.run(["nvidia-smi", "--query-gpu=memory.free", "--format=csv,noheader,nounits"],
                             capture_output=True, text=True, timeout=5).stdout
        return int(out.split()[0])
    except Exception:  # noqa: BLE001
        return 0


def get_whisper():
    global _WHISPER
    with _WHISPER_LOCK:
        if _WHISPER is None:
            from faster_whisper import WhisperModel  # type: ignore
            threads = int(os.environ.get("ISE_THREADS", "2"))  # nunca todos los núcleos
            if WHISPER_DEVICE in ("cuda", "auto") and gpu_free_mb() >= 1400:
                try:
                    # ctranslate2 busca cuBLAS 12; viene en el paquete pip nvidia-cublas-cu12 del entorno.
                    import ctypes, glob as _glob
                    for lib in ("libcublasLt.so.12", "libcublas.so.12"):
                        for f in _glob.glob(str(Path(sys.prefix) / "lib/python3*/site-packages/nvidia/cublas/lib" / lib)):
                            ctypes.CDLL(f, mode=ctypes.RTLD_GLOBAL)
                    _WHISPER = WhisperModel(WHISPER_MODEL, device="cuda", compute_type="int8_float16", local_files_only=True)
                    import numpy as np
                    list(_WHISPER.transcribe(np.zeros(16000, np.float32), language="en")[0])  # falla aquí si faltan libs CUDA
                    sys.stderr.write(f"[whisper] {WHISPER_MODEL} en GPU\n")
                except Exception as exc:  # noqa: BLE001
                    sys.stderr.write(f"[whisper] GPU no disponible ({exc}); uso CPU\n")
                    _WHISPER = None
            if _WHISPER is None:
                name = WHISPER_CPU_MODEL if WHISPER_DEVICE != "cpu" else WHISPER_MODEL
                # Primero el modelo ya descargado, sin tocar la red: en redes que bloquean IPv6 o Hugging Face
                # la comprobación de versión se queda colgada y la transcripción nunca empieza.
                try:
                    _WHISPER = WhisperModel(name, device="cpu", compute_type="int8", cpu_threads=threads, local_files_only=True)
                except Exception:
                    _WHISPER = WhisperModel("small.en", device="cpu", compute_type="int8", cpu_threads=threads, local_files_only=True)
                sys.stderr.write(f"[whisper] {name} en CPU\n")
        return _WHISPER


def transcribe(data: bytes, suffix: str, prompt: str = "") -> dict:
    # Se guarda cada grabación para poder volver a transcribirla o revisarla.
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    saved = AUDIO_DIR / (time.strftime("%Y%m%d-%H%M%S-") + uuid.uuid4().hex[:6] + suffix)
    saved.write_bytes(data)
    path = str(saved)
    if True:
        # Decodificar con ffmpeg (evita incompatibilidades de PyAV): 16 kHz mono float32.
        import numpy as np
        raw = subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-threads", "1", "-i", path,
                              "-f", "s16le", "-ac", "1", "-ar", "16000", "-"],
                             capture_output=True, check=True).stdout
        audio = np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0
        model = get_whisper()
        # La pregunta como contexto: acierta más con el vocabulario del tema.
        # condition_on_previous_text=False evita que repita o "arregle" frases.
        segments, info = model.transcribe(audio, language="en", vad_filter=True, beam_size=5,
                                          initial_prompt=(prompt[:400] or None),
                                          condition_on_previous_text=False)
        text = " ".join(s.text.strip() for s in segments).strip()
        return {"text": text, "duration": round(info.duration, 1), "audio": saved.name}


def whisper_available() -> bool:
    try:
        import faster_whisper  # noqa: F401
        return True
    except Exception:
        return False


# --------------------------------------------------------------------------- http


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(SITE), **kwargs)

    def log_message(self, fmt, *args):  # menos ruido: solo API
        if "/api/" in (self.path or ""):
            sys.stderr.write("[api] " + (fmt % args) + "\n")

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _json(self, obj, status=200):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _body(self) -> bytes:
        n = int(self.headers.get("Content-Length") or 0)
        return self.rfile.read(n) if n else b""

    def do_GET(self):
        if self.path in ("/", "/index.html"):
            self.send_response(HTTPStatus.FOUND)
            self.send_header("Location", "/ise-digital/")
            self.end_headers()
            return
        if self.path == "/api/quota":
            pct = agy_remaining_pct()
            return self._json({"agy": pct, "min": ISE_AGY_MIN_PCT,
                               "auto": "agy" if pct is not None and pct >= ISE_AGY_MIN_PCT else "copilot"})
        if self.path == "/api/health":
            return self._json({
                "local": True,
                "agy": bool(AGY and Path(AGY).exists()),
                "model": MODEL,
                "whisper": whisper_available(),
            })
        if self.path.startswith("/api/job/"):
            job_id = self.path.rsplit("/", 1)[-1]
            with JOBS_LOCK:
                job = JOBS.get(job_id)
            return self._json(job or {"status": "unknown"}, 200 if job else 404)
        if self.path == "/api/history":
            items = []
            if HISTORY.exists():
                for line in HISTORY.read_text().splitlines():
                    try:
                        items.append(json.loads(line))
                    except Exception:
                        pass
            return self._json(items)
        return super().do_GET()

    def do_POST(self):
        if self.path == "/api/grade":
            try:
                payload = json.loads(self._body())
            except Exception:
                return self._json({"error": "JSON inválido"}, 400)
            if payload.get("task") not in TASK_RUBRIC:
                return self._json({"error": "task desconocida"}, 400)
            if not (payload.get("response") or "").strip():
                return self._json({"error": "respuesta vacía"}, 400)
            job_id = time.strftime("%Y%m%d-%H%M%S-") + uuid.uuid4().hex[:6]
            with JOBS_LOCK:
                JOBS[job_id] = {"id": job_id, "status": "running", "task": payload["task"],
                                "started": time.time()}
            threading.Thread(target=run_grade, args=(job_id, payload), daemon=True).start()
            return self._json({"jobId": job_id})
        if self.path == "/api/transcribe":
            ctype = self.headers.get("Content-Type", "audio/webm")
            suffix = ".ogg" if "ogg" in ctype else ".wav" if "wav" in ctype else ".mp3" if "mpeg" in ctype else ".webm"
            if self.headers.get("X-No-Transcribe") == "1":  # vía Antigravity: solo guardar el audio
                AUDIO_DIR.mkdir(parents=True, exist_ok=True)
                name = time.strftime("%Y%m%d-%H%M%S-") + uuid.uuid4().hex[:6] + suffix
                (AUDIO_DIR / name).write_bytes(self._body())
                return self._json({"text": "", "audio": name})
            try:
                from urllib.parse import unquote
                prompt = unquote(self.headers.get("X-Prompt", ""))
                return self._json(transcribe(self._body(), suffix, prompt))
            except Exception as exc:  # noqa: BLE001
                return self._json({"error": f"Whisper falló: {exc}"}, 500)
        if self.path == "/api/history":
            try:
                item = json.loads(self._body())
            except Exception:
                return self._json({"error": "JSON inválido"}, 400)
            item.setdefault("ts", time.strftime("%Y-%m-%dT%H:%M:%S"))
            DATA_DIR.mkdir(parents=True, exist_ok=True)
            with HISTORY.open("a") as f:
                f.write(json.dumps(item, ensure_ascii=False) + "\n")
            return self._json({"ok": True})
        return self._json({"error": "not found"}, 404)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=int(os.environ.get("ISE_PORT", "8765")))
    ap.add_argument("--host", default="127.0.0.1")
    args = ap.parse_args()
    JOBS_DIR.mkdir(parents=True, exist_ok=True)
    srv = ThreadingHTTPServer((args.host, args.port), Handler)
    print(f"ISE Digital simulator → http://{args.host}:{args.port}/ise-digital/  (grader: {MODEL})", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
