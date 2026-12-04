// Mapa de progreso: qué está hecho (según el historial y lo marcado a mano) y plan diario hasta el examen.

import { $, $$, esc, store, loadExamIndex, loadHistory, loadGrammar, cefrFromScore } from "./util.js?v=202612042247";

const EXAM_DATE = new Date("2026-12-10T09:00:00");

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
  ["day-logistics", "Logística del día: DNI, sede, hora, llegar 1 h antes", "recursos.html"],
];

const marks = () => store.get("map:marks", {});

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
  const [idx, hist, gram] = await Promise.all([loadExamIndex(), loadHistory(), loadGrammar()]);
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
  const days = Math.max(0, Math.ceil((EXAM_DATE - new Date()) / 86400000));

  const cellHTML = (e, c) => {
    const k = `${e.id}|${c[0]}`;
    const d = done[k];
    const on = isDone(k);
    const href = c[2] === "mock" ? `#/mock/${e.id}` : `#/practice/${e.id}/${c[2]}${c[3] ? `/${c[3]}` : ""}`;
    const title = d ? `Hecho · ${d.score ?? ""}/150 ${d.score != null ? cefrFromScore(d.score) : ""}` : on ? "Marcado a mano" : "Pendiente · clic derecho para marcar";
    return `<td><a class="mcell ${on ? "on" : ""} ${d && d.score != null && d.score < 105 ? "low" : ""}" data-k="${esc(k)}" href="${href}" title="${esc(title)}">${d && d.score != null ? d.score : on ? "✓" : "·"}</a></td>`;
  };

  $("#app").innerHTML = `<div class="wrap stack">
    <div class="topbar"><a class="brand" href="#/"><span class="brand-mark">ISE</span>Mapa de progreso</a><div class="top-actions"><a class="btn small" href="#/">Inicio</a></div></div>
    <section class="hero"><h1>Mapa de progreso</h1>
      <p>Faltan <b>${days} días</b> para el examen. Llevas el <b>${pct} %</b> del recorrido.</p>
      <div class="bar" style="height:10px;max-width:520px"><i style="width:${pct}%"></i></div>
      <p class="small muted">Se marca solo con lo que haces en el simulador (verde = C1 o más, ámbar = por debajo). <b>Clic</b> en una casilla: abre la tarea. <b>Clic derecho</b>: marcarla o desmarcarla a mano.</p></section>

    <h2 class="section-title">Plan hasta el examen <span class="muted">se recalcula con lo que te queda</span></h2>
    ${planHTML(idx, isDone, gram, gDone, m, talkDone, days)}

    <h2 class="section-title">Exámenes</h2>
    <div class="table-scroll"><table class="practice-table map-table">
      <thead><tr><th></th>${GROUPS.map(([g, n]) => `<th colspan="${n}">${g}</th>`).join("")}</tr>
      <tr><th>Examen</th>${COLS.map((c) => `<th class="small">${c[1]}</th>`).join("")}</tr></thead>
      <tbody>${idx.map((e) => `<tr><td class="small"><b>${esc(e.title)}</b></td>${COLS.map((c) => cellHTML(e, c)).join("")}</tr>`).join("")}</tbody></table></div>

    <h2 class="section-title">Gramática C1 <span class="muted">${nGram} de ${gram.topics.length} temas</span></h2>
    <div class="chips-wrap">${gram.topics.map((t) => `<a class="mchip ${gDone(t) || m[`g|${t.id}`] ? "on" : ""}" data-k="g|${esc(t.id)}" href="#/grammar/${esc(t.id)}">${esc(t.title)}</a>`).join("")}</div>

    <h2 class="section-title">Charla, recursos oficiales y día del examen</h2>
    <div class="stack">
      <label class="check"><input type="checkbox" disabled ${talkDone ? "checked" : ""}> <a href="#/talk">Ensayar la charla de la Task 2 y que la corrija Antigravity</a> <span class="small muted">(se marca sola)</span></label>
      ${MANUAL.map(([k, label, href]) => `<label class="check"><input type="checkbox" data-m="${k}" ${m[`m|${k}`] ? "checked" : ""}> <a href="${href}" ${href.startsWith("http") || href.endsWith(".html") ? 'target="_blank" rel="noopener"' : ""}>${esc(label)}</a></label>`).join("")}
    </div>
  </div>`;

  const toggle = (k) => { const mm = marks(); mm[k] ? delete mm[k] : (mm[k] = true); store.set("map:marks", mm); progressMap(); };
  $$(".mcell, .mchip").forEach((a) => a.addEventListener("contextmenu", (ev) => { ev.preventDefault(); if (!done[a.dataset.k]) toggle(a.dataset.k); }));
  $$("input[data-m]").forEach((i) => i.addEventListener("change", () => toggle(`m|${i.dataset.m}`)));
  window.scrollTo(0, 0);
}

/** Reparte lo pendiente en los días que quedan. Prioridad: formato oficial, partes débiles, charla y recursos. */
function planHTML(idx, isDone, gram, gDone, m, talkDone, days) {
  if (days <= 0) return `<div class="notice info">¡Hoy es el examen! Descansa, repasa tus topic notes y llega una hora antes.</div>`;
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
  const lastDay = new Date(EXAM_DATE); lastDay.setHours(0, 0, 0, 0);
  for (let d = 0; d < Math.min(days, 14); d++) {
    const date = new Date(); date.setHours(0, 0, 0, 0); date.setDate(date.getDate() + d);
    const items = [];
    const isEve = date.getTime() === lastDay.getTime() - 86400000;
    if (isEve) {
      items.push({ t: "Solo repaso ligero: tus topic notes, expresiones C1 y la chuleta de Writing", h: "#/talk" });
      items.push({ t: "Prepara DNI, ruta a la sede y descansa", h: "recursos.html", ext: true });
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
