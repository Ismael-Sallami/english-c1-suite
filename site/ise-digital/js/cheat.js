// Chuleta de Writing: plantillas esquemáticas para Task 1 (online communication) y Task 2 (essay / report from sources).

import { $, $$, esc } from "./util.js?v=202612011600";

// Cada bloque: paso, qué hacer, opciones (elige 1) y el hueco propio.
const T1 = {
  title: "Task 1 · Online communication (post / email / chat) · 70–90 palabras · 5 min",
  steps: [
    { k: "1 · Saludo + reacción", tip: "Nombra a quien escribió y reacciona a su mensaje.", opts: [
      "Hi [name], thanks for raising this – I think it's a really useful point.",
      "Great idea, [name]! I'd just like to add something.",
      "I see where you're coming from, [name], but I'm not entirely convinced.",
    ] },
    { k: "2 · TU POSTURA (frase propia)", own: "Di claramente qué opinas o qué eliges, usando palabras del enunciado." },
    { k: "3 · Razón + propuesta", tip: "Cubre CADA punto que pide el enunciado (normalmente 2–3).", opts: [
      "The main reason is that…, so it might be worth…",
      "What I'd suggest is that we… – that way, …",
      "Rather than…, how about…? It would mean that…",
    ] },
    { k: "4 · Cierre", tip: "Pregunta o invitación a seguir.", opts: [
      "What do you all think?",
      "Happy to help organise it if we go ahead.",
      "Let me know if that works for everyone.",
    ] },
  ],
  notes: [
    "Registro: informal-neutral (es un foro o un chat), pero sin faltas. Contracciones sí.",
    "No repitas lo que ya han dicho otros: responde a uno y añade algo nuevo.",
    "Cuenta: 4–5 frases ≈ 70–80 palabras. Nunca pases de 90 (el contador te corta).",
  ],
};

const ESSAY = {
  title: "Task 2 · Essay from sources · 250–300 palabras · 35 min",
  steps: [
    { k: "1 · Apertura (elige 1)", tip: "Presenta el tema con palabras del enunciado.", opts: [
      "Few issues divide opinion as sharply as whether [topic].",
      "It is often argued that [claim]. However, the reality is rather more complex.",
      "Whether [X] should [Y] is a question that has become increasingly pressing in recent years.",
    ] },
    { k: "2 · TU TESIS (frase propia)", own: "Una frase con tu respuesta clara: sí / no / depende de qué. Ej.: 'This essay will argue that…, provided that…'." },
    { k: "3 · Párrafo 1 · argumento a favor + fuente", tip: "Idea → razón → ejemplo de una fuente (parafraseado, NUNCA copiado).", opts: [
      "The most compelling argument in favour of [X] is that…",
      "As Text A points out, … This suggests that…",
      "Not only does [X] …, but it also …",
    ] },
    { k: "4 · Párrafo 2 · contraargumento + concesión", tip: "Muestra el otro lado y respóndelo.", opts: [
      "Admittedly, critics such as the author of Text B claim that… Yet…",
      "That said, it would be naive to ignore the fact that…",
      "Although Text C raises a valid concern about…, this is outweighed by…",
    ] },
    { k: "5 · Párrafo 3 · TU IDEA PROPIA (frase propia)", own: "Un argumento o ejemplo que NO está en las fuentes (Trinity lo exige: 'your own ideas'). Ej. de España o de tu experiencia." },
    { k: "6 · Conclusión (elige 1)", tip: "Resume tu postura y termina con recomendación o mirada al futuro.", opts: [
      "On balance, it seems clear that… provided that…",
      "All things considered, the benefits of [X] outweigh the drawbacks, as long as…",
      "Ultimately, the question is not whether… but how…",
    ] },
  ],
};

const REPORT = {
  title: "Task 2 · Report from sources · 250–300 palabras · 35 min",
  steps: [
    { k: "Título + Introduction", tip: "Pon un título y subtítulos: así se reconoce el género.", opts: [
      "The aim of this report is to examine… and to recommend…",
      "This report outlines… based on the findings of three sources.",
      "As requested, this report considers… and suggests ways to…",
    ] },
    { k: "Current situation / Findings", tip: "Datos e ideas de las fuentes, parafraseados.", opts: [
      "According to Text A, a significant proportion of… ",
      "It is evident from the sources that…",
      "A key issue highlighted in Text B is…",
    ] },
    { k: "Possible solutions (frase propia)", own: "2–3 propuestas: una al menos tuya, no de los textos. 'One option would be to…', 'Another possibility is…'." },
    { k: "Recommendation / Conclusion", tip: "Recomienda UNA cosa concreta y justifica.", opts: [
      "In light of the above, it is strongly recommended that…",
      "The most effective measure would therefore be to…, since…",
      "Should [the council] adopt these measures, …",
    ] },
  ],
};

