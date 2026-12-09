// Motor de examen: interfaz tipo Trinity (barra morada, reloj, "Items Attempted", Next solo hacia delante)
// y los cinco módulos: Levelling, Speaking, Listening, Reading, Writing.

import { cheatHTML, speakCheatHTML } from "./cheat.js?v=202612090927";
import { applyGlossary, glossOn, setGlossOn, hideTip, enableSelectionSave, clearSelectionSave } from "./gloss.js?v=202612090927";
import { $, $$, esc, paras, fmtTime, sleep, wordCount, confirmModal, toast, store, onOptionClick } from "./util.js?v=202612090927";
import { play, say, stopAudio, record, countdown, micReady, getVolume, setVolume, beep, micLevel, pauseAll, resumeAll, onAbort } from "./audio.js?v=202612090927";

export const CANDIDATE = () => store.get("candidate", "Ismael Sallami Moreno");

// ---------------------------------------------------------------- reloj

/** Reloj de cuenta atrás. Con global=true se comparte entre módulos (modo examen completo, 105 min). */
export class Clock {
  constructor(seconds, { warnings = [], onWarn = () => {}, onExpire = () => {} } = {}) {
    this.deadline = Date.now() + seconds * 1000;
    this.warnings = new Set(warnings);
    this.onWarn = onWarn;
    this.onExpire = onExpire;
    this.listeners = new Set();
    this.expired = false;
    this.floor = 0;
    this.timer = setInterval(() => this.tick(), 500);
  }
  /** Fija un mínimo de segundos restantes (p. ej. mientras suena un audio en práctica) para no caducar a mitad. */
  setFloor(seconds) {
    this.floor = Math.max(0, Number(seconds) || 0);
    if (this.floor > 0 && !this.expired && !this.stopped && this.paused == null) {
      const minDeadline = Date.now() + this.floor * 1000;
      if (this.deadline < minDeadline) {
        this.deadline = minDeadline;
        this.listeners.forEach((fn) => fn(this.left()));
      }
    }
  }
  left() { return Math.max(0, (this.deadline - Date.now()) / 1000); }
  tick() {
    if (this.floor > 0 && !this.expired && !this.stopped && this.paused == null) {
      const minDeadline = Date.now() + this.floor * 1000;
      if (this.deadline < minDeadline) this.deadline = minDeadline;
    }
    const l = this.left();
    for (const w of this.warnings) if (l <= w * 60) { this.warnings.delete(w); this.onWarn(w); }
    this.listeners.forEach((fn) => fn(l));
    if (l <= 0 && !this.expired && !this.holds) { this.expired = true; this.stop(); this.onExpire(); this.expireFns.forEach((f) => f()); }
  }
  expireFns = new Set();
  holds = 0;
  /** Retiene el cierre del reloj mientras dure la promesa (p. ej. un clip de Listening): al terminar, caduca. */
  hold(p) {
    this.holds++;
    const done = () => { this.holds = Math.max(0, this.holds - 1); };
    Promise.resolve(p).then(done, done);
    return p;
  }
  stop() { this.stopped = true; clearInterval(this.timer); }
  /** Pausa (p. ej. mientras revisas soluciones en modo estudio). */
  pause() { if (this.paused != null || this.expired || this.stopped) return; this.paused = this.left(); clearInterval(this.timer); }
  resume() {
    if (this.paused == null || this.expired || this.stopped) { this.paused = null; return; }
    const left = this.floor > 0 ? Math.max(this.paused, this.floor) : this.paused;
    this.deadline = Date.now() + left * 1000; this.paused = null;
    clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 500);
  }
}

// ---------------------------------------------------------------- chrome

export class TimeUp extends Error { constructor() { super("TIMEUP"); } }
/** El usuario cambió de ruta en mitad de un módulo: el flujo se corta sin avisos. */
export class Aborted extends Error { constructor() { super("ABORTED"); } }

