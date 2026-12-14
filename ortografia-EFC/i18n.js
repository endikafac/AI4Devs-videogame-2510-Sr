/**
 * Ortografia: interface strings, topic names, tips and lessons in es, en and eu.
 * gl, ca and fr fall back to Spanish (the practice content itself is Spanish or Basque).
 * The Basque texts (eu) are written without a native reviewer and need a fluent reader to check them.
 * Placeholders: {n} {m} {w} {a} {b}.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.OrtografiaI18n = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const UI = {
        es: {
            title: 'Ortografía', sub: 'Practica sin fin: tildes, b/v, g/j, h y más. Primero la regla, luego los ejercicios.',
            contentLang: 'Idioma a practicar', langEs: 'Español', langEu: 'Euskera', level: 'Nivel', levelN: 'Nivel {n}',
            levelNames: '1 ESO,2 ESO,3 ESO,4 ESO,1 Bach,2 Bach', modeLabel: 'Modo', modeRound: 'Ronda de 10', modeEndless: 'Sin fin',
            topicsTitle: 'Elige un tema', mixed: 'Mezcla de temas', learned: 'Mejor: {n} de 3 estrellas', noStars: 'Sin jugar',
            saved: 'Tu progreso se guarda en este dispositivo.', quit: 'Salir', finish: 'Terminar', hint: 'Pista', rule: 'Ver la regla',
            lessonTitle: 'Antes de jugar: la regla', lessonExamples: 'Mira unos ejemplos', lessonRight: 'Bien escrito', lessonWrong: 'Mal escrito',
            lessonStart: 'Practicar', lessonSkip: 'Saltar la regla', backToGame: 'Volver al ejercicio',
            qChoose: '¿Cuál está bien escrita?', qGapWord: 'Completa la palabra', qGapSentence: 'Elige la palabra que encaja', qFix: 'Esta palabra está mal escrita. Escríbela bien.',
            kChoose: 'Elegir', kGap: 'Completar', kFix: 'Corregir', typeHere: 'Escribe aquí', check: 'Comprobar', next: 'Siguiente',
            count: 'Pregunta {n} de {m}', countEndless: 'Pregunta {n}', streak: 'Racha {n}', score: 'Puntos: {n}',
            ok: 'Correcto', ko: 'Incorrecto', okMsg: '¡Correcto!', koMsg: 'No era esa. Lo correcto es «{w}».', almostMsg: 'Casi: fíjate en las tildes. Lo correcto es «{w}».',
            hintTip: 'Pista: {tip}', hintEliminate: 'Quito una opción que no es: «{o}».', hintLetters: 'Empieza por «{l}» y tiene {n} letras.', noMoreHints: 'No hay más pistas.',
            endTitle: 'Ronda terminada', endEndless: 'Has practicado sin fin', endScore: '{a} de {b} puntos en {m} preguntas', mistakes: 'Para repasar', noMistakes: 'Sin fallos. ¡Perfecto!',
            again: 'Otra ronda', home: 'Temas', exhaustedTitle: 'Has visto todo este tema', exhaustedText: 'No queda nada nuevo en esta sesión. Empieza otra vez para mezclar de nuevo.',
            loadError: 'No se pudieron cargar los ejercicios. Vuelve a intentarlo.', basqueNote: 'El contenido en euskera está pendiente de revisión por una persona nativa.',
            ach_or_first: 'Primera ronda', ach_or_perfect: 'Ronda perfecta', ach_or_streak10: 'Racha de 10', ach_or_100: '100 preguntas', ach_or_explorer: 'Explorador de reglas',
        },
        en: {
            title: 'Spelling', sub: 'Endless practice: accents, b/v, g/j, h and more. The rule first, then the exercises.',
            contentLang: 'Language to practise', langEs: 'Spanish', langEu: 'Basque', level: 'Level', levelN: 'Level {n}',
            levelNames: '1 ESO,2 ESO,3 ESO,4 ESO,1 Bach,2 Bach', modeLabel: 'Mode', modeRound: 'Round of 10', modeEndless: 'Endless',
            topicsTitle: 'Pick a topic', mixed: 'Mix of topics', learned: 'Best: {n} of 3 stars', noStars: 'Not played',
            saved: 'Your progress is saved on this device.', quit: 'Quit', finish: 'Finish', hint: 'Hint', rule: 'See the rule',
            lessonTitle: 'Before you play: the rule', lessonExamples: 'Look at some examples', lessonRight: 'Spelled right', lessonWrong: 'Spelled wrong',
            lessonStart: 'Practise', lessonSkip: 'Skip the rule', backToGame: 'Back to the exercise',
            qChoose: 'Which one is spelled right?', qGapWord: 'Complete the word', qGapSentence: 'Pick the word that fits', qFix: 'This word is spelled wrong. Write it right.',
            kChoose: 'Choose', kGap: 'Complete', kFix: 'Fix', typeHere: 'Type here', check: 'Check', next: 'Next',
            count: 'Question {n} of {m}', countEndless: 'Question {n}', streak: 'Streak {n}', score: 'Points: {n}',
            ok: 'Correct', ko: 'Incorrect', okMsg: 'Correct!', koMsg: 'Not that one. The right spelling is “{w}”.', almostMsg: 'Almost: look at the accents. The right spelling is “{w}”.',
            hintTip: 'Hint: {tip}', hintEliminate: 'I remove one that is wrong: “{o}”.', hintLetters: 'It starts with “{l}” and has {n} letters.', noMoreHints: 'No more hints.',
            endTitle: 'Round finished', endEndless: 'You practised without limit', endScore: '{a} of {b} points in {m} questions', mistakes: 'To review', noMistakes: 'No mistakes. Perfect!',
            again: 'Another round', home: 'Topics', exhaustedTitle: 'You have seen this whole topic', exhaustedText: 'There is nothing new left in this session. Start again to mix it up.',
            loadError: 'The exercises could not be loaded. Please try again.', basqueNote: 'The Basque content is waiting for a review by a native speaker.',
            ach_or_first: 'First round', ach_or_perfect: 'Perfect round', ach_or_streak10: 'Streak of 10', ach_or_100: '100 questions', ach_or_explorer: 'Rule explorer',
        },
        eu: {
            title: 'Ortografia', sub: 'Amaigabeko praktika: azentuak, b/v, g/j, h eta gehiago. Lehenengo araua, gero ariketak.',
            contentLang: 'Praktikatzeko hizkuntza', langEs: 'Gaztelania', langEu: 'Euskara', level: 'Maila', levelN: '{n}. maila',
            levelNames: '1 ESO,2 ESO,3 ESO,4 ESO,1 Bach,2 Bach', modeLabel: 'Modua', modeRound: '10eko txanda', modeEndless: 'Amaigabea',
            topicsTitle: 'Aukeratu gai bat', mixed: 'Gaien nahasketa', learned: 'Onena: 3 izarretik {n}', noStars: 'Jokatu gabe',
            saved: 'Zure aurrerapena gailu honetan gordetzen da.', quit: 'Irten', finish: 'Amaitu', hint: 'Pista', rule: 'Ikusi araua',
            lessonTitle: 'Jokatu aurretik: araua', lessonExamples: 'Begiratu adibide batzuk', lessonRight: 'Ondo idatzita', lessonWrong: 'Gaizki idatzita',
            lessonStart: 'Praktikatu', lessonSkip: 'Saltatu araua', backToGame: 'Itzuli ariketara',
            qChoose: 'Zein dago ondo idatzita?', qGapWord: 'Osatu hitza', qGapSentence: 'Aukeratu egokitzen den hitza', qFix: 'Hitz hau gaizki dago idatzita. Idatzi ondo.',
            kChoose: 'Aukeratu', kGap: 'Osatu', kFix: 'Zuzendu', typeHere: 'Idatzi hemen', check: 'Egiaztatu', next: 'Hurrengoa',
            count: '{n}. galdera ({m}tik)', countEndless: '{n}. galdera', streak: 'Segida {n}', score: 'Puntuak: {n}',
            ok: 'Zuzena', ko: 'Okerra', okMsg: 'Zuzena!', koMsg: 'Ez zen hori. Zuzena “{w}” da.', almostMsg: 'Ia: begiratu azentuei. Zuzena “{w}” da.',
            hintTip: 'Pista: {tip}', hintEliminate: 'Oker dagoen bat kentzen dut: “{o}”.', hintLetters: '“{l}” letraz hasten da eta {n} letra ditu.', noMoreHints: 'Ez dago pista gehiago.',
            endTitle: 'Txanda amaitu da', endEndless: 'Mugarik gabe praktikatu duzu', endScore: '{m} galderatan {a} puntu ({b}tik)', mistakes: 'Errepasatzeko', noMistakes: 'Akatsik ez. Bikain!',
            again: 'Beste txanda bat', home: 'Gaiak', exhaustedTitle: 'Gai hau osorik ikusi duzu', exhaustedText: 'Saio honetan ez da ezer berririk geratzen. Hasi berriro nahasteko.',
            loadError: 'Ezin izan dira ariketak kargatu. Saiatu berriro.', basqueNote: 'Euskarazko edukia hiztun natibo batek berrikusi behar du.',
            ach_or_first: 'Lehen txanda', ach_or_perfect: 'Txanda perfektua', ach_or_streak10: '10eko segida', ach_or_100: '100 galdera', ach_or_explorer: 'Arauen esploratzailea',
        },
    };

    // name, emoji, one line tip (hint step 1, never the answer) and the rule lesson of each topic
    const TOPICS = {
        es: {
            tilde: { name: 'Tildes', ico: '´', tip: 'Di la palabra en voz alta, marca dónde cae la fuerza y mira cómo termina.',
                title: 'Las tildes', body: 'Busca la sílaba con más fuerza. Aguda (última sílaba): lleva tilde si acaba en n, s o vocal (camión). Llana (penúltima): lleva tilde si NO acaba en n, s ni vocal (árbol). Esdrújula (antepenúltima): siempre lleva tilde (música). Hiato: la i o la u con fuerza junto a otra vocal llevan tilde (día).' },
            dia: { name: 'Tilde diacrítica', ico: 'Tú', tip: 'Piensa qué hace la palabra en la frase: ¿acompaña a un nombre o está sola?',
                title: 'Tilde diacrítica', body: 'Algunas palabras se escriben igual pero sirven para cosas distintas. La tilde las separa: tú (persona) y tu (de ti); él (persona) y el (artículo); mí y mi; sí y si; té y te; sé y se; más y mas. Y qué, cómo, dónde, cuándo, quién llevan tilde en preguntas y exclamaciones.' },
            hom: { name: 'Suenan igual', ico: 'a ver', tip: 'Cambia la palabra por otra parecida y mira si la frase sigue teniendo sentido.',
                title: 'Palabras que suenan igual', body: 'A ver (mirar) y haber (verbo). Hay (haber), ahí (lugar) y ay (queja). Sino (pero sí) y si no (condición). También (igual) y tan bien (mucho). Hecho (hacer) y echo (echar). Porque (respuesta), por qué (pregunta) y porqué (el motivo).' },
            bv: { name: 'B y V', ico: 'b/v', tip: 'Piensa en palabras de la misma familia o en el final: los verbos en -bir suelen llevar b.',
                title: 'B y V', body: 'La b y la v suenan igual. Pistas: los verbos acabados en -bir llevan b (escribir, subir), salvo hervir, servir y vivir. Fíjate en la familia de palabras: vaca, vecino y volver llevan v. Si dudas, mira la palabra escrita y recuerda su forma.' },
            gj: { name: 'G y J', ico: 'g/j', tip: 'Fíjate en el final de la palabra: -aje, -ger y -gir te dan una pista.',
                title: 'G y J', body: 'Ge y gi suenan como je y ji, pero se escriben con g en muchas palabras (gente, gimnasia, página). Las palabras acabadas en -aje llevan j (viaje, mensaje). Los verbos en -ger y -gir llevan g (coger, elegir). Dibujo y ejército llevan j.' },
            h: { name: 'La H', ico: 'h', tip: 'La h no suena. Piensa si la palabra empieza por hue-, hie-, hosp- o hum-.',
                title: 'La H muda', body: 'La h no suena, así que hay que aprenderla. Llevan h las palabras que empiezan por hue-, hie-, hosp- y hum- (huevo, hielo, hospital, humo). También muchas con h en medio (ahora, prohibir, zanahoria).' },
            lly: { name: 'LL y Y', ico: 'll/y', tip: 'Piensa en palabras de la misma familia: calle y callejón, llave y llavero.',
                title: 'LL y Y', body: 'La ll y la y pueden sonar igual. Se escriben con ll: calle, llave, llevar. Se escriben con y: yema, payaso. Mira la familia de la palabra para recordarlo.' },
            cz: { name: 'C, Z y QU', ico: 'c/z', tip: 'Mira la vocal que viene detrás: a, o, u o e, i.',
                title: 'C, Z y QU', body: 'El sonido de zapato se escribe z delante de a, o y u (zapato, cabeza) y c delante de e y de i (cielo, cerca). El sonido k delante de e y de i se escribe qu (queso).' },
            other: { name: 'Otras reglas', ico: 'm/x', tip: 'Antes de p y de b va m. Y muchas palabras con ex- llevan x.',
                title: 'Otras reglas', body: 'Antes de p y de b se escribe m, nunca n (campo, cambio, siempre, importante). Muchas palabras que empiezan por ex- llevan x (examen, explicar, excelente, extraño).' },
        },
        en: {
            tilde: { name: 'Accents', ico: '´', tip: 'Say the word aloud, mark where the stress falls and look at how it ends.',
                title: 'Accent marks (tildes)', body: 'Find the stressed syllable. Aguda (last syllable): it takes an accent if it ends in n, s or a vowel (camión). Llana (second to last): it takes an accent if it does NOT end in n, s or a vowel (árbol). Esdrújula (third to last): always an accent (música). Hiatus: a strong i or u next to another vowel takes the accent (día).' },
            dia: { name: 'Accent that tells words apart', ico: 'Tú', tip: 'Think about what the word does in the sentence: is it next to a noun or on its own?',
                title: 'The accent that tells words apart', body: 'Some words are spelled the same but do different jobs. The accent tells them apart: tú (you) and tu (your); él (he) and el (the); mí and mi; sí and si; té and te; sé and se; más and mas. Qué, cómo, dónde, cuándo and quién take an accent in questions and exclamations.' },
            hom: { name: 'Sound the same', ico: 'a ver', tip: 'Swap in a similar word and check that the sentence still makes sense.',
                title: 'Words that sound the same', body: 'A ver (to look) and haber (verb). Hay (haber), ahí (place) and ay (a cry). Sino (but) and si no (if not). También (also) and tan bien (so well). Hecho (done) and echo (I throw). Porque (answer), por qué (question) and porqué (the reason).' },
            bv: { name: 'B and V', ico: 'b/v', tip: 'Think of words in the same family or of the ending: verbs ending in -bir usually take b.',
                title: 'B and V', body: 'B and v sound the same. Clues: verbs ending in -bir take b (escribir, subir), except hervir, servir and vivir. Look at word families: vaca, vecino and volver take v. If in doubt, picture the written word.' },
            gj: { name: 'G and J', ico: 'g/j', tip: 'Look at the ending: -aje, -ger and -gir give you a clue.',
                title: 'G and J', body: 'Ge and gi sound like je and ji, but many words are written with g (gente, gimnasia, página). Words ending in -aje take j (viaje, mensaje). Verbs ending in -ger and -gir take g (coger, elegir). Dibujo and ejército take j.' },
            h: { name: 'The silent H', ico: 'h', tip: 'The h is silent. Does the word start with hue-, hie-, hosp- or hum-?',
                title: 'The silent H', body: 'The h makes no sound, so you have to learn it. Words starting with hue-, hie-, hosp- and hum- take h (huevo, hielo, hospital, humo). Many words have an h in the middle (ahora, prohibir, zanahoria).' },
            lly: { name: 'LL and Y', ico: 'll/y', tip: 'Think of words in the same family: calle and callejón, llave and llavero.',
                title: 'LL and Y', body: 'Ll and y can sound the same. With ll: calle, llave, llevar. With y: yema, payaso. Look at the word family to remember.' },
            cz: { name: 'C, Z and QU', ico: 'c/z', tip: 'Look at the vowel after it: a, o, u or e, i.',
                title: 'C, Z and QU', body: 'The sound of zapato is written z before a, o and u (zapato, cabeza) and c before e and i (cielo, cerca). The k sound before e and i is written qu (queso).' },
            other: { name: 'Other rules', ico: 'm/x', tip: 'Before p and b we write m. And many words starting with ex- take x.',
                title: 'Other rules', body: 'Before p and b write m, never n (campo, cambio, siempre, importante). Many words that start with ex- take x (examen, explicar, excelente, extraño).' },
        },
        eu: {
            tilde: { name: 'Azentuak', ico: '´', tip: 'Esan hitza ozen, markatu non dagoen indarra eta begiratu nola amaitzen den.',
                title: 'Azentuak (tildeak)', body: 'Bilatu indar handiena duen silaba. Aguda (azken silaba): n, s edo bokalez amaitzen bada, azentua du (camión). Llana (azken aurrekoa): n, s edo bokalez EZ bada amaitzen, azentua du (árbol). Esdrújula (hirugarrena hasieratik): beti du azentua (música). Hiatoa: beste bokal baten ondoan indarra duen i edo u-k azentua du (día).' },
            dia: { name: 'Azentu diakritikoa', ico: 'Tú', tip: 'Pentsatu zer egiten duen hitzak esaldian: izen baten ondoan dago edo bakarrik?',
                title: 'Azentu diakritikoa', body: 'Hitz batzuk berdin idazten dira baina gauza desberdinetarako balio dute. Azentuak bereizten ditu: tú (pertsona) eta tu (zuregandik); él (pertsona) eta el (artikulua); mí eta mi; sí eta si; té eta te; sé eta se; más eta mas. Qué, cómo, dónde, cuándo eta quién azentuarekin idazten dira galderetan eta harridurazkoetan.' },
            hom: { name: 'Berdin ahoskatzen dira', ico: 'a ver', tip: 'Aldatu hitza antzeko beste batengatik eta begiratu esaldiak zentzua duen.',
                title: 'Berdin ahoskatzen diren hitzak', body: 'A ver (begiratu) eta haber (aditza). Hay (haber), ahí (lekua) eta ay (kexua). Sino (baina) eta si no (baldintza). También (ere) eta tan bien (hain ondo). Hecho (egin) eta echo (bota). Porque (erantzuna), por qué (galdera) eta porqué (arrazoia).' },
            bv: { name: 'B eta V', ico: 'b/v', tip: 'Pentsatu familia bereko hitzetan edo bukaeran: -bir bukaerako aditzek b dute normalean.',
                title: 'B eta V', body: 'B eta v berdin ahoskatzen dira. Pistak: -bir bukaerako aditzek b dute (escribir, subir), hervir, servir eta vivir izan ezik. Begiratu hitzen familiari: vaca, vecino eta volver v-rekin idazten dira.' },
            gj: { name: 'G eta J', ico: 'g/j', tip: 'Begiratu bukaerari: -aje, -ger eta -gir pista dira.',
                title: 'G eta J', body: 'Ge eta gi je eta ji bezala ahoskatzen dira, baina hitz askotan g-rekin idazten dira (gente, gimnasia, página). -aje bukaerako hitzek j dute (viaje, mensaje). -ger eta -gir bukaerako aditzek g dute (coger, elegir). Dibujo eta ejército j-rekin idazten dira.' },
            h: { name: 'H', ico: 'h', tip: 'H ez da ahoskatzen. Hitza hue-, hie-, hosp- edo hum- hasten da?',
                title: 'H isila', body: 'H ez da ahoskatzen, beraz ikasi egin behar da. hue-, hie-, hosp- eta hum- hasiera duten hitzek h dute (huevo, hielo, hospital, humo). Hitz askok h dute erdian (ahora, prohibir, zanahoria).' },
            lly: { name: 'LL eta Y', ico: 'll/y', tip: 'Pentsatu familia bereko hitzetan: calle eta callejón, llave eta llavero.',
                title: 'LL eta Y', body: 'Ll eta y berdin ahoska daitezke. ll-rekin: calle, llave, llevar. y-rekin: yema, payaso. Begiratu hitzaren familiari gogoratzeko.' },
            cz: { name: 'C, Z eta QU', ico: 'c/z', tip: 'Begiratu ondoren datorren bokalari: a, o, u edo e, i.',
                title: 'C, Z eta QU', body: 'zapato-ren soinua z idazten da a, o eta u aurrean (zapato, cabeza) eta c e eta i aurrean (cielo, cerca). e eta i aurreko k soinua qu idazten da (queso).' },
            other: { name: 'Beste arau batzuk', ico: 'm/x', tip: 'p eta b aurretik m idazten da. Eta ex- hasiera duten hitz askok x dute.',
                title: 'Beste arau batzuk', body: 'p eta b aurretik m idazten da, ez inoiz n (campo, cambio, siempre, importante). ex- hasiera duten hitz askok x dute (examen, explicar, excelente, extraño).' },
        },
    };

    // Basque practice topic (content language eu)
    const EU_TOPIC = {
        es: { name: 'Ortografía en euskera', ico: 'tx', tip: 'Piensa en cómo se escribe el sonido: tx, tz, h, z y las terminaciones -ko y -go.',
            title: 'Ortografía en euskera', body: 'El sonido /tx/ se escribe tx (etxe, txakur). La h se escribe en palabras como hitz, hiru, hamar. Tras vocal se usa -ko (Donostiako) y tras n se usa -go (hemengo). Contenido pendiente de revisión por una persona nativa.' },
        en: { name: 'Basque spelling', ico: 'tx', tip: 'Think how the sound is written: tx, tz, h, z and the endings -ko and -go.',
            title: 'Basque spelling', body: 'The sound /tx/ is written tx (etxe, txakur). The h is written in words like hitz, hiru, hamar. After a vowel use -ko (Donostiako) and after n use -go (hemengo). This content is waiting for a review by a native speaker.' },
        eu: { name: 'Euskal ortografia', ico: 'tx', tip: 'Pentsatu soinua nola idazten den: tx, tz, h, z eta -ko eta -go bukaerak.',
            title: 'Euskal ortografia', body: '/tx/ soinua tx idazten da (etxe, txakur). H hitz hauetan idazten da: hitz, hiru, hamar. Bokal baten ondoren -ko erabiltzen da (Donostiako) eta n baten ondoren -go (hemengo). Eduki hau hiztun natibo batek berrikusi behar du.' },
    };
    Object.keys(EU_TOPIC).forEach(l => { TOPICS[l].eu = EU_TOPIC[l]; });

    const LANGS = Object.keys(UI);
    const lang = l => { const c = String(l || 'es').slice(0, 2); return UI[c] ? c : 'es'; };
    const fmt = (s, vars) => String(s).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
    function t(l, key, vars) { const d = UI[lang(l)]; return fmt(d[key] != null ? d[key] : UI.es[key], vars); }
    function topic(l, id) { return TOPICS[lang(l)][id] || TOPICS.es[id]; }

    return { UI, TOPICS, LANGS, lang, fmt, t, topic };
}));
