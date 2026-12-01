// Chuleta de Writing: plantillas esquemáticas para Task 1 (online communication) y Task 2 (essay / report from sources).

import { $, $$, esc } from "./util.js?v=202612011929";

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

// ------------------------------------------------------------ SPEAKING: frases con traducción
const P = (en, es) => ({ en, es });
const SPEAK = {
  any: { title: "Comodines para cualquier tarea", tip: "Ganar tiempo y reformular sin quedarte callado.", groups: [
    ["Ganar tiempo", [P("That's an interesting question. Let me think for a second…", "Interesante pregunta. Déjame pensar un segundo…"), P("Off the top of my head, I'd say…", "Así de primeras, diría que…"), P("That's a tricky one, but…", "Esa es difícil, pero…"), P("How can I put it…", "¿Cómo lo diría…?")]],
    ["Reformular / corregirte", [P("What I'm trying to say is…", "Lo que intento decir es…"), P("Let me put it another way…", "Déjame decirlo de otra forma…"), P("…or rather, …", "…o mejor dicho, …"), P("In other words, …", "En otras palabras, …")]],
  ] },
  t1: { title: "Task 1 · Responding to questions (3 × 30 s)", tip: "Respuesta directa → razón → ejemplo → cierre.", groups: [
    ["Empezar", [P("Personally, I tend to…", "Personalmente, suelo…"), P("To be honest, it depends on…", "Sinceramente, depende de…"), P("I'd say that, on the whole, …", "Diría que, en general, …")]],
    ["Razón", [P("The main reason is that…", "La razón principal es que…"), P("Mainly because…", "Sobre todo porque…"), P("What it comes down to is…", "Al final, se reduce a…")]],
    ["Ejemplo", [P("For instance, in my case…", "Por ejemplo, en mi caso…"), P("Just last week, …", "Sin ir más lejos, la semana pasada…"), P("A good example of this is…", "Un buen ejemplo de esto es…")]],
    ["Cerrar", [P("So all in all, …", "Así que, en resumen, …"), P("That's why I think…", "Por eso creo que…")]],
  ] },
  t2: { title: "Task 2 · Prepared talk (2 min + follow-up 30 s)", tip: "Presentación → 2–3 puntos → conclusión. Luego follow-up.", groups: [
    ["Abrir", [P("Today I'd like to talk about…, a topic that…", "Hoy me gustaría hablar de…, un tema que…"), P("I chose this topic because…", "Elegí este tema porque…"), P("Let me begin by saying that…", "Permitidme empezar diciendo que…")]],
    ["Avanzar", [P("Let me start with…", "Empezaré por…"), P("Moving on to…", "Pasando a…"), P("Another key aspect is…", "Otro aspecto clave es…"), P("Last but not least, …", "Por último, pero no menos importante, …")]],
    ["Dar peso", [P("What strikes me most is…", "Lo que más me llama la atención es…"), P("It's worth bearing in mind that…", "Merece la pena tener en cuenta que…"), P("The key point here is…", "La clave aquí es…")]],
    ["Cerrar", [P("To sum up, …", "Para resumir, …"), P("The bottom line is…", "En definitiva, …"), P("So, to wrap up, …", "Así que, para terminar, …")]],
    ["Follow-up", [P("That's a good question. I'd say…", "Buena pregunta. Diría que…"), P("I hadn't thought about it that way, but…", "No lo había pensado así, pero…")]],
  ] },
  t3: { title: "Task 3 · Interacting (15 s + 1 min, nueva info 30 s)", tip: "Reconoce su postura → la tuya → propuesta. Con info nueva: reacciona → ajusta.", groups: [
    ["Reconocer", [P("I see your point, but…", "Entiendo lo que dices, pero…"), P("I understand why you'd think that…", "Entiendo por qué piensas eso…"), P("That's a fair point.", "Es un argumento razonable.")]],
    ["Proponer", [P("What if we…?", "¿Y si…?"), P("How about…?", "¿Qué tal si…?"), P("Wouldn't it make more sense to…?", "¿No tendría más sentido…?")]],
    ["Matizar", [P("I'm not entirely convinced that…", "No estoy del todo convencido de que…"), P("That might work, provided that…", "Eso podría funcionar, siempre que…"), P("My only concern is…", "Lo único que me preocupa es…")]],
    ["Nueva información", [P("In that case, I think we should…", "En ese caso, creo que deberíamos…"), P("That changes things a bit…", "Eso cambia un poco las cosas…"), P("Given that, …", "Teniendo eso en cuenta, …")]],
    ["Cerrar acuerdo", [P("So shall we go with…?", "¿Entonces vamos con…?"), P("Can we agree on…?", "¿Podemos quedar en…?")]],
  ] },
  t4: { title: "Task 4 · Summarising (30 s + 1 min, follow-up 1 min)", tip: "Resumen de cada hablante → contraste → tu opinión.", groups: [
    ["Resumir", [P("The speakers were discussing…", "Los hablantes hablaban de…"), P("According to the first speaker, …", "Según el primer hablante, …"), P("The main point she made was that…", "Lo principal que dijo ella fue que…")]],
    ["Contrastar", [P("Whereas she believes…, he argues that…", "Mientras que ella cree…, él sostiene que…"), P("On the other hand, …", "Por otro lado, …"), P("Both of them agree that…", "Los dos coinciden en que…")]],
    ["Opinar", [P("As for me, I'm inclined to agree with…", "En cuanto a mí, tiendo a estar de acuerdo con…"), P("I'd side with… because…", "Me pondría del lado de… porque…")]],
    ["Follow-up (1 min)", [P("If it were up to me, I'd…", "Si dependiera de mí, yo…"), P("In the long run, …", "A largo plazo, …")]],
  ] },
  c1: { title: "Extra C1 (2–3 por tarea, sin forzar)", tip: "Estructuras, collocations e idioms (idioms: máximo 2–3 en todo el examen).", groups: [
    ["Estructuras", [P("Not only…, but also…", "No solo…, sino también…"), P("What worries me most is…", "Lo que más me preocupa es…"), P("If it were up to me, …", "Si dependiera de mí, …"), P("Had I known…, I would have…", "Si hubiera sabido…, habría…"), P("The more…, the more…", "Cuanto más…, más…")]],
    ["Collocations", [P("a growing concern", "una preocupación creciente"), P("pose a threat", "suponer una amenaza"), P("strike a balance", "encontrar un equilibrio"), P("raise awareness", "concienciar"), P("have a big impact on", "tener un gran impacto en"), P("play a key role in", "desempeñar un papel clave en"), P("bear in mind", "tener en cuenta"), P("reach a compromise", "llegar a un acuerdo")]],
    ["Idioms", [P("a double-edged sword", "un arma de doble filo"), P("the tip of the iceberg", "la punta del iceberg"), P("food for thought", "algo para reflexionar"), P("at the end of the day", "al fin y al cabo")]],
  ] },
};

