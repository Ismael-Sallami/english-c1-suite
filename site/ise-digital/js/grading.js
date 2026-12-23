// Corrección de Writing y Speaking con Antigravity (agy · Gemini Hydrogen) a través del servidor local.
// Pantalla "Your response is being marked…" + página de corrección.

import { $, esc, paras, fmtTime, sleep, health, postJSON, getJSON, saveAttempt, cefrFromScore, store, wordCount, calibrateResult, CAL_VERSION } from "./util.js?v=202612230142";
import { aiBoxHTML, wireAiBox } from "../../ia/prompt.js?v=202612230142";

const TASK_LABEL = {
  "writing-t1": "Writing · Task 1 · Written online communication",
  "writing-t2": "Writing · Task 2 · Writing from sources",
  "speaking-t1": "Speaking · Task 1 · Responding to questions",
  "speaking-t2": "Speaking · Task 2 · Prepared talk",
  "speaking-t3": "Speaking · Task 3 · Interacting",
  "speaking-t4": "Speaking · Task 4 · Summarising",
};
export const taskLabel = (t) => TASK_LABEL[t] || t;

const STEPS = [
  "Response submitted securely",
  "Examiner reading the task and the official rating scale",
  "Assessing content and task fulfilment",
  "Assessing language: grammar, vocabulary and accuracy",
  "Assessing style / delivery",
  "Writing your diagnostic report",
];

/** Lanza un trabajo de corrección. Devuelve jobId o lanza error (p. ej. sin servidor local). */
export async function startGrade(task, context, response, audio = null) {
  const h = await health();
  if (!h.local) throw new Error("NO_LOCAL");
  if (audio && audio.length) {
    // Antigravity escucha las grabaciones: corrige él (sin menú de modelo) y devuelve su propia transcripción.
    const listing = audio.map((a) => `[${a.label}] (spoke ${a.seconds || 0}s)\n(audio file: ${a.file})`).join("\n\n");
    const { jobId } = await postJSON("/api/grade", { task, context, response: listing, grader: "agy", audio: audio.map((a) => a.file) });
    return jobId;
  }
  const grader = await chooseGrader();
  const { jobId } = await postJSON("/api/grade", { task, context, response, grader });
  return jobId;
}

// Speaking: antes de transcribir se elige la vía. "agy" = Antigravity escucha el audio y corrige;
// "gpu" = Whisper local transcribe y luego se elige el modelo corrector como siempre.
const SPK_KEY = "ise.speakingMode";
function chooseSpeakingMode() {
  return new Promise((resolve) => {
    const last = localStorage.getItem(SPK_KEY) || "gpu";
    const opts = [
      ["agy", "Antigravity escucha el audio", "Transcribe y corrige él mismo, también la pronunciación. Gasta algo más de cuota."],
      ["gpu", "Transcribir con Whisper (GPU local)", "Gratis. Después eliges el modelo que corrige el texto."],
    ];
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:9999";
    box.innerHTML = `<div class="card" style="max-width:440px;width:92%;background:#fff;color:#111;padding:20px;border-radius:14px">
      <h3 style="margin-top:0">¿Cómo corrijo tu Speaking?</h3>
      <div class="stack" style="gap:8px">${opts.map(([k, n, d]) => `<button class="btn${k === last ? " primary" : ""}" data-m="${k}" style="text-align:left;width:100%">
        <b>${n}</b><br><span class="small" style="opacity:.8">${esc(d)}</span></button>`).join("")}</div></div>`;
    document.body.appendChild(box);
    box.addEventListener("click", (e) => {
      const m = e.target.closest("[data-m]")?.dataset.m;
      if (!m) return;
      localStorage.setItem(SPK_KEY, m);
      box.remove();
      resolve(m);
    });
  });
}