const C1 = [
  ["Inversión", "Not only… but also… · Rarely/Seldom do we… · Only when… does… · Under no circumstances should…"],
  ["Cleft sentence", "What worries me most is… · It is [X] that… · The reason why… is that…"],
  ["Concesión", "Admittedly,… yet… · Much as I agree that…, … · Even though…, it remains the case that…"],
  ["Hedging (prudencia)", "It could be argued that… · This would seem to suggest… · arguably · to a large extent"],
  ["Condicional mixto", "Had [X] been introduced earlier, we would not be facing… · Were [X] to…, …"],
  ["Pasiva impersonal", "It is widely believed that… · [X] is said to… · It has been suggested that…"],
  ["Conectores C1", "Furthermore · Nevertheless · Consequently · In contrast · Notwithstanding · Hence · Whereas"],
  ["Citar fuentes", "As Text A points out / suggests / highlights… · The writer of Text C argues that…"],
];

const CHECK = [
  "¿Respondo a TODOS los puntos del enunciado? (la nota de Task fulfilment depende de esto)",
  "¿Uso ideas de las fuentes Y propias? ¿Nada copiado literal (máx. 3–4 palabras seguidas)?",
  "¿Género correcto? Essay = párrafos; Report = título + subtítulos.",
  "¿Registro formal en Task 2 (sin contracciones) e informal-neutral en Task 1?",
  "¿Al menos 3 estructuras C1 distintas de la lista?",
  "Palabras: Task 1 ≈ 70–85; Task 2 ≈ 250–290. Deja 3 min para repasar.",
  "Errores típicos de hispanohablantes: 'people is' → people are · 'depend of' → depend on · 'explain me' → explain to me · 'actually' ≠ actualmente · 'the society' → society · 'make a question' → ask a question · 'more + -er' (more cheaper).",
];

function steps(t) {
  return `<section class="card flat cs-sec"><h3>${esc(t.title)}</h3><ol class="cs-steps">${t.steps.map((s) => `<li>
    <b>${esc(s.k)}</b>${s.tip ? ` <span class="muted small">${esc(s.tip)}</span>` : ""}
    ${s.own ? `<div class="cs-own">✍ ${esc(s.own)}</div>` : ""}
    ${s.opts ? `<ul class="cs-opts">${s.opts.map((o) => `<li>${esc(o)}</li>`).join("")}</ul>` : ""}</li>`).join("")}</ol>
    ${t.notes ? `<ul class="small cs-notes">${t.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}</section>`;
}
const c1HTML = () => `<section class="card flat cs-sec"><h3>Estructuras C1 para meter (mínimo 3)</h3><table class="cs-table">${C1.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join("")}</table></section>`;
const checkHTML = () => `<section class="card flat cs-sec"><h3>Checklist final (2–3 min)</h3><ul class="cs-check">${CHECK.map((c) => `<li>☐ ${esc(c)}</li>`).join("")}</ul></section>`;

// Contenido para el panel lateral del modo práctica: which = "t1" | "essay" | "report".
export function cheatHTML(which) {
  const main = which === "t1" ? T1 : which === "report" ? REPORT : ESSAY;
  return steps(main) + (which === "t1" ? "" : c1HTML()) + checkHTML();
}

export function cheatPage() {
  $("#app").innerHTML = `<div class="wrap stack cheat">
    <div class="topbar no-print"><a class="brand" href="#/"><span class="brand-mark">ISE</span>Chuleta Writing</a><div class="top-actions"><button class="btn small" id="print">🖨 Imprimir</button><a class="btn small" href="#/">Volver</a></div></div>
    <section class="hero"><h1>Chuleta de Writing</h1>
      <p><b>Formato fijo:</b> Task 1 = mensaje online (post, email o chat) de 70–90 palabras. Task 2 = <b>essay</b> o <b>report</b> a partir de 3 fuentes, 250–300 palabras. Elige una opción de cada bloque, escribe tú las frases marcadas con ✍ y repite palabras del enunciado. No suenes a plantilla: adapta cada frase al tema.</p></section>
    <div class="tabs no-print">${["t1", "essay", "report", "all"].map((k, i) => `<button class="tab ${i ? "" : "active"}" data-k="${k}">${{ t1: "Task 1", essay: "Essay", report: "Report", all: "Todo" }[k]}</button>`).join("")}</div>
    <div id="cs-t1">${steps(T1)}</div>
    <div id="cs-essay" class="hidden">${steps(ESSAY)}</div>
    <div id="cs-report" class="hidden">${steps(REPORT)}</div>
    <div id="cs-common" class="hidden">${c1HTML()}</div>
    ${checkHTML()}
  </div>`;
  const show = (k) => {
    ["t1", "essay", "report"].forEach((x) => $(`#cs-${x}`).classList.toggle("hidden", k !== "all" && k !== x));
    $("#cs-common").classList.toggle("hidden", k === "t1");
  };
  $$(".tabs .tab").forEach((b) => b.addEventListener("click", () => { $$(".tabs .tab").forEach((x) => x.classList.toggle("active", x === b)); show(b.dataset.k); }));
  $("#print").onclick = () => { show("all"); setTimeout(() => window.print(), 50); };
  window.scrollTo(0, 0);
}
