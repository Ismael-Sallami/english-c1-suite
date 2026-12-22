/*
 * Consignas, fuentes y textos de elaboración propia para practicar Trinity ISE Digital C1.
 * Siguen el formato público del examen, pero no reproducen consignas ni respuestas de Trinity.
 * origin: 'model' = modelo C1 · 'b2' = respuesta de nivel B2 con errores anotados, para comparar.
 */
window.WRITINGS = window.WRITINGS || [];

const T1_WORDS = '~70 (máx. 90) · 5 min';
const T2_WORDS = '~250 (máx. 300) · 35 min';
const T2_RULES = ['Use ideas from the texts and add ideas of your own.', 'Do not copy phrases from the texts.'];

const PROMPT_FORUM_ADS = {
  text: 'Read the posts in your class forum. Write a post that replies to your teacher and to Luke.',
  thread: [
    { who: 'Ms Davies', role: 'teacher', text: 'This week I would like us to talk about advertising. It is on our phones, our streets and even our clothes. What does that do to us as a society?' },
    { who: 'Luke', text: 'Honestly, not much. If an advert bores me, I just look away.' },
  ],
  words: T1_WORDS,
};

const PROMPT_FORUM_MAXINE = {
  text: 'Read the posts in your class forum. Write a post that replies to your teacher and to Maxine.',
  thread: [
    { who: 'Ms Lang', role: 'teacher', text: 'Our topic this week is online tracking. Websites, apps and public bodies record a lot of what we do on the internet. Should that worry us?' },
    { who: 'Maxine', text: 'It worries me. Whoever holds all that information could use it to control what we do.' },
  ],
  words: T1_WORDS,
};

const PROMPT_EMAIL_CAFETERIA = {
  text: 'Reply to this email from your school. In your reply:',
  bullets: ['say how comfortable you find the new cafeteria', 'suggest an improvement to the menu'],
  thread: [{ who: 'Mrs Sanders · Catering', text: 'Hello everyone, The new cafeteria has now been open for four weeks, and I would love to know how you are finding it. All comments are welcome. Mrs Sanders' }],
  words: T1_WORDS,
};

const PROMPT_CHAT_MIA = {
  text: 'Your group has to produce a school newspaper. Write a message to the group. In your message:',
  bullets: ['reply to Mia', 'suggest what to include'],
  thread: [{ who: 'Mia', text: 'Does anyone our age actually read a newspaper? I say we ask the teacher if we can build a website.' }],
  groupTitle: 'Group chat · School newspaper',
  words: T1_WORDS,
};

const SUMMER_SOURCES = [
  { label: 'Text A', title: 'School careers page', content: 'A summer job pays you, but the money is the least of it. You will learn to turn up on time, because colleagues are counting on you, and you will find out how to work alongside people you did not choose. Do not wait for the perfect post, either: every form you complete and every interview you attend is practice for the career you want later. Our advisers can help you to get started.' },
  { label: 'Text B', title: 'Tania’s blog · My last shift', content: 'Today I hung up my apron for the last time. August in a busy restaurant is no joke. My shifts kept getting longer, I never managed to refuse an extra one, and my school assignments are still sitting on my desk. I am worn out. Even so, I have saved a good part of what I need for university, made friends I hope to keep, and discovered that I can stay calm with a difficult customer. Next year I will do it again, but for fewer weeks.' },
];

const CAREER_SOURCES = [
  { label: 'Text A', title: 'Business magazine · Hiring well', content: 'Recruiters love a long CV, and there is some logic in it: experts are often said to need around ten thousand hours of practice. Yet experience is not everything. A person who learns quickly and works hard can overtake a more qualified colleague within months. Before you reject a candidate for lack of experience, ask how they deal with something they have never done before.' },
  { label: 'Text B', title: 'Edith Wright · A change of direction', content: 'Everyone in my family taught, so I trained as a teacher without ever asking myself whether I would enjoy it. Within a year I knew that the classroom was not for me. I spent the next decade studying in the evenings and trying other jobs until I reached the laboratory where I work today. I do not regret the detour, since it taught me what I am good at, but I wish I had explored more before choosing.' },
  { label: 'Text C', title: 'Sports website · Reader review', content: 'This guide for young athletes has two messages. The first is to begin early, because confidence grows with every season. The second is to train little and often, since regular sessions bring faster progress than occasional heroic ones. Not very original, but useful if you are just starting out.' },
];