/** Procesa grabaciones de Speaking según la vía elegida. Rellena rec.text (gpu) o rec.file (agy). Devuelve la vía. */
export async function processRecordings(recs, setStatus = () => {}) {
  const mode = await chooseSpeakingMode();
  let k = 0;
  for (const rec of recs) {
    k++;
    setStatus(mode === "agy" ? `Uploading ${k} of ${recs.length}…` : `Transcribing ${k} of ${recs.length}…`);
    if (!rec.blob || rec.blob.size < 1000) { rec.text = ""; continue; }
    try {
      const headers = { "Content-Type": rec.blob.type || "audio/webm", "X-Prompt": encodeURIComponent(rec.label || "") };
      if (mode === "agy") headers["X-No-Transcribe"] = "1";
      const d = await (await fetch("/api/transcribe", { method: "POST", headers, body: rec.blob })).json();
      rec.text = d.error ? "" : d.text || "";
      if (mode === "agy" && d.audio) rec.file = d.audio;
    } catch { rec.text = ""; }
  }
  return mode;
}

/** Lista de audios para startGrade (solo vía agy). */
export const audioOf = (recs) => (recs || []).filter((r) => r.file).map((r) => ({ label: r.label, seconds: r.seconds, file: r.file }));

// Antes de corregir se pregunta con qué modelo. Se recuerda la última elección; en un examen completo
// (varias tareas seguidas) se pregunta una sola vez.
const GRADER_KEY = "ise.grader";
let pendingChoice = null;
function chooseGrader() {
  if (pendingChoice) return pendingChoice;
  pendingChoice = new Promise(async (resolve) => {
    let q = {};
    try { q = await (await fetch("/api/quota", { cache: "no-store" })).json(); } catch { /* sin datos */ }
    const pct = typeof q.agy === "number" ? `${Math.round(q.agy)} % semanal` : "cuota desconocida";
    const autoName = q.auto === "agy" ? "Antigravity" : "Copilot";
    const last = localStorage.getItem(GRADER_KEY) || "auto";
    const opts = [
      ["auto", "Automático", `Ahora usaría ${autoName} (Antigravity si le queda ≥ ${q.min ?? 10} %)`],
      ["agy", "Antigravity", `Gemini Hydrogen · ${pct}`],
      ["copilot", "Copilot", "Nota ajustada a la escala de Antigravity"],
      ["haiku", "Claude Haiku", "Sin ajuste de escala (más severo)"],
    ];
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:9999";
    box.innerHTML = `<div class="card" style="max-width:440px;width:92%;background:#fff;color:#111;padding:20px;border-radius:14px">
      <h3 style="margin-top:0">¿Con qué modelo corrijo?</h3>
      <div class="stack" style="gap:8px">${opts.map(([k, n, d]) => `<button class="btn${k === last ? " primary" : ""}" data-g="${k}" style="text-align:left;width:100%">
        <b>${n}</b><br><span class="small" style="opacity:.8">${esc(d)}</span></button>`).join("")}</div></div>`;
    document.body.appendChild(box);
    box.addEventListener("click", (e) => {
      const g = e.target.closest("[data-g]")?.dataset.g;
      if (!g) return;
      localStorage.setItem(GRADER_KEY, g);
      box.remove();
      setTimeout(() => { pendingChoice = null; }, 1500);
      resolve(g === "auto" ? null : g);
    });
  });
  return pendingChoice;
}

export async function waitJob(jobId, onTick = () => {}) {
  const t0 = Date.now();
  let fails = 0;
  for (;;) {
    await sleep(2500);
    onTick((Date.now() - t0) / 1000);
    let job;
    try {
      const r = await fetch(`/api/job/${jobId}`, { cache: "no-store" });
      if (r.status === 404) throw new Error("GONE");
      job = await r.json();
      fails = 0;
    } catch (e) {
      // Servidor caído o reiniciado: avisar en vez de quedarse cargando para siempre.
      if (e.message === "GONE" || ++fails >= 6) throw new Error("Se perdió la conexión con el servidor local (¿se cerró ./start.sh?). Tu respuesta está guardada: vuelve a arrancarlo y pulsa «Reintentar corrección».");
      continue;
    }
    onTick((Date.now() - t0) / 1000, job);
    if (job.status === "done") return job;
    if (job.status === "error") throw new Error(job.error || "Error en la corrección");
  }
}

