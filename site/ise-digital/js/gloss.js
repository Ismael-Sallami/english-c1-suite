// Diccionario al pasar el ratón por los textos de Reading (solo en práctica y revisión) y mazo "Mis palabras".

import { $, $$, esc, store, getJSON, toast } from "./util.js?v=202612050022";

let _gloss = null;
async function glossary() {
  if (_gloss) return _gloss;
  try { _gloss = await getJSON("data/glossary.json"); } catch { _gloss = {}; }
  return _gloss;
}

export const glossOn = () => store.get("gloss", true);
export const setGlossOn = (v) => store.set("gloss", !!v);

const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const norm = (s) => s.replace(/[’‘]/g, "'");

/** Marca en `root` las palabras del glosario de la tarea `taskIdx` del examen `examId`. */
export async function applyGlossary(root, examId, taskIdx) {
  if (!glossOn() || !root) return;
  const list = ((await glossary())[examId] || [])[taskIdx] || [];
  if (!list.length) return;
  const entries = [...list].sort((a, b) => b.term.length - a.term.length);
  const re = new RegExp(`(?<![A-Za-z])(${entries.map((e) => reEsc(norm(e.term)).replace(/'/g, "['’]")).join("|")})(?![A-Za-z])`, "gi");
  const byTerm = new Map(entries.map((e) => [norm(e.term).toLowerCase(), e]));
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement.closest("p") && !n.parentElement.closest(".gl") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const text = node.nodeValue;
    re.lastIndex = 0;
    if (!re.test(text)) continue;
    re.lastIndex = 0;
    const frag = document.createDocumentFragment();
    let last = 0, m;
    while ((m = re.exec(text))) {
      const e = byTerm.get(norm(m[0]).toLowerCase());
      if (!e) continue;
      frag.append(text.slice(last, m.index));
      const span = document.createElement("span");
      span.className = "gl";
      span.textContent = m[0];
      span._gl = { ...e, examId, ctx: sentenceOf(text, m.index) };
      frag.append(span);
      last = m.index + m[0].length;
    }
    frag.append(text.slice(last));
    node.replaceWith(frag);
  }
  bindTips(root);
}

function sentenceOf(text, i) {
  const dot = text.lastIndexOf(". ", i);
  const start = dot === -1 ? 0 : dot + 2;
  const endDot = text.indexOf(". ", i);
  return text.slice(start, endDot === -1 ? text.length : endDot + 1).trim().slice(0, 260);
}

let tip = null, hideT = null;
function ensureTip() {
  if (tip) return tip;
  tip = document.createElement("div");
  tip.className = "gl-tip";
  tip.addEventListener("mouseenter", () => clearTimeout(hideT));
  tip.addEventListener("mouseleave", () => { hideT = setTimeout(() => tip.classList.remove("show"), 200); });
  document.body.appendChild(tip);
  return tip;
}

function show(span) {
  const g = span._gl;
  const t = ensureTip();
  const saved = vocab().some((v) => v.term.toLowerCase() === g.term.toLowerCase());
  t.innerHTML = `<b>${esc(g.term)}</b><div>${esc(g.en)}</div><div class="es">🇪🇸 ${esc(g.es)}</div>
    <button class="btn small ${saved ? "ghost" : "primary"}" ${saved ? "disabled" : ""}>${saved ? "✓ En Mis palabras" : "+ Mis palabras"}</button>`;
  $("button", t).onclick = () => { addWord(g); toast(`«${g.term}» guardada en Mis palabras`); show(span); };
  const r = span.getBoundingClientRect();
  t.classList.add("show");
  const w = t.offsetWidth;
  t.style.left = `${Math.min(window.innerWidth - w - 8, Math.max(8, r.left + window.scrollX))}px`;
  t.style.top = `${r.bottom + window.scrollY + 6}px`;
}

function bindTips(root) {
  $$(".gl", root).forEach((s) => {
    s.addEventListener("mouseenter", () => { clearTimeout(hideT); show(s); });
    s.addEventListener("mouseleave", () => { hideT = setTimeout(() => tip && tip.classList.remove("show"), 250); });
    s.addEventListener("click", () => show(s));
  });
}

export function hideTip() { if (tip) tip.classList.remove("show"); }

// ---------------------------------------------------------------- Mis palabras (repaso con cajas de Leitner)

