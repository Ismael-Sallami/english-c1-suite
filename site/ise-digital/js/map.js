// Mapa de progreso: qué está hecho (según el historial y lo marcado a mano) y plan diario hasta el examen.

import { $, $$, esc, store, loadExamIndex, loadHistory, loadGrammar, cefrFromScore, scaled, health, examDate, daysToExam } from "./util.js?v=202612230043";

// Columnas del mapa por examen: [clave, etiqueta, módulo, parte, tarea calificada]
const COLS = [
  ["levelling", "Lev", "levelling", "", null],
  ["s-t1", "S1", "speaking", "t1", "speaking-t1"], ["s-t2", "S2", "speaking", "t2", "speaking-t2"],
  ["s-t3", "S3", "speaking", "t3", "speaking-t3"], ["s-t4", "S4", "speaking", "t4", "speaking-t4"],
  ["l-1", "L1", "listening", "1"], ["l-2", "L2", "listening", "2"], ["l-3", "L3", "listening", "3"], ["l-4", "L4", "listening", "4"],
  ["r-1", "R1", "reading", "1"], ["r-2", "R2", "reading", "2"], ["r-3", "R3", "reading", "3"], ["r-4", "R4", "reading", "4"],
  ["w-t1", "W1", "writing", "t1", "writing-t1"], ["w-t2", "W2", "writing", "t2", "writing-t2"],
  ["mock", "Completo", "mock", ""],
];
const GROUPS = [["Levelling", 1], ["Speaking", 4], ["Listening", 4], ["Reading", 4], ["Writing", 2], ["", 1]];

const MANUAL = [
  ["off-c1c2", "Examen de ejemplo oficial C1–C2 (demo de Trinity, 105 min)", "https://demo.trinitycollege.com/ISE-Digital/example-c1-c2/launch_html_delivery.html"],
  ["off-speaking", "Demo oficial de Speaking", "https://demo.trinitycollege.com/ISE-Digital/example-speaking-tasks/launch_html_delivery.html"],
  ["off-listening", "Demo oficial de Listening", "https://demo.trinitycollege.com/ISE-Digital/example-listening-tasks/launch_html_delivery.html"],
  ["off-reading", "Demo oficial de Reading", "https://demo.trinitycollege.com/ISE-Digital/example-reading-tasks/launch_html_delivery.html"],
  ["off-writing", "Demo oficial de Writing", "https://demo.trinitycollege.com/ISE-Digital/example-writing-tasks/launch_html_delivery.html"],
  ["off-criteria", "Leer los criterios de corrección de Speaking y Writing", "recursos.html"],
  ["talk-notes", "Topic notes de la charla escritas en papel", "#/talk"],
  ["day-logistics", "Logística del día: documento de identidad, sede, hora y llegar con antelación", "recursos.html"],
];

const marks = () => store.get("map:marks", {});

// Examen oficial clonado en local (local-oficial/): se hace por partes desde /oficial/.
const OFICIAL = { id: "oficial-c1c2", title: "★ Examen oficial C1–C2 (copia local)", oficial: true };
const OFI_PART_URL = { levelling: "levelling", speaking: "speaking", listening: "listening", reading: "reading", writing: "writing", mock: "" };
const oficialHref = (mod) => `/oficial/ISE-Digital/example-c1-c2${OFI_PART_URL[mod] ? `-${OFI_PART_URL[mod]}` : ""}/launch_html_delivery.html`;