/** Pantalla de carga mientras se corrigen uno o varios trabajos. jobs = [{task, jobId}]. */
export async function markingScreen(jobs, title = "Your response is being marked") {
  const app = $("#app");
  const open = store.get("liveOpen", false);
  app.innerHTML = `<div class="marking"><div class="box">
    <div class="spinner"></div>
    <h2>${esc(title)}…</h2>
    <p style="opacity:.85">A trained examiner is applying the official ISE Digital rating scale. El corrector se selecciona automáticamente según la cuota disponible.</p>
    <div class="steps">${STEPS.map((s, i) => `<div data-i="${i}">${esc(s)}</div>`).join("")}</div>
    <div class="elapsed">00:00</div>
    <p class="small" style="opacity:.7;margin-top:10px" id="mk-count">${jobs.length > 1 ? `0 de ${jobs.length} tareas corregidas · se corrigen de una en una` : "Suele tardar entre 1 y 2 min."}</p>
    <details class="live" ${open ? "open" : ""}><summary>Ver qué está haciendo el corrector</summary><div id="live-body"></div></details>
  </div></div>`;
  $("details.live", app).addEventListener("toggle", (e) => store.set("liveOpen", e.target.open));
  const stepEls = [...app.querySelectorAll(".steps div")];
  const elapsedEl = app.querySelector(".elapsed");
  const t0 = Date.now();
  const latest = new Map(jobs.map((j) => [j.jobId, { status: "queued", log: [] }]));
  const STATUS = { queued: "En cola", running: "Corrigiendo", done: "Hecho", error: "Error" };
  const GRADER = { agy: "Antigravity", copilot: "Copilot", haiku: "Claude Haiku" };
  const renderLive = () => {
    const body = $("#live-body", app);
    if (!body) return;
    body.innerHTML = jobs.map((j) => {
      const job = latest.get(j.jobId) || {};
      const log = (job.log || []).slice(-8).map((l) => `<div><span class="t">${esc(l.t)}</span> ${esc(l.text)}</div>`).join("");
      const beat = job.status === "running" && job.updated ? `<div><span class="t">ahora</span> ⏳ Pensando… última actividad hace ${Math.max(0, Math.round(Date.now() / 1000 - job.updated))} s</div>` : "";
      const live = job.status === "running" && job.live ? `<pre class="live-text">${esc(job.live.slice(-700))}</pre>` : "";
      return `<div class="live-job"><div class="live-head"><b>${esc(taskLabel(j.task))}</b><span class="live-st ${esc(job.status || "")}">${STATUS[job.status] || "…"}</span></div>${job.grader ? `<div><b>Corrector: ${esc(GRADER[job.grader] || job.grader)}</b></div>` : ""}${log}${beat}${live}</div>`;
    }).join("");
    const done = [...latest.values()].filter((x) => x.status === "done" || x.status === "error").length;
    if (jobs.length > 1) $("#mk-count", app).textContent = `${done} de ${jobs.length} tareas corregidas · se corrigen de una en una`;
  };
  renderLive();
  const anim = setInterval(() => {
    const s = (Date.now() - t0) / 1000;
    elapsedEl.textContent = fmtTime(s);
    renderLive();
    const k = Math.min(STEPS.length - 1, Math.floor(Math.log2(1 + s / 4)) + 1);
    stepEls.forEach((el, i) => { el.className = i < k ? "done" : i === k ? "on" : ""; });
  }, 500);
  const results = await Promise.all(jobs.map(async (j) => {
    try {
      const job = await waitJob(j.jobId, (_, jb) => { if (jb) { latest.set(j.jobId, jb); renderLive(); } });
      return { ...j, result: calibrateResult(j.task, job.result), elapsed: job.elapsed, model: job.model };
    } catch (e) { latest.set(j.jobId, { status: "error", log: [{ t: "", text: e.message }] }); renderLive(); return { ...j, error: e.message }; }
  }));
  clearInterval(anim);
  stepEls.forEach((el) => (el.className = "done"));
  await sleep(500);
  return results;
}

