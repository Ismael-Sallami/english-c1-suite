/**
 * Verificación de los exámenes de formato Cambridge (site/cambridge/data): número de preguntas y puntos por prueba,
 * huecos y respuestas válidas, reparto de las opciones correctas, longitud de los modelos y audios publicados.
 *
 * @author Ismael Sallami Moreno
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";

const DIR = new URL("../site/cambridge/", import.meta.url);
const EXPECT = {
  B1: { reading: [5, 5, 5, 5, 6, 6], listening: [7, 6, 6, 6], marks: { reading: 32, listening: 25 } },
  B2: { reading: [8, 8, 8, 6, 6, 6, 10], listening: [8, 10, 5, 7], marks: { reading: 42, uoe: 28, listening: 30 } },
};
const errors = [];
const words = (s) => s.trim().split(/\s+/).length;

for (const file of readdirSync(new URL("data/", DIR)).filter((f) => /^b\d-\d+\.json$/.test(f))) {
  const exam = JSON.parse(readFileSync(new URL(`data/${file}`, DIR), "utf8"));
  const exp = EXPECT[exam.level];
  const err = (m) => errors.push(`${file}: ${m}`);
  const marks = {};
  const pos = [0, 0, 0, 0];
  let longest = 0, mc = 0;
  for (const paper of ["reading", "listening"]) {
    const counts = exam[paper].parts.map((p) => p.questions.length);
    if (String(counts) !== String(exp[paper])) err(`${paper}: preguntas ${counts}, se esperaban ${exp[paper]}`);
    exam[paper].parts.forEach((p, pi) => {
      const at = `${paper} ${p.title}`;
      const sec = p.section || paper;
      marks[sec] = (marks[sec] || 0) + p.questions.length * p.marks;
      const gaps = [...(p.text || "").matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1]));
      if (["gapsent", "cloze", "open", "wordform"].includes(p.kind) && String(gaps) !== String(p.questions.map((_, i) => i + 1))) err(`${at}: huecos ${gaps}`);
      const ids = (p.bank || []).map((b) => b[0]);
      p.questions.forEach((q, i) => {
        const n = `${at} · ${i + 1}`;
        if (!q.why) err(`${n}: falta la explicación`);
        if (q.options) {
          if (new Set(q.options).size !== q.options.length || !q.options[q.answer]) err(`${n}: opciones no válidas`);
          pos[q.answer]++; mc++;
          const L = q.options.map((o) => o.length);
          if (L[q.answer] === Math.max(...L) && L.filter((x) => x === L[q.answer]).length === 1) longest++;
        } else if (p.bank) { if (!ids.includes(q.answer)) err(`${n}: la letra ${q.answer} no existe`); }
        else if (!Array.isArray(q.answer) || !q.answer.length) err(`${n}: falta la respuesta`);
        if (p.kind === "kwt") {
          const a = q.answer[0].toLowerCase();
          if (!a.split(/\s+/).includes(q.key.toLowerCase())) err(`${n}: la respuesta no usa ${q.key}`);
          if (words(a) < 2 || words(a) > 5) err(`${n}: la respuesta tiene ${words(a)} palabras`);
          if (!q.halves.every((h) => h.some((x) => a.includes(x)))) err(`${n}: las mitades no cubren la respuesta`);
        }
        if (paper === "listening" && p.perAudio && !existsSync(new URL(`audio/${exam.id}/p${pi + 1}-${i + 1}.mp3`, DIR))) err(`${n}: falta el audio`);
      });
      if (paper === "listening" && p.audio && !existsSync(new URL(`audio/${exam.id}/p${pi + 1}.mp3`, DIR))) err(`${at}: falta el audio`);
      if (p.kind === "gapsent" && new Set(p.questions.map((q) => q.answer)).size !== p.questions.length) err(`${at}: letra repetida`);
    });
  }
  for (const [k, v] of Object.entries(exp.marks)) if (marks[k] !== v) err(`${k}: ${marks[k]} puntos, se esperaban ${v}`);
  if (longest / mc > 0.45) err(`la correcta es la opción más larga en ${longest}/${mc}`);
  for (const part of exam.writing.parts) for (const t of part.tasks) {
    const w = words(t.model);
    if (w < exam.writing.min || w > exam.writing.max) err(`writing ${t.id}: el modelo tiene ${w} palabras`);
  }
  for (const p of exam.speaking.parts) for (const img of [p.image, ...(p.images || [])].filter(Boolean)) if (!existsSync(new URL(`../aptis/images/${img}`, DIR))) err(`speaking: falta ${img}`);
  console.log(`${file}: puntos ${JSON.stringify(marks)} · posiciones ${pos} · correcta más larga ${longest}/${mc}`);
}
if (errors.length) { console.error("Errores:\n" + errors.map((e) => `  - ${e}`).join("\n")); process.exit(1); }
console.log("OK: exámenes de formato Cambridge correctos.");
