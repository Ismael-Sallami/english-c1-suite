// Audio del simulador: reproducción (MP3 pregenerados con Kokoro o, si faltan, voz del navegador)
// y grabación de micrófono para Speaking.

import { getJSON, store } from "./util.js?v=202612230142";

// Volumen global (1 = 100 %, hasta 2,5 = 250 % con amplificación Web Audio).
// Por defecto 1: con 1.6 la señal saturaba (clipping) y sonaba rara o "cortada".
export const getVolume = () => Number(store.get("volume", 1)) || 1;
export function setVolume(v) { store.set("volume", v); if (_gain) _gain.gain.value = v; }
let _ctx = null, _gain = null;
function boost(audioEl) {
  try {
    _ctx = _ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (_ctx.state === "suspended") _ctx.resume();
    if (!_gain) {
      // Limitador tras la ganancia: si subes el volumen, comprime los picos en vez de recortarlos.
      const lim = _ctx.createDynamicsCompressor();
      lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.1;
      _gain = _ctx.createGain(); _gain.connect(lim); lim.connect(_ctx.destination);
    }
    _gain.gain.value = getVolume();
    _ctx.createMediaElementSource(audioEl).connect(_gain);
  } catch { audioEl.volume = Math.min(1, getVolume()); }
}

let manifest = null;
async function getManifest() {
  if (manifest) return manifest;
  try { manifest = await getJSON("audio/manifest.json"); } catch { manifest = {}; }
  return manifest;
}

const durCache = new Map();
/**
 * Duración estimada o real (en segundos) de un clip del manifest.
 * Si manifest.json incluye duración o el navegador carga metadatos MP3, usa ese valor;
 * si no, estima a partir del número de palabras a ~140 ppm.
 */
export async function audioDuration(key, fallbackWords = 0) {
  if (durCache.has(key)) return durCache.get(key);
  const fallback = () => (fallbackWords > 0 ? (fallbackWords / 140) * 60 : 0);
  const m = await getManifest();
  const entry = m[key];
  if (!entry) return fallback();
  if (typeof entry === "object" && typeof entry.duration === "number" && isFinite(entry.duration)) {
    durCache.set(key, entry.duration);
    return entry.duration;
  }
  const src = typeof entry === "string" ? entry : entry.file || entry.src;
  if (!src || typeof Audio === "undefined") return fallback();
  const dur = await new Promise((resolve) => {
    const a = new Audio();
    let done = false;
    const finish = (v) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      a.onloadedmetadata = a.onerror = null;
      try { a.src = ""; } catch { /* nada */ }
      resolve(v);
    };
    const timer = setTimeout(() => finish(null), 1500);
    a.preload = "metadata";
    a.onloadedmetadata = () => finish(a.duration && isFinite(a.duration) ? a.duration : null);
    a.onerror = () => finish(null);
    a.src = `audio/${src}`;
  });
  const out = dur != null ? dur : fallback();
  durCache.set(key, out);
  return out;
}

let stream = null; // micrófono (se cierra en abortAll)
let current = null; // { stop(), el? }
let currentRec = null; // MediaRecorder en curso

// ---------------------------------------------------------------- pausa (práctica y modo estudio)
let pausedAt = null, pausedTotal = 0;
/** Tiempo que no cuenta las pausas: lo usan las cuentas atrás y la grabación. */
const activeNow = () => performance.now() - pausedTotal - (pausedAt != null ? performance.now() - pausedAt : 0);
export const isPaused = () => pausedAt != null;
export function pauseAll() {
  if (pausedAt != null) return;
  pausedAt = performance.now();
  try { current?.el?.pause(); } catch { /* nada */ }
  try { window.speechSynthesis && speechSynthesis.pause(); } catch { /* nada */ }
  try { if (currentRec?.state === "recording") currentRec.pause(); } catch { /* nada */ }
}
export function resumeAll() {
  if (pausedAt == null) return;
  pausedTotal += performance.now() - pausedAt;
  pausedAt = null;
  try { current?.el && !current.el.ended && current.el.play(); } catch { /* nada */ }
  try { window.speechSynthesis && speechSynthesis.resume(); } catch { /* nada */ }
  try { if (currentRec?.state === "paused") currentRec.resume(); } catch { /* nada */ }
}

// ---------------------------------------------------------------- cancelación al cambiar de ruta
let gen = 0;
const abortFns = new Set();
/** Generación actual: sube cada vez que se cambia de ruta. */
export const getGen = () => gen;
/** Registra un callback que se ejecuta una sola vez en el próximo cambio de ruta. */
export function onAbort(fn) { abortFns.add(fn); return () => abortFns.delete(fn); }
/**
 * Cancela todo lo que esté en curso (flujos de examen, audio, grabación, pausa) al cambiar de ruta:
 * para la grabación y cierra las pistas del micrófono, para el audio, quita la pausa y limpia los modales.
 */