// ---------------------------------------------------------------- informe

function pips(band, max) {
  let out = "";
  for (let i = 1; i <= max; i++) out += `<i class="${i <= band ? "on" : ""}"></i>`;
  return `<div class="pips" aria-label="${band} de ${max}">${out}</div>`;
}

function gauge(score) {
  const s = Math.max(0, Math.min(150, Math.round(score || 0)));
  const col = s >= 105 ? "var(--ok)" : s >= 80 ? "var(--warn)" : "var(--bad)";
  return `<div class="gauge" style="--p:${(s / 150) * 100};--g-col:${col}"><div><b>${s}</b><span class="small muted">/ 150</span></div></div>`;
}

/** Diff por palabras (LCS): <del> lo que quitas, <ins> lo que añades. Conserva saltos de línea. */
export function wordDiffHTML(a, b) {
  const tok = (t) => String(t || "").match(/\n+|[^\s]+/g) || [];
  const A = tok(a), B = tok(b);
  if (A.length * B.length > 4e6) return esc(b); // texto enorme: sin diff
  const n = A.length, m = B.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0;
  const w = (t) => (t.startsWith("\n") ? t.replace(/\n/g, "<br>") : esc(t));
  const push = (kind, t) => { const last = out[out.length - 1]; if (last && last.kind === kind && !t.startsWith("\n")) last.t.push(t); else out.push({ kind, t: [t] }); };
  while (i < n && j < m) {
    if (A[i] === B[j]) { push("=", A[i]); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) push("-", A[i++]);
    else push("+", B[j++]);
  }
  while (i < n) push("-", A[i++]);
  while (j < m) push("+", B[j++]);
  return out.map((g) => {
    const txt = g.t.map(w).join(" ").replace(/ ?<br> ?/g, "<br>");
    return g.kind === "=" ? txt : g.kind === "-" ? `<del class="dmin">${txt}</del>` : `<ins class="dmin">${txt}</ins>`;
  }).join(" ").replace(/ ?<br> ?/g, "<br>");
}

