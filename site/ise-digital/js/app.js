// ISE Digital Simulator · router, portada, modo práctica, examen completo, revisión e historial.

import { $, $$, esc, paras, fmtTime, wordCount, health, loadExam, loadExamIndex, saveAttempt, loadHistory, scaled, cefrFromScore, store, toast, sleep, daysToExam } from "./util.js?v=202612230142";
import { fingerprint, chrome, Clock, TimeUp, Aborted, L_INST, runLevelling, runReading, runListening, runWriting, runSpeaking, writingContext, speakingContext } from "./exam.js?v=202612230142";
import { startGrade, processRecordings, audioOf, wordDiffHTML, markingScreen, feedbackHTML, noServerHTML, gradeAndShow, copyCheck, taskLabel, modelAnswerHTML, selfAssessHTML, wireSelfAssess, recordingsHTML } from "./grading.js?v=202612230142";
import { grammarHome, grammarTopic, grammarQuiz } from "./grammar.js?v=202612230142";
import { stopAudio, abortAll, audioDuration } from "./audio.js?v=202612230142";
import { talkHome, talkTopic, talkRehearse } from "./talk.js?v=202612230142";
import { progressMap } from "./map.js?v=202612230142";
import { statsHTML } from "./stats.js?v=202612230142";
import { vocabPage, applyGlossary } from "./gloss.js?v=202612230142";
import { cheatPage, speakCheatPage, upgradesPage } from "./cheat.js?v=202612230142";

const MODULES = [
  { id: "levelling", name: "Levelling", tasks: [] },
  { id: "speaking", name: "Speaking", tasks: [["t1", "T1 Questions"], ["t2", "T2 Talk"], ["t3", "T3 Interacting"], ["t4", "T4 Summarising"]] },
  { id: "listening", name: "Listening", tasks: [["1", "Conversation"], ["2", "Discussion"], ["3", "Talk 1"], ["4", "Talk 2"]] },
  { id: "reading", name: "Reading", tasks: [["1", "Single 1"], ["2", "Single 2"], ["3", "Paired 1"], ["4", "Paired 2"]] },
  { id: "writing", name: "Writing", tasks: [["t1", "T1 Online"], ["t2", "T2 Sources"]] },
];

// ---------------------------------------------------------------- router

async function route() {
  // Cambio de ruta: corta cualquier flujo en curso (speaking, listening), la grabación y el audio, y limpia modales y pausa.
  abortAll();
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  try {
    if (!parts.length) return hub();
    if (parts[0] === "practice") return practice(parts[1], parts[2], parts[3]);
    if (parts[0] === "mock") return mock(parts[1]);
    if (parts[0] === "grammar") {
      if (!parts[1]) return grammarHome();
      if (parts[1] === "mix" || parts[1] === "review") return grammarQuiz(parts[1]);
      return grammarTopic(parts[1]);
    }
    if (parts[0] === "map") return progressMap();
    if (parts[0] === "mis") return myPage(parts[1]);
    if (parts[0] === "vocab") return vocabPage();
    if (parts[0] === "cheat") return parts[1] === "speaking" ? speakCheatPage() : parts[1] === "mejoras" ? upgradesPage() : cheatPage();
    if (parts[0] === "correct") return correctPage(parts[1], (parts[2] || "t1").split("?")[0]);
    if (parts[0] === "talk") {
      if (!parts[1]) return talkHome();
      if (parts[2] === "rehearse") return talkRehearse(decodeURIComponent(parts[1]));
      return talkTopic(decodeURIComponent(parts[1]));
    }
    if (parts[0] === "history") return history(parts[1]);
    if (parts[0].split("?")[0] === "oficial") return oficialPage();
    return hub();
  } catch (e) {
    console.error(e);
    $("#app").innerHTML = `<div class="wrap"><div class="notice">Error: ${esc(e.message)}</div><p style="margin-top:12px"><a class="btn" href="#/">Inicio</a></p></div>`;
  }
}
// Corrección de la copia local del examen oficial (local-oficial/hook.js deja las respuestas en localStorage).
const OFI_LABEL = {
  "5027P61669": "Question 1", "5027P61670": "Question 2", "5027P61671": "Question 3 (follow-up)",
  "5027P63378": "Prepared talk", "5027P63379": "Talk follow-up question",
  "5027P61672": "Response to partner", "5027P61673": "Response after new information", "5027P61674": "Extra",
  "5027P61675": "Summary", "5027P61676": "Summary", "5027P61677": "Follow-up question",
};
const OFI_PART = { levelling: "Levelling", speaking: "Speaking", listening: "Listening", reading: "Reading", writing: "Writing" };
const OFI_TIMES = { "speaking-t1": "3 questions, 30 s each", "speaking-t2": "2 min talk + 30 s follow-up", "speaking-t3": "15 s to think, 1 min to respond, then 30 s after new information", "speaking-t4": "30 s to think, 1 min summary, 1 min follow-up", "writing-t1": "5 minutes, about 70 words (max 90)", "writing-t2": "35 minutes, about 250 words (max 300)" };
async function oficialPage({ regrade = false } = {}) {
  let b = null;
  try { b = JSON.parse(localStorage.getItem("ise-oficial-bundle") || "null"); } catch { b = null; }
  const exam = { id: "oficial-c1c2", title: "Examen oficial de ejemplo C1-C2 (copia local)" };
  if (!b) {
    $("#app").innerHTML = `<div class="wrap stack"><h1>${esc(exam.title)}</h1><div class="notice">No hay respuestas guardadas. Haz el examen en <a href="/oficial/ISE-Digital/example-c1-c2/launch_html_delivery.html" target="_blank">la copia local</a> y pulsa el botón «Corregir con IA» (abajo a la izquierda).</div><a class="btn" href="#/">Inicio</a></div>`;
    return;
  }
  const items = [];
  for (const t of ["speaking-t1", "speaking-t2", "speaking-t3", "speaking-t4"]) {
    const recs = (b.speaking || []).filter((r) => r.task === t);
    if (!recs.some((r) => (r.text || "").trim())) continue;
    const response = recs.map((r) => `[${OFI_LABEL[r.id] || r.id}] (spoke ${r.seconds || 0}s)\n${r.text || "(no speech detected)"}`).join("\n\n");
    const screens = [...new Set(recs.map((r) => r.screen).filter(Boolean))];
    items.push({ task: t, response, context: { exam: "Trinity ISE Digital official C1-C2 example test", task: taskLabel(t), timing: OFI_TIMES[t], screensShownToCandidate: screens, note: "Prompts were spoken by the examiner; screen text is what the candidate saw. Responses are Whisper transcripts." } });
  }
  for (const w of b.writing || []) {
    if (!(w.text || "").trim()) continue;
    items.push({ task: w.task, response: w.text, context: { exam: "Trinity ISE Digital official C1-C2 example test", task: taskLabel(w.task), timing: OFI_TIMES[w.task], screenShownToCandidate: w.screen } });
  }
  const when = new Date(b.ts).toLocaleString("es-ES");
  const obj = b.objective || {};
  // Clave local (local-oficial/keys.json, no se sube): repuntúa intentos guardados con claves antiguas.
  try {
    const keys = await (await fetch("/oficial/keys.json", { cache: "no-store" })).json();
    const norm = (x) => String(x || "").toLowerCase().replace(/[^a-z]/g, "");
    for (const o of Object.values(obj)) {
      for (const it of o.items) if (keys[it.id]) { it.key = keys[it.id]; it.ok = !!it.chosen && norm(it.chosen).startsWith(norm(it.key).slice(0, 25)); }
      const sc = o.items.filter((x) => x.ok !== null);
      o.correct = sc.filter((x) => x.ok).length; o.total = sc.length; o.unscored = o.items.length - sc.length;
    }
  } catch { /* sin clave local: se usa la guardada */ }
  const objHTML = ["levelling", "listening", "reading"].filter((k) => obj[k]).map((k) => {
    const o = obj[k];
    const pct = o.total ? Math.round((100 * o.correct) / o.total) : 0;
    const wrong = o.items.filter((x) => x.ok === false || (x.ok === null && x.chosen));
    return `<section class="card"><h2>${OFI_PART[k]}: ${o.correct}/${o.total} correctas (${pct} %)</h2>
      ${k !== "levelling" && o.items.some((x) => x.text) ? `<p class="small">${[1, 2, 3, 4].map((t) => { const its = o.items.filter((x) => x.text === t && x.ok !== null); if (!its.length) return ""; const done = its.some((x) => x.chosen); return `Texto ${t}: ${done ? `<b>${its.filter((x) => x.ok).length}/${its.length}</b>` : '<span class="muted">sin hacer</span>'}`; }).filter(Boolean).join(" · ")}</p>` : ""}
      <p class="muted">${o.answered} respondidas${o.unscored ? ` · ${o.unscored} sin clave` : ""}. ${k === "levelling" ? "Clave resuelta a mano (Trinity no la publica)." : k === "listening" ? "Clave oficial de Trinity; Listening 4 resuelto con la transcripción del audio (la clave publicada no coincide con esta demo)." : "Clave oficial de Trinity."}</p>
      ${wrong.length ? `<details open><summary>Fallos y dudas (${wrong.length})</summary><ol>${wrong.map((x) => `<li><div class="small muted">${esc((x.screen || "").split(/Available answer options/i)[0].replace(/\s+/g, " ").trim().slice(0, 260))}</div>Tu respuesta: <b>${esc(x.chosen || "(sin responder)")}</b>${x.key ? `<br>Correcta: <b>${esc(x.key)}</b>` : ""}</li>`).join("")}</ol></details>` : "<p>¡Sin fallos!</p>"}</section>`;
  }).join("");
  // Las partes objetivas se apuntan una vez en el Historial (Levelling, Listening y Reading del oficial).
  b.saved = b.saved || {};
  for (const k of ["levelling", "listening", "reading"]) {
    const o = obj[k];
    if (!o || !o.total) continue;
    // Listening/Reading: una entrada por texto, solo los textos que has contestado (hacer solo el texto 1
    // no hunde la nota del módulo). Levelling (o intentos antiguos sin texto): el bloque entero.
    const groups = {};
    for (const it of o.items) if (it.ok !== null) (groups[k !== "levelling" && it.text ? it.text : ""] ||= []).push(it);
    for (const [t, its] of Object.entries(groups)) {
      if (!its.some((x) => x.chosen)) continue;
      const correct = its.filter((x) => x.ok).length, total = its.length;
      const key = t ? `${k}-${t}` : k, sig = `${correct}/${total}`;
      if (b.saved[key] === sig || (!t && b.saved[k] === true)) continue;
      const score = scaled(correct, total);
      // id fijo por intento y parte: si la nota cambia (clave corregida, parte rehecha) se sobrescribe.
      await saveAttempt({ id: `ofi-${b.ts}-${key}`, ts: new Date(b.ts).toISOString(), kind: "auto", examId: "oficial-c1c2", module: k, part: t, correct, total, score, cefr: cefrFromScore(score) });
      b.saved[key] = sig;
    }
    localStorage.setItem("ise-oficial-bundle", JSON.stringify(b));
  }
  if (!items.length && !objHTML) {
    $("#app").innerHTML = `<div class="wrap stack"><h1>${esc(exam.title)}</h1><div class="notice">Las respuestas del ${esc(when)} no tienen texto (¿micro sin permiso o Whisper sin respuesta?).</div><a class="btn" href="#/">Inicio</a></div>`;
    return;
  }
  // Solo se corrige lo que aún no tiene nota (cada parte se corrige al terminarla); «Reintentar» repite lo fallido.
  const prev = b.results || { ok: [], failed: [] };
  // Correcciones mal formadas guardadas antes del arreglo (sin bandas): se repiten.
  prev.ok = prev.ok.filter((r) => Array.isArray(r.result?.criteria) && r.result.criteria.length);
  const same = (r, it) => r.task === it.task && r._resp === it.response;
  const todo = items.filter((it) => !prev.ok.some((r) => same(r, it)) && (regrade || !prev.failed.some((r) => same(r, it))));
  let ok = prev.ok.filter((r) => items.some((it) => same(r, it))), failed = prev.failed.filter((r) => items.some((it) => same(r, it)) && !todo.some((t) => t.task === r.task));
  if (todo.length) {
    const res = await gradeNow(exam, todo, "Corrigiendo el examen oficial");
    const tag = (r) => ({ ...r, _resp: (todo.find((t) => t.task === r.task) || {}).response });
    ok = [...ok, ...res.ok.map(tag)]; failed = [...failed, ...res.failed.map(tag)];
    b.results = { ok, failed };
    localStorage.setItem("ise-oficial-bundle", JSON.stringify(b));
  }
  const partsDone = (b.parts || []).map((k) => OFI_PART[k] || k).join(", ");
  $("#app").innerHTML = `<div class="wrap stack">
    <div class="topbar"><a class="brand" href="#/"><span class="brand-mark">ISE</span>Examen oficial (local)</a><div class="top-actions"><a class="btn small ghost" href="#/history">Historial</a><a class="btn small" href="#/">Inicio</a></div></div>
    <h1>${esc(exam.title)}</h1><p class="muted">Intento del ${esc(when)}${partsDone ? ` · partes terminadas: ${esc(partsDone)}` : ""}. Speaking y Writing con la misma nota calibrada que el simulador.</p>
    ${failed.length ? `<div class="notice">${failed.length} tarea(s) sin corregir: ${esc(failed[0].error || "")}</div><button class="btn primary" id="retry">Reintentar</button>` : ""}
    ${objHTML}
    ${ok.length || failed.length ? gradedSections([...ok, ...failed]) : ""}
    ${ok.length || failed.length ? `<div><button class="btn" id="regrade-all">↻ Corregir Speaking y Writing de nuevo</button></div>` : ""}
    <a class="btn" href="#/">Volver al inicio</a></div>`;
  $("#retry")?.addEventListener("click", () => oficialPage({ regrade: true }));
  $("#regrade-all")?.addEventListener("click", () => { b.results = null; localStorage.setItem("ise-oficial-bundle", JSON.stringify(b)); oficialPage({ regrade: true }); });
  window.scrollTo(0, 0);
}