export function abortAll() {
  gen++;
  const fns = [...abortFns];
  abortFns.clear();
  fns.forEach((f) => { try { f(); } catch { /* nada */ } });
  try { if (currentRec && currentRec.state !== "inactive") currentRec.stop(); } catch { /* nada */ }
  currentRec = null;
  try { stream?.getTracks().forEach((t) => t.stop()); } catch { /* nada */ }
  stream = null;
  stopAudio();
  pausedAt = null; pausedTotal = 0;
  const modal = document.getElementById("modal-root");
  if (modal) modal.innerHTML = "";
}

export function stopAudio() {
  if (current) { try { current.stop(); } catch { /* nada */ } current = null; }
  try { window.speechSynthesis && speechSynthesis.cancel(); } catch { /* nada */ }
}

/**
 * Reproduce un clip. key = "exam-1/listening-1" etc. lines = [{speaker,text}], speakers = [{name,voice}].
 * onProgress(0..1). Resuelve al terminar.
 */
export async function play(key, lines, speakers = [], onProgress = () => {}) {
  stopAudio();
  const m = await getManifest();
  if (m[key]) return playFile(`audio/${m[key]}`, onProgress);
  return speakLines(lines, speakers, onProgress);
}

function playFile(src, onProgress) {
  return new Promise((resolve) => {
    const a = new Audio(src);
    boost(a);
    let stopped = false, finished = false, watchdog = null;
    const finish = () => { if (finished) return; finished = true; clearTimeout(watchdog); onProgress(1); resolve(); };
    current = { el: a, stop() { stopped = true; a.pause(); finish(); } };
    a.addEventListener("pause", () => clearTimeout(watchdog));
    a.addEventListener("timeupdate", () => a.duration && onProgress(a.currentTime / a.duration));
    a.addEventListener("ended", () => { if (!stopped) finish(); });
    a.addEventListener("error", () => finish());
    // Red de seguridad: si el navegador no emite "ended", se da por terminado por duración.
    a.addEventListener("playing", () => {
      clearTimeout(watchdog);
      if (a.duration && isFinite(a.duration)) watchdog = setTimeout(finish, ((a.duration - a.currentTime) / (a.playbackRate || 1)) * 1000 + 4000);
    });
    a.play().catch(() => {
      // Autoplay bloqueado: pedir un clic.
      const b = document.createElement("button");
      b.className = "next-btn"; b.textContent = "▶ Play audio";
      Object.assign(b.style, { position: "fixed", left: "50%", top: "45%", transform: "translateX(-50%)", zIndex: 300 });
      b.onclick = () => { b.remove(); a.play(); };
      document.body.appendChild(b);
    });
  });
}

// ---------------------------------------------------------------- Web Speech (respaldo)

function voices() {
  return new Promise((resolve) => {
    if (!("speechSynthesis" in window)) return resolve([]);
    const v = speechSynthesis.getVoices();
    if (v.length) return resolve(v);
    speechSynthesis.onvoiceschanged = () => resolve(speechSynthesis.getVoices());
    setTimeout(() => resolve(speechSynthesis.getVoices()), 1200);
  });
}

const FEMALE = /female|woman|zira|susan|hazel|libby|sonia|jenny|aria|samantha|karen|moira|tessa|serena|kate|fiona|victoria|google uk english female|google us english/i;
const MALE = /male|man|george|ryan|guy|daniel|david|mark|james|alex|fred|oliver|arthur|google uk english male/i;

async function voiceMap(speakers) {
  const all = (await voices()).filter((v) => /^en[-_]/i.test(v.lang));
  const fem = all.filter((v) => FEMALE.test(v.name) && !/\bmale\b/i.test(v.name.replace(/female/i, "")));
  const mal = all.filter((v) => MALE.test(v.name) && !/female/i.test(v.name));
  const map = {};
  let fi = 0, mi = 0;
  for (const s of speakers) {
    const pool = s.voice === "female" ? (fem.length ? fem : all) : (mal.length ? mal : all);
    const idx = s.voice === "female" ? fi++ : mi++;
    map[s.name] = { voice: pool[idx % Math.max(1, pool.length)], pitch: s.voice === "female" ? 1.1 : 0.85 };
  }
  return map;
}

async function speakLines(lines, speakers, onProgress) {
  if (!("speechSynthesis" in window) || !lines?.length) return;
  const map = await voiceMap(speakers.length ? speakers : [{ name: "_", voice: "female" }]);
  const total = lines.reduce((n, l) => n + l.text.length, 0) || 1;
  let done = 0, stopped = false;
  current = { stop() { stopped = true; speechSynthesis.cancel(); } };
  for (const line of lines) {
    if (stopped) break;
    await new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(line.text);
      const v = map[line.speaker] || Object.values(map)[0];
      if (v?.voice) { u.voice = v.voice; u.lang = v.voice.lang; } else u.lang = "en-GB";
      u.pitch = v?.pitch ?? 1; u.rate = 0.98; u.volume = 1;
      // Red de seguridad: si el navegador no emite onend (sin voces, pestaña en segundo plano), seguir igualmente.
      const guard = setTimeout(resolve, 2500 + line.text.length * 90);
      u.onend = u.onerror = () => { clearTimeout(guard); resolve(); };
      speechSynthesis.speak(u);
    });
    done += line.text.length;
    onProgress(done / total);
  }
}