/** HTML de una corrección individual. extra = {response, recordings[], copyWarnings[]} */
export function feedbackHTML(task, r, extra = {}) {
  if (r.selfAssessed) return selfResultHTML(task, r, extra);
  const pass = (r.estimatedScore || 0) >= 105;
  const arr = (x) => (Array.isArray(x) ? x : []); // un corrector puede devolver basura: nunca romper la página
  r = { ...r, criteria: arr(r.criteria).filter((c) => c && typeof c === "object"), errors: arr(r.errors), strengths: arr(r.strengths), improvements: arr(r.improvements), usefulExpressions: arr(r.usefulExpressions) };
  const crit = r.criteria.map((c) => `
    <div class="crit"><div><b>${esc(c.name)}</b>${pips(Math.round(c.band), Math.round(c.maxBand || 5))}<span class="small muted">Band ${esc(c.band)} / ${esc(c.maxBand)}</span></div>
    <div>${esc(c.justification)}</div></div>`).join("");
  const errs = (r.errors || []).length
    ? `<div class="table-scroll"><table class="err-table"><thead><tr><th>Tu texto</th><th>Corrección</th><th>Tipo</th><th>Por qué</th></tr></thead><tbody>${
      r.errors.map((e) => `<tr><td class="orig">${esc(e.original)}</td><td class="fix">${esc(e.correction)}</td><td><span class="tag">${esc(e.type)}</span></td><td>${esc(e.explanation)}</td></tr>`).join("")
    }</tbody></table></div>`
    : `<p class="muted">No se han detectado errores de lengua.</p>`;
  const recs = (extra.recordings || []).filter((x) => x.url).map((x) => `<div class="small"><b>${esc(x.label)}</b><br><audio controls src="${x.url}" style="width:100%"></audio></div>`).join("");
  const minimal = r.minimalC1Version && extra.response ? `<section class="card flat stack">
      <h3>Tu respuesta con los cambios mínimos para C1</h3>
      <p class="small muted">Tu texto casi igual: <del class="dmin">tachado</del> = quitar · <ins class="dmin">verde</ins> = añadir. Aprende estos cambios primero.</p>
      <div class="prose diff-min">${wordDiffHTML(extra.response, r.minimalC1Version)}</div>
      <details><summary class="small">Ver la versión mínima sin marcas</summary><div class="prose" style="margin-top:8px">${esc(r.minimalC1Version)}</div></details>
    </section>` : "";
  return `
  <section class="card flat stack">
    <div class="score-hero">${gauge(r.estimatedScore)}
      <div>
        <div class="small muted">${esc(taskLabel(task))}</div>
        <h2 style="margin:4px 0 8px">Nivel estimado <span class="cefr ${pass ? "pass" : "fail"}">${esc(r.overallCefr || cefrFromScore(r.estimatedScore))}</span></h2>
        <p><b>${esc(r.quickReason || r.summary)}</b></p>
        ${r.rawScore != null ? `<p class="small muted">Nota calibrada con muestras oficiales de Trinity (el corrector dio ${Math.round(r.rawScore)}).</p>` : ""}
        <p class="small muted" style="margin-top:6px">C1 empieza en 105/150 · C2 en 130. Estimación de un modelo de IA con la rating scale oficial: orientativa, no oficial.</p>
      </div>
    </div>
  </section>
  ${(extra.copyWarnings || []).length ? `<div class="copy-warn">⚠ Fragmentos casi literales de las fuentes (no puntúan): ${extra.copyWarnings.map((w) => `“${esc(w)}”`).join(" · ")}</div>` : ""}
  ${minimal}
  <details class="card flat full-fb" ${minimal ? "" : "open"}><summary style="cursor:pointer;font-weight:700">Ver corrección completa (criterios, errores, expresiones, versión C1/C2)</summary>
  <div class="stack" style="margin-top:14px">
  ${r.quickReason ? `<section class="card flat"><h3>Resumen</h3><p>${esc(r.summary)}</p></section>` : ""}
  <section class="card flat"><h3>Criterios (rating scale oficial)</h3>${crit}</section>
  <div class="two-col">
    <section class="card flat"><h3>Puntos fuertes</h3><ul class="list-clean good">${(r.strengths || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ul></section>
    <section class="card flat"><h3>Qué mejorar</h3><ul class="list-clean todo">${(r.improvements || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ul></section>
  </div>
  <section class="card flat"><h3>Errores (${(r.errors || []).length})</h3>${errs}</section>
  ${(r.usefulExpressions || []).length ? `<section class="card flat"><h3>Expresiones C1 que podrías haber usado</h3><ul class="list-clean todo">${r.usefulExpressions.map((s) => `<li>${esc(s)}</li>`).join("")}</ul></section>` : ""}
  <div class="two-col">
    <section class="card flat"><h3>Tu respuesta</h3>${recs ? `<div class="stack" style="margin-bottom:12px">${recs}</div>` : ""}<div class="prose">${esc(extra.response || "")}</div></section>
    <section class="card flat"><h3>Versión mejorada (C1/C2)</h3><div class="prose">${esc(r.improvedVersion || "")}</div></section>
  </div>
  </div></details>`;
}

export function noServerHTML() {
  return `<div class="notice info"><b>Writing y Speaking se autoevalúan en la versión web.</b> Al terminar verás tus respuestas y grabaciones junto a los criterios para puntuarte. También puedes <a href="../ia/" target="_blank" rel="noopener">pedirle la corrección a tu propia IA</a> con un prompt ya preparado.</div>`;
}

// ---------------------------------------------------------------- autoevaluación (versión web, sin corrector)