// Corregir un texto pegado (Writing T1/T2 de un examen). #/correct/exam-1/t1?t=<texto> lo lanza directamente.
async function correctPage(examId, which) {
  const exam = await loadExam(examId);
  const t = which === "t2" ? "t2" : "t1";
  const q = new URLSearchParams(location.hash.split("?")[1] || "");
  const back = `#/practice/${examId}`;
  const run = (text) => {
    const warns = t === "t2" ? copyCheck(text, exam.writing.t2.sources.map((x) => x.text)) : [];
    return gradeAndShow({ task: `writing-${t}`, context: { ...writingContext(exam, t), ...(t === "t2" ? { copiedFromSources: warns } : {}) }, response: text, examId, copyWarnings: warns, backHref: back });
  };
  if (q.get("t")) return run(q.get("t"));
  const w = exam.writing[t];
  $("#app").innerHTML = `<div class="wrap stack">
    <div class="topbar"><a class="brand" href="#/"><span class="brand-mark">ISE</span>Corregir texto · ${esc(exam.title)} · Writing ${t.toUpperCase()}</a><div class="top-actions"><a class="btn small" href="${back}">Volver</a></div></div>
    <section class="card flat"><div class="instructions" style="border:0;padding:0">${esc(w.instructions || w.title)}</div></section>
    <textarea class="editor" id="ct" style="min-height:260px" placeholder="Pega aquí tu texto"></textarea>
    <div class="small muted" id="cw">0 words</div>
    <div><button class="btn primary" id="cgo">Corregir</button></div></div>`;
  $("#ct").addEventListener("input", (e) => { $("#cw").textContent = `${wordCount(e.target.value)} words`; });
  $("#cgo").onclick = () => { const v = $("#ct").value.trim(); if (wordCount(v) < 10) return toast("Escribe al menos 10 palabras"); run(v); };
}
window.addEventListener("hashchange", route);
route();

// ---------------------------------------------------------------- portada

const SECTIONS = [
  { id: "fundamental", name: "Formato examen", sub: "empieza por aquí",
    desc: "Tres simulacros con la estructura, los tiempos y la dificultad habituales del examen." },
  { id: "extra", name: "Práctica adicional", sub: "mismo formato y tiempos",
    desc: "Dos simulacros más, con otros temas, para seguir practicando." },
  { id: "exigente", name: "Nivel exigente", sub: "C1 alto y C2",
    desc: "Textos más densos, más inferencia, distractores más finos y Listening más rápido." },
];
const TRINITY_SAMPLE = "https://demo.trinitycollege.com/ISE-Digital/example-c1-c2/launch_html_delivery.html";
const T_NAME = { forum: "foro", email: "email", chat: "chat", essay: "essay", report: "report" };
const examNum = (e) => e.id.replace("exam-", "");
// Tarjeta del examen oficial clonado (local-oficial/, servido en /oficial/ por el servidor local).
const OFICIAL_URL = "/oficial/ISE-Digital/example-c1-c2/launch_html_delivery.html";
const OFICIAL_PARTES = [["levelling", "Levelling", 10], ["speaking", "Speaking", 25], ["listening", "Listening", 30], ["reading", "Reading", 35], ["writing", "Writing", 45]];
// ---------------------------------------------------------------- mis writings (se añaden solos desde el Historial)

