# Encargo: arreglos de código del simulador ISE Digital (igualar el examen oficial)

Repositorio: el worktree en el que estás (copia de english-c1-suite). Web estática en `site/ise-digital/`
(vanilla ES modules, router por hash en `js/app.js`, examen en `js/exam.js`, audio y grabación en `js/audio.js`,
corrección en `js/grading.js` y `server/server.py`, audio TTS en `server/gen_audio.py`).
No toques `data/exams/*.json` (otro agente cambia su contenido a la vez). No hagas commits de ficheros ajenos al encargo.

## Compatibilidad de datos (OBLIGATORIO)
Los exámenes 1-3 van a tener campos nuevos OPCIONALES; los 4-8 no. El código debe funcionar con ambos:
- `speaking.t1.leads`: [3 cadenas] que dice el examinador antes de cada pregunta. `questions[2]` es el follow-up de `questions[1]`.
- `speaking.t3.bullets`: [2 cadenas] puntos de la tarea, que se muestran bajo la situación.
- `speaking.t4.lead`: frase de contexto del narrador antes del audio; `speaking.t4.bullets`: [pregunta de resumen, pregunta de consejo].
- `levelling[i].cefr`: "B1" | "B2" | "C1" | "C2" (solo informativo; muéstralo en la revisión de respuestas si existe).
Si un campo no existe, usa el comportamiento actual.

## Arreglos (todos)

### A. Flujo del Speaking como el oficial (`js/exam.js`, runSpeaking ~l.490-590)
1. Intro de cada tarea narrada (TTS ya existe: usa el mismo mecanismo que reproduce las preguntas, `say`/`play` en audio.js) y avance automático al acabar. En práctica se mantiene un botón para saltar.
2. Antes de cada grabación: termina el audio de la pregunta, espera 1 s, muestra el grabador ("Record your response now") y SOLO entonces arranca la grabación y el contador. Nunca a la vez que suena la pregunta.
3. T1: si hay `leads`, reproduce lead + pregunta. Corrige el texto de intro y el contexto del corrector (`speakingContext`, ~l.589): "three questions; the third follows up the second".
4. T3: el texto de la situación y los `bullets` se muestran ANTES de que hable el compañero; 15 s para pensar ("Your 15 seconds starts now"); luego el `partnerLine` hablado sin texto; 1 min de respuesta. Al llegar `newInfo`, el texto de `newTask` aparece en pantalla antes o a la vez que el audio, nunca después. 30 s de respuesta. Aviso visual de "10 s" antes del corte de cada respuesta.
5. T4: pantalla con "Talk to your friend:" + `bullets` (o las preguntas actuales de `instructions` si no hay bullets) visibles desde el principio. Narración de `lead` → audio de la conversación (sin mostrar "Playing conversation: <title>") → "Now you have 30 seconds to think… Remember to use the questions for your summary." (30 s) → "Now you have one minute to tell your friend…" (1 min) → follow-up solo hablado (1 min). El bloc de notas se abre con un enlace "Notepad: Click here to take notes" en vez de estar siempre visible.
6. Modo real (no práctica): quita "Empezar ya" (saltar preparación) y "Terminar respuesta". En práctica se mantienen.
7. Si el micrófono falla (blob nulo o `res.error`), NO muestres "✓ Response recorded": aviso claro y opción de reintentar (solo en práctica).
8. Tiempo de práctica del Speaking: 15 min (app.js `PRACTICE_TIME.speaking`, ~l.175).

### B. Listening y Reading (`js/exam.js`)
9. Listening: tras la vista previa de preguntas (que se mantiene), una pregunta por pantalla con Next, sin volver atrás. Next desactivado mientras suena el audio.
10. Listening: la intro del módulo incluye "You cannot go back to previous questions" y "no more than 20 minutes".
11. Reading: texto en panel aparte que se abre con "Click here to open the text" (como el Writing T2) y una pregunta por pantalla con Next. Mantén las pestañas Text A / Text B / Both en los textos emparejados. Quita "clic derecho para tachar" del texto de instrucciones (la función puede quedarse).
12. Numera los párrafos de los textos de Reading (util.js `paras`).