const vocab = () => store.get("vocab", []);
const DAYS = [0, 1, 2, 4, 8, 16];
function addWord(g) {
  const all = vocab();
  if (all.some((v) => v.term.toLowerCase() === g.term.toLowerCase())) return;
  all.push({ term: g.term, en: g.en, es: g.es, ctx: g.ctx, examId: g.examId, box: 1, due: Date.now(), added: Date.now() });
  store.set("vocab", all);
}

export function vocabPage() {
  const all = vocab();
  const due = all.filter((v) => v.due <= Date.now());
  $("#app").innerHTML = `<div class="wrap stack">
    <div class="topbar"><a class="brand" href="#/"><span class="brand-mark">ISE</span>Mis palabras</a><div class="top-actions"><a class="btn small" href="#/">Inicio</a></div></div>
    <section class="hero"><h1>Mis palabras</h1><p>Las palabras que guardas en el Reading: las subrayadas con «+ Mis palabras» o cualquier palabra que selecciones con el ratón. En el repaso ves la definición y la frase con un hueco, y <b>tienes que escribir la palabra</b> (recuerdo activo). Si aciertas, vuelve en 1, 2, 4, 8 y 16 días; si fallas, mañana. Puedes editar el significado haciendo clic en la tabla.</p>
      <p><b>${all.length}</b> guardadas · <b>${due.length}</b> para repasar hoy</p>
      ${due.length ? `<button class="btn primary" id="rev">Repasar ahora</button>` : ""}</section>
    <div id="card"></div>
    <div class="table-scroll"><table class="practice-table"><thead><tr><th>Palabra</th><th>Significado</th><th>Español</th><th>Nivel</th><th></th></tr></thead><tbody>
    ${all.map((v, i) => `<tr><td><b>${esc(v.term)}</b><div class="small muted">${esc(v.ctx || "")}</div></td><td class="small" contenteditable="true" data-edit="${i}|en">${esc(v.en)}</td><td class="small" contenteditable="true" data-edit="${i}|es">${esc(v.es)}</td><td>${"●".repeat(Math.max(0, Math.min(5, v.box | 0)))}${"○".repeat(5 - Math.max(0, Math.min(5, v.box | 0)))}</td><td><button class="btn small ghost" data-del="${i}">✕</button></td></tr>`).join("") || `<tr><td colspan="5" class="muted">Aún no hay palabras. En Reading (modo práctica) pasa el ratón por las palabras subrayadas y pulsa «+ Mis palabras».</td></tr>`}
    </tbody></table></div></div>`;
  $$("[data-edit]").forEach((c) => c.addEventListener("blur", () => { const [i, f] = c.dataset.edit.split("|"); const a = vocab(); a[Number(i)][f] = c.textContent.trim(); store.set("vocab", a); }));
  $$("[data-del]").forEach((b) => (b.onclick = () => { const a = vocab(); a.splice(Number(b.dataset.del), 1); store.set("vocab", a); vocabPage(); }));
  $("#rev")?.addEventListener("click", () => review(due.map((v) => v.term)));
  window.scrollTo(0, 0);
}

const normW = (x) => x.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z' -]/g, "").trim();
function close(a, b) {
  a = normW(a); b = normW(b);
  if (a === b) return true;
  // distancia de edición pequeña: se perdona una errata cada ~6 letras
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n] <= Math.max(1, Math.floor(b.length / 6)) && b.length > 3;
}
function blank(ctx, term) {
  if (!ctx) return "";
  const re = new RegExp(`(?<![A-Za-z])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "['’]")}(?![A-Za-z])`, "i");
  const m = ctx.match(re);
  if (!m) return esc(ctx);
  return `${esc(ctx.slice(0, m.index))}<span class="blank">${"_".repeat(Math.min(14, term.length))}</span>${esc(ctx.slice(m.index + m[0].length))}`;
}