function speakSec(k) {
  const s = SPEAK[k];
  return `<section class="card flat cs-sec"><h3>${esc(s.title)}</h3><p class="small muted">${esc(s.tip)}</p>
    ${s.groups.map(([g, ps]) => `<h4 class="cs-g">${esc(g)}</h4><table class="cs-table cs-tr">${ps.map((p) => `<tr><td class="en">${esc(p.en)}</td><td class="es muted">${esc(p.es)}</td></tr>`).join("")}</table>`).join("")}</section>`;
}
const CONTR = `<section class="card flat cs-sec"><h3>¿Contracciones al hablar?</h3><p>Sí: <b>I'm, it's, don't, I'd, we'll</b> es lo natural hablando y suena más fluido. No contraer no es un error, pero suena rígido o enfático. Úsalo a propósito para enfatizar: "I <b>do not</b> agree".</p></section>`;

// which = "t1".."t4": tarea actual + comodines + extra C1 (panel lateral del speaking en práctica).
export function speakCheatHTML(which) { return speakSec(which) + speakSec("any") + speakSec("c1"); }

export function speakCheatPage() {
  const tabs = ["t1", "t2", "t3", "t4", "any", "c1", "all"];
  const lab = { t1: "Task 1", t2: "Task 2", t3: "Task 3", t4: "Task 4", any: "Comodines", c1: "Extra C1", all: "Todo" };
  $("#app").innerHTML = `<div class="wrap stack cheat">
    <div class="topbar no-print"><a class="brand" href="#/"><span class="brand-mark">ISE</span>Chuleta Speaking</a><div class="top-actions"><a class="btn small" href="#/cheat">Chuleta Writing</a><button class="btn small" id="print">🖨 Imprimir</button><a class="btn small" href="#/">Volver</a></div></div>
    <section class="hero"><h1>Chuleta de Speaking</h1><p>Frases para arrancar cada parte; el contenido lo pones tú. Elige 1–2 por bloque y practícalas en voz alta hasta que salgan solas.</p></section>
    <div class="tabs no-print">${tabs.map((k, i) => `<button class="tab ${i ? "" : "active"}" data-k="${k}">${lab[k]}</button>`).join("")}</div>
    ${tabs.slice(0, -1).map((k, i) => `<div id="sp-${k}" class="${i ? "hidden" : ""}">${speakSec(k)}</div>`).join("")}
    ${CONTR}</div>`;
  const show = (k) => tabs.slice(0, -1).forEach((x) => $(`#sp-${x}`).classList.toggle("hidden", k !== "all" && k !== x));
  $$(".tabs .tab").forEach((b) => b.addEventListener("click", () => { $$(".tabs .tab").forEach((x) => x.classList.toggle("active", x === b)); show(b.dataset.k); }));
  $("#print").onclick = () => { show("all"); setTimeout(() => window.print(), 50); };
  window.scrollTo(0, 0);
}