const WR_HIDE = "ise.myWritings.hidden";
const myList = (hist, kind) => {
  const hidden = new Set(store.get(WR_HIDE) || []);
  return hist.filter((a) => a.kind === "graded" && String(a.task || "").startsWith(kind) && a.result && !a.result.selfAssessed && (a.score || 0) >= 20 && !hidden.has(a.id))
    .sort((a, b) => String(b.ts).localeCompare(String(a.ts)));
};
async function myPage(kind) {
  kind = kind === "speaking" ? "speaking" : "writing";
  const hist = await loadHistory();
  const name = kind === "speaking" ? "speakings" : "writings";
  $("#app").innerHTML = `<div class="wrap stack"><div class="topbar"><a class="brand" href="#/"><span class="brand-mark">ISE</span>Mis ${name} corregidos</a>
    <div class="top-actions"><a class="btn small ghost" href="#/mis/${kind === "speaking" ? "writing" : "speaking"}">Ver ${kind === "speaking" ? "writings" : "speakings"}</a><a class="btn small" href="#/">Inicio</a></div></div>
    ${myListHTML(myList(hist, kind), name) || `<p class="muted">Aún no hay ${name} corregidos.</p>`}</div>`;
  window.scrollTo(0, 0);
}
function myListHTML(list, name) {
  if (!list.length) return "";
  const nMin = list.filter((a) => a.result.minimalC1Version).length;
  const item = (a) => {
    const r = a.result, pass = (a.score || 0) >= 105;
    const body = r.minimalC1Version
      ? `${r.quickReason ? `<p><b>${esc(r.quickReason)}</b></p>` : ""}
         <p class="small muted"><del class="dmin">tachado</del> = quitar · <ins class="dmin">verde</ins> = añadir</p>
         <div class="prose diff-min">${wordDiffHTML(a.response, r.minimalC1Version)}</div>
         <details><summary class="small">Versión mínima limpia</summary><div class="prose" style="margin-top:8px">${esc(r.minimalC1Version)}</div></details>`
      : `<p class="small muted">Corrección antigua, sin versión de cambios mínimos.</p>
         <details><summary class="small">Versión mejorada (C1/C2, reescrita)</summary><div class="prose" style="margin-top:8px">${esc(r.improvedVersion || "")}</div></details>
         <details><summary class="small">Tu respuesta</summary><div class="prose" style="margin-top:8px">${esc(a.response || "")}</div></details>`;
    return `<details class="card flat" data-wid="${esc(a.id)}"><summary style="cursor:pointer"><b>${esc(taskLabel(a.task))}</b> · ${esc(a.examId || "")} · ${esc(new Date(a.ts).toLocaleDateString("es-ES"))}
      · <span class="cefr ${pass ? "pass" : "fail"}">${esc(a.cefr || cefrFromScore(a.score))}</span> ${Math.round(a.score)}/150${r.minimalC1Version ? " · ✎ cambios mínimos" : ""}</summary>
      <div class="stack" style="margin-top:12px">${body}
      <div class="row" style="display:flex;gap:8px"><a class="btn small" href="#/history/${esc(a.id)}">Corrección completa</a><button class="btn small ghost" data-wr-hide="${esc(a.id)}">Quitar de la lista</button></div></div></details>`;
  };
  return `<p class="muted">${list.length} ${name} · ${nMin} con cambios mínimos para C1 · se añaden solos al corregir. Más nuevos primero.</p>
    <div class="stack">${list.map(item).join("")}</div>`;
}

document.addEventListener("click", (e) => {
  const id = e.target.closest?.("[data-wr-hide]")?.dataset.wrHide;
  if (!id) return;
  store.set(WR_HIDE, [...new Set([...(store.get(WR_HIDE) || []), id])]);
  e.target.closest("details[data-wid]")?.remove();
  toast("Quitado de la lista (sigue en el Historial)");
});

function oficialCard() {
  const parte = ([id, name, min]) => `<a class="btn small" href="/oficial/ISE-Digital/example-c1-c2-${id}/launch_html_delivery.html" target="_blank" rel="noopener" title="Solo ${name}, ${min} min">${name}</a>`;
  return `<div class="card exam-card" style="border:2px solid #e0b100"><div class="num">★</div><h3>Examen oficial de ejemplo C1–C2</h3>
    <div class="meta">El examen de Trinity tal cual (vídeos, audios, interfaz). Código ABCD1234 → OK. Al terminar cada parte sale abajo «Ver corrección» con su nota (Levelling, Listening y Reading con la clave oficial; Speaking y Writing con IA).</div>
    <div class="row" style="display:flex;gap:6px;flex-wrap:wrap"><a class="btn primary small" href="${OFICIAL_URL}" target="_blank" rel="noopener">Examen completo</a><a class="btn small" href="#/oficial">Ver corrección</a></div>
    <div class="small muted" style="margin-top:6px">Solo una parte:</div>
    <div class="row" style="display:flex;gap:6px;flex-wrap:wrap">${OFICIAL_PARTES.map(parte).join("")}</div></div>`;
}

async function hub() {
  const [idx, h, hist] = await Promise.all([loadExamIndex(), health(), loadHistory()]);
  const days = daysToExam();
  const doneKey = new Set(hist.map((a) => `${a.examId}|${a.module || (a.task || "").split("-")[0]}|${a.part ?? (a.task || "").split("-")[1] ?? ""}`));
  const lastMock = (id) => hist.find((a) => a.kind === "mock" && a.examId === id);
  const chip = (on, label) => `<span class="chip ${on ? "on" : "off"}"><span class="dot"></span>${label}</span>`;
  const examCard = (e) => {
    const lm = lastMock(e.id);
    const sv = loadMock(e.id);
    const svLabel = sv && (sv.idx >= ORDER.length ? "Falta puntuar Writing o Speaking" : `A medias: vas por ${MOD_NAME[ORDER[sv.idx]]} · ${fmtTime(sv.left)}`);
    return `<div class="card exam-card"><div class="num">${esc(examNum(e))}</div><h3>${esc(e.title)}</h3>
      <div class="meta">${esc(e.theme.split(":")[0].replace(/\s*\(demanding level\)/, ""))}<br>Writing: ${esc(T_NAME[e.t1] || e.t1)} y ${esc(T_NAME[e.t2] || e.t2)}${lm ? `<br><b>Último: ${esc(lm.cefr)} (${lm.minScore}/150)</b>` : ""}${sv ? `<br><b class="pending">${esc(svLabel)}</b>` : ""}</div>
      <div class="row"><a class="btn primary small" href="#/mock/${e.id}">${sv ? "Continuar" : "Empezar examen"}</a></div></div>`;
  };
  const link = (href, title, meta) => `<a class="card link-card" href="${href}"><h3>${title}</h3><div class="meta">${meta}</div></a>`;
  $("#app").innerHTML = `<div class="wrap">
    <div class="topbar"><a class="brand" href="../"><span class="brand-mark">ISE</span>English C1 Suite</a>
      <div class="top-actions">${h.local ? chip(true, "Servidor local") + chip(h.agy, "Corrección con IA") + chip(h.whisper, "Whisper") : ""}
      <a class="btn small ghost" href="#/map">Mi progreso</a>
      <a class="btn small ghost" href="#/history">Historial</a>
      <a class="btn small ghost" href="recursos.html">Recursos de Trinity</a>
      <a class="btn small ghost" href="../ia/">Usar tu IA</a>
      <button class="btn small ghost" id="theme" aria-label="Cambiar entre tema claro y oscuro">◐</button></div></div>
    <section class="hero">
      <h1>Simulador ISE Digital C1</h1>
      <p>Practica el Trinity ISE Digital (ruta C1–C2) con ocho exámenes completos, el mismo orden de pruebas y un solo reloj de 105 minutos. Gratis y sin registro.</p>
      <div class="hero-actions"><a class="btn primary" href="#/mock/exam-1">Empezar el primer examen</a><button class="btn" id="to-parts">Practicar una parte</button></div>
      ${days != null && days >= 0 ? `<a class="countdown" href="#/map">${days === 0 ? "Tu examen es hoy" : days === 1 ? "Falta 1 día para tu examen" : `Faltan ${days} días para tu examen`}</a>` : ""}
    </section>
    <section class="card flat how"><h2>Cómo se puntúa</h2>
      <dl><div><dt>Levelling, Listening y Reading</dt><dd>Se corrigen al momento, con la explicación de cada respuesta.</dd></div>
      <div><dt>Writing y Speaking</dt><dd>${h.local ? "Los corrige la IA con las rating scales de Trinity." : "Te puntúas con una guía de criterios, o copias un prompt para que te corrija <a href=\"../ia/\">tu propia IA</a>. En Writing también hay respuestas modelo."}</dd></div>
      <div><dt>Escala</dt><dd>De 0 a 150. El C1 empieza en 105 y el C2 en 130.</dd></div>
      <div><dt>Tus datos</dt><dd>El historial se guarda solo en este navegador${h.local ? " y en tu ordenador" : ""}.</dd></div></dl></section>

    <h2 class="section-title">Exámenes completos <span class="muted">105 minutos · puedes hacerlos por módulos en modo estudio</span></h2>
    ${SECTIONS.map((sec) => {
      const list = idx.filter((e) => (e.section || "extra") === sec.id);
      if (!list.length) return "";
      return `<div class="exam-group"><h3>${sec.name} <span class="muted small">${sec.sub}</span></h3><p class="small muted">${sec.desc}</p>
      <div class="grid hub-grid">${sec.id === "fundamental" && h.local ? oficialCard() : ""}${list.map(examCard).join("")}</div></div>`;
    }).join("")}
    <p class="small muted">Antes del examen, haz también el <a href="${TRINITY_SAMPLE}" target="_blank" rel="noopener">examen de ejemplo de Trinity</a> en su propia plataforma.</p>

    <h2 class="section-title" id="parts">Práctica por partes <span class="muted">un módulo entero o una sola tarea, con su tiempo</span></h2>
    <div class="table-scroll"><table class="practice-table parts-table"><thead><tr><th>Examen</th>${MODULES.map((m) => `<th>${m.name}</th>`).join("")}</tr></thead><tbody>
    ${SECTIONS.map((sec) => {
      const list = idx.filter((e) => (e.section || "extra") === sec.id);
      if (!list.length) return "";
      return `<tr class="sec-row"><td colspan="${MODULES.length + 1}"><b>${sec.name}</b></td></tr>` + list.map((e) => `<tr><td class="exam-name"><span class="small">${esc(e.title)}</span></td>${MODULES.map((m) => `<td data-label="${m.name}"><div class="task-links">
      <a href="#/practice/${e.id}/${m.id}" class="${doneKey.has(`${e.id}|${m.id}|`) ? "done" : ""}">${m.tasks.length ? "Módulo" : "Hacer"}</a>
      ${m.tasks.map(([t, l]) => `<a href="#/practice/${e.id}/${m.id}/${t}" title="${esc(l)}" class="${doneKey.has(`${e.id}|${m.id}|${t}`) ? "done" : ""}">${esc(l)}</a>`).join("")}</div></td>`).join("")}</tr>`).join("");
    }).join("")}
    </tbody></table></div>

    <h2 class="section-title">Preparación</h2>
    <div class="grid hub-grid">
      ${link("#/grammar", "Gramática C1", "18 temas y 180 ejercicios, con repaso de fallos")}
      ${link("#/cheat", "Chuleta de Writing", "Plantillas para Task 1, essay y report, con checklist")}
      ${link("#/cheat/speaking", "Chuleta de Speaking", "Frases y conectores por tarea, con traducción")}
      ${link("#/cheat/mejoras", "Speaking: de B2 a C1", "Expresiones que suben el nivel de lo que ya dices")}
      ${link("#/talk", "Charla del Speaking Task 2", "Prepara tu tema, escribe tus notas y ensaya con reloj")}
      ${link("#/vocab", "Mis palabras", "Vocabulario que guardas del Reading, con repaso espaciado")}
      ${link("../writing-library/", "Biblioteca de writings", "Modelos C1 y respuestas B2 con errores anotados")}
      ${link("../ia/", "Corrige con tu IA", "Prompts listos para ChatGPT, Claude, Gemini u otra")}
      ${link("../kit-final/", "Kit final", "Repaso de cuatro páginas para los últimos días, web y PDF")}
      ${link("../writing-cheatsheet/", "Chuleta de Writing en A4", "Resumen de una hoja para imprimir")}
    </div>

    <h2 class="section-title">Tu progreso</h2>
    <div class="grid hub-grid">
      ${link("#/map", "Mapa de progreso", "Tareas hechas, notas por examen y plan diario hasta tu fecha")}
      ${link("#/history", "Historial", `${hist.length} ${hist.length === 1 ? "intento guardado" : "intentos guardados"} y evolución por destreza`)}
      ${h.local ? link("#/mis/writing", "Writings corregidos", `${myList(hist, "writing").length} textos con los cambios mínimos para C1`) + link("#/mis/speaking", "Speakings corregidos", `${myList(hist, "speaking").length} transcripciones con los cambios mínimos para C1`) : ""}
    </div>
    <footer class="foot"><p><b>Simulador independiente y no oficial.</b> No está afiliado a Trinity College London ni cuenta con su aprobación. Trinity e ISE son marcas de su titular. Los exámenes son contenido propio, creado para practicar a partir del formato público del ISE Digital, y las notas son estimaciones.</p>
      <p>Desarrollado por Ismael Sallami Moreno · <a href="https://github.com/Ismael-Sallami/english-c1-suite" target="_blank" rel="noopener">Código en GitHub</a> · <a href="https://github.com/Ismael-Sallami/english-c1-suite/issues" target="_blank" rel="noopener">Avisar de un error</a></p></footer>
  </div>`;
  $("#to-parts").onclick = () => $("#parts").scrollIntoView({ behavior: "smooth" });
  $("#theme").onclick = () => {
    const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", cur);
    try { localStorage.setItem("course-theme", cur); } catch { /* nada */ }
  };
}