function review(terms) {
  const term = terms[0];
  if (!term) { toast("¡Repaso terminado!"); return vocabPage(); }
  const v = vocab().find((x) => x.term === term);
  const card = $("#card");
  card.innerHTML = `<section class="card stack flash" style="max-width:680px"><div class="small muted">Quedan ${terms.length} · escribe la palabra o expresión</div>
    ${v.en ? `<h3 style="margin:0">${esc(v.en)}</h3>` : `<h3 style="margin:0">¿Qué palabra falta?</h3>`}
    ${v.ctx ? `<p class="muted">“${blank(v.ctx, v.term)}”</p>` : ""}
    <div class="small"><a href="#" id="hint">Pista en español</a> <span id="es" class="hidden">🇪🇸 ${esc(v.es || "—")} · empieza por «${esc(v.term[0])}», ${v.term.length} letras</span></div>
    <input class="ex-input" id="guess" autocomplete="off" spellcheck="false" placeholder="Tu respuesta…">
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" id="check">Comprobar</button><button class="btn ghost" id="dunno">No lo sé</button></div>
    <div id="res"></div></section>`;
  card.scrollIntoView({ behavior: "smooth", block: "center" });
  $("#guess").focus();
  $("#hint").onclick = (e) => { e.preventDefault(); $("#es").classList.remove("hidden"); };
  const grade = (ok) => {
    const all = vocab();
    const w = all.find((x) => x.term === term);
    w.box = ok ? Math.min(5, w.box + 1) : 1;
    w.due = Date.now() + DAYS[w.box] * 86400000 - 3600000;
    w.seen = (w.seen || 0) + 1; w.hits = (w.hits || 0) + (ok ? 1 : 0);
    store.set("vocab", all);
  };
  const finish = (ok) => {
    grade(ok);
    $("#check").parentElement.innerHTML = `<button class="btn primary" id="nextc">Siguiente ›</button>`;
    $("#res").innerHTML = `<div class="notice ${ok ? "ok" : ""}">${ok ? "✓ ¡Bien!" : "✗ Era:"} <b>${esc(v.term)}</b>${v.es ? ` · ${esc(v.es)}` : ""}${ok ? ` · vuelve en ${DAYS[Math.min(5, v.box + 1)]} días` : " · la repasas mañana"}</div>`;
    $("#guess").disabled = true;
    $("#nextc").focus();
    $("#nextc").onclick = () => review(terms.slice(1));
  };
  $("#check").onclick = () => { const g = $("#guess").value; if (!g.trim()) return; finish(close(g, v.term)); };
  $("#guess").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); if ($("#check")) $("#check").click(); else $("#nextc")?.click(); } });
  $("#dunno").onclick = () => finish(false);
}

// ---------------------------------------------------------------- guardar cualquier selección del texto

let selBtn = null;
export function enableSelectionSave(root, examId) {
  if (!root) return;
  root.addEventListener("mouseup", () => setTimeout(() => {
    const sel = window.getSelection();
    const txt = sel ? sel.toString().trim() : "";
    selBtn?.remove(); selBtn = null;
    if (!txt || txt.split(/\s+/).length > 5 || txt.length > 60 || !root.contains(sel.anchorNode)) return;
    const r = sel.getRangeAt(0).getBoundingClientRect();
    const ctxNode = sel.anchorNode.parentElement.closest("p");
    selBtn = document.createElement("button");
    selBtn.className = "btn small primary sel-save";
    selBtn.textContent = `+ Guardar «${txt}»`;
    Object.assign(selBtn.style, { position: "absolute", left: `${r.left + window.scrollX}px`, top: `${r.bottom + window.scrollY + 6}px`, zIndex: 400 });
    selBtn.onmousedown = (e) => e.preventDefault();
    const btn = selBtn;
    btn.onclick = async () => {
      btn.textContent = "Buscando…";
      const ctx = ctxNode ? sentenceOf(ctxNode.textContent, ctxNode.textContent.indexOf(txt)) : "";
      let en = "";
      try {
        const ctl = new AbortController(); setTimeout(() => ctl.abort(), 3500);
        const d = await (await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(txt.toLowerCase())}`, { signal: ctl.signal })).json();
        en = d?.[0]?.meanings?.[0]?.definitions?.[0]?.definition || "";
      } catch { /* sin conexión o sin entrada: se guarda sin definición */ }
      addWord({ term: txt, en: en.length > 140 ? en.slice(0, 137) + "…" : en, es: "", ctx, examId });
      toast(`«${txt}» guardada en Mis palabras${en ? "" : " (sin definición: añádela tú en la lista)"}`);
      btn.remove(); if (selBtn === btn) selBtn = null; sel.removeAllRanges();
    };
    document.body.appendChild(selBtn);
  }, 10));
}
export function clearSelectionSave() { selBtn?.remove(); selBtn = null; }
