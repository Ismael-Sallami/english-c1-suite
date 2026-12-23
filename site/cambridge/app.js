// Exámenes de práctica con el formato de Cambridge B1 Preliminary y B2 First. Contenido propio, no oficial.

import { $, $$, esc, wordCount, fmtTime, store, confirmModal, toast, getJSON } from "../ise-digital/js/util.js?v=202612230142";
import { record } from "../ise-digital/js/audio.js?v=202612230142";
import { aiBoxHTML, wireAiBox } from "../ia/prompt.js?v=202612230142";

const EXAMS = [
  { id: "b1-1", level: "B1", ai: "b1", name: "B1 Preliminary", pass: 140, desc: "Para comprobar que tienes un B1 sólido. Mismas partes, preguntas y tiempos que el examen." },
  { id: "b2-1", level: "B2", ai: "b2", name: "B2 First", pass: 160, desc: "El paso siguiente al B1 y la base para preparar el C1. Incluye Use of English." },
];
const PAPER = { reading: "Reading", listening: "Listening", writing: "Writing", speaking: "Speaking", uoe: "Use of English" };
const paperName = (ex, p) => (p === "reading" && ex.level === "B2" ? "Reading and Use of English" : PAPER[p]);

// Puntos de práctica → Cambridge English Scale, según la guía pública «The Cambridge English Scale explained».
const SCALE = {
  B1: { reading: [[5, 102], [13, 120], [23, 140], [29, 160], [32, 170]], listening: [[5, 102], [11, 120], [18, 140], [23, 160], [25, 170]], writing: [[10, 102], [16, 120], [24, 140], [34, 160], [40, 170]], speaking: [[7, 102], [12, 120], [18, 140], [27, 160], [30, 170]] },
  B2: { reading: [[10, 122], [16, 140], [24, 160], [37, 180], [42, 190]], uoe: [[7, 122], [11, 140], [18, 160], [24, 180], [28, 190]], listening: [[8, 122], [12, 140], [18, 160], [27, 180], [30, 190]], writing: [[10, 122], [16, 140], [24, 160], [34, 180], [40, 190]], speaking: [[14, 122], [24, 140], [36, 160], [54, 180], [60, 190]] },
};
const MAX = { B1: { reading: 32, listening: 25, writing: 40, speaking: 30 }, B2: { reading: 42, uoe: 28, listening: 30, writing: 40, speaking: 60 } };

function toScale(level, sec, marks) {
  const t = SCALE[level][sec];
  if (marks < t[0][0]) return null; // por debajo del mínimo que se informa
  for (let i = 1; i < t.length; i++) if (marks <= t[i][0]) {
    const [a, sa] = t[i - 1], [b, sb] = t[i];
    return Math.round(sa + ((marks - a) / (b - a)) * (sb - sa));
  }
  return t[t.length - 1][1];
}
const cefr = (level, s) => (s == null ? `Por debajo de ${level === "B1" ? "A2" : "B1"}` : s >= 180 ? "C1" : s >= 160 ? "B2" : s >= 140 ? "B1" : s >= 120 ? "A2" : "Por debajo de A2");
const scaleChip = (ex, s) => `<span class="cefr ${s != null && s >= ex.pass ? "pass" : "fail"}">${s == null ? "—" : s} · ${cefr(ex.level, s)}</span>`;

const resKey = (id) => `camb:res:${id}`;
const draftKey = (id, p) => `camb:draft:${id}:${p}`;
const cache = {};
const load = async (id) => (cache[id] = cache[id] || (await getJSON(`data/${id}.json`)));

let leave = []; // limpieza al cambiar de página (relojes, audios, grabaciones)
const go = (h) => { location.hash = h; };

// ---------------------------------------------------------------- portada

const top = (extra = "") => `<div class="topbar"><a class="brand" href="../"><span class="brand-mark">B2</span>English C1 Suite</a>
  <div class="top-actions">${extra}<a class="btn small ghost" href="recursos.html">Recursos B1–B2</a><a class="btn small ghost" href="../ia/">Usar tu IA</a><button class="btn small ghost" id="theme" aria-label="Cambiar entre tema claro y oscuro">◐</button></div></div>`;

function wireTheme() {
  $("#theme")?.addEventListener("click", () => {
    const n = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", n);
    try { localStorage.setItem("course-theme", n); } catch { /* sin almacenamiento */ }
  });
}