/** Nota por destreza (0–150) de un examen con lo último que hiciste de cada parte. Mismos pesos que la corrección. */
function examScores(hist, examId) {
  const mine = hist.filter((a) => a.examId === examId).sort((a, b) => String(b.ts).localeCompare(String(a.ts))); // recientes primero
  const last = (pred) => mine.find(pred);
  // score 0 = corrección fallida o sin nota (no es una nota real)
  const task = (t) => last((a) => a.kind === "graded" && a.task === t && a.score > 0)?.score;
  const weighted = (pairs) => {
    const got = pairs.map(([t, w]) => [task(t), w]).filter(([v]) => v != null);
    return got.length ? { score: Math.round(got.reduce((n, [v, w]) => n + v * w, 0) / got.reduce((n, [, w]) => n + w, 0)), full: got.length === pairs.length } : null;
  };
  const objective = (mod) => {
    const whole = last((a) => a.kind === "auto" && a.module === mod && !a.part && a.total);
    const parts = {};
    for (const a of mine) if (a.kind === "auto" && a.module === mod && a.part && a.total && !parts[a.part]) parts[a.part] = a;
    // Textos sueltos más recientes que el módulo entero sustituyen a ese texto; el resto de textos se
    // estima con el porcentaje de aciertos del módulo entero (no guarda el desglose por texto).
    const fresh = Object.values(parts).filter((a) => !whole || String(a.ts) > String(whole.ts));
    if (whole) {
      const fc = fresh.reduce((n, a) => n + a.correct, 0), ft = fresh.reduce((n, a) => n + a.total, 0);
      const rest = Math.max(0, whole.total - ft);
      return { score: scaled(fc + (whole.correct / whole.total) * rest, ft + rest), full: true, mixed: fresh.length > 0 };
    }
    if (!fresh.length) return null;
    return { score: scaled(fresh.reduce((n, a) => n + a.correct, 0), fresh.reduce((n, a) => n + a.total, 0)), full: fresh.length >= 4 };
  };
  const out = {
    Speaking: weighted([["speaking-t1", 1], ["speaking-t2", 1], ["speaking-t3", 1.5], ["speaking-t4", 1.5]]),
    Listening: objective("listening"),
    Reading: objective("reading"),
    Writing: weighted([["writing-t1", 1], ["writing-t2", 1.5]]),
  };
  // Simulacro completo: sus notas por módulo cuentan si son más recientes.
  const mock = last((a) => a.kind === "mock" && a.modules);
  if (mock) for (const [k, v] of Object.entries(mock.modules)) {
    const sk = k[0].toUpperCase() + k.slice(1);
    if (sk in out && (!out[sk] || !out[sk].full)) out[sk] = { score: v, full: true };
  }
  return out;
}

const SK = ["Speaking", "Listening", "Reading", "Writing"];
function scoresTableHTML(exams, hist) {
  const rows = exams.map((e) => ({ e, sc: examScores(hist, e.id) })).filter((r) => SK.some((k) => r.sc[k]));
  if (!rows.length) return `<p class="muted">Aún no hay notas. Haz un examen (o partes) y aparecerán aquí.</p>`;
  const badge = (v) => v == null ? `<span class="muted">—</span>` : `<b>${v}</b> <span class="cefr ${v >= 105 ? "pass" : "fail"}">${cefrFromScore(v)}</span>`;
  const complete = [];
  const body = rows.map(({ e, sc }) => {
    const vals = SK.map((k) => sc[k]?.score).filter((v) => v != null);
    const isFull = SK.every((k) => sc[k]?.full);
    const avg = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
    const min = Math.min(...vals);
    if (isFull) complete.push({ avg, min });
    const verdict = !isFull ? `<span class="small muted">incompleto (${vals.length}/4 destrezas)</span>` : min >= 105 ? `<b style="color:var(--ok,#1a7f37)">C1 en todo ✓</b>` : avg >= 105 ? `<b style="color:#b26b00">C1 global, flojo en ${SK.filter((k) => sc[k].score < 105).join(", ")}</b>` : `<b style="color:var(--bad,#b42318)">Aún no C1</b>`;
    return `<tr><td class="small"><b>${esc(e.title)}</b>${e.oficial ? ` <a class="small" href="#/oficial">ver</a>` : ""}</td>${SK.map((k) => `<td>${badge(sc[k]?.score)}${sc[k] && !sc[k].full ? '<span class="small muted" title="Faltan tareas o partes de esta destreza">*</span>' : sc[k]?.mixed ? '<span class="small muted" title="Combina textos repetidos sueltos con tu último módulo completo">†</span>' : ""}</td>`).join("")}
      <td>${badge(avg)}</td><td>${badge(min)}</td><td>${verdict}</td></tr>`;
  }).join("");
  const sum = complete.length ? (() => {
    const a = Math.round(complete.reduce((n, x) => n + x.avg, 0) / complete.length);
    const m = Math.round(complete.reduce((n, x) => n + x.min, 0) / complete.length);
    return `<p>Media de tus <b>${complete.length}</b> examen(es) completo(s): global ${badge(a)} · mínimo por destreza ${badge(m)}. ${m >= 105 ? "Vas con C1 en todas las destrezas." : a >= 105 ? "C1 global, pero alguna destreza por debajo: si la UGR exige C1 en cada una, refuérzala." : "Todavía por debajo de C1 de media."}</p>`;
  })() : `<p class="small muted">Para la media hace falta algún examen completo (las 4 destrezas con todas sus partes).</p>`;
  return `${sum}<div class="table-scroll"><table class="practice-table">
    <thead><tr><th>Examen</th>${SK.map((k) => `<th>${k}</th>`).join("")}<th>Media</th><th>Mínimo</th><th>¿C1?</th></tr></thead><tbody>${body}</tbody></table></div>
    <p class="small muted">Nota de cada destreza con lo último que hiciste de cada parte (Speaking = (T1+T2+1,5·T3+1,5·T4)/5, Writing = (T1+1,5·T2)/2,5, Listening/Reading = aciertos·150). * = faltan partes. † = combina textos repetidos sueltos con tu último módulo completo. C1 desde 105, C2 desde 130. Estimación, no nota oficial.</p>`;
}

