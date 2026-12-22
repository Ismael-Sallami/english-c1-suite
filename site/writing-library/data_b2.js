/*
 * Respuestas de nivel B2 escritas para esta biblioteca, con errores típicos de hispanohablantes.
 * Comparten consigna con un modelo C1 para poder ponerlas lado a lado en «Comparar».
 */
window.WRITINGS.push(
  {
    id: 'b2-forum-tracking', task: 1, type: 'forum', origin: 'b2',
    title: 'Internet tracking (B2)', prompt: PROMPT_FORUM_MAXINE,
    paras: [
      { role: 'Opinión', sents: [
        ['I am agree with Maxine.', 'Estoy de acuerdo con Maxine.'],
        ['The companies know everything about us and this is very bad for the people.', 'Las empresas lo saben todo sobre nosotros y esto es muy malo para la gente.'],
      ] },
      { role: 'Argumento', sents: [
        ['For example, when I search a pair of shoes, after I see shoes in all the pages.', 'Por ejemplo, cuando busco unos zapatos, después veo zapatos en todas las páginas.'],
        ['It is a bit scary because you don’t know who is watching you.', 'Da un poco de miedo porque no sabes quién te está vigilando.'],
      ] },
      { role: 'Cierre', sents: [
        ['In conclusion, I think that we should to be careful with the information that we share.', 'En conclusión, creo que deberíamos tener cuidado con la información que compartimos.'],
      ] },
    ],
    marks: [
      ['I am agree', 'err', '“Agree” es un verbo: no lleva “be”.', 'I agree'],
      ['The companies', 'err', 'En general, sin artículo.', 'Companies'],
      ['the people', 'err', 'En general, sin artículo.', 'people'],
      ['search a pair of shoes', 'err', 'search = registrar; buscar algo = search FOR.', 'search for a pair of shoes'],
      ['after I see', 'err', '“After” necesita algo detrás; como adverbio usa “then” o “afterwards”.', 'I then see'],
      ['in all the pages', 'err', 'Con páginas web se usa “on”.', 'on every page'],
      ['a bit scary', 'voc', 'da un poco de miedo (registro adecuado para un foro)'],
      ['In conclusion,', 'link', 'Correcto, pero demasiado formal para un foro de 70 palabras.'],
      ['should to be', 'err', 'Los modales van seguidos del infinitivo sin “to”.', 'should be'],
    ],
    notes: [
      'No contesta a la profesora: solo responde a Maxine, y la consigna pide <b>las dos cosas</b>.',
      'El ejemplo de los zapatos es bueno, pero no explica <b>qué daño</b> causa.',
      'Las frases son casi todas simples. Para C1 hacen falta matices como “what matters is how the data is used”.',
    ],
  },
  {
    id: 'b2-email-cafeteria', task: 1, type: 'email', origin: 'b2',
    title: 'Cafeteria feedback (B2)', prompt: PROMPT_EMAIL_CAFETERIA,
    paras: [
      { role: 'Saludo', sents: [['Hi Mrs Sanders,', 'Hola, Sra. Sanders:']] },
      { role: 'Bullet 1 · comodidad', sents: [
        ['I like the new cafeteria because it is big and the chairs are very comfortables.', 'Me gusta la cafetería nueva porque es grande y las sillas son muy cómodas.'],
        ['But there is a lot of noise.', 'Pero hay mucho ruido.'],
      ] },
      { role: 'Bullet 2 · menú', sents: [
        ['About the menu, maybe you can put more vegetables.', 'Sobre el menú, quizá puede poner más verduras.'],
        ['Maybe you can also put fruit, because now there are only cakes and I think it is not healthy.', 'Quizá también puede poner fruta, porque ahora solo hay pasteles y creo que no es sano.'],
      ] },
      { role: 'Despedida', sents: [['I wait your answer.', 'Espero su respuesta.'], ['Bye, Alex', 'Adiós, Alex']] },
    ],
    marks: [
      ['very comfortables', 'err', 'Los adjetivos no tienen plural en inglés.', 'very comfortable'],
      ['But there is', 'link', 'Empezar con “But” es informal. Une las ideas: “although it can be noisy”.'],
      ['About the menu', 'link', 'Se entiende; más natural: “As for the menu”.'],
      ['maybe you can put', 'voc', 'Sugerencia brusca y “put” es muy básico: “it would be great if you could offer…”.'],
      ['I think it is not healthy', 'err', 'La negación va en el verbo principal.', 'I don’t think it is healthy'],
      ['I wait your answer', 'err', 'Esperar una respuesta = look forward to.', 'I look forward to hearing from you'],
      ['Bye, Alex', 'err', 'Demasiado informal para el personal del centro.', 'Kind regards, Alex'],
    ],
    notes: [
      'Cubre los dos puntos: por contenido es un B2 sólido.',
      'Repite “maybe you can put”: con <b>una sola estructura de sugerencia</b> no se llega a C1.',
      'El registro baila: “Mrs Sanders” es formal, pero “Hi” y “Bye” no.',
    ],
  },
  {
    id: 'b2-chat-mia', task: 1, type: 'chat', origin: 'b2',
    title: 'Newspaper or website? (B2)', prompt: PROMPT_CHAT_MIA,
    paras: [
      { role: 'Responde a Mia', sents: [
        ['Hi Mia! I think you have reason, a website is better than a newspaper.', '¡Hola, Mia! Creo que tienes razón, una web es mejor que un periódico.'],
        ['Nowadays the young people use the phone for all.', 'Hoy en día los jóvenes usan el móvil para todo.'],
      ] },
      { role: 'Bullet 2 · qué incluir', sents: [
        ['We can include news of the school, photos and informations about the sports teams.', 'Podemos incluir noticias del instituto, fotos e información sobre los equipos deportivos.'],
        ['Also I would like to make a section with jokes.', 'También me gustaría hacer una sección de chistes.'],
      ] },
      { role: 'Cierre al grupo', sents: [['What do you think?', '¿Qué os parece?']] },
    ],
    marks: [
      ['you have reason', 'err', 'Calco del español.', 'you’re right'],
      ['the young people', 'err', 'En general, sin artículo.', 'young people'],
      ['for all', 'err', 'Para todo = for everything.', 'for everything'],
      ['news of the school', 'err', 'Más natural con el nombre delante.', 'school news'],
      ['informations', 'err', 'Incontable.', 'information'],
      ['Also I would like', 'err', '“Also” va entre el sujeto y el verbo.', 'I’d also like'],
      ['What do you think?', 'c1', 'Buen cierre: invita al grupo a responder.'],
    ],
    notes: [
      'Responde a Mia por su nombre y cierra con una pregunta: buena interacción.',
      'Le da la razón <b>sin aportar nada nuevo</b>. El modelo C1 propone un punto medio.',
      'Lista ideas, pero no explica por qué interesarían a los lectores.',
    ],
  },
  {
    id: 'b2-essay-career', task: 2, type: 'essay', origin: 'b2',
    title: 'Preparing for a career early (B2)', prompt: PROMPT_CAREER,
    paras: [
      { role: 'Intro', sents: [
        ['Nowadays, the career is a very important topic for young people.', 'Hoy en día, la carrera profesional es un tema muy importante para los jóvenes.'],
        ['In this essay I will talk about if it is good to prepare early.', 'En este ensayo hablaré sobre si es bueno prepararse pronto.'],
      ] },
      { role: 'A favor (Text A + Text C)', sents: [
        ['On the one hand, it is good to start early because you have more experience.', 'Por un lado, es bueno empezar pronto porque tienes más experiencia.'],
        ['Text A says that experts need ten thousand hours of practice.', 'El Texto A dice que los expertos necesitan diez mil horas de práctica.'],
        ['Text C says that athletes must begin early too.', 'El Texto C dice que los deportistas también deben empezar pronto.'],
        ['So if you want to be good in something, you need a lot of time.', 'Así que, si quieres ser bueno en algo, necesitas mucho tiempo.'],
      ] },
      { role: 'En contra (Text B)', sents: [
        ['On the other hand, you can make a mistake.', 'Por otro lado, te puedes equivocar.'],
        ['In Text B, Edith was teacher but she didn’t like it, so she changed her job and now she is scientist.', 'En el Texto B, Edith era profesora pero no le gustaba, así que cambió de trabajo y ahora es científica.'],
        ['This depends of the person.', 'Esto depende de la persona.'],
        ['My cousin, for example, studied law and now he works in a bank and he is happy.', 'Mi primo, por ejemplo, estudió Derecho y ahora trabaja en un banco y está contento.'],
      ] },
      { role: 'Conclusión', sents: [
        ['In conclusion, there are good things and bad things.', 'En conclusión, hay cosas buenas y cosas malas.'],
        ['In my opinion, it is good to prepare early but you can change later if you don’t like your job.', 'En mi opinión, es bueno prepararse pronto, pero puedes cambiar después si no te gusta tu trabajo.'],
      ] },
    ],
    marks: [
      ['the career is', 'err', 'Idea general: sin artículo y mejor en plural.', 'careers are'],
      ['talk about if', 'err', 'Tras preposición se usa “whether”; en un essay, “discuss whether”.', 'discuss whether'],
      ['On the one hand', 'link', 'Por un lado (correcto, muy visto)'],
      ['Text A says that', 'src', 'Usa la fuente, pero “says” se repite. Alterna: claims, points out, suggests.'],
      ['Text C says that', 'src', 'Segunda fuente yuxtapuesta: falta relacionarla con la primera (“Similarly, …”).'],
      ['good in something', 'err', 'good AT.', 'good at something'],
      ['was teacher', 'err', 'Las profesiones llevan artículo.', 'was a teacher'],
      ['didn’t like', 'err', 'En un essay formal no se contrae.', 'did not like'],
      ['she is scientist', 'err', 'Las profesiones llevan artículo.', 'she is a scientist'],
      ['depends of', 'err', 'depend ON.', 'depends on'],
      ['good things and bad things', 'voc', 'Demasiado vago: “both benefits and drawbacks”.'],
      ['don’t like', 'err', 'En un essay formal no se contrae.', 'do not like'],
    ],
    notes: [
      'La introducción anuncia el tema, pero <b>no toma postura</b>. La consigna pregunta “How far do you agree?”.',
      'Usa las tres fuentes, una detrás de otra, sin <b>combinarlas</b>.',
      'Se queda corto: la tarea pide unas 250 palabras.',
      'El ejemplo del primo es una idea propia, pero no se conecta con el argumento.',
    ],
  },
);