/** Frase suelta de la presentadora (Lexis) o de un interlocutor. */
export function say(key, text, voice = "female", onProgress) {
  return play(key, [{ speaker: "Lexis", text }], [{ name: "Lexis", voice }], onProgress);
}

// ---------------------------------------------------------------- grabación

export async function micReady() {
  // Si el micro se quedó colgado (cambio de dispositivo, Bluetooth, otra app), se vuelve a pedir.
  const tr = stream?.getAudioTracks()[0];
  if (stream && tr && tr.readyState === "live" && !tr.muted && tr.enabled) return true;
  if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true } });
    return true;
  } catch { return false; }
}

/** Graba `seconds` segundos. onTick(restante). Devuelve {blob, url, seconds}. Se puede cortar con .stop(). */
export function record(seconds, onTick = () => {}) {
  let stopFn;
  const g0 = gen;
  const promise = new Promise(async (resolve) => {
    const ok = await micReady();
    if (g0 !== gen) { resolve({ blob: null, url: null, seconds: 0, error: "aborted" }); return; }
    if (!ok) { resolve({ blob: null, url: null, seconds: 0, error: "mic" }); return; }
    const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"].find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || "";
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const t0 = activeNow();
    let timer;
    currentRec = rec;
    rec.onstop = () => {
      clearInterval(timer);
      const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
      currentRec = null;
      // Opus de voz ocupa ~12-16 KB/s; muy por debajo = el micro dejó de mandar audio a mitad (grabación cortada).
      const secs = (activeNow() - t0) / 1000;
      if (secs > 8 && blob.size / secs < 6000) {
        console.warn("[rec] grabación sospechosa", blob.size, secs);
        const w = document.createElement("div");
        w.textContent = "⚠ Esta grabación ha salido cortada (el micrófono dejó de enviar audio). Revisa el micro y repite la respuesta.";
        w.style.cssText = "position:fixed;left:50%;top:14px;transform:translateX(-50%);background:#b91c1c;color:#fff;padding:10px 16px;border-radius:10px;z-index:99999;font-weight:600;max-width:90%";
        document.body.appendChild(w); setTimeout(() => w.remove(), 9000);
        stream?.getTracks().forEach((t) => t.stop()); stream = null; // la próxima grabación pide el micro de nuevo
      }
      resolve({ blob, url: URL.createObjectURL(blob), seconds: Math.round((activeNow() - t0) / 1000) });
    };
    rec.start();
    timer = setInterval(() => {
      const left = seconds - (activeNow() - t0) / 1000;
      onTick(Math.max(0, left));
      if (left <= 0 && rec.state !== "inactive") rec.stop();
    }, 200);
    stopFn = () => rec.state !== "inactive" && rec.stop();
  });
  promise.stop = () => stopFn && stopFn();
  return promise;
}

/** Cuenta atrás visual sin grabar (tiempo de preparación). */
export function countdown(seconds, onTick = () => {}) {
  let skip = false;
  const g0 = gen;
  const p = new Promise((resolve) => {
    const t0 = activeNow();
    const timer = setInterval(() => {
      const left = seconds - (activeNow() - t0) / 1000;
      if (g0 === gen) onTick(Math.max(0, left));
      if (left <= 0 || skip || g0 !== gen) { clearInterval(timer); resolve(); }
    }, 200);
  });
  p.skip = () => { skip = true; };
  return p;
}

/** Tono corto antes de la grabación de Listening ("The recording will begin after the tone"). */
export function beep(ms = 450, freq = 880) {
  return new Promise((resolve) => {
    try {
      _ctx = _ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (_ctx.state === "suspended") _ctx.resume();
      const o = _ctx.createOscillator(), g = _ctx.createGain();
      o.frequency.value = freq; g.gain.value = 0.18 * getVolume();
      o.connect(g); g.connect(_ctx.destination); o.start(); o.stop(_ctx.currentTime + ms / 1000);
      o.onended = () => resolve();
      setTimeout(resolve, ms + 400); // si el AudioContext está suspendido, onended no llega
    } catch { resolve(); }
  });
}

/** Nivel del micrófono (0..1) en tiempo real para el monitor "Audio Capture". Devuelve stop(). */
export function micLevel(cb) {
  let raf = null, an = null;
  try {
    if (!stream) return () => {};
    _ctx = _ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (_ctx.state === "suspended") _ctx.resume();
    an = _ctx.createAnalyser(); an.fftSize = 512;
    const src = _ctx.createMediaStreamSource(stream); src.connect(an);
    const buf = new Uint8Array(an.fftSize);
    const loop = () => {
      an.getByteTimeDomainData(buf);
      let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
      cb(Math.min(1, peak / 64));
      raf = requestAnimationFrame(loop);
    };
    loop();
    const stop = () => { cancelAnimationFrame(raf); try { src.disconnect(); } catch { /* nada */ } window.removeEventListener("hashchange", stop); };
    window.addEventListener("hashchange", stop);
    return stop;
  } catch { return () => {}; }
}