/** Estado por examen y columna a partir del historial. */
function computeDone(hist) {
  const done = {}; // `${examId}|${col}` -> {score}
  const put = (k, score) => { const prev = done[k]; if (!prev || (score ?? -1) > (prev.score ?? -1)) done[k] = { score }; };
  for (const a of hist) {
    if (!a.examId) continue;
    if (a.kind === "auto") {
      for (const [key, , mod, part] of COLS) {
        if (mod !== a.module) continue;
        if (!a.part || a.part === part || mod === "levelling") put(`${a.examId}|${key}`, a.score);
      }
    } else if (a.kind === "graded") {
      const col = COLS.find((c) => c[4] === a.task);
      if (col) put(`${a.examId}|${col[0]}`, a.score);
    } else if (a.kind === "mock") put(`${a.examId}|mock`, a.minScore);
  }
  return done;
}

export async function progressMap() {
  const [idx0, hist, gram, h] = await Promise.all([loadExamIndex(), loadHistory(), loadGrammar(), health()]);
  const idx = idx0;
  const allExams = h.local ? [OFICIAL, ...idx0] : idx0;
  const done = computeDone(hist);
  const m = marks();
  const isDone = (k) => !!done[k] || !!m[k];
  const gProg = store.get("grammar", {});
  const gDone = (t) => Object.keys(gProg[t.id] || {}).length >= t.exercises.length;
  const talkDone = hist.some((a) => a.kind === "graded" && a.examId === "talk");

  // Recuento global
  const cells = idx.flatMap((e) => COLS.map((c) => `${e.id}|${c[0]}`));
  const nCells = cells.filter(isDone).length;
  const nGram = gram.topics.filter((t) => gDone(t) || m[`g|${t.id}`]).length;
  const nMan = MANUAL.filter(([k]) => m[`m|${k}`]).length;
  const total = cells.length + gram.topics.length + MANUAL.length + 1;
  const pct = Math.round(((nCells + nGram + nMan + (talkDone ? 1 : 0)) / total) * 100);
  const days = daysToExam();

  const cellHTML = (e, c) => {
    const k = `${e.id}|${c[0]}`;
    const d = done[k];
    const on = isDone(k);
    const href = e.oficial ? oficialHref(c[2]) : c[2] === "mock" ? `#/mock/${e.id}` : `#/practice/${e.id}/${c[2]}${c[3] ? `/${c[3]}` : ""}`;
    const title = d ? `Hecho · ${d.score ?? ""}/150 ${d.score != null ? cefrFromScore(d.score) : ""}` : on ? "Marcado a mano" : "Pendiente · clic derecho para marcar";
    return `<td><a ${e.oficial ? 'target="_blank" rel="noopener" ' : ""}class="mcell ${on ? "on" : ""} ${d && d.score != null && d.score < 105 ? "low" : ""}" data-k="${esc(k)}" href="${href}" title="${esc(title)}">${d && d.score != null ? d.score : on ? "✓" : "·"}</a></td>`;
  };

  $("#app").innerHTML = `<div class="wrap stack">
    <div class="topbar"><a class="brand" href="#/"><span class="brand-mark">ISE</span>Mapa de progreso</a><div class="top-actions"><a class="btn small" href="#/">Inicio</a></div></div>
    <section class="hero"><h1>Mapa de progreso</h1>
      <p>Llevas el <b>${pct} %</b> del recorrido.${days > 0 ? ` ${days === 1 ? "Falta <b>1 día</b>" : `Faltan <b>${days} días</b>`} para tu examen.` : ""}</p>
      <label class="exam-date">Fecha de tu examen <input type="date" class="ex-input" id="exam-date" value="${esc(store.get("examDate", ""))}"></label>
      <div class="bar" style="height:10px;max-width:520px"><i style="width:${pct}%"></i></div>
      <p class="small muted">Se marca solo con lo que haces en el simulador (verde = C1 o más, ámbar = por debajo). <b>Clic</b> en una casilla: abre la tarea. <b>Clic derecho</b>: marcarla o desmarcarla a mano.</p></section>

    <h2 class="section-title">${days != null && days >= 0 ? "Plan hasta el examen" : "Plan de estudio"} <span class="muted">se recalcula con lo que te queda</span></h2>
    ${planHTML(idx, isDone, gram, gDone, m, talkDone, days)}

    <h2 class="section-title">Notas por examen <span class="muted">¿llegas al C1?</span></h2>
    ${scoresTableHTML(allExams, hist)}

    <h2 class="section-title">Exámenes</h2>
    <div class="table-scroll"><table class="practice-table map-table">
      <thead><tr><th></th>${GROUPS.map(([g, n]) => `<th colspan="${n}">${g}</th>`).join("")}</tr>
      <tr><th>Examen</th>${COLS.map((c) => `<th class="small">${c[1]}</th>`).join("")}</tr></thead>
      <tbody>${allExams.map((e) => `<tr><td class="small"><b>${esc(e.title)}</b></td>${COLS.map((c) => cellHTML(e, c)).join("")}</tr>`).join("")}</tbody></table></div>

    <h2 class="section-title">Gramática C1 <span class="muted">${nGram} de ${gram.topics.length} temas</span></h2>
    <div class="chips-wrap">${gram.topics.map((t) => `<a class="mchip ${gDone(t) || m[`g|${t.id}`] ? "on" : ""}" data-k="g|${esc(t.id)}" href="#/grammar/${esc(t.id)}">${esc(t.title)}</a>`).join("")}</div>

    <h2 class="section-title">Charla, recursos oficiales y día del examen</h2>
    <div class="stack">
      <label class="check"><input type="checkbox" disabled ${talkDone ? "checked" : ""}> <a href="#/talk">Ensayar la charla de la Task 2 y puntuarla</a> <span class="small muted">(se marca sola)</span></label>
      ${MANUAL.map(([k, label, href]) => `<label class="check"><input type="checkbox" data-m="${k}" ${m[`m|${k}`] ? "checked" : ""}> <a href="${href}" ${href.startsWith("http") || href.endsWith(".html") ? 'target="_blank" rel="noopener"' : ""}>${esc(label)}</a></label>`).join("")}
    </div>
  </div>`;

  $("#exam-date").onchange = (e) => { store.set("examDate", e.target.value); progressMap(); };
  const toggle = (k) => { const mm = marks(); mm[k] ? delete mm[k] : (mm[k] = true); store.set("map:marks", mm); progressMap(); };
  $$(".mcell, .mchip").forEach((a) => a.addEventListener("contextmenu", (ev) => { ev.preventDefault(); if (!done[a.dataset.k]) toggle(a.dataset.k); }));
  $$("input[data-m]").forEach((i) => i.addEventListener("change", () => toggle(`m|${i.dataset.m}`)));
  window.scrollTo(0, 0);
}

