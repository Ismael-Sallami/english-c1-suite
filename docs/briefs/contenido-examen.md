# Encargo: ajustar el contenido de UN examen al examen oficial ISE Digital C1-C2

Editas SOLO `site/ise-digital/data/exams/exam-N.json` (N te lo dan). No toques ningún otro fichero.
Todo en inglés británico, nivel C1, natural. Mantén el tema (`theme`) del examen.
El JSON debe seguir siendo válido y conservar todos los campos que no se piden cambiar.

## Datos oficiales de referencia (examen de ejemplo de Trinity)
- Speaking T1 (3 × 30 s): el examinador habla corto y reacciona. Ejemplos oficiales:
  "First, let me ask you… Do you think that's a good idea?" / "Thank you for the suggestions. Now, let's discuss a new topic." / "What do you think?"
  Estructura: pregunta 1 (tema A), pregunta 2 (tema B), pregunta 3 = follow-up de la 2 (mismo tema, profundiza).
- Speaking T3: pantalla con la situación en 1 frase + 2 viñetas, p. ej. "explain why you missed the meeting" / "suggest something to help your team members". El compañero dice una frase de unas 13 palabras.
  Funciones oficiales: request, suggestion, complaint, apology, advice, negotiation.
- Speaking T4: "Talk to your friend:" + 2 viñetas (una pregunta de resumen y una de consejo). Follow-up oficial hablado: "That has set me thinking. What other steps could be taken to reduce pollution in cities?"
- Writing T1 oficial: profesora "Hello class! Here is the topic we are discussing this week: Nowadays, we see advertising everywhere we look. How does this affect our society? Please write your opinion below." + alumno "I don't think adverts have a strong effect on people at all. We can ignore them if we want to." (unas 45 palabras en total).
- Writing T2 oficial: "Write a formal report for a youth employment office about summer employment for students. In your report, you should: • evaluate the benefits and drawbacks… • make recommendations. You MUST use ideas from the texts AND your own ideas. You MUST NOT copy from the texts."

## Cambios (haz todos)

1. `speaking.t1`
   - `questions`: 3 cadenas. Q1 y Q2 de temas distintos, 10-20 palabras, una sola idea cada una. Q3 = follow-up de Q2 (8-15 palabras).
   - Añade `leads`: 3 cadenas cortas que dice el examinador ANTES de cada pregunta. Ejemplos: "First, let me ask you about…", "Thank you. Now, let's discuss a new topic.", "I see." (la 3.ª muy corta, porque reacciona a tu respuesta).
2. `speaking.t2.followups`: añade al principio de cada una una reacción corta ("Thank you, that was interesting. ", "That's a good point. "…) y deja la pregunta en 20 palabras o menos.
3. `speaking.t3`
   - `situation`: 1-2 frases, 35 palabras o menos.
   - Añade `bullets`: 2 cadenas en imperativo (p. ej. "apologise for…", "suggest a way to…"), usando funciones oficiales distintas de "give your view".
   - `partnerLine`: 20 palabras o menos.
   - `newInfo`: 35 palabras o menos.
   - `newTask`: 15 palabras o menos.
4. `speaking.t4`
   - Añade `lead`: frase de contexto que dice el narrador antes del audio (20-35 palabras, del tipo "Your friend has been listening to a podcast about… They want your help to understand it.").
   - Añade `bullets`: 2 preguntas: [pregunta de resumen sobre lo que dicen los hablantes, pregunta de consejo para tu amigo].
   - `followup`: empieza con una reacción como "That has set me thinking." y luego una pregunta abierta (25 palabras o menos en total).
   - No cambies `script`, `speakers` ni `title`.
5. `levelling` (15 ítems)
   - Añade a cada ítem `"cefr"`: "B1", "B2", "C1" o "C2".
   - Tiene que quedar así: 2 B1, 3 B2, 5 C1, 5 C2. Reemplaza ítems C1-C2 por B1-B2 hasta cumplirlo.
   - Mismo formato que ahora (`type`, `prompt`, `options`, `answer`).
   - Cada ítem debe tener UNA sola respuesta correcta, sin ambigüedad.
   - No uses estas palabras: ephemeral, ubiquitous, mitigate, candid, reluctant, obdurate. Tampoco el stem "I'd rather you ___".
6. Distractores de `reading[*].questions` y `listening[*].questions`
   - Las 4 opciones tienen longitud parecida (diferencia de 4 palabras como máximo). La correcta NO puede ser la más larga en más de 1 de cada 4 preguntas.
   - Los distractores deben ser plausibles: tomar palabras o ideas del texto o audio, pero decir algo que el texto no dice (malinterpretación, parte de verdad, otro hablante).
   - NO cambies `answer`, `q` ni el texto o guion.
   - Si cambias la opción correcta para igualar longitudes, mantén su significado exacto y actualiza `explanation` si la cita.
7. Reading: en cada texto `type: "single"`, la PRIMERA pregunta debe ser de idea principal o propósito ("What is the writer's main point?" / "What is the main purpose of the article?"). Si no lo es, reescribe esa primera pregunta (q, options, answer, explanation) para que lo sea.
8. `writing.t1`
   - Reduce el input a unas 45 palabras en total: si es foro o chat, 2 mensajes de 20-30 palabras; si es email, uno de 50 palabras o menos.
   - Si hay `bullets` u otras partes de la consigna, que sigan siendo coherentes.
9. `writing.t2.instructions`
   - Debe pedir explícitamente un texto "formal" (p. ej. "Write a formal report…" / "Write a formal essay…").
   - Usa la forma "In your report/essay, you should:" seguida de las funciones.
   - Mantén las líneas MUST / MUST NOT.
   - Si dice "below" refiriéndose a los textos, cámbialo por "in the Source material panel".
   - Un único objetivo de palabras: "about 250 words (maximum 300)".
10. Listening: si el guion de la discusión (`listening[1]`) tiene más de 480 palabras, recórtalo a 430-480 SIN eliminar ninguna frase que sirva de respuesta o de `explanation` a una pregunta.

## Comprobación antes de terminar (obligatoria)
```bash
cd /home/ismael-sallami/workspace_ssd/GitHub/english-c1-suite
python3 -c "import json;json.load(open('site/ise-digital/data/exams/exam-N.json'))" && echo JSON_OK
node tests/check-exams.mjs
python3 docs/briefs/check_contenido.py N
```
Las tres deben salir bien (JSON_OK, OK, y CONTENIDO OK). Si no, corrige y repite.

## Informe final (máximo 15 líneas)
Qué cambiaste por sección, cifras del check (cuántas veces la correcta es la más larga), y cualquier duda. Nada más.
