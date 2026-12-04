// Aciertos por tipo de pregunta (Reading y Listening), con las etiquetas de data/tags.json.

import { esc, getJSON, loadExam } from "./util.js?v=202612041926";
import { fingerprint } from "./exam.js?v=202612041926";

const LABEL = {
  "main-idea": ["Idea principal", "De qué trata el texto o la sección en conjunto."],
  detail: ["Detalle", "Dato concreto que está en el texto o el audio."],
  purpose: ["Propósito / función", "Por qué el autor dice o menciona algo."],
  inference: ["Inferencia", "Lo que se deduce sin decirse literalmente."],
  attitude: ["Actitud / opinión", "Cómo se siente o qué opina el autor o hablante."],
  vocabulary: ["Vocabulario en contexto", "Qué significa una palabra o expresión aquí."],
  comparison: ["Comparación", "Relación entre los dos textos o entre hablantes."],
};

export async function statsHTML(hist) {
  let tags;
  try { tags = await getJSON("data/tags.json"); } catch { return ""; }
  const agg = {}; // tag -> {ok, n, rd:{ok,n}, ls:{ok,n}}
  const exams = {};
  for (const a of hist) {
    if (a.kind !== "auto" || !a.qs || !tags[a.examId] || (a.module !== "reading" && a.module !== "listening")) continue;
    exams[a.examId] = exams[a.examId] || (await loadExam(a.examId).catch(() => null));
    const ex = exams[a.examId];
    if (!ex) continue;
    const list = a.module === "reading" ? ex.reading : ex.listening;
    const taskIdx = [...new Set(Object.keys(a.qs).map((k) => Number(k.split("-")[0])))];
    // Si las preguntas cambiaron después del intento, las etiquetas ya no corresponden.
    if (taskIdx.some((i) => !list[i])) continue;
    if (a.fp && a.fp !== fingerprint(taskIdx.map((i) => ({ ...list[i], i })))) continue;
    for (const [key, ok] of Object.entries(a.qs)) {
      const [i, k] = key.split("-").map(Number);
      const tag = tags[a.examId][a.module]?.[i]?.[k];
      if (!tag) continue;
      const g = (agg[tag] = agg[tag] || { ok: 0, n: 0 });
      g.ok += ok; g.n++;
    }
  }
  const rows = Object.entries(agg).filter(([, g]) => g.n).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n);
  if (!rows.length) return `<section class="card flat"><h3>Por tipo de pregunta</h3><p class="small muted">Aparecerá cuando hagas Reading o Listening (cada pregunta está clasificada: idea principal, detalle, propósito, inferencia, actitud, vocabulario, comparación).</p></section>`;
  return `<section class="card flat"><h3>Por tipo de pregunta <span class="small muted">Reading + Listening · de peor a mejor</span></h3>
    ${rows.map(([tag, g]) => {
      const p = Math.round((g.ok / g.n) * 100);
      const col = p >= 70 ? "var(--ok)" : p >= 55 ? "var(--warn)" : "var(--bad)";
      const [name, hint] = LABEL[tag] || [tag, ""];
      return `<div class="qt-row" title="${esc(hint)}"><span><b>${esc(name)}</b> <span class="small muted">${g.ok}/${g.n}</span></span>
        <span class="qt-bar"><i style="width:${p}%;background:${col}"></i></span><b style="color:${col}">${p} %</b></div>`;
    }).join("")}
    <p class="small muted">70 % ≈ inicio de C1. Practica primero el tipo de arriba.</p></section>`;
}