// ---------------------------------------------------------------- práctica

/** Calcula la duración de práctica de Listening según las tareas reales (duración MP3 o palabras/140 ppm × repeticiones + instrucciones + lectura + 90 s por tarea). */
async function listeningPracticeSeconds(exam, part) {
  const only = part ? Number(part) - 1 : null;
  const tasks = exam.listening.map((t, i) => ({ ...t, i })).filter((t) => only == null || t.i === only);
  const laDur = await audioDuration("common/listen-again", 3);
  const perTask = await Promise.all(tasks.map(async (t) => {
    const plays = t.plays || (t.type === "talk" ? 1 : 2);
    const instText = L_INST[t.type] || "";
    const instDur = instText ? await audioDuration(`common/inst-${t.type}`, wordCount(instText)) : 0;
    const scriptWords = (t.script || []).reduce((n, l) => n + wordCount(l.text), 0);
    const recDur = await audioDuration(`${exam.id}/listening-${t.i + 1}`, scriptWords);
    const preview = t.previewSeconds || 25;
    const gap = plays > 1 ? (plays - 1) * (1.5 + laDur + 0.8) : 0;
    return Math.ceil(instDur + preview + 1 + plays * recDur + gap + 90);
  }));
  return perTask.reduce((a, b) => a + b, 0);
}

const PRACTICE_TIME = {
  levelling: () => 600,
  reading: (t) => (t ? (Number(t) <= 2 ? 300 : 360) : 1200),
  listening: (t, exam) => listeningPracticeSeconds(exam, t),
  writing: (t) => (t === "t1" ? 300 : t === "t2" ? 2100 : 2400),
  speaking: () => 900,
};

const ORDER = ["levelling", "speaking", "listening", "reading", "writing"];
const MOD_NAME = { levelling: "Levelling test", speaking: "Speaking", listening: "Listening", reading: "Reading", writing: "Writing" };
const SKILL_OF_TASK = (t) => (t.startsWith("writing") ? "Writing" : "Speaking");

// ---------------------------------------------------------------- notas y nivel

/** Notas por módulo (0–150) a partir de lo corregido. Pesos oficiales en Speaking y Writing. */
function moduleScores(autos = {}, graded = []) {
  const sc = (t) => graded.find((g) => g.task === t && g.result)?.result.estimatedScore;
  const weighted = (pairs) => {
    const got = pairs.filter(([t]) => sc(t) != null);
    if (!got.length) return null;
    return Math.round(got.reduce((n, [t, w]) => n + sc(t) * w, 0) / got.reduce((n, [, w]) => n + w, 0));
  };
  const out = {};
  const s = weighted([["speaking-t1", 1], ["speaking-t2", 1], ["speaking-t3", 1.5], ["speaking-t4", 1.5]]);
  if (s != null) out.Speaking = s;
  if (autos.listening) out.Listening = scaled(autos.listening.correct, autos.listening.total);
  if (autos.reading) out.Reading = scaled(autos.reading.correct, autos.reading.total);
  const w = weighted([["writing-t1", 1], ["writing-t2", 1.5]]);
  if (w != null) out.Writing = w;
  return out;
}

/** Marcador: nota y nivel de cada destreza + nivel certificable (el mínimo). */
function levelBar({ autos = {}, graded = [], pending = [] }, title = "Tu nivel hasta ahora") {
  const mods = moduleScores(autos, graded);
  const skills = ["Speaking", "Listening", "Reading", "Writing"];
  const pend = new Set(pending.map((p) => SKILL_OF_TASK(p.task)));
  const vals = Object.values(mods);
  const min = vals.length ? Math.min(...vals) : null;
  const avg = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  const prov = vals.length < 4 ? " (provisional)" : "";
  return `<section class="card flat stack"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:baseline"><h3>${esc(title)}</h3>
    ${avg != null ? `<span style="display:flex;gap:14px;flex-wrap:wrap"><span title="Media de los módulos: estimación del combined level de Trinity">Nivel global${prov}: <span class="cefr ${avg >= 105 ? "pass" : "fail"}">${cefrFromScore(avg)}</span> <b>${avg}</b></span>
      <span title="Escenario prudente: si se exige el nivel en cada destreza">Mínimo: <span class="cefr ${min >= 105 ? "pass" : "fail"}">${cefrFromScore(min)}</span> <b>${min}</b></span></span>` : ""}</div>
    <div class="module-scores">${skills.map((s) => mods[s] != null
      ? `<div class="mscore"><span class="small muted">${s}</span><b>${mods[s]}</b><span class="cefr ${mods[s] >= 105 ? "pass" : "fail"}">${cefrFromScore(mods[s])}</span></div>`
      : `<div class="mscore"><span class="small muted">${s}</span><b class="muted">—</b><span class="small muted">${pend.has(s) ? "se corrige al final" : "pendiente"}</span></div>`).join("")}
      ${autos.levelling ? `<div class="mscore"><span class="small muted">Levelling (no puntúa)</span><b>${autos.levelling.correct}/${autos.levelling.total}</b></div>` : ""}</div>
    <p class="small muted">Global = media de los módulos (estimación; Trinity da un <i>combined level</i> sin publicar la fórmula). Mínimo = escenario prudente si se exige C1 en cada destreza: consulta los requisitos de tu universidad o centro. Speaking = (T1 + T2 + 1,5·T3 + 1,5·T4) / 5 · Writing = (T1 + 1,5·T2) / 2,5 · Reading/Listening: estimación lineal (70 % ≈ 105).</p></section>`;
}

// ---------------------------------------------------------------- práctica

