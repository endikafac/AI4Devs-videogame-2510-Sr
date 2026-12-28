/**
 * Ahorcado: interface strings and the learn-first lesson in es, en and eu.
 * gl, ca and fr fall back to Spanish. The Basque texts (eu) are written without a native reviewer and
 * need a fluent reader to check them. Placeholders: {n} {m} {w} {l} {a} {b} {t}.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.AhorcadoI18n = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const UI = {
        es: {
            title: 'Ahorcado', sub: 'Adivina la palabra letra a letra antes de quedarte sin vidas. Practica vocabulario sin fin.',
            contentLang: 'Idioma de las palabras', langEs: 'Español', langEn: 'Inglés', langEu: 'Euskera',
            level: 'Nivel', levelNames: 'Cortas,Medianas,Largas', modeLabel: 'Modo', modeRound: 'Ronda de 8', modeEndless: 'Sin fin',
            topicsTitle: 'Elige un tema', mixed: 'Mezcla de temas', learned: 'Mejor: {n} de 3 estrellas', noStars: 'Sin jugar',
            saved: 'Tu progreso se guarda en este dispositivo.', quit: 'Salir', finish: 'Terminar', hint: 'Pista', howto: 'Cómo se juega',
            lessonTitle: 'Antes de jugar: cómo se juega', lessonExamples: 'Mira unas palabras de este tema', lessonStart: 'Jugar', backToGame: 'Volver al juego',
            lessonBody: 'Hay una palabra escondida: cada hueco es una letra. Elige una letra. Si está en la palabra, aparece en su sitio. Si no está, pierdes una vida y el dibujo avanza. Ganas si completas la palabra antes de quedarte sin vidas.',
            tipsTitle: 'Trucos para ganar',
            tip1: 'Empieza por las vocales: a, e, i, o, u salen en casi todas las palabras.',
            tip2: 'Después prueba las letras más usadas: en español r, s, n, l, t, d; en inglés t, n, s, r, h.',
            tip3: 'Mira el tema y el dibujo: te dicen de qué cosa se trata.',
            tip4: 'Si te atascas, usa una pista: la primera te da el significado y la segunda te regala una letra.',
            tip5: 'En español, las tildes no cuentan: la a vale para a y para á.',
            lessonWord: 'Palabra de ejemplo: {w} ({t})',
            kClassic: 'Clásica', kVowels: 'Con vocales', kBlind: 'A ciegas',
            qClassic: 'Adivina la palabra', qVowels: 'Las vocales ya están. Adivina la palabra', qBlind: 'Sin dibujo. Adivina la palabra',
            topicIs: 'Tema: {t}', count: 'Palabra {n} de {m}', countEndless: 'Palabra {n}', streak: 'Racha {n}', lives: 'Vidas: {n} de {m}',
            wordLabel: 'Palabra con {n} letras', letterMissing: 'letra oculta', picked: 'Letras usadas', keyboard: 'Letras', keyHit: 'está', keyMiss: 'no está', typeHint: 'También puedes escribir las letras con el teclado.',
            figure: 'Dibujo del ahorcado, errores: {n} de {m}', hit: 'Sí, hay {l}.', miss: 'No hay {l}. Pierdes una vida.', again: 'Otra ronda', repeated: 'Ya probaste la {l}.',
            hintMeaning: 'Pista: significa «{w}».', hintLetter: 'Pista: te regalo la letra {l}.', noMoreHints: 'No hay más pistas.',
            won: '¡Lo conseguiste! La palabra es «{w}».', lost: 'Te quedaste sin vidas. La palabra era «{w}».', next: 'Siguiente palabra', last: 'Ver resultado',
            endTitle: 'Ronda terminada', endEndless: 'Has practicado sin fin', endScore: '{a} de {b} puntos en {m} palabras', mistakes: 'Palabras para repasar', noMistakes: 'No has perdido ninguna. ¡Perfecto!',
            home: 'Temas', exhaustedTitle: 'Has visto todas las palabras', exhaustedText: 'No queda ninguna palabra nueva en esta sesión. Empieza otra vez para mezclar de nuevo.',
            loadError: 'No se pudieron cargar las palabras. Vuelve a intentarlo.', basqueNote: 'Hay pocas palabras en euskera y están pendientes de revisión por una persona nativa.',
            ach_ah_first: 'Primera palabra', ach_ah_perfect: 'Ronda perfecta', ach_ah_streak5: 'Racha de 5', ach_ah_50: '50 palabras', ach_ah_explorer: 'Explorador de temas',
        },
        en: {
            title: 'Hangman', sub: 'Guess the word letter by letter before you run out of lives. Endless vocabulary practice.',
            contentLang: 'Language of the words', langEs: 'Spanish', langEn: 'English', langEu: 'Basque',
            level: 'Level', levelNames: 'Short,Medium,Long', modeLabel: 'Mode', modeRound: 'Round of 8', modeEndless: 'Endless',
            topicsTitle: 'Pick a topic', mixed: 'Mix of topics', learned: 'Best: {n} of 3 stars', noStars: 'Not played',
            saved: 'Your progress is saved on this device.', quit: 'Quit', finish: 'Finish', hint: 'Hint', howto: 'How to play',
            lessonTitle: 'Before you play: how it works', lessonExamples: 'Look at some words of this topic', lessonStart: 'Play', backToGame: 'Back to the game',
            lessonBody: 'A word is hidden: each blank is a letter. Pick a letter. If it is in the word, it appears in its place. If not, you lose a life and the drawing grows. You win when you complete the word before you run out of lives.',
            tipsTitle: 'Tips to win',
            tip1: 'Start with the vowels: a, e, i, o, u are in almost every word.',
            tip2: 'Then try the most common letters: in English t, n, s, r, h; in Spanish r, s, n, l, t, d.',
            tip3: 'Look at the topic and the picture: they tell you what kind of thing it is.',
            tip4: 'If you are stuck, use a hint: the first gives the meaning and the second gives you a letter.',
            tip5: 'In Spanish, accents do not count: the letter a works for a and for á.',
            lessonWord: 'Example word: {w} ({t})',
            kClassic: 'Classic', kVowels: 'With vowels', kBlind: 'Blind',
            qClassic: 'Guess the word', qVowels: 'The vowels are given. Guess the word', qBlind: 'No picture. Guess the word',
            topicIs: 'Topic: {t}', count: 'Word {n} of {m}', countEndless: 'Word {n}', streak: 'Streak {n}', lives: 'Lives: {n} of {m}',
            wordLabel: 'Word with {n} letters', letterMissing: 'hidden letter', picked: 'Letters used', keyboard: 'Letters', keyHit: 'in the word', keyMiss: 'not in the word', typeHint: 'You can also type the letters on your keyboard.',
            figure: 'Hangman drawing, mistakes: {n} of {m}', hit: 'Yes, there is {l}.', miss: 'There is no {l}. You lose a life.', again: 'Another round', repeated: 'You already tried {l}.',
            hintMeaning: 'Hint: it means "{w}".', hintLetter: 'Hint: here is the letter {l} for free.', noMoreHints: 'No more hints.',
            won: 'You got it! The word is "{w}".', lost: 'You ran out of lives. The word was "{w}".', next: 'Next word', last: 'See result',
            endTitle: 'Round finished', endEndless: 'You practised without limit', endScore: '{a} of {b} points in {m} words', mistakes: 'Words to review', noMistakes: 'You did not lose a single one. Perfect!',
            home: 'Topics', exhaustedTitle: 'You have seen every word', exhaustedText: 'No new word is left in this session. Start again to shuffle them anew.',
            loadError: 'The words could not be loaded. Please try again.', basqueNote: 'There are few Basque words and they are waiting for a review by a native speaker.',
            ach_ah_first: 'First word', ach_ah_perfect: 'Perfect round', ach_ah_streak5: 'Streak of 5', ach_ah_50: '50 words', ach_ah_explorer: 'Topic explorer',
        },
        eu: {
            title: 'Hitzak asmatu', sub: 'Asmatu hitza letraz letra bizirik gabe gelditu baino lehen. Hiztegi-praktika amaigabea.',
            contentLang: 'Hitzen hizkuntza', langEs: 'Gaztelania', langEn: 'Ingelesa', langEu: 'Euskara',
            level: 'Maila', levelNames: 'Laburrak,Ertainak,Luzeak', modeLabel: 'Modua', modeRound: '8ko txanda', modeEndless: 'Amaigabea',
            topicsTitle: 'Aukeratu gai bat', mixed: 'Gai nahasketa', learned: 'Onena: 3 izarretik {n}', noStars: 'Jolastu gabe',
            saved: 'Zure aurrerapena gailu honetan gordetzen da.', quit: 'Irten', finish: 'Amaitu', hint: 'Pista', howto: 'Nola jokatu',
            lessonTitle: 'Jolastu aurretik: nola jokatzen den', lessonExamples: 'Begiratu gai honetako hitz batzuk', lessonStart: 'Jolastu', backToGame: 'Itzuli jolasera',
            lessonBody: 'Hitz bat ezkutatuta dago: hutsune bakoitza letra bat da. Aukeratu letra bat. Hitzean badago, bere lekuan agertzen da. Ez badago, bizitza bat galtzen duzu eta marrazkia aurrera doa. Irabazten duzu bizitzak amaitu baino lehen hitza osatzen baduzu.',
            tipsTitle: 'Irabazteko trikimailuak',
            tip1: 'Hasi bokalekin: a, e, i, o, u ia hitz guztietan agertzen dira.',
            tip2: 'Gero probatu letra ohikoenak: euskaraz a, e, r, n, t, k; gazteleraz r, s, n, l, t, d.',
            tip3: 'Begiratu gaia eta marrazkia: zer den esaten dizute.',
            tip4: 'Trabatzen bazara, erabili pista bat: lehenengoak esanahia ematen du eta bigarrenak letra bat oparitzen dizu.',
            tip5: 'Gazteleraz azentuek ez dute balio: a letrak a eta á ordezkatzen ditu.',
            lessonWord: 'Adibide hitza: {w} ({t})',
            kClassic: 'Klasikoa', kVowels: 'Bokalekin', kBlind: 'Itsuan',
            qClassic: 'Asmatu hitza', qVowels: 'Bokalak emanda daude. Asmatu hitza', qBlind: 'Marrazkirik gabe. Asmatu hitza',
            topicIs: 'Gaia: {t}', count: '{n}. hitza, {m} hitzetatik', countEndless: '{n}. hitza', streak: '{n} segidan', lives: 'Bizitzak: {m} guztitik {n}',
            wordLabel: '{n} letrako hitza', letterMissing: 'ezkutuko letra', picked: 'Erabilitako letrak', keyboard: 'Letrak', keyHit: 'hitzean dago', keyMiss: 'ez dago hitzean', typeHint: 'Letrak teklatuarekin ere idatz ditzakezu.',
            figure: 'Urkatuaren marrazkia, akatsak: {m} guztitik {n}', hit: 'Bai, {l} badago.', miss: 'Ez dago {l}. Bizitza bat galtzen duzu.', again: 'Beste txanda bat', repeated: '{l} jada probatu duzu.',
            hintMeaning: 'Pista: esanahia «{w}» da.', hintLetter: 'Pista: {l} letra doan ematen dizut.', noMoreHints: 'Ez dago pista gehiagorik.',
            won: 'Lortu duzu! Hitza «{w}» da.', lost: 'Bizitzak amaitu zaizkizu. Hitza «{w}» zen.', next: 'Hurrengo hitza', last: 'Ikusi emaitza',
            endTitle: 'Txanda amaituta', endEndless: 'Mugarik gabe praktikatu duzu', endScore: '{a} puntu {b} hitzetatik, {m} hitz', mistakes: 'Errepasatzeko hitzak', noMistakes: 'Ez duzu bat ere galdu. Bikain!',
            home: 'Gaiak', exhaustedTitle: 'Hitz guztiak ikusi dituzu', exhaustedText: 'Ez da hitz berririk geratzen saio honetan. Hasi berriro berriz nahasteko.',
            loadError: 'Ezin izan dira hitzak kargatu. Saiatu berriro.', basqueNote: 'Euskarazko hitz gutxi daude eta hiztun natibo batek berrikusi behar ditu.',
            ach_ah_first: 'Lehen hitza', ach_ah_perfect: 'Txanda perfektua', ach_ah_streak5: '5eko segida', ach_ah_50: '50 hitz', ach_ah_explorer: 'Gaien esploratzailea',
        },
    };

    const LANGS = Object.keys(UI);
    const lang = l => { const c = String(l || 'es').slice(0, 2); return UI[c] ? c : 'es'; };
    const fmt = (s, vars) => String(s).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
    function t(l, key, vars) { const d = UI[lang(l)]; return fmt(d[key] != null ? d[key] : UI.es[key], vars); }
    /** Name of a topic from the generated data ({es,en,eu}), falling back to Spanish. */
    function topicName(data, l, id) { const tp = data.topics[id]; return tp ? (tp.name[lang(l)] || tp.name.es) : id; }

    return { UI, LANGS, lang, fmt, t, topicName };
}));