/** Reparte lo pendiente en los días que quedan. Prioridad: formato oficial, partes débiles, charla y recursos. */
function planHTML(idx, isDone, gram, gDone, m, talkDone, days) {
  if (days === 0) return `<div class="notice info">Hoy es tu examen. Repasa tus topic notes con calma y llega con antelación.</div>`;
  const past = days != null && days < 0;
  if (days == null || past) days = 7; // sin fecha: plan orientativo de una semana
  const pending = (e, keys) => keys.filter((k) => !isDone(`${e.id}|${k}`));
  const queue = { mock: [], parts: [], extra: [] };
  // Primero los fundamentales (ajustados al oficial), luego los extra.
  const official = [...idx.filter((e) => e.section === "fundamental"), ...idx.filter((e) => (e.section || "extra") === "extra")];
  const hard = idx.filter((e) => e.section === "exigente");
  for (const e of official) if (!isDone(`${e.id}|mock`)) queue.mock.push({ t: `Examen completo · ${e.title} (105 min, modo examen real)`, h: `#/mock/${e.id}` });
  for (const e of hard) {
    for (const k of pending(e, ["r-1", "r-2", "r-3", "r-4"])) queue.parts.push({ t: `Reading ${k.slice(2)} · ${e.title}`, h: `#/practice/${e.id}/reading/${k.slice(2)}` });
    for (const k of pending(e, ["l-1", "l-2", "l-3", "l-4"])) queue.parts.push({ t: `Listening ${k.slice(2)} · ${e.title}`, h: `#/practice/${e.id}/listening/${k.slice(2)}` });
    for (const k of pending(e, ["w-t2"])) queue.parts.push({ t: `Writing T2 · ${e.title}`, h: `#/practice/${e.id}/writing/t2` });
  }
  const gram_ = gram.topics.filter((t) => !gDone(t) && !m[`g|${t.id}`]).map((t) => ({ t: `Gramática · ${t.title}`, h: `#/grammar/${t.id}` }));
  if (!m["m|off-c1c2"]) queue.extra.push({ t: "Examen de ejemplo oficial C1–C2 en la demo de Trinity", h: MANUAL[0][2], ext: true });
  const plan = [];
  const lastDay = past ? null : examDate();
  for (let d = 0; d < Math.min(days, 14); d++) {
    const date = new Date(); date.setHours(0, 0, 0, 0); date.setDate(date.getDate() + d);
    const items = [];
    const isEve = !!lastDay && date.getTime() === lastDay.getTime() - 86400000;
    if (isEve) {
      items.push({ t: "Solo repaso ligero: tus topic notes, expresiones C1 y la chuleta de Writing", h: "#/talk" });
      items.push({ t: "Prepara tu documento de identidad, la ruta a la sede y descansa", h: "recursos.html", ext: true });
    } else {
      // Un simulacro completo cada dos días mientras queden; el resto, partes sueltas.
      if (d % 2 === 0 && queue.mock.length) items.push(queue.mock.shift());
      else if (d === 1 && queue.extra.length) items.push(queue.extra.shift());
      else { if (queue.parts.length) items.push(queue.parts.shift()); if (queue.parts.length) items.push(queue.parts.shift()); }
      if (gram_.length) items.push(gram_.shift());
      if (!talkDone || d % 2 === 1) items.push({ t: "Ensayo de la charla (2 min + follow-up)", h: "#/talk" });
    }
    plan.push({ date, items });
  }
  const fmt = (dt) => dt.toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" });
  return `<div class="plan">${plan.map((p, i) => `<div class="card flat plan-day"><div class="small muted"><b>${i === 0 ? "Hoy" : i === 1 ? "Mañana" : esc(fmt(p.date))}</b></div>
    <ul>${p.items.map((it) => `<li><a href="${esc(it.h)}" ${it.ext ? 'target="_blank" rel="noopener"' : ""}>${esc(it.t)}</a></li>`).join("")}</ul></div>`).join("")}</div>`;
}