const PROMPT_CAREER = {
  text: 'Write a formal essay for your tutor in response to this statement: The sooner young people decide on a career and prepare for it, the better. How far do you agree?',
  bullets: T2_RULES,
  sources: CAREER_SOURCES,
  words: '~250 (máx. 300) · 35 min',
};

window.WRITINGS.push(
  /* ======================= T1 · FORO ======================= */
  {
    id: 'mo-forum-ads', task: 1, type: 'forum', origin: 'model',
    title: 'Advertising everywhere (Ms Davies & Luke)', prompt: PROMPT_FORUM_ADS,
    paras: [
      { role: 'Responde a la profesora', sents: [
        ['Thanks for the topic, Ms Davies.', 'Gracias por el tema, Ms Davies.'],
        ['I think constant advertising shapes our society far more than we realise, especially what we consider “normal” to own.', 'Creo que la publicidad constante moldea nuestra sociedad mucho más de lo que creemos, sobre todo lo que consideramos “normal” tener.'],
      ] },
      { role: 'Responde a Luke (matiza)', sents: [
        ['I see your point, Luke, but ignoring adverts isn’t that simple.', 'Entiendo lo que dices, Luke, pero ignorar los anuncios no es tan sencillo.'],
        ['Not only are they tailored to our online searches, but they also appear in videos made by people we trust.', 'No solo están adaptados a nuestras búsquedas en internet, sino que también aparecen en vídeos de gente en la que confiamos.'],
      ] },
      { role: 'Cierre abierto', sents: [
        ['Perhaps the real question is whether we notice how they influence us.', 'Quizá la verdadera pregunta es si nos damos cuenta de cómo nos influyen.'],
      ] },
    ],
    marks: [
      ['Thanks for the topic, Ms Davies.', 'c1', 'Nombra a la profesora: cumple la primera parte (“respond to your teacher”).'],
      ['shapes our society', 'voc', 'moldea / da forma a nuestra sociedad'],
      ['far more than we realise', 'c1', '“far + comparativo” para intensificar.'],
      ['I see your point, Luke, but', 'c1', 'Desacuerdo EDUCADO: reconoce primero la idea de Luke y luego matiza. Es lo que pide Style.'],
      ["isn’t that simple", 'voc', 'no es tan sencillo (“that” = tan, coloquial-neutro)'],
      ['Not only are they tailored', 'c1', 'Inversión: Not only + auxiliar + sujeto… but … also.'],
      ['tailored to', 'voc', 'adaptados a / hechos a medida de'],
      ['people we trust', 'c1', 'Relativa sin “that/who”.'],
      ['Perhaps the real question is whether', 'c1', 'Frase de cierre que abre debate: “whether” = si (opción).'],
    ],
    notes: [
      'Estructura de foro: <b>profesora → Luke → cierre</b>. Cada participante tiene su frase.',
      'Dentro del rango (70–90): suficiente para dos ideas con razones.',
      'Registro neutro: contracciones (isn’t), pero sin jerga.',
    ],
  },
  {
    id: 'mo-forum-tracking', task: 1, type: 'forum', origin: 'model',
    title: 'Internet tracking (C1)', prompt: PROMPT_FORUM_MAXINE,
    paras: [
      { role: 'Responde a la profesora', sents: [
        ['Interesting topic, Ms Lang!', '¡Tema interesante, Ms Lang!'],
        ['In my view, tracking isn’t harmful in itself; what matters is how the data is used.', 'En mi opinión, el rastreo no es perjudicial en sí mismo; lo que importa es cómo se usan los datos.'],
      ] },
      { role: 'Responde a Maxine', sents: [
        ['I understand your concern, Maxine, and you’re right that information could be used to control people.', 'Entiendo tu preocupación, Maxine, y tienes razón en que la información podría usarse para controlar a la gente.'],
        ['However, the same data also helps us, for instance by showing which roads are busy.', 'Sin embargo, esos mismos datos también nos ayudan, por ejemplo mostrando qué carreteras están colapsadas.'],
      ] },
      { role: 'Propuesta', sents: [
        ['Rather than banning it, we should demand clear rules and the right to say no.', 'En lugar de prohibirlo, deberíamos exigir normas claras y el derecho a decir que no.'],
      ] },
    ],
    marks: [
      ['Interesting topic, Ms Lang!', 'c1', 'Saluda a la profesora: así responde a las dos personas (lo que no hace la versión B2).'],
      ['In my view', 'link', 'En mi opinión (mejor que “according to me”).'],
      ['in itself', 'voc', 'en sí mismo'],
      ['what matters is', 'c1', 'Cleft sentence: “lo que importa es…”.'],
      ['I understand your concern, Maxine', 'c1', 'Reconoce la preocupación de Maxine antes de matizar.'],
      ['you’re right that', 'voc', 'tienes razón en que'],
      ['However,', 'link', 'Sin embargo'],
      ['for instance', 'link', 'por ejemplo'],
      ['Rather than banning it', 'c1', '“Rather than + -ing” = en lugar de…'],
      ['demand clear rules', 'voc', 'exigir normas claras'],
    ],
    notes: [
      'Compárala con la versión B2: aquí hay un <b>ejemplo concreto</b> (las carreteras) y una <b>propuesta</b>, así que el lector no se queda con dudas.',
      'Desacuerdo educado: “I understand your concern… However…”.',
    ],
  },

  /* ======================= T1 · EMAIL ======================= */
  {
    id: 'mo-email-cafeteria', task: 1, type: 'email', origin: 'model',
    title: 'Cafeteria feedback (C1)', prompt: PROMPT_EMAIL_CAFETERIA,
    paras: [
      { role: 'Saludo', sents: [['Dear Mrs Sanders,', 'Estimada Sra. Sanders:']] },
      { role: 'Bullet 1 · comodidad', sents: [
        ['Thank you for asking for our views.', 'Gracias por pedir nuestra opinión.'],
        ['The new cafeteria is bright and comfortable, although it gets rather crowded at lunchtime, so a few more tables would make a real difference.', 'La nueva cafetería es luminosa y cómoda, aunque se llena bastante a la hora de comer, así que unas cuantas mesas más se notarían mucho.'],
      ] },
      { role: 'Bullet 2 · menú', sents: [
        ['As for the menu, it would be great if you could offer more healthy and vegetarian options, as well as gluten-free dishes for students with allergies.', 'En cuanto al menú, sería estupendo que pudieran ofrecer más opciones sanas y vegetarianas, además de platos sin gluten para los alumnos con alergias.'],
      ] },
      { role: 'Despedida', sents: [['Kind regards,', 'Un saludo cordial,'], ['Alex', 'Alex']] },
    ],
    marks: [
      ['Dear Mrs Sanders,', 'c1', 'Saludo formal-neutro a una profesora.'],
      ['Thank you for asking for our views.', 'c1', 'Primera frase cortés que conecta con el email recibido.'],
      ['bright and comfortable', 'voc', 'luminosa y cómoda'],
      ['although it gets rather crowded', 'c1', 'Concesión: elogia y matiza en la misma frase.'],
      ['would make a real difference', 'voc', 'se notaría mucho / supondría una gran diferencia'],
      ['As for the menu', 'link', 'En cuanto a… (cambia de tema: bullet 2)'],
      ['it would be great if you could', 'c1', 'Sugerencia muy educada: condicional + could (mejor que “maybe you can”).'],
      ['as well as', 'link', 'además de'],
      ['gluten-free dishes', 'voc', 'platos sin gluten'],
      ['Kind regards,', 'c1', 'Despedida neutra-formal.'],
    ],
    notes: [
      'Mismo contenido que la versión B2, pero <b>sin repetir “maybe you can”</b> y sin errores.',
      'Un párrafo para cada bullet. Conector “As for…” para pasar al segundo.',
    ],
  },
  {
    id: 'mo-email-extension', task: 1, type: 'email', origin: 'model',
    title: 'Pedir una prórroga al tutor (email formal)',
    prompt: {
      text: 'Your tutor, Dr Green, has emailed the class to remind you that the essay deadline is this Friday. Write a reply to:',
      bullets: ['apologise and explain why you need more time', 'ask for an extension and offer something in return'],
      thread: [{ who: 'Dr Green', text: 'Dear all, Just a reminder that your 2,000-word essays are due this Friday at 5 pm. Please email me if you have any questions. Best, Dr Green' }],
      words: '~70 (máx. 90) · 5 min',
      origin: 'Consigna de práctica (versión B: email), de elaboración propia',
    },
    paras: [
      { role: 'Saludo + contexto', sents: [['Dear Dr Green,', 'Estimado Dr. Green:'], ['Thank you for the reminder.', 'Gracias por el recordatorio.']] },
      { role: 'Bullet 1 · disculpa + motivo', sents: [
        ['I am sorry to ask, but I have been ill for most of this week and have fallen behind with my essay.', 'Siento tener que pedirlo, pero he estado enfermo casi toda la semana y me he retrasado con el ensayo.'],
      ] },
      { role: 'Bullet 2 · petición + oferta', sents: [
        ['Would it be possible to submit it next Wednesday instead?', '¿Sería posible entregarlo el próximo miércoles?'],
        ['I would be happy to send you a detailed outline by Friday so that you can see how it is progressing.', 'Con gusto le enviaría un esquema detallado antes del viernes para que pueda ver cómo avanza.'],
      ] },
      { role: 'Cierre', sents: [['I look forward to hearing from you.', 'Quedo a la espera de su respuesta.'], ['Kind regards,', 'Un saludo cordial,'], ['Alex', 'Alex']] },
    ],
    marks: [
      ['Thank you for the reminder.', 'c1', 'Conecta con el email recibido.'],
      ['I am sorry to ask, but', 'c1', 'Disculpa formal: sin contracciones (I am, no I’m).'],
      ['have fallen behind with', 'voc', 'me he retrasado con (fall behind with sth)'],
      ['Would it be possible to', 'c1', 'Petición formal indirecta.'],
      ['instead', 'link', 'en su lugar'],
      ['I would be happy to', 'c1', 'Ofrecimiento formal.'],
      ['so that you can see', 'link', 'para que (finalidad con sujeto distinto)'],
      ['I look forward to hearing from you.', 'c1', 'Cierre formal fijo: look forward to + -ing.'],
    ],
    notes: [
      'Email formal: <b>sin contracciones</b>, saludo “Dear Dr …,” y despedida “Kind regards,”.',
      'Hace las tres funciones de la versión B: <b>disculparse, pedir y ofrecer</b>.',
    ],
  },

  /* ======================= T1 · CHAT ======================= */
  {
    id: 'mo-chat-mia', task: 1, type: 'chat', origin: 'model',
    title: 'Newspaper or website? (C1)', prompt: PROMPT_CHAT_MIA,
    paras: [
      { role: 'Responde a Mia (acuerdo parcial)', sents: [
        ['Good point, Mia — hardly anyone reads paper newspapers these days.', 'Buena observación, Mia: hoy en día casi nadie lee periódicos en papel.'],
        ['That said, we could keep the newspaper idea but publish it online, so the teacher still gets what she asked for.', 'Dicho esto, podríamos mantener la idea del periódico pero publicarlo en internet, para que la profesora tenga lo que pidió.'],
      ] },
      { role: 'Bullet 2 · qué incluir', sents: [
        ['How about a short news section, interviews with teachers and a page where students review films and games?', '¿Qué tal una sección corta de noticias, entrevistas a profesores y una página donde los alumnos reseñen películas y juegos?'],
        ['A weekly “student of the month” profile would also make it feel more personal.', 'Un perfil semanal del “alumno del mes” también lo haría más cercano.'],
      ] },
      { role: 'Cierre al grupo', sents: [['Kai, would you mind doing the interviews?', 'Kai, ¿te importaría encargarte de las entrevistas?']] },
    ],
    marks: [
      ['Good point, Mia', 'c1', 'Responde a Mia por su nombre en la primera línea.'],
      ['hardly anyone', 'c1', '“hardly anyone” = casi nadie (más natural que “almost nobody”).'],
      ['That said,', 'link', 'Dicho esto (matiza lo anterior; muy natural en registro neutro).'],
      ['so the teacher still gets what she asked for', 'c1', 'Finalidad + relativa con preposición al final (“what she asked for”).'],
      ['How about', 'c1', 'How about + sustantivo / -ing: sugerencia informal.'],
      ['review films and games', 'voc', 'reseñar películas y juegos'],
      ['would you mind doing', 'c1', 'Petición educada: would you mind + -ing.'],
      ['would also make it feel more personal', 'c1', 'make + objeto + verbo sin “to” (make it feel).'],
    ],
    notes: [
      'Diferencia con la versión B2: aquí el acuerdo es <b>parcial</b> (propone un compromiso), que también es válido y muestra más matiz.',
      'Termina implicando a otro miembro del grupo (Kai): interacción real.',
    ],
  },
  {
    id: 'mo-chat-bookclub', task: 1, type: 'chat', origin: 'model',
    title: 'Organise a book club',
    prompt: {
      text: 'Your group is setting up a book club at school. Write a message to the group. In your message:',
      bullets: ['reply to Lilly', 'ask the group for help with one task'],
      groupTitle: 'Group chat · Book club',
      thread: [{ who: 'Lilly', text: 'Is anyone else panicking? The first meeting is in a fortnight and we haven’t even picked a book.' }],
      words: '~70 (máx. 90) · 5 min',
    },
    paras: [
      { role: 'Responde a Lilly (tranquiliza)', sents: [
        ['Don’t worry, Lilly — two weeks is plenty if we split the work sensibly.', 'No te preocupes, Lilly: dos semanas son más que suficientes si nos repartimos bien el trabajo.'],
        ['I’ve already drafted a timeline, which I’ll share tonight.', 'Ya he hecho un borrador del calendario, que compartiré esta noche.'],
      ] },
      { role: 'Bullet 2 · pedir ayuda', sents: [
        ['Could someone help me choose the first three books?', '¿Podría alguien ayudarme a elegir los tres primeros libros?'],
        ['Ideally, they should be short enough to read in a week but interesting enough to discuss.', 'Lo ideal es que sean lo bastante cortos para leerlos en una semana, pero lo bastante interesantes para comentarlos.'],
        ['After that, each of us could lead one session, which would share the workload fairly.', 'Después, cada uno podría dirigir una sesión, lo que repartiría el trabajo de forma justa.'],
      ] },
      { role: 'Cierre', sents: [['Shall we vote on Friday?', '¿Votamos el viernes?']] },
    ],
    marks: [
      ['Don’t worry, Lilly', 'c1', 'Responde directamente a la preocupación de Lilly.'],
      ['is plenty', 'voc', 'es más que suficiente'],
      ['split the work', 'voc', 'repartirse el trabajo'],
      ['which I’ll share tonight', 'c1', 'Relativa explicativa con “which”.'],
      ['Could someone help me', 'c1', 'Petición: cumple el bullet 2.'],
      ['Ideally,', 'link', 'Lo ideal es que…'],
      ['short enough to read in a week but interesting enough to discuss', 'c1', 'Paralelismo con “adj + enough + to-infinitive”.'],
      ['Shall we', 'c1', 'Shall we…? = propuesta para el grupo.'],
      ['which would share the workload fairly', 'c1', 'Relativa “which” que comenta toda la idea anterior.'],
    ],
    notes: [
      'La respuesta de ejemplo de la demo tenía 58 palabras y frases flojas (“to make it easier”). Esta versión llega a ~70 con una estructura de C1 en cada frase.',
      'Estructura: <b>tranquilizar → plan → petición concreta → pregunta al grupo</b>.',
    ],
  },

  /* ======================= T2 · REPORT ======================= */
  {
    id: 'mo-report-summer', task: 2, type: 'report', origin: 'model',
    title: 'Summer employment for students',
    prompt: {
      text: 'Your local youth employment office wants to know whether students gain from working in the summer. Write a formal report for the office. In your report:',
      bullets: ['assess the advantages and disadvantages of summer jobs', 'recommend what the office should do', ...T2_RULES],
      sources: SUMMER_SOURCES,
      words: '~250 (máx. 300) · 35 min',
    },
    paras: [
      { role: 'Título', heading: 'Summer Employment for Students', sents: [] },
      { role: 'Introducción · objetivo + fuentes', heading: 'Introduction', sents: [
        ['This report evaluates the advantages and disadvantages of summer jobs for students and makes recommendations on how the office could support young workers.', 'Este informe evalúa las ventajas e inconvenientes de los trabajos de verano para estudiantes y hace recomendaciones sobre cómo la oficina podría apoyar a los jóvenes trabajadores.'],
        ['It draws on advice from a school careers website and the experience of a student who has just finished a summer job.', 'Se basa en los consejos de la web de orientación de un instituto y en la experiencia de una alumna que acaba de terminar un trabajo de verano.'],
      ] },
      { role: 'Beneficios (Text A + Text B)', heading: 'Benefits', sents: [
        ['Summer work clearly offers more than a salary.', 'El trabajo de verano ofrece claramente algo más que un sueldo.'],
        ['According to the school’s careers advice, even applying and being interviewed provides useful preparation for future employment, while knowing that colleagues rely on them makes students more responsible.', 'Según la orientación del instituto, incluso solicitar el puesto y hacer la entrevista prepara para futuros empleos, y saber que los compañeros dependen de ellos hace a los estudiantes más responsables.'],
        ['This is supported by Tania’s account: dealing with customers under pressure noticeably increased her confidence, and she formed friendships through teamwork.', 'Lo confirma el relato de Tania: atender a clientes bajo presión aumentó notablemente su confianza, e hizo amistades gracias al trabajo en equipo.'],
        ['Financially, too, a summer job allows students to set money aside for their future studies, as Tania managed to do for university.', 'También en lo económico, un trabajo de verano permite a los estudiantes ahorrar para sus estudios, como consiguió hacer Tania para la universidad.'],
      ] },
      { role: 'Inconvenientes (Text B + idea propia)', heading: 'Drawbacks', sents: [
        ['However, the same account reveals the main risk.', 'Sin embargo, el mismo relato revela el principal riesgo.'],
        ['Because restaurants are busiest in August, Tania worked long shifts and found it difficult to refuse extra hours, which left her exhausted and behind with her school assignments.', 'Como los restaurantes tienen más trabajo en agosto, Tania hizo turnos largos y le costó rechazar horas extra, lo que la dejó agotada y retrasada con las tareas del instituto.'],
        ['Young employees may also be reluctant to say no to an employer for fear of losing the job.', 'Además, los empleados jóvenes pueden ser reacios a decir que no a un jefe por miedo a perder el trabajo.'],
        ['Furthermore, peak-season work in hospitality tends to be repetitive, which limits how much students actually learn.', 'Además, el trabajo en hostelería en temporada alta suele ser repetitivo, lo que limita lo que los estudiantes aprenden realmente.'],
      ] },
      { role: 'Recomendaciones (ideas propias)', heading: 'Recommendations', sents: [
        ['The office should therefore:', 'Por lo tanto, la oficina debería:'],
        ['• publish clear guidance on maximum weekly hours for students;', '• publicar una guía clara sobre el máximo de horas semanales para estudiantes;'],
        ['• run short workshops on applications, interviews and saying no politely;', '• organizar talleres breves sobre solicitudes, entrevistas y cómo decir que no con educación;'],
        ['• encourage employers to offer flexible shifts during exam and assignment periods.', '• animar a las empresas a ofrecer turnos flexibles en épocas de exámenes y entregas.'],
      ] },
      { role: 'Conclusión', heading: 'Conclusion', sents: [
        ['On balance, summer jobs are highly beneficial, provided that students are helped to strike a healthy balance between work, study and rest.', 'En conjunto, los trabajos de verano son muy beneficiosos, siempre que se ayude a los estudiantes a encontrar un equilibrio sano entre trabajo, estudio y descanso.'],
      ] },
    ],
    marks: [
      ['This report evaluates', 'c1', 'Apertura de report: objetivo en presente, impersonal.'],
      ['makes recommendations on', 'voc', 'hace recomendaciones sobre'],
      ['It draws on', 'src', 'Presenta las fuentes sin copiarlas: “se basa en…”.'],
      ['offers more than a salary', 'c1', 'Frase temática (topic sentence) que resume el párrafo.'],
      ['According to the school’s careers advice', 'src', 'Cita el Text A describiéndolo, sin copiar su frase.'],
      ['provides useful preparation for future employment', 'src', 'Paráfrasis de “Even filling in an application form or being interviewed is good practice”.'],
      ['while', 'link', 'mientras que / y además (une dos ideas)'],
      ['knowing that colleagues rely on them makes students more responsible', 'c1', 'Gerundio como sujeto (“knowing that… makes…”).'],
      ['This is supported by Tania’s account', 'src', 'Conecta dos fuentes (síntesis): el Text B confirma el Text A.'],
      ['noticeably increased her confidence', 'voc', 'aumentó notablemente su confianza'],
      ['Financially, too,', 'link', 'Adverbio de punto de vista: “en lo económico, también…”.'],
      ['set money aside', 'voc', 'ahorrar / apartar dinero (paráfrasis de “putting aside money” del Text B)'],
      ['However,', 'link', 'Sin embargo (cambio a inconvenientes)'],
      ['reveals the main risk', 'voc', 'revela el principal riesgo'],
      ['found it difficult to refuse', 'c1', 'find it + adj + to-infinitive.'],
      ['which left her exhausted and behind with', 'c1', 'Relativa que se refiere a toda la frase anterior (“lo que…”).'],
      ['may also be reluctant to', 'c1', 'Idea PROPIA con matiz (may) que generaliza lo que le pasó a Tania.'],
      ['for fear of losing', 'c1', 'for fear of + -ing = por miedo a.'],
      ['Furthermore,', 'link', 'Además (formal)'],
      ['tends to be repetitive', 'c1', 'Hedging con “tend to”: generaliza sin exagerar.'],
      ['which limits how much students actually learn', 'c1', 'Relativa de frase + pregunta indirecta (“how much students learn”, sin invertir).'],
      ['should therefore:', 'link', 'por lo tanto (dentro de la frase, más formal)'],
      ['publish clear guidance', 'voc', 'publicar una guía clara'],
      ['run short workshops', 'voc', 'organizar talleres breves (run = organizar)'],
      ['On balance,', 'link', 'En conjunto / sopesándolo todo'],
      ['provided that', 'c1', 'Condición: siempre que…'],
      ['strike a healthy balance between', 'voc', 'encontrar un equilibrio sano entre'],
    ],
    notes: [
      'Esquema de report que funciona siempre: <b>Introducción → Beneficios → Inconvenientes → Recomendaciones → Conclusión</b>.',
      '<b>Síntesis</b>: el Text B no se cita aparte, sino que confirma (“This is supported by…”) o contradice (“However, the same account reveals…”) al Text A.',
      'Las recomendaciones son ideas propias que nacen de los problemas detectados: así se ve el pensamiento crítico.',
    ],
  },

  /* ======================= T2 · ESSAY ======================= */
  {
    id: 'mo-essay-career', task: 2, type: 'essay', origin: 'model',
    title: 'Preparing for a career early (C1)',
    prompt: PROMPT_CAREER,
    paras: [
      { role: 'Intro · contexto + tesis matizada', sents: [
        ['Choosing a career is one of the most important decisions young people face, and many believe that the earlier they start preparing, the better.', 'Elegir una carrera profesional es una de las decisiones más importantes que afrontan los jóvenes, y muchos creen que cuanto antes empiecen a prepararse, mejor.'],
        ['While early preparation undoubtedly has advantages, I would argue that committing to a single path too soon can be counterproductive.', 'Aunque prepararse pronto tiene sin duda ventajas, yo diría que comprometerse con un único camino demasiado pronto puede ser contraproducente.'],
      ] },
      { role: 'A favor (Text A + Text C)', sents: [
        ['There is a strong case for starting young.', 'Hay buenos argumentos para empezar joven.'],
        ['Employers tend to value years of experience, and it is often claimed that becoming a true expert requires thousands of hours of practice.', 'Las empresas suelen valorar los años de experiencia, y a menudo se afirma que llegar a ser un verdadero experto requiere miles de horas de práctica.'],
        ['Similarly, the sports website suggests that athletes who begin early gain confidence and progress faster through regular training.', 'Del mismo modo, la web de deportes sugiere que los deportistas que empiezan pronto ganan confianza y progresan más rápido con un entrenamiento regular.'],
        ['Early experience can also help young people build a network of contacts that may later open doors.', 'La experiencia temprana también puede ayudar a los jóvenes a crear una red de contactos que más adelante les abra puertas.'],
      ] },
      { role: 'En contra (Text B + Text A)', sents: [
        ['However, Edith Wright’s experience shows the risks of deciding too early.', 'Sin embargo, la experiencia de Edith Wright muestra los riesgos de decidir demasiado pronto.'],
        ['Having trained as a teacher because of her family, she soon realised the job did not suit her personality, and it took her a decade to find a career in science that made her happy.', 'Tras formarse como profesora por influencia familiar, pronto se dio cuenta de que el trabajo no encajaba con su personalidad, y tardó una década en encontrar una carrera científica que la hiciera feliz.'],
        ['Interestingly, even the hiring advice in Text A recommends considering hard-working fast learners who lack experience.', 'Curiosamente, incluso los consejos de contratación del Texto A recomiendan tener en cuenta a candidatos trabajadores y que aprenden rápido aunque no tengan experiencia.'],
      ] },
      { role: 'Idea propia · solución', sents: [
        ['In my view, what young people need is not an early decision but early exploration: work placements, volunteering and a range of subjects allow them to discover their strengths before specialising.', 'En mi opinión, lo que los jóvenes necesitan no es una decisión temprana, sino explorar pronto: las prácticas, el voluntariado y una variedad de asignaturas les permiten descubrir sus puntos fuertes antes de especializarse.'],
        ['Schools could encourage this through careers fairs and job-shadowing days with local companies.', 'Los institutos podrían fomentarlo con ferias de empleo y jornadas de acompañamiento en empresas locales.'],
      ] },
      { role: 'Conclusión', sents: [
        ['In conclusion, preparing early is valuable only if it keeps doors open rather than closing them.', 'En conclusión, prepararse pronto solo es valioso si mantiene puertas abiertas en lugar de cerrarlas.'],
        ['Only by combining early experience with the freedom to change direction can young people find careers that truly suit them.', 'Solo combinando la experiencia temprana con la libertad de cambiar de rumbo pueden los jóvenes encontrar carreras que de verdad encajen con ellos.'],
      ] },
    ],
    marks: [
      ['one of the most important decisions young people face', 'c1', 'Relativa sin pronombre (“decisions [that] young people face”).'],
      ['the earlier they start preparing, the better', 'c1', 'Comparativa doble: “the + comparativo…, the + comparativo”.'],
      ['While early preparation undoubtedly has advantages', 'c1', 'Concesión con “While…” para introducir la tesis matizada.'],
      ['I would argue that', 'c1', 'Tesis con cautela (would): tono académico.'],
      ['counterproductive', 'voc', 'contraproducente'],
      ['There is a strong case for', 'c1', '“There is a strong case for + -ing” = hay buenos argumentos para…'],
      ['tend to value', 'c1', 'Hedging: “tend to” = suelen.'],
      ['it is often claimed that', 'src', 'Paráfrasis impersonal de la idea de las 10.000 horas (Text A), sin copiarla.'],
      ['Similarly,', 'link', 'Del mismo modo'],
      ['the sports website suggests that', 'src', 'Cita el Text C describiéndolo + verbo de referencia (suggests).'],
      ['build a network of contacts', 'voc', 'crear una red de contactos'],
      ['open doors', 'voc', 'abrir puertas (oportunidades)'],
      ['However,', 'link', 'Sin embargo'],
      ['Edith Wright’s experience shows', 'src', 'Usa el Text B como ejemplo (nombre de la autora).'],
      ['Having trained as a teacher', 'c1', 'Oración de participio perfecto: “Tras haberse formado…”.'],
      ['did not suit her personality', 'voc', 'no encajaba con su personalidad'],
      ['it took her a decade to', 'c1', '“it took + persona + tiempo + to” = tardó…'],
      ['Interestingly,', 'link', 'Curiosamente (introduce un dato que refuerza el argumento)'],
      ['even the hiring advice in Text A recommends', 'src', 'SÍNTESIS: usa el mismo Text A para apoyar la postura contraria.'],
      ['In my view,', 'link', 'En mi opinión'],
      ['what young people need is', 'c1', 'Cleft sentence: “lo que los jóvenes necesitan es…”.'],
      ['not an early decision but early exploration', 'c1', 'Paralelismo “not X but Y”.'],
      ['before specialising', 'c1', 'before + -ing.'],
      ['job-shadowing days', 'voc', 'jornadas de acompañamiento (observar a un profesional en su trabajo)'],
      ['In conclusion,', 'link', 'En conclusión'],
      ['keeps doors open rather than closing them', 'voc', 'mantener puertas abiertas en lugar de cerrarlas (metáfora)'],
      ['Only by combining', 'c1', 'Inversión: Only by + -ing + auxiliar + sujeto (can young people…).'],
    ],
    notes: [
      'Estructura “How far do you agree?”: <b>tesis matizada → a favor → en contra → solución propia → conclusión</b>.',
      'Las tres fuentes aparecen <b>transformadas</b>: ninguna frase copiada y cada una con su verbo (claimed, suggests, shows, recommends).',
      'Truco C1: usar <b>la misma fuente para los dos lados</b> (Text A apoya la experiencia, pero también contrata a gente sin experiencia).',
    ],
  },
);
