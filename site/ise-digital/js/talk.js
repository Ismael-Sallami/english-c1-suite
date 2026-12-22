// Speaking Task 2 · Prepared talk: temas propios, notas que se llevan al examen, guion modelo y ensayo cronometrado.

import { $, esc, paras, fmtTime, store, toast, getJSON, health, wordCount } from "./util.js?v=202612230043";
import { record, say, micReady, stopAudio } from "./audio.js?v=202612230043";
import { gradeAndShow, processRecordings, audioOf } from "./grading.js?v=202612230043";

const GENERIC_FOLLOWUPS = [
  "What advice would you give to someone who wants to learn more about this topic?",
  "Why did you choose this topic?",
  "How do you think this situation will change in the next ten years?",
  "Do people in your country generally agree with your view? Why, or why not?",
];

let _data = null;
async function data() {
  if (!_data) _data = await getJSON("data/talks.json");
  return _data;
}
const customTopics = () => store.get("talks:custom", []);
async function allTopics() {
  const d = await data();
  return [...d.topics, ...customTopics().map((t) => ({ ...t, custom: true }))];
}
const notesOf = (t) => store.get(`talk-notes:${t.id}`, null) ?? t.notes ?? "";
const examTopic = () => store.get("topic", "");

function topbar(title, back = "#/") {
  return `<div class="topbar"><a class="brand" href="#/"><span class="brand-mark">ISE</span>${esc(title)}</a><div class="top-actions"><a class="btn small" href="${back}">Volver</a></div></div>`;
}

export async function talkHome() {
  const d = await data();
  const topics = await allTopics();
  const cur = examTopic();
  $("#app").innerHTML = `<div class="wrap stack">
    ${topbar("Charla · Speaking Task 2")}
    <section class="hero"><h1>Delivering a prepared talk</h1>
      <p>En el examen hablas <b>2 minutos</b> sobre un tema que eliges y preparas tú, y después respondes a <b>una pregunta de seguimiento en 30 segundos</b>. Puedes llevar tus <b>topic notes</b> en papel (la guía oficial del candidato las permite), pero no puedes leer un guion memorizado.</p></section>
    <section class="card flat"><h3>Claves</h3><ul>${d.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></section>
    <h2 class="section-title">Temas <span class="muted">el marcado con ★ es el que usa la Task 2 de los exámenes</span></h2>
    <div class="grid">${topics.map((t) => `<a class="card" href="#/talk/${encodeURIComponent(t.id)}" style="text-decoration:none">
      <h3>${cur && cur === t.title ? "★ " : ""}${esc(t.title)}</h3>
      <div class="meta">${t.custom ? "Tema propio" : "Notas, guion modelo y preguntas de seguimiento"}</div><span class="btn small primary">Preparar y ensayar</span></a>`).join("")}</div>
    <section class="card flat stack"><h3>Añadir un tema</h3>
      <input class="ex-input" id="nt-title" placeholder="Título del tema (en inglés)">
      <textarea class="notepad" id="nt-notes" placeholder="Tus notas: palabras clave, estructura, ejemplos…" style="min-height:120px"></textarea>
      <div><button class="btn primary" id="nt-add">Añadir tema</button></div></section>
  </div>`;
  $("#nt-add").onclick = () => {
    const title = $("#nt-title").value.trim();
    if (title.length < 5) return toast("Escribe un título");
    const id = `c-${Date.now().toString(36)}`;
    store.set("talks:custom", [...customTopics(), { id, title, notes: $("#nt-notes").value }]);
    location.hash = `#/talk/${id}`;
  };
  window.scrollTo(0, 0);
}