// Descriptores propios, resumidos para autoevaluarse: no reproducen la rating scale de Trinity.
const SELF_LEVELS = [
  { id: "B1", band: 2, score: 65 }, { id: "B2", band: 3, score: 92 },
  { id: "C1", band: 4, score: 117 }, { id: "C2", band: 5, score: 140 },
];
const SELF_CRITERIA = {
  task: ["Cumplimiento de la tarea", ["Falta algún punto o me salgo del tema", "Cubro todos los puntos, con poco desarrollo", "Cubro y desarrollo todo con razones y ejemplos", "Desarrollo completo, preciso y con matices"]],
  sources: ["Uso de las fuentes", ["Copio frases o uso una sola fuente", "Uso las fuentes, casi sin relacionarlas", "Parafraseo y combino todas las fuentes", "Sintetizo las fuentes y las valoro con criterio propio"]],
  mediation: ["Resumen de lo escuchado", ["Recojo ideas sueltas", "Recojo las ideas principales", "Recojo las ideas y distingo quién dice qué", "Sintetizo las posturas con precisión y matices"]],
  language: ["Lengua: gramática y vocabulario", ["Frases simples y errores frecuentes", "Variedad suficiente, con errores que no impiden entender", "Estructuras complejas y vocabulario preciso, pocos errores", "Dominio amplio y natural, errores muy raros"]],
  style: ["Organización y registro", ["Ideas en lista, registro irregular", "Orden claro con conectores básicos", "Texto cohesionado y registro adecuado de principio a fin", "Texto fluido y elegante, registro impecable"]],
  delivery: ["Fluidez y pronunciación", ["Muchas pausas, a veces cuesta entenderme", "Se me entiende, con pausas para buscar palabras", "Hablo con fluidez y pronunciación clara", "Fluidez natural y entonación eficaz"]],
};
const SELF_BY_TASK = {
  "writing-t1": ["task", "language", "style"], "writing-t2": ["task", "sources", "language", "style"],
  "speaking-t1": ["task", "language", "delivery"], "speaking-t2": ["task", "language", "delivery"],
  "speaking-t3": ["task", "language", "delivery"], "speaking-t4": ["mediation", "language", "delivery"],
};

export function recordingsHTML(recordings) {
  return (recordings || []).filter((x) => x.url).map((x) => `<div class="small"><b>${esc(x.label)}</b><audio controls src="${x.url}" style="width:100%;margin-top:6px"></audio></div>`).join("");
}

/** Formulario de autoevaluación de una tarea. Se activa con wireSelfAssess. */
export function selfAssessHTML(task) {
  const crit = (SELF_BY_TASK[task] || []).map((key) => {
    const [name, desc] = SELF_CRITERIA[key];
    return `<fieldset class="self-crit"><legend>${name}</legend>${SELF_LEVELS.map((l, i) => `<label><input type="radio" name="${key}" value="${i}" required><span><b>${l.id}</b> ${desc[i]}</span></label>`).join("")}</fieldset>`;
  }).join("");
  return `<form class="self-assess stack" data-self="${esc(task)}"><h3>Autoevaluación</h3>
    <p class="small muted">Elige en cada criterio la frase que mejor describe tu respuesta. La nota resultante es orientativa.</p>
    ${aiBoxHTML(task, "../ia/", task.startsWith("speaking"))}
    ${crit}<div><button class="btn primary" type="submit">Guardar mi nota</button></div></form>`;
}

/** Activa los formularios de la página. onSaved(item, result) se llama tras guardar en el historial. */
export function wireSelfAssess(items, examId, onSaved) {
  for (const form of document.querySelectorAll("form[data-self]")) {
    const item = items.find((x) => x.task === form.dataset.self);
    if (!item) continue;
    const spoken = item.task.startsWith("speaking");
    // En la web, el "response" de Speaking solo lista las grabaciones: la transcripción la pone cada persona.
    wireAiBox(form, item.task, { exam: "ise", skill: spoken ? "speaking" : "writing", task: taskLabel(item.task), context: item.context, response: spoken ? "" : item.response });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      form.querySelector("button[type=submit]").disabled = true;
      const data = new FormData(form);
      const picked = SELF_BY_TASK[item.task].map((key) => ({ key, i: Number(data.get(key)) }));
      const score = Math.round(picked.reduce((n, p) => n + SELF_LEVELS[p.i].score, 0) / picked.length);
      const result = {
        selfAssessed: true, calVersion: CAL_VERSION, estimatedScore: score, overallCefr: cefrFromScore(score),
        criteria: picked.map((p) => ({ name: SELF_CRITERIA[p.key][0], band: SELF_LEVELS[p.i].band, maxBand: 5, justification: `${SELF_LEVELS[p.i].id}. ${SELF_CRITERIA[p.key][1][p.i]}.` })),
      };
      await saveAttempt({ kind: "graded", task: item.task, examId, score, cefr: result.overallCefr, response: item.response, result, context: item.context });
      onSaved(item, result);
    });
  }
}