### C. Navegación, recarga y reloj (`js/app.js`, `js/audio.js`, `js/exam.js`)
13. Contador de generación global: al cambiar de ruta (`route()`), cancela cualquier flujo en curso (speaking, listening), para la grabación (`MediaRecorder.stop` y cierra las pistas del micro), llama a `stopAudio()`, limpia `#modal-root` y quita la pausa (`resumeAll()` o equivalente; `pausedAt` a null).
14. Mock: al salir de la ruta, pausa el reloj del examen (no deben salir toasts de tiempo en otra página).
15. Mock: guarda `st.left` y las respuestas en curso cada 5 s y en `pagehide`; al retomar, descuenta el tiempo transcurrido. Recargar no debe regalar tiempo.
16. Modo real: no transcribir con Whisper entre módulos ("Processing your recordings"); transcribir todo al final, en `mockFinal`.
17. Modo real: el reloj no puede cortar un clip de Listening a medias: si expira durante un clip, se espera a que termine y luego se cierra el módulo.

### D. Corrección (`server/server.py`, `js/grading.js`, `js/app.js`)
18. Writing T2: pasa la lista de frases copiadas (`copyCheck`) en el contexto (`context.copiedFromSources`) y añade al prompt la regla oficial: el texto copiado no cuenta, y "Use of sources" tiene un máximo de 3 si hay copia significativa.
19. Quita del prompt dos reglas sin fuente oficial: "text beyond the maximum is ignored by real examiners" y "the candidate is aiming for CEFR C1". Mantén el resto.
20. Writing T2: asegúrate de que la interfaz y las instrucciones dicen "Source material panel" y el botón "Click here to open the text".

### E. Audio TTS (`server/gen_audio.py`), solo código, no regeneres
21. Solo voces británicas: FEMALE = bf_emma, bf_isabella, bf_alice, bf_lily; MALE = bm_george, bm_lewis, bm_daniel, bm_fable. Corrige el comentario "Mezcla de acentos".
22. Pausa entre turnos de 0,3 s (ahora unos 1,5 s reales): recorta el silencio inicial y final de cada clip de Kokoro antes de unirlos.
23. Velocidad: calcula las palabras por minuto con la duración real tras renderizar (no estimada) y apunta a 130 wpm para conversation/discussion y 140 para talks. El anuncio "Now listen to another person summarising the talk" debe ir a la misma velocidad que el contenido.
24. Genera los clips nuevos que necesiten A.1, A.3 y A.5 (intros narradas, leads de T1, lead de T4 y frases fijas de T4) con el mismo sistema y los mismos nombres que espera el código. Si el clip no existe, el código usa la voz del navegador (comportamiento actual).

## Comprobación (obligatoria antes de terminar)
```bash
node --check site/ise-digital/js/*.js
python3 -m py_compile server/server.py server/gen_audio.py
./bump-version.sh
node tests/check-site.mjs      # debe decir "OK: ... resuelven"
node tests/check-exams.mjs     # debe decir "OK"
```
Prueba en navegador headless (Chrome sin sonido y micro falso) con TU servidor del worktree (el 8765 sirve otra carpeta): arráncalo en segundo plano con `nice -n 19 server/.venv/bin/python server/server.py --port 8790` (si no existe .venv en el worktree, usa `/home/ismael-sallami/workspace_ssd/GitHub/english-c1-suite/server/.venv/bin/python`) y prueba en http://127.0.0.1:8790/ise-digital/. Al terminar páralo por su PID.
playwright-core en /home/ismael-sallami/.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core/index.mjs,
executablePath /usr/bin/google-chrome, args ['--mute-audio','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'].
Lánzalo SIEMPRE con: `systemd-run --user --scope -q -p CPUQuota=200% -p MemoryMax=3G nice -n 19 node <script>`.
Comprueba como mínimo: Speaking T3 y T4 en práctica de exam-1 (orden de pantallas y textos), una pregunta por pantalla en Reading y Listening, y que al cambiar de ruta en mitad del Speaking no sigue sonando ni grabando (sin errores en consola).
No uses `pkill -f`. No toques el servidor 8765 (es del usuario).

## Entrega
Haz commit en tu rama con mensaje en español, SIN ninguna línea de co-autoría ni mención a IA.
Informe final (máximo 25 líneas): qué hiciste por punto (1-24), qué no pudiste hacer y por qué, resultado de las comprobaciones.
