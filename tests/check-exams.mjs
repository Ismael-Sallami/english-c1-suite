/**
 * Verifica la calidad de los exámenes del simulador ISE Digital.
 * - Estructura: 15 levelling, listening [4,6,6,6], reading [4,4,5,5], 3 fuentes.
 * - Sesgo de opciones (Reading/Listening): la correcta no puede ser casi siempre la más larga.
 * - Longitud de opciones equilibrada dentro de cada pregunta.
 * - Textos de Reading en rango (single 260–340 palabras, paired 500–750).
 * - Writing T2: fuentes 250–350 palabras en total (booklet oficial).
 *
 * Uso: node tests/check-exams.mjs [exam-1 exam-2 ...]
 *
 * @author Ismael Sallami Moreno
 */

import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../site/ise-digital/data/exams");
const only = process.argv.slice(2);
const files = readdirSync(DIR).filter((f) => /^exam-\d+\.json$/.test(f) && (!only.length || only.includes(f.replace(".json", ""))));
const words = (t) => (String(t).match(/[A-Za-z']+/g) || []).length;

const MAX_LONGEST_SHARE = 0.35; // la correcta es la más larga en ≤ 35 % de preguntas
const MIN_SHORTEST_SHARE = 0.1; // y a veces es la más corta
const MAX_RATIO = 1.4; // opción más larga / más corta (en caracteres) por pregunta
const MAX_RATIO_VIOLATIONS = 0.1;
const MAX_AVG_WORDS = 6.5; // opciones cortas como en el examen oficial (1–8 palabras) // se tolera un 10 % de preguntas por encima

let failed = false;
const fail = (f, msg) => { failed = true; console.error(`✗ ${f}: ${msg}`); };

for (const f of files) {
  const d = JSON.parse(readFileSync(resolve(DIR, f), "utf8"));
  if (d.levelling.length !== 15) fail(f, `levelling ${d.levelling.length} ≠ 15`);
  const lq = d.listening.map((t) => t.questions.length).join(",");
  const rq = d.reading.map((t) => t.questions.length).join(",");
  if (lq !== "4,6,6,6") fail(f, `listening [${lq}]`);
  if (rq !== "4,4,5,5") fail(f, `reading [${rq}]`);
  if (d.writing.t2.sources.length !== 3) fail(f, "writing t2 sin 3 fuentes");
  const srcWords = d.writing.t2.sources.reduce((n, s) => n + words(s.text ?? s.body ?? ""), 0);
  if (srcWords < 250 || srcWords > 350) fail(f, `writing t2: fuentes ${srcWords} palabras (oficial 250–350 en total)`);
  // Las cifras de palabras de los enunciados deben ser las oficiales (T1 ~70/máx 90, T2 ~250/máx 300).
  for (const [k, ok] of [["t1", [70, 90]], ["t2", [250, 300]]]) {
    const nums = (JSON.stringify(d.writing[k].instructions || "").match(/\d+(?=\s*(?:-|–|to)?\s*\d*\s*words)|\d+(?=\))/g) || []).map(Number).filter((x) => x >= 40);
    const bad = nums.filter((x) => !ok.includes(x));
    if (bad.length) fail(f, `writing ${k}: el enunciado pide ${bad.join("/")} palabras (oficial ${ok.join("/")})`);
  }
  if (d.speaking.t1.questions.length !== 3) fail(f, "speaking t1 ≠ 3 preguntas (Q1, Q2 y follow-up de Q2)");

  const qs = [...d.reading, ...d.listening].flatMap((t) => t.questions);
  let longest = 0, shortest = 0, ratioBad = 0, optWords = 0;
  const pos = [0, 0, 0, 0];
  for (const q of qs) {
    if (q.options.length !== 4 || q.answer < 0 || q.answer > 3) fail(f, `pregunta mal formada: ${q.q}`);
    const L = q.options.map((o) => o.length);
    const max = Math.max(...L), min = Math.min(...L);
    if (L[q.answer] === max && L.filter((x) => x === max).length === 1) longest++;
    if (L[q.answer] === min && L.filter((x) => x === min).length === 1) shortest++;
    if (max > 20 && max / min > MAX_RATIO) ratioBad++; // opciones de 1-2 palabras: no aplica
    optWords += q.options.reduce((n, o) => n + words(o), 0);
    pos[q.answer]++;
  }
  const n = qs.length;
  const pct = (x) => `${Math.round((x / n) * 100)}%`;
  if (longest / n > MAX_LONGEST_SHARE) fail(f, `la correcta es la más larga en ${pct(longest)} (máx ${MAX_LONGEST_SHARE * 100}%)`);
  if (shortest / n < MIN_SHORTEST_SHARE) fail(f, `la correcta casi nunca es la más corta (${pct(shortest)})`);
  if (ratioBad / n > MAX_RATIO_VIOLATIONS) fail(f, `${ratioBad} preguntas con opciones muy desiguales (>${MAX_RATIO}×)`);
  const avgW = optWords / (n * 4);
  if (avgW > MAX_AVG_WORDS) fail(f, `opciones demasiado largas: media ${avgW.toFixed(1)} palabras (estilo oficial ≤ ${MAX_AVG_WORDS})`);
  if (Math.max(...pos) / n > 0.4) fail(f, `posición de la correcta desequilibrada [${pos}]`);

  d.reading.forEach((t, i) => {
    const w = t.type === "single" ? words(t.text) : words(t.textA.text) + words(t.textB.text);
    const [lo, hi] = t.type === "single" ? [260, 340] : [500, 750];
    if (w < lo || w > hi) fail(f, `reading[${i}] ${t.type} ${w} palabras (rango ${lo}–${hi})`);
  });

  console.log(`${failed ? "·" : "✓"} ${f}: correcta=más larga ${pct(longest)} · más corta ${pct(shortest)} · desiguales ${ratioBad}/${n} · media ${avgW.toFixed(1)} pal. · posiciones [${pos}]`);
}

if (failed) process.exit(1);
console.log(`OK: ${files.length} exámenes sin sesgo de opciones.`);
