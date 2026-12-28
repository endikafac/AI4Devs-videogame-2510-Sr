/**
 * Ordena la frase: interface strings, topic names, tips and lessons in es, en and eu.
 * gl, ca and fr fall back to Spanish (the practice content itself is Spanish, English or Basque).
 * The Basque texts (eu) are written without a native reviewer and need a fluent reader to check them.
 * Placeholders: {n} {m} {w} {a} {b}.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.OrdenaFraseI18n = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const UI = {
        es: {
            title: 'Ordena la frase', sub: 'Practica sin fin el orden de las palabras. Primero la idea, luego los ejercicios.',
            contentLang: 'Idioma a practicar', langEs: 'Español', langEn: 'Inglés', langEu: 'Euskera', level: 'Nivel', levelN: 'Nivel {n}',
            levelNames: 'Muy fácil,Fácil,Normal,Medio,Difícil,Reto', modeLabel: 'Modo', modeRound: 'Ronda de 10', modeEndless: 'Sin fin',
            topicsTitle: 'Elige un tema', mixed: 'Mezcla de temas', learned: 'Mejor: {n} de 3 estrellas', noStars: 'Sin jugar',
            saved: 'Tu progreso se guarda en este dispositivo.', quit: 'Salir', finish: 'Terminar', hint: 'Pista', rule: 'Ver la idea',
            lessonExamples: 'Mira unos ejemplos', lessonStart: 'Practicar', backToGame: 'Volver al ejercicio',
            question: 'Pon las palabras en orden para formar una frase.', kind: 'Ordenar',
            lineLabel: 'Tu frase', bankLabel: 'Palabras para ordenar', emptyLine: 'Toca una palabra para ponerla aquí',
            howTo: 'Toca o arrastra las palabras. Con el teclado: Intro pone o quita una palabra, y las flechas izquierda y derecha mueven la palabra de tu frase.',
            check: 'Comprobar', clear: 'Empezar de nuevo', next: 'Siguiente',
            count: 'Frase {n} de {m}', countEndless: 'Frase {n}', streak: 'Racha {n}', score: 'Puntos: {n}',
            ok: 'Correcto', ko: 'Incorrecto', okMsg: '¡Muy bien, la frase está en orden!', koMsg: 'Casi. La frase correcta es «{w}».', altMsg: 'Esta frase también es válida: el orden puede cambiar. La que traía el juego es «{w}».',
            tileOk: 'bien colocada', tileKo: 'mal colocada',
            hintTip: 'Pista: {tip}', hintNext: 'La palabra {n} es «{w}».', hintNextFix: 'En el lugar {n} va «{w}».', hintDone: 'La frase ya está completa, pulsa Comprobar.', noMoreHints: 'No hay más pistas.',
            placedMsg: 'Puesta «{w}», lugar {n} de {m}.', removedMsg: 'Quitada «{w}».', movedMsg: '«{w}» pasa al lugar {n}.', cleared: 'Frase vacía.',
            endTitle: 'Ronda terminada', endEndless: 'Has practicado sin fin', endScore: '{a} de {b} puntos en {m} frases', mistakes: 'Para repasar', noMistakes: 'Sin fallos. ¡Perfecto!',
            again: 'Otra ronda', home: 'Temas', exhaustedTitle: 'Has visto todo este tema', exhaustedText: 'No queda nada nuevo en esta sesión. Empieza otra vez para mezclar de nuevo.',
            loadError: 'No se pudieron cargar los ejercicios. Vuelve a intentarlo.', basqueNote: 'El contenido en euskera está pendiente de revisión por una persona nativa.',
            ach_of_first: 'Primera ronda', ach_of_perfect: 'Ronda perfecta', ach_of_streak10: 'Racha de 10', ach_of_100: '100 frases', ach_of_explorer: 'Explorador de frases',
        },
        en: {
            title: 'Sentence order', sub: 'Endless practice of word order. The idea first, then the exercises.',
            contentLang: 'Language to practise', langEs: 'Spanish', langEn: 'English', langEu: 'Basque', level: 'Level', levelN: 'Level {n}',
            levelNames: 'Very easy,Easy,Normal,Medium,Hard,Challenge', modeLabel: 'Mode', modeRound: 'Round of 10', modeEndless: 'Endless',
            topicsTitle: 'Pick a topic', mixed: 'Mix of topics', learned: 'Best: {n} of 3 stars', noStars: 'Not played',
            saved: 'Your progress is saved on this device.', quit: 'Quit', finish: 'Finish', hint: 'Hint', rule: 'See the idea',
            lessonExamples: 'Look at some examples', lessonStart: 'Practise', backToGame: 'Back to the exercise',
            question: 'Put the words in order to make a sentence.', kind: 'Put in order',
            lineLabel: 'Your sentence', bankLabel: 'Words to put in order', emptyLine: 'Tap a word to put it here',
            howTo: 'Tap or drag the words. With the keyboard: Enter adds or removes a word, and the left and right arrows move the word in your sentence.',
            check: 'Check', clear: 'Start again', next: 'Next',
            count: 'Sentence {n} of {m}', countEndless: 'Sentence {n}', streak: 'Streak {n}', score: 'Points: {n}',
            ok: 'Correct', ko: 'Incorrect', okMsg: 'Well done, the sentence is in order!', koMsg: 'Almost. The right sentence is "{w}".', altMsg: 'This sentence is also right: the order can change. The one in the game was "{w}".',
            tileOk: 'in the right place', tileKo: 'in the wrong place',
            hintTip: 'Hint: {tip}', hintNext: 'Word {n} is "{w}".', hintNextFix: 'Place {n} takes "{w}".', hintDone: 'The sentence is complete, press Check.', noMoreHints: 'No more hints.',
            placedMsg: 'Added "{w}", place {n} of {m}.', removedMsg: 'Removed "{w}".', movedMsg: '"{w}" moves to place {n}.', cleared: 'Empty sentence.',
            endTitle: 'Round finished', endEndless: 'You practised without end', endScore: '{a} of {b} points in {m} sentences', mistakes: 'To review', noMistakes: 'No mistakes. Perfect!',
            again: 'Another round', home: 'Topics', exhaustedTitle: 'You have seen this whole topic', exhaustedText: 'Nothing new is left in this session. Start again to shuffle once more.',
            loadError: 'The exercises could not be loaded. Try again.', basqueNote: 'The Basque content is waiting for a review by a native speaker.',
            ach_of_first: 'First round', ach_of_perfect: 'Perfect round', ach_of_streak10: 'Streak of 10', ach_of_100: '100 sentences', ach_of_explorer: 'Sentence explorer',
        },
        eu: {
            title: 'Ordenatu esaldia', sub: 'Hitzen ordenaren amaigabeko praktika. Lehenengo ideia, gero ariketak.',
            contentLang: 'Praktikatzeko hizkuntza', langEs: 'Gaztelania', langEn: 'Ingelesa', langEu: 'Euskara', level: 'Maila', levelN: '{n}. maila',
            levelNames: 'Oso erraza,Erraza,Arrunta,Ertaina,Zaila,Erronka', modeLabel: 'Modua', modeRound: '10eko erronda', modeEndless: 'Amaigabea',
            topicsTitle: 'Aukeratu gai bat', mixed: 'Gaien nahasketa', learned: 'Onena: 3 izarretik {n}', noStars: 'Jokatu gabe',
            saved: 'Zure aurrerapena gailu honetan gordetzen da.', quit: 'Irten', finish: 'Amaitu', hint: 'Pista', rule: 'Ikusi ideia',
            lessonExamples: 'Begiratu adibide batzuk', lessonStart: 'Praktikatu', backToGame: 'Itzuli ariketara',
            question: 'Jarri hitzak ordenan esaldi bat egiteko.', kind: 'Ordenatu',
            lineLabel: 'Zure esaldia', bankLabel: 'Ordenatzeko hitzak', emptyLine: 'Ukitu hitz bat hemen jartzeko',
            howTo: 'Ukitu edo arrastatu hitzak. Teklatuarekin: Sartu teklak hitz bat jarri edo kentzen du, eta ezkerreko eta eskuineko geziek zure esaldiko hitza mugitzen dute.',
            check: 'Egiaztatu', clear: 'Hasi berriro', next: 'Hurrengoa',
            count: '{n}. esaldia / {m}', countEndless: '{n}. esaldia', streak: '{n}ko bolada', score: 'Puntuak: {n}',
            ok: 'Zuzena', ko: 'Okerra', okMsg: 'Oso ondo, esaldia ordenan dago!', koMsg: 'Ia-ia. Esaldi zuzena hau da: «{w}».', altMsg: 'Esaldi hau ere zuzena da: ordena alda daiteke. Jokoak zuen esaldia hau zen: «{w}».',
            tileOk: 'leku onean', tileKo: 'leku txarrean',
            hintTip: 'Pista: {tip}', hintNext: '{n}. hitza «{w}» da.', hintNextFix: '{n}. lekuan «{w}» doa.', hintDone: 'Esaldia osatuta dago, sakatu Egiaztatu.', noMoreHints: 'Ez dago pista gehiago.',
            placedMsg: '«{w}» jarrita, {n}. lekua {m} artetik.', removedMsg: '«{w}» kenduta.', movedMsg: '«{w}» {n}. lekura doa.', cleared: 'Esaldi hutsa.',
            endTitle: 'Erronda amaituta', endEndless: 'Amaierarik gabe praktikatu duzu', endScore: '{b} puntutik {a}, {m} esaldi', mistakes: 'Berrikusteko', noMistakes: 'Akatsik gabe. Bikain!',
            again: 'Beste erronda bat', home: 'Gaiak', exhaustedTitle: 'Gai hau osorik ikusi duzu', exhaustedText: 'Ez da ezer berririk geratzen saio honetan. Hasi berriro berriz nahasteko.',
            loadError: 'Ezin izan dira ariketak kargatu. Saiatu berriro.', basqueNote: 'Euskarazko edukia hiztun natibo batek berrikusteko dago.',
            ach_of_first: 'Lehen erronda', ach_of_perfect: 'Erronda perfektua', ach_of_streak10: '10eko bolada', ach_of_100: '100 esaldi', ach_of_explorer: 'Esaldi esploratzailea',
        },
    };

    // Topic texts per interface language. Ids: svo, adj, q (es, en) and sov, adj, q (eu).
    const TOPICS = {
        es: {
            svo: { name: 'Quién hace qué', ico: 'S+V', tip: 'Empieza por quién hace la acción, luego va lo que hace.',
                title: 'Quién hace qué', body: 'Una frase sencilla en español y en inglés suele ir en este orden: primero QUIÉN (el sujeto), luego QUÉ HACE (el verbo) y al final el resto (qué, dónde, cuándo). Ejemplo: Ana (quién) bebe (qué hace) agua (qué). Palabras como hoy, en casa o por la tarde se pueden mover al principio o al final.' },
            sov: { name: 'El verbo al final', ico: 'V', tip: 'En euskera el verbo va al final de la frase.',
                title: 'El verbo al final', body: 'En euskera el verbo suele ir al final de la frase. Primero quién hace la acción, luego el resto y al final el verbo: Amak (la madre) ogia (el pan) jaten du (come). Contenido pendiente de revisión por una persona nativa.' },
            adj: { name: 'Con adjetivos', ico: 'Adj', tip: 'El adjetivo dice cómo es el nombre y va junto a él.',
                title: 'Con adjetivos', body: 'El adjetivo dice cómo es algo (grande, rojo, nuevo) y va pegado al nombre. En español suele ir detrás: un perro negro. En inglés va delante: a black dog. En euskera va detrás: txakur beltza.' },
            q: { name: 'Preguntas', ico: '?', tip: 'Empieza por la palabra que pregunta: qué, dónde, cuándo, quién.',
                title: 'Preguntas', body: 'Una pregunta suele empezar con la palabra que pregunta (qué, dónde, cuándo, por qué, cuántos), seguida del verbo. En español: ¿Dónde vives? En inglés se usa un verbo ayudante: Where do you live? En euskera: Non bizi zara?' },
        },
        en: {
            svo: { name: 'Who does what', ico: 'S+V', tip: 'Start with who does the action, then what they do.',
                title: 'Who does what', body: 'A simple sentence in English and Spanish usually goes in this order: WHO (the subject), then WHAT THEY DO (the verb) and last the rest (what, where, when). Example: Ana (who) drinks (does) water (what). Words like today, at home or in the evening can move to the start or the end.' },
            sov: { name: 'The verb at the end', ico: 'V', tip: 'In Basque the verb goes at the end of the sentence.',
                title: 'The verb at the end', body: 'In Basque the verb usually goes at the end of the sentence. First who does the action, then the rest and last the verb: Amak (the mother) ogia (the bread) jaten du (eats). This content is waiting for a review by a native speaker.' },
            adj: { name: 'With adjectives', ico: 'Adj', tip: 'The adjective says what the noun is like and stays next to it.',
                title: 'With adjectives', body: 'An adjective says what something is like (big, red, new) and stays next to the noun. In English it goes before: a black dog. In Spanish it usually goes after: un perro negro. In Basque it goes after: txakur beltza.' },
            q: { name: 'Questions', ico: '?', tip: 'Start with the question word: what, where, when, who.',
                title: 'Questions', body: 'A question usually starts with the question word (what, where, when, why, how many) followed by the verb. In English a helper verb is used: Where do you live? In Spanish: ¿Dónde vives? In Basque: Non bizi zara?' },
        },
        eu: {
            svo: { name: 'Nork zer egiten du', ico: 'S+V', tip: 'Hasi ekintza nork egiten duenarekin, gero zer egiten duen.',
                title: 'Nork zer egiten du', body: 'Gaztelaniaz eta ingelesez esaldi sinple batek ordena hau izaten du: lehenengo NORK (subjektua), gero ZER EGITEN DUEN (aditza) eta azkenean gainerakoa (zer, non, noiz). Adibidea: Ana (nork) bebe (zer egiten duen) agua (zer). Gaur, etxean edo arratsaldean bezalako hitzak hasierara edo amaierara mugi daitezke.' },
            sov: { name: 'Aditza amaieran', ico: 'V', tip: 'Euskaraz aditza esaldiaren amaieran doa.',
                title: 'Aditza amaieran', body: 'Euskaraz aditza esaldiaren amaieran joan ohi da. Lehenengo ekintza nork egiten duen, gero gainerakoa eta azkenean aditza: Amak ogia jaten du. Eduki hau hiztun natibo batek berrikusteko dago.' },
            adj: { name: 'Adjektiboekin', ico: 'Adj', tip: 'Adjektiboak izena nolakoa den esaten du eta haren ondoan doa.',
                title: 'Adjektiboekin', body: 'Adjektiboak zerbait nolakoa den esaten du (handia, gorria, berria) eta izenaren ondoan doa. Euskaraz atzetik doa: txakur beltza. Ingelesez aurretik: a black dog. Gaztelaniaz normalean atzetik: un perro negro.' },
            q: { name: 'Galderak', ico: '?', tip: 'Hasi galdera-hitzarekin: zer, non, noiz, nor.',
                title: 'Galderak', body: 'Galdera normalean galdera-hitzarekin hasten da (zer, non, noiz, zergatik, zenbat) eta aditzarekin jarraitzen du. Euskaraz: Non bizi zara? Gaztelaniaz: ¿Dónde vives? Ingelesez laguntzaile bat erabiltzen da: Where do you live?' },
        },
    };

    const LANGS = Object.keys(UI);
    const lang = l => { const c = String(l || 'es').slice(0, 2); return UI[c] ? c : 'es'; };
    const fmt = (s, vars) => String(s).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
    function t(l, key, vars) { const d = UI[lang(l)]; return fmt(d[key] != null ? d[key] : UI.es[key], vars); }
    function topic(l, id) { const d = TOPICS[lang(l)]; return d[id] || TOPICS.es[id]; }

    return { UI, TOPICS, LANGS, lang, fmt, t, topic };
}));