function selfResultHTML(task, r, extra) {
  const recs = recordingsHTML(extra.recordings);
  return `<section class="card flat"><div class="score-hero">${gauge(r.estimatedScore)}<div><div class="small muted">${esc(taskLabel(task))} · autoevaluación</div>
      <h2 style="margin:4px 0">Tu nivel <span class="cefr ${r.estimatedScore >= 105 ? "pass" : "fail"}">${esc(r.overallCefr)}</span></h2>
      <p class="small muted">Nota calculada con lo que has marcado en cada criterio. C1 empieza en 105/150.</p></div></div></section>
    <section class="card flat"><h3>Criterios</h3>${r.criteria.map((c) => `<div class="crit"><div><b>${esc(c.name)}</b>${pips(c.band, c.maxBand)}</div><div>${esc(c.justification)}</div></div>`).join("")}</section>
    <section class="card flat"><h3>Tu respuesta</h3>${recs ? `<div class="stack">${recs}</div>` : `<div class="prose">${esc(extra.response || "")}</div>`}</section>`;
}

/** Corrige una tarea suelta (modo práctica): pantalla de carga + informe + guardado en historial. */
export async function gradeAndShow({ task, context, response, examId, recordings = [], copyWarnings = [], backHref = "#/", audio = null }) {
  const here = location.hash;
  let jobId;
  try { jobId = await startGrade(task, context, response, audio); }
  catch (e) {
    const web = e.message === "NO_LOCAL";
    const recs = recordingsHTML(recordings);
    const page = async (body) => {
      const model = await modelAnswerHTML(examId, task);
      if (location.hash !== here) return;
      $("#app").innerHTML = `<div class="wrap stack"><div class="topbar"><a class="brand" href="#/"><span class="brand-mark">ISE</span>${esc(taskLabel(task))}</a><div class="top-actions"><a class="btn small" href="${backHref}">Volver</a></div></div>
        ${body}${model}<a class="btn" href="${backHref}">Volver</a></div>`;
      window.scrollTo(0, 0);
    };
    await page(`${web ? "" : `<div class="notice">${esc(e.message)}</div>`}
      ${copyWarnings.length ? `<div class="copy-warn">⚠ Fragmentos casi literales de las fuentes: ${copyWarnings.map((w) => `“${esc(w)}”`).join(" · ")}</div>` : ""}
      <section class="card flat"><h3>Tu respuesta</h3>${recs ? `<div class="stack">${recs}</div>` : `<div class="prose">${esc(response)}</div>`}</section>
      ${web ? `<section class="card flat">${selfAssessHTML(task)}</section>` : ""}`);
    if (web) wireSelfAssess([{ task, response, context }], examId, (_, r) => page(feedbackHTML(task, r, { response, recordings })));
    return;
  }
  const [res] = await markingScreen([{ task, jobId }]);
  if (res.result?.transcript) response = res.result.transcript; // vía agy: la transcripción la hizo él
  // Si te fuiste a otra página mientras corregía, se guarda en el Historial pero no se pinta encima.
  if (location.hash !== here) {
    const r = res.result;
    if (r) await saveAttempt({ kind: "graded", task, examId, score: Math.round(r.estimatedScore || 0), cefr: r.overallCefr, response, result: r, jobId, elapsed: res.elapsed, context });
    return;
  }
  await renderResultPage(task, res, { response, recordings, copyWarnings, backHref, examId, context, jobId, audio });
}

