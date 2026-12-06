# English C1 Suite

Suite web estática para preparar las certificaciones **Aptis ESOL General (banda C / C1)** y **Trinity ISE Digital (ISE III / C1)** directamente en el navegador, sin registro ni servidores externos.

> Disponible en línea en [ismael-sallami.github.io/english-c1-suite](https://ismael-sallami.github.io/english-c1-suite/) y enlazada desde la sección de herramientas de [Recursos GIIADE](https://elblogdeismael.github.io/tools/).

## Contenido

- **Simulador Trinity ISE Digital C1** (`site/ise-digital/`): 8 exámenes completos originales de la ruta C1–C2 en dos secciones, **formato oficial** (5, opciones cortas como el examen de ejemplo de Trinity) y **nivel exigente** (3, contenido C1 alto/C2) (Levelling, Speaking, Listening, Reading y Writing) con la interfaz, los tiempos y la navegación solo hacia delante del examen real; práctica por módulo o tarea suelta; módulo extra de **gramática C1** (18 temas, 180 ejercicios, repaso de fallos) e historial con evolución por destreza. En local, **Writing y Speaking los corrige Antigravity (Gemini Hydrogen)** con las *rating scales* oficiales de Trinity y el Speaking se transcribe con Whisper.
- **Simulador Aptis ESOL General C1** (`site/aptis/`): prueba completa de las 5 destrezas (`Grammar & Vocab`, `Reading`, `Listening` con Web Speech API y límite de 2 reproducciones, `Writing` con analizador C1 y `Speaking` con prompts visuales), modo examen cronometrado, flashcards 3D, speed quiz y modal de chuleta C1.
- **Biblioteca de Writings · Trinity ISE Digital** (`site/writing-library/`): colección interactiva de respuestas oficiales puntuadas por Trinity y modelos C1 anotados (`Foro`, `Email`, `Chat`, `Essay`, `Report`) con traducción frase a frase, banco de expresiones reutilizables y comparador entre bandas.
- **Chuleta de Writing C1 · Trinity ISE Digital** (`site/writing-cheatsheet/`): hoja esquemática maquetada para impresión en A4 (más su PDF listo para descargar) con esqueletos, inversiones, cleft sentences, conectores, errores típicos de hispanohablantes y checklist final.
- **Guías y Banco C1** (`site/guides/`): visor de apuntes en Markdown con estructura táctica de Aptis C1, banco de preguntas reales y guion editable para el *Topic Task* de Trinity.

## Estructura del repositorio

```text
site/
├── index.html                  # Portada unificada de la suite
├── aptis/                      # Simulador Aptis ESOL General C1 + imágenes optimizadas
├── writing-library/            # Biblioteca de Writings Trinity ISE Digital
├── writing-cheatsheet/         # Chuleta imprimible en HTML y PDF
└── guides/                     # Lector Markdown + guías de estudio
tests/
└── check-site.mjs              # Verificación offline de enlaces y activos
```

## Verificación local

```bash
node tests/check-site.mjs
python3 -m http.server 8080 -d site
```

## Simulador ISE Digital en local (corrección con IA)

```bash
./start.sh          # abre http://127.0.0.1:8765/ise-digital/
```

- `server/server.py`: sirve `site/` y expone `/api/grade` (lanza `agy -p --model gemini-4-hydrogen-high --json-schema` con la rúbrica oficial de Trinity en `server/rubrics/`, que no se sube al repo: copia ahí los PDFs de rating scales convertidos con `pdftotext -layout`), `/api/transcribe` (faster-whisper) y `/api/history`.
- **Herramientas de estudio del simulador:** mapa de progreso con plan diario hasta el examen (`#/map`), diccionario al pasar el ratón en el Reading de práctica con 730 términos C1 y mazo «Mis palabras» con repaso espaciado y recuerdo activo (`#/vocab`), preparación y ensayo cronometrado de la charla de Speaking T2 (`#/talk`), estadísticas por tipo de pregunta en el historial y respuestas modelo C1 de Writing tras cada corrección. El glosario, las etiquetas y los modelos (`data/glossary.json`, `data/tags.json`, `data/models.json`) se generaron con Antigravity y se validaron con scripts.
- `bump-version.sh`: pone la misma versión a CSS, `app.js` y todos los imports para que el navegador no mezcle archivos de la caché. Ejecútalo antes de cada commit que toque `site/ise-digital/js` o `style.css`.
- `server/gen_audio.py`: regenera los audios de Listening/Speaking con Kokoro (TTS local). Los MP3 ya van en `site/ise-digital/audio/`.
- Todo corre con límites de CPU/RAM (2 núcleos, 3 GB) para no congelar el equipo.
- En GitHub Pages el simulador funciona igual salvo la corrección de Writing/Speaking, que avisa de que requiere el servidor local.
- Formato del contenido: `docs/DATA_SCHEMA.md`.

### Corrector de reserva

Al iniciar una corrección, `server/server.py` consulta la cuota semanal restante de Antigravity y mantiene `agy:gemini-4-hydrogen-high` cuando queda al menos el umbral configurado. Si baja del umbral o Antigravity falla por cuota, usa primero GitHub Copilot CLI y, si falla, Claude con Haiku. Todas las opciones reciben el mismo `build_prompt(task)` y los mismos `rubric.txt`, `task.json` y `response.txt` del trabajo.

- `ISE_GRADER=auto` selecciona automáticamente Antigravity o reserva (predeterminado); `agy`, `copilot` o `haiku` fuerzan un corrector.
- `ISE_AGY_MIN_PCT` fija el umbral de cuota semanal para seguir usando Antigravity (predeterminado: `10`).

La calibración ya está aplicada en el prompt y en los ficheros del job, con las muestras oficiales de Trinity. No añadas instrucciones de severidad nuevas ni cambies el esquema de resultado. Para recalibrar, modifica únicamente las fuentes calibradas y el prompt compartido, y verifica la equivalencia contra las mismas muestras oficiales; el corrector de reserva debe seguir recibiendo exactamente el mismo contenido.

Con Copilot, la nota bruta se pasa a la escala de agy antes de guardarla (`COPILOT_TO_AGY` en `server/server.py`, medida recorrigiendo 10 tareas ya corregidas por agy): writing +7 puntos, speaking `0,665·nota + 47,4`. La nota original queda en `graderRawScore`. Haiku no está medido y se usa sin ajuste.

Antes de cada corrección la web pregunta el modelo (Automático, Antigravity, Copilot o Claude Haiku), muestra la cuota semanal de Antigravity (`/api/quota`) y recuerda la última elección. Si eliges uno concreto, se usa ese sin saltar a otro.