/** Crea la interfaz de examen para un módulo. */
export function chrome(moduleName, { clock, onQuit, practice = true, pausable = practice, restore = null } = {}) {
  const app = $("#app");
  app.innerHTML = `<div class="exam">
    <div class="exam-bar"><span>Test: <b>${esc(moduleName)}</b></span>
      <span style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><label class="vol" title="Volumen">🔊 <input type="range" id="vol" min="0.5" max="2.5" step="0.1" value="${getVolume()}"></label>Candidate: <b>${esc(CANDIDATE())}</b><button class="quit" id="quit">${practice ? "Salir" : "Abandonar"}</button></span></div>
    <div class="exam-sub">
      <span class="clock" id="clock" title="${practice ? "Tiempo del módulo" : "Total Test Time Remaining"}">⏱ <span>--:--</span></span>
      <span class="attempted" id="attempted"></span>${pausable ? `<button class="btn small ghost" id="pause" title="Pausa el reloj, el audio y la grabación (no existe en el examen real)">⏸ Pausa</button>` : ""}
      <div class="progress"><i id="prog" style="width:0"></i></div>
    </div>
    <main class="exam-body" id="body"></main>
    <div class="exam-foot"><span class="small muted" id="foot-note"></span><button class="next-btn" id="next">Next ›</button></div>
  </div>`;
  $("#vol").addEventListener("input", (e) => setVolume(Number(e.target.value)));
  const body = $("#body"), next = $("#next"), clockEl = $("#clock"), prog = $("#prog"), att = $("#attempted");
  const rejecters = new Set();
  let aborted = false;
  onAbort(() => { aborted = true; rejecters.forEach((f) => f(new Aborted())); rejecters.clear(); });
  if (clock) {
    const fn = (l) => { clockEl.querySelector("span").textContent = fmtTime(l, true); clockEl.classList.toggle("low", l < 300); };
    clock.listeners.add(fn);
    fn(clock.left());
    clock.expireFns.add(() => { $("#modal-root").innerHTML = ""; [...rejecters].forEach((f) => f(new TimeUp())); rejecters.clear(); });
  }
  $("#pause")?.addEventListener("click", () => {
    clock?.pause(); pauseAll();
    const root = $("#modal-root");
    root.innerHTML = `<div class="modal-back"><div class="modal" role="dialog" aria-modal="true"><h3>⏸ En pausa</h3>
      <p class="muted">El reloj, el audio y la grabación están parados. En el examen real no hay pausa.</p>
      <div class="row"><button class="next-btn" id="resume">▶ Reanudar</button></div></div></div>`;
    $("#resume").focus();
    $("#resume").onclick = () => { root.innerHTML = ""; resumeAll(); clock?.resume(); };
  });
  $("#quit").onclick = async () => {
    if (await confirmModal({ title: "¿Salir del examen?", body: practice ? "Se perderá lo que no hayas entregado." : "Se guarda todo hasta el último módulo terminado; podrás continuar desde la portada.", ok: "Salir", cancel: "Seguir" })) {
      stopAudio(); clock?.stop(); onQuit ? onQuit() : (location.hash = "#/");
    }
  };
  const ui = {
    body,
    practice,
    setClockFloor(sec) { clock?.setFloor?.(sec); },
    page(html) { body.innerHTML = html; body.classList.remove("with-drawer"); window.scrollTo(0, 0); return body; },
    progress(done, total) { prog.style.width = `${total ? (done / total) * 100 : 0}%`; att.textContent = `${done} of ${total} · Items Attempted`; },
    note(t) { $("#foot-note").textContent = t || ""; },
    showNext(show = true, label = "Next ›") { next.style.visibility = show ? "visible" : "hidden"; next.textContent = label; },
    /** Espera a Next (con diálogo opcional). Rechaza con TimeUp si se acaba el tiempo. */
    expired() { return !!clock?.expired; },
    aborted() { return aborted; },
    /** Retiene el reloj mientras dure la promesa (no corta un clip de audio a medias). */
    hold(p) { return clock ? clock.hold(p) : p; },
    /** Respuestas en curso del módulo (el modo examen las guarda); devuelve el mismo objeto. */
    tracked: null,
    restored: restore,
    track(obj) { ui.tracked = obj; return obj; },
    sleep(ms) { return ui.guard(sleep(ms)); },
    /** Espera a la promesa, pero en práctica el botón Next la salta (onSkip corta lo que esté en marcha). */
    skippable(p, { label = "Skip ›", onSkip } = {}) {
      if (!ui.practice) return ui.guard(p);
      if (aborted) return Promise.reject(new Aborted());
      if (clock?.expired) return Promise.reject(new TimeUp());
      ui.showNext(true, label); next.disabled = false;
      return new Promise((resolve, reject) => {
        const rej = (e) => { cleanup(); reject(e); };
        const cleanup = () => { rejecters.delete(rej); next.onclick = null; ui.showNext(false); };
        rejecters.add(rej);
        next.onclick = () => { cleanup(); onSkip?.(); stopAudio(); resolve(); };
        p.then(() => { cleanup(); resolve(); }, (e) => { cleanup(); reject(e); });
      });
    },
    waitNext({ label = "Next ›", confirm = true, enabled = true, enableWhen, unanswered, finish = false } = {}) {
      ui.showNext(true, label);
      next.disabled = !enabled;
      if (enableWhen) enableWhen.then(() => (next.disabled = false));
      return new Promise((resolve, reject) => {
        if (aborted) return reject(new Aborted());
        if (clock?.expired) return reject(new TimeUp());
        rejecters.add(reject);
        next.onclick = async () => {
          if (confirm) {
            const left = unanswered ? unanswered() : 0;
            const opts = finish
              ? { title: "Confirm Finish", body: "If you select Finish, your answers will be submitted and you will not be able to return to the test.", ok: "Finish", cancel: "Cancel" }
              : left ? { body: `You have not attempted ${left === 1 ? "one question" : `${left} questions`}. Are you sure you want to continue?` } : {};
            if (!(await confirmModal(opts))) return;
          }
          next.onclick = null; rejecters.delete(reject); resolve();
        };
      });
    },
    /** Envuelve una promesa para que se corte si se acaba el tiempo. */
    guard(p) {
      return new Promise((resolve, reject) => {
        if (aborted) return reject(new Aborted());
        if (clock?.expired) return reject(new TimeUp());
        const rej = (e) => reject(e);
        rejecters.add(rej);
        p.then((v) => { rejecters.delete(rej); aborted ? reject(new Aborted()) : resolve(v); }, (e) => { rejecters.delete(rej); reject(e); });
      });
    },
  };
  return ui;
}

// ---------------------------------------------------------------- opción múltiple

function mcHTML(q, n, name) {
  return `<div class="q" data-q="${name}"><div class="q-title"><span class="n">${n}.</span>${esc(q.q ?? q.prompt)}</div>
    ${q.options.map((o, i) => `<div class="opt" role="radio" tabindex="0" data-i="${i}"><span class="radio"></span><span>${esc(o)}</span></div>`).join("")}</div>`;
}

/** Activa clic = elegir, clic derecho = tachar. Devuelve estado {answers}. */
function bindMC(root, answers, onChange = () => {}) {
  $$(".q", root).forEach((qEl) => {
    const key = qEl.dataset.q;
    $$(".opt", qEl).forEach((o) => {
      onOptionClick(o, () => {
        if (o.classList.contains("struck")) o.classList.remove("struck");
        $$(".opt", qEl).forEach((x) => x.classList.remove("sel"));
        o.classList.add("sel");
        answers[key] = Number(o.dataset.i);
        onChange();
      });
      o.addEventListener("contextmenu", (e) => { e.preventDefault(); if (!o.classList.contains("sel")) o.classList.toggle("struck"); });
    });
    if (answers[key] != null) $$(".opt", qEl)[answers[key]]?.classList.add("sel");
  });
}

function intro(ui, title, html, label = "Start ›") {
  ui.page(`<div class="lexis"><div class="avatar">L</div><div><h2>${esc(title)}</h2>${html}</div></div>`);
  return ui.waitNext({ label, confirm: false });
}

// ---------------------------------------------------------------- LEVELLING

export async function runLevelling(exam, ui) {
  const items = exam.levelling;
  await intro(ui, "Levelling test", `<p>${items.length} questions. Choose the word with a similar meaning, or the option that best completes the sentence.</p><p class="small">Suggested time: 10 minutes.</p>`);
  const answers = ui.track(ui.restored ? { ...ui.restored } : {});
  let start = 0;
  while (start < items.length && answers[start] != null) start++; // al retomar tras recargar, sigue por la primera sin responder
  for (let i = start; i < items.length; i++) {
    const it = items[i];
    ui.progress(Object.keys(answers).length, items.length);
    const label = it.type === "synonym" ? "Select the word with a similar meaning" : "Complete the sentence with the correct option";
    ui.page(`<div class="instructions"><b>${label}</b></div><div class="panel" style="max-width:720px">${mcHTML({ q: it.prompt, options: it.options }, i + 1, String(i))}</div>`);
    bindMC(ui.body, answers, () => ui.progress(Object.keys(answers).length, items.length));
    const lastQ = i === items.length - 1;
    try { await ui.waitNext({ confirm: true, finish: lastQ, unanswered: () => (answers[i] == null ? 1 : 0), label: lastQ ? "Finish ›" : "Next ›" }); }
    catch (e) { if (e instanceof TimeUp) break; throw e; }
  }
  const detail = items.map((it, i) => ({ chosen: answers[i], answer: it.answer }));
  return { module: "levelling", correct: detail.filter((d) => d.chosen === d.answer).length, total: items.length, answers };
}