async function practice(examId, module, part) {
  const exam = await loadExam(examId);
  const back = "#/";
  const here = location.hash;
  const gone = () => location.hash !== here;
  const seconds = await PRACTICE_TIME[module](part, exam);
  if (gone()) return;
  const clock = new Clock(seconds, { onExpire: () => toast("⏱ Se acabó el tiempo") });
  const mod = MODULES.find((m) => m.id === module);
  const partLabel = part ? ` · ${mod.tasks.find(([t]) => t === part)?.[1] || part}` : "";
  const ui = chrome(`${mod.name}${partLabel}`, { clock, practice: true });
  // Si sales de esta pantalla, el reloj se para: un intento abandonado no puede "caducar" después y tapar la página nueva.
  const leave = () => { if (gone()) { clock.stop(); window.removeEventListener("hashchange", leave); } };
  window.addEventListener("hashchange", leave);
  // Solución al terminar cada tarea (antes de pasar a la siguiente), con el reloj en pausa.
  const onTaskDone = async (t, answers, kind) => {
    clock.pause();
    ui.page(taskReviewHTML(exam, t, answers, kind));
    await ui.waitNext({ confirm: false, label: "Siguiente tarea ›" });
    clock.resume();
  };
  try {
    if (module === "levelling") {
      const r = await runLevelling(exam, ui);
      clock.stop();
      if (gone()) return;
      await saveAuto(exam, r);
      return reviewAuto(exam, r, back);
    }
    if (module === "reading" || module === "listening") {
      const only = part ? Number(part) - 1 : null;
      const r = await (module === "reading" ? runReading(exam, ui, only, { onTaskDone, gloss: true }) : runListening(exam, ui, only, { onTaskDone }));
      clock.stop();
      if (gone()) return;
      r.part = part || "";
      await saveAuto(exam, r);
      return reviewAuto(exam, r, back);
    }
    if (module === "writing") {
      const r = await runWriting(exam, ui, part || null, { cheat: true });
      clock.stop();
      if (gone()) return;
      const items = writingItems(exam, r);
      if (!items.length) { $("#app").innerHTML = `<div class="wrap stack"><div class="notice">No hay ninguna tarea con texto suficiente (mínimo 10 palabras) para corregir.</div><a class="btn" href="${back}">Volver</a></div>`; return; }
      if (items.length === 1) return gradeAndShow({ ...items[0], examId: exam.id, backHref: back });
      return gradeBundle(exam, items, { back });
    }
    if (module === "speaking") {
      clock.stop(); // en Speaking mandan los tiempos de cada tarea
      const r = await runSpeaking(exam, ui, part || null, { practice: true });
      if (gone()) return;
      const items = await speakingItems(exam, r);
      if (!items || gone()) return;
      if (!items.length) { $("#app").innerHTML = `<div class="wrap stack"><div class="notice">No se ha grabado ninguna respuesta. Revisa el permiso del micrófono y vuelve a intentarlo.</div><a class="btn" href="${back}">Volver</a></div>`; return; }
      if (items.length === 1) return gradeAndShow({ ...items[0], examId: exam.id, backHref: back });
      return gradeBundle(exam, items, { back });
    }
  } catch (e) { if (e instanceof Aborted) return; throw e; }
  finally { clock.stop(); }
}

function writingItems(exam, r) {
  const items = [];
  if (r.t1) items.push({ task: "writing-t1", context: writingContext(exam, "t1"), response: r.t1.text || "", words: r.t1.words });
  if (r.t2) {
    const warns = copyCheck(r.t2.text || "", exam.writing.t2.sources.map((s) => s.text));
    items.push({ task: "writing-t2", context: { ...writingContext(exam, "t2"), copiedFromSources: warns }, response: r.t2.text || "", words: r.t2.words, copyWarnings: warns });
  }
  // Menos de 10 palabras = tarea no hecha: no se gasta cuota en corregirla.
  return items.filter((i) => wordCount(i.response) >= 10);
}

/** Transcribe con Whisper (servidor local) y arma las respuestas de Speaking. null si no se puede. */
async function speakingItems(exam, r, { silentNoServer = false } = {}) {
  const tasks = ["t1", "t2", "t3", "t4"].filter((t) => r[t]);
  const recsAll = tasks.flatMap((t) => r[t].recs);
  const h = await health();
  if (!h.local) {
    // Versión web: sin transcripción. Las grabaciones se escuchan y se autoevalúan al terminar.
    return tasks.filter((t) => r[t].recs.some((x) => x.blob && x.blob.size > 1000)).map((t) => ({
      task: `speaking-${t}`, context: speakingContext(exam, t, r[t]), recordings: r[t].recs, audio: null,
      response: r[t].recs.map((x) => `[${x.label}] (${x.seconds || 0} s grabados)`).join("\n"),
    }));
  }
  if (!h.whisper) {
    if (silentNoServer) return [];
    $("#app").innerHTML = `<div class="wrap stack"><h1>Speaking grabado</h1><div class="notice">La transcripción (Whisper) no está disponible en el servidor local. Puedes escuchar tus grabaciones aquí.</div>
      ${recsAll.filter((x) => x.url).map((x) => `<div class="card flat"><b>${esc(x.label)}</b><audio controls src="${x.url}" style="width:100%;margin-top:6px"></audio></div>`).join("")}
      <a class="btn" href="#/">Volver</a></div>`;
    return null;
  }
  $("#app").innerHTML = `<div class="marking"><div class="box"><div class="spinner"></div><h2>Processing your recordings…</h2><p id="tp" style="opacity:.85">Preparing…</p></div></div>`;
  const mode = await processRecordings(recsAll, (t) => { const el = $("#tp"); if (el) el.textContent = t; });
  return tasks
    .filter((t) => r[t].recs.some((x) => x.blob && x.blob.size > 1000))
    .map((t) => {
      const recs = r[t].recs;
      const response = recs.map((x) => `[${x.label}] (spoke ${x.seconds || 0}s)\n${x.text || "(no speech detected)"}`).join("\n\n");
      return { task: `speaking-${t}`, context: speakingContext(exam, t, r[t]), response, recordings: recs, audio: mode === "agy" ? audioOf(recs) : null };
    });
}

async function saveAuto(exam, r) {
  const score = scaled(r.correct, r.total);
  // qs: acierto por pregunta (tarea-pregunta), para las estadísticas por tipo de pregunta.
  const qs = r.module === "levelling" ? undefined : Object.fromEntries(r.taskIdx.flatMap((i) => (r.module === "reading" ? exam.reading : exam.listening)[i].questions.map((q, k) => [`${i}-${k}`, r.answers[`${i}-${k}`] === q.answer ? 1 : 0])));
  return saveAttempt({ kind: "auto", examId: exam.id, module: r.module, part: r.part ?? "", correct: r.correct, total: r.total, score, cefr: cefrFromScore(score), qs, fp: r.fp });
}

// ---------------------------------------------------------------- revisión de módulos automáticos

function reviewQuestions(questions, chosenOf) {
  return questions.map((q, k) => {
    const chosen = chosenOf(k);
    return `<div class="q"><div class="q-title"><span class="n">${k + 1}.</span>${esc(q.q ?? q.prompt)}${q.cefr ? ` <span class="cefr small">${esc(q.cefr)}</span>` : ""}</div>
      ${q.options.map((o, i) => `<div aria-disabled="true" class="opt ${i === q.answer ? "correct" : i === chosen ? "wrong" : ""}"><span class="radio"></span><span>${esc(o)}</span></div>`).join("")}
      ${chosen == null ? `<div class="small" style="color:var(--bad)">Sin responder</div>` : ""}
      ${q.explanation ? `<div class="explain">${esc(q.explanation)}</div>` : ""}</div>`;
  }).join("");
}

function scoreLine(correct, total, label) {
  const s = scaled(correct, total);
  return `<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><b>${esc(label)}: ${correct}/${total}</b> <span>${s}/150</span> <span class="cefr ${s >= 105 ? "pass" : "fail"}">${cefrFromScore(s)}</span></div>`;
}

function sourceHTML(t, kind) {
  return kind === "listening"
    ? `<details class="transcript"><summary>Transcripción</summary><div style="margin-top:8px">${t.script.map((l) => `<p><b>${esc(l.speaker)}:</b> ${esc(l.text)}</p>`).join("")}</div></details>`
    : `<details class="transcript"><summary>Texto</summary><div class="reading-text" style="margin-top:8px">${t.type === "paired" ? `<h3>Text A · ${esc(t.textA.title)}</h3>${paras(t.textA.text)}<h3>Text B · ${esc(t.textB.title)}</h3>${paras(t.textB.text)}` : paras(t.text)}</div></details>`;
}

/** Solución de una sola tarea (Reading/Listening), para verla al pasar de bloque. */
function taskReviewHTML(exam, t, answers, kind) {
  const correct = t.questions.filter((q, k) => answers[`${t.i}-${k}`] === q.answer).length;
  return `<h2 class="task-head">Solución · ${esc(t.title)}</h2>
    <section class="card flat stack">${scoreLine(correct, t.questions.length, "Esta tarea")}${sourceHTML(t, kind)}${reviewQuestions(t.questions, (k) => answers[`${t.i}-${k}`])}</section>`;
}

function reviewAutoHTML(exam, r) {
  if (r.module === "levelling") {
    return `<section class="card flat">${reviewQuestions(exam.levelling.map((it) => ({ q: it.prompt, options: it.options, answer: it.answer, cefr: it.cefr })), (k) => r.answers[k])}</section>`;
  }
  const list = r.module === "reading" ? exam.reading : exam.listening;
  // Intento guardado con una versión anterior de las preguntas: la nota vale, la revisión no.
  if (r.fp !== fingerprint(r.taskIdx.map((i) => ({ ...list[i], i })))) {
    return `<div class="notice info">Las preguntas de este examen se han actualizado después de tu intento (opciones reequilibradas). Tu nota de entonces se mantiene (${r.correct}/${r.total}), pero la revisión pregunta a pregunta ya no corresponde. Puedes repetir el módulo para verla.</div>`;
  }
  return r.taskIdx.map((i) => {
    const t = { ...list[i], i };
    const correct = t.questions.filter((q, k) => r.answers[`${i}-${k}`] === q.answer).length;
    return `<section class="card flat stack"><h3>${esc(t.title)}</h3>${scoreLine(correct, t.questions.length, "Aciertos")}${sourceHTML(t, r.module)}${reviewQuestions(t.questions, (k) => r.answers[`${i}-${k}`])}</section>`;
  }).join("");
}

