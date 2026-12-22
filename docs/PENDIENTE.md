# Pendiente del simulador ISE Digital (para cuando agy recargue cuota)

Origen: auditoría de 5 agentes Haiku contra el ejemplo oficial C1-C2 (4-dic-2026).
Hecho el 4-dic: código común (todas las mejoras de flujo) y contenido de los exámenes 1, 2 y 3.

Hecho el 23-dic: versión pública. Portada y simulador reorganizados, autoevaluación de Writing y Speaking en la web, fecha de examen
elegida por cada usuario, avisos de proyecto no oficial y contenido sin datos personales (lo vigila `tests/check-site.mjs`).

## Contenido de los exámenes 4 a 8 (mismo brief que 1-3: `docs/briefs/contenido-examen.md`)

Para cada `site/ise-digital/data/exams/exam-N.json` (N = 4..8):

- [ ] Speaking T1: 2 preguntas cortas + la 3.ª como follow-up de la 2.ª, con `leads` del examinador.
- [ ] Speaking T3: situación corta + 2 viñetas (`bullets`), `partnerLine` de 20 palabras o menos, funciones variadas (disculpa, queja, petición, negociación).
- [ ] Speaking T4: `bullets` (pregunta de resumen + pregunta de consejo), `lead` de contexto, `followup` hablado.
- [ ] Levelling: 5 de los 15 ítems en B1-B2 y campo `cefr` en cada ítem; sin repetir ítems de otros exámenes.
- [ ] Reading: una pregunta de idea principal o propósito por texto único; distractores creíbles.
- [ ] Reading y Listening: distractores de longitud parecida a la correcta (la correcta no puede ser la más larga en más del 30 % de los ítems).
- [ ] Writing T1: input de unas 45 palabras (2 mensajes de 20-30 palabras o un email de menos de 50).
- [ ] Writing T2: "formal register" en la consigna; instrucciones que digan "Source material panel", no "below".
- [ ] Listening: discusión de 3,5 min como máximo (recortar guion si pasa).
- [ ] Regenerar audio: `server/gen_audio.py --force --only=listening,speaking exam-N` (voces británicas, pausas cortas).

## Mejoras grandes que no entraron

- [ ] Levelling adaptativo: que el resultado elija la dificultad de los módulos siguientes (ahora solo es informativo).
- [ ] Listening: tipo de tarea "description" (3-4 preguntas, 2 escuchas).
- [ ] Reading: tipo "Reading a visual text" (cartel, menú, folleto; 2-4 ítems).
- [ ] Speaking: corregir T1 y T2 juntos en una sola nota, como el examen real.
- [ ] Copia oficial local: puntuar Listening y Reading con las claves oficiales (`answer_keys_C1_C2.txt`).
- [ ] Calibración del Writing: revisar con más muestras oficiales ISE Digital (ahora usa ISE III).
- [ ] Avatares en Writing T1 (foros y chats).