export async function renderResultPage(task, res, { response, recordings, copyWarnings, backHref, examId, context, jobId, audio = null }) {
  const app = $("#app");
  if (res.error) {
    app.innerHTML = `<div class="wrap stack"><h1>No se pudo corregir</h1><div class="notice">${esc(res.error)}</div>
      <p class="muted">Suele deberse a la cuota de Antigravity (ventana de 5 h). Tu respuesta:</p>
      <section class="card flat"><div class="prose">${esc(response)}</div></section>
      <div class="row" style="display:flex;gap:8px"><button class="btn primary" id="retry">Reintentar corrección</button><a class="btn" href="${backHref}">Volver</a></div></div>`;
    $("#retry").onclick = () => gradeAndShow({ task, context, response, examId, recordings, copyWarnings, backHref, audio });
    return;
  }
  const r = res.result;
  await saveAttempt({ kind: "graded", task, examId, score: Math.round(r.estimatedScore || 0), cefr: r.overallCefr, response, result: r, jobId, elapsed: res.elapsed, context });
  app.innerHTML = `<div class="wrap stack">
    <div class="topbar"><a class="brand" href="#/"><span class="brand-mark">ISE</span>Corrección</a>
      <div class="top-actions"><button class="btn small ghost" id="regrade" title="Vuelve a corregir la misma respuesta">↻ Corregir de nuevo</button><a class="btn small ghost" href="#/history">Historial</a><a class="btn small" href="${backHref}">Volver</a></div></div>
    ${feedbackHTML(task, r, { response, recordings, copyWarnings })}
    ${await modelAnswerHTML(examId, task)}
    <p class="small muted">Corregido por ${esc(graderName(res.model))} en ${esc(res.elapsed)} s.${r.scoreFromBands ? " Nota calculada con la media de bandas (el corrector no la dio)." : ""}</p>
    <div><button class="btn" id="regrade2">↻ Corregir de nuevo</button></div>
  </div>`;
  for (const b of ["#regrade", "#regrade2"]) $(b).onclick = () => gradeAndShow({ task, context, response, examId, recordings, copyWarnings, backHref, audio });
  window.scrollTo(0, 0);
}

/** Respuesta modelo C1 de una tarea de Writing (data/models.json), plegada. "" si no hay. */
let _models = null;
export async function modelAnswerHTML(examId, task) {
  const which = { "writing-t1": "t1", "writing-t2": "t2" }[task];
  if (!which || !examId) return "";
  try { _models = _models || (await getJSON("data/models.json")); } catch { return ""; }
  const m = _models[examId]?.[which];
  if (!m) return "";
  return `<details class="card flat"><summary style="cursor:pointer;font-weight:700">Respuesta modelo C1 (${wordCount(m.text)} palabras)</summary>
    <div class="prose" style="margin-top:10px">${paras(m.text)}</div>
    <h4 style="margin:12px 0 4px">Por qué puntúa bien</h4><ul>${m.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>
    <p class="small muted">Es una referencia para comparar estructura y lenguaje: no la memorices, en el examen la tarea será distinta.</p></details>`;
}

/** Detecta fragmentos de ≥ 7 palabras copiados de las fuentes. */
export function copyCheck(text, sources) {
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9' ]+/g, " ").split(/\s+/).filter(Boolean);
  const src = sources.map((s) => " " + norm(s).join(" ") + " ").join("|");
  const w = norm(text);
  const hits = [];
  for (let i = 0; i + 7 <= w.length; i++) {
    const gram = w.slice(i, i + 7).join(" ");
    if (src.includes(" " + gram + " ")) {
      let j = i + 7;
      while (j < w.length && src.includes(" " + w.slice(i, j + 1).join(" ") + " ")) j++;
      hits.push(w.slice(i, j).join(" "));
      i = j;
    }
  }
  return hits;
}

export { paras };

function graderName(model) {
  const m = String(model || "agy");
  if (m.startsWith("copilot")) return "Copilot (nota ajustada a la escala de Antigravity)";
  if (m.startsWith("haiku")) return "Claude Haiku";
  return "Antigravity";
}
