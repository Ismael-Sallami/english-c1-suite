# Pendiente del simulador ISE Digital (para cuando agy recargue cuota)

Origen: auditoría de 5 agentes Haiku contra el ejemplo oficial C1-C2 (4-dic-2026).
Hecho el 4-dic: código común (todas las mejoras de flujo) y contenido de los exámenes 1, 2 y 3.

Hecho el 23-dic: versión pública. Portada y simulador reorganizados, autoevaluación de Writing y Speaking en la web, fecha de examen
elegida por cada usuario, avisos de proyecto no oficial y contenido sin datos personales (lo vigila `tests/check-site.mjs`).

Hecho también el 23-dic: exámenes 4 a 8 con el mismo formato que 1 a 3 (pasan `docs/briefs/check_contenido.py`), audios de Speaking
regenerados y biblioteca de writings con consignas y textos propios.

## Mejoras grandes que no entraron

- [ ] Levelling adaptativo: que el resultado elija la dificultad de los módulos siguientes (ahora solo es informativo).
- [ ] Listening: tipo de tarea "description" (3-4 preguntas, 2 escuchas).
- [ ] Reading: tipo "Reading a visual text" (cartel, menú, folleto; 2-4 ítems).
- [ ] Speaking: corregir T1 y T2 juntos en una sola nota, como el examen real.
- [ ] Copia oficial local: puntuar Listening y Reading con las claves oficiales (`answer_keys_C1_C2.txt`).
- [ ] Calibración del Writing: revisar con más muestras oficiales ISE Digital (ahora usa ISE III).
- [ ] Avatares en Writing T1 (foros y chats).