// ---------------------------------------------------------------- READING

export async function runReading(exam, ui, only = null, { onTaskDone, gloss = false } = {}) {
  const tasks = exam.reading.map((t, i) => ({ ...t, i })).filter((t) => only == null || t.i === only);
  const total = tasks.reduce((n, t) => n + t.questions.length, 0);
  await intro(ui, "Reading", `<p>There are ${tasks.length} reading task${tasks.length > 1 ? "s" : ""} and ${total} questions.</p><p class="small">The text opens in a separate panel: click <b>Click here to open the text</b>. All the questions for each text are on one screen: scroll down to see them. Click an option to choose it. You cannot go back to a previous question or task.</p>`);
  const answers = ui.track(ui.restored ? { ...ui.restored } : {});
  let done = 0;
  const upd = () => ui.progress(Object.keys(answers).length, total);
  taskLoop: for (const t of tasks) {
    // Al retomar tras recargar, las tareas ya contestadas del todo no se repiten.
    if (ui.restored && t.questions.every((q, k) => answers[`${t.i}-${k}`] != null)) { done++; continue; }
    const paired = t.type === "paired";
    const textHTML = paired
      ? `<div class="tabs"><button class="tab active" data-t="A">Text A</button><button class="tab" data-t="B">Text B</button><button class="tab" data-t="AB">Both</button></div>
         <div data-text="A" class="reading-text"><div class="r-bar">Reading Text A</div><h3>${esc(t.textA.title)}</h3>${paras(t.textA.text, true)}</div>
         <div data-text="B" class="reading-text hidden"><div class="r-bar">Reading Text B</div><h3>${esc(t.textB.title)}</h3>${paras(t.textB.text, true)}</div>`
      : `<div class="reading-text"><div class="r-bar">Reading Text</div><h3>${esc(t.title)}</h3>${paras(t.text, true)}</div>`;
    let drawerOpen = false, tab = "A";
    {
      // Como el examen oficial: todas las preguntas del texto en una pantalla (con scroll) y el texto en el panel.
      const keys = t.questions.map((_, k) => `${t.i}-${k}`);
      ui.page(`<h2 class="task-head">${paired ? "Reading a paired text" : "Reading a single text"} 📖 <span class="small muted">· ${t.questions.length} questions</span></h2>
        <div class="r-inst"><b>Instructions</b><ul><li>${paired ? "Read the texts and answer the questions." : "Read the text and answer the questions."}</li></ul>
          <button class="btn small" id="open-txt" style="margin-top:8px">📄 Click here to open the text</button></div>
        <div class="panel" style="max-width:720px"><div class="q-help"><b>Questions</b><ul><li>Click on an answer option to choose your answer.</li><li>Click on a different answer option to change your answer.</li><li>Scroll down to see all the questions.</li></ul></div>${t.questions.map((q, k) => mcHTML(q, k + 1, keys[k])).join("")}</div>
        <aside class="sources-drawer" id="r-drawer"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><b>Reading text panel</b><button class="btn small" id="close-txt">Close text</button></div>${textHTML}</aside>`);
      const drawer = $("#r-drawer", ui.body);
      const setOpen = (o) => { drawerOpen = o; drawer.classList.toggle("open", o); ui.body.classList.toggle("with-drawer", o); };
      const setTab = (v) => {
        tab = v;
        $$(".tab", drawer).forEach((x) => x.classList.toggle("active", x.dataset.t === v));
        $$("[data-text]", drawer).forEach((el) => el.classList.toggle("hidden", !v.includes(el.dataset.text)));
      };
      $("#open-txt", ui.body).onclick = () => setOpen(!drawerOpen);
      $("#close-txt", ui.body).onclick = () => setOpen(false);
      $$(".tab", drawer).forEach((b) => b.addEventListener("click", () => setTab(b.dataset.t)));
      if (paired) setTab(tab);
      setOpen(drawerOpen);
      if (gloss) {
        const head = $(".task-head", ui.body);
        head.insertAdjacentHTML("beforeend", ` <label class="gl-toggle" title="Solo en práctica: el examen real no tiene diccionario"><input type="checkbox" ${glossOn() ? "checked" : ""}> Diccionario</label>`);
        $(".gl-toggle input", head).onchange = (ev) => { setGlossOn(ev.target.checked); if (ev.target.checked) applyGlossary(drawer, exam.id, t.i); else $$(".gl", ui.body).forEach((g) => g.replaceWith(g.textContent)); };
        await applyGlossary(drawer, exam.id, t.i);
        enableSelectionSave(drawer, exam.id);
      }
      bindMC(ui.body, answers, upd); upd();
      const lastOfAll = t === tasks[tasks.length - 1];
      try { await ui.waitNext({ unanswered: () => keys.filter((k) => answers[k] == null).length, label: lastOfAll ? "Finish ›" : "Next ›" }); }
      catch (e) { if (e instanceof TimeUp) break taskLoop; throw e; }
      finally { hideTip(); clearSelectionSave(); }
    }
    done++;
    if (onTaskDone && done < tasks.length) await onTaskDone(t, answers, "reading");
  }
  return gradeMC("reading", tasks, answers, exam);
}