function summaryHTML(ex) {
  const res = store.get(resKey(ex.id), {});
  const secs = Object.keys(MAX[ex.level]);
  const done = secs.filter((s) => res[s]);
  if (!done.length) return "";
  const vals = done.map((s) => toScale(ex.level, s, res[s].marks));
  const all = done.length === secs.length;
  const floor = SCALE[ex.level].reading[0][1];
  const avg = Math.round(vals.reduce((a, v) => a + (v ?? floor), 0) / secs.length);
  return `<div class="card flat" style="margin-top:14px"><h3>Tus notas</h3><div class="table-scroll"><table class="scale"><tr><th>Prueba</th><th>Puntos</th><th>Escala estimada</th></tr>
    ${done.map((s, i) => `<tr><td>${PAPER[s]}</td><td>${res[s].marks} / ${MAX[ex.level][s]}</td><td>${scaleChip(ex, vals[i])}</td></tr>`).join("")}</table></div>
    <p class="small" style="margin-top:10px">${all ? `<b>Nota global estimada:</b> ${scaleChip(ex, avg)} Para aprobar el ${ex.name} hacen falta ${ex.pass}.` : `La nota global sale cuando completes: ${secs.filter((s) => !res[s]).map((s) => PAPER[s]).join(", ")}.`}</p>
    <button class="btn small ghost" data-reset="${ex.id}" style="margin-top:8px">Borrar notas y respuestas</button></div>`;
}

async function hub() {
  const data = await Promise.all(EXAMS.map((e) => load(e.id)));
  const sect = EXAMS.map((ex, k) => {
    const d = data[k], res = store.get(resKey(ex.id), {}), parts = store.get(`camb:parts:${ex.id}`, {});
    const card = (p, meta) => {
      const isDone = p === "reading" ? res.reading : res[p];
      const links = d[p].parts.map((x, i) => `<a href="#/${ex.id}/${p}/${i + 1}" class="${parts[`${p}-${i + 1}`] ? "done" : ""}">${esc(x.title.split(" · ")[0])}</a>`).join("");
      return `<div class="card paper"><h3>${paperName(ex, p)}</h3><div class="meta">${meta}</div>${p === "reading" || p === "listening" ? `<div class="part-links" aria-label="Practicar una parte">${links}</div>` : ""}
        <div class="row"><a class="btn primary small" href="#/${ex.id}/${p}">${isDone ? "Repetir" : "Empezar"}</a></div></div>`;
    };
    const nq = (p) => d[p].parts.reduce((n, x) => n + x.questions.length, 0);
    return `<section id="${ex.level}"><div class="level-head"><span class="big">${ex.level}</span><h2>${ex.name}</h2></div><p class="muted">${ex.desc}</p>
      <div class="papers" style="margin-top:14px">
        ${card("reading", `${nq("reading")} preguntas · ${d.reading.minutes} minutos`)}
        ${card("listening", `${nq("listening")} preguntas · ${d.listening.minutes} minutos · cada audio, dos veces`)}
        ${card("writing", `2 textos de ${d.writing.target === "about 100 words" ? "unas 100 palabras" : "140 a 190 palabras"} · ${d.writing.minutes} minutos`)}
        ${card("speaking", "4 partes · graba tus respuestas")}
      </div>${summaryHTML(ex)}</section>`;
  }).join("");
  $("#app").innerHTML = `<div class="wrap">${top()}
    <section class="hero"><h1>B1 Preliminary y B2 First</h1>
      <p>Práctica con el formato de los exámenes de Cambridge: un examen completo de cada nivel, con reloj, explicación de cada respuesta y nota estimada.</p>
      <div class="hero-actions"><a class="btn primary" href="#/b1-1/reading">Empezar el B1</a><a class="btn" href="#/b2-1/reading">Empezar el B2</a><a class="btn" href="recursos.html">Recursos B1–B2</a></div></section>
    ${sect}
    <h2 class="section-title">Cómo se puntúa</h2>
    <div class="card flat"><p>Los puntos se pasan a la escala de Cambridge con la <a href="https://www.cambridgeenglish.org/images/210434-converting-practice-test-scores-to-cambridge-english-scale-scores.pdf" target="_blank" rel="noopener">tabla de conversión pública</a>. Esa tabla está pensada para exámenes oficiales, así que aquí la nota es solo una orientación. Los valores intermedios se calculan por proporción.</p>
      <p style="margin-top:8px">En Writing y Speaking te puntúas con cuatro o cinco criterios, o le pides la nota a <a href="../ia/">tu propia IA</a>. Tus respuestas se guardan solo en este navegador.</p></div>
    <footer class="foot"><p><b>Práctica independiente y no oficial.</b> No está afiliada a Cambridge University Press &amp; Assessment ni cuenta con su aprobación. B1 Preliminary y B2 First son marcas de su titular. Los textos, audios y preguntas son propios.</p>
      <p>Desarrollado por Ismael Sallami Moreno · <a href="https://github.com/Ismael-Sallami/english-c1-suite/issues" target="_blank" rel="noopener">Avisar de un error</a></p></footer></div>`;
  wireTheme();
  $$("[data-reset]").forEach((b) => b.addEventListener("click", async () => {
    if (!(await confirmModal({ title: "¿Borrar tus notas de este examen?", body: "Se borran también las respuestas guardadas. No se puede deshacer.", ok: "Borrar", cancel: "Cancelar" }))) return;
    const id = b.dataset.reset;
    try { Object.keys(localStorage).filter((k) => k === `ise:${resKey(id)}` || k === `ise:camb:parts:${id}` || k.startsWith(`ise:camb:draft:${id}:`)).forEach((k) => localStorage.removeItem(k)); } catch { /* sin almacenamiento */ }
    hub();
  }));
}