export async function talkTopic(id) {
  const t = (await allTopics()).find((x) => x.id === id);
  if (!t) { location.hash = "#/talk"; return; }
  const using = examTopic() === t.title;
  $("#app").innerHTML = `<div class="wrap stack">
    ${topbar("Charla", "#/talk")}
    <h1 style="margin:0">${esc(t.title)}</h1>
    <div class="row" style="display:flex;gap:8px;flex-wrap:wrap">
      <a class="btn primary" href="#/talk/${encodeURIComponent(t.id)}/rehearse">🎙 Ensayar: 2 min + follow-up</a>
      <button class="btn" id="use">${using ? "★ Es tu tema del examen" : "Usar en la Task 2 de los exámenes"}</button>
      ${t.custom ? `<button class="btn ghost" id="del">Borrar tema</button>` : ""}
    </div>
    <section class="card flat stack"><h3>Tus topic notes <span class="small muted">(lo que llevarás en papel · se guardan solas)</span></h3>
      <textarea class="notepad" id="notes" style="min-height:300px">${esc(notesOf(t))}</textarea>
      <div class="small muted" id="saved">Guardado en este navegador.</div></section>
    ${t.outline ? `<section class="card flat"><h3>Estructura</h3><ol>${t.outline.map((o) => `<li>${esc(o)}</li>`).join("")}</ol></section>` : ""}
    ${t.model ? `<details class="card flat"><summary style="cursor:pointer;font-weight:700">Charla modelo (${wordCount(t.model)} palabras ≈ 1 min 45 s a ritmo tranquilo, deja margen) · para inspirarte, no para memorizar</summary><div class="prose" style="margin-top:10px">${paras(t.model)}</div></details>` : ""}
    ${t.phrases ? `<section class="card flat"><h3>Expresiones C1 para esta charla</h3><ul>${t.phrases.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></section>` : ""}
    <section class="card flat"><h3>Posibles preguntas de seguimiento (30 s)</h3><ul>${(t.followups || GENERIC_FOLLOWUPS).map((q) => `<li>${esc(q)}</li>`).join("")}</ul>
      <p class="small muted">Responde directo en la primera frase, añade una razón y un ejemplo.</p></section>
  </div>`;
  $("#notes").addEventListener("input", (e) => {
    store.set(`talk-notes:${t.id}`, e.target.value);
    if (examTopic() === t.title) store.set("topicNotes", e.target.value);
    const sv = $("#saved"); if (sv) sv.textContent = "✓ Guardado";
  });
  $("#use").onclick = () => { store.set("topic", t.title); store.set("topicNotes", $("#notes").value); toast("La Task 2 de los exámenes usará este tema"); talkTopic(id); };
  $("#del")?.addEventListener("click", () => { store.set("talks:custom", customTopics().filter((x) => x.id !== t.id)); location.hash = "#/talk"; });
  window.scrollTo(0, 0);
}

async function transcribe(blob, label = "") {
  if (!blob || blob.size < 1000) return "";
  try {
    const r = await fetch("/api/transcribe", { method: "POST", headers: { "Content-Type": blob.type || "audio/webm", "X-Prompt": encodeURIComponent(label) }, body: blob });
    const d = await r.json();
    return d.error ? "" : d.text || "";
  } catch { return ""; }
}

export async function talkRehearse(id) {
  const t = (await allTopics()).find((x) => x.id === id);
  if (!t) { location.hash = "#/talk"; return; }
  const back = `#/talk/${encodeURIComponent(t.id)}`;
  $("#app").innerHTML = `<div class="wrap stack">
    ${topbar("Ensayo · Prepared talk", back)}
    <div class="split"><div class="panel"><div class="platform">📝 Topic notes</div><textarea class="notepad" readonly style="min-height:380px">${esc(notesOf(t))}</textarea></div>
    <div class="panel stack"><h2 style="margin:0">${esc(t.title)}</h2>
      <p>Como en el examen: cuando pulses empezar, la grabación arranca sola. Tienes <b>2 minutos</b>. Después oirás una pregunta y tendrás <b>30 segundos</b>.</p>
      <div class="audio-box" id="rec"><span class="status">Pulsa empezar cuando estés listo.</span></div>
      <div id="fq" class="instructions"></div>
      <div><button class="btn primary" id="go">Empezar la charla</button></div></div></div></div>`;
  const here = location.hash;
  $("#go").onclick = async () => {
    const go = $("#go");
    if (go.disabled) return;
    go.disabled = true;
    if (!(await micReady())) { go.disabled = false; return toast("Permite el micrófono en el navegador"); }
    go.remove();
    const box = $("#rec");
    const step = async (secs) => {
      box.innerHTML = `<span class="rec-dot"></span><span class="status">Record your response now</span><span class="big-count" id="rc">${fmtTime(secs)}</span><div class="bar rec"><i id="rb"></i></div><button class="btn small ghost" id="stop">Terminar</button>`;
      const p = record(secs, (l) => { $("#rc").textContent = fmtTime(l); $("#rb").style.width = `${(1 - l / secs) * 100}%`; });
      $("#stop").onclick = () => p.stop();
      const leave = () => p.stop();
      window.addEventListener("hashchange", leave, { once: true });
      const r = await p;
      window.removeEventListener("hashchange", leave);
      if (location.hash !== here) return r;
      if (box.isConnected) box.innerHTML = `<span class="status">✓ Response recorded</span>`;
      return r;
    };
    const talk = await step(120);
    if (location.hash !== here) return;
    const pool = t.followups || GENERIC_FOLLOWUPS;
    const fq = pool[Math.floor(Math.random() * pool.length)];
    box.innerHTML = `<span class="status">🔊 Listen…</span>`;
    await say(`talk/${t.id}`, fq);
    $("#fq").innerHTML = `<b>Follow-up:</b> ${esc(fq)}`;
    if (location.hash !== here) return;
    const fol = await step(30);
    stopAudio();
    if (location.hash !== here) return;
    const recs = [{ label: `Talk: ${t.title}`, ...talk }, { label: `Follow-up: ${fq}`, ...fol }];
    const h = await health();
    if (!h.local) {
      const context = { task: "Delivering a prepared talk", topic: t.title, followup: fq };
      const response = recs.map((x) => `[${x.label}] (${x.seconds || 0} s grabados)`).join("\n");
      return gradeAndShow({ task: "speaking-t2", context, response, examId: "talk", recordings: recs, backHref: back });
    }
    if (!h.whisper) {
      $("#app").innerHTML = `<div class="wrap stack">${topbar("Ensayo grabado", back)}<div class="notice">La transcripción (Whisper) no está disponible en el servidor local. Puedes escuchar tus grabaciones aquí.</div>
        ${recs.filter((x) => x.url).map((x) => `<div class="card flat"><b>${esc(x.label)}</b> · ${x.seconds}s<audio controls src="${x.url}" style="width:100%;margin-top:6px"></audio></div>`).join("")}
        <a class="btn" href="${back}">Volver</a></div>`;
      return;
    }
    $("#app").innerHTML = `<div class="marking"><div class="box"><div class="spinner"></div><h2>Processing your recordings…</h2><p id="tp" style="opacity:.85">Preparing…</p></div></div>`;
    const mode = await processRecordings(recs, (x) => { const el = document.getElementById("tp"); if (el) el.textContent = x; });
    const wpm = talk.seconds ? Math.round((wordCount(recs[0].text) / talk.seconds) * 60) : 0;
    const response = recs.map((x) => `[${x.label}] (spoke ${x.seconds || 0}s)\n${x.text || "(no speech detected)"}`).join("\n\n");
    const context = { note: `Response is a speech-to-text transcript of timed recordings. Speaking rate of the talk: about ${wpm} words per minute.`, task: "Delivering a prepared talk", timing: "2-minute talk on a topic chosen and prepared by the candidate + 1 follow-up question, 30 seconds", topic: t.title, followup: fq, candidateNotes: notesOf(t) };
    return gradeAndShow({ task: "speaking-t2", context, response, examId: "talk", recordings: recs, backHref: back, audio: mode === "agy" ? audioOf(recs) : null });
  };
}