/** Huella de las preguntas/opciones: detecta si el examen cambió después de un intento guardado. */
export function fingerprint(tasks) {
  const str = JSON.stringify(tasks.map((t) => t.questions.map((q) => [q.options, q.answer])));
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

function gradeMC(module, tasks, answers) {
  const detail = [];
  let correct = 0, total = 0;
  for (const t of tasks) t.questions.forEach((q, k) => {
    const chosen = answers[`${t.i}-${k}`];
    total++; if (chosen === q.answer) correct++;
    detail.push({ task: t.i, k, chosen });
  });
  return { module, correct, total, answers, taskIdx: tasks.map((t) => t.i), fp: fingerprint(tasks) };
}

// ---------------------------------------------------------------- LISTENING

export const L_INST = {
  conversation: "You will hear a conversation. Answer the questions while you listen. You will hear the conversation twice. You now have 25 seconds to read the questions. The recording will begin after the tone.",
  discussion: "You will hear a discussion. Answer the questions while you listen. You will hear the discussion twice. You now have 30 seconds to read the questions. The recording will begin after the tone.",
  talk: "You will hear a talk. Then you will hear another person summarise the talk. Answer the questions while you listen. You will hear each person only once. You now have 30 seconds to read the questions. The recording will begin after the tone.",
};

const L_NAMES = { conversation: "Listening to a conversation", discussion: "Listening to a discussion", talk: "Listening to a talk", description: "Listening to a description" };

export async function runListening(exam, ui, only = null, { onTaskDone } = {}) {
  const tasks = exam.listening.map((t, i) => ({ ...t, i })).filter((t) => only == null || t.i === only);
  const total = tasks.reduce((n, t) => n + t.questions.length, 0);
  await intro(ui, "Listening", `<p>There ${tasks.length > 1 ? "are" : "is"} ${tasks.length} listening task${tasks.length > 1 ? "s" : ""} and ${total} questions. This part takes no more than <b>20 minutes</b>.</p>
    <p class="small">You will have time to read the questions before each recording. Then all the questions stay on screen: answer <b>while you listen</b>. The recording cannot be paused and <b>you cannot go back to a previous task</b>. <b>Next</b> becomes active when the recording ends or when you have answered all the questions. Use the <b>Notepad</b> if you want. Put your headphones on.</p>`);
  const answers = ui.track(ui.restored ? { ...ui.restored } : {});
  const upd = () => ui.progress(Object.keys(answers).length, total);
  for (const t of tasks) {
    // Al retomar tras recargar, las tareas ya contestadas del todo no se repiten.
    if (ui.restored && t.questions.every((q, k) => answers[`${t.i}-${k}`] != null)) continue;
    const plays = t.plays || (t.type === "talk" ? 1 : 2);
    const inst = (L_INST[t.type] || "").split(/(?<=\.)\s+/);
    const head = `<h2 class="task-head">${esc(L_NAMES[t.type] || "Listening")} 🎧</h2>`;
    const noteHTML = `<button type="button" class="l-note-btn" id="note-btn">📝 Notepad: Click here to take notes</button><textarea class="notepad hidden" id="note" placeholder="Notes"></textarea>`;
    const playerHTML = (txt) => `<div class="l-player"><button type="button" disabled title="Pause (not available)">⏸</button><div class="bar"><i id="ab"></i></div><span class="small" id="st">${txt}</span><span class="l-cd" id="cd"></span></div>`;
    let noteText = "";
    const bindNote = () => {
      const ta = $("#note", ui.body);
      ta.value = noteText;
      if (noteText) ta.classList.remove("hidden");
      ta.oninput = () => { noteText = ta.value; };
      $("#note-btn", ui.body).onclick = () => ta.classList.toggle("hidden");
    };
    // 1) Instrucciones y vista previa de las preguntas (se mantiene como en el examen oficial).
    ui.page(`<div class="l-page">${head}
      <div class="l-inst"><b>Instructions</b><p>${esc(inst.filter((x) => !/seconds to read|after the tone/.test(x)).join(" "))}</p>
        <ul>${inst.filter((x) => /seconds to read|after the tone/.test(x)).map((x) => `<li>${esc(x).replace(/(\d+ seconds)/, "<b>$1</b>")}</li>`).join("")}</ul></div>
      <ul class="l-stems">${t.questions.map((q) => `<li>${esc(q.q)}</li>`).join("")}</ul>
      ${noteHTML}${playerHTML("Read the questions")}</div>`);
    ui.showNext(false);
    bindNote();
    upd();
    // En modo práctica, evita que el reloj caduque mientras suenan instrucciones y cuenta atrás.
    if (ui.practice) ui.setClockFloor?.(30);
    let stopped = false;
    try {
      const st = () => $("#st", ui.body), cd = () => $("#cd", ui.body);
      if (L_INST[t.type]) { st().textContent = "🔊 Listen to the instructions"; await ui.skippable(say(`common/inst-${t.type}`, L_INST[t.type])); }
      st().textContent = "Read the questions";
      const wait = countdown(t.previewSeconds || 25, (l) => { const c = cd(); if (c) c.textContent = Math.ceil(l); });
      await ui.skippable(wait, { onSkip: () => wait.skip(), label: "Start ›" });
      if (cd()) cd().textContent = "";
      await ui.guard(beep());
      // 2) Como el examen oficial: todas las preguntas en una pantalla mientras suena el audio; Next al terminar.
      const keys = t.questions.map((_, k) => `${t.i}-${k}`);
      ui.page(`<div class="l-page">${head}${playerHTML("Listen")}
        <div class="l-questions">${t.questions.map((q, k) => mcHTML(q, k + 1, keys[k])).join("")}</div>${noteHTML}</div>`);
      bindNote();
      bindMC(ui.body, answers, upd); upd();
      const setSt = (x) => { const e = $("#st", ui.body); if (e) e.textContent = x; };
      const setBar = (x) => { const e = $("#ab", ui.body); if (e) e.style.width = `${x * 100}%`; };
      const audioP = (async () => {
        try {
          for (let p = 1; p <= plays && !stopped && !ui.aborted(); p++) {
            setSt(`▶ Playing (${p} of ${plays})`); setBar(0);
            await ui.hold(play(`${exam.id}/listening-${t.i + 1}`, t.script, t.speakers, setBar));
            if (p < plays && !stopped && !ui.aborted()) {
              setSt("Now listen again");
              await sleep(1500);
              if (!stopped && !ui.aborted()) await say("common/listen-again", "Now listen again.");
              if (!stopped && !ui.aborted()) await sleep(800);
            }
          }
          if (!stopped && !ui.aborted()) { setBar(1); setSt("Recording finished. Check your answers, then click Next."); }
        } catch { /* nada: si el flujo se corta, Next ya está rechazado */ }
      })();
      // Next se activa al terminar el audio o en cuanto estén contestadas todas las preguntas de la tarea.
      const allAnswered = new Promise((res) => {
        const chk = () => { if (keys.every((k) => answers[k] != null)) { ui.body.removeEventListener("click", chk); res(); } };
        ui.body.addEventListener("click", chk); ui.body.addEventListener("keyup", chk); chk();
      });
      await ui.waitNext({ label: t === tasks[tasks.length - 1] ? "Finish ›" : "Next ›", enabled: false, enableWhen: Promise.race([audioP, allAnswered]), unanswered: () => keys.filter((k) => answers[k] == null).length });
      stopped = true; stopAudio(); // si pasas antes de que acabe, el audio se corta
      ui.showNext(false);
    } catch (e) {
      stopped = true; stopAudio();
      if (e instanceof TimeUp) break;
      throw e;
    } finally { if (ui.practice) ui.setClockFloor?.(0); }
    if (onTaskDone && t !== tasks[tasks.length - 1]) await onTaskDone(t, answers, "listening");
  }
  return gradeMC("listening", tasks, answers);
}

// ---------------------------------------------------------------- WRITING

function threadHTML(t1) {
  const av = (n) => esc((n || "?").trim()[0] || "?").toUpperCase();
  if (t1.version === "email") {
    const first = t1.thread?.[0];
    return `<div class="platform">✉ ${esc(t1.platform || "Email")}</div>
      ${(t1.thread || []).map((m) => `<div class="email-head"><b>From:</b> ${esc(m.author)}${m.role ? ` (${esc(m.role)})` : ""}</div><div class="prose" style="margin-bottom:12px">${esc(m.text)}</div>`).join("")}
      ${first ? "" : ""}`;
  }
  return `<div class="platform">${t1.version === "chat" ? "💬" : "🗂"} ${esc(t1.platform || (t1.version === "chat" ? "Group chat" : "Discussion board"))}</div>
    <div class="thread">${(t1.thread || []).map((m) => `<div class="msg"><div class="avatar">${av(m.author)}</div><div class="bubble"><div class="who">${esc(m.author)}${m.role ? ` <span class="muted small">· ${esc(m.role)}</span>` : ""}</div>${esc(m.text)}</div></div>`).join("")}</div>`;
}

function editor(ui, { max, target, draftKey }) {
  const ta = $(".editor", ui.body), wc = $(".wc", ui.body);
  // Borrador: se guarda al escribir y se recupera si la página se cierra o se sale sin entregar.
  const saved = draftKey ? store.get(draftKey, "") : "";
  if (saved) { ta.value = saved; toast("Borrador recuperado"); }
  const upd = () => {
    let n = wordCount(ta.value);
    if (n > max) { // límite de entrada como en el examen real (mismo criterio que el contador)
      let v = ta.value;
      while (wordCount(v) > max) {
        const next = v.replace(/\s*\S+\s*$/, "");
        if (next === v) break;
        v = next;
      }
      ta.value = v;
      n = wordCount(v);
    }
    if (draftKey) store.set(draftKey, ta.value);
    wc.querySelector("span").textContent = `Word Count: ${n}`;
    wc.classList.toggle("over", n >= max);
  };
  ta.addEventListener("input", upd);
  upd();
  ta.focus();
  return ta;
}

// Panel lateral de chuleta (solo práctica). Al abrirse, la página se estrecha en vez de quedar tapada.
function sideDrawer(ui, html) {
  ui.body.insertAdjacentHTML("beforeend", `<button class="btn small cheat-btn" id="cheat-open" title="Solo en práctica: en el examen real no hay chuleta">📋 Chuleta</button>
    <aside class="sources-drawer" id="cheat-drawer"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><b>Chuleta · solo práctica</b><button class="btn small" id="cheat-close">Cerrar</button></div>${html}</aside>`);
  const d = $("#cheat-drawer", ui.body);
  const set = (open) => {
    if (open) $$(".sources-drawer.open", ui.body).forEach((x) => x.classList.remove("open"));
    d.classList.toggle("open", open);
    ui.body.classList.toggle("with-drawer", open);
  };
  $("#cheat-open", ui.body).onclick = () => set(!d.classList.contains("open"));
  $("#cheat-close", ui.body).onclick = () => set(false);
}
const speakDrawer = (ui, which) => sideDrawer(ui, speakCheatHTML(which));
const cheatDrawer = (ui, which) => sideDrawer(ui, cheatHTML(which));

export async function runWriting(exam, ui, only = null, { clockFor, cheat = false } = {}) {
  const w = exam.writing;
  const out = { module: "writing" };
  const doT1 = only == null || only === "t1", doT2 = only == null || only === "t2";
  await intro(ui, "Writing", `<p>There ${doT1 && doT2 ? "are two tasks" : "is one task"}.${doT1 && doT2 ? " Spend about <b>5 minutes</b> on Task 1 and about <b>35 minutes</b> on Task 2." : ""}</p><p class="small">The word counter stops you at the maximum.</p>`);
  const total = (doT1 ? 1 : 0) + (doT2 ? 1 : 0);
  let n = 0;
  if (doT1) {
    clockFor?.("t1");
    ui.progress(n, total);
    const t1 = w.t1;
    ui.page(`<h2 class="task-head">Task 1 · Written online communication</h2>
      <div class="split"><div class="panel sticky"><div class="instructions" style="border:0;padding:0">${esc(t1.instructions)}
        ${t1.bullets?.length ? `<ul>${t1.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}
        <p class="small muted" style="margin-top:8px">Write about <b>70 words</b> (maximum 90). About 5 minutes.</p></div><hr style="border:0;border-top:1px solid var(--line);margin:14px 0">${threadHTML(t1)}</div>
      <div class="panel"><textarea class="editor" spellcheck="false" placeholder="Type your reply here…" style="min-height:240px"></textarea><div class="wc"><span></span><span class="muted">max 90</span></div></div></div>`);
    if (cheat) cheatDrawer(ui, "t1");
    const ta = editor(ui, { max: 90, draftKey: `draft:${exam.id}:t1` });
    try { await ui.waitNext({ label: doT2 ? "Next ›" : "Submit ›" }); } catch (e) { if (!(e instanceof TimeUp)) throw e; }
    out.t1 = { text: ta.value.trim(), words: wordCount(ta.value) };
    store.set(`draft:${exam.id}:t1`, "");
    n++;
  }
  if (doT2 && !ui.expired()) {
    clockFor?.("t2");
    ui.progress(n, total);
    const t2 = w.t2;
    ui.page(`<h2 class="task-head">Task 2 · Writing from sources · ${esc(t2.genre)}</h2>
      <div class="instructions"><b>${esc(t2.title)}</b><div style="margin-top:6px">${paras(t2.instructions)}</div>
        <p class="small" style="margin-top:6px">The texts are in the <b>Source material panel</b>. <b>You MUST use ideas from the texts AND your own ideas. You MUST NOT copy from the texts.</b> Write about <b>250 words</b> (maximum 300). About 35 minutes.</p>
        <button class="btn small" id="open-src" style="margin-top:8px">📄 Click here to open the text</button></div>
      <div class="panel"><textarea class="editor" spellcheck="false" placeholder="Type your ${esc(t2.genre)} here…" style="min-height:420px"></textarea><div class="wc"><span></span><span class="muted">max 300</span></div></div>
      <aside class="sources-drawer" id="drawer"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><b>Source material panel</b><button class="btn small" id="close-src">Close Source Material</button></div>
        <div class="tabs">${t2.sources.map((s, i) => `<button class="tab ${i ? "" : "active"}" data-s="${i}">Text ${esc(s.label)}</button>`).join("")}</div>
        ${t2.sources.map((s, i) => `<div class="reading-text ${i ? "hidden" : ""}" data-src="${i}"><div class="genre">${esc(s.type || "")}</div><h3>${esc(s.title)}</h3>${paras(s.text)}</div>`).join("")}
      </aside>`);
    const drawer = $("#drawer", ui.body);
    $("#open-src", ui.body).onclick = () => { $("#cheat-drawer", ui.body)?.classList.remove("open"); drawer.classList.add("open"); ui.body.classList.add("with-drawer"); };
    $("#close-src", ui.body).onclick = () => { drawer.classList.remove("open"); ui.body.classList.remove("with-drawer"); };
    $$(".tab", drawer).forEach((b) => b.addEventListener("click", () => {
      $$(".tab", drawer).forEach((x) => x.classList.toggle("active", x === b));
      $$("[data-src]", drawer).forEach((el) => el.classList.toggle("hidden", el.dataset.src !== b.dataset.s));
    }));
    if (cheat) cheatDrawer(ui, /report/i.test(t2.genre) ? "report" : "essay");
    const ta = editor(ui, { max: 300, draftKey: `draft:${exam.id}:t2` });
    try { await ui.waitNext({ label: "Submit ›" }); } catch (e) { if (!(e instanceof TimeUp)) throw e; }
    out.t2 = { text: ta.value.trim(), words: wordCount(ta.value) };
    store.set(`draft:${exam.id}:t2`, "");
  }
  ui.progress(total, total);
  return out;
}

export function writingContext(exam, which) {
  const w = exam.writing;
  if (which === "t1") return { task: "Written online communication", version: w.t1.version, platform: w.t1.platform, instructions: w.t1.instructions, bullets: w.t1.bullets, thread: w.t1.thread, wordTarget: "about 70 words, maximum 90", time: "about 5 minutes" };
  return { task: "Writing from sources", genre: w.t2.genre, title: w.t2.title, instructions: w.t2.instructions, sources: w.t2.sources, wordTarget: "about 250 words, maximum 300", time: "about 35 minutes" };
}

// ---------------------------------------------------------------- SPEAKING

/** Frases fijas narradas en Speaking. Deben coincidir con COMMON de server/gen_audio.py (clips common/<clave>). */
export const SPEAK_TEXT = {
  "intro-t1": "Task 1. You will hear three questions. The third question follows up the second one. You have 30 seconds to answer each question.",
  "intro-t2": "Task 2. Now you will give your prepared talk on your topic. You have 2 minutes. Then you will answer one follow-up question. You have 30 seconds.",
  "intro-t3": "Task 3. You will see a situation on the screen. You have 15 seconds to think about it. Then you will hear your partner, and you have 1 minute to respond. After that you will hear some new information, and you have 30 seconds to respond.",
  "intro-t4": "Task 4. You will hear a talk or a conversation. You can take notes. Then you will have 30 seconds to think, and 1 minute to tell your friend what you heard. Finally, you will answer a follow-up question for 1 minute.",
  "t3-think": "Your 15 seconds starts now.",
  "t4-think": "Now you have 30 seconds to think. Remember to use the questions for your summary.",
  "t4-summary": "Now you have one minute to tell your friend what the speaker said, and to answer the questions.",
};
const narrate = (ui, key) => ui.guard(say(`common/${key}`, SPEAK_TEXT[key]));

/** Graba tras la pregunta: espera 1 s, enseña el grabador y SOLO entonces graba. Reintento solo en práctica. */
async function recordStep(ui, { label, seconds, practice }) {
  const box = $("#rec", ui.body);
  for (;;) {
    box.innerHTML = `<span class="status">Get ready…</span>`;
    await ui.sleep(1000);
    box.innerHTML = `<span class="rec-dot"></span><span class="status">Record your response now</span><span class="big-count" id="rc">${fmtTime(seconds)}</span><span class="warn10 hidden" id="w10">10 seconds left</span><div class="bar rec"><i id="rb"></i></div><span class="capture" title="Audio Capture"><span class="small muted">Audio Capture</span><span class="lvl"><i id="lvl"></i></span></span>${practice ? `<button class="btn small ghost" id="stop-rec">Terminar respuesta</button>` : ""}`;
    const rc = $("#rc", box), rb = $("#rb", box), w10 = $("#w10", box);
    const p = record(seconds, (l) => {
      rc.textContent = fmtTime(l); rb.style.width = `${(1 - l / seconds) * 100}%`;
      w10.classList.toggle("hidden", !(seconds > 10 && l <= 10 && l > 0));
    });
    const stop = $("#stop-rec", box);
    if (stop) stop.onclick = () => p.stop();
    const stopLvl = micLevel((v) => { const l = $("#lvl", box); if (l) l.style.width = `${Math.round(v * 100)}%`; });
    let res;
    try { res = await ui.guard(p); }
    catch (e) { p.stop(); stopLvl(); throw e; }
    stopLvl();
    const ok = res.blob && !res.error && res.blob.size > 0;
    if (ok) {
      ui.recorded?.();
      box.innerHTML = `<span class="status">✓ Response recorded</span>`;
      return { label, ...res };
    }
    if (!practice) { // examen real: no hay segunda oportunidad, pero tampoco se finge que grabó
      ui.recorded?.();
      box.innerHTML = `<span class="status" style="color:var(--bad)">⚠ No audio was captured (microphone problem).</span>`;
      await ui.sleep(1500);
      return { label, ...res };
    }
    box.innerHTML = `<span class="status" style="color:var(--bad)">⚠ The microphone did not record anything. Check that it is allowed and not muted.</span><button class="btn small" id="rec-retry">Retry</button><button class="btn small ghost" id="rec-skip">Continue without this answer</button>`;
    const again = await ui.guard(new Promise((r) => { $("#rec-retry", box).onclick = () => r(true); $("#rec-skip", box).onclick = () => r(false); }));
    if (!again) { ui.recorded?.(); return { label, ...res }; }
  }
}

async function prep(ui, seconds, text = "Prepare your answer") {
  const box = $("#rec", ui.body);
  box.innerHTML = `<span class="status">${esc(text)}</span><span class="big-count" id="pc">${seconds}</span><div class="bar"><i id="pb"></i></div>${ui.practice ? `<button class="btn small ghost" id="skip-prep">Empezar ya</button>` : ""}`;
  const c = countdown(seconds, (l) => { const pc = $("#pc", box), pb = $("#pb", box); if (pc) pc.textContent = Math.ceil(l); if (pb) pb.style.width = `${(1 - l / seconds) * 100}%`; });
  const sk = $("#skip-prep", box);
  if (sk) sk.onclick = () => c.skip();
  await ui.guard(c);
}

async function speak(ui, key, text, voice = "female", who = "L") {
  const av = $(".avatar", ui.body);
  av?.classList.add("speaking");
  const box = $("#rec", ui.body);
  if (box) box.innerHTML = `<span class="status">🔊 Listen…</span><div class="bar"><i id="sb"></i></div>`;
  try { await ui.guard(say(key, text, voice, (x) => { const b = $("#sb", ui.body); if (b) b.style.width = `${x * 100}%`; })); }
  finally { av?.classList.remove("speaking"); }
}

export async function runSpeaking(exam, ui, only = null, { practice = true } = {}) {
  const s = exam.speaking;
  const id = exam.id;
  const out = { module: "speaking" };
  const tasks = ["t1", "t2", "t3", "t4"].filter((t) => only == null || only === t);
  if (!(await micReady())) {
    ui.page(`<div class="notice">No hay acceso al micrófono. Permite el micrófono en el navegador y vuelve a entrar.</div>`);
    await ui.waitNext({ confirm: false, label: "Continuar sin grabar ›" });
  }
  await intro(ui, "Speaking", `<p>There ${tasks.length > 1 ? `are ${tasks.length} tasks` : "is one task"}. Recording starts <b>automatically</b> — there is no button to start or repeat.</p>
    <p class="small">Your answers are transcribed locally (Whisper) and marked with the official rating scale.</p>`);
  // Comprobación del micrófono, como la pantalla oficial antes de las tareas.
  ui.page(`<div class="lexis"><div class="avatar">L</div><div><h2>Microphone check</h2><p>Say a few words, for example your name and where you live. The bar should move while you speak.</p>
    <div class="capture big"><span class="small muted">Audio Capture</span><span class="lvl"><i id="lvl"></i></span></div></div></div>`);
  const stopChk = micLevel((v) => { const l = $("#lvl", ui.body); if (l) l.style.width = `${Math.round(v * 100)}%`; });
  try { await ui.waitNext({ confirm: false, label: "Next ›" }); } finally { stopChk(); }
  /** Intro de la tarea: narrada y con avance automático al acabar (en práctica se puede saltar). */
  const taskIntro = async (title, items, key) => {
    ui.page(`<div class="lexis"><div class="avatar speaking">L</div><div><h2>${esc(title)}</h2><ul>${items.map((x) => `<li>${x}</li>`).join("")}</ul></div></div>`);
    ui.showNext(false);
    await ui.skippable(say(`common/${key}`, SPEAK_TEXT[key]), { label: "Skip intro ›" });
    await ui.sleep(400);
  };
  const REC = { t1: 3, t2: 2, t3: 2, t4: 2 };
  const total = tasks.reduce((k, t) => k + REC[t], 0);
  let n = 0;
  ui.recorded = () => { n++; ui.progress(n, total); };
  try {
    if (tasks.includes("t1")) {
      await taskIntro("Task 1 · Responding to questions", ["You will hear three questions.", "The third question follows up the second one.", "You have <b>30 seconds</b> to answer each one."], "intro-t1");
      ui.progress(n, total); ui.showNext(false);
      out.t1 = { questions: s.t1.questions, leads: s.t1.leads, recs: [] };
      ui.page(`<div class="lexis"><div class="avatar">L</div><div><h2>Task 1 · Responding to questions</h2><p>You will hear three questions; the third follows up the second. You have <b>30 seconds</b> to answer each one.</p></div></div><div class="audio-box" id="rec"></div><div id="qtext" class="instructions"></div>`);
      if (practice) speakDrawer(ui, "t1");
      for (let i = 0; i < s.t1.questions.length; i++) {
        const q = s.t1.questions[i];
        const lead = s.t1.leads?.[i];
        $("#qtext", ui.body).innerHTML = `${lead ? `<span class="muted">${esc(lead)}</span><br>` : ""}<b>Question ${i + 1}:</b> ${esc(q)}`;
        if (lead) await speak(ui, `${id}/s1-l${i + 1}`, lead);
        await speak(ui, `${id}/s1-q${i + 1}`, q);
        out.t1.recs.push(await recordStep(ui, { label: `Q${i + 1}: ${q}`, seconds: 30, practice }));
        await ui.sleep(600);
      }
    }
    if (tasks.includes("t2")) {
      await taskIntro("Task 2 · Delivering a prepared talk", ["Give your talk on the topic you have prepared: <b>2 minutes</b>.", "You can use your topic notes.", "Then answer one follow-up question: <b>30 seconds</b>."], "intro-t2");
      ui.progress(n, total);
      const topic = store.get("topic", "");
      const notes = store.get("topicNotes", "");
      ui.page(`<div class="lexis"><div class="avatar">L</div><div><h2>Task 2 · Delivering a prepared talk</h2>
        <p>Talk about the topic you prepared for <b>2 minutes</b>. Then answer one follow-up question (<b>30 seconds</b>).</p></div></div>
        <div class="split"><div class="panel"><label class="small muted">Your topic title</label><input class="ex-input" id="topic" value="${esc(topic)}" placeholder="e.g. The impact of AI on university education">
        <label class="small muted" style="display:block;margin-top:10px">Your topic notes (allowed in the exam)</label><textarea class="notepad" id="notes">${esc(notes)}</textarea></div>
        <div class="panel"><div class="audio-box" id="rec"><span class="status">Press Start when you are ready.</span></div></div></div>`);
      if (practice) speakDrawer(ui, "t2");
      await ui.waitNext({ confirm: false, label: "Start talk ›" });
      const tp = $("#topic", ui.body).value.trim(), nt = $("#notes", ui.body).value;
      store.set("topic", tp); store.set("topicNotes", nt);
      ui.showNext(false);
      $("#topic", ui.body).disabled = true;
      out.t2 = { topic: tp, recs: [] };
      out.t2.recs.push(await recordStep(ui, { label: `Talk: ${tp}`, seconds: 120, practice }));
      const fi = Math.floor(Math.random() * s.t2.followups.length);
      const fq = s.t2.followups[fi];
      out.t2.followup = fq;
      $(".lexis p", ui.body).innerHTML = `<b>Follow-up:</b> ${esc(fq)}`;
      await speak(ui, `${id}/s2-f${fi + 1}`, fq);
      out.t2.recs.push(await recordStep(ui, { label: `Follow-up: ${fq}`, seconds: 30, practice }));
    }
    if (tasks.includes("t3")) {
      await taskIntro("Task 3 · Interacting", ["Read the situation on the screen: you have <b>15 seconds</b> to think.", "Then listen to your partner and respond for <b>1 minute</b>.", "Then you will hear some new information: respond in <b>30 seconds</b>."], "intro-t3");
      ui.progress(n, total); ui.showNext(false);
      const t3 = s.t3;
      // La situación y los puntos se ven ANTES de que hable el compañero.
      ui.page(`<div class="lexis"><div class="avatar teacher">${esc((t3.partner || "P").replace(/^(your|a|the)\s+/i, "")[0].toUpperCase())}</div><div><h2>Task 3 · Interacting</h2>
        <p>${esc(t3.situation)}</p>
        ${t3.bullets?.length ? `<ul class="t4-bullets">${t3.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}
        <p class="small">You have <b>15 seconds</b> to think and <b>1 minute</b> to respond. Then you will hear new information and respond for <b>30 seconds</b>.</p></div></div>
        <div class="audio-box" id="rec"></div><div class="instructions" id="t3info"><span class="muted">Read the situation.</span></div>`);
      if (practice) speakDrawer(ui, "t3");
      await narrate(ui, "t3-think");
      await prep(ui, 15, "Think about your answer");
      $("#t3info", ui.body).innerHTML = `<span class="muted">🔊 ${esc(t3.partner || "Your partner")} is speaking… listen, then respond.</span>`;
      await speak(ui, `${id}/s3-partner`, t3.partnerLine, "male", "P"); // el compañero habla sin texto en pantalla
      $("#t3info", ui.body).innerHTML = `<span class="muted">Respond to ${esc(t3.partner || "your partner")}.</span>`;
      out.t3 = { recs: [] };
      out.t3.recs.push(await recordStep(ui, { label: "Response (1 min)", seconds: 60, practice }));
      // El texto de la nueva tarea sale a la vez que el audio (nunca después).
      $("#t3info", ui.body).innerHTML = `<b>${esc(t3.newTask || "Respond to the new information.")}</b>`;
      await speak(ui, `${id}/s3-new`, t3.newInfo, "male", "P");
      out.t3.recs.push(await recordStep(ui, { label: "Reaction to new information (30 s)", seconds: 30, practice }));
    }
    if (tasks.includes("t4")) {
      await taskIntro("Task 4 · Summarising a talk or conversation", ["Read the questions and listen. Take notes in the Notepad.", "You have <b>30 seconds</b> to think, then <b>1 minute</b> to tell your friend what you heard.", "Then answer a follow-up question: <b>1 minute</b>."], "intro-t4");
      ui.progress(n, total); ui.showNext(false);
      const t4 = s.t4;
      ui.page(`<div class="lexis"><div class="avatar">L</div><div><h2>Task 4 · Summarising a talk or conversation</h2>
        <p><b>Talk to your friend:</b></p>
        ${t4.bullets?.length ? `<ul class="t4-bullets">${t4.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>` : `<div>${paras(t4.instructions)}</div>`}</div></div>
        <div class="split"><div class="panel"><div class="audio-box" id="rec"></div></div>
        <div class="panel"><button type="button" class="l-note-btn" id="note-btn">📝 Notepad: Click here to take notes</button><textarea class="notepad hidden" id="t4-note" placeholder="Notes"></textarea></div></div>`);
      $("#note-btn", ui.body).onclick = () => $("#t4-note", ui.body).classList.toggle("hidden");
      if (practice) speakDrawer(ui, "t4");
      if (t4.lead) await speak(ui, `${id}/s4-lead`, t4.lead);
      const box = $("#rec", ui.body);
      box.innerHTML = `<span class="status">🔊 Listen…</span><div class="bar"><i id="t4b"></i></div>`;
      await ui.guard(play(`${id}/s4`, t4.script, t4.speakers, (x) => { const b = $("#t4b", ui.body); if (b) b.style.width = `${x * 100}%`; }));
      box.innerHTML = `<span class="status">Now you have 30 seconds to think…</span>`;
      await narrate(ui, "t4-think");
      await prep(ui, 30, "Plan your summary");
      out.t4 = { recs: [] };
      await narrate(ui, "t4-summary");
      out.t4.recs.push(await recordStep(ui, { label: "Summary + opinion (1 min)", seconds: 60, practice }));
      await speak(ui, `${id}/s4-f`, t4.followup); // el follow-up solo se oye, sin texto
      out.t4.recs.push(await recordStep(ui, { label: `Follow-up: ${t4.followup}`, seconds: 60, practice }));
    }
  } catch (e) { stopAudio(); if (!(e instanceof TimeUp)) throw e; }
  ui.progress(total, total);
  return out;
}

export function speakingContext(exam, which, out) {
  const s = exam.speaking;
  const base = { note: "Response is a speech-to-text transcript of timed recordings." };
  if (which === "t1") return { ...base, task: "Responding to questions", timing: "three questions; the third follows up the second; 30 seconds each", questions: s.t1.questions, ...(s.t1.leads ? { examinerLeads: s.t1.leads } : {}) };
  if (which === "t2") return { ...base, task: "Delivering a prepared talk", timing: "2-minute talk on a topic chosen and prepared by the candidate + 1 follow-up question, 30 seconds", topic: out?.topic, followup: out?.followup };
  if (which === "t3") return { ...base, task: "Interacting", timing: "situation on screen, 15 s to think, then the partner speaks; 1 minute response; then new information and 30 seconds response", partner: s.t3.partner, situation: s.t3.situation, ...(s.t3.bullets ? { taskPoints: s.t3.bullets } : {}), partnerLine: s.t3.partnerLine, newInfo: s.t3.newInfo, newTask: s.t3.newTask };
  return { ...base, task: "Summarising a talk or conversation", timing: "listen with notes, 30 s to plan, 1 minute summary + opinion, 1 minute follow-up", instructions: s.t4.instructions, ...(s.t4.lead ? { narratorLead: s.t4.lead } : {}), ...(s.t4.bullets ? { guideQuestions: s.t4.bullets } : {}), conversationScript: s.t4.script, followup: s.t4.followup };
}