// ---------------------------------------------------------------- Reading y Listening

const LET = "ABCDEFGH";
const norm = (s) => String(s ?? "").toLowerCase().replace(/[’‘`´]/g, "'").replace(/[.,;!?]+$/g, "").replace(/\s+/g, " ").trim();

/** Puntos de una respuesta. */
function score(part, q, v) {
  if (v == null || v === "") return 0;
  if (q.options) return Number(v) === q.answer ? part.marks : 0;
  if (part.bank) return v === q.answer ? part.marks : 0;
  const a = norm(v).replace(/^(a|an|the) (?=\S)/, part.kind === "open" && /listening/.test(part._paper) ? "" : "$&");
  if (q.answer.some((x) => norm(x) === a)) return part.marks;
  if (part.kind === "kwt") { // 1 punto por cada mitad correcta; la palabra dada es obligatoria
    if (!a.split(" ").includes(norm(q.key)) || a.split(" ").length > 5) return 0;
    const got = q.halves.filter((h) => h.some((x) => ` ${a} `.includes(` ${norm(x)} `))).length;
    return got === q.halves.length && a.split(" ").length <= Math.max(...q.answer.map((x) => x.split(" ").length)) + 1 ? 2 : Math.min(1, got);
  }
  return 0;
}
const solution = (part, q) => (q.options ? `${LET[q.answer]}. ${q.options[q.answer]}` : part.bank ? q.answer : part.kind === "kwt" ? `${q.before} <b>${esc(q.answer[0])}</b> ${q.after}` : q.answer[0]);

function partHTML(ex, part, pi, start, ans, graded, paper) {
  const val = (i) => ans[`${pi}-${i}`];
  const cls = (i) => (graded ? (score(part, part.questions[i], val(i)) === part.marks ? "ok-f" : "ko-f") : "");
  const dis = graded ? "disabled" : "";
  const N = (i) => start + i;
  const why = (i) => {
    if (!graded) return "";
    const q = part.questions[i], s = score(part, q, val(i));
    return `<div class="explain"><b>${N(i)}. ${s === part.marks ? "Correcta" : s ? `Parcial (${s} de ${part.marks})` : val(i) == null || val(i) === "" ? "Sin responder" : "Incorrecta"}.</b> ${s === part.marks && part.kind !== "kwt" ? "" : `Respuesta: ${part.kind === "kwt" ? solution(part, q) : esc(solution(part, q))}. `}${esc(q.why)}</div>`;
  };
  const select = (i, opts) => `<select data-a="${pi}-${i}" class="${cls(i)}" aria-label="Pregunta ${N(i)}" ${dis}><option value="">…</option>${opts.map(([v, l]) => `<option value="${v}" ${String(val(i) ?? "") === String(v) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  const input = (i, extra = "") => `<input data-a="${pi}-${i}" class="${extra} ${cls(i)}" value="${esc(val(i) || "")}" aria-label="Pregunta ${N(i)}" autocomplete="off" autocapitalize="off" spellcheck="false" ${dis}>`;
  const letters = (part.bank || []).map((b) => [b[0], b[0]]);
  const gapText = (field) => `<div class="panel gap-text">${part.textTitle ? `<h3>${esc(part.textTitle)}</h3><br>` : ""}${part.text.split(paper === "listening" ? "\n" : "\n\n").map((p) => `<p>${esc(p).replace(/\{(\d+)\}/g, (_, n) => { const i = n - 1; return `<span class="gap"><b>${N(i)}</b>${field(i)}${part.questions[i].root ? `<span class="root">${esc(part.questions[i].root)}</span>` : ""}</span>`; })}</p>`).join("")}</div>`;
  const allWhy = () => (graded ? `<div class="explain-list">${part.questions.map((_, i) => why(i)).join("")}</div>` : "");
  const clip = (key, script) => `<div class="audio-box" data-clip="${key}">${graded ? `<audio controls preload="none" src="audio/${ex.id}/${key}.mp3" style="width:100%"></audio><details class="transcript" style="width:100%"><summary>Transcripción</summary><div class="stack" style="margin-top:8px">${script.map((l) => `<p>${new Set(script.map((x) => x.speaker)).size > 1 ? `<b>${esc(l.speaker)}:</b> ` : ""}${esc(l.text)}</p>`).join("")}</div></details>` : `<button class="btn small primary" type="button" data-play="${key}">Escuchar</button><div class="bar"><i></i></div><span class="small muted" data-left>Te quedan 2 escuchas</span>`}</div>`;
  let body = "";
  if (part.audio) body += clip(`p${pi + 1}`, part.script);
  if (part.kind === "mc") {
    if (part.text) body += `<div class="panel reading-text"><h3>${esc(part.textTitle || "")}</h3><br>${part.text.split("\n\n").map((p) => `<p>${esc(p)}</p>`).join("")}</div>`;
    body += part.questions.map((q, i) => `<div class="q" style="margin-top:20px">${q.text ? `<div class="short-text">${esc(q.text)}</div>` : ""}<div class="q-title"><span class="n">${N(i)}</span>${esc(q.q)}</div>${part.perAudio ? clip(`p${pi + 1}-${i + 1}`, q.script) : ""}
      <div role="radiogroup" aria-label="Pregunta ${N(i)}">${q.options.map((o, j) => { const sel = val(i) != null && Number(val(i)) === j; return `<button type="button" role="radio" aria-checked="${sel}" class="opt ${sel ? "sel" : ""} ${graded ? (j === q.answer ? "correct" : sel ? "wrong" : "") : ""}" data-o="${pi}-${i}" data-v="${j}" ${dis}><span class="radio"></span><span><b>${LET[j]}</b> ${esc(o)}</span></button>`; }).join("")}</div>${why(i)}</div>`).join("");
  } else if (part.kind === "match") {
    const wide = part.bank.some((b) => b[2]);
    body += `<div class="panel" style="margin-bottom:16px"><h3>${esc(part.bankTitle)}</h3><br><div class="bank ${wide ? "wide" : ""}">${part.bank.map((b) => `<div><span class="lt">${b[0]}</span><b>${esc(b[1])}</b>${b[2] ? `<p>${esc(b[2])}</p>` : ""}</div>`).join("")}</div></div>
      ${part.section ? `<p class="q-title">Which person…</p>` : ""}${part.questions.map((q, i) => `<div class="q"><div class="match-row"><b class="n">${N(i)}</b><span style="flex:1">${esc(q.q)}</span>${select(i, letters)}</div>${why(i)}</div>`).join("")}`;
  } else if (part.kind === "gapsent") {
    body += gapText((i) => select(i, letters)) + `<div class="panel" style="margin-top:16px"><div class="bank">${part.bank.map((b) => `<div><span class="lt">${b[0]}</span>${esc(b[1])}</div>`).join("")}</div></div>` + allWhy();
  } else if (part.kind === "cloze") body += gapText((i) => select(i, part.questions[i].options.map((o, j) => [j, `${LET[j]} ${o}`]))) + allWhy();
  else if (part.kind === "open" || part.kind === "wordform") body += gapText((i) => input(i)) + allWhy();
  else if (part.kind === "kwt") body += part.questions.map((q, i) => `<div class="q panel"><p><b class="n">${N(i)}</b> ${esc(q.lead)}</p><p class="kw">${esc(q.key)}</p><p class="kwt">${esc(q.before)} ${input(i, "line-input")} ${esc(q.after)}</p>${why(i)}</div>`).join("");
  return `<h2 class="task-head">${esc(part.title)}</h2><div class="instructions">${esc(part.instr)}</div>${body}`;
}

async function objective(ex, paper, only) {
  const d = await load(ex.id);
  const parts = d[paper].parts.map((p) => ({ ...p, _paper: paper }));
  const starts = []; parts.reduce((n, p, i) => { starts[i] = n; return n + p.questions.length; }, 1);
  const show = only ? [only - 1] : parts.map((_, i) => i);
  if (only && !parts[only - 1]) return go("#/");
  const dk = draftKey(ex.id, only ? `${paper}-${only}` : paper);
  const total = only ? null : d[paper].minutes * 60;
  const draft = store.get(dk, null) || { ans: {}, left: total, plays: {} };
  let cur = 0, graded = false, timer = null, audio = null;
  const qs = show.flatMap((pi) => parts[pi].questions.map((_, i) => `${pi}-${i}`));
  const save = () => store.set(dk, draft);
  const stopAudio = () => { if (audio) { audio.pause(); audio = null; } };
  leave.push(() => { clearInterval(timer); stopAudio(); if (!graded) save(); });

  const finish = async (auto) => {
    const blank = qs.filter((k) => draft.ans[k] == null || draft.ans[k] === "").length;
    if (!auto && blank && !(await confirmModal({ title: "¿Corregir ya?", body: `Te ${blank === 1 ? "queda 1 pregunta" : `quedan ${blank} preguntas`} sin responder.`, ok: "Corregir", cancel: "Seguir" }))) return;
    if (graded) return;
    graded = true; clearInterval(timer); stopAudio();
    const by = {};
    for (const pi of show) for (let i = 0; i < parts[pi].questions.length; i++) {
      const sec = parts[pi].section || paper;
      by[sec] = by[sec] || { marks: 0, max: 0 };
      by[sec].marks += score(parts[pi], parts[pi].questions[i], draft.ans[`${pi}-${i}`]); by[sec].max += parts[pi].marks;
    }
    if (only) { const k = `camb:parts:${ex.id}`; store.set(k, { ...store.get(k, {}), [`${paper}-${only}`]: 1 }); }
    else { const r = store.get(resKey(ex.id), {}); for (const s in by) r[s] = { marks: by[s].marks, ts: new Date().toISOString() }; store.set(resKey(ex.id), r); }
    try { localStorage.removeItem("ise:" + dk); } catch { /* sin almacenamiento */ }
    cur = 0; draw(by);
  };

  let lastBy = null;
  const draw = (by) => {
    lastBy = by || lastBy;
    const pi = show[cur], next = cur < show.length - 1;
    const res = graded ? `<div class="card flat" style="margin-bottom:18px"><h2>Resultado</h2><div class="table-scroll"><table class="scale">${Object.entries(lastBy).map(([s, x]) => `<tr><td>${PAPER[s]}</td><td><b>${x.marks} / ${x.max}</b></td><td>${only ? "" : scaleChip(ex, toScale(ex.level, s, x.marks))}</td></tr>`).join("")}</table></div>
      <p class="small muted" style="margin-top:8px">${only ? "Es una parte suelta: no cuenta para tu nota del examen." : "Nota orientativa en la escala de Cambridge."} Debajo tienes cada respuesta explicada.</p></div>` : "";
    $("#app").innerHTML = `<div class="exam"><div class="exam-bar"><span><b>${ex.name}</b> · ${paperName(ex, paper)}</span><button class="quit" id="quit">Salir</button></div>
      <div class="exam-sub">${!graded && total ? `<span class="clock" id="clock">${fmtTime(draft.left)}</span>` : ""}<span class="attempted" id="att"></span>
        ${show.length > 1 ? `<div class="tabs" style="margin:0" role="tablist">${show.map((p, i) => `<button class="tab ${i === cur ? "active" : ""}" role="tab" aria-selected="${i === cur}" data-t="${i}">${i + 1}</button>`).join("")}</div>` : ""}</div>
      <div class="exam-body">${cur === 0 ? res : ""}${partHTML(ex, parts[pi], pi, starts[pi], draft.ans, graded, paper)}</div>
      <div class="exam-foot"><button class="btn small ghost" id="prev" ${cur ? "" : "disabled"}>Anterior</button>${graded ? `<a class="btn small" href="#/">Volver a los exámenes</a>` : `<button class="btn small" id="fin">Corregir</button>`}<button class="next-btn" id="next" ${next ? "" : "disabled"}>Siguiente</button></div></div>`;
    const att = () => { $("#att").textContent = `${qs.filter((k) => draft.ans[k] != null && draft.ans[k] !== "").length} de ${qs.length} respondidas`; };
    att();
    const move = (i) => { stopAudio(); cur = i; draw(); window.scrollTo(0, 0); };
    $("#quit").onclick = () => go("#/");
    $("#prev").onclick = () => move(cur - 1);
    $("#next").onclick = () => move(cur + 1);
    if ($("#fin")) $("#fin").onclick = () => finish(false);
    $$("[data-t]").forEach((b) => (b.onclick = () => move(Number(b.dataset.t))));
    if (graded) return;
    $$("[data-a]").forEach((f) => f.addEventListener("input", () => { draft.ans[f.dataset.a] = f.value; att(); save(); }));
    $$("[data-o]").forEach((o) => o.addEventListener("click", () => {
      draft.ans[o.dataset.o] = Number(o.dataset.v); att(); save();
      $$(`[data-o="${o.dataset.o}"]`).forEach((x) => { const s = x === o; x.classList.toggle("sel", s); x.setAttribute("aria-checked", s); });
    }));
    $$("[data-play]").forEach((b) => {
      const key = b.dataset.play, box = b.closest(".audio-box"), lab = box.querySelector("[data-left]"), bar = box.querySelector(".bar > i");
      const upd = () => { const n = 2 - (draft.plays[key] || 0); lab.textContent = n > 0 ? `Te ${n === 1 ? "queda 1 escucha" : `quedan ${n} escuchas`}` : "Sin más escuchas"; b.disabled = n <= 0; };
      upd();
      b.onclick = () => {
        if (audio) return toast("Espera a que termine el audio actual");
        const a = new Audio(`audio/${ex.id}/${key}.mp3`); audio = a; b.disabled = true;
        const end = () => { if (audio === a) audio = null; bar.style.width = "0"; upd(); };
        a.ontimeupdate = () => { bar.style.width = `${(a.currentTime / (a.duration || 1)) * 100}%`; };
        a.onended = end;
        const fail = () => { if (audio !== a) return; end(); toast("No se ha podido cargar el audio. Inténtalo de nuevo."); };
        a.onerror = fail;
        a.play().then(() => { draft.plays[key] = (draft.plays[key] || 0) + 1; save(); lab.textContent = "Sonando…"; }).catch(fail);
      };
    });
  };
  draw();
  if (total) timer = setInterval(() => {
    draft.left = Math.max(0, draft.left - 1);
    const c = $("#clock"); if (c) { c.textContent = fmtTime(draft.left); c.classList.toggle("low", draft.left < 300); }
    if (draft.left % 10 === 0) save();
    if (draft.left === 0) { toast("Se ha acabado el tiempo: aquí tienes la corrección"); finish(true); }
  }, 1000);
}

// ---------------------------------------------------------------- criterios de Writing y Speaking (descripciones propias)

const W_CRIT = [
  ["Content", "Contenido", "0 si no respondes a la tarea · 3 si cubres los puntos con algún descuido · 5 si están todos y bien desarrollados"],
  ["Communicative Achievement", "Formato y registro", "1 si el tono no encaja · 3 si encaja casi siempre · 5 si el lector queda enganchado e informado"],
  ["Organisation", "Organización", "1 si son frases sueltas · 3 si hay párrafos y conectores básicos · 5 si se lee con fluidez y los conectores son variados"],
  ["Language", "Lengua", "1 si los errores dificultan entenderlo · 3 si hay errores pero se entiende todo · 5 si es variado y con fallos puntuales"],
];
const S_CRIT = [
  ["Grammar and Vocabulary", "Gramática y vocabulario", "1 si solo usas frases básicas · 3 si controlas las formas de tu nivel · 5 si además usas estructuras complejas"],
  ["Discourse Management", "Desarrollo de las respuestas", "1 si respondes con pocas palabras · 3 si amplías con alguna pausa · 5 si hablas con soltura y conectas ideas"],
  ["Pronunciation", "Pronunciación", "1 si cuesta entenderte · 3 si se te entiende casi siempre · 5 si es clara, con buena entonación"],
  ["Interactive Communication", "Interacción", "Si practicas a solas, puntúa si respondes a lo que se pregunta y tienes en cuenta otras opiniones"],
  ["Global Achievement", "Impresión global", "1 si solo manejas temas muy conocidos · 3 si te defiendes en temas habituales · 5 si te desenvuelves en todos"],
];
const marksForm = (id, crit) => `<form class="marks" data-form="${id}">${crit.map(([en, es, d], i) => `<label><span><b>${es}</b> <span class="muted small">${en}</span></span><select name="c${i}" required aria-label="${es}"><option value="">Nota</option>${[0, 1, 2, 3, 4, 5].map((n) => `<option>${n}</option>`).join("")}</select><small>${d}</small></label>`).join("")}</form>`;
const readForm = (form) => { const v = [...form.querySelectorAll("select")].map((s) => s.value); return v.some((x) => x === "") ? null : v.map(Number); };

function saveMarks(ex, sec, marks) {
  const r = store.get(resKey(ex.id), {}); r[sec] = { marks, ts: new Date().toISOString() }; store.set(resKey(ex.id), r);
}
const doneHTML = (ex, sec, marks) => `<div class="notice info" role="status"><b>${PAPER[sec]}: ${marks} / ${MAX[ex.level][sec]}</b> ${scaleChip(ex, toScale(ex.level, sec, marks))} Guardado en tus notas. <a href="#/">Volver a los exámenes</a></div>`;

async function writing(ex) {
  const d = (await load(ex.id)).writing;
  const dk = draftKey(ex.id, "writing");
  const draft = { text: {}, pick: null, left: d.minutes * 60, ...(store.get(dk, null) || {}) };
  draft.pick = draft.pick || d.parts[1].tasks[0].id;
  let timer = null, over = false;
  const save = () => store.set(dk, draft);
  leave.push(() => { clearInterval(timer); save(); });
  const tasks = () => [["p1", d.parts[0].tasks[0]], ["p2", d.parts[1].tasks.find((t) => t.id === draft.pick)]];
  const tkey = (p, t) => `${p}-${t.id}`;

  const edit = () => {
    $("#app").innerHTML = `<div class="exam"><div class="exam-bar"><span><b>${ex.name}</b> · Writing</span><button class="quit" id="quit">Salir</button></div>
      <div class="exam-sub"><span class="clock" id="clock">${fmtTime(draft.left)}</span><span class="attempted">Dos textos · lo que escribes se guarda solo</span></div>
      <div class="exam-body stack">${tasks().map(([p, t], i) => `<section class="panel"><h2 class="task-head">Part ${i + 1}</h2>
        ${i ? `<p class="small">Elige una opción:</p><div class="choice" style="margin:8px 0 14px">${d.parts[1].tasks.map((x) => `<button class="tab ${x.id === draft.pick ? "active" : ""}" aria-pressed="${x.id === draft.pick}" data-pick="${x.id}">${x.name}</button>`).join("")}</div>` : ""}
        <div class="instructions prompt">${esc(t.prompt)}</div><textarea class="editor" data-k="${tkey(p, t)}" aria-label="Tu respuesta a la parte ${i + 1}" spellcheck="false" style="min-height:240px">${esc(draft.text[tkey(p, t)] || "")}</textarea><div class="wc"><span data-wc></span><span>${d.target === "about 100 words" ? "Unas 100 palabras" : "140 a 190 palabras"}</span></div></section>`).join("")}</div>
      <div class="exam-foot"><span></span><button class="next-btn" id="fin">Terminar y puntuar</button></div></div>`;
    $("#quit").onclick = () => go("#/");
    $$("[data-k]").forEach((a) => {
      const wc = a.parentElement.querySelector("[data-wc]");
      const upd = () => { const n = wordCount(a.value); wc.textContent = `${n} ${n === 1 ? "palabra" : "palabras"}`; wc.parentElement.classList.toggle("over", n > d.max); };
      upd(); a.addEventListener("input", () => { draft.text[a.dataset.k] = a.value; upd(); save(); });
    });
    $$("[data-pick]").forEach((b) => (b.onclick = () => { draft.pick = b.dataset.pick; save(); const y = scrollY; edit(); scrollTo(0, y); }));
    $("#fin").onclick = async () => {
      const short = tasks().filter(([p, t]) => wordCount(draft.text[tkey(p, t)] || "") < 10).length;
      if (short && !(await confirmModal({ title: "Falta algún texto", body: "Un texto sin escribir puntúa 0. ¿Quieres terminar?", ok: "Terminar", cancel: "Seguir" }))) return;
      review();
    };
  };

  const review = () => {
    over = true; clearInterval(timer);
    const ts = tasks();
    $("#app").innerHTML = `<div class="wrap stack">${top()}<h1>Puntúa tu Writing</h1><p class="muted">Cada texto vale 20 puntos: cuatro criterios de 0 a 5. Un 3 equivale a un ${ex.level} correcto.</p>
      ${ts.map(([p, t], i) => { const txt = draft.text[tkey(p, t)] || "", n = wordCount(txt); return `<section class="card flat stack"><h2>Part ${i + 1} · ${t.name}</h2><details><summary>Enunciado</summary><div class="prompt" style="margin-top:8px">${esc(t.prompt)}</div></details>
        <div><b>Tu texto</b> <span class="muted small">${n} palabras${n && n < d.min ? ", se queda corto" : n > d.max ? ", te has pasado" : ""}</span><div class="prose">${esc(txt) || "Sin escribir."}</div></div>
        ${n >= 10 ? aiBoxHTML(p, "../ia/") + marksForm(p, W_CRIT) : `<p class="notice">Puntúa 0 porque no hay texto.</p>`}
        <details><summary><b>Respuesta modelo</b> (${wordCount(t.model)} palabras)</summary><div class="prose" style="margin-top:8px">${esc(t.model)}</div><ul style="margin:12px 0 0 20px">${t.notes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details></section>`; }).join("")}
      <div id="done"></div><div class="row" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" id="savem">Guardar mi nota</button><button class="btn" id="back">Seguir escribiendo</button><button class="btn ghost" id="new">Empezar de cero</button></div></div>`;
    wireTheme(); window.scrollTo(0, 0);
    for (const [p, t] of ts) wireAiBox(document, p, { exam: ex.ai, skill: "writing", task: `${t.name} (${d.target})\n${t.prompt}`, response: draft.text[tkey(p, t)] });
    $("#savem").onclick = () => {
      const all = $$("[data-form]").map(readForm);
      if (all.some((x) => !x)) return toast("Falta puntuar algún criterio");
      const m = all.flat().reduce((a, b) => a + b, 0);
      saveMarks(ex, "writing", m); $("#done").innerHTML = doneHTML(ex, "writing", m); $("#done").scrollIntoView({ block: "center" });
    };
    $("#back").onclick = () => { over = false; edit(); tick(); };
    $("#new").onclick = async () => { if (await confirmModal({ title: "¿Borrar tus textos?", body: "Empezarás con las hojas en blanco y el tiempo completo.", ok: "Borrar", cancel: "Cancelar" })) { draft.text = {}; draft.left = d.minutes * 60; save(); over = false; edit(); tick(); } };
  };
  const tick = () => {
    clearInterval(timer);
    if (draft.left <= 0) return;
    timer = setInterval(() => {
      draft.left = Math.max(0, draft.left - 1);
      const c = $("#clock"); if (c) { c.textContent = fmtTime(draft.left); c.classList.toggle("low", draft.left < 300); }
      if (draft.left % 10 === 0) save();
      if (!draft.left && !over) { clearInterval(timer); toast("Se ha acabado el tiempo. Puedes terminar la frase y puntuarte."); }
    }, 1000);
  };
  edit(); tick();
}

async function speaking(ex) {
  const d = (await load(ex.id)).speaking;
  let rec = null;
  leave.push(() => rec?.stop?.());
  const mult = ex.level === "B1" ? [1, 1, 1, 1, 2] : [2, 2, 2, 2, 4]; // la impresión global vale el doble que cada criterio
  $("#app").innerHTML = `<div class="wrap stack">${top()}<h1>${ex.name} · Speaking</h1>
    <p class="muted">Graba cada respuesta, escúchala y puntúate al final. En el examen real hablas con otro candidato y dos examinadores. Las grabaciones no salen de tu navegador y se pierden al cerrar la página.</p>
    ${d.parts.map((p, pi) => `<section class="card flat stack"><h2>${esc(p.title)}</h2><p class="muted">${esc(p.instr)}</p>
      ${p.image || p.images ? `<div class="photos">${(p.images || [p.image]).map((x, i) => `<img class="photo" loading="lazy" src="../aptis/images/${x}" alt="${esc(p.alt)}${p.images ? ` ${i + 1}` : ""}">`).join("")}</div>` : ""}
      ${p.prompts.map((q, qi) => `<div class="panel"><p style="margin-bottom:10px"><b>${esc(q)}</b></p><div class="row" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button class="btn small" data-rec="${pi}-${qi}" data-s="${p.seconds}">Grabar (${p.seconds} s)</button><span class="small" data-st role="status"></span></div><div data-au></div></div>`).join("")}</section>`).join("")}
    <section class="card flat stack"><h2>Puntúate</h2>${aiBoxHTML("spk", "../ia/#speaking", true)}${marksForm("spk", S_CRIT)}<div id="done"></div><div><button class="btn primary" id="savem">Guardar mi nota</button> <a class="btn" href="#/">Volver</a></div></section></div>`;
  wireTheme();
  wireAiBox(document, "spk", { exam: ex.ai, skill: "speaking", task: d.parts.map((p) => `${p.title}\n${p.prompts.join("\n")}`).join("\n\n") });
  $$("[data-rec]").forEach((b) => (b.onclick = async () => {
    const box = b.closest(".panel"), st = box.querySelector("[data-st]");
    if (rec) { if (b.dataset.on) rec.stop(); else toast("Termina antes la grabación en curso"); return; }
    b.dataset.on = "1"; b.textContent = "Parar";
    rec = record(Number(b.dataset.s), (l) => { st.textContent = `Grabando · ${fmtTime(l)}`; });
    const r = await rec; rec = null; delete b.dataset.on; b.textContent = "Grabar otra vez";
    if (r.url) { st.textContent = `${r.seconds} s grabados`; box.querySelector("[data-au]").innerHTML = `<audio controls src="${r.url}" style="width:100%;margin-top:10px"></audio>`; }
    else st.textContent = r.error === "mic" ? "No hay acceso al micrófono. Revisa el permiso del navegador." : "";
  }));
  $("#savem").onclick = () => {
    const v = readForm($("[data-form=spk]"));
    if (!v) return toast("Falta puntuar algún criterio");
    const m = v.reduce((a, x, i) => a + x * mult[i], 0);
    saveMarks(ex, "speaking", m); $("#done").innerHTML = doneHTML(ex, "speaking", m);
  };
}

// ---------------------------------------------------------------- rutas

async function route() {
  leave.forEach((f) => f()); leave = [];
  $("#modal-root").innerHTML = "";
  const [, id, paper, part] = location.hash.split("/");
  const ex = EXAMS.find((e) => e.id === id);
  try {
    if (ex && (paper === "reading" || paper === "listening")) await objective(ex, paper, part ? Number(part) : 0);
    else if (ex && paper === "writing") await writing(ex);
    else if (ex && paper === "speaking") await speaking(ex);
    else await hub();
  } catch (e) {
    console.error(e);
    $("#app").innerHTML = `<div class="wrap stack"><h1>No se ha podido cargar</h1><p>Comprueba la conexión y vuelve a intentarlo.</p><a class="btn" href="./">Volver</a></div>`;
  }
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
window.addEventListener("beforeunload", () => leave.forEach((f) => f()));
route();