function autoHeaderHTML(exam, r) {
  const score = scaled(r.correct, r.total);
  return `<section class="card flat"><div class="score-hero"><div class="gauge" style="--p:${(score / 150) * 100};--g-col:${score >= 105 ? "var(--ok)" : score >= 80 ? "var(--warn)" : "var(--bad)"}"><div><b>${score}</b><span class="small muted">/ 150</span></div></div>
    <div><div class="small muted">${esc(exam.title)} · ${esc(r.module)}</div><h2 style="margin:4px 0">${r.correct} / ${r.total} correctas <span class="cefr ${score >= 105 ? "pass" : "fail"}">${cefrFromScore(score)}</span></h2>
    <p class="small muted">${r.module === "levelling" ? "El levelling no puntúa: solo decide la ruta." : "Estimación lineal (70 % ≈ 105 = inicio de C1). El examen real es adaptativo."}</p></div></div></section>`;
}

function reviewAuto(exam, r, back) {
  $("#app").innerHTML = `<div class="wrap stack">
    <div class="topbar"><a class="brand" href="#/"><span class="brand-mark">ISE</span>Resultados</a><div class="top-actions"><a class="btn small" href="${back}">Volver</a></div></div>
    ${autoHeaderHTML(exam, r)}${reviewAutoHTML(exam, r)}<a class="btn" href="${back}">Volver</a></div>`;
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------------- corrección con Antigravity

/** Corrige varias tareas a la vez. Devuelve {ok:[…con result], failed:[…con error]}. */
async function gradeNow(exam, items, title) {
  const h = await health();
  if (!h.local) return { ok: [], failed: items.map((it) => ({ ...it, error: "NO_LOCAL" })) };
  const jobs = [], failed = [];
  for (const it of items) {
    try { jobs.push({ ...it, jobId: await startGrade(it.task, it.context, it.response, it.audio) }); }
    catch (e) { failed.push({ ...it, error: e.message }); }
  }
  const results = jobs.length ? await markingScreen(jobs, title) : [];
  const ok = [];
  for (const r of results) {
    if (r.result) {
      if (r.result.transcript) r.response = r.result.transcript; // vía agy: transcripción de Antigravity
      ok.push(r);
      await saveAttempt({ kind: "graded", task: r.task, examId: exam.id, score: Math.round(r.result.estimatedScore || 0), cefr: r.result.overallCefr, response: r.response, result: r.result, jobId: r.jobId, elapsed: r.elapsed, context: r.context });
    } else failed.push(r);
  }
  return { ok, failed };
}

const TASK_ORDER = ["speaking-t1", "speaking-t2", "speaking-t3", "speaking-t4", "writing-t1", "writing-t2"];
const byTask = (a, b) => TASK_ORDER.indexOf(a.task) - TASK_ORDER.indexOf(b.task);

function gradedSections(list, { openFirst = true } = {}) {
  return [...list].sort(byTask).map((r, i) => `<details class="card flat" ${openFirst && i === 0 ? "open" : ""}><summary style="cursor:pointer;font-weight:700">${esc(taskLabel(r.task))}${r.result ? ` · <span class="cefr ${(r.result.estimatedScore || 0) >= 105 ? "pass" : "fail"}">${esc(r.result.overallCefr)}</span> ${Math.round(r.result.estimatedScore)}/150` : r.error === "NO_LOCAL" ? " · por puntuar" : " · sin corregir"}</summary>
    <div class="stack" style="margin-top:14px">${r.result ? feedbackHTML(r.task, r.result, r) : `${r.error && r.error !== "NO_LOCAL" ? `<div class="notice">${esc(r.error)}</div>` : ""}${recordingsHTML(r.recordings) || `<div class="prose">${esc(r.response)}</div>`}${r.error === "NO_LOCAL" ? selfAssessHTML(r.task) : ""}`}</div></details>`).join("");
}

/** Práctica de un módulo entero de Writing/Speaking: corrige todo y muestra notas. */
async function gradeBundle(exam, items, { back, graded = null }) {
  const here = location.hash;
  const { ok, failed } = graded || (await gradeNow(exam, items, "Your responses are being marked"));
  const web = failed.some((x) => x.error === "NO_LOCAL") || ok.some((x) => x.result.selfAssessed);
  if (location.hash !== here) return; // ya guardado en el Historial por gradeNow
  $("#app").innerHTML = `<div class="wrap stack">
    <div class="topbar"><a class="brand" href="#/"><span class="brand-mark">ISE</span>Corrección</a><div class="top-actions"><a class="btn small ghost" href="#/history">Historial</a><a class="btn small" href="${back}">Inicio</a></div></div>
    <h1>${esc(exam.title)}</h1>
    ${ok.length ? levelBar({ graded: ok }, "Nota de este módulo") : ""}
    ${failed.length && failed[0].error !== "NO_LOCAL" ? `<button class="btn primary" id="retry">Reintentar las ${failed.length} correcciones fallidas</button>` : ""}
    ${gradedSections([...ok, ...failed])}
    ${web ? "" : `<div><button class="btn" id="regrade-all">↻ Corregir todo de nuevo</button></div>`}
    ${(await Promise.all([...ok, ...failed].filter((x) => x.task.startsWith("writing")).sort(byTask).map((x) => modelAnswerHTML(exam.id, x.task)))).join("")}
    <a class="btn" href="${back}">Volver al inicio</a></div>`;
  $("#retry")?.addEventListener("click", () => gradeBundle(exam, failed.map(({ error, ...it }) => it), { back }));
  $("#regrade-all")?.addEventListener("click", () => gradeBundle(exam, [...ok, ...failed].map(({ task, response, context, audio }) => ({ task, response, context, audio })), { back }));
  wireSelfAssess(failed, exam.id, (item, result) => gradeBundle(exam, items, { back, graded: { ok: [...ok, { ...item, error: undefined, result }], failed: failed.filter((x) => x !== item) } }));
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------------- examen completo (modo real / estudio, con guardado)

const mockKey = (id) => `mock:${id}`;
export const loadMock = (id) => store.get(mockKey(id), null);
const saveMock = (st) => { st.ts = new Date().toISOString(); store.set(mockKey(st.examId), st); };
const clearMock = (id) => store.set(mockKey(id), null);
/** Para guardar en el navegador: sin blobs de audio. */
const stripItem = ({ recordings, ...it }) => ({ ...it, recordings: (recordings || []).map(({ label, seconds, text }) => ({ label, seconds, text })) });
const liveRecs = new Map(); // grabaciones de esta sesión (para escucharlas en la corrección)
let liveSpeaking = null; // modo real: grabaciones de Speaking sin transcribir hasta el final del examen
/** Tiempo que le queda a un examen guardado: si se cerró con el reloj en marcha (recarga), se descuenta lo transcurrido. */
const effLeft = (st) => (st.running && st.ts ? Math.max(0, st.left - (Date.now() - Date.parse(st.ts)) / 1000) : st.left);
const withRecs = (it) => ({ ...it, recordings: liveRecs.get(it.task) || [] });

async function mock(examId) {
  const exam = await loadExam(examId);
  const h = await health();
  const saved = loadMock(examId);
  const resumeLabel = saved && (saved.idx >= ORDER.length ? "ver resultados y correcciones pendientes" : `vas por ${MOD_NAME[ORDER[saved.idx]]} · quedan ${fmtTime(effLeft(saved))}`);
  $("#app").innerHTML = `<div class="wrap stack" style="max-width:780px">
    <div class="topbar"><a class="brand" href="#/"><span class="brand-mark">ISE</span>${esc(exam.title)}</a></div>
    ${saved ? `<div class="card stack"><b>Tienes este examen a medias (${saved.mode === "study" ? "modo estudio" : "modo real"})</b><span class="muted">${esc(resumeLabel)}</span>
      ${levelBar(saved)}<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="next-btn" id="resume">Continuar ›</button><button class="btn ghost" id="restart">Empezar de nuevo</button></div></div>` : ""}
    <div id="newbox" class="stack ${saved ? "hidden" : ""}">
      <div class="lexis"><div class="avatar">L</div><div><h2>Welcome to ISE Digital</h2>
        <p>Five parts: <b>Levelling test, Speaking, Listening, Reading and Writing</b>. <b>105 minutes</b> in total with one clock for the whole test. You will be told when 50, 40 and 10 minutes remain. Start Writing with at least 40 minutes left.</p>
        <p>You can only move forward. When you select <b>Next</b>, you cannot return to the previous page.</p></div></div>
      ${h.local ? "" : noServerHTML()}
      <div class="card flat stack"><b>Modo</b>
        <label style="display:flex;gap:10px;align-items:flex-start"><input type="radio" name="mode" value="study" checked style="margin-top:5px"><span><b>Modo estudio</b> · al terminar cada módulo el reloj se pausa y ves su nota, tu nivel y las soluciones (${h.local ? "la IA corrige Writing y Speaking en ese momento" : "en Writing y Speaking te puntúas tú"}). Puedes <b>guardar y seguir otro día</b>.</span></label>
        <label style="display:flex;gap:10px;align-items:flex-start"><input type="radio" name="mode" value="real" style="margin-top:5px"><span><b>Modo real</b> · como el día del examen: sin pausas ni soluciones hasta el final. Si sales, se guarda lo hecho hasta el último módulo terminado.</span></label></div>
      <div class="card flat stack"><b>Antes de empezar</b>
        <ul style="margin-left:18px"><li>Auriculares puestos y micrófono permitido.</li><li>Ten a mano tus <i>topic notes</i> para el Speaking Task 2.</li></ul>
        <label class="small muted">Nombre en pantalla</label><input class="ex-input" id="cand" placeholder="Candidate" value="${esc(store.get("candidate", ""))}"></div>
      <div style="display:flex;gap:10px"><button class="next-btn" id="go">Start the Test ›</button><a class="btn ghost" href="#/">Cancelar</a></div>
    </div></div>`;
  $("#restart")?.addEventListener("click", () => { $("#newbox").classList.remove("hidden"); $("#resume").closest(".card").classList.add("hidden"); });
  const choice = await new Promise((res) => { $("#go").onclick = () => res("new"); $("#resume")?.addEventListener("click", () => res("resume")); });
  let st;
  if (choice === "resume") { st = saved; st.left = effLeft(st); st.running = false; }
  else {
    store.set("candidate", $("#cand").value.trim() || "Candidate");
    st = { examId, mode: $("input[name=mode]:checked").value, left: 105 * 60, idx: 0, autos: {}, graded: [], pending: [], startedAt: new Date().toISOString() };
    liveRecs.clear(); liveSpeaking = null;
    saveMock(st);
  }
  if (st.idx >= ORDER.length) return mockFinal(exam, st);

  const clock = new Clock(st.left, {
    warnings: [50, 40, 10].filter((w) => w * 60 < st.left),
    onWarn: (m) => toast(`⏱ ${m} minutes remaining`, 5000),
    onExpire: () => toast("⏱ Time is up", 5000),
  });
  const here = () => location.hash === `#/mock/${examId}`;
  let ui = null, active = null, finished = false;
  const curLeft = () => (clock.paused != null ? clock.paused : clock.left());
  /** Guarda el tiempo restante y las respuestas en curso. running = el reloj sigue corriendo (se descontará al retomar). */
  const persist = (running = clock.paused == null && !clock.stopped) => {
    if (finished) return;
    st.left = clock.expired ? 0 : curLeft();
    st.running = running && !clock.expired;
    st.cur = active && ui?.tracked ? { module: active, answers: ui.tracked } : null;
    saveMock(st);
  };
  const timer = setInterval(() => persist(), 5000);
  const onHide = () => persist();
  const stopSaving = () => { finished = true; clearInterval(timer); window.removeEventListener("pagehide", onHide); window.removeEventListener("hashchange", leave); };
  // Al salir de la ruta se pausa el reloj (nada de avisos de tiempo en otra página) y se guarda el estado exacto.
  function leaveNow() {
    if (finished) return;
    clock.pause();
    persist(false);
    stopSaving();
    clock.stop();
  }
  function leave() { if (!here()) leaveNow(); }
  window.addEventListener("pagehide", onHide);
  window.addEventListener("hashchange", leave);
  const quit = () => { clock.stop(); stopAudio(); location.hash = "#/"; };
  try {
    while (st.idx < ORDER.length) {
      const m = ORDER[st.idx];
      if (m === "writing" && clock.left() < 40 * 60) toast("⚠ You are starting Writing with less than 40 minutes remaining", 5000);
      const restore = st.cur?.module === m ? st.cur.answers : null;
      ui = chrome(MOD_NAME[m], { clock, practice: false, pausable: st.mode === "study", onQuit: quit, restore });
      active = m;
      let r;
      try {
        if (m === "levelling") r = await runLevelling(exam, ui);
        else if (m === "speaking") r = await runSpeaking(exam, ui, null, { practice: false });
        else if (m === "listening") r = await runListening(exam, ui);
        else if (m === "reading") r = await runReading(exam, ui, null, { gloss: st.mode === "study" });
        else r = await runWriting(exam, ui, null, { cheat: st.mode === "study" });
      } catch (e) {
        if (e instanceof Aborted) { leaveNow(); return; } // se ejecuta antes que el listener `leave`: guarda aquí el estado exacto
        if (!(e instanceof TimeUp)) throw e;
        r = null;
      }
      if (!here()) return;
      clock.pause();
      active = null; st.cur = null;
      st.left = clock.expired ? 0 : clock.left();
      st.running = false;
      if (r) await finishModule(exam, st, m, r);
      if (!here()) return;
      st.idx++;
      if (clock.expired) st.idx = ORDER.length;
      persist(false);
      if (st.mode === "study" && r) {
        const go = await moduleResultScreen(exam, st, m, clock);
        if (go === "exit") { clock.stop(); toast("Progreso guardado. Continúa desde la portada.", 4000); location.hash = "#/"; return; }
      }
      clock.resume();
    }
  } finally { stopSaving(); clock.stop(); }
  if (here()) return mockFinal(exam, st);
}

/** Guarda el resultado del módulo. En modo estudio corrige Writing/Speaking al momento. */
async function finishModule(exam, st, m, r) {
  if (m === "levelling" || m === "listening" || m === "reading") {
    st.autos[m] = r;
    await saveAuto(exam, r);
    return;
  }
  if (m === "speaking" && st.mode !== "study") { liveSpeaking = r; return; } // modo real: se transcribe todo al final, en mockFinal
  const items = m === "speaking" ? (await speakingItems(exam, r, { silentNoServer: true })) || [] : writingItems(exam, r);
  for (const it of items) if (it.recordings) liveRecs.set(it.task, it.recordings);
  if (!items.length) return;
  if (st.mode === "study") {
    const { ok, failed } = await gradeNow(exam, items, `Your ${m} is being marked`);
    st.graded.push(...ok.map(stripItem));
    st.pending.push(...failed.map(stripItem));
  } else {
    st.pending.push(...items.map(stripItem));
  }
}

/** Pantalla de resultado de un módulo (modo estudio). Resuelve "go" o "exit". */
async function moduleResultScreen(exam, st, m, clock) {
  const last = st.idx >= ORDER.length;
  const nextName = last ? "" : MOD_NAME[ORDER[st.idx]];
  const pageHash = location.hash;
  let body = "";
  if (st.autos[m] && (m === "levelling" || m === "listening" || m === "reading")) {
    body = autoHeaderHTML(exam, st.autos[m]) + reviewAutoHTML(exam, st.autos[m]);
  } else {
    const prefix = m === "speaking" ? "speaking" : "writing";
    const mine = [...st.graded, ...st.pending].filter((x) => x.task.startsWith(prefix)).map(withRecs);
    const failedHere = st.pending.filter((x) => x.task.startsWith(prefix) && x.error && x.error !== "NO_LOCAL");
    body = (mine.length ? gradedSections(mine) : `<div class="notice">No hay respuestas que corregir en este módulo.</div>`)
      + (m === "writing" ? (await modelAnswerHTML(exam.id, "writing-t1")) + (await modelAnswerHTML(exam.id, "writing-t2")) : "")
      + (failedHere.length ? `<p class="small muted">Las que no se pudieron corregir se reintentan al final del examen.</p>` : "");
  }
  $("#app").innerHTML = `<div class="wrap stack">
    <div class="topbar"><span class="brand"><span class="brand-mark">ISE</span>${esc(exam.title)} · modo estudio</span>
      <span class="chip">⏸ Reloj en pausa · quedan ${fmtTime(st.left)}</span></div>
    <h1>Resultado de ${esc(MOD_NAME[m])}</h1>
    ${levelBar(st)}
    ${body}
    <div class="sticky-actions">
      <button class="next-btn" id="cont">${last ? "Ver resultados finales ›" : `Continuar con ${esc(nextName)} ›`}</button>
      ${last ? "" : `<button class="btn" id="exit">Guardar y salir</button>`}</div></div>`;
  window.scrollTo(0, 0);
  return new Promise((res) => {
    $("#cont").onclick = () => res("go");
    $("#exit")?.addEventListener("click", () => res("exit"));
    wireSelfAssess(st.pending, exam.id, (item, result) => {
      applySelf(st, item, result);
      if (location.hash === pageHash) res(moduleResultScreen(exam, st, m, clock));
    });
  });
}

/** Pasa una tarea pendiente a puntuada con la autoevaluación y guarda el examen. */
function applySelf(st, item, result) {
  st.pending = st.pending.filter((x) => x.task !== item.task);
  st.graded.push({ ...stripItem(item), error: undefined, result });
  saveMock(st);
}

/** Final del examen: corrige lo pendiente, muestra notas y guarda el intento. */
async function mockFinal(exam, st, { regrade = true } = {}) {
  const h = await health();
  if (regrade && liveSpeaking) {
    const r = liveSpeaking;
    liveSpeaking = null;
    $("#app").innerHTML = `<div class="marking"><div class="box"><div class="spinner"></div><h2>Test finished</h2><p>Submitting your responses…</p></div></div>`;
    const items = (await speakingItems(exam, r, { silentNoServer: true })) || [];
    for (const it of items) if (it.recordings) liveRecs.set(it.task, it.recordings);
    st.pending.push(...items.map(stripItem));
    saveMock(st);
  }
  if (regrade && st.pending.length && h.local) {
    $("#app").innerHTML = `<div class="marking"><div class="box"><div class="spinner"></div><h2>Test finished</h2><p>Submitting your responses…</p></div></div>`;
    await sleep(800);
    const { ok, failed } = await gradeNow(exam, st.pending.map(({ error, ...it }) => it), "Your exam is being marked");
    st.graded.push(...ok.map(stripItem));
    st.pending = failed.map(stripItem);
    saveMock(st);
  }
  // Versión web: lo pendiente lo puntúa el usuario.
  if (!h.local) st.pending = st.pending.map((it) => ({ ...it, error: "NO_LOCAL" }));
  const mods = moduleScores(st.autos, st.graded);
  const vals = Object.values(mods);
  const min = vals.length ? Math.min(...vals) : null;
  if (!st.pending.length) {
    if (vals.length && !st.recorded) {
      await saveAttempt({ kind: "mock", examId: exam.id, mode: st.mode, modules: mods, minScore: min, cefr: cefrFromScore(min), levelling: st.autos.levelling ? `${st.autos.levelling.correct}/${st.autos.levelling.total}` : null, timeUsed: Math.round(105 * 60 - st.left) });
      st.recorded = true;
    }
    clearMock(exam.id);
  }
  const autos = st.autos;
  $("#app").innerHTML = `<div class="wrap stack">
    <div class="topbar"><a class="brand" href="#/"><span class="brand-mark">ISE</span>Resultados del examen</a><div class="top-actions"><a class="btn small ghost" href="#/history">Historial</a><a class="btn small" href="#/">Inicio</a></div></div>
    <h1>${esc(exam.title)}</h1>
    ${levelBar(st, "Resultado final")}
    ${st.pending.length ? `<div class="notice">${!h.local ? `Te falta puntuar ${st.pending.length === 1 ? "1 tarea" : `${st.pending.length} tareas`} para cerrar el examen` : `${st.pending.length} tarea(s) sin corregir`}${st.pending[0].error && st.pending[0].error !== "NO_LOCAL" ? `: ${esc(st.pending[0].error)}` : ""}. ${h.local ? "Quedan guardadas; puedes reintentarlo ahora o desde la portada." : "Puedes hacerlo ahora o volver desde la portada; las grabaciones se pierden al cerrar la página."}</div>
      ${h.local ? `<button class="btn primary" id="retry">Reintentar corrección pendiente</button>` : ""}` : ""}
    <div style="display:flex;gap:8px;flex-wrap:wrap">${["reading", "listening", "levelling"].filter((k) => autos[k]).map((k) => `<button class="btn small" data-rev="${k}">Revisar ${MOD_NAME[k]}</button>`).join("")}</div>
    ${gradedSections([...st.graded, ...st.pending].map(withRecs))}
    ${await modelAnswerHTML(exam.id, "writing-t1")}${await modelAnswerHTML(exam.id, "writing-t2")}
    <a class="btn" href="#/">Volver al inicio</a></div>`;
  $("#retry")?.addEventListener("click", () => mockFinal(exam, st));
  wireSelfAssess(st.pending.map(withRecs), exam.id, (item, result) => { applySelf(st, item, result); if (location.hash === `#/mock/${exam.id}`) mockFinal(exam, st, { regrade: false }); });
  $$("[data-rev]").forEach((b) => (b.onclick = () => {
    const r = autos[b.dataset.rev];
    $("#app").innerHTML = `<div class="wrap stack"><button class="btn primary" id="backres">‹ Volver a los resultados</button>${autoHeaderHTML(exam, r)}${reviewAutoHTML(exam, r)}</div>`;
    $("#backres").onclick = () => mockFinal(exam, st, { regrade: false });
    window.scrollTo(0, 0);
  }));
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------------- historial

function skillOf(a) {
  if (a.kind === "graded") return a.task.startsWith("writing") ? "Writing" : "Speaking";
  if (a.kind === "auto") return { listening: "Listening", reading: "Reading", levelling: "Levelling" }[a.module];
  if (a.kind === "grammar") return "Gramática";
  if (a.kind === "mock") return "Examen completo";
  return "Otro";
}

function sparkline(points) {
  if (points.length < 2) return "";
  const W = 600, H = 120, pad = 14;
  const xs = (i) => pad + (i / (points.length - 1)) * (W - 2 * pad);
  const ys = (v) => H - pad - (v / 150) * (H - 2 * pad);
  const d = points.map((p, i) => `${i ? "L" : "M"}${xs(i).toFixed(1)},${ys(p).toFixed(1)}`).join(" ");
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Evolución">
    <line x1="${pad}" x2="${W - pad}" y1="${ys(105)}" y2="${ys(105)}" stroke="var(--ok)" stroke-dasharray="4 4"/>
    <text x="${W - pad}" y="${ys(105) - 4}" text-anchor="end" font-size="11" fill="var(--ok)">C1 · 105</text>
    <path d="${d}" fill="none" stroke="var(--accent)" stroke-width="2.5"/>
    ${points.map((p, i) => `<circle cx="${xs(i)}" cy="${ys(p)}" r="3.5" fill="var(--accent)"/>`).join("")}</svg>`;
}

/** Contexto de corrección de una tarea a partir del examen (para recorregir intentos antiguos). */
async function contextFor(examId, task) {
  try {
    const exam = await loadExam(examId);
    const [fam, t] = task.split("-");
    if (fam === "writing") return writingContext(exam, t);
    return speakingContext(exam, t, {});
  } catch { return {}; }
}

async function history(id) {
  const all = await loadHistory();
  if (id) {
    const a = all.find((x) => x.id === id);
    if (a?.kind === "graded") {
      $("#app").innerHTML = `<div class="wrap stack"><div class="topbar"><a class="brand" href="#/history"><span class="brand-mark">ISE</span>Historial</a><div class="top-actions"><a class="btn small" href="#/history">Volver</a></div></div>
        <p class="muted">${esc(new Date(a.ts).toLocaleString("es-ES"))} · ${esc(a.examId || "")}</p>${feedbackHTML(a.task, a.result, { response: a.response })}
        ${a.response ? `<div><button class="btn" id="regrade">↻ Corregir de nuevo</button>${a.context ? "" : ` <span class="small muted">(intento antiguo sin contexto guardado: se usa el del examen)</span>`}</div>` : ""}</div>`;
      $("#regrade")?.addEventListener("click", async () => {
        const ctx = a.context || (a.examId ? await contextFor(a.examId, a.task) : {});
        gradeAndShow({ task: a.task, context: ctx, response: a.response, examId: a.examId, backHref: "#/history" });
      });
      window.scrollTo(0, 0);
      return;
    }
  }
  const skills = ["Speaking", "Listening", "Reading", "Writing"];
  const bySkill = Object.fromEntries(skills.map((s) => [s, all.filter((a) => skillOf(a) === s && a.score != null).reverse().map((a) => a.score)]));
  $("#app").innerHTML = `<div class="wrap stack">
    <div class="topbar"><a class="brand" href="#/"><span class="brand-mark">ISE</span>Historial</a><div class="top-actions"><a class="btn small" href="#/">Inicio</a></div></div>
    <h1>Tu evolución</h1>
    <div class="two-col">${skills.map((s) => {
      const pts = bySkill[s];
      const avg = pts.length ? Math.round(pts.slice(-5).reduce((a, b) => a + b, 0) / Math.min(5, pts.length)) : null;
      return `<section class="card flat"><h3>${s}</h3><div class="small muted">${pts.length} intentos${avg != null ? ` · media últimos 5: <b>${avg}</b> <span class="cefr ${avg >= 105 ? "pass" : "fail"}">${cefrFromScore(avg)}</span>` : ""}</div>${sparkline(pts) || `<p class="small muted" style="margin-top:8px">${pts.length === 1 ? `Último: ${pts[0]}/150` : "Sin datos todavía."}</p>`}</section>`;
    }).join("")}</div>
    ${await statsHTML(all)}
    <section class="card flat"><h3>Todos los intentos</h3>${all.length ? all.map((a) => `<div class="hist-row">
      <span class="when small muted">${esc(new Date(a.ts).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" }))}</span>
      <span><b>${esc(skillOf(a))}</b> <span class="small muted">${esc(a.examId || "")} ${a.kind === "graded" ? esc(taskLabel(a.task)) : esc(a.title || a.module || "")}${a.part ? ` · parte ${esc(a.part)}` : ""}</span></span>
      <span>${a.kind === "mock" ? `<span class="cefr ${a.minScore >= 105 ? "pass" : "fail"}">${esc(a.cefr)}</span> ${Object.entries(a.modules || {}).map(([m, s]) => `${m[0]}${s}`).join(" ")}` : a.score != null ? `${a.score}/150 <span class="cefr ${a.score >= 105 ? "pass" : "fail"}">${esc(a.cefr || cefrFromScore(a.score))}</span>` : `${a.correct}/${a.total}`}</span>
      <span>${a.kind === "graded" && a.result ? `<a class="btn small ghost" href="#/history/${esc(a.id)}">Ver corrección</a>` : ""}</span></div>`).join("") : `<p class="muted">Aún no hay intentos.</p>`}</section>
  </div>`;
}
